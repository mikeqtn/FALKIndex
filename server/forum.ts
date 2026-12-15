import { randomUUID } from 'node:crypto';
import express, { Router, type Request } from 'express';
import { z } from 'zod';
import { getAuth } from '@clerk/express';
import type { Pool, PoolClient } from 'pg';
import { isClerkImage, type Role } from '../src/accounts/contracts.ts';
import { pool, querySeries, transaction } from './db.ts';
import { audit, authenticatedAccount, enforceAccount, HttpError, realm } from './accounts.ts';
import { emailSupportInbox } from './support.ts';
import { movedCategory } from './forumCategories.ts';
import { hasLink } from '../src/lib/post-text.ts';
import { createCatalogueCache } from '../src/lib/catalogue-cache.ts';
import { loadImage, limitConcurrentImageUploads, MAX_UPLOAD_BYTES, rebuildImage, releaseImageUploadSlot, removeImage, storeImage } from './forumImages.ts';
import { clearUnattachedImages } from './forumImageCleanup.ts';
export { clearUnattachedImages } from './forumImageCleanup.ts';

// The FALK Forum (forum.falkindex.com). Anyone may read; posting needs a verified, active
// account with a username. Editors and administrators moderate: nothing is deleted, only
// hidden with a reason, and every moderation decision is written to the audit log.
type Queryable = Pick<Pool | PoolClient, 'query'>;
type Viewer = { id: string, role: Role } | null;
const MODERATORS = ['editor','admin'] as const;
export const isModerator = (viewer: Viewer) => viewer?.role === 'editor' || viewer?.role === 'admin';
export const THREADS_PAGE = 25;
export const POSTS_PAGE = 50;
/** Replying below this depth stays at this depth, so a conversation can always go on but cannot run off a phone screen. */
export const MAX_REPLY_DEPTH = 6;
export const FORUM_MAX_IMAGES = 4;
/** Sort orders for thread lists. Votes rate comments, not threads, so popular means most replies. */
export const THREAD_SORTS = { active:'Recent activity', newest:'Newest', day:'Popular: 24 hours', week:'Popular: 7 days', all:'Popular: all time' } as const;
export type ThreadSort = keyof typeof THREAD_SORTS;
const POPULAR_SINCE: Partial<Record<ThreadSort, string>> = { day:'24 hours', week:'7 days' };

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const body = z.string().trim().min(1,'Write something first.').max(20000);
const reason = z.string().trim().min(3,'Give a reason of at least 3 characters.').max(1000);
const images = z.array(z.uuid()).max(FORUM_MAX_IMAGES).refine(ids => new Set(ids).size === ids.length, 'Attach an image only once.').optional();
export const threadInput = z.object({ category:slug, title:z.string().trim().min(3).max(150), body, record:z.string().trim().max(200).optional(), images }).strict();
/** images, when given, is the post's full list of images after the edit: any left out are deleted, new uploads are attached. */
export const postInput = z.object({ body, images }).strict();
export const replyInput = z.object({ body, parent:z.uuid().optional(), images }).strict();
export const voteInput = z.object({ value:z.union([z.literal(-1),z.literal(0),z.literal(1)]) }).strict();
export const reasonInput = z.object({ reason }).strict();
export const threadModeration = z.object({ pinned:z.boolean().optional(), locked:z.boolean().optional(), hidden:z.boolean().optional(), reason }).strict()
  .refine(m => m.pinned !== undefined || m.locked !== undefined || m.hidden !== undefined, 'Choose what to change.');
export const reportResolution = z.object({ resolution:z.enum(['hidden','dismissed']), reason }).strict();
export const readInput = z.object({ ids:z.array(z.uuid()).max(100).optional() }).strict();
export const pageQuery = z.object({ page:z.coerce.number().int().min(1).max(10000).default(1) });
export const listQuery = pageQuery.extend({ sort:z.enum(['active','newest','day','week','all']).catch('active') });
export const searchQuery = z.object({ q:z.string().trim().min(2).max(200) });

/** The acting member, read again inside the transaction so a suspension or demotion applies at once. */
export async function actor(db: PoolClient, id: string, roles?: readonly Role[]) {
  const row = (await db.query(`SELECT id,username,role,status,email_verified AS "emailVerified" FROM falk_account
    WHERE id=$1 AND realm=$2 FOR SHARE`, [id,realm()])).rows[0];
  if (!row) throw new HttpError(403,'You do not have permission to perform this action.');
  enforceAccount(row,roles);
  if (!row.username) throw new HttpError(403,'Choose a username on your account page before posting.');
  return row as { id: string, username: string, role: Role };
}

export const authorColumns = (a: string, m: string) => `${a}.username,${m}.display_name,${m}.image_url`;
// Deleting an account clears its username and name but keeps its posts (see deleteAccount), so both can be missing.
export const authorFrom = (row: any) => ({ username:(row.username ?? null) as string | null, displayName:(row.display_name || row.username || 'Deleted member') as string, imageUrl:isClerkImage(row.image_url ?? '') ? row.image_url as string : '' });
const threadColumns = `t.id,t.category_id,t.title,t.watch_id,t.pinned,t.locked,t.created_at,t.last_post_at,${authorColumns('a','m')},
  greatest((SELECT count(*)::int FROM falk_forum_post p WHERE p.thread_id=t.id AND p.hidden_at IS NULL)-1,0) AS replies`;
const threadJoins = 'FROM falk_forum_thread t JOIN falk_account a ON a.id=t.author_id LEFT JOIN falk_member_profile m ON m.account_id=a.id';
function threadFrom(row: any) {
  return { id:row.id, category:row.category_id, title:row.title, record:row.watch_id, pinned:row.pinned, locked:row.locked,
    createdAt:row.created_at.toISOString(), lastPostAt:row.last_post_at.toISOString(), replies:row.replies, author:authorFrom(row) };
}

export async function listCategories(db: Queryable = pool) {
  const rows = await db.query(`SELECT c.id,c.name,c.description,count(t.id)::int AS threads,max(t.last_post_at) AS last_post_at,l.id AS latest_id,l.title AS latest_title
    FROM falk_forum_category c LEFT JOIN falk_forum_thread t ON t.category_id=c.id AND t.hidden_at IS NULL
    LEFT JOIN LATERAL (SELECT id,title FROM falk_forum_thread WHERE category_id=c.id AND hidden_at IS NULL ORDER BY last_post_at DESC,id LIMIT 1) l ON true
    GROUP BY c.id,l.id,l.title ORDER BY c.position,c.id`);
  return rows.rows.map(r => ({ id:r.id as string, name:r.name as string, description:r.description as string, threads:r.threads as number, lastPostAt:(r.last_post_at?.toISOString() ?? null) as string | null,
    latest:r.latest_id ? { id:r.latest_id as string, title:r.latest_title as string } : null }));
}

// Read on every record page and forum page, so served from memory; these may lag by up to their TTL.
const shortCache = <T extends object>(name: string, ttlMs: number, load: () => Promise<T>) => createCatalogueCache(load,{
  ttlMs, log:line => console.error(JSON.stringify({ ...line, event:`${name}.reload_failed` })),
});
const categoryNames = shortCache('forum.categories',60_000,async () =>
  (await pool.query('SELECT id,name FROM falk_forum_category ORDER BY position,id')).rows as { id: string, name: string }[]);
/** Category ids and names for navigation and forms. */
export const navCategories = () => categoryNames.get();
const threadCounts = shortCache('forum.thread_counts',30_000,async () => new Map((await pool.query(
  'SELECT watch_id,count(*)::int AS threads FROM falk_forum_thread WHERE watch_id IS NOT NULL AND hidden_at IS NULL GROUP BY watch_id',
)).rows.map(r => [r.watch_id as string, r.threads as number])));
/** How many visible threads discuss a record; 0 if the database is unavailable and nothing is cached. */
export const recordThreadCount = (watchId: string) => threadCounts.get().then(counts => counts.get(watchId) ?? 0, () => 0);

/** The threads with the newest posts, across every category, for the forum home. */
export async function recentThreads(limit = 5, db: Queryable = pool) {
  const rows = await db.query(`SELECT ${threadColumns},c.name AS category_name ${threadJoins} JOIN falk_forum_category c ON c.id=t.category_id
    WHERE t.hidden_at IS NULL ORDER BY t.last_post_at DESC,t.id LIMIT $1`, [limit]);
  return rows.rows.map(r => ({ ...threadFrom(r), categoryName:r.category_name as string }));
}

/** The records with threads about them, most recently active first. */
export async function recordsUnderDiscussion(limit = 4, db: Queryable = pool) {
  const rows = await db.query(`SELECT watch_id,count(*)::int AS threads FROM falk_forum_thread WHERE watch_id IS NOT NULL AND hidden_at IS NULL
    GROUP BY watch_id ORDER BY max(last_post_at) DESC,watch_id LIMIT $1`, [limit]);
  return rows.rows.map(r => ({ id:r.watch_id as string, threads:r.threads as number }));
}

// Pins lead only the default order: a pinned thread is not the newest or the most popular for being pinned.
const SORT_ORDER: Record<ThreadSort, string> = {
  active:'t.pinned DESC,t.last_post_at DESC,t.id',
  newest:'t.created_at DESC,t.id',
  day:'w.recent DESC,t.last_post_at DESC,t.id',
  week:'w.recent DESC,t.last_post_at DESC,t.id',
  all:'replies DESC,t.last_post_at DESC,t.id',
};

// ponytail: counts replies per thread on every popular listing, fine at forum scale; keep a rollup table if this slows.
async function threadPage(categoryId: string | null, page: number, sort: ThreadSort, db: Queryable) {
  const since = POPULAR_SINCE[sort];
  // Visible replies inside the window: the opening post is the thread's earliest and does not count.
  const recent = since ? `JOIN LATERAL (SELECT count(*)::int AS recent FROM falk_forum_post p WHERE p.thread_id=t.id AND p.hidden_at IS NULL
    AND p.created_at>now()-interval '${since}' AND p.created_at>(SELECT min(created_at) FROM falk_forum_post WHERE thread_id=t.id)) w ON w.recent>0` : '';
  const where = `WHERE t.hidden_at IS NULL${categoryId ? ' AND t.category_id=$1' : ''}`;
  const [rows, total] = await querySeries(db,[
    `SELECT ${threadColumns},c.name AS category_name${since ? ',w.recent' : ''} ${threadJoins} JOIN falk_forum_category c ON c.id=t.category_id ${recent} ${where}
      ORDER BY ${SORT_ORDER[sort]} LIMIT ${THREADS_PAGE} OFFSET ${(page-1)*THREADS_PAGE}`,
    `SELECT count(*)::int AS count FROM falk_forum_thread t ${recent} ${where}`,
  ],categoryId ? [categoryId] : []);
  return { threads:rows.rows.map(r => ({ ...threadFrom(r), categoryName:r.category_name as string, recentReplies:r.recent as number | undefined })), total:total.rows[0].count as number, page, pageSize:THREADS_PAGE };
}

export async function listThreads(categoryId: string, page: number, sort: ThreadSort = 'active', db: Queryable = pool) {
  const category = (await db.query('SELECT id,name,description FROM falk_forum_category WHERE id=$1', [categoryId])).rows[0];
  if (!category) return null;
  return { category, ...await threadPage(categoryId,page,sort,db) };
}

export const listAllThreads = (page: number, sort: ThreadSort = 'active', db: Queryable = pool) => threadPage(null,page,sort,db);

type PostImage = { id: string, width: number, height: number, hidden: boolean, hiddenReason: string | null };

/** A thread and one page of its conversations: posts with no parent, each with all its replies, oldest first so parents come before children. Hidden posts keep their place but only moderators see their text. */
export async function threadDetail(id: string, page: number, viewer: Viewer, db: Queryable = pool) {
  const moderator = isModerator(viewer);
  const row = (await db.query(`SELECT ${threadColumns},c.name AS category_name,t.hidden_at,t.hidden_reason
    ${threadJoins} JOIN falk_forum_category c ON c.id=t.category_id WHERE t.id=$1`, [id])).rows[0];
  if (!row || (row.hidden_at && !moderator)) return null;
  const posts = await db.query(`WITH RECURSIVE tree AS (
      (SELECT id FROM falk_forum_post WHERE thread_id=$1 AND parent_id IS NULL ORDER BY created_at,id LIMIT ${POSTS_PAGE} OFFSET ${(page-1)*POSTS_PAGE})
      UNION ALL SELECT c.id FROM falk_forum_post c JOIN tree ON c.parent_id=tree.id
    )
    SELECT p.id,p.parent_id,p.author_id,p.body,p.created_at,p.edited_at,p.hidden_at,p.hidden_by,p.hidden_reason,${authorColumns('a','m')},
      (SELECT coalesce(sum(v.value),0)::int FROM falk_forum_vote v WHERE v.post_id=p.id) AS score,
      (SELECT v.value FROM falk_forum_vote v WHERE v.post_id=p.id AND v.account_id=$2::uuid) AS my_vote,
      (SELECT coalesce(json_agg(json_build_object('id',i.id,'width',i.width,'height',i.height,'hidden',i.hidden_at IS NOT NULL,'hiddenReason',i.hidden_reason) ORDER BY i.position),'[]')
        FROM falk_forum_image i WHERE i.post_id=p.id AND i.purged_at IS NULL) AS images
    FROM tree JOIN falk_forum_post p ON p.id=tree.id JOIN falk_account a ON a.id=p.author_id LEFT JOIN falk_member_profile m ON m.account_id=a.id
    ORDER BY p.created_at,p.id`, [id,viewer?.id ?? null]);
  const total = await db.query('SELECT count(*)::int AS count FROM falk_forum_post WHERE thread_id=$1 AND parent_id IS NULL', [id]);
  return {
    thread:{ ...threadFrom(row), categoryName:row.category_name, hidden:!!row.hidden_at, hiddenReason:moderator ? row.hidden_reason : null },
    posts:posts.rows.map(p => ({
      id:p.id, parentId:p.parent_id as string | null, author:authorFrom(p), createdAt:p.created_at.toISOString(), editedAt:p.edited_at?.toISOString() ?? null,
      hidden:!!p.hidden_at, deleted:!!p.hidden_at && p.hidden_by === p.author_id, body:p.hidden_at && !moderator ? null : p.body,
      hiddenReason:moderator ? p.hidden_reason : null, own:viewer?.id === p.author_id,
      score:p.score as number, myVote:(p.my_vote ?? 0) as -1 | 0 | 1,
      // A hidden image keeps its place; a hidden post shows readers none of its images.
      images:(p.hidden_at && !moderator ? [] : p.images as PostImage[]).map(i => ({ ...i, hiddenReason:moderator ? i.hiddenReason : null })),
    })),
    total:total.rows[0].count, page, pageSize:POSTS_PAGE,
  };
}

export async function recordThreads(watchId: string, db: Queryable = pool) {
  const rows = await db.query(`SELECT ${threadColumns} ${threadJoins} WHERE t.watch_id=$1 AND t.hidden_at IS NULL ORDER BY t.last_post_at DESC,t.id`, [watchId]);
  return rows.rows.map(threadFrom);
}

/** Threads whose title or any visible post matches, newest activity first. */
export async function searchForum(q: string, db: Queryable = pool) {
  const rows = await db.query(`SELECT ${threadColumns} ${threadJoins}, websearch_to_tsquery('english',$1) AS q
    WHERE t.hidden_at IS NULL AND (t.search @@ q OR EXISTS(SELECT 1 FROM falk_forum_post p
      WHERE p.thread_id=t.id AND p.hidden_at IS NULL AND p.search @@ q))
    ORDER BY t.last_post_at DESC,t.id LIMIT ${THREADS_PAGE}`, [q]);
  return rows.rows.map(threadFrom);
}

/** Threads for the search box as someone types: every word, the last perhaps half-typed, must be in the title or a
 * visible post. Only ids and titles go back, title matches first. Words are reduced to letters and digits, so nothing
 * typed is read as search syntax. */
export async function suggestThreads(q: string, db: Queryable = pool) {
  const words = q.match(/[\p{L}\p{N}]+/gu)?.slice(0, 8) ?? [];
  if (!words.length) return [];
  const rows = await db.query(`SELECT t.id,t.title FROM falk_forum_thread t,to_tsquery('english',$1) AS q
    WHERE t.hidden_at IS NULL AND (t.search @@ q OR EXISTS(SELECT 1 FROM falk_forum_post p WHERE p.thread_id=t.id AND p.hidden_at IS NULL AND p.search @@ q))
    ORDER BY t.search @@ q DESC,t.last_post_at DESC,t.id LIMIT 6`, [words.map(w => `${w}:*`).join(' & ')]);
  return rows.rows.map(r => ({ id:r.id as string, title:r.title as string }));
}

// Spam pays through links and volume, so a new member gets neither until they have a little history. A post a
// moderator hid does not count towards it. ponytail: limits are read from the posts themselves, so two requests at the
// same instant can both pass; the hourly limits in api.ts still apply. Moderators are exempt from all of this.
export const NEW_MEMBER = { days:3, posts:3, threadsPerHour:1, postsPerHour:5 };
// Whether falk_account a has the history NEW_MEMBER asks for; $2 and $3 are NEW_MEMBER.days and NEW_MEMBER.posts.
const ESTABLISHED = 'a.created_at <= now() - make_interval(days => $2) AND (SELECT count(*) FROM falk_forum_post p WHERE p.author_id=a.id AND p.hidden_at IS NULL) >= $3';
/** Whether a member is past the new-account limits. Moderators always are. */
export async function isEstablished(db: Queryable, me: { id: string, role: Role }) {
  if (isModerator(me)) return true;
  return !!(await db.query(`SELECT ${ESTABLISHED} AS established FROM falk_account a WHERE a.id=$1`, [me.id,NEW_MEMBER.days,NEW_MEMBER.posts])).rows[0]?.established;
}
const DUPLICATE_MIN_LENGTH = 20; // Shorter replies, such as "Thanks!", are often repeated in good faith.
async function screenPost(db: PoolClient, me: { id: string, role: Role }, body: string, post: { title?: string, editing?: string }) {
  if (isModerator(me)) return;
  const { established, threads, posts } = (await db.query(`SELECT ${ESTABLISHED} AS established,
    (SELECT count(*)::int FROM falk_forum_thread t WHERE t.author_id=a.id AND t.created_at > now() - interval '1 hour') AS threads,
    (SELECT count(*)::int FROM falk_forum_post p WHERE p.author_id=a.id AND p.created_at > now() - interval '1 hour') AS posts
    FROM falk_account a WHERE a.id=$1`, [me.id,NEW_MEMBER.days,NEW_MEMBER.posts])).rows[0];
  if (!established) {
    if (hasLink(`${post.title ?? ''} ${body}`)) throw new HttpError(403,`New accounts cannot post links yet. You can once your account is ${NEW_MEMBER.days} days old and has ${NEW_MEMBER.posts} visible posts.`);
    if (!post.editing && post.title !== undefined && threads >= NEW_MEMBER.threadsPerHour) throw new HttpError(429,'New accounts can start one thread an hour. Please try again later.');
    if (!post.editing && posts >= NEW_MEMBER.postsPerHour) throw new HttpError(429,'New accounts can post five times an hour. Please try again later.');
  }
  if (body.length < DUPLICATE_MIN_LENGTH && !hasLink(body)) return;
  const duplicate = await db.query(`SELECT 1 FROM falk_forum_post WHERE author_id=$1 AND created_at > now() - interval '1 day' AND id IS DISTINCT FROM $2::uuid
    AND lower(regexp_replace(body,'\\s+',' ','g'))=lower(regexp_replace($3,'\\s+',' ','g')) LIMIT 1`, [me.id,post.editing ?? null,body]);
  if (duplicate.rowCount) throw new HttpError(409,'You have already posted this in the last day.');
}

export async function createThread(actorId: string, input: z.infer<typeof threadInput>, db: PoolClient) {
  const me = await actor(db,actorId);
  // A form loaded before categories were merged can still send a retired one; post to the category that replaced it.
  const category = movedCategory(input.category) ?? input.category;
  if (!(await db.query('SELECT 1 FROM falk_forum_category WHERE id=$1', [category])).rowCount) throw new HttpError(400,'Choose a category.');
  if (input.record && !(await db.query('SELECT 1 FROM falk_watch WHERE id=$1', [input.record])).rowCount) throw new HttpError(400,'Choose a record from the catalogue.');
  await screenPost(db,me,input.body,{ title:input.title });
  const thread = (await db.query('INSERT INTO falk_forum_thread(category_id,author_id,title,watch_id) VALUES($1,$2,$3,$4) RETURNING id',
    [category,me.id,input.title,input.record || null])).rows[0];
  const post = (await db.query('INSERT INTO falk_forum_post(thread_id,author_id,body) VALUES($1,$2,$3) RETURNING id', [thread.id,me.id,input.body])).rows[0];
  await attachImages(db,me.id,post.id,input.images);
  return { thread:thread.id as string, post:post.id as string };
}

/** A reply notifies the thread's author and the person replied to, but never the person replying. Replying to the opening post is replying to the thread. */
export async function reply(actorId: string, threadId: string, input: z.infer<typeof replyInput>, db: PoolClient) {
  const me = await actor(db,actorId);
  const thread = (await db.query('SELECT author_id,locked,hidden_at FROM falk_forum_thread WHERE id=$1 FOR SHARE', [threadId])).rows[0];
  if (!thread || (thread.hidden_at && !isModerator(me))) throw new HttpError(404,'Thread not found.');
  if (thread.locked && !isModerator(me)) throw new HttpError(403,'This thread is locked.');
  await screenPost(db,me,input.body,{});
  let parent: string | null = null, depth = 0;
  const recipients = new Map<string, 'thread' | 'comment'>([[thread.author_id,'thread']]);
  if (input.parent) {
    const target = (await db.query(`SELECT author_id,parent_id,depth,hidden_at,id=(SELECT id FROM falk_forum_post WHERE thread_id=$2 ORDER BY created_at,id LIMIT 1) AS opening
      FROM falk_forum_post WHERE id=$1 AND thread_id=$2 FOR SHARE`, [input.parent,threadId])).rows[0];
    if (!target) throw new HttpError(404,'That post is not in this thread.');
    if (target.hidden_at && !isModerator(me)) throw new HttpError(409,'A moderator hid this post, or its author deleted it, so it cannot be replied to.');
    if (!target.opening) {
      [parent,depth] = target.depth >= MAX_REPLY_DEPTH ? [target.parent_id,target.depth] : [input.parent,target.depth+1];
      recipients.set(target.author_id,'comment');
    }
  }
  recipients.delete(me.id);
  const post = (await db.query('INSERT INTO falk_forum_post(thread_id,author_id,body,parent_id,depth) VALUES($1,$2,$3,$4,$5) RETURNING id', [threadId,me.id,input.body,parent,depth])).rows[0];
  await attachImages(db,me.id,post.id,input.images);
  await db.query(`INSERT INTO falk_forum_notification(account_id,post_id,kind)
    SELECT account,$1::uuid,kind FROM unnest($2::uuid[],$3::text[]) AS r(account,kind) ON CONFLICT DO NOTHING`, [post.id,[...recipients.keys()],[...recipients.values()]]);
  return { post:post.id as string };
}

/** Puts images on a post in the order given: ones already on it, or the member's own new uploads. An upload can be attached only once. */
async function attachImages(db: PoolClient, memberId: string, postId: string, ids: string[] = []) {
  if (!ids.length) return;
  const attached = await db.query(`UPDATE falk_forum_image i SET post_id=$1,position=o.position FROM unnest($2::uuid[]) WITH ORDINALITY AS o(id,position)
    WHERE i.id=o.id AND i.hidden_at IS NULL AND i.purged_at IS NULL AND (i.post_id=$1 OR (i.post_id IS NULL AND i.message_id IS NULL AND i.uploader_id=$3))`, [postId,ids,memberId]);
  if (attached.rowCount !== ids.length) throw new HttpError(400,'One of those images is no longer available. Remove it and try again.');
}

/** Makes ids the post's images. Ones a moderator hid stay, for review, and still count toward the limit.
 * Returns the images taken off, whose bytes the caller deletes once this has committed. */
async function replaceImages(db: PoolClient, memberId: string, postId: string, ids: string[]) {
  const current = (await db.query('SELECT id,hidden_at FROM falk_forum_image WHERE post_id=$1 AND purged_at IS NULL FOR UPDATE', [postId])).rows;
  const hidden = new Set(current.filter(i => i.hidden_at).map(i => i.id as string));
  const wanted = ids.filter(id => !hidden.has(id));
  if (wanted.length + hidden.size > FORUM_MAX_IMAGES) throw new HttpError(400,`A post can have up to ${FORUM_MAX_IMAGES} images.`);
  const removed = current.filter(i => !i.hidden_at && !wanted.includes(i.id)).map(i => i.id as string);
  if (removed.length) {
    await db.query('UPDATE falk_forum_image SET purged_at=now(),purged_by=$2 WHERE id=ANY($1::uuid[])', [removed,memberId]);
    await audit(db,memberId,memberId,'forum_image_removed','Removed by the author while editing',{ post:postId, images:removed });
  }
  await attachImages(db,memberId,postId,wanted);
  return removed;
}

/** Records an image that has already been rebuilt and stored. */
export async function addImage(actorId: string, id: string, image: { width: number, height: number, bytes: number }, db: PoolClient) {
  const me = await actor(db,actorId);
  await db.query('INSERT INTO falk_forum_image(id,uploader_id,width,height,bytes) VALUES($1,$2,$3,$4,$5)', [id,me.id,image.width,image.height,image.bytes]);
  return id;
}

/**
 * Whether this reader may see an image, and how the browser may keep it: public images may be shared by any cache;
 * images in a direct message and a member's own unposted uploads are kept only in that member's browser (their bytes
 * never change); anything else, such as a moderator reviewing a hidden image, is not kept. viewer is a function so
 * public images never touch the account system. An image in a direct message is only ever for the two members of its
 * conversation, while the message stands.
 */
export async function imageForServing(id: string, viewer: () => Promise<Viewer>, db: Queryable = pool) {
  const row = (await db.query(`SELECT i.uploader_id,i.post_id,i.message_id,i.hidden_at,i.purged_at,p.hidden_at AS post_hidden,t.hidden_at AS thread_hidden,
      g.deleted_at AS message_deleted,c.member_a,c.member_b
    FROM falk_forum_image i LEFT JOIN falk_forum_post p ON p.id=i.post_id LEFT JOIN falk_forum_thread t ON t.id=p.thread_id
    LEFT JOIN falk_forum_message g ON g.id=i.message_id LEFT JOIN falk_forum_conversation c ON c.id=g.conversation_id WHERE i.id=$1`, [id])).rows[0];
  const refused = { allowed:false, cache:'none' } as const;
  if (!row || row.purged_at) return refused;
  if (row.message_id) {
    if (row.hidden_at || row.message_deleted) return refused;
    const reader = await viewer();
    return reader && (reader.id === row.member_a || reader.id === row.member_b) ? { allowed:true, cache:'private' } as const : refused;
  }
  if (row.post_id && !row.hidden_at && !row.post_hidden && !row.thread_hidden) return { allowed:true, cache:'public' } as const;
  const reader = await viewer();
  if (!row.post_id && reader?.id === row.uploader_id) return { allowed:true, cache:row.hidden_at ? 'none' : 'private' } as const;
  return isModerator(reader) ? { allowed:true, cache:'none' } as const : refused;
}

export async function setImageHidden(actorId: string, imageId: string, hidden: boolean, why: string, db: PoolClient) {
  const me = await actor(db,actorId,MODERATORS);
  const image = (await db.query('SELECT uploader_id,post_id,hidden_at,purged_at FROM falk_forum_image WHERE id=$1 FOR UPDATE', [imageId])).rows[0];
  if (!image || image.purged_at) throw new HttpError(404,'Image not found.');
  if (!!image.hidden_at === hidden) throw new HttpError(409,hidden ? 'This image is already hidden.' : 'This image is not hidden.');
  await db.query('UPDATE falk_forum_image SET hidden_at=$2,hidden_by=$3,hidden_reason=$4 WHERE id=$1', [imageId,hidden ? new Date() : null,hidden ? me.id : null,hidden ? why : null]);
  await audit(db,me.id,image.uploader_id,hidden ? 'forum_image_hidden' : 'forum_image_shown',why,{ image:imageId,post:image.post_id });
  return { hidden };
}

/** Takes an image off the forum for good. The caller deletes the bytes once this has committed. The one exception to "nothing is deleted", for material that must not be kept up. */
export async function purgeImage(actorId: string, imageId: string, why: string, db: PoolClient) {
  const me = await actor(db,actorId,['admin']);
  const image = (await db.query('SELECT uploader_id,post_id FROM falk_forum_image WHERE id=$1 FOR UPDATE', [imageId])).rows[0];
  if (!image) throw new HttpError(404,'Image not found.');
  await db.query('UPDATE falk_forum_image SET purged_at=coalesce(purged_at,now()),purged_by=coalesce(purged_by,$2) WHERE id=$1', [imageId,me.id]);
  await audit(db,me.id,image.uploader_id,'forum_image_purged',why,{ image:imageId,post:image.post_id });
  return { purged:true };
}

/** Sets this member's vote on a comment, or takes it back with 0. Opening posts, your own comments, hidden comments and locked threads take no votes. */
export async function vote(actorId: string, postId: string, input: z.infer<typeof voteInput>, db: PoolClient) {
  const me = await actor(db,actorId);
  const post = (await db.query(`SELECT p.author_id,p.hidden_at,t.locked,t.hidden_at AS thread_hidden,
    p.id=(SELECT id FROM falk_forum_post WHERE thread_id=p.thread_id ORDER BY created_at,id LIMIT 1) AS opening
    FROM falk_forum_post p JOIN falk_forum_thread t ON t.id=p.thread_id WHERE p.id=$1`, [postId])).rows[0];
  if (!post || post.hidden_at || post.thread_hidden) throw new HttpError(404,'Comment not found.');
  if (post.opening) throw new HttpError(400,'Only comments take votes.');
  if (post.author_id === me.id) throw new HttpError(400,'You cannot vote on your own comment.');
  if (post.locked) throw new HttpError(409,'This thread is locked.');
  if (input.value) await db.query(`INSERT INTO falk_forum_vote(post_id,account_id,value) VALUES($1,$2,$3)
    ON CONFLICT(post_id,account_id) DO UPDATE SET value=EXCLUDED.value`, [postId,me.id,input.value]);
  else await db.query('DELETE FROM falk_forum_vote WHERE post_id=$1 AND account_id=$2', [postId,me.id]);
  return { value:input.value };
}

export async function editPost(actorId: string, postId: string, input: z.infer<typeof postInput>, db: PoolClient) {
  const me = await actor(db,actorId);
  const post = (await db.query(`SELECT p.author_id,p.hidden_at,t.locked,t.hidden_at AS thread_hidden FROM falk_forum_post p
    JOIN falk_forum_thread t ON t.id=p.thread_id WHERE p.id=$1 FOR UPDATE OF p`, [postId])).rows[0];
  if (!post) throw new HttpError(404,'Post not found.');
  if (post.author_id !== me.id) throw new HttpError(403,'You can only edit your own posts.');
  if (post.hidden_at) throw new HttpError(409,'A moderator hid this post, so it cannot be edited.');
  if (post.locked || post.thread_hidden) throw new HttpError(409,'This thread is locked.');
  await screenPost(db,me,input.body,{ editing:postId });
  await db.query('UPDATE falk_forum_post SET body=$2 WHERE id=$1', [postId,input.body]);
  const removedImages = input.images ? await replaceImages(db,me.id,postId,input.images) : [];
  return { post:postId, removedImages };
}

/**
 * The author takes back their own post. Posts are never deleted from the database, so it is hidden with the author as
 * the one who hid it: readers see that it was deleted, moderators can still read it, and no one can show it again.
 */
export async function deletePost(actorId: string, postId: string, db: PoolClient) {
  const me = await actor(db,actorId);
  const post = (await db.query('SELECT author_id,thread_id,hidden_at FROM falk_forum_post WHERE id=$1 FOR UPDATE', [postId])).rows[0];
  if (!post) throw new HttpError(404,'Post not found.');
  if (post.author_id !== me.id) throw new HttpError(403,'You can only delete your own posts.');
  if (post.hidden_at) throw new HttpError(409,'This post is already hidden.');
  await db.query('UPDATE falk_forum_post SET hidden_at=now(),hidden_by=$2,hidden_reason=$3 WHERE id=$1', [postId,me.id,'Deleted by its author']);
  await audit(db,me.id,me.id,'forum_post_deleted','Deleted by its author',{post:postId,thread:post.thread_id});
  return { deleted:true };
}

export async function reportPost(actorId: string, postId: string, input: z.infer<typeof reasonInput>, db: PoolClient) {
  const me = await actor(db,actorId);
  const post = (await db.query(`SELECT p.author_id FROM falk_forum_post p JOIN falk_forum_thread t ON t.id=p.thread_id
    WHERE p.id=$1 AND p.hidden_at IS NULL AND t.hidden_at IS NULL`, [postId])).rows[0];
  if (!post) throw new HttpError(404,'Post not found.');
  if (post.author_id === me.id) throw new HttpError(400,'You cannot report your own post.');
  const report = await db.query(`INSERT INTO falk_forum_report(post_id,reporter_id,reason) VALUES($1,$2,$3)
    ON CONFLICT(post_id,reporter_id) DO NOTHING RETURNING id`, [postId,me.id,input.reason]);
  if (!report.rowCount) throw new HttpError(409,'You have already reported this post.');
  return { report:report.rows[0].id as string };
}

/**
 * Email the support inbox about a new report, without the reporter's name. Past the hourly cap the report still waits
 * in the queue, so a burst cannot flood the inbox or the email bill. A failed alert must never fail the report.
 */
export const REPORT_ALERTS_PER_HOUR = 20;
export async function alertModerators(reportId: string, db: Queryable = pool) {
  try {
    const row = (await db.query(`SELECT r.reason,t.title,(SELECT count(*)::int FROM falk_forum_report WHERE created_at > now() - interval '1 hour') AS recent
      FROM falk_forum_report r JOIN falk_forum_post p ON p.id=r.post_id JOIN falk_forum_thread t ON t.id=p.thread_id WHERE r.id=$1`, [reportId])).rows[0];
    if (!row || row.recent > REPORT_ALERTS_PER_HOUR) return;
    const queue = process.env.FORUM_HOST ? `https://${process.env.FORUM_HOST}/moderation/` : 'https://falkindex.com/forum/moderation/';
    await emailSupportInbox(`Forum report: ${row.title}`,`A post in "${row.title}" was reported.\n\nReason:\n${row.reason}\n\nReview it: ${queue}`);
  } catch { console.error(JSON.stringify({ event:'forum.report_alert_failed' })); }
}

/** Hide a post and close its open reports as handled. Returns false if it was already hidden. */
async function hide(db: PoolClient, moderatorId: string, postId: string, why: string) {
  const post = (await db.query('SELECT author_id,thread_id,hidden_at FROM falk_forum_post WHERE id=$1 FOR UPDATE', [postId])).rows[0];
  if (!post) throw new HttpError(404,'Post not found.');
  if (post.hidden_at) return false;
  await db.query('UPDATE falk_forum_post SET hidden_at=now(),hidden_by=$2,hidden_reason=$3 WHERE id=$1', [postId,moderatorId,why]);
  await db.query(`UPDATE falk_forum_report SET resolved_at=now(),resolved_by=$2,resolution='hidden'
    WHERE post_id=$1 AND resolved_at IS NULL`, [postId,moderatorId]);
  await audit(db,moderatorId,post.author_id,'forum_post_hidden',why,{post:postId,thread:post.thread_id});
  return true;
}

export async function setPostHidden(actorId: string, postId: string, hidden: boolean, why: string, db: PoolClient) {
  const me = await actor(db,actorId,MODERATORS);
  if (hidden) {
    if (!(await hide(db,me.id,postId,why))) throw new HttpError(409,'This post is already hidden.');
    return { hidden };
  }
  const post = (await db.query('SELECT author_id,thread_id,hidden_at,hidden_by FROM falk_forum_post WHERE id=$1 FOR UPDATE', [postId])).rows[0];
  if (!post) throw new HttpError(404,'Post not found.');
  if (!post.hidden_at) throw new HttpError(409,'This post is not hidden.');
  if (post.hidden_by === post.author_id) throw new HttpError(409,'Its author deleted this post, so it cannot be shown again.');
  await db.query('UPDATE falk_forum_post SET hidden_at=NULL,hidden_by=NULL,hidden_reason=NULL WHERE id=$1', [postId]);
  await audit(db,me.id,post.author_id,'forum_post_shown',why,{post:postId,thread:post.thread_id});
  return { hidden };
}

/**
 * Deal with a spammer in one step: hide everything they have posted and suspend the account. Editors may suspend no one
 * else, so this reaches only contributors. An administrator can undo the suspension; each post is shown again by hand.
 */
export async function removeMember(actorId: string, postId: string, why: string, db: PoolClient) {
  const me = await actor(db,actorId,MODERATORS);
  const post = (await db.query('SELECT author_id FROM falk_forum_post WHERE id=$1', [postId])).rows[0];
  if (!post) throw new HttpError(404,'Post not found.');
  const target = (await db.query('SELECT role FROM falk_account WHERE id=$1 FOR UPDATE', [post.author_id])).rows[0];
  if (target.role !== 'contributor') throw new HttpError(403,'Only an administrator can suspend an editor or administrator, from the account controls.');
  const posts = (await db.query('SELECT id FROM falk_forum_post WHERE author_id=$1 AND hidden_at IS NULL ORDER BY created_at,id', [post.author_id])).rows;
  for (const { id } of posts) await hide(db,me.id,id,why);
  const threads = await db.query(`UPDATE falk_forum_thread SET hidden_at=now(),hidden_by=$2,hidden_reason=$3 WHERE author_id=$1 AND hidden_at IS NULL`, [post.author_id,me.id,why]);
  await db.query("UPDATE falk_account SET status='suspended' WHERE id=$1", [post.author_id]);
  await audit(db,me.id,post.author_id,'forum_member_removed',why,{ posts:posts.length, threads:threads.rowCount });
  return { posts:posts.length, threads:threads.rowCount ?? 0 };
}

/** Pin, lock or hide a thread. A thread that is hidden again keeps its first hiding record. */
export async function moderateThread(actorId: string, threadId: string, input: z.infer<typeof threadModeration>, db: PoolClient) {
  const me = await actor(db,actorId,MODERATORS);
  const thread = (await db.query('SELECT author_id FROM falk_forum_thread WHERE id=$1 FOR UPDATE', [threadId])).rows[0];
  if (!thread) throw new HttpError(404,'Thread not found.');
  const { reason:why, ...changes } = input;
  await db.query(`UPDATE falk_forum_thread SET pinned=coalesce($2,pinned),locked=coalesce($3,locked),
    hidden_at=CASE WHEN $4::boolean IS NULL THEN hidden_at WHEN $4 THEN coalesce(hidden_at,now()) END,
    hidden_by=CASE WHEN $4::boolean IS NULL THEN hidden_by WHEN $4 THEN coalesce(hidden_by,$5) END,
    hidden_reason=CASE WHEN $4::boolean IS NULL THEN hidden_reason WHEN $4 THEN coalesce(hidden_reason,$6) END
    WHERE id=$1`, [threadId,changes.pinned ?? null,changes.locked ?? null,changes.hidden ?? null,me.id,why]);
  await audit(db,me.id,thread.author_id,'forum_thread_moderated',why,{thread:threadId,...changes});
  return changes;
}

export async function listReports(actorId: string, db: PoolClient) {
  await actor(db,actorId,MODERATORS);
  const rows = await db.query(`SELECT r.id,r.reason,r.created_at,r.post_id,left(p.body,400) AS excerpt,p.hidden_at,
    t.id AS thread_id,t.title,ra.username AS reporter,pa.username AS author
    FROM falk_forum_report r JOIN falk_forum_post p ON p.id=r.post_id JOIN falk_forum_thread t ON t.id=p.thread_id
    JOIN falk_account ra ON ra.id=r.reporter_id JOIN falk_account pa ON pa.id=p.author_id
    WHERE r.resolved_at IS NULL ORDER BY r.created_at,r.id LIMIT 100`);
  return rows.rows.map(r => ({ id:r.id, reason:r.reason, createdAt:r.created_at.toISOString(), post:r.post_id, excerpt:r.excerpt,
    postHidden:!!r.hidden_at, thread:{ id:r.thread_id, title:r.title }, reporter:r.reporter, author:r.author }));
}

/** Hiding the post settles every open report on it; dismissing settles only this one. */
export async function resolveReport(actorId: string, reportId: string, input: z.infer<typeof reportResolution>, db: PoolClient) {
  const me = await actor(db,actorId,MODERATORS);
  const report = (await db.query('SELECT post_id,resolved_at FROM falk_forum_report WHERE id=$1 FOR UPDATE', [reportId])).rows[0];
  if (!report) throw new HttpError(404,'Report not found.');
  if (report.resolved_at) throw new HttpError(409,'Another moderator has already resolved this report.');
  if (input.resolution === 'hidden') await hide(db,me.id,report.post_id,input.reason);
  await db.query(`UPDATE falk_forum_report SET resolved_at=now(),resolved_by=$2,resolution=$3 WHERE id=$1 AND resolved_at IS NULL`,
    [reportId,me.id,input.resolution]);
  await audit(db,me.id,null,'forum_report_resolved',input.reason,{report:reportId,post:report.post_id,resolution:input.resolution});
  return { resolution:input.resolution };
}

// Rows with no kind predate targeted notifications; see db/008-forum-votes.sql.
const forThisMember = '(n.kind IS NOT NULL OR t.author_id=n.account_id)';

export async function notifications(actorId: string, db: PoolClient) {
  const me = await actor(db,actorId);
  const [rows, unread] = await querySeries(db,[
    `SELECT n.id,n.kind,n.created_at,n.read_at,p.id AS post_id,t.id AS thread_id,t.title,${authorColumns('a','m')}
      FROM falk_forum_notification n JOIN falk_forum_post p ON p.id=n.post_id JOIN falk_forum_thread t ON t.id=p.thread_id
      JOIN falk_account a ON a.id=p.author_id LEFT JOIN falk_member_profile m ON m.account_id=a.id
      WHERE n.account_id=$1 AND p.hidden_at IS NULL AND t.hidden_at IS NULL AND ${forThisMember} ORDER BY n.created_at DESC,n.id LIMIT 50`,
    `SELECT count(*)::int AS count FROM falk_forum_notification n JOIN falk_forum_post p ON p.id=n.post_id
      JOIN falk_forum_thread t ON t.id=p.thread_id WHERE n.account_id=$1 AND n.read_at IS NULL AND p.hidden_at IS NULL AND t.hidden_at IS NULL AND ${forThisMember}`,
  ],[me.id]);
  return { unread:unread.rows[0].count, notifications:rows.rows.map(n => ({ id:n.id, kind:(n.kind ?? 'thread') as 'thread' | 'comment', createdAt:n.created_at.toISOString(), read:!!n.read_at,
    post:n.post_id, thread:{ id:n.thread_id, title:n.title }, author:authorFrom(n) })) };
}

/** Marks the given notifications read, or all of them. */
export async function markRead(actorId: string, input: z.infer<typeof readInput>, db: PoolClient) {
  const me = await actor(db,actorId);
  const rows = await db.query(`UPDATE falk_forum_notification SET read_at=now() WHERE account_id=$1 AND read_at IS NULL
    AND ($2::uuid[] IS NULL OR id=ANY($2))`, [me.id,input.ids ?? null]);
  return { marked:rows.rowCount ?? 0 };
}

// Signed-in readers are looked up only to show moderators hidden content. If that lookup fails
// (signed out of Clerk, unverified, suspended), they read the forum like everyone else.
async function viewerOf(req: Request): Promise<Viewer> {
  if (!getAuth(req).userId) return null;
  try { const { account } = await authenticatedAccount(req); return { id:account.id, role:account.role }; }
  catch { return null; }
}
const member = async (req: Request) => (await authenticatedAccount(req)).account.id;
/**
 * Who is asking for an image, from the signed session alone. viewerOf can ask Clerk, which a conversation full of
 * images would ask dozens of times at once (and be rate-limited); this is one indexed query, outside any transaction.
 * A member Clerk has banned keeps a session for at most its lifetime, about a minute.
 */
async function imageViewer(req: Request): Promise<Viewer> {
  const clerkId = getAuth(req).userId;
  if (!clerkId) return null;
  const row = (await pool.query(`SELECT id,role FROM falk_account WHERE clerk_id=$1 AND realm=$2 AND status='active' AND email_verified AND deleted_at IS NULL`,
    [clerkId,realm()])).rows[0];
  return row ? { id:row.id as string, role:row.role as Role } : null;
}
const IMAGE_CACHE = { public:'public, max-age=300', private:'private, max-age=86400, immutable', none:'private, no-store' } as const;
export const imageQuery = z.object({ size:z.enum(['full','thumb']).catch('full') });
const write = <T>(fn: (db: PoolClient) => Promise<T>) => transaction(fn);
// Reads that re-check the actor take a row lock, so they use write(); read() is for public reads of several statements
// that must agree. A single statement needs no transaction.
const read = <T>(fn: (db: PoolClient) => Promise<T>) => transaction(fn,true);

const forum = Router();
forum.get('/categories', async (_req,res) => { res.json({ categories:await listCategories() }); });
forum.get('/categories/:id/threads', async (req,res) => {
  const { page, sort } = listQuery.parse(req.query);
  const listing = await read(db => listThreads(slug.parse(req.params.id),page,sort,db));
  if (!listing) throw new HttpError(404,'Category not found.');
  res.json(listing);
});
forum.get('/threads/:id', async (req,res) => {
  const id = z.uuid().parse(req.params.id);
  const { page } = pageQuery.parse(req.query);
  const viewer = await viewerOf(req);
  const detail = await read(db => threadDetail(id,page,viewer,db));
  if (!detail) throw new HttpError(404,'Thread not found.');
  res.json(detail);
});
forum.get('/records/:brand/:model', async (req,res) => {
  res.json({ threads:await recordThreads(`${slug.parse(req.params.brand)}/${slug.parse(req.params.model)}`) });
});
forum.get('/search', async (req,res) => {
  const { q } = searchQuery.parse(req.query);
  res.json({ threads:await searchForum(q) });
});
forum.get('/suggest', async (req,res) => {
  const { q } = searchQuery.parse(req.query);
  res.json({ threads:await suggestThreads(q) });
});
forum.post('/threads', async (req,res) => {
  const id = await member(req), input = threadInput.parse(req.body);
  res.status(201).json(await write(db => createThread(id,input,db)));
});
forum.post('/threads/:id/posts', async (req,res) => {
  const id = await member(req), thread = z.uuid().parse(req.params.id), input = replyInput.parse(req.body);
  res.status(201).json(await write(db => reply(id,thread,input,db)));
});
forum.patch('/posts/:id', async (req,res) => {
  const id = await member(req), post = z.uuid().parse(req.params.id), input = postInput.parse(req.body);
  const { removedImages, ...result } = await write(db => editPost(id,post,input,db));
  // The edit has committed, so a failed delete only leaves bytes that nothing serves any more.
  await Promise.allSettled(removedImages.map(removeImage));
  res.json(result);
});
// Checks the member before reading the body, so an anonymous caller never gets 8 MB read or an image decoded.
forum.delete('/posts/:id', async (req,res) => {
  const id = await member(req), post = z.uuid().parse(req.params.id);
  res.json(await write(db => deletePost(id,post,db)));
});
forum.post('/images', async (req,res,next) => {
  const id = await member(req);
  await write(db => actor(db,id));
  res.locals.member = id;
  next();
}, limitConcurrentImageUploads, express.raw({ type:() => true, limit:MAX_UPLOAD_BYTES }), async (req,res) => {
  const memberId = res.locals.member as string;
  try {
    if (!Buffer.isBuffer(req.body)) throw new HttpError(400,'Choose an image to upload.');
    const image = await rebuildImage(req.body);
    releaseImageUploadSlot(res);
    const id = randomUUID();
    await write(db => clearUnattachedImages(memberId,db));
    await storeImage(id,image.data,image.thumb);
    try { await write(db => addImage(memberId,id,{ width:image.width, height:image.height, bytes:image.data.length },db)); }
    catch (error) { await removeImage(id).catch(() => {}); throw error; }
    res.status(201).json({ image:{ id, width:image.width, height:image.height } });
  } finally {
    releaseImageUploadSlot(res);
  }
});
forum.get('/images/:id', async (req,res) => {
  const id = z.uuid().parse(req.params.id), { size } = imageQuery.parse(req.query);
  // One statement, so no transaction: none is held open while the reader is looked up.
  const access = await imageForServing(id,() => imageViewer(req));
  if (!access.allowed) throw new HttpError(404,'Image not found.');
  const data = await loadImage(id,size);
  // Only ever a WebP we made, and nothing a browser could run even if that were wrong.
  res.set({ 'Content-Type':'image/webp', 'Content-Disposition':'inline', 'X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; sandbox", 'Cross-Origin-Resource-Policy':'same-origin',
    'Cache-Control':IMAGE_CACHE[access.cache] }).send(data);
});
forum.post('/images/:id/hide', async (req,res) => {
  const id = await member(req), image = z.uuid().parse(req.params.id), { reason:why } = reasonInput.parse(req.body);
  res.json(await write(db => setImageHidden(id,image,true,why,db)));
});
forum.post('/images/:id/show', async (req,res) => {
  const id = await member(req), image = z.uuid().parse(req.params.id), { reason:why } = reasonInput.parse(req.body);
  res.json(await write(db => setImageHidden(id,image,false,why,db)));
});
forum.post('/images/:id/purge', async (req,res) => {
  const id = await member(req), image = z.uuid().parse(req.params.id), { reason:why } = reasonInput.parse(req.body);
  const result = await write(db => purgeImage(id,image,why,db));
  await removeImage(image);
  res.json(result);
});
forum.post('/posts/:id/vote', async (req,res) => {
  const id = await member(req), post = z.uuid().parse(req.params.id), input = voteInput.parse(req.body);
  res.json(await write(db => vote(id,post,input,db)));
});
forum.post('/posts/:id/reports', async (req,res) => {
  const id = await member(req), post = z.uuid().parse(req.params.id), input = reasonInput.parse(req.body);
  const result = await write(db => reportPost(id,post,input,db));
  await alertModerators(result.report);
  res.status(201).json(result);
});
forum.post('/posts/:id/remove-member', async (req,res) => {
  const id = await member(req), post = z.uuid().parse(req.params.id), { reason:why } = reasonInput.parse(req.body);
  res.json(await write(db => removeMember(id,post,why,db)));
});
forum.post('/posts/:id/hide', async (req,res) => {
  const id = await member(req), post = z.uuid().parse(req.params.id), { reason:why } = reasonInput.parse(req.body);
  res.json(await write(db => setPostHidden(id,post,true,why,db)));
});
forum.post('/posts/:id/show', async (req,res) => {
  const id = await member(req), post = z.uuid().parse(req.params.id), { reason:why } = reasonInput.parse(req.body);
  res.json(await write(db => setPostHidden(id,post,false,why,db)));
});
forum.post('/threads/:id/moderation', async (req,res) => {
  const id = await member(req), thread = z.uuid().parse(req.params.id), input = threadModeration.parse(req.body);
  res.json(await write(db => moderateThread(id,thread,input,db)));
});
forum.get('/reports', async (req,res) => {
  const id = await member(req);
  res.json({ reports:await write(db => listReports(id,db)) });
});
forum.post('/reports/:id/resolution', async (req,res) => {
  const id = await member(req), report = z.uuid().parse(req.params.id), input = reportResolution.parse(req.body);
  res.json(await write(db => resolveReport(id,report,input,db)));
});
forum.get('/notifications', async (req,res) => {
  const id = await member(req);
  res.json(await write(db => notifications(id,db)));
});
forum.post('/notifications/read', async (req,res) => {
  const id = await member(req), input = readInput.parse(req.body);
  res.json(await write(db => markRead(id,input,db)));
});
export default forum;

import type { PoolClient } from 'pg';
import { audit } from './accounts.ts';

// The forum's categories and their starter threads, applied by npm run forum:seed (scripts/forum-seed.ts).
type Starter = { title: string, body: string, pinned?: boolean, record?: string };
export const FORUM_CATEGORIES: readonly { id: string, name: string, description: string, threads: readonly Starter[] }[] = [
  { id:'general', name:'General & Community', description:'Conversation about watches and collecting, introductions, forum news and guidelines, and feedback on FALK Index.', threads:[
    { title:'Welcome to the FALK Forum', pinned:true, body:'This is where collectors, journalists and watchmakers can discuss watches, how they are made, and the FALK Index itself. Anyone can read, and you can post with your FALK Index account.' },
    { title:'Forum rules and research standards', pinned:true, body:'Be civil, and argue with the claim rather than the person. Say where a claim about how a watch is made comes from, and separate what you know first-hand from what you have heard.\n\nUse Report on any post that needs a moderator. Moderators hide posts rather than delete them, and each decision is recorded with a reason.' },
    { title:'Introduce yourself', body:'Who are you, and what brought you here? Collectors, journalists, watchmakers and the simply curious are all welcome.' },
    { title:'What are you wearing today?', body:'What is on your wrist, and why did you pick it this morning?' },
    { title:'Recent acquisitions', body:'Bought something lately? Tell us what it is, how you found it, and what you think of it now you have lived with it.' },
    { title:'Watches that changed your perspective', body:'Which watch changed how you think about watches? It could be one you own, one you handled once, or one you only read about.' },
    { title:'Unpopular watch opinions', body:'What do you believe about watches that most collectors would argue with? Make the case.' },
    { title:'Feature requests and feedback', body:'What should the forum or FALK Index do better? Tell us what you were trying to do and what got in the way.' },
  ] },
  { id:'watchmaking', name:'Watchmaking & Research', description:'How watches are made and who makes them: movements, cases and finishing, brands and independent watchmakers, patents, archives and supplier history.', threads:[
    { title:'Who actually manufactures Swiss watch cases?', body:'Case makers rarely appear in a brand\'s own story. What do we know about who makes them, and what sources show it?' },
    { title:'The major movement suppliers explained', body:'Use this thread to map the major movement suppliers: who makes what, who buys from whom, and how those relationships have changed. Please cite your sources.' },
    { title:'How much manufacturing does "Swiss Made" require?', body:'What does the label require in practice, what does it leave out, and where do readers commonly misunderstand it? Link to the rules where you can.' },
    { title:'Hand finishing vs. machine finishing', body:'How can you tell them apart, and how much does the difference matter to you? Close-up photographs and references are welcome.' },
    { title:'Independent watchmakers worth researching', body:'Which independents deserve a closer look, and what makes their work interesting? Say what you know first-hand and what you have read.' },
    { title:'Understanding the NOMOS manufacturing model', body:'What does NOMOS make itself, what does it buy in, and how is that documented? Share what you have found.' },
    { title:'Who are the most overlooked contemporary watchmakers?', body:'Who is doing serious work without getting much attention? Name them and explain why they should get more.' },
    { title:'Share interesting watchmaking patents', body:'Found a patent worth reading? Post the number, a link, and what it shows.' },
    { title:'Historical movement manufacturer relationships', body:'Use this thread to collect evidence of who supplied whom over time. Catalogues, ledgers, advertisements and caseback marks are all useful; please say where each one comes from.' },
    { title:'Help identify an unknown caliber', body:'Post clear photographs of the movement, along with any markings and measurements, and say what you have already ruled out.' },
    { title:'The watchmaking research archive', body:'A running list of useful archives, books, scanned catalogues and reference sites. Add a link and say what each is good for.' },
  ] },
  { id:'falk-index', name:'FALK Index Discussion', description:'Discuss specific records, scoring decisions, production archetypes, classification boundaries, and the methodology itself.', threads:[
    { title:'Understanding the eight archetypes', body:'Which archetypes make sense to you, and which are hard to apply? Examples from the records help most.\n\nThe archetypes: https://falkindex.com/archetypes/' },
    { title:'What separates an Artisan Atelier from an Artisan Établisseur?', body:'Where should the line between these two fall, and which records sit closest to it?' },
    { title:'Should manufacturing scale affect classification?', body:'Should the number of watches a maker produces change how it is classified, or should the classification look only at where the work is done?' },
    { title:'Discussing the J.N. Shapiro Infinity vs. Resurgence', record:'jn-shapiro/infinity', body:'What do the differences between these two records tell us, and do you agree with them? Please point to the evidence.\n\nThe Infinity: https://falkindex.com/records/jn-shapiro/infinity/\nThe Resurgence: https://falkindex.com/records/jn-shapiro/resurgence/' },
  ] },
];

/** Categories the forum opened with and later merged, and the category their threads moved to. Their old addresses redirect there. */
const RETIRED_CATEGORIES: ReadonlyMap<string, string> = new Map([['community','general'], ['brands','watchmaking'], ['research','watchmaking']]);
export const movedCategory = (id: string) => RETIRED_CATEGORIES.get(id);

/**
 * Brings the database in line with FORUM_CATEGORIES: names and order, threads moved out of retired categories (each move
 * recorded once in the audit log), and any missing starter thread created under `authorId`. Safe to run again: a thread
 * that already exists is left alone, along with its replies.
 */
export async function applyForumCategories(db: PoolClient, authorId: string) {
  for (const [position, c] of FORUM_CATEGORIES.entries()) {
    await db.query(`INSERT INTO falk_forum_category(id,name,description,position) VALUES($1,$2,$3,$4)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,position=excluded.position`, [c.id, c.name, c.description, position]);
  }
  // Move before creating starters, so a starter thread that moved is found in its new category rather than made again.
  // The audit event lists every moved thread under the category it left, so the merge can be traced or undone exactly.
  const threads: Record<string, string[]> = {};
  // Lock the retired categories first: a thread being started in one meanwhile waits, then fails cleanly, instead of
  // landing between the move and the delete and aborting the merge.
  await db.query('SELECT id FROM falk_forum_category WHERE id = ANY($1) FOR UPDATE', [[...RETIRED_CATEGORIES.keys()]]);
  for (const [from, to] of RETIRED_CATEGORIES) {
    const moved = (await db.query('UPDATE falk_forum_thread SET category_id=$2 WHERE category_id=$1 RETURNING id', [from, to])).rows.map(r => r.id as string);
    const retired = (await db.query('DELETE FROM falk_forum_category WHERE id=$1', [from])).rowCount ?? 0;
    if (moved.length || retired) threads[from] = moved;
  }
  if (Object.keys(threads).length)
    await audit(db, authorId, null, 'forum_categories_merged', 'Merged the forum into fewer categories', { into:Object.fromEntries(RETIRED_CATEGORIES), threads });
  let created = 0;
  for (const c of FORUM_CATEGORIES) for (const t of c.threads) {
    if ((await db.query('SELECT 1 FROM falk_forum_thread WHERE category_id=$1 AND title=$2', [c.id, t.title])).rowCount) continue;
    const thread = (await db.query('INSERT INTO falk_forum_thread(category_id,author_id,title,watch_id,pinned) VALUES($1,$2,$3,$4,$5) RETURNING id',
      [c.id, authorId, t.title, t.record ?? null, !!t.pinned])).rows[0].id;
    await db.query('INSERT INTO falk_forum_post(thread_id,author_id,body) VALUES($1,$2,$3)', [thread, authorId, t.body]);
    created++;
  }
  return { created, moved:Object.values(threads).reduce((sum, ids) => sum + ids.length, 0) };
}

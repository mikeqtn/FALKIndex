import { parseArgs } from 'node:util';
import { pool, transaction } from '../server/db.ts';
import { realm } from '../server/accounts.ts';
import { applyForumCategories, FORUM_CATEGORIES } from '../server/forumCategories.ts';

// The forum's categories and starter threads (server/forumCategories.ts). Safe to run again: categories are updated
// in place, threads in a retired category move to its replacement, and a thread that already exists is left alone,
// along with its replies. npm run forum:seed -- --author <username>
const { values: { author } } = parseArgs({ options:{ author:{ type:'string' } } });
if (!author) throw new Error('Usage: npm run forum:seed -- --author <username of an administrator>');
try {
  const { created, moved } = await transaction(async db => {
    const account = (await db.query('SELECT id FROM falk_account WHERE realm=$1 AND lower(username)=lower($2) AND deleted_at IS NULL', [realm(),author])).rows[0];
    if (!account) throw new Error(`No account has the username ${author}.`);
    return applyForumCategories(db, account.id);
  });
  console.log(`Forum ready: ${FORUM_CATEGORIES.length} categories, ${created} new threads, ${moved} threads moved from retired categories.`);
} finally { await pool.end(); }

// Open every public page on phone-sized screens in WebKit (Safari's engine), against the built app.
// Run with `npm run test:phone` after `npm run build`; it needs `npx playwright install webkit` once.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { chromium, webkit, devices } from 'playwright';
import { createApp, attachProductionSite } from '../server/index.ts';
import { pool } from '../server/db.ts';

assert.ok(existsSync('dist/server/entry.mjs'), 'Run npm run build before npm run test:phone');
const app = createApp();
await attachProductionSite(app);
const server = createServer(app);
await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
assert.ok(address && typeof address !== 'string');
const base = `http://127.0.0.1:${address.port}`;
const browser = await webkit.launch();
after(async () => { await browser.close(); await new Promise<void>(resolve => server.close(() => resolve())); });

// One record with photos, one with a profile and none, one still at confidence D, plus every other public page.
const pages = ['/', '/records/', '/records/nomos/tangente-neomatik/', '/records/jn-shapiro/resurgence/', '/records/omega/speedmaster-moonwatch-3861/',
  '/archetypes/', '/methodology/', '/sources/', '/data/', '/about/', '/privacy/', '/terms/', '/organizations/tudor/', '/corrections/', '/help/', '/no-such-page/',
  '/forum/', '/forum/search/?q=movement', '/forum/new/', '/forum/notifications/', '/forum/moderation/', '/forum/records/nomos/tangente-neomatik/', '/forum/no-such-category/'];
const missing = new Set(['/no-such-page/', '/forum/no-such-category/']);

// Category and thread pages need a thread, and CI's database starts with none. Its long unbroken text is
// what pushes a phone page sideways. CI only, because forum threads and posts can't be deleted afterwards.
if (process.env.CI) {
  const word = 'Calibre'.repeat(18);
  await pool.query("INSERT INTO falk_forum_category(id,name,description,position) VALUES('phone-check','Phone check','Test category',99) ON CONFLICT DO NOTHING");
  const author = (await pool.query("INSERT INTO falk_account(realm,clerk_id,username,email_verified) VALUES('phone-check',gen_random_uuid()::text,'phone_check',true) RETURNING id")).rows[0].id;
  const thread = (await pool.query("INSERT INTO falk_forum_thread(category_id,author_id,title,watch_id) VALUES('phone-check',$1,$2,'nomos/tangente-neomatik') RETURNING id", [author, `Movement ${word}`])).rows[0].id;
  await pool.query('INSERT INTO falk_forum_post(thread_id,author_id,body) VALUES($1,$2,$3)', [thread, author, `See https://example.com/${word}/${word} and ${word}.`]);
  pages.push('/forum/phone-check/', `/forum/t/${thread}/`);
}

for (const name of ['iPhone SE', 'iPhone 14']) {
  test(`${name}: the home page title and its search are on the first screen`, async () => {
    const context = await browser.newContext({ ...devices[name], reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(`${base}/`, { waitUntil: 'load' });
    const [bottom, height] = await page.evaluate(() => [Math.max(...['h1', '#home-q'].map(s => document.querySelector(s)!.getBoundingClientRect().bottom)), innerHeight]);
    assert.ok(bottom <= height, `the title or the search ends at ${bottom}px, below the ${height}px screen`);
    await context.close();
  });

  test(`${name}: the forum and the main site link to each other`, async () => {
    const context = await browser.newContext({ ...devices[name], reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(`${base}/forum/`, { waitUntil: 'load' });
    await page.locator('.f-menu-button').click(); // on a phone, the link back moves from the top bar to the menu
    await page.locator('.f-side-home a').click();
    await page.waitForURL(url => url.pathname === '/');
    await page.locator('.nav-menu summary').click();
    await page.locator('.nav-links a', { hasText: /^Forum$/ }).click();
    await page.waitForURL(url => url.pathname === '/forum/');
    await context.close();
  });

  test(`${name}: no page scrolls sideways or throws`, async () => {
    const context = await browser.newContext({ ...devices[name], reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(`${page.url()}: ${e.message}`));
    for (const path of pages) {
      const response = await page.goto(`${base}${path}`, { waitUntil: 'load' });
      assert.equal(response!.status(), missing.has(path) ? 404 : 200, path);
      const { overflow, wide } = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        // The widest elements, to say where an overflow comes from.
        wide: [...document.querySelectorAll('body *')].filter(el => el.getBoundingClientRect().right > innerWidth + 1)
          .slice(0, 3).map(el => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`),
      }));
      assert.ok(overflow <= 0, `${path} scrolls sideways by ${overflow}px on ${name} (${wide.join(', ')})`);
    }
    assert.deepEqual(errors, []);
    await context.close();
  });

  // The profile is what a record is for, so on a phone it comes straight after the header, ahead of the summary
  // and the photos, and starts on the first screen. One record with photos, one without.
  test(`${name}: a record's profile starts on the first screen, above the summary`, async () => {
    const context = await browser.newContext({ ...devices[name], reducedMotion: 'reduce' });
    const page = await context.newPage();
    for (const path of ['/records/nomos/tangente-neomatik/', '/records/omega/speedmaster-moonwatch-3861/']) {
      await page.goto(`${base}${path}`, { waitUntil: 'load' });
      const { profile, firstRow, summary, photos, screen } = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)?.getBoundingClientRect();
        const top = (s: string) => { const b = box(s); return b ? b.top + scrollY : null; };
        const row = box('#profile tbody tr');
        return { profile: top('#profile'), firstRow: row ? row.bottom + scrollY : null, summary: top('.summary'), photos: top('.photos'), screen: innerHeight };
      });
      assert.ok(profile !== null && firstRow !== null && summary !== null,
        `${path} has a #profile with score rows and a summary (a confidence-D record has no profile: pick another record)`);
      assert.ok(firstRow <= screen, `${path}: the first score row ends at ${firstRow}px, below the first screen (${screen}px) on ${name}`);
      assert.ok(profile < summary, `${path}: the profile comes after the summary on ${name}`);
      if (photos !== null) assert.ok(profile < photos, `${path}: the profile comes after the photos on ${name}`);
    }
    await context.close();
  });
}

// The header search sits in the sticky header. Scroll-padding on <html> once made the browser scroll
// the page up on every keystroke there, trying to bring the box out from "under" the header.
test('desktop: typing in the header search leaves the page where it is, and section links still clear the header', async () => {
  const desktop = await chromium.launch();
  try {
    const page = await desktop.newPage({ viewport: { width: 1400, height: 900 } });
    await page.goto(`${base}/methodology/`, { waitUntil: 'load' });
    await page.evaluate(() => scrollTo(0, 1500));
    await page.locator('#nav-q').focus();
    for (const key of 'omega') await page.keyboard.type(key);
    assert.equal(await page.evaluate(() => scrollY), 1500);
    await page.evaluate(() => { (document.activeElement as HTMLElement).blur(); location.hash = 'rules'; });
    const gap = await page.evaluate(() => document.getElementById('rules')!.getBoundingClientRect().top - document.querySelector('.site-nav')!.getBoundingClientRect().bottom);
    assert.ok(gap >= 0 && gap < 40, `#rules lands ${gap}px below the header`);
  } finally { await desktop.close(); }
});

test('desktop: a header search suggestion opens that record, and a broad search still lists records', async () => {
  const desktop = await chromium.launch();
  try {
    const page = await desktop.newPage({ viewport: { width: 1400, height: 900 } });
    const search = async (text: string, pick?: 'click' | 'arrow') => {
      await page.goto(`${base}/methodology/`, { waitUntil: 'load' });
      await page.locator('#nav-q').fill(text);
      if (pick === 'click') await page.locator('#nav-suggest li[role="option"]').first().dispatchEvent('pointerdown');
      else { if (pick === 'arrow') await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); }
      // The methodology page is already loaded, so wait for the address to change, not for "load".
      await page.waitForURL(url => url.pathname !== '/methodology/');
      return new URL(page.url()).pathname + new URL(page.url()).search;
    };
    assert.equal(await search('speedmaster moonwatch', 'click'), '/records/omega/speedmaster-moonwatch-3861/');
    assert.equal(await search('speedmaster moonwatch', 'arrow'), '/records/omega/speedmaster-moonwatch-3861/');
    assert.equal(await search('speedmaster moonwatch'), '/records/omega/speedmaster-moonwatch-3861/', 'one match: Enter opens it');
    assert.match(await search('tudor'), /^\/records\/\?q=tudor$/, 'several matches: Enter searches');
  } finally { await desktop.close(); }
});

test('desktop: the home search suggests watches as the reader types, and a suggestion opens that record', async () => {
  const desktop = await chromium.launch();
  try {
    const page = await desktop.newPage({ viewport: { width: 1400, height: 900 } });
    await page.goto(`${base}/`, { waitUntil: 'load' });
    await page.locator('#home-q').fill('speedmaster moonwatch');
    const option = page.locator('#home-suggest li[role="option"]').first();
    await option.waitFor();
    assert.equal(await page.locator('#home-q').getAttribute('aria-expanded'), 'true');
    // A finger landing on a suggestion may be the start of a scroll, so it opens nothing until it lifts.
    await option.dispatchEvent('pointerdown', { pointerType: 'touch' });
    await page.waitForTimeout(300);
    assert.equal(new URL(page.url()).pathname, '/', 'a touch that has not lifted opens nothing');
    await option.dispatchEvent('pointerup', { pointerType: 'touch' });
    await page.waitForURL(url => url.pathname !== '/');
    assert.equal(new URL(page.url()).pathname, '/records/omega/speedmaster-moonwatch-3861/');
  } finally { await desktop.close(); }
});

// The hero heading grows with window width but the hero was capped at window height, so on wide, short
// windows its buttons ran past the bottom of the tile and were cut off.
test('desktop: the home page title and its search are on the first screen, even on short, wide windows', async () => {
  const desktop = await chromium.launch();
  try {
    for (const [width, height] of [[1300, 560], [1440, 620], [1920, 600], [1440, 900]]) {
      const page = await desktop.newPage({ viewport: { width, height } });
      await page.goto(`${base}/`, { waitUntil: 'load' });
      const bottom = await page.evaluate(() => Math.max(...['h1', '#home-q'].map(s => document.querySelector(s)!.getBoundingClientRect().bottom)));
      assert.ok(bottom <= height, `at ${width}×${height} the title or the search ends at ${bottom}px, below the first screen`);
      await page.close();
    }
  } finally { await desktop.close(); }
});

// The papers on the home page card switch between the watches that have photographs.
test('desktop: choosing a watch on the home page card shows that watch\'s papers', async () => {
  const desktop = await chromium.launch();
  try {
    const page = await desktop.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${base}/`, { waitUntil: 'load' });
    const shown = () => page.$$eval('#papers .sheet', els => (els as HTMLElement[]).filter(e => !e.hidden).map(e => e.getAttribute('aria-label')));
    const first = await shown();
    assert.equal(first.length, 1, 'one watch\'s papers at a time');
    await page.locator('#papers .pick button').nth(1).click();
    const second = await shown();
    assert.equal(second.length, 1);
    assert.notEqual(second[0], first[0], 'the second button shows another watch');
    assert.equal(await page.locator('#papers .pick button').nth(1).getAttribute('aria-pressed'), 'true');
  } finally { await desktop.close(); }
});

// An automated accessibility (axe) finding: small tap targets on /sources/, and the same links on record pages.
test('desktop: source links are large enough to tap', async () => {
  const desktop = await chromium.launch();
  try {
    const page = await desktop.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(`${base}/sources/`, { waitUntil: 'load' });
    const small = await page.$$eval('.meta a', links => links.map(a => a.getBoundingClientRect().height).filter(h => h < 24));
    assert.deepEqual(small, [], 'every source link is at least 24px tall');
    // The same links under each claim on a record page. Supporting and context evidence start folded, so open the
    // folds first; then only the picked dimension's panel is visible, and hidden panels measure 0px.
    await page.goto(`${base}/records/omega/speedmaster-moonwatch-3861/`, { waitUntil: 'load' });
    await page.$$eval('details.ev-fold', folds => folds.forEach(d => { (d as HTMLDetailsElement).open = true; }));
    const claimLinks = await page.$$eval('.src a', links => links.map(a => a.getBoundingClientRect().height));
    assert.ok(claimLinks.some(h => h > 0), 'an evidence panel with source links is open');
    assert.deepEqual(claimLinks.filter(h => h > 0 && h < 24), [], 'every claim source link is at least 24px tall');
  } finally { await desktop.close(); }
});

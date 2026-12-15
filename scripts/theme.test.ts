import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { saveTheme, THEME_SCRIPT } from '../src/lib/inline-scripts.mjs';

const css = (name: string) => readFileSync(new URL(`../src/styles/${name}`, import.meta.url), 'utf8');

// The light-mode tokens: the first :root block in shared.css, before the dark overrides.
function lightTokens() {
  const block = /:root\s*\{([\s\S]*?)\n\}/.exec(css('shared.css'))?.[1] ?? '';
  return new Map([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()]));
}

// One declaration from the first rule whose selector is exactly `selector`.
function declaration(sheet: string, selector: string, property: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(sheet)?.[1] ?? '';
  const value = new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+);`).exec(body)?.[1];
  assert.ok(value, `${selector} sets ${property}`);
  return value.trim();
}

function resolve(value: string, tokens: Map<string, string>): string {
  const ref = /^var\(--([\w-]+)\)$/.exec(value);
  if (!ref) return value;
  const next = tokens.get(ref[1]);
  assert.ok(next, `--${ref[1]} is defined in light mode`);
  return resolve(next, tokens);
}

// WCAG 2 contrast ratio between two #RRGGBB colours.
function contrast(a: string, b: string) {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('in light mode the footer wordmark stands out from the footer, and its letters from the bars', () => {
  const tokens = lightTokens(), global = css('global.css');
  const footer = resolve(declaration(global, '.site-footer', 'background'), tokens);
  const bar = resolve(declaration(global, '.footer-mark span', 'background'), tokens);
  const letter = resolve(declaration(global, '.footer-mark span', 'color'), tokens);
  for (const hex of [footer, bar, letter]) assert.match(hex, /^#[0-9A-Fa-f]{6}$/);
  // WCAG 1.4.11 (graphics) and 1.4.3 (large text) both ask for 3:1.
  assert.ok(contrast(bar, footer) >= 3, `bars ${bar} on footer ${footer}: ${contrast(bar, footer).toFixed(2)}:1`);
  assert.ok(contrast(letter, bar) >= 3, `letters ${letter} on bars ${bar}: ${contrast(letter, bar).toFixed(2)}:1`);
});

// Runs the inline script against a given cookie and localStorage value, and returns the theme it applied.
function applied(cookie: string, stored: string | null, storageThrows = false) {
  const documentElement = { dataset: {} as { theme?: string } };
  runInNewContext(THEME_SCRIPT, {
    document: { cookie, documentElement },
    localStorage: { getItem: () => { if (storageThrows) throw new Error('blocked'); return stored; } },
  });
  return documentElement.dataset.theme;
}

test('the shared cookie decides the theme, so both sites agree', () => {
  assert.equal(applied('falk-theme=dark', 'light'), 'dark');
  assert.equal(applied('__client_uat=1; falk-theme=light', 'dark'), 'light');
  assert.equal(applied('falk-theme=dark', null, true), 'dark', 'blocked storage does not matter');
});

test('without the cookie, a choice saved on this site still applies; otherwise the system setting does', () => {
  assert.equal(applied('', 'dark'), 'dark');
  assert.equal(applied('', null), undefined);
  assert.equal(applied('', null, true), undefined);
  assert.equal(applied('not-falk-theme=dark', null), undefined);
  assert.equal(applied('falk-theme=purple', 'nonsense'), undefined);
});

test('saveTheme shares the cookie across falkindex.com only, and keeps the local copy', () => {
  const saved = (hostname: string, protocol = 'https:') => {
    const stored: string[] = [], doc = { cookie:'' };
    Object.assign(globalThis, { document:doc, localStorage:{ setItem:(_: string, v: string) => stored.push(v) } });
    saveTheme('dark', { hostname, protocol });
    assert.deepEqual(stored, ['dark']);
    return doc.cookie;
  };
  for (const host of ['falkindex.com', 'forum.falkindex.com']) {
    assert.equal(saved(host), 'falk-theme=dark; Path=/; Max-Age=31536000; Domain=falkindex.com; SameSite=Lax; Secure');
  }
  assert.doesNotMatch(saved('notfalkindex.com'), /Domain/);
  assert.doesNotMatch(saved('falkindex.com.example.org'), /Domain/);
  assert.equal(saved('localhost', 'http:'), 'falk-theme=dark; Path=/; Max-Age=31536000; SameSite=Lax');
});

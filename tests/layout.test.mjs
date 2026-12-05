import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const css = readFileSync(new URL('styles.css', root), 'utf8');

test('Chrome extension popup has an intrinsic height and cannot collapse via 100vh', () => {
  const cssFixed = css.slice(css.lastIndexOf('/* v1.1.9 — Fix collapsed Chrome action popup'));
  assert.match(cssFixed, /html\s*\{[^}]*height:\s*580px\s*;/);
  assert.match(cssFixed, /body\s*\{[^}]*height:\s*580px\s*;/);
  assert.match(cssFixed, /\.shell\s*\{[^}]*height:\s*100%\s*;/);
  assert.doesNotMatch(cssFixed.replace(/\/\*[\s\S]*?\*\//g, ""), /100(?:d|s|l)?vh/);
  assert.match(css, /main\s*\{[^}]*overflow-y:\s*auto/);
  assert.match(cssFixed, /main\s*::-webkit-scrollbar[\s\S]*?display:\s*none/);
});

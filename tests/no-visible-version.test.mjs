import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const popup = readFileSync(new URL('popup.html', root), 'utf8');
const readme = readFileSync(new URL('README.md', root), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('manifest.json', root), 'utf8'));

test('do not show numbered release labels in Authen App popup or distributed README', () => {
  const releaseNumber = /\bv?\d+\.\d+\.\d+\b/g;
  assert.doesNotMatch(popup, releaseNumber);
  assert.doesNotMatch(readme, releaseNumber);
  assert.equal(manifest.version_name, 'Authen App');
  assert.match(manifest.version, /^\d+(?:\.\d+){0,3}$/);
});

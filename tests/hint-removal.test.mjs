import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
test('remove reorder instruction banner without removing drag and keyboard support', () => {
  const html=read('popup.html'), js=read('popup.js'), css=read('styles.css');
  assert.doesNotMatch(html,/id="reorderHint"/);
  assert.doesNotMatch(js,/\$\('reorderHint'\)/);
  assert.doesNotMatch(css,/\.reorder-hint\s*\{/);
  assert.match(js,/handle\.draggable=canDrag/);
  assert.match(js,/handle\.setAttribute\('aria-label'/);
  assert.match(css,/\.drag-handle\s*\{/);
});

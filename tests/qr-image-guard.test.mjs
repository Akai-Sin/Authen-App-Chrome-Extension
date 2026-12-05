import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readImageDimensions,guardImageDimensions} from '../qr-image-guard.js';
test('PNG dimensions checked before decoding any bitmap',()=>{
  const image=new Uint8Array(readFileSync(new URL('fixtures/0-3-8.png',import.meta.url)));
  const dimensions=guardImageDimensions(image);
  assert.ok(dimensions.width>0&&dimensions.width<=6500);
  assert.ok(dimensions.height>0&&dimensions.height<=6500);
  const forged=image.slice();const view=new DataView(forged.buffer);
  view.setUint32(16,60000,false);view.setUint32(20,60000,false);
  assert.throws(()=>guardImageDimensions(forged),/quá lớn/);
});
test('unsupported/truncated files rejected before image decoder allocation',()=>{
  assert.throws(()=>readImageDimensions(new Uint8Array([1,2,3])),/nhận dạng/);
  const jpg=new Uint8Array([255,216,255,192,0,17,8,0,250,0,250,3,1,1]);
  assert.deepEqual(readImageDimensions(jpg),{width:250,height:250});
});

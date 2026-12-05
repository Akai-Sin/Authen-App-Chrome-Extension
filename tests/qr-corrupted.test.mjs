import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {decodeQR} from '../qr-decoder.js';
const require=createRequire(import.meta.url);
let sharp;
try {sharp=require('sharp');}
catch {
  // Support global test dependencies without depending on a particular Node version.
  const {dirname,resolve}=require('node:path');
  sharp=require(resolve(dirname(process.execPath),'..','lib','node_modules','sharp'));
}
test('QR repairs a few inverted modules via Reed-Solomon',async()=>{
  const file=fileURLToPath(new URL('fixtures/corrupted.png',import.meta.url));
  const {data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(decodeQR({width:info.width,height:info.height,data}),readFileSync(new URL('fixtures/uri.txt',import.meta.url),'utf8'));
});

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
const image=fileURLToPath(new URL('fixtures/1-6-8.png',import.meta.url));
const uri=readFileSync(new URL('fixtures/uri.txt',import.meta.url),'utf8');
for(const angle of [0,90,180,270]){
 test('QR rotated '+angle,async()=>{
  const {data,info}=await sharp(image).rotate(angle).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.equal(decodeQR({width:info.width,height:info.height,data}),uri);
 });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {decodeQR} from '../qr-decoder.js';
const require=createRequire(import.meta.url);
const sharp=require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/sharp/lib/index.js');
const uri=readFileSync(new URL('fixtures/uri.txt',import.meta.url),'utf8');
for(const file of readdirSync(new URL('fixtures/',import.meta.url)).filter(f=>f.endsWith('.png'))){
  test('QR '+file,async()=>{
    const {data,info}=await sharp(fileURLToPath(new URL('fixtures/'+file,import.meta.url))).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    assert.equal(decodeQR({width:info.width,height:info.height,data}),uri);
  });
}

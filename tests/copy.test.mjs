import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {totp,totpForCopy} from '../totp.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const account={type:'totp',secret:'JBSWY3DPEHPK3PXP',period:30,digits:6,algorithm:'SHA1'};
test('copy-ready TOTP is exact at a stable instant',async()=>{
  const at=12_345_000;
  const result=await totpForCopy(account,{now:()=>at});
  assert.equal(result.code,await totp(account,at));
  assert.equal(result.expiresAt,12_360_000);
});
test('copy-ready TOTP waits for a new period if fewer than 4 seconds remain',async()=>{
  let at=29_700;
  const waits=[];
  const result=await totpForCopy(account,{now:()=>at,wait:async ms=>{waits.push(ms);at+=ms;}});
  assert.equal(waits.length,1);
  assert.equal(result.code,await totp(account,at));
  assert.equal(result.expiresAt,60_000);
});
test('copy-ready TOTP regenerates after crypto crosses a period',async()=>{
  let at=5_000,attempts=0;
  const result=await totpForCopy(account,{now:()=>at,calculate:async(a,t)=>{
    attempts++;
    if(attempts===1)at+=31_000;
    return totp(a,t);
  }});
  assert.equal(attempts,2);
  assert.equal(result.code,await totp(account,at));
  assert.equal(result.expiresAt,60_000);
});
test('copy-ready TOTP rejects invalid periods',async()=>{
  await assert.rejects(totpForCopy({...account,period:0}),/./);
  await assert.rejects(totpForCopy({...account,period:121}),/Chu kỳ/);
});

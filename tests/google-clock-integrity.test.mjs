import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NetworkClock,fetchTimeSample,bracketGoogleTime,GOOGLE_TIME_SOURCE} from '../network-time.js';
import {totp} from '../totp.js';

const base=Date.UTC(2026,11,6,5,0,10)+105;
function serverMock({rtt=45,start=base,age=null}={}){
  let mono=0,wall=0;
  return {
    fetcher:async url=>{
      const stamp=start+mono+rtt/2;
      mono+=rtt;
      return {ok:true,url,headers:{get:k=>k==='date'
        ?new Date(Math.floor(stamp/1000)*1000).toUTCString():k==='age'?age:null}};
    },
    now:()=>mono,wait:async ms=>{mono+=ms;},
    actual:()=>start+mono,
    wallNow:()=>wall,
    windows:next=>{wall=next;}
  };
}
function newClock(sim){return new NetworkClock({fetcher:sim.fetcher,monotonic:sim.now,wallNow:sim.wallNow,
  wait:sim.wait,nonce:()=>String(sim.now())});}

test('Google Date response with Age:0 can be calibrated',async()=>{
  const sim=serverMock({age:'0'});
  const clock=newClock(sim);
  const result=await clock.sync();
  assert.ok(result.samples>=2);
  assert.ok(result.uncertaintyMs<550);
});

test('large network jitter does not get reported as a successful precise clock',()=>{
  assert.throws(()=>bracketGoogleTime([
    {utcSecondMs:2000,beginMono:0,endMono:1000},
    {utcSecondMs:3000,beginMono:1001,endMono:3000}
  ]),/Độ trễ|mâu thuẫn/);
});

test('TOTP time and account-specific periods stay tied to Google while Windows jumps',async()=>{
  const sim=serverMock({start:Date.UTC(2026,11,6,5,0,10)+105,rtt:55});
  const clock=newClock(sim);
  await clock.sync();
  const account={secret:'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',digits:8,period:60,algorithm:'SHA1'};
  const calculated=await totp(account,clock.now());
  assert.equal(calculated,await totp(account,sim.actual()));
  sim.windows(Date.UTC(2035,4,3,5,0,0));
  assert.equal(await totp(account,clock.now()),calculated);
  sim.windows(-99999999999);
  assert.equal(await totp(account,clock.now()),calculated);
});

test('Google time is visible and version numbers are not shown on main popup',()=>{
  const js=readFileSync(new URL('../popup.js',import.meta.url),'utf8');
  const html=readFileSync(new URL('../popup.html',import.meta.url),'utf8');
  assert.match(js,/function refreshNetworkClockDisplay\(\)/);
  assert.match(js,/timeZone:'Asia\/Ho_Chi_Minh'/);
  assert.match(html,/id="clockSourceIndicator"/);
  assert.match(html,/id="googleTimeNow"/);
  assert.ok(!/\bv?\d+\.\d+\.\d+\b/.test(html));
});

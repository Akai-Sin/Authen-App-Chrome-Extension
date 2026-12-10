import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NetworkClock,bracketNetworkTime,GOOGLE_TIME_SOURCE,CLOUDFLARE_TIME_SOURCE,MAX_GOOGLE_CLOCK_AGE_MS} from '../network-time.js';
function sim({googleFails=false,cloudflareFails=false,stale=false}={}){
  let mono=0,windows=1234567;const calls=[];
  const fetcher=async(url,options)=>{
    const source=new URL(url).hostname;calls.push(source);
    if((source==='www.google.com'&&googleFails)||(source==='www.cloudflare.com'&&cloudflareFails))throw Error('offline');
    const time=(stale?0:1_780_000_000_200+mono+40);
    mono+=50;
    return {ok:true,url,headers:{get:name=>name.toLowerCase()==='date'?new Date(Math.floor(time/1000)*1000).toUTCString():null}};
  };
  return {
    fetcher,monotonic:()=>mono,wait:async ms=>{mono+=ms},nonce:()=>String(calls.length+1),
    calls,changeWindows:v=>{windows=v},readWindows:()=>windows,advance:ms=>{mono+=ms}
  };
}
test('Google time is primary and Cloudflare is not contacted when Google succeeds',async()=>{
  const s=sim(),clock=new NetworkClock(s);
  const info=await clock.sync({allowGoogle:true,allowCloudflare:true});
  assert.equal(info.sourceKey,'google');assert.ok(s.calls.every(x=>x==='www.google.com'));
  assert.ok(clock.now()>1_700_000_000_000);
});
test('Cloudflare is used automatically when Google HTTPS fails',async()=>{
  const s=sim({googleFails:true}),clock=new NetworkClock(s);
  const info=await clock.sync({allowGoogle:true,allowCloudflare:true});
  assert.equal(info.sourceKey,'cloudflare');assert.equal(info.fallback,true);
  assert.ok(s.calls.includes('www.google.com'));assert.ok(s.calls.includes('www.cloudflare.com'));
});
test('no Windows clock fallback before a sync, or after expiry',async()=>{
  const s=sim(),clock=new NetworkClock(s);
  assert.equal(clock.now(),null);
  await clock.sync({allowGoogle:true,allowCloudflare:true});
  const time=clock.now();s.changeWindows(-99999999999);s.advance(20000);
  assert.equal(clock.now(),time+20000);
  s.changeWindows(9999999999999);assert.equal(clock.now(),time+20000);
  s.advance(MAX_GOOGLE_CLOCK_AGE_MS);assert.equal(clock.now(),null);
});
test('both sources unavailable means no TOTP time',async()=>{
  const s=sim({googleFails:true,cloudflareFails:true}),clock=new NetworkClock(s);
  await assert.rejects(()=>clock.sync({allowGoogle:true,allowCloudflare:true}),/Google|Cloudflare/);
  assert.equal(clock.now(),null);
});
test('inconsistent samples are rejected',()=>{
  assert.throws(()=>bracketNetworkTime([
    {utcSecondMs:1000,beginMono:0,endMono:10},
    {utcSecondMs:1000,beginMono:1700,endMono:1710}
  ]),/không tăng|mâu thuẫn/);
});
test('Chrome extension requires both time hosts at install or update',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url),'utf8'));
  const popup=readFileSync(new URL('../popup.js',import.meta.url),'utf8');
  assert.deepEqual(manifest.host_permissions,['https://www.google.com/*','https://www.cloudflare.com/*']);
  assert.doesNotMatch(popup,/chrome\.permissions\.request|timeSyncEnabled/);
  assert.doesNotMatch(popup,/Date\.now\(\)/);
  assert.match(popup,/otpNowStrict/);
  assert.match(popup,/clockReady/);
});

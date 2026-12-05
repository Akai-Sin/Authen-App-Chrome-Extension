import test from 'node:test';
import assert from 'node:assert/strict';
import {NetworkClock,fetchTimeSample} from '../network-time.js';

const source={name:'Google',url:'https://www.google.com/generate_204'};
const source2={name:'Cloudflare',url:'https://www.cloudflare.com/cdn-cgi/trace'};
const date='Sat, 05 Dec 2026 16:45:12 GMT';
const utc=Date.parse(date);

function response(url,dateValue=date){
  return {ok:true,url,headers:{get:name=>name.toLowerCase()==='date'?dateValue:null}};
}

test('falls back to device time before calibration',()=>{
  const clock=new NetworkClock({wallNow:()=>59_000,monotonic:()=>30,fetcher:async url=>response(url)});
  assert.equal(clock.now(),59_000);
});

test('server Date is used instead of incorrect Windows clock',async()=>{
  let mono=120;
  const clock=new NetworkClock({wallNow:()=>1234,monotonic:()=>mono,
    fetcher:async url=>{mono+=120;return response(url);}});
  const result=await clock.sync();
  assert.ok(Math.abs(clock.now()-(utc+560))<=1200);
  assert.ok(result.source.includes('Google'));
  assert.ok(Math.abs(result.offsetMs)>1000);
  mono+=5000;
  assert.ok(Math.abs(clock.now()-(utc+5560))<=1200);
});

test('rejects conflicting network time sources and continues device time',async()=>{
  const clock=new NetworkClock({wallNow:()=>1234,monotonic:()=>50,
    sources:[source,source2],fetcher:async url=>response(url,url.includes('cloudflare')?'Sat, 05 Dec 2026 17:45:12 GMT':date)});
  await assert.rejects(()=>clock.sync(),/không khớp/);
  assert.equal(clock.now(),1234);
});

test('does not accept missing Date header',async()=>{
  await assert.rejects(()=>fetchTimeSample(source,{monotonic:()=>4,wallNow:()=>5,fetcher:async url=>response(url,'')}),/UTC/);
});

test('does not accept redirects to untrusted origins',async()=>{
  await assert.rejects(()=>fetchTimeSample(source,{monotonic:()=>4,wallNow:()=>5,fetcher:async()=>response('https://example.org/')}),/không tin cậy/);
});

test('calibration falls back to one source when the other fails',async()=>{
  const clock=new NetworkClock({wallNow:()=>3000,monotonic:()=>100,
    fetcher:async url=>url.includes('google')?response(url):Promise.reject(new Error('Network offline'))});
  const result=await clock.sync();
  assert.equal(result.source,'Google');
  assert.equal(result.corroborated,false);
});

test('failed re-sync retains previous valid calibration',async()=>{
  let fail=false;
  const clock=new NetworkClock({wallNow:()=>999,monotonic:()=>0,
    fetcher:async url=>fail?Promise.reject(new Error('no connectivity')):response(url)});
  await clock.sync();
  const previous=clock.now();fail=true;
  await assert.rejects(()=>clock.sync(),/HTTPS/);
  assert.equal(clock.now(),previous);
});

test('TOTP library accepts calibrated time without changing HOTP behavior',async()=>{
  const {totp,timeRemaining}=await import('../totp.js');
  const account={type:'totp',secret:'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',algorithm:'SHA1',digits:8,period:30};
  assert.equal(await totp(account,59_000),'94287082');
  assert.equal(timeRemaining(30,59_000),1);
});

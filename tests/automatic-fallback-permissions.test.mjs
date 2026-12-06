import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NetworkClock} from '../network-time.js';
const root=new URL('../',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',root),'utf8'));
const js=readFileSync(new URL('popup.js',root),'utf8');
const html=readFileSync(new URL('popup.html',root),'utf8');

test('time domains are narrowly scoped and predeclared for install/update approval',()=>{
  assert.deepEqual(manifest.host_permissions,['https://www.google.com/*','https://www.cloudflare.com/*']);
  assert.ok(!('optional_host_permissions' in manifest));
  assert.ok(!manifest.host_permissions.some(h=>h.includes('*://')||h.includes('<all_urls>')));
  assert.doesNotMatch(js,/chrome\.permissions\.request\s*\(/);
  assert.match(js,/chrome\.permissions\.contains/);
  assert.match(js,/chrome\.permissions\.onRemoved/);
  assert.match(html,/cài đặt hoặc cập nhật/);
});

test('Google first: fail over automatically without permissions.request in the sync path',async()=>{
  let mono=0;
  const calls=[];
  const fetcher=async (url)=>{
    const host=new URL(url).hostname;
    calls.push(host);
    if(host==='www.google.com')throw Error('Google offline');
    mono+=50;
    const ms=Date.UTC(2026,11,6,17,0,0,300)+mono;
    return {ok:true,url,headers:{get:k=>k==='date'?new Date(ms).toUTCString():null}};
  };
  const clock=new NetworkClock({monotonic:()=>mono,wait:async n=>{mono+=n;},fetcher,nonce:()=>String(mono)});
  const result=await clock.sync({allowGoogle:true,allowCloudflare:true});
  assert.equal(result.sourceKey,'cloudflare');
  assert.equal(calls[0],'www.google.com');
  assert.ok(calls.slice(1).every(host=>host==='www.cloudflare.com'));
  assert.ok(clock.now()>0);
});

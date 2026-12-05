import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {saveUnlockedSession,readSessionState,assertSessionEpoch,clearUnlockedSession} from '../authen-session.js';
import {withVaultLock,requireFreshVault,sameVault} from '../vault-guard.js';
import {checkNewPassword} from '../password-policy.js';
import {base32Decode,isShortSecret,validateAccount} from '../totp.js';
import {to64,from64,encrypt,derive,decrypt,newSalt,CURRENT_PBKDF2_ROUNDS,MAX_VAULT_BYTES,initializeVault,unlock} from '../crypto-vault.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const root = new URL('../',import.meta.url);
const js = readFileSync(new URL('popup.js',root),'utf8');
const html = readFileSync(new URL('popup.html',root),'utf8');
const manifest=JSON.parse(readFileSync(new URL('manifest.json',root),'utf8'));
function fakeSession(){
  const map=new Map();
  return {
    async get(key){return {[key]:map.get(key)};},
    async set(entries){for(const [k,v] of Object.entries(entries))map.set(k,v);},
    async remove(key){map.delete(key);}
  };
}
function fakeLocks(){
  let chain=Promise.resolve();
  return {request(name,options,fn){
    const work=chain.then(fn);
    chain=work.catch(()=>{});
    return work;
  }};
}
test('locking one page revokes another previously issued epoch',async()=>{
  const session=fakeSession(),key=new Uint8Array(32).fill(42);
  const first=await saveUnlockedSession(key,session);
  await assertSessionEpoch(first,session);
  const second=await saveUnlockedSession(key,session);
  await assert.rejects(()=>assertSessionEpoch(first,session),/thu hồi/);
  await assertSessionEpoch(second,session);
  await clearUnlockedSession(session);
  await assert.rejects(()=>assertSessionEpoch(second,session),/thu hồi/);
  assert.equal(await readSessionState(session),null);
});
test('cross-page vault mutex serializes mutations without overlapping',async()=>{
  const locks=fakeLocks(),events=[],p=[];
  for(let i=0;i<20;i++)p.push(withVaultLock(async()=>{
    events.push('start'+i);
    await Promise.resolve();
    events.push('end'+i);
  },locks));
  await Promise.all(p);
  for(let i=0;i<20;i++)assert.deepEqual(events.slice(i*2,i*2+2),['start'+i,'end'+i]);
});
test('stale encrypted vault cannot overwrite another window update',async()=>{
  const a={version:1,cipher:'AES-256-GCM',salt:'aaa',iterations:600000,iv:'one',data:'first'};
  const b={...a,iv:'two',data:'second'};
  const store={async get(){return {authenVault:b};}};
  assert.equal(sameVault(a,a),true);
  assert.equal(sameVault(a,b),false);
  await assert.rejects(()=>requireFreshVault(a,store),/cửa sổ khác/);
  assert.equal(await requireFreshVault(b,store),b);
});
test('new passphrase policy while legacy vaults can still be unlocked',async()=>{
  assert.throws(()=>checkNewPassword('12345678'),/12 ký tự/);
  assert.throws(()=>checkNewPassword('password1234'),/phổ biến/);
  assert.throws(()=>checkNewPassword('123456789012'),/phổ biến/);
  assert.doesNotThrow(()=>checkNewPassword('Muoi.Hai!KyTu-MatKhauRieng'));
  const salt=newSalt(),legacyKey=await derive('legacy123',salt,350000);
  const vault=await encrypt([{id:'a',secret:'JBSWY3DPEHPK3PXP'}],legacyKey,salt,350000);
  const state=await unlock(vault,'legacy123');
  assert.equal(state.accounts.length,1);
  assert.equal(CURRENT_PBKDF2_ROUNDS,600000);
});
test('Base64 encryption can round-trip a vault larger than old argument stack limit',async()=>{
  const bytes=webcrypto.getRandomValues(new Uint8Array(8192));
  const big=new Uint8Array(250000);
  for(let i=0;i<big.length;i++)big[i]=bytes[i%bytes.length];
  assert.deepEqual(from64(to64(big)),big);
  const {vault,key}=await initializeVault('very long test passphrase for encrypted vault');
  const data=[{issuer:'Test',name:'Large',description:'x'.repeat(300000)}];
  const sealed=await encrypt(data,key,from64(vault.salt));
  assert.equal((await decrypt(sealed,key))[0].description.length,300000);
  await assert.rejects(()=>encrypt([{payload:'z'.repeat(MAX_VAULT_BYTES)}],key,from64(vault.salt)),/6 MiB/);
});
test('rejects Base32 padding-bit errors early; warn rather than break legacy short OTP keys',()=>{
  assert.throws(()=>validateAccount({issuer:'X',name:'Y',secret:'JBSWY3DPAZ'}),/đệm/);
  assert.equal(isShortSecret('JBSWY3DP'),true);
  assert.equal(isShortSecret('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'),false);
});
test('audit-level source invariants: password recheck, HOTP ordering, lock wipe and opt-in time',()=>{
  assert.match(js,/unlock\(original,currentPassword\)/);
  assert.match(js,/await requireFreshVault\(original\)/);
  assert.match(js,/await clearUnlockedSession\(\)/);
  assert.match(js,/chrome\.storage\.onChanged\.addListener/);
  assert.match(js,/chrome\.permissions\.request/);
  assert.match(js,/timeSyncEnabled=stored\.authenNetworkTimeEnabled===true&&stored\.authenNetworkTimeConsented===true/);
  assert.match(js,/function forgetVisibleSecrets/);
  assert.match(js,/\$\('accountList'\)\.replaceChildren\(\)/);
  const hotpBlock=js.slice(js.indexOf("if(target.type==='hotp'){"),js.indexOf("} else {",js.indexOf("if(target.type==='hotp'){")));
  assert.ok(hotpBlock.indexOf('chrome.storage.local.set')<hotpBlock.indexOf('writeClipboard(value)'));
  assert.match(html,/id="currentPassword"/);
  assert.ok(!html.includes('id="networkTimeEnabled" type="checkbox" checked'));
  assert.ok(manifest.optional_host_permissions?.includes('https://www.google.com/*'));
  assert.ok(!manifest.host_permissions?.length);
});

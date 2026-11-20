import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {hotp,totp,parseOTPAuth,base32Decode,makeOTPAuth,validateAccount} from '../totp.js';
import {initializeVault,unlock,saveVault,encrypt,derive,newSalt} from '../crypto-vault.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
function base32(buf){let bits=0, val=0,str='';const alpha='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';for(const byte of buf){val=(val<<8)|byte;bits+=8;while(bits>=5){bits-=5;str+=alpha[(val>>bits)&31];val&=(1<<bits)-1;}}if(bits)str+=alpha[(val<<(5-bits))&31];return str;}
const ascii=(s)=>base32(new TextEncoder().encode(s));
test('RFC 4226 HOTP SHA-1 test vectors',async()=>{
  const account={secret:ascii('12345678901234567890'),digits:6,algorithm:'SHA1'};
  for(const [i,expected] of ['755224','287082','359152','969429','338314','254676','287922','162583','399871','520489'].entries()) {
    assert.equal(await hotp(account,i),expected);
  }
});
test('RFC 6238 TOTP SHA-1 / SHA-256 / SHA-512, 8 digits',async()=>{
  const secrets={SHA1:'12345678901234567890',SHA256:'12345678901234567890123456789012',SHA512:'1234567890123456789012345678901234567890123456789012345678901234'};
  const time={59:['94287082','46119246','90693936'],1111111109:['07081804','68084774','25091201'],1111111111:['14050471','67062674','99943326'],1234567890:['89005924','91819424','93441116'],2000000000:['69279037','90698825','38618901'],20000000000:['65353130','77737706','47863826']};
  for(const [t,codes] of Object.entries(time))for(const [i,alg] of ['SHA1','SHA256','SHA512'].entries()){
    assert.equal(await totp({secret:ascii(secrets[alg]),digits:8,algorithm:alg,period:30},Number(t)*1000),codes[i]);
  }
});
test('OTPAuth TOTP/HOTP parsing and round-trip',()=>{
  const input='otpauth://totp/GitHub%3Atest%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=GitHub&digits=6&period=30&algorithm=SHA1';
  const a=parseOTPAuth(input);assert.equal(a.name,'test@example.com');assert.equal(a.issuer,'GitHub');
  const again=parseOTPAuth(makeOTPAuth(a));assert.equal(again.secret,a.secret);assert.equal(again.name,a.name);
  assert.equal(parseOTPAuth('otpauth://hotp/MyApp%3Ajohn?secret=JBSWY3DPEHPK3PXP&counter=4').counter,4);
  assert.throws(()=>parseOTPAuth('https://example.org/?secret=SECRET'));
  assert.throws(()=>validateAccount({...a,digits:7}));
  assert.deepEqual(Array.from(base32Decode('JBSWY3DP')),Array.from(new TextEncoder().encode('Hello')));
});
test('encrypted vault encrypts, decrypts, detects wrong password & tampering',async()=>{
  const {vault,key}=await initializeVault('test passphrase 12345');
  const {accounts}=await unlock(vault,'test passphrase 12345');assert.equal(accounts.length,0);
  const v2=await saveVault([{issuer:'GitHub',name:'abc',secret:'JBSWY3DP'}],key,vault);
  assert.equal((await unlock(v2,'test passphrase 12345')).accounts[0].issuer,'GitHub');
  assert.equal(JSON.stringify(v2).includes('JBSWY3DP'),false);
  await assert.rejects(()=>unlock(v2,'wrong password'));
  const damaged={...v2,data:v2.data.slice(0,-4)+'AAAA'};
  await assert.rejects(()=>unlock(damaged,'test passphrase 12345'));
});

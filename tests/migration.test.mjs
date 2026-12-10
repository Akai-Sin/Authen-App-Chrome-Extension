import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {parseGoogleMigration} from '../google-migration.js';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
function v(n){n=BigInt(n);const r=[];while(n>127n){r.push(Number(n&127n)|128);n>>=7n;}r.push(Number(n));return r;}
function vf(field,n){return [...v((field<<3)|0),...v(n)];}
function f(field,b){return [...v((field<<3)|2),...v(b.length),...b];}
const e=s=>Array.from(new TextEncoder().encode(s));
const secret=e('12345678901234567890');
test('Google Authenticator QR migration payload imports multiple accounts',()=>{
 const a1=[...f(1,secret),...f(2,e('test@example.com')),...f(3,e('Google')),...vf(4,1),...vf(5,1),...vf(6,2)];
 const a2=[...f(1,secret),...f(2,e('user@github.com')),...f(3,e('GitHub')),...vf(4,2),...vf(5,2),...vf(6,1),...vf(7,3)];
 const payload=[...f(1,a1),...f(1,a2),...vf(2,1),...vf(3,2),...vf(4,1),...vf(5,321)];
 const uri='otpauth-migration://offline?data='+encodeURIComponent(Buffer.from(payload).toString('base64'));
 const result=parseGoogleMigration(uri);
 assert.equal(result.accounts.length,2);assert.equal(result.accounts[0].issuer,'Google');
 assert.equal(result.accounts[1].type,'hotp');assert.equal(result.accounts[1].algorithm,'SHA256');
 assert.equal(result.accounts[1].digits,8);assert.equal(result.accounts[1].counter,3);
 assert.equal(result.batchIndex,1);assert.equal(result.batchSize,2);
});
test('Rejects malformed migration protobuf',()=>{
 assert.throws(()=>parseGoogleMigration('otpauth-migration://offline?data=WA%3D%3D'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeImportedAccounts} from '../account-merge.js';
const hotp=(counter,secret='JBSWY3DPEHPK3PXP')=>({type:'hotp',issuer:'Github',name:'alice',secret,
  algorithm:'SHA1',digits:6,period:30,counter,id:'old-id'});
test('newer HOTP imported counter advances without replacing existing ID',()=>{
  const x=hotp(3),result=mergeImportedAccounts([x],[{...hotp(11),id:'new-id'}]);
  assert.equal(result.added,0);
  assert.equal(result.advanced,1);
  assert.equal(result.accounts[0].counter,11);
  assert.equal(result.accounts[0].id,'old-id');
  assert.equal(x.counter,3);
});
test('older HOTP backup never rolls counter back',()=>{
  const result=mergeImportedAccounts([hotp(40)],[hotp(3)]);
  assert.equal(result.accounts[0].counter,40);
  assert.equal(result.advanced,0);
});
test('different algorithms and secrets represent different accounts',()=>{
  const a=hotp(2);const b={...hotp(1),algorithm:'SHA256'};
  const result=mergeImportedAccounts([a],[b,b]);
  assert.equal(result.added,1);
  assert.equal(result.accounts.length,2);
});
test('backup import enforces account count cap at every write',()=>{
  assert.throws(()=>mergeImportedAccounts([hotp(1)],[{...hotp(2),secret:'GEZDGNBVGY3TQOJQ'}],1),/5000/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {orderedAccounts,hasManualOrder,applyManualOrder,placeNewAccounts,moveInOrder} from '../account-order.js';
const original = [
  {id:'z',issuer:'Zed',name:'two',secret:'secretZ'},
  {id:'a',issuer:'Alpha',name:'one',secret:'secretA'},
  {id:'m',issuer:'Mid',name:'three',secret:'secretM'},
];
const ids = xs => xs.map(x=>x.id);
test('older accounts initially retain alphabetical display',()=>{
  assert.deepEqual(ids(orderedAccounts(original)),['a','m','z']);
  assert.equal(hasManualOrder(original),false);
  assert.equal(original[0].sortIndex,undefined);
});
test('drop order is saved in encrypted account record fields without losing secrets',()=>{
  const reordered=applyManualOrder(original,['m','z','a']);
  assert.deepEqual(ids(orderedAccounts(reordered)),['m','z','a']);
  assert.deepEqual(reordered.map(x=>x.sortIndex),[0,1,2]);
  assert.deepEqual(reordered.map(x=>x.secret),['secretM','secretZ','secretA']);
  assert.deepEqual(ids(orderedAccounts(JSON.parse(JSON.stringify(reordered)))),['m','z','a']);
});
test('new accounts append after a manually arranged list, before manual reorder use legacy sort',()=>{
  const next={id:'new',issuer:'Aardvark',name:'new'};
  assert.deepEqual(ids(orderedAccounts([...original,...placeNewAccounts(original,[next])])),['new','a','m','z']);
  const sorted=applyManualOrder(original,['z','a','m']);
  assert.deepEqual(ids(orderedAccounts([...sorted,...placeNewAccounts(sorted,[next])])),['z','a','m','new']);
});
test('keyboard arrow reorders one place and ignores out-of-bounds',()=>{
  const up=moveInOrder(original,'z',-1);
  assert.deepEqual(ids(orderedAccounts(up)),['a','z','m']);
  assert.equal(moveInOrder(up,'a',-1),null);
  assert.equal(moveInOrder(up,'z',2),null);
  assert.equal(moveInOrder(up,'nonexistent',1),null);
});
test('reject invalid order to prevent loss or duplication',()=>{
  assert.throws(()=>applyManualOrder(original,['a','m','m']));
  assert.throws(()=>applyManualOrder(original,['a','m']));
  assert.throws(()=>applyManualOrder(original,['a','m','missing']));
});

test('manual order survives encrypted vault export and decrypt', async () => {
  const {webcrypto}=await import('node:crypto');
  if(!globalThis.crypto)globalThis.crypto=webcrypto;
  const {initializeVault,saveVault,unlock}=await import('../crypto-vault.js');
  const initial=await initializeVault('test-only-order-passphrase');
  const moved=applyManualOrder(original,['m','a','z']);
  const vault=await saveVault(moved,initial.key,initial.vault);
  const recovered=await unlock(vault,'test-only-order-passphrase');
  assert.deepEqual(ids(orderedAccounts(recovered.accounts)),['m','a','z']);
  assert.equal(recovered.accounts[0].secret,'secretM');
});

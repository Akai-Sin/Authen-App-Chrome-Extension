/** Merge encrypted backup records without ever rolling HOTP counters backward. */
import {placeNewAccounts} from './account-order.js';
function identity(a){
  return JSON.stringify([a.type,String(a.issuer).toLocaleLowerCase(),String(a.name).toLocaleLowerCase(),
    a.secret,a.algorithm,a.digits,a.period]);
}
export function mergeImportedAccounts(existing,incoming,max=5000){
  if(!Array.isArray(existing)||!Array.isArray(incoming))throw Error('Danh sách tài khoản không hợp lệ.');
  const result=existing.map(a=>({...a}));
  const lookup=new Map(result.map(a=>[identity(a),a]));
  const append=[];let advanced=0;
  for(const record of incoming){
    const a={...record},id=identity(a);
    const current=lookup.get(id);
    if(current){
      if(current.type==='hotp'&&a.counter>current.counter){current.counter=a.counter;advanced++;}
      continue;
    }
    if(result.length+append.length>=max)throw Error('Đã đạt giới hạn 5000 tài khoản.');
    lookup.set(id,a);
    append.push(a);
  }
  result.push(...placeNewAccounts(result,append));
  return {accounts:result,added:append.length,advanced,newAccounts:append};
}

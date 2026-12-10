/* Authenticated AES-256-GCM encryption, PBKDF2-HMAC-SHA256 key derivation. */
const enc = new TextEncoder(), dec = new TextDecoder();
export const CURRENT_PBKDF2_ROUNDS = 600000;
const rounds = CURRENT_PBKDF2_ROUNDS;
export const MAX_VAULT_BYTES = 6 * 1024 * 1024;
const MAX_READ_BYTES = 8 * 1024 * 1024;
export const MAX_ACCOUNTS = 5000;
const rand=(n)=>crypto.getRandomValues(new Uint8Array(n));
export const to64=(a)=>{
  // Never spread an entire vault into Function arguments (stack/arg limit).
  const block=16384;let result='';
  for(let i=0;i<a.length;i+=block)result+=String.fromCharCode(...a.subarray(i,i+block));
  return btoa(result);
};
export const from64=(s)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function encodedData() {return enc.encode('Authen App • vault v1');}
export async function derive(password,salt,iterations=rounds) {
  if(typeof password!=='string' || !password.length)throw Error('Chưa nhập mật khẩu.');
  if(!Number.isSafeInteger(iterations)||iterations<200000||iterations>1500000)throw Error('Thông số mã hóa không hợp lệ.');
  const master=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations,hash:'SHA-256'},master,256));
}
function checkVault(v) {
  if(!v||v.version!==1||v.cipher!=='AES-256-GCM'||typeof v.salt!=='string'||
      typeof v.iv!=='string'||typeof v.data!=='string'||!Number.isInteger(v.iterations)) throw Error('Dữ liệu kho lưu trữ không hợp lệ.');
  if(v.data.length>Math.ceil(MAX_READ_BYTES*4/3)+32)throw Error('Kho mã hóa vượt quá giới hạn dung lượng an toàn.');
  if(from64(v.salt).length!==16||from64(v.iv).length!==12)throw Error('Thông tin mã hóa không hợp lệ.');
}
export function newSalt(){return rand(16);}
export async function encrypt(accounts,key,salt,iterations=rounds) {
  if(!Array.isArray(accounts)||accounts.length>MAX_ACCOUNTS)throw Error('Kho chỉ hỗ trợ tối đa 5000 tài khoản.');
  const encoded=enc.encode(JSON.stringify(accounts));
  if(encoded.byteLength+16>MAX_VAULT_BYTES)throw Error('Kho vượt quá giới hạn 6 MiB. Hãy xuất sao lưu và giảm số tài khoản.');
  const iv=rand(12);
  const rawKey=await crypto.subtle.importKey('raw',key,{name:'AES-GCM'},false,['encrypt']);
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encodedData()},rawKey,encoded);
  return {version:1,cipher:'AES-256-GCM',iterations,salt:to64(salt),iv:to64(iv),data:to64(new Uint8Array(data))};
}
export async function decrypt(vault,key) {
  checkVault(vault);
  try {
    const rawKey=await crypto.subtle.importKey('raw',key,{name:'AES-GCM'},false,['decrypt']);
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(vault.iv),additionalData:encodedData()},rawKey,from64(vault.data));
    const accounts=JSON.parse(dec.decode(bytes));
    if(!Array.isArray(accounts)||accounts.length>MAX_ACCOUNTS)throw Error('Dữ liệu sao lưu không hợp lệ.');
    return accounts;
  } catch { throw Error('Sai mật khẩu hoặc dữ liệu đã bị thay đổi/hỏng.'); }
}
export async function unlock(vault,password) {
  checkVault(vault);
  const key=await derive(password,from64(vault.salt),vault.iterations);
  const accounts=await decrypt(vault,key);
  return {key,accounts};
}
export async function initializeVault(password) {
  const salt=newSalt(),key=await derive(password,salt);
  return {key,vault:await encrypt([],key,salt)};
}
export async function saveVault(accounts,key,previous) {
  checkVault(previous);
  return encrypt(accounts,key,from64(previous.salt),previous.iterations);
}

/* RFC 4226 / RFC 6238: HOTP and TOTP, fully offline using Web Crypto. */
export function normalizeSecret(value) {
  const s=String(value ?? '').replace(/[\s-]/g,'').toUpperCase().replace(/=+$/,'');
  if(!s || !/^[A-Z2-7]+$/.test(s) || s.length<8) throw new Error('Khóa bí mật Base32 không hợp lệ (cần ít nhất 8 ký tự).');
  const tail=s.length%8;
  if([1,3,6].includes(tail))throw new Error('Độ dài khóa Base32 không hợp lệ.');
  return s;
}
export function base32Decode(input) {
  const s=normalizeSecret(input);
  let value=0,bits=0;const out=[];
  for(const ch of s){value=(value<<5)|('ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch));bits+=5;
    if(bits>=8){bits-=8;out.push((value>>>bits)&255);value &= (1<<bits)-1;}
  }
  if(bits && value!==0)throw Error('Khóa Base32 có phần đệm không hợp lệ.');
  return new Uint8Array(out);
}
export function parseOTPAuth(raw) {
  let url;
  try {url=new URL(String(raw).trim());}catch {throw Error('Liên kết otpauth:// không hợp lệ.');}
  if(url.protocol!=='otpauth:'||!['totp','hotp'].includes(url.hostname.toLowerCase())) throw Error('Chỉ hỗ trợ otpauth://totp hoặc otpauth://hotp.');
  const type=url.hostname.toLowerCase();
  let rawLabel;
  try{rawLabel=decodeURIComponent(url.pathname.slice(1));}catch{throw Error('Nhãn tài khoản không hợp lệ.');}
  const label=rawLabel.trim();if(!label)throw Error('Liên kết OTP thiếu tên tài khoản.');
  const split=label.indexOf(':');
  const preIssuer=split>=0?label.slice(0,split).trim():'';
  const account=split>=0?label.slice(split+1).trim():label;
  const issuer=(url.searchParams.get('issuer')||preIssuer||'Khác').trim();
  const secret=normalizeSecret(url.searchParams.get('secret'));
  base32Decode(secret);
  const algorithm=(url.searchParams.get('algorithm')||'SHA1').toUpperCase().replace(/-/g,'');
  if(!['SHA1','SHA256','SHA512'].includes(algorithm))throw Error('Thuật toán OTP không được hỗ trợ.');
  const digits=Number(url.searchParams.get('digits')||6);
  if(![6,8].includes(digits))throw Error('Chỉ hỗ trợ mã OTP 6 hoặc 8 số.');
  const period=Number(url.searchParams.get('period')||30);
  if(!Number.isInteger(period)||period<15||period>120)throw Error('Chu kỳ OTP phải từ 15 đến 120 giây.');
  const counter=Number(url.searchParams.get('counter')||0);
  if(type==='hotp'&&(!Number.isSafeInteger(counter)||counter<0))throw Error('Bộ đếm HOTP không hợp lệ.');
  return {id:crypto.randomUUID(),type,issuer:issuer.slice(0,90),name:account.slice(0,140),secret,
    algorithm,digits,period,counter:type==='hotp'?counter:0,created:null};
}
export function isShortSecret(secret){return base32Decode(secret).byteLength<16;}
export function makeOTPAuth(account) {
  const u=new URL(`otpauth://${account.type||'totp'}/${encodeURIComponent(`${account.issuer}:${account.name}`)}`);
  u.searchParams.set('secret',normalizeSecret(account.secret));
  u.searchParams.set('issuer',account.issuer);
  u.searchParams.set('algorithm',account.algorithm||'SHA1');
  u.searchParams.set('digits',String(account.digits||6));
  if(account.type==='hotp')u.searchParams.set('counter',String(account.counter||0));
  else u.searchParams.set('period',String(account.period||30));
  return u.toString();
}
export function validateAccount(account) {
  if(!account || typeof account!=='object')throw Error('Tài khoản không hợp lệ.');
  const issuer=String(account.issuer||'').trim(), name=String(account.name||'').trim();
  if(!issuer || issuer.length>90 || !name || name.length>140)throw Error('Cần điền dịch vụ và tên tài khoản (tối đa 90/140 ký tự).');
  const secret=normalizeSecret(account.secret);
  base32Decode(secret); // Validate leftover Base32 padding bits before persistence.
  const type=account.type||'totp';
  if(!['totp','hotp'].includes(type))throw Error('Loại OTP không hợp lệ.');
  const algorithm=account.algorithm||'SHA1';
  if(!['SHA1','SHA256','SHA512'].includes(algorithm))throw Error('Thuật toán OTP không hợp lệ.');
  const digits=Number(account.digits ?? 6),period=Number(account.period ?? 30);
  if(![6,8].includes(digits))throw Error('Số chữ số không hợp lệ.');
  if(!Number.isInteger(period)||period<15||period>120)throw Error('Chu kỳ phải từ 15 đến 120 giây.');
  const counter=Number(account.counter ?? 0);
  if(!Number.isSafeInteger(counter)||counter<0)throw Error('Bộ đếm HOTP không hợp lệ.');
  return {...account,issuer,name,secret,type,algorithm,digits,period,counter};
}
export async function hotp(account,counter) {
  const secret=base32Decode(account.secret);
  const algo={SHA1:'SHA-1',SHA256:'SHA-256',SHA512:'SHA-512'}[account.algorithm||'SHA1'];
  if(!algo)throw Error('Thuật toán không được hỗ trợ.');
  if(!Number.isSafeInteger(counter)||counter<0)throw Error('Bộ đếm không hợp lệ.');
  const b=new Uint8Array(8);
  let n=BigInt(counter);
  for(let i=7;i>=0;i--){b[i]=Number(n&255n);n>>=8n;}
  const key=await crypto.subtle.importKey('raw',secret,{name:'HMAC',hash:algo},false,['sign']);
  const digest=new Uint8Array(await crypto.subtle.sign('HMAC',key,b));
  const offset=digest[digest.length-1]&15;
  const value=((digest[offset]&127)*0x1000000 | digest[offset+1]<<16 | digest[offset+2]<<8 | digest[offset+3])>>>0;
  return String(value%(10**(account.digits||6))).padStart(account.digits||6,'0');
}
export async function totp(account,now) {
  if(!Number.isFinite(now)||now<0)throw Error('Cần thời gian Google hợp lệ để tạo mã TOTP.');
  return hotp(account,Math.floor(now/1000/(account.period||30)));
}

/* Generate a code with enough validity left to copy/paste. No server access.
 * Re-check the period after WebCrypto resolves in case a rollover occurred. */
export async function totpForCopy(account, options={}) {
  const now=options.now;
  const wait=options.wait||((ms)=>new Promise(resolve=>setTimeout(resolve,ms)));
  const calculate=options.calculate||totp;
  const period=Number(account.period ?? 30);
  if(!Number.isInteger(period)||period<15||period>120)throw Error('Chu kỳ OTP không hợp lệ.');
  if(typeof now!=='function')throw Error('Cần nguồn thời gian Google để sao chép mã TOTP.');
  const periodMs=period*1000;
  for(let attempt=0;attempt<4;attempt++) {
    const start=now();
    if(!Number.isFinite(start)||start<0)throw Error('Chưa xác minh được thời gian Google.');
    const left=periodMs-(start%periodMs);
    // Avoid copying codes in their final seconds.
    if(left<4000)await wait(left+100);
    const generationTime=now();
    if(!Number.isFinite(generationTime)||generationTime<0)throw Error('Thời gian Google đã hết hiệu lực.');
    const tick=Math.floor(generationTime/periodMs);
    const code=await calculate(account,generationTime);
    const finished=now();
    if(!Number.isFinite(finished)||finished<0)throw Error('Thời gian Google đã hết hiệu lực.');
    const expiresAt=(tick+1)*periodMs;
    if(Math.floor(finished/periodMs)===tick && expiresAt-finished>=2000)
      return {code,expiresAt};
  }
  throw Error('Đồng hồ đã thay đổi trong khi tạo mã. Hãy thử lại.');
}

export function timeRemaining(period,now) {
  if(!Number.isFinite(now)||now<0)throw Error('Cần thời gian Google hợp lệ để đếm ngược.');
  return (period||30)-Math.floor(now/1000)%(period||30);
}

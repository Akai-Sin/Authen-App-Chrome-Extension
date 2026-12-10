/* Reader for Google Authenticator's offline QR transfer payload.
 * Supports single and multi-part migration QR codes, imported one code at a time.
 * No protobuf dependency or network access required.
 */
import {validateAccount} from './totp.js';
const utf8=new TextDecoder('utf-8',{fatal:true});
function toBase32(bytes) {
  const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let value=0,bits=0,out='';
  for(const n of bytes) {value=(value<<8)|n;bits+=8;while(bits>=5){bits-=5;out+=chars[(value>>>bits)&31];value &= (1<<bits)-1;}}
  if(bits)out+=chars[(value<<(5-bits))&31];
  return out;
}
function readMessage(bytes) {
  let pos=0;const fields=new Map();
  function varint() {
    let result=0n,shift=0n;
    for(let i=0;i<10;i++){
      if(pos>=bytes.length)throw Error('Dữ liệu QR Google Authenticator đã bị cắt.');
      const b=bytes[pos++];result|=BigInt(b&127)<<shift;
      if(!(b&128))return result;
      shift+=7n;
    }
    throw Error('Cấu trúc QR Google Authenticator không hợp lệ.');
  }
  while(pos<bytes.length) {
    const tag=Number(varint()),field=tag>>>3,wire=tag&7;
    if(!field||field>1000)throw Error('Trường protobuf không hợp lệ.');
    let value;
    if(wire===0)value=varint();
    else if(wire===2){const len=Number(varint());if(!Number.isSafeInteger(len)||len<0||pos+len>bytes.length)throw Error('Chiều dài dữ liệu QR không hợp lệ.');value=bytes.slice(pos,pos+len);pos+=len;}
    else if(wire===1){if(pos+8>bytes.length)throw Error('QR không hợp lệ.');pos+=8;continue;}
    else if(wire===5){if(pos+4>bytes.length)throw Error('QR không hợp lệ.');pos+=4;continue;}
    else throw Error('Định dạng Google Authenticator không được hỗ trợ.');
    if(!fields.has(field))fields.set(field,[]);
    fields.get(field).push(value);
  }
  return {one(field){return fields.get(field)?.[0];},many(field){return fields.get(field)||[];}};
}
export function parseGoogleMigration(raw) {
  let url;
  try{url=new URL(String(raw).trim());}catch{throw Error('QR chuyển tài khoản không hợp lệ.');}
  if(url.protocol!=='otpauth-migration:'||url.hostname!=='offline')throw Error('Liên kết chuyển tài khoản không hợp lệ.');
  const data=url.searchParams.get('data');
  if(!data||data.length>250000||!/^[A-Za-z0-9+/=_-]+$/.test(data))throw Error('QR Google Authenticator thiếu dữ liệu.');
  let bytes;
  try{bytes=Uint8Array.from(atob(data.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));}
  catch{throw Error('Dữ liệu Base64 của QR không hợp lệ.');}
  const msg=readMessage(bytes);
  const accounts=msg.many(1).map(record=>{
    if(!(record instanceof Uint8Array))throw Error('Tài khoản trong QR không hợp lệ.');
    const item=readMessage(record);
    const secret=item.one(1),name=item.one(2),issuer=item.one(3);
    if(!(secret instanceof Uint8Array)||secret.length<5||secret.length>4096)throw Error('Khóa bí mật trong QR Google Authenticator không hợp lệ.');
    const getString=x=>x instanceof Uint8Array?utf8.decode(x):'';
    const algorithm=Number(item.one(4)||1),digits=Number(item.one(5)||1),type=Number(item.one(6)||2);
    const mapAlgo={1:'SHA1',2:'SHA256',3:'SHA512'};
    if(!mapAlgo[algorithm]||![1,2].includes(digits)||![1,2].includes(type))throw Error('QR chứa thuật toán hoặc loại OTP chưa được hỗ trợ.');
    const counter=Number(item.one(7)||0);
    return validateAccount({id:crypto.randomUUID(),secret:toBase32(secret),name:getString(name)||'Tài khoản',issuer:getString(issuer)||'Khác',
      type:type===1?'hotp':'totp',algorithm:mapAlgo[algorithm],digits:digits===2?8:6,period:30,counter,created:Date.now()});
  });
  if(!accounts.length)throw Error('QR Google Authenticator không chứa tài khoản OTP nào.');
  const batchSize=Number(msg.one(3)||1),batchIndex=Number(msg.one(4)||0),batchId=Number(msg.one(5)||0);
  if(!Number.isSafeInteger(batchSize)||batchSize<1||batchSize>100||!Number.isSafeInteger(batchIndex)||batchIndex<0||batchIndex>=batchSize)
    throw Error('Thông tin nhóm QR không hợp lệ.');
  return {accounts,batchSize,batchIndex,batchId};
}

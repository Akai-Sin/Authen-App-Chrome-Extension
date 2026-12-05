/** Ephemeral unlock state shared by extension pages, never written to disk. */
import {to64,from64} from './crypto-vault.js';
const SESSION_KEY='authenSession';

export async function saveUnlockedSession(key,session=chrome.storage.session){
  if(!(key instanceof Uint8Array)||key.length!==32)throw Error('Khóa giải mã không hợp lệ.');
  // Every new unlock receives a fresh epoch, revoking any other open page.
  const epoch=crypto.randomUUID();
  await session.set({[SESSION_KEY]:{key:to64(key),epoch}});
  return epoch;
}
export async function readSessionState(session=chrome.storage.session){
  const {authenSession}=await session.get(SESSION_KEY);
  if(!authenSession||typeof authenSession.key!=='string')return null;
  try {
    const key=from64(authenSession.key);
    if(key.length!==32)throw Error('Khóa phiên không hợp lệ.');
    // Older versions had no epoch; treat those sessions as expired.
    if(typeof authenSession.epoch!=='string'||!authenSession.epoch){
      await session.remove(SESSION_KEY);return null;
    }
    return {key,epoch:authenSession.epoch};
  }catch{await session.remove(SESSION_KEY);return null;}
}
export async function readUnlockedSession(session=chrome.storage.session){
  return (await readSessionState(session))?.key||null;
}
export async function assertSessionEpoch(epoch,session=chrome.storage.session){
  if(typeof epoch!=='string'||!epoch)throw Error('Phiên đã bị khóa.');
  const found=await readSessionState(session);
  if(found?.epoch!==epoch)throw Error('Phiên đã bị thu hồi. Hãy mở khóa lại.');
  return true;
}
export async function clearUnlockedSession(session=chrome.storage.session){
  await session.remove(SESSION_KEY);
}

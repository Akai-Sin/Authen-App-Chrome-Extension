/** Ephemeral unlock state shared by popup instances; never written to disk. */
import {to64,from64} from './crypto-vault.js';

const SESSION_KEY='authenSession';

export async function saveUnlockedSession(key,session=chrome.storage.session) {
  if(!(key instanceof Uint8Array)||key.length!==32)throw Error('Khóa giải mã không hợp lệ.');
  // Intentionally no expires / idle timeout. Chrome clears storage.session on
  // browser restart, extension disable, reload or update.
  await session.set({[SESSION_KEY]:{key:to64(key)}});
}

export async function readUnlockedSession(session=chrome.storage.session) {
  const {authenSession}=await session.get(SESSION_KEY);
  if(!authenSession||typeof authenSession.key!=='string')return null;
  try {
    const key=from64(authenSession.key);
    if(key.length!==32)throw Error('Khóa phiên không hợp lệ.');
    // Accept the old session shape ({key, expires}) during migrations, but
    // never consult the expired timestamp: inactivity no longer locks.
    return key;
  }catch {
    await session.remove(SESSION_KEY);
    return null;
  }
}

export async function clearUnlockedSession(session=chrome.storage.session) {
  await session.remove(SESSION_KEY);
}

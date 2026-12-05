/** Serialize every vault mutation across all extension pages (same origin).
 * Web Locks are supported in current Chrome extension secure contexts. If the
 * browser lacks Web Locks, fail closed instead of risking a lost update.
 */
export const WRITE_LOCK='authen-app-vault-exclusive';
export async function withVaultLock(callback, locks=globalThis.navigator?.locks){
  if(!locks?.request)throw Error('Trình duyệt không hỗ trợ khóa ghi an toàn. Hãy cập nhật Chrome.');
  return locks.request(WRITE_LOCK,{mode:'exclusive'},callback);
}
export function sameVault(a,b){
  return !!(a&&b)&&a.version===b.version&&a.cipher===b.cipher&&
    a.salt===b.salt&&a.iv===b.iv&&a.data===b.data&&a.iterations===b.iterations;
}
export async function requireFreshVault(expected, storage=chrome.storage.local){
  const {authenVault}=await storage.get('authenVault');
  if(!sameVault(expected,authenVault))throw Error('Kho đã được cập nhật ở cửa sổ khác. Vui lòng mở khóa lại để tránh ghi đè dữ liệu.');
  return authenVault;
}

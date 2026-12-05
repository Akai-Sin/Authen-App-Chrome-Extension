/* Display order belongs to the encrypted account records, not plain Chrome settings.
 * Older vaults have no sortIndex: preserve the historical alphabetical view until
 * the first manual reorder. Afterwards, newly added accounts go to the bottom. */
const hasIndex = a => Number.isSafeInteger(a.sortIndex) && a.sortIndex >= 0;
const byName = (a, b) => a.issuer.localeCompare(b.issuer, 'vi') || a.name.localeCompare(b.name, 'vi');

export function hasManualOrder(accounts) {
  return accounts.some(hasIndex);
}
export function orderedAccounts(accounts) {
  if (!hasManualOrder(accounts)) return [...accounts].sort(byName);
  return [...accounts].sort((a, b) => {
    if (hasIndex(a) && hasIndex(b)) return a.sortIndex - b.sortIndex;
    if (hasIndex(a)) return -1;
    if (hasIndex(b)) return 1;
    return byName(a, b);
  });
}
export function applyManualOrder(accounts, ids) {
  if (ids.length !== accounts.length) throw Error('Danh sách sắp xếp thiếu tài khoản.');
  const lookup = new Map(accounts.map(a => [a.id, a]));
  if (lookup.size !== accounts.length || new Set(ids).size !== ids.length || ids.some(id => !lookup.has(id)))
    throw Error('Danh sách sắp xếp không hợp lệ.');
  return ids.map((id, sortIndex) => ({...lookup.get(id), sortIndex}));
}
export function placeNewAccounts(accounts, incoming) {
  if (!hasManualOrder(accounts)) return incoming;
  const max = Math.max(-1, ...accounts.map(a => hasIndex(a) ? a.sortIndex : -1));
  return incoming.map((a, i) => ({...a, sortIndex:max + 1 + i}));
}
export function moveInOrder(accounts, id, step) {
  const current = orderedAccounts(accounts);
  const from = current.findIndex(a => a.id === id);
  const next = from + step;
  if (from === -1 || next < 0 || next >= current.length || ![-1,1].includes(step)) return null;
  const [moving] = current.splice(from,1);
  current.splice(next,0,moving);
  return applyManualOrder(accounts, current.map(a => a.id));
}

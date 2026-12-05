/** Calculate vertical auto-scroll in CSS pixels / second during account drag.
 * Returns zero outside the allowed pointer area and when content cannot scroll.
 * Keep this standalone so browser behavior can be unit tested without a vault.
 */
export function dragScrollVelocity(pointerX, pointerY, rect, scrollTop, scrollHeight, clientHeight, edge=76) {
  if (!Number.isFinite(pointerX) || !Number.isFinite(pointerY) ||
      clientHeight<=0 || scrollHeight<=clientHeight+1 ||
      pointerX<rect.left-24 || pointerX>rect.right+24 ||
      pointerY<rect.top-24 || pointerY>rect.bottom+24) return 0;
  const maxScroll=Math.max(0,scrollHeight-clientHeight);
  // Gentle entry, but enough speed to reach distant cards without releasing drag.
  const maxSpeed=430; // px/sec
  if (pointerY<rect.top+edge && scrollTop>0) {
    const proximity=Math.min(1,Math.max(0,(rect.top+edge-pointerY)/edge));
    return -maxSpeed*(.18+.82*proximity*proximity);
  }
  if (pointerY>rect.bottom-edge && scrollTop<maxScroll-0.5) {
    const proximity=Math.min(1,Math.max(0,(pointerY-(rect.bottom-edge))/edge));
    return maxSpeed*(.18+.82*proximity*proximity);
  }
  return 0;
}

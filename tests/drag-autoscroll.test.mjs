import test from 'node:test';
import assert from 'node:assert/strict';
import {dragScrollVelocity} from '../drag-autoscroll.js';
import {readFileSync} from 'node:fs';
const rect={left:0,right:420,top:74,bottom:580};
const velocity=(x,y,top=300,total=2200,viewport=506)=>dragScrollVelocity(x,y,rect,top,total,viewport);
test('auto-scroll starts at both edges and grows stronger near the boundary',()=>{
  assert.ok(velocity(200,578)>velocity(200,555));
  assert.ok(velocity(200,76)<velocity(200,105));
  assert.ok(velocity(200,578)>0);
  assert.ok(velocity(200,76)<0);
  assert.equal(velocity(200,300),0);
});
test('auto-scroll stops at both ends, outside popup, or without overflow',()=>{
  assert.equal(velocity(200,80,0),0);
  assert.equal(velocity(200,577,1694),0);
  assert.equal(velocity(200,577,0,500,506),0);
  assert.equal(velocity(-40,577),0);
  assert.equal(velocity(200,615),0);
  assert.equal(velocity(NaN,577),0);
});
test('drag lifecycle keeps active timer only while dragging and supports drop outside list',()=>{
  const js=readFileSync(new URL('../popup.js',import.meta.url),'utf8');
  assert.match(js,/dragScrollTimer=setInterval/);
  assert.match(js,/clearInterval\(dragScrollTimer\)/);
  assert.match(js,/main\.addEventListener\('dragover'/);
  assert.match(js,/main\.addEventListener\('drop'/);
  assert.match(js,/dragPointer=null/);
  assert.match(js,/if\(!main\.contains\(e\.target\)\)dragPointer=null/);
  assert.match(js,/list\.addEventListener\('dragend'/);
});

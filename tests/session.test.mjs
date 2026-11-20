import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {saveUnlockedSession,readUnlockedSession,clearUnlockedSession} from '../authen-session.js';

function fakeSession(){
  const memory=new Map();
  return {
    memory,
    async get(name){return {[name]:memory.get(name)};},
    async set(values){for(const [key,val] of Object.entries(values))memory.set(key,val);},
    async remove(name){memory.delete(name);},
    restart(){memory.clear();}
  };
}
const initial=new Uint8Array(Array.from({length:32},(_,i)=>i));

test('phiên mở khóa không hết hạn sau nhiều giờ/ngày không thao tác',async()=>{
  const storage=fakeSession();
  await saveUnlockedSession(initial,storage);
  const stored=storage.memory.get('authenSession');
  assert.equal(Object.hasOwn(stored,'expires'),false);
  const oldNow=Date.now;
  try {
    Date.now=()=>oldNow()+1000*60*60*48;
    assert.deepEqual(await readUnlockedSession(storage),initial);
  } finally {Date.now=oldNow;}
});

test('đóng popup không xóa phiên; khóa bằng nút xóa khóa; Chrome restart xóa khóa',async()=>{
  const storage=fakeSession();
  await saveUnlockedSession(initial,storage);
  assert.deepEqual(await readUnlockedSession(storage),initial);
  await clearUnlockedSession(storage);
  assert.equal(await readUnlockedSession(storage),null);
  await saveUnlockedSession(initial,storage);
  storage.restart();
  assert.equal(await readUnlockedSession(storage),null);
});

test('phiên cũ có expires đã quá hạn vẫn được mở nếu Chrome chưa xóa phiên',async()=>{
  const storage=fakeSession();
  await saveUnlockedSession(initial,storage);
  storage.memory.get('authenSession').expires=1;
  assert.deepEqual(await readUnlockedSession(storage),initial);
});

test('khóa phiên không hợp lệ bị xóa, không tự mở khóa',async()=>{
  const storage=fakeSession();
  storage.memory.set('authenSession',{key:'!!!'});
  assert.equal(await readUnlockedSession(storage),null);
  assert.equal(storage.memory.has('authenSession'),false);
});

test('popup không còn listener hoặc timer tự khóa và giao diện hướng dẫn đúng',()=>{
  const js=readFileSync(new URL('../popup.js',import.meta.url),'utf8');
  const html=readFileSync(new URL('../popup.html',import.meta.url),'utf8');
  assert.doesNotMatch(js,/MAX_IDLE|setAutoLockListener|authenSession\.expires|lastPeriodKey/);
  assert.match(js,/await clearUnlockedSession\(\)/);
  assert.match(html,/Không tự khóa theo thời gian/);
  assert.doesNotMatch(html,/Tự khóa sau 15 phút/);
});

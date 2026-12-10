import {hotp,totp,totpForCopy,parseOTPAuth,validateAccount,timeRemaining,isShortSecret} from './totp.js';
import {derive,decrypt,encrypt,unlock,initializeVault,saveVault,newSalt,CURRENT_PBKDF2_ROUNDS,MAX_ACCOUNTS} from './crypto-vault.js';
import {saveUnlockedSession,readSessionState,assertSessionEpoch,clearUnlockedSession} from './authen-session.js';
import {withVaultLock,requireFreshVault,sameVault} from './vault-guard.js';
import {checkNewPassword} from './password-policy.js';
import {decodeQR} from './qr-decoder.js';
import {parseGoogleMigration} from './google-migration.js';
import {orderedAccounts,applyManualOrder,placeNewAccounts,moveInOrder} from './account-order.js';
import {mergeImportedAccounts} from './account-merge.js';
import {dragScrollVelocity} from './drag-autoscroll.js';
import {NetworkClock} from './network-time.js';
import {guardImageDimensions} from './qr-image-guard.js';

const $=id=>document.getElementById(id);
let vault=null,key=null,accounts=[],editingId=null,sessionEpoch=null;
const ownVaultIvs=new Set();
let externalVaultRevision=0,externalVaultAppliedRevision=0;
let codeCache=new Map(),toastTimer=null,interval=null;
let cameraStream=null,cameraFrame=null,cameraBusy=false,lastScan=0,cameraToken=0,modalGeneration=0;
let accountWrite=Promise.resolve();
let draggingId=null,reorderSaving=false;
let dragScrollTimer=null,dragPointer=null,dragScrollAt=0;
const copying=new Set();
const networkClock=new NetworkClock();
function forgetVisibleSecrets(){
  stopCamera();resetDragPreview();clearInterval(interval);interval=null;
  for(const a of accounts){if(a&&typeof a==='object')a.secret='';}
  if(key instanceof Uint8Array)key.fill(0);
  codeCache.clear();copying.clear();editingId=null;accounts=[];key=null;sessionEpoch=null;
  modalGeneration++;$('modalBackdrop').hidden=true;
  $('accountList').replaceChildren();
  $('accountSummary').textContent='';
  $('searchInput').value='';
  $('heroRemaining').textContent='—';
  for(const id of ['accountSecret','otpUrl','backupPassword','newPassword','newPasswordConfirm',
                   'currentPassword','unlockPassword','setupPassword','setupConfirm']){
    if($(id))$(id).value='';
  }
  $('backupFile').value='';$('qrFile').value='';$('accountSecret').type='password';
  showView(vault?'unlockView':'setupView');
}
function mustBeActive(epoch=sessionEpoch){
  if(!key||!sessionEpoch||sessionEpoch!==epoch)throw Error('Phiên đã bị khóa. Vui lòng mở khóa lại.');
  return epoch;
}
async function ensureActive(epoch=sessionEpoch){mustBeActive(epoch);await assertSessionEpoch(epoch);mustBeActive(epoch);}
function watchVaultAndSession(){
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area==='session'&&changes.authenSession&&sessionEpoch){
      if(changes.authenSession.newValue?.epoch!==sessionEpoch)forgetVisibleSecrets();
    }
    if(area==='local'&&changes.authenVault){
      const updated=changes.authenVault.newValue;
      if(updated?.iv&&ownVaultIvs.has(updated.iv)){ownVaultIvs.delete(updated.iv);return;}
      externalVaultRevision++;
      if(!updated){vault=null;forgetVisibleSecrets();return;}
      if(!key){vault=updated;return;}
      // Ordinary edits in another window do not auto-lock the user. Refresh
      // from the latest encrypted vault, reusing the shared active session.
      // If a password change made this key invalid, revoke this page instead.
      const epoch=sessionEpoch,localKey=key;
      void (async()=>{
        await ensureActive(epoch);
        const loaded=(await decrypt(updated,localKey)).map(a=>validateAccount(a));
        await ensureActive(epoch);
        const newest=(await chrome.storage.local.get('authenVault')).authenVault;
        if(!sameVault(newest,updated))return; // Another update superseded this event.
        if(!key||sessionEpoch!==epoch)return;
        vault=updated;externalVaultAppliedRevision++;accounts=loaded;codeCache.clear();
        closeModal();redrawAccounts();
      })().catch(()=>{if(key&&sessionEpoch===epoch)forgetVisibleSecrets();});
    }
  });
}

const TIME_HOSTS=Object.freeze({google:'https://www.google.com/*',cloudflare:'https://www.cloudflare.com/*'});
let timePermissions={google:false,cloudflare:false},clockSyncRequest=null,clockSyncGeneration=0,lastSyncAttempt=0,lastClockReady=null;
const hasTimePermission=()=>timePermissions.google||timePermissions.cloudflare;
const otpNow=()=>{
  const source=networkClock.lastResult?.sourceKey;
  return source&&timePermissions[source]?networkClock.now():null;
};
const otpNowStrict=()=>{
  const t=otpNow();
  if(t===null||!Number.isFinite(t))throw Error('Chưa có giờ Google/Cloudflare hợp lệ để tạo mã TOTP.');
  return t;
};
const clockSourceLabel=()=>networkClock.lastResult?.sourceKey==='cloudflare'?'Cloudflare (dự phòng)':'Google';
function updateClockStatus(message='',warning=false){
  const status=$('clockStatus');
  status.classList.toggle('warning',warning);
  if(message){status.textContent=message;return;}
  const info=networkClock.lastResult;
  if(!hasTimePermission()){
    status.textContent='Chrome đang chặn Google và Cloudflare. Mở chrome://extensions → Authen App → Chi tiết → Quyền truy cập trang web.';
    status.classList.add('warning');
  }else if(info&&otpNow()!==null){
    status.textContent=`Đã đồng bộ từ ${clockSourceLabel()} • ${info.samples} mẫu • sai số ước tính ±${info.uncertaintyMs}ms${timePermissions.cloudflare?'':' • Cloudflare bị chặn'}`;
    status.classList.toggle('warning',info.sourceKey==='cloudflare'||!timePermissions.cloudflare);
  }else{
    status.textContent=info?'Mốc giờ mạng đã hết hạn, cần đồng bộ lại.':'Đang chờ giờ Google/Cloudflare, TOTP tạm ẩn.';
    status.classList.add('warning');
  }
}
function refreshNetworkClockDisplay(){
  const live=$('googleTimeNow'),indicator=$('clockSourceIndicator'),t=otpNow();
  const valid=t!==null&&Number.isFinite(t);
  indicator.hidden=false;
  indicator.textContent=valid?`Nguồn ${clockSourceLabel()} • ±${networkClock.lastResult?.uncertaintyMs??'?'}ms`:'Google / Cloudflare • chưa xác minh';
  indicator.classList.toggle('clock-not-ready',!valid);
  live.textContent=valid?`Giờ mạng (Việt Nam): ${new Date(t).toLocaleTimeString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',hour12:false})}`:'Chưa có mốc giờ Google/Cloudflare hợp lệ — mã TOTP tạm dừng.';
}
function revokeTimeSource(k){
  timePermissions[k]=false;clockSyncGeneration++;
  if(networkClock.lastResult?.sourceKey===k){networkClock.reset();codeCache.clear();lastClockReady=null;}
  updateClockStatus();
  if(key)void tick();
  if(hasTimePermission()){
    if(clockSyncRequest)void clockSyncRequest.finally(()=>{if(hasTimePermission()&&!clockSyncRequest)void syncClock();});
    else void syncClock();
  }
}
async function refreshTimePermissions(){
  const [google,cloudflare]=await Promise.all([
    chrome.permissions.contains({origins:[TIME_HOSTS.google]}),
    chrome.permissions.contains({origins:[TIME_HOSTS.cloudflare]})
  ]);
  timePermissions={google,cloudflare};
  if(networkClock.lastResult&&!timePermissions[networkClock.lastResult.sourceKey]){
    networkClock.reset();codeCache.clear();lastClockReady=null;
  }
  updateClockStatus();
}
async function syncClock(){
  if(!hasTimePermission()){updateClockStatus();return;}
  if(clockSyncRequest)return clockSyncRequest;
  const generation=clockSyncGeneration,permitted={...timePermissions};
  lastSyncAttempt=performance.now();
  $('syncTimeBtn').disabled=true;
  updateClockStatus(permitted.google?'Đang xác minh giờ Google (Cloudflare dự phòng nếu lỗi)…':'Đang xác minh giờ Cloudflare dự phòng…');
  clockSyncRequest=(async()=>{
    try {
      const info=await networkClock.sync({allowGoogle:permitted.google,allowCloudflare:permitted.cloudflare});
      if(generation!==clockSyncGeneration||!timePermissions[info.sourceKey]){
        if(!timePermissions[networkClock.lastResult?.sourceKey])networkClock.reset();
        return;
      }
      codeCache.clear();lastClockReady=null;updateClockStatus();
      if(key)void tick();
      return info;
    }catch(err){
      if(generation!==clockSyncGeneration)return;
      updateClockStatus(`Không đồng bộ được (${errorMsg(err)}); ${otpNow()!==null?'vẫn giữ giờ mạng hợp lệ':'TOTP tạm ẩn'}.`,true);
    }finally{clockSyncRequest=null;$('syncTimeBtn').disabled=false;}
  })();
  return clockSyncRequest;
}

const views=['loadingView','setupView','unlockView','appView'];
function showView(id) {
  for(const v of views) $(v).hidden=v!==id;
  $('headerActions').hidden=id!=='appView';
}
function toast(message,error=false) {
  const node=$('toast');node.textContent=message;node.className='toast shown'+(error?' error':'');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>node.className='toast',3300);
}
const errorMsg=e=>e instanceof Error?e.message:String(e);
const isExternalStale=e=>/cửa sổ khác|kho đã thay đổi|kho đã được cập nhật/i.test(errorMsg(e));
function restoreOnFailure(before,error){if(key&&!isExternalStale(error))accounts=before;}
function pending(btn,busy=true) {btn.disabled=busy;btn.dataset.loading=String(busy);}
async function init() {
  try {
    // Limit persistent data access to trusted extension pages and workers.
    if(chrome.storage.local.setAccessLevel)await chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
    const stored=await chrome.storage.local.get('authenVault');
    await refreshTimePermissions();
    if(hasTimePermission())void syncClock();
    vault=stored.authenVault||null;
    if(!vault){showView('setupView');return;}
    // chrome.storage.session survives popup closure but is cleared by Chrome on browser
    // restart, extension update/disable or reload. No idle-time expiration is applied.
    const session=await readSessionState();
    if(session) {
      try {
        accounts=(await decrypt(vault,session.key)).map(a=>validateAccount(a));
        if(accounts.some(a=>typeof a.id!=='string'||!a.id))throw Error('Mã định danh không hợp lệ.');
        await assertSessionEpoch(session.epoch);
        key=session.key;sessionEpoch=session.epoch;
        enterApp();return;
      }catch { /* Do not clear a different page’s newly issued session. */ }
    }
    showView('unlockView');
  } catch(e) {showView('unlockView');toast('Không thể đọc kho dữ liệu: '+errorMsg(e),true);}
}
function enterApp() {
  showView('appView'); $('unlockPassword').value='';$('setupPassword').value='';$('setupConfirm').value='';
  codeCache=new Map();
  redrawAccounts();clearInterval(interval);interval=setInterval(tick,250);tick();
}
async function lockApp(){
  forgetVisibleSecrets(); // Remove OTP and secret fields immediately on click.
  try {await withVaultLock(async()=>await clearUnlockedSession());}
  catch(e){toast('Không thể xóa phiên khóa: '+errorMsg(e),true);}
}
async function persist(){
  const epoch=mustBeActive(),localKey=key,revisionAtStart=externalVaultRevision,appliedAtStart=externalVaultAppliedRevision;
  const data=accounts.map(a=>({...a}));
  if(data.length>MAX_ACCOUNTS)throw Error('Đã đạt giới hạn 5000 tài khoản.');
  accountWrite=accountWrite.catch(()=>{}).then(()=>withVaultLock(async()=>{
    await ensureActive(epoch);
    if(externalVaultRevision!==revisionAtStart||externalVaultAppliedRevision!==appliedAtStart)throw Error('Kho đã thay đổi ở cửa sổ khác. Hãy thử lại sau khi dữ liệu tải lại.');
    const snapshot=vault;
    await requireFreshVault(snapshot);
    const fresh=await saveVault(data,localKey,snapshot);
    await ensureActive(epoch);
    await requireFreshVault(snapshot);
    ownVaultIvs.add(fresh.iv);
    try {await chrome.storage.local.set({authenVault:fresh});}
    catch(e){ownVaultIvs.clear();throw e;}
    vault=fresh;
  }));
  return accountWrite;
}
function avatarColor(s) {
  let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;
  return ['','purple','blue','orange'][h%4];
}
function node(name,className,textValue) {
  const el=document.createElement(name);if(className)el.className=className;
  if(textValue!==undefined)el.textContent=textValue;return el;
}
function svgIcon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use=document.createElementNS('http://www.w3.org/2000/svg','use');
  use.setAttribute('href','#i-'+name);svg.append(use);return svg;
}
function sortFilter() {
  const term=$('searchInput').value.trim().toLocaleLowerCase();
  return orderedAccounts(accounts).filter(a=>!term||`${a.issuer} ${a.name}`.toLocaleLowerCase().includes(term));
}
function redrawAccounts() {
  if(!key)return;
  const displayed=sortFilter(),list=$('accountList');list.replaceChildren();
  $('accountSummary').textContent=accounts.length?`${accounts.length} tài khoản được bảo vệ`:'Tất cả mã 2FA trong một nơi';
  $('emptyAccounts').hidden=accounts.length!==0;
  $('emptySearch').hidden=accounts.length===0||displayed.length!==0;
  const canDrag=accounts.length>1 && !$('searchInput').value.trim() && !reorderSaving;
  for(const a of displayed) {
    const card=node('article','account-card');card.dataset.id=a.id;
    const top=node('div','card-top'),avatar=node('div','account-avatar '+avatarColor(a.issuer),(a.issuer.trim()[0]||'?').toUpperCase());
    const names=node('div','card-names'),issuer=node('strong','',a.issuer),name=node('span','',a.name);
    names.append(issuer,name);
    const edit=node('button','more-btn');edit.type='button';edit.dataset.action='edit';edit.dataset.id=a.id;
    edit.setAttribute('aria-label','Chỉnh sửa '+a.issuer);edit.title='Chỉnh sửa tài khoản';edit.append(svgIcon('dots'));
    const handle=node('button','drag-handle');handle.type='button';handle.draggable=canDrag;
    handle.dataset.id=a.id;handle.disabled=!canDrag;
    handle.setAttribute('aria-label',`Sắp xếp ${a.issuer} (${a.name}). Kéo thả hoặc dùng phím mũi tên lên xuống.`);
    handle.title='Kéo để sắp xếp • hoặc dùng phím ↑ ↓';handle.append(svgIcon('grip'));
    top.append(handle,avatar,names,edit);
    const row=node('div','code-row');
    const code=node('button','otp-code','••• •••');code.type='button';code.dataset.action='copy';code.dataset.id=a.id;
    code.setAttribute('aria-label','Sao chép mã của '+a.issuer);code.title='Bấm để sao chép mã';
    const copy=node('button','code-action');copy.type='button';copy.dataset.action='copy';copy.dataset.id=a.id;
    copy.setAttribute('aria-label',a.type==='hotp'?'Sao chép và tăng bộ đếm':'Sao chép mã');copy.title=a.type==='hotp'?'Sao chép và chuyển sang mã HOTP tiếp theo':'Sao chép mã';copy.append(svgIcon('copy'));
    row.append(code,copy);
    const bottom=node('div','card-bottom');
    const label=node('span','time-label',a.type==='hotp'?`HOTP • bộ đếm ${a.counter}`:'Còn 30 giây');
    const bar=node('div','mini-line');bar.append(node('i'));
    if(a.type==='hotp')bar.hidden=true;
    bottom.append(label,bar);
    card.append(top,row,bottom);list.append(card);
  }
  tick();
}
async function tick() {
  if(!key)return;
  const expectedEpoch=sessionEpoch;
  const t=otpNow();
  refreshNetworkClockDisplay();
  const clockReady=t!==null&&Number.isFinite(t);
  if(clockReady!==lastClockReady){lastClockReady=clockReady;updateClockStatus();}
  const remaining=clockReady?timeRemaining(30,t):null;
  const fraction=clockReady?remaining/30:0;
  $('heroRemaining').textContent=clockReady?String(remaining):'—';
  $('heroProgress').style.strokeDashoffset=String(131.9469*(1-fraction));
  const visible=sortFilter();
  for(const a of visible){
    const card=Array.from($('accountList').children).find(el=>el.dataset.id===a.id);
    if(!card)continue;
    const codeEl=card.querySelector('.otp-code');
    const copyBtn=card.querySelector('.code-action');
    if(a.type!=='hotp'&&!clockReady){
      codeCache.delete(a.id);
      codeEl.textContent='ĐỢI GIỜ MẠNG';
      codeEl.classList.add('clock-pending');codeEl.disabled=true;
      if(copyBtn)copyBtn.disabled=true;
      card.querySelector('.time-label').textContent='Chưa có giờ Google/Cloudflare';
      card.classList.remove('expiring');card.querySelector('.mini-line i').style.width='0%';
      continue;
    }
    codeEl.disabled=false;codeEl.classList.remove('clock-pending');
    if(copyBtn)copyBtn.disabled=false;
    const periodKey=a.type==='hotp'?a.counter:Math.floor(t/1000/a.period);
    const cache=codeCache.get(a.id);
    if(!cache||cache.periodKey!==periodKey){
      const nonce={periodKey,code:null};codeCache.set(a.id,nonce);
      try{
        const result=a.type==='hotp'?await hotp(a,a.counter):await totp(a,t);
        if(codeCache.get(a.id)!==nonce||!key||expectedEpoch!==sessionEpoch||
          (a.type==='totp'&&(!Number.isFinite(otpNow())||otpNow()===null||Math.floor(otpNow()/1000/a.period)!==periodKey)))continue;
        nonce.code=result;
      }catch(e){if(codeCache.get(a.id)===nonce)nonce.code='LỖI OTP';}
    }
    const current=codeCache.get(a.id);
    if(current?.code){
      const raw=current.code;
      const middle=Math.ceil(raw.length/2);
      const display=raw.length>=6?raw.slice(0,middle)+' '+raw.slice(middle):raw;
      if(codeEl.textContent!==display)codeEl.textContent=display;
    }
    const label=card.querySelector('.time-label'),bar=card.querySelector('.mini-line i');
    if(a.type==='hotp')label.textContent=`HOTP • bộ đếm ${a.counter}`;
    else{
      const sec=timeRemaining(a.period,t);
      label.textContent=sec<=5?`Sắp đổi mã • ${sec}s`:`Còn ${sec}s • ${a.period}s / lượt`;
      card.classList.toggle('expiring',sec<=5);
      bar.style.width=`${sec/a.period*100}%`;
      bar.style.background=sec<=5?'linear-gradient(90deg,#fbbb72,#f37986)':'linear-gradient(90deg,#79b9f0,#54e7c1)';
    }
  }
}
async function writeClipboard(value) {
  try{await navigator.clipboard.writeText(value);return;}
  catch {
    const input=document.createElement('textarea');input.value=value;
    input.style.cssText='position:fixed;left:-10000px;top:0;opacity:0;';
    document.body.append(input);input.focus();input.select();
    try{if(!document.execCommand('copy'))throw Error('Chrome từ chối truy cập clipboard.');}
    finally{input.remove();}
  }
}
async function copyAccount(id){
  const a=accounts.find(x=>x.id===id);
  if(!a||!key||copying.has(id))return;
  if(a.type==='totp'&&otpNow()===null){
    toast('Đang chờ giờ Google/Cloudflare. Kết nối mạng và chọn Đồng bộ ngay.',true);
    if(!clockSyncRequest&&performance.now()-lastSyncAttempt>5000)void syncClock();
    return;
  }
  const epoch=sessionEpoch;
  copying.add(id);
  try{
    // The same cross-page lock serializes clipboard output with manual lock,
    // password change and HOTP counter persistence.
    await withVaultLock(async()=>{
      await ensureActive(epoch);
      await requireFreshVault(vault);
      const target=accounts.find(x=>x.id===id);
      if(!target)throw Error('Tài khoản không còn tồn tại.');
      let value,expiresAt=null;
      if(target.type==='hotp'){
        if(target.counter>=Number.MAX_SAFE_INTEGER)throw Error('Bộ đếm đã đạt giới hạn.');
        const counter=target.counter;
        value=await hotp(target,counter);
        await ensureActive(epoch);
        const freshAccounts=accounts.map(x=>x.id===id?{...x,counter:counter+1}:{...x});
        const freshVault=await saveVault(freshAccounts,key,vault);
        await ensureActive(epoch);
        await requireFreshVault(vault);
        ownVaultIvs.add(freshVault.iv);
        try {await chrome.storage.local.set({authenVault:freshVault});}
        catch(e){ownVaultIvs.clear();throw e;}
        vault=freshVault;accounts=freshAccounts;
        // Persist FIRST. A failed clipboard can skip a code, but must never
        // give out a code which the vault may later issue a second time.
        codeCache.delete(id);
        await ensureActive(epoch);
        await writeClipboard(value);
      } else {
        const periodMs=target.period*1000;
        let ready=false;
        for(let attempt=0;attempt<3;attempt++){
          ({code:value,expiresAt}=await totpForCopy(target,{now:otpNowStrict}));
          await ensureActive(epoch);
          const atCopy=otpNowStrict();
          const computedTick=Math.floor((expiresAt-1)/periodMs);
          if(Math.floor(atCopy/periodMs)===computedTick&&expiresAt-atCopy>=1000){ready=true;break;}
        }
        if(!ready)throw Error('Giờ mạng vừa thay đổi khi tạo OTP. Hãy sao chép lại.');
        await writeClipboard(value);
      }
      await ensureActive(epoch);
      if(target.type==='hotp')redrawAccounts();
      else {
        const currentTime=otpNowStrict();
        const stamp=Math.floor(currentTime/1000/target.period);
        if(currentTime<expiresAt)codeCache.set(id,{periodKey:stamp,code:value});
        void tick();
      }
    });
    if(sessionEpoch!==epoch)return;
    toast('Đã sao chép mã 2FA. Hãy sử dụng trước khi mã hết hạn.');
    const copyBtn=$('accountList').querySelector(`[data-action="copy"][data-id="${CSS.escape(id)}"].code-action`);
    if(copyBtn){copyBtn.replaceChildren(svgIcon('check'));setTimeout(()=>{if(copyBtn.isConnected&&sessionEpoch===epoch)copyBtn.replaceChildren(svgIcon('copy'));},950);}
  }catch(e){if(sessionEpoch===epoch)toast('Không thể sao chép: '+errorMsg(e),true);}
  finally{copying.delete(id);}
}
function closeModal(){
  modalGeneration++;stopCamera();$('modalBackdrop').hidden=true;editingId=null;
  $('accountForm').reset();$('accountSecret').type='password';
  for(const id of ['accountSecret','otpUrl','backupPassword','newPassword','newPasswordConfirm','currentPassword'])$(id).value='';
  $('backupFile').value='';$('qrFile').value='';
}
function openModal(which) {
  if(!key)return;
  modalGeneration++;
  $('modalBackdrop').hidden=false;
  $('editPanel').hidden=which==='settings';$('settingsPanel').hidden=which!=='settings';
  $('modalTitle').textContent=which==='settings'?'Cài đặt & sao lưu':'Thêm tài khoản';
  $('modalBackBtn').hidden=true;
  if(which!=='settings') {
    editingId=null;$('accountForm').reset();$('accountSecret').type='password';
    $('deleteAccountBtn').hidden=true;
    document.querySelector('.tabs').hidden=false;
    switchTab('manual');toggleMode();
  }
  $('modalCloseBtn').focus();
}
function switchTab(tab) {
  stopCamera();
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
  for(const section of ['manual','qr','url'])$(section+'Tab').hidden=section!==tab;
}
function toggleMode() {
  const hot=$('accountType').value==='hotp';$('periodGroup').hidden=hot;$('counterGroup').hidden=!hot;
}
async function editAccount(id) {
  const epoch=sessionEpoch;
  try{await ensureActive(epoch);}catch{return;}
  const a=accounts.find(x=>x.id===id);if(!a)return;
  openModal('edit');editingId=id;$('modalTitle').textContent='Chỉnh sửa tài khoản';
  document.querySelector('.tabs').hidden=true;
  $('accountIssuer').value=a.issuer;$('accountName').value=a.name;$('accountSecret').value=a.secret;
  $('accountType').value=a.type;$('accountAlgorithm').value=a.algorithm;$('accountDigits').value=String(a.digits);
  $('accountPeriod').value=String(a.period);$('accountCounter').value=String(a.counter);toggleMode();
  $('deleteAccountBtn').hidden=false;
}
function applyAccount(a) {
  if(!key)return;
  openModal('add');
  $('accountIssuer').value=a.issuer;$('accountName').value=a.name;$('accountSecret').value=a.secret;
  $('accountType').value=a.type;$('accountAlgorithm').value=a.algorithm;$('accountDigits').value=String(a.digits);
  $('accountPeriod').value=String(a.period);$('accountCounter').value=String(a.counter);toggleMode();
}
async function parsedQR(str,epoch=sessionEpoch,modalToken=modalGeneration) {
  mustBeActive(epoch);
  if($('modalBackdrop').hidden||modalToken!==modalGeneration)return;
  if(str.startsWith('otpauth-migration://')) {
    const result=parseGoogleMigration(str);
    const amount=result.accounts.length;
    if(!confirm(`QR Google Authenticator chứa ${amount} tài khoản. Bạn có muốn nhập vào Authen App?`))return;
    await ensureActive(epoch);
    if($('modalBackdrop').hidden||modalToken!==modalGeneration)return;
    const before=accounts.map(a=>({...a}));
    const signatures=new Set(accounts.map(a=>`${a.type}|${a.issuer.toLowerCase()}|${a.name.toLowerCase()}|${a.secret}`));
    let added=0;
    const newAccounts=[];
    for(const a of result.accounts){
      const sign=`${a.type}|${a.issuer.toLowerCase()}|${a.name.toLowerCase()}|${a.secret}`;
      if(signatures.has(sign))continue;
      if(accounts.length+newAccounts.length>=MAX_ACCOUNTS)throw Error('Đã đạt giới hạn 5000 tài khoản.');
      newAccounts.push(a);signatures.add(sign);added++;
    }
    accounts.push(...placeNewAccounts(accounts,newAccounts));
    try{if(added)await persist();}catch(e){if(key&&sessionEpoch===epoch)restoreOnFailure(before,e);throw e;}
    if(sessionEpoch!==epoch)return;
    redrawAccounts();closeModal();
    const part=result.batchSize>1?` Đây là QR ${result.batchIndex+1}/${result.batchSize}; hãy quét tiếp các QR còn lại.`:'';
    toast(`Đã nhập ${added}/${amount} tài khoản.${part}`);
    if(newAccounts.some(a=>isShortSecret(a.secret)))toast('Cảnh báo: QR có khóa OTP ngắn hơn 128 bit; nên đăng ký lại 2FA nếu dịch vụ hỗ trợ.',true);
    return;
  }
  mustBeActive(epoch);
  if($('modalBackdrop').hidden||modalToken!==modalGeneration)return;
  applyAccount(parseOTPAuth(str));toast('Đã đọc QR. Kiểm tra thông tin rồi chọn Lưu tài khoản.');
}
async function getQRCode(raw) {
  const image=await createImageBitmap(raw);
  try {
    const max=1200,scale=Math.min(1,max/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
    if('BarcodeDetector' in window) {
      try {
        const formats=await BarcodeDetector.getSupportedFormats();
        if(formats.includes('qr_code')){
          const d=new BarcodeDetector({formats:['qr_code']});
          const found=await d.detect(canvas);if(found.length)return found[0].rawValue;
        }
      }catch{/* Try bundled QR reader. */}
    }
    return decodeQR(pixels);
  } finally {image.close();}
}
async function onQRFile(file) {
  const epoch=sessionEpoch,token=modalGeneration;
  if(!file||!key)return;
  if(file.size>8*1024*1024){toast('Ảnh QR tối đa 8 MB.',true);return;}
  try {
    guardImageDimensions(new Uint8Array(await file.slice(0,65536).arrayBuffer()));
    if(sessionEpoch!==epoch||token!==modalGeneration)return;
    const result=await getQRCode(file);if(!result)throw Error('Không đọc được QR. Thử cắt sát QR, chụp rõ nét hơn hoặc nhập khóa thủ công.');await parsedQR(result,epoch,token);}
  catch(e){toast(errorMsg(e),true);}
  $('qrFile').value='';
}
function stopCamera() {
  cameraToken++;
  if(cameraFrame!==null)cancelAnimationFrame(cameraFrame);cameraFrame=null;
  if(cameraStream){for(const t of cameraStream.getTracks())t.stop();cameraStream=null;}
  $('cameraVideo').srcObject=null;$('cameraArea').hidden=true;$('cameraBtn').disabled=false;
}
async function startCamera() {
  if(cameraStream)return;
  const token=++cameraToken;
  $('cameraBtn').disabled=true;
  try {
    const received=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}},audio:false});
    if(token!==cameraToken||$('qrTab').hidden){received.getTracks().forEach(t=>t.stop());return;}
    cameraStream=received;
    $('cameraVideo').srcObject=cameraStream;$('cameraArea').hidden=false;
    await $('cameraVideo').play();
    const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d',{willReadFrequently:true});
    let detector=null;
    if('BarcodeDetector' in window){try{if((await BarcodeDetector.getSupportedFormats()).includes('qr_code'))detector=new BarcodeDetector({formats:['qr_code']});}catch{}}
    const scanEpoch=sessionEpoch,scanModalToken=modalGeneration;
    const scan=async(now)=>{
      if(!cameraStream||$('qrTab').hidden)return;
      cameraFrame=requestAnimationFrame(scan);
      if(cameraBusy||now-lastScan<650 || $('cameraVideo').readyState<2)return;
      cameraBusy=true;lastScan=now;
      try {
        const video=$('cameraVideo'),scale=Math.min(1,720/video.videoWidth);
        canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
        ctx.drawImage(video,0,0,canvas.width,canvas.height);
        let str=null;
        if(detector){const found=await detector.detect(canvas);str=found[0]?.rawValue||null;}
        if(!str)str=decodeQR(ctx.getImageData(0,0,canvas.width,canvas.height));
        if(str&&cameraStream&&sessionEpoch===scanEpoch)await parsedQR(str,scanEpoch,scanModalToken);
      }catch(e){if(cameraStream)toast(errorMsg(e),true);}
      finally{cameraBusy=false;}
    };
    cameraFrame=requestAnimationFrame(scan);
  } catch(e) {stopCamera();toast('Không thể mở camera: '+errorMsg(e),true);}
}
function triggerDownload(filename,content) {
  const file=new Blob([content],{type:'application/json'});
  const url=URL.createObjectURL(file);const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function safeAccounts(raw) {
  if(!Array.isArray(raw)||raw.length>5000)throw Error('Dữ liệu sao lưu chứa quá nhiều tài khoản.');
  return raw.map(a=>{
    const clean=validateAccount(a);
    return {id:crypto.randomUUID(),type:clean.type,issuer:clean.issuer,name:clean.name,secret:clean.secret,
      algorithm:clean.algorithm,digits:clean.digits,period:clean.period,counter:clean.counter,created:otpNow()??null};
  });
}
/* Native drag begins on the handle only. A short-lived timer keeps auto-scroll
 * continuous even when Chrome throttles dragover while the pointer is stationary.
 * The encrypted order is saved only after a successful drop in the scroll area. */
function stopDragScroll() {
  if(dragScrollTimer!==null){clearInterval(dragScrollTimer);dragScrollTimer=null;}
  dragPointer=null;dragScrollAt=0;
}
function resetDragPreview() {
  stopDragScroll();draggingId=null;
  $('accountList').querySelectorAll('.dragging').forEach(el=>el.classList.remove('dragging'));
  document.body.classList.remove('reordering');
}
function previewDragAt(clientY) {
  if(!draggingId)return;
  const list=$('accountList');
  const current=Array.from(list.children).find(el=>el.dataset.id===draggingId);
  if(!current)return;
  // Midpoint targeting also works while the list moves under a stationary mouse.
  const others=Array.from(list.children).filter(el=>el!==current);
  const before=others.find(el=>clientY<el.getBoundingClientRect().top+el.getBoundingClientRect().height/2)||null;
  if(before!==current.nextElementSibling)list.insertBefore(current,before);
}
function updateDragPointer(e) {
  dragPointer={x:e.clientX,y:e.clientY};
  previewDragAt(e.clientY);
}
function startDragScroll() {
  stopDragScroll();dragScrollAt=performance.now();
  dragScrollTimer=setInterval(()=>{
    if(!draggingId||!dragPointer)return;
    const main=$('accountList').closest('main');
    if(!main)return;
    const now=performance.now(),delta=Math.min((now-dragScrollAt)/1000,.05);
    dragScrollAt=now;
    const speed=dragScrollVelocity(dragPointer.x,dragPointer.y,main.getBoundingClientRect(),main.scrollTop,main.scrollHeight,main.clientHeight);
    if(speed===0)return;
    const before=main.scrollTop;
    main.scrollTop+=speed*delta;
    if(Math.abs(main.scrollTop-before)>.01)previewDragAt(dragPointer.y);
  },16);
}
async function commitOrder(next) {
  if(reorderSaving)return;
  const oldOrder=orderedAccounts(accounts).map(a=>a.id);
  if(next.map(a=>a.id).every((id,i)=>id===oldOrder[i]))return;
  const before=accounts;
  reorderSaving=true;
  accounts=next;
  // Preserve OTP caches and active input text; no need to touch cryptographic secrets.
  redrawAccounts();
  try {await persist();if(key)toast('Đã lưu thứ tự tài khoản.');}
  catch(e) {if(key){restoreOnFailure(before,e);redrawAccounts();toast('Không lưu được thứ tự: '+errorMsg(e),true);}}
  finally {reorderSaving=false;if(key)redrawAccounts();}
}
function bindReorder() {
  const list=$('accountList'),main=list.closest('main');
  list.addEventListener('dragstart',e=>{
    const handle=e.target.closest('.drag-handle');
    if(!handle||handle.disabled||reorderSaving||$('searchInput').value.trim()){
      e.preventDefault();return;
    }
    draggingId=handle.dataset.id;
    const card=handle.closest('.account-card');
    e.dataTransfer.effectAllowed='move';
    // Do not export account IDs or OTP secrets into other applications via drag data.
    e.dataTransfer.setData('text/plain','Authen App');
    e.dataTransfer.setDragImage(card,Math.min(35,card.clientWidth/2),20);
    document.body.classList.add('reordering');
    startDragScroll();
    requestAnimationFrame(()=>{if(draggingId===card.dataset.id)card.classList.add('dragging');});
  });
  // Listen on the entire popup scroll area, not just the list. Near the upper
  // and lower edges the pointer may leave the list before auto-scroll starts.
  main.addEventListener('dragover',e=>{
    if(!draggingId)return;
    e.preventDefault();e.dataTransfer.dropEffect='move';
    updateDragPointer(e);
  });
  // If a drag escapes the scroll viewport, stop scroll until it returns.
  document.addEventListener('dragover',e=>{
    if(!draggingId)return;
    if(!main.contains(e.target))dragPointer=null;
  });
  main.addEventListener('drop',e=>{
    if(!draggingId)return;
    e.preventDefault();updateDragPointer(e);
    const ids=Array.from(list.children).map(el=>el.dataset.id);
    resetDragPreview();
    try {const next=applyManualOrder(accounts,ids);void commitOrder(next);}
    catch(err){redrawAccounts();toast(errorMsg(err),true);}
  });
  // When a card moves under a stationary cursor, Chromium may omit the final
  // native drop event after scrolling. Accept dragend *inside* the scrollport
  // as a fallback; dragend outside cancels without changing stored order.
  list.addEventListener('dragend',e=>{
    if(!draggingId)return;
    const r=main.getBoundingClientRect();
    const inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
    if(inside){
      previewDragAt(e.clientY);
      const ids=Array.from(list.children).map(el=>el.dataset.id);
      resetDragPreview();
      try {void commitOrder(applyManualOrder(accounts,ids));}
      catch(err){redrawAccounts();toast(errorMsg(err),true);}
    } else {resetDragPreview();redrawAccounts();}
  });
  list.addEventListener('keydown',e=>{
    const handle=e.target.closest('.drag-handle');
    if(!handle||!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    if(reorderSaving||$('searchInput').value.trim())return;
    const id=handle.dataset.id;
    const next=moveInOrder(accounts,id,e.key==='ArrowUp'?-1:1);
    if(!next)return;
    void commitOrder(next).then(()=>{
      const focused=Array.from(list.querySelectorAll('.drag-handle')).find(x=>x.dataset.id===id);
      focused?.focus();focused?.scrollIntoView({block:'nearest'});
    });
  });
}
function bindEvents() {
  for(const reveal of document.querySelectorAll('[data-reveal]'))reveal.addEventListener('click',()=>{
    const input=$(reveal.dataset.reveal);input.type=input.type==='password'?'text':'password';
  });
  $('setupForm').addEventListener('submit',async e=>{
    e.preventDefault();const password=$('setupPassword').value,confirmPassword=$('setupConfirm').value;
    try{checkNewPassword(password);}
    catch(err){toast(errorMsg(err),true);return;}
    if(password!==confirmPassword){toast('Hai mật khẩu không trùng nhau.',true);return;}
    pending($('setupSubmit'));
    try{
      await withVaultLock(async()=>{
        const now=await chrome.storage.local.get('authenVault');
        if(now.authenVault)throw Error('Kho dữ liệu đã tồn tại. Vui lòng mở lại extension.');
        const initialized=await initializeVault(password);
        ownVaultIvs.add(initialized.vault.iv);
        try{await chrome.storage.local.set({authenVault:initialized.vault});}
        catch(e){ownVaultIvs.clear();throw e;}
        vault=initialized.vault;key=initialized.key;accounts=[];
        sessionEpoch=await saveUnlockedSession(key);
      });
      enterApp();toast('Kho mã xác thực đã được tạo.');
    }catch(err){forgetVisibleSecrets();toast(errorMsg(err),true);}
    finally{pending($('setupSubmit'),false);}
  });
  $('unlockForm').addEventListener('submit',async e=>{
    e.preventDefault();pending($('unlockSubmit'));
    const password=$('unlockPassword').value;
    try{
      await withVaultLock(async()=>{
        const current=(await chrome.storage.local.get('authenVault')).authenVault;
        if(!current)throw Error('Không tìm thấy kho dữ liệu.');
        const result=await unlock(current,password);
        let activeVault=current,activeKey=result.key;
        const loaded=result.accounts.map(a=>validateAccount(a));
        if(loaded.some(a=>typeof a.id!=='string'||!a.id))throw Error('Dữ liệu tài khoản thiếu mã định danh.');
        if(current.iterations<CURRENT_PBKDF2_ROUNDS){
          // Upgrade legacy KDF cost while preserving old backups. Do not lock
          // users out of older, unusually large vaults if a new size limit or
          // Chrome storage quota prevents the upgrade; allow export instead.
          try{
            const salt=newSalt();const upgradedKey=await derive(password,salt);
            const upgraded=await encrypt(loaded,upgradedKey,salt);
            await requireFreshVault(current);
            ownVaultIvs.add(upgraded.iv);
            try{await chrome.storage.local.set({authenVault:upgraded});}
            catch(e){ownVaultIvs.delete(upgraded.iv);throw e;}
            activeVault=upgraded;activeKey=upgradedKey;
          }catch(upgradeError){
            if(!/giới hạn 6 MiB|quota/i.test(errorMsg(upgradeError)))throw upgradeError;
            await requireFreshVault(current);
            toast('Kho cũ chưa nâng cấp được. Hãy sao lưu trước khi chỉnh sửa: '+errorMsg(upgradeError),true);
          }
        }
        vault=activeVault;key=activeKey;accounts=loaded;
        sessionEpoch=await saveUnlockedSession(key);
      });
      enterApp();
    }catch(err){forgetVisibleSecrets();toast(errorMsg(err),true);}
    finally{pending($('unlockSubmit'),false);}
  });
  $('lockBtn').addEventListener('click',lockApp);
  $('settingsBtn').addEventListener('click',()=>openModal('settings'));
  $('syncTimeBtn').addEventListener('click',()=>{
    void (async()=>{
      await refreshTimePermissions();
      if(!hasTimePermission()){
        toast('Quyền truy cập Google/Cloudflare đang bị chặn trong Chrome. Mở Chi tiết tiện ích để cho phép truy cập trang web.',true);
        return;
      }
      if(clockSyncRequest)await clockSyncRequest;
      await syncClock();
    })().catch(err=>{
      updateClockStatus('Không đồng bộ được thời gian: '+errorMsg(err),true);
      toast('Không đồng bộ được thời gian: '+errorMsg(err),true);
    });
  });
  chrome.permissions.onRemoved?.addListener(perms=>{
    for(const [sourceKey,host] of Object.entries(TIME_HOSTS)){
      if(perms.origins?.includes(host))revokeTimeSource(sourceKey);
    }
  });
  chrome.permissions.onAdded?.addListener(perms=>{
    if(perms.origins?.some(host=>Object.values(TIME_HOSTS).includes(host))){
      void refreshTimePermissions().then(()=>{
        if(hasTimePermission()&&!clockSyncRequest)void syncClock();
      }).catch(()=>{});
    }
  });
  setInterval(()=>{
    if(hasTimePermission()&&!clockSyncRequest&&performance.now()-lastSyncAttempt>(otpNow()!==null?600000:60000))void syncClock();
  },60000);
  $('addBtn').addEventListener('click',()=>openModal('add'));
  $('emptyAddBtn').addEventListener('click',()=>openModal('add'));
  $('searchInput').addEventListener('input',redrawAccounts);
  bindReorder();
  $('accountList').addEventListener('click',e=>{
    const b=e.target.closest('button[data-action]');if(!b)return;
    if(b.dataset.action==='copy')copyAccount(b.dataset.id);
    if(b.dataset.action==='edit')editAccount(b.dataset.id);
  });
  $('modalCloseBtn').addEventListener('click',closeModal);
  $('modalBackBtn').addEventListener('click',closeModal);
  $('modalBackdrop').addEventListener('click',e=>{if(e.target===$('modalBackdrop'))closeModal();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modalBackdrop').hidden)closeModal();});
  document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));
  $('accountType').addEventListener('change',toggleMode);
  $('accountForm').addEventListener('submit',async e=>{
    e.preventDefault();
    try {
      mustBeActive();
      if(!editingId&&accounts.length>=MAX_ACCOUNTS)throw Error('Đã đạt giới hạn 5000 tài khoản.');
      const prev=accounts.find(a=>a.id===editingId);
      const candidate=validateAccount({id:prev?.id||crypto.randomUUID(),
        issuer:$('accountIssuer').value,name:$('accountName').value,secret:$('accountSecret').value,
        type:$('accountType').value,algorithm:$('accountAlgorithm').value,digits:Number($('accountDigits').value),
        period:Number($('accountPeriod').value),counter:Number($('accountCounter').value),created:prev?.created??otpNow()??null});
      const duplicate=accounts.find(a=>a.id!==candidate.id && a.issuer.toLowerCase()===candidate.issuer.toLowerCase() && a.name.toLowerCase()===candidate.name.toLowerCase() && a.secret===candidate.secret);
      if(duplicate)throw Error('Tài khoản này đã tồn tại.');
      const before=accounts.map(a=>({...a}));
      if(prev)Object.assign(prev,{...candidate,sortIndex:prev.sortIndex});else accounts.push(...placeNewAccounts(accounts,[candidate]));
      try {await persist();}catch(err){restoreOnFailure(before,err);throw err;}
      if(!key)return;
      codeCache.clear();redrawAccounts();closeModal();
      if(isShortSecret(candidate.secret))toast('Đã lưu. Lưu ý: khóa OTP ngắn hơn 128 bit; nên đăng ký lại 2FA nếu dịch vụ hỗ trợ.',true);
      else toast(prev?'Đã cập nhật tài khoản.':'Đã thêm tài khoản mới.');
    }catch(err){toast(errorMsg(err),true);}
  });
  $('deleteAccountBtn').addEventListener('click',async()=>{
    const a=accounts.find(x=>x.id===editingId);
    if(!a||!confirm(`Xóa ${a.issuer} (${a.name})? Bạn có thể mất quyền đăng nhập nếu không còn phương thức 2FA khác.`))return;
    const before=accounts;
    accounts=accounts.filter(x=>x.id!==editingId);
    try {await persist();redrawAccounts();closeModal();toast('Đã xóa tài khoản.');}
    catch(e){if(key){restoreOnFailure(before,e);toast(errorMsg(e),true);}}
  });
  $('qrDrop').addEventListener('click',e=>{if(e.target!==$('qrFile'))$('qrFile').click();});
  $('qrDrop').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('qrFile').click();}});
  $('qrDrop').addEventListener('dragover',e=>{e.preventDefault();});
  $('qrDrop').addEventListener('drop',e=>{e.preventDefault();onQRFile(e.dataTransfer?.files?.[0]);});
  $('qrFile').addEventListener('change',e=>onQRFile(e.target.files?.[0]));
  $('cameraBtn').addEventListener('click',startCamera);$('stopCameraBtn').addEventListener('click',stopCamera);
  $('parseUrlBtn').addEventListener('click',async()=>{try{await parsedQR($('otpUrl').value.trim());}catch(e){toast(errorMsg(e),true);}});
  $('exportBtn').addEventListener('click',async()=>{
    const epoch=sessionEpoch;
    try{
      await withVaultLock(async()=>{
        await ensureActive(epoch);
        await requireFreshVault(vault);
        const date=new Date().toISOString().slice(0,10);
        const backup={format:'authen-app-backup',version:1,createdAt:new Date().toISOString(),vault};
        triggerDownload(`Authen-App-Backup-${date}.json`,JSON.stringify(backup,null,2));
      });
      if(sessionEpoch===epoch)toast('Đã xuất bản sao lưu mã hóa. Hãy lưu file ở nơi an toàn.');
    }catch(e){if(sessionEpoch===epoch)toast('Không thể sao lưu: '+errorMsg(e),true);}
  });
  $('importBtn').addEventListener('click',async()=>{
    const epoch=sessionEpoch;
    const file=$('backupFile').files?.[0],pass=$('backupPassword').value;
    if(!file){toast('Vui lòng chọn file sao lưu .json.',true);return;}
    if(file.size>16*1024*1024){toast('File sao lưu vượt quá 16 MiB.',true);return;}
    if(!pass){toast('Vui lòng nhập mật khẩu của file sao lưu.',true);return;}
    pending($('importBtn'));
    try {
      const data=JSON.parse(await file.text());
      if(data.format!=='authen-app-backup'||data.version!==1)throw Error('File không phải bản sao lưu Authen App.');
      const incoming=safeAccounts((await unlock(data.vault,pass)).accounts);
      await ensureActive(epoch);
      const before=accounts.map(a=>({...a}));
      const merged=mergeImportedAccounts(accounts,incoming,MAX_ACCOUNTS);
      const {added,advanced,newAccounts}=merged;
      accounts=merged.accounts;
      try{if(added||advanced)await persist();}catch(e){restoreOnFailure(before,e);throw e;}
      if(sessionEpoch!==epoch)return;
      $('backupFile').value='';$('backupPassword').value='';redrawAccounts();closeModal();
      toast(added||advanced?`Đã thêm ${added} tài khoản, cập nhật ${advanced} bộ đếm HOTP.`:'Không có thay đổi nào để nhập.');
      if(newAccounts.some(a=>isShortSecret(a.secret)))toast('Lưu ý: có khóa OTP ngắn hơn 128 bit; nên đăng ký lại 2FA nếu nhà cung cấp hỗ trợ.',true);
    }catch(e){toast(errorMsg(e),true);}finally{pending($('importBtn'),false);}
  });
  $('changePasswordBtn').addEventListener('click',async()=>{
    const currentPassword=$('currentPassword').value;
    const next=$('newPassword').value,conf=$('newPasswordConfirm').value;
    if(!currentPassword){toast('Nhập mật khẩu chính hiện tại.',true);return;}
    try{checkNewPassword(next);}catch(e){toast(errorMsg(e),true);return;}
    if(next!==conf){toast('Hai mật khẩu mới không trùng nhau.',true);return;}
    pending($('changePasswordBtn'));
    const epoch=sessionEpoch;
    try {
      await withVaultLock(async()=>{
        await ensureActive(epoch);
        const original=await requireFreshVault(vault);
        // Verify against the *latest stored vault*, not just a cached key.
        const verified=await unlock(original,currentPassword);
        await ensureActive(epoch);
        const salt=newSalt(),newKey=await derive(next,salt);
        const nextVault=await encrypt(verified.accounts,newKey,salt);
        await ensureActive(epoch);
        await requireFreshVault(original);
        ownVaultIvs.add(nextVault.iv);
        try{await chrome.storage.local.set({authenVault:nextVault});}
        catch(e){ownVaultIvs.clear();throw e;}
        vault=nextVault;
        await clearUnlockedSession();
        forgetVisibleSecrets();
      });
      toast('Đã đổi mật khẩu. Vui lòng mở khóa lại bằng mật khẩu mới.');
    }catch(e){if(sessionEpoch===epoch)toast('Không thể đổi mật khẩu: '+errorMsg(e),true);}
    finally{pending($('changePasswordBtn'),false);}
  });

}

watchVaultAndSession();bindEvents();init();

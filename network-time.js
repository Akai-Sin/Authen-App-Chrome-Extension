/**
 * Authen App — independently calibrated HTTPS time.
 * Google primary, Cloudflare fallback; NEVER use the Windows wall clock for TOTP.
 * HTTP Date has one-second resolution. Observe transitions across a few
 * cache-bypassed requests, bound UTC against monotonic performance.now().
 */
export const MAX_GOOGLE_CLOCK_AGE_MS=30*60*1000;
export const GOOGLE_TIME_SOURCE=Object.freeze({name:'Google HTTPS',key:'google',url:'https://www.google.com/generate_204'});
export const CLOUDFLARE_TIME_SOURCE=Object.freeze({name:'Cloudflare HTTPS',key:'cloudflare',url:'https://www.cloudflare.com/cdn-cgi/trace'});
export const DEFAULT_SAMPLE_COUNT=9,DEFAULT_SAMPLE_GAP_MS=175;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function fetchTimeSample(source=GOOGLE_TIME_SOURCE,opts={}){
  const fetcher=opts.fetcher||fetch;
  const monotonic=opts.monotonic||(()=>performance.now());
  const timeoutMs=opts.timeoutMs??4500;
  const nonce=opts.nonce||(()=>Math.random().toString(36).slice(2));
  const url=new URL(source.url);url.searchParams.set('authen_clock',nonce());
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  const beginMono=monotonic();
  try{
    const response=await fetcher(url.href,{method:'GET',cache:'no-store',redirect:'error',credentials:'omit',signal:controller.signal,headers:{'Cache-Control':'no-cache','Pragma':'no-cache'}});
    const endMono=monotonic(),latencyMs=endMono-beginMono;
    if(!response.ok||!Number.isFinite(latencyMs)||latencyMs<0||latencyMs>timeoutMs)throw Error(source.name+' không phản hồi trong thời gian cho phép.');
    if(response.url&&new URL(response.url).origin!==url.origin)throw Error('Phản hồi thời gian không đến từ '+source.name+'.');
    const age=response.headers.get('age');
    if(age!==null&&(!/^\d+$/.test(age.trim())||Number(age)>0))throw Error('Máy chủ trung gian cung cấp phản hồi đã lưu cache.');
    const utcSecondMs=Date.parse(response.headers.get('date')||'');
    if(!Number.isFinite(utcSecondMs)||utcSecondMs%1000!==0)throw Error(source.name+' không cung cấp thời gian UTC hợp lệ.');
    return {source:source.name,utcSecondMs,beginMono,endMono,latencyMs};
  }finally{clearTimeout(timer);}
}
export function bracketNetworkTime(samples,sourceName='Google'){
  if(!Array.isArray(samples)||samples.length<2)throw Error('Cần ít nhất hai phản hồi '+sourceName+' để xác minh thời gian.');
  let lower=-Infinity,upper=Infinity,advanced=false;
  const initial=samples[0].utcSecondMs;
  let previous=initial;
  for(const s of samples){
    if(!Number.isFinite(s.utcSecondMs)||!Number.isFinite(s.beginMono)||!Number.isFinite(s.endMono)||s.beginMono>s.endMono)throw Error('Mẫu thời gian '+sourceName+' không hợp lệ.');
    const secondsMoved=(s.utcSecondMs-previous)/1000;
    if(!Number.isInteger(secondsMoved)||secondsMoved<0||secondsMoved>1)throw Error('Phản hồi '+sourceName+' không nhất quán theo thời gian.');
    if(s.utcSecondMs>initial)advanced=true;
    lower=Math.max(lower,s.utcSecondMs-s.endMono);
    upper=Math.min(upper,s.utcSecondMs+1000-s.beginMono);
    previous=s.utcSecondMs;
  }
  if(!advanced)throw Error('Thời gian '+sourceName+' không tăng; có thể phản hồi bị cache.');
  if(!(lower<=upper))throw Error('Các mẫu '+sourceName+' mâu thuẫn; có thể đồng hồ mạng bị lệch.');
  const uncertaintyMs=(upper-lower)/2;
  if(uncertaintyMs>550)throw Error('Độ trễ mạng quá lớn để đồng bộ '+sourceName+' tin cậy.');
  return {utcMinusMono:(lower+upper)/2,uncertaintyMs,count:samples.length};
}
export const bracketGoogleTime=samples=>bracketNetworkTime(samples,'Google');
export class NetworkClock{
  constructor(options={}){
    this.monotonic=options.monotonic||(()=>performance.now());
    this.fetcher=options.fetcher||fetch;
    this.source=options.source||GOOGLE_TIME_SOURCE;
    this.backupSource=options.backupSource||CLOUDFLARE_TIME_SOURCE;
    this.wait=options.wait||pause;
    this.nonce=options.nonce||(()=>Math.random().toString(36).slice(2));
    this.sampleGapMs=options.sampleGapMs??DEFAULT_SAMPLE_GAP_MS;
    this.sampleCount=options.sampleCount??DEFAULT_SAMPLE_COUNT;
    this.maxAgeMs=options.maxAgeMs??MAX_GOOGLE_CLOCK_AGE_MS;
    this.anchor=null;this.lastResult=null;
  }
  now(){
    if(!this.anchor)return null;
    const elapsed=this.monotonic()-this.anchor.monoAtReceive;
    if(!Number.isFinite(elapsed)||elapsed<0||elapsed>this.maxAgeMs)return null;
    return this.anchor.utcAtReceive+elapsed;
  }
  hasValidTime(){return this.now()!==null;}
  reset(){this.anchor=null;this.lastResult=null;}
  async collect(source){
    const samples=[];
    for(let i=0;i<this.sampleCount;i++){
      const s=await fetchTimeSample(source,{fetcher:this.fetcher,monotonic:this.monotonic,nonce:this.nonce});
      samples.push(s);
      if(i>0&&s.utcSecondMs>samples[0].utcSecondMs)break;
      if(i<this.sampleCount-1)await this.wait(this.sampleGapMs);
    }
    return bracketNetworkTime(samples,source.name);
  }
  async sync({allowGoogle=true,allowCloudflare=false}={}){
    const sources=[];
    if(allowGoogle)sources.push(this.source);
    if(allowCloudflare)sources.push(this.backupSource);
    if(!sources.length)throw Error('Chưa cấp quyền lấy thời gian Google hoặc Cloudflare.');
    const errors=[];
    for(const source of sources){
      try{
        const info=await this.collect(source),mono=this.monotonic(),utc=mono+info.utcMinusMono;
        this.anchor={utcAtReceive:utc,monoAtReceive:mono};
        this.lastResult={source:source.name,sourceKey:source.key||'google',fallback:source.key==='cloudflare',samples:info.count,uncertaintyMs:Math.ceil(info.uncertaintyMs),syncedAt:utc};
        return this.lastResult;
      }catch(err){errors.push(source.name+': '+(err?.message||String(err)));}
    }
    throw Error('Không xác minh được thời gian mạng: '+errors.join('; '));
  }
}

/**
 * HTTPS UTC calibration for Authen App. Chrome extensions cannot perform UDP
 * NTP directly. These HTTPS services' Date headers carry server time; they are
 * only second-resolution (NOT an atomic/quantum clock precision guarantee).
 * Nothing about an account, OTP, or vault is transmitted in these requests.
 */
export const TIME_SOURCES = Object.freeze([
  {name: 'Google', url: 'https://www.google.com/generate_204'},
  {name: 'Cloudflare', url: 'https://www.cloudflare.com/cdn-cgi/trace'}
]);

export async function fetchTimeSample(source, opts={}) {
  const fetcher=opts.fetcher || fetch;
  const wallNow=opts.wallNow || Date.now;
  const monotonic=opts.monotonic || (()=>performance.now());
  const timeoutMs=opts.timeoutMs || 4500;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  const begin=monotonic();
  try {
    const response=await fetcher(source.url, {
      method:'GET',cache:'no-store',redirect:'error',credentials:'omit',signal:controller.signal,
      headers:{'Cache-Control':'no-cache'}
    });
    const end=monotonic();
    const duration=end-begin;
    if(!response.ok || !Number.isFinite(duration) || duration<0 || duration>timeoutMs)
      throw Error('Máy chủ không phản hồi hợp lệ.');
    // A redirect or unexpected host must never become an accepted time source.
    if(response.url && new URL(response.url).origin!==new URL(source.url).origin)
      throw Error('Phản hồi từ nguồn không tin cậy.');
    const raw=response.headers.get('date');
    const utc=Date.parse(raw || '');
    if(!Number.isFinite(utc))throw Error('Máy chủ không cung cấp giờ UTC.');
    // RFC 9110 Date is rounded to the second. The midpoint compensates its
    // rounding uncertainty; half RTT is a latency estimate, not a guarantee.
    return {source:source.name,latencyMs:duration,utcAtReceive:utc+500+duration/2,
      wallAtReceive:wallNow(),monoAtReceive:end,uncertaintyMs:500+duration/2};
  } finally {clearTimeout(timer);}
}

export class NetworkClock {
  constructor(options={}) {
    this.wallNow=options.wallNow || Date.now;
    this.monotonic=options.monotonic || (()=>performance.now());
    this.fetcher=options.fetcher || fetch;
    this.sources=options.sources || TIME_SOURCES;
    this.anchor=null;
    this.lastResult=null;
  }
  now() {
    const anchor=this.anchor;
    return anchor?anchor.utcAtReceive+(this.monotonic()-anchor.monoAtReceive):this.wallNow();
  }
  reset() {this.anchor=null;this.lastResult=null;}
  async sync() {
    const attempts=await Promise.allSettled(this.sources.map(source=>fetchTimeSample(source,{
      fetcher:this.fetcher,wallNow:this.wallNow,monotonic:this.monotonic
    })));
    const samples=attempts.filter(x=>x.status==='fulfilled').map(x=>x.value);
    if(!samples.length)throw Error('Không liên hệ được máy chủ thời gian HTTPS.');
    const mono=this.monotonic();
    const estimates=samples.map(s=>({ ...s,atNow:s.utcAtReceive+(mono-s.monoAtReceive)}));
    if(estimates.length>1 && Math.max(...estimates.map(s=>s.atNow))-Math.min(...estimates.map(s=>s.atNow))>2500)
      throw Error('Các nguồn thời gian không khớp; chưa áp dụng để tránh mã 2FA sai.');
    // Choose the shortest round-trip (reduces uncertainty), and corroborate
    // with the other result when present.
    const selected=estimates.sort((a,b)=>a.latencyMs-b.latencyMs)[0];
    const anchor={utcAtReceive:selected.atNow,monoAtReceive:mono};
    this.anchor=anchor;
    this.lastResult={source:estimates.length>1?'Google & Cloudflare':selected.source,
      corroborated:estimates.length>1,latencyMs:Math.round(selected.latencyMs),
      uncertaintyMs:Math.round(selected.uncertaintyMs),
      offsetMs:Math.round(anchor.utcAtReceive-this.wallNow()),
      syncedAt:anchor.utcAtReceive};
    return this.lastResult;
  }
}

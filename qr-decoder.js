/* Offline QR reader with Reed–Solomon error correction. No remote APIs. */
import { RS_TABLE } from './qr-rs-table.js';
import { correctReedSolomon } from './qr-reed-solomon.js';

function binarize(image) {
  const { width: w, height: h, data } = image;
  if (!w || !h || w * h > 3500000) throw Error('Ảnh QR không hợp lệ hoặc quá lớn.');
  const gray = new Uint8Array(w*h), hist = new Uint32Array(256);
  for (let i = 0, j = 0; i < gray.length; i++, j+=4) {
    const v = (data[j]*77 + data[j+1]*150 + data[j+2]*29)>>8;
    gray[i] = v; hist[v]++;
  }
  let sum=0; for(let i=0;i<256;i++) sum += i*hist[i];
  let total=0, part=0, best=-1, threshold=128;
  for(let i=0;i<256;i++) {
    total += hist[i]; if(!total || total === gray.length) continue;
    part += i*hist[i];
    const between = (sum*total-gray.length*part)**2 / (total*(gray.length-total));
    if(between > best) { best=between;threshold=i; }
  }
  const bits = new Uint8Array(w*h);
  for(let i=0;i<bits.length;i++) bits[i] = gray[i] <= threshold ? 1 : 0;
  return { w, h, bits, at(x,y) { x=Math.round(x); y=Math.round(y); return x>=0 && y>=0 && x<w && y<h ? bits[y*w+x] : 0; } };
}
function hitsRun(a,b,c,d,e) {
  const unit = (a+b+d+e)/4;
  if(unit < .7) return false;
  return Math.abs(a-unit)<unit*.8 && Math.abs(b-unit)<unit*.8 &&
    Math.abs(c-3*unit)<3*unit*.55 && Math.abs(d-unit)<unit*.8 && Math.abs(e-unit)<unit*.8;
}
function crossCheck(im,x,y,horizontal,expected) {
  const pos=(n)=>horizontal ? im.at(n,y):im.at(x,n);
  const lim= horizontal ? im.w : im.h;
  const mid= horizontal ? Math.round(x) : Math.round(y);
  let a=0,b=0,c1=0,c2=0,d=0,e=0;
  for(let i=mid;i>=0&&pos(i);i--)c1++;
  for(let i=mid+1;i<lim&&pos(i);i++)c2++;
  const c=c1+c2;
  for(let i=mid-c1;i>=0&&!pos(i);i--)b++;
  for(let i=mid-c1-b;i>=0&&pos(i);i--)a++;
  for(let i=mid+1+c2;i<lim&&!pos(i);i++)d++;
  for(let i=mid+1+c2+d;i<lim&&pos(i);i++)e++;
  if (!hitsRun(a,b,c,d,e)) return null;
  const total=a+b+c+d+e;
  if(Math.abs(total-expected) > expected*.7) return null;
  return {center:mid-c1+c/2, total};
}
function findCenters(im) {
  const found=[]; const step = Math.max(1, Math.floor(im.h/350));
  for(let y=0;y<im.h;y+=step) {
    const runs=[];
    let color=im.at(0,y), start=0;
    for(let x=1;x<=im.w;x++) {
      const v=x===im.w ? 2:im.at(x,y);
      if(v===color) continue;
      runs.push({len:x-start,color,start});
      if(runs.length >= 5) {
        const r=runs.slice(-5);
        if(r[0].color===1 && hitsRun(...r.map(e=>e.len))) {
          const center=r[2].start+r[2].len/2;
          const total=r.reduce((s,e)=>s+e.len,0);
          const vert=crossCheck(im,center,y,false,total);
          if(vert) {
            const horiz=crossCheck(im,center,vert.center,true,total);
            if(horiz) {
              const px=horiz.center, py=vert.center, module=(vert.total+horiz.total)/14;
              const match=found.find(f=>Math.hypot(f.x-px,f.y-py)<Math.max(f.module,module)*2);
              if(match) {
                match.x=(match.x*match.count+px)/(match.count+1);
                match.y=(match.y*match.count+py)/(match.count+1);
                match.module=(match.module*match.count+module)/(match.count+1);
                match.count++;
              } else found.push({x:px,y:py,module,count:1});
            }
          }
        }
      }
      color=v;start=x;
    }
  }
  return found.sort((a,b)=>b.count-a.count).slice(0,25);
}
function alignmentPlaces(version, n) {
  if(version===1) return [];
  const count=Math.floor(version/7)+2;
  const step=version===32?26:Math.ceil((n-13)/(count-1)/2)*2;
  const result=[6];
  for(let p=n-7;result.length<count;p-=step) result.splice(1,0,p);
  return result;
}
function reserved(n,version) {
  const res=new Uint8Array(n*n);
  const mark=(x,y)=> {if(x>=0&&y>=0&&x<n&&y<n) res[y*n+x]=1;};
  for(let y=0;y<9;y++) for(let x=0;x<9;x++) mark(x,y);
  for(let y=0;y<9;y++) for(let x=n-8;x<n;x++) mark(x,y);
  for(let y=n-8;y<n;y++) for(let x=0;x<9;x++) mark(x,y);
  for(let i=0;i<n;i++){mark(i,6);mark(6,i);mark(8,i<9?i:n-1);}
  // Format strips around finders
  for(let i=0;i<9;i++){mark(8,i);mark(i,8);}
  for(let i=n-8;i<n;i++){mark(i,8);mark(8,i);}
  const align=alignmentPlaces(version,n);
  for(const ay of align) for(const ax of align) {
    if ((ax===6&&(ay===6||ay===n-7)) || (ay===6&&ax===n-7)) continue;
    for(let y=ay-2;y<=ay+2;y++) for(let x=ax-2;x<=ax+2;x++) mark(x,y);
  }
  if(version>=7) for(let i=0;i<6;i++)for(let j=0;j<3;j++){mark(n-11+j,i);mark(i,n-11+j);}
  return res;
}
function countBits(x) {let k=0; while(x){x &= x-1;k++;}return k;}
function extractFormat(mod,n) {
  let bits=0;
  const coords=[];
  for(let i=0;i<=5;i++)coords.push([8,i]);
  coords.push([8,7],[8,8],[7,8]);
  for(let i=5;i>=0;i--)coords.push([i,8]);
  coords.forEach(([x,y],i)=>{bits|=mod[y*n+x]<<i;});
  let best={diff:16};
  for(let ec=0;ec<4;ec++)for(let mask=0;mask<8;mask++) {
    const data=(ec<<3)|mask;let rem=data;
    for(let i=0;i<10;i++) rem=(rem<<1)^((rem>>9)*0x537);
    const encoded=((data<<10)|rem)^0x5412;
    const diff=countBits(encoded^bits);
    if(diff<best.diff)best={diff,ec,mask};
  }
  return best.diff<=3?best:null;
}
function masked(mask,x,y) {
  switch(mask) {
    case 0: return (x+y)%2===0;
    case 1: return y%2===0;
    case 2: return x%3===0;
    case 3: return (x+y)%3===0;
    case 4: return (Math.floor(y/2)+Math.floor(x/3))%2===0;
    case 5: return (x*y)%2+(x*y)%3===0;
    case 6: return ((x*y)%2+(x*y)%3)%2===0;
    case 7: return ((x+y)%2+(x*y)%3)%2===0;
  }
}
function decodeBytes(mod,n) {
  const version=(n-17)/4;
  const f=extractFormat(mod,n); if(!f) return null;
  const ecIdx=[1,0,3,2][f.ec];
  const blocks=RS_TABLE[(version-1)*4+ecIdx];
  if(!blocks) return null;
  const lens=[];
  for(let i=0;i<blocks.length;i+=3)for(let j=0;j<blocks[i];j++)lens.push({total:blocks[i+1],data:blocks[i+2]});
  const required=lens.reduce((s,b)=>s+b.total,0);
  const res=reserved(n,version), bits=[];
  let upwards=true;
  for(let right=n-1;right>=1;right-=2){
    if(right===6)right=5;
    for(let i=0;i<n;i++) {
      const y=upwards?n-1-i:i;
      for(let j=0;j<2;j++) {
        const x=right-j;
        if(res[y*n+x])continue;
        bits.push(mod[y*n+x] ^ Number(masked(f.mask,x,y)));
      }
    }
    upwards=!upwards;
  }
  if(bits.length < required*8)return null;
  const stream=[];
  for(let i=0;i<required*8;i+=8) {
    let b=0;for(let j=0;j<8;j++)b=b*2+bits[i+j];stream.push(b);
  }
  const grouped=lens.map(b=>new Uint8Array(b.total));
  let k=0;
  const maxData=Math.max(...lens.map(b=>b.data));
  for(let i=0;i<maxData;i++)for(let j=0;j<lens.length;j++)if(i<lens[j].data)grouped[j][i]=stream[k++];
  const maxECC=Math.max(...lens.map(b=>b.total-b.data));
  for(let i=0;i<maxECC;i++)for(let j=0;j<lens.length;j++)
    if(i<lens[j].total-lens[j].data)grouped[j][lens[j].data+i]=stream[k++];
  const fixed=grouped.map((g,j)=>correctReedSolomon(g,lens[j].total-lens[j].data));
  if(fixed.some(b=>b===null))return null;
  const all=Array.from(fixed.flatMap((b,j)=>Array.from(b.subarray(0,lens[j].data))));
  let pos=0;
  function read(len) { if(pos+len>all.length*8)throw Error('QR truncated');let value=0;for(let i=0;i<len;i++){value=(value<<1)|((all[pos>>3]>>(7-(pos&7)))&1);pos++;}return value; }
  const output=[];
  try{
    while(pos+4<=all.length*8) {
      const mode=read(4);if(mode===0)break;
      if(mode===7) {const eci=read(8);if((eci&0xc0)===0x80)read(8);else if((eci&0xe0)===0xc0)read(16);continue;}
      if(mode!==1&&mode!==2&&mode!==4) return null;
      const countBits=version<=9?{1:10,2:9,4:8}:version<=26?{1:12,2:11,4:16}:{1:14,2:13,4:16};
      const count=read(countBits[mode]);
      if(count>10000)return null;
      if(mode===4) {for(let i=0;i<count;i++)output.push(read(8));}
      else if(mode===1) {
        let remain=count;while(remain){const len=Math.min(remain,3),v=read(len===3?10:len===2?7:4); const s=String(v).padStart(len,'0');for(const ch of s)output.push(ch.charCodeAt(0));remain-=len;}
      } else {
        const chars='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
        let remain=count;
        while(remain>=2){const v=read(11);output.push(chars.charCodeAt(Math.floor(v/45)),chars.charCodeAt(v%45));remain-=2;}
        if(remain)output.push(chars.charCodeAt(read(6)));
      }
    }
    return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(output));
  }catch{return null;}
}
function sample(im, points) {
  const [tl,tr,bl]=points;
  const distX=Math.hypot(tr.x-tl.x,tr.y-tl.y),distY=Math.hypot(bl.x-tl.x,bl.y-tl.y);
  const rough=(tl.module+tr.module+bl.module)/3;
  const vers=Math.round(((distX+distY)/2/rough+7-17)/4);
  const candidates=[vers,vers+1,vers-1,vers+2,vers-2].filter(v=>v>=1&&v<=40);
  for(const version of [...new Set(candidates)]) {
    const n=version*4+17;
    const grid=new Uint8Array(n*n);
    const ux=(tr.x-tl.x)/(n-7), uy=(tr.y-tl.y)/(n-7);
    const vx=(bl.x-tl.x)/(n-7), vy=(bl.y-tl.y)/(n-7);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++) {
      const px=tl.x+(x-3)*ux+(y-3)*vx,py=tl.y+(x-3)*uy+(y-3)*vy;
      grid[y*n+x]=im.at(px,py);
    }
    const result=decodeBytes(grid,n);
    if(result?.startsWith('otpauth://') || result?.startsWith('otpauth-migration://')) return result;
  }
  return null;
}
export function decodeQR(image) {
  const im=binarize(image), found=findCenters(im);
  if(found.length<3)return null;
  const combos=[];
  for(let i=0;i<found.length;i++)for(let j=i+1;j<found.length;j++)for(let k=j+1;k<found.length;k++){
    const pts=[found[i],found[j],found[k]];
    for(let p=0;p<3;p++) {
      const tl=pts[p],a=pts[(p+1)%3],b=pts[(p+2)%3];
      const dx=a.x-tl.x,dy=a.y-tl.y,ex=b.x-tl.x,ey=b.y-tl.y;
      const dot=Math.abs((dx*ex+dy*ey)/(Math.hypot(dx,dy)*Math.hypot(ex,ey)));
      const ratio=Math.hypot(dx,dy)/Math.hypot(ex,ey);
      if(dot>.35 || ratio<.6 || ratio>1.65)continue;
      combos.push({score:dot+Math.abs(1-ratio)+1/(1+tl.count+a.count+b.count),p:dx*ey-dy*ex>0?[tl,a,b]:[tl,b,a]});
    }
  }
  combos.sort((a,b)=>a.score-b.score);
  for(const item of combos.slice(0,15)) {
    const r=sample(im,item.p);
    if(r)return r;
  }
  return null;
}

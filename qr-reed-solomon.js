/* Reed–Solomon decoder for QR code symbols (GF(256), primitive 0x11D).
 * Corrects up to floor(ecc/2) unknown corrupt bytes per RS block.
 * Uses syndromes, Berlekamp–Massey, Chien search and GF Gaussian elimination.
 */
const exp=new Uint8Array(512),log=new Uint8Array(256);
{let x=1;for(let i=0;i<255;i++){exp[i]=x;log[x]=i;x<<=1;if(x&256)x^=0x11d;}for(let i=255;i<512;i++)exp[i]=exp[i-255];}
const mul=(a,b)=>a&&b?exp[log[a]+log[b]]:0;
const div=(a,b)=>{if(b===0)throw Error('RS divide by zero');return a?exp[(log[a]-log[b]+255)%255]:0;};
const alpha=(i)=>exp[((i%255)+255)%255];
function evalPoly(bytes,x) {let sum=0;for(const b of bytes)sum=mul(sum,x)^b;return sum;}
export function correctReedSolomon(input,ecc) {
  if(!Number.isInteger(ecc)||ecc<2||ecc>120||input.length<=ecc||input.length>255)return null;
  const bytes=Uint8Array.from(input);
  const syndromes=Array.from({length:ecc},(_,i)=>evalPoly(bytes,alpha(i)));
  if(syndromes.every(v=>v===0))return bytes;
  const C=new Uint8Array(ecc+1),B=new Uint8Array(ecc+1);C[0]=1;B[0]=1;
  let L=0,m=1,b=1;
  for(let n=0;n<ecc;n++) {
    let d=syndromes[n];for(let i=1;i<=L;i++)d ^= mul(C[i],syndromes[n-i]);
    if(d===0){m++;continue;}
    const before=C.slice(),factor=div(d,b);
    for(let i=0;i+m<=ecc;i++)C[i+m] ^= mul(factor,B[i]);
    if(2*L<=n){L=n+1-L;B.set(before);b=d;m=1;}
    else m++;
  }
  if(L<=0||L>Math.floor(ecc/2))return null;
  const errors=[];
  for(let position=0;position<bytes.length;position++) {
    const x=alpha(-position);let v=0,p=1;
    for(let i=0;i<=L;i++){v ^=mul(C[i],p);p=mul(p,x);}
    if(v===0)errors.push({index:bytes.length-1-position,position});
  }
  if(errors.length!==L)return null;
  // From S_k = sum(error_magnitude_j * alpha(position_j * k)),
  // solve first L syndrome equations over GF(256).
  const mat=Array.from({length:L},(_,row)=>[
    ...errors.map(x=>alpha(x.position*row)),syndromes[row]
  ]);
  for(let col=0;col<L;col++) {
    let pivot=col;while(pivot<L&&mat[pivot][col]===0)pivot++;
    if(pivot===L)return null;
    if(pivot!==col)[mat[pivot],mat[col]]=[mat[col],mat[pivot]];
    const scale=mat[col][col];for(let j=col;j<=L;j++)mat[col][j]=div(mat[col][j],scale);
    for(let row=0;row<L;row++)if(row!==col){
      const v=mat[row][col];if(!v)continue;
      for(let j=col;j<=L;j++)mat[row][j] ^= mul(v,mat[col][j]);
    }
  }
  for(let i=0;i<L;i++)bytes[errors[i].index] ^= mat[i][L];
  return syndromes.every((_,i)=>evalPoly(bytes,alpha(i))===0)?bytes:null;
}

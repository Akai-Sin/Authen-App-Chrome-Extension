/** Read image dimensions from encoded headers BEFORE decoding compressed pixels.
 * This avoids attempting to allocate huge bitmaps from tiny compressed QR files.
 */
function requireRange(data,offset,length){if(offset<0||offset+length>data.length)throw Error('Ảnh không đủ dữ liệu để kiểm tra kích thước.');}
export function readImageDimensions(data){
  const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
  if(data.length>=24&&data[0]===137&&data[1]===80&&data[2]===78&&data[3]===71){
    return {width:v.getUint32(16,false),height:v.getUint32(20,false)};
  }
  if(data.length>=26&&data[0]===66&&data[1]===77){
    return {width:Math.abs(v.getInt32(18,true)),height:Math.abs(v.getInt32(22,true))};
  }
  if(data.length>=4&&data[0]===255&&data[1]===216){
    let i=2;
    while(i+9<data.length){
      while(i<data.length&&data[i]!==255)i++;
      while(i<data.length&&data[i]===255)i++;
      requireRange(data,i,3);
      const marker=data[i++];
      if(marker===0xd9||marker===0xda)break;
      if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
      const len=v.getUint16(i,false);i+=2;
      if(len<2)throw Error('Ảnh JPEG không hợp lệ.');
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){
        requireRange(data,i,5);
        return {width:v.getUint16(i+3,false),height:v.getUint16(i+1,false)};
      }
      i+=len-2;
    }
  }
  if(data.length>=30&&String.fromCharCode(...data.subarray(0,4))==='RIFF'&&
     String.fromCharCode(...data.subarray(8,12))==='WEBP'){
    const fourcc=String.fromCharCode(...data.subarray(12,16));
    if(fourcc==='VP8X'){
      return {width:1+data[24]+(data[25]<<8)+(data[26]<<16),
        height:1+data[27]+(data[28]<<8)+(data[29]<<16)};
    }
    if(fourcc==='VP8 '&&data.length>=30){
      return {width:v.getUint16(26,true)&0x3fff,height:v.getUint16(28,true)&0x3fff};
    }
    if(fourcc==='VP8L'&&data.length>=25){
      const x=data[21],y=data[22],z=data[23],w=data[24];
      return {width:1+(((y&0x3f)<<8)|x),height:1+(((w&0x0f)<<10)|(z<<2)|(y>>6))};
    }
  }
  throw Error('Không nhận dạng được kích thước ảnh QR. Vui lòng dùng PNG, JPG hoặc WEBP hợp lệ.');
}
export function guardImageDimensions(data,maxPixels=24_000_000){
  const {width,height}=readImageDimensions(data);
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||
      width>6500||height>6500||width*height>maxPixels)
    throw Error('Ảnh QR có kích thước quá lớn. Vui lòng cắt vùng QR trước khi nhập.');
  return {width,height};
}

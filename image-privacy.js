/* Remove private image metadata without changing pixels, orientation or animation. */
(() => {
  'use strict';
  const ascii=(bytes,start,length)=>String.fromCharCode(...bytes.subarray(start,start+length));
  const join=parts=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){out.set(p,i);i+=p.length;}return out;};
  function orientation(bytes){
    const start=ascii(bytes,0,6)==='Exif\0\0'?6:0;
    if(bytes.length<start+8)return 1;const view=new DataView(bytes.buffer,bytes.byteOffset+start,bytes.length-start),little=ascii(bytes,start,2)==='II';
    if(!little&&ascii(bytes,start,2)!=='MM')return 1;
    try{if(view.getUint16(2,little)!==42)return 1;const offset=view.getUint32(4,little),count=view.getUint16(offset,little);for(let i=0;i<Math.min(count,1024);i++){const p=offset+2+i*12;if(view.getUint16(p,little)===274&&view.getUint16(p+2,little)===3&&view.getUint32(p+4,little)===1){const value=view.getUint16(p+8,little);return value>=1&&value<=8?value:1;}}}catch{}return 1;
  }
  const minimalExif=value=>new Uint8Array([73,73,42,0,8,0,0,0,1,0,18,1,3,0,1,0,0,0,value,0,0,0,0,0,0,0]);
  function jpeg(bytes){
    const parts=[bytes.subarray(0,2)];let p=2;
    while(p<bytes.length){const start=p;if(bytes[p++]!==255)throw Error('Invalid JPEG');while(bytes[p]===255)p++;const marker=bytes[p++];if(marker===218||marker===217){parts.push(bytes.subarray(start));return join(parts);}if(marker===1||(marker>=208&&marker<=215)){parts.push(bytes.subarray(start,p));continue;}
      if(p+2>bytes.length)throw Error('Invalid JPEG');const size=(bytes[p]<<8)|bytes[p+1],end=p+size;if(size<2||end>bytes.length)throw Error('Invalid JPEG');
      if(marker===225){const value=orientation(bytes.subarray(p+2,end));if(value>1){const payload=join([new Uint8Array([69,120,105,102,0,0]),minimalExif(value)]);parts.push(join([new Uint8Array([255,225,0,payload.length+2]),payload]));}}
      else if(marker!==237&&marker!==254)parts.push(bytes.subarray(start,end));p=end;
    }throw Error('Invalid JPEG');
  }
  function crc32(bytes){let crc=-1;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return(crc^-1)>>>0;}
  function pngChunk(type,payload){const out=new Uint8Array(payload.length+12),view=new DataView(out.buffer);view.setUint32(0,payload.length);out.set([...type].map(c=>c.charCodeAt(0)),4);out.set(payload,8);view.setUint32(out.length-4,crc32(out.subarray(4,-4)));return out;}
  function png(bytes){
    const parts=[bytes.subarray(0,8)],view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);let p=8;
    while(p+12<=bytes.length){const size=view.getUint32(p),end=p+size+12,type=ascii(bytes,p+4,4);if(end>bytes.length)throw Error('Invalid PNG');
      if(type==='eXIf'){const value=orientation(bytes.subarray(p+8,end-4));if(value>1)parts.push(pngChunk(type,minimalExif(value)));}
      else if(!['tEXt','iTXt','zTXt'].includes(type))parts.push(bytes.subarray(p,end));p=end;if(type==='IEND')return join(parts);
    }throw Error('Invalid PNG');
  }
  function webp(bytes){
    const parts=[],view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);let p=12,hasExif=false,vp8x=null;
    while(p+8<=bytes.length){const size=view.getUint32(p+4,true),end=p+8+size+(size%2),type=ascii(bytes,p,4);if(end>bytes.length)throw Error('Invalid WebP');
      if(type==='EXIF'){const value=orientation(bytes.subarray(p+8,p+8+size));if(value>1){const payload=minimalExif(value),chunk=new Uint8Array(8+payload.length);chunk.set([69,88,73,70]);new DataView(chunk.buffer).setUint32(4,payload.length,true);chunk.set(payload,8);parts.push(chunk);hasExif=true;}}
      else if(type!=='XMP '){const chunk=bytes.slice(p,end);if(type==='VP8X')vp8x=chunk;parts.push(chunk);}p=end;
    }if(p!==bytes.length)throw Error('Invalid WebP');if(vp8x)vp8x[8]=(vp8x[8]&~12)|(hasExif?8:0);const body=join(parts),out=new Uint8Array(12+body.length);out.set(bytes.subarray(0,12));new DataView(out.buffer).setUint32(4,out.length-8,true);out.set(body,12);return out;
  }
  function gif(bytes){
    if(bytes.length<13)throw Error('Invalid GIF');let p=13+((bytes[10]&128)?3*(1<<((bytes[10]&7)+1)):0);const parts=[bytes.subarray(0,p)];
    const blocks=start=>{let end=start;while(end<bytes.length){const size=bytes[end++];if(!size)return end;end+=size;if(end>bytes.length)throw Error('Invalid GIF');}throw Error('Invalid GIF');};
    while(p<bytes.length){const start=p,kind=bytes[p++];if(kind===59){parts.push(bytes.subarray(start,p));return join(parts);}if(kind===33){const label=bytes[p++],remove=label===254||(label===255&&ascii(bytes,p+1,bytes[p]).startsWith('XMP Data'));p=blocks(p);if(!remove)parts.push(bytes.subarray(start,p));}
      else if(kind===44){if(start+10>bytes.length)throw Error('Invalid GIF');p=start+10+((bytes[start+9]&128)?3*(1<<((bytes[start+9]&7)+1)):0);p=blocks(p+1);parts.push(bytes.subarray(start,p));}else throw Error('Invalid GIF');
    }throw Error('Invalid GIF');
  }
  async function clean(file){
    const bytes=new Uint8Array(await file.arrayBuffer());let result,type;
    try{if(bytes[0]===255&&bytes[1]===216){result=jpeg(bytes);type='image/jpeg';}
      else if(bytes[0]===137&&ascii(bytes,1,3)==='PNG'){result=png(bytes);type='image/png';}
      else if(ascii(bytes,0,4)==='RIFF'&&ascii(bytes,8,4)==='WEBP'){result=webp(bytes);type='image/webp';}
      else if(['GIF87a','GIF89a'].includes(ascii(bytes,0,6))){result=gif(bytes);type='image/gif';}else throw Error('Unsupported image');
    }catch{throw Error('画像の情報を安全に整理できませんでした。別のPNG・JPEG・WebP・GIFで試してください。');}
    return new Blob([result],{type});
  }
  window.MorjiaImagePrivacy={clean};
})();

export const LIMIT_BYTES=30*1024*1024;
export const MAX_PIXELS=20_000_000;
export const MAX_SIDE=8192;
export const MIME={jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
const ascii=(a,o,n)=>String.fromCharCode(...a.subarray(o,o+n));
const starts=(a,v)=>v.every((x,i)=>a[i]===x);
const labels={e1:'EXIF or XMP (APP1)',e2:'APP2 (possible ICC profile)',ed:'IPTC/Photoshop (APP13)',fe:'JPEG comment'};
function ensure(ok,msg='Invalid or truncated image'){if(!ok)throw new Error(msg)}
export function inspect(bytes){
 const a=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(starts(a,[255,216]))return jpeg(a);
 if(starts(a,[137,80,78,71,13,10,26,10]))return png(a);
 if(ascii(a,0,4)==='RIFF'&&ascii(a,8,4)==='WEBP')return webp(a);
 throw new Error('Unsupported image bytes. Use a JPEG, PNG or WebP raster image; SVG and other formats are not accepted.');
}
function jpeg(a){
 const tags=[],checks=[]; let pos=2,width,height,complete=false;
 while(pos<a.length){ensure(a[pos]===255); while(a[pos]===255)pos++; const m=a[pos++]; if(m===217){complete=true;break} if(m===0||m===216||m===1||m>=208&&m<=215)continue;
 ensure(pos+2<=a.length);const n=(a[pos]<<8)|a[pos+1];ensure(n>=2&&pos+n<=a.length);const at=pos+2;const code=m.toString(16);
 if(labels[code])tags.push(labels[code]);else if(m>=224&&m<=239)checks.push('APP'+(m-224));
 if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m)){ensure(n>=8); height=(a[at+1]<<8)|a[at+2];width=(a[at+3]<<8)|a[at+4]}
 pos+=n;
 if(m===218){while(pos<a.length-1){if(a[pos]!==255){pos++;continue}const next=a[pos+1];if(next===0||next>=208&&next<=215){pos+=2;continue}if(next===255){pos++;continue}break}}
 }
 ensure(complete&&width&&height,'JPEG has no complete frame or end marker.');
 if(pos<a.length)tags.push('Trailing bytes after JPEG end');
 return {format:'jpeg',width,height,tags:[...new Set(tags)],other:[...new Set(checks)],animated:false,alpha:false};
}
function png(a){
 const dv=new DataView(a.buffer,a.byteOffset,a.byteLength);let pos=8,width,height,alpha=false,ended=false,animated=false;const tags=[],other=[];
 while(pos+12<=a.length){const n=dv.getUint32(pos),type=ascii(a,pos+4,4);ensure(n<=a.length-pos-12);if(type==='IHDR'){ensure(n===13);width=dv.getUint32(pos+8);height=dv.getUint32(pos+12);alpha=[4,6].includes(a[pos+17]);}if(type==='tRNS')alpha=true;
 if(['tEXt','zTXt','iTXt','eXIf','tIME','iCCP'].includes(type))tags.push(type);
 else if(!['IHDR','IDAT','IEND','PLTE','tRNS','acTL','fcTL','fdAT'].includes(type))other.push(type);
 if(type==='acTL')animated=true;
 pos+=12+n;if(type==='IEND'){ended=true;break}
 }
 ensure(ended&&width&&height,'PNG missing complete header/end chunk.');
 if(pos<a.length)tags.push('Trailing bytes after PNG end');
 return {format:'png',width,height,tags:[...new Set(tags)],other:[...new Set(other)],alpha,animated};
}
function webp(a){
 ensure(a.length>=20);const dv=new DataView(a.buffer,a.byteOffset,a.byteLength),end=dv.getUint32(4,true)+8;ensure(end>=20&&end<=a.length);
 let pos=12,width,height,alpha=false,animated=false;const tags=[],other=[];
 while(pos+8<=end){const type=ascii(a,pos,4),n=dv.getUint32(pos+4,true),at=pos+8;ensure(at+n<=end);
 if(type==='VP8X'){ensure(n>=10);alpha=!!(a[at]&16);animated=!!(a[at]&2);width=1+a[at+4]+a[at+5]*256+a[at+6]*65536;height=1+a[at+7]+a[at+8]*256+a[at+9]*65536;}
 if(type==='VP8 '&&!width){ensure(n>=10&&a[at+3]===157&&a[at+4]===1&&a[at+5]===42);width=(a[at+6]|a[at+7]<<8)&16383;height=(a[at+8]|a[at+9]<<8)&16383;}
 if(type==='VP8L'&&!width){ensure(n>=5&&a[at]===47);const v=dv.getUint32(at+1,true);width=(v&16383)+1;height=((v>>>14)&16383)+1;alpha=!!(v&(1<<28))}
 if(type==='ALPH')alpha=true;if(type==='ANIM'||type==='ANMF')animated=true;
 if(['EXIF','XMP ','ICCP'].includes(type))tags.push(type.trim());else if(!['VP8X','VP8 ','VP8L','ALPH','ANIM','ANMF'].includes(type))other.push(type);
 pos=at+n+(n%2)
 }
 ensure(pos===end&&width&&height,'WebP missing complete frame data.');
 if(end<a.length)tags.push('Trailing bytes after WebP RIFF');
 return {format:'webp',width,height,tags:[...new Set(tags)],other:[...new Set(other)],alpha,animated};
}
export function validate(info,size){
 ensure(Number.isSafeInteger(size)&&size>0&&size<=LIMIT_BYTES,'Choose an image between 1 byte and 30 MB.');
 ensure(info.width<=MAX_SIDE&&info.height<=MAX_SIDE&&info.width*info.height<=MAX_PIXELS,'Image is too large (20 MP or 8192 px per side maximum).');
 ensure(!info.animated,'Animated images are not accepted; use a still frame exported separately.');
 return info;
}
export function dimensions(w,h,maxSide){
 ensure(Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0);
 if(!maxSide||Math.max(w,h)<=maxSide)return {width:w,height:h};
 const k=maxSide/Math.max(w,h);
 return {width:Math.max(1,Math.round(w*k)),height:Math.max(1,Math.round(h*k))};
}
export const bytesLabel=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB';
export const outputName=(name,format)=> (name.replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9_-]/g,'-').slice(0,64)||'image')+'-clean.'+(format==='jpeg'?'jpg':format);

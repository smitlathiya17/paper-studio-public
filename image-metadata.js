(function(root){
'use strict';
const MIME={jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
const signature=[137,80,78,71,13,10,26,10];
const privateKeys=['EXIF','GPS location tag','XMP','IPTC','Photoshop metadata','Text / comments','Image timestamp','Content credentials','Other embedded data'];
const knownPNG=new Set(['IHDR','PLTE','IDAT','IEND','tRNS','cHRM','gAMA','iCCP','sBIT','sRGB','cICP','mDCV','cLLI','bKGD','hIST','pHYs','sPLT','acTL','fcTL','fdAT']);
const knownWebp=new Set(['VP8 ','VP8L','VP8X','ALPH','ANIM','ANMF','ICCP']);
const txt=(a,o,n)=>String.fromCharCode(...a.subarray(o,o+n));
const tidy=v=>v.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,160);
const starts=(a,o,s)=>txt(a,o,s.length)===s;
function inspect(value){
 const a=value instanceof Uint8Array?value:new Uint8Array(value), n=a.length;
 const d=new DataView(a.buffer,a.byteOffset,a.byteLength),tags=new Set(),details=new Map();
 let kind=null,animated=false,count=0;
 const note=(name,v)=>{if(v&&!details.has(name))details.set(name,v);};
 function exif(o,lim){
  tags.add('EXIF');
  if(lim-o>=6&&starts(a,o,'Exif\0\0'))o+=6;
  if(lim-o<8)return;
  const le=starts(a,o,'II');if(!le&&!starts(a,o,'MM'))return;
  function valid(p,len){return Number.isSafeInteger(p)&&p>=o&&p<=lim-len}
  const u16=p=>d.getUint16(p,le),u32=p=>d.getUint32(p,le);
  if(u16(o+2)!==42)return;
  function dir(start,secondary=false){
   const p=o+start;if(!valid(p,2)||start<8)return;
   const m=u16(p);if(m>512||!valid(p+2,12*m))return;
   for(let i=0;i<m;i++){
    const k=p+2+i*12,id=u16(k),type=u16(k+2),len=u32(k+4);
    if(!secondary&&id===0x8825&&type===4&&len===1&&u32(k+8)>0){tags.add('GPS location tag');continue;}
    if(!secondary&&id===0x8769&&type===4&&len===1){dir(u32(k+8),true);continue;}
    if(!secondary&&id===0x112&&type===3&&len===1){const v=u16(k+8);if(v>=1&&v<=8)note('EXIF orientation',String(v));continue;}
    const label=id===0x010f?'Camera make':id===0x0110?'Camera model':id===0x9003?'Capture date (EXIF)':id===0x0132?'Image date (EXIF)':'';
    if(label&&type===2&&len>0&&len<=512){
     const at=len<=4?k+8:o+u32(k+8);
     if(valid(at,len))note(label,tidy(txt(a,at,len).split('\0')[0]));
    }
   }
  }
  dir(u32(o+4));
 }
 function photos(start,end){
  let p=start;
  const magic='Photoshop 3.0\0';
  tags.add('Photoshop metadata');
  if(!starts(a,p,magic))return;p+=magic.length;
  for(let j=0;j<512&&p+7<=end&&starts(a,p,'8BIM');j++){
   const id=d.getUint16(p+4),nameLen=a[p+6];
   p+=6+((1+nameLen+1)&~1);
   if(p+4>end)return;
   const len=d.getUint32(p);p+=4;if(len>end-p)return;
   if(id===0x0404)tags.add('IPTC');
   p+=len+len%2;
  }
 }
 const need=(b)=>{if(!b)throw Error('This image has an incomplete or malformed container.');};
 if(n>=8&&signature.every((b,i)=>a[i]===b)){
  kind='png';let p=8,ended=false;
  while(p+12<=n){
   if(++count>20000)throw Error('Too many PNG chunks to check.');
   const len=d.getUint32(p),code=txt(a,p+4,4),at=p+8;
   need(len<=n-at-4);
   if(code==='eXIf')exif(at,at+len);
   else if(['tEXt','zTXt','iTXt'].includes(code)){
    const q=Math.min(80,len),key=txt(a,at,q).split('\0')[0].toLowerCase();
    tags.add(key.includes('xmp')?'XMP':key.includes('iptc')?'IPTC':'Text / comments');
   }else if(code==='tIME'){
    tags.add('Image timestamp');
    if(len===7){
     const y=d.getUint16(at),[m,day,h,mi,s]=a.subarray(at+2,at+7),num=n=>String(n).padStart(2,'0');
     if(y>0&&m>=1&&m<=12&&day>=1&&day<=31&&h<24&&mi<60&&s<=60)note('PNG image timestamp',y+'-'+num(m)+'-'+num(day)+' '+num(h)+':'+num(mi)+':'+num(s)+' UTC');
    }
   }
   else if(code==='caBX')tags.add('Content credentials');
   else if(!knownPNG.has(code))tags.add('Other embedded data');
   if(code==='iCCP')tags.add('Color profile');
   if(code==='acTL'||code==='fcTL'||code==='fdAT')animated=true;
   p=at+len+4; if(code==='IEND'){ended=true;break;}
  }
  need(ended);if(p<n)tags.add('Other embedded data');
 } else if(n>=12&&starts(a,0,'RIFF')&&starts(a,8,'WEBP')){
  kind='webp';const end=d.getUint32(4,true)+8;need(end<=n&&end>=12);let p=12;
  while(p+8<=end){
   if(++count>20000)throw Error('Too many WebP chunks to check.');
   const code=txt(a,p,4),len=d.getUint32(p+4,true),at=p+8;
   need(len+len%2<=end-at);
   if(code==='EXIF')exif(at,at+len);
   else if(code==='XMP ')tags.add('XMP');
   else if(code==='IPTC')tags.add('IPTC');
   else if(!knownWebp.has(code))tags.add('Other embedded data');
   if(code==='ICCP')tags.add('Color profile');
   if(code==='ANIM'||code==='ANMF'||code==='VP8X'&&len>0&&(a[at]&2))animated=true;
   p=at+len+len%2;
  }
  need(p===end);if(end<n)tags.add('Other embedded data');
 } else if(n>=4&&a[0]===255&&a[1]===216){
  kind='jpeg';let p=2,ended=false,entropy=false;
  while(p<n){
   if(entropy){
    p=a.indexOf(255,p);if(p<0)break;
   }else need(a[p]===255);
   while(p<n&&a[p]===255)p++;if(p>=n)break;
   const marker=a[p++];
   if(marker===217){ended=true;break;}
   if(entropy&&(marker===0||marker>=208&&marker<=215))continue;
   entropy=false;
   if(++count>20000)throw Error('Too many JPEG segments to check.');
   if(marker===1)continue;
   need(marker!==0&&p+2<=n);
   const len=d.getUint16(p),at=p+2,end=p+len;
   need(len>=2&&end<=n);
   if(marker===225&&len>=8&&starts(a,at,'Exif\0\0'))exif(at,end);
   else if(marker===225&&len>=31&&(starts(a,at,'http://ns.adobe.com/xap/1.0/\0')||starts(a,at,'http://ns.adobe.com/xmp/extension/\0')))tags.add('XMP');
   else if(marker===226&&len>=14&&starts(a,at,'ICC_PROFILE\0'))tags.add('Color profile');
   else if(marker===235){tags.add(/c2pa/i.test(txt(a,at,Math.min(200,len-2)))?'Content credentials':'Other embedded data');}
   else if(marker===237)photos(at,end);
   else if(marker===254)tags.add('Text / comments');
   else if(marker>=224&&marker<=239){
    const display=(marker===224&&len>=7&&starts(a,at,'JFIF\0')&&len===16)||(marker===238&&len===14&&starts(a,at,'Adobe'));
    if(!display)tags.add('Other embedded data');
   }
   p=end;entropy=marker===218;
  }
  need(ended);if(p<n)tags.add('Other embedded data');
 }
 if(!kind)throw Error('Metadata inspection supports JPG, PNG, and WebP files.');
 return {kind,mime:MIME[kind],tags:[...tags],details:[...details],animated,privateTags:privateKeys.filter(x=>tags.has(x))};
}
const api={inspect};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
root.PaperImageMetadata=api;
const field=$('metaIn'),drop=$('metaDrop'),format=$('metaFormat'),run=$('metaGo');
const put=(msg='',error=false)=>status('meta',msg,error);
const ext={jpeg:'jpg',png:'png',webp:'webp'};
let src=null,locked=false,resultURL=null;
function clearOut(){if(resultURL)URL.revokeObjectURL(resultURL);resultURL=null;$('metaOut').replaceChildren();}
function sync(){
 $('metaWork').hidden=!src;
 for(const el of [field,$('metaChoose'),$('metaDemo'),format])el.disabled=locked;
 run.disabled=locked||!src||!!src.info.animated;
}
function deadline(p,ms=18000){let key;return Promise.race([p,new Promise((_,bad)=>{key=setTimeout(()=>bad(Error('Image processing timed out. Try a smaller file.')),ms)})]).finally(()=>clearTimeout(key));}
function decode(url){return deadline(new Promise((ok,bad)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>bad(Error('Your browser could not decode this image.'));im.src=url;}));}
function showInfo(data){
 const list=$('metaList');list.replaceChildren();
 function row(label,value){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;list.append(dt,dd);}
 row('Image type',data.kind==='jpeg'?'JPG':data.kind==='webp'?'WebP':'PNG');
 row('Dimensions',src.img.naturalWidth+' × '+src.img.naturalHeight+' px');
 row('Tags detected',data.tags.length?data.tags.join(', '):'No common tags detected');
 for(const [label,value] of data.details)row(label,value);
 if(data.animated)row('Animation','Animated image. Removal is disabled so no frames are lost.');
}
async function load(items){
 if(locked||!items.length)return;
 if(items.length!==1){put('Choose one image at a time.',true);return;}
 locked=true;clearOut();sync();put('Inspecting image…');
 try{
  const file=items[0];if(file.size>50_000_000)throw Error('Choose an image under 50 MB.');
  const data=inspect(await file.arrayBuffer());
  const url=URL.createObjectURL(new Blob([file],{type:data.mime}));let img;
  try{img=await decode(url);}catch(e){URL.revokeObjectURL(url);throw e;}
  if(src)URL.revokeObjectURL(src.url);
  src={img,info:data,url,name:file.name};
  $('metaPreview').src=url;$('metaName').textContent=file.name;format.value=data.kind;
  showInfo(data);put();
 }catch(e){if(src)URL.revokeObjectURL(src.url);src=null;$('metaPreview').removeAttribute('src');$('metaName').textContent='';put(e.message||'Couldn’t inspect this image.',true);}
 finally{locked=false;sync();}
}
function canvasBlob(c,mime){return deadline(new Promise((ok,bad)=>c.toBlob(b=>b&&b.type===mime?ok(b):bad(Error('This browser cannot write that format. Try PNG instead.')),mime,.94)));}
async function exportClean(){
 if(locked||!src||src.info.animated)return;
 const k=format.value,mime=MIME[k];if(!mime)return;
 locked=true;sync();clearOut();put('Creating and checking the clean copy…');
 const c=document.createElement('canvas');
 try{
  const {w,h}=PaperPhotoEngine.dimensions(src.img.naturalWidth,src.img.naturalHeight);
  c.width=w;c.height=h;
  const ctx=c.getContext('2d',{alpha:k!=='jpeg'});if(!ctx)throw Error('Couldn’t allocate image memory.');
  if(k==='jpeg'){ctx.fillStyle='white';ctx.fillRect(0,0,w,h);}
  ctx.drawImage(src.img,0,0,w,h);
  const b=await canvasBlob(c,mime),check=inspect(await b.arrayBuffer());
  if(check.kind!==k||check.privateTags.length)throw Error('Could not verify that the copy is clear of common private tags. Nothing was exported.');
  resultURL=URL.createObjectURL(b);
  const a=document.createElement('a');a.href=resultURL;a.download=base(src.name.replace(/\.[a-z0-9]+$/i,'')).slice(0,120)+'-clean.'+ext[k];a.textContent='Download '+a.download;
  $('metaOut').append(a);
  put('Copy verified: no common private metadata tags detected. Pixels are re-encoded; the original is unchanged.');
 }catch(e){put(e.message||'Couldn’t create a clean copy.',true);}
 finally{c.width=c.height=1;locked=false;sync();}
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i;});
function makeChunk(type,bytes){
 const out=new Uint8Array(bytes.length+12),v=new DataView(out.buffer);
 v.setUint32(0,bytes.length);out.set(new TextEncoder().encode(type),4);out.set(bytes,8);
 let sum=0xffffffff;for(let j=4;j<out.length-4;j++)sum=crcTable[(sum^out[j])&255]^(sum>>>8);
 v.setUint32(out.length-4,(sum^0xffffffff)>>>0);return out;
}
async function demo(){
 if(locked)return;const c=document.createElement('canvas');c.width=640;c.height=400;
 const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,640,400);g.addColorStop(0,'#e0e9bd');g.addColorStop(1,'#339375');
 ctx.fillStyle=g;ctx.fillRect(0,0,640,400);ctx.fillStyle='#16372b';ctx.font='bold 42px sans-serif';ctx.fillText('Metadata example',48,168);
 ctx.font='20px sans-serif';ctx.fillText('Synthetic image and sample tags',50,211);
 try{
  const original=new Uint8Array(await (await canvasBlob(c,'image/png')).arrayBuffer()),t=new Uint8Array(76),v=new DataView(t.buffer);
  t.set([73,73,42,0,8,0,0,0]);v.setUint16(8,3,true);
  for(const [i,id,ty,num,value] of [[0,0x010f,2,8,50],[1,0x0110,2,8,58],[2,0x8825,4,1,66]]){
   const p=10+i*12;v.setUint16(p,id,true);v.setUint16(p+2,ty,true);v.setUint32(p+4,num,true);v.setUint32(p+8,value,true);
  }
  t.set(new TextEncoder().encode('Example\0Camera1\0'),50);
  // An empty sample GPS directory: indicates the pointer without any real location.
  const tags=[makeChunk('tEXt',new TextEncoder().encode('Comment\0Synthetic test comment')),makeChunk('eXIf',t),makeChunk('tIME',Uint8Array.of(7,232,1,1,12,0,0))];
  const part=[original.subarray(0,33),...tags,original.subarray(33)];
  await load([new File(part,'metadata-example.png',{type:'image/png'})]);
 }catch(e){put(e.message,true);}
 finally{c.width=c.height=1;}
}
$('metaChoose').onclick=()=>field.click();
field.onchange=()=>{const items=Array.from(field.files);field.value='';void load(items);};
drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active');}};
drop.ondragleave=()=>drop.classList.remove('active');
drop.ondrop=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.remove('active');void load(Array.from(e.dataTransfer.files));}};
$('metaDemo').onclick=demo;format.onchange=()=>{clearOut();put();};run.onclick=exportClean;
sync();
})(globalThis);

'use strict';

// Decode WebP with a neutral orientation tag, then apply the original transform
// ourselves. This avoids both ignored tags and double rotation across browsers.
const PaperWebPOrientation=(()=>{
 function find(a){
  const tag=(p,s)=>[...s].every((c,i)=>a[p+i]===c.charCodeAt(0));
  if(a.length<12||!tag(0,'RIFF')||!tag(8,'WEBP'))return null;
  const d=new DataView(a.buffer,a.byteOffset,a.byteLength),end=d.getUint32(4,true)+8;
  if(end>a.length)return null;
  for(let p=12;p+8<=end;){
   const o=p+8,len=d.getUint32(p+4,true),lim=o+len;
   if(lim+len%2>end)return null;
   if(tag(p,'EXIF')){
    const t=len>=6&&tag(o,'Exif\0\0')?o+6:o;
    if(t+8>lim)return null;
    const le=tag(t,'II');
    if((!le&&!tag(t,'MM'))||d.getUint16(t+2,le)!==42)return null;
    const offset=d.getUint32(t+4,le),dir=t+offset;
    if(offset<8||dir+2>lim)return null;
    const n=d.getUint16(dir,le);
    if(dir+2+12*n>lim)return null;
    for(let k=dir+2;k<dir+2+12*n;k+=12){
     if(d.getUint16(k,le)!==0x0112||d.getUint16(k+2,le)!==3||d.getUint32(k+4,le)!==1)continue;
     const value=d.getUint16(k+8,le);
     return value>=2&&value<=8?{at:k+8,le,value}:null;
    }
    return null;
   }
   p=lim+len%2;
  }
  return null;
 }
 const matrix=(o,w,h)=>({
  2:[-1,0,0,1,w,0],3:[-1,0,0,-1,w,h],4:[1,0,0,-1,0,h],
  5:[0,1,1,0,0,0],6:[0,1,-1,0,w,0],7:[0,-1,-1,0,w,h],8:[0,-1,1,0,0,h]
 })[o]??[1,0,0,1,0,0];
 async function prepare(file){
  if(!/\.webp$/i.test(file.name)&&file.type!=='image/webp')return {blob:file,orientation:1};
  const hit=find(new Uint8Array(await file.arrayBuffer()));
  if(!hit)return {blob:file,orientation:1};
  const {at,le,value}=hit;
  return {orientation:value,blob:new Blob([file.slice(0,at),new Uint8Array(le?[1,0]:[0,1]),file.slice(at+2)],{type:'image/webp'})};
 }
 return {find,matrix,prepare};
})();
if(typeof module==='object'&&module.exports)module.exports=PaperWebPOrientation;
else {
const PaperImagesToPDF=(()=>{
 const list=$('ipdfList'),input=$('ipdfIn'),drop=$('ipdfDrop'),settings=['ipdfSize','ipdfOrientation','ipdfMargin','ipdfName'];
 const maxFiles=40,maxInput=120_000_000,maxEmbedded=140_000_000;
 let entries=[],ordering=null,locked=false,code=0;
 const size=($('ipdfSize'));
 function state(){
  $('ipdfWork').hidden=!entries.length;
  $('ipdfOrientation').disabled=locked||size.value==='image';
  $('ipdfOrientationBox').hidden=size.value==='image';$('ipdfMarginBox').hidden=size.value==='image';
  for(const id of ['addIpdf','ipdfDemo','ipdfSize','ipdfMargin','ipdfName','ipdfClear'])$(id).disabled=locked;
  $('ipdfGo').disabled=locked||!entries.length;
  for(const b of list.querySelectorAll('button'))b.disabled=locked||b.dataset.edge==='1';
 }
 function clearThumb(e){URL.revokeObjectURL(e.thumb)}
 function refresh(focus,action){
  list.replaceChildren();
  entries.forEach((e,i)=>{
   const tile=document.createElement('li');tile.className='tile ipdfTile';tile.draggable=!locked;
   const tag=document.createElement('strong');tag.textContent='Page '+(i+1);
   const image=document.createElement('img');image.src=e.thumb;image.alt='';image.draggable=false;
   const label=document.createElement('span');label.className='ipdfLabel';label.textContent=e.file.name;label.title=e.file.name;
   const meta=document.createElement('span');meta.className='helper';meta.textContent=e.w+' × '+e.h+' px';
   const buttons=document.createElement('div');buttons.className='orgactions';
   for(const [key,name,edge,fn] of [
    ['up','Move up',i===0,()=>move(e,i-1,'up')],
    ['down','Move down',i===entries.length-1,()=>move(e,i+1,'down')],
    ['remove','Remove',false,()=>{if(locked)return;entries.splice(i,1);clearThumb(e);clear('ipdf');refresh(entries[Math.min(i,entries.length-1)]?.id,'remove');if(!entries.length)$('addIpdf').focus();status('ipdf',e.file.name+' removed.');}]
   ]){
    const b=document.createElement('button');b.textContent=name;b.dataset.entry=e.id;b.dataset.action=key;b.dataset.edge=edge?'1':'0';b.setAttribute('aria-label',name+' page '+(i+1)+': '+e.file.name);b.onclick=fn;buttons.append(b);
   }
   tile.append(tag,image,label,meta,buttons);list.append(tile);
   tile.ondragstart=event=>{
    if(locked||event.target.closest('button')){event.preventDefault();return;}ordering=e;
    event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',String(e.id));
   };
   tile.ondragover=event=>{if(ordering&&ordering!==e){event.preventDefault();event.dataTransfer.dropEffect='move';tile.classList.add('mark')}};
   tile.ondragleave=event=>{if(!tile.contains(event.relatedTarget))tile.classList.remove('mark')};
   tile.ondrop=event=>{if(ordering&&ordering!==e){event.preventDefault();const moved=ordering;ordering=null;move(moved,entries.indexOf(e));}};
   tile.ondragend=()=>{ordering=null;for(const x of list.children)x.classList.remove('mark')};
  });
  $('ipdfCount').textContent=entries.length?pages(entries.length)+' · one image per page':'';
  state();if(focus){const t=list.querySelector('[data-entry="'+focus+'"][data-action="'+action+'"]:not(:disabled)')??list.querySelector('[data-entry="'+focus+'"]:not(:disabled)');t?.focus();}
 }
 function move(entry,pos,action){
  if(locked||pos<0||pos>=entries.length)return;
  const i=entries.indexOf(entry);if(i<0||i===pos)return;
  entries.splice(i,1);entries.splice(pos,0,entry);clear('ipdf');refresh(entry.id,action??'remove');
  status('ipdf',entry.file.name+' moved to page '+(pos+1)+'.');
 }
 function timer(p,ms=15000){let t;return Promise.race([p,new Promise((_,reject)=>{t=setTimeout(()=>reject(Error('Image processing timed out.')),ms)})]).finally(()=>clearTimeout(t))}
 const raster=/\.(?:jpe?g|png|webp|gif|avif|bmp|hei[cf])$/i;
 function decode(file,fn,source=file){
  const heic=/\.hei[cf]$/i.test(file.name)||/^image\/hei[cf]/i.test(file.type);
  if(!raster.test(file.name)&&!/^image\/(?:jpeg|png|webp|gif|avif|bmp|hei[cf])$/i.test(file.type))return Promise.reject(Error('Choose a supported image.'));
  const blob=heic&&!file.type?new Blob([source],{type:/\.heif$/i.test(file.name)?'image/heif':'image/heic'}):source;
  const url=URL.createObjectURL(blob),image=new Image();
  return timer(new Promise((ok,no)=>{image.onload=()=>ok(image);image.onerror=()=>no(Error(heic?'This browser can’t open this HEIC.':'This image could not be opened.'));image.src=url;}))
   .then(async im=>{if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>80_000_000)throw Error('Image must be under 80 megapixels.');return fn(im);})
   .finally(()=>URL.revokeObjectURL(url));
 }
 async function asBitmap(im,w,h,type,orientation=1){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  try{
   const g=c.getContext('2d',{alpha:type==='image/png'});if(!g)throw Error('Cannot allocate the image canvas.');
   if(type==='image/jpeg'){g.fillStyle='#fff';g.fillRect(0,0,w,h);}
   g.imageSmoothingQuality='high';
   g.setTransform(...PaperWebPOrientation.matrix(orientation,w,h));
   g.drawImage(im,0,0,orientation>=5?h:w,orientation>=5?w:h);
   const b=await timer(new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('Encoding failed. Try a smaller image.')),type,.93)));
   if(b.type!==type)throw Error('Browser could not encode this file.');
   return b;
  }finally{c.width=c.height=1;}
 }
 async function load(batch,replace=false){
  if(locked||!batch.length)return;locked=true;refresh();clear('ipdf');let issues=[];
  if(replace){entries.forEach(clearThumb);entries=[];}
  let bytes=entries.reduce((n,e)=>n+e.file.size,0),checked=0;
  try{
   for(const file of batch){
    if(entries.length>=maxFiles||++checked>maxFiles){issues.push('Only the first '+maxFiles+' images per batch were processed.');break;}
    if(bytes+file.size>maxInput){issues.push(file.name+' is over the remaining 120 MB batch limit.');continue;}
    status('ipdf','Reading image '+checked+' of '+batch.length+'…');
    try{
     const prepared=await PaperWebPOrientation.prepare(file),o=prepared.orientation;
     const e=await decode(file,async im=>{
      const w=o>=5?im.naturalHeight:im.naturalWidth,h=o>=5?im.naturalWidth:im.naturalHeight,s=Math.min(1,300/Math.max(w,h));
      const thumb=await asBitmap(im,Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)),'image/png',o);
      return{id:++code,file,prepared,thumb:URL.createObjectURL(thumb),w,h};
     },prepared.blob);entries.push(e);bytes+=file.size;
    }catch(e){issues.push(file.name+': '+e.message);}
   }
   status('ipdf',issues.length?issues.slice(0,5).join('\n')+(issues.length>5?'\n'+(issues.length-5)+' more file issues.':''):'',!!issues.length);
  }finally{locked=false;refresh()}
 }
 function pageSize(e){
  if(size.value==='image'){const s=Math.min(.75,14400/Math.max(e.w,e.h));return [Math.max(1,e.w*s),Math.max(1,e.h*s)];}
  const [w,h]=size.value==='a4'?[595.28,841.89]:[612,792],o=$('ipdfOrientation').value;
  return o==='landscape'||o==='auto'&&e.w>e.h?[h,w]:[w,h];
 }
 $('ipdfGo').onclick=async()=>{
  if(locked||!entries.length)return;
  locked=true;refresh();clear('ipdf');const doc=await PDFLib.PDFDocument.create();let bytes=0,reduced=0;
  try{
   for(const [i,e] of entries.entries()){
    status('ipdf','Creating PDF page '+(i+1)+' of '+entries.length+'…');
    const f=e.file,dim=PaperPhotoEngine.fit(e.w,e.h);if(dim.w!==e.w||dim.h!==e.h)reduced++;
    const jpg=/\.(?:jpe?g|hei[cf])$/i.test(f.name)||/^image\/(?:jpeg|hei[cf])$/i.test(f.type);
    const blob=await decode(f,im=>asBitmap(im,dim.w,dim.h,jpg?'image/jpeg':'image/png',e.prepared.orientation),e.prepared.blob);
    bytes+=blob.size;if(bytes>maxEmbedded)throw Error('These pages exceed the export size limit. Remove a few images or resize them first.');
    const image=await (jpg?doc.embedJpg:doc.embedPng).call(doc,await blob.arrayBuffer());
    const [w,h]=pageSize(e),page=doc.addPage([w,h]),m=size.value==='image'?0:Number($('ipdfMargin').value);
    // Fit, never crop; page dimensions switch for each source in Auto.
    const factor=Math.min((w-2*m)/e.w,(h-2*m)/e.h),vw=e.w*factor,vh=e.h*factor;
    page.drawImage(image,{x:(w-vw)/2,y:(h-vh)/2,width:vw,height:vh});
   }
   const out=await doc.save();if(out.length>maxEmbedded)throw Error('This PDF exceeds the export size limit. Remove or resize images first.');
   link('ipdf',out,base($('ipdfName').value).slice(0,125)+'.pdf');
   status('ipdf','Ready. '+pages(entries.length)+' in the preview order.'+(reduced?' '+reduced+' large '+(reduced===1?'image was':'images were')+' scaled down to fit export limits.':''));
  }catch(e){status('ipdf',e.message||'Couldn’t create the PDF.',true)}
  finally{locked=false;refresh()}
 };
 $('ipdfClear').onclick=()=>{if(locked)return;entries.forEach(clearThumb);entries=[];clear('ipdf');refresh();status('ipdf');$('addIpdf').focus();};
 for(const id of settings)$(id).onchange=()=>{clear('ipdf');status('ipdf');state();};
 $('addIpdf').onclick=()=>input.click();input.onchange=()=>{const f=Array.from(input.files);input.value='';void load(f)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');drop.ondrop=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.remove('active');void load(Array.from(e.dataTransfer.files));}};
 $('ipdfDemo').onclick=async()=>{
  if(locked)return;const c=document.createElement('canvas'),batch=[];
  try{
   for(const [w,h,label,fill] of [[500,320,'A','#17614b'],[320,440,'B','#5f4487'],[380,380,'C','#b55229']]){
    c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle=fill;g.fillRect(0,0,w,h);g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';g.font='bold 100px system-ui';g.fillText(label,w/2,h/2);
    const b=await asBitmap(c,w,h,label==='B'?'image/jpeg':'image/png');batch.push(new File([b],'example-'+label.toLowerCase()+(label==='B'?'.jpg':'.png'),{type:b.type}));
   }
   await load(batch,true);
  }catch(e){status('ipdf',e.message,true);}
 };
 state();
})();
}

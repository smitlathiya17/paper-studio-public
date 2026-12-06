'use strict';
const PaperCompress=(()=>{
 let file=null,locked=false;
 const prefs={high:[160,.86],balanced:[125,.74],small:[90,.54]};
 const field=$('compressIn'),drop=$('compressDrop');
 const format=b=>b<1e6?new Intl.NumberFormat(undefined,{maximumFractionDigits:1}).format(b/1e3)+' KB':new Intl.NumberFormat(undefined,{maximumFractionDigits:2,minimumFractionDigits:2}).format(b/1e6)+' MB';
 function controlsCompress(){$('compressGo').disabled=locked||!file;for(const id of ['addCompress','compressMode','compressQuality','compressTarget'])$(id).disabled=locked;}
 function clearResult(){clear('compress');$('compressCompare').hidden=true;status('compress')}
 function modeChange(){const flat=$('compressMode').value==='image';$('imageOptions').hidden=!flat;$('keepNote').hidden=flat;clearResult();}
 async function load(items){
  if(locked||!items.length)return;
  if(items.length!==1){status('compress','Choose one PDF.',true);return}
  locked=true;file=null;controlsCompress();clearResult();$('compressInfo').textContent='';status('compress','Reading PDF…');
  try{const f=items[0],bytes=new Uint8Array(await f.arrayBuffer()),doc=await E.load(bytes);if(!doc.getPageCount())throw Error('empty');
   file={name:f.name,bytes,n:doc.getPageCount()};$('compressInfo').textContent=f.name+' · '+pages(file.n)+' · '+format(bytes.length);status('compress');
  }catch(e){status('compress',/encrypted/i.test(String(e))?'Password-protected PDFs aren’t supported.':'Couldn’t read this PDF.',true)}
  finally{locked=false;controlsCompress()}
 }
 function candidates(preset,target){const d=[prefs[preset]];if(target){const floors=[[110,.67],[90,.54],[72,.42],[54,.30]];for(const a of floors)if(a[0]<d.at(-1)[0]&&a[1]<d.at(-1)[1])d.push(a)}return d}
 // Rewrite only ordinary opaque image streams. All page text and links remain PDF objects.
 async function imageJpeg(stream,w,h,filter,color,cap,q){
  const bytes=stream.getContents(),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
  let bitmap,temp;
  const scale=Math.min(1,cap/Math.max(w,h));canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  try{
   if(filter==='/DCTDecode'){
    bitmap=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));
    if(bitmap.width!==w||bitmap.height!==h)return null;
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   }else{
    if(typeof DecompressionStream!=='function')return null;
    const channels=color==='/DeviceRGB'?3:1, expected=w*h*channels;
    const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    const raw=new Uint8Array(expected);let offset=0;
    try{for(;;){const next=await reader.read();if(next.done)break;if(offset+next.value.length>expected){await reader.cancel();return null}raw.set(next.value,offset);offset+=next.value.length}}finally{reader.releaseLock()}
    if(offset!==expected)return null;
    temp=document.createElement('canvas');temp.width=w;temp.height=h;
    const cx=temp.getContext('2d',{alpha:false}), pixels=cx.createImageData(w,h);
    for(let i=0,j=0;i<w*h;i++,j+=channels){const k=i*4;pixels.data[k]=raw[j];pixels.data[k+1]=raw[j+(channels===3?1:0)];pixels.data[k+2]=raw[j+(channels===3?2:0)];pixels.data[k+3]=255}
    cx.putImageData(pixels,0,0);ctx.drawImage(temp,0,0,canvas.width,canvas.height);
   }
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',q));
   if(!blob||blob.size>=bytes.length)return null;
   return {bytes:new Uint8Array(await blob.arrayBuffer()),width:canvas.width,height:canvas.height};
  }finally{bitmap?.close();canvas.width=canvas.height=1;if(temp)temp.width=temp.height=1}
 }
 async function optimizeEmbedded(doc,cap,q,onImage){
  const {PDFRawStream,PDFName,PDFNumber}=PDFLib,N=key=>PDFName.of(key);
  const source=doc.context.enumerateIndirectObjects().filter(([,obj])=>obj instanceof PDFRawStream&&String(obj.dict.get(N('Subtype')))==='/Image');
  // A mask may be a separate indirect image with no mask keys of its own.
  // Collect protected references before mutating any image stream.
  const maskRefs=new Set(),maskStreams=new Set();
  for(const [,image] of source)for(const key of ['SMask','Mask']){
   const value=image.dict.get(N(key));
   if(value instanceof PDFLib.PDFRef){maskRefs.add(String(value));const obj=doc.context.lookup(value);if(obj instanceof PDFRawStream)maskStreams.add(obj);}
   else if(value instanceof PDFRawStream)maskStreams.add(value);
  }
  let edited=0;
  for(const [i,[ref,obj]] of source.entries()){
   if(maskRefs.has(String(ref))||maskStreams.has(obj))continue;
   const d=obj.dict,f=String(d.get(N('Filter'))),cs=String(d.get(N('ColorSpace')));
   if(!['/DCTDecode','/FlateDecode'].includes(f)||!['/DeviceRGB','/DeviceGray'].includes(cs)||String(d.get(N('BitsPerComponent')))!=='8')continue;
   if(['Decode','DecodeParms','SMask','Mask','ImageMask','Alternates','OC','Intent','Metadata','SMaskInData','Matte','F','FFilter','FDecodeParms'].some(k=>d.has(N(k))))continue;
   const w=Number(String(d.get(N('Width')))),h=Number(String(d.get(N('Height'))));
   if(!Number.isInteger(w)||!Number.isInteger(h)||w<16||h<16||w*h>12e6||obj.getContents().length<20000)continue;
   onImage(i+1,source.length);
   try{
    const changed=await imageJpeg(obj,w,h,f,cs,cap,q);if(!changed)continue;
    const copy=d.clone();copy.set(N('Filter'),N('DCTDecode'));copy.set(N('ColorSpace'),N('DeviceRGB'));
    copy.set(N('Width'),PDFNumber.of(changed.width));copy.set(N('Height'),PDFNumber.of(changed.height));
    copy.set(N('Length'),PDFNumber.of(changed.bytes.length));doc.context.assign(ref,PDFRawStream.of(copy,changed.bytes));edited++;
   }catch(e){/* Unsupported encodings are left byte-for-byte unchanged. */}
  }
  return edited;
 }
 async function flatten(pdf,dpi,q,onPage){
  const out=await PDFLib.PDFDocument.create(),canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{alpha:false});
  try{
   for(let i=1;i<=pdf.numPages;i++){
    onPage(i,pdf.numPages);const pag=await pdf.getPage(i),baseSize=pag.getViewport({scale:1});
    const s=Math.min(dpi/72,4096/baseSize.width,4096/baseSize.height,Math.sqrt(10e6/(baseSize.width*baseSize.height)));
    const v=pag.getViewport({scale:s});
    canvas.width=Math.max(1,Math.ceil(v.width));canvas.height=Math.max(1,Math.ceil(v.height));
    await pag.render({canvasContext:ctx,viewport:v,background:'#ffffff',annotationMode:1}).promise;
    const jpg=await new Promise((resolve,reject)=>canvas.toBlob(x=>x?resolve(x):reject(Error('Image encoding failed')),'image/jpeg',q));
    const img=await out.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
    out.addPage([baseSize.width,baseSize.height]).drawImage(img,{x:0,y:0,width:baseSize.width,height:baseSize.height});pag.cleanup();
   }
   return out.save();
  }finally{canvas.width=canvas.height=1}
 }
 $('compressGo').onclick=async()=>{
  if(!file||locked)return;clearResult();
  const raw=$('compressTarget').value;let target=raw?Math.floor(Number(raw)*1e6):null;
  if((raw&&(!Number.isFinite(target)||target<10000))||$('compressTarget').validity.badInput){status('compress','Enter a target of at least 0.01 MB.',true);return}
  locked=true;controlsCompress();status('compress','Compressing PDF…');
  const f=file,original=f.bytes.length,flat=$('compressMode').value==='image';let best=f.bytes,winner=null;
  try{
   if(!target||original>target){
    if(flat){
     const pdf=await PaperPreview.getDoc(f);
     for(const [dpi,q] of candidates($('compressQuality').value,target)){
      const result=await flatten(pdf,dpi,q,(i,n)=>status('compress','Rendering page '+i+' of '+n+' at '+dpi+' dpi…'));
      if(result.length<best.length){best=result;winner=dpi+' dpi'}
      if(target&&best.length<=target)break;
     }
    }else{
     for(const [dpi,q] of candidates($('compressQuality').value,target)){
      const doc=await E.load(f.bytes);
      const n=await optimizeEmbedded(doc,Math.round(2200*dpi/125),q,(i,total)=>status('compress','Optimizing image '+i+' of '+total+'…'));
      const result=await doc.save({useObjectStreams:true,updateFieldAppearances:false});
      if(result.length<best.length){best=result;winner=n?'Selectable text retained; '+n+' embedded image'+(n===1?'':'s')+' compressed.':'PDF structure repacked without changing page quality.'}
      if(target&&best.length<=target)break;
     }
    }
   }
   const saved=100*(1-best.length/original);
   $('compressBefore').textContent=format(original);$('compressAfter').textContent=format(best.length);$('compressSaving').textContent=saved>0?saved.toFixed(1)+'%':'0%';$('compressCompare').hidden=false;
   let msg=target&&original<=target?'Original already meets the target. No quality change.':best===f.bytes?'No smaller copy found. The original is available below.':'Ready. '+(flat?'Flattened at '+winner+'.':winner);
   if(target&&original>target)msg+=' '+(best.length<=target?'Target met.':'Target not reached. Showing the best available result.');
   link('compress',best,best===f.bytes?f.name:base(f.name)+'-compressed.pdf');status('compress',msg);
  }catch(e){status('compress','Couldn’t compress this PDF with the selected method. Try keeping text, or a smaller document.',true)}
  finally{locked=false;controlsCompress()}
 };
 $('compressMode').onchange=modeChange;$('compressQuality').onchange=clearResult;$('compressTarget').oninput=clearResult;
 $('addCompress').onclick=()=>field.click();field.onchange=()=>{const x=Array.from(field.files);field.value='';void load(x)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');void load(Array.from(e.dataTransfer.files))};
 async function demo(){
  if(locked)return;const c=document.createElement('canvas');c.width=1400;c.height=1540;let x=c.getContext('2d');const grad=x.createLinearGradient(0,0,1400,1540);grad.addColorStop(0,'#e1ecde');grad.addColorStop(1,'#92b8ad');x.fillStyle=grad;x.fillRect(0,0,1400,1540);
  for(let i=0;i<6000;i++){x.fillStyle='hsla('+String((i*47)%360)+', 68%, 40%, 0.12)';x.fillRect((i*37)%1400,(i*113)%1540,10+i%38,10+i%33)}
  x.fillStyle='#123d2d';x.font='bold 86px sans-serif';x.fillText('Paper Studio',120,290);x.font='38px sans-serif';x.fillText('Sample scan for compression',120,392);
  const doc=await PDFLib.PDFDocument.create(),img=await doc.embedJpg(c.toDataURL('image/jpeg',.99));const page=doc.addPage([610,705]);page.drawImage(img,{x:0,y:0,width:610,height:671});page.drawText('Selectable sample heading',{x:38,y:680,size:13});
  // Add a smooth transparent sample so the built-in test exercises mask preservation.
  c.width=600;c.height=580;x=c.getContext('2d');const translucent=x.createImageData(600,580);let seed=5412;
  for(let row=0;row<580;row++)for(let col=0;col<600;col++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;const i=(row*600+col)*4;translucent.data.set([245,94,70,Math.max(0,Math.min(255,Math.round(col*255/599)+(seed%19)-9))],i);}
  x.putImageData(translucent,0,0);page.drawRectangle({x:320,y:440,width:230,height:95,color:PDFLib.rgb(.11,.31,.65)});
  page.drawImage(await doc.embedPng(c.toDataURL('image/png')),{x:320,y:440,width:230,height:95});
  await load([new File([await doc.save()],'sample-document.pdf',{type:'application/pdf'})]);$('compressMode').value='keep';modeChange();
 }
 controlsCompress();return {demo};
})();

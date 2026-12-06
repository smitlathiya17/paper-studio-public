'use strict';
const PaperPhoto=(()=>{
 const eng=PaperPhotoEngine,field=$('photoIn'),drop=$('photoDrop'),fmt=$('photoFormat'),wEl=$('photoWidth'),hEl=$('photoHeight'),qEl=$('photoQuality');
 const outTypes={'image/jpeg':{label:'JPG',extension:'jpg'},'image/png':{label:'PNG',extension:'png'},'image/webp':{label:'WebP',extension:'webp'}};
 let source=null,output=null,locked=false;
 function fmtSize(n){return n<1000?n+' B':n<1e6?(n/1000).toFixed(n<10000?1:0)+' KB':(n/1e6).toFixed(2)+' MB'}
 function sizeLabel(w,h){return w.toLocaleString()+' × '+h.toLocaleString()+' px'}
 const label=(t,n)=>outTypes[t]?.label??(t==='image/heic'||t==='image/heif'||/\.hei[cf]$/i.test(n)?'HEIC/HEIF':'Image');
 function state(){
  $('photoWork').hidden=!source;
  for(const k of ['addPhoto','photoWidth','photoHeight','photoRatio','photoReset','photoFormat','photoQuality','photoTarget','photoShrink','photoName','photoDemo'])$(k).disabled=locked;
  $('photoGo').disabled=locked||!source;
  $('photoQualityBox').hidden=fmt.value==='image/png';$('photoMatte').hidden=fmt.value!=='image/jpeg';
  $('photoShrinkBox').hidden=!$('photoTarget').value;
  $('photoQualityValue').textContent=qEl.value+'%';
 }
 function discardOutput(){
  if(output)URL.revokeObjectURL(output.url);output=null;
  $('photoDownload').replaceChildren();$('photoAfter').removeAttribute('src');$('photoAfter').hidden=true;
  $('photoAfterEmpty').hidden=false;$('photoResultStats').textContent='No export yet.';
 }
 function changed(){discardOutput();status('photo');state()}
 function writeName(){
  if(!source)return;const suffix=outTypes[fmt.value]?.extension??'jpg';
  $('photoName').value=base(source.name.replace(/\.[a-z0-9]+$/i,'')).slice(0,110)+'-edited.'+suffix;
 }
 function resetDims(){if(!source)return;const d=eng.fit(source.w,source.h);wEl.value=d.w;hEl.value=d.h;changed()}
 function changeDimensions(axis){
  if(source&&$('photoRatio').checked){const element=axis==='w'?wEl:hEl,other=axis==='w'?hEl:wEl,v=Number(element.value),r=axis==='w'?source.h/source.w:source.w/source.h;
   if(element.value&&Number.isFinite(v)&&v>0)other.value=Math.max(1,Math.round(v*r));}
  changed();
 }
 function timer(p,ms=15000){let t;return Promise.race([p,new Promise((_,rej)=>{t=setTimeout(()=>rej(Error('Image processing timed out. Try a smaller file.')),ms)})]).finally(()=>clearTimeout(t))}
 function decode(url){const img=new Image();img.decoding='async';return timer(new Promise((ok,no)=>{img.onload=()=>ok(img);img.onerror=no;img.src=url}));}
 async function load(files){
  if(locked||!files.length)return;if(files.length!==1){status('photo','Choose one image at a time.',true);return}
  const f=files[0],heic=/\.hei[cf]$/i.test(f.name)||/image\/hei[cf]/i.test(f.type);
  if(!heic&&!/\.(?:jpe?g|png|webp|gif|avif|bmp)$/i.test(f.name)&&!/^image\/(?:jpeg|png|webp|gif|avif|bmp)$/i.test(f.type)){status('photo','Choose a JPG, PNG, WebP, HEIC, or another supported photo file.',true);return}
  locked=true;state();status('photo','Opening image…');
  const url=URL.createObjectURL(heic&&!f.type?new Blob([f],{type:/\.heif$/i.test(f.name)?'image/heif':'image/heic'}):f);
  try{
   const img=await decode(url),w=img.naturalWidth,h=img.naturalHeight;if(!w||!h)throw Error('empty');
   if(w*h>80_000_000)throw Error('This image is larger than 80 megapixels. Resize it before opening.');
   if(source)URL.revokeObjectURL(source.url);
   source={url,img,w,h,name:f.name};discardOutput();$('photoBefore').src=url;
   $('photoSourceStats').textContent=[label(f.type,f.name),sizeLabel(w,h),fmtSize(f.size)].join(' · ');source.bytes=f.size;
   $('photoInfo').textContent=f.name;
   fmt.value=outTypes[f.type]?f.type:'image/jpeg';
   $('photoRatio').checked=true;$('photoTarget').value='';$('photoShrink').checked=false;qEl.value=85;
   resetDims();writeName();status('photo',w!==Number(wEl.value)||h!==Number(hEl.value)?'Starting dimensions were reduced to fit the export limits.':'');
  }catch(e){
   URL.revokeObjectURL(url);status('photo',heic?'This browser couldn’t open the HEIC file. Try Safari on your Mac, or export it as JPG or PNG first.':e.message?.includes('megapixels')?e.message:'Couldn’t open this image. It may be damaged or unsupported by this browser.',true);
  }finally{locked=false;state()}
 }
 function canvasBlob(canvas,type,q){return timer(new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('Couldn’t encode the image.')),type,q)))}
 function filename(){
  const ext=outTypes[fmt.value].extension;
  return base($('photoName').value.replace(/\.(?:jpe?g|png|webp)$/i,'')).slice(0,125)+'.'+ext;
 }
 function displayDownload(){
  $('photoDownload').replaceChildren();
  if(!output)return;
  const a=document.createElement('a');a.download=filename();a.href=output.url;a.textContent='Download '+a.download;$('photoDownload').append(a);
 }
 $('photoGo').onclick=async()=>{
  if(!source||locked)return;let w,h,target,quality,type;
  try{
   ({w,h}=eng.dimensions(Number(wEl.value),Number(hEl.value)));
   type=fmt.value;if(!outTypes[type])throw Error('Choose an output format.');
   quality=Number(qEl.value)/100;if(!Number.isFinite(quality)||quality<.1||quality>1)throw Error('Choose a quality from 10% to 100%.');
   const t=$('photoTarget').value;
   if(t&&(!Number.isInteger(Number(t))||Number(t)<1||Number(t)>100000))throw Error('Enter a target from 1 to 100,000 KB, or leave it blank.');
   target=t?Number(t)*1000:0;
  }catch(e){status('photo',e.message,true);return}
  locked=true;state();discardOutput();status('photo',target?'Trying to reach your target size…':'Preparing image…');
  const cv=document.createElement('canvas');let lastW=0,lastH=0;
  try{
   const result=await eng.run({w,h,type,target,quality,reducible:!!target&&$('photoShrink').checked},async(width,height,q)=>{
    if(lastW!==width||lastH!==height){
     cv.width=lastW=width;cv.height=lastH=height;const ctx=cv.getContext('2d',{alpha:type!=='image/jpeg'});if(!ctx)throw Error('Couldn’t create an image buffer.');
     if(type==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);}
     ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(source.img,0,0,width,height);
    }
    const b=await canvasBlob(cv,type,q);
    if(b.type!==type)throw Error('This browser can’t export '+outTypes[type].label+'. Choose another format or try Chrome.');
    return b;
   });
   const url=URL.createObjectURL(result.blob);output={url};$('photoAfter').src=url;$('photoAfter').hidden=false;$('photoAfterEmpty').hidden=true;
   $('photoResultStats').textContent=[outTypes[type].label,sizeLabel(result.w,result.h),fmtSize(result.blob.size)].join(' · ');
   const diff=(source.bytes-result.blob.size)*100/source.bytes,delta=Math.abs(diff)<.5?'About the same file size.':Math.round(Math.abs(diff))+'% '+(diff>0?'smaller':'larger')+' than the original.';
   const resized=result.w!==w||result.h!==h;
   displayDownload();
   status('photo',delta+(target?(result.met?' Target met.':' Target not met; the closest result is available. '+(type==='image/png'?'Try WebP or allow smaller dimensions.':'Try smaller dimensions.')):'')+(resized?(result.met?' Dimensions reduced to reach the target.':' Dimensions reduced, but still above the target.'):''),!!target&&!result.met);
  }catch(e){status('photo',e.message||'Couldn’t export the image.',true)}
  finally{cv.width=cv.height=1;locked=false;state()}
 };
 $('addPhoto').onclick=()=>field.click();field.onchange=()=>{const files=Array.from(field.files);field.value='';void load(files)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');void load(Array.from(e.dataTransfer.files));};
 wEl.oninput=()=>changeDimensions('w');hEl.oninput=()=>changeDimensions('h');
 $('photoRatio').onchange=()=>changeDimensions('w');$('photoReset').onclick=resetDims;
 fmt.onchange=()=>{writeName();changed()};qEl.oninput=changed;
 $('photoTarget').oninput=changed;$('photoShrink').onchange=changed;$('photoName').oninput=displayDownload;
 $('photoDemo').onclick=async()=>{
  if(locked)return;const c=document.createElement('canvas');c.width=1200;c.height=800;
  const g=c.getContext('2d'),d=g.createLinearGradient(0,0,1200,800);d.addColorStop(0,'#edf5e4');d.addColorStop(.7,'#81ac92');d.addColorStop(1,'#17614b');g.fillStyle=d;g.fillRect(0,0,1200,800);
  let seed=17;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  for(let i=0;i<40000;i++){g.fillStyle=i%2?'#f7ffef26':'#143c2d24';g.fillRect(random()*1200,random()*800,random()*8+1,random()*7+1);}
  g.fillStyle='#153c31';g.font='bold 86px system-ui';g.fillText('Paper Studio',77,380);g.font='29px system-ui';g.fillText('01  /  Images, simplified.',80,442);
  try{const b=await canvasBlob(c,'image/png');await load([new File([b],'paper-studio-example.png',{type:'image/png'})]);}catch(e){status('photo',e.message,true)}
 };
 state();return {};
})();

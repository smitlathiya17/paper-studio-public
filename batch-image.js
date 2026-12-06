(function(root){
 'use strict';
 const formats={'image/jpeg':{label:'JPG',ext:'jpg'},'image/png':{label:'PNG',ext:'png'},'image/webp':{label:'WebP',ext:'webp'}};
 const limits={count:40,each:40_000_000,source:120_000_000,output:120_000_000,decodePixels:80_000_000};
 function sizing(mode,w,h,aw,ah,upscale,eng){
  if(mode==='original')return eng.dimensions(w,h);
  if(!Number.isInteger(aw)||!Number.isInteger(ah)||aw<1||ah<1||aw>8192||ah>8192)throw Error('Enter whole dimensions from 1 to 8192 px.');
  if(mode==='exact')return eng.dimensions(aw,ah);
  const s=Math.min(aw/w,ah/h,upscale?Infinity:1);
  return eng.dimensions(Math.max(1,Math.min(aw,Math.round(w*s))),Math.max(1,Math.min(ah,Math.round(h*s))));
 }
 function uniqueName(name,ext,used){
  let stem=Array.from(name.replace(/\.[a-z0-9]+$/i,'').normalize('NFC').replace(/[\\/:*?"<>|\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'_').trim().replace(/^\.+|[. ]+$/g,'')).slice(0,100).join('').trim()||'image';
  if(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem))stem='_'+stem;
  let candidate=stem+'.'+ext,n=2;
  while(used.has(candidate.toLowerCase()))candidate=stem+'-'+(n++)+'.'+ext;
  used.add(candidate.toLowerCase());return candidate;
 }
 const api={sizing,uniqueName};
 if(typeof module==='object'&&module.exports){module.exports=api;return}
 root.PaperBatchImage=api;
 if(!document.getElementById('batchImageIn'))return;
 const el=id=>document.getElementById('batchImage'+id), eng=PaperPhotoEngine;
 const field=el('In'),drop=el('Drop'),controls=['Add','Clear','Mode','Width','Height','Upscale','Format','Quality','Go','Demo'];
 const source=[];let working=false,cancelled=false,outUrl=null;
 function bytes(n){return n<1000?n+' B':n<1e6?(n/1e3).toFixed(n<1e4?1:0)+' KB':(n/1e6).toFixed(2)+' MB'}
 function say(msg='',error=false){el('Status').textContent=msg;el('Status').classList.toggle('error',error)}
 function clean(){
  if(outUrl)URL.revokeObjectURL(outUrl);
  outUrl=null;el('Out').replaceChildren();
  for(const v of source)v.detail=v.error='';
 }
 function render(){
  const mode=el('Mode').value,type=el('Format').value;
  el('Work').hidden=source.length===0;
  el('Count').textContent=source.length+' '+(source.length===1?'image':'images')+' · '+bytes(source.reduce((total,s)=>total+s.file.size,0));
  for(const id of controls)el(id).disabled=working||(id==='Go'&&!source.length);
  el('Cancel').hidden=!working;el('Cancel').disabled=cancelled;
  el('Size').hidden=mode==='original';
  el('UpscaleBox').hidden=mode!=='fit';
  el('SizeHint').textContent=mode==='exact'?'Every image uses exactly this width and height. Different proportions will stretch.':mode==='original'?'Changes the format without resizing.':'Keeps each image’s proportions, without cropping.';
  el('QualityBox').hidden=type==='image/png';el('QualityValue').textContent=el('Quality').value+'%';
  el('FormatHint').textContent=type==='image/jpeg'?'JPG fills transparent areas with white.':'Transparent areas are preserved.';
  const fragment=document.createDocumentFragment();
  source.forEach((entry,i)=>{
   const li=document.createElement('li'),label=document.createElement('span'),button=document.createElement('button'),actions=document.createElement('div');
   label.className='fn'+(entry.error?' error':'');
   label.textContent=entry.file.name+' · '+(entry.detail||bytes(entry.file.size));
   button.type='button';button.textContent='Remove';
   button.disabled=working;
   button.setAttribute('aria-label','Remove '+entry.file.name+' (file '+(i+1)+')');
   button.onclick=()=>{
    if(working)return;
    source.splice(i,1);clean();render();say();
    (el('List').children[Math.min(i,source.length-1)]?.querySelector('button')??el('Add')).focus();
   };
   actions.className='rowBtns';actions.append(button);li.append(label,actions);fragment.append(li);
  });
  el('List').replaceChildren(fragment);
 }
 function add(files){
  if(working||!files.length)return;
  const errors=[];let total=source.reduce((n,s)=>n+s.file.size,0),added=0;
  for(const file of files){
   if(source.length===limits.count){errors.push('The batch is full. Use up to 40 files.');break}
   if(!/\.(jpe?g|png|webp|hei[cf]|gif|avif|bmp)$/i.test(file.name)&&!/^image\/(jpeg|png|webp|hei[cf]|gif|avif|bmp)$/i.test(file.type)){errors.push(file.name+': unsupported format.');continue}
   if(!file.size||file.size>limits.each){errors.push(file.name+': use a non-empty file up to 40 MB.');continue}
   if(total+file.size>limits.source){errors.push(file.name+': would exceed the 120 MB batch limit.');continue}
   total+=file.size;source.push({file});added++;
  }
  if(added)clean();
  render();
  say((added?'Added '+added+(added===1?' image.':' images.')+' ':'')+errors.slice(0,5).join('\n')+(errors.length>5?'\n'+(errors.length-5)+' more files not added.':''),!!errors.length);
 }
 function timer(p,ms=15000){
  let id;
  return Promise.race([p,new Promise((_,reject)=>{id=setTimeout(()=>reject(Error('Image processing timed out.')),ms)})]).finally(()=>clearTimeout(id));
 }
 async function encodeOne(f,cfg){
  const heic=/\.hei[cf]$/i.test(f.name)||/^image\/hei[cf]$/i.test(f.type);
  const url=URL.createObjectURL(heic&&!f.type?new Blob([f],{type:/\.heif$/i.test(f.name)?'image/heif':'image/heic'}):f);
  const cv=document.createElement('canvas'),img=new Image();img.decoding='async';
  try{
   await timer(new Promise((done,no)=>{
    img.onload=done;img.onerror=()=>no(Error(heic?'Couldn’t open HEIC in this browser.':'Couldn’t open this image.'));img.src=url;
   }));
   const w=img.naturalWidth,h=img.naturalHeight;
   if(!w||!h||w*h>limits.decodePixels)throw Error('Use an image up to 80 megapixels.');
   if(cancelled)return null;
   const {w:x,h:y}=sizing(cfg.mode,w,h,cfg.w,cfg.h,cfg.upscale,eng);
   cv.width=x;cv.height=y;
   const c=cv.getContext('2d',{alpha:cfg.type!=='image/jpeg'});
   if(!c)throw Error('Couldn’t create an image buffer.');
   if(cfg.type==='image/jpeg'){c.fillStyle='#fff';c.fillRect(0,0,x,y)}
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
   c.drawImage(img,0,0,x,y);
   const blob=await timer(new Promise((done,no)=>cv.toBlob(b=>b?done(b):no(Error('Couldn’t encode this image.')),cfg.type,cfg.quality)));
   if(blob.type!==cfg.type)throw Error('This browser can’t export '+formats[cfg.type].label+'. Try another format.');
   return {blob,x,y};
  }finally{
   img.onload=img.onerror=null;img.removeAttribute('src');URL.revokeObjectURL(url);cv.width=cv.height=1;
  }
 }
 el('Go').onclick=async()=>{
  if(working||!source.length)return;
  const cfg={mode:el('Mode').value,w:Number(el('Width').value),h:Number(el('Height').value),upscale:el('Upscale').checked,type:el('Format').value,quality:Number(el('Quality').value)/100};
  try{
   if(!formats[cfg.type]||cfg.quality<.1||cfg.quality>1||!Number.isFinite(cfg.quality))throw Error('Choose a valid format and quality.');
   if(cfg.mode!=='original')sizing(cfg.mode,1,1,cfg.w,cfg.h,false,eng);
  }catch(e){say(e.message,true);return}
  clean();working=true;cancelled=false;render();
  const items=[],used=new Set();let size=0,skipped=0;
  try{
   for(const [i,v] of source.entries()){
    if(cancelled)break;
    say('Processing image '+(i+1)+' of '+source.length+'…');
    try{
     const r=await encodeOne(v.file,cfg);
     if(cancelled)break;
     if(size+r.blob.size>limits.output)throw Error('Skipped to stay under the 120 MB ZIP limit. Try a smaller batch or lower dimensions.');
     const filename=uniqueName(v.file.name,formats[cfg.type].ext,used);
     items.push({filename,blob:r.blob});size+=r.blob.size;
     v.detail=filename+' · '+r.x.toLocaleString()+' × '+r.y.toLocaleString()+' px · '+bytes(r.blob.size);
    }catch(e){skipped++;v.error=true;v.detail=e.message||'Couldn’t process this file.'}
   }
   if(cancelled){clean();say('Batch cancelled. No files were changed.');return}
   if(!items.length){say('No images exported. See the file list for details.',true);return}
   say('Creating ZIP…');
   const blob=await PaperZip.zip(items,'application/zip',()=>cancelled);
   if(cancelled){clean();say('Batch cancelled. No files were changed.');return}
   outUrl=URL.createObjectURL(blob);
   const a=document.createElement('a');
   a.download='paper-studio-images.zip';a.href=outUrl;a.textContent='Download ZIP ('+bytes(blob.size)+')';el('Out').append(a);
   say(items.length+' '+(items.length===1?'image':'images')+' ready.'+(skipped?' '+skipped+' skipped; see the file list for details.':''));
  }catch(e){
   if(cancelled){clean();say('Batch cancelled. No files were changed.')}
   else say('Couldn’t create the ZIP. Try fewer or smaller images.',true);
  }finally{
   working=false;cancelled=false;render();
  }
 };
 el('Cancel').onclick=()=>{if(working){cancelled=true;el('Cancel').disabled=true;say('Cancelling…')}};
 el('Add').onclick=()=>field.click();
 field.onchange=()=>{const files=Array.from(field.files);field.value='';add(files)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();if(!working)drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');add(Array.from(e.dataTransfer.files))};
 el('Clear').onclick=()=>{if(!working){clean();source.length=0;render();say('Batch cleared.');el('Add').focus()}};
 for(const id of ['Mode','Width','Height','Upscale','Format','Quality'])el(id).oninput=()=>{if(!working){clean();render();say()}};
 el('Demo').onclick=async()=>{
  if(working)return;
  working=true;cancelled=false;render();say('Making example images…');
  const cv=document.createElement('canvas'),samples=[];
  try{
   for(const [name,w,h,color] of [['wide-example.png',900,600,'#17614b'],['tall-example.png',600,900,'#5373a4'],['transparent-example.png',480,480,'#854b24']]){
    if(cancelled)break;
    cv.width=w;cv.height=h;
    const c=cv.getContext('2d');
    if(!c)throw Error('No canvas available.');
    c.fillStyle=color;c.fillRect(24,24,w-48,h-48);c.fillStyle='#fff';c.font='bold 38px system-ui';c.fillText(w+' × '+h,55,120);
    const b=await timer(new Promise((ok,no)=>cv.toBlob(blob=>blob?ok(blob):no(Error('Couldn’t encode example.')),'image/png')));
    samples.push(new File([b],name,{type:'image/png'}));
   }
  }catch(e){say('Couldn’t create the example files.',true);return}
  finally{cv.width=cv.height=1;working=false;render()}
  if(cancelled){cancelled=false;render();say('Example cancelled.');return}
  add(samples);
 };
 render();
})(globalThis);

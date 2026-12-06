'use strict';
const PaperImageOcr=(()=>{
 const field=$('ocrIn'), editor=$('ocrText'), progress=$('ocrProgress'), preview=$('ocrPreview'), drop=$('ocrDrop');
 const fmt=['image/jpeg','image/png','image/webp'];
 const errors={
  timeout:'Text extraction took too long. Try cropping to the area you need.',
  cancel:'Text extraction cancelled.',
  engine:'Couldn’t start the offline text reader. Try opening this file in an up-to-date Chrome, Firefox, or Safari browser.',
  extract:'Couldn’t extract text from this image. Try a clear JPG or PNG.',
  image:'Couldn’t open this image. Choose a JPG, PNG, or WebP that opens in your browser.',
 };
 let source=null,loading=false,task=null,assets=null,previous=null;
 function controls(){
  $('ocrWork').hidden=!source;
  $('ocrChoose').disabled=$('ocrDemo').disabled=loading||!!task;
  $('ocrGo').disabled=!source||loading||!!task;
  $('ocrMode').disabled=loading||!!task;
  $('ocrCancel').hidden=progress.hidden=!task;
  editor.disabled=loading||!!task||!source;
  $('ocrCopy').disabled=$('ocrSave').disabled=editor.disabled||!editor.value.trim();
 }
 function byteString(s){
  const str=atob(s), bytes=new Uint8Array(str.length);
  for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
  return bytes;
 }
 async function load(files){
  if(loading||task||!files.length)return;
  if(files.length!==1){status('ocr','Choose one image at a time.',true);return}
  const f=files[0];
  if(!fmt.includes(f.type)&&!(f.type===''&&/\.(?:jpe?g|png|webp)$/i.test(f.name))){status('ocr','Choose a JPG, PNG, or WebP image.',true);return}
  if(f.size>20*1024*1024){status('ocr','This file exceeds 20 MB. Crop or resize it first.',true);return}
  loading=true;controls();status('ocr','Opening image…');
  const url=URL.createObjectURL(f), image=new Image();
  try{
   image.decoding='async';image.src=url;await image.decode();
   const w=image.naturalWidth,h=image.naturalHeight;
   if(!w||!h)throw Error(errors.image);
   if(w*h>30_000_000||Math.max(w,h)>12000)throw Error('This image is too large. Crop or resize it first.');
   if(source)URL.revokeObjectURL(source.url);
   source={url,image,w,h,name:f.name};previous=null;editor.value='';preview.src=url;
   $('ocrName').textContent=f.name+' · '+w+' × '+h+' px';status('ocr','');
  }catch(e){URL.revokeObjectURL(url);status('ocr',e.message?.startsWith('This image')?e.message:errors.image,true)}
  finally{loading=false;controls()}
 }
 function assetData(){
  if(!assets){
   const node=$('paperOcrAssets');
   if(!node)throw Error(errors.engine);
   assets=JSON.parse(node.textContent);
  }
  return assets;
 }
 function openWorker(data){
  // Preload a non-SIMD core and feed it bytes directly. No network or
  // browser data cache is needed, including when the HTML is opened from disk.
  const glue='\n;const paperCoreFactory=self.TesseractCore;self.TesseractCore=(opts)=>{const raw=atob('+JSON.stringify(data.wasm)+');const wasm=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)wasm[i]=raw.charCodeAt(i);return paperCoreFactory({...opts,wasmBinary:wasm});};\n';
  const url=URL.createObjectURL(new Blob([data.core,glue,data.worker],{type:'text/javascript'}));
  try{return new Worker(url)}finally{URL.revokeObjectURL(url)}
 }
 async function imageBytes(img){
  // Flatten transparency onto white and give small screenshots some extra pixels.
  // Never pass untrusted source file structure or metadata to the OCR engine.
  const scale=Math.min(2,Math.max(1,1500/Math.max(img.w,img.h)),3600/Math.max(img.w,img.h),Math.sqrt(8_000_000/(img.w*img.h)));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.floor(img.w*scale));canvas.height=Math.max(1,Math.floor(img.h*scale));
  try{
   const ctx=canvas.getContext('2d',{alpha:false});
   if(!ctx)throw Error(errors.image);
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.imageSmoothingQuality='high';ctx.drawImage(img.image,0,0,canvas.width,canvas.height);
   const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error(errors.image)),'image/png'));
   return new Uint8Array(await blob.arrayBuffer());
  }finally{canvas.width=canvas.height=1}
 }
 function transaction(){
  let worker=null,waiting=null,next=0;
  const job={
   aborted:false,message:'',
   stop(message){this.aborted=true;this.message=message;worker?.terminate();worker=null;waiting?.reject(Error(message));waiting=null;},
   bind(w){
    worker=w;
    w.onerror=()=>this.stop(errors.engine);
    w.onmessageerror=()=>this.stop(errors.extract);
    w.onmessage=({data})=>{
     if(this.aborted||!waiting||data.jobId!==waiting.jobId)return;
     if(data.status==='progress'){
      const p=Math.min(1,Math.max(0,Number(data.data?.progress)||0));
      const a={load:[7,20],loadLanguage:[20,48],initialize:[48,55],recognize:[55,99]}[data.action];
      if(a)progress.value=Math.max(progress.value,a[0]+(a[1]-a[0])*p);
     }else{
      const pending=waiting;waiting=null;
      if(data.status==='resolve')pending.resolve(data.data);
      else pending.reject(Error(data.action==='recognize'?errors.extract:errors.engine));
     }
    };
   },
   run(action,payload,transfer=[]){
    return new Promise((resolve,reject)=>{
     if(this.aborted){reject(Error(this.message));return}
     const jobId='ocr-'+(++next);waiting={jobId,resolve,reject};
     worker.postMessage({jobId,workerId:'paper-ocr',action,payload},transfer);
    });
   }
  };
  return job;
 }
 async function extract(){
  if(task||!source||loading)return;
  const img=source,mode=$('ocrMode').value;
  if(previous!==null&&editor.value!==previous&&!window.confirm('Replace the edited text with a new extraction?'))return;
  const job=transaction();task=job;
  controls();progress.value=3;status('ocr','Preparing the offline text reader…');
  const watchdog=setTimeout(()=>job.stop(errors.timeout),120_000);
  try{
   if(typeof WebAssembly==='undefined'||typeof Worker==='undefined')throw Error(errors.engine);
   const data=assetData(),bytes=await imageBytes(img);
   if(job.aborted)throw Error(job.message);
   job.bind(openWorker(data));
   await job.run('load',{options:{lstmOnly:true,logging:false}});
   const eng=byteString(data.eng);
   await job.run('loadLanguage',{langs:[{code:'eng',data:eng}],options:{cacheMethod:'none',lstmOnly:true}},[eng.buffer]);
   await job.run('initialize',{langs:'eng',oem:1,config:{}});
   status('ocr','Reading text from the image…');
   const result=await job.run('recognize',{image:bytes,options:{tessedit_pageseg_mode:mode,user_defined_dpi:'240',preserve_interword_spaces:'1'},output:{text:true}},[bytes.buffer]);
   const found=String(result?.text||'').replace(/\r\n?/g,'\n').trim();
   previous=found;editor.value=found;
   if(!found)status('ocr','No readable text found. Try a sharper image, a tighter crop, or a different text layout.',true);
   else {const count=found.split('\n').filter(l=>l.trim()).length;status('ocr','Extracted '+count+' '+(count===1?'line':'lines')+'. Review the text before using it.');}
  }catch(e){
   const msg=Object.values(errors).includes(e.message)?e.message:errors.engine;
   status('ocr',msg,msg!==errors.cancel);
  }finally{clearTimeout(watchdog);job.stop(errors.cancel);task=null;controls()}
 }
 $('ocrChoose').onclick=()=>field.click();
 field.onchange=()=>{const files=[...field.files];field.value='';void load(files)};
 drop.ondragover=e=>{e.preventDefault();if(!task&&!loading)drop.classList.add('active')};
 drop.ondragleave=()=>drop.classList.remove('active');
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');void load([...e.dataTransfer.files])};
 $('ocrGo').onclick=()=>void extract();
 $('ocrCancel').onclick=()=>task?.stop(errors.cancel);
 editor.oninput=controls;
 $('ocrCopy').onclick=async()=>{
  const value=editor.value;if(!value.trim()||task)return;
  try{await navigator.clipboard.writeText(value);status('ocr','Text copied.')}
  catch{editor.focus();editor.select();status('ocr','Text selected. Press ⌘C on Mac or Ctrl+C on Windows to copy it.')}
 };
 $('ocrSave').onclick=()=>{
  if(!editor.value.trim()||task)return;
  const blob=new Blob([editor.value],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=base(source.name.replace(/\.[^.]+$/, '')).slice(0,110)+'-text.txt';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);status('ocr','Text download started.');
 };
 $('ocrDemo').onclick=async()=>{
  if(task||loading)return;
  const c=document.createElement('canvas');c.width=980;c.height=326;
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle='#153c31';ctx.font='bold 52px system-ui';ctx.fillText('Toy flyer example',48,80);
  ctx.fillStyle='#182623';ctx.font='38px system-ui';
  ['Building block set', 'Flyer price: $24.98', 'SKU: 51158170'].forEach((line,i)=>ctx.fillText(line,48,155+66*i));
  c.toBlob(b=>{if(b)void load([new File([b],'flyer-example.png',{type:'image/png'})]);else status('ocr','Couldn’t create the sample image.',true)},'image/png');
 };
 controls();
 return Object.freeze({extract});
})();

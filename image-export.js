'use strict';
const PaperImage=(()=>{
 const field=$('imageIn'),drop=$('imageDrop'),out=$('imageOut'),bits=24_000_000,maxZip=160_000_000;
 const colors=['#17614b','#903ea7','#b25532'];
 let file=null,locked=false,pending=false,urls=[],cancelled=false,job=null;
 function update(){
  $('imageWork').hidden=!file;
  for(const key of ['addImage','imageFormat','imageScale','imageRange','imageQuality'])$(key).disabled=locked;
  $('imageGo').disabled=locked||!file;$('imageCancel').hidden=!locked||!pending;
  $('imageQualityBox').hidden=$('imageFormat').value!=='image/jpeg';
 }
 function clearImages(){for(const u of urls)URL.revokeObjectURL(u);urls=[];out.replaceChildren()}
 function download(parent,blob,filename,caption){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.textContent=caption;urls.push(a.href);parent.append(a)}
 function change(){clearImages();status('image');update()}
 async function load(batch){if(locked||!batch.length)return;if(batch.length!==1){status('image','Choose one PDF.',true);return}
  locked=true;update();status('image','Reading PDF…');
  try{const f=batch[0],bytes=new Uint8Array(await f.arrayBuffer()),doc=await E.load(bytes),n=doc.getPageCount();if(!n)throw Error('This PDF has no pages.');
   if(file)PaperPreview.reset(file);file={name:f.name,bytes,n};
   $('imageInfo').textContent=f.name+' · '+pages(n);$('imageRange').value='';change();
  }catch(e){status('image',/encrypted/i.test(String(e))?'Password-protected PDFs aren’t supported.':'Couldn’t read this PDF.',true)}
  finally{locked=false;update()}
 }
 function deadline(p,stop=()=>{}){let t;return Promise.race([p,new Promise((_,reject)=>{t=setTimeout(()=>{stop();reject(Error('Conversion timed out. Try a smaller range or scale.'));},20000)})]).finally(()=>clearTimeout(t))}
 async function toBlob(canvas,mime,quality){
  const blob=await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('Couldn’t encode the image.')),mime,quality));if(blob.type!==mime)throw Error('This browser can’t export the selected format.');return blob;
 }
 $('imageGo').onclick=async()=>{
  if(locked||!file)return;const range=$('imageRange').value.trim();let seq;
  try{
   if(!range&&file.n>80)throw Error('Choose a range of 80 pages or fewer per export.');
   seq=range?[...new Set(E.parseRanges(range,file.n).flat())]:Array.from({length:file.n},(_,i)=>i);
   if(seq.length>80)throw Error('Choose a range of 80 pages or fewer per export.');
  }catch(e){status('image',e.message,true);return}
  const ext=$('imageFormat').value==='image/jpeg'?'jpg':'png',mime=$('imageFormat').value,scale=Number($('imageScale').value),quality=Number($('imageQuality').value)/100;
  if(![1,2,3,4].includes(scale)||!['image/jpeg','image/png'].includes(mime)||ext==='jpg'&&(!Number.isFinite(quality)||quality<.5||quality>1)){status('image','Choose a valid format, scale and JPG quality between 50 and 100.',true);return}
  locked=pending=true;cancelled=false;update();clearImages();status('image','Opening PDF…');
  const items=[],cv=document.createElement('canvas');
  try{
   const pdf=await deadline(PaperPreview.getDoc(file),()=>PaperPreview.reset(file));let byteCount=0;
   for(const [index,i] of seq.entries()){
    if(cancelled)throw Error('cancelled');status('image','Converting page '+(i+1)+' ('+(index+1)+' of '+seq.length+')…');
    const p=await deadline(pdf.getPage(i+1)),v=p.getViewport({scale});
    cv.width=Math.ceil(v.width);cv.height=Math.ceil(v.height);
    if(cv.width<1||cv.height<1||cv.width>10000||cv.height>10000||cv.width*cv.height>bits)throw Error('Page '+(i+1)+' is too large at this scale. Choose a lower scale or leave it out.');
    const ctx=cv.getContext('2d',{alpha:false});if(!ctx)throw Error('Couldn’t create the image buffer.');
    job=p.render({canvasContext:ctx,viewport:v,background:'white'});await deadline(job.promise,()=>job?.cancel());job=null;
    if(cancelled)throw Error('cancelled');
    const blob=await deadline(toBlob(cv,mime,quality));byteCount+=blob.size;
    if(byteCount>maxZip)throw Error('This batch exceeds 160 MB. Choose fewer pages, a smaller scale, or JPG instead.');
    const filename=base(file.name).slice(0,100)+'-page-'+String(i+1).padStart(String(file.n).length,'0')+'.'+ext;
    items.push({filename,blob,page:i+1,w:cv.width,h:cv.height});
   }
   let archive;
   if(items.length>1){status('image','Packaging images…');archive=await PaperZip.zip(items,undefined,()=>cancelled)}
   if(cancelled)throw Error('cancelled');
   if(archive)download(out,archive,base(file.name).slice(0,100)+'-images.zip','Download all as ZIP');
   for(const item of items)download(out,item.blob,item.filename,'Page '+item.page+' · '+item.w+' × '+item.h+' · '+ext.toUpperCase());
   status('image',items.length+' '+(items.length===1?'image':'images')+' ready. Original PDF unchanged.');
  }catch(e){clearImages();status('image',cancelled?'Conversion cancelled.':e.message||'Couldn’t convert this PDF.',!cancelled)}
  finally{cv.width=cv.height=1;job=null;locked=pending=false;update()}
 };
 $('imageCancel').onclick=()=>{cancelled=true;job?.cancel();};
 for(const key of ['imageRange','imageFormat','imageScale','imageQuality'])$(key).addEventListener(['imageFormat','imageScale'].includes(key)?'change':'input',change);
 $('addImage').onclick=()=>field.click();field.onchange=()=>{const batch=Array.from(field.files);field.value='';void load(batch)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');void load(Array.from(e.dataTransfer.files))};
 async function demo(){
  if(locked)return;
  const doc=await PDFLib.PDFDocument.create();
  for(let i=1;i<=3;i++){
   const p=doc.addPage(i===2?[500,340]:[340,500]);if(i===3)p.setRotation(PDFLib.degrees(90));
   p.drawText('Sample page '+i,{x:30,y:p.getHeight()-80,size:26});const c=colors[i-1];p.drawRectangle({x:30,y:60,width:240,height:55,color:PDFLib.rgb(...[1,3,5].map(x=>parseInt(c.slice(x,x+2),16)/255))});
  }
  await load([new File([await doc.save()],'pdf-to-image-example.pdf',{type:'application/pdf'})]);
 }
 update();return {demo};
})();

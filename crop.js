'use strict';
const PaperCrop=(()=>{
 const E=PaperCropEngine,preview=$('cropCanvas'),stage=$('cropStage'),overlay=$('cropOverlay'),selection=$('cropSelection'),picker=$('cropIn'),drop=$('cropDrop'),ratio=$('cropRatio'),format=$('cropFormat');
 const modes={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'},fields={x:$('cropX'),y:$('cropY'),w:$('cropW'),h:$('cropH')};
 let src=null,t={turn:0,fx:false,fy:false},crop=null,drag=null,locked=false,outURL=null;
 const d=()=>E.dimensions(src.w,src.h,t.turn),r=()=>Number(ratio.value)||0;
 function state(){
  $('cropWork').hidden=!src;
  for(const id of ['addCrop','cropLeft','cropRight','cropFlipX','cropFlipY','cropReset','cropRatio','cropFormat','cropX','cropY','cropW','cropH','cropApply','cropDemo'])$(id).disabled=locked;
  $('cropGo').disabled=locked||!src;
 }
 function revoke(){
  if(outURL)URL.revokeObjectURL(outURL);outURL=null;
  $('cropOut').replaceChildren();$('cropDownloadPreview').hidden=true;$('cropDownloadPreview').removeAttribute('src');
 }
 function sync(){
  if(!src)return;
  const z=d();
  Object.assign(selection.style,{left:crop.x*100/z.w+'%',top:crop.y*100/z.h+'%',width:crop.w*100/z.w+'%',height:crop.h*100/z.h+'%'});
  for(const k of Object.keys(fields))fields[k].value=crop[k];
  fields.x.max=z.w-1;fields.y.max=z.h-1;fields.w.max=z.w-crop.x;fields.h.max=z.h-crop.y;
  $('cropSelectionSize').textContent=crop.w+' × '+crop.h+' px selected';
 }
 function render(){
  const z=d(),s=Math.min(1,1200/Math.max(z.w,z.h));preview.width=Math.max(1,Math.round(z.w*s));preview.height=Math.max(1,Math.round(z.h*s));
  stage.style.maxWidth=Math.max(1,Math.min(780,500*z.w/z.h))+'px';
  const ctx=preview.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  E.draw(ctx,src.img,src.w,src.h,t,{x:0,y:0},preview.width/z.w,preview.height/z.h);sync();
 }
 function reset(){if(!src)return;t={turn:0,fx:false,fy:false};ratio.value='0';crop=E.ratioWithin(src.w,src.h,0);revoke();render();status('crop');}
 function update(c){if(!c)return;crop=c;revoke();status('crop');sync();}
 function changeOrientation(action){
  if(!src||locked)return;const old=d();crop=E.remap(crop,old.w,old.h,action);
  if(action==='left'||action==='right'){
   t={turn:(t.turn+(action==='right'?1:3))%4,fx:t.fy,fy:t.fx};if(r()!==1)ratio.value='0';
  }else if(action==='horizontal')t.fx=!t.fx;else t.fy=!t.fy;
  revoke();status('crop');render();
 }
 function fromFields(){
  if(!src||locked)return;
  const v=Object.fromEntries(Object.entries(fields).map(([k,el])=>[k,Number(el.value)])),z=d();
  if(!Object.values(fields).every(el=>el.value!=='')||!Object.values(v).every(Number.isInteger)||v.x<0||v.y<0||v.w<1||v.h<1||v.x+v.w>z.w||v.y+v.h>z.h){
   status('crop','Keep the selection within the displayed image.',true);return false;
  }
  if(v.w!==crop.w||v.h!==crop.h)ratio.value='0';
  update(v);return true;
 }
 function at(e){const b=overlay.getBoundingClientRect(),z=d();return{x:E.cap((e.clientX-b.left)*z.w/b.width,0,z.w),y:E.cap((e.clientY-b.top)*z.h/b.height,0,z.h)}}
 overlay.onpointerdown=e=>{
  if(!src||locked||drag||e.button!==0)return;e.preventDefault();
  const a=at(e),c={...crop},handle=e.target.dataset.corner,z=d();
  if(handle){const l=handle.includes('w'),u=handle.includes('n');drag={mode:'resize',a:{x:l?c.x+c.w:c.x,y:u?c.y+c.h:c.y},sx:l?-1:1,sy:u?-1:1};}
  else if(selection.contains(e.target))drag={mode:'move',a,c};
  else drag={mode:'new',a:{x:Math.min(z.w-1,Math.round(a.x)),y:Math.min(z.h-1,Math.round(a.y))}};
  drag.id=e.pointerId;overlay.setPointerCapture(e.pointerId);
 };
 overlay.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId||!src)return;
  const b=at(e),z=d(),a=drag.a;
  if(drag.mode==='move'){
   const c=drag.c;update({...c,x:Math.round(E.cap(c.x+b.x-a.x,0,z.w-c.w)),y:Math.round(E.cap(c.y+b.y-a.y,0,z.h-c.h))});
  }else if(drag.mode==='resize'||Math.hypot(b.x-a.x,b.y-a.y)>3){
   const end=drag.mode==='resize'?{x:drag.sx<0?Math.min(a.x-1,b.x):Math.max(a.x+1,b.x),y:drag.sy<0?Math.min(a.y-1,b.y):Math.max(a.y+1,b.y)}:b;
   update(E.dragFrom(a,end,z.w,z.h,r(),drag.sx,drag.sy));
  }
 };
 overlay.onpointerup=e=>{if(drag?.id===e.pointerId){overlay.onpointermove(e);drag=null}};
 overlay.onpointercancel=()=>{drag=null};
 function wait(p){let timer;return Promise.race([p,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('Image processing timed out. Try a smaller file.')),15000)})]).finally(()=>clearTimeout(timer))}
 function encode(canvas,mime){return wait(new Promise((ok,bad)=>canvas.toBlob(b=>b&&b.type===mime?ok(b):bad(Error('This browser can’t export that image format. Try PNG instead.')),mime,.92)))}
 async function load(items){
  if(locked||!items.length)return;
  if(items.length!==1){status('crop','Choose one image.',true);return;}
  const f=items[0],heic=/\.hei[cf]$/i.test(f.name)||/^image\/hei[cf]$/i.test(f.type);
  if(!heic&&!/\.(?:jpe?g|png|webp|gif|avif|bmp)$/i.test(f.name)&&!/^image\/(?:jpeg|png|webp|gif|avif|bmp)$/i.test(f.type)){status('crop','Choose a JPG, PNG, WebP, or another supported photo file.',true);return}
  locked=true;state();status('crop','Opening image…');
  const url=URL.createObjectURL(heic&&!f.type?new Blob([f],{type:/\.heif$/i.test(f.name)?'image/heif':'image/heic'}):f);
  try{
   const im=new Image();await wait(new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src=url}));
   if(!im.naturalWidth||!im.naturalHeight||im.naturalWidth*im.naturalHeight>80_000_000)throw Error('This image is larger than 80 megapixels.');
   src={img:im,w:im.naturalWidth,h:im.naturalHeight,name:f.name};
   format.value=modes[f.type]?f.type:'image/png';$('cropInfo').textContent=f.name+' · '+src.w+' × '+src.h+' px';reset();
  }catch(e){status('crop',heic?'This browser couldn’t open the HEIC. Try Safari or convert it to JPG first.':e.message||'Couldn’t open this image.',true);}
  finally{URL.revokeObjectURL(url);locked=false;state()}
 }
 $('cropGo').onclick=async()=>{
  if(locked||!src)return;
  if(Object.entries(fields).some(([k,el])=>el.value!==String(crop[k]))&&!fromFields())return;
  const v={...crop},mime=format.value;
  try{PaperPhotoEngine.dimensions(v.w,v.h)}catch(e){status('crop','Crop a smaller area before exporting. '+e.message,true);return;}
  locked=true;state();revoke();status('crop','Creating image…');
  const can=document.createElement('canvas');can.width=v.w;can.height=v.h;
  try{
   const cx=can.getContext('2d',{alpha:mime!=='image/jpeg'});if(!cx)throw Error('Couldn’t create an image buffer.');
   E.draw(cx,src.img,src.w,src.h,t,v,1,1,mime==='image/jpeg');
   const b=await encode(can,mime);outURL=URL.createObjectURL(b);
   const a=document.createElement('a');a.download=base(src.name.replace(/\.[a-z0-9]+$/i,'')).slice(0,120)+'-cropped.'+modes[mime];a.href=outURL;a.textContent='Download '+a.download;$('cropOut').append(a);
   $('cropDownloadPreview').src=outURL;$('cropDownloadPreview').hidden=false;status('crop',v.w+' × '+v.h+' px exported. Original unchanged.');
  }catch(e){status('crop',e.message,true)}finally{can.width=can.height=1;locked=false;state()}
 };
 for(const [id,mode] of [['cropLeft','left'],['cropRight','right'],['cropFlipX','horizontal'],['cropFlipY','vertical']])$(id).onclick=()=>changeOrientation(mode);
 $('cropApply').onclick=fromFields;
 for(const el of Object.values(fields)){el.oninput=()=>{revoke();status('crop','Apply the pixel values to preview them.');};el.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();fromFields();}};}
 ratio.onchange=()=>{if(src){const z=d();update(E.ratioWithin(z.w,z.h,r()));}};
 format.onchange=()=>{revoke();status('crop');};
 $('cropReset').onclick=reset;$('addCrop').onclick=()=>picker.click();picker.onchange=()=>{const fs=Array.from(picker.files);picker.value='';void load(fs)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');void load(Array.from(e.dataTransfer.files));};
 $('cropDemo').onclick=async()=>{
  if(locked)return;const can=document.createElement('canvas');can.width=800;can.height=500;
  const ctx=can.getContext('2d');for(const [i,col] of ['#114f3c','#f5b960','#6674c3','#d77059'].entries()){const x=i%2*400,y=Math.floor(i/2)*250;ctx.fillStyle=col;ctx.fillRect(x,y,400,250);ctx.fillStyle='#fff';ctx.font='bold 29px sans-serif';ctx.fillText(['A · Top left','B · Top right','C · Bottom left','D · Bottom right'][i],x+44,y+136);}
  try{await load([new File([await encode(can,'image/png')],'crop-example.png',{type:'image/png'})]);}catch(e){status('crop',e.message,true);}
 };
 state();return {};
})();

'use strict';
const PaperImageMarks=(()=>{
 const types={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}, cap=(n,a,b)=>Math.max(a,Math.min(b,n));
 const supported=/\.(?:jpe?g|png|webp|gif|avif|bmp|hei[cf])$/i;
 function bounded(p,ms=15000){let t;return Promise.race([p,new Promise((_,bad)=>{t=setTimeout(()=>bad(Error('Image processing timed out. Try a smaller file.')),ms)})]).finally(()=>clearTimeout(t))}
 async function decode(f){
  const heic=/\.hei[cf]$/i.test(f.name)||/^image\/hei[cf]$/i.test(f.type);
  if(!supported.test(f.name)&&!/^image\/(?:jpeg|png|webp|gif|avif|bmp|hei[cf])$/i.test(f.type))throw Error('Choose a supported raster image.');
  const u=URL.createObjectURL(heic&&!f.type?new Blob([f],{type:'image/heic'}):f),im=new Image();
  try{
   await bounded(new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error(heic?'This browser cannot open that HEIC. Try JPG, PNG, or WebP.':'Couldn’t decode this image.'));im.src=u;}));
   const w=im.naturalWidth,h=im.naturalHeight;if(!w||!h||w*h>80_000_000)throw Error('Use an image with up to 80 megapixels.');
   // Snapshot animated inputs once, and keep the same orientation in preview and export.
   const dim=PaperPhotoEngine.fit(w,h),cv=document.createElement('canvas');cv.width=dim.w;cv.height=dim.h;
   const c=cv.getContext('2d');if(!c)throw Error('Image canvas unavailable.');
   c.imageSmoothingQuality='high';c.drawImage(im,0,0,dim.w,dim.h);
   return {canvas:cv,w:dim.w,h:dim.h,sourceW:w,sourceH:h,name:f.name,mime:f.type};
  }finally{URL.revokeObjectURL(u)}
 }
 function encode(cv,mime){return bounded(new Promise((ok,bad)=>cv.toBlob(b=>b&&b.type===mime?ok(b):bad(Error('This browser cannot export that format. Try PNG.')),mime,.92)))}
 function canvas(w,h){const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv}
 function blur(ctx,origin,q,power){
  // Clip in full-size output pixels. Blur a small working copy for a predictable
  // result and do not rely on CanvasRenderingContext2D.filter browser support.
  const x=Math.floor(q.x),y=Math.floor(q.y),w=Math.max(1,Math.ceil(q.x+q.w)-x),h=Math.max(1,Math.ceil(q.y+q.h)-y);
  const s=Math.min(1,240/Math.max(w,h)),W=Math.max(1,Math.round(w*s)),H=Math.max(1,Math.round(h*s));
  const tmp=canvas(W,H),g=tmp.getContext('2d',{willReadFrequently:true});g.drawImage(origin,x,y,w,h,0,0,W,H);
  const b=g.getImageData(0,0,W,H),d=b.data,a=new Float32Array(d.length),R=Math.max(1,Math.round(Math.max(W,H)*power/190));
  for(let j=0;j<d.length;j+=4){const alpha=d[j+3]/255;for(let k=0;k<3;k++)a[j+k]=d[j+k]*alpha;a[j+3]=d[j+3];}
  function pass(src,dst,w,h,stride,cross){
   const n=2*R+1;
   for(let y0=0;y0<h;y0++)for(let ch=0;ch<4;ch++){
    const start=y0*cross+ch;let sum=0;
    for(let k=-R;k<=R;k++)sum+=src[start+cap(k,0,w-1)*stride];
    for(let x0=0;x0<w;x0++){
     dst[start+x0*stride]=sum/n;
     sum+=src[start+cap(x0+R+1,0,w-1)*stride]-src[start+cap(x0-R,0,w-1)*stride];
    }
   }
  }
  const temp=new Float32Array(d.length),dest=new Float32Array(d.length);
  pass(a,temp,W,H,4,4*W);pass(temp,dest,H,W,4*W,4);
  for(let i=0;i<d.length;i+=4){const al=dest[i+3];for(let k=0;k<3;k++)d[i+k]=al>0?dest[i+k]*255/al:0;d[i+3]=al;}
  g.putImageData(b,0,0);ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.clearRect(x,y,w,h);ctx.imageSmoothingEnabled=true;ctx.drawImage(tmp,x,y,w,h);ctx.restore();
 }
 function stamp(c,w,h,o){
  const m=Math.min(w,h),d=Math.max(2,m*.045),vertical=o.at[0],horizontal=o.at[1];
  c.save();c.globalAlpha=o.opacity/100;
  const desired=m*o.size/100;
  let width,height,textSize;
  if(o.logo){
   const natural=o.logo.w/o.logo.h;const factor=Math.min(Math.max(1,w-2*d)/o.logo.w,Math.max(1,h-2*d)/o.logo.h,desired/o.logo.w);
   width=o.logo.w*factor;height=width/natural;
  }else{
   textSize=Math.max(.5,desired);
   c.font='bold '+textSize+'px system-ui,sans-serif';
   const measured=c.measureText(o.text).width;
   textSize*=Math.min(1,Math.max(1,w-2*d)/Math.max(1,measured),Math.max(1,h-2*d)/(textSize*1.25));
   c.font='bold '+textSize+'px system-ui,sans-serif';const metrics=c.measureText(o.text);
   width=metrics.width;height=Math.max(textSize, (metrics.actualBoundingBoxAscent||0)+(metrics.actualBoundingBoxDescent||0));
  }
  const x=horizontal==='l'?d:horizontal==='r'?w-d-width:(w-width)/2, y=vertical==='t'?d:vertical==='b'?h-d-height:(h-height)/2;
  if(o.logo)c.drawImage(o.logo.canvas,x,y,width,height);else{
   c.fillStyle=o.color;c.textBaseline='top';c.shadowColor='rgba(0,0,0,.31)';c.shadowBlur=Math.max(.5,m*.004);c.fillText(o.text,x,y);
  }
  c.restore();
 }
 function setup(kind){
  const isMask=kind==='mask', g=id=>$(kind+id), stage=g('Stage'),view=g('Canvas'),drop=g('Drop'),field=g('In'),format=g('Format');
  const ctx=view.getContext('2d');let src=null,logo=null,working=[],pending=null,locked=false,out=null,basePreview=null;
  function cfg(){const logoMode=g('MarkType').value==='logo';return {enabled:!logoMode||!!logo,text:g('Text').value.trim(),logo:logoMode?logo:null,opacity:+g('Opacity').value,size:+g('Size').value,at:g('Position').value,color:g('Color').value};}
  function current(){
   if(isMask)return working.length>0;
   const o=cfg();return o.enabled&&!!(o.logo||o.text);
  }
  function controls(){
   g('Work').hidden=!src;g('Add').disabled=g('Demo').disabled=locked;g('Go').disabled=locked||!src||!current();
   for(const id of (isMask?['Format','Mode','Strength','Color','X','Y','W','H','Apply']:['Format','MarkType','Text','Logo','Opacity','Size','Position','Color']))g(id).disabled=locked;
   if(isMask){g('Undo').disabled=locked||!working.length;g('Reset').disabled=g('Undo').disabled;g('BlurBox').hidden=g('Mode').value!=='blur';g('CoverBox').hidden=!g('BlurBox').hidden;}
   else{g('TextBox').hidden=g('MarkType').value==='logo';g('LogoBox').hidden=!g('TextBox').hidden;g('LogoName').textContent=logo?.name??'No logo selected.';}
  }
  function invalidate(){if(out)URL.revokeObjectURL(out);out=null;g('Out').replaceChildren();}
  function paint(c,baseImg,w,h,preview){
   c.clearRect(0,0,w,h);if(!preview&&format.value==='image/jpeg'){c.fillStyle='#fff';c.fillRect(0,0,w,h);}
   c.drawImage(baseImg,0,0,w,h);
   if(isMask){
    for(const mark of working){
     const q={x:mark.x*w,y:mark.y*h,w:mark.w*w,h:mark.h*h};
     if(mark.mode==='cover'){c.fillStyle=mark.color;c.fillRect(Math.floor(q.x),Math.floor(q.y),Math.ceil(q.x+q.w)-Math.floor(q.x),Math.ceil(q.y+q.h)-Math.floor(q.y));}
     else{
      blur(c,baseImg,q,mark.strength);
      // If blur overlaps an earlier cover, restore the opaque cover over it.
      // Export never exposes the underlying pixels in a covered rectangle.
     }
    }
    for(const mark of working.filter(m=>m.mode==='cover')){
     const x=Math.floor(mark.x*w),y=Math.floor(mark.y*h);
     c.fillStyle=mark.color;c.fillRect(x,y,Math.ceil((mark.x+mark.w)*w)-x,Math.ceil((mark.y+mark.h)*h)-y);
    }
    if(!preview&&format.value==='image/jpeg'){c.save();c.globalCompositeOperation='destination-over';c.fillStyle='#fff';c.fillRect(0,0,w,h);c.restore();}
   }else{const o=cfg();if(o.enabled&&(o.logo||o.text))stamp(c,w,h,o);}
  }
  function redraw(){if(src)paint(ctx,basePreview,view.width,view.height,true);}
  function change(){invalidate();status(kind);controls();redraw();}
  function prepare(){
   const k=Math.min(1,1150/Math.max(src.w,src.h)),w=Math.max(1,Math.round(src.w*k)),h=Math.max(1,Math.round(src.h*k));
   view.width=w;view.height=h;stage.style.maxWidth=Math.max(1,Math.min(780,470*w/h))+'px';
   basePreview=canvas(w,h);basePreview.getContext('2d').drawImage(src.canvas,0,0,w,h);
  }
  async function load(fs){
   if(locked||!fs.length)return;if(fs.length!==1){status(kind,'Choose one image.',true);return}
   locked=true;controls();status(kind,'Opening image…');
   try{
    src=await decode(fs[0]);working=[];pending=null;format.value=types[src.mime]?src.mime:'image/png';g('Info').textContent=src.name+' · '+src.w+' × '+src.h+' px';
    prepare();change();if(src.w!==src.sourceW||src.h!==src.sourceH)status(kind,'Large image was scaled down to fit the editor.');
   }catch(e){status(kind,e.message,true)}finally{locked=false;controls();}
  }
  if(isMask){
   const overlay=g('Overlay'), outline=g('Rect');
   function pos(e){const r=overlay.getBoundingClientRect();return{x:cap((e.clientX-r.left)/r.width,0,1),y:cap((e.clientY-r.top)/r.height,0,1)}}
   function rect(a,b){return{x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)}}
   function add(q){if(working.length>=30){status(kind,'Use up to 30 regions per image.',true);return}
    if(q.w*src.w<2||q.h*src.h<2){status(kind,'Choose an area at least 2 pixels wide and high.',true);return}
    working.push({...q,mode:g('Mode').value,color:g('Color').value,strength:+g('Strength').value});change();status(kind,working.length+' '+(working.length===1?'region':'regions')+' added.');
   }
   overlay.onpointerdown=e=>{if(!src||locked||pending||e.button!==0)return;e.preventDefault();pending={a:pos(e),id:e.pointerId};overlay.setPointerCapture(e.pointerId);};
   overlay.onpointermove=e=>{if(pending?.id!==e.pointerId)return;const q=rect(pending.a,pos(e));Object.assign(outline.style,{left:q.x*100+'%',top:q.y*100+'%',width:q.w*100+'%',height:q.h*100+'%'});outline.hidden=false;};
   overlay.onpointerup=e=>{if(pending?.id!==e.pointerId)return;const q=rect(pending.a,pos(e));pending=null;outline.hidden=true;if(q.w>0&&q.h>0)add(q);};
   overlay.onpointercancel=()=>{pending=null;outline.hidden=true;};
   g('Apply').onclick=()=>{if(!src||locked)return;const raw=['X','Y','W','H'].map(id=>g(id).value);const [x,y,w,h]=raw.map(a=>Number(a)/100);
    if(raw.some(a=>!a)||![x,y,w,h].every(Number.isFinite)||x<0||y<0||w<=0||h<=0||x+w>1.0000001||y+h>1.0000001){status(kind,'Enter percentages within the image, with width and height above zero.',true);return}
    add({x,y,w:Math.min(w,1-x),h:Math.min(h,1-y)});
   };
   g('Undo').onclick=()=>{if(!locked){working.pop();change();status(kind,'Last region removed.');}};
   g('Reset').onclick=()=>{if(!locked){working=[];change();status(kind,'All regions cleared.');}};
   g('Mode').onchange=controls;
  }else{
   for(const id of ['Text','Opacity','Size','Position','Color','MarkType'])g(id).oninput=change;
   g('Logo').onchange=async()=>{const f=g('Logo').files[0];g('Logo').value='';if(!f||locked)return;locked=true;controls();status(kind,'Opening logo…');
    try{logo=await decode(f);change();}catch(e){status(kind,e.message,true)}finally{locked=false;controls()}};
  }
  g('Go').onclick=async()=>{
   if(locked||!src||!current())return;locked=true;controls();invalidate();status(kind,'Creating a new image…');
   const cv=canvas(src.w,src.h),mime=format.value;
   try{
    paint(cv.getContext('2d'),src.canvas,src.w,src.h,false);const b=await encode(cv,mime);
    out=URL.createObjectURL(b);const a=document.createElement('a');a.href=out;a.download=base(src.name.replace(/\.[a-z0-9]+$/i,'')).slice(0,110)+(isMask?'-covered':'-watermarked')+'.'+types[mime];a.textContent='Download '+a.download;g('Out').append(a);
    status(kind,src.w+' × '+src.h+' px ready. Edits are part of the exported image. Original unchanged.');
   }catch(e){status(kind,e.message||'Couldn’t export this image.',true)}finally{cv.width=cv.height=1;locked=false;controls();}
  };
  g('Demo').onclick=async()=>{
   if(locked)return;const c=canvas(820,500),x=c.getContext('2d');
   const gradient=x.createLinearGradient(0,0,c.width,c.height);gradient.addColorStop(0,'#e9efdc');gradient.addColorStop(1,'#61a38a');x.fillStyle=gradient;x.fillRect(0,0,c.width,c.height);
   x.fillStyle='white';x.fillRect(100,92,620,310);x.fillStyle='#153c31';x.font='bold 39px sans-serif';x.fillText('Sample image',143,171);x.font='25px sans-serif';x.fillText('Private detail: TEST-01234',143,241);x.fillText('Reference number: QA-286',143,301);
   try{await load([new File([await encode(c,'image/png')],kind+'-example.png',{type:'image/png'})]);}catch(e){status(kind,e.message,true);}
  };
  g('Add').onclick=()=>field.click();field.onchange=()=>{const f=Array.from(field.files);field.value='';void load(f)};
  drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active');}};
  drop.ondragleave=()=>drop.classList.remove('active');drop.ondrop=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.remove('active');void load(Array.from(e.dataTransfer.files));}};
  format.onchange=change;controls();
 }
 setup('mask');setup('wmimg');
})();

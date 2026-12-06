'use strict';
const PaperAnnotate=(()=>{
 const preview=$('annDocument'),canvas=$('annCanvas'),overlay=$('annOverlay'),field=$('annotateIn'),drop=$('annotateDrop'),ns='http://www.w3.org/2000/svg';
 let file=null,page=1,marks=[],view=null,drag=null,job=null,revision=0,locked=false;
 const textTool=t=>t==='text'||t==='note';
 const colors={text:'#17614b',note:'#17614b',highlight:'#ffda42',arrow:'#c13436',box:'#c13436',ellipse:'#c13436'};
 const tool=()=>$('annTool').value;
 function updateTool(){const t=tool();$('annTextBox').hidden=$('annSizeBox').hidden=!textTool(t);$('annColor').value=colors[t];$('annHint').textContent=textTool(t)?'Type your text, then click on the page to place it.':'Drag on the page to place the '+({box:'rectangle',ellipse:'oval'}[t]??t)+'.';}
 function controlsAnn(){$('annWork').hidden=!file;$('annPrev').disabled=locked||page<=1;$('annNext').disabled=locked||page>=file?.pages;$('annUndo').disabled=locked||!marks.length;$('annotateGo').disabled=locked||!marks.length;$('annPage').disabled=$('addAnnotate').disabled=locked;$('annPage').max=file?.pages||1;$('annPage').value=page;$('annTotal').textContent='of '+(file?.pages??0);}
 function svg(tag,attrs,txt){const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(txt)e.textContent=txt;overlay.append(e);return e}
 function point(e){const r=overlay.getBoundingClientRect();return {x:Math.max(0,Math.min(view.width,(e.clientX-r.left)*view.width/r.width)),y:Math.max(0,Math.min(view.height,(e.clientY-r.top)*view.height/r.height))}}
 function rect(m){let x=Math.min(m.a.x,m.b.x),y=Math.min(m.a.y,m.b.y),w=Math.abs(m.a.x-m.b.x),h=Math.abs(m.a.y-m.b.y);return{x,y,w,h}}
 function arrows(a,b){const ang=Math.atan2(b.y-a.y,b.x-a.x),len=Math.min(13,Math.hypot(b.x-a.x,b.y-a.y)/3);return [ang-.48,ang+.48].map(t=>({x:b.x-Math.cos(t)*len,y:b.y-Math.sin(t)*len}))}
 function draw(m){
  const {a,b,t,c,size,text}=m;
  if(textTool(t)){if(t==='note'){svg('rect',{x:a.x,y:a.y,width:m.width+12,height:size+10,fill:'#fff5ba',stroke:c,'stroke-width':1});}
   const x=a.x+(t==='note'?6:0),y=a.y+size+(t==='note'?4:0);
   svg('text',{x,y,fill:c,'font-size':size,'font-family':'Arial, Helvetica, sans-serif'},text);return}
  if(t==='arrow'){for(const q of [a,...arrows(a,b)])svg('line',{x1:q.x,y1:q.y,x2:b.x,y2:b.y,stroke:c,'stroke-width':2,'stroke-linecap':'round'});return}
  const {x,y,w,h}=rect(m);
  if(t==='ellipse')svg('ellipse',{cx:x+w/2,cy:y+h/2,rx:w/2,ry:h/2,fill:'none',stroke:c,'stroke-width':2});
  else svg('rect',{x,y,width:w,height:h,fill:t==='highlight'?c:'none','fill-opacity':t==='highlight'?.35:0,stroke:t==='box'?c:'none','stroke-width':2});
 }
 function redraw(){overlay.replaceChildren();marks.filter(x=>x.page===page).forEach(draw);if(drag)draw(drag)}
 let renderSerial=Promise.resolve();
 function deadline(promise,limit,onTimeout){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>{onTimeout();reject(Error('Page preview timed out'));},limit)})]).finally(()=>clearTimeout(timer));}
 function show(i){if(!file||locked)return;page=i;view=null;drag=null;controlsAnn();const f=file,r=++revision;preview.hidden=true;$('annRetry').hidden=true;$('annPreviewStatus').textContent='Rendering page '+i+'…';job?.cancel();
  renderSerial=renderSerial.catch(()=>{}).then(async()=>{if(r!==revision)return;try{
   const doc=await deadline(PaperPreview.getDoc(f),18000,()=>PaperPreview.reset(f));const pg=await deadline(doc.getPage(i),18000,()=>PaperPreview.reset(f));if(r!==revision)return;
   const actual=pg.getViewport({scale:1}), scale=Math.min(1.7,1350/Math.max(actual.width,actual.height));
   const disp=pg.getViewport({scale});canvas.width=Math.ceil(disp.width);canvas.height=Math.ceil(disp.height);
   job=pg.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:disp});await deadline(job.promise,18000,()=>job?.cancel());
   if(r!==revision)return;view=actual;overlay.setAttribute('viewBox','0 0 '+view.width+' '+view.height);overlay.setAttribute('preserveAspectRatio','none');preview.hidden=false;redraw();$('annPreviewStatus').textContent='';
  }catch(e){if(r===revision){$('annPreviewStatus').textContent='Page '+i+' could not be previewed. Retry, choose another page, or try a different PDF.';$('annRetry').hidden=false;}}finally{job=null}});
 }
 function added(m){marks.push(m);clear('annotate');status('annotate',marks.length+' mark'+(marks.length===1?'':'s')+' added.');controlsAnn();redraw()}
 overlay.onpointerdown=e=>{
  if(!view||locked||e.button!==0)return;
  const t=tool(),a=point(e),c=$('annColor').value;
  if(textTool(t)){
   const text=$('annText').value.trim();if(!text){status('annotate','Enter text before placing it.',true);$('annText').focus();return}
   const size=Math.max(8,Math.min(48,Number($('annSize').value)||16)),ctx=canvas.getContext('2d');ctx.font=size+'px Arial';const width=ctx.measureText(text).width;
   if(a.x+width+(t==='note'?12:0)>view.width||a.y+size+(t==='note'?10:2)>view.height){status('annotate','Not enough room there. Choose a spot farther from the edge or use smaller text.',true);return}
   added({t,a,c,size,text,width,page,v:view});return;
  }
  overlay.setPointerCapture(e.pointerId);drag={t,a,b:a,c,page,v:view,id:e.pointerId};redraw();
 };
 overlay.onpointermove=e=>{if(drag&&e.pointerId===drag.id&&view){drag.b=point(e);redraw()}};
 overlay.onpointerup=e=>{if(!drag||e.pointerId!==drag.id||!view)return;const m=drag;drag=null;m.b=point(e);const q=rect(m);if(m.t==='arrow'?Math.hypot(q.w,q.h)>=4:q.w>=3&&q.h>=3)added(m);else redraw()};
 overlay.onpointercancel=()=>{drag=null;redraw()};
 async function loadAnn(files){if(locked||!files.length)return;if(files.length!==1){status('annotate','Choose one PDF.',true);return}
  locked=true;controlsAnn();status('annotate','Reading PDF…');
  try{const f=files[0],bytes=new Uint8Array(await f.arrayBuffer()),doc=await E.load(bytes);if(!doc.getPageCount())throw Error('empty');file={name:f.name,bytes,pages:doc.getPageCount()};marks=[];clear('annotate');$('annotateInfo').textContent=f.name+' · '+pages(file.pages);$('annotateName').value=base(f.name)+'-annotated.pdf';locked=false;status('annotate');show(1);}
  catch(e){status('annotate',/encrypted/i.test(String(e))?'Password-protected PDFs aren’t supported.':'Couldn’t read this PDF.',true);}
  finally{locked=false;controlsAnn()}
 }
 $('addAnnotate').onclick=()=>field.click();field.onchange=()=>{const f=Array.from(field.files);field.value='';void loadAnn(f)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');void loadAnn(Array.from(e.dataTransfer.files))};
 $('annPrev').onclick=()=>{if(page>1)show(page-1)};$('annNext').onclick=()=>{if(page<file.pages)show(page+1)};
 $('annPage').onchange=()=>{const n=Number($('annPage').value);if(Number.isInteger(n)&&n>=1&&n<=file.pages)show(n);else controlsAnn()};
 $('annUndo').onclick=()=>{if(!marks.length||locked)return;const m=marks.pop();clear('annotate');status('annotate','Last mark undone.');if(m.page!==page)show(m.page);else {controlsAnn();redraw()}};
 $('annRetry').onclick=()=>show(page);$('annTool').onchange=updateTool;$('annotateName').oninput=()=>{clear('annotate');status('annotate')};
 function boxOnPdf(v,q){const p=v.convertToPdfPoint(q.x,q.y),r=v.convertToPdfPoint(q.x+q.w,q.y+q.h);return{x:Math.min(p[0],r[0]),y:Math.min(p[1],r[1]),width:Math.abs(p[0]-r[0]),height:Math.abs(p[1]-r[1])}}
 function inputRgb(hex){return PDFLib.rgb(...[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255))}
 async function saveMark(doc,font,m){
  const {v,t,a,b,c,size,text}=m,p=doc.getPage(m.page-1),color=inputRgb(c),u=v.userUnit||1;
  const pxy=({x,y})=>{const [xx,yy]=v.convertToPdfPoint(x,y);return{x:xx,y:yy}};
  const line=(one,two)=>p.drawLine({start:pxy(one),end:pxy(two),thickness:2/u,color});
  if(t==='arrow'){for(const q of [a,...arrows(a,b)])line(q,b);return}
  if(textTool(t)){
   if(t==='note')p.drawRectangle({...boxOnPdf(v,{x:a.x,y:a.y,w:m.width+12,h:size+10}),color:PDFLib.rgb(1,.96,.73),borderColor:color,borderWidth:1/u});
   const x=a.x+(t==='note'?6:0),y=a.y+size+(t==='note'?4:0),rotation=PDFLib.degrees(v.rotation);
   let supported=true;try{font.encodeText(text)}catch{supported=false}
   if(supported){p.drawText(text,{...pxy({x,y}),size:size/u,font,color,rotate:rotation});return}
   const cv=document.createElement('canvas'),w=Math.ceil(m.width+4),h=Math.ceil(size*1.55);cv.width=w*2;cv.height=h*2;const ctx=cv.getContext('2d');ctx.scale(2,2);ctx.font=size+'px Arial';ctx.fillStyle=c;ctx.fillText(text,0,size);
   const image=await doc.embedPng(cv.toDataURL());p.drawImage(image,{...pxy({x,y:y-size+h}),width:w/u,height:h/u,rotate:rotation});return;
  }
  const q=boxOnPdf(v,rect(m));
  if(t==='ellipse'){p.drawEllipse({x:q.x+q.width/2,y:q.y+q.height/2,xScale:q.width/2,yScale:q.height/2,borderColor:color,borderWidth:2/u});return}
  p.drawRectangle({...q,...(t==='highlight'?{color,opacity:.35}:{borderColor:color,borderWidth:2/u})});
 }
 $('annotateGo').onclick=async()=>{if(locked||!file||!marks.length)return;locked=true;controlsAnn();clear('annotate');status('annotate','Saving annotations…');
  try{const doc=await E.load(file.bytes),font=await doc.embedFont(PDFLib.StandardFonts.Helvetica);for(const m of marks)await saveMark(doc,font,m);const bytes=await doc.save({updateFieldAppearances:false});link('annotate',bytes,base($('annotateName').value)+'.pdf');status('annotate','Ready. '+marks.length+' mark'+(marks.length===1?'':'s')+' saved.')}
  catch(e){status('annotate','Couldn’t export the annotated copy.',true);}finally{locked=false;controlsAnn()}
 };
 async function demo(){if(locked)return;const d=await PDFLib.PDFDocument.create();for(const title of ['Annotate a sample document','Try a second page']){const p=d.addPage([565,590]);p.drawText(title,{x:45,y:525,size:27});p.drawText('Drag a highlight across this line.',{x:45,y:465,size:16});p.drawText('Use the empty space below for arrows, shapes, and notes.',{x:45,y:420,size:14});p.drawLine({start:{x:45,y:405},end:{x:520,y:405},thickness:1});}
  await loadAnn([new File([await d.save()],'annotation-example.pdf',{type:'application/pdf'})]);}
 updateTool();controlsAnn();return {demo};
})();

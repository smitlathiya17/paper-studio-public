'use strict';
const PaperFill=(()=>{
 const api=PaperFillEngine.create(PDFLib), overlay=$('fillOverlay'), pad=$('fillPad'), canvas=$('fillCanvas'), field=$('fillIn'), drop=$('fillDrop'), ink='#13242e';
 const ctx=pad.getContext('2d'), ns='http://www.w3.org/2000/svg';
 let file=null,page=1,view=null,locked=false,marks=[],strokes=[],pen=null,armed=null,working=null,values=new Map(),fonts=null,pointer=null;
 void PDFLib.PDFDocument.create().then(async d=>fonts={typed:await d.embedFont(PDFLib.StandardFonts.TimesRomanItalic),text:await d.embedFont(PDFLib.StandardFonts.Helvetica)});
 function update(){
  $('fillWork').hidden=!file;$('fillPrev').disabled=locked||page<=1;$('fillNext').disabled=locked||!file||page>=file.n;
  $('fillPage').value=page;$('fillPage').max=file?.n??1;$('fillTotal').textContent='of '+(file?.n??0);
  for(const id of ['addFill','fillPage','fillMode','fillText','fillSize','fillClearPad','fillName'])$(id).disabled=locked;
  for(const input of $('fillFields').querySelectorAll('input,select,textarea'))input.disabled=locked;
  $('fillPlace').disabled=locked||!view;$('fillUndo').disabled=locked||!marks.length;
  $('fillApply').disabled=locked||!values.size;$('fillGo').disabled=locked||!(marks.length||values.size);
  $('fillPlace').setAttribute('aria-pressed',String(!!armed));$('fillPlace').textContent=armed?'Cancel placement':'Place on page';
  $('fillPreview').classList.toggle('placing',!!armed);overlay.tabIndex=armed?0:-1;
  $('fillPlaceHint').textContent=armed?'Click or tap the preview to choose a spot. Keyboard: use the arrow keys, then Enter.':'Pick a mark, then place it on the page.';
 }
 function svg(t,opts,txt){const x=document.createElementNS(ns,t);for(const [k,v] of Object.entries(opts))x.setAttribute(k,v);if(txt)x.textContent=txt;overlay.append(x);}
 function renderMarks(){overlay.replaceChildren();if(!view)return;
  for(const m of marks.filter(x=>x.page===page)){
   if(m.mode==='draw'){for(const s of m.strokes){
    const points=s.map(([x,y])=>[m.x+x*m.w,m.y+y*m.w]);
    if(points.length===1)svg('circle',{cx:points[0][0],cy:points[0][1],r:1,fill:ink});
    else svg('polyline',{points:points.map(p=>p.join(',')).join(' '),fill:'none',stroke:ink,'stroke-width':Math.max(1,Math.min(2.6,m.w/72)),'stroke-linecap':'round','stroke-linejoin':'round'});
   }}else svg('text',{x:m.x,y:m.y+m.size,fill:ink,'font-size':m.size,'font-family':m.mode==='typed'?'Times New Roman, serif':'Arial, sans-serif','font-style':m.mode==='typed'?'italic':'normal'},m.text);
  }
  if(armed&&pointer)svg('circle',{cx:pointer.x,cy:pointer.y,r:5,fill:'#e3f4eb',stroke:'#17614b','stroke-width':1.5});
 }
 function cancel(){armed=null;pointer=null;update();renderMarks();}
 function refreshMode(){const mode=$('fillMode').value;$('fillTyped').hidden=mode==='draw';$('fillDraw').hidden=mode!=='draw';$('fillSizeLabel').textContent=mode==='draw'?'Signature width (pt)':'Text size (pt)';const size=$('fillSize');size.min=mode==='draw'?30:8;size.max=mode==='draw'?360:96;size.value=mode==='draw'?150:mode==='text'?14:24;$('fillTyped').querySelector('label').textContent=mode==='text'?'Text to place':'Name to sign';cancel();}
 function redrawPad(){ctx.clearRect(0,0,pad.width,pad.height);ctx.strokeStyle=ink;ctx.fillStyle=ink;ctx.lineWidth=2.4;ctx.lineJoin='round';ctx.lineCap='round';
  for(const s of strokes){ctx.beginPath();if(s.length===1){ctx.arc(...s[0],1.2,0,Math.PI*2);ctx.fill();continue}ctx.moveTo(...s[0]);for(const pt of s.slice(1))ctx.lineTo(...pt);ctx.stroke()}
 }
 function position(e,el,w,h){const r=el.getBoundingClientRect();return {x:Math.max(0,Math.min(w,(e.clientX-r.left)*w/r.width)),y:Math.max(0,Math.min(h,(e.clientY-r.top)*h/r.height))}}
 pad.onpointerdown=e=>{if(locked||pen||e.button!==0||strokes.length>=80)return;e.preventDefault();const {x,y}=position(e,pad,pad.width,pad.height);pad.setPointerCapture(e.pointerId);pen={id:e.pointerId,p:[[x,y]]};strokes.push(pen.p);redrawPad()};
 pad.onpointermove=e=>{if(!pen||e.pointerId!==pen.id||pen.p.length>=120)return;const {x,y}=position(e,pad,pad.width,pad.height),[a,b]=pen.p.at(-1);if(Math.hypot(x-a,y-b)>=1.6){pen.p.push([x,y]);redrawPad()}};
 pad.onpointerup=e=>{if(pen?.id===e.pointerId){pad.onpointermove(e);pen=null}};
 pad.onpointercancel=()=>{pen=null};
 $('fillClearPad').onclick=()=>{strokes=[];pen=null;redrawPad();cancel()};
 function arming(){
  if(locked||!view)return;if(armed){cancel();return}
  const mode=$('fillMode').value, sz=$('fillSize'),s=Number(sz.value),min=Number(sz.min),max=Number(sz.max);
  if(!sz.value||!Number.isInteger(s)||s<min||s>max){status('fill','Enter a size from '+min+' to '+max+' pt.',true);return}
  if(mode==='draw'){
   const info=api.normalize(strokes);if(!info){status('fill','Draw your signature before placing it.',true);return}
   armed={mode,w:s,h:s*info.h+3,strokes:info.strokes};
  }else{
   const text=$('fillText').value.trim();if(!text){status('fill',mode==='typed'?'Enter your name first.':'Enter text first.',true);return}
   try{if(!fonts)throw Error();const w=fonts[mode].widthOfTextAtSize(text,s)+s*.2;armed={mode,w,h:s*1.25,size:s,text};}
   catch{status('fill','Use plain Latin characters, or switch to Drawn signature.',true);return}
  }
  if(armed.w+4>view.width||armed.h+4>view.height){cancel();status('fill','This mark is larger than the page. Reduce its size.',true);return}
  pointer={x:view.width*.2,y:view.height*.7};status('fill');update();renderMarks();overlay.focus({preventScroll:true});
 }
 function place(q){
  if(locked||!armed||!view)return;
  marks.push({...armed,x:Math.max(2,Math.min(q.x,view.width-armed.w-2)),y:Math.max(2,Math.min(q.y,view.height-armed.h-2)),page,v:view});
  clear('fill');status('fill','Mark placed on page '+page+'.');cancel();
 }
 overlay.onclick=e=>{if(view&&armed)place(position(e,overlay,view.width,view.height))};
 overlay.onkeydown=e=>{
  if(!armed||!pointer||!view)return;
  const step=e.shiftKey?25:5,d={ArrowRight:[step,0],ArrowLeft:[-step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
  if(e.key==='Enter'){e.preventDefault();place(pointer);$('fillPlace').focus()}
  else if(e.key==='Escape'){cancel();$('fillPlace').focus()}
  else if(d){e.preventDefault();pointer={x:Math.max(2,Math.min(view.width-armed.w-2,pointer.x+d[0])),y:Math.max(2,Math.min(view.height-armed.h-2,pointer.y+d[1]))};renderMarks();}
 };
 function buildFields(inputs,skipped){
  const root=$('fillFields');root.replaceChildren();$('fillApply').hidden=!inputs.length;
  $('fillFieldInfo').textContent=inputs.length?inputs.length+' fillable '+(inputs.length===1?'field.':'fields.')+(skipped?' Some fields are read-only or unsupported.':''):'No supported form fields detected. Use Text on page to fill blank areas.';
  inputs.forEach((v,i)=>{
   const label=document.createElement('label'),input=document.createElement(v.type==='text'?(v.multiline?'textarea':'input'):v.type==='check'||v.free?'input':'select');
   label.textContent=v.name;input.id='fillField'+i;label.htmlFor=input.id;
   if(v.type==='text'){if(!v.multiline)input.type='text';if(v.max!==undefined)input.maxLength=v.max;input.value=v.value;}
   else if(v.type==='check'){input.type='checkbox';input.checked=v.value;}
   else if(v.free){input.type='text';input.value=v.value;}
   else{for(const opt of ['',...v.options]){const op=document.createElement('option');op.value=opt;op.textContent=opt||'No selection';input.append(op)}input.value=v.value;}
   input.oninput=()=>{const value=v.type==='check'?input.checked:input.value;if(value===v.value)values.delete(v.name);else values.set(v.name,value);clear('fill');status('fill','Fields changed. Preview them or create the PDF.');update();};
   root.append(label,input);
  });
 }
 function within(p,action=()=>{}){let t;return Promise.race([p,new Promise((_,rej)=>{t=setTimeout(()=>{action();rej(Error('Preview timed out'));},18000)})]).finally(()=>clearTimeout(t))}
 async function show(){
  cancel();view=null;$('fillPreview').hidden=true;$('fillPreviewStatus').textContent='Rendering page '+page+'…';
  const f=working??file;
  try{
   const pdf=await within(PaperPreview.getDoc(f),()=>PaperPreview.reset(f)),p=await within(pdf.getPage(page));
   const v=p.getViewport({scale:1}),vp=p.getViewport({scale:Math.min(1.6,1150/Math.max(v.width,v.height))});
   canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);
   const t=p.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:vp});await within(t.promise,()=>t.cancel());
   view=v;overlay.setAttribute('viewBox','0 0 '+v.width+' '+v.height);overlay.setAttribute('preserveAspectRatio','none');$('fillPreview').hidden=false;$('fillPreviewStatus').textContent='';renderMarks();
  }catch{PaperPreview.reset(f);$('fillPreviewStatus').textContent='Couldn’t render this page. Try another page or a different PDF.'}
 }
 async function step(n){if(locked||!file)return;locked=true;page=n;update();try{await show()}finally{locked=false;update()}}
 async function load(items){if(locked||!items.length)return;if(items.length!==1){status('fill','Choose one PDF.',true);return}
  locked=true;update();status('fill','Reading PDF…');
  try{
   const f=items[0],bytes=new Uint8Array(await f.arrayBuffer()),doc=await E.load(bytes),n=doc.getPageCount();if(!n)throw Error('This PDF has no pages.');
   const {inputs,skipped}=api.inspect(doc);
   if(file)PaperPreview.reset(file);if(working)PaperPreview.reset(working);
   working=null;file={name:f.name,bytes,n};page=1;marks=[];values=new Map();strokes=[];pen=null;armed=null;
   redrawPad();clear('fill');$('fillName').value=base(f.name)+'-filled.pdf';$('fillInfo').textContent=f.name+' · '+pages(n);$('fillMode').value='typed';$('fillText').value='';refreshMode();buildFields(inputs,skipped);status('fill');await show();
  }catch(e){status('fill',/encrypted/i.test(String(e))?'Password-protected PDFs aren’t supported.':String(e.message||'Couldn’t read this PDF.'),true)}
  finally{locked=false;update()}
 }
 $('fillApply').onclick=async()=>{if(locked||!file)return;locked=true;update();status('fill','Updating field preview…');
  try{const next=values.size?{bytes:await api.make(await E.load(file.bytes),values,[])}:null;if(working)PaperPreview.reset(working);working=next;await show();status('fill','Field preview updated.');}
  catch(e){status('fill',e.message,true)}finally{locked=false;update()}
 };
 $('fillGo').onclick=async()=>{if(locked||!file||!(values.size||marks.length))return;
  locked=true;update();clear('fill');status('fill','Creating a new copy…');
  try{const out=await api.make(await E.load(file.bytes),values,marks);link('fill',out,base($('fillName').value)+'.pdf');status('fill','Filled copy ready. Original PDF unchanged.');}
  catch(e){status('fill',e.message||'Couldn’t export this PDF.',true)}finally{locked=false;update()}
 };
 $('fillMode').onchange=refreshMode;$('fillPlace').onclick=arming;
 $('fillUndo').onclick=()=>{if(locked||!marks.length)return;const m=marks.pop();clear('fill');cancel();status('fill','Removed the last mark.');if(m.page!==page)void step(m.page);};
 $('fillPrev').onclick=()=>void step(page-1);$('fillNext').onclick=()=>void step(page+1);
 $('fillPage').onchange=()=>{const n=Number($('fillPage').value);if(Number.isInteger(n)&&n>=1&&n<=file?.n)void step(n);else update()};
 $('fillName').oninput=()=>clear('fill');
 $('addFill').onclick=()=>field.click();field.onchange=()=>{const batch=Array.from(field.files);field.value='';void load(batch)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');void load(Array.from(e.dataTransfer.files))};
 async function demo(){
  if(locked)return;
  const doc=await PDFLib.PDFDocument.create(),p=doc.addPage([530,500]),form=doc.getForm();
  p.drawText('Sample pickup authorization',{x:40,y:437,size:24});p.drawText('Full name',{x:42,y:381,size:13});
  const name=form.createTextField('Full name');name.addToPage(p,{x:42,y:342,width:290,height:27});
  form.createCheckBox('I confirm the pickup').addToPage(p,{x:42,y:290,width:16,height:16});p.drawText('I confirm the pickup',{x:66,y:293,size:13});
  p.drawText('Pickup window',{x:42,y:244,size:13});const d=form.createDropdown('Pickup window');d.setOptions(['Morning','Afternoon']);d.addToPage(p,{x:42,y:208,width:160,height:24});
  p.drawLine({start:{x:42,y:110},end:{x:305,y:110},thickness:.8});p.drawText('Signature',{x:42,y:92,size:12});
  const q=doc.addPage([530,500]);q.drawText('Notes (no form fields on this page)',{x:40,y:437,size:21});q.drawLine({start:{x:42,y:350},end:{x:480,y:350},thickness:.8});
  await load([new File([await doc.save()],'fill-and-sign-example.pdf',{type:'application/pdf'})]);
 }
 refreshMode();return {demo};
})();

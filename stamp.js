'use strict';
const PaperStamp=(()=>{
 const field=$('stampIn'),drop=$('stampDrop'),preview=$('stampDocument'),svg=$('stampOverlay'),canvas=$('stampCanvas');
 let file=null,number=1,view=null,locked=false,rev=0,job=null,serial=Promise.resolve();
 const cfgIds=['numOn','numRange','numStart','numWhere','numFormat','markOn','markText','markRange','markWhere','markOpacity','markColor','markSize','stampName'];
 function controlsStamp(){for(const id of [...cfgIds,'addStamp','stampPage'])$(id).disabled=locked;$('stampWork').hidden=!file;$('stampGo').disabled=locked||!file||(!$('numOn').checked&&!$('markOn').checked);$('stampNext').disabled=locked||!file||number>=file.n;$('stampPrev').disabled=locked||number<=1;$('stampPage').value=number;$('stampPage').max=file?.n??1;$('stampTotal').textContent='of '+(file?.n??0)}
 function range(id){const v=$(id).value.trim();return v?[...new Set(E.parseRanges(v,file.n).flat())].sort((a,b)=>a-b):Array.from({length:file.n},(_,i)=>i)}
 function settings(){
  let nums=[],mark=[],start=1,text='',opacity=1,markSize=null;
  if($('numOn').checked){try{nums=range('numRange')}catch(e){throw Error('Page numbers: '+e.message)}start=Number($('numStart').value);if(!$('numStart').value||!Number.isInteger(start)||start<0||start>999999)throw Error('Enter a first number from 0 to 999999.')}
  if($('markOn').checked){try{mark=range('markRange')}catch(e){throw Error('Watermark: '+e.message)}text=$('markText').value.trim();if(!text)throw Error('Enter the watermark text.');
   const size=$('markSize');if(size.validity.badInput||size.value!==''&&(!Number.isInteger(Number(size.value))||Number(size.value)<6||Number(size.value)>300))throw Error('Enter a watermark font size from 6 to 300 pt, or leave it blank for Auto.');markSize=size.value===''?null:Number(size.value);
   opacity=Number($('markOpacity').value)/100;if(opacity<.05||opacity>1||!Number.isFinite(opacity))throw Error('Enter an opacity from 5% to 100%.');}
  return {nums,mark,start,text,opacity,markSize,numWhere:$('numWhere').value,numFormat:$('numFormat').value,markWhere:$('markWhere').value,markColor:$('markColor').value};
 }
 function layout(v,text,where,sz,color,opacity,measure,exact=false){
  const w=v.width,h=v.height,edge=Math.max(2,Math.min(32,w*.07,h*.07)),tilt=where==='diag'?-Math.min(48,Math.atan2(h,w)*180/Math.PI):0;
  const angle=tilt*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
  const natural=Math.max(1,measure(text,1));
  const size=exact?sz:Math.max(.25,Math.min(sz,(w-2*edge)/(natural*Math.abs(cos)+Math.abs(sin)),(h-2*edge)/(natural*Math.abs(sin)+Math.abs(cos))));
  const width=measure(text,size), clipped=width*Math.abs(cos)+size*Math.abs(sin)>w||width*Math.abs(sin)+size*Math.abs(cos)>h;
  if(where==='diag'||where==='mid'){return {text,size,color,opacity,clipped,tilt,x:w/2-cos*width/2-sin*size*.33,y:h/2-sin*width/2+cos*size*.33};}
  return {text,size,color,opacity,clipped,tilt:0,x:where.endsWith('l')?edge:where.endsWith('r')?w-edge-width:(w-width)/2,y:where.startsWith('t')?edge+size:h-edge};
 }
 function overlays(v,i,cfg,measure){
  const ret=[];
  if(cfg.mark.includes(i)){const size=cfg.markWhere==='diag'||cfg.markWhere==='mid'?Math.min(65,Math.min(v.width,v.height)*.11):Math.min(25,Math.min(v.width,v.height)*.07);ret.push(layout(v,cfg.text,cfg.markWhere,cfg.markSize??size,cfg.markColor,cfg.opacity,measure,cfg.markSize!==null));}
  const rank=cfg.nums.indexOf(i);
  if(rank!==-1){const n=cfg.start+rank;const s=cfg.numFormat==='page'?'Page '+n:cfg.numFormat==='total'?n+' of '+(cfg.start+cfg.nums.length-1):String(n);ret.push(layout(v,s,cfg.numWhere,12,'#172823',1,measure));}
  return ret;
 }
 let previewFont=null;
 void PDFLib.PDFDocument.create().then(d=>d.embedFont(PDFLib.StandardFonts.Helvetica)).then(f=>{previewFont=f;redraw()}).catch(()=>{});
 const wctx=document.createElement('canvas').getContext('2d');
 function measure(t,size){if(previewFont)return previewFont.widthOfTextAtSize(t,size);wctx.font=(size*10)+'px Arial';return wctx.measureText(t).width/10}
 function redraw(){svg.replaceChildren();if(!view||!file)return;let cfg;try{cfg=settings()}catch(e){$('stampPreviewStatus').textContent=e.message;return}
  let labels;try{labels=overlays(view,number-1,cfg,measure)}catch{$('stampPreviewStatus').textContent='This watermark uses characters not yet supported.';return}
  for(const p of labels){const t=document.createElementNS('http://www.w3.org/2000/svg','text');for(const [k,v] of Object.entries({x:p.x,y:p.y,fill:p.color,opacity:p.opacity,'font-size':p.size,'font-family':'Arial, Helvetica, sans-serif',transform:'rotate('+p.tilt+' '+p.x+' '+p.y+')'}))t.setAttribute(k,v);t.textContent=p.text;svg.append(t)}
  $('stampPreviewStatus').textContent=labels.some(p=>p.clipped)?'This size may clip on the page. Try a smaller size or Auto.':labels.length?'Preview of selected marks.':'This page is outside the selected ranges.';
 }
 function changed(){clear('stamp');status('stamp');$('numOptions').hidden=!$('numOn').checked;$('markOptions').hidden=!$('markOn').checked;controlsStamp();redraw()}
 function show(i){if(!file||locked)return;number=i;controlsStamp();job?.cancel();const stampRev=++rev,f=file;view=null;preview.hidden=true;$('stampPreviewStatus').textContent='Rendering page '+i+'…';
  serial=serial.catch(()=>{}).then(async()=>{if(stampRev!==rev)return;try{const pg=await (await PaperPreview.getDoc(f)).getPage(i);if(stampRev!==rev)return;const v=pg.getViewport({scale:1}),d=pg.getViewport({scale:Math.min(1.5,1000/Math.max(v.width,v.height))});canvas.width=Math.ceil(d.width);canvas.height=Math.ceil(d.height);job=pg.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:d});await job.promise;if(stampRev!==rev)return;view=v;preview.hidden=false;svg.setAttribute('viewBox','0 0 '+v.width+' '+v.height);svg.setAttribute('preserveAspectRatio','none');redraw()}catch(e){if(stampRev===rev)$('stampPreviewStatus').textContent='Page preview unavailable. Try a different page.'}finally{job=null}});
 }
 async function load(items){if(locked||!items.length)return;if(items.length!==1){status('stamp','Choose one PDF.',true);return}
  locked=true;controlsStamp();status('stamp','Reading PDF…');
  try{const f=items[0],bytes=new Uint8Array(await f.arrayBuffer()),doc=await E.load(bytes);if(!doc.getPageCount())throw Error('empty');
   file={name:f.name,bytes,n:doc.getPageCount()};$('stampInfo').textContent=f.name+' · '+pages(file.n);$('stampName').value=base(f.name)+'-stamped.pdf';$('numRange').value=$('markRange').value=$('markSize').value='';locked=false;changed();show(1);
  }catch(e){status('stamp',/encrypted/i.test(String(e))?'Password-protected PDFs aren’t supported.':'Couldn’t read this PDF.',true)}
  finally{locked=false;controlsStamp()}
 }
 function paint(doc,page,v,p,font){
  const angle=PDFLib.degrees(v.rotation-p.tilt),u=v.userUnit||1,[x,y]=v.convertToPdfPoint(p.x,p.y);
  const color=PDFLib.rgb(...[1,3,5].map(i=>parseInt(p.color.slice(i,i+2),16)/255));
  page.drawText(p.text,{x,y,rotate:angle,color,opacity:p.opacity,font,size:p.size/u});
 }
 $('stampGo').onclick=async()=>{if(!file||locked)return;let cfg;
  try{cfg=settings();if(!cfg.nums.length&&!cfg.mark.length)throw Error('Turn on page numbers or watermark.')}catch(e){status('stamp',e.message,true);return}
  locked=true;controlsStamp();clear('stamp');status('stamp','Preparing PDF…');
  try{const doc=await E.load(file.bytes),font=await doc.embedFont(PDFLib.StandardFonts.Helvetica);if(cfg.mark.length){try{font.encodeText(cfg.text)}catch{throw Error('This watermark uses characters not yet supported. Use plain Latin text.');}}
   const pdf=await PaperPreview.getDoc(file),selected=[...new Set([...cfg.nums,...cfg.mark])].sort((a,b)=>a-b),fontMeasure=(t,s)=>font.widthOfTextAtSize(t,s);
   for(const i of selected){const v=(await pdf.getPage(i+1)).getViewport({scale:1});for(const p of overlays(v,i,cfg,fontMeasure))paint(doc,doc.getPage(i),v,p,font);}
   link('stamp',await doc.save({updateFieldAppearances:false}),base($('stampName').value)+'.pdf');status('stamp','Ready. '+cfg.nums.length+' numbered, '+cfg.mark.length+' watermarked. Original PDF unchanged.');
  }catch(e){status('stamp',String(e.message||'Couldn’t export this PDF.'),true)}finally{locked=false;controlsStamp()}
 };
 for(const id of cfgIds)$(id).addEventListener($(id).matches('select,input[type=checkbox]')?'change':'input',changed);
 $('stampPrev').onclick=()=>show(number-1);$('stampNext').onclick=()=>show(number+1);$('stampPage').onchange=()=>{const n=Number($('stampPage').value);if(file&&Number.isInteger(n)&&n>=1&&n<=file.n)show(n);else controlsStamp()};
 $('addStamp').onclick=()=>field.click();field.onchange=()=>{const q=Array.from(field.files);field.value='';void load(q)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');void load(Array.from(e.dataTransfer.files))};
 async function demo(){if(locked)return;const d=await PDFLib.PDFDocument.create();for(let i=1;i<=4;i++){const p=d.addPage([565,610]);p.drawText('Paper Studio | Sample page '+i,{x:42,y:550,size:22});p.drawText('Try numbering pages 2–4, or watermarking 1 and 3.',{x:42,y:500,size:15})}await load([new File([await d.save()],'numbering-example.pdf',{type:'application/pdf'})]);}
 controlsStamp();return {demo};
})();

'use strict';
const PaperTextUI=(()=>{
 const lib=PaperTextEngine.create(PDFLib), field=$('editIn'),drop=$('editDrop'),box=$('editReplacement'),canvas=$('editCanvas');
 let source=null,doc=null,page=1,fragments=[],chosen=null,changes=new Map(),locked=false,candidate=null,verified=null;
 const count=()=>Array.from(changes.values(),m=>m.size).reduce((a,b)=>a+b,0);
 function controls(){
  $('editWork').hidden=!source;
  for(const id of ['addEdit','editPage','editName','editApply','editReplacement'])$(id).disabled=locked;
  $('editPrev').disabled=locked||page<=1;$('editNext').disabled=locked||!source||page>=source.n;
  $('editPage').value=page;$('editPage').max=source?.n??1;$('editTotal').textContent='of '+(source?.n??0);
  $('editGo').disabled=locked||!count();$('editRevert').disabled=locked||chosen===null||!changes.get(page-1)?.has(chosen);
  for(const button of $('editChoices').children)button.disabled=locked;
  $('editChanges').textContent=count()?count()+(count()===1?' change applied.':' changes applied.'):'No changes applied.';
 }
 function select(id){chosen=id;const hit=fragments[id];$('editForm').hidden=!hit;if(hit)box.value=changes.get(page-1)?.get(id)??hit.value;
  for(const b of $('editChoices').children)b.setAttribute('aria-pressed',String(Number(b.dataset.run)===id));controls();}
 function list(id=null){
  const list=$('editChoices');list.replaceChildren();fragments=lib.inspect(doc,page-1).runs;
  for(const hit of fragments){const b=document.createElement('button');b.className='editChoice';b.dataset.run=hit.id;b.textContent=changes.get(page-1)?.get(hit.id)??hit.value;b.onclick=()=>select(hit.id);list.append(b)}
  $('editChoicesStatus').textContent=fragments.length?fragmentLabel():'Checking whether this page contains selectable text…';
  select(id);
 }
 function fragmentLabel(){return fragments.length+' editable '+(fragments.length===1?'fragment':'fragments')+'. Choose one to replace. Some lines are split into fragments.'}
 async function detect(){
  try{
   const pg=await within((await within(PaperPreview.getDoc(source),5000)).getPage(page),5000);
   const t=await within(pg.getTextContent(),5000),compact=s=>s.normalize('NFKC').replace(/\s/g,'');
   let readable=compact(t.items.map(x=>x.str??'').join(''));
   if(fragments.length){
    for(const r of fragments){const needle=compact(r.value),i=readable.indexOf(needle);if(i>=0)readable=readable.slice(0,i)+readable.slice(i+needle.length);}
    $('editChoicesStatus').textContent=fragmentLabel()+(readable?' Some other text on this page is read-only here.':'');
   }else if(readable){
    $('editChoicesStatus').textContent='Selectable text found, but this page uses a font or layout the editor can’t safely change yet.';
   }else{
    $('editChoicesStatus').textContent='No selectable text found. This may be a scan, an image, or text stored as shapes. OCR isn’t available here.';
   }
  }catch{if(!fragments.length)$('editChoicesStatus').textContent='Couldn’t check this page for selectable text.'}
 }
 function within(p,ms=18000){let t;return Promise.race([p,new Promise((_,rej)=>{t=setTimeout(()=>rej(Error('Preview timed out')),ms)})]).finally(()=>clearTimeout(t))}
 async function render(){
  $('editDocument').hidden=true;$('editPreviewStatus').textContent='Rendering page '+page+'…';
  const f=candidate??source;
  try{
   const pg=await within((await within(PaperPreview.getDoc(f))).getPage(page));
   const v=pg.getViewport({scale:1}),d=pg.getViewport({scale:Math.min(1.5,1050/Math.max(v.width,v.height))});
   canvas.width=Math.ceil(d.width);canvas.height=Math.ceil(d.height);
   const task=pg.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:d});
   try{await within(task.promise)}catch(e){task.cancel();throw e}
   $('editDocument').hidden=false;$('editPreviewStatus').textContent=candidate?'Preview of the edited PDF.':'Preview of the original PDF.';
  }catch{
   PaperPreview.reset(f);$('editPreviewStatus').textContent='Page preview unavailable. Select another page or reopen the PDF.';
  }
 }
 async function go(n){if(locked||!source)return;locked=true;page=n;controls();list();try{await Promise.all([render(),detect()])}finally{locked=false;controls()}}
 async function load(files){
  if(locked||!files.length)return;if(files.length!==1){status('edit','Choose one PDF.',true);return}
  locked=true;controls();status('edit','Reading PDF…');
  try{
   const file=files[0],bytes=new Uint8Array(await file.arrayBuffer()),parsed=await E.load(bytes),n=parsed.getPageCount();if(!n)throw Error('Empty PDF');
   if(source)PaperPreview.reset(source);if(candidate)PaperPreview.reset(candidate);
   source={name:file.name,n,bytes};doc=parsed;page=1;changes=new Map();candidate=null;verified=null;clear('edit');
   $('editInfo').textContent=file.name+' · '+pages(n);$('editCred').hidden=!lib.hasCredentials(doc);$('editName').value=base(file.name)+'-edited.pdf';
   list();status('edit');await Promise.all([render(),detect()]);
  }catch(e){status('edit',/encrypted/i.test(String(e))?'Password-protected PDFs aren’t supported.':'Couldn’t read this PDF.',true)}
  finally{locked=false;controls()}
 }
 async function apply(value){
  if(locked||chosen===null||!fragments[chosen])return;
  if(!lib.valid(value,fragments[chosen].allowed)){status('edit','Enter non-empty plain Latin text. Some characters may be missing from the original PDF font.',true);return}
  const target=chosen,index=page-1,existing=changes.get(index);
  if(value===(existing?.get(target)??fragments[target].value))return;
  locked=true;controls();clear('edit');status('edit','Applying replacement…');
  const next=new Map(changes),nextPage=new Map(existing);
  if(value===fragments[target].value)nextPage.delete(target);else nextPage.set(target,value);
  if(nextPage.size)next.set(index,nextPage);else next.delete(index);
  try{
   const updated=next.size?await lib.rewrite(await E.load(source.bytes),next):null;
   if(candidate)PaperPreview.reset(candidate);
   verified=updated;candidate=updated?{bytes:updated}:null;changes=next;list(target);await Promise.all([render(),detect()]);status('edit');
  }catch(e){status('edit',/revision history/.test(e.message)?e.message:'Couldn’t apply that replacement. The previous changes are unchanged.',true)}
  finally{locked=false;controls()}
 }
 $('editForm').onsubmit=e=>{e.preventDefault();void apply(box.value)};
 $('editRevert').onclick=()=>void apply(fragments[chosen]?.value);
 $('editGo').onclick=()=>{if(locked||!verified||!count())return;
  if(chosen!==null&&box.value!==(changes.get(page-1)?.get(chosen)??fragments[chosen].value)){status('edit','Apply the current replacement before creating the PDF.',true);return;}
  clear('edit');link('edit',verified,base($('editName').value)+'.pdf');status('edit','Edited copy ready. Your original PDF is unchanged.');
 };
 $('editName').oninput=()=>{clear('edit');status('edit');};
 $('editPrev').onclick=()=>void go(page-1);$('editNext').onclick=()=>void go(page+1);
 $('editPage').onchange=()=>{const n=Number($('editPage').value);if(Number.isInteger(n)&&n>=1&&n<=source?.n)void go(n);else controls()};
 $('addEdit').onclick=()=>field.click();field.onchange=()=>{const files=Array.from(field.files);field.value='';void load(files)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');void load(Array.from(e.dataTransfer.files))};
 async function demo(){
  if(locked)return;
  const d=await PDFLib.PDFDocument.create(),f=await d.embedFont(PDFLib.StandardFonts.Helvetica);
  for(let i=1;i<=2;i++){
   const p=d.addPage([565,490]);p.drawText('Delivery estimate | Page '+i,{x:42,y:410,size:25,font:f});
   p.drawText(i===1?'Delivery date: December 12':'Quantity: 18 units',{x:42,y:355,size:18,font:f});
  }
  await load([new File([await d.save()],'editable-example.pdf',{type:'application/pdf'})]);
 }
 controls();return {demo};
})();

'use strict';
const PaperWord=(()=>{
 const field=$('wordIn'),drop=$('wordDrop'),engine=PaperWordEngine;
 let file=null,locked=false;
 function update(){
  $('wordWork').hidden=!file;for(const id of ['addWord','wordRange','wordName'])$(id).disabled=locked;
  $('wordGo').disabled=locked||!file;
 }
 function change(){clear('word');status('word');update()}
 async function load(batch){
  if(locked||!batch.length)return;if(batch.length!==1){status('word','Choose one PDF.',true);return}
  locked=true;update();status('word','Reading PDF…');
  try{
   const f=batch[0],bytes=new Uint8Array(await f.arrayBuffer()),doc=await E.load(bytes),n=doc.getPageCount();if(!n)throw Error('This PDF has no pages.');
   if(file)PaperPreview.reset(file);
   file={name:f.name,bytes,n};$('wordInfo').textContent=f.name+' · '+pages(n);
   $('wordRange').value='';$('wordName').value=base(f.name)+'.docx';change();
  }catch(e){status('word',/encrypted/i.test(String(e))?'Password-protected PDFs aren’t supported.':'Couldn’t read this PDF.',true)}
  finally{locked=false;update()}
 }
 function deadline(p){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Text extraction timed out. Try again or choose fewer pages.')),20000)})]).finally(()=>clearTimeout(timer))}
 $('wordGo').onclick=async()=>{
  if(locked||!file)return;let seq;
  try{
   const r=$('wordRange').value.trim();
   if(!r&&file.n>100)throw Error('Choose a range of 100 pages or fewer per export.');
   seq=r?[...new Set(E.parseRanges(r,file.n).flat())].sort((a,b)=>a-b):Array.from({length:file.n},(_,i)=>i);
   if(seq.length>100)throw Error('Choose a range of 100 pages or fewer per export.');
  }catch(e){status('word',e.message,true);return}
  locked=true;update();clear('word');status('word','Opening PDF…');
  try{
   const pdf=await deadline(PaperPreview.getDoc(file)), selected=[];let chars=0;
   for(const i of seq){
    status('word','Extracting text from PDF page '+(i+1)+'…');
    const p=await deadline(pdf.getPage(i+1)),t=await deadline(p.getTextContent());
    const rows=engine.lines(t.items);chars+=rows.reduce((sum,q)=>sum+q.text.length,0);
    if(chars>1_000_000)throw Error('Too much text for one export. Choose fewer pages.');
    selected.push({number:i+1,rows});
   }
   const missing=selected.filter(p=>!p.rows.length).map(p=>p.number);
   const blob=await engine.docx(selected,PaperZip.zip);
   const name=base($('wordName').value.replace(/\.docx$/i,'')).slice(0,125)+'.docx';
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.textContent='Download '+name;$('wordOut').append(a);
   const sample=missing.slice(0,15).join(', ')+(missing.length>15?', …':'');
   status('word','Editable Word document ready.'+(missing.length?' No selectable text on PDF '+(missing.length===1?'page ':'pages ')+sample+'. Those pages are marked in the Word file.':''));
  }catch(e){if(/timed out/.test(e.message))PaperPreview.reset(file);status('word',e.message||'Couldn’t convert this PDF.',true)}finally{locked=false;update()}
 };
 $('addWord').onclick=()=>field.click();field.onchange=()=>{const b=Array.from(field.files);field.value='';void load(b)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');void load(Array.from(e.dataTransfer.files))};
 $('wordRange').oninput=change;$('wordName').oninput=change;
 async function demo(){
  if(locked)return;const doc=await PDFLib.PDFDocument.create(),font=await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  for(const [title,body] of [['Sample agenda',['Meeting date: January 5','Bring the updated sales report.']],['Next steps',['Send the résumé & briefing notes.','Costs are less than $500.']]]){
   const p=doc.addPage([445,560]);p.drawText(title,{x:42,y:495,font,size:25});
   body.forEach((line,j)=>p.drawText(line,{x:42,y:452-j*23,font,size:13}));
  }
  await load([new File([await doc.save()],'pdf-to-word-example.pdf',{type:'application/pdf'})]);
 }
 update();return {demo};
})();

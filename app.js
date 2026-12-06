'use strict';
const $=id=>document.getElementById(id), E=PaperEngine.create(PDFLib.PDFDocument);
const queue=[];let sequence=[],moving=null,dragging=null,custom=false;let source=null,busy=false,current='merge';
function status(kind,msg='',err=false){const el=$(kind+'Status');el.textContent=msg;el.classList.toggle('error',err)}
function controls(){ $('mergeGo').disabled=busy||queue.length<2;$('splitGo').disabled=busy||!source; for(const id of ['addMerge','addSplit','demo']) $(id).disabled=busy; }
function clear(kind){const out=$(kind+'Out'); for(const a of out.querySelectorAll('a'))URL.revokeObjectURL(a.href);out.replaceChildren();}
function link(kind,bytes,name){const el=document.createElement('a');el.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));el.download=name;el.textContent='Download '+name;$(kind+'Out').append(el)}
function base(name){return name.replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').trim()||'document';}
function pages(n){return n+' '+(n===1?'page':'pages');}
function setTab(mode){current=mode;for(const [k,b] of [['merge','toMerge'],['split','toSplit'],['organize','toOrganize'],['compress','toCompress'],['annotate','toAnnotate'],['stamp','toStamp'],['edit','toEdit'],['fill','toFill'],['image','toImage'],['word','toWord']]){$(k).hidden=k!==mode;$(b).setAttribute('aria-pressed',String(k===mode))}}
$('toMerge').onclick=()=>setTab('merge');$('toSplit').onclick=()=>setTab('split');$('toOrganize').onclick=()=>setTab('organize');$('toCompress').onclick=()=>setTab('compress');$('toAnnotate').onclick=()=>setTab('annotate');$('toStamp').onclick=()=>setTab('stamp');$('toEdit').onclick=()=>setTab('edit');$('toFill').onclick=()=>setTab('fill');$('toImage').onclick=()=>setTab('image');$('toWord').onclick=()=>setTab('word');
function renderQueue(){const list=$('fileList');list.replaceChildren();queue.forEach((v,i)=>{
 const li=document.createElement('li'), label=document.createElement('span'), buttons=document.createElement('div');label.className='fn';label.textContent=(i+1)+'. '+v.name+' · '+pages(v.doc.getPageCount());buttons.className='rowBtns';
 for(const [word,blocked,change] of [['Move up',i===0,()=>[queue[i-1],queue[i]]=[queue[i],queue[i-1]]],['Move down',i===queue.length-1,()=>[queue[i],queue[i+1]]=[queue[i+1],queue[i]]],['Remove',false,()=>queue.splice(i,1)]]){
  const b=document.createElement('button');b.textContent=word;b.setAttribute('aria-label',word+' '+v.name);b.disabled=blocked||busy||(custom&&word!=='Remove');b.onclick=()=>{if(busy)return;change();closeMove();if(word==='Remove'){sequence=sequence.filter(x=>x.file!==v)}else sequence=queue.flatMap(cards);clear('merge');status('merge');renderQueue();renderPages();controls()};buttons.append(b)}
 li.append(label,buttons);list.append(li);
});$('countMerge').textContent=queue.length?queue.length+' PDFs · '+pages(queue.reduce((s,v)=>s+v.doc.getPageCount(),0)):''}
async function accept(kind,files){if(busy||!files.length)return;if(kind==='split'&&files.length!==1){status(kind,'Choose one PDF for split or extract.',true);return}
 busy=true;if(kind==='merge')closeMove();controls();clear(kind);status(kind,'Reading PDFs…');const errors=[];
 if(kind==='split'){source=null;PaperPreview.clear($('splitPages'));$('splitInfo').textContent='';$('ranges').value=''}
 try{for(const f of files){try{const bytes=new Uint8Array(await f.arrayBuffer());const doc=await E.load(bytes);if(!doc.getPageCount())throw Error('empty');const v={name:f.name,doc,bytes};if(kind==='merge'){queue.push(v);sequence.push(...cards(v))}else{source=v;$('splitInfo').textContent=v.name+' · '+pages(doc.getPageCount());$('ranges').placeholder=doc.getPageCount()===1?'1':'1–'+doc.getPageCount();}}catch(e){errors.push(f.name+': '+(/encrypted/i.test(String(e))?'password-protected PDFs aren’t supported.':'couldn’t read this PDF.'));}}
 status(kind,errors.join('\n'),!!errors.length);}finally{busy=false;renderQueue();controls();if(kind==='merge')renderPages();else renderSplitPreviews();}
}
for(const kind of ['merge','split']){const cap=kind[0].toUpperCase()+kind.slice(1), el=$(kind+'Drop'), f=$(kind+'In');$('add'+cap).onclick=()=>f.click();f.onchange=()=>{const items=Array.from(f.files);f.value='';void accept(kind,items)};
 el.ondragover=e=>{e.preventDefault();el.classList.add('active')};el.ondragleave=()=>el.classList.remove('active');el.ondrop=e=>{e.preventDefault();el.classList.remove('active');void accept(kind,Array.from(e.dataTransfer.files))};
}
document.querySelectorAll('[name=mode]').forEach(x=>x.onchange=()=>{$('rangeArea').hidden=x.value==='each';clear('split');status('split')});
$('ranges').oninput=()=>{clear('split');status('split')};$('mergeName').oninput=()=>{clear('merge');status('merge')};
$('mergeGo').onclick=async()=>{if(busy||queue.length<2)return;busy=true;controls();clear('merge');status('merge','Merging PDFs…');try{const ordered=E.bundle(sequence);link('merge',await E.combine(ordered),base($('mergeName').value||'merged')+'.pdf');status('merge','Ready. Your merged PDF contains '+pages(ordered.reduce((s,v)=>s+v.pages.length,0))+'.')}catch(e){clear('merge');status('merge','Export failed. Try smaller PDFs.',true)}finally{busy=false;controls()}};
$('splitGo').onclick=async()=>{if(busy||!source)return;const n=source.doc.getPageCount(),mode=document.querySelector('[name=mode]:checked').value, name=base(source.name);clear('split');let groups;try{groups=mode==='each'?source.doc.getPageIndices().map(i=>[i]):E.parseRanges($('ranges').value,n);if(mode==='one')groups=[groups.flat()];if(groups.length>200)throw Error('Create up to 200 PDFs at a time. Use ranges for larger files.');}catch(e){status('split',e.message,true);return}
 busy=true;controls();status('split','Creating PDFs…');try{for(const [i,g] of groups.entries()){const ext=mode==='one'?'selected':mode==='each'?'page-'+(g[0]+1):'part-'+(i+1)+'-p'+(g[0]+1)+(g.length>1?'-'+(g.at(-1)+1):'');link('split',await E.combine([{doc:source.doc,pages:g}]),name+'-'+ext+'.pdf')}status('split','Ready. Created '+groups.length+' PDF'+(groups.length===1?'':'s')+'.')}catch(e){clear('split');status('split','Export failed. Try a smaller page range.',true)}finally{busy=false;controls()}};
$('demo').onclick=async()=>{if(busy)return;const kind=current;if(kind==='organize')return PaperOrganize.demo();if(kind==='compress')return PaperCompress.demo();if(kind==='annotate')return PaperAnnotate.demo();if(kind==='stamp')return PaperStamp.demo();if(kind==='edit')return PaperTextUI.demo();if(kind==='fill')return PaperFill.demo();if(kind==='image')return PaperImage.demo();if(kind==='word')return PaperWord.demo();const generated=[]; for(const [name,labels] of [['example-a.pdf',['A1','A2','A3','A4']],['example-b.pdf',['B1','B2','B3']]]){const doc=await PDFLib.PDFDocument.create();for(const label of labels)doc.addPage([450,580]).drawText('Paper Studio example • '+label,{x:45,y:490,size:23});generated.push(new File([await doc.save()],name,{type:'application/pdf'}));}if(kind==='merge'){queue.length=0;sequence=[];custom=false;closeMove();await accept(kind,generated)}else{await accept(kind,[generated[0]]);$('ranges').value='1, 3';}};
function cards(file){return file.doc.getPageIndices().map(index=>({file,index}))}
function nameOf(card){return card.file.name+' · Page '+(card.index+1)}
function closeMove(){moving=null;$('moveBox').hidden=true;$('moveError').textContent='';}
function openMove(card){moving=card;const box=$('moveBox'),sel=$('moveTarget');$('moveLabel').textContent='Move '+nameOf(card);sel.replaceChildren();const option=(value,text)=>{const o=document.createElement('option');o.value=value;o.textContent=text;sel.append(o)};option('','Choose a destination');sequence.forEach((target,i)=>{if(target!==card)option(String(i),'Before #'+(i+1)+' · '+nameOf(target))});option('end','End of document');$('movePos').value='';$('movePos').max=sequence.length;$('moveError').textContent='';box.hidden=false;sel.focus();}
function move(card,position){if(busy)return;const from=sequence.indexOf(card);sequence=E.move(sequence,from,position);custom=true;closeMove();clear('merge');status('merge');$('pageStatus').textContent=nameOf(card)+' moved to position '+position+'.';renderQueue();renderPages();const b=$('mergePages').children[position-1]?.querySelector('button');if(b)b.focus({preventScroll:true});}
$('moveTarget').onchange=()=>{$('movePos').value=''};$('movePos').oninput=()=>{$('moveTarget').value=''};
$('applyMove').onclick=()=>{if(!moving||busy)return;const from=sequence.indexOf(moving),raw=$('movePos').value,sel=$('moveTarget').value;let target=raw?Number(raw):sel==='end'?sequence.length:sel!==''?E.before(sequence,from,Number(sel)):NaN;if(!Number.isInteger(target)||target<1||target>sequence.length){$('moveError').textContent='Choose a page or enter a position from 1 to '+sequence.length+'.';return}move(moving,target)};
$('cancelMove').onclick=()=>{const i=sequence.indexOf(moving);closeMove();$('mergePages').children[i]?.querySelector('button')?.focus()};
$('resetPages').onclick=()=>{if(busy)return;sequence=queue.flatMap(cards);custom=false;closeMove();clear('merge');status('merge');$('pageStatus').textContent='Page order reset to file order.';renderQueue();renderPages()};
function renderTiles(el,items,editable){PaperPreview.clear(el);items.forEach((card,i)=>{const tile=document.createElement('article'),top=document.createElement('div'),p=document.createElement('span'),thumb=document.createElement('div'),origin=document.createElement('span');tile.className='tile';top.className='tiletop';p.className='pos';p.textContent=(editable?'Output ':'Page ')+(i+1);thumb.className='thumb';origin.className='origin';origin.textContent=editable?nameOf(card):card.file.name;top.append(p);tile.append(top,thumb,origin);el.append(tile);PaperPreview.attach(thumb,card.file,card.index);
 if(editable){const grip=document.createElement('span'),b=document.createElement('button');grip.className='grip';grip.textContent='⠿';grip.setAttribute('aria-hidden','true');top.append(grip);b.textContent='Move…';b.setAttribute('aria-label','Move '+nameOf(card));b.onclick=()=>{if(!busy)openMove(card)};tile.append(b);tile.draggable=true;
 tile.ondragstart=e=>{if(busy){e.preventDefault();return}dragging=card;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(i))};
 tile.ondragover=e=>{if(dragging&&dragging!==card){e.preventDefault();e.dataTransfer.dropEffect='move';tile.classList.add('mark')}};
 tile.ondragleave=e=>{if(!tile.contains(e.relatedTarget))tile.classList.remove('mark')};
 tile.ondrop=e=>{e.preventDefault();tile.classList.remove('mark');if(dragging&&dragging!==card){const from=sequence.indexOf(dragging),to=sequence.indexOf(card);move(dragging,E.before(sequence,from,to))}dragging=null};
 tile.ondragend=()=>{dragging=null;el.querySelectorAll('.mark').forEach(t=>t.classList.remove('mark'))};
 }});}
function renderPages(){$('pageWork').hidden=!sequence.length;$('resetPages').hidden=!custom;renderTiles($('mergePages'),sequence,true)}
function renderSplitPreviews(){renderTiles($('splitPages'),source?cards(source):[],false)}
renderQueue();controls();

const studioWorkspaces={suitePDF:'pdfWorkspace',suitePhotos:'photosWorkspace',suiteUtilities:'utilitiesWorkspace'};
function suite(selected){
 for(const [button,pane] of Object.entries(studioWorkspaces)){
  $(pane).hidden=button!==selected;
  $(button).setAttribute('aria-pressed',String(button===selected));
 }
}
for(const button of Object.keys(studioWorkspaces))$(button).onclick=()=>suite(button);

const imageTools=['Resize','Crop','Pdf','Mask','Mark','Meta','Batch','Ocr'];
function imageTool(kind){
 for(const tool of imageTools){
  const active=kind===tool;
  $('img'+tool+'Pane').hidden=!active;
  $('img'+tool+'Tab').setAttribute('aria-pressed',String(active));
 }
}
for(const tool of imageTools)$('img'+tool+'Tab').onclick=()=>imageTool(tool);

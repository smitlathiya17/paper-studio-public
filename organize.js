'use strict';
const PaperOrganize=(()=>{
 let file=null,list=[],history=[],locked=false,serial=0,drag=null;
 const panel=$('organizePages');
 function controlsOrg(){for(const id of ['addOrganize','orgUndo','orgReset','organizeGo'])$(id).disabled=locked||(id!=='addOrganize'&&(!file||((id==='orgUndo'||id==='orgReset')&&!history.length)));$('organizeName').disabled=locked;}
 function original(){return file.doc.getPageIndices().map(index=>({id:++serial,index,turn:0}));}
 function apply(next,note,focus,action){if(locked)return;history.push(list);list=next;clear('organize');draw(focus,action);status('organize',note);}
 function moveOrg(from,to,action='Move left'){const pg=list[from];apply(E.move(list,from,to),'Moved original page '+(pg.index+1)+' to position '+to+'.',pg.id,action);}
 function draw(focus,action){
  PaperPreview.clear(panel);$('organizeWork').hidden=!file;if(!file){controlsOrg();return}
  $('organizeInfo').textContent=file.name+' · '+pages(list.length);
  list.forEach((pg,i)=>{
   const el=document.createElement('article'),pos=document.createElement('div'),thumb=document.createElement('div'),info=document.createElement('div'),actions=document.createElement('div');
   el.className='tile';el.draggable=!locked;el.dataset.pageId=pg.id;
   pos.className='pos';pos.textContent='Output '+(i+1);thumb.className='thumb';info.className='origin';info.textContent='Original page '+(pg.index+1)+(pg.turn?' · '+pg.turn+'°':'');
   actions.className='orgactions';const act=(label,disabled,fn)=>{const b=document.createElement('button');b.textContent=label;b.dataset.action=label;b.disabled=disabled||locked;b.setAttribute('aria-label',label+' output page '+(i+1));if(label==='Delete')b.className='remove';b.onclick=fn;actions.append(b)};
   act('Move left',i===0,()=>moveOrg(i,i,'Move left'));act('Move right',i===list.length-1,()=>moveOrg(i,i+2,'Move right'));
   act('Rotate left',false,()=>apply(list.map(x=>x===pg?{...x,turn:(x.turn+270)%360}:x),'Page rotated left.',pg.id,'Rotate left'));
   act('Rotate right',false,()=>apply(list.map(x=>x===pg?{...x,turn:(x.turn+90)%360}:x),'Page rotated right.',pg.id,'Rotate right'));
   act('Duplicate',false,()=>{const clone={...pg,id:++serial};apply([...list.slice(0,i+1),clone,...list.slice(i+1)],'Page duplicated.',clone.id,'Duplicate')});
   act('Delete',list.length<=1,()=>apply(list.filter(x=>x!==pg),'Page removed from the output.',(list[i+1]??list[i-1])?.id,'Delete'));
   el.append(pos,thumb,info,actions);panel.append(el);PaperPreview.attach(thumb,file,pg.index,pg.turn);
   el.ondragstart=e=>{if(locked){e.preventDefault();return}drag=pg.id;e.dataTransfer.setData('text/plain',String(pg.id));e.dataTransfer.effectAllowed='move'};
   el.ondragover=e=>{if(drag!==null&&drag!==pg.id){e.preventDefault();e.dataTransfer.dropEffect='move';el.classList.add('mark')}};
   el.ondragleave=e=>{if(!el.contains(e.relatedTarget))el.classList.remove('mark')};
   el.ondrop=e=>{if(drag===null)return;e.preventDefault();el.classList.remove('mark');const from=list.findIndex(x=>x.id===drag);drag=null;if(from>=0&&from!==i)moveOrg(from,E.before(list,from,i));};
   el.ondragend=()=>{drag=null;panel.querySelectorAll('.mark').forEach(x=>x.classList.remove('mark'))};
  });
  controlsOrg();if(focus){const tile=panel.querySelector('[data-page-id="'+focus+'"]');const btn=Array.from(tile?.querySelectorAll('button')??[]).find(b=>b.dataset.action===action&&!b.disabled)??tile?.querySelector('button:not(:disabled)');btn?.focus({preventScroll:true})}
 }
 async function loadOrg(items){if(locked||!items.length)return;if(items.length!==1){status('organize','Choose a single PDF.',true);return}
  locked=true;controlsOrg();status('organize','Reading PDF…');
  try{const f=items[0],bytes=new Uint8Array(await f.arrayBuffer()),doc=await E.load(bytes);if(!doc.getPageCount())throw Error('empty');
   clear('organize');file={name:f.name,doc,bytes};list=original();history=[];$('organizeName').value=base(f.name)+'-organized.pdf';status('organize','')
  }catch(e){status('organize',/encrypted/i.test(String(e))?'Password-protected PDFs aren’t supported.':'Couldn’t read this PDF.',true)}
  finally{locked=false;draw()}
 }
 const field=$('organizeIn'),drop=$('organizeDrop');$('addOrganize').onclick=()=>field.click();
 field.onchange=()=>{const files=Array.from(field.files);field.value='';void loadOrg(files)};
 drop.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();drop.classList.add('active')}};
 drop.ondragleave=()=>drop.classList.remove('active');
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('active');void loadOrg(Array.from(e.dataTransfer.files))};
 $('orgUndo').onclick=()=>{if(locked||!history.length)return;list=history.pop();clear('organize');draw();status('organize','Last change undone.')};
 $('orgReset').onclick=()=>{if(!file||locked)return;list=original();history=[];clear('organize');draw();status('organize','Original page order and rotations restored.')};
 $('organizeName').oninput=()=>{clear('organize');status('organize')};
 $('organizeGo').onclick=async()=>{if(!file||locked)return;locked=true;controlsOrg();clear('organize');status('organize','Creating PDF…');try{const bytes=await E.organize(file.doc,list,PDFLib.degrees);link('organize',bytes,base($('organizeName').value)+'.pdf');status('organize','Ready. Your PDF contains '+pages(list.length)+'.');}catch(e){status('organize','Export failed. Try a smaller PDF.',true)}finally{locked=false;controlsOrg()}};
 async function demo(){if(locked)return;const d=await PDFLib.PDFDocument.create();for(const [i,label] of ['Cover','Notes','Chart','Appendix'].entries()){const page=d.addPage([450,580]);page.drawText(String(i+1),{x:44,y:427,size:84,color:PDFLib.rgb(.09,.38,.29)});page.drawText(label,{x:50,y:360,size:35});}await loadOrg([new File([await d.save()],'organize-example.pdf',{type:'application/pdf'})]);}
 controlsOrg();return {demo};
})();

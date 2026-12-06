'use strict';
const PaperPreview=(()=>{
 const jobs=[];let active=0;
 function getDoc(file){
  if(file.preview)return file.preview;
  const lib=globalThis.paperPDFJS;
  if(!lib?.getDocument||!globalThis.pdfjsWorker?.WorkerMessageHandler)return Promise.reject(Error('PDF renderer didn’t initialize'));
  const task=lib.getDocument({data:file.bytes.slice(0),isEvalSupported:false,useSystemFonts:true,disableFontFace:false,enableXfa:false,useWorkerFetch:false});
  const request=task.promise.catch(e=>{if(file.preview===request)file.preview=null;void task.destroy().catch(()=>{});throw e});
  file.preview=request;file.previewTask=task;return request;
 }
 function reset(file){const t=file.previewTask;file.preview=null;file.previewTask=null;if(t)void t.destroy().catch(()=>{});}
 async function render(file,index,turn){const pdf=await getDoc(file);const pg=await pdf.getPage(index+1); const rotation=((pg.rotate+turn)%360+360)%360;const size=pg.getViewport({scale:1,rotation});const scale=Math.min(215/size.width,205/size.height,1.6);const vp=pg.getViewport({scale,rotation});const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(vp.width));canvas.height=Math.max(1,Math.ceil(vp.height));await pg.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:vp}).promise;pg.cleanup();return canvas.toDataURL('image/jpeg',.82)}
 function pump(){while(active<2&&jobs.length){const job=jobs.shift();if(!job.el.isConnected)continue;active++;const {el,file,index,turn}=job,key=index+':'+turn;file.thumbs??=new Map();if(!file.thumbs.has(key))file.thumbs.set(key,render(file,index,turn));file.thumbs.get(key).then(url=>{if(el.isConnected){const img=document.createElement('img');img.alt='';img.src=url;el.replaceChildren(img)}}).catch(()=>{if(el.isConnected)el.textContent='Preview unavailable'}).finally(()=>{active--;pump()})}}
 const obs=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){obs.unobserve(e.target); if(e.target._preview&&e.target.isConnected)jobs.push(e.target._preview)}pump()},{rootMargin:'220px'}):null;
 function attach(el,file,index,turn=0){el._preview={el,file,index,turn};el.textContent='Loading preview…';if(obs)obs.observe(el);else{jobs.push(el._preview);queueMicrotask(pump)}}
 function clear(el){if(obs)for(const x of el.querySelectorAll('.thumb'))obs.unobserve(x);el.replaceChildren()}
 return {attach,clear,getDoc,reset};
})();

(function(){
'use strict';
const $=id=>document.getElementById('upc'+id), E=PaperUPC;
const field=$('Value'), canvas=$('Canvas'), exports=[$('PNG'),$('SVG'),$('Copy')], scale=8;
canvas.width=E.width*scale;canvas.height=E.height*scale;
let code=null,revision=0;
function say(text,error=false){
 $('Status').textContent=text;
 $('Status').classList.toggle('error',error);
}
function toggle(hasCode){
 canvas.hidden=!hasCode;$('Empty').hidden=hasCode;
 exports.forEach(button=>button.disabled=!hasCode);
}
function draw(){
 revision++;code=null;toggle(false);say('');field.removeAttribute('aria-invalid');
 const text=field.value, count=text.replace(/[\s-]/g,'').length;
 if(!count)return;
 if(count<11&&/^[0-9\s-]+$/.test(text)){say('Enter '+(11-count)+' more digit'+(count===10?'':'s')+' to calculate the check digit.');return;}
 let result;
 try{result=E.resolve(text);}
 catch(e){say(e.message,true);field.setAttribute('aria-invalid','true');return;}
 const {bars,numbers}=E.layout(result.code);
 const ctx=canvas.getContext('2d');
 if(!ctx){say('Barcode preview is not available in this browser.',true);return;}
 ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='black';
 for(const b of bars)ctx.fillRect(b.x*scale,E.top*scale,b.w*scale,b.h*scale);
 ctx.font=(8*scale)+'px monospace';ctx.textAlign='center';
 for(const n of numbers)ctx.fillText(n.digit,n.x*scale,84*scale);
 code=result.code;canvas.setAttribute('aria-label','UPC-A barcode '+code);toggle(true);
 say((result.added?'Check digit added: ':'Valid check digit: ')+result.check+'. UPC: '+code);
}
function download(blob,format,number){
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='UPC-A-'+number+'.'+format;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
field.oninput=draw;
$('Example').onclick=()=>{field.value='03600029145';draw();field.focus();};
$('PNG').onclick=()=>{
 if(!code)return;
 const started=revision,saved=code;
 canvas.toBlob(blob=>{if(started===revision){if(blob)download(blob,'png',saved);else say('Could not make a PNG. Try SVG instead.',true);}},'image/png');
};
$('SVG').onclick=()=>{if(code)download(new Blob([E.svg(code)],{type:'image/svg+xml'}),'svg',code);};
$('Copy').onclick=async()=>{
 if(!code)return;
 const started=revision, number=code;
 try{await navigator.clipboard.writeText(number);}
 catch{
  const temp=document.createElement('textarea');temp.value=number;temp.readOnly=true;temp.style.cssText='position:fixed;left:-9999px';document.body.append(temp);temp.select();
  let copied=false;try{copied=document.execCommand('copy')}catch{}finally{temp.remove();if(started===revision)$('Copy').focus();}
  if(!copied){if(started===revision)say('Copy the UPC from the result: '+number);return;}
 }
 if(started===revision)say('Copied UPC '+number+'.');
};
draw();
})();

(function(){
'use strict';
const $=id=>document.getElementById('qr'+id);
const input=$('Value'), canvas=$('Canvas'), png=$('PNG'), svg=$('SVG');
let code=null, timer=0, revision=0;
const enc=new TextEncoder(), format=new Intl.NumberFormat('en-CA');
function say(text,error=false){
  $('Status').textContent=text;
  $('Status').classList.toggle('error',error);
}
function toggle(visible){
  canvas.hidden=!visible;$('Empty').hidden=visible;
  png.disabled=svg.disabled=!visible;
}
function update(wait){
  clearTimeout(timer);revision++;code=null;toggle(false);say('');
  input.removeAttribute('aria-invalid');
  const text=input.value, size=enc.encode(text).length;
  $('Count').textContent=format.format(size)+' / 1,000 bytes';
  if(size>PaperQR.maxBytes){say('This is too long. Keep the link or text to 1,000 bytes or less.',true);input.setAttribute('aria-invalid','true');return;}
  if(!text.trim())return;
  function render(){
    try{
      const matrix=PaperQR.make(text);
      const ctx=canvas.getContext('2d'), d=canvas.width, {cell,start}=PaperQR.geometry(matrix,d);
      ctx.fillStyle='#fff';ctx.fillRect(0,0,d,d);
      ctx.fillStyle='#000';
      matrix.forEach((row,y)=>row.forEach((on,x)=>{if(on)ctx.fillRect(start+x*cell,start+y*cell,cell,cell)}));
      code=matrix;toggle(true);say('QR code ready.');
    }catch{say('Could not generate this QR code. Try shorter text.',true);}
  }
  if(wait)timer=setTimeout(render,120);else render();
}
function download(blob,name){
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
input.oninput=()=>update(true);
$('Example').onclick=()=>{input.value='https://example.com';update(false);input.focus();};
png.onclick=()=>{
  if(!code)return;
  const started=revision;
  canvas.toBlob(blob=>{
    if(started!==revision)return;
    if(blob)download(blob,'paper-studio-qr.png');else say('Could not make a PNG. Try the SVG download instead.',true);
  },'image/png');
};
svg.onclick=()=>{if(code)download(new Blob([PaperQR.svg(code)],{type:'image/svg+xml'}),'paper-studio-qr.svg');};
update(false);
})();

(function(root){
'use strict';
const maxBytes=1000, padding=4;
function make(text,generate=root.qrcode){
  if(typeof text!=='string'||!text.trim())throw Error('Enter a link or some text.');
  const count=new TextEncoder().encode(text).length;
  if(count>maxBytes)throw Error('Use up to '+maxBytes.toLocaleString('en-CA')+' UTF-8 bytes. Shorter codes are easier to scan.');
  generate.stringToBytes=str=>new TextEncoder().encode(str);
  const qr=generate(0,'M');
  qr.addData(text,'Byte');
  qr.make();
  const cells=qr.getModuleCount();
  return Array.from({length:cells},(_,y)=>Array.from({length:cells},(_,x)=>qr.isDark(y,x)));
}
function geometry(matrix,pixels){
  const total=matrix.length+2*padding;
  const cell=Math.floor(pixels/total);
  if(cell<1)throw Error('Output is too small for this code.');
  return {cell,start:Math.floor((pixels-total*cell)/2)+padding*cell};
}
function svg(matrix){
  const size=matrix.length+2*padding;
  const path=matrix.map((row,y)=>row.map((on,x)=>on?'M'+(x+padding)+' '+(y+padding)+'h1v1h-1z':'').join('')).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges"><rect width="'+size+'" height="'+size+'" fill="white"/><path d="'+path+'" fill="black"/></svg>';
}
const api={make,geometry,svg,maxBytes,padding};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperQR=api;
})(globalThis);

(function(root){
'use strict';
const maxEdge=8192,maxPixels=24_000_000;
function dimensions(w,h){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>maxEdge||h>maxEdge||w*h>maxPixels)throw Error('Use whole pixel dimensions, up to 8192 px per edge and 24 megapixels.');
 return {w,h};
}
function fit(w,h){
 const s=Math.min(1,maxEdge/Math.max(w,h),Math.sqrt(maxPixels/(w*h)));
 return {w:Math.max(1,Math.floor(w*s)),h:Math.max(1,Math.floor(h*s))};
}
async function run({w,h,type,quality,target,reducible},encode){
 dimensions(w,h);const lossy=type!=='image/png',floor=Math.min(quality,.10);
 let result=null;
 for(let step=0;step<9;step++){
  let top=await encode(w,h,quality);
  if(!target||top.size<=target)return {blob:top,w,h,quality:lossy?quality:null,met:true};
  let lo=lossy?await encode(w,h,floor):top;
  if(lossy&&lo.size<=target){
   let lower=floor,upper=quality,best=lo,q=lower;
   for(let i=0;i<7;i++){
    const m=(lower+upper)/2,b=await encode(w,h,m);
    if(b.size<=target){best=b;q=m;lower=m}else upper=m;
   }
   return {blob:best,w,h,quality:q,met:true};
  }
  result={blob:lo,w,h,quality:lossy?floor:null,met:false};
  if(!reducible||w===1&&h===1)break;
  const scale=Math.max(.16,Math.min(.86,Math.sqrt(target/Math.max(1,lo.size))*.96));
  w=Math.max(1,Math.floor(w*scale));h=Math.max(1,Math.floor(h*scale));
 }
 return result;
}
const api={dimensions,fit,run};if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperPhotoEngine=api;
})(globalThis);

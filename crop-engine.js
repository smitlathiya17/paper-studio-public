(function(root){
'use strict';
const cap=(v,a,b)=>Math.min(b,Math.max(a,v));
function dimensions(w,h,turn){return turn%2?{w:h,h:w}:{w,h}}
function rect(x,y,w,h,W,H){
 x=cap(Math.round(x),0,W-1);y=cap(Math.round(y),0,H-1);
 return {x,y,w:cap(Math.round(w),1,W-x),h:cap(Math.round(h),1,H-y)};
}
function ratioWithin(W,H,r){
 if(!r)return{x:0,y:0,w:W,h:H};
 const w=Math.min(W,Math.max(1,Math.round(H*r))),h=Math.min(H,Math.max(1,Math.round(W/r)));
 return {x:Math.floor((W-w)/2),y:Math.floor((H-h)/2),w,h};
}
function remap(c,W,H,action){
 const {x,y,w,h}=c;
 if(action==='right')return{x:H-y-h,y:x,w:h,h:w};
 if(action==='left')return{x:y,y:W-x-w,w:h,h:w};
 if(action==='horizontal')return{x:W-x-w,y,w,h};
 return{x,y:H-y-h,w,h};
}
function dragFrom(a,b,W,H,r,sx,sy){
 const dx=b.x-a.x,dy=b.y-a.y;
 sx??=dx<0?-1:1;sy??=dy<0?-1:1;
 const maxW=sx>0?W-a.x:a.x,maxH=sy>0?H-a.y:a.y;
 if(maxW<1||maxH<1)return null;
 let w=Math.min(maxW,Math.max(1,Math.abs(dx))),h=Math.min(maxH,Math.max(1,Math.abs(dy)));
 if(r){
  const hi=Math.min(maxW,maxH*r),ideal=Math.max(w,h*r);
  w=Math.min(hi,ideal);h=w/r;
 }
 return rect(a.x-(sx<0?w:0),a.y-(sy<0?h:0),w,h,W,H);
}
function draw(ctx,image,W,H,t,c,sx=1,sy=1,white=false){
 const d=dimensions(W,H,t.turn);
 ctx.save();
 if(white){ctx.fillStyle='#fff';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);}
 ctx.scale(sx,sy);ctx.translate(d.w/2-c.x,d.h/2-c.y);
 ctx.scale(t.fx?-1:1,t.fy?-1:1);ctx.rotate(t.turn*Math.PI/2);
 ctx.drawImage(image,-W/2,-H/2,W,H);ctx.restore();
}
const api={dimensions,rect,ratioWithin,remap,dragFrom,draw,cap};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperCropEngine=api;
})(globalThis);

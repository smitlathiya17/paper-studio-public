'use strict';
const assert=require('node:assert/strict');
const {make,svg,geometry,maxBytes}=require('./qr-engine.js');
const generator=require('./qr-vendor.js');
const jsQR=process.argv[2]?require(process.argv[2]):null;
const cases=['https://www.kakadiam.com/','Price: $24.98\nSKU: 51158170','Café · नमस्ते · 💎','  preserve leading and trailing spaces  '];
for(const text of cases){
 const m=make(text,generator),n=m.length,[a,b]=[m[0],m[n-1]];
 assert(n>=21&&n%4===1&&a.length===n&&b.length===n);
 const s=svg(m);
 assert(s.includes('viewBox="0 0 '+(n+8)+' '+(n+8)+'"')&&!s.includes(text));
 const d=512,{cell,start}=geometry(m,d);
 assert(start>=4*cell&&d-(start+n*cell)>=4*cell);
 if(jsQR){
  const px=new Uint8ClampedArray(4*d*d).fill(255);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m[y][x]){
   for(let j=0;j<cell;j++)for(let i=0;i<cell;i++){
    const off=4*((start+y*cell+j)*d+start+x*cell+i);
    px[off]=px[off+1]=px[off+2]=0;
   }
  }
  assert.equal(jsQR(px,d,d,{inversionAttempts:'dontInvert'})?.data,text);
 }
}
assert.throws(()=>make('x'.repeat(maxBytes+1),generator),/1,000/);
assert.throws(()=>make('💎'.repeat(251),generator),/1,000/);
assert.throws(()=>make('   ',generator),/Enter/);
assert.doesNotThrow(()=>make('x'.repeat(maxBytes),generator));
console.log('QR validation and quiet zone passed'+(jsQR?'; independent scanner verified URL, multiline text, UTF-8 and spaces.':'.'));

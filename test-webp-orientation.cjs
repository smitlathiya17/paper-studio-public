'use strict';
const assert=require('node:assert/strict');
const {find,matrix,prepare}=require('./images-to-pdf.js');
function fixture(value,le,prefix){
 const tiff=Buffer.alloc(26);
 tiff.write(le?'II':'MM',0);
 const u16=(v,p)=>tiff[le?'writeUInt16LE':'writeUInt16BE'](v,p);
 const u32=(v,p)=>tiff[le?'writeUInt32LE':'writeUInt32BE'](v,p);
 u16(42,2);u32(8,4);u16(1,8);u16(0x112,10);u16(3,12);u32(1,14);u16(value,18);
 const payload=prefix?Buffer.concat([Buffer.from('Exif\0\0'),tiff]):tiff;
 const head=Buffer.alloc(20);
 head.write('RIFF');head.writeUInt32LE(12+payload.length,4);head.write('WEBPEXIF',8);head.writeUInt32LE(payload.length,16);
 return Buffer.concat([head,payload]);
}
(async()=>{
 for(const le of [true,false])for(const prefix of [true,false]){
  assert.equal(find(fixture(1,le,prefix)),null);
  assert.equal(find(fixture(9,le,prefix)),null);
  for(let o=2;o<=8;o++){
   const source=fixture(o,le,prefix);
   const pos=find(source);
   assert.equal(pos.value,o);assert.equal(pos.le,le);
   const {blob,orientation}=await prepare(new File([source],'test.webp'));
   assert.equal(orientation,o);
   const neutral=Buffer.from(await blob.arrayBuffer());
   assert.equal(find(neutral),null);
   assert.equal(neutral.length,source.length);
   assert.deepEqual(neutral.subarray(0,pos.at),source.subarray(0,pos.at));
   assert.deepEqual(neutral.subarray(pos.at+2),source.subarray(pos.at+2));
   assert.equal(find(source).value,o);
   assert.equal(find(source.subarray(0,-1)),null);
  }
 }
 assert.equal(find(new Uint8Array(8)),null);
 const expected=[[0,1,2,3],[1,0,3,2],[3,2,1,0],[2,3,0,1],[0,2,1,3],[2,0,3,1],[3,1,2,0],[1,3,0,2]];
 for(let o=1;o<=8;o++){
  const iw=10,ih=6,w=o>=5?ih:iw,h=o>=5?iw:ih;
  const [a,b,c,d,e,f]=matrix(o,w,h),mapped=[];
  [[0,0],[iw,0],[0,ih],[iw,ih]].forEach(([x,y],i)=>{
   const X=a*x+c*y+e,Y=b*x+d*y+f;
   assert.ok(X===0||X===w);assert.ok(Y===0||Y===h);
   mapped[(Y?2:0)+(X?1:0)]=i;
  });
  assert.deepEqual(mapped,expected[o-1]);
 }
 console.log('Passed WebP EXIF byte order, optional prefix, malformed input, and eight transforms.');
})().catch(e=>{console.error(e);process.exitCode=1});

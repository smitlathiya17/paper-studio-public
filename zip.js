(function(root){
'use strict';
 const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c});
 async function zip(items,mime='application/zip',stop=()=>false){
  const chunks=[],directory=[],enc=new TextEncoder();let offset=0,length=0;
  const create=n=>{const b=new Uint8Array(n),v=new DataView(b.buffer);return {b,w:(i,s)=>v.setUint16(i,s,true),d:(i,s)=>v.setUint32(i,s,true)}};
  for(const {filename,blob} of items){
   if(stop())throw Error('cancelled');
   const fname=enc.encode(filename),u=new Uint8Array(await blob.arrayBuffer());let crc=0xffffffff;for(const byte of u)crc=crcTable[(crc^byte)&255]^(crc>>>8);crc=(crc^0xffffffff)>>>0;
   const h=create(30),c=create(46);
   h.d(0,0x04034b50);h.w(4,20);h.w(6,0x800);h.w(12,33);h.d(14,crc);h.d(18,u.length);h.d(22,u.length);h.w(26,fname.length);
   c.d(0,0x02014b50);c.w(4,20);c.w(6,20);c.w(8,0x800);c.w(14,33);c.d(16,crc);c.d(20,u.length);c.d(24,u.length);c.w(28,fname.length);c.d(42,offset);
   chunks.push(h.b,fname,blob);directory.push(c.b,fname);offset+=30+fname.length+u.length;length+=46+fname.length;
  }
  const end=create(22);end.d(0,0x06054b50);end.w(8,items.length);end.w(10,items.length);end.d(12,length);end.d(16,offset);
  return new Blob([...chunks,...directory,end.b],{type:mime});
 }
const api={zip};if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperZip=api;
})(globalThis);

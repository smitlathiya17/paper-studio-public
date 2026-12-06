'use strict';
const assert=require('node:assert/strict'), E=require('./upc-engine.js');
const zxing=process.argv[2]?require(process.argv[2]):null;
for(const [input,correct] of [['03600029145','036000291452'],['0 36000-29145 2','036000291452'],['01234567890','012345678905'],['12345678901','123456789012']]){
 const result=E.resolve(input);assert.equal(result.code,correct);
 const l=E.layout(result.code);assert.equal(l.bits.length,95);
 assert.equal(l.bits.slice(0,3),'101');assert.equal(l.bits.slice(45,50),'01010');assert.equal(l.bits.slice(-3),'101');
 assert.equal(l.numbers.map(n=>n.digit).join(''),correct);
 assert(l.bars.every(b=>b.x>=E.quiet&&b.x+b.w<=E.width-E.quiet));
 assert.equal((E.svg(result.code).match(/<text /g)||[]).length,12);
 if(zxing){
   const row=new zxing.BitArray(E.width*8);
   for(const b of l.bars)row.setRange(b.x*8,(b.x+b.w)*8);
   const hints=new Map([[zxing.DecodeHintType.POSSIBLE_FORMATS,[zxing.BarcodeFormat.UPC_A]]]);
   const got=new zxing.MultiFormatOneDReader(hints).decodeRow(0,row,hints);
   assert.equal(got.getText(),correct);
 }
}
assert.throws(()=>E.resolve('036000291453'),/require 2, not 3/);
assert.throws(()=>E.resolve('03600029X45'),/11 or 12/);
assert.throws(()=>E.resolve('1234567890123'),/11 or 12/);
assert.equal(E.resolve('00000000000').code,'000000000000');
console.log('UPC-A: known check digits, leading zeros, input validation and 95-module pattern passed'+(zxing?'; independent scanner verified four patterns.':'.'));

'use strict';
const assert=require('node:assert/strict'),{calculate}=require('./interest-engine.js');
const base={principal:10000,contribution:200,rate:5,years:10,periods:12,timing:'end'};
const near=(a,b)=>assert.ok(Math.abs(a-b)<Math.max(1e-10,Math.abs(b)*1e-12),a+' != '+b);
const get=(override={})=>calculate({...base,...override});
const one=get({contribution:0,years:1,periods:1});
near(one.rows[0].balance,10500);near(one.annualRate,5);
const z=get({rate:0});near(z.rows.at(-1).balance,34000);near(z.rows.at(-1).interest,0);
const neg=get({principal:1000,contribution:0,rate:-10,years:2,periods:1});near(neg.rows.at(-1).balance,810);near(neg.rows.at(-1).interest,-190);
for(const periods of [1,2,4,12,365])for(const timing of ['start','end']){
 const r=Math.expm1(periods*Math.log1p(.05/periods)/12),p=(1+r)**120;
 const expected=10000*p+200*(p-1)/r*(timing==='start'?1+r:1);
 const {rows,annualRate}=get({periods,timing});
 assert.equal(rows.length,10);near(annualRate,((1+.05/periods)**periods-1)*100);
 const final=rows.at(-1);near(final.balance,expected);near(final.paid,34000);near(final.added,24000);near(final.interest,expected-34000);
 near(rows[0].paid,12400);
}
assert.throws(()=>get({years:1.2}),/whole number/);
assert.throws(()=>get({rate:-100}),/rate/);
assert.throws(()=>get({principal:-1}),/Starting balance/);
assert.throws(()=>get({periods:3}),/frequency/);
console.log('Compound interest: fixed examples, five frequencies, start/end timing, zero/negative rates, yearly rows and validation passed.');

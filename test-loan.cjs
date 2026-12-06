'use strict';
const assert=require('node:assert/strict'),{calculate}=require('./loan-engine.js');
const base={amount:25000,rate:6,months:60,periods:12};
const get=(opts={})=>calculate({...base,...opts});
const near=(a,b)=>assert.ok(Math.abs(a-b)<Math.max(1e-8,Math.abs(b)*1e-11),a+' != '+b);
const baseline=get();
near(baseline.regular,483.3200382357);
assert.equal(baseline.rows.length,60);near(baseline.rows[0].interest,125);near(baseline.rows.at(-1).remaining,0);
near(baseline.totalInterest,60*baseline.regular-25000);
const extra=get({extra:100});assert(extra.rows.length<60);assert(extra.savings>0);near(extra.savings,baseline.totalInterest-extra.totalInterest);
assert(extra.rows.at(-1).payment<extra.planned);
const zero=get({amount:1200,rate:0,months:12,extra:100});assert.equal(zero.rows.length,6);near(zero.totalPaid,1200);near(zero.totalInterest,0);
const semi=get({periods:2});const r=(1+0.06/2)**(1/6)-1;near(semi.regular,25000*r/(1-(1+r)**-60));
const early=get({extra:100000});assert.equal(early.rows.length,1);near(early.rows[0].payment,25125);
const high=get({rate:100,months:600});near(high.rows.at(-1).payment,high.regular);
for(const loan of [baseline,extra,zero,semi,early,high]){
 const sum=k=>loan.rows.reduce((s,row)=>s+row[k],0);
 near(sum('payment'),loan.totalPaid);near(sum('interest'),loan.totalInterest);
 assert(loan.rows.every((x,i)=>x.principal>=0&&x.remaining>=0&&(!i||x.remaining<=loan.rows[i-1].remaining)));
}
assert.throws(()=>get({amount:0}),/Loan amount/);
assert.throws(()=>get({months:1.1}),/whole number/);
assert.throws(()=>get({rate:-1}),/interest rate/);
console.log('Passed: loan payment, both compounding methods, extra payments, zero/very high rates, early payoff, balance and totals.');

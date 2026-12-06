'use strict';
const a=require('node:assert/strict'),E=require('./split-bill-engine.js');
const base={mode:'equal',subtotal:10000,people:3,tipRate:1500,taxRate:1300,tipBase:'before'};
const run=p=>E.calculate({...base,...p});
a.deepEqual(run({}).shares,[4267,4267,4266]);
a.equal(run({}).total,12800);
a.equal(run({tipBase:'after'}).total,12995);
a.deepEqual(run({mode:'ordered',individual:[6000,4000]}).shares,[7680,5120]);
a.deepEqual(run({mode:'ordered',individual:[6000,4000],tipBase:'after'}).shares,[7797,5198]);
a.deepEqual(run({mode:'ordered',individual:[0,1,1],taxRate:0,tipRate:5000}).shares,[0,2,1]);
a.deepEqual(run({subtotal:1,people:3}).shares,[1,0,0]);
a.equal(E.amount('020.09'),2009);a.equal(E.percent('', 'Tax'),0);a.equal(E.percent('0.05','Tax'),5);
a.throws(()=>E.amount('1.005'),/two decimal/);a.throws(()=>E.percent('100.01','Tax'),/limit/);
a.throws(()=>run({people:1}),/people/);a.throws(()=>run({subtotal:-100}),/subtotal/);
for(let i=1;i<101;i++){
 const values=[i,i*37%320,(i*i*71)%215,0];
 const r=run({mode:'ordered',individual:values,taxRate:i*23,tipRate:i*16});
 a.equal(r.shares.reduce((s,x)=>s+x),r.total);
 a(r.shares.every((v,j)=>v>=values[j]));
}
console.log('Split Bill: equal and ordered shares, tax vs tip order, invalid input and exact cent balancing passed.');

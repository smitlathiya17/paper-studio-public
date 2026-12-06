'use strict';
const assert=require('node:assert/strict');
const {groups,read,convert,format}=require('./unit-engine.js');
function near(g,value,from,to,expected){const a=convert(g,value,from,to);assert.ok(Math.abs(a-expected)<Math.max(1e-12,Math.abs(expected)*1e-12),[g,from,to,a,expected].join(' '))}
const cases=[
 ['length',1,'mi','m',1609.344],['length',12,'in','ft',1],['length',1,'nmi','km',1.852],
 ['mass',1,'lb','kg',.45359237],['mass',16,'oz','lb',1],
 ['temperature',-40,'f','c',-40],['temperature',32,'f','c',0],['temperature',100,'c','f',212],
 ['temperature',-459.67,'f','k',0],['temperature',0,'k','f',-459.67],['temperature',273.15,'k','c',0],
 ['data',1,'byte','bit',8],['data',1,'gb','mb',1000],['data',1,'gib','mib',1024],['data',1,'gib','gb',1.073741824],
 ['speed',100,'kmh','mph',62.1371192237334],['speed',1,'kn','kmh',1.852],
 ['area',1,'acre','m2',4046.8564224],['area',1,'ha','m2',10000],
 ['volume',1,'us-gal','l',3.785411784],['volume',1,'imp-gal','l',4.54609],['volume',1,'metric-cup','ml',250],
 ['time',1,'wk','h',168],['pressure',1,'atm','kpa',101.325],['pressure',1,'psi','pa',6894.757293168],
 ['energy',1,'kwh','mj',3.6],['power',1,'hp','w',745.69987158227],['angle',180,'deg','rad',Math.PI]
];
cases.forEach(x=>near(...x));
for(const [g,{units}] of Object.entries(groups)){
 assert.equal(new Set(units.map(([id])=>id)).size,units.length);
 for(const [a] of units)for(const [b] of units)near(g,convert(g,42,a,b),b,a,42);
}
assert.throws(()=>convert('temperature',-273.16,'c','k'),/absolute zero/);
assert.throws(()=>convert('bad',1,'c','k'),/valid units/);
assert.throws(()=>convert('mass',1,'km','kg'),/valid units/);
assert.throws(()=>convert('data',1e308,'tib','bit'),/numeric range/);
assert.throws(()=>read('1e-999'),/numeric range/);
assert.throws(()=>read('1,2'),/Enter a number/);
assert.throws(()=>read('7anything'),/Enter a number/);
assert.equal(read('  '),null);assert.equal(read('−2.3e2'),-230);assert.equal(read('.5'),.5);
assert.equal(format(1e-9),'1e-9');assert.equal(format(1.2300e13),'1.23e+13');
assert.equal(format(1234.5,false),'1234.5');
console.log('Passed: '+Object.keys(groups).length+' categories, '+cases.length+' reference values, round trips, invalid input, range, formatting.');

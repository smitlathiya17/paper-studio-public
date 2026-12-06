'use strict';
const a=require('node:assert/strict'),E=require('./vacation-engine.js');
const counts={AB:9,BC:11,MB:9,NB:8,NL:6,NS:6,ON:9,PE:8,QC:8,SK:10,FED:10};
for(const [zone,n] of Object.entries(counts))for(const year of [2026,2027,2028]){
 const rows=E.calendar(year,zone);
 a.equal(rows.length,n);a.equal(new Set(rows.map(r=>r.ts)).size,n);a(rows.every(r=>r.name&&Number.isFinite(r.ts)));
}
function same(day,zone,op={}){return E.estimate({start:day,end:day,zone,...op}).vacation;}
a.equal(same('2027-09-30','ON'),1);
for(const zone of ['BC','MB','PE','FED'])a.equal(same('2027-09-30',zone),0);
for(const zone of ['ON','AB'])a.equal(same('2027-08-02',zone),1);
for(const zone of ['BC','SK','NB'])a.equal(same('2027-08-02',zone),0);
a.equal(same('2027-03-26','QC'),0);a.equal(same('2027-03-29','QC'),1);
a.equal(same('2027-03-26','QC',{easterChoice:'monday'}),1);
a.equal(same('2027-03-29','QC',{easterChoice:'monday'}),0);
a.equal(same('2028-04-14','ON'),0);
a.equal(same('2027-11-11','NS'),1);
a.equal(same('2027-11-11','NL'),0);
const base={start:'2027-12-24',end:'2028-01-03',zone:'ON'};
const x=E.estimate(base),y=E.estimate({...base,observe:true});
a.equal(x.days,11);a.equal(x.weekends,4);a.equal(x.holidays,0);a.equal(x.vacation,7);
a.equal(y.vacation,4);a.deepEqual(y.excluded.filter(i=>!i.weekend).map(i=>i.date),['2027-12-27','2027-12-28','2028-01-03']);
a.equal(E.estimate({...base,observe:true,work:['2027-12-28'],extra:['2027-12-31','2027-12-31']}).vacation,4);
a.equal(same('2027-07-01','ON',{work:['2027-07-01']}),1);
a.equal(same('2027-08-02','ON',{extra:['2027-08-02']}),0);
a.equal(same('2027-12-25','ON'),0);
a.throws(()=>same('2029-01-01','ON'),/2026–2028/);
a.throws(()=>E.estimate({...base,extra:['2027-12-28'],work:['2027-12-28']}),/both/);
a.throws(()=>E.estimate({...base,extra:['2027-02-29']}),/Invalid date/);
a.throws(()=>E.estimate({start:'2028-01-03',end:'2027-12-24',zone:'ON'}),/on or after/);
console.log('Vacation: 10 provinces and federal calendar, Easter choice, holiday overlaps, observed dates, overrides, and year boundaries passed.');

(function(root){
'use strict';
const day=86400000, hour=3600000;
const formatters=new Map();
const iso=ms=>new Date(ms).toISOString().slice(0,10);
function date(input){
 if(!/^(19\d{2}|20\d{2}|2100)-\d{2}-\d{2}$/.test(input))throw Error('Choose a valid date between 1900 and 2100.');
 const [y,m,d]=input.split('-').map(Number),ms=Date.UTC(y,m-1,d);
 if(iso(ms)!==input)throw Error('Choose a valid calendar date.');
 return ms;
}
function weekday(ms){const n=new Date(ms).getUTCDay();return n!==0&&n!==6;}
function difference(start,end){
 const a=date(start),b=date(end);
 if(b<a)throw Error('End date must be on or after the start date.');
 const elapsed=(b-a)/day,full=Math.floor(elapsed/7);
 let weekdays=full*5;
 for(let i=full*7+1;i<=elapsed;i++)if(weekday(a+i*day))weekdays++;
 return {days:elapsed,weekdays};
}
function add(start,amount,weekdays=false){
 let t=date(start);
 if(!Number.isInteger(amount)||Math.abs(amount)>36500)throw Error('Enter a whole number of days between −36,500 and 36,500.');
 if(!weekdays)t+=amount*day;
 else if(amount!==0){
   const direction=Math.sign(amount),n=Math.abs(amount),weeks=Math.floor((n-1)/5);
   t+=weeks*7*day*direction;
   for(let pending=n-weeks*5;pending>0;){t+=day*direction;if(weekday(t))pending--;}
 }
 const result=iso(t);date(result);
 return result;
}
function formatter(zone){
 if(!formatters.has(zone)){
  formatters.set(zone,new Intl.DateTimeFormat('en-CA',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZoneName:'longOffset'}));
 }
 return formatters.get(zone);
}
function zoned(ms,zone){
 const p=Object.fromEntries(formatter(zone).formatToParts(ms).map(x=>[x.type,x.value]));
 const date=p.year+'-'+p.month+'-'+p.day;
 return {date,time:p.hour+':'+p.minute+(p.second==='00'?'':':'+p.second),zoneOffset:p.timeZoneName,wall:Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)};
}
function convert(dayString,time,source,target){
 const d=date(dayString);
 if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Enter a valid time.');
 const [h,m]=time.split(':').map(Number), wall=d+h*hour+m*60000;
 const offsets=new Set();
 // Sample on both sides of a possible transition, then verify each candidate's local clock.
 for(let delta=-36;delta<=36;delta+=3){
  const sample=wall+delta*hour;
  offsets.add(zoned(sample,source).wall-sample);
 }
 const matches=[];
 for(const offset of offsets){
  const ms=wall-offset, from=zoned(ms,source);
  if(from.wall===wall){const to=zoned(ms,target);matches.push({ms,from,to,dayShift:(Date.parse(to.date+'T00:00:00Z')-d)/day});}
 }
 return matches.sort((a,b)=>a.ms-b.ms);
}
function age(birth,asOf){
 const start=date(birth),end=date(asOf);
 if(end<start)throw Error('The as-of date cannot be before the birth date.');
 const [by,bm,bd]=birth.split('-').map(Number),[ey,em]=asOf.split('-').map(Number);
 let wholeMonths=(ey-by)*12+em-bm;
 const anniversary=n=>{
  const lastDay=new Date(Date.UTC(by,bm+n,0)).getUTCDate();
  return Date.UTC(by,bm+n-1,Math.min(bd,lastDay));
 };
 if(anniversary(wholeMonths)>end)wholeMonths--;
 return {years:Math.floor(wholeMonths/12),months:wholeMonths%12,days:(end-anniversary(wholeMonths))/day,totalDays:(end-start)/day};
}
const api={date,difference,add,zoned,convert,age};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperDateTime=api;
})(globalThis);

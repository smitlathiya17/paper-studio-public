(function(root){
'use strict';
const day=86400000, min='2026-01-01', max='2028-12-31';
const canada='ni,gf,ca,ld,ch';
const provinces={
 AB:{name:'Alberta',codes:canada+',fa,vi,th,re',source:'https://www.alberta.ca/alberta-general-holidays'},
 BC:{name:'British Columbia',codes:canada+',fa,vi,au,tr,th,re',aug:'British Columbia Day',source:'https://www.bclaws.gov.bc.ca/civix/document/id/complete/statreg/00_96113_01'},
 MB:{name:'Manitoba',codes:canada+',fa,vi,tr,th',feb:'Louis Riel Day',truth:'Orange Shirt Day (National Day for Truth and Reconciliation)',source:'https://www.gov.mb.ca/labour/standards/print,doc,gen-holidays-after-april-30-07,factsheet.html'},
 NB:{name:'New Brunswick',codes:canada+',fa,au,re',aug:'New Brunswick Day',source:'https://www.gnb.ca/en/topic/jobs-workplaces/labour-market-workforce/employment-standards/holiday-vacation.html'},
 NL:{name:'Newfoundland and Labrador',codes:canada+',re',jul:'Memorial Day / Canada Day',source:'https://www.gov.nl.ca/ecc/files/Your-Rights-At-Work.pdf#page=28'},
 NS:{name:'Nova Scotia',codes:canada+',fa',feb:'Nova Scotia Heritage Day',source:'https://novascotia.ca/lae/employmentrights/holidaypay.asp'},
 ON:{name:'Ontario',codes:canada+',fa,vi,th,bo',source:'https://www.ontario.ca/document/your-guide-employment-standards-act-0/public-holidays'},
 PE:{name:'Prince Edward Island',codes:canada+',fa,tr,re',feb:'Islander Day',source:'https://www.princeedwardisland.ca/en/information/workforce-and-advanced-learning/paid-holidays'},
 QC:{name:'Quebec',codes:canada+',vi,qc,th',may:'National Patriots’ Day',source:'https://www.cnesst.gouv.qc.ca/en/working-conditions/leave/statutory-holidays/statutory-holidays'},
 SK:{name:'Saskatchewan',codes:canada+',fa,vi,au,th,re',aug:'Saskatchewan Day',source:'https://www.saskatchewan.ca/business/employment-standards/public-statutory-holidays/list-of-saskatchewan-public-holidays'},
 FED:{name:'Federal labour standards',codes:canada+',vi,tr,th,re,bo',source:'https://www.canada.ca/en/services/jobs/workplace/federal-labour-standards/vacations-holidays.html'}
};
const iso=t=>new Date(t).toISOString().slice(0,10);
const dow=t=>new Date(t).getUTCDay();
const weekend=t=>dow(t)===0||dow(t)===6;
const at=(year,month,d)=>Date.UTC(year,month-1,d);
const nthMon=(y,m,n)=>{const d=at(y,m,1);return d+((8-dow(d))%7+7*(n-1))*day;};
const mayMonday=y=>{const d=at(y,5,24);return d-((dow(d)+6)%7)*day;};
function easter(y){
 // Gregorian computus (Meeus/Jones/Butcher).
 const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4;
 const f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3);
 const h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4;
 const l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114;
 return at(y,Math.floor(n/31),n%31+1);
}
function calendar(year,zone,easterChoice='friday'){
 const p=Object.hasOwn(provinces,zone)?provinces[zone]:null;
 if(!p)throw Error('Choose where your workplace is regulated.');
 const july=at(year,7,1),em=zone==='QC'&&easterChoice==='monday';
 const defs={
   ni:[at(year,1,1),'New Year’s Day'],fa:[nthMon(year,2,3),p.feb||'Family Day'],
   gf:[easter(year)+(em?1:-2)*day,em?'Easter Monday':'Good Friday'],
   vi:[mayMonday(year),p.may||'Victoria Day'],qc:[at(year,6,24),'Québec National Holiday'],
   ca:[july+(zone==='QC'&&dow(july)===0?day:0),p.jul||'Canada Day'],
   au:[nthMon(year,8,1),p.aug],ld:[nthMon(year,9,1),'Labour Day'],
   tr:[at(year,9,30),p.truth||'National Day for Truth and Reconciliation'],
   th:[nthMon(year,10,2),'Thanksgiving Day'],re:[at(year,11,11),'Remembrance Day'],
   ch:[at(year,12,25),'Christmas Day'],bo:[at(year,12,26),'Boxing Day']
 };
 return p.codes.split(',').map(key=>({ts:defs[key][0],name:defs[key][1]})).sort((a,b)=>a.ts-b.ts);
}
function time(input){
 if(typeof input!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(input))throw Error('Use dates in YYYY-MM-DD format.');
 const t=Date.parse(input+'T00:00:00Z');
 if(!Number.isFinite(t)||iso(t)!==input)throw Error('Invalid date: '+input+'.');
 if(input<min||input>max)throw Error('This holiday calendar covers 2026–2028.');
 return t;
}
function estimate({start,end,zone,observe=false,easterChoice='friday',extra=[],work=[]}){
 const from=time(start),to=time(end);
 if(to<from)throw Error('Last day off must be on or after the first day off.');
 const records=[];
 for(let y=Number(start.slice(0,4))-1;y<=Number(end.slice(0,4));y++)records.push(...calendar(y,zone,easterChoice));
 const exceptions=new Set(work.map(time)),company=new Set(extra.map(time));
 for(const t of company)if(exceptions.has(t))throw Error(iso(t)+' is listed as both a day off and a day you work.');
 const map=new Map();
 const set=(ts,v)=>map.set(ts,[...(map.get(ts)||[]),v]);
 for(const r of records)set(r.ts,r);
 if(observe)for(const r of records)if(weekend(r.ts)){
   let substitute=r.ts+day;
   while(weekend(substitute)||map.has(substitute))substitute+=day;
   set(substitute,{name:r.name,assumed:true,actual:iso(r.ts)});
 }
 for(const t of company)set(t,{name:'Workplace day off',custom:true});
 let weekends=0,holidays=0,vacation=0;
 const excluded=[];
 for(let t=from;t<=to;t+=day){
   const off=weekend(t),entries=exceptions.has(t)?[]:(map.get(t)||[]);
   if(off)weekends++;else if(entries.length)holidays++;else vacation++;
   if(entries.length)excluded.push({date:iso(t),weekend:off,entries});
 }
 return {days:(to-from)/day+1,weekends,holidays,vacation,excluded};
}
const api={provinces,calendar,estimate,min,max};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperVacation=api;
})(globalThis);

(function(){
'use strict';
const E=PaperDateTime,$=id=>document.getElementById('dt'+id);
const weekdays=new Intl.DateTimeFormat('en-CA',{weekday:'long',timeZone:'UTC'});
const fmt=new Intl.NumberFormat('en-CA');
const favourites=[
 ['America/Toronto','Toronto (Eastern)'],['America/Winnipeg','Winnipeg (Central)'],['America/Edmonton','Edmonton (Mountain)'],
 ['America/Vancouver','Vancouver (Pacific)'],['America/Los_Angeles','Los Angeles (Pacific)'],['America/New_York','New York (Eastern)'],
 ['America/Chicago','Chicago (Central)'],['America/Halifax','Halifax (Atlantic)'],['America/St_Johns','St. John’s (Newfoundland)'],
 ['Europe/London','London'],['Europe/Paris','Paris'],['Asia/Kolkata','India (Kolkata)'],['Asia/Dubai','Dubai'],
 ['Asia/Qatar','Doha'],['Asia/Tokyo','Tokyo'],['Australia/Sydney','Sydney'],['Pacific/Auckland','Auckland'],['UTC','UTC']
];
const remaining=typeof Intl.supportedValuesOf==='function'?Intl.supportedValuesOf('timeZone'):[];
function option(value,label){const o=document.createElement('option');o.value=value;o.textContent=label;return o;}
function group(name,list){const g=document.createElement('optgroup');g.label=name;g.append(...list.map(([a,b])=>option(a,b)));return g;}
for(const select of [$('From'),$('To')]){
 select.append(group('Popular time zones',favourites));
 const others=remaining.filter(z=>z!=='Asia/Calcutta'&&!favourites.some(([p])=>p===z)).map(z=>[z,z.replaceAll('_',' ')]);
 if(others.length)select.append(group('Other time zones',others));
}
$('From').value='America/Toronto';$('To').value='America/Los_Angeles';
const now=E.zoned(Date.now(),'America/Toronto').date;
const today=now<'1900-01-01'?'1900-01-01':now>'2100-12-31'?'2100-12-31':now;
let nextWeek=today;try{nextWeek=E.add(today,7);}catch{}
for(const id of ['Start','End','Anchor','ZoneDate']){$(id).min='1900-01-01';$(id).max='2100-12-31';$(id).value=id==='End'?nextWeek:today;}
function deviceToday(){
 const now=new Date();
 const date=String(now.getFullYear()).padStart(4,'0')+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
 return date<'1900-01-01'?'1900-01-01':date>'2100-12-31'?'2100-12-31':date;
}
for(const id of ['Birth','AsOf']){$(id).min='1900-01-01';$(id).max='2100-12-31';}
$('AsOf').value=deviceToday();
$('UseToday').onclick=()=>{$('AsOf').value=deviceToday();read();};
const part=(n,word)=>fmt.format(n)+' '+word+(n===1?'':'s');
function write(lines,error=false){
 const panel=$('Result');panel.hidden=!lines.length;panel.classList.toggle('dtError',error);
 panel.replaceChildren(...lines.map((line,i)=>{const p=document.createElement('p');p.textContent=line;if(i===0)p.className='dtLead';return p;}));
}
function read(){
 const mode=$('Mode').value;
 for(const [name,id] of [['diff','Diff'],['add','Add'],['zones','Zones'],['age','Age'],['vacation','Vacation']])$(id).hidden=mode!==name;
 try{
  if(mode==='vacation'){write([]);return;}
  if(mode==='diff'){
   if(!$('Start').value||!$('End').value){write([]);return;}
   const d=E.difference($('Start').value,$('End').value);
   write([fmt.format(d.days)+' calendar day'+(d.days===1?'':'s'),fmt.format(d.weekdays)+' weekday'+(d.weekdays===1?'':'s')]);return;
  }
  if(mode==='add'){
   if(!$('Anchor').value||!$('Amount').value){write([]);return;}
   const next=E.add($('Anchor').value,$('Amount').valueAsNumber,$('Count').value==='weekdays');
   write([next,weekdays.format(E.date(next))]);return;
  }
  if(mode==='age'){
   if(!$('Birth').value||!$('AsOf').value){write([]);return;}
   const a=E.age($('Birth').value,$('AsOf').value);
   write([part(a.years,'year')+', '+part(a.months,'month')+', '+part(a.days,'day'),part(a.totalDays,'calendar day')+' elapsed']);return;
  }
  if(!$('ZoneDate').value||!$('Time').value){write([]);return;}
  const from=$('From'),to=$('To');
  const matches=E.convert($('ZoneDate').value,$('Time').value,from.value,to.value);
  if(!matches.length){write(['That local time does not exist in the source time zone.','The clocks skipped it. Try a time before or after the change.'],true);return;}
  const out=matches.map(({to:t,from:f,dayShift})=>t.date+' at '+t.time+' ('+t.zoneOffset+')'+(dayShift===1?' · next day':dayShift===-1?' · previous day':dayShift!==0?' · '+Math.abs(dayShift)+' days '+(dayShift>0?'later':'earlier'):'')+(matches.length>1?' · source '+f.zoneOffset:''));
  write(matches.length>1?['This source time occurs twice.',...out]:[out[0],to.selectedOptions[0].textContent]);
 }catch(e){write([e.message],true);}
}
for(const id of ['Mode','Start','End','Anchor','Amount','Count','ZoneDate','Time','From','To','Birth','AsOf'])$(id).addEventListener('input',read);
read();
})();

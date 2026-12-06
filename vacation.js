(function(){
'use strict';
const E=PaperVacation, $=id=>document.getElementById('vac'+id);
let fmt=new Intl.NumberFormat('en-CA');
const dayLabel=(n,s)=>fmt.format(n)+' '+s+(n===1?'':'s');
for(const [key,p] of Object.entries(E.provinces)){
 const o=document.createElement('option');o.value=key;o.textContent=p.name;$('Province').append(o);
}
$('Province').value='ON';
const now=PaperDateTime.zoned(Date.now(),'America/Toronto').date;
let start=now<E.min?E.min:now>E.max?E.max:now,end=start;
try{const week=PaperDateTime.add(start,7);end=week>E.max?E.max:week;}catch{}
for(const [id,v] of [['Start',start],['End',end]]){$(id).min=E.min;$(id).max=E.max;$(id).value=v;}
const dates=id=>$(id).value.split(/[,;\s]+/).filter(Boolean);
function render(){
 const zone=$('Province').value,error=$('Error'),result=$('Result'),list=$('List');
 $('QcSetting').hidden=zone!=='QC';
 $('Source').href=E.provinces[zone].source;
 error.hidden=true;result.hidden=true;
 if(!$('Start').value||!$('End').value)return;
 try{
  const r=E.estimate({start:$('Start').value,end:$('End').value,zone,observe:$('Observe').checked,easterChoice:$('Easter').value,extra:dates('Extra'),work:dates('Work')});
  $('Lead').textContent=dayLabel(r.vacation,'vacation day')+' needed';
  $('Summary').textContent=dayLabel(r.days,'calendar day')+' · '+dayLabel(r.weekends,'weekend day')+' · '+dayLabel(r.holidays,'weekday')+' already off';
  const items=r.excluded.map(item=>{
   const li=document.createElement('li');
   li.textContent=item.date+' · '+item.entries.map(e=>e.name+(e.assumed?' (estimated substitute for '+e.actual+')':'')).join('; ')+(item.weekend?' (weekend; not deducted twice)':'');
   return li;
  });
  list.replaceChildren(...items);$('Excluded').hidden=!items.length;result.hidden=false;
 }catch(e){error.textContent=e.message;error.hidden=false;}
}
for(const id of ['Start','End','Province','Easter','Observe','Extra','Work'])$(id).addEventListener('input',render);
render();
})();

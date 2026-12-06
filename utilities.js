(function(){
'use strict';
const $=id=>document.getElementById('unit'+id), E=PaperUnits;
const category=$('Category'), value=$('Value'), from=$('From'), rows=$('Rows'), copyAll=$('CopyAll');
const utilityTools={utilUnitsTab:'unitPane',utilQrTab:'qrPane',utilInterestTab:'interestPane',utilLoanTab:'loanPane',utilUpcTab:'upcPane',utilDateTimeTab:'dateTimePane',utilSplitBillTab:'splitBillPane',utilFontsTab:'fontsPane'};
for(const key of Object.keys(utilityTools)){
 document.getElementById(key).onclick=()=>{
  for(const [button,pane] of Object.entries(utilityTools)){
   document.getElementById(pane).hidden=button!==key;
   document.getElementById(button).setAttribute('aria-pressed',String(button===key));
  }
 };
}
const memories=new Map();
let displayed=[],lastValues=[];
let revision=0;
function option(v,text){const o=document.createElement('option');o.value=v;o.textContent=text;return o;}
for(const [key,g] of Object.entries(E.groups))category.append(option(key,g.label));
function show(){
  const g=E.groups[category.value], error=$('Error');
  revision++;
  $('CopyStatus').textContent='';
  error.hidden=true;
  value.removeAttribute('aria-invalid');
  lastValues=[];
  let n=null;
  try{
    n=E.read(value.value);
    if(n!==null)E.convert(category.value,n,from.value,from.value);
  }catch(e){
    n=null;
    error.textContent=e.message;
    error.hidden=false;
    value.setAttribute('aria-invalid','true');
  }
  let beyondRange=false;
  for(const [i,[id,label,symbol]] of g.units.entries()){
    const row=displayed[i];
    const isSource=id===from.value;
    row.tr.classList.toggle('unitSource',isSource);
    row.badge.hidden=!isSource;
    let converted=null;
    if(n!==null){
      try{converted=E.convert(category.value,n,from.value,id);}
      catch{beyondRange=true;}
    }
    row.number.textContent=converted===null?(n===null?'—':'Out of range'):E.format(converted);
    row.button.disabled=converted===null;
    lastValues[i]=converted===null?null:{label,symbol,text:E.format(converted,false)};
  }
  if(beyondRange){
    error.textContent='Some results are outside the numeric range.';
    error.hidden=false;
  }
  copyAll.disabled=!lastValues.some(Boolean);
  memories.set(category.value,[value.value,from.value]);
}
function makeRow([id,label,symbol],i){
  const tr=document.createElement('tr'), name=document.createElement('th'), number=document.createElement('td'),
    action=document.createElement('td'), abbr=document.createElement('span'), badge=document.createElement('span'), button=document.createElement('button');
  name.scope='row'; name.textContent=label+' ';
  abbr.className='unitSymbol';abbr.textContent=symbol;
  badge.className='unitSourceBadge';badge.textContent='Input';badge.hidden=true;
  name.append(abbr,badge);
  number.className='unitNumber';
  button.type='button';button.textContent='Copy';button.setAttribute('aria-label','Copy '+label.toLowerCase()+' result');
  button.onclick=()=>{const r=lastValues[i];if(r)copy(r.text,label+' result copied.',button);};
  action.append(button);tr.append(name,number,action);
  return {tr,number,button,badge};
}
function open(){
  const g=E.groups[category.value], stored=memories.get(category.value)||g.example;
  from.replaceChildren(...g.units.map(u=>option(u[0],u[1]+' ('+u[2]+')')));
  [value.value,from.value]=stored;
  $('Note').textContent=g.note;
  $('Note').hidden=!g.note;
  displayed=g.units.map(makeRow);
  rows.replaceChildren(...displayed.map(r=>r.tr));
  show();
}
async function copy(text,confirmation,trigger){
  const started=revision;
  try{await navigator.clipboard.writeText(text);}
  catch{
    const input=document.createElement('textarea');input.value=text;input.readOnly=true;
    input.style.cssText='position:fixed;left:-9999px';
    document.body.append(input);input.select();
    let copied=false;
    try{copied=document.execCommand('copy')}catch{}finally{input.remove();if(started===revision)trigger.focus()}
    if(!copied){if(started===revision)$('CopyStatus').textContent='Select the result to copy it manually.';return;}
  }
  if(started===revision)$('CopyStatus').textContent=confirmation;
}
category.onchange=open;
value.oninput=from.onchange=show;
copyAll.onclick=()=>{
  const values=lastValues.filter(Boolean);
  if(values.length)copy(values.map(({label,symbol,text})=>label+' ('+symbol+')\t'+text).join('\n'),'All available results copied.',copyAll);
};
open();
})();

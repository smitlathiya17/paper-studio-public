(function(){
'use strict';
const $=id=>document.getElementById('ci'+id);
const fields=['Initial','Monthly','Rate','Years'].map($);
const money=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'});
const big=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',notation:'scientific',maximumSignificantDigits:6});
const percent=new Intl.NumberFormat('en-CA',{maximumFractionDigits:4});
const currency=n=>(Math.abs(n)>=1e15?big:money).format(Math.abs(n)<0.005?0:n);
function draw(){
 const error=$('Error'),body=$('Rows');
 try{
  if(fields.some(f=>f.validity.badInput))throw Error('Enter a valid number in each field.');
  const [principal,contribution,rate,years]=fields.map(f=>f.valueAsNumber);
  const {rows,annualRate}=PaperInterest.calculate({principal,contribution:Number.isNaN(contribution)?0:contribution,rate,years,periods:Number($('Frequency').value),timing:$('Timing').value});
  const last=rows.at(-1);
  $('Balance').textContent=currency(last.balance);
  $('Paid').textContent=currency(last.paid);
  $('Interest').textContent=currency(last.interest);
  $('Effective').textContent='Effective annual rate: '+percent.format(annualRate)+'%';
  const fragment=document.createDocumentFragment();
  for(const row of rows){
    const tr=document.createElement('tr'),th=document.createElement('th');
    th.scope='row';th.textContent=String(row.year);tr.append(th);
    for(const value of [row.paid,row.interest,row.balance]){
      const td=document.createElement('td');td.textContent=currency(value);tr.append(td);
    }
    fragment.append(tr);
  }
  body.replaceChildren(fragment);
  error.hidden=true;$('Results').hidden=false;
 }catch(e){
  $('Results').hidden=true;
  error.textContent=e.message;error.hidden=false;
 }
}
fields.forEach(f=>f.addEventListener('input',draw));
['Frequency','Timing'].forEach(id=>$(id).addEventListener('change',draw));
draw();
})();

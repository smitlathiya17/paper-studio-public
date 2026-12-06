(function(){
'use strict';
const $=id=>document.getElementById('loan'+id);
const fields=['Amount','Rate','Months','Extra'].map($);
const formatter=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'});
const cad=n=>formatter.format(n);
const plural=(n,word)=>n+' '+word+(n===1?'':'s');
let frame=0;
function draw(){
 const error=$('Error'),result=$('Results');
 try{
  if(fields.some(f=>f.validity.badInput))throw Error('Enter a valid number in each field.');
  const [amount,rate,months,extraInput]=fields.map(f=>f.valueAsNumber);
  const extra=Number.isNaN(extraInput)?0:extraInput;
  const {regular,planned,totalInterest,totalPaid,rows,monthsSaved,savings}=PaperLoan.calculate({amount,rate,months,periods:Number($('Frequency').value),extra});
  $('Payment').textContent=cad(regular);
  $('TotalInterest').textContent=cad(totalInterest);
  $('TotalPaid').textContent=cad(totalPaid);
  $('Payoff').textContent='Paid off in '+plural(rows.length,'month')+'.';
  $('Savings').hidden=extra===0;
  if(extra>0)$('Savings').textContent=cad(planned)+' planned per month with extra payments. Compared with no extra payments: '+cad(savings)+' less interest and '+plural(monthsSaved,'month')+' sooner.';
  const frag=document.createDocumentFragment();
  for(const row of rows){
   const tr=document.createElement('tr'),th=document.createElement('th');
   th.scope='row';th.textContent=row.month;tr.append(th);
   for(const value of [row.payment,row.principal,row.interest,row.remaining]){
    const td=document.createElement('td');td.textContent=cad(value);tr.append(td);
   }
   frag.append(tr);
  }
  $('Rows').replaceChildren(frag);
  error.hidden=true;result.hidden=false;
 }catch(e){
  result.hidden=true;error.textContent=e.message;error.hidden=false;
 }
}
function queue(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);}
fields.forEach(f=>f.addEventListener('input',queue));
$('Frequency').addEventListener('change',queue);
draw();
})();

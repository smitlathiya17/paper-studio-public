(function(){
'use strict';
const E=PaperSplitBill,$=id=>document.getElementById('bill'+id);
const currency=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'});
const cad=cents=>currency.format(cents/100);
const people=[{name:'',subtotal:'60.00'},{name:'',subtotal:'40.00'}];
let cards=[];
function drawDiners(){
 cards=people.map((person,i)=>{
  const box=document.createElement('div'), name=document.createElement('input'), cost=document.createElement('input'), remove=document.createElement('button');
  name.type='text';name.maxLength=50;name.placeholder='Person '+(i+1);name.value=person.name;
  name.setAttribute('aria-label','Name for person '+(i+1));name.autocomplete='off';
  cost.type='text';cost.maxLength=12;cost.inputMode='decimal';cost.value=person.subtotal;cost.placeholder='0.00';
  cost.setAttribute('aria-label','Subtotal for person '+(i+1));cost.autocomplete='off';
  name.addEventListener('input',()=>{person.name=name.value;render();});
  cost.addEventListener('input',()=>{person.subtotal=cost.value;render();});
  remove.type='button';remove.textContent='Remove';remove.setAttribute('aria-label','Remove person '+(i+1));remove.disabled=people.length<=2;
  remove.onclick=()=>{if(people.length>2){people.splice(i,1);drawDiners();render();(cards[Math.min(i,cards.length-1)]?.querySelector('input')||$('Add')).focus();}};
  box.append(name,cost,remove);return box;
 });
 $('Diners').replaceChildren(...cards);
 $('Add').disabled=people.length>=20;
}
function render(){
 const mode=$('Mode').value, ordered=mode==='ordered';
 $('Ordered').hidden=!ordered;$('SubBox').hidden=ordered;$('CountBox').hidden=ordered;
 const error=$('Error'),result=$('Result');
 error.hidden=true;result.hidden=true;
 try{
  const n=$('People').valueAsNumber;
  const r=E.calculate({mode,subtotal:ordered?0:E.amount($('Subtotal').value,'Bill subtotal'),people:n,
    individual:ordered?people.map((p,i)=>E.amount(p.subtotal,'Person '+(i+1)+' subtotal')):[],
    taxRate:E.percent($('Tax').value,'Tax'),tipRate:E.percent($('Tip').value,'Tip'),tipBase:$('TipBase').value});
  $('Total').textContent=cad(r.total);$('TotalSubtotal').textContent=cad(r.subtotal);
  $('TotalTax').textContent=cad(r.tax);$('TotalTip').textContent=cad(r.tip);
  const rows=r.shares.map((n,i)=>{
   const tr=document.createElement('tr'), name=document.createElement('th'), share=document.createElement('td');
   name.scope='row';name.textContent=(ordered&&people[i].name.trim())||'Person '+(i+1);
   share.textContent=cad(n);share.className='unitNumber';tr.append(name,share);return tr;
  });
  $('Shares').replaceChildren(...rows);result.hidden=false;
 }catch(e){error.textContent=e.message;error.hidden=false;}
}
$('Add').onclick=()=>{if(people.length<20){people.push({name:'',subtotal:'0.00'});drawDiners();render();cards.at(-1).querySelector('input').focus();}};
for(const id of ['Mode','Subtotal','People','Tax','Tip','TipBase'])$(id).addEventListener('input',render);
drawDiners();render();
})();

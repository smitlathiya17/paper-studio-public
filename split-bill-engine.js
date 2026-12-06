(function(root){
'use strict';
function parseHundredths(raw,max,label,allowBlank=false){
 const str=String(raw).trim();
 if(str===''&&allowBlank)return 0;
 if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(str))throw Error(label+' must be a non-negative number with at most two decimal places.');
 const [whole,fraction='']=str.split('.');
 const n=Number(whole||0)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(n)||n>max)throw Error(label+' is above the supported limit.');
 return n;
}
function amount(raw,label='Amount'){return parseHundredths(raw,100000000,label);}
function percent(raw,label){return parseHundredths(raw,10000,label,true);}
function percentage(base,bps){return Number((BigInt(base)*BigInt(bps)+5000n)/10000n);}
function allocate(total,weights){
 const sum=weights.reduce((a,b)=>a+b,0);
 if(!total)return weights.map(()=>0);
 if(!sum)throw Error('Enter a subtotal greater than zero.');
 const denominator=BigInt(sum);
 const rows=weights.map((w,i)=>{
  const num=BigInt(total)*BigInt(w);
  return {i,cents:Number(num/denominator),remainder:num%denominator};
 });
 const leftover=total-rows.reduce((acc,r)=>acc+r.cents,0);
 const ranked=[...rows].sort((a,b)=>a.remainder===b.remainder?a.i-b.i:a.remainder>b.remainder?-1:1);
 for(let n=0;n<leftover;n++)ranked[n].cents++;
 return rows.map(row=>row.cents);
}
function calculate({mode,subtotal,people,individual,taxRate,tipRate,tipBase}){
 if(!['equal','ordered'].includes(mode)||!['before','after'].includes(tipBase))throw Error('Choose valid split and tip options.');
 const valid=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
 if(!valid(taxRate,10000)||!valid(tipRate,10000))throw Error('Tax and tip rates must be between 0% and 100%.');
 if(mode==='equal'&&(!Number.isInteger(people)||people<2||people>20))throw Error('Enter a whole number of people from 2 to 20.');
 if(mode==='ordered'&&(!Array.isArray(individual)||individual.length<2||individual.length>20||individual.some(v=>!valid(v,100000000))))throw Error('Enter a valid subtotal for each person.');
 const base=mode==='equal'?subtotal:individual.reduce((a,b)=>a+b,0);
 if(!valid(base,100000000)||base===0)throw Error('Enter a total subtotal greater than $0 and no more than $1,000,000.');
 const tax=percentage(base,taxRate),tip=percentage(base+(tipBase==='after'?tax:0),tipRate),total=base+tax+tip;
 const shares=mode==='equal'?allocate(total,Array(people).fill(1)):allocate(tax+tip,individual).map((n,i)=>n+individual[i]);
 return {subtotal:base,tax,tip,total,shares};
}
const api={amount,percent,calculate};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperSplitBill=api;
})(globalThis);

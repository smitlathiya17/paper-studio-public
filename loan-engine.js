(function(root){
'use strict';
function calculate({amount,rate,months,periods,extra=0}){
 if(!Number.isFinite(amount)||amount<.01||amount>1e12)throw Error('Loan amount must be between $0.01 and $1 trillion.');
 if(!Number.isFinite(rate)||rate<0||rate>100)throw Error('Annual interest rate must be between 0% and 100%.');
 if(!Number.isInteger(months)||months<1||months>600)throw Error('Enter a whole number of months from 1 to 600.');
 if(!Number.isFinite(extra)||extra<0||extra>1e12)throw Error('Extra monthly payment must be between $0 and $1 trillion.');
 if(periods!==12&&periods!==2)throw Error('Choose monthly or semiannual compounding.');
 const monthlyRate=Math.expm1(Math.log1p(rate/(100*periods))*periods/12);
 const logGrowth=Math.log1p(monthlyRate);
 const regular=monthlyRate===0?amount/months:amount*(monthlyRate/(-Math.expm1(-months*logGrowth)));
 function schedule(extraPayment){
   const rows=[];
   let remaining=amount, totalInterest=0, prepaidGap=0;
   for(let month=1;month<=months&&remaining>0;month++){
     const interest=remaining*monthlyRate;
     const extraReduction=extraPayment+monthlyRate*prepaidGap;
     // Evaluate the scheduled principal directly to avoid subtracting nearly equal amounts.
     const target=Math.min(remaining,regular*Math.exp((month-1-months)*logGrowth)+extraReduction);
     prepaidGap+=extraReduction;
     const principal=month===months||remaining-target<=amount*Number.EPSILON*8?remaining:target;
     remaining-=principal;
     totalInterest+=interest;
     rows.push({month,payment:principal+interest,principal,interest,remaining});
   }
   return {rows,totalInterest,totalPaid:amount+totalInterest};
 }
 const active=schedule(extra);
 const savings=extra>0?Math.max(0,schedule(0).totalInterest-active.totalInterest):0;
 return {...active,regular,planned:regular+extra,monthsSaved:months-active.rows.length,savings,monthlyRate};
}
const api={calculate};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperLoan=api;
})(globalThis);

(function(root){
'use strict';
function calculate({principal,contribution,rate,years,periods,timing}){
 if(!Number.isFinite(principal)||principal<0||principal>1e12)throw Error('Starting balance must be between $0 and $1 trillion.');
 if(!Number.isFinite(contribution)||contribution<0||contribution>1e12)throw Error('Monthly contribution must be between $0 and $1 trillion.');
 if(!Number.isFinite(rate)||rate<-99.99||rate>100)throw Error('Annual rate must be between −99.99% and 100%.');
 if(!Number.isInteger(years)||years<1||years>100)throw Error('Enter a whole number of years from 1 to 100.');
 if(![1,2,4,12,365].includes(periods)||!['start','end'].includes(timing))throw Error('Choose a compounding frequency and contribution timing.');
 const periodRate=rate/(100*periods);
 const annualLog=periods*Math.log1p(periodRate);
 const monthlyRate=Math.expm1(annualLog/12);
 let balance=principal, interest=0;
 const rows=[];
 for(let year=1;year<=years;year++){
   for(let month=0;month<12;month++){
     if(timing==='start')balance+=contribution;
     const gained=balance*monthlyRate;
     balance+=gained;
     interest+=gained;
     if(timing==='end')balance+=contribution;
   }
   rows.push({year,balance,interest,added:contribution*12*year,paid:principal+contribution*12*year});
 }
 return {rows,annualRate:Math.expm1(annualLog)*100};
}
const api={calculate};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperInterest=api;
})(globalThis);

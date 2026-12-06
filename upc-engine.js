(function(root){
'use strict';
// UPC-A: left digit patterns; right patterns are their bit complements.
const left=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const quiet=12, width=95+quiet*2, height=88, top=4, barHeight=69.25;
function checkDigit(digits){
 if(!/^[0-9]{11}$/.test(digits))throw Error('Enter exactly 11 digits to calculate the check digit.');
 const sum=[...digits].reduce((s,d,i)=>s+Number(d)*(i%2===0?3:1),0);
 return String((10-sum%10)%10);
}
function resolve(input){
 const s=input.replace(/[\s-]/g,'');
 if(!/^[0-9]{11,12}$/.test(s))throw Error('Enter 11 or 12 digits. Spaces and hyphens are optional.');
 const base=s.slice(0,11), expected=checkDigit(base);
 if(s.length===12&&s[11]!==expected)throw Error('Invalid check digit. The first 11 digits require '+expected+', not '+s[11]+'.');
 return {code:base+expected,check:expected,added:s.length===11};
}
function layout(code){
 const {code:digits}=resolve(code);
 const start='101', mid='01010';
 const l=[...digits.slice(0,6)].map(d=>left[Number(d)]).join('');
 const r=[...digits.slice(6)].map(d=>left[Number(d)].replace(/[01]/g,m=>m==='0'?'1':'0')).join('');
 const bits=start+l+mid+r+start;
 const extension=i=>i<10||(i>=45&&i<50)||i>=85;
 const bars=[];
 for(let i=0;i<bits.length;){
  if(bits[i]==='0'){i++;continue;}
  const x=i,tall=extension(i);
  while(i<bits.length&&bits[i]==='1'&&extension(i)===tall)i++;
  bars.push({x:quiet+x,w:i-x,h:barHeight+(tall?5:0)});
 }
 const numbers=[{digit:digits[0],x:quiet/2}];
 for(let i=1;i<=5;i++)numbers.push({digit:digits[i],x:quiet+3+7*i+3.5});
 for(let i=6;i<=10;i++)numbers.push({digit:digits[i],x:quiet+50+7*(i-6)+3.5});
 numbers.push({digit:digits[11],x:quiet+95+quiet/2});
 return {bits,bars,numbers};
}
function svg(code){
 const {bars,numbers}=layout(code);
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+(width*.33).toFixed(2)+'mm" height="'+(height*.33).toFixed(2)+'mm" viewBox="0 0 '+width+' '+height+'"><rect width="'+width+'" height="'+height+'" fill="white"/><g fill="black" shape-rendering="crispEdges">'+
 bars.map(b=>'<rect x="'+b.x+'" y="'+top+'" width="'+b.w+'" height="'+b.h+'"/>').join('')+
 '</g><g fill="black" font-family="monospace" font-size="8" text-anchor="middle">'+
 numbers.map(p=>'<text x="'+p.x+'" y="84">'+p.digit+'</text>').join('')+'</g></svg>';
}
const api={checkDigit,resolve,layout,svg,width,height,quiet,top};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperUPC=api;
})(globalThis);

(function(root){
'use strict';
const ft=.3048, lb=.45359237, inch=ft/12, mi=1609.344, gallon=231*inch**3*1000, imperial=4.54609;
const group=(label,example,units,note='')=>({label,example,units,note});
const groups={
 length:group('Length',[1,'km','mi'],[
 ['mm','Millimetres','mm',.001],['cm','Centimetres','cm',.01],['m','Metres','m',1],
 ['km','Kilometres','km',1000],['in','Inches','in',inch],['ft','Feet','ft',ft],
 ['yd','Yards','yd',3*ft],['mi','Miles','mi',mi],['nmi','Nautical miles','nmi',1852]]),
 mass:group('Mass',[1,'kg','lb'],[
 ['mg','Milligrams','mg',.000001],['g','Grams','g',.001],['kg','Kilograms','kg',1],
 ['t','Metric tonnes','t',1000],['oz','Ounces','oz',lb/16],['lb','Pounds','lb',lb],
 ['st','Stones','st',14*lb],['short-ton','US short tons','US ton',2000*lb]]),
 temperature:group('Temperature',[20,'c','f'],[
 ['c','Celsius','°C'],['f','Fahrenheit','°F'],['k','Kelvin','K']], 'Converts temperature readings, not temperature differences.'),
 data:group('Digital storage',[1,'gb','gib'],[
 ['bit','Bits','bit',1/8],['byte','Bytes','B',1],['kb','Kilobytes','kB',1e3],
 ['mb','Megabytes','MB',1e6],['gb','Gigabytes','GB',1e9],['tb','Terabytes','TB',1e12],
 ['kib','Kibibytes','KiB',1024],['mib','Mebibytes','MiB',1024**2],
 ['gib','Gibibytes','GiB',1024**3],['tib','Tebibytes','TiB',1024**4]], 'kB, MB and GB use powers of 1,000. KiB, MiB and GiB use powers of 1,024. One byte equals eight bits.'),
 speed:group('Speed',[100,'kmh','mph'],[
 ['ms','Metres per second','m/s',1],['kmh','Kilometres per hour','km/h',1000/3600],
 ['mph','Miles per hour','mph',mi/3600],['fts','Feet per second','ft/s',ft],['kn','Knots','kn',1852/3600]]),
 area:group('Area',[1,'m2','ft2'],[
 ['cm2','Square centimetres','cm²',.0001],['m2','Square metres','m²',1],['km2','Square kilometres','km²',1e6],
 ['in2','Square inches','in²',inch**2],['ft2','Square feet','ft²',ft**2],['yd2','Square yards','yd²',(3*ft)**2],
 ['acre','Acres','ac',43560*ft**2],['ha','Hectares','ha',1e4],['mi2','Square miles','mi²',mi**2]]),
 volume:group('Volume',[1,'l','us-gal'],[
 ['ml','Millilitres','mL',.001],['l','Litres','L',1],['m3','Cubic metres','m³',1000],
 ['metric-cup','Metric cups (250 mL)','metric cup',.25],['us-cup','US customary cups','US cup',gallon/16],
 ['us-fl-oz','US fluid ounces','US fl oz',gallon/128],['imp-fl-oz','Imperial fluid ounces','imp fl oz',imperial/160],
 ['us-gal','US gallons','US gal',gallon],['imp-gal','Imperial gallons','imp gal',imperial]],
 'US and Imperial gallons and fluid ounces have different volumes.'),
 time:group('Time',[1,'h','min'],[
 ['ms','Milliseconds','ms',.001],['s','Seconds','s',1],['min','Minutes','min',60],
 ['h','Hours','h',3600],['d','Days (24 hours)','d',86400],['wk','Weeks (7 days)','wk',604800]],
 'Days here are fixed 24-hour durations, not calendar dates.'),
 pressure:group('Pressure',[1,'bar','psi'],[
 ['pa','Pascals','Pa',1],['kpa','Kilopascals','kPa',1000],['mpa','Megapascals','MPa',1e6],
 ['bar','Bars','bar',100000],['atm','Standard atmospheres','atm',101325],['psi','Pounds per square inch','psi',lb*9.80665/inch**2]]),
 energy:group('Energy',[1,'kwh','mj'],[
 ['j','Joules','J',1],['kj','Kilojoules','kJ',1e3],['mj','Megajoules','MJ',1e6],
 ['wh','Watt-hours','Wh',3600],['kwh','Kilowatt-hours','kWh',3.6e6],
 ['kcal','Kilocalories (thermochemical)','kcal',4184]]),
 power:group('Power',[1,'kw','hp'],[
 ['w','Watts','W',1],['kw','Kilowatts','kW',1e3],['mw','Megawatts','MW',1e6],
 ['hp','Mechanical horsepower','hp',550*ft*lb*9.80665]]),
 angle:group('Angle',[180,'deg','rad'],[
 ['deg','Degrees','°',1],['rad','Radians','rad',180/Math.PI],['turn','Turns','turn',360],
 ['grad','Gradians','gon',.9]])
};
function read(raw){
 const s=String(raw).trim().replaceAll('−','-');
 if(!s)return null;
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s))throw Error('Enter a number, such as 2.5 or 1e3.');
 const n=Number(s);
 if(!Number.isFinite(n)||(!n&&/[1-9]/.test(s.split(/e/i)[0])))throw Error('This value is outside the converter’s numeric range.');
 return n;
}
function convert(category,value,from,to){
 const g=Object.hasOwn(groups,category)?groups[category]:null;
 const a=g?.units.find(u=>u[0]===from), b=g?.units.find(u=>u[0]===to);
 if(!a||!b||!Number.isFinite(value))throw Error('Choose valid units and enter a number.');
 let result=value;
 if(category==='temperature'){
   const min={c:-273.15,f:-459.67,k:0}[from];
   if(value<min)throw Error('Temperature cannot be below absolute zero.');
   if(from!==to){
     if(value===min)result={c:-273.15,f:-459.67,k:0}[to];
     else {
       const c=from==='c'?value:from==='k'?value-273.15:(value-32)*(5/9);
       result=to==='c'?c:to==='k'?c+273.15:c*(9/5)+32;
     }
   }
 }else if(from!==to)result=value*(a[3]/b[3]);
 if(!Number.isFinite(result)||(category!=='temperature'&&value!==0&&result===0))throw Error('This conversion is outside the numeric range.');
 return result===0?0:result;
}
const normal=new Intl.NumberFormat('en-CA',{maximumSignificantDigits:12,useGrouping:true});
const plain=new Intl.NumberFormat('en-CA',{maximumSignificantDigits:12,useGrouping:false});
function format(value,group=true){
 const a=Math.abs(value);
 if(a>0&&(a<1e-6||a>=1e12))return value.toExponential(11).replace(/(\.\d*?[1-9])0+e|\.0+e/,(_,fraction)=>(fraction||'')+'e');
 return (group?normal:plain).format(value);
}
const api={groups,read,convert,format};
if(typeof module==='object'&&module.exports)module.exports=api;
else root.PaperUnits=api;
})(globalThis);

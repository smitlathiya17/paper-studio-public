(function(root){
'use strict';
function create(P){
 const names=P.PDFName.of, color=P.rgb(.075,.142,.18);
 function inspect(doc){
  const acro=doc.catalog.lookup(names('AcroForm'));
  if(acro instanceof P.PDFDict&&acro.has(names('XFA')))throw Error('This PDF uses an XFA form, which is not supported.');
  if(doc.catalog.has(names('Perms')))throw Error('This PDF is certified or restricts editing. Choose an unsigned copy.');
  const form=doc.getForm(),fields=form.getFields();let skipped=0;
  for(const field of fields)if(field instanceof P.PDFSignature){
   const val=field.acroField.dict.lookup(names('V'));if(val&&String(val)!=='null')throw Error('This PDF already has a digital signature. Choose an unsigned copy.');
  }
  const inputs=[];
  for(const f of fields){
   const name=f.getName();
   if(f.isReadOnly()){skipped++;continue}
   if(f instanceof P.PDFTextField&&!f.isPassword()&&!f.isFileSelector()&&!f.isRichFormatted())inputs.push({name,type:'text',value:f.getText()??'',multiline:f.isMultiline(),max:f.getMaxLength()});
   else if(f instanceof P.PDFCheckBox)inputs.push({name,type:'check',value:f.isChecked()});
   else if(f instanceof P.PDFRadioGroup)inputs.push({name,type:'radio',value:f.getSelected()??'',options:f.getOptions()});
   else if(f instanceof P.PDFDropdown&&!f.isMultiselect())inputs.push({name,type:'pick',value:f.getSelected()[0]??'',options:f.getOptions(),free:f.isEditable()});
   else if(f instanceof P.PDFOptionList&&!f.isMultiselect())inputs.push({name,type:'pick',value:f.getSelected()[0]??'',options:f.getOptions()});
   else skipped++;
  }
  return {inputs,form,skipped};
 }
 async function make(doc,changes,marks){
  const {inputs,form}=inspect(doc);
  const plain=await doc.embedFont(P.StandardFonts.Helvetica),script=await doc.embedFont(P.StandardFonts.TimesRomanItalic);
  if(changes.size){
   const byName=new Map(inputs.map(v=>[v.name,v]));
   for(const [key,value] of changes){
    const info=byName.get(key);if(!info)throw Error('Can’t fill this field: '+key);
    const field=form.getField(key);
    try{
     if(info.type==='text'){
      for(const line of value.split(/\r?\n/))plain.encodeText(line);
      field.setText(value||undefined);field.defaultUpdateAppearances(plain);
     }else if(info.type==='check'){if(value)field.check();else field.uncheck();}
     else if(!value){field.clear();if(info.type!=='radio')field.defaultUpdateAppearances(plain)}
     else if(info.type==='radio'){field.select(value);}
     else{plain.encodeText(value);field.select(value);field.defaultUpdateAppearances(plain);}
    }catch{throw Error('Check “'+key+'”: the value may be too long, or use characters the form font can’t display.')}
   }
  }
  for(const m of marks){
   const page=doc.getPage(m.page-1),v=m.v,u=v.userUnit||1;
   const xy=(a,b)=>{const [x,y]=v.convertToPdfPoint(a,b);return {x,y}};
   if(m.mode==='draw'){
    const thickness=Math.max(1,Math.min(2.6,m.w/72))/u;
    for(const stroke of m.strokes){
     const points=stroke.map(([x,y])=>xy(m.x+x*m.w,m.y+y*m.w));
     if(points.length===1)page.drawCircle({...points[0],size:thickness/2,color});
     for(let i=1;i<points.length;i++)page.drawLine({start:points[i-1],end:points[i],thickness,lineCap:P.LineCapStyle.Round,color});
    }
   } else {
    const font=m.mode==='typed'?script:plain;
    try{font.encodeText(m.text)}catch{throw Error('This text uses characters the PDF font can’t display. Use plain Latin text or draw your signature.')}
    page.drawText(m.text,{...xy(m.x,m.y+m.size),font,color,size:m.size/u,rotate:P.degrees(v.rotation)});
   }
  }
  return doc.save({updateFieldAppearances:false});
 }
 function normalize(strokes){
  const all=strokes.flat();if(all.length<2)return null;
  const loX=Math.min(...all.map(p=>p[0])),loY=Math.min(...all.map(p=>p[1])),hiX=Math.max(...all.map(p=>p[0])),hiY=Math.max(...all.map(p=>p[1]));
  if(hiX-loX<4&&hiY-loY<4)return null;
  const scale=Math.max(hiX-loX,(hiY-loY)/1.4,4);
  return {strokes:strokes.map(s=>s.map(([x,y])=>[(x-loX)/scale,(y-loY)/scale])),h:Math.max(.025,(hiY-loY)/scale)};
 }
 return {inspect,make,normalize};
}
const api={create};if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperFillEngine=api;
})(globalThis);

(function(root){
'use strict';
const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main', office='http://schemas.openxmlformats.org/officeDocument/2006/relationships', decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
function escapeXML(s){
 return Array.from(s,c=>{const n=c.codePointAt(0);return n===9||n===10||n===13||n>=32&&n<=0xd7ff||n>=0xe000&&n<=0xfffd||n>=0x10000?c:''}).join('').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}
function lines(items){
 const result=[];let line=null,last=null;
 function flush(){
  if(line?.text.trim()){
   result.push({text:line.text.trim(),size:Math.max(8,Math.min(28,Math.round(line.size||11))),rtl:line.rtl>line.ltr});
  }
  line=last=null;
 }
 for(const t of items){
  if(typeof t.str!=='string')continue;
  if(!t.str){if(t.hasEOL)flush();continue}
  const a=t.transform??[], x=a[4]??0,y=a[5]??0,angle=Math.atan2(a[1]??0,a[0]??1),size=Math.abs(t.height)||Math.hypot(a[2]??0,a[3]??0)||11;
  const cos=Math.cos(angle),sin=Math.sin(angle),across=-sin*x+cos*y,along=cos*x+sin*y;
  if(last&&(Math.abs(angle-last.angle)>.12||Math.abs(across-last.across)>Math.max(2,Math.min(size,last.size)*.53)))flush();
  if(!line)line={text:'',size,rtl:0,ltr:0};
  if(last&&t.dir!=='rtl'&&last.dir!=='rtl'&&!/\s$/.test(line.text)&&!/^\s/.test(t.str)){
   const gap=along-last.along-last.width;
   if(gap>Math.max(1.3,Math.min(size,last.size)*.16))line.text+=gap>Math.max(26,size*3)?'    ':' ';
  }else if(last&&t.dir!==last.dir&&!/\s$/.test(line.text)&&!/^\s/.test(t.str))line.text+=' ';
  line.text+=t.str;line.size=Math.max(line.size,size);line[t.dir==='rtl'?'rtl':'ltr']+=t.str.trim().length;
  last={angle,across,along,size,width:Math.abs(t.width)||0,dir:t.dir};
  if(t.hasEOL)flush();
 }
 flush();return result;
}
function paragraph(row,br){
 const sz=Number.isInteger(row.size)?row.size*2:22, pProp=(br?'<w:pageBreakBefore/>':'')+(row.rtl?'<w:bidi/>':'')+'<w:spacing w:after="45"/>';
 const body=escapeXML(row.text);
 return '<w:p><w:pPr>'+pProp+'</w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/>'+(row.placeholder?'<w:i/>':'')+'<w:sz w:val="'+sz+'"/><w:szCs w:val="'+sz+'"/>'+(row.rtl?'<w:rtl/>':'')+'</w:rPr><w:t xml:space="preserve">'+body+'</w:t></w:r></w:p>';
}
async function docx(pages,zip){
 if(!pages.some(p=>p.rows.length))throw Error('No selectable text found in these pages. Scanned PDFs need OCR before conversion.');
 const paragraphs=pages.flatMap((p,i)=>(p.rows.length?p.rows:[{text:'[PDF page '+p.number+': no selectable text]',placeholder:true,size:11}]).map((row,j)=>paragraph(row,i>0&&j===0)));
 const entries={
  '[Content_Types].xml':decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  '_rels/.rels':decl+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="word/document.xml"/></Relationships>',
  'word/document.xml':decl+'<w:document xmlns:w="'+w+'"><w:body>'+paragraphs.join('')+'<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>'
 };
 return zip(Object.entries(entries).map(([filename,content])=>({filename,blob:new Blob([content])})),mime);
}
const api={lines,docx,mime};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperWordEngine=api;
})(globalThis);

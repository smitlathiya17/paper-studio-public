(function(root){
'use strict';
// Narrow support by design: direct page text with standard Type 1 fonts and ASCII.
const standard=/^(Helvetica(?:-Bold|-Oblique|-BoldOblique)?|Times-(?:Roman|Bold|Italic|BoldItalic)|Courier(?:-Bold|-Oblique|-BoldOblique)?)$/;
const whitespace=/[\0\t\n\f\r ]/, delim=/[()[\]<>%/{}]/, number=/^[+-]?(?:\d+\.?\d*|\.\d+)$/;
function latin(bytes){let out='';for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));return out}
function lex(s){
 let i=0;
 const tokens=[];
 function trivia(){while(i<s.length){if(whitespace.test(s[i]))i++;else if(s[i]==='%'){while(i<s.length&&!/[\r\n]/.test(s[i]))i++}else break}}
 function token(level=0){
  if(level>32)throw Error('Nested PDF content');
  trivia();if(i===s.length)return null;
  const start=i,c=s[i++];
  if(c==='('){
   let n=1;
   while(i<s.length&&n){const k=s[i++];if(k==='\\'){if(s[i]==='\r'&&s[i+1]==='\n')i++;i++}else if(k==='(')n++;else if(k===')')n--}
   if(n)throw Error('Unclosed PDF string');
   return {kind:'literal',start,end:i,value:s.slice(start+1,i-1)};
  }
  if(c==='<'&&s[i]!=='<'){
   const end=s.indexOf('>',i);if(end<0)throw Error('Unclosed hex string');
   const value=s.slice(i,end).replace(/[\0\t\n\f\r ]/g,'');if(!/^[0-9a-f]*$/i.test(value))throw Error('Invalid hex string');
   i=end+1;return {kind:'hex',start,end:i,value};
  }
  if(c==='['||c==='<'){
   const close=c==='['?']':'>>',value=[];
   if(c==='<')i++;
   for(;;){trivia();if(s.startsWith(close,i)){i+=close.length;break}const t=token(level+1);if(!t)throw Error('Unclosed array/dictionary');value.push(t)}
   return {kind:c==='['?'array':'dict',start,end:i,value};
  }
  if(c!=='/'&&delim.test(c))throw Error('Unexpected PDF delimiter');
  while(i<s.length&&!whitespace.test(s[i])&&!delim.test(s[i]))i++;
  const raw=s.slice(start,i);
  return {kind:c==='/'?'name':number.test(raw)?'number':'word',value:c==='/'?raw.slice(1).replace(/#([0-9a-f]{2})/gi,(_,n)=>String.fromCharCode(parseInt(n,16))):raw};
 }
 for(let t;(t=token());){
  if(t.kind==='word'&&t.value==='BI')throw Error('Inline image');
  tokens.push(t);if(tokens.length>125000)throw Error('Too many page tokens');
 }
 return tokens;
}
function create(P){
 const name=P.PDFName.of;
 function resourceBytes(stream,max){
  if(!(stream instanceof P.PDFRawStream)||stream.getContentsSize()>max)return null;
  const filter=stream.dict.lookup(name('Filter'));
  const filters=filter instanceof P.PDFArray?filter.asArray().map(String):filter?[String(filter)]:[];
  if(!['','/FlateDecode','/ASCII85Decode','/ASCII85Decode,/FlateDecode'].includes(filters.join(','))||stream.dict.has(name('DecodeParms')))return null;
  const bytes=P.decodePDFRawStream(stream).decode();return bytes.length<=max?bytes:null;
 }
 // Only admit bytes confirmed by both the PDF Unicode map and the embedded font glyph table.
 function asciiSubset(get){
  try{
   if(!/^\/[A-Z]{6}\+/.test(String(get('BaseFont'))))return null;
   if(get('Encoding')&&String(get('Encoding'))!=='/WinAnsiEncoding')return null;
   const fd=get('FontDescriptor'),flags=Number(String(fd?.lookup(name('Flags'))));
   if(!Number.isInteger(flags)||!(flags&4)||(flags&32))return null;
   const uni=resourceBytes(get('ToUnicode'),100_000),tt=resourceBytes(fd.lookup(name('FontFile2')),2_000_000);
   if(!uni||!tt)return null;
   const map=latin(uni).replace(/%[^\r\n]*/g,'');
   if(/\b(?:usecmap|beginbfrange)\b/.test(map))return null;
   const space=[...map.matchAll(/(\d+)\s+begincodespacerange\s*<([0-9a-f]{2})>\s*<([0-9a-f]{2})>\s*endcodespacerange/gi)];
   const chars=[...map.matchAll(/(\d+)\s+beginbfchar([\s\S]*?)endbfchar/gi)];
   if(space.length!==1||+space[0][1]!==1||chars.length!==1)return null;
   const lo=parseInt(space[0][2],16),hi=parseInt(space[0][3],16),mapped=new Map(),pairs=[...chars[0][2].matchAll(/<([0-9a-f]{2})>\s*<([0-9a-f]{4})>/gi)];
   if(pairs.length!==+chars[0][1]||chars[0][2].replace(/<([0-9a-f]{2})>\s*<([0-9a-f]{4})>/gi,'').trim())return null;
   for(const [,a,b] of pairs){const k=parseInt(a,16);if(mapped.has(k)||k<lo||k>hi)return null;mapped.set(k,parseInt(b,16));}
   const dv=new DataView(tt.buffer,tt.byteOffset,tt.byteLength),h=i=>dv.getUint16(i),u=i=>dv.getUint32(i);
   if(u(0)!==0x00010000)return null;
   let cmap=null,maxp=null;
   for(let i=0,j=12;i<h(4)&&i<100;i++,j+=16){
    const tag=u(j),off=u(j+8),len=u(j+12);if(off+len>tt.length)return null;
    if(tag===0x636d6170)cmap=[off,len];if(tag===0x6d617870)maxp=[off,len];
   }
   if(!cmap||!maxp||maxp[1]<6||cmap[1]<12)return null;
   const [at,len]=cmap,glyphCount=h(maxp[0]+4);
   // The single Macintosh Roman format-6 mapping verified in the sample.
   if(h(at)!==0||h(at+2)!==1||h(at+4)!==1||h(at+6)!==0)return null;
   const tab=at+u(at+8);if(tab<at+12||tab+10>at+len||h(tab)!==6)return null;
   const bytes=h(tab+2),start=h(tab+6),count=h(tab+8);
   if(bytes<10+2*count||tab+bytes>at+len)return null;
   const first=Number(String(get('FirstChar'))),last=Number(String(get('LastChar'))),widths=get('Widths');
   if(!(widths instanceof P.PDFArray)||!Number.isInteger(first)||!Number.isInteger(last))return null;
   let allowed='';
   for(let code=32;code<127;code++){
    if(mapped.get(code)!==code||code<start||code>=start+count||code<first||code>last||code-first>=widths.size())continue;
    const glyph=h(tab+10+2*(code-start)),width=Number(String(widths.lookup(code-first)));
    if(glyph>0&&glyph<glyphCount&&Number.isFinite(width)&&width>0)allowed+=String.fromCharCode(code);
   }
   return allowed.length?allowed:null;
  }catch{return null}
 }
 function fontSupported(font){
  if(!(font instanceof P.PDFDict))return false;
  const get=k=>font.lookup(name(k));
  if(String(get('Subtype'))==='/TrueType')return asciiSubset(get);
  return String(get('Subtype'))==='/Type1'&&standard.test(String(get('BaseFont')).slice(1))&&
   (!get('Encoding')||['/WinAnsiEncoding','/StandardEncoding'].includes(String(get('Encoding'))))&&
   !['ToUnicode','FontDescriptor','Widths'].some(k=>font.has(name(k)));
 }
 function inspect(doc,pageIndex){
  const page=doc.getPage(pageIndex),raw=page.node.get(name('Contents')),contents=doc.context.lookup(raw),parts=[],runs=[];
  // A multi-stream page can carry text state across members. Treat it as one
  // stream only when the array holds exactly one stream; never edit shared refs.
  const refs=contents instanceof P.PDFArray?Array.from({length:contents.size()},(_,i)=>contents.get(i)):raw?[raw]:[];
  if(refs.length!==1)return {runs,parts};
  const stream=doc.context.lookup(refs[0]);
  if(!(stream instanceof P.PDFRawStream)||stream.getContentsSize()>2_000_000)return {runs,parts};
  try{
   const bytes=resourceBytes(stream,4_000_000);if(!bytes)return {runs,parts};
   const s=latin(bytes),tokens=lex(s),res=page.node.Resources(),fonts=res?.lookup(name('Font')),fontCache=new Map();
   let inText=false,font=false,args=[],stack=[];
   function add(t){
    if(!font||!inText||!t||!['literal','hex'].includes(t.kind))return;
    const value=latin((t.kind==='literal'?P.PDFString.of(t.value):P.PDFHexString.of(t.value)).asBytes());
    if(valid(value,font))runs.push({id:runs.length,start:t.start,end:t.end,value,allowed:font});
   }
   for(const t of tokens){
    if(t.kind!=='word'){args.push(t);continue}
    const op=t.value;
    if(['true','false','null'].includes(op)){args.push(t);continue}
    if(op==='q')stack.push(font);
    if(op==='Q')font=stack.pop()??false;
    if(op==='BT')inText=true;
    if(op==='ET')inText=false;
    if(op==='Tf'){
     const f=args.length===2&&args[0].kind==='name'&&args[1].kind==='number'?args[0].value:null;
     if(f!==null&&!fontCache.has(f))fontCache.set(f,fonts instanceof P.PDFDict&&fontSupported(fonts.lookup(name(f))));
     font=fontCache.get(f)??false;
    }
    if(op==='Tj'||op==="'"){if(args.length===1)add(args[0])}
    if(op==='"'){if(args.length===3)add(args[2])}
    if(op==='TJ'&&args.length===1&&args[0].kind==='array'&&args[0].value.every(x=>['number','literal','hex'].includes(x.kind))){
     for(const segment of args[0].value)if(segment.kind!=='number')add(segment);
    }
    args=[];
   }
   parts.push(s);return {runs,parts};
  }catch{return {runs:[],parts:[]}}
 }
 function valid(v,allowed=true){return typeof v==='string'&&v.trim()&&/^[ -~]{1,2000}$/.test(v)&&(allowed===true||typeof allowed==='string'&&[...v].every(c=>allowed.includes(c)));}
 function cleanGenerations(doc){
  const ctx=doc.context,objects=ctx.enumerateIndirectObjects(),byNumber=new Map(),seen=new Set();
  for(const [ref] of objects){const n=ref.objectNumber;if(!byNumber.has(n))byNumber.set(n,[]);byNumber.get(n).push(ref);}
  if(![...byNumber.values()].some(rs=>rs.length>1))return;
  const pending=Object.values(ctx.trailerInfo);
  while(pending.length){
   const value=pending.pop();if(!value||seen.has(value))continue;seen.add(value);
   if(value instanceof P.PDFRef)pending.push(ctx.lookup(value));
   else if(value instanceof P.PDFDict)for(const [,v] of value.entries())pending.push(v);
   else if(value instanceof P.PDFArray)for(const v of value.asArray())pending.push(v);
   else if(value instanceof P.PDFRawStream||value instanceof P.PDFContentStream)pending.push(value.dict);
  }
  for(const refs of byNumber.values()){
   if(refs.length<2)continue;
   const current=refs.filter(r=>seen.has(r));
   if(current.length>1)throw Error('Can’t safely save this PDF’s revision history.');
   const keep=current[0]??refs.reduce((a,b)=>a.generationNumber>b.generationNumber?a:b);
   for(const ref of refs)if(ref!==keep)ctx.delete(ref);
  }
 }
 function hasCredentials(doc){
  const a=doc.catalog.lookup(name('AF'));return a instanceof P.PDFArray&&a.asArray().some(ref=>String(doc.context.lookup(ref)?.lookup?.(name('AFRelationship')))==='/C2PA_Manifest');
 }
 async function rewrite(doc,changes){
  cleanGenerations(doc);
  for(const [i,replacements] of changes){
   if(!replacements.size)continue;
   const {runs,parts}=inspect(doc,i),ranges=[];
   for(const [id,value] of replacements){
    const item=runs[id];if(!item||!valid(value,item.allowed))throw Error('This text can’t be replaced in the original font.');
    if(value!==item.value){const hex='<'+Array.from(value,ch=>ch.charCodeAt(0).toString(16).padStart(2,'0')).join('')+'>';ranges.push({...item,hex})}
   }
   if(!ranges.length)continue;
   let rewritten=parts[0];
   for(const item of ranges.sort((a,b)=>b.start-a.start))rewritten=rewritten.slice(0,item.start)+item.hex+rewritten.slice(item.end);
   const bytes=Uint8Array.from(rewritten,c=>c.charCodeAt(0));
   doc.getPage(i).node.set(name('Contents'),doc.context.register(doc.context.flateStream(bytes)));
  }
  return doc.save({updateFieldAppearances:false,useObjectStreams:false});
 }
 return {inspect,valid,rewrite,hasCredentials};
}
const api={create};if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperTextEngine=api;
})(globalThis);

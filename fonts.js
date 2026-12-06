(function(){
'use strict';
const $=x=>document.getElementById('psFont'+x);
const entries=[
 ['googlesans','Google Sans','Google','Official open font','Rounded, approachable sans serif. Google uses it in its brand typography.','sans-serif','https://partnermarketinghub.withgoogle.com/brands/google-assistant/overview/color-palette-and-typography/',400,700],
 ['monasans','Mona Sans','GitHub','Official open font','Versatile sans serif with an industrial feel. GitHub uses it in its brand system.','sans-serif','https://github.com/github/mona-sans',200,900],
 ['geist','Geist','Vercel','Official open font','Crisp, modern typography from Vercel for interfaces and product design.','sans-serif','https://github.com/vercel/geist-font',100,900],
 ['ibmplexsans','IBM Plex Sans','IBM','Official open font','IBM’s corporate sans serif, designed for both interfaces and editorial use.','sans-serif','https://github.com/IBM/plex',100,700],
 ['inter','Inter','Apple-style','Inspired alternative','A clean interface font in the spirit of Apple’s San Francisco. It is not SF Pro.','sans-serif','https://developer.apple.com/design/human-interface-guidelines/typography',100,900],
 ['manrope','Manrope','Spotify-style','Inspired alternative','A geometric sans serif with a friendly feel. It is not Spotify Mix.','sans-serif','https://newsroom.spotify.com/2024-05-22/introducing-spotify-mix-our-new-and-exclusive-font/',200,800],
 ['bebasneue','Bebas Neue','Cinema headlines','Display font','A condensed, uppercase display face for a cinematic headline. Regular weight only.','sans-serif','https://github.com/google/fonts/tree/main/ofl/bebasneue',400,400],
 ['playfairdisplay','Playfair Display','Luxury editorial','Serif font','A high-contrast serif for jewellery, editorial and fashion-style headlines.','serif','https://github.com/google/fonts/tree/main/ofl/playfairdisplay',400,900],
 ['librebaskerville','Libre Baskerville','Coach-style','Inspired alternative','A bold heritage serif, inspired by Coach’s classic New York lettering. Not the Coach wordmark.','serif','https://www.coach.com/stories/guides/story-of-the-horse-and-carriage-logo',400,700],
 ['dmsans','DM Sans','Facebook-style','Inspired alternative','An approachable geometric sans similar in feel to Facebook Sans, not Meta’s custom typeface.','sans-serif','https://www.meta.com/design-at-meta/blog/redefining-facebooks-brand-identity/',100,1000],
 ['plusjakartasans','Plus Jakarta Sans','Instagram-style','Inspired alternative','A friendly geometric sans for modern social graphics. Not Instagram Sans.','sans-serif','https://www.meta.com/design-at-meta/blog/the-new-instagram-brand-identity/',200,800],
 ['pacifico','Pacifico','Instagram-style script','Inspired alternative','A casual brush script inspired by the feel of Instagram’s older cursive lettering, not its logo or Instagram Pen. Regular weight only.','cursive','https://www.meta.com/design-at-meta/blog/behind-instagrams-brand-evolution-movement-inclusivity-and-a-new-purpose/',400,400],
 ['bodonimoda','Bodoni Moda','Burberry-style','Inspired alternative','A sharp, high-contrast serif for fashion headlines, inspired by Burberry’s heritage lettering. Not the Burberry wordmark.','serif','https://www.burberryplc.com/company/history',400,900],
 ['oswald','Oswald','Ferrari-style','Inspired alternative','A condensed sans for motorsport posters and headlines. Not Ferrari Sans or the Ferrari wordmark.','sans-serif','https://www.ferrari.com/en-EN/formula1',200,700],
 ['redhatdisplay','Red Hat Display','Red Hat','Official open font','Red Hat’s own display typeface, used for headings and in its logo.','sans-serif','https://www.redhat.com/en/about/brand/standards/typography',300,900],
 ['mozillaheadline','Mozilla Headline','Mozilla','Official open font','Mozilla’s own headline typeface, designed to keep letter spacing consistent across weights.','sans-serif','https://protocol.mozilla.org/docs/fundamentals/typography',200,700]
].map(([id,name,brand,label,desc,fallback,link,min,max])=>({id,name,brand,label,desc,fallback,link,min,max}));
const initial='Paper Studio\nMake it yours.';
const initialFont='googlesans';
let selected=entries[0], generation=0;
const preview=$('Preview'), text=$('Text'), find=$('Search'), weight=$('Weight'), status=$('Status');
const color=(v,fallback)=>/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
const family=f=>'"'+f.name+'", '+f.fallback;
const size=()=>Math.max(16,Math.min(96,Number($('Size').value)||54));
const effective=f=>Math.max(f.min,Math.min(f.max,Number(weight.value)));
const input=()=>text.value.trim()?text.value:'';
const buttons=new Map();
for(const f of entries){
 const btn=document.createElement('button'), sample=document.createElement('span'), label=document.createElement('span');
 btn.type='button'; btn.setAttribute('aria-label',f.name+' · '+f.brand);btn.setAttribute('aria-pressed','false');
 sample.className='ps-font-card-sample'; sample.style.fontFamily=family(f);sample.style.fontWeight=String(Math.min(600,f.max));
 label.className='ps-font-card-label'; label.textContent=f.name+' · '+f.brand;btn.append(sample,label);
 btn.onclick=()=>{selected=f;render()};
 buttons.set(f.id,{btn,sample});$('List').append(btn);
 const li=document.createElement('li'), a=document.createElement('a'), ofl=document.createElement('a');
 a.href=f.link;a.textContent=f.brand+' reference';a.target='_blank';a.rel='noopener noreferrer';
 ofl.href='https://github.com/google/fonts/blob/main/ofl/'+f.id+'/OFL.txt';ofl.textContent=f.name+' license';ofl.target='_blank';ofl.rel='noopener noreferrer';
 li.append(a,' · ',ofl);$('Sources').append(li);
}
function render(){
 generation++; status.textContent='';
 const value=input(), query=find.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
 let count=0;
 for(const f of entries){
  const {btn,sample}=buttons.get(f.id);
  const bag=[f.name,f.brand,f.label,f.desc,f.fallback].join(' ').toLowerCase();
  btn.hidden=!query.every(q=>bag.includes(q)); if(!btn.hidden)count++;
  btn.setAttribute('aria-pressed',String(f===selected));
  sample.textContent=value.split('\n')[0]||'Aa 123';
 }
 $('Empty').hidden=!!count;
 preview.textContent=value||'Aa 123'; preview.style.fontFamily=family(selected);
 preview.style.fontWeight=effective(selected);preview.style.fontSize=size()+'px';
 preview.style.color=color($('Ink').value,'#263246');preview.style.backgroundColor=color($('Bg').value,'#ffffff');
 $('Name').textContent=selected.name;$('Badge').textContent=selected.label;$('Description').textContent=selected.desc;
 weight.disabled=selected.min===selected.max; $('Save').disabled=!value;
}
async function clipboard(value){
 if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(value);return true}catch{}}
 const field=document.createElement('textarea');field.value=value;field.style.cssText='position:fixed;left:-10000px';document.body.append(field);
 field.select();let ok=false;try{ok=document.execCommand('copy')}catch{}finally{field.remove();$('Copy').focus()}return ok;
}
$('Copy').onclick=async()=>{
 const gen=generation;
 const css='font-family: '+family(selected)+';\nfont-size: '+size()+'px;\nfont-weight: '+effective(selected)+';\nline-height: 1.18;\ncolor: '+color($('Ink').value,'#263246')+';\nbackground-color: '+color($('Bg').value,'#ffffff')+';';
 const ok=await clipboard(css); if(gen===generation)status.textContent=ok?'CSS copied. Load the font on the destination page too.':'Clipboard unavailable in this browser.';
};
function wrap(ctx,value,max){
 const out=[];
 for(const part of value.replace(/\r\n?/g,'\n').split('\n')){
  let line='';
  const tokens=part.match(/\S+\s*|^\s+/gu)||[];
  for(const token of tokens){
   if(line&&ctx.measureText(line+token.trimEnd()).width>max){out.push(line.trimEnd());line=''}
   if(ctx.measureText(token.trimEnd()).width<=max){line+=token;continue}
   const letters=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(token),x=>x.segment):Array.from(token);
   for(const c of letters){
    if(line&&ctx.measureText(line+c).width>max){out.push(line.trimEnd());line=''}
    line+=c;
   }
  }
  out.push(line.trimEnd());
 }
 return out;
}
$('Save').onclick=async()=>{
 const gen=generation, face=selected, value=input(), pixel=size(), w=effective(face), fg=preview.style.color, bg=preview.style.backgroundColor;
 const spec=w+' '+pixel+'px '+family(face);
 try{
  const fonts=await document.fonts.load(spec,value);
  if(!fonts.some(f=>f.status==='loaded'&&f.family.replace(/['"]/g,'')===face.name))throw Error('Font not loaded');
  if(gen!==generation)return;
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
  ctx.font=spec;
  const margin=Math.max(20,Math.ceil(pixel*.5)), width=720, lines=wrap(ctx,value,width-margin*2), step=Math.ceil(pixel*1.18);
  const height=Math.max(110,lines.length*step+2*margin); const scale=Math.min(2,8192/height,Math.sqrt(12000000/(width*height)));
  canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale);
  ctx.scale(scale,scale);ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
  ctx.fillStyle=fg;ctx.font=spec;ctx.textBaseline='alphabetic';
  for(const [i,line] of lines.entries())ctx.fillText(line,margin,margin+i*step+Math.ceil(pixel*.85));
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('No PNG');
  if(gen!==generation)return;
  const url=URL.createObjectURL(blob), a=document.createElement('a');a.href=url;a.download='paper-studio-'+face.id+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  status.textContent='PNG saved.';
 }catch{if(gen===generation)status.textContent='Couldn’t render this font as a PNG.';}
};
$('Reset').onclick=()=>{text.value=initial;find.value='';$('Size').value='54';weight.value='600';$('Ink').value='#263246';$('Bg').value='#ffffff';selected=entries.find(f=>f.id===initialFont);render()};
[text,find,$('Size'),weight,$('Ink'),$('Bg')].forEach(el=>el.addEventListener('input',render));
render();
})();

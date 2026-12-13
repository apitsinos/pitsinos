'use strict';
const page=document.body.dataset.page,root=page==='catalog'?'':'../',main=document.getElementById('main'),$=id=>document.getElementById(id),params=new URLSearchParams(location.search);
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g,'').replace(/[^a-z0-9]+/g,' ').trim(),pad=i=>String(i).padStart(2,'0');
function save(k,v){try{localStorage.setItem('pl1'+k,JSON.stringify(v))}catch{}}
function get(k,f){try{return JSON.parse(localStorage.getItem('pl1'+k))??f}catch{return f}}
const saved=new Set(get('saved',[])),done=new Set(get('plan',[])),find=id=>D.find(x=>x.id==id),keys=Object.keys(B),books=v=>[...new Set(D.filter(x=>!v||x.v==v).flatMap(x=>x.files))];
const url=(k,id,at)=>root+'read/index.html?book='+k+(id?'&work='+id:'')+(at?'&at='+encodeURIComponent(at):'');
const openBtn=(k,id,at)=>'<a class="btn solid" href="'+url(k,id,at)+'">Read online</a>',epub=k=>'<a class="btn" href="'+root+B[k].file+'" download>EPUB ↓</a>';
const search=hint=>'<label class="search"><svg width="20" height="20" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="9" r="7"/><path d="m14 14 6 6"/></svg><input type="search" aria-label="'+hint+'" placeholder="'+hint+'" id="q"></label>';
const intro=(h,p)=>'<div class="wrap"><div class="intro"><span class="eyebrow">Great Books of the Western World</span><h1>'+h+'</h1><p>'+p+'</p></div>';
const volumeSelect='<select id="volume" aria-label="Volume"><option value="">All volumes</option>'+V.slice(1).map((v,i)=>'<option value="'+(i+1)+'">'+pad(i+1)+' · '+esc(v)+'</option>').join('')+'</select>';
const icon=v=>'<div aria-hidden="true" class="book" style="--cover:'+['#31475b','#25544b','#833e37','#776039','#294456','#675064'][v%6]+'">'+pad(v)+'</div>';
const no='<div class="empty">No matching entries. Try another title or volume.</div>';
const meta=r=>[r.a,r.b,r.g,r.t,V[r.v],...r.sub].join(' ');
const available=r=>Boolean(r.files.length||r.pdfStart||r.pdfFile);
const pendingCount=D.filter(r=>!available(r)).length;
function pdfActions(r){
 const editions=[{file:r.pdfFile,page:r.pdfPage,title:r.pdfEdition},...(r.pdfParts||[])];
 return editions.map(({file,page,title})=>{
  const href=root+esc(file),start=page?'#page='+page:'';
  return '<div class="actions edition-option">'+(editions.length>1||r.files.length?'<small>'+esc(title)+'</small>':'')+
   '<a class="btn solid" href="'+href+start+'">Open PDF</a><a class="btn" href="'+href+'" download>Download PDF ↓</a></div>';
 }).join('');
}
const pdfLink=(i,label)=>'<a href="'+root+IDEAS[i].file+'">'+esc(label)+'</a>';
function editionSource(k){
 const {source,sourceUrl}=B[k],label=esc(source||(k.startsWith('pg')?'Project Gutenberg '+k.slice(2):'Local EPUB'));
 return sourceUrl?'<a href="'+esc(sourceUrl)+'">'+label+'</a>':label;
}
function translation(k,r){
 const names=B[k].source&&B[k].translator?.length?B[k].translator.join(', '):r?.hostedTranslator||'';
 return names?' · '+esc(names):'';
}
function editionButtons(r){
 const preferred=r.files.some(k=>B[k].source==='Standard Ebooks');
 if(!preferred&&r.files.length===1)return openBtn(r.files[0],r.id)+epub(r.files[0]);
 return r.files.map((k,i)=>{
  const primary=preferred&&i===0;
  const partNumber=i+(preferred?0:1);
  const part=r.files.length>(preferred?2:1)&&partNumber?' · Part '+partNumber:'';
  return '<div class="actions edition-option"><small>'+editionSource(k)+part+translation(k,r)+(primary&&r.files.length>1?' · Preferred':'')+'</small>'+openBtn(k,r.id)+epub(k)+'</div>';
 }).join('');
}
function row(r){
 const [first]=r.files;
 const details=r.t||r.sub.length||first||r.pdfFile
  ?'<details><summary>Edition &amp; contents</summary>'+(r.t?'<p>1952 edition · '+esc(r.t)+'</p>':'')+
   r.files.map(k=>'<p>'+esc(B[k].title)+' · '+editionSource(k)+translation(k,r)+' · '+(B[k].bytes/1e6).toFixed(2)+' MB</p>').join('')+
   (r.pdfEdition?'<p>'+esc(r.pdfEdition)+(r.pdfSource?' · <a href="'+esc(r.pdfSource)+'">Source scan</a>':'')+'</p>':'')+
   (r.sub.length?'<ul>'+r.sub.map((x,j)=>'<li>'+(r.pdfStart?pdfLink(r.pdfStart+j,x):esc(x))+'</li>').join('')+'</ul>':'')+'</details>'
  :'';
 const actions=first?editionButtons(r)+(r.pdfFile?pdfActions(r):''):r.pdfStart?'<a class="btn solid" href="ideas/index.html?vol='+r.v+'">Browse PDFs</a>':
  r.pdfFile?pdfActions(r):'<span class="pending">Edition pending</span>';
 return '<article class="row">'+icon(r.v)+'<div class="content"><span class="tag">Vol. '+pad(r.v)+' · '+esc(r.a)+'</span><h3>'+esc(r.b)+'</h3>'+
  (r.note?'<p class="muted">'+esc(r.note)+'</p>':'')+details+'</div><div class="actions">'+
  (r.pdfParts?.length||first&&(r.pdfFile||r.files.length>1||B[first].source==='Standard Ebooks')?'<div class="edition-options">'+actions+'</div>':actions)+
  '<button data-save="'+r.id+'" aria-label="Save '+esc(r.b)+'" aria-pressed="'+saved.has(r.id)+'">'+(saved.has(r.id)?'★':'☆')+'</button></div></article>';
}
document.addEventListener('click',e=>{let id=+e.target.dataset.save;if(!id)return;if(saved.has(id))saved.delete(id);else saved.add(id);save('saved',[...saved]);e.target.textContent=saved.has(id)?'★':'☆';e.target.setAttribute('aria-pressed',saved.has(id));if($('saved')?.classList.contains('active'))render()});
let group=params.get('status')||'available',running=false;
function illustratedContents(){
 const printedNames={
  5:'Aeschylus, Sophocles, Euripides & Aristophanes',
  11:'Euclid, Archimedes, Apollonius & Nicomachus',
  30:'Francis Bacon',
  43:'American State Papers, The Federalist & J. S. Mill'
 };
 const column=(first,last)=>'<ol class="contents-column" start="'+first+'">'+
  V.slice(first,last+1).map((name,index)=>{
   const volume=first+index;
   return '<li><a href="index.html?vol='+volume+'&amp;status=all"><span class="contents-number">'+
    volume+'.</span><span>'+esc(printedNames[volume]||name)+'</span></a></li>';
  }).join('')+'</ol>';
 main.innerHTML='<div class="contents-heading wrap"><span class="eyebrow">The 1952 collection</span>'+
  '<h1>Great Books <em>of the Western World</em></h1><p>Select a volume to explore its works.</p></div>'+
  '<div class="contents-spread" role="group" aria-label="Table of contents">'+
  '<div class="contents-leaf">'+column(1,11)+column(12,27)+'</div>'+
  '<div class="contents-leaf">'+column(28,40)+column(41,54)+'</div></div>';
}
function catalog(){
 main.innerHTML='<div class="hero"><div class="wrap"><span class="eyebrow">The 1952 collection &nbsp; / &nbsp; 54 volumes</span><h1>Great Books<br><em>of the Western World</em></h1><div class="stats">'+D.length+' entries <span>·</span> '+books().length+' EPUBs <span>·</span> '+(IDEAS.length-1)+' Great Ideas</div></div><small>Gustave Doré · The Divine Comedy</small></div><div class="wrap"><div class="filters">'+search('Search titles, authors or topics')+volumeSelect+'<button id="full">Search book text</button></div><div class="line"><div class="actions">'+[['available','Available'],['all','All entries'],['pending','Pending'],['saved','Saved']].map(([a,t])=>'<button class="chip" id="'+a+'">'+t+'</button>').join('')+'</div><p class="muted" id="count" aria-live="polite"></p></div><div id="pack"></div><div id="results"></div></div>';
 $('volume').value=params.get('vol')||'';$('q').value=params.get('q')||'';
 for(let id of ['available','all','pending','saved'])$(id).onclick=()=>{group=id;render()};
 $('volume').onchange=()=>{if($('volume').value)group='all';render()};$('q').oninput=render;
 $('full').onclick=()=>{if(running){render();return}let q=$('q').value.trim();if(q.length<3){$('pack').innerHTML='<div class="notice">Enter at least three characters in the search box. Full-text search loads the selected books on this device. Choose a volume to limit data use.</div>';$('q').focus();return}scan(q)};render()
}
let seq=0;
function render(){
 seq++;running=false;$('full').textContent='Search book text';
 let v=$('volume').value,terms=norm($('q').value).split(' '),a=D.filter(r=>(!v||v==r.v)&&terms.every(t=>norm(meta(r)).includes(t))&&(group=='all'||group=='available'&&available(r)||group=='pending'&&!available(r)||group=='saved'&&saved.has(r.id)));
 for(let id of ['available','all','pending','saved']){$(id).classList.toggle('active',group==id);$(id).setAttribute('aria-pressed',group==id)}
 $('count').textContent=a.length+' '+(a.length===1?'entry':'entries');
 $('results').innerHTML=a.map(row).join('')||no;
 $('pack').innerHTML=v?'<div class="line"><h2>'+esc(V[+v])+'</h2>'+zipButton(v)+'</div>':'';
 if(!$('q').value&&!v&&group=='available'&&get('last',null)){let l=get('last');if(keys.includes(l.k))$('pack').innerHTML='<div class="notice"><a href="'+url(l.k,l.id)+'">Continue reading · '+esc(find(l.id)?.b||B[l.k].title)+'</a></div>'}
 if(group=='pending'&&!pendingCount)$('results').innerHTML='<div class="empty">All '+D.length+' catalog entries have an edition.</div>';
 else if(group=='pending')$('pack').innerHTML+='<p class="muted">These entries still need a local edition. <a href="pdf/outstanding.pdf">Download checklist</a></p>';
}
function zipButton(v){let a=books(v);if(!a.length)return '';return '<button data-zip="'+v+'">Download '+(v?'volume files':'all EPUBs')+' · '+Math.ceil(a.reduce((n,k)=>n+B[k].bytes,0)/1e6)+' MB ↓</button>'}
document.addEventListener('click',async e=>{
 let b=e.target;if(!b.hasAttribute('data-zip'))return;
 let v=+b.dataset.zip,ks=books(v),old=b.textContent;
 if(location.protocol==='file:'){alert('The extracted epub folder contains all files. ZIP creation is available on the hosted site.');return}
 b.disabled=true;
 try{let zip=new JSZip();for(let [i,k] of ks.entries()){b.textContent='Packing '+(i+1)+' / '+ks.length;let res=await fetch(root+B[k].file);if(!res.ok)throw Error();let data=await res.arrayBuffer();if(data.byteLength!==B[k].bytes)throw Error();zip.file(B[k].file.split('/')[1],data)}
 let href=URL.createObjectURL(await zip.generateAsync({type:'blob',compression:'STORE'}));let a=document.createElement('a');a.href=href;a.download='Great-Books-Library'+(v?'-Vol-'+v:'')+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(href),60000)
 }catch{alert('Could not package all files. Try a smaller volume or download each EPUB separately.')}finally{b.disabled=false;b.textContent=old}
});
function ideas(){
 main.innerHTML=intro('The 102 Great Ideas','Read the individual chapters of the <em>Syntopicon</em> in volumes II and III. To look up a related term, open the '+pdfLink(0,'Inventory of Terms (PDF)')+'.')+'<div class="filters">'+search('Find an idea by name or number')+'<select id="part" aria-label="Volume"><option value="">Both volumes</option><option value="2">II · Angel to Love</option><option value="3">III · Man to World</option></select></div><div class="grid" id="results"></div></div>';
 $('part').value=['2','3'].includes(params.get('vol'))?params.get('vol'):'';
 $('q').value=params.get('q')||'';
 function show(){
  let term=norm($('q').value.replaceAll('&',' and ')),vol=$('part').value;
  $('results').innerHTML=IDEAS.map((book,i)=>{
   let v=i<=50?2:3;
   if(!i||(vol&&vol!=v)||(/^\d+$/.test(term)?+term!==i:!norm(book.title+(i===95?' and despotism':'')).includes(term)))return '';
   return '<article class="tile chapter"><span class="tag">Vol. '+(v===2?'II':'III')+' · Idea '+pad(i)+'</span><h3>'+pdfLink(i,book.title)+'</h3><div class="line"><small>PDF · '+book.pages+' pages · '+(book.bytes/1e6).toFixed(1)+' MB</small><a download aria-label="Download '+esc(book.title)+' PDF" href="'+root+book.file+'">Download ↓</a></div></article>'
  }).join('')||'<p class="empty">No matching ideas. Try another title or volume.</p>';
  let query=new URLSearchParams();if(vol)query.set('vol',vol);if($('q').value)query.set('q',$('q').value);
  if(location.protocol!=='file:')history.replaceState(null,'',location.pathname+(query.size?'?'+query:''))
 }
 $('part').onchange=$('q').oninput=show;show()
}
function plan(){
 main.innerHTML=intro('Ten years of reading','The sequence follows the 1952 plan in volume 1. Open each volume to find its assignments. Consult the printed plan for exact passages and a separate Bible for the supplementary readings. Progress is saved in this browser.')+'<div class="line"><select id="year" aria-label="Year">'+PLAN.map((_,i)=>'<option value="'+i+'">Year '+(i+1)+'</option>').join('')+'</select><span id="progress"></span></div><div class="plan" id="results"></div></div>';
 function show(){let y=+$('year').value;$('results').innerHTML=PLAN[y].map(([t,v],j)=>'<div class="row"><label><input type="checkbox" value="'+(18*y+j)+'" '+(done.has(18*y+j)?'checked':'')+'><span>'+pad(j+1)+' · '+esc(t.charAt(0)+t.slice(1).toLowerCase().replace(/\b[ivxl]+\b/g,x=>x.toUpperCase()))+'</span></label>'+(v?'<a href="../index.html?vol='+v+'&status=all">Vol. '+pad(v)+' →</a>':'<small>Supplement</small>')+'</div>').join('');$('progress').textContent=done.size+' of 180 complete'}
 $('year').onchange=show;$('results').onchange=e=>{if(e.target.checked)done.add(+e.target.value);else done.delete(+e.target.value);save('plan',[...done]);$('progress').textContent=done.size+' of 180 complete'};show()
}
function savedEdition(row){
 const book=B[row.edition_id], work=find(row.work_id);
 if(!book||row.work_id&&!work?.files.includes(row.edition_id))return null;
 return {title:work?work.b+' · '+book.title:book.bonusTitle||book.title,
  href:url(row.edition_id,row.work_id)};
}
function files(){
 const read=page=='read';
 main.innerHTML=intro(read?'Reading room':'EPUB downloads',read?'Choose a book to read in your browser.':books().length+' EPUBs from Project Gutenberg, Standard Ebooks and other digital libraries. Multi-work collections appear once. A volume download includes the available files, which can contain additional texts.')+'<div id="last"></div><div class="filters">'+search('Find a book or author')+volumeSelect+'</div><div class="line" id="tools"></div><div id="results"></div></div>';
 if(read&&readerAccount){
  $('last').insertAdjacentHTML('beforebegin','<section id="reader-account"></section><section id="reading-shelf" class="reading-shelf"></section>');
  readerAccount.mount($('reader-account'),$('reading-shelf'),savedEdition);
 }
 let l=get('last');if(read&&l&&keys.includes(l.k))$('last').innerHTML='<a class="btn solid" href="'+url(l.k,l.id)+'">Resume reading →</a>';
 function show(){let v=$('volume').value,a=books(v).filter(k=>norm(B[k].title+' '+B[k].by+' '+k+' '+D.filter(r=>r.files.includes(k)).map(r=>r.b).join(' ')).includes(norm($('q').value)));
 $('tools').innerHTML='<small>'+a.length+' files</small>'+(!read?zipButton(v):'');$('results').innerHTML=a.map(k=>'<article class="row"><div class="content"><small>'+esc(B[k].by)+' · '+editionSource(k)+translation(k)+' · '+(B[k].bytes/1e6).toFixed(2)+' MB</small><h3>'+esc(B[k].title)+'</h3></div><div class="actions">'+openBtn(k)+epub(k)+'</div></article>').join('')||no}
 $('q').oninput=$('volume').onchange=show;show()
}
async function loadBook(k,plain=false){
 if(!keys.includes(k))throw Error('Unknown edition');
 if(location.protocol==='file:'){
 await new Promise((ok,bad)=>{let s=document.createElement('script');s.src=root+'read/books/'+k+'.js';s.onload=ok;s.onerror=bad;document.head.append(s)});
 let buf=Uint8Array.from(atob(window.bookData),c=>c.charCodeAt(0));window.bookData='';
 let list=JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());return {n:list.length,toc:window.chapters,section:async i=>list[i]}
 }
 let res=await fetch(root+B[k].file);if(!res.ok)throw Error('Book unavailable');
 let z=await JSZip.loadAsync(await res.arrayBuffer()),xml=s=>new DOMParser().parseFromString(s,'application/xml'),all=(n,s)=>Array.from(n.getElementsByTagNameNS('*',s)),file=p=>z.file(p).async('string');
 let op=all(xml(await file('META-INF/container.xml')),'rootfile')[0].getAttribute('full-path'),o=xml(await file(op));
 const path=(base,x)=>decodeURIComponent(new URL(x,'https://library.invalid/'+base).pathname.slice(1));
 let items=all(o,'item'),man=Object.fromEntries(items.map(e=>[e.id,path(op,e.getAttribute('href'))]));
 let sp=all(o,'itemref').map(e=>man[e.getAttribute('idref')]).filter(Boolean),nc=Object.values(man).find(n=>n.endsWith('.ncx'));
 let html=new Set(items.filter(e=>e.getAttribute('media-type')==='text/html').map(e=>man[e.id]));
 function dest(n,x){let i=sp.indexOf(path(n,x));return i<0?null:i+'#'+decodeURIComponent(x.split('#')[1]||'')}
 let toc=[],start=null;
 if(nc)for(let e of all(xml(await file(nc)),'navPoint')){let loc=dest(nc,all(e,'content')[0].getAttribute('src'));if(loc)toc.push([all(e,'text')[0].textContent.trim().slice(0,160),loc])}
 const navItem=items.find(e=>(e.getAttribute('properties')||'').split(/\s+/).includes('nav'));
 if(navItem&&(!toc.length||B[k].source==='Standard Ebooks')){
  const navPath=man[navItem.id],navs=all(xml(await file(navPath)),'nav');
  const type=e=>e.getAttributeNS('http://www.idpf.org/2007/ops','type')||'';
  const contents=navs.find(e=>type(e)==='toc');
  const landmarks=navs.find(e=>type(e)==='landmarks');
  if(!toc.length&&contents)for(const link of all(contents,'a')){
   const loc=dest(navPath,link.getAttribute('href'));
   if(loc)toc.push([link.textContent.trim().slice(0,160),loc]);
  }
  const body=landmarks&&all(landmarks,'a').find(e=>type(e).split(/\s+/).includes('bodymatter'));
  if(body)start=dest(navPath,body.getAttribute('href'));
 }
 if(!toc.length&&B[k].toc)toc=B[k].toc;
 if(!toc.length&&k==='agamemnon')toc=[['Preface','2#'],['Dramatis personae','3#'],['Agamemnon','6#'],['Endnotes','7#']];
 let pics={};
 async function section(i){
 let n=sp[i],str=await file(n);
 if(plain)return str.replace(/<head[\s\S]*?<\/head>/i,'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ');
 let doc=html.has(n)?new DOMParser().parseFromString(str,'text/html'):xml(str),body=all(doc,'body')[0];if(!body)throw Error('Section unreadable');
 const allowed=new Set('a p section article div aside main header footer h1 h2 h3 h4 h5 h6 strong em i b blockquote br hr ul li ol dl dt dd sup sub small u code pre table caption thead tbody tfoot tr td th span figure figcaption abbr cite q address s samp ins del ruby rt var'.split(' '));
 let wait=[];
 function copy(el){
 if(el.nodeType===3)return document.createTextNode(el.nodeValue);
 if(el.nodeType!==1||['script','style','iframe','object','audio','video','link'].includes(el.localName))return document.createTextNode('');
 if(['img','image'].includes(el.localName)){
 let img=new Image(),p=path(n,el.getAttribute('src')||el.getAttribute('xlink:href')||el.getAttribute('href')||'');
 img.alt=el.getAttribute('alt')||'';img.loading='lazy';
 if(z.file(p)&&/\.(jpg|jpeg|png|gif|webp)$/i.test(p)){
 if(!pics[p])pics[p]=z.file(p).async('uint8array').then(b=>URL.createObjectURL(new Blob([b],{type:'image/'+p.split('.').pop().replace('jpg','jpeg')})));
 wait.push(pics[p].then(u=>img.src=u))}return img}
 let node=document.createElement(allowed.has(el.localName)?el.localName:'div');
 for(let a of ['id','colspan','rowspan','class','title'])if(el.hasAttribute(a))node.setAttribute(a,el.getAttribute(a));
 if(el.localName=='a'&&el.hasAttribute('href')){let h=el.getAttribute('href');if(!/^[a-z]+:/i.test(h)){let target=dest(n,h);if(target)node.setAttribute('href','#'+target)}}
 for(let c of el.childNodes)node.appendChild(copy(c));return node}
 let view=copy(body);await Promise.all(wait);return view.innerHTML
 }
 return {n:sp.length,toc,section,start}
}
async function scan(q){
 let ticket=++seq;running=true;$('full').textContent='Stop search';$('results').innerHTML='';$('pack').innerHTML='';let list=books($('volume').value),hits=0,fail=0;
 for(let [i,k] of list.entries()){
 if(ticket!==seq)return;
 $('count').textContent='Searching '+(i+1)+' of '+list.length;
 try{let bk=await loadBook(k,true);
 for(let j=0;j<bk.n;j++){if(ticket!==seq)return;
 let s=(await bk.section(j)).replace(/<[^>]*>/g,' ').replace(/\s+/g,' '),ix=s.toLowerCase().indexOf(q.toLowerCase());if(ticket!==seq)return;
 if(ix>=0){hits++;$('results').insertAdjacentHTML('beforeend','<article class="row"><div class="content"><h3>'+esc(B[k].title)+'</h3><p>…'+esc(s.slice(Math.max(0,ix-72),ix))+'<mark>'+esc(s.slice(ix,ix+q.length))+'</mark>'+esc(s.slice(ix+q.length,ix+q.length+115))+'…</p></div><a class="btn" href="'+url(k,null,j+'#')+'&term='+encodeURIComponent(q)+'">Read match</a></article>');break}}
 }catch{fail++}
 }
 if(ticket!==seq)return;$('count').textContent=hits+' matching books'+(fail?' · '+fail+' unavailable':'');$('full').textContent='Search book text';running=false;if(!hits)$('results').innerHTML=no
}
async function reader(k){
 const requestedWork=find(params.get('work'));
 let r=requestedWork?.files.includes(k)?requestedWork:null,b=B[k],id=r?.id||'',pos='position'+k+'-'+id,sz=get('size',21);
 main.innerHTML=intro(esc(r?.b||b.bonusTitle||b.title),esc(b.by)+' · '+editionSource(k)+translation(k,r))+'<div class="line"><a href="'+root+(b.bonus?'bonus/index.html':'index.html'+(r?'?vol='+r.v+'&status=all':'?view=catalog'))+'">← Back to '+(b.bonus?'bonus reading':'catalog')+'</a>'+epub(k)+'</div><div class="actions toc"><select id="contents" aria-label="Contents"></select><button id="prev">← Prev</button><button id="next">Next →</button><button id="sm" aria-label="Smaller type">A−</button><button id="lg" aria-label="Larger type">A+</button></div><div class="line"><small id="status">Opening book…</small><button class="ghost" id="start">Start over</button></div><article id="article" class="reader"></article><div class="line"><button id="back">Previous section</button><button id="forward">Next section</button></div></div>';
 if(readerAccount){
  $('article').insertAdjacentHTML('beforebegin','<section id="reader-account"></section><small id="reader-sync-status" role="status"></small>');
  readerAccount.mount($('reader-account'));
 }
 const [bk,remote]=await Promise.all([loadBook(k),readerAccount?.restore(k,id)]);
 const readingAccount=readerAccount?.identity;
 let idx=0,view=$('article'),toc=$('contents'),ready=false,loadId=0,userScrollUntil=0;
 const syncStatus=text=>{const status=$('reader-sync-status');if(status&&status.textContent!==text)status.textContent=text};
 const sectionLength=()=>Math.max(1,view.getBoundingClientRect().height);
 function record(loc=idx+'#',intentional=false){
  if(!ready||readingAccount!==readerAccount?.identity)return;
  const offset=Math.max(0,scrollY-view.offsetTop+125);
  if(readerAccount?.signedIn)
   readerAccount.savePosition(k,id,loc,Math.min(1,offset/sectionLength()),syncStatus,intentional);
  else{
   save('last',{k,id});
   save(pos,[loc,offset]);
  }
 }
 toc.innerHTML='<option value="">Contents</option>'+bk.toc.map(([t,p])=>'<option value="'+esc(p)+'">'+esc(t)+'</option>').join('');
 function resize(n){sz=Math.max(15,Math.min(36,sz+n));view.style.fontSize=sz+'px';save('size',sz)}
 resize(0);$('sm').onclick=()=>resize(-2);$('lg').onclick=()=>resize(2);
 const first=r?.editionLocations?.[k]||(r?.files[0]===k?r?.loc:null)||b.start||bk.start||bk.toc[0]?.[1]||'0#';
 async function go(loc,restore=0,initial=false,fraction=null){
 let [num,anchor]=loc.split('#'),i=+num;if(!Number.isInteger(i)||i<0||i>=bk.n)return;
 ready=false;userScrollUntil=0;let token=++loadId;let content=await bk.section(i);if(token!==loadId)return;idx=i;view.innerHTML=content;
 $('status').textContent='Section '+(idx+1)+' of '+bk.n;
 for(let el of ['prev','back'])$(el).disabled=idx===0;
 for(let el of ['next','forward'])$(el).disabled=idx===bk.n-1;
 toc.value=bk.toc.find(t=>t[1]===loc)?.[1]||bk.toc.find(t=>+t[1].split('#')[0]===i)?.[1]||'';
 let el=anchor?Array.from(view.querySelectorAll('[id]')).find(x=>x.id===anchor):null;
 if(initial&&params.get('term')){
 let walker=document.createTreeWalker(view,NodeFilter.SHOW_TEXT),n,q=params.get('term').toLowerCase();
 while(n=walker.nextNode()){let ix=n.nodeValue.toLowerCase().indexOf(q);if(ix<0)continue;let range=document.createRange();range.setStart(n,ix);range.setEnd(n,ix+q.length);el=document.createElement('mark');range.surroundContents(el);break}
 }
 if(fraction>0)scrollTo(0,view.offsetTop+sectionLength()*fraction-125);
 else if(restore>0)scrollTo(0,view.offsetTop+restore-125);
 else if(el)el.scrollIntoView();
 else if(!initial||remote?.location)scrollTo(0,view.offsetTop-120);
 ready=true;
 if(!initial)record(loc,true);
 else if(!readerAccount?.signedIn){save('last',{k,id});save(pos,[loc,restore])}
 }
 const error=()=>{$('status').textContent='This section could not open. Download the EPUB to read it.'};
 $('back').onclick=$('prev').onclick=()=>go(idx-1+'#').catch(error);$('forward').onclick=$('next').onclick=()=>go(idx+1+'#').catch(error);
 $('start').onclick=()=>go(first).catch(error);toc.onchange=()=>toc.value&&go(toc.value).catch(error);
 view.onclick=e=>{let a=e.target.closest('a');if(!a)return;e.preventDefault();let h=a.getAttribute('href');if(h)go(h.slice(1)).catch(error)};
 let last=readerAccount?.signedIn?[remote?.location||first,0]:get(pos,[first,0]);
 const explicit=params.get('at');
 if(explicit)last=[explicit,0];
 const initialIndex=Number(last[0].split('#')[0]);
 if(!Number.isInteger(initialIndex)||initialIndex<0||initialIndex>=bk.n)last=[first,0];
 await go(last[0],last[1],true,!explicit&&last[0]===remote?.location?remote.section_fraction:null);
 if(readerAccount?.signedIn)syncStatus(remote?.location?'Resumed synced progress.':'Progress sync is on.');
 function noteUserScroll(){userScrollUntil=Date.now()+1800}
 addEventListener('wheel',noteUserScroll,{passive:true});
 addEventListener('touchmove',noteUserScroll,{passive:true});
 addEventListener('pointerdown',event=>{
  if(event.target===document.documentElement)noteUserScroll();
 },{passive:true});
 addEventListener('keydown',event=>{
  if(!event.target.closest?.('input,select,textarea,button,dialog')&&
   ['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key))noteUserScroll();
 });
 addEventListener('scroll',()=>{
  if(Date.now()<userScrollUntil)record();
 },{passive:true});
 addEventListener('pagehide',()=>{
  if(!readerAccount?.signedIn)record();
  else readerAccount.flush();
 })
}
function bonus(){
 const titles=keys.filter(k=>B[k].bonus).sort((a,b)=>(B[a].bonusTitle||B[a].title).localeCompare(B[b].bonusTitle||B[b].title));
 main.innerHTML=intro('Bonus reading','Standard Ebooks editions from outside the original 54-volume collection.')+
  '<div class="filters">'+search('Find a bonus title or author')+'</div><div id="results"></div></div>';
 function show(){
  $('results').innerHTML=titles.filter(k=>norm([B[k].title,B[k].bonusTitle,B[k].by].join(' ')).includes(norm($('q').value))).map(k=>{
   const book=B[k];
   return '<article class="row"><div class="content"><span class="tag">'+esc(book.by)+'</span><h3>'+
    esc(book.bonusTitle||book.title)+'</h3><small>'+editionSource(k)+translation(k)+'</small></div><div class="actions">'+openBtn(k)+epub(k)+'</div></article>';
  }).join('')||no;
 }
 $('q').oninput=show;
 show();
}
if(page==='bonus')bonus();
if(page==='catalog'){
 const showCatalog=params.get('view')==='catalog'||['vol','q','status'].some(key=>params.has(key));
 $(showCatalog?'catalog-link':'contents-link').setAttribute('aria-current','page');
 if(showCatalog)catalog();
 else illustratedContents();
}
if(page==='plan')plan();
if(page==='ideas')ideas();
if(page==='epub'||page==='read'&&!keys.includes(params.get('book')))files();
if(page==='read'&&keys.includes(params.get('book')))reader(params.get('book')).catch(()=>{$('status').textContent='The browser reader could not load this book. Use the EPUB download above.'});
if(page==='pdf'){
 const chapters=IDEAS.length-1;
 const standalone=D.filter(r=>r.pdfFile).map(r=>'<section class="tile"><span class="tag">Volume '+pad(r.v)+' · '+esc(r.a)+'</span><h2>'+esc(r.b)+'</h2><p>'+esc(r.note)+'</p><div class="edition-options">'+pdfActions(r)+'</div></section>').join('');
 main.innerHTML=intro('PDF shelf','Read the Syntopicon by chapter, open individual works or download a printable guide.')+
 '<div class="grid"><section class="tile"><span class="tag">Volumes II and III</span><h2>The Syntopicon</h2><a href="../ideas/index.html">Browse all '+chapters+' chapters →</a>'+pdfLink(0,'Inventory of Terms ↗')+'</section>'+
 '<section class="tile"><span class="tag">'+D.length+' entries</span><h2>Catalog</h2><a href="catalog.pdf">Download catalog ↓</a></section>'+
 '<section class="tile"><span class="tag">'+pendingCount+' entries</span><h2>Outstanding works</h2><a href="outstanding.pdf">Download checklist ↓</a></section>'+standalone+'</div></div>';
}

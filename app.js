'use strict';
/* ===== crypto / storage ===== */
const LS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a)));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
let KEY=null,DATA=null,M=[];
async function importMaster(raw){return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);}
async function decryptBuf(buf){const u=new Uint8Array(buf);return crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12)},KEY,u.subarray(12));}
async function unlockWith(pw){
  const kj=await (await fetch('key.json',{cache:'no-cache'})).json();
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);
  const wk=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:unb64(kj.salt),iterations:kj.iter},base,{name:'AES-GCM',length:256},false,['decrypt']);
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(kj.iv)},wk,unb64(kj.wrapped)); // throws on wrong password
  return raw;
}
async function loadData(){
  const r=await fetch('data.bin');if(!r.ok)throw new Error('data '+r.status);
  DATA=JSON.parse(new TextDecoder().decode(await decryptBuf(await r.arrayBuffer())));M=DATA.m;
}
async function start(){
  const saved=LS.get('audiKey');
  if(saved){try{KEY=await importMaster(unb64(saved));await loadData();return boot();}catch(e){console.warn(e);KEY=null;}}
  $('#lock').classList.remove('hidden');$('#pw').focus();
}
document.getElementById('lockForm').addEventListener('submit',async e=>{
  e.preventDefault();const btn=$('#unlockBtn');btn.disabled=true;btn.textContent='Unlocking…';$('#lockErr').textContent='';
  try{const raw=await unlockWith($('#pw').value);KEY=await importMaster(raw);await loadData();LS.set('audiKey',b64(raw));boot();}
  catch(err){console.warn(err);$('#lockErr').textContent=navigator.onLine?'That password didn\u2019t work.':'You\u2019re offline. Connect once to unlock.';}
  finally{btn.disabled=false;btn.textContent='Unlock';}
});

/* ===== original dashboard (ported) ===== */
function setHash(h){try{history.replaceState(null,'',h)}catch(e){}}
let NOPUSH=false;
function curHash(){try{return location.hash}catch(e){return''}}
function nav(h){if(NOPUSH||curHash()===h)return;try{history.pushState(null,'',h)}catch(e){}}
const I=(p,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const CAT={
 'Maintenance & general':{c:'#22c55e',d:'Service schedules, fluids, inspections',i:'<path d="M9 11l2 2 4-4"/><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 3v2h6V3"/>'},
 'Engine & fuel':{c:'#f97316',d:'3.0 TFSI, fuel supply, injection & ignition',i:'<path d="M4 10h2V8h3V6h6v2h2l2 2h2v6h-2l-2 2H8l-2-2H4z"/><path d="M12 6V4M10 4h4"/>'},
 'Gearbox & drivetrain':{c:'#a855f7',d:'Manual, automatic, multitronic, final drives',i:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>'},
 'Running gear, brakes, wheels':{c:'#ef4444',d:'Suspension, steering, brakes, wheels & tyres',i:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>'},
 'Body':{c:'#3b82f6',d:'Body repairs, exterior & interior trim',i:'<path d="M3 15v-3l2-5h11l4 5h1v3h-2"/><path d="M7 15H5M17 15H9"/><circle cx="7" cy="16" r="2"/><circle cx="17" cy="16" r="2"/><path d="M6 12h14"/>'},
 'Electrical':{c:'#eab308',d:'Electrical system, wiring diagrams, comms',i:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'},
 'Heating & A/C':{c:'#06b6d4',d:'Climate control, refrigerant, aux heater',i:'<path d="M12 2v20M4.9 7l14.2 10M4.9 17L19.1 7"/><path d="M9 4l3 2 3-2M9 20l3-2 3 2"/>'},
 'System descriptions':{c:'#94a3b8',d:'How each system works',i:'<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>'}
};
const C=m=>CAT[m.c];
let cur=null;
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let total=0,pages=0,maxP=1,INDEX=[];
const isMobile=()=>matchMedia('(max-width:760px)').matches;
function show(id){document.querySelectorAll('.view').forEach(v=>v.classList.toggle('on',v.id===id));}
function recent(){try{return JSON.parse(LS.get('audiRecent')||'[]')}catch(e){return[]}}
function pushRecent(i,p,t){let r=recent().filter(x=>!(x.i===i&&x.p===p));r.unshift({i,p,t});LS.set('audiRecent',JSON.stringify(r.slice(0,10)));}
const CAR='<svg class="car" viewBox="0 0 640 200" fill="none" stroke="#fff" stroke-width="3"><path d="M20 150c0-20 10-32 40-38l90-14c40-30 90-56 170-58 70-2 130 20 180 56l70 10c30 5 50 18 50 44v10H20z"/><path d="M190 96c40-28 80-42 140-44 50 0 100 16 140 44z"/><circle cx="150" cy="160" r="34" fill="#0b0d11"/><circle cx="150" cy="160" r="16"/><circle cx="500" cy="160" r="34" fill="#0b0d11"/><circle cx="500" cy="160" r="16"/></svg>';
const CHECK='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 12l5 5 9-10"/></svg>';
function goHome(){
  $('#q').value='';show('home');nav('#home');
  let h='<div class="wrap"><div class="hero">'+CAR+'<h1><span>Workshop Manual</span></h1><p>Audi A5 · S5 · RS5 &nbsp;|&nbsp; 2007 – 2016 &nbsp;|&nbsp; Pick a manual, or search every section</p><div class="tiles">'
   +`<div class="tile"><b>${M.length}</b><small>Manuals</small></div><div class="tile"><b>${total.toLocaleString()}</b><small>Sections</small></div><div class="tile"><b>${pages.toLocaleString()}</b><small>Pages</small></div><div class="tile"><b>${DATA.cats.length}</b><small>Categories</small></div><div class="tile"><b id="visits">${visitText()}</b><small>Visits</small></div></div></div>`;
  h+=`<div class="offl" id="offl"><div class="txt"><b>Offline manuals</b><small id="offlS">Checking…</small><div class="pbar"><span id="offlBar"></span></div></div><button class="ib acc" id="offlBtn" onclick="saveAll()">Save all for offline</button></div>`;
  h+='<div class="jump">'+DATA.cats.map((c,k)=>`<span class="jchip" style="--c:${CAT[c].c}" onclick="document.getElementById('cat${k}').scrollIntoView({behavior:'smooth'})"><i>${I(CAT[c].i,14)}</i>${esc(c)} <em>${M.filter(m=>m.c===c).length}</em></span>`).join('')+'</div>';
  const r=recent().filter(x=>M[x.i]);
  if(r.length)h+=`<div class="sect"><div class="shead"><span class="badge" style="--c:#e11d2e">${I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')}</span><div><h2>Recently opened</h2><small>Pick up where you left off</small></div><div class="rule"></div></div><div class="recent">`+r.map(x=>`<div class="rc" style="--c:${C(M[x.i]).c}" onclick="openManual(${x.i},${x.p},${esc(JSON.stringify(x.t))})"><small>${esc(M[x.i].n)}</small><b>${esc(x.t)}</b></div>`).join('')+'</div></div>';
  DATA.cats.forEach((c,k)=>{
    const ms=M.map((m,i)=>[m,i]).filter(([m])=>m.c===c),cc=CAT[c];
    h+=`<div class="sect" id="cat${k}" style="--c:${cc.c}"><div class="shead"><span class="badge">${I(cc.i,20)}</span><div><h2>${esc(c)}</h2><small>${ms.length} manuals · ${esc(cc.d)}</small></div><div class="rule"></div></div><div class="grid">`
     +ms.map(([m,i])=>{const tops=m.s.filter(s=>s[0]===0).slice(0,3);return `<div class="card" onclick="openManual(${i})"><div class="ctop"><i>${I(cc.i,16)}</i><b>${esc(m.n)}</b><span class="saved hidden" data-sv="${i}">${CHECK}Offline</span></div><ul class="prev">${tops.map(s=>`<li>${esc(s[1])}</li>`).join('')}</ul><div class="cfoot"><span>${m.p} pages</span><span class="bar"><span style="width:${Math.max(4,Math.sqrt(m.p/maxP)*100)}%"></span></span><span>${m.s.length} sections</span></div></div>`}).join('')+'</div></div>';
  });
  $('#home').innerHTML=h+'</div>';$('#home').scrollTop=0;
  refreshOffline();
}
function buildTree(m){
  const root={k:[]},stack=[];
  m.s.forEach((s,idx)=>{const n={s,idx,k:[]};while(stack.length&&stack[stack.length-1].s[0]>=s[0])stack.pop();(stack[stack.length-1]||root).k.push(n);stack.push(n);});
  const render=(ns,l)=>ns.map(n=>`<div class="l${l}${l===0&&m.s.length<80?' open':''}" data-i="${n.idx}"><div class="node" style="padding-left:${4+(l?4:0)}px" onclick="clickNode(event,${n.idx})"><span class="tw" onclick="tog(event,this)">${n.k.length?'▸':''}</span><span class="t">${esc(n.s[1])}</span><span class="pg">${n.s[2]}</span></div>${n.k.length?'<div class="kids">'+render(n.k,l+1)+'</div>':''}</div>`).join('');
  $('#tree').innerHTML=render(root.k,0);fixTw();
}
function fixTw(){document.querySelectorAll('#tree .tw').forEach(t=>{if(t.textContent)t.textContent=t.parentElement.parentElement.classList.contains('open')?'▾':'▸'});}
function tog(e,el){e.stopPropagation();const d=el.parentElement.parentElement;if(!d.querySelector('.kids'))return clickNode(e,+d.dataset.i);d.classList.toggle('open');fixTw();}
function expandAll(o){document.querySelectorAll('#tree [data-i]').forEach(d=>{if(d.querySelector('.kids'))d.classList.toggle('open',o)});fixTw();}
function clickNode(e,idx){e.stopPropagation();const s=M[cur].s[idx];const d=document.querySelector(`#tree [data-i="${idx}"]`);
  if(d&&d.querySelector('.kids')&&!d.classList.contains('open')){d.classList.add('open');fixTw();if(isMobile())return;}
  if(isMobile())setToc(false);goPage(s[2],s[1],idx);}
function setToc(o){const m=$('#manual');if(isMobile()){if(o===undefined)o=!m.classList.contains('toc');m.classList.toggle('toc',o);}else{if(o===undefined)o=m.classList.contains('notoc');m.classList.toggle('notoc',!o);setTimeout(relayout,50);}}
function openManual(i,page,title){
  const m=M[i],cc=C(m);
  if(cur!==i){cur=i;$('#manual').style.setProperty('--c',cc.c);$('#mbadge').innerHTML=I(cc.i,20);$('#mtitle').textContent=m.n;$('#msub').textContent=m.c+' · '+m.p+' pages · '+m.s.length+' sections';$('#mq').value='';buildTree(m);
    if(isMobile())$('#manual').classList.toggle('toc',!page);}
  show('manual');
  if(page){const idx=m.s.findIndex(s=>s[2]===page&&(!title||s[1]===title));let near=idx;if(near<0){for(let k=0;k<m.s.length;k++)if(m.s[k][2]<=page&&(near<0||m.s[k][2]>=m.s[near][2]))near=k;}
    goPage(page,title||(near>=0?m.s[near][1]:'Page '+page),near);if(near>=0)reveal(near);}
  else goPage(1,'Start of manual',-1);
}
function reveal(idx){let d=document.querySelector(`#tree [data-i="${idx}"]`);if(!d)return;let p=d.parentElement;while(p&&p.id!=='tree'){if(p.dataset&&p.dataset.i!==undefined)p.classList.add('open');p=p.parentElement;}fixTw();d.firstElementChild.scrollIntoView({block:'center'});}
/* maps a manual page to {file, filePage, offset} */
function fileFor(m,page){let file=m.f,off=0;if(file==='Schematics.pdf'){if(page>1120){file='Schematics_part2.pdf';off=1120;}else file='Schematics_part1.pdf';}return{file,pg:page-off,off};}
function goPage(page,title,idx){
  const m=M[cur];const {file,pg,off}=fileFor(m,page);
  document.querySelectorAll('#tree .node.cur').forEach(n=>n.classList.remove('cur'));
  if(idx>=0){const d=document.querySelector(`#tree [data-i="${idx}"]`);if(d)d.firstElementChild.classList.add('cur');}
  $('#vlabel').innerHTML=esc(m.n)+' &nbsp;›&nbsp; <b>'+esc(title)+'</b>';$('#vpg').textContent='Page '+page;
  viewPdf(file,pg,off);
  nav('#m='+cur+'&p='+page);
  if(idx>=0)pushRecent(cur,page,title);
}
document.getElementById('mq').addEventListener('input',e=>{
  const q=e.target.value.trim().toLowerCase(),all=document.querySelectorAll('#tree [data-i]');
  if(!q){all.forEach(d=>d.style.display='');expandAll(false);return;}
  all.forEach(d=>d.style.display='none');
  M[cur].s.forEach((s,i)=>{if(s[1].toLowerCase().includes(q)){let d=document.querySelector(`#tree [data-i="${i}"]`);d.style.display='';d.querySelectorAll('[data-i]').forEach(c=>c.style.display='');let p=d.parentElement;while(p&&p.id!=='tree'){if(p.dataset&&p.dataset.i!==undefined){p.style.display='';p.classList.add('open');}p=p.parentElement;}}});
  fixTw();
});
let timer;
document.getElementById('q').addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(search,150);});
document.getElementById('q').addEventListener('keydown',e=>{if(e.key==='Escape'){goHome();e.target.blur();}if(e.key==='Enter')e.target.blur();});
document.addEventListener('keydown',e=>{if(e.key==='/'&&document.activeElement.tagName!=='INPUT'){e.preventDefault();$('#q').focus();}});
function hl(t,words){let s=esc(t);for(const w of words){if(!w)continue;s=s.replace(new RegExp('('+esc(w).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','ig'),'<mark>$1</mark>');}return s;}
function search(){
  const q=$('#q').value.trim().toLowerCase();
  if(!q){goHome();return;}
  const words=q.split(/\s+/);
  const hits=INDEX.filter(x=>words.every(w=>x.l.includes(w)||M[x.i].n.toLowerCase().includes(w))&&words.some(w=>x.l.includes(w)));
  show('results');
  if(!hits.length){$('#results').innerHTML='<div class="wrap"><div class="empty">No sections match “'+esc(q)+'”</div></div>';return;}
  const by={};hits.forEach(h=>(by[h.i]=by[h.i]||[]).push(h));
  let h=`<div class="wrap"><div class="rmeta"><b>${hits.length.toLocaleString()}</b> sections in <b>${Object.keys(by).length}</b> manuals${hits.length>1500?' (showing first 1,500)':''}</div>`,n=0;
  for(const i of Object.keys(by).sort((a,b)=>by[b].length-by[a].length)){
    if(n>1500)break;const cc=C(M[i]);
    h+=`<div class="rgroup" style="--c:${cc.c}"><h3><i>${I(cc.i,16)}</i>${esc(M[i].n)}<em>${by[i].length} match${by[i].length>1?'es':''}</em></h3>`;
    for(const x of by[i]){if(n++>1500)break;const s=M[i].s[x.j];h+=`<div class="res" onclick="openManual(${i},${s[2]},${esc(JSON.stringify(s[1]))})"><span class="t">${hl(x.t,words)}${x.path?'<div class="path">'+esc(x.path)+'</div>':''}</span><span class="pg">p.${s[2]}</span></div>`;}
    h+='</div>';
  }
  $('#results').innerHTML=h+'</div>';$('#results').scrollTop=0;
}
function route(h){NOPUSH=true;try{const m=h.match(/m=(\d+)&p=(\d+)/);if(m&&M[+m[1]])openManual(+m[1],+m[2]);else goHome();}finally{NOPUSH=false;}}
function jump(spec){const v=spec.split(',').map(Number);if(v.length!==4||!M[v[0]]||!M[v[2]])return false;
  saveCurPage(true);openManual(v[2],v[3]);return true;}
addEventListener('popstate',()=>route(curHash()));
function goBack(){try{history.back()}catch(e){}}
function goFwd(){try{history.forward()}catch(e){}}

/* ===== PDF viewer (pdf.js) ===== */
let pdfjs=null,doc=null,docFile=null,docOff=0,baseW=595,baseH=842,zoom=1,fitW=600,loadSeq=0,io=null,pageDivs=[],rendered=new Map();
const GAP=10;
async function getPdfjs(){if(!pdfjs){pdfjs=await import('./pdfjs/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc='pdfjs/pdf.worker.min.mjs';}return pdfjs;}
function setLoading(on,t,s,pct){const L=$('#loading');L.classList.toggle('hidden',!on);if(!on)return;if(t)$('#loadT').textContent=t;$('#loadS').textContent=s||'';$('#loadBar').style.width=(pct||0)+'%';}
const mb=n=>(n/1048576).toFixed(n>1e7?0:1)+' MB';
async function fetchProgress(url,onp,size){
  const r=await fetch(url);if(!r.ok)throw new Error('HTTP '+r.status);
  // content-length can be the gzip size on GitHub Pages, so collect chunks and use the real byte count
  const len=size||+r.headers.get('content-length')||0;if(!r.body)return r.arrayBuffer();
  const rd=r.body.getReader(),parts=[];let got=0;
  for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;onp&&len&&onp(Math.min(got,len),len);}
  const out=new Uint8Array(got);let o=0;for(const p of parts){out.set(p,o);o+=p.length;}
  return out.buffer;
}
const encUrl=f=>'manuals/'+DATA.files[f];
async function viewPdf(file,pg,off){
  if(docFile===file&&doc){scrollToPage(pg);return;}
  const seq=++loadSeq;docOff=off;
  try{
    setLoading(true,'Opening manual…','',0);
    const cached=await isCached(file);
    if(!cached)setLoading(true,navigator.onLine?'Downloading manual…':'This manual isn\u2019t saved for offline yet','',0);
    const [lib,buf]=await Promise.all([getPdfjs(),fetchProgress(encUrl(file),(g,t)=>{if(seq===loadSeq)setLoading(true,cached?'Opening manual…':'Downloading manual…',mb(g)+' of '+mb(t)+(cached?'':' · saved for offline after this'),g/t*100);},DATA.sizes[file])]);
    if(seq!==loadSeq)return;
    setLoading(true,'Unlocking…','',100);
    const plain=await decryptBuf(buf);if(seq!==loadSeq)return;
    if(doc){try{doc.destroy()}catch(e){}}
    doc=null;docFile=null;
    const d=await lib.getDocument({data:new Uint8Array(plain),standardFontDataUrl:'pdfjs/standard_fonts/',wasmUrl:'pdfjs/wasm/',iccUrl:'pdfjs/iccs/',cMapUrl:'pdfjs/cmaps/',cMapPacked:true,isEvalSupported:false}).promise;
    if(seq!==loadSeq){d.destroy();return;}
    doc=d;docFile=file;
    const p1=await doc.getPage(1);const v=p1.getViewport({scale:1});baseW=v.width;baseH=v.height;
    zoom=1;buildPages();scrollToPage(pg);setLoading(false);refreshOffline();
  }catch(e){console.error(e);if(seq===loadSeq)setLoading(true,navigator.onLine?'Couldn\u2019t open this manual':'You\u2019re offline and this manual isn\u2019t saved yet',String(e.message||e),0);}
}
function computeFit(){const w=$('#pdfScroll').clientWidth||360;fitW=Math.max(200,Math.min(w-(isMobile()?8:32),1100));}
function pageCss(){const w=fitW*zoom;return{w,h:w*baseH/baseW};}
function buildPages(){
  computeFit();rendered.forEach(c=>c.cancel&&c.cancel());rendered.clear();
  if(io)io.disconnect();
  const inner=$('#pdfInner');inner.innerHTML='';pageDivs=[];
  const {w,h}=pageCss();inner.style.width=w+'px';
  const frag=document.createDocumentFragment();
  for(let i=1;i<=doc.numPages;i++){const d=document.createElement('div');d.className='pgw';d.dataset.p=i;d.style.width=w+'px';d.style.height=h+'px';d.innerHTML='<span class="num">'+(i+docOff)+'</span>';frag.appendChild(d);pageDivs.push(d);}
  inner.appendChild(frag);
  io=new IntersectionObserver(ents=>{for(const e of ents){const p=+e.target.dataset.p;if(e.isIntersecting)renderPage(p);else unrender(p);}},{root:$('#pdfScroll'),rootMargin:'120% 0px'});
  pageDivs.forEach(d=>io.observe(d));
}
async function renderPage(p){
  if(rendered.has(p)||!doc)return;const myDoc=doc;const d=pageDivs[p-1];
  const task={cancel(){this.c=true;this.rt&&this.rt.cancel();}};rendered.set(p,task);
  try{
    const page=await myDoc.getPage(p);if(task.c||myDoc!==doc)return;
    const v1=page.getViewport({scale:1});
    const cssW=fitW*zoom;const scale=cssW/v1.width;const cssH=v1.height*scale;
    if(Math.abs(d.offsetHeight-cssH)>1){d.style.height=cssH+'px';d.style.width=cssW+'px';}
    let dpr=Math.min(window.devicePixelRatio||1,3);
    const maxPx=isMobile()?5e6:12e6;while(cssW*dpr*cssH*dpr>maxPx&&dpr>0.6)dpr*=0.85;
    const vp=page.getViewport({scale:scale*dpr});
    const cv=document.createElement('canvas');cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);
    task.rt=page.render({canvas:cv,canvasContext:cv.getContext('2d'),viewport:vp});
    await task.rt.promise;if(task.c)return;
    d.querySelectorAll('canvas,a.lnk').forEach(x=>x.remove());d.appendChild(cv);
    const cssVp=page.getViewport({scale});
    const anns=await page.getAnnotations();
    for(const a of anns){if(a.subtype!=='Link')continue;const T=cssVp.transform,tp=(x,y)=>[T[0]*x+T[2]*y+T[4],T[1]*x+T[3]*y+T[5]],q1=tp(a.rect[0],a.rect[1]),q2=tp(a.rect[2],a.rect[3]),r=[q1[0],q1[1],q2[0],q2[1]];const x=Math.min(r[0],r[2]),y=Math.min(r[1],r[3]);
      const el=document.createElement('a');el.className='lnk';el.style.cssText=`left:${x}px;top:${y}px;width:${Math.abs(r[2]-r[0])}px;height:${Math.abs(r[3]-r[1])}px`;
      const U=a.url||a.unsafeUrl;if(U){const m=U.match(/j=([\d,]+)/);el.href='#';el.onclick=ev=>{ev.preventDefault();if(m)jump(m[1]);else if(/^https?:/.test(U))window.open(U,'_blank');};}
      else if(a.dest){el.href='#';el.onclick=async ev=>{ev.preventDefault();try{let dest=typeof a.dest==='string'?await myDoc.getDestination(a.dest):a.dest;const idx=await myDoc.getPageIndex(dest[0]);saveCurPage(true);NOPUSH=false;scrollToPage(idx+1);nav('#m='+cur+'&p='+(idx+1+docOff));}catch(e){}};}
      else continue;d.appendChild(el);}
    page.cleanup&&0;
  }catch(e){if(!(e&&e.name==='RenderingCancelledException'))console.warn(e);rendered.delete(p);}
}
function unrender(p){const t=rendered.get(p);if(!t)return;t.cancel();rendered.delete(p);const d=pageDivs[p-1];if(d)d.querySelectorAll('canvas,a.lnk').forEach(c=>{if(c.tagName==='CANVAS'){c.width=0;c.height=0;}c.remove();});}
function pageTop(p){const d=pageDivs[p-1];return d?d.offsetTop:0;}
function scrollToPage(p){p=Math.max(1,Math.min(p,pageDivs.length));const s=$('#pdfScroll');s.scrollTop=pageTop(p)-6;curPage=p;updPill();}
let curPage=1,scrollT;
function visiblePage(){const s=$('#pdfScroll'),y=s.scrollTop+s.clientHeight*0.35;const {h}=pageCss();let p=Math.floor((y-10)/(h+GAP))+1;p=Math.max(1,Math.min(p,pageDivs.length));
  while(p>1&&pageTop(p)>y)p--;while(p<pageDivs.length&&pageTop(p+1)<=y)p++;return p;}
function updPill(){$('#vpg').textContent='Page '+(curPage+docOff)+' / '+(M[cur]?M[cur].p:'');}
function saveCurPage(force){if(!doc||cur===null||!$('#manual').classList.contains('on'))return;curPage=visiblePage();updPill();const h='#m='+cur+'&p='+(curPage+docOff);if(curHash()!==h)setHash(h);}
document.getElementById('pdfScroll').addEventListener('scroll',()=>{clearTimeout(scrollT);scrollT=setTimeout(saveCurPage,120);},{passive:true});
function relayout(keep){if(!doc)return;const p=visiblePage();const s=$('#pdfScroll');const frac=(s.scrollTop-pageTop(p))/(pageDivs[p-1].offsetHeight||1);
  const xfrac=(s.scrollLeft+s.clientWidth/2)/(s.scrollWidth||1);
  buildPages();s.scrollTop=pageTop(p)+frac*pageDivs[p-1].offsetHeight;s.scrollLeft=xfrac*s.scrollWidth-s.clientWidth/2;}
function zoomBy(f){zoom=Math.max(0.5,Math.min(zoom*f,6));relayout();}
function zoomFit(){zoom=1;relayout();}
let rzT;addEventListener('resize',()=>{clearTimeout(rzT);rzT=setTimeout(()=>{if(doc&&$('#manual').classList.contains('on'))relayout();},250);});
/* pinch to zoom */
(function(){const s=document.getElementById('pdfScroll'),inner=document.getElementById('pdfInner');let d0=0,z0=1,ratio=1,ox=0,oy=0;
  const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  let fx=0,fy=0;
  s.addEventListener('touchstart',e=>{if(e.touches.length===2&&doc){d0=dist(e.touches);z0=zoom;ratio=1;const r=inner.getBoundingClientRect(),sr=s.getBoundingClientRect();const mx=(e.touches[0].clientX+e.touches[1].clientX)/2,my=(e.touches[0].clientY+e.touches[1].clientY)/2;ox=mx-r.left;oy=my-r.top;fx=mx-sr.left;fy=my-sr.top;inner.style.transformOrigin=ox+'px '+oy+'px';}},{passive:true});
  s.addEventListener('touchmove',e=>{if(e.touches.length===2&&d0){e.preventDefault();ratio=Math.max(0.5/z0,Math.min(dist(e.touches)/d0,6/z0));inner.style.transform='scale('+ratio+')';}},{passive:false});
  s.addEventListener('touchend',e=>{if(d0&&e.touches.length<2){const r=ratio;d0=0;inner.style.transform='';if(Math.abs(r-1)<0.03)return;
    zoom=z0*r;buildPages();
    s.scrollTop=inner.offsetTop+oy*r-fy;s.scrollLeft=Math.max(0,inner.offsetLeft+ox*r-fx);}},{passive:true});
})();
async function openRaw(){if(!docFile)return;try{const buf=await (await fetch(encUrl(docFile))).arrayBuffer();const plain=await decryptBuf(buf);
  const url=URL.createObjectURL(new Blob([plain],{type:'application/pdf'}));const w=window.open(url+'#page='+curPage,'_blank');if(!w)location.href=url;}catch(e){alert('Could not open the PDF: '+e.message);}}

/* ===== offline ===== */
const MC='audi-manuals-v1';
async function isCached(file){try{return !!(await (await caches.open(MC)).match(new URL(encUrl(file),location.href).href));}catch(e){return false}}
function allFiles(){return [...new Set(Object.keys(DATA.files))];}
async function refreshOffline(){
  if(!$('#offl'))return;let have=0,haveB=0,tot=0;
  for(const f of allFiles()){const sz=DATA.sizes[f];tot+=sz;if(await isCached(f)){have++;haveB+=sz;}}
  M.forEach((m,i)=>{const fs=m.f==='Schematics.pdf'?['Schematics_part1.pdf','Schematics_part2.pdf']:[m.f];Promise.all(fs.map(isCached)).then(r=>{const el=document.querySelector(`[data-sv="${i}"]`);if(el)el.classList.toggle('hidden',!r.every(Boolean));});});
  const n=allFiles().length;
  if(!$('#offl').classList.contains('busy')){$('#offlS').textContent=have===n?`All ${n} manuals are saved on this device (${mb(tot)}). They work with no signal.`:`${have} of ${n} manuals saved on this device. Manuals save automatically when you open them, or save all now (${mb(tot-haveB)} to download).`;
    $('#offlBtn').classList.toggle('hidden',have===n);}
}
let saving=false;
async function saveAll(){
  if(saving)return;saving=true;const box=$('#offl');box&&box.classList.add('busy');
  try{if(navigator.storage&&navigator.storage.persist)await navigator.storage.persist();}catch(e){}
  const fs=allFiles();let done=0,tot=fs.reduce((a,f)=>a+DATA.sizes[f],0),got=0,fail=0;
  for(const f of fs){
    if(!(await isCached(f))){try{await fetchProgress(encUrl(f),g=>{const b=$('#offlBar');if(b)b.style.width=((got+g)/tot*100)+'%';const s=$('#offlS');if(s)s.textContent=`Saving ${done+1} of ${fs.length}… ${mb(got+g)} of ${mb(tot)}`;},DATA.sizes[f]);}catch(e){fail++;}}
    got+=DATA.sizes[f];done++;
  }
  saving=false;const b=$('#offl');if(b)b.classList.remove('busy');refreshOffline();
  if(fail)alert(fail+' manuals could not be saved. Check your connection and try again.');
}

/* ===== visit counter =====
   Shared total kept by Abacus (https://v2.jasoncameron.dev/abacus/), since GitHub Pages can't store one.
   Counts once per browser session, after unlock, on the live site only. Offline shows the last known total. */
const VISIT_KEY='9cc60400f35e401467b5e8cf/visits',VISIT_HOST='txrockerboy.github.io';
function visitText(){const n=Number(LS.get('audiVisits'));return n>0?n.toLocaleString():'\u2014';}
async function countVisit(){
  if(location.hostname!==VISIT_HOST)return;
  let seen=false;try{seen=!!sessionStorage.getItem('audiVisited')}catch(e){}
  try{
    const r=await fetch('https://abacus.jasoncameron.dev/'+(seen?'get/':'hit/')+VISIT_KEY,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
    if(!r.ok)throw new Error('visits '+r.status);
    const n=(await r.json()).value;if(!Number.isFinite(n))throw new Error('visits: bad reply');
    try{sessionStorage.setItem('audiVisited','1')}catch(e){}
    LS.set('audiVisits',n);const el=$('#visits');if(el)el.textContent=n.toLocaleString();
  }catch(e){console.warn(e);}
}

/* ===== boot ===== */
function boot(){
  $('#lock').classList.add('hidden');
  total=M.reduce((a,m)=>a+m.s.length,0);pages=M.reduce((a,m)=>a+m.p,0);maxP=Math.max(...M.map(m=>m.p));
  INDEX=[];M.forEach((m,i)=>{const path=[];m.s.forEach((s,j)=>{path[s[0]]=s[1];path.length=s[0]+1;INDEX.push({i,j,t:s[1],l:s[1].toLowerCase(),path:path.slice(0,-1).join(' › ')});});});
  route(curHash());
  countVisit();
}
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(e=>console.warn('sw',e));}
start();

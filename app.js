'use strict';
// Keep the lazy-loaded card and its stylesheet on the same revision as app.js.
const appQuery=document.currentScript?.src ? new URL(document.currentScript.src).search : '';
const $ = sel => document.querySelector(sel);
const content = $('#content'), query = $('#query'), tabs = $('#tabs');
const mobile=window.matchMedia?.('(max-width:700px)');
const {sections,indexGroups,official}=catalog;
const topics={...catalog.topics,external:'외부 자료'};
const marks={current:'현행 확인',caution:'주의',season:'이전 시즌'};
const statusOf=g=>catalog.statuses?.[g.id];
const suspended=new Set(catalog.guides.filter(g=>statusOf(g)==='stop').map(g=>g.id));
// Suppress linked material as well, while retaining all original bookmark IDs.
for(const g of catalog.guides)if(suspended.has(g.parent))suspended.add(g.id);
catalog.guides=catalog.guides.filter(g=>!suspended.has(g.id));
catalog.shortcuts=catalog.shortcuts.filter(([id])=>!suspended.has(id));
catalog.suggestions=catalog.suggestions.filter(id=>!suspended.has(id));
function sourceKind(g){
  if(/^https:\/\/(?:gall|m)\.dcinside\.com\//.test(g.url))return '';
  if(/^https:\/\/docs\.google\.com\//.test(g.url))return '외부 문서';
  if(/^https:\/\/(?:www\.)?youtube\.com\//.test(g.url))return '외부 영상';
  if(/^https:\/\/arca\.live\//.test(g.url))return '외부 글';
  return g.topics.includes('tools')?'외부 도구':'외부 사이트';
}
// The two tabs of one guide keep separate destinations but share one list entry.
const searchableGuides=catalog.guides.filter(g=>!g.inline);
// The legacy collection remains searchable and keeps its original bookmark.
const guides=searchableGuides.filter(g=>g.id!=='pve');
const byId=new Map(catalog.guides.map(g=>[g.id,g]));
const inlineLinks=new Map(catalog.guides.filter(g=>g.inline).map(g=>[g.parent,g]));
const guideId=id=>byId.get(id)?.inline?byId.get(id).parent:id;
const study=Object.entries(sections).map(([key,title])=>({
  key,title, ids:guides.filter(g=>g.section===key).map(g=>g.id)
})).filter(s=>s.ids.length);
// Only guide entries belong to the category counts. A saved episode
// or letter still has its own stable ID, history entry and destination.
const collections=new Map([
  ['pve',{label:'보스별 공략',unit:'편',rows:catalog.bosses,placeholder:'보스명·단계·조건 검색',hint:'시즌마다 보스와 요구 능력치가 달라요. 글 작성일과 덱 조건을 확인하세요.'}],
  ['level',{label:'성장 연재',unit:'편',rows:catalog.chapters,placeholder:'지역 또는 목표 검색',hint:'목표 설정부터 침략 40지까지 진행 순서대로 볼 수 있어요.'}],
  ['treasure',{label:'사도별 편지',unit:'건',rows:catalog.letters,placeholder:'사도 이름 검색',hint:'별표는 원문의 구분 표시예요. 시간이 적힌 영상은 해당 구간부터 열려요.'}]
]);
function letterSource(url){
  if(!url.startsWith('https://www.youtube.com/'))return '디시 원문';
  const seconds=Number(url.match(/[?&]t=(\d+)s/)?.[1]);
  return seconds?'영상 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+'부터':'영상';
}
for(const [id,set] of collections){
  const parent=byId.get(id);
  if(!parent){for(const row of set.rows)suspended.add(row.id);collections.delete(id);continue;}
  set.rows=set.rows.filter(row=>!suspended.has(row.id)).map(row=>{
    const letter=id==='treasure';
    const child={...row,parent:id,part:true,short:row.title,audience:parent.audience,topics:parent.topics,
      title:letter?row.title+' · 애장품 편지':row.title,
      summary:row.summary||(letter?letterSource(row.url):'뉴비 성장 길라잡이'),tags:row.tags||(letter?'사도별 편지':'성장 연재')};
    if(id==='pve'){
      child.description=row.summary;
      child.summary=child.mode+' · '+child.date+' · '+row.summary;
    }
    byId.set(row.id,child);
    return child;
  });
}
// Entries no longer featured can still be opened from old bookmarks.
if(byId.has('pve'))for(const old of catalog.legacyBosses){
  byId.set(old.id,{...old,parent:'pve',part:true,short:old.title,topics:['battle'],audience:'pve'});
}
const directoryGroups=[...indexGroups];
directoryGroups.splice(2,0,catalog.pveCover);
const audiences=new Map(directoryGroups.map(group=>[group.id,group]));
const forAudience=(id,list=guides)=>id?list.filter(g=>g.audience===id):list;
const hasTopic=(g,id)=>id==='external'?!!sourceKind(g):!id||(id==='build'?g.topics.some(t=>t==='hero'||t==='growth'):g.topics.includes(id));
const listRoute=(topic,id)=> (topic?'#topic/'+topic:'#all')+(id?'/'+id:'');
const svg = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ext = url => `href="${esc(url)}" target="_blank" rel="noopener noreferrer"`;
const clean = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
// NFKC maps keyboard initials (ㄹㅅ) to the leading Jamo of Hangul syllables.
const initialQuery=t=>/^[\u1100-\u1112]{2,}$/.test(t);
const initials=s=>s.replace(/[가-힣]/g,c=>String.fromCharCode(0x1100+Math.floor((c.charCodeAt(0)-0xac00)/588)));
const matchesTerm=(text,term)=>text.includes(term)||(initialQuery(term)&&initials(text).includes(term));
// Keep short consonant queries inside a word, e.g. ㄹㅅ must not match "맛들림 사도".
const matchesWords=(text,term)=>term.length===2&&initialQuery(term)?
  text.split(/[^\p{L}\p{N}]+/u).some(word=>initials(clean(word)).startsWith(term)):matchesTerm(clean(text),term);
const key = 'rollthechess.bookmarks.1';
const studyIds=study.flatMap(s=>s.ids);
const saved = new Set();
// Keep a temporarily hidden link in storage even when another bookmark changes.
const heldIds = new Set([...suspended,...(catalog.held||[]).map(g=>g.id)]);
const heldSaved = new Set();
function readSaved(){
  try {
    const values = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(values)) {
      saved.clear();
      heldSaved.clear();
      for(const id of values.map(guideId)){
        if(byId.has(id)){saved.delete(id);saved.add(id);}
        else if(heldIds.has(id))heldSaved.add(id);
      }
    }
  } catch { /* Keep the in-memory set if browser storage is disabled. */ }
}
readSaved();
let noticeTimer;
function notify(text){
  const box = $('#toast');
  box.textContent=text;
  box.classList.add('show');
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>box.classList.remove('show'),1900);
}
function updateCount(){
  $('#count').hidden = !saved.size;
  $('#count').textContent = saved.size;
}
function channelList(){
  return `<div class="channels">${official.map(c=>`<a class="ch-${c.icon}" ${ext(c.url)}>${svg(c.icon)}<span>${esc(c.title)}</span>${svg('out')}</a>`).join('')}</div>`;
}
// Keep history separate from bookmarks. Only known guide IDs are stored.
const historyKey='rollthechess.recent.1';
const preferenceKey='rollthechess.record.1';
const previewLimit=3;
let recent=[],recording=true;
function readHistory(){
  try{
    recording=localStorage.getItem(preferenceKey)!=='off';
    const ids=JSON.parse(localStorage.getItem(historyKey)||'[]');
    recent=[];
    if(Array.isArray(ids))for(const id of ids){
      if(byId.has(id)&&!recent.some(other=>guideId(other)===guideId(id)))recent.push(id);
      if(recent.length===previewLimit)break;
    }
  }catch{ /* Storage can be disabled. Keep using this tab's copy. */ }
}
readHistory();
function refreshHistory(){
  const panel=content.querySelector('.recent-slot');
  if(!panel)return;
  const focused=panel.querySelector('a:focus')?.dataset.guide;
  panel.innerHTML=recentList();
  if(focused)panel.querySelector('[data-guide="'+focused+'"]')?.focus({preventScroll:true});
}
function recordVisit(e){
  if(!recording||e.defaultPrevented||(e.type==='auxclick'&&e.button!==1))return;
  const id=e.target.closest('a[data-guide]')?.dataset.guide;
  if(!byId.has(id)||recent[0]===id)return;
  recent=[id,...recent.filter(other=>guideId(other)!==guideId(id))].slice(0,previewLimit);
  try{localStorage.setItem(historyKey,JSON.stringify(recent));}catch{}
  // Let the link finish its native click before reordering any visible rows.
  setTimeout(refreshHistory,0);
}
content.addEventListener('click',recordVisit);
content.addEventListener('auxclick',recordVisit);
const guideLink=(g,inPhone=false)=>`data-guide="${g.id}" ${g.id==='pve'&&!inPhone?'href="#all/pve"':ext(g.url)}`;
// Show the publisher, including the account for independently run GitHub Pages.
const publishers={
  'mediate1082.github.io':['mediate1082','recommend.webp'],
  'lsbim.github.io':['트릭컬 연회장','food.webp'],
  'ember5521.github.io':['ember5521','story-map.png'],
  'hn01182-hue.github.io':['hn01182-hue','package.webp'],
  'docs.google.com':['구글 시트','note'],
  'arca.live':['아카라이브','globe'],
  'www.youtube.com':['YouTube','youtube'],
  'youtube.com':['YouTube','youtube']
};
function publisherInfo(g){
  const host=g.url.split('/')[2];
  const [publisher,icon]=publishers[host]||[host,'globe'];
  const art=icon.includes('.')?`<img src="./art/shortcuts/${icon}" width="16" height="16" alt="">`:svg(icon);
  return {host,publisher,art};
}
function sourceStamp(g,kind,compact){
  const {host,publisher,art}=publisherInfo(g);
  return `<span class="stamp offsite" title="${esc(host)}">${art}${compact?'':kind+' · '}${esc(publisher)}</span>`;
}
// A refresh of the reader cache alone does not mean an article changed.
const revisions=new Map();
function recentRevision(date,now=Date.now()){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return '';
  const start=Date.parse(date);
  const today=Math.floor((now+9*3600000)/86400000)*86400000;
  return start<=today&&today-start<7*86400000&&new Date(start).toISOString().slice(0,10)===date?date:'';
}
function revisionText(date){return '갱신 · '+date.slice(5).replace('-','.');}
function refreshRevisions(){
  for(const tag of document.querySelectorAll('time[data-revision]')){
    const date=recentRevision(revisions.get(tag.dataset.revision));
    tag.hidden=!date;
    tag.dateTime=date;
    tag.textContent=date?revisionText(date):'';
  }
}
window.applyGuideRevisions=(known,posts)=>{
  revisions.clear();
  for(const [no,g] of known){
    const date=recentRevision(posts[no]?.revised);
    if(date&&posts[no].no===no)revisions.set(g.id,date);
  }
  refreshRevisions();
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&revisions.size)refreshRevisions();});
function stamps(g,compact=false,showSource=true){
  const kind=sourceKind(g),status=statusOf(g),label=marks[status];
  const basis=status==='current'?g.checked:g.basis;
  const date=recentRevision(revisions.get(g.id));
  const revision=kind?'':`<time data-revision="${g.id}" title="원문 변경 확인일"${date?' datetime="'+date+'"':' hidden'}>${date?revisionText(date):''}</time>`;
  if(!label&&(!kind||!showSource))return revision;
  const detail=basis?esc(basis.replaceAll('-','.')):'';
  return `<span class="guide-stamps">${label?`<span class="stamp mark-${status}" title="${label} ${detail}">${label}${detail&&!compact?' · '+detail:''}</span>`:''}${kind&&showSource?sourceStamp(g,kind,compact):''}</span>${revision}`;
}
window.guideStamps=stamps;
function ribbonTheme(g){
  if(g.topics.includes('tools'))return 'tools';
  if(g.topics.some(t=>t==='start'||t==='daily'||t==='story'))return 'start';
  return 'lab';
}
// Keep the same illustration and focal point across the shelf and compact lists.
function illustration(g,eager=false){
  if(g?.imageX==null)return '';
  return `<img class="guide-art" src="./art/guides/${g.id}.webp" alt="" style="--focus:${g.imageX}%" loading="${eager?'eager':'lazy'}" decoding="async">`;
}
function pinShelf(){
  const pinned=[...saved].reverse().slice(0,previewLimit);
  const picks=[...pinned,...catalog.suggestions.filter(id=>!saved.has(id))].slice(0,previewLimit);
  const mixed=pinned.length>0&&pinned.length<picks.length;
  if(!picks.length)return '';
  return `<div class="shelf-head"><h2>${svg('mark')}${mixed?'책갈피 · 추천 공략':saved.size?'내 책갈피':'추천 공략'}</h2>
    <a href="${mobile?.matches&&!saved.size?'#all':'#saved'}">${mixed?'내 책갈피':saved.size?'모두 보기':mobile?.matches?'전체 보기':'내 책갈피'}${svg('next')}</a></div>
    <div class="pins count-${picks.length}">${picks.map(id=>{
      const g=byId.get(id);
      return `<article class="pin ${ribbonTheme(g)}">
        <a ${guideLink(g)} title="${esc(g.title)}">
          <span class="pin-image">${illustration(g,true)||shortcutIcon(id)||supplement(g)||svg('home')}</span>
          <strong>${esc(g.title)}</strong>${stamps(g,true)}
        </a>
        <button type="button" class="ribbon" data-id="${id}" title="${markLabel(g)}" aria-label="${markLabel(g)}" aria-pressed="${saved.has(id)}">${svg('mark')}</button>
      </article>`;
    }).join('')}</div>`;
}
function recentList(){
  if(!recording||!recent.length)return '';
  return `<section class="recent"><div class="shelf-head">
      <h2>${svg('clock')}최근 본 공략</h2>
      <button type="button" data-clear-recent>기록 지우기</button></div>
    ${recent.map(id=>{
      const g=byId.get(id),topic=g.topics[0];
      const color=['start','daily','story'].includes(topic)?0:['hero','growth','tools'].includes(topic)?1:2;
      return `<a class="recent-item shade-${color}" ${guideLink(g)}>
        ${illustration(g)}<div><span>${esc(topics[topic])}</span><strong>${esc(g.title)}</strong>${stamps(g,true)}</div>${svg('out')}</a>`;
    }).join('')}</section>`;
}
// Never let a failed feed request block the notebook or replace its local snapshot.
const loungeKey='rollthechess.lounge.1';
const loungeUrl='https://raw.githubusercontent.com/stare3250-afk/rollthechess_Guide/lounge-data/weekly.json';
const loungeLink=id=>'https://game.naver.com/lounge/Trickcal/board/detail/'+id;
const loungeKinds=['patch','note'];
let loungeTab='patch',lounge=null;
function validLounge(data){
  const validPost=p=>/^\d{1,12}$/.test(p?.id)&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&
    Number.isFinite(Date.parse(p.date))&&typeof p.title==='string'&&p.title.length<=300;
  return loungeKinds.every(k=>{
    const p=data?.[k];
    return validPost(p)&&Array.isArray(p.points)&&p.points.length<=3&&
      p.points.every(s=>typeof s==='string'&&s.length<=100)&&
      (p.related==null||(Array.isArray(p.related)&&p.related.length<=2&&p.related.every(validPost)));
  });
}
function loungeMarkup(data,today=new Date(Date.now()+9*3600000).toISOString().slice(0,10)){
  if(!data)return '';
  const patchAge=(Date.parse(today)-Date.parse(data.patch.date))/86400000;
  const labels={patch:patchAge>=7?'최근 패치':'금주 패치',note:'개발자 노트'};
  const switches=loungeKinds.map(k=>
    `<button type="button" data-lounge="${k}" aria-pressed="${loungeTab===k}">${mobile?.matches&&k==='patch'?'패치노트':labels[k]}</button>`).join('');
  const cards=loungeKinds.map(k=>{
    const p=data[k],patch=k==='patch';
    const date=p.date.slice(p.date.slice(0,4)===today.slice(0,4)?5:2).replaceAll('-','.');
    const detail=patch&&patchAge<0?'<span class="lounge-upcoming">예정</span>':'';
    const title=p.title.replace(/^\[[^\]]+\]\s*/,'');
    const link=`<a class="lounge-source" ${ext(loungeLink(p.id))} title="${esc(p.title)}">
      <h2>${svg(patch?'date':'note')}<span>${labels[k]}</span></h2>
      <time datetime="${p.date}">${date}${detail}</time>${svg('out')}<span class="sr">${esc(title)} 원문 열기</span></a>`;
    const item=s=>{
      const [first,...rest]=s.split(' → ');
      return rest.length?`${esc(first)} <strong>→ ${esc(rest.join(' → '))}</strong>`:esc(first);
    };
    const extra=(p.related||[]).map(r=>`<a class="lounge-extra" ${ext(loungeLink(r.id))}>${esc(r.title.replace(/^\[업데이트\]\s*/,''))}${svg('out')}</a>`).join('');
    return `<article class="lounge-card ${k}">${link}
      <ul>${(p.points.length?p.points:[title]).map(s=>`<li>${item(s)}</li>`).join('')}</ul>${extra}</article>`;
  }).join('');
  return `<div class="lounge-board" data-reading="${loungeTab}">
    <div role="group" aria-label="읽을 소식 선택" class="lounge-switch">${switches}</div>${cards}</div>`;
}
function setupLounge(){
  const seed=document.getElementById?.('lounge-seed');
  if(!seed)return;
  try{lounge=JSON.parse(seed.textContent);}catch{}
  try{
    const last=JSON.parse(localStorage.getItem(loungeKey));
    if(validLounge(last))lounge=last;
  }catch{}
  let checked=0,day='';
  async function refresh(){
    if(document.hidden)return;
    const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
    if(Date.now()-checked<1800000&&today===day)return;
    checked=Date.now();
    let changed=!!day&&day!==today;
    day=today;
    try{
      const res=await fetch(loungeUrl,{cache:'no-cache',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
      if(res.ok){
        const data=await res.json();
        if(validLounge(data)&&JSON.stringify(data)!==JSON.stringify(lounge)){
          lounge=data;
          changed=true;
          localStorage.setItem(loungeKey,JSON.stringify(data));
        }
      }
    }catch{ /* A cached or bundled copy remains readable offline. */ }
    const slot=content.querySelector('.lounge-slot');
    if(!changed)return;
    if(!slot){
      if(query.value.trim()&&!$('#agenda')?.open)render(false);
      return;
    }
    const focused=slot.querySelector(':focus')?.dataset.lounge;
    window.guideAgenda?.update(lounge.events);
    slot.innerHTML=loungeMarkup(lounge);
    if(focused)slot.querySelector('[data-lounge="'+focused+'"]')?.focus({preventScroll:true});
  }
  document.addEventListener('visibilitychange',refresh);
  window.setInterval(refresh,1800000);
  refresh();
}
setupLounge();
// Normal navigations are revalidated before rendering. Restored pages and
// browsers without a worker can also pick up a newer release on entry.
function watchRelease(){
  if(!['http:','https:'].includes(location.protocol))return;
  let controlled=false;
  try{
    const worker=new URL('./update-worker.js',location.href);
    controlled=navigator.serviceWorker?.controller?.scriptURL===worker.href;
    navigator.serviceWorker?.register(worker.href).catch(()=>{});
  }catch{ /* Storage policies can disable service workers. */ }
  const versions=html=>new Map(Array.from(
    html.matchAll(/(?:src|href)="\.\/([\w-]+\.(?:js|css))\?v=(\d+)"/g),
    ([,file,v])=>[file,Number(v)]));
  const current=versions(document.head.innerHTML);
  let checking=false;
  const busy=()=>document.hidden||query.value||$('dialog[open],input:focus,#content [aria-expanded="true"],#content details[open]');
  async function check(){
    if(checking||busy())return;
    const entry=location.href;
    checking=true;
    try{
      const response=await fetch(entry,{cache:'no-cache',signal:AbortSignal.timeout(5000)});
      if(!response.ok||response.redirected)return;
      const next=versions(await response.text());
      if(!next.has('app.js')||![...next].some(([name,v])=>v>(current.get(name)??0)))return;
      // If a CDN still serves the previous document, retry only once per release.
      const release=JSON.stringify([...next]);
      if(location.href!==entry||busy()||history.state?.guideRelease===release)return;
      history.replaceState({...history.state,guideRelease:release},'');
      location.reload();
    }catch{ /* Stay on the last working version if the network is down. */ }
    finally{checking=false;}
  }
  function onHome(){
    if(!location.hash||location.hash==='#home')check();
  }
  if(!controlled)check();
  window.addEventListener('pageshow',e=>{if(e.persisted)check();});
  window.addEventListener('hashchange',onHome);
  document.addEventListener('visibilitychange',onHome);
}
watchRelease();

const shortcutArt={
  'food-web':{file:'food.webp',hint:'사도별 선호 음식'},
  recommend:{file:'recommend.webp',hint:'리세마라 추천표'},
  helper:{file:'helper.webp',hint:'연회장 검색 · 팀 빌더'},
  'story-map':{file:'story-map.png',hint:'에피소드 감상 순서'}
};
function shortcutIcon(id){
  const art=shortcutArt[id];
  if(!art)return '';
  const stars=id==='recommend'
    ? '<span class="quick-stars">'+'<img src="./art/shortcuts/star.webp" alt="">'.repeat(2)+'</span>' : '';
  return `<span class="quick-art" aria-hidden="true"><img src="./art/shortcuts/${art.file}" alt="">${stars}</span>`;
}
function quickLinks(){
  if(!catalog.shortcuts.length)return '';
  return `<nav class="quick-links" aria-label="자주 쓰는 자료">${catalog.shortcuts.map(([id,label])=>{
    const g=byId.get(id),art=shortcutArt[id];
    return `<a ${guideLink(g)} title="${esc(g.title)}" aria-label="${esc(label)}">
      ${stamps(g,true,false)}${shortcutIcon(id)}<span class="quick-label">${esc(label)}${art?`<small>${esc(art.hint)}</small>`:''}</span>${svg('out')}
    </a>`;
  }).join('')}</nav>`;
}
function home(){
  const schedule=window.guideAgenda?.home(lounge?.events,!!mobile?.matches)||'';
  return `<div class="toc">
    ${mobile?.matches?schedule+quickLinks():quickLinks()+schedule}
    <a class="starter" href="#begin">
      <span class="starter-art"><img src="./art/guides/beginner.webp" alt="" width="504" height="252"></span>
      <span class="starter-copy"><small>${mobile?.matches?'뭐부터 해야 돼?':'처음 시작했다면?'}</small><strong>뉴비 필독 <em>가이드</em></strong></span>
      <span class="starter-arrow">${svg('next')}</span>
    </a>
    <aside class="home-feed" aria-label="소식과 전투 기록">
      <section class="lounge-slot" id="home-news" aria-label="트릭컬 공식 소식">${loungeMarkup(lounge)}</section>
      <div id="home-stats"></div>
    </aside>
    <section class="pin-shelf">${pinShelf()}</section>
    <div class="recent-slot">${recentList()}</div>
  </div>`;
}
function markLabel(g){
  return esc(g.title + (saved.has(g.id)?' 책갈피 해제':' 책갈피 추가'));
}
function saveButton(g){
  const label=markLabel(g);
  return `<button class="save" type="button" data-id="${g.id}" aria-label="${label}" title="${label}" aria-pressed="${saved.has(g.id)}">${svg('mark')}</button>`;
}
function collectionPanel(id){
  const set=collections.get(id);
  if(!set)return '';
  if(id==='pve')return `<nav class="pve-links" aria-label="보스 PvE 바로가기">${[...pveModes].slice(0,3).map(([key,mode])=>
    `<a href="#all/pve/${key}">${mode.name}${svg('next')}</a>`).join('')}</nav>`;
  return `<details class="reading ${id==='level'?'shade-0':'shade-1'}" data-collection="${id}">
    <summary>${svg('list')}${set.label} <b>${set.rows.length}${set.unit}</b>${svg('next')}</summary>
    <div class="reading-body">
      <p>${set.hint}</p>
      <label>${svg('find')}<input type="search" maxlength="50" aria-label="${set.placeholder}" placeholder="${set.placeholder}" autocomplete="off"><output aria-live="polite"></output></label>
      <div class="reading-list"></div>
    </div></details>`;
}
function filterReading(panel){
  const set=collections.get(panel.dataset.collection);
  const input=panel.querySelector('input');
  const term=clean(input.value);
  const rows=set.rows.filter(g=>matchesTerm(clean(g.short),term)&&(!input.value.includes('*')||g.short.includes('*')));
  panel.querySelector('output').textContent=rows.length+set.unit;
  const list=panel.querySelector('.reading-list');
  list.innerHTML=rows.map(g=>`<div class="reading-row">
    <a ${guideLink(g)}>
      <strong>${esc(g.short)}</strong>
      <span class="reading-meta">${stamps(g,true)}${g.parent==='treasure'?`<small>${esc(g.summary)}</small>`:''}</span>${svg('out')}</a>
    ${saveButton(g)}</div>`).join('')||'<p>일치하는 항목이 없어요. 검색어를 줄여 보세요.</p>';
  list.scrollTop=0;
}
// Keep the long name index out of page turns and search until it is opened.
content.addEventListener('toggle',e=>{
  const panel=e.target;
  if(!panel.dataset.collection||!panel.matches('details'))return;
  if(panel.open){
    filterReading(panel);
    pulse(panel.querySelector('.reading-body'),[{opacity:0,transform:'translateY(-5px)'},{opacity:1,transform:'none'}],180);
  }else panel.querySelector('.reading-list').replaceChildren();
},true);
content.addEventListener('input',e=>{
  const panel=e.target.closest('details.reading');
  if(panel)filterReading(panel);
  const view=e.target.closest('.pve-page');
  if(view && e.target.matches('.pve-find input'))refreshBoss(view);
});
function supplement(g){
  if(!g.parent)return '';
  const type=g.part?({level:'연재',treasure:'편지',pve:'보스'})[g.parent]:g.topics.includes('pc')?'PC':g.topics.includes('tools')?'도구':'보충';
  return `<span class="extra-tag ${audiences.get(g.audience).picture}">${type}</span>`;
}
function item(g,n=0,showAudience=false,includePanel=true){
  const num = n && n<=14 ? `<span class="number">${String(n).padStart(2,'0')}</span>`:'';
  const audience=audiences.get(g.audience);
  const badge=showAudience?`<span class="audience-tag ${audience.picture}">${esc(audience.label)}</span>`:'';
  if(g.parent==='pve'&&g.steps)return bossRow(g,true);
  const art=illustration(g);
  const thumb=art?`<span class="thumb">${art}${num}</span>`:num||shortcutIcon(g.id)||supplement(g);
  const alternative=inlineLinks.get(g.id);
  if(alternative)return `<div class="result paired-guide">
    ${thumb}<div class="paired-body">
      <strong>${badge}${esc(g.title)}</strong>
      ${stamps(g)}<div class="paired-actions">
        <a ${guideLink(alternative)}>${esc(alternative.inline[0])}${stamps(alternative,true,false)}${svg('out')}</a>
        <a ${guideLink(g)}>${esc(alternative.inline[1])}${svg('out')}</a>
      </div>
    </div>${saveButton(g)}
  </div>`;
  return `<div class="result${g.parent?' supplement':''}">
    <a ${guideLink(g)}>${thumb}<div><strong>${esc(g.title)}</strong>
      <small>${badge}${esc(g.summary)}</small>${stamps(g)}</div>${svg(g.id==='pve'?'next':'out')}</a>
    ${saveButton(g)}
    ${includePanel?collectionPanel(g.id):''}
  </div>`;
}
const heading=(title,num,icon='')=>`<div class="heading"><h2>${icon?svg(icon):''}${esc(title)}</h2>${num===undefined?'':`<span>${num}개</span>`}</div>`;
const group=(name,html,shade=0)=>`<section class="subgroup shade-${shade%5}"><h3>${esc(name)}</h3>${html}</section>`;
function mobileStudy(){
  const tile=id=>{
    const g=byId.get(id);
    const related=guides.filter(child=>child.parent===id);
    const links=related.map(child=>{
      const title=({'food-web':'연회장',food:'구글 시트','board-route':'만개 순서','board-crit':'치명 배분'})[child.id]||child.title;
      const source=sourceKind(child)?publisherInfo(child):null;
      const icon=source?`<span class="source-art" title="${esc(source.publisher)}">${source.art}</span>`:'';
      return `<span><a ${guideLink(child)}>${icon}${esc(title)}${stamps(child,true,false)}${svg('out')}</a>${saveButton(child)}</span>`;
    }).join('');
    return `<div class="study-tile${links?' with-tools':''}">${item(g,g.no)}${links?'<div class="study-tools">'+links+'</div>':''}</div>`;
  };
  return `<nav class="jump study-jump" aria-label="뉴비 가이드 주제">${study.map((s,i)=>
    `<button type="button" data-jump="part-${i}"${i?'':' aria-current="location"'}>${esc(s.title)}</button>`).join('')}</nav>`+
    study.map((s,i)=>`<section class="study-part shade-${i%5}" id="part-${i}" tabindex="-1">
      <h3>${esc(s.title)} <small>${s.ids.length}개</small></h3>
      <div class="study-grid">${s.ids.map(tile).join('')}</div></section>`).join('')+
    `<div class="legacy-note"><a href="#all/newbie">뉴비 공략만 보기${svg('next')}</a></div>`+
    (byId.has('beginner')?group('갤러리 원문',item(byId.get('beginner')),1):'');
}
function beginner(){
  if(mobile?.matches)return mobileStudy();
  return heading('뉴비 필독 가이드',studyIds.length,'home')+
    `<div class="legacy-note">관련 도구는 각 공략 아래에서 열 수 있어요. <a href="#all/newbie">뉴비 공략만 보기${svg('next')}</a></div>`+
    `<div class="jump">${study.map((s,i)=>`<button type="button" data-jump="part-${i}">${esc(s.title)}</button>`).join('')}</div>`+
    study.map((s,i)=>`<div id="part-${i}" tabindex="-1">${group(s.title,s.ids.map(id=>item(byId.get(id),byId.get(id).no,true)+guides.filter(g=>g.parent===id).map(g=>item(g,0,true)).join('')).join(''),i)}</div>`).join('')+
    (byId.has('beginner')?group('갤러리 원문',item(byId.get('beginner')),1):'');
}
const searchText=g=>clean([g.title,g.tags,g.summary,g.basis,marks[statusOf(g)],sourceKind(g),...g.topics.map(t=>topics[t]),audiences.get(g.audience).name,
  g.audience==='pve'?'보스':g.audience==='newbie'?'뉴비가이드 입문자 초보 초심자':g.audience==='advanced'?'숙련자 공략 고인물':'공통 공용'].join(' '));
const terms = new Map(searchableGuides.map(g=>[g.id,searchText(g)]));
for(const [id,link] of inlineLinks)terms.set(id,terms.get(id)+' '+searchText(link));
function bossMatch(g,text){
  const forced=text.split(/\s+/).map(q=>bossKeys.get(clean(q))).find(Boolean);
  if(forced&&!g.bossArt?.startsWith(forced))return false;
  const year=(g.date||g.basis||'').slice(0,4);
  const fields=[year&&year+'년',year&&year.slice(2)+'년',g.title,g.tags,g.summary,g.mode,g.date,g.basis,g.kind,g.memo?'일반':'공략'].join(' ');
  return text.split(/\s+/).map(clean).filter(Boolean).every(t=>matchesWords(fields,t));
}
// Both the phone index and the notebook resolve the same saved IDs.
const pveModes=new Map(Object.entries(catalog.pveMenus).map(([mode,groups])=>[mode,{
  name:{frontier:'프론티어',clash:'대충돌',abyss:'심해 대격돌',archive:'이전 시즌'}[mode],
  groups:groups.map(({id,name,art,ids})=>({id,name,art,rows:ids.map(key=>byId.has(key)&&(catalog.pveInfo[key]||byId.get(key))).filter(Boolean)}))
}]));
const pveCount=groups=>groups.reduce((count,group)=>count+group.rows.length,0);
const bossKeys=new Map(Object.entries({
 r41:['R41','흑뉴아','흑리뉴아'],meow:['MEOW','먀오','미야옹','야옹이'],crayon:['크래용사용','크레용사용','용사용'],nipel:['니펠','니펠죽음','죽음','초죽음'],lily:['릴1리','릴리','릴일리'],cerberus:['크브','크르브르스']
}).flatMap(([key,names])=>names.map(name=>[clean(name),key])));
let onlyBossGuides=false;
function bossRow(g,full=false,opened=false){
  const year=g.date.slice(0,4);
  const stamp='<time class="posted" datetime="'+g.date.replaceAll('.','-')+'">'+(year<'2026'?'<b class="year-tag" data-year="'+year+'">'+year+'년</b> '+g.date.slice(5):g.date)+'</time>';
  const grid=g.grid?'<table class="cut-grid"><caption>능력치 비교 · 단위 만</caption><thead><tr>'+g.grid[0].map(s=>'<th scope="col">'+esc(s)+'</th>').join('')+'</tr></thead><tbody>'+g.grid.slice(1).map(r=>'<tr><th scope="row">'+esc(r[0])+'</th>'+r.slice(1).map(s=>'<td>'+esc(s)+'</td>').join('')+'</tr>').join('')+'</tbody></table>':'';
  const heading=full?g.title:g.headline;
  const label='<span class="bydate">'+(g.memo?'<span class="note-label">일반</span>':'')+'<span class="flavor">'+esc(g.kind)+'</span>'+stamp+'</span>';
  const line=g.steps.map(([k,v])=>'<p><b>'+esc(k)+'</b> '+esc(v)+'</p>').join('');
  return '<div class="result boss-line"><details class="brief"'+(opened?' open':'')+'><summary>'+label+'<strong>'+esc(heading)+'</strong><small>'+esc(g.description||g.summary)+'</small><span class="brief-more" aria-hidden="true">'+svg('next')+'</span></summary>'+
    '<div class="brief-body">'+grid+line+'<footer><span>트릭컬 갤러리 · '+esc(g.author)+'</span><a '+guideLink(g)+' aria-label="'+esc(heading)+' 디시 원문 열기">원문 보기 '+svg('out')+'</a></footer></div></details>'+saveButton(g)+'</div>';
}
function pveResults(mode,section,text='',only=false){
  const {name,groups}=pveModes.get(mode), term=text.trim();
  if(!term && mode==='frontier' && section==='r41'){
    return '<div class="waiting"><p>공략 준비 중</p><a href="#all/pve/frontier">프론티어 공통 공략 '+svg('next')+'</a></div>';
  }
  const shown=groups.filter(g=>term||!section||g.id===section).map(g=>({...g,rows:g.rows.filter(row=>(!only||(!row.memo&&!row.stat))&&(!term||bossMatch(row,term)))})).filter(g=>g.rows.length);
  const results=shown.map(group=>{
    const label=group.id==='common'?'프론티어 공통':group.name;
    const regular=group.rows.filter(g=>!g.stat), history=group.rows.filter(g=>g.stat);
    const relevant=!term&&!!section;
    const rows=regular.map((g,i)=>bossRow(g,false,relevant&&i===0)).join('');
    const tail=history.length?'<details class="stats-fold"'+(term?' open':'')+'><summary>시즌 기록 · 순위 통계 <b>'+history.length+'편</b>'+svg('next')+'</summary>'+history.map(g=>bossRow(g)).join('')+'</details>':'';
    return '<section class="pve-group"><h3'+(relevant?' class="sr"':'')+'>'+esc(label)+' <small>'+group.rows.length+'편</small></h3>'+rows+tail+'</section>';
  }).join('');
  return results||'<p class="pve-none">조건에 맞는 글이 없어요.</p>';
}

function refreshBoss(page){
  const {mode,section}=page.dataset, input=page.querySelector('.pve-find input'), only=page.querySelector('[data-only]').getAttribute('aria-pressed')==='true';
  page.querySelector('.pve-results').innerHTML=pveResults(mode,section,input.value,only);
  const term=input.value.trim();
  page.querySelector('.boss-total').textContent=!term&&section==='r41'?'':page.querySelectorAll('.boss-line').length+'편';
  page.querySelector('.boss-name').textContent=term?'검색 결과':page.dataset.label;
}
content.addEventListener('click',e=>{
 const btn=e.target.closest('[data-only],[data-seek]');
 if(!btn)return;
 const page=btn.closest('.pve-page');
 if(btn.hasAttribute('data-only')){
   onlyBossGuides=!onlyBossGuides;btn.setAttribute('aria-pressed',String(onlyBossGuides));refreshBoss(page);
 }else{
   const field=page.querySelector('.pve-find'),box=field.querySelector('input');
   field.hidden=!field.hidden;btn.setAttribute('aria-expanded',String(!field.hidden));
   if(!field.hidden)box.focus();else{box.value='';refreshBoss(page);btn.focus({preventScroll:true});}
 }
});
content.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&e.target.matches('.pve-find input')){e.preventDefault();e.target.closest('.pve-page').querySelector('[data-seek]').click();}
});
function pvePage(key,part){
  const mode=pveModes.has(key)?key:'frontier';
  const {name,groups}=pveModes.get(mode);
  const common=groups.find(g=>g.id==='common');
  const section=groups.find(g=>g.id===part)?.id||common?.id||'';
  const active=yes=>yes?' aria-current="page"':'';
  const bosses=groups.filter(g=>g.art),selected=groups.find(g=>g.id===section);
  const rows=selected?selected.rows:groups.flatMap(g=>g.rows);
  const label=section==='common'?'프론티어 공통':selected?.name||(mode==='clash'?'대충돌 전체':name);
  const modeLink=(key,title)=>`<a href="#all/pve/${key}"${active(mode===key)}>${title}</a>`;
  const count=[...pveModes.values()].reduce((n,m)=>n+pveCount(m.groups),0);
  return `<section class="guide-list pve-page" data-mode="${mode}" data-section="${section}" data-label="${esc(label)}">
    <div class="heading rift"><div class="aperture" aria-hidden="true"></div><span class="impact-scene"><img src="./art/bosses/cover.webp" class="duel" alt="주먹을 맞대는 에르핀(왕도)과 흑뉴아"></span>
    <div class="r-lines" aria-hidden="true"></div><div class="r-flares" aria-hidden="true">✦<i>✧</i></div>
    <div class="r-title"><div class="r-code" aria-hidden="true"><i></i> R41 <span></span></div><h2>보스 PvE</h2></div>
    <span class="r-count">${count}편</span></div>
    <nav class="pve-modes" aria-label="보스 콘텐츠">
      ${modeLink('frontier','프론티어')}${modeLink('clash','차원 대충돌')}${modeLink('abyss','심해 대격돌')}${modeLink('archive','이전 시즌')}
    </nav>
    <div class="r-sections">
    ${bosses.length?`<nav class="pve-portraits" aria-label="${name} 보스별 공략">
      <a href="#all/pve/${mode}"${active(!section||section===common?.id)}><span class="orb plain">${svg('list')}</span><span>${common?'공통':'전체'}</span><small>${common?common.rows.length:pveCount(groups)}</small></a>
      ${bosses.map(g=>`<a href="#all/pve/${mode}/${g.id}"${active(section===g.id)}><span class="orb"><img src="./art/bosses/${g.art}.webp" alt="" width="84" height="84"></span><span>${esc(g.name)}</span><small>${g.rows.length||"준비 중"}</small></a>`).join('')}
    </nav>`:''}
    <div class="r-reading">
    <div class="r-top"><h3><span class="boss-name">${esc(label)}</span><span class="boss-total">${section==="r41"?"":rows.filter(g=>!onlyBossGuides||(!g.memo&&!g.stat)).length+"편"}</span></h3>
      ${section!=="r41"&&groups.some(g=>g.rows.some(row=>row.memo||row.stat))?`<button data-only aria-pressed="${onlyBossGuides}" title="일반 탭 후기와 순위 통계 제외"><span>✓</span>공략만</button>`:'<button data-only hidden aria-pressed="false"></button>'}
      <button data-seek ${section==="r41"?"hidden":""} aria-expanded="false" aria-label="${name} 공략 검색">${svg('find')}${svg('cross')}</button>
    </div>
    <label class="pve-find" hidden>${svg('find')}<input type="search" aria-label="${name} 전체 검색" placeholder="${name} 전체에서 보스명·조건 검색" maxlength="50" autocomplete="off"></label>
    <div class="pve-results" aria-live="polite">${pveResults(mode,section,'',onlyBossGuides)}</div>

    </div></div>
    <a class="scene-credit" href="https://m.dcinside.com/board/rollthechess/3388670" target="_blank" rel="noopener noreferrer">에르핀 × 흑뉴아 컷신 · 갤러리 카락히른 ${svg('out')}</a>
  </section>`;
}

// Leave broad queries on the index. Search individual posts by boss or condition.
function matchParts(text){
  const found=[];
  for(const [id,set] of collections){
    if(id==='pve'){
      const specific=text.replace(/보스|pve|피브이이|심화|숙련자|뉴비|전투|공략/gi,' ');
      if(clean(specific).length>=2&&!['프티','프론티어','심해','심해대격돌','대충돌','차원대충돌'].includes(clean(specific)))
        found.push(...set.rows.filter(g=>bossMatch(g,specific)));
      continue;
    }
    const term=clean(text).replace(id==='treasure'?/사도별|사도|애장품|편지|영상|공통/g:/뉴비|성장|길라잡이|연재|공략/g,'');
    if(!term)continue;
    for(const g of set.rows){
      const name=clean(g.short);
      if((name===term||term.length>=2&&matchesWords(g.short,term))&&(!text.includes('*')||g.short.includes('*')))found.push(g);
    }
  }
  return found;
}
// Use the same current announcements, news and battle season as the notebook.
let recordModule,pendingRecord='';
function loadRecords(){
  return import('./record/card.js'+appQuery).then(m=>recordModule=m);
}
function homeMatches(q,tokens){
  if(!q||!tokens.length)return [];
  const matches=(...parts)=>{
    return tokens.every(t=>parts.some(p=>matchesWords(p,t)));
  };
  const hits=[];
  const events=window.guideAgenda?.searchEntries(lounge?.events)||[];
  if(q==='일정'||q==='전체일정'||q==='캘린더'){
    hits.push({type:'schedule',label:'일정',title:'이벤트 · 픽업 일정',info:'진행 중인 일정 '+events.length+'건',art:svg('date'),event:'all'});
  }else{
    for(const e of events){
      const subjects=e.members.flatMap(name=>[name.replace(/\([^)]*\)/g,'')+' 픽업','픽업 '+name]);
      if(!matches(e.label,e.title,e.pick?'사도 픽업 일정':'이벤트 일정',e.title+e.label,e.end.slice(0,10),...subjects))continue;
      hits.push({type:'schedule',label:e.label,title:e.title,info:e.end.slice(5).replace('-','.').replace('T',' ')+'까지',art:e.source,event:e.key});
    }
  }
  if(lounge)for(const kind of loungeKinds){
    const post=lounge[kind],patch=kind==='patch',label=patch?'패치노트':'개발자 노트';
    const alias=patch?'금주 패치 업데이트':'개발자 노트 개발 노트';
    if(matches(label,alias,post.title,post.date,...post.points)){
      hits.push({type:'news',label,title:post.title.replace(/^\[[^\]]+\]\s*/,''),info:post.date.replaceAll('-','.')+' · 공식 라운지',art:svg('note'),url:loungeLink(post.id)});
    }
  }
  const season=recordModule?.snapshot();
  const about=season?[season.title,season.boss,season.title+' '+season.boss]:[];
  const context=season?season.title+' · '+season.boss:'트릭컬 레코드';
  const top=season?.top.map(p=>p.name)||[];
  if(matches('픽률 TOP 3','픽률 순위','사용률','트릭컬 레코드',...about,...top,...top.map(n=>n+' 픽률'))){
    hits.push({type:'battle',label:'1~300위',title:'픽률 TOP 3',info:context,art:svg('star'),record:'rates'});
  }
  const team=season?.rows.flat()||[];
  if(matches('인기 조합','트릭컬 레코드','추천 덱','전열 중열 후열',...about,...team,...team.map(n=>n+' 조합'))){
    hits.push({type:'battle',label:'1~100위',title:'인기 조합',info:context,art:svg('list'),record:'team'});
  }
  return hits;
}
function featureRow(hit){
  const tag=hit.url?'a':'button';
  const attrs=hit.url?ext(hit.url):hit.event?'type="button" aria-haspopup="dialog" aria-controls="agenda" data-schedule="'+esc(hit.event)+'"':
    'type="button" data-home-record="'+hit.record+'"';
  return `<${tag} class="feature-row feature-${hit.type}" ${attrs}>
    <span class="feature-icon" aria-hidden="true">${hit.art}</span>
    <span class="feature-copy"><strong>${esc(hit.title)}</strong><span><b>${hit.label}</b>${esc(hit.info)}</span></span>
    ${svg(hit.url?'out':'next')}
  </${tag}>`;
}
function results(text){
  const q = clean(text);
  const cardQuestion=q==='카강'||/카드/.test(q)&&/(업글|업그레이드|강화|레벨|렙작|뭐|뭘|올려|올리|올릴|올려야)/.test(q);
  const tokens = text.split(/\s+/).map(clean).filter(Boolean);
  const found = searchableGuides.filter(g=>tokens.length&&tokens.every(t=>initialQuery(t)?
    [g,inlineLinks.get(g.id)].some(row=>row&&(matchesWords(row.title,t)||matchesWords(row.tags||'',t))):
    terms.get(g.id).includes(t)));
  const card=byId.get('card-level');
  if(cardQuestion&&card&&!found.includes(card))found.push(card);
  const parts=matchParts(text);
  const shown=new Set(parts.map(g=>g.parent));
  found.push(...parts);
  const score=g=>{
    const title=initialQuery(q)?initials(clean(g.title)):clean(g.title);
    return cardQuestion&&g===card?-1:title===q?0:title.startsWith(q)?1:title.includes(q)?2:matchesTerm(clean(g.tags),q)?3:4;
  };
  found.sort((a,b)=>score(a)-score(b));
  const channels=official.filter(c=>q&&matchesWords(c.title+' '+c.icon,q));
  const features=homeMatches(q,tokens);
  const total=features.length+found.length+channels.length;
  $('#status').textContent='검색 결과 '+total+'개';
  return heading('검색 결과',total,'find')+(total?
    features.map(featureRow).join('')+found.map(g=>item(g,0,true,!shown.has(g.id))).join('')+(channels.length?group('공식 사이트',channels.map(c=>`<a class="simple" ${ext(c.url)}>${svg(c.icon)}${esc(c.title)}${svg('out')}</a>`).join('')):''):
    empty('검색 결과가 없어요','짧은 단어로 다시 찾아보세요.','전체 공략 보기'));
}
function empty(title,msg,label,to='#all'){
  return `<div class="empty">${svg(label==='공략 둘러보기'?'mark':'find')}<h3>${title}</h3><p>${msg}</p><a href="${esc(to)}">${esc(label)}</a></div>`;
}
function guideCovers(topic,audience){
  const compact=Boolean(topic||audience);
  return `<nav class="guide-covers ${compact?'compact':'expanded'}" aria-label="공략 분류">
    ${directoryGroups.map(g=>{
      const active=audience===g.id;
      const pool=forAudience(g.id);
      const count=g.id==='pve'?pveCount([...pveModes.values()].flatMap(m=>m.groups)):pool.length;
      const keep=topic&&pool.some(guide=>hasTopic(guide,topic));
      const href=active?'#all':listRoute(keep?topic:'',g.id);
      const label=active?g.name+' 접기':g.name;
      return `<a class="cover-choice ${g.picture}" data-cover="${g.id}" href="${href}"
          aria-label="${esc(label)}" ${active?'aria-current="page"':''}>
          <span class="cover-photo"><img src="./art/${g.cover}.webp" alt="" decoding="async"></span>
          <span class="cover-copy"><strong>${esc(g.name)}<span class="cover-count">${count}개</span></strong><span>${esc(g.caption)}</span></span>
          <span class="cover-arrow">${svg('next')}</span>
        </a>`;
    }).join('')}
  </nav>`;
}
function all(topic,audience='',mode='',boss=''){
  if(audience==='pve')return guideCovers('','pve')+pvePage(mode,boss);
  const build=topic==='build';
  if(!build&&!Object.hasOwn(topics,topic))topic='';
  if(!audiences.has(audience))audience='';
  const covers=guideCovers(topic,audience);
  if(!topic&&!audience){
    const external=guides.some(g=>sourceKind(g))?
      `<nav class="guide-jumps" aria-label="바로 찾기"><a href="#topic/external">${svg('out')}외부 자료${svg('next')}</a></nav>`:'';
    return '<div class="heading sr"><h2>전체 공략</h2></div>'+covers+external;
  }
  const pool=forAudience(audience);
  const list=pool.filter(g=>hasTopic(g,topic));
  const name=build?'사도 · 육성':topics[topic]||audiences.get(audience).name;
  const filters=[['','모든 주제'],...Object.entries(topics)];
  if(build)filters.splice(4,0,['build',name]);
  const top=`<div class="list-head">${heading(name,list.length,'list')}
    <a href="#all">분류 선택${svg('next')}</a></div>`;
  const topicNav=`<nav class="jump" aria-label="주제 선택">${filters.filter(([id])=>(id||audience)&&(id===topic||pool.some(g=>hasTopic(g,id)))).map(([id,label])=>
    `<a href="${listRoute(id,audience)}" data-topic="${id}" ${id===topic?'aria-current="page"':''}>${esc(label)}</a>`
  ).join('')}</nav>`;
  const rows=topic==='external'&&list.length?
    [...new Set(list.map(sourceKind))].map((kind,i)=>group(kind,list.filter(g=>sourceKind(g)===kind).map(g=>item(g,0,!audience)).join(''),i)).join(''):
    list.length?list.map(g=>item(g,0,!audience)).join(''):
    empty('이 주제에 해당하는 글이 없어요','다른 대상을 고르거나 모든 주제를 살펴보세요.','모든 주제 보기',listRoute('',audience));
  const note=topic==='external'?'<p class="guide-hint">다른 사이트에서 운영하는 자료예요. 이용 전에 해당 사이트의 갱신일을 확인하세요.</p>':'';
  return covers+`<section class="guide-list">${top}${topicNav}${note}${rows}</section>`;
}
function bookmarkPage(){
  const settings=`<div class="history-settings">
      <div><strong>최근 본 공략 기록</strong>
        <p>이 브라우저에만 최근 3개를 저장해요. 끄면 새 기록을 남기지 않아요.</p>
      </div>
      <button type="button" data-record role="switch" aria-label="최근 본 공략 기록" aria-checked="${recording}">
        <span></span>
      </button>
      ${recent.length?'<button type="button" data-clear-recent>기록 지우기</button>':''}
    </div>`;
  const entries=saved.size?
    Array.from(saved).reverse().map(id=>item(byId.get(id),0,true,false)).join(''):
    empty('저장한 공략이 없어요','공략 목록에서 책갈피 아이콘을 눌러 보세요.','공략 둘러보기');
  return heading('책갈피',saved.size,'mark')+(mobile?.matches?entries+settings:settings+entries);
}

// The cover stays behind the stack. Tabs, text and footer turn as one sheet.
// The inert copies are purely visual. The new view stays interactive.
// Motion is on by default. Only the reader's explicit opt-out disables it.
const motionButton=$('#motion');
const motionKey='rollthechess.motion.1';
const validMotion=value=>value==='on'||value==='off';
function saveMotion(choice){
  try{
    localStorage.setItem(motionKey,choice);
  }catch{
    try{sessionStorage.setItem(motionKey,choice);}catch{}
    return false;
  }
  try{sessionStorage.removeItem(motionKey);}catch{}
  return true;
}
function readMotion(){
  try{
    const value=localStorage.getItem(motionKey);
    if(validMotion(value))return value;
  }catch{}
  // Carry over the previous tab-only ribbon setting on the first update.
  try{
    const prior=sessionStorage.getItem(motionKey);
    if(validMotion(prior)){saveMotion(prior);return prior;}
  }catch{}
  return null;
}
let motionEnabled=readMotion()!=='off';
const canMove=()=>motionEnabled && typeof content.animate==='function';
function showMotionSetting(){
  document.documentElement.dataset.motion=motionEnabled?'on':'off';
  const action=motionEnabled?'애니메이션 끄기':'애니메이션 켜기';
  motionButton.setAttribute('aria-pressed',String(motionEnabled));
  motionButton.title=action;
  motionButton.setAttribute('aria-label',action);
}
showMotionSetting();
let page = null, cancelTurn = null;
const sheetOrder = ['home','begin','all','topic','saved','official'];
function motionFor(route,topic,text,animate){
  const name=text?'search':sheetOrder.includes(route)?route:'home';
  const next={name,topic};
  const from=page;
  page=next;
  if(!from||!canMove())return null;
  if(name==='search')return from.name==='search'?'typing':'results';
  if(!animate)return from.name==='search'?'results':null;
  if(name===from.name&&(topic===from.topic||(name==='all'&&topic.startsWith('pve/')&&from.topic.startsWith('pve/'))))return null;
  if(['all','topic'].includes(from.name)&&['all','topic'].includes(name))return 'filter';
  return sheetOrder.indexOf(name)>sheetOrder.indexOf(from.name)?'forward':'backward';
}
const leaves=$('.leaves');
function paperCopy(){
  const sheet=document.createElement('div');
  const menu=tabs.cloneNode(true);
  const copy=content.cloneNode(true);
  const footer=leaves.querySelector('footer').cloneNode(true);
  sheet.className='sheet-copy';
  copy.className='paper-copy';
  copy.removeAttribute('tabindex');
  // Retain the visible lines when the navbar was pinned above a long list.
  const box=content.getBoundingClientRect();
  const past=Math.max(0,tabs.getBoundingClientRect().bottom-box.top);
  copy.style.minHeight=box.height+'px';
  copy.style.marginTop=-Math.round(past)+'px';
  sheet.append(menu,copy,footer);
  sheet.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
  return sheet;
}
// Keep visual layers disposable. Navigation, resize and the ribbon can
// interrupt a transition without waiting for any timers or changing the route.
const transitions=new Set();
const glide='cubic-bezier(.2,.78,.23,1)';
function tween(node,frames,duration,delay=0,cleanup,easing=glide){
  if(!node||!canMove()){cleanup?.();return;}
  const effect=node.animate(frames,{duration,delay,easing,fill:'backwards'});
  const finish=()=>{
    if(!transitions.delete(finish))return;
    effect.onfinish=effect.oncancel=null;
    effect.cancel();
    cleanup?.();
  };
  transitions.add(finish);
  effect.onfinish=effect.oncancel=finish;
}
function stopTurn(){
  if(cancelTurn)cancelTurn();
  for(const finish of transitions)finish();
  // Cancelling a press (e.g. on resize) must still let the new hash render.
  coverPress?.animation.cancel();
}
// The phone has a fixed bottom bar and a different cover on each route.
// Capture only the viewport instead of copying a long guide and its sticky UI.
const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
function mobileLeaf(back){
  tween(content,[
    {transformOrigin:'left 30vh',transform:'perspective(900vw) rotateY('+(back?-42:22)+'deg)',opacity:.4},
    {transformOrigin:'left 30vh',transform:'perspective(900vw) rotateY(0deg)',opacity:1}
  ],230);
}
function mobileTurn(mode,paint){
  const root=document.documentElement,target=page;
  const fallback=()=>{paint();mobileLeaf(mode==='backward');};
  if(typeof document.startViewTransition!=='function')return fallback();
  root.dataset.pageTurn=mode;
  let turn;
  try{
    // An intervening search or tap may already have rendered a newer route.
    turn=document.startViewTransition(()=>{if(page===target)paint();});
  }catch{
    delete root.dataset.pageTurn;
    return fallback();
  }
  const finish=()=>{
    if(cancelTurn!==cancel)return;
    cancelTurn=null;
    delete root.dataset.pageTurn;
  };
  const cancel=()=>{turn.skipTransition();finish();};
  cancelTurn=cancel;
  turn.ready.catch(()=>{}); // An interrupted snapshot is expected on resize.
  turn.finished.then(finish,finish);
}
function curlFrames(width,height,reverse){
  const fold=[],face=[],back=[],light=[],shadow=[];
  // Both sides share one tilted clipping frame. Counter-rotate the front
  // to keep the text still and reflect the lifted side across the crease.
  for(let i=0;i<=32;i++){
    const t=reverse?1-i/32:i/32;
    const u=t*t*(3-2*t);
    const lift=Math.sin(Math.PI*t);
    const k=Math.min(.29,.34*width/height,.4*height/width)*lift*(1.12-.46*u);
    const a=width*(1-u)-height*k*.64;
    const angle=Math.atan(k);
    const offset=width-a;
    const slide=' translate3d('+offset+'px,0,0)';
    const axis='translate3d('+a+'px,0,0) rotate('+-angle+'rad)';
    fold.push({transform:'translate3d('+-offset+'px,0,0) rotate('+-angle+'rad)'});
    face.push({transform:'rotate('+angle+'rad)'+slide});
    back.push({transform:'rotate('+-angle+'rad) scaleX(-1)'+slide});
    light.push({transform:axis+' scaleX('+(.24+.76*lift)+')'});
    shadow.push({transform:axis+' scaleX('+(.18+.82*lift)+')',opacity:Math.min(1,lift*2.6)});
  }
  return {fold,face,back,light,shadow};
}
function turnPage(outgoing,reverse){
  const box=leaves.getBoundingClientRect();
  const top=Math.max(0,tabs.getBoundingClientRect().top-box.top);
  const height=Math.min(box.height-top,Math.ceil(window.innerHeight-Math.max(0,box.top+top))+32);
  if(height<60||box.width<1)return;
  const stage=document.createElement('div');
  stage.className='paper-turn';
  stage.setAttribute('aria-hidden','true');
  stage.inert=true;
  stage.style.top=top+'px';
  if(top>1)stage.classList.add('pinned');
  stage.style.height=height+'px';
  const layer=(name,parent=stage)=>{
    const node=document.createElement('div');
    node.className=name;parent.append(node);return node;
  };
  if(reverse)layer('turn-under').append(outgoing);
  const fold=layer('turn-fold');
  const face=layer('turn-face',fold);
  face.append(reverse?paperCopy():outgoing);
  const shadow=layer('fold-shadow');
  const back=layer('turn-back',fold);
  const light=layer('fold-light',back);
  const frames=curlFrames(box.width,height,reverse);
  const options={duration:turnDuration(box.width),easing:'linear',fill:'both'};
  const effects=[];
  const finish=()=>{
    if(cancelTurn!==finish)return;
    cancelTurn=null;
    stage.remove();
    effects.forEach(effect=>effect.cancel());
  };
  cancelTurn=finish;
  leaves.append(stage);
  try {
    for(const [key,node] of Object.entries({fold,face,back,light,shadow})){
      effects.push(node.animate(frames[key],options));
    }
    effects[0].onfinish=finish;
    effects[0].oncancel=finish;
  }catch{finish();}
}
window.addEventListener('resize',stopTurn);
window.addEventListener('pagehide',stopTurn);
function applyMotion(choice){
  const next=choice!=='off';
  if(next===motionEnabled)return;
  clearTouch();
  stopTurn();
  if(!next)stopClasp();
  motionEnabled=next;
  if(next&&content.querySelector('.expanded [data-cover=pve]'))clashFilm.prepare();
  showMotionSetting();
}
motionButton.addEventListener('click',()=>{
  const choice=motionEnabled?'off':'on';
  applyMotion(choice);
  const savedHere=saveMotion(choice);
  if(canMove()){
    if(!mobile?.matches)turnPage(paperCopy(),false);
    else if(!reducedMotion?.matches)mobileLeaf(false);
  }
  notify((savedHere?'이 브라우저에서 ':'이 탭에서 ')+(motionEnabled?'애니메이션을 켰어요.':'애니메이션을 껐어요.'));
});
function pulse(el,frames,duration=275){
  if(!el||!canMove())return;
  el.animate(frames,{duration,easing:'cubic-bezier(.19,.8,.31,1)'});
}
// Pointer feedback is independent of activation. Let the browser handle links,
// touch scrolling, long presses and keyboard clicks as usual.
const touchTargets='.quick-links a,.reading summary,.cover-choice,.starter,.pin a,.jump a,.jump button,.result a,.channels a,.recent-item,.list-head a,.shelf-head a,.tab-bar a';
let held=null,coverPress=null,tapEffect=null;
function unmodified(e){
  return !e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey;
}
function releaseTouch(e){
  if(!held||(e&&held.id!==e.pointerId))return;
  held.el.classList.remove('pressed');
  held=null;
}
function clearTouch(){
  clearHover();
  releaseTouch();
  tapEffect?.remove();
  tapEffect=null;
}
// Move a single reflection with the mouse. Read the card only once per
// frame, even on high polling rate mice. A touch drag never drives parallax.
let hoverCard=null,hoverFrame=0,hoverX=0,hoverY=0;
function clearHover(){
  if(hoverFrame)cancelAnimationFrame(hoverFrame);
  hoverFrame=0;
  hoverCard?.classList.remove('tracking');
  hoverCard=null;
}
function paintHover(){
  hoverFrame=0;
  const card=hoverCard;
  if(!card||!card.isConnected||!canMove()||held||coverPress)return;
  const {x,y}=pressure(card.getBoundingClientRect(),hoverX,hoverY);
  const dx=x/50-1,dy=y/50-1;
  const depth=card.classList.contains('tools')?1.2:2.5;
  card.style.setProperty('--lean','rotateX('+(dy*depth).toFixed(2)+'deg) rotateY('+(-dx*depth).toFixed(2)+'deg)');
  card.style.setProperty('--pan',(-dx*5).toFixed(1)+'px '+(-dy*3).toFixed(1)+'px');
  card.style.setProperty('--glow',x.toFixed(1)+'% '+y.toFixed(1)+'%');
  card.classList.add('tracking');
}
content.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||e.buttons||!canMove()||held||coverPress||cancelTurn)return;
  const card=e.target.closest('.expanded .cover-choice:not(.moving)');
  if(card!==hoverCard){clearHover();hoverCard=card;}
  if(!card)return;
  hoverX=e.clientX;hoverY=e.clientY;
  if(!hoverFrame)hoverFrame=requestAnimationFrame(paintHover);
},{passive:true});
content.addEventListener('pointerout',e=>{
  if(hoverCard&&!hoverCard.contains(e.relatedTarget))clearHover();
},{passive:true});
function pressure(rect,x,y){
  const axis=(p,start,size)=>Math.max(-1,Math.min(1,(p-start)/Math.max(1,size)*2-1));
  const dx=axis(x,rect.left,rect.width),dy=axis(y,rect.top,rect.height);
  return {x:50+dx*50,y:50+dy*50,
    transform:`perspective(840px) translateY(3px) rotateX(${(-dy*3.6).toFixed(2)}deg) rotateY(${(dx*3.6).toFixed(2)}deg) scale(.956)`};
}
content.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||!unmodified(e)||!canMove())return;
  const el=e.target.closest(touchTargets);
  if(!el)return;
  clearHover();
  releaseTouch();
  const rect=el.getBoundingClientRect();
  const hit=pressure(rect,e.clientX,e.clientY);
  el.style.setProperty('--push',hit.transform);
  el.style.setProperty('--hit',hit.x+'% '+hit.y+'%');
  el.classList.add('pressed');
  held={el,rect,id:e.pointerId,x:e.clientX,y:e.clientY};
},{passive:true});
window.addEventListener('pointermove',e=>{
  if(!held||held.id!==e.pointerId)return;
  const {rect,x,y}=held;
  if(e.pointerType==='touch'?Math.hypot(e.clientX-x,e.clientY-y)>10:
    e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)releaseTouch(e);
},{passive:true});
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,releaseTouch,{passive:true});
for(const type of ['blur','pagehide','resize'])window.addEventListener(type,clearTouch);

function tapRing(el,x,y,large){
  tapEffect?.remove();
  const fx=document.createElement('span');
  fx.className=large?'tap-ring stars':'tap-ring';
  fx.setAttribute('aria-hidden','true');
  fx.style.left=x+'px';
  fx.style.top=y+'px';
  fx.style.color=getComputedStyle(el).getPropertyValue('--color').trim()||'#d75140';
  if(large)fx.innerHTML=svg('star').repeat(4);
  document.body.append(fx);
  tapEffect=fx;
  const end=()=>{fx.remove();if(tapEffect===fx)tapEffect=null;};
  const fade=fx.animate([{opacity:1},{opacity:1,offset:.46},{opacity:0}],
    {duration:large?425:265});
  fade.onfinish=fade.oncancel=end;
}
// A single, tap-driven cut-in. The original WebP frames are indexed explicitly
// so the particles, contact hold and page switch share the same clock.
const clashFilm=(()=>{
  const cues=[0,23,44,65,86,107,128,149,170,191,212,233,254,275,293,311,329,350,372,398,428,491,510,528,546,564,582,600,618,636,654,684,720,760,795];
  // Five vertical WebP strips keep the animation off the homepage.
  const sheets=[];
  let still;
  function prepare(){
    if(!canMove()||reducedMotion?.matches)return;
    still=content.querySelector('.expanded [data-cover=pve] .cover-photo img')||still;
    for(const n of [0,2,1,3,4]){
      if(sheets[n])continue;
      const image=sheets[n]=new Image();
      image.decoding='async';
      image.onerror=()=>{sheets[n]=null;};
      image.src='./art/bosses/clasp-'+n+'.webp';
      image.decode?.().catch(()=>{});
    }
  }
  // Cache fonts and portraits outside the visible document flow, only once.
  let warmed=false;
  function warm(){
    if(warmed||!canMove()||reducedMotion?.matches)return;
    warmed=true;
    const precache=()=>{
      if(bossFX||!content.querySelector('.expanded [data-cover=pve]'))return;
      const stage=document.createElement('div');
      stage.inert=true;stage.setAttribute('aria-hidden','true');
      stage.style.cssText='position:fixed;visibility:hidden;pointer-events:none;inset:0;contain:strict;z-index:-2';
      stage.innerHTML=pvePage('frontier','');
      document.body.append(stage);
      void stage.lastElementChild.offsetHeight;
      stage.remove();
    };
    if(window.requestIdleCallback)requestIdleCallback(precache,{timeout:600});
    else setTimeout(precache,180);
  }
  function at(time){
    let i=0;
    while(i+1<cues.length&&cues[i+1]<=time)i++;
    const sheet=sheets[Math.floor(i/7)];
    if(sheet?.naturalWidth)return {image:sheet,row:i%7};
    return still?.naturalWidth?{image:still,row:0}:null;
  }
  return {prepare,at,warm,started:()=>!!sheets[0]?.naturalWidth};
})();
const impactAt=428,cutEnd=900;
const limit01=x=>Math.min(1,Math.max(0,x));
const easeOut=x=>1-Math.pow(1-limit01(x),3);
const easeS=x=>{x=limit01(x);return x*x*(3-2*x)};
function drawClasp(canvas,t,origin){
  const W=canvas._w,H=canvas._h,ctx=canvas.getContext('2d');
  const age=t-impactAt;
  const x=W*.5,y=H*.495;
  const span=Math.min(W*1.28,H*1.94,1440);
  const u=span/1024;
  const diag=Math.hypot(W,H);
  const open=easeOut(t/178),close=easeS((t-646)/237),stay=1-close;
  const crown=age<0?0:Math.exp(-age/160);
  const shock=age<0?0:Math.exp(-age/92);
  const rise=limit01(t/105);
  const cx=x,cy=y+(origin-y)*(1-open)-span*.049*open;
  const half=span*.19*open*stay;
  const kick=shock*Math.sin(age*.13)*u*10;
  const arc=(a,b,v=0)=>Math.sin(a*49.595+b*15.4+v)*.5+.5;
  const tilt=-.078;
  const top=X=>cy+tilt*(X-cx)-half,bot=X=>top(X)+2*half;
  const poly=(color,...points)=>{
    ctx.beginPath();ctx.moveTo(points[0],points[1]);
    for(let k=2;k<points.length;k+=2)ctx.lineTo(points[k],points[k+1]);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  };
  function halo(X,Y,R,...col){
    const g=ctx.createRadialGradient(X,Y,0,X,Y,R);
    col.forEach((c,i)=>g.addColorStop(i/(col.length-1),c));
    ctx.fillStyle=g;ctx.fillRect(X-R,Y-R,R*2,R*2);
  }
  function star(X,Y,L,ratio,c){
    const d=L*.12;
    poly(c,X,Y-L,X+d,Y-d,X+L*ratio,Y,X+d,Y+d,X,Y+L,X-d,Y+d,X-L*ratio,Y,X-d,Y-d);
  }
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  ctx.clearRect(0,0,W,H);
  if(t<=0||t>=cutEnd)return;
  ctx.save();
  ctx.globalAlpha=rise*stay;
  ctx.fillStyle='#0c061be6';ctx.fillRect(0,0,W,H);
  halo(x,y,Math.min(diag,1.2*span),'#4d1b64cc','#30174886','#150e2600');
  // Split the two colour fields along the angle of the contact.
  const field=ctx.createLinearGradient(x-span*.5,y-span*.12,x+span*.5,y+span*.12);
  for(const [p,v] of [[0,'#55122d'],[.2,'#b2364c'],[.36,'#e86a50'],[.48,'#75203e'],[.52,'#341139'],[.76,'#572494'],[1,'#210d49']])field.addColorStop(p,v);
  ctx.save();
  poly(field,0,top(0),W,top(W),W,bot(W),0,bot(0));ctx.clip();
  halo(x,y,span*.38,'#fff4ab','#ff659bc2','#dc408739','#531a7900');
  // Narrow perspective streaks behind the transparent artwork.
  ctx.save();ctx.translate(x,y);
  for(let n=0;n<87;n++){
    const a=6.283*n/87+.04*Math.sin(n*12);
    const r=span*(.065+.22*((arc(n,12)+1-t*.003%1)%1));
    const s=span*(.001+.0045*arc(n,6));
    ctx.save();ctx.rotate(a);
    poly(n%4?'#ffe2fc38':'#fffdb881',r,0,r+span*.43,-s,r+diag,s*1.5);
    ctx.restore();
  }
  ctx.restore();
  if(age>=0)halo(x,y,span*(.19+.26*easeOut(age/350)),'#fffde7','#ffec9cae','#fd91f275','#ff78ae00');
  const img=clashFilm.at(t);
  const sc=u*(.98+.02*easeOut(t/360)+.026*crown);
  const dx=kick,dy=Math.cos(age*.14)*shock*u*6;
  const hitX=age<0?538:538+25*(1-easeOut(age/144));
  const hitY=age<0?303:303+14*(1-easeOut(age/144));
  if(img){
    const left=x+dx-hitX*sc,upper=y+dy-hitY*sc+(origin-y)*(1-open);
    const sw=img.image.naturalWidth,sh=sw/2;
    ctx.drawImage(img.image,0,img.row*sh,sw,sh,left,upper,1024*sc,512*sc);
    // Fade the cut-out into the stage on very wide displays.
    if(left>-span*.045||left+1024*sc<W+span*.045){
      for(const [pos,sign] of [[left,1],[left+1024*sc,-1]]){
        const g=ctx.createLinearGradient(pos,0,pos+sign*span*.13,0);
        g.addColorStop(0,sign>0?'#55122d':'#210d49');g.addColorStop(1,'#31143800');
        ctx.fillStyle=g;ctx.fillRect(sign>0?0:pos-span*.13,0,sign>0?pos+span*.13:W-pos+span*.13,H);
      }
    }
  }
  // Foreground shards moving in the direction of the punches.
  for(let i=0;i<29;i++){
    const sign=i%2?-1:1;
    const D=(.5+.45*arc(i,9)-((t*.0029+arc(i,45))%1)*.62)*span;
    const X=x+sign*D,Y=y+(.07+.16*arc(i,24))*span*(i%4<2?1:-1);
    const L=(.035+arc(i,22)*.21)*sign*span,thick=span*(.0008+arc(i,38)*.0034);
    if(D<span*.15)continue;
    poly(i%3===1?'#fff9f6b5':sign>0?'#ec86ffc2':'#ffdb71c9',X,Y,X+L,Y+L*tilt-thick,X+L*1.32,Y+L*1.32*tilt);
  }
  ctx.restore();
  // The hand-drawn strip has a double edge and broken rails.
  const rail=ctx.createLinearGradient(0,0,W,0);
  for(const [p,c] of [[0,'#ff8f5a'],[.32,'#fff8ae'],[.54,'#fffdf5'],[.78,'#ffc3ff'],[1,'#aa71ff']])rail.addColorStop(p,c);
  for(const s of [-1,1]){
    const edge=s<0?top:bot,th=Math.max(1.4,u*3);
    poly(rail,0,edge(0),W,edge(W),W,edge(W)+s*th,0,edge(0)+s*th);
    for(let i=0;i<9;i++){
      const sign=i%2?1:-1;
      const X=(i*.371+sign*t*.0014+3)%1*W,L=sign*W*(.035+.34*arc(i,2));
      const Y=edge(X)+s*(6+arc(i,39)*32)*u;
      poly(i%3?'#fbd0ef7a':rail,X,Y,X+L,Y+L*tilt,X+L*.29,Y+L*.29*tilt+s*(1+arc(i,8)*4)*u);
    }
  }
  ctx.restore();
  // First spark, expanding rings, then delayed gold and violet splinters.
  if(age<0)return;
  ctx.save();ctx.translate(x+dx,y+dy);ctx.scale(u,u);
  ctx.globalAlpha=stay;
  if(age<260){
    ctx.globalAlpha=(1-easeS((age-60)/200))*.93;
    halo(0,0,165+shock*78,'#fffdeb','#fff6b182','#ffaecb31','#ff82fc00');
    ctx.globalAlpha=stay;
  }
  for(let k=0;k<3;k++){
    const p=(age-k*52)/270;
    if(p<0||p>1)continue;
    const R=32+easeOut(p)*(314-k*30);
    ctx.save();ctx.rotate([-.36,.28,.14][k]);ctx.scale([.46,.85,1][k],1);
    ctx.globalAlpha=(1-p)*.96;
    ctx.strokeStyle=['#fffbcd','#ffe2fa','#e1acff'][k];ctx.lineWidth=2+(1-p)*6;
    ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  for(let j=0;j<53;j++){
    const p=(age-(j%3)*51-arc(j,9)*17)/(202+arc(j,1)*165);
    if(p<0||p>1)continue;
    const a=j*2.39996+.23*Math.cos(j);
    const X=(18+easeOut(p)*(.22+.75*arc(j,5))*Math.min(1080,diag*.54/u));
    const L=(20+arc(j,3)*124)*(1-p),B=(2+arc(j,12)*7)*(1-p);
    ctx.save();ctx.rotate(a);ctx.globalAlpha=stay*(1-p**2);
    const c=j%3===1?'#fffbef':Math.cos(a)<0?'#ffcc54':'#ef98ff';
    if(j%4===1)star(X,0,B*3.9,.64,c);
    else poly(c,X-L,0,X,-B,X+B*2,0,X-B,B*.5);
    ctx.restore();
  }
  // Three brief accents follow the hit, radiating away from both faces.
  for(let n=0;n<6;n++){
    const p=(age-20-Math.floor(n/2)*57)/152;
    if(p<=0||p>=1)continue;
    ctx.save();ctx.rotate([1.30,4.47,2.2,5.48,.38,3.39][n]);
    ctx.scale(.50+.64*easeOut(p*1.65),1);
    const size=n<2?1:n<4?.83:.68;
    ctx.scale(size,size);
    ctx.globalAlpha=stay*(1-easeS((p-.25)/.75));
    for(let k=0;k<2;k++){
      const w=k?2.3:6;
      poly(k?'#fffdee':(n%2?'#ffb12b':'#eb7bff'),28,0,131,-18-w,109,5-w,208,-9-w,185,12-w,348,-11,174,12+w,191,-9+w,91,5+w,109,-17+w);
    }
    ctx.restore();
  }
  if(age<244){
    ctx.globalAlpha=1-easeS((age-50)/194);
    const r=52+64*shock;
    ctx.rotate(-.19);star(0,0,r*1.8,.37,'#ffe47499');star(0,0,r,1.52,'#fffde4');
    ctx.rotate(.84);star(0,0,r*.67,1.17,'white');
    poly('#fff8dcd9',-400,0,-22,-4,409,0,23,4);
  }
  ctx.restore();
}

let bossFX=null,bossReturn=null;
function revealBoss(run){
  if(run.shown||location.hash!=='#all/pve')return;
  run.shown=true;query.value='';
  if(mobile?.matches)setMobileSearch(false);
  render(false,true);
}
function stopClasp(){
  const run=bossFX;
  if(!run)return;
  bossFX=null;
  cancelAnimationFrame(run.raf);clearTimeout(run.limit);
  run.canvas.remove();revealBoss(run);
}
function playClasp(origin){
  clashFilm.prepare();
  const canvas=document.createElement('canvas');
  const w=innerWidth,h=innerHeight,d=Math.min(2,devicePixelRatio||1,Math.sqrt(1420000/(w*h)),1320/w);
  canvas._w=w;canvas._h=h;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  if(!canvas.getContext('2d'))return;
  canvas.className='boss-hit';canvas.setAttribute('aria-hidden','true');
  const run=bossFX={canvas,origin,shown:false,raf:0,start:null,requested:performance.now()};
  document.body.append(canvas);
  const tick=now=>{
    if(run!==bossFX)return;
    if(location.hash!=='#all/pve')return; // The new route owns cleanup.
    if(document.hidden||!canMove()||reducedMotion?.matches){stopClasp();return;}
    if(run.start===null){
      if(!clashFilm.started()&&now-run.requested<130){run.raf=requestAnimationFrame(tick);return;}
      run.start=now;
    }
    let t=now-run.start;
    // Drop the backing resolution once on software renderers, never the contact cue.
    if(!run.adapted && t>40 && t<360 && t-run.last>45 && canvas.width*canvas.height>560000){
      const scale=Math.sqrt(490000/(w*h));
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
      run.adapted=true;
    }
    if(t>=impactAt&&!run.shown){run.start+=t-impactAt;t=impactAt;}
    if(run.last===impactAt&&t>impactAt+44){run.start+=t-impactAt-44;t=impactAt+44;}
    run.last=t;
    try{
      if(t>=cutEnd){stopClasp();return;}
      if(t>=impactAt&&!run.shown)revealBoss(run);
      drawClasp(canvas,t,origin);
      run.raf=requestAnimationFrame(tick);
    }catch{stopClasp();}
  };
  run.raf=requestAnimationFrame(tick);
  run.limit=setTimeout(()=>{if(bossFX===run)stopClasp()},1750);
}
function interceptBossTap(e){
  if(bossFX){
    if(e.target===bossFX.canvas||e.target.closest('.expanded [data-cover="pve"]')){
      e.preventDefault();if(bossFX.shown)stopClasp();return true;
    }
    stopClasp();
  }
  const a=e.target.closest('.expanded a[data-cover="pve"]');
  if(!a||a.hash!=='#all/pve'||!unmodified(e)||e.button>0||a.target==='_blank')return false;
  const r=a.querySelector('.cover-photo').getBoundingClientRect();
  e.preventDefault();clearTouch();clearHover();stopTurn();coverPress=null;
  bossReturn={from:location.hash,y:scrollY,keyboard:e.detail===0,instant:true};
  location.hash=a.hash;
  if(canMove()&&!reducedMotion?.matches&&!document.hidden){
    try{playClasp(r.top+r.height*.55);}catch{stopClasp();}
  }
  return true;
}
function onBossHash(){
  const hash=location.hash;
  const interrupted=Boolean(bossFX&&hash!=='#all/pve');
  if(interrupted)stopClasp();
  if(!bossReturn)return false;
  if(bossReturn.instant&&hash==='#all/pve'){
    bossReturn.instant=false;
    if(!bossFX){query.value='';render(false,true);}
    return true;
  }
  if(hash===bossReturn.from||hash==='#all'||hash===''){
    const {y,keyboard}=bossReturn;bossReturn=null;
    query.value='';render(false,true);
    window.scrollTo({top:y,behavior:'instant'});
    if(keyboard)content.querySelector('.expanded a[data-cover=pve]')?.focus({preventScroll:true});
    return true;
  }
  if(!hash.startsWith('#all/pve'))bossReturn=null;
  // Do not start a native page snapshot while tearing down an interrupted cut-in.
  if(interrupted){query.value='';render(false,true);return true;}
  return false;
}
window.addEventListener('pagehide',stopClasp);
window.addEventListener('resize',()=>{if(bossFX&&Math.abs(bossFX.canvas._w-innerWidth)>12)stopClasp()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopClasp()});
document.addEventListener('keydown',e=>{if(bossFX&&['Escape','Tab','Enter',' '].includes(e.key)){if(e.key!=='Tab')e.preventDefault();stopClasp();}});
reducedMotion?.addEventListener?.('change',()=>{if(reducedMotion.matches)stopClasp();else if(content.querySelector('.expanded [data-cover=pve]'))clashFilm.prepare()});

function respondToClick(e){
  if(!canMove()||!unmodified(e)||e.button>0)return;
  const el=e.target.closest(touchTargets);
  if(!el)return;
  const large=el.matches('.expanded .cover-choice');
  const rect=el.getBoundingClientRect();
  const x=e.detail?e.clientX:rect.left+rect.width*(large ? .87 : .5);
  const y=e.detail?e.clientY:rect.top+rect.height*(large ? .82 : .5);
  tapRing(el,x,y,large);
  if(!large){
    if(el.matches('.starter,.pin a,.result a,.channels a,.recent-item'))
      pulse(el,[{scale:'.975'},{scale:'1.012',offset:.58},{scale:'1'}],240);
    return;
  }
  if(el.hash===location.hash)return;
  const hit=pressure(rect,x,y);
  const pressTime=mobile?.matches?55:92;
  const animation=el.animate([
    {transform:getComputedStyle(el).transform,easing:'ease-out'},
    {transform:hit.transform,offset:.38,easing:'cubic-bezier(.22,.65,.36,1)'},
    {transform:'none'}
  ],{duration:pressTime,fill:'forwards'});
  pulse(el.querySelector('.cover-arrow'),[
    {transform:'scale(.78)'},{transform:'translateX(4px) scale(1.15)',offset:.7},{transform:'translateX(2px)'}
  ],pressTime);
  coverPress?.animation.cancel();
  coverPress={hash:el.hash,animation};
}
// Measure before scroll correction. The note's title and picture need their
// own bounds because a desktop tab and a phone tab use different layouts.
function noteLayout(tile){
  const rect=tile.getBoundingClientRect();
  const local=el=>{
    const b=el.getBoundingClientRect();
    return {x:b.left-rect.left,y:b.top-rect.top,w:b.width,h:b.height};
  };
  const title=tile.querySelector('strong');
  return {tile,rect,title:local(title),size:parseFloat(getComputedStyle(title).fontSize),
    photo:local(tile.querySelector('.cover-photo')),arrow:local(tile.querySelector('.cover-arrow'))};
}
function directoryState(){
  const shelf=content.querySelector('.guide-covers');
  if(!shelf)return null;
  const list=content.querySelector('.guide-list');
  const photos=new Map();
  const notes=new Map();
  const boundary=mobile?.matches?0:tabs.getBoundingClientRect().bottom;
  for(const tile of shelf.querySelectorAll('[data-cover]')){
    const box=tile.querySelector('.cover-photo').getBoundingClientRect();
    if(box.width&&box.bottom>boundary&&box.top<window.innerHeight)photos.set(tile.dataset.cover,box);
    if(!list&&box.width)notes.set(tile.dataset.cover,noteLayout(tile));
  }
  return {photos,notes,list,box:list?.getBoundingClientRect(),boundary,
    audience:shelf.querySelector('[aria-current]')?.dataset.cover,
    topic:list?.querySelector('.jump [aria-current]')?.dataset.topic};
}
function direction(before,after,order){
  return Math.sign(order.indexOf(after)-order.indexOf(before));
}
// The top edge stays fixed to the tape during the first part of the lift.
// After release the paper swings towards the reader, then accelerates into
// the exact box occupied by the selected tab. All coordinates are CSS px.
const peelDuration=()=>mobile?.matches?320:540;
function peelPath(from,to,paper){
  const sign=from.left+from.width/2<paper.left+paper.width/2?1:-1;
  const space=Math.max(0,(paper.width-from.width)/2);
  const bend=Math.min(1,space/60);
  const apexX=from.left+(paper.left+space-from.left)*.44;
  const apexY=from.top+(to.top-from.top)*.24-Math.min(32,from.height*.14);
  const pose=(x,y,pitch,yaw,roll,scale,offset,easing)=>({
    offset,easing,transform:'translate3d('+(x-paper.left)+'px,'+(y-paper.top)+'px,0) '+
      'perspective(980px) rotateX('+pitch+'deg) rotateY('+yaw+'deg) rotateZ('+roll+'deg) scale('+scale+')'
  });
  return [
    pose(from.left,from.top,0,0,0,1,0,'cubic-bezier(.3,0,.6,1)'),
    pose(from.left,from.top,23,-2,sign*1.4,1,.32,'ease-in'),
    pose(from.left,from.top-7,29,-5,sign*2.6,1.01,.4,'cubic-bezier(.18,.78,.32,1)'),
    pose(apexX,apexY,8,sign*5,-sign*5,1+.105*bend,.61,'cubic-bezier(.48,.02,.77,.53)'),
    pose(to.left,to.top,0,0,0,1,1,'linear')
  ];
}
function peelNote(origin,active){
  const peelTime=peelDuration(),speed=peelTime/540;
  const chosen=active.dataset.cover;
  const source=origin.notes.get(chosen),target=noteLayout(active);
  const paper=leaves.getBoundingClientRect();
  const from=source.rect,to=target.rect;
  const layer=document.createElement('div');
  layer.className='peel-scene expanded';
  layer.style.setProperty('--impact',peelTime+'ms');
  layer.inert=true;
  layer.setAttribute('aria-hidden','true');
  const part=(parent,classes)=>{
    const node=document.createElement('div');
    node.className=classes;
    parent.append(node);
    return node;
  };
  const size=r=>({width:r.width+'px',height:r.height+'px'});
  const at=r=>({...size(r),left:r.left-paper.left+'px',top:r.top-paper.top+'px'});
  for(const [id,note] of origin.notes){
    if(id===chosen)continue;
    const copy=part(layer,'peel-rest '+note.tile.className);
    copy.innerHTML=note.tile.innerHTML;
    Object.assign(copy.style,at(note.rect));
    tween(copy,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(9px) scale(.93)'}],
      200*speed,65*speed,()=>copy.remove(),'ease-in');
  }
  const bed=part(layer,'peel-bed '+source.tile.className);
  Object.assign(bed.style,at(from));
  const flight=part(layer,'peel-flight');
  const face=part(flight,'peel-face '+source.tile.className);
  face.innerHTML=source.tile.innerHTML;
  const shade=part(face,'peel-shade');
  const corner=part(face,'peel-corner');
  const photo=face.querySelector('.cover-photo'),label=face.querySelector('.cover-copy');
  const arrow=face.querySelector('.cover-arrow');
  const offset=p=>'translate('+p.x+'px,'+p.y+'px)';
  const imageBox=p=>({width:p.w+'px',height:p.h+'px',transform:offset(p)});
  Object.assign(flight.style,size(from));
  Object.assign(photo.style,imageBox(source.photo));
  Object.assign(label.style,{width:source.title.w+'px',transform:offset(source.title)});
  Object.assign(arrow.style,{left:source.arrow.x+'px',top:source.arrow.y+'px'});
  leaves.append(layer);
  // A clipped diagonal and its matching paper underside roll up together.
  const fold=Math.min(83,from.height*.38,from.width*.24);
  const crease=d=>'polygon(0 0,100% 0,100% calc(100% - '+d+'px),calc(100% - '+d+'px) 100%,0 100%)';
  Object.assign(corner.style,{width:fold+'px',height:fold+'px'});
  const curl=[{k:0,offset:0},{k:.38,offset:.17},{k:1,offset:.36},{k:0,offset:.65},{k:0,offset:1}];
  tween(corner,curl.map(({k,offset})=>({offset,transform:'scale('+k+')'})),peelTime,0,null,'linear');
  tween(face,curl.map(({k,offset})=>({offset,clipPath:crease(fold*k)})),peelTime,0,null,'linear');
  tween(shade,[{opacity:0},{opacity:1,offset:.33},{opacity:0,offset:.68},{opacity:0}],peelTime,0,null,'linear');
  tween(bed,[{opacity:1},{opacity:0}],155*speed,210*speed,()=>bed.remove());
  // Resize after the tape releases. Reframe the art with object-fit rather
  // than stretching the image or flattening the type into a bitmap.
  const fly=(node,start,end)=>tween(node,[start,end],peelTime*.39,peelTime*.61,null,'cubic-bezier(.48,.02,.77,.53)');
  fly(flight,size(from),size(to));
  fly(photo,imageBox(source.photo),imageBox(target.photo));
  fly(label,{transform:offset(source.title)+' scale(1)'},
    {transform:offset(target.title)+' scale('+target.size/source.size+')'});
  for(const el of face.querySelectorAll('.cover-copy>span,.cover-count,.cover-arrow')){
    tween(el,[{opacity:1},{opacity:0}],140*speed,200*speed,()=>el.hidden=true);
  }
  tween(flight,peelPath(from,to,paper),peelTime,0,()=>layer.remove(),'linear');
  for(const other of content.querySelectorAll('.compact .cover-choice:not([aria-current])')){
    tween(other,[{opacity:0,transform:'translateY(14px) scale(.93)'},{opacity:1,transform:'none'}],245*speed,315*speed);
  }
  active.style.setProperty('--impact',peelTime+'ms');
  active.classList.add('landing');
  tween(active,[
    {opacity:0,transform:'scale(1.02)'},{opacity:1,transform:'scale(1)',offset:.11},
    {opacity:1,transform:'translateY(2px) scale(1.044,.93)',offset:.27},
    {opacity:1,transform:'translateY(-1px) scale(.99,1.025)',offset:.56},
    {opacity:1,transform:'none'}
  ],235*speed,peelTime-25*speed,()=>{
    active.classList.remove('landing');
    active.style.removeProperty('--impact');
  },'ease-out');
}
function foldCovers(origin,opening,selected){
  const tiles=Array.from(content.querySelectorAll('.cover-choice'));
  for(const tile of tiles)tile.classList.add('moving');
  const targets=tiles.map(tile=>tile.querySelector('.cover-photo').getBoundingClientRect());
  tiles.forEach((tile,i)=>{
    const photo=tile.querySelector('img'),to=targets[i];
    const from=origin.photos.get(tile.dataset.cover);
    const primary=tile.dataset.cover===selected;
    const delay=primary?0:24+i*18;
    const duration=opening?360:405;
    const done=()=>tile.classList.remove('moving');
    if(!from||!to.width){
      tween(tile,[{opacity:0,transform:'translateY(16px) scale(.96)'},{opacity:1,transform:'none'}],270,delay,done);
      return;
    }
    // Animate the crop box so even a wide strip folding to a square keeps
    // the actual aspect ratio of its artwork throughout the flight.
    const frame=r=>({width:r.width+'px',height:r.height+'px',
      transform:'translate3d('+(r.left-to.left)+'px,'+(r.top-to.top)+'px,0)'});
    tween(photo,[{...frame(from),boxShadow:'0 5px 16px #38261030,0 0 0 5px #fff'},
      {...frame(to),boxShadow:'0 0 0 transparent,0 0 0 0 #fff'}],
      duration,delay,done,'cubic-bezier(.25,.72,.19,1)');
    tween(tile.querySelector('.cover-copy'),[
      {opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],215,delay+125);
    if(!opening)tween(tile.querySelector('.cover-arrow'),[
      {opacity:0,scale:'.55'},{opacity:1,scale:'1.12',offset:.64},{opacity:1,scale:'1'}],215,delay+185);
  });
}
// Move only the previous, visible list into a clipped, noninteractive layer.
// Use its pre-scroll coordinates so switching from deep in a list is stable.
function leaveList(origin,dir){
  const {list,box,boundary}=origin;
  if(!list||box.bottom<=boundary||box.top>=window.innerHeight)return;
  const paper=leaves.getBoundingClientRect();
  const y=Math.max(boundary,box.top,paper.top);
  const end=Math.min(box.bottom,paper.bottom,window.innerHeight);
  if(end<=y)return;
  const layer=document.createElement('div');
  layer.className='leaving-list';
  layer.inert=true;
  layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{top:y-paper.top+'px',height:end-y+'px',
    left:box.left-paper.left+'px',width:box.width+'px'});
  list.style.marginTop=box.top-y+'px';
  layer.append(list);
  leaves.append(layer);
  const shift=dir?'translateX('+(-dir*42)+'px)':'translateY(30px)';
  tween(list,[{opacity:1,transform:'none'},{opacity:0,transform:shift}],160,0,()=>layer.remove(),'ease-out');
}
function revealRows(selector,delay,dir=0){
  const nodes=Array.from(content.querySelectorAll(selector)).slice(0,8);
  const start=dir?'translateX('+(dir*32)+'px)':'translateY(19px)';
  for(const [i,node] of nodes.entries()){
    tween(node,[{opacity:0,transform:start},{opacity:1,transform:'none'}],255,delay+i*26);
  }
}
function changeDirectory(origin){
  const shelf=content.querySelector('.guide-covers');
  const list=content.querySelector('.guide-list');
  const active=shelf.querySelector('[aria-current]');
  const id=active?.dataset.cover;
  if(!origin||Boolean(list)!==Boolean(origin.list)){
    const opening=Boolean(list);
    if(origin){
      if(!opening)leaveList(origin,0);
      if(opening&&active&&origin.notes.has(id))peelNote(origin,active);
      else foldCovers(origin,opening,id||origin.audience);
    }else revealRows('.cover-choice',0);
    if(opening){
      const lead=origin?.notes.has(id)?peelDuration()-190:105;
      tween(list,[{opacity:0,transform:'translateY(25px)'},{opacity:1,transform:'none'}],275,lead);
      revealRows('.result,.empty',lead+52);
    }
    return;
  }
  if(!list)return;
  const topic=list.querySelector('.jump [aria-current]')?.dataset.topic;
  const side=direction(origin.audience,id,[...audiences.keys()]);
  const dir=side||direction(origin.topic,topic,[...Object.keys(topics),'build'])||1;
  leaveList(origin,dir);
  if(side&&active)tween(active,[
    {transform:'translateY(4px) scale(.94)'},{transform:'translateY(-3px) scale(1.02)',offset:.62},
    {transform:'none'}],315);
  tween(list,[{opacity:0,transform:'translateX('+(dir*24)+'px)'},{opacity:1,transform:'none'}],240,80);
  revealRows('.result,.empty',105,dir);
}
const turnDuration=width=>width<650?485:550;
function landPage(back){
  // The new sheet is revealed from the outer edge on the way forward.
  // On the way back its inert face stays visible until the fold has landed.
  const parts=Array.from(content.querySelectorAll(
    '.expanded .cover-choice,.pin,.starter,.history-settings,.empty,.channels a,.result'
  )).slice(0,7);
  if(!back)parts.reverse();
  const turn=turnDuration(leaves.getBoundingClientRect().width);
  for(const [i,part] of parts.entries()){
    if(back){
      tween(part,[{translate:'0 0'},{translate:'0 -4px',offset:.34},{translate:'0 0'}],245,turn+i*20);
    }else{
      tween(part,[{opacity:.12,translate:'0 24px',scale:'.97'},{opacity:1,translate:'0 0',scale:'1'}],
        355,Math.round(turn*.35)+i*35);
    }
  }
}
function animateView(mode,outgoing,active,origin){
  if(mode==='forward'||mode==='backward'){
    const back=mode==='backward';
    turnPage(outgoing,back);
    landPage(back);
    tween(active.querySelector('.icon'),[
      {transform:'translateY(1px) scale(.82)'},
      {transform:'translateY(-4px) rotate(-10deg) scale(1.2)',offset:.45},
      {transform:'none'}],340,back?450:245);
  }else if(mode==='filter'){
    changeDirectory(origin);
  }else if(mode==='results'){
    revealRows('.result,.channels,.empty,.pin,.simple,.cover-choice',0);
  }else if(mode==='typing'){
    pulse(content.querySelector('.heading>span'),[{transform:'translateY(3px)',opacity:.55},{transform:'none',opacity:1}],145);
  }
}
function bookmarkFlight(source){
  if(!canMove())return;
  const target=$('#tabs a[href="#saved"] .icon');
  const from=source.getBoundingClientRect(),to=target.getBoundingClientRect();
  if(to.top<0||to.bottom>window.innerHeight)return;
  const dx=to.left+to.width/2-from.left-from.width/2;
  const dy=to.top+to.height/2-from.top-from.height/2;
  const token=document.createElement('span');
  token.className='flying-mark';
  token.setAttribute('aria-hidden','true');
  token.style.left=(from.left+from.width/2-11)+'px';
  token.style.top=(from.top+from.height/2-11)+'px';
  token.innerHTML=svg('mark');
  document.body.append(token);
  const flight=token.animate([
    {transform:'translate(0,0) scale(.7)',opacity:0},
    {transform:'translate(-8px,-11px) rotate(-13deg) scale(1.24)',opacity:1,offset:.18},
    {transform:'translate('+(dx*.63-26)+'px,'+(dy*.68-19)+'px) rotate(14deg)',opacity:1,offset:.65},
    {transform:'translate('+dx+'px,'+dy+'px) scale(.55)',opacity:0}
  ],{duration:440,easing:'ease-in-out'});
  flight.oncancel=()=>token.remove();
  flight.onfinish=()=>{
    token.remove();
    pulse(target,[{transform:'scale(1.28) rotate(9deg)',color:'#d75140'},{transform:'none'}]);
  };
}
function savedPositions(){
  if(!canMove())return null;
  return new Map(Array.from(content.querySelectorAll('.save'),b=>[b.dataset.id,b.getBoundingClientRect().top]));
}
function closeGap(previous){
  if(!previous)return;
  const controls=Array.from(content.querySelectorAll('.save'));
  if(!controls.length)pulse(content.querySelector('.empty'),[{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}]);
  const shift=controls.map(b=>[b.closest('.result'),previous.get(b.dataset.id)-b.getBoundingClientRect().top]);
  for(const [row,delta] of shift)if(delta&&Math.abs(delta)<180){
    pulse(row,[{transform:'translateY('+delta+'px)'},{transform:'none'}],220);
  }
}

// Measure before replacing the list. A shorter list can otherwise force the
// browser to scroll up before we know where the reader's tabs were.
function anchorSheet(){
  const box=leaves.getBoundingClientRect();
  const menuY=Math.max(0,box.top);
  const target=Math.max(0,window.scrollY+box.top-menuY);
  if(target>0){
    const below=document.body.getBoundingClientRect().bottom-box.bottom;
    leaves.style.setProperty('--sheet-inset',Math.floor(menuY+below)+'px');
  }else{
    leaves.style.removeProperty('--sheet-inset');
  }
  return target;
}
// The compact cover shares the desktop search field and phone reader.
const searchToggle=$('#mobile-search');
function setMobileSearch(open){
  searchToggle.setAttribute('aria-expanded',String(open));
  searchToggle.setAttribute('aria-label',open?'검색 닫기':'검색 열기');
  searchToggle.innerHTML=svg(open?'cross':'find');
  if(open)query.focus({preventScroll:true});
}
function closeMobileSearch(){
  setMobileSearch(false);
  query.value='';
  render(false,true);
  searchToggle.focus({preventScroll:true});
}
searchToggle.addEventListener('click',()=>{
  if(searchToggle.getAttribute('aria-expanded')==='true')closeMobileSearch();
  else setMobileSearch(true);
});
mobile?.addEventListener('change',()=>{
  setMobileSearch(mobile.matches&&!!query.value);
  render(false);
});
function followStudy(){
  const jump=content.querySelector('.study-jump');
  if(!jump)return;
  const line=jump.getBoundingClientRect().bottom+8;
  const buttons=Array.from(jump.children);
  const current=buttons.filter(b=>document.getElementById(b.dataset.jump).getBoundingClientRect().top<=line).pop()||buttons[0];
  if(!current.hasAttribute('aria-current')){
    jump.querySelector('[aria-current]')?.removeAttribute('aria-current');
    current.setAttribute('aria-current','location');
  }
}
const backTop=$('#back-top');
function updateBackTop(){
  const show=mobile?.matches&&window.scrollY>=Math.min(520,window.innerHeight*.7)&&
    ['begin','all','topic','search','saved'].includes(page?.name)&&!!content.querySelector('.result');
  const hide=!show;
  if(backTop.hidden!==hide)backTop.hidden=hide;
}
backTop.addEventListener('click',()=>{
  content.focus({preventScroll:true});
  const smooth=canMove()&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({top:0,behavior:smooth?'smooth':'instant'});
});
function onScroll(){followStudy();updateBackTop();}
window.addEventListener('scroll',onScroll,{passive:true});
mobile && window.addEventListener('resize',onScroll);

// Reserve the image's final size. On a failed request keep the notebook
// illustration in place, even when the browser supplies a broken-image glyph.
const paperImages='.cover-photo img, .guide-art, .starter-art img';
content.addEventListener('error',e=>{
  const img=e.target;
  if(img.matches?.(paperImages)&&!img.hasAttribute('data-fallback')){
    img.setAttribute('data-fallback','');
    img.src='./book.svg';
  }
},true);
function render(animate=true,resetScroll=false){
  // Keep previously shared links pointing to the original study section.
  const oldCards=location.hash==='#topic/cards'||location.hash.startsWith('#topic/cards/');
  if(oldCards)history.replaceState(history.state,'','#begin');
  const [route,topic='',audience='',boss='']=location.hash.slice(1).split('/');
  clearHover();
  releaseTouch();
  stopTurn();
  coverPress=null;
  const text=query.value.trim();
  const initial=page===null;
  const mode=motionFor(route,topic+'/'+audience,text,animate&&!(mobile?.matches&&reducedMotion?.matches));
  const view={route,topic,audience,boss,text,initial,oldCards,resetScroll};
  if(mobile?.matches&&(mode==='forward'||mode==='backward')){
    return mobileTurn(mode,()=>drawView(view,null));
  }
  drawView(view,mode);
}
function drawView({route,topic,audience,boss,text,initial,oldCards,resetScroll},mode){
  document.documentElement.dataset.view=page.name;
  if(mobile?.matches&&page.name==='begin')$('#mobile-title small').textContent=studyIds.length+'개';
  const origin=mode==='filter'?directoryState():null;
  const activeCover=resetScroll?content.querySelector('.cover-choice:focus-visible')?.dataset.cover:null;
  const outgoing=(mode==='forward'||mode==='backward')?paperCopy():null;
  const targetY=resetScroll?(mobile?.matches?0:anchorSheet()):null;
  const idx=text||route==='topic'||route==='all'||(mobile?.matches&&route==='begin')?1:route==='saved'?2:route==='official'?3:0;
  const nav=Array.from(tabs.querySelectorAll('a'));
  nav.forEach((a,i)=>i===idx?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  tabs.style.setProperty('--active',idx);
  $('#reset').hidden=!query.value;
  $('#search kbd').hidden=!!query.value;
  updateCount();
  let body;
  if(text)body=results(text);
  else if(route==='begin')body=beginner();
  else if(route==='topic')body=all(topic,audience);
  else if(route==='all')body=all('',topic,audience,boss);
  else if(route==='saved')body=bookmarkPage();
  else if(route==='official')body=heading('공식 사이트',official.length,'globe')+channelList();
  else body=home();
  content.innerHTML=body;
  if(content.querySelector('.expanded [data-cover=pve]')){clashFilm.prepare();clashFilm.warm();}
  updateBackTop();
  if(content.querySelector('.toc')){
    const view=pendingRecord;
    pendingRecord='';
    loadRecords().then(m=>m.mount(content,view)).catch(err=>console.warn('최근 집계',err));
  }
  if(initial&&canMove()&&!reducedMotion?.matches){
    content.querySelector('.toc')?.classList.add('intro');
    revealRows('.expanded .cover-choice,.guide-list .result,.channels a',35);
  }
  const headingText=page.name==='begin'?'뉴비 필독 가이드':content.querySelector('.heading h2')?.textContent;
  document.title=(headingText?headingText+' · ':'')+'트릭컬 갤러리 공략 모음';
  if(!text)$('#status').textContent=headingText||'공략 목차';
  if(resetScroll){
    let y=targetY;
    const first=content.querySelector('.guide-list .result');
    if(first&&!mobile?.matches&&topic!=='pve'){
      const needed=window.scrollY+first.getBoundingClientRect().bottom+12-window.innerHeight;
      const limit=window.scrollY+leaves.getBoundingClientRect().top;
      y=Math.max(y,Math.min(limit,needed));
    }
    window.scrollTo({top:Math.floor(y),behavior:'instant'});
    const focus=activeCover&&content.querySelector('[data-cover="'+activeCover+'"]');
    (focus||content).focus({preventScroll:true});
  }
  if(oldCards&&!text){
    const section=study.findIndex(s=>s.key==='spells');
    document.getElementById('part-'+section)?.scrollIntoView({block:'start',behavior:'instant'});
  }
  if(mobile?.matches&&page.name==='begin')followStudy();
  if(mode)animateView(mode,outgoing,nav[idx],origin);
}
document.addEventListener('click',e=>{
  if(interceptBossTap(e))return;
  respondToClick(e);
  const schedule=e.target.closest('[data-schedule]');
  if(schedule){
    window.guideAgenda.openEvent(schedule.dataset.schedule,lounge?.events);
    return;
  }
  const record=e.target.closest('[data-home-record]');
  if(record){
    pendingRecord=record.dataset.homeRecord;
    if(mobile?.matches)setMobileSearch(false);
    query.value='';
    if(location.hash==='#home'||!location.hash)render(false,true);
    else location.hash='#home';
    return;
  }
  const topicButton=e.target.closest('[data-lounge]');
  if(topicButton){
    loungeTab=topicButton.dataset.lounge;
    const board=topicButton.closest('.lounge-board');
    board.dataset.reading=loungeTab;
    for(const tab of board.querySelectorAll('[data-lounge]'))tab.setAttribute('aria-pressed',String(tab===topicButton));
    return;
  }
  const toggle=e.target.closest('[data-record]');
  if(toggle){
    stopTurn();
    recording=!recording;
    toggle.setAttribute('aria-checked',String(recording));
    let msg=recording?'최근 본 공략을 기록해요.':'새 열람 기록을 남기지 않아요.';
    try{localStorage.setItem(preferenceKey,recording?'on':'off');}catch{msg='이 탭에서만 설정을 유지해요.';}
    notify(msg);
    return;
  }
  const clear=e.target.closest('[data-clear-recent]');
  if(clear){
    stopTurn();
    recent=[];
    let msg='최근 본 공략 기록을 지웠어요.';
    try{localStorage.removeItem(historyKey);}catch{msg='이 탭의 기록만 지웠어요.';}
    refreshHistory();
    clear.remove();
    (content.querySelector('[data-record]')||content.querySelector('.pin-shelf a'))?.focus({preventScroll:true});
    notify(msg);
    return;
  }
  const save=e.target.closest('[data-id]');
  if(save){
    stopTurn();
    const id=save.dataset.id;
    const adding=!saved.has(id);
    if (adding)saved.add(id);else saved.delete(id);
    let msg=adding?'책갈피에 담았어요.':'책갈피에서 뺐어요.';
    try {localStorage.setItem(key,JSON.stringify([...heldSaved,...saved]));} catch {msg='이 탭에서만 책갈피가 유지돼요.';}
    const shelf=save.closest('.pin-shelf');
    if(shelf){
      if(adding)bookmarkFlight(save);
      const index=[...shelf.querySelectorAll('.ribbon')].indexOf(save);
      shelf.innerHTML=pinShelf();
      updateCount();
      const controls=shelf.querySelectorAll('.ribbon');
      const active=shelf.querySelector('[data-id="'+id+'"]')||controls[Math.min(index,controls.length-1)];
      active?.focus({preventScroll:true});
      pulse(active,[{transform:'translateY(-4px)'},{transform:'none'}],240);
    }else if(location.hash==='#saved'&&!query.value.trim()){
      const previous=savedPositions();
      const index=[...content.querySelectorAll('.save')].indexOf(save);
      render(false);
      closeGap(previous);
      const controls=content.querySelectorAll('.save');
      (controls[Math.min(index,controls.length-1)]||content.querySelector('a'))?.focus({preventScroll:true});
    }else{
      save.setAttribute('aria-pressed',String(adding));
      save.title=save.getAttribute('aria-label').replace(/추가$|해제$/,adding?'해제':'추가');
      save.setAttribute('aria-label',save.title);
      updateCount();
      if(adding)bookmarkFlight(save);
    }
    notify(msg); return;
  }
  const jump=e.target.closest('[data-jump]');
  if(jump){
    stopTurn();
    const dest=document.getElementById(jump.dataset.jump);
    dest.focus({preventScroll:true});dest.scrollIntoView({block:'start',behavior:canMove()?'smooth':'instant'});
    return;
  }
  const a=e.target.closest('a[href^="#"]');
  if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  if(a.hash==='#content'){e.preventDefault();content.focus();return;}
  if(mobile?.matches)setMobileSearch(false);
  if(location.hash===a.hash){e.preventDefault();query.value='';render(true,true);}
});
// The hash changes immediately. Only the matching tap waits for its short
// release animation. A newer navigation always supersedes this one.
let queryHash='';
window.addEventListener('hashchange',async()=>{
  if(onBossHash())return;
  // A new search can already have rendered between the URL change and this event.
  if(queryHash===location.hash&&query.value.trim()&&document.activeElement===query)return;
  if(mobile?.matches)setMobileSearch(false);
  const press=coverPress;
  if(press&&press.hash===location.hash){
    await press.animation.finished.catch(()=>{});
    if(coverPress!==press||location.hash!==press.hash)return;
    coverPress=null;
  }
  query.value='';
  render(true,true);
});
window.addEventListener('storage',e=>{
  if(e.key===motionKey||e.key===null)applyMotion(e.newValue);
  if(e.key===historyKey||e.key===preferenceKey||e.key===null)readHistory();
  if(e.key===key||e.key===null){readSaved();render(false);}
  else if(e.key===historyKey||e.key===preferenceKey){
    if(page?.name==='saved')render(false);
    else refreshHistory();
  }
});
query.addEventListener('focus',()=>{
  if(!recordModule)loadRecords().then(()=>{if(query.value.trim())render(false);}).catch(()=>{});
});
query.addEventListener('input',()=>{
  queryHash=location.hash;
  render(false);
  if(mobile?.matches)window.scrollTo(0,0);
});
$('#search').addEventListener('submit',e=>{e.preventDefault();query.blur();render(true,true);});
function clearInput(){query.value='';render(false);query.focus();}
$('#reset').addEventListener('click',clearInput);
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||$('#phone')?.open||$('#agenda')?.open)return;
  if(e.target.closest?.('details.reading input'))return;
  if(e.key==='/'&&document.activeElement!==query){e.preventDefault();if(mobile?.matches)setMobileSearch(true);query.focus();query.select();}
  if(e.key==='Escape'&&mobile?.matches&&searchToggle.getAttribute('aria-expanded')==='true'){e.preventDefault();closeMobileSearch();return;}
  if(e.key==='Escape'&&query.value){e.preventDefault();clearInput();}
});
render(false);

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
catalog.suggestions=catalog.suggestions.filter(id=>!suspended.has(id)&&!['caution','season'].includes(catalog.statuses?.[id]));
function sourceKind(g){
  if(g.id==='invasion-party')return '';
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
const guideId=id=>byId.get(id)?.inline?byId.get(id).parent:letterAliases.get(id)||id;
// The catalog ships with publication dates, so the first paint and offline
// lists agree. A later edit or a fresh reader download never promotes a post.
const publishedOn=g=>g.date||catalog.pveInfo[g.id]?.date||'';
const galleryNumber=g=>Number(g.url.match(/(?:[?&]no=|\/rollthechess\/)(\d+)/)?.[1]||0);
function newestFirst(a,b){
  const left=publishedOn(a),right=publishedOn(b);
  if(left!==right)return left>right?-1:1;
  return left?galleryNumber(b)-galleryNumber(a):0;
}
const newestGroup=(a,b)=>newestFirst(a.rows[0],b.rows[0]);
const contentMenus=catalog.contentMenus.map(menu=>({
  ...menu, rows:menu.ids.map(id=>byId.get(id)).filter(Boolean)
})).filter(menu=>menu.rows.length);
const contentByGuide=new Map(contentMenus.flatMap(menu=>menu.rows.map(g=>[g.id,menu])));
const contentPath=id=>'#all/contents'+(id?'/'+id:'');
// One link per activity in the introductory index, even with several articles.
const study=Object.entries(sections).map(([key,title])=>({
  key,title, ids:guides.filter(g=>g.section===key&&
    (!contentByGuide.has(g.id)||contentByGuide.get(g.id).rows.find(row=>row.section===key)===g)).map(g=>g.id)
})).filter(s=>s.ids.length);
// Only guide entries belong to the category counts. A saved episode
// or letter still has its own stable ID, history entry and destination.
const collections=new Map([
  ['pve',{label:'보스별 공략',unit:'편',rows:catalog.bosses,placeholder:'보스명·단계·조건 검색',hint:'트릭컬 갤러리 원문 · 새 탭에서 열림'}],
  ['level',{label:'성장 연재',unit:'편',rows:catalog.chapters,placeholder:'지역 또는 목표 검색',hint:'목표 설정부터 침략 40지까지 진행 순서대로 볼 수 있어요.'}],
  ['treasure',{label:'사도별 편지',unit:'건',rows:catalog.letters,placeholder:'사도 이름 검색',hint:'별표는 원문의 구분 표시예요. 시간이 적힌 영상은 해당 구간부터 열려요.'}]
]);
function letterSource(url){
  if(!url.startsWith('https://www.youtube.com/'))return '디시 원문';
  const seconds=Number(url.match(/[?&]t=(\d+)s/)?.[1]);
  return seconds?'영상 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+'부터':'영상';
}
function collectionRow(id,row){
  const parent=byId.get(id);
  const letter=id==='treasure';
  const child={...row,parent:id,part:true,short:row.title,audience:parent.audience,topics:parent.topics,archiveGroup:parent.archiveGroup,
    title:letter?row.title+' · 애장품 편지':row.title,
    summary:row.summary||(letter?letterSource(row.url):'뉴비 성장 길라잡이'),tags:row.tags||(letter?'사도별 편지':'성장 연재')};
  if(id==='pve')child.summary=[row.mode,row.author,row.date].join(' · ');
  byId.set(row.id,child);
  return child;
}
for(const [id,set] of collections){
  if(!byId.has(id)){for(const row of set.rows)suspended.add(row.id);collections.delete(id);continue;}
  set.rows=set.rows.filter(row=>!suspended.has(row.id)).map(row=>collectionRow(id,row));
}
// Read only the named links in the gallery's letter index. Never follow the
// author's URLs here. Build fresh destinations from the post/video ID and time.
function letterUrl(raw){
  if(typeof raw!=='string'||raw.length>2048)return '';
  let u;
  try{u=new URL(raw)}catch{return ''}
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port)return '';
  const host=u.hostname;
  if(['gall.dcinside.com','m.dcinside.com'].includes(host)){
    const no=u.pathname.match(/^\/(?:board\/)?rollthechess\/(\d+)\/?$/)?.[1]||
      (/^\/(?:mgallery\/)?board\/view\/?$/.test(u.pathname)&&u.searchParams.get('id')==='rollthechess'&&u.searchParams.get('no'));
    return /^\d{1,10}$/.test(no)?'https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no='+no:'';
  }
  if(!['youtu.be','youtube.com','www.youtube.com','m.youtube.com'].includes(host))return '';
  const video=host==='youtu.be'?u.pathname.slice(1):u.pathname==='/watch'?u.searchParams.get('v'):
    u.pathname.match(/^\/(?:shorts|embed|v)\/([\w-]+)\/?$/)?.[1];
  if(!video||!/^[-\w]{11}$/.test(video))return '';
  const t=u.searchParams.get('t')||u.searchParams.get('start')||'0';
  const m=t.match(/^(?:(\d+)h)?(?:(\d+)m)?(\d+)s?$/);
  if(!m)return '';
  const sec=Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]);
  if(!Number.isSafeInteger(sec)||sec>86400)return '';
  return 'https://www.youtube.com/watch?v='+video+(sec?'&t='+sec+'s':'');
}
function letterEntries(post){
  const parent=byId.get('treasure');
  if(!parent||post?.no!==String(galleryNumber(parent))||!Array.isArray(post.blocks))return [];
  const entries=[];
  for(const b of post.blocks){
    if(!Array.isArray(b?.line))continue;
    if(b.line.some(s=>s.text?.includes('보다시피 링크')))break;
    let last;
    for(const s of b.line){
      const url=letterUrl(s.href);
      if(!url){last=null;continue;}
      if(last?.url===url)last.name+=s.text;
      else entries.push(last={name:s.text,url});
    }
  }
  // A truncated page or unrelated post must not replace a working directory.
  const known=new Set(catalog.letters.map(row=>letterUrl(row.url)));
  const matches=new Set(entries.map(e=>e.url).filter(url=>known.has(url)));
  return matches.size>=known.size/2?entries:[];
}
const letterCache='rollthechess.letters.1';
const letterAliases=new Map();
const letterKey=name=>name.normalize('NFKC').replace(/\s/g,'');
const autoId=name=>'letter-auto-'+Array.from(letterKey(name),c=>c.codePointAt(0).toString(16)).join('-');
function mergeLetters(entries){
  const set=collections.get('treasure');
  if(!set||!Array.isArray(entries)||!entries.length||entries.length>600)return false;
  const names=new Map(),urls=new Map();
  for(const row of set.rows){
    names.set(letterKey(row.short),row);
    if(row.sourceName)names.set(letterKey(row.sourceName),row);
    urls.set(letterUrl(row.url),row);
  }
  const reserved=new Set([...catalog.guides,...catalog.held,...catalog.chapters,...catalog.bosses,...catalog.legacyBosses,
    ...catalog.letters.filter(g=>suspended.has(g.id))].map(g=>letterUrl(g.url)));
  const incoming=new Set(entries.map(e=>letterUrl(e?.url)));
  const fresh=[],seen=new Set();
  let changed=false;
  for(const e of entries){
    if(typeof e?.name!=='string')continue;
    const name=e.name.trim().normalize('NFKC').replace(/\s+/g,' '),url=letterUrl(e.url);
    if(!url||reserved.has(url)||!/^[가-힣][가-힣A-Za-z0-9 ()·.-]{0,22}\*?$/.test(name)||/기록소|모음집|바로가기|그림$/.test(name))continue;
    const key=letterKey(name),id=autoId(name);
    const row=urls.get(url)||names.get(key);
    if(row){
      if(row.id!==id)letterAliases.set(id,row.id);
      if(urls.has(url)||seen.has(row.id)||incoming.has(letterUrl(row.url)))continue;
      urls.delete(letterUrl(row.url));
      row.url=url;
      if(!catalog.letters.find(g=>g.id===row.id)?.summary)row.summary=letterSource(url);
      urls.set(url,row);seen.add(row.id);changed=true;
    }else{
      if(byId.has(id)||suspended.has(id))continue;
      const child=collectionRow('treasure',{id,title:name,url});
      fresh.push(child);seen.add(id);names.set(key,child);urls.set(url,child);changed=true;
    }
  }
  set.rows.unshift(...fresh);
  return changed;
}
// Restore additions before resolving bookmarks and recent links on a cold visit.
try{mergeLetters(JSON.parse(localStorage.getItem(letterCache)||'[]'))}catch{}
window.syncLetterIndex=post=>{
  if(!mergeLetters(letterEntries(post)))return false;
  const set=collections.get('treasure'),base=new Map(catalog.letters.map(g=>[g.id,g.url]));
  const changes=set.rows.filter(g=>g.url!==base.get(g.id)).map(g=>({name:g.short,url:g.url}));
  try{localStorage.setItem(letterCache,JSON.stringify(changes))}catch{}
  for(const panel of content.querySelectorAll('.reading[data-collection="treasure"]')){
    panel.querySelector('summary b').textContent=set.rows.length+set.unit;
    if(panel.open){
      const list=panel.querySelector('.reading-list'),top=list.scrollTop;
      filterReading(panel);
      list.scrollTop=top;
    }
  }
  window.refreshPhoneLetters?.();
  if((query.value.trim()||location.hash==='#saved')&&!content.querySelector('.reading[open]'))render(false);
  return true;
};
// Entries no longer featured can still be opened from old bookmarks.
if(byId.has('pve'))for(const old of catalog.legacyBosses){
  byId.set(old.id,{...old,parent:'pve',part:true,short:old.title,topics:['battle'],audience:'pve'});
}
const activityCover={...catalog.contentCover,name:'교단·생활',label:'생활'};
const audiences=new Map([...indexGroups,activityCover,catalog.pveCover,catalog.archiveCover].map(group=>[group.id,group]));
// Keep external tools separate from the newbie recommendations.
const externalCover={id:'external',label:'외부',name:'외부 자료',picture:'resources',
  cover:'guides/pick',caption:'도구 · 외부 글'};
audiences.set('external',externalCover);
const directorySections=[
  {title:'성장 단계별',ids:['newbie','advanced']},
  {title:catalog.contentCover.name,ids:['contents','pve']},
  {title:'자료 모음',ids:['common','archive','external']}
];
// Keep the gallery index accessible from #begin and existing bookmarks.
const directoryEntries=guides.filter(g=>g.id!=='beginner'&&g.audience!=='pve');
// A lesson may have an entry in the beginner syllabus, but only one directory home.
const archiveEntries=directoryEntries.filter(g=>g.archiveGroup).sort(newestFirst);
const archiveMenus=Object.entries(catalog.archiveGroups).map(([id,name])=>({
  id,name,rows:archiveEntries.filter(g=>g.archiveGroup===id)
})).filter(m=>m.rows.length);
const forAudience=id=>id?directoryEntries.filter(g=>g.audience===id):directoryEntries;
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
const heldIds = new Set([...suspended,...(catalog.retired||[]),...(catalog.held||[]).map(g=>g.id)]);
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
  const count=$('#count');
  if(count.hidden!==!saved.size)count.hidden=!saved.size;
  if(count.textContent!==String(saved.size))count.textContent=String(saved.size);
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
    if(Array.isArray(ids))for(const id of ids.map(id=>letterAliases.get(id)||id)){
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
  if(!byId.has(id))return;
  window.guideStats?.guide(id);
  if(recent[0]===id)return;
  recent=[id,...recent.filter(other=>guideId(other)!==guideId(id))].slice(0,previewLimit);
  try{localStorage.setItem(historyKey,JSON.stringify(recent));}catch{}
  // Let the link finish its native click before reordering any visible rows.
  setTimeout(refreshHistory,0);
}
content.addEventListener('click',recordVisit);
content.addEventListener('auxclick',recordVisit);
const guideLink=(g,inPhone=false)=>{
  // Local tools need the full page, including when launched from bookmarked rows.
  if(g.id==='invasion-party')return 'data-guide="invasion-party" href="./party/" data-original';
  return `data-guide="${g.id}" ${g.id==='pve'&&!inPhone?'href="#all/pve"':ext(g.edition||g.url)}`;
};
// Show the publisher, including the account for independently run GitHub Pages.
const publishers={
  'mediate1082.github.io':['mediate1082','recommend.webp'],
  'lsbim.github.io':['트릭컬 연회장','food.webp'],
  'ember5521.github.io':['ember5521','story-map.png'],
  'hn01182-hue.github.io':['hn01182-hue','package.webp'],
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
// One small, independent flag per addition. Concurrent tabs reading different
// articles cannot overwrite each other. We never store the time of a visit.
const guideReadPrefix='rollthechess.guideRead.1.';
const guideReads=new Set();
const editReadPrefix='rollthechess.editRead.1.';
const readEdits=new Map();
function loadGuideReads(){
  try{
    for(const g of byId.values()){
      const edited=localStorage.getItem(editReadPrefix+g.id);
      if(recentRevision(edited))readEdits.set(g.id,edited);
      else{
        readEdits.delete(g.id);
        if(edited)localStorage.removeItem(editReadPrefix+g.id);
      }
      if(!g.added)continue;
      const key=guideReadPrefix+g.id;
      const saved=localStorage.getItem(key);
      if(saved===g.added&&recentRevision(g.added))guideReads.add(g.id);
      else{
        guideReads.delete(g.id);
        if(saved!==null&&saved<=g.added)localStorage.removeItem(key);
      }
    }
  }catch{/* Browsers may restrict local storage. */}
}
function storeGuideRead(g){
  guideReads.add(g.id);
  try{localStorage.setItem(guideReadPrefix+g.id,g.added);}catch{/* In this tab only. */}
}
function rememberArrival(g){
  if(recentRevision(g.added)&&!guideReads.has(g.id))storeGuideRead(g);
  const date=editDate(g);
  if(date){
    readEdits.set(g.id,date);
    try{localStorage.setItem(editReadPrefix+g.id,date)}catch{}
  }
}
function markGuideRead(id){
  const g=byId.get(id);
  if(!g||(!recentRevision(g.added)&&!editDate(g))||!unreadArrival(g))return;
  rememberArrival(g);
  refreshRevisions();
  updateArrivals();
}
window.markGuideRead=markGuideRead;
loadGuideReads();
// Use the existing local history for previously opened individual posts only.
// Collection headings and two-link selection screens are not article opens.
try{
  const migrated='rollthechess.guideReadMigrated.1';
  if(!localStorage.getItem(migrated)){
    for(const id of recent){
      const g=byId.get(id);
      if(recording&&recentRevision(g?.added)&&!guideReads.has(id)&&!collections.has(id)&&!inlineLinks.has(id)&&!sourceKind(g))storeGuideRead(g);
    }
    localStorage.setItem(migrated,'1');
  }
}catch{/* No saved history is available in this tab. */}
function readNativeLink(e){
  if(e.defaultPrevented||e.altKey||(e.type==='auxclick'?e.button!==1:e.button!==0))return;
  const link=e.target.closest('a[data-guide],a[data-read-guide]');
  if(!link||!link.hasAttribute('href')||link.getAttribute('href').startsWith('#'))return;
  markGuideRead(link.dataset.guide||link.dataset.readGuide);
}
// Reader navigation consumes its own clicks and reports actual articles.
// Native links (including Ctrl/Cmd and middle click) bubble to the document.
document.addEventListener('click',readNativeLink);
document.addEventListener('auxclick',readNativeLink);

// Do not let historical imports crowd out new articles. A single old link
// deliberately added to the guide still counts, as does any recent article.
function importedGuides(rows){
  const batches=new Map();
  for(const g of rows){
    const date=publishedOn(g).replaceAll('.','-');
    if(!g.added||!(Date.parse(g.added)-Date.parse(date)>7*86400000))continue;
    const key=g.added+'/'+g.audience;
    if(!batches.has(key))batches.set(key,[]);
    batches.get(key).push(g.id);
  }
  return new Set([...batches.values()].filter(ids=>ids.length>=3).flat());
}
const imported=importedGuides(byId.values());
function newGuides(now=Date.now()){
  return [...byId.values()].filter(g=>g.added&&recentRevision(g.added,now,3)&&!suspended.has(g.id)&&!imported.has(g.id)&&!editDate(g,now))
    .sort((a,b)=>b.added.localeCompare(a.added)||newestFirst(a,b));
}
function additionLabel(g){
  return contentByGuide.get(g.id)?.name||(g.parent==='pve'?g.mode:g.parent==='treasure'?'편지':audiences.get(g.audience)?.label)||'공략';
}
function editDate(g,now=Date.now()){
  const e=revisions.get(g.id);
  return e?.label==='수정'?recentRevision(e.date,now,3):'';
}
function unreadArrival(g){
  const date=editDate(g);
  return date?readEdits.get(g.id)!==date:!guideReads.has(g.id);
}
function arrivalGroups(list){
  const edits=[...revisions.keys()].map(id=>byId.get(id)).filter(g=>g&&editDate(g))
    .sort((a,b)=>editDate(b).localeCompare(editDate(a))||newestFirst(a,b));
  return [
    ['guides','공략',list.filter(g=>g.audience!=='archive')],
    ['archive','기록소',list.filter(g=>g.audience==='archive')],
    ['edits','수정',edits]
  ];
}
function arrivalSummary(groups){
  const [guides,archive,edits]=groups.map(([, ,rows])=>rows.filter(unreadArrival));
  const extra=[archive.length&&'기록소 '+archive.length,edits.length&&'수정 '+edits.length].filter(Boolean);
  return {count:guides.length,preview:extra.join(' · ')||guides[0]?.title||'모두 읽음',total:guides.length+archive.length+edits.length};
}
function arrivalRows(rows,edited){
  let lastDay='';
  return rows.map(g=>{
    const day=edited?editDate(g):g.added;
    const title=day===lastDay?'':`<h3><time datetime="${day}">${day.slice(5).replace('-','.')} ${edited?'수정':'추가'}</time></h3>`;
    lastDay=day;
    return title+`<a ${guideLink(g)}${g.parent==='pve'?' data-original':''}><small>${guidePreview(g)}${esc(additionLabel(g))}</small><span>${esc(g.title)}</span><b class="arrival-read"${unreadArrival(g)?' hidden':''}>읽음</b>${svg('next')}</a>`;
  }).join('');
}
function additionsPanel(list,active){
  const allGroups=arrivalGroups(list);
  const groups=allGroups.filter(([, ,rows])=>rows.length);
  if(!groups.length)return '';
  const {count,preview,total}=arrivalSummary(allGroups);
  if(!groups.some(([key])=>key===active))active=(groups.find(([, ,rows])=>rows.some(unreadArrival))||groups[0])[0];
  const tabs=groups.map(([key,name,rows])=>`<button type="button" data-arrival-tab="${key}" aria-pressed="${key===active}">${name} <b>${rows.filter(unreadArrival).length}</b></button>`).join('');
  const panels=groups.map(([key,name,rows])=>`<div class="arrival-links" data-arrival-list="${key}" tabindex="0" role="region" aria-label="최근 3일 ${name}"${key===active?'':' hidden'}>${arrivalRows(rows,key==='edits')}</div>`).join('');
  return `<details class="arrival-note">
    <summary><strong>새 공략 <b${count?'':' hidden'}>${count}</b></strong><span>${esc(preview)}</span>${svg('next')}</summary>
    <div class="arrival-actions"><div role="group" aria-label="최근 3일 분류">${tabs}</div>
      <button type="button" data-read-all aria-label="최근 3일 모든 분류의 글을 모두 읽음으로 표시"${total?'':' disabled'}>모두 읽음</button></div>
    ${panels}
  </details>`;
}
function markAllArrivals(){
  for(const [, ,rows] of arrivalGroups(newGuides())){
    for(const g of rows)if(unreadArrival(g))rememberArrival(g);
  }
  refreshRevisions();
  updateArrivals();
}
content.addEventListener('click',e=>{
  const button=e.target.closest('[data-arrival-tab]');
  if(button){
    const holder=button.closest('.arrival-note');
    for(const tab of holder.querySelectorAll('[data-arrival-tab]'))tab.setAttribute('aria-pressed',String(tab===button));
    for(const list of holder.querySelectorAll('[data-arrival-list]'))list.hidden=list.dataset.arrivalList!==button.dataset.arrivalTab;
  }else if(e.target.closest('[data-read-all]')){
    markAllArrivals();
    notify('최근 3일의 공략과 기록소, 수정 글을 모두 읽음으로 표시했어요.');
  }
});
function arrivalBadge(group,count){
  return `<span class="arrival-mark" data-arrival="${esc(group)}"${count?'':' hidden'} aria-label="새 공략 ${count||0}편">새 글 ${count||0}</span>`;
}
function arrivalCounts(list){
  const counts=new Map();
  const add=id=>counts.set(id,1+(counts.get(id)||0));
  for(const g of list){
    if(!unreadArrival(g))continue;
    add(g.audience);
    if(g.theaterYear)add('theater-year-'+g.theaterYear);
    for(const badge of menuBadges.get(g.id)||menuBadges.get(g.parent)||[])add(badge);
  }
  return counts;
}
function updateArrivals(rebuild=false){
  const holder=content.querySelector('.arrival-slot');
  const marks=content.querySelectorAll('[data-arrival]');
  if(!holder&&!marks.length)return;
  const list=newGuides();
  if(holder&&(rebuild||holder.dataset.day!==arrivalDay())){
    const open=holder.querySelector('details')?.open;
    const active=holder.querySelector('[data-arrival-tab][aria-pressed=true]')?.dataset.arrivalTab;
    const top=holder.querySelector('[data-arrival-list]:not([hidden])')?.scrollTop;
    holder.innerHTML=additionsPanel(list,active);
    holder.dataset.day=arrivalDay();
    if(open&&holder.querySelector('details')){
      holder.querySelector('details').open=true;
      holder.querySelector('[data-arrival-list]:not([hidden])').scrollTop=top||0;
    }
  }
  if(holder?.querySelector('summary')){
    const groups=arrivalGroups(list);
    const {count,preview,total}=arrivalSummary(groups);
    const badge=holder.querySelector('summary b');
    badge.hidden=!count;
    badge.textContent=String(count);
    holder.querySelector('summary span').textContent=preview;
    holder.querySelector('[data-read-all]').disabled=!total;
    for(const [key,,rows] of groups){
      const n=holder.querySelector('[data-arrival-tab="'+key+'"] b');
      if(n)n.textContent=String(rows.filter(unreadArrival).length);
    }
    for(const link of holder.querySelectorAll('.arrival-links a[data-guide]')){
      link.querySelector('.arrival-read').hidden=unreadArrival(byId.get(link.dataset.guide));
    }
  }
  const counts=arrivalCounts(list);
  for(const mark of marks){
    const count=counts.get(mark.dataset.arrival)||0;
    mark.hidden=!count;
    mark.textContent='새 글 '+count;
    mark.setAttribute('aria-label','새 공략 '+count+'편');
    const card=mark.closest('[data-cover]');
    if(card)card.setAttribute('aria-label',card.dataset.baseLabel+(count?' 새 공략 '+count+'편':''));
  }
}
function arrivalDay(){return Math.floor((Date.now()+9*3600000)/86400000).toString()}
// Original publication dates remain the fallback for the earlier archive.
const revisions=new Map();
function recentRevision(date,now=Date.now(),days=7){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return '';
  const start=Date.parse(date);
  const today=Math.floor((now+9*3600000)/86400000)*86400000;
  return start<=today&&today-start<days*86400000&&new Date(start).toISOString().slice(0,10)===date?date:'';
}
function updateEntry(g,post){
  const published=typeof post.date==='string'?post.date.replaceAll('.','-'):'';
  const revised=recentRevision(post.revised);
  if(g.added){
    if(revised&&revised>g.added)revisions.set(g.id,{date:revised,label:'수정'});
    return;
  }
  const date=recentRevision(published)||revised;
  if(date)revisions.set(g.id,{date,label:date===published?'신규':'수정'});
}
function currentEntry(id){
  const entry=revisions.get(id);
  const added=!imported.has(id)&&recentRevision(byId.get(id)?.added);
  if(added&&!(entry?.label==='수정'&&entry.date>added))return guideReads.has(id)?null:{date:added,label:'신규'};
  return recentRevision(entry?.date)?entry:null;
}
function revisionText(entry,brief=false){
  if(!entry)return '';
  return brief?entry.label:entry.label+' · '+entry.date.slice(5).replace('-','.');
}
function revisionStamp(id,brief=false){
  const entry=currentEntry(id);
  return `<time data-revision="${id}"${brief?' data-brief="1"':''} title="공략집 등록일, 원문 작성일 또는 수정 확인일"${entry?' datetime="'+entry.date+'"':' hidden'}>${revisionText(entry,brief)}</time>`;
}
function refreshRevisions(){
  for(const tag of document.querySelectorAll('time[data-revision]')){
    const entry=currentEntry(tag.dataset.revision);
    tag.hidden=!entry;
    tag.dateTime=entry?.date||'';
    tag.textContent=revisionText(entry,!!tag.dataset.brief);
  }
}
window.applyGuideRevisions=(known,posts)=>{
  revisions.clear();
  for(const g of collections.get('pve')?.rows||[])updateEntry(g,g);
  for(const [no,g] of known){
    const post=posts[no];
    if(post?.no===no&&byId.has(g.id))updateEntry(g,post);
  }
  refreshRevisions();
  updateArrivals(true);
};
// Expire individual article badges at midnight in Korea, even on an open page.
let revisionTimer;
function syncRevisions(){
  refreshRevisions();
  updateArrivals();
  clearTimeout(revisionTimer);
  const day=86400000;
  const wait=day-((Date.now()+9*3600000)%day);
  revisionTimer=setTimeout(syncRevisions,wait+50);
}
window.addEventListener('pageshow',event=>{
  if(event?.persisted)loadGuideReads();
  syncRevisions();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncRevisions();});
syncRevisions();

// Age describes publication, not accuracy. Use whole dates in Korea.
function yearOld(g,now=Date.now()){
  const day=86400000;
  const today=Math.floor((now+9*3600000)/day)*day;
  const before=date=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&today-Date.parse(date)>=365*day
    &&new Date(date).toISOString().slice(0,10)===date;
  return before(publishedOn(g).replaceAll('.','-'))&&(!g.checked||before(g.checked.replaceAll('.','-')));
}
function stamps(g,compact=false,showSource=true){
  const kind=sourceKind(g),status=statusOf(g),label=marks[status];
  const basis=status==='current'?g.checked:g.basis;
  const revision=kind?'':revisionStamp(g.id);
  const detail=basis?esc(basis.replaceAll('-','.')):'';
  const suffix=status==='caution'&&!detail.endsWith('기준')?' 기준':'';
  let mark='';
  if(label){
    mark=`<span class="stamp mark-${status}" title="${label} ${detail}">${label}${detail&&!compact?' · '+detail+suffix:''}</span>`;
  }else if(!compact&&yearOld(g)){
    mark=`<span class="stamp mark-aged" title="원문 작성일로부터 365일 이상 지났어요">작성 1년 경과 · ${esc(publishedOn(g))}</span>`;
  }
  const source=kind&&showSource?sourceStamp(g,kind,compact):'';
  return (mark||source?`<span class="guide-stamps">${mark}${source}</span>`:'')+revision;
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
  return `<img class="guide-art" src="./art/guides/${g.id}.webp${g.id==='board'?'?v=49':g.id==='treasure'?'?v=2':''}" alt="" style="--focus:${g.imageX}%" loading="${eager?'eager':'lazy'}" decoding="async">`;
}
const homeHints={
  tasks:'성물함 수령부터 모험회 파견까지',
  elief:'침략·대충돌 보상과 무료 패키지',
  board:'황크 효과와 관문별 비용',
  macro:'매크로·매뉴얼과 실행 도우미'
};
// Keep the three positions and the heading link stable for this visit to Home.
let homeShelf=null;
function shelfSelection(){
  const pinned=[...saved].reverse().slice(0,previewLimit);
  const picks=[...pinned,...catalog.suggestions.filter(id=>!saved.has(id))].slice(0,previewLimit);
  const mixed=pinned.length>0&&pinned.length<picks.length;
  return {picks,mixed,hasSaved:pinned.length>0};
}
function pinShelf({picks,mixed,hasSaved}=shelfSelection()){
  if(!picks.length)return '';
  return `<div class="shelf-head"><h2>${svg('mark')}${mixed?'책갈피 · 추천 공략':hasSaved?'내 책갈피':'추천 공략'}</h2>
    <a href="${hasSaved?'#saved':'#all'}">${mixed?'내 책갈피':hasSaved?'모두 보기':'전체 보기'}${svg('next')}</a></div>
    <div class="pins count-${picks.length}">${picks.map(id=>{
      const g=byId.get(id);
      const title='<strong>'+esc(mobile?.matches&&id==='elief'?'엘리프 수급처':g.title)+'</strong>';
      const hint=homeHints[id]||g.summary;
      const copy=mobile?.matches?title:`<div class="entry-copy">${title}${hint?'<small>'+esc(hint)+'</small>':''}</div>`;
      return `<article class="pin ${ribbonTheme(g)}">
        <a ${id==='macro'&&inlineLinks.has(id)?'data-guide="macro" data-pair href="#topic/start/newbie"':guideLink(g)} title="${esc(g.title)}">
          <span class="pin-image">${illustration(g,true)||shortcutIcon(id)||guidePreview(g)}</span>
          ${copy}${stamps(g,true)}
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
        ${guidePreview(g)}<div><span>${esc(topics[topic])}</span><strong>${esc(g.title)}</strong>${stamps(g,true)}</div>${svg('out')}</a>`;
    }).join('')}</section>`;
}
// Never let a failed feed request block the notebook or replace its local snapshot.
const loungeKey='rollthechess.lounge.1';
const loungeUrl='https://raw.githubusercontent.com/stare3250-afk/rollthechess_Guide/lounge-data/weekly.json';
const loungeLink=id=>'https://game.naver.com/lounge/Trickcal/board/detail/'+id;
const loungeKinds=['patch','note'];
const loungeTabs={updates:'업데이트',note:'개발자 노트',patch:'패치노트'};
let loungeTab='updates',lounge=null;
const seenKey=loungeKey+'.seen.';
const seenNews={};
function loadSeenNews(kind){
  try{seenNews[kind]=JSON.parse(localStorage.getItem(seenKey+kind));}catch{}
}
for(const kind of Object.keys(loungeTabs))loadSeenNews(kind);

// Save what the reader actually saw. An agenda refresh or a link check is not news.
function newsEdition(data,kind){
  if(kind==='updates'){
    return Object.fromEntries((data.updates||[]).map(p=>[p.id,p.date+'|'+p.kind+'|'+p.title]));
  }
  const p=data[kind];
  return JSON.stringify([p.id,p.title,p.date,p.points,(p.related||[]).map(r=>[r.id,r.title,r.date])]);
}
function hasUnreadNews(data,kind){
  const seen=seenNews[kind],current=newsEdition(data,kind);
  if(kind!=='updates')return seen!==current;
  if(!seen||typeof seen!=='object')return !!data.updates?.length;
  // The offline list is shorter. Loading older rows or expiring them is not a new post.
  const oldest=Math.min(...Object.keys(seen).map(Number));
  return Object.keys(current).some(id=>id in seen?seen[id]!==current[id]:!Number.isFinite(oldest)||Number(id)>=oldest);
}
function syncNewsBadge(kind){
  const button=content.querySelector('[data-lounge="'+kind+'"]');
  if(!button||!lounge)return;
  const unread=hasUnreadNews(lounge,kind);
  button.toggleAttribute('data-unread',unread);
  if(unread)button.setAttribute('aria-label',loungeTabs[kind]+', 새 소식');
  else button.removeAttribute('aria-label');
}
function markNewsRead(kind){
  if(!lounge||!hasUnreadNews(lounge,kind))return;
  seenNews[kind]=newsEdition(lounge,kind);
  try{localStorage.setItem(seenKey+kind,JSON.stringify(seenNews[kind]));}catch{}
  syncNewsBadge(kind);
}
function validLounge(data){
  const validPost=p=>typeof p?.id==='string'&&typeof p.date==='string'&&/^\d{1,12}$/.test(p?.id)&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&
    Number.isFinite(Date.parse(p.date))&&typeof p.title==='string'&&p.title.length<=300;
  if(data?.updates!=null&&(!Array.isArray(data.updates)||data.updates.length>100||
    !data.updates.every(p=>validPost(p)&&
      ['공지','점검','이벤트','당첨','쿠폰','기타'].includes(p.kind))))return false;
  return loungeKinds.every(k=>{
    const p=data?.[k];
    return validPost(p)&&Array.isArray(p.points)&&p.points.length<=3&&
      p.points.every(s=>typeof s==='string'&&s.length<=100)&&
      (p.related==null||(Array.isArray(p.related)&&p.related.length<=2&&p.related.every(validPost)));
  });
}
const updateGroups={'전체':null,'공지·점검':['공지','점검'],'이벤트':['이벤트','당첨'],'쿠폰':['쿠폰'],'기타':['기타']};
function updateRows(posts,today,compact=false){
  return posts.map(p=>{
    const date=p.date.slice(p.date.slice(0,4)===today.slice(0,4)?5:2).replaceAll('-','.');
    const title=p.title.replace(/^\[(?:공지(?:사항)?|점검|안내|이벤트|당첨자(?:\s*안내)?|쿠폰)\]\s*/,'')||p.title;
    return `<a class="update-row" data-kind="${p.kind}" ${ext(loungeLink(p.id))} title="${esc(p.title)}">
      <span class="update-kind">${p.kind}</span><span class="update-title">${esc(title)}</span>
      <time datetime="${p.date}">${date}</time>${compact?'':svg('out')}</a>`;
  }).join('');
}
function updatesCard(posts,today){
  const more=posts?.length?
    `<button type="button" class="lounge-source" data-all-updates aria-haspopup="dialog">전체 보기${svg('next')}</button>`:
    `<a class="lounge-source" ${ext('https://game.naver.com/lounge/Trickcal/board/3?order=new')}>라운지${svg('out')}</a>`;
  return `<article class="lounge-card updates">${more}<div class="updates-preview">${posts?.length?
    updateRows(posts.slice(0,3),today,true):'공식 라운지에서 최신 공지와 점검 소식을 확인하세요.'}</div></article>`;
}
function openUpdates(posts){
  const dialog=document.createElement('dialog');
  dialog.id='official-updates';
  dialog.setAttribute('aria-labelledby','updates-title');
  const groups=Object.entries(updateGroups).filter(([,kinds])=>!kinds||posts.some(p=>kinds.includes(p.kind)));
  const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  dialog.innerHTML=`<div class="updates-heading"><h2 id="updates-title">업데이트</h2>
    <button type="button" data-close-updates aria-label="닫기" autofocus>${svg('cross')}</button></div>
    <div class="updates-filters" role="group" aria-label="소식 분류">${groups.map(([label,kinds])=>
      `<button type="button" data-news-filter="${label}" aria-pressed="${!kinds}">${label}</button>`).join('')}</div>
    <div class="updates-list">${updateRows(posts,today)}</div>`;
  const list=dialog.querySelector('.updates-list');
  dialog.addEventListener('click',e=>{
    const filter=e.target.closest('[data-news-filter]');
    if(filter){
      const selected=updateGroups[filter.dataset.newsFilter];
      for(const b of dialog.querySelectorAll('[data-news-filter]'))b.setAttribute('aria-pressed',String(b===filter));
      for(const a of list.children)a.hidden=!!selected&&!selected.includes(a.dataset.kind);
      list.scrollTop=0;
    }else if(e.target.closest('[data-close-updates]'))dialog.close();
    else if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    }
  });
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
}
function loungeMarkup(data,today=new Date(Date.now()+9*3600000).toISOString().slice(0,10)){
  if(!data)return '';
  const patchAge=(Date.parse(today)-Date.parse(data.patch.date))/86400000;
  const labels={patch:patchAge>=7?'최근 패치':'금주 패치',note:loungeTabs.note};
  const switches=Object.entries(loungeTabs).map(([k,label])=>{
    const badge=hasUnreadNews(data,k)?` data-unread aria-label="${label}, 새 소식"`:'';
    return `<button type="button" data-lounge="${k}" aria-pressed="${loungeTab===k}"${badge}>${label}</button>`;
  }).join('');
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
    <div role="group" aria-label="읽을 소식 선택" class="lounge-switch">${switches}</div>${cards}${updatesCard(data.updates,today)}</div>`;
}
function setupLounge(){
  const seed=document.getElementById?.('lounge-seed');
  if(!seed)return;
  try{lounge=JSON.parse(seed.textContent);}catch{}
  try{
    const last=JSON.parse(localStorage.getItem(loungeKey));
    if(validLounge(last))lounge={...last,updates:last.updates??lounge?.updates};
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
        if(data&&data.updates==null&&lounge?.updates)data.updates=lounge.updates;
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
  // A tab can stay on a guide list through several releases. Only recheck
  // when it returns to the foreground, never in the middle of a cut-in.
  document.addEventListener('visibilitychange',()=>{
    if(/^#(?:all|topic)(?:\/|$)/.test(location.hash)){
      if(!$('.study-curtain,.boss-hit'))check();
    }else onHome();
  });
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
function partyShortcut(){
  const g=byId.get('invasion-party');
  if(!g)return '';
  return `<a class="party-shortcut" ${guideLink(g)} title="트릭컬 초반 침략 덱추천 · 보유 사도로 6인 파티 짜기">
    <span class="party-art"><img src="./art/invasion-party.webp" alt="" width="1536" height="768" decoding="async"></span>
    <strong class="party-title">첫 침략 <em>6인팟</em> 짜기</strong>
    ${svg('next')}
  </a>`;
}
function home(selection){
  const compact=!!mobile?.matches;
  const schedule=window.guideAgenda?.home(lounge?.events,compact)||'';
  const guide=byId.get('lunch');
  const lunch=guide&&window.guideAgenda?.lunch?window.guideAgenda.lunch(guideLink(guide)):'';
  const starter=`<a class="starter" href="#begin">
    <span class="starter-art"><img src="./art/guides/beginner.webp" alt="" width="504" height="252"></span>
    <span class="starter-copy">
      <strong><em>뉴비 필독</em> 가이드</strong>
      <small>리세부터 일일 숙제까지 순서대로</small>
    </span>
    <svg aria-hidden="true" class="pencil-arrow" viewBox="0 0 49 29" fill="none"><path d="M3 18Q22 9 45 13M29 3Q36 8 45 13Q39 17 31 25" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.7"/><path d="M5 18Q15 12 40 15M32 4L45 13L31 23" stroke="currentColor" opacity=".4" stroke-width="2"/></svg>
  </a>`;
  const arrivals=`<div class="arrival-slot" data-day="${arrivalDay()}">${additionsPanel(newGuides())}</div>`;
  const shelf=`<section class="pin-shelf">${pinShelf(selection)}</section>`;
  const news=`<section class="lounge-slot" id="home-news" aria-label="트릭컬 공식 소식">${loungeMarkup(lounge)}</section>`;
  const stats='<div id="home-stats"></div>';
  // Keep DOM and keyboard order in sync with each layout.
  const sections=compact?[
    schedule,starter,arrivals,partyShortcut(),quickLinks(),shelf,lunch,
    `<aside class="home-feed" aria-label="소식과 전투 기록">${news}${stats}</aside>`
  ]:[
    `<div class="guide-column">${starter}${arrivals}${partyShortcut()}${quickLinks()}${shelf}${news}</div>`,
    `<aside class="home-feed" aria-label="일정과 전투 기록">${schedule}${lunch}${stats}</aside>`
  ];
  return `<div class="toc">
    ${sections.join('\n    ')}
    <div class="recent-slot">${recentList()}</div>
  </div>`;
}
function markLabel(g){
  return esc(markText(g));
}
function markText(g){
  return g.title + (saved.has(g.id)?' 책갈피 해제':' 책갈피 추가');
}
function syncBookmark(button){
  const guide=byId.get(button.dataset.id);
  if(!guide)return;
  button.setAttribute('aria-pressed',String(saved.has(guide.id)));
  button.title=markText(guide);
  button.setAttribute('aria-label',button.title);
}
function saveButton(g){
  const label=markLabel(g);
  return `<button class="save" type="button" data-id="${g.id}" aria-label="${label}" title="${label}" aria-pressed="${saved.has(g.id)}">${svg('mark')}</button>`;
}
function collectionPanel(id){
  const set=collections.get(id);
  if(!set)return '';
  if(id==='pve')return `<nav class="pve-links" aria-label="보스 PvE 바로가기">${[...pveModes].map(([key,mode])=>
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
  const rows=set.rows.filter(g=>matchesTerm(clean(g.short),term)&&(!input.value.includes('*')||(g.sourceName||g.short).includes('*')));
  panel.querySelector('output').textContent=rows.length+set.unit;
  const list=panel.querySelector('.reading-list');
  list.innerHTML=rows.map(g=>`<div class="reading-row">
    <a ${guideLink(g)}>
      ${g.parent==='treasure'||g.imageX!=null?guidePreview(g):''}<span class="reading-info">
        <strong>${esc(g.short)}</strong>
        <span class="reading-meta">${stamps(g,true)}${g.parent==='treasure'?`<small>${esc(letterSource(g.url))}</small>`:''}</span>
      </span>${svg('out')}</a>
    ${saveButton(g)}</div>`).join('')||'<p>일치하는 항목이 없어요. 검색어를 줄여 보세요.</p>';
  list.scrollTop=0;
}
// Keep the long name index out of page turns and search until it is opened.
content.addEventListener('toggle',e=>{
  const panel=e.target;
  if(!panel.dataset.collection||!panel.matches('details'))return;
  if(panel.open){
    filterReading(panel);
    if(panel.dataset.collection==='treasure'&&typeof quickBook!=='undefined')quickBook.load();
    pulse(panel.querySelector('.reading-body'),[{opacity:0,transform:'translateY(-5px)'},{opacity:1,transform:'none'}],180);
  }else panel.querySelector('.reading-list').replaceChildren();
},true);
content.addEventListener('input',e=>{
  const panel=e.target.closest('details.reading');
  if(panel)filterReading(panel);
  const view=e.target.closest('.pve-page');
  if(view && e.target.matches('.pve-find input'))refreshBoss(view);
});
// Related tools and indexed episodes have their own layouts.
const isGuideNote=g=>g.parent&&!g.part&&!g.inline&&!g.topics.includes('tools')&&!g.topics.includes('pc');
const supplementArt = new Map([
  ['board-route','board/gate'],
  ['board-crit','board/crit'],
  ['pc-arca','directory/pc'],
  ['pc-freeze','directory/pc'],
  ['pc-shortcut','shortcuts/crepe']
]);
const listArt=new Map([
  ['common-4040051','directory/attendance'],['common-4059261','directory/horn'],['common-4059180','directory/puppet'],
  ['common-4023249','directory/courtyard'],['adventure-4054929','directory/crepe-adventure'],
  ['letter-designs','directory/stationery'],['dec-close-2026','directory/checklist'],
  ['card-level','guides/spell'],['invasion-party','invasion-party'],
  ['advanced-4055973','guides/board'],['advanced-4020394','shortcuts/crepe'],['advanced-4036219','shortcuts/rone-mayor']
]);
function supplementPicture(g,inList=false){
  const file=supplementArt.get(g.id)||(inList&&listArt.get(g.id));
  return file?`<span class="guide-photo"><img src="./art/${file}.webp${file==='guides/board'?'?v=49':''}" alt="" loading="lazy" decoding="async"></span>`:'';
}
function guideNotes(parent,notes){
  if(!notes.length)return '';
  const links=notes.map(g=>{
    const audience=audiences.get(g.audience);
    return `<div class="note-row">
      <a ${guideLink(g)}>
        ${(g.imageX==null&&supplementPicture(g))||guidePreview(g)}
        <span class="note-text"><span class="note-title"><span class="audience-tag ${audience.picture}">${esc(audience.label)}</span>${esc(g.title)}</span>
          <span class="note-summary">${esc(g.summary).replace(/ · (\d{4}\.\d{2})$/, ' <span class="note-date">· $1</span>')}</span>${stamps(g)}</span>
        ${svg('out')}
      </a>${saveButton(g)}
    </div>`;
  }).join('');
  const label=esc(parent.title)+' 보충 공략';
  if(notes.length===1)return `<div class="guide-notes single" role="group" aria-label="${label}">${links}</div>`;
  return `<details class="guide-notes" ${notes.length<=2?'open':''}>
    <summary><span class="sr">${esc(parent.title)} </span>${svg('clip')}보충 공략 <b>${notes.length}편</b>${svg('next')}</summary>
    ${links}
  </details>`;
}
// Only attach the supplements that passed this list's filters. If the
// parent isn't present, the matching article keeps its own row.
function guideRows(list,scope='',archiveView){
  const ids=new Set(list.map(g=>g.id));
  // Place a bundle at its newest matching post, keeping the parent as its heading.
  const attached=new Map(),roots=new Set();
  for(const g of list){
    if(!isGuideNote(g)||!ids.has(g.parent)){roots.add(g);continue;}
    roots.add(byId.get(g.parent));
    if(!attached.has(g.parent))attached.set(g.parent,[]);
    attached.get(g.parent).push(g);
  }
  const drawn=archiveView&&new Set();
  return [...roots].map(g=>{
    const series=archiveView&&seriesByPost.get(g.id);
    if(series&&drawn.has(series))return '';
    if(series&&series.rows.every(row=>ids.has(row.id))){
      drawn.add(series);
      return seriesCard(series,archiveView);
    }
    const row=item(g,scope==='study'?g.no:0,scope);
    return attached.has(g.id)?`<div class="guide-bundle">${row}${guideNotes(g,attached.get(g.id))}</div>`:row;
  }).join('');
}
// A row has one short label, but stays in every applicable topic filter.
// Topic IDs are shared with the menu, including for newly added articles.
const subjectNames={start:'입문',daily:'숙제',story:'스토리',hero:'사도',growth:'육성',
  battle:'전투',base:'교단',money:'재화',tools:'유틸',pc:'PC'};
const preferredTopic=new Map([
  ['pick','hero'],['invasion-party','battle'],['lunch','money'],
  ['daily-shop','money'],['food-web','hero'],['package','money']
]);
function listLabel(g,scope){
  if(scope==='archive'){
    const key=g.archiveGroup;
    const label={letters:'편지',checklist:'체크',theater:'극장'}[key]||catalog.archiveGroups[key];
    return [key,label,'#all/archive/'+key,'기록소 · '+catalog.archiveGroups[key]];
  }
  if(scope==='activity'||scope==='group'){
    const menu=contentByGuide.get(g.id);
    const short={clone:'클론',garden:'정원',headquarters:'본부',farm:'농장'}[menu.id];
    return [menu.id,scope==='activity'&&short?short:menu.name,contentPath(menu.id),menu.name];
  }
  if(scope==='index'){
    const group=audiences.get(g.audience);
    const menu=contentByGuide.get(g.id);
    if(menu)return [g.audience,group.label,contentPath(menu.id),menu.name];
    const home=submenus.get(g.audience)?.find(m=>m.rows.some(row=>row.id===g.id));
    if(home)return [g.audience,group.label,'#all/'+g.audience+'/'+home.id,home.name];
    return [g.audience,group.label,listRoute('',g.audience),group.name];
  }
  const chosen=preferredTopic.get(g.id);
  const key=g.topics.includes(chosen)?chosen:g.topics[0];
  const label=key==='start'&&/리세/.test(g.title)?'리세':
    key==='money'&&/상점|패키지/.test(g.title)?'상점':subjectNames[key];
  return [key,label||topics[key],listRoute(key,g.audience),audiences.get(g.audience).label+' · '+topics[key]];
}
function labelLink(g,scope){
  if(scope==='album')return '<span class="list-chip" aria-hidden="true"><span>모음집</span></span>';
  const [key,label,path,name]=listLabel(g,scope);
  const hint=esc(name+' 모아보기');
  return `<a class="list-chip" data-tone="${esc(key)}" href="${esc(path)}" aria-label="${name.startsWith(label)?'':esc(label)+' · '}${hint}" title="${hint}"><span>${esc(label)}</span></a>`;
}
function item(g,n=0,scope='',includePanel=true){
  if(g.parent==='pve'&&g.author)return bossRow(g);
  const num = n && n<=14 ? `<span class="number">${String(n).padStart(2,'0')}</span>`:'';
  const audience=audiences.get(g.audience);
  const badge=scope==='study'?`<span class="audience-tag ${audience.picture}">${esc(audience.label)}</span>`:'';
  const label=scope&&scope!=='study'?labelLink(g,scope):'';
  const lesson=scope==='lesson';
  const labelled=lesson?' data-lesson':label?' data-labelled':'';
  const summary=lesson&&starterHints[g.id]||g.summary;
  const art=illustration(g);
  const picture=art?`<span class="thumb">${art}${num}</span>`:num||shortcutIcon(g.id)||supplementPicture(g,!!label)||
    `<span class="thumb">${guidePreview(g)}</span>`;
  const thumb=label?`<span class="list-side">${picture}</span>`:picture;
  const alternative=inlineLinks.get(g.id);
  if(alternative){
    const external=sourceKind(g);
    const action=(row,label)=>`<a ${guideLink(row)}>${esc(label)}${row===g&&external?'':stamps(row,true,false)}${svg('out')}</a>`;
    const primary=action(g,alternative.inline[1]),secondary=action(alternative,alternative.inline[0]);
    return `<div class="result paired-guide"${labelled}>
      ${label}${thumb}<div class="paired-body">
        <strong>${badge}${esc(g.title)}</strong>
        ${external?stamps(g):'<small>'+esc(summary)+'</small>'}
        <div class="paired-actions">${external?secondary+primary:primary+secondary}</div>
      </div>${saveButton(g)}
    </div>`;
  }
  const context=!lesson&&isGuideNote(g)?`<span class="note-parent">${esc(byId.get(g.parent).title)}</span>`:'';
  return `<div class="result${g.parent?' supplement':''}"${labelled}>
    ${label}<a ${guideLink(g)}>${thumb}<div><strong>${esc(g.title)}</strong>${context}
      <small>${badge}${esc(summary).replace(/ · (\d{4}\.\d{2}\.\d{2} 기준)$/, ' <span class="guide-date">· $1</span>')}</small>${stamps(g)}</div>${svg(g.id==='pve'||g.id==='invasion-party'?'next':'out')}</a>
    ${saveButton(g)}
    ${includePanel?collectionPanel(g.id):''}
  </div>`;
}
// Switching density must not rebuild an open collection or clear its query.
const layoutKey='rollthechess.guideLayout.1';
let guideLayout='compact';
try{if(localStorage.getItem(layoutKey)==='detail')guideLayout='detail';}catch{}
document.documentElement.dataset.guideLayout=guideLayout;
function layoutSwitch(){
  const choice=(id,label,icon)=>`<button type="button" data-layout-choice="${id}" aria-pressed="${guideLayout===id}">${svg(icon)}${label}</button>`;
  return `<div class="layout-switch" role="group" aria-label="공략 보기 방식">${choice('compact','간단히','list')}${choice('detail','자세히','detail')}</div>`;
}
function listBar(nav,label,menu=''){
  const toggle=nav?`<button type="button" class="topic-toggle" aria-expanded="false" aria-controls="list-topics">${svg('filter')}<span>${menu?'필터':esc(label)}</span>${svg('next')}</button>`:'';
  return `<div class="list-bar">${menu?menuBack(menu):''}${toggle}${nav}${layoutSwitch()}</div>`;
}
function changeLayout(next){
  if(next===guideLayout||!['compact','detail'].includes(next))return;
  guideLayout=next;
  document.documentElement.dataset.guideLayout=next;
  try{localStorage.setItem(layoutKey,next);}catch{/* Keep the choice in this tab. */}
  for(const button of content.querySelectorAll('[data-layout-choice]')){
    button.setAttribute('aria-pressed',String(button.dataset.layoutChoice===next));
  }
  updateBackTop();
}
const heading=(title,num,icon='',layout=false)=>`<div class="heading"><h2>${icon?svg(icon):''}${esc(title)}</h2>${num===undefined?'':`<span>${num}개</span>`}${layout?layoutSwitch():''}</div>`;
const group=(name,html,shade=0)=>`<section class="subgroup shade-${shade%5}"><h3>${esc(name)}</h3>${html}</section>`;
function contentShortcut(menu){
  const first=menu.rows[0];
  const number=first.no?`<span class="number">${String(first.no).padStart(2,'0')}</span>`:'';
  return `<div class="result content-shortcut"><a href="${contentPath(menu.id)}">
    <span class="thumb">${illustration(first)}${number}</span>
    <div><strong>${esc(menu.name)}</strong><small>콘텐츠별 공략 · ${menu.rows.length}편</small></div>${svg('next')}
  </a></div>`;
}
// Numbering and art belong to the lesson. Each source keeps its own URL,
// bookmark and reading history, including the previous edition.
function updatedLesson(g,compact){
  const entry=catalog.studyUpdates?.[g.id];
  const lead=entry&&byId.get(entry.lead);
  if(!lead||sourceKind(lead))return '';
  const refs=(entry.refs||[]).map(id=>byId.get(id)).filter(row=>row&&!sourceKind(row));
  const label=refs.length?(entry.label||refs[0].title)+' · 이전 글':'이전 글 보기';
  const related=guides.filter(child=>child.parent===g.id&&child!==lead);
  const refRow=row=>`<div class="lesson-ref">
    <a ${guideLink(row)}><span>${row===g?'<small>이전 글 · '+esc(row.basis||'')+'</small>':''}${esc(row.title)}</span>${svg('out')}</a>
    ${saveButton(row)}</div>`;
  return `<div class="lesson ${compact?'study-tile with-tools':'guide-bundle'}">
    <div class="result"><a ${guideLink(lead)}>
      <span class="thumb">${supplementPicture(lead)||illustration(g)}<span class="number">${String(g.no).padStart(2,'0')}</span></span>
      <div><strong>${esc(lead.title)}</strong><small>${esc(lead.summary)}</small>
        <span class="lesson-source">${esc(entry.source)}</span>${stamps(lead,true,false)}</div>${svg('out')}
    </a>${saveButton(lead)}</div>
    ${guideNotes(g,related)}
    <details class="lesson-refs"><summary>${esc(label)}${svg('next')}</summary>
      ${refs.map(refRow).join('')}${refRow(g)}
    </details>
  </div>`;
}
function mobileStudy(){
  const tile=id=>{
    const g=byId.get(id);
    const lesson=updatedLesson(g,true);
    if(lesson)return lesson;
    const menu=contentByGuide.get(id);
    if(menu?.rows.length>1)return `<div class="study-tile">${contentShortcut(menu)}</div>`;
    const related=guides.filter(child=>child.parent===id);
    const notes=guideNotes(g,related.filter(isGuideNote));
    const links=related.filter(child=>!isGuideNote(child)).map(child=>{
      const source=sourceKind(child)?publisherInfo(child):null;
      const icon=source?`<span class="source-art" title="${esc(source.publisher)}">${source.art}</span>`:'';
      return `<span><a ${guideLink(child)}>${icon}${esc(child.title)}${stamps(child,true,false)}${svg('out')}</a>${saveButton(child)}</span>`;
    }).join('');
    return `<div class="study-tile${links||notes?' with-tools':''}">${item(g,g.no)}${notes}${links?'<div class="study-tools">'+links+'</div>':''}</div>`;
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
    study.map((s,i)=>{
      const rows=s.ids.map(id=>{
        const menu=contentByGuide.get(id);
        if(menu?.rows.length>1)return contentShortcut(menu);
        return updatedLesson(byId.get(id),false)||guideRows([byId.get(id),...guides.filter(g=>g.parent===id)],'study');
      }).join('');
      return `<div id="part-${i}" tabindex="-1">${group(s.title,rows,i)}</div>`;
    }).join('')+
    (byId.has('beginner')?group('갤러리 원문',item(byId.get('beginner')),1):'');
}
const searchText=g=>clean([g.title,g.tags,g.summary,g.basis,marks[statusOf(g)],sourceKind(g),...g.topics.map(t=>topics[t]),catalog.pveInfo[g.id]?.mode||audiences.get(g.audience).name,
  g.theaterYear?g.theaterYear+'년차':'',
  g.archiveGroup?'기록소 다시 보기 '+catalog.archiveGroups[g.archiveGroup]:'',
  g.audience==='pve'?'보스':g.audience==='newbie'?'뉴비가이드 입문자 초보 초심자':g.audience==='advanced'?'숙련자 공략 고인물':g.audience==='contents'?'콘텐츠 컨텐츠 '+contentByGuide.get(g.id).name:g.audience==='common'?'공통 공용':''].join(' '));
const terms = new Map(searchableGuides.map(g=>[g.id,searchText(g)]));
for(const [id,link] of inlineLinks)terms.set(id,terms.get(id)+' '+searchText(link));
// Normalize before scoring as well as filtering. Keep the apostle 마- 2호 searchable.
function normalizeMagma(text){
  return text.normalize('NFKC').replace(/(?:마그맛?\s*|마)([12])(?!\d|\s*(?:페|호))(?:\s*단계)?/gu,' 마그맛$1 ').trim();
}
function bossMatch(g,query){
  // The phone reader passes the input string. List views tokenize once per search.
  const words=typeof query==='string'?guideWords(normalizeMagma(query)):query;
  // A level is metadata. Matching "2" against a date or phase would give unrelated rows.
  const forced=words.map(word=>bossKeys.get(word)).find(Boolean);
  if(forced&&!g.bossArt?.startsWith(forced))return false;
  const year=(g.date||g.basis||'').slice(0,4);
  const fields=[year&&year+'년',year&&year.slice(2)+'년',g.title,g.tags,g.author,g.mode,g.date,g.basis,g.memo?'일반':'공략'].join(' ');
  return words.every(t=>/^마그맛[12]$/.test(t)?g.magmaStages?.includes(Number(t.at(-1))):guideWordMatches(fields,t));
}
// Both the phone index and the notebook resolve the same saved IDs.
const pveModes=new Map(Object.entries(catalog.pveMenus).map(([mode,groups])=>[mode,{
  name:{frontier:'프론티어',clash:'대충돌',clash2:'대충돌 2.0',abyss:'심해 대격돌'}[mode],
  groups:groups.map(({id,name,art,period,ids})=>({
    id,name,art,period,
    rows:ids.map(key=>byId.has(key)&&(catalog.pveInfo[key]||byId.get(key))).filter(Boolean).sort(newestFirst)
  }))
}]));
const pveCount=groups=>groups.reduce((count,group)=>count+group.rows.length,0);
const bossKeys=new Map(Object.entries({
 r41:['R41','흑뉴아','흑리뉴아'],meow:['MEOW','MEOWR41','먀오','미야옹','야옹이'],crayon:['크래용사용','크레용사용','용사용'],uros:['우로스','E0','E0우로스'],nipel:['니펠','니펠죽음','죽음','초죽음'],lily:['릴1리','릴리','릴일리'],cerberus:['크브','크르브르스']
}).flatMap(([key,names])=>names.map(name=>[clean(name),key])));
let onlyBossGuides=false;
function bossRow(g){
  const year=g.date.slice(0,4);
  const date=yearOld(g)?`<b class="year-tag" data-year="${year}">작성 1년 경과</b> ${g.date}`:g.date;
  const type=g.stat?'통계':g.memo?'일반':g.magmaStages?.length?'마그맛 '+g.magmaStages.join('·'):'공략';
  return `<div class="result boss-line">
    <a ${guideLink(g)} data-original title="${g.basis?esc(g.basis)+' · ':''}디시 원문 새 탭에서 열기">
      ${guidePreview(g)}<div><span class="boss-title"><span class="boss-type" data-tone="${g.stat?'stats':g.memo?'memo':'pve'}">${type}</span><strong>${esc(g.title)}</strong></span>
        <span class="bydate"><span class="boss-source">디시 원문${svg('out')}</span>
          <span>${esc(g.author)}</span>
          <time data-revision="${g.id}"${currentEntry(g.id)?' datetime="'+currentEntry(g.id).date+'"':' hidden'}>${revisionText(currentEntry(g.id))}</time>
          <time class="posted" datetime="${g.date.replaceAll('.','-')}">${date}</time>
        </span>
      </div>
    </a>${saveButton(g)}
  </div>`;
}
const bossMode=mode=>mode==='all'?{name:'보스 전체',groups:[...pveModes.values()].flatMap(m=>m.groups)}:pveModes.get(mode);
function pveResults(mode,section,text='',only=false){
  const {groups}=bossMode(mode), term=text.trim(),words=guideWords(normalizeMagma(term));
  const shown=groups.filter(g=>term||!section||g.id===section).map(g=>({...g,rows:g.rows.filter(row=>(!only||(!row.memo&&!row.stat))&&(!term||bossMatch(row,words)))})).filter(g=>g.rows.length);
  const results=shown.sort(newestGroup).map(group=>{
    const label=group.id==='common'?'프론티어 공통':group.name;
    const relevant=!term&&!!section;
    const period=group.period?'<small class="pve-old">'+esc(group.period)+'</small>':'';
    const rows=group.rows.map(bossRow).join('');
    return '<section class="pve-group"><h3'+(relevant?' class="sr"':'')+'>'+esc(label)+' <small>'+group.rows.length+'편</small></h3>'+period+rows+'</section>';
  }).join('');
  return results||'<p class="pve-none">검색 결과 없음</p>';
}

function refreshBoss(page){
  const {mode,section}=page.dataset, input=page.querySelector('.pve-find input'), only=page.querySelector('[data-only]').getAttribute('aria-pressed')==='true';
  page.querySelector('.pve-results').innerHTML=pveResults(mode,section,input.value,only);
  const term=input.value.trim();
  const guide=page.querySelector('.frontier-guide');
  if(guide)guide.hidden=!!term;
  page.querySelector('.boss-total').textContent=page.querySelectorAll('.boss-line').length+'편';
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
// The pattern guide is separate from the post list, its filters and its unread counts.
function frontierHero(slug,blockedSkills=[],blocked=''){
  const name=heroList.find(hero=>hero.slug===slug)?.name||slug;
  const base=byId.get('pick')?.url;
  const image=`<img src="./party/portraits/${esc(slug)}.webp" alt="" width="35" height="35" loading="lazy" decoding="async">`;
  const person=blockedSkills.length
    ?`<span class="pattern-cross">${image}</span><strong>${esc(name)}</strong><small>${blockedSkills.map(esc).join('<br>')}</small>`
    :image+esc(name);
  if(!base)return `<span>${person}</span>`;
  const label=blockedSkills.length?name+' '+blockedSkills.join(' · ')+' '+blocked+' 안 통함':name;
  return `<a ${ext(base+'apostle/'+slug+'.html')} aria-label="${esc(label)} 스킬 가이드 새 탭 열기">${person}${blockedSkills.length?'':svg('out')}</a>`;
}
function frontierCounter([slug,trigger,advice]){
  return `<div class="pattern-counter">${frontierHero(slug)}<div><em>${esc(trigger)}</em><p>${esc(advice)}</p></div></div>`;
}
function frontierImmunity({blocked,examples}){
  return `<div class="pattern-immunity">
    <div class="pattern-verdict"><span>안 통함</span>${esc(blocked)}</div>
    <div class="pattern-blocked">${examples.map(([slug,...skills])=>frontierHero(slug,skills,blocked)).join('')}</div>
  </div>`;
}
function frontierPicture([slug,alt,w,h]){
  return `<button type="button" class="pattern-photo" aria-haspopup="dialog" aria-label="${esc(alt)} 확대">
    <img src="./art/frontier/${esc(slug)}.webp" alt="${esc(alt)}" width="${w}" height="${h}" loading="lazy" decoding="async">
    ${svg('find')}</button>`;
}
function frontierAuthority({season,name,tips}){
  return `<aside class="pattern-authority">
    <div><span>${esc(season)} 예시</span><strong>${esc(name)} 제공 시</strong></div>
    ${tips.map(text=>`<p>${esc(text)}</p>`).join('')}
  </aside>`;
}
function frontierStep(step,i){
  const {cue,skill,tip,pics=[],actions=[],warn,authority,immunity}=step;
  const photos=pics.length?`<div class="pattern-photos">${pics.map(frontierPicture).join('')}</div>`:'';
  return `<li data-step="${i}" tabindex="-1">
    <h5><b>${esc(cue)}</b>${esc(skill)}</h5>
    <div class="pattern-example">${photos}<p>${esc(tip)}</p></div>
    ${immunity?frontierImmunity(immunity):''}
    ${actions.length?`<div class="pattern-counters">
      ${immunity?`<div class="pattern-verdict"><span>통함</span>${esc(immunity.effective)}</div>`:''}
      ${actions.map(frontierCounter).join('')}
    </div>`:''}
    ${warn?`<p class="pattern-warning">${esc(warn)}</p>`:''}
    ${authority?frontierAuthority(authority):''}
  </li>`;
}
function frontierTactics(key){
  const note=catalog.frontierPatterns[key];
  const refs=note.refs.map(([label,id])=>[label,byId.get(id)?.url]).filter(([,url])=>url);
  if(note.skill)refs.unshift(['사도 스킬 가이드 · mediate1082','https://mediate1082.github.io/trickcal-guide/recommend.html#content/'+note.skill]);
  return `<article class="pattern-notes" data-notes="${esc(key)}">
    <header><small>${esc(note.name)} · ${esc(note.basis)}</small>
      <h4>${esc(note.headline)}</h4><p>${esc(note.intro)}</p>
      ${note.steps.some(s=>s.authority)?`<div class="pattern-hint">${svg('note')}교주 권능은 시즌마다 달라요. 이번 시즌에 제공되는 권능만 참고하세요.</div>`:''}
    </header>
    <div class="pattern-jumps" role="group" aria-label="공략 바로가기">
      ${note.steps.map(({jump},i)=>jump?`<button type="button" data-go-step="${i}">${esc(jump)}${svg('next')}</button>`:'').join('')}
    </div>
    <ol>${note.steps.map(frontierStep).join('')}</ol>
    <div class="pattern-hint">${svg('note')}${esc(note.caption)}</div>
    <div class="pattern-refs"><span>참고 자료</span>${refs.map(([label,url])=>`<a ${ext(url)}>${esc(label)}${svg('out')}</a>`).join('')}</div>
  </article>`;
}
function showBattlePhoto(photo){
  const dialog=document.createElement('dialog'),source=photo.querySelector('img');
  dialog.className='battle-zoom';
  dialog.setAttribute('aria-label',source.alt);
  dialog.innerHTML=`<div class="battle-view"><img src="${esc(source.src)}" alt="${esc(source.alt)}"></div>
    <div class="battle-tools"><p>${esc(source.alt)}</p>
    <button type="button" data-size aria-pressed="false">확대</button><button type="button" data-close>닫기</button></div>`;
  const view=dialog.querySelector('.battle-view'),size=dialog.querySelector('[data-size]');
  const leave=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    if(e.target===dialog||e.target.closest('[data-close]'))return leave();
    if(!e.target.closest('[data-size],.battle-view img'))return;
    const zoom=view.classList.toggle('zoomed');
    size.setAttribute('aria-pressed',String(zoom));
    size.textContent=zoom?'축소':'확대';
    view.scrollLeft=(view.scrollWidth-view.clientWidth)/2;
    view.scrollTop=(view.scrollHeight-view.clientHeight)/2;
  });
  dialog.addEventListener('close',()=>{
    window.removeEventListener('hashchange',leave);
    dialog.remove();
  },{once:true});
  window.addEventListener('hashchange',leave);
  document.body.append(dialog);
  dialog.showModal();
}
function frontierGuide(section){
  const notes=catalog.frontierPatterns;
  if(!notes)return '';
  const keys=Object.keys(notes), one=keys.includes(section);
  const previous=content.querySelector('.frontier-guide[open]');
  const last=previous?.querySelector('[data-notes]')?.dataset.notes;
  const key=one?section:keys.includes(last)?last:keys[0];
  const group=one?notes[key].name:'보스';
  const switches=one?'':`<div class="pattern-select" role="group" aria-label="패턴 공략 선택">
    ${keys.map(id=>`<button type="button" data-pattern="${esc(id)}" aria-pressed="${id===key}">${esc(notes[id].name)}</button>`).join('')}
  </div>`;
  return `<details class="frontier-guide" data-banner="${one?esc(key):'all'}"${previous?' open':''}>
    <summary>
      <span class="pattern-art" aria-hidden="true">${(one?[key]:keys).map(k=>`<i data-portrait="${esc(k)}"></i>`).join('')}</span>
      <span class="pattern-copy">
        <small>${svg('swords')}엘리아스 프론티어</small>
        <strong>${esc(group)} 패턴 공략</strong>
        <span class="pattern-action"><span>펼쳐보기</span><span>접기</span>${svg('next')}</span>
      </span>
    </summary>
    <div class="pattern-body">
      ${switches}
      <div class="pattern-current" aria-live="polite">${frontierTactics(key)}</div>
      <button type="button" data-fold-pattern>패턴 공략 접기${svg('next')}</button>
    </div>
  </details>`;
}
content.addEventListener('click',e=>{
  const button=e.target.closest('[data-pattern],[data-fold-pattern],[data-go-step],.pattern-photo');
  if(!button)return;
  const panel=button.closest('.frontier-guide');
  if(button.classList.contains('pattern-photo'))return showBattlePhoto(button);
  if(button.hasAttribute('data-go-step')){
    const dest=panel.querySelector('[data-step="'+button.dataset.goStep+'"]');
    dest.focus({preventScroll:true});
    dest.scrollIntoView({block:'start',behavior:canMove()&&!reducedMotion?.matches?'smooth':'instant'});
    return;
  }
  if(button.hasAttribute('data-fold-pattern')){
    panel.open=false;
    panel.querySelector('summary').focus({preventScroll:true});
    panel.scrollIntoView({block:'start',behavior:'instant'});
    return;
  }
  if(button.getAttribute('aria-pressed')==='true')return;
  for(const tab of panel.querySelectorAll('[data-pattern]'))tab.setAttribute('aria-pressed',String(button===tab));
  panel.querySelector('.pattern-current').innerHTML=frontierTactics(button.dataset.pattern);
});
function pvePage(key,part){
  const mode=key==='archive'?'clash2':key==='all'||pveModes.has(key)?key:'frontier';
  const {name,groups}=bossMode(mode);
  const common=groups.find(g=>g.id==='common');
  const section=mode==='all'?'':groups.find(g=>g.id===part)?.id||(key==='frontier'?'':common?.id)||'';
  const active=yes=>yes?' aria-current="page"':'';
  const bosses=mode==='all'?[]:groups.filter(g=>g.art),selected=groups.find(g=>g.id===section);
  const rows=selected?selected.rows:groups.flatMap(g=>g.rows);
  const label=section==='common'?'프론티어 공통':selected?.name||(mode==='clash'?'대충돌 전체':name);
  const modeLink=(key,title)=>`<a href="#all/pve/${key}"${active(mode===key)}>${title}</a>`;
  return `<section class="guide-list pve-page" data-mode="${mode}" data-section="${section}" data-label="${esc(label)}">
    ${filmBanner('pve')}
    <nav class="pve-modes" aria-label="보스 콘텐츠">
      ${menuBack('pve')}
      ${modeLink('frontier','프론티어')}${modeLink('clash','<span>차원 </span>대충돌')}${modeLink('clash2','<span>차원 </span>대충돌 2.0')}${modeLink('abyss','심해 대격돌')}
    </nav>
    ${mode==='clash2'?`<nav class="clash2-picks" aria-label="차원 대충돌 2.0 보스별 공략">
      <a href="#all/pve/clash2"${active(!section)}>전체 <small>${pveCount(groups)}편</small></a>
      ${groups.map(g=>`<a href="#all/pve/clash2/${g.id}"${active(section===g.id)}>${esc(g.name)} <small>${g.rows.length}편</small></a>`).join('')}
    </nav>`:''}
    <div class="r-sections">
    ${bosses.length?`<nav class="pve-portraits" aria-label="${name} 보스별 공략">
      <a href="#all/pve/${mode}${common?'/common':''}"${active(common?section===common.id:!section)}><span class="orb plain">${svg('list')}</span><span>${common?'공통':'전체'}</span><small>${common?common.rows.length:pveCount(groups)}편</small></a>
      ${bosses.map(g=>`<a href="#all/pve/${mode}/${g.id}"${active(section===g.id)}><span class="orb">${guideImage('bosses/'+g.art+'.webp',true)}</span><span>${esc(g.name)}</span><small>${g.rows.length?g.rows.length+"편":"준비 중"}</small></a>`).join('')}
    </nav>`:''}
    <div class="r-reading">
    <div class="r-top"><h3><span class="boss-name">${esc(label)}</span><span class="boss-total">${rows.filter(g=>!onlyBossGuides||(!g.memo&&!g.stat)).length+"편"}</span></h3>
      ${groups.some(g=>g.rows.some(row=>row.memo||row.stat))?`<button data-only aria-pressed="${onlyBossGuides}" title="일반 탭 후기와 순위 통계 제외"><span>✓</span>공략만</button>`:'<button data-only hidden aria-pressed="false"></button>'}
      <button data-seek aria-expanded="false" aria-label="${name} 공략 검색">${svg('find')}${svg('cross')}</button>
    </div>
    <label class="pve-find" hidden>${svg('find')}<input type="search" aria-label="${name} 전체 검색" placeholder="${name} 전체에서 보스명·조건 검색" maxlength="50" autocomplete="off"></label>
    ${mode==='frontier'?frontierGuide(section):''}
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
      // A star selects a marked letter, even if a boss guide names that apostle.
      if(text.includes('*'))continue;
      const specific=text.replace(/보스|pve|피브이이|심화|숙련자|뉴비|전투|공략/gi,' ');
      const key=clean(specific);
      if((key.length>=2||key==='덱')&&!['프티','프론티어','심해','심해대격돌','대충돌','차원대충돌'].includes(key)){
        const words=guideWords(specific);
        found.push(...set.rows.filter(g=>bossMatch(g,words)));
      }
      continue;
    }
    // A team query must not match across chapter boundaries such as "02편 · 성물".
    if(normalizeTeam(clean(text))==='덱')continue;
    const term=clean(text).replace(id==='treasure'?/사도별|사도|애장품|편지|영상|공통|기록소/g:/뉴비|성장|길라잡이|연재|공략/g,'');
    if(!term)continue;
    for(const g of set.rows){
      const name=clean(g.short);
      if((name===term||term.length>=2&&matchesWords(g.short,term))&&(!text.includes('*')||(g.sourceName||g.short).includes('*')))found.push(g);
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
  const showing=new Set(hits.filter(h=>h.event).map(h=>h.event.split('-')[0]));
  for(const post of lounge?.updates||[]){
    if(showing.has(post.id)||!matches('업데이트',post.kind,post.kind==='공지'?'공지사항':'',post.title,post.date))continue;
    hits.push({type:'news',label:post.kind,title:post.title,info:post.date.replaceAll('-','.')+' · 공식 라운지',
      art:svg('note'),url:loungeLink(post.id)});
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
// Apostles share the search field with guides. Only resolve a full name or
// a known nickname, so a partial guide query can still be narrowed normally.
const heroIndex=new Map(),heroList=[];
for(const [name,slug,race,type,line,role,favorite,likes,dislikes,aliases,reroll] of window.guideApostles||[]){
  const hero={name,slug,race,type,line,role,favorite,likes,dislikes,reroll,searchNames:[],base:name.split('(')[0]};
  heroList.push(hero);
  for(const alias of aliases)if(!heroIndex.has(clean(alias)))heroIndex.set(clean(alias),hero);
  heroIndex.set(clean(name),hero);
}
// Strip particles only after identifying a full, known name. Names with
// variants take precedence and unrelated search terms stay untouched.
const intents={
  food:/^(?:음식(?:취향표?|추천|뭐야)?|최애(?:음식|요리|선물|메뉴|가뭐야)?|호감도(?:음식|선물|작)?|선호(?:도|음식)|취향|연회장|요리|간식|선물(?:추천)?|밥|좋아하는(?:음식|요리|거|선물|것|메뉴)|(?:뭐|뭘)(?:먹어|먹지|먹음|먹이면돼|줘야돼|줘야해|좋아해|좋아함|좋아하지|줘|줄까))$/,
  dislike:/^(?:싫어하는(?:음식|요리|거|것|선물)|기피음식|비선호(?:음식)?|싫어함|뭐싫어해|뭘싫어해)$/,
  skill:/^(?:스킬(?:정보|효과|표|어사이드)?|어사이드(?:스킬)?|스작|패시브|저학년(?:스킬)?|고학년(?:스킬)?)$/,
  story:/^(?:스토리(?:맵|순서)?|이야기|에피소드)$/,
  recommend:/^(?:추천(?:표)?|리세(?:마라)?(?:추천)?)$/,
  team:/^(?:추천)?(?:조합|덱|편성)(?:추천)?$/,
  rates:/^(?:픽률|사용률)$/,
  profile:/^(?:공략|정보|성격|종족|포지션)$/
};
const heroNames=[...heroIndex.keys()].filter(Boolean).sort((a,b)=>b.length-a.length);
function findHero(q){
  if(heroIndex.has(q))return {hero:heroIndex.get(q)};
  const key=q.replace(/^사도/,'');
  if(heroIndex.has(key))return {hero:heroIndex.get(key)};
  for(const name of heroNames){
    const prefix=key.startsWith(name);
    if(!prefix&&!key.endsWith(name))continue;
    const rest=prefix?key.slice(name.length).replace(/^(?:에게|한테|의|가|이(?!야기)|은|는|를|을)/,''):key.slice(0,-name.length);
    const topic=rest.replace(/^(?:제일|가장)/,'')
      .replace(/(?:좀)?(?:알려줘|알려주세요|알려주라|이뭐야|가뭐야|좀|요)$/,'');
    const intent=Object.keys(intents).find(id=>intents[id].test(topic));
    if(intent)return {hero:heroIndex.get(name),intent,topic};
  }
  return {};
}
function heroOptions(list,topic=''){
  if(!list.length)return '';
  return `<div class="hero-options">${list.map(h=>`<button type="button" data-hero-name="${esc(h.name)}" data-hero-topic="${esc(topic)}">${esc(h.name)}${svg('next')}</button>`).join('')}</div>`;
}
function heroResult(hero,q,intent,topic){
  if(!hero){
    if(q.length<2)return '';
    return heroOptions(heroList.filter(h=>initialQuery(q)?initials(clean(h.name)).startsWith(q):clean(h.name).startsWith(q)).slice(0,6));
  }
  const {name,slug,race,type,line,role,favorite,likes,dislikes,reroll}=hero;
  const pick=byId.get('pick'),recommend=byId.get('recommend'),story=byId.get('story-map'),food=byId.get('food-web');
  const skill=pick&&/^[a-z0-9-]+$/.test(slug)?pick.url+'apostle/'+slug+'.html':pick?.url;
  const link=(url,label)=>url?`<a ${ext(url)}>${esc(label)}${svg('out')}</a>`:'';
  const others=heroList.filter(h=>h!==hero&&h.base===hero.base);
  const actions={
    skill:link(skill,'스킬·어사이드'),
    recommend:link(recommend&&recommend.url+(reroll?'#'+reroll:''),'리세 추천표'),
    story:link(story?.url,'스토리맵')
  };
  const showFood=!intent||intent==='food'||intent==='dislike';
  const tastes=[['최애',favorite],['좋아함',likes],['싫어함',dislikes]];
  if(intent==='dislike')tastes.unshift(tastes.pop());
  const table=`<dl>${tastes.map(([title,items])=>`<div><dt>${title}</dt><dd>${esc(items)}</dd></div>`).join('')}</dl>`;
  const sources=`<small>자료 ${link(food?.url,'연회장 음식 검색')} ${link(pick?.url,'트릭컬 사도 가이드')}</small>`;
  let primary=actions[intent]||'';
  if(intent==='team'||intent==='rates'){
    const season=recordModule?.snapshot();
    const rate=season?.top.find(p=>p.name===name);
    const lineIndex=season?.rows.findIndex(row=>row.includes(name));
    const detail=intent==='team'?(lineIndex>=0?'인기 조합 · '+['전열','중열','후열'][lineIndex]:'인기 조합에 없음'):
      rate?'픽률 '+rate.rate+'%':'픽률 TOP 3에 없음';
    const title=intent==='team'?'인기 조합':'픽률 TOP 3';
    primary=`<button type="button" data-home-record="${intent}">${season?esc(season.title)+' · '+detail:title+' 보기'}${svg('next')}</button>`;
  }
  return `<section class="hero-guide" aria-labelledby="hero-title">
    <div class="hero-name"><h3 id="hero-title" tabindex="-1">${esc(name)}</h3><span>${[race,type,line,role].map(esc).join(' · ')}</span></div>
    ${primary?`<div class="hero-focus">${primary}</div>`:''}
    ${showFood?table:''}
    ${heroOptions(others,topic)}
    <div class="hero-links">${Object.entries(actions).filter(([id])=>id!==intent).map(([,html])=>html).join('')}</div>
    ${showFood?sources:`<details class="hero-food"><summary>음식 취향 보기</summary>${table}${sources}</details>`}
  </section>`;
}
content.addEventListener('click',e=>{
  const choice=e.target.closest('[data-hero-name]');
  if(!choice)return;
  query.value=[choice.dataset.heroName,choice.dataset.heroTopic].filter(Boolean).join(' ');
  queryHash=location.hash;
  render(false,true);
  content.querySelector('#hero-title')?.focus({preventScroll:true});
});

// Only whole queries get a shortcut. A boss name or difficulty still narrows the posts.
const searchDestinations=new Map();
for(const [aliases,title,href,hint] of [
  ['프티 프론티어 엘리아스프론티어','프론티어 공략 모음','#all/pve/frontier','보스별 패턴 · 마그맛 공략'],
  ['대충돌 차원대충돌','차원 대충돌 공략','#all/pve/clash','보스별 공략'],
  ['대충돌20 차원대충돌20','차원 대충돌 2.0 공략','#all/pve/clash2','보스별 공략'],
  ['리세 리세마라 리세가이드','리세 가이드','#begin','손리세 · 매크로 · 사도 추천'],
  ['뉴비 뉴비가이드 뉴비필독 뉴비필독가이드 초보가이드 입문가이드 튜토리얼','뉴비 필독 가이드','#begin','리세부터 일일 숙제까지'],
  ['테극 테마극장','테마극장 기록','#all/archive/theater','연차별 모음집 · 사도별 기록'],
  ...contentMenus.map(m=>[clean(m.name),m.name+' 공략',contentPath(m.id),'콘텐츠별 공략'])
]){
  for(const alias of aliases.split(' '))searchDestinations.set(alias,{title,href,hint});
}
function searchDestination(q){
  const target=searchDestinations.get(q);
  return target?`<a class="feature-row search-destination" href="${esc(target.href)}">
    <span class="feature-icon">${svg('list')}</span><span class="feature-copy"><strong>${esc(target.title)}</strong>
    <span><b>바로가기</b>${esc(target.hint)}</span></span>${svg('next')}</a>`:'';
}
// Join accidental spaces, then recover known words without guessing at unknown fragments.
// Keep full names (including variants), boss codes and initials as single search terms.
const normalizeTeam=s=>s.replace(/조합|편성/g,'덱');
const guideVocabulary=new Set([...heroNames,...bossKeys.keys(),...searchDestinations.keys(),
  ...Object.values(topics).flatMap(label=>label.split(/\s+/)),'덱','인기',
  '마그맛','마그맛1','마그맛2','추천','전투','뉴비','심화','공통','숙련자','픽업','보드','스킬','어사이드',
  ...[...searchableGuides,...catalog.bosses,...catalog.chapters].flatMap(g=>(g.title+' '+(g.tags||'')).split(/[^\p{L}\p{N}]+/u))
].map(word=>normalizeTeam(clean(word))).filter(t=>t==='덱'||(t.length>=2&&!/^\d+$/.test(t))));
const guideTitles=new Set(searchableGuides.map(g=>normalizeTeam(clean(g.title))));
function guideWords(text){
  const q=normalizeTeam(clean(text));
  if(!q)return [];
  if(heroIndex.has(q)||bossKeys.has(q)||initialQuery(q)||/^마그맛[12]$/.test(q))return [q];
  // Prefer the longest known prefix with a complete suffix. Bound the work by the input length.
  const parts=new Map([[q.length,[]]]);
  for(let i=q.length-1;i>=0;i--){
    for(const [end,tail] of parts){
      if(i===0&&end===q.length)continue;
      const word=q.slice(i,end);
      if(guideVocabulary.has(word)){
        parts.set(i,[word,...tail]);
        break;
      }
    }
  }
  if(parts.has(0))return parts.get(0);
  if(guideTitles.has(q))return [q];
  return text.split(/\s+/).map(t=>normalizeTeam(clean(t))).filter(Boolean);
}
// A nickname and the corresponding full name must also find each other's articles.
for(const word of heroNames){
  const hero=heroIndex.get(word);
  if(word.length>=2||word===clean(hero.name))hero.searchNames.push(word);
}
function guideWordMatches(field,word,normalized=false){
  if(initialQuery(word))return matchesWords(field,word);
  const text=normalized?field:clean(field);
  if(word.includes('덱'))return normalizeTeam(text).includes(word);
  const names=heroIndex.get(word)?.searchNames;
  return names?names.some(t=>text.includes(t)):text.includes(word);
}
function results(text){
  text=normalizeMagma(text);
  const raw=clean(text),{hero,intent,topic}=text.includes('*')?{}:findHero(raw);
  const profile=heroResult(hero,raw,intent,topic);
  if(hero)text=[hero.name,intent==='team'?'덱':topic].filter(Boolean).join(' ');
  const q=clean(text);
  const cardQuestion=q==='카강'||/카드/.test(q)&&/(업글|업그레이드|강화|레벨|렙작|뭐|뭘|올려|올리|올릴|올려야)/.test(q);
  const tokens=guideWords(text);
  const found = searchableGuides.filter(g=>tokens.length&&tokens.every(t=>initialQuery(t)?
    [g,inlineLinks.get(g.id)].some(row=>row&&(matchesWords(row.title,t)||matchesWords(row.tags||'',t))):
    guideWordMatches(terms.get(g.id),t,true)));
  const shortcut=searchDestination(q);
  const primary=/^(트릭컬)?(초반)?(침략)?(덱추천기?|추천덱|6인팟|6인파티|덱짜기)$/.test(q)||q==='침략덱'?'invasion-party':
    /^(장비|장비육성|장비강화|장비랭크|랭크작)$/.test(q)?'rank':'';
  const leadGuide=byId.get(primary);
  if(leadGuide&&!found.includes(leadGuide))found.push(leadGuide);
  const card=byId.get('card-level');
  if(cardQuestion&&card&&!found.includes(card))found.push(card);
  const parts=matchParts(text==='시온 더 다크불릿'?'시온':text);
  const shown=new Set(parts.map(g=>g.parent));
  found.push(...parts);
  const featured=new Set();
  for(const [id,entry] of Object.entries(catalog.studyUpdates||{})){
    const lead=byId.get(entry.lead);
    if(lead&&!sourceKind(lead)&&found.includes(lead)&&found.some(g=>g.id===id))featured.add(lead);
  }
  const needle=normalizeTeam(q);
  const score=g=>{
    if(g===leadGuide)return -2;
    if(featured.has(g))return -1;
    if(cardQuestion&&g===card)return -1;
    const title=initialQuery(q)?initials(clean(g.title)):normalizeTeam(clean(g.title));
    if(title===needle)return 0;
    if(title.startsWith(needle)||(hero&&!intent&&hero.searchNames.some(name=>title.startsWith(name))))return 1;
    if(title.includes(needle)||tokens.every(t=>guideWordMatches(g.title,t)))return 2;
    if(hero&&guideWordMatches(g.title,clean(hero.name)))return 3;
    return 4;
  };
  // Relevance takes priority in search only. Break ties by the original publication date.
  const scores=new Map(found.map(g=>[g,score(g)]));
  found.sort((a,b)=>scores.get(a)-scores.get(b)||newestFirst(a,b));
  const channels=official.filter(c=>q&&matchesWords(c.title+' '+c.icon,q));
  // News and event titles use their own wording, not the guide synonyms.
  const features=homeMatches(q,text.split(/\s+/).map(clean).filter(Boolean)).filter(hit=>!hit.record||hit.record!==intent);
  const news=features.filter(hit=>hit.type==='news'||hit.type==='schedule');
  const records=features.filter(hit=>hit.type==='battle');
  const total=features.length+found.length+channels.length+(profile?1:0)+(shortcut?1:0);
  $('#status').textContent='검색 결과 '+total+'개';
  return heading('검색 결과',total,'find',found.some(g=>g.parent!=='pve'))+(total?
    shortcut+profile+
    (primary==='rank'&&leadGuide?'<h3 class="search-section">장비 육성</h3>':
     found.length&&news.length?'<h3 class="search-section">공략</h3>':'')+
    found.map(g=>item(g,0,'index',!shown.has(g.id))).join('')+
    records.map(featureRow).join('')+
    (news.length?'<h3 class="search-section">공식 소식 · 일정</h3>'+news.map(featureRow).join(''):'')+
    (channels.length?group('공식 사이트',channels.map(c=>`<a class="simple" ${ext(c.url)}>${svg(c.icon)}${esc(c.title)}${svg('out')}</a>`).join('')):''):
    empty('검색 결과가 없어요','짧은 단어로 다시 찾아보세요.','전체 공략 보기'));
}
function empty(title,msg,label,to='#all'){
  return `<div class="empty">${svg(label==='공략 둘러보기'?'mark':'find')}<h3>${title}</h3><p>${msg}</p><a href="${esc(to)}">${esc(label)}</a></div>`;
}
// The directory card and its destination share a still. Keep the separate
// home-page illustrations defined in the catalog.
function guideArt(group){
  if(group.id==='archive')return './art/'+group.cover+'.webp?v=2';
  if(group.id==='contents')return './art/'+group.cover;
  return './art/'+(['newbie','advanced'].includes(group.id)?'scenes/'+group.id:group.cover)+'.webp';
}
// Start decoding the directory covers on intent, before a click commits the turn.
// A visitor staying on Home shouldn't have to fetch the directory on load.
let coversWarmed=false;
function warmDirectory(e){
  if(coversWarmed||!e.target.closest('a[href="#all"]')||navigator.connection?.saveData)return;
  coversWarmed=true;
  if(content.querySelector('.guide-covers'))return;
  for(const group of audiences.values()){
    const img=new Image();
    img.decoding='async';
    img.src=guideArt(group);
    img.decode?.().catch(()=>{});
  }
}
for(const event of ['pointerover','focusin'])tabs.addEventListener(event,warmDirectory,{passive:true});
function directoryCount(id){
  if(id==='archive')return archiveEntries.length;
  if(id==='pve')return pveCount([...pveModes.values()].flatMap(m=>m.groups));
  if(id==='contents')return contentMenus.reduce((n,m)=>n+m.rows.length,0);
  return forAudience(id).length;
}
function filmBanner(id,selection){
  const g=audiences.get(id);
  const count=directoryCount(id);
  const replay=id==='pve'?'clasp-replay':'scene-replay';
  const alt=id==='pve'?'주먹을 맞대는 에르핀(왕도)과 흑뉴아':'';
  return `<div class="film-banner" data-film="${id}">
    <div class="heading film-frame">
      <div class="film-art"><img src="${guideArt(g)}" alt="${alt}"></div>
      <div class="film-title"${selection||id==='pve'?' data-total':''}>
        <div><h2>${esc(g.name)}</h2><span class="r-count">${count}편</span></div>
        <p>${selection?esc(selection.label)+' · '+selection.count+'편':esc(g.caption)}</p>
      </div>
      ${id==='contents'||id==='external'?'':`<button type="button" class="film-play ${replay}" aria-label="${esc(g.name)} 진입 연출 다시 보기" title="연출 보기">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3Q4 1 6 2L17 9Q18.5 10 17 11L6 18Q4 19 4 17Z"/></svg>
      </button>`}
    </div>
  </div>`;
}

function guideCovers(topic,audience,counts=arrivalCounts(newGuides())){
  const compact=Boolean(topic||audience);
  const current=audience||(topic==='external'?'external':'');
  const card=id=>{
    const external=id==='external';
    const g=audiences.get(id);
    const active=current===id;
    const keep=topic&&topic!=='external'&&id!=='contents'&&id!=='archive'&&forAudience(id).some(guide=>hasTopic(guide,topic));
    const href=active?'#all':external?'#topic/external':listRoute(keep?topic:'',id);
    const total=compact?'':directoryCount(id)+'편';
    const count=total?`<span class="cover-count">${total}</span>`:'';
    const caption=id==='contents'?contentMenus.map(m=>`<span>${esc(m.name)}</span>`).join(''):
      id==='common'||id==='archive'?esc(g.caption).replace(/( · [^·]+)$/,'<span class="long-label">$1</span>'):esc(g.caption);
    const title=compact?esc(g.label):['common','external'].includes(id)?'<span>'+esc(g.label)+'<span class="long-label"> 자료</span></span>':esc(g.name);
    const added=counts.get(id)||0;
    const baseLabel=esc(g.name)+(total?' '+total:'')+(active?' 접기':'');
    return `<a class="cover-choice ${g.picture}" data-cover="${id}" href="${href}"
        aria-label="${baseLabel}${added?' 새 공략 '+added+'편':''}" data-base-label="${baseLabel}" ${active?'aria-current="page"':''}>
        <span class="cover-photo"><img src="${guideArt(g)}" alt="" decoding="async"></span>
        <span class="cover-copy"><strong>${title}${count}</strong>${compact?'':`<span>${caption}</span>`}</span>
        ${arrivalBadge(id,added)}<span class="cover-arrow">${svg('next')}</span>
      </a>`;
  };
  const back=`<a class="directory-back" href="#all" aria-label="전체 분류로 돌아가기">${svg('next')}전체</a>`;
  const sections=directorySections.map(({title,ids})=>{
    const cards=ids.map(card).join('');
    return compact?cards:`<div class="directory-pair" role="group" aria-label="${title}"><h3>${title}</h3>${cards}</div>`;
  }).join('');
  return `<nav class="guide-covers ${compact?'compact':'expanded'}" aria-label="공략 분류">${compact?back:''}${sections}</nav>`;
}
// A guide has one home in its submenu, even when it matches several search filters.
// The home syllabus and saved links continue to resolve the original IDs.
function subjectMenus(id,headings,classify){
  const pool=forAudience(id);
  return headings.map(([key,name])=>({
    id:key,name,rows:pool.filter(g=>classify(g)===key)
  })).filter(m=>m.rows.length);
}
const advancedMenus=subjectMenus('advanced',[
  ['board','보드·어사이드'],['growth','육성·재화'],['battle','사도·전투 분석']
],g=>{
  if(/보드|어사이드/.test(g.title))return 'board';
  return g.topics.some(t=>t==='growth'||t==='money')?'growth':'battle';
});
const commonMenus=subjectMenus('common',[
  ['daily','일일 숙제'],['money','재화·상점'],['tools','편의 도구'],
  ['pc','PC 클라이언트'],['story','스토리']
],g=>{
  if(g.id==='daily-shop')return 'money';
  return ['pc','story','daily','tools','money'].find(t=>g.topics.includes(t))||'tools';
});
const externalMenus=[
  ['tools','외부 도구'],['posts','외부 글'],['docs','외부 문서'],['video','외부 영상'],['sites','외부 사이트']
].map(([id,name])=>({id,name,rows:forAudience('external').filter(g=>sourceKind(g)===name)})).filter(m=>m.rows.length);
const submenus=new Map([
  ['advanced',advancedMenus],['common',commonMenus],
  ['contents',contentMenus],['archive',archiveMenus],['external',externalMenus],
  ['pve',Array.from(pveModes,([id,m])=>({id,name:m.name,rows:m.groups.flatMap(g=>g.rows)}))]
]);
const menuBadgeKey=(id,key)=>(id==='contents'?'activity':id)+'-'+key;
const menuBadges=new Map();
for(const [id,menus] of submenus){
  for(const m of menus){
    // Keep the existing keys for the small tabs as well as the illustrated index.
    const key=menuBadgeKey(id,m.id);
    for(const g of m.rows){
      if(!menuBadges.has(g.id))menuBadges.set(g.id,[]);
      menuBadges.get(g.id).push(key);
    }
  }
}
const menuPath=id=>id==='external'?'#topic/external':'#all/'+id;
const menuBack=id=>id==='newbie'?`<a class="menu-back" href="#all/newbie" aria-label="뉴비 가이드순으로 보기">${svg('next')}가이드</a>`:
  `<a class="menu-back" href="${menuPath(id)}" aria-label="${esc(audiences.get(id).name)} 하위 메뉴로 돌아가기">${svg('next')}분류</a>`;
const menuImages={
  advanced:{board:'board/crit',growth:'directory/provisions',battle:'directory/duel'},
  common:{daily:'guides/tasks',money:'guides/currency',tools:'directory/console',pc:'directory/pc',story:'directory/tale'},
  contents:{arena:'guides/arena',adventure:'directory/expedition',playground:'guides/playground',minigame:'guides/minigame',
    clone:'guides/clone',garden:'directory/kyarot',farm:'directory/meadow',headquarters:'guides/headquarters'},
  archive:{theater:'directory/stage',event:'directory/festival',apostle:'directory/friends',letters:'directory/letters',checklist:'directory/checklist'},
  external:{tools:'directory/links',posts:'directory/pc'},
  pve:{frontier:'bosses/r41',clash:'bosses/cerberus',clash2:'bosses/cover',abyss:'guides/abyss'}
};
// Resolve once per article. Keep URLs local and independent of reader-data,
// so even a new video-only post has a thumbnail on the first render.
const articleCovers=new Map();
for(const [id,menus] of submenus){
  for(const menu of menus){
    const cover=menuImages[id]?.[menu.id];
    if(cover)for(const g of menu.rows)articleCovers.set(g.id,cover);
  }
}
for(const {groups} of pveModes.values()){
  for(const group of groups)if(group.art){
    for(const g of group.rows)articleCovers.set(g.id,'bosses/'+group.art);
  }
}
const topicCovers={
  start:'guides/beginner',daily:'guides/tasks',story:'guides/story',hero:'guides/pick',
  growth:'guides/level',battle:'guides/artifact',base:'guides/headquarters',
  money:'guides/currency',tools:'guides/utilities',pc:'guides/adventure'
};
function namedPortraits(g){
  // A free-text tag may mention counters or unrelated search terms.
  // Use complete names and known aliases in the displayed title only.
  const title=g.short||g.title;
  if(!title)return [];
  if(g.parent==='treasure'){
    const hero=heroIndex.get(clean(title));
    return hero?[hero.slug]:[];
  }
  if(/안\s*쓰|없이|제외|뺀\s|빼고|미사용/.test(title))return [];
  const names=new Set();
  const text=title.replace(/마에스트로\s+2호/g,'마에스트로2호').replace(/시온\s+더\s+다크불릿/g,'시온더다크불릿');
  for(const word of text.match(/[가-힣a-zA-Z0-9]+(?:\([가-힣a-zA-Z0-9]+\)[가-힣]*)?/g)||[]){
    const token=clean(word);
    const base=token.replace(/(?:이만|으로|에게|한테|이랑|에서|의|가|이|는|은|을|를|과|와|로|랑|만|도|a[0-9]+)$/,'');
    const name=heroIndex.has(token)?token:base;
    const hero=heroIndex.get(name);
    if(hero&&name.length>=2&&name!=='캐시')names.add(hero.slug);
    if(names.size===2)break;
  }
  return [...names];
}
function subjectCover(g){
  if(g.parent==='level')return 'guides/level';
  if(g.parent==='treasure')return 'guides/treasure';
  if(/생산 랩/.test(g.title))return 'lab';
  const menu=articleCovers.get(g.id);
  if(menu&&(g.audience==='pve'||g.audience==='contents'||g.archiveGroup))return menu;
  if(/패키지/.test(g.title))return 'shortcuts/package';
  if(/보드|황크/.test(g.title))return 'guides/board';
  if(/왕사탕|도시락/.test(g.title))return 'guides/lunch';
  if(/스펠|카드 강화/.test(g.title))return 'guides/spell';
  if(/침략/.test(g.title))return 'invasion-party';
  return menu||topicCovers[g.topics?.[0]];
}
function guideImage(src,portrait=false){
  const attrs=portrait?'width="84" height="84"':'loading="lazy" decoding="async"';
  if(src==='bosses/crayon-frontier.webp'){
    return `<picture class="${portrait?'':'guide-art '}frontier-crayon"><img src="./art/${src}?v=2" alt="" ${attrs}${portrait?'':' data-preview'}></picture>`;
  }
  return `<img ${portrait?'':'class="guide-art" data-preview '}src="./art/${esc(src)}" alt="" ${attrs}>`;
}
const previewCache=new WeakMap();
function guidePreview(entry){
  const g=byId.get(entry.id)||entry;
  if(g.imageX!=null)return illustration(g);
  if(previewCache.has(g))return previewCache.get(g);
  const preset=supplementArt.get(g.id)||listArt.get(g.id)||theaterArt(g);
  const shortcut=shortcutArt[g.id]?.file;
  if(g.inline&&!preset&&!shortcut&&byId.has(g.parent))return guidePreview(byId.get(g.parent));
  // The Frontier boss and the playable apostle share a name.
  const portraits=preset||shortcut||g.bossArt==='uros'?[]:namedPortraits(g);
  let html;
  if(portraits.length){
    const faces=portraits.map(slug=>`<img src="./party/portraits/${esc(slug)}.webp" alt="" loading="lazy" decoding="async">`);
    html=`<span class="guide-art guide-cast" aria-hidden="true">${faces.join('')}</span>`;
  }else{
    const art=preset||subjectCover(g)||'guides/beginner';
    const src=shortcut?'shortcuts/'+shortcut:art+'.webp'+(art==='archive'?'?v=2':art==='guides/board'?'?v=49':'');
    html=guideImage(src);
  }
  previewCache.set(g,html);
  return html;
}
const menuHints={
  advanced:{board:'황크 효율 · 치명타 배분',growth:'랭크작 · 왕사탕 도시락',battle:'공격력 감소 · 생존 비교'},
  common:{daily:'매일 챙길 보상과 할 일',money:'엘리프 · 골드 · 패키지',tools:'스킬 비교 · 침략 도우미',pc:'화면 멈춤 · 바로 실행',story:'스토리맵 제작자 안내'},
  pve:{frontier:'흑뉴아 · MEOW · 니펠',clash:'크르브르스 · 릴1리',clash2:'냥만 타워 · 흑화 영춘',abyss:'조합 · 운영 · 아티팩트'},
  external:{tools:'음식 검색 · 계산기 · 지도',posts:'PC 클라이언트 안내'}
};
function submenuPage(id,menus){
  const counts=arrivalCounts(newGuides());
  const group=audiences.get(id);
  const covers=id==='external'?guideCovers('external','',counts):guideCovers('',id,counts);
  const title={contents:'콘텐츠 선택',archive:'기록 선택',pve:'보스 콘텐츠 선택',external:'자료 선택'}[id]||'주제 선택';
  const cards=menus.map(m=>{
    const art=menuImages[id][m.id];
    const hint=menuHints[id]?.[m.id];
    const src=art?'./art/'+art+'.webp':guideArt(group);
    const badge=menuBadgeKey(id,m.id);
    const path='#all/'+id+'/'+m.id;
    return `<a class="menu-entry" href="${path}" data-section="${m.id}">
      <img src="${src}" alt="" decoding="async" width="92" height="60">
      <span class="menu-text"><strong>${esc(m.name)}</strong> <small>${m.rows.length}편</small>${hint?`<span>${esc(hint)}</span>`:''}</span>
      ${arrivalBadge(badge,counts.get(badge))}${svg('next')}
    </a>`;
  }).join('');
  return covers+`<section class="guide-list menu-page${id==='pve'?' pve-page':''}">
    ${filmBanner(id)}
    <div class="menu-heading"><h3>${svg('mark')}${title}</h3>
      <a href="#all/${id}/all">전체 보기${svg('next')}</a>
    </div>
    <nav class="menu-items" data-menu="${id}" aria-label="${esc(group.name+' '+title)}">${cards}</nav>
  </section>`;
}
// The Newbie directory has its own reading order. Keep the complete syllabus
// and the date-sorted list independent, using each guide's original ID.
const starterSections=[
  {id:'start',name:'리세·사도',ids:['macro','manual','pick','invasion-party']},
  {id:'basics',name:'성장·재화',ids:['level','currency','tips']},
  {id:'board',name:'보드·카드',ids:['board','board-route','card-level']}
];
const starterHints={
  macro:'스크립트 설치부터 실행까지',manual:'직접 리세하는 순서와 이륙 기준',
  'invasion-party':'보유 사도로 첫 6인 파티 짜기',
  level:'첫날부터 침략 40지 이후까지',currency:'골드와 사탕은 어디에 쓸까?',
  tips:'던전과 보드 개방 전 주의할 점',board:'황크 효과와 관문별 비용',
  'board-route':'1관에서 2관까지 투자 순서', 'card-level':'와일드카드를 먼저 쓸 곳'
};
function starterPage(){
  const pool=forAudience('newbie');
  const sections=starterSections.map(s=>({...s,rows:[]}));
  for(const g of pool){
    // Place newly published guides even when they have no explicit order.
    const key=g.topics.includes('start')?'start':/보드|카드/.test(g.title)?'board':'basics';
    const section=sections.find(s=>s.ids.includes(g.id))||sections.find(s=>s.id===key);
    section.rows.push(g);
  }
  const shown=sections.filter(s=>s.rows.length);
  const links=shown.map((s,i)=>`<button type="button" data-jump="starter-${s.id}"${i?'':' aria-current="location"'}>${esc(s.name)}</button>`);
  const chapters=shown.map((s,i)=>{
    const order=g=>s.ids.includes(g.id)?s.ids.indexOf(g.id):s.ids.length;
    s.rows.sort((a,b)=>order(a)-order(b)||newestFirst(a,b));
    return `<section id="starter-${s.id}" class="starter-chapter shade-${i%5}" tabindex="-1">
      <div class="starter-heading"><h3><b>${String(i+1).padStart(2,'0')}</b>${esc(s.name)}</h3><small>${s.rows.length}편</small></div>
      <div class="starter-cards">${s.rows.map(g=>item(g,0,'lesson')).join('')}</div>
    </section>`;
  });
  return guideCovers('','newbie')+`<section class="guide-list starter-guide">
    ${filmBanner('newbie')}
    <nav class="starter-nav" aria-label="뉴비 공략 주제">${links.join('')}
      <a href="#all/newbie/all" aria-label="최신순 목록과 주제 필터">${svg('clock')}최신순</a>
    </nav>
    ${chapters.join('')}
  </section>`;
}
// Directory entry and list views have separate URLs. A deep link opens the list
// without briefly constructing or displaying the other groups' rows.
function directoryPage(id,key='',part=''){
  if(id==='newbie'&&!key)return starterPage();
  const menus=submenus.get(id);
  if(!menus)return all('',id,key,part);
  const chosen=menus.find(m=>m.id===key);
  if(!chosen&&key!=='all')return submenuPage(id,menus);
  if(id==='pve'||id==='archive'||id==='contents')return all('',id,key,part);
  if(!chosen)return id==='external'?all('external'):all('',id);
  const external=id==='external';
  const covers=external?guideCovers('external',''):guideCovers('',id);
  const rows=guideRows([...chosen.rows].sort(newestFirst),external?'index':'subject');
  return covers+`<section class="guide-list">
    ${filmBanner(id,{label:chosen.name,count:chosen.rows.length})}
    ${listBar('','',id)}${external?externalNote:''}${rows}
  </section>`;
}
const externalNote='<p class="guide-hint">다른 사이트에서 제공하는 자료예요. 최신 정보는 각 출처에서 확인해 주세요.</p>';
function contentPage(current){
  const selected=contentMenus.find(m=>m.id===current);
  const counts=arrivalCounts(newGuides());
  const entries=(selected?[selected]:contentMenus)
    .map(m=>({...m,rows:[...m.rows].sort(newestFirst)})).sort(newestGroup);
  const tab=(id,label)=>`<a data-topic="${id}" href="${contentPath(id||'all')}"${id===(selected?.id||'')?' aria-current="page"':''}>${esc(label)}${arrivalBadge('activity-'+id,counts.get('activity-'+id))}</a>`;
  return guideCovers('','contents',counts)+`<section class="guide-list activity-list">
    ${filmBanner('contents',selected&&{label:selected.name,count:selected.rows.length})}
    ${listBar(`<nav class="jump" id="list-topics" aria-label="콘텐츠 선택">${tab('','전체')}${contentMenus.map(m=>tab(m.id,m.name)).join('')}</nav>`,selected?.name||'전체 콘텐츠','contents')}
    ${entries.map(m=>{
      if(m.rows.length===1)return guideRows(m.rows,'activity');
      return `<section class="activity-set" aria-label="${esc(m.name)}">
        <h3>${labelLink(m.rows[0],'group')} <small>${m.rows.length}편</small></h3>${guideRows(m.rows)}</section>`;
    }).join('')}
  </section>`;
}
// Programme order follows the banners in each annual collection. The same
// event can have several posts (story, dialogue and CG) uploaded months apart.
// Use gallery numbers so older guide IDs and existing bookmarks stay intact.
const theaterPrograms={
  1:{album:3697729,cover:'theater/erpin',order:[
    1547615,399162, 1665168, 1687685,3389345, 399177, 399169,
    357746, 387953, 406132, 436229, 979433
  ],extra:974958},
  2:{album:3787292,cover:'theater/tig-uros',order:[
    1953867, 2012639,2018572, 2328891, 2367184,2374084, 2475268
  ]},
  3:{album:3793394,cover:'theater/silvia-vivi',order:[
    2554665, 2625005, 2669615,2672444, 2714301, 2752481,2794742,
    2882233,2882242,3389051, 3037209,3037181, 3037224,3037197, 3193410, 3082645,
    3538570,3138055,3159287, 3240789, 3318006,3368778, 3362354, 3402346,3367088,
    3444831,3406668, 3530322,3453017, 3536186,3500994, 3572032, 3612045,
    3649652, 3686891, 3742691, 3855863
  ]},
  4:{album:3910004,cover:'theater/yomi',order:[
    3907975, 3939716, 3971460, 4014401, 4055467
  ],extra:3879599}
};
// Link each record to a still by post number. Future posts keep the usual preview
// until an illustration is selected. Annual collections reuse their menu covers.
const theaterStills={
  1547615:'butter-challenge',399162:'butter-cg',1665168:'tig',1687685:'naia-stage',
  3389345:'naia',399177:'selline',399169:'epica',357746:'alice',387953:'leets',
  406132:'picora',436229:'blanchet',979433:'anniversary-endings',974958:'titles',
  1953867:'orr',2012639:'diana-1',2018572:'diana-2',2328891:'scizor',2367184:'mute',
  2374084:'mute-chat',2475268:'uros',
  2554665:'elena',2625005:'miro',2669615:'asana',2672444:'asana-ending',2714301:'beni',
  2752481:'heidi',2794742:'news',2882233:'yomi-walk',2882242:'yomi-garden',3389051:'yomi-cg',
  3037209:'daya',3037181:'daya-letter',3037224:'inkle-book',3037197:'inkle',3193410:'amelia',
  3082645:'delia',3538570:'queen',3138055:'diary',3159287:'queen-cg',3240789:'haley',
  3318006:'aragnia',3368778:'aragnia-cg',3362354:'levi',3402346:'ed',3367088:'ed-cg',
  3444831:'kishya',3406668:'kishya-fans',3530322:'silvia',3453017:'silvia-cg',3536186:'skea',
  3500994:'skea-cg',3572032:'nicole',3612045:'ashur',3649652:'sparrot',3686891:'aurora',
  3742691:'ronnie',3855863:'ui-vivi',
  3907975:'coffe',3939716:'dudu',3971460:'iris',4014401:'murphy',4055467:'crepe',
  3879599:'vote',
};
function theaterArt(g){
  if(g.archiveGroup!=='theater')return;
  const no=galleryNumber(g),program=theaterPrograms[g.theaterYear];
  if(no===program?.album)return program.cover;
  if(theaterStills[no])return 'theater/stills/'+theaterStills[no];
}
const theaterRows=archiveEntries.filter(g=>g.archiveGroup==='theater');
const theaterYears=[...new Set(theaterRows.map(g=>g.theaterYear))].sort((a,b)=>a-b).map(year=>{
  const {album,cover,order=[],extra}=theaterPrograms[year]||{};
  const rank=new Map(order.map((no,i)=>[no,i]));
  const pos=no=>no===album?-1:no===extra?order.length+1:rank.get(no)??order.length;
  // Include new entries immediately even before a curated slot is assigned.
  const rows=theaterRows.filter(g=>g.theaterYear===year)
    .sort((a,b)=>pos(galleryNumber(a))-pos(galleryNumber(b))||newestFirst(b,a));
  return {year,cover,album,rows};
});
// Build groups within a single year. Keep costume names and joint casts distinct.
function theaterSeries(rows){
  const groups=new Map();
  for(const g of rows){
    // The stage diary belongs to the same festival as the Royale story and CG.
    const name=galleryNumber(g)===3138055?'에르핀(왕도)':g.title.match(/^(.+?) (?:· |테마극장 기록$)/)?.[1];
    if(!name||!g.theaterYear)continue;
    const key=g.theaterYear+'-'+name;
    if(!groups.has(key))groups.set(key,{name,year:g.theaterYear,rows:[]});
    groups.get(key).rows.push(g);
  }
  return [...groups.values()].filter(group=>group.rows.length>1);
}
const seriesByPost=new Map();
const programPosts=theaterYears.flatMap(({album,rows})=>rows.filter(g=>galleryNumber(g)!==album));
for(const series of theaterSeries(programPosts)){
  series.badge='theater-set-'+series.year+'-'+galleryNumber(series.rows[0]);
  for(const g of series.rows){
    seriesByPost.set(g.id,series);
    menuBadges.get(g.id).push(series.badge);
  }
}
function seriesCard({name,year,rows,badge},{counts,showYear}){
  return `<details class="theater-set">
    <summary>
      <span class="set-art">${guidePreview(rows[0])}</span>
      <span class="set-info"><strong>${esc(name)}</strong><small>${showYear?year+'년차 · ':''}${rows.length}편</small></span>
      ${arrivalBadge(badge,counts.get(badge))}${svg('next')}
    </summary>
    <div class="set-posts">${guideRows(rows,'archive')}</div>
  </details>`;
}
// Album covers may use a later illustration without changing playback order.
const theaterCoverPost=new Map([
  [1687685,3389345], [2882233,2882242], [3538570,3159287],
  [3318006,3368778], [3402346,3367088], [3530322,3453017]
]);
function theaterPhoto(g,series,counts,pair){
  const no=galleryNumber(g);
  const cover=series?.rows.find(row=>galleryNumber(row)===theaterCoverPost.get(no))||g;
  const name=series?.name||(no===2475268?'우로스':g.title.split(' · ')[0].replace(/ (?:\d+주년 )?테마극장 기록$/,''));
  const cast=namedPortraits({title:name});
  const faces=cast.map(slug=>`<span><img src="./party/portraits/${esc(slug)}.webp" alt="" width="48" height="48" loading="lazy" decoding="async"></span>`).join('');
  const badge=series?arrivalBadge(series.badge,counts.get(series.badge)):revisionStamp(g.id,true);
  const label=cast.length===2?esc(name.replace(/\([^)]+\)/g,'')):
    esc(name).replace(/(\([^)]+\))$/, '<span class="photo-variant">$1</span>');
  const more=series?`<span class="photo-count"><small>${series.rows.length}편</small>${svg('next')}</span>`:'';
  const about=series?series.rows.map(row=>row.title.replace(name+' · ','')).join(' / '):g.title.replace(name+' · ','');
  const caption=`<span class="photo-frame">${guidePreview(cover)}${badge}</span>
    <span class="photo-caption">${faces?`<span class="photo-faces">${faces}</span>`:''}<strong>${label}</strong>${more}</span>
    <span class="photo-note">${about!==name?`<b>${esc(about)}</b>`:''}${series?'':esc(g.summary)}</span>`;
  if(series)return `<details class="theater-set" name="theater-pair-${pair}">
    <summary>${caption}</summary>
    <div class="set-posts">${guideRows(series.rows,'archive')}</div>
  </details>`;
  return `<div class="result photo-single">
    <a ${guideLink(g)} aria-label="${esc(g.title)}" title="${esc(g.title)}">${caption}</a>${saveButton(g)}
  </div>`;
}
function theaterPhotos(rows,counts){
  const cards=[];
  for(const g of rows){
    const series=seriesByPost.get(g.id);
    if(series&&series.rows[0]!==g)continue;
    cards.push(theaterPhoto(g,series,counts,Math.floor(cards.length/2)));
  }
  // Each pair has a shared second row for its expanded list of episodes.
  let html='';
  for(let i=0;i<cards.length;i+=2)html+=`<div class="photo-pair">${cards[i]}${cards[i+1]||''}</div>`;
  return `<div class="theater-photos">${html}</div>`;
}
function theaterIndex(g){
  return `<div class="theater-album"><div class="result">
    <a ${guideLink(g)}><span class="album-cover">${guidePreview(g)}</span>
      <span><strong>${esc(g.title)}</strong>${stamps(g,true)}<small>${esc(g.summary)}</small></span></a>
    ${saveButton(g)}
  </div></div>`;
}
function theaterPage(part){
  const counts=arrivalCounts(newGuides());
  const covers=guideCovers('','archive',counts);
  const selected=theaterYears.find(m=>String(m.year)===part);
  if(!selected){
    const cards=theaterYears.map(({year,cover,rows})=>{
      const badge='theater-year-'+year;
      const image=cover?'./art/'+cover+'.webp':'./art/archive.webp?v=2';
      return `<a class="menu-entry" href="#all/archive/theater/${year}" data-year="${year}">
        <span class="theater-heading"><strong>${year}년차</strong>${arrivalBadge(badge,counts.get(badge))}</span>
        <span class="theater-portrait"><img src="${image}" alt="" decoding="async"></span>
        <span class="menu-text"><small>${rows.length}편</small>${svg('next')}</span>
      </a>`;
    }).join('');
    return covers+`<section class="guide-list menu-page theater-menu">
      ${filmBanner('archive',{label:'테마극장',count:theaterRows.length})}
      <div class="menu-heading"><h3>${svg('mark')}테마극장 연차 선택</h3>
        <a class="menu-back" href="#all/archive">${svg('next')}기록소</a>
      </div>
      <nav class="menu-items" aria-label="테마극장 연차">${cards}</nav>
    </section>`;
  }
  const {year,album,rows}=selected;
  const pinned=galleryNumber(rows[0])===album;
  return covers+`<section class="guide-list archive-list theater-list">
    ${filmBanner('archive',{label:'테마극장 '+year+'년차',count:rows.length})}
    <div class="list-bar"><a class="menu-back" href="#all/archive/theater">${svg('next')}연차 선택</a>${layoutSwitch()}</div>
    ${pinned?theaterIndex(rows[0]):''}
    ${theaterPhotos(pinned?rows.slice(1):rows,counts)}
  </section>`;
}
function archivePage(mode,part=''){
  if(mode==='theater')return theaterPage(part);
  const selected=archiveMenus.find(m=>m.id===mode);
  const list=selected?.rows||archiveEntries;
  const counts=arrivalCounts(newGuides());
  const tab=(id,label)=>{
    const path='#all/archive/'+(id||'all');
    const active=id===(selected?.id||'')?' aria-current="page"':'';
    const key='archive-'+id;
    return `<a href="${path}" data-topic="${id}"${active}>${esc(label)}${id?arrivalBadge(key,counts.get(key)):''}</a>`;
  };
  return guideCovers('','archive',counts)+`<section class="guide-list archive-list">
    ${filmBanner('archive',selected&&{label:selected.name,count:list.length})}
    ${listBar(`<nav class="jump" id="list-topics" aria-label="기록 선택">${tab('','전체')}${archiveMenus.map(m=>tab(m.id,m.name)).join('')}</nav>`,selected?.name||'전체 기록','archive')}
    ${guideRows(list,'archive',{counts,showYear:true})}
  </section>`;
}
function all(topic,audience='',mode='',boss=''){
  if(audience==='archive')return archivePage(mode,boss);
  if(audience==='contents')return contentPage(mode);
  if(audience==='pve')return guideCovers('','pve')+pvePage(mode,boss);
  const build=topic==='build';
  if(!build&&!Object.hasOwn(topics,topic))topic='';
  if(!audiences.has(audience))audience='';
  const covers=guideCovers(topic,audience);
  if(!topic&&!audience)return '<div class="heading sr"><h2>전체 공략</h2></div>'+covers;
  const pool=forAudience(topic==='external'&&!audience?'external':audience);
  const list=pool.filter(g=>hasTopic(g,topic)).sort(newestFirst);
  const name=build?'사도 · 육성':topics[topic]||audiences.get(audience).name;
  const filters=[['','모든 주제'],...Object.entries(topics)];
  if(build)filters.splice(4,0,['build',name]);
  const external=topic==='external'&&!audience;
  const menu=external?'external':(submenus.has(audience)||audience==='newbie'?audience:'');
  const top=audience?filmBanner(audience,topic&&{label:name,count:list.length}):
    external?filmBanner('external'):
    `<div class="list-head"><div class="heading"><h2>${svg('list')}${esc(name)}</h2><span>${list.length}편</span></div></div>`;
  const topicName=(id,label)=>id==='pc'?'PC 클라<span class="pc-full">이언트</span>':id==='external'&&audience?'외부만':esc(label);
  const topicNav=external?'':`<nav class="jump" id="list-topics" aria-label="주제 선택">${filters.filter(([id])=>(id||audience)&&(id===topic||pool.some(g=>hasTopic(g,id)))).map(([id,label])=>
    `<a href="${!id&&menu?menuPath(menu)+'/all':listRoute(id,audience)}" data-topic="${id}" ${id===topic?'aria-current="page"':''}>${topicName(id,label)}</a>`
  ).join('')}</nav>`;
  const rows=topic==='external'&&list.length?
    [...new Set(guides.map(sourceKind).filter(Boolean))].flatMap((kind,i)=>{
      const rows=list.filter(g=>sourceKind(g)===kind);
      return rows.length?[group(kind,rows.map(g=>item(g,0,audience?'subject':'index')).join(''),i)]:[];
    }).join(''):
    list.length?guideRows(list,audience?'subject':'index'):
    empty('이 주제에 해당하는 글이 없어요','다른 대상을 고르거나 모든 주제를 살펴보세요.','모든 주제 보기',listRoute('',audience));
  const note=topic==='external'?externalNote:'';
  return covers+`<section class="guide-list">${top}${listBar(topicNav,topic?name:'모든 주제',menu)}${note}${rows}</section>`;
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
    Array.from(saved).reverse().map(id=>item(byId.get(id),0,'index',false)).join(''):
    empty('저장한 공략이 없어요','공략 목록에서 책갈피 아이콘을 눌러 보세요.','공략 둘러보기');
  return heading('책갈피',saved.size,'mark',[...saved].some(id=>byId.get(id)?.parent!=='pve'))+(mobile?.matches?entries+settings:settings+entries);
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
let page = null, cancelTurn = null, railMarkup='';
const sheetOrder = ['home','begin','all','topic','saved','official'];
function motionFor(route,topic,text,animate){
  const name=text?'search':sheetOrder.includes(route)?route:'home';
  const next={name,topic};
  const from=page;
  page=next;
  if(!from||!canMove())return null;
  if(name==='search')return from.name==='search'?'typing':'results';
  if(!animate)return from.name==='search'?'results':null;
  if(name===from.name&&topic===from.topic)return null;
  if(['all','topic'].includes(from.name)&&['all','topic'].includes(name))return 'filter';
  return sheetOrder.indexOf(name)>sheetOrder.indexOf(from.name)?'forward':'backward';
}
const leaves=$('.leaves');
// The animated sheet is clipped to the viewport. Keep the measured space of
// offscreen blocks so a turn from halfway down a long page doesn't jump.
function clippedBlocks(root,top){
  const blocks=new Map();
  const bottom=window.innerHeight+96;
  const rows='.guide-list > :is(.result,.activity-set,.guide-bundle,.subgroup,.starter-chapter),'+
    '.theater-photos > .photo-pair,.activity-set > .result,.pve-results > .pve-group,.pve-group > .boss-line,#content > :is(.result,.subgroup,[id^="part-"]),.lounge-card';
  for(const row of root.querySelectorAll(rows)){
    if(blocks.has(row.parentElement))continue;
    const rect=row.getBoundingClientRect();
    if(!rect.height||rect.bottom<top-96||rect.top>bottom)blocks.set(row,rect.height);
  }
  return blocks;
}
function blankBlock(node,height){
  if(!height){node.style.display='none';return;}
  node.style.height=height+'px';
  node.style.visibility='hidden';
}
function copyVisible(root,top){
  const blocks=clippedBlocks(root,top);
  // Closed disclosures can hold hundreds of links, all invisible on the fold.
  for(const body of root.querySelectorAll('details:not([open]) > :not(summary)'))blocks.set(body,0);
  const branches=new Set();
  for(const block of blocks.keys()){
    for(let n=block.parentNode;n&&n!==root.parentNode&&!branches.has(n);n=n.parentNode)branches.add(n);
  }
  function copy(node){
    if(blocks.has(node)){
      const gap=node.cloneNode(false);
      blankBlock(gap,blocks.get(node));
      return gap;
    }
    if(!branches.has(node))return node.cloneNode(true);
    const shell=node.cloneNode(false);
    for(const child of node.childNodes)shell.append(copy(child));
    return shell;
  }
  return copy(root);
}
function stripCopyIds(root){
  for(const el of root.querySelectorAll('[id]')){
    el.dataset.copy=el.id;
    el.removeAttribute('id');
  }
}
function paperCopy(){
  const box=content.getBoundingClientRect();
  const edge=tabs.getBoundingClientRect().bottom;
  const sheet=document.createElement('div');
  const menu=tabs.cloneNode(true);
  const copy=copyVisible(content,edge);
  const footer=leaves.querySelector('footer').cloneNode(true);
  sheet.className='sheet-copy';
  sheet.dataset.sheet=document.documentElement.dataset.view;
  copy.className='paper-copy sheet-body';
  copy.removeAttribute('tabindex');
  // Retain the visible lines when the navbar was pinned above a long list.
  const past=Math.max(0,edge-box.top);
  copy.style.minHeight=box.height+'px';
  copy.style.marginTop=-Math.round(past)+'px';
  sheet.append(menu,copy,footer);
  stripCopyIds(sheet);
  return sheet;
}
// Keep visual layers disposable. Navigation, resize and the ribbon can
// interrupt a transition without waiting for any timers or changing the route.
const transitions=new Set();
const glide='cubic-bezier(.2,.78,.23,1)';
function tween(node,frames,duration,delay=0,cleanup,easing=glide){
  if(!node||!canMove()){cleanup?.();return;}
  const effect=node.animate(frames,{duration,delay,easing,fill:'both'});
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
  // Narrow desktop windows can lack a working snapshot compositor (WebKitGTK).
  // Keep the CSS page turn there and reserve viewport snapshots for touch devices.
  if(typeof document.startViewTransition!=='function'||!window.matchMedia?.('(any-pointer: coarse)').matches)return fallback();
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
  if(height<60||box.width<1)return turnDuration(box.width);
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
  return options.duration;
}
// Scrolling can resize the visual viewport when a phone toolbar slides.
let turnWidth=window.innerWidth;
window.addEventListener('resize',()=>{
  if(!mobile?.matches||turnWidth!==window.innerWidth)stopTurn();
  turnWidth=window.innerWidth;
});
window.addEventListener('pagehide',stopTurn);
function applyMotion(choice){
  const next=choice!=='off';
  if(next===motionEnabled)return;
  clearTouch();
  stopTurn();
  if(!next){stopClasp();window.guideScenes?.stop();window.partyIntro?.finish();}
  motionEnabled=next;
  if(!next)clashFilm.reset();else if(content.querySelector(bossEntry))clashFilm.prepare();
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
const touchTargets='.starter-nav a,.starter-nav button,.menu-entry,.menu-back,.menu-heading a,.party-shortcut,.quick-links a,.reading summary,.guide-notes summary,.theater-set>summary,.note-row a,.cover-choice,.starter,.pin a,.jump a,.jump button,.result a,.channels a,.recent-item,.list-head a,.shelf-head a,.tab-bar a';
let held=null,coverPress=null,tapEffect=null;
function unmodified(e){
  return !e.defaultPrevented&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey;
}
function releaseTouch(e){
  if(!held||(e&&held.id!==e.pointerId))return;
  held.el.classList.remove('pressed');
  held=null;
}
function clearPress(){
  clearHover();
  releaseTouch();
}
function clearTouch(){
  clearPress();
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
// Opening the reader can resize the viewport or move focus into an iframe.
// Release the press but let the short marker finish at its original location.
for(const type of ['blur','resize'])window.addEventListener(type,clearPress);
window.addEventListener('pagehide',clearTouch);

// The tap sheet is row-major, sampled at the recording's 30 fps.
function tapSpark(host,x,y){
  tapEffect?.remove();
  const fx=document.createElement('span');
  fx.className='tap-spark';
  fx.setAttribute('aria-hidden','true');
  fx.style.left=x+'px';
  fx.style.top=y+'px';
  const sheet=document.createElement('span');
  const cols=5,rows=4;
  sheet.style.width=cols*100+'%';
  sheet.style.height=rows*100+'%';
  fx.append(sheet);
  host.append(fx);
  // A newly opened phone scales in from the corner. Keep the feedback in
  // viewport coordinates above its backdrop, even during that transform.
  if(host!==document.body&&fx.showPopover){
    fx.popover='manual';
    try{fx.showPopover();}catch{fx.removeAttribute('popover');}
  }
  tapEffect=fx;
  // Keep the path compact under reduced motion. The notebook ribbon still
  // switches the effect off entirely. No Web Animations API is required.
  if(reducedMotion?.matches)fx.style.transform='translate(-50%,-50%) scale(.82)';
  let previous,elapsed=0,frame=-1;
  function advance(now){
    if(tapEffect!==fx)return;
    // Do not skip the whole burst while the reader opens on a slow frame.
    elapsed+=Math.min(50,now-(previous??now));
    previous=now;
    const next=Math.floor(elapsed*30/1000);
    if(next>=cols*rows){
      fx.remove();
      tapEffect=null;
      return;
    }
    if(next!==frame){
      frame=next;
      const col=frame%cols,row=Math.floor(frame/cols);
      sheet.style.transform=`translate(${-100*col/cols}%,${-100*row/rows}%)`;
    }
    requestAnimationFrame(advance);
  }
  requestAnimationFrame(advance);
}
// Keep the short clips in memory, but never reuse an ended player. Preparing
// one detached video on the directory avoids buffering during the punches.
const bossEntry='a[data-cover="pve"][href="#all/pve"],a[data-guide="pve"][href="#all/pve"]';
// As for desktop page turns, the notebook ribbon controls a deliberate
// cover click. Inline media does not require the Web Animations API.
const bossMotion=()=>motionEnabled&&!(mobile?.matches&&reducedMotion?.matches);
const clashFilm=(()=>{
  const clips=new Map();
  let standby;
  function release(clip){
    if(!clip)return;
    clip.disposed=true;
    const {video,url}=clip;
    video.onplaying=video.onended=video.onerror=null;
    video.pause();
    if(url){
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    }
  }
  function reset(){release(standby);standby=null;}
  function prepare(replay=false){
    if(!replay&&!bossMotion())return;
    const src='./art/bosses/clasp-'+(mobile?.matches?'phone':'wide')+'.mp4';
    if(standby?.src===src)return;
    reset();
    if(!clips.has(src)){
      const request=fetch(src).then(response=>{
        if(!response.ok)throw Error('Missing cut-in');
        return response.blob();
      }).catch(()=>{clips.delete(src);return null;});
      clips.set(src,request);
    }
    const video=document.createElement('video');
    video.muted=true;video.defaultMuted=true;video.playsInline=true;
    video.preload='auto';video.disablePictureInPicture=true;video.tabIndex=-1;
    const clip=standby={src,video};
    clip.ready=clips.get(src).then(blob=>{
      if(!blob||clip.disposed)return false;
      video.src=clip.url=URL.createObjectURL(blob);
      return true;
    }).catch(()=>false);
  }
  function take(replay){
    prepare(replay);
    const clip=standby;standby=null;
    return clip;
  }
  return {prepare,take,release,reset};
})();

let bossFX=null,bossReturn=null;
function stopClasp(land=false){
  const run=bossFX;
  if(!run)return;
  bossFX=null;
  clearTimeout(run.limit);
  const dispose=()=>{run.layer.remove();clashFilm.release(run.clip);};
  if(location.hash!==run.hash){dispose();return;}
  // Render beneath the last frame, then fade that frame together with its
  // matte. Skips, page hides and interruptions must still finish immediately.
  const fade=land===true&&canMove()&&!reducedMotion?.matches&&!document.hidden;
  if(fade)run.layer.classList.add('landing');
  else dispose();
  if(run.replay)run.replay.focus({preventScroll:true});
  else{
    query.value='';
    if(mobile?.matches)setMobileSearch(false);
    render(false,true);
  }
  if(fade)tween(run.layer,[{opacity:1},{opacity:0}],155,0,dispose,'ease-out');
}
function enterBoss(origin,replay=null){
  if((!replay&&!bossMotion())||document.hidden)return;
  const layer=document.createElement('div');
  layer.className='boss-hit';
  layer.setAttribute('aria-hidden','true');
  layer.style.setProperty('--origin',Math.round(origin-innerHeight*.495)+'px');
  const run=bossFX={layer,started:false,hash:location.hash,replay};
  document.body.append(layer);
  const finish=()=>{if(run===bossFX)stopClasp(true);};
  const start=still=>{
    if(run!==bossFX||run.started||location.hash!==run.hash)return;
    run.started=true;
    clearTimeout(run.limit);
    if(still){
      run.clip?.video.pause();
      layer.replaceChildren();
    }
    layer.classList.add(still?'still':'playing');
    run.limit=setTimeout(finish,still?470:1150);
  };
  // The cover flash keeps navigation usable on blocked media or slow data.
  // Explicit replays from deep links may need to download the clip first.
  run.limit=setTimeout(()=>start(true),replay?1300:420);
  try{
    const clip=run.clip=clashFilm.take(!!replay);
    clip.ready.then(ready=>{
      if(run!==bossFX||run.started)return;
      const {video}=clip;
      if(!ready||video.error){start(true);return;}
      video.onplaying=()=>start(false);
      video.onended=finish;
      video.onerror=()=>{if(run.started)finish();else start(true);};
      layer.append(video);
      return video.play();
    }).catch(()=>start(true));
  }catch{start(true);}
}
function interceptBossTap(e){
  const replay=e.target.closest('.clasp-replay');
  if(replay){
    e.preventDefault();
    if(!bossFX)enterBoss(innerHeight*.495,replay);
    return true;
  }
  const a=e.target.closest(bossEntry);
  if(bossFX){
    if(bossFX.layer.contains(e.target)||a){
      e.preventDefault();
      // Do not turn the second tap of a double-click into "skip".
      if(bossFX.clip?.video.currentTime>=.428)stopClasp();
      return true;
    }
    stopClasp();
  }
  if(!a||!content.contains(a)||!unmodified(e)||e.button>0||a.target==='_blank')return false;
  const r=(a.querySelector('.cover-photo')||a).getBoundingClientRect();
  e.preventDefault();clearTouch();stopTurn();coverPress=null;
  const same=location.hash===a.hash;
  bossReturn=same?null:{from:location.hash,y:scrollY,keyboard:e.detail===0,instant:true};
  location.hash=a.hash;
  enterBoss(r.top+r.height*.55);
  if(same&&!bossFX){query.value='';render(false,true);}
  return true;
}
function onBossHash(){
  const hash=location.hash;
  const interrupted=Boolean(bossFX&&hash!==bossFX.hash);
  if(interrupted)stopClasp();
  if(bossReturn?.instant&&hash==='#all/pve'){
    bossReturn.instant=false;
    if(!bossFX){query.value='';render(false,true);}
    return true;
  }
  // History forward from either cover grid has no click event of its own.
  if(hash==='#all/pve'&&!bossFX&&!reducedMotion?.matches&&content.querySelector('.guide-covers [data-cover=pve]:not([aria-current])')){
    enterBoss(innerHeight*.495);
    if(bossFX)return true;
  }
  if(bossReturn&&hash===bossReturn.from){
    const {y,keyboard}=bossReturn;bossReturn=null;
    query.value='';render(true,true);
    window.scrollTo({top:y,behavior:'instant'});
    if(keyboard)content.querySelector(bossEntry)?.focus({preventScroll:true});
    return true;
  }
  if(!hash.startsWith('#all/pve'))bossReturn=null;
  if(interrupted){query.value='';render(false,true);return true;}
  return false;
}
window.addEventListener('pagehide',stopClasp);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopClasp()});
document.addEventListener('keydown',e=>{if(bossFX&&['Escape','Tab','Enter',' '].includes(e.key)){if(e.key!=='Tab')e.preventDefault();stopClasp();}});
reducedMotion?.addEventListener?.('change',()=>{
  if(!bossMotion()){stopClasp();clashFilm.reset();window.guideScenes?.stop();window.partyIntro?.finish();}
  else if(content.querySelector(bossEntry))clashFilm.prepare();
});

function respondToClick(e){
  if(!motionEnabled||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  // The reader handles the original link in #content before this event
  // reaches document. Its preventDefault() only replaces navigation.
  const reader=e.defaultPrevented&&e.target.closest('a[data-guide]')&&$('#phone[open]');
  if(e.defaultPrevented&&!reader)return;
  const el=e.target.closest(touchTargets);
  if(!el&&!e.detail)return;
  const large=el?.matches('.expanded .cover-choice');
  const rect=large||!e.detail?el?.getBoundingClientRect():null;
  const x=e.detail?e.clientX:rect.left+rect.width*(large ? .87 : .5);
  const y=e.detail?e.clientY:rect.top+rect.height*(large ? .82 : .5);
  if(!e.target.closest('input,textarea,select,[contenteditable],.phone-resize,video,.study-curtain,.boss-hit')){
    tapSpark(reader||$('dialog[open]')||document.body,x,y);
  }
  if(!el||reader||!canMove())return;
  if(!large){
    if(el.matches('.starter,.pin a,.result a,.note-row a,.channels a,.recent-item'))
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
function directoryState(stayingInList){
  const shelf=content.querySelector('.guide-covers');
  if(!shelf)return null;
  const list=content.querySelector('.guide-list');
  const photos=new Map();
  const notes=new Map();
  const boundary=mobile?.matches?0:tabs.getBoundingClientRect().bottom;
  if(!list||!stayingInList)for(const tile of shelf.querySelectorAll('[data-cover]')){
    const box=tile.querySelector('.cover-photo').getBoundingClientRect();
    if(box.width&&box.bottom>boundary&&box.top<window.innerHeight)photos.set(tile.dataset.cover,box);
    if(!list&&box.width)notes.set(tile.dataset.cover,noteLayout(tile));
  }
  const banner=list?.querySelector('.film-banner');
  return {photos,notes,list,box:list?.getBoundingClientRect(),boundary,blocks:list&&clippedBlocks(list,boundary),
    banner:banner?.dataset.film,bannerBottom:banner?.getBoundingClientRect().bottom,
    modesBottom:list?.querySelector('.pve-modes')?.getBoundingClientRect().bottom,
    reading:list?.querySelector('.r-reading')?.getBoundingClientRect(),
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
    copy.append(...note.tile.childNodes);
    Object.assign(copy.style,at(note.rect));
    tween(copy,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(9px) scale(.93)'}],
      200*speed,65*speed,()=>copy.remove(),'ease-in');
  }
  const bed=part(layer,'peel-bed '+source.tile.className);
  Object.assign(bed.style,at(from));
  const flight=part(layer,'peel-flight');
  const face=part(flight,'peel-face '+source.tile.className);
  face.append(...source.tile.childNodes);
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
  const y=Math.max(boundary,box.top,paper.top,origin.cut||0);
  const end=Math.min(box.bottom,paper.bottom,window.innerHeight);
  if(end<=y)return;
  const layer=document.createElement('div');
  layer.className='leaving-list sheet-body';
  layer.inert=true;
  layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{top:y-paper.top+'px',height:end-y+'px',
    left:box.left-paper.left+'px',width:box.width+'px'});
  if(origin.inset)layer.style.clipPath='inset(0 0 0 '+origin.inset+'px)';
  // Only trim the detached previous list. The live guide remains searchable.
  for(const [block,height] of origin.blocks){
    block.replaceChildren();
    blankBlock(block,height);
  }
  stripCopyIds(list);
  list.style.marginTop=box.top-y+'px';
  layer.append(list);
  leaves.append(layer);
  const shift=dir?'translateX('+(-dir*16)+'px)':'translateY(30px)';
  tween(list,[{opacity:1,transform:'none'},{opacity:0,transform:shift}],145,0,()=>layer.remove(),'ease-out');
}
function entryNodes(selector,limit){
  const nodes=[];
  for(const node of content.querySelectorAll(selector)){
    if(node.closest('.set-posts'))continue;
    nodes.push(node);
    if(nodes.length===limit)break;
  }
  return nodes;
}
function revealRows(selector,delay,dir=0){
  const nodes=entryNodes(selector,8);
  const start=dir?'translateX('+(dir*12)+'px)':'translateY(19px)';
  for(const [i,node] of nodes.entries()){
    tween(node,[{opacity:0,transform:start},{opacity:1,transform:'none'}],245,delay+i*19);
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
      const lead=origin?.notes.has(id)?peelDuration()-190:65;
      tween(list,[{opacity:0,transform:'translateY(25px)'},{opacity:1,transform:'none'}],275,lead);
      revealRows('.menu-entry,.theater-set,.result,.empty',lead+52);
    }
    return;
  }
  if(!list)return;
  const topic=list.querySelector('.jump [aria-current]')?.dataset.topic;
  const side=direction(origin.audience,id,directorySections.flatMap(section=>section.ids));
  const order=id==='contents'?['',...contentMenus.map(m=>m.id)]:
    id==='archive'?['',...archiveMenus.map(m=>m.id)]:['',...Object.keys(topics),'build'];
  const before=origin.list.dataset,after=list.dataset;
  const modes=['all',...pveModes.keys()];
  const sections=['',...(pveModes.get(after.mode)?.groups.map(g=>g.id)||[])];
  const dir=side||direction(before.mode,after.mode,modes)||direction(before.section,after.section,sections)||
    direction(origin.topic,topic,order)||(list.classList.contains('menu-page')?-1:1);
  const sameBanner=origin.banner&&origin.banner===list.querySelector('.film-banner')?.dataset.film;
  const sameModes=before.mode&&after.mode;
  // Keep the shared illustration and mode tabs still. Only exchange content
  // below them, and never slide a second copy of the banner over the first.
  if(sameBanner)origin.cut=sameModes?origin.modesBottom:origin.bannerBottom;
  if(sameModes&&before.mode===after.mode&&origin.reading){
    origin.cut=origin.reading.top;
    origin.inset=Math.max(0,origin.reading.left-origin.box.left);
  }
  leaveList(origin,dir);
  if(side&&active)tween(active,[
    {transform:'translateY(4px) scale(.94)'},{transform:'translateY(-3px) scale(1.02)',offset:.62},
    {transform:'none'}],315);
  const slide=(node,offset=16,delay=22)=>tween(node,[
    {opacity:0,transform:'translate3d('+(dir*offset)+'px,0,0)'},
    {opacity:1,transform:'none'}
  ],230,delay);
  if(!sameBanner){
    slide(list,18);
    revealRows('.menu-entry,.theater-set,.result,.empty',38,dir);
  }else if(sameModes){
    slide(list.querySelector('.r-reading'),14,15);
    if(before.mode!==after.mode){
      slide(list.querySelector('.pve-portraits'));
      slide(list.querySelector('.clash2-picks'));
    }
  }else{
    slide(list.querySelector('.film-title p'),6);
    const targets=list.querySelectorAll(':scope > :not(.film-banner)');
    for(const [i,node] of Array.from(targets).slice(0,8).entries())slide(node,14,20+i*14);
    if(list.classList.contains('menu-page'))revealRows('.menu-entry',28,dir);
  }
}
const turnDuration=width=>width<650?485:550;
function landPage(back,turn){
  // The new sheet is revealed from the outer edge on the way forward.
  // On the way back its inert face stays visible until the fold has landed.
  const parts=entryNodes(
    '.expanded .cover-choice,.menu-entry,.pin,.starter,.history-settings,.empty,.channels a,.theater-set,.result',7
  );
  if(!back)parts.reverse();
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
    const duration=turnPage(outgoing,back);
    landPage(back,duration);
    tween(active.querySelector('.icon'),[
      {transform:'translateY(1px) scale(.82)'},
      {transform:'translateY(-4px) rotate(-10deg) scale(1.2)',offset:.45},
      {transform:'none'}],340,back?450:245);
  }else if(mode==='filter'){
    changeDirectory(origin);
  }else if(mode==='results'){
    revealRows('.theater-set,.result,.channels,.empty,.pin,.simple,.cover-choice',0);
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
const agendaToggle=$('#mobile-agenda');
agendaToggle.addEventListener('click',()=>window.guideAgenda?.openEvent());
function setMobileSearch(open){
  if(!open&&searchToggle.getAttribute?.('aria-expanded')==='false')return;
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
  const jump=content.querySelector('.study-jump,.starter-nav');
  if(!jump)return;
  const line=jump.getBoundingClientRect().bottom+8;
  const buttons=Array.from(jump.querySelectorAll('[data-jump]'));
  if(!buttons.length)return;
  const atEnd=jump.classList.contains('starter-nav')&&window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2;
  const top=b=>document.getElementById(b.dataset.jump)?.getBoundingClientRect().top;
  // On tall screens a jump can reach the end before its heading reaches the nav.
  const current=atEnd?(buttons.find(b=>b.dataset.jump===document.activeElement?.id&&top(b)>=line-9)||buttons.at(-1)):
    buttons.filter(b=>top(b)<=line).pop()||buttons[0];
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
// Remember a scroll offset on its own history entry, never on a fresh visit
// to the same URL. The reader shares the URL and keeps its own history state.
let shownHash,positionTimer;
function saveListPosition(){
  clearTimeout(positionTimer);
  const nav=window.history;
  if(!nav||shownHash!==location.hash||query.value.trim()||nav.state?.guidePhone)return;
  const top=Math.round(window.scrollY);
  const saved=nav.state?.guidePosition;
  if((!saved&&!top)||(saved?.hash===shownHash&&saved.top===top))return;
  try{nav.replaceState({...nav.state,guidePosition:{hash:shownHash,top}},'')}catch{}
}
function onScroll(){
  followStudy();updateBackTop();
  clearTimeout(positionTimer);
  positionTimer=setTimeout(saveListPosition,180);
}
document.addEventListener('click',e=>{
  if(e.target.closest('a[href]'))saveListPosition();
},true);
window.addEventListener('pagehide',saveListPosition);
window.addEventListener('scroll',onScroll,{passive:true});
mobile && window.addEventListener('resize',onScroll);

// Reserve the image's final size. On a failed request keep the notebook
// illustration in place, even when the browser supplies a broken-image glyph.
const paperImages='.menu-entry img, .cover-photo img, .photo-faces img, .guide-art, .guide-cast img, .frontier-crayon img, .guide-photo img, .starter-art img';
content.addEventListener('error',e=>{
  const img=e.target;
  if(img.matches?.(paperImages)&&!img.hasAttribute('data-fallback')){
    img.setAttribute('data-fallback','');
    img.src='./book.svg';
  }
},true);
function render(animate=true,resetScroll=false){
  if(location.hash==='#topic/external/common')history.replaceState(history.state,'','#all/external/all');
  if(/^#topic\/archive(?:\/common)?\/?$/.test(location.hash)){
    history.replaceState(history.state,'','#all/archive');
  }
  // Keep previously shared links pointing to the original study section.
  if(/^#topic\/base(?:\/(?:newbie|advanced|common|contents))?$/.test(location.hash)){
    history.replaceState(history.state,'',contentPath(location.hash.endsWith('/advanced')?'garden':''));
  }
  if(/^#all\/pve\/archive(?:\/|$)/.test(location.hash)){
    history.replaceState(history.state,'',location.hash.replace('#all/pve/archive','#all/pve/clash2'));
  }
  const oldCards=location.hash==='#topic/cards'||location.hash.startsWith('#topic/cards/');
  if(oldCards)history.replaceState(history.state,'','#begin');
  const [route,topic='',audience='',boss='']=location.hash.slice(1).split('/');
  clearHover();
  releaseTouch();
  stopTurn();
  coverPress=null;
  const text=query.value.trim();
  const initial=page===null;
  const mode=motionFor(route,[topic,audience,boss].join('/'),text,animate&&!reducedMotion?.matches);
  const position=window.history?.state?.guidePosition;
  const restore=!text&&shownHash!==location.hash&&position?.hash===location.hash&&Number.isFinite(position.top);
  const view={route,topic,audience,boss,text,initial,oldCards,resetScroll,restoreY:restore?position.top:null,hash:location.hash};
  if(mobile?.matches&&(mode==='forward'||mode==='backward')){
    return mobileTurn(mode,()=>drawView(view,null));
  }
  drawView(view,mode);
}
function drawView({route,topic,audience,boss,text,initial,oldCards,resetScroll,restoreY,hash},mode){
  shownHash=hash;
  // Measure the old page under its own theme before any route-dependent writes.
  const origin=mode==='filter'?directoryState(!!topic):null;
  const activeCover=resetScroll?content.querySelector('.cover-choice:focus-visible')?.dataset.cover:null;
  const outgoing=(mode==='forward'||mode==='backward')?paperCopy():null;
  const targetY=resetScroll?(mobile?.matches?0:anchorSheet()):null;
  const root=document.documentElement;
  // Topic filters use the same sheet as All. Avoid invalidating every style
  // on the page when only the rows and the selected topic have changed.
  const layout=page.name==='topic'?'all':page.name;
  if(root.dataset.view!==layout)root.dataset.view=layout;
  if(page.name!=='home')homeShelf=null;
  agendaToggle.hidden=!(mobile?.matches&&page.name==='home'&&window.guideAgenda?.openEvent);
  if(mobile?.matches&&page.name==='begin')$('#mobile-title small').textContent=studyIds.length+'개';
  const idx=text||route==='topic'||route==='all'||(mobile?.matches&&route==='begin')?1:route==='saved'?2:route==='official'?3:0;
  const nav=Array.from(tabs.querySelectorAll('a'));
  nav.forEach((a,i)=>{
    if(i===idx){
      if(a.getAttribute?.('aria-current')!=='page')a.setAttribute('aria-current','page');
    }else a.removeAttribute('aria-current');
  });
  tabs.style.setProperty('--active',idx);
  $('#reset').hidden=!query.value;
  $('#search kbd').hidden=!!query.value;
  updateCount();
  let body;
  if(text)body=results(text);
  else if(route==='begin')body=beginner();
  else if(route==='topic')body=topic==='external'&&!audience?directoryPage('external'):all(topic,audience);
  else if(route==='all')body=directoryPage(topic,audience,boss);
  else if(route==='saved')body=bookmarkPage();
  else if(route==='official')body=heading('공식 사이트',official.length,'globe')+channelList();
  else body=home(homeShelf??=shelfSelection());
  // For a submenu change the rail (including its focus, icons and unread
  // counters) is identical. Keep the live nodes and only replace the list.
  const rail=origin?.list&&content.querySelector('.guide-covers.compact');
  const split=body.indexOf('<section class="guide-list');
  const prefix=split>0?body.slice(0,split):'';
  if(rail&&prefix&&prefix===railMarkup){
    origin.list.remove();
    content.insertAdjacentHTML('beforeend',body.slice(split));
  }else{
    content.innerHTML=body;
    railMarkup=prefix;
  }
  // Only the explicit letter tab opens the long searchable index on entry.
  if(!text&&route==='all'&&topic==='archive'&&audience==='letters'){
    const letters=content.querySelector('details[data-collection="treasure"]');
    if(letters)letters.open=true;
  }
  window.guideScenes?.prepare();
  if(content.querySelector('.guide-covers a[data-cover=pve]:not([aria-current])'))clashFilm.prepare();else clashFilm.reset();
  if(content.querySelector('.toc')){
    const view=pendingRecord;
    pendingRecord='';
    loadRecords().then(m=>m.mount(content,view)).catch(err=>console.warn('최근 집계',err));
  }
  if(initial&&canMove()&&!reducedMotion?.matches){
    content.querySelector('.toc')?.classList.add('intro');
    revealRows('.expanded .cover-choice,.menu-entry,.theater-set,.guide-list .result,.channels a',35);
  }
  const headingText=page.name==='begin'?'뉴비 필독 가이드':content.querySelector('.heading h2')?.textContent;
  document.title=(headingText?headingText+' · ':'')+'트릭컬 갤러리 공략 모음';
  if(!text)$('#status').textContent=headingText||'공략 목차';
  if(restoreY!=null){
    window.scrollTo({top:restoreY,behavior:'instant'});
    content.focus({preventScroll:true});
  }else if(resetScroll){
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
  updateBackTop();
  if(mobile?.matches&&page.name==='begin')followStudy();
  if(mode)animateView(mode,outgoing,nav[idx],origin);
}
document.addEventListener('click',e=>{
  if(interceptBossTap(e)||window.partyIntro?.click(e)||window.guideScenes?.click(e))return;
  respondToClick(e);
  const layout=e.target.closest('[data-layout-choice]');
  if(layout){
    changeLayout(layout.dataset.layoutChoice);
    return;
  }
  const topicsButton=e.target.closest('.topic-toggle');
  if(topicsButton){
    const open=topicsButton.getAttribute('aria-expanded')!=='true';
    topicsButton.setAttribute('aria-expanded',String(open));
    if(open&&!reducedMotion?.matches)pulse(topicsButton.nextElementSibling,[{opacity:0,transform:'translateY(-4px)'},{opacity:1,transform:'none'}],150);
    return;
  }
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
  if(e.target.closest('#home-news .lounge-card a, [data-all-updates]'))markNewsRead(loungeTab);
  if(e.target.closest('[data-all-updates]')&&lounge?.updates?.length){
    openUpdates(lounge.updates);
    return;
  }
  const topicButton=e.target.closest('[data-lounge]');
  if(topicButton){
    loungeTab=topicButton.dataset.lounge;
    markNewsRead(loungeTab);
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
    window.clearReadingPositions?.();
    let msg='최근 본 공략 기록과 읽던 위치를 지웠어요.';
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
    if(location.hash==='#saved'&&!query.value.trim()){
      const previous=savedPositions();
      const index=[...content.querySelectorAll('.save')].indexOf(save);
      render(false);
      closeGap(previous);
      const controls=content.querySelectorAll('.save');
      (controls[Math.min(index,controls.length-1)]||content.querySelector('a'))?.focus({preventScroll:true});
    }else{
      syncBookmark(save);
      updateCount();
      if(adding)bookmarkFlight(save);
      if(save.closest('.pin-shelf'))pulse(save,[{transform:'translateY(-4px)'},{transform:'none'}],240);
    }
    notify(msg); return;
  }
  const jump=e.target.closest('[data-jump]');
  if(jump){
    stopTurn();
    const dest=document.getElementById(jump.dataset.jump);
    dest.focus({preventScroll:true});
    if(jump.closest('.starter-nav'))followStudy();
    dest.scrollIntoView({block:'start',behavior:canMove()?'smooth':'instant'});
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
window.addEventListener('hashchange',async event=>{
  if(event?.newURL&&new URL(event.newURL).hash!==location.hash)return;
  if(onBossHash()||window.guideScenes?.onHash())return;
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
  if(e.key===null)readEdits.clear();
  if(e.key?.startsWith(editReadPrefix)){
    const id=e.key.slice(editReadPrefix.length);
    if(e.newValue)readEdits.set(id,e.newValue);else readEdits.delete(id);
    updateArrivals();
  }
  if(e.key===null||e.key.startsWith(guideReadPrefix)){
    if(e.key===null)guideReads.clear();
    else{
      const id=e.key.slice(guideReadPrefix.length);
      if(e.newValue&&byId.get(id)?.added===e.newValue)guideReads.add(id);
      else guideReads.delete(id);
    }
    refreshRevisions();
    updateArrivals();
  }
  if(e.key===null||e.key.startsWith(seenKey)){
    for(const kind of Object.keys(loungeTabs)){
      if(e.key!==null&&e.key!==seenKey+kind)continue;
      loadSeenNews(kind);
      syncNewsBadge(kind);
    }
  }
  if(e.key===motionKey||e.key===null)applyMotion(e.newValue);
  if(e.key===historyKey||e.key===preferenceKey||e.key===null)readHistory();
  if(e.key===key||e.key===null){
    readSaved();
    if(page?.name==='home'&&content.querySelector('.pin-shelf')){
      content.querySelectorAll('.pin-shelf .ribbon').forEach(syncBookmark);
      updateCount();
      if(e.key===null)refreshHistory();
    }else render(false);
  }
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

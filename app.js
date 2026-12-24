'use strict';
const $ = sel => document.querySelector(sel);
const content = $('#content'), query = $('#query'), tabs = $('#tabs');
const topics = {start:'입문 · 리세',daily:'일일 숙제',story:'스토리',hero:'사도',growth:'육성',battle:'전투',base:'교단',money:'재화 · 상점',tools:'볼갤 유틸'};
const indexGroups = [
  {name:'뉴비 공략', picture:'start', rows:[
    ['뉴비 필독 가이드','리세 · 육성 · 일일 숙제','#begin'],
    ['스토리 길라잡이','감상 순서 · 가이드맵','story'],
    ['매일 할 일','일일 숙제 · 상점 · 모험회','#topic/daily']
  ]},
  {name:'볼갤 유틸', picture:'tools', rows:[
    ['리세 매크로','설치 · 사용법','macro'],
    ['스킬 가이드','리세 · 사도 추천','pick'],
    ['유틸 모음','도우미 · 계산기 · 스킬','#topic/tools']
  ]},
  {name:'기타 공략', picture:'lab', rows:[
    ['사도 · 육성','애장품 · 보드 · 랭크작','#topic/build'],
    ['전투 콘텐츠','PvE · 프티 · 심해 대격돌','#topic/battle'],
    ['교단 본부','연구 · 생산 · 캬롯의 정원','#topic/base'],
    ['재화 · 상점','엘리프 · 구매 우선순위','#topic/money']
  ]}
];
const byId = new Map(guides.map(g => [g.id,g]));
const svg = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ext = url => `href="${esc(url)}" target="_blank" rel="noopener noreferrer"`;
const clean = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const key = 'rollthechess.bookmarks.1';
const studyIds=study.flatMap(s=>s.ids);
const saved = new Set();
function readSaved(){
  try {
    const values = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(values)) {
      saved.clear();
      for(const id of values) if(byId.has(id))saved.add(id);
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
function home(){
  return `<div class="toc">${indexGroups.map((g,i)=>`
    <section class="chapter ${g.picture}" style="--order:${i}">
      <h2 class="photo"><img src="./art/${g.picture}.webp" alt=""><span>${g.name}</span></h2>
      <div class="entries">${g.rows.map(([title,desc,to])=>{
        const internal=to.startsWith('#');
        return `<a class="entry" ${internal?`href="${to}"`:ext(byId.get(to).url)}>
          <span class="entry-name">${title}</span><span class="dots"></span>
          <span class="desc">${desc}</span>${svg(internal?'next':'out')}</a>`;
      }).join('')}</div>
    </section>`).join('')}
    <section class="links"><h2>공식 사이트</h2>${channelList()}</section>
  </div>`;
}
function markLabel(g){
  return esc(g.title + (saved.has(g.id)?' 책갈피 해제':' 책갈피 추가'));
}
function item(g,n=0){
  const num = n && n<=14 ? `<span class="number">${String(n).padStart(2,'0')}</span>`:'';
  return `<div class="result">
    <a ${ext(g.url)}>${num}<div><strong>${esc(g.title)}</strong>
      <small>${esc(g.summary)}</small></div>${svg('out')}</a>
    <button class="save" type="button" data-id="${g.id}" aria-label="${markLabel(g)}" title="${markLabel(g)}" aria-pressed="${saved.has(g.id)}">${svg('mark')}</button>
  </div>`;
}
const heading=(title,num,icon='')=>`<div class="heading"><h2>${icon?svg(icon):''}${esc(title)}</h2>${num===undefined?'':`<span>${num}개</span>`}</div>`;
const group=(name,html,shade=0)=>`<section class="subgroup shade-${shade%5}"><h3>${name}</h3>${html}</section>`;
function beginner(){
  return heading('뉴비 필독 가이드',studyIds.length,'home')+
    `<div class="jump">${study.map((s,i)=>`<button type="button" data-jump="part-${i}">${s.title}</button>`).join('')}</div>`+
    study.map((s,i)=>`<div id="part-${i}" tabindex="-1">${group(s.title,s.ids.map(id=>item(byId.get(id),studyIds.indexOf(id)+1)).join(''),i)}</div>`).join('')+
    group('갤러리 원문',item(byId.get('beginner')),1);
}
const searchText=g=>clean([g.title,g.tags,g.summary,...g.topics.map(t=>topics[t]),studyIds.includes(g.id)?'뉴비가이드':''].join(' '));
const terms = new Map(guides.map(g=>[g.id,searchText(g)]));
function results(text){
  const q = clean(text);
  const tokens = text.split(/\s+/).map(clean).filter(Boolean);
  const found = guides.filter(g=>tokens.length&&tokens.every(t=>terms.get(g.id).includes(t)));
  const score=g=>clean(g.title).startsWith(q)?0:clean(g.title).includes(q)?1:2;
  found.sort((a,b)=>score(a)-score(b));
  const channels=official.filter(c=>q&&clean(c.title+' '+c.icon).includes(q));
  const total=found.length+channels.length;
  $('#status').textContent='검색 결과 '+total+'개';
  return heading('검색 결과',total,'find')+(total?
    found.map(g=>item(g)).join('')+(channels.length?group('공식 사이트',channels.map(c=>`<a class="simple" ${ext(c.url)}>${svg(c.icon)}${c.title}${svg('out')}</a>`).join('')):''):
    empty('검색 결과가 없어요','짧은 단어로 다시 찾아보세요.','전체 공략 보기'));
}
function empty(title,msg,label){
  return `<div class="empty">${svg(label==='공략 둘러보기'?'mark':'find')}<h3>${title}</h3><p>${msg}</p><a href="#all">${label}</a></div>`;
}
function all(topic){
  const build=topic==='build';
  if(!build&&!Object.hasOwn(topics,topic))topic='';
  const current=topics[topic]||build;
  const list=guides.filter(g=>!current||(build?g.topics.some(t=>['hero','growth'].includes(t)):g.topics.includes(topic)));
  const name=build?'사도 · 육성':topics[topic]||'전체 공략';
  const filters=[['','전체'],...Object.entries(topics)];
  if(build) filters.splice(4,0,['build',name]);
  return heading(name,list.length,'list')+
    `<nav class="jump" aria-label="주제 선택">${filters.map(([id,label])=>`<a href="${id?'#topic/'+id:'#all'}" ${id===topic?'aria-current="page"':''}>${label}</a>`).join('')}</nav>`+
    list.map(g=>item(g)).join('');
}
function bookmarkPage(){
  return heading('책갈피',saved.size,'mark')+(saved.size?
    `<p class="hint">이 브라우저에 저장한 공략이에요.</p>`+Array.from(saved).reverse().map(id=>item(byId.get(id))).join(''):
    empty('저장한 공략이 없어요','공략 목록에서 책갈피 아이콘을 눌러 보세요.','공략 둘러보기'));
}

// The cover stays behind the stack. Tabs, text and footer turn as one sheet.
// The inert copies are purely visual. The new view stays interactive.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
// A reader may opt in on this tab without changing their device preferences.
const motionButton=$('#motion');
const motionKey='rollthechess.motion.1';
let motionEnabled=!reducedMotion.matches;
try{
  const choice=sessionStorage.getItem(motionKey);
  if(choice==='on'||choice==='off')motionEnabled=choice==='on';
}catch{}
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
  if(name===from.name&&topic===from.topic)return null;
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
function stopTurn(){if(cancelTurn)cancelTurn();}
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
  const options={duration:box.width<650?485:550,easing:'linear',fill:'both'};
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
reducedMotion.addEventListener?.('change',()=>{
  stopTurn();
  motionEnabled=!reducedMotion.matches;
  try{sessionStorage.removeItem(motionKey);}catch{}
  showMotionSetting();
});
motionButton.addEventListener('click',()=>{
  stopTurn();
  motionEnabled=!motionEnabled;
  showMotionSetting();
  try{sessionStorage.setItem(motionKey,motionEnabled?'on':'off');}catch{}
  if(canMove())turnPage(paperCopy(),false);
  notify(motionEnabled?'애니메이션을 켰어요.':'애니메이션을 껐어요.');
});
function pulse(el,frames,duration=275){
  if(!el||!canMove())return;
  el.animate(frames,{duration,easing:'cubic-bezier(.19,.8,.31,1)'});
}
function animateView(mode,outgoing,active){
  if(mode==='forward'||mode==='backward'){
    turnPage(outgoing,mode==='backward');
    pulse(active.querySelector('.icon'),[
      {transform:'translateY(1px) scale(.82)'},
      {transform:'translateY(-3px) rotate(-9deg) scale(1.15)',offset:.45},
      {transform:'none'}],360);
  }else if(mode==='results'||mode==='filter'){
    const rows=content.querySelectorAll('.result,.channels,.empty,.chapter,.simple');
    for(const [i,row] of Array.from(rows).slice(0,7).entries()){
      row.animate([{opacity:.35,transform:'translateY(8px)'},{opacity:1,transform:'none'}],
        {duration:180,delay:i*16,fill:'backwards',easing:'ease-out'});
    }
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
function render(animate=true,resetScroll=false){
  const [route,topic='']=location.hash.slice(1).split('/');
  stopTurn();
  const text=query.value.trim();
  const initial=page===null;
  const mode=motionFor(route,topic,text,animate);
  const outgoing=(mode==='forward'||mode==='backward')?paperCopy():null;
  const targetY=resetScroll?anchorSheet():null;
  const idx=text||route==='topic'||route==='all'?1:route==='saved'?2:route==='official'?3:0;
  const nav=Array.from(tabs.querySelectorAll('a'));
  nav.forEach((a,i)=>i===idx?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  tabs.style.setProperty('--active',idx);
  $('#reset').hidden=!query.value;
  $('#search kbd').hidden=!!query.value;
  updateCount();
  let body;
  if(text)body=results(text);
  else if(route==='begin')body=beginner();
  else if(route==='topic' || route==='all')body=all(route==='all'?'':topic);
  else if(route==='saved')body=bookmarkPage();
  else if(route==='official')body=heading('공식 사이트',official.length,'globe')+channelList();
  else body=home();
  content.innerHTML=body;
  if(initial&&canMove())content.querySelector('.toc')?.classList.add('intro');
  const headingText=content.querySelector('.heading h2')?.textContent;
  document.title=(headingText?headingText+' · ':'')+'트릭컬 갤러리 공략 모음';
  if(!text)$('#status').textContent=headingText||'공략 목차';
  if(resetScroll){
    window.scrollTo({top:Math.floor(targetY),behavior:'instant'});
    content.focus({preventScroll:true});
  }
  if(mode)animateView(mode,outgoing,nav[idx]);
}
document.addEventListener('click',e=>{
  const save=e.target.closest('[data-id]');
  if(save){
    stopTurn();
    const id=save.dataset.id;
    const adding=!saved.has(id);
    if (adding)saved.add(id);else saved.delete(id);
    let msg=adding?'책갈피에 담았어요.':'책갈피에서 뺐어요.';
    try {localStorage.setItem(key,JSON.stringify([...saved]));} catch {msg='이 탭에서만 책갈피가 유지돼요.';}
    if(location.hash==='#saved'&&!query.value.trim()){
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
  if(location.hash===a.hash){e.preventDefault();query.value='';render(true,true);}
});
window.addEventListener('hashchange',()=>{query.value='';render(true,true);});
window.addEventListener('storage',e=>{if(e.key===key||e.key===null){readSaved();render(false);}});
query.addEventListener('input',()=>render(false));
$('#search').addEventListener('submit',e=>{e.preventDefault();query.blur();render(true,true);});
function clearInput(){query.value='';render(false);query.focus();}
$('#reset').addEventListener('click',clearInput);
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='/'&&document.activeElement!==query){e.preventDefault();query.focus();query.select();}
  if(e.key==='Escape'&&query.value){e.preventDefault();clearInput();}
});
render(false);

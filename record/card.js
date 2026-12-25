// The notebook owns navigation. This module only touches the home page's records panel.
const origin='https://trickcalrecord.pages.dev';
const url='https://raw.githubusercontent.com/stare3250-afk/rollthechess_Guide/record-data/latest.json';
const key='rollthechess.record-season.1';
const first={"path":"/clash/v1/50","start":"2026-12-10","end":"2026-12-17","title":"차원 대충돌 시즌 50","boss":"크르브르스","level":"30단계","top":[{"name":"실비아","rate":100},{"name":"비비(신성)","rate":98},{"name":"리코타","rate":95.7}],"rows":[["리코타","벨라","실비아"],["비비(신성)","아일라","에르핀(왕도)"],["뮤트","우로스","우이(기억)"]]};
const style=document.createElement('link');
style.rel='stylesheet';
const css=new URL('./card.css',import.meta.url);
css.search=new URL(import.meta.url).search;
style.href=css.href;
const ready=new Promise(resolve=>{
  style.onload=()=>resolve(true);
  style.onerror=()=>resolve(false);
});
document.head.append(style);

function valid(data){
  const text=s=>typeof s==='string' && s.length>0 && s.length<=60;
  const date=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s));
  if(!data || !/^\/(frontier|clash\/v[12])\/\d+$/.test(data.path) ||
    !date(data.start)||!date(data.end)||data.end<data.start||![data.title,data.boss,data.level].every(text))return false;
  if(!Array.isArray(data.top)||data.top.length!==3||
    !data.top.every(p=>text(p?.name)&&Number.isFinite(p.rate)&&p.rate>=0&&p.rate<=100))return false;
  return Array.isArray(data.rows)&&data.rows.length===3&&data.rows.every(row=>
    Array.isArray(row)&&row.length===3&&row.every(text)) && new Set(data.rows.flat()).size===9;
}
let current=null,checked=0,active=null,expanded=false;
try{
  const cached=JSON.parse(localStorage.getItem(key));
  if(valid(cached)&&cached.end>=first.end)current=cached;
}catch{}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const tones=['#ffded3','#fff2c2','#e5dffe','#fce2ce','#f7def0','#ffeed1','#d6ecff','#e1dcfb','#ffddd3'];
async function revealLineup(card,drawer){
  // Let the grid settle before measuring. A second tap cancels the transition.
  const tabs=document.getElementById('tabs');
  if(!tabs)return;
  const y=window.scrollY;
  const opening=drawer.getAnimations?.().find(a=>a.transitionProperty==='grid-template-rows');
  if(opening){
    try{await opening.finished}catch{return}
  }
  if(!drawer.isConnected||drawer.hasAttribute('inert')||window.scrollY!==y)return;
  const rect=card.getBoundingClientRect();
  const by=Math.min(rect.top-8,rect.bottom-tabs.getBoundingClientRect().top+8);
  if(by<=0)return;
  const motion=document.documentElement.dataset.motion==='on'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollBy({top:Math.ceil(by),behavior:motion?'smooth':'instant'});
}
function draw(card,data){
  const compact=window.matchMedia('(max-width:700px)').matches;
  const colors=[...new Set([...data.top.map(p=>p.name),...data.rows.flat()])];
  const portrait=name=>{
    const color=tones[colors.indexOf(name)%tones.length];
    return '<img alt="" width="66" height="66" class="record-portrait" data-hero="'+escape(name)+'" style="--tint:'+color+'">';
  };
  const shortDate=d=>d.slice(data.start.slice(0,4)===data.end.slice(0,4)?5:2).replaceAll('-','.');
  const stars=data.top.map(({name,rate})=>'<span class="record-picked" style="--rate:'+rate+'%">'+portrait(name)+
    '<span class="record-name">'+escape(name)+'</span><b>'+rate+'<small>%</small></b></span>').join('');
  const [front,middle,back]=data.rows;
  const columns=[['후열',back],['중열',middle],['전열',front]].map(([label,heroes])=>
    '<dt>'+label+'</dt>'+heroes.map(name=>'<dd>'+portrait(name)+'<span>'+escape(name)+'</span></dd>').join('')
  ).join('');
  const label=compact?data.title.replace(' 시즌 ',' '):data.title;
  const dates=compact&&data.start.slice(0,7)===data.end.slice(0,7)
    ?shortDate(data.start)+'~'+data.end.slice(8):shortDate(data.start)+' ~ '+shortDate(data.end);
  const focus=card.querySelector(':focus')?.className;
  card.innerHTML=`<div class="record-top">
    <span class="record-label"><svg class="icon" aria-hidden="true"><use href="#i-star"/></svg>최근 집계</span>
    <h2>${escape(label)} <i>·</i> ${escape(data.boss)}</h2>
    <time title="${data.start} ~ ${data.end}">${dates}</time>
    <a class="record-source" href="${origin+data.path}" target="_blank" rel="noopener noreferrer" aria-label="트릭컬 레코드 열기">트릭컬 레코드<svg class="icon" aria-hidden="true"><use href="#i-out"/></svg></a>
  </div>
  <button type="button" class="record-trigger" aria-expanded="${expanded}" aria-controls="record-lineup">
    <span class="record-heading"><span class="record-title"><span class="sample">1~300위</span> <span class="title-text">픽률 TOP 3</span></span>
      <span class="record-toggle"><span>인기 조합</span><svg class="icon" aria-hidden="true"><use href="#i-next"/></svg></span></span>
    <span class="record-rates">${stars}</span>
  </button>
  <div class="record-drawer" id="record-lineup" ${expanded?'':'inert'}><div class="record-clip">
    <div class="record-formation"><h3>1~100위 인기 조합</h3><span>최고 ${escape(data.level)}</span>
      <dl>${columns}</dl>
    </div>
  </div></div>`;
  for(const img of card.querySelectorAll('[data-hero]')){
    const name=img.dataset.hero,bytes=data.portraits?.[name];
    img.referrerPolicy='no-referrer';
    img.onerror=()=>{img.hidden=true;};
    if(typeof bytes==='string'&&bytes.length<470000&&/^UklGR[A-Za-z0-9+/]+=*$/.test(bytes))
      img.src='data:image/webp;base64,'+bytes;
    else img.src=origin+'/images/character/'+encodeURIComponent(name)+'.webp';
  }
  const trigger=card.querySelector('.record-trigger');
  const syncHeading=()=>{
    if(!compact)return;
    trigger.querySelector('.sample').textContent=expanded?'1~100위':'1~300위';
    trigger.querySelector('.title-text').textContent=expanded?'인기 조합':'픽률 TOP 3';
    trigger.querySelector('.record-toggle span').textContent=expanded?'픽률 보기':'인기 조합';
  };
  syncHeading();
  trigger.addEventListener('click',()=>{
    expanded=!expanded;
    syncHeading();
    trigger.setAttribute('aria-expanded',String(expanded));
    trigger.nextElementSibling.toggleAttribute('inert',!expanded);
    if(compact&&expanded)revealLineup(card,trigger.nextElementSibling);
    if(document.documentElement.dataset.motion==='on'){
      trigger.querySelector('.record-toggle').animate?.(
        [{scale:'.965'},{scale:'1.025',offset:.58},{scale:'1'}],
        {duration:225,easing:'cubic-bezier(.19,.8,.31,1)'});
    }
  });
  if(focus==='record-trigger'||focus==='record-source')card.querySelector('.'+focus).focus({preventScroll:true});
}

async function refresh(){
  if(!active?.isConnected || document.hidden || Date.now()-checked<1800000)return;
  checked=Date.now();
  try{
    const res=await fetch(url,{cache:'no-cache',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6500)});
    if(!res.ok)throw Error('집계 응답 '+res.status);
    const data=await res.json();
    if(!valid(data)||data.end<(current||first).end)throw Error('집계 검증 실패');
    const raw=JSON.stringify(data);
    if(raw===JSON.stringify(current))return;
    current=data;
    if(active?.isConnected)draw(active,current);
    try{localStorage.setItem(key,raw);}catch{}
  }catch{
    // Keep the last complete card on network failure, and retry sooner.
    checked=Date.now()-1500000;
    if(!current){current=first;if(active?.isConnected)draw(active,current);}
  }
}
export function snapshot(){return current||first;}
export async function mount(content,view){
  if(!await ready)return;
  const home=content.querySelector('.toc');
  const slot=home?.querySelector('#home-stats');
  if(!slot||home.querySelector('.record-review'))return;
  const card=document.createElement('section');
  card.className='record-review';
  card.setAttribute('aria-label','최근 집계');
  slot.replaceChildren(card);
  active=card;
  if(view){
    expanded=view==='team';
    draw(card,snapshot());
    card.querySelector('.record-trigger').focus({preventScroll:true});
    card.scrollIntoView({block:'center',behavior:'instant'});
  }else if(current)draw(card,current);
  else card.textContent='최근 집계를 불러오는 중…';
  refresh();
}
document.addEventListener('visibilitychange',refresh);
window.setInterval(refresh,300000);

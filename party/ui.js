'use strict';
const $=s=>document.querySelector(s);
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const colors=[['#e3f6e5','#18674b'],['#e2edff','#2858a2'],['#ffe3e2','#ab3843'],['#fff0c9','#885609'],['#eee3ff','#70469f'],['#d9f2f3','#116471']];
const tint=i=>'style="--tint:'+colors[i][0]+';--tone:'+colors[i][1]+'"';
const portrait=p=>'<img width="64" height="64" src="portraits/'+p.file+'.webp" alt="" decoding="async">';
function duty(p){
 if(p.tank||p.deal)return p.role;
 if(p.healer)return '힐러';
 if(p.barrier)return '보호막';
 if(p.mit)return '피해 경감';
 if(p.sp)return 'SP 지원';
 return p.flags.includes('h')?'보조 회복':'지원';
}
const sample=new Set(parseNames('왕르핀 실비아 벨라 모모 우이 비비(신성) 슈로 우로스 힐데').found);
const ordered=pool.map(p=>p.id).sort(fitFirst).map(i=>pool[i]);
const listInfo=rows.map(([,,,,,,,,stars,eldyne])=>({stars,eldyne,grade:eldyne?'엘다인':stars+'성'}));
const roleViews={
 heal:{key:'recovery',other:'aid',name:'힐러',minor:'보조 회복 · 힐러 자리 제외',factors:['대상','회복 기준','반복','첫 발동']},
 shield:{key:'barrier',other:'conditional',name:'아군 보호막',minor:'조건부 · 고학년 보호막',factors:['대상','비율','지속','첫 발동']}
};
for(const view of Object.values(roleViews)){
 const members=pool.filter(p=>p[view.key]);
 for(const p of members){
  const r=p[view.key];
  r.rank=1+members.filter(q=>q[view.key].score>r.score).length;
  r.tie=members.some(q=>q!==p&&q[view.key].score===r.score);
 }
}
const laneButtons=$('#laneFilters');
let laneFilter='';
const storeKey='trickcal.beginner.inv.1';
let inspected=null;
let selected=new Set(),locked=new Set(),filter=-1,results=null,swap=null,chosenTeam=null,toastTimer;
const label=i=>pool[i].short;
const toSet=names=>new Set(names.map(name=>byName.get(norm(name))).filter(i=>pool[i]));
function cacheFail(){$('#storage').textContent='자동 저장이 꺼져 있어. 페이지를 닫기 전에 파티를 복사해 줘.'}
try{
 const data=JSON.parse(localStorage.getItem(storeKey));
 if(data){
  selected=toSet(data.selected);
  for(const id of toSet(data.locked))if(selected.has(id)&&locked.size<6&&[...locked].filter(i=>pool[i].l===pool[id].l).length<3)locked.add(id);
 }
}catch{cacheFail()}
function save(){
 try{localStorage.setItem(storeKey,JSON.stringify({selected:[...selected].map(i=>pool[i].name),locked:[...locked].map(i=>pool[i].name)}))}catch{cacheFail()}
}
function notify(msg,action){
 const box=$('#notice');clearTimeout(toastTimer);box.hidden=false;box.textContent=msg;
 if(action){const btn=document.createElement('button');btn.textContent='되돌리기';btn.onclick=()=>{box.hidden=true;action()};box.append(btn)}
 toastTimer=setTimeout(()=>box.hidden=true,action?5400:2100);
}
function gradeMark(p){
 const {stars,eldyne,grade}=listInfo[p.id];
 return '<span aria-hidden="true" class="grade '+(eldyne?'eldyne':'stars-'+stars)+'" title="'+grade+'">'+
  (eldyne?'✦ 엘다인':'★'.repeat(stars))+'</span>';
}
function rowButton(p,view,details){
 const m=listInfo[p.id],own=selected.has(p.id),r=view&&p[view.key];
 const rank=r?(r.tie?'공동 ':'')+r.rank+'위 · '+r.score+'점':view?(view.key==='recovery'?'보조 회복':'조건부'):fitNames[p.fit];
 const reason=view?(r?r.note:p[view.other]):p.use;
 const breakdown=r?view.factors.map((v,i)=>v+' '+r.parts[i]).join(' · ')+' ('+r.ticks+'틱)':'';
 const meta=[p.trait,p.lane==='전체열'?'자유':p.lane,duty(p)].join(' ');
 const description=p.name+' · '+meta+' · '+m.grade+' · '+rank+' · '+reason+(breakdown?' '+breakdown:'');
 const name='<span class="name">'+p.short+'</span>';
 const labels=details?'<span class="review-copy"><span class="review-head">'+name+'<em>'+rank+'</em></span><span class="review-meta">'+meta+'</span><span class="review-text">'+reason+'</span>'+
  (breakdown?'<span class="score-parts">'+breakdown+'</span>':'')+'</span>':name;
 return '<button data-pick="'+p.id+'" aria-pressed="'+own+'" aria-label="'+description+'" title="'+description+'" '+tint(p.c)+'><span class="orb">'+portrait(p)+gradeMark(p)+'</span>'+labels+'<i class="mark">'+icon('check')+'</i></button>';
}
function listMarkup(items,mode,details){
 const view=roleViews[mode],renderRow=p=>rowButton(p,view,details);
 if(mode==='name')return items.sort((a,b)=>a.name.localeCompare(b.name,'ko')).map(renderRow).join('');
 if(view)items.sort((a,b)=>(b[view.key]?.score||0)-(a[view.key]?.score||0));
 const groups=view?[view.name,view.minor]:mode==='tier'?Object.values(fitNames):['엘다인','3성','2성','1성'];
 return groups.map((name,index)=>{
  const group=items.filter(p=>view?(p[view.key]?0:1)===index:(mode==='tier'?fitNames[p.fit]:listInfo[p.id].grade)===name);
  if(!group.length)return '';
  return '<h4 class="list-group group-'+index+'">'+name+' <small>'+group.length+'명</small></h4>'+group.map(renderRow).join('');
 }).join('');
}
$('#filters').innerHTML=['전체',...traits].map((t,i)=>'<button type="button" data-filter="'+(i-1)+'">'+t+'</button>').join('');
function showList(reset=true){
 const query=norm($('#q').value),mine=$('#owned').checked;
 // A selection does not change a normal grid. Keep its scroll position and focus.
 if(!reset&&!mine){
  for(const button of $('#list').querySelectorAll('[data-pick]')){
   const pressed=String(selected.has(+button.dataset.pick));
   if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
  }
  return;
 }
 const mode=$('#order').value,view=roleViews[mode];
 $('#scoring').hidden=!view;
 if(view)$('#scoring').textContent=view.name+' 순위 · 전체 기준 · 10점 만점  ⓘ';
 $('#readFit').disabled=!!view;
 if(view)$('#readFit').checked=true;
 const parsed=query?parseNames($('#q').value).found:[];
 const items=ordered.filter(p=>{
  if(view&&!p[view.key]&&!p[view.other])return false;
  if(mine&&!selected.has(p.id))return false;
  if(filter>=0&&filter!==p.c)return false;
  if(laneFilter&&p.lane!==laneFilter)return false;
  return !query||(parsed.length>1&&parsed.includes(p.id))||[p.name,...p.aliases].some(k=>norm(k).includes(query));
 });
 const list=$('#list'),y=list.scrollTop;
 $('#wipe').hidden=!$('#q').value;
 $('#matches').textContent=items.length+'명';
 for(const b of $('#filters').children)b.setAttribute('aria-pressed',+b.dataset.filter===filter);
 for(const b of laneButtons.children)b.setAttribute('aria-pressed',b.dataset.lane===laneFilter);
 const empty=mine&&!selected.size?'선택한 사도가 없어.':query?'검색어와 필터를 확인해 줘.':'조건에 맞는 사도가 없어.';
 const details=$('#readFit').checked||!!(query&&items.length===1);
 list.classList.toggle('with-review',details);
 list.innerHTML=items.length?listMarkup(items,mode,details):'<p>'+empty+' <button type="button" data-clear-list>필터 초기화</button></p>';
 list.scrollTop=reset?0:y;
}
const overview=$('#chosen'),faces=$('#pickedFaces'),roster=$('#roster');
function fitFaces(){
 const n=selected.size;
 if(!n)return;
 // Try each row count and choose the largest square that keeps all faces visible.
 const width=faces.clientWidth-8,height=faces.clientHeight-8;
 const gap=n<=12?4:n<=40?2:1;
 let cols=n,size=Math.min(48,Math.floor((width-gap*(n-1))/n));
 if(n>6){
  size=0;
  for(let rows=1;rows<=n;rows++){
   const count=Math.ceil(n/rows);
   const side=Math.floor(Math.min((width+gap)/count,(height+gap)/rows)-gap);
   if(side>size){size=side;cols=count}
   if((height+gap)/(rows+1)-gap<=size)break;
  }
 }
 faces.style.setProperty('--cols',cols);
 faces.style.setProperty('--size',Math.max(1,size)+'px');
 faces.style.setProperty('--gap',gap+'px');
}
new ResizeObserver(fitFaces).observe(faces);
function showChips(){
 const pins=requiredPicks(selected,locked);
 const deferred=[...locked].filter(id=>!pins.has(id));
 const n=selected.size;
 $('#num').textContent=n+'명';
 $('#reset').textContent=n?'비우기':'예시 불러오기';
 overview.disabled=!n;
 overview.setAttribute('aria-label',n?'선택한 사도 '+n+'명 전체 보기 및 고정·빼기':'선택한 사도가 없어.');
 faces.innerHTML=[...selected].map(i=>{
  const pin=pins.has(i),name=label(i);
  return '<span class="picked'+(pin?' pinned':'')+'" data-face="'+i+'" title="'+name+(pin?' · 고정':'')+'" '+tint(pool[i].c)+'>'+portrait(pool[i])+(pin?icon('star'):'')+(n<=6?'<b>'+name.replace(/(\(.+\))$/,'<span>$1</span>')+'</b>':'')+'</span>';
 }).join('');
 fitFaces();
 $('#chosen small').textContent=deferred.length?'고정 보류 '+deferred.length+'명 · 전체 보기에서 확인':
  selected.has(royalId)?'왕르핀 자동 고정 · 총 '+pins.size+'명 고정':
  pins.size?pins.size+'명 고정':n?'사진을 눌러 고정하거나 빼기':'꼭 쓸 사도는 별을 눌러 고정해 줘.';
 if(roster.open){
  if(!n){roster.close();return}
  showRoster();
 }
}
function showRoster(){
 const pins=requiredPicks(selected,locked);
 const deferred=[...locked].filter(id=>!pins.has(id));
 $('#rosterCount').textContent=selected.size+'명';
 const hint=$('#rosterHint');
 hint.classList.toggle('warn',!!deferred.length);
 hint.textContent=deferred.length?'왕르핀 자리를 먼저 확보했어. '+deferred.map(label).join('·')+' 고정은 잠시 보류돼. 다른 별을 풀면 다시 적용돼.':'★로 파티에 고정하고 ×로 명단에서 뺄 수 있어.';
 const chips=$('.chips'),top=chips.scrollTop;
 chips.innerHTML=[...selected].map(i=>{
  const pin=pins.has(i),auto=i===royalId;
  return '<div class="chip '+(pin?'pinned':'')+'"><button data-lock="'+i+'" aria-label="'+label(i)+' · '+listInfo[i].grade+(auto?' 0순위 자동 고정':' 고정')+'" aria-pressed="'+pin+'"'+(auto?' disabled':'')+'>'+icon('star')+'<span class="roster-photo">'+portrait(pool[i])+gradeMark(pool[i])+'</span>'+label(i)+(auto?' · 0순위':'')+'</button><button data-del="'+i+'" aria-label="'+label(i)+' 빼기">'+icon('close')+'</button></div>';
 }).join('');
 chips.scrollTop=top;
}
overview.onclick=e=>{
 const face=e.target.closest('[data-face]');
 showRoster();roster.showModal();
 const chips=$('.chips');
 chips.scrollTop=0;
 if(face){
  const row=chips.querySelector('[data-lock="'+face.dataset.face+'"]').parentElement;
  row.classList.add('located');
  chips.scrollTop+=row.getBoundingClientRect().top-chips.getBoundingClientRect().top-(chips.clientHeight-row.offsetHeight)/2;
 }
};
$('#closeRoster').onclick=()=>roster.close();
roster.addEventListener('click',e=>{
 const button=e.target.closest('[data-lock],[data-del]');
 if(!button)return;
 const {lock,del}=button.dataset;
 const next=button.closest('.chip').nextElementSibling||button.closest('.chip').previousElementSibling;
 const focus=lock!==undefined?'[data-lock="'+lock+'"]':next?'[data-del="'+next.querySelector('[data-del]').dataset.del+'"]':null;
 if(lock!==undefined)pin(+lock);
 else toggle(+del);
 if(roster.open&&focus)roster.querySelector(focus)?.focus({preventScroll:true});
});
function clearSearch(){
 $('#q').value='';$('#feedback').textContent='';
}
function resetFilters(){
 clearSearch();filter=-1;laneFilter='';$('#owned').checked=false;
 if(roleViews[$('#order').value]){$('#order').value='tier';$('#readFit').checked=showRatings}
}
// A shorter result can reduce the page's scroll range on a wide screen.
// Keep just the visible space until the user scrolls back up.
let heldY=0;
function releaseHeight(){
 if(!heldY)return;
 document.body.style.minHeight='';
 heldY=0;
}
window.addEventListener('scroll',()=>{if(scrollY<heldY-1)releaseHeight()},{passive:true});
window.addEventListener('resize',releaseHeight);
function update(reset=false){
 if(scrollY>0&&$('#picker').getBoundingClientRect().bottom>0){
  heldY=scrollY;
  document.body.style.minHeight=Math.ceil(heldY+document.documentElement.clientHeight)+'px';
 }
 inspected=null;swap=null;save();showChips();showList(reset);render();
}
function toggle(id){
 $('#notice').hidden=true;const add=!selected.has(id);
 if(!add){selected.delete(id);locked.delete(id)}else selected.add(id);
 update();
}
function pin(id){
 if(id===royalId)return;
 const pinWarning=msg=>{const hint=$('#rosterHint');hint.classList.add('warn');hint.textContent=msg};
 const pins=requiredPicks(selected,locked);
 if(locked.has(id))locked.delete(id);
 else{
  if(pins.size>=6)return pinWarning('사도는 6명까지 고정할 수 있어.');
  if(pool[id].l>=0&&[...pins].filter(k=>pool[k].l===pool[id].l).length>=3)return pinWarning('한 열에는 3명까지만 고정해 줘.');
  locked.add(id);
 }
 update();
}
function laneView(team){
 let index=0;
 const info=team.ids.map((i,k)=>{
  const p=pool[i],c=p.c===5?team.synergy.assign[index++]:p.c;
  const face=portrait(p);
  return {p,c,l:team.positions[k],content:'<div class="slot '+(i===royalId?'crown':'')+'" '+tint(c)+'><span class="face">'+face+'</span><div>'+(i===royalId?'<span class="zero">0순위</span>':'')+'<b>'+(i!==royalId&&locked.has(i)?'<span title="고정">★ </span>':'')+p.short+'</b><span class="sub"><em>'+traits[c]+'</em> '+duty(p)+'</span></div></div>'};
 });
 const body=lanes.map((l,i)=>{
  const col=info.filter(x=>x.l===i);
  return '<section class="lane"><h3>'+l+' <small>'+col.length+'</small></h3>'+(col.map(x=>x.content).join('')||'<div class="blank">빈 열</div>')+'</section>';
 }).join('');
 const assigned=info.filter(x=>x.p.c===5).map(x=>x.p.short+' '+traits[x.c]);
 const counts=team.synergy.counts.flatMap((n,i)=>n?[traits[i]+' '+n+'명 (+'+points[n]+'%)']:[]).join(' · ');
 return '<div class="board">'+body+'</div><div class="summary"><b>'+counts+'</b><span>체력 · 주는 피해 +'+team.synergy.value+'%</span></div>'+
 (info.some(x=>x.p.l<0)?'<p class="note">전체열 · '+info.filter(x=>x.p.l<0).map(x=>x.p.short+' → '+lanes[x.l]).join(' / ')+' (빈자리 기준, 이동 가능)</p>':'')+
 (assigned.length?'<p class="note"><strong>공명 설정</strong>　'+assigned.join(' / ')+'</p>':'');
}
const fmt=names=>names.join('·');
const skillLink=p=>'<a class="skill" target="_blank" rel="noopener noreferrer" href="https://mediate1082.github.io/trickcal-guide/apostle/'+p.file+'.html#:~:text='+encodeURIComponent(p.skill)+'">'+p.skill+' ↗</a>';
const patternName=p=>p==='6'?'6단일':p;
function requirementLine(t){
 return '<div class="required"><strong>'+patternName(t.synergy.pattern)+'</strong>'+
  essentials.map(([key,name])=>'<span>'+icon('check')+name+' '+t[key]+'명</span>').join('')+'</div>';
}
const benefits=t=>[t.mit&&'피해 경감',t.sp&&'SP 공급',t.phys&&t.phys<t.deal&&'물리·마법 병행',t.taunt&&'도발',t.shield&&'아군 보호막'].filter(Boolean);
function invasionNotes(t){
 const royal=t.ids.includes(royalId);
 let core='';
 if(royal){
  const heading=t.royalFormation?'왕르핀 + 활발 4명':'왕르핀 0순위';
  const formation=t.royalFormation?'활발 4명에 왕르핀을 포함한 순수 2명까지 맞춰 체력과 주는 피해가 75% 증가해.':
   '왕르핀을 먼저 넣고 딜러·탱커·힐러를 갖춘 '+patternName(t.synergy.pattern)+' 조합으로 맞췄어.';
  const support=t.ids.some(i=>pool[i].name==='우이')?' 우이의 개굴비로 왕르핀의 체력과 SP를 채울 수 있어.':'';
  core='<p class="core"><strong>'+heading+'</strong> '+formation+support+'</p>';
 }
 const who=(field,score)=>fmt(t.ids.map(i=>pool[i]).filter(p=>score&&(field==='heal'?p.recovery?.score:shieldValue(p,t.cols))===score).map(p=>p.short));
 const heal=who('heal',t.healScore),shield=who('shield',t.shieldScore);
 const scores='힐러 '+heal+' '+t.healScore+'점'+(shield?' · 보호막 '+shield+' '+t.shieldScore+'점':'');
 const warnings=t.ids.map(i=>pool[i]).filter(p=>p.fit>=3||p.name==='우이(기억)'||p.name==='실비아').map(p=>'<p class="fit-warn"><b>'+p.short+'</b> '+p.use+'</p>').join('');
 return core+'<div class="guide-source"><button class="guide-btn" data-score>역할 점수 ⓘ</button><span>'+scores+'</span></div>'+warnings;
}
function why(t,ids){
 const manual=[...requiredPicks(ids,locked)].filter(id=>id!==royalId);
 const ps=t.ids.map(i=>pool[i]),names=fn=>fmt(ps.filter(fn).map(p=>p.short));
 const block=ps.filter(p=>!p.deal||p.mit||p.sp||p.heal||p.shield||p.rescue).map(p=>{
  const traits=[p.taunt?'도발':p.tank?'탱커':'',p.healer?'회복':p.rescue?'긴급 회복':p.aid&&(p.flags.includes('h')||p.flags.includes('H'))?'보조 회복':'',effectiveShield(p.id,t.cols)&&'보호막',p.mit&&'피해 경감',p.sp&&'SP'].filter(Boolean);
  return p.short+'('+(traits.join('·')||'지원')+')';
 });
 const multi=names(p=>p.area),single=ps.filter(p=>p.deal&&!p.area).map(p=>p.short+'('+(p.name==='우이(기억)'?'고학년 광역':p.attack)+')');
 const forced=requiredPicks(ids,locked).size===6?'여섯 자리가 모두 고정됐어.':ids.size===6?'선택한 여섯 명이 모두 출전해.':!results.length?'한 명만 바꿔서 성격과 역할을 유지할 수 있는 후보가 없어.':'';
 const roleSummary='침략 우선 '+t.core+'명 · 바로 활용 '+(t.ready-t.core)+'명'+(t.ready<6?' · 그 외 '+(6-t.ready)+'명':'');
 const flexibility=forced?forced:(manual.length?'★ '+manual.map(label).join('·')+' 고정 · ':'')+roleSummary;
 const attacks=[multi&&multi+'(다수 공격)',single.length&&single.join(', ')].filter(Boolean).join(', ');
 return '<section class="evidence"><div class="line"><h3>'+(forced||swap!==null?'이 파티의 역할':'왜 이 6명일까?')+'</h3><button class="guide-btn" data-how>선발 순서 ↗</button></div>'+
 '<p class="basis">'+flexibility+'</p>'+invasionNotes(t)+
 (block.length?'<div class="roleline"><b>생존·지원</b><span>'+block.join(', ')+'</span></div>':'')+
 (attacks?'<div class="roleline"><b>적 정리</b><span>'+attacks+(t.phys&&t.phys<t.deal?' · 물리와 마법을 모두 써.':'')+'</span></div>':'')+
 '</section>';
}
function formationLoss(alt){
 const l=alt.synergy.counts[lively];
 return '활발이 '+l+'명으로 줄어 4명 효과를 잃어';
}
function rosterNotes(t){
 const ps=t.ids.map(i=>pool[i]).sort((a,b)=>b.tank-a.tank||b.heal-a.heal||b.deal-a.deal);
 const cards=ps.map(p=>{
  let insight='';
  const choices=results.filter(r=>r.out===p.id);
  if(p.id===royalId)insight='0순위 주력 딜러 · 보유하면 항상 편성';
  else if(locked.has(p.id))insight='★ 직접 고정한 자리';
  else if(swap===null&&choices.length){
   const r=chooseDefault(choices),i=difference(t,r.test);
   const alt=r.test;
   const brief=loss(t,alt,i);
   insight=i<0?label(r.add)+' 선택도 동급이야. 더 키운 쪽을 써.':label(r.add)+' 투입 시 '+brief;
  }
  return '<div class="fact">'+portrait(p)+'<div><b>'+p.short+'</b> '+skillLink(p)+'<p><b>'+fitNames[p.fit]+'</b> · '+p.use+'</p><p>'+p.note+'</p>'+(insight?'<p class="choice">'+insight+'</p>':'')+'</div></div>';
 }).join('');
 const listed=ps.filter(p=>p.guide).map(p=>p.short);
 const reference=listed.length?'<p class="foot"><a class="skill" target="_blank" rel="noopener noreferrer" href="https://mediate1082.github.io/trickcal-guide/recommend.html#content/invasion">가이드 침략 명단과 비교 ↗</a> · '+fmt(listed)+' 수록 (가산점 없음)</p>':'';
 const dealer=ps.filter(p=>p.area),front=ps.filter(p=>p.tank);
 const raise=(t.ids.includes(royalId)?'왕르핀의 공격 장비부터 올려 봐. ':dealer.length?'적이 쌓이면 '+fmt(dealer.map(p=>p.short))+' 중 더 키운 한 명의 공격 장비부터 올려 봐. ':'')+
 (front.length?'회복을 받기 전에 '+fmt(front.map(p=>p.short))+' 쪽이 무너지면 체력·방어 장비부터 챙겨.':'');
 return '<details class="skillnotes" id="notes"><summary>6명 각자의 침략 평가와 스킬 보기</summary>'+cards+reference+'<p class="foot">스킬 이름을 누르면 사도 가이드가 열려. 어사이드 미개방 기준이야.</p></details>'+
 (raise?'<div class="train"><b>육성 순서</b> '+raise+'</div>':'');
}
function loss(base,alt,idx){
 if(idx<0)return '이 기준에서는 동급이야.';
 const role=t=>'탱커 '+t.tank+'명·딜러 '+t.deal+'명';
 const lost=benefits(base).filter(x=>!benefits(alt).includes(x));
 return [
  ()=>formationLoss(alt)+'.',
  ()=>'딜러가 한 명만 남아.',
  ()=>'저학년부터 여러 적을 공격할 딜러가 빠져.',
  ()=>role(base)+' 구성이 '+role(alt)+'으로 바뀌어.',
  ()=>'힐러가 한 명 더 들어가서 역할이 겹쳐.',
  ()=>'첫 회복과 지속력을 반영한 힐러 점수가 '+base.healScore+'점에서 '+alt.healScore+'점으로 내려가.',
  ()=>'침략 우선과 바로 활용을 합친 인원이 '+base.ready+'명에서 '+alt.ready+'명으로 줄어.',
  ()=>'침략 우선 사도가 '+base.core+'명에서 '+alt.core+'명으로 줄어.',
  ()=>'후순위 사도가 한 명 늘어.',
  ()=>patternName(base.synergy.pattern)+' 조합이 '+patternName(alt.synergy.pattern)+' 조합으로 바뀌어 성격 효과가 '+(base.synergy.value-alt.synergy.value)+'%p 줄어.',
  ()=>lost.join(', ')+' 효과가 빠져.',
  ()=>'힐러 점수가 '+base.healScore+'점에서 '+alt.healScore+'점으로 내려가.',
  ()=>'아군 보호막 점수가 '+base.shieldScore+'점에서 '+alt.shieldScore+'점으로 내려가.'
 ][idx]();
}
function explain(base,row){
 const alt=row.test,idx=difference(base,alt),out=pool[row.out];
 if(idx<0)return '<b>이 기준에선 동급이야.</b> 더 키운 사도를 써도 돼.';
 return '<b>'+out.short+' 추천 이유 · '+rules[idx][0]+'</b><p>'+loss(base,alt,idx)+'</p>';
}
function chooseDefault(options){
 return options.find(r=>pool[r.out].role===pool[r.add].role&&pool[r.out].heal===pool[r.add].heal&&pool[r.out].shield===pool[r.add].shield)||options[0];
}
function comparePanel(team){
 if(!results.length)return '';
 const example=team.royalFormation&&results.find(r=>r.test.royalFormation<team.royalFormation&&pool[r.out].role===pool[r.add].role);
 let row=results[swap??inspected]||example||chooseDefault(results);
 inspected=results.indexOf(row);
 const p=pool[row.out],q=pool[row.add],test=row.test;
 const options=(list,active)=>[...new Set(list)].map(i=>'<option value="'+i+'"'+(i===active?' selected':'')+'>'+label(i)+' · '+duty(pool[i])+'</option>').join('');
 const optionA=options(team.ids.filter(id=>results.some(r=>r.out===id)),row.out);
 const optionB=options(results.filter(r=>r.out===row.out).map(r=>r.add),row.add);
 const item=(who,what,opts)=>'<label>'+portrait(who)+'<select aria-label="'+(what==='out'?'기본 파티에서 뺄 사도':'대신 넣을 보유 사도')+'" data-versus="'+what+'">'+opts+'</select></label>';
 const v=team.synergy.value,w=test.synergy.value;
 const diff=v===w?patternName(team.synergy.pattern)+' · +'+v+'% 유지':patternName(team.synergy.pattern)+' (+'+v+'%) → '+patternName(test.synergy.pattern)+' (+'+w+'%)';
 return '<section class="versus"><div class="line"><h3>한 자리 바꿔 보면?</h3><small>조건을 지키는 교체만 표시</small></div>'+
 '<div class="switcher">'+item(p,'out',optionA)+'<span aria-hidden="true">→</span>'+item(q,'add',optionB)+'</div>'+
 '<div class="reason" role="status">'+explain(team,row)+'</div>'+
 '<div class="diffskill"><p><strong>'+p.short+' · '+fitNames[p.fit]+'</strong> '+p.use+'</p><p><strong>'+q.short+' · '+fitNames[q.fit]+'</strong> '+q.use+'</p></div>'+
 '<div class="line bottom"><strong>'+diff+'</strong><button class="light" data-swap="'+(swap!==null?-1:inspected)+'">'+(swap!==null?'기본 추천으로':'교체안 보기')+'</button></div></section>';
}
const roleIcons={'딜러':'sword','탱커':'shield','힐러':'heart'};
function vacancyPanel(need,missing){
 if(!need&&!missing.length)return '';
 // Capacity and missing roles overlap. A required healer can also fill an open slot.
 const roles=missing.map(role=>{
  const symbol=roleIcons[role];
  return '<div class="vacancy '+symbol+'">'+icon(symbol)+'<strong>'+role+'</strong><span>1명 필요</span></div>';
 });
 if(!roles.length)roles.push('<div class="vacancy">'+icon('group')+'<strong>'+need+'명 더 필요해</strong></div>');
 const note=missing.length&&need>missing.length?'<p class="vacancy-count">이 역할을 포함해 <b>'+need+'명</b>을 더 골라 줘.</p>':'';
 return '<div class="vacancies">'+roles.join('')+'</div>'+note;
}
function partial({need,missing,release,suggestions,blocked}){
 const pins=requiredPicks(selected,locked);
 const picked=[...pins,...[...selected].filter(i=>!pins.has(i))],{positions}=place(picked);
 const rows=lanes.map((l,j)=>picked.filter((i,k)=>positions[k]===j));
 const title=need||missing.length?'부족한 자리':release.length||blocked?'고정한 자리를 확인해 줘':'성격 조합을 맞출 수 없어';
 const slot=(id)=>{const p=pool[id];return '<div class="slot" '+tint(p.c)+'><span class="face">'+portrait(p)+'</span><div><b>'+p.short+'</b><span class="sub">'+p.trait+' '+duty(p)+'</span></div></div>'};
 const board=need&&picked.length<6?'<div class="board">'+rows.map((col,j)=>'<section class="lane"><h3>'+lanes[j]+'</h3>'+(col.slice(0,3).map(slot).join('')||'<div class="blank">빈 열</div>')+'</section>').join('')+'</div>':'';
 const traitsInRoster=traits.map((name,i)=>{const n=picked.filter(id=>pool[id].c===i).length;return n?name+' '+n+'명':''}).filter(Boolean);
 const hints=[];
 if(missing.includes('힐러'))hints.push('‘힐러순’에서 주 힐러를 골라 줘. 보호막과 보조 회복만으로는 힐러 자리를 채울 수 없어.');
 if(need&&picked.length>6-need)hints.push('한 열에 3명까지 배치할 수 있어. '+lanes.filter((l,j)=>rows[j].length<3).join(' 또는 ')+' 사도를 더 골라 줘.');
 if(release.length)hints.push(fmt(release.map(label))+' 고정을 풀면 지금 보유한 사도만으로 편성할 수 있어.');
 else if(blocked)hints.push('고정을 유지하면 필수 역할과 성격 조합을 동시에 맞출 수 없어. 별을 일부 풀어 줘.');
 else if(!need&&!missing.length)hints.push('공명까지 계산해도 이 명단으로 세 역할과 성격 조합을 동시에 맞출 수 없어.');
 else if(!missing.length)hints.push(picked.includes(royalId)?'활발 4명과 왕르핀을 포함한 순수 2명을 먼저 맞춰 봐.':'같은 성격끼리 짝을 맞춰 봐. 공명으로도 부족한 자리를 채울 수 있어.');
 const advice=suggestions.length?'<section class="learn"><h3>갖고 있다면 한 명만 더 추가해 봐</h3><p class="basis">아래 사도는 현재 명단에 없어. 각자 한 명만 추가했을 때 가능한 조합이야.</p><div class="next-list">'+suggestions.map(({id,pattern})=>{
  const p=pool[id];return '<button data-own="'+id+'" aria-label="'+p.name+' 보유 명단에 추가">'+portrait(p)+'<span><b>'+p.short+'</b><small>'+p.trait+' · '+p.lane+' · '+duty(p)+'</small></span><em>'+patternName(pattern)+'</em><strong>+ 추가</strong></button>';
 }).join('')+'</div></section>':'';
 return '<div class="line"><h2>'+icon('star')+title+'</h2><button class="guide-btn" data-how>편성 조건 ↗</button></div>'+
  vacancyPanel(need,missing)+
  (hints.length?'<p class="warn">'+hints.join(' ')+'</p>':'')+
  '<p class="baseonly"><b>4+2 · 2+2+2 · 6단일</b> 딜러·탱커·힐러 최소 1명씩</p>'+
  '<p class="basis">보유 성격　'+traitsInRoster.join(' · ')+'</p>'+board+advice;
}
function render(){
 const demo=!selected.size;
 const ids=demo?sample:selected;
 const team=recommend(ids,locked);
 const answer=$('#answer');
 const jumpButton=$('#jump');
 if(!team){
  chosenTeam=null;results=[];swap=null;inspected=null;
  const gaps=gapsFor(selected,locked);
  const {need,missing,release,blocked}=gaps;
  answer.innerHTML=partial(gaps);
  const message=missing.length?missing.join('·')+' 필요':need?need+'명 더 필요해':release.length||blocked?'고정 확인':'성격 조합 확인';
  jumpButton.classList.add('incomplete');
  jumpButton.textContent=message+' ↓';
  return jump();
 }
 jumpButton.classList.remove('incomplete');
 jumpButton.textContent='추천 파티 보기';
 results=changes(team,ids,locked);
 if(swap!==null&&!results[swap])swap=null;
 chosenTeam=swap===null?team:results[swap].test;
 const t=chosenTeam;
 const notesOpen=$('#notes')?.open;
 const tag=swap!==null?'<b>교체안</b>':demo?'<b class="demo">예시</b>':'';
 let html='<div class="line"><h2>'+icon('star')+'추천 파티 '+tag+'</h2>'+(demo?'<button class="light" id="example">직접 해보기</button>':'<button class="light" id="copy">'+icon('copy')+'파티 복사</button>')+'</div>';

 html+='<p class="baseonly"><b>어사이드 미개방</b> 순한맛 초반 · 같은 육성도 기준</p>';
 if(demo)html+='<p class="demohelp">예시 '+sample.size+'명으로 계산했어. 보유 사도를 골라 내 파티를 확인해 봐.</p>';
 html+=requirementLine(t)+laneView(t)+why(t,ids)+comparePanel(team)+rosterNotes(t);
 html+='<p class="foot">순한맛 초반 편성 예시야. 승률이나 클리어를 예측하지 않아.</p>';
 answer.innerHTML=html;if(notesOpen)$('#notes').open=true;jump();
}
function jump(){
 const b=$('#jump'),r=$('#answer').getBoundingClientRect();
 b.hidden=!selected.size||r.top<innerHeight*.72;
}
function copyParty(){
 const t=chosenTeam;let k=0;
 const text=['트릭컬 · 초반 침략 파티 (어사이드 미개방)',...lanes.map((l,j)=>l+'  '+(t.ids.filter((i,k)=>t.positions[k]===j).map(i=>pool[i].name).join(', ')||'없음')),...t.ids.filter(i=>pool[i].c===5).map(i=>pool[i].name+' 공명  '+traits[t.synergy.assign[k++]]),'성격 조합  '+patternName(t.synergy.pattern)+' (+'+t.synergy.value+'%)',essentials.map(([key,name])=>name+' '+t[key]+'명').join(' · ')].join('\n');
 function fallback(){const d=$('#copyBox');d.querySelector('textarea').value=text;d.showModal();d.querySelector('textarea').select()}
 if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(()=>notify('파티를 복사했어.')).catch(fallback);else fallback();
}
function example(){$('#notice').hidden=true;selected=new Set(sample);locked.clear();resetFilters();update(true)}
$('#form').onsubmit=e=>{
 e.preventDefault();
 const {found,unknown}=parseNames($('#q').value);
 if(!found.length){$('#feedback').textContent=unknown.length?'찾지 못한 이름이야. 목록에서 직접 골라 봐.':'사도 이름이나 별명을 먼저 적어 줘.';return}
 $('#notice').hidden=true;const old=selected.size;found.forEach(id=>selected.add(id));
 clearSearch();update(true);
 if(unknown.length){$('#feedback').textContent='다시 확인할 이름 · '+unknown.join(', ');$('#q').value=unknown.join(', ');showList()}
 else if(old===selected.size)$('#feedback').textContent='이미 명단에 있는 사도야.';
};
$('#q').oninput=()=>{$('#feedback').textContent='';showList()};
$('#q').onpaste=e=>{const s=e.clipboardData?.getData('text/plain');if(s&&/[\n\r]/.test(s)){e.preventDefault();const q=$('#q');q.setRangeText(s.replace(/[\n\r]+/g,', ').slice(0,3500),q.selectionStart,q.selectionEnd,'end');q.oninput()}};
$('#wipe').onclick=()=>{clearSearch();showList();$('#q').focus()};
let showRatings=$('#readFit').checked;
$('#readFit').onchange=()=>{showRatings=$('#readFit').checked;showList()};
$('#owned').onchange=()=>showList();
$('#order').onchange=()=>{$('#readFit').checked=showRatings;showList()};
function showScores(){$('#how').showModal();$('#scoreHelp').focus();$('#scoreHelp').scrollIntoView({block:'start'})}
$('#scoring').onclick=showScores;
$('#reset').onclick=()=>{
 if(!selected.size)return example();
 const oldSel=[...selected],oldLock=[...locked];
 selected.clear();locked.clear();resetFilters();update(true);
 notify('명단을 비웠어.',()=>{if(!selected.size){selected=new Set(oldSel);locked=new Set(oldLock);resetFilters();update(true)}});
};
$('#picker').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if('pick'in d)toggle(+d.pick);
 if('filter'in d){filter=+d.filter;showList()}
 if('lane'in d){laneFilter=d.lane;showList()}
 if('clearList'in d){resetFilters();showList()}
});
$('#answer').onchange=e=>{
 const field=e.target.dataset.versus;
 if(!field)return;
 const i=+e.target.value;
 const row=field==='out'?chooseDefault(results.filter(r=>r.out===i)):results.find(r=>r.out===results[inspected].out&&r.add===i);
 if(!row)return;
 inspected=results.indexOf(row);swap=null;
 render();$('[data-versus="'+field+'"]').focus({preventScroll:true});
};
$('#answer').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.own!==undefined){const id=+b.dataset.own;if(!selected.has(id))toggle(id);return}
 if(b.id==='example')example();
 if(b.id==='copy')copyParty();
 if('score'in b.dataset)showScores();
 if('how'in b.dataset){$('#how').showModal();$('#how').scrollTop=0}
 if(b.dataset.swap!==undefined){swap=+b.dataset.swap===-1?null:+b.dataset.swap;render();$('#answer').scrollIntoView({block:'start'});$('#answer').focus({preventScroll:true})}
};
$('#jump').onclick=()=>{$('#answer').scrollIntoView({block:'start'});$('#answer').focus({preventScroll:true})};
window.addEventListener('scroll',jump,{passive:true});window.addEventListener('resize',jump);
$('#about').onclick=()=>{$('#how').showModal();$('#how').scrollTop=0};
$('#closeHow').onclick=()=>$('#how').close();
$('#copyBox button').onclick=()=>$('#copyBox').close();
document.querySelectorAll('.refs a').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer'});
const initialSort=new URLSearchParams(location.search).get('sort');
if(initialSort==='heal'||initialSort==='shield')$('#order').value=initialSort;
showChips();showList();render();

'use strict';
const $=s=>document.querySelector(s);
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const tint=i=>'data-trait="'+traits[i]+'"';
const portrait=p=>'<img width="64" height="64" src="portraits/'+p.file+'.webp" alt="" decoding="async">';
function duty(p,cols,position){
 const label=p.laneEffects?.[position]?.label;
 if(label&&!p.deal)return label;
 if(p.barrier&&(!cols||shieldValue(p,cols))){
  if(p.tank)return '탱·보호막';
  if(p.healer)return sustainLabel;
 }
 if(p.reviveBonus)return '탱·부활';
 if(p.tank&&p.guardCredit)return '탱·전체 피감';
 if(p.damageCap)return 'SP·피감';
 if(p.tank&&p.healer)return '탱·회복';
 if(p.tank||p.deal)return p.role;
 if(p.healer)return '힐러';
 if(p.barrier)return '보호막';
 const target=p.protection.target;
 if(target==='all')return '전체 피감';
 if(target==='priority')return '지정 피감';
 if(target==='wide'||(target==='nearby'&&!p.aid))return '범위 피감';
 if(p.sp)return 'SP 지원';
 return p.aid?'보조 회복':'지원';
}
let ordered=pool.map(p=>p.id).sort(scoreFirst).map(i=>pool[i]);
const roleViews={
 heal:{key:'recovery',other:'aid',name:'힐러',minor:'보조 회복 · 필수 역할 제외'},
 shield:{key:'barrier',other:'conditional',name:'아군 보호막',minor:'조건부 · 고학년 보호막'}
};
for(const view of Object.values(roleViews)){
 const members=pool.filter(p=>p[view.key]);
 for(const p of members){
  const r=p[view.key];
  r.rank=1+members.filter(q=>q[view.key].score>r.score).length;
  r.tie=members.some(q=>q!==p&&q[view.key].score===r.score);
 }
}
const laneButtons=$('#laneFilters'),roleButtons=$('#roleFilters');
let laneFilter='',roleFilter='';
function matchesRole(p){
 if(roleFilter==='support')return p.role==='서포터'&&!p.sustain;
 return !roleFilter||!!p[roleFilter];
}
const storeKey='trickcal.beginner.inv.1';
let selected=new Set(),locked=new Set(),filter=-1,chosenTeam=null,toastTimer;
const label=i=>pool[i].short;
const frontKey='trickcal.beginner.frontMiss.1';
const frontPanel=$('#front-check'),frontOptions=$('#front-options');
function refreshFront(){
 const visible=frontProfiles.filter(p=>selected.has(p.id));
 frontPanel.hidden=!visible.length;
 const count=visible.filter(p=>frontMisses.has(p.id)).length;
 $('#front-count').textContent=count?'범위 밖 '+count+'명':'모두 범위 안';
 for(const row of frontOptions.children){
  const input=row.querySelector('input'),id=+input.value;
  row.hidden=!selected.has(id);
  input.checked=frontMisses.has(id);
  row.querySelector('b').textContent=pool[id].score+'점';
 }
}
function applyFront(ids){
 setFrontMisses(ids);
 ordered=pool.map(p=>p.id).sort(scoreFirst).map(i=>pool[i]);
 refreshFront();
}
frontOptions.innerHTML=frontProfiles.map(({id})=>'<label><input type="checkbox" value="'+id+'">'+label(id)+'<b></b></label>').join('');
frontOptions.onchange=()=>{
 applyFront([...frontOptions.querySelectorAll('input:checked')].map(el=>+el.value));
 try{localStorage.setItem(frontKey,JSON.stringify([...frontMisses].map(label)))}catch{}
 showList();render(true);
};
const toSet=names=>new Set(names.map(name=>byName.get(norm(name))).filter(i=>pool[i]));
function cacheFail(){$('#storage').textContent='자동 저장이 꺼져 있어. 페이지를 닫기 전에 파티를 복사해 줘.'}
let rosterSnapshot;
function readRoster(){
 try{
  const raw=localStorage.getItem(storeKey);
  if(raw===rosterSnapshot)return false;
  const data=JSON.parse(raw)??{selected:[],locked:[]};
  const ids=toSet(data.selected),pins=new Set();
  for(const id of toSet(data.locked))if(ids.has(id)&&pins.size<6&&[...pins].filter(i=>pool[i].l===pool[id].l).length<3)pins.add(id);
  selected=ids;locked=pins;rosterSnapshot=raw;
  return true;
 }catch{cacheFail();return false}
}
readRoster();
// Start conservatively for the two delayed or local heals. Restore saved overrides.
let initialFront=['다야(퓨어샤인)','아멜리아(R41)'];
try{
 const remembered=JSON.parse(localStorage.getItem(frontKey));
 if(Array.isArray(remembered))initialFront=remembered;
}catch{}
applyFront(toSet(initialFront));
function save(){
 try{
  const raw=JSON.stringify({selected:[...selected].map(i=>pool[i].name),locked:[...locked].map(i=>pool[i].name)});
  localStorage.setItem(storeKey,raw);rosterSnapshot=raw;
 }catch{cacheFail()}
}
// Re-read the latest saved value, not a queued event's possibly stale value.
// Never write it back when another tab changes the roster.
function syncRoster(){
 if(!readRoster())return;
 $('#notice').hidden=true;
 showChips();showList(false);render();
 document.dispatchEvent(new Event('party:rosterchange'));
}
window.addEventListener('storage',e=>{if(e.key===storeKey||e.key===null)syncRoster()});
window.addEventListener('pageshow',e=>{if(e.persisted)syncRoster()});
function notify(msg,action){
 const box=$('#notice');clearTimeout(toastTimer);box.hidden=false;box.textContent=msg;
 if(action){const btn=document.createElement('button');btn.textContent='되돌리기';btn.onclick=()=>{box.hidden=true;action()};box.append(btn)}
 toastTimer=setTimeout(()=>box.hidden=true,action?5400:2100);
}
function gradeMark(p){
 const {stars,eldyne,grade}=p;
 return '<span aria-hidden="true" class="grade '+(eldyne?'eldyne':'stars-'+stars)+'" title="'+grade+'">'+
  (eldyne?'✦ 엘다인':'★'.repeat(stars))+'</span>';
}
function rowButton(p,view){
 const r=view&&p[view.key];
 const rank=r?(r.tie?'공동 ':'')+r.rank+'위 · '+r.score+'점':'';
 const cadence=r&&view.key==='recovery'?('첫 '+r.ticks+' · 이후 '+r.cycle+'틱'):'';
 const meta=[p.trait,p.lane==='전체열'?'자유':p.lane,duty(p)].join(' ');
 const proc=view?.key==='recovery'&&p.hpProc?'강평 HP +'+(frontMisses.has(p.id)&&rows[p.id][10].heal?.frontMiss==='all'?0:p.hpProc.bonus):'';
 const reason=!view&&rows[p.id][10].invasionReason;
 const description=[p.name,meta,p.grade,rank,reason,cadence,cadence&&r.type,proc,proc&&p.hpProc.note].filter(Boolean).join(' · ');
 return '<button data-pick="'+p.id+'" aria-pressed="'+selected.has(p.id)+'" aria-label="'+description+'" title="'+description+'" '+tint(p.c)+'>'+
  '<span class="orb">'+portrait(p)+gradeMark(p)+'</span><span class="name">'+p.short+'</span>'+
  (rank?'<span class="rank">'+rank+'</span>':'')+
  (cadence?'<span class="cadence">'+cadence+'</span><span class="scales">'+r.type+'</span>':'')+
  (proc?'<span class="hp-proc">'+proc+'</span>':'')+'<i class="mark">'+icon('check')+'</i></button>';
}
function listMarkup(items,mode){
 const view=roleViews[mode],renderRow=p=>rowButton(p,view);
 if(mode==='name')items.sort((a,b)=>a.name.localeCompare(b.name,'ko'));
 if(!view&&mode!=='grade')return items.map(renderRow).join('');
 if(view)items.sort((a,b)=>(b[view.key]?.score||0)-(a[view.key]?.score||0));
 const groups=view?[view.name,view.minor]:['엘다인','3성','2성','1성'];
 return groups.map((name,index)=>{
  const group=items.filter(p=>view?(p[view.key]?0:1)===index:p.grade===name);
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
 const parsed=query?parseNames($('#q').value).found:[];
 const items=ordered.filter(p=>{
  if(!matchesRole(p))return false;
  if(view&&!p[view.key]&&!p[view.other])return false;
  if(mine&&!selected.has(p.id))return false;
  if(filter>=0&&filter!==p.c)return false;
  if(laneFilter&&p.lane!==laneFilter)return false;
  return !query||(parsed.length>1&&parsed.includes(p.id))||[p.name,...p.aliases].some(k=>norm(k).includes(query));
 });
 const list=$('#list'),y=list.scrollTop;
 $('#heal-help').hidden=mode!=='heal';
 $('#wipe').hidden=!$('#q').value;
 $('#matches').textContent=items.length+'명';
 for(const b of $('#filters').children)b.setAttribute('aria-pressed',+b.dataset.filter===filter);
 for(const b of roleButtons.children)b.setAttribute('aria-pressed',b.dataset.role===roleFilter);
 for(const b of laneButtons.children)b.setAttribute('aria-pressed',b.dataset.lane===laneFilter);
 const empty=mine&&!selected.size?'선택한 사도가 없어.':query?'검색어와 필터를 확인해 줘.':'조건에 맞는 사도가 없어.';
 list.innerHTML=items.length?listMarkup(items,mode):'<p>'+empty+' <button type="button" data-clear-list>필터 초기화</button></p>';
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
 refreshFront();
 const pins=requiredPicks(selected,locked);
 const deferred=[...locked].filter(id=>!pins.has(id));
 const n=selected.size;
 $('#num').textContent=n+'명';
 $('#reset').hidden=!n;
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
  return '<div class="chip '+(pin?'pinned':'')+'"><button data-lock="'+i+'" aria-label="'+label(i)+' · '+pool[i].grade+(auto?' 0순위 자동 고정':' 고정')+'" aria-pressed="'+pin+'"'+(auto?' disabled':'')+'>'+icon('star')+'<span class="roster-photo">'+portrait(pool[i])+gradeMark(pool[i])+'</span>'+label(i)+(auto?' · 0순위':'')+'</button><button data-del="'+i+'" aria-label="'+label(i)+' 빼기">'+icon('close')+'</button></div>';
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
 clearSearch();filter=-1;laneFilter='';roleFilter='';$('#owned').checked=false;
 if(roleViews[$('#order').value])$('#order').value='tier';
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
 save();showChips();showList(reset);render(true);
 if(!selected.size)document.dispatchEvent(new Event('party:rosterchange'));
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
// Keep the board compact. Show the chosen effect and let the player compare
// all three positions, including the reason a higher personal score can lose.
function laneBreakdown({p,l},team){
 const scores=lanes.map((_,i)=>scoreAt(p,i,team.deal,team.tank));
 const penalty=p.multiTankPenalty&&team.tank>=2
  ?'<p>탱커가 2명 이상이면 분산 대상이 예상과 달라질 수 있어. 어느 열에 두든 '+p.multiTankPenalty+'점 감점했어.</p>':'';
 const otherArea=Math.max(0,...team.ids.map((id,k)=>id===p.id?0:areaAt(pool[id],team.positions[k])));
 const rows=p.laneEffects.map((e,i)=>{
  const selected=i===l;
  let note=e.note;
  if(e.twoDealers)note+=team.deal>=2?' · 딜러 2명 이상으로 2점 추가':' · 딜러 1명';
  if(e.area&&otherArea<5)note+=' · 광역 가점 '+otherArea+' → 5점';
  if(!selected&&team.cols[i]===3)note+=' · 현재 만석';
  return '<div class="lane-option'+(selected?' active':'')+'"><strong>'+lanes[i]+' '+scores[i]+'점</strong><span>'+note+'</span></div>';
 }).join('');
 const active=p.laneEffects[l];
 const reason=active.area&&otherArea<5?'전열에서 파티 광역 가점이 '+(5-otherArea)+'점 올라가.':team.sustain===1&&team.cols[l]===2&&team.ids.some(id=>pool[id].barrier?.lane===lanes[l]&&!pool[id].healer)?'같은 열에 있어야 아군 보호막이 발동해.':'';
 return '<details class="lane-choice"><summary><strong>'+p.short+'</strong> · '+lanes[l]+' '+scores[l]+'점 <span>'+active.label+'</span></summary>'+
  '<div class="lane-options">'+rows+penalty+(reason?'<p>'+reason+'</p>':'')+'</div></details>';
}
function rangeNote(team){
 const gaps=frontProfiles.filter(x=>team.ids.includes(x.id)&&frontMisses.has(x.id));
 if(!gaps.length)return '';
 const line=gaps.map(({id,inside,outside})=>label(id)+' '+inside+' → '+outside+'점').join(' · ');
 const caution=team.sustainScore>=7?'': ' 이 조합은 유지력 가점 3점을 받지 않아.';
 return '<p class="note front-note"><strong>전열 힐 범위 밖</strong>　'+line+'<br>전열에 닿지 않는 범위 힐을 제외했어.'+caution+' <button type="button" id="front-edit">범위 설정</button></p>';
}
function starNote(team,p){
 const lead=priorityDealer(team.ids);
 const target=lead?'예상 별님 '+lead.short:'별님';
 const effect=!lead?'':lead.phys?'물리 공격력과 공격 속도가 함께 올라가. ':'마법 딜러에겐 공격 속도 증가가 유용해. ';
 const fallback=team.soloArel?'<p class="note"><strong>아르엘 단독 탱커</strong>　지금 조건에선 다른 탱커를 넣기 어려워. 가능하면 아르엘은 다른 탱커와 함께 써 줘.</p>':'';
 return fallback+'<p class="note"><strong>'+p.short+' · '+target+'</strong>　'+effect+'웨이브 시작 전 '+p.short+'을 제외한 아군 중 공격력이 가장 높은 사도가 별님이 돼.</p>';
}
function laneView(team){
 let index=0;
 const info=team.ids.map((i,k)=>{
  const p=pool[i],isResonant=p.c===resonance;
  const c=isResonant?team.synergy.assign[index++]:p.c;
  const trait=isResonant?'공명&nbsp;→&nbsp;'+traits[c]:traits[c];
  const face=portrait(p);
  return {p,l:team.positions[k],content:'<div class="slot '+(i===royalId?'crown':'')+'" '+tint(c)+'><span class="face">'+face+'</span><div>'+(i===royalId?'<span class="zero">0순위</span>':'')+'<b>'+(i!==royalId&&locked.has(i)?'<span title="고정">★ </span>':'')+p.short+'</b><span class="sub"><em>'+trait+'</em> '+duty(p,team.cols,team.positions[k])+'</span></div></div>'};
 });
 const body=lanes.map((l,i)=>{
  const col=info.filter(x=>x.l===i);
  return '<section class="lane"><h3>'+l+' <small>'+col.length+'</small></h3>'+(col.map(x=>x.content).join('')||'<div class="blank">빈 열</div>')+'</section>';
 }).join('');
 // Only 4+2 has different bonuses across traits. The total is shown below.
 const bonus=n=>team.synergy.pattern==='4+2'?' (+'+points[n]+'%)':'';
 const counts=team.synergy.counts.flatMap((n,i)=>n?[traits[i]+' '+n+'명'+bonus(n)]:[]).join(' · ');
 return '<div class="board">'+body+'</div><div class="summary"><b>'+counts+'</b><span>체력 · 주는 피해 +'+team.synergy.value+'%</span></div>'+
 (selected.size?rangeNote(team):'')+
 info.filter(x=>x.p.formation==='star').map(({p})=>starNote(team,p)).join('')+
 info.filter(x=>x.p.hpProc?.full).map(({p})=>'<p class="note"><strong>'+p.short+' · 보조 회복 '+p.score+'점</strong>　'+p.hpProc.note+'. 주력 힐러 자리는 별도로 채워야 해.</p>').join('')+
 info.filter(x=>x.p.reviveBonus).map(({p})=>'<p class="note"><strong>'+p.short+' · 자기 부활</strong>　첫 저학년을 쓴 뒤 웨이브당 한 번 부활해. 기본 SP로는 '+p.ticks+'틱이 걸려.</p>').join('')+
 info.filter(x=>x.p.guardCredit).map(({p})=>'<p class="note"><strong>'+p.short+' · 전체 피감</strong>　저학년으로 아군 전체가 받는 피해를 줄여. 개인 '+p.score+'점에 피감 가점 '+p.guardCredit+'점이 포함돼서 파티에는 '+team.teamGuard+'점만 더했어.</p>').join('')+
 info.filter(x=>x.p.laneEffects).map(x=>laneBreakdown(x,team)).join('')+
 (team.soloRoaming?'<p class="note"><strong>스노키 단독 탱커</strong>　세 번째 평타에 적을 따라가면 전열이 빌 수 있어.</p>':'');
}
const fmt=names=>names.join('·');
const patternName=p=>p==='6'?'6단일':p;
function roleCounts(t){
 return essentials.map(([key,name])=>name+' '+t[key]+'명');
}
function requirementLine(t){
 return '<div class="required"><strong>'+patternName(t.synergy.pattern)+'</strong>'+
  roleCounts(t).map(label=>'<span>'+icon('check')+label+'</span>').join('')+'</div>';
}
const roleIcons={'딜러':'sword','탱커':'shield',[sustainLabel]:'heart'};
function vacancyPanel(need,missing){
 if(!need&&!missing.length)return '';
 // Missing roles may overlap when a tank shields allies.
 const roles=missing.map(role=>{
  const symbol=roleIcons[role];
  return '<div class="vacancy '+symbol+'">'+icon(symbol)+'<strong>'+role+'</strong><span>1명 필요</span></div>';
 });
 if(!roles.length)roles.push('<div class="vacancy">'+icon('group')+'<strong>'+need+'명 더 필요해</strong></div>');
 const note=missing.length&&need>missing.length?'<p class="vacancy-count">이 역할을 포함해 <b>'+need+'명</b>을 더 골라 줘.</p>':'';
 return '<div class="vacancies">'+roles.join('')+'</div>'+note;
}
function partial({need,missing,release,blocked,swaps}){
 const pins=requiredPicks(selected,locked);
 const picked=[...pins,...[...selected].filter(i=>!pins.has(i))],{positions}=place(picked);
 const rows=lanes.map((l,j)=>picked.filter((i,k)=>positions[k]===j));
 const title=need||missing.length?'부족한 자리':release.length||blocked?'고정 확인':'성격 조합 불일치';
 const slot=(id)=>{const p=pool[id];return '<div class="slot" '+tint(p.c)+'><span class="face">'+portrait(p)+'</span><div><b>'+p.short+'</b><span class="sub">'+p.trait+' '+duty(p)+'</span></div></div>'};
 const board=need&&picked.length<6?'<div class="board">'+rows.map((col,j)=>'<section class="lane"><h3>'+lanes[j]+'</h3>'+(col.slice(0,3).map(slot).join('')||'<div class="blank">빈 열</div>')+'</section>').join('')+'</div>':'';
 const traitsInRoster=traits.map((name,i)=>{const n=picked.filter(id=>pool[id].c===i).length;return n?name+' '+n+'명':''}).filter(Boolean);
 const hints=[];
 if(missing.includes('딜러')&&picked.some(id=>pool[id].damageCap)){
  hints.push('우이(기억)는 초반에 큰 피해를 막고 SP를 지원하는 서포터야. 딜러를 한 명 골라 줘.');
 }
 if(missing.includes(sustainLabel)){
  const restricted=picked.find(i=>pool[i].barrier?.lane);
  hints.push(restricted!==undefined?label(restricted)+'의 보호막을 받으려면 '+pool[restricted].barrier.lane+'에 아군 1명 추가':'사도 목록에서 힐러 또는 보호막 선택');
 }
 if(need&&picked.length>6-need)hints.push('열당 최대 3명 · '+lanes.filter((l,j)=>rows[j].length<3).join(' 또는 ')+' 필요');
 if(release.length)hints.push(fmt(release.map(label))+' 고정 해제 시 편성 가능');
 else if(blocked)hints.push('고정 사도 변경 필요');
 return '<div class="line"><h2>'+icon('star')+title+'</h2></div>'+
  vacancyPanel(need,missing)+
  (swaps.length?'<div class="warn swap-hints"><strong>한 자리 교체 예시</strong>'+
    swaps.map(({from,to,pattern})=>'<div><span>'+from+' 1명 → '+to+' 1명</span><b>'+patternName(pattern)+'</b></div>').join('')+
    '<small>교체 후에도 필수 역할과 열당 최대 3명을 지켜 줘.</small></div>':'')+
  (hints.length?'<p class="warn">'+hints.join('<br>')+'</p>':'')+
  '<p class="baseonly"><b>4+2 · 2+2+2 · 6단일</b> 딜러 · 탱커 · 힐/보호막 각 1명 이상</p>'+
  '<p class="basis">보유 성격　'+traitsInRoster.join(' · ')+'</p>'+board;
}
function render(fromInput=false){
 const answer=$('#answer');
 const jumpButton=$('#jump');
 if(!selected.size){
  chosenTeam=null;
  answer.innerHTML='<div class="line"><h2>'+icon('star')+'추천 파티</h2></div>'+
   '<p class="help">아래 역할을 포함해 사도를 6명 이상 고르면 파티를 추천해 줄게.</p>'+
   vacancyPanel(0,missingRoles([]));
  return jump();
 }
 const team=recommend(selected,locked);
 if(!team){
  chosenTeam=null;
  const gaps=gapsFor(selected,locked);
  const {need,missing,release,blocked}=gaps;
  answer.innerHTML=partial(gaps);
  const message=missing.length===3?'필수 역할 확인':missing.length?missing.join('·')+' 필요':need?need+'명 더 필요해':release.length||blocked?'고정 확인':'성격 조합 확인';
  jumpButton.classList.add('incomplete');
  jumpButton.textContent=message+' ↓';
  return jump();
 }
 jumpButton.classList.remove('incomplete');
 jumpButton.textContent='추천 파티 보기';
 chosenTeam=team;
 answer.innerHTML='<div class="line"><h2>'+icon('star')+'추천 파티</h2>'+
  '<button class="light" id="copy">'+icon('copy-icon')+'파티 복사</button>'+
  '</div>'+requirementLine(team)+laneView(team);
 jump();
 // Initial load and cross-tab roster restoration are not new recommendations.
 if(fromInput)window.guideStats?.party();
}
function jump(){
 const b=$('#jump'),r=$('#answer').getBoundingClientRect();
 b.hidden=!selected.size||r.top<innerHeight*.72;
}
function copyParty(){
 const t=chosenTeam;let k=0;
 const text=['트릭컬 · 초반 침략 파티 (어사이드 미개방)',...lanes.map((l,j)=>l+'  '+(t.ids.filter((i,k)=>t.positions[k]===j).map(i=>pool[i].name).join(', ')||'없음')),...t.ids.filter(i=>pool[i].c===5).map(i=>pool[i].name+' 공명  '+traits[t.synergy.assign[k++]]),'성격 조합  '+patternName(t.synergy.pattern)+' (+'+t.synergy.value+'%)',roleCounts(t).join(' · ')].join('\n');
 function fallback(){const d=$('#copyBox');d.querySelector('textarea').value=text;d.showModal();d.querySelector('textarea').select()}
 if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(()=>notify('파티를 복사했어.')).catch(fallback);else fallback();
}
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
$('#owned').onchange=()=>showList();
// The two skill rankings also narrow the list. The latest role choice wins.
$('#order').onchange=()=>{
 const view=roleViews[$('#order').value];
 if(view&&view.key!==roleFilter)roleFilter='';
 showList();
};
function clearRoster(){
 if(!selected.size)return;
 const oldSel=[...selected],oldLock=[...locked];
 selected.clear();locked.clear();resetFilters();update(true);
 notify('명단을 비웠어.',()=>{if(!selected.size){selected=new Set(oldSel);locked=new Set(oldLock);resetFilters();update(true)}});
}
$('#clearRoster').onclick=clearRoster;
$('#reset').onclick=clearRoster;
$('#picker').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if('pick'in d)toggle(+d.pick);
 if('filter'in d){filter=+d.filter;showList()}
 if('role'in d){
  roleFilter=d.role;
  const order=$('#order'),view=roleViews[order.value];
  if(view&&view.key!==roleFilter)order.value='tier';
  showList();
 }
 if('lane'in d){laneFilter=d.lane;showList()}
 if('clearList'in d){resetFilters();showList()}
});
$('#answer').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='front-edit'){frontPanel.open=true;frontPanel.querySelector('summary').focus();frontPanel.scrollIntoView({block:'center'})}
 if(b.id==='copy')copyParty();
};
$('#jump').onclick=()=>{$('#answer').scrollIntoView({block:'start'});$('#answer').focus({preventScroll:true})};
window.addEventListener('scroll',jump,{passive:true});window.addEventListener('resize',jump);
$('#copyBox button').onclick=()=>$('#copyBox').close();
const initialSort=new URLSearchParams(location.search).get('sort');
if(initialSort==='heal'||initialSort==='shield')$('#order').value=initialSort;
showChips();showList();render();

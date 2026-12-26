'use strict';
window.guideAgenda=(()=>{
  const board='https://game.naver.com/lounge/Trickcal/board/';
  // Naver Lounge post IDs. Local times include the entire minute shown in the notice.
  // The initial list also covers coupon notices, update posts and image-only selections.
  const maintenance='2026-12-31T10:59';
  const artByName=new Map([
    ['요미','yomi'],['비비(신성)','vivi-divine'],
    ['크레페(맛들림)','crepe'],['클로에','chloe'],['스패럿','sparrow'],
    ['바롱','barong'],['미로','miro'],['로네(시장)','rone-mayor']
  ]);
  const raceByName=new Map(Object.entries(window.guidePickupRaces||{}).flatMap(
    ([race,names])=>names.map(name=>[name,race])
  ));
  const pickupName=name=>name.trim().replace(/\s+\(/g,'(');
  const sceneAttr=entry=>entry?.race?' data-race="'+entry.race+'"':'';
  // One announcement is one slide. The rightmost (featured) apostle sets its scene.
  function pickup(event,names,main){
    const members=[...new Set(names.map(pickupName))];
    const primary=typeof main==='string'?pickupName(main):'';
    const featured=members.includes(primary)?primary:members[0];
    return {...event,pick:true,title:members.join(' · '),featured,members,
      art:artByName.get(featured)||'guest',race:raceByName.get(featured)||''};
  }
  const seed=[
    {id:'8616987',title:'엘리아스 프론티어 12월 정규 시즌',short:'프론티어',label:'엘리아스 프론티어',end:maintenance},
    pickup({id:'8586653',end:maintenance},['크레페(맛들림)']),
    pickup({id:'8613173',end:maintenance,choice:true},['스패럿','바롱','클로에','미로','로네(시장)'],'클로에'),
    {id:'8586670',title:'특별 7일 미션 · 난 슬플 때 호른을 불어',short:'7일 미션',end:maintenance},
    {id:'8586668',title:'스펙타클 카드 · 블랑셰의 유리 파랑새',short:'스펙타클 카드',end:maintenance},
    {id:'8616990',title:'에피카의 인형극장',short:'인형극장',start:'2026-12-28T04:00',end:maintenance},
    {id:'8626031',title:'크리스마스 기념 쿠폰',short:'성탄 쿠폰',start:'2026-12-25T12:00',end:'2026-12-31T23:59'},
    {id:'8503281',title:'해피 윈터 페스티벌! 출석 이벤트',short:'겨울 출석',end:'2027-01-01T03:59'},
    {id:'8586674',title:'트릭컬과 함께 연말 보내기!',short:'연말 이벤트',end:'2027-01-01T17:59'},
    {id:'8616990',title:'에피카의 인형극장 보상 수령',short:'인형극장 보상',start:'2026-12-31T11:00',end:'2027-01-04T03:59',reward:true},
    {id:'8599404',title:'사도에게 보내는 연하장',short:'연하장',end:'2027-01-08T10:59'}
  ];
  const day=86400000;
  const clock=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,16);
  const shift=(date,n)=>new Date(Date.parse(date)+n*day).toISOString().slice(0,10);
  const weekday=date=>new Date(date).getUTCDay();
  const format=date=>date.slice(5,10).replace('-','.');
  const days='일월화수목금토';
  // Project every quarter from the original date. Rounding each previous
  // Thursday instead would drift, especially at the end of a month.
  const eldainAnchor='2026-12-31';
  const inboxDays=30;
  function bingoDate(quarter){
    if(!quarter)return eldainAnchor;
    const [year,month,date]=eldainAnchor.split('-').map(Number);
    const target=month-1+3*quarter;
    const last=new Date(Date.UTC(year,target+1,0)).getUTCDate();
    const anniversary=new Date(Date.UTC(year,target,Math.min(date,last)));
    const offset=4-anniversary.getUTCDay();
    return shift(anniversary.toISOString().slice(0,10),offset>3?offset-7:offset);
  }
  function lunchPlan(at){
    let quarter=0,bingo=eldainAnchor;
    while(bingo<at)bingo=bingoDate(++quarter);
    const start=shift(bingo,-inboxDays);
    const waiting=at<start;
    const left=(Date.parse(waiting?start:bingo)-Date.parse(at))/day;
    return {start,bingo,waiting,left,first:start===at};
  }
  const lunchDate=date=>format(date)+'('+days[weekday(date)]+')';
  function lunchClock({start,bingo,waiting,left,first}){
    const state=waiting?'준비 전':!left?'당일':first?'오늘부터':'준비 중';
    return `<span class="lunch-copy"><span>왕사탕 도시락 <em>${state}</em></span>
      <small>${waiting?lunchDate(start)+' 시작 예상':lunchDate(bingo)+' 빙고 예상'}</small></span>
      <strong>${left?'D-'+left:'D-DAY'}</strong>`;
  }
  function lunchDates({start,bingo}){
    return `<span>도시락 시작 <time datetime="${start}">${lunchDate(start)}</time></span>
      ${ico('next')}<span>빙고 예상 <time datetime="${bingo}">${lunchDate(bingo)}</time></span>`;
  }
  function lunch(guide){
    const plan=lunchPlan(today);
    return `<details class="lunch-note" data-day="${today}">
      <summary>
        <svg class="lunch-art" viewBox="0 0 56 52" aria-hidden="true">
          <g transform="rotate(-9 27 27)" stroke="#843b37" stroke-width="2" stroke-linejoin="round">
            <path d="M5 22 22 8Q26 5 30 8L48 22V43Q48 47 44 47H9Q5 47 5 43Z" fill="#ffb856"/>
            <circle cx="26.5" cy="20" r="16" fill="#f34953"/>
            <path d="M12 22Q31 23 33 6Q43 12 40 20Q32 17 14 29" fill="#ff8180" stroke="none"/>
            <path d="M18 25Q35 23 32 10M21 28Q31 19 41 21" fill="none" stroke="#b62344" stroke-width="2.5"/>
            <path d="M16 16Q18 10 25 9" fill="none" stroke="#fffbe8" stroke-width="4" stroke-linecap="round"/>
            <path d="M5 22 26 36 48 22V43Q48 47 44 47H9Q5 47 5 43Z" fill="#fff4cc"/>
            <path d="m6 44 15-11m26 11L32 33" stroke="#e9ae63"/>
            <path d="m26 29 3 4 4 1-3 4v4l-4-2-4 2v-4l-3-4 4-1Z" fill="#ffcb47" stroke-width="1.5"/>
          </g>
          <path d="M47 3q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7Z" fill="#ffcf5f" stroke="#ae6533" stroke-width="1.3"/>
        </svg>
        <span class="lunch-clock" aria-live="polite">${lunchClock(plan)}</span>${ico('next')}
      </summary>
      <div class="lunch-info">
        <div class="lunch-dates">${lunchDates(plan)}</div>
        <p>엘다인 3개월 주기와 목요일 패치 기준으로 계산한 예상 일정이에요.</p>
        <p>초과 왕사탕은 우편함에 최대 ${inboxDays}일 보관돼요. 첫날 보관분은 점검이 끝나기 전에 만료될 수 있어요.</p>
        <a ${guide}>${ico('home')}왕사탕 도시락 싸는 법 ${ico('next')}</a>
      </div>
    </details>`;
  }
  const until=s=>`${format(s)} (${days[weekday(s.slice(0,10))]}) ${s.slice(11)}`;
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const ico=name=>`<svg aria-hidden="true" class="icon"><use href="#i-${name}"/></svg>`;
  const validTime=t=>typeof t==='string'&&/^\d{4}-\d\d-\d\dT[012]\d:[0-5]\d$/.test(t)&&
    Number.isFinite(Date.parse(t+'Z'))&&new Date(t+'Z').toISOString().slice(0,16)===t;
  let now,today,events,feed,filter='all',selected='',week=0;
  function schedules(data,at=now){
    const byId=new Map(seed.filter(e=>!e.reward).map(e=>[e.id,e]));
    for(const row of Array.isArray(data)?data.slice(0,60):[]){
      if(typeof row?.id!=='string'||!/^\d{1,12}$/.test(row.id)||typeof row.title!=='string'||
        !row.title.trim()||row.title.length>100||!validTime(row.end)||!validTime(row.start)||row.start>row.end)continue;
      const existing=byId.get(row.id);
      const event={id:row.id,title:row.title,start:row.start,end:row.end,pick:row.pick===true,choice:row.choice===true};
      if(existing){byId.set(row.id,{...existing,end:row.end});continue;}
      const title=pickupName(row.title);
      const single=raceByName.has(title)||artByName.has(title);
      const members=Array.isArray(row.members)?row.members:single?[title]:[];
      const known=event.pick&&members.length>0&&members.length<=12&&members.every(n=>
        typeof n==='string'&&/^[가-힣a-zA-Z0-9][가-힣a-zA-Z0-9 ()·.-]{0,23}$/.test(n));
      byId.set(row.id,known?pickup(event,members,row.featured):event);
    }
    return [...byId.values(),...seed.filter(e=>e.reward)]
      .filter(e=>e.end>=at&&(!e.start||e.start<=at))
      .sort((a,b)=>a.end.localeCompare(b.end));
  }
  function remaining(end){
    // The notice's final minute is inclusive. Both timestamps are KST wall times.
    const minutes=1+(Date.parse(end+'Z')-Date.parse(now+'Z'))/60000;
    if(minutes>1440)return 'D-'+(Date.parse(end.slice(0,10))-Date.parse(today))/day;
    const h=Math.floor(minutes/60),m=minutes%60;
    return [h&&h+'시간',m&&m+'분'].filter(Boolean).join(' ')||'마감';
  }
  function tag(e){
    const n=(Date.parse(e.end.slice(0,10))-Date.parse(today))/day;
    const text=e.pick?remaining(e.end):n?'D-'+n:'오늘 마감';
    return `<span class="ag-tag tag-${e.pick?2:n<=2?0:1}"${e.pick?' data-pick-end="'+e.end+'"':''}>${text}</span>`;
  }
  const calendar=e=>`<span class="ag-date" aria-hidden="true"><small>${+e.end.slice(5,7)}월</small>${+e.end.slice(8,10)}</span>`;
  const portrait=name=>artByName.has(name)?'./art/shortcuts/'+artByName.get(name)+'.webp':
    'https://raw.githubusercontent.com/mediate1082/trickcal-guide/main/assets/icons/chara_image/'+encodeURIComponent('초상화_'+name+'.webp');
  function face(name,attrs=''){
    return '<img data-portrait="'+(artByName.get(name)||'guest')+'" src="'+portrait(name)+'" alt="" referrerpolicy="no-referrer" '+attrs+'>';
  }
  document.addEventListener('error',e=>{
    const img=e.target;
    if(img.matches?.('img[data-portrait]')){
      img.removeAttribute('data-portrait');
      img.src='./art/shortcuts/star.webp';
    }
  },true);
  function people(rows){
    return '<span class="ag-people">'+rows.flatMap(e=>e.members?.length===2?e.members:[e.featured]).slice(0,2)
      .map(n=>n?face(n):'<img src="./art/shortcuts/star.webp" alt="">').join('')+'</span>';
  }
  function lobbyArt(e,action){
    if(!e?.members)return '<img src="./art/cover.webp" alt="">';
    const lead=face(e.featured,'fetchpriority="high"');
    const others=e.members.filter(n=>n!==e.featured);
    if(!others.length)return lead;
    if(others.length===1)return face(others[0])+lead;
    const group=others.map(n=>action?
      `<button type="button" class="lobby-member" data-member="${escape(n)}" aria-label="${escape(n)} 이름 보기">${face(n)}</button>`:face(n)).join('');
    const main=action?`<button type="button" class="lobby-lead" ${action}>${lead}</button>`:
      '<span class="lobby-lead">'+lead+'</span>';
    return `<span class="lobby-group" data-size="${others.length}">${group}</span>${main}`;
  }
  const more=`<small>전체 일정 ${ico('next')}</small>`;
  // One deadline list powers both the mobile lobby and the full calendar.
  let compact=false,featuredId='';
  function highlights(){
    const picks=events.filter(e=>e.pick);
    return picks.length?picks:events.slice(0,1);
  }
  const modeOf=e=>!e?.members?'cover':e.members.length===1?'single':e.members.length===2?'double':'group';
  const labelOf=e=>modeOf(e)==='double'?'더블 픽업':e?.choice?'선택 픽업':e?.pick?'사도 픽업':e?'진행 이벤트':'트릭컬 갤러리';
  function memberName(name){
    return escape(name).replace(/\s*(\([^()]+\))$/, '<small class="ag-epithet">$1</small>');
  }
  function headline(entry){
    const mode=modeOf(entry);
    if(mode==='cover')return escape(entry?.short||entry?.title||'교주 수첩');
    if(mode==='double'){
      const [a,b]=entry.members.map(memberName);
      return `<span class="ag-pair"><span>${a}</span><span><i aria-hidden="true"> · </i>${b}</span></span>`;
    }
    const subject='<span class="ag-name">'+memberName(entry.featured)+'</span>';
    return mode==='group'?subject+' <small class="ag-count">외 '+(entry.members.length-1)+'명</small>':subject;
  }
  // Warm only the next scene. Its lead is already in the selector, and
  // remote portraits should not be requested until the reader selects them.
  function prepareNext(entry){
    if(!entry?.members||navigator.connection?.saveData)return '';
    const extras=entry.members.filter(n=>n!==entry.featured&&artByName.has(n));
    return `<span class="lobby-buffer" aria-hidden="true"${sceneAttr(entry)}>${
      extras.map(n=>face(n,'fetchpriority="low"')).join('')
    }</span>`;
  }
  function lobby(){
    const items=highlights();
    const entry=items.find(e=>e.id===featuredId)||items[0];
    featuredId=entry?.id||'';
    const mode=modeOf(entry),caption=labelOf(entry),name=headline(entry);
    const when=entry?format(entry.end)+' '+entry.end.slice(11)+'까지':'전체 일정 보기';
    const icon=e=>e.featured?face(e.featured):'<img src="./art/cover.webp" alt="">';
    const multiple=items.length>1;
    const position=items.indexOf(entry)+1;
    const choices=multiple?items.map(e=>
      `<button type="button" data-pick="${e.id}" aria-label="${escape(e.title)} 보기" aria-pressed="${e===entry}">${icon(e)}</button>`
    ).join(''):'';
    const agenda='aria-haspopup="dialog" aria-controls="agenda"';
    const action=multiple?'data-step="1" aria-label="다음 픽업 보기"':agenda+' aria-label="전체 일정 보기"';
    const art=mode==='group'?`<div class="lobby-art">${lobbyArt(entry,action)}</div>`:
      `<button type="button" class="lobby-art" ${action}>${lobbyArt(entry)}</button>`;
    return `<div class="lobby" data-mode="${mode}" data-art="${entry?.art||'cover'}"${sceneAttr(entry)}>
      <div class="lobby-sky" aria-hidden="true"><i></i><b></b><em></em></div>
      <h1 class="game-title"><img src="./art/trickcal-logo.webp" width="600" height="325" alt="트릭컬" fetchpriority="high"><span>갤러리 <em>공략 모음</em></span></h1>
      <div class="lobby-info">
        <button type="button" class="lobby-deadline" ${agenda} data-event="${entry?eventKey(entry):''}" aria-label="${escape(entry?.title||'교주 수첩')} · ${when} · 이벤트와 픽업 일정 열기">
          <span class="lobby-label">${caption} ${entry?tag(entry):''}</span>
          <strong aria-live="polite">${name}</strong>
          <span class="lobby-until">${when} ${ico('next')}</span>
        </button>
        ${multiple?`<div class="lobby-switch${items.length>=3?' many':''}">
          <div class="lobby-options" role="group" aria-label="픽업 선택">${choices}</div>
          <button type="button" class="lobby-page" data-step="1" aria-label="픽업 ${position} / ${items.length}, 다음 픽업">
            <span>${position} / ${items.length} ${ico('next')}</span>
          </button>
        </div>`:''}
      </div>
      ${art}
      <span class="lobby-spark" aria-hidden="true">✦</span><span class="lobby-spark second" aria-hidden="true">✦</span>
      ${multiple?prepareNext(items[position%items.length]):''}
    </div>`;
  }
  function switchPickup(el,id,step){
    const items=highlights();
    if(items.length<2)return;
    const current=items.findIndex(e=>e.id===featuredId);
    const next=id?items.findIndex(e=>e.id===id):(current+step+items.length)%items.length;
    if(next<0||next===current)return;
    const old=el.querySelector('.lobby');
    const moving=document.documentElement.dataset.motion==='on'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scene=moving&&old?.dataset.race?getComputedStyle(old,'::before').background:'';
    featuredId=items[next].id;
    const focus=el.contains(document.activeElement);
    const fromPage=document.activeElement?.classList?.contains('lobby-page');
    el.innerHTML=lobby();
    if(moving){
      const banner=el.querySelector('.lobby');
      banner.dataset.slide=(id?next-current:step)<0?'prev':'next';
      if(scene&&old.dataset.race!==banner.dataset.race)banner.style.setProperty('--past-scene',scene);
      const finish=()=>{
        delete banner.dataset.slide;
        banner.style.removeProperty('--past-scene');
      };
      const art=banner.querySelector('.lobby-art');
      art.addEventListener('animationend',finish,{once:true});
      art.addEventListener('animationcancel',finish,{once:true});
    }
    const selected=el.querySelector('.lobby-options [aria-pressed="true"]');
    if(selected){
      const strip=selected.parentElement;
      strip.scrollLeft=selected.offsetLeft+(selected.offsetWidth-strip.clientWidth)/2;
    }
    if(focus)(id?selected:el.querySelector(fromPage?'.lobby-page':'.lobby-art[data-step],.lobby-lead[data-step]'))?.focus({preventScroll:true});
  }
  let swipe=null;
  document.addEventListener('touchstart',e=>{
    const el=e.target.closest('.ag-home');
    const finger=e.touches[0];
    const strip=e.target.closest('.lobby-options');
    const scrolling=strip&&strip.scrollWidth>strip.clientWidth;
    swipe=!scrolling&&el?.querySelector('.lobby-options')&&e.touches.length===1?{el,x:finger.clientX,y:finger.clientY}:null;
  },{passive:true});
  document.addEventListener('touchcancel',()=>{swipe=null;},{passive:true});
  document.addEventListener('touchend',e=>{
    if(!swipe)return;
    const {el,x,y}=swipe;
    swipe=null;
    const dx=e.changedTouches[0].clientX-x;
    if(el.isConnected&&Math.abs(dx)>48&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-y)*1.5)
      switchPickup(el,null,dx<0?1:-1);
  },{passive:true});
  const eventKey=e=>e.id+'-'+e.end;
  function ticket(e){
    const mode=modeOf(e);
    const art=e.members?'<span class="ticket-art" aria-hidden="true">'+lobbyArt(e)+'</span>':calendar(e);
    return `<button type="button" class="ag-perf" data-mode="${mode}" data-event="${eventKey(e)}"${sceneAttr(e)}
        aria-label="${labelOf(e)} · ${escape(e.title)} · ${until(e.end)}까지" aria-haspopup="dialog" aria-controls="agenda">
      <span class="ag-banner"><span class="ag-flag">${ico('star')} ${labelOf(e)}</span>${tag(e)}</span>
      <strong>${headline(e)}</strong><span class="ag-till">${until(e.end)}까지</span>${art}
    </button>`;
  }
  function summary(){
    if(compact)return lobby();
    if(!events.length)return '';
    const picks=highlights();
    const event=picks[0].pick&&events.find(e=>!e.pick);
    return `<div class="ag-ticket">
      <div class="ag-banners">${picks.map(ticket).join('')}</div>
      <button type="button" class="ag-foot" aria-haspopup="dialog" aria-controls="agenda">
        ${ico('date')}${event?'<span>'+escape(event.label||event.short||event.title)+'</span>'+tag(event):'이벤트 · 픽업 일정'}${more}
      </button>
    </div>`;
  }
  const sheet=document.createElement('dialog');
  sheet.id='agenda';
  sheet.className='ag-sheet';
  sheet.setAttribute('aria-labelledby','ag-title');
  document.body.append(sheet);
  const active=e=>filter==='all'||(filter==='pick')===!!e.pick;
  function cell(date){
    const matches=events.filter(e=>active(e)&&e.end.startsWith(date));
    const picks=matches.filter(e=>e.pick);
    const d=weekday(date);
    const mark=picks.length?people(picks):matches.length?'<i></i>':date===today?'<em>오늘</em>':'';
    return `<button class="${d===6?'sat':d===0?'sun':''}" data-date="${date}" aria-label="${format(date)} ${days[d]}요일, ${matches.length}건 종료" aria-pressed="${date===selected}" ${date===today?'aria-current="date"':''}>
      <small>${days[d]}</small><b>${+date.slice(8)}</b>${mark}</button>`;
  }
  function item(e){
    return `<a class="ag-item ag-type-${e.pick?2:0}" data-agenda-item="${eventKey(e)}" href="${board}detail/${e.id}" target="_blank" rel="noopener noreferrer">
      ${e.pick?people([e]):calendar(e)}
      <div><small>${e.members?.length===2?'더블 픽업':e.choice?'선택 픽업':e.pick?'사도 픽업':'이벤트'} ${ico('out')}</small>
        <strong>${e.members?e.members.map(n=>'<span class="ag-member">'+escape(n)+'</span>').join(' · '):escape(e.title)}</strong><p>${until(e.end)} 종료</p></div>${tag(e)}</a>`;
  }
  function draw(focus){
    const last=events.at(-1)?.end.slice(0,10)||today;
    const max=Math.floor((Date.parse(last)-Date.parse(today))/(7*day));
    week=Math.max(0,Math.min(week,max));
    const start=shift(today,week*7),end=shift(start,6);
    if(selected&&(selected<start||selected>end))selected='';
    const opts=[['all','전체'],['event','이벤트'],['pick','픽업']];
    const rows=events.filter(e=>active(e)&&(selected?e.end.startsWith(selected):!week||
      (e.end.slice(0,10)>=start&&e.end.slice(0,10)<=end)));
    const range=start.slice(0,4)+'년 '+format(start)+' – '+(start.slice(0,4)===end.slice(0,4)?'':end.slice(0,4)+'년 ')+format(end);
    const scroll=sheet.querySelector('.ag-list')?.scrollTop||0;
    sheet.innerHTML=`<div class="ag-white"><header><div><span>${range}</span><h2 id="ag-title">이벤트 · 픽업 일정</h2></div>
      <button data-close aria-label="닫기"><span></span></button></header>
      <div class="ag-daytime"><button data-move="-1" aria-label="이전 주" ${week?'':'disabled'}>${ico('next')}</button>
      <div class="ag-week">${Array.from({length:7},(_,n)=>cell(shift(start,n))).join('')}</div>
      <button data-move="1" aria-label="다음 주" ${week>=max?'disabled':''}>${ico('next')}</button></div>
      <nav aria-label="일정 분류">${opts.map(([key,label])=>`<button data-filter="${key}" aria-pressed="${filter===key}">${label}</button>`).join('')}
      <span aria-live="polite">${selected?format(selected)+' 종료':week?'주간 마감':'종료일순'} · ${rows.length}건</span></nav>
      <div class="ag-list">${rows.map(item).join('')||`<div class="ag-nothing">${selected?'이날 종료되는 일정이 없어요.':'진행 중인 일정이 없어요.'}<button data-reset>전체 일정 보기</button></div>`}</div>
      <footer>한국 시간 기준 · <a href="${board}13?order=new" target="_blank" rel="noopener noreferrer">공식 이벤트 게시판 ${ico('out')}</a></footer></div>`;
    if(!sheet.open)sheet.showModal();
    if(!focus)sheet.querySelector('.ag-list').scrollTop=scroll;
    const target=focus&&sheet.querySelector(focus);
    (target&&!target.disabled?target:sheet.querySelector('[data-close]')).focus({preventScroll:true});
  }
  function setData(data){
    feed=data;
    now=clock();
    today=now.slice(0,10);
    events=schedules(data);
  }
  function home(data,isMobile){
    compact=isMobile;
    setData(data);
    return `<section class="ag-home" aria-label="이벤트와 픽업 일정">${summary()}</section>`;
  }
  function update(data){
    const el=document.querySelector('#content .ag-home');
    if(!el&&!sheet.open)return;
    const before=JSON.stringify(events),date=today;
    setData(data);
    const note=document.querySelector('#content .lunch-note');
    if(note&&note.dataset.day!==today){
      const plan=lunchPlan(today);
      note.querySelector('.lunch-clock').innerHTML=lunchClock(plan);
      note.querySelector('.lunch-dates').innerHTML=lunchDates(plan);
      note.dataset.day=today;
    }
    if(date===today&&before===JSON.stringify(events)){
      // A clock tick must not reset the active slide, focus or the calendar scroll.
      for(const tag of document.querySelectorAll('.ag-tag[data-pick-end]')){
        const text=remaining(tag.dataset.pickEnd);
        if(tag.textContent!==text)tag.textContent=text;
      }
      return;
    }
    if(el)el.innerHTML=summary();
    if(sheet.open)draw();
  }
  function openEvent(key,data=feed){
    setData(data);
    const target=events.find(e=>eventKey(e)===key);
    filter=target?.pick?'pick':target?'event':'all';
    selected=target?.end.slice(0,10)||'';
    week=selected?Math.floor((Date.parse(selected)-Date.parse(today))/(7*day)):0;
    draw(target?'[data-agenda-item="'+eventKey(target)+'"]':'[data-close]');
    if(target)sheet.querySelector('.ag-item:focus')?.scrollIntoView({block:'nearest'});
  }
  function searchEntries(data){
    return schedules(data,clock()).map(e=>({key:eventKey(e),title:e.title,label:labelOf(e),end:e.end,
      source:e.members?face(e.featured):ico('date'),pick:e.pick,members:e.members||[]}));
  }
  let hintTimer;
  document.addEventListener('click',e=>{
    const button=e.target.closest('.ag-home button');
    if(!button)return;
    const {pick,step,member}=button.dataset;
    if(member){
      const group=button.closest('.lobby-group');
      clearTimeout(hintTimer);
      group.querySelector('[data-active]')?.removeAttribute('data-active');
      button.dataset.active='';
      group.dataset.name=member;
      hintTimer=setTimeout(()=>{
        delete group.dataset.name;
        delete button.dataset.active;
      },1700);
      return;
    }
    if(pick||step)return switchPickup(button.closest('.ag-home'),pick,Number(step));
    openEvent(button.dataset.event);
  });
  sheet.addEventListener('click',e=>{
    if(e.target===sheet||e.target.closest('[data-close]'))return sheet.close();
    const button=e.target.closest('button');
    if(!button)return;
    const d=button.dataset;
    if(d.date){
      selected=selected===d.date?'':d.date;
      draw(`[data-date="${d.date}"]`);
    }else if(d.move){
      week+=Number(d.move);
      selected='';
      draw(`[data-move="${-d.move}"]`);
    }else{
      filter=d.filter||'all';
      selected='';
      if(filter==='all')week=0;
      draw(`[data-filter="${filter}"]`);
    }
  });
  window.addEventListener('hashchange',()=>{if(sheet.open)sheet.close();});
  const refresh=()=>update(feed);
  window.addEventListener('pageshow',refresh);
  document.addEventListener('visibilitychange',refresh);
  function tick(){
    setTimeout(()=>{if(!document.hidden)refresh();tick();},60010-Date.now()%60000);
  }
  tick();
  return {home,lunch,update,searchEntries,openEvent};
})();

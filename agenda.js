'use strict';
window.guideAgenda=(()=>{
  const board='https://game.naver.com/lounge/Trickcal/board/';
  // Naver Lounge post IDs. Local times include the entire minute shown in the notice.
  // The initial list also covers coupon notices, update posts and image-only selections.
  const maintenance='2026-12-31T10:59';
  const seed=[
    {id:'8616987',title:'엘리아스 프론티어 12월 정규 시즌',short:'프론티어',label:'엘리아스 프론티어',end:maintenance},
    {id:'8586653',title:'크레페(맛들림)',pick:true,art:'crepe',end:maintenance},
    {id:'8613173',title:'스패럿 · 바롱 · 클로에 · 미로 · 로네(시장)',pick:true,choice:5,featured:'클로에',art:'chloe',end:maintenance},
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
  const until=s=>`${format(s)} (${days[weekday(s.slice(0,10))]}) ${s.slice(11)}`;
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const ico=name=>`<svg aria-hidden="true" class="icon"><use href="#i-${name}"/></svg>`;
  const validTime=t=>typeof t==='string'&&/^\d{4}-\d\d-\d\dT[012]\d:[0-5]\d$/.test(t)&&
    Number.isFinite(Date.parse(t+'Z'))&&new Date(t+'Z').toISOString().slice(0,16)===t;
  let now,today,events,feed,filter='all',selected='',week=0;
  function schedules(data){
    const byId=new Map(seed.filter(e=>!e.reward).map(e=>[e.id,e]));
    for(const row of Array.isArray(data)?data.slice(0,60):[]){
      if(typeof row?.id!=='string'||!/^\d{1,12}$/.test(row.id)||typeof row.title!=='string'||
        !row.title.trim()||row.title.length>100||!validTime(row.end)||!validTime(row.start)||row.start>row.end)continue;
      const existing=byId.get(row.id);
      byId.set(row.id,existing?{...existing,end:row.end}:
        {id:row.id,title:row.title,start:row.start,end:row.end,pick:row.pick===true});
    }
    return [...byId.values(),...seed.filter(e=>e.reward)]
      .filter(e=>e.end>=now&&(!e.start||e.start<=now))
      .sort((a,b)=>a.end.localeCompare(b.end));
  }
  function tag(e){
    const n=(Date.parse(e.end.slice(0,10))-Date.parse(today))/day;
    return `<span class="ag-tag tag-${e.pick?2:n<=2?0:1}">${n?'D-'+n:'오늘 마감'}</span>`;
  }
  const calendar=e=>`<span class="ag-date" aria-hidden="true"><small>${+e.end.slice(5,7)}월</small>${+e.end.slice(8,10)}</span>`;
  function people(rows){
    return '<span class="ag-people">'+rows.slice(0,2).map(e=>
      `<img src="./art/shortcuts/${e.art||'star'}.webp" alt="">`).join('')+'</span>';
  }
  const more=`<small>전체 일정 ${ico('next')}</small>`;
  // One deadline list powers both the mobile lobby and the full calendar.
  let compact=false,featuredId='';
  function highlights(){
    const picks=events.filter(e=>e.pick);
    return picks.length?picks:events.slice(0,1);
  }
  function lobby(){
    const items=highlights();
    const entry=items.find(e=>e.id===featuredId)||items[0];
    featuredId=entry?.id||'';
    const title=entry?.featured||entry?.short||entry?.title||'교주 수첩';
    const caption=entry?.choice?'선택 픽업':entry?.pick?'사도 픽업':entry?'진행 이벤트':'트릭컬 갤러리';
    const subject=escape(title).replace(/(\([^()]*\))$/,'<small>$1</small>');
    const name=entry?.choice?subject+' <small>외 '+(entry.choice-1)+'명</small>':subject;
    const when=entry?format(entry.end)+' '+entry.end.slice(11)+'까지':'전체 일정 보기';
    const image=e=>e?.art?'./art/shortcuts/'+e.art+'.webp':'./art/cover.webp';
    const multiple=items.length>1;
    const choices=multiple?items.map(e=>
      `<button type="button" data-pick="${e.id}" aria-label="${escape(e.title)} 보기" aria-pressed="${e===entry}"><img src="${image(e)}" alt=""></button>`
    ).join(''):'';
    const agenda='aria-haspopup="dialog" aria-controls="agenda"';
    return `<div class="lobby" data-art="${entry?.art||'cover'}">
      <div class="lobby-sky" aria-hidden="true"><i></i><b></b><em></em></div>
      <h1>트릭컬 <span>공략집</span></h1>
      <div class="lobby-info">
        <button type="button" class="lobby-deadline" ${agenda} aria-label="${escape(title)} · ${when} · 이벤트와 픽업 일정 열기">
          <span class="lobby-label">${caption} ${entry?tag(entry):''}</span>
          <strong aria-live="polite">${name}</strong>
          <span class="lobby-until">${when} ${ico('next')}</span>
        </button>
        ${multiple?`<div class="lobby-options" role="group" aria-label="픽업 선택">${choices}</div>`:''}
      </div>
      <button type="button" class="lobby-art" ${multiple?'data-step="1" aria-label="다음 픽업 보기"':agenda+' aria-label="전체 일정 보기"'}>
        <img src="${image(entry)}" alt="" fetchpriority="high">
      </button>
      <span class="lobby-spark" aria-hidden="true">✦</span><span class="lobby-spark second" aria-hidden="true">✦</span>
    </div>`;
  }
  function switchPickup(el,id,step){
    const items=highlights();
    if(items.length<2)return;
    const current=items.findIndex(e=>e.id===featuredId);
    featuredId=id||items[(current+step+items.length)%items.length].id;
    const focus=el.contains(document.activeElement);
    el.innerHTML=lobby();
    if(focus)el.querySelector(id?'[aria-pressed="true"]':'[data-step]').focus({preventScroll:true});
  }
  let swipe=null;
  document.addEventListener('touchstart',e=>{
    const el=e.target.closest('.ag-home');
    const finger=e.touches[0];
    swipe=el?.querySelector('.lobby-options')&&e.touches.length===1?{el,x:finger.clientX,y:finger.clientY}:null;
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
  function summary(){
    if(compact)return lobby();
    if(!events.length)return '';
    const event=events.find(e=>!e.pick);
    const pick=events.find(e=>e.pick);
    const picks=events.filter(e=>e.pick&&e.end===pick.end);
    const other=picks.slice(1).reduce((n,e)=>n+(e.choice||1),0);
    const label=pick?(pick.choice?'특별 선택 픽업':pick.title):event.label||event.title;
    const portraits=people(picks);
    const attrs='type="button" aria-haspopup="dialog" aria-controls="agenda"';
    const headline=escape(label)+(other?' · '+(picks[1].choice?'선택 '+other+'종':'외 '+other+'명'):'');
    return `<button ${attrs} class="ag-ticket">
        <span class="ag-perf"><span class="ag-banner"><span class="ag-flag">${ico('star')} ${pick?'사도 픽업':'이벤트'} ${ico('star')}</span>${tag(pick||event)}</span>
          <strong>${headline}</strong><span class="ag-till">${until((pick||event).end)}까지</span>
          ${pick?portraits:calendar(event)}<i aria-hidden="true">✦</i></span>
        <span class="ag-foot">${ico('date')}${event&&pick?'<span>'+escape(event.label||event.short||event.title)+'</span>'+tag(event):'이벤트 · 픽업 일정'}${more}</span>
      </button>`;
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
    return `<a class="ag-item ag-type-${e.pick?2:0}" href="${board}detail/${e.id}" target="_blank" rel="noopener noreferrer">
      ${e.pick?people([e]):calendar(e)}
      <div><small>${e.choice?'특별 픽업 · 5명 중 1명 선택':e.pick?'사도 픽업':'이벤트'} ${ico('out')}</small>
        <strong>${escape(e.title)}</strong><p>${until(e.end)} 종료</p></div>${tag(e)}</a>`;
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
    if(date===today&&before===JSON.stringify(events))return;
    if(el)el.innerHTML=summary();
    if(sheet.open)draw();
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('.ag-home button');
    if(!button)return;
    const {pick,step}=button.dataset;
    if(pick||step)return switchPickup(button.closest('.ag-home'),pick,Number(step));
    filter='all';selected='';week=0;
    update(feed);
    draw('[data-close]');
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
  return {home,update};
})();

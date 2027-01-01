'use strict';
// All placements of the same shortcut use the anchor's native new-tab action.
const externalGuides=new Set(['pc-arca','package']);
for(const [id] of catalog.shortcuts){
  externalGuides.add(id);
  externalGuides.add(guideId(id));
}
const articlePairs=new Map(catalog.guides.filter(g=>g.inline&&!externalGuides.has(g.id)).map(g=>[g.parent,g]));
const phoneStamps=(g,small=false)=>window.guideStamps?.(g,small)||'';
function phoneFrame(g,mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)){
  if(externalGuides.has(g.id))return '';
  // An edited copy stays readable even if the daily gallery cache is unavailable.
  if(g.edition)return g.edition;
  const url=new URL(g.url);
  if(['gall.dcinside.com','m.dcinside.com'].includes(url.hostname)){
    const no=url.searchParams.get('no')||url.pathname.match(/\/rollthechess\/(\d+)\/?$/)?.[1];
    if(!/^\d+$/.test(no))return '';
    // On PCs the mobile address redirects to a wide page. Its own jump link
    // starts at the article column rather than the gallery's site header.
    return mobile?'https://m.dcinside.com/board/rollthechess/'+no
      :'https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no='+no+'#container';
  }
  // Video links retain the author's timestamp and open only on explicit request.
  return '';
}
function phoneRelated(g){
  const pair=articlePairs.get(g.id);
  if(pair)return [{...g,title:pair.inline[1]},pair];
  if(g.audience==='contents'){
    const menu=contentByGuide.get(g.id);
    if(menu?.rows.length>1)return menu.rows.filter(row=>row!==g);
  }
  if(g.id==='beginner')return studyIds.map(id=>byId.get(id));
  if(g.id==='rank')return collections.get('level')?.rows.filter(row=>row.title.includes('랭크'))||[];
  if(collections.has(g.id))return [...collections.get(g.id).rows,...guides.filter(x=>x.parent===g.id)];
  if(g.parent==='pve'){
    const mode=[...pveModes.values()].find(m=>m.groups.some(group=>group.rows.includes(g)));
    if(!mode)return [byId.get('pve')].filter(Boolean);
    return [byId.get('pve'),...mode.groups.flatMap(group=>group.rows).filter(row=>row!==g)];
  }
  if(g.part)return [byId.get(g.parent)];
  const related=guides.filter(x=>x.parent===g.id);
  const parent=byId.get(g.parent);
  if(parent)related.push(parent,...guides.filter(x=>x.id!==g.id&&x.parent===g.parent));
  const extra=guides.filter(x=>x.id!==g.id&&!related.includes(x)&&g.topics.some(t=>x.topics.includes(t)));
  return [...related,...extra].slice(0,5);
}
function phoneClock(){
  const now=new Date();
  return [now.getHours(),now.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
}
// A centered dialog moves both edges. Dragging a corner therefore changes
// its dimensions by twice the pointer travel. CSS caps both on small windows.
function bindPhoneSize(dialog){
  const grip=dialog.querySelector('.phone-resize');
  const key='rollthechess.reader-size.1';
  const savedSize={};
  let drag=null,resizeFrame=0;
  try{
    const input=JSON.parse(localStorage.getItem(key));
    for(const layout of ['normal','wide']){
      const entry=input?.[layout];
      if(entry&&Number.isFinite(entry.w)&&Number.isFinite(entry.h))savedSize[layout]=entry;
    }
  }catch{}
  const layout=()=>dialog.classList.contains('wide')?'wide':'normal';
  function draw(box){
    for(const side of ['w','h']){
      const prop='--phone-'+side;
      if(box)dialog.style.setProperty(prop,Math.max(side==='w'?420:360,Math.round(box[side]))+'px');
      else dialog.style.removeProperty(prop);
    }
  }
  function remember(box){
    if(box)savedSize[layout()]=box;
    else delete savedSize[layout()];
    try{localStorage.setItem(key,JSON.stringify(savedSize));}catch{}
  }
  function resized(w,h){
    draw({w,h});
    // Keep the size the user can see, even after a drag past the viewport.
    return {w:dialog.offsetWidth,h:dialog.offsetHeight};
  }
  function reset(){draw(null);remember(null);}
  function end(commit){
    if(!drag)return;
    if(resizeFrame)cancelAnimationFrame(resizeFrame);
    resizeFrame=0;
    // Flush the last move even when the mouse was released between frames.
    if(commit&&drag.box)remember(resized(drag.box.w,drag.box.h));
    drag=null;
    dialog.classList.remove('resizing');
    draw(savedSize[layout()]);
  }
  grip.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag||window.innerWidth<=700)return;
    grip.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,w:dialog.offsetWidth,h:dialog.offsetHeight};
    dialog.classList.add('resizing');
  });
  grip.addEventListener('pointermove',e=>{
    if(e.pointerId!==drag?.id)return;
    drag.box={w:drag.w+2*(e.clientX-drag.x),h:drag.h+2*(e.clientY-drag.y)};
    if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{
      resizeFrame=0;
      draw(drag.box);
    });
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    grip.addEventListener(name,e=>{if(e.pointerId===drag?.id)end(name==='pointerup');});
  }
  grip.addEventListener('dblclick',reset);
  grip.addEventListener('click',e=>{if(e.detail===0)reset();});
  grip.addEventListener('keydown',e=>{
    const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!step||drag)return;
    e.preventDefault();
    const n=e.shiftKey?64:16;
    remember(resized(dialog.offsetWidth+n*step[0],dialog.offsetHeight+n*step[1]));
  });
  return ()=>{end(false);draw(savedSize[layout()]);};
}
function startPhone(){
  const dialog=$('#phone'),dock=$('#phone-dock'),screen=$('#phone-screen'),source=$('#phone-source');
  if(!dialog?.showModal||!dock)return;
  const title=$('#phone-title'),actions=$('#phone-actions');
  const mode=dialog.querySelector('[data-phone="mode"]'),size=dialog.querySelector('[data-phone="size"]');
  const restoreSize=bindPhoneSize(dialog);
  const dc=dialog.querySelector('[data-phone="dc"]');
  let quick=null,attempted=false,original=false,directory=false,ready=false;
  function clearQuick(){
    quick?.dispose();
    quick=null;
    attempted=original=directory=ready=false;
    if(dc)dc.hidden=true;
  }
  const setting='rollthechess.phone.1';
  let auto=true,current=null,zoom=null,closing=false,frame=null;
  try{auto=localStorage.getItem(setting)!=='off';}catch{}
  function clock(){
    const value=phoneClock();
    dock.querySelector('time').textContent=value;
    dialog.querySelector('time').textContent=value;
    const face=screen.querySelector('.dialer time');
    if(face)face.textContent=value;
  }
  clock();
  dock.hidden=false;
  setInterval(clock,30000);
  function fit(wide){
    dialog.classList.toggle('wide',wide);
    restoreSize();
    size.setAttribute('aria-pressed',String(wide));
    size.textContent=wide?'좁게':'넓게';
  }
  const motion=()=>canMove()&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function travel(active){
    dialog.classList.toggle('travelling',active);
    dialog.querySelector('.phone-shell').inert=active;
  }
  function travelFrames(open,interrupted){
    const thumb=dock.getBoundingClientRect(),box=dialog.getBoundingClientRect();
    // The mobile launcher lives in the search bar and may be hidden or offscreen.
    const visible=thumb.width&&thumb.height&&thumb.top<window.innerHeight&&thumb.bottom>0;
    const x=visible?thumb.left+thumb.width/2:window.innerWidth-33;
    const y=visible?thumb.top+thumb.height/2:window.innerHeight-47;
    const dx=x-box.left-box.width/2,dy=y-box.top-box.height/2;
    const sx=(visible?dock.offsetWidth:36)/box.width,sy=(visible?dock.offsetHeight:56)/box.height;
    const angle=visible&&window.innerWidth<=700?8:-10;
    const small={transform:`translate(${dx}px,${dy}px) rotate(${angle}deg) scale(${sx},${sy})`};
    if(interrupted)return [{transform:interrupted},small];
    // Straighten the case while it is small. Keep the large surface axis-aligned.
    const t=.3;
    const straight={offset:open?t:1-t,transform:`translate(${dx*(1-t)}px,${dy*(1-t)}px) rotate(0deg) scale(${sx*(1-t)+t},${sy*(1-t)+t})`};
    const full={transform:'none'};
    return open?[small,straight,full]:[full,straight,small];
  }
  function animate(open,done){
    // An early Escape should fold the case back from where it is right now.
    const interrupted=zoom&&!open?window.getComputedStyle?.(dialog).transform:null;
    zoom?.cancel();
    zoom=null;
    if(!motion()){done?.();return;}
    if(!open)travel(true);
    dialog.classList.toggle('returning',!open);
    const anim=zoom=dialog.animate(travelFrames(open,interrupted),{
      duration:open?350:250,fill:'both',
      easing:open?'cubic-bezier(.2,.72,.24,1)':'cubic-bezier(.5,0,.8,.32)'
    });
    // A finished animation can fire cancel later. A stale close must never
    // dismiss a newly opened dialog or return focus to its previous trigger.
    anim.onfinish=anim.oncancel=()=>{
      if(zoom!==anim)return;
      anim.onfinish=anim.oncancel=null;
      zoom=null;
      anim.cancel();
      done?.();
    };
  }
  function release(){
    clearQuick();
    frame=null;
    current=null;
    screen.replaceChildren();
    source.removeAttribute('href');
    document.documentElement.classList.remove('phone-open');
    travel(false);
    dialog.classList.remove('returning');
    fit(false);
    closing=false;
  }
  // One same-URL history entry covers the whole phone session. Keep the
  // notebook's hash, selection, scroll position and release marker intact.
  const nav=window.history;
  function savePhoneEntry(fresh,g,direct){
    if(!nav)return;
    const mobile=window.innerWidth<=700||window.matchMedia?.('(pointer: coarse)').matches||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if(fresh ? !mobile : !nav.state?.guidePhone)return;
    try{
      const state={...nav.state,guidePhone:{id:g?.id??null,direct}};
      if(fresh)nav.pushState(state,'');
      else nav.replaceState(state,'');
    }catch{ /* The phone still works in a restricted webview. */ }
  }
  function close(fromHistory=false){
    if(!dialog.open||closing)return;
    quick?.save?.();
    closing=true;
    if(!fromHistory&&nav?.state?.guidePhone)nav.back();
    animate(false,()=>{dialog.close();release();});
  }
  function links(rows,original=false){
    return rows.map(g=>`<a class="phone-row" ${guideLink(g,true)}${original?' data-original':''}>${shortcutIcon(g.id)||svg('call')}<span>${esc(g.title)}${g.parent==='pve'?`<small class="boss-date">${esc(g.mode)} · ${esc(g.date)}</small>`:''}${phoneStamps(g,true)}</span>${svg(original||externalGuides.has(g.id)?'out':'next')}</a>`).join('');
  }
  function homeScreen(){
    title.textContent='서마터펀';
    actions.hidden=true;
    source.removeAttribute('href');
    fit(false);
    const pinned=catalog.shortcuts.map(([id])=>guideId(id));
    const history=recording?recent.filter(id=>!pinned.includes(guideId(id))):[];
    screen.innerHTML=`<section class="dialer"><time>${phoneClock()}</time><h3>바로가기</h3>
      ${links(catalog.shortcuts.map(([id,label])=>({...byId.get(id),title:label})))}
      <button class="phone-pref" data-phone="auto" type="button" role="switch" aria-checked="${auto}">공략을 폰에서 열기<span></span></button>
      ${history.length?`<h3>최근 본 공략</h3>${links(history.map(id=>byId.get(id)))}`:''}
    </section>`;
  }
  function phoneIndex(g,text=''){
    if(g.id==='pve'){
      return [...pveModes.values()].map(mode=>mode.groups.map(group=>{
        const rows=group.rows.filter(row=>!text.trim()||bossMatch(row,text));
        const label=group.name===mode.name?mode.name:mode.name+' · '+group.name;
        return rows.length?`<h4>${esc(label)}</h4>${links(rows,true)}`:'';
      }).join('')).join('');
    }
    const term=clean(text);
    return links(phoneRelated(g).filter(row=>clean(row.short||row.title).includes(term)&&(!text.includes('*')||(row.sourceName||row.title).includes('*'))));
  }
  window.refreshPhoneLetters=()=>{
    if(!dialog.open||current?.id!=='treasure')return;
    const input=screen.querySelector('.phone-note input');
    if(input)screen.querySelector('.phone-related').innerHTML=phoneIndex(current,input.value)||'<p>검색어를 줄여 보세요.</p>';
  };
  function summary(g){
    const set=collections.get(g.id);
    const picture=illustration(g,true)||illustration(byId.get(g.parent),true);
    const rows=set?phoneIndex(g):links(phoneRelated(g));
    const isVideo=g.url.startsWith('https://www.youtube.com/');
    return `<section class="phone-note">
      ${picture}<h3>${esc(g.title)}</h3>${phoneStamps(g)}<p>${esc(g.id==='pve'?set.hint:g.summary)}</p>
      ${isVideo?`<a class="phone-video" data-read-guide="${g.id}" ${ext(g.url)}>영상에서 보기 ${svg('out')}</a>`:''}
      <h4>${set?set.label:articlePairs.has(g.id)?'글 선택':g.id==='beginner'?'기존 목차':'함께 볼 공략'}</h4>
      ${set?`<input type="search" placeholder="${set.placeholder}" aria-label="${set.placeholder}" maxlength="50">`:''}
      <div class="phone-related">${rows}</div>
    </section>`;
  }
  function markVisible(){
    if(ready&&!directory&&!closing&&!dialog.classList.contains('travelling'))window.markGuideRead?.(current.id);
  }
  function articleReady(active){
    if(active!==frame||closing)return;
    ready=true;
    markVisible();
  }
  function showText(show){
    directory=show;
    mode.textContent=show?(current.id==='pve'?'2025년 글':'본문'):'목차';
    mode.setAttribute('aria-label',show?mode.textContent+' 보기':'요약과 관련 목차 보기');
    screen.querySelector('.phone-note').hidden=!show;
    if(!frame)return;
    const url=phoneFrame(current);
    const desktop=url.startsWith('https://gall.dcinside.com/');
    if(!show&&!attempted){
      attempted=true;
      const active=frame;
      active.addEventListener('load',()=>{
        active.removeAttribute('aria-busy');
        if(active.hasAttribute('src'))articleReady(active);
      });
      fit(desktop||Boolean(current.edition));
      if(dc&&typeof quickBook!=='undefined'&&(desktop||url.startsWith('https://m.dcinside.com/'))){
        quick=quickBook.mount(current,screen,()=>{
          if(active!==frame||closing)return;
          quick?.dispose();
          quick=null;
          showText(directory);
        },()=>articleReady(active));
      }
    }
    markVisible();
    if(quick){
      if(show||original)quick.save();
      quick.panel.hidden=show||original;
      if(!quick.panel.hidden)quick.resume();
    }
    if(dc){
      dc.hidden=show||!quick;
      dc.textContent=original?'빠른 보기':'디시 원문';
    }
    frame.hidden=show||Boolean(quick&&!original);
    if(!frame.hidden&&!frame.hasAttribute('src')){
      frame.className=desktop?'dc-article':'';
      frame.setAttribute('aria-busy','true');
      frame.src=url;
      if(!frame.parentElement)screen.append(frame);
    }
  }
  function article(g,direct){
    const url=phoneFrame(g);
    fit(false);
    title.textContent=g.title;
    source.href=g.url;
    source.setAttribute('data-read-guide',g.id);
    actions.hidden=false;
    screen.innerHTML=summary(g);
    if(g.id==='treasure'&&typeof quickBook!=='undefined')quickBook.load();
    mode.hidden=!url;
    if(url){
      frame=document.createElement('iframe');
      frame.title=g.title+(g.edition?' 순화본':' 원문');
      frame.referrerPolicy='no-referrer';
      frame.setAttribute('sandbox',g.edition?'allow-popups allow-popups-to-escape-sandbox':
        'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
      // Attach only after setting src so delayed fallback creates no blank
      // iframe history entry on mobile.
      if(typeof quickBook==='undefined')screen.append(frame);
    }
    // The full directory already has separate expandable chapter lists.
    // Its title links open the article immediately, with 목차 still available.
    showText(!url||g.id==='pve'||(!direct&&(collections.has(g.id)||articlePairs.has(g.id)||g.id==='beginner')));
  }
  function open(g=null,direct=false,restore=false){
    if(closing)return;
    const fresh=!dialog.open;
    if(!restore)savePhoneEntry(fresh,g,direct);
    clearQuick();
    current=g;
    frame=null;
    if(g)article(g,direct);else homeScreen();
    if(fresh){
      clock();
      document.documentElement.classList.add('phone-open');
      travel(motion());
      dialog.showModal();
      animate(true,()=>{
        travel(false);
        if(document.activeElement===dialog)dialog.querySelector('.phone-titlebar [data-phone="close"]').focus({preventScroll:true});
        markVisible();
      });
    }else{
      dialog.querySelector('[data-phone="home"]').focus({preventScroll:true});
      if(motion())pulse(screen,[{opacity:.45,transform:'translateX(9px)'},{opacity:1,transform:'none'}],190);
    }
  }
  function follow(e){
    if(e.defaultPrevented||e.button!==0||!unmodified(e)||(!auto&&!dialog.open))return;
    const link=e.target.closest('a[data-guide]');
    // PvE source rows keep native link handling, including shared guide IDs.
    if(!link||link.dataset.original!==undefined)return;
    const g=byId.get(link.dataset.guide);
    if(!g||externalGuides.has(g.id)||(g.id==='pve'&&!dialog.open))return;
    e.preventDefault();
    open(g,articlePairs.has(g.id)?link.dataset.pair===undefined:Boolean(link.closest('.guide-list')));
  }
  content.addEventListener('click',follow);
  screen.addEventListener('click',recordVisit);
  screen.addEventListener('auxclick',recordVisit);
  screen.addEventListener('click',follow);
  dock.addEventListener('click',()=>open());
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  dialog.addEventListener('click',e=>{
    if(closing)return;
    if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
      return;
    }
    const control=e.target.closest('[data-phone]');
    switch(control?.dataset.phone){
      case 'close':close();break;
      case 'home':open();break;
      case 'size':fit(!dialog.classList.contains('wide'));break;
      case 'mode':if(frame)showText(!directory);break;
      case 'dc':
        if(quick){original=!original;showText(false);}
        break;
      case 'auto':
        auto=!auto;
        control.setAttribute('aria-checked',String(auto));
        try{localStorage.setItem(setting,auto?'on':'off');}catch{control.title='이 탭에서만 적용';}
        break;
    }
  });
  screen.addEventListener('input',e=>{
    if(!current||!collections.has(current.id)||!e.target.matches('input'))return;
    screen.querySelector('.phone-related').innerHTML=phoneIndex(current,e.target.value)||'<p>검색어를 줄여 보세요.</p>';
  });
  window.addEventListener('storage',e=>{
    if(e.key===setting||e.key===null){
      auto=e.newValue!=='off';
      dialog.querySelector('[data-phone="auto"]')?.setAttribute('aria-checked',String(auto));
    }
  });
  function restorePhone(entry){
    if(!entry){close(true);return;}
    if(!dialog.open)open(externalGuides.has(entry.id)?null:byId.get(entry.id)??null,entry.direct,true);
  }
  window.addEventListener('popstate',e=>restorePhone(e.state?.guidePhone));
  window.addEventListener('hashchange',()=>close(true));
  if(nav?.state?.guidePhone)restorePhone(nav.state.guidePhone);
}
startPhone();

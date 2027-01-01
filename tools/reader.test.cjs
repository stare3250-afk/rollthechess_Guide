'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
const data=require('./catalog.cjs').parse(read('catalog.js'));
const elements=new Map();
function element(){
  const attr=new Map(),classes=new Set(),hooks=new Map();
  const dimensions=new Map();
  return {hidden:false,open:false,
    style:{setProperty:(k,v)=>dimensions.set(k,v),removeProperty:k=>dimensions.delete(k)},
    get offsetWidth(){return parseInt(dimensions.get('--phone-w'))||600},
    get offsetHeight(){return parseInt(dimensions.get('--phone-h'))||800},
    setPointerCapture(id){this.pointer=id},innerHTML:'',get src(){return attr.get('src')},set src(v){attr.set('src',v)},
    classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k),add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},
    showModal(){this.open=true},close(){this.open=false},replaceChildren(){this.innerHTML=''},append(node){this.child=node},
    addEventListener(k,f){hooks.set(k,[...(hooks.get(k)||[]),f])},emit(k,e){for(const f of hooks.get(k)||[])f(e)},
    setAttribute(k,v){attr.set(k,v)},getAttribute:k=>attr.get(k),hasAttribute:k=>attr.has(k),removeAttribute(k){attr.delete(k)},
    querySelector:select,focus(){}};
}
function select(k){if(!elements.has(k))elements.set(k,element());return elements.get(k)}
const map=new Map();
const content=select('#content'),dialog=select('#phone'),screen=select('#phone-screen'),source=select('#phone-source');
const ctx={URL,content,$:select,navigator:{userAgent:"Android Mobile"},window:{...element(),innerWidth:390},document:{documentElement:element(),createElement:element},
  localStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},setInterval(){},pulse(){},canMove:()=>false,
  svg:()=>'',illustration:()=>'',shortcutIcon:()=>'',guideLink:g=>'data-guide="'+g.id+'"',ext:()=>'',esc:s=>s,clean:s=>s.trim(),recordVisit(){},
  unmodified:e=>!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey,studyIds:[],recording:true,recent:[],
  catalog:data,guides:data.guides.filter(g=>!g.inline),guideId:id=>data.guides.find(g=>g.id===id&&g.inline)?.parent||id,
  byId:new Map([...data.guides,...data.chapters.map(g=>({...g,part:true,parent:'level'})),...data.letters.map(g=>({...g,part:true,parent:'treasure'}))].map(g=>[g.id,g])),
  collections:new Map([['level',{rows:data.chapters,label:'성장 연재'}],['treasure',{rows:data.letters,label:'편지'}]])};
const opened=[];
const frames=new Map();
let frameId=0;
ctx.requestAnimationFrame=fn=>{frames.set(++frameId,fn);return frameId};
ctx.cancelAnimationFrame=id=>frames.delete(id);
function tick(){
  const batch=[...frames.values()];
  frames.clear();
  for(const fn of batch)fn();
}
ctx.window.markGuideRead=id=>opened.push(id);
const mobile=ctx.window,stack=[{guideRelease:'known'}];
const bosses=data.bosses.map(g=>({...g,parent:'pve',part:true}));
for(const g of bosses)ctx.byId.set(g.id,g);
ctx.collections.set('pve',{rows:bosses,label:'보스별 공략',hint:'2025년 모음글'});
ctx.pveModes=new Map(Object.entries(data.pveMenus).map(([id,groups])=>[id,{
  name:{frontier:'프론티어',clash:'대충돌',clash2:'대충돌 2.0',abyss:'심해 대격돌'}[id],
  groups:groups.map(g=>({...g,rows:g.ids.map(key=>ctx.byId.get(key))}))
}]));
let pos=0;
const nav={
  get state(){return stack[pos]},
  pushState(v){stack.splice(++pos,Infinity,v)},
  replaceState(v){stack[pos]=v},
  back(){assert.ok(pos>0);mobile.emit('popstate',{state:stack[--pos]})},
  forward(){mobile.emit('popstate',{state:stack[++pos]})}
};
mobile.history=nav;
ctx.contentByGuide=new Map(data.contentMenus.flatMap(m=>m.ids.map(id=>[id,{rows:m.ids.map(k=>ctx.byId.get(k))}])));
vm.createContext(ctx);vm.runInContext(read('reader.js'),ctx);
assert.deepEqual(ctx.phoneRelated(ctx.byId.get('garden')).map(g=>g.id),['upgrade']);
assert.deepEqual(ctx.phoneRelated(ctx.byId.get('upgrade')).map(g=>g.id),['garden']);
assert.equal(ctx.phoneFrame(ctx.byId.get('tasks'),false),'https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=2636403#container');
const button=phone=>dialog.emit('click',{target:{closest:()=>({...element(),dataset:{phone}})}});
function click(id,options={}){
  const link={hash:options.hash,dataset:{guide:id,original:options.original,pair:options.pair},closest:selector=>selector==='.guide-list'&&options.directory};
  const event={button:0,target:{closest:()=>link},defaultPrevented:false,preventDefault(){this.defaultPrevented=true},...options};
  (options.inPhone?screen:content).emit('click',event);
  return event.defaultPrevented;
}
for(const mods of [{ctrlKey:true},{shiftKey:true},{metaKey:true},{button:1}])assert.equal(click('tasks',mods),false);
assert.equal(dialog.open,false);
assert.ok(click('tasks'));assert.ok(dialog.open);
assert.equal(source.href,ctx.byId.get('tasks').url);
assert.match(screen.innerHTML,/data-guide="food-web"/);
assert.doesNotMatch(screen.innerHTML,/data-guide="food"/);
assert.ok(screen.child.getAttribute('sandbox').includes('allow-scripts'));
assert.ok(!screen.child.getAttribute('sandbox').includes('allow-top-navigation'));
assert.equal(screen.child.src,'https://m.dcinside.com/board/rollthechess/2636403');
button('mode');assert.ok(screen.child.hidden);
button('mode');assert.ok(!screen.child.hidden);
button('size');assert.ok(dialog.classList.contains('wide'));
ctx.recent.push('package','board');button('home');
assert.equal(screen.innerHTML.match(/data-guide="package"/g).length,1);
assert.ok(screen.innerHTML.indexOf('공략을 폰에서 열기')<screen.innerHTML.indexOf('최근 본 공략'));
assert.match(screen.innerHTML,/보드 색칠 가이드/);
button('close');assert.ok(!dialog.open);
assert.ok(!click('pve',{directory:true,hash:'#all/pve'}));
assert.ok(!click('pve-2103847',{directory:true,original:''}));
assert.ok(!click('spell',{directory:true,original:''}));
assert.ok(!dialog.open);
select('#phone-dock').emit('click',{});
assert.ok(click('pve',{inPhone:true}));
assert.ok(screen.child.hidden);
assert.match(screen.innerHTML,/보스별 공략/);
assert.match(screen.innerHTML,/프론티어 · 공통/);
assert.match(screen.innerHTML,/data-guide="pve-3933378" data-original/);
assert.ok(!click('pve-3933378',{inPhone:true,original:''}));
assert.match(screen.innerHTML,/프론티어 · 니펠/);
assert.match(screen.innerHTML,/대충돌 · 크르브르스/);
assert.match(screen.innerHTML,/대충돌 2\.0 · 냥만 타워/);
assert.match(screen.innerHTML,/대충돌 2\.0 · 흑화 영춘/);
assert.match(screen.innerHTML,/프론티어 · 흑뉴아/);
assert.match(screen.innerHTML,/프론티어 흑뉴아 마그맛 가이드/);
assert.doesNotMatch(screen.innerHTML,/흑뉴아 마그맛 · 생존과 레이저 대응/);
for(const no of [4044848,4041280,4043407,4041053,4042310]){
  assert.equal(screen.innerHTML.split('data-guide="pve-'+no+'" data-original').length,2);
}
button('mode');assert.match(screen.child.src,/2347028$/);
button('mode');assert.ok(click('pve-3933378',{inPhone:true}));
assert.match(screen.child.src,/3933378$/);assert.match(screen.innerHTML,/data-guide="pve"/);
assert.match(screen.innerHTML,/니펠 프론티어 팁아닌 팁/);
assert.doesNotMatch(screen.innerHTML,/크르브르스|360m/);
button('close');assert.ok(click('rank'));assert.match(screen.innerHTML,/12랭크/);button('close');
assert.ok(click('level'));assert.match(screen.innerHTML,/40지/);assert.ok(screen.child.hidden);
button('mode');assert.match(screen.child.src,/2859655$/);
assert.ok(!ctx.byId.has('food'));
button('close');
opened.length=0;
assert.ok(click('macro',{pair:''}));
assert.deepEqual(opened,[]);
assert.ok(screen.child.hidden);
assert.match(screen.innerHTML,/data-guide="macro"[\s\S]+data-guide="macro-helper"/);
assert.ok(click('macro-helper',{inPhone:true}));
assert.equal(screen.child.src,'https://m.dcinside.com/board/rollthechess/3687730');
assert.deepEqual(opened,[]);
const helperFrame=screen.child;
helperFrame.emit('load',{});
assert.deepEqual(opened,['macro-helper']);
assert.ok(click('macro',{inPhone:true}));
assert.match(screen.child.src,/2569557$/);
helperFrame.emit('load',{});
assert.deepEqual(opened,['macro-helper']);
assert.ok(!screen.child.hidden);
button('close');
for(const id of [...data.shortcuts.map(([id])=>id),'pc-arca','package','pick']){
  assert.equal(ctx.phoneFrame(ctx.byId.get(id)),'');
  assert.equal(click(id),false);
  assert.equal(click(id,{directory:true}),false);
  assert.equal(dialog.open,false);
}
assert.ok(click('pc-shortcut'));assert.equal(screen.child.src,'https://m.dcinside.com/board/rollthechess/3966462');
button('close');
assert.ok(click('pc-freeze'));assert.equal(screen.child.src,'https://m.dcinside.com/board/rollthechess/3989589');
for(const [id] of data.shortcuts){
  assert.equal(click(id,{inPhone:true}),false);
  assert.equal(screen.child.src,'https://m.dcinside.com/board/rollthechess/3989589');
}
button('close');
const clip=data.letters.find(g=>g.url.includes('&t='));
assert.ok(click(clip.id));assert.equal(source.href,clip.url);assert.match(screen.innerHTML,/영상에서 보기/);
button('close');select('#phone-dock').emit('click',{});assert.ok(dialog.open);
for(const [id,label] of data.shortcuts){
  assert.ok(screen.innerHTML.includes('data-guide="'+id+'"'));
  assert.ok(screen.innerHTML.includes('>'+label+'<'));
  const initial=screen.innerHTML;
  assert.equal(click(id,{inPhone:true}),false);
  assert.equal(screen.innerHTML,initial);
}
button('auto');button('close');
assert.equal(click('tasks'),false);assert.ok(!dialog.open);
select('#phone-dock').emit('click',{});button('auto');button('close');ctx.navigator.userAgent='Desktop';ctx.window.innerWidth=1280;
assert.ok(click('board'));assert.ok(dialog.classList.contains('wide'));assert.match(screen.child.src,/2628374#container$/);
const grip=select('.phone-resize');
// Coalesce mouse moves, cancel an unfinished drag, and persist only on release.
grip.emit('pointerdown',{pointerId:4,button:0,clientX:100,clientY:100});
for(let x=101;x<=126;x++)grip.emit('pointermove',{pointerId:4,clientX:x,clientY:110});
assert.equal(frames.size,1);
assert.equal(dialog.offsetWidth,600);
tick();
assert.equal(dialog.offsetWidth,652);
grip.emit('pointermove',{pointerId:4,clientX:150,clientY:110});
grip.emit('pointercancel',{pointerId:4});
assert.equal(frames.size,0);
assert.equal(dialog.offsetWidth,600);
function drag(x,y,event='pointerup'){
  grip.emit('pointerdown',{pointerId:3,button:0,clientX:200,clientY:300});
  grip.emit('pointermove',{pointerId:3,clientX:200+x,clientY:300+y});
  grip.emit(event,{pointerId:3});
}
drag(60,-32);
assert.equal(dialog.offsetWidth,720);
assert.equal(dialog.offsetHeight,736);
assert.equal(dialog.classList.contains('resizing'),false);
button('size');assert.equal(dialog.offsetWidth,600);
button('size');assert.equal(dialog.offsetWidth,720);
drag(-30,60,'pointercancel');assert.equal(dialog.offsetWidth,720);
grip.emit('keydown',{key:'ArrowLeft',preventDefault(){}});
assert.equal(dialog.offsetWidth,704);
button('close');click('tasks');
assert.equal(dialog.offsetWidth,704);
grip.emit('dblclick',{});assert.equal(dialog.offsetWidth,600);
ctx.window.innerWidth=390;
drag(80,-30);assert.equal(dialog.offsetWidth,600);
button('close');
// A finished Web Animation can still emit cancel if cancel() is called on
// the next open. Delay delivery as browsers do, until the new phone is visible.
const dock=select('#phone-dock'),pending=[];
ctx.canMove=()=>true;
mobile.innerHeight=844;
dialog.getBoundingClientRect=()=>({left:6,top:12,width:378,height:820});
dock.getBoundingClientRect=()=>({left:0,top:0,bottom:0,width:0,height:0});
let last;
dialog.animate=(keys,timing)=>last={
  keys,timing,
  cancel(){pending.push(()=>this.oncancel?.())},
  finish(){this.onfinish?.()}
};
function flush(){while(pending.length)pending.shift()()}
dock.emit('click',{});
assert.match(last.keys[0].transform,/translate\(162px,375px\)/);
assert.equal(last.timing.duration,350);
assert.ok(select('.phone-shell').inert);
last.finish();
assert.ok(!select('.phone-shell').inert);
button('close');
assert.equal(last.timing.duration,250);
assert.match(last.keys.at(-1).transform,/translate\(162px,375px\)/);
flush();
last.finish();
assert.equal(dialog.open,false);
dock.emit('click',{});
flush();
assert.ok(dialog.open,'one click reopens the phone after a completed close');
// Close during the opening animation, then reopen from a notebook link.
button('close');
flush();
assert.ok(dialog.open);
const interrupted=last;
interrupted.cancel();
flush();
assert.equal(dialog.open,false);
assert.ok(click('tasks'));
flush();
assert.ok(dialog.open);
assert.equal(source.href,ctx.byId.get('tasks').url);
opened.length=0;
assert.equal(screen.child.getAttribute('aria-busy'),'true');
screen.child.emit('load',{});
assert.ok(!screen.child.hasAttribute('aria-busy'));
assert.deepEqual(opened,[],'an article loading behind the case is not yet read');
last.finish();
assert.deepEqual(opened,['tasks']);
assert.ok(!dialog.classList.contains('travelling'));
dialog.emit('cancel',{preventDefault(){}});
flush();
last.finish();
assert.equal(dialog.open,false);
assert.ok(click('board'));
flush();
assert.ok(dialog.open,'a previous close must not dismiss the next article');
assert.equal(source.href,ctx.byId.get('board').url);
screen.child.emit('load',{});
ctx.canMove=()=>false;
button('close');
flush();
assert.equal(dialog.open,false);
assert.deepEqual(opened,['tasks'],'closing before screen wake keeps a new guide unread');
assert.ok(!select('.phone-shell').inert);
ctx.canMove=()=>true;
mobile.matchMedia=media=>({matches:media.includes('reduced-motion')});
assert.ok(click('board'));
assert.ok(!dialog.classList.contains('travelling'));
button('close');assert.equal(dialog.open,false);
delete mobile.matchMedia;
ctx.canMove=()=>false;
// Mobile Back must consume just the phone entry. A close button or native
// cancel must not leave an extra Back step on the next trip through the list.
mobile.innerWidth=390;
for(const id of ['level','treasure','beginner']){
  assert.ok(click(id,{directory:true}));
  assert.equal(dialog.open,true);
  assert.equal(screen.child.hidden,false);
  assert.ok(screen.child.src);
  assert.equal(nav.state.guidePhone.id,id);
  assert.equal(nav.state.guideRelease,'known');
  button('mode');assert.equal(screen.child.hidden,true);
  button('home');assert.equal(nav.state.guidePhone.id,null);
  assert.equal(pos,1);
  nav.back();assert.equal(dialog.open,false);
  assert.deepEqual(nav.state,{guideRelease:'known'});
  nav.forward();assert.equal(dialog.open,true);
  button('close');assert.equal(pos,0);
}
assert.ok(click('board'));
button('close');assert.equal(pos,0);
dock.emit('click',{});
dialog.emit('cancel',{preventDefault(){}});assert.equal(pos,0);
mobile.innerWidth=1280;
assert.ok(click('board'));assert.equal(pos,0);
button('close');
console.log('폰 한 번에 열기, 모바일 뒤로가기·복귀, 목차와 원문, 영상 및 새 탭 검사 통과');

async function checkQuick(){
  let hits=0,observer,files=[];
  const sample={version:1,posts:{2628374:{no:'2628374',author:'작성자',date:'2026.12.01',
    title:'<제목>',checked:new Date().toISOString().slice(0,10),blocks:[
      {line:[{text:'<script>본문',href:'javascript:bad()'},{text:'연결',href:ctx.byId.get('tasks').url}]},
      ...['a','b'].map(c=>({file:c.repeat(32)+'.webp',w:850,h:422})),{original:true,movie:true},{original:true}
    ]}}};
  ctx.esc=s=>String(s).replaceAll('<','&lt;').replaceAll('>','&gt;');
  ctx.ext=url=>'href="'+url+'"';
  Object.assign(ctx,{setTimeout,clearTimeout,AbortController,fetch:async()=>{
    hits++;return {ok:true,json:async()=>sample}
  }});
  ctx.document.createElement=tag=>{
    const el=element();
    if(tag==='article'){
      files=['a','b'].map(c=>({dataset:{file:c.repeat(32)+'.webp'}}));
      el.scrollTop=0;
      el.querySelectorAll=k=>k==='.quick-copy > *'?[0,1,2].map(i=>({
        offsetTop:i*180,offsetHeight:180
      })):files.filter(img=>img.dataset.file);
      el.copy={insertAdjacentHTML(_,html){el.innerHTML+=html}};
      el.cite={hidden:true};
      el.querySelector=k=>k==='.quick-copy'?el.copy:el.cite;
      el.clientHeight=600;
      el.remove=()=>{el.disposed=true};
    }
    return el;
  };
  ctx.window.requestIdleCallback=()=>{};
  ctx.IntersectionObserver=ctx.window.IntersectionObserver=class{
    constructor(callback,options){observer=this;this.callback=callback;this.options=options}
    observe(img){this.observed=img}
    unobserve(){}
    disconnect(){this.done=true}
  };
  // This VM has already compiled reader.js in the no-bundle test above.
  ctx.quickBook=vm.runInContext(read('quick-book.js')+'\nquickBook',ctx);
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  // Both mobile and desktop open the edited copy without a race against the daily cache.
  const pay=ctx.byId.get('pay');
  assert.equal(ctx.phoneFrame(pay,true),'./guides/pay.html');
  assert.equal(ctx.phoneFrame(pay,false),'./guides/pay.html');
  assert.ok(click('pay'));await settle();
  assert.equal(screen.child.src,pay.edition);
  assert.equal(source.href,pay.url);
  assert.equal(hits,0);
  assert.ok(!screen.child.getAttribute('sandbox').includes('allow-scripts'));
  button('mode');assert.ok(screen.child.hidden);
  button('mode');assert.equal(screen.child.src,pay.edition);
  button('close');
  opened.length=0;
  click('board');button('close');await settle();
  assert.deepEqual(opened,[]);
  click('board');const panel=screen.child;
  assert.deepEqual(opened,[]);
  await settle();
  assert.deepEqual(opened,['board']);
  assert.equal(panel.className,'quick-article');
  assert.ok(panel.innerHTML.includes('&lt;script&gt;본문'));
  assert.doesNotMatch(panel.innerHTML,/javascript:bad|<script>/);
  assert.match(panel.innerHTML,/data-guide="tasks"/);
  assert.ok(panel.innerHTML.includes(ctx.byId.get('board').url));
  assert.match(panel.innerHTML,/작성자/);
  assert.equal(panel.innerHTML.match(/디시 원문에서 영상 보기/g)?.length,1);
  assert.doesNotMatch(panel.innerHTML,/원문에서 첨부 자료 보기/);
  assert.equal(files[0].fetchPriority,'high');assert.ok(files[0].src);
  assert.equal(files[1].src,undefined);
  assert.equal(observer.options.root,panel);
  assert.match(observer.options.rootMargin,/1200px/);
  observer.callback([{target:files[1],isIntersecting:true}],observer);
  assert.ok(files[1].src);
  const url=files[1].src;
  const link=files[1].parentElement={hidden:false,nextElementSibling:{hidden:true}};
  files[1].onerror();
  assert.equal(files[1].src,url+'?retry=1');
  assert.equal(link.hidden,false);
  files[1].onerror();
  assert.equal(link.hidden,true);assert.equal(link.nextElementSibling.hidden,false);
  assert.equal(files[1].onerror,null);
  panel.scrollTop=241;
  button('mode');assert.equal(panel.hidden,true);
  button('mode');assert.equal(panel.hidden,false);
  button('dc');assert.match(screen.child.src,/2628374#container$/);assert.ok(panel.hidden);
  button('dc');assert.ok(!panel.hidden);assert.ok(screen.child.hidden);assert.equal(panel.scrollTop,241);
  button('home');assert.ok(observer.done&&panel.disposed);
  click('tasks');await settle();assert.match(screen.child.src,/2636403#container$/);
  button('close');
  click('tasks');click('board');await settle();
  assert.equal(screen.child.className,'quick-article');assert.equal(hits,1);
  assert.equal(screen.child.scrollTop,241);
  assert.equal(JSON.parse(map.get('rollthechess.quickPositions.1'))[2628374].index,1);
  button('close');
  ctx.recording=false;
  click('board');await settle();
  assert.equal(screen.child.scrollTop,0);
  screen.child.scrollTop=96;
  button('close');
  ctx.recording=true;
  click('board');await settle();
  assert.equal(screen.child.scrollTop,241);
  screen.child.scrollTop=0;
  button('close');
  const post=sample.posts[2628374];
  post.blocks.push(...Array.from({length:82},(_,i)=>({line:[{text:'line-'+i+'!'}]})));
  let resize;
  ctx.ResizeObserver=ctx.window.ResizeObserver=class{
    constructor(fn){resize=this;this.fn=fn}
    observe(el){this.root=el}
    height(height){this.fn([{contentRect:{height}}])}
    disconnect(){this.done=true}
  };
  click('board');await settle();
  const large=screen.child;
  assert.match(large.innerHTML,/line-0!/);
  assert.doesNotMatch(large.innerHTML,/line-81!/);
  assert.equal(resize.root,large);
  resize.height(620);
  const initial=observer;
  resize.height(620);
  assert.equal(observer,initial);
  resize.height(800);
  assert.ok(initial.done);
  assert.match(observer.options.rootMargin,/1600px/);
  initial.callback([{target:files[1],isIntersecting:true}],initial);
  assert.equal(files[1].src,undefined);
  tick();tick();
  assert.match(large.innerHTML,/line-24!/);
  assert.doesNotMatch(large.innerHTML,/line-81!/);
  for(let i=0;i<10;i++)tick();
  assert.equal(large.innerHTML.match(/line-\d+!/g).length,82);
  assert.equal(large.cite.hidden,false);
  button('close');assert.ok(resize.done);
  click('board');await settle();
  const partial=screen.child;
  tick();button('home');tick();
  assert.ok(partial.disposed);
  assert.equal(frames.size,0);
  assert.doesNotMatch(partial.innerHTML,/line-81!/);
  button('close');
  // Open a previously missing theater post in a tab with a stale index.
  const now=Date.now();
  let time=now,requests=0,resolveBook;
  ctx.Date=class extends Date{static now(){return time}};
  const timers=[];
  ctx.setTimeout=(fn,ms)=>{timers.push(ms);return setTimeout(fn,ms)};
  ctx.fetch=()=>{requests++;return new Promise(resolve=>{resolveBook=resolve})};
  click('theater-4014401');await settle();
  assert.equal(requests,0);button('close');
  time+=61000;
  click('theater-4014401');await settle();
  assert.equal(requests,1);assert.ok(timers.includes(9000)&&!timers.includes(1600));
  const slow=screen.child;
  assert.ok(slow.innerHTML.includes('불러오는 중'));
  sample.posts[4014401]={...post,no:'4014401',title:'머피 기록'};
  resolveBook({ok:true,json:async()=>sample});await settle();
  assert.ok(slow.innerHTML.includes('머피 기록'));
  assert.equal(screen.child,slow);assert.ok(files[0].src);
  button('close');
  click('theater-3971460');await settle();button('close');
  assert.equal(requests,1);
  sample.posts[2628374].checked='2020-01-01';
  click('board');await settle();
  assert.equal(screen.child.className,'quick-article');
  assert.match(screen.child.innerHTML,/2020\.01\.01 원문 수집/);
  assert.ok(files[0].src);
  button('close');
  sample.posts[2628374].checked='2020-02-31';
  click('board');await settle();assert.match(screen.child.src,/2628374#container$/);
  button('close');
  delete sample.posts[2628374];
  click('board');await settle();assert.match(screen.child.src,/2628374#container$/);
  button('close');
  console.log('빠른 보기·그림 우선순위·원문 전환·출처·오래된 자료와 전환 중 응답 검사 통과');
}
checkQuick().catch(error=>{console.error(error);process.exitCode=1});

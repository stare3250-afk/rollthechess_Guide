'use strict';
// Run both apps in memory. The collector is a stub, so tests never affect live counts.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const root='/rollthechess_Guide/',host='stare3250-afk.github.io';
const tracker=read('analytics.js');
function runPage(party=false,options={}){
  const events=[],nodes=new Map(),db=new Map();
  const node=()=>({
    value:'',style:{setProperty(){},removeProperty(){}},dataset:{},children:[],handlers:{},
    setAttribute(){},removeAttribute(){},focus(){},classList:{add(){},remove(){},toggle(){}},
    addEventListener(k,fn){(this.handlers[k]??=[]).push(fn)},
    getBoundingClientRect:()=>({top:0,bottom:100}),querySelectorAll:()=>[],querySelector:()=>null
  });
  const document={...node(),head:{innerHTML:''},documentElement:node(),body:node(),title:'private-title',
    referrer:'https://m.dcinside.com/private-post?search=private',
    querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s)},dispatchEvent(){}};
  document.querySelector('#tabs').querySelectorAll=()=>Array.from({length:4},node);
  const location=new URL('https://'+host+root+(party?'party/':'')+'?secret=private#home');
  const window={...node(),setInterval(){},matchMedia:()=>({matches:false,addEventListener(){}})};
  const localStorage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
  const env={window,document,location,localStorage,sessionStorage:localStorage,URL,URLSearchParams,Event,
    matchMedia:window.matchMedia,navigator:{},ResizeObserver:class{observe(){}},scrollY:0,innerHeight:800,
    setTimeout(){},clearTimeout(){},fetch(endpoint,req){
      if(endpoint==='https://gateway.umami.is/api/send')events.push({req,...JSON.parse(req.body)});
      return Promise.resolve({ok:false});
    },...options};
  const run=code=>vm.runInNewContext(code,env);
  for(const file of (party?['party/apostles.js','party/engine.js','party/ui.js']:['catalog.js','apostles.js','app.js']))run(read(file));
  run(tracker);
  const click=(id,type='click',button=0)=>run('recordVisit')({type,button,target:{closest:()=>({dataset:{guide:id}})}});
  return {events,run,db,click,env};
}
const home=runPage();
assert.equal(home.events.length,1);
assert.equal(home.events[0].payload.referrer,'https://m.dcinside.com');
assert.equal(home.events[0].payload.url,root);
assert.match(home.events[0].payload.website,/^[a-f0-9-]{36}$/);
home.click('private');home.click('invasion-party');home.click('food-web');home.click('tasks','auxclick',2);
assert.equal(home.events.length,1);
home.click('tasks');home.click('manual','auxclick',1);
assert.equal(home.events.length,3);
assert.equal(home.events[1].payload.name,'공략 · '+home.run("byId.get('tasks').title"));
home.db.set('rollthechess.record.1','off');home.click('macro');
assert.equal(home.events.length,3);
const party=runPage(true);
assert.equal(party.events[0].payload.url,root+'party/');
party.run('toggle(0)');
assert.equal(party.events.length,1);
party.run('selected=new Set(pool.slice(0,28).map(p=>p.id));render()');
assert.equal(party.run('chosenTeam.ids.length'),6);
assert.equal(party.events.length,1,'restoring a saved team');
party.run('update();update(true);render(true)');
assert.equal(party.events.length,2);
assert.equal(party.events[1].payload.name,'6인팟 추천 완료');
for(const {req,type,payload} of [...home.events,...party.events]){
  assert.equal(req.credentials,'omit');assert.equal(req.referrerPolicy,'no-referrer');
  assert.equal(req.method,'POST');assert.equal(type,'event');
  assert.deepEqual(Object.keys(payload).sort(),['hostname',payload.name?'name':'referrer','title','url','website']);
  assert.doesNotMatch(req.body,/private|secret|#home|\.webp|에르핀/);
}
for(const options of [{navigator:{doNotTrack:'1'}},{navigator:{globalPrivacyControl:true}},
  {location:new URL('http://localhost/'+root)},{location:new URL('https://'+host+'/other/')}]){
  const off=runPage(true,options);
  assert.equal(off.events.length,0);
}
const blocked=runPage(true,{fetch(){throw new Error('blocked')}});
assert.equal(blocked.run('selected=new Set(pool.slice(0,28).map(p=>p.id));update();chosenTeam.ids.length'),6);
for(const file of ['index.html','party/index.html'])assert.equal((read(file).match(/src="(?:\.\.?\/)analytics\.js\?v=\d+"/g)||[]).length,1);
console.log('공략집·6인팟 방문, 공략 클릭, 추천 중복 방지, 전송 범위와 차단 시 동작 검사 통과');

'use strict';
// Exercise the notebook without opening external links or changing a reader's storage.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
const db=new Map();
const elements=new Map();
const store={
  getItem:k=>db.get(k)??null,
  setItem:(k,v)=>db.set(k,v),
  removeItem:k=>db.delete(k)
};
const element=()=>({
  handlers:{},value:'',style:{setProperty(){},removeProperty(){}},
  classList:{add(){},remove(){}},focus(){},setAttribute(){},removeAttribute(){},
  querySelector:()=>null,querySelectorAll:()=>[],addEventListener(k,f){const old=this.handlers[k];this.handlers[k]=old?(e=>{old(e);f(e)}):f}
});
function setup(storage,tabStorage=store,reduce=true,now){
  elements.clear();
  const document={...element(),documentElement:{dataset:{}},querySelector(k){
    if(!elements.has(k))elements.set(k,element());
    return elements.get(k);
  }};
  const window=element();
  window.matchMedia=q=>({matches:reduce&&q.includes('prefers-reduced-motion'),addEventListener(){}});
  document.querySelector('#tabs').querySelectorAll=()=>Array.from({length:4},element);
  const env={document,window,URL,location:{hash:'#home'},localStorage:storage,sessionStorage:tabStorage,
    matchMedia:()=>({matches:reduce}),setTimeout:()=>0,clearTimeout(){}};
  if(now)env.Date=class extends Date{static now(){return Date.parse(now)}};
  vm.createContext(env);
  vm.runInContext(read('catalog.js')+'\n'+read('apostles.js')+'\n'+read('app.js'),env);
  return code=>vm.runInContext(code,env);
}
const run=setup(store),list=()=>Array.from(run('recent'));
const click=(id,type='click',button=0)=>elements.get('#content').handlers[type]({
  type,button,target:{closest:s=>s==='a[data-guide]'&&id?{dataset:{guide:id}}:null}
});
const dispatch=selector=>{
  const control={setAttribute(){},remove(){}};
  run('document').handlers.click({target:{closest:s=>s===selector?control:null}});
};
assert.match(run('home()'),/추천 공략/);
const seed=JSON.parse(read('index.html').match(/id="lounge-seed">([\s\S]+?)<\/script>/)[1]);
run('lounge='+JSON.stringify(seed));
assert.ok(run('validLounge(lounge)'));
assert.match(run('home()'),/금주 패치|최근 패치/);
assert.match(run('home()'),/개발자 노트/);
assert.deepEqual([...run('home()').matchAll(/data-lounge="(\w+)"[^>]*>([^<]+)/g)].map(m=>m.slice(1)),
  [['updates','업데이트'],['note','개발자 노트'],['patch','패치노트']]);
assert.ok(run('validLounge({...lounge,updates:undefined})'));
assert.equal(run('validLounge({...lounge,updates:[{...lounge.patch,kind:"<img>"}]})'),false);
assert.equal(run('validLounge({...lounge,updates:[{...lounge.patch,kind:"공지",id:"../escape"}]})'),false);
assert.doesNotMatch(run('updateRows([{...lounge.note,kind:"기타",title:"<img> & <script>"}],"2026-12-29")'),/<img>|<script>/);
assert.match(run('updatesCard([],"2026-12-29")'),/board\/3\?order=new/);
assert.equal((run('home()').match(/class="update-row"/g)||[]).length,3);
const coupon=seed.updates.find(r=>r.kind==='쿠폰');
assert.ok(run('results("쿠폰")').includes('board/detail/'+coupon.id+'"'));
assert.equal(new Set(seed.updates.map(r=>r.id)).size,seed.updates.length);
assert.ok(seed.updates.every((r,i,rows)=>!i||rows[i-1].date>=r.date));
for (const entry of [seed.patch,seed.note]){
  assert.ok(run('home()').includes('board/detail/'+entry.id+'"'));
  assert.ok(entry.points.length<=3);
}
assert.match(run('loungeMarkup(lounge,"2026-12-23")'),/예정<\/span>/);
assert.match(run('loungeMarkup(lounge,"2026-12-31")'),/최근 패치/);
assert.equal(run('validLounge({...lounge,note:null})'),false);
assert.equal(run('validLounge({...lounge,patch:{...lounge.patch,id:"../other"}})'),false);
assert.doesNotMatch(run('loungeMarkup({...lounge,note:{...lounge.note,points:["<img> → <script>"]}})'),/<img>|<script>/);
assert.doesNotMatch(run('all("")'),/lounge-board/);
assert.doesNotMatch(run('home()'),/최근 본 공략/);
const front=run('home()');
assert.doesNotMatch(front,/대상별 목차|data-subject|class="entry"/);
assert.match(front,/class="starter" href="#begin"[\s\S]*?art\/guides\/beginner\.webp/);
assert.ok(front.indexOf('class="starter"')<front.indexOf('quick-links'));
assert.equal((front.match(/class="entry-copy"/g)||[]).length,3);
assert.ok(front.indexOf('class="starter"')<front.indexOf('pin-shelf'));
assert.ok(front.indexOf('pin-shelf')<front.indexOf('home-stats'));
// Desktop follows the two columns. On mobile, pickups precede the guide and shortcuts.
run(`window.guideAgenda={home:()=>'<section class="ag-home"></section>',lunch:()=>'<details class="lunch-note"></details>'}`);
const desktopOrder=/guide-column[\s\S]*?class="starter"[\s\S]*?quick-links[\s\S]*?pin-shelf[\s\S]*?home-news[\s\S]*?home-feed[\s\S]*?ag-home[\s\S]*?lunch-note[\s\S]*?home-stats[\s\S]*?recent-slot/;
const mobileOrder=/ag-home[\s\S]*?class="starter"[\s\S]*?quick-links[\s\S]*?pin-shelf[\s\S]*?lunch-note[\s\S]*?home-feed[\s\S]*?recent-slot/;
assert.match(run('home()'),desktopOrder);
const mobileHome=run('mobile.matches=true;home()');
assert.match(mobileHome,mobileOrder);
for(const html of [front,mobileHome]){
  assert.doesNotMatch(html,/오늘 숙제|최근 7일|desk-tools|data-desk|desk-panel/);
}
assert.doesNotMatch(mobileHome,/guide-column|entry-copy|starter-arrow/);
assert.match(mobileHome,/뉴비 필독[\s\S]*?pencil-arrow/);
assert.equal((mobileHome.match(/class="pin /g)||[]).length,3);
for(const name of ['pin-shelf','lunch-note','home-feed'])assert.equal(mobileHome.split('class="'+name+'"').length,2);
run('mobile.matches=false;delete window.guideAgenda');
assert.equal((front.match(/href="#begin"/g)||[]).length,1);
assert.doesNotMatch(front,/feed-switch|aria-controls="home-(news|stats)"/);
assert.match(front,/id="home-news"[\s\S]*?lounge-board[\s\S]*?id="home-stats"/);
const covers=run('all("")');
assert.doesNotMatch(covers,/data-guide=|class="result"|class="jump"/);
assert.equal((covers.match(/data-cover=/g)||[]).length,7);
assert.equal((covers.match(/<img /g)||[]).length,7);
for(const id of ['newbie','advanced','contents','common','archive','pve'])assert.ok(covers.includes('href="#all/'+id+'"'));
assert.match(covers,/심화 공략/);
assert.equal((run('beginner()').match(/class="number"/g)||[]).length,14);
assert.match(run('results("평농")'),/data-guide="farm"/);
const artIds=html=>Array.from(html.matchAll(/src="\.\/art\/guides\/([a-z0-9-]+)\.webp(?:\?v=\d+)?"/g),m=>m[1]);
const artGuides=Array.from(run('directoryEntries.filter(g=>g.imageX!=null).map(g=>g.id)'));
assert.deepEqual(artIds(covers),['pick']);
assert.deepEqual(artIds(run('pinShelf()')),Array.from(run('catalog.suggestions')));
assert.deepEqual(artIds(run('results("평농")')),['farm']);
assert.deepEqual(artIds(front.replace(/<details class="arrival-note">[\s\S]*?<\/details>/g,'')),['beginner',...run('catalog.suggestions')]);
assert.match(run('beginner()'),/tasks\.webp[^>]*><span class="number">09<\/span>/);
assert.equal(run('illustration({id:"no-image"})'),'');
// A freshly registered guide needs neither an external image URL nor reader-data.
const fixedArtIds=html=>artIds(html.replace(/<img [^>]*\bdata-preview\b[^>]*>/g,''));
{
  const preview=run('guidePreview');
  const added=Array.from(run('[...byId.values()].filter(g=>g.added)'));
  const panel=run('additionsPanel')(added);
  for(const g of run('byId.values()')){
    const html=preview(g);
    const images=[...html.matchAll(/<img [^>]*src="([^"]+)"[^>]*>/g)];
    assert.ok(images.length>=1&&images.length<=2,g.id);
    for(const [img,src] of images){
      assert.match(src,/^\.\/(art|party\/portraits)\/[a-z0-9/-]+\.(?:webp|png)(?:\?v=\d+)?$/);
      assert.ok(fs.existsSync(path.resolve(__dirname,'..',src.split('?')[0])),g.id+' '+src);
      assert.match(img,/loading="lazy" decoding="async"/);
    }
    if(g.imageX!=null)assert.equal(html,run('illustration')(g));
    if(!g.added)continue;
    const link=panel.split('data-guide="'+g.id+'"')[1]?.split('</a>')[0];
    assert.ok(link?.includes(html),g.id+' on Home');
    if(!g.inline){
      const row=run('item')(g,0,'index',false);
      for(const [,src] of images)assert.ok(row.includes('src="'+src+'"'),g.id+' in list');
    }
  }
  for(const {slug} of run('heroList'))
    assert.ok(fs.existsSync(path.resolve(__dirname,'../party/portraits',slug+'.webp')),slug);
  const sample=title=>preview({id:'sample-post',title,topics:['battle']});
  assert.match(sample('슈팡과 크레페(맛들림)의 대전'),/shoupan\.webp.*crepe-tasteful\.webp/);
  assert.match(sample('우억이만 믿고 가는 덱'),/ui-memory\.webp/);
  assert.match(sample('왕르핀·왕르핀·슈팡·크레페'),/erpin-royale\.webp.*shoupan\.webp/);
  assert.doesNotMatch(sample('왕르핀을 뺀 편성'),/portraits/);
  assert.doesNotMatch(sample('캐시 상점'),/portraits/);
  assert.match(preview({id:'sample-post',title:'슈팡',imageX:65}),/guides\/sample-post\.webp.*--focus:65%/);
  assert.match(preview({id:'clone-4036194'}),/guides\/clone\.webp/);
  assert.match(preview({id:'pve-3521788'}),/bosses\/uros\.webp/);
  assert.match(preview({id:'pve-3542620'}),/bosses\/meow\.webp/);
  assert.match(preview({id:'arena-4023142'}),/guides\/arena\.webp/);
}
const linked=html=>Array.from(html.matchAll(/data-guide="([a-z0-9-]+)"/g),m=>m[1]);
const cardIds=html=>Array.from(html.matchAll(/class="save" type="button" data-id="([a-z0-9-]+)"/g),m=>m[1]);
// The label must lead to a filter that includes its own post, without
// becoming an article link or changing which articles a search returns.
const chips=html=>Array.from(html.matchAll(/<a class="list-chip" data-tone="([^"]+)" href="([^"]+)"[^>]*><span>([^<]+)<\/span><\/a>/g),m=>m.slice(1));
for(const audience of ['newbie','advanced','common']){
  const page=run(`all("","${audience}")`);
  const rows=page.split(/<div class="result[^"]*" data-labelled>/).slice(1);
  assert.ok(rows.length);
  for(const row of rows){
    const [[key,path,label]]=chips(row);
    assert.ok(label&&label.length<=4);
    assert.equal(path,'#topic/'+key+'/'+audience);
    assert.ok(cardIds(run(`all("${key}","${audience}")`)).includes(cardIds(row)[0]));
  }
}
assert.ok(chips(run('all("","archive")')).some(([,path])=>path==='#all/archive/letters'));
const activityLinks=chips(run('all("","contents")')).map(([,path])=>path);
assert.deepEqual(activityLinks.sort(),Array.from(run('contentMenus.map(m=>contentPath(m.id))')).sort());
assert.ok(chips(run('results("보드")')).some(([,path])=>path==='#all/newbie'));
assert.deepEqual(chips(run('beginner()')),[]);
assert.deepEqual(chips(run('mobileStudy()')),[]);
// The party builder runs on its own page, outside the article viewer.
for(const html of [front,mobileHome,run('beginner()'),run('mobileStudy()'),run('all("battle","newbie")'),run('results("침략 파티")'),run('results("덱추천")'),run('results("트릭컬 초반 침략 덱추천")'),run('results("6인팟")')]){
  assert.equal(linked(html).filter(id=>id==='invasion-party').length,1);
  assert.ok(html.includes('data-guide="invasion-party" href="./party/" data-original'));
}
for(const html of [front,mobileHome]){
  const party=html.indexOf('class="party-shortcut"');
  assert.ok(html.includes('src="./art/invasion-party.webp"'));
  assert.ok(html.includes('첫 침략 <em>6인팟</em> 짜기'));
  assert.ok(html.indexOf('class="starter"')<party&&party<html.indexOf('class="quick-links"'));
}
assert.ok(!linked(run('all("external")')).includes('invasion-party'));
const partyUrl=run("byId.get('invasion-party').url");
const partyPage=read('party/index.html');
const partyTitle=run("byId.get('invasion-party').title");
assert.equal(partyTitle,'트릭컬 초반 침략 덱추천');
assert.ok(partyPage.includes('<h1>'+partyTitle+'</h1>'));
const searchTitle=partyPage.match(/<title>([^<]+)<\/title>/)[1];
assert.ok(searchTitle.startsWith(partyTitle));
assert.ok(partyPage.includes('<meta property="og:title" content="'+searchTitle+'">'));
assert.ok(partyPage.includes('<link rel="canonical" href="'+partyUrl+'">'));
assert.ok(read('sitemap.xml').includes('<loc>'+partyUrl+'</loc>'));
for(const view of ['beginner()','all("start","newbie")','all("hero")','all("tools")','results("사도 추천")','results("스킬표")','results("손리세 추천표")']){
  const html=run(view);
  assert.deepEqual(cardIds(html).filter(id=>['pick','recommend'].includes(id)),['pick']);
  assert.deepEqual(linked(html).filter(id=>['pick','recommend'].includes(id)),['recommend','pick']);
  assert.equal((html.match(/class="result paired-guide"/g)||[]).length,
    ['beginner()','all("start","newbie")','all("tools")'].includes(view)?2:1);
}
for(const view of ['beginner()','mobileStudy()','all("start","newbie")','all("tools")','results("리세 매크로")','results("리세 도우미")','results("패트리샤")']){
  const html=run(view);
  assert.deepEqual(cardIds(html).filter(id=>id.startsWith('macro')),['macro']);
  assert.deepEqual(linked(html).filter(id=>id.startsWith('macro')),['macro','macro-helper']);
  assert.match(html,/data-guide="macro-helper" href="https:\/\/m\.dcinside\.com\/board\/rollthechess\/3687730"/);
  assert.match(html,/data-guide="macro" href="[^"]*no=2569557"/);
}
assert.match(front,/data-guide="macro" data-pair/);
assert.equal(run('guideId("macro-helper")'),'macro');
assert.match(run('beginner()'),/pick\.webp[^>]*><span class="number">03<\/span>/);
db.set(run('key'),'["pick","tasks","recommend"]');
db.set(run('historyKey'),'["recommend","pick","tasks"]');
run('readSaved();readHistory()');
assert.deepEqual(cardIds(run('bookmarkPage()')),['pick','tasks']);
assert.deepEqual(list(),['recommend','tasks']);
click('pick');assert.deepEqual(list(),['pick','tasks']);
click('recommend');assert.deepEqual(list(),['recommend','tasks']);
db.clear();run('readSaved();readHistory()');
const shortcuts=run('quickLinks()');
assert.deepEqual(linked(shortcuts),Array.from(run('catalog.shortcuts.map(([id])=>id)')));
for(const [,id,body] of shortcuts.matchAll(/<a data-guide="([a-z-]+)"([^>]*>[\s\S]*?)<\/a>/g)){
  const label=run('catalog.shortcuts.find(([id])=>id==="'+id+'")[1]');
  assert.match(body,/target="_blank" rel="noopener noreferrer"/);
  assert.ok(body.includes('aria-label="'+label+'"')&&body.includes('>'+label+'<'));
  const images=Array.from(body.matchAll(/<img src="\.\/art\/shortcuts\/([\w.-]+)" alt="">/g),m=>m[1]);
  const image=id==='food-web'?'food.webp':id+(id==='story-map'?'.png':'.webp');
  assert.deepEqual(images,[image,...(id==='recommend'?['star.webp','star.webp']:[])]);
  for(const image of images)assert.ok(fs.statSync(path.resolve(__dirname,'../art/shortcuts',image)).size>0);
}
assert.deepEqual(linked(shortcuts),['food-web','recommend','helper','story-map']);
for(const k of linked(shortcuts))assert.ok(linked(run('home()')).includes(k));
assert.ok(shortcuts.includes('href="https://m.dcinside.com/board/rollthechess/3202523"'));
assert.ok(linked(run('results("트릭컬 도우미")')).includes('helper'));
assert.match(shortcuts,/href="https:\/\/lsbim\.github\.io\/foods\/"/);
assert.deepEqual(linked(run('results("음식 취향")')),['common-4061977','food-web']);
assert.ok(linked(run('results("사도 선호 음식표")')).includes('food-web'));
for(const search of ['PC클라','pc 클라이언트','피씨클라']){
  assert.deepEqual(linked(run('results("'+search+'")')).sort(),['pc-arca','pc-freeze','pc-shortcut']);
}
assert.deepEqual(linked(run('all("pc","common")')).sort(),['pc-freeze','pc-shortcut']);
assert.deepEqual(linked(run('directoryPage("external","posts")')),['pc-arca']);
for(const search of ['구플 런처','구플런쳐','PC 바로가기','트릭컬 바로 실행']){
  assert.ok(linked(run('results("'+search+'")')).includes('pc-shortcut'));
}
assert.equal(run('byId.get("pc-shortcut").url'),'https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=3966462');
for(const g of run('catalog.held')){
  assert.ok(!linked(run('results('+JSON.stringify(g.title)+')')).includes(g.id));
  assert.ok(!linked(run('beginner()')).includes(g.id));
  assert.equal(run('byId.has("'+g.id+'")'),false);
}
assert.ok(linked(run('results("패키지 계산기")')).includes('package'));
assert.deepEqual(linked(run('results("에르핀 편지")')),Array.from(run('catalog.letters.filter(g=>g.title.startsWith("에르핀")).map(g=>g.id)')));
{
  const hits=linked(run('results("에르핀*")'));
  assert.deepEqual(hits.filter(id=>!run('byId.get("'+id+'").theaterYear')),
    ['letter-012','advanced-4069441','advanced-4069127','arena-4035278','arena-4034626','arena-4022011']);
  assert.ok(hits.includes('theater-3538570'));
}
assert.ok(linked(run('results("성장 40지")')).includes('level-2974883'));
assert.ok(linked(run('results("왕사탕 빙고")')).includes('lunch'));
assert.ok(linked(run('results("구글 플레이 엔비디아")')).includes('pc-freeze'));
assert.ok(!linked(run('results("프티")')).includes('artifact'));
for(const [term,dest] of [['프티','#all/pve/frontier'],['뉴비 가이드','#begin'],['리세','#begin'],['테극','#all/archive/theater']]){
  const html=run('results('+JSON.stringify(term)+')');
  assert.equal(html.match(/class="feature-row search-destination" href="([^"]+)"/)?.[1],dest);
  assert.ok(!html.includes('data-guide=')||html.indexOf('search-destination')<html.indexOf('data-guide='));
}
assert.doesNotMatch(run('results("프티 우로스")'),/search-destination/);
for(const s of ['덱추천','덱 추천','침략 덱추천','트릭컬 초반 침략 덱추천']){
  assert.equal(linked(run('results('+JSON.stringify(s)+')'))[0],'invasion-party');
}
assert.equal(linked(run('results("장비")'))[0],'rank');
assert.match(run('results("일정")'),/공식 소식 · 일정/);
{
  const hits=q=>linked(run('results('+JSON.stringify(q)+')'));
  const teams=hits('아르엘 덱');
  assert.equal(new Set(teams).size,teams.length);
  for(const q of ['아르엘덱','아르엘조합','아르엘 편성','아 르엘  조 합','아르엘 덱 추천','덱 아르엘']){
    assert.deepEqual(hits(q),teams,q);
  }
  const core=['arena-4065354','arena-4065156','arena-4062752','arena-4062101','advanced-4063229','pve-4061919'];
  assert.deepEqual(teams.filter(id=>core.includes(id)),core);
  for(const [a,b] of [['왕르핀덱','에르핀(왕도) 조합'],['리뉴아 편성','리뉴아덱'],['아르엘보드','아르엘 보드'],
    ['프티우로스마2','프티 우로스 마그맛 2'],['아르엘리뉴아덱','아르엘 리뉴아 편성'],
    ['뉴비전투','뉴비 전투'],['모험회플라스틱','모험회 플라스틱'],['덱','편성'],['조합','덱']]){
    assert.ok(hits(a).length,a);
    assert.deepEqual(hits(a),hits(b),a);
  }
  const phone=run('collections.get("pve").rows.filter(g=>bossMatch(g,"프티우로스마2")).map(g=>g.id)');
  assert.deepEqual(Array.from(phone).sort(),hits('프티 우로스 마그맛 2').sort());
  assert.ok(hits('왕르핀덱').includes('arena-4032247'));
  assert.ok(hits('리뉴아덱').includes('arena-4065156'));
  const names=hits('아르엘');
  for(const id of ['advanced-4061197','advanced-4061190','arena-4065354']){
    assert.ok(names.includes(id)&&names.indexOf(id)<names.indexOf('minigame-4066319'));
  }
  assert.equal(hits('아르엘스킬')[0],'advanced-4061197');
  assert.equal(hits('아르엘 보드')[0],'advanced-4061190');
  assert.match(run('results("인기조합")'),/data-home-record="team"/);
  assert.deepEqual(hits('아르엘 존재하지않는조건'),[]);
}
const battle=run('all("battle","advanced")');
assert.doesNotMatch(battle,/data-guide="pve"|data-collection="pve"/);
assert.match(battle,/data-cover="pve" href="#all\/pve"/);
const tabs=read('index.html').split('id="tabs"')[1].split('</nav>')[0];
assert.deepEqual(Array.from(tabs.matchAll(/<a href="#([a-z]+)"/g),m=>m[1]),['home','all','saved','official']);
assert.ok(run('all("","pve")').includes('data-cover="pve" href="#all"'));
assert.ok(run('results("보스 PvE")').includes('data-guide="pve" href="#all/pve"'));
assert.deepEqual(linked(run('results("보스 PvE")')),['pve']);
assert.deepEqual(linked(run('results("크브 저항컷 미달")')),['pve-4006020']);
assert.deepEqual(linked(run('results("흑뉴아 마그맛")')),['pve-4053177','pve-3955454','pve-4041280','pve-4066674','pve-4046410','pve-4043407','pve-3387691','pve-3385670']);
assert.ok(linked(run('results("크르브르스 30지")')).includes('pve-4004710'));
assert.equal(run('byId.get("pick").url'),'https://mediate1082.github.io/trickcal-guide/');
assert.ok(linked(run('results("치명 배분")')).includes('board-crit'));
const boardIds=ids=>ids.filter(id=>id==='board'||id.startsWith('board-'));
for(const view of ['beginner()','mobileStudy()']){
  const html=run(view);
  assert.equal((html.match(/class="number"/g)||[]).length,14);
  assert.equal((html.match(/class="lesson-refs"/g)||[]).length,1);
  for(const id of ['rank','currency','daily-shop','tips','spell']){
    assert.equal(linked(html).filter(key=>key===id).length,1);
    assert.ok(html.includes('data-guide="'+id+'" href="https://'+(id==='currency'?'m':'gall')+'.dcinside.com/'));
  }
  assert.deepEqual(linked(html).filter(id=>run('sourceKind(byId.get("'+id+'"))')),['recommend','pick','food-web']);
  assert.doesNotMatch(html,/업데이트|공식 공지|GG게임|구글 시트/);
  assert.deepEqual(boardIds(linked(html)),['board-route','board-crit','board']);
  assert.deepEqual(boardIds(cardIds(html)),['board-route','board-crit','board']);
  for(const [key,{lead,refs=[]}] of Object.entries(run('catalog.studyUpdates'))){
    for(const collect of [linked,cardIds]){
      const ids=collect(html);
      assert.ok(ids.indexOf(lead)>=0&&ids.indexOf(lead)<ids.indexOf(key),key);
      for(const id of refs)assert.ok(ids.includes(id),id);
    }
  }
}
const retired=Array.from(run('catalog.retired'));
assert.deepEqual(linked(run('all("external")')).sort(),['food-web','package','pc-arca','story-map']);
assert.deepEqual(linked(run('all("external","newbie")')),['recommend','pick']);
for(const id of retired)assert.equal(run('byId.has("'+id+'")'),false);
for(const q of ['GG게임','초반 육성 실수 줄이기','카드 구매 프리셋 적용법','장비 랭크업 전 확인할 것','재화별 사용처','일일 상점 구매 순서','프론티어 스펠 프리셋','구글 시트']){
  assert.deepEqual(linked(run('results('+JSON.stringify(q)+')')),[]);
}
db.set(run('key'),JSON.stringify(['tasks',...retired]));
db.set(run('historyKey'),JSON.stringify(['tasks',...retired]));
run('readSaved();readHistory()');
assert.deepEqual(cardIds(run('bookmarkPage()')),['tasks']);
assert.deepEqual(list(),['tasks']);
assert.deepEqual(Array.from(run('heldSaved')),retired);
db.clear();run('readSaved();readHistory()');
for(const [query,first] of [['랭크작','rank'],['뉴비용 프론티어 스펠 가이드','spell'],['트릭컬 재화 공략','currency'],['보드','board-route']]){
  assert.equal(linked(run('results('+JSON.stringify(query)+')'))[0],first);
}
{
  const html=run('all("growth")');
  assert.match(html,/<details class="guide-notes" open>[\s\S]*?보충 공략 <b>2편/);
  assert.deepEqual(boardIds(linked(html)),['board','board-crit','board-route']);
  assert.deepEqual(boardIds(cardIds(html)),['board','board-crit','board-route']);
}
const singleNote=run('all("","newbie")');
assert.match(singleNote,/class="guide-notes single"/);
assert.deepEqual(boardIds(linked(singleNote)),['board','board-route']);
for(const view of ['all("","advanced")','results("치명 배분")']){
  const html=run(view);
  assert.match(html,/class="note-parent">보드 색칠 가이드/);
  assert.deepEqual(boardIds(linked(html)),['board-crit']);
}
assert.doesNotMatch(run('all("story","common")'),/data-collection="treasure"/);
assert.match(run('all("growth","newbie")'),/data-collection="level"/);
assert.doesNotMatch(run('all("hero","advanced")'),/data-guide="treasure"/);
const crepeRecords=['crepe-theme-4055467','letter-140','adventure-4054929'];
assert.deepEqual(linked(run('results("크레페(맛들림)")')).filter(id=>crepeRecords.includes(id)),crepeRecords);
const archive=run('all("","archive")');
const archiveIds=cardIds(archive);
const primaryRecords=archiveIds.filter(id=>run(`byId.get("${id}").audience==="archive"`));
assert.match(archive,/data-film="archive"/);
assert.match(archive,/data-cover="archive" href="#all"/);
assert.match(archive,/data-topic="" aria-current="page"/);
assert.match(archive,/class="film-play scene-replay" aria-label="기록소 진입 연출 다시 보기"/);
assert.ok(fs.statSync(path.resolve(__dirname,'../art/scenes/archive.mp4')).size>0);
assert.ok(covers.includes('./art/archive.webp'));
assert.match(archive,/data-arrival="archive"/);
assert.deepEqual([...archiveIds].sort(),Array.from(run('directoryEntries.filter(g=>g.archiveGroup).map(g=>g.id)')).sort());
for(const id of ['crepe-theme-4055467','common-4040051','common-4059261','common-4059180','common-4023249','adventure-4054929']){
  assert.ok(archiveIds.includes(id)&&linked(run('results("기록소")')).includes(id),id);
}
for(const topic of ['','story']){
  const html=run(`all("${topic}","common")`);
  assert.doesNotMatch(html,/archive-link|data-topic="archive"/);
  assert.match(html,/data-cover="archive" href="#all\/archive"/);
  assert.ok(cardIds(html).includes('story')&&!cardIds(html).includes('story-map')&&!cardIds(html).some(id=>archiveIds.includes(id)));
}
assert.match(archive,/data-collection="treasure"/);
assert.match(run('all("","archive","letters")'),/data-collection="treasure"/);
assert.ok(linked(run('results("기록소 크레페 편지")')).includes('letter-140'));
for(const id of ['treasure','letter-designs','dec-close-2026']){
  assert.ok(archiveIds.includes(id));
  assert.ok(!linked(run('all("","common")')).includes(id));
}
assert.ok(linked(run('results("크레페 편지")')).includes('letter-140'));
assert.ok(linked(run('results("크레페 모험회")')).includes('adventure-4054929'));
const letters=run('catalog.letters');
const panel={dataset:{collection:'treasure'},input:{value:''},list:{},out:{},querySelector(k){return k==='input'?this.input:k==='output'?this.out:this.list}};
const panelUI=run('filterReading');
const pvePage=run('pvePage'),pveResults=run('pveResults');
// Pattern notes have their own navigation. They must never count as another post.
{
  const notes=run('catalog.frontierPatterns');
  const groups=run('catalog.pveMenus.frontier.filter(g=>g.art)');
  for(const section of ['', 'common']){
    const html=pvePage('frontier',section);
    assert.match(html,/data-banner="all"/);
    assert.deepEqual([...html.matchAll(/data-pattern="(\w+)"/g)].map(m=>m[1]),Object.keys(notes));
    assert.deepEqual(linked(html),linked(pveResults('frontier',section)));
  }
  for(const [key,note] of Object.entries(notes)){
    const group=groups.find(g=>g.id===key);
    assert.ok(group&&note.steps.length>=4);
    for(const {cue,skill,tip,pics=[],actions=[],warn,authority,immunity} of note.steps){
      assert.ok([cue,skill,tip].every(t=>t.trim()));
      assert.ok(pics.length||actions.length,skill);
      for(const [slug,alt,w,h] of pics){
        assert.ok(alt.trim()&&w>=500&&h>=300);
        const frame=fs.readFileSync(path.resolve(__dirname,'../art/frontier',slug+'.webp'));
        assert.equal(frame.toString('ascii',8,12),'WEBP');
        assert.ok(!frame.subarray(0,70).includes('ANIM'));
      }
      for(const [slug,trigger,advice] of actions){
        assert.ok(trigger&&advice&&run('heroList').some(h=>h.slug===slug),slug);
        assert.ok(fs.existsSync(path.resolve(__dirname,'../party/portraits',slug+'.webp')));
      }
      if(immunity){
        assert.ok(immunity.blocked&&immunity.effective&&actions.length&&immunity.examples.length);
        for(const [slug,...skills] of immunity.examples){
          assert.ok(skills.length&&skills.every(s=>s.trim())&&run('heroList').some(h=>h.slug===slug),slug);
          assert.ok(fs.existsSync(path.resolve(__dirname,'../party/portraits',slug+'.webp')));
        }
      }
      // A boss can return with a different set of authorities.
      assert.doesNotMatch([cue,skill,tip,actions.flat().join(' '),warn].join(' '),/명치 꽂기|날먹 보호막|단체 건강검진/);
      if(authority){
        assert.match(authority.season,/^(시즌 \d+|\d{4}년 \d+월)$/);
        assert.ok(authority.name.trim()&&authority.tips.length&&authority.tips.every(t=>t.trim()));
      }
    }
    const html=pvePage('frontier',key);
    const examples=note.steps.filter(s=>s.authority);
    assert.equal((html.match(/class="pattern-authority"/g)||[]).length,examples.length);
    if(examples.length)assert.match(html,/교주 권능은 시즌마다/);
    for(const {authority} of examples){
      assert.ok(html.includes(authority.season+' 예시')&&html.includes(authority.name+' 제공 시'));
    }
    assert.equal((html.match(/class="pattern-photo"/g)||[]).length,note.steps.flatMap(s=>s.pics||[]).length);
    assert.equal((html.match(/class="pattern-counter"/g)||[]).length,note.steps.flatMap(s=>s.actions||[]).length);
    assert.equal((html.match(/class="pattern-cross"/g)||[]).length,note.steps.reduce((n,s)=>n+(s.immunity?.examples.length||0),0));
    assert.match(html,/loading="lazy" decoding="async"/);
    assert.ok(html.includes('data-banner="'+key+'"')&&html.includes('data-notes="'+key+'"'));
    assert.doesNotMatch(html,/data-pattern="/);
    assert.deepEqual(linked(html),linked(pveResults('frontier',key)));
    for(const [,id] of note.refs)assert.ok(group.ids.includes(id)&&run('byId.has("'+id+'")'));
    assert.equal((html.match(/class="pattern-notes"/g)||[]).length,1);
  }
  assert.match(pvePage('frontier','r41'),/recommend\.html#content\/frontier_r41"/);
  assert.match(pvePage('frontier','nipel'),/recommend\.html#content\/frontier"/);
  const immuneStep=run('frontierStep(catalog.frontierPatterns.nipel.steps.find(s=>s.immunity),0)');
  const [blocked,effective]=immuneStep.split('class="pattern-counters"');
  assert.match(blocked,/안 통함<\/span>직접 SP 감소/);
  assert.match(blocked,/에스피 고학년.*안 통함.*비비 강화 평타 · A2 기본 공격.*안 통함.*스키아 A2 강화 매듭.*안 통함/s);
  assert.doesNotMatch(blocked,/opal\.webp/);
  assert.match(effective,/통함<\/span>침묵 · SP 회복 중단.*espi\.webp.*저학년 · 침묵.*skea\.webp.*저학년 · 매듭 재소환.*opal\.webp.*고학년 · 두 번째 가루/s);
  assert.doesNotMatch(effective,/pattern-cross/);
  assert.match(effective,/SP 회복 중단·감소.*diana-yester\.webp.*저학년 · 기본 SP 회복 감소/s);
  assert.match(notes.r41.steps[0].authority.tips.join(' '),/비비\(신성\) → 우이\(기억\)/);
  assert.match(notes.nipel.steps.find(s=>s.cue==='표식').tip,/시작 즉시.*20초.*15초.*10초/);
  assert.match(notes.nipel.steps.find(s=>s.cue==='2페 25초').tip,/침묵.*SP 스킬.*세계수의 세 번째 꽃.*가시/);
  assert.match(pvePage('frontier','meow'),/빨간 느낌표/);
  assert.match(pvePage('frontier','crayon'),/각성 무적/);
  for(const other of ['all','clash','clash2','abyss'])assert.doesNotMatch(pvePage(other),/frontier-guide/);
}
const portraits=html=>Array.from(html.matchAll(/<img src="\.\/art\/bosses\/[a-z0-9-]+\.webp(?:\?v=\d+)?"[^>]*>(?:<\/picture>)?<\/span><span>([^<]+)<\/span>/g),m=>m[1]);
assert.deepEqual(portraits(pvePage()),['흑뉴아','MEOW','크래용사용','우로스','니펠(죽음)']);
assert.deepEqual(portraits(pvePage('clash')),['크르브르스','크래용사용','릴1리']);
assert.deepEqual([...covers.matchAll(/data-cover="(\w+)"/g)].map(m=>m[1]),['newbie','advanced','contents','pve','common','archive','external']);
assert.equal((covers.match(/class="directory-pair"/g)||[]).length,3);
assert.ok(covers.includes('data-cover="external" href="#topic/external"'));
for(const view of ['all("","newbie")','all("start","newbie")','all("start")']){
  assert.ok(!linked(run(view)).includes('beginner'));
}
assert.ok(linked(run('beginner()')).includes('beginner'));
assert.ok(run('byId.has("beginner")'));
assert.match(run('all("external")'),/data-cover="external" href="#all"[^>]*aria-current="page"/);
assert.match(run('all("external")'),/data-cover="newbie" href="#all\/newbie"/);
assert.doesNotMatch(run('all("external")'),/class="jump"|scene-replay/);
assert.match(run('all("external","newbie")'),/data-cover="external" href="#topic\/external"/);
assert.match(run('all("external","newbie")'),/외부 자료 · \d+편/);
const checkOld=run('yearOld'),today=Date.parse('2026-12-28T00:00:00+09:00');
assert.ok(checkOld({date:'2025.12.28'},today));
assert.ok(!checkOld({date:'2025.12.28'},today-1));
for(const g of [{date:'2025.02.30'},{date:'2027.01.01'},{},{date:'2024.12.15',checked:'2026-12-26'}]){
  assert.ok(!checkOld(g,today));
}
assert.match(run('stamps({id:"older",date:"2022.10.12",url:"https://gall.dcinside.com/"})'),/작성 1년 경과/);
assert.doesNotMatch(run('stamps(byId.get("rank"))'),/기준 기준|mark-aged/);
assert.match(run('stamps(byId.get("rank"))'),/mark-caution/);
assert.match(run('stamps(byId.get("pay"))'),/mark-season/);
// Independently check the catalog dates and numeric post IDs, including shared posts.
const byPublication=ids=>{
  const posts=Array.from(ids,id=>run(`catalog.pveInfo["${id}"]||byId.get("${id}")`));
  const number=g=>Number(g.url.match(/(?:no=|rollthechess\/)(\d+)/)?.[1]||0);
  return posts.sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(a.date?number(b)-number(a):0)).map(g=>g.id);
};
const activities=run('all("","contents")');
// A linked supplement follows its heading at the newest date of the bundle.
// A character's newest record determines the group's position in the combined archive.
const sets=Array.from(archive.matchAll(/<details class="theater-set">([\s\S]*?)<\/details>/g),m=>linked(m[1]));
const grouped=new Set(sets.flat());
assert.equal(grouped.size,sets.flat().length);
for(const group of sets){
  assert.ok(group.length>=2);
  assert.equal(new Set(group.map(id=>run('byId.get("'+id+'").theaterYear'))).size,1);
}
const latestByGroup=sets.map(group=>byPublication(group)[0]);
const ungrouped=id=>!grouped.has(id)||latestByGroup.includes(id);
assert.deepEqual(linked(archive).filter(ungrouped),byPublication(archiveIds).filter(ungrouped).filter(id=>id!=='treasure')
  .flatMap(id=>id==='letter-designs'?['treasure',id]:[id]));
for(const id of ['event','apostle','letters','checklist']){
  const filtered=run(`all("","archive","${id}")`);
  assert.ok(filtered.includes('href="#all/archive/'+id+'" data-topic="'+id+'" aria-current="page"'));
  assert.deepEqual(cardIds(filtered),archiveIds.filter(key=>run(`byId.get("${key}").archiveGroup==="${id}"`)));
}
assert.deepEqual(cardIds(run('all("","archive","missing")')),archiveIds);
{
  const theater=run('directoryPage("archive","theater")');
  const years=Array.from(theater.matchAll(/href="#all\/archive\/theater\/(\d+)"/g),m=>m[1]);
  assert.deepEqual(years,['1','2','3','4']);
  assert.deepEqual(cardIds(theater),[]);
  assert.ok(theater.includes('class="menu-back" href="#all/archive"'));
  const ids=archiveIds.filter(id=>run('byId.get("'+id+'").archiveGroup')==='theater');
  const albums=['3697729','3787292','3793394','3910004'];
  const covers=['art/theater/erpin','art/theater/tig-uros','art/theater/silvia-vivi','art/theater/arel'];
  const sections=years.map((y,i)=>{
    const html=run('directoryPage("archive","theater","'+y+'")');
    assert.ok(html.includes('class="menu-back" href="#all/archive/theater"'));
    assert.ok(theater.includes('data-arrival="theater-year-'+y+'"'));
    assert.equal((html.match(/class="theater-album"/g)||[]).length,1);
    const group=cardIds(html);
    assert.equal(group[0],'theater-'+albums[i]);
    const bundles=Array.from(html.matchAll(/<details class="theater-set" name="theater-pair-\d+">([\s\S]*?)<\/details>/g),m=>m[1]);
    assert.equal(bundles.length,[2,2,11,0][i]);
    for(const body of bundles){
      const posts=linked(body);
      assert.ok(sets.some(ids=>ids.join()===posts.join()));
      assert.ok(body.includes('<small>'+posts.length+'편</small>'));
      assert.ok(body.includes('data-arrival="theater-set-'+y+'-'));
    }
    assert.deepEqual(linked(html),group);
    const pairs=html.split('<div class="photo-pair">').slice(1);
    const photos=group.length-1-bundles.reduce((n,body)=>n+linked(body).length-1,0);
    assert.equal(pairs.length,Math.ceil(photos/2));
    for(const [n,pair] of pairs.entries()){
      assert.equal((pair.match(/class="photo-frame"/g)||[]).length,Math.min(2,photos-2*n));
      assert.equal((pair.match(/class="photo-caption"/g)||[]).length,Math.min(2,photos-2*n));
    }
    const portraits=Array.from(html.matchAll(/src="\.\/party\/portraits\/([a-z0-9-]+)\.webp"/g),m=>m[1]);
    for(const slug of portraits)assert.ok(fs.existsSync(path.resolve(__dirname,'../party/portraits',slug+'.webp')));
    for(const slug of [['butter','tig','naia'],['diana-yester','uros'],['daya-pureshine','ui-memory','vivi-divine'],['crepe-tasteful']][i])
      assert.ok(portraits.includes(slug),slug);
    assert.deepEqual(group.slice().sort(),ids.filter(id=>run('byId.get("'+id+'").theaterYear')===Number(y)).sort());
    const program=run('theaterPrograms['+y+']');
    const card=theater.split('href="#all/archive/theater/'+y+'"')[1].split('</a>')[0];
    assert.ok(card.includes('src="./'+covers[i]+'.webp"'));
    assert.ok(card.includes('<span class="menu-text"><small>'+group.length+'편</small>'));
    assert.ok(fs.existsSync(path.resolve(__dirname,'..',covers[i]+'.webp')));
    const numbers=group.map(id=>run('galleryNumber(byId.get("'+id+'"))'));
    const scenes=[...html.matchAll(/<img [^>]*src="\.\/(art\/theater\/[^"]+)"/g)].map(m=>m[1]);
    assert.equal(scenes[0],covers[i]+'.webp');
    assert.equal(new Set(scenes).size,group.filter(id=>run('theaterArt(byId.get("'+id+'"))')).length);
    assert.deepEqual(numbers.slice(1,1+program.order.length),Array.from(program.order));
    if(program.extra)assert.equal(numbers.at(-1),program.extra);
    return group;
  });
  assert.deepEqual(sections.flat().sort(),ids.slice().sort());
  assert.deepEqual(sections[0].slice(1,6).map(id=>id.split('-').at(-1)),['1547615','399162','1665168','1687685','3389345']);
  assert.deepEqual(sections[1].slice(1,4).map(id=>id.split('-').at(-1)),['1953867','2012639','2018572']);
  const start=sections[2].indexOf('theater-3538570');
  assert.deepEqual(sections[2].slice(start,start+3),['theater-3538570','theater-3138055','theater-3159287']);
  assert.deepEqual(sections[3].slice(1,6).map(id=>id.split('-').at(-1)),['3907975','3939716','3971460','4014401','4055467']);
  assert.ok(sets.some(ids=>ids.join()==='theater-2882233,theater-2882242,theater-3389051'));
  assert.ok(sets.some(ids=>ids.join()==='theater-3538570,theater-3138055,theater-3159287'));
  const example=(theaterYear,title)=>({theaterYear,title,url:'https://example.com/'});
  const split=run('theaterSeries')([
    example(1,'티그 · CG'),example(2,'티그 · 대사'),example(1,'티그(영웅) · 스테이지'),
    example(1,'티그 · 스테이지'),example(2,'티그 테마극장 기록')
  ]);
  assert.deepEqual(Array.from(split,g=>[g.year,g.name,g.rows.length]),[[1,'티그',2],[2,'티그',2]]);
  for(const group of split)assert.ok(group.rows.every(g=>g.theaterYear===group.year));
  const stills=run('theaterStills');
  const files=Object.values(stills).map(name=>name+'.webp').sort();
  assert.deepEqual(files,fs.readdirSync(path.resolve(__dirname,'../art/theater/stills')).filter(s=>s.endsWith('.webp')).sort());
  const preview=run('guidePreview');
  for(const id of ids){
    const g=run('byId.get("'+id+'")'),no=run('galleryNumber')(g);
    if(stills[no])assert.ok(preview(g).includes('src="./art/theater/stills/'+stills[no]+'.webp"'),id);
  }
  assert.match(preview({id:'future-theater',archiveGroup:'theater',theaterYear:5,title:'슈팡',topics:['story'],url:'https://m.dcinside.com/board/rollthechess/9999999'}),/portraits\/shoupan\.webp/);
  assert.equal(run('directoryPage("archive","theater","unknown")'),theater);
  assert.doesNotMatch(run('directoryPage("archive","event")'),/theater-menu|theater-album/);
  assert.ok(linked(run('results("니콜 영화 만들기")')).includes('theater-3572032'));
}
assert.match(activities,/data-film="contents"/);
assert.doesNotMatch(activities,/scene-replay/);
assert.deepEqual(linked(activities),['clone-4067949','clone-4036194','minigame-4066357','minigame-4066319','minigame-4059762','arena-4065354','arena-4065351','arena-4065156','arena-4064516','arena-4063456','arena-4063281','arena-4062752','arena-4062101','arena-4041279','arena-4037225','arena-4035278','arena-4034919','arena-4034626','arena-4032247','arena-4024867','arena-4023142','arena-4022418','arena-4022021','arena-4022011','arena-4020932','arena-4020676','arena-4020595','adventure-4058483','adventure-4057067','adventure-4056254','adventure-4056124','adventure-materials','adventure-4020468','adventure','lab-gold','headquarters','garden','upgrade','playground-4024423','playground-4023131','farm']);
assert.deepEqual(linked(run('results("모험회 플라스틱")')),['adventure-4058483','adventure-materials']);
assert.deepEqual(linked(run('results("생산 랩 톱니바퀴")')),['lab-gold']);
assert.deepEqual(linked(run('results("크리스마스 패키지")')),['xmas-packs-2026']);
for(const m of run('contentMenus')){
  const view=run('all("","contents",'+JSON.stringify(m.id)+')');
  assert.deepEqual(linked(view),byPublication(m.ids));
  assert.deepEqual(cardIds(view),byPublication(m.ids));
  assert.ok(view.includes('href="#all/contents/'+m.id+'" aria-current="page"'));
}
for(const view of ['beginner()','mobileStudy()']){
  const html=run(view);
  assert.equal((html.match(/href="#all\/contents\/garden"/g)||[]).length,1);
  assert.doesNotMatch(html,/data-guide="(garden|upgrade)"/);
  assert.match(html,/href="#all\/contents\/adventure"[\s\S]*?adventure\.webp[^>]*><span class="number">12<\/span>/);
}
assert.deepEqual(linked(run('results("캬롯의 정원")')),['garden','upgrade']);
assert.deepEqual(linked(run('all("","contents","bad-id")')),linked(activities));
// Compare counts with real entries, including grouped notes and merged links.
const counts=Object.fromEntries([...covers.matchAll(/data-cover="(\w+)"[\s\S]*?class="cover-count">(\d+)편/g)].map(m=>[m[1],Number(m[2])]));
assert.equal(Object.keys(counts).length,7);
for(const [id,total] of Object.entries(counts)){
  const html=id==='external'?run('all("external")'):run('all("",'+JSON.stringify(id)+')');
  const expected=id==='pve'?run('Object.values(catalog.pveMenus).flat().flatMap(g=>g.ids).filter(id=>byId.has(id)).length'):cardIds(html).length;
  assert.equal(total,expected,id);
  assert.ok(html.includes('class="r-count">'+total+'편'),id);
  assert.equal((html.match(/data-cover=/g)||[]).length,7);
  assert.ok(html.includes('class="directory-back"'),id);
}
assert.deepEqual(cardIds(run('all("external")')).sort(),Array.from(run('directoryEntries.filter(g=>g.audience==="external").map(g=>g.id)')).sort());
assert.match(pvePage(),/data-film="pve"/);
assert.match(pvePage(),/film-play clasp-replay/);
for(const id of ['newbie','advanced','common']){
  const count=run('forAudience('+JSON.stringify(id)+').length');
  const html=run('all("",'+JSON.stringify(id)+')');
  assert.ok(html.includes('data-film="'+id+'"'));
  assert.ok(html.includes('class="r-count">'+count+'편'));
  assert.match(html,/film-play scene-replay/);
  assert.equal((html.match(/class="film-banner"/g)||[]).length,1);
  if(id!=='common')assert.ok(html.includes('art/scenes/'+id+'.webp'));
}
const r41=pvePage('frontier','r41');
const r41Ids=['pve-4070771','pve-4066674','pve-4058885','pve-4053177','pve-4048814','pve-4046410','pve-4044848','pve-4043407','pve-4042310','pve-4041280','pve-4041053','pve-3955454','pve-3387691','pve-3385670'];
assert.doesNotMatch(r41,/공략 준비 중/);
assert.match(r41,/class="boss-total">14편/);
assert.match(r41,/2026년 12월 정규 시즌 · 12\/31 10:59까지/);
assert.match(r41,/<button data-seek aria-expanded="false"/);
assert.deepEqual(linked(r41),r41Ids);
assert.deepEqual(linked(pveResults('frontier','','흑뉴아')),r41Ids);
// The boss directory stays chronological. Global search puts title matches first.
assert.deepEqual(linked(run('results("흑뉴아")')),[
  'pve-4070771','pve-4066674','pve-4053177','pve-4048814','pve-3955454','pve-4044848','pve-4043407','pve-4041280',
  'pve-3387691','pve-4058885','pve-4046410','pve-4042310','pve-4041053','pve-3385670'
]);
// Check the relative order of existing articles while allowing later insertions.
const orderedSubset=(view,ids)=>assert.deepEqual(cardIds(run(view)).filter(id=>ids.includes(id)),ids);
orderedSubset('all("","advanced")',['board-crit','lunch','rank']);
orderedSubset('all("","common")',['xmas-packs-2026','elief']);
orderedSubset('all("","archive")',['dec-close-2026','treasure','letter-designs']);
orderedSubset('all("pc","common")',['pc-freeze','pc-shortcut']);
orderedSubset('all("battle","newbie")',['card-level']);
assert.deepEqual(linked(pveResults('frontier','r41','',true)),r41Ids.filter(id=>id!=='pve-4070771'&&id!=='pve-4066674'));
// 아멜리아(R41) shares the number with the boss, but not the boss nicknames.
assert.deepEqual(linked(run('results("R-41")')).sort(),[...r41Ids,'advanced-4070051','theater-3193410'].sort());
for(const alias of ['흑뉴아','흑리뉴아'])assert.deepEqual(linked(run('results("'+alias+'")')).sort(),[...r41Ids].sort());
assert.deepEqual(linked(pveResults('frontier','common','흑뉴아 공깎')),['pve-4043407']);
assert.deepEqual(linked(pveResults('frontier','r41','프티 반자동')),['pve-4041053']);
assert.deepEqual(linked(run('results("R41 막줄 스킵")')),['pve-4042310']);
assert.match(pvePage('frontier','meow'),/data-year="2025"/);
for(const term of ['MEOW 마그맛1','먀오 클리어 스펙','MEOW 스팩 조합','미야옹 명꽂']){
  assert.ok(linked(pveResults('frontier','meow',term,true)).includes('pve-3542620'));
  assert.ok(linked(run('results('+JSON.stringify(term)+')')).includes('pve-3542620'));
}
const crayon=pvePage('frontier','crayon');
assert.match(crayon,/class="frontier-crayon"><img src="\.\/art\/bosses\/crayon-frontier\.webp/);
assert.doesNotMatch(crayon,/crayon-clash\.webp/);
assert.match(pvePage('clash','crayon'),/crayon-clash\.webp/);
assert.doesNotMatch(pvePage('clash','crayon'),/crayon-frontier\.webp/);
assert.deepEqual(linked(crayon),['pve-3822679','pve-3810326','pve-3805982','pve-3790561','pve-2115550','pve-2103847','pve-2091848']);
assert.ok(!linked(run('results("치피저")')).includes('pve-3248061'));
assert.ok(linked(run('results("치피저")')).includes('pve-4020888'));
assert.ok(run('byId.has("pve-3248061")')); // Existing bookmarks still resolve.
assert.match(crayon,/<strong>프론티어 크레용사용 패턴 정리<\/strong>/);
assert.doesNotMatch(crayon,/맞춰 줘|같이 봐|원문 보기/);
assert.equal(linked(pveResults('frontier','crayon','횡베기')).length,1);
{
  const old=['4053177','4043407','3521788','3933378'];
  const added=['4069431','4067703','4066674','4066523','4061919','3805982','3810326','3790561','3630722','3618105','3648411',
    '3387691','3385670','3955454','3943986','3936984','3934923'];
  const expected=[...old,...added].map(n=>'pve-'+n).sort();
  for(const query of ['마그맛2','마그맛 2','마그2','마2','마그맛 2단계']){
    assert.deepEqual(linked(pveResults('frontier','common',query)).sort(),expected);
    assert.deepEqual(linked(run('results("'+query+'")')).sort(),expected);
  }
  assert.deepEqual(linked(run('results("마2호")')),['letter-043']);
  assert.deepEqual(linked(pveResults('frontier','','마그맛 1')).sort(),['pve-3542620','pve-4053177']);
  assert.deepEqual(linked(pveResults('frontier','','마그맛 2 먀오')),['pve-3648411','pve-3630722','pve-3618105']);
  assert.deepEqual(linked(pveResults('all','','크레용사용 마그2')),['pve-3810326','pve-3805982','pve-3790561']);
  assert.deepEqual(linked(pveResults('frontier','','니펠 마2 파트라')),['pve-3943986']);
  assert.deepEqual(linked(pveResults('frontier','','흑뉴아 마2 드론')).sort(),['pve-3387691','pve-4053177']);
  assert.match(crayon,/균열.*트럭.*기 모으기/s);
  const meow=pvePage('frontier','meow');
  assert.match(meow,/정전기 60중첩.*기절시키는 음파/s);
  assert.doesNotMatch(meow,/화염방사기를 쓰기 전에 막으세요/);
}
const uros=pvePage('frontier','uros');
const urosIds=linked(uros);
assert.match(uros,/data-banner="uros"/);
assert.deepEqual(linked(run('results("프티 우로스")')).sort(),urosIds.slice().sort());
assert.match(uros,/art\/bosses\/uros\.webp/);
assert.match(uros,/도발만으로 열반 감소/);
assert.equal((uros.match(/class="pattern-cross"/g)||[]).length,3);
assert.match(uros,/2026년 7월 예시.*급발진 제공 시/);
assert.deepEqual(urosIds,['pve-4069431','pve-4067703','pve-4066523','pve-4061919','pve-3521788','pve-3421426','pve-2787057','pve-2773641']);
for(const term of ['우로스','프티 우로스','E0'])
  assert.deepEqual(linked(pveResults('frontier','common',term)),urosIds);
assert.deepEqual(linked(pveResults('frontier','uros','',true)),urosIds.filter(id=>id!=='pve-2787057'));
assert.deepEqual(linked(pveResults('frontier','common','우로스 급발진')),['pve-3521788']);
assert.ok(linked(pvePage('frontier','nipel')).includes('pve-3933378'));
assert.deepEqual(linked(pvePage('constructor','toString')),['pve-4056447','pve-3884893','frontier','spell','pve-1246579']);
assert.deepEqual(linked(pveResults('frontier','common','크브')),[]);
assert.ok(linked(pveResults('clash','lily','크브 30지')).includes('pve-4002893'));
assert.equal(linked(pveResults('clash','','크레용사용')).length,5);
assert.equal(linked(pvePage('clash')).length,16);
assert.equal(linked(pveResults('clash','','',true)).length,11);
assert.equal((pveResults('clash','','',true).match(/class="boss-type" data-tone="pve">공략/g)||[]).length,11);
assert.match(pveResults('clash','',''),/class="boss-type" data-tone="(?:stats|memo)">(?:통계|일반)/);
assert.equal(linked(pvePage('abyss')).length,12);
assert.equal(linked(pvePage('clash2')).length,7);
assert.deepEqual(linked(pvePage('archive')),linked(pvePage('clash2')));
assert.equal(linked(pvePage('clash2','tower')).length,4);
assert.equal(linked(pvePage('clash2','youngchun')).length,3);
assert.equal(linked(pveResults('clash2','','대충돌 v2')).length,7);
assert.equal(linked(run('results("대충돌 2.0 영춘")')).length,3);
assert.equal(linked(run('results("대충돌2 냥만타워")')).length,4);
assert.doesNotMatch(pvePage('clash2'),/이전 시즌/);
assert.match(run('results("보스 PvE")'),/href="#all\/pve\/clash2"/);
for(const [mode,groups] of Object.entries(run('catalog.pveMenus'))){
  for(const g of groups){
    const html=pvePage(mode,g.id);
    assert.deepEqual(linked(html),byPublication(g.ids));
    assert.doesNotMatch(html,/class="(?:brief|stats-fold|cut-grid)"/);
    for(const id of g.ids){
      const post=run(`catalog.pveInfo["${id}"]||byId.get("${id}")`);
      assert.ok(html.includes(`<a data-guide="${id}" href="${run('esc')(post.url)}" target="_blank" rel="noopener noreferrer" data-original`));
      assert.ok(html.includes(`<strong>${run('esc')(post.title)}</strong>`));
      assert.ok(html.includes(`data-id="${id}"`));
    }
  }
}
const bossPosts=['frontier','clash','clash2','abyss'].flatMap(mode=>linked(pveResults(mode,''))).filter(id=>id.startsWith('pve-'));
assert.deepEqual(bossPosts.sort(),Array.from(run('catalog.bosses.map(g=>g.id)')).sort());
run('saved.add("pve-4041280")');
assert.deepEqual(linked(run('bookmarkPage()')),['pve-4041280']);
run('saved.clear()');
panelUI(panel);assert.equal(linked(panel.list.innerHTML).length,letters.length);
const letterLabels=Array.from(panel.list.innerHTML.matchAll(/<small>([^<]*)<\/small>/g),m=>m[1]);
assert.equal(letterLabels.length,letters.length);
assert.ok(letterLabels.every(label=>/^(디시 원문|영상( \d+:\d{2}부터)?)$/.test(label)));
assert.ok(letterLabels.includes('영상 4:30부터'));
panel.input.value='크레페(맛들림)';panelUI(panel);assert.deepEqual(linked(panel.list.innerHTML),['letter-140']);
assert.match(panel.list.innerHTML,/<strong>크레페\(맛들림\)<\/strong>/);
assert.match(panel.list.innerHTML,/<small>디시 원문<\/small>/);
assert.match(run('results("크레페 편지")'),/편지와 애장품 영상 · 디시 원문/);
panel.input.value='에르핀';panelUI(panel);assert.equal(linked(panel.list.innerHTML).length,2);
panel.input.value='없는이름';panelUI(panel);assert.equal(linked(panel.list.innerHTML).length,0);
const partId=letters[0].id;
run('saved.add("'+partId+'")');
assert.ok(linked(run('bookmarkPage()')).includes(partId));
assert.ok(linked(run('pinShelf()')).includes(partId));
run('saved.clear()');
const everyone=Array.from(run('directoryEntries.map(g=>g.id)'));
const groups=['newbie','advanced','common'];
const partitions=groups.map(k=>cardIds(run('all("","'+k+'")')));
partitions.push(cardIds(activities),primaryRecords,cardIds(run('all("external")')));
assert.deepEqual(partitions.flat().sort(),everyone.slice().sort());
// The plain directory has no extra copy of any PvE guide.
assert.deepEqual([...groups,'contents','archive'].flatMap(k=>fixedArtIds(run('all("","'+k+'")').split("</nav>").slice(1).join(""))).sort(),[...artGuides,'board','spell'].sort());
const photoFiles=html=>Array.from(html.matchAll(/class="guide-photo"><img src="\.\/art\/([^"]+)\.webp"/g),m=>m[1]);
assert.deepEqual(photoFiles(run('beginner()')),['board/gate','board/crit']);
assert.deepEqual(photoFiles(run('mobileStudy()')),['board/gate','board/crit']);
assert.deepEqual(photoFiles(run('all("pc","common")')),['directory/pc','shortcuts/crepe']);
const bossIds=linked(run('directoryPage("pve","all")'));
for(const id of ['frontier','abyss','artifact','spell']){
  assert.ok(!partitions.flat().includes(id));
  assert.equal(bossIds.filter(k=>k===id).length,1);
}
assert.ok(!linked(activities).includes('adventure-4054929'));
assert.ok(primaryRecords.includes('adventure-4054929'));
assert.ok(partitions[0].includes('pick'));
const unique=[...partitions.flat(),...bossIds];
assert.equal(new Set(unique).size,unique.length);
assert.deepEqual(unique.sort(),Array.from(run('[...guides.filter(g=>g.id!=="beginner"),...catalog.bosses].map(g=>g.id)')).sort());
// Each submenu owns one disjoint slice of its parent. No article grid on entry.
for(const [id,menus] of run('submenus')){
  const entry=run('directoryPage("'+id+'")');
  assert.equal(cardIds(entry).length,0);
  assert.equal((entry.match(/class="menu-entry"/g)||[]).length,menus.length);
  assert.ok(entry.includes('href="#all/'+id+'/all"'));
  const shown=[];
  for(const m of menus){
    assert.ok(entry.includes('href="#all/'+id+'/'+m.id+'"'));
    const src=run('menuImages')[id][m.id]+'.webp';
    assert.ok(entry.includes('src="./art/'+src+'"'));
    assert.ok(fs.existsSync(path.resolve(__dirname,'../art',src)),src);
    const leaf=run('directoryPage("'+id+'","'+m.id+'")');
    assert.match(leaf,/class="menu-back"/);
    const ids=id==='archive'&&m.id==='theater'?
      [...leaf.matchAll(/href="#all\/archive\/theater\/(\d+)"/g)].flatMap(([,year])=>
        cardIds(run('directoryPage("archive","theater","'+year+'")'))):cardIds(leaf);
    assert.deepEqual(ids.slice().sort(),Array.from(m.rows,g=>g.id).sort());
    shown.push(...ids);
  }
  assert.deepEqual(shown.sort(),cardIds(run('directoryPage("'+id+'","all")')).sort());
  assert.equal(new Set(shown).size,shown.length);
  assert.equal(shown.length,counts[id]);
}
const firstLessons=run('directoryPage("newbie")');
const lessonOrder=['macro','manual','pick','invasion-party','level','currency','tips','board','board-route','card-level'];
assert.deepEqual(cardIds(firstLessons).sort(),partitions[0].slice().sort());
assert.deepEqual(cardIds(firstLessons).filter(id=>lessonOrder.includes(id)),lessonOrder);
assert.equal((firstLessons.match(/data-jump="starter-/g)||[]).length,3);
assert.match(firstLessons,/href="#all\/newbie\/all"/);
const latestLessons=run('directoryPage("newbie","all")');
assert.deepEqual(cardIds(latestLessons),partitions[0]);
assert.ok(latestLessons.includes('class="menu-back" href="#all/newbie"'));
assert.ok(run('all("growth","newbie")').includes('href="#all/newbie/all" data-topic=""'));
assert.deepEqual(cardIds(run('directoryPage("advanced","board")')).sort(),['advanced-4020394','advanced-4055973','advanced-4061190','advanced-4061197','advanced-4067552','board-crit']);
assert.deepEqual(cardIds(run('directoryPage("advanced","growth")')).sort(),['advanced-4061953','advanced-4068041','advanced-4069127','advanced-4069441','advanced-4069983','lunch','rank']);
assert.deepEqual(cardIds(run('directoryPage("advanced","battle")')),['advanced-4070051','advanced-4068503','advanced-4063233','advanced-4063229','advanced-4062878','advanced-4061239','advanced-4036219']);
assert.ok(partitions[2].includes('tasks')&&partitions[2].includes('daily-shop'));
for(const id of groups){
  const pool=cardIds(run('all("","'+id+'")'));
  const selected=run('all("","'+id+'")');
  assert.ok(selected.includes('data-cover="'+id+'" href="#all"'));
  assert.ok(selected.includes('class="guide-covers compact"'));
  assert.equal((selected.match(/aria-current="page"/g)||[]).length,2);
  assert.ok(!front.includes('href="#all/'+id+'"'));
  for(const topic of run('Object.keys(topics).concat("build")')){
    const topicIds=topic==='external'?pool.filter(k=>run('!!sourceKind(byId.get("'+k+'"))')):cardIds(run('all("'+topic+'")'));
    const view=run('all("'+topic+'","'+id+'")');
    assert.deepEqual(cardIds(view),topicIds.filter(t=>pool.includes(t)));
    assert.ok(view.includes('href="#all/'+id+'"'));
  }
}
assert.deepEqual(linked(run('results("뉴비 전투")')),['card-level','spell','invasion-party']);
assert.deepEqual(linked(run('results("숙련자 전투")')),linked(run('all("battle","advanced")')));
assert.deepEqual(linked(run('results("심화 전투")')),linked(run('all("battle","advanced")')));
assert.ok(run('all("battle","advanced")').includes('href="#topic/battle/newbie"'));
assert.ok(run('all("battle","advanced")').includes('href="#all/common"'));
assert.doesNotMatch(run('results("뉴비")'),/data-guide="(?:frontier|abyss|pay)"/);
assert.ok(run('beginner()').includes('data-guide="abyss"'));
for(const html of [run('beginner()'),run('all("money","common")'),run('results("핵과금")')]){
  assert.ok(html.includes('data-guide="pay" href="./guides/pay.html"'));
  assert.ok(!html.includes('rollthechess/3737942'));
}
assert.equal(run('all("missing","__proto__")'),covers);
click(null);click('removed');click('macro','auxclick',2);
assert.deepEqual(list(),[]);
click('tasks');click('macro','auxclick',1);click('board');click('abyss');click('macro');
assert.deepEqual(list(),['macro','abyss','board']);
assert.deepEqual(artIds(run('recentList()')),list());
assert.match(run('home()'),/최근 본 공략/);
db.set(run('key'),JSON.stringify(['tasks','manual','board','macro']));
run('readSaved()');
assert.equal(run('pinShelf()').match(/data-guide=/g).length,3);
assert.doesNotMatch(run('pinShelf()'),/data-guide="tasks"/);
assert.deepEqual(cardIds(run('bookmarkPage()')),['macro','board','manual','tasks']);
assert.deepEqual(linked(run('bookmarkPage()')),['macro','macro-helper','board','manual','tasks']);
assert.deepEqual(artIds(run('bookmarkPage()')),['macro','board','manual','tasks']);
assert.deepEqual(artIds(run('pinShelf()')),['macro','board','manual']);
assert.match(run('home()'),/class="starter" href="#begin"/);
dispatch('[data-record]');click('farm');
assert.deepEqual(list(),['macro','abyss','board']);
assert.doesNotMatch(run('home()'),/최근 본 공략/);
run('readHistory()');assert.equal(run('recording'),false);
dispatch('[data-record]');click('farm');
assert.deepEqual(list(),['farm','macro','abyss']);
dispatch('[data-clear-recent]');
assert.deepEqual(list(),[]);assert.equal(run('saved.size'),4);
assert.equal(db.has(run('historyKey')),false);
db.set(run('historyKey'),'["board","board","deleted","tasks"]');
run('readHistory()');assert.deepEqual(list(),['board','tasks']);
const blocked=()=>{throw Error('storage disabled')};
const fallback=setup({getItem:blocked,setItem:blocked,removeItem:blocked});
click('tasks');assert.deepEqual(Array.from(fallback('recent')),['tasks']);
// Home keeps the visible cards and link until the next visit, even without storage.
{
  const ui=setup({getItem:blocked,setItem:blocked,removeItem:blocked});
  const visible=Array.from(ui('homeShelf.picks'));
  const id=visible.at(-1);
  const shelf={set innerHTML(value){throw Error('Replaced the visible cards');}};
  const attributes={};
  const button={dataset:{id},closest:s=>s==='.pin-shelf'?shelf:null,
    setAttribute:(name,value)=>{attributes[name]=value;}};
  const toggle=()=>ui('document').handlers.click({target:{closest:s=>s==='[data-id]'?button:null}});
  toggle();
  assert.equal(attributes['aria-pressed'],'true');
  assert.match(attributes['aria-label'],/책갈피 해제$/);
  assert.deepEqual(Array.from(ui('homeShelf.picks')),visible);
  assert.match(ui('pinShelf(homeShelf)'),/href="#all"/);
  assert.equal(ui('shelfSelection().picks[0]'),id);
  toggle();
  assert.equal(attributes['aria-pressed'],'false');
  assert.match(button.title,/책갈피 추가$/);
  assert.equal(ui('saved.size'),0);
}
// Both views must link to the same guides and preserve reading collections.
{
  const ui=setup(store),key=ui('layoutKey');
  const page=ui('all("","newbie")');
  assert.match(page,/data-layout-choice="compact" aria-pressed="true"/);
  assert.match(page,/aria-expanded="false" aria-controls="list-topics"/);
  assert.match(page,/id="list-topics" aria-label="주제 선택"/);
  assert.doesNotMatch(ui('all("","pve")'),/data-layout-choice/);
  ui('changeLayout("detail")');
  assert.equal(store.getItem(key),'detail');
  assert.equal(ui('document.documentElement.dataset.guideLayout'),'detail');
  assert.deepEqual(linked(ui('all("","newbie")')),linked(page));
  const reopened=setup(store);
  assert.match(reopened('all("","archive")'),/data-layout-choice="detail" aria-pressed="true"/);
  reopened('changeLayout("invalid")');
  assert.equal(store.getItem(key),'detail');
  reopened('changeLayout("compact")');
  assert.equal(store.getItem(key),'compact');
  store.removeItem(key);
  const limited=setup({getItem:blocked,setItem:blocked,removeItem:blocked});
  limited('changeLayout("detail")');
  assert.equal(limited('document.documentElement.dataset.guideLayout'),'detail');
}
// A new tab does not inherit sessionStorage. A choice on the ribbon should
// still win over the PC's default, and turning it off must also be remembered.
function motionPreferences(){
  const memory=()=>{
    const data=new Map();
    return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  };
  const shared=memory(),old=memory(),key=run('motionKey');
  assert.equal(setup(shared,memory(),false)('motionEnabled'),true);
  assert.equal(setup(shared,memory(),true)('motionEnabled'),true);
  assert.equal(shared.getItem(key),null);
  old.setItem(key,'on');
  assert.equal(setup(shared,old)('motionEnabled'),true);
  assert.equal(old.getItem(key),null);
  const fresh=setup(shared,memory());
  assert.equal(fresh('motionEnabled'),true);
  fresh('motionButton.handlers.click()');
  assert.equal(shared.getItem(key),'off');
  assert.equal(setup(shared,memory(),true)('motionEnabled'),false);
  const normal=setup(shared,memory(),false);
  assert.equal(normal('motionEnabled'),false);
  normal('motionButton.handlers.click()');
  assert.equal(shared.getItem(key),'on');
  fresh('window.handlers.storage({key:motionKey,newValue:"on"})');
  assert.equal(fresh('motionEnabled'),true);
  fresh('window.handlers.storage({key:motionKey,newValue:"off"})');
  assert.equal(fresh('motionEnabled'),false);
  fresh('window.handlers.storage({key:motionKey,newValue:null})');
  assert.equal(fresh('motionEnabled'),true);
  old.setItem(key,'off');
  assert.equal(setup(memory(),old)('motionEnabled'),false);
  const blockedStorage={getItem:blocked,setItem:blocked,removeItem:blocked},session=memory();
  const tab=setup(blockedStorage,session);
  assert.equal(tab('motionEnabled'),true);
  tab('motionButton.handlers.click()');
  assert.equal(setup(blockedStorage,session)('motionEnabled'),false);
  const limited=setup(blockedStorage,blockedStorage);
  assert.equal(limited('motionEnabled'),true);
  limited('motionButton.handlers.click()');
  assert.equal(limited('motionEnabled'),false);
  limited('motionButton.handlers.click()');
  assert.equal(limited('motionEnabled'),true);
}
motionPreferences();
// The in-page reader prevents navigation before the click reaches document.
function tapFeedback(reduce){
  const ui=setup(store,store,reduce);
  ui('const frames=[];const requestAnimationFrame=f=>frames.push(f);const tick=t=>frames.splice(0).forEach(f=>f(t))');
  const doc=ui('document'),win=ui('window');
  doc.createElement=()=>({...element(),append(child){this.child=child;},remove(){this.removed=true;}});
  const phone=doc.querySelector('#phone[open]');
  phone.append=marker=>{phone.marker=marker;};
  const link={matches:()=>false,getBoundingClientRect:()=>({})};
  const event={detail:1,clientX:103,clientY:243,button:0,defaultPrevented:true,
    target:{closest:s=>s==='a[data-guide]'||s===ui('touchTargets')?link:null}};
  const respond=ui('respondToClick');
  respond({...event,ctrlKey:true});
  assert.equal(ui('tapEffect'),null);
  respond(event);
  const marker=phone.marker;
  assert.equal(marker.style.left,'103px');
  assert.equal(marker.style.top,'243px');
  // The sprite must advance on both settings even without Element.animate.
  assert.equal(marker.child.style.width,'500%');
  assert.equal(marker.child.style.height,'400%');
  for(let i=0;i<20;i++){
    ui('tick('+Math.ceil(i*1000/30)+')');
    assert.equal(marker.child.style.transform,`translate(${-20*(i%5)}%,${-25*Math.floor(i/5)}%)`);
  }
  assert.equal(!!marker.style.transform,reduce);
  win.handlers.resize();
  assert.equal(ui('tapEffect'),marker);
  ui('tick(667)');
  assert.ok(marker.removed);
  assert.equal(ui('tapEffect'),null);
  respond(event);
  const first=phone.marker;
  ui('tick(700)');
  respond(event);
  ui('tick(920);tick(960)');
  assert.ok(first.removed);
  assert.equal(ui('tapEffect'),phone.marker);
  ui('applyMotion("off");tick(1000)');
  assert.ok(phone.marker.removed);
  assert.equal(ui('frames.length'),0);
  respond(event);
  assert.equal(ui('tapEffect'),null);
}
tapFeedback(true);
tapFeedback(false);
// Mode changes and two bosses in the same mode are distinct transitions.
// Keep the existing sheet turn for top-level navigation and instant updates
// for repeated selections, cut-ins and the animation-off setting.
{
  const screen=setup(store,store,false);
  screen('content.animate=()=>{};motionEnabled=true;page=null');
  const mode=screen('motionFor');
  assert.equal(mode('home','//','',true),null);
  assert.equal(mode('all','pve//','',true),'forward');
  for(const key of ['pve/frontier/','pve/frontier/r41','pve/frontier/meow','pve/clash/','pve//','contents//','contents/arena/']){
    assert.equal(mode('all',key,'',true),'filter');
    assert.equal(mode('all',key,'',true),null);
  }
  assert.equal(mode('all','pve//','',false),null);
  assert.equal(mode('home','//','',true),'backward');
  screen('motionEnabled=false');
  assert.equal(mode('all','pve/frontier/','',true),null);
}
async function feedback(){
  const ui=setup(store);
  const win=ui('window'),content=elements.get('#content');
  const box={left:20,top:10,right:220,bottom:110,width:200,height:100};
  const classes=new Set(),styles=new Map();
  const tile={classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},
    style:{setProperty:(k,v)=>styles.set(k,v)},getBoundingClientRect:()=>box};
  const tap={target:{closest:()=>tile},pointerType:'touch',isPrimary:true,button:0,pointerId:1,clientX:190,clientY:90};
  content.animate=()=>{};
  ui('motionEnabled=false');
  content.handlers.pointerdown(tap);
  const mouse={...tap,pointerType:'mouse',buttons:0};
  content.handlers.pointermove(mouse);
  assert.equal(ui('hoverCard'),null);
  assert.equal(classes.size,0);
  ui('motionEnabled=true');
  ui('let frames=0;const requestAnimationFrame=f=>{window.next=f;return ++frames};const cancelAnimationFrame=()=>{window.next=null}');
  tile.isConnected=true;
  tile.classList.contains=k=>classes.has(k);
  tile.contains=el=>el===tile;
  content.handlers.pointermove(tap);
  assert.equal(ui('frames'),0);
  content.handlers.pointermove(mouse);
  content.handlers.pointermove({...mouse,clientX:60});
  assert.equal(ui('frames'),1);
  win.next();
  assert.ok(classes.has('tracking'));
  assert.equal(styles.get('--glow'),'20.0% 80.0%');
  const lean=styles.get('--lean');
  content.handlers.pointermove(mouse);win.next();
  assert.notEqual(styles.get('--lean'),lean);
  content.handlers.pointerout({relatedTarget:tile});
  assert.ok(classes.has('tracking'));
  content.handlers.pointerout({relatedTarget:null});
  assert.equal(classes.size,0);
  assert.equal(ui('direction("newbie","advanced",[...audiences.keys()])'),1);
  assert.equal(ui('direction("common","newbie",[...audiences.keys()])'),-1);
  assert.equal(ui('direction("battle","battle",Object.keys(topics))'),0);
  // The tape stays put until release. The final frame must hit the tab even
  // when the paper moved to restore the reader's scroll position.
  for(const screen of [375,944]){
    const paper={left:22,top:screen===375?-120:130,width:screen-56};
    for(const left of [50,screen/2]){
      const from={left,top:315,width:screen===375?260:340,height:198};
      const to={left:left+14,top:117};
      const frames=ui('peelPath')(from,to,paper);
      const position=r=>'translate3d('+(r.left-paper.left)+'px,'+(r.top-paper.top)+'px,0)';
      assert.ok(frames[0].transform.startsWith(position(from)));
      assert.ok(frames[1].transform.startsWith(position(from)));
      assert.ok(frames.at(-1).transform.startsWith(position(to)));
      assert.ok(frames.at(-1).transform.endsWith('rotateZ(0deg) scale(1)'));
      assert.ok(frames.every((frame,i)=>!i||frame.offset>frames[i-1].offset));
    }
  }
  ui('let ended=0;const fake={animate(){return {cancel(){}}}}; const add=()=>tween(fake,[],200,0,()=>ended++); add();add()');
  assert.equal(ui('transitions.size'),2);
  ui('stopTurn();stopTurn()');
  assert.equal(ui('ended'),2);
  assert.equal(ui('transitions.size'),0);
  for(const extra of [{button:2},{ctrlKey:true},{isPrimary:false}]){
    content.handlers.pointerdown({...tap,...extra});
    assert.equal(classes.size,0);
  }
  content.handlers.pointerdown(tap);
  assert.ok(classes.has('pressed'));
  assert.equal(styles.get('--hit'),'85% 80%');
  const right=styles.get('--push');
  win.handlers.pointermove({...tap,pointerId:2,clientY:30});
  assert.ok(classes.has('pressed'));
  win.handlers.pointermove({...tap,clientY:30});
  assert.equal(classes.size,0);
  for(const event of ['pointercancel','pointerup','blur','resize']){
    content.handlers.pointerdown({...tap,clientX:50});
    assert.notEqual(styles.get('--push'),right);
    win.handlers[event](tap);
    assert.equal(classes.size,0);
  }
  // A cancelled animation must not drop the route, nor overwrite a later tap.
  ui('const renders=[];render=()=>renders.push(location.hash)');
  const start=hash=>{
    ui('location.hash='+JSON.stringify(hash)+';coverPress={hash:location.hash,animation:{finished:new Promise(resolve=>{window.finish=resolve}),cancel(){window.finish()}}}');
    return {done:win.handlers.hashchange(),finish:win.finish};
  };
  const first=start('#all/newbie'),last=start('#all/advanced');
  first.finish();await first.done;
  assert.equal(ui('renders.length'),0);
  ui('stopTurn()');await last.done;
  assert.deepEqual(Array.from(ui('renders')),['#all/advanced']);
}
// A new catalogue link may point to a much older DC post. Refreshing it
// or bumping it again must never make it a new arrival a second time.
{
  const check=setup(store);
  check('Date.now=()=>Date.parse("2026-12-30T03:00:00Z")');
  const arrivals=check('newGuides()');
  assert.equal(arrivals[0].id,'adventure-4058483');
  assert.equal(arrivals.length,new Set(arrivals.map(g=>g.id)).size);
  assert.ok(arrivals.some(g=>g.id==='macro-helper'&&g.date==='2026.09.10'));
  assert.match(check('stamps(byId.get("macro-helper"))'),/신규 · 12.30/);
  assert.match(check('home()'),/class="arrival-note"[\s\S]*?data-guide="adventure-4057067"/);
  assert.match(check('all("")'),/data-arrival="contents"/);
  assert.match(check('all("","contents")'),/data-arrival="activity-adventure"/);
  assert.match(check('all("","pve")'),/data-revision="pve-4056447"[^>]*>신규 · 12.30/);
  check('Date.now=()=>Date.parse("2027-01-01T15:00:00Z")');
  assert.ok(!check('newGuides().some(g=>g.id==="macro-helper")'));
  check('updateEntry(byId.get("macro-helper"),{date:"2026.09.10",revised:"2027-01-02"})');
  assert.match(check('stamps(byId.get("macro-helper"))'),/수정 · 01.02/);
  check('Date.now=()=>Date.parse("2027-01-08T15:00:00Z")');
  assert.ok(!check('currentEntry("macro-helper")'));
}
// Reads are isolated by browser profile. New-tab links and the phone reader
// update the same counts, without tying them to the three-item history.
{
  const fakeStorage=()=>{
    const data=new Map();
    return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  };
  const visit=(profile,now='2026-12-30T03:00:00Z')=>setup(profile,profile,true,now);
  // A historical batch is local to its category and day. Keep fresh links and isolated old links.
  {
    const profile=fakeStorage(),ui=visit(profile,'2027-01-01T03:00:00Z');
    const batch=ui(`importedGuides(['a','b','c','other','earlier','fresh'].map(id=>({
      id,audience:id==='other'?'pve':'archive',added:id==='earlier'?'2026-12-30':'2026-12-31',
      date:id==='fresh'?'2026.12.24':'2026.09.01'
    })))`);
    assert.deepEqual([...batch],['a','b','c']);
    const summary='arrivalSummary(arrivalGroups(newGuides()))';
    assert.ok(ui('arrivalGroups(newGuides())[1][2].length>0'));
    assert.equal(ui(summary+'.count'),ui('newGuides().filter(g=>g.audience!=="archive").length'));
    ui('markAllArrivals()');
    assert.equal(ui(summary+'.total'),0);
    assert.equal(visit(profile,'2027-01-01T03:00:00Z')(summary+'.total'),0);
    const change='revisions.set("adventure-4057067",{label:"수정",date:"2027-01-01"})';
    ui(change);
    assert.ok(ui('!newGuides().some(g=>g.id==="adventure-4057067")'));
    assert.equal(ui(summary+'.count'),0);
    assert.equal(ui(summary+'.total'),1);
    assert.match(ui('additionsPanel(newGuides())'),/data-arrival-tab="edits" aria-pressed="true"/);
    ui('markAllArrivals()');
    const next=visit(profile,'2027-01-01T03:00:00Z');
    next(change);
    assert.equal(next(summary+'.total'),0);
  }
  const count=ui=>ui('newGuides().filter(unreadArrival).length');
  const profile=fakeStorage(),a=visit(profile),b=visit(profile),other=visit(fakeStorage());
  const before=count(a),id='adventure-4057067',readKey=a('guideReadPrefix')+id;
  const counts=ui=>ui('arrivalCounts(newGuides())');
  const firstMenu=counts(a).get('activity-adventure'),firstCategory=counts(a).get('contents');
  assert.ok(firstMenu>1&&firstCategory>firstMenu);
  assert.equal(count(a),before);
  a('home();all("","contents");results("모험회");saveButton(byId.get("adventure-4057067"))');
  assert.equal(count(a),before);
  a('recording=false;markGuideRead("adventure-4057067");markGuideRead("adventure-4057067")');
  assert.equal(count(a),before-1);
  assert.equal(counts(a).get('activity-adventure'),firstMenu-1);
  assert.equal(counts(a).get('contents'),firstCategory-1);
  assert.equal(profile.getItem(readKey),'2026-12-30');
  assert.equal(a('currentEntry("adventure-4057067")'),null);
  assert.equal(count(other),before);
  b('window').handlers.storage({key:readKey,newValue:profile.getItem(readKey)});
  assert.equal(count(b),before-1);
  const native=(type,button,cancel=false)=>b('readNativeLink')({type,button,defaultPrevented:cancel,
    target:{closest:()=>({dataset:{guide:'pve-4056447'},hasAttribute:()=>true,getAttribute:()=> 'https://gall.dcinside.com/'})}});
  native('click',0,true);native('auxclick',2);
  assert.equal(count(b),before-1);
  native('auxclick',1);native('click',0);
  assert.equal(count(b),before-2);
  const reload=visit(profile);
  assert.equal(count(reload),before-2);
  reload('for(const g of newGuides())if(g.audience==="contents")markGuideRead(g.id)');
  assert.equal(counts(reload).has('contents'),false);
  assert.equal(counts(reload).has('activity-adventure'),false);
  assert.ok(count(reload)>0);
  reload('for(const g of newGuides())markGuideRead(g.id)');
  assert.equal(count(reload),0);
  assert.equal(counts(reload).size,0);
  assert.match(reload('home()'),/새 공략 <b hidden>0<\/b>[\s\S]*?모두 읽음/);
  assert.equal(count(visit(profile)),0);
  assert.equal(count(other),before);
  assert.equal(count(visit(profile,'2027-01-06T01:00:00Z')),0);
  assert.equal(profile.getItem(readKey),null);
  const local=visit({getItem:blocked,setItem:blocked,removeItem:blocked});
  local('markGuideRead("macro-helper")');
  assert.equal(count(local),before-1);
  const legacy=fakeStorage();
  legacy.setItem(a('historyKey'),JSON.stringify([id]));
  assert.equal(count(visit(legacy)),before-1);
  legacy.setItem(a('historyKey'),'["pve-4056447"]');
  assert.equal(count(visit(legacy)),before-1);
}
// Korean date boundaries, stale posts and apostle search.
{
  const check=setup(store);
  check('Date.now=()=>Date.parse("2026-12-26T00:00:00Z")');
  assert.equal(check('recentRevision("2026-12-19")'),'');
  assert.equal(check('recentRevision("2026-12-20")'),'2026-12-20');
  assert.equal(check('recentRevision("2026-12-27")'),'');
  assert.equal(check('recentRevision("2026-02-30",Date.parse("2026-03-03"))'),'');
  check(`window.applyGuideRevisions(new Map([['1',byId.get('elief')],['2',byId.get('tasks')],
    ['3',byId.get('board')],['4',byId.get('macro')]]),{
    1:{no:'1',date:'2026.12.23',revised:'2026-12-26'},2:{no:'2',date:'2025.10.25',revised:'2026-12-25'},
    3:{no:'3',checked:'2026-12-26'},4:{no:'43',revised:'2026-12-25'}})`);
  assert.match(check('stamps(byId.get("elief"))'),/신규 · 12.23/);
  assert.match(check('stamps(byId.get("tasks"))'),/수정 · 12.25/);
  assert.ok(check('!currentEntry("board")&&!currentEntry("macro")'));
  assert.ok(check('catalog.suggestions.every(id=>!["caution","season","stop"].includes(catalog.statuses[id]))'));
  assert.equal(check('heroList.length'),141);
  assert.match(check('results("아르엘 음식")'),/따뜻한 아이스 아메리카노[\s\S]+apostle\/arel\.html/);
  assert.match(check('results("아르엘 추천")'),/recommend\.html#reroll\/reroll_tank/);
  assert.ok(check('heroList.every(h=>findHero(clean(h.name+" 스킬")).hero===h&&findHero(clean(h.name+" 음식")).intent==="food")'));
  assert.ok(check('heroList.every(h=>findHero(clean(h.name)).hero===h&&h.favorite&&h.likes&&h.dislikes&&/^[a-z0-9-]+$/.test(h.slug))'));
  assert.match(check('results("버터 음식")'),/캬라멜 팝콘[\s\S]+apostle\/butter\.html/);
  assert.match(check('results("왕르핀")'),/에르핀\(왕도\)/);
  assert.match(check('results("ㅂㅌ")'),/data-hero-name="버터"/);
  assert.match(check('results("크레페")'),/크레페\(맛들림\)/);
  assert.match(check('results("우이(기억) 추천")'),/recommend\.html#reroll\/reroll_support/);
  assert.equal(check('findHero(clean("신비")).hero.name'),'비비(신성)');
  assert.equal(check('findHero(clean("비비")).hero.race'),'용족');
  assert.doesNotMatch(check('results("일일 숙제")'),/class="hero-guide"/);
  for(const query of ['버터가 좋아하는 음식','버터가 제일 좋아하는 음식이 뭐야?','버터한테 뭐 줘야 돼?','버터는 뭐 먹어?','버터 최애','버터 호감도','호감도 버터','버터 음식 알려줘']){
    const html=check('results('+JSON.stringify(query)+')');
    assert.match(html,/<dt>최애<\x2fdt><dd>캬라멜 팝콘/);
    assert.doesNotMatch(html,/class="hero-food"/);
  }
  assert.match(check('results("버터가 싫어하는 음식")'),/<dl><div><dt>싫어함/);
  assert.match(check('results("버터 스킬")'),/class="hero-focus"><a [^>]+apostle\/butter\.html[\s\S]*<details class="hero-food">/);
  assert.match(check('results("버터 스토리")'),/class="hero-focus"><a [^>]+story-guide/);
  assert.match(check('results("신비 조합")'),/data-home-record="team"/);
  assert.match(check('results("비비(신성) 픽률")'),/data-home-record="rates"/);
  assert.doesNotMatch(check('results("크레페 픽업")'),/class="hero-guide"/);
  for(const query of ['오늘 숙제','일퀘','최근 7일','수정 공략','신규 공략']){
    assert.doesNotMatch(check('results('+JSON.stringify(query)+')'),/data-desk|desk-panel/);
  }
  assert.match(check('results("일퀘")'),/data-guide="tasks"/);
  check('Date.now=()=>Date.parse("2026-12-29T15:00:00Z");syncRevisions()');
  assert.doesNotMatch(check('stamps(byId.get("elief"))'),/신규 · 12.23/);
  assert.match(check('stamps(byId.get("tasks"))'),/수정 · 12.25/);
}

function newsBadges(){
  const data=new Map();
  const shared={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const start=storage=>{
    const check=setup(storage);
    check('lounge='+JSON.stringify(seed));
    return check;
  };
  const unread=check=>Array.from(check('Object.keys(loungeTabs).filter(k=>hasUnreadNews(lounge,k))'));
  const first=start(shared),second=start(shared);
  assert.equal(first('loungeTab'),'updates');
  assert.deepEqual(unread(first),['updates','note','patch']);
  first('markNewsRead("note")');
  assert.deepEqual(unread(first),['updates','patch']);
  second('window.handlers.storage({key:seenKey+"note"})');
  assert.deepEqual(unread(second),['updates','patch']);
  first('markNewsRead("updates");markNewsRead("patch")');
  const next=start(shared);
  assert.deepEqual(unread(next),[]);
  next('lounge.events=[];lounge.links=[];lounge.updates.push({...lounge.updates[0],id:"1"})');
  assert.deepEqual(unread(next),[]);
  next('lounge.updates[4].title+=" (완료)"');
  assert.deepEqual(unread(next),['updates']);
  next('markNewsRead("updates");lounge.updates.unshift({...lounge.updates[0],id:"99999999999"})');
  assert.deepEqual(unread(next),['updates']);
  next('markNewsRead("updates");lounge.note.points[0]+=" 수정"');
  assert.deepEqual(unread(next),['note']);
  next('markNewsRead("note");lounge.patch.id="77777777"');
  assert.deepEqual(unread(next),['patch']);
  next('markNewsRead("patch");lounge.patch.related=[lounge.updates[2]]');
  assert.deepEqual(unread(next),['patch']);
  const blocked=()=>{throw Error('storage blocked');};
  const offline=start({getItem:blocked,setItem:blocked,removeItem:blocked});
  offline('markNewsRead("updates")');
  assert.deepEqual(unread(offline),['note','patch']);
}
newsBadges();

function letterSync(){
  const data=new Map();
  const storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
  const check=setup(storage);
  const original=check('catalog.letters');
  const lines=Array.from(original,g=>({line:[{text:g.sourceName||g.title,href:g.url}]}));
  const post={no:'3877086',blocks:lines};
  const apply=check('window.syncLetterIndex');
  const rows=check('collections.get("treasure").rows');
  assert.equal(apply(post),false);
  // The original sometimes breaks one name across two styled anchors.
  const split=lines.find(b=>b.line[0].text==='바리에');
  split.line=['바','리에'].map(text=>({text,href:split.line[0].href}));
  assert.equal(apply(post),false);
  assert.equal(rows.length,original.length);
  assert.deepEqual(linked(check('results("비비* 편지")')),['letter-139']);
  const added={line:[
    {text:'테스트별',href:'https://youtu.be/abcdefghijk?t=1m12s&si=share'},
    {text:' / '},{text:'다른표기',href:'https://www.youtube.com/watch?v=abcdefghijk&t=72s'},
    {text:'테스트별*',href:'https://m.dcinside.com/board/rollthechess/9999001'},
    {text:'외부',href:'https://youtu.be.example.org/abcdefghijk'},
    {text:'다른갤',href:'https://m.dcinside.com/board/other/123'},
    {text:'<태그>',href:'https://youtu.be/aaaaaaaaaaa'},
    {text:'기록소',href:'https://gall.dcinside.com/rollthechess/3825523'}
  ]};
  assert.equal(apply({no:'3877086',blocks:[added]}),false);
  assert.equal(apply({no:'123',blocks:[...lines,added]}),false);
  lines.push(added);
  const marie=lines.find(b=>b.line[0].text==='마리');
  marie.line[0].href='https://youtu.be/-jF_qVf7UvA?t=271';
  assert.ok(apply(post));
  assert.equal(apply(post),false);
  assert.equal(rows.length,original.length+2);
  const [video,dc]=rows;
  assert.equal(video.summary,'영상 1:12부터');
  assert.match(dc.url,/rollthechess&no=9999001$/);
  assert.equal(check('byId.get("letter-005").summary'),'영상 4:31부터');
  assert.deepEqual(linked(check('results("테스트별 편지")')),[video.id,dc.id]);
  const ids=JSON.stringify([video.id,dc.id,'letter-005']);
  data.set(check('key'),ids);data.set(check('historyKey'),ids);
  const cold=setup(storage);
  assert.equal(cold('collections.get("treasure").rows.length'),original.length+2);
  assert.match(cold('bookmarkPage()'),/영상 4:31부터/);
  assert.match(cold('bookmarkPage()'),/abcdefghijk&amp;t=72s/);
  assert.deepEqual(Array.from(cold('recent')),JSON.parse(ids));
  assert.equal(cold('window.syncLetterIndex')({no:'3877086',blocks:[]}),false);
}
letterSync();

feedback().then(()=>console.log('목차·검색·책갈피·공식 소식 읽음 표시, 터치, 호버, 새 탭 및 저장 차단 시 모션 설정, 테이프 고정과 착지 위치, 전환 중단 검사 통과'))
  .catch(error=>{console.error(error);process.exitCode=1;});

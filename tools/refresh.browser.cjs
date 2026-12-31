'use strict';
// Run with Node, playwright-core and Chrome. A real HTTP cache is essential:
// Playwright route interception disables it, so serve two releases on loopback.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
const files=new Map(['index.html','crayon.svg','app.js','pickup-races.js','apostles.js','agenda.js','agenda.css','styles.css','catalog.js','quick-book.js','reader.js','reader.css','boss.css','guide-scenes.js','guide-scenes.css',
  'butter.js','effects.js','analytics.js','mobile.css','desktop-home.css','directory.css','theme.css','record/card.js','record/card.css','update-worker.js',
  'party/index.html','party/intro.js','party/intro.css','party/style.css','party/scan.css'].map(name=>[name,fs.readFileSync(path.join(root,name),'utf8')]));

test('재접속 시 새 버전 적용, 변경 없는 파일 재사용, 읽는 중에는 갱신 보류',async t=>{
  let release=1,validated=false,documentChecks=0;
  const art=new Map(['effects.wav','art/invasion-party.webp','art/cover.webp','art/archive.webp','art/trickcal-logo.webp','art/butter/crayon.webp','art/welcome.webp','art/tools.webp','art/lab.webp',...['shortcuts','pickups','bosses','guides','scenes','board'].flatMap(dir=>
    fs.readdirSync(path.join(root,'art',dir)).filter(n=>/\.(?:jpg|webp|png|mp4)$/.test(n)).map(n=>'art/'+dir+'/'+n)
  )].map(name=>[name,fs.readFileSync(path.join(root,name))]));
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const requestPath=url.pathname.replace(/^\/guide\//,'');
    const name=requestPath==='party/'?'party/index.html':requestPath||'index.html';
    if(name.startsWith('party/')&&!files.has(name)&&/^party\/(?:art\/[\w-]+\.webp|[\w-]+\.js)$/.test(name)){
      const file=path.join(root,name);
      if(fs.existsSync(file)){
        res.writeHead(200,{'Content-Type':name.endsWith('.js')?'text/javascript; charset=utf-8':'image/webp'}).end(fs.readFileSync(file));return;
      }
    }
    if(art.has(name)){
      const type={'.wav':'audio/wav','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.mp4':'video/mp4'}[path.extname(name)];
      res.writeHead(200,{'Content-Type':type}).end(art.get(name));return;
    }
    if(!files.has(name)){res.writeHead(404).end();return;}
    if(name==='index.html')documentChecks++;
    let body=files.get(name);
    if(name==='index.html')body=body.replace(/app\.js\?v=\d+/,'app.js?v='+release);
    if(name==='app.js')body+='\ndocument.body.dataset.testRelease="'+release+'";';
    const tag='"'+(name==='index.html'||name==='app.js'?release:0)+'"';
    res.setHeader('Cache-Control','public, max-age=600');
    res.setHeader('ETag',tag);
    if(req.headers['if-none-match']===tag){
      if(name==='catalog.js')validated=true;
      res.writeHead(304).end();return;
    }
    const type=name.endsWith('.svg')?'image/svg+xml':name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html';
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(body);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const home='http://127.0.0.1:'+server.address().port+'/guide/#home';
  const browser=await chromium.launch({channel:'chrome',headless:true,
    args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--no-proxy-server']});
  t.after(()=>browser.close());
  await t.test('첫 침략 6인팟 진입, 건너뛰기, 뒤로가기, 동작 줄이기',async t=>{
    const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
    t.after(()=>mobile.close());
    mobile.setDefaultTimeout(6000);
    const tab=await mobile.newPage(),partyURL=new URL('party/?v=4',home).href;
    const link=tab.locator('.party-shortcut'),scene=tab.locator('dialog.party-rush[open]');
    async function expectScene(){
      await scene.waitFor();
      await tab.waitForFunction(()=>{
        const layer=document.querySelector('dialog.party-rush[open]');
        return layer&&Number(getComputedStyle(layer).opacity)>.7&&layer.querySelector('img').naturalWidth>0;
      });
      assert.equal(tab.url(),home);
      assert.equal((await scene.innerText()).trim(),'');
      assert.equal(await scene.locator('.rush-stars,.rush-shine,.rush-type').count(),0);
    }
    async function expectBuilder(){
      await tab.waitForURL(partyURL,{waitUntil:'domcontentloaded'});
      await tab.locator('h1').waitFor();
      assert.equal(await tab.locator('.party-rush,#party-replay').count(),0);
    }
    await tab.goto(home);
    await tab.evaluate(()=>{
      document.querySelector('.rush-stage').addEventListener('animationend',e=>{
        if(e.animationName==='rush-open')sessionStorage.setItem('partyEndedAt',location.href);
      });
    });
    await link.tap();
    await expectScene();
    await expectBuilder();
    assert.equal(await tab.evaluate(()=>sessionStorage.getItem('partyEndedAt')),home);
    await tab.goBack();
    await link.waitFor();
    assert.equal(tab.url(),home);
    assert.equal(await scene.count(),0);
    await tab.setViewportSize({width:1440,height:900});
    for(const reducedMotion of ['no-preference','reduce']){
      await tab.emulateMedia({reducedMotion});
      await link.click();
      await expectScene();
      if(reducedMotion==='reduce')await tab.keyboard.press('Escape');
      else await scene.locator('button').click();
      await expectBuilder();
      await tab.goBack();
      await link.waitFor();
      assert.equal(await scene.count(),0);
    }
    // Turning off automatic scenes must preserve the native link.
    for(const width of [390,1440]){
      await tab.setViewportSize({width,height:844});
      if(width===1440)await tab.locator('#motion').click();
      assert.equal(await link.evaluate(a=>{
        let native;
        window.addEventListener('click',e=>{
          native=!e.defaultPrevented&&!document.querySelector('.party-rush[open]');
          e.preventDefault();
        },{once:true});
        a.click();
        return native;
      }),true);
    }
    await link.click();
    await expectBuilder();
    await tab.reload();
    await expectBuilder();
  });
  const context=await browser.newContext();
  context.setDefaultTimeout(6000);
  const first=await context.newPage();
  await first.emulateMedia({colorScheme:'dark'});
  await first.goto(home);
  const palette=tab=>tab.locator('html').getAttribute('data-theme');
  assert.equal(await palette(first),'dark');
  assert.equal(await first.locator('html').evaluate(el=>getComputedStyle(el).colorScheme),'dark');
  const sound=first.getByRole('button',{name:'효과음',exact:true});
  assert.equal(await sound.getAttribute('aria-pressed'),'true');
  await sound.click();
  assert.equal(await sound.getAttribute('aria-pressed'),'false');
  await first.getByRole('button',{name:'라이트 모드로 전환'}).click();
  assert.equal(await palette(first),'light');
  await first.waitForFunction(()=>navigator.serviceWorker.controller||
    navigator.serviceWorker.getRegistration().then(r=>r?.active?.state==='activated'));
  // The countdown follows Korean dates, including in a tab left open at midnight.
  const lunch=first.locator('.lunch-note');
  await lunch.locator('summary').click();
  for(const [time,count,status,start,bingo] of [
    ['2026-11-30T14:59:59Z','D-1','준비 전','2026-12-01','2026-12-31'],
    ['2026-11-30T15:00:00Z','D-30','오늘부터','2026-12-01','2026-12-31'],
    ['2026-12-26T13:00:00Z','D-5','준비 중','2026-12-01','2026-12-31'],
    ['2026-12-31T14:59:59Z','D-DAY','당일','2026-12-01','2026-12-31'],
    ['2026-12-31T15:00:00Z','D-60','준비 전','2027-03-02','2027-04-01'],
    ['2027-03-31T15:00:00Z','D-DAY','당일','2027-03-02','2027-04-01'],
    ['2027-04-01T15:00:00Z','D-60','준비 전','2027-06-01','2027-07-01']
  ]){
    await first.clock.setFixedTime(new Date(time));
    await first.evaluate(()=>window.guideAgenda.update([]));
    assert.equal(await lunch.locator('strong').innerText(),count);
    assert.equal(await lunch.locator('em').innerText(),status);
    assert.deepEqual(await lunch.locator('time').evaluateAll(nodes=>nodes.map(n=>n.dateTime)),[start,bingo]);
    assert.ok(await lunch.locator('a[data-guide="lunch"]').isVisible());
  }
  await lunch.locator('summary').click();
  // The desktop banner cycles between pickups above a persistent calendar link.
  await first.clock.setFixedTime(new Date('2026-12-25T20:00:00+09:00'));
  await first.evaluate(()=>window.guideAgenda.update([]));
  const friends=first.locator('.butter-stage .crayon-friends');
  await friends.waitFor({state:'visible'});
  assert.equal(await friends.locator('span').count(),3);
  await friends.evaluate(async row=>{
    const sheet=new Image();
    sheet.src=getComputedStyle(row.firstElementChild).backgroundImage.split('"')[1];
    await sheet.decode();
    if(sheet.naturalWidth!==3*sheet.naturalHeight)throw Error('Expected three crayon portraits');
  });
  assert.ok(await friends.evaluate(row=>{
    const canvas=row.parentElement.querySelector('canvas');
    return row.parentElement.clientHeight-row.offsetHeight>=140&&
      (canvas.hidden||canvas.getBoundingClientRect().top>=row.getBoundingClientRect().bottom-1);
  }));
  const banner=first.locator('.home-feed .lobby');
  assert.ok(await first.locator('#mobile-agenda').isHidden());
  assert.equal(await banner.locator('.lobby-options button').count(),2);
  assert.equal(await banner.locator('.lobby-art img').count(),1);
  const scene=async (banner,race,file)=>{
    assert.equal(await banner.getAttribute('data-race'),race);
    const src=await banner.evaluate(el=>getComputedStyle(el,'::before').backgroundImage);
    assert.ok(src.includes('/art/pickups/'+file),src);
    await banner.evaluate(async (el,file)=>{
      const img=new Image();img.src='./art/pickups/'+file;await img.decode();
    },file);
  };
  await scene(banner,'미스틱','moon.jpg');
  const checkEpithet=async label=>{
    assert.equal(await label.textContent(),'(맛들림)');
    assert.ok(await label.evaluate(el=>parseFloat(getComputedStyle(el).paddingInlineStart)>=3));
  };
  await checkEpithet(banner.locator('.ag-epithet'));
  await banner.locator('.lobby-page').click();
  await scene(banner,'요정','fairy.jpg');
  assert.equal(await banner.locator('.lobby-art img').count(),5);
  assert.ok(await first.locator('.ag-foot').isVisible());
  await banner.locator('.lobby-deadline').click();
  assert.match(await first.locator('#agenda .ag-item:focus').innerText(),/클로에/);
  await first.locator('#agenda [data-close]').click();
  await first.evaluate(()=>window.guideAgenda.update([{
    id:'123',pick:true,title:'더블 픽업',members:['클로에','바롱'],start:'2026-12-25T10:00',end:'2026-12-31T10:59'
  }]));
  assert.equal(await banner.locator('.lobby-options button').count(),3);
  await banner.locator('[data-pick="123"]').click();
  assert.equal(await banner.getAttribute('data-mode'),'double');
  assert.equal(await banner.locator('.lobby-art img').count(),2);
  await scene(banner,'요정','fairy.jpg');
  await first.locator('.ag-foot').click();
  assert.equal(await first.locator('#agenda .ag-item[data-agenda-item^="123-"]').count(),1);
  await first.locator('#agenda [data-close]').click();
  await first.clock.setFixedTime(new Date('2030-12-31T10:59:59+09:00'));
  // The featured apostle can differ from the first name. Keep variants distinct.
  await first.evaluate(()=>window.guideAgenda.update(['요미','비비 (신성)','비비','미등록'].map((name,i)=>({
    id:String(i+1),pick:true,title:name,members:['클로에',name],featured:name,
    start:'2030-12-24T13:00',end:'2030-12-31T10:59'
  }))));
  for(const [id,race,file] of [['1','미스틱','moon.jpg'],['2','미스틱','moon.jpg'],['3','용족','dragon.jpg']]){
    await banner.locator('[data-pick="'+id+'"]').click();
    await scene(banner,race,file);
  }
  await banner.locator('[data-pick="4"]').click();
  assert.equal(await banner.evaluate(el=>getComputedStyle(el,'::before').backgroundImage),'none');
  await first.evaluate(()=>window.guideAgenda.update([
    {id:'1',pick:true,title:'모집',start:'2030-12-24T13:00',end:'2030-12-31T10:59'}
  ]));
  await first.locator('#content .ag-ticket').waitFor();
  release++;
  const page=await context.newPage();
  await page.emulateMedia({colorScheme:'dark'});
  let loads=0;
  page.on('load',()=>loads++);
  await page.goto(home);
  // An explicit selection wins over the OS, even on a fresh visit.
  assert.equal(await palette(page),'light');
  const restoredSound=page.locator('#sound-toggle');
  assert.equal(await restoredSound.getAttribute('aria-pressed'),'false');
  await restoredSound.click();
  assert.equal(await restoredSound.getAttribute('aria-pressed'),'true');
  await page.locator('.record-toggle').waitFor();
  assert.equal(await page.locator('body').getAttribute('data-test-release'),'2');
  assert.equal(loads,1);
  assert.ok(validated);
  assert.equal(await page.locator('#site-update').count(),0);
  release++;
  const beforeSearch=documentChecks;
  await page.locator('#query').fill('리세');
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  assert.equal(await page.locator('#query').inputValue(),'리세');
  // Check actual samples after gain, including navigation to an internal route.
  await page.evaluate(()=>{
    const connect=GainNode.prototype.connect;
    GainNode.prototype.connect=function(target,...args){
      if(target===this.context.destination){
        delete GainNode.prototype.connect;
        const meter=this.context.createAnalyser();
        meter.fftSize=32768;
        connect.call(this,meter);
        const samples=new Float32Array(meter.fftSize);
        window.menuTapAudible=()=>{
          meter.getFloatTimeDomainData(samples);
          return samples.some(v=>Math.abs(v)>.12);
        };
      }
      return connect.call(this,target,...args);
    };
  });
  await page.locator('#tabs a[href="#all"]').click();
  await page.waitForFunction(()=>window.menuTapAudible?.());
  await page.locator('.guide-covers').waitFor();
  assert.equal(documentChecks,beforeSearch);
  await page.locator('.expanded [data-cover=contents]').click();
  await page.locator('.activity-list [data-topic=garden]').click();
  await page.waitForURL(/#all\/contents\/garden$/);
  assert.deepEqual(await page.locator('#content .activity-list [data-guide]').evaluateAll(rows=>rows.map(a=>a.dataset.guide)),['garden','upgrade']);
  await page.locator('#content [data-cover=contents][aria-current]').click();
  await page.locator('#content .guide-covers.expanded').waitFor();
  // Require a moving frame from a fresh player each time, not just the
  // presence of a transient overlay (which may be the fallback cover).
  const expectCutIn=async (tab,width,total=4)=>{
    await tab.waitForFunction(w=>{
      const video=document.querySelector('.boss-hit.playing video');
      return video?.videoWidth===w&&video.muted&&video.playsInline&&video.currentTime>.06&&video.currentTime<.8;
    },width);
    await tab.locator('.boss-hit').waitFor({state:'detached'});
    assert.equal(await tab.locator('.pve-page .boss-line').count(),total);
    assert.ok(await tab.locator('.book').isVisible());
  };
  for(const [id,effect] of [['newbie','photo'],['advanced','prism'],['common','theater'],['archive','archive-scene']]){
    const cover=page.locator('.expanded [data-cover='+id+']');
    const scene=page.locator('.study-curtain.'+effect);
    for(const replay of [false,true]){
      await (replay?page.locator('.film-play'):cover).click();
      await scene.waitFor();
      if(id!=='common'){
        await page.waitForFunction(()=>{
          const v=document.querySelector('.study-curtain video');
          return v?.muted&&v.playsInline&&v.videoWidth>0&&v.currentTime>.06;
        });
      }
      await scene.waitFor({state:'detached'});
      assert.equal(new URL(page.url()).hash,'#all/'+id);
      await page.locator('[data-film='+id+']').waitFor();
    }
    await page.goBack();
    await cover.waitFor();
  }
  const entry=page.locator('[data-cover=pve][href="#all/pve"]');
  await entry.click();
  await expectCutIn(page,1248);
  await page.goBack();
  // The desktop ribbon controls deliberate cover clicks, including re-entry.
  await page.emulateMedia({reducedMotion:'reduce'});
  await entry.click();
  await expectCutIn(page,1248);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('.compact [data-cover=advanced]').click();
  await page.locator('[data-film=advanced]').waitFor();
  await page.locator('.study-curtain').waitFor({state:'detached'});
  await page.locator('.compact [data-cover=pve][href="#all/pve"]').click();
  await expectCutIn(page,1248);
  await page.locator('.pve-modes a[href$=clash2]').click();
  await page.locator('.clash2-picks').waitFor();
  assert.equal(await page.locator('.pve-page .boss-line').count(),7);
  await page.locator('.clash2-picks a[href$=youngchun]').click();
  await page.locator('.pve-page[data-section=youngchun] .clasp-replay').click();
  await expectCutIn(page,1248,3);
  assert.equal(new URL(page.url()).hash,'#all/pve/clash2/youngchun');
  await page.locator('#tabs a[href="#home"]').click();
  await page.locator('body[data-test-release="3"] .record-toggle').waitFor();
  await page.waitForLoadState('load');
  assert.equal(loads,2);
  assert.equal(page.url(),home);

  // Without service workers, an old cached document must still update itself.
  const mobile=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:820},hasTouch:true});
  mobile.setDefaultTimeout(6000);
  const saved=await mobile.newPage();
  await saved.goto(home);
  await saved.locator('body[data-test-release="3"] .record-toggle').waitFor();
  await saved.close();
  release++;
  const returned=await mobile.newPage();
  await returned.goto(home,{waitUntil:'commit'});
  await returned.locator('body[data-test-release="4"] .record-toggle').waitFor();
  assert.equal(returned.url(),home);
  assert.ok(await returned.locator('#home-news .patch').isVisible());
  assert.equal(await returned.locator('.record-picked:visible').count(),3);
  assert.equal(await returned.locator('.record-trigger').getAttribute('aria-expanded'),'false');
  const rect=selector=>returned.locator(selector).boundingBox();
  const feed=await rect('.home-feed'),tools=await rect('.quick-links'),bar=await rect('#tabs');
  assert.ok((await rect('.lobby')).y<tools.y && tools.y+tools.height<=feed.y);
  const reminder=await rect('.lunch-note');
  assert.ok(reminder.y+reminder.height<=bar.y && reminder.y+reminder.height<=feed.y);
  assert.equal(bar.y+bar.height,returned.viewportSize().height);
  const rings=await rect('.book .rings');
  assert.ok(rings && rings.width>0 && rings.x+rings.width<=tools.x);
  assert.equal(await returned.locator('.quick-links a[target="_blank"]').count(),4);
  assert.equal(await returned.locator('.quick-links .quick-stars img').count(),2);

  // Test the same pickup art, date cutoff and source links that the mobile home uses.
  await returned.clock.setFixedTime(new Date('2026-12-25T20:00:00+09:00'));
  await returned.emulateMedia({reducedMotion:'no-preference'});
  await returned.evaluate(()=>{
    window.motionLog=[];
    document.addEventListener('animationstart',e=>window.motionLog.push(e.animationName));
  });
  await returned.evaluate(()=>window.guideAgenda.update([]));
  // Toggle in place. The order and destination change only on the next visit.
  const ids=()=>returned.locator('.pin .ribbon').evaluateAll(nodes=>nodes.map(n=>n.dataset.id));
  const suggestions=await ids();
  assert.equal(new Set(suggestions).size,3);
  const shelfLink=returned.locator('.pin-shelf .shelf-head a');
  assert.equal(await shelfLink.getAttribute('href'),'#all');
  const savedFirst=[];
  for(const i of [2,0,1]){
    const next=returned.locator('.pin .ribbon').nth(i);
    savedFirst.unshift(await next.getAttribute('data-id'));
    await next.tap();
    assert.deepEqual(await ids(),suggestions);
    assert.equal(await shelfLink.getAttribute('href'),'#all');
    assert.equal(await next.getAttribute('aria-pressed'),'true');
    assert.match(await next.getAttribute('aria-label'),/해제$/);
    assert.equal(await returned.locator('#count').innerText(),String(savedFirst.length));
  }
  await returned.locator('#tabs a[href="#saved"]').tap();
  await returned.locator('.history-settings').waitFor();
  assert.ok(await returned.locator('#mobile-agenda').isHidden());
  if(await returned.evaluate(()=>!!document.startViewTransition)){
    await returned.waitForFunction(()=>window.motionLog.includes('leaf-turn'));
    await returned.waitForFunction(()=>!document.documentElement.dataset.pageTurn);
  }
  assert.ok(await returned.locator('#tabs').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
  assert.deepEqual(await returned.locator('#content .save').evaluateAll(nodes=>nodes.map(n=>n.dataset.id)),savedFirst);
  assert.ok(await returned.locator('.history-settings').evaluate(el=>el.previousElementSibling.matches('.result')));
  await returned.locator('#tabs a[href="#home"]').tap();
  await shelfLink.waitFor();
  assert.deepEqual(await ids(),savedFirst);
  assert.equal(await shelfLink.getAttribute('href'),'#saved');
  for(let i=0;i<3;i++){
    await returned.locator('.pin .ribbon[aria-pressed=true]').first().tap();
    assert.deepEqual(await ids(),savedFirst);
  }
  assert.ok(await returned.locator('#count').isHidden());
  for(const [revised,visible] of [['2026-12-19',true],['2026-12-18',false],['2026-12-26',false]]){
    await returned.evaluate(revised=>window.applyGuideRevisions(
      new Map([['4036911',{id:'elief'}]]),{4036911:{no:'4036911',revised}}),revised);
    assert.equal(await returned.locator('.pin time[data-revision=elief]').isVisible(),visible);
  }

  // Search a pickup by member, open its row, and jump to both record views.
  await returned.locator('#mobile-search').tap();
  assert.ok(await returned.locator('#theme-toggle').isHidden());
  assert.ok(await returned.locator('#sound-toggle').isHidden());
  assert.ok(await returned.locator('#mobile-agenda').isHidden());
  const query=returned.locator('#query');
  for(const [term,id] of [['ㄹㅅ','macro'],['ㅍㅋㅈ','package'],['음취표','food-web'],['트릭컬도우미','helper'],['패계','package']]){
    await query.fill(term);
    assert.ok(await returned.locator('[data-guide="'+id+'"]').first().isVisible(),term);
    assert.equal(await returned.locator('[data-schedule]').count(),0,term);
  }
  await query.fill('픽업');
  assert.equal(await returned.locator('[data-schedule]').count(),2);
  await query.fill('크레페픽업');
  assert.equal(await returned.locator('[data-schedule]').count(),1);
  await query.fill('클로에픽업');
  await returned.locator('[data-schedule]').tap();
  assert.match(await returned.locator('#agenda .ag-item:focus').innerText(),/클로에/);
  await returned.locator('#agenda [data-close]').tap();
  await query.fill('패치노트');
  assert.equal(await returned.locator('a.feature-news').getAttribute('target'),'_blank');
  for(const [term,view] of [['인기 조합','team'],['픽률','rates']]){
    if(view==='rates')await returned.locator('#mobile-search').tap();
    await query.fill(term);
    await returned.locator('[data-home-record="'+view+'"]').tap();
    await returned.locator('.record-trigger[aria-expanded="'+(view==='team')+'"]').waitFor();
  }
  await returned.evaluate(()=>scrollTo(0,0));
  const mobileSizes=[[320,675],[360,640],[370,675],[390,810],[360,740],[390,844],[430,932]];
  await returned.getByRole('heading',{name:'트릭컬 갤러리 공략 모음',exact:true}).locator('img').evaluate(img=>img.decode());
  for(const [width,height] of mobileSizes){
    await returned.setViewportSize({width,height});
    await returned.locator('.lobby-art img').evaluate(img=>img.decode());
    const title=await rect('.lobby h1'),options=await rect('.lobby-options'),buttons=await rect('.quick-links');
    assert.ok(title.y>0 && options.y+options.height<=buttons.y);
    assert.ok(title.y+title.height<=(await rect('.lobby-label')).y);
    const starter=await rect('.starter'),shelf=await rect('.pin-shelf'),note=await rect('.lunch-note');
    assert.ok(options.y+options.height<=starter.y);
    assert.ok(starter.y+starter.height<=buttons.y && buttons.y+buttons.height<=shelf.y);
    const cards=await returned.locator('.pin-shelf .pin').evaluateAll(pins=>pins.map(pin=>{
      const art=pin.querySelector('.pin-image').getBoundingClientRect();
      const title=pin.querySelector('strong');
      const ribbon=pin.querySelector('.ribbon').getBoundingClientRect();
      return {left:art.left,right:art.right,top:art.top,clear:ribbon.bottom<=title.getBoundingClientRect().top,
        fits:title.scrollWidth<=title.clientWidth+1};
    }));
    assert.equal(cards.length,3);
    assert.ok(cards.every((card,i)=>card.fits && card.clear && Math.abs(card.top-cards[0].top)<1 &&
      (!i || cards[i-1].right<card.left)));
    assert.ok(shelf.y+shelf.height<=note.y && note.y+note.height<=(await rect('#tabs')).y);
    for(const warning of await returned.locator('.pin .mark-caution').all()){
      const pin=warning.locator('xpath=ancestor::article[1]');
      const badge=await warning.boundingBox(),art=await pin.locator('.pin-image').boundingBox();
      const bookmark=await pin.locator('.ribbon').boundingBox();
      assert.match(await warning.textContent(),/주의/);
      assert.ok(Math.abs(badge.x-art.x)<6 && Math.abs(badge.y-art.y)<6);
      assert.ok(badge.x+badge.width<bookmark.x && badge.y+badge.height<art.y+art.height);
    }
    assert.equal(await returned.locator('.lunch-clock strong').innerText(),'D-6');
    assert.ok((await rect('.home-feed')).y>=note.y+note.height);
    const news=await rect('#home-news'),stats=await rect('#home-stats .record-review');
    assert.equal(Math.round(stats.y-news.y-news.height),17);
    // The feed follows recommendations. The last row must clear the fixed tabs on scroll.
    assert.ok(await returned.evaluate(()=>{
      const bottom=document.querySelector('.record-review').getBoundingClientRect().bottom+scrollY;
      const tabs=document.querySelector('#tabs').getBoundingClientRect();
      return bottom<=document.documentElement.scrollHeight-tabs.height;
    }));
    assert.equal(await returned.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.ok(await returned.locator('#mobile-search').isVisible());
    const calendar=await rect('#mobile-agenda'),sound=await rect('#sound-toggle'),theme=await rect('#theme-toggle');
    assert.ok(calendar.x>title.x+title.width && calendar.x+calendar.width<=sound.x);
    assert.ok(sound.x+sound.width<=theme.x);
    assert.ok(theme.x+theme.width<=(await rect('#mobile-search')).x);
  }
  assert.match(await returned.locator('.lobby-label').innerText(),/D-6/);
  const portraits=()=>returned.locator('.lobby-art img').evaluateAll(async imgs=>{
    await Promise.all(imgs.map(img=>img.decode()));
    return imgs.map(img=>img.dataset.portrait);
  });
  await checkEpithet(returned.locator('.lobby-deadline .ag-epithet'));
  assert.deepEqual(await portraits(),['crepe']);
  const portrait=await rect('.lobby-art img');
  await returned.getByRole('button',{name:'다크 모드로 전환'}).tap();
  assert.equal(await palette(returned),'dark');
  assert.deepEqual(await rect('.lobby-art img'),portrait);
  // Returning to the top can precede the address bar expanding again.
  for(const [width,height] of [[360,710],[390,780]]){
    await returned.setViewportSize({width,height});
    await returned.evaluate(()=>scrollTo(0,0));
    const banner=await rect('.ag-home'),crepe=await rect('.lobby-art img');
    await returned.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
    assert.ok(await returned.evaluate(()=>scrollY>0));
    await returned.setViewportSize({width,height:height+70});
    await returned.evaluate(()=>scrollTo(0,0));
    assert.deepEqual(await rect('.ag-home'),banner);
    assert.deepEqual(await rect('.lobby-art img'),crepe);
  }
  await returned.getByRole('button',{name:'라이트 모드로 전환'}).tap();
  assert.equal(await palette(returned),'light');
  await scene(returned.locator('.lobby'),'미스틱','moon.jpg');
  assert.equal(await returned.locator('.lobby-options button').count(),2);
  assert.match(await returned.locator('.lobby-page').innerText(),/1\s*\/\s*2/);
  await returned.locator('.lobby-art').tap();
  await returned.waitForFunction(()=>window.motionLog.includes('pickup-enter')&&window.motionLog.includes('pickup-scene'));
  assert.equal(await returned.locator('.butter-stage canvas').count(),0);
  assert.equal(await returned.locator('.crayon-friends').count(),0);
  await scene(returned.locator('.lobby'),'요정','fairy.jpg');
  assert.match(await returned.locator('.lobby-deadline strong').innerText(),/클로에\s*외 4명/);
  assert.deepEqual(await portraits(),['sparrow','barong','miro','rone-mayor','chloe']);
  await returned.locator('.lobby-member[data-member="로네(시장)"]').tap();
  assert.equal(await returned.locator('.lobby-group').getAttribute('data-name'),'로네(시장)');
  await returned.locator('.lobby-deadline').tap();
  assert.match(await returned.locator('#agenda .ag-item:focus').innerText(),/클로에/);
  await returned.locator('#agenda [data-close]').tap();
  await returned.locator('#mobile-agenda').tap();
  assert.ok(await returned.locator('#agenda[open] [data-filter=all][aria-pressed=true]').isVisible());
  assert.equal(await returned.locator('#agenda [data-date][aria-pressed=true]').count(),0);
  assert.ok(await returned.locator('#agenda .ag-type-0').count()>0);
  assert.ok(await returned.locator('#agenda .ag-type-2').count()>0);
  await returned.locator('#agenda [data-close]').tap();
  assert.equal(await returned.locator('.lobby').getAttribute('data-mode'),'group');
  for(const [width,height] of mobileSizes){
    await returned.setViewportSize({width,height});
    const portrait=await rect('.lobby-lead'),search=await rect('#mobile-search'),group=await rect('.lobby-group');
    assert.ok(portrait.y>=search.y+search.height && portrait.x+portrait.width>=width-1);
    assert.ok(group.x>=120 && group.x<portrait.x && group.y>=0);
    assert.ok(group.x+group.width<=portrait.x+1);
    assert.ok(await returned.locator('.lobby-options').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const step=await rect('.lobby-page');
    assert.ok(step.x+step.width<=group.x);
  }
  await returned.locator('.lobby-page').tap();
  assert.deepEqual(await portraits(),['crepe']);
  await returned.locator('.lobby-art').tap();
  // A separate two-character banner can end at exactly the same minute.
  await returned.evaluate(()=>window.guideAgenda.update([{
    id:'123',pick:true,title:'더블 픽업',members:['클로에','바롱'],start:'2026-12-25T10:00',end:'2026-12-31T10:59'
  }]));
  assert.equal(await returned.locator('.lobby-options button').count(),3);
  await returned.locator('.lobby-options [data-pick="123"]').tap();
  assert.match(await returned.locator('.lobby-label').innerText(),/더블 픽업/);
  const pair=returned.locator('.lobby-deadline .ag-pair');
  assert.equal(await pair.textContent(),'클로에 · 바롱');
  assert.ok(await pair.evaluate(el=>el.firstElementChild.offsetTop===el.lastElementChild.offsetTop));
  assert.deepEqual(await portraits(),['barong','chloe']);
  for(const [width,height] of mobileSizes){
    await returned.setViewportSize({width,height});
    const left=await rect('.lobby-art img:first-child'),right=await rect('.lobby-art img:last-child');
    assert.ok(await returned.locator('.lobby-options').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(left.x<right.x && right.x+right.width>=width-1);
    assert.ok(Math.abs(left.width-right.width)<right.width*.1);
  }
  // Long variants must stay intact, above the notebook binding and clear of the artwork.
  for(const members of [['크레페(맛들림)','에르핀(왕도)'],['크레페(맛들림)','바롱','미로','스패럿','로네(시장)']]){
    await returned.evaluate(names=>window.guideAgenda.update([{
      id:'123',pick:true,title:'픽업',members:names,start:'2026-12-25T10:00',end:'2026-12-31T10:59'
    }]),members);
    for(const [width,height] of [...mobileSizes,[475,700]]){
      await returned.setViewportSize({width,height});
      const title=returned.locator('.lobby-deadline strong');
      assert.equal(await title.textContent(),members.length===2?members.join(' · '):members[0]+' 외 4명');
      assert.ok(await title.evaluate(el=>{
        const line=el.querySelector('.ag-pair')||el;
        const art=document.querySelector('.lobby-art').getBoundingClientRect();
        return line.scrollWidth<=line.clientWidth && [...line.children].every(node=>node.getBoundingClientRect().right<art.left);
      }));
      const pick=await rect('.lobby-options [aria-pressed=true]');
      assert.ok(pick.y+pick.height<=(await rect('.ag-home')).height-4,`${width}×${height} ${members[0]} 버튼 하단 ${pick.y+pick.height}px`);
    }
  }
  await returned.setViewportSize({width:390,height:810});
  await returned.evaluate(()=>window.guideAgenda.update([]));
  assert.equal(await returned.locator('#agenda').isVisible(),false);
  await returned.locator('.lobby-options button').first().tap();
  assert.match(await returned.locator('.lobby-deadline strong').innerText(),/크레페/);
  await returned.locator('.lobby-deadline').tap();
  assert.ok(await returned.locator('#agenda').isVisible());
  await returned.locator('#agenda [data-close]').tap();
  await returned.locator('#tabs a[href="#official"]').tap();
  for(const icon of ['lounge','coupon']){
    const link=returned.locator('.channels .ch-'+icon);
    await link.waitFor();
    assert.equal(await link.getAttribute('target'),'_blank');
  }
  // Other pages still expose the original motion preference.
  await returned.locator('#tabs a[href="#all"]').tap();
  await returned.setViewportSize({width:360,height:680});
  await returned.locator('.guide-covers.expanded').waitFor();
  await returned.locator('.cover .game-title img').waitFor();
  const boss=returned.locator('.expanded [data-cover=pve]');
  await returned.waitForFunction(()=>!document.documentElement.dataset.pageTurn);
  const total=await returned.evaluate(()=>Object.values(catalog.pveMenus).flat().flatMap(group=>group.ids).filter(id=>byId.has(id)).length);
  assert.equal(await boss.locator('.cover-count').textContent(),total+'편');
  await boss.evaluate(a=>a.scrollIntoView({block:'center',behavior:'instant'}));
  const beforeBoss=await returned.evaluate(()=>scrollY);
  for(let visit=0;visit<2;visit++){
    await boss.tap();
    await expectCutIn(returned,672);
    await returned.goBack();
    await boss.waitFor();
    await returned.waitForFunction(y=>Math.abs(scrollY-y)<3,beforeBoss);
  }
  // The last pair stays clear of the fixed tab bar, even on short screens.
  await returned.evaluate(()=>scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
  const jump=await rect('.expanded [data-cover=external]');
  assert.ok(jump.y+jump.height<=(await rect('#tabs')).y);
  await returned.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  await returned.setViewportSize({width:390,height:810});
  for(const pressed of ['true','false']){
    assert.equal(await returned.locator('#motion').getAttribute('aria-pressed'),pressed);
    await returned.locator('#motion').tap();
    if(pressed==='true'){
      await returned.evaluate(()=>window.motionLog.length=0);
      await returned.locator('#tabs a[href="#home"]').tap();
      await returned.locator('.lobby-page').tap();
      assert.equal(await returned.locator('.lobby[data-slide]').count(),0);
      await returned.locator('#tabs a[href="#all"]').tap();
      await returned.locator('.guide-covers').waitFor();
      assert.deepEqual(await returned.evaluate(()=>window.motionLog),[]);
    }
  }
  await returned.locator('#tabs a[href="#home"]').tap();

  await returned.locator('.lobby-deadline').waitFor();
  // A cached page must roll over Korean deadlines even on a device in another timezone.
  await returned.clock.setFixedTime(new Date('2030-12-30T11:01:00+09:00'));
  await returned.evaluate(()=>window.guideAgenda.update([
    {id:'1',pick:true,title:'모집',start:'2030-12-24T13:00',end:'2030-12-31T10:59'},
    {id:'2',title:'새해 출석',start:'2030-12-30T04:00',end:'2031-01-01T03:59'}
  ]));
  assert.ok(await returned.locator('#content .lobby-deadline').isVisible());
  const countdown=returned.locator('.lobby-label .ag-tag');
  assert.equal(await countdown.innerText(),'23시간 59분');
  await returned.clock.setFixedTime(new Date('2030-12-31T10:59:59+09:00'));
  await returned.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  assert.equal(await countdown.innerText(),'1분');
  await returned.locator('#content .lobby-deadline').tap();
  await returned.locator('#agenda [data-filter="pick"]').tap();
  assert.equal(await returned.locator('.ag-item').count(),1);
  assert.equal(await returned.locator('.ag-item').getAttribute('target'),'_blank');
  await returned.clock.setFixedTime(new Date('2030-12-31T11:00:00+09:00'));
  await returned.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
  assert.equal(await returned.locator('.ag-item').count(),0);
  assert.equal(await returned.locator('.lobby').getAttribute('data-art'),'cover');
  assert.equal(await returned.locator('.lobby-options').count(),0);
  assert.match(await returned.locator('.lobby-deadline strong').innerText(),/새해 출석/);
  await returned.locator('#agenda [data-filter="all"]').tap();
  await returned.locator('#agenda [data-date="2031-01-01"]').tap();
  assert.equal(await returned.locator('.ag-item strong').innerText(),'새해 출석');
  await returned.locator('#agenda [data-close]').tap();

  await returned.locator('[data-lounge="note"]').tap();
  assert.ok(await returned.locator('#home-news .note').isVisible());
  assert.equal(await returned.locator('.record-picked:visible').count(),3);
  await returned.setViewportSize({width:320,height:640});
  await returned.evaluate(()=>window.scrollTo(0,0));
  await returned.locator('.record-trigger').tap();
  await returned.locator('.record-formation').waitFor();
  await returned.waitForFunction(()=>!document.querySelector('.record-drawer').getAnimations().length&&
    document.querySelector('.record-review').getBoundingClientRect().bottom<=document.querySelector('#tabs').getBoundingClientRect().top);
  assert.ok(await returned.locator('#home-news .note').isVisible());
  await returned.locator('.record-toggle').tap();
  await returned.setViewportSize({width:390,height:810});
  await returned.locator('.starter').tap();
  await returned.locator('.study-jump').waitFor();
  assert.equal(await returned.locator('.study-jump button').count(),8);
  assert.equal(await returned.locator('.study-tile').count(),21);
  assert.equal(await returned.locator('.study-tile a[href="#all/contents/garden"]').count(),1);
  assert.equal(await returned.locator('.study-tile .number').count(),14);
  assert.equal(await returned.locator('.study-jump button').nth(4).innerText(),'아티팩트 / 스펠');
  assert.equal(await returned.locator('#part-4 [data-guide=card-level]').count(),1);
  assert.equal(await returned.locator('.study-tile .paired-guide').count(),2);
  const macroActions=returned.locator('#part-0 .study-tile:first-child .paired-actions');
  assert.deepEqual(await macroActions.locator('a').evaluateAll(rows=>rows.map(a=>a.dataset.guide)),['macro','macro-helper']);
  assert.ok(await macroActions.evaluate(e=>e.scrollWidth<=e.clientWidth));
  const firstCard=await rect('#part-0 .study-tile:first-child'),second=await rect('#part-0 .study-tile:nth-child(2)');
  assert.ok(firstCard.x===second.x&&firstCard.width===second.width);
  assert.equal(Math.round(second.y-firstCard.y-firstCard.height),16);
  assert.equal(Math.round((await rect('#part-0 .study-tile:nth-child(3)')).y-second.y-second.height),16);
  await returned.locator('[data-jump="part-7"]').tap();
  await returned.locator('[data-jump="part-7"][aria-current]').waitFor();
  await returned.waitForFunction(()=>{
    const menu=document.querySelector('.study-jump').getBoundingClientRect();
    return Math.abs(document.querySelector('#part-7 h3').getBoundingClientRect().top-menu.bottom-30)<1;
  });
  await returned.locator('.mobile-back').tap();
  await returned.locator('.home-feed').waitFor();
  assert.equal(returned.url(),home);
  await returned.locator('#mobile-search').tap();
  await returned.locator('#query').fill('카드 뭐 업글하는지');
  const card=returned.locator('#content .result a[data-guide]').first();
  assert.equal(await card.getAttribute('data-guide'),'card-level');
  assert.match(await card.locator('.mark-caution').innerText(),/주의.*2026\.10\.11/);
  await returned.locator('#query').fill('리세');
  await returned.locator('.result').first().waitFor();
  await returned.locator('#mobile-search').tap();
  await returned.locator('.home-feed').waitFor();

  // The slim handset keeps the same margins in both palettes, including
  // on narrow devices and after a change in browser toolbar height.
  const handset=returned.locator('#phone');
  for(const color of ['light','dark']){
    if(await palette(returned)!==color)await returned.locator('#theme-toggle').tap();
    await returned.locator('#mobile-search').tap();
    await returned.locator('#phone-dock').tap();
    await handset.locator('.dialer').waitFor();
    await handset.evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished));});
    for(const [width,height] of [[320,640],[384,800],[384,870],[430,932]]){
      await returned.setViewportSize({width,height});
      assert.deepEqual(await rect('#phone'),{x:6,y:12,width:width-12,height:height-24});
      assert.equal((await rect('#phone-screen')).width,width-24);
      assert.ok(await handset.locator('.dialer').evaluate(el=>el.scrollWidth<=el.clientWidth));
    }
    assert.equal(await handset.evaluate(el=>getComputedStyle(el).borderTopColor),
      color==='dark'?'rgb(12, 23, 43)':'rgb(51, 37, 47)');
    await handset.locator(color==='dark'?'.phone-handle':'.phone-titlebar [data-phone=close]').tap();
    await handset.waitFor({state:'hidden'});
    await returned.locator('#mobile-search').tap();
  }
});

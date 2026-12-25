'use strict';
// Run with Node, playwright-core and Chrome. A real HTTP cache is essential:
// Playwright route interception disables it, so serve two releases on loopback.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..');
const files=new Map(['index.html','app.js','styles.css','catalog.js','quick-book.js','reader.js','reader.css',
  'butter.js','record/card.js','record/card.css','update-worker.js'].map(name=>[name,fs.readFileSync(path.join(root,name),'utf8')]));

test('재접속 시 새 버전 적용, 변경 없는 파일 재사용, 읽는 중에는 갱신 보류',async t=>{
  let release=1,validated=false,documentChecks=0;
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const name=url.pathname.replace(/^\/guide\//,'')||'index.html';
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
    const type=name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html';
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(body);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const home='http://127.0.0.1:'+server.address().port+'/guide/#home';
  const browser=await chromium.launch({channel:'chrome',headless:true,
    args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--no-proxy-server']});
  t.after(()=>browser.close());
  const context=await browser.newContext();
  context.setDefaultTimeout(6000);
  const first=await context.newPage();
  await first.goto(home);
  await first.waitForFunction(()=>navigator.serviceWorker.controller||
    navigator.serviceWorker.getRegistration().then(r=>r?.active?.state==='activated'));
  release++;
  const page=await context.newPage();
  let loads=0;
  page.on('load',()=>loads++);
  await page.goto(home);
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
  await page.locator('#tabs a[href="#all"]').click();
  await page.locator('.guide-covers').waitFor();
  assert.equal(documentChecks,beforeSearch);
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
  await returned.locator('[data-lounge="note"]').tap();
  assert.ok(await returned.locator('#home-news .note').isVisible());
  assert.equal(await returned.locator('.record-picked:visible').count(),3);
  await returned.locator('.record-trigger').tap();
  await returned.locator('.record-formation').waitFor();
  assert.ok(await returned.locator('#home-news .note').isVisible());
});

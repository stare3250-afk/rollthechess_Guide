'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {extract,encode,images,records,readerPolicy,collectionQueue,safe,revisionDay,httpError,collectPages}=require('./dc-book.cjs');
const cat=require('./catalog.cjs').parse(fs.readFileSync(path.join(__dirname,'../catalog.js'),'utf8'));
const source='https://dcimg1.dcinside.com/viewimage.php?id=a&no=1';
const {reviewedPages}=require('./dc-book.cjs');
test('공개 검토 자료는 수록 번호만 허용하고 원격 파일명이나 임의 주소를 거부한다',()=>{
  const allowed=new Map([['17','guide']]);
  const p={no:'17',checked:'2026-12-29',date:'2026.12.28',title:'가이드',author:'글쓴이',
    blocks:[{src:source},{line:[{text:'링크',href:'https://example.org/'}]},{original:true,movie:true}]};
  const read=(post,existing={})=>reviewedPages({version:1,posts:{17:post,23:p}},allowed,existing,'2026-12-30');
  const copy=read({...p,html:'discard'})[0][2];
  assert.deepEqual(copy,p);
  delete copy.blocks[0].src;
  assert.equal(p.blocks[0].src,source);
  assert.deepEqual(read(p,{17:{checked:'2026-12-30'}}),[]);
  const delayed={...p,checked:'2026-12-23'};
  assert.deepEqual(read(delayed)[0][2],delayed);
  assert.deepEqual(read(delayed,{17:p}),[]);
  for(const bad of [{no:'11'},{checked:'2027-01-01'},{blocks:[]},{blocks:[{file:'../../name.webp'}]},
    {blocks:[{src:'https://example.org/viewimage.php'}]},{blocks:[{src:source+'&token=1'}]},
    {blocks:[{line:[{text:'글',href:'javascript:alert(1)'}]}]}])assert.throws(()=>read({...p,...bad}));
});
test('목록·코드 변경 시 검토 자료만 반영하고 미수록 글은 정기·수동 실행까지 재요청하지 않는다',t=>{
  const {spawnSync}=require('node:child_process');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'reviewed-')),dir=path.join(root,'reader-data');
  fs.mkdirSync(dir);t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const today=new Date().toISOString().slice(0,10),checked=new Date(Date.now()-86400000).toISOString().slice(0,10);
  const post=no=>({no,checked:today,title:'이전',author:'작가',date:'2026.12.19',blocks:[{line:[{text:no}]}]});
  const posts=Object.fromEntries([...records(cat,require('./dc-exclude.json')).keys()].map(no=>[no,post(no)]));
  const no='3687730',next={...posts[no],title:'검토',checked};delete posts[no];
  delete posts['2350355'];
  const target=path.join(dir,'book.json'),pending=path.join(dir,'pending.json');
  fs.writeFileSync(target,JSON.stringify({version:1,revisionPolicy:2,posts}));
  fs.writeFileSync(pending,JSON.stringify({version:1,posts:{[no]:next}}));
  const code="global.fetch=()=>{process.exit(91)};process.argv=['node',require.resolve('./dc-book.cjs'),process.argv[1]];require('node:module').runMain()";
  for(const flag of ['true','false']){
    const result=spawnSync(process.execPath,['-e',code,dir],{cwd:__dirname,encoding:'utf8',
      env:{...process.env,GITHUB_STEP_SUMMARY:'',GITHUB_EVENT_NAME:'push',ONLY_MISSING:flag}});
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stdout,/빠른 보기 미수록 2350355/);
    assert.equal(fs.existsSync(pending),false);
    assert.deepEqual(JSON.parse(fs.readFileSync(target)).posts,{...posts,[no]:next});
  }
  const collect=spawnSync(process.execPath,['-e',code,dir],{cwd:__dirname,encoding:'utf8',
    env:{...process.env,GITHUB_STEP_SUMMARY:'',GITHUB_EVENT_NAME:'workflow_dispatch',ONLY_MISSING:'true'}});
  assert.equal(collect.status,91);
});
test('목록 변경 때도 새 글의 첨부 요청이 거부되면 실패를 알리고 검토 자료를 보존한다',t=>{
  const {spawnSync}=require('node:child_process');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'blocked-')),dir=path.join(root,'reader-data');
  fs.mkdirSync(dir);t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const target=path.join(dir,'book.json'),pending=path.join(dir,'pending.json');
  const post={no:'3687730',checked:'2026-12-29',date:'2026.12.28',title:'가이드',author:'작가',blocks:[{src:source}]};
  fs.writeFileSync(target,JSON.stringify({version:1,revisionPolicy:2,posts:{}}));
  fs.writeFileSync(pending,JSON.stringify({version:1,posts:{[post.no]:post}}));
  const code="global.fetch=async()=>new Response(null,{status:403,headers:{'cf-mitigated':'challenge'}});"+
    "process.argv=['node',require.resolve('./dc-book.cjs'),process.argv[1]];require('node:module').runMain()";
  const result=spawnSync(process.execPath,['-e',code,dir],{cwd:__dirname,encoding:'utf8',
    env:{...process.env,GITHUB_STEP_SUMMARY:'',GITHUB_EVENT_NAME:'push'}});
  assert.equal(result.status,2,result.stderr);
  assert.match(result.stderr,/3687730 macro-helper 그림 HTTP 403/);
  assert.deepEqual(JSON.parse(fs.readFileSync(target)).posts,{});
  assert.deepEqual(JSON.parse(fs.readFileSync(pending)).posts,{[post.no]:post});
});
test('403으로 갱신이 멈춰도 오래된 본문·확인일·이미지는 보존하고 제외 자료만 정리한다',t=>{
  const {spawnSync}=require('node:child_process');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'retained-')),dir=path.join(root,'reader-data');
  const media=path.join(dir,'media'),target=path.join(dir,'book.json');
  fs.mkdirSync(media,{recursive:true});t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const saved={no:'3877086',checked:'2020-01-01',title:'편지',author:'작가',date:'2019.12.31',
    blocks:[{line:[{text:'본문'}]},{file:'a'.repeat(32)+'.webp',w:120,h:80}]};
  const removed={...saved,no:'3202523',blocks:[{file:'b'.repeat(32)+'.webp',w:120,h:80}]};
  const posts={[saved.no]:saved,[removed.no]:removed};
  for(const p of Object.values(posts))fs.writeFileSync(path.join(media,p.blocks.at(-1).file),'image');
  fs.writeFileSync(target,JSON.stringify({version:1,revisionPolicy:2,posts}));
  const code="global.fetch=async()=>new Response(null,{status:403,headers:{'cf-mitigated':'challenge'}});"+
    "process.argv=['node',require.resolve('./dc-book.cjs'),process.argv[1]];require('node:module').runMain()";
  const result=spawnSync(process.execPath,['-e',code,dir],{cwd:__dirname,encoding:'utf8',
    env:{...process.env,GITHUB_STEP_SUMMARY:'',GITHUB_EVENT_NAME:'schedule',ONLY_MISSING:'false'}});
  assert.equal(result.status,2,result.stderr);
  assert.match(result.stderr,/3877086 treasure 본문 HTTP 403/);
  assert.deepEqual(JSON.parse(fs.readFileSync(target)).posts,{[saved.no]:saved});
  assert.deepEqual(fs.readdirSync(media),[saved.blocks[1].file]);
});
test('갱신일은 원문 제목·본문·그림이 달라진 한국 날짜만 기록',()=>{
  const now=Date.parse('2026-12-24T15:01:00Z');
  const old={title:'기초',blocks:[{line:'공략'},{file:'a.webp',key:'1'}],revised:'2026-12-21'};
  assert.equal(revisionDay(null,old,now),undefined);
  const check={...old,checked:'2026-12-25',blocks:[{line:'공략'},{file:'a.webp',key:'2',width:240}]};
  assert.equal(revisionDay(old,check,now),'2026-12-21');
  for(const edit of [{title:'심화'},{blocks:[{line:'변경'},{file:'a.webp'}]},
    {blocks:[{line:'공략'},{file:'b.webp'}]}]){
    assert.equal(revisionDay(old,{...check,...edit},now),'2026-12-25');
  }
});
test('목록과 연재 및 편지를 합쳐 번호로 중복 제거, 제외 번호 적용',()=>{
  const all=records(cat,[]);
  const list=[...cat.guides,...cat.chapters,...cat.letters,...cat.bosses];
  const dc=list.filter(g=>/https:\/\/(gall|m)\.dcinside\.com\//.test(g.url));
  assert.equal(all.size,dc.length);
  assert.equal(all.get('2628374'),'board');
  assert.equal(all.get('3933378'),'pve-3933378');
  assert.ok(!records({...cat,statuses:{pve:'stop'}},[]).has('3933378'));
  for(const old of cat.legacyBosses)assert.ok(!all.has(old.id.slice(4)));
  for(const held of cat.held||[])assert.ok(![...all.values()].includes(held.id));
  assert.equal(records(cat,['2628374']).size,all.size-1);
  assert.equal(records({...cat,guides:[...cat.guides,...cat.guides]},[]).size,all.size);
});
// Keep the historical rollover case independent of future checklists and albums.
const yearFour=cat.guides.filter(g=>!g.theaterYear||g.theaterYear<=4);
const sampleRules={treasure:'ongoing','dec-close-2026':'2026-12-31T23:59'};
const jan1=Date.parse('2027-01-01T00:00:00+09:00');
test('개별 자료와 완결 글은 한 번만 저장하고 진행 중인 모음집만 다시 읽는다',()=>{
  const allowed=records(cat,[]);
  assert.equal(allowed.get('3687730'),'macro-helper');
  assert.equal(allowed.get('2569557'),'macro');
  const posts=Object.fromEntries([...allowed.keys()].map(no=>[no,{blocks:[{original:true,large:true}]}]));
  const {refresh:active,closed}=readerPolicy({guides:yearFour},jan1,sampleRules);
  const indexes=[['3877086','treasure'],['3910004','theater-3910004']];
  for(const no of ['3697729','3787292','3793394','4049299'])assert.ok(closed.has(allowed.get(no)));
  assert.deepEqual(collectionQueue(allowed,posts,active),indexes);
  assert.deepEqual(collectionQueue(allowed,posts,new Set()),[]);
  assert.deepEqual(collectionQueue(records(cat,['3910004']),posts,active),[indexes[0]]);
  for(const no of ['2350355','3687730','3697729','3787292','3793394','3877643','3910004','3877086','4049299']){
    assert.ok(allowed.has(no));
    const first={...posts};delete first[no];
    assert.deepEqual(collectionQueue(allowed,first,new Set()),[[no,allowed.get(no)]]);
    assert.equal(collectionQueue(allowed,first,active).filter(([n])=>n===no).length,1);
  }
});
test('다음 연차 모음집을 등록할 때만 기존 모음집의 정기 갱신을 끝낸다',()=>{
  const guide={id:'theater-5',archiveGroup:'theater',theaterYear:5,title:'5년차 첫 개별 기록'};
  const guides=[...yearFour,guide];
  assert.deepEqual(readerPolicy({guides},jan1,sampleRules),readerPolicy({guides:yearFour},jan1,sampleRules));
  guide.title='5년차 테마극장 모음집';
  const {refresh,closed}=readerPolicy({guides},jan1,sampleRules);
  assert.deepEqual(refresh,new Set(['treasure','theater-5']));
  assert.ok(closed.has('theater-3910004'));
  assert.equal(readerPolicy({guides},jan1,{'theater-5':'closed'}).refresh.size,0);
});
test('한국 시간 마감 분까지 갱신하고 이후에는 새 검토본도 기존 체크리스트를 덮어쓰지 않는다',()=>{
  const id='dec-close-2026',no='4049299',allowed=records(cat,[]);
  const before=readerPolicy(cat,Date.parse('2026-12-31T14:59:59Z'));
  const after=readerPolicy(cat,Date.parse('2026-12-31T15:00:00Z'));
  assert.ok(before.refresh.has(id)&&!before.closed.has(id));
  assert.ok(!after.refresh.has(id)&&after.closed.has(id));
  const p={no,title:'월간',author:'작가',checked:'2026-12-31',date:'2026.12.28',blocks:[{line:[{text:'확인'}]}]};
  const read=(policy,existing)=>reviewedPages({version:1,posts:{[no]:p}},allowed,existing,p.checked,policy.refresh);
  const saved={[no]:{checked:'2026-12-29'}};
  assert.equal(read(before,saved).length,1);
  assert.equal(read(after,saved).length,0);
  assert.equal(read(after,{}).length,1);
});
test('갱신 여부는 등록된 ID와 마감 시간으로 정하고 제목이나 분류만으로 추측하지 않는다',()=>{
  const guides=['weekly','season','other'].map(id=>({id,archiveGroup:'checklist',title:'시즌 모음집'}));
  const rules={weekly:'2027-01-07T03:59',season:'ongoing'};
  const now=Date.parse('2027-01-07T04:00:00+09:00');
  assert.deepEqual(readerPolicy({guides},now-1,rules).refresh,new Set(['weekly','season']));
  assert.deepEqual(readerPolicy({guides},now,rules),{refresh:new Set(['season']),closed:new Set(['weekly'])});
  for(const rule of ['2027-02-29T00:00','2027-01-07T24:00','2027-01-07T01:60','open',null]){
    assert.throws(()=>readerPolicy({guides},now,{weekly:rule}),/마감일/);
  }
  assert.throws(()=>readerPolicy({guides},now,{typo:'ongoing'}),/ID/);
});
test('검토 자료가 다시 들어와도 저장된 개별 편지나 지난 연차 모음집을 덮어쓰지 않는다',()=>{
  const allowed=records(cat,[]),posts={},existing={};
  for(const no of ['3877086','3910004','3793394','3877643','2350355','4014401']){
    posts[no]={no,title:'검토본',author:'작가',checked:'2026-12-30',date:'2026.12.21',blocks:[{line:[{text:no}]}]};
    existing[no]={checked:'2026-12-29'};
  }
  const read=()=>reviewedPages({version:1,posts},allowed,existing,'2026-12-31',readerPolicy({guides:yearFour},jan1,sampleRules).refresh).map(([no])=>no);
  assert.deepEqual(read(),['3877086','3910004']);
  existing['3877086'].checked='2026-12-30';
  delete existing['3877643'];
  assert.deepEqual(read(),['3877643','3910004']);
});
test('거부 사유와 지연 신호만 진단하고 응답 원문은 남기지 않는다',async()=>{
  const error=await httpError(new Response('private IP trace',{status:403,headers:{'cf-mitigated':'challenge','retry-after':'900'}}));
  assert.equal(error.stop,true);
  assert.match(error.message,/HTTP 403.*접속 확인 요구.*900초/);
  assert.doesNotMatch(error.message,/private|trace/);
  const unknown=await httpError(new Response('Forbidden: private IP',{status:403}));
  assert.equal(unknown.stop,false);
  assert.equal(unknown.message,'HTTP 403 · 거부 사유 미확인');
  assert.equal((await httpError(new Response('Too many requests',{status:403}))).stop,true);
});
async function simulate(statuses){
  const queue=statuses.map((_,i)=>[String(100+i),'article-'+i]);
  const posts=Object.fromEntries(queue.map(([no])=>[no,{no,blocks:[]}]));
  const seen=[],warnings=[],waits=[];
  const result=await collectPages(queue,posts,{
    async read(url){
      const no=new URL(url).searchParams.get('no');
      const status=statuses[seen.length];seen.push(no);
      if(status!==200)throw await httpError(new Response('HTTP error',{status}));
      return Buffer.from(no);
    },parsePage:(text,no)=>({no,blocks:[{line:[{text}]}]}),
    wait:async ms=>waits.push(ms),warn:(...args)=>warnings.push(args)
  });
  return {...result,seen,posts,warnings,waits};
}
test('연속 403은 첫 거부부터 집계하고 남은 번호는 미시도로 기록한다',async()=>{
  const r=await simulate([403,403,200,200]);
  assert.deepEqual(r.failed,['100','101']);
  assert.deepEqual(r.deferred,['102','103']);
  assert.deepEqual(r.seen,['100','101']);
  assert.equal(r.warnings.length,2);
  assert.equal(r.stopped,true);
  assert.ok(r.waits[0]>=15000);
  assert.equal(Object.keys(r.posts).length,4);
});
test('개별 거부는 기존 자료를 유지하고 다른 공개 글은 수집한다',async()=>{
  const r=await simulate([403,200,403,404,200,410]);
  assert.deepEqual(r.ready.map(x=>x[0]),['101','104']);
  assert.deepEqual(r.failed,['100','102']);
  assert.equal(r.stopped,false);
  assert.ok(r.posts['100']&&!r.posts['103']&&!r.posts['105']);
});
test('인증과 속도 제한은 즉시 중단해도 먼저 읽은 본문은 보존한다',async()=>{
  for(const status of [401,429]){
    const r=await simulate([200,status,200]);
    assert.deepEqual(r.ready.map(x=>x[0]),['100']);
    assert.deepEqual(r.seen,['100','101']);
    assert.deepEqual(r.deferred,['102']);
  }
});
test('본문 밖 댓글, 로딩 GIF, 그림 안내와 실행 코드 제외',()=>{
  const html='<div class="gallview_head"><span class="title_subject">공략</span><span class="nickname">작성자</span><span class="gall_date">2026.12.24</span></div>'+
    '<div class="writing_view_box"><div class="write_div"><p>시작 <b>굵게</b></p><div><img data-original="'+source+'" src="loading.gif"><span class="num img">1</span><div class="tip_box2">안내</div></div>'+
    '<p><a href="https://example.org/foo">링크</a><script>alert(1)</script></p><img src="'+source+'2"><div>끝</div><iframe></iframe></div></div><p>댓글</p>';
  const post=extract(html,'17');
  assert.equal(post.author,'작성자');assert.equal(post.date,'2026.12.24');
  assert.deepEqual(post.blocks,[{line:[{text:'시작 '},{text:'굵게',bold:true}]},{src:source},{line:[{text:'링크',href:'https://example.org/foo'}]},{src:source+'2'},{line:[{text:'끝'}]},{original:true}]);
  assert.equal(extract('삭제된 게시물입니다','17'),null);
  assert.throws(()=>extract('접속이 원활하지 않습니다','17'));
  const video=html.replace(/<p>시작[\s\S]*?<\/iframe>/,'<iframe src="https://gall.dcinside.com/board/movie/movie_view"></iframe>');
  assert.deepEqual(extract(video,'17').blocks,[{original:true,movie:true}]);
});
test('외부 이미지나 스크립트 주소를 수집하지 않음',()=>{
  for(const host of ['example.org','dcimg1.dcinside.com.example.com','localhost','dcimg1.dcinside.com:8080'])assert.equal(safe('https://'+host+'/viewimage.php',source,true),'');
  assert.equal(safe('javascript:alert(1)',source),'');
  assert.equal(safe('//dcimg8.dcinside.co.kr/viewimage.php?id=1',source,true),'https://dcimg8.dcinside.co.kr/viewimage.php?id=1');
});
test('실제 WebP로 크기 및 중복 재사용 확인',async t=>{
  const buf=fs.readFileSync(path.join(__dirname,'../art/guides/board.webp'));
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'guide-cards-'));
  t.after(()=>{for(const f of fs.readdirSync(dir))fs.unlinkSync(path.join(dir,f));fs.rmdirSync(dir)});
  const fresh=()=>({no:'17',blocks:[{src:source},{src:source}]});
  let calls=0;
  const read=async()=>{calls++;return buf};
  const one=fresh(),two=fresh();
  await images(one,null,dir,read);await images(two,one,dir,read);
  assert.equal(calls,1);assert.deepEqual(one,two);
  assert.ok(one.blocks[0].w>0&&one.blocks[0].h>0);
  assert.equal(fs.readdirSync(dir).length,1);
  await assert.rejects(encode(Buffer.from('오류 페이지')));
  const extra={no:'18',blocks:[{src:source},{src:source+'2'}]};
  await images(extra,one,dir,async()=>{throw Error('Input image exceeds pixel limit')});
  assert.ok(extra.blocks[0].file&&extra.blocks[1].original&&extra.blocks[1].large);
});
test('긴 그림을 나눠 처리한 뒤 순서와 프레임 간격 유지',async()=>{
  const sharp=require('sharp');
  const frames=await Promise.all(['board','tasks','manual','macro'].map(id=>
    sharp(path.join(__dirname,'../art/guides',id+'.webp')).resize(140,80,{fit:'fill'}).ensureAlpha().raw().toBuffer()));
  const delay=[200,300,400,500];
  const input=await sharp(Buffer.concat(frames),{raw:{width:140,height:320,channels:4,pageHeight:80}}).webp({delay}).toBuffer();
  const out=await encode(input,9000);
  const meta=await sharp(out.data,{animated:true}).metadata();
  assert.equal(meta.pages,4);
  assert.equal(meta.pageHeight,out.h);
  assert.deepEqual(meta.delay,delay);
});

test('같은 첨부의 동영상 표시만 바뀌면 수정일을 유지한다',()=>{
  const now=Date.parse('2026-12-26T00:00:00Z');
  const old={title:'예시',blocks:[{original:true},{file:'a.webp',href:'https://example.org/1'}]};
  const video={...old,blocks:[{original:true,movie:true},old.blocks[1]]};
  assert.equal(revisionDay(old,video,now),undefined);
  assert.equal(revisionDay({...video,revised:'2026-12-23'},old,now),'2026-12-23');
  for(const blocks of [[old.blocks[1]],[...video.blocks,{original:true}],
    [video.blocks[0],{...old.blocks[1],href:'https://example.org/2'}]]){
    assert.equal(revisionDay(old,{...video,blocks},now),'2026-12-26');
  }
});
test('정정 대상과 글 번호가 같아도 실제로 내용이 바뀌었으면 보존한다',()=>{
  const {migrateVideoLabels}=require('./dc-book.cjs');
  const post={no:'3877371',title:'추가 내용',blocks:[{original:true,movie:true}],revised:'2026-12-26'};
  const book={version:1,posts:{3877371:post}};
  migrateVideoLabels(book);migrateVideoLabels(book);
  assert.equal(post.revised,'2026-12-26');
  assert.equal(book.revisionPolicy,2);
});
test('그림 다운로드를 다섯 장으로 제한하고 순서·간격·중복을 유지한다',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'reader-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const buf=fs.readFileSync(path.join(__dirname,'../art/guides/board.webp'));
  const blocks=[1,2,3,4,5,3,6].map(i=>({src:source+i}));
  const waits=[];let active=0,peak=0;
  await images({no:'10',blocks},null,dir,async url=>{
    peak=Math.max(peak,++active);
    await new Promise(r=>setTimeout(r,url.endsWith('1')?30:5));
    active--;return buf;
  },async ms=>waits.push(ms));
  assert.equal(peak,5);
  assert.deepEqual(waits,[450,450,450,450,450,450]);
  assert.equal(new Set(blocks.map(b=>b.key)).size,6);
  assert.deepEqual(blocks[2],blocks[5]);
  assert.ok(blocks.every(b=>b.file&&b.w&&b.h&&!b.src));
});
test('그림 요청을 거절하면 이후 첨부를 요청하지 않는다',async()=>{
  const blocks=[1,2,3,4].map(i=>({src:source+i}));
  let calls=0;
  await assert.rejects(images({no:'17',blocks},null,'',async()=>{
    calls++;throw Object.assign(Error('제한'),{status:403});
  },()=>new Promise(r=>setImmediate(r))),/제한/);
  assert.equal(calls,1);
});
test('느린 그림만 다시 받고 미완료 글은 변환한 그림을 이어 쓴다',async t=>{
  const {partialImages}=require('./dc-book.cjs');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'reader-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const buf=fs.readFileSync(path.join(__dirname,'../art/guides/board.webp'));
  const fresh=()=>({no:'27',blocks:[{src:source},{src:source+'2'}]});
  const post=fresh(),calls=[];
  await assert.rejects(images(post,null,dir,async url=>{
    calls.push(url);
    if(url===source)throw new DOMException('timeout','TimeoutError');
    return buf;
  },async()=>{}),/이미지 1장 실패/);
  assert.deepEqual(calls,[source,source+'2',source]);
  const kept=partialImages(fresh(),[...post.blocks,{...post.blocks[1],file:'../board.webp'}],dir);
  assert.equal(kept.length,1);
  assert.equal(partialImages({blocks:[{src:source}]},kept,dir).length,0);
  const done=fresh();
  await images(done,{blocks:kept},dir,async src=>{calls.push(src);return buf},async()=>{});
  assert.equal(calls.length,4);assert.equal(calls.at(-1),source);
  assert.ok(done.blocks.every(b=>b.file));
});

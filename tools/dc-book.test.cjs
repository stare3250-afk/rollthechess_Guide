'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {extract,encode,images,records,collectionQueue,safe,revisionDay,httpError,collectPages}=require('./dc-book.cjs');
const cat=require('./catalog.cjs').parse(fs.readFileSync(path.join(__dirname,'../catalog.js'),'utf8'));
const source='https://dcimg1.dcinside.com/viewimage.php?id=a&no=1';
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
test('추가분만 수집할 때도 편지 모음집은 갱신하고, 두 매크로 원문은 따로 수집',()=>{
  const allowed=records(cat,[]);
  assert.equal(allowed.get('3687730'),'macro-helper');
  assert.equal(allowed.get('2569557'),'macro');
  const posts=Object.fromEntries([...allowed.keys()].map(no=>[no,{blocks:[]}]));
  delete posts['3687730'];
  assert.deepEqual(collectionQueue(allowed,posts,true),[['3877086','treasure'],['3687730','macro-helper']]);
  assert.equal(collectionQueue(allowed,posts,false).length,allowed.size);
  assert.deepEqual(collectionQueue(records(cat,['3877086']),posts,true),[['3687730','macro-helper']]);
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
  const r=await simulate([403,200,403,404,200]);
  assert.deepEqual(r.ready.map(x=>x[0]),['101','104']);
  assert.deepEqual(r.failed,['100','102']);
  assert.equal(r.stopped,false);
  assert.ok(r.posts['100']&&!r.posts['103']);
});
test('인증과 속도 제한은 즉시 중단해도 먼저 읽은 본문은 보존한다',async()=>{
  for(const status of [401,429]){
    const r=await simulate([200,status,200]);
    assert.deepEqual(r.ready.map(x=>x[0]),['100']);
    assert.deepEqual(r.seen,['100','101']);
    assert.deepEqual(r.deferred,['102']);
  }
});
test('공개 문서만 열고 접속 확인 화면이면 추가 요청 없이 브라우저 종료',async()=>{
  let gate,closed=false,opened=0;
  const frame={};
  const page={mainFrame:()=>frame,async route(pattern,handler){gate=handler},
    async goto(url){
      opened++;
      const route=async changes=>gate({request:()=>({url:()=>url,method:()=>'GET',redirectedFrom:()=>null,
        isNavigationRequest:()=>true,frame:()=>frame,...changes}),abort:()=>false,continue:()=>true});
      assert.equal(await route({}),true);
      assert.equal(await route({url:()=>'https://example.org/'}),false);
      assert.equal(await route({frame:()=>({})}),false);
      assert.equal(await route({redirectedFrom:()=>({})}),false);
      return {url:()=>url,headers:()=>({'cf-mitigated':'challenge'}),ok:()=>false,status:()=>403,body:async()=>Buffer.from('')};
    }};
  const browser={async newPage(options){assert.equal(options.javaScriptEnabled,false);return page},async close(){closed=true}};
  const r=await require('./dc-book.cjs').chromeDocuments({launch:async()=>browser},[['17','a'],['18','b']],{});
  assert.deepEqual(r.failed,['17']);assert.deepEqual(r.deferred,['18']);
  assert.ok(closed&&opened===1);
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

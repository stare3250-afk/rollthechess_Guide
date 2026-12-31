'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {select,summarize,highlights}=require('./lounge.cjs');
const now=Date.parse('2026-12-23T10:23:00Z');
const title='[업데이트] 12월 24일(목) 업데이트 예정 내역 안내';
const patch={title,id:'8616987',date:'2시간 전'};
test('공용 고정글, 동명 이벤트, 지난주 글 제외. 패치일과 게시일 구분',()=>{
  const extra={id:'220',date:'12.23',title:'[업데이트] 주말 콘텐츠 안내'};
  const result=select([{id:'444',date:'1분 전',title:'[업데이트] 행사',pinned:true},
    extra,patch,{...extra,id:'212',date:'12.16'}],'patch',now);
  assert.deepEqual(result.post,{...patch,date:'2026-12-24'});
  assert.deepEqual(result.related,[{...extra,date:'2026-12-23'}]);
  assert.equal(select([{...patch,title:'[업데이트] 1월 1일 업데이트 안내',date:'12.31'}],'patch',Date.parse('2027-01-02')).post.date,'2027-01-01');
  assert.equal(select([{...patch,date:'2025.12.29'}],'note',now).post.date,'2025-12-29');
  assert.equal(select([{...patch,date:'1일 전'}],'note',now).post.date,'2026-12-22');
});
test('보스 수치와 편의 기능을 우선하고 패키지를 제외',()=>{
  const text=['◎ 테스트 정규 시즌이 시작됩니다.','1) 테스트 보스가 변경됩니다.','- [보스]',
    '┗ 변경 전 : 방어 10% 감소','┗ 변경 후 : 스킬 20% 증가',
    '- 일부 콘텐츠에 자동 진행 기능이 추가됩니다.','ㄴ 대상 콘텐츠 : 가, 나',
    '◎ 캐시 상점 ▶ 특별 패키지 추가'];
  assert.deepEqual(highlights('patch',text,[]),['테스트 보스 방어 10% 감소 → 스킬 20% 증가','가·나 자동 진행 추가','테스트 정규 시즌 시작']);
  const article={board:'⭐️업데이트',title,text:text.join('\n'),bold:[]};
  const read=t=>summarize('patch',patch,{...article,text:t});
  assert.deepEqual(read(article.text),read(article.text+'\n​\n다른 부가 문구'));
  assert.notDeepEqual(read(article.text),read(article.text.replace('10%','15%')));
  assert.throws(()=>summarize('note',patch,article),/불일치/);
  assert.throws(()=>summarize('patch',patch,{...article,text:''}),/로딩/);
  assert.throws(()=>select([],'note'),/비어/);
});
test('개발자 노트에서 적용일과 레벨 추출',()=>{
  const headings=['기술 레벨 확장','훈련 소개','공식 홈페이지 - [바로 가기]'];
  assert.deepEqual(highlights('note',[headings[0],'1월 7일 업데이트를 통해 13레벨에서 15레벨로 확장됩니다.',headings[1],headings[2]],headings),
    ['기술 레벨 13 → 15레벨 (1/7)','훈련 소개']);
});
test('같은 게시글의 상대시간과 조회수가 바뀌어도 결과가 같다',()=>{
  const first=select([{...patch,views:7}],'patch',now);
  const next=select([{...patch,date:'12.23',views:205}],'patch',now+86400000);
  assert.deepEqual(first,next);
  const dev={id:'91',title:'[개발자 노트] 소식',date:'3시간 전'};
  assert.deepEqual(select([dev],'note',now),select([{...dev,date:'12.23'}],'note',now+86400000));
  assert.deepEqual(select([dev],'note',now).post.date,'2026-12-23');
});

const {parseEvent,collectEvents}=require('./lounge-events.cjs');
const {calendar}=require('./lounge.cjs');
const schedule={id:'43',date:'2026-12-17'};
const articleFor=(title,text)=>({board:'🎁 진행 이벤트',title:'[이벤트] '+title+' 진행 예정 안내(~12월 31일)',text});
test('픽업 공지의 사도명과 점검 이후 일정 추출',()=>{
  const article=articleFor('신규 픽업 사도 모집','◈ 신규 사도 "크레페(맛들림)" 픽업 모집 ◈\n1. 이벤트 기간\n- 12/17(목) 정기점검 이후 ~ 12/31(목) 10:59');
  assert.deepEqual(parseEvent(schedule,article,calendar),
    {id:'43',pick:true,title:'크레페(맛들림)',members:['크레페(맛들림)'],start:'2026-12-18T00:00',end:'2026-12-31T10:59'});
});
test('정기점검 완료가 확인된 날짜에만 픽업을 열고 재수집해도 시작 시각을 유지한다',async()=>{
  const pickup=articleFor('신규 픽업 엘다인 사도 모집','◈ 엘다인 사도 "아르엘" 픽업 모집 ◈\n1. 이벤트 기간\n12/31(목) 정기점검 이후 ~ 01/28(목) 10:59');
  const login=articleFor('1월 출석','기간\n01/01(금) 04:00 ~ 02/01(월) 03:59');
  const page={request:{get:async()=>({ok:()=>true,json:async()=>({events:saved})})}};
  const boardRows=async()=>[{id:'1',title:'아르엘 픽업',date:'12.29'},{id:'2',title:'출석',date:'12.29'}];
  const readArticle=async(_,row)=>row.id==='3'?{text:'점검 일시\n12월 31일(목) 11:00 ~ 17:00'}:row.id==='1'?pickup:login;
  const load=(title,when='2026-12-31T17:03')=>collectEvents(page,{boardRows,readArticle,posted:()=> '2026-12-29',
    calendar,tidy:s=>s,notices:[{id:'3',title}]},Date.parse(when+'+09:00'));
  let saved=[];
  const notice='[점검] 12월 31일(목) 정기점검 예정 안내';
  for(const title of [notice,notice+'(연장)',notice.replace('31일','24일')+'(완료)']){
    saved=await load(title);
    assert.equal(saved[0].start,'2027-01-01T00:00');
  }
  saved=await load(notice+'(완료)');
  assert.deepEqual(saved[0],{id:'1',title:'아르엘',pick:true,members:['아르엘'],start:'2026-12-31T17:00',end:'2027-01-28T10:59'});
  assert.equal(saved[1].start,'2027-01-01T04:00');
  assert.deepEqual(await load('','2027-01-01T05:00'),saved);
});
test('더블과 선택 픽업은 같은 공지의 사도만 묶고, 중복과 제외 조건은 건너뛴다',()=>{
  const parse=(title,body)=>parseEvent(schedule,articleFor(title,body+'\n기간\n12/17 11:00 ~ 12/31 10:59'),calendar);
  const pair=parse('더블 픽업 사도 모집','사도 “스패럿” & “로네(시장)” 더블 픽업\n픽업 대상 사도 : 스패럿, 로네(시장)\n사도 "미로" 픽업 제외');
  assert.deepEqual(pair.members,['스패럿','로네(시장)']);
  assert.equal(pair.title,'스패럿 · 로네(시장)');
  const group=parse('선택 픽업 사도 모집','선택 가능 사도: 클로에 · 바롱 · 미로');
  assert.deepEqual(group.members,['클로에','바롱','미로']);
  assert.equal(parse('더블 픽업 사도 모집','사도 "스패럿" 픽업').members,undefined);
  assert.equal(parse('출석 이벤트','사도 "스패럿" 픽업').members,undefined);
});
test('해를 넘는 기간, 본문 시간 우선. 마감 시각이 없거나 수령 기간만 있으면 제외',()=>{
  const parse=text=>parseEvent(schedule,articleFor('겨울 출석 이벤트',text),calendar);
  assert.equal(parse('1. 이벤트 기간\n12월 18일 18:00 ~ 2027년 1월 1일 17:59').end,'2027-01-01T17:59');
  const winter=parse('참여 기간 : 12/01(화) 04:00 ~ 01/01(금) 03:59');
  assert.equal(winter.end,'2027-01-01T03:59');
  assert.equal(winter.title,'겨울 출석 이벤트');
  assert.equal(parse('1. 이벤트 기간\n12/18(금) 04:00 ~ 01/01(금)'),undefined);
  assert.equal(parse('보상 수령 기간\n12/18(금) 04:00 ~ 01/01(금) 01:59'),undefined);
});
test('고정글 제외, 마지막 확인 일정 보존, 지난 일정 삭제',async()=>{
  const page={request:{get:async()=>({ok:()=>true,json:async()=>({events:[{id:'20',end:'2026-12-23T19:22'},{id:'21',end:'2026-12-23T19:23'}]})})}};
  const rows=async()=>[{id:'123',title:'고정',pinned:true},{id:'321',title:'출석',date:'12.20'}];
  const read=async()=>articleFor('출석','진행 기간\n12/22 18:00 ~ 12/31 12:59');
  const found=await collectEvents(page,{boardRows:rows,readArticle:read,posted:()=>schedule.date,calendar,tidy:s=>s},now);
  assert.deepEqual(found.map(r=>r.id),['21','321']);
});

test('라운지 상태와 분류는 떼고 제목 속 사도 이명과 테마는 보존',()=>{
  const parse=title=>parseEvent(schedule,{board:'진행 이벤트',title,text:'이벤트 기간\n12/17 11:00 ~ 12/31 10:59'},calendar).title;
  assert.equal(parse('진행 중[이벤트] 특별 7일 미션 이벤트 진행 예정 안내(~12월 31일)'),'특별 7일 미션 이벤트');
  assert.equal(parse('진행 중[커뮤니티] [연말] 로네(시장)에게 연하장 보내기 (~12월 31일)'),'[연말] 로네(시장)에게 연하장 보내기');
  assert.equal(parse('[업데이트] 예술의 쩐당 「에피카의 인형극장」 오픈 안내'),'예술의 쩐당 「에피카의 인형극장」 오픈');
});

const {audit,targets,probe}=require('./lounge-links.cjs');
test('외부 링크 일별 점검, 오류 누적·회복, 동영상 중복·숨김 제외',async()=>{
  const catalog={guides:[{id:'a',url:'https://lsbim.github.io/foods/'},
    {id:'b',url:'https://gall.dcinside.com/rollthechess/1'},{id:'c',url:'https://arca.live/a'}],
    statuses:{c:'stop'},official:[],chapters:[],letters:[1,2].map(n=>({id:'letter-'+n,url:'https://www.youtube.com/watch?v=abc&t='+n+'s'}))};
  assert.equal(targets(catalog).length,2);
  catalog.statuses.treasure='stop';
  let count=0,status=404;
  const get=async()=>{count++;return {status}};
  const first=await audit(catalog,[],now,get);
  assert.equal(first[0].failures,1);
  assert.deepEqual(await audit(catalog,first,now+3000,get),first);
  assert.equal(count,1);
  const second=await audit(catalog,first,now+86400000,get);
  assert.equal(second[0].failures,2);
  status=200;
  const ok=await audit(catalog,second,now+2*86400000,get);
  assert.equal(ok[0].failures,0);
  assert.ok(ok[0].lastOk);
  status=403;
  assert.equal((await probe(ok[0].url,get)).state,'blocked');
  assert.equal((await probe('https://localhost/',get)).state,'manual');
  const jump=async()=>({status:302,headers:{get:()=>'https://example.org/'}});
  assert.equal((await probe(ok[0].url,jump)).state,'manual');
  assert.equal(count,4);
});

test('업데이트는 일반 공지와 공통 고정 소식을 게시일·글 번호 역순으로 한 번만 표시',()=>{
  const {updatesFrom}=require('./lounge.cjs');
  const fixed={id:'123',title:'[쿠폰] 새해맞이',date:'12.22',pinned:true};
  const notice={id:'128',title:'[점검] 12월 24일 정기점검 안내',date:'12.23'};
  const event={id:'130',title:'시작 전[이벤트] 특별 출석',date:'방금 전'};
  const lists={patch:[patch,fixed],note:[{...fixed,id:'10',pinned:false},fixed],
    notice:[notice,fixed,{...patch,pinned:true},{...fixed,id:'10'},{...fixed,id:'11',date:'미정'},
      {...fixed,id:'../123'},{...event,pinned:true}],event:[event]};
  const items=updatesFrom(lists,[],now);
  assert.deepEqual(items.map(r=>[r.id,r.kind,r.date]),[
    ['130','이벤트','2026-12-23'],['128','점검','2026-12-23'],['123','쿠폰','2026-12-22']]);
  assert.equal(items[0].title,'[이벤트] 특별 출석');
  assert.deepEqual(updatesFrom({notice:[fixed]},items,now),items);
  assert.deepEqual(updatesFrom({notice:[{...notice,id:'150'}]},items,now).map(r=>r.id),['150','130','123']);
});
test('시작 전 엘다인 픽업과 일반 출석 이벤트 구분',()=>{
  const parse=title=>parseEvent(schedule,{board:'진행 이벤트',title:'시작 전[이벤트] '+title,text:'이벤트 기간\n12/17 11:00 ~ 12/31 10:59'},calendar);
  assert.equal(parse('신규 픽업 엘다인 사도 모집 안내').pick,true);
  assert.equal(parse('엘다인 사도 출시 기념 출석 이벤트').pick,false);
  assert.equal(parse('엘다인 사도 출시 기념 출석 이벤트').title,'엘다인 사도 출시 기념 출석 이벤트');
});
test('게시일은 과거로 해석하고 내년 패치 적용일은 유지',()=>{
  const note=(date,when=now)=>select([{...patch,date}],'note',when).post.date;
  assert.equal(note('06.16'),'2026-06-16');
  assert.equal(note('1.13'),'2026-01-13');
  assert.equal(note('12.31',Date.parse('2027-01-02')),'2026-12-31');
  assert.equal(note('12.24',Date.parse('2026-12-23T15:01:00Z')),'2026-12-24');
  assert.equal(select([{...patch,title:'1월 1일 업데이트 내역 안내'}],'patch',now).post.date,'2027-01-01');
});

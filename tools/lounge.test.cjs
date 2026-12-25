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

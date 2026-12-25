'use strict';
const {latest,stats,check}=require('./collect.cjs');
const test=require('node:test'),assert=require('node:assert/strict');
const links=[
  {path:'/frontier/22',text:'2026-11-12 ~ 2026-11-19'},
  {path:'/clash/v2/10010',text:'베타 시즌10\n2026-11-26 ~ 2026-12-03'},
  {path:'/clash/v1/50',text:'시즌50 크르브르스\n2026-12-10 ~ 2026-12-17'},
  {path:'/deep/1',text:'2026-12-12 ~ 2026-12-24'},
  {path:'/frontier/23',text:'2026-12-24 ~ 2026-12-31'}
];
const info=latest(links,'2026-12-25');
test('시즌 번호 대신 종료일로 비교하며 진행 중인 시즌과 다른 종목은 제외',()=>{
  assert.equal(info.path,'/clash/v1/50');
  assert.equal(latest(links,'2026-12-03').path,'/clash/v2/10010');
  const recent=latest(links,'2026-12-31');
  assert.equal(recent.path,'/frontier/23');
  assert.throws(()=>check(recent,info));
  assert.throws(()=>latest(links.filter(v=>!v.path.includes('v2')),'2026-12-25'));
});
test('조합 순서와 픽률의 분모를 확인하고 동명이인과 사도 변형을 구분',()=>{
  const team=['뮤트','우로스','우이(기억)','비비(신성)','아일라','에르핀(왕도)','리코타','벨라','실비아'];
  const counts=[116,286,286,294,267,284,287,141,300];
  const text=['차원 대충돌 시즌50 집계','크르브르스','기간','2026-12-10 ~ 2026-12-17',
    '최고단계','30단계','사도 종합','후열','900',
    ...team.flatMap((name,i)=>[name,counts[i],Math.round(counts[i]*1000/300)/10+'%','10.6%']),
    '비비','6','2%','-','인기 조합','1~100위',...team,'101~200위'].join('\n');
  const data=stats(info,text);
  assert.deepEqual(data.top,[{name:'실비아',rate:100},{name:'비비(신성)',rate:98},{name:'리코타',rate:95.7}]);
  assert.deepEqual(data.rows,[team.slice(6),team.slice(3,6),team.slice(0,3)]);
  assert.throws(()=>stats(info,text.replace('1~100위','1~50위')));
  assert.throws(()=>stats(info,text.replace('2026-12-17','2026-12-18')));
});

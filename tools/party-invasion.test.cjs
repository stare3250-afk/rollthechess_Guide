'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const scripts=['apostles','engine'].map(file=>fs.readFileSync(path.join(__dirname,'..','party',file+'.js'),'utf8'));
const {pool,parseNames,recommend,shieldValue,missingRoles,evaluate,compare,eligible,requiredPicks}=
 vm.runInNewContext(scripts.join('\n')+'\n({pool,parseNames,recommend,shieldValue,missingRoles,evaluate,compare,eligible,requiredPicks})');
function ids(s){
 const r=parseNames(s);
 assert.equal(r.unknown.length,0,s);
 return r.found;
}
const hero=n=>pool[ids(n)[0]];
test('사도 정보와 침략 우선순위, 회복·보호막 점수의 범위',()=>{
 for(const p of pool){
  assert.ok(Number.isInteger(p.fit)&&p.fit>0&&p.fit<=4,p.name);
  assert.equal(hero(p.name).id,p.id);
  assert.ok(fs.existsSync(path.join(__dirname,'..','party','portraits',p.file+'.webp')),p.name);
  assert.ok([1,2,3].includes(p.stars)&&typeof p.eldyne==='boolean',p.name);
  assert.equal(!!p.healer,!!p.recovery);
  for(const score of [p.barrier,p.recovery].filter(Boolean)){
   assert.ok(score.score>=1&&score.score<=10,p.name);
   assert.equal(score.score,score.parts.reduce((a,b)=>a+b,0));
   assert.ok(Number.isFinite(score.ticks));
  }
 }
});
test('일반 우이와 우이(기억)은 서로 다른 자리를 채운다',()=>{
 assert.equal(hero('우이').healer,1);
 const p=hero('우이(기억)');
 assert.equal(p.role,'딜러');
 assert.equal(p.healer+p.area,0);
 const t=recommend(ids('우이(기억) 아라그니아 레테 코미(수영복) 이드 그윈'),new Set());
 assert.equal(t.deal,1);
 assert.equal(t.healer,2);
 assert.equal(t.area,0);
});
test('보조 회복과 조건부 보호막으로 필수 역할을 잘못 채우지 않는다',()=>{
 for(const name of ['맛레페','아일라','슈로','아네트','포셔','셰이디(역전)','오로라','우로스','우이(기억)']){
  assert.ok(missingRoles(ids(name)).includes('힐러'),name);
 }
 const team=ids('실비아 네르 스키아 리뉴아 롤렛 맛레페');
 assert.equal(recommend(team,new Set()),null);
 assert.ok(recommend([...team,hero('폴랑').id],new Set()));
 for(const n of ['아라그니아','실비아','아멜리아(R41)','이드','우이','비비','캬롯','힐데']){
  assert.equal(shieldValue(hero(n),[2,2,2]),0,n);
 }
 for(const n of ['스노키','다야(퓨어샤인)','바나']){
  const p=hero(n),cols=[2,2,2];
  assert.ok(shieldValue(p,cols)>0);
  cols[p.l]=1;
  assert.equal(shieldValue(p,cols),0);
 }
 assert.equal(hero('실비아').sp,0);
 assert.equal(hero('코미(수영복)').mit,0);
});
test('활발 4명을 억지로 채우기보다 우울 3성 두 명을 편성한다',()=>{
 const roster=ids('왕르핀 마고 루드 마리 밍스 바나 베니 쥬비 로네(시장) 리스티 가비아 로네 바리에');
 for(const owned of [roster,[...roster,hero('시온').id]]){
  const t=recommend(owned,new Set());
  assert.ok(eligible(t)&&t.ids.includes(hero('왕르핀').id));
  assert.equal(t.synergy.pattern,'2+2+2');
  const members=t.ids.map(i=>pool[i]);
  assert.equal(members.filter(p=>p.trait==='우울'&&p.stars===3).length,2);
  assert.ok(members.every(p=>p.stars>1));
 }
 const strong=recommend([...roster,hero('모모').id],new Set());
 assert.ok(strong.royalFormation&&strong.ids.includes(hero('모모').id));
});
test('1성은 직접 고정했거나 편성에 필요한 경우에 남긴다',()=>{
 const list=ids('왕르핀 루드 마리 밍스 바나 마고 로네(시장) 리스티');
 const pinned=hero('밍스').id;
 const t=recommend(list,new Set([pinned]));
 assert.ok(eligible(t)&&t.ids.includes(pinned));
 const healer=hero('큐이').id;
 const onlyHeal=recommend([...list.filter(i=>!pool[i].healer),healer],new Set());
 assert.ok(eligible(onlyHeal)&&onlyHeal.ids.includes(healer));
 assert.equal(onlyHeal.oneStar,1);
});
test('왕르핀 고정과 공명, 회복·보호막 점수는 실제 배치에 맞춰 계산한다',()=>{
 const roster=pool.map(p=>p.id),king=hero('왕르핀').id;
 const team=recommend(roster,new Set());
 assert.ok(team.royalFormation);
 for(const id of roster){
  const t=recommend(roster,new Set([id]));
  assert.ok(t.ids.includes(king)&&t.ids.includes(id)&&eligible(t));
  assert.ok(['4+2','2+2+2','6'].includes(t.synergy.pattern));
  assert.equal(t.healScore,Math.max(...t.ids.map(i=>pool[i].recovery?.score||0)));
  assert.equal(t.shieldScore,Math.max(...t.ids.map(i=>shieldValue(pool[i],t.cols))));
  assert.ok(compare(team,t)<=0);
 }
});
test('최적화된 탐색은 같은 명단의 모든 6인 조합을 확인한 결과와 같다',()=>{
 let seed=4422;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let k=0;k<220;k++){
  const roster=new Set(),size=6+Math.floor(rand()*8);
  if(k%2)roster.add(hero('왕르핀').id);
  if(k%3===0)roster.add(hero('우이(기억)').id);
  while(roster.size<size)roster.add(Math.floor(rand()*pool.length));
  const locks=new Set([...roster].slice(0,k%4)),picked=[...requiredPicks(roster,locks)];
  const bench=[...roster].filter(i=>!picked.includes(i));
  let best=null;
  function visit(start){
   if(picked.length===6){
    const t=evaluate(picked.slice());
    if(eligible(t)&&(!best||compare(t,best)<0))best=t;
    return;
   }
   for(let i=start;i<bench.length;i++){picked.push(bench[i]);visit(i+1);picked.pop()}
  }
  visit(0);
  const actual=recommend(roster,locks);
  assert.deepEqual(actual?.rank,best?.rank,'roster '+k);
 }
});

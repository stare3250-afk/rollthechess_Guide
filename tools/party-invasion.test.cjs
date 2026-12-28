'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const scripts=['apostles','engine'].map(file=>fs.readFileSync(path.join(__dirname,'..','party',file+'.js'),'utf8'));
const {rows,tankRating,guardValue,pool,parseNames,recommend,shieldValue,missingRoles,gapsFor,evaluate,compare,ranking,eligible,requiredPicks}=
 vm.runInNewContext(scripts.join('\n')+'\n({rows,tankRating,guardValue,pool,parseNames,recommend,shieldValue,missingRoles,gapsFor,evaluate,compare,ranking,eligible,requiredPicks})');
function ids(s){
 const r=parseNames(s);
 assert.equal(r.unknown.length,0,s);
 return r.found;
}
const hero=n=>pool[ids(n)[0]];
test('사도 정보와 침략 점수, 회복·보호막 점수의 범위',()=>{
 for(const p of pool){
  assert.equal(p.ratings.length,2,p.name);
  assert.ok(p.ratings.every((x,i)=>Number.isInteger(x)&&x>=0&&x<=[25,10][i]),p.name);
  assert.ok(Number.isInteger(p.ticks)&&p.ticks>=0,p.name);
  assert.ok(Number.isInteger(p.score)&&p.score>=0&&p.score<=100,p.name);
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
test('탱커는 기본 능력치와 자기 생존 효과를 쓰고, 전용 방어는 해당 피해에만 적용한다',()=>{
 for(const p of pool.filter(p=>p.tank)){
  const profile=rows[p.id][7];
  assert.equal(profile.stats.length,3,p.name);
  assert.ok(profile.stats.every(x=>Number.isFinite(x)&&x>0),p.name);
  const {shield,guard}=rows[p.id][10];
  const [primary,other]=tankRating(profile,shield,guard);
  assert.deepEqual([...p.ratings],[primary,Math.min(10,other+p.protection.personal)],p.name);
 }
 const k=hero('코미'),b=hero('빅우드');
 assert.deepEqual([k.ticks,...k.ratings,k.score],[29,21,2,84]);
 assert.deepEqual([b.ticks,...b.ratings,b.score],[14,13,0,71]);
 assert.ok(!k.healer&&!b.barrier);
 const wood=rows[b.id][7],kommy=rows[k.id][7];
 assert.equal(wood.only,'magic');
 assert.equal(wood.barrier[0],102);
 assert.equal(kommy.regen[0]*kommy.regen[1],48);
 assert.ok(tankRating({...wood,only:null})[0]>b.ratings[0]);
 assert.ok(tankRating({...wood,barrier:null})[0]<b.ratings[0]);
 assert.ok(tankRating({...kommy,regen:[12,2]})[0]<k.ratings[0]);
 assert.ok(tankRating({...wood,stats:kommy.stats})[0]>b.ratings[0]);
});
test('피감 수치가 같아도 전원·범위·지정·무작위는 따로 평가한다',()=>{
 const value=target=>guardValue([30,6,target],5);
 assert.equal(value('all').team,6);
 assert.ok(value('all').personal>value('wide').personal);
 assert.ok(value('low3').personal>value('low1').personal);
 assert.equal(value('random').personal,0);
 for(const target of ['nearby','wide','front','enemyZone','low3','low1','priority','random']){
  assert.equal(guardValue([100,10,target],1).team,0,target);
 }
 for(const [guard,ticks] of [[[30,6,'all','magic'],5],[[30,2,'all'],5],[[30,6,'all'],21]]){
  assert.ok(guardValue(guard,ticks).team<6);
 }
 assert.ok(guardValue([11,8,'low3','physical'],6).personal<guardValue([11,8,'low3'],6).personal);
 for(const p of pool){
  const {target,team,personal}=p.protection;
  assert.ok(Number.isInteger(personal)&&personal>=0&&personal<=3,p.name);
  if(target!=='all')assert.equal(team,0,p.name);
 }
});
test('피코라는 저체력 3명 물리 한정 힐러, 캬롯은 근처 지원, 역셰는 확률형이다',()=>{
 const pico=hero('피코라'),carrot=hero('캬롯'),shady=hero('셰이디(역전)');
 assert.deepEqual([...rows[pico.id][10].guard],[11,8,'low3','physical']);
 assert.ok(pico.healer&&pico.score<hero('아라그니아').score);
 assert.equal(pico.score,79);
 assert.deepEqual([...rows[carrot.id][10].guard],[16,8,'nearby']);
 assert.ok(!carrot.healer&&carrot.sp&&carrot.score<hero('가비아').score);
 assert.equal(shady.protection.target,'random');
 assert.ok(!shady.healer&&!shady.protection.personal);
 for(const name of ['네르(빡침)','에르핀(왕도)','네티','실비아','벨벳','코미(수영복)']){
  assert.equal(hero(name).protection.target,null,name);
 }
});
test('범위 피감과 무작위 피감이 함께 있어도 전원 피감 가점이 생기지 않는다',()=>{
 const fixed=ids('왕르핀 마고 요미 슈로 모모');
 const guarded=evaluate([...fixed,hero('오로라').id]);
 const plain=evaluate([...fixed,hero('코미').id]);
 assert.ok(eligible(guarded)&&eligible(plain));
 assert.equal(plain.teamGuard,0);
 assert.equal(guarded.teamGuard,6);
 assert.equal((guarded.rank[1]-guarded.individual)-(plain.rank[1]-plain.individual),6);
 const partial=evaluate(ids('왕르핀 캬롯 피코라 이드 슈로 셰이디(역전)'));
 assert.ok(eligible(partial));
 assert.equal(partial.teamGuard,0);
});
test('초반 웨이브 역할과 왕르핀 우선순위',()=>{
 const mute=hero('뮤트');
 assert.deepEqual([mute.role,mute.deal,mute.healer,mute.sp,mute.area,mute.ticks],['서포터',0,0,1,0,32]);
 assert.equal(hero('다야').area,1);
 for(const name of ['멜루나','맛레페'])assert.ok(hero(name).aid&&!hero(name).healer);
 assert.equal(hero('모모').score,hero('네르(빡침)').score);
 const king=hero('왕르핀');
 assert.equal(king.score,100);
 assert.ok(pool.every(p=>p===king||p.score<king.score));
});
test('두 탱커로 모두 4+2가 될 때 코미가 우선이고 직접 고정은 유지된다',()=>{
 const fixed=ids('왕르핀 스패럿 리스티 시온 비비(신성)');
 const b=hero('빅우드').id,k=hero('코미').id;
 for(const id of [b,k]){
  const t=evaluate([...fixed,id]);
  assert.ok(eligible(t)&&t.synergy.pattern==='4+2');
 }
 for(const pair of [[b,k],[k,b]]){
  const roster=[...fixed,...pair];
  const team=recommend(roster,new Set(fixed));
  assert.ok(team.ids.includes(k)&&!team.ids.includes(b));
  assert.ok(recommend(roster,new Set([...fixed,b])).ids.includes(b));
 }
});
test('일반 2성보다 3성을 우선하고, 예외 2성은 3성과 점수로 경쟁한다',()=>{
 const scores=ps=>ps.map(p=>p.score);
 const normal=pool.filter(p=>p.stars===2&&!p.standout);
 const three=pool.filter(p=>p.stars===3);
 assert.ok(Math.min(...scores(three))>Math.max(...scores(normal)));
 assert.ok(new Set(scores(three)).size>10);
 assert.deepEqual(new Set(pool.filter(p=>p.standout).map(p=>p.id)),new Set(ids('마에 빅우드 가비아')));
 for(const p of pool.filter(p=>p.standout)){
  assert.equal(p.stars,2);
  assert.ok(three.some(q=>q.score>p.score)&&three.some(q=>q.score<p.score));
 }
});
test('같은 자리를 놓고 경쟁하면 입력 순서보다 사도 점수가 우선이다',()=>{
 function last(fixed,candidates){
  const pins=new Set(ids(fixed)),team=recommend([...pins,...ids(candidates)],pins);
  assert.ok(eligible(team));
  return team.ids.find(i=>!pins.has(i));
 }
 const fixed='왕르핀 스패럿 벨라 슈로 모모';
 assert.equal(last(fixed,'마리 버터'),hero('버터').id);
 assert.equal(last(fixed,'루포 아르코 에슈르(마도)'),hero('에슈르(마도)').id);
 assert.equal(last(fixed,'에슈르(마도) 아르코 루포'),hero('에슈르(마도)').id);
 const front='왕르핀 스패럿 아일라 로네(시장) 리스티';
 assert.equal(last(front,'로네 빅우드'),hero('빅우드').id);
 assert.equal(last(front,'빅우드 비비'),hero('비비').id);
 const pure='왕르핀 스패럿 비비 에르핀 란';
 assert.equal(last(pure,'뮤트 가비아'),hero('가비아').id);
 assert.equal(last(pure,'가비아 아일라'),hero('아일라').id);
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
 for(const name of ['맛레페','비비','이드','슈로','아네트','포셔','셰이디(역전)','오로라','우로스','우이(기억)']){
  assert.ok(missingRoles(ids(name)).includes('힐/보호막'),name);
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
 assert.equal(hero('코미(수영복)').protection.team,0);
});
test('아군 보호막만으로 필수 역할을 채우고 힐과 보호막이 겹치면 한 번만 센다',()=>{
 for(const name of ['아일라','가비아']){
  const team=recommend(ids('왕르핀 비비 란 다야 에르핀 '+name),new Set());
  assert.ok(eligible(team));
  assert.deepEqual([team.healer,team.shield,team.sustain],[0,1,1]);
 }
 const both=recommend(ids('왕르핀 다야(퓨어샤인) 스키아 실비아 란 롤렛'),new Set());
 assert.deepEqual([both.healer,both.shield,both.sustain],[1,1,1]);
});
test('마지막 한 자리의 보호막 탱커가 두 역할을 채우는 경로도 탐색한다',()=>{
 const fixed=ids('왕르핀 란 리뉴아 스키아 롤렛');
 const gaps=gapsFor(fixed,new Set(fixed));
 assert.equal(gaps.blocked,false);
 assert.ok(!('suggestions' in gaps));
 for(const n of ['네티','마에']){
  const roster=fixed.concat(hero(n).id);
  for(const pins of [fixed,roster]){
   const t=recommend(roster,new Set(pins));
   assert.ok(eligible(t));
   assert.deepEqual([t.deal,t.tank,t.sustain,t.healer],[5,1,1,0]);
  }
 }
});
test('열 보호막은 같은 열의 아군이 필요하고 자유 배치로도 채울 수 있다',()=>{
 for(const n of ['왕르핀 비비 슈로 바나 에슈르(마도) 아르코','왕르핀 란 스노키 리스티 시온 로네(시장)']){
  assert.equal(recommend(ids(n),new Set()),null);
  assert.ok(missingRoles(ids(n)).includes('힐/보호막'));
 }
 const t=recommend(ids('왕르핀 란 스노키 리스티 죠안 로네(시장)'),new Set());
 assert.ok(eligible(t)&&t.sustain===1&&t.cols[2]===2);
 assert.equal(t.positions[t.ids.indexOf(hero('죠안').id)],2);
 const both=ids('바나 스노키 죠안 왕르핀 마요(멋짐) 마리');
 for(const order of [both,both.slice().reverse()]){
  const dual=evaluate(order);
  assert.equal(dual.shieldScore,hero('스노키').barrier.score);
  assert.equal(dual.sustain,1);
 }
 const full=ids('왕르핀 비비 모모 슈로 루드 바나');
 assert.ok(recommend(full,new Set()).shield);
});
test('힐·보호막 인원수로 순위를 매기지 않고 직접 고정을 지킨다',()=>{
 const fixed=ids('왕르핀 비비 란 캬롯 마요(멋짐)');
 for(const pair of ['아일라 스패럿','아일라 가비아','오팔 스패럿']){
  const duo=ids(pair),roster=fixed.concat(duo);
  const t=recommend(roster,new Set());
  assert.equal(t.sustain,pair==='아일라 가비아'?1:2,pair);
  // Keep the effects and team score fixed, varying only the number of providers.
  assert.deepEqual(ranking({...t,sustain:1}),ranking({...t,sustain:3}));
  const pinned=recommend(roster,new Set(duo));
  assert.ok(eligible(pinned)&&pinned.sustain===2&&duo.every(i=>pinned.ids.includes(i)));
  const forced=recommend(roster.filter(i=>i!==hero('마요(멋짐)').id),new Set());
  assert.ok(eligible(forced)&&forced.sustain===2);
 }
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
 // 모모만 추가하면 나머지 활발 두 자리에 일반 2성이 필요하다.
 const mixed=recommend([...roster,hero('모모').id],new Set());
 assert.ok(mixed.ids.includes(hero('모모').id)&&mixed.threeStar===5);
 // 가비아와 우이를 함께 써서 왕르핀과 활발 4명을 갖춘다.
 const together=recommend([...roster,...ids('모모 슈로 우이')],new Set());
 assert.ok(together.royalFormation&&together.sustain===2&&ids('가비아 우이').every(i=>together.ids.includes(i)));
 const strong=recommend([...roster,...ids('모모 슈로 우이 란')],new Set());
 assert.ok(strong.royalFormation&&strong.ids.includes(hero('모모').id));
});
test('35명 명단에서 광기 영티·폴랑을 포함한 2+2+2가 냉정 조합보다 앞선다',()=>{
 const roster=ids('왕르핀 스패럿 로네 마고 사리 스피키 알레트 큐이 레이지 멜루나 아야 에스피 칸타 파트라 영티 폴랑 셰이디 마요 마에스트로 2호 메죵 유미미 이프리트 마카샤 레비(졸업) 밍스 카렌 타이다 요미 아사나 레비 베루 실피르 쵸피 키샤 페스타');
 assert.equal(roster.length,35);
 const core=ids('왕르핀 스패럿 아사나 요미');
 const old=evaluate([...core,...ids('아야 멜루나')]);
 const target=evaluate([...core,...ids('영티 폴랑')]);
 assert.ok(eligible(old)&&eligible(target));
 assert.equal(target.synergy.value,old.synergy.value);
 assert.equal(old.sustain,1);
 assert.equal(target.sustain,2);
 assert.ok(compare(target,old)<0);
 for(const members of [roster,roster.slice().reverse()]){
  const t=recommend(members,new Set());
  assert.deepEqual(new Set(t.ids),new Set(target.ids));
  assert.equal(t.synergy.pattern,'2+2+2');
  assert.equal(t.positions[t.ids.indexOf(hero('영티').id)],1);
  assert.equal(t.positions[t.ids.indexOf(hero('폴랑').id)],0);
 }
 assert.ok(hero('멜루나').score<75&&!hero('멜루나').sustain);
});
test('영티의 중열 강화타는 실제로 중열에 배치할 때만 반영한다',()=>{
 const tig=hero('영티');
 for(const [roster,middle] of [
  ['왕르핀 스패럿 아사나 요미 영티 폴랑',true],
  ['왕르핀 스패럿 키샤 요미 마에 영티',false],
  ['왕르핀 비비 영티 셰이디 슈로 바나',false],
  ['왕르핀 비비 영티 셰이디 죠안 스노키',true]
 ]){
  const team=ids(roster);
  for(const order of [team,team.slice().reverse()]){
   const t=evaluate(order);
   assert.ok(eligible(t));
   assert.equal(t.positions[t.ids.indexOf(tig.id)]===1,middle);
   assert.equal(t.individual,team.reduce((s,id)=>s+pool[id].score,0)-(middle?0:5));
  }
 }
});
test('실비아는 육성 활용도만 가산하고 어사이드 SP와 자동 고정은 제외한다',()=>{
 const silvia=hero('실비아'),netty=hero('네티');
 assert.deepEqual([silvia.score,silvia.investment,silvia.sp,silvia.sustain],[95,5,0,0]);
 const base=ids('왕르핀 스패럿 영티 폴랑 셰이디');
 const roster=base.concat(silvia.id,netty.id);
 assert.equal(requiredPicks(roster,new Set()).size,1);
 assert.ok(recommend(roster,new Set(base)).ids.includes(silvia.id));
 assert.ok(!recommend(roster,new Set([...base,netty.id])).ids.includes(silvia.id));
});
test('1성은 직접 고정했거나 편성에 필요한 경우에 남긴다',()=>{
 const list=ids('왕르핀 루드 마리 밍스 바나 마고 로네(시장) 리스티');
 const pinned=hero('밍스').id;
 const t=recommend(list,new Set([pinned]));
 assert.ok(eligible(t)&&t.ids.includes(pinned));
 const healer=hero('큐이').id;
 const onlyHeal=recommend([...ids('왕르핀 비비 란 캬롯 다야'),healer],new Set());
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
  const providers=t.ids.filter(i=>pool[i].healer||shieldValue(pool[i],t.cols)>0);
  assert.equal(t.sustain,providers.length);
  assert.equal(t.sustainScore,Math.max(t.healScore,t.shieldScore));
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

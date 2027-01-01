'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const scripts=['apostles','engine'].map(file=>fs.readFileSync(path.join(__dirname,'..','party',file+'.js'),'utf8'));
const {rows,tankRating,guardValue,pool,parseNames,recommend,shieldValue,missingRoles,gapsFor,evaluate,compare,ranking,eligible,requiredPicks,scoreAt,evaluateAt,healingRating,spImpact,spSchedule,compositionBonus,balanced,setFrontMisses,frontProfiles}=
 vm.runInNewContext(scripts.join('\n')+'\n({rows,tankRating,guardValue,pool,parseNames,recommend,shieldValue,missingRoles,gapsFor,evaluate,compare,ranking,eligible,requiredPicks,scoreAt,evaluateAt,healingRating,spImpact,spSchedule,compositionBonus,balanced,setFrontMisses,frontProfiles})');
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
  if(p.recovery){
   const h=p.recovery;
   assert.ok(h.score>0&&h.score<=10&&Number.isInteger(h.core)&&h.core>=0&&h.core<=10);
   assert.equal(h.ticks,p.ticks);
   assert.ok(h.casts.every((cast,i)=>cast===p.ticks+i*h.cycle&&cast<=30));
   assert.ok(h.covered>=0&&h.covered<=30&&h.cycle>=h.ticks);
  }
  for(const score of [p.barrier].filter(Boolean)){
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
 const aurora=hero('오로라');
 assert.deepEqual([aurora.score,aurora.guardCredit,guarded.teamGuard],[92,4,2]);
 assert.equal(aurora.guardCredit+guarded.teamGuard,aurora.protection.team);
 assert.equal(aurora.score+guarded.teamGuard,94);
 assert.equal(guarded.rank[1]-plain.rank[1],94-hero('코미').score);
 assert.ok(pool.every(p=>p===aurora||p.guardCredit===0));
 assert.equal((guarded.rank[1]-guarded.individual)-(plain.rank[1]-plain.individual),2);
 const partial=evaluate(ids('왕르핀 캬롯 피코라 이드 슈로 셰이디(역전)'));
 assert.ok(eligible(partial));
 assert.equal(partial.teamGuard,0);
});
test('모모는 96점으로 별도 평가하고 활발 슈로와 광기 네티는 각각 94점이다',()=>{
 for(const [trait,first,top] of [['활발','슈로',94],['광기','네티',94]]){
  const head=hero(first);
  assert.equal(head.trait,trait);
  assert.ok(!head.eldyne);
  assert.equal(head.score,top);
  const others=pool.filter(p=>p.trait===trait&&!p.eldyne&&p!==head&&p.name!=='모모');
  assert.ok(others.length>0);
  for(const p of others)assert.ok(p.score<top,p.name);
 }
 for(const [n,s] of [['모모',96],['잉클',93],['우로스',93],['에슈르(마도)',91],['다야(퓨어샤인)',90],['스키아',93],
                     ['우이',97],['네르(빡침)',95],['벨라',99],['영티',93],['리뉴아',95],['실비아',98]]){
  assert.equal(hero(n).score,s,n);
 }
 assert.equal(hero('슈로').hpProc.bonus,1);
 assert.equal(hero('네티').barrier.score,9);
 const top=pool.filter(p=>p.trait==='활발'&&!p.eldyne).sort((a,b)=>b.score-a.score).slice(0,3);
 assert.deepEqual(Array.from(top,p=>p.name),['모모','슈로','에슈르(마도)']);
});
test('초반 웨이브 역할과 왕르핀 우선순위',()=>{
 const mute=hero('뮤트');
 assert.deepEqual([mute.role,mute.deal,mute.healer,mute.sp,mute.area,mute.ticks],['서포터',0,0,1,0,32]);
 assert.equal(hero('다야').area,1);
 for(const name of ['멜루나','맛레페'])assert.ok(hero(name).aid&&!hero(name).healer);
 assert.equal(hero('모모').score,hero('네르(빡침)').score+1);
 assert.ok(hero('잉클').area&&hero('잉클').deal);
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
test('일반 2성과 3성은 평가 범위가 일부 겹치며 예외 2성은 높은 기본점을 쓴다',()=>{
 const scores=ps=>ps.map(p=>p.score);
 const normal=pool.filter(p=>p.stars===2&&!p.standout);
 const three=pool.filter(p=>p.stars===3);
 assert.ok(Math.min(...scores(three))<Math.max(...scores(normal))&&Math.max(...scores(normal))<Math.max(...scores(three)));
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
test('첫 웨이브의 기억 우이는 피해 상한과 SP를 평가하고 일반 우이와 분리한다',()=>{
 const ui=hero('우이'),p=hero('기억우이');
 assert.equal(ui.healer,1);
 assert.equal(ui.sp,1);
 assert.equal(p.role,'서포터');
 assert.equal(p.damageCap,15);assert.equal(p.sp,1);
 assert.equal(p.score,83);
 assert.equal(p.deal+p.sustain+p.area+p.protection.team+p.protection.personal,0);
 const noDealer=ids('우이(기억) 아라그니아 레테 코미(수영복) 이드 그윈');
 assert.deepEqual([...missingRoles(noDealer)],['딜러']);
 assert.equal(recommend(noDealer,new Set()),null);
 assert.equal(recommend(noDealer,new Set(noDealer)),null);
 const ready=ids('우이(기억) 아라그니아 잉클 코미(수영복) 이드 그윈');
 assert.equal(recommend(ready,new Set()).deal,1);
});
test('딜러가 충분하면 약한 지원보다 2탱을 쓰고 강한 딜러나 직접 고정은 유지한다',()=>{
 const base=ids('이드 니콜 아라그니아 잉클 수코미');
 const second=hero('벨벳').id,ui=hero('시저').id;
 for(const extra of [ui,hero('아멜리아').id]){
  const roster=[...base,extra,second];
  const a=evaluate([...base,second]),b=evaluate([...base,extra]);
  assert.ok(eligible(a)&&eligible(b));
  assert.equal(a.rank[1]-a.individual,b.rank[1]-b.individual);
  assert.ok(compare(a,b)<0);
  for(const ordered of [roster,roster.slice().reverse()]){
   assert.equal(recommend(ordered,new Set(base)).tank,2);
   assert.equal(recommend(ordered,new Set([...base,extra])).tank,1);
  }
 }
 assert.equal(recommend([...base,second,hero('아야').id],new Set(base)).tank,1);
 const weak=ids('이드 잉클 아라그니아 수코미 아멜리아');
 assert.equal(recommend([...weak,second,ui],new Set(weak)).tank,2);
});
test('침략·리세 추천 엘다인 딜러만 성장 가점을 받고 주 역할과 배치 효과는 보존된다',()=>{
 const active={'에르핀(왕도)':100,'비비(신성)':98,'네르(빡침)':95,'리뉴아':95,'요미':95};
 const ordinary={'시온 더 다크불릿':87,'아야':91,'란':86,'에피카':77,'디아나(왕년)':89,'티그(영웅)':93};
 for(const p of pool.filter(p=>p.eldyne&&p.deal)){
  const pick=Object.hasOwn(active,p.name);
  assert.equal(!!rows[p.id][10].invasionPick,pick,p.name);
  assert.equal(p.score,pick?active[p.name]:ordinary[p.name],p.name);
  if(!pick)assert.equal(p.growth,0,p.name);
 }
 assert.equal(hero('왕디').enhanceBonus,3);
 assert.equal(hero('영티').laneBonus,5);
 assert.equal(hero('리뉴아').growth,3);
 assert.equal(hero('죠안').growth,1);
 assert.equal(hero('비비').growth,3);
});
test('엘다인 가점 상한, 육성 중복 방지, 강화 공격과 운용 제약을 반영한다',()=>{
 for(const p of pool){
  const base=p.score-(rows[p.id][10].invasionDelta||0)-p.guardCredit-p.investment-p.reviveBonus-p.laneBonus-p.growth-p.enhanceBonus-(p.hpProc?.bonus||0);
  const expect=p.eldyne&&(!p.deal||rows[p.id][10].invasionPick)?Math.max(0,Math.min(p.name==='죠안'?1:3,95-base)-p.investment):0;
  assert.equal(p.growth,expect,p.name);
 }
 assert.equal(hero('실비아').growth,0);
 assert.equal(hero('요미').growth,1);
 assert.equal(hero('크레페').score,88);
 assert.equal(hero('크레페').enhanceBonus,6);
 assert.ok(hero('크레페').aid&&!hero('크레페').sustain);
 assert.equal(hero('비비').score,92);
 assert.equal(hero('왕디').score,89);
 assert.equal(hero('광림').score,77);
 assert.equal(hero('수코미').score,78);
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
 for(const [pair,expected] of [['아일라 스패럿',2],['아일라 가비아',1],['오팔 스패럿',1]]){
  const duo=ids(pair),roster=fixed.concat(duo);
  const t=recommend(roster,new Set());
  assert.equal(t.sustain,expected,pair);
  if(pair==='오팔 스패럿'){
   assert.ok(t.ids.includes(hero('스패럿').id)&&t.ids.includes(hero('캬롯').id));
   assert.ok(!t.ids.includes(hero('오팔').id));
  }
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
test('35명 명단에서 키샤가 왕르핀과 요미의 충전을 앞당기면 후열 영티 조합을 고른다',()=>{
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
 const preferred=evaluate(ids('왕르핀 스패럿 키샤 요미 마에 영티'));
 assert.equal(preferred.individual,target.individual+2);
 assert.equal(preferred.spBonus,2);
 assert.ok(compare(preferred,target)<0);
 for(const members of [roster,roster.slice().reverse()]){
  const t=recommend(members,new Set());
  assert.deepEqual(new Set(t.ids),new Set(preferred.ids));
  assert.equal(t.synergy.pattern,'2+2+2');
  assert.equal(t.positions[t.ids.indexOf(hero('영티').id)],0);
  assert.equal(t.positions[t.ids.indexOf(hero('키샤').id)],1);
 }
 assert.ok(hero('멜루나').score<75&&!hero('멜루나').sustain);
});
test('영티는 후열이 가장 높고, 후열 만석이면 중열 강화와 전열 보호막 조건을 비교한다',()=>{
 const tig=hero('영티');
 assert.equal(tig.score,93);
 for(const dealers of [1,2,3])for(const tanks of [1,2]){
  assert.deepEqual([0,1,2].map(l=>scoreAt(tig,l,dealers,tanks)),[93,92,91]);
 }
 assert.equal(hero('티그').score,78);
 for(const [roster,lane,loss] of [
  ['왕르핀 스패럿 아사나 요미 영티 폴랑',0,0],
  ['왕르핀 스패럿 키샤 요미 마에 영티',0,0],
  ['왕르핀 비비 영티 셰이디 슈로 바나',0,0],
  ['왕르핀 비비 영티 셰이디 죠안 스노키',0,2],
  ['왕르핀 영티 아사나 스패럿 폴랑 시온',1,1],
  ['영티 스노키 모모 시온 피라 마카샤',2,2]
 ]){
  const team=ids(roster);
  for(const order of [team,team.slice().reverse()]){
   const t=evaluate(order);
   assert.ok(eligible(t));
   assert.equal(t.positions[t.ids.indexOf(tig.id)],lane);
   assert.equal(t.individual,team.reduce((s,id)=>s+pool[id].score,0)-loss);
   assert.equal(t.tank,t.ids.filter(id=>pool[id].tank).length);
   assert.equal(t.sustain,t.ids.filter(id=>pool[id].healer||shieldValue(pool[id],t.cols)>0).length);
  }
 }
});
test('죠안은 딜러 수와 광역 유무에 따라 배치하고 선택한 열의 효과만 준다',()=>{
 const jo=hero('죠안');
 assert.deepEqual([0,1,2].map(l=>scoreAt(jo,l,2)),[96,95,94]);
 assert.equal(scoreAt(jo,0,1),94);
 for(const [roster,lane,sp,loss] of [
  ['죠안 코미 시온 키디언 힐데 포셔',1,1,1],
  ['죠안 코미 레비 키디언 힐데 포셔',2,0,2],
  ['죠안 코미 요미 오로라 힐데 포셔',1,1,2],
  ['죠안 코미 시온 요미 힐데 포셔',1,1,1],
  ['왕르핀 영티 죠안 스패럿 아사나 폴랑',1,1,1]
 ]){
  const team=ids(roster);
  for(const order of [team,team.slice().reverse()]){
   const t=recommend(order,new Set(order));
   assert.ok(t&&eligible(t));
   assert.equal(t.positions[t.ids.indexOf(jo.id)],lane);
   assert.equal(t.individual,team.reduce((s,id)=>s+pool[id].score,0)-loss);
   assert.equal(t.sp,sp);
   assert.equal(t.area,team.reduce((s,id)=>s+pool[id].area,0)+ +(lane===2));
  }
 }
});
test('죠안의 분산 감점은 편성한 탱커가 둘 이상일 때 모든 열에서 한 번만 적용한다',()=>{
 const jo=hero('죠안');
 assert.equal(jo.score,96);
 for(const count of [2,3])for(const deals of [1,2]){
  for(const lane of [0,1,2])assert.equal(scoreAt(jo,lane,deals,count),scoreAt(jo,lane,deals,1)-1);
 }
 const fixed=ids('죠안 오로라 요미 샤샤 힐데'),bench=ids('포셔 코미'),roster=fixed.concat(bench);
 // Both tanks are owned. Change the pinned sixth member without changing the dealer count.
 for(const [k,id] of bench.entries()){
  const pins=new Set([...fixed,id]);
  for(const order of [roster,roster.slice().reverse()]){
   const t=recommend(order,pins);
   assert.ok(t&&eligible(t));
   assert.deepEqual([t.tank,t.deal,t.positions[t.ids.indexOf(jo.id)]],[1+k,2,0]);
   assert.equal(t.individual-t.ids.reduce((n,i)=>n+(i===jo.id?0:pool[i].score),0),96-k);
   assert.equal(t.teamGuard,2);
  }
 }
});
test('두 자유 배치 사도는 열당 3명과 보호막을 지키며 전체 배치 중 최적을 고른다',()=>{
 const flexible=ids('영티 죠안');
 for(const four of ['왕르핀 스패럿 아사나 폴랑','왕르핀 비비 셰이디 스노키','슈로 바나 셰이디 스노키','오로라 네티 폴랑 롤렛']){
  const members=[...ids(four),...flexible];
  const picked=recommend(members,new Set());
  const options=[];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   const positions=[...members.slice(0,4).map(id=>pool[id].l),i,j];
   const cols=[0,1,2].map(l=>positions.filter(x=>x===l).length);
   const t=evaluateAt(members,cols,positions,members.filter(id=>pool[id].deal).length);
   if(eligible(t))options.push(t);
  }
  assert.ok(options.length&&picked&&eligible(picked),four);
  assert.equal(compare(picked,options.sort(compare)[0]),0,four);
 }
});
test('벨라는 저학년 이후 웨이브당 한 번의 자기 부활을 반영한 침략 탱커 1위다',()=>{
 const p=hero('벨라'),tanks=pool.filter(x=>x.tank);
 assert.deepEqual([p.score,p.ticks,p.reviveBonus,p.growth],[99,8,4,1]);
 assert.deepEqual([...p.solo],[8,20]);
 assert.ok(tanks.every(q=>q===p||q.score<p.score));
 assert.ok(pool.every(q=>q===p||q.reviveBonus===0));
 assert.equal(p.sustain,0);
 assert.ok(!p.healer&&!p.barrier);
 assert.equal(requiredPicks([p.id],new Set()).size,0);
 const team=ids('왕르핀 스패럿 벨라 슈로 모모 우이');
 const t=recommend(team,new Set());
 assert.ok(t&&eligible(t));
 assert.equal(t.individual,team.reduce((s,id)=>s+pool[id].score,0));
 assert.equal(t.sustain,2);
 assert.equal(recommend(ids('왕르핀 에르핀 벨라 슈로 모모 아르코'),new Set()),null);
});
test('실비아는 초청객과 육성 활용도를 가산하고 어사이드 SP와 자동 고정은 제외한다',()=>{
 const silvia=hero('실비아'),netty=hero('네티');
 assert.deepEqual([silvia.score,silvia.investment,silvia.sp,silvia.sustain],[98,3,0,0]);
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

test('힐 첫 시전과 재충전은 구분하고 시작 SP는 한 번만 적용한다',()=>{
 const heal=n=>hero(n).recovery;
 assert.equal(pool.filter(p=>p.healer).length,18);
 assert.deepEqual([...heal('키샤').casts],[2,13,24]);
 assert.deepEqual([...heal('아라그니아').casts],[2,11,20,29]);
 assert.deepEqual([...heal('우이').casts],[7,19]);
 assert.deepEqual([...heal('수코미').casts],[6,20]);
 assert.deepEqual([...heal('마고').casts],[19]);
 assert.equal(heal('나이아').casts.length,5);
 assert.equal(heal('스패럿').covered,19);
 assert.equal(heal('우이').covered,16);
 const [profile,,,skills]=rows[hero('디아나').id].slice(7);
 const f=(max,start,rate)=>healingRating(profile,skills.heal,[max,start,rate]);
 const a=f(300,0,30),b=f(300,240,30),c=f(600,540,30);
 assert.equal(a.cycle,b.cycle);
 assert.equal(b.ticks,c.ticks);
 assert.ok(b.core>c.core&&b.score>c.score);
 assert.ok(b.score>a.score);
});
test('장비를 몰아줄 때 최대 HP·혼합·공격력 회복을 구분하고 일반 우이는 예외로 둔다',()=>{
 for(const [gear,names] of [
  [2,['스패럿','아라그니아','키샤','다야(퓨어샤인)','아멜리아(R41)','우이']],
  [1,['디아나']],
  [0,['슈팡','힐데','리코타','피코라','수코미','나이아','마고','오팔','큐이','카렌','폴랑']]
 ])for(const name of names)assert.equal(hero(name).recovery.gear,gear,name);
 const p=hero('우이'),r=rows[p.id];
 assert.equal(p.sp,1);
 assert.equal(p.score,97);
 assert.ok(p.recovery.score>healingRating(r[7],{...r[10].heal,gearExempt:false},r[10].opening).score);
 assert.equal(hero('기억우이').recovery,null);
 const health={reach:6,steady:7,recovery:[100,30,0]};
 const a=healingRating(health,{},[300,0,30]);
 const b=healingRating({...health,recovery:[100,0,12000]}, {}, [300,0,30]);
 assert.equal(a.amount,b.amount);
 assert.ok(a.score>b.score&&a.core>b.core);
});

test('아군 최대 HP 비례 및 완전 회복 강화 공격 10종은 SP와 별개이며 자기 회복과 어사이드는 제외한다',()=>{
 const examples={'셰이디(역전)':3,'아일라':2,'시저':1,'아라그니아':3,'다야(퓨어샤인)':4,'아네트':2,'슈로':1,'슈팡':4,'아멜리아(R41)':2,'힐데':2};
 assert.equal(pool.filter(p=>p.hpProc).length,10);
 for(const [name,bonus] of Object.entries(examples)){
  const p=hero(name),r=rows[p.id];
  assert.equal(p.hpProc.bonus,bonus,name);
  if(p.recovery){
   const without=healingRating(r[7],r[10].heal,r[10].opening);
   assert.ok(p.recovery.score>without.score,name);
   assert.equal(p.recovery.cycle,without.cycle);assert.equal(p.recovery.core,without.core);
  }else assert.ok(p.aid&&!p.healer);
 }
 for(const name of ['코미(수영복)','피코라','오로라','비비','이드','크레페','폴랑','디아나']){
  assert.equal(hero(name).hpProc,null,name);
 }
 assert.equal(hero('슈로').sustain,0);
 assert.equal(hero('아일라').sustain,1);
});

test('리코타는 전열 탱커와 회복을 맡되 한 명으로 센다',()=>{
 const t=recommend(ids('리코타 이드 니콜 아야 잉클 시저'),new Set());
 assert.deepEqual([t.tank,t.healer,t.sustain],[2,1,1]);
 assert.equal(hero('리코타').recovery.cycle,16);
});
test('왕르핀 단독 딜도 균형에 포함하고 두 번째 딜러와 4+2 보너스는 분리한다',()=>{
 assert.equal(balanced(1,1,true),true);
 assert.equal(balanced(1,1,false),false);
 const score=(two,royal,formation=0)=>compositionBonus(two,5,true,true,100,formation,royal);
 assert.equal(score(true,true)-score(false,true),3);
 assert.equal(score(true,false)-score(false,false),6);
 assert.equal(score(true,true,1)-score(true,true),4);
});
test('스스로 충전하는 경우와 아군 지원을 구별하고 SP 회전 가점을 제한한다',()=>{
 const t=evaluate(ids('죠안 코미 시온 요미 힐데 포셔'));
 assert.equal(t.spBonus,2);
 assert.ok(spImpact(t,true).some(x=>x.advance>0));
 assert.equal(evaluate(ids('죠안 코미 시온 키디언 힐데 포셔')).spBonus,2);
 assert.equal(evaluate(ids('죠안 코미 레비 키디언 힐데 포셔')).spBonus,0);
 assert.deepEqual([...hero('실비아').solo],[12]);
 assert.deepEqual([...hero('아야').solo],[2,10,18,26]);
 assert.deepEqual([...hero('티그').solo],[18]);
 assert.ok(hero('아야').selfBonus&&hero('티그').selfBonus);
 const pearls=rows[hero('아라그니아').id][10];
 assert.ok(spSchedule(pearls,null,true)[2]<spSchedule(pearls)[2]);
});
test('오팔 80점과 나이아의 집중 회복 우선순위, 고정 선택 유지',()=>{
 const opal=hero('오팔'),naia=hero('나이아');
 assert.equal(opal.score,80);
 assert.ok(opal.healer && opal.recovery.score<naia.recovery.score && !opal.barrier);
 assert.deepEqual([opal.ticks,opal.recovery.cycle],[9,12]);
 const fixed=ids('비비 란 에르핀 시온 요미');
 const roster=[...fixed,opal.id,naia.id];
 const team=recommend(roster,new Set(fixed));
 assert.ok(eligible(team)&&team.ids.includes(naia.id)&&!team.ids.includes(opal.id));
 assert.ok(eligible(recommend([...fixed,opal.id],new Set())));
 assert.ok(recommend(roster,new Set([...fixed,opal.id])).ids.includes(opal.id));
});

test('퓨어샤인과 사멜리아는 침략 90점, 키샤·오팔과 SP 충전 주기는 유지',()=>{
 const d=hero('퓨어샤인'),a=hero('사멜리아'),k=hero('키샤');
 assert.deepEqual([d.score,a.score,k.score,hero('오팔').score],[90,90,92,80]);
 assert.equal(d.barrier.lane,'중열');
 assert.deepEqual([...d.recovery.casts],[12,24]);
 assert.deepEqual([...a.recovery.casts],[4,14,24]);
 assert.equal(a.recovery.score,7.1);
 assert.deepEqual([...k.recovery.casts],[2,13,24]);
 assert.equal(k.recovery.score,7.4);
});
test('범위 밖이면 저학년 회복과 주변 강평만 제외하고 SP·직접 회복은 유지한다',()=>{
 const keys=['퓨다야','사멜리아','오팔','우이','키샤','기억우이'];
 const scores=()=>keys.map(n=>hero(n).score);
 const outside=ids(keys.join(' '));
 const before=pool.map(p=>p.score);
 try{
  setFrontMisses(outside);
  assert.deepEqual(scores(),[78,84,74,97,92,83]);
  assert.equal(hero('사멜리아').hpProc.bonus,2);
  assert.equal(hero('우이').sp,1);
  assert.deepEqual([...hero('사멜리아').recovery.casts],[4,14,24]);
  setFrontMisses(outside);
  assert.deepEqual(scores(),[78,84,74,97,92,83]);
  setFrontMisses(ids('퓨다야'));
  assert.deepEqual(scores(),[78,90,80,97,92,83]);
 }finally{setFrontMisses([])}
 assert.deepEqual(pool.map(p=>p.score),before);
});
test('범위에서 벗어난 드론은 파티 유지력 3점까지 빠지며 동료의 전원 보호막은 보존된다',()=>{
 const one=ids('비비 란 델리아 마요(멋짐) 사멜리아 시온');
 const both=ids('비비 란 델리아 아일라 사멜리아 시온');
 const a=evaluate(one),b=evaluate(both);
 assert.ok(eligible(a)&&eligible(b));
 try{
  setFrontMisses(ids('사멜리아'));
  const c=evaluate(one),d=evaluate(both);
  assert.ok(eligible(c)&&eligible(d));
  assert.equal(a.rank[1]-c.rank[1],9);
  assert.equal(c.sustainScore,0);
  assert.equal(b.rank[1]-d.rank[1],6);
  assert.equal(d.sustainScore,10);
  assert.ok(eligible(recommend(one,new Set(one))));
 }finally{setFrontMisses([])}
});

test('역셰는 강평 회복과 피감만 더하고 영상에서 관측한 한 구간은 고정 쿨타임으로 쓰지 않는다',()=>{
 const p=hero('셰이디(역전)'), h=p.hpProc;
 assert.equal(ids('역전셰이디')[0],p.id);
 assert.equal(p.score,83);
 assert.equal(p.score-h.bonus,80);
 assert.deepEqual([h.full,h.below,h.targets,h.interval,h.seconds,h.attacks],[true,75,1,true,undefined,undefined]);
 assert.deepEqual([...h.mitigation],[30,5]);
 assert.equal(h.observed.solo,true);
 assert.deepEqual([...h.observed.clip],[15.58,33.78]);
 assert.deepEqual([...h.observed.remaining],[76,52]);
 assert.equal(90-h.observed.remaining[0],14);
 assert.equal(h.observed.remaining[0]-h.observed.remaining[1],24);
 assert.match(h.note,/약 24초/);
 assert.deepEqual([p.healer,p.sustain,p.guardCredit,p.protection.team],[0,0,0,0]);
 assert.equal(p.ticks,7);
 assert.equal(p.recovery,null);
});

test('진입 위험, 발동 조건, 도달 범위를 반영한 침략 개인 점수',()=>{
 const scores={'란':86,'이드(재활)':83,'디아나(왕년)':89,'이드':93,'네르':86,'림(혼돈)':77,
  '벨리타':80,'아네트':84,'앨리스':82,'하이디':75,'셀리네':84,'슈팡':85,'스피키(메이드)':78,
  '에피카':77,'티그':78,'로네(시장)':83,'리스티':82,'스노키':81};
 for(const [name,n] of Object.entries(scores))assert.equal(hero(name).score,n,name);
 assert.deepEqual([...hero('스노키').ratings],[16,0]);
 assert.deepEqual([...hero('광림').ratings],[13,0]);
 assert.deepEqual([...hero('로네(시장)').ratings],[17,1]);
 assert.equal(hero('로네(시장)').ticks,5);
});
test('주력·제한·보조 광역은 가장 높은 한 건만 적용한다',()=>{
 assert.equal(pool.filter(p=>p.areaPoints===2).length,12);
 assert.equal(pool.filter(p=>p.areaPoints===3).length,6);
 for(const [s,n] of [['스노키 로네 힐데',0],['림(혼돈) 시온',2],['다야 샤샤 시온',3],['요미 다야 시온',5]]){
  assert.equal(evaluate(ids(s)).areaPoints,n,s);
 }
 const t=evaluate(ids('죠안 코미 시온 키디언 힐데 포셔'));
 assert.equal(t.areaPoints,2);
 const before=t.positions.slice(),i=t.ids.indexOf(hero('죠안').id);
 before[i]=2;
 const atFront=evaluateAt(t.ids,[2,1,3],before,2);
 assert.equal(atFront.areaPoints,5);
 assert.equal(t.rank[1],atFront.rank[1]);
 assert.ok(compare(t,atFront)<0);
});
test('스노키는 전열 동료만 보호하고 혼자 탱킹하면 균형 가점과 동점 우선권을 잃는다',()=>{
 const a=evaluate(ids('스노키 시온 로네(시장) 리스티 힐데 포셔'));
 const b=evaluate(ids('스노키 키디언 시온 힐데 포셔 레비'));
 assert.equal(a.partnerBonus,2); // 로네와 시온
 assert.equal(b.partnerBonus,2); // 스노키와 키디언
 assert.ok(a.soloRoaming&&b.soloRoaming);
 const other={...b,soloRoaming:false};
 assert.equal(ranking(other)[1]-b.rank[1],6);
 const equal={...other,individual:b.individual-6};
 assert.ok(compare({rank:ranking(equal)},b)<0);
 assert.equal(evaluate(ids('스노키 코미 시온 힐데 포셔 레비')).soloRoaming,false);
});
test('아르엘은 우울 전열 엘다인 탱커이며 별님 예상 대상에만 물리 가점을 적용한다',()=>{
 const a=hero('아르엘');
 assert.equal(hero('Arel').id,a.id);
 assert.deepEqual([a.trait,a.lane,a.role,a.grade],['우울','전열','탱커','엘다인']);
 assert.deepEqual([a.ticks,...a.ratings,a.score,a.partnerCap],[16,17,3,81,2]);
 assert.ok(!a.healer&&!a.sustain&&!a.guardCredit&&!a.barrier);
 for(const [allies,v] of [['왕디',2],['영티',2],['네빡',2],['네빡 왕디',2],['실비아',0],['요미',0],['네빡 왕르핀',0],['왕르핀 네빡',0]]){
  const team=evaluate(ids('아르엘 '+allies));
  assert.equal(team.partnerBonus,v,allies);
  assert.equal(team.rank[1]-ranking({...team,partnerBonus:0})[1],v,allies);
 }
 for(const [group,v] of [['아르엘 시온 키샤 요미 네빡 벨라',2],['아르엘 키샤 시온 요미 왕르핀 비비',0]]){
  const team=recommend(ids(group),new Set());
  assert.ok(team.ids.includes(a.id));
  assert.equal(team.partnerBonus,v);
  assert.equal(a.score+team.partnerBonus,hero(v?'우억':'미로').score,group);
 }
 assert.equal(a.score,hero('미로').score);
});
test('아르엘 단독 탱커보다 다른 탱커를 넣은 유효한 편성을 먼저 고른다',()=>{
 const core=ids('아르엘 시온 요미 키샤 힐데');
 const [arel]=core,lion=hero('리온').id,risty=hero('리스티').id;
 const solo=evaluate([...core,risty]),pair=evaluate([...core,lion]);
 assert.ok(eligible(solo)&&eligible(pair)&&solo.rank[1]>pair.rank[1]);
 assert.ok(solo.soloArel&&!pair.soloArel&&compare(pair,solo)<0);
 const roster=[...core,risty,lion];
 for(const order of [roster,roster.slice().reverse()]){
  const t=recommend(order,new Set());
  assert.ok(t.ids.includes(arel)&&t.ids.includes(lion)&&!t.ids.includes(risty));
  assert.equal(t.tank,2);
 }
 // Arel is optional unless pinned. Normal ranking still applies among alternatives.
 const options=[...core,hero('머피').id,lion];
 const other=recommend(options,new Set()),pinned=recommend(options,new Set([arel]));
 assert.ok(other.ids.includes(lion)&&!other.ids.includes(arel)&&other.tank===1);
 assert.ok(pinned.ids.includes(lion)&&pinned.ids.includes(arel)&&pinned.tank===2);
});
test('다른 탱커를 쓸 수 없는 명단과 고정 조건에서만 아르엘 원탱을 허용한다',()=>{
 const six=ids('아르엘 시온 요미 키샤 힐데 머피');
 const bella=hero('벨라').id,lion=hero('리온').id;
 for(const [roster,pins] of [[six,[]],[[...six,bella],[]],[[...six,lion],six]]){
  const t=recommend(roster,new Set(pins));
  assert.ok(t.soloArel&&eligible(t));
  assert.deepEqual(new Set(t.ids),new Set(six));
 }
 const mix=ids('아르엘 시온 요미 키샤 네빡 우로스 비비');
 assert.equal(recommend(mix,new Set()).soloArel,false);
 const fixed=hero('네빡').id,t=recommend(mix,new Set([fixed]));
 assert.ok(t.soloArel&&t.ids.includes(fixed));
 assert.equal(recommend(ids('아르엘 시온 요미 리스티 머피 림'),new Set()),null);
});
test('편성 가점은 본인과 다른 배치, 다른 버전을 구분한다',()=>{
 for(const [s,v] of [['로네(시장)',0],['로네(시장) 키디언',0],['로네(시장) 시온 엘레나',2],
  ['폴랑 머피',1],['폴랑 머피 시온',2],['엘레나 아멜리아',1],['엘레나 사멜리아',0],
  ['바나 퓨다야',-3],['바나 시온 퓨다야 힐데',0]])assert.equal(evaluate(ids(s)).partnerBonus,v,s);
});

test('일반 우이는 이전 범위 설정과 무관하게 97점, 전열 회복과 SP 기여도 유지',()=>{
 const ui=hero('우이'), team=ids('왕르핀 스패럿 벨라 슈로 모모 우이');
 const original=evaluate(team);
 assert.deepEqual(Array.from(frontProfiles,p=>pool[p.id].name).sort(),['오팔','다야(퓨어샤인)','아멜리아(R41)'].sort());
 try{
  for(let mask=0;mask<8;mask++){
   const misses=frontProfiles.filter((_,i)=>mask&(1<<i)).map(p=>p.id);
   setFrontMisses([...misses,ui.id]);
   assert.equal(ui.score,97);
   assert.equal(hero('기억우이').score,83);
   const result=evaluate(team);
   assert.equal(result.healScore,ui.recovery.score);
   assert.equal(result.spBonus,original.spBonus);
   assert.deepEqual(result.rank,original.rank);
  }
 }finally{setFrontMisses([])}
});
test('5+1 편성은 가능한 한 자리 교체만 표시하고 고정 사도를 유지한다',()=>{
 const group=ids('시온 키샤 힐데 리온 머피 벨라');
 const withPins=(pins,roster=group)=>gapsFor(roster,new Set(pins)).swaps;
 assert.equal(recommend(group,new Set()),null);
 const ways=pins=>Array.from(withPins(pins),s=>[s.from,s.to,s.pattern]);
 assert.deepEqual(ways([]),[['우울','활발','4+2'],['활발','우울','6']]);
 assert.deepEqual(ways(ids('벨라')),[['우울','활발','4+2']]);
 assert.deepEqual(ways(group.slice(0,5)),[['활발','우울','6']]);
 assert.deepEqual(ways(group),[]);
 assert.equal(withPins([],group.slice(0,5)).length,0);
 const more=group.concat(hero('우억').id);
 assert.equal(recommend(more,new Set()),null);
 const options=withPins([],more);
 assert.ok(options.length>0&&options.length<=3);
 for(const {from,to,pattern} of options){
  assert.ok(more.some(old=>pool[old].trait===from&&pool.some(p=>{
   if(p.trait!==to||more.includes(p.id))return false;
   const six=recommend(more.filter(id=>id!==old).concat(p.id),new Set());
   return six&&eligible(six)&&six.synergy.pattern===pattern;
  })));
 }
});

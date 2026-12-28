'use strict';
const traits=['순수','냉정','광기','활발','우울','공명'], lanes=['후열','중열','전열'];
// Skill level 1, no Asides. Conditional effects never fill the healer slot.
function supportRating(profile,opening,isShield=false){
 if(!profile)return null;
 const [max,start,tick]=opening;
 const ticks=Math.ceil((max-start)/tick),speed=ticks<=5?2:ticks<=10?1:0;
 const [pct,seconds,coverage,lane]=profile;
 const parts=isShield?[coverage,pct>=40?3:pct>=30?2:1,seconds>=8?2:seconds>=5?1:0,speed]:
  [...profile,speed];
 return {parts,score:parts.reduce((a,b)=>a+b,0),ticks,lane:lane||''};
}
const pool=rows.map(([name,trait,lane,role,aliases,attack,file,fit,stars,eldyne,skills={}],id)=>{
 const {area=0,mit=0,sp=0,taunt=0,aid,conditional,heal,shield,opening}=skills;
 const recovery=supportRating(heal,opening),barrier=supportRating(shield,opening,true);
 const tank=+(role==='탱커'),deal=+(role==='딜러');
 return {id,name,short:name==='시온 더 다크불릿'?'시온':name,trait,c:traits.indexOf(trait),lane,l:lanes.indexOf(lane),
  role,aliases,file,fit,stars,eldyne,grade:eldyne?'엘다인':stars+'성',area,mit,sp,taunt,aid,conditional,
  tank,deal,healer:+!!recovery,recovery,barrier,phys:+(deal&&attack==='물리')};
});
const royalId=pool.find(p=>p.name==='에르핀(왕도)').id;
const lively=traits.indexOf('활발'),pure=traits.indexOf('순수'),resonance=traits.indexOf('공명');
// A class label, self heal, or conditional recovery cannot satisfy the healer requirement.
const essentials=[['deal','딜러'],['tank','탱커'],['healer','힐러']];
function missingRoles(ids){
 return essentials.filter(([key])=>!ids.some(id=>pool[id][key])).map(([,name])=>name);
}
function patternOf(counts){
 const shape=counts.filter(Boolean).sort((a,b)=>b-a).join('+');
 return ['4+2','2+2+2','6'].includes(shape)?shape:'';
}
function royalFormation(counts){
 return +(counts[lively]===4&&counts[pure]===2);
}
// Fit bands must stay contiguous for the prefix bounds below. Stable IDs break ties.
const fitFirst=(a,b)=>pool[a].fit-pool[b].fit||+(b===royalId)-+(a===royalId)||a-b;
// A stored set can predate ownership of Royal Erpin. Preserve requested stars
// in storage, but reserve her slot first and suspend only conflicting stars.
function requiredPicks(selected,locked){
 const owned=new Set(selected),active=new Set();
 if(owned.has(royalId))active.add(royalId);
 for(const id of locked){
  if(!owned.has(id)||!pool[id]||active.has(id))continue;
  if(active.size<6&&capacity([...active,id])===active.size+1)active.add(id);
 }
 return active;
}
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s.()·_-]/g,'');
const byName=new Map(pool.flatMap(p=>[p.name,...p.aliases].map(s=>[norm(s),p.id])));
function parseNames(text){
 const found=new Set(),unknown=new Set();
 for(const chunk of text.split(/[,，;\n\r/、|·]+/u)){
  const words=chunk.trim().split(/\s+/).filter(Boolean);
  for(let i=0;i<words.length;){
   let n=Math.min(4,words.length-i),key;
   while(n){key=byName.get(norm(words.slice(i,i+n).join('')));if(key!==undefined)break;n--}
   if(!n){unknown.add(words[i++]);continue}
   found.add(key);i+=n;
  }
 }
 return {found:[...found],unknown:[...unknown]};
}
const points=[0,0,20,20,55,55,100];
const memo=new Map();
function harmony(a,royal=false){
 const k=(royal?'royal':'')+a.join('');if(memo.has(k))return memo.get(k);
 let best={value:-1};
 function set(c,w){
  if(w.length<a[5]){for(let i=w.at(-1)??0;i<5;i++){c[i]++;set(c,[...w,i]);c[i]--}return}
  const value=c.reduce((s,n)=>s+points[n],0);
  // For equal bonuses, assign resonance to the preferred formation.
  if(value>best.value||(royal&&value===best.value&&royalFormation(c)>royalFormation(best.counts)))best={value,counts:c.slice(),assign:w};
 }
 set(a.slice(0,5),[]);
 // Every accepted six has a bonus of 60, 75 or 100, above any broken split (at most 55).
 // Check the actual counts rather than assuming that a given bonus is valid.
 best.pattern=patternOf(best.counts);
 memo.set(k,best);return best;
}
// Keep flexible characters on an open row. They count towards the six, not a separate fourth row.
function place(ids){
 const cols=[0,0,0],positions=ids.map(id=>pool[id].l);
 for(const l of positions)if(l>=0)cols[l]++;
 for(let k=0;k<ids.length;k++)if(positions[k]<0){
  const l=cols.indexOf(Math.min(...cols));positions[k]=l;cols[l]++;
 }
 return {cols,positions};
}
function shieldValue(p,cols){
 if(!p.barrier)return 0;
 const lane=p.barrier.lane;
 if(lane&&cols[lanes.indexOf(lane)]<2)return 0;
 return p.barrier.score;
}
// Eligibility is mandatory, including when all six members are pinned.
function eligible(t){
 return t.ids.length===6&&new Set(t.ids).size===6&&t.cols.every(n=>n<=3)
  &&t.deal>=1&&t.tank>=1&&t.healer>=1&&!!t.synergy.pattern;
}
// Rank only legal parties. Leave 1★ apostles available for pins or a missing role.
// Four lively allies are a preference only if no low-priority filler is needed.
const rules=[
 ['태생 1성 최소화',t=>6-t.oneStar],
 ['왕르핀과 활발 4명',t=>t.usable===6?t.royalFormation:0],
 ['딜러 두 명 이상',t=>+(t.deal>=2)],
 ['다수 공격 딜러',t=>+(t.area>0)],
 ['기본 구성',t=>+(t.tank===1&&t.deal>=2&&t.deal<=3)],
 ['힐러 한 명',t=>+(t.healer===1)],
 ['회복 안정성',t=>+(t.healScore>=7)],
 ['바로 쓸 수 있는 사도',t=>t.ready],
 ['침략 우선',t=>t.core],
 ['후순위 최소화',t=>t.usable],
 ['태생 3성·엘다인',t=>t.threeStar],
 ['성격 효과',t=>t.synergy.value],
 ['역할 보완',t=>+(t.mit>0)+ +(t.sp>0)+ +(t.phys>0&&t.phys<t.deal)+ +(t.taunt>0)+ +(t.shield>0)],
 ['힐러 점수',t=>t.healScore],
 ['아군 보호막 점수',t=>t.shieldScore]
];
const ranking=t=>rules.map(([,fn])=>fn(t));
function difference(a,b){return a.rank.findIndex((v,i)=>v!==b.rank[i])}
function compare(a,b){
 const i=difference(a,b);
 return i<0?0:b.rank[i]-a.rank[i];
}
function evaluate(ids){
 const {cols,positions}=place(ids);
 const t={ids,cols,positions,oneStar:0,threeStar:0,healScore:0,shieldScore:0,ready:0,core:0,usable:0,tank:0,deal:0,healer:0,shield:0,phys:0,area:0,mit:0,sp:0,taunt:0};
 const counts=[0,0,0,0,0,0];
 for(const id of ids){
  const p=pool[id];counts[p.c]++;
  t.healScore=Math.max(t.healScore,p.recovery?.score||0);
  const shield=shieldValue(p,cols);
  t.shieldScore=Math.max(t.shieldScore,shield);
  t.oneStar+=+(p.stars===1);t.threeStar+=+(p.stars===3);
  t.ready+=+(p.fit<=2);t.core+=+(p.fit===1);t.usable+=+(p.fit<=3);
  t.tank+=p.tank;t.deal+=p.deal;t.healer+=p.healer;t.shield+=+(shield>0);
  t.phys+=p.phys;t.area+=p.area;t.mit+=p.mit;t.sp+=p.sp;t.taunt+=p.taunt;
 }
 const royal=ids.includes(royalId);
 t.synergy=harmony(counts,royal);
 t.royalFormation=royal?royalFormation(t.synergy.counts):0;
 t.rank=ranking(t);return t;
}
function capacity(ids){
 const fixed=[0,0,0];let flex=0;
 for(const id of ids){const l=pool[id].l;if(l<0)flex++;else fixed[l]++}
 return Math.min(6,flex+fixed.reduce((sum,n)=>sum+Math.min(n,3),0));
}
// Exact search, with optimistic bounds. The suffix may supply any of its
// capabilities, and every free slot may take the most favorable trait.
// A prefix is discarded only if even that cannot improve the incumbent.
function recommend(selected,locked){
 const ids=Array.from(selected).filter(i=>pool[i]).sort(fitFirst);
 const pins=requiredPicks(ids,locked);
 const hold=[...pins],rest=ids.filter(i=>!pins.has(i));
 if(hold.length>6||capacity(hold)<hold.length||capacity(ids)<6||new Set(ids).size!==ids.length)return null;
 if(missingRoles(ids).length||missingRoles(hold).length>6-hold.length)return null;
 if(hold.length===6){const t=evaluate(hold);return eligible(t)?t:null;}
 const lookup=pool.map(p=>p.tank|p.deal<<1|p.healer<<2|p.area<<4|p.mit<<5|p.sp<<6|p.taunt<<7|p.phys<<8|(p.deal&&!p.phys)<<9|+(!!p.barrier)<<10);
 const royal=pins.has(royalId);
 // Upper bound for the remaining slots. Treat available resonance as flexible,
 // but respect the number of lively and pure members still on the bench.
 const available=Array(rest.length+1);available[rest.length]=[0,0,0];
 for(let j=rest.length-1;j>=0;j--){
  const c=pool[rest[j]].c, [l,p,r]=available[j+1];
  available[j]=[l+ +(c===lively),p+ +(c===pure),r+ +(c===resonance)];
 }
 function formationBound(start,slots){
  if(!royal)return 0;
  const [l,p,r]=available[start],wild=counts[resonance];
  const needL=Math.max(0,4-counts[lively]),needP=Math.max(0,2-counts[pure]);
  if(needL>wild+Math.min(slots,l+r)||needP>wild+Math.min(slots,p+r))return 0;
  const shortfall=Math.max(0,needL-l)+Math.max(0,needP-p);
  return +(needL+needP<=wild+slots&&shortfall<=wild+r);
 }
 // Maximum count of each fit band in a sorted suffix, before formation constraints.
 const limits=[0,1,2,3].map(level=>rest.filter(id=>pool[id].fit<=level).length);
 const picked=[0,0,0,0,0];
 // Counts by rarity are independent of the fit-sorted search order.
 const stars=[0,0,0,0];
 const nonOneLeft=new Uint16Array(rest.length+1),threeLeft=new Uint16Array(rest.length+1);
 const bestHeal=new Uint8Array(rest.length+1),bestShield=new Uint8Array(rest.length+1);
 for(let i=rest.length-1;i>=0;i--){
  const p=pool[rest[i]];
  nonOneLeft[i]=nonOneLeft[i+1]+(p.stars>1);
  threeLeft[i]=threeLeft[i+1]+(p.stars===3);
  bestHeal[i]=Math.max(bestHeal[i+1],p.recovery?.score||0);
  bestShield[i]=Math.max(bestShield[i+1],p.barrier?.score||0);
 }
 const topHeal=[0],topShield=[0];
 const tail=[0];tail[rest.length]=0;
 for(let i=rest.length-1;i>=0;i--)tail[i]=tail[i+1]|lookup[rest[i]];
 const same=traits.slice(0,5).map((_,c)=>{
  const suffix=[];suffix[rest.length]=0;
  for(let i=rest.length-1;i>=0;i--){
   const id=rest[i];suffix[i]=suffix[i+1]|([c,5].includes(pool[id].c)?lookup[id]:0);
  }
  return suffix;
 });
 const counts=[0,0,0,0,0,0],fixed=[0,0,0],path=[];
 let best=null,flags=0,tanks=0,deals=0,heals=0;
 function push(id){
  const p=pool[id];path.push(id);counts[p.c]++;if(p.l>=0)fixed[p.l]++;
  topHeal[path.length]=Math.max(topHeal[path.length-1],p.recovery?.score||0);
  topShield[path.length]=Math.max(topShield[path.length-1],p.barrier?.score||0);
  stars[p.stars]++;picked[p.fit]++;tanks+=p.tank;deals+=p.deal;heals+=p.healer;flags|=lookup[id];
 }
 function pop(old){
  const p=pool[path.pop()];counts[p.c]--;if(p.l>=0)fixed[p.l]--;
  stars[p.stars]--;picked[p.fit]--;tanks-=p.tank;deals-=p.deal;heals-=p.healer;flags=old;
 }
 function possible(start,slots){
  const mask=flags|tail[start],v=best.rank;
  const nonOne=path.length-stars[1]+Math.min(slots,nonOneLeft[start]);
  if(nonOne!==v[0])return nonOne>v[0];
  const pref=picked[4]?0:formationBound(start,slots);
  if(pref!==v[1])return pref>v[1];
  const enough=+(deals+slots>=2);
  if(enough!==v[2])return enough>v[2];
  const area=+(!!(mask&16));if(area!==v[3])return area>v[3];
  const balance=+(tanks<=1&&tanks+slots>=1&&deals<=3&&enough);
  if(balance!==v[4])return balance>v[4];
  // Duplicate healers cannot be removed from a prefix.
  const single=+(heals<=1);
  if(single!==v[5])return single>v[5];
  // If a single healer ties the incumbent, adding a second healer cannot improve this branch.
  const maxH=Math.max(topHeal[path.length],slots&&!(single&&heals)?bestHeal[start]:0);
  const reliable=+(maxH>=7);
  if(reliable!==v[6])return reliable>v[6];
  const ready=picked[1]+picked[2]+Math.min(slots,Math.max(0,limits[2]-start));
  if(ready!==v[7])return ready>v[7];
  const core=picked[1]+Math.min(slots,Math.max(0,limits[1]-start));
  if(core!==v[8])return core>v[8];
  const usable=picked[1]+picked[2]+picked[3]+Math.min(slots,Math.max(0,limits[3]-start));
  if(usable!==v[9])return usable>v[9];
  const three=stars[3]+Math.min(slots,threeLeft[start]);
  if(three!==v[10])return three>v[10];
  counts[5]+=slots;const bound=harmony(counts).value;counts[5]-=slots;
  if(bound!==v[11])return bound>v[11];
  // Once the best possible trait bonus requires a single trait, other
  // traits cannot supply an extra benefit without losing that bonus.
  const first=counts.findIndex((n,i)=>i<5&&n>0);
  const m=slots===0?flags:bound===100&&first!==-1?flags|same[first][start]:mask;
  const extra=+(!!(m&32))+ +(!!(m&64))+ +(!!(m&128))+ +((m&768)===768)+ +(!!(m&1024));
  if(extra!==v[12])return extra>v[12];
  if(maxH!==v[13])return maxH>v[13];
  return Math.max(topShield[path.length],slots?bestShield[start]:0)>v[14];
 }
 function visit(start){
  const slots=6-path.length;
  // Missing distinct roles and unpaired traits each require a remaining slot.
  if(((flags|tail[start])&7)!==7||+(!tanks)+ +(!deals)+ +(!heals)>slots)return;
  let odd=0;
  for(let i=0;i<resonance;i++)odd+=counts[i]%2;
  if(odd>slots+counts[resonance])return;
  if(best&&!possible(start,slots))return;
  if(!slots){
   const test=evaluate(path.slice());
   if(eligible(test)&&(!best||compare(test,best)<0))best=test;
   return;
  }
  const old=flags;
  for(let k=start;k<=rest.length-slots;k++){
   const id=rest[k],l=pool[id].l;if(l>=0&&fixed[l]>=3)continue;
   push(id);visit(k+1);pop(old);
  }
 }
 hold.forEach(push);visit(0);return best;
}
// Diagnose a failed roster without ever treating an unowned apostle as a selection.
function gapsFor(selected,locked){
 const ids=[...selected],missing=missingRoles(ids),need=6-capacity(ids);
 const pins=requiredPicks(ids,locked),manual=[...pins].filter(id=>id!==royalId);
 const result={missing,need,release:[],suggestions:[],blocked:false};
 if(!need&&!missing.length&&manual.length){
  for(const id of manual){
   const trial=new Set(locked);trial.delete(id);
   if(recommend(ids,trial)){result.release=[id];return result}
  }
  const free=recommend(ids,new Set());
  if(free){
   result.release=[...locked].filter(id=>!free.ids.includes(id));
   return result;
  }
 }
 const remaining=6-pins.size;
 const counts=[0,0,0,0,0,0];
 for(const id of pins)counts[pool[id].c]++;
 result.blocked=missingRoles([...pins]).length>remaining||
  counts.slice(0,5).filter(n=>n%2).length>remaining+counts[resonance];
 if(result.blocked||need>1||missing.length>1||!remaining)return result;
 const owned=new Set(ids);
 const needHealer=missing.includes('힐러');
 const choices=pool.map(p=>p.id).filter(i=>!owned.has(i)).sort((a,b)=>{
  if(!needHealer)return fitFirst(a,b);
  return (pool[b].recovery?.score||0)-(pool[a].recovery?.score||0)||fitFirst(a,b);
 });
 for(const id of choices){
  const extended=ids.concat(id);
  if(capacity(extended)<6||missingRoles(extended).length)continue;
  const trial=new Set([...locked,id]);
  const team=recommend(extended,trial);
  if(!team||!team.ids.includes(id)||![...pins].every(i=>team.ids.includes(i)))continue;
  result.suggestions.push({id,pattern:team.synergy.pattern});
  if(result.suggestions.length===3)break;
 }
 return result;
}

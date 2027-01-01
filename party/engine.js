'use strict';
const traits=['순수','냉정','광기','활발','우울','공명'], lanes=['후열','중열','전열'];
// Skill level 1, no Asides. Only reliable allied healing or shielding fills the shared slot.
function shieldRating(profile,ticks){
 if(!profile)return null;
 const [pct,seconds,coverage,lane]=profile;
 const parts=[coverage,pct>=40?3:pct>=30?2:1,seconds>=8?2:seconds>=5?1:0,ticks<=5?2:ticks<=10?1:0];
 return {parts,score:parts.reduce((a,b)=>a+b,0),ticks,lane:lane||''};
}
// SP-only model. Start SP applies once. No hit SP, external charging, animation
// delay or guaranteed refunds. The 30-tick comparison assumes one tick per second.
function healingRating(profile,heal,opening,proc=null){
 if(!heal)return null;
 const [max,start,regen]=opening;
 const ticks=Math.ceil((max-start)/regen),cycle=Math.ceil(max/regen);
 const horizon=30,casts=[];
 let covered=0;
 for(let t=ticks;t<=horizon;t+=cycle){
  casts.push(t);
  covered+=Math.min(heal.duration||0,cycle,horizon-t);
 }
 const [atk,hp,coeff]=profile.recovery;
 // Limit the weight of burst and overheal. Compare at most the initial
 // six seconds of direct healing. Long effects also bridge later gaps.
 const amount=Math.min(3,(hp+atk*coeff/2000)/10);
 const rotation=Math.min(3,24/cycle);
 const every=heal.every; // HP-based enhanced heals earn their own bonus.
 const regular=every?Math.min(1,2/every):0;
 const rolling=2*covered/horizon*(heal.conditional?0.5:1);
 const bridge=Math.min(2,rolling+regular+(heal.burst?0.5:0));
 const mixed=!!(coeff&&(hp||proc));
 const type=heal.gearExempt?'우이 예외':mixed?'혼합':hp?'최대 HP':'공격력';
 // Equipment priority is an evaluation assumption, not an in-game modifier.
 const gear=(heal.gearExempt||(hp&&!coeff))?2:hp&&coeff?1:0;
 const core=Math.min(profile.healCap??10,amount+rotation+bridge+gear);
 // The invasion rating already scores the first cast, reach and reliability.
 // The separate healer ranking includes them here, not twice in its core.
 const raw=0.7*core+profile.reach/7+profile.steady/8+Math.min(1,6/Math.max(1,ticks));
 // HP procs also change the healer ordering, without turning a secondary
 // provider into a mandatory healer or adding its full bonus to the team twice.
 const score=Math.min(10,Math.round((raw+(proc?.bonus||0)/4)*10)/10);
 // Keep regular Ui's existing invasion value. Her healing-only comparison
 // still uses the same calculation for SP costs as the other healers.
 const invasion=heal.gearExempt?10:Math.round(core);
 return {ticks,cycle,casts,covered,type,amount,rotation,bridge,gear,core:Math.round(core),invasion,score};
}
// A regular ally heal earns one point per 3% max HP per attack (max 4).
// Unknown clocks or hit triggers cannot be converted to attack counts.
function enhancedHeal(h){
 if(!h)return null;
 // A full refill replaces missing HP only. Use the usual 2-point credit
 // for a timed heal. Credit the paired single-target guard just once.
 if(h.full){
  const bonus=2+guardValue([...h.mitigation,'low1'],0).personal;
  return {...h,bonus};
 }
 const total=h.pct*(h.targets||1)*(h.seconds||1);
 const weight=(h.credited||h.seconds||1)/(h.seconds||1);
 const bonus=h.attacks?Math.round(weight*Math.min(4,total/(3*h.attacks))):h.hits||h.front?1:2;
 return {...h,bonus};
}
function openingRating(p,recovery){
 let value=p.effect;
 if(p.hit){
  const [atk,basic,cast]=p.hit;
  value=(atk===null?1:atk/120)*(basic*2+cast*(p.castCredit??1))/100;
 }else if(recovery)value=recovery.invasion;
 return [Math.min(10,Math.round(value))+p.reach+p.steady,p.extra];
}
// Estimate how many of the five *other* allies benefit at the first cast.
// Zone sizes are scoring assumptions. Even a wide zone doesn't guarantee
// team coverage. A random proc never satisfies a reliable mitigation check.
const guardReach={all:5,wide:4,nearby:2,enemyZone:2,front:2,low1:1,low3:3,priority:2,random:0};
function guardValue(guard,ticks){
 if(!guard)return {target:null,personal:0,team:0};
 const [pct,seconds,target,limit]=guard;
 const strength=Math.min(1,pct/30)*Math.min(1,seconds/6)*10/Math.max(10,ticks)*(limit ? .5 : 1);
 const personal=Math.round(3*strength*guardReach[target]/5);
 const team=target==='all'?Math.round(6*strength):0;
 return {target,personal,team};
}
// Compare a physical wave and a magic wave equally. In each case start at half
// HP, then take another 50% of max HP evenly over 6 s after the first cast.
// These are scoring assumptions, not an in-game damage or healing formula.
function tankRating(p,shield,guard){
 const [hp,crit,critDamage]=p.stats;
 // Fixed scales near the upper end of KR Lv.1 base stats. Adding a new tank
 // or changing the owned roster must not rescale everyone else's rating.
 const fraction=(n,scale)=>Math.min(1,n/scale);
 const base=14*fraction(hp,3000)+fraction(crit,280)+fraction(critDamage,280);
 const seconds=6,damage=50;
 const uptime=([,duration=seconds])=>fraction(duration,seconds);
 const effect=profile=>profile?profile[0]*uptime(profile):0;
 const heal=(p.heal||0)+2*(p.basicHeal||0)+(p.lostHeal||0)/2+seconds*effect(p.regen);
 const wall=p.barrier||shield;
 const absorb=wall?Math.min(wall[0]*(p.roaming ? 0.5 : 1),damage*uptime(wall)):0;
 const reduction=effect(p.reduce||(guard?.[2]==='all'&&guard))*damage/100;
 function saved(type){
  const protection=p.only&&p.only!==type?0:absorb+reduction;
  return Math.min(damage,heal+effect(p.teamHP)+protection);
 }
 const sustain=9*(saved('physical')+saved('magic'))/(2*damage);
 // Score shared defense and a separate ally heal once each. A 40% full-party effect gives
 // 8 points. Personal barriers never give ally points or fill the shared slot.
 const shared=p.roaming?null:shield||p.teamHP||p.help;
 let support=shared?8*fraction(effect(shared),40)*shared[2]/3:0;
 if(p.allyHeal){
  const [atk,pct,duration,targets]=p.allyHeal;
  support+=2.5*targets*fraction(atk*pct*duration/2000,30);
 }
 // Delayed enemy defense break contributes up to four offensive support
 // points. The tank's own physical and magic defenses are never scored.
 if(p.defDown)support=Math.max(support,4*fraction(p.defDown[0],1500)*fraction(p.defDown[1],16));
 // Silvia's guests deal bonus damage to monsters and grant attack speed.
 // No high-grade cooldown, Aside shield or SP regeneration in this score.
 if(p.guest){
  const [extra,multiplier,haste]=p.guest;
  support+=3*fraction(extra*multiplier,1000)+2*fraction(haste,50);
 }
 const control=(p.control||0)+((p.immune||0)+(p.weaken||0))/2;
 const diversion=6*fraction(effect(p.decoy),100);
 return [Math.round(base+sustain),Math.min(10,Math.round(support+control+diversion))];
}
// Local points for a first invasion party, not a combat damage estimate.
// All 3★ start at 60 before growth and conditional attacks. Exceptional 2★ compete on skill value.
function invasionScore(stars,standout,[primary,utility],ticks,castPenalty=0){
 const speed=ticks<=5?5:ticks<=10?4:ticks<=15?3:ticks<=20?2:ticks<=30?1:0;
 // castPenalty is a rating adjustment in points. SP schedules stay unchanged.
 const skill=primary+utility+Math.max(0,speed-castPenalty);
 if(stars===1)return Math.floor(skill/2);
 return (stars===3?60:standout?55:45)+skill;
}
const pool=rows.map(([name,trait,lane,role,aliases,attack,file,profile,stars,eldyne,skills],id)=>{
 const {guard,sp=0,taunt=0,aid,conditional,heal,shield,opening,standout=false}=skills;
 const [max,start,tick]=opening,ticks=Math.ceil((max-start)/tick);
 const protection=guardValue(guard,ticks);
 const hpProc=enhancedHeal(skills.hpProc);
 const recovery=healingRating(profile,heal,opening,hpProc);
 const [primary,extra]=role==='탱커'?tankRating(profile,shield,guard):openingRating(profile,recovery);
 const solo=spSchedule(skills);
 const ordinary=skills.refund||skills.recharge?spSchedule({...skills,refund:0,recharge:null}):solo;
 const selfBonus=+solo.slice(0,2).some((tick,i)=>ordinary[i]==null||ordinary[i]-tick>=2);
 const ratings=[primary,Math.min(10,extra+protection.personal+selfBonus)];
 // Give Eldynes a modest growth allowance, up to 95 before enhanced
 // attacks. Do not stack that allowance with an existing investment bonus.
 const base=invasionScore(stars,standout,ratings,ticks,skills.castPenalty);
 const investment=skills.investment||0;
 // Keep dealer growth for current invasion picks. Skill, lane and counter
 // scores stay independent, even if a dealer has no growth allowance.
 const canGrow=eldyne&&(role!=='딜러'||skills.invasionPick);
 const growth=canGrow?Math.max(0,Math.min(skills.growthCap??3,95-base)-investment):0;
 const atkScale=(profile.hit?.[0]??120)/120;
 const upgrade=([basic,enhanced,uses]=[0,0,0])=>Math.round((enhanced-basic)*uses*atkScale/100);
 const enhanceBonus=upgrade(profile.enhance);
 const laneEffects=skills.laneEffects?.map(e=>({...e,points:e.points+upgrade(e.upgrade)}))||null;
 const laneBonus=laneEffects?Math.max(...laneEffects.map(e=>e.points+(e.twoDealers||0))):0;
 // Self-revival is separate from the six-second damage window. Credit
 // one recovery after the opening, never once per cast or as an ally heal.
 const reviveBonus=skills.waveRevive?4:0;
 // Best possible position is also an upper bound when pruning the search.
 // Show two thirds of full-party mitigation in the invasion list. Settle
 // this credit against the strongest party effect once the six are known.
 const guardCredit=Math.round(protection.team*2/3);
 const score=base+investment+growth+reviveBonus+enhanceBonus+laneBonus+(hpProc?.bonus||0)+guardCredit+(skills.invasionDelta||0);
 const areaPoints=skills.areaPoints??(skills.area?5:0);
 const formation=skills.formation;
 const partnerCap=formation==='physical'||formation==='star'||formation==='roaming'?2:formation==='backDealer'||formation==='amelia'?1:0;
 const barrier=shieldRating(shield,ticks);
 const tank=+(role==='탱커'),deal=+(role==='딜러');
 return {id,name,short:name==='시온 더 다크불릿'?'시온':name,trait,c:traits.indexOf(trait),lane,l:lanes.indexOf(lane),
  solo,selfBonus,feed:skills.feed,priority:name==='에르핀(왕도)'?1000:profile.hit?.[0]??120,
  damageCap:skills.damageCap||0,role,aliases,file,score,ratings,standout,ticks,stars,eldyne,grade:eldyne?'엘다인':stars+'성',area:+!!areaPoints,areaPoints,formation,partnerCap,protection,sp,taunt,aid,conditional,
  tank,deal,healer:+!!recovery,sustain:+!!(recovery||barrier),recovery,barrier,
  investment,growth,reviveBonus,enhanceBonus,hpProc,laneEffects,laneBonus,guardCredit,
  multiTankPenalty:skills.multiTankPenalty||0,phys:+(deal&&attack==='물리')};
});
// Keep the initial rating immutable. The three formation rows do not describe
// actual distances during battle, so only apply a selected out-of-range case.
const frontProfiles=pool.flatMap(p=>{
 const mode=rows[p.id][10].heal?.frontMiss;
 if(!mode)return [];
 const drop=p.recovery.invasion+(mode==='all'?p.hpProc.bonus:0);
 return [{id:p.id,inside:p.score,outside:p.score-drop}];
});
const frontMisses=new Set();
function setFrontMisses(ids){
 const selected=new Set(ids);
 frontMisses.clear();
 for(const {id,inside,outside} of frontProfiles){
  if(selected.has(id))frontMisses.add(id);
  pool[id].score=selected.has(id)?outside:inside;
 }
}
// Compare SP availability, not animation timings. Use 1 basic hit / 2 ticks.
// Feeds use the source's solo timetable so concurrent grants are independent
// of roster iteration order. Never feed an accelerated cycle back into itself.
function spSchedule(sk,grants=null,unusedPearls=false){
 const [cap,initial,rate]=sk.opening;
 let balance=initial,blocked=0,refundAt=-1;
 const events=[],limit=30;
 for(let t=1;t<=limit;t++){
  if(t<=blocked)continue;
  balance+=rate+(t%2===0?(sk.hitSP??1):0);
  if(sk.recharge&&t%(2*sk.recharge[0])===0)balance+=sk.recharge[1];
  if(t===refundAt)balance+=cap*0.6;
  balance+=grants?.[t]||0;
  if(balance+1e-7<cap)continue;
  events.push(t);
  // Channeled Erpin spends SP while firing. Only compare her opening.
  if(sk.openOnly)break;
  balance=cap*(sk.refund||0);
  if(sk.pause)blocked=t+sk.pause;
  if(unusedPearls&&sk.pearls&&refundAt<0)refundAt=t+10;
 }
 return events;
}
const sources=pool.filter(p=>p.feed);
const plans=pool.map(p=>new Map([[0,p.solo]]));
function charged(p,mask){
 const cache=plans[p.id];
 if(cache.has(mask))return cache.get(mask);
 const sk=rows[p.id][10], [cap,,rate]=sk.opening,add=new Float64Array(31);
 for(const source of sources){
  if(!(mask&source.feedBit))continue;
  const f=source.feed;
  if(f.rate){
   for(let t=1;t<=f.duration;t++)add[t]+=rate*f.rate;
  }else if(f.every){
   for(let t=2*f.every;t<=30;t+=2*f.every)add[t]+=f.flat;
  }else for(const cast of source.solo){
   for(let n=1;n<=f.duration&&cast+n<=30;n++)add[cast+n]+=f.flat||cap*f.fraction;
  }
 }
 const events=spSchedule(sk,add);
 cache.set(mask,events);return events;
}
sources.forEach((p,i)=>p.feedBit=1<<i);
// "Highest ATK" proxy with gear prioritized on the main damage dealer.
function priorityDealer(ids){
 let lead=null;
 for(const id of ids){
  const p=pool[id];
  if(p.deal&&(!lead||p.priority>lead.priority||(p.priority===lead.priority&&p.id<lead.id)))lead=p;
 }
 return lead;
}
// Ring effects use same-lane allies, not guaranteed coverage of six.
function spImpact(t,details=false){
 const lead=priorityDealer(t.ids);
 let team=0,focus=0,direct=0;
 const nearby=[0,0,0],report=[];
 for(let i=0;i<t.ids.length;i++){
  const p=pool[t.ids[i]],f=p.feed,l=t.positions[i];
  if(!f||f.lane!=null&&f.lane!==l)continue;
  if(f.target==='leader')direct|=p.feedBit;
  else if(f.target==='all')team|=p.feedBit;
  else if(f.target==='near')nearby[l]|=p.feedBit;
  else if(f.target==='leaderNear')focus|=p.feedBit;
 }
 if(focus&&lead)nearby[t.positions[t.ids.indexOf(lead.id)]]|=focus;
 let gained=0;
 for(let i=0;i<t.ids.length;i++){
  const p=pool[t.ids[i]];
  let mask=team|nearby[t.positions[i]];
  if(p===lead)mask|=direct;
  mask&=~(p.feedBit||0);
  if(!details&&!mask)continue;
  const a=p.solo,b=mask?charged(p,mask):a;
  // First two SP thresholds only. A newly reachable cast counts up to
  // two ticks. Never reward a slower cast or double-count first-cast gains.
  const advance=Math.max(0,...[0,1].map(k=>b[k]===undefined?0:a[k]===undefined?2:a[k]-b[k]));
  gained+=Math.min(2,advance);
  if(details)report.push({name:p.short,before:a,after:b,advance,opening:!!rows[p.id][10].openOnly});
  if(!details&&gained>=4)return 2;
 }
 return details?report:Math.min(2,Math.floor(gained/2));
}

const ameliaId=pool.find(p=>p.name==='아멜리아').id;
const royalId=pool.find(p=>p.name==='에르핀(왕도)').id;
const arelId=pool.find(p=>p.name==='아르엘').id;
const lively=traits.indexOf('활발'),pure=traits.indexOf('순수'),resonance=traits.indexOf('공명');
const sustainLabel='힐/보호막';
const essentials=[['deal','딜러'],['tank','탱커'],['sustain',sustainLabel]];
// A roster can include more than six candidates. Only claim a lane shield
// if the roster contains a second ally who can actually stand in that lane.
function missingRoles(ids){
 const cols=place(ids).cols;
 return essentials.filter(([key])=>!ids.some(id=>{
  const p=pool[id];
  return key==='sustain'?p.healer||shieldValue(p,cols)>0:p[key];
 })).map(([,name])=>name);
}
// A single shield tank can cover two requirements. An existing lane shield
// can also become active when the last ally joins that row.
function minRoleSlots(flags){
 return +(!(flags&2)) + +((flags&5)!==5);
}
function roleFlags(p){
 // An available row can be assumed for the search bound only.
 const canArea=p.area||p.laneEffects?.some(e=>e.area);
 return p.tank|p.deal<<1|p.sustain<<2|(+!!canArea)<<3;
}
function patternOf(counts){
 const shape=counts.filter(Boolean).sort((a,b)=>b-a).join('+');
 return ['4+2','2+2+2','6'].includes(shape)?shape:'';
}
function royalFormation(counts){
 return +(counts[lively]===4&&counts[pure]===2);
}
// Keep the search and the invasion list in the same order.
const scoreFirst=(a,b)=>pool[b].score-pool[a].score||+(b===royalId)-+(a===royalId)||a-b;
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
// Partial rosters can exceed six. For missing-role hints it is enough to
// check whether any flexible ally could activate a lane shield.
function place(ids){
 const positions=ids.map(id=>pool[id].l),cols=[0,0,0];
 for(const l of positions)if(l>=0)cols[l]++;
 let needed=-1;
 if(positions.includes(-1)&&!ids.some(id=>pool[id].healer||shieldValue(pool[id],cols))){
  const source=ids.map(id=>pool[id]).find(p=>p.barrier?.lane);
  if(source)needed=source.l;
 }
 for(let k=0;k<ids.length;k++)if(positions[k]<0){
  const l=needed>=0?needed:cols.indexOf(Math.min(...cols));
  positions[k]=l;cols[l]++;needed=-1;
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
  &&t.deal>=1&&t.tank>=1&&t.sustain>=1&&!!t.synergy.pattern;
}
// Healing and ally shields are a minimum requirement. Only their strongest
// active effect contributes a quality bonus, regardless of provider count.
function compositionBonus(twoDealers,areaPoints,balanced,reliable,synergy,formation,royal){
 return (royal?3:6)*twoDealers+areaPoints+6*balanced+3*reliable+(synergy-60)/5+4*formation;
}
// Two tanks can fill a weak slot. Keep the incentive for a second dealer.
function balanced(tanks,deals,royal){
 return tanks>=1&&tanks<=2&&deals<=3&&(royal||tanks+deals>=3);
}
// Resolve row-dependent effects only after the flexible positions are assigned.
function areaAt(p,l){
 return p.laneEffects?.[l]?.area?5:p.areaPoints;
}
function partnerPoints(p,l,t){
 switch(p.formation){
  case 'row':return t.cols[l]===1?(p.healer?-1:-2):0;
  case 'backDealer':return +(t.backDealers>+(l===0&&p.deal));
  case 'star':return priorityDealer(t.ids)?.phys?2:0;
  case 'physical':return t.rangedPhysical>+(l!==2&&p.phys)?2:0;
  case 'amelia':return +t.ids.includes(ameliaId);
  case 'roaming':return t.cols[l]>1?2:0;
  default:return 0;
 }
}
function ranking(t){
 const bonus=compositionBonus(t.deal>=2,t.areaPoints,!t.soloRoaming&&balanced(t.tank,t.deal,t.royal),
  t.sustainScore>=7,t.synergy.value,t.royalFormation,t.royal);
 const support=+(t.sp>0)+ +(t.phys>0&&t.phys<t.deal)+ +(t.taunt>0);
 return [6-t.oneStar,t.individual+bonus+t.teamGuard+t.spBonus+t.partnerBonus,+!t.soloRoaming,+(t.tank===2),t.threeStar,t.synergy.value,t.individual,support,t.sustainScore];
}
function difference(a,b){return a.rank.findIndex((v,i)=>v!==b.rank[i])}
function compare(a,b){
 // Keep a solo Arel team available, but only as a last resort.
 if(!!a.soloArel!==!!b.soloArel)return a.soloArel?1:-1;
 const i=difference(a,b);
 return i<0?0:b.rank[i]-a.rank[i];
}
function scoreAt(p,position,deals,tanks=0){
 const e=p.laneEffects?.[position];
 const score=p.score-(tanks>=2?p.multiTankPenalty:0);
 if(!e)return score;
 return score-p.laneBonus+e.points+(deals>=2?(e.twoDealers||0):0);
}
function evaluate(ids){
 // At most two flexible apostles today. Compare the actual legal layouts
 // so a lane shield, trained attack and SP support cannot be counted twice.
 const positions=ids.map(id=>pool[id].l),cols=[0,0,0],flex=[];
 let deals=0,tanks=0;
 for(let k=0;k<ids.length;k++){
  const l=positions[k],p=pool[ids[k]];
  deals+=p.deal;tanks+=p.tank;
  if(l<0)flex.push(k);else cols[l]++;
 }
 if(!flex.length)return evaluateAt(ids,cols,positions,deals,tanks);
 // Resolve equally good layouts consistently even when pins are reordered.
 flex.sort((a,b)=>ids[a]-ids[b]);
 // If a flexible ally is the only way to meet sustain, retain the
 // strongest feasible row shield before scoring interchangeable layouts.
 const needsShield=!ids.some(id=>pool[id].healer||shieldValue(pool[id],cols));
 let best=null;
 function assign(j){
  if(j===flex.length){
   const t=evaluateAt(ids,cols.slice(),positions.slice(),deals,tanks);
   if(!best||(needsShield&&t.shieldScore!==best.shieldScore
      ?t.shieldScore>best.shieldScore:compare(t,best)<0))best=t;
   return;
  }
  const k=flex[j];
  for(let l=0;l<3;l++)if(cols[l]<3){
   positions[k]=l;cols[l]++;assign(j+1);cols[l]--;
  }
 }
 assign(0);
 return best;
}
function evaluateAt(ids,cols,positions,deals,tanks=ids.reduce((n,id)=>n+pool[id].tank,0)){
 const t={ids,cols,positions,oneStar:0,threeStar:0,healScore:0,shieldScore:0,sustainScore:0,sustain:0,individual:0,tank:tanks,deal:deals,healer:0,shield:0,phys:0,area:0,areaPoints:0,partnerBonus:0,backDealers:0,rangedPhysical:0,soloRoaming:false,teamGuard:0,sp:0,taunt:0};
 const counts=[0,0,0,0,0,0];
 let guardCredit=0;
 for(let k=0;k<ids.length;k++){
  const p=pool[ids[k]];counts[p.c]++;
  // Healing elsewhere can still fill the ally support slot. Only reachable
  // heals can earn the reliable sustain bonus. Shields are scored separately.
  if(p.recovery&&!frontMisses.has(p.id))t.healScore=Math.max(t.healScore,p.recovery.score);
  const shield=shieldValue(p,cols);
  t.shieldScore=Math.max(t.shieldScore,shield);
  // A dual healer/shielder occupies a single slot, even if both effects fire.
  t.sustain+=+(p.healer||shield>0);
  t.oneStar+=+(p.stars===1);t.threeStar+=+(p.stars===3);
  const effect=p.laneEffects?.[positions[k]];
  t.individual+=scoreAt(p,positions[k],deals,tanks);
  t.healer+=p.healer;t.shield+=+(shield>0);
  const l=positions[k],area=areaAt(p,l);
  t.phys+=p.phys;t.area+=+(area>0);
  t.areaPoints=Math.max(t.areaPoints,area);
  if(l===0)t.backDealers+=p.deal;
  if(l!==2)t.rangedPhysical+=p.phys;
  if(tanks===1&&p.formation==='roaming')t.soloRoaming=true;
  t.teamGuard=Math.max(t.teamGuard,p.protection.team);
  guardCredit+=p.guardCredit;
  t.sp+=(p.sp||effect?.sp||0);t.taunt+=p.taunt;
 }
 for(let k=0;k<ids.length;k++){
  const p=pool[ids[k]];
  if(p.formation)t.partnerBonus+=partnerPoints(p,positions[k],t);
 }
 t.soloArel=tanks===1&&ids.includes(arelId);
 t.teamGuard-=guardCredit;
 t.sustainScore=Math.max(t.healScore,t.shieldScore);
 const royal=ids.includes(royalId);
 t.royal=royal;
 t.spBonus=t.sp>0&&t.deal&&t.tank&&t.sustain?spImpact(t):0;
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
 const ids=Array.from(selected).filter(i=>pool[i]).sort(scoreFirst);
 const pins=requiredPicks(ids,locked);
 const hold=[...pins],rest=ids.filter(i=>!pins.has(i));
 if(hold.length>6||capacity(hold)<hold.length||capacity(ids)<6||new Set(ids).size!==ids.length)return null;
 if(missingRoles(ids).length)return null;
 if(hold.length===6){const t=evaluate(hold);return eligible(t)?t:null;}
 // Keep the ordinary tank bit for Arel so she can still fill an otherwise missing role.
 const otherTank=16;
 const lookup=pool.map(p=>roleFlags(p)|(p.tank&&p.id!==arelId?otherTank:0));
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
 // The remaining list is score-sorted. Its next k entries are an upper
 // bound on any k picks, even before lane, role and trait restrictions.
 const prefix=[0],tail=[],nonOneLeft=[],bestGuard=[],pickedGuard=[0];
 // Allow every possible partner effect on the path and on remaining picks.
 // Ignore any negative adjustments when computing this optimistic bound.
 const partnerTail=Array(rest.length+1).fill(0);
 let partnerCeiling=0;
 bestGuard[rest.length]=0;
 const nextRole=[1,2,4].map(bit=>({bit,next:[]}));
 tail[rest.length]=nonOneLeft[rest.length]=0;
 for(const id of rest)prefix.push(prefix.at(-1)+pool[id].score);
 for(let i=rest.length-1;i>=0;i--){
  tail[i]=tail[i+1]|lookup[rest[i]];
  const p=pool[rest[i]];
  partnerTail[i]=partnerTail[i+1]+p.partnerCap;
  bestGuard[i]=Math.max(bestGuard[i+1],p.protection.team-p.guardCredit);
  nonOneLeft[i]=nonOneLeft[i+1]+(pool[rest[i]].stars>1);
  for(const {bit,next} of nextRole)next[i]=(lookup[rest[i]]&bit)?i:next[i+1];
 }
 const counts=[0,0,0,0,0,0],fixed=[0,0,0],path=[];
 let best=null,flags=0,tanks=0,deals=0,oneStar=0,individual=0;
 function push(id){
  const p=pool[id];path.push(id);counts[p.c]++;if(p.l>=0)fixed[p.l]++;
  pickedGuard[path.length]=Math.max(pickedGuard[path.length-1],p.protection.team-p.guardCredit);
  partnerCeiling+=p.partnerCap;
  individual+=p.score;oneStar+=+(p.stars===1);
  tanks+=p.tank;deals+=p.deal;flags|=lookup[id];
 }
 function pop(old){
  const p=pool[path.pop()];counts[p.c]--;if(p.l>=0)fixed[p.l]--;
  partnerCeiling-=p.partnerCap;
  individual-=p.score;oneStar-=+(p.stars===1);
  tanks-=p.tank;deals-=p.deal;flags=old;
 }
 function possible(start,slots){
  // A higher-scoring fallback must never prune a branch that can field another tank.
  const canUseOtherTank=!!((flags|(slots?tail[start]:0))&otherTank);
  if(best.soloArel&&canUseOtherTank)return true;
  if(!best.soloArel&&!canUseOtherTank)return false;
  const end=start+slots;
  let ceiling=individual+prefix[end]-prefix[start],forcedOnes=0;
  // A shield tank can also cover sustain. Never charge two slots or
  // deduct the same candidate's score twice when both roles are missing.
  for(const {bit,next} of nextRole){
   if((flags&bit)||(bit===4&&!(flags&1)))continue;
   const index=next[start];
   if(index===undefined)return false;
   const p=pool[rest[index]];
   forcedOnes+=+(p.stars===1);
   if(index>=end)ceiling-=pool[rest[end-1]].score-p.score;
  }
  const minOnes=oneStar+Math.max(forcedOnes,slots-nonOneLeft[start]);
  if(minOnes!==best.oneStar)return minOnes<best.oneStar;
  const enough=deals+slots>=2;
  const bonus=compositionBonus(enough,(flags|tail[start])&8?5:0,tanks<=2&&deals<=3&&(royal||tanks+deals+slots>=3),
   true,100,formationBound(start,slots),royal);
  // Keep equal scores for the remaining tiebreakers.
  const guard=Math.max(pickedGuard[path.length],slots?bestGuard[start]:0);
  const partners=partnerCeiling+Math.min(2*slots,partnerTail[start]);
  return ceiling+bonus+guard+partners+2>=best.rank[1];
 }
 function visit(start){
  const slots=6-path.length;
  // Preserve paths that can complete two requirements in one pick.
  if(((flags|tail[start])&7)!==7||minRoleSlots(flags)>slots)return;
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
// Show a direction only if an actual six can keep every pin, lane and role.
// No trial candidate is added to the user's roster or shown by name.
function traitSwaps(ids,pins){
 const owned=new Set(ids),seen=new Set(),options=new Map();
 const counts=traits.map(()=>0);
 for(const id of ids)counts[pool[id].c]++;
 for(const p of pool){
  if(owned.has(p.id)||p.c===resonance)continue;
  // Identical lane and role capabilities give the same feasibility check.
  const key=[p.c,p.l,p.deal,p.tank,p.healer,p.barrier?.lane,p.sustain,p.id===royalId].join('/');
  if(seen.has(key))continue;
  seen.add(key);
  const team=ids.length>6?recommend([...ids,p.id],pins):null;
  if(ids.length>6&&(!team?.ids.includes(p.id)||[...pins].some(id=>!team.ids.includes(id))))continue;
  const core=team?.ids.filter(id=>id!==p.id);
  for(const id of ids){
   const from=pool[id].c;
   if(pins.has(id)||core?.includes(id)||from===p.c||from===resonance)continue;
   if(!core){
    // Eliminate impossible splits before evaluating skills for each candidate.
    const next=counts.slice();
    next[from]--;next[p.c]++;
    const shape=harmony(next).pattern;
    if(!shape||options.has(from+'/'+p.c+'/'+shape))continue;
   }else{
    const before=[...core,id];
    if(capacity(before)<6||missingRoles(before).length||evaluate(before).synergy.pattern)continue;
   }
   const trial=team||evaluate(ids.map(old=>old===id?p.id:old));
   if(!trial||!eligible(trial))continue;
   const pattern=trial.synergy.pattern;
   const direction=from+'/'+p.c+'/'+pattern;
   if(!options.has(direction))options.set(direction,{from:traits[from],to:traits[p.c],pattern});
   if(options.size===3)return [...options.values()];
  }
 }
 return [...options.values()];
}
// Diagnose a failed roster without ever treating an unowned apostle as a selection.
function gapsFor(selected,locked){
 const ids=[...selected],missing=missingRoles(ids),need=6-capacity(ids);
 const pins=requiredPicks(ids,locked),manual=[...pins].filter(id=>id!==royalId);
 const result={missing,need,release:[],blocked:false,swaps:[]};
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
 result.blocked=!remaining||minRoleSlots([...pins].reduce((bits,id)=>bits|roleFlags(pool[id]),0))>remaining||
  counts.slice(0,5).filter(n=>n%2).length>remaining+counts[resonance];
 if(!need&&!missing.length&&!result.blocked)result.swaps=traitSwaps(ids,pins);
 return result;
}

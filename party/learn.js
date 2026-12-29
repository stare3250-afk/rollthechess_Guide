'use strict';
// Shared format for the local reader and the public correction validator.
const PartyLearning=(()=>{
 const title='[사도 인식] 공동학습 제보 v1';
 const keys=['trait','role','lane'];
 const values=[['순수','냉정','광기','활발','우울','공명'],['딜러','탱커','서포터'],['전열','중열','후열']];
 const valid=s=>typeof s==='string'&&/^[0-9a-f]{48}$/.test(s)&&new Set(s).size>=6;
 const tag=c=>keys.map((k,i)=>values[i].indexOf(c.attr[k])+1).join('');
 function compatible(p,badges){
  if(!p||typeof badges!=='string'||!/^([0-6])([0-3])([0-3])$/.test(badges)||badges.replaceAll('0','').length<2)return false;
  return keys.every((k,i)=>badges[i]==='0'||p[k]===values[i][badges[i]-1]||(k==='lane'&&p.lane==='전체열'));
 }
 // 192 relative comparisons on the central 10 x 9 cells. No RGB values,
 // pixels, file metadata, free text, browser identifier or account data.
 function feature(raw){
  if(!raw||raw.length<360)return null;
  const pixels=atob(raw).slice(-270);
  let seed=28451,hex='',bits=0,strong=0;
  const coord=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%90};
  function channel(i,k){
   const r=pixels.charCodeAt(i*3),g=pixels.charCodeAt(i*3+1),b=pixels.charCodeAt(i*3+2);
   return k===0?r-g:k===1?b-g:(r+2*g+b)/4;
  }
  for(let i=0;i<192;i++){
   const a=coord(),b=coord(),d=channel(a,i%5)-channel(b,i%5);
   if(Math.abs(d)>13)strong++;
   bits=(bits<<1)|Number(d>0);
   if(i%4===3){hex+=bits.toString(16);bits=0}
  }
  return strong>=38&&valid(hex)?hex:null;
 }
 const pop=[0,1,1,2,1,2,2,3,1,2,2,3,2,3,3,4];
 function distance(a,b,limit=192){
  let d=0;
  for(let i=0;i<48;i++){
   d+=pop[parseInt(a[i],16)^parseInt(b[i],16)];
   if(d>limit)break;
  }
  return d;
 }
 function correction(c,pool){
  if(!c.edited||!c.checked||c.id==null||c.id===c.initialId||!compatible(pool[c.id],tag(c)))return null;
  const code=feature(c.fp||c.overlap);
  return code?[pool[c.id].name,tag(c),code]:null;
 }
 function drafts(cards,pool){
  const reports=new Map();
  for(const c of cards){
   const row=correction(c,pool);
   if(row)reports.set(row.join('|'),row);
  }
  const batch=[],rows=[...reports.values()];
  while(rows.length){
   const part=rows.splice(0,8);
   const body=['RTC-1',...part.map(r=>r.join('|'))].join('\n');
   const url='https://github.com/stare3250-afk/rollthechess_Guide/issues/new?'+new URLSearchParams({title,body});
   batch.push({url,names:part.map(r=>r[0])});
  }
  return batch;
 }
 function apply(cards,index,pool){
  if(index?.version!==1||!Array.isArray(index.samples)||index.samples.length>1200||!index.samples.length)return;
  const byName=new Map(pool.map(p=>[p.name,p]));
  const refs=index.samples.filter(r=>Array.isArray(r)&&r.length===2&&byName.has(r[0])&&valid(r[1]));
  for(const c of cards){
   if(c.sure||c.named!=null||c.iconId!=null||c.conflict)continue;
   const codes=[c.fp||c.overlap,...(c.shifts||[])].map(feature).filter(Boolean);
   if(!codes.length)continue;
   const scores=new Map(),badges=tag(c);
   for(const [name,code] of refs){
    const p=byName.get(name);
    if(!compatible(p,badges))continue;
    const d=Math.min(...codes.map(s=>distance(s,code,30)));
    if(d<=30&&d<(scores.get(p.id)??Infinity))scores.set(p.id,d);
   }
   const [hit,other]=[...scores].sort((a,b)=>a[1]-b[1]);
   if(!hit||hit[1]>22||(other&&other[1]-hit[1]<9))continue;
   c.id=hit[0];c.rank=[c.id,...c.rank.filter(id=>id!==c.id)];
   c.sure=c.checked=!!(!c.partial&&hit[1]<=10&&!badges.includes('0'));
   c.reason=c.sure?'공동학습 일치':'공동학습 후보';
  }
 }
 return {title,valid,compatible,feature,distance,correction,drafts,apply};
})();
if(typeof module!=='undefined')module.exports=PartyLearning;

'use strict';
// Only published HTTPS destinations. Unknown domains and cross-site redirects
// need a human check. Never follow a login, a consent prompt or a private URL.
const sites=new Set(['mediate1082.github.io','lsbim.github.io','hn01182-hue.github.io',
  'ember5521.github.io','docs.google.com','arca.live','x.com','cafe.naver.com',
  'www.youtube.com','www.instagram.com','note.trickcal.com','shop.trickcal.com']);
const day=ms=>new Date(ms+32400000).toISOString().slice(0,10);
function targets(cat){
  const urls=new Set();
  for(const row of [...cat.guides,...cat.official,...cat.chapters,...cat.letters]){
    if(cat.statuses?.[row.id]==='stop'||cat.statuses?.[row.parent]==='stop'||
       (row.id?.startsWith('letter-')&&cat.statuses?.treasure==='stop')||
       (row.id?.startsWith('level-')&&cat.statuses?.level==='stop'))continue;
    const u=new URL(row.url);
    if(['gall.dcinside.com','m.dcinside.com'].includes(u.hostname))continue;
    u.hash='';
    if(u.hostname==='www.youtube.com'&&u.pathname==='/watch'){
      const id=u.searchParams.get('v');
      if(id)u.search='?v='+encodeURIComponent(id);
    }
    urls.add(u.href);
  }
  return [...urls];
}
async function probe(url,get=fetch){
  const u=new URL(url);
  if(u.protocol!=='https:'||u.username||u.password||u.port||!sites.has(u.hostname))return {state:'manual'};
  const watch=u.hostname==='www.youtube.com'&&u.pathname==='/watch';
  let next=watch?new URL('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(url)):u;
  try{
    const signal=AbortSignal.timeout(7500);
    for(let i=0;i<4;i++){
      const r=await get(next.href,{redirect:'manual',signal});
      await r.body?.cancel();
      const code=r.status;
      if(code>=200&&code<300)return {state:'ok',code};
      if([301,302,303,307,308].includes(code)&&r.headers.get('location')){
        next=new URL(r.headers.get('location'),next);
        if(next.origin!==u.origin||next.username||next.password||/\/(login|signin|consent|accounts)\b/i.test(next.pathname))return {state:'manual',code};
        continue;
      }
      if([401,403,405,429,451].includes(code))return {state:'blocked',code};
      return {state:code===404||code===410?'missing':'error',code};
    }
    return {state:'manual'};
  }catch{return {state:'error'};}
}
async function audit(cat,last=[],ms=Date.now(),get=fetch){
  const history=new Map((Array.isArray(last)?last:[]).map(r=>[r.url,r]));
  const groups=targets(cat),now=new Date(ms).toISOString();
  const limit=Date.now()+75000;
  let cursor=0;
  const result=[];
  async function worker(){
    while(cursor<groups.length){
      const i=cursor++,url=groups[i],prev=history.get(url);
      if(Number.isFinite(Date.parse(prev?.at))&&day(Date.parse(prev.at))===day(ms)){result[i]=prev;continue;}
      if(Date.now()>limit){if(prev)result[i]=prev;continue;}
      const test=await probe(url,get);
      const failures=['missing','error'].includes(test.state)?(prev?.failures||0)+1:0;
      result[i]={url,...test,at:now,failures,lastOk:test.state==='ok'?now:prev?.lastOk||null};
      if(url.startsWith('https://www.youtube.com/watch?'))await new Promise(done=>setTimeout(done,380));
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  return result.filter(Boolean);
}
module.exports={audit,targets,probe};

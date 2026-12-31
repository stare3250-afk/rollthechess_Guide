'use strict';
const previous='https://raw.githubusercontent.com/stare3250-afk/rollthechess_Guide/lounge-data/weekly.json';
const date=/(?:(\d{4})\s*(?:년|[./])\s*)?(\d{1,2})\s*(?:월|[./])\s*(\d{1,2})일?\s*(?:\([일월화수목금토]\))?\s*/;
const time=/([01]?\d|2[0-3]):([0-5]\d)/;
const period=new RegExp(date.source+'(?:'+time.source+'|(?:정기\\s*)?점검\\s*(?:종료\\s*)?(?:이후|후))\\s*[~～]\\s*'+date.source+time.source+'(?!\\d)');
const asTime=(h,m)=>'T'+h.padStart(2,'0')+':'+m;
const day=86400000;
// Only use names attached to a pickup heading or roster, never mentions in the rules.
function pickupNames(subject,lines){
  const names=new Set();
  const linked=/(?:더블|특별|선택|복각)\s*픽업|픽업\s*(?:엘다인\s*)?사도|사도.*픽업/;
  for(const line of [subject,...lines]){
    if(!linked.test(line)&&!/^(?:[^\w가-힣]*)(?:대상|모집|선택 가능)\s*사도\s*[:：]/.test(line))continue;
    if(/제외|확률|보상|중복|예시|주의|티켓|교환/.test(line))continue;
    const quoted=Array.from(line.matchAll(/["“‘'「『]([^"”’'」』\n]{1,100})["”’'」』]/g),m=>m[1]);
    const list=line.match(/(?:픽업\s*(?:(?:대상|엘다인)\s*)?|대상\s*|모집\s*|선택 가능\s*)사도\s*[:：]\s*(.+)$/);
    const parts=quoted.length?quoted:list?[list[1]]:[];
    for(const text of parts){
      for(const raw of text.split(/\s*(?:[,·ㆍ/&+、]|(?:와|과)\s+|\s및\s)\s*/)){
        const name=raw.trim();
        if(/^[가-힣a-zA-Z0-9][가-힣a-zA-Z0-9 ()-]{0,23}$/.test(name)&&!/픽업|모집|선택|확률/.test(name))names.add(name);
      }
    }
  }
  if(names.size>12||(/더블\s*픽업/.test(subject)&&names.size!==2))return [];
  return [...names];
}
// An announced end time alone does not mean the servers have reopened.
const completed=new RegExp('^\\[점검\\]\\s*'+date.source+'정기\\s*점검(?:.*\\(\\s*완료\\s*\\)|\\s*완료(?:\\s*안내)?\\s*$)');
const hours=new RegExp(date.source+time.source+'\\s*[~～]\\s*'+time.source,'g');
async function maintenanceToday(page,notices,readArticle,now){
  const today=now.slice(0,10);
  const sameDay=m=>m&&(!m[1]||m[1]===today.slice(0,4))&&+m[2]===+today.slice(5,7)&&+m[3]===+today.slice(8);
  const notice=notices.find(n=>sameDay(n.title?.trim().match(completed)));
  if(!notice)return;
  try{
    const {text}=await readArticle(page,notice);
    const interval=[...text.matchAll(hours)].filter(sameDay).at(-1);
    if(interval){
      const end=today+asTime(interval[6],interval[7]);
      if(end<=now)return end;
    }
  }catch(e){console.warn('점검 시간 조회 실패',notice.id,e.message);}
  // Completion is confirmed in the title, but the exact time may be absent.
  return now;
}
function parseEvent(post,article,calendar,maintenanceStart=()=>null){
  if(!/진행\s*이벤트/.test(article.board)||!article.title)return;
  const lines=article.text.replace(/[\u200B-\u200D\uFEFF]/g,'').split('\n').map(t=>t.trim()).filter(Boolean);
  const idx=lines.findIndex(t=>/기간|일시/.test(t)&&!/(보상|수령|교환|당첨|발표|배송)/.test(t)&&
    (/^(?:[^\w가-힣]*|1[.)]\s*)(?:이벤트|픽업|진행|모집|참여|판매|응모|접수)?\s*(?:진행|모집)?\s*(?:기간|일시)/.test(t)||period.test(t)));
  if(idx<0)return;
  const match=lines.slice(idx,idx+3).join(' ').match(period);
  if(!match)return;
  const [,sy,sm,sd,sh,si,ey,em,ed,eh,ei]=match;
  const first=calendar(sm,sd,post.date,sy);
  const start=sh?first+asTime(sh,si):maintenanceStart(first)||
    new Date(Date.parse(first)+day).toISOString().slice(0,10)+'T00:00';
  const end=calendar(em,ed,first,ey)+asTime(eh,ei);
  if(start>end||Date.parse(end.slice(0,10))-Date.parse(first)>100*day)return;
  const subject=article.title.trim().replace(/^(?:진행\s*중|진행\s*예정|시작\s*전|종료)\s*(?=\[)/,'')
    .replace(/^\[(?:이벤트|업데이트|커뮤니티|공지(?:사항)?)\]\s*/,'')
    .replace(/\s*\([^()]*~[^)]*\).*$/,'')
    .replace(/\s*\(수정\)\s*$/,'').replace(/\s*(?:진행\s*)?(?:예정\s*)?안내\s*$/,'').trim();
  const pick=/픽업\s*(?:엘다인\s*)?사도|사도\s*(?:(?:모집|더블|선택|특별)\s*)?픽업|(?:더블|선택)\s*픽업/.test(subject);
  const members=pick?pickupNames(subject,lines):[];
  const title=members.length?members.join(' · '):pick&&/특별/.test(subject)?'특별 픽업':subject;
  if(!title||title.length>90)return;
  const choice=pick&&/선택\s*픽업|선택\s*가능\s*사도/.test(subject+' '+lines.join(' '));
  return {id:post.id,title,pick,start,end,...(members.length?{members}:{}),...(choice?{choice:true}:{})};
}
async function collectEvents(page,{boardRows,readArticle,posted,calendar,tidy,notices=[]},ms=Date.now(),prior={}){
  const now=new Date(ms+9*3600000).toISOString().slice(0,16);
  const entries=new Map();
  try{
    const result=await page.request.get(previous,{timeout:6500});
    if(result.ok()){
      const saved=await result.json();
      if(Array.isArray(saved.updates))prior.updates=saved.updates;
      if(Array.isArray(saved.links))prior.links=saved.links;
      for(const row of saved.events||[]){
        if(/^\d{1,12}$/.test(row?.id)&&row.end>=now)entries.set(row.id,row);
      }
    }
  }catch(e){console.warn('이전 일정 조회 실패',e.message);}
  try{
    const opened=await maintenanceToday(page,notices,readArticle,now);
    const rows=await boardRows(page,13);
    const seen=new Set();
    let recent=0;
    for(const row of rows){
      if((row.pinned||recent>=10)&&!/픽업/.test(row.title))continue;
      if(!/^\d{1,12}$/.test(row.id)||seen.has(row.id)||!row.title||/당첨자|종료 안내|결과 발표/.test(row.title))continue;
      try{
        const published=posted(tidy(row.date),ms);
        if(Date.parse(now.slice(0,10))-Date.parse(published)>45*day)continue;
        seen.add(row.id);
        if(!row.pinned)recent++;
        const article=await readArticle(page,row);
        const saved=entries.get(row.id)?.start;
        const entry=parseEvent({id:row.id,date:published},article,calendar,first=>{
          // Keep a confirmed start on subsequent days and on notice board outages.
          if(saved?.startsWith(first+'T')&&saved<=now)return saved;
          if(opened?.startsWith(first+'T'))return opened;
        });
        if(!entry)continue;
        if(entry.end>=now)entries.set(row.id,entry);
        else entries.delete(row.id);
      }catch(e){console.warn('일정 해석 보류',row.id,e.message);}
    }
  }catch(e){console.warn('이벤트 목록 조회 실패',e.message);}
  return [...entries.values()].sort((a,b)=>a.end.localeCompare(b.end)||a.id.localeCompare(b.id)).slice(0,60);
}
module.exports={parseEvent,collectEvents};

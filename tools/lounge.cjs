'use strict';
// Only the public, rendered Naver Lounge boards. Never read comments or profiles.
const { writeFileSync } = require('node:fs');
const { setTimeout: pause } = require('node:timers/promises');
const root = 'https://game.naver.com/lounge/Trickcal/board/';
const boards = {patch: [11, '업데이트'], note: [8, '개발자노트']};
const tidy = s => s.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
const compact = s => tidy(s).replace(/[^가-힣]/g, '');
const day = 86400000;
const kst = ms => new Date(ms + 9*3600000).toISOString().slice(0,10);

function calendar(m, d, near, y) {
  const year = +near.slice(0,4);
  const dates = (y ? [+y] : [year-1,year,year+1]).map(n => {
    const date = new Date(Date.UTC(n,+m-1,+d));
    return date.getUTCMonth()===+m-1 && date.getUTCDate()===+d ? date.toISOString().slice(0,10) : null;
  }).filter(Boolean);
  const dist = date => Math.abs(Date.parse(date)-Date.parse(near));
  if (!dates.length) throw Error('잘못된 공지 날짜');
  return dates.sort((a,b)=>dist(a)-dist(b))[0];
}
function posted(text, now) {
  const date = text.match(/^(?:(\d{4})\.)?(\d{1,2})\.(\d{1,2})\.?$/);
  if (date) {
    // Publication dates cannot be in the future. Patch and event dates can.
    const today=kst(now);
    const md=date[2].padStart(2,'0')+'-'+date[3].padStart(2,'0');
    const year=date[1]||Number(today.slice(0,4))-Number(md>today.slice(5));
    return calendar(date[2],date[3],today,year);
  }
  const ago = text.match(/^(\d+)\s*(초|분|시간|일)\s*전$/);
  if (ago) return kst(now - +ago[1]*({초:1000,분:60000,시간:3600000,일:day})[ago[2]]);
  if (/^(방금|오늘)/.test(text)) return kst(now);
  if (/^어제/.test(text)) return kst(now-day);
  throw Error('날짜 확인 실패: '+text);
}
function select(rows, kind, now=Date.now()) {
  // Pinned rows repeat across all boards, even with an [업데이트] prefix.
  const entries = rows.filter(r=>!r.pinned && /^\d{1,12}$/.test(r.id) && r.title)
    .map(({id,title,date})=>({id,title:tidy(title),date:posted(tidy(date),now)}));
  if (!entries.length) throw Error(kind+' 게시판이 비어 있습니다');
  if (kind==='note') return {post:entries[0]};
  const match = title => title.match(/(\d{1,2})월\s*(\d{1,2})일.*업데이트.*(?:내역|내용|안내)/);
  const post = entries.find(r=>match(r.title)) || entries[0];
  const published = post.date;
  const patchDate = match(post.title);
  if (patchDate) post.date = calendar(patchDate[1],patchDate[2],published);
  const related = entries.filter(r=>r.id!==post.id && !match(r.title) &&
    r.date>=published).slice(0,2);
  return {post,related};
}
const cleanHeading = t => t.replace(/^[◎◈◆▶■●\-\s]+/,'').replace(/(?:이|가|을|를)?\s*(시작|진행|추가|오픈|개선|변경|확장|등장)됩니다\.?$/,' $1').trim();
function highlights(kind, lines, bold) {
  const pool = new Map();
  const offer = (score,raw)=>{
    const s = tidy(raw);
    if(s.length<4 || s.length>54 || /바로\s*가기|다운로드|공식 홈페이지|안녕하세요|감사합니다|판매|패키지|상점 ▶|진행 예정 이벤트 목록|일괄 개선|기억 조각/.test(s))return;
    pool.set(s,Math.max(score,pool.get(s)||0));
  };
  if (kind==='note') {
    const heads = [...new Set(bold.filter(s=>s.length>=4 && s.length<=34 &&
      !/[.!?,]$|^[※\-ㄴ┗]|바로\s*가기|다운로드|감사|안녕/.test(s)))];
    for(const title of heads) {
      const start=lines.indexOf(title);
      if(start<0) continue;
      const next = lines.findIndex((s,i)=>i>start && heads.includes(s));
      const body = lines.slice(start+1,next<0?start+12:next).join(' ');
      const levels=body.match(/(\d+)(레벨|단계)에서\s*(?:최대\s*)?(\d+)\2/);
      const date=body.match(/(\d+)월\s*(\d+)일\s*업데이트/);
      const suffix=date?' ('+date[1]+'/'+date[2]+')':'';
      const change=levels?' '+levels[1]+' → '+levels[3]+levels[2]:'';
      const label=levels?title.replace(/\s*(증가|확장)$/,''):title;
      offer(3 + (date?4:0) + (levels?2:0),label+change+suffix);
    }
  } else {
    let topic='';
    for(const [i,line] of lines.entries()){
      if(line.startsWith('◎')) {
        topic=cleanHeading(line);
        if(!/사전 안내|종료|예정입니다|기간|구매|할인/.test(topic))
          offer(/신규 사도|정규 시즌|차원 대충돌|테마극장|엘리아스 프론티어|한정 사도|신규 콘텐츠/.test(topic)?8:4,topic);
      }
      const from=line.match(/변경\s*전\s*[:：]\s*(.+)/);
      const to=lines[i+1]?.match(/변경\s*후\s*[:：]\s*(.+)/);
      if(from && to){
        const target=lines[i-2]?.match(/^(?:\d+[.)]\s*)?(.{2,24}?)(?:이|가)\s*변경됩니다/);
        const label=target?.[1] || lines[i-1]?.match(/\[(.+?)\]/)?.[1];
        if(label) offer(12,label+' '+from[1]+' → '+to[1]);
      }
      if(/자동 진행 기능/.test(line)){
        const list=lines[i+1]?.match(/대상 콘텐츠\s*[:：]\s*(.+)/);
        if(list) offer(10,list[1].replaceAll(', ','·')+' 자동 진행 추가');
      }
      if(/가능한 레벨까지 레벨업/.test(line))offer(9,'사도 일괄 레벨업 기능 추가');
      if(/^(?:-|ㄴ) .*(?:기능이 추가|확장|상향|조정|개선)됩니다/.test(line)) offer(6,cleanHeading(line));
      if(/신규 사도|신규 엘다인/.test(line) && /^◎/.test(line)) offer(11,topic);
    }
  }
  if(!pool.size) for(const s of lines) {
    if (/추가됩니다|확장됩니다|개선됩니다|변경됩니다|시작됩니다/.test(s)) offer(1,cleanHeading(s));
  }
  return [...pool].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([s])=>s);
}
function summarize(kind,post,article) {
  if(compact(article.board)!==boards[kind][1] || !article.title) throw Error('게시판 불일치: '+post.id);
  const lines=article.text.split('\n').map(tidy).filter(Boolean);
  if(lines.join('').length<60) throw Error('본문 로딩 실패: '+post.id);
  const points=highlights(kind,lines,article.bold.map(tidy));
  // Keep the article link even when the publisher uses an image instead of headings.
  const title=tidy(article.title);
  return {...post,title,points};
}
async function boardRows(page,number){
  await page.goto(root+number+'?order=new',{waitUntil:'domcontentloaded'});
  const rows=page.locator('tr[class*="board_detail"]');
  await rows.first().waitFor({state:'visible'});
  return page.locator('tr[class*="board_detail"],tr[class*="board_fix"]').evaluateAll(items=>items.map(row=>{
    const a=row.querySelector('a[href*="/board/detail/"]');
    return {pinned:row.className.includes('board_fix'),id:a?.pathname.split('/').pop(),
      title:a?.innerText,date:row.cells[2]?.innerText};
  }));
}
async function readArticle(page,post){
  await page.goto(root+'detail/'+post.id,{waitUntil:'domcontentloaded'});
  const viewer=page.locator('div[class*="wrap_content"] .nng-viewer').first();
  await viewer.waitFor({state:'visible'});
  return viewer.evaluate(el=>{
    const wrap=el.closest('div[class*="wrap_content"]');
    const paragraphs=[...el.querySelectorAll('p')];
    return {board:wrap.firstElementChild.innerText,title:wrap.querySelector('strong[class*="feed_title"]')?.innerText,
      text:paragraphs.length?paragraphs.map(p=>p.innerText).join('\n'):el.innerText,
      bold:paragraphs.filter(p=>p.querySelector('b,strong')).map(p=>p.innerText)};
  });
}
async function collect(page,kind,lists={}){
  lists[kind]=await boardRows(page,boards[kind][0]);
  const {post,related}=select(lists[kind],kind);
  const article=await readArticle(page,post);
  return {...summarize(kind,post,article),related};
}
// A pinned notice can appear on every board. Prefer the row on its own board.
function updatesFrom(lists,previous=[],now=Date.now()){
  const dedicated=new Set([...(lists.patch||[]),...(lists.note||[])]
    .filter(r=>!r.pinned).map(r=>r.id));
  const posts=new Map();
  const sources=['notice','event','winner','pv'];
  for(const source of [...sources,'pinned']){
    const rows=source==='pinned'?Object.values(lists).flat().filter(r=>r.pinned):
      (lists[source]||[]).filter(r=>!r.pinned);
    for(const row of rows){
      const {id}=row;
      if(!/^\d{1,12}$/.test(id)||dedicated.has(id)||posts.has(id)||!row.title||!row.date)continue;
      const title=tidy(row.title).replace(/^(?:진행\s*중|진행\s*예정|시작\s*전|종료)\s*(?=\[)/,'');
      if(!title||title.length>300||/^\[개발자\s*노트\]|^\[업데이트\].*월\s*\d+일.*업데이트.*(?:내역|내용|안내)/.test(title))continue;
      let date;
      try{date=posted(tidy(row.date),now);}catch{continue;}
      const kind=/^\[(?:점검|긴급\s*점검)\]/.test(title)?'점검':
        /^\[쿠폰\]/.test(title)?'쿠폰':
        source==='notice'||/^\[(?:공지(?:사항)?|안내)\]/.test(title)?'공지':
        source==='event'||/^\[이벤트\]/.test(title)?'이벤트':
        source==='winner'||/당첨자/.test(title)?'당첨':'기타';
      posts.set(id,{id,title,date,kind,source});
    }
  }
  const available=new Set([...posts.values()].map(r=>r.source));
  const today=kst(now);
  for(const row of previous){
    if(row.date<=today&&!available.has(row.source)&&!posts.has(row.id)&&!dedicated.has(row.id))posts.set(row.id,row);
  }
  return [...posts.values()].sort((a,b)=>b.date.localeCompare(a.date)||Number(b.id)-Number(a.id)).slice(0,100);
}
async function main(file){
  if (!file) throw Error('출력 파일을 지정하세요');
  const {chromium}=require('playwright-core');
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const page=await browser.newPage({locale:'ko-KR',timezoneId:'Asia/Seoul',viewport:{width:1280,height:960}});
    page.setDefaultTimeout(22000);
    await page.route('**/*',route=>['image','font','media'].includes(route.request().resourceType())?route.abort():route.continue());
    const data={},lists={};
    for (const kind of Object.keys(boards)) {
      for(let attempt=1;attempt<=3;attempt++){
        try{data[kind]=await collect(page,kind,lists);break;}
        catch(e){
          console.warn(kind,attempt,page.url(),e.message);
          if(attempt===3) throw e;
          await pause(3000*attempt);
        }
      }
      console.log(kind,data[kind].date,data[kind].id,data[kind].points.length+'개');
    }
    // A missing event board must not block the patch and developer note feed.
    const {collectEvents}=require('./lounge-events.cjs');
    page.setDefaultTimeout(8500);
    const prior={};
    const eventsBoard=async(p,n)=>lists.event=await boardRows(p,n);
    for(const [key,number] of Object.entries({notice:3,winner:14,pv:22})){
      try{lists[key]=await boardRows(page,number);}
      catch(e){console.warn('소식 목록 조회 실패',key,e.message);}
    }
    data.events=await collectEvents(page,{boardRows:eventsBoard,readArticle,posted,calendar,tidy,notices:lists.notice},Date.now(),prior);
    data.updates=updatesFrom(lists,prior.updates);
    if(!data.updates.some(post=>post.source==='notice'))throw Error('공식 공지사항을 확인할 수 없습니다');
    console.log('공식 소식',data.updates.length+'개',data.updates[0].date,data.updates[0].id);
    try{
      const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../catalog.js'),'utf8');
      data.links=await require('./lounge-links.cjs').audit(require('./catalog.cjs').parse(source),prior.links);
      console.log('외부 주소',data.links.length,'응답 확인',data.links.filter(r=>r.state==='ok').length);
    }catch(e){
      console.warn('링크 검사 보류',e.message);
      if(prior.links)data.links=prior.links;
    }
    console.log('일정',data.events.length+'개');
    writeFileSync(file,JSON.stringify(data,null,2)+'\n');
  }finally{await browser.close();}
}
if (require.main===module) main(process.argv[2]).catch(err=>{console.error(err);process.exitCode=1;});
module.exports={updatesFrom,select,summarize,highlights,collect,calendar};

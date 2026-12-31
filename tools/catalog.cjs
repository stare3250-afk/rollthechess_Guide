
'use strict';
// Node.js only. The source is parsed as JSON, never executed by this tool.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const file = path.join(root,'catalog.js');
const text = p => fs.readFileSync(p,'utf8');
const requireThat = (ok,msg) => { if(!ok) throw Error(msg); };
const validText = s => typeof s==='string' && s.trim() && !/[\r\n\t]/.test(s);
const slug = s => typeof s==='string' && /^[a-z][a-z0-9-]*$/.test(s);
function validPostDate(value){
  if(typeof value!=='string'||!/^\d{4}\.\d{2}\.\d{2}$/.test(value))return false;
  const date=value.replaceAll('.','-');
  return Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date;
}
function parse(src){
  const raw=src.match(/^(?:\/\/[^\n]*\n)*const catalog = (\{[\s\S]*\});\s*$/);
  requireThat(raw,'catalog.js 형식과 마지막 세미콜론을 확인하세요.');
  return JSON.parse(raw[1]);
}
function linkKey(raw){
  requireThat(validText(raw) && raw===raw.trim(),'빈 링크 또는 주소 공백');
  const u=new URL(raw);
  requireThat(u.protocol==='https:'&&!u.username&&!u.password,'HTTPS 주소 확인 '+raw);
  // The author moved the skill page. Keep /recommend.html a separate destination.
  if(u.href==='https://mediate1082.github.io/Trickal-Revive-Skill-Guide-Beta-0.8/')return 'https://mediate1082.github.io/trickcal-guide';
  if(['gall.dcinside.com','m.dcinside.com'].includes(u.hostname)){
    const [,id,no]=u.pathname.match(/^\/(?:board\/)?([^/]+)\/(\d+)\/?$/)||[];
    const gallery=id||u.searchParams.get('id'), post=no||u.searchParams.get('no');
    requireThat(gallery&&/^\d+$/.test(post),'디시 게시글 주소 확인 '+raw);
    return 'dc/'+gallery+'/'+post;
  }
  // A single letter video often covers several apostles at different timestamps.
  if(['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(u.hostname)){
    const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.match(/^\/(?:shorts|v|embed)\/([\w-]+)/)?.[1];
    const t=u.searchParams.get('t')||u.searchParams.get('start')||'0';
    if(id&&/^\d+s?$/.test(t))return 'youtube/'+id+'/'+parseInt(t,10);
  }
  for(const k of [...u.searchParams.keys()]) if(/^utm_|^fbclid$/.test(k))u.searchParams.delete(k);
  u.searchParams.sort();
  return u.origin+u.pathname.replace(/\/$/,'')+u.search+u.hash;
}
// Only links explicitly selected for the guide belong alongside gallery posts.
const selectedLinks=new Map([
  ['pick','https://mediate1082.github.io/trickcal-guide/'],
  ['recommend','https://mediate1082.github.io/trickcal-guide/recommend.html'],
  ['food-web','https://lsbim.github.io/foods/'],
  ['story-map','https://ember5521.github.io/trickcal-story-guide-ember/'],
  ['package','https://hn01182-hue.github.io/trickcal-calc/'],
  ['pc-arca','https://arca.live/b/trickcal/190545385'],
  ['invasion-party','https://stare3250-afk.github.io/rollthechess_Guide/party/']
]);
const galleryPost=g=>linkKey(g.url).startsWith('dc/rollthechess/');
function validate(data){
  const {guides,official,indexGroups,sections,topics,chapters,letters,bosses,legacyBosses=[],held=[]}=data;
  requireThat(Array.isArray(held),'검토 대기 목록 형식 확인');
  const entries=[...guides,...held];
  for(const g of [...entries,...bosses,...legacyBosses,...chapters,...letters]){
    if('added' in g)requireThat(typeof g.added==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(g.added)&&
      validPostDate(g.added.replaceAll('-','.')),'공략 등록일 오류 '+g.id);
  }
  for(const g of held)requireThat(g.parent&&!g.section&&validText(g.reviewNote),'보류 글의 원글과 검토 기준 확인 '+g.id);
  for(const g of guides)requireThat(!('reviewNote' in g),'검토가 끝나지 않은 글 '+g.id);
  requireThat([chapters,letters,bosses].every(v=>Array.isArray(v)&&v.length),'성장 연재, 편지 또는 보스 공략 누락');
  const retired=data.retired||[];
  requireThat(Array.isArray(retired)&&retired.every(slug)&&new Set(retired).size===retired.length,'제외한 자료 ID 확인');
  const ids=new Set(retired), links=new Map();
  const audiences=new Set(indexGroups.map(group=>group.id));
  requireThat(indexGroups.length===3&&['newbie','advanced','common'].every(k=>audiences.has(k)),'대상별 목차 ID 확인');
  const activity=data.contentCover;
  requireThat(activity?.id==='contents'&&[activity.label,activity.caption,activity.name].every(validText)&&
    slug(activity.picture)&&/^pickups\/[a-z0-9-]+\.jpg$/.test(activity.cover)&&
    fs.existsSync(path.join(root,'art',activity.cover)),'콘텐츠별 공략 표지 확인');
  audiences.add(activity.id);
  const archive=data.archiveCover;
  requireThat(archive?.id==='archive'&&archive.cover==='archive'&&[archive.label,archive.caption,archive.name].every(validText)&&
    slug(archive.picture)&&fs.existsSync(path.join(root,'art','archive.webp')),'기록소 표지 확인');
  requireThat(data.archiveGroups&&Object.keys(data.archiveGroups).length&&
    Object.entries(data.archiveGroups).every(([id,label])=>slug(id)&&validText(label)),'기록소 분류 확인');
  audiences.add(archive.id);
  requireThat(new Set(indexGroups.map(g=>g.cover)).size===indexGroups.length,'분류 표지 중복');
  const images=new Map();
  function validateImage(g){
    if('imageX' in g){
      requireThat(Number.isInteger(g.imageX)&&g.imageX>=0&&g.imageX<=100,'이미지 위치 확인 '+g.id);
      const src=path.join(root,'art','guides',g.id+'.webp');
      requireThat(fs.existsSync(src),'공략 이미지 누락 '+g.id);
      const bytes=fs.readFileSync(src);
      requireThat(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'&&
        bytes.readUInt32LE(4)===bytes.length-8,'WebP 형식 확인 '+g.id);
      const key=bytes.toString('base64');
      requireThat(!images.has(key),'같은 이미지 중복 '+images.get(key)+' / '+g.id);
      images.set(key,g.id);
    }
  }
  for(const table of [topics,sections])for(const [k,v] of Object.entries(table))
    requireThat(slug(k)&&validText(v),'분류 확인 '+k);
  for(const row of [...entries,...official,...chapters,...letters,...bosses,...legacyBosses]){
    requireThat(validText(row.title),'제목 누락');
    const k=linkKey(row.url);
    requireThat(!links.has(k),'주소 중복 '+links.get(k)+' / '+row.title);
    links.set(k,row.title);
  }
  for(const g of guides){
    requireThat(selectedLinks.has(g.id)?selectedLinks.get(g.id)===g.url:galleryPost(g),
      '트릭컬 갤러리 글 또는 직접 지정한 링크만 등록 가능 '+g.id);
  }
  for(const g of entries){
    requireThat(slug(g.id)&&!ids.has(g.id),'ID 중복 또는 형식 오류 '+g.id);
    const boss=g.id==='pve'||Object.hasOwn(data.pveInfo,g.id);
    const external=g.audience==='external'&&!galleryPost(g)&&g.id!=='invasion-party';
    requireThat(boss?g.audience==='pve':audiences.has(g.audience)||external,'공략 대상 확인 '+g.id);
    ids.add(g.id);
    requireThat(validText(g.summary)&&validText(g.tags),'요약 또는 검색어 확인 '+g.id);
    requireThat(Array.isArray(g.topics)&&g.topics.length&&g.topics.every(k=>Object.hasOwn(topics,k))
       &&new Set(g.topics).size===g.topics.length,'주제 확인 '+g.id);
    if(g.audience==='archive'||'archiveGroup' in g)
      requireThat(g.audience==='archive'&&!g.inline&&slug(g.archiveGroup)&&Object.hasOwn(data.archiveGroups,g.archiveGroup),'기록소 항목 확인 '+g.id);
    if('theaterYear' in g)requireThat(g.archiveGroup==='theater'&&Number.isSafeInteger(g.theaterYear)&&
      g.theaterYear>0,'테마극장 연차 확인 '+g.id);
    if('section' in g)requireThat(Object.hasOwn(sections,g.section),'입문 분류 확인 '+g.id);
    if('no' in g)requireThat(g.section&&Number.isInteger(g.no)&&g.no>=1&&g.no<=14,'번호 확인 '+g.id);
    if('basis' in g)requireThat(validText(g.basis),'기준 시점 확인 '+g.id);
    if('date' in g)requireThat(validPostDate(g.date),'공략 작성일 확인 '+g.id);
    if('edition' in g)requireThat(g.edition==='./guides/'+g.id+'.html'&&fs.existsSync(path.join(root,g.edition)),'공략 편집본 확인 '+g.id);
    validateImage(g);
    if('checked' in g)requireThat(/^\d{4}-\d{2}-\d{2}$/.test(g.checked)&&
      new Date(g.checked).toISOString().slice(0,10)===g.checked,'확인일 오류 '+g.id);
    if('inline' in g){
      const parent=guides.find(p=>p.id===g.parent);
      requireThat(Array.isArray(g.inline)&&g.inline.length===2&&g.inline.every(validText)&&
        parent&&!parent.parent&&parent.audience===g.audience&&parent.topics.join()===g.topics.join()&&
        guides.filter(x=>x.inline&&x.parent===g.parent).length===1&&
        (data.shortcuts.some(([id])=>id===g.id)||(galleryPost(parent)&&galleryPost(g))),
        '통합 공략 링크 확인 '+g.id);
    }
    for(const k of Object.keys(g))requireThat(['id','title','summary','tags','url','edition','topics','section','no','basis','date','checked','imageX','audience','parent','reviewNote','inline','added','archiveGroup','theaterYear'].includes(k),'알 수 없는 항목 '+k);
  }
  for(const g of entries)if('parent' in g){
    requireThat(!g.section&&guides.some(p=>!p.parent&&p.id===g.parent),'보충 자료의 원글 확인 '+g.id);
  }
  for(const [parent,rows] of [['level',chapters],['treasure',letters],['pve',[...bosses,...legacyBosses]]]){
    requireThat(ids.has(parent),'모음글 누락 '+parent);
    for(const r of rows){
      requireThat(slug(r.id)&&!ids.has(r.id),'목차 ID 확인 '+r.id);
      validateImage(r);
      if(parent==='pve'){
        requireThat(linkKey(r.url)==='dc/rollthechess/'+r.id.slice(4)&&r.id.startsWith('pve-'),'보스 글 번호 확인 '+r.id);
        requireThat([r.mode,r.tags].every(validText),'보스 분류·검색어 확인 '+r.id);
      }
      ids.add(r.id);
    }
  }
  for(const g of [...bosses,...legacyBosses,...Object.values(data.pveInfo)]){
    requireThat(validPostDate(g.date),'보스 글 작성일 확인 '+g.id);
    if(legacyBosses.includes(g))continue;
    requireThat([g.title,g.mode,g.tags,g.author].every(validText)&&linkKey(g.url).startsWith('dc/rollthechess/'),
      '보스 글 원제·분류·검색어·작성자·원문 확인 '+g.id);
    requireThat(!['steps','grid','headline','summary'].some(key=>key in g),'보스 목록에는 원문 정보만 등록 '+g.id);
  }
  for(const [id,info] of Object.entries(data.pveInfo)){
    requireThat(guides.some(g=>g.id===id&&g.url===info.url&&(!g.date||g.date===info.date))&&info.id===id,
      '기존 공략의 ID와 원문, 작성일 확인 '+id);
  }
  for(const size of ['phone','wide'])requireThat(fs.existsSync(path.join(root,'art','bosses','clasp-'+size+'.mp4')),'진입 컷신 누락 '+size);
  const modes={frontier:['프론티어'],clash:['차원 대충돌'],clash2:['차원 대충돌 2.0'],abyss:['심해 대격돌']};
  const galleryIds=new Set([...guides,...chapters].filter(galleryPost).map(g=>g.id));
  for(const [id,entry] of Object.entries(data.studyUpdates||{})){
    const base=guides.find(g=>g.id===id),lead=guides.find(g=>g.id===entry.lead);
    requireThat(base?.no&&lead&&validText(entry.source)&&(!entry.label||validText(entry.label)),'입문 공략 교체 확인 '+id);
    const sources=[id,entry.lead,...entry.refs||[]];
    requireThat(sources.every(key=>galleryIds.has(key))&&new Set(sources).size===sources.length,'입문 참고 글 확인 '+id);
  }
  const activityIds=new Set(),activityKeys=new Set();
  requireThat(Array.isArray(data.contentMenus)&&data.contentMenus.length,'콘텐츠 목차 확인');
  for(const menu of data.contentMenus){
    requireThat(slug(menu.id)&&!activityKeys.has(menu.id)&&validText(menu.name)&&
      Array.isArray(menu.ids)&&menu.ids.length,'콘텐츠 항목 확인 '+menu.id);
    activityKeys.add(menu.id);
    for(const id of menu.ids){
      requireThat(!activityIds.has(id)&&guides.some(g=>g.id===id&&g.audience==='contents'&&!g.inline),
        '콘텐츠 중복 또는 분류 확인 '+id);
      activityIds.add(id);
    }
  }
  for(const g of guides)if(g.audience==='contents'&&!g.inline)
    requireThat(activityIds.has(g.id),'콘텐츠별 목차 누락 '+g.id);
  const cover=data.pveCover;
  requireThat(cover?.id==='pve'&&cover.cover==='bosses/cover'&&[cover.label,cover.caption,cover.name].every(validText)&&
    fs.existsSync(path.join(root,'art','bosses','cover.webp')),'보스 PvE 표지 확인');
  const listed=new Set(), portraits=new Set(), posts=new Map(bosses.map(g=>[g.id,g]));
  requireThat(data.pveMenus&&Object.keys(data.pveMenus).length===Object.keys(modes).length,'보스 PvE 메뉴 확인');
  for(const [mode,labels] of Object.entries(modes)){
    const groups=data.pveMenus[mode], keys=new Set();
    requireThat(Array.isArray(groups)&&groups.length,'보스 분류 누락 '+mode);
    if(mode==='frontier')requireThat(groups[0].id==='common','프론티어 공통 메뉴 확인');
    for(const group of groups){
      requireThat(slug(group.id)&&!keys.has(group.id)&&validText(group.name),'보스 메뉴 확인 '+group.id);
      keys.add(group.id);
      if((mode==='frontier'&&group.id!=='common')||mode==='clash'){
        requireThat(slug(group.art)&&!portraits.has(group.art)&&
          fs.existsSync(path.join(root,'art','bosses',group.art+'.webp')),'보스 이미지 누락 또는 중복 '+group.id);
        portraits.add(group.art);
      }
      requireThat(Array.isArray(group.ids)&&(group.ids.length||(mode==='frontier'&&group.id==='r41')),'빈 보스 메뉴 '+group.id);
      for(const id of group.ids){
        const row=posts.get(id);
        requireThat(!listed.has(id)&&(row?labels.includes(row.mode):guides.some(g=>g.id===id&&!g.inline&&id!=='pve'&&g.topics.includes('battle'))),'보스 메뉴 중복 또는 잘못된 분류 '+id);
        if(!row)requireThat(data.pveInfo[id]?.id===id,'기존 공략의 원문 정보 누락 '+id);
        listed.add(id);
      }
    }
  }
  for(const id of Object.keys(data.pveInfo))requireThat(listed.has(id),'공용 글이 목차에서 누락됨 '+id);
  for(const id of posts.keys())requireThat(listed.has(id),'보스 메뉴에서 빠진 글 '+id);
  const order=Object.keys(sections).flatMap(k=>guides.filter(g=>g.section===k));
  requireThat(order.length>=14&&order.every((g,i)=>i<14?g.no===i+1:!g.no),'01~14 순서 또는 번호 없는 구역 확인');
  requireThat(ids.has('beginner')&&topics.hero&&topics.growth,'입문 원문 또는 사도·육성 연결 누락');
  const picks=data.suggestions;
  requireThat(Array.isArray(picks)&&picks.length===3&&new Set(picks).size===3&&picks.every(id=>guides.some(g=>g.id===id)&&!['caution','season'].includes(data.statuses?.[id])),'추천 공략 3개를 확인하세요.');
  requireThat(Array.isArray(data.shortcuts)&&data.shortcuts.length===4&&new Set(data.shortcuts.map(s=>s[0])).size===4&&
    data.shortcuts.every(([id,label])=>guides.some(g=>g.id===id)&&validText(label)),'바로가기 4개 확인');
  const html=text(path.join(root,'index.html'));
  for(const c of official)requireThat(slug(c.icon)&&html.includes('id="i-'+c.icon+'"'),'아이콘 누락 '+c.title);
  for(const group of indexGroups){
    const pool=guides.filter(g=>g.audience===group.id);
    requireThat(validText(group.label)&&validText(group.caption)&&pool.length&&group.rows.length,'대상별 목차 설명 또는 글 누락 '+group.name);
    requireThat(validText(group.name)&&slug(group.picture)&&fs.existsSync(path.join(root,'art',group.picture+'.webp')),'목차 이미지 확인 '+group.name);
    requireThat(slug(group.cover)&&fs.existsSync(path.join(root,'art',group.cover+'.webp')),'분류 표지 확인 '+group.name);
    for(const [title,desc,to,preview] of group.rows){
      requireThat(validText(title)&&validText(desc)&&validText(to),'목차 연결 확인 '+title);
      const internal=to.startsWith('#');
      const sample=pool.find(g=>g.id===(internal?preview:to));
      requireThat(sample&&sample.imageX!=null,'대상 또는 목차 삽화 확인 '+title);
      if(!internal){requireThat(preview===undefined,'목차 연결 확인 '+title);continue;}
      if(to==='#begin'){requireThat(sample.id==='beginner','기존 목차 연결 확인');continue;}
      const [,topic,who]=to.match(/^#topic\/([a-z-]+)\/([a-z-]+)$/)||[];
      requireThat(who===group.id&&(topic==='build'?sample.topics.some(t=>t==='hero'||t==='growth'):sample.topics.includes(topic)),'목차 주제 또는 대상 확인 '+title);
    }
  }
  return order;
}
function compare(old,data){
  const retired=new Set(data.retired||[]);
  for(const id of old.retired||[])requireThat(retired.has(id),'제외한 자료 ID 누락 '+id);
  const rows=(source,key)=>key==='guides'?[...source.guides,...(source.held||[])]:key==='bosses'?[...(source.bosses||[]),...(source.legacyBosses||[])]:source[key]||[];
  for(const [list,key] of [['guides','id'],['official','icon'],['chapters','id'],['letters','id'],['bosses','id']]){
    const next=new Map(rows(data,list).map(g=>[g[key],g]));
    for(const g of rows(old,list)){
      const row=next.get(g[key]);
      // Only an explicitly retired, unnumbered external link may disappear.
      if(!row&&list==='guides'&&retired.has(g.id)&&!g.section&&!g.no&&
        !selectedLinks.has(g.id)&&!galleryPost(g))continue;
      requireThat(row,'기존 항목 누락 '+g[key]);
      const moved=g.id==='pick'&&g.url==='https://mediate1082.github.io/Trickal-Revive-Skill-Guide-Beta-0.8/'&&
        row.url==='https://mediate1082.github.io/trickcal-guide/';
      requireThat(row.url===g.url||moved,'기존 주소 변경 '+g[key]);
      if(g.added)requireThat(row.added===g.added,'기존 등록일 변경 '+g[key]);
      requireThat(row.no===g.no,'기존 번호 변경 '+g[key]);
      if(g.imageX!=null)requireThat(row.imageX!=null,'기존 이미지 누락 '+g.id);
      if(g.section)requireThat(row.section===g.section,'입문 분류 변경 '+g[key]);
    }
  }
}
function add(src,input){
  const g=JSON.parse(input);
  g.added??=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  const before=parse(src);
  validate(before);
  const end=src.indexOf('\n  ]',src.indexOf('"guides": ['));
  requireThat(end>=0,'guides 배열 서식 확인');
  const out=src.slice(0,end)+',\n    '+JSON.stringify(g)+src.slice(end);
  const data=parse(out);
  validate(data);compare(before,data);
  requireThat(data.guides.length===before.guides.length+1,'추가 실패');
  return out;
}
function main([cmd='check',arg]){
  const src=text(file);
  if(cmd==='add'){
    const out=add(src,arg?text(arg):text(0));
    const tmp=file+'.'+process.pid+'.tmp';
    fs.writeFileSync(tmp,out,{flag:'wx'});
    fs.renameSync(tmp,file);
  }else requireThat(['check','list','review','held'].includes(cmd),'check [기준커밋] | add [JSON파일] | list [대상] | review [대상] | held [대상]');
  const data=parse(text(file));
  const order=validate(data);
  if(cmd==='check'&&arg){
    requireThat(/^[a-zA-Z0-9][a-zA-Z0-9_.~^/-]*$/.test(arg),'기준 커밋 확인');
    const prev=execFileSync('git',['show',arg+':catalog.js'],{cwd:root,encoding:'utf8'});
    compare(parse(prev),data);
    console.log('기준본 대비 누락·미확인 주소 변경·번호 변경 없음');
  }
  // Mirror the directory without hiding the original index from editorial lists.
  const stopped=id=>data.statuses?.[id]==='stop';
  const cards=data.guides.filter(g=>!g.inline&&g.audience!=='pve'&&g.id!=='beginner'&&!stopped(g.id)&&!stopped(g.parent));
  const bossCount=stopped('pve')?0:Object.values(data.pveMenus).flat().flatMap(group=>group.ids).filter(id=>!stopped(id)).length;
  console.log('일반 공략 '+cards.length+'편 / 검토 대기 '+(data.held||[]).length+'개 / 기존 목차 수록 '+order.length+'개 / 공식 '+data.official.length+'개');
  console.log('성장 연재 '+data.chapters.length+'편 / 애장품 편지 '+data.letters.length+'건 / 보스 PvE '+bossCount+'편');
  const directory=[...data.indexGroups,data.contentCover,data.archiveCover,{id:'external',label:'외부'}];
  const belongs=(g,id)=>g.audience===id;
  console.log(directory.map(a=>a.label+' '+cards.filter(g=>belongs(g,a.id)).length+'편').join(' | '));
  console.log(Object.entries(data.topics).map(([k,v])=>v+' '+cards.filter(g=>g.topics.includes(k)).length+'편').join(' | '));
  if(cmd==='check'||cmd==='add')return;
  requireThat(!arg||directory.some(a=>a.id===arg),'대상은 newbie, advanced, contents, common, archive, external 중 하나로 지정하세요.');
  if(cmd==='held'){
    for(const g of data.held||[])if(!arg||belongs(g,arg))console.log([g.id,g.title,g.reviewNote,g.url].join('\t'));
    return;
  }
  const pool=data.guides.filter(g=>!arg||belongs(g,arg));
  const rows=cmd==='list'?pool:pool.filter(g=>!g.checked).sort((a,b)=>priority(b)-priority(a));
  for(const g of rows)console.log([g.id,g.title,g.audience,g.topics.join(','),g.basis||'-',g.checked||'미기록',g.url].join('\t'));
}
const priority=g=>Number(Boolean(g.basis))*2+Number(g.topics.some(t=>['battle','money','tools'].includes(t)));
if(require.main===module){
  try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={parse,validate,add,compare,linkKey};

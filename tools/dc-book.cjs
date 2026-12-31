'use strict';
// Build a data-only branch. Never run gallery scripts or store raw HTML.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {setTimeout:sleep}=require('node:timers/promises');
const {parse,linkKey}=require('./catalog.cjs');
const digest=b=>createHash('sha256').update(b).digest('hex').slice(0,32);
const article=no=>'https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no='+no;
const limit=24*1024*1024;
const pic=/^[0-9a-f]{32}\.webp$/;
const stamp=()=>new Date().toISOString().slice(0,10);
function records(catalog,excluded){
  const posts=new Map();
  for(const g of [...catalog.guides,...catalog.chapters,...catalog.letters,...catalog.bosses]){
    if(catalog.statuses?.[g.id]==='stop'||catalog.statuses?.[g.parent]==='stop'||
      (g.id.startsWith('level-')&&catalog.statuses?.level==='stop')||
      (g.id.startsWith('pve-')&&catalog.statuses?.pve==='stop')||
      (g.id.startsWith('letter-')&&catalog.statuses?.treasure==='stop'))continue;
    const no=linkKey(g.url).match(/^dc\/rollthechess\/(\d+)$/)?.[1];
    if(no&&!excluded.includes(no))posts.set(no,g.id);
  }
  return posts;
}
function safe(raw,base,media=false){
  if(!raw||!raw.trim())return '';
  try{
    const u=new URL(raw,base);
    if(u.username||u.password||!['http:','https:'].includes(u.protocol))return '';
    if(media){
      if(u.port||!/^dcimg\d*\.dcinside\.(com|co\.kr)$/.test(u.hostname)||u.pathname!=='/viewimage.php')return '';
      u.protocol='https:';
    }
    return u.href;
  }catch{return ''}
}
function extract(html,no){
  const $=require('cheerio').load(html);
  const body=$('.writing_view_box .write_div').first();
  const head=$('.gallview_head').first();
  const title=head.find('.title_subject').first().text().trim();
  const author=head.find('.nickname').first().text().trim();
  const date=head.find('.gall_date').first().text().trim().slice(0,10);
  if(!body.length||!title||!author){
    if(!body.length&&/삭제된 게시물|게시물이 존재하지 않|삭제되었거나 존재하지|삭제되었거나 없는 게시물|존재하지 않는 게시물/.test(html))return null;
    throw Error('본문 또는 작성자 확인 실패');
  }
  const url=article(no);
  const canonical=$('meta[property="og:url"]').attr('content');
  if(canonical&&/\/rollthechess\/\d+|[?&]no=\d+/.test(canonical)&&linkKey(canonical)!=='dc/rollthechess/'+no)throw Error('게시물 번호 불일치');
  body.find('script,style,noscript,button,.tip_box2,.imgnum,.num.img,.appending,.og-img,form,template').remove();
  const blocks=[];
  let line=[];
  function flush(){
    if(line.length&&line.some(span=>span.text.trim()))blocks.push({line});
    line=[];
  }
  function walk(n,href='',bold=false){
    if(n.type==='text'){
      const text=n.data.replace(/[\r\n\t ]+/g,' ').replace(/\u200b/g,'');
      if(text&&(line.length||text.trim()))line.push({text,...(href?{href}:{}),...(bold?{bold:true}:{})});
      return;
    }
    if(n.type!=='tag')return;
    const tag=n.name,a=n.attribs||{};
    if(tag==='br'){flush();return}
    if(tag==='a')href=safe(a.href,url);
    if(tag==='img'){
      flush();
      const src=safe(a['data-original']||a['data-src']||a.src,url,true);
      if(src)blocks.push({src,...(href?{href}:{})});
      else if(href)blocks.push({line:[{text:'연결된 자료 열기',href}]});
      else blocks.push({original:true});
      return;
    }
    if(['iframe','video','audio','object','embed'].includes(tag)){
      flush();
      const movie=tag==='video'||(tag==='iframe'&&/\/board\/movie\/movie_view/.test(a.src||''));
      blocks.push(movie?{original:true,movie:true}:{original:true});return;
    }
    const row=['p','div','tr','blockquote','li','h1','h2','h3','h4','pre'].includes(tag);
    if(row)flush();
    if(tag==='td'&&line.length)line.push({text:' · '});
    for(const child of n.children||[])walk(child,href,bold||['b','strong','h1','h2','h3','h4'].includes(tag));
    if(row)flush();
  }
  walk(body[0]);flush();
  if(!blocks.some(b=>b.line||b.src||b.movie)||blocks.length>6000)throw Error('본문 분량 확인 필요');
  return {no,title,author,date,blocks};
}
// Keep only allowlisted diagnostics. An error page can echo a visitor IP,
// a request ID or cookies. Never publish it in the Actions log.
async function httpError(res){
  const status=res.status,after=res.headers.get('retry-after');
  const delay=after&&(/^\d+$/.test(after)?Number(after):Math.ceil((Date.parse(after)-Date.now())/1000));
  const retry=Number.isSafeInteger(delay)&&delay>=0?delay:null;
  const challenge=res.headers.get('cf-mitigated')==='challenge';
  let clue='',sample='';
  if(status===403&&!challenge){
    try{
      const reader=res.body?.getReader();
      if(reader){
        const {value}=await reader.read();
        sample=new TextDecoder().decode(value?.subarray(0,8192));
        await reader.cancel();
      }
    }catch{/* Keep the HTTP status even when the error body is unavailable. */}
  }else await res.body?.cancel().catch(()=>{});
  if(challenge||/captcha|challenge-platform|just a moment\.\.\./i.test(sample))clue='접속 확인 요구';
  else if(/해외.{0,12}(접속|차단)|country.{0,25}blocked|geo.?block/i.test(sample))clue='지역 제한 안내';
  else if(/robots\.txt|자동화된 접근|automated requests/i.test(sample))clue='자동 수집 제한 안내';
  else if(status===429||/too many requests|rate limit|과도한 요청|비정상적인 접근이 반복/i.test(sample))clue='요청량 제한';
  else if(status===401||/로그인 후 이용|로그인이 필요/i.test(sample))clue='인증 필요';
  else if(status===403)clue='거부 사유 미확인';
  const stop=challenge||[401,429].includes(status)||retry!==null||
    (status===403&&clue!=='거부 사유 미확인');
  const details=[clue,retry===null?'':'Retry-After '+retry+'초'].filter(Boolean);
  return Object.assign(Error(['HTTP '+status,...details].join(' · ')),{status,stop});
}
// No external link is followed. Only the constructed article URL and vetted
// gallery image hosts are fetched. Bound both download and decoded size.
async function get(url,referer){
  const res=await fetch(url,{signal:AbortSignal.timeout(referer?45000:12000),redirect:'manual',
    headers:{'user-agent':'RollthechessGuide/1.0 (+https://stare3250-afk.github.io/rollthechess_Guide/)',
      accept:referer?'image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8':'text/html,application/xhtml+xml;q=0.9',
      'accept-language':'ko-KR,ko;q=0.9',...(referer?{referer}:{})}});
  if(!res.ok)throw await httpError(res);
  const chunks=[];let size=0;
  for await(const chunk of res.body){
    if((size+=chunk.length)>(referer?limit:4*1024*1024))throw Error('파일 크기 초과');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function encode(input,groupPixels=40000000){
  const sharp=require('sharp');
  // Frame count multiplies libvips' decoded pixel budget. Check the first
  // frame separately, and constrain per-frame dimensions to WebP limits.
  const maxPixels=160000000;
  const info=await sharp(input,{limitInputPixels:maxPixels}).metadata();
  const frames=info.pages||1,height=info.pageHeight||info.height;
  if(!['webp','gif','png','jpeg','avif','heif'].includes(info.format)||info.width<2||height<2)throw Error('그림 형식 또는 크기 확인 필요');
  const pixels=info.width*height*frames;
  if(frames>1&&pixels>groupPixels*4){
    // Long animations use a much smaller output. Decode frames in groups so
    // that we do not have to keep a full-size animation in memory.
    if(frames>1600||pixels>1000000000)throw RangeError('움직이는 그림 크기 초과');
    const scale=Math.min(1,Math.sqrt(54000000/pixels),960/info.width);
    const w=Math.max(1,Math.floor(info.width*scale)),h=Math.max(1,Math.floor(height*scale));
    const group=Math.max(1,Math.floor(groupPixels/(info.width*height)));
    const raw=Buffer.alloc(w*h*4*frames);
    for(let page=0;page<frames;page+=group){
      const pages=Math.min(group,frames-page);
      const chunk=await sharp(input,{page,pages,limitInputPixels:maxPixels})
        .resize({width:w,height:h,fit:'fill'}).toColourspace('srgb').ensureAlpha().raw().toBuffer();
      if(chunk.length!==w*h*4*pages)throw RangeError('움직이는 그림 크기 초과');
      chunk.copy(raw,page*w*h*4);
    }
    const data=await sharp(raw,{raw:{width:w,height:h*frames,channels:4,pageHeight:h},limitInputPixels:maxPixels})
      .webp({quality:78,effort:2,loop:info.loop??0,delay:info.delay}).toBuffer();
    if(data.length>limit)throw Error('변환 크기 초과');
    const check=await sharp(data,{animated:true,limitInputPixels:maxPixels}).metadata();
    if(!check.pages||check.pageHeight!==h)throw RangeError('움직이는 그림 크기 초과');
    return {file:digest(data)+'.webp',w,h,data};
  }
  const image=sharp(input,{limitInputPixels:maxPixels,animated:frames>1});
  if(frames===1)image.rotate();
  const {data,info:out}=await image.resize({width:1440,height:16380,fit:'inside',withoutEnlargement:true}).webp({quality:86,effort:3}).toBuffer({resolveWithObject:true});
  if(data.length>limit)throw Error('변환 크기 초과');
  return {file:digest(data)+'.webp',w:out.width,h:out.pageHeight||out.height/(out.pages||1),data};
}
// Overlap transfer with conversion on image-heavy pages. Keep the request
// spacing, decode one file at a time, and never queue an entire gallery in RAM.
async function images(post,old,dir,read=get,wait=sleep){
  const reusable=new Map((old?.blocks||[]).filter(b=>pic.test(b.file)&&fs.existsSync(path.join(dir,b.file))).map(b=>[b.key,b]));
  const missing=[],groups=new Map();
  for(const block of post.blocks){
    if(!block.src)continue;
    const src=block.src,key=digest(src);
    delete block.src;
    if(reusable.has(key)){const {file,w,h}=reusable.get(key);Object.assign(block,{key,file,w,h});continue}
    if(!groups.has(key))groups.set(key,{key,src,blocks:[]});
    groups.get(key).blocks.push(block);
  }
  let stop,encoding=Promise.resolve();
  const active=new Set(),retry=[];
  async function download(group,repeated){
    const {key,src,blocks}=group;
    try{
      const dataIn=await read(src,article(post.no));
      // Older, high-resolution pictures can be slow. Let other transfers
      // finish while waiting for one, without decoding animations in parallel.
      const save=encoding.then(async()=>{
        const {data,...out}=await encode(dataIn);
        fs.writeFileSync(path.join(dir,out.file),data);
        for(const b of blocks)Object.assign(b,{key,...out});
      });
      encoding=save.catch(()=>{});
      await save;
    }catch(err){
      if(err.stop||[401,403,429].includes(err.status)){stop=err;return}
      if(/pixel limit|그림 크기 초과|변환 크기 초과|WebP.*limit/i.test(err.message)){
        console.warn(post.no,'큰 그림은 원문 연결',err.message);
        for(const b of blocks){b.original=true;b.large=true}
      }else if(!repeated&&(err.name==='TimeoutError'||err.status>=500)){
        retry.push(group);
      }else missing.push(err.message);
    }
  }
  async function transfer(batch,repeated){
    for(const group of batch){
      if(active.size===5)await Promise.race(active);
      if(stop)break;
      await wait(450);
      if(stop)break;
      const task=download(group,repeated);
      active.add(task);
      task.finally(()=>active.delete(task));
    }
    await Promise.all(active);
    if(stop)throw stop;
  }
  await transfer(groups.values(),false);
  if(retry.length)await transfer(retry,true);
  // Do not replace a working version with an incomplete image set.
  if(missing.length)throw Error('이미지 '+missing.length+'장 실패 ('+missing[0]+')');
}
// Compare only what the reader sees. Daily checks, remote tokens and image
// dimensions and the movie label on an existing attachment are metadata.
// Keep placeholders in order so actual attachment additions still count.
function revisionDay(previous,post,now=Date.now()){
  if(!previous)return;
  const visible=p=>JSON.stringify([p.title,p.blocks.map(b=>
    b.line?b.line:[b.file||'',b.href||''])]);
  if(visible(previous)===visible(post))return previous.revised;
  return new Date(now+9*3600000).toISOString().slice(0,10);
}
// The reader learned to distinguish video placeholders on Dec 26.
// f04d020 -> 8b95200 only changed the movie flag for these exact 19 articles.
// Never discard a later edit, even if it was made on the same day.
function migrateVideoLabels(book){
  if(book.revisionPolicy>=2)return;
  for(const [no,expected] of Object.entries(require('./dc-video-labels.json'))){
    const p=book.posts[no];
    if(p?.no===no&&p.revised==='2026-12-26'&&digest(JSON.stringify([no,p.title,p.blocks]))===expected)delete p.revised;
  }
  book.revisionPolicy=2;
}
// Fixed by default. Only a new annual index (not an episode) closes the last one.
// Use the same decision for reviewed imports and direct requests throughout a run.
function readerPolicy(catalog,now=Date.now(),rules=require('./dc-refresh.json')){
  const refresh=new Set(),closed=new Set();
  const minute=new Date(now+9*3600000).toISOString().slice(0,16);
  const ids=new Set(catalog.guides.map(g=>g.id));
  for(const [id,rule] of Object.entries(rules)){
    if(!ids.has(id))throw Error('갱신 대상 ID 확인 필요 '+id);
    if(rule==='ongoing')refresh.add(id);
    else if(rule==='closed')closed.add(id);
    else{
      if(typeof rule!=='string'||!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(rule)||
         !validCheckDate(rule.slice(0,10)))throw Error('한국 시각 마감일 확인 필요 '+id);
      (minute<=rule?refresh:closed).add(id);
    }
  }
  const albums=catalog.guides.filter(g=>g.archiveGroup==='theater'&&
    Number.isSafeInteger(g.theaterYear)&&g.title===g.theaterYear+'년차 테마극장 모음집');
  const latest=albums.sort((a,b)=>b.theaterYear-a.theaterYear)[0];
  for(const album of albums){
    if(album===latest&&!closed.has(album.id))refresh.add(album.id);
    else{
      refresh.delete(album.id);
      closed.add(album.id);
    }
  }
  return {refresh,closed};
}
function collectionQueue(allowed,posts,refresh){
  const indexes=[],missing=[];
  for(const entry of allowed){
    const [no,id]=entry;
    if(refresh.has(id))indexes.push(entry);
    else if(!posts[no])missing.push(entry);
  }
  return indexes.concat(missing);
}
// Keep refused and unattempted IDs separate. A 403 is not proof of deletion.
// When a single public page is unavailable, let independent entries proceed.
async function collectPages(queue,posts,{read=get,parsePage=extract,wait=sleep,warn=console.warn}={}){
  const ready=[],failed=[],deferred=[];
  let denied=0,stopped=false;
  for(const [i,[no,id]] of queue.entries()){
    if(stopped){deferred.push(no);continue}
    if(i)await wait(denied?15000:2200);
    try{
      const html=await read(article(no));
      denied=0;
      const post=parsePage(html.toString('utf8'),no);
      if(!post){delete posts[no];console.log(no,'삭제');continue}
      ready.push([no,id,post]);
    }catch(err){
      denied=err.status===403?denied+1:0;
      if([404,410].includes(err.status)){delete posts[no];console.log(no,'삭제');continue}
      failed.push(no);
      warn(no,id,'본문',err.message);
      stopped=!!err.stop||[401,429].includes(err.status)||denied>=2||(!ready.length&&failed.length>=5);
    }
  }
  return {ready,failed,deferred,stopped};
}
function validCheckDate(value){
  return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
    Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
}
// The catalogue reviewer can supply a public page it has already read.
// Rebuild the data from allowlisted fields only. Never trust file names,
// checked dates in the future, or a request to read another gallery.
function reviewedPages(bundle,allowed,posts,today=stamp(),refresh=new Set()){
  if(bundle.version!==1||!bundle.posts||Array.isArray(bundle.posts)||typeof bundle.posts!=='object')throw Error('검토 자료 형식 오류');
  const ready=[];
  for(const [no,p] of Object.entries(bundle.posts)){
    if(!allowed.has(no))continue;
    if(posts[no]&&(!refresh.has(allowed.get(no))||posts[no].checked>=p?.checked))continue;
    const fail=()=>{throw Error(no+' 검토 자료 형식 오류')};
    if(p?.no!==no||!validCheckDate(p.checked)||p.checked>today)fail();
    const {title,author,date,checked}=p;
    if(![title,author,date].every(x=>typeof x==='string'&&x.trim()&&x.length<=500)||
       !/^\d{4}\.\d{2}\.\d{2}$/.test(date)||!Array.isArray(p.blocks)||p.blocks.length>6000)fail();
    const link=x=>x?{href:safe(x,article(no))||fail()}:{};
    const blocks=p.blocks.map(b=>{
      if(b?.src){
        const src=safe(b.src,article(no),true)||fail();
        const q=new URL(src).searchParams;
        if(!q.get('id')||!q.get('no')||[...q.keys()].some(k=>!['id','no'].includes(k)))fail();
        return {src,...link(b.href)};
      }
      if(b?.original===true)return b.movie===true?{original:true,movie:true}:{original:true};
      if(!Array.isArray(b?.line)||!b.line.length)fail();
      return {line:b.line.map(s=>{
        if(typeof s?.text!=='string')fail();
        return {text:s.text,...link(s.href),...(s.bold===true?{bold:true}:{})};
      })};
    });
    if(!blocks.some(b=>b.src||b.movie||b.line?.some(s=>s.text.trim())))fail();
    ready.push([no,allowed.get(no),{no,title,author,date,checked,blocks}]);
  }
  return ready;
}
// Keep only content-addressed WebP files for attachments still in the queue.
// Incomplete posts are never placed in the reader index.
function partialImages(post,blocks,media){
  const keys=new Set(post.blocks.filter(b=>b.src).map(b=>digest(b.src)));
  const saved=new Map();
  for(const {key,file,w,h} of blocks){
    if(!keys.has(key)||!pic.test(file)||!Number.isSafeInteger(w)||w<=0||
       !Number.isSafeInteger(h)||h<=0||!fs.existsSync(path.join(media,file)))continue;
    saved.set(key,{key,file,w,h});
  }
  return [...saved.values()];
}
async function run(dir){
  if(!path.isAbsolute(dir)||path.basename(dir)!=='reader-data')throw Error('reader-data 전용 경로 필요');
  const media=path.join(dir,'media'),target=path.join(dir,'book.json');
  fs.mkdirSync(media,{recursive:true});
  const catalog=parse(fs.readFileSync(path.join(__dirname,'../catalog.js'),'utf8'));
  const allowed=records(catalog,require('./dc-exclude.json'));
  const {refresh,closed}=readerPolicy(catalog);
  const push=process.env.GITHUB_EVENT_NAME==='push';
  if(push&&!fs.existsSync(target))throw Error('기존 빠른 보기 자료 확인 필요');
  const book=fs.existsSync(target)?JSON.parse(fs.readFileSync(target,'utf8')):{posts:{}};
  migrateVideoLabels(book);
  const previous=book.posts;
  // Keep the last successful copy and its media until excluded or confirmed gone.
  const posts=Object.fromEntries(Object.entries(previous).filter(([no,p])=>
    allowed.has(no)&&p?.no===no&&validCheckDate(p.checked)));
  let good=0,blocked=0;
  const pending=path.join(dir,'pending.json');
  const bundle=fs.existsSync(pending)?JSON.parse(fs.readFileSync(pending,'utf8')):{version:1,posts:{}};
  const reviewed=reviewedPages(bundle,allowed,posts,stamp(),refresh);
  const pendingPosts=Object.fromEntries(reviewed.map(([no])=>[no,bundle.posts[no]]));
  const progress=path.join(dir,'partial.json');
  const previousPart=fs.existsSync(progress)?JSON.parse(fs.readFileSync(progress,'utf8')):{};
  const partial={};
  let pauseMedia=false,stopped=false;
  // Leave time for the workflow to publish completed posts before its deadline.
  const deadline=Date.now()+24*60*1000;
  const failed=[],deferred=[];
  // Even after a refusal, finish text, video references and cached images
  // without sending another request. Never publish half of a gallery.
  const paused=Object.assign(Error('이미지 요청 보류'),{stop:true,deferred:true});
  async function publish(ready){
    for(const [no,id,post] of ready){
      if(Date.now()>=deadline)pauseMedia=true;
      const input=pendingPosts[no];
      const kept=input?partialImages(input,previousPart[no]||[],media):[];
      const cache=kept.length?{blocks:[...(posts[no]?.blocks||[]),...kept]}:posts[no];
      try{
        await images(post,cache,media,pauseMedia?async()=>{throw paused}:get);
        if(post.blocks.some(b=>b.large)&&!post.blocks.some(b=>b.file||b.line))throw Error('원문에서만 열리는 그림');
        posts[no]={...post,checked:post.checked||stamp(),revised:revisionDay(posts[no],post)};
        delete pendingPosts[no];
        console.log(no,id,post.blocks.filter(b=>b.file).length+'장');
        good++;
        if(post.blocks.some(b=>b.file))blocked=0;
      }catch(err){
        if(input){
          const saved=partialImages(input,[...kept,...post.blocks],media);
          if(saved.length)partial[no]=saved;
        }
        if(err.deferred){deferred.push(no);continue}
        failed.push(no);console.warn(no,id,'그림',err.message);
        if(err.stop||[401,429].includes(err.status)||(err.status===403&&++blocked>=2))pauseMedia=true;
      }
    }
  }
  // Import before scheduled checks. A refusal on the gallery must not lose
  // previously reviewed pages or refresh the date of an older copy.
  if(reviewed.length){
    console.log('공개 원문 검토 자료',reviewed.length+'편');
    // Finish recent entries first. JSON enumerates numeric keys in ascending order.
    await publish(reviewed.sort(([a],[b])=>Number(b)-Number(a)));
  }
  const imported=new Set(reviewed.map(([no])=>no));
  // A push imports reviewed content immediately. Unstaged gaps belong to
  // scheduled/manual collection, not every unrelated catalogue or code edit.
  const onlyMissing=process.env.ONLY_MISSING==='true';
  const queue=push?[]:collectionQueue(allowed,posts,onlyMissing?new Set():refresh).filter(([no])=>!imported.has(no));
  const updates=queue.filter(([no])=>posts[no]).length;
  console.log('원문 갱신 대상',updates+'편 · 최초 저장 요청 대상',queue.length-updates+'편');
  if(pauseMedia||(reviewed.length&&onlyMissing)){
    deferred.push(...queue.map(([no])=>no));
  }else{
    const pages=await collectPages(queue,posts);
    failed.push(...pages.failed);deferred.push(...pages.deferred);
    stopped=pauseMedia=pages.stopped;
    await publish(pages.ready);
  }
  if(Object.keys(pendingPosts).length)fs.writeFileSync(pending,JSON.stringify({version:1,posts:pendingPosts})+'\n');
  else if(fs.existsSync(pending))fs.unlinkSync(pending);
  const used=new Set(Object.values(posts).flatMap(p=>p.blocks.map(b=>b.file).filter(Boolean)));
  if(Object.keys(partial).length){
    for(const saved of Object.values(partial))for(const b of saved)used.add(b.file);
    fs.writeFileSync(progress,JSON.stringify(partial)+'\n');
  }else if(fs.existsSync(progress))fs.unlinkSync(progress);
  for(const name of fs.readdirSync(media))if(pic.test(name)&&!used.has(name))fs.unlinkSync(path.join(media,name));
  fs.writeFileSync(target,JSON.stringify({version:1,revisionPolicy:book.revisionPolicy,posts})+'\n');
  const missing=[...allowed.keys()].filter(no=>!posts[no]);
  const saved=Object.keys(posts).map(no=>allowed.get(no));
  const active=saved.filter(id=>refresh.has(id)),finished=saved.filter(id=>closed.has(id)).length;
  const report=['빠른 보기 '+saved.length+'/'+allowed.size+'편 · 이미지 '+used.size+'장 · 이번 확인 '+good+'편 · 실패 '+failed.length+'편 · 보류 '+deferred.length+'편',
    '저장본 기준 고정 '+(saved.length-active.length-finished)+'편 · 갱신 '+active.length+'편 · 완결 '+finished+'편',
    active.length&&'정기 갱신 목록 '+active.join(', '),
    push&&missing.length&&'미수록 '+missing.length+'편은 정기·수동 실행에서 원문 확인',
    failed.length&&'실패 글번호 '+failed.join(', '),
    deferred.length&&'요청 보류 글번호 '+deferred.join(', '),
    missing.length&&'빠른 보기 미수록 '+missing.join(', ')].filter(Boolean).join('\n\n');
  console.log(report);
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,report+'\n');
  if(stopped||pauseMedia||(!push&&missing.length)||Object.keys(pendingPosts).length||(failed.length&&!good))process.exitCode=2;
}
if(require.main===module)run(process.argv[2]).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={extract,encode,images,safe,records,readerPolicy,collectionQueue,revisionDay,migrateVideoLabels,httpError,collectPages,reviewedPages,partialImages};

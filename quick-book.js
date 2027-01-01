'use strict';
// The same daily index supplies all articles. No pictures are requested until
// a guide opens, and the gallery iframe has no src while reading this copy.
const quickBook=(()=>{
  const root='https://raw.githubusercontent.com/stare3250-afk/rollthechess_Guide/reader-data/';
  let pending=null,until=0,loadedAt=0;
  function number(raw){
    try{
      const u=new URL(raw);
      if(!['gall.dcinside.com','m.dcinside.com'].includes(u.hostname))return '';
      const n=u.pathname.match(/^\/(?:board\/)?rollthechess\/(\d+)\/?$/)?.[1]||
        (u.searchParams.get('id')==='rollthechess'?u.searchParams.get('no'):'');
      return /^\d+$/.test(n)?n:'';
    }catch{return ''}
  }
  // Keep only the last 40 positions. The gallery post number survives title and menu changes.
  const positionsKey='rollthechess.quickPositions.1';
  let fallbackPositions={};
  function positions(){
    try{
      const rows=JSON.parse(localStorage.getItem(positionsKey)||'{}');
      if(rows&&typeof rows==='object'&&!Array.isArray(rows))return rows;
    }catch{}
    return fallbackPositions;
  }
  window.clearReadingPositions=()=>{
    fallbackPositions={};
    try{localStorage.removeItem(positionsKey)}catch{}
  };
  const known=new Map();
  function indexGuides(){
    known.clear();
    for(const g of byId.values()){
      const no=number(g.url);
      if(no)known.set(no,g);
    }
  }
  indexGuides();
  function load(){
    if(pending&&Date.now()<until)return pending;
    until=Date.now()+15*60000;
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
    pending=fetch(root+'book.json',{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache'})
      .then(async r=>{
        if(!r.ok)throw Error();
        const book=await r.json();
        if(book?.version!==1||!book.posts)throw Error();
        const no=number(byId.get('treasure')?.url);
        if(no&&valid(book.posts[no],no)&&window.syncLetterIndex?.(book.posts[no]))indexGuides();
        window.applyGuideRevisions?.(known,book.posts);
        loadedAt=Date.now();
        return book.posts;
      }).catch(()=>{until=Date.now()+60000;return {}}).finally(()=>clearTimeout(timer));
    return pending;
  }
  // A newly published archive can arrive after the tab loaded its index.
  // Refresh a stale miss at most once a minute, sharing the in-flight request.
  async function lookup(no,theater){
    const posts=await load();
    if(theater&&!posts[no]&&loadedAt&&Date.now()-loadedAt>=60000){
      loadedAt=0;
      until=0;
      return (await load())[no];
    }
    return posts[no];
  }
  const saver=Boolean(navigator.connection?.saveData);
  if(!saver){
    if(window.requestIdleCallback)window.requestIdleCallback(()=>load(),{timeout:1300});
    else setTimeout(load,450);
  }
  function valid(p,no){
    // The date identifies the last successful check. The published index controls removal.
    return p?.no===no&&typeof p.title==='string'&&typeof p.author==='string'&&
      typeof p.checked==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.checked)&&
      Number.isFinite(Date.parse(p.checked))&&new Date(p.checked).toISOString().slice(0,10)===p.checked&&
      Array.isArray(p.blocks)&&
      p.blocks.length>0&&p.blocks.length<=6000&&p.blocks.every(b=>
        b.original===true||(/^[a-f0-9]{32}\.webp$/.test(b.file)&&Number.isInteger(b.w)&&b.w>0&&Number.isInteger(b.h)&&b.h>0)||
        (Array.isArray(b.line)&&b.line.every(s=>typeof s.text==='string')));
  }
  function link(raw){
    try{
      const u=new URL(raw);
      if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return '';
      const g=known.get(number(u.href));
      return g?guideLink(g):ext(u.href);
    }catch{return ''}
  }
  function markup(post,g){
    let count=0,originalShown=false;
    const movie=post.blocks.some(b=>b.movie)||(g.parent==='treasure'&&g.part);
    const blocks=post.blocks.map(b=>{
      if(b.original){
        // Videos and DC stickers can share the same source page.
        if(originalShown)return '';
        originalShown=true;
        return '<button type="button" data-phone="dc" class="quick-external">'+
          (movie?'디시 원문에서 영상 보기':'원문에서 첨부 자료 보기')+' '+svg('next')+'</button>';
      }
      if(b.file){
        const n=++count;
        const dest=b.href&&link(b.href);
        const attrs=dest||ext(root+'media/'+b.file);
        return '<figure style="max-width:'+b.w+'px"><a '+attrs+' aria-label="'+n+'번째 '+(dest?'그림 링크 열기':'그림 크게 보기')+'">'+
          '<img width="'+b.w+'" height="'+b.h+'" data-file="'+b.file+'" alt="공략 이미지 '+n+'" decoding="async" referrerpolicy="no-referrer"></a>'+
          '<button type="button" data-phone="dc" class="quick-external" hidden>그림 '+n+'번을 원문에서 보기 '+svg('next')+'</button></figure>';
      }
      return '<p>'+b.line.map(s=>{
        const dest=s.href&&link(s.href);
        const v=s.bold?'<strong>'+esc(s.text)+'</strong>':esc(s.text);
        return dest?'<a '+dest+'>'+v+'</a>':v;
      }).join('')+'</p>';
    });
    // Paint the opening paragraphs before laying out the rest of a long guide.
    // Split only between blocks so links, numbering and the original button stay intact.
    const tail=blocks.length>40?blocks.splice(24):null;
    const meta=esc(post.author)+(post.date?' · '+esc(post.date):'');
    const html='<div class="quick-page"><div class="quick-heading"><span>트릭컬 갤러리</span><span>빠른 보기</span></div>'+
      '<h3>'+esc(post.title)+'</h3><div class="quick-meta">'+meta+'</div>'+
      '<div class="quick-copy">'+blocks.join('')+'</div>'+
      '<div class="quick-cite"'+(tail?' hidden':'')+'><strong>디시인사이드 · 트릭컬 갤러리 원문</strong><a '+ext(g.url)+'>'+esc(post.title)+' '+svg('out')+'</a>'+
      '<div>'+meta+'</div><small>'+esc(post.checked.replaceAll('-','.'))+' 원문 수집</small></div></div>';
    return {html,tail};
  }
  function mount(g,screen,fail,onReady){
    const no=number(g.url);
    if(!no)return null;
    const panel=document.createElement('article');
    panel.className='quick-article';
    panel.setAttribute('aria-label',g.title+' 빠른 보기');
    panel.tabIndex=0;
    panel.innerHTML='<div role="status" class="quick-loading">본문 불러오는 중…</div>';
    screen.append(panel);
    let disposed=false,observer,resize,raf,first=true,lastHeight=0;
    const theater=g.archiveGroup==='theater';
    let complete=false,restored=false,saveTimer,lastTop=0;
    function save(){
      clearTimeout(saveTimer);
      if(!recording||!restored||!panel.clientHeight||panel.hidden)return;
      const top=Math.round(panel.scrollTop);
      if(top===lastTop)return;
      lastTop=top;
      const rows=positions();
      delete rows[no];
      if(top>0){
        // An offset within a paragraph is more stable than raw pixels after a resize.
        const blocks=panel.querySelectorAll('.quick-copy > *');
        // Layout offsets ignore the phone's scale/rotation during its opening animation.
        let low=0,high=blocks.length;
        while(low<high){
          const mid=(low+high)>>1;
          if(blocks[mid].offsetTop+blocks[mid].offsetHeight<=top)low=mid+1;else high=mid;
        }
        const block=blocks[low];
        const offset=block&&top>=block.offsetTop?(top-block.offsetTop)/Math.max(block.offsetHeight,1):null;
        const order=1+Math.max(0,...Object.values(rows).map(r=>Number(r?.order)||0));
        rows[no]={top,order,index:low,offset};
      }
      fallbackPositions=Object.fromEntries(Object.entries(rows).sort((a,b)=>b[1]?.order-a[1]?.order).slice(0,40));
      try{localStorage.setItem(positionsKey,JSON.stringify(fallbackPositions))}catch{}
    }
    function resume(){
      if(!complete||restored||disposed||panel.hidden||!panel.clientHeight)return;
      restored=true;
      const row=recording&&positions()[no];
      if(!Number.isFinite(row?.top)||row.top<=0)return;
      const block=panel.querySelectorAll('.quick-copy > *')[row.index];
      const target=block&&Number.isFinite(row.offset)?block.offsetTop+block.offsetHeight*row.offset:row.top;
      panel.scrollTop=Math.max(0,Math.round(target));
      lastTop=Math.round(panel.scrollTop);
    }
    panel.addEventListener('scroll',()=>{
      clearTimeout(saveTimer);
      if(restored&&recording)saveTimer=setTimeout(save,250);
    },{passive:true});
    window.addEventListener('pagehide',save);
    // A large gallery needs the index even on a cold mobile connection.
    // load() already has a 9 s deadline. The original stays one tap away.
    const timer=theater?null:setTimeout(()=>{if(!disposed)fail()},1600);
    const dispose=()=>{
      save();
      window.removeEventListener?.('pagehide',save);
      disposed=true;clearTimeout(timer);
      observer?.disconnect();resize?.disconnect();
      if(raf)cancelAnimationFrame(raf);
      panel.remove();
    };
    function request(img){
      if(!img.dataset.file)return;
      const file=img.dataset.file;
      delete img.dataset.file;
      img.fetchPriority=first?'high':'auto';
      first=false;
      const url=root+'media/'+file;
      let retried=false;
      img.onerror=()=>{
        if(disposed)return;
        // A newly published image can temporarily lag behind the index.
        if(!retried){
          retried=true;
          img.src=url+'?retry=1';
          return;
        }
        img.onerror=null;
        img.parentElement.hidden=true;
        img.parentElement.nextElementSibling.hidden=false;
      };
      img.src=url;
    }
    // The height arrives after layout, including on the first paint. Changing
    // just the width of the phone does not change the preload distance.
    function observe(height){
      if(disposed||!height||(observer&&Math.abs(height-lastHeight)<32))return;
      lastHeight=height;
      observer?.disconnect();
      const ahead=Math.round(height*(saver ? .5 : 2));
      observer=new IntersectionObserver((entries,self)=>{
        if(disposed||self!==observer)return;
        for(const e of entries)if(e.isIntersecting){
          self.unobserve(e.target);request(e.target);
        }
      },{root:panel,rootMargin:'240px 0px '+ahead+'px 0px'});
      for(const img of panel.querySelectorAll('img[data-file]'))observer.observe(img);
    }
    function watchPictures(){
      const pictures=Array.from(panel.querySelectorAll('img[data-file]'));
      if(first&&pictures.length)request(pictures.shift());
      if(!pictures.length)return;
      if(!window.IntersectionObserver){
        for(const img of pictures){img.loading='lazy';request(img)}
      }else if(observer){
        for(const img of pictures)observer.observe(img);
      }else if(!window.ResizeObserver){
        observe(panel.clientHeight||window.innerHeight);
      }else if(!resize){
        resize=new ResizeObserver(([entry])=>observe(entry.contentRect.height));
        resize.observe(panel);
      }
    }
    function draw(post){
      if(disposed)return;
      clearTimeout(timer);
      if(!valid(post,no))return fail();
      const {html,tail}=markup(post,g);
      panel.innerHTML=html;
      onReady?.();
      watchPictures();
      if(!tail){complete=true;resume();return;}
      const copy=panel.querySelector('.quick-copy');
      // Keep long posts responsive, but make the whole text searchable within
      // a few frames even for exceptionally large collections.
      const batch=Math.max(24,Math.ceil(tail.length/8));
      let offset=0;
      function append(){
        if(disposed)return;
        copy.insertAdjacentHTML('beforeend',tail.slice(offset,offset+batch).join(''));
        offset+=batch;
        watchPictures();
        if(offset<tail.length)raf=requestAnimationFrame(append);
        else{
          panel.querySelector('.quick-cite').hidden=false;
          complete=true;
          resume();
        }
      }
      raf=requestAnimationFrame(()=>{raf=requestAnimationFrame(append)});
    }
    lookup(no,theater).then(draw).catch(()=>{if(!disposed)fail()});
    return {panel,dispose,save,resume};
  }
  return {mount,load};
})();

'use strict';
// The same daily index supplies all articles. No pictures are requested until
// a guide opens, and the gallery iframe has no src while reading this copy.
const quickBook=(()=>{
  const root='https://raw.githubusercontent.com/stare3250-afk/rollthechess_Guide/reader-data/';
  let pending=null,until=0;
  function number(raw){
    try{
      const u=new URL(raw);
      if(!['gall.dcinside.com','m.dcinside.com'].includes(u.hostname))return '';
      const n=u.pathname.match(/^\/(?:board\/)?rollthechess\/(\d+)\/?$/)?.[1]||
        (u.searchParams.get('id')==='rollthechess'?u.searchParams.get('no'):'');
      return /^\d+$/.test(n)?n:'';
    }catch{return ''}
  }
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
        return book.posts;
      }).catch(()=>{until=Date.now()+60000;return {}}).finally(()=>clearTimeout(timer));
    return pending;
  }
  const saver=Boolean(navigator.connection?.saveData);
  if(!saver){
    if(window.requestIdleCallback)window.requestIdleCallback(()=>load(),{timeout:1300});
    else setTimeout(load,450);
  }
  function valid(p,no){
    return p?.no===no&&typeof p.title==='string'&&typeof p.author==='string'&&
      Date.parse(p.checked)>Date.now()-7*86400000&&Array.isArray(p.blocks)&&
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
    }).join('');
    const meta=esc(post.author)+(post.date?' · '+esc(post.date):'');
    return '<div class="quick-page"><div class="quick-heading"><span>트릭컬 갤러리</span><span>빠른 보기</span></div>'+
      '<h3>'+esc(post.title)+'</h3><div class="quick-meta">'+meta+'</div>'+
      '<div class="quick-copy">'+blocks+'</div>'+
      '<div class="quick-cite"><strong>디시인사이드 · 트릭컬 갤러리 원문</strong><a '+ext(g.url)+'>'+esc(post.title)+' '+svg('out')+'</a>'+
      '<div>'+meta+'</div><small>'+esc(post.checked.replaceAll('-','.'))+' 원문 수집</small></div></div>';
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
    let disposed=false,observer,resize,raf;
    const timer=setTimeout(()=>{if(!disposed)fail()},1600);
    const dispose=()=>{
      disposed=true;clearTimeout(timer);
      observer?.disconnect();resize?.disconnect();
      if(raf)cancelAnimationFrame(raf);
      panel.remove();
    };
    function draw(post){
      if(disposed)return;
      clearTimeout(timer);
      if(!valid(post,no))return fail();
      panel.innerHTML=markup(post,g);
      onReady?.();
      const pictures=Array.from(panel.querySelectorAll('img[data-file]'));
      function request(img,first=false){
        if(!img.dataset.file)return;
        const file=img.dataset.file;
        delete img.dataset.file;
        img.fetchPriority=first?'high':'auto';
        img.onerror=()=>{
          if(disposed)return;
          img.parentElement.hidden=true;
          img.parentElement.nextElementSibling.hidden=false;
        };
        img.src=root+'media/'+file;
      }
      if(!pictures.length)return;
      request(pictures[0],true);
      if(!window.IntersectionObserver){
        for(const img of pictures.slice(1)){img.loading='lazy';request(img)}
        return;
      }
      function observe(){
        if(disposed)return;
        observer?.disconnect();
        const ahead=Math.round((panel.clientHeight||window.innerHeight)*(saver ? .5 : 2));
        observer=new IntersectionObserver(entries=>{
          for(const e of entries)if(e.isIntersecting&&!disposed){
            observer.unobserve(e.target);request(e.target);
          }
        },{root:panel,rootMargin:'240px 0px '+ahead+'px 0px'});
        for(const img of pictures)if(img.dataset.file)observer.observe(img);
      }
      observe();
      if(window.ResizeObserver){
        resize=new ResizeObserver(()=>{
          if(raf)cancelAnimationFrame(raf);
          raf=requestAnimationFrame(observe);
        });
        resize.observe(panel);
      }
    }
    load().then(posts=>draw(posts[no])).catch(()=>{if(!disposed)fail()});
    return {panel,dispose};
  }
  return {mount,load};
})();

'use strict';
// Category illustrations, timed transitions and the party builder cut-in.
window.guideScenes=(()=>{
 const clipLength=46/30;
 const clamp=(v)=>Math.max(0,Math.min(1,v));
 const span=(t,a,b)=>clamp((t-a)/(b-a));
 const out=v=>1-(1-v)**3;
 const smooth=v=>v*v*(3-2*v);
 const slope=(t,a,b)=>out(span(t,a,b));
 const spring=x=>1+2.38*Math.pow(x-1,3)+1.38*Math.pow(x-1,2);
 const sparks=`<path d="M0-24C2-7 5-3 20 0 5 3 2 7 0 24-2 7-5 3-20 0-5-3-2-7 0-24Z" fill="currentColor"/>`;
 // Rounded ink strokes are drawn at the size of the physical paper.
 const lettering=()=>`<g fill="none" stroke="#176b57" stroke-width="7.6" stroke-linecap="round" stroke-linejoin="round" transform="translate(143 479) rotate(-1 157 34) scale(1.12)">
   <path d="M11 5L10 24L53 23 M2 38L62 37M19 39L18 61M45 38L46 61 M77 9L76 48L105 46L105 8 M78 27L104 26M122 3L122 60"/>
   <path d="M151 6L192 5L189 23M171 20L170 31M145 33L204 31M193 51a19 10.5 0 1 1-38 0a19 10.5 0 1 1 38 0M217 7L246 6L245 19L217 20L217 33L248 32M262 2L261 38M263 12L274 11 M263 27L274 26M222 46L261 45L261 62"/>
 </g>`;
 function decoration(){
  return `<svg class="study-print" viewBox="0 -36 600 606" style="top:-36px;height:606px;border-radius:0" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M144 534Q305 549 452 530" stroke="#83d6ac" stroke-width="17" opacity=".47" pathLength="1" stroke-dasharray="1 1" data-write/>
    <path d="M161 552Q277 558 438 545" stroke="#83d6ac" stroke-width="3.5" pathLength="1" stroke-dasharray="1 1" data-write/>
    <g data-ink>${lettering()}</g>
     <g transform="translate(515 507) rotate(9)"><g data-crown>
       <path d="M-32 17L-37-21L-14-7L0-31L14-7L37-21L32 17Z" fill="#ffd463" stroke="#aa542c" stroke-width="4.6"/>
       <path d="M-28 27H28" stroke="#aa542c" stroke-width="5"/>
       <path d="M-22 9H22" stroke="#fff0ac" stroke-width="5"/>
       <circle r="5" cy="-1" fill="#ec7456"/>
       <g stroke="#ee9054" stroke-width="4"><path d="M-47-26L-54-31 M48-26L55-32 M0-43V-52"/></g>
     </g></g>
     <g transform="translate(86 503)" fill="#ffbf56" stroke="#b96232" stroke-width="3"><path d="M1-29Q5-5 27 0Q5 3 1 29Q-3 4-25 0Q-4-4 1-29Z"/><path d="M-28 17V37M-37 27H-19" stroke-width="4"/></g>
     <g data-gleam fill="#fff8b2"><path d="M121 236Q124 191 151 188Q124 184 121 142Q118 183 92 188Q118 191 121 236"/><path d="M145 158V139M136 149H154" stroke="#fffcde" stroke-width="5"/>
     <path d="M488 139Q492 101 513 98Q492 94 488 60Q484 94 463 98Q485 100 488 139"/></g>
   </svg>`
 }
 function notebook(origin){
   const cover=origin.closest('.film-banner')?.querySelector('.film-art')||origin.querySelector('.cover-photo')||origin;
   const r=cover.getBoundingClientRect();
   const w=innerWidth,h=innerHeight;
   const s=Math.min(w*(.888)/600,h*.765/570,1.17);
   const layer=document.createElement('div');
   layer.className='study-curtain photo';
   layer.setAttribute('aria-hidden','true');
   layer.innerHTML=`<div class="study-veil"><div class="study-field"></div></div>
     <div class="study-stage"><div class="study-sheet"></div><div class="study-frame"></div>
      <div class="study-viewport"><img alt="" src="${guideArt(audiences.get('newbie'))}"></div>
      ${decoration()}<div class="study-tape"></div>
     </div><div class="study-stars"></div><div class="study-skip">눌러서 건너뛰기</div>`;
   const get=q=>layer.querySelector(q);
   const stage=get('.study-stage'),veil=get('.study-veil'),field=get('.study-stars');
   const ink=get('[data-ink]'),writes=layer.querySelectorAll('[data-write]');
   const tape=get('.study-tape'),stamp=get('[data-crown]'),burst=get('[data-gleam]');
   const start={x:r.left+r.width/2-w/2,y:r.top+r.height/2-h/2,scale:Math.min(.88,Math.max(.34,r.width/600/s))};
   const dest={x:0,y:-h*.22,scale:.26};
   // Peripheral sparkles open up just after the eye change.
   const coords=[[-.37,-.39,.67],[-.23,-.32,.46],[.27,-.37,.85],[.38,.33,.64],[-.26,.36,.8],[.11,.39,.36],[-.39,.305,.5],[.395,-.32,.4],[-.06,-.42,.3],[.285,.29,.33],[-.395,-.31,.34],[.34,-.43,.29]];
   const bits=coords.map(([x,y,size],j)=>{
     field.insertAdjacentHTML('beforeend',`<svg viewBox="-25 -25 50 50" style="color:${['#ffdd80','#fff5bb','#ffc5a3'][j%3]}">${sparks}</svg>`);
     return {node:field.lastChild,x:x*Math.min(w,1340),y:y*Math.min(h,1280),size:size*Math.min(1.35,w/440),delay:.32+(j*7%11)*.042}
   });
   const scene={layer,dest};
   scene.draw=time=>{
     const t=Math.min(clipLength,Math.max(0,time));
     const enter=span(t,0,.34),exit=span(t,1.205,clipLength);
     const a=out(enter),b=smooth(exit),bounce=spring(enter),fade=smooth(span(t,0,.15));
     const angle=-3.3*(bounce+Math.sin(t*3.5)*.085)*(1-b)+9*(1-a);
     const focus=1+.052*Math.sin(Math.PI*span(t,.5,1.18));
     let x=start.x*(1-a)+dest.x*b;
     let y=start.y*(1-a)+dest.y*b+Math.sin(b*Math.PI)*15-6*Math.sin(Math.PI*span(t,.34,1.2));
     const scale=s*((start.scale+(1-start.scale)*bounce)*focus*(1-b)+dest.scale*b);
     stage.style.transform=`translate3d(${x}px,${y}px,0) rotate(${angle}deg) scale(${scale})`;
     stage.style.opacity=slope(t,0,.115)*(1-smooth(span(t,1.35,1.52)));
     veil.style.opacity=fade*(1-smooth(span(t,1.23,1.5)));
     get('.study-skip').style.opacity=smooth(span(t,.25,.48))*(1-smooth(span(t,1,1.27)));
     ink.setAttribute('transform','translate(0 '+(1-slope(t,.1,.4))*14+')');
     ink.style.opacity=slope(t,.09,.41);
     writes.forEach((p,i)=>p.style.strokeDashoffset=(1-smooth(span(t,.61+i*.08,1+i*.09))).toFixed(3));
       tape.style.transform=`rotate(-4deg) scaleX(${slope(t,.11,.34)})`;
       stamp.setAttribute('transform','scale('+Math.max(.001,spring(span(t,.49,.78)))+')');
       burst.style.opacity=Math.sin(Math.PI*span(t,.48,1.19));
     for(const {node,x,y,delay,size} of bits){
       const life=span(t,delay,delay+.655),v=out(life),pulse=Math.sin(life*Math.PI);
       node.style.opacity=Math.min(1,pulse*1.8);
       node.style.transform=`translate3d(${x*(.65+.42*v)}px,${y*(.76+.28*v)}px,0) rotate(${life*49-21}deg) scale(${size*pulse})`;
     }
   };
   scene.draw(0);document.body.append(layer);
   return scene
 }

function motionStage(id){
 const film=id==='common',lab=!film;
 const group=audiences.get(id);
 const layer=document.createElement('div');
 layer.className='study-curtain fx '+(film?'archive theater':'lab prism');
 layer.setAttribute('aria-hidden','true');
 const image=`<img src="${guideArt(group)}" alt="">`;
 const get=q=>layer.querySelector(q);
 const symbol=lab?'<path d="M11 4h11m-9 0v10L5 27q-1 3 2 3h19q4 0 2-3L20 14V4M10 20q3-3 7 0t7 0"/><circle cx="26" cy="12" r="2"/>':'<path d="M3 25V6H13L16 10H28V15M3 25L8 14H30L25 26H3Z"/>';
 const emblem=`<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.3">${symbol}</svg>`;
 layer.innerHTML=`<div class="fx-bg"><i></i></div>
   <div class="fx-halo"></div><div class="fx-halo inner"></div>
   <div class="fx-stage">
    <div class="fx-tag"><i></i>ADVANCED<b></b></div>
    <div class="fx-box"><div class="study-viewport">${image}</div><div class="fx-glass"></div></div>
    <div class="fx-deck"><div class="fx-divider">${emblem}</div><div class="fx-letter">${esc(group.name)}</div></div>
   </div>
   <div class="fx-motes"></div><div class="study-skip">눌러서 건너뛰기</div>`;
 const backdrop=get('.fx-bg'),stage=get('.fx-stage'),box=get('.fx-box'),light=get('.fx-glass'),viewport=get('.study-viewport'),label=get('.fx-deck'),code=get('.fx-tag'),skip=get('.study-skip');
 const halo=get('.fx-halo'),inner=get('.fx-halo.inner'),motes=get('.fx-motes');
 const parts=[];
 const shape=lab?'<path d="M0-14L12-7V7L0 14L-12 7V-7Z" stroke="currentColor" stroke-width="1.5" fill="none"/>':'<path d="M0-19Q2-3 14 0Q2 3 0 19Q-2 3-14 0Q-2-3 0-19Z" fill="currentColor"/>';
 const aspect=Math.min(innerWidth,innerHeight*1.45,1080);
 for(let i=0;i<16;i++){
    const sign=i%2?1:-1;
    motes.insertAdjacentHTML('beforeend',`<svg viewBox="-20 -20 40 40">${film?'<circle r="4.8" fill="#ffc97d"/>':i%3===0?'<path fill="currentColor" d="M-18-2H18L13 2H-20Z"/>':shape}</svg>`);
    parts.push({el:motes.lastChild,x:(.18+(i*3%13)*.025)*aspect*sign,y:(i%4<2?-1:1)*(.22+.019*(i*5%12))*aspect,d:.25+(i*7%11)*.05,s:.5+.12*(i*7%5)});
 }
 const scene={layer};
 scene.draw=t=>{
    const a=slope(t,0,film?.48:.36),f=smooth(span(t,1.18,1.52)),peak=Math.sin(Math.PI*span(t,.42,1.18));
    const title=slope(t,film?.24:.16,film?.65:.50);
    backdrop.style.opacity=smooth(span(t,0,.15))*(1-smooth(span(t,1.27,1.53)));
    stage.style.opacity=smooth(span(t,0,.12))*(1-smooth(span(t,1.32,1.49)));
    label.style.opacity=title*(1-f);label.style.transform=`translate3d(${film?0:-27*(1-title)+32*f}px,${(1-title)*15+f*13}px,0)`;
    skip.style.opacity=smooth(span(t,.3,.48))*(1-smooth(span(t,.96,1.23)));
    if(film){
       const dy=49.9*(1-a+a*f);
       box.style.clipPath=`inset(${dy}% 0)`;
       viewport.style.transform=`translateX(${-2+4*span(t,0,1.46)}%) scale(${1.16-.092*span(t,0,1.46)})`;
       light.style.opacity=.3+.51*peak;
       label.querySelector('.fx-divider').style.transform=`scaleX(${.5+.5*title})`;
    }else{
       halo.style.opacity=inner.style.opacity=a*(1-f);
       halo.style.transform=`rotate(${t*54}deg) scale(${(.55+.45*a+.07*peak)*(1-.25*f)})`;
       inner.style.transform=`rotate(${-t*52}deg) scale(${(1.5-.5*a+.11*peak)*(1-.15*f)})`;
       const u=145*(1-a),v=145*f;
       stage.style.clipPath=`polygon(${v-2}% -38%,${132-u}% -38%,${102-u}% 143%,${v-32}% 143%)`;
       if(a>.997&&f<.001)stage.style.clipPath='none';
       stage.style.transform=`translate3d(${(a-1)*18+f*18}%,0,0) rotate(${-3+(a-1)*6+f*2}deg)`;
       viewport.style.transform=`scale(${1.12-.12*a+.043*peak})`;
       light.style.transform=`translate3d(${-110+220*smooth(span(t,.1,.72))}%,0,0)`;
       code.style.opacity=a*(1-f);
    }
    for(const {el,x,y,d,s} of parts){
       const z=span(t,d,d+.72),alpha=Math.sin(Math.PI*z),r=film?1:.68+.42*out(z);
       el.style.opacity=alpha*(film?.9:1)*(1-f);
       el.style.transform=`translate3d(${x*r}px,${y*r-z*(film?60:10)}px,0) rotate(${film?0:-13+z*42}deg) scale(${s*alpha})`;
    }
 };
 scene.draw(0);document.body.append(layer);return scene;
}


 // Cache only the two small video files. Each play gets a fresh player and URL.
 const clips=new Map(),players=new Map();
 let active=null;
 function release(v){
   if(!v)return;
   v.disposed=true;
   v.onplaying=v.onended=v.onerror=null;
   v.pause();
   if(v.src){
     const url=v.src;
     v.removeAttribute('src');
     v.load();
     URL.revokeObjectURL(url);
   }
 }
 function player(id){
   if(players.has(id))return players.get(id);
   if(!clips.has(id)){
     clips.set(id,fetch('./art/scenes/'+id+'.mp4').then(response=>{
       if(!response.ok)throw Error('Guide clip unavailable');
       return response.blob();
     }).catch(()=>{clips.delete(id);return null;}));
   }
   const v=document.createElement('video');
   v.muted=v.defaultMuted=v.playsInline=v.disablePictureInPicture=true;
   v.preload='auto';v.tabIndex=-1;
   v.poster=guideArt(audiences.get(id));
   v.ready=clips.get(id).then(blob=>{
     if(!blob||v.disposed)return false;
     v.src=URL.createObjectURL(blob);
     return true;
   }).catch(()=>false);
   players.set(id,v);
   return v;
 }
 function reset(){
   for(const v of players.values())release(v);
   players.clear();
 }
 function prepare(){
   if(document.hidden||!bossMotion()||navigator.connection?.saveData||!content.querySelector('.guide-covers')){
     reset();return;
   }
   if(content.querySelector('.guide-covers.expanded')){
     player('newbie');player('advanced');
   }
 }
 const selector='a.cover-choice[data-cover]:not([aria-current]),button.scene-replay';
 function identify(el){
   const id=el?.dataset.cover||el?.closest('.film-banner')?.dataset.film;
   return ['newbie','advanced','common'].includes(id)?id:null;
 }
 function warm(e){
   if(!bossMotion()||active||navigator.connection?.saveData)return;
   const el=e.target.closest(selector),id=identify(el);
   if(id&&id!=='common'&&content.contains(el))player(id);
 }
 for(const name of ['pointerover','pointerdown','focusin'])content.addEventListener(name,warm,{passive:true});

 function land(run){
   if(run.changed||location.hash!==run.hash)return;
   run.changed=true;
   if(!run.replay){
     query.value='';
     if(mobile?.matches)setMobileSearch(false);
     render(false,true);
   }
   const target=content.querySelector('.film-art');
   if(target&&run.dest){
     const rect=target.getBoundingClientRect();
     run.dest.x=rect.left+rect.width/2-innerWidth/2;
     run.dest.y=rect.top+rect.height/2-innerHeight/2;
     run.dest.scale=Math.max(.13,Math.min(.34,rect.width/600));
   }
 }
 function finish(run,cancel=false){
   if(!run||run!==active)return;
   active=null;cancelAnimationFrame(run.raf);clearTimeout(run.timer);
   run.layer.remove();
   release(run.video);
   if(cancel)return;
   land(run);
   if(run.replay&&run.origin.isConnected)run.origin.focus({preventScroll:true});
 }
 function play(id,origin,replay){
   const run=id==='newbie'?notebook(origin):motionStage(id);
   active=run;
   run.origin=origin;run.replay=replay;run.hash=location.hash;
   run.layer.addEventListener('click',e=>{e.stopPropagation();e.preventDefault();finish(run);});

   // Let the first 120 ms of the transition respond to the tap while the
   // decoder starts. Continue from the media clock once frames arrive.
   const rate=id==='advanced'?1.5:1;
   const duration=clipLength/rate;
   const start=performance.now();
   let previous=0;
   const step=now=>{
     if(active!==run)return;
     if(location.hash!==run.hash){finish(run,true);return;}
     const elapsed=Math.max(0,(now-start)/1000);
     let time=elapsed;
     if(run.video){
       time=run.playing?Math.max(run.video.currentTime,(now-run.playing)/1000-.24):Math.min(elapsed,.12);
     }
     time=Math.max(previous,time);
     const t=Math.min(clipLength,rate*time);
     if(t>=.34)land(run);
     if(time>=duration){finish(run);return;}
     if(time!==previous)run.draw(t);
     previous=time;
     run.raf=requestAnimationFrame(step);
   };
   const limit=()=>{run.timer=setTimeout(()=>finish(run),duration*1000+600);};
   if(id==='common')limit();
   else{
     const v=run.video=player(id);
     players.delete(id);
     const poster=run.layer.querySelector('.study-viewport img');
     function fallback(){
       if(run!==active||run.video!==v)return;
       clearTimeout(run.timer);limit();
       run.video=null;
       v.replaceWith(poster);release(v);
     }
     run.timer=setTimeout(fallback,1000);
     v.onplaying=()=>{
       if(active!==run||run.playing||run.video!==v)return;
       run.playing=performance.now();
       clearTimeout(run.timer);limit();
     };
     v.onerror=fallback;v.onended=()=>finish(run);
     v.ready.then(ready=>{
       if(active!==run||run.video!==v)return;
       if(!ready||v.error){fallback();return;}
       poster.replaceWith(v);
       return v.play();
     }).catch(fallback);
   }
   run.raf=requestAnimationFrame(step);

 }
 // The builder is a separate document. Do not add a hash or an extra history
 // entry. Keep the cut-in up until the outgoing page actually disappears.
 let rush=null;
 function clearRush(){
   if(!rush)return;
   const {layer,timer}=rush;
   rush=null;
   clearTimeout(timer);
   layer.close();
   layer.remove();
 }
 function launchParty(e,link){
   if(!unmodified(e)||e.button>0||link.target||link.hasAttribute('download')||
      !motionEnabled||reducedMotion?.matches||document.hidden||bossFX||active)return false;
   if(rush){e.preventDefault();return true;}
   const layer=document.createElement('dialog');
   if(!layer.showModal)return false;
   layer.className='study-curtain party-rush';
   layer.setAttribute('aria-label','첫 침략 6인팟 출격');
   layer.innerHTML=`<button type="button" aria-label="연출 건너뛰고 파티 짜기">
     <span class="rush-stage" aria-hidden="true">
       <span class="rush-panel"><img src="./art/invasion-party.webp" width="1536" height="768" alt=""></span>
       <span class="rush-wind"></span>
       <span class="rush-stars">${'<i></i>'.repeat(6)}</span>
       <span class="rush-type"><b>6인팟</b> 출격!</span>
       <span class="rush-shine"><i></i><i></i><i></i></span>
     </span>
   </button>`;
   const img=layer.querySelector('img');
   if(img.complete&&!img.naturalWidth)return false;
   layer.style.setProperty('--launch-y',Math.round(link.getBoundingClientRect().top+link.offsetHeight/2-innerHeight/2)+'px');
   document.body.append(layer);
   try{layer.showModal();}
   catch{layer.remove();return false;}
   if(getComputedStyle(layer).animationName!=='party-curtain'){
     layer.close();layer.remove();return false;
   }
   e.preventDefault();
   clearTouch();stopTurn();coverPress=null;
   const run=rush={layer,from:location.href,to:link.href};
   function go(){
     if(rush!==run||run.leaving)return;
     if(location.href!==run.from){clearRush();return;}
     run.leaving=true;
     clearTimeout(run.timer);
     run.timer=setTimeout(clearRush,2200);
     location.assign(run.to);
   }
   run.go=go;
   layer.addEventListener('click',event=>{event.stopPropagation();go();});
   layer.addEventListener('keydown',event=>{
     if(event.key==='Escape'){event.stopPropagation();event.preventDefault();go();}
   });
   layer.addEventListener('cancel',event=>{event.preventDefault();go();});
   layer.addEventListener('animationend',event=>{if(event.target===layer)go();});
   img.addEventListener('error',go);
   // A browser can suspend CSS animation events or block the illustration.
   run.timer=setTimeout(go,1050);
   if(!navigator.connection?.saveData&&!document.querySelector('link[data-party-prefetch]')){
     const hint=document.createElement('link');
     hint.rel='prefetch';hint.href=run.to;hint.dataset.partyPrefetch='';
     document.head.append(hint);
   }
   return true;
 }
 window.addEventListener('pagehide',clearRush);
 window.addEventListener('popstate',clearRush);
 reducedMotion?.addEventListener?.('change',()=>{if(reducedMotion.matches)rush?.go();});
 function click(e){
   const party=e.target.closest('a[data-guide="invasion-party"]');
   if(party)return launchParty(e,party);
   const el=e.target.closest(selector),id=identify(el);
   if(!id||!content.contains(el)||!unmodified(e)||e.button>0||bossFX)return false;
   const replay=el.matches('button');
   if(!replay&&(!bossMotion()||el.hash!=='#all/'+id||el.target==='_blank'))return false;
   if(document.hidden)return false;
   e.preventDefault();
   if(active)return true;
   clearTouch();stopTurn();coverPress=null;
   if(!replay)location.hash=el.hash;
   try{play(id,el,replay);}
   catch(error){
     console.warn('Guide entrance unavailable',error);
     if(active)finish(active,true);
     if(!replay)render(false,true);
   }
   return true;
 }
 function onHash(){
   clearRush();
   if(!active)return false;
   if(location.hash===active.hash)return true;
   finish(active,true);return false;
 }
 function stop(){rush?.go();finish(active);reset();}
 document.addEventListener('keydown',e=>{
   if(active&&['Escape','Enter',' ','Tab'].includes(e.key)){
     if(e.key!=='Tab')e.preventDefault();
     finish(active);
   }
 },true);
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden){clearRush();stop();}else prepare();
 });
 window.addEventListener('pagehide',stop);
 prepare();
 return {click,onHash,stop,prepare};
})();


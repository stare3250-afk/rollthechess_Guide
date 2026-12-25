// A decorative companion in the home page's second column, below the rankings.
(() => {
  'use strict';
  const content=document.getElementById('content');
  const phone=document.getElementById('phone');
  const desktop=matchMedia('(min-width:1001px) and (any-pointer:fine)');
  const stage=document.createElement('div');
  stage.className='butter-stage';
  stage.setAttribute('aria-hidden','true');
  const friends=document.createElement('div');
  friends.className='crayon-friends';
  friends.innerHTML='<span></span><span></span><span></span>';
  const canvas=document.createElement('canvas');
  canvas.id='butter';
  canvas.hidden=true;
  stage.append(friends,canvas);
  const ctx=canvas.getContext('2d');
  if(!ctx)return;

  // Normal battle sprites, eight columns per sheet. All pivots use the same floor.
  const clips={
    idle: {w:144,h:160,x:74.28,y:141.03,frames:120,ms:4367},
    walk: {w:128,h:160,x:59.52,y:143.68,frames:24, ms:800},
    shoot:{w:176,h:160,x:92.93,y:138.39,frames:36, ms:1500},
    low:  {w:192,h:288,x:95.30,y:266.41,frames:48, ms:2333}
  };
  const footerText=document.createRange();
  footerText.selectNodeContents(document.querySelector('.leaves footer'));
  // Foot clearance measured in the jump sheet. Shorten the arc in the notebook
  // without cropping the ears, moving the ground or stretching individual frames.
  const lift=[0,0,0,6,46,66,81,93,102,102,102,103,103,102,99,100,97,97,96,97,
    98,94,91,102,106,110,112,111,108,102,85,55,29,1,1,12,29,47,54,61,57,34,19,0,0,0,0,0];
  const strideLift=[22,12,1,1,1,1,11,17,19,21,23,23,22,11,1,1,1,1,7,20,22,22,22,22];
  // Horizontal clearance in CSS pixels at full size, including the weapon.
  const inset={walk:74,shoot:84,low:108};
  let width=0,height=0,inView=false,left=0,span=0;
  let active=false,raf=0,start=0,current='idle',next='',duration=0,last=-1;
  // Fractions of the usable floor survive resizing and pauses between actions.
  let position=.5,from=.5,to=.5,facingRight=false,walks=0;

  function load(key){
    const clip=clips[key];
    if(clip.image||clip.failed)return;
    const img=clip.image=new Image();
    img.decoding='async';
    img.fetchPriority='low';
    img.onload=()=>{
      clip.ready=true;
      if(active&&key==='idle')begin();
    };
    img.onerror=()=>{clip.failed=true;};
    img.src='./art/butter/'+key+'.webp';
  }
  function roomAtRest(){
    const x=left+span*position;
    const room=Math.min(x,width-x);
    if(room<inset.low||position<.15||position>.85)facingRight=x<width/2;
    return room;
  }
  function rest(){
    current='idle';
    // Face into the page near either edge. The jump and shot reach farther
    // sideways than the walking frames, so only play them where they fit.
    const room=roomAtRest();
    const tricks=['shoot','low'].filter(k=>!clips[k].failed&&room>=inset[k]);
    const walk=!clips.walk.failed&&(!walks||!tricks.length||(walks<2&&Math.random()<.5));
    next=walk?'walk':tricks[Math.floor(Math.random()*tricks.length)];
    if(next)load(next);
    duration=walk&&(!walks||Math.random()<.6)?1300+Math.random()*1200:clips.idle.ms;
  }
  function startWalk(){
    from=position;
    // Sample both sides, excluding the nearest 30% in either direction.
    const before=Math.max(0,from-.3),after=Math.max(0,1-from-.3);
    const pick=Math.random()*(before+after);
    to=pick<before?pick:from+.3+(pick-before);
    facingRight=to>from;
    // Each half-cycle is one planted step, about 40 CSS pixels.
    const strides=Math.max(1,Math.round(Math.abs(to-from)*span/40));
    duration=strides*clips.walk.ms/2;
    walks++;
  }
  function begin(){
    rest();
    last=-1;
    start=performance.now();
    raf=requestAnimationFrame(tick);
  }

  function draw(key,step){
    const clip=clips[key];
    const frame=key==='walk'?(step+3)%clip.frames:step;
    const floor=height-12;
    // Idle is 125px tall. Reserve the tallest pose (152px) plus 24px of lift
    // on compact pages. Use one scale for every action, even mid-jump.
    const scale=Math.min(155/125,floor/176);
    const x=left+position*span;
    const air=key==='low'?lift[frame]:key==='walk'?strideLift[frame]:0;
    const drop=key==='low'?air*Math.max(0,1-(floor/scale-152)/106):0;
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.translate(x,floor);
    ctx.scale(scale,scale);
    ctx.fillStyle='rgba(115,74,45,'+(.20-air*.001)+')';
    ctx.beginPath();
    ctx.ellipse(0,0,32-air*.1,4-air*.012,0,0,2*Math.PI);
    ctx.fill();
    if(facingRight)ctx.scale(-1,1);
    const {image,w,h}=clip;
    ctx.drawImage(image,(frame%8)*w,Math.floor(frame/8)*h,w,h,-clip.x,drop-clip.y,w,h);
    ctx.restore();
    canvas.hidden=false;
  }
  function tick(now){
    let elapsed=Math.max(0,now-start);
    if(elapsed>=duration){
      if(current==='idle'&&clips[next]?.ready){
        current=next;
        if(current==='walk')startWalk();
        else{
          duration=clips[current].ms;
          walks=0;
        }
      }else{
        if(current==='walk')position=to;
        rest();
      }
      start=now;
      elapsed=0;
      last=-1;
    }
    const clip=clips[current];
    const frame=Math.floor(elapsed*clip.frames/clip.ms);
    if(frame!==last){
      if(current==='walk')position=from+(to-from)*frame/(duration*clip.frames/clip.ms-1);
      draw(current,frame);
      last=frame;
    }
    raf=requestAnimationFrame(tick);
  }

  function sync(){
    const show=desktop.matches&&document.documentElement.dataset.motion==='on';
    const feed=show&&content.querySelector('.toc .home-feed');
    if(!feed)stage.remove();
    else if(stage.parentNode!==feed)feed.append(stage);
    width=stage.clientWidth;
    // Keep the floor fixed and fit even the highest jump below the drawings.
    height=Math.min(340,stage.clientHeight-friends.offsetHeight);
    if(!inView||document.hidden||phone.open||!width||!height){
      cancelAnimationFrame(raf);
      active=false;
      canvas.hidden=true;
      return;
    }
    canvas.style.height=height+'px';
    // At narrower desktop sizes the centred footer extends into this column.
    const overlap=footerText.getBoundingClientRect().right-stage.getBoundingClientRect().left;
    left=Math.min(width-inset.walk,Math.max(inset.walk,overlap+90));
    span=width-left-inset.walk;
    // A resize can narrow the floor after a jump or a shot was selected.
    if(active&&current!=='walk'&&span){
      const action=current==='idle'?next:current;
      const margin=inset[action]??inset.walk;
      const min=Math.max(0,(margin-left)/span);
      position=Math.max(min,Math.min(position,(width-margin-left)/span));
      roomAtRest();
    }
    // Supersample thin lines even at 1x. Keep the original four WebP sheets.
    const density=Math.max(2,Math.min(devicePixelRatio,3));
    if(canvas.width!==Math.round(width*density)||canvas.height!==Math.round(height*density)){
      canvas.width=Math.round(width*density);
      canvas.height=Math.round(height*density);
      ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      ctx.imageSmoothingQuality='high';
      // Resizing clears the bitmap when portraits finish loading above us.
      if(active&&last>=0)draw(current,last);
    }
    if(active)return;
    active=true;
    if(clips.idle.ready)begin();
    else load('idle');
  }
  const observer=new MutationObserver(sync);
  observer.observe(document.documentElement,{attributeFilter:['data-motion']});
  observer.observe(phone,{attributeFilter:['open']});
  observer.observe(content,{childList:true});
  new ResizeObserver(sync).observe(stage);
  new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    sync();
  },{rootMargin:'100px'}).observe(stage);
  desktop.addEventListener('change',sync);
  window.addEventListener('resize',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
})();

// A decorative companion in the home page's second column, below the rankings.
(() => {
  'use strict';
  const content=document.getElementById('content');
  const phone=document.getElementById('phone');
  const desktop=matchMedia('(min-width:1001px) and (any-pointer:fine)');
  const stage=document.createElement('div');
  stage.className='butter-stage';
  stage.setAttribute('aria-hidden','true');
  const canvas=document.createElement('canvas');
  canvas.id='butter';
  canvas.hidden=true;
  stage.append(canvas);
  const ctx=canvas.getContext('2d');
  if(!ctx)return;

  // Normal battle sprites, eight columns per sheet. All pivots use the same floor.
  const clips={
    idle: {w:144,h:160,x:74.28,y:141.03,frames:120,ms:4367},
    walk: {w:128,h:160,x:59.52,y:143.68,frames:24, ms:800},
    shoot:{w:176,h:160,x:92.93,y:138.39,frames:36, ms:1500},
    low:  {w:192,h:288,x:95.30,y:266.41,frames:48, ms:2333}
  };
  const actions=['walk','shoot','low'];
  // Foot clearance measured in the jump sheet. Shorten the arc in the notebook
  // without cropping the ears, moving the ground or stretching individual frames.
  const lift=[0,0,0,6,46,66,81,93,102,102,102,103,103,102,99,100,97,97,96,97,
    98,94,91,102,106,110,112,111,108,102,85,55,29,1,1,12,29,47,54,61,57,34,19,0,0,0,0,0];
  const strideLift=[22,12,1,1,1,1,11,17,19,21,23,23,22,11,1,1,1,1,7,20,22,22,22,22];
  // The visible idle pose is about 125 pixels tall inside its 160px cell.
  const scale=155/125;
  let width=0,height=0,inView=false;
  let active=false,raf=0,start=0,current='idle',previous='',next='',loops=1,last=-1;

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
  function planAction(){
    const available=actions.filter(key=>!clips[key].failed);
    const choices=available.length>1?available.filter(key=>key!==previous):available;
    next=choices[Math.floor(Math.random()*choices.length)];
    if(next)load(next);
  }
  function begin(){
    current='idle';
    loops=1;
    last=-1;
    start=performance.now();
    planAction();
    raf=requestAnimationFrame(tick);
  }

  // Start each stride on a planted foot. Turn once, then return to the centre.
  function draw(key,step){
    const clip=clips[key],back=key==='walk'&&step>=clip.frames;
    const frame=key==='walk'?(step+3)%clip.frames:step;
    const floor=height-12;
    const travel=key==='walk'?48*(1-Math.abs(1-step/clip.frames)):0;
    const x=width/2+scale*(2-travel);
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
    if(back)ctx.scale(-1,1);
    const {image,w,h}=clip;
    ctx.drawImage(image,(frame%8)*w,Math.floor(frame/8)*h,w,h,-clip.x,drop-clip.y,w,h);
    ctx.restore();
    canvas.hidden=false;
  }
  function tick(now){
    let elapsed=Math.max(0,now-start);
    if(elapsed>=clips[current].ms*loops){
      if(current==='idle'&&clips[next]?.ready){
        current=previous=next;
        loops=current==='walk'?2:1;
      }else{
        current='idle';
        loops=2+Math.floor(Math.random()*2);
        planAction();
      }
      start=now;
      elapsed=0;
      last=-1;
    }
    const clip=clips[current];
    const step=Math.floor(elapsed*clip.frames/clip.ms);
    const frame=current==='idle'?step%clip.frames:step;
    if(frame!==last){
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
    height=Math.min(340,stage.clientHeight);
    if(!inView||document.hidden||phone.open||!width||!height){
      cancelAnimationFrame(raf);
      active=false;
      canvas.hidden=true;
      return;
    }
    canvas.style.height=height+'px';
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

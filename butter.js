// The guide's right margin is decorative. Keep it outside the book and the reader.
(() => {
  'use strict';
  const canvas=document.getElementById('butter');
  const book=document.querySelector('.book');
  const phone=document.getElementById('phone');
  const desktop=matchMedia('(min-width: 1200px) and (min-height: 420px) and (any-pointer: fine)');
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
  const width=172,height=270,floor=259;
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

  // Start a stride on a planted foot. Turn once at the other end of the margin.
  function draw(key,step){
    const clip=clips[key],back=key==='walk'&&step>=clip.frames;
    const frame=key==='walk'?(step+3)%clip.frames:step;
    const x=88-(key==='walk'?28*(1-Math.abs(1-step/clip.frames)):0);
    const airborne=key==='low'&&((frame>=4&&frame<=31)||(frame>=36&&frame<=42));
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle=airborne?'rgba(55,78,111,.08)':'rgba(55,78,111,.16)';
    ctx.beginPath();
    ctx.ellipse(x,floor,airborne?21:31,airborne?3:4.5,0,0,2*Math.PI);
    ctx.fill();
    ctx.save();
    ctx.translate(x,floor);
    if(back)ctx.scale(-1,1);
    const {image,w,h}=clip;
    ctx.drawImage(image,(frame%8)*w,Math.floor(frame/8)*h,w,h,-clip.x,-clip.y,w,h);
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
    const root=document.documentElement;
    const show=desktop.matches&&!document.hidden&&!phone.open&&root.dataset.motion==='on';
    // The root's clientWidth can include the reserved scrollbar gutter.
    const gap=show?document.body.getBoundingClientRect().right-book.getBoundingClientRect().right:0;
    if(gap<84){
      cancelAnimationFrame(raf);
      active=false;
      canvas.hidden=true;
      return;
    }
    // Reserve the bottom for the phone. Even the full jump fits inside the gutter.
    const bottom=Math.round(Math.max(150,Math.min(205,innerHeight*.18)));
    const scale=Math.min(1.65,(gap-12)/width,(innerHeight-bottom-12)/height);
    const density=Math.min(devicePixelRatio,2)*scale;
    Object.assign(canvas.style,{
      right:(gap-width*scale)/2+'px',bottom:bottom+'px',
      width:width*scale+'px',height:height*scale+'px'
    });
    if(canvas.width!==Math.round(width*density)||canvas.height!==Math.round(height*density)){
      canvas.width=Math.round(width*density);
      canvas.height=Math.round(height*density);
      ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      ctx.imageSmoothingQuality='high';
      last=-1;
    }
    if(active)return;
    active=true;
    if(clips.idle.ready)begin();
    else load('idle');
  }
  const observer=new MutationObserver(sync);
  observer.observe(document.documentElement,{attributeFilter:['data-motion']});
  observer.observe(phone,{attributeFilter:['open']});
  desktop.addEventListener('change',sync);
  window.addEventListener('resize',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
})();

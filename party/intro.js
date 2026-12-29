'use strict';
// Play on entry, including when a WebView opens the party link directly.
(()=>{
 const scene=document.querySelector('.party-rush');
 const art=scene.querySelector('img');
 const key='rollthechess.motion.1';
 // Match bossMotion() in app.js. The ribbon controls both layouts.
 const mobileReduce=window.matchMedia('(max-width:700px) and (prefers-reduced-motion: reduce)');
 const navigation=performance.getEntriesByType('navigation')[0];
 if(navigation&&navigation.type!=='navigate')return;
 function enabled(){
   if(mobileReduce.matches)return false;
   try{
     const setting=localStorage.getItem(key);
     if(setting==='on'||setting==='off')return setting==='on';
   }catch{}
   try{return sessionStorage.getItem(key)!=='off';}catch{return true;}
 }
 if(!enabled())return;
 let pending=true,frame=0,timer=0;
 function close(){
   pending=false;
   cancelAnimationFrame(frame);
   clearTimeout(timer);
   if(!scene.hasAttribute('open'))return;
   if(scene.close)scene.close();
   else scene.removeAttribute('open');
 }
 function enter(){
   if(!pending||document.hidden||!art.complete||!art.naturalWidth||frame)return;
   // Start the clock on a visible frame, after the initial roster render.
   frame=requestAnimationFrame(()=>{
     frame=0;
     if(!pending||document.hidden||!enabled())return;
     pending=false;
     if(scene.showModal)scene.showModal();
     else scene.setAttribute('open','');
     timer=setTimeout(close,1600);
   });
 }
 // A slow image can still play, unless the reader already started using the form.
 document.addEventListener('pointerdown',()=>{if(pending)close();},{capture:true,once:true});
 document.addEventListener('keydown',e=>{
   if(pending)close();
   else if(e.key==='Escape'&&scene.hasAttribute('open')){e.preventDefault();close();}
 });
 scene.addEventListener('click',close);
 scene.addEventListener('cancel',e=>{e.preventDefault();close();});
 scene.addEventListener('animationend',e=>{if(e.target===scene)close();});
 art.addEventListener('load',enter,{once:true});
 art.addEventListener('error',close,{once:true});
 mobileReduce.addEventListener?.('change',()=>{if(mobileReduce.matches)close();});
 window.addEventListener('storage',e=>{if(e.key===key&&e.newValue==='off')close();});
 window.addEventListener('pagehide',close);
 document.addEventListener('visibilitychange',()=>{
   if(!document.hidden)enter();
   else if(!pending)close();
 });
 enter();
})();

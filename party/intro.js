'use strict';
// Run on the destination, including when a WebView opens the link directly.
(()=>{
 const scene=document.querySelector('.party-rush');
 const replay=document.getElementById('party-replay');
 const art=scene.querySelector('img');
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 const key='rollthechess.motion.1';
 const navigation=performance.getEntriesByType('navigation')[0];
 let pending=!navigation||navigation.type==='navigate';
 let timer;
 function enabled(){
   if(reduced?.matches)return false;
   try{
     const setting=localStorage.getItem(key);
     if(setting!==null)return setting!=='off';
   }catch{}
   try{return sessionStorage.getItem(key)!=='off';}catch{return true;}
 }
 function close(){
   clearTimeout(timer);
   art.onload=null;
   if(!scene.hasAttribute('open'))return;
   if(scene.close)scene.close();
   else scene.removeAttribute('open');
 }
 function play(){
   if(document.hidden||scene.hasAttribute('open'))return;
   pending=false;
   if(!art.complete){
     // The home banner normally primes the image cache. On direct visits,
     // wait briefly for the art but never cover a form the user started using.
     clearTimeout(timer);
     art.onload=play;
     timer=setTimeout(()=>{art.onload=null;},750);
     return;
   }
   art.onload=null;
   clearTimeout(timer);
   if(!art.naturalWidth)return;
   if(scene.showModal)scene.showModal();
   else scene.setAttribute('open','');
   timer=setTimeout(close,1450);
 }
 function enter(){
   if(!pending||document.hidden)return;
   if(!enabled()){pending=false;return;}
   play();
 }
 document.addEventListener('pointerdown',()=>{art.onload=null;},true);
 scene.addEventListener('click',close);
 scene.addEventListener('cancel',e=>{e.preventDefault();close();});
 scene.addEventListener('animationend',e=>{if(e.target===scene)close();});
 art.addEventListener('error',close);
 document.addEventListener('keydown',e=>{
   art.onload=null;
   if(e.key==='Escape'&&scene.hasAttribute('open')){e.preventDefault();close();}
 });
 replay.hidden=false;
 replay.addEventListener('click',play);
 reduced?.addEventListener?.('change',()=>{if(reduced.matches)close();});
 window.addEventListener('storage',e=>{if(e.key===key&&e.newValue==='off')close();});
 window.addEventListener('pagehide',()=>{pending=false;close();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close();else enter();});
 enter();
})();

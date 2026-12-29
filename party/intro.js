'use strict';
// The guide owns the cut-in. Only a completed (or skipped) scene navigates.
window.partyIntro=(()=>{
 const scene=document.querySelector('dialog.party-rush');
 const stage=scene.querySelector('.rush-stage');
 const art=stage.querySelector('img');
 let run=null;
 function reset(){
   if(!run)return;
   clearTimeout(run.timer);
   run=null;
   scene.close();
   scene.classList.remove('waiting');
 }
 function finish(){
   if(!run||run.leaving)return;
   if(location.href!==run.from){reset();return;}
   run.leaving=true;
   clearTimeout(run.timer);
   // Keep the guide covered until pagehide. Recover if navigation was stopped.
   run.timer=setTimeout(reset,3000);
   location.assign(run.to);
 }
 function start(){
   if(!run||run.leaving)return;
   if(!art.naturalWidth){finish();return;}
   scene.classList.remove('waiting');
   clearTimeout(run.timer);
   run.timer=setTimeout(finish,1600);
 }
 function click(e){
   const link=e.target.closest('a[data-guide="invasion-party"]');
   if(!link||!unmodified(e)||e.button>0||link.target||link.hasAttribute('download'))return false;
   if(run){e.preventDefault();return true;}
   if(!bossMotion()||document.hidden||!scene.showModal)return false;
   if(art.complete&&!art.naturalWidth)return false;
   scene.classList.toggle('waiting',!art.complete);
   try{scene.showModal();}catch{return false;}
   if(getComputedStyle(stage).animationName!=='rush-open'){
     scene.close();return false;
   }
   e.preventDefault();
   clearTouch();stopTurn();coverPress=null;
   run={from:location.href,to:link.href};
   // The banner normally shares this decoded image. Allow a cold load to
   // complete without consuming the animation, and never trap a broken link.
   if(art.complete)start();
   else run.timer=setTimeout(finish,3500);
   return true;
 }
 art.addEventListener('load',start);
 art.addEventListener('error',finish);
 stage.addEventListener('animationend',e=>{if(e.target===stage)finish();});
 scene.addEventListener('click',e=>{e.stopPropagation();finish();});
 scene.addEventListener('cancel',e=>{e.preventDefault();finish();});
 scene.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish();}
 });
 for(const name of ['pagehide','hashchange','popstate'])window.addEventListener(name,reset);
 return {click,finish};
})();

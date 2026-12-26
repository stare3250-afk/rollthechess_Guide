// One tap from the recorded lobby, shared by ordinary clicks and guide links.
(() => {
  'use strict';
  const toggle=document.getElementById('sound-toggle');
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!toggle||!Context)return;
  const key='rollthechess.sound.1';
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  let enabled=true,context,pending,buffer,voice,sequence=0;

  // Decode off the output device so even the first tap can start immediately.
  function load(){
    if(!buffer&&!pending&&(context||Offline)){
      pending=fetch('./effects.wav?v=2').then(res=>{
        if(!res.ok)throw Error('effects');
        return res.arrayBuffer();
      }).then(bytes=>(context||new Offline(1,1,48000)).decodeAudioData(bytes))
        .then(audio=>{buffer=audio;}).catch(()=>{}).finally(()=>{pending=null;});
    }
    return pending;
  }
  function stop(){
    sequence++;
    if(!voice)return;
    const now=context.currentTime;
    voice.volume.setValueAtTime(voice.volume.value,now);
    voice.volume.linearRampToValueAtTime(0,now+.006);
    voice.source.stop(now+.007);
    voice=null;
  }
  async function play(){
    if(!enabled||document.hidden)return;
    stop();
    const id=sequence,started=performance.now();
    try{
      context??=new Context({latencyHint:'interactive'});
      // Queue before rendering the new page. A suspended device starts on resume.
      if(context.state!=='running')context.resume().catch(()=>{if(sequence===id)stop();});
      if(!buffer){
        await load();
        if(!buffer||id!==sequence||document.hidden||performance.now()-started>250)return;
      }
      const source=context.createBufferSource(),gain=context.createGain();
      source.buffer=buffer;
      gain.gain.setValueAtTime(0.065,context.currentTime);
      source.connect(gain).connect(context.destination);
      source.onended=()=>{if(voice?.source===source)voice=null;};
      source.start();
      voice={source,volume:gain.gain};
    }catch{ /* A blocked audio device must not interrupt navigation. */ }
  }
  function apply(on){
    enabled=on;
    toggle.setAttribute('aria-pressed',String(on));
    toggle.title=on?'효과음 끄기':'효과음 켜기';
    if(on)load();else stop();
  }
  function restore(){
    try{apply(localStorage.getItem(key)!=='off');}catch{apply(enabled);}
  }
  restore();
  toggle.hidden=false;
  toggle.addEventListener('click',()=>{
    apply(!enabled);
    try{localStorage.setItem(key,enabled?'on':'off');}catch{ /* Keep this tab's preference. */ }
    if(enabled)play();
  });
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null)restore();});
  window.addEventListener('pageshow',e=>{if(e.persisted)restore();});
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});

  // Skip page turns, bookmark changes and phone controls.
  document.addEventListener('click',e=>{
    if(!enabled||!e.isTrusted||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    const el=e.target.closest('button,a[href],summary');
    if(!el||el===toggle||el.matches(':disabled,[aria-disabled=true],.skip'))return;
    if(el.matches('a[href^="#"],[data-jump],button[data-id],#phone-dock,[data-phone],.phone-resize,#phone-source'))return;
    play();
  },true);
})();

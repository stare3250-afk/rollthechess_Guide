// Use one lobby tap for ordinary clicks and navigation.
(() => {
  'use strict';
  const toggle=document.getElementById('sound-toggle');
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!toggle||(!Context&&!window.Audio))return;
  const key='rollthechess.sound.1',url='./effects.wav?v=2',level=.35;
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  let enabled=true,context,pending,buffer,voice,media,sequence=0;

  // Decode in advance, without opening an output device on page load.
  function load(){
    if(!buffer&&!pending&&(context||Offline)){
      pending=fetch(url).then(res=>{
        if(!res.ok)throw Error('effects');
        return res.arrayBuffer();
      }).then(bytes=>(context||new Offline(1,1,48000)).decodeAudioData(bytes))
        .then(audio=>{buffer=audio;}).catch(()=>{}).finally(()=>{pending=null;});
    }
    return pending;
  }
  function stop(){
    sequence++;
    media?.pause();
    if(!voice)return;
    const now=context.currentTime;
    voice.volume.setValueAtTime(voice.volume.value,now);
    voice.volume.linearRampToValueAtTime(0,now+.006);
    voice.source.stop(now+.007);
    voice=null;
  }
  function playMedia(){
    try{
      media??=new Audio(url);
      media.volume=level;
      media.currentTime=0;
      media.play().catch(()=>{});
    }catch{ /* Audio may be blocked by the device. */ }
  }
  async function play(){
    if(!enabled||document.hidden)return;
    stop();
    if(!Context||media)return playMedia();
    const id=sequence;
    try{
      context??=new Context({latencyHint:'interactive'});
      // Resume while the gesture is active. Keep only the latest tap while loading.
      const ready=context.state==='running'?null:context.resume();
      if(!buffer||ready)await Promise.all([load(),ready]);
      if(id!==sequence||document.hidden)return;
      if(!buffer)return playMedia();
      const source=context.createBufferSource(),gain=context.createGain();
      source.buffer=buffer;
      gain.gain.value=level;
      source.connect(gain).connect(context.destination);
      source.onended=()=>{if(voice?.source===source)voice=null;};
      source.start();
      voice={source,volume:gain.gain};
    }catch{
      if(id===sequence&&!document.hidden)playMedia();
    }
  }
  function apply(on){
    enabled=on;
    toggle.setAttribute('aria-pressed',String(on));
    toggle.title=on?'효과음 끄기':'효과음 켜기';
    if(!on)stop();
    else if(Context&&!media)load();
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

  // Match ordinary taps on the page, including internal guide and menu links.
  document.addEventListener('click',e=>{
    if(!enabled||!e.isTrusted||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    const el=e.target.closest('button,a[href],summary');
    if(el===toggle||el?.matches(':disabled,[aria-disabled=true],.skip,.phone-resize'))return;
    if(el?.matches('button[data-id],#phone-dock,[data-phone],#phone-source'))return;
    if(!el&&(!e.detail||e.target.closest('input,textarea,select,[contenteditable],video,.study-curtain,.boss-hit,#phone')||window.getSelection()?.isCollapsed===false))return;
    play();
  },true);
})();

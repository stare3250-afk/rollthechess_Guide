// Use one lobby tap for ordinary clicks and navigation.
(() => {
  'use strict';
  const toggle=document.getElementById('sound-toggle');
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!toggle||(!Context&&!window.Audio))return;
  const key='rollthechess.sound.1',url='./effects.wav?v=2',level=.35;
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const fine=window.matchMedia?.('(pointer: fine)');
  const voices=new Set(),players=[],limit=6;
  let enabled=true,context,pending,buffer,sequence=0,lastStart=-1;

  function mouseClick(e){
    if(e.sourceCapabilities?.firesTouchEvents)return false;
    return e.pointerType?e.pointerType==='mouse':Boolean(fine?.matches);
  }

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
  function fade(voice){
    voices.delete(voice);
    const now=context.currentTime;
    voice.volume.setValueAtTime(voice.volume.value,now);
    voice.volume.linearRampToValueAtTime(0,now+.006);
    voice.source.stop(now+.007);
  }
  function stop(){
    sequence++;
    lastStart=-1;
    for(const player of players)player.pause();
    for(const voice of voices)fade(voice);
  }
  function playMedia(){
    try{
      const index=players.findIndex(p=>p.paused||p.ended);
      const player=index>=0?players.splice(index,1)[0]:
        players.length<limit?new Audio(url):players.shift();
      players.push(player);
      player.volume=level;
      player.currentTime=0;
      player.play().catch(()=>{});
    }catch{ /* Audio may be blocked by the device. */ }
  }
  async function play(overlap){
    if(!enabled||document.hidden)return;
    // Let quick mouse clicks ring out. Touch keeps its single-voice behavior.
    if(!overlap)stop();
    if(!Context||players.length)return playMedia();
    const id=sequence;
    try{
      context??=new Context({latencyHint:'interactive'});
      const ready=context.state==='running'?null:context.resume();
      if(!buffer||ready)await Promise.all([load(),ready]);
      if(id!==sequence||document.hidden)return;
      if(!buffer)return playMedia();
      if(voices.size>=limit)fade(voices.values().next().value);
      const source=context.createBufferSource(),gain=context.createGain();
      source.buffer=buffer;
      gain.gain.value=level;
      source.connect(gain).connect(context.destination);
      const voice={source,volume:gain.gain};
      source.onended=()=>voices.delete(voice);
      // Space out starts that coincide when the first decode finishes.
      const now=context.currentTime;
      lastStart=Math.min(now+.15,Math.max(now,lastStart+.03));
      source.start(lastStart);
      voices.add(voice);
    }catch{
      if(id===sequence&&!document.hidden)playMedia();
    }
  }
  function apply(on){
    enabled=on;
    toggle.setAttribute('aria-pressed',String(on));
    toggle.title=on?'효과음 끄기':'효과음 켜기';
    if(!on)stop();
    else if(Context&&!players.length)load();
  }
  function restore(){
    try{apply(localStorage.getItem(key)!=='off');}catch{apply(enabled);}
  }
  restore();
  toggle.hidden=false;
  toggle.addEventListener('click',e=>{
    apply(!enabled);
    try{localStorage.setItem(key,enabled?'on':'off');}catch{ /* Keep this tab's preference. */ }
    if(enabled)play(mouseClick(e));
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
    const mouse=mouseClick(e);
    if(!el){
      if(!e.detail||e.target.closest('input,textarea,select,[contenteditable],video,.study-curtain,.boss-hit,#phone'))return;
      // A double/triple click selects text too, even without a drag.
      if(!(mouse&&e.detail>1)&&window.getSelection()?.isCollapsed===false)return;
    }
    play(mouse);
  },true);
})();

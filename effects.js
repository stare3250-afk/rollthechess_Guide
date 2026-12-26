// One short mono recording. Each cue is [start, length] in milliseconds.
(() => {
  'use strict';
  const cues={page:[0,290],tap:[290,90],save:[380,130],remove:[510,200],phone:[710,110],toy:[820,200]};
  const toggle=document.getElementById('sound-toggle');
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!toggle||!Context)return;
  const key='rollthechess.sound.1';
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  let enabled=true,context,pending,buffer,voice,sequence=0;

  // Decode off the output device so even the first page turn can start immediately.
  function load(){
    if(!buffer&&!pending&&(context||Offline)){
      pending=fetch('./effects.wav?v=1').then(res=>{
        if(!res.ok)throw Error('effects');
        return res.arrayBuffer();
      }).then(bytes=>(context||new Offline(1,1,24000)).decodeAudioData(bytes))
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
  async function play(name){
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
      const [start,duration]=cues[name];
      const source=context.createBufferSource(),gain=context.createGain();
      source.buffer=buffer;
      gain.gain.setValueAtTime(.31,context.currentTime);
      source.connect(gain).connect(context.destination);
      source.onended=()=>{if(voice?.source===source)voice=null;};
      source.start(0,start/1000,duration/1000);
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
    if(enabled)play('tap');
  });
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null)restore();});
  window.addEventListener('pageshow',e=>{if(e.persisted)restore();});
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});

  // Butter's transparent canvas passes clicks to the page. Only sample a clicked
  // pixel, never a whole animation frame, and leave the footer links usable.
  function hitButter(e){
    const canvas=document.getElementById('butter');
    if(!canvas||canvas.hidden||!e.detail)return false;
    const box=canvas.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>=box.right||e.clientY<box.top||e.clientY>=box.bottom)return false;
    const x=(e.clientX-box.left)*canvas.width/box.width;
    const y=(e.clientY-box.top)*canvas.height/box.height;
    try{return canvas.getContext('2d').getImageData(x,y,1,1).data[3]>80;}catch{return false;}
  }
  // Capture once before the reader or bookmark handler can replace the target.
  document.addEventListener('click',e=>{
    if(!enabled||!e.isTrusted||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    const el=e.target.closest('button,a[href],summary');
    if(!el){if(hitButter(e))play('toy');return;}
    if(el===toggle||el.matches(':disabled,[aria-disabled=true],.phone-resize,.skip'))return;
    if(el.matches('button[data-id]'))play(el.getAttribute('aria-pressed')==='true'?'remove':'save');
    else if(el.id==='phone-dock')play('phone');
    else if(el.matches('a[href^="#"],[data-jump]'))play('page');
    else play('tap');
  },true);
})();

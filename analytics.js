'use strict';
// Umami Cloud collection only. The Website ID is public. No dashboard key or share link.
(()=>{
  const website='fed9350c-ac49-4cd4-89c8-c5c121cb62a8';
  const hostname='stare3250-afk.github.io';
  const root='/rollthechess_Guide/';
  const url=location.pathname.replace(/index\.html$/, '');
  const party=url===root+'party/';
  if(location.protocol!=='https:'||location.hostname!==hostname||(!party&&url!==root))return;
  if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(website))return;
  if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl||navigator.webdriver)return;

  function source(){
    try{
      const from=new URL(document.referrer);
      if(/^https?:$/.test(from.protocol)&&from.hostname!==hostname)return from.origin;
    }catch{}
    return '';
  }
  async function send(name){
    try{
      if(localStorage.getItem('umami.disabled')||localStorage.getItem('rollthechess.record.1')==='off')return;
      // Never include raw URLs, document titles, search terms, files or selected characters.
      const payload={website,hostname,url,title:party?'첫 침략 6인팟':'트릭컬 공략집'};
      if(name)payload.name=name;
      else payload.referrer=source();
      await fetch('https://gateway.umami.is/api/send',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({type:'event',payload}),
        credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',keepalive:true
      });
    }catch{ /* Storage or analytics can be blocked. Never interrupt the guide. */ }
  }

  function start(){
    let used=false;
    window.guideStats={
      guide(id){
        if(party||id==='invasion-party'||id==='pve'||typeof byId==='undefined')return;
        const guide=byId.get(id);
        if(guide&&!catalog.shortcuts.some(([key])=>key===id))send('공략 · '+guide.title.slice(0,45));
      },
      party(){
        if(!party||used)return;
        used=true;
        send('6인팟 추천 완료');
      }
    };
    send();
  }
  if(document.prerendering)document.addEventListener('prerenderingchange',start,{once:true});
  else start();
})();

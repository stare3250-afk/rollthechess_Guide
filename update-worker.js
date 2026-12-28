'use strict';
// Limit revalidation to this guide's own HTML, JS and CSS. Leave artwork,
// external feeds, embedded articles and other GitHub Pages projects alone.
const root=new URL(self.registration.scope);
const files=new Set(['','index.html','app.js','pickup-races.js','apostles.js','agenda.js','agenda.css','catalog.js','reader.js','styles.css','mobile.css','desktop-home.css','directory.css',
  'reader.css','boss.css','guide-scenes.js','guide-scenes.css','theme.css','quick-book.js','butter.js','effects.js','record/card.js','record/card.css'].map(file=>root.pathname+file));

self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||req.cache==='no-store')return;
  const url=new URL(req.url);
  if(url.origin!==root.origin||!files.has(url.pathname))return;
  // Reuse unchanged files via HTTP validators, even on ordinary revisits.
  event.respondWith(fetch(req,{cache:'no-cache'}).catch(()=>fetch(req,{cache:'only-if-cached',mode:'same-origin'})));
});

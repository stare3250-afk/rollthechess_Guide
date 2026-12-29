(() => {
'use strict';
const guide=$('#scGuide');
$('#scHow').onclick=()=>{guide.showModal();guide.querySelector('.scGuideBody').scrollTop=0};
$('#scGuideClose').onclick=()=>guide.close();
$('#scGuideChoose').onclick=()=>{guide.close();$('#scFiles').click()};
guide.addEventListener('click',e=>{
 if(e.target!==guide)return;
 const r=guide.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)guide.close();
});
let scanner;
function buildReader(model){
 const map=new Map(pool.map(p=>[p.name,p.id]));
 const join=rows=>rows.filter(([name])=>map.has(name)).map(([name,...args])=>[map.get(name),...args]);
// Fixed-vocabulary matching on the white strips. Templates are generated from
// Korean labels, independently of game portraits, sort order and user photos.
const tw=72, th=18, alphabet=join(model.masks);
function normalized(vec){
 let s=0,ss=0;
 for(let i=0;i<vec.length;i++){s+=vec[i];ss+=vec[i]*vec[i]}
 const mean=s/vec.length, norm=Math.sqrt(Math.max(1,ss-s*mean));
 return Float32Array.from(vec,v=>(v-mean)/norm);
}
const templates=alphabet.map(([id,width,s])=>({id,width,vec:normalized(Array.from(atob(s),c=>c.charCodeAt(0)))}));
function cardReader(rgba,W,H,mid,visualOnly=false){
 const offset=(x,y)=>(y*W+x)*4;
 function ink(x,y){
  const z=offset(x,y);
  return 255-(rgba[z]+2*rgba[z+1]+rgba[z+2])/4;
 }
 function dark(x,y){
  const z=offset(x,y);
  return rgba[z]<155&&rgba[z+1]<155&&rgba[z+2]<155;
 }
 function rect(x,y,dx,dy){
  let left=W,right=-1,top=H,bottom=-1,n=0;
  for(let j=y-dy;j<=y+dy;j++)for(let i=x-dx;i<=x+dx;i++){
   if(!dark(i,j))continue;
   left=Math.min(left,i);right=Math.max(right,i);top=Math.min(top,j);bottom=Math.max(bottom,j);n++;
  }
  return {left,top,w:right-left+1,h:bottom-top+1,n};
 }
 function white(x,y,r=80){
  let count=0;
  for(let px=x-r;px<=x+r;px+=4){
   let z=offset(px,y);
   count+=rgba[z]>226&&rgba[z+1]>226&&rgba[z+2]>226;
  }
  return count;
 }
 function readBadge(x,y,kind){
  if(y<172)return '';
  const bin=new Uint16Array(36);
  for(let v=y-12;v<=y+12;v++)for(let u=x-12;u<=x+12;u++){
   const z=offset(u,v),r=rgba[z],g=rgba[z+1],b=rgba[z+2];
   const hi=Math.max(r,g,b),diff=hi-Math.min(r,g,b);
   if(diff<65||hi<119)continue;
   let h=hi===r?(g-b)/diff:hi===g?(b-r)/diff+2:(r-g)/diff+4;
   bin[(Math.round(h*6)+36)%36]++;
  }
  const peak=Math.max(...bin),h=bin.indexOf(peak);
  if(kind===0&&peak<115&&bin.filter(b=>b>10).length>=5)return '공명';
  if(peak<155)return '';
  const red=h>=34||h<=1,blue=h>=20&&h<=23,green=h>=10&&h<=13;
  if(kind===0)return red?'광기':green?'순수':h>=18&&h<=20?'냉정':h>=4&&h<=6?'활발':h>=25&&h<=28?'우울':'';
  if(kind===1)return red?'딜러':blue?'탱커':h>=3&&h<=5?'서포터':'';
  return red?'전열':blue?'후열':green?'중열':'';
 }
 function signature(x,y){
  if(y<327)return '';
  const v=[];
  for(let dy=-158;dy<=-58;dy+=10)for(let dx=-45;dx<=45;dx+=10){
   let r=0,g=0,b=0;
   for(let j=-4;j<5;j+=2)for(let i=-4;i<5;i+=2){
    let z=offset(x+dx+i,y+dy+j);r+=rgba[z];g+=rgba[z+1];b+=rgba[z+2];
   }
   v.push(Math.round(r/25),Math.round(g/25),Math.round(b/25));
  }
  return btoa(String.fromCharCode(...v));
 }
 function scoreText(box,attr){
  const {left,top,w,h}=box;
  const vec=new Float32Array(tw*th);
  for(let j=0;j<th;j++)for(let i=0;i<tw;i++){
   let x=left+(i+.5)*w/tw-.5,y=top+(j+.5)*h/th-.5;
   let x0=Math.floor(x),y0=Math.floor(y),a=x-x0,b=y-y0;
   vec[j*tw+i]=(1-a)*((1-b)*ink(x0,y0)+b*ink(x0,y0+1))+a*((1-b)*ink(x0+1,y0)+b*ink(x0+1,y0+1));
  }
  const sample=normalized(vec),matches=new Map();
  for(const t of templates){
   const d=Math.abs(t.width-w);
   if(d>Math.max(8,t.width*.135))continue;
   const p=pool[t.id];
   let sim=0;
   for(let k=0;k<sample.length;k++)sim+=sample[k]*t.vec[k];
   const errors=conflicts(p,attr);
   const score=sim-.007*d-.165*errors;
   if(!matches.has(p.id)||score>matches.get(p.id).score)matches.set(p.id,{id:p.id,score,sim,errors});
  }
  return [...matches.values()].sort((a,b)=>b.score-a.score);
 }
 function readLabel(box,attr){
  if(visualOnly)return [];
  const order=scoreText(box,attr),first=order[0];
  // Upscaling compressed text can shift the ink boundary by one pixel.
  // Retry borderline readings only if the winner stays the same and separates
  // more clearly from the runner-up. Don't promote weak or conflicting text.
  if(!first||first.errors||first.sim<=.38||first.score>=.65)return order;
  let best=order;
  for(const dx of [-1,1]){
   const next=scoreText({...box,left:box.left+dx},attr);
   const top=next[0];
   if(top.id!==first.id||top.score<.55||top.score<=best[0].score)continue;
   if(top.score-(next[1]?.score??0)>=.095)best=next;
  }
  return best;
 }
 const header=rect(mid+473,122,45,12);
 const mode=header.h>=12&&header.h<=24&&header.w>=58&&header.w<=76?'name':header.h>=12&&header.h<=24&&header.w>=39&&header.w<=54?'power':'unknown';
 // Sort order describes the header only. Power-sorted cards can display names.
 if(mode==='unknown'&&visualOnly)return {mode,cards:[]};
 const cards=[];
 for(let col=0;col<6;col++){
  const x=mid-486+194*col;
  for(let cy=185;cy<H-13;cy++){
   if(white(x,cy-14)<37||white(x,cy+14)<37)continue;
   if(white(x-80,cy,3)<1||white(x+80,cy,3)<1)continue;
   let box=rect(x,cy,85,12);
   if(box.n>40&&box.h>=10)box=rect(x,Math.round(box.top+(box.h-1)/2)+1,85,13);
   if(box.h<12||box.h>24||box.n<65||box.w<10||box.w>165||Math.abs(box.left+box.w/2-x)>5)continue;
   const y=Math.round(box.top+(box.h-1)/2);
   if(y>=H-12||y<182||white(x,y-13)<36||white(x,y+13)<36)continue;
   const attr={trait:readBadge(x-69,y-107,0),role:readBadge(x-69,y-68,1),lane:readBadge(x+69,y-68,2)};
   const hints=pool.filter(p=>!conflicts(p,attr)).map(p=>p.id);
   const order=readLabel(box,attr);
   const top=order[0], gap=top?top.score-(order[1]?.score??0):0;
   const rich=Object.values(attr).filter(Boolean).length;
   const sure=!!(top&&!top.errors&&top.score>=(rich===3 ? .443 : .645)&&gap>=(rich===3 ? .066 : .095));
   let id=top&&top.sim>.38&&top.errors===0?top.id:null;
   
   if(rich<2&&(!top||top.sim<.42))continue;
   cards.push({col,x,y,attr,hints,mode,id,sure,fp:signature(x,y),width:box.w,sim:top?.sim,gap});
   cy+=161;
  }
 }
 // Don't treat an unrelated screen as a roster if the toolbar is unreadable.
 if(mode==='unknown'&&cards.filter(c=>c.sure).length<2)return {mode,cards:[]};
 // A partial last row can still show all three badges and the illustration.
 // It is always sent to review and never preselected.
 if(cards.length>=3){
  const bottom=Math.max(...cards.map(c=>c.y));
  const prev=cards.filter(c=>Math.abs(c.y-bottom)<6);
  const y=Math.round(prev.reduce((n,c)=>n+c.y,0)/prev.length+208.55);
  if(prev.length>=3&&y>=H-12&&y<H+55){
   for(let col=0;col<6;col++){
    const x=mid-486+194*col;
    const attr={trait:readBadge(x-69,y-107,0),role:readBadge(x-69,y-68,1),lane:readBadge(x+69,y-68,2)};
    if(!attr.trait||!attr.role||!attr.lane)continue;
    const hints=pool.filter(p=>!conflicts(p,attr)).map(p=>p.id);
    cards.push({col,x,y,attr,hints,mode,id:null,sure:false,partial:true,fp:signature(x,y)});
   }
  }
 }
 for(const c of cards)judgePicture(c,rgba,W,H);
 cards.sort((a,b)=>Math.abs(a.y-b.y)<10?a.col-b.col:a.y-b.y);
 return {mode,cards};
}
function conflicts(p,a){
 return +(!!a.role&&a.role!==p.role)+ +(!!a.trait&&a.trait!==p.trait)+ +(!!a.lane&&a.lane!==p.lane&&p.lane!=='전체열');
}
function distance(f1,f2){
 if(!f1||!f2)return Infinity;
 const a=atob(f1),b=atob(f2);
 if(a.length!==330||b.length!==330)return Infinity;
 let sum=0;
 for(let i=0;i<a.length;i++)sum+=Math.abs(a.charCodeAt(i)-b.charCodeAt(i));
 return sum/a.length;
}
function appearance(card,refs){
 if(!card.fp)return;
 const top=new Map();
 for(const ref of refs){
  const p=pool[ref.id];
  if(!p||conflicts(p,card.attr))continue;
  const d=distance(card.fp,ref.fp);
  if(d<14&&d<(top.get(ref.id)?.d??Infinity))top.set(ref.id,{...ref,d});
 }
 const best=[...top.values()].sort((a,b)=>a.d-b.d);
 if(best.length&&(!best[1]||best[1].d-best[0].d>5))return best[0];
}
function judgePicture(c,data,W,H){
 const nameId=c.id,nameSure=c.sure;
 const pins=c.hints.length<=14?emblem(data,W,H,c.x,c.y,c.hints):[];
 const pin=pins[0], delta=pin?(pins[1]?.d??55)-pin.d:0;
 const imageOK=!!pin&&pin.d<=28&&delta>=8;
 // A skin may look more like another character. Only use face similarity
 // as a fallback. A conflicting high-confidence Aside icon still needs review.
 const faces=imageOK||nameSure?[]:faceCandidates(data,W,H,c.x,c.y,c.hints);
 const face=faces[0],gap=face?(faces[1]?.d??60)-face.d:0;
 const faceOK=!!face&&face.d<=45&&gap>=2.5;
 const imageID=imageOK?pin.id:faceOK?face.id:!nameSure&&pin&&pin.d<33&&delta>8?pin.id:null;
 c.iconId=imageOK?pin.id:null;
 c.photoId=imageID;
 c.id=nameSure?nameId:imageID??nameId??(c.hints.length===1?c.hints[0]:null);
 c.rank=[...new Set([c.id,nameId,imageID,face?.id,pin?.id,...c.hints].filter(Number.isInteger))];
 const conflict=imageID!=null&&nameId!=null&&nameId!==imageID;
 c.conflict=conflict;c.named=nameSure?nameId:null;
 if(conflict)c.reason='그림과 이름 다름';
 else if(imageOK&&nameSure)c.reason='어사이드 + 이름';
 else if(nameSure)c.reason='이름표';
 else if(imageOK)c.reason='어사이드';
 else if(faceOK)c.reason='외형 후보';
 else c.reason=c.id==null?'직접 선택':'아이콘 후보';
 // No automatic choice for partial cards, visual conflicts or weak matches.
 c.sure=!!(!c.partial&&!conflict&&(nameSure||(imageOK&&Object.values(c.attr).every(Boolean)&&pin.d<26)));
 c.checked=c.sure;
}
function useAppearances(cards,refs){
 const verified=cards.filter(c=>c.sure&&c.named!=null&&c.fp).map(c=>({id:c.id,fp:c.fp,skin:''}));
 for(const c of cards){
  if(!c.fp)continue;
  const hit=appearance(c,refs)||(!c.sure&&appearance(c,verified));
  if(!hit)continue;
  if(c.id!=null&&hit.id!==c.id&&(c.named!=null||c.iconId!=null)){
   c.conflict=true;c.reason='저장 외형과 다름';c.sure=c.checked=false;continue;
  }
  if(c.id!==hit.id||!c.sure)c.reason='외형 일치';
  c.id=hit.id;c.skin=hit.skin||'';
 }
}

// Sparse visual landmarks from the Aside catalogue. Search the small floating
// icon across positions and multiple scales. Avoid the star overlay at the bottom.
const signs=new Map(join(model.signs).map(([id,raw])=>[id,Uint8Array.from(atob(raw),x=>x.charCodeAt(0))]));
function emblem(rgba,W,H,x,y,ids){
 if(y<316||y>H+76)return [];
 const sx=x+19,sy=y-172,S=98;
 const patch=new Uint8Array(S*S*3);
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){
  const z=((sy+j)*W+sx+i)*4;
  for(let c=0;c<3;c++)patch[3*(j*S+i)+c]=(rgba[z+c]*4+rgba[z+c-4]+rgba[z+c+4]+rgba[z+c-4*W]+rgba[z+c+4*W])/8;
 }
 const found=[];
 for(const id of ids){
  const pts=signs.get(id);
  if(!pts)continue;
  let low=Infinity;
  for(const size of [68,64,58,74,79,52]){
   const offsets=[];
   for(let p=0;p<pts.length;p+=5){
    const i=Math.round((pts[p]-33.5)*size/68),j=Math.round((pts[p+1]-33.5)*size/68);
    offsets.push(3*(j*S+i));
   }
   for(let row=40;row<=62;row++)for(let col=45;col<=52;col++){
    const base=3*(row*S+col);
    let d=0;
    for(let k=0,p=2;k<offsets.length;k++,p+=5){
     const z=base+offsets[k];
     d+=Math.abs(pts[p]-patch[z])+Math.abs(pts[p+1]-patch[z+1])+Math.abs(pts[p+2]-patch[z+2]);
     if(d>=low)break;
    }
    if(d<low)low=d;
   }
  }
  found.push({id,d:low/(pts.length/5*3)});
 }
 return found.sort((a,b)=>a.d-b.d);
}

// Compare the central character drawing as well. Ignore the corners with
// interactive badges, inventory stars, and background. Search a range of poses.
const faceData=new Map(join(model.faces).map(([id,raw])=>[id,Uint8Array.from(atob(raw),x=>x.charCodeAt(0))]));
function faceCandidates(rgba,W,H,x,y,hints){
 if(y<323||y>H+66||hints.length>13)return [];
 const S=164,patch=new Uint8Array(S*S*3);
 for(let j=0;j<S;j++)for(let i=0;i<S;i++){
  const z=((y-177+j)*W+x-82+i)*4;
  for(let c=0;c<3;c++)patch[3*(j*S+i)+c]=(rgba[z+c]*4+rgba[z+c-8]+rgba[z+c+8]+rgba[z+c-8*W]+rgba[z+c+8*W])/8;
 }
 const out=[];
 for(const id of hints){
  const pts=faceData.get(id);if(!pts)continue;
  let best=1e9,where;
  for(const size of [152,144,160,136,168,128,176,120]){
   const offsets=[];
   for(let p=0;p<pts.length;p+=5){
    const i=Math.round((pts[p]-76)*size/152),j=Math.round((pts[p+1]-52)*size/152);
    offsets.push(3*(j*S+i));
   }
   for(let a=50;a<=85;a+=2)for(let b=68;b<=108;b+=2){
    let d=0,base=3*(a*S+b);
    for(let k=0,p=2;k<offsets.length;k++,p+=5){
     const z=base+offsets[k];
     d+=Math.abs(pts[p]-patch[z])+Math.abs(pts[p+1]-patch[z+1])+Math.abs(pts[p+2]-patch[z+2]);
     if(d>=best)break;
    }
    if(d<best){best=d;where=[size,a,b]}
   }
  }
  out.push({id,d:best/(pts.length/5*3),where});
 }
 return out.sort((a,b)=>a.d-b.d);
}

 return {cardReader,useAppearances,distance};
}
const browse=$('#scOpen'),input=$('#scFiles'),dlg=$('#scDialog'),grid=$('#scGrid'),status=$('#scStatus'),memoryKey='trickcal.party.appearance.v1';
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e};
const byKor=(a,b)=>pool[a].name.localeCompare(pool[b].name,'ko');
const ids=pool.map(p=>p.id).sort(byKor);
let cache=[],work=[],sections=[],review=false,busy=false;
try{
 const a=JSON.parse(localStorage.getItem(memoryKey)||'[]');
 if(Array.isArray(a))cache=a.filter(r=>pool[r?.id]?.name===r?.name&&typeof r?.name==='string'&&typeof r.skin==='string'&&typeof r.fp==='string'&&/^[A-Za-z0-9+/]{440}$/.test(r.fp)).slice(-480);
}catch{}
function memoryUI(){
 const b=$('#scForget');b.hidden=!cache.length;b.textContent='기억한 외형 '+cache.length+'개 지우기';
}
memoryUI();
$('#scForget').onclick=()=>{
 if(confirm('저장한 외형과 직접 입력한 스킨명을 모두 지울까? 보유 사도 명단은 그대로야.')){
  cache=[];try{localStorage.removeItem(memoryKey)}catch{}
  memoryUI();status.textContent='기억한 외형을 지웠어.';
 }
};
function storeLook(c){
 if(!c.fp||c.id==null)return;
 const prev=cache.find(r=>r.id===c.id&&scanner.distance(c.fp,r.fp)<10);
 const v={id:c.id,name:pool[c.id].name,fp:c.fp,skin:(c.skin||'').trim().slice(0,40)};
 if(prev){prev.fp=c.fp;if(c.skinEdited||v.skin)prev.skin=v.skin}
 else cache.push(v);
}
function panel(raw,w,h){
 // Measure the light horizontal strip between the toolbar and the first row.
 const y=Math.round(h*.215);
 let left=0,right=w-1;
 function ok(i){const a=(w*y+i)*4;return raw[a]>220&&raw[a+1]>223&&raw[a+2]>214}
 while(left<right&&!ok(left))left++;
 while(right>left&&!ok(right))right--;
 const width=right-left+1;
 if(width/w<.43||width/h<1.46||width/h>1.86||width<700)return null;
 return {center:(left+right)/2,scale:width/1229};
}
async function findCards(file,index,visualOnly){
 let url=URL.createObjectURL(file);
 try{
  const photo=new Image();
  await new Promise((ok,err)=>{photo.onload=ok;photo.onerror=err;photo.src=url});
  const ratio=photo.naturalWidth/photo.naturalHeight;
  if(ratio<1.53||ratio>3.5||photo.naturalWidth<720)return null;
  const board=el('canvas'),ctx=board.getContext('2d',{willReadFrequently:true});
  let H=709,W=Math.round(H*ratio);
  board.width=W;board.height=H;
  ctx.drawImage(photo,0,0,W,H);
  const first=ctx.getImageData(0,0,W,H).data;
  const band=panel(first,W,H);
  if(!band)return null;
  let mid=Math.round(band.center),data=first;
  if(Math.abs(band.scale-1)>.006){
   W=Math.round(W/band.scale);H=Math.round(H/band.scale);
   mid=Math.round(band.center/band.scale);
   board.width=W;board.height=H;
   ctx.drawImage(photo,0,0,W,H);data=ctx.getImageData(0,0,W,H).data;
  }
  if(mid<600||mid>W-600)return null;
  const obj=scanner.cardReader(data,W,H,mid,visualOnly);
  if(!obj.cards.length)return null;
  for(const c of obj.cards){
   c.image=el('canvas');c.image.width=184;c.image.height=196;
   const a=c.image.getContext('2d'),y1=Math.max(161,c.y-173),y2=Math.min(H,c.y+23);
   a.drawImage(board,c.x-92,y1,184,y2-y1,0,(196-y2+y1)/2,184,y2-y1);
   c.sheet=index+1;
  }
  board.width=board.height=1;
  return obj;
 }finally{URL.revokeObjectURL(url)}
}
function renderCard(c,i){
 const wrapper=el('div','scItem'),pic=el('label','scPic'),check=el('input'),avatar=el('img','scAvatar');
 check.type='checkbox';avatar.alt='';pic.append(c.image,avatar,check);
 const sel=el('select'),info=el('div','scInfo'),attr=el('div','scAttr',Object.values(c.attr).filter(Boolean).join(' · '));
 const title='사진 '+c.sheet+' · 카드 '+(i+1);
 sel.setAttribute('aria-label',title+' 사도 선택');
 sel.add(new Option('사도 선택',''));
 const suggested=c.rank.slice(0,14);
 for(const [group,keys] of [['추천 후보',suggested],['나머지 사도',ids.filter(id=>!suggested.includes(id))]]){
  const opt=el('optgroup');opt.label=group;
  for(const id of keys)opt.append(new Option(pool[id].name,String(id)));
  sel.append(opt);
 }
 sel.value=c.id==null?'':String(c.id);
 wrapper.append(pic,sel,info,attr);
 const detail=el('details','scSkin'),sum=el('summary'),skin=el('input');
 if(c.fp){
  skin.type='text';skin.placeholder='스킨명 직접 입력';skin.maxLength=40;skin.value=c.skin||'';skin.setAttribute('aria-label',title+' 스킨명');
  detail.append(sum,skin);wrapper.append(detail);
  skin.oninput=()=>{c.skin=skin.value;c.skinEdited=true;sum.textContent=c.skin.trim()||'스킨명 기록'};
 }
 function sync(){
  const p=pool[c.id];
  check.checked=c.checked;check.disabled=!p;
  check.setAttribute('aria-label',title+' '+(p?.name||'미확인')+' 선택');
  avatar.hidden=!p;
  if(p){avatar.src="portraits/"+p.file+".webp";avatar.alt=p.name+' 기본 외형'}
  wrapper.classList.toggle('on',c.checked);
  sum.textContent=c.skin||'스킨명 기록';
  skin.disabled=!p;
 }
 check.onchange=()=>{c.checked=check.checked;sync();refresh()};
 sel.onchange=()=>{
  c.id=sel.value===''?null:Number(sel.value);
  c.sure=false;c.reason=c.id==null?'직접 선택':'직접 수정';c.checked=c.id!=null;
  c.skin=skin.value='';c.skinEdited=true;sync();refresh();
 };
 c.wrapper=wrapper;c.info=info;c.check=check;c.sync=sync;
 sync();grid.append(wrapper);
}
function refresh(){
 const seen=new Set(),picked=new Set(),pending=work.filter(c=>!c.checked&&!c.sure);
 let duplicates=0,visible=0;
 for(const c of work){
  const exists=c.id!=null&&selected.has(c.id);
  const duplicate=c.id!=null&&seen.has(c.id);
  c.wrapper.hidden=review&&!(c.inReview||(!c.checked&&!c.sure));
  if(!c.wrapper.hidden)visible++;
  if(c.checked&&c.id!=null){
   if(exists||duplicate)duplicates++;
   if(!exists)picked.add(c.id);
   seen.add(c.id);
  }
  let label=c.partial?'잘림 · ':'';
  label+=c.reason;
  if(exists)label+=' · 보유 중';
  else if(duplicate)label+=' · 중복';
  else if(!c.sure&&!c.checked)label+=' · 확인';
  c.info.textContent=label;
  c.info.classList.toggle('review',!c.sure&&!c.checked);
 }
 for(const g of sections)g.head.hidden=g.cards.every(c=>c.wrapper.hidden);
 $('#scEmpty').hidden=!!visible;
 $('#scCount').textContent='신규 '+picked.size+'명'+(duplicates?' · 중복 '+duplicates+'건 제외':'');
 $('#scReview').textContent='확인 필요 '+pending.length;
 $('#scAll').textContent='전체 '+work.length;
 $('#scReview').setAttribute('aria-pressed',String(review));
 $('#scAll').setAttribute('aria-pressed',String(!review));
 $('#scApply').disabled=!picked.size&&!($('#scSave').checked&&work.some(c=>c.checked&&c.fp));
 $('#scApply').textContent=picked.size?picked.size+'명 추가':$('#scSave').checked?'외형 저장':'명단에 추가';
}
function filterReview(on){
 review=on;
 for(const c of work)c.inReview=on&&!c.checked&&!c.sure;
 refresh();$('#scScroll').scrollTop=0;
}
$('#scAll').onclick=()=>filterReview(false);
$('#scReview').onclick=()=>filterReview(true);
$('#scSave').onchange=refresh;
$('#scNone').onclick=()=>{for(const c of work)if(!c.wrapper.hidden){c.checked=false;c.sync()}refresh()};
$('#scClose').onclick=()=>dlg.close();
dlg.onclose=()=>{grid.replaceChildren();work=[];sections=[];$('#scSave').checked=false};
$('#scApply').onclick=()=>{
 const extra=new Set(),saveLooks=$('#scSave').checked;
 for(const c of work)if(c.checked&&Number.isInteger(c.id)){
  if(!selected.has(c.id)){selected.add(c.id);extra.add(c.id)}
  if(saveLooks)storeLook(c);
 }
 let saveNote='';
 if(saveLooks){
  cache=cache.slice(-480);
  try{localStorage.setItem(memoryKey,JSON.stringify(cache));saveNote=' 외형 '+cache.length+'개를 기억하고 있어.'}
  catch{saveNote=' 브라우저 저장이 차단돼 이번 화면에서만 기억해.'}
  memoryUI();
 }
 dlg.close();clearSearch();update(true);
 const msg=extra.size?'보유 사도 '+extra.size+'명을 추가했어.':'명단은 그대로야.';
 status.textContent=msg+saveNote;
 notify(msg,extra.size?()=>{for(const id of extra){selected.delete(id);locked.delete(id)}update(true);status.textContent='방금 추가한 사도를 뺐어.'}:null);
};
async function inspect(files){
 if(busy||dlg.open||!files.length)return;
 if(guide.open)guide.close();
 busy=true;browse.disabled=true;
 const visual=$('#scVisual').checked;
 try{
  if(!scanner){
   status.textContent='사도 비교 자료를 불러오는 중…';
   try{scanner=buildReader(await import('./scan-data.js?v=1'))}
   catch{status.textContent='비교 자료를 못 불러왔어. 연결을 확인하고 새로고침해 줘.';return}
  }
  sections=[];work=[];let missed=0;
  grid.replaceChildren();
  for(let i=0;i<files.length;i++){
   status.textContent=(i+1)+' / '+files.length+'장 · '+(visual?'사도 그림 비교 중…':'이름표와 그림 확인 중…');
   await new Promise(r=>setTimeout(r,20));
   let sheet;
   try{sheet=await findCards(files[i],i,visual)}catch{}
   if(!sheet){missed++;continue}
   sheet.no=i+1;sections.push(sheet);work.push(...sheet.cards);
  }
  if(!work.length){
   status.textContent='카드를 찾지 못했어. 위쪽 정렬 버튼과 한 줄 6명이 보이게 가로 화면 전체를 찍어 줘.';return;
  }
  scanner.useAppearances(work,cache);
  for(const g of sections){
   const sort={name:'가나다순',power:'전투력순',unknown:'정렬 미확인'}[g.mode];
   const source=visual?'그림만 비교':'이름표 '+g.cards.filter(c=>c.named!=null).length+'개 인식';
   const desc=g.no+'번째 · '+sort+' · '+g.cards.length+'장 · '+source;
   g.head=el('div','scGroup',desc);grid.append(g.head);
   g.cards.forEach(renderCard);
  }
  const missing=missed?' · '+missed+'장 읽기 실패':'';
  const output=sections.length+'장 · 카드 '+work.length+'개 · 미리 체크 '+work.filter(c=>c.checked).length+'개'+missing;
  $('#scTotal').textContent=output;
  status.textContent=missed?missed+'장은 인식하지 못했어. 가로 화면 전체를 찍어 줘.':'';
  filterReview(false);
  dlg.showModal();$('#scScroll').scrollTop=0;
 }catch{status.textContent='이미지를 읽는 중 문제가 생겼어. 한 장씩 다시 선택해 줘.'}
 finally{busy=false;browse.disabled=false}
}
browse.onclick=()=>input.click();
input.onchange=()=>{const files=Array.from(input.files);input.value='';inspect(files)};
browse.ondragover=e=>{e.preventDefault();browse.classList.add('scDrop')};
browse.ondragleave=()=>browse.classList.remove('scDrop');
browse.ondrop=e=>{e.preventDefault();browse.classList.remove('scDrop');inspect([...e.dataTransfer.files])};
document.addEventListener('paste',e=>{
 if(document.querySelector('dialog[open]'))return;
 const files=Array.from(e.clipboardData?.files||[]).filter(f=>f.type.startsWith('image/'));
 if(files.length){e.preventDefault();inspect(files)}
});

})();

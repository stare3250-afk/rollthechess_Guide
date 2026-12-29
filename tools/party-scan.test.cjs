'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..','party',name+'.js'),'utf8');
const scan=read('scan');
const reader=scan.slice(scan.indexOf('function buildReader('),scan.indexOf('const browse='));
const {pool,masks,cardReader,useAppearances}=vm.runInNewContext([
 read('apostles'),read('engine'),read('scan-data').replaceAll('export const ','const '),reader,
 '({pool,masks,...buildReader({masks,faces:[],signs:[]})})'
].join('\n'),{atob,btoa,Math,Array,Object,Map,Set,Float32Array,Uint8Array,Uint16Array});

// Render a row from the existing label masks. Never depend on a player's screenshot.
const W=1400,H=386,mid=W/2;
const names=['란','롤렛','비비','슈로','에르핀(왕도)','아멜리아(R41)'];
function row(headerWidth,visualOnly=false){
 const data=new Uint8ClampedArray(W*H*4).fill(255);
 function fill(left,top,w,h,value){
  for(let j=top;j<top+h;j++)data.fill(value,(j*W+left)*4,(j*W+left+w)*4);
 }
 fill(mid+473-headerWidth/2,113,headerWidth,18,25);
 for(const [i,name] of names.entries()){
  const [,w,mask]=masks.find(m=>m[0]===name),bytes=Buffer.from(mask,'base64');
  const x=mid-486+194*i-Math.floor(w/2);
  for(let j=0;j<18;j++)for(let k=0;k<w;k++){
   const ink=bytes[j*72+Math.floor((k+.5)*72/w)];
   fill(x+k,318+j,1,1,255-ink);
  }
 }
 // Leave the first character's two badges visible even in picture-only mode.
 for(const [y,color] of [[220,[80,182,72,255]],[259,[232,49,56,255]]]){
  for(let j=y-12;j<=y+12;j++)for(let x=mid-555-12;x<=mid-555+12;x++){
   data.set(color,(j*W+x)*4);
  }
 }
 return cardReader(data,W,H,mid,visualOnly);
}
for(const [width,mode] of [[48,'power'],[66,'name'],[0,'unknown']]){
 test('이름표를 정렬 버튼과 독립적으로 읽기 · '+mode,()=>{
  const result=row(width);
  assert.equal(result.mode,mode);
  assert.deepEqual(Array.from(result.cards,c=>c.checked&&pool[c.named]?.name),names);
 });
}
test('그림만 비교를 선택하면 이름표를 사용하지 않음',()=>{
 const result=row(48,true);
 assert.equal(result.cards.length,1);
 assert.ok(result.cards.every(c=>c.named==null&&!c.checked));
});

test('잘못 저장된 외형 때문에 확정된 이름이나 체크가 바뀌지 않음',()=>{
 const cards=row(48).cards;
 const target=cards.find(c=>pool[c.id].name==='롤렛');
 const other=pool.find(p=>p.name==='림(혼돈)');
 assert.ok(target.fp&&other);
 useAppearances(cards,[{id:other.id,fp:target.fp,skin:'다른 스킨'}]);
 assert.equal(target.skin,undefined);
 assert.deepEqual(Array.from(cards,c=>c.checked&&pool[c.id].name),names);
 useAppearances(cards,[{id:target.id,fp:target.fp,skin:'내 스킨'}]);
 assert.equal(target.skin,'내 스킨');
});

test('함께 올린 다른 사진은 수동 후보만 제안하고 판독 결과를 바꾸지 않음',()=>{
 const [a,b]=row(48).cards.slice(1,3);
 const pending={...a,named:null,sure:false,checked:false};
 const alt={...b,fp:a.fp};
 useAppearances([pending,alt],[]);
 assert.equal(pending.suggestion.id,alt.id);
 assert.equal(pending.id,a.id);
 assert.equal(pending.checked,false);
 assert.equal(alt.checked,true);
});

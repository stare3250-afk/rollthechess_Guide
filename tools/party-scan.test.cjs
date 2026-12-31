'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..','party',name+'.js'),'utf8');
const scan=read('scan');
const reader=scan.slice(scan.indexOf('function buildReader('),scan.indexOf('const browse='));
const {pool,masks,cardReader,useAppearances,mergeDuplicates,rememberAdded,matchRoster,reviewKind}=vm.runInNewContext([
 read('apostles'),read('engine'),read('scan-data').replaceAll('export const ','const '),reader,
 '({pool,masks,...buildReader({masks,faces:[],signs:[]})})'
].join('\n'),{atob,btoa,Math,Array,Object,Map,Set,Float32Array,Uint8Array,Uint16Array});

// Render a row from the existing label masks. Never depend on a player's screenshot.
const W=1400,H=386,mid=W/2;
const names=['란','롤렛','비비','슈로','에르핀(왕도)','아멜리아(R41)'];
function row(headerWidth,visualOnly=false,labels=names){
 const data=new Uint8ClampedArray(W*H*4).fill(255);
 function fill(left,top,w,h,value){
  for(let j=top;j<top+h;j++)data.fill(value,(j*W+left)*4,(j*W+left+w)*4);
 }
 fill(mid+473-headerWidth/2,113,headerWidth,18,25);
 for(const [i,name] of labels.entries()){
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
test('아르엘 이름표를 기존 사도와 함께 인식한다',()=>{
 const labels=[...names.slice(0,-1),'아르엘'];
 const result=row(66,false,labels);
 assert.deepEqual(Array.from(result.cards,c=>c.checked&&pool[c.named]?.name),labels);
});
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

// A synthetic portrait with ten RGB samples per row. No user images needed.
function portrait(offset=0,rows=11){
 return Buffer.from(Array.from({length:30*rows},(_,i)=>40+(Math.floor(i/3)%2)*130+offset)).toString('base64');
}
const full={sheet:1,position:8,id:0,named:0,attr:{},checked:true,sure:true,sim:.8,gap:.2,fp:portrait()};
const cut={sheet:2,position:16,id:null,named:null,attr:{},checked:false,sure:false,partial:true,fp:portrait(5)};

test('잘린 카드와 겹치면 업로드 순서와 관계없이 가장 선명한 이름표 한 장만 유지',()=>{
 const dim={...full,sheet:3,sim:.6};
 for(const cards of [[cut,dim,full],[full,cut,dim],[dim,full,cut]]){
  const result=mergeDuplicates(cards);
  assert.equal(result.length,1);
  assert.equal(result[0],full);
 }
});
test('위쪽과 아래쪽이 서로 다른 사진에서 잘려도 겹치는 초상화로 비교',()=>{
 const top={...full,fp:'',overlap:portrait(1,7)};
 const bottom={...cut,fp:portrait(24),shifts:[portrait(3)]};
 assert.deepEqual(Array.from(mergeDuplicates([bottom,top])),[top]);
});
test('같은 파일의 미인식 카드도 한 번만 표시하고 한 사진 안의 다른 칸은 유지',()=>{
 const a={...cut,source:'same',fp:''};
 const b={...a,sheet:3},other={...b,position:17};
 assert.deepEqual(Array.from(mergeDuplicates([a,b,other])),[a,other]);
 assert.equal(mergeDuplicates([full,{...cut,sheet:1}]).length,2);
});
test('후보 이름만 같거나 확정 이름이 다르거나 둘 이상과 비슷하면 숨기지 않음',()=>{
 const other={...full,sheet:3,id:1,named:1,fp:portrait(6)};
 assert.equal(mergeDuplicates([full,{...cut,id:0,photoId:0,fp:portrait(40)}]).length,2);
 assert.equal(mergeDuplicates([full,other]).length,2);
 assert.equal(mergeDuplicates([full,other,cut]).length,3);
 assert.equal(mergeDuplicates([full,{...cut,fp:portrait(0,3)}]).length,2);
});

test('한 장씩 올려도 명단에 있는 후보는 확인 필요에서 제외하고 빼면 복원',()=>{
 const roster=new Set([0]),candidate={...cut,id:0};
 assert.equal(reviewKind(candidate,roster),'owned');
 assert.equal(reviewKind(full,roster),'owned');
 assert.equal(reviewKind({...cut,id:1},roster),'review');
 roster.clear();
 assert.equal(reviewKind(candidate,roster),'review');
 assert.equal(reviewKind(full,roster),'picked');
});
test('앞서 추가한 초상화와 일치하면 이름이 잘려도 다시 확인하거나 자동 추가하지 않음',()=>{
 const roster=new Set([0]),confirmed=new Map();
 rememberAdded(confirmed,full);
 const cards=[{...cut},{...cut,id:2},{...full,id:3,named:3}];
 matchRoster(cards,confirmed,roster);
 assert.deepEqual(cards.map(c=>reviewKind(c,roster)),['owned','owned','picked']);
 assert.deepEqual(cards.map(c=>c.checked),[false,false,true]);
 assert.equal(cards[2].id,3);
 const unowned={...cut};
 matchRoster([unowned],confirmed,new Set());
 assert.equal(reviewKind(unowned,roster),'missing');
});
test('앞서 추가한 두 사도와 비슷한 잘린 사진은 숨기지 않음',()=>{
 const roster=new Set([0,1]),confirmed=new Map(),candidate={...cut,id:2};
 rememberAdded(confirmed,full);
 rememberAdded(confirmed,{...full,id:1,fp:portrait(7)});
 matchRoster([candidate],confirmed,roster);
 assert.equal(reviewKind(candidate,roster),'review');
});

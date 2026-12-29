'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const learn=require('../party/learn.js');
const {readReport,compile,pool}=require('./party-learn.cjs');
const gap=pool.find(p=>p.name==='가비아'),other=pool.find(p=>p.name==='나이아');
const fp=Buffer.from(Array.from({length:330},(_,i)=>i*59%241)).toString('base64');
const code=learn.feature(fp);
const card=()=>({id:gap.id,rank:[gap.id],attr:{trait:gap.trait,role:gap.role,lane:gap.lane},fp,skin:'do not publish',initialId:other.id,edited:true,checked:true});
function issue(id,name=gap.name,signature=code){
 return {title:learn.title,state:'open',user:{id,type:'User'},body:'RTC-1\n'+name+'|132|'+signature};
}
const agreed=[1,2,3].map(id=>issue(id));
test('제보는 직접 변경하고 체크한 이름과 검증용 숫자만 포함',()=>{
 const c=card();
 for(const change of [{edited:false},{checked:false},{initialId:c.id},{attr:{trait:'순수'}},{fp:''},{attr:{...c.attr,lane:'후열'}}]){
  assert.equal(learn.drafts([{...c,...change}],pool).length,0);
 }
 const url=new URL(learn.drafts([c,c],pool)[0].url);
 assert.equal(url.origin,'https://github.com');
 assert.equal(url.searchParams.get('body'),issue(1).body);
 assert.equal(url.searchParams.get('title'),learn.title);
 assert.ok(!url.href.includes(fp)&&!url.href.includes('publish'));
 assert.notEqual(code,null);
});
test('닫힌 제보, 잘못된 속성, 봇, PR, 텍스트 삽입을 거름',()=>{
 for(const change of [{state:'closed'},{pull_request:{}},{user:{type:'Bot',id:1}},{title:'x'},
  {body:'RTC-1\n란|132|'+code},{body:issue(1).body+'|x'},{body:issue(1).body+'<script>'}]){
  assert.equal(readReport({...issue(1),...change}).length,0);
 }
});
test('계정당 한 표, 최소 3개 계정, 90% 이상만 반영하고 철회하면 다시 제외',()=>{
 assert.equal(compile([issue(1),issue(1),issue(2)]).samples.length,0);
 assert.equal(compile(agreed).samples.length,1);
 assert.equal(compile([...agreed,issue(4,other.name)]).samples.length,0);
 assert.equal(compile([...agreed,issue(3,other.name)]).samples.length,0);
 const votes=Array.from({length:9},(_,i)=>issue(i+1));
 assert.deepEqual(compile([...votes,issue(10,other.name)]),{version:1,samples:[[gap.name,code]]});
 assert.equal(compile([issue(1),issue(2),{...issue(3),state:'closed'}]).samples.length,0);
});
test('유사한 코드도 합산하고 이름표·충돌·잘림·모호한 매칭을 보호',()=>{
 const near=code.slice(0,46)+(code.endsWith('00')?'11':'00');
 const index=compile([...agreed.slice(0,2),issue(3,gap.name,near)]);
 const scan={...card(),edited:false,checked:false,id:other.id};
 const list=[scan,{...scan,partial:true},{...scan,sure:true},{...scan,conflict:true},{...scan,named:other.id},{...scan,iconId:other.id}];
 learn.apply(list,index,pool);
 assert.deepEqual(list.map(c=>c.id),[gap.id,gap.id,other.id,other.id,other.id,other.id]);
 assert.equal(scan.checked,true);
 assert.equal(list[1].checked,false);
 assert.equal(learn.drafts(list,pool).length,0);
 const unsure={...card(),checked:false,id:null};
 learn.apply([unsure],{version:1,samples:[[gap.name,code],[other.name,near]]},pool);
 assert.equal(unsure.id,null);
});

'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const learn=require('../party/learn.js');
const pool=vm.runInNewContext(['apostles','engine'].map(f=>fs.readFileSync(path.join(__dirname,'../party',f+'.js'),'utf8')).join('\n')+'\npool');
const roster=new Map(pool.map(p=>[p.name,p]));
function readReport(issue){
 if(issue.title!==learn.title||issue.state!=='open'||issue.pull_request||issue.user?.type!=='User'||
    !Number.isSafeInteger(issue.user.id)||issue.user.id<1||typeof issue.body!=='string'||issue.body.length>1400)return [];
 const [version,...lines]=issue.body.trim().split(/\r?\n/);
 if(version!=='RTC-1'||lines.length>8)return [];
 const valid=[];
 for(const line of lines){
  const fields=line.split('|'),[name,badges,code]=fields;
  if(fields.length!==3||!learn.valid(code)||!learn.compatible(roster.get(name),badges))continue;
  valid.push({name,code,account:issue.user.id});
 }
 return valid;
}
// Rebuild from open reports. A retracted or edited vote cannot survive a rebuild.
// Each group stays close to its seed. Do not chain together distant portraits.
function compile(issues){
 const groups=[],perUser=new Map();
 for(const issue of issues){
  for(const vote of readReport(issue)){
   const {account,code}=vote;
   if((perUser.get(account)||0)>=200)continue;
   perUser.set(account,(perUser.get(account)||0)+1);
   let group=null,min=23;
   for(const g of groups){
    const d=learn.distance(g.seed,code,min);
    if(d<min){group=g;min=d}
   }
   if(!group){group={seed:code,votes:new Map()};groups.push(group)}
   group.votes.set(account,vote);
  }
 }
 const samples=[];
 for(const {votes} of groups){
  if(votes.size<3)continue;
  const count=new Map();
  for(const {name} of votes.values())count.set(name,(count.get(name)||0)+1);
  const [winner,total]=[...count].sort((a,b)=>b[1]-a[1])[0];
  if(total<3||total*10<votes.size*9)continue;
  // Publish the majority bit in each position. No handles or vote histories.
  const data=[...votes.values()].filter(v=>v.name===winner);
  let code='';
  for(let i=0;i<48;i++){
   const digits=data.map(v=>parseInt(v.code[i],16));
   let nibble=0;
   for(const mask of [1,2,4,8]){
    const n=digits.reduce((a,b)=>a+Number(!!(b&mask)),0);
    if(n*2>total||(n*2===total&&(digits[0]&mask)))nibble|=mask;
   }
   code+=nibble.toString(16);
  }
  if(learn.valid(code))samples.push([winner,code]);
 }
 if(samples.length>1200)throw Error('Too many learned samples');
 return {version:1,samples:samples.sort()};
}
async function collect(){
 const results=[];
 for(let page=1;page<=30;page++){
  const response=await fetch('https://api.github.com/repos/stare3250-afk/rollthechess_Guide/issues?state=open&sort=created&direction=asc&per_page=100&page='+page,{
   headers:{Authorization:'Bearer '+process.env.GH_TOKEN,Accept:'application/vnd.github+json'},
   signal:AbortSignal.timeout(20000),redirect:'error'
  });
  if(!response.ok)throw Error('Issue list HTTP '+response.status);
  const batch=await response.json();
  if(!Array.isArray(batch))throw Error('Invalid issue response');
  for(const i of batch)if(i.title===learn.title&&i.body?.length<=1400)results.push({title:i.title,state:i.state,pull_request:!!i.pull_request,user:{id:i.user?.id,type:i.user?.type},body:i.body});
  if(batch.length<100)return compile(results);
 }
 throw Error('Report limit reached, keep last valid index');
}
module.exports={readReport,compile,pool};
if(require.main===module)collect().then(index=>{
 fs.writeFileSync(process.argv[2],JSON.stringify(index)+'\n');
 console.log('공동학습 확정 외형 '+index.samples.length+'개');
}).catch(error=>{console.error(error.message);process.exitCode=1});

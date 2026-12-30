'use strict';
// Feed this the actual guide-tab rows, including rows below already known IDs.
// Never infer posts from gaps in the gallery-wide sequence.
const fs=require('node:fs');
const path=require('node:path');
const {parse,linkKey}=require('./catalog.cjs');
const prefix='dc/rollthechess/';

// Retain the actual row order. An old ID can reappear at the top after a
// bump. The caller must compare its visible contents with the saved post.
function review(data,ignored,rows){
  if(!Array.isArray(rows)||!rows.length)throw Error('공략 탭에서 확인한 글번호 또는 원문 주소가 필요합니다.');
  const registered=new Set([data.guides,data.bosses,data.chapters,data.letters,
    Object.values(data.pveInfo||{}),data.official].flat().map(g=>linkKey(g.url)));
  const reserved=new Set([...(data.held||[]),...(data.legacyBosses||[])].map(g=>linkKey(g.url)));
  for(const no of ignored)reserved.add(prefix+no);
  const result={missing:[],recheck:[],reserved:[]},seen=new Set();
  for(const row of rows){
    const value=String(row).trim();
    const key=/^\d+$/.test(value)?prefix+value:linkKey(value);
    const no=key.slice(prefix.length);
    if(!key.startsWith(prefix)||!/^[1-9]\d*$/.test(no)||!Number.isSafeInteger(Number(no))){
      throw Error('트릭컬 갤러리 글번호 확인 필요');
    }
    if(seen.has(no))continue;
    seen.add(no);
    const target=reserved.has(key)?result.reserved:registered.has(key)?result.recheck:result.missing;
    target.push(no);
  }
  return result;
}
function missing(data,ignored,rows){
  return review(data,ignored,rows).missing.sort((a,b)=>Number(b)-Number(a));
}

if(require.main===module){
  try{
    const data=parse(fs.readFileSync(path.join(__dirname,'..','catalog.js'),'utf8'));
    const ignored=JSON.parse(fs.readFileSync(path.join(__dirname,'dc-exclude.json'),'utf8'));
    const all=process.argv[2]==='--review';
    const result=all?review(data,ignored,process.argv.slice(3)):missing(data,ignored,process.argv.slice(2));
    console.log(JSON.stringify(result));
  }catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={missing,review};

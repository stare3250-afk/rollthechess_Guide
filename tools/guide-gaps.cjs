'use strict';
// Feed this the actual guide-tab rows, including rows below already known IDs.
// Never infer posts from gaps in the gallery-wide sequence.
const fs=require('node:fs');
const path=require('node:path');
const {parse,linkKey}=require('./catalog.cjs');
const prefix='dc/rollthechess/';

function missing(data,ignored,rows){
  if(!Array.isArray(rows)||!rows.length)throw Error('공략 탭에서 확인한 글번호 또는 원문 주소가 필요합니다.');
  const known=new Set(ignored.map(no=>prefix+no));
  for(const group of [data.guides,data.bosses,data.chapters,data.letters,data.held||[],
      data.legacyBosses||[],Object.values(data.pveInfo||{}),data.official]){
    for(const entry of group)known.add(linkKey(entry.url));
  }
  const unseen=new Set();
  for(const row of rows){
    const value=String(row).trim();
    const key=/^\d+$/.test(value)?prefix+value:linkKey(value);
    const no=key.slice(prefix.length);
    if(!key.startsWith(prefix)||!/^[1-9]\d*$/.test(no)||!Number.isSafeInteger(Number(no))){
      throw Error('트릭컬 갤러리 글번호 확인 필요');
    }
    if(!known.has(key))unseen.add(no);
  }
  return [...unseen].sort((a,b)=>Number(b)-Number(a));
}

if(require.main===module){
  try{
    const data=parse(fs.readFileSync(path.join(__dirname,'..','catalog.js'),'utf8'));
    const ignored=JSON.parse(fs.readFileSync(path.join(__dirname,'dc-exclude.json'),'utf8'));
    console.log(JSON.stringify(missing(data,ignored,process.argv.slice(2))));
  }catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={missing};

'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {setTimeout:wait} = require('node:timers/promises');
const origin = 'https://trickcalrecord.pages.dev';
const route = /^\/(clash\/v1|clash\/v2|frontier)\/\d+$/;
const namePattern = /^[가-힣a-zA-Z0-9.·() _-]{1,36}$/u;
const dates = /(\d{4}-\d\d-\d\d)\s*~\s*(\d{4}-\d\d-\d\d)/;
const tidy = s => s.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);

function latest(links,today) {
  const modes = new Set(), list = [];
  for (const {path,text} of links) {
    const mode = route.exec(path)?.[1], period = dates.exec(text);
    if (!mode || !period) continue;
    const [,start,end] = period;
    assert(start<=end && Number.isFinite(Date.parse(end)), '잘못된 집계 기간');
    modes.add(mode);
    if(end<=today) list.push({path,start,end});
  }
  assert.equal(modes.size,3,'대충돌·대충돌 2.0·프론티어 중 누락된 목록이 있습니다.');
  assert(list.length,'종료된 집계가 없습니다.');
  return list.sort((a,b)=>b.end.localeCompare(a.end)||b.start.localeCompare(a.start))[0];
}
function stats(info,text) {
  const lines=tidy(text);
  const period=lines.indexOf('기간'), stage=lines.indexOf('최고단계');
  const rank=lines.indexOf('사도 종합'), comp=lines.indexOf('인기 조합',rank);
  assert(period>=2 && stage>period && rank>stage && comp>rank,'집계 구조 확인 필요');
  const title=lines[period-2].replace(/\s*집계$/,'').replace(/시즌(\d+)/,'시즌 $1');
  const boss=lines[period-1],level=lines[stage+1];
  assert(/^(차원 대충돌|엘리아스 프론티어).*시즌 \d+/.test(title)&&boss&&level,'시즌 정보 누락');
  assert.deepEqual(dates.exec(lines[period+1])?.slice(1),[info.start,info.end]);
  assert.equal(lines[comp+1].replace(/\s/g,''),'1~100위');
  const team=lines.slice(comp+2,comp+11);
  assert(team.length===9 && team.every(n=>namePattern.test(n)) && new Set(team).size===9,'9인 조합 확인 필요');
  assert.equal(lines[comp+11].replace(/\s/g,''),'101~200위');
  const picks=new Map();
  // First percentage is the pick rate. The second may be a change or a team share.
  for(let i=rank+1;i<comp-2;i++) {
    const [name,count,pct]=lines.slice(i,i+3);
    if(!namePattern.test(name)||!(/^\d+$/.test(count))||!(/^\d+(?:\.\d+)?%$/.test(pct)))continue;
    const rate=parseFloat(pct);
    if(+count>300 || +count<1 || Math.abs(100*count/300-rate)>.051)continue;
    if(!picks.has(name))picks.set(name,{name,rate});
  }
  const top=[...picks.values()].sort((a,b)=>b.rate-a.rate).slice(0,3);
  assert(top.length===3 && team.every(n=>picks.has(n)), '상위 300명 집계가 불완전합니다.');
  // Keep stored rows front-first for existing data and caches. The card controls display order.
  return {...info,title,boss,level,top,rows:[team.slice(6),team.slice(3,6),team.slice(0,3)]};
}

async function scrape(page) {
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>['/clash/v1/','/clash/v2/','/frontier/'].every(p=>
    [...document.links].some(a=>a.pathname.startsWith(p)&&a.innerText.includes('~'))));
  const links=await page.evaluate(()=>[...document.links].filter(a=>a.origin===location.origin)
    .map(a=>({path:a.pathname,text:a.innerText})));
  const today = new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  const item=latest(links,today);
  console.log('최근 종료 시즌',item);
  await page.goto(origin+item.path,{waitUntil:'domcontentloaded'});
  await page.getByText('인기 조합',{exact:true}).first().waitFor({state:'attached'});
  const data=stats(item,await page.locator('body').innerText());
  console.log(data.title,data.boss,data.level,JSON.stringify(data.top),JSON.stringify(data.rows));
  const sources=await page.evaluate(()=>[...document.images].map(i=>i.currentSrc||i.src));
  const urls=new Map();
  for(const address of sources) {
    if(!address.startsWith(origin+'/images/character/'))continue;
    const filename=decodeURIComponent(new URL(address).pathname.split('/').pop());
    if(filename.endsWith('.webp'))urls.set(filename.slice(0,-5),address);
  }
  // Only accept the original portraits used on the source page, never substitute other variants.
  const portraits={};
  for(const name of new Set([...data.top.map(x=>x.name),...data.rows.flat()])) {
    const src=urls.get(name);
    if(!src)continue;
    const res=await page.request.get(src,{maxRedirects:0,timeout:12000});
    const bytes=await res.body();
    assert(res.ok()&&bytes.length<350000&&bytes.toString('ascii',0,4)==='RIFF'&&
      bytes.toString('ascii',8,12)==='WEBP','초상화 확인 실패 '+name);
    portraits[name]=bytes.toString('base64');
  }
  assert(data.rows.flat().every(name=>portraits[name]),'인기 조합 원본 초상화 누락');
  return {...data,portraits};
}

function check(oldData,data){
  assert(data.end>=oldData.end,'레코드에 이전 시즌만 표시되어 마지막 정상 집계를 유지합니다.');
}
async function run(file) {
  assert(file,'출력 파일을 지정하세요.');
  const {chromium}=require('playwright-core');
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const page=await browser.newPage({locale:'ko-KR',timezoneId:'Asia/Seoul',viewport:{width:1280,height:950}});
    page.setDefaultTimeout(25000);
    await page.route('**/*',r=>['image','media','font'].includes(r.request().resourceType())?r.abort():r.continue());
    for(let i=1;i<=3;i++){
      try{
        const data=await scrape(page);
        fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
        return;
      }catch(e){
        if(i===3)throw e;
        console.warn(e.message);
        await wait(2500*i);
      }
    }
  } finally {await browser.close();}
}
if(require.main===module){
  if(process.argv[2]==='--check')check(...process.argv.slice(3).map(file=>JSON.parse(fs.readFileSync(file,'utf8'))));
  else run(process.argv[2]).catch(err=>{console.error(err);process.exitCode=1;});
}
module.exports={latest,stats,check};

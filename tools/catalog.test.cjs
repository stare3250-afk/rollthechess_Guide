'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {parse,validate,compare,add,linkKey}=require('./catalog.cjs');
const src=fs.readFileSync(path.resolve(__dirname,'../catalog.js'),'utf8');
const data=parse(src);
const before=validate(data);
if(data.held?.length){
  const active=structuredClone(data);
  const {reviewNote,...restored}=active.held.shift();
  assert.ok(reviewNote);
  assert.throws(()=>compare(data,active));
  active.guides.push(restored);
  validate(active);
  compare(data,active);
  compare(active,data);
  for(const changes of [{id:'macro'},{url:data.guides[0].url},{reviewNote:''},{parent:'missing'}]){
    const copy=structuredClone(data);
    Object.assign(copy.held[0],changes);
    assert.throws(()=>validate(copy));
  }
}
const fake={id:'example-test',audience:'advanced',title:'테스트',summary:'검수용 예시',topics:['battle','hero'],tags:'테스트',url:'https://gall.dcinside.com/rollthechess/999999999',section:'battle'};
const next=parse(add(src,JSON.stringify(fake)));
assert.equal(next.guides.length,data.guides.length+1);
assert.equal(validate(next).length,before.length+1);
assert.deepEqual(validate(next).slice(0,14),before.slice(0,14));
for(const changes of [
  {url:'https://example.org/news'},{url:'https://game.naver.com/lounge/Trickcal/board/detail/8444408'},
  {url:'https://gall.dcinside.com/other/999999999'},{id:'starter-tips'},
  {audience:undefined},{audience:'expert'},{audience:['newbie','advanced']},
  {url:'https://m.dcinside.com/board/rollthechess/2569557?page=2'},
  {url:'https://gall.dcinside.com/rollthechess/2569557'},
  {url:'https://gall.dcinside.com/mgallery/board/view/?page=3&no=2569557&id=rollthechess'},
  {url:'javascript:void(0)'},{id:'macro'},{topics:['none']},{topics:['hero','hero']},
  {added:'2026-02-29'},{added:'2026.12.30'},{added:123},{date:'2026.02.29'},{date:'2026-12-28'},{date:123},
  {section:'bad'},{checked:'2025-02-30'},{no:15},{title:''},{imageX:50},{imageX:101}
])assert.throws(()=>add(src,JSON.stringify({...fake,...changes})));
for(const mutate of [
  a=>a.retired.push(a.guides.pop().id),a=>a.retired.pop(),
  a=>a.guides.pop(), a=>a.official.pop(), a=>a.letters.pop(), a=>a.chapters.pop(), a=>a.bosses.pop(),a=>a.legacyBosses.pop(), a=>a.guides[0].url='https://example.org/',
  a=>a.guides.find(g=>g.id==='adventure-4057067').added='2026-12-31',
  a=>a.guides[0].id='renamed',a=>a.guides[0].no=2,a=>delete a.guides[0].imageX
]){
  const a=parse(src);
  mutate(a);
  assert.throws(()=>compare(data,a));
}
for(const mutate of [
  a=>a.studyUpdates.board.lead='missing',a=>a.studyUpdates.board.refs=['missing'],a=>a.studyUpdates.board.refs=['board'],
  a=>a.studyUpdates.board.lead='pick',a=>a.studyUpdates.board.refs=['food-web'],a=>a.studyUpdates.board.refs=['starter-tips'],
  a=>a.guides.find(g=>g.id==='food-web').url='https://example.org/',a=>a.retired.push('board'),
  a=>a.indexGroups[0].rows[0][2]='#topic/none',a=>a.indexGroups[0].picture='missing',
  a=>delete a.contentCover,a=>a.contentCover.cover='pickups/missing.jpg',
  a=>a.contentMenus[0].ids.pop(),a=>a.contentMenus[1].ids.push('upgrade'),
  a=>a.contentMenus[0].ids.push('rank'),a=>a.contentMenus[1].id='garden',
  a=>a.guides.find(g=>g.id==='garden').audience='newbie',
  a=>a.guides.find(g=>g.id==='frontier').audience='advanced',
  a=>a.guides.find(g=>g.id==='spell').audience='newbie',
  a=>a.guides.find(g=>g.id==='rank').archiveGroup='event',
  a=>a.guides.find(g=>g.id==='rank').theaterYear=3,
  a=>a.guides.find(g=>g.archiveGroup==='theater').theaterYear=0,
  a=>a.guides.find(g=>g.archiveGroup==='theater').theaterYear='4',
  a=>a.guides.find(g=>g.id==='rank').audience='external',
  a=>a.indexGroups[0].rows[0][3]='missing',a=>a.guides[0].imageX=-1,
  a=>a.bosses[0].imageX=101,a=>a.letters[0].imageX=-1,a=>a.chapters[0].imageX=50,
  a=>a.indexGroups[1].id='common',a=>a.indexGroups[1].rows[0][2]='#topic/build/newbie',
  a=>a.indexGroups[0].cover='missing',a=>a.indexGroups[0].cover=a.indexGroups[1].cover,
  a=>a.indexGroups[2].rows[0][2]='#topic/money/common',a=>a.indexGroups[0].rows[0][2]='abyss',
  a=>a.shortcuts[0][0]='missing',a=>a.letters[0].id=a.guides[0].id,
  a=>a.guides.find(g=>g.inline).inline=['리세 추천'],
  a=>a.guides.find(g=>g.id==='recommend').parent='macro',
  a=>a.guides.find(g=>g.id==='macro-helper').parent='pick',
  a=>a.pveMenus.clash[0].art='missing',a=>a.pveMenus.frontier[1].art=a.pveMenus.clash[1].art,
  a=>delete a.archiveCover,a=>delete a.archiveGroups,
  a=>delete a.guides.find(g=>g.audience==='archive').archiveGroup,
  a=>a.guides.find(g=>g.id==='adventure-4054929').archiveGroup='missing',
  a=>delete a.pveCover,a=>a.pveMenus.frontier[0].ids.pop(),a=>a.pveMenus.frontier[1].ids.push('pve-4041280'),
  a=>a.pveMenus.clash[0].ids.push('missing'),a=>a.pveMenus.frontier[1].id='common',
  a=>a.pveMenus.clash.push(a.pveMenus.frontier.pop()),a=>a.pveMenus.frontier.shift(),
  a=>a.bosses[0].steps=[],a=>a.bosses[0].author="",a=>a.pveInfo.spell.date="2025.02.29",a=>a.pveInfo.spell.url=a.guides[0].url,a=>delete a.pveInfo.spell,
  a=>a.guides.find(g=>g.id==='spell').date='2026.01.01',
  a=>a.pveMenus.frontier[2].ids=[],a=>a.bosses[0].date='2026.02.30',a=>a.bosses[0].id='pve-2',
  a=>a.bosses[0].url=a.guides[0].url,a=>a.bosses[0].tags='',
  a=>a.chapters[0].url=a.letters[0].url,a=>a.guides.find(g=>g.parent).parent='missing',
  a=>a.guides.reverse(),a=>a.guides[0].no=13,
  a=>a.suggestions[0]='missing',a=>a.suggestions[0]=a.suggestions[1],a=>a.indexGroups[0].caption=''
]){
  const a=parse(src);
  mutate(a);
  assert.throws(()=>validate(a));
}
assert.notEqual(linkKey('https://gall.dcinside.com/other/2569557'),linkKey(data.guides[0].url));
const moved=structuredClone(data);
moved.guides.find(g=>g.id==='pick').url='https://mediate1082.github.io/Trickal-Revive-Skill-Guide-Beta-0.8/';
compare(moved,data);
assert.throws(()=>compare(data,moved));
assert.equal(linkKey('https://youtube.com/shorts/ttbfX7RK1TQ?si=q'),linkKey('https://www.youtube.com/watch?v=ttbfX7RK1TQ'));
assert.equal(linkKey('https://youtu.be/6lXwCqBJGIg?t=487&si=x'),linkKey('https://www.youtube.com/watch?v=6lXwCqBJGIg&t=487s'));
assert.notEqual(linkKey('https://youtu.be/6lXwCqBJGIg?t=487'),linkKey('https://youtu.be/6lXwCqBJGIg?t=488'));
console.log('자료 추가, 링크 중복, 목차 연결, 누락, 번호 회귀 검사 통과');

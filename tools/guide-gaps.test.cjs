'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {missing,review}=require('./guide-gaps.cjs');

const post=no=>({url:'https://gall.dcinside.com/rollthechess/'+no});
const data={
  guides:[post(4049299)],bosses:[post(4053177)],letters:[post(4054942)],
  chapters:[post(100)],held:[post(101)],legacyBosses:[post(102)],
  pveInfo:{shared:post(103)},official:[{url:'https://example.org/'}]
};
test('등록된 글보다 아래쪽에 있는 더 작은 번호도 대조하고 중복 URL을 합친다',()=>{
  const rows=[4049299,4055467,4053177,4054942,4054929,4049200,
    'https://m.dcinside.com/board/rollthechess/4054929',
    'https://gall.dcinside.com/mgallery/board/view/?id=rollthechess&no=4055467&page=1',
    'https://gall.dcinside.com/rollthechess/4054942'];
  const todo=missing(data,[],rows);
  assert.deepEqual(todo,['4055467','4054929','4049200']);
  const next={...data,guides:data.guides.concat(todo.map(post))};
  assert.deepEqual(missing(next,[],rows),[]);
});
test('연재·보류·이전 글·공유 글과 수집 제외 번호는 자동 등록하지 않는다',()=>{
  assert.deepEqual(missing(data,['104'],[100,101,102,103,104,105]),['105']);
});
test('조회 실패나 다른 갤러리 주소를 신규 글 없음으로 처리하지 않는다',()=>{
  for(const rows of [[],[''],['0'],['글번호'],['https://m.dcinside.com/board/other/4055467']]){
    assert.throws(()=>missing(data,[],rows));
  }
});
test('끌올된 글은 실제 노출 순서대로 재검토하며 영구 제외나 신규 등록과 분리한다',()=>{
  const rows=[100,4049299,4057067,101,4053177,109,'https://m.dcinside.com/board/rollthechess/100',104];
  assert.deepEqual(review(data,['104'],rows),{
    missing:['4057067','109'],recheck:['100','4049299','4053177'],reserved:['101','104']
  });
  assert.throws(()=>review(data,[],[]));
});

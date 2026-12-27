'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const script=fs.readFileSync(path.resolve(__dirname,'../effects.js'),'utf8');

function setup(){
  const events=()=>({addEventListener(name,fn){this[name]=fn;}});
  const toggle={...events(),setAttribute(){}};
  const document={...events(),getElementById:()=>toggle};
  const starts=[],stops=[];
  class Context {
    state='running';
    currentTime=1;
    decodeAudioData(){return {};}
    createBufferSource(){
      return {connect:node=>node,start:t=>starts.push(t),stop:t=>stops.push(t)};
    }
    createGain(){
      return {connect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}};
    }
  }
  const window={...events(),AudioContext:Context,getSelection:()=>({isCollapsed:false})};
  vm.runInNewContext(script,{window,document,localStorage:{getItem(){},setItem(){}},
    fetch:async()=>({ok:true,arrayBuffer:()=>new ArrayBuffer(1)})});
  const click=(pointerType,detail=1,selected=false)=>document.click({
    isTrusted:true,button:0,pointerType,detail,
    target:{closest:()=>selected?null:{matches:()=>false}}
  });
  return {starts,stops,click,toggle};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('PC 연타는 첫 로드 중에도 각각 재생하고 음소거 시 함께 정지',async()=>{
  const {starts,stops,click,toggle}=setup();
  for(let n=1;n<=5;n++)click('mouse',n);
  await settle();
  assert.equal(starts.length,5);
  assert.ok(starts.every((t,i)=>i===0||t>starts[i-1]));
  assert.equal(stops.length,0);
  toggle.click({pointerType:'mouse'});
  click('mouse');
  assert.equal(starts.length,5);
  assert.equal(stops.length,5);
});

test('텍스트 드래그는 무음, 더블 클릭으로 생긴 선택은 재생',async()=>{
  const {starts,click}=setup();
  click('mouse',1,true);
  click('mouse',2,true);
  click('mouse',3,true);
  await settle();
  assert.equal(starts.length,2);
});

test('터치는 이전 재생을 끊고 한 번에 하나만 재생',async()=>{
  const {starts,stops,click}=setup();
  click('touch');
  await settle();
  click('touch',2);
  assert.equal(starts.length,2);
  assert.equal(stops.length,1);
});

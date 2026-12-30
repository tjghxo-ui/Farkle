const test=require('node:test');
const assert=require('node:assert/strict');
const AI=require('../dist/ai.js');

function context(values,extra={}){
 return {
  dice:values.map(value=>({value,type:'bone'})),
  deck:Array(6).fill('bone'),
  badge:'forgery',
  used:false,
  armed:null,
  mine:0,
  theirs:0,
  points:0,
  target:5000,
  reply:false,
  ...extra
 };
}

const npc={skill:5,style:'calculated'};

test('AI uses forgery to complete three fives',()=>{
 const c=context([2,5,5]);
 const d=AI.decide(npc,c);
 assert.equal(d.action,'copy-face');
 assert.equal(d.index,0);
 assert.equal(c.dice[d.source].value,5);
});

test('AI cannot reuse forgery',()=>{
 const d=AI.decide(npc,context([2,5,5],{used:true}));
 assert.notEqual(d.action,'copy-face');
});

test('AI cannot use forgery after bust',()=>{
 assert.equal(AI.decide(npc,context([2,3,4])),null);
});

test('AI preserves forgery when already winning',()=>{
 const d=AI.decide(npc,context([2,5,5],{
  mine:5000,theirs:5050,reply:true
 }));
 assert.equal(d.action,'bank');
});
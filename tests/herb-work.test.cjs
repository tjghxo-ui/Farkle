const {test}=require('node:test');
const assert=require('node:assert/strict');
const W=require('../dist/world.js'),D=require('../dist/dialogue.js');
function start(u=0,first=0,second=0){
 const w=W.fresh();w.region='monastery';
 const draws=[...Array(6).fill(.99),u,first,second];
 W.beginWork(w,()=>draws.shift());
 return w;
}
function roundTrip(w){return JSON.parse(JSON.stringify(w));}
test('herb work has six fair faces and deterministic distinct order generation across exact thresholds',()=>{
 const expected=['herb-plantain','herb-yarrow','herb-sage','herb-stjohn','herb-poison','herb-stone'];
 for(const [u,sizes] of [[0,[2,2]],[.2999,[2,2]],[.3,[3,2]],[.7999,[3,2]],[.8,[3,3]],[.9999,[3,3]]]){
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
   const w=start(u,(i+.5)/4,(j+.5)/3),a=w.activeWork;
   assert.deepEqual(W.workJob(w).faces,expected);
   assert.equal(W.workJob(w).rerolls,3);
   assert.deepEqual(a.order.map(o=>o.required),sizes);
   assert.equal(a.order[0].face,i);
   assert.equal(a.order[1].face,[0,1,2,3].filter(n=>n!==i)[j]);
   assert.equal(a.dice.length,6);assert.equal(w.slot,1);assert.equal(w.workCount,1);
  }
 }
});
test('partial orders, surplus, poison and stone follow the contracted wage schedule',()=>{
 const w=start(.3),a=w.activeWork;
 for(const [dice,amount,completed,pay] of [
  [[4,4,5,5,2,3],0,0,5],
  [[0,4,5,5,2,3],1,0,6],
  [[0,0,1,4,5,2],3,0,8],
  [[1,1,4,5,2,3],2,1,8],
  [[0,0,0,0,0,0],3,1,9],
  [[0,0,0,1,2,3],4,1,10],
  [[0,0,0,1,1,1],5,2,14]
 ]){
  a.dice=dice;const r=W.workResult(w);
  assert.equal(r.amount,amount);assert.equal(r.completed,completed);
  assert.equal(r.pay,pay);assert.equal(r.full,completed===2);
 }
});
test('all possible six-die final rolls satisfy the wage formula and caps for every order size',()=>{
 for(const [u,cap] of [[0,13],[.3,14],[.8,15]]){
  const w=start(u),a=w.activeWork;let min=Infinity,max=-Infinity;
  for(let i=0;i<6**6;i++){
   let n=i;a.dice=Array.from({length:6},()=>{const face=n%6;n=Math.floor(n/6);return face;});
   const matched=a.order.map(o=>Math.min(o.required,a.dice.filter(x=>x===o.face).length));
   const complete=matched.filter((m,j)=>m===a.order[j].required).length;
   const r=W.workResult(w);
   assert.equal(r.pay,5+matched[0]+matched[1]+complete+(complete===2?2:0));
   min=Math.min(min,r.pay);max=Math.max(max,r.pay);
  }
  assert.equal(min,5);assert.equal(max,cap);
 }
});
test('three rerolls preserve selected dice, allow unholding, and reject extra/all-held rerolls',()=>{
 let w=start(.8),a=w.activeWork;
 a.dice=[0,1,4,5,3,2];W.toggleWork(w,0);W.toggleWork(w,1);
 assert.equal(W.rerollWork(w,()=>.1),true);
 assert.deepEqual(a.dice,[0,1,0,0,0,0]);assert.equal(a.rerollsUsed,1);assert.equal(a.rerolled,false);
 assert.equal(W.toggleWork(w,1),true);assert.equal(W.toggleWork(w,2),true);
 w=roundTrip(w);assert.ok(W.ensureWork(w));a=w.activeWork;
 assert.equal(W.rerollWork(w,()=>.2),true);assert.deepEqual(a.dice,[0,1,0,1,1,1]);
 for(let i=0;i<6;i++)if(!a.held.includes(i))W.toggleWork(w,i);
 assert.equal(W.rerollWork(w,()=>{throw Error('no RNG');}),false);assert.equal(a.rerollsUsed,2);
 assert.equal(W.toggleWork(w,5),true);assert.equal(W.rerollWork(w,()=>.9),true);
 assert.equal(a.rerollsUsed,3);assert.equal(a.rerolled,true);
 assert.equal(W.toggleWork(w,0),false);assert.equal(W.rerollWork(w),false);
 assert.equal(w.slot,1);assert.equal(w.workCount,1);
});
test('valid active orders and the exact remaining rerolls survive serialization; invalid orders are rejected',()=>{
 let w=start(.3);W.toggleWork(w,0);W.rerollWork(w,()=>.2);
 const saved=roundTrip(w),order=roundTrip(w.activeWork.order);
 assert.deepEqual(W.ensureWork(saved),w.activeWork);assert.deepEqual(saved.activeWork.order,order);
 for(const change of [a=>a.order[1].face=a.order[0].face,a=>a.order[0].face=4,a=>a.order[0].required=4,a=>a.rerollsUsed=4,a=>a.rerolled=true,a=>delete a.order]){
  const invalid=roundTrip(w);change(invalid.activeWork);
  assert.equal(W.ensureWork(invalid),null);assert.equal(invalid.activeWork,undefined);
 }
});
test('labor reserves one slot, blocks concurrent activities, pays only once and allows two shifts daily',()=>{
 let w=start(.8);const p={coins:0};
 assert.throws(()=>W.beginWork(w));assert.throws(()=>W.work(w,p));assert.throws(()=>W.rest(w));assert.throws(()=>W.travel(w,p));assert.throws(()=>W.meet(w));
 w.activeWork.dice=[0,0,0,1,1,1];assert.equal(W.finishWork(w,p).pay,15);assert.equal(p.coins,15);
 w=roundTrip(w);assert.equal(W.finishWork(w,p),null);
 W.beginWork(w,()=>.99);assert.equal(W.finishWork(w,p).pay,5);
 assert.equal(p.coins,20);assert.equal(w.slot,2);assert.equal(w.workCount,2);
 assert.equal(W.canWork(w),false);assert.throws(()=>W.beginWork(w));
 W.rest(w,()=>.5);assert.equal(W.canWork(w),true);assert.equal(W.workCount(w),0);
});
test('old active work formats and single rerolls remain unchanged in all other regions',()=>{
 for(const region of ['bramfield','saltvik','haarsternort','valcaron','aureliuskloster']){
  let w=W.fresh();w.region=region;W.beginWork(w,()=>0);
  assert.equal(w.activeWork.order,undefined);assert.equal(w.activeWork.rerollsUsed,undefined);
  w=roundTrip(w);assert.ok(W.ensureWork(w));
  assert.equal(W.rerollWork(w,()=>.99),true);assert.equal(W.rerollWork(w,()=>0),false);
  assert.equal(W.toggleWork(w,0),false);
  w=roundTrip(w);assert.ok(W.ensureWork(w));assert.equal(w.activeWork.rerolled,true);
 }
});
test('all ten authored Agnes labor lines remain accessible without consuming gameplay RNG',()=>{
 const old=Math.random;Math.random=()=>{throw Error('dialogue must not roll gameplay RNG');};
 try{
  const kinds=['노동 의뢰','노동 시작','낮은 성과','일반 성과','높은 성과','최고 성과','유효한 약초 없음','일일 노동 종료'];
  const seen=new Set();
  for(const kind of kinds)for(let i=0;i<500;i++)seen.add(D.monasteryLaborLine(kind,'herb|'+i));
  assert.equal(seen.size,10);assert.ok([...seen].every(x=>typeof x==='string'&&x.length>0));
 }finally{Math.random=old;}
});

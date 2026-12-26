const {test}=require('node:test');
const assert=require('node:assert/strict');
const W=require('../dist/world.js');
test('harvest yields match the guaranteed base and capped bonuses',()=>{
 const w=W.fresh(),p={coins:0};
 W.beginWork(w,()=>0);
 assert.equal(w.slot,1);assert.equal(w.workCount,1);assert.equal(p.coins,0);
 for(const [dice,amount,pay] of [
  [[0,0,0,0,0],0,5],[[2,2,2,2,0],4,5],[[2,2,2,2,2],5,6],
  [[5,2,2,2,2],6,7],[[5,5,2,2,2],7,8],[[5,5,5,5,5],10,8]
 ]){
  w.activeWork.dice=dice;assert.equal(W.workResult(w).amount,amount);assert.equal(W.workResult(w).pay,pay);
 }
 assert.equal(W.finishWork(w,p).pay,8);assert.equal(W.finishWork(w,p),null);assert.equal(p.coins,8);
});
test('matching fish pairs including quadruples and six identical fish have the correct pay',()=>{
 const w=W.fresh();w.region='saltvik';W.beginWork(w,()=>0);
 for(const [dice,amount,pay] of [
  [[0,1,2,3,4,5],0,7],[[0,0,1,2,3,4],1,8],[[0,0,0,0,1,2],2,9],
  [[0,0,1,1,2,2],3,11],[[0,0,0,0,0,0],3,11]
 ]){
  w.activeWork.dice=dice;assert.equal(W.workResult(w).amount,amount);assert.equal(W.workResult(w).pay,pay);
 }
});
test('job reservation blocks other activities, rerolls only free dice, and survives serialization',()=>{
 let w=W.fresh(),p={coins:100};
 W.beginWork(w,()=>0);
 assert.throws(()=>W.beginWork(w));assert.throws(()=>W.work(w,p));assert.throws(()=>W.rest(w));assert.throws(()=>W.travel(w,p));assert.throws(()=>W.meet(w));
 W.toggleWork(w,0);W.toggleWork(w,2);assert.equal(W.toggleWork(w,5),false);
 w=JSON.parse(JSON.stringify(w));assert.ok(W.ensureWork(w));
 assert.equal(W.rerollWork(w,()=>.99),true);
 assert.deepEqual(w.activeWork.dice,[0,5,0,5,5]);assert.equal(W.rerollWork(w,()=>0),false);
 assert.equal(W.toggleWork(w,0),false);assert.equal(W.finishWork(w,p).pay,7);
 assert.equal(p.coins,107);assert.equal(w.slot,1);
 W.beginWork(w,()=>0);for(let i=0;i<5;i++)W.toggleWork(w,i);
 assert.equal(W.rerollWork(w,()=>.99),false);
 assert.equal(w.activeWork.rerolled,false);W.finishWork(w,p);assert.equal(W.canWork(w),false);
 W.rest(w);assert.equal(W.canWork(w),true);
});

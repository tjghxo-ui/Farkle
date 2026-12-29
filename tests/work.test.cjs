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
test('Aureliuskloster grape harvest uses six dice and the A-plan wage',()=>{
 const w=W.fresh();
 w.region='aureliuskloster';

 assert.equal(W.canWork(w),true);
 assert.equal(W.regionInfo(w).workPay,5);

 assert.deepEqual(W.workJob(w).faces,[
  'grape-small','grape-small',
  'grape-large','grape-large',
  'basket-small','basket-large'
 ]);

 W.beginWork(w,()=>0);

 assert.equal(w.activeWork.dice.length,6);
 assert.equal(w.slot,1);
 assert.equal(w.workCount,1);

 for(const [dice,grapes,capacity,amount,pay] of [
  [[0,1,2,2,3,3],10,0,0,5],
  [[4,4,4,5,5,5],0,24,0,5],
  [[0,0,2,3,3,4],8,3,3,8],
  [[0,2,3,4,5,5],5,13,5,10],
  [[2,2,3,3,4,5],8,8,8,13]
 ]){
  w.activeWork.dice=dice;

  assert.deepEqual(W.workResult(w),{
   amount,base:5,bonus:amount,
   pay,grapes,capacity
  });
 }
});

test('grape harvest wages stay between 5 and 13 for all 46656 rolls',()=>{
 const w=W.fresh();
 w.region='aureliuskloster';
 W.beginWork(w,()=>0);

 let min=Infinity,max=-Infinity;
 const g=[1,1,2,2,0,0];
 const c=[0,0,0,0,3,5];

 for(let i=0;i<6**6;i++){
  let n=i;

  const dice=Array.from({length:6},()=>{
   const face=n%6;
   n=Math.floor(n/6);
   return face;
  });

  w.activeWork.dice=dice;

  const grapes=dice.reduce((s,f)=>s+g[f],0);
  const capacity=dice.reduce((s,f)=>s+c[f],0);
  const result=W.workResult(w);

  assert.equal(result.amount,Math.min(grapes,capacity));
  assert.equal(result.pay,5+result.amount);

  min=Math.min(min,result.pay);
  max=Math.max(max,result.pay);
 }

 assert.equal(min,5);
 assert.equal(max,13);
});

test('grape harvest keeps held dice and grants one reroll and one payout',()=>{
 let w=W.fresh(),p={coins:100};
 w.region='aureliuskloster';

 W.beginWork(w,()=>0);

 assert.equal(W.canWork(w),false);
 assert.throws(()=>W.beginWork(w));
 assert.throws(()=>W.rest(w));

 for(let i=0;i<4;i++){
  assert.equal(W.toggleWork(w,i),true);
 }

 w=JSON.parse(JSON.stringify(w));
 assert.ok(W.ensureWork(w));

 assert.equal(W.rerollWork(w,()=>.99),true);
 assert.deepEqual(w.activeWork.dice,[0,0,0,0,5,5]);

 assert.equal(W.rerollWork(w,()=>0),false);
 assert.equal(W.toggleWork(w,0),false);

 assert.equal(W.finishWork(w,p).pay,9);
 assert.equal(W.finishWork(w,p),null);
 assert.equal(p.coins,109);
 assert.equal(w.slot,1);
});

test('grape harvest respects the daily limit and allows immediate settlement',()=>{
 const w=W.fresh(),p={coins:0};
 w.region='aureliuskloster';

 for(let shift=0;shift<2;shift++){
  W.beginWork(w,()=>0);

  for(let i=0;i<6;i++){
   W.toggleWork(w,i);
  }

  assert.equal(W.rerollWork(w,()=>.99),false);
  assert.equal(W.finishWork(w,p).pay,5);
 }

 assert.equal(p.coins,10);
 assert.equal(w.slot,2);
 assert.equal(w.workCount,2);
 assert.equal(W.canWork(w),false);
 assert.throws(()=>W.beginWork(w));

 W.rest(w,()=>.5);

 assert.equal(w.workCount,0);
 assert.equal(W.canWork(w),true);
});
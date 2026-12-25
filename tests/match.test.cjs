const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../dist/core.js');
const R=require('../dist/rules.js');
const badges={retry:{kind:'general'},dawn:{kind:'general'},unique:{kind:'unique'}};
function accounts(){return [
 {coins:100,owned:{bone:6,ember:2,jade:1},deck:['bone','bone','bone','ember','ember','jade'],tokens:['retry','retry'],token:'retry'},
 {coins:100,owned:{bone:6,brass:2,onyx:1},deck:['bone','bone','bone','brass','brass','onyx'],tokens:['dawn'],token:'dawn'},
]}
test('target changes with wager',()=>{
 assert.equal(C.targetFor('cash',0),2000);assert.equal(C.targetFor('cash',25),3000);assert.equal(C.targetFor('cash',100),5000);
 assert.equal(C.targetFor('dice'),4000);assert.equal(C.targetFor('badge'),5000);
 assert.throws(()=>C.targetFor('cash',999));
});
test('a target crossed by the first player cannot end the match before the reply',()=>{
 assert.deepEqual(C.roundOutcome({player:3100,ai:2400},{player:3,ai:2},3000),{status:'continue'});
 assert.deepEqual(C.roundOutcome({player:3100,ai:3300},{player:3,ai:3},3000),{status:'win',winner:'ai'});
 assert.deepEqual(C.roundOutcome({player:3100,ai:2400},{player:3,ai:3},3000),{status:'win',winner:'player'});
});
test('ties below target continue normally; repeated overtime has no draw',()=>{
 assert.deepEqual(C.roundOutcome({player:1800,ai:1800},{player:3,ai:3},3000),{status:'continue'});
 assert.deepEqual(C.roundOutcome({player:3150,ai:3150},{player:4,ai:4},3000),{status:'overtime'});
 assert.deepEqual(C.roundOutcome({player:3300,ai:3150},{player:5,ai:4},3000),{status:'continue'});
 assert.deepEqual(C.roundOutcome({player:3300,ai:3300},{player:5,ai:5},3000),{status:'overtime'});
 assert.deepEqual(C.roundOutcome({player:3450,ai:3500},{player:6,ai:6},3000),{status:'win',winner:'ai'});
});
test('cash stakes require both players to afford the wager',()=>{
 let [p,r]=accounts();r.coins=9;
 assert.throws(()=>C.makeTerms(p,r,'cash',10,badges),/판돈/);
 r.coins=100;p.coins=9;
 assert.throws(()=>C.makeTerms(p,r,'cash',10,badges),/판돈/);
});
test('cash transfers exactly the wager amount in either direction',()=>{
 for(const winner of ['player','ai']){
  let [p,r]=accounts(),terms=C.makeTerms(p,r,'cash',25,badges);
  assert.equal(C.settle(p,r,terms,winner).coins,25);
  assert.equal(p.coins,winner==='player'?125:75);assert.equal(r.coins,200-p.coins);
 }
});
test('practice rewards player with five coins but consumes no opponent stake',()=>{
 let [p,r]=accounts(),terms=C.makeTerms(p,r,'cash',0,badges);
 assert.equal(C.settle(p,r,terms,'player').coins,5);assert.equal(p.coins,105);assert.equal(r.coins,100);
 assert.equal(C.settle(p,r,terms,'ai').coins,0);assert.equal(p.coins,105);
});
test('dice wager uses the locked equipped special dice, not basics or reserve inventory',()=>{
 let [p,r]=accounts();r.owned.ember=3;
 let terms=C.makeTerms(p,r,'dice',0,badges);
 assert.deepEqual(C.prizeOptions(terms,'player'),['brass','onyx']);
 assert.throws(()=>C.settle(p,r,terms,'player','bone'));
 assert.throws(()=>C.settle(p,r,terms,'player','ember'));
 assert.deepEqual(C.settle(p,r,terms,'player','brass').dice,['brass']);
 assert.equal(r.owned.brass,1);assert.equal(p.owned.brass,1);assert.equal(r.deck.filter(x=>x==='brass').length,1);
 assert.equal(p.deck.length,6);assert.equal(r.deck.length,6);
});
test('a lost equipped special die is removed and replaced by a free standard die',()=>{
 let [p,r]=accounts(),terms=C.makeTerms(p,r,'dice',0,badges);
 C.settle(p,r,terms,'ai','jade');assert.equal(p.owned.jade,undefined);assert.equal(r.owned.jade,1);
 assert.equal(p.deck.includes('jade'),false);assert.equal(p.deck.filter(x=>x==='bone').length,4);
});
test('both sides must equip at least one special die to enter dice wager',()=>{
 let [p,r]=accounts();r.deck=Array(6).fill('bone');
 assert.throws(()=>C.makeTerms(p,r,'dice',0,badges),/특수 주사위/);
});
test('all-dice wager is event-only and transfers every equipped special die',()=>{
 let [p,r]=accounts();
 assert.throws(()=>C.makeTerms(p,r,'dice-all',0,badges),/이벤트/);
 let terms=C.makeTerms(p,r,'dice-all',0,badges,true);
 assert.deepEqual(C.settle(p,r,terms,'player').dice,['brass','brass','onyx']);
 assert.equal(p.owned.brass,2);assert.equal(p.owned.onyx,1);assert.deepEqual(r.deck,Array(6).fill('bone'));
});
test('badge wager requires both equipped general badges and never allows a unique badge',()=>{
 let [p,r]=accounts();p.tokens.push('unique');p.token='unique';
 assert.throws(()=>C.makeTerms(p,r,'badge',0,badges),/일반 징표/);
 p.token=null;assert.throws(()=>C.makeTerms(p,r,'badge',0,badges),/일반 징표/);
});
test('wagered badge goes to the winner even if it was not activated',()=>{
 let [p,r]=accounts(),terms=C.makeTerms(p,r,'badge',0,badges);
 assert.deepEqual(C.settle(p,r,terms,'player').badges,['dawn']);assert.ok(p.tokens.includes('dawn'));assert.equal(r.token,null);
 assert.deepEqual(r.tokens,[]);
});
test('if the loser owns duplicate copies, only the staked badge is lost',()=>{
 let [p,r]=accounts(),terms=C.makeTerms(p,r,'badge',0,badges);
 C.settle(p,r,terms,'ai');assert.deepEqual(p.tokens,['retry']);assert.equal(p.token,'retry');assert.ok(r.tokens.includes('retry'));
});
test('special badge challenge requires unique NPC prize and authorized maximum; money and prize are asymmetric',()=>{
 const offer={badge:'unique',stake:30};
 for(const winner of ['player','ai']){
  const [p,r]=accounts();r.tokens.push('unique');r.token='unique';r.coins=0;
  const terms=C.makeTerms(p,r,'special-badge',30,badges,false,offer);
  assert.equal(terms.target,10000);assert.equal(terms.specialBadge,'unique');assert.equal(terms.badges.ai,'unique');
  const result=C.settle(p,r,terms,winner);
  assert.equal(p.coins,winner==='player'?100:70);assert.equal(r.coins,winner==='player'?0:30);
  assert.equal(p.tokens.includes('unique'),winner==='player');assert.equal(r.tokens.includes('unique'),winner==='ai');
  assert.deepEqual(result.badges,winner==='player'?['unique']:[]);
  if(winner==='player')assert.throws(()=>C.settle(p,r,terms,winner),/특수 징표/);
 }
 const [p,r]=accounts();r.tokens.push('unique');
 assert.throws(()=>C.makeTerms(p,r,'special-badge',30,badges),/특수 징표/);
 assert.throws(()=>C.makeTerms(p,r,'special-badge',10,badges,false,offer),/판돈/);
 p.coins=29;assert.throws(()=>C.makeTerms(p,r,'special-badge',30,badges,false,offer),/판돈/);
 p.coins=100;p.tokens.push('unique');assert.throws(()=>C.makeTerms(p,r,'special-badge',30,badges,false,offer),/특수 징표/);
});

// Valcaron unique badge challenges

test('Valcaron cash and unique badge challenges use distinct targets',()=>{
 assert.equal(C.targetFor('cash',80),5000);
 assert.equal(C.targetFor('special-badge',80),10000);
});

test('Valcaron unique challenges force the actual prize badge to be equipped',()=>{
 for(const id of ['rod','libra']){
  const [p,r]=accounts();
  r.tokens.push(id);
  r.token='dawn';

  const offer={badge:id,stake:80};
  const terms=C.makeTerms(
   p,r,'special-badge',80,R.TOKENS,false,offer
  );

  assert.equal(terms.mode,'special-badge');
  assert.equal(terms.stake,80);
  assert.equal(terms.target,10000);
  assert.equal(terms.specialBadge,id);
  assert.equal(terms.badges.ai,id);
  assert.equal(r.token,'dawn');
 }
});

test('Valcaron unique challenge victory transfers only the prize and preserves both wallets',()=>{
 for(const id of ['rod','libra']){
  const [p,r]=accounts();
  r.tokens.push(id);
  r.token=id;
  r.coins=0;

  const terms=C.makeTerms(
   p,r,'special-badge',80,R.TOKENS,false,
   {badge:id,stake:80}
  );

  const result=C.settle(p,r,terms,'player');

  assert.equal(p.coins,100);
  assert.equal(r.coins,0);
  assert.deepEqual(result,{coins:0,dice:[],badges:[id]});
  assert.equal(p.tokens.filter(t=>t===id).length,1);
  assert.equal(r.tokens.includes(id),false);
  assert.equal(r.token,null);
  assert.ok(r.tokens.includes('dawn'));
  assert.equal(p.token,'retry');
 }
});

test('Valcaron unique challenge defeat costs exactly 80 Kren and permits a later retry',()=>{
 for(const id of ['rod','libra']){
  const [p,r]=accounts();
  r.tokens.push(id);
  r.token=id;

  const offer={badge:id,stake:80};
  const terms=C.makeTerms(
   p,r,'special-badge',80,R.TOKENS,false,offer
  );

  const result=C.settle(p,r,terms,'ai');

  assert.deepEqual(result,{coins:80,dice:[],badges:[]});
  assert.equal(p.coins,20);
  assert.equal(r.coins,180);
  assert.equal(p.tokens.includes(id),false);
  assert.equal(r.tokens.filter(t=>t===id).length,1);
  assert.equal(r.token,id);

  assert.throws(
   ()=>C.makeTerms(p,r,'special-badge',80,R.TOKENS,false,offer),
   /판돈/
  );

  p.coins=80;

  const retry=C.makeTerms(
   p,r,'special-badge',80,R.TOKENS,false,offer
  );

  assert.equal(retry.target,10000);
  assert.equal(retry.specialBadge,id);
 }
});

test('Valcaron unique challenges reject missing authorization, incorrect stakes and insufficient funds',()=>{
 for(const id of ['rod','libra']){
  const [p,r]=accounts();
  r.tokens.push(id);
  const offer={badge:id,stake:80};

  assert.throws(
   ()=>C.makeTerms(p,r,'special-badge',80,R.TOKENS),
   /특수 징표/
  );

  for(const stake of [0,60,79,100]){
   assert.throws(
    ()=>C.makeTerms(p,r,'special-badge',stake,R.TOKENS,false,offer),
    /판돈/
   );
  }

  p.coins=79;
  assert.throws(
   ()=>C.makeTerms(p,r,'special-badge',80,R.TOKENS,false,offer),
   /판돈/
  );

  p.coins=80;
  assert.equal(
   C.makeTerms(p,r,'special-badge',80,R.TOKENS,false,offer).stake,
   80
  );
 }
});

test('Valcaron unique prizes cannot be acquired or settled twice',()=>{
 for(const id of ['rod','libra']){
  const [p,r]=accounts();
  r.tokens.push(id);
  r.token=id;
  const offer={badge:id,stake:80};

  const terms=C.makeTerms(
   p,r,'special-badge',80,R.TOKENS,false,offer
  );

  C.settle(p,r,terms,'player');

  const snapshot=JSON.stringify([p,r]);

  assert.throws(
   ()=>C.settle(p,r,terms,'player'),
   /특수 징표/
  );

  assert.throws(
   ()=>C.makeTerms(p,r,'special-badge',80,R.TOKENS,false,offer),
   /특수 징표/
  );

  assert.equal(JSON.stringify([p,r]),snapshot);

  // Even an inconsistent NPC inventory cannot authorize
  // a second copy of an already owned unique badge.
  r.tokens.push(id);

  assert.throws(
   ()=>C.makeTerms(p,r,'special-badge',80,R.TOKENS,false,offer),
   /특수 징표/
  );

  assert.equal(p.tokens.filter(t=>t===id).length,1);
 }
});

test('neither Valcaron unique badge can be staked in an ordinary badge wager',()=>{
 for(const id of ['rod','libra']){
  for(const side of [0,1]){
   const pair=accounts();
   const [p,r]=pair;

   pair[side].tokens.push(id);
   pair[side].token=id;

   assert.throws(
    ()=>C.makeTerms(p,r,'badge',0,R.TOKENS),
    /일반 징표/
   );

   pair[side].token=side===0?'retry':'dawn';

   const terms=C.makeTerms(p,r,'badge',0,R.TOKENS);
   assert.equal(terms.target,5000);
   assert.equal(terms.badges.player,'retry');
   assert.equal(terms.badges.ai,'dawn');
  }
 }
});

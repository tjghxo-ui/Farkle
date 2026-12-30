const R=require('../dist/rules.js');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {scoring,legalChoices,rollValue,TYPES}=require('../dist/rules.js');
const cases = [
  [[],0],[[1],100],[[5],50],[[2],-1],[[1,2],-1],
  [[1,1,1],1000],[[2,2,2],200],[[6,6,6,6],1200],
  [[1,1,1,1,1,1],8000],[[1,2,3,4,5,6],1500],
  [[2,2,3,3,6,6],1500],[[2,2,2,4,4,4],2500],
  [[1,5,3,3,3],450]
];
test('v0.1 scoring combinations', () => {
  for (const [values, expected] of cases) {
    assert.equal(scoring(values), expected, JSON.stringify(values));
  }
});
test('detects farkle and finds the highest scoring valid subset', () => {
  assert.equal(legalChoices([2,3,4,6].map(value => ({value}))).length, 0);
  assert.equal(legalChoices([1,5,2,2,2,6].map(value => ({value})))[0].score, 350);
});
test('weighted rolls respect every cumulative interval', () => {
  for (const [name, die] of Object.entries(TYPES)) {
    const sum = die.weights.reduce((a,b) => a+b, 0);
    let start = 0;
    for (let i=0; i<6; i++) {
      const w = die.weights[i];
      if (w) assert.equal(rollValue(name, () => (start + w/2) / sum), i+1, name);
      start += w;
    }
  }
});
test('fish salvage is exactly half of current unbanked points including 25-point increments',()=>{
 const {fishSalvage,TOKENS}=require('../dist/rules.js');
 assert.deepEqual([0,50,150,750,1500].map(fishSalvage),[0,25,75,375,750]);assert.equal(TOKENS.fish.kind,'unique');
});

test('all nine unique items retain agreed flavor text; only smith enables a post-bust reroll',()=>{
 const {TOKENS}=require('../dist/rules.js');
 assert.deepEqual(Object.fromEntries(Object.entries(TOKENS).filter(([,v])=>v.kind==='unique').map(([k,v])=>[k,v.flavor])),{
  oak:'어설픈 솜씨로 깎은 듯하다.',fish:'징표를 규정하는 법은 아직 없다.',compass:'가리키지 않더라도, 마음은 길을 안다.',royalring:'전설에 따르면, 크렌델레프 1세는 항상 반지를 착용하고 다녔다.',piratecompass:'자침이 항상 서쪽을 가리킨다면 북쪽도 알 수 있다.',rod:'작은 주름 하나조차 허투루 다루지 않은 치밀함이 엿보인다.',libra:'어느 쪽으로도 기울지 않는다.',divinity:'우리 죄를 사하여 주시옵고...',glory:'찢어진 흔적은 곧 그대들에도 도래하리라'
 });
 assert.deepEqual(Object.keys(TOKENS).filter(id=>TOKENS[id].bustRescue),['smith']);
 assert.equal(TOKENS.smith.reroll,1);assert.equal(TOKENS.luck.reroll,1);
 assert.ok(!TOKENS.fish.desc.includes('빈 그물'));assert.ok(Object.values(TYPES).every(t=>!t.desc.startsWith('가중치 ')));
});

test('rod converts every face from one to three into six without mutating dice',()=>{
 const dice=[1,2,3,4,5,6].map((value,i)=>({
  type:'bone',value,key:i,rot:0
 }));

 const converted=R.convertDice(dice,'rod');

 assert.deepEqual(
  converted.map(d=>d.value),
  [6,6,6,4,5,6]
 );

 assert.deepEqual(
  dice.map(d=>d.value),
  [1,2,3,4,5,6]
 );

 assert.deepEqual(
  converted.map(d=>d.key),
  dice.map(d=>d.key)
 );
});

test('rod leaves higher faces unchanged and handles empty rolls',()=>{
 const dice=[4,5,6].map(value=>({type:'bone',value}));

 assert.deepEqual(R.convertDice(dice,'rod'),dice);
 assert.deepEqual(R.convertDice([],'rod'),[]);
});

test('Valcaron unique badges retain their intended rule properties',()=>{
 assert.equal(R.TOKENS.rod.kind,'unique');
 assert.equal(R.TOKENS.libra.kind,'unique');
 assert.equal(R.TOKENS.libra.passive,true);
 assert.equal(R.TOKENS.libra.suppressOpponent,true);
 assert.equal(R.TOKENS.rod.price,undefined);
 assert.equal(R.TOKENS.libra.price,undefined);
 assert.equal(!!R.TOKENS.rod.bustRescue,false);
});


 // Aureliuskloster and monastery dice

test('Aureliuskloster dice retain their agreed weights and prices',()=>{
 const expected={
  grapevine:{weights:[3,2,2,2,2,2],price:30},
  barrel:{weights:[2,2,2,2,3,2],price:25},
  monastery:{weights:[4,3,3,2,4,3],price:35}
 };

 for(const [id,data] of Object.entries(expected)){
  assert.ok(TYPES[id]);
  assert.deepEqual(TYPES[id].weights,data.weights);
  assert.equal(TYPES[id].price,data.price);
  assert.equal(TYPES[id].image,'assets/dice/'+id+'.webp');
 }
});

test('Aureliuskloster dice use relative weights rather than absolute values',()=>{
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);

 for(const [id,expected] of [
  ['grapevine',5/13],
  ['barrel',5/13],
  ['monastery',8/19]
 ]){
  const w=TYPES[id].weights;
  const sum=w.reduce((a,b)=>a+b,0);

  near((w[0]+w[4])/sum,expected);
 }
});

test('Aureliuskloster dice are correctly evaluated by the weighted AI engine',()=>{
 const AI=require('../dist/ai.js');
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);

 for(const [id,bust,mean] of [
  ['grapevine',8/13,400/13],
  ['barrel',8/13,350/13],
  ['monastery',11/19,600/19]
 ]){
  const d=AI.distribution([id],true);

  near(d.bust,bust);
  near(d.mean,mean);
  near(d.bust+d.events.reduce((n,e)=>n+e.p,0),1);

  const fair=AI.distribution([id],false);
  near(fair.bust,2/3);
  near(fair.mean,25);
 }
});

// Saint Aurelius Monastery dice balance

test('Monastery dice rebalance preserves catalog size and prices',()=>{
 assert.equal(Object.keys(TYPES).length,46);

 assert.deepEqual(TYPES.monastery.weights,[4,3,3,2,4,3]);
 assert.deepEqual(TYPES.balance.weights,[5,3,3,3,3,5]);

 assert.deepEqual(TYPES.farmer.weights,[3,2,2,2,3,2]);
 assert.deepEqual(TYPES.sailor.weights,[4,2,2,2,2,4]);
 assert.deepEqual(TYPES.golden.weights,[3,3,3,3,3,3]);
 assert.deepEqual(TYPES.painter.weights,[1,1,1,1,1,1]);

 assert.equal(TYPES.monastery.price,35);
 assert.equal(TYPES.balance.price,75);
 assert.equal(TYPES.farmer.price,24);
 assert.equal(TYPES.sailor.price,65);
 assert.equal(TYPES.golden.price,300);
 assert.equal(TYPES.painter.price,0);
});

// Saint Aurelius Monastery badges

test('Monastery badges retain approved prices and rule properties',()=>{
 const T=R.TOKENS;

 assert.equal(T.prudence.price,130);
 assert.equal(T.piety.price,180);
 assert.equal(T.justice.price,150);

 for(const id of ['prudence','piety','justice']){
  assert.equal(T[id].kind,'general');
  assert.equal(!!T[id].bustRescue,false);
 }

 assert.deepEqual(T.prudence.retain,{
  faces:[2,3,4,6],
  count:1
 });

 assert.equal(T.piety.passive,true);
 assert.equal(T.justice.passive,true);

 assert.deepEqual(T.piety.combinations,[
  {faces:[1,3,5],points:250}
 ]);

 assert.deepEqual(T.justice.kindBonus,{
  face:2,min:3,points:200
 });

 assert.equal(T.divinity.kind,'unique');
 assert.equal(T.divinity.price,undefined);
 assert.equal(!!T.divinity.bustRescue,false);
 assert.deepEqual(T.divinity.convertAll,{
  faces:[2],to:1
 });
});

test('Piety recognizes one two-free 1-3-5 combination without double counting',()=>{
 assert.equal(scoring([1,3,5]),-1);
 assert.equal(scoring([1,3,5],'piety'),250);

 assert.equal(scoring([1,1,3,5],'piety'),350);
 assert.equal(scoring([1,3,5,5],'piety'),300);

 assert.equal(scoring([1,3,5,2],'piety'),-1);
 assert.equal(scoring([1,3,5,1,3,5],'piety'),1500);

 assert.equal(
  legalChoices(
   [1,3,5,2].map(value=>({value})),
   'piety'
  )[0].score,
  250
 );
});

test('Justice adds exactly 200 points to qualifying groups of twos',()=>{
 const expected=[400,600,1000,1800];

 for(let n=3;n<=6;n++){
  assert.equal(
   scoring(Array(n).fill(2),'justice'),
   expected[n-3]
  );
 }

 assert.equal(scoring([2],'justice'),-1);
 assert.equal(scoring([2,2],'justice'),-1);
 assert.equal(scoring([2,2,2,1,5],'justice'),550);

 assert.equal(scoring([3,3,3],'justice'),300);
 assert.equal(scoring([6,6,6],'justice'),600);
});

test('Justice does not add points to separate special combinations',()=>{
 assert.equal(
  scoring([1,2,3,4,5,6],'justice'),
  1500
 );

 assert.equal(
  scoring([2,2,3,3,6,6],'justice'),
  1500
 );

 assert.equal(
  scoring([2,2,2,5,5,5],'justice'),
  2500
 );

 assert.equal(
  scoring([2,2,2,2,2,2,1],'justice'),
  1900
 );
});

test('Divinity converts every two into one without mutating dice',()=>{
 const dice=[1,2,3,2,5,6].map((value,i)=>({
  type:'monastery',value,key:i,rot:0
 }));

 const converted=R.convertDice(dice,'divinity');

 assert.deepEqual(
  converted.map(d=>d.value),
  [1,1,3,1,5,6]
 );

 assert.deepEqual(
  dice.map(d=>d.value),
  [1,2,3,2,5,6]
 );

 assert.deepEqual(
  converted.map(d=>d.key),
  dice.map(d=>d.key)
 );

 assert.deepEqual(
  converted.map(d=>d.type),
  dice.map(d=>d.type)
 );

 assert.deepEqual(R.convertDice([],'divinity'),[]);
});

test('AI evaluates Piety and Justice independently from ordinary scoring',()=>{
 const AI=require('../dist/ai.js');
 const types=Array(3).fill('bone');

 const ordinary=AI.distribution(types,true);
 const piety=AI.distribution(types,true,'piety');
 const justice=AI.distribution(types,true,'justice');

 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);

 assert.ok(piety.mean>ordinary.mean);
 assert.ok(justice.mean>ordinary.mean);

 near(piety.mean-ordinary.mean,600/216);
 near(justice.mean-ordinary.mean,200/216);

 near(piety.bust,ordinary.bust);
 near(justice.bust,ordinary.bust);

 assert.notStrictEqual(ordinary,piety);
 assert.notStrictEqual(ordinary,justice);
 assert.notStrictEqual(piety,justice);

 assert.strictEqual(
  AI.distribution(types,true,'justice'),
  justice
 );

 assert.strictEqual(
  AI.distribution(types,true),
  ordinary
 );
});

test('Rebalanced dice use their new probabilities in AI calculations',()=>{
 const AI=require('../dist/ai.js');
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);

 const monastery=AI.distribution(['monastery'],true);
 const balance=AI.distribution(['balance'],true);

 near(monastery.bust,11/19);
 near(monastery.mean,600/19);

 near(balance.bust,14/22);
 near(balance.mean,650/22);
});
// v0.17.0 — Outlaw Hideout

test('Thief recognizes the 3-5 combination',()=>{
 assert.equal(scoring([3,5]),-1);
 assert.equal(scoring([3,5],'thief'),200);
 assert.equal(scoring([5,3],'thief'),200);
});

test('Thief prevents duplicate scoring',()=>{
 assert.equal(scoring([3,5,1],'thief'),300);
 assert.equal(scoring([3,5,5],'thief'),250);
 assert.equal(scoring([3,5,3,5],'thief'),-1);
 assert.equal(scoring([3,5,2],'thief'),-1);
});

test('Thief preserves existing higher scoring combinations',()=>{
 assert.equal(scoring([1,2,3,4,5,6],'thief'),1500);
 assert.equal(scoring([3,3,3,5],'thief'),350);
});

test('Thief finds the highest legal subset',()=>{
 const dice=[2,3,4,5,6].map(value=>({value}));
 assert.equal(legalChoices(dice,'thief')[0].score,200);
});

test('AI evaluates Thief probabilities correctly',()=>{
 const AI=require('../dist/ai.js');
 const types=['bone','bone'];
 const normal=AI.distribution(types,true);
 const thief=AI.distribution(types,true,'thief');

 assert.ok(Math.abs(thief.mean-normal.mean-300/36)<1e-10);
 assert.equal(thief.bust,normal.bust);
});

test('Outlaw dice retain approved weights',()=>{
 assert.deepEqual(TYPES.goblin.weights,[1,4,4,4,1,2]);
 assert.deepEqual(TYPES.fraud.weights,[1,1,1,1,1,1]);
 assert.deepEqual(TYPES.devil.weights,[6,1,1,1,1,6]);
});

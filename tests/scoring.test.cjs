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

test('all seven unique items retain agreed flavor text; only smith enables a post-bust reroll',()=>{
 const {TOKENS}=require('../dist/rules.js');
 assert.deepEqual(Object.fromEntries(Object.entries(TOKENS).filter(([,v])=>v.kind==='unique').map(([k,v])=>[k,v.flavor])),{
  oak:'어설픈 솜씨로 깎은 듯하다.',fish:'징표를 규정하는 법은 아직 없다.',compass:'가리키지 않더라도, 마음은 길을 안다.',royalring:'전설에 따르면, 크렌델레프 1세는 항상 반지를 착용하고 다녔다.',piratecompass:'자침이 항상 서쪽을 가리킨다면 북쪽도 알 수 있다.',rod:'작은 주름 하나조차 허투루 다루지 않은 치밀함이 엿보인다.',libra:'어느 쪽으로도 기울지 않는다.'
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

// Aureliuskloster dice

test('Aureliuskloster dice retain their agreed weights and prices',()=>{
 const expected={
  grapevine:{weights:[3,2,2,2,2,2],price:30},
  barrel:{weights:[2,2,2,2,3,2],price:25},
  monastery:{weights:[3,2,2,2,3,2],price:35}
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
  ['monastery',6/14]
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
  ['monastery',8/14,450/14]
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


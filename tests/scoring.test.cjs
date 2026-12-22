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

test('all five unique items retain agreed flavor text; only smith enables a post-bust reroll',()=>{
 const {TOKENS}=require('../dist/rules.js');
 assert.deepEqual(Object.fromEntries(Object.entries(TOKENS).filter(([,v])=>v.kind==='unique').map(([k,v])=>[k,v.flavor])),{
  oak:'어설픈 솜씨로 깎은 듯하다.',fish:'징표를 규정하는 법은 아직 없다.',compass:'가리키지 않더라도, 마음은 길을 안다.',royalring:'전설에 따르면, 크렌델레프 1세는 항상 반지를 착용하고 다녔다.',piratecompass:'자침이 항상 서쪽을 가리킨다면 북쪽도 알 수 있다.'
 });
 assert.deepEqual(Object.keys(TOKENS).filter(id=>TOKENS[id].bustRescue),['smith']);
 assert.equal(TOKENS.smith.reroll,1);assert.equal(TOKENS.luck.reroll,1);
 assert.ok(!TOKENS.fish.desc.includes('빈 그물'));assert.ok(Object.values(TYPES).every(t=>!t.desc.startsWith('가중치 ')));
});

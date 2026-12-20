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

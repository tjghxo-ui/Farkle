const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');

// v0.1 keeps its original browser script unchanged. Load the pure rule
// definitions only, stopping before interactive browser state is created.
const src = readFileSync(resolve(__dirname, '../dist/game.js'), 'utf8');
const boundary = src.indexOf('let state=');
assert.ok(boundary > 0, 'v0.1 rule definitions not found');
const ctx = vm.createContext({ FarkleCore: require('../dist/core.js'), BramfieldWorld: require('../dist/world.js'), localStorage: { getItem: () => null } });
vm.runInContext(src.slice(0, boundary) + ';globalThis.rules={scoring,legalChoices,rollValue,TYPES};', ctx);
const { scoring, legalChoices, rollValue, TYPES } = ctx.rules;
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

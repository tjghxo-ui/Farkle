const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const root=resolve(__dirname,'../dist');
const source=readFileSync(resolve(root,'game.js'),'utf8');
const html=readFileSync(resolve(root,'index.html'),'utf8');
class Element {
 constructor(){this.children=[];this.style={setProperty(){}};this.classList={add(){},remove(){},toggle(){}};this.hidden=false;this.value='';this.disabled=false;this.textContent='';this._html='';this.offsetWidth=1;}
 append(...values){this.children.push(...values);}
 replaceChildren(...values){this.children=[...values]}
 set innerHTML(value){this._html=value;this.children=[];}
 get innerHTML(){return this._html;}
 setAttribute(){} addEventListener(){} focus(){}
}
function browser(storage=new Map()){
 const els=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
 els.get('mode').value='cash';els.get('stake').value='25';
 const timers=[];
 const document={
  getElementById:id=>{assert.ok(els.has(id),'Missing HTML id '+id);return els.get(id)},
  createElement:()=>new Element(),
  querySelectorAll:()=>['tableNav','collectionNav','shopNav','rulesNav'].map(id=>els.get(id)),
  addEventListener(){},documentElement:new Element()
 };
 const ctx=vm.createContext({document,window:{},FarkleCore:require('../dist/core.js'),localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setTimeout:fn=>{timers.push(fn);return timers.length;}});
 vm.runInContext(source,ctx);
 const run=code=>vm.runInContext(code,ctx);
 return {run,els,storage,timers};
}
test('browser starts, previews selected mode and locks wager conditions when a match begins',()=>{
 const b=browser();assert.equal(b.els.get('targetScore').textContent,'3,000');
 b.els.get('mode').value='dice';b.run('renderUI()');
 assert.equal(b.els.get('targetScore').textContent,'4,000');assert.match(b.els.get('wagerPlayer').textContent,/불씨/);
 b.run('startMatch()');
 assert.equal(b.run('state.phase'),'ready');assert.equal(b.els.get('mode').disabled,true);assert.equal(b.els.get('deckBtn').disabled,true);
 assert.equal(b.run('state.terms.eligible.player.length'),2);
});
test('player reaching goal starts AI reply and higher equal-turn total wins',()=>{
 const b=browser();b.run('startMatch(); state.scores.player=3100; state.scores.ai=2500; state.turns={player:2,ai:2}; state.phase="banked"; switchTurn()');
 assert.equal(b.run('state.side'),'ai');assert.equal(b.run('state.phase'),'ai-ready');assert.equal(b.run('state.turns.player'),3);assert.equal(b.run('profile.coins'),250);
 b.run('state.scores.ai=3350; state.phase="banked"; switchTurn()');
 assert.equal(b.run('state.phase'),'done');assert.equal(b.run('profile.losses'),1);assert.equal(b.run('profile.coins'),225);assert.equal(b.run('profile.rival.coins'),525);
});
test('equal-turn tie enters overtime repeatedly and does not settle items',()=>{
 const b=browser();b.run('startMatch(); state.scores={player:3000,ai:3000}; state.turns={player:4,ai:3}; state.side="ai"; state.phase="banked"; switchTurn()');
 assert.equal(b.run('state.overtime'),1);assert.equal(b.run('state.side'),'player');assert.equal(b.run('profile.coins'),250);
 b.run('state.scores={player:3150,ai:3150}; state.turns={player:5,ai:4}; state.side="ai"; state.phase="banked"; switchTurn()');
 assert.equal(b.run('state.overtime'),2);assert.equal(b.run('profile.wins'),0);
});
test('prize choice is mandatory and survives refresh, then transfers exactly one die',()=>{
 let b=browser();b.els.get('mode').value='dice';b.run('startMatch(); state.scores={player:4100,ai:4000};state.turns={player:4,ai:3};state.side="ai";state.phase="banked";switchTurn()');
 assert.equal(b.run('state.phase'),'prize');assert.equal(b.els.get('closeModal').hidden,true);
 b.run('closeModal();openModal("shop")');assert.equal(b.run('modalType'),'prize');
 const before=b.run('profile.rival.owned.brass');
 b=browser(b.storage);assert.equal(b.run('state.phase'),'prize');assert.equal(b.run('modalType'),'prize');assert.equal(b.run('profile.rival.owned.brass'),before);
 b.run('finishSettlement("player","brass")');assert.equal(b.run('state.phase'),'done');assert.equal(b.run('profile.owned.brass'),1);assert.equal(b.run('profile.rival.owned.brass'),undefined);
 const reload=browser(b.storage);assert.equal(reload.run('profile.owned.brass'),1);assert.equal(reload.run('profile.wins'),1);assert.equal(reload.run('state.phase'),'lobby');
});
test('badge transfer updates both inventories and opponent equips another owned badge',()=>{
 const b=browser();b.els.get('mode').value='badge';b.run('startMatch();state.scores={player:5150,ai:5000};state.turns={player:5,ai:4};state.side="ai";state.phase="banked";switchTurn()');
 assert.equal(b.run('state.phase'),'done');assert.equal(b.run('profile.tokens.includes("dawn")'),true);assert.equal(b.run('profile.rival.tokens.includes("dawn")'),false);
 assert.equal(b.run('profile.rival.token'),'retry');
});
test('roll outcome is checkpointed before the animation, and survives refresh unchanged',()=>{
 const b=browser();b.run('startMatch();roll([...getDeck("player")])');
 assert.equal(b.run('state.phase'),'rolling');
 const outcome=b.run('JSON.stringify(state.pendingDice)');
 assert.equal(JSON.parse(outcome).length,6);
 const after=browser(b.storage);assert.equal(after.run('state.phase'),'rolling');assert.equal(after.run('JSON.stringify(state.pendingDice)'),outcome);
});
test('v0.1 local profile is migrated, retaining coins, collection and equip choices',()=>{
 const old={coins:75,owned:{bone:6,ember:2},deck:['bone','bone','bone','bone','ember','ember'],tokens:['retry'],token:'retry',wins:3,losses:2,sound:false};
 const b=browser(new Map([['ember-farkle-v1',JSON.stringify(old)]]));
 assert.equal(b.run('profile.coins'),75);assert.equal(b.run('profile.owned.ember'),2);assert.equal(b.run('profile.wins'),3);
 assert.equal(b.run('profile.rival.coins'),500);
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const root=resolve(__dirname,'../dist');
const source=readFileSync(resolve(root,'game.js'),'utf8');
const html=readFileSync(resolve(root,'index.html'),'utf8');
class Element {
 constructor(){this.children=[];this.style={setProperty:(key,value)=>{this.style[key]=value}};this.classes=new Set();this.classList={add:(...xs)=>xs.forEach(x=>this.classes.add(x)),remove:(...xs)=>xs.forEach(x=>this.classes.delete(x)),contains:x=>this.classes.has(x),toggle:(x,force)=>{const enabled=force??!this.classes.has(x);if(enabled)this.classes.add(x);else this.classes.delete(x);return enabled}};this.hidden=false;this.value='';this.disabled=false;this.textContent='';this._html='';this.offsetWidth=1;}
 append(...values){this.children.push(...values);}
 replaceChildren(...values){this.children=[...values]}
 set innerHTML(value){this._html=value;this.children=[];}
 get innerHTML(){return this._html;}
 removeAttribute(key){if(this.attrs)delete this.attrs[key];}
 setAttribute(key,value){this.attrs??={};this.attrs[key]=String(value)} getAttribute(key){return this.attrs?.[key]??null} addEventListener(name,fn){this.handlers??={};this.handlers[name]=fn;} click(){if(!this.disabled){this.onclick?.();this.handlers?.click?.();}} focus(){}
}
function browser(storage=new Map()){
 const els=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
 for(const [id,el] of els)el.id=id;
 const timers=[],speechTimers=[],listeners=new Map(),navigation={reloads:0};
 els.get('worldTransition').hidden=true;
 const document={
  getElementById:id=>{assert.ok(els.has(id),'Missing HTML id '+id);return els.get(id)},
  createElement:()=>new Element(),
  querySelectorAll:()=>['mapNav','collectionNav','journalNav','badgeNav','rulesNav'].map(id=>els.get(id)),
  addEventListener(name,fn){const callbacks=listeners.get(name)||[];callbacks.push(fn);listeners.set(name,callbacks)},documentElement:new Element()
 };
 const ctx=vm.createContext({document,window:{location:{reload:()=>navigation.reloads++},setTimeout:(fn,ms)=>{fn.delay=ms;speechTimers.push(fn);return fn;},clearTimeout:fn=>{const i=speechTimers.indexOf(fn);if(i>=0)speechTimers.splice(i,1);}},FarkleCore:require('../dist/core.js'),FarkleRules:require('../dist/rules.js'),FarkleAI:require('../dist/ai.js'),FarkleDialogue:require('../dist/dialogue.js'),BramfieldWorld:require('../dist/world.js'),localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},setTimeout:(fn,ms)=>{fn.delay=ms;timers.push(fn);return fn;},clearTimeout:fn=>{const i=timers.indexOf(fn);if(i>=0)timers.splice(i,1);}});
 vm.runInContext(source,ctx);
 const run=code=>vm.runInContext(code,ctx);
 const key=(key,opts={})=>{const event={key,target:{tagName:"BODY"},defaultPrevented:false,preventDefault(){this.defaultPrevented=true},...opts};for(const fn of listeners.get("keydown")||[])fn(event);return event.defaultPrevented};
 return {run,els,storage,timers,speechTimers,key,navigation};
}
function finishTransition(b){b.run('finishWorldTransition()');}
function travelUI(b,to=null){
 b.els.get('travelBtn').click();
 const grid=b.els.get('modalBody').children[0];
 const route=grid?.children.find(c=>!to||c.children[1].getAttribute('data-destination')===to);
 assert.ok(route,'route card available');route.children[1].click();
}
const rolls={oswin:0,toby:.37,edmund:.50,elsie:.7,felix:.99};
function meet(b,which='felix'){
 if(which==='marta'){b.run('goWorld("shop")');b.els.get('shopChallengeBtn').click();}
 else b.run('goWorld("tavern");spendTime(()=>'+rolls[which]+')');
 assert.equal(b.run('world.encounter.npcId'),which);
}
function encounter(b,which='felix',mode='cash',stake=null){
 meet(b,which);
 if(stake===null)stake=b.run('availableOffers(world.encounter.npcId).find(o=>o.mode==='+JSON.stringify(mode)+').stake');
 assert.equal(b.run('selectEncounterOffer('+JSON.stringify(mode)+','+stake+')'),true);
 assert.equal(b.run('openEncounter()'),true);
 assert.equal(b.run('state.opponentId'),which);
}
function gear(b){
 b.run('profile.coins=250;profile.owned.ember=1;profile.deck[0]="ember";profile.tokens=["retry"];profile.token="retry"');
}
test('fresh game opens the village and a chance encounter consumes one of five time slots',()=>{
 const b=browser();
 assert.equal(b.els.get('worldView').hidden,false);assert.equal(b.els.get('matchView').hidden,true);
 assert.equal(b.run('profile.coins'),50);assert.equal(b.run('world.slot'),0);
 b.run('goWorld("tavern");spendTime(()=>0)');
 assert.equal(b.run('world.encounter.npcId'),'oswin');assert.equal(b.run('world.slot'),1);
 assert.equal(b.els.get('encounterName').textContent,'오스윈');assert.equal(b.els.get('meetBtn').disabled,true);
 b.run('selectEncounterOffer("cash",5);openEncounter()');assert.equal(b.els.get('matchView').hidden,false);
 assert.equal(b.els.get('targetScore').textContent,'2,000');
});
test('player reaching goal starts the acquired NPC reply and equal-turn higher total wins',()=>{
 const b=browser();encounter(b,'oswin','cash',10);
 b.run('state.scores.player=2600; state.scores.ai=2300; state.turns={player:2,ai:2}; state.phase="banked"; switchTurn()');
 assert.equal(b.run('state.side'),'ai');assert.equal(b.run('state.phase'),'ai-ready');assert.equal(b.run('state.turns.player'),3);assert.equal(b.run('profile.coins'),50);
 b.run('state.scores.ai=2700; state.phase="banked"; switchTurn()');
 assert.equal(b.run('state.phase'),'done');assert.equal(b.run('profile.losses'),1);assert.equal(b.run('profile.coins'),40);assert.equal(b.run('world.accounts.oswin.coins'),160);
 assert.equal(b.run('world.encounter'),null);assert.equal(b.run('world.matches'),1);assert.equal(b.run('world.slot'),1);
});
test('equal-turn tie enters overtime repeatedly and does not consume another day slot',()=>{
 const b=browser();encounter(b,'oswin');b.run('state.scores={player:2500,ai:2500}; state.turns={player:4,ai:3}; state.side="ai"; state.phase="banked"; switchTurn()');
 assert.equal(b.run('state.overtime'),1);assert.equal(b.run('state.side'),'player');assert.equal(b.run('world.slot'),1);
 b.run('state.scores={player:2600,ai:2600}; state.turns={player:5,ai:4}; state.side="ai"; state.phase="banked"; switchTurn()');
 assert.equal(b.run('state.overtime'),2);assert.equal(b.run('profile.wins'),0);
});
test('prize choice survives refresh then transfers one of the encountered NPC dice',()=>{
 let b=browser();gear(b);encounter(b,'felix','dice');
 b.run('state.scores={player:4100,ai:4000};state.turns={player:4,ai:3};state.side="ai";state.phase="banked";switchTurn()');
 assert.equal(b.run('state.phase'),'prize');assert.equal(b.els.get('closeModal').hidden,true);
 b.run('closeModal();openModal("shop")');assert.equal(b.run('modalType'),'prize');
 b=browser(b.storage);assert.equal(b.run('state.phase'),'prize');assert.equal(b.run('modalType'),'prize');assert.equal(b.run('state.opponentId'),'felix');
 b.run('finishSettlement("player","farmer")');assert.equal(b.run('state.phase'),'done');assert.equal(b.run('profile.owned.farmer'),1);assert.equal(b.run('world.accounts.felix.owned.farmer'),undefined);
 const reload=browser(b.storage);assert.equal(reload.run('profile.owned.farmer'),1);assert.equal(reload.run('profile.wins'),1);assert.equal(reload.run('state.phase'),'lobby');assert.equal(reload.run('world.encounter'),null);
});
test('badge transfer updates the encountered NPC only and chooses remaining badge',()=>{
 const b=browser();gear(b);encounter(b,'felix','badge');
 b.run('state.scores={player:5150,ai:5000};state.turns={player:5,ai:4};state.side="ai";state.phase="banked";switchTurn()');
 assert.equal(b.run('state.phase'),'done');assert.equal(b.run('profile.tokens.includes("luck")'),true);assert.equal(b.run('world.accounts.felix.tokens.includes("luck")'),false);
 assert.equal(b.run('world.accounts.felix.token'),'retry');assert.equal(b.run('world.accounts.marta.token'),'luck');
});
test('roll outcome checkpoint and opponent identity survive refresh',()=>{
 const b=browser();encounter(b,'oswin');b.run('roll([...getDeck("player")])');
 assert.equal(b.run('state.phase'),'rolling');const outcome=b.run('JSON.stringify(state.pendingDice)');assert.equal(JSON.parse(outcome).length,6);
 const after=browser(b.storage);assert.equal(after.run('state.phase'),'rolling');assert.equal(after.run('state.opponentId'),'oswin');assert.equal(after.run('JSON.stringify(state.pendingDice)'),outcome);
});
test('v0.2 and v0.1 settled profiles migrate without modifying old save',()=>{
 const old={coins:75,owned:{bone:6,ember:2},deck:['bone','bone','bone','bone','ember','ember'],tokens:['retry'],token:'retry',wins:3,losses:2,sound:false};
 const oldJson=JSON.stringify({profile:old,match:null});
 const b=browser(new Map([['ember-farkle-v2',oldJson]]));assert.equal(b.run('profile.coins'),75);assert.equal(b.run('profile.owned.ember'),2);assert.equal(b.run('profile.wins'),3);
 assert.equal(b.storage.get('ember-farkle-v2'),oldJson);assert.equal(b.run('world.accounts.oswin.coins'),150);
});
test('shop buys local stock, updates player and merchant and persists on reload',()=>{
 let b=browser();b.run('goWorld("shop");purchase("farmer")');
 assert.equal(b.run('profile.coins'),26);assert.equal(b.run('world.stock.farmer'),1);assert.equal(b.run('world.accounts.marta.coins'),374);assert.equal(b.run('world.slot'),0);
 b=browser(b.storage);assert.equal(b.run('profile.owned.farmer'),1);assert.equal(b.run('world.stock.farmer'),1);
});
test('Edmund disallows ordinary item wagers but offers his special badge',()=>{
 const b=browser();gear(b);meet(b,'edmund');
 assert.equal(b.run('JSON.stringify(availableOffers("edmund").map(x=>x.mode))'),'["cash","cash","special-badge"]');
 assert.equal(b.run('selectEncounterOffer("dice",0)'),false);b.run('openEncounter()');assert.equal(b.run('state.phase'),'lobby');
});

test('encounter portraits share the tavern scene, and match identity stays in the side score',()=>{
 const b=browser();
 assert.equal(b.els.get('worldPortrait').hidden,true);
 b.run('goWorld("tavern");spendTime(()=>.99)');
 assert.equal(b.els.get('worldPortrait').hidden,false);
 assert.equal(b.els.get('worldForeground').hidden,false);
 assert.equal(b.els.get('worldPortrait').getAttribute('src'),'assets/characters/felix.webp');
 assert.equal(b.els.get('worldPortrait').getAttribute('alt'),'펠릭스 일러스트');
 b.run('selectEncounterOffer("cash",10);openEncounter()');
 assert.equal(b.els.get('matchPortrait').getAttribute('src'),'assets/characters/felix.webp');
 assert.equal(b.els.get('matchPortrait').getAttribute('alt'),'펠릭스 일러스트');
 assert.equal(b.els.get('rivalName').textContent,'펠릭스');
 assert.ok(!html.includes('opponent-nameplate'));
 b.run('finishSettlement("player");closeModal();goWorld("village")');
 assert.equal(b.els.get('worldPortrait').hidden,true);
 assert.equal(b.els.get('worldForeground').hidden,true);
});

test('each NPC has its own named WebP asset and matching illustration throughout encounter, match and refresh',()=>{
 const expected={oswin:'오스윈',toby:'토비',edmund:'에드먼드',marta:'마르타',elsie:'엘시',felix:'펠릭스'};
 const hashes=new Set();
 const {createHash}=require('node:crypto');
 for(const [id,name] of Object.entries(expected)){
  const path='assets/characters/'+id+'.webp';
  const asset=readFileSync(resolve(root,path));
  assert.equal(asset.subarray(0,4).toString(),'RIFF');
  assert.equal(asset.subarray(8,12).toString(),'WEBP');
  hashes.add(createHash('sha256').update(asset).digest('hex'));
  const b=browser();encounter(b,id);
  assert.equal(b.els.get('encounterName').textContent,name);
  assert.equal(b.els.get('rivalName').textContent,name);
  for(const element of ['worldPortrait','matchPortrait']){
   assert.equal(b.els.get(element).getAttribute('src'),path);
   assert.equal(b.els.get(element).getAttribute('alt'),name+' 일러스트');
  }
  const after=browser(b.storage);
  assert.equal(after.els.get('rivalName').textContent,name);
  assert.equal(after.els.get('matchPortrait').getAttribute('src'),path);
 }
 assert.equal(hashes.size,6);
});


function keyboardChoice(b,values=[1,5,2,3]){
 b.run('state.phase="choosing";state.side="player";state.dice='+JSON.stringify(values.map((value,i)=>({type:'bone',value,rot:0,key:i})))+';state.selection.clear();redraw()');
}
test('number keys select and deselect current positions; auto select and Enter bank one valid combination',()=>{
 const b=browser();encounter(b,'oswin');assert.equal(b.run('state.phase'),'ready');
 keyboardChoice(b);
 assert.equal(b.els.get('diceArea').children[0].getAttribute('aria-keyshortcuts'),'1');
 b.key('1');assert.equal(b.run('JSON.stringify([...state.selection])'),'[0]');
 b.key('1',{repeat:true});assert.equal(b.run('state.selection.size'),1);
 b.key('1');assert.equal(b.run('state.selection.size'),0);
 b.key('6');assert.equal(b.run('state.selection.size'),0);
 b.key('3');assert.equal(b.els.get('bankBtn').disabled,true);
 b.key('Enter');assert.equal(b.run('state.phase'),'choosing');assert.equal(b.run('state.scores.player'),0);
 b.key('ㅁ',{code:'KeyA'});assert.equal(b.run('state.selection.size'),0);assert.equal(b.els.get('autoBtn').textContent,'자동 선택');
 b.key('ㅁ',{code:'KeyA'});assert.equal(b.run('selectScore()'),150);assert.equal(b.els.get('autoBtn').textContent,'선택 해제');
 b.key('Enter');assert.equal(b.run('state.phase'),'banked');assert.equal(b.run('state.scores.player'),150);
 b.key('Enter');assert.equal(b.run('state.scores.player'),150);
});
test('Space keeps selected dice and rolls only remaining ones; keyboard input is blocked while rolling',()=>{
 const b=browser();encounter(b,'oswin');keyboardChoice(b);
 b.key('1');b.key(' ');assert.equal(b.run('state.phase'),'rolling');
 assert.equal(b.run('state.points'),100);assert.equal(b.run('state.held.length'),1);assert.equal(b.run('state.pendingDice.length'),3);
 const outcome=b.run('JSON.stringify(state.pendingDice)');b.key(' ');b.key('a');b.key('1');
 assert.equal(b.run('JSON.stringify(state.pendingDice)'),outcome);assert.equal(b.run('state.points'),100);
});
test('Q uses an eligible badge only once; game keys do not act on modal, form, outside match, AI or modifier inputs',()=>{
 const b=browser();
 assert.equal(b.key(' '),false);assert.equal(b.run('world.slot'),0);
 gear(b);encounter(b,'felix');
 assert.equal(b.key(' ',{target:{tagName:'SELECT'}}),false);assert.equal(b.run('state.phase'),'ready');
 b.key('q',{ctrlKey:true});assert.equal(b.run('state.tokenUsed.player'),false);
 b.run('openModal("rules")');assert.equal(b.key('q'),false);assert.equal(b.run('state.tokenUsed.player'),false);
 b.key('Escape');assert.equal(b.run('modalType'),null);
 b.key('ㅂ',{code:'KeyQ'});assert.equal(b.run('state.tokenUsed.player'),true);assert.equal(b.run('state.armed.player'),'retry');
 b.key('q');assert.equal(b.run('state.armed.player'),'retry');
 keyboardChoice(b);b.key('1',{target:{tagName:'INPUT'}});assert.equal(b.run('state.selection.size'),0);
 b.run('state.side="ai";state.phase="ai-choice";redraw()');b.key('1');b.key('a');b.key('Enter');b.key(' ');
 assert.equal(b.run('state.phase'),'ai-choice');assert.equal(b.run('state.selection.size'),0);assert.equal(b.run('state.scores.ai'),0);
});
test('contact sounds are brief, non-clipping, decay quickly and differ between pickup and release',()=>{
 const b=browser();
 const select=b.run('Array.from(contactSamples(44100,"select",()=>.77))');
 const release=b.run('Array.from(contactSamples(44100,"release",()=>.77))');
 const peak=x=>Math.max(...x.map(Math.abs));
 assert.ok(select.length/44100<.08);assert.ok(release.length/44100<.09);
 assert.ok(peak(select)>.05&&peak(select)<1);assert.ok(peak(release)>.05&&peak(release)<1);
 assert.ok(peak(select.slice(-400))<.02);assert.ok(peak(release.slice(-400))<.02);
 assert.notEqual(select[100],release[100]);
});

test('dialogue offers include only eligible stakes, review and change offer without spending more time',()=>{
 let b=browser();gear(b);meet(b,'felix');
 assert.equal(b.run('world.slot'),1);
 assert.equal(b.run('availableOffers("felix").length'),6);
 assert.equal(b.els.get('offerReview').hidden,true);
 assert.equal(b.run('selectEncounterOffer("cash",100)'),false);
 assert.equal(b.run('selectEncounterOffer("badge",0)'),true);
 assert.equal(b.els.get('offerReview').hidden,false);
 assert.equal(b.els.get('encounterOffers').hidden,true);
 assert.equal(b.els.get('offerTarget').textContent,'5,000점');
 assert.ok(b.els.get('offerAssets').textContent.includes('재기의 인장'));
 assert.equal(b.run('world.slot'),1);
 b=browser(b.storage);
 assert.equal(b.run('world.encounter.offer.mode'),'badge');
 assert.equal(b.els.get('offerReview').hidden,false);
 b.els.get('changeOfferBtn').onclick();
 assert.equal(b.run('world.encounter.offer'),null);
 assert.equal(b.els.get('offerReview').hidden,true);
 assert.equal(b.run('selectEncounterOffer("cash",15)'),true);
 b.els.get('challengeBtn').onclick();
 assert.equal(b.run('state.phase'),'ready');assert.equal(b.run('state.terms.stake'),15);
 assert.equal(b.run('world.slot'),1);assert.equal(b.run('state.terms.target'),2500);
 assert.equal(b.run('openEncounter()'),false);
});
test('selected offer is revalidated after wallet or loadout changes and on confirmation',()=>{
 const b=browser();gear(b);meet(b,'felix');
 b.run('selectEncounterOffer("dice",0);profile.deck[0]="bone"');
 assert.equal(b.run('openEncounter()'),false);
 assert.equal(b.run('world.encounter.offer'),null);
 assert.equal(b.run('state.phase'),'lobby');
 b.run('selectEncounterOffer("cash",25);profile.coins=5');
 assert.equal(b.run('openEncounter()'),false);
 assert.equal(b.run('world.encounter.offer'),null);
 assert.equal(b.run('world.slot'),1);
});
test('time scenery stays at reserved hour during negotiations, travel between local facilities, play and refresh; advances on settlement',()=>{
 let b=browser();assert.equal(b.els.get('worldIllustration').getAttribute('data-time'),'dawn');
 b.run('goWorld("village");World.work(world,profile);World.work(world,profile);renderWorld()');
 assert.equal(b.els.get('worldIllustration').getAttribute('data-time'),'noon');
 b.run('goWorld("tavern");spendTime(()=>0)');
 assert.equal(b.els.get('dayTime').textContent,'정오');assert.equal(b.run('world.slot'),3);
 assert.equal(b.els.get('worldIllustration').getAttribute('data-scene'),'assets/scenes/tavern-wide-day.webp');
 b.run('goWorld("shop")');assert.equal(b.els.get('worldIllustration').getAttribute('data-time'),'noon');
 b.run('goWorld("tavern");selectEncounterOffer("cash",5);openEncounter()');
 assert.equal(b.els.get('matchView').getAttribute('data-time'),'noon');assert.equal(b.run('state.sceneSlot'),2);
 b=browser(b.storage);assert.equal(b.els.get('matchView').getAttribute('data-time'),'noon');
 b.run('finishSettlement("player")');assert.equal(b.els.get('matchView').getAttribute('data-time'),'noon');
 b.els.get('rollBtn').onclick();
 assert.equal(b.els.get('worldIllustration').getAttribute('data-time'),'afternoon');
 assert.equal(b.els.get('dayTime').textContent,'오후');
 b.run('goWorld("tavern");for(let i=0;i<2;i++){World.meet(world,()=>.99);World.decline(world)}goWorld("village")');
 assert.equal(b.els.get('worldIllustration').getAttribute('data-time'),'night');
 assert.equal(b.els.get('dayTime').textContent,'밤');
 b.run('goWorld("tavern")');b.els.get('restBtn').onclick();finishTransition(b);assert.equal(b.els.get('worldIllustration').getAttribute('data-time'),'dawn');
});
test('battle record and daily match totals have no dedicated visible UI while internal settlement statistics and logs persist',()=>{
 const b=browser();encounter(b,'oswin');
 assert.equal(b.els.has('history'),false);assert.equal(b.els.has('record'),false);assert.equal(b.els.has('worldMatches'),false);
 assert.ok(!html.includes('대결 기록'));
 b.run('state.scores={player:2000,ai:0};finishSettlement("player")');
 assert.equal(b.run('profile.wins'),1);assert.equal(b.run('world.matches'),1);
 assert.ok(b.run('state.logs.length')>0);
 const after=browser(b.storage);assert.equal(after.run('profile.wins'),1);
});


test('v0.3 active match restores its scene from the saved encounter without resetting the game',()=>{
 let b=browser();meet(b,'oswin');b.run('selectEncounterOffer("cash",10);openEncounter()');
 const legacy=JSON.parse(b.storage.get('ember-farkle-v3'));
 delete legacy.match.sceneSlot;delete legacy.match.sceneDay;delete legacy.world.encounter.offer;
 b.storage.set('ember-farkle-v3',JSON.stringify(legacy));
 b=browser(b.storage);assert.equal(b.run('state.phase'),'ready');assert.equal(b.run('state.terms.stake'),10);
 assert.equal(b.run('state.sceneSlot'),0);assert.equal(b.run('state.sceneDay'),1);
 assert.equal(b.els.get('matchView').getAttribute('data-scene'),'assets/scenes/tavern-dawn.webp');
});

test('six NPCs have correctly named reaction art and unique dialogue, without affecting RNG or the match',()=>{
 const {createHash}=require('node:crypto');
 const hashes=new Set(),lines=new Set();
 for(const id of Object.keys(require("../dist/world.js").NPCS)){
  const b=browser();encounter(b,id);
  const path='assets/characters/reactions/'+id+'-concerned.webp';
  const image=readFileSync(resolve(root,path));
  assert.equal(image.subarray(8,12).toString(),'WEBP');
  hashes.add(createHash('sha256').update(image).digest('hex'));
  const before=b.run('JSON.stringify({scores:state.scores,turns:state.turns,phase:state.phase,slot:world.slot,coins:profile.coins})');
  b.run('react("aiBust");renderUI()');
  assert.equal(b.els.get('matchPortrait').getAttribute('src'),path);
  assert.equal(b.els.get('matchReaction').hidden,false);
  lines.add(b.els.get('reactionLine').textContent);
  assert.equal(b.run('JSON.stringify({scores:state.scores,turns:state.turns,phase:state.phase,slot:world.slot,coins:profile.coins})'),before);
  b.run('react("playerBust");renderUI()');
  assert.equal(b.els.get('matchPortrait').getAttribute('src'),'assets/characters/'+id+'.webp');
  b.run('beginSide("player")');
  assert.equal(b.els.get('matchReaction').hidden,false);
  while(b.speechTimers.length)b.speechTimers.shift()();
  assert.equal(b.els.get('matchReaction').hidden,true);
 }
 assert.equal(hashes.size,6);assert.equal(lines.size,6);
});
test('a high-scoring roll, hot dice and actual farkle trigger matching reactions that survive refresh',()=>{
 let b=browser();encounter(b,'felix');
 b.run('state.phase="rolling";state.pendingDice=[1,1,1,2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');
 assert.equal(b.run('state.reaction.event'),'playerBig');
 assert.equal(b.els.get('matchPortrait').getAttribute('data-mood'),'concerned');
 b=browser(b.storage);
 assert.equal(b.run('state.reaction.event'),'playerBig');
 keyboardChoice(b,[1,1,1,5,5,5]);b.run('state.selection=new Set([0,1,2,3,4,5]);commitSelection();redraw()');
 assert.equal(b.run('state.reaction.event'),'playerHot');
 b.run('state.phase="rolling";state.side="ai";state.pendingDice=[2,3,4,6].map(value=>({type:"bone",value}));resolveRoll()');
 assert.equal(b.run('state.reaction.event'),'aiBust');
 assert.equal(b.run('state.phase'),'bust');
});
test('win/loss receipt stays at table and settles exactly once, returning via the action control',()=>{
 for(const winner of ['player','ai']){
  const b=browser();encounter(b,'oswin','cash',10);
  b.run('state.scores={player:2500,ai:2000};finishSettlement("'+winner+'")');
  assert.equal(b.run('state.phase'),'done');
  assert.equal(b.run('modalType'),null);
  assert.equal(b.els.get('matchView').hidden,false);
  assert.equal(b.els.get('resultPanel').hidden,false);
  assert.equal(b.els.get('resultPanel').getAttribute('data-win'),String(winner==='player'));
  assert.equal(b.run('state.receipt.amount'),winner==='player'?10:-10);
  assert.equal(b.run('profile.coins'),winner==='player'?60:40);
  assert.equal(b.run('state.reaction.event'),winner+'Win');
  b.run('finishSettlement("'+winner+'")');
  assert.equal(b.run('profile.coins'),winner==='player'?60:40);
  b.els.get('rollBtn').onclick();
  assert.equal(b.run('state.phase'),'lobby');assert.equal(b.els.get('worldView').hidden,false);
  assert.equal(b.run('world.slot'),1);
 }
});
test('prize receipt closes selection and shows transferred item, not an invented coin reward',()=>{
 const b=browser();gear(b);encounter(b,'felix','dice');
 b.run('endMatch("player")');
 assert.equal(b.run('modalType'),'prize');
 b.run('finishSettlement("player","farmer")');
 assert.equal(b.run('modalType'),null);assert.equal(b.els.get('modalOverlay').hidden,true);
 assert.equal(b.run('state.receipt.amount'),0);assert.equal(b.run('state.receipt.reward'),'농부의 주사위 획득');
 assert.equal(b.els.get('resultPanel').hidden,false);
});
test('same NPC cannot be encountered again after declining, including a reload; day reset allows return',()=>{
 let b=browser();meet(b,'oswin');
 b.els.get('declineBtn').onclick();
 b=browser(b.storage);b.run('goWorld("tavern");spendTime(()=>0)');
 assert.notEqual(b.run('world.encounter.npcId'),'oswin');
 b.els.get('declineBtn').onclick();
 b.els.get('restBtn').onclick();finishTransition(b);
 meet(b,'oswin');
});
test('live browser invokes the shared NPC strategy and visibly selects its legal subset',()=>{
 const b=browser();encounter(b,'edmund','cash',5);
 b.run('state.phase="ai-choice";state.side="ai";state.dice=[1,1,5,2,3,4].map(value=>({type:"bone",value,rot:0}));state.points=0;state.tokenUsed.ai=true;aiChoose()');
 assert.equal(b.run('JSON.stringify([...state.selection])'),'[0]');
 assert.equal(b.run('state.phase'),'ai-choice');
});

test('night tavern uses scene narration alone after the final encounter is declined, including refresh and next morning',()=>{
 let b=browser();b.run('goWorld("village");for(let i=0;i<2;i++)World.work(world,profile);goWorld("tavern");for(let i=0;i<2;i++){World.meet(world,()=>.99);World.decline(world)}spendTime(()=>0)');
 assert.equal(b.run('world.slot'),5);
 assert.equal(b.els.get('dayTime').textContent,'저녁');
 assert.equal(b.els.get('encounterCard').hidden,false);
 assert.equal(b.els.get('tavernIntro').hidden,true);
 b.els.get('declineBtn').onclick();
 assert.equal(b.els.get('dayTime').textContent,'밤');
 assert.equal(b.els.get('tavernIntro').textContent,'모두가 집으로 돌아간 것 같다.');
 assert.equal(b.els.get('tavernIntro').hidden,false);
 assert.equal(b.els.get('meetBtn').hidden,true);assert.equal(b.els.get('meetBtn').disabled,true);
 assert.equal(b.els.get('worldMessage').hidden,true);
 b=browser(b.storage);
 assert.equal(b.els.get('tavernIntro').textContent,'모두가 집으로 돌아간 것 같다.');
 assert.equal(b.els.get('meetBtn').hidden,true);
 b.els.get('restBtn').onclick();finishTransition(b);b.run('goWorld("tavern")');
 assert.equal(b.run('world.day'),2);assert.equal(b.run('world.slot'),0);
 assert.equal(b.els.get('dayTime').textContent,'아침');
 assert.equal(b.els.get('tavernIntro').textContent,'오스윈이 장작불을 피워 두었다.');
 assert.equal(b.els.get('meetBtn').hidden,false);
});
test('evening final match keeps its backdrop; returning at night shows the quiet tavern and settled assets',()=>{
 const b=browser();b.run('goWorld("village");for(let i=0;i<2;i++)World.work(world,profile);goWorld("tavern");for(let i=0;i<2;i++){World.meet(world,()=>.99);World.decline(world)}spendTime(()=>0);selectEncounterOffer("cash",5);openEncounter()');
 assert.equal(b.els.get('matchView').getAttribute('data-time'),'evening');
 const before=b.run('profile.coins');
 b.run('finishSettlement("player")');b.els.get('rollBtn').onclick();
 assert.equal(b.run('profile.coins'),before+5);assert.equal(b.run('world.slot'),5);
 assert.equal(b.els.get('tavernIntro').textContent,'모두가 집으로 돌아간 것 같다.');
 assert.equal(b.els.get('meetBtn').hidden,true);
});
test('match selection uses the existing score and buttons for feedback without any dynamic guidance row',()=>{
 const b=browser();encounter(b,'oswin');assert.equal(b.els.has('hint'),false);
 keyboardChoice(b,[1,2,3,5]);b.key('2');
 assert.equal(b.els.get('selectionPoints').textContent,'불가');
 assert.equal(b.els.get('bankBtn').disabled,true);
 b.key('2');b.key('1');
 assert.equal(b.els.get('selectionPoints').textContent,'+100');
 assert.equal(b.els.get('bankBtn').disabled,false);
 assert.equal(b.els.has('hint'),false);
});

test('NPC remembers a completed match across rest and reload, and suggests a legal rematch without forcing it',()=>{
 let b=browser();encounter(b,'oswin','cash',10);
 b.run('state.scores={player:2500,ai:1750};finishSettlement("player")');
 assert.equal(b.run('World.memoryFor(world,"oswin").lastMatch.winner'),'player');
 assert.equal(b.run('World.memoryFor(world,"oswin").matches'),1);
 assert.equal(b.run('World.memoryFor(world,"felix").matches'),0);
 b.els.get('rollBtn').onclick();b.els.get('restBtn').onclick();finishTransition(b);b=browser(b.storage);
 meet(b,'oswin');
 assert.ok(b.els.get('encounterLine').textContent.includes('지난번'));
 assert.equal(b.els.get('encounterOffers').children[0].children[0].textContent,'지난번처럼 10크렌을 걸지.');
 assert.equal(b.run('world.encounter.offer'),null);
 assert.equal(b.run('World.memoryFor(world,"oswin").meetings'),1);
 assert.equal(b.run('selectEncounterOffer("cash",5)'),true);
});
test('declining once is remembered without an invented match, and rest while talking counts as a passed encounter',()=>{
 let b=browser();meet(b,'toby');b.els.get('declineBtn').onclick();
 assert.equal(b.run('World.memoryFor(world,"toby").lastMeeting.outcome'),'declined');
 assert.equal(b.run('World.memoryFor(world,"toby").lastMatch'),null);
 b.els.get('restBtn').onclick();finishTransition(b);meet(b,'toby');
 assert.ok(b.els.get('encounterLine').textContent.includes('오늘'));
 assert.equal(b.run('World.memoryFor(world,"toby").meetings'),1);
 b.els.get('restBtn').onclick();finishTransition(b);
 assert.equal(b.run('World.memoryFor(world,"toby").meetings'),2);
 assert.equal(b.run('World.memoryFor(world,"toby").matches'),0);
});
test('NPC remembers specific lost die only after prize selection and prefers reclaiming it over a more valuable eligible die',()=>{
 let b=browser();gear(b);encounter(b,'felix','dice');
 b.run('endMatch("player")');
 assert.equal(b.run('World.memoryFor(world,"felix").lastMatch'),null);
 b=browser(b.storage);assert.equal(b.run('state.phase'),'prize');
 b.run('finishSettlement("player","farmer")');
 assert.equal(b.run('World.memoryFor(world,"felix").claims[0].id'),'farmer');
 assert.equal(b.run('World.memoryFor(world,"felix").matches'),1);
 b.run('finishSettlement("player","farmer")');
 assert.equal(b.run('World.memoryFor(world,"felix").matches'),1);
 b.els.get('rollBtn').onclick();b.els.get('restBtn').onclick();finishTransition(b);b=browser(b.storage);
 b.run('profile.deck[1]="farmer";save()');meet(b,'felix');
 assert.ok(b.els.get('encounterLine').textContent.includes('농부의 주사위'));
 assert.equal(b.els.get('encounterOffers').children[0].children[0].textContent,'그때의 주사위를 다시 걸지.');
 b.run('selectEncounterOffer("dice",0)');
 assert.ok(b.els.get('encounterLine').textContent.includes('농부의 주사위'));
 b.run('openEncounter();endMatch("ai")');
 assert.equal(b.run('profile.owned.farmer'),undefined);
 assert.equal(b.run('profile.owned.ember'),1);
 assert.equal(b.run('state.receipt.dice[0]'),'farmer');
 assert.equal(b.run('World.memoryFor(world,"felix").claims.length'),0);
});
test('claim for unequipped dice cannot be represented as a legal recovery wager',()=>{
 const b=browser();gear(b);encounter(b,'felix','dice');b.run('finishSettlement("player","farmer")');
 b.els.get('rollBtn').onclick();b.els.get('restBtn').onclick();finishTransition(b);meet(b,'felix');
 assert.ok(b.els.get('encounterLine').textContent.includes('농부의 주사위'));
 assert.equal(b.run('Dialogue.recoverable(world,"felix",profile,availableOffers("felix"))'),null);
 assert.equal(b.run('Dialogue.reply(world,"felix",profile,{mode:"dice",stake:0},availableOffers("felix"))'),null);
 b.run('profile.owned.farmer=0;renderWorld()');
 assert.ok(!b.els.get('encounterLine').textContent.includes('농부의 주사위'));
});
test('general badge claim is restored by the normal badge wager and cleared after recovery',()=>{
 const b=browser();gear(b);encounter(b,'felix','badge');b.run('finishSettlement("player")');
 assert.equal(b.run('World.memoryFor(world,"felix").claims[0].id'),'luck');
 b.els.get('rollBtn').onclick();b.els.get('restBtn').onclick();finishTransition(b);b.run('profile.token="luck"');meet(b,'felix');
 assert.ok(b.els.get('encounterLine').textContent.includes('소박한 행운의 징표'));
 assert.equal(b.els.get('encounterOffers').children[0].children[0].textContent,'지난번 징표를 다시 걸어보자.');
 b.run('selectEncounterOffer("badge",0);openEncounter();endMatch("ai")');
 assert.equal(b.run('World.memoryFor(world,"felix").claims.length'),0);
 assert.equal(b.run('profile.tokens.includes("luck")'),false);
 assert.equal(b.run('world.accounts.felix.tokens.includes("luck")'),true);
});
test('pre-v0.6.2 save keeps all assets and has no fabricated NPC history',()=>{
 let b=browser();gear(b);b.run('save()');
 const old=JSON.parse(b.storage.get('ember-farkle-v3'));delete old.world.memories;
 old.profile.wins=20;old.profile.losses=10;
 b.storage.set('ember-farkle-v3',JSON.stringify(old));b=browser(b.storage);meet(b,'felix');
 assert.equal(b.run('profile.wins'),20);assert.equal(b.run('profile.owned.ember'),1);
 assert.equal(b.run('World.memoryFor(world,"felix").matches'),0);
 assert.ok(b.els.get('encounterLine').textContent.includes('여행길에는'));
});

test('appearance plays on a new encounter once, not on offers, navigation, reload or the match portrait',()=>{
 const b=browser(),portrait=b.els.get('worldPortrait');
 assert.equal(portrait.classList.contains('npc-arrival'),false);
 meet(b,'felix');assert.equal(portrait.classList.contains('npc-arrival'),true);
 b.run('selectEncounterOffer("cash",10);clearEncounterOffer()');
 assert.equal(portrait.classList.contains('npc-arrival'),true);
 portrait.onanimationend({animationName:'npc-arrival'});
 b.run('renderWorld();selectEncounterOffer("cash",10);clearEncounterOffer()');
 assert.equal(portrait.classList.contains('npc-arrival'),false);
 b.run('goWorld("shop");goWorld("tavern")');
 assert.equal(portrait.classList.contains('npc-arrival'),false);
 const reloaded=browser(b.storage);assert.equal(reloaded.els.get('worldPortrait').classList.contains('npc-arrival'),false);
 b.run('selectEncounterOffer("cash",10);openEncounter()');
 assert.equal(b.els.get('matchPortrait').classList.contains('npc-arrival'),false);
 assert.equal(portrait.classList.contains('npc-arrival'),false);
 b.run('finishSettlement("player");goWorld("tavern");spendTime(()=>0)');
 assert.equal(portrait.classList.contains('npc-arrival'),true);
 assert.equal(b.run('world.encounter.npcId'),'oswin');
});
test('late image decoding cannot replay an old arrival on a different encounter',async()=>{
 const b=browser(),portrait=b.els.get('worldPortrait'),pending=[];
 portrait.decode=()=>new Promise(resolve=>pending.push(resolve));
 meet(b,'oswin');assert.equal(portrait.classList.contains('npc-arrival-pending'),true);
 b.els.get('declineBtn').click();assert.equal(portrait.classList.contains('npc-arrival-pending'),false);
 b.run('spendTime(()=>.99)');
 assert.equal(portrait.classList.contains('npc-arrival-pending'),true);
 pending[0]();await Promise.resolve();
 assert.equal(portrait.classList.contains('npc-arrival'),false);
 pending[1]();await Promise.resolve();
 assert.equal(portrait.classList.contains('npc-arrival'),true);
 assert.equal(portrait.getAttribute('src'),'assets/characters/felix.webp');
});
test('settings reset requires confirmation, clears only game save keys and returns to a fresh world',()=>{
 const b=browser();encounter(b,'oswin','cash',5);b.run('finishSettlement("player");goWorld("tavern");World.rest(world);goWorld("shop");purchase("farmer")');
 b.storage.set('ember-farkle-v1','old');b.storage.set('ember-farkle-v2','old');b.storage.set('unrelated','preserve');
 b.els.get('settingsBtn').click();assert.equal(b.run('modalType'),'settings');
 b.els.get('modalBody').children[1].click();assert.equal(b.run('modalType'),'reset');
 b.els.get('modalBody').children[1].children[0].click();assert.equal(b.run('modalType'),'settings');
 assert.equal(b.navigation.reloads,0);assert.ok(b.storage.has('ember-farkle-v3'));
 b.els.get('modalBody').children[1].click();b.els.get('modalBody').children[1].children[1].click();
 assert.equal(b.navigation.reloads,1);for(const v of [1,2,3])assert.equal(b.storage.has('ember-farkle-v'+v),false);
 assert.equal(b.storage.get('unrelated'),'preserve');
 const fresh=browser(b.storage);assert.equal(fresh.run('world.day'),1);assert.equal(fresh.run('world.slot'),0);
 assert.equal(fresh.run('profile.coins'),50);assert.equal(fresh.run('world.stock.farmer'),2);
 assert.equal(fresh.run('Object.keys(world.memories).length'),0);
});
test('settings never deletes an active match and the reset function is guarded',()=>{
 const b=browser();encounter(b,'oswin','cash',5);
 b.els.get('settingsBtn').click();assert.equal(b.els.get('modalBody').children[1].disabled,true);
 b.run('openModal("reset");resetGame()');assert.equal(b.navigation.reloads,0);
 assert.equal(b.els.get('modalBody').children[1].children[1].disabled,true);
 assert.equal(b.run('state.phase'),'ready');assert.ok(b.storage.has('ember-farkle-v3'));
});
test('visual-novel layout shows the right person at the shop and tavern across navigation and reload',()=>{
 const b=browser(),view=b.els.get('worldView');
 assert.equal(view.getAttribute('data-place'),'village');
 gear(b);meet(b,'felix');
 assert.equal(view.getAttribute('data-place'),'tavern');
 const offers=b.els.get('encounterOffers');
 assert.equal(offers.children.length,b.run('availableOffers("felix").length'));
 assert.equal(offers.children.length,6);
 offers.children[0].click();
 assert.equal(offers.hidden,true);assert.equal(b.els.get('offerReview').hidden,false);
 b.els.get('changeOfferBtn').click();
 assert.equal(offers.hidden,false);assert.equal(b.els.get('offerReview').hidden,true);
 b.run('goWorld("shop")');assert.equal(view.getAttribute('data-place'),'tavern');
 const resumed=browser(b.storage);assert.equal(resumed.els.get('worldView').getAttribute('data-place'),'tavern');
 resumed.run('selectEncounterOffer("dice",0);openEncounter()');
 assert.equal(resumed.els.get('worldView').hidden,true);assert.equal(resumed.els.get('matchView').hidden,false);
 resumed.run('finishSettlement("player","farmer");goWorld("tavern")');resumed.els.get('returnHubBtn').click();resumed.els.get('visitShop').click();
 assert.equal(resumed.els.get('worldView').getAttribute('data-place'),'shop');
 assert.equal(resumed.els.get('worldPortrait').getAttribute('src'),'assets/characters/marta.webp');
});

test('full-screen tavern uses each wide scene and keeps the shared footer actions appropriate to the encounter',()=>{
 let b=browser();b.run('goWorld("tavern")');
 assert.equal(b.els.get('worldIllustration').getAttribute('data-scene'),'assets/scenes/tavern-wide-dawn.webp');
 assert.equal(b.els.get('declineBtn').hidden,true);
 b.run('spendTime(()=>0)');assert.equal(b.els.get('declineBtn').hidden,false);
 b.els.get('declineBtn').click();assert.equal(b.els.get('declineBtn').hidden,true);
 assert.equal(b.els.get('worldIllustration').getAttribute('data-scene'),'assets/scenes/tavern-wide-day.webp');
 b.run('spendTime(()=>.99);goWorld("shop")');assert.equal(b.els.get('declineBtn').hidden,false);
 b=browser(b.storage);assert.equal(b.els.get('declineBtn').hidden,false);
 b.run('goWorld("tavern")');assert.equal(b.els.get('declineBtn').hidden,false);
 b.els.get('declineBtn').click();b.run('spendTime(()=>0)');b.els.get('declineBtn').click();
 assert.equal(b.els.get('worldIllustration').getAttribute('data-scene'),'assets/scenes/tavern-wide-dusk.webp');
 for(let i=0;i<2;i++){b.run('spendTime(()=>0)');b.els.get('declineBtn').click()}
 assert.equal(b.els.get('worldIllustration').getAttribute('data-scene'),'assets/scenes/tavern-wide-night.webp');
 assert.equal(b.els.get('restBtn').hidden,false);assert.equal(b.els.get('meetBtn').hidden,true);
 b.els.get('restBtn').click();finishTransition(b);assert.equal(b.els.get('worldView').getAttribute('data-place'),'village');
});
test('clean tavern dialogue hides empty equipment slots, retains actual gear and keeps all wager terms',()=>{
 const b=browser();meet(b,'oswin');
 const equipment=b.els.get('encounterEquipment'),offers=b.els.get('encounterOffers');
 assert.equal(equipment.hidden,true);assert.equal(equipment.textContent,'');
 assert.equal(offers.children[0].children[0].textContent,'5크렌을 걸지.');
 assert.equal(offers.children[0].children[1].textContent,'2,000점');
 offers.children[0].click();assert.equal(b.els.get('offerReview').hidden,false);
 assert.equal(b.run('world.encounter.offer.stake'),5);assert.equal(b.els.get('offerTarget').textContent,'2,000점');
 b.run('clearEncounterOffer();World.rest(world);goWorld("tavern");spendTime(()=>.50)');
 assert.equal(b.run('world.encounter.npcId'),'edmund');
 assert.equal(equipment.hidden,false);assert.ok(equipment.textContent.startsWith('특수 주사위: '));
 assert.ok(equipment.textContent.includes('징표: 참나무 징표'));assert.ok(!equipment.textContent.includes('없음'));
 b.run('World.rest(world);goWorld("tavern");World.meet(world,()=>.99);renderWorld()');
 assert.equal(equipment.hidden,false);assert.ok(equipment.textContent.includes('특수 주사위: '));
 assert.ok(equipment.textContent.includes('징표: '));
 b.run('world.accounts.felix.deck=Array(6).fill("bone");renderWorld()');
 assert.equal(equipment.hidden,false);assert.ok(equipment.textContent.startsWith('징표: '));
 b.run('world.accounts.felix.token=null;renderWorld()');
 assert.equal(equipment.hidden,true);assert.equal(equipment.textContent,'');
});
test('legacy save migration starts economy on the present day; reload never repeats work, shipment or travel',()=>{
 let b=browser();const saved=JSON.parse(b.storage.get('ember-farkle-v3'));
 delete saved.world.economy;saved.world.day=19;saved.world.accounts.oswin.coins=3;saved.world.stock.farmer=0;saved.profile.coins=37;
 b.storage.set('ember-farkle-v3',JSON.stringify(saved));b=browser(b.storage);
 assert.equal(b.run('world.economy.updatedDay'),19);assert.equal(b.run('world.accounts.oswin.coins'),3);
 assert.equal(b.run('world.stock.farmer'),0);assert.equal(b.run('World.activityFor(world,"oswin").lastWork'),null);
 b.run('World.rest(world,()=>.5);goWorld("shop")');
 assert.equal(b.run('world.day'),20);assert.match(b.els.get('shopLine').textContent,/새 물건이 들어왔/);
 assert.equal(b.run('World.isPresent(world,"felix")'),false);assert.equal(b.run('profile.coins'),37);
 const before=b.run('JSON.stringify(world)');b=browser(b.storage);
 assert.equal(b.run('JSON.stringify(world)'),before);assert.equal(b.run('profile.coins'),37);
 b.run('World.rest(world,()=>.5);goWorld("tavern")');assert.equal(b.run('World.isPresent(world,"felix")'),true);
});

// v0.7.1 — table props and pickup/shake/throw are presentation only.
async function nextTimer(b){
 assert.ok(b.timers.length,'expected an animation timer');
 b.timers.shift()();
 await new Promise(resolve=>setImmediate(resolve));
}
test('A and the auto button toggle between best selection and clearing any selection',()=>{
 const b=browser();encounter(b,'oswin');keyboardChoice(b,[1,5,2,3]);
 b.key('a');assert.equal(b.run('selectScore()'),150);
 b.key('a',{repeat:true});assert.equal(b.run('selectScore()'),150);
 b.els.get('autoBtn').onclick();assert.equal(b.run('state.selection.size'),0);
 b.key('3');assert.equal(b.run('selectScore()'),-1);
 b.key('a');assert.equal(b.run('state.selection.size'),0);
 b.els.get('autoBtn').onclick();assert.equal(b.run('selectScore()'),150);
 assert.equal(b.els.get('diceKeys').children[0].textContent,'1');
 assert.equal(b.els.get('diceKeys').children[3].textContent,'4');
 assert.equal(b.els.get('heldArea').children.length,0); // no empty guides
});
test('equipped badge props are absent without equipment, and reflect activation and use',()=>{
 const b=browser();gear(b);encounter(b,'felix');
 const mine=b.els.get('playerTableBadge'),rival=b.els.get('rivalTableBadge'),control=b.els.get('tokenBtn');
 assert.equal(mine.hidden,false);assert.equal(mine.getAttribute('data-badge'),'retry');
 assert.equal(rival.hidden,false);assert.equal(rival.getAttribute('data-badge'),'luck');
 assert.equal(control.disabled,false);assert.equal(mine.getAttribute('data-state'),'ready');
 mine.click();assert.equal(b.run('state.tokenUsed.player'),false);
 b.key('q',{target:{tagName:'BUTTON',closest:selector=>selector.includes('.actions')}});assert.equal(b.run('state.armed.player'),'retry');assert.equal(mine.getAttribute('data-state'),'armed');
 assert.equal(control.disabled,true);b.run('state.armed.player=null;renderUI()');assert.equal(mine.getAttribute('data-state'),'used');
 b.run('state.tokenUsed.ai=true;renderUI()');assert.equal(rival.getAttribute('data-state'),'used');
 const c=browser();encounter(c,'oswin');assert.equal(c.els.get('playerTableBadge').hidden,true);assert.equal(c.els.get('rivalTableBadge').hidden,true);
 assert.equal(c.els.get('tokenBtn').disabled,true);assert.equal(c.els.get('tokenBtn').textContent,'징표 없음');
 assert.match(html,/<div id="playerTableBadge"[^>]*role="img"/);assert.match(html,/<button id="tokenBtn"[^>]*data-shortcut="Q"/);
});
test('pickup moves only loose dice into cup before shaking and throwing; held dice stay',async()=>{
 const b=browser();encounter(b,'oswin');keyboardChoice(b);
 b.run('const soundCalls=[];sound=(...args)=>soundCalls.push(args);diceFor=types=>types.map((type,i)=>({type,value:1,rot:0,key:i}))');
 b.key('1');b.key(' ');
 const area=b.els.get('diceArea'),cup=b.els.get('cup'),held=b.els.get('heldArea');
 assert.equal(b.run('rollVisual.stage'),'collect');assert.equal(area.children.length,3);
 assert.ok(area.children.every(n=>n.classList.contains('collecting-die')));
 assert.equal(cup.classList.contains('collecting-cup'),true);assert.equal(cup.classList.contains('shaking'),false);
 assert.equal(held.children.length,1);assert.equal(b.run('JSON.stringify(soundCalls.slice(-1))'),'[["gather",3]]');
 const checkpoint=b.run('JSON.stringify(state.pendingDice)');
 const refreshed=browser(b.storage);assert.equal(refreshed.run('JSON.stringify(state.pendingDice)'),checkpoint);
 assert.ok(refreshed.els.get('diceArea').children.every(n=>n.classList.contains('in-cup')));
 await nextTimer(b);
 assert.equal(b.run('rollVisual.stage'),'shake');assert.ok(area.children.every(n=>n.classList.contains('in-cup')));
 assert.equal(cup.classList.contains('shaking'),true);assert.equal(held.children.length,1);
 assert.equal(b.run('JSON.stringify(soundCalls.slice(-2))'),'[["gather",3],["shake"]]');
 await nextTimer(b);
 assert.equal(b.run('rollVisual.stage'),'throw');assert.ok(area.children.every(n=>n.classList.contains('rolling')&&!n.classList.contains('in-cup')));
 assert.equal(b.run('JSON.stringify(state.dice)'),checkpoint);assert.equal(held.children.length,1);
 await nextTimer(b);assert.equal(b.run('state.phase'),'choosing');assert.equal(b.run('rollVisual'),null);assert.equal(cup.classList.contains('shaking'),false);
});
test('single-die badge pickup hides only the selected die and preserves the rest',async()=>{
 const b=browser();b.run('profile.tokens=["luck"];profile.token="luck"');encounter(b,'oswin');keyboardChoice(b);
 b.key('2');const original=b.run('JSON.stringify(state.dice.filter((_,i)=>i!==1))');b.key('q');
 const area=b.els.get('diceArea');assert.equal(b.run('JSON.stringify(rollVisual.only)'),'[1]');assert.equal(area.children.filter(n=>n.classList.contains('collecting-die')).length,1);
 await nextTimer(b);assert.equal(area.children.length,4);assert.equal(area.children.filter(n=>n.classList.contains('in-cup')).length,1);assert.ok(area.children[1].classList.contains('in-cup'));
 await nextTimer(b);assert.equal(area.children.filter(n=>n.classList.contains('rolling')).length,1);
 assert.equal(b.run('JSON.stringify(state.dice.filter((_,i)=>i!==1))'),original);
 await nextTimer(b);assert.equal(b.run('state.tokenUsed.player'),true);
});
test('hot dice pick up all six including previously held ones before shaking',async()=>{
 const b=browser();encounter(b,'oswin');keyboardChoice(b,[1,5]);
 b.run('state.held=[1,5,1,5].map(value=>({type:"bone",value,rot:0}));state.points=300;redraw()');
 b.key('a');b.key(' ');assert.equal(b.run('state.points'),450);
 assert.equal(b.els.get('heldArea').children.length,0);assert.equal(b.els.get('diceArea').children.length,6);
 assert.ok(b.els.get('diceArea').children.every(n=>n.classList.contains('collecting-die')));
 assert.equal(b.run('state.pendingDice.length'),6);
 await nextTimer(b);assert.equal(b.run('rollVisual.stage'),'shake');assert.equal(b.els.get('diceArea').children.length,0);
});
test('seven distinct badge webp assets exist and the playing surface contains no guide elements',()=>{
 const {createHash}=require('node:crypto');const hashes=new Set();
 for(const id of ['retry','dawn','smith','luck','oak','fish','compass']){
  const asset=readFileSync(resolve(root,'assets/badges/'+id+'.webp'));
  assert.equal(asset.subarray(8,12).toString(),'WEBP');hashes.add(createHash('sha256').update(asset).digest('hex'));
 }
 assert.equal(hashes.size,7);
 const tray=html.split('<section class="tray"')[1].split('</section>')[0];
 assert.ok(!/tray-engraving|tray-corner|tray-caption|turnPoints|selectionPoints|diceCount|notice/.test(tray));
});

test('unboxed number labels reflect current dice positions only during player selection',()=>{
 const b=browser();encounter(b,'oswin');keyboardChoice(b,[1,2,3,4,5,6]);
 const labels=()=>b.els.get('diceKeys').children.map(n=>n.textContent);
 assert.deepEqual(labels(),['1','2','3','4','5','6']);
 b.key('1');assert.deepEqual(labels(),['1','2','3','4','5','6']);
 b.key('a');assert.deepEqual(labels(),['1','2','3','4','5','6']);
 keyboardChoice(b,[1,5,3]);assert.deepEqual(labels(),['1','2','3']);
 b.run('state.phase="ai-choice";state.side="ai";redraw()');assert.deepEqual(labels(),[]);
});

test('Krendel and Kren are displayed while existing wallets and numeric stakes remain intact',()=>{
 const b=browser();assert.equal(b.run('World.KINGDOM.name'),'크렌델 왕국');assert.equal(b.run('World.KINGDOM.currency'),'크렌');
 assert.match(html,/크렌델 왕국/);assert.match(html,/소지금 · 크렌/);
 b.run('profile.coins=73;save()');const r=browser(b.storage);assert.equal(r.run('profile.coins'),73);
 encounter(r,'oswin','cash',10);
 assert.equal(r.els.get('wagerMode').textContent,'크렌 내기');assert.equal(r.els.get('wagerPlayer').textContent,'10 크렌');
 r.run('finishSettlement("player")');assert.equal(r.run('profile.coins'),83);assert.equal(r.run('state.receipt.reward'),'+10 크렌');
});
test('open shop displays Marta, browses four real items and buys at unchanged cost without consuming time',()=>{
 let b=browser();b.els.get('visitShop').click();
 assert.equal(b.els.get('shopMerchant').hidden,false);assert.equal(b.els.get('shopCatalog').hidden,true);
 assert.equal(b.els.get('worldPortrait').getAttribute('src'),'assets/characters/marta.webp');
 assert.equal(b.els.get('worldIllustration').getAttribute('data-scene'),'assets/scenes/shop-wide-dawn.webp');
 assert.match(b.els.get('shopLine').textContent,/어서 오세요/);
 b.els.get('shopBrowseBtn').click();assert.equal(b.els.get('shopCatalog').hidden,false);assert.equal(b.els.get('shopItems').children.length,4);
 b.run('purchase("farmer")');assert.equal(b.run('profile.coins'),26);assert.equal(b.run('world.stock.farmer'),1);
 assert.equal(b.run('world.slot'),0);assert.equal(b.run('world.met.marta'),undefined);assert.match(b.els.get('shopLine').textContent,/좋은 거래/);
 b.els.get('shopBackBtn').click();assert.equal(b.els.get('shopChoices').hidden,false);assert.equal(b.els.get('shopCatalog').hidden,true);
 b=browser(b.storage);assert.equal(b.run('profile.coins'),26);assert.equal(b.els.get('shopMerchant').hidden,false);
});
test('shop closes when Marta goes to the tavern and at night, and opens on the next day',()=>{
 const b=browser();b.run('world.slot=4;goWorld("shop")');
 assert.equal(b.els.get('worldPortrait').hidden,true);assert.equal(b.els.get('shopClosed').hidden,false);assert.match(b.els.get('shopClosedLine').textContent,/선술집/);
 b.run('purchase("farmer")');assert.equal(b.run('profile.coins'),50);
 b.run('goWorld("tavern");spendTime(()=>.65)');assert.equal(b.run('world.encounter.npcId'),'marta');
 assert.equal(b.els.get('encounterCard').hidden,false);
 b.run('goWorld("shop")');assert.equal(b.run('world.place'),'tavern');
 b.els.get('declineBtn').click();b.els.get('returnHubBtn').click();b.els.get('visitShop').click();
 assert.equal(b.els.get('worldIllustration').getAttribute('data-scene'),'assets/scenes/shop-wide-night.webp');
 assert.match(b.els.get('shopClosedLine').textContent,/닫혀/);
 b.run('goWorld("tavern")');b.els.get('restBtn').click();finishTransition(b);b.els.get('visitShop').click();assert.equal(b.els.get('worldPortrait').hidden,false);
 b.run('world.slot=4;renderWorld()');assert.equal(b.run('World.shopOpen(world)'),true);assert.equal(b.els.get('shopMerchant').hidden,false);
});
test('a shop challenge consumes one encounter, survives reload, uses shop backdrop and returns to shop after settlement',()=>{
 let b=browser();b.run('goWorld("shop")');b.els.get('shopChallengeBtn').click();
 assert.equal(b.run('world.encounter.place'),'shop');assert.equal(b.run('world.slot'),1);assert.equal(b.run('world.met.marta'),1);
 assert.equal(b.els.get('shopPanel').hidden,true);assert.equal(b.els.get('encounterCard').hidden,false);
 b=browser(b.storage);assert.equal(b.els.get('encounterCard').hidden,false);
 assert.equal(b.run('selectEncounterOffer("cash",10);openEncounter()'),true);
 assert.equal(b.run('state.scenePlace'),'shop');assert.match(b.els.get('matchLocation').textContent,/잡화점/);
 assert.match(b.els.get('matchView').getAttribute('data-scene'),/shop-wide-dawn/);
 b=browser(b.storage);assert.equal(b.run('state.scenePlace'),'shop');assert.equal(b.run('state.opponentId'),'marta');
 b.run('finishSettlement("player")');assert.equal(b.run('profile.coins'),60);assert.equal(b.run('world.place'),'shop');assert.equal(b.els.get('rollBtn').textContent,'잡화점으로 돌아가기');
 b.els.get('rollBtn').click();assert.equal(b.els.get('shopMerchant').hidden,false);assert.equal(b.els.get('shopChallengeBtn').hidden,true);
 b.run('world.slot=4;goWorld("tavern")');assert.equal(b.run('World.tavernNpcs(world).includes("marta")'),false);
});
test('declining a shop challenge still counts for the day, but shopping is allowed afterward',()=>{
 const b=browser();b.run('goWorld("shop")');b.els.get('shopChallengeBtn').click();b.els.get('declineBtn').click();
 assert.equal(b.run('world.slot'),1);assert.equal(b.run('world.encounter'),null);assert.equal(b.els.get('shopChallengeBtn').hidden,true);
 b.els.get('shopBrowseBtn').click();b.run('purchase("farmer")');assert.equal(b.run('profile.coins'),26);assert.equal(b.run('world.slot'),1);
});
test('a legacy pre-schedule Marta tavern encounter remains at the tavern on reload',()=>{
 const b=browser();const raw=JSON.parse(b.storage.get('ember-farkle-v3'));
 raw.world.place='tavern';raw.world.slot=1;raw.world.met={marta:1};
 raw.world.encounter={npcId:'marta',day:1,slot:0,started:false,offer:{mode:'cash',stake:10}};
 b.storage.set('ember-farkle-v3',JSON.stringify(raw));const r=browser(b.storage);
 assert.equal(r.els.get('encounterCard').hidden,false);r.run('goWorld("shop")');assert.equal(r.run('world.place'),'tavern');
 r.run('goWorld("tavern")');assert.equal(r.run('openEncounter()'),true);assert.equal(r.run('state.scenePlace'),'tavern');
});

test('number row is separate from rotated dice, reflects selection and clears before rolling',()=>{
 const b=browser();encounter(b,'oswin');keyboardChoice(b,[1,5,2,3,4,6]);
 const area=b.els.get('diceArea'),keys=b.els.get('diceKeys');
 assert.equal(area.children.length,6);
 assert.equal(keys.children.length,6);
 assert.ok(area.children.every(n=>n.children.length===1)); // cube only
 assert.ok(keys.children.every((n,i)=>n.textContent===String(i+1)));
 b.key('1');assert.ok(keys.children[0].classList.contains('selected-key'));
 assert.ok(!keys.children[1].classList.contains('selected-key'));
 b.key('1');assert.ok(!keys.children[0].classList.contains('selected-key'));
 b.key('2');b.key(' ');assert.equal(keys.children.length,0);assert.equal(area.children.length,5);
});

test('table metrics retain complete score and remaining dice values without numeric ellipsis',()=>{
 const b=browser();encounter(b,'oswin');keyboardChoice(b,[1,1,1,1,1,1]);
 b.run('state.points=12350;redraw()');b.key('a');
 assert.equal(b.els.get('turnPoints').innerHTML,'12,350 <small>점</small>');
 assert.equal(b.els.get('selectionPoints').textContent,'+8,000');
 assert.equal(b.els.get('diceCount').textContent,'6 / 6');
 const css=readFileSync(resolve(root,'style.css'),'utf8');
 assert.match(css,/grid-template-columns:170px 156px 144px minmax\(0,1fr\)/);
 assert.match(css,/\.match-view \.table-metric strong\{[^}]*flex-shrink:0[^}]*overflow:visible[^}]*text-overflow:clip/);
});

test('work button stops after two paid shifts, survives reload and resets next day',()=>{
 let b=browser();const coins=b.run('profile.coins');let earned=0;
 assert.equal(b.els.get('workBtn').disabled,false);
 for(let i=1;i<=2;i++){
  b.els.get('workBtn').click();finishTransition(b);assert.equal(b.run('world.workCount'),i);
  assert.equal(b.run('profile.coins'),coins+earned);
  earned+=b.run('World.workResult(world).pay');b.els.get('workFinishBtn').click();
  assert.equal(b.run('profile.coins'),coins+earned);
 }
 assert.equal(b.run('world.slot'),2);assert.equal(b.els.get('workBtn').disabled,true);
 assert.equal(b.els.get('workStatus').textContent,'+5크렌');assert.equal(b.els.get('workBtn').title,'오늘의 일거리는 모두 끝났다.');
 b.els.get('workBtn').click();finishTransition(b);assert.equal(b.run('profile.coins'),coins+earned);
 b=browser(b.storage);assert.equal(b.els.get('workBtn').disabled,true);assert.equal(b.run('world.workCount'),2);
 b.run('goWorld("tavern")');assert.equal(b.els.get('meetBtn').disabled,false);b.run('goWorld("village")');
 b.run('goWorld("tavern")');b.els.get('restBtn').click();finishTransition(b);assert.equal(b.run('world.workCount'),0);assert.equal(b.els.get('workBtn').disabled,false);
 b.els.get('workBtn').click();finishTransition(b);earned+=b.run('World.workResult(world).pay');b.els.get('workFinishBtn').click();
 assert.equal(b.run('profile.coins'),coins+earned);
});
test('legacy save infers completed shifts independently of NPC encounters',()=>{
 let b=browser();b.run('World.work(world,profile);World.work(world,profile);goWorld("tavern");spendTime(()=>0);World.decline(world);goWorld("village")');
 const saved=JSON.parse(b.storage.get('ember-farkle-v3'));delete saved.world.workCount;b.storage.set('ember-farkle-v3',JSON.stringify(saved));
 b=browser(b.storage);assert.equal(b.run('world.workCount'),2);assert.equal(b.run('world.slot'),3);assert.equal(b.els.get('workBtn').disabled,true);
 assert.equal(b.run('profile.coins'),60);
});

test('badge-use button and Q share live eligibility; board prop never activates a badge',()=>{
 const b=browser();b.run('profile.tokens=["luck"];profile.token="luck"');encounter(b,'oswin');
 const control=b.els.get('tokenBtn'),prop=b.els.get('playerTableBadge');
 assert.equal(control.disabled,true);b.key('q');assert.equal(b.run('state.tokenUsed.player'),false);
 keyboardChoice(b,[1,5,2,3]);assert.equal(control.disabled,true);
 b.key('1');b.key('2');assert.equal(control.disabled,true);b.key('q');assert.equal(b.run('state.tokenUsed.player'),false);
 b.key('2');assert.equal(control.disabled,false);prop.click();assert.equal(b.run('state.tokenUsed.player'),false);
 control.click();assert.equal(b.run('state.tokenUsed.player'),true);assert.equal(prop.getAttribute('data-state'),'used');
 assert.equal(control.disabled,true);b.key('q');assert.equal(b.run('state.phase'),'rolling');
});


test('special badge challenge shows exact regional maximum, locks terms, and transfers only the unique reward on winning',()=>{
 let b=browser();meet(b,'edmund');
 const offers=b.els.get('encounterOffers');
 const offer=offers.children.find(x=>x.children[0].textContent==='크게 한 판 해보자고.');
 assert.ok(offer);assert.equal(offer.children[1].textContent,'10,000점');
 offer.click();
 assert.equal(b.els.get('offerAssets').textContent,'나: 30크렌 / 에드먼드: 참나무 징표');
 assert.equal(b.run('openEncounter()'),true);assert.equal(b.run('state.terms.target'),10000);
 assert.equal(b.els.get('wagerPlayer').textContent,'30 크렌');assert.equal(b.els.get('wagerRival').textContent,'참나무 징표');
 assert.equal(b.els.get('rivalTableBadge').getAttribute('data-badge'),'oak');
 b=browser(b.storage);assert.equal(b.run('state.terms.specialBadge'),'oak');
 b.run('state.scores.player=10050;state.scores.ai=9900;state.turns={player:8,ai:7};state.side="ai";state.phase="banked";switchTurn()');
 assert.equal(b.run('state.phase'),'done');assert.equal(b.run('profile.coins'),50);
 assert.equal(b.run('JSON.stringify(profile.tokens)'),'["oak"]');assert.equal(b.run('world.accounts.edmund.tokens.length'),0);
 assert.equal(b.run('state.receipt.reward'),'참나무 징표 획득');assert.equal(b.run('state.reaction.line'),'별거 아니지만, 가져가게.');assert.equal(b.run('world.memories.edmund.lastMatch.mode'),'special-badge');
 b=browser(b.storage);assert.equal(b.run('profile.tokens.filter(t=>t==="oak").length'),1);
 b.run('World.rest(world);goWorld("tavern");spendTime(()=>.50)');
 assert.equal(b.run('world.encounter.npcId'),'edmund');assert.equal(b.run('availableOffers("edmund").some(o=>o.mode==="special-badge")'),false);
});

test('special badge loss charges exactly thirty, leaves prize with NPC and retry becomes available next day only if affordable',()=>{
 const b=browser();encounter(b,'edmund','special-badge',30);
 b.run('finishSettlement("ai")');
 assert.equal(b.run('profile.coins'),20);assert.equal(b.run('world.accounts.edmund.coins'),230);assert.equal(b.run('world.accounts.edmund.token'),'oak');
 assert.equal(b.run('profile.tokens.includes("oak")'),false);assert.equal(b.run('world.met.edmund'),1);
 b.run('goWorld("tavern");World.rest(world);goWorld("tavern");spendTime(()=>.50)');
 assert.equal(b.run('selectEncounterOffer("special-badge",30)'),false);
 b.run('profile.coins=30;renderWorld()');
 assert.equal(b.run('selectEncounterOffer("special-badge",25)'),false);
 assert.equal(b.run('selectEncounterOffer("special-badge",30)'),true);
 assert.equal(b.els.get('offerTarget').textContent,'10,000점');
});

test('legacy saves receive oak once without resetting assets or dates',()=>{
 let b=browser();const saved=JSON.parse(b.storage.get('ember-farkle-v3'));
 delete saved.world.uniqueBadgeIntroduced;saved.world.accounts.edmund.tokens=[];saved.world.accounts.edmund.token=null;saved.world.day=19;saved.profile.coins=37;
 b.storage.set('ember-farkle-v3',JSON.stringify(saved));b=browser(b.storage);
 assert.equal(b.run('world.day'),19);assert.equal(b.run('profile.coins'),37);
 assert.equal(b.run('world.accounts.edmund.token'),'oak');
 b=browser(b.storage);assert.equal(b.run('world.accounts.edmund.tokens.filter(x=>x==="oak").length'),1);
});

test('oak Q permits exactly two selected dice, gathers and animates only those two, and preserves other dice',async()=>{
 let b=browser();b.run('profile.tokens=["oak"];profile.token="oak"');encounter(b,'oswin');keyboardChoice(b,[1,5,2,3]);
 const control=b.els.get('tokenBtn'),area=b.els.get('diceArea');
 b.key('2');assert.equal(control.disabled,true);b.key('q');assert.equal(b.run('state.tokenUsed.player'),false);
 b.key('4');assert.equal(control.disabled,false);
 b.key('3');assert.equal(control.disabled,true);b.key('3');assert.equal(control.disabled,false);
 b.run('Math.random=()=>.1');
 let original=b.run('JSON.stringify(state.dice.filter((_,i)=>i===0||i===2))');
 b.key('q');
 assert.equal(b.run('JSON.stringify(rollVisual.only)'),'[1,3]');
 assert.equal(b.run('state.tokenUsed.player'),true);assert.equal(control.disabled,true);
 assert.equal(area.children.filter(n=>n.classList.contains('collecting-die')).length,2);
 const pending=b.run('JSON.stringify(state.pendingDice)');
 await nextTimer(b);assert.equal(area.children.filter(n=>n.classList.contains('in-cup')).length,2);
 assert.ok(area.children[1].classList.contains('in-cup')&&area.children[3].classList.contains('in-cup'));
 await nextTimer(b);assert.equal(area.children.filter(n=>n.classList.contains('rolling')).length,2);
 assert.equal(b.run('JSON.stringify(state.dice.filter((_,i)=>i===0||i===2))'),original);
 assert.equal(b.run('JSON.stringify(state.dice)'),pending);
 await nextTimer(b);assert.equal(b.run('state.phase'),'choosing');assert.equal(b.run('state.tokenUsed.player'),true);
 b=browser(b.storage);assert.equal(b.run('state.tokenUsed.player'),true);assert.equal(b.run('JSON.stringify(state.dice)'),pending);
});


test('fish Q arm persists on reload, banks exact half on a bust and ends the turn only once',async()=>{
 let b=browser();b.run('profile.tokens=["fish"];profile.token="fish"');encounter(b,'oswin');
 keyboardChoice(b,[1,5,2,3]);b.run('state.points=750;state.scores.player=400;redraw()');b.key('q');
 assert.equal(b.run('state.armed.player'),'fish');assert.equal(b.run('state.tokenUsed.player'),true);
 assert.equal(b.els.get('playerTableBadge').getAttribute('data-state'),'armed');
 b=browser(b.storage);
 assert.equal(b.run('state.armed.player'),'fish');
 b.run('state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');
 assert.equal(b.run('state.scores.player'),775);assert.equal(b.run('state.points'),0);
 assert.equal(b.run('state.phase'),'bust');assert.equal(b.run('state.armed.player'),null);
 assert.equal(b.els.get('playerTableBadge').getAttribute('data-state'),'used');
 assert.equal(b.els.get('notice').textContent,'축축한 생선 · 375점 확정');
 b=browser(b.storage);await nextTimer(b);assert.equal(b.run('state.scores.player'),775);
 assert.equal(b.run('state.turns.player'),1);assert.equal(b.run('state.side'),'ai');
 b.run('beginSide("player")');assert.equal(b.els.get('tokenBtn').disabled,true);
});

test('fish expires when the armed turn is banked normally, with no bonus or future protection',()=>{
 const b=browser();b.run('profile.tokens=["fish"];profile.token="fish"');encounter(b,'oswin');
 keyboardChoice(b,[1,2]);b.run('state.points=150;redraw()');b.key('q');b.key('1');b.key('Enter');
 assert.equal(b.run('state.scores.player'),250);assert.equal(b.run('state.armed.player'),null);
 assert.equal(b.run('state.tokenUsed.player'),true);
 b.run('beginSide("player");state.phase="rolling";state.points=750;state.pendingDice=[2,3].map(value=>({type:"bone",value,rot:0}));resolveRoll()');
 assert.equal(b.run('state.scores.player'),250);assert.equal(b.run('state.points'),0);
});

test('fish can protect the AI but does not bank a reward from zero or end a match early',()=>{
 const b=browser();b.run('world.accounts.oswin.tokens=["fish"];world.accounts.oswin.token="fish"');encounter(b,'oswin','cash',5);
 b.run('state.side="ai";armAiBadge("fish");state.phase="rolling";state.points=0;state.pendingDice=[2,3].map(value=>({type:"bone",value,rot:0}));resolveRoll()');
 assert.equal(b.run('state.scores.ai'),0);assert.equal(b.run('state.phase'),'bust');assert.equal(b.run('state.tokenUsed.ai'),true);
 const c=browser();c.run('world.accounts.oswin.tokens=["fish"];world.accounts.oswin.token="fish"');encounter(c,'oswin','cash',5);
 c.run('state.side="ai";armAiBadge("fish");state.scores.ai=1900;state.points=400;state.turns.player=1;state.phase="rolling";state.pendingDice=[2,3].map(value=>({type:"bone",value,rot:0}));resolveRoll()');
 assert.equal(c.run('state.scores.ai'),2100);assert.equal(c.run('state.phase'),'bust');
 c.run('switchTurn()');assert.equal(c.run('state.phase'),'done');assert.equal(c.run('state.winner'),'ai');
});

// v0.17.0 — Glory badge

test('glory automatically banks all accumulated points on bust',()=>{
 const b=browser();

 b.run('profile.tokens=["glory"];profile.token="glory"');
 encounter(b,'oswin');

 b.run('state.scores.player=400;state.points=750;state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');

 assert.equal(b.run('state.scores.player'),1150);
 assert.equal(b.run('state.points'),0);
 assert.equal(b.run('state.tokenUsed.player'),true);
 assert.equal(b.run('state.phase'),'bust');
});

test('glory is not consumed by a zero-point bust',()=>{
 const b=browser();

 b.run('profile.tokens=["glory"];profile.token="glory"');
 encounter(b,'oswin');

 b.run('state.points=0;state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');

 assert.equal(b.run('state.scores.player'),0);
 assert.equal(b.run('state.tokenUsed.player'),false);
});

test('glory cannot be used twice in one match',()=>{
 const b=browser();

 b.run('profile.tokens=["glory"];profile.token="glory"');
 encounter(b,'oswin');

 b.run('state.points=750;state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');

 assert.equal(b.run('state.scores.player'),750);

 b.run('beginSide("player");state.points=500;state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');

 assert.equal(b.run('state.scores.player'),750);
 assert.equal(b.run('state.points'),0);
 assert.equal(b.run('state.tokenUsed.player'),true);
});

test('glory cannot be manually activated with Q',()=>{
 const b=browser();

 b.run('profile.tokens=["glory"];profile.token="glory"');
 encounter(b,'oswin');

 keyboardChoice(b,[1,5,2,3]);
 b.run('state.points=750;redraw()');

 b.key('q');

 assert.equal(b.run('state.tokenUsed.player'),false);
 assert.equal(b.run('state.armed.player'),null);
});

test('glory automatically protects the AI on bust',()=>{
 const b=browser();

 b.run('world.accounts.oswin.tokens=["glory"];world.accounts.oswin.token="glory"');
 encounter(b,'oswin','cash',5);

 b.run('state.side="ai";state.scores.ai=400;state.points=750;state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');

 assert.equal(b.run('state.scores.ai'),1150);
 assert.equal(b.run('state.points'),0);
 assert.equal(b.run('state.tokenUsed.ai'),true);
 assert.equal(b.run('state.phase'),'bust');
});

test('glory is suppressed by the Libra badge',()=>{
 const b=browser();

 b.run('profile.tokens=["glory"];profile.token="glory";world.accounts.oswin.tokens=["libra"];world.accounts.oswin.token="libra"');
 encounter(b,'oswin');

 b.run('state.points=750;state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');

 assert.equal(b.run('state.scores.player'),0);
 assert.equal(b.run('state.tokenUsed.player'),false);
});

test('glory preserves its consumed state and score after reload',async()=>{
 let b=browser();

 b.run('profile.tokens=["glory"];profile.token="glory"');
 encounter(b,'oswin');

 b.run('state.scores.player=400;state.points=750;state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');

 b=browser(b.storage);

 assert.equal(b.run('state.scores.player'),1150);
 assert.equal(b.run('state.tokenUsed.player'),true);

 await nextTimer(b);

 assert.equal(b.run('state.scores.player'),1150);
 assert.equal(b.run('state.turns.player'),1);
 assert.equal(b.run('state.side'),'ai');
});

test('glory can reach the target score through automatic banking',()=>{
 const b=browser();

 b.run('world.accounts.oswin.tokens=["glory"];world.accounts.oswin.token="glory"');
 encounter(b,'oswin','cash',5);

 b.run('state.side="ai";state.scores.ai=1900;state.points=400;state.turns.player=1;state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');

 assert.equal(b.run('state.scores.ai'),2300);

 b.run('switchTurn()');

 assert.equal(b.run('state.phase'),'done');
 assert.equal(b.run('state.winner'),'ai');
});

function meetSalt(b,id){
 b.run('goWorld("tavern");{const ids=World.tavernNpcs(world),weights=ids.map(id=>World.ALL_NPCS[id].weight[world.slot]),i=ids.indexOf('+JSON.stringify(id)+');if(i<0)throw Error("missing salt npc");World.meet(world,()=>(weights.slice(0,i).reduce((a,b)=>a+b,0)+weights[i]/2)/weights.reduce((a,b)=>a+b,0));renderWorld()}');
 assert.equal(b.run('world.encounter.npcId'),id);
}
test('Saltvik browser travel, fixed fish-shop, existing save, and return stay consistent',()=>{
 let b=browser();b.run('profile.coins=180;profile.tokens=["oak"];profile.token="oak";world.accounts.edmund.tokens=[];world.accounts.edmund.token=null;renderWorld()');
 travelUI(b);finishTransition(b);assert.equal(b.run('world.region'),'saltvik');assert.equal(b.run('world.day'),2);assert.equal(b.run('profile.coins'),165);
 assert.equal(b.els.get('worldTitle').textContent,'살트비크');assert.equal(b.els.get('workStatus').textContent,'+7크렌');
 assert.match(b.els.get('worldIllustration').getAttribute('data-scene'),/saltvik-village-dawn/);
 b.els.get('visitShop').click();assert.equal(b.els.get('shopMerchantName').textContent,'헤스터');assert.equal(b.els.get('worldPortrait').getAttribute('src'),'assets/characters/hester.webp');
 b.els.get('shopBrowseBtn').click();assert.equal(b.els.get('shopItems').children.length,6);
 b.run('purchase("shell")');assert.equal(b.run('profile.coins'),110);assert.equal(b.run('world.stock.shell'),1);assert.equal(b.run('profile.owned.shell'),1);
 b=browser(b.storage);assert.equal(b.run('world.region'),'saltvik');assert.equal(b.run('world.stock.shell'),1);assert.equal(b.run('profile.token'),'oak');
 b.run('goWorld("village")');travelUI(b);finishTransition(b);assert.equal(b.run('world.region'),'bramfield');assert.equal(b.run('profile.coins'),95);
 assert.equal(b.run('world.accounts.edmund.tokens.includes("oak")'),false);assert.equal(b.run('world.stocks.saltvik.shell'),1);
});
test('Saltvik unique fish and compass challenges cost fifty and survive acquisition plus region travel',()=>{
 let b=browser();b.run('profile.coins=220;renderWorld()');travelUI(b);finishTransition(b);
 for(const [id,badge] of [['bart','fish'],['howell','compass']]){
  meetSalt(b,id);assert.equal(b.run('selectEncounterOffer("special-badge",30)'),false);
  assert.equal(b.run('selectEncounterOffer("special-badge",50)'),true);
  assert.equal(b.els.get('offerTarget').textContent,'10,000점');assert.equal(b.run('openEncounter()'),true);
  assert.equal(b.run('state.terms.specialBadge'),badge);assert.equal(b.els.get('rivalTableBadge').getAttribute('data-badge'),badge);
  assert.match(b.els.get('matchLocation').textContent,/살트비크/);
  b.run('state.scores.player=10000;finishSettlement("player")');assert.equal(b.run('profile.tokens.includes('+JSON.stringify(badge)+')'),true);
  assert.equal(b.run('world.accounts['+JSON.stringify(id)+'].tokens.includes('+JSON.stringify(badge)+')'),false);
  const line=b.run('state.reaction.line');
  if(id==='howell')assert.equal(line,'길을 찾는 데는 쓰지 말게.');
  else assert.ok(b.run('Dialogue.saltvik.npcs.bart.uniquePrizeLines').includes(line));
  b.run('goWorld("village");World.rest(world,()=>.5);renderWorld()');
 }
 b=browser(b.storage);assert.equal(b.run('profile.coins'),205);
 b.run('goWorld("village");World.travel(world,profile,()=>.5);World.travel(world,profile,()=>.5);renderWorld()');
 assert.equal(b.run('profile.tokens.filter(x=>x==="fish"||x==="compass").length'),2);
 for(const id of ['bart','howell'])assert.equal(b.run('availableOffers('+JSON.stringify(id)+').some(o=>o.mode==="special-badge")'),false);
});
test('traveller browsing does not consume extra time and stocks cannot be bought outside his encounter',()=>{
 const b=browser();b.run('profile.coins=400;renderWorld()');travelUI(b);finishTransition(b);
 b.run('while(world.day<4)World.rest(world,()=>.5);goWorld("village")');meetSalt(b,'felix');
 b.els.get('tradeBrowseBtn').click();assert.equal(b.els.get('tradeCatalog').hidden,false);assert.equal(b.els.get('encounterOffers').hidden,true);
 assert.equal(b.run('world.slot'),1);assert.ok(b.els.get('tradeItems').children.length<=3);
 const item=b.run('Object.keys(World.traderCatalog(world,"felix"))[0]');
 b.run('purchase('+JSON.stringify(item)+',"felix")');assert.equal(b.run('world.traderStock.felix['+JSON.stringify(item)+']'),0);
 b.els.get('tradeBackBtn').click();assert.equal(b.els.get('encounterOffers').hidden,false);assert.equal(b.run('world.slot'),1);
 b.els.get('declineBtn').click();const before=b.run('profile.coins');b.run('purchase('+JSON.stringify(item)+',"felix")');assert.equal(b.run('profile.coins'),before);
});
test('compass flips one selected die to opposite face once without modifying the others',()=>{
 const b=browser();b.run('profile.tokens=["compass"];profile.token="compass"');encounter(b,'oswin');keyboardChoice(b,[1,2,4,6]);
 b.key('2');assert.equal(b.els.get('tokenBtn').disabled,false);b.key('q');
 assert.equal(b.run('JSON.stringify(state.dice.map(d=>d.value))'),'[1,5,4,6]');
 assert.equal(b.run('state.tokenUsed.player'),true);assert.equal(b.run('state.phase'),'choosing');
 b.key('4');b.key('q');assert.equal(b.run('JSON.stringify(state.dice.map(d=>d.value))'),'[1,5,4,6]');
});


test('work transition locks navigation, reserves one slot and pays only when the shift ends',()=>{
 const b=browser(),overlay=b.els.get('worldTransition'),app=b.els.get('app');
 b.els.get('workBtn').click();
 assert.equal(overlay.hidden,false);assert.equal(overlay.getAttribute('data-kind'),'work');assert.equal(app.inert,true);
 assert.equal(b.els.get('transitionLine').textContent,'마을에 일손을 보탠다.');assert.equal(b.run('profile.coins'),50);assert.equal(b.run('world.slot'),1);
 assert.equal(b.timers[0].delay,720);
 b.els.get('workBtn').click();b.els.get('restBtn').click();b.els.get('travelBtn').click();b.els.get('visitTavern').click();b.els.get('workFinishBtn').click();
 assert.equal(b.run('profile.coins'),50);assert.equal(b.run('world.day'),1);assert.equal(b.run('world.place'),'village');assert.equal(b.timers.length,1);
 assert.equal(b.key(' '),true);
 b.timers.shift()();assert.equal(overlay.hidden,true);assert.equal(app.inert,false);assert.equal(app.getAttribute('aria-busy'),'false');
 assert.equal(b.els.get('workView').hidden,false);assert.equal(b.els.get('mapNav').disabled,true);
 b.els.get('workBtn').click();assert.equal(b.run('world.workCount'),1);
 const pay=b.run('World.workResult(world).pay');b.els.get('workFinishBtn').click();
 assert.equal(b.run('profile.coins'),50+pay);assert.equal(b.els.get('workView').hidden,true);
 b.els.get('workBtn').click();finishTransition(b);assert.equal(b.run('world.workCount'),2);
});
test('active work survives refresh, holds selected cube, permits only one reroll and settles once',()=>{
 let b=browser();
 b.els.get('workBtn').click();const dice=b.run('JSON.stringify(world.activeWork.dice)');
 b=browser(b.storage);assert.equal(b.els.get('workView').hidden,false);assert.equal(b.els.get('worldView').hidden,true);
 assert.equal(b.run('JSON.stringify(world.activeWork.dice)'),dice);assert.equal(b.run('world.slot'),1);
 b.key('1');assert.equal(b.run('JSON.stringify(world.activeWork.held)'),'[0]');
 b.key('a');assert.equal(b.run('world.activeWork.held.length'),0);
 b.key('2');const held=b.run('world.activeWork.dice[1]');
 b=browser(b.storage);assert.equal(b.run('JSON.stringify(world.activeWork.held)'),'[1]');
 b.els.get('workRerollBtn').click();assert.equal(b.run('world.activeWork.dice[1]'),held);
 const rerolled=b.run('JSON.stringify(world.activeWork.dice)');
 b=browser(b.storage);assert.equal(b.run('JSON.stringify(world.activeWork.dice)'),rerolled);
 assert.equal(b.els.get('workRerollBtn').disabled,true);
 b.key(' ');b.key('1');assert.equal(b.run('JSON.stringify(world.activeWork.dice)'),rerolled);
 const pay=b.run('World.workResult(world).pay');b.key('Enter');b.els.get('workFinishBtn').click();
 assert.equal(b.run('profile.coins'),50+pay);assert.equal(b.run('!!world.activeWork'),false);
 b=browser(b.storage);assert.equal(b.run('profile.coins'),50+pay);assert.equal(b.els.get('workView').hidden,true);
});
test('Saltvik work has six fish dice, earns a wage independent of player equipment',()=>{
 const b=browser();b.run('World.travel(world,profile);renderWorld()');
 b.els.get('workBtn').click();finishTransition(b);
 assert.equal(b.els.get('workTitle').textContent,'생선 분류하기');assert.equal(b.els.get('workDice').children.length,6);
 assert.match(b.els.get('workLegend').textContent,/상자/);
 b.run('world.activeWork.dice=[0,0,1,1,5,5];renderWork()');
 assert.equal(b.els.get('workAmount').textContent,'3');assert.equal(b.els.get('workPay').textContent,'11 크렌');
 b.els.get('workFinishBtn').click();assert.equal(b.run('profile.coins'),46);
 assert.equal(b.run('profile.deck.every(d=>d==="bone")'),true);
});

test('rest and journey show distinct text, preserve duration and resume from exactly one committed action after refresh',()=>{
 let b=browser();b.run('goWorld("tavern")');b.els.get('restBtn').click();
 assert.equal(b.els.get('worldTransition').getAttribute('data-kind'),'rest');assert.equal(b.timers[0].delay,1150);
 assert.equal(b.els.get('transitionLine').textContent,'밤이 깊어간다.');assert.equal(b.run('world.day'),2);
 b=browser(b.storage);assert.equal(b.run('world.day'),2);assert.equal(b.run('worldTransitionActive'),false);
 travelUI(b);assert.equal(b.els.get('worldTransition').getAttribute('data-kind'),'travel');assert.equal(b.timers[0].delay,1550);
 assert.equal(b.els.get('transitionLine').textContent,'살트비크로 향하는 길.');assert.equal(b.run('world.region'),'saltvik');assert.equal(b.run('profile.coins'),35);assert.equal(b.run('world.day'),3);
 b.els.get('travelBtn').click();assert.equal(b.run('profile.coins'),35);
 b=browser(b.storage);assert.equal(b.run('world.region'),'saltvik');assert.equal(b.run('profile.coins'),35);assert.equal(b.run('world.day'),3);
 assert.equal(b.run('worldTransitionActive'),false);
});
test('reduced motion uses short static transition and invalid work/travel do not show one',()=>{
 const b=browser();b.run('window.matchMedia=()=>({matches:true})');
 b.els.get('workBtn').click();assert.equal(b.timers[0].delay,180);finishTransition(b);b.els.get('workFinishBtn').click();
 b.run('profile.coins=0;world.workCount=2;renderWorld()');
 b.els.get('travelBtn').onclick();b.els.get('workBtn').onclick();
 assert.equal(b.run('worldTransitionActive'),false);assert.equal(b.els.get('worldTransition').hidden,true);
});

test('all NPCs use distinct regional dialogue and concerned art when the actual response turn begins',()=>{
 const World=require('../dist/world.js'),lines=new Set();
 for(const [region,ids] of [['bramfield',Object.keys(World.NPCS)],['saltvik',World.REGIONS.saltvik.npcs]]){
  for(const id of ids){
   const b=browser();
   if(region==='bramfield')encounter(b,id);
   else{
    b.run('profile.coins=400;World.travel(world,profile,()=>.5);renderWorld()');
    // Wait for each travelling or absent character to visit this region.
    b.run('for(let i=0;i<35&&!World.presentHere(world,'+JSON.stringify(id)+');i++)World.rest(world,()=>.5)');
    if(id==='hester'){b.run('goWorld("shop")');b.els.get('shopChallengeBtn').click();}
    else meetSalt(b,id);
    const stake=b.run('availableOffers(world.encounter.npcId).find(o=>o.mode==="cash").stake');
    assert.equal(b.run('selectEncounterOffer("cash",'+stake+');openEncounter()'),true);
   }
   assert.equal(b.run('state.opponentId'),id);
   b.run('state.scores.player=state.terms.target;state.scores.ai=500;state.turns={player:3,ai:3};state.phase="banked";switchTurn()');
   assert.equal(b.run('state.phase'),'ai-ready');
   assert.equal(b.run('state.reaction.event'),'aiReply');
   assert.equal(b.els.get('matchReaction').hidden,false);
   assert.equal(b.els.get('matchPortrait').getAttribute('src'),'assets/characters/reactions/'+id+'-concerned.webp');
   assert.equal(b.run('state.turns.player-state.turns.ai'),1);
   const line=b.els.get('reactionLine').textContent;
   assert.ok(line.length>5);lines.add(line);
   b.run('state.phase="bust";switchTurn()');
   assert.equal(b.run('state.phase'),'done');assert.equal(b.run('state.winner'),'player');
   assert.equal(b.run('state.reaction.event'),'playerWin');
  }
 }
 assert.equal(lines.size,14);
});

test('ordinary turn starts silently and priority response dialogue survives reload and rolling',async()=>{
 let b=browser();encounter(b,'oswin','cash',10);
 b.run('state.scores.player=state.terms.target-50;state.phase="banked";switchTurn()');
 assert.equal(b.run('state.reaction'),null);
 b.run('state.phase="bust";switchTurn();state.scores.player=state.terms.target;state.phase="banked";switchTurn()');
 assert.equal(b.run('state.reaction.event'),'aiReply');
 const line=b.els.get('reactionLine').textContent;
 b=browser(b.storage);
 assert.equal(b.els.get('reactionLine').textContent,line);
 assert.equal(b.run('state.phase'),'ai-ready');
 await nextTimer(b);
 assert.equal(b.run('state.phase'),'rolling');
 assert.equal(b.els.get('reactionLine').textContent,line);
 b.run('state.pendingDice=[1,2,3,4,6,2].map(value=>({type:"bone",value,rot:0}));resolveRoll()');
 assert.equal(b.run('state.phase'),'ai-choice');
 assert.equal(b.els.get('reactionLine').textContent,line);
 b.run('state.phase="rolling";state.pendingDice=[1,1,1,2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');
 assert.equal(b.run('state.reaction.event'),'aiBig');
 assert.equal(b.els.get('reactionLine').textContent,line);
 while(b.speechTimers.length&&b.speechTimers[0].delay!==180)b.speechTimers.shift()();
 assert.equal(b.els.get('matchReaction').getAttribute('data-visible'),'false');b.speechTimers.shift()();
 assert.equal(b.els.get('reactionLine').textContent,'');
assert.equal(b.els.get('matchReaction').hidden,true);
assert.equal(b.run('state.speech.pending'),null);
});

test('10,000-point special badge and overtime matches use the same response dialogue trigger',()=>{
 const b=browser();b.run('profile.coins=100');encounter(b,'edmund','special-badge',30);
 assert.equal(b.run('state.terms.target'),10000);
 b.run('state.scores={player:9900,ai:9900};state.phase="banked";switchTurn()');
 assert.equal(b.run('state.reaction'),null);
 b.run('state.phase="bust";switchTurn();state.scores.player=10000;state.phase="banked";switchTurn()');
 assert.equal(b.run('state.reaction.event'),'aiReply');
 b.run('state.scores.ai=10000;state.phase="banked";switchTurn()');
 assert.equal(b.run('state.overtime'),1);assert.equal(b.run('state.reaction'),null);
 b.run('state.scores.player=10100;state.phase="banked";switchTurn()');
 assert.equal(b.run('state.reaction.event'),'aiReply');
 b.run('state.scores.ai=10200;state.phase="banked";switchTurn()');
 assert.equal(b.run('state.winner'),'ai');
 assert.equal(b.run('state.reaction.event'),'aiWin');
});

test('Bramfield Felix offers trading alongside a wager and purchases survive reload without consuming another slot',()=>{
 let b=browser();
 b.run('delete world.traderStock;delete world.traderDisplay;save()');
 b=browser(b.storage);meet(b,'felix');
 assert.equal(b.els.get('tradeBrowseBtn').hidden,false);
 b.els.get('tradeBrowseBtn').click();
 assert.match(b.els.get('encounterLine').textContent,/길에서 구한 물건/);
 assert.equal(b.els.get('tradeCatalog').hidden,false);assert.equal(b.els.get('tradeItems').children.length,3);
 assert.equal(b.els.get('encounterOffers').hidden,true);
 assert.equal(b.run('world.slot'),1);
 const before=b.run('world.accounts.felix.coins');
 b.run('purchase("farmer","felix")');
 assert.equal(b.run('profile.coins'),26);
 assert.equal(b.run('world.accounts.felix.coins'),before+24);
 assert.equal(b.run('world.traderStock.felix.farmer'),0);
 assert.match(b.els.get('encounterLine').textContent,/잘 골랐군/);
 b=browser(b.storage);
 assert.equal(b.run('world.traderStock.felix.farmer'),0);
 assert.equal(b.run('profile.owned.farmer'),1);
 assert.equal(b.run('world.slot'),1);
 b.els.get('tradeBrowseBtn').click();b.els.get('tradeBackBtn').click();
 assert.equal(b.els.get('encounterOffers').hidden,false);
 assert.equal(b.run('selectEncounterOffer("cash",10);openEncounter()'),true);
 assert.equal(b.run('state.opponentId'),'felix');assert.equal(b.run('world.slot'),1);
});

test('separate ordering and table placement consume a drink only when waiting; the choice survives refresh',()=>{
 let b=browser();b.run('goWorld("tavern")');
assert.equal(b.els.get('meetBtn').textContent,'시간을 보낸다.');
assert.equal(b.els.get('drinkMenuBtn').textContent,'술을 주문한다.');
assert.equal(b.els.get('tableDrinkBtn').textContent,'술을 올려둔다.');
 assert.equal(b.els.get('drinkMenu').hidden,true);assert.equal(b.els.get('tableDrinkMenu').hidden,true);
 b.els.get('drinkMenuBtn').click();assert.equal(b.els.get('drinkMenu').hidden,false);
 const rows=b.els.get('drinkItems').children;
 assert.equal(rows.length,4);assert.ok(rows.every(el=>el.getAttribute('data-action')==='buy'));
 rows.find(el=>el.getAttribute('data-drink')==='beer').click();
 assert.equal(b.run('profile.drinks.beer'),1);assert.equal(b.run('profile.coins'),48);assert.equal(b.run('world.slot'),0);
 assert.equal(b.run('world.tableDrink'),null);assert.equal(b.els.get('wallet').textContent,'48');
 b.els.get('tableDrinkBtn').click();
 assert.equal(b.els.get('drinkMenu').hidden,true);assert.equal(b.els.get('tableDrinkMenu').hidden,false);
 const bag=b.els.get('tableDrinkItems').children;
 assert.equal(bag.length,1);assert.equal(bag[0].getAttribute('data-action'),'prepare');bag[0].click();
 assert.equal(b.run('world.tableDrink'),'beer');assert.equal(b.run('profile.drinks.beer'),1);assert.equal(b.run('world.slot'),0);
 assert.equal(b.els.get('tableDrinkMenu').hidden,true);assert.equal(b.els.get('tableDrinkBtn').textContent,'술을 올려둔다.');
 b=browser(b.storage);assert.equal(b.run('world.tableDrink'),'beer');assert.equal(b.run('profile.drinks.beer'),1);
 assert.equal(b.els.get('tableDrinkBtn').getAttribute('data-prepared'),'beer');
 assert.equal(b.run('spendTime(()=>.999)'),true);
 assert.equal(b.run('world.encounter.npcId'),'edmund');assert.equal(b.run('profile.drinks.beer'),0);assert.equal(b.run('world.slot'),1);
 assert.equal(b.run('world.tableDrink'),null);
 assert.equal(b.els.get('drinkMenu').hidden,true);assert.equal(b.els.get('tableDrinkBtn').hidden,true);
 assert.match(b.els.get('encounterLine').textContent,/좋은 냄새/);
 b=browser(b.storage);assert.equal(b.run('world.drinkMet.edmund'),1);
 assert.equal(b.run('world.encounter.drink'),'beer');assert.equal(b.run('profile.drinks.beer||0'),0);assert.equal(b.run('world.slot'),1);
 assert.equal(b.run('selectEncounterOffer("cash",5);openEncounter()'),true);
 assert.equal(b.run('state.opponentId'),'edmund');assert.equal(b.run('state.phase'),'ready');
});

test('drinks allow a same-day special prize rematch after loss but never a third encounter with that NPC',()=>{
 let b=browser();b.run('profile.coins=100');encounter(b,'edmund','special-badge',30);
 b.run('finishSettlement("ai");goWorld("tavern")');
 assert.equal(b.run('world.met.edmund'),1);assert.equal(b.run('world.slot'),1);
 assert.equal(b.run('purchaseDrink("beer");placeTableDrink("beer");spendTime(()=>.999)'),true);
 assert.equal(b.run('world.encounter.npcId'),'edmund');
 assert.equal(b.run('world.encounter.drinkRepeat'),true);
 assert.match(b.els.get('encounterLine').textContent,/한 판만 더/);
 assert.equal(b.run('world.met.edmund'),2);assert.equal(b.run('world.slot'),2);
 b=browser(b.storage);
 assert.equal(b.run('world.met.edmund'),2);assert.equal(b.run('world.drinkMet.edmund'),1);
 assert.equal(b.run('selectEncounterOffer("special-badge",30);openEncounter()'),true);
 b.run('finishSettlement("player");goWorld("tavern")');
 assert.equal(b.run('profile.tokens.includes("oak")'),true);
 assert.equal(b.run('world.matches'),2);
 assert.equal(b.run('World.drinkCandidates(world,"beer").includes("edmund")'),false);
 assert.equal(b.run('World.tavernNpcs(world).includes("edmund")'),false);
 assert.equal(b.run('purchaseDrink("beer")'),true);
 b.els.get('restBtn').click();finishTransition(b);
 assert.equal(b.run('world.drinkMet.edmund'),undefined);assert.equal(b.run('profile.drinks.beer'),1);
});

test('invalid drink invitations and unavailable purchases do not consume inventory, money or time',()=>{
 const b=browser();b.run('goWorld("tavern");purchaseDrink("wine");placeTableDrink("wine")');
 const before=b.run('JSON.stringify({world,profile})');
 assert.equal(b.els.get('meetBtn').disabled,true);
 assert.match(b.els.get('tavernIntro').textContent,/반길 손님/);
 assert.equal(b.run('spendTime(()=>0)'),false);
 assert.equal(b.run('JSON.stringify({world,profile})'),before);
 assert.match(b.els.get('worldMessage').textContent,/반길 손님/);
 assert.equal(b.run('purchaseDrink("moonshine")'),false);
 assert.equal(b.run('JSON.stringify({world,profile})'),before);
 b.run('goWorld("village")');
 assert.equal(b.run('world.tableDrink'),null);assert.equal(b.run('profile.drinks.wine'),1);
 assert.equal(b.run('placeTableDrink("wine")'),false);
 b.els.get('workBtn').click();assert.equal(b.run('worldTransitionActive'),true);
 assert.equal(b.run('purchaseDrink("beer")'),false);
 finishTransition(b);
});

test('older saves retain unrelated progression and initialize an empty drink inventory; carried drinks travel across towns',()=>{
 let b=browser();
 b.run('profile.coins=200;profile.owned.farmer=1;profile.deck[0]="farmer";delete profile.drinks;delete world.drinkMet;save()');
 b=browser(b.storage);
 assert.equal(b.run('profile.owned.farmer'),1);assert.equal(b.run('profile.coins'),200);
 assert.equal(b.run('JSON.stringify(profile.drinks)'),'{}');assert.equal(b.run('JSON.stringify(world.drinkMet)'),'{}');
 b.run('goWorld("tavern");purchaseDrink("beer");goWorld("village")');
 travelUI(b);finishTransition(b);
 assert.equal(b.run('world.region'),'saltvik');assert.equal(b.run('profile.drinks.beer'),1);
 b.run('goWorld("tavern");purchaseDrink("moonshine");goWorld("village")');
 travelUI(b);finishTransition(b);
 b.run('goWorld("tavern")');b.els.get('drinkMenuBtn').click();
 assert.ok(!b.els.get('drinkItems').children.some(row=>row.getAttribute('data-drink')==='moonshine'));
 b.els.get('tableDrinkBtn').click();
 const carried=b.els.get('tableDrinkItems').children.find(row=>row.getAttribute('data-drink')==='moonshine');
 assert.ok(carried);carried.click();assert.equal(b.run('world.tableDrink'),'moonshine');
 assert.equal(b.els.get('meetBtn').disabled,true);
 assert.equal(b.run('profile.drinks.moonshine'),1);assert.equal(b.run('profile.drinks.beer'),1);
});

test('switching or removing a table drink leaves inventory and time intact and ordinary waiting works again',()=>{
 const b=browser();b.run('goWorld("tavern");purchaseDrink("beer");purchaseDrink("wine")');
 b.els.get('tableDrinkBtn').click();
 b.els.get('tableDrinkItems').children.find(row=>row.getAttribute('data-drink')==='beer').click();
 assert.equal(b.run('world.tableDrink'),'beer');assert.equal(b.els.get('meetBtn').disabled,false);
 b.els.get('tableDrinkBtn').click();
 b.els.get('tableDrinkItems').children.find(row=>row.getAttribute('data-drink')==='wine').click();
 assert.equal(b.run('world.tableDrink'),'wine');assert.equal(b.els.get('meetBtn').disabled,true);
 b.els.get('tableDrinkBtn').click();assert.equal(b.els.get('clearTableDrinkBtn').hidden,false);
 b.els.get('clearTableDrinkBtn').click();assert.equal(b.run('world.tableDrink'),null);
 assert.equal(b.run('profile.drinks.beer'),1);assert.equal(b.run('profile.drinks.wine'),1);assert.equal(b.run('world.slot'),0);
 assert.equal(b.els.get('meetBtn').disabled,false);b.run('spendTime(()=>0)');
 assert.equal(b.run('world.encounter.npcId'),'oswin');assert.equal(b.run('world.encounter.drink'),undefined);
 assert.equal(b.run('profile.drinks.beer'),1);
});

test('a placed drink is cleared without consumption on rest and does not follow the player to another location',()=>{
 let b=browser();b.run('goWorld("tavern");purchaseDrink("beer");placeTableDrink("beer")');
 b.els.get('restBtn').click();finishTransition(b);assert.equal(b.run('world.tableDrink'),null);assert.equal(b.run('profile.drinks.beer'),1);
 b.run('goWorld("tavern");placeTableDrink("beer");goWorld("shop")');
 assert.equal(b.run('world.tableDrink'),null);assert.equal(b.run('profile.drinks.beer'),1);
 b=browser(b.storage);b.run('goWorld("tavern")');
 assert.equal(b.run('world.tableDrink'),null);assert.equal(b.run('profile.drinks.beer'),1);
});

test('main tavern choices share one button class and world action texts omit time instructions',()=>{
 const b=browser();assert.equal(b.els.get('workStatus').textContent,'+5크렌');
 b.els.get('travelBtn').click();assert.match(b.els.get('modalBody').children[0].children[0].children[0].children[1].textContent,/15크렌/);b.els.get('closeModal').click();
 for(const id of ['meetBtn','drinkMenuBtn','tableDrinkBtn']){
  assert.match(html,new RegExp('id="'+id+'" class="tavern-action"'));
 }
 assert.ok(!/손님을 기다리기|시간 1칸|다음 날 도착/.test(html));
 b.run('goWorld("tavern")');
assert.equal(b.els.get('meetBtn').textContent,'시간을 보낸다.');
assert.equal(b.els.get('drinkMenuBtn').textContent,'술을 주문한다.');
assert.equal(b.els.get('tableDrinkBtn').textContent,'술을 올려둔다.');
});

test('viewport paging exposes items without changing inventory or replacing item handlers',()=>{
 const b=browser();
 b.run(`window.innerWidth=390;window.innerHeight=844;
 const pageTestGrid=div('inventory-grid');
 pageTestGrid.isConnected=true;
 pageTestGrid.after=nav=>{pageTestGrid.nav=nav;nav.remove=()=>{}};
 for(let i=0;i<5;i++)pageTestGrid.append(button('item '+i,()=>{}));
 paginateGrid(pageTestGrid,'test-cards');`);
 assert.equal(b.run('JSON.stringify(pageTestGrid.children.map(x=>x.hidden))'),'[false,false,true,true,true]');
 assert.equal(b.run('pageTestGrid.nav.children[0].disabled'),true);
 b.run('pageTestGrid.nav.children[2].click()');
 assert.equal(b.run('JSON.stringify(pageTestGrid.children.map(x=>x.hidden))'),'[true,true,false,false,true]');
 b.run('pageTestGrid.nav.children[2].click()');
 assert.equal(b.run('pageTestGrid.nav.children[2].disabled'),true);
 assert.equal(b.run('pageTestGrid.children.length'),5);
 b.run('window.innerWidth=1366;window.innerHeight=768;paginateGrid(pageTestGrid,"test-cards")');
 assert.equal(b.run('JSON.stringify(pageTestGrid.children.map(x=>x.hidden))'),'[true,true,true,false,false]');
 b.run('pageTestGrid.nav.children[0].click()');
 assert.equal(b.run('JSON.stringify(pageTestGrid.children.map(x=>x.hidden))'),'[false,false,false,true,true]');
});

test('match reference panel does not consume gameplay keyboard shortcuts',()=>{
 const b=browser();encounter(b,'oswin');
 b.els.get('matchDetails').open=true;
 assert.equal(b.key(' '),false);assert.equal(b.run('state.phase'),'ready');
 b.els.get('closeMatchDetails').click();
 assert.equal(b.els.get('matchDetails').open,false);
 assert.equal(b.key(' '),true);assert.equal(b.run('state.phase'),'rolling');
});

test('optional NPC chatter starts with AI roll and survives reload until meaningful reaction',()=>{
 let b=browser();encounter(b,'elsie');
 b.run('beginSide("ai");for(let i=0;i<100&&!Dialogue.smallTalk(npcId(),state.chatterUsed,flavorSeed());i++){state.turns.ai++;state.turns.player++;}');
 assert.equal(b.run('state.reaction'),null);
 b.run('roll([...getDeck("ai")])');
 assert.equal(b.run('state.phase'),'rolling');
 assert.equal(b.run('state.reaction.event'),'chatter');
 assert.equal(b.els.get('matchReaction').getAttribute('data-event'),'chatter');
 assert.equal(b.run('state.chatterUsed.length'),1);
 const line=b.run('state.reaction.line'),pending=b.run('JSON.stringify(state.pendingDice)'),used=b.run('JSON.stringify(state.chatterUsed)');
 b=browser(b.storage);
 assert.equal(b.run('state.reaction.line'),line);
 assert.equal(b.run('JSON.stringify(state.pendingDice)'),pending);
 assert.equal(b.run('JSON.stringify(state.chatterUsed)'),used);
 b.run('state.pendingDice=[1,2,2,3,4,6].map(value=>({type:"bone",value,rot:0}));resolveRoll()');
 assert.equal(b.run('state.phase'),'ai-choice');assert.equal(b.run('state.reaction.line'),line);
 b.run('state.phase="rolling";state.pendingDice=[1,1,1,2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');
 assert.equal(b.run('state.reaction.event'),'aiBig');
 assert.notEqual(b.run('state.reaction.line'),line);
 b.run('beginSide("player");roll([...getDeck("player")])');
 assert.equal(b.run('state.reaction'),null);
 assert.equal(b.run('JSON.stringify(state.chatterUsed)'),used);
});

test('chatter pacing, late-match repetition and priority survive old and new saves',()=>{
 function collectChatter(b,count,longMatch=false){
  const spoken=[];

  if(longMatch){
   b.run('state.terms.target=10000');
  }

  for(let i=0;i<count;i++){
   b.run(`
    state.turns.ai=${i};
    state.turns.player=${i+1};
   `);

   if(longMatch){
    b.run(`
     state.scores.player=${i*220};
     state.scores.ai=${i*210};
    `);
   }

   b.run('beginSide("ai")');

   if(b.run('maybeSmallTalk()')){
    b.run('redraw()');

    assert.equal(
     b.els.get('matchReaction').getAttribute('data-event'),
     'chatter'
    );

    assert.equal(
     b.run('state.lastChatterTurn'),
     i
    );

    spoken.push({
     turn:i,
     index:b.run('state.chatterUsed.at(-1)')
    });
   }

   // 실제 읽기 시간이 경과한 상황을 재현한다.
   while(b.speechTimers.length){
    b.speechTimers.shift()();
   }
  }

  return spoken;
 }

 let b=browser();

 encounter(b,'edmund','cash',5);

 b.run(`
  delete state.chatterUsed;
  delete state.lastChatterTurn;
  save();
 `);

 b=browser(b.storage);

 assert.equal(b.run('state.chatterUsed.length'),0);
 assert.equal(b.run('state.lastChatterTurn'),null);

 const quiet=collectChatter(b,100).map(x=>x.turn);

 assert.ok(quiet.length>2);
 assert.ok(quiet.at(-1)>=90);

 for(let i=1;i<quiet.length;i++){
  assert.ok(quiet[i]-quiet[i-1]>=4);
 }

 b.run('save()');

 const turn=b.run('state.lastChatterTurn');
 const history=b.run('JSON.stringify(state.chatterUsed)');

 b=browser(b.storage);

 assert.equal(b.run('state.lastChatterTurn'),turn);

 assert.equal(
  b.run('JSON.stringify(state.chatterUsed)'),
  history
 );

 // 최소 발화 간격 이전에는 잡담하지 않는다.
 b.run(`
  state.turns.ai=state.lastChatterTurn+1;
  state.turns.player=state.turns.ai+1;
  beginSide("ai");
  maybeSmallTalk();
 `);

 assert.equal(b.run('state.reaction'),null);

 // 응수 대사는 잡담보다 우선한다.
 b.run(`
  state.scores.player=state.terms.target;
  beginSide("ai");
  maybeSmallTalk();
 `);

 assert.equal(
  b.run('state.reaction.event'),
  'aiReply'
 );

 assert.equal(
  b.run('state.reaction.line'),
  '아직 끝나지 않았네.'
 );

 b=browser();
 encounter(b,'oswin');

 const spoken=collectChatter(b,40,true);

 assert.ok(
  spoken.length>quiet.filter(t=>t<40).length
 );

 assert.ok(spoken.some(x=>x.turn>=30));

 for(let i=1;i<spoken.length;i++){
  assert.notEqual(
   spoken[i].index,
   spoken[i-1].index
  );
 }

 b.run('save()');

 const recent=b.run('JSON.stringify(state.chatterUsed)');

 b=browser(b.storage);

 assert.equal(
  b.run('JSON.stringify(state.chatterUsed)'),
  recent
 );
});

test('Marta revised lines and short Edmund wager acceptance appear in actual encounter dialogue',()=>{
 let b=browser();meet(b,'marta');
 assert.match(b.els.get('encounterLine').textContent,/저도 주사위라면 꽤 자신/);
 b.run('selectEncounterOffer("cash",10)');
 assert.equal(b.els.get('encounterLine').textContent,'“좋아요. 봐드리지는 않을 거예요.”');
 b=browser();meet(b,'edmund');b.run('selectEncounterOffer("cash",5)');
 assert.equal(b.els.get('encounterLine').textContent,'“좋네.”');
});

test('Saltvik unique-badge NPCs never offer general badge matches even with a general badge equipped or after losing their unique badge',()=>{
 for(const [id,badge] of [['bart','fish'],['howell','compass']]){
  const b=browser();gear(b);b.run('World.travel(world,profile,()=>.5);renderWorld()');
  const quoted=JSON.stringify(id);
  b.run('world.accounts['+quoted+'].tokens.push("luck");world.accounts['+quoted+'].token="luck"');
  meetSalt(b,id);
  const options=()=>JSON.parse(b.run('JSON.stringify(availableOffers('+quoted+'))')).map(o=>o.mode);
  assert.ok(options().includes('cash')&&options().includes('dice')&&options().includes('special-badge'));
  assert.ok(!options().includes('badge'));
  assert.equal(b.run('selectEncounterOffer("badge",0)'),false);
  assert.ok(!b.els.get('encounterOffers').children.some(e=>e.children.some(el=>el.textContent.includes('서로의 징표'))));
  b.run('world.encounter.offer={mode:"badge",stake:0};renderWorld()');
  assert.equal(b.run('world.encounter.offer'),null);
  b.run('world.accounts['+quoted+'].tokens=world.accounts['+quoted+'].tokens.filter(t=>t!=='+JSON.stringify(badge)+');profile.tokens.push('+JSON.stringify(badge)+');renderWorld()');
  assert.ok(!options().includes('badge')&&!options().includes('special-badge'));
  assert.ok(options().includes('cash')&&options().includes('dice'));
  assert.equal(b.run('selectEncounterOffer("badge",0)'),false);
  assert.equal(b.run('availableOffers("mira").some(o=>o.mode==="badge")'),true);
 }
});

test('Saltvik chatter is visible on the first AI roll, persists across reload and gives way to reply or meaningful reactions',()=>{
 let b=browser();gear(b);b.run('World.travel(world,profile,()=>.5);renderWorld()');meetSalt(b,'rowan');
 assert.equal(b.run('selectEncounterOffer("cash",10)'),true);
 assert.equal(b.els.get('encounterLine').textContent,'“좋네. 손님이 오기 전에 끝내지.”');
 assert.equal(b.run('openEncounter()'),true);
 b.run('beginSide("ai");for(let i=0;i<100&&!Dialogue.smallTalk(npcId(),state.chatterUsed,flavorSeed(),{region:world.region});i++){state.turns.ai++;state.turns.player++;}');
 b.run('roll([...getDeck("ai")])');
 assert.equal(b.run('state.reaction.event'),'chatter');
 assert.equal(b.els.get('matchReaction').getAttribute('data-event'),'chatter');
 const line=b.run('state.reaction.line'),used=b.run('JSON.stringify(state.chatterUsed)');
 assert.ok(b.run('Dialogue.saltvik.npcs.rowan.chatter').includes(line));
 b=browser(b.storage);assert.equal(b.run('state.reaction.line'),line);assert.equal(b.run('JSON.stringify(state.chatterUsed)'),used);
 b.run('state.scores.player=state.terms.target;state.turns.player=state.turns.ai+1;beginSide("ai");maybeSmallTalk()');
 assert.equal(b.run('state.reaction.event'),'aiReply');
 assert.equal(b.run('state.reaction.line'),'허, 바람이 아직 내 쪽으로 불 수도 있지.');
});
test('journey stop suppresses camp ordering and auto-advances after last slot is spent',()=>{
 let b=browser();b.run('World.travel(world,profile,()=>.5,5);goWorld(world.place);renderWorld()');
 assert.equal(b.els.get('worldTitle').textContent,'야영지');assert.equal(b.els.get('remainingSlots').textContent,'2 / 2');
 assert.equal(b.els.get('drinkMenuBtn').hidden,true);assert.equal(b.els.get('tableDrinkBtn').hidden,false);
 assert.equal(b.els.get('mapNav').disabled,false);assert.equal(b.els.get('returnHubBtn').hidden,true);
 b.run('spendTime(()=>.99);spendTime(()=>.99)');finishTransition(b);
 assert.equal(b.els.get('worldTitle').textContent,'길목의 여관');assert.equal(b.els.get('remainingSlots').textContent,'3 / 3');
 b.els.get('drinkMenuBtn').click();assert.equal(b.els.get('drinkItems').children.length,4);
 const drinks=b.run('JSON.stringify(world.journey.drinks)');b=browser(b.storage);assert.equal(b.run('JSON.stringify(world.journey.drinks)'),drinks);
 b.els.get('restBtn').click();finishTransition(b);assert.equal(b.run('world.day'),6);assert.equal(b.run('world.region'),'saltvik');
});
test('passive scoring applies to player choices, blocks Q, and fixed-value badges modify a selected die',()=>{
 const b=browser();b.run('profile.token="twins";profile.tokens=["twins"];renderWorld()');encounter(b,'oswin','cash',5);
 b.run('state.phase="rolling";state.pendingDice=[2,5,6,6].map(value=>({type:"bone",value,rot:0}));resolveRoll()');
 assert.equal(b.run('state.phase'),'choosing');assert.equal(b.els.get('tokenBtn').disabled,true);b.els.get('autoBtn').click();assert.equal(b.run('selectScore()'),200);
 b.run('state.terms.badges.player="deception";state.selection=new Set([0]);state.tokenUsed.player=false;redraw()');b.els.get('tokenBtn').click();assert.equal(b.run('state.dice[0].value'),6);assert.equal(b.run('state.tokenUsed.player'),true);
});
test('a saved choice legal only under the former twin rings rule resolves the same dice under the current rule',async()=>{
 for(const side of ['player','ai']){
  let b=browser();
  b.run('profile.token="twins";profile.tokens=["twins"];world.accounts.oswin.tokens=["twins"];world.accounts.oswin.token="twins"');
  encounter(b,'oswin','cash',5);
  b.run('state.side='+JSON.stringify(side)+';state.phase='+JSON.stringify(side==='player'?'choosing':'ai-choice')+';state.dice=[2,2,6,6].map(value=>({type:"bone",value,rot:0}));state.pendingDice=null;state.selection=new Set([0,1,2,3]);state.points=500;state.scores.player=100;save()');
  const original=b.run('JSON.stringify(state.dice)');
  b=browser(b.storage);
  assert.equal(b.run('state.phase'),'rolling');
  await nextTimer(b);
  assert.equal(b.run('state.phase'),'bust');
  assert.equal(b.run('JSON.stringify(state.dice)'),original);
  assert.equal(b.run('state.points'),0);
  assert.equal(b.run('state.scores.player'),100);
  assert.equal(b.run('profile.tokens.includes("twins")'),true);
 }
});
test('all twelve travelers can render a real encounter, start and settle a match with supplied art',()=>{
 for(const id of Object.keys(require('../dist/world.js').TRAVEL_NPCS)){
  const b=browser();b.run('profile.coins=1000;world.day=3;world.slot=1;world.place="tavern";world.encounter={npcId:'+JSON.stringify(id)+',day:3,slot:0,place:"tavern",started:false,offer:null};renderWorld()');
  assert.ok(b.els.get('worldPortrait').getAttribute('src').includes(id));
  b.run('const o=availableOffers(world.encounter.npcId)[0];selectEncounterOffer(o.mode,o.stake);openEncounter()');
  assert.equal(b.run('state.opponentId'),id);b.run('state.side="ai";react("aiBust");redraw()');
  assert.ok(b.els.get('matchPortrait').getAttribute('src').includes('concerned'));
  b.run('finishSettlement("player")');assert.equal(b.run('world.encounter'),null);
 }
});

test('every implemented character shows its own selected wager acceptance through the actual encounter UI',()=>{
 const W=require('../dist/world.js'),D=require('../dist/dialogue.js'),seen=new Set();

 const implemented=Object.entries(W.ALL_NPCS);

 for(const [id,n] of implemented){
  let b=browser();gear(b);
  const quoted=JSON.stringify(id),place=id==='marta'||id==='hester'||id==='fritz'?'shop':'tavern';
  if(W.MONASTERY_NPCS[id]||
   W.REGIONS.outlawden.npcs.includes(id)){
   b.run(`
    profile.coins=1000;

    for(const dest of [
     'saltvik',
     'haarsternort',
     'valcaron',
     'aureliuskloster',
      ${W.REGIONS.outlawden.npcs.includes(id)
       ?"'outlawden'":"'monastery'"}
    ]){
     world.place='village';

     World.travel(
      world,profile,()=>.5,null,dest
     );

     while(world.journey){
      World.advanceJourney(
       world,profile,()=>.5
      );
     }
    }

    world.place=${JSON.stringify(
     id==='ambrosius'?'shop':'tavern'
    )};

    world.slot=${id==='ambrosius'?1:3};

    world.encounter={
     npcId:${JSON.stringify(id)},
     day:world.day,
     slot:world.slot-1,
     place:world.place,
     started:false,
     offer:null
    };

    profile.coins=1000;
    renderWorld();
   `);

   assert.equal(
    b.run('world.region'),
    W.REGIONS.outlawden.npcs.includes(id)
     ?'outlawden':'monastery'
   );

   assert.ok(
    b.run('!!world.accounts['+quoted+']'),
    id+' account initialized'
   );

  }else if(W.AURELIUSKLOSTER_NPCS[id]){
   b=meetAureliusDialogue(id);
   gear(b);
   b.run('profile.coins=1000;renderWorld()');
  }else{
   if(W.SALT_NPCS[id]||W.HAAR_NPCS[id]||W.VALCARON_NPCS[id])b.run('World.travel(world,profile,()=>.5);');
   if(W.HAAR_NPCS[id]||W.VALCARON_NPCS[id])b.run('World.travel(world,profile,()=>.5,1,"haarsternort");');
   if(W.VALCARON_NPCS[id])b.run('profile.coins=1000;World.travel(world,profile,()=>.5,1,"valcaron");');
   b.run('profile.coins=1000;world.day=3;world.slot=1;world.place='+JSON.stringify(place)+';world.encounter={npcId:'+quoted+',day:3,slot:0,place:world.place,started:false,offer:null};renderWorld()');
  }
  const all=JSON.parse(b.run('JSON.stringify(availableOffers('+quoted+'))'));
  assert.ok(all.some(o=>o.mode==='cash'),id);
  const cash=all.find(o=>o.mode==='cash'&&o.stake>0);
  const chosen=[cash,...all.filter(o=>o.mode!=='cash'||o.stake===0)];
  for(const offer of chosen){
   assert.equal(b.run('selectEncounterOffer('+JSON.stringify(offer.mode)+','+offer.stake+')'),true,id);
   const text=b.els.get('encounterLine').textContent;
   const expected=b.run('Dialogue.wagerReply(world,'+quoted+',profile,world.encounter.offer,availableOffers('+quoted+'))');
   assert.equal(text,'“'+expected+'”',id);
   
   // Monastery-specific dialogue will be connected
   // in the dedicated dialogue implementation stage.
   if(offer===cash){
       let key=text;

    if(id==='edmund'||id==='marcel'){
     assert.equal(text,'“좋네.”',id);
     key=text+'|'+id;
    }else{
     assert.notEqual(text,'“좋네.”',id);
    }

    assert.ok(!seen.has(key),id);
    seen.add(key);
   }

   b=browser(b.storage);assert.equal(b.els.get('encounterLine').textContent,text,id+' after reload');
   b.run('clearEncounterOffer()');
  }
 }
 assert.equal(seen.size,implemented.length);

});

test('all traveler reaction events display individual dialogue in the actual match UI',()=>{
 const W=require('../dist/world.js');const events=['aiReply','playerBust','aiBust','playerBig','aiBig','playerHot','aiHot','playerLead','aiLead','playerWin','aiWin'];
 for(const id of Object.keys(W.TRAVEL_NPCS)){
  const b=browser();const q=JSON.stringify(id);
  b.run('profile.coins=1000;world.day=3;world.slot=1;world.place="tavern";world.encounter={npcId:'+q+',day:3,slot:0,place:"tavern",started:false,offer:null};renderWorld();const first=availableOffers('+q+')[0];selectEncounterOffer(first.mode,first.stake);openEncounter()');
  for(const event of events){
   const e=JSON.stringify(event);
   b.run('resetReactionSpeech();state.speech=null;state.reaction=null;react('+e+');renderReaction()');
   const expected=b.run('Dialogue.travelReaction('+q+','+e+',flavorSeed())');
   assert.equal(b.els.get('reactionLine').textContent,'“'+expected+'”',id+' '+event);
   assert.equal(b.els.get('matchReaction').getAttribute('data-event'),event);
  }
 }
});

test('city travel button opens real camp and inn then loads correct city scene and cargo work',()=>{
 const b=browser();b.run('profile.coins=1000;World.travel(world,profile,()=>.5);renderWorld()');
 travelUI(b,'haarsternort');assert.equal(b.run('World.stopKind(world)'),'camp');finishTransition(b);
 b.run('resumeJourney()');finishTransition(b);assert.equal(b.run('World.stopKind(world)'),'inn');
 b.run('resumeJourney()');finishTransition(b);assert.equal(b.run('world.region'),'haarsternort');
 assert.match(b.els.get('worldIllustration').getAttribute('data-scene'),/haarsternort-city/);
 assert.equal(b.els.get('additionalTaverns').children[0].disabled,false);
 assert.equal(b.els.get('visitShop').hidden,false);
 assert.equal(b.els.get('additionalShops').children.length,1);
 b.els.get('workBtn').click();finishTransition(b);
 assert.equal(b.els.get('workTitle').textContent,'화물 선적하기');assert.equal(b.els.get('workLegend').textContent,'상자 + 나무통 + 자루 = 화물 1묶음');
 assert.equal(b.els.get('workDice').children.length,6);
});
test('pirate compass via Q checkpoints an exact full table flip, preserves held dice and consumes once',()=>{
 const b=browser();b.run('profile.coins=1000;World.travel(world,profile,()=>.5);World.travel(world,profile,()=>.5,1,"haarsternort");profile.tokens=["piratecompass"];profile.token="piratecompass";world.place="tavern";World.meet(world,()=>0);renderWorld();selectEncounterOffer("cash",10);openEncounter()');
 b.run('state.phase="choosing";state.dice=[1,2,6,5].map(value=>({type:"bone",value,rot:0}));state.held=[{type:"bone",value:1}];state.points=100;state.selection=new Set([0]);redraw()');
 assert.equal(b.els.get('tokenBtn').disabled,false);b.key('q');
 assert.equal(b.run('state.phase'),'rolling');assert.equal(b.run('JSON.stringify(state.pendingDice.map(x=>x.value))'),'[6,5,1,2]');
 b.run('resolveRoll()');assert.equal(b.run('JSON.stringify(state.dice.map(x=>x.value))'),'[6,5,1,2]');assert.equal(b.run('state.points'),100);assert.equal(b.run('state.held[0].value'),1);assert.equal(b.els.get('tokenBtn').disabled,true);
 const reload=browser(b.storage);assert.equal(reload.run('state.tokenUsed.player'),true);assert.equal(reload.run('JSON.stringify(state.dice.map(x=>x.value))'),'[6,5,1,2]');
});

test('v0.12 notebook menus preserve the exact current place and encounter without consuming time',()=>{
 const b=browser();b.els.get('visitTavern').click();b.run('spendTime(()=>0)');
 const snapshot=b.run('JSON.stringify({day:world.day,slot:world.slot,encounter:world.encounter,coins:profile.coins})');
 for(const [nav,type] of [['mapNav','map'],['collectionNav','collection'],['journalNav','journal'],['badgeNav','badges'],['rulesNav','rules']]){
  b.els.get(nav).click();assert.equal(b.run('modalType'),type);assert.equal(b.els.get('modalOverlay').hidden,false);
  assert.equal(b.els.get(nav).classes.has('active'),true);b.els.get('closeModal').click();
  assert.equal(b.run('world.place'),'tavern');assert.equal(b.els.get('encounterName').textContent,'오스윈');
  assert.equal(b.run('JSON.stringify({day:world.day,slot:world.slot,encounter:world.encounter,coins:profile.coins})'),snapshot);
 }
 assert.equal(b.els.get('returnHubBtn').hidden,true);b.els.get('declineBtn').click();b.els.get('returnHubBtn').click();
 assert.equal(b.run('world.place'),'village');assert.equal(b.run('world.slot'),1);
});
test('rest is a tavern action only and local shops and return actions share a single day budget',()=>{
 const b=browser();assert.equal(b.els.get('restBtn').hidden,true);b.els.get('restBtn').onclick();
 assert.equal(b.run('world.day'),1);assert.equal(b.run('worldTransitionActive'),false);
 b.els.get('visitShop').click();assert.equal(b.els.get('restBtn').hidden,true);b.els.get('restBtn').onclick();assert.equal(b.run('world.day'),1);
 b.els.get('shopBrowseBtn').click();assert.equal(b.els.get('returnHubBtn').hidden,false);b.els.get('returnHubBtn').click();
 b.els.get('visitTavern').click();assert.equal(b.els.get('restBtn').hidden,false);b.run('spendTime(()=>0)');b.els.get('declineBtn').click();
 b.els.get('returnHubBtn').click();assert.equal(b.run('world.slot'),1);b.els.get('visitTavern').click();assert.equal(b.run('world.slot'),1);
 b.els.get('restBtn').click();finishTransition(b);assert.equal(b.run('world.day'),2);assert.equal(b.run('world.slot'),0);
});

test('map hides names of unvisited regions, then reveals the visited region without spending money or time',()=>{
 const b=browser();b.els.get('mapNav').click();
 const nodes=()=>b.els.get('modalBody').children[0].children[0].children[0].children;

 assert.deepEqual(nodes().map(n=>n.children[1].textContent),
 [
 '브램필드',
 '미발견 지역',
 '미발견 지역',
 '미발견 지역',
 '미발견 지역',
 '미발견 지역',
 '미발견 지역'
]);

 assert.equal(nodes()[0].children[2].textContent,'현재 위치');
 b.els.get('closeModal').click();

 travelUI(b);finishTransition(b);b.els.get('mapNav').click();

 assert.deepEqual(nodes().map(n=>n.children[1].textContent),
 [
 '브램필드',
 '살트비크',
 '미발견 지역',
 '미발견 지역',
 '미발견 지역',
 '미발견 지역',
 '미발견 지역'
]);

 assert.equal(nodes()[1].children[2].textContent,'현재 위치');
 assert.equal(b.run('world.day'),2);
});

test('travel popup lists actual neighbors, costs and stops; cancellation and insufficient money never depart',()=>{
 const b=browser();b.run('profile.coins=0;renderWorld()');
 b.els.get('travelBtn').click();let rows=b.els.get('modalBody').children[0].children;
 assert.equal(rows.length,1);assert.equal(rows[0].children[1].disabled,true);rows[0].children[1].click();
 assert.equal(b.run('world.day'),1);b.els.get('closeModal').click();assert.equal(b.run('world.region'),'bramfield');
 b.run('profile.coins=100;renderWorld()');travelUI(b);finishTransition(b);
 b.els.get('travelBtn').click();rows=b.els.get('modalBody').children[0].children;
 assert.deepEqual(rows.map(c=>c.children[1].getAttribute('data-destination')),['bramfield','haarsternort']);
 assert.match(rows[1].children[0].children[1].textContent,/5일 · 35크렌/);
 assert.equal(rows[1].children[0].children[2].textContent,'야영지 → 여관');
 b.els.get('closeModal').click();assert.equal(b.run('profile.coins'),85);assert.equal(b.run('world.day'),2);
 travelUI(b,'haarsternort');finishTransition(b);assert.equal(b.run('World.stopKind(world)'),'camp');assert.equal(b.run('profile.coins'),50);
});
test('journal records encountered people and shopkeepers, shows preferred drinks, and persists without revealing strangers',()=>{
 let b=browser();b.els.get('journalNav').click();assert.equal(b.els.get('modalBody').children[1].textContent,'아직 기록한 인물이 없다.');
 b.els.get('closeModal').click();b.els.get('visitShop').click();b.els.get('shopLeaveBtn').click();b.els.get('visitTavern').click();b.run('spendTime(()=>0)');
 b.els.get('declineBtn').click();b=browser(b.storage);b.els.get('journalNav').click();
 const cards=b.els.get('modalBody').children[1].children;
 assert.deepEqual(cards.map(c=>c.getAttribute('data-npc')),['marta','oswin']);
 assert.equal(cards[0].children[1].children[2].textContent,'포도주');
 assert.equal(cards[1].children[1].children[2].textContent,'맥주');
 assert.equal(b.run('world.journalKnown.includes("toby")'),false);
});
test('badge album stores ever-acquired badges after loss and bag lists only owned items and drinks',()=>{
 let b=browser();b.run('profile.tokens=["luck","oak"];profile.drinks={beer:2};save()');
 b.run('profile.tokens=["luck"];save()');b=browser(b.storage);
 b.els.get('badgeNav').click();b.run('badgeCategory="unique";openModal("badges")');
 const row=b.els.get('modalBody').children[2].children.find(c=>c.getAttribute('data-badge-id')==='oak');
 assert.ok(row);assert.equal(row.children[row.children.length-1].textContent,'수집 기록');
 assert.equal(b.els.get('modalBody').children[1].textContent,'1 / 9 수집');
 b.els.get('closeModal').click();b.els.get('collectionNav').click();b.run('collectionCategory="badge";openModal("collection")');
 assert.equal(b.els.get('modalBody').children[1].children.length,1);
 b.run('collectionCategory="drinks";openModal("collection")');const drink=b.els.get('modalBody').children[1].children[0];
 
 assert.equal(drink.children[0].src,'assets/drinks/beer.webp');
 assert.equal(drink.children[1].textContent,'맥주');
 assert.equal(drink.children[2].textContent,'2잔');

});

test('v0.12.1 portrait framing leaves the early villages unchanged and applies closer camera settings to all seated NPCs',()=>{
 const b=browser();
 b.run('setPortrait($("worldPortrait"),"lothar")');
 assert.equal(b.els.get('worldPortrait').getAttribute('data-framing'),'seated');
 assert.equal(b.els.get('worldPortrait').getAttribute('src'),'assets/characters/lothar.webp');
 assert.equal(b.els.get('worldPortrait').style['--portrait-world'],'127%');
 for(const id of ['oswin','toby','marta','felix','hester','howell','marena','rowan']){
  b.run('setPortrait($("worldPortrait"),'+JSON.stringify(id)+')');
  assert.equal(b.els.get('worldPortrait').getAttribute('data-framing'),'bust');
  assert.equal(b.els.get('worldPortrait').style['--portrait-shift'],'-50%');
 }
 assert.equal(b.run('Object.keys(PORTRAIT_FRAMING).length'),24);
 assert.ok(b.run('Object.keys(World.TRAVEL_NPCS).every(id=>PORTRAIT_FRAMING[id]) && Object.keys(World.HAAR_NPCS).every(id=>PORTRAIT_FRAMING[id])'));
});
test('seated match framing remains identical when the concerned reaction replaces the basic portrait',()=>{
 const b=browser();b.run('profile.coins=1000;World.travel(world,profile,()=>.5);World.travel(world,profile,()=>.5,1,"haarsternort");world.place="tavern";World.meet(world,()=>0);renderWorld();selectEncounterOffer("cash",10);openEncounter()');
 const p=b.els.get('matchPortrait');assert.equal(p.getAttribute('data-framing'),'seated');assert.equal(p.getAttribute('data-npc'),'hagen');
 const size=p.style['--portrait-match'],shift=p.style['--portrait-shift'];
 b.run('state.reaction={mood:"concerned",line:"...",event:"aiBust"};renderReaction()');
 assert.equal(p.getAttribute('src'),'assets/characters/reactions/hagen-concerned.webp');
 assert.equal(p.style['--portrait-match'],size);assert.equal(p.style['--portrait-shift'],shift);
});
test('journal portrait click opens unmodified original image and returns to the same category and encounter',()=>{
 const b=browser();b.run('world.journalKnown=["oswin","lothar"];save();goWorld("tavern");spendTime(()=>0)');
 const before=b.run('JSON.stringify({day:world.day,slot:world.slot,encounter:world.encounter,coins:profile.coins})');
 b.els.get('journalNav').click();b.run('journalCategory="travelers";openModal("journal")');
 const card=b.els.get('modalBody').children[1].children[0],preview=card.children[0],img=preview.children[0];
 assert.equal(card.getAttribute('data-npc'),'lothar');assert.equal(img.getAttribute('data-framing'),'seated');assert.equal(img.src,'assets/characters/lothar.webp');
 preview.click();assert.equal(b.run('modalType'),'journal-detail');
 const original=b.els.get('modalBody').children[0].children[0];assert.equal(original.className,'journal-full-portrait');assert.equal(original.src,img.src);assert.equal(original.getAttribute('data-framing'),null);
 b.els.get('modalBody').children[1].children[1].click();assert.equal(b.run('modalType'),'journal');assert.equal(b.run('journalCategory'),'travelers');
 b.run('openModal("journal-detail",{id:"bruno"})');assert.equal(b.run('modalType'),'journal');
 b.els.get('closeModal').click();assert.equal(b.run('JSON.stringify({day:world.day,slot:world.slot,encounter:world.encounter,coins:profile.coins})'),before);
});

test('dialogue reading times scale with text and discard overlapping ordinary reactions',()=>{
 let b=browser();

 encounter(b,'oswin');

 const short=b.run(
  'speechDuration("aiBig","흠.","oswin")'
 );

 const normal=b.run(
  'speechDuration("aiBig","허허, 그 주사위는 정말 잘 나오는구먼.","oswin")'
 );

 const long=b.run(
  'speechDuration("aiBig","가".repeat(150),"oswin")'
 );

 assert.equal(short,2200);
 assert.ok(normal>short);
 assert.equal(long,7000);

 const chatter=b.run(
  'speechDuration("chatter","흠.","oswin")'
 );

 assert.equal(chatter,4000);

 const before=b.timers.length;

 b.run('react("playerBig");redraw()');

 assert.equal(b.timers.length,before);
 assert.equal(b.speechTimers.length,1);

 const first=b.els.get('reactionLine').textContent;

 assert.equal(first,'“오호, 멋지게 굴렸구먼!”');

 // reaction이 사라져도 현재 말풍선은 유지한다.
 b.run('state.reaction=null;redraw()');

 assert.equal(
  b.els.get('reactionLine').textContent,
  first
 );

 assert.equal(b.run('state.phase'),'ready');

 // 동급의 주요 반응은 최신 상황으로 교체한다.
 b.run('react("aiBust");redraw()');

 const latest=b.els.get('reactionLine').textContent;

 assert.equal(
  latest,
  '“이런, 오늘은 주사위가 말을 안 듣는군.”'
 );

 assert.equal(b.speechTimers.length,1);

 // 낮은 우선순위의 일반 반응은 생략한다.
 b.run('react("aiLead");redraw()');

 assert.equal(
  b.els.get('reactionLine').textContent,
  latest
 );

 assert.equal(b.run('state.speech.pending'),null);

 assert.notEqual(
  b.run('state.speech.seen'),
  b.run('state.speech.handled')
 );

 // 새로고침 후에도 생략한 대사는 나타나지 않는다.
 b=browser(b.storage);

 assert.equal(
  b.els.get('reactionLine').textContent,
  latest
 );

 b.speechTimers.shift()();

 assert.equal(
  b.els.get('matchReaction').getAttribute('data-visible'),
  'false'
 );

 b.speechTimers.shift()();

 assert.equal(
  b.els.get('reactionLine').textContent,
  ''
 );

 assert.equal(
  b.els.get('matchReaction').hidden,
  true
 );

 // 생략된 대사의 뒤늦은 재출력을 방지한다.
 b.run('redraw()');

 assert.equal(
  b.els.get('matchReaction').hidden,
  true
 );

 assert.equal(b.speechTimers.length,0);
});

test('reload preserves active dialogue without queued reactions; priority speech takes precedence',()=>{
 let b=browser();
 encounter(b,'oswin');

 b.run('react("playerBig");redraw();react("aiBust");redraw();state.reaction=null;redraw()');

 const first=b.els.get('reactionLine').textContent;

 b=browser(b.storage);

 assert.equal(b.els.get('reactionLine').textContent,first);
 assert.equal(b.run('state.speech.pending'),null);

 b.run('react("aiReply");redraw()');

 assert.equal(
  b.els.get('matchReaction').getAttribute('data-event'),
  'aiReply'
 );

 assert.equal(b.run('state.speech.pending'),null);

 b.run('react("playerWin");redraw()');

 assert.equal(
  b.els.get('matchReaction').getAttribute('data-event'),
  'playerWin'
 );

 assert.equal(b.speechTimers.length,0);
 assert.equal(b.els.get('matchReaction').hidden,false);
});

test('v0.12.2 Raul and Admiral share a name; unlabelled parrot speech has its own delayed reading window',()=>{
 const b=browser(),D=require('../dist/dialogue.js'),W=require('../dist/world.js');
 assert.equal(W.HAAR_NPCS.raul.name,'라울과 제독');
 b.run('profile.coins=1000;World.travel(world,profile,()=>.5);World.travel(world,profile,()=>.5,1,"haarsternort");world.day=3;world.slot=1;world.place="tavern";world.encounter={npcId:"raul",day:3,slot:0,place:"tavern",started:false,offer:null};renderWorld()');
 assert.equal(b.els.get('encounterName').textContent,'라울과 제독');
 assert.equal(b.run('selectEncounterOffer("cash",20);openEncounter()'),true);
 assert.equal(b.run('rivalName()'),'라울과 제독');
 assert.equal(b.els.get('wagerRivalName').textContent,'라울과 제독');
 b.run('react("aiBust");redraw()');
 const main=D.portReaction('raul','aiBust'),parrot=D.parrotLine('raul',main);
 assert.ok(parrot);assert.equal(b.els.get('reactionLine').textContent,'“'+main+'”');
 assert.equal(b.els.get('reactionParrot').textContent,'“'+parrot+'”');
 assert.equal(b.els.get('reactionParrot').getAttribute('data-visible'),'false');
 assert.equal(b.speechTimers[0].delay,700);
 assert.ok(b.speechTimers[1].delay>b.run('speechDuration("aiBust",'+JSON.stringify(main)+',"oswin")')+700);
 b.speechTimers.shift()();assert.equal(b.els.get('reactionParrot').getAttribute('data-visible'),'true');
});

test('v0.13 city hub opens both taverns and shops, Zahir trade survives reload',()=>{
 let b=browser();b.run('profile.coins=2000;World.travel(world,profile,()=>.5);World.travel(world,profile,()=>.5,1,"haarsternort");world.day=7;renderWorld()');
 b.els.get('additionalTaverns').children[0].click();assert.equal(b.els.get('worldTitle').textContent,'큰 이빨');
 assert.match(b.els.get('worldIllustration').getAttribute('data-scene'),/big-tooth/);
 b.run('world.encounter={npcId:"zahir",day:7,slot:0,place:"tavern",venue:"big-tooth",started:false,offer:null};world.slot=1;renderWorld()');
 assert.equal(b.els.get('tradeBrowseBtn').hidden,false);b.els.get('tradeBrowseBtn').click();
 assert.equal(b.els.get('tradeCatalog').hidden,false);assert.equal(b.els.get('tradeItems').children.length,3);
 b.run('purchase("ivorytusk","zahir")');assert.equal(b.run('world.traderStock.zahir.ivorytusk'),0);
 b=browser(b.storage);assert.equal(b.els.get('worldTitle').textContent,'큰 이빨');assert.equal(b.run('profile.owned.ivorytusk'),1);
 b.els.get('declineBtn').click();b.els.get('returnHubBtn').click();
 b.els.get('additionalShops').children[0].click();assert.equal(b.els.get('worldTitle').textContent,'황금 저울');assert.equal(b.els.get('shopMerchantName').textContent,'카타리나');
 b.els.get('shopBrowseBtn').click();b.run('purchase("navigator")');assert.equal(b.run('profile.owned.navigator'),1);
 b=browser(b.storage);assert.equal(b.els.get('worldTitle').textContent,'황금 저울');assert.equal(b.run('world.haarShops["gold-shop"].navigator'),1);
 b.els.get('shopLeaveBtn').click();b.els.get('visitShop').click();assert.equal(b.els.get('shopMerchantName').textContent,'사비나');assert.match(b.els.get('worldIllustration').getAttribute('data-scene'),/dock-shop/);
});

// rollValue is an imported module; control its actual RNG for these tests.
function smithRollAt(value,action){
 const original=Math.random;Math.random=()=>value;try{return action();}finally{Math.random=original;}
}
function smithBust(b,values=[2,3,4],points=750){
 b.run('state.side="player";state.phase="rolling";state.points='+points+';state.held=[{type:"bone",value:1,rot:0}];state.pendingDice='+JSON.stringify(values.map((value,i)=>({type:'bone',value,rot:0,key:i})))+';resolveRoll()');
}
test('smith pauses a bust, preserves points and selected die on reload, uses Q only once, and continues ordinary scoring on success',async()=>{
 let b=browser();b.run('profile.tokens=["smith"];profile.token="smith"');encounter(b,'oswin');
 smithBust(b);assert.equal(b.run('state.phase'),'bust-choice');assert.equal(b.run('state.points'),750);
 assert.equal(b.run('state.turns.player'),0);assert.equal(b.timers.length,0);
 assert.equal(b.els.get('rollBtn').disabled,true);assert.equal(b.els.get('bankBtn').disabled,false);
 assert.equal(b.els.get('bankBtn').textContent,'파클 확정');assert.equal(b.els.get('tokenBtn').disabled,true);
 b.key('q');assert.equal(b.run('state.tokenUsed.player'),false);
 b.key('2');assert.equal(b.els.get('tokenBtn').disabled,false);b.key('3');assert.equal(b.run('JSON.stringify([...state.selection])'),'[2]');
 b=browser(b.storage);assert.equal(b.run('state.phase'),'bust-choice');assert.equal(b.run('state.points'),750);
 assert.equal(b.run('JSON.stringify([...state.selection])'),'[2]');assert.equal(b.timers.length,0);
 b.key('a');assert.equal(b.run('state.selection.size'),0);b.key('2');
 const unchanged=b.run('JSON.stringify(state.dice.filter((_,i)=>i!==1))');
 smithRollAt(.01,()=>b.key('q'));
 assert.equal(b.run('state.phase'),'rolling');assert.equal(b.run('state.tokenUsed.player'),true);
 assert.equal(b.run('state.pendingDice[1].value'),1);assert.equal(b.run('JSON.stringify(state.pendingDice.filter((_,i)=>i!==1))'),unchanged);
 b=browser(b.storage);assert.equal(b.run('state.phase'),'rolling');await nextTimer(b);
 assert.equal(b.run('state.phase'),'choosing');assert.equal(b.run('state.points'),750);
 assert.equal(b.run('state.held[0].value'),1);assert.equal(b.els.get('bankBtn').textContent,'점수 확정');
 b.key('2');assert.equal(b.els.get('tokenBtn').disabled,true);b.key('Enter');
 assert.equal(b.run('state.scores.player'),850);assert.equal(b.run('state.phase'),'banked');
});
test('smith decline keeps the use for a later turn and loses points once; a failed rescue consumes it and ends the turn',async()=>{
 let b=browser();b.run('profile.tokens=["smith"];profile.token="smith"');encounter(b,'oswin');
 smithBust(b,[2,4],500);b.key('Enter');
 assert.equal(b.run('state.phase'),'bust');assert.equal(b.run('state.points'),0);assert.equal(b.run('state.tokenUsed.player'),false);
 b.key('Enter');assert.equal(b.timers.length,1);b=browser(b.storage);
 await nextTimer(b);assert.equal(b.run('state.turns.player'),1);assert.equal(b.run('state.side'),'ai');
 // Independent later turn: the unused seal may still be spent.
 b.run('beginSide("player")');smithBust(b,[2,4],500);
 b.key('1');smithRollAt(.25,()=>b.key('q'));
 assert.equal(b.run('state.pendingDice[0].value'),2);
 b=browser(b.storage);await nextTimer(b);
 assert.equal(b.run('state.phase'),'bust');assert.equal(b.run('state.points'),0);assert.equal(b.run('state.tokenUsed.player'),true);
 b.run('beginSide("player")');smithBust(b,[2,3,4],400);assert.equal(b.run('state.phase'),'bust');
 assert.equal(b.run('state.points'),0);assert.equal(b.els.get('bankBtn').disabled,true);
});
test('smith regular single die reroll still works, while luck offers no rescue when already busted',()=>{
 let b=browser();b.run('profile.tokens=["smith"];profile.token="smith"');encounter(b,'oswin');
 keyboardChoice(b,[1,2,3]);b.key('3');smithRollAt(.01,()=>b.key('q'));assert.equal(b.run('state.pendingDice[2].value'),1);assert.equal(b.run('state.tokenUsed.player'),true);
 b=browser();b.run('profile.tokens=["luck"];profile.token="luck"');encounter(b,'oswin');smithBust(b);
 assert.equal(b.run('state.phase'),'bust');assert.equal(b.run('state.points'),0);
});
test('AI smith rescues a bust automatically using one die with no player controls and no second use',async()=>{
 let b=browser();b.run('world.accounts.oswin.tokens=["smith"];world.accounts.oswin.token="smith"');encounter(b,'oswin');
 smithRollAt(.01,()=>b.run('state.side="ai";state.phase="rolling";state.points=600;state.pendingDice=[2,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()'));
 assert.equal(b.run('state.tokenUsed.ai'),true);assert.equal(b.run('state.phase'),'rolling');assert.equal(b.run('state.points'),600);
 assert.equal(b.run('state.pendingDice.map(d=>d.value).filter(v=>v===1).length'),1);
 assert.equal(b.els.get('tokenBtn').disabled,true);
 b=browser(b.storage);await nextTimer(b);assert.equal(b.run('state.phase'),'ai-choice');
 b.run('state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');
 assert.equal(b.run('state.phase'),'bust');assert.equal(b.run('state.points'),0);
});
test('patience salvage uses its own name and cap, not the old fish effect name',()=>{
 const b=browser();b.run('profile.tokens=["patience"];profile.token="patience"');encounter(b,'oswin');
 b.key('q');smithBust(b,[2,3],1400);assert.equal(b.run('state.scores.player'),500);
 assert.equal(b.els.get('notice').textContent,'인내의 인장 · 500점 확정');
 assert.ok(b.run('state.logs[0].msg.includes("인내의 인장")'));
});
// Valcaron general badge tests

function valcaronBadgeMatch(id){
 const b=browser();
 b.run('profile.tokens='+JSON.stringify([id])+
 ';profile.token='+JSON.stringify(id));
 encounter(b,'oswin','cash',5);
 return b;
}

test('Valcaron six general badges have correct prices',()=>{
 const {TOKENS}=require('../dist/rules.js');
 const expected={
  ascend:100,
  descend:110,
  novice:65,
  initiative:110,
  amplify:150,
  trinity:180
 };
 for(const [id,price] of Object.entries(expected)){
  assert.ok(TOKENS[id],id);
  assert.equal(TOKENS[id].price,price,id);
 }
});

test('ascend increases one selected die and cannot increase six',()=>{
 const b=valcaronBadgeMatch('ascend');
 keyboardChoice(b,[1,4,6]);

 b.key('3');
 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('3');
 b.key('2');
 assert.equal(b.els.get('tokenBtn').disabled,false);

 b.key('q');
 assert.equal(b.run('state.dice[1].value'),5);
 assert.equal(b.run('state.dice[0].value'),1);
 assert.equal(b.run('state.dice[2].value'),6);
 assert.equal(b.run('state.tokenUsed.player'),true);
 assert.equal(b.els.get('tokenBtn').disabled,true);
});

test('descend decreases one selected die and cannot decrease one',()=>{
 const b=valcaronBadgeMatch('descend');
 keyboardChoice(b,[1,2,6]);

 b.key('1');
 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('1');
 b.key('2');
 assert.equal(b.els.get('tokenBtn').disabled,false);

 b.key('q');
 assert.equal(b.run('state.dice[1].value'),1);
 assert.equal(b.run('state.tokenUsed.player'),true);
});

test('novice changes a selected die to two',()=>{
 const b=valcaronBadgeMatch('novice');
 keyboardChoice(b,[1,5,6]);

 b.key('3');
 b.key('q');

 assert.equal(b.run('state.dice[2].value'),2);
 assert.equal(b.run('state.dice[0].value'),1);
 assert.equal(b.run('state.dice[1].value'),5);
 assert.equal(b.run('state.tokenUsed.player'),true);
});

test('Valcaron manipulation badges cannot rescue a bust',()=>{
 for(const id of ['ascend','descend','novice']){
  const b=valcaronBadgeMatch(id);

  smithBust(b,[2,3,4],500);

  assert.equal(b.run('state.phase'),'bust',id);
  assert.equal(b.run('state.points'),0,id);
  assert.equal(b.run('state.tokenUsed.player'),false,id);
  assert.equal(b.els.get('tokenBtn').disabled,true,id);
 }
});

test('initiative grants 300 points once and survives reload',()=>{
 let b=valcaronBadgeMatch('initiative');

 assert.equal(b.run('state.scores.player'),300);
 assert.equal(b.run('state.scores.ai'),0);

 b=browser(b.storage);
 assert.equal(b.run('state.scores.player'),300);

 b.run('beginSide("player")');
 assert.equal(b.run('state.scores.player'),300);
});

test('trinity recognizes two three four as a passive scoring combination',()=>{
 const b=valcaronBadgeMatch('trinity');

 b.run('state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');

 assert.equal(b.run('state.phase'),'choosing');
 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('a');
 assert.equal(b.run('selectScore()'),200);

 b.key('Enter');
 assert.equal(b.run('state.scores.player'),200);
});
// Amplify badge tests

test('amplify can only be activated before the first roll',()=>{
 const b=valcaronBadgeMatch('amplify');

 assert.equal(b.els.get('tokenBtn').disabled,false);

 keyboardChoice(b,[1,5,6]);

 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('q');

 assert.equal(b.run('state.tokenUsed.player'),false);
 assert.equal(b.run('state.armed.player'),null);
});

test('amplify increases banked score by 25 percent rounded down',()=>{
 const cases=[
  [150,150],
  [200,250],
  [350,400],
  [750,900],
  [1000,1250],
  [1500,1850]
 ];

 for(const [points,expected] of cases){
  const b=valcaronBadgeMatch('amplify');

  b.key('q');

  assert.equal(b.run('state.armed.player'),'amplify');
  assert.equal(b.run('state.tokenUsed.player'),true);

  b.run('state.points='+points+';bank()');

  assert.equal(b.run('state.scores.player'),expected);
  assert.equal(b.run('state.armed.player'),null);
  assert.equal(b.run('state.tokenUsed.player'),true);
 }
});

test('amplify survives hot dice and applies to the entire turn',()=>{
 const b=valcaronBadgeMatch('amplify');

 b.key('q');

 keyboardChoice(b,[1,1,1,5,5,5]);
 b.key('a');

 b.run('commitSelection();redraw()');

 assert.equal(b.run('state.points'),2500);
 assert.equal(b.run('state.armed.player'),'amplify');
 assert.equal(b.run('state.scores.player'),0);

 b.run('state.phase="rolling";state.pendingDice=[1,5,2,3,4,6].map(value=>({type:"bone",value,rot:0}));resolveRoll()');

 b.key('1');
 b.key('2');
 b.key('Enter');

 assert.equal(b.run('state.scores.player'),3300);
 assert.equal(b.run('state.armed.player'),null);
});

test('amplify is consumed when the player busts',()=>{
 const b=valcaronBadgeMatch('amplify');

 b.key('q');

 b.run('state.points=800;state.phase="rolling";state.pendingDice=[2,3,4].map(value=>({type:"bone",value,rot:0}));resolveRoll()');

 assert.equal(b.run('state.phase'),'bust');
 assert.equal(b.run('state.points'),0);
 assert.equal(b.run('state.scores.player'),0);
 assert.equal(b.run('state.armed.player'),null);
 assert.equal(b.run('state.tokenUsed.player'),true);

 b.run('beginSide("player")');

 assert.equal(b.els.get('tokenBtn').disabled,true);
});

test('amplify activation survives reload',()=>{
 let b=valcaronBadgeMatch('amplify');

 b.key('q');

 b=browser(b.storage);

 assert.equal(b.run('state.armed.player'),'amplify');
 assert.equal(b.run('state.tokenUsed.player'),true);
 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.run('state.points=1000;bank()');

 assert.equal(b.run('state.scores.player'),1250);
 assert.equal(b.run('state.armed.player'),null);
});

test('amplify cannot be activated twice in one match',()=>{
 const b=valcaronBadgeMatch('amplify');

 b.key('q');
 b.run('state.points=400;bank()');

 assert.equal(b.run('state.scores.player'),500);

 b.run('beginSide("player")');

 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('q');

 assert.equal(b.run('state.armed.player'),null);

 b.run('state.points=400;bank()');

 assert.equal(b.run('state.scores.player'),900);
});

// Valcaron NPC badge integration tests

function valcaronNpcBadgeMatch(id){
 const b=browser();

 b.run('world.accounts.oswin.tokens='+JSON.stringify([id])+
 ';world.accounts.oswin.token='+JSON.stringify(id));

 encounter(b,'oswin','cash',5);

 return b;
}

function valcaronNpcRoll(b,values){
 b.run(
  'state.side="ai";state.phase="rolling";'+
  'state.pendingDice='+JSON.stringify(values)+
  '.map(value=>({type:"bone",value,rot:0}));'+
  'resolveRoll()'
 );
}

test('NPC ascend changes the correct die to five',()=>{
 const b=valcaronNpcBadgeMatch('ascend');

 valcaronNpcRoll(b,[5,5,4]);

 assert.equal(b.run('state.phase'),'ai-choice');

 b.run('aiChoose()');

 assert.equal(b.run('state.dice[2].value'),5);
 assert.equal(b.run('state.tokenUsed.ai'),true);
 assert.equal(b.run('state.tokenUsed.player'),false);
});

test('NPC descend changes the correct die to one',()=>{
 const b=valcaronNpcBadgeMatch('descend');

 valcaronNpcRoll(b,[1,1,2]);
 b.run('aiChoose()');

 assert.equal(b.run('state.dice[2].value'),1);
 assert.equal(b.run('state.tokenUsed.ai'),true);
});

test('NPC novice changes the correct die to two',()=>{
 const b=valcaronNpcBadgeMatch('novice');

 valcaronNpcRoll(b,[2,2,3,5]);
 b.run('aiChoose()');

 assert.equal(b.run('state.dice[2].value'),2);
 assert.equal(b.run('state.tokenUsed.ai'),true);
});

test('NPC manipulation badges cannot rescue a bust',()=>{
 for(const id of ['ascend','descend','novice']){
  const b=valcaronNpcBadgeMatch(id);

  b.run('state.points=700');
  valcaronNpcRoll(b,[2,3,4]);

  assert.equal(b.run('state.phase'),'bust',id);
  assert.equal(b.run('state.points'),0,id);
  assert.equal(b.run('state.scores.ai'),0,id);
  assert.equal(b.run('state.tokenUsed.ai'),false,id);
 }
});

test('NPC initiative grants 300 points exactly once',()=>{
 let b=valcaronNpcBadgeMatch('initiative');

 assert.equal(b.run('state.scores.ai'),300);
 assert.equal(b.run('state.scores.player'),0);
 assert.equal(b.run('state.tokenUsed.ai'),false);

 b=browser(b.storage);

 assert.equal(b.run('state.scores.ai'),300);

 b.run('beginSide("ai")');

 assert.equal(b.run('state.scores.ai'),300);
});

test('NPC amplify activates and applies its rounded bank bonus',()=>{
 const b=valcaronNpcBadgeMatch('amplify');

 b.run('beginSide("ai")');

 assert.equal(b.run('state.armed.ai'),null);
 assert.equal(b.run('state.tokenUsed.ai'),false);

 b.run('state.scores.ai=1000;beginSide("ai")');

 assert.equal(b.run('state.armed.ai'),'amplify');
 assert.equal(b.run('state.tokenUsed.ai'),true);

 b.run('state.points=750;bank()');

 assert.equal(b.run('state.scores.ai'),1900);
 assert.equal(b.run('state.armed.ai'),null);

 b.run('beginSide("ai")');

 assert.equal(b.run('state.armed.ai'),null);
 assert.equal(b.run('state.tokenUsed.ai'),true);
});

test('NPC amplify is consumed on bust without granting points',()=>{
 const b=valcaronNpcBadgeMatch('amplify');

 b.run('state.scores.ai=1000;beginSide("ai")');

 assert.equal(b.run('state.armed.ai'),'amplify');

 b.run('state.points=800');
 valcaronNpcRoll(b,[2,3,4]);

 assert.equal(b.run('state.phase'),'bust');
 assert.equal(b.run('state.scores.ai'),1000);
 assert.equal(b.run('state.points'),0);
 assert.equal(b.run('state.armed.ai'),null);
 assert.equal(b.run('state.tokenUsed.ai'),true);
});

test('NPC trinity recognizes and scores its passive combination',()=>{
 const b=valcaronNpcBadgeMatch('trinity');

 valcaronNpcRoll(b,[2,3,4]);

 assert.equal(b.run('state.phase'),'ai-choice');

 b.run('state.selection=new Set([0,1,2]);commitSelection();bank()');

 assert.equal(b.run('state.scores.ai'),200);
 assert.equal(b.run('state.tokenUsed.ai'),false);
});

test('NPC used manipulation badge survives reload',()=>{
 let b=valcaronNpcBadgeMatch('ascend');

 valcaronNpcRoll(b,[5,5,4]);
 b.run('aiChoose()');

 assert.equal(b.run('state.tokenUsed.ai'),true);

 b=browser(b.storage);

 assert.equal(b.run('state.tokenUsed.ai'),true);
 assert.equal(b.run('state.dice[2].value'),5);

 b.run('beginSide("ai")');
 valcaronNpcRoll(b,[5,5,4]);

 assert.equal(b.run('flipCompass(2)'),false);
 assert.equal(b.run('state.dice[2].value'),4);
});

test('NPC armed amplify survives reload and applies only once',()=>{
 let b=valcaronNpcBadgeMatch('amplify');

 b.run('state.scores.ai=1000;beginSide("ai")');

 assert.equal(b.run('state.armed.ai'),'amplify');

 b=browser(b.storage);

 assert.equal(b.run('state.armed.ai'),'amplify');
 assert.equal(b.run('state.tokenUsed.ai'),true);

 b.run('state.points=1000;bank()');

 assert.equal(b.run('state.scores.ai'),2250);
 assert.equal(b.run('state.armed.ai'),null);

 b.run('beginSide("ai");state.points=400;bank()');

 assert.equal(b.run('state.scores.ai'),2650);
});

// Valcaron unique badge: rod

test('rod converts all low faces through the Q shortcut',()=>{
 const b=valcaronBadgeMatch('rod');

 keyboardChoice(b,[1,2,3,4,5,6]);

 assert.equal(b.els.get('tokenBtn').disabled,false);

 b.key('q');

 assert.equal(b.run('state.phase'),'rolling');
 assert.equal(
  b.run('JSON.stringify(state.pendingDice.map(d=>d.value))'),
  '[6,6,6,4,5,6]'
 );

 b.run('resolveRoll()');

 assert.equal(b.run('state.phase'),'choosing');
 assert.equal(
  b.run('JSON.stringify(state.dice.map(d=>d.value))'),
  '[6,6,6,4,5,6]'
 );
 assert.equal(b.run('state.tokenUsed.player'),true);
});

test('rod preserves held dice and accumulated points',()=>{
 const b=valcaronBadgeMatch('rod');

 keyboardChoice(b,[2,3,5,6]);

 b.run(`
  state.held=[
   {type:"bone",value:1,rot:0},
   {type:"bone",value:5,rot:0}
  ];
  state.points=150;
  state.selection=new Set([2]);
  redraw()
 `);

 const held=b.run('JSON.stringify(state.held)');

 b.key('q');
 b.run('resolveRoll()');

 assert.equal(b.run('JSON.stringify(state.held)'),held);
 assert.equal(b.run('state.points'),150);
 assert.equal(b.run('state.selection.size'),0);
 assert.equal(
  b.run('JSON.stringify(state.dice.map(d=>d.value))'),
  '[6,6,5,6]'
 );
});

test('rod can only be used once per match',()=>{
 const b=valcaronBadgeMatch('rod');

 keyboardChoice(b,[1,2,3,5]);

 b.key('q');
 b.run('resolveRoll()');

 assert.equal(b.run('state.tokenUsed.player'),true);

 b.run('beginSide("player")');
 keyboardChoice(b,[1,2,3,5]);

 assert.equal(b.els.get('tokenBtn').disabled,true);
 assert.equal(b.run('convertAllDice()'),false);

 b.key('q');

 assert.equal(
  b.run('JSON.stringify(state.dice.map(d=>d.value))'),
  '[1,2,3,5]'
 );
});

test('rod cannot activate when no convertible dice remain',()=>{
 const b=valcaronBadgeMatch('rod');

 keyboardChoice(b,[4,5,6]);

 assert.equal(b.els.get('tokenBtn').disabled,true);
 assert.equal(b.run('convertAllDice()'),false);

 b.key('q');

 assert.equal(b.run('state.tokenUsed.player'),false);
 assert.equal(b.run('state.phase'),'choosing');
 assert.equal(
  b.run('JSON.stringify(state.dice.map(d=>d.value))'),
  '[4,5,6]'
 );
});

test('rod cannot rescue an already busted roll',()=>{
 const b=valcaronBadgeMatch('rod');

 smithBust(b,[2,3,6],500);

 assert.equal(b.run('state.phase'),'bust');
 assert.equal(b.run('state.points'),0);
 assert.equal(b.els.get('tokenBtn').disabled,true);
 assert.equal(b.run('convertAllDice()'),false);

 b.key('q');

 assert.equal(b.run('state.tokenUsed.player'),false);
 assert.equal(b.run('state.scores.player'),0);
});

test('rod may cause a bust and remains consumed',()=>{
 const b=valcaronBadgeMatch('rod');

 keyboardChoice(b,[1,4]);

 b.run('state.points=700;redraw()');

 assert.equal(b.els.get('tokenBtn').disabled,false);

 b.key('q');

 assert.equal(
  b.run('JSON.stringify(state.pendingDice.map(d=>d.value))'),
  '[6,4]'
 );

 b.run('resolveRoll()');

 assert.equal(b.run('state.phase'),'bust');
 assert.equal(b.run('state.points'),0);
 assert.equal(b.run('state.scores.player'),0);
 assert.equal(b.run('state.tokenUsed.player'),true);
});

test('rod conversion checkpoint survives reload without repeating its effect',()=>{
 let b=valcaronBadgeMatch('rod');

 keyboardChoice(b,[1,2,3,5]);

 b.key('q');

 assert.equal(b.run('state.phase'),'rolling');

 const pending=b.run('JSON.stringify(state.pendingDice)');

 b=browser(b.storage);

 assert.equal(b.run('state.phase'),'rolling');
 assert.equal(b.run('state.tokenUsed.player'),true);
 assert.equal(b.run('JSON.stringify(state.pendingDice)'),pending);

 b.run('resolveRoll()');

 assert.equal(
  b.run('JSON.stringify(state.dice.map(d=>d.value))'),
  '[6,6,6,5]'
 );

 b=browser(b.storage);

 assert.equal(b.run('state.tokenUsed.player'),true);
 assert.equal(b.run('convertAllDice()'),false);
 assert.equal(
  b.run('JSON.stringify(state.dice.map(d=>d.value))'),
  '[6,6,6,5]'
 );
});

test('NPC rod uses the same conversion and consumption rules',()=>{
 const b=valcaronNpcBadgeMatch('rod');

 valcaronNpcRoll(b,[1,2,3,5,6]);

 assert.equal(b.run('state.phase'),'ai-choice');
 assert.equal(b.run('convertAllDice()'),true);

 assert.equal(
  b.run('JSON.stringify(state.pendingDice.map(d=>d.value))'),
  '[6,6,6,5,6]'
 );

 b.run('resolveRoll()');

 assert.equal(b.run('state.phase'),'ai-choice');
 assert.equal(b.run('state.tokenUsed.ai'),true);
 assert.equal(b.run('state.tokenUsed.player'),false);
 assert.equal(b.run('convertAllDice()'),false);
 assert.equal(
  b.run('JSON.stringify(state.dice.map(d=>d.value))'),
  '[6,6,6,5,6]'
 );
});

// Valcaron unique badge: libra

function libraMatch(playerBadge,aiBadge){
 const b=browser();

 b.run(`
  profile.tokens=${JSON.stringify(playerBadge?[playerBadge]:[])};
  profile.token=${JSON.stringify(playerBadge)};
  world.accounts.oswin.tokens=${JSON.stringify(aiBadge?[aiBadge]:[])};
  world.accounts.oswin.token=${JSON.stringify(aiBadge)};
 `);

 encounter(b,'oswin','cash',5);

 return b;
}

test('NPC libra suppresses every opposing badge',()=>{
 const R=require('../dist/rules.js');

 for(const id of Object.keys(R.TOKENS)){
  const b=libraMatch(id,'libra');

  assert.equal(b.run('rawEquippedBadge("player")'),id);
  assert.equal(b.run('badgeSuppressed("player")'),true,id);
  assert.equal(b.run('equippedBadge("player")'),null,id);
  assert.equal(b.els.get('tokenBtn').disabled,true,id);
 }
});

test('player libra suppresses every opposing NPC badge',()=>{
 const R=require('../dist/rules.js');

 for(const id of Object.keys(R.TOKENS)){
  const b=libraMatch('libra',id);

  assert.equal(b.run('rawEquippedBadge("ai")'),id);
  assert.equal(b.run('badgeSuppressed("ai")'),true,id);
  assert.equal(b.run('equippedBadge("ai")'),null,id);
  assert.equal(b.run('aiContext().badge'),null,id);
 }
});

test('libra prevents initiative starting points on either side',()=>{
 for(const [player,ai] of [
  ['libra','initiative'],
  ['initiative','libra']
 ]){
  const b=libraMatch(player,ai);

  assert.equal(b.run('state.scores.player'),0);
  assert.equal(b.run('state.scores.ai'),0);
 }
});

test('libra disables passive trinity scoring on either side',()=>{
 const player=libraMatch('trinity','libra');

 smithBust(player,[2,3,4],500);

 assert.equal(player.run('state.phase'),'bust');
 assert.equal(player.run('state.points'),0);

 const ai=libraMatch('libra','trinity');

 ai.run('state.points=500');
 valcaronNpcRoll(ai,[2,3,4]);

 assert.equal(ai.run('state.phase'),'bust');
 assert.equal(ai.run('state.points'),0);
});

test('libra prevents smith from rescuing a bust',()=>{
 const b=libraMatch('smith','libra');

 smithBust(b,[2,3,4],700);

 assert.equal(b.run('state.phase'),'bust');
 assert.equal(b.run('state.points'),0);
 assert.equal(b.run('state.tokenUsed.player'),false);
 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('q');

 assert.equal(b.run('state.phase'),'bust');
 assert.equal(b.run('state.tokenUsed.player'),false);
});

test('libra prevents rod conversion on either side',()=>{
 const player=libraMatch('rod','libra');

 keyboardChoice(player,[1,2,3,5]);

 assert.equal(player.els.get('tokenBtn').disabled,true);

 player.key('q');

 assert.equal(player.run('convertAllDice()'),false);
 assert.equal(player.run('state.tokenUsed.player'),false);
 assert.equal(
  player.run('JSON.stringify(state.dice.map(d=>d.value))'),
  '[1,2,3,5]'
 );

 const ai=libraMatch('libra','rod');

 valcaronNpcRoll(ai,[1,2,3,5]);

 assert.equal(ai.run('convertAllDice()'),false);
 assert.equal(ai.run('state.tokenUsed.ai'),false);
 assert.equal(
  ai.run('JSON.stringify(state.dice.map(d=>d.value))'),
  '[1,2,3,5]'
 );
});

test('libra prevents amplify activation and bonus points',()=>{
 const player=libraMatch('amplify','libra');

 player.key('q');

 assert.equal(player.run('state.armed.player'),null);
 assert.equal(player.run('state.tokenUsed.player'),false);

 player.run('state.points=1000;bank()');

 assert.equal(player.run('state.scores.player'),1000);

 const ai=libraMatch('libra','amplify');

 ai.run('state.scores.ai=1500;beginSide("ai")');

 assert.equal(ai.run('state.armed.ai'),null);
 assert.equal(ai.run('state.tokenUsed.ai'),false);

 ai.run('state.points=1000;bank()');

 assert.equal(ai.run('state.scores.ai'),2500);
});

test('two libra badges suppress each other',()=>{
 const b=libraMatch('libra','libra');

 for(const side of ['player','ai']){
  assert.equal(
   b.run(`rawEquippedBadge("${side}")`),
   'libra'
  );
  assert.equal(
   b.run(`badgeSuppressed("${side}")`),
   true
  );
  assert.equal(
   b.run(`equippedBadge("${side}")`),
   null
  );
 }

 assert.equal(
  b.els.get('playerTableBadge').getAttribute('data-state'),
  'suppressed'
 );
 assert.equal(
  b.els.get('rivalTableBadge').getAttribute('data-state'),
  'suppressed'
 );
});

test('libra suppression preserves ownership and actual equipment',()=>{
 const b=libraMatch('rod','libra');

 assert.equal(b.run('profile.tokens.includes("rod")'),true);
 assert.equal(b.run('profile.token'),'rod');
 assert.equal(b.run('world.accounts.oswin.tokens.includes("libra")'),true);
 assert.equal(b.run('world.accounts.oswin.token'),'libra');

 assert.equal(b.run('state.terms.badges.player'),'rod');
 assert.equal(b.run('state.terms.badges.ai'),'libra');

 b.run('finishSettlement("player")');

 assert.equal(b.run('profile.tokens.includes("rod")'),true);
 assert.equal(b.run('profile.token'),'rod');
 assert.equal(b.run('world.accounts.oswin.tokens.includes("libra")'),true);
 assert.equal(b.run('world.accounts.oswin.token'),'libra');
});

test('libra does not change special dice or their weights',()=>{
 const b=browser();

 b.run(`
  profile.tokens=["libra"];
  profile.token="libra";
  profile.owned.marble=1;
  profile.deck[0]="marble";

  world.accounts.oswin.tokens=["rod"];
  world.accounts.oswin.token="rod";
  world.accounts.oswin.owned.lapis=1;
  world.accounts.oswin.deck[0]="lapis";
 `);

 encounter(b,'oswin','cash',5);

 assert.equal(b.run('getDeck("player")[0]'),'marble');
 assert.equal(b.run('getDeck("ai")[0]'),'lapis');

 assert.equal(
  b.run('JSON.stringify(FarkleRules.TYPES.marble.weights)'),
  '[2,2,2,1,1,1]'
 );
 assert.equal(
  b.run('JSON.stringify(FarkleRules.TYPES.lapis.weights)'),
  '[1,1,1,1,1,3]'
 );

 assert.equal(b.run('equippedBadge("ai")'),null);
});

test('libra suppression survives reload without changing scores or equipment',()=>{
 let b=libraMatch('initiative','libra');

 assert.equal(b.run('state.scores.player'),0);

 b.run('state.scores.player=750;redraw()');

 b=browser(b.storage);

 assert.equal(b.run('state.scores.player'),750);
 assert.equal(b.run('state.scores.ai'),0);
 assert.equal(b.run('rawEquippedBadge("player")'),'initiative');
 assert.equal(b.run('rawEquippedBadge("ai")'),'libra');
 assert.equal(b.run('badgeSuppressed("player")'),true);
 assert.equal(b.run('equippedBadge("player")'),null);
 assert.equal(b.els.get('tokenBtn').disabled,true);
});

test('libra displays suppressed badges without hiding their equipment',()=>{
 const b=libraMatch('rod','libra');

 const mine=b.els.get('playerTableBadge');
 const rival=b.els.get('rivalTableBadge');
 const control=b.els.get('tokenBtn');

 assert.equal(mine.hidden,false);
 assert.equal(mine.getAttribute('data-badge'),'rod');
 assert.equal(mine.getAttribute('data-state'),'suppressed');
 assert.match(mine.title,/우람한 봉/);
 assert.match(mine.title,/무효화/);

 assert.equal(rival.hidden,false);
 assert.equal(rival.getAttribute('data-badge'),'libra');
 assert.equal(rival.getAttribute('data-state'),'ready');

 assert.equal(control.disabled,true);
 assert.equal(control.textContent,'효과 무효화');
});

// Valcaron unique badge challenge integration

const VALCARON_UNIQUE_CASES=[
 {
  id:'gaston',
  badge:'rod',
  name:'우람한 봉',
  line:'주사위를 굴릴 때만 사용하게나. 허허!'
 },
 {
  id:'eloise',
  badge:'libra',
  name:'천칭자리의 징표',
  line:'어느 쪽으로 기울게 할지는 이제 그대의 몫이지요.'
 }
];

function valcaronUniqueBrowser(){
 const b=browser();

 b.run(`
  profile.coins=1000;

  for(const dest of ['saltvik','haarsternort','valcaron']){
   world.place='village';
   World.travel(world,profile,()=>.5,1,dest);

   while(world.journey){
    World.advanceJourney(world,profile,()=>.5);
   }
  }

  profile.coins=200;
  renderWorld();
  save();
 `);

 assert.equal(b.run('world.region'),'valcaron');

 return b;
}

function meetValcaronUnique(b,id){
 const q=JSON.stringify(id);

 b.run(`
  world.slot=1;
  world.place='tavern';
  world.encounter={
   npcId:${q},
   day:world.day,
   slot:0,
   place:'tavern',
   started:false,
   offer:null
  };
  world.met[${q}]=1;
  renderWorld();
  save();
 `);

 assert.equal(b.run('world.encounter.npcId'),id);
}

function startValcaronUnique(b,id){
 meetValcaronUnique(b,id);

 assert.equal(
  b.run('selectEncounterOffer("special-badge",80)'),
  true
 );

 assert.equal(b.run('openEncounter()'),true);
 assert.equal(b.run('state.opponentId'),id);
}

test('Valcaron unique challenges display the correct stake, prize and target in the encounter UI',()=>{
 for(const {id,badge,name} of VALCARON_UNIQUE_CASES){
  const b=valcaronUniqueBrowser();

  meetValcaronUnique(b,id);

  const offers=b.els.get('encounterOffers');
  const special=offers.children.find(
   x=>x.children[1]?.textContent==='10,000점'
  );

  assert.ok(special,id);

  assert.equal(
   b.run('selectEncounterOffer("special-badge",60)'),
   false
  );

  special.click();

  assert.equal(b.run('world.encounter.offer.mode'),'special-badge');
  assert.equal(b.run('world.encounter.offer.stake'),80);
  assert.equal(b.els.get('offerReview').hidden,false);
  assert.equal(b.els.get('offerTarget').textContent,'10,000점');

  const assets=b.els.get('offerAssets').textContent;

  assert.ok(assets.includes('80크렌'));
  assert.ok(assets.includes(name));

  b.els.get('challengeBtn').click();

  assert.equal(b.run('state.phase'),'ready');
  assert.equal(b.run('state.terms.target'),10000);
  assert.equal(b.run('state.terms.specialBadge'),badge);
  assert.equal(b.els.get('wagerPlayer').textContent,'80 크렌');
  assert.equal(b.els.get('wagerRival').textContent,name);

  assert.equal(
   b.els.get('rivalTableBadge').getAttribute('data-badge'),
   badge
  );
 }
});

test('Valcaron unique challenge victory transfers the prize and displays its personal reward dialogue',()=>{
 for(const {id,badge,name,line} of VALCARON_UNIQUE_CASES){
  const b=valcaronUniqueBrowser();
  const q=JSON.stringify(id);
  const t=JSON.stringify(badge);

  startValcaronUnique(b,id);

  const before=b.run(`world.accounts[${q}].coins`);

  b.run(`
   state.scores={player:10100,ai:9900};
   state.turns={player:8,ai:7};
   state.side='ai';
   state.phase='banked';
   switchTurn();
  `);

  assert.equal(b.run('state.phase'),'done');
  assert.equal(b.run('profile.coins'),200);
  assert.equal(b.run(`world.accounts[${q}].coins`),before);

  assert.equal(
   b.run(`profile.tokens.filter(x=>x===${t}).length`),
   1
  );

  assert.equal(
   b.run(`world.accounts[${q}].tokens.includes(${t})`),
   false
  );

  assert.notEqual(
   b.run(`world.accounts[${q}].token`),
   badge
  );

  assert.equal(b.run('state.receipt.amount'),0);
  assert.equal(b.run('state.receipt.reward'),name+' 획득');
  assert.equal(b.run('state.reaction.line'),line);

  assert.equal(
   b.els.get('reactionLine').textContent,
   '“'+line+'”'
  );

  assert.equal(b.els.get('resultPanel').hidden,false);
  assert.equal(b.run('profile.wins'),1);

  b.run('finishSettlement("player")');

  assert.equal(b.run('profile.wins'),1);
  assert.equal(
   b.run(`profile.tokens.filter(x=>x===${t}).length`),
   1
  );
 }
});

test('Valcaron unique challenge defeat charges eighty Kren and preserves the NPC prize',()=>{
 for(const {id,badge} of VALCARON_UNIQUE_CASES){
  const b=valcaronUniqueBrowser();
  const q=JSON.stringify(id);
  const t=JSON.stringify(badge);

  b.run('profile.coins=100');
  startValcaronUnique(b,id);

  const before=b.run(`world.accounts[${q}].coins`);

  b.run('finishSettlement("ai")');

  assert.equal(b.run('state.phase'),'done');
  assert.equal(b.run('profile.coins'),20);
  assert.equal(b.run('profile.losses'),1);
  assert.equal(b.run('state.receipt.amount'),-80);
  assert.equal(b.run(`world.accounts[${q}].coins`),before+80);
  assert.equal(b.run(`world.accounts[${q}].token`),badge);

  assert.equal(
   b.run(`world.accounts[${q}].tokens.includes(${t})`),
   true
  );

  assert.equal(
   b.run(`profile.tokens.includes(${t})`),
   false
  );

  assert.equal(
   b.run(`World.tavernNpcs(world).includes(${q})`),
   false
  );

  b.els.get('rollBtn').click();

  b.run('World.rest(world,()=>.5);renderWorld()');

  meetValcaronUnique(b,id);

  assert.equal(
   b.run('selectEncounterOffer("special-badge",80)'),
   false
  );

  b.run('profile.coins=80;renderWorld()');

  assert.equal(
   b.run('selectEncounterOffer("special-badge",80)'),
   true
  );

  assert.equal(b.run('openEncounter()'),true);
  assert.equal(b.run('state.terms.target'),10000);
  assert.equal(b.run('state.terms.specialBadge'),badge);
 }
});

test('Valcaron active unique challenges survive refresh with locked prize and stake',()=>{
 for(const {id,badge} of VALCARON_UNIQUE_CASES){
  let b=valcaronUniqueBrowser();

  startValcaronUnique(b,id);

  const terms=b.run('JSON.stringify(state.terms)');

  b=browser(b.storage);

  assert.equal(b.run('state.phase'),'ready');
  assert.equal(b.run('state.opponentId'),id);
  assert.equal(b.run('JSON.stringify(state.terms)'),terms);
  assert.equal(b.run('state.terms.specialBadge'),badge);
  assert.equal(b.run('state.terms.stake'),80);
  assert.equal(b.run('state.terms.target'),10000);
  assert.equal(b.run('profile.coins'),200);

  assert.equal(
   b.els.get('rivalTableBadge').getAttribute('data-badge'),
   badge
  );
 }
});

test('Valcaron acquired unique badges survive refresh and remove their challenge offers',()=>{
 for(const {id,badge} of VALCARON_UNIQUE_CASES){
  let b=valcaronUniqueBrowser();
  const q=JSON.stringify(id);
  const t=JSON.stringify(badge);

  startValcaronUnique(b,id);

  b.run('finishSettlement("player")');

  b=browser(b.storage);

  assert.equal(b.run('profile.coins'),200);
  assert.equal(b.run('profile.wins'),1);

  assert.equal(
   b.run(`profile.tokens.filter(x=>x===${t}).length`),
   1
  );

  assert.equal(
   b.run(`world.accounts[${q}].tokens.includes(${t})`),
   false
  );

  assert.notEqual(
   b.run(`world.accounts[${q}].token`),
   badge
  );

  b.run('World.rest(world,()=>.5);renderWorld()');

  meetValcaronUnique(b,id);

  assert.equal(
   b.run(`availableOffers(${q}).some(o=>o.mode==='special-badge')`),
   false
  );

  assert.equal(
   b.run('selectEncounterOffer("special-badge",80)'),
   false
  );

  assert.equal(
   b.els.get('encounterOffers').children.some(
    x=>x.children[1]?.textContent==='10,000점'
   ),
   false
  );
 }
});

test('Valcaron legacy browser saves introduce missing unique badges without resetting assets',()=>{
 let b=valcaronUniqueBrowser();

 const old=JSON.parse(
  b.storage.get('ember-farkle-v3')
 );

 old.profile.coins=137;
 old.profile.wins=12;

 for(const {id,badge} of VALCARON_UNIQUE_CASES){
  old.world.accounts[id].tokens=[];
  old.world.accounts[id].token=null;
  old.world.accounts[id].coins=173;

  delete old.world.uniqueBadgeIntroduced[badge];
 }

 b.storage.set('ember-farkle-v3',JSON.stringify(old));

 b=browser(b.storage);

 assert.equal(b.run('profile.coins'),137);
 assert.equal(b.run('profile.wins'),12);
 assert.equal(b.run('world.day'),old.world.day);
 assert.equal(b.run('world.region'),'valcaron');

 for(const {id,badge} of VALCARON_UNIQUE_CASES){
  const q=JSON.stringify(id);
  const t=JSON.stringify(badge);

  assert.equal(b.run(`world.accounts[${q}].coins`),173);

  assert.equal(
   b.run(`world.accounts[${q}].tokens.filter(x=>x===${t}).length`),
   1
  );

  assert.equal(b.run(`world.accounts[${q}].token`),badge);

  assert.equal(
   b.run(`world.uniqueBadgeIntroduced[${t}]`),
   true
  );
 }

 b=browser(b.storage);

 for(const {id,badge} of VALCARON_UNIQUE_CASES){
  const q=JSON.stringify(id);
  const t=JSON.stringify(badge);

  assert.equal(
   b.run(`world.accounts[${q}].tokens.filter(x=>x===${t}).length`),
   1
  );
 }
});

function makeLegacyValcaronSave(b){
 const old=JSON.parse(
  b.storage.get('ember-farkle-v3')
 );

 delete old.world.valcaronLoadoutVersion;

 for(const id of [
  'gaston','paul','marcel','colette',
  'remi','bastien','eloise'
 ]){
  const a=old.world.accounts[id];

  a.owned={bone:6};
  a.deck=Array(6).fill('bone');

  if(id==='marcel'||id==='remi'){
   a.tokens=[];
   a.token=null;
  }
 }

 return old;
}

function startValcaronGearMatch(b,id,mode,stake=0){
 meetValcaronUnique(b,id);

 assert.equal(
  b.run(`selectEncounterOffer(${JSON.stringify(mode)},${stake})`),
  true
 );

 assert.equal(b.run('openEncounter()'),true);
 assert.equal(b.run('state.opponentId'),id);
}

test('legacy Valcaron browser saves migrate equipment while preserving player and NPC assets',()=>{
 let b=valcaronUniqueBrowser();
 const old=makeLegacyValcaronSave(b);

 old.profile.coins=137;
 old.profile.wins=12;
 old.profile.losses=7;

 old.world.accounts.gaston.coins=173;
 old.world.accounts.paul.coins=27;

 old.world.accounts.paul.owned.ember=1;
 old.world.accounts.paul.deck[0]='ember';

 b.storage.set(
  'ember-farkle-v3',
  JSON.stringify(old)
 );

 b=browser(b.storage);

 assert.equal(b.run('profile.coins'),137);
 assert.equal(b.run('profile.wins'),12);
 assert.equal(b.run('profile.losses'),7);

 assert.equal(b.run('world.day'),old.world.day);
 assert.equal(b.run('world.region'),'valcaron');
 assert.equal(b.run('world.valcaronLoadoutVersion'),1);

 assert.equal(b.run('world.accounts.gaston.coins'),173);
 assert.equal(b.run('world.accounts.paul.coins'),27);

 assert.equal(
  b.run('world.accounts.gaston.owned.marble'),
  6
 );

 assert.equal(
  b.run('world.accounts.gaston.deck.every(t=>t==="marble")'),
  true
 );

 assert.equal(
  b.run('world.accounts.paul.owned.ember'),
  1
 );

 assert.equal(
  b.run('world.accounts.paul.deck.includes("ember")'),
  true
 );

 assert.equal(
  b.run('world.accounts.paul.deck.includes("painter")'),
  true
 );

 assert.equal(
  b.run('world.accounts.marcel.token'),
  'temperance'
 );

 assert.equal(
  b.run('world.accounts.remi.token'),
  'courage'
 );

const accounts=JSON.parse(
 b.run('JSON.stringify(world.accounts)')
);

b.run('save()');
b=browser(b.storage);

assert.deepEqual(
 JSON.parse(b.run('JSON.stringify(world.accounts)')),
 accounts
);
});

test('unfinished legacy Valcaron matches defer equipment migration until settlement',()=>{
 let b=valcaronUniqueBrowser();

 const old=makeLegacyValcaronSave(b);

 // Prepare an old-style opponent before creating match terms.
 b.run(`
  world.accounts.gaston.owned={bone:6};
  world.accounts.gaston.deck=Array(6).fill('bone');
  delete world.valcaronLoadoutVersion;
 `);

 startValcaronGearMatch(b,'gaston','cash',20);

 const active=JSON.parse(
  b.storage.get('ember-farkle-v3')
 );

 active.world.accounts=old.world.accounts;
 delete active.world.valcaronLoadoutVersion;

 const terms=JSON.stringify(active.match.terms);
 const rivalCoins=active.world.accounts.gaston.coins;
 const playerCoins=active.profile.coins;

 b.storage.set(
  'ember-farkle-v3',
  JSON.stringify(active)
 );

 b=browser(b.storage);

 assert.equal(b.run('state.phase'),'ready');

 assert.equal(
  b.run('JSON.stringify(state.terms)'),
  terms
 );

 assert.equal(
  b.run('world.valcaronLoadoutVersion'),
  undefined
 );

 assert.equal(
  b.run('world.accounts.gaston.owned.marble'),
  undefined
 );

 b.run(`
  state.scores={player:3100,ai:3000};
  state.turns={player:5,ai:4};
  state.side='ai';
  state.phase='banked';
  switchTurn();
 `);

 assert.equal(b.run('state.phase'),'done');
 assert.equal(b.run('profile.coins'),playerCoins+20);

 assert.equal(
  b.run('world.accounts.gaston.coins'),
  rivalCoins-20
 );

 assert.equal(b.run('world.valcaronLoadoutVersion'),1);

 assert.equal(
  b.run('world.accounts.gaston.owned.marble'),
  6
 );

 b=browser(b.storage);

 assert.equal(b.run('state.phase'),'lobby');
 assert.equal(b.run('profile.coins'),playerCoins+20);

 assert.equal(
  b.run('world.accounts.gaston.owned.marble'),
  6
 );
});

test('winning a marble die from Gaston transfers ownership and survives reload',()=>{
 let b=valcaronUniqueBrowser();

 b.run(`
  profile.owned.ember=1;
  profile.deck[0]='ember';
 `);

 startValcaronGearMatch(b,'gaston','dice');

 b.run(`
  state.scores={player:4100,ai:4000};
  state.turns={player:5,ai:4};
  state.side='ai';
  state.phase='banked';
  switchTurn();
 `);

 assert.equal(b.run('state.phase'),'prize');

 b=browser(b.storage);
 assert.equal(b.run('state.phase'),'prize');

 b.run('finishSettlement("player","marble")');

 assert.equal(b.run('state.phase'),'done');
 assert.equal(b.run('profile.owned.marble'),1);

 assert.equal(
  b.run('world.accounts.gaston.owned.marble'),
  5
 );

 assert.equal(
  b.run('world.accounts.gaston.deck.filter(t=>t==="marble").length'),
  5
 );

 assert.equal(
  b.run('world.accounts.gaston.deck.length'),
  6
 );

 b=browser(b.storage);

 b.run(`
  World.rest(world,()=>.5);
  renderWorld();
  save();
 `);

 assert.equal(b.run('profile.owned.marble'),1);

 assert.equal(
  b.run('world.accounts.gaston.owned.marble'),
  5
 );

 assert.equal(
  b.run('world.accounts.gaston.deck.filter(t=>t==="marble").length'),
  5
 );
});

test('losing a special die to Paul preserves his original equipped deck',()=>{
 let b=valcaronUniqueBrowser();

 b.run(`
  profile.owned.ember=1;
  profile.deck[0]='ember';
 `);

 const before=b.run(
  'JSON.stringify(world.accounts.paul.deck)'
 );

 startValcaronGearMatch(b,'paul','dice');

 b.run(`
  state.scores={player:3900,ai:4100};
  state.turns={player:5,ai:4};
  state.side='ai';
  state.phase='banked';
  switchTurn();
 `);

 assert.equal(b.run('state.phase'),'done');

 assert.equal(
  b.run('profile.owned.ember||0'),
  0
 );

 assert.equal(
  b.run('world.accounts.paul.owned.ember'),
  1
 );

 b=browser(b.storage);

 b.run(`
  World.rest(world,()=>.5);
  renderWorld();
  save();
 `);

 assert.equal(
  b.run('JSON.stringify(world.accounts.paul.deck)'),
  before
 );

 assert.equal(
  b.run('world.accounts.paul.owned.ember'),
  1
 );
});

test('winning Marcel ordinary badge does not recreate it after settlement or reload',()=>{
 let b=valcaronUniqueBrowser();

 b.run(`
  profile.tokens=['luck'];
  profile.token='luck';
 `);

 startValcaronGearMatch(b,'marcel','badge');

 b.run(`
  state.scores={player:5100,ai:5000};
  state.turns={player:6,ai:5};
  state.side='ai';
  state.phase='banked';
  switchTurn();
 `);

 assert.equal(b.run('state.phase'),'done');

 assert.equal(
  b.run('profile.tokens.filter(t=>t==="temperance").length'),
  1
 );

 assert.equal(
  b.run('world.accounts.marcel.tokens.includes("temperance")'),
  false
 );

 assert.equal(
  b.run('world.accounts.marcel.token'),
  null
 );

 b=browser(b.storage);

 b.run(`
  World.rest(world,()=>.5);
  renderWorld();
  save();
 `);

 b=browser(b.storage);

 assert.equal(
  b.run('profile.tokens.filter(t=>t==="temperance").length'),
  1
 );

 assert.equal(
  b.run('world.accounts.marcel.tokens.includes("temperance")'),
  false
 );

 assert.equal(
  b.run('world.accounts.marcel.token'),
  null
 );
});

test('Valcaron loadout version and lost equipment survive departure, return and reload',()=>{
 let b=valcaronUniqueBrowser();

 b.run(`
  profile.coins=1000;

  world.accounts.gaston.owned.marble=5;
  world.accounts.gaston.deck[0]='bone';

  profile.owned.marble=1;

  world.accounts.remi.tokens=[];
  world.accounts.remi.token=null;

  profile.tokens.push('courage');

  for(const dest of ['haarsternort','valcaron']){
   world.place='village';
   World.travel(world,profile,()=>.9999,1,dest);

   while(world.journey){
    World.advanceJourney(world,profile,()=>.9999);
   }
  }

  renderWorld();
  save();
 `);

 b=browser(b.storage);

 assert.equal(b.run('world.region'),'valcaron');
 assert.equal(b.run('world.valcaronLoadoutVersion'),1);

 assert.equal(b.run('profile.owned.marble'),1);

 assert.equal(
  b.run('world.accounts.gaston.owned.marble'),
  5
 );

 assert.equal(
  b.run('world.accounts.gaston.deck.filter(t=>t==="marble").length'),
  5
 );

 assert.equal(
  b.run('profile.tokens.filter(t=>t==="courage").length'),
  1
 );

 assert.equal(
  b.run('world.accounts.remi.tokens.includes("courage")'),
  false
 );

 assert.equal(
  b.run('world.accounts.remi.token'),
  null
 );
});

 // Gaston unique badge dialogue integration

 const GASTON_ROD_LINE='크기만큼이나 쓸모도 있다네!';

 function gastonRodDialogueMatch(playerBadge=null){
  const b=valcaronUniqueBrowser();

  if(playerBadge){
   b.run(`
    profile.tokens=[${JSON.stringify(playerBadge)}];
    profile.token=${JSON.stringify(playerBadge)};
   `);
  }

  startValcaronGearMatch(b,'gaston','cash',20);

  assert.equal(b.run('state.terms.badges.ai'),'rod');

  return b;
 }

 test('Gaston speaks his personal line when successfully using rod',()=>{
  const b=gastonRodDialogueMatch();

  valcaronNpcRoll(b,[1,2,3,5,6]);

  assert.equal(b.run('convertAllDice()'),true);
  assert.equal(b.run('state.tokenUsed.ai'),true);
  assert.equal(b.run('state.reaction.event'),'rodUse');
  assert.equal(b.run('state.reaction.line'),GASTON_ROD_LINE);

  assert.equal(
   b.els.get('reactionLine').textContent,
   '“'+GASTON_ROD_LINE+'”'
  );
 });

 test('Gaston rod dialogue survives a high-scoring conversion',()=>{
  const b=gastonRodDialogueMatch();

  valcaronNpcRoll(b,[1,2,3,6,6,6]);

  assert.equal(b.run('convertAllDice()'),true);

  b.run('resolveRoll()');

  assert.equal(b.run('state.phase'),'ai-choice');

  assert.equal(
   b.run('JSON.stringify(state.dice.map(d=>d.value))'),
   '[6,6,6,6,6,6]'
  );

  assert.equal(b.run('state.reaction.event'),'rodUse');
  assert.equal(b.run('state.reaction.line'),GASTON_ROD_LINE);
 });

 test('player rod activation does not trigger Gaston personal dialogue',()=>{
  const b=valcaronUniqueBrowser();

  b.run(`
   world.accounts.gaston.tokens=[];
   world.accounts.gaston.token=null;
   profile.tokens=['rod'];
   profile.token='rod';
  `);

  startValcaronGearMatch(b,'gaston','cash',20);

  keyboardChoice(b,[1,2,3,5]);

  assert.equal(b.run('convertAllDice()'),true);
  assert.equal(b.run('state.tokenUsed.player'),true);

  assert.notEqual(
   b.run('state.reaction?.event'),
   'rodUse'
  );

  b.run('resolveRoll()');

  assert.notEqual(
   b.run('state.reaction?.event'),
   'rodUse'
  );
 });

 test('failed or repeated Gaston rod activation does not produce dialogue',()=>{
  for(const used of [false,true]){
   const b=gastonRodDialogueMatch();

   valcaronNpcRoll(
    b,
    used?[1,2,3,5]:[4,5,6]
   );

   b.run(`
    state.tokenUsed.ai=${used};
    state.reaction=null;
   `);

   const before=b.run('JSON.stringify(state.speech)');

   assert.equal(b.run('convertAllDice()'),false);
   assert.equal(b.run('state.tokenUsed.ai'),used);
   assert.equal(b.run('state.reaction'),null);

   assert.equal(
    b.run('JSON.stringify(state.speech)'),
    before
   );
  }
 });

 test('libra suppresses both Gaston rod activation and its personal dialogue',()=>{
  const b=gastonRodDialogueMatch('libra');

  valcaronNpcRoll(b,[1,2,3,5,6]);

  assert.equal(b.run('badgeSuppressed("ai")'),true);
  assert.equal(b.run('equippedBadge("ai")'),null);

  const before=b.run('JSON.stringify(state.speech)');

  assert.equal(b.run('convertAllDice()'),false);
  assert.equal(b.run('state.tokenUsed.ai'),false);

  assert.notEqual(
   b.run('state.reaction?.event'),
   'rodUse'
  );

  assert.equal(
   b.run('JSON.stringify(state.speech)'),
   before
  );

  assert.equal(
   b.run('JSON.stringify(state.dice.map(d=>d.value))'),
   '[1,2,3,5,6]'
  );
 });

// Gaston chatter ownership and save compatibility

const GASTON_OWNERSHIP_CHATTER='내 작품은 잘 닦아주고 있나?';

function gastonChatterBrowser(owned,equipped=null){
 const b=valcaronUniqueBrowser();

 if(owned){
  b.run(`
   world.accounts.gaston.tokens=[];
   world.accounts.gaston.token=null;
  `);
 }

 const tokens=owned?['rod','luck']:['luck'];

 b.run(`
  profile.tokens=${JSON.stringify(tokens)};
  profile.token=${JSON.stringify(equipped)};
 `);

 startValcaronGearMatch(b,'gaston','cash',20);

 return b;
}

function collectGastonChatter(b){
 return JSON.parse(b.run(`
  (()=>{
   const lines=[];

   for(let turn=0;turn<300;turn++){
    state.side='ai';
    state.phase='ai-ready';
    state.turns.ai=turn;
    state.reaction=null;

    if(maybeSmallTalk()){
     lines.push(state.reaction.line);
    }
   }

   return JSON.stringify(lines);
  })()
 `));
}

test('Gaston never mentions the transferred rod before player ownership',()=>{
 const b=gastonChatterBrowser(false,'luck');
 const lines=collectGastonChatter(b);

 assert.ok(lines.length>20);
 assert.ok(!lines.includes(GASTON_OWNERSHIP_CHATTER));
});

test('Gaston ownership chatter works with equipped or unequipped rod',()=>{
 for(const equipped of [null,'luck','rod']){
  const b=gastonChatterBrowser(true,equipped);
  const lines=collectGastonChatter(b);

  assert.ok(
   lines.includes(GASTON_OWNERSHIP_CHATTER),
   'Equipped badge: '+equipped
  );

  assert.equal(b.run('profile.token'),equipped);
 }
});

test('legacy Gaston match resets obsolete chatter indexes without resetting gameplay',()=>{
 let b=gastonChatterBrowser(false);

 b.run(`
  state.scores={player:850,ai:650};
  state.turns={player:4,ai:4};
  state.round=5;
  state.chatterUsed=[0,2,4];
  state.lastChatterTurn=3;
  state.tokenUsed.ai=true;
  save();
 `);

 const legacy=JSON.parse(
  b.storage.get('ember-farkle-v3')
 );

 delete legacy.match.chatterVersion;

 const before=legacy.match;

 b.storage.set(
  'ember-farkle-v3',
  JSON.stringify(legacy)
 );

 b=browser(b.storage);

 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('JSON.stringify(state.chatterUsed)'),'[]');
 assert.equal(b.run('state.lastChatterTurn'),3);
 assert.equal(b.run('state.opponentId'),'gaston');
 assert.equal(b.run('state.phase'),before.phase);
 assert.equal(b.run('state.round'),5);
 assert.equal(b.run('state.tokenUsed.ai'),true);

 for(const field of ['scores','turns','terms']){
  assert.deepEqual(
   JSON.parse(b.run('JSON.stringify(state.'+field+')')),
   before[field]
  );
 }
});

test('current Gaston chatter history survives repeated reloads',()=>{
 let b=gastonChatterBrowser(true,'luck');

 assert.equal(b.run('state.chatterVersion'),1);

 b.run(`
  state.turns={player:6,ai:6};
  state.round=7;
  state.chatterUsed=[2,16,5,20];
  state.lastChatterTurn=5;
  save();
 `);

 for(let i=0;i<3;i++){
  b=browser(b.storage);

  assert.equal(b.run('state.chatterVersion'),1);
  assert.equal(
   b.run('JSON.stringify(state.chatterUsed)'),
   '[2,16,5,20]'
  );
  assert.equal(b.run('state.lastChatterTurn'),5);
  assert.equal(b.run('profile.tokens.includes("rod")'),true);
  assert.equal(b.run('profile.token'),'luck');

  b.run('save()');
 }
});

test('legacy non-Gaston matches retain their original chatter history',()=>{
 let b=browser();

 encounter(b,'oswin','cash',5);

 b.run(`
  state.turns={player:4,ai:4};
  state.round=5;
  state.chatterUsed=[2,0,1];
  state.lastChatterTurn=3;
  save();
 `);

 const legacy=JSON.parse(
  b.storage.get('ember-farkle-v3')
 );

 delete legacy.match.chatterVersion;

 b.storage.set(
  'ember-farkle-v3',
  JSON.stringify(legacy)
 );

 b=browser(b.storage);

 assert.equal(b.run('state.chatterVersion'),0);
 assert.equal(b.run('state.opponentId'),'oswin');
 assert.equal(
  b.run('JSON.stringify(state.chatterUsed)'),
  '[2,0,1]'
 );
 assert.equal(b.run('state.lastChatterTurn'),3);
});

test('legacy Paul match resets obsolete chatter indexes without losing match progress',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'paul','cash',10);

 b.run(`
  state.scores={player:750,ai:450};
  state.turns={player:5,ai:5};
  state.chatterUsed=[0,2,4];
  state.lastChatterTurn=4;
  save();
 `);

 const legacy=JSON.parse(
  b.storage.get('ember-farkle-v3')
 );

 delete legacy.match.chatterVersion;

 b.storage.set(
  'ember-farkle-v3',
  JSON.stringify(legacy)
 );

 b=browser(b.storage);

 assert.equal(b.run('state.opponentId'),'paul');
 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('JSON.stringify(state.chatterUsed)'),'[]');
 assert.equal(b.run('state.lastChatterTurn'),4);
 assert.equal(b.run('state.phase'),legacy.match.phase);

 for(const field of ['scores','turns','terms']){
  assert.deepEqual(
   JSON.parse(b.run('JSON.stringify(state.'+field+')')),
   legacy.match[field]
  );
 }
});

test('current Paul match preserves chatter history across reloads',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'paul','cash',15);

 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('state.chatterUsed.length'),0);

 b.run(`
  state.turns={player:18,ai:18};
  state.chatterUsed=[0,13,18];
  state.lastChatterTurn=16;
  save();
 `);

 for(let i=0;i<3;i++){
  b=browser(b.storage);

  assert.equal(b.run('state.opponentId'),'paul');
  assert.equal(b.run('state.chatterVersion'),1);

  assert.equal(
   b.run('JSON.stringify(state.chatterUsed)'),
   '[0,13,18]'
  );

  assert.equal(b.run('state.lastChatterTurn'),16);

  b.run('save()');
 }
});

test('legacy Marcel match resets obsolete chatter indexes without losing match progress',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'marcel','cash',20);

 b.run(`
  state.scores={player:950,ai:650};
  state.turns={player:5,ai:5};
  state.chatterUsed=[0,2,4];
  state.lastChatterTurn=4;
  save();
 `);

 const legacy=JSON.parse(
  b.storage.get('ember-farkle-v3')
 );

 delete legacy.match.chatterVersion;

 b.storage.set(
  'ember-farkle-v3',
  JSON.stringify(legacy)
 );

 b=browser(b.storage);

 assert.equal(b.run('state.opponentId'),'marcel');
 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('JSON.stringify(state.chatterUsed)'),'[]');
 assert.equal(b.run('state.lastChatterTurn'),4);
 assert.equal(b.run('state.phase'),legacy.match.phase);

 for(const field of ['scores','turns','terms']){
  assert.deepEqual(
   JSON.parse(b.run('JSON.stringify(state.'+field+')')),
   legacy.match[field]
  );
 }
});

test('current Marcel match preserves chatter history across reloads',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'marcel','cash',30);

 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('state.chatterUsed.length'),0);

 b.run(`
  state.turns={player:18,ai:18};
  state.chatterUsed=[0,17,24,26];
  state.lastChatterTurn=16;
  save();
 `);

 for(let i=0;i<3;i++){
  b=browser(b.storage);

  assert.equal(b.run('state.opponentId'),'marcel');
  assert.equal(b.run('state.chatterVersion'),1);

  assert.equal(
   b.run('JSON.stringify(state.chatterUsed)'),
   '[0,17,24,26]'
  );

  assert.equal(b.run('state.lastChatterTurn'),16);

  b.run('save()');
 }
});

test('legacy Colette match resets obsolete chatter indexes without losing match progress',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'colette','cash',10);

 b.run(`
  state.scores={player:750,ai:550};
  state.turns={player:5,ai:5};
  state.chatterUsed=[0,2,4];
  state.lastChatterTurn=4;
  save();
 `);

 const legacy=JSON.parse(
  b.storage.get('ember-farkle-v3')
 );

 delete legacy.match.chatterVersion;

 b.storage.set(
  'ember-farkle-v3',
  JSON.stringify(legacy)
 );

 b=browser(b.storage);

 assert.equal(b.run('state.opponentId'),'colette');
 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('JSON.stringify(state.chatterUsed)'),'[]');
 assert.equal(b.run('state.lastChatterTurn'),4);
 assert.equal(b.run('state.phase'),legacy.match.phase);

 for(const field of ['scores','turns','terms']){
  assert.deepEqual(
   JSON.parse(b.run('JSON.stringify(state.'+field+')')),
   legacy.match[field]
  );
 }
});

test('current Colette match preserves chatter history across reloads',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'colette','cash',15);

 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('state.chatterUsed.length'),0);

 b.run(`
  state.turns={player:18,ai:18};
  state.chatterUsed=[0,20,28,39];
  state.lastChatterTurn=16;
  save();
 `);

 for(let i=0;i<3;i++){
  b=browser(b.storage);

  assert.equal(b.run('state.opponentId'),'colette');
  assert.equal(b.run('state.chatterVersion'),1);

  assert.equal(
   b.run('JSON.stringify(state.chatterUsed)'),
   '[0,20,28,39]'
  );

  assert.equal(b.run('state.lastChatterTurn'),16);

  b.run('save()');
 }
});

test('legacy Bastien match resets obsolete chatter indexes without losing match progress',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'bastien','cash',10);

 b.run(`
  state.scores={player:850,ai:700};
  state.turns={player:5,ai:5};
  state.chatterUsed=[0,2,4];
  state.lastChatterTurn=4;
  save();
 `);

 const legacy=JSON.parse(
  b.storage.get('ember-farkle-v3')
 );

 delete legacy.match.chatterVersion;

 b.storage.set(
  'ember-farkle-v3',
  JSON.stringify(legacy)
 );

 b=browser(b.storage);

 assert.equal(b.run('state.opponentId'),'bastien');
 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('JSON.stringify(state.chatterUsed)'),'[]');
 assert.equal(b.run('state.lastChatterTurn'),4);
 assert.equal(b.run('state.phase'),legacy.match.phase);

 for(const field of ['scores','turns','terms']){
  assert.deepEqual(
   JSON.parse(b.run('JSON.stringify(state.'+field+')')),
   legacy.match[field]
  );
 }
});

test('current Bastien match preserves chatter history across reloads',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'bastien','cash',20);

 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('state.chatterUsed.length'),0);

 b.run(`
  state.turns={player:18,ai:18};
  state.chatterUsed=[0,17,24,29];
  state.lastChatterTurn=16;
  save();
 `);

 for(let i=0;i<3;i++){
  b=browser(b.storage);

  assert.equal(b.run('state.opponentId'),'bastien');
  assert.equal(b.run('state.chatterVersion'),1);

  assert.equal(
   b.run('JSON.stringify(state.chatterUsed)'),
   '[0,17,24,29]'
  );

  assert.equal(b.run('state.lastChatterTurn'),16);

  b.run('save()');
 }
});

test('legacy Remi match resets obsolete chatter indexes without losing match progress',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'remi','cash',10);

 b.run(`
  state.scores={player:900,ai:750};
  state.turns={player:5,ai:5};
  state.chatterUsed=[0,2,4];
  state.lastChatterTurn=4;
  save();
 `);

 const legacy=JSON.parse(
  b.storage.get('ember-farkle-v3')
 );

 delete legacy.match.chatterVersion;

 b.storage.set(
  'ember-farkle-v3',
  JSON.stringify(legacy)
 );

 b=browser(b.storage);

 assert.equal(b.run('state.opponentId'),'remi');
 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('JSON.stringify(state.chatterUsed)'),'[]');
 assert.equal(b.run('state.lastChatterTurn'),4);
 assert.equal(b.run('state.phase'),legacy.match.phase);

 for(const field of ['scores','turns','terms']){
  assert.deepEqual(
   JSON.parse(b.run('JSON.stringify(state.'+field+')')),
   legacy.match[field]
  );
 }
});

test('current Remi match preserves chatter history across reloads',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'remi','cash',20);

 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('state.chatterUsed.length'),0);

 b.run(`
  state.turns={player:18,ai:18};
  state.chatterUsed=[0,19,24,27];
  state.lastChatterTurn=16;
  save();
 `);

 for(let i=0;i<3;i++){
  b=browser(b.storage);

  assert.equal(b.run('state.opponentId'),'remi');
  assert.equal(b.run('state.chatterVersion'),1);

  assert.equal(
   b.run('JSON.stringify(state.chatterUsed)'),
   '[0,19,24,27]'
  );

  assert.equal(b.run('state.lastChatterTurn'),16);

  b.run('save()');
 }
});

test('legacy Eloise match resets obsolete chatter indexes without losing match progress',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'eloise','cash',20);

 b.run(`
  state.scores={player:850,ai:650};
  state.turns={player:5,ai:5};
  state.chatterUsed=[0,2,4];
  state.lastChatterTurn=4;
  save();
 `);

 const legacy=JSON.parse(
  b.storage.get('ember-farkle-v3')
 );

 delete legacy.match.chatterVersion;

 b.storage.set(
  'ember-farkle-v3',
  JSON.stringify(legacy)
 );

 b=browser(b.storage);

 assert.equal(b.run('state.opponentId'),'eloise');
 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('JSON.stringify(state.chatterUsed)'),'[]');
 assert.equal(b.run('state.lastChatterTurn'),4);
 assert.equal(b.run('state.phase'),legacy.match.phase);

 for(const field of ['scores','turns','terms']){
  assert.deepEqual(
   JSON.parse(b.run('JSON.stringify(state.'+field+')')),
   legacy.match[field]
  );
 }
});

test('current Eloise match preserves chatter history across reloads',()=>{
 let b=valcaronUniqueBrowser();

 startValcaronGearMatch(b,'eloise','cash',60);

 assert.equal(b.run('state.chatterVersion'),1);
 assert.equal(b.run('state.chatterUsed.length'),0);

 b.run(`
  state.turns={player:18,ai:18};
  state.chatterUsed=[0,19,22,25];
  state.lastChatterTurn=16;
  save();
 `);

 for(let i=0;i<3;i++){
  b=browser(b.storage);

  assert.equal(b.run('state.opponentId'),'eloise');
  assert.equal(b.run('state.chatterVersion'),1);

  assert.equal(
   b.run('JSON.stringify(state.chatterUsed)'),
   '[0,19,22,25]'
  );

  assert.equal(b.run('state.lastChatterTurn'),16);

  b.run('save()');
 }
});

test('Eloise speaks when her Libra suppresses the player badge',()=>{
 const b=valcaronUniqueBrowser();

 b.run(`
  profile.tokens=['luck'];
  profile.token='luck';
 `);

 startValcaronGearMatch(b,'eloise','cash',20);

 assert.equal(b.run('rawEquippedBadge("ai")'),'libra');
 assert.equal(b.run('rawEquippedBadge("player")'),'luck');
 assert.equal(b.run('equippedBadge("player")'),null);

 assert.equal(
  b.run('state.reaction.event'),
  'libraSuppress'
 );

 assert.equal(
  b.run('state.reaction.line'),
  '이번에는 주사위에만 의지해 보도록 하지요.'
 );
});

test('Eloise recognizes the Libra acquired and equipped by the player',()=>{
 const b=valcaronUniqueBrowser();

 b.run(`
  world.accounts.eloise.tokens=
   world.accounts.eloise.tokens.filter(x=>x!=='libra');
  world.accounts.eloise.token=null;

  profile.tokens=['libra'];
  profile.token='libra';
 `);

 startValcaronGearMatch(b,'eloise','cash',20);

 assert.equal(b.run('rawEquippedBadge("player")'),'libra');
 assert.equal(b.run('rawEquippedBadge("ai")'),null);

 assert.equal(
  b.run('state.reaction.event'),
  'libraPlayer'
 );

 assert.equal(
  b.run('state.reaction.line'),
  '그 징표를 가지고 오셨군요. 공평한 경기가 되겠어요.'
 );
});
test('banking does not repeat a previously recognized big score',()=>{
 const b=browser();
 encounter(b,'oswin');

 b.run(`
  state.bigReactionPoints=1500;
  state.points=1600;
  state.reaction=null;
  bank();
 `);

 assert.equal(b.run('state.scores.player'),1600);
 assert.equal(b.run('state.reaction'),null);
});

test('banking accumulated points can trigger a new big score reaction',()=>{
 const b=browser();
 encounter(b,'oswin');

 b.run(`
  state.bigReactionPoints=0;
  state.points=1500;
  bank();
 `);

 assert.equal(b.run('state.reaction.event'),'playerBig');
});

test('additional substantial points allow a new banking reaction',()=>{
 const b=browser();
 encounter(b,'oswin');

 b.run(`
  state.bigReactionPoints=1500;
  state.points=2500;
  bank();
 `);

 assert.equal(b.run('state.reaction.event'),'playerBig');
});

test('suppressing duplicate big reactions preserves lead reactions',()=>{
 const b=browser();
 encounter(b,'oswin');

 b.run(`
  state.scores.ai=1000;
  state.bigReactionPoints=1500;
  state.points=1500;
  bank();
 `);

 assert.equal(b.run('state.reaction.event'),'playerLead');
});

test('big score reaction tracking resets on the next turn',()=>{
 const b=browser();
 encounter(b,'oswin');

 b.run(`
  state.bigReactionPoints=1500;
  beginSide("ai");
 `);

 assert.equal(b.run('state.bigReactionPoints'),0);
});

 // Aureliuskloster general badge: humility

test('humility grants 150 bonus points on banks up to 300',()=>{
 for(const points of [50,100,150,200,250,300]){
  const b=valcaronBadgeMatch('humility');

  b.key('q');

  assert.equal(b.run('state.armed.player'),'humility');
  assert.equal(b.run('state.tokenUsed.player'),true);

  b.run(`state.points=${points};bank()`);

  assert.equal(b.run('state.scores.player'),points+150);
  assert.equal(b.run('state.armed.player'),null);
 }
});

test('humility grants no bonus above 300 points',()=>{
 for(const points of [350,500,1000]){
  const b=valcaronBadgeMatch('humility');

  b.key('q');
  b.run(`state.points=${points};bank()`);

  assert.equal(b.run('state.scores.player'),points);
  assert.equal(b.run('state.armed.player'),null);
  assert.equal(b.run('state.tokenUsed.player'),true);
 }
});

test('humility is consumed on bust without granting points',()=>{
 const b=valcaronBadgeMatch('humility');

 b.key('q');

 b.run(`
  state.points=150;
  state.phase="rolling";
  state.pendingDice=[2,3,4].map(value=>({
   type:"bone",value,rot:0
  }));
  resolveRoll();
 `);

 assert.equal(b.run('state.phase'),'bust');
 assert.equal(b.run('state.points'),0);
 assert.equal(b.run('state.scores.player'),0);
 assert.equal(b.run('state.armed.player'),null);
 assert.equal(b.run('state.tokenUsed.player'),true);
});

test('humility cannot be activated twice in one match',()=>{
 const b=valcaronBadgeMatch('humility');

 b.key('q');
 b.run('state.points=150;bank()');

 assert.equal(b.run('state.scores.player'),300);

 b.run('beginSide("player")');

 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('q');

 assert.equal(b.run('state.armed.player'),null);

 b.run('state.points=150;bank()');

 assert.equal(b.run('state.scores.player'),450);
});

test('humility activation survives reload',()=>{
 let b=valcaronBadgeMatch('humility');

 b.key('q');

 b=browser(b.storage);

 assert.equal(b.run('state.armed.player'),'humility');
 assert.equal(b.run('state.tokenUsed.player'),true);

 b.run('state.points=300;bank()');

 assert.equal(b.run('state.scores.player'),450);
 assert.equal(b.run('state.armed.player'),null);
});

test('NPC humility grants the same bank bonus as the player',()=>{
 for(const points of [50,150,300,350,500]){
  const b=valcaronNpcBadgeMatch('humility');

  b.run(`
   beginSide("ai");
   armAiBadge("humility");
   state.points=${points};
   bank();
  `);

  const expected=points<=300?points+150:points;

  assert.equal(b.run('state.scores.ai'),expected);
  assert.equal(b.run('state.armed.ai'),null);
  assert.equal(b.run('state.tokenUsed.ai'),true);
 }
});

test('NPC humility cannot be armed again after use',()=>{
 const b=valcaronNpcBadgeMatch('humility');

 b.run(`
  beginSide("ai");
  armAiBadge("humility");
  state.points=150;
  bank();
 `);

 assert.equal(b.run('state.scores.ai'),300);

 b.run(`
  beginSide("ai");
  armAiBadge("humility");
 `);

 assert.equal(b.run('state.armed.ai'),null);

 b.run('state.points=150;bank()');

 assert.equal(b.run('state.scores.ai'),450);
});

test('libra suppresses humility on either side',()=>{
 const player=libraMatch('humility','libra');

 player.key('q');

 assert.equal(player.run('state.armed.player'),null);
 assert.equal(player.run('state.tokenUsed.player'),false);

 player.run('state.points=300;bank()');

 assert.equal(player.run('state.scores.player'),300);

 const ai=libraMatch('libra','humility');

 ai.run(`
  beginSide("ai");
  armAiBadge("humility");
 `);

 assert.equal(ai.run('state.armed.ai'),null);
 assert.equal(ai.run('state.tokenUsed.ai'),false);

 ai.run('state.points=300;bank()');

 assert.equal(ai.run('state.scores.ai'),300);
});

// Travel for real, then select a deterministic legal encounter for dialogue UI checks.
function meetAureliusDialogue(id){
 const b=browser();
 const place=id==='fritz'?'shop':'tavern',slot=place==='shop'?1:3;
 b.run(`
  profile.coins=1000;
  for(const dest of ['saltvik','haarsternort','valcaron','aureliuskloster']){
   world.place='village';
   World.travel(world,profile,()=>.5,null,dest);
   while(world.journey)World.advanceJourney(world,profile,()=>.5);
  }
  world.place=${JSON.stringify(place)};
  world.slot=${slot};
  world.encounter={npcId:${JSON.stringify(id)},day:world.day,slot:world.slot-1,place:world.place,started:false,offer:null};
  renderWorld();
 `);
 assert.equal(b.run('world.region'),'aureliuskloster');
 return b;
}
test('Aureliuskloster NPCs show their opening dialogue and match portrait framing',()=>{
 for(const id of ['otto','fritz','traube','kunz','thomas']){
  const b=meetAureliusDialogue(id);
  const q=JSON.stringify(id);
  const offer=JSON.parse(b.run('JSON.stringify(availableOffers('+q+').find(o=>o.mode==="cash"&&o.stake>0))'));
  assert.equal(b.run('selectEncounterOffer("cash",'+offer.stake+');openEncounter()'),true,id);
  assert.equal(b.run('state.chatterVersion'),1);
  assert.equal(b.run('state.reaction.event'),'matchStart');
  assert.equal(b.els.get('reactionLine').textContent,'“'+b.run('Dialogue.farmReaction('+q+',"matchStart")')+'”');
  assert.equal(b.els.get('matchPortrait').getAttribute('data-framing'),'seated');
  assert.equal(b.els.get('matchPortrait').style['--portrait-match'],'175%');
  b.run('react("aiBust");renderReaction()');
  assert.ok(b.els.get('matchPortrait').getAttribute('src').endsWith(id+'-concerned.webp'));
  assert.equal(b.els.get('matchPortrait').style['--portrait-match'],'175%');
 }
});
test('Traube uses the special bust response only in the actual reply turn',()=>{
 const b=meetAureliusDialogue('traube');
 const stake=b.run('availableOffers("traube").find(o=>o.mode==="cash"&&o.stake>0).stake');
 assert.equal(b.run('selectEncounterOffer("cash",'+stake+');openEncounter()'),true);
 b.run('state.side="ai";state.scores.player=0;react("aiBust")');
 assert.equal(b.run('state.reaction.line'),'으아아! 그냥 멈출 걸 그랬군!');
 b.run('state.scores.player=state.terms.target;state.turns={player:1,ai:0};react("aiBust")');
 assert.equal(b.run('state.reaction.line'),'아아아아아!!');
 assert.equal(b.run('state.reaction.mood'),'concerned');
});
test('suppressed chatter is not recorded or replayed after reload',()=>{
 let b=browser();

 encounter(b,'oswin');

 b.run(`
  react("playerBig");
  redraw();

  state.turns.ai=5;
  state.turns.player=6;

  beginSide("ai");
 `);

 assert.equal(b.run('maybeSmallTalk()'),true);

 b.run('redraw()');

 assert.equal(
  b.els.get('matchReaction').getAttribute('data-event'),
  'playerBig'
 );

 // 실제 출력되지 않은 잡담은 기록하지 않는다.
 assert.equal(b.run('state.chatterUsed.length'),0);
 assert.equal(b.run('state.lastChatterTurn'),null);

 b=browser(b.storage);

 while(b.speechTimers.length){
  b.speechTimers.shift()();
 }

 b.run('redraw()');

 assert.equal(
  b.els.get('matchReaction').hidden,
  true
 );

 assert.equal(b.run('state.chatterUsed.length'),0);
 assert.equal(b.run('state.lastChatterTurn'),null);

 // 다음 턴에 정상적으로 출력된 잡담은 기록한다.
 b.run(`
  state.turns.ai++;
  state.turns.player++;

  beginSide("ai");
  maybeSmallTalk();
  redraw();
 `);

 assert.equal(
  b.els.get('matchReaction').getAttribute('data-event'),
  'chatter'
 );

 assert.equal(b.run('state.chatterUsed.length'),1);
 assert.equal(b.run('state.lastChatterTurn'),6);
});
// Saint Aurelius Monastery badge integration

test('prudence retains the selected face and survives reload before and during reroll',()=>{
 let b=valcaronBadgeMatch('prudence');

 keyboardChoice(b,[1,2,3,4]);

 b.key('2');
 assert.equal(
  b.els.get('tokenBtn').disabled,
  false
 );

 b.key('q');

 assert.equal(b.run('state.tokenUsed.player'),true);
 assert.equal(b.run('state.armed.player'),'prudence');
 assert.equal(b.run('state.retainIndex'),1);
 assert.equal(b.run('state.selection.size'),0);

 b=browser(b.storage);

 assert.equal(b.run('state.retainIndex'),1);

 // The retained die cannot be selected for scoring.
 b.key('2');
 assert.equal(b.run('state.selection.size'),0);

 b.key('1');

 smithRollAt(.01,()=>b.key(' '));

 assert.equal(b.run('state.phase'),'rolling');
 assert.equal(b.run('state.points'),100);

 assert.equal(
  b.run('JSON.stringify(state.pendingDice.map(d=>d.value))'),
  '[2,1,1]'
 );

 assert.equal(
  b.run('state.pendingDice[0].key'),
  1
 );

 assert.equal(b.run('state.retainIndex'),null);
 assert.equal(b.run('state.armed.player'),null);

 const outcome=b.run(
  'JSON.stringify(state.pendingDice)'
 );

 b=browser(b.storage);

 assert.equal(
  b.run('JSON.stringify(state.pendingDice)'),
  outcome
 );

 b.run('resolveRoll()');

 assert.equal(b.run('state.phase'),'choosing');
 assert.equal(b.run('state.tokenUsed.player'),true);

 b.key('a');
 b.key('Enter');

 assert.equal(b.run('state.scores.player'),300);
});
test('prudence rejects scoring faces, multiple selections and impossible rerolls',()=>{
 const b=valcaronBadgeMatch('prudence');

 keyboardChoice(b,[1,5,2,3]);

 b.key('1');
 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('a');
 b.key('2');
 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('a');
 b.key('3');
 b.key('4');
 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('q');
 assert.equal(b.run('state.tokenUsed.player'),false);

 keyboardChoice(b,[1,2]);

 b.key('2');
 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('q');
 assert.equal(b.run('state.tokenUsed.player'),false);

 smithBust(b,[2,3,4],750);

 assert.equal(b.run('state.phase'),'bust');
 assert.equal(b.run('state.points'),0);
 assert.equal(b.run('state.retainIndex'),null);
 assert.equal(b.els.get('tokenBtn').disabled,true);
});
test('prudence is cleared when banking without reroll and cannot be used twice',()=>{
 const b=valcaronBadgeMatch('prudence');

 keyboardChoice(b,[1,2,3,4]);

 b.key('2');
 b.key('q');
 b.key('1');
 b.key('Enter');

 assert.equal(b.run('state.scores.player'),100);
 assert.equal(b.run('state.retainIndex'),null);
 assert.equal(b.run('state.armed.player'),null);
 assert.equal(b.run('state.tokenUsed.player'),true);

 keyboardChoice(b,[1,2,3,4]);

 b.key('2');

 assert.equal(b.els.get('tokenBtn').disabled,true);
});
test('piety scores its additional combination through actual match banking',()=>{
 const b=valcaronBadgeMatch('piety');

 keyboardChoice(b,[1,3,5,2]);

 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('a');

 assert.equal(b.run('selectScore()'),250);

 b.key('Enter');

 assert.equal(b.run('state.scores.player'),250);
 assert.equal(b.run('state.tokenUsed.player'),false);
});
test('justice adds its bonus exactly once during actual match scoring',()=>{
 const b=valcaronBadgeMatch('justice');

 keyboardChoice(b,[2,2,2,1,5,3]);

 b.key('a');

 assert.equal(b.run('selectScore()'),550);

 b.key('Enter');

 assert.equal(b.run('state.scores.player'),550);
 assert.equal(b.run('state.tokenUsed.player'),false);

 assert.equal(
  b.run(
   'state.logs.filter(l=>l.msg.includes("정의의 인장")).length'
  ),
  1
 );
});
test('divinity converts all twos, preserves the conversion on reload and is single use',()=>{
 let b=valcaronBadgeMatch('divinity');

 keyboardChoice(b,[1,2,2,3,5,6]);

 b.key('q');

 assert.equal(b.run('state.tokenUsed.player'),true);
 assert.equal(b.run('state.phase'),'rolling');

 assert.equal(
  b.run(
   'JSON.stringify(state.pendingDice.map(d=>d.value))'
  ),
  '[1,1,1,3,5,6]'
 );

 b=browser(b.storage);

 assert.equal(
  b.run(
   'JSON.stringify(state.pendingDice.map(d=>d.value))'
  ),
  '[1,1,1,3,5,6]'
 );

 b.run('resolveRoll()');

 assert.equal(b.run('state.phase'),'choosing');
 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('a');

 assert.equal(b.run('selectScore()'),1050);

 b.key('Enter');

 assert.equal(b.run('state.scores.player'),1050);
});
test('prudence AI distribution matches exact enumeration with a retained face',()=>{
 const AI=require('../dist/ai.js');
 const R=require('../dist/rules.js');

 const actual=AI.distribution(
  ['bone','bone'],
  true,
  'prudence',
  6
 );

 let expectedMean=0;
 let expectedBust=0;

 for(let a=1;a<=6;a++){
  for(let b=1;b<=6;b++){
   const dice=[6,a,b].map(value=>({value}));

   const score=
    R.legalChoices(dice)[0]?.score||0;

   expectedMean+=score/36;

   if(!score){
    expectedBust+=1/36;
   }
  }
 }

 assert.ok(
  Math.abs(actual.mean-expectedMean)<1e-9
 );

 assert.ok(
  Math.abs(actual.bust-expectedBust)<1e-9
 );

 assert.ok(
  Math.abs(
   actual.bust+
   actual.events.reduce((sum,e)=>sum+e.p,0)-1
  )<1e-9
 );

 assert.notEqual(
  actual,
  AI.distribution(
   ['bone','bone'],
   true,
   'prudence'
  )
 );
});
test('NPC prudence chooses a retained die and preserves it during the real battle reroll',()=>{
 const b=valcaronNpcBadgeMatch('prudence');

 b.run(`
  npc=()=>({
   ...World.ALL_NPCS.oswin,
   skill:4,
   style:'steady'
  });

  state.side='ai';
  state.phase='ai-choice';

  state.dice=[1,6,2,2,2,1].map(
   (value,key)=>({
    type:'mercenary',
    value,
    key,
    rot:0
   })
  );

  state.terms.decks.ai=
   Array(6).fill('mercenary');

  state.terms.target=5000;

  redraw();
 `);

 assert.equal(
  b.run(
   'AI.decide(npc(),aiContext()).retainIndex'
  ),
  1
 );

 assert.equal(
  b.run(
   'AI.decide(npc(),{...aiContext(),used:true}).retainIndex'
  ),
  undefined
 );

 assert.equal(
  b.run(
   'AI.decide(npc(),{...aiContext(),retainSupported:false}).retainIndex'
  ),
  undefined
 );

 b.run('aiChoose()');

 const index=b.timers.findIndex(
  fn=>fn.delay===720
 );

 assert.ok(index>=0);

 const action=b.timers.splice(index,1)[0];

 smithRollAt(.01,action);

 assert.equal(b.run('state.phase'),'rolling');
 assert.equal(b.run('state.tokenUsed.ai'),true);
 assert.equal(b.run('state.tokenUsed.player'),false);
 assert.equal(b.run('state.pendingDice[0].value'),6);
 assert.equal(b.run('state.pendingDice[0].key'),1);
 assert.equal(b.run('state.retainIndex'),null);
});
// Monastery dialogue integration checks: use the existing browser() fixture.
function meetMonasteryDialogue(id){
 const b=browser();
 b.run(`
  profile.coins=1000;
  for(const dest of ['saltvik','haarsternort','valcaron','aureliuskloster','monastery']){
   world.place='village';
   World.travel(world,profile,()=>.5,null,dest);
   while(world.journey)World.advanceJourney(world,profile,()=>.5);
  }
  profile.coins=1000;
  world.place=${JSON.stringify(id==='ambrosius'?'shop':'tavern')};
  world.slot=${id==='ambrosius'?1:3};
  world.encounter={npcId:${JSON.stringify(id)},day:world.day,slot:world.slot-1,place:world.place,started:false,offer:null};
  renderWorld();
 `);
 return b;
}
test('monastery NPCs show authored opening and player-bust reactions in real match UI',()=>{
 const D=require('../dist/dialogue.js'),W=require('../dist/world.js');
 for(const id of Object.keys(W.MONASTERY_NPCS)){
  let b=meetMonasteryDialogue(id);
  assert.equal(b.run('selectEncounterOffer("cash",'+W.ALL_NPCS[id].min+');openEncounter()'),true,id);
  assert.equal(b.run('state.chatterVersion'),1);
  assert.equal(b.els.get('reactionLine').textContent,'“'+D.monasteryReaction(id,'matchStart')+'”');
  b.run('react("playerBust");redraw()');
  assert.equal(b.run('state.reaction.event'),'playerBust');
  assert.equal(b.els.get('reactionLine').textContent,'“'+b.run('state.reaction.line')+'”');
  const line=b.els.get('reactionLine').textContent;
  b=browser(b.storage);
  assert.equal(b.els.get('reactionLine').textContent,line);
 }
});
test('Benedict speaks on actual divinity conversion and on both special wager outcomes',()=>{
 let b=meetMonasteryDialogue('benedict');
 assert.equal(b.run('selectEncounterOffer("special-badge",100);openEncounter()'),true);
 b.run('state.side="ai";state.phase="ai-choice";state.dice=[2,2,2,5,3,6].map(value=>({type:"bone",value,rot:0}));react("aiReply");redraw()');
 assert.equal(b.run('convertAllDice()'),true);
 assert.equal(b.els.get('reactionLine').textContent,'“우리 죄를 사하여 주시옵고...”');
 b.run('resolveRoll()');
 assert.equal(b.els.get('reactionLine').textContent,'“우리 죄를 사하여 주시옵고...”');
 b.run('finishSettlement("ai")');
 assert.equal(b.els.get('reactionLine').textContent,'“아직은 내가 간직하고 있어야 할 모양이군. 언제든 다시 오게.”');
 b=meetMonasteryDialogue('benedict');
 assert.equal(b.run('selectEncounterOffer("special-badge",100);openEncounter()'),true);
 b.run('finishSettlement("player")');
 assert.equal(b.els.get('reactionLine').textContent,'“신께서 자네의 사소한 장난도 눈감아 주시기를.”');
 assert.equal(b.run('profile.tokens.includes("divinity")'),true);
});
test('Ambrosius uses original shop dialogue on successful trade, insufficient funds and departure',()=>{
 const b=meetMonasteryDialogue('ambrosius'),D=require('../dist/dialogue.js');
 b.run('world.encounter=null;world.place="village";world.slot=0;goWorld("shop")');
 const expected=kind=>'“'+D.shopLine({region:'monastery'},kind)+'”';
 assert.equal(b.els.get('shopLine').textContent,expected('greeting'));
 b.run('purchase("monastery")');
 assert.equal(b.els.get('shopLine').textContent,expected('purchase'));
 b.run('purchase("piety")');
 assert.equal(b.els.get('shopLine').textContent,expected('high'));
 b.run('profile.coins=0;purchase("justice")');
 assert.equal(b.els.get('shopLine').textContent,expected('poor'));
 b.els.get('returnHubBtn').click();
 assert.equal(b.run('world.place'),'village');
 assert.equal(b.els.get('worldMessage').textContent,D.shopLine({region:'monastery'},'leave'));
});
// Append to tests/browser-state.test.cjs (uses its existing browser() fixture).
test('monastery herb work is offered in the UI, uses illustrated dice and preserves order and remaining rolls on reload',()=>{
 let b=browser();
 b.run(`
  profile.coins=1000;
  for(const dest of ['saltvik','haarsternort','valcaron','aureliuskloster','monastery']){
   world.place='village';World.travel(world,profile,()=>.5,null,dest);
   while(world.journey)World.advanceJourney(world,profile,()=>.5);
  }
  renderWorld();
 `);
 assert.equal(b.els.get('workBtn').hidden,false);
 assert.equal(b.els.get('workBtn').disabled,false);
 assert.equal(b.els.get('workStatus').textContent,'+5~15크렌');
 b.els.get('workBtn').click();b.run('finishWorldTransition()');
 assert.equal(b.els.get('workView').hidden,false);
 assert.equal(b.els.get('workDice').children.length,6);
 assert.equal(b.run('World.workJob(world).faces.every(id=>WORK_MARKS[id].image===id+".webp")'),true);
 assert.match(b.els.get('workLegend').textContent,/아그네스:.*약초가 조금 부족합니다/);
 assert.match(b.els.get('workLegend').textContent,/주문:/);
 assert.match(b.els.get('workHint').textContent,/3회/);
 b.run('toggleWorkDie(0);rerollLabor()');
 const order=b.run('JSON.stringify(world.activeWork.order)'),die=b.run('world.activeWork.dice[0]');
 assert.match(b.els.get('workHint').textContent,/2회/);
 b=browser(b.storage);
 assert.equal(b.run('JSON.stringify(world.activeWork.order)'),order);
 assert.equal(b.run('world.activeWork.dice[0]'),die);
 assert.equal(b.run('world.activeWork.rerollsUsed'),1);
 assert.match(b.els.get('workHint').textContent,/2회/);
 assert.equal(b.run('rerollLabor()'),true);
 assert.equal(b.run('rerollLabor()'),true);
 assert.equal(b.run('rerollLabor()'),false);
 assert.equal(b.els.get('workRerollBtn').disabled,true);
});
test('herb settlement displays authored Agnes dialogue in the work screen, pays once and then returns to village',()=>{
 let b=browser();const D=require('../dist/dialogue.js');
 b.run(`
  profile.coins=1000;
  for(const dest of ['saltvik','haarsternort','valcaron','aureliuskloster','monastery']){
   world.place='village';World.travel(world,profile,()=>.5,null,dest);
   while(world.journey)World.advanceJourney(world,profile,()=>.5);
  }
  world.workCount=1;world.slot=1;
  const draws=[0,0,0,1/6,1/6,1/6,.9,0,0];
  World.beginWork(world,()=>draws.shift());renderWork();
 `);
 const before=b.run('profile.coins');
 assert.equal(b.run('finishLabor()'),true);
 assert.equal(b.run('profile.coins'),before+15);
 assert.equal(b.els.get('workView').hidden,false);
 assert.ok(b.els.get('workLegend').textContent.includes(D.monasteryLaborLine('최고 성과')));
 assert.ok(b.els.get('workLegend').textContent.includes(D.monasteryLaborLine('일일 노동 종료')));
 assert.equal(b.els.get('workRerollBtn').disabled,true);
 assert.equal(b.els.get('workFinishBtn').textContent,'돌아가기');
 assert.equal(b.run('unlocked()'),false);
 const reloaded=browser(new Map(b.storage));
 assert.equal(reloaded.run('profile.coins'),before+15);
 assert.equal(reloaded.els.get('workView').hidden,true);
 assert.equal(reloaded.run('finishLabor()'),false);
 assert.equal(b.run('finishLabor()'),true);
 assert.equal(b.run('profile.coins'),before+15);
 assert.equal(b.els.get('worldView').hidden,false);
 assert.equal(b.run('finishLabor()'),false);
});
// v0.17.0 — Forgery badge

function forgeryFixture(values=[1,2,5,5]){
 const b=browser();
 b.run('profile.tokens=["forgery"];profile.token="forgery"');
 encounter(b,'oswin');
 keyboardChoice(b,values);
 return b;
}

test('forgery copies the source face and consumes once',()=>{
 const b=forgeryFixture();
 assert.equal(b.run('copyFace(1,2)'),true);
 assert.equal(b.run('JSON.stringify(state.dice.map(d=>d.value))'),'[1,5,5,5]');
 assert.equal(b.run('state.tokenUsed.player'),true);
 assert.equal(b.run('copyFace(0,2)'),false);
});

test('forgery rejects identical faces and invalid indexes',()=>{
 const b=forgeryFixture();
 for(const args of ['2,3','1,1','0,9','-1,2']){
  assert.equal(b.run(`copyFace(${args})`),false);
 }
 assert.equal(b.run('state.tokenUsed.player'),false);
});

test('forgery cannot rescue a bust',()=>{
 const b=forgeryFixture();
 b.run('state.phase="bust"');
 assert.equal(b.run('copyFace(1,2)'),false);
 assert.equal(b.run('state.tokenUsed.player'),false);
});

test('forgery is suppressed by Libra',()=>{
 const b=browser();
 b.run('profile.tokens=["forgery"];profile.token="forgery";world.accounts.oswin.tokens=["libra"];world.accounts.oswin.token="libra"');
 encounter(b,'oswin');
 keyboardChoice(b,[1,2,5,5]);
 assert.equal(b.run('copyFace(1,2)'),false);
 assert.equal(b.run('state.tokenUsed.player'),false);
});

test('AI can execute forgery',()=>{
 const b=browser();
 b.run('world.accounts.oswin.tokens=["forgery"];world.accounts.oswin.token="forgery"');
 encounter(b,'oswin');
 keyboardChoice(b,[1,2,5,5]);
 b.run('state.side="ai";state.phase="ai-choice"');
 assert.equal(b.run('copyFace(1,2)'),true);
 assert.equal(b.run('state.tokenUsed.ai'),true);
 assert.equal(b.run('state.tokenUsed.player'),false);
 assert.equal(b.run('state.dice[1].value'),5);
});
test('forgery works through Q and consumes the badge once',()=>{
 const b=browser();

 b.run('profile.tokens=["forgery"];profile.token="forgery"');
 encounter(b,'oswin');
 keyboardChoice(b,[2,1,3,4,5,6]);

 b.key('1');
 assert.equal(b.els.get('tokenBtn').disabled,true);

 b.key('2');
 assert.equal(b.els.get('tokenBtn').disabled,false);

 b.key('q');

 assert.equal(b.run('state.dice[0].value'),1);
 assert.equal(b.run('state.dice[1].value'),1);
 assert.equal(b.run('state.tokenUsed.player'),true);
 assert.equal(b.els.get('tokenBtn').disabled,true);
});
test('Monastery and Outlaw portraits use upper-body framing without changing world portraits',()=>{
 const b=browser();

 const expected={
  benedict:[155,165],
  agnes:[185,195],
  anselm:[180,190],
  rupert:[175,185],
  dietrich:[165,175],
  ambrosius:[180,190],
  cornelis:[190,200],
  goblin:[235,245],
  brook:[190,200],
  headless_horseman:[190,200],
  robin:[190,200],
  alvida:[185,195],
  wolf:[175,185],
  hassan:[190,200]
 };

 for(const [id,[match,journal]] of Object.entries(expected)){
  const actual=b.run(`(()=>{
   const m=document.createElement('img');
   m.id='matchPortrait';
   framePortrait(m,'${id}');

   const j=document.createElement('img');
   j.className='journal-portrait';
   framePortrait(j,'${id}');

   const w=document.createElement('img');
   w.id='worldPortrait';
   framePortrait(w,'${id}');

   return JSON.stringify({
    match:m.style['--portrait-match'],
    journal:j.style['--portrait-journal'],
    matchFrame:m.getAttribute('data-framing'),
    journalFrame:j.getAttribute('data-framing'),
    worldFrame:w.getAttribute('data-framing')
   });
  })()`);

  assert.deepEqual(JSON.parse(actual),{
   match:match+'%',
   journal:journal+'%',
   matchFrame:'seated',
   journalFrame:'seated',
   worldFrame:'bust'
  },id);
 }
});
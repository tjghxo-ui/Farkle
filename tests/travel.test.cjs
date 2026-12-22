const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const W=require('../dist/world.js'),R=require('../dist/rules.js'),AI=require('../dist/ai.js'),D=require('../dist/dialogue.js');
const p=()=>({coins:200,tokens:[],owned:{bone:6},drinks:{milk:1,wine:1}});
test('twelve travelers each have stable equipped assets and a unique location each day',()=>{
 const w=W.fresh();assert.equal(Object.keys(W.TRAVEL_NPCS).length,12);
 for(const [id,n] of Object.entries(W.TRAVEL_NPCS)){
  const a=w.accounts[id];assert.equal(a.deck.length,6);assert.ok(a.deck.every(t=>R.TYPES[t]));
  assert.ok(a.tokens.every(t=>R.TOKENS[t]));
  for(const asset of [n.portrait,'assets/characters/reactions/'+id+'-concerned.webp'])assert.ok(fs.existsSync(path.join(__dirname,'../dist',asset)),asset);
  for(let day=3;day<40;day++){
   w.day=day;const position=W.travellerPosition(id,day);assert.ok(position);
   assert.ok(!(W.presentHere(w,id,'bramfield')&&W.presentHere(w,id,'saltvik')));
  }
  assert.ok(D.greeting(w,id,p(),[]));
 }
});
test('one-day direct travel remains; longer routes reserve camp and inn within exact travel days',()=>{
 assert.deepEqual(W.routeStops(1),[]);assert.equal(W.routeStops(3)[0].kind,'camp');assert.deepEqual(W.routeStops(5).map(x=>x.kind),['camp','inn']);
 let w=W.fresh(),player=p();assert.equal(W.travel(w,player,()=>.5),'saltvik');assert.equal(w.day,2);assert.equal(player.coins,185);assert.equal(W.stopKind(w),null);
 w=W.fresh();player=p();assert.equal(W.travel(w,player,()=>.5,5),'camp');assert.equal(w.day,3);assert.equal(W.slotsFor(w),2);assert.equal(W.canWork(w),false);assert.deepEqual(W.drinkCatalog(w),{});assert.throws(()=>W.buyDrink(w,player,'milk'));assert.equal(W.shopOpen(w),false);
 W.prepareDrink(w,player,'milk');assert.equal(player.drinks.milk,1);W.prepareDrink(w,player,null);
 assert.equal(W.waitInTavern(w,player,()=>.99),null);assert.equal(W.waitInTavern(w,player,()=>.99),null);assert.ok(W.stopDue(w));
 w=JSON.parse(JSON.stringify(w));W.ensureRegions(w);assert.equal(W.advanceJourney(w,player,()=>.5),'inn');assert.equal(w.day,5);assert.equal(W.slotsFor(w),3);
 const drinks=Object.keys(W.drinkCatalog(w));assert.equal(drinks.length,4);assert.equal(new Set(drinks).size,4);W.buyDrink(w,player,drinks[0]);assert.equal(w.slot,0);
 w=JSON.parse(JSON.stringify(w));W.ensureRegions(w);assert.deepEqual(Object.keys(W.drinkCatalog(w)),drinks);
 assert.equal(W.advanceJourney(w,player,()=>.5),'saltvik');assert.equal(w.day,6);assert.equal(W.stopKind(w),null);
});
test('traveler encounters remember the person across days and do not refill lost equipment',()=>{
 const w=W.fresh(),player=p();w.day=3;w.place='tavern';
 const e=W.waitInTavern(w,player,()=>.99);assert.ok(W.TRAVEL_NPCS[e.npcId]);
 const a=w.accounts[e.npcId],type=a.deck.find(t=>t!=='bone');if(type){a.deck[a.deck.indexOf(type)]='bone';a.owned[type]--;}
 const before=JSON.stringify(a.owned);W.decline(w);assert.equal(W.memoryFor(w,e.npcId).meetings,1);W.rest(w,()=>.5);assert.equal(JSON.stringify(w.accounts[e.npcId].owned),before);
});
test('twin rings add the fixed 2+5 combination without double counting or removing busts',()=>{
 assert.equal(R.scoring([2,5]),-1);assert.equal(R.scoring([2,5],'twins'),200);
 assert.equal(R.scoring([2,2,6,6],'twins'),-1);
 assert.equal(R.scoring([2,2,4,4,6,6],'twins'),1500);
 assert.equal(R.scoring([1,2,3,4,5,6],'twins'),1500);
 assert.equal(R.scoring([2,5,5],'twins'),250);
 assert.equal(R.scoring([2,2,2,5],'twins'),250);
 assert.equal(R.scoring([2,2,5,5],'twins'),-1);
 assert.equal(R.scoring([2,5,3],'twins'),-1);
 assert.equal(R.scoring([5,5,5],'twins'),500);
 const dice=[2,5].map(value=>({value,type:'bone'}));assert.equal(R.legalChoices(dice,'twins')[0].score,200);
 const c={dice,deck:Array(6).fill('bone'),points:0,mine:0,theirs:0,target:2000,badge:'twins',reply:false,used:false,armed:null};
 const choice=AI.decide(W.TRAVEL_NPCS.fortunatus,c);assert.ok(choice);assert.equal(choice.score,200);
 const deck=W.fresh().accounts.fortunatus.deck;
 const withBadge=AI.distribution(deck,true,'twins'),withoutBadge=AI.distribution(deck,true);
 assert.ok(withBadge.bust>0);assert.ok(Math.abs(withBadge.bust-withoutBadge.bust)<1e-10);
 assert.ok(Math.abs(withBadge.mean-657.7)<.1);
});
test('seven dice scoring remains legal and distribution probabilities are not aliased',()=>{
 assert.equal(R.scoring([1,2,3,4,5,6,1]),1600);
 const d=AI.distribution(Array(7).fill('bone'));assert.ok(Math.abs(d.bust+d.events.reduce((a,e)=>a+e.p,0)-1)<1e-8);
});

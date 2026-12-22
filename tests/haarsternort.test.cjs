const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const W=require('../dist/world.js'),R=require('../dist/rules.js'),D=require('../dist/dialogue.js'),AI=require('../dist/ai.js'),C=require('../dist/core.js');
const profile=()=>({coins:250,owned:{bone:6},deck:Array(6).fill('bone'),tokens:[],drinks:{}});
function reach(){const w=W.fresh(),p=profile();W.travel(w,p,()=>.5);assert.equal(W.travel(w,p,()=>.5,null,'haarsternort'),'camp');assert.equal(w.day,4);assert.equal(W.advanceJourney(w,p,()=>.5),'inn');assert.equal(w.day,6);assert.equal(W.advanceJourney(w,p,()=>.5),'haarsternort');return {w,p}}
test('Haarsternort route costs 35, takes five days with real stops and keeps old route',()=>{
 const {w,p}=reach();assert.equal(w.day,7);assert.equal(p.coins,200);assert.equal(W.regionInfo(w).maxStake,100);assert.equal(w.place,'village');assert.equal(W.shopOpen(w),false);
 w.accounts.raul.tokens=[];w.accounts.raul.token=null;p.tokens=['piratecompass'];const money=w.accounts.raul.coins;
 assert.equal(W.travel(w,p,()=>.5),'camp');assert.equal(W.advanceJourney(w,p,()=>.5),'inn');assert.equal(W.advanceJourney(w,p,()=>.5),'saltvik');
 assert.equal(w.day,12);assert.equal(p.coins,165);assert.equal(W.travelRoutes(w).length,2);
 assert.equal(W.travel(w,p,()=>.5,null,'haarsternort'),'camp');W.advanceJourney(w,p,()=>.5);W.advanceJourney(w,p,()=>.5);
 assert.ok(w.accounts.raul.coins!==money);assert.ok(!w.accounts.raul.tokens.includes('piratecompass'));assert.ok(p.tokens.includes('piratecompass'));
 const saved=JSON.parse(JSON.stringify(w));W.ensureRegions(saved);W.ensureSpecialBadges(saved,p);assert.ok(!saved.accounts.raul.tokens.includes('piratecompass'));
});
test('all 6 port residents have their own assets, full individual reactions, and compatible equipment',()=>{
 const {w,p}=reach();assert.equal(Object.keys(W.HAAR_NPCS).length,6);
 for(const [id,n] of Object.entries(W.HAAR_NPCS)){
  const a=w.accounts[id];assert.equal(a.deck.length,6);assert.ok(a.deck.every(x=>R.TYPES[x]));assert.ok(a.tokens.every(x=>R.TOKENS[x]));
  for(const x of [n.portrait,'assets/characters/reactions/'+id+'-concerned.webp'])assert.ok(fs.existsSync(path.join(__dirname,'../dist',x)),x);
  for(const event of ['aiBig','aiBust','aiHot','aiLead','aiReply','aiWin','playerBig','playerBust','playerHot','playerLead','playerWin'])assert.ok(D.portReaction(id,event),id+event);
  assert.ok(D.greeting(w,id,p,[]));assert.ok(W.stakeOptions(id,p,a,w.region).length);
 }
 for(let slot=0;slot<=5;slot++)for(const place of ['village','tavern'])assert.ok(fs.existsSync(path.join(__dirname,'../dist',W.sceneFor(place,slot,true,w.region).image)));
 assert.deepEqual(Object.keys(W.drinkCatalog(w)),['darkbeer','rum','wine','cider']);
 w.place='tavern';W.buyDrink(w,p,'rum');assert.ok(W.drinkCandidates(w,'rum').every(id=>W.ALL_NPCS[id].preferredDrinks.includes('rum')));
 const e=W.meetWithDrink(w,p,'rum',()=>.9);assert.equal(e.npcId,'raul');W.decline(w);
 assert.ok(!W.tavernNpcs(w).includes('raul'));assert.ok(W.stakeOptions('raul',p,w.accounts.raul,w.region).includes(100));
 assert.deepEqual(W.specialOffer(w,'raul',p),{mode:'special-badge',stake:100,badge:'piratecompass'});
 assert.equal(C.targetFor('special-badge',100),10000);assert.equal(C.targetFor('cash',100),5000);
 assert.ok(D.parrotLine('raul',D.portReaction('raul','playerWin')));
 assert.equal(D.parrotLine('sabina',D.portReaction('raul','playerWin')),null);
});
test('cargo work rewards 0,1,2 sets only and preserves saved reservation',()=>{
 const {w,p}=reach();const original=p.coins;W.beginWork(w,()=>0);
 assert.equal(w.slot,1);assert.equal(W.workResult(w).pay,10);
 w.activeWork.dice=[0,1,2,3,4,5];assert.equal(W.workResult(w).pay,17);
 w.activeWork.dice=[0,1,2,3,5,3];assert.equal(W.workResult(w).pay,13);
 assert.equal(W.ensureWork(JSON.parse(JSON.stringify(w))).dice.length,6);
 assert.equal(W.finishWork(w,p).pay,13);assert.equal(p.coins,original+13);
 W.beginWork(w,()=>.3);W.finishWork(w,p);assert.equal(W.canWork(w),false);assert.equal(w.workCount,2);
});
test('pact and anchor use existing scoring and fixed-value mechanics; pirate flip is AI evaluated',()=>{
 assert.equal(R.scoring([4,4,5],'pact'),350);assert.equal(R.scoring([4,4,4,5],'pact'),450);assert.equal(R.scoring([1,4,4,5],'pact'),450);
 assert.equal(R.scoring([4,4,4,4,5,5],'pact'),900);
 assert.equal(R.TOKENS.anchor.set,4);
 const c={dice:[1,6,6,6,6,2].map(value=>({type:'bone',value})),deck:Array(6).fill('bone'),points:0,mine:0,theirs:0,target:5000,badge:'piratecompass',reply:false,used:false,armed:null};
 assert.equal(AI.decide(W.HAAR_NPCS.raul,c).action,'flip-all');
 assert.notEqual(AI.decide(W.HAAR_NPCS.raul,{...c,used:true}).action,'flip-all');
 assert.notEqual(AI.decide(W.HAAR_NPCS.raul,{...c,dice:[1,1,1,1,1,1].map(value=>({type:'bone',value}))}).action,'flip-all');
});

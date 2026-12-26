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
test('all 12 port residents have their own assets, full individual reactions, and compatible equipment',()=>{
 const {w,p}=reach();assert.equal(Object.keys(W.HAAR_NPCS).length,12);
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

test('two taverns share slots and NPC visit limits; two independent shop owners and inventories persist',()=>{
 const {w,p}=reach();p.coins=1500;const initial=w.slot;
 assert.equal(W.selectVenue(w,'tavern','big-tooth'),true);w.place='tavern';
 assert.equal(W.regionInfo(w).tavern,'큰 이빨');
 assert.deepEqual(Object.keys(W.drinkCatalog(w)),['wine','rum','cider','milk']);
 assert.ok(W.tavernNpcs(w).includes('casano'));assert.ok(!W.tavernNpcs(w).includes('hagen'));
 assert.ok(!W.tavernNpcs(w).includes('katharina'));
 const before=w.accounts.katharina.coins;W.buyDrink(w,p,'wine');assert.equal(w.accounts.katharina.coins,before+5);
 const encounter=W.meet(w,()=>0);assert.equal(encounter.venue,'big-tooth');assert.equal(w.slot,initial+1);
 assert.equal(W.selectVenue(w,'tavern','fish-smell'),false);
 W.decline(w);w.place='village';assert.equal(W.selectVenue(w,'tavern','fish-smell'),true);w.place='tavern';
 assert.equal(w.slot,initial+1);assert.ok(!W.tavernNpcs(w).includes(encounter.npcId));assert.ok(W.tavernNpcs(w).includes('hagen'));
 w.place='village';assert.equal(W.selectVenue(w,'shop','dock-shop'),true);w.place='shop';
 assert.equal(W.merchantId(w),'sabina');assert.equal(W.shopOpen(w),true);
 const dock=W.currentStock(w),old=dock.sinker,merchantCash=w.accounts.sabina.coins;W.buy(w,p,'sinker');assert.equal(dock.sinker,old-1);assert.equal(w.accounts.sabina.coins,merchantCash+40);
 w.place='village';assert.equal(W.selectVenue(w,'shop','gold-shop'),true);w.place='shop';
 assert.equal(W.merchantId(w),'katharina');const gold=W.currentStock(w);assert.notEqual(gold,dock);assert.equal(gold.rose,0);const oldAm=gold.amethyst;W.buy(w,p,'amethyst');
 const saved=JSON.parse(JSON.stringify(w));W.ensureRegions(saved);assert.equal(W.venueId(saved,'shop'),'gold-shop');assert.equal(W.currentStock(saved).amethyst,oldAm-1);assert.equal(saved.haarShops['dock-shop'].sinker,old-1);
 w.slot=3;assert.equal(W.shopOpen(w),false);w.place='village';W.selectVenue(w,'tavern','big-tooth');w.place='tavern';assert.ok(W.tavernNpcs(w).includes('katharina'));
});
test('Zahir remains local, trade is paid from separate stock and his overseas return refreshes the assortment only once',()=>{
 const {w,p}=reach();p.coins=1500;w.day=7;
 assert.equal(W.presentHere(w,'zahir','saltvik'),false);assert.equal(W.presentHere(w,'zahir','bramfield'),false);
 W.selectVenue(w,'tavern',W.tavernForNpc(w,'zahir'));w.place='tavern';
 assert.ok(W.tavernNpcs(w).includes('zahir'));assert.ok(W.traderCatalog(w,'zahir').ivorytusk);
 const deck=[...w.accounts.zahir.deck];assert.throws(()=>W.buy(w,p,'ivorytusk','zahir'));
 w.encounter={npcId:'zahir',day:7,slot:0,place:'tavern',venue:W.venueId(w,'tavern'),started:false};
 const money=w.accounts.zahir.coins,coins=p.coins;assert.equal(W.buy(w,p,'ivorytusk','zahir'),110);
 assert.equal(p.coins,coins-110);assert.equal(w.accounts.zahir.coins,money+110);assert.equal(w.traderStock.zahir.ivorytusk,0);assert.deepEqual(w.accounts.zahir.deck,deck);
 assert.throws(()=>W.buy(w,p,'ivorytusk','zahir'));W.decline(w);
 W.rest(w,()=>0);assert.equal(w.day,8);assert.equal(W.presentHere(w,'zahir'),false);assert.equal(W.traderCatalog(w,'zahir'),null);
 W.rest(w,()=>0);assert.equal(w.day,9);assert.equal(W.presentHere(w,'zahir'),false);
 W.rest(w,()=>0);assert.equal(w.day,10);assert.equal(W.presentHere(w,'zahir'),true);
 assert.equal(w.economy.traderDeliveries.zahir.day,10);assert.equal(w.traderDisplay.zahir.length,3);
 const saved=JSON.parse(JSON.stringify(w));W.ensureRegions(saved);assert.deepEqual(saved.traderStock.zahir,w.traderStock.zahir);
});
test('all new die/badge art and either tavern/shop backgrounds are present; inspection is non-overlapping',()=>{
 for(const id of ['amethyst','navigator','golden','ivorytusk','rose'])assert.ok(fs.existsSync(path.join(__dirname,'../dist',R.TYPES[id].image)));
 for(const venue of ['fish-smell','big-tooth','dock-shop','gold-shop'])for(let slot=0;slot<=5;slot++){
  const scene=W.sceneFor(venue.endsWith('shop')?'shop':'tavern',slot,true,'haarsternort',null,venue);
  assert.ok(fs.existsSync(path.join(__dirname,'../dist',scene.image)),scene.image);
 }
 assert.ok(fs.existsSync(path.join(__dirname,'../dist/assets/badges/inspection.webp')));
 assert.equal(R.scoring([2,4,6],'inspection'),200);assert.equal(R.scoring([2,2,2,4,6],'inspection'),-1);assert.equal(R.scoring([1,2,3,4,5,6],'inspection'),1500);
 assert.equal(C.targetFor('cash',60),4500);
});

test('pre-completion city saves add missing residents, not reset old accounts or unique prizes; deliveries are paid and capped',()=>{
 const {w,p}=reach();w.accounts.raul.coins=17;w.accounts.raul.tokens=[];w.accounts.raul.token=null;p.tokens=['piratecompass'];w.haarShops=undefined;delete w.traderStock.zahir;delete w.traderDisplay.zahir;
 for(const id of ['katharina','leonora','kaspar','balthazar','zahir','casano'])delete w.accounts[id];
 W.ensureRegions(w);W.ensureSpecialBadges(w,p);
 assert.equal(w.accounts.raul.coins,17);assert.deepEqual(w.accounts.raul.tokens,[]);assert.ok(p.tokens.includes('piratecompass'));
 assert.ok(w.accounts.zahir);assert.ok(w.haarShops['gold-shop']);assert.equal(w.traderStock.zahir.ivorytusk,1);
 const merchant=w.accounts.katharina;merchant.coins=2000;w.haarShops['gold-shop'].navigator=0;
 w.day=7;W.rest(w,()=>0);assert.equal(w.economy.haarDeliveries['gold-shop'].day,8);
 const shipment=w.economy.haarDeliveries['gold-shop'];assert.ok(shipment.paid>0);assert.ok(w.haarShops['gold-shop'].navigator===1);
 assert.ok(Object.keys(shipment.items).filter(id=>W.HAAR_SHOPS['gold-shop'].rare.includes(id)).length<=1);
 assert.ok(Object.entries(w.haarShops['gold-shop']).every(([id,n])=>n<=W.HAAR_SHOPS['gold-shop'].shop[id].stock));
 const saved=JSON.parse(JSON.stringify(w));W.ensureRegions(saved);assert.deepEqual(saved.haarShops,w.haarShops);
});

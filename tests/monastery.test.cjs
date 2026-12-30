const {test}=require('node:test');
const assert=require('node:assert/strict');
const W=require('../dist/world.js');
const E=require('../dist/economy.js');
const R=require('../dist/rules.js');
const rng=()=>.5;
function farm(tokens=[]){
 const w=W.fresh(),p={coins:5000,owned:{bone:6},
  deck:Array(6).fill('bone'),tokens:[...tokens],token:null,drinks:{}};
 for(const dest of ['saltvik','haarsternort','valcaron','aureliuskloster']){
  W.travel(w,p,rng,null,dest);
  while(w.journey)W.advanceJourney(w,p,rng);
 }
 return {w,p};
}
function monastery(tokens=[]){
 const {w,p}=farm(tokens);
 W.travel(w,p,rng,null,'monastery');
 return {w,p};
}
test('monastery road uses existing short route fare and travel advances one day each way',()=>{
 const {w,p}=farm();
 assert.deepEqual(W.travelRoutes(w).find(r=>r.to==='monastery'),
  {to:'monastery',days:1,fare:15});
 const day=w.day,cash=p.coins;
 W.travel(w,p,rng,null,'monastery');
 assert.equal(w.day,day+1);assert.equal(p.coins,cash-15);
 assert.equal(w.journey,undefined);
 assert.equal(w.region,'monastery');
 assert.ok(W.discoveredRegions(w).includes('monastery'));
 W.travel(w,p,rng,null,'aureliuskloster');
 assert.equal(w.day,day+2);assert.equal(p.coins,cash-30);
 assert.equal(w.region,'aureliuskloster');
});
test('monastery NPC catalog and initial accounts use approved B loadouts',()=>{
 const {w}=monastery();
 const expected={
  benedict:[650,30,100,5,'calculated','divinity',['monastery','monastery','monastery','monastery','monastery','monastery']],
  agnes:[280,10,40,4,'calculated','piety',['shepherd','shepherd','shepherd','shepherd','monastery','monastery']],
  anselm:[220,10,30,4,'calculated',null,Array(6).fill('bone')],
  rupert:[120,5,20,2,'bold','courage',['bone','bone','bone','bone','lapis','lapis']],
  dietrich:[500,20,80,4,'steady','prudence',['mercenary','mercenary','mercenary','mercenary','balance','balance']],
  ambrosius:[400,10,40,4,'calculated','justice',['unfinished','unfinished','unfinished','unfinished','marble','marble']]
 };
 assert.equal(Object.keys(W.MONASTERY_NPCS).length,6);
 assert.equal(W.REGIONS.monastery.npcs.length,7);
 for(const [id,[coins,min,max,skill,style,token,deck]] of Object.entries(expected)){
  const n=W.ALL_NPCS[id],a=w.accounts[id];
  assert.deepEqual([a.coins,n.min,n.max,n.skill,n.style,a.token],[coins,min,max,skill,style,token],id);
  assert.deepEqual([...a.deck].sort(),[...deck].sort(),id);
  assert.deepEqual(n.preferredDrinks,['wine']);
  for(const d of deck)assert.ok(R.TYPES[d],d);
 }
});
test('Thomas shares one account and alternates without duplicate presence',()=>{
 const {w,p}=farm();
 const a=w.accounts.thomas,mem={lastMeeting:{day:w.day,region:'aureliuskloster'}};
 w.memories.thomas=mem;
 a.coins=987;a.tokens=['humility'];a.token='humility';
 W.travel(w,p,rng,null,'monastery');
 assert.equal(w.accounts.thomas,a);assert.equal(w.memories.thomas,mem);
 assert.equal(w.accounts.thomas.token,'humility');
 for(let day=1;day<=9;day++){
  w.day=day;
  assert.equal(W.presentHere(w,'thomas','aureliuskloster'),day%3===0);
  assert.equal(W.presentHere(w,'thomas','monastery'),day%3!==0);
 }
});
test('monastery store has exact stock and prices and unique badge is not stocked',()=>{
 const {w}=monastery(),catalog=W.shopCatalog(w);
 const expected={monastery:[8,35,3],applause:[3,120,1],
  temperance:[3,95,1],humility:[3,75,1],prudence:[3,130,1],
  piety:[3,180,1],justice:[3,150,1]};
 assert.deepEqual(Object.keys(catalog).sort(),Object.keys(expected).sort());
 for(const [id,[qty,price,restock]] of Object.entries(expected)){
  assert.deepEqual([w.stock[id],catalog[id].price,catalog[id].restock],[qty,price,restock],id);
  assert.equal((R.TYPES[id]||R.TOKENS[id]).price,price);
 }
 assert.equal(catalog.divinity,undefined);
});
test('monastery purchases credit Ambrosius, require shop, and survive save and revisit',()=>{
 let {w,p}=monastery();
 assert.throws(()=>W.buy(w,p,'prudence'));
 w.place='shop';const cash=p.coins,owner=w.accounts.ambrosius.coins;
 assert.equal(W.buy(w,p,'prudence'),130);
 assert.equal(p.coins,cash-130);assert.equal(w.accounts.ambrosius.coins,owner+130);
 assert.equal(w.stock.prudence,2);assert.ok(p.tokens.includes('prudence'));
 w.stock.piety=0;
 w=JSON.parse(JSON.stringify(w));
 W.ensureRegions(w);W.ensureEconomy(w);W.ensureSpecialBadges(w,p);
 assert.equal(w.stock.prudence,2);assert.equal(w.stock.piety,0);
 assert.equal(w.stock,w.stocks.monastery);
 w.place='village';W.travel(w,p,rng,null,'aureliuskloster');
 W.travel(w,p,rng,null,'monastery');
 // A scheduled supply delivery may replenish stock but never resets the shop.
 assert.ok(w.stock.piety<=1);
 assert.ok(w.stock.prudence<=3);
});
test('Sewers End sells wine only and credits Benedict',()=>{
 const {w,p}=monastery();w.place='tavern';
 assert.deepEqual(Object.keys(W.drinkCatalog(w)),['wine']);
 const owner=w.accounts.benedict.coins,cash=p.coins;
 const cost=W.buyDrink(w,p,'wine');
 assert.equal(w.accounts.benedict.coins,owner+cost);assert.equal(p.coins,cash-cost);
 assert.equal(W.drinkCount(p,'wine'),1);
 assert.throws(()=>W.buyDrink(w,p,'beer'));
});
test('divinity is offered at the monastery maximum, not recreated after transfer or preownership',()=>{
 let {w,p}=monastery();
 assert.equal(W.regionMaxStake(w),100);
 assert.deepEqual(W.specialOffer(w,'benedict',p),{mode:'special-badge',stake:100,badge:'divinity'});
 assert.equal(W.specialOffer(w,'benedict',{...p,coins:99}),null);
 w.accounts.benedict.tokens=[];w.accounts.benedict.token=null;p.tokens.push('divinity');
 w=JSON.parse(JSON.stringify(w));W.ensureRegions(w);W.ensureSpecialBadges(w,p);
 assert.equal(W.specialOffer(w,'benedict',p),null);
 assert.ok(!w.accounts.benedict.tokens.includes('divinity'));
 const already=monastery(['divinity']);
 assert.ok(!already.w.accounts.benedict.tokens.includes('divinity'));
 assert.equal(already.w.uniqueBadgeIntroduced.divinity,true);
});
test('Thomas receives exactly one daily income in both regions',()=>{
 const {w}=monastery(),a=w.accounts.thomas;
 for(let day=w.day+1;day<=w.day+3;day++){
  a.coins=100;
  E.advanceAureliuskloster(w,day,()=>.99,W.shopCatalog({...w,region:'aureliuskloster'}));
  E.advanceMonastery(w,day,()=>.99,W.MONASTERY_SHOP);
  assert.equal(a.coins,108,day);
  assert.equal(W.activityFor(w,'thomas').lastWork.day,day);
  E.advanceAureliuskloster(w,day,rng,{});
  E.advanceMonastery(w,day,rng,W.MONASTERY_SHOP);
  assert.equal(a.coins,108,day);
 }
});
test('monastery recovery purchases only stocked missing initial equipment and never unique badges',()=>{
 const {w}=monastery(),a=w.accounts.benedict,b=w.accounts.ambrosius;
 a.owned.monastery=5;a.deck[5]='bone';
 a.tokens=[];a.token=null;
 const ag=w.accounts.agnes;
 ag.owned.shepherd=3;ag.deck[0]='bone';
 const day=w.day+((2-w.day%4+4)%4||4);
 const qty=w.stock.monastery,owner=b.coins,acash=a.coins;
 E.advanceMonastery(w,day,()=>0,W.MONASTERY_SHOP);
 assert.equal(a.owned.monastery,6);assert.equal(w.stock.monastery,qty-1);
 assert.equal(a.coins,acash+18-8-35);
 assert.equal(b.coins,owner+12-5+35);
 assert.equal(ag.owned.shepherd,3);
 assert.ok(!a.tokens.includes('divinity'));
 assert.deepEqual(a.deck,Array(6).fill('monastery'));
});
test('monastery delivery pays cost for restock, and is idempotent',()=>{
 const {w}=monastery(),b=w.accounts.ambrosius;
 b.coins=1000;w.stock.monastery=0;w.stock.prudence=0;
 const day=w.day+(4-w.day%4);
 E.advanceMonastery(w,day,()=>0,W.MONASTERY_SHOP);
 assert.equal(w.stock.monastery,3);assert.equal(w.stock.prudence,1);
 assert.deepEqual(w.economy.lastMonasteryDelivery.items,{monastery:3,prudence:1});
 assert.equal(w.economy.lastMonasteryDelivery.paid,3*21+78);
 const cash=b.coins;
 assert.equal(E.advanceMonastery(w,day,()=>0,W.MONASTERY_SHOP),false);
 assert.equal(b.coins,cash);
});
test('monastery scene paths follow actual asset names and herb work does not fall back to wheat',()=>{
 const {w,p}=monastery();
 const phases=['morning','day','day','afternoon','evening','night'];
 for(let i=0;i<6;i++){
  assert.equal(W.sceneFor('village',i,false,'monastery').image,'assets/scenes/monastery-'+phases[i]+'.webp');
  assert.equal(W.sceneFor('shop',i,false,'monastery').image,'assets/scenes/offering-'+phases[i]+'.webp');
  assert.equal(W.sceneFor('tavern',i,false,'monastery').image,'assets/scenes/sewers-end.webp');
 }
 assert.equal(W.regionInfo(w).workPay,5);
 assert.equal(W.canWork(w),true);
 assert.equal(W.workJob(w).count,6);
 assert.equal(W.workJob(w).rerolls,3);
 assert.throws(()=>W.work(w,p)); // no direct-pay bypass
 W.beginWork(w,rng);
 assert.equal(w.activeWork.dice.length,6);
 assert.equal(w.activeWork.order.length,2);
});

test('divinity special match uses 10000 target and transfers the prize only once',()=>{
 const Core=require('../dist/core.js');
 const {w,p}=monastery();
 const rival=w.accounts.benedict;
 const offer=W.specialOffer(w,'benedict',p);
 const terms=Core.makeTerms(p,rival,offer.mode,offer.stake,R.TOKENS,false,offer);
 assert.equal(terms.target,10000);
 assert.equal(terms.badges.ai,'divinity');
 assert.equal(terms.stake,100);
 const before=p.coins;
 const loss=Core.settle(p,rival,terms,'ai');
 assert.equal(loss.coins,100);
 assert.equal(p.coins,before-100);
 assert.ok(rival.tokens.includes('divinity'));
 const fresh=Core.makeTerms(p,rival,offer.mode,offer.stake,R.TOKENS,false,offer);
 const win=Core.settle(p,rival,fresh,'player');
 assert.deepEqual(win.badges,['divinity']);
 assert.ok(p.tokens.includes('divinity'));
 assert.ok(!rival.tokens.includes('divinity'));
 assert.equal(rival.token,null);
 W.ensureSpecialBadges(w,p);
 assert.equal(W.specialOffer(w,'benedict',p),null);
 assert.throws(()=>Core.settle(p,rival,fresh,'player'));
});

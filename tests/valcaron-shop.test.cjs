
const {test}=require('node:test');
const assert=require('node:assert/strict');

const W=require('../dist/world.js');
const E=require('../dist/economy.js');
const R=require('../dist/rules.js');

const fixed=()=>.5;
const SHOP=W.VALCARON_SHOP;
const RARE=W.VALCARON_RARE_STOCK;

const EXPECTED={
 bone:[12,6,3],
 unfinished:[6,15,3],
 dollmaker:[6,35,2],
 marble:[6,65,2],
 painted:[6,65,1],
 balance:[6,75,2],
 lapis:[6,90,1],
 engraved:[6,100,1],
 luck:[2,48,1],
 novice:[2,65,1],
 retry:[1,70,1],
 smith:[1,90,1],
 temperance:[2,95,1],
 ascend:[2,100,1],
 descend:[2,110,1],
 initiative:[2,110,1],
 courage:[1,120,1],
 deception:[1,125,1],
 amplify:[1,150,1],
 harmony:[1,150,1],
 trinity:[1,180,1],
 inspection:[1,180,1]
};

function travelTo(w,p,dest){
 w.place='village';
 W.travel(w,p,fixed,null,dest);

 while(w.journey){
  W.advanceJourney(w,p,fixed);
 }

 assert.equal(w.region,dest);
}

function setup(){
 const w=W.fresh();
 const p={
  coins:10000,
  owned:{bone:6},
  deck:Array(6).fill('bone'),
  tokens:[],
  token:null
 };

 for(const dest of [
  'saltvik',
  'haarsternort',
  'valcaron'
 ]){
  travelTo(w,p,dest);
 }

 return {w,p};
}

function stock(w){
 return w.stocks.valcaron;
}

function beforeDelivery(w){
 while(w.day%4!==3){
  W.rest(w,fixed);
 }
}

function openShop(w){
 w.slot=1;
 w.place='shop';
 w.encounter=null;

 assert.equal(W.shopOpen(w),true);
}

function assertStock(w){
 for(const [id,item] of Object.entries(SHOP)){
  const n=stock(w)[id];

  assert.ok(Number.isInteger(n),id);
  assert.ok(n>=0,id);
  assert.ok(n<=item.stock,id);
 }

 for(const id of Object.keys(stock(w))){
  assert.ok(SHOP[id],id);
 }
}

// 1. Complete catalog

test('Valcaron shop has exactly 22 products and 74 initial units',()=>{
 const {w}=setup();

 assert.equal(Object.keys(SHOP).length,22);

 assert.equal(
  Object.values(SHOP).reduce(
   (sum,item)=>sum+item.stock,0
  ),
  74
 );

 for(const [id,[quantity,price,restock]] of
  Object.entries(EXPECTED)){

  const item=SHOP[id];

  assert.ok(item,id);
  assert.equal(item.stock,quantity,id);
  assert.equal(item.price,price,id);
  assert.equal(item.restock,restock,id);
  assert.equal(stock(w)[id],quantity,id);

  if(item.badge){
   assert.equal(R.TOKENS[id].kind,'general',id);
  }else{
   assert.ok(R.TYPES[id],id);
  }
 }

 assert.equal(
  Object.values(SHOP).filter(i=>i.badge).length,
  14
 );

 assert.deepEqual(
  [...RARE].sort(),
  ['amplify','trinity','harmony','inspection'].sort()
 );

 for(const id of ['painter','rod','libra']){
  assert.equal(SHOP[id],undefined,id);
 }
});

// 2. Real dice purchase

test('Valcaron dice purchase transfers money and ownership',()=>{
 const {w,p}=setup();
 openShop(w);

 const buyer=p.coins;
 const seller=w.accounts.eloise.coins;
 const quantity=stock(w).marble;
 const deck=[...p.deck];

 assert.equal(W.buy(w,p,'marble'),65);

 assert.equal(p.coins,buyer-65);
 assert.equal(w.accounts.eloise.coins,seller+65);
 assert.equal(stock(w).marble,quantity-1);
 assert.equal(p.owned.marble,1);
 assert.deepEqual(p.deck,deck);
});

// 3. Real badge purchase

test('Valcaron badge purchase transfers the correct item',()=>{
 const {w,p}=setup();
 openShop(w);

 const buyer=p.coins;
 const seller=w.accounts.eloise.coins;
 const quantity=stock(w).ascend;

 assert.equal(W.buy(w,p,'ascend'),100);

 assert.equal(p.coins,buyer-100);
 assert.equal(w.accounts.eloise.coins,seller+100);
 assert.equal(stock(w).ascend,quantity-1);
 assert.ok(p.tokens.includes('ascend'));
});

// 4. Invalid purchases

test('Valcaron shop rejects invalid purchases without mutation',()=>{
 const {w,p}=setup();
 openShop(w);

 stock(w).marble=0;
 p.coins=1;

 for(const id of [
  'marble',
  'engraved',
  'painter',
  'rod',
  'libra'
 ]){
  const before=JSON.stringify({w,p});

  assert.throws(()=>W.buy(w,p,id));
  assert.equal(JSON.stringify({w,p}),before,id);
 }
});

// 5. No early deliveries

test('Valcaron stock does not replenish before delivery day',()=>{
 const {w}=setup();

 while(w.day%4!==0){
  W.rest(w,fixed);
 }

 stock(w).marble=0;
 stock(w).bone=0;

 for(let i=0;i<3;i++){
  W.rest(w,fixed);

  assert.equal(stock(w).marble,0);
  assert.equal(stock(w).bone,0);
 }

 W.rest(w,fixed);

 assert.equal(w.day%4,0);
 assert.ok(stock(w).marble>0);
 assert.ok(stock(w).bone>0);
});

// 6. Paid delivery and item limits

test('Valcaron delivery respects quantity limits and wholesale costs',()=>{
 const {w}=setup();
 beforeDelivery(w);

 const owner=w.accounts.eloise;
 owner.coins=10000;

 for(const id of Object.keys(SHOP)){
  stock(w)[id]=0;
 }

 const before=owner.coins;

 W.rest(w,fixed);

 const delivery=w.economy.lastValcaronDelivery;

 assert.equal(delivery.day,w.day);

 let expectedPaid=0;

 for(const [id,item] of Object.entries(SHOP)){
  const quantity=stock(w)[id];

  if(RARE.includes(id)){
   assert.ok(quantity===0||quantity===1,id);
  }else{
   assert.equal(quantity,item.restock,id);
  }

  assert.equal(delivery.items[id]||0,quantity,id);

  expectedPaid+=quantity*Math.ceil(item.price*.6);
 }

 assert.equal(delivery.paid,expectedPaid);

 assert.equal(
  owner.coins,
  before+W.activityFor(w,'eloise').lastWork.net
   -expectedPaid
 );

 assertStock(w);
});

// 7. Rare stock limit

test('Valcaron delivery replenishes only one missing rare product',()=>{
 const {w}=setup();
 beforeDelivery(w);

 w.accounts.eloise.coins=10000;

 for(const id of RARE){
  stock(w)[id]=0;
 }

 W.rest(w,fixed);

 const delivered=RARE.filter(
  id=>stock(w)[id]>0
 );

 assert.equal(delivered.length,1);
 assert.equal(stock(w)[delivered[0]],1);

 assert.equal(
  Object.keys(w.economy.lastValcaronDelivery.items)
   .filter(id=>RARE.includes(id)).length,
  1
 );
});

// 8. Insufficient capital

test('Valcaron merchant cannot create stock without sufficient funds',()=>{
 const {w}=setup();
 beforeDelivery(w);

 w.accounts.eloise.coins=0;

 for(const id of Object.keys(SHOP)){
  stock(w)[id]=0;
 }

 W.rest(w,fixed);

 assert.equal(
  Object.values(stock(w)).reduce((s,n)=>s+n,0),
  0
 );

 assert.notEqual(
  w.economy.lastValcaronDelivery?.day,
  w.day
 );

 assert.ok(w.accounts.eloise.coins>=0);
});

// 9. Reserve protection

test('Valcaron delivery preserves the merchant working capital reserve',()=>{
 const {w}=setup();
 beforeDelivery(w);

 w.accounts.eloise.coins=50;

 for(const id of Object.keys(SHOP)){
  stock(w)[id]=0;
 }

 W.rest(w,fixed);

 const delivery=w.economy.lastValcaronDelivery;

 assert.equal(delivery.day,w.day);
 assert.ok(delivery.paid>0);
 assert.ok(w.accounts.eloise.coins>=30);

 assertStock(w);
});

// 10. Duplicate update protection

test('Valcaron delivery cannot run twice on the same day',()=>{
 const {w}=setup();
 beforeDelivery(w);

 stock(w).bone=0;
 W.rest(w,fixed);

 const before=JSON.stringify(w);

 assert.equal(
  E.advanceValcaron(w,w.day,fixed,SHOP,RARE),
  false
 );

 assert.equal(JSON.stringify(w),before);
});

// 11. Regional persistence

test('Valcaron shop stock persists and replenishes while away',()=>{
 const {w,p}=setup();

 stock(w).marble=0;
 stock(w).bone=0;

 w.accounts.eloise.coins=10000;

 travelTo(w,p,'haarsternort');

 while(w.day%4!==0){
  W.rest(w,fixed);
 }

 assert.ok(stock(w).marble>0);
 assert.ok(stock(w).bone>0);

 // Leave a deficit that cannot be completely
 // replenished during the three-day return journey.
 stock(w).marble=0;

 travelTo(w,p,'valcaron');

 assert.ok(stock(w).marble<SHOP.marble.stock);
 assertStock(w);
});

// 12. Long-term economy

test('Valcaron shop remains valid across 720 simulated world days',()=>{
 const {w,p}=setup();

 const residents=[
  'gaston',
  'paul',
  'marcel',
  'colette',
  'remi',
  'bastien',
  'eloise'
 ];

 let seed=20261226;

 const rng=()=>(
  (seed=(Math.imul(seed,1664525)+1013904223)>>>0)
   /2**32
 );

 let deliveries=0;
 let purchases=0;
 let npcPurchases=0;
 let ownShopWithdrawals=0;
 let npcRevenue=0;

 while(w.day<720){
  const previousDay=w.day;

  // Simulate actual player purchases.
  openShop(w);

  const candidates=Object.keys(SHOP).filter(
   id=>stock(w)[id]>0&&p.coins>=SHOP[id].price
  );

  if(candidates.length&&rng()<.5){
   const id=candidates[
    Math.floor(rng()*candidates.length)
   ];

   W.buy(w,p,id);
   purchases++;
  }

  const before={...stock(w)};

  const coinsBefore=Object.fromEntries(
   residents.map(id=>[id,w.accounts[id].coins])
  );

  const playerBefore=JSON.stringify(p);

  W.rest(w,rng);

  assert.equal(w.day,previousDay+1);
  assertStock(w);

  const delivery=w.economy.lastValcaronDelivery;

  const delivered=delivery?.day===w.day
   ?delivery.items
   :{};

  const sold={};
  const spending={};

  let revenue=0;
  let paid=0;
  let rareCount=0;

  // Validate all NPC transactions.
  for(const id of residents){
   const activity=W.activityFor(w,id);
   const purchase=activity.lastPurchase;

   spending[id]=0;

   if(purchase?.day!==w.day)continue;

   assert.equal(w.day%4,2,id);

   const item=SHOP[purchase.id];

   assert.ok(item,id);

   assert.equal(
    purchase.kind,
    item.badge?'badge':'dice',
    id
   );

   sold[purchase.id]=(sold[purchase.id]||0)+1;

   npcPurchases++;

   if(id==='eloise'){
    assert.equal(purchase.source,'ownShop');
    assert.equal(purchase.price,0);

    ownShopWithdrawals++;
   }else{
    assert.equal(purchase.source,'shop');
    assert.equal(purchase.price,item.price);

    spending[id]=purchase.price;
    revenue+=purchase.price;
   }
  }

  npcRevenue+=revenue;

  // Validate delivery quantities and exact stock accounting.
  for(const [id,item] of Object.entries(SHOP)){

   const incoming=delivered[id]||0;
   const outgoing=sold[id]||0;

   assert.ok(Number.isInteger(incoming),id);
   assert.ok(incoming>=0,id);
   assert.ok(incoming<=item.restock,id);

   if(incoming>0){
    assert.equal(w.day%4,0,id);
   }

   if(incoming>0&&RARE.includes(id)){
    rareCount++;
   }

   assert.ok(outgoing<=before[id]+incoming,id);

   assert.equal(
    stock(w)[id],
    before[id]+incoming-outgoing,
    id+' stock balance'
   );

   paid+=incoming*Math.ceil(item.price*.6);
  }

  assert.ok(rareCount<=1);

  if(delivery?.day===w.day){
   deliveries++;

   assert.ok(paid>0);
   assert.equal(delivery.paid,paid);
   assert.ok(w.accounts.eloise.coins>=30);
  }else{
   assert.equal(paid,0);
  }

  // Validate each resident's exact money balance.
  for(const id of residents){
   const a=w.accounts[id];
   const work=W.activityFor(w,id).lastWork;

   assert.equal(work.day,w.day,id);

   const expected=
    coinsBefore[id]
    +work.net
    -spending[id]
    +(id==='eloise'?revenue-paid:0);

   assert.equal(a.coins,expected,id+' money balance');

   assert.ok(a.coins>=0,id);
   assert.ok(Number.isInteger(a.coins),id);
  }

  // Off-screen trade cannot affect the player's assets.
  assert.equal(JSON.stringify(p),playerBefore);

  assert.equal(w.economy.valcaronUpdatedDay,w.day);
 }

 assert.ok(deliveries>0);
 assert.ok(purchases>0);
 assert.ok(npcPurchases>0);
 assert.ok(npcRevenue>0);

 console.log(
  'Valcaron shop simulation:',
  {
   day:w.day,
   deliveries,
   playerPurchases:purchases,
   npcPurchases,
   ownShopWithdrawals,
   npcRevenue
  }
 );
});
test('Valcaron residents recover lost equipment through real purchases',()=>{
 const {w,p}=setup();

 while(w.day%4!==1){
  W.rest(w,()=>.9999);
 }

 const g=w.accounts.gaston;
 const m=w.accounts.marcel;
 const r=w.accounts.remi;
 const e=w.accounts.eloise;

 for(const a of [g,m,r,e]){
  a.coins=400;
 }

 g.owned.marble=5;
 m.tokens=m.tokens.filter(t=>t!=='temperance');
 r.tokens=r.tokens.filter(t=>t!=='courage');
 e.owned.balance=1;

 const expected=[
  ['gaston','marble','dice',65],
  ['marcel','temperance','badge',95],
  ['remi','courage','badge',120],
  ['eloise','balance','dice',0]
 ];

 for(const [,item] of expected){
  stock(w)[item]=SHOP[item].stock;
 }

 const before={...stock(w)};

 const coinsBefore=Object.fromEntries(
  expected.map(([id])=>[
   id,w.accounts[id].coins
  ])
 );

 const playerBefore=JSON.stringify(p);

 W.rest(w,fixed);

 assert.equal(w.day%4,2);

 for(const [id,item,kind,price] of expected){

  assert.deepEqual(
   W.activityFor(w,id).lastPurchase,
   {
    day:w.day,
    kind,
    id:item,
    source:id==='eloise'?'ownShop':'shop',
    price
   },
   id
  );

  assert.equal(stock(w)[item],before[item]-1,item);

  assert.equal(
   w.accounts[id].coins,
   coinsBefore[id]
    +W.activityFor(w,id).lastWork.net
    -price
    +(id==='eloise'?280:0),
   id
  );
 }

 assert.equal(g.owned.marble,6);
 assert.equal(g.deck.filter(t=>t==='marble').length,6);

 assert.ok(m.tokens.includes('temperance'));
 assert.equal(m.token,'temperance');

 assert.ok(r.tokens.includes('courage'));
 assert.equal(r.token,'courage');

 assert.equal(e.owned.balance,2);
 assert.equal(e.token,'libra');

 assert.equal(JSON.stringify(p),playerBefore);
});
test('Valcaron equipment recovery requires available stock and sufficient funds',()=>{
 const {w}=setup();

 while(w.day%4!==1){
  W.rest(w,()=>.9999);
 }

 const g=w.accounts.gaston;
 const m=w.accounts.marcel;

 g.coins=1000;
 g.owned.marble=5;
 stock(w).marble=0;

 m.coins=0;
 m.tokens=m.tokens.filter(t=>t!=='temperance');
 stock(w).temperance=SHOP.temperance.stock;

 const badgeStock=stock(w).temperance;

 W.rest(w,fixed);

 assert.equal(w.day%4,2);

 assert.equal(g.owned.marble,5);
 assert.equal(stock(w).marble,0);

 assert.equal(
  g.deck.filter(t=>t==='marble').length,
  5
 );

 assert.ok(!m.tokens.includes('temperance'));
 assert.equal(m.token,null);

 assert.equal(stock(w).temperance,badgeStock);

 for(const id of ['gaston','marcel']){
  assert.notEqual(
   W.activityFor(w,id).lastPurchase?.day,
   w.day,
   id
  );
 }
});
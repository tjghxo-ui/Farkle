const {test}=require('node:test'),assert=require('node:assert/strict');
const W=require('../dist/world.js'),E=require('../dist/economy.js'),R=require('../dist/rules.js'),C=require('../dist/core.js'),D=require('../dist/dialogue.js');
const fixed=()=>.5;
const day=(w,n)=>{while(w.day<n)W.rest(w,fixed);};
const player=()=>({coins:100,owned:{bone:6,ember:1},deck:['ember',...Array(5).fill('bone')],tokens:['luck'],token:'luck'});
test('daily income belongs to each NPC, is charged upkeep, and cannot be applied twice',()=>{
 const w=W.fresh(),p=player(),before=JSON.stringify(p),coins=Object.fromEntries(Object.entries(w.accounts).map(([id,a])=>[id,a.coins]));
 W.rest(w,fixed);assert.equal(w.day,2);
 for(const [id,a] of Object.entries(w.accounts)){
  const work=W.activityFor(w,id).lastWork,policy=E.PEOPLE[id];
  assert.equal(work.day,2);assert.ok(work.gross>=policy.income[0]&&work.gross<=policy.income[1]);
  assert.equal(work.net,work.gross-work.expense);assert.equal(a.coins,coins[id]+work.net);
 }
 assert.equal(JSON.stringify(p),before);
 const state=JSON.stringify(w);assert.equal(E.advance(w,w.day,W.SHOP,fixed),false);assert.equal(JSON.stringify(w),state);
});
test('local NPC purchase transfers the exact amount and real shared stock; delivery replenishes only shortages',()=>{
 const w=W.fresh();day(w,2);
 const buyer=w.accounts.oswin.coins,seller=w.accounts.marta.coins;
 W.rest(w,fixed);const purchase=W.activityFor(w,'oswin').lastPurchase;
 assert.deepEqual(purchase,{day:3,kind:'dice',id:'farmer',source:'shop',price:24});
 assert.equal(w.accounts.oswin.coins,buyer+W.activityFor(w,'oswin').lastWork.net-24);
 assert.equal(w.accounts.marta.coins,seller+W.activityFor(w,'marta').lastWork.net+24);
 assert.equal(w.stock.farmer,1);assert.equal(w.accounts.oswin.owned.farmer,1);assert.ok(w.accounts.oswin.deck.includes('farmer'));
 const afterSale=w.accounts.marta.coins;
 W.rest(w,fixed);
 assert.deepEqual(w.economy.lastDelivery,{day:4,items:{farmer:1},paid:15});
 assert.equal(w.accounts.marta.coins,afterSale+W.activityFor(w,'marta').lastWork.net-15);
 assert.equal(w.stock.farmer,2);
 assert.equal(Object.values(w.economy.people).filter(r=>r.lastPurchase?.day===4).length,0);
});
test('merchant with insufficient working capital does not manufacture new shop stock',()=>{
 const w=W.fresh();day(w,3);w.accounts.marta.coins=0;w.stock.farmer=0;w.stock.luck=0;w.stock.wood=0;
 W.rest(w,fixed);assert.equal(w.day,4);assert.equal(w.stock.farmer,0);assert.equal(w.stock.wood,0);assert.equal(w.stock.luck,0);
 assert.equal(w.economy.lastDelivery,null);assert.ok(w.accounts.marta.coins>=0);
});
test('Marta transfers her own stock to personal gear without fictitious self-payment',()=>{
 const w=W.fresh();day(w,12);
 const before=w.accounts.marta.coins,stock=w.stock.farmer,owned=w.accounts.marta.owned.farmer;
 W.rest(w,fixed);const p=W.activityFor(w,'marta').lastPurchase;
 assert.equal(p.day,13);assert.equal(p.source,'ownShop');assert.equal(p.price,0);
 assert.equal(w.accounts.marta.coins,before+W.activityFor(w,'marta').lastWork.net);
 assert.equal(w.stock.farmer,stock-1);assert.equal(w.accounts.marta.owned.farmer,owned+1);
});
test('travelling trader is absent for one day, leaving five distinct encounters, and returns with a paid new item',()=>{
 const w=W.fresh();day(w,6);assert.equal(W.isPresent(w,'felix'),false);
 assert.deepEqual(W.activityFor(w,'felix').lastTrip,{departDay:6,returnDay:7});
 const ids=[];for(let i=0;i<5;i++){const e=W.meet(w,()=>.99999);ids.push(e.npcId);W.decline(w);}
 assert.equal(new Set(ids).size,5);assert.ok(!ids.includes('felix'));
 const before=w.accounts.felix.coins,stock={...w.stock};
 W.rest(w,fixed);assert.equal(W.isPresent(w,'felix'),true);
 const p=W.activityFor(w,'felix').lastPurchase;
 assert.equal(p.day,7);assert.equal(p.source,'travel');assert.equal(p.price,R.TYPES[p.id].price);
 assert.equal(w.accounts.felix.coins,before+W.activityFor(w,'felix').lastWork.net-p.price);
 assert.ok(w.accounts.felix.deck.includes(p.id));
 // Local trade can also happen on return day, but the outside acquisition
 // itself never consumes or adds that outside item to the village stock.
 assert.ok(!Object.hasOwn(stock,p.id));assert.ok(!Object.hasOwn(w.stock,p.id));
 assert.equal(W.meet(w,()=>.9999).npcId,'felix');
 assert.ok(D.greeting(w,'felix',player(),[{mode:'cash',stake:10}]).includes(R.TYPES[p.id].name));
});
test('a player who won all of Felix’s special dice keeps them; his later gear is newly purchased without erasing claims',()=>{
 const w=W.fresh(),p=player();W.meet(w,()=>.99999);W.start(w);
 const a=w.accounts.felix,terms=C.makeTerms(p,a,'dice-all',0,R.TOKENS,true);
 const result=C.settle(p,a,terms,'player');W.finish(w,{winner:'player',mode:'dice-all',result});
 assert.equal(C.special(a.deck).length,0);assert.equal(W.memoryFor(w,'felix').claims.length,3);
 const own=JSON.stringify(p);
 day(w,7);assert.equal(JSON.stringify(p),own);assert.equal(W.memoryFor(w,'felix').claims.length,3);
 assert.ok(C.special(a.deck).length>0);assert.equal(W.activityFor(w,'felix').lastPurchase.source,'travel');
});
test('a won reserve die becomes equipped the following day and six copies of one type remain valid',()=>{
 const w=W.fresh(),p=player(),a=w.accounts.oswin;
 a.owned.farmer=1;a.deck[0]='farmer';W.meet(w,()=>0);W.start(w);
 const terms=C.makeTerms(p,a,'dice',0,R.TOKENS),result=C.settle(p,a,terms,'ai','ember');
 W.finish(w,{winner:'ai',mode:'dice',result});assert.ok(!a.deck.includes('ember'));assert.equal(a.owned.ember,1);
 W.rest(w,fixed);assert.ok(a.deck.includes('ember'));
 const t=w.accounts.toby;t.owned.farmer=6;W.rest(w,fixed);assert.equal(t.deck.filter(x=>x==='farmer').length,6);
});
test('new purchase dialogue mentions an actual equipped item once per reunion, never an old purchase after a new encounter',()=>{
 const w=W.fresh(),p=player(),offers=[{mode:'cash',stake:5}];
 W.meet(w,()=>0);W.decline(w);day(w,3);
 assert.match(D.greeting(w,'oswin',p,offers),/농부의 주사위/);
 W.meet(w,()=>0);W.decline(w);day(w,4);
 assert.doesNotMatch(D.greeting(w,'oswin',p,offers),/농부의 주사위/);
});
test('a legacy day with no economy starts current day and never retroactively accrues money or trips',()=>{
 const w=W.fresh();delete w.economy;w.day=19;w.accounts.oswin.coins=3;w.stock.farmer=0;
 W.ensureEconomy(w);assert.equal(w.economy.updatedDay,19);assert.equal(w.accounts.oswin.coins,3);assert.equal(w.stock.farmer,0);
 assert.equal(W.activityFor(w,'oswin').lastWork,null);assert.equal(W.activityFor(w,'felix').lastTrip,null);
 W.rest(w,fixed);assert.equal(w.day,20);assert.equal(w.accounts.oswin.coins,3+W.activityFor(w,'oswin').lastWork.net);
 assert.equal(w.stock.farmer,1);assert.equal(w.economy.updatedDay,20);
});
test('one year of deterministic daily activity keeps cash, gear and stock bounded even without matches',()=>{
 const w=W.fresh();let seed=94017;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 for(let i=0;i<365;i++){
  W.rest(w,rng);
  for(const [id,a] of Object.entries(w.accounts)){
   assert.ok(Number.isInteger(a.coins)&&a.coins>=0&&a.coins<1200,id);
   assert.equal(a.deck.length,6);
   for(const [die,n] of Object.entries(C.counts(a.deck)))assert.ok(R.TYPES[die]&&(a.owned[die]||0)>=n,id+' '+die);
   if(a.token)assert.ok(a.tokens.includes(a.token));
   assert.ok(Object.entries(a.owned).filter(([k])=>k!=='bone').reduce((s,[k,n])=>s+n,0)<=E.PEOPLE[id].dice+(id==='felix'?1:0));
  }
  for(const [item,n] of Object.entries(w.stock))assert.ok(Number.isInteger(n)&&n>=0&&n<=W.SHOP[item].stock,item);
  assert.equal(w.economy.updatedDay,w.day);
 }
 assert.ok(JSON.stringify(w.economy).length<8000);
});

test('Felix restocks actual merchandise with his own money even before Saltvik is unlocked',()=>{
 const w=W.fresh();day(w,3);
 const a=w.accounts.felix,before=a.coins,gear=[...a.deck],stock={...w.traderStock.felix};
 W.rest(w,fixed);
 const delivery=w.economy.traderDeliveries.felix;
 assert.equal(delivery.day,4);assert.equal(w.visitedSaltvik,undefined);
 assert.ok(!stock[delivery.item]);assert.equal(w.traderStock.felix[delivery.item],1);
 assert.equal(a.coins,before+W.activityFor(w,'felix').lastWork.net-delivery.paid);
 assert.deepEqual(a.deck,gear);assert.ok(w.traderDisplay.felix.includes(delivery.item));
 assert.ok(w.traderDisplay.felix.length<=3);
 const saved=JSON.stringify(w);assert.equal(E.advanceTraders(w,w.day,{},fixed),false);assert.equal(JSON.stringify(w),saved);
 day(w,7);assert.ok(w.traderDisplay.felix.length<=3);
 assert.equal(w.economy.traderDeliveries.felix.day,4);
 assert.equal(w.traderStock.felix[delivery.item],1);
});

test('Felix cannot manufacture fresh merchandise if his trading capital is insufficient',()=>{
 const w=W.fresh();day(w,3);w.accounts.felix.coins=0;w.traderStock.felix.farmer=0;
 W.rest(w,fixed);
 assert.equal(w.economy.traderDeliveries,undefined);
 assert.ok(!w.traderStock.felix.farmer);
 assert.ok(!w.traderDisplay.felix.includes('farmer'));
 assert.equal(w.traderStock.felix.oldwood,1);
});

const VALCARON_GEAR={
 gaston:{
  dice:{marble:6},
  badge:'rod'
 },
 paul:{
  dice:{bone:5,painter:1},
  badge:null
 },
 marcel:{
  dice:{bone:6},
  badge:'temperance'
 },
 colette:{
  dice:{bone:6},
  badge:null
 },
 remi:{
  dice:{bone:4,balance:2},
  badge:'courage'
 },
 bastien:{
  dice:{bone:3,dollmaker:3},
  badge:null
 },
 eloise:{
  dice:{balance:2,engraved:2,lapis:2},
  badge:'libra'
 }
};

function valcaronEconomyWorld(){
 const w=W.fresh(),p=player();
 p.coins=1000;

 for(const dest of ['saltvik','haarsternort','valcaron']){
  w.place='village';
  W.travel(w,p,fixed,null,dest);

  while(w.journey){
   W.advanceJourney(w,p,fixed);
  }

  assert.equal(w.region,dest);
 }

 return {w,p};
}

function assertValcaronGear(w){
 for(const [id,expected] of Object.entries(VALCARON_GEAR)){
  const a=w.accounts[id];

  assert.equal(a.deck.length,6,id);
  assert.deepEqual(C.counts(a.deck),expected.dice,id);
  assert.equal(a.token,expected.badge,id);

  for(const [type,n] of Object.entries(C.counts(a.deck))){
   assert.ok((a.owned[type]||0)>=n,id+' '+type);
  }

  if(a.token){
   assert.ok(a.tokens.includes(a.token),id);
  }
 }
}

test('Valcaron residents start with their intended dice and badges',()=>{
 const {w}=valcaronEconomyWorld();

 assert.equal(w.valcaronLoadoutVersion,1);
 assertValcaronGear(w);
});

test('Valcaron residents receive individual daily income and pay upkeep',()=>{
 const {w,p}=valcaronEconomyWorld();
 const savedPlayer=JSON.stringify(p);

 const before=Object.fromEntries(
  Object.keys(VALCARON_GEAR).map(id=>[
   id,w.accounts[id].coins
  ])
 );

 W.rest(w,fixed);

 for(const id of Object.keys(VALCARON_GEAR)){
  const work=W.activityFor(w,id).lastWork;
  const policy=E.PEOPLE[id];

  assert.equal(work.day,w.day,id);
  assert.ok(work.gross>=policy.income[0],id);
  assert.ok(work.gross<=policy.income[1],id);
  assert.equal(work.net,work.gross-work.expense,id);
  assert.equal(w.accounts[id].coins,before[id]+work.net,id);
 }

 assert.equal(JSON.stringify(p),savedPlayer);
 assertValcaronGear(w);
});

test('Valcaron daily economy cannot advance twice on the same day',()=>{
 const {w}=valcaronEconomyWorld();

 W.rest(w,fixed);

 const before=JSON.stringify(w);

 assert.equal(E.advanceValcaron(w,w.day,fixed),false);
 assert.equal(JSON.stringify(w),before);
});

test('Gaston replaces a lost marble die with a basic die without recreating ownership',()=>{
 const {w}=valcaronEconomyWorld();
 const a=w.accounts.gaston;

 a.owned.marble--;

 W.rest(w,fixed);

 assert.equal(a.owned.marble,5);
 assert.deepEqual(C.counts(a.deck),{
  marble:5,
  bone:1
 });

 assert.equal(a.token,'rod');

 W.rest(w,fixed);

 assert.equal(a.owned.marble,5);
 assert.deepEqual(C.counts(a.deck),{
  marble:5,
  bone:1
 });
});

test('Paul preserves his existing deck when acquiring another special die',()=>{
 const {w}=valcaronEconomyWorld();
 const a=w.accounts.paul;
 const before=[...a.deck];

 a.owned.lapis=1;

 W.rest(w,fixed);

 assert.equal(a.owned.lapis,1);
 assert.deepEqual(a.deck,before);
 assert.equal(a.token,null);
});

test('Eloise preserves her balanced three-type deck across daily updates',()=>{
 const {w}=valcaronEconomyWorld();
 const a=w.accounts.eloise;
 const before=[...a.deck];

 for(let i=0;i<30;i++){
  W.rest(w,fixed);

  assert.deepEqual(a.deck,before);
  assert.equal(a.token,'libra');
 }

 assert.deepEqual(C.counts(a.deck),{
  balance:2,
  engraved:2,
  lapis:2
 });
});

test('Valcaron ordinary badges are not recreated without a real purchase',()=>{
 const {w}=valcaronEconomyWorld();

 for(const [id,badge] of [
  ['marcel','temperance'],
  ['remi','courage']
 ]){
  const a=w.accounts[id];

  a.tokens=a.tokens.filter(t=>t!==badge);
 }

 for(let i=0;i<10;i++){
  W.rest(w,()=>.9999);
  W.ensureValcaronLoadouts(w);
 }

 assert.ok(!w.accounts.marcel.tokens.includes('temperance'));
 assert.equal(w.accounts.marcel.token,null);

 assert.ok(!w.accounts.remi.tokens.includes('courage'));
 assert.equal(w.accounts.remi.token,null);
});

test('Valcaron unique badges are not recreated after ownership is lost',()=>{
 const {w,p}=valcaronEconomyWorld();

 for(const [id,badge] of [
  ['gaston','rod'],
  ['eloise','libra']
 ]){
  const a=w.accounts[id];

  a.tokens=a.tokens.filter(t=>t!==badge);
  p.tokens.push(badge);
 }

 for(let i=0;i<10;i++){
  W.rest(w,fixed);
  W.ensureSpecialBadges(w,p);
  W.ensureValcaronLoadouts(w);
 }

 for(const [id,badge] of [
  ['gaston','rod'],
  ['eloise','libra']
 ]){
  assert.ok(!w.accounts[id].tokens.includes(badge));
  assert.equal(w.accounts[id].token,null);
  assert.equal(p.tokens.filter(t=>t===badge).length,1);
 }
});

test('Valcaron unique badge owners prioritize their unique badge',()=>{
 const {w}=valcaronEconomyWorld();

 for(const id of ['gaston','eloise']){
  const a=w.accounts[id];

  a.tokens.push('luck');
  a.token='luck';
 }

 W.rest(w,fixed);

 assert.equal(w.accounts.gaston.token,'rod');
 assert.equal(w.accounts.eloise.token,'libra');

 assert.ok(w.accounts.gaston.tokens.includes('luck'));
 assert.ok(w.accounts.eloise.tokens.includes('luck'));
});

test('720 world days preserve Valcaron equipment and bounded finances without matches',()=>{
 const {w,p}=valcaronEconomyWorld();
 const savedPlayer=JSON.stringify(p);

 const maxChanges={
  gaston:0,
  paul:1,
  marcel:1,
  colette:2,
  remi:3,
  bastien:1,
  eloise:3
 };

 let seed=20261226;

 const rng=()=>(
  (seed=(Math.imul(seed,1664525)+1013904223)>>>0)
   /2**32
 );

 let purchases=0;

 while(w.day<720){

  const before=Object.fromEntries(
   Object.keys(VALCARON_GEAR).map(id=>[
    id,{
     owned:{...w.accounts[id].owned},
     tokens:[...w.accounts[id].tokens]
    }
   ])
  );

  W.rest(w,rng);

  for(const [id,initial] of Object.entries(VALCARON_GEAR)){
   const a=w.accounts[id];
   const activity=W.activityFor(w,id);

   assert.ok(Number.isInteger(a.coins),id);
   assert.ok(a.coins>=0,id);
   assert.ok(a.coins<1500,id);

   assert.equal(activity.lastWork.day,w.day,id);

   // Every equipped die must actually be owned.
   assert.equal(a.deck.length,6,id);

   const equipped=C.counts(a.deck);

   for(const [type,n] of Object.entries(equipped)){
    assert.ok(R.TYPES[type],id+' '+type);
    assert.ok((a.owned[type]||0)>=n,id+' '+type);
   }

   // Character-specific equipment change limits.
   let matched=0;

   for(const [type,n] of Object.entries(initial.dice)){
    matched+=Math.min(n,equipped[type]||0);
   }

   assert.ok(
    6-matched<=maxChanges[id],
    id+' loadout change limit'
   );

   // Initial badges cannot disappear without a match.
   if(initial.badge){
    assert.ok(a.tokens.includes(initial.badge),id);
   }

   // Equipped badges must be owned.
   if(a.token){
    assert.ok(a.tokens.includes(a.token),id);
    assert.ok(R.TOKENS[a.token],id);
   }

   // Unique badges retain priority.
   if(id==='gaston'){
    assert.equal(a.token,'rod');
   }

   if(id==='eloise'){
    assert.equal(a.token,'libra');
   }

   // Ownership can only increase through a real purchase.
   const expectedOwned={...before[id].owned};
   const expectedTokens=[...before[id].tokens];

   const purchase=activity.lastPurchase;

   if(purchase?.day===w.day){
    purchases++;

    assert.equal(w.day%4,2,id);
    assert.ok(W.VALCARON_SHOP[purchase.id],id);

    if(purchase.kind==='dice'){
     expectedOwned[purchase.id]=
      (expectedOwned[purchase.id]||0)+1;
    }else{
     assert.equal(purchase.kind,'badge');
     expectedTokens.push(purchase.id);
    }
   }

   assert.deepEqual(a.owned,expectedOwned,id);

   assert.deepEqual(
    [...a.tokens].sort(),
    expectedTokens.sort(),
    id
   );

   assert.equal(
    new Set(a.tokens).size,
    a.tokens.length,
    id
   );
  }

  assert.equal(w.economy.valcaronUpdatedDay,w.day);
  assert.equal(w.valcaronLoadoutVersion,1);
 }

 assert.ok(purchases>0);
 assert.equal(JSON.stringify(p),savedPlayer);

 console.log(
  'Valcaron NPC economy:',
  {day:w.day,purchases}
 );
});
const FARM_GEAR={
  otto:{
    dice:{bone:6},
    badge:'humility',
    maxChanges:2
  },
  fritz:{
    dice:{bone:4,grapevine:2},
    badge:'applause',
    maxChanges:3
  },
  traube:{
    dice:{bone:3,barrel:3},
    badge:'courage',
    maxChanges:3
  },
  kunz:{
    dice:{bone:6},
    badge:null,
    maxChanges:2
  },
  thomas:{
    dice:{bone:4,monastery:2},
    badge:'temperance',
    maxChanges:1
  }
};

function farmEconomyWorld(){
  const {w,p}=valcaronEconomyWorld();

  w.place='village';

  W.travel(w,p,fixed,null,'aureliuskloster');

  while(w.journey){
    W.advanceJourney(w,p,fixed);
  }

  assert.equal(w.region,'aureliuskloster');

  return {w,p};
}

function farmStock(w){
  return w.stocks.aureliuskloster;
}

function farmSpecialCount(a){
  return Object.entries(a.owned)
    .filter(([id])=>id!=='bone')
    .reduce((sum,[id,n])=>sum+n,0);
}
test('Aureliuskloster residents start with intended equipment',()=>{
  const {w}=farmEconomyWorld();

  for(const [id,expected] of Object.entries(FARM_GEAR)){
    const a=w.accounts[id];

    assert.equal(a.deck.length,6,id);
    assert.deepEqual(C.counts(a.deck),expected.dice,id);
    assert.equal(a.token,expected.badge,id);

    for(const [type,n] of Object.entries(expected.dice)){
      assert.ok((a.owned[type]||0)>=n,id);
    }
  }
});


test('Aureliuskloster residents receive daily income and pay upkeep',()=>{
  const {w,p}=farmEconomyWorld();

  const savedPlayer=JSON.stringify(p);

  while([0,2].includes((w.day+1)%4)){
    W.rest(w,fixed);
  }

  const before=Object.fromEntries(
    Object.keys(FARM_GEAR).map(id=>[
      id,w.accounts[id].coins
    ])
  );

  W.rest(w,fixed);

  for(const id of Object.keys(FARM_GEAR)){
    const a=w.accounts[id];
    const work=W.activityFor(w,id).lastWork;
    const policy=E.PEOPLE[id];

    assert.equal(work.day,w.day,id);
    assert.ok(work.gross>=policy.income[0],id);
    assert.ok(work.gross<=policy.income[1],id);
    assert.equal(work.net,work.gross-work.expense,id);
    assert.equal(a.coins,before[id]+work.net,id);
  }

  assert.equal(JSON.stringify(p),savedPlayer);
});


test('Aureliuskloster economy cannot advance twice on the same day',()=>{
  const {w}=farmEconomyWorld();

  W.rest(w,fixed);

  const before=JSON.stringify(w);

  assert.equal(
    E.advanceAureliuskloster(
      w,w.day,fixed,W.REGIONS.aureliuskloster.shop
    ),
    false
  );

  assert.equal(JSON.stringify(w),before);
});
test('Fritz pays for real shop deliveries',()=>{
  const {w}=farmEconomyWorld();
  const shop=W.REGIONS.aureliuskloster.shop;

  while((w.day+1)%4!==0){
    W.rest(w,fixed);
  }

  const a=w.accounts.fritz;
  a.coins=1000;

  for(const [id,item] of Object.entries(shop)){
    farmStock(w)[id]=item.stock;
  }

  farmStock(w).grapevine=0;

  const before=a.coins;

  W.rest(w,fixed);

  const delivery=w.economy.lastAureliusklosterDelivery;
  const work=W.activityFor(w,'fritz').lastWork;

  assert.equal(delivery.day,w.day);
  assert.equal(delivery.items.grapevine,2);
  assert.equal(delivery.paid,36);

  assert.equal(farmStock(w).grapevine,2);

  assert.equal(
    a.coins,
    before+work.net-delivery.paid
  );
});


test('Fritz cannot restock without sufficient capital',()=>{
  const {w}=farmEconomyWorld();

  while((w.day+1)%4!==0){
    W.rest(w,fixed);
  }

  w.accounts.fritz.coins=0;

  for(const id of Object.keys(farmStock(w))){
    farmStock(w)[id]=0;
  }

  W.rest(w,()=>0);

  for(const n of Object.values(farmStock(w))){
    assert.equal(n,0);
  }

  assert.ok(w.accounts.fritz.coins>=0);
});
test('Lost Aureliuskloster equipment is not restored for free',()=>{
  const {w}=farmEconomyWorld();
  const a=w.accounts.fritz;

  a.owned.grapevine--;

  a.tokens=a.tokens.filter(id=>id!=='applause');

  for(let i=0;i<10;i++){
    for(const id of Object.keys(farmStock(w))){
      farmStock(w)[id]=0;
    }

    w.accounts.fritz.coins=0;

    W.rest(w,()=>.9999);

    assert.equal(a.owned.grapevine,1);
    assert.ok(!a.tokens.includes('applause'));

    assert.equal(a.deck.length,6);

    for(const [id,n] of Object.entries(C.counts(a.deck))){
      assert.ok((a.owned[id]||0)>=n);
    }

    if(a.token){
      assert.ok(a.tokens.includes(a.token));
    }
  }
});


test('Grape moonshine is purchased at the barn and used for invitations',()=>{
  const {w,p}=farmEconomyWorld();

  w.place='shop';
  w.slot=0;

  const before=p.coins;
  const seller=w.accounts.fritz.coins;
  const stock=farmStock(w)['grape-moonshine'];
  const owned=W.drinkCount(p,'grape-moonshine');

  assert.equal(W.buy(w,p,'grape-moonshine'),4);

  assert.equal(p.coins,before-4);
  assert.equal(w.accounts.fritz.coins,seller+4);
  assert.equal(farmStock(w)['grape-moonshine'],stock-1);
  assert.equal(W.drinkCount(p,'grape-moonshine'),owned+1);

  w.place='tavern';
  w.slot=4;

  assert.ok(!W.drinkCatalog(w)['grape-moonshine']);
  assert.equal(W.canBuyDrink(w,p,'grape-moonshine'),false);

  const candidates=W.drinkCandidates(w,'grape-moonshine');

  assert.ok(candidates.includes('fritz'));
  assert.ok(candidates.includes('traube'));

  W.prepareDrink(w,p,'grape-moonshine');

  const encounter=W.waitInTavern(w,p,()=>0);

  assert.ok(['fritz','traube'].includes(encounter.npcId));
  assert.equal(encounter.drink,'grape-moonshine');
  assert.equal(W.drinkCount(p,'grape-moonshine'),owned);
});
test('720 world days preserve Aureliuskloster economy and equipment',()=>{
  const {w,p}=farmEconomyWorld();

  const shop=W.REGIONS.aureliuskloster.shop;
  const savedPlayer=JSON.stringify(p);

  let seed=20261229;

  const rng=()=>(
    (seed=(Math.imul(seed,1664525)+1013904223)>>>0)
    /2**32
  );

  const purchases=Object.fromEntries(
    Object.keys(FARM_GEAR).map(id=>[id,0])
  );

  let ownShopPurchases=0;
  let dicePurchases=0;
  let badgePurchases=0;

  while(w.day<720){

    const before=Object.fromEntries(
      Object.keys(FARM_GEAR).map(id=>[
        id,{
          coins:w.accounts[id].coins,
          owned:{...w.accounts[id].owned},
          tokens:[...w.accounts[id].tokens]
        }
      ])
    );

    const stockBefore={...farmStock(w)};

    W.rest(w,rng);

    const expectedStock={...stockBefore};

    const expectedCoins=Object.fromEntries(
      Object.keys(FARM_GEAR).map(id=>[
        id,before[id].coins+
          W.activityFor(w,id).lastWork.net
      ])
    );

    const delivery=w.economy.lastAureliusklosterDelivery;

    if(delivery?.day===w.day){
      assert.equal(w.day%4,0);

      let paid=0;

      for(const [id,n] of Object.entries(delivery.items)){
        assert.ok(shop[id],id);
        assert.ok(n>0,id);
        assert.ok(n<=shop[id].restock,id);

        expectedStock[id]+=n;

        paid+=n*Math.ceil(shop[id].price*.6);
      }

      assert.equal(delivery.paid,paid);
      expectedCoins.fritz-=paid;
    }

    for(const [id,initial] of Object.entries(FARM_GEAR)){
      const a=w.accounts[id];
      const activity=W.activityFor(w,id);

      assert.ok(Number.isInteger(a.coins),id);
      assert.ok(a.coins>=0,id);
      assert.ok(a.coins<1500,id);

      assert.equal(activity.lastWork.day,w.day,id);
      assert.equal(a.deck.length,6,id);

      const equipped=C.counts(a.deck);

      for(const [type,n] of Object.entries(equipped)){
        assert.ok(R.TYPES[type],id+' '+type);
        assert.ok((a.owned[type]||0)>=n,id+' '+type);
      }

      let matched=0;

      for(const [type,n] of Object.entries(initial.dice)){
        matched+=Math.min(n,equipped[type]||0);
      }

      assert.ok(
        6-matched<=initial.maxChanges,
        id+' loadout change limit'
      );

      if(initial.badge){
        assert.ok(a.tokens.includes(initial.badge),id);
      }

      if(a.token){
        assert.ok(a.tokens.includes(a.token),id);
        assert.ok(R.TOKENS[a.token],id);
      }

      const expectedOwned={...before[id].owned};
      const expectedTokens=[...before[id].tokens];

      const purchase=activity.lastPurchase;

      if(purchase?.day===w.day){
        purchases[id]++;

        assert.equal(w.day%4,2,id);
        assert.ok(shop[purchase.id],id);
        assert.ok(!shop[purchase.id].drink,id);

        expectedStock[purchase.id]--;

        if(id==='fritz'){
          assert.equal(purchase.source,'ownShop');
          assert.equal(purchase.price,0);
          ownShopPurchases++;
        }else{
          assert.equal(purchase.source,'shop');
          assert.equal(purchase.price,shop[purchase.id].price);

          expectedCoins[id]-=purchase.price;
          expectedCoins.fritz+=purchase.price;
        }

        if(purchase.kind==='dice'){
          dicePurchases++;

          expectedOwned[purchase.id]=
            (expectedOwned[purchase.id]||0)+1;

        }else{
          assert.equal(purchase.kind,'badge');

          badgePurchases++;
          expectedTokens.push(purchase.id);
        }
      }

      assert.deepEqual(a.owned,expectedOwned,id);

      assert.deepEqual(
        [...a.tokens].sort(),
        expectedTokens.sort(),
        id
      );

      assert.equal(
        new Set(a.tokens).size,
        a.tokens.length,
        id
      );
    }

    for(const id of Object.keys(FARM_GEAR)){
      assert.equal(
        w.accounts[id].coins,
        expectedCoins[id],
        id+' coin balance'
      );
    }

    assert.deepEqual(farmStock(w),expectedStock);

    for(const [id,n] of Object.entries(farmStock(w))){
      assert.ok(Number.isInteger(n),id);
      assert.ok(n>=0,id);
      assert.ok(n<=shop[id].stock,id);
    }

    assert.equal(
      w.economy.aureliusklosterUpdatedDay,
      w.day
    );
  }

  assert.ok(dicePurchases>0);
  assert.ok(badgePurchases>0);
  assert.ok(ownShopPurchases>0);

  assert.equal(JSON.stringify(p),savedPlayer);

  console.log('Aureliuskloster NPC economy:',{
    day:w.day,
    purchases,
    dicePurchases,
    badgePurchases,
    ownShopPurchases,
    residents:Object.fromEntries(
      Object.keys(FARM_GEAR).map(id=>[
        id,{
          coins:w.accounts[id].coins,
          deck:w.accounts[id].deck,
          token:w.accounts[id].token,
          specialDice:farmSpecialCount(w.accounts[id])
        }
      ])
    ),
    stock:farmStock(w)
  });
});
function outlawEconomyWorld(){
 const {w,p}=farmEconomyWorld();

 w.place='village';
 W.travel(w,p,fixed,null,'outlawden');

 while(w.journey){
  W.advanceJourney(w,p,fixed);
 }

 assert.equal(w.region,'outlawden');
 return {w,p};
}

const OUTLAW_ECON_IDS=[
 'cornelis','hassan','headless_horseman',
 'alvida','goblin','brook','wolf','robin'
];

function outlawStock(w){
 return w.stocks.outlawden;
}

function beforeOutlawDay(w,remainder){
 while((w.day+1)%4!==remainder)
  W.rest(w,fixed);
}

test('Outlaw residents receive individual daily income',()=>{
 const {w,p}=outlawEconomyWorld();
 const saved=JSON.stringify(p);

 beforeOutlawDay(w,1);

 const before=Object.fromEntries(
  OUTLAW_ECON_IDS.map(id=>[id,w.accounts[id].coins])
 );

 W.rest(w,fixed);

 for(const id of OUTLAW_ECON_IDS){
  const work=W.activityFor(w,id).lastWork;
  const policy=E.PEOPLE[id];

  assert.equal(work.day,w.day,id);
  assert.ok(work.gross>=policy.income[0],id);
  assert.ok(work.gross<=policy.income[1],id);
  assert.equal(work.net,work.gross-work.expense,id);
  assert.equal(w.accounts[id].coins,before[id]+work.net,id);
 }

 assert.equal(JSON.stringify(p),saved);
});

test('Outlaw economy cannot advance twice on the same day',()=>{
 const {w}=outlawEconomyWorld();
 W.rest(w,fixed);

 const saved=JSON.stringify(w);

 assert.equal(
  E.advanceOutlaw(w,w.day,fixed,W.OUTLAW_SHOP),
  false
 );

 assert.equal(JSON.stringify(w),saved);
});

test('Goblin pays for bounded shop deliveries',()=>{
 const {w}=outlawEconomyWorld();

 beforeOutlawDay(w,0);

 const stock=outlawStock(w);
 const a=w.accounts.goblin;
 a.coins=2000;
 stock.goblin=0;

 const before=a.coins;

 W.rest(w,fixed);

 const delivery=w.economy.lastOutlawDelivery;

 assert.equal(delivery.day,w.day);
 assert.equal(delivery.items.goblin,3);
 assert.equal(delivery.paid,81);
 assert.equal(stock.goblin,3);

 assert.equal(
  a.coins,
  before+W.activityFor(w,'goblin').lastWork.net-81
 );
});

test('Goblin cannot restock without sufficient capital',()=>{
 const {w}=outlawEconomyWorld();

 beforeOutlawDay(w,0);

 w.accounts.goblin.coins=0;
 outlawStock(w).devil=0;

 W.rest(w,()=>0);

 assert.equal(outlawStock(w).devil,0);
 assert.ok(w.accounts.goblin.coins>=0);
});

test('Outlaw NPCs recover lost dice through real purchases',()=>{
 const {w,p}=outlawEconomyWorld();

 beforeOutlawDay(w,2);

 const a=w.accounts.hassan;
 a.coins=1500;

 a.owned.fraud--;
 p.owned.fraud=(p.owned.fraud||0)+1;

 const saved=JSON.stringify(p);
 const stock=outlawStock(w).fraud;
 const buyer=a.coins;
 const seller=w.accounts.goblin.coins;

 W.rest(w,()=>0);

 const purchase=W.activityFor(w,'hassan').lastPurchase;

 assert.equal(purchase.day,w.day);
 assert.equal(purchase.id,'fraud');
 assert.equal(purchase.price,30);
 assert.equal(a.owned.fraud,6);
 assert.equal(outlawStock(w).fraud,stock-1);

 assert.equal(
  a.coins,
  buyer+W.activityFor(w,'hassan').lastWork.net-30
 );

 assert.equal(
  w.accounts.goblin.coins,
  seller+W.activityFor(w,'goblin').lastWork.net+30
 );

 assert.equal(JSON.stringify(p),saved);
});

test('Goblin recovers equipment from his own stock',()=>{
 const {w}=outlawEconomyWorld();

 beforeOutlawDay(w,2);

 const a=w.accounts.goblin;
 a.owned.goblin--;

 const before=a.coins;
 const stock=outlawStock(w).goblin;

 W.rest(w,()=>0);

 const purchase=W.activityFor(w,'goblin').lastPurchase;

 assert.equal(purchase.source,'ownShop');
 assert.equal(purchase.price,0);
 assert.equal(purchase.id,'goblin');
 assert.equal(a.owned.goblin,4);
 assert.equal(outlawStock(w).goblin,stock-1);

 assert.equal(
  a.coins,
  before+W.activityFor(w,'goblin').lastWork.net
 );
});

test('Krendel brandy is never restocked or bought by NPCs',()=>{
 const {w}=outlawEconomyWorld();

 for(let i=0;i<40;i++){
  W.rest(w,fixed);
  assert.equal(outlawStock(w)['krendel-brandy'],1);
 }

 outlawStock(w)['krendel-brandy']=0;

 for(let i=0;i<40;i++){
  W.rest(w,fixed);
  assert.equal(outlawStock(w)['krendel-brandy'],0);
 }
});

test('720 world days preserve Outlaw economy and equipment',()=>{
 const {w,p}=outlawEconomyWorld();
 const saved=JSON.stringify(p);

 let seed=20261230;
 const rng=()=>(
  (seed=(Math.imul(seed,1664525)+1013904223)>>>0)
  /2**32
 );

 // Simulate equipment lost before the observation period.
 w.accounts.hassan.owned.fraud--;
 w.accounts.goblin.owned.goblin--;

 w.accounts.robin.tokens=
  w.accounts.robin.tokens.filter(t=>t!=='thief');

 let purchases=0;
 let deliveries=0;

 while(w.day<720){
  W.rest(w,rng);

  for(const id of OUTLAW_ECON_IDS){
   const a=w.accounts[id];
   const activity=W.activityFor(w,id);

   assert.ok(Number.isInteger(a.coins),id);
   assert.ok(a.coins>=0&&a.coins<6000,id);
   assert.equal(a.deck.length,6,id);
   assert.equal(activity.lastWork.day,w.day,id);

   for(const [type,n] of Object.entries(C.counts(a.deck))){
    assert.ok(R.TYPES[type],id);
    assert.ok((a.owned[type]||0)>=n,id);
   }

   if(a.token){
    assert.ok(a.tokens.includes(a.token),id);
    assert.ok(R.TOKENS[a.token],id);
   }

   const purchase=activity.lastPurchase;

   if(purchase?.day===w.day){
    purchases++;
    assert.equal(w.day%4,2);
    assert.ok(W.OUTLAW_SHOP[purchase.id]);
    assert.notEqual(purchase.id,'krendel-brandy');
   }
  }

  const delivery=w.economy.lastOutlawDelivery;

  if(delivery?.day===w.day){
   deliveries++;
   assert.equal(w.day%4,0);

   let paid=0;

   for(const [id,n] of Object.entries(delivery.items)){
    assert.notEqual(id,'krendel-brandy');
    assert.ok(n<=W.OUTLAW_SHOP[id].restock);
    paid+=n*Math.ceil(W.OUTLAW_SHOP[id].price*.6);
   }

   assert.equal(delivery.paid,paid);
  }

  for(const [id,n] of Object.entries(outlawStock(w))){
   assert.ok(Number.isInteger(n),id);
   assert.ok(n>=0&&n<=W.OUTLAW_SHOP[id].stock,id);
  }

  assert.equal(w.economy.outlawUpdatedDay,w.day);
  assert.equal(outlawStock(w)['krendel-brandy'],1);
 }

 assert.ok(purchases>0);
 assert.ok(deliveries>0);
 assert.equal(JSON.stringify(p),saved);

 console.log('Outlaw NPC economy:',{
  day:w.day,
  purchases,
  deliveries,
  residents:Object.fromEntries(
   OUTLAW_ECON_IDS.map(id=>[
    id,{
     coins:w.accounts[id].coins,
     deck:w.accounts[id].deck,
     token:w.accounts[id].token
    }
   ])
  ),
  stock:outlawStock(w)
 });
});
test('Krendel brandy remains unique after purchase and reload',()=>{
 const {w,p}=outlawEconomyWorld();

 p.coins=6000;
 w.place='shop';
 w.slot=0;

 assert.equal(w.stocks.outlawden['krendel-brandy'],1);
 assert.equal(W.buy(w,p,'krendel-brandy'),5000);
 assert.equal(p.coins,1000);
 assert.equal(p.drinks['krendel-brandy'],1);
 assert.equal(w.stocks.outlawden['krendel-brandy'],0);

 assert.throws(()=>W.buy(w,p,'krendel-brandy'));

 const saved=JSON.parse(JSON.stringify({w,p}));
 W.ensureRegions(saved.w);

 for(let i=0;i<30;i++)W.rest(saved.w,fixed);

 assert.equal(saved.w.stocks.outlawden['krendel-brandy'],0);
 assert.equal(saved.p.drinks['krendel-brandy'],1);
});
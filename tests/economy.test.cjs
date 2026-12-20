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

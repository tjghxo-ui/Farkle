
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const W=require('../dist/world.js');

const REGION='aureliuskloster';

const player=()=>({
 coins:200,
 tokens:[],
 owned:{bone:6},
 drinks:{}
});

function finishJourney(w,p){
 let result;
 while(w.journey){
  result=W.advanceJourney(w,p,()=>.5);
 }
 return result;
}

function visitFarm(){
 const w=W.fresh(),p=player();

 W.travel(w,p,()=>.5,null,'saltvik');
 W.travel(w,p,()=>.5,null,'haarsternort');
 finishJourney(w,p);

 W.travel(w,p,()=>.5,null,'valcaron');
 finishJourney(w,p);

 W.travel(w,p,()=>.5,null,REGION);
 finishJourney(w,p);

 return {w,p};
}

test('Aureliuskloster has the correct regional facilities',()=>{
 const w=W.fresh();
 w.region=REGION;

 const r=W.regionInfo(w);

 assert.equal(r.name,'아우렐리우스 클로스터');
 assert.equal(W.hubName(w),'포도밭');
 assert.equal(r.tavern,'지하 저장고');
 assert.equal(r.shopName,'헛간');
 assert.equal(r.maxStake,40);
});

test('Aureliuskloster has a bidirectional road to Valcaron',()=>{
 const w=W.fresh();

 w.region='valcaron';
 assert.deepEqual(
  W.travelRoutes(w).find(r=>r.to===REGION),
  {to:REGION,days:5,fare:35}
 );

 w.region=REGION;
 assert.deepEqual(
  W.travelRoutes(w).find(r=>r.to==='valcaron'),
  {to:'valcaron',days:5,fare:35}
 );
});

test('Aureliuskloster travel takes five days and costs 35 Kren',()=>{
 const {w,p}=visitFarm();

 assert.equal(w.region,REGION);
 assert.equal(w.day,15);
 assert.equal(p.coins,90);
 assert.equal(w.place,'village');
 assert.equal(W.stopKind(w),null);

 const day=w.day;
 const coins=p.coins;

 assert.equal(
  W.travel(w,p,()=>.5,null,'valcaron'),
  'camp'
 );

 assert.equal(w.day,day+2);
 assert.equal(p.coins,coins-35);

 assert.equal(
  W.advanceJourney(w,p,()=>.5),
  'inn'
 );

 assert.equal(w.day,day+4);
 assert.equal(finishJourney(w,p),'valcaron');
 assert.equal(w.day,day+5);
 assert.equal(p.coins,coins-35);
});

test('Aureliuskloster scenes match all time slots and image assets',()=>{
 const phases=['dawn','day','day','dusk','dusk','night'];
 const images=new Set();

 for(let slot=0;slot<=5;slot++){
  for(const [place,scene] of [
   ['village','vineyard'],
   ['tavern','cellar'],
   ['shop','barn']
  ]){
   const phase=scene==='cellar'
    ?(slot===5?'unlit':'lit')
    :phases[slot];

   const expected=
    'assets/scenes/aureliuskloster-'+
    scene+'-'+phase+'.webp';

   const result=W.sceneFor(
    place,slot,false,REGION
   );

   assert.equal(result.image,expected);
   assert.equal(result.slot,slot);

   assert.ok(
    fs.existsSync(path.join(__dirname,'../dist',expected)),
    expected
   );

   images.add(expected);
  }
 }

 assert.equal(images.size,10);
});

test('Aureliuskloster discovery and stock survive serialization',()=>{
 const {w}=visitFarm();

 assert.equal(w.visitedAureliuskloster,true);
 assert.ok(W.discoveredRegions(w).includes(REGION));

 const restored=JSON.parse(JSON.stringify(w));
 W.ensureRegions(restored);

 assert.equal(restored.region,REGION);
 assert.equal(restored.visitedAureliuskloster,true);
 assert.ok(W.discoveredRegions(restored).includes(REGION));
 assert.ok(restored.stocks[REGION]);
 assert.strictEqual(restored.stock,restored.stocks[REGION]);
});

test('Aureliuskloster remains discovered after leaving',()=>{
 const {w,p}=visitFarm();

 W.travel(w,p,()=>.5,null,'valcaron');
 finishJourney(w,p);

 assert.equal(w.region,'valcaron');
 assert.ok(W.discoveredRegions(w).includes(REGION));

 const restored=JSON.parse(JSON.stringify(w));
 W.ensureRegions(restored);

 assert.ok(W.discoveredRegions(restored).includes(REGION));
});

test('Aureliuskloster grape harvest is available',()=>{
 const w=W.fresh();
 w.region='aureliuskloster';

 assert.equal(W.canWork(w),true);
 assert.equal(W.regionInfo(w).workPay,5);

 W.beginWork(w,()=>0);

 assert.equal(w.activeWork.region,'aureliuskloster');
 assert.equal(w.activeWork.dice.length,6);
 assert.equal(w.slot,1);
 assert.equal(w.workCount,1);
});
test('Aureliuskloster NPC accounts and equipment are introduced on first visit',()=>{
 const initial=W.fresh();
 const ids=['otto','fritz','traube','kunz','thomas'];

 for(const id of ids){
  assert.equal(initial.accounts[id],undefined);
 }

 const {w}=visitFarm();

 const expected={
  otto:[300,[], 'humility'],
  fritz:[280,['grapevine','grapevine'],'applause'],
  traube:[320,['barrel','barrel','barrel'],'courage'],
  kunz:[100,[],null],
  thomas:[200,['monastery','monastery'],'temperance']
 };

 for(const [id,[coins,extra,badge]] of Object.entries(expected)){
  const a=w.accounts[id];

  assert.ok(a,id);
  assert.equal(a.coins,coins,id);
  assert.equal(a.deck.length,6,id);
  assert.deepEqual(
   a.deck.filter(t=>t!=='bone').sort(),
   [...extra].sort(),
   id
  );
  assert.equal(a.token,badge,id);
  assert.equal(a.owned.bone,6,id);
 }
});
test('Aureliuskloster residents earn income and pay living expenses every day',()=>{
 const E=require('../dist/economy.js');
 const {w}=visitFarm();

 const expected={
  otto:5,
  fritz:7,
  traube:6,
  kunz:1,
  thomas:4
 };

 const before=Object.fromEntries(
  Object.keys(expected).map(id=>[
   id,w.accounts[id].coins
  ])
 );

 W.rest(w,()=>0);

 for(const [id,net] of Object.entries(expected)){
  assert.equal(
   w.accounts[id].coins,
   before[id]+net,
   id
  );

  const work=E.activityFor(w,id).lastWork;

  assert.equal(work.day,w.day,id);
  assert.equal(work.net,net,id);
 }

 const snapshot=JSON.stringify(w.accounts);

 assert.equal(
  E.advanceAureliuskloster(w,w.day,()=>0),
  false
 );

 assert.equal(
  JSON.stringify(w.accounts),
  snapshot
 );
});
test('Aureliuskloster economy remains inactive before discovery',()=>{
 const E=require('../dist/economy.js');
 const w=W.fresh();

 W.rest(w,()=>0);

 assert.equal(
  E.advanceAureliuskloster(w,w.day,()=>0),
  false
 );

 for(const id of ['otto','fritz','traube','kunz','thomas']){
  assert.equal(w.accounts[id],undefined);
  assert.equal(w.economy.people[id],undefined);
 }
});
test('Aureliuskloster reload preserves changed finances and lost equipment',()=>{
 const {w}=visitFarm();

 w.accounts.fritz.coins=17;
 w.accounts.fritz.owned.grapevine=1;
 w.accounts.fritz.deck=[
  'bone','bone','bone',
  'bone','bone','grapevine'
 ];
 w.accounts.fritz.tokens=[];
 w.accounts.fritz.token=null;

 const saved=JSON.parse(JSON.stringify(w));

 W.ensureRegions(saved);

 assert.equal(saved.accounts.fritz.coins,17);
 assert.equal(saved.accounts.fritz.owned.grapevine,1);
 assert.equal(saved.accounts.fritz.token,null);
 assert.deepEqual(saved.accounts.fritz.tokens,[]);
 assert.deepEqual(
  saved.accounts.fritz.deck,
  w.accounts.fritz.deck
 );
});
test('Aureliuskloster merchant follows his daily schedule',()=>{
 const {w}=visitFarm();

 for(let slot=0;slot<5;slot++){
  w.slot=slot;

  assert.equal(
   W.merchantLocation(w,slot),
   slot<4?'shop':'tavern'
  );
 }

 w.slot=5;

 assert.equal(
  W.merchantLocation(w,5),
  'home'
 );
});
test('Aureliuskloster economy continues while the player is away',()=>{
 const {w,p}=visitFarm();

 W.travel(w,p,()=>.5,null,'valcaron');
 finishJourney(w,p);

 assert.equal(w.region,'valcaron');

 const ids=['otto','fritz','traube','kunz','thomas'];

 const before=Object.fromEntries(
  ids.map(id=>[id,w.accounts[id].coins])
 );

 W.rest(w,()=>0);

 for(const id of ids){
  const work=W.activityFor(w,id).lastWork;

  assert.equal(work.day,w.day,id);
  assert.equal(
   w.accounts[id].coins,
   before[id]+work.net,
   id
  );
 }
});
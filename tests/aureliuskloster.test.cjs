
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

test('Aureliuskloster unfinished work remains unavailable',()=>{
 const {w}=visitFarm();

 assert.equal(W.canSpend(w),true);
 assert.equal(W.canWork(w),false);
 assert.throws(()=>W.beginWork(w,()=>0));
});

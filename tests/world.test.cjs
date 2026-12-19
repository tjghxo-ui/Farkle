const {test}=require('node:test');
const assert=require('node:assert/strict');
const W=require('../dist/world.js');
test('five encounters consume all time even if some are passed; no sixth match',()=>{
 const w=W.fresh();
 for(let i=0;i<5;i++){W.meet(w,()=>.99);if(i===2)W.decline(w);else{W.start(w);W.finish(w)}}
 assert.equal(w.matches,4);assert.equal(w.slot,5);assert.equal(W.canSpend(w),false);
 assert.throws(()=>W.meet(w),/시간/);
});
test('one encounter permits one match and prevents working or resting during play',()=>{
 const w=W.fresh();W.meet(w,()=>0);W.start(w);
 assert.throws(()=>W.start(w));assert.throws(()=>W.decline(w));
 assert.throws(()=>W.rest(w));assert.throws(()=>W.work(w,{coins:0}));
 W.finish(w);assert.throws(()=>W.start(w));
});
test('rest advances NPC daily work without resetting settled NPC and shop assets',()=>{
 const w=W.fresh();const p={coins:100,owned:{},tokens:[]};
 W.meet(w,()=>.99);W.start(w);w.accounts.felix.coins-=10;W.finish(w);
 W.buy(w,p,'farmer');W.rest(w,()=>0);
 assert.equal(w.day,2);assert.equal(w.slot,0);assert.equal(w.matches,0);
 assert.deepEqual(w.met,{});assert.equal(w.accounts.felix.coins,244);assert.equal(W.activityFor(w,'felix').lastWork.net,4);assert.equal(w.stock.farmer,1);
});
test('work consumes a time slot and rewards five in-game coins',()=>{
 const w=W.fresh(),p={coins:0};W.work(w,p);assert.equal(p.coins,5);assert.equal(w.slot,1);
});
test('encounter schedule changes over the day and previously met NPCs are excluded',()=>{
 const morning=W.fresh(),evening=W.fresh();
 evening.slot=4;
 assert.equal(W.meet(morning,()=>.28).npcId,'oswin');
 assert.equal(W.meet(evening,()=>.28).npcId,'toby');
 const less=W.fresh();less.met.oswin=3;
 assert.equal(W.meet(less,()=>0).npcId,'toby');
});
test('small local stock and funds constrain purchases, including sold-out items',()=>{
 const w=W.fresh(),p={coins:24,owned:{},tokens:[]};W.buy(w,p,'farmer');assert.equal(p.coins,0);
 assert.throws(()=>W.buy(w,p,'farmer'),/소지금/);p.coins=100;W.buy(w,p,'farmer');
 assert.throws(()=>W.buy(w,p,'farmer'),/재고/);W.buy(w,p,'luck');
 assert.deepEqual(p.tokens,['luck']);assert.equal(w.accounts.marta.coins,446);
});
test('match stakes depend on individual NPC range and both wallets',()=>{
 const w=W.fresh();assert.deepEqual(W.stakeOptions('marta',{coins:16},w.accounts.marta),[10,15]);
 assert.deepEqual(W.stakeOptions('elsie',{coins:0},w.accounts.elsie),[0]);
 assert.deepEqual(W.stakeOptions('edmund',{coins:4},w.accounts.edmund),[]);
});

test('all twelve independent day-night backgrounds exist and all six time slots resolve to valid images',()=>{
 const {readFileSync}=require('node:fs');const {resolve}=require('node:path');const {createHash}=require('node:crypto');
 const assets=new Map();
 for(const place of ['village','tavern','shop'])for(let i=0;i<=W.SLOTS;i++){
  const scene=W.sceneFor(place,i);assert.equal(scene.slot,i);assert.equal(scene.time,W.TIMES[i]||'밤');
  const asset=readFileSync(resolve(__dirname,'../dist',scene.image));
  assert.equal(asset.subarray(0,4).toString(),'RIFF');assert.equal(asset.subarray(8,12).toString(),'WEBP');
  assets.set(scene.image,createHash('sha256').update(asset).digest('hex'));
 }
 assert.equal(assets.size,12);assert.equal(new Set(assets.values()).size,12);
});
test('five encounters are unique even with identical RNG values; declines count and rest resets eligibility',()=>{
 for(const r of [0,.5,.999999]){
  const w=W.fresh();let ids=[];
  for(let i=0;i<5;i++){ids.push(W.meet(w,()=>r).npcId);if(i%2)W.decline(w);else{W.start(w);W.finish(w)}}
  assert.equal(new Set(ids).size,5);assert.equal(w.slot,5);
  assert.deepEqual(Object.values(w.met),[1,1,1,1,1]);
  W.rest(w);assert.equal(W.meet(w,()=>r).npcId,ids[0]);
 }
});

test('four distinct high-resolution wide tavern and shop images cover the six time slots, preserving original assets',()=>{
 const {readFileSync}=require('node:fs'),{resolve}=require('node:path'),{createHash}=require('node:crypto');
 const assets=new Map();
 for(let i=0;i<=W.SLOTS;i++){
  const wide=W.sceneFor('tavern',i,true),original=W.sceneFor('tavern',i);
  assert.equal(wide.time,original.time);assert.equal(wide.light,original.light);
  assert.equal(wide.image,original.image.replace('tavern-','tavern-wide-'));
  const shop=W.sceneFor('shop',i,true);
  assert.equal(shop.image,W.sceneFor('shop',i).image.replace('shop-','shop-wide-'));
  const shopAsset=readFileSync(resolve(__dirname,'../dist',shop.image));
  assert.equal(shopAsset.subarray(8,12).toString(),'WEBP');
  assets.set(shop.image,createHash('sha256').update(shopAsset).digest('hex'));
  assert.deepEqual(W.sceneFor('village',i,true),W.sceneFor('village',i));
  const asset=readFileSync(resolve(__dirname,'../dist',wide.image));
  assert.equal(asset.subarray(0,4).toString(),'RIFF');assert.equal(asset.subarray(8,12).toString(),'WEBP');
  assert.equal(asset.subarray(12,16).toString(),'VP8 ');
  assert.deepEqual([...asset.subarray(23,26)],[0x9d,0x01,0x2a]);
  const width=asset.readUInt16LE(26)&0x3fff,height=asset.readUInt16LE(28)&0x3fff;
  assert.ok(width>=1600&&height>=900&&width/height>1.76&&width/height<1.8);
  assets.set(wide.image,createHash('sha256').update(asset).digest('hex'));
 }
 assert.equal(assets.size,8);assert.equal(new Set(assets.values()).size,8);
});

test('merchant occupies exactly one location per slot and closed shop cannot sell inventory',()=>{
 const w=W.fresh(),p={coins:50,owned:{},tokens:[]};
 for(let i=0;i<4;i++){w.slot=i;assert.equal(W.merchantLocation(w),'shop');assert.ok(!W.tavernNpcs(w).includes('marta'))}
 w.slot=4;assert.equal(W.merchantLocation(w),'tavern');assert.ok(W.tavernNpcs(w).includes('marta'));
 assert.throws(()=>W.buy(w,p,'farmer'),/살 수 없다/);assert.equal(p.coins,50);
 w.slot=5;assert.equal(W.merchantLocation(w),'home');assert.throws(()=>W.buy(w,p,'farmer'),/살 수 없다/);
 W.rest(w,()=>.5);w.slot=4;assert.equal(W.merchantLocation(w),'shop');assert.ok(!W.tavernNpcs(w).includes('marta'));
});
test('shop and tavern challenges share one encounter budget and cannot be repeated the same day',()=>{
 const w=W.fresh();w.place='shop';W.meetMerchant(w);
 assert.equal(w.slot,1);assert.equal(w.met.marta,1);assert.equal(W.encounterPlace(w.encounter),'shop');
 assert.throws(()=>W.meetMerchant(w));assert.throws(()=>W.meet(w));W.start(w);W.finish(w);
 assert.equal(w.place,'shop');assert.equal(w.matches,1);assert.throws(()=>W.meetMerchant(w));
 w.slot=4;assert.ok(!W.tavernNpcs(w).includes('marta'));
 W.rest(w,()=>.5);w.place='shop';assert.equal(W.meetMerchant(w).npcId,'marta');
});

test('two work shifts are allowed per day and the limit does not consume more time or money',()=>{
 const w=W.fresh(),p={coins:0};
 assert.equal(W.canWork(w),true);W.work(w,p);W.meet(w,()=>0);W.decline(w);W.work(w,p);
 assert.equal(w.workCount,2);assert.equal(w.slot,3);assert.equal(p.coins,10);
 assert.equal(W.canWork(w),false);assert.equal(W.canSpend(w),true);
 assert.throws(()=>W.work(w,p),/일거리/);assert.equal(w.slot,3);assert.equal(p.coins,10);
 W.rest(w,()=>.5);assert.equal(w.workCount,0);assert.equal(W.canWork(w),true);W.work(w,p);
 assert.equal(w.slot,1);assert.equal(p.coins,15);
});

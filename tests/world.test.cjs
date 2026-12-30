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

test('Saltvik travel costs 15 Kren and one overnight, keeps both towns and the same Felix account',()=>{
 const w=W.fresh(),p={coins:160,owned:{bone:6},tokens:['oak']};w.accounts.edmund.tokens=[];w.accounts.edmund.token=null;
 const felix=w.accounts.felix;w.stock.farmer=0;
 assert.equal(W.travel(w,p,()=>.5),'saltvik');assert.equal(p.coins,145);assert.equal(w.day,2);assert.equal(w.slot,0);
 assert.equal(w.accounts.felix,felix);assert.equal(w.accounts.bart.owned.sinker,2);assert.equal(w.accounts.bart.token,'fish');assert.equal(w.accounts.howell.token,'compass');
 assert.deepEqual(w.stock,{bone:8,wetwood:3,sinker:2,shell:2,luck:1,retry:1});
 assert.equal(W.regionMaxStake(w),50);assert.equal(W.specialOffer(w,'bart',p).stake,50);assert.equal(W.specialOffer(w,'edmund',p),null);
 assert.equal(W.work(w,p),7);assert.equal(p.coins,152);assert.equal(w.workCount,1);
 w.place='shop';W.buy(w,p,'shell');assert.equal(w.stock.shell,1);assert.equal(p.owned.shell,1);
 w.place='village';assert.equal(W.travel(w,p,()=>.5),'bramfield');assert.equal(w.day,3);assert.equal(w.accounts.felix,felix);
 assert.equal(w.stocks.saltvik.shell,1);assert.equal(w.accounts.edmund.tokens.includes('oak'),false);assert.ok(p.tokens.includes('oak'));
 assert.equal(W.travel(w,p,()=>.5),'saltvik');assert.equal(w.day,4);assert.equal(w.stock,w.stocks.saltvik);
 assert.ok(w.accounts.bart.tokens.includes('fish'));
});

test('Saltvik schedules fixed merchant and shared travelling NPCs without simultaneous presence',()=>{
 const w=W.fresh(),p={coins:100,tokens:[]};W.travel(w,p,()=>.5);
 for(let i=0;i<4;i++){w.slot=i;assert.equal(W.merchantLocation(w),'shop');assert.ok(!W.tavernNpcs(w).includes('hester'))}
 for(let i=0;i<16;i++){
  W.rest(w,()=>.5);
  for(const id of ['felix','marena'])assert.ok(!(W.presentHere(w,id,'bramfield')&&W.presentHere(w,id,'saltvik')));
  assert.equal(w.economy.saltUpdatedDay,w.day);assert.equal(w.economy.updatedDay,w.day);
  for(const id of Object.keys(W.SALT_NPCS))assert.equal(W.activityFor(w,id).lastWork.day,w.day);
 }
 w.place='shop';const e=W.meetMerchant(w);assert.equal(e.npcId,'hester');assert.throws(()=>W.travel(w,p));W.decline(w);
});

test('mobile trader stock is separate from equipped dice, limited, and only purchasable in the active encounter',()=>{
 const w=W.fresh(),p={coins:300,owned:{},tokens:[]};
 W.travel(w,p,()=>.5);while(w.day<4)W.rest(w,()=>.5);
 assert.ok(W.tavernNpcs(w).includes('felix'));assert.equal(W.presentHere(w,'felix','bramfield'),false);
 const id='felix',shop=W.traderCatalog(w,id),item=Object.keys(shop)[0];
 assert.throws(()=>W.buy(w,p,item,id));
 // The last weighted candidate in Saltvik is Felix on his visit days.
 const e=W.meet(w,()=>.99999);assert.equal(e.npcId,id);
 const before=w.accounts[id].coins,deck=[...w.accounts[id].deck];
 assert.equal(W.buy(w,p,item,id),shop[item].price);assert.equal(w.accounts[id].coins,before+shop[item].price);
 assert.deepEqual(w.accounts[id].deck,deck);assert.equal(w.traderStock[id][item],0);
 assert.throws(()=>W.buy(w,p,item,id),/재고/);assert.equal(w.slot,1);
 W.decline(w);assert.throws(()=>W.buy(w,p,item,id));
});

test('Saltvik twelve backgrounds and fourteen character portraits exist as independent game assets',()=>{
 const {readFileSync}=require('node:fs'),{resolve}=require('node:path'),{createHash}=require('node:crypto');
 const files=new Set(),hashes=new Set();
 for(const place of ['village','tavern','shop'])for(let i=0;i<=W.SLOTS;i++)files.add(W.sceneFor(place,i,true,'saltvik').image);
 assert.equal(files.size,12);
 for(const [id,n] of Object.entries(W.SALT_NPCS)){files.add(n.portrait);files.add('assets/characters/reactions/'+id+'-concerned.webp')}
 assert.equal(files.size,26);
 for(const f of files){const a=readFileSync(resolve(__dirname,'../dist',f));assert.equal(a.subarray(8,12).toString(),'WEBP');hashes.add(createHash('sha256').update(a).digest('hex'))}
 assert.equal(hashes.size,26);
});

test('Felix sells from day one and carries the exact same merchandise on the first trip to Saltvik',()=>{
 const w=W.fresh(),p={coins:200,owned:{bone:6},tokens:[]};
 const first=W.traderCatalog(w,'felix');
 assert.deepEqual(Object.keys(first),['farmer','oldwood','ember']);
 assert.equal(W.traderCatalog(w,'marena'),null);
 const before=w.accounts.felix.coins,equipment=[...w.accounts.felix.deck];
 assert.throws(()=>W.buy(w,p,'farmer','felix'));
 assert.equal(W.meet(w,()=>.99999).npcId,'felix');
 assert.equal(W.buy(w,p,'farmer','felix'),24);
 assert.equal(p.coins,176);assert.equal(w.accounts.felix.coins,before+24);
 assert.deepEqual(w.accounts.felix.deck,equipment);
 assert.equal(w.traderStock.felix.farmer,0);assert.equal(w.slot,1);
 assert.throws(()=>W.buy(w,p,'farmer','felix'),/재고/);
 W.decline(w);w.place='village';
 W.travel(w,p,()=>.5);
 assert.equal(w.day,2);assert.equal(w.region,'saltvik');
 assert.equal(w.traderStock.felix.farmer,0);
 assert.equal(w.traderStock.felix.oldwood,1);
 assert.ok(w.traderStock.marena);
 assert.equal(p.owned.farmer,1);
 W.travel(w,p,()=>.5);
 assert.equal(w.region,'bramfield');assert.equal(w.traderStock.felix.farmer,0);
});

test('older worlds initialize missing Felix merchandise only once without replenishing sold items',()=>{
 const w=W.fresh();
 delete w.traderStock;delete w.traderDisplay;w.day=19;
 W.ensureRegions(w);assert.equal(w.traderStock.felix.farmer,1);
 w.traderStock.felix.farmer=0;
 W.ensureRegions(w);assert.equal(w.traderStock.felix.farmer,0);
 assert.equal(w.day,19);
 const old=W.fresh(),p={coins:200,tokens:[]};W.travel(old,p,()=>.5);
 old.traderStock.felix.oldwood=0;old.traderStock.marena.sailor=0;
 W.ensureRegions(old);
 assert.equal(old.traderStock.felix.oldwood,0);assert.equal(old.traderStock.marena.sailor,0);
});

test('local taverns sell the agreed drinks without spending time and pay the tavern keeper',()=>{
 const w=W.fresh(),p={coins:100,drinks:{}};
 const keeper=w.accounts.oswin.coins;
 assert.deepEqual(Object.keys(W.drinkCatalog(w)),['beer','cider','mead','wine']);
 assert.throws(()=>W.buyDrink(w,p,'beer'));
 w.place='tavern';
 assert.equal(W.buyDrink(w,p,'beer'),2);assert.equal(W.buyDrink(w,p,'cider'),3);
 assert.equal(p.coins,95);assert.equal(w.accounts.oswin.coins,keeper+5);
 assert.deepEqual(p.drinks,{beer:1,cider:1});assert.equal(w.slot,0);
 assert.throws(()=>W.buyDrink(w,p,'moonshine'));
 assert.throws(()=>W.buyDrink(w,{coins:1,drinks:{}},'beer'));
 assert.equal(w.slot,0);
 w.place='village';W.travel(w,p,()=>.5);
 const rowan=w.accounts.rowan.coins;
 assert.deepEqual(Object.keys(W.drinkCatalog(w)),['beer','cider','wine','moonshine']);
 w.place='tavern';assert.equal(W.buyDrink(w,p,'moonshine'),4);
 assert.equal(w.accounts.rowan.coins,rowan+4);
 assert.equal(p.drinks.beer,1);assert.equal(p.drinks.cider,1);assert.equal(p.drinks.moonshine,1);
});

test('drink invitation chooses only matching preferences using the normal time weights',()=>{
 for(const [roll,id] of [[0,'oswin'],[.8,'oswin'],[.84,'edmund'],[.999,'edmund']]){
  const w=W.fresh(),p={coins:50,drinks:{beer:1}};w.place='tavern';
  assert.deepEqual(W.drinkCandidates(w,'beer'),['oswin','edmund']);
  assert.equal(W.meetWithDrink(w,p,'beer',()=>roll).npcId,id);
  assert.equal(w.encounter.drink,'beer');assert.equal(w.encounter.drinkRepeat,false);
  assert.equal(p.drinks.beer,0);assert.equal(p.coins,50);assert.equal(w.slot,1);
  assert.equal(w.drinkMet[id],1);assert.equal(w.met[id],1);
  W.decline(w);
  assert.ok(!W.tavernNpcs(w).includes(id));assert.ok(!W.drinkCandidates(w,'beer').includes(id));
 }
});

test('one drink can recall an already met NPC but cannot bypass the five slots or invite the same NPC twice',()=>{
 const w=W.fresh(),p={coins:50,drinks:{beer:4,cider:1,mead:1}};w.place='tavern';
 W.meet(w,()=>0);W.start(w);W.finish(w);
 assert.ok(!W.tavernNpcs(w).includes('oswin'));assert.ok(W.drinkCandidates(w,'beer').includes('oswin'));
 const e=W.meetWithDrink(w,p,'beer',()=>0);assert.equal(e.npcId,'oswin');assert.equal(e.drinkRepeat,true);assert.equal(w.met.oswin,2);
 W.start(w);W.finish(w);
 assert.deepEqual(W.drinkCandidates(w,'beer'),['edmund']);
 W.meetWithDrink(w,p,'beer',()=>0);W.decline(w);
 const before=JSON.stringify({w,p});
 assert.throws(()=>W.meetWithDrink(w,p,'beer',()=>0),/손님/);
 assert.equal(JSON.stringify({w,p}),before);
 W.meetWithDrink(w,p,'cider',()=>0);W.decline(w);
 W.meetWithDrink(w,p,'mead',()=>0);W.decline(w);
 assert.equal(w.slot,5);assert.equal(w.matches,2);assert.equal(p.drinks.beer,2);
 assert.throws(()=>W.meetWithDrink(w,p,'beer'),/지금/);
 assert.throws(()=>W.buyDrink(w,p,'beer'));
 W.rest(w,()=>.5);assert.deepEqual(w.met,{});assert.deepEqual(w.drinkMet,{});assert.equal(p.drinks.beer,2);
 w.place='tavern';W.meetWithDrink(w,p,'beer',()=>0);assert.equal(w.encounter.npcId,'oswin');
});

test('merchant schedules, regional travellers, and unavailable drink invitations retain their restrictions',()=>{
 const w=W.fresh(),p={coins:100,drinks:{wine:2,mead:2,moonshine:2}};
 w.place='tavern';
 assert.deepEqual(W.drinkCandidates(w,'wine'),[]); // Marta is in her shop.
 let snapshot=JSON.stringify({w,p});assert.throws(()=>W.meetWithDrink(w,p,'wine'),/손님/);assert.equal(JSON.stringify({w,p}),snapshot);
 w.slot=4;assert.deepEqual(W.drinkCandidates(w,'wine'),['marta']);
 W.meetWithDrink(w,p,'wine',()=>0);assert.equal(w.encounter.npcId,'marta');assert.equal(w.encounter.place,'tavern');
 W.decline(w);W.rest(w,()=>.5);
 W.travel(w,p,()=>.5);assert.equal(w.day,3);
 w.place='tavern';assert.deepEqual(W.drinkCandidates(w,'mead').filter(id=>!W.TRAVEL_NPCS[id]),[]);assert.deepEqual(W.drinkCandidates(w,'moonshine'),['bart','howell']);
 W.rest(w,()=>.5);w.place='tavern';assert.deepEqual(W.drinkCandidates(w,'mead').filter(id=>!W.TRAVEL_NPCS[id]),['felix']);
 W.rest(w,()=>.5);w.place='tavern';assert.deepEqual(W.drinkCandidates(w,'moonshine'),['bart','howell','marena']);assert.deepEqual(W.drinkCandidates(w,'wine').filter(id=>!W.TRAVEL_NPCS[id]),['marena']);
 W.meetWithDrink(w,p,'moonshine',()=>.999);assert.equal(w.encounter.npcId,'marena');W.decline(w);assert.deepEqual(W.drinkCandidates(w,'wine').filter(id=>!W.TRAVEL_NPCS[id]),[]);
});

test('future drink-only characters never enter normal encounters, still respect schedules and require a preferred drink',()=>{
 const w=W.fresh(),p={coins:50,drinks:{cider:1,beer:1}};
 // Exercise the data-driven gate without adding a new character to live content.
 const n=W.ALL_NPCS.toby;const old=n.drinkOnly;n.drinkOnly=true;
 try{
  w.place='tavern';assert.ok(!W.tavernNpcs(w).includes('toby'));assert.deepEqual(W.drinkCandidates(w,'cider'),['toby']);
  assert.ok(!W.drinkCandidates(w,'beer').includes('toby'));
  W.meetWithDrink(w,p,'cider',()=>0);assert.equal(w.encounter.npcId,'toby');
  W.decline(w);assert.ok(!W.tavernNpcs(w).includes('toby'));assert.deepEqual(W.drinkCandidates(w,'cider'),[]);
 }finally{if(old===undefined)delete n.drinkOnly;else n.drinkOnly=old;}
});

test('legacy work inference counts all reserved encounters including a drink rematch',()=>{
 const w=W.fresh(),p={coins:50,drinks:{beer:1}};
 W.work(w,p);w.place='tavern';
 W.meet(w,()=>0);W.decline(w);
 W.meetWithDrink(w,p,'beer',()=>0);W.decline(w);
 delete w.workCount;
 assert.equal(w.slot,3);assert.equal(W.workCount(w),1);
});

test('preparing a drink never consumes time or inventory; waiting uses the prepared drink atomically',()=>{
 const w=W.fresh(),p={drinks:{beer:1,wine:1},coins:50};w.place='tavern';
 W.prepareDrink(w,p,'wine');assert.equal(w.tableDrink,'wine');assert.equal(w.slot,0);
 assert.deepEqual(p.drinks,{beer:1,wine:1});assert.deepEqual(W.tavernWaitCandidates(w,p),[]);
 const before=JSON.stringify({w,p});assert.throws(()=>W.waitInTavern(w,p,()=>0),/손님/);assert.equal(JSON.stringify({w,p}),before);
 W.prepareDrink(w,p,'beer');assert.deepEqual(W.tavernWaitCandidates(w,p),['oswin','edmund']);
 W.waitInTavern(w,p,()=>.999);assert.equal(w.encounter.npcId,'edmund');assert.equal(w.tableDrink,null);
 assert.equal(p.drinks.beer,0);assert.equal(p.drinks.wine,1);assert.equal(p.coins,50);assert.equal(w.slot,1);
 W.decline(w);assert.throws(()=>W.prepareDrink(w,p,'beer'));assert.equal(w.tableDrink,null);
 W.prepareDrink(w,p,'wine');W.prepareDrink(w,p,null);assert.equal(p.drinks.wine,1);assert.equal(w.slot,1);
 W.waitInTavern(w,p,()=>0);assert.equal(w.encounter.drink,undefined);
});

test('retry is 70 Kren in catalog and real Saltvik shop, sold stock persists',()=>{
 const R=require('../dist/rules.js'),w=W.fresh(),p={coins:84,owned:{bone:6},tokens:[]};
 assert.equal(R.TOKENS.retry.price,70);assert.equal(W.SALT_SHOP.retry.price,70);
 W.travel(w,p,()=>.5);w.place='shop';assert.equal(p.coins,69);
 assert.throws(()=>W.buy(w,p,'retry'),/소지금/);assert.equal(w.stock.retry,1);p.coins=70;
 const before=w.accounts.hester.coins;assert.equal(W.buy(w,p,'retry'),70);assert.equal(p.coins,0);
 assert.equal(w.accounts.hester.coins,before+70);assert.equal(w.stock.retry,0);assert.deepEqual(p.tokens,['retry']);
 const reload=JSON.parse(JSON.stringify(w));W.ensureRegions(reload);assert.equal(reload.stock.retry,0);
});

// Valcaron unique badge ownership and migration

const VALCARON_PRIZES=[
 ['gaston','rod'],
 ['eloise','libra']
];

function valcaronTrip(w,p,dest,rng=()=>.5){
 w.place='village';
 W.travel(w,p,rng,null,dest);

 while(w.journey){
  W.advanceJourney(w,p,rng);
 }

 assert.equal(w.region,dest);
}

function valcaronWorld(tokens=[]){
 const w=W.fresh();
 const p={
  coins:1000,
  owned:{bone:6},
  deck:Array(6).fill('bone'),
  tokens:[...tokens],
  token:null
 };

 for(const dest of ['saltvik','haarsternort','valcaron']){
  valcaronTrip(w,p,dest);
 }

 return {w,p};
}

test('first arrival in Valcaron introduces both unique badges exactly once',()=>{
 const {w,p}=valcaronWorld();

 assert.equal(w.visitedValcaron,true);
 assert.equal(W.regionMaxStake(w),80);

 for(const [id,badge] of VALCARON_PRIZES){
  const a=w.accounts[id];

  assert.equal(a.tokens.filter(t=>t===badge).length,1);
  assert.equal(a.token,badge);
  assert.equal(w.uniqueBadgeIntroduced[badge],true);
  assert.equal(p.tokens.includes(badge),false);
 }

 W.ensureSpecialBadges(w,p);

 for(const [id,badge] of VALCARON_PRIZES){
  assert.equal(
   w.accounts[id].tokens.filter(t=>t===badge).length,1
  );
 }
});

test('Valcaron first arrival never duplicates unique badges already owned by the player',()=>{
 const {w,p}=valcaronWorld(['rod','libra']);

 for(const [id,badge] of VALCARON_PRIZES){
  assert.equal(p.tokens.filter(t=>t===badge).length,1);
  assert.equal(w.accounts[id].tokens.includes(badge),false);
  assert.notEqual(w.accounts[id].token,badge);
  assert.equal(w.uniqueBadgeIntroduced[badge],true);
  assert.equal(W.specialOffer(w,id,p),null);
 }
});

test('Valcaron legacy saves introduce missing unique badges without resetting NPC accounts',()=>{
 const {w,p}=valcaronWorld();

 for(const [id,badge] of VALCARON_PRIZES){
  const a=w.accounts[id];

  a.tokens=['retry'];
  a.token='retry';
  a.coins=173;
  a.owned.marble=1;
  a.deck[0]='marble';

  delete w.uniqueBadgeIntroduced[badge];
 }

 const reload=JSON.parse(JSON.stringify(w));

 W.ensureRegions(reload);
 W.ensureSpecialBadges(reload,p);

 for(const [id,badge] of VALCARON_PRIZES){
  const a=reload.accounts[id];

  assert.equal(a.coins,173);
  assert.equal(a.owned.marble,1);
  assert.equal(a.deck[0],'marble');
  assert.ok(a.tokens.includes('retry'));
  assert.equal(a.tokens.filter(t=>t===badge).length,1);
  assert.equal(a.token,badge);
  assert.equal(reload.uniqueBadgeIntroduced[badge],true);
 }

 const snapshot=JSON.stringify(reload.accounts);

 W.ensureSpecialBadges(reload,p);
 W.ensureSpecialBadges(reload,p);

 assert.equal(JSON.stringify(reload.accounts),snapshot);
});

test('Valcaron legacy migration respects unique badges already owned by the player',()=>{
 const {w,p}=valcaronWorld();

 for(const [id,badge] of VALCARON_PRIZES){
  const a=w.accounts[id];

  a.tokens=['retry'];
  a.token='retry';
  p.tokens.push(badge);

  delete w.uniqueBadgeIntroduced[badge];
 }

 const reload=JSON.parse(JSON.stringify(w));

 W.ensureRegions(reload);
 W.ensureSpecialBadges(reload,p);

 for(const [id,badge] of VALCARON_PRIZES){
  assert.equal(p.tokens.filter(t=>t===badge).length,1);
  assert.equal(reload.accounts[id].tokens.includes(badge),false);
  assert.equal(reload.accounts[id].token,'retry');
  assert.equal(reload.uniqueBadgeIntroduced[badge],true);
 }
});

test('Valcaron special offers require 80 Kren regardless of ordinary NPC stake limits',()=>{
 const {w,p}=valcaronWorld();

 for(const [id,badge] of VALCARON_PRIZES){
  p.coins=79;
  assert.equal(W.specialOffer(w,id,p),null);

  p.coins=80;

  assert.deepEqual(
   W.specialOffer(w,id,p),
   {mode:'special-badge',stake:80,badge}
  );

  w.accounts[id].coins=0;

  assert.deepEqual(
   W.specialOffer(w,id,p),
   {mode:'special-badge',stake:80,badge}
  );

  p.tokens.push(badge);
  assert.equal(W.specialOffer(w,id,p),null);

  p.tokens=p.tokens.filter(t=>t!==badge);
 }

 assert.equal(W.specialOffer(w,'marcel',p),null);
});

test('Valcaron ordinary stakes remain within each NPC personal limits',()=>{
 const {w,p}=valcaronWorld();

 p.coins=1000;
 w.accounts.gaston.coins=1000;
 w.accounts.eloise.coins=1000;

 assert.deepEqual(
  W.stakeOptions('gaston',p,w.accounts.gaston,'valcaron'),
  [20,25,30,40,50,60,80]
 );

 assert.deepEqual(
  W.stakeOptions('eloise',p,w.accounts.eloise,'valcaron'),
  [20,25,30,40,50,60]
 );

 p.coins=59;

 assert.deepEqual(
  W.stakeOptions('gaston',p,w.accounts.gaston,'valcaron'),
  [20,25,30,40,50]
 );
});

test('won Valcaron unique badges never respawn after reload, rest or regional travel',()=>{
 const C=require('../dist/core.js');
 const R=require('../dist/rules.js');
 const {w,p}=valcaronWorld();

 for(const [id,badge] of VALCARON_PRIZES){
  const a=w.accounts[id];
  const offer=W.specialOffer(w,id,p);

  const terms=C.makeTerms(
   p,a,'special-badge',80,R.TOKENS,false,offer
  );

  C.settle(p,a,terms,'player');

  assert.equal(p.tokens.filter(t=>t===badge).length,1);
  assert.equal(a.tokens.includes(badge),false);
  assert.equal(W.specialOffer(w,id,p),null);
 }

 const reload=JSON.parse(JSON.stringify(w));

 W.ensureRegions(reload);
 W.ensureSpecialBadges(reload,p);

 for(let i=0;i<30;i++){
  W.rest(reload,()=>.5);
  W.ensureSpecialBadges(reload,p);
 }

 valcaronTrip(reload,p,'haarsternort');

 for(const [id] of VALCARON_PRIZES){
  assert.equal(W.specialOffer(reload,id,p),null);
 }

 valcaronTrip(reload,p,'valcaron');
 W.ensureSpecialBadges(reload,p);

 for(const [id,badge] of VALCARON_PRIZES){
  assert.equal(p.tokens.filter(t=>t===badge).length,1);
  assert.equal(reload.accounts[id].tokens.includes(badge),false);
  assert.notEqual(reload.accounts[id].token,badge);
  assert.equal(reload.uniqueBadgeIntroduced[badge],true);
  assert.equal(W.specialOffer(reload,id,p),null);
 }
});

function legacyValcaronLoadouts(w){
 delete w.valcaronLoadoutVersion;

 for(const id of Object.keys(W.VALCARON_NPCS)){
  const a=w.accounts[id];

  a.owned={bone:6};
  a.deck=Array(6).fill('bone');

  if(id==='marcel'||id==='remi'){
   a.tokens=[];
   a.token=null;
  }
 }
}

test('Valcaron loadout migration does nothing before the first visit',()=>{
 const w=W.fresh();
 const before=JSON.stringify(w);

 assert.equal(W.ensureValcaronLoadouts(w),false);
 assert.equal(JSON.stringify(w),before);
});

test('Valcaron legacy loadouts migrate once without resetting NPC finances',()=>{
 const {w,p}=valcaronWorld();
 legacyValcaronLoadouts(w);

 w.accounts.gaston.coins=173;
 w.accounts.paul.coins=27;
 w.accounts.eloise.coins=321;

 const coins=Object.fromEntries(
  Object.keys(W.VALCARON_NPCS).map(id=>[
   id,w.accounts[id].coins
  ])
 );

 const playerBefore=JSON.stringify(p);
 const reload=JSON.parse(JSON.stringify(w));

 W.ensureRegions(reload);

 assert.equal(W.ensureValcaronLoadouts(reload),true);
 assert.equal(reload.valcaronLoadoutVersion,1);

 const expected={
  gaston:['marble','marble','marble','marble','marble','marble'],
  paul:['painter','bone','bone','bone','bone','bone'],
  marcel:Array(6).fill('bone'),
  colette:Array(6).fill('bone'),
  remi:['balance','balance','bone','bone','bone','bone'],
  bastien:['dollmaker','dollmaker','dollmaker','bone','bone','bone'],
  eloise:['balance','balance','engraved','engraved','lapis','lapis']
 };

 for(const [id,deck] of Object.entries(expected)){
  const a=reload.accounts[id];

  assert.deepEqual(
   [...a.deck].sort(),
   [...deck].sort(),
   id
  );

  assert.equal(a.coins,coins[id],id);
 }

 assert.equal(reload.accounts.marcel.token,'temperance');
 assert.equal(reload.accounts.remi.token,'courage');
 assert.equal(reload.accounts.gaston.token,'rod');
 assert.equal(reload.accounts.eloise.token,'libra');

 assert.equal(JSON.stringify(p),playerBefore);

 const snapshot=JSON.stringify(reload);

 assert.equal(W.ensureValcaronLoadouts(reload),false);
 assert.equal(JSON.stringify(reload),snapshot);
});

test('Valcaron migration preserves previously acquired equipment and badges',()=>{
 const {w}=valcaronWorld();
 legacyValcaronLoadouts(w);

 const a=w.accounts.paul;

 a.owned.lapis=2;
 a.deck[0]='lapis';
 a.deck[1]='lapis';
 a.tokens=['luck'];
 a.token='luck';

 w.accounts.gaston.owned.marble=8;

 assert.equal(W.ensureValcaronLoadouts(w),true);

 assert.equal(a.owned.lapis,2);
 assert.equal(a.owned.painter,1);
 assert.equal(a.deck.filter(t=>t==='lapis').length,2);
 assert.equal(a.deck.filter(t=>t==='painter').length,1);

 assert.deepEqual(a.tokens,['luck']);
 assert.equal(a.token,'luck');

 assert.equal(w.accounts.gaston.owned.marble,8);
 assert.equal(
  w.accounts.gaston.deck.filter(t=>t==='marble').length,
  6
 );
});

test('Valcaron migrated equipment is never granted again after loss, reload or return travel',()=>{
 const {w,p}=valcaronWorld();
 legacyValcaronLoadouts(w);

 W.ensureValcaronLoadouts(w);

 const g=w.accounts.gaston;
 const m=w.accounts.marcel;

 g.owned.marble=5;
 g.deck[0]='bone';

 p.owned.marble=1;

 m.tokens=[];
 m.token=null;
 p.tokens.push('temperance');

 const reload=JSON.parse(JSON.stringify(w));

 W.ensureRegions(reload);
 W.ensureSpecialBadges(reload,p);

 assert.equal(W.ensureValcaronLoadouts(reload),false);

 valcaronTrip(reload,p,'haarsternort',()=>.9999);
 valcaronTrip(reload,p,'valcaron',()=>.9999);

 W.ensureValcaronLoadouts(reload);

 assert.equal(reload.valcaronLoadoutVersion,1);
 assert.equal(reload.accounts.gaston.owned.marble,5);

 assert.equal(
  reload.accounts.gaston.deck.filter(t=>t==='marble').length,
  5
 );

 assert.equal(p.owned.marble,1);

 assert.ok(
  !reload.accounts.marcel.tokens.includes('temperance')
 );

 assert.equal(reload.accounts.marcel.token,null);

 assert.equal(
  p.tokens.filter(t=>t==='temperance').length,
  1
 );
});
function outlawWorld(){
 const {w,p}=valcaronWorld();

 valcaronTrip(w,p,'aureliuskloster');
 valcaronTrip(w,p,'outlawden');

 p.drinks={};
 w.place='tavern';

 return {w,p};
}

test('Outlaw tavern sells exactly four local drinks',()=>{
 const {w,p}=outlawWorld();

 assert.deepEqual(Object.keys(W.drinkCatalog(w)),[
  'moonshine','grape-moonshine','rum','beer'
 ]);

 const before=p.coins;
 const slot=w.slot;

 for(const id of Object.keys(W.drinkCatalog(w))){
  assert.equal(W.buyDrink(w,p,id),W.DRINKS[id].price);
  assert.equal(p.drinks[id],1);
 }

 assert.equal(p.coins,before-16);
 assert.equal(w.slot,slot);
});

test('Outlaw drink invitations respect NPC preferences',()=>{
 const {w,p}=outlawWorld();

 const expected={
  moonshine:['wolf'],
  'grape-moonshine':['hassan'],
  rum:['alvida'],
  beer:['brook','robin']
 };

 for(const [drink,ids] of Object.entries(expected)){
  assert.deepEqual(
   [...W.drinkCandidates(w,drink)].sort(),
   [...ids].sort()
  );
 }

 W.buyDrink(w,p,'grape-moonshine');
 const e=W.meetWithDrink(w,p,'grape-moonshine',()=>0);

 assert.equal(e.npcId,'hassan');
 assert.equal(p.drinks['grape-moonshine'],0);
 assert.equal(w.slot,1);

 W.decline(w);
 assert.ok(!W.drinkCandidates(w,'grape-moonshine').includes('hassan'));

 w.slot=4;
 assert.ok(W.drinkCandidates(w,'moonshine').includes('goblin'));
});

test('Grape moonshine remains restricted outside Outlaw den',()=>{
 const w=W.fresh();
 const p={coins:100,drinks:{}};

 w.place='tavern';

 assert.ok(!W.drinkCatalog(w)['grape-moonshine']);
 assert.throws(()=>W.buyDrink(w,p,'grape-moonshine'));
 assert.equal(p.coins,100);
});

test('Krendel brandy cannot be purchased at the tavern',()=>{
 const {w,p}=outlawWorld();
 const before=p.coins;

 assert.ok(!W.drinkCatalog(w)['krendel-brandy']);
 assert.throws(()=>W.buyDrink(w,p,'krendel-brandy'));

 assert.equal(p.coins,before);
 assert.equal(w.stock['krendel-brandy'],1);
});
function outlawWorkWorld(){
 const {w,p}=outlawWorld();
 w.place='village';
 return {w,p};
}

test('Outlaw work initial roll and automatic locking',()=>{
 const {w,p}=outlawWorkWorld();
 const before=p.coins;
 const rolls=[.99,0,0,.99,0,0];

 const a=W.beginWork(w,()=>rolls.shift());

 assert.equal(a.dice.length,6);
 assert.equal(a.rerollsUsed,0);
 assert.deepEqual(a.held,[0,3]);
 assert.equal(W.toggleWork(w,0),false);
 assert.equal(W.toggleWork(w,1),false);
 assert.equal(W.workResult(w).amount,4);
 assert.equal(W.workResult(w).pay,0);
 assert.equal(w.slot,1);
 assert.equal(p.coins,before);
});

test('Outlaw work repeated rerolls preserve broken barrels',()=>{
 const {w}=outlawWorkWorld();
 const a=W.beginWork(w,()=>0);

 const rolls=[.99,0,0,0,0,0];
 assert.equal(W.rerollWork(w,()=>rolls.shift()),true);
 assert.deepEqual(a.held,[0]);

 let calls=0;
 assert.equal(W.rerollWork(w,()=>{
  calls++;
  return 0;
 }),true);

 assert.equal(calls,5);
 assert.equal(a.dice[0],5);
 assert.equal(a.rerollsUsed,2);
 assert.equal(W.workResult(w).pay,10);
 assert.equal(w.slot,1);
});

test('Outlaw work reward multiplier boundaries',()=>{
 const {w}=outlawWorkWorld();
 W.beginWork(w,()=>0);

 const cases=[
  [0,1,0],
  [1,1,6],
  [6,1,36],
  [7,1.5,63],
  [9,1.5,81],
  [10,2,120],
  [12,2,144],
  [13,3,234],
  [15,3,270],
  [16,5,480],
  [17,5,510]
 ];

 for(const [rounds,multiplier,pay] of cases){
  while(w.activeWork.rerollsUsed<rounds){
   assert.equal(W.rerollWork(w,()=>0),true);
  }

  const r=W.workResult(w);
  assert.equal(r.multiplier,multiplier);
  assert.equal(r.pay,pay);
 }
});

test('Outlaw work fractional rewards are rounded down',()=>{
 const {w}=outlawWorkWorld();
 const rolls=[.99,0,0,0,0,0];

 W.beginWork(w,()=>rolls.shift());

 for(let i=0;i<7;i++)W.rerollWork(w,()=>0);

 assert.equal(W.workResult(w).pay,52);
});

test('Outlaw work total destruction ends rerolls with zero pay',()=>{
 for(const initialBust of [true,false]){
  const {w,p}=outlawWorkWorld();
  const before=p.coins;

  W.beginWork(w,()=>initialBust?.99:0);

  if(!initialBust)W.rerollWork(w,()=>.99);

  assert.equal(w.activeWork.held.length,6);
  assert.equal(w.activeWork.rerolled,true);
  assert.equal(W.rerollWork(w,()=>0),false);
  assert.equal(W.workResult(w).pay,0);
  assert.equal(W.finishWork(w,p).pay,0);
  assert.equal(p.coins,before);
 }
});

test('Outlaw work settlement pays exactly once',()=>{
 const {w,p}=outlawWorkWorld();
 const before=p.coins;

 W.beginWork(w,()=>0);
 for(let i=0;i<3;i++)W.rerollWork(w,()=>0);

 assert.equal(W.finishWork(w,p).pay,18);
 assert.equal(p.coins,before+18);
 assert.equal(W.finishWork(w,p),null);
 assert.equal(p.coins,before+18);
});

test('Outlaw work survives save and reload',()=>{
 const {w}=outlawWorkWorld();
 const rolls=[.99,0,0,0,0,0];

 W.beginWork(w,()=>rolls.shift());
 W.rerollWork(w,()=>0);

 const reload=JSON.parse(JSON.stringify(w));
 W.ensureRegions(reload);
 W.ensureWork(reload);

 assert.deepEqual(reload.activeWork,w.activeWork);
 assert.equal(W.rerollWork(reload,()=>0),true);
 assert.equal(reload.activeWork.rerollsUsed,2);
 assert.deepEqual(reload.activeWork.held,[0]);
 assert.equal(W.workResult(reload).pay,10);
});

test('Outlaw work respects daily shift limit',()=>{
 const {w,p}=outlawWorkWorld();

 for(let i=0;i<2;i++){
  W.beginWork(w,()=>0);
  W.rerollWork(w,()=>0);
  W.finishWork(w,p);
 }

 assert.equal(w.workCount,2);
 assert.equal(w.slot,2);
 assert.equal(W.canWork(w),false);
 assert.throws(()=>W.beginWork(w));

 W.rest(w,()=>.5);
 assert.equal(w.workCount,0);
 assert.equal(W.canWork(w),true);
});

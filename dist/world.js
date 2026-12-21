/* Region and encounter state, independent of the game interface. */
(function(root,factory){
 const cjs=typeof module==='object'&&module.exports;
 const api=factory(cjs?require('./economy.js'):root.BramfieldEconomy);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BramfieldWorld=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
 'use strict';
 const KINGDOM=Object.freeze({id:'krendel',name:'크렌델 왕국',currency:'크렌',currencyCode:'Kren'});
 const SLOTS=5, WORK_LIMIT=2, TIMES=['아침','늦은 아침','정오','오후','저녁'];
 const SCENES=['dawn','day','day','dusk','dusk','night'];
 const LIGHTS=['dawn','late-morning','noon','afternoon','evening','night'];
 // The reservation spends one time slot immediately; the scene remains at the
 // hour of that encounter until it is completed or declined.
 function sceneSlot(w){return Number.isInteger(w.encounter?.slot)?w.encounter.slot:w.slot;}
 function sceneFor(place,slot,wide=false,region='bramfield'){
  const i=Math.max(0,Math.min(SLOTS,Number.isInteger(slot)?slot:0));
  const location=['village','tavern','shop'].includes(place)?place:'village';
  if(region==='saltvik')return {slot:i,time:TIMES[i]||'밤',light:LIGHTS[i],image:'assets/scenes/saltvik-'+(location==='tavern'?'outdoor-tavern':location)+'-'+SCENES[i]+'.webp'};
  return {slot:i,time:TIMES[i]||'밤',light:LIGHTS[i],image:'assets/scenes/'+location+(wide&&['tavern','shop'].includes(location)?'-wide':'')+'-'+SCENES[i]+'.webp'};
 }

 const NPCS={
  oswin:{name:'오스윈',role:'선술집 주인',coins:150,min:5,max:15,extra:[],badges:[],portrait:'assets/characters/oswin.webp',preferredDrinks:["beer"],weight:[5,4,2,4,6],line:'어서 오게. 한 판쯤 굴리고 갈 텐가?',style:'steady',skill:3},
  toby:{name:'토비',role:'농부의 아들',coins:80,min:5,max:20,extra:[],badges:[],portrait:'assets/characters/toby.webp',preferredDrinks:["cider"],weight:[2,3,5,5,4],line:'오늘은 운이 좋을 것 같아! 주사위 한 판 할래?',style:'bold',skill:1},
  edmund:{name:'에드먼드',role:'브램필드의 실력자',coins:200,min:5,max:10,extra:['oldwood'],badges:['oak'],specialBadge:'oak',portrait:'assets/characters/edmund.webp',preferredDrinks:["beer"],weight:[1,2,3,5,5],line:'운만 믿어서는 오래 버티기 어렵지. 자, 한 판 하지.',style:'calculated',skill:4,cashOnly:true},
  marta:{name:'마르타',role:'잡화점 상인',coins:350,min:10,max:30,extra:['farmer','wood'],badges:['luck'],portrait:'assets/characters/marta.webp',preferredDrinks:["wine"],weight:[1,1,2,3,5],line:'한 판 어떠세요? 저도 주사위라면 꽤 자신 있답니다.',style:'prudent',skill:3},
  elsie:{name:'엘시',role:'양치기',coins:100,min:0,max:5,extra:['shepherd'],badges:[],portrait:'assets/characters/elsie.webp',preferredDrinks:["mead"],weight:[5,4,4,2,1],line:'커다란 판돈은 부담스러워. 가볍게 한 판 어때?',style:'cautious',skill:2},
  felix:{name:'펠릭스',role:'떠돌이 행상',coins:250,min:10,max:25,extra:['farmer','wood','shepherd'],badges:['luck','retry'],portrait:'assets/characters/felix.webp',preferredDrinks:["mead"],weight:[1,2,2,4,5],line:'여행길에는 흥미로운 주사위가 참 많더군. 보여주지.',style:'bold',skill:4}
 };
 const SHOP={
  bone:{stock:12,price:6},
  farmer:{stock:2,price:24},
  wood:{stock:1,price:36},
  luck:{stock:1,price:48,badge:true}
 };
 const SALT_NPCS={
  rowan:{name:'로언',role:'선술집 주인',coins:190,min:10,max:25,extra:['wetwood'],badges:['retry'],preferredDrinks:["beer"],weight:[5,4,4,4,5],style:'steady',skill:3},
  bart:{name:'바트',role:'어부',coins:220,min:15,max:30,extra:['sinker','sinker','whalebone'],badges:['fish'],specialBadge:'fish',preferredDrinks:["moonshine"],weight:[1,2,3,5,5],style:'bold',skill:3},
  mira:{name:'미라',role:'그물 수선공',coins:180,min:10,max:25,extra:['shell','shell'],badges:['luck'],preferredDrinks:["cider"],weight:[4,4,3,3,2],style:'cautious',skill:3},
  ned:{name:'네드',role:'견습 어부',coins:85,min:0,max:10,extra:['wetwood'],badges:[],preferredDrinks:["beer"],weight:[3,4,4,5,4],style:'bold',skill:1},
  hester:{name:'헤스터',role:'잡화점 주인',coins:380,min:15,max:40,extra:['shell','sailor'],badges:['smith'],preferredDrinks:["wine"],weight:[1,1,1,2,5],style:'prudent',skill:4},
  howell:{name:'하웰',role:'은퇴한 선원',coins:250,min:10,max:20,extra:['sailor','sailor','whalebone'],badges:['compass'],specialBadge:'compass',preferredDrinks:["moonshine"],weight:[5,4,3,2,2],style:'calculated',skill:4},
  marena:{name:'마레나',role:'떠돌이 선원',coins:350,min:20,max:50,extra:['coral','whalebone','whalebone','sailor'],badges:['dawn'],preferredDrinks:["moonshine","wine"],weight:[1,2,2,3,3],style:'bold',skill:4}
 };
 for(const [id,n] of Object.entries(SALT_NPCS))n.portrait='assets/characters/'+id+'.webp';
 const ALL_NPCS={...NPCS,...SALT_NPCS};
 const SALT_SHOP={bone:{stock:8,price:6},wetwood:{stock:3,price:32},sinker:{stock:2,price:40},shell:{stock:2,price:55},luck:{stock:1,price:48,badge:true},retry:{stock:1,price:30,badge:true}};
 const TRADER_SHOPS={
  felix:{farmer:{stock:1,price:24},oldwood:{stock:1,price:40},ember:{stock:1,price:65},jade:{stock:1,price:65},brass:{stock:1,price:95},smith:{stock:1,price:90,badge:true}},
  marena:{sailor:{stock:1,price:65},whalebone:{stock:1,price:80},coral:{stock:1,price:100},ivory:{stock:1,price:55},dawn:{stock:1,price:110,badge:true}}
 };
 // Additional regions can list their own drinks here and set preferredDrinks
 // and drinkOnly on NPCs; time weights and presence still govern eligibility.
 const DRINKS=Object.freeze({
  beer:{name:'맥주',price:2},
  cider:{name:'사과주',price:3},
  mead:{name:'벌꿀술',price:4},
  wine:{name:'포도주',price:5},
  moonshine:{name:'밀주',price:4}
 });
 const REGIONS={
  bramfield:{name:'브램필드',tavern:'오스윈의 선술집',shopName:'마르타의 잡화점',merchant:'marta',tavernKeeper:'oswin',drinks:['beer','cider','mead','wine'],npcs:Object.keys(NPCS),shop:SHOP,maxStake:30,workPay:5,workName:'밀 수확하기',tavernDescription:'장작불과 주사위'},
  saltvik:{name:'살트비크',tavern:'로언의 야외 선술집',shopName:'헤스터의 잡화점',merchant:'hester',tavernKeeper:'rowan',drinks:['beer','cider','mead','wine','moonshine'],npcs:[...Object.keys(SALT_NPCS),'felix'],shop:SALT_SHOP,maxStake:50,workPay:7,workName:'생선 분류하기',tavernDescription:'바닷바람과 주사위'}
 };
 const TRAVEL_FARE=15;
 function regionInfo(w){return REGIONS[w.region]||REGIONS.bramfield;}
 function merchantId(w){return regionInfo(w).merchant;}
 function shopCatalog(w){return regionInfo(w).shop;}
 // Felix carries one bag of goods between regions; Marena trades only at the coast.
 function traderCatalog(w,id){
  if(id!=='felix'&&!(id==='marena'&&w.region==='saltvik'))return null;
  const stock=w.traderStock?.[id],display=w.traderDisplay?.[id];if(!stock)return null;
  return Object.fromEntries(Object.entries(TRADER_SHOPS[id]).filter(([item])=>stock[item]!==undefined&&(!display||display.includes(item))));
 }
 function ensureTraders(w){
  w.traderStock??={};w.traderDisplay??={};
  w.traderStock.felix??={farmer:1,oldwood:1,ember:1};
  w.traderDisplay.felix??=Object.keys(w.traderStock.felix).slice(0,3);
  if(w.visitedSaltvik){
   w.traderStock.marena??={sailor:1,whalebone:1,dawn:1};
   w.traderDisplay.marena??=Object.keys(w.traderStock.marena).slice(0,3);
  }
 }
 function currentStock(w,source=null){return source?w.traderStock?.[source]:w.stock;}
 function stockFor(shop){return Object.fromEntries(Object.entries(shop).map(([id,x])=>[id,x.stock]));}
 function introduceSaltvik(w,player){
  if(w.visitedSaltvik)return;
  w.stocks??={bramfield:w.stock};
  w.stocks.saltvik=stockFor(SALT_SHOP);
  for(const [id,n] of Object.entries(SALT_NPCS))w.accounts[id]=account(n);
  for(const [id,badge] of [['bart','fish'],['howell','compass']])if(player.tokens?.includes(badge)){const a=w.accounts[id];a.tokens=a.tokens.filter(t=>t!==badge);if(a.token===badge)a.token=null;}
  w.uniqueBadgeIntroduced??={};w.uniqueBadgeIntroduced.fish=true;w.uniqueBadgeIntroduced.compass=true;
  w.visitedSaltvik=true;ensureTraders(w);E.ensure(w);
 }
 // The same traveller account and daily presence are shared across both regions.
 function presentHere(w,id,region=w.region){
  if(!E.isPresent(w,id))return false;
  if(id==='felix')return (w.visitedSaltvik&&[4,5].includes(w.day%7)?'saltvik':'bramfield')===region;
  if(id==='marena')return region==='saltvik'&&w.day%5===0;
  return REGIONS[region]?.npcs.includes(id)||false;
 }
 function travelDestination(w){return w.region==='saltvik'?'bramfield':'saltvik';}
 function canTravel(w,player){return w.place==='village'&&!w.activeWork&&!w.encounter&&player.coins>=TRAVEL_FARE;}
 function travel(w,player,rng=Math.random){
  if(!canTravel(w,player))throw Error('지금은 길을 떠날 수 없다.');
  const dest=travelDestination(w);player.coins-=TRAVEL_FARE;
  rest(w,rng);if(dest==='saltvik')introduceSaltvik(w,player);
  w.stocks??={bramfield:w.stock};w.stocks[w.region]=w.stock;w.region=dest;w.stock=w.stocks[dest];w.place='village';return dest;
 }
 function ensureRegions(w){
  ensureTraders(w);
  if(!w.visitedSaltvik)return;
  w.stocks??={bramfield:stockFor(SHOP),saltvik:stockFor(SALT_SHOP)};
  w.stocks[w.region]=w.stock||w.stocks[w.region];w.stock=w.stocks[w.region];
 }
 function account(n){
  const owned={bone:6};for(const type of n.extra)owned[type]=(owned[type]||0)+1;
  return {coins:n.coins,owned,deck:[...Array(6-n.extra.length).fill('bone'),...n.extra],tokens:[...n.badges],token:n.badges[0]||null};
 }
 function fresh(){
  const w={region:'bramfield',day:1,slot:0,place:'village',encounter:null,met:{},drinkMet:{},tableDrink:null,matches:0,workCount:0,memories:{},economy:E.fresh(1),uniqueBadgeIntroduced:{oak:true},
   accounts:Object.fromEntries(Object.entries(NPCS).map(([id,n])=>[id,account(n)])),
   stock:Object.fromEntries(Object.entries(SHOP).map(([id,x])=>[id,x.stock]))};
  ensureTraders(w);return w;
 }
 function canSpend(w){return w.slot<SLOTS&&!w.encounter&&!w.activeWork;}
 // Older saves lack a work counter. Each spent slot was either a work shift
 // or a unique reserved NPC encounter (including declined encounters).
 function workCount(w){
  const count=Number.isInteger(w.workCount)?w.workCount:(w.slot||0)-Object.values(w.met||{}).reduce((sum,n)=>sum+(Number.isInteger(n)&&n>0?n:0),0);
  return Math.max(0,Math.min(WORK_LIMIT,count));
 }
 function canWork(w){return canSpend(w)&&workCount(w)<WORK_LIMIT;}
 // The same merchant can never be in the shop and tavern simultaneously.
 // Preserve an already-reserved encounter, including pre-schedule saves.
 function encounterPlace(e){return e?.place==='shop'?'shop':'tavern';}
 function merchantLocation(w,slot=sceneSlot(w)){
  if(w.encounter?.npcId===merchantId(w))return encounterPlace(w.encounter);
  if(slot>=SLOTS)return 'home';
  if(slot<4)return 'shop';
  // On travelling-trader absence days, Marta goes to the tavern too, so
  // five different opponents can still be met if the entire day is spent there.
  return w.day%2===1||!presentHere(w,'felix')?'tavern':'shop';
 }
 function shopOpen(w){return merchantLocation(w)==='shop';}
 function atTavern(w,id){
  return !!w.accounts[id]&&presentHere(w,id)&&(id!==merchantId(w)||merchantLocation(w,w.slot)==='tavern')&&(ALL_NPCS[id]?.weight?.[w.slot]||0)>0;
 }
 function tavernNpcs(w){
  if(!canSpend(w))return [];
  return regionInfo(w).npcs.filter(id=>!ALL_NPCS[id].drinkOnly&&!(w.met?.[id]>0)&&atTavern(w,id));
 }
 function drinkCatalog(w){
  return Object.fromEntries((regionInfo(w).drinks||[]).map(id=>[id,DRINKS[id]]).filter(([,d])=>d));
 }
 function drinkCount(player,id){
  const n=player.drinks?.[id];return Object.hasOwn(DRINKS,id)&&Number.isSafeInteger(n)&&n>0?n:0;
 }
 function drinkCandidates(w,id){
  if(!canSpend(w)||!Object.hasOwn(DRINKS,id))return [];
  // A drink may introduce a new NPC or recall one met earlier. Each NPC
  // accepts at most one drink invitation per day, even if they decline a wager.
  return regionInfo(w).npcs.filter(npc=>
   !w.drinkMet?.[npc]&&(w.met?.[npc]||0)<2&&atTavern(w,npc)&&
   ALL_NPCS[npc].preferredDrinks?.includes(id));
 }
 function canBuyDrink(w,player,id){
  const drink=drinkCatalog(w)[id],keeper=w.accounts[regionInfo(w).tavernKeeper];
  return w.place==='tavern'&&canSpend(w)&&!!drink&&!!keeper&&player.coins>=drink.price&&drinkCount(player,id)<Number.MAX_SAFE_INTEGER;
 }
 function buyDrink(w,player,id){
  if(!canBuyDrink(w,player,id))throw Error('지금은 술을 살 수 없다.');
  const drink=DRINKS[id],keeper=w.accounts[regionInfo(w).tavernKeeper];
  player.drinks??={};player.drinks[id]=drinkCount(player,id)+1;
  player.coins-=drink.price;keeper.coins+=drink.price;
  return drink.price;
 }
 // Setting a drink on the table only reserves the choice, not the inventory.
 function prepareDrink(w,player,id){
  if(w.place!=='tavern'||!canSpend(w))throw Error('지금은 잔을 준비할 수 없다.');
  if(id!==null&&!drinkCount(player,id))throw Error('준비한 술이 없다.');
  w.tableDrink=id;return id;
 }
 function tavernWaitCandidates(w,player){
  if(w.tableDrink)return drinkCount(player,w.tableDrink)?drinkCandidates(w,w.tableDrink):[];
  return tavernNpcs(w);
 }
 function waitInTavern(w,player,rng=Math.random){
  if(w.place!=='tavern'||!canSpend(w))throw Error('지금은 기다릴 수 없다.');
  // No fallback to an ordinary guest if a placed drink has no eligible guest.
  return w.tableDrink?meetWithDrink(w,player,w.tableDrink,rng):meet(w,rng);
 }
 function reserveEncounter(w,id,place,drink=null){
  const slot=w.slot;w.met??={};const seen=!!w.met[id];w.met[id]=(w.met[id]||0)+1;w.slot++;
  w.encounter={npcId:id,day:w.day,slot,place,started:false,offer:null};w.place=place;w.tableDrink=null;
  if(drink){w.drinkMet??={};w.drinkMet[id]=1;w.encounter.drink=drink;w.encounter.drinkRepeat=seen;}
  return w.encounter;
 }
 function meetMerchant(w){
  if(!canSpend(w)||w.place!=='shop'||!shopOpen(w)||w.met?.[merchantId(w)]>0||ALL_NPCS[merchantId(w)].drinkOnly)throw Error('지금은 상인과 한 판 할 수 없다.');
  return reserveEncounter(w,merchantId(w),'shop');
 }
 function weightedNpc(w,ids,rng){
  const weights=ids.map(id=>ALL_NPCS[id].weight[w.slot]);
  let pick=rng()*weights.reduce((a,b)=>a+b,0),i=weights.findIndex(weight=>(pick-=weight)<0);
  return ids[i<0?ids.length-1:i];
 }
 function meet(w,rng=Math.random){
  if(!canSpend(w))throw Error('오늘의 시간이 부족하거나 현재 만남을 끝내지 않았습니다.');
  const ids=tavernNpcs(w);
  if(!ids.length)throw Error('오늘은 더 이상 새로운 손님을 만날 수 없습니다.');
  return reserveEncounter(w,weightedNpc(w,ids,rng),'tavern');
 }
 function meetWithDrink(w,player,drink,rng=Math.random){
  if(w.place!=='tavern'||!canSpend(w))throw Error('지금은 잔을 권할 수 없다.');
  if(!drinkCount(player,drink))throw Error('권할 술이 없다.');
  const ids=drinkCandidates(w,drink);
  if(!ids.length)throw Error('이 잔을 반길 손님이 보이지 않는다.');
  const id=weightedNpc(w,ids,rng);
  player.drinks[drink]--;
  return reserveEncounter(w,id,'tavern',drink);
 }
 // NPC memories are compact per-person state, not a visible match-history log.
 function emptyMemory(){return {meetings:0,lastMeeting:null,matches:0,lastMatch:null,streak:{winner:null,count:0},claims:[]};}
 function memoryFor(w,id){return w.memories?.[id]||emptyMemory();}
 function recordMeeting(w,outcome){
  const e=w.encounter;if(!e)return;
  w.memories??={};const m=w.memories[e.npcId]??=emptyMemory();
  m.meetings++;m.lastMeeting={day:e.day,region:w.region,outcome};return m;
 }
 function recordMatch(w,m,details){
  if(!details||!['player','ai'].includes(details.winner))return;
  const {winner,mode,stake=0,result,scores}=details;
  const dice=[...(result?.dice||[])],badges=[...(result?.badges||[])],day=w.encounter.day;
  m.matches++;m.streak={winner,count:m.streak.winner===winner?m.streak.count+1:1};
  m.lastMatch={day,region:w.region,winner,mode,stake,coins:result?.coins||0,dice,badges,
   scores:{player:scores?.player||0,ai:scores?.ai||0}};
  // Ownership is by item type, so a claim is for that type, not a fictional
  // unique physical copy. Clear one claim when an equivalent item is won back.
  for(const [kind,ids] of [['dice',dice],['badge',badges]])for(const id of ids){
   const existing=m.claims.find(c=>c.kind===kind&&c.id===id);
   if(winner==='player'){
    if(existing){existing.count++;existing.day=day;}else m.claims.push({kind,id,count:1,day});
   }else if(existing){existing.count--;if(existing.count===0)m.claims=m.claims.filter(c=>c!==existing);}
  }
 }
 function claimFor(w,id,kind,eligible){
  return memoryFor(w,id).claims.filter(c=>c.kind===kind&&c.count>0&&eligible.includes(c.id)).sort((a,b)=>b.day-a.day)[0]||null;
 }
 function decline(w){if(!w.encounter||w.encounter.started)throw Error('진행 중인 대결은 건너뛸 수 없습니다.');recordMeeting(w,'declined');w.encounter=null;}
 function start(w){if(!w.encounter||w.encounter.started)throw Error('현재 만남에서는 더 이상 대결할 수 없습니다.');w.encounter.started=true;return w.encounter;}
 function finish(w,details=null){if(!w.encounter?.started)throw Error('진행 중인 대결이 없습니다.');const m=recordMeeting(w,'played');recordMatch(w,m,details);w.matches++;w.place=encounterPlace(w.encounter);w.encounter=null;}
 function rest(w,rng=Math.random){if(w.activeWork)throw Error('일을 마친 후 휴식하세요.');if(w.encounter?.started)throw Error('대결을 마친 후 휴식하세요.');if(w.encounter)decline(w);const next=w.day+1;
  ensureTraders(w);
  if(w.visitedSaltvik){
   w.stocks[w.region]=w.stock;const current=w.stock;w.stock=w.stocks.bramfield;
   try{E.advance(w,next,SHOP,rng);E.advanceSalt(w,next,SALT_SHOP,w.stocks.saltvik,rng);}finally{w.stock=current;}
  }else E.advance(w,next,SHOP,rng);
  E.advanceTraders(w,next,TRADER_SHOPS,rng);
  w.day=next;w.slot=0;w.met={};w.drinkMet={};w.tableDrink=null;w.matches=0;w.workCount=0;w.encounter=null;w.place='village';}
 // Work dice are fair six-sided dice, independent of the player's equipment.
 const WORK_JOBS=Object.freeze({
  bramfield:Object.freeze({count:5,faces:['stone','stone','wheat','wheat','wheat','bundle']}),
  saltvik:Object.freeze({count:6,faces:['herring','cod','flounder','sardine','mackerel','mullet']})
 });
 function workJob(w){return WORK_JOBS[w.region]||WORK_JOBS.bramfield;}
 function workFace(rng){return Math.min(5,Math.max(0,Math.floor(rng()*6)));}
 function beginWork(w,rng=Math.random){
  if(w.place!=='village'||!canWork(w))throw Error('지금은 일할 수 없다.');
  const job=workJob(w),slot=w.slot,count=workCount(w);
  const active={region:w.region,day:w.day,slot,dice:Array.from({length:job.count},()=>workFace(rng)),held:[],rerolled:false};
  w.slot++;w.workCount=count+1;w.activeWork=active;return active;
 }
 function ensureWork(w){
  const a=w.activeWork,job=workJob(w);
  if(!a||w.encounter||w.place!=='village'||a.region!==w.region||a.day!==w.day||a.slot!==w.slot-1||
    !Array.isArray(a.dice)||a.dice.length!==job.count||!a.dice.every(n=>Number.isInteger(n)&&n>=0&&n<6)||
    !Array.isArray(a.held)||!a.held.every(n=>Number.isInteger(n)&&n>=0&&n<job.count)||typeof a.rerolled!=='boolean'){
   delete w.activeWork;return null;
  }
  a.held=[...new Set(a.held)];return a;
 }
 function toggleWork(w,i){
  const a=w.activeWork;if(!a||a.rerolled||!Number.isInteger(i)||i<0||i>=a.dice.length)return false;
  if(a.held.includes(i))a.held=a.held.filter(n=>n!==i);else a.held.push(i);return true;
 }
 function rerollWork(w,rng=Math.random){
  const a=w.activeWork;if(!a||a.rerolled||a.held.length===a.dice.length)return false;
  a.dice=a.dice.map((n,i)=>a.held.includes(i)?n:workFace(rng));a.rerolled=true;return true;
 }
 function workResult(w){
  const a=w.activeWork;if(!a)return null;
  let amount,bonus;
  if(a.region==='saltvik'){
   const counts=Array(6).fill(0);for(const n of a.dice)counts[n]++;
   amount=counts.reduce((sum,n)=>sum+Math.floor(n/2),0);bonus=[0,1,2,4][amount];
  }else{
   amount=a.dice.reduce((sum,n)=>sum+(n<2?0:n===5?2:1),0);
   bonus=Math.min(3,Math.max(0,amount-4));
  }
  const base=regionInfo(w).workPay;return {amount,base,bonus,pay:base+bonus};
 }
 function finishWork(w,player){
  const result=workResult(w);if(!result)return null;
  player.coins+=result.pay;delete w.activeWork;return result;
 }
 function work(w,player){
  if(!canSpend(w))throw Error('오늘의 남은 시간이 없습니다.');
  const count=workCount(w);
  if(count>=WORK_LIMIT)throw Error('오늘은 더 이상 일거리가 없다.');
  w.slot++;w.workCount=count+1;const pay=regionInfo(w).workPay;player.coins+=pay;return pay;
 }
 // Special prizes are introduced exactly once, including older saves.
 function ensureSpecialBadges(w,player){
  w.uniqueBadgeIntroduced??={};
  for(const [id,n] of Object.entries(ALL_NPCS)){
   const badge=n.specialBadge;if(!badge||!w.accounts[id]||w.uniqueBadgeIntroduced[badge])continue;
   const a=w.accounts[id];
   if(!player.tokens.includes(badge)&&!a.tokens.includes(badge)){a.tokens.push(badge);a.token=badge;}
   w.uniqueBadgeIntroduced[badge]=true;
  }
 }
 function regionMaxStake(w={region:'bramfield'}){return regionInfo(w).maxStake;}
 function specialOffer(w,id,player){
  const n=ALL_NPCS[id],r=w.accounts[id],badge=n?.specialBadge,stake=regionMaxStake(w);
  if(!regionInfo(w).npcs.includes(id)||!badge||!r||!r.tokens.includes(badge)||player.tokens.includes(badge)||player.coins<stake)return null;
  return {mode:'special-badge',stake,badge};
 }
 function stakeOptions(npcId,player,rival,region='bramfield'){
  const n=ALL_NPCS[npcId];if(!n)return [];
  const max=npcId==='felix'&&region==='saltvik'?30:n.max;
  return [0,5,10,15,20,25,30,40,50].filter(x=>x>=n.min&&x<=max&&x<=player.coins&&x<=rival.coins);
 }
 function buy(w,player,id,source=null){
  const trader=source&&w.encounter?.npcId===source&&!w.encounter.started&&w.place===encounterPlace(w.encounter);
  if(source?!trader:!shopOpen(w)||w.encounter?.started||w.encounter?.npcId===merchantId(w))throw Error('지금은 물건을 살 수 없다.');
  const stock=currentStock(w,source),item=(source?traderCatalog(w,source):shopCatalog(w))?.[id];
  if(!item||!stock?.[id])throw Error('판매 재고가 없습니다.');
  if(player.coins<item.price)throw Error('소지금이 부족합니다.');
  player.coins-=item.price;w.accounts[source||merchantId(w)].coins+=item.price;stock[id]--;
  if(item.badge)player.tokens.push(id);else player.owned[id]=(player.owned[id]||0)+1;
  return item.price;
 }
 return Object.freeze({KINGDOM,SLOTS,WORK_LIMIT,TIMES,NPCS,ALL_NPCS,SALT_NPCS,SHOP,SALT_SHOP,REGIONS,DRINKS,TRAVEL_FARE,regionInfo,merchantId,shopCatalog,drinkCatalog,drinkCount,drinkCandidates,canBuyDrink,buyDrink,prepareDrink,tavernWaitCandidates,waitInTavern,meetWithDrink,traderCatalog,currentStock,travelDestination,canTravel,travel,ensureRegions,presentHere,encounterPlace,merchantLocation,shopOpen,tavernNpcs,meetMerchant,sceneSlot,sceneFor,fresh,memoryFor,claimFor,activityFor:E.activityFor,isPresent:E.isPresent,ensureEconomy:E.ensure,ensureSpecialBadges,regionMaxStake,specialOffer,canSpend,workCount,canWork,workJob,beginWork,ensureWork,toggleWork,rerollWork,workResult,finishWork,meet,decline,start,finish,rest,work,stakeOptions,buy});
});

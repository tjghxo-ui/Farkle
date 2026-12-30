/* Daily, off-screen NPC economy. No player assets or match rules are changed. */
(function(root,factory){
 const cjs=typeof module==='object'&&module.exports;
 const api=factory(cjs?require('./rules.js'):root.FarkleRules);
 if(cjs)module.exports=api;else root.BramfieldEconomy=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(R){
 'use strict';
 // Income is outside the tavern game. Spending rises gradually above the
 // household's usual savings; no account is reset to a prescribed balance.
 const PEOPLE={
  oswin:{income:[9,13],upkeep:6,comfort:250,reserve:32,dice:2,badges:1,period:5,offset:3,prefer:['farmer','brass','wood','oldwood','shepherd'],badge:['luck','retry','dawn','smith']},
  toby:{income:[5,9],upkeep:3,comfort:150,reserve:20,dice:2,badges:1,period:4,offset:3,repeat:true,prefer:['oldwood','onyx','farmer','wood','ember'],badge:['retry','luck','dawn','smith']},
  edmund:{income:[7,10],upkeep:4,comfort:260,reserve:55,dice:2,badges:0,period:5,offset:0,prefer:['brass','ember','farmer','oldwood','wood'],badge:['retry','dawn','luck','smith']},
  marta:{income:[9,13],upkeep:6,comfort:440,reserve:70,dice:3,badges:1,period:6,offset:1,prefer:['farmer','jade','brass','wood','shepherd'],badge:['luck','retry','smith','dawn']},
  elsie:{income:[4,7],upkeep:3,comfort:140,reserve:35,dice:1,badges:0,period:6,offset:3,prefer:['shepherd','farmer','jade','wood'],badge:['luck','retry','smith','dawn']},
  felix:{income:[11,17],upkeep:7,comfort:360,reserve:64,dice:4,badges:2,period:5,offset:1,prefer:['onyx','ember','brass','ivory','oldwood','farmer','jade','shepherd','wood'],badge:['dawn','retry','smith','luck']}
 };
 const IDS=Object.keys(PEOPLE);
 const SALT_PEOPLE={
  rowan:{income:[10,15],upkeep:7,comfort:300,reserve:45,dice:2,badges:1,period:5,offset:2,prefer:['wetwood','shell','sinker'],badge:['retry','luck']},
  bart:{income:[10,16],upkeep:7,comfort:380,reserve:50,dice:3,badges:0,period:5,offset:0,repeat:true,prefer:['whalebone','sinker','wetwood','shell'],badge:['fish']},
  mira:{income:[8,13],upkeep:5,comfort:300,reserve:45,dice:3,badges:1,period:6,offset:1,repeat:true,prefer:['shell','wetwood','sinker'],badge:['luck','retry']},
  ned:{income:[5,9],upkeep:3,comfort:160,reserve:24,dice:2,badges:1,period:6,offset:3,prefer:['wetwood','sinker','shell'],badge:['luck','retry']},
  hester:{income:[12,17],upkeep:8,comfort:480,reserve:75,dice:3,badges:1,period:6,offset:2,prefer:['shell','sailor','wetwood','sinker'],badge:['smith','luck','retry']},
  howell:{income:[9,13],upkeep:5,comfort:350,reserve:55,dice:3,badges:0,period:5,offset:4,prefer:['sailor','whalebone','shell','sinker'],badge:['compass']},
  marena:{income:[14,21],upkeep:9,comfort:520,reserve:85,dice:4,badges:1,period:7,offset:3,prefer:['coral','whalebone','sailor','ivory','shell'],badge:['dawn','retry','smith']}
 };
 const SALT_IDS=Object.keys(SALT_PEOPLE);
 Object.assign(PEOPLE,SALT_PEOPLE);
 const HAAR_POLICIES={katharina:[[16,24],12,900,5,['amethyst','brass','silver']],leonora:[[13,21],9,750,6,['navigator','whalebone','sailor']],kaspar:[[10,15],7,500,5,['sinker','leadweight']],balthazar:[[18,28],12,1500,6,['golden','amethyst','silver']],zahir:[[14,22],9,850,6,['ivorytusk','coral','sailor']],casano:[[5,11],8,1100,6,['rose','silver','brass']],hagen:[[13,19],8,550,5,['wetwood','sailor','sinker']],ishmael:[[10,16],6,400,3,['whalebone']],nichols:[[11,17],6,250,3,['leadweight','sailor']],raul:[[12,19],7,550,6,['sailor','sinker','whalebone']],sabina:[[14,22],9,650,5,['leadweight','shell']],milo:[[6,10],3,170,2,['trickwood']]};
 const HAAR_IDS=Object.keys(HAAR_POLICIES);
 for(const [id,[earn,upkeep,comfort,dice,prefer]] of Object.entries(HAAR_POLICIES))PEOPLE[id]={income:earn,upkeep,comfort,dice,prefer,badges:1,badge:[],reserve:30};
 
const VALCARON_POLICIES={
  gaston:  [[15,23],9,650,6,['marble','engraved','lapis']],
  paul:    [[3,8],5,120,1,['painter','unfinished']],
  marcel:  [[12,18],8,450,0,[]],
  colette: [[5,9],4,150,0,['painted','dollmaker']],
  remi:    [[8,12],5,220,2,['balance','lapis']],
  bastien: [[6,10],4,180,3,['dollmaker','engraved']],
  eloise:  [[15,22],9,700,6,['balance','engraved','lapis']]
};

const VALCARON_IDS=Object.keys(VALCARON_POLICIES);


const VALCARON_PURCHASE={
  gaston:{
    chance:.12,reserve:160,maxChanges:0,
    initial:{marble:6},
    initialBadge:null,
    dice:['marble','engraved','lapis'],
    badges:[]
  },
  paul:{
    chance:.02,reserve:70,maxChanges:1,
    initial:{painter:1,bone:5},
    initialBadge:null,
    dice:['unfinished'],
    badges:[]
  },
  marcel:{
    chance:.05,reserve:120,maxChanges:1,
    initial:{bone:6},
    initialBadge:'temperance',
    dice:['bone'],
    badges:['temperance','luck']
  },
  colette:{
    chance:.06,reserve:50,maxChanges:2,
    initial:{bone:6},
    initialBadge:null,
    dice:['painted','dollmaker'],
    badges:[]
  },
  remi:{
    chance:.20,reserve:60,maxChanges:3,
    initial:{balance:2,bone:4},
    initialBadge:'courage',
    dice:['balance','lapis'],
    badges:['courage','ascend']
  },
  bastien:{
    chance:.08,reserve:60,maxChanges:1,
    initial:{dollmaker:3,bone:3},
    initialBadge:null,
    dice:['dollmaker','engraved'],
    badges:[]
  },
  eloise:{
    chance:.15,reserve:150,maxChanges:3,
    initial:{balance:2,engraved:2,lapis:2},
    initialBadge:null,
    dice:['balance','engraved','lapis'],
    badges:[]
  }
};


for(const [id,[earn,upkeep,comfort,dice,prefer]] of Object.entries(VALCARON_POLICIES)){
  PEOPLE[id]={
    income:earn,
    upkeep,
    comfort,
    dice,
    prefer,
    badges:1,
    badge:[],
    reserve:30
  };
}

const AURELIUSKLOSTER_POLICIES={
  otto:   [[12,18],7,450],
  fritz:  [[13,20],6,450],
  traube: [[14,21],8,450],
  kunz:   [[6,10],5,150],
  thomas: [[8,12],4,300]
};

const AURELIUSKLOSTER_PURCHASE={
  otto:{
    chance:.08,reserve:120,maxChanges:2,
    initial:{bone:6},
    initialBadge:'humility',
    dice:['grapevine','monastery'],
    badges:['humility','temperance']
  },
  fritz:{
    chance:.15,reserve:100,maxChanges:3,
    initial:{grapevine:2,bone:4},
    initialBadge:'applause',
    dice:['grapevine'],
    badges:['applause']
  },
  traube:{
    chance:.20,reserve:100,maxChanges:3,
    initial:{barrel:3,bone:3},
    initialBadge:'courage',
    dice:['barrel','grapevine'],
    badges:['courage','applause']
  },
  kunz:{
    chance:.10,reserve:40,maxChanges:2,
    initial:{bone:6},
    initialBadge:null,
    dice:['barrel','grapevine'],
    badges:['humility']
  },
  thomas:{
    chance:.05,reserve:80,maxChanges:1,
    initial:{monastery:2,bone:4},
    initialBadge:'temperance',
    dice:['monastery'],
    badges:['temperance','humility']
  }
};

const AURELIUSKLOSTER_IDS=
  Object.keys(AURELIUSKLOSTER_POLICIES);

for(const [id,[earn,upkeep,comfort]]
  of Object.entries(AURELIUSKLOSTER_POLICIES)){
  PEOPLE[id]={
    income:earn,
    upkeep,
    comfort,
    reserve:30,
    dice:0,
    badges:0,
    prefer:[],
    badge:[]
  };
}

const MONASTERY_POLICIES={
 benedict:[[18,25],8,900,{monastery:6},null],
 agnes:[[12,17],6,450,{shepherd:4,monastery:2},'piety'],
 anselm:[[10,15],5,350,{bone:6},null],
 rupert:[[8,12],5,200,{lapis:2,bone:4},'courage'],
 dietrich:[[18,25],10,700,{mercenary:4,balance:2},'prudence'],
 ambrosius:[[12,18],5,600,{unfinished:4,marble:2},'justice']
};
const MONASTERY_IDS=Object.keys(MONASTERY_POLICIES);
const MONASTERY_PURCHASE={};
for(const [id,[earn,upkeep,comfort,initial,badge]] of Object.entries(MONASTERY_POLICIES)){
 PEOPLE[id]={income:earn,upkeep,comfort,reserve:30,
  dice:0,badges:0,prefer:[],badge:[]};
 MONASTERY_PURCHASE[id]={initial,initialBadge:badge,
  dice:Object.keys(initial).filter(t=>t!=='bone'),
  badges:badge?[badge]:[],maxChanges:0};
}
const OUTLAW_POLICIES={
 cornelis:[[25,40],20,2500,{devil:3,dragonbone:3},null],
 hassan:[[15,25],12,1800,{fraud:6},'forgery'],
 headless_horseman:[[10,20],5,1000,{devil:6},'initiative'],
 alvida:[[22,30],20,3500,{navigator:2,coral:2,golden:2},'deception'],
 goblin:[[40,60],15,2500,{goblin:4,devil:2},'forgery'],
 brook:[[20,30],12,800,{mercenary:4,devil:2},'courage'],
 wolf:[[25,40],12,1000,{barrel:4,farmer:2},'temperance'],
 robin:[[9,13],8,200,{bone:2,goblin:2,unfinished:1,trickwood:1},'thief']
};

const OUTLAW_IDS=Object.keys(OUTLAW_POLICIES);
const OUTLAW_PURCHASE={};

for(const [id,[earn,upkeep,comfort,initial,badge]]
 of Object.entries(OUTLAW_POLICIES)){
 PEOPLE[id]={
  income:earn,upkeep,comfort,reserve:30,
  dice:0,badges:0,prefer:[],badge:[]
 };
 OUTLAW_PURCHASE[id]={
  initial,initialBadge:badge,
  dice:Object.keys(initial).filter(t=>t!=='bone'),
  badges:badge?[badge]:[],
  maxChanges:0
 };
}
function thomasRegion(day){
 return day%3===0?'aureliuskloster':'monastery';
}

 const TRAVEL_IDS=['lothar','konrad','beggar','adela','albrecht','matthias','bruno','lucian','clara','alonso','beatrice','fortunatus'];
 const TRAVEL_CAP=[2,2,0,2,3,2,2,4,5,2,2,6];
 for(const [i,id] of TRAVEL_IDS.entries())PEOPLE[id]={income:[5,10],upkeep:5,comfort:id==='fortunatus'?650:350,reserve:30,dice:TRAVEL_CAP[i],badges:1,prefer:[],badge:[]};


 const TRADER_DICE=['ivory','ember','jade','onyx','brass','oldwood'];
 const TRADER_BADGES=['retry','smith','dawn','luck'];
 const record=()=>({lastWork:null,lastPurchase:null,lastLoadout:null,lastTrip:null});
 function fresh(day=1){return {updatedDay:day,people:Object.fromEntries(IDS.map(id=>[id,record()])),lastDelivery:null};}
 function ensure(w){
  if(!w.economy||!Number.isInteger(w.economy.updatedDay))w.economy=fresh(w.day);
  w.economy.people??={};
  for(const id of IDS)w.economy.people[id]??=record();
  if(w.visitedSaltvik)for(const id of SALT_IDS)w.economy.people[id]??=record();
  if(w.visitedHaarsternort)for(const id of HAAR_IDS)w.economy.people[id]??=record();
  if(w.visitedValcaron)for(const id of VALCARON_IDS)w.economy.people[id]??=record();
  if(w.visitedAureliuskloster){
  for(const id of AURELIUSKLOSTER_IDS){
    w.economy.people[id]??=record();
  }
}
  if(w.visitedMonastery){
   w.economy.monasteryUpdatedDay??=w.day;
   for(const id of [...MONASTERY_IDS,'thomas']){
    w.economy.people[id]??=record();
   }
  }
  if(w.visitedOutlawden){
    w.economy.outlawUpdatedDay??=w.day;
    for(const id of OUTLAW_IDS){
      w.economy.people[id]??=record();
    }
  }
  for(const id of TRAVEL_IDS)if(w.accounts?.[id])w.economy.people[id]??=record();

  return w.economy;
 }
 function activityFor(w,id){return w.economy?.people?.[id]||record();}
 function isPresent(w,id){
  const trip=activityFor(w,id).lastTrip;
  return !trip||w.day<trip.departDay||w.day>=trip.returnDay;
 }
 const rand=(rng,n)=>Math.min(n-1,Math.max(0,Math.floor(rng()*n)));
 const countSpecial=a=>Object.entries(a.owned).reduce((sum,[id,n])=>sum+(id!=='bone'&&R.TYPES[id]?n:0),0);
 const countBadges=a=>new Set(a.tokens.filter(id=>R.TOKENS[id]?.kind==='general')).size;
 const affordable=(a,policy,price)=>a.coins-price>=policy.reserve;
 function rank(list,id){const i=list.indexOf(id);return i<0?list.length:i;}
 function orderedDice(a,p){
  const ids=Object.keys(a.owned).filter(id=>id!=='bone'&&R.TYPES[id]&&a.owned[id]>0);
  ids.sort((x,y)=>rank(p.prefer,x)-rank(p.prefer,y)||x.localeCompare(y));
  const deck=[];
  for(const id of ids){const copies=Math.min(a.owned[id],6-deck.length);for(let n=0;n<copies;n++)deck.push(id);}
  return [...Array(6-deck.length).fill('bone'),...deck];
 }
 function income(w,id,day,rng){
  const a=w.accounts[id],p=PEOPLE[id],r=activityFor(w,id),gross=p.income[0]+rand(rng,p.income[1]-p.income[0]+1);
  a.coins+=gross;
  const expense=Math.min(a.coins,p.upkeep+Math.floor(Math.max(0,a.coins-p.comfort)/24));
  a.coins-=expense;r.lastWork={day,gross,expense,net:gross-expense};
 }
 // A small paid shipment every fourth day, at most one copy of each special
 // item and three basic dice. It fills shortages only; no unlimited stock.
 function deliver(w,shop,day){
  const a=w.accounts.marta,items={},reserve=PEOPLE.marta.reserve;let paid=0;
  for(const id of ['farmer','wood','luck','bone']){
   if(!shop[id])continue;
   const unit=Math.max(1,Math.ceil(shop[id].price*.6)),missing=Math.max(0,shop[id].stock-(w.stock[id]||0));
   const n=Math.min(missing,id==='bone'?3:1,Math.max(0,Math.floor((a.coins-reserve)/unit)));
   if(!n)continue;
   a.coins-=unit*n;paid+=unit*n;w.stock[id]=(w.stock[id]||0)+n;items[id]=n;
  }
  if(Object.keys(items).length)w.economy.lastDelivery={day,items,paid};
 }
 function acquire(w,id,item,day,source,price,shop,seller='marta',stock=w.stock){
  const a=w.accounts[id],p=PEOPLE[id],kind=shop?shop[item].badge?'badge':'dice':R.TOKENS[item]?'badge':'dice';
  if(!affordable(a,p,source==='ownShop'?0:price))return false;
  if(shop&&!(stock[item]>0))return false;
  // All money and stock movements are real. The merchant's own shop withdrawal
  // moves stock to her personal bag, rather than paying herself.
  const paid=source==='ownShop'?0:price;
  a.coins-=paid;
  if(shop){
   stock[item]--;
   if(id!==seller)w.accounts[seller].coins+=paid;
  }
  if(kind==='badge')a.tokens.push(item);
  else a.owned[item]=(a.owned[item]||0)+1;
  activityFor(w,id).lastPurchase={day,kind,id:item,source,price:paid};
  return true;
 }
 function localCandidate(w,id,shop){
  const a=w.accounts[id],p=PEOPLE[id],dice=countSpecial(a),badges=countBadges(a);
  // The itinerant trader mostly buys from his routes, but can replace lost
  // essentials locally. Protect affordable supplies for the player too.
  const wantsDice=dice<(id==='felix'?2:p.dice);
  const wantsBadge=badges<(id==='felix'?1:p.badges);
  const can=t=>shop[t]&&w.stock[t]>0&&affordable(a,p,id==='marta'?0:shop[t].price);
  const localBadge=wantsBadge&&!a.tokens.includes('luck')&&can('luck')?'luck':null;
  if(dice>0&&badges===0&&localBadge)return localBadge;
  if(wantsDice){
   const candidates=['farmer','wood'].filter(t=>can(t)&&(a.owned[t]||0)<2);
   candidates.sort((x,y)=>p.repeat?(rank(p.prefer,x)-rank(p.prefer,y)||(a.owned[x]||0)-(a.owned[y]||0)):((a.owned[x]||0)-(a.owned[y]||0)||rank(p.prefer,x)-rank(p.prefer,y)));
   if(candidates.length)return candidates[0];
  }
  return localBadge;
 }
 function travelTrade(w,day,rng){
  const id='felix',a=w.accounts[id],p=PEOPLE[id],dice=countSpecial(a),badges=countBadges(a);
  let choices=[];
  if(badges<p.badges&&(badges===0||dice>=p.dice)){
   choices=TRADER_BADGES.filter(t=>!a.tokens.includes(t)&&affordable(a,p,R.TOKENS[t].price));
  }
  // The traveller has a bounded reserve of special dice: one extra slot is
  // allowed for rotating gear, never a new rare die every day without need.
  if(!choices.length&&dice<p.dice+1){
   choices=TRADER_DICE.filter(t=>!a.owned[t]&&affordable(a,p,R.TYPES[t].price));
  }
  if(!choices.length&&badges<p.badges){
   choices=TRADER_BADGES.filter(t=>!a.tokens.includes(t)&&affordable(a,p,R.TOKENS[t].price));
  }
  if(!choices.length)return;
  const item=choices[rand(rng,choices.length)],price=(R.TYPES[item]||R.TOKENS[item]).price;
  acquire(w,id,item,day,'travel',price,null);
 }
 function equip(w,id,day,trip){
  const a=w.accounts[id],p=PEOPLE[id],r=activityFor(w,id),before=[...a.deck],oldToken=a.token;
  const next=orderedDice(a,p);
  // Preserve a legal existing dice order if it is the same multiset.
  if([...before].sort().join('|')!==[...next].sort().join('|'))a.deck=next;
  const purchase=r.lastPurchase?.day===day?r.lastPurchase:null;
  if(purchase?.kind==='badge'&&a.tokens.includes(purchase.id))a.token=purchase.id;
  else if(!a.tokens.includes(a.token)){
   const candidates=[...new Set(a.tokens)].filter(t=>R.TOKENS[t]);
   candidates.sort((x,y)=>rank(p.badge,x)-rank(p.badge,y)||x.localeCompare(y));a.token=candidates[0]||null;
  }else if(trip&&id==='felix'){
   // On his periodic buying trip he may return with a different badge kit.
   const others=[...new Set(a.tokens)].filter(t=>t!==a.token&&R.TOKENS[t]);
   if(others.length)a.token=others[0];
  }
  if(before.join('|')!==a.deck.join('|')||oldToken!==a.token)r.lastLoadout={day,deck:[...a.deck],token:a.token,source:purchase?'purchase':trip&&id==='felix'?'travel':'equipment'};
 }
 function advance(w,day,shop,rng=Math.random){
  const e=ensure(w);
  if(day<=e.updatedDay)return false;
  // Older saves start here, not with a fabricated history of past transactions.
  for(const id of IDS)income(w,id,day,rng);
  const shipmentDay=day%4===0;
  if(shipmentDay)deliver(w,shop,day);
  const traveler=activityFor(w,'felix');
  if(day%7===6)traveler.lastTrip={departDay:day,returnDay:day+1};
  const trip=traveler.lastTrip?.returnDay===day;
  if(trip)travelTrade(w,day,rng);
  if(day>=3&&!shipmentDay){
   // One local sale per day; rotating priority prevents the same rich buyer
   // from always arriving first. Delivery days are reserved for the player.
   const offset=day%IDS.length,order=[...IDS.slice(offset),...IDS.slice(0,offset)];
   for(const id of order){
    const p=PEOPLE[id],r=activityFor(w,id);
    if(day%p.period!==p.offset||r.lastPurchase?.day===day||(id==='felix'&&(traveler.lastTrip?.departDay===day||(w.visitedSaltvik&&[4,5].includes(day%7))||(w.visitedHaarsternort&&day%7===3))))continue;
    const choice=localCandidate(w,id,shop);
    if(choice&&acquire(w,id,choice,day,id==='marta'?'ownShop':'shop',shop[choice].price,shop))break;
   }
  }
  for(const id of IDS)equip(w,id,day,trip);
  e.updatedDay=day;return true;
 }
 // Independent Saltvik shops and residents advance once on every world day.
 function advanceSalt(w,day,shop,stock,rng=Math.random){
  const e=ensure(w);
  if(!w.visitedSaltvik||e.saltUpdatedDay>=day)return false;
  for(const id of SALT_IDS)income(w,id,day,rng);
  if(day%4===0){
   const a=w.accounts.hester,items={};let paid=0;
   for(const [id,item] of Object.entries(shop)){
    const unit=Math.max(1,Math.ceil(item.price*.6)),n=Math.min(Math.max(0,item.stock-(stock[id]||0)),id==='bone'?3:1,Math.max(0,Math.floor((a.coins-PEOPLE.hester.reserve)/unit)));
    if(n){a.coins-=n*unit;paid+=n*unit;stock[id]=(stock[id]||0)+n;items[id]=n;}
   }
   if(Object.keys(items).length)e.lastSaltDelivery={day,items,paid};
  }else if(day>=3){
   const offset=day%SALT_IDS.length,order=[...SALT_IDS.slice(offset),...SALT_IDS.slice(0,offset)];
   for(const id of order){
    const p=PEOPLE[id],a=w.accounts[id];
    if(day%p.period!==p.offset)continue;
    const can=t=>shop[t]&&stock[t]>0&&affordable(a,p,id==='hester'?0:shop[t].price);
    const candidates=[];
    if(countBadges(a)<p.badges)candidates.push(...p.badge.filter(t=>!a.tokens.includes(t)&&can(t)));
    if(countSpecial(a)<p.dice)candidates.push(...p.prefer.filter(t=>can(t)&&(a.owned[t]||0)<(p.repeat?3:2)));
    const item=candidates[0];
    if(item&&acquire(w,id,item,day,id==='hester'?'ownShop':'shop',shop[item].price,shop,'hester',stock))break;
   }
  }
  for(const id of SALT_IDS)equip(w,id,day,false);
  e.saltUpdatedDay=day;return true;
 }
 // Travelling merchandise is independent of the owner's playing equipment and
 // updates even while the player has not visited Saltvik. Never refill on a regional transition.
 function advanceTraders(w,day,traderShops,rng=Math.random){
  const e=ensure(w);if(e.tradersUpdatedDay>=day)return false;
  for(const id of ['felix','marena','zahir']){
   const stock=w.traderStock?.[id],a=w.accounts[id],catalog=traderShops[id];
   if(!stock||!a)continue;
   const supply=id==='felix'?day%7===4:id==='zahir'?day%10===0:day%5===0;
   const returnTrip=id==='felix'&&day%7===0;
   if(!supply&&!returnTrip)continue;
   let bought=null;
   if(supply){
    for(const item of Object.keys(stock))if(stock[item]<=0)delete stock[item];
    const candidates=Object.keys(catalog).filter(item=>!stock[item]&&affordable(a,PEOPLE[id],Math.ceil(catalog[item].price*.6)));
    if(candidates.length){
     bought=candidates[rand(rng,candidates.length)];const paid=Math.ceil(catalog[bought].price*.6);
     a.coins-=paid;stock[bought]=1;
     e.traderDeliveries??={};e.traderDeliveries[id]={day,item:bought,paid};
    }
   }
   // Rotate the assortment at each supply arrival and Felix's return trip.
   // Unsold merchandise is retained, and only three items are shown at once.
   const items=Object.keys(stock).filter(t=>t!==bought&&stock[t]>0),offset=items.length?day%items.length:0;
   w.traderDisplay[id]=[...(bought?[bought]:[]),...items.slice(offset),...items.slice(0,offset)].slice(0,3);
  }
  e.tradersUpdatedDay=day;return true;
 }
 function advanceTravel(w,day,rng=Math.random){
  const e=ensure(w);if(e.travelUpdatedDay>=day)return false;
  for(const id of TRAVEL_IDS)if(w.accounts[id])income(w,id,day,rng);
  e.travelUpdatedDay=day;return true;
 }
 function advanceHaar(w,day,rng=Math.random,shops={}){
  const e=ensure(w);if(!w.visitedHaarsternort||e.haarUpdatedDay>=day)return false;
  for(const id of HAAR_IDS)if(w.accounts[id])income(w,id,day,rng);
  // Real, separate stock ledgers and finite owner funds; no stock reset on visits.
  if(day%4===0){
   for(const [sid,entry] of Object.entries(shops)){
    const stock=w.haarShops?.[sid],owner=w.accounts[entry.merchant];if(!stock||!owner)continue;
    const missing=Object.keys(entry.shop).filter(t=>(stock[t]||0)<entry.shop[t].stock);
    const rare=missing.filter(t=>entry.rare.includes(t)),picked=rare.length?rare[rand(rng,rare.length)]:null;
    let paid=0;const items={};
    for(const id of missing){
     if(entry.rare.includes(id)&&id!==picked)continue;
     const item=entry.shop[id],unit=Math.ceil(item.price*.6);
     if(owner.coins-unit<PEOPLE[entry.merchant].reserve)continue;
     const quantity=Math.min(item.stock-(stock[id]||0),id==='bone'?3:1,Math.floor((owner.coins-PEOPLE[entry.merchant].reserve)/unit));
     if(quantity<=0)continue;
     stock[id]=(stock[id]||0)+quantity;owner.coins-=quantity*unit;paid+=quantity*unit;items[id]=quantity;
    }
    if(paid){e.haarDeliveries??={};e.haarDeliveries[sid]={day,items,paid};}
   }
  }else if(day>=3){
   // At most one local equipment purchase per day, with rotating priority.
   const offset=day%HAAR_IDS.length,order=[...HAAR_IDS.slice(offset),...HAAR_IDS.slice(0,offset)];
   let done=false;
   for(const id of order){
    const a=w.accounts[id],p=PEOPLE[id];if(!a||countSpecial(a)>=p.dice||id==='zahir'&&day%10>=8)continue;
    for(const [sid,entry] of Object.entries(shops)){
     const stock=w.haarShops?.[sid];if(!stock||!w.accounts[entry.merchant])continue;
     const item=p.prefer.find(t=>entry.shop[t]&&stock[t]>0&&affordable(a,p,id===entry.merchant?0:entry.shop[t].price));
     if(item&&acquire(w,id,item,day,id===entry.merchant?'ownShop':'shop',entry.shop[item].price,entry.shop,entry.merchant,stock)){done=true;break;}
    }
    if(done)break;
   }
  }
  for(const id of HAAR_IDS)if(w.accounts[id])equip(w,id,day,false);
  e.haarUpdatedDay=day;return true;
 }


function canBuyValcaron(w,id,item,shop,reserve){
  const a=w.accounts[id];
  const farm=!!AURELIUSKLOSTER_PURCHASE[id];
  const region=farm?'aureliuskloster':'valcaron';
  const merchant=farm?'fritz':'eloise';
  const stock=w.stocks?.[region];
  const product=shop[item];

  if(!a||!w.accounts[merchant]||!stock||!product){
    return false;
  }

  if(!(stock[item]>0)||product.drink)return false;

  if(product.badge){
    if(R.TOKENS[item]?.kind!=='general')return false;
    if(a.tokens.includes(item))return false;
  }else{
    if(!R.TYPES[item]||item==='painter')return false;
  }

  const price=id===merchant?0:product.price;

  return a.coins-price>=reserve;
}


function buyValcaron(w,id,item,day,shop,reserve){
  if(!canBuyValcaron(w,id,item,shop,reserve)){
    return false;
  }

  if(activityFor(w,id).lastPurchase?.day===day){
    return false;
  }

  const farm=!!AURELIUSKLOSTER_PURCHASE[id];
  const region=farm?'aureliuskloster':'valcaron';
  const merchant=farm?'fritz':'eloise';

  return acquire(
    w,
    id,
    item,
    day,
    id===merchant?'ownShop':'shop',
    shop[item].price,
    shop,
    merchant,
    w.stocks[region]
  );
}


function shopValcaronNpc(w,id,day,shop,rng){
  const a=w.accounts[id];
  const policy=
  VALCARON_PURCHASE[id]||
  AURELIUSKLOSTER_PURCHASE[id];

  if(!a||!policy)return false;

  if(activityFor(w,id).lastPurchase?.day===day){
    return false;
  }

  const recoveryReserve=PEOPLE[id].reserve;

  // 1. Replace missing original dice.
  const missing=Object.entries(policy.initial)
    .filter(([item,count])=>
      (a.owned[item]||0)<count
      &&canBuyValcaron(
        w,id,item,shop,recoveryReserve
      )
    )
    .map(([item])=>item);

  if(missing.length&&rng()<.80){
    const item=missing[rand(rng,missing.length)];

    return buyValcaron(
      w,id,item,day,shop,recoveryReserve
    );
  }

  // 2. Replace a lost original general badge.
  const badge=policy.initialBadge;

  if(
    badge
    &&!a.tokens.includes(badge)
    &&canBuyValcaron(
      w,id,badge,shop,recoveryReserve
    )
    &&rng()<.60
  ){
    return buyValcaron(
      w,id,badge,day,shop,recoveryReserve
    );
  }

  // 3. Optional purchases.
  if(rng()>=policy.chance)return false;

  const choices=[];

  for(const item of policy.dice){
    const initial=policy.initial[item]||0;

    // Bound the personal collection.
    const limit=Math.max(initial,1)
      +Math.max(1,policy.maxChanges);

    if((a.owned[item]||0)>=limit)continue;

    if(canBuyValcaron(
      w,id,item,shop,policy.reserve
    )){
      choices.push(item);
    }
  }

  for(const item of policy.badges){
    if(canBuyValcaron(
      w,id,item,shop,policy.reserve
    )){
      choices.push(item);
    }
  }

  if(!choices.length)return false;

  const item=choices[rand(rng,choices.length)];

  return buyValcaron(
    w,id,item,day,shop,policy.reserve
  );
}



function equipValcaron(w,id,day){
  const a=w.accounts[id];
  const policy=
    VALCARON_PURCHASE[id]||
    AURELIUSKLOSTER_PURCHASE[id]||
    MONASTERY_PURCHASE[id]||
    OUTLAW_PURCHASE[id];
  const r=activityFor(w,id);
  const before=[...a.deck];
  const oldToken=a.token;

  const available={...a.owned};
  const next=[];

  function add(type){
    if(
      next.length>=6
      ||!R.TYPES[type]
      ||!(available[type]>0)
    ){
      return false;
    }

    next.push(type);
    available[type]--;
    return true;
  }

  // Restore the original character loadout.
  for(const [type,count] of Object.entries(policy.initial)){
    for(let i=0;i<count;i++){
      if(!add(type))break;
    }
  }

  // Fill missing slots using owned basic dice.
  while(add('bone')){}

  // If necessary, use other owned dice.
  const candidates=Object.keys(available)
    .filter(type=>type!=='bone'&&R.TYPES[type])
    .sort((x,y)=>
      rank(policy.dice,x)-rank(policy.dice,y)
      ||x.localeCompare(y)
    );

  for(const type of candidates){
    while(add(type)){}
  }

  function changes(deck){
    const remaining={...policy.initial};
    let matched=0;

    for(const type of deck){
      if((remaining[type]||0)>0){
        remaining[type]--;
        matched++;
      }
    }

    return deck.length-matched;
  }

  // Optional equipment changes within the character limit.
  for(const type of policy.dice){
    if(type==='bone')continue;

    const original=policy.initial[type]||0;

    const limit=original+policy.maxChanges;

    while(
      next.length===6
      &&available[type]>0
      &&next.filter(t=>t===type).length<limit
      &&changes(next)<policy.maxChanges
    ){
      let index=next.lastIndexOf('bone');

      // Eloise may rotate her three preferred dice types.
      if(index<0&&id==='eloise'){
        index=next.findIndex(t=>
          t!==type
          &&next.filter(x=>x===t).length>1
        );
      }

      if(index<0)break;

      const replaced=next[index];
      const trial=[...next];
      trial[index]=type;

      if(changes(trial)>policy.maxChanges){
        break;
      }

      next[index]=type;
      available[type]--;
      available[replaced]=(available[replaced]||0)+1;
    }
  }

  // Preserve the existing order when the multiset is unchanged.
  if(
    next.length===6
    &&[...before].sort().join('|')
      !==[...next].sort().join('|')
  ){
    a.deck=next;
  }

  // Unique badges always take priority.
  const unique=a.tokens.find(
    type=>R.TOKENS[type]?.kind==='unique'
  );

  const preferred=policy.badges.find(
    type=>a.tokens.includes(type)&&R.TOKENS[type]
  );

  if(unique){
    a.token=unique;
  }else if(preferred){
    a.token=preferred;
  }else if(
    !a.tokens.includes(a.token)
    ||!R.TOKENS[a.token]
  ){
    a.token=a.tokens.find(
      type=>R.TOKENS[type]
    )||null;
  }

  if(
    before.join('|')!==a.deck.join('|')
    ||oldToken!==a.token
  ){
    r.lastLoadout={
      day,
      deck:[...a.deck],
      token:a.token,
      source:'equipment'
    };
  }
}
 


function deliverValcaron(w,day,shop,rareStock,rng){
  const stock=w.stocks?.valcaron;
  const owner=w.accounts.eloise;

  if(!stock||!owner)return;

  const reserve=PEOPLE.eloise.reserve;
  const missing=Object.keys(shop).filter(
    id=>(stock[id]||0)<shop[id].stock
  );

  // Select at most one rare item per delivery.
  const rare=missing.filter(
    id=>rareStock.includes(id)
  );

  const picked=rare.length
    ?rare[rand(rng,rare.length)]
    :null;

  const items={};
  let paid=0;

  for(const id of missing){
    if(rareStock.includes(id)&&id!==picked){
      continue;
    }

    const item=shop[id];
    const unit=Math.ceil(item.price*.6);

    const shortage=Math.max(
      0,item.stock-(stock[id]||0)
    );

    const affordableQuantity=Math.max(
      0,Math.floor((owner.coins-reserve)/unit)
    );

    const quantity=Math.min(
      shortage,
      item.restock??1,
      affordableQuantity
    );

    if(quantity<=0)continue;

    stock[id]=(stock[id]||0)+quantity;
    owner.coins-=quantity*unit;

    paid+=quantity*unit;
    items[id]=quantity;
  }

  if(paid>0){
    w.economy.lastValcaronDelivery={
      day,
      items,
      paid
    };
  }
}



function advanceValcaron(
  w,
  day,
  rng=Math.random,
  shop={},
  rareStock=[]
){
  const e=ensure(w);

  if(!w.visitedValcaron||e.valcaronUpdatedDay>=day){
    return false;
  }

  // Daily income and living expenses.
  for(const id of VALCARON_IDS){
    if(w.accounts[id]){
      income(w,id,day,rng);
    }
  }

  // Paid deliveries every fourth world day.
  const shipmentDay=day%4===0;

  if(shipmentDay){
    deliverValcaron(
      w,day,shop,rareStock,rng
    );
  }


  // NPC shopping every fourth day,
  // two days after the scheduled delivery.
  if(day%4===2){
    const offset=Math.floor(day/4)%VALCARON_IDS.length;

    const order=[
      ...VALCARON_IDS.slice(offset),
      ...VALCARON_IDS.slice(0,offset)
    ];

    for(const id of order){
      if(w.accounts[id]){
        shopValcaronNpc(w,id,day,shop,rng);
      }
    }
  }


  for(const id of VALCARON_IDS){
    if(w.accounts[id]){
      equipValcaron(w,id,day);
    }
  }

  e.valcaronUpdatedDay=day;
  return true;
}

function deliverAureliuskloster(
 w,day,shop,
 region='aureliuskloster',
 ownerId='fritz',
 deliveryKey='lastAureliusklosterDelivery'
){
  const stock=w.stocks?.[region];
  const owner=w.accounts[ownerId];

  if(!stock||!owner)return;

  const reserve=PEOPLE[ownerId].reserve;
  const items={};
  let paid=0;

  for(const [id,item] of Object.entries(shop)){
    const unit=Math.ceil(item.price*.6);

    const missing=Math.max(
      0,item.stock-(stock[id]||0)
    );

    const affordable=Math.max(
      0,Math.floor((owner.coins-reserve)/unit)
    );

    const quantity=Math.min(
      missing,
      item.restock??1,
      affordable
    );

    if(quantity<=0)continue;

    stock[id]=(stock[id]||0)+quantity;
    owner.coins-=quantity*unit;

    paid+=quantity*unit;
    items[id]=quantity;
  }

  if(paid>0){
    w.economy[deliveryKey]={
      day,
      items,
      paid
    };
  }
}

function advanceAureliuskloster(
  w,
  day,
  rng=Math.random,
  shop={}
){
  const e=ensure(w);

  if(
    !w.visitedAureliuskloster
    ||e.aureliusklosterUpdatedDay>=day
  ){
    return false;
  }

  for(const id of AURELIUSKLOSTER_IDS){
    if(w.accounts[id]&&
      !(id==='thomas'&&w.visitedMonastery&&thomasRegion(day)==='monastery')){
      income(w,id,day,rng);
    }
  }

  if(day%4===0){
    deliverAureliuskloster(w,day,shop);
  }

  if(day%4===2){
    const offset=
      Math.floor(day/4)%AURELIUSKLOSTER_IDS.length;

    const order=[
      ...AURELIUSKLOSTER_IDS.slice(offset),
      ...AURELIUSKLOSTER_IDS.slice(0,offset)
    ];

    for(const id of order){
      if(w.accounts[id]&&
         (id!=='thomas'||thomasRegion(day)==='aureliuskloster')){
        shopValcaronNpc(w,id,day,shop,rng);
      }
    }
  }

  for(const id of AURELIUSKLOSTER_IDS){
    if(w.accounts[id]&&
      !(id==='thomas'&&w.visitedMonastery&&thomasRegion(day)==='monastery')){
      equipValcaron(w,id,day);

    }
  }

  e.aureliusklosterUpdatedDay=day;

  return true;
}
function recoverMonastery(w,id,day,shop,rng){
 const a=w.accounts[id],stock=w.stocks?.monastery;
 const policy=MONASTERY_PURCHASE[id]||AURELIUSKLOSTER_PURCHASE[id];
 if(!a||!stock||!policy||!w.accounts.ambrosius||
    activityFor(w,id).lastPurchase?.day===day)return false;

 function available(item){
  const product=shop[item];
  if(!product||!stock[item]||product.drink||item==='bone')return false;
  if(product.badge&&R.TOKENS[item]?.kind!=='general')return false;
  if(!product.badge&&!R.TYPES[item])return false;
  return affordable(a,PEOPLE[id],id==='ambrosius'?0:product.price);
 }
 function buy(item){
  return acquire(w,id,item,day,id==='ambrosius'?'ownShop':'shop',
   shop[item].price,shop,'ambrosius',stock);
 }

 const missing=Object.entries(policy.initial)
  .filter(([item,count])=>(a.owned[item]||0)<count&&available(item))
  .map(([item])=>item);

 if(missing.length&&rng()<.80)return buy(missing[rand(rng,missing.length)]);
 const badge=policy.initialBadge;
 if(badge&&!a.tokens.includes(badge)&&available(badge)&&rng()<.60)return buy(badge);
 return false;
}
function advanceMonastery(w,day,rng=Math.random,shop={}){
 const e=ensure(w);
 if(!w.visitedMonastery||e.monasteryUpdatedDay>=day)return false;
 const ids=[...MONASTERY_IDS];
 if(!w.visitedAureliuskloster||thomasRegion(day)==='monastery')ids.push('thomas');

 for(const id of ids)if(w.accounts[id])income(w,id,day,rng);
 if(day%4===0)deliverAureliuskloster(w,day,shop,
  'monastery','ambrosius','lastMonasteryDelivery');
 if(day%4===2){
  const offset=Math.floor(day/4)%ids.length;
  for(const id of [...ids.slice(offset),...ids.slice(0,offset)])
   recoverMonastery(w,id,day,shop,rng);
 }
 for(const id of ids)if(w.accounts[id])equipValcaron(w,id,day);
 e.monasteryUpdatedDay=day;
 return true;
}

function recoverOutlaw(w,id,day,shop,rng){
 const a=w.accounts[id];
 const stock=w.stocks?.outlawden;
 const policy=OUTLAW_PURCHASE[id];

 if(!a||!stock||!policy||!w.accounts.goblin||
    activityFor(w,id).lastPurchase?.day===day)return false;

 function available(item){
  const product=shop[item];

  if(!product||!stock[item]||product.drink||item==='bone')
   return false;

  if(product.badge&&R.TOKENS[item]?.kind!=='general')
   return false;

  if(!product.badge&&!R.TYPES[item])
   return false;

  return affordable(
   a,PEOPLE[id],id==='goblin'?0:product.price
  );
 }

 function buy(item){
  return acquire(
   w,id,item,day,
   id==='goblin'?'ownShop':'shop',
   shop[item].price,shop,'goblin',stock
  );
 }

 const missing=Object.entries(policy.initial)
  .filter(([item,count])=>
   (a.owned[item]||0)<count&&available(item)
  )
  .map(([item])=>item);

 if(missing.length&&rng()<.80)
  return buy(missing[rand(rng,missing.length)]);

 const badge=policy.initialBadge;

 if(badge&&!a.tokens.includes(badge)&&
    available(badge)&&rng()<.60)
  return buy(badge);

 return false;
}

function advanceOutlaw(w,day,rng=Math.random,shop={}){
 const e=ensure(w);

 if(!w.visitedOutlawden||e.outlawUpdatedDay>=day)
  return false;

 for(const id of OUTLAW_IDS){
  if(w.accounts[id])income(w,id,day,rng);
 }

 if(day%4===0){
  const replenishable=Object.fromEntries(
   Object.entries(shop).filter(([id,item])=>
    id!=='krendel-brandy'&&item.restock!==0
   )
  );

  deliverAureliuskloster(
   w,day,replenishable,
   'outlawden','goblin','lastOutlawDelivery'
  );
 }

 if(day%4===2){
  const offset=Math.floor(day/4)%OUTLAW_IDS.length;

  const order=[
   ...OUTLAW_IDS.slice(offset),
   ...OUTLAW_IDS.slice(0,offset)
  ];

  for(const id of order)
   recoverOutlaw(w,id,day,shop,rng);
 }

 for(const id of OUTLAW_IDS){
  if(w.accounts[id])equipValcaron(w,id,day);
 }

 e.outlawUpdatedDay=day;
 return true;
}

return Object.freeze({
  PEOPLE,
  thomasRegion,
  advanceMonastery,
  fresh,
  ensure,
  activityFor,
  isPresent,
  advance,
  advanceSalt,
  advanceTraders,
  advanceTravel,
  advanceHaar,
  advanceValcaron,
  advanceAureliuskloster,
  advanceOutlaw,
});

});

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
 function sceneFor(place,slot,wide=false){
  const i=Math.max(0,Math.min(SLOTS,Number.isInteger(slot)?slot:0));
  const location=['village','tavern','shop'].includes(place)?place:'village';
  return {slot:i,time:TIMES[i]||'밤',light:LIGHTS[i],image:'assets/scenes/'+location+(wide&&['tavern','shop'].includes(location)?'-wide':'')+'-'+SCENES[i]+'.webp'};
 }

 const NPCS={
  oswin:{name:'오스윈',role:'선술집 주인',coins:150,min:5,max:15,extra:[],badges:[],portrait:'assets/characters/oswin.webp',weight:[5,4,2,4,6],line:'어서 오게. 한 판쯤 굴리고 갈 텐가?',style:'steady',skill:3},
  toby:{name:'토비',role:'농부의 아들',coins:80,min:5,max:20,extra:[],badges:[],portrait:'assets/characters/toby.webp',weight:[2,3,5,5,4],line:'오늘은 운이 좋을 것 같아! 주사위 한 판 할래?',style:'bold',skill:1},
  edmund:{name:'에드먼드',role:'브램필드의 실력자',coins:200,min:5,max:10,extra:['oldwood'],badges:['oak'],specialBadge:'oak',portrait:'assets/characters/edmund.webp',weight:[1,2,3,5,5],line:'운만 믿어서는 오래 버티기 어렵지. 자, 한 판 하지.',style:'calculated',skill:4,cashOnly:true},
  marta:{name:'마르타',role:'잡화점 상인',coins:350,min:10,max:30,extra:['farmer','wood'],badges:['luck'],portrait:'assets/characters/marta.webp',weight:[1,1,2,3,5],line:'장사도 주사위도 결국 선택이 중요하지.',style:'prudent',skill:3},
  elsie:{name:'엘시',role:'양치기',coins:100,min:0,max:5,extra:['shepherd'],badges:[],portrait:'assets/characters/elsie.webp',weight:[5,4,4,2,1],line:'커다란 판돈은 부담스러워. 가볍게 한 판 어때?',style:'cautious',skill:2},
  felix:{name:'펠릭스',role:'떠돌이 행상',coins:250,min:10,max:25,extra:['farmer','wood','shepherd'],badges:['luck','retry'],portrait:'assets/characters/felix.webp',weight:[1,2,2,4,5],line:'여행길에는 흥미로운 주사위가 참 많더군. 보여주지.',style:'bold',skill:4}
 };
 const SHOP={
  bone:{stock:12,price:6},
  farmer:{stock:2,price:24},
  wood:{stock:1,price:36},
  luck:{stock:1,price:48,badge:true}
 };
 function account(n){
  const owned={bone:6};for(const type of n.extra)owned[type]=(owned[type]||0)+1;
  return {coins:n.coins,owned,deck:[...Array(6-n.extra.length).fill('bone'),...n.extra],tokens:[...n.badges],token:n.badges[0]||null};
 }
 function fresh(){
  return {region:'bramfield',day:1,slot:0,place:'village',encounter:null,met:{},matches:0,workCount:0,memories:{},economy:E.fresh(1),uniqueBadgeIntroduced:{oak:true},
   accounts:Object.fromEntries(Object.entries(NPCS).map(([id,n])=>[id,account(n)])),
   stock:Object.fromEntries(Object.entries(SHOP).map(([id,x])=>[id,x.stock]))};
 }
 function canSpend(w){return w.slot<SLOTS&&!w.encounter;}
 // Older saves lack a work counter. Each spent slot was either a work shift
 // or a unique reserved NPC encounter (including declined encounters).
 function workCount(w){
  const count=Number.isInteger(w.workCount)?w.workCount:(w.slot||0)-Object.values(w.met||{}).filter(n=>n>0).length;
  return Math.max(0,Math.min(WORK_LIMIT,count));
 }
 function canWork(w){return canSpend(w)&&workCount(w)<WORK_LIMIT;}
 // The same merchant can never be in the shop and tavern simultaneously.
 // Preserve an already-reserved encounter, including pre-schedule saves.
 function encounterPlace(e){return e?.place==='shop'?'shop':'tavern';}
 function merchantLocation(w,slot=sceneSlot(w)){
  if(w.encounter?.npcId==='marta')return encounterPlace(w.encounter);
  if(slot>=SLOTS)return 'home';
  if(slot<4)return 'shop';
  // On travelling-trader absence days, Marta goes to the tavern too, so
  // five different opponents can still be met if the entire day is spent there.
  return w.day%2===1||!E.isPresent(w,'felix')?'tavern':'shop';
 }
 function shopOpen(w){return merchantLocation(w)==='shop';}
 function tavernNpcs(w){
  if(!canSpend(w))return [];
  return Object.keys(NPCS).filter(id=>!(w.met?.[id]>0)&&E.isPresent(w,id)&&(id!=='marta'||merchantLocation(w,w.slot)==='tavern'));
 }
 function reserveEncounter(w,id,place){
  const slot=w.slot;w.met??={};w.met[id]=1;w.slot++;
  w.encounter={npcId:id,day:w.day,slot,place,started:false,offer:null};w.place=place;return w.encounter;
 }
 function meetMerchant(w){
  if(!canSpend(w)||w.place!=='shop'||!shopOpen(w)||w.met?.marta>0)throw Error('지금은 마르타와 한 판 할 수 없다.');
  return reserveEncounter(w,'marta','shop');
 }
 function meet(w,rng=Math.random){
  if(!canSpend(w))throw Error('오늘의 시간이 부족하거나 현재 만남을 끝내지 않았습니다.');
  const slot=w.slot;
  const entries=tavernNpcs(w).map(id=>[id,NPCS[id]]);
  if(!entries.length)throw Error('오늘은 더 이상 새로운 손님을 만날 수 없습니다.');
  const weights=entries.map(([id,n])=>n.weight[slot]);
  let pick=rng()*weights.reduce((a,b)=>a+b,0),i=weights.findIndex(weight=>(pick-=weight)<0);
  if(i<0)i=entries.length-1;
  return reserveEncounter(w,entries[i][0],'tavern');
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
 function rest(w,rng=Math.random){if(w.encounter?.started)throw Error('대결을 마친 후 휴식하세요.');if(w.encounter)decline(w);const next=w.day+1;E.advance(w,next,SHOP,rng);w.day=next;w.slot=0;w.met={};w.matches=0;w.workCount=0;w.encounter=null;w.place='village';}
 function work(w,player){
  if(!canSpend(w))throw Error('오늘의 남은 시간이 없습니다.');
  const count=workCount(w);
  if(count>=WORK_LIMIT)throw Error('오늘은 더 이상 일거리가 없다.');
  w.slot++;w.workCount=count+1;player.coins+=5;return 5;
 }
 // Special prizes are introduced exactly once, including older saves.
 function ensureSpecialBadges(w,player){
  w.uniqueBadgeIntroduced??={};
  for(const [id,n] of Object.entries(NPCS)){
   const badge=n.specialBadge;if(!badge||w.uniqueBadgeIntroduced[badge])continue;
   const a=w.accounts[id];
   if(!player.tokens.includes(badge)&&!a.tokens.includes(badge)){a.tokens.push(badge);a.token=badge;}
   w.uniqueBadgeIntroduced[badge]=true;
  }
 }
 function regionMaxStake(){return Math.max(...Object.values(NPCS).map(n=>n.max));}
 function specialOffer(w,id,player){
  const n=NPCS[id],r=w.accounts[id],badge=n?.specialBadge,stake=regionMaxStake();
  if(!badge||!r||!r.tokens.includes(badge)||player.tokens.includes(badge)||player.coins<stake)return null;
  return {mode:'special-badge',stake,badge};
 }
 function stakeOptions(npcId,player,rival){
  const n=NPCS[npcId];if(!n)return [];
  return [0,5,10,15,20,25,30].filter(x=>x>=n.min&&x<=n.max&&x<=player.coins&&x<=rival.coins);
 }
 function buy(w,player,id){
  if(!shopOpen(w)||w.encounter?.started||w.encounter?.npcId==='marta')throw Error('지금은 물건을 살 수 없다.');
  const item=SHOP[id];if(!item||!w.stock[id])throw Error('판매 재고가 없습니다.');
  if(player.coins<item.price)throw Error('소지금이 부족합니다.');
  player.coins-=item.price;w.accounts.marta.coins+=item.price;w.stock[id]--;
  if(item.badge)player.tokens.push(id);else player.owned[id]=(player.owned[id]||0)+1;
  return item.price;
 }
 return Object.freeze({KINGDOM,SLOTS,WORK_LIMIT,TIMES,NPCS,SHOP,encounterPlace,merchantLocation,shopOpen,tavernNpcs,meetMerchant,sceneSlot,sceneFor,fresh,memoryFor,claimFor,activityFor:E.activityFor,isPresent:E.isPresent,ensureEconomy:E.ensure,ensureSpecialBadges,regionMaxStake,specialOffer,canSpend,workCount,canWork,meet,decline,start,finish,rest,work,stakeOptions,buy});
});

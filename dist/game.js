'use strict';
const {TYPES,TOKENS,scoring,legalChoices,rollValue}=FarkleRules;
const AI=FarkleAI,Dialogue=FarkleDialogue;
const Core=FarkleCore,World=BramfieldWorld;
const $=id=>document.getElementById(id);
const MODE_LABELS={cash:'크렌 내기',dice:'특수 주사위 내기',badge:'징표 내기','special-badge':'특수 징표 내기','dice-all':'전부 걸기'};
const STORAGE='ember-farkle-v3';
function getDefault(){return {coins:50,owned:{bone:6},deck:Array(6).fill('bone'),tokens:[],token:null,drinks:{},wins:0,losses:0,sound:true};}

function normalizeAccount(account,fallback){
 const base={...fallback,...(account||{})},owned={bone:Math.max(6,Number.isInteger(base.owned?.bone)?base.owned.bone:6)},deck=[];
 for(const id of Object.keys(TYPES))if(id!=='bone'&&Number.isInteger(base.owned?.[id])&&base.owned[id]>0)owned[id]=base.owned[id];
 const used={};
 for(const id of Array.isArray(base.deck)?base.deck.slice(0,6):[]){
  if(id!=='bone'&&TYPES[id]&&(used[id]||0)<(owned[id]||0)){deck.push(id);used[id]=(used[id]||0)+1}else deck.push('bone');
 }
 while(deck.length<6)deck.push('bone');
 const tokens=Array.isArray(base.tokens)?base.tokens.filter(id=>TOKENS[id]):[];
 return {...base,coins:Number.isFinite(base.coins)?Math.max(0,Math.floor(base.coins)):fallback.coins,owned,deck,tokens,token:tokens.includes(base.token)?base.token:null};
}
function loadGame(){
 const fallback=getDefault();
 const empty=()=>({profile:fallback,world:World.fresh(),match:null});
 try {
  const raw=JSON.parse(localStorage.getItem(STORAGE));
  const legacy=raw?null:(JSON.parse(localStorage.getItem('ember-farkle-v2'))?.profile||JSON.parse(localStorage.getItem('ember-farkle-v1')));
  const saved=raw?.profile||legacy;
  if(!saved)return empty();
  const profile=normalizeAccount(saved,fallback);delete profile.rival;
  profile.drinks=Object.fromEntries(Object.keys(World.DRINKS).map(id=>[id,World.drinkCount(profile,id)]).filter(([,n])=>n>0));
  const world=World.REGIONS[raw?.world?.region]?raw.world:World.fresh();
  const defaults=World.fresh();
  world.memories??={};world.met??={};world.drinkMet??={};
  if(world.encounter?.npcId){
   const e=world.encounter;world.place=World.encounterPlace(e);world.met[e.npcId]=Math.max(e.drinkRepeat?2:1,world.met[e.npcId]||0);
   if(e.drink)world.drinkMet[e.npcId]=1;
  }
  world.workCount=World.workCount(world);
  for(const id of Object.keys(World.NPCS))world.accounts[id]=normalizeAccount(world.accounts[id],defaults.accounts[id]);
  for(const [id,n] of Object.entries(World.SALT_NPCS))if(world.accounts[id])world.accounts[id]=normalizeAccount(world.accounts[id],{coins:n.coins,owned:{bone:6},deck:Array(6).fill('bone'),tokens:[],token:null});
  // A prepared drink survives a reload at the tavern, but never leaves the
  // tavern's table. It remains the player's property until a guest arrives.
  world.tableDrink=world.place==='tavern'&&World.canSpend(world)&&World.drinkCount(profile,world.tableDrink)?world.tableDrink:null;
  World.ensureRegions(world);
  for(const [id,n] of Object.entries(World.MONASTERY_NPCS)){
   if(world.accounts[id]){
    world.accounts[id]=normalizeAccount(
     world.accounts[id],
     {coins:n.coins,owned:{bone:6},deck:Array(6).fill('bone'),tokens:[],token:null}
    );
   }
  }
  World.ensureRegions(world);
  for(const [id,n] of Object.entries(World.HAAR_NPCS))if(world.accounts[id])world.accounts[id]=normalizeAccount(world.accounts[id],{coins:n.coins,owned:{bone:6},deck:Array(6).fill('bone'),tokens:[],token:null});
  for(const [id,n] of Object.entries(World.VALCARON_NPCS))if(world.accounts[id])world.accounts[id]=normalizeAccount(world.accounts[id],{coins:n.coins,owned:{bone:6},deck:Array(6).fill('bone'),tokens:[],token:null});
  for(const id of Object.keys(World.TRAVEL_NPCS))world.accounts[id]=normalizeAccount(world.accounts[id],defaults.accounts[id]);
  World.ensureWork(world);
   World.ensureEconomy(world);World.ensureSpecialBadges(world,profile);

   // Do not change equipment during an unfinished match.
   if(!raw?.match){
     World.ensureValcaronLoadouts(world);
   }

   return {profile,world,match:raw?.match||null};
 }catch{return empty();}
}
const loaded=loadGame();
let profile=loaded.profile,world=loaded.world;
// A paid herb receipt is presentation only; the saved balance is final.
let herbWorkReceipt=null;
// Journal and collection persist discoveries, not live match records.
function rememberDiscoveries(){
 const known=new Set(Array.isArray(world.journalKnown)?world.journalKnown:[]);
 for(const [id,m] of Object.entries(world.memories||{}))if(m.meetings>0)known.add(id);
 for(const [id,n] of Object.entries(world.met||{}))if(n>0)known.add(id);
 if(world.encounter?.npcId)known.add(world.encounter.npcId);
 if(world.place==='shop'&&World.shopOpen(world))known.add(World.merchantId(world));
 world.journalKnown=[...known].filter(id=>World.ALL_NPCS[id]);
 const acquired=new Set([...(Array.isArray(profile.badgeAlbum)?profile.badgeAlbum:[]),...profile.tokens]);
 for(const m of Object.values(world.memories||{})){
  for(const c of m.claims||[])if(c.kind==='badge')acquired.add(c.id);
  for(const id of m.lastMatch?.badges||[])acquired.add(id);
 }
 profile.badgeAlbum=[...acquired].filter(id=>TOKENS[id]);
}
function save(){try{rememberDiscoveries();const match=state.phase==='lobby'||state.phase==='done'?null:{...state,selection:[...state.selection]};localStorage.setItem(STORAGE,JSON.stringify({profile,world,match}));}catch{}}
// Dialogue history versions for revised NPC dialogue pools.
const CHATTER_VERSIONS={benedict:1,agnes:1,anselm:1,rupert:1,dietrich:1,ambrosius:1,otto:1,fritz:1,traube:1,kunz:1,thomas:1,gaston:1,paul:1,marcel:1,colette:1,bastien:1,remi:1,eloise:1};
function newState(match=0){
 return {phase:'lobby',side:'player',round:1,scores:{player:0,ai:0},turns:{player:0,ai:0},overtime:0,points:0,held:[],dice:[],selection:new Set(),terms:null,tokenUsed:{player:false,ai:false},armed:{player:null,ai:null},match,opponentId:null,sceneSlot:null,sceneDay:null,scenePlace:'tavern',logs:[],message:'컵이 놓여 있다.',messageKind:'',pendingDice:null,retainIndex:null,reaction:null,speech:null,chatterUsed:[],chatterVersion:0,lastChatterTurn:null,bigReactionPoints:0,farmReplyRolls:0,monasteryAiBusted:false,receipt:null
};
}

function restoreMatch(data){
 if(!data||
    !data.terms||
    !World.ALL_NPCS[data.opponentId]||
    !['ready','rolling','choosing','ai-ready',
      'ai-choice','banked','bust','bust-choice',
      'prize'].includes(data.phase)||
    !['player','ai'].includes(data.side)){
  return newState();
 }

 const chatterVersion=
  CHATTER_VERSIONS[data.opponentId]??0;

 const sameChatterVersion=
  (data.chatterVersion??0)===chatterVersion;

 const chatterUsed=
  sameChatterVersion&&Array.isArray(data.chatterUsed)
   ?[...new Set(
     data.chatterUsed.filter(
      x=>Number.isInteger(x)&&x>=0
     ).reverse()
    )].reverse()
   :[];

 return {
  ...newState(data.match),
  ...data,
  message:(data.message||'').replaceAll('동전','크렌'),
  logs:(data.logs||[]).map(l=>({
   ...l,
   msg:l.msg?.replaceAll('동전','크렌')
  })),
  selection:new Set(data.selection||[]),
  chatterVersion,
  chatterUsed,
  lastChatterTurn:
   Number.isInteger(data.lastChatterTurn)&&
   data.lastChatterTurn>=0&&
   data.lastChatterTurn<=data.turns?.ai
    ?data.lastChatterTurn
    :data.lastChatterTurn===undefined&&
     data.reaction?.event==='chatter'
      ?data.turns?.ai??null
      :null
 };
}

let state=restoreMatch(loaded.match);
let inMatchView=state.phase!=='lobby';

// v0.3 active matches lacked scene fields; keep their original encounter hour.
if(inMatchView){
 if(!Number.isInteger(state.sceneSlot))state.sceneSlot=World.sceneSlot(world);
 if(!Number.isInteger(state.sceneDay))state.sceneDay=world.encounter?.day??world.day;
 state.scenePlace=world.encounter?World.encounterPlace(world.encounter):loaded.match?.scenePlace==='shop'?'shop':'tavern';
}
if(world.encounter?.started&&!inMatchView)world.encounter.started=false;



function npcId(){
 return state.opponentId||world.encounter?.npcId||World.REGIONS[world.region]?.tavernKeeper||'oswin';
}
function npc(){return World.ALL_NPCS[npcId()]}
function rivalName(){return npc().name}
Object.defineProperty(profile,'rival',{enumerable:false,get:()=>world.accounts[npcId()]});
function rerollBadge(id){return TOKENS[id]?.reroll||0}
function badgeSelectionCount(id){
 const token=TOKENS[id];
 return token?.set||token?.shift?1:token?.flip||rerollBadge(id);
}
// Portraits authored with seated knees/lap visible need a closer camera.
 // Legacy village portraits already use a bust composition and stay untouched.
 // x is the face anchor as a percentage of the unmodified square image.
const PORTRAIT_FRAMING=Object.freeze({
 lothar:{x:48,world:127,match:175,journal:175},
 konrad:{x:44,world:132,match:180,journal:185},
 beggar:{x:54,world:123,match:170,journal:175},
 adela:{x:43,world:125,match:180,journal:185},
 albrecht:{x:48,world:123,match:170,journal:175},
 matthias:{x:45,world:127,match:175,journal:180},
 bruno:{x:50,world:118,match:165,journal:160},
 lucian:{x:37,world:134,match:185,journal:195},
 clara:{x:46,world:132,match:185,journal:195},
 alonso:{x:40,world:127,match:175,journal:180},
 beatrice:{x:43,world:125,match:180,journal:185},
 fortunatus:{x:52,world:134,match:185,journal:195},
 hagen:{x:50,world:125,match:175,journal:170},
 ishmael:{x:47,world:133,match:185,journal:195},
 nichols:{x:48,world:125,match:175,journal:165},
 raul:{x:43,world:124,match:170,journal:175},
 sabina:{x:47,world:135,match:185,journal:195},
 milo:{x:43,world:129,match:180,journal:185},
 katharina:{x:48,world:128,match:180,journal:185},
 leonora:{x:48,world:126,match:175,journal:180},
 kaspar:{x:48,world:128,match:180,journal:185},
 balthazar:{x:48,world:125,match:175,journal:175},
 zahir:{x:48,world:126,match:175,journal:180},
 casano:{x:48,world:128,match:180,journal:185}
});
const UPPER_BODY_FRAMING=Object.freeze({
 // Saint Aurelius Monastery
 benedict:{x:45,match:155,journal:165},
 agnes:{x:48,match:185,journal:195},
 anselm:{x:47,match:180,journal:190},
 rupert:{x:45,match:175,journal:185},
 dietrich:{x:48,match:165,journal:175},
 ambrosius:{x:49,match:180,journal:190},

 // Outlaw Den
 cornelis:{x:49,match:190,journal:200},
 goblin:{x:49,match:235,journal:245},
 brook:{x:50,match:190,journal:200},
 headless_horseman:{x:48,match:190,journal:200},
 robin:{x:49,match:190,journal:200},
 alvida:{x:49,match:185,journal:195},
 wolf:{x:48,match:175,journal:185},
 hassan:{x:45,match:190,journal:200}
});

function framePortrait(element,id){
 const f=PORTRAIT_FRAMING[id];

 const closeView=
  element.id==='matchPortrait'||
  element.className==='journal-portrait';

 const upper=closeView
  ?UPPER_BODY_FRAMING[id]
  :null;

 const seatedLocal=!!(
  World.VALCARON_NPCS[id]||
  World.AURELIUSKLOSTER_NPCS?.[id]
 );

 const framing=upper||f;

 element.setAttribute(
  'data-framing',
  (framing||(seatedLocal&&closeView))
   ?'seated'
   :'bust'
 );

 element.setAttribute('data-npc',id);

 element.style.setProperty(
  '--portrait-shift',
  framing?'-'+framing.x+'%':'-50%'
 );

 element.style.setProperty(
  '--portrait-world',
  f?f.world+'%':'78%'
 );

 element.style.setProperty(
  '--portrait-match',
  upper?upper.match+'%':
  seatedLocal?'175%':
  f?f.match+'%':'100%'
 );

 element.style.setProperty(
  '--portrait-journal',
  upper?upper.journal+'%':
  seatedLocal?'185%':
  f?f.journal+'%':'100%'
 );
}

const portraitCache=new Map();
const portraitRequests=new WeakMap();

function preloadPortrait(src){
 if(!src||!window.Image)return null;

 if(portraitCache.has(src)){
  return portraitCache.get(src);
 }

 const image=new window.Image();
 const entry={
  image,
  status:'loading',
  promise:null
 };

 entry.promise=new Promise(resolve=>{
  image.onload=()=>{
   entry.status='ready';
   resolve(true);
  };

  image.onerror=()=>{
   entry.status='failed';
   resolve(false);
  };
 });

 portraitCache.set(src,entry);
 image.src=src;

 return entry;
}

function loadPortrait(element,src,fallback=null){
 const previous=portraitRequests.get(element);

 if(previous?.src===src&&
    previous?.fallback===fallback){
  return;
 }

 const request={src,fallback};
 portraitRequests.set(element,request);

 element.onload=null;
 element.onerror=null;

 if(!src){
  element.style.visibility='hidden';
  element.removeAttribute('src');
  return;
 }

 function current(){
  return portraitRequests.get(element)===request;
 }

 function display(path){
  if(!current())return;

  if(element.getAttribute('src')!==path){
   element.setAttribute('src',path);

   if(element.src===undefined){
    element.src=path;
   }
  }

  element.style.visibility='';
 }

 function failed(){
  if(!current())return;

  if(fallback&&fallback!==src){
   show(fallback,false);
  }else{
   element.style.visibility='hidden';
  }
 }

 function show(path,allowFallback){
  if(!current())return;

  const entry=preloadPortrait(path);

  if(!entry){
   display(path);
   return;
  }

  if(entry.status==='ready'){
   display(path);
   return;
  }

  if(entry.status==='failed'){
   if(allowFallback)failed();
   else element.style.visibility='hidden';
   return;
  }

  entry.promise.then(ok=>{
   if(!current())return;

   if(ok){
    display(path);
   }else if(allowFallback){
    failed();
   }else{
    element.style.visibility='hidden';
   }
  });
 }

 const visibleSrc=element.getAttribute('src');

 if(!visibleSrc||
    (visibleSrc!==src&&visibleSrc!==fallback&&
     previous?.fallback!==src)){
  element.style.visibility='hidden';
 }

 show(src,true);
}

function setPortrait(element,id){
 const n=World.ALL_NPCS[id];
 const src=id==='goblin'&&element.id==='worldPortrait'&&world.place==='shop'
  ?'assets/characters/goblin-shop.webp'
  :n?.portrait;

 loadPortrait(element,src);
 element.setAttribute('alt',n.name+' 일러스트');
 framePortrait(element,id);
}

// Presentation only: wait for the new image, then play once per new encounter.
let arrivalTicket=0;
function clearArrival(){
 arrivalTicket++;
 $('worldPortrait').classList.remove('npc-arrival','npc-arrival-pending');
}
function revealArrival(){
 clearArrival();
 const portrait=$('worldPortrait'),ticket=arrivalTicket;
 portrait.classList.add('npc-arrival-pending');
 const reveal=()=>{
  if(ticket!==arrivalTicket)return;
  portrait.classList.remove('npc-arrival-pending');
  void portrait.offsetWidth;
  portrait.classList.add('npc-arrival');
 };
 if(typeof portrait.decode==='function')portrait.decode().then(reveal, reveal);else reveal();
}
$('worldPortrait').onanimationend=e=>{if(e.animationName==='npc-arrival')$('worldPortrait').classList.remove('npc-arrival');};

// Presentation-only reactions never consume RNG, turns or alter AI decisions.
const REACTIONS={
 oswin:{aiReply:'허허, 아직 내 주사위가 남아 있지 않은가.',playerBust:'허허, 욕심이 화를 부르는 법이지.',aiBust:'이런, 오늘은 주사위가 말을 안 듣는군.',playerBig:'오호, 멋지게 굴렸구먼!',aiBig:'아직 늙지는 않았나 보군!',playerHot:'주사위를 전부 썼군. 제법이야.',aiHot:'한 번 더 굴려 볼까?',playerLead:'허허, 이번엔 땀 좀 흘리겠는걸.',aiLead:'자, 다시 앞섰군.',playerWin:'잘했네. 약속대로 가져가게.',aiWin:'이번 판은 내 차지군. 다음엔 자네 차례일지도.'},
 toby:{aiReply:'잠깐! 나 이번엔 진짜 잘 굴릴 거야!',playerBust:'앗, 파클이다! 이제 내 차례네!',aiBust:'아니, 하나도 없다고?',playerBig:'우와, 어떻게 그렇게 굴렸어?',aiBig:'봤지? 내가 운이 좋다고 했잖아!',playerHot:'전부 점수야? 대단한데!',aiHot:'신난다! 다시 여섯 개!',playerLead:'으, 아직 따라잡을 수 있어!',aiLead:'좋았어, 내가 앞섰다!',playerWin:'졌네… 다음엔 꼭 이길 거야!',aiWin:'이겼다! 오늘은 진짜 내 날인가 봐!'},
 edmund:{aiReply:'아직 끝나지 않았네.',playerBust:'그럴 때는 멈추는 법도 알아야 하지.',aiBust:'···이런.',playerBig:'제법이군.',aiBig:'흠.',playerHot:'기회를 잘 살려 보게.',aiHot:'기회가 왔군. 계속하지.',playerLead:'···호오.',aiLead:'아직 끝난 건 아니지만 앞섰네.',playerWin:'내 패배군.',aiWin:'좋은 판이었네.'},
 marta:{aiReply:'잠깐만요. 셈은 제 차례가 끝나고 하죠.',playerBust:'과한 욕심은 손해를 부른답니다.',aiBust:'아이참, 계산이 어긋났네요.',playerBig:'어머, 제법이신데요?',aiBig:'오늘은 운이 따라주네요.',playerHot:'여섯 개를 모두 쓰다니, 솜씨가 좋군요.',aiHot:'좋아요. 한 번 더 굴려 보죠.',playerLead:'방심하면 안 되겠군요.',aiLead:'이번에는 제가 조금 앞서네요.',playerWin:'제가 졌네요. 자, 받으세요.',aiWin:'후후, 즐거운 판이었어요.'},
 elsie:{aiReply:'저도 마지막으로 한 번 해 볼게요!',playerBust:'어머, 아쉬워라… 다음엔 잘 될 거예요.',aiBust:'아… 너무 많이 굴렸나 봐요.',playerBig:'와, 정말 잘하시는군요!',aiBig:'어머! 이런 점수는 처음이에요.',playerHot:'모두 점수라니 신기하네요!',aiHot:'이번에는 운이 따랐네요!',playerLead:'저도 조금 더 힘내야겠어요.',aiLead:'어머, 제가 앞서고 있네요.',playerWin:'축하해요! 즐거운 판이었어요.',aiWin:'제가 이겼어요? 정말 즐거웠어요.'},
 felix:{aiReply:'마지막 주사위까지 봐야 하는 법이지.',playerBust:'운명은 욕심 많은 사람을 좋아하지 않지.',aiBust:'이런, 오늘 주사위 녀석들이 날 배신하는군.',playerBig:'흥미롭군. 운인지 실력인지 더 보겠네.',aiBig:'후후, 여행길에서 배운 솜씨지.',playerHot:'전부 썼군. 계속 해보게.',aiHot:'이런 기회는 놓칠 수 없지.',playerLead:'제법이군. 긴장을 놓을 수 없겠어.',aiLead:'슬슬 행운이 내 쪽으로 오는군.',playerWin:'제법이군. 여행길에 또 만나도록 하지.',aiWin:'이번 판은 내 차지야. 다음 기회를 노려보게.'}
};
const CONCERNED_EVENTS=new Set(['aiBust','playerBig','playerHot','playerLead','playerWin','aiReply','aiReplyRoll','aiReplyReroll','aiReplyBust']);
function flavorSeed(){return [world.region,state.sceneDay,state.sceneSlot,npcId(),state.turns.player,state.turns.ai,state.round].join('|');}

function maybeSmallTalk(){
 if(state.side!=='ai'||state.phase!=='ai-ready'||state.reaction)return false;

 const talk=Dialogue.smallTalk(
  npcId(),
  state.chatterUsed,
  flavorSeed(),
  {
   region:world.region,
   badge:rawEquippedBadge('ai'),
   playerBadge:rawEquippedBadge('player'),
   playerOwnedBadges:profile.tokens,
   turn:state.turns.ai,
   lastTurn:state.lastChatterTurn,
    place:state.scenePlace,
    benedictHasDivinity:!!world.accounts.benedict?.tokens?.includes('divinity'),
    npcOwned:world.accounts[npcId()]?.owned||{}

  }
 );

 if(!talk)return false;

 state.reaction={
  event:'chatter',
  line:talk.line,
  mood:'neutral',
  chatterIndex:talk.index,
  chatterTurn:state.turns.ai
 };

 return true;
}

function farmReplyTurn(){
 return state.side==='ai'&&state.turns.player>state.turns.ai&&
  state.scores.player>=state.terms?.target;
}

function react(event){
 const farm=World.AURELIUSKLOSTER_NPCS?.[npcId()];
 const monastery=World.MONASTERY_NPCS?.[npcId()];

 if(npcId()==='traube'&&event==='aiBust'&&farmReplyTurn())event='aiReplyBust';
 if(monastery&&event==='aiBust')state.monasteryAiBusted=true;
 let line=Dialogue.monasteryReaction(npcId(),event,flavorSeed()+'|'+(state.farmReplyRolls||0),{aiBusted:!!state.monasteryAiBusted})||Dialogue.farmReaction(npcId(),event,flavorSeed()+'|'+(state.farmReplyRolls||0))
||Dialogue.portReaction(npcId(),event)||Dialogue.travelReaction(npcId(),event,flavorSeed())||(world.region==='saltvik'?(Dialogue.saltvik.npcs[npcId()]?.reactions?.[event]||Dialogue.saltvik.npcs[npcId()]?.[event]):null)||REACTIONS[npcId()]?.[event];
 if(!line){if(farm||monastery)state.reaction=null;return;}
 const id=npcId(),variant=Dialogue.flavorUnit(flavorSeed()+'|reaction|'+event);
 // Edmund sometimes simply keeps playing instead of narrating his own lead
 // or a hot-dice continuation. Never suppress a bust, reply or settlement.
 if(id==='edmund'&&['aiLead','aiHot'].includes(event)&&variant<.6){state.reaction=null;return;}
 if(id==='elsie'&&variant<.5){
  if(event==='playerBust')line='양들도 한꺼번에 너무 많이 몰면 도망가 버려요.';
  if(event==='aiWin')line='후후, 오늘은 양들한테도 자랑해야겠어요.';
 }
 state.reaction={event,line,mood:CONCERNED_EVENTS.has(event)?'concerned':'pleased'};
}
// Presentation-only dialogue clocks. Neither the visible speech nor its
// pending successor controls roll timing, turn progression or AI.
const PARROT_DELAY=700, SPEECH_FADE=180;
const companionTickets={};
function companion(id,line,key,elId){
 const el=$(elId),text=Dialogue.parrotLine(id,line),signature=text?key+'|'+line:null,prev=companionTickets[elId];
 if(prev?.signature===signature)return;
 if(prev?.timer)window.clearTimeout(prev.timer);
 el.hidden=true;el.textContent='';companionTickets[elId]={signature};
 if(!text)return;
 el.hidden=false;el.textContent='“'+text+'”';el.setAttribute('data-visible','false');
 companionTickets[elId].timer=window.setTimeout(()=>{if(companionTickets[elId]?.signature===signature)el.setAttribute('data-visible','true');},PARROT_DELAY);
}
function speechDuration(event,line,id){
 const second=Dialogue.parrotLine(id,line),length=Array.from((line||'')+(second||'')).length;
 const duration=event==='chatter'?Math.min(7000,Math.max(4000,2200+length*70)):Math.min(7000,Math.max(2200,1500+length*65));
 // The companion arrives later; give the full exchange its reading window
 // only once the second line has appeared.
 return duration+(second?PARROT_DELAY:0);
}
function speechPriority(event){
 if(['playerWin','aiWin'].includes(event))return 5;

 if([
  'aiReply','aiReplyRoll','aiReplyReroll','aiReplyBust',
  'rodUse','divinityUse','libraPlayer','libraSuppress','badge'
 ].includes(event))return 4;

 if([
  'aiBust','playerBust',
  'aiBig','playerBig',
  'aiHot','playerHot'
 ].includes(event))return 3;

 if(event==='chatter')return 1;

 return 2;
}
function terminalSpeech(event){return event==='playerWin'||event==='aiWin';}
let speechOwner=null,speechTimer=null,speechTicket=0;
function stopSpeechTimer(){
 speechTicket++;if(speechTimer!==null)window.clearTimeout(speechTimer);speechTimer=null;
}
function hideSpeech(){
 const panel=$('matchReaction');panel.hidden=true;
 panel.setAttribute('data-visible','false');panel.setAttribute('data-event','');panel.setAttribute('data-mood','neutral');
 $('reactionLine').textContent='';companion(null,null,'','reactionParrot');
}
function resetReactionSpeech(){
 stopSpeechTimer();speechOwner=null;hideSpeech();
}
function validSpeech(entry,id){return entry&&entry.id===id&&typeof entry.key==='string'&&typeof entry.line==='string'&&entry.line.length>0&&typeof entry.event==='string';}
function ensureSpeech(){
 if(speechOwner===state)return false;

 resetReactionSpeech();
 speechOwner=state;

 const id=npcId(),old=state.speech;

 state.speech={
  active:validSpeech(old?.active,id)?old.active:null,
  pending:null,
  seen:typeof old?.seen==='string'?old.seen:null,
  handled:typeof old?.handled==='string'
   ?old.handled
   :typeof old?.seen==='string'?old.seen:null
 };

 return true;
}
function showSpeech(entry,recordChatter=true){
 stopSpeechTimer();
 const owner=state,panel=$('matchReaction');
 owner.speech.active=entry;
 if(!entry){hideSpeech();return;}

 owner.speech.seen=entry.key;

 if(recordChatter&&
    entry.event==='chatter'&&
    Number.isInteger(entry.chatterIndex)&&
    Number.isInteger(entry.chatterTurn)){
  owner.chatterUsed=owner.chatterUsed.filter(
   index=>index!==entry.chatterIndex
  );
  owner.chatterUsed.push(entry.chatterIndex);
  owner.lastChatterTurn=entry.chatterTurn;
 }
 panel.hidden=false;panel.setAttribute('data-event',entry.event);panel.setAttribute('data-mood',entry.mood||'neutral');
 $('reactionLine').textContent='“'+entry.line+'”';companion(entry.id,entry.line,entry.key,'reactionParrot');
 // Restart the brief entrance animation on each new line, not every redraw.
 panel.setAttribute('data-visible','true');panel.classList.remove('speech-enter');void panel.offsetWidth;panel.classList.add('speech-enter');
 if(terminalSpeech(entry.event))return; // final response stays until leaving the table
 const ticket=speechTicket;
 speechTimer=window.setTimeout(()=>{
  if(state!==owner||speechTicket!==ticket||!inMatchView)return;
  panel.setAttribute('data-visible','false');
  speechTimer=window.setTimeout(()=>{
   if(state!==owner||speechTicket!==ticket||!inMatchView)return;
   const next=owner.speech.pending;
   owner.speech.pending=null;
   if(next&&next.id==='traube'&&farmReplyTurn()&&
      ['rolling','ai-choice'].includes(owner.phase))showSpeech(next);
   else showSpeech(null);
   save();
  },SPEECH_FADE);
 },speechDuration(entry.event,entry.line,entry.id));
}

function renderSpeech(){
 if(!inMatchView||state.phase==='lobby'){
  resetReactionSpeech();
  return;
 }

 const fresh=ensureSpeech();
 const speech=state.speech;
 const reaction=state.reaction;
 const id=npcId();

 // 이미 출력했던 대사를 복원하되
 // 잡담 이력은 다시 갱신하지 않는다.
 if(fresh&&speech.active){
  showSpeech(speech.active,false);
 }

 if(!reaction?.line)return;

 const key=
  flavorSeed()+'|'+
  reaction.event+'|'+
  reaction.line;

 // 이미 출력했거나 처리한 대사는 무시한다.
 if(
  speech.seen===key||
  speech.handled===key||
  speech.pending?.key===key
 ){
  return;
 }

 // 출력 여부와 관계없이 처리된 대사로 기록한다.
 speech.handled=key;

 const entry={
  key,
  id,
  event:reaction.event,
  line:reaction.line,
  mood:reaction.mood,
  chatterIndex:reaction.chatterIndex,
  chatterTurn:reaction.chatterTurn
 };

 const active=speech.active;

 // 말풍선이 없다면 즉시 출력한다.
 if(!active){
  speech.pending=null;
  showSpeech(entry);
  return;
 }

 // 경기 종료 대사는 유지한다.
 if(terminalSpeech(active.event))return;

 // 경기 종료 및 더 높은 우선순위의 반응은
 // 즉시 출력한다.
 if(
  terminalSpeech(entry.event)||
  entry.event==='divinityUse'||
  (World.MONASTERY_NPCS?.[id]&&entry.event==='aiReplyReroll'&&
   ['aiReply','aiReplyReroll'].includes(active.event))||
  speechPriority(entry.event)>
   speechPriority(active.event)
 ){
  speech.pending=null;
  showSpeech(entry);
  return;
 }

 // 트라우베의 특수 응수 대사를 예약한다.
 if(
  id==='traube'&&
  ['aiReplyRoll','aiReplyReroll'].includes(
   entry.event
  )&&
  ['aiReply','aiReplyRoll','aiReplyReroll'].includes(
   active.event
  )
 ){
  speech.pending=entry;
  return;
 }

 // 동일 우선순위의 주요 경기 반응은
 // 최신 경기 상황을 반영한다.
 if(
  speechPriority(entry.event)>=3&&
  speechPriority(entry.event)===
   speechPriority(active.event)
 ){
  speech.pending=null;
  showSpeech(entry);
  return;
 }

 // 나머지 대사는 생략한다.
 // handled에 기록되어 있으므로
 // 말풍선이 사라진 뒤에도 재출력되지 않는다.
}


function renderReaction(){
 const portrait=$('matchPortrait'),reaction=state.reaction;
 const mood=reaction?.mood||'neutral',id=npcId();

 const base=npc().portrait;

 const src=base
  ?(mood==='concerned'
    ?'assets/characters/reactions/'+id+'-concerned.webp'
    :base)
  :null;

 loadPortrait(portrait,src,base);

 portrait.setAttribute('alt',npc().name+' 일러스트');
 framePortrait(portrait,id);
 portrait.setAttribute('data-mood',mood);
 renderSpeech();
}

function paintScene(element,place,slot,wide=false){
 const scene=World.sceneFor(place,slot,wide,world.region,World.stopKind(world),World.venueId(world,place));
 element.style.setProperty('--scene-bg','url("'+scene.image+'")');
 element.setAttribute('data-time',scene.light);
 element.setAttribute('data-scene',scene.image);
 return scene;
}
function renderMatchScene(){
 const place=state.scenePlace==='shop'?'shop':'tavern';
 const scene=paintScene($('matchView'),place,Number.isInteger(state.sceneSlot)?state.sceneSlot:World.sceneSlot(world),place==='shop');
 const r=World.regionInfo(world);$('matchLocation').textContent=World.stopKind(world)?r.name:r.name+' · '+(place==='shop'?r.shopName:r.tavern);
 $('matchTime').textContent=(state.sceneDay||world.day)+'일차 · '+scene.time;
}
function availableOffers(id){
 const n=World.ALL_NPCS[id],r=world.accounts[id];if(!n||!r)return [];
 const offers=World.stakeOptions(id,profile,r,world.region).map(stake=>({mode:'cash',stake}));
 if(!n.cashOnly&&Core.special(profile.deck).length&&Core.special(r.deck).length)offers.push({mode:'dice',stake:0});
 if(!n.cashOnly&&!n.specialBadge&&profile.token&&r.token&&TOKENS[profile.token]?.kind==='general'&&TOKENS[r.token]?.kind==='general')offers.push({mode:'badge',stake:0});
 const special=World.specialOffer(world,id,profile);if(special)offers.push(special);
 return offers;
}
function validOffer(id,offer){return !!offer&&availableOffers(id).some(o=>o.mode===offer.mode&&o.stake===offer.stake);}
function offerTitle(offer){return offer.mode==='cash'?(offer.stake?offer.stake+'크렌 내기':'가벼운 연습 대결'):MODE_LABELS[offer.mode];}
function offerLine(offer){
 if(offer.mode==='dice')return '특수 주사위를 걸고 해보자.';
 if(offer.mode==='badge')return '서로의 징표를 걸어보자.';
 if(offer.mode==='special-badge')return '크게 한 판 해보자고.';
 return offer.stake?offer.stake+'크렌을 걸지.':'부담 없이 한 판 해보자.';
}
function offerAssets(id,offer){
 const rival=world.accounts[id];
 if(offer.mode==='dice')return '나: '+Core.special(profile.deck).map(t=>TYPES[t].name).join(' · ')+' / '+World.ALL_NPCS[id].name+': '+Core.special(rival.deck).map(t=>TYPES[t].name).join(' · ')+' (승자가 상대 주사위 1개를 선택)';
 if(offer.mode==='badge')return '나: '+TOKENS[profile.token].name+' / '+World.ALL_NPCS[id].name+': '+TOKENS[rival.token].name;
 if(offer.mode==='special-badge')return '나: '+offer.stake+'크렌 / '+World.ALL_NPCS[id].name+': '+TOKENS[World.ALL_NPCS[id].specialBadge].name;
 return offer.stake?'각자 '+offer.stake+'크렌':'판돈 없음 · 승리하면 5크렌';
}
function target(){return state.terms?.target||Core.targetFor('cash',0);}

function rawEquippedBadge(side){
 return state.terms&&state.phase!=='lobby'&&state.phase!=='done'
  ?state.terms.badges[side]
  :(side==='player'?profile.token:profile.rival.token);
}

function badgeSuppressed(side){
 if(!state.terms||
    state.phase==='lobby'||
    state.phase==='done'){
  return false;
 }

 const own=rawEquippedBadge(side);
 const opponent=rawEquippedBadge(Core.other(side));

 return !!own&&!!TOKENS[opponent]?.suppressOpponent;
}

function equippedBadge(side){
 return badgeSuppressed(side)?null:rawEquippedBadge(side);
}


let audio;
// A short dry contact transient: filtered noise plus rapidly damped, inharmonic
// resonances. No sustained pitch or frequency sweep like the old UI beep.
function contactSamples(rate,type,rng=Math.random){
 const releasing=type==='release',gathering=type==='gather',seconds=gathering?.065:releasing?.074:.058;
 const samples=new Float32Array(Math.max(1,Math.round(rate*seconds)));
 const base=(gathering?360:releasing?470:720)*(.92+rng()*.16);
 const smoothing=1-Math.exp(-2*Math.PI*(gathering?1700:releasing?2200:3400)/rate);
 let noise=0;
 for(let i=0;i<samples.length;i++){
  const t=i/rate,attack=Math.min(1,t/.0007);
  noise+=smoothing*((rng()*2-1)-noise);
  const strike=.55*noise*Math.exp(-t/.0048);
  const body=.34*Math.sin(2*Math.PI*base*t)*Math.exp(-t/.009);
  const edge=.18*Math.sin(2*Math.PI*base*2.17*t)*Math.exp(-t/.0035);
  const surface=(releasing?.08:.025)*noise*Math.exp(-t/.018);
  samples[i]=attack*(strike+body+edge+surface);
 }
 return samples;
}
function sound(type='clack',count=1){
 if(!profile.sound)return;
 try{
  audio??=new (window.AudioContext||window.webkitAudioContext)();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  const n=audio.currentTime;
  if(type==='select'||type==='release'||type==='ui'){
   const samples=contactSamples(audio.sampleRate,type);
   const buf=audio.createBuffer(1,samples.length,audio.sampleRate);
   buf.getChannelData(0).set(samples);
   const src=audio.createBufferSource(),gain=audio.createGain();
   src.buffer=buf;gain.gain.value=type==='release'?.16:type==='ui'?.11:.22;
   src.connect(gain).connect(audio.destination);src.start(n);return;
  }
  if(type==='gather'){
   // A separate soft, hollow cup contact for each die, before the rattle.
   for(let i=0;i<count;i++){
    const samples=contactSamples(audio.sampleRate,'gather');
    const buf=audio.createBuffer(1,samples.length,audio.sampleRate);buf.getChannelData(0).set(samples);
    const src=audio.createBufferSource(),gain=audio.createGain();src.buffer=buf;gain.gain.value=.18;
    src.connect(gain).connect(audio.destination);src.start(n+.18+i*.035);
   }
   return;
  }
  let hit=type==='shake'?7:5;
  for(let i=0;i<hit;i++){const t=n+i*(type==='shake'?.073:.066)+Math.random()*.025,d=.035+Math.random()*.035;let buf=audio.createBuffer(1,Math.round(audio.sampleRate*d),audio.sampleRate);let a=buf.getChannelData(0);for(let k=0;k<a.length;k++)a[k]=(Math.random()*2-1)*Math.exp(-6*k/a.length);let src=audio.createBufferSource();src.buffer=buf;let filter=audio.createBiquadFilter();filter.type='bandpass';filter.frequency.value=type==='shake'?1000+Math.random()*1500:500+Math.random()*1300;filter.Q.value=.8;let gain=audio.createGain();gain.gain.value=type==='shake'?.11:.18;src.connect(filter).connect(gain).connect(audio.destination);src.start(t);}
 }catch{}
}
function texture(){
 try{const c=document.createElement('canvas');c.width=c.height=128;let ctx=c.getContext('2d'),im=ctx.createImageData(128,128);for(let k=0;k<im.data.length;k+=4){let v=Math.random()*255;im.data[k]=im.data[k+1]=im.data[k+2]=v;im.data[k+3]=15+Math.random()*32;}ctx.putImageData(im,0,0);document.documentElement.style.setProperty('--noise','url('+c.toDataURL()+')')}catch{}
}
const pipPos={1:[4],2:[2,6],3:[2,4,6],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
const orientation={1:'rotateX(-15deg) rotateY(-17deg)',2:'rotateX(-15deg) rotateY(-107deg)',3:'rotateX(-105deg) rotateY(-17deg)',4:'rotateX(75deg) rotateY(-17deg)',5:'rotateX(-15deg) rotateY(73deg)',6:'rotateX(-15deg) rotateY(163deg)'};
function cubeNode(type,value,opts={}){
 let el=document.createElement(opts.click?'button':'div');if(opts.click){el.type='button';el.classList.add('clickable')}
 el.classList.add('dice-slot','die-'+type);
 el.style.setProperty('--orientation',orientation[value]);el.style.setProperty('--rot',(opts.rot??0)+'deg');
 el.setAttribute('aria-label',(opts.keyIndex!=null?opts.keyIndex+'번 ':'')+TYPES[type].name+' '+value+(opts.selected?' 선택됨':''));
 el.title=TYPES[type].name+' · '+value;
 if(opts.click){el.setAttribute('aria-pressed',!!opts.selected);el.addEventListener('click',opts.click)}
 if(opts.selected)el.classList.add('selected');
 if(opts.rolling){el.classList.add('rolling');el.style.setProperty('--delay',(opts.delay||0)+'ms');el.style.setProperty('--startx',(opts.startx||0)+'px')}
 let cube=document.createElement('div');cube.className='cube';for(let i=1;i<=6;i++){let face=document.createElement('div');face.className='face face'+i;if(type==='devil'){
 const number=document.createElement('span');
 number.textContent=i;
 number.style.cssText="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;container-type:normal;font-family:'UnifrakturMaguntia',serif;font-size:65cqw;font-weight:400;line-height:1;color:#e8d8bd;";
 face.append(number);
}else{
 for(let p=0;p<9;p++){
  let pip=document.createElement('div');
  pip.className='pip'+(pipPos[i].includes(p)?' on':'');
  face.append(pip);
 }
}if(i===1&&['lion','mask'].includes(type)){const center=face.children[4];center.classList.add('emblem-pip');center.textContent=type==='mask'?'☺':'🦁';}cube.append(face)}el.append(cube);
 if(opts.keyIndex!=null)el.setAttribute('aria-keyshortcuts',String(opts.keyIndex));
 return el;
}
function getDeck(side=state.side){return state.terms&&state.phase!=='lobby'&&state.phase!=='done'?state.terms.decks[side]:(side==='player'?profile.deck:profile.rival.deck);}
function diceFor(types){return types.map((type,i)=>({type,value:rollValue(type),rot:Math.round((Math.random()-.5)*24),key:i}))}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function log(msg,kind=''){state.logs.unshift({msg,kind});state.logs=state.logs.slice(0,12)}
function notice(msg,kind=''){state.message=msg;state.messageKind=kind;let e=$('notice');e.textContent=msg;e.title=msg;e.className='notice '+kind}
function activeRetainIndex(){
 const i=state.retainIndex;

 return state.armed[state.side]==='prudence'&&
  equippedBadge(state.side)==='prudence'&&
  Number.isInteger(i)&&
  TOKENS.prudence.retain.faces.includes(state.dice[i]?.value)
  ?i:null;
}

function canRetainDie(side,index){
 const token=TOKENS[equippedBadge(side)];

 return side===state.side&&
  !state.tokenUsed[side]&&
  (side==='player'
   ?state.phase==='choosing'
   :state.phase==='ai-choice')&&
  Number.isInteger(index)&&
  !!token?.retain?.faces.includes(state.dice[index]?.value)&&
  legalChoices(state.dice,equippedBadge(side)).some(c=>
   !c.indexes.includes(index)&&
   state.dice.length-c.indexes.length>=2
  );
}

function armRetain(side,index){
 if(!canRetainDie(side,index))return false;

 state.tokenUsed[side]=true;
 state.armed[side]='prudence';
 state.retainIndex=index;
 state.selection.clear();

 log(
  (side==='player'?'나':rivalName())+
  ' · 신중의 인장 · '+
  state.dice[index].value+' 눈 유지',
  'good'
 );

 return true;
}

function canContinueSelection(){
 return selectScore()>0&&(
  activeRetainIndex()===null||
  state.dice.length-state.selection.size>=2
 );
}

function selectScore(){
 const fixed=activeRetainIndex();

 if(fixed!==null&&state.selection.has(fixed)){
  return -1;
 }

 const score=scoring(
  [...state.selection].map(i=>state.dice[i].value),
  equippedBadge(state.side)
 );

 return score>0&&state.armed[state.side]==='harmony'
  ?score*2
  :score;
}
function canSelect(){return state.phase==='choosing'&&state.side==='player'}
function canRescueBust(side=state.side){return !!TOKENS[equippedBadge(side)]?.bustRescue&&!state.tokenUsed[side]&&state.dice.length>0;}
function waitingForBustChoice(){return state.phase==='bust-choice'&&state.side==='player'&&canRescueBust('player');}
function canPickDice(){return canSelect()||waitingForBustChoice();}

function toggleDie(index){
 if(!inMatchView||modalType||!canPickDice()||!Number.isInteger(index)||index<0||index>=state.dice.length)return false;
 if(index===activeRetainIndex())return false;

 const removing=state.selection.has(index);
 if(removing)state.selection.delete(index);else{if(waitingForBustChoice())state.selection.clear();state.selection.add(index);}
 sound(removing?'release':'select');redraw();return true;
}
// Presentation-only phases; the persisted pendingDice is always the authority.
let rollVisual=null;
function renderDice(rolling=false,only=null){
 const picked=i=>only===null||(Array.isArray(only)?only.includes(i):only===i);
 const area=$('diceArea'),keys=$('diceKeys');area.innerHTML='';keys.replaceChildren();
 const visual=state.phase==='rolling'?rollVisual:null;
 const ds=visual?.stage==='collect'?visual.dice:state.dice.length?state.dice:(state.phase==='lobby'?profile.deck.map((type,i)=>({type,value:[1,2,3,4,5,6][i],rot:[-9,6,-5,10,-10,4][i]})):[]);
 ds.forEach((d,i)=>{
  const clickable=canPickDice(),node=cubeNode(d.type,d.value,{rot:d.rot,selected:state.selection.has(i),click:clickable?()=>toggleDie(i):null,keyIndex:clickable?i+1:null,rolling:rolling&&picked(i),delay:only===null?i*55:0,startx:(ds.length/2-i)*38});
  // Keep all non-rerolled dice in place during a badge reroll.
  if(state.phase==='rolling'&&(!visual||visual.stage==='shake')&&(!visual||visual.only===null||visual.only.includes(i)))node.classList.add('in-cup');
  if(i===activeRetainIndex()){
  node.style.setProperty(
     'outline',
     '2px solid #d8b56d'
   );

   node.title+=' · 다음 굴림 눈 유지';

   node.setAttribute(
     'aria-label',
     node.getAttribute('aria-label')+' · 눈 유지'
   );
  }

  area.append(node);
  if(clickable){
   const key=document.createElement('kbd');key.className='dice-hotkey';key.textContent=String(i+1);
   key.classList.toggle('selected-key',state.selection.has(i));keys.append(key);
  }
 });
 area.setAttribute('data-count',String(ds.length));keys.setAttribute('data-count',String(ds.length));
 const h=$('heldArea');h.innerHTML='';for(const d of state.held)h.append(cubeNode(d.type,d.value));
}
function canUsePlayerBadge(){
 const id=equippedBadge('player');
 const token=TOKENS[id];

 if(!inMatchView||!token||token.passive||
    token.autoSalvage||
    state.tokenUsed.player||state.side!=='player'){
  return false;
 }

 if(id==='amplify'){
  return state.phase==='ready';
 }

 if(token.retain){
 return state.selection.size===1&&
  canRetainDie(
   'player',
   [...state.selection][0]
  );
}

if(token.convertAll){
  return canSelect()&&state.dice.some(
   d=>token.convertAll.faces.includes(d.value)&&
      d.value!==token.convertAll.to
  );
 }
 if(token.copyFace){
  if(!canSelect()||state.selection.size!==2)return false;

  const [index,source]=[...state.selection];
  return state.dice[index].value!==state.dice[source].value;
 }
 if(token.shift){
  if(!canSelect()||state.selection.size!==1)return false;

  const index=[...state.selection][0];
  const die=state.dice[index];
  if(!die)return false;

  const next=die.value+token.shift;
  return next>=1&&next<=6;
 }

 return token.flipAll
  ?canSelect()
  :badgeSelectionCount(id)
   ?canPickDice()&&state.selection.size===badgeSelectionCount(id)
   :['ready','choosing'].includes(state.phase);
}

function renderTableBadge(side){
 const id=rawEquippedBadge(side);
 const token=TOKENS[id];
 const player=side==='player';
 const el=$(player?'playerTableBadge':'rivalTableBadge');
 const suppressed=badgeSuppressed(side);

 el.hidden=!token||
  state.phase==='done'||
  state.phase==='lobby';

 el.setAttribute('data-badge',id||'');
 prepareBadgeArt(el,id);

 const used=state.tokenUsed[side];
 const armed=state.armed[side];

 el.setAttribute(
  'data-state',
  suppressed?'suppressed':
  armed?'armed':
  used?'used':'ready'
 );

 const available=player&&canUsePlayerBadge();

 if(player){
  const control=$('tokenBtn');

  control.disabled=!available;

  control.textContent=
   suppressed?'효과 무효화':
   token?.passive?'상시 적용':
   token?.autoSalvage?
    (used?'사용 완료':'자동 발동'):
   token?'징표 사용':'징표 없음';
 }

 const status=
  suppressed?'천칭자리의 징표에 의해 무효화':
  token?.passive?'상시 적용':
  armed?'활성화됨':
  used?'사용 완료':
  token?.autoSalvage?'미사용 · 자동 발동':
    player&&token?.copyFace?
   '첫 번째 선택 눈을 두 번째 선택 눈으로 변경 · Q로 사용':
  player
   ?(available?'미사용 · Q로 사용':
     '미사용 · 아직 사용할 수 없음')
   :'미사용';

 const label=token
  ?(player?'나의 징표: ':rivalName()+'의 징표: ')+
    token.name+' · '+status+' · '+token.desc
  :'징표 없음';

 el.title=label;
 el.setAttribute('aria-label',label);

 if(player)$('tokenBtn').title=label;
}

function renderLoadout(){
 const l=$('loadoutDice');l.replaceChildren();
 profile.deck.forEach((t,i)=>{let w=document.createElement('div');w.className='equip-preview';w.append(cubeNode(t,[1,5,3,4,5,6][i]));let s=document.createElement('span');s.textContent=TYPES[t].name;w.append(s);l.append(w)});
 const token=TOKENS[profile.token];
 $('playerSeal').hidden=!token;$('playerSeal').setAttribute('data-badge',profile.token||'');
 $('activeToken').textContent=token?.name||'장착 없음';$('tokenDesc').textContent=token?.desc||'';
 $('rivalCoins').textContent=profile.rival.coins+' 크렌';
 $('rivalTitle').textContent=rivalName()+'의 편성';$('rivalName').textContent=rivalName();setPortrait($('matchPortrait'),npcId());
 $('wagerRivalName').textContent=rivalName();
 const r=$('rivalDice');r.replaceChildren();
 profile.rival.deck.forEach((t,i)=>{let w=document.createElement('div');w.className='equip-preview';w.append(cubeNode(t,[1,5,3,4,5,6][i]));let label=document.createElement('span');label.textContent=TYPES[t].name;w.append(label);r.append(w)});
 $('rivalSeal').hidden=!profile.rival.token;$('rivalSeal').setAttribute('data-badge',profile.rival.token||'');
 $('rivalToken').textContent=TOKENS[profile.rival.token]?.name||'장착 없음';
}
function renderUI(){
 $('matchView').setAttribute('data-phase',state.phase);renderReaction();
 $('wallet').textContent=profile.coins.toLocaleString('ko-KR');
 $('soundBtn').textContent=profile.sound?'♪':'×';$('soundBtn').title=profile.sound?'효과음 끄기':'효과음 켜기';
 const lobby=state.phase==='lobby'||state.phase==='done',ready=state.phase==='ready'&&state.side==='player',choosing=canSelect(),rescue=waitingForBustChoice();
 const activeTarget=target();
 $('targetScore').textContent=activeTarget.toLocaleString('ko-KR');
 $('playerScore').textContent=state.scores.player.toLocaleString('ko-KR');$('aiScore').textContent=state.scores.ai.toLocaleString('ko-KR');
 $('playerProgress').style.width=Math.min(100,state.scores.player/(state.terms?.target||activeTarget)*100)+'%';$('aiProgress').style.width=Math.min(100,state.scores.ai/(state.terms?.target||activeTarget)*100)+'%';
 $('round').textContent=String(state.round).padStart(2,'0');
 $('matchStage').textContent=state.overtime?'연장 '+state.overtime:state.terms&&state.scores.player>=state.terms.target&&state.turns.player>state.turns.ai?'응수 턴':'VS';
 $('playerTurns').textContent=state.turns.player+'턴 완료';$('aiTurns').textContent=state.turns.ai+'턴 완료';
 $('playerTurn').hidden=state.side!=='player'||lobby||state.phase==='prize';$('aiTurn').hidden=state.side!=='ai'||lobby||state.phase==='prize';
 $('playerScoreCard').classList.toggle('active',state.side==='player'&&!lobby);$('aiScoreCard').classList.toggle('active',state.side==='ai'&&!lobby);
 $('turnPoints').innerHTML=state.points.toLocaleString('ko-KR')+' <small>점</small>';
 $('turnPoints').title=state.points.toLocaleString('ko-KR')+'점';
 $('diceCount').textContent=(['lobby','ready','ai-ready'].includes(state.phase)?6:state.phase==='rolling'?(state.rollCount??state.dice.length):state.dice.length)+' / '+(state.dice.length+state.held.length===7||state.rollCount===7&&state.phase==='rolling'?7:6);
 let s=selectScore(),selected=state.selection.size,valid=s>0;
 $('selectionPoints').textContent=rescue?(selected?'1개':'—'):selected?(valid?'+'+s.toLocaleString('ko-KR'):'불가'):'0';
 $('selectionPoints').style.color=!rescue&&selected&&!valid?'#e9a188':'#edcf8c';
 $('selectionPoints').title=rescue?'다시 굴릴 주사위를 선택한다.':selected&&!valid?'점수가 되는 조합이 아니다.':$('selectionPoints').textContent+'점';
 $('deckBtn').disabled=!lobby;
 const terms=state.terms,mode=terms?.mode||'cash';
 if(mode==='cash'){
  const bet=terms?.stake||0;
  $('wagerPlayer').textContent=bet?bet+' 크렌':'연습';$('wagerRival').textContent=bet?bet+' 크렌':'연습';
 }else if(mode==='dice'){
  const names=side=>Core.special(terms?.decks[side]||(side==='player'?profile.deck:profile.rival.deck)).map(t=>TYPES[t].name);
  $('wagerPlayer').textContent=names('player').join(' · ')||'특수 주사위 없음';$('wagerRival').textContent=names('ai').join(' · ')||'특수 주사위 없음';
 }else if(mode==='special-badge'){
  $('wagerPlayer').textContent=terms.stake+' 크렌';$('wagerRival').textContent=TOKENS[terms.specialBadge].name;
 }else{
  $('wagerPlayer').textContent=TOKENS[terms?.badges.player??profile.token]?.name||'징표 없음';$('wagerRival').textContent=TOKENS[terms?.badges.ai??profile.rival.token]?.name||'징표 없음';
 }
 $('wagerMode').textContent=MODE_LABELS[mode]+(mode==='dice'?' · 승자가 1개 선택':'');
 $('rollBtn').disabled=!(
  state.phase==='done'||
  ready||
  (choosing&&canContinueSelection())
 );
 $('rollBtn').textContent=state.phase==='done'?(state.scenePlace==='shop'?'잡화점으로 돌아가기':'선술집으로 돌아가기'):lobby?'대결 준비':ready?'주사위 던지기':selected===state.dice.length&&valid?'모두 다시 던지기':'보관 후 다시 던지기';
 $('bankBtn').disabled=!(rescue||choosing&&valid);$('bankBtn').textContent=rescue?'파클 확정':'점수 확정';$('autoBtn').disabled=!(choosing||rescue&&selected);
 $('autoBtn').textContent=selected?'선택 해제':'자동 선택';
 renderTableBadge('player');renderTableBadge('ai');
 $('leaveMatch').hidden=true;
 $('resultPanel').hidden=state.phase!=='done';

}
function redraw(){renderDice();renderUI();save()}
function startMatch(){
 if(worldTransitionActive)return false;
 const encounter=world.encounter;
 if(state.phase!=='lobby'||inMatchView||tradeBrowsing||!encounter||world.place!==World.encounterPlace(encounter)||encounter.started)return false;
 const id=encounter.npcId,offer=encounter.offer;
 if(!validOffer(id,offer)){worldMessage('지금은 그 내기를 할 수 없다.','bad');renderWorld();return false;}
 const {mode,stake}=offer;let terms;
 try{terms=Core.makeTerms(profile,world.accounts[id],mode,stake,TOKENS,false,World.specialOffer(world,id,profile));World.start(world)}
 catch(e){worldMessage(e.message,'bad');renderWorld();return false;}
 state={
 ...newState(state.match+1),
 phase:'ready',
 terms,
 opponentId:id,
 sceneSlot:encounter.slot,
 sceneDay:encounter.day,
 scenePlace:World.encounterPlace(encounter),
 chatterVersion:CHATTER_VERSIONS[id]??0
};

 // Opening speech (presentation only).
 if(World.AURELIUSKLOSTER_NPCS?.[id]||World.MONASTERY_NPCS?.[id])react('matchStart');


 // Badge suppression
 for(const side of ['player','ai']){
  if(badgeSuppressed(side)){
   const id=rawEquippedBadge(side);

   log(
    (side==='player'?'나':rivalName())+
    ' · '+TOKENS[id].name+
    ' 효과 무효화',
    'bad'
   );
  }
 }


  // Eloise's opening dialogue for the Libra badge.
  if(id==='eloise'){
   if(rawEquippedBadge('player')==='libra'){
    react('libraPlayer');
   }else if(
    rawEquippedBadge('ai')==='libra'&&
    badgeSuppressed('player')
   ){
    react('libraSuppress');
   }
  }

 

 // Starting score bonuses
 for(const side of ['player','ai']){
  const badge=TOKENS[equippedBadge(side)];
  if(badge?.startPoints){
   state.scores[side]+=badge.startPoints;
   log(
    (side==='player'?'나':rivalName())+
    ' · '+badge.name+' +'+badge.startPoints+'점',
    'good'
   );
  }
 }
 inMatchView=true;companion(null,null,'','encounterParrot');clearArrival();$('worldView').hidden=true;$('matchView').hidden=false;$('matchDetails').open=false;
 window.scrollTo?.(0,0);
 $('rollBtn').focus({preventScroll:true});
 if(World.ALL_NPCS[id]?.portrait){
 preloadPortrait(World.ALL_NPCS[id].portrait);
 preloadPortrait(
  'assets/characters/reactions/'+id+'-concerned.webp'
 );
}
 renderLoadout();renderMatchScene();
 log('대결 시작 · '+rivalName()+' · '+MODE_LABELS[mode]+' · '+terms.target.toLocaleString('ko-KR')+'점');
 notice('컵이 놓여 있다.');redraw();syncNav();return true;
}

function beginSide(side){
 state.retainIndex=null;
 state.farmReplyRolls=0;
 state.bigReactionPoints=0;  
 state.reaction=null;state.side=side;state.phase=side==='player'?'ready':'ai-ready';state.points=0;state.held=[];state.dice=[];state.selection=new Set();
 if(side==='player'){state.round++;notice(state.overtime?'아직 승부가 나지 않았다.':'내 차례.');}
 else{
  const reply=state.turns.player>state.turns.ai&&state.scores.player>=state.terms.target;
  notice(reply?rivalName()+'의 응수.':rivalName()+'의 차례.');
  if(reply)react('aiReply');
  if(AI.beforeTurn(npc(),aiContext())){
   armAiBadge(equippedBadge('ai'));
  }
  const id=equippedBadge('ai');if(['courage','abundance','applause'].includes(id))armAiBadge(id);
 }
 redraw();
}

function commitSelection(){
 let indexes=[...state.selection];
 let score=selectScore();

 if(score<=0)return null;

 const fixed=activeRetainIndex();

 const retain=fixed===null
  ?null
  :fixed-indexes.filter(i=>i<fixed).length;

 if(state.armed[state.side]==='prudence'){
  state.armed[state.side]=null;
 }

 state.retainIndex=null;

 if(
  equippedBadge(state.side)==='justice'&&
  score>scoring(
   indexes.map(i=>state.dice[i].value)
  )
 ){
  log(
   TOKENS.justice.name+' · +200점',
   'good'
  );
 }
 if(state.armed[state.side]==='harmony')state.armed[state.side]=null;
 state.points+=score;
 let kept=state.dice.filter((_,i)=>state.selection.has(i));
 state.dice=state.dice.filter((_,i)=>!state.selection.has(i));
 let remains=state.dice.map(d=>d.type),gather=null;
 state.held.push(...kept);state.selection.clear();
 state.bankRemaining=remains.length;
 if(!remains.length){if(state.armed[state.side]==='applause'){state.points+=350;state.armed[state.side]=null;}react(state.side+'Hot');remains=[...getDeck()];gather=[...state.held];state.held=[];log((state.side==='player'?'나':rivalName())+' · 모든 주사위 사용!','good')}
 return {score,remains,gather,retain};
 }

 function rollCommitted(d){
  if(d.retain===null){
   return roll(d.remains,null,d.gather);
  }

  const indexes=state.dice
   .map((_,i)=>i)
   .filter(i=>i!==d.retain);

  return roll(null,indexes);
 }

 async function roll(types,only=null,gather=null){
 if(only!==null&&!Array.isArray(only))only=[only];
 if(only===null&&state.armed[state.side]==='abundance'){types=[...types,'bone'];state.armed[state.side]=null;}
 const match=state.match;
 if(!state.reaction?.event.endsWith('Hot')&&state.reaction?.event!=='aiReply')state.reaction=null;
 
 if(state.side==='ai'&&World.AURELIUSKLOSTER_NPCS?.[npcId()]){
  if(npcId()==='traube'&&farmReplyTurn()){
   const first=!state.farmReplyRolls;
   state.farmReplyRolls=(state.farmReplyRolls||0)+1;
   if(!state.reaction?.event.endsWith('Hot'))
    react(first?'aiReplyRoll':'aiReplyReroll');
  }else if((state.points>0||only!==null)&&!state.reaction?.event.endsWith('Hot')){
   react('aiReroll');
  }
 }
 if(state.side==='ai'&&World.MONASTERY_NPCS?.[npcId()]){
  if(farmReplyTurn()){
   const first=!state.farmReplyRolls;
   state.farmReplyRolls=(state.farmReplyRolls||0)+1;
   if(!first&&!state.reaction?.event.endsWith('Hot')){
    react(Dialogue.monasteryReaction(npcId(),'aiReplyReroll')?'aiReplyReroll':'aiReroll');
   }
  }else if((state.points>0||only!==null)&&!state.reaction?.event.endsWith('Hot')){
   react('aiReroll');
  }
 }
 if(!state.reaction)maybeSmallTalk(); 
 state.phase='rolling';state.rollCount=only===null?types.length:state.dice.length;state.selection.clear();
 // Persist the outcome before any pickup or shaking animation.
 state.pendingDice=only===null?diceFor(types):state.dice.map((d,i)=>only.includes(i)?{...d,value:rollValue(d.type),rot:Math.round((Math.random()-.5)*24)}:d);
 const onTable=gather??state.dice,collectCount=only===null?onTable.length:only.length;
 rollVisual={stage:collectCount?'collect':'shake',dice:onTable,only};
 const cup=$('cup');cup.classList.remove('shaking','collecting-cup');
 notice(collectCount?'주사위를 컵에 담는 중…':'컵을 흔드는 중…');redraw();
 if(collectCount){
  cup.classList.add('collecting-cup');
  const rim=cup.getBoundingClientRect?.();
  let order=0;
  [...$('diceArea').children].forEach((node,i)=>{
   if(only!==null&&!only.includes(i))return;
   const r=node.getBoundingClientRect?.();
   node.style.setProperty('--gather-x',rim&&r?(rim.left+rim.width*.5-r.left-r.width*.5)+'px':'0px');
   node.style.setProperty('--gather-y',rim&&r?(rim.top+rim.height*.08-r.top-r.height*.5)+'px':'-72px');
   node.style.setProperty('--gather-delay',order++*35+'ms');
   node.classList.add('collecting-die');
  });
  sound('gather',collectCount);
  await wait(300+(collectCount-1)*35);if(state.match!==match||state.phase!=='rolling')return;
  // All dice being rerolled are inside the cup before any shaking begins.
  rollVisual.stage='shake';renderDice();notice('컵을 흔드는 중…');
 }
 cup.classList.remove('collecting-cup');void cup.offsetWidth;cup.classList.add('shaking');sound('shake');
 await wait(640);if(state.match!==match||state.phase!=='rolling')return;
 rollVisual.stage='throw';state.dice=state.pendingDice;renderDice(true,only);renderUI();sound('clack');
 await wait(1000+state.dice.length*55);if(state.match!==match||state.phase!=='rolling')return;
 cup.classList.remove('shaking');resolveRoll();
}
function later(fn,ms){
 const match=state.match;
 setTimeout(()=>{if(state.match===match)fn()},ms);
}
function resolveRoll(){
 if(state.phase!=='rolling')return;
 rollVisual=null;$('cup').classList.remove('shaking','collecting-cup');
 if(state.pendingDice)state.dice=state.pendingDice;
 state.pendingDice=null;
 const side=state.side,choices=legalChoices(state.dice,equippedBadge(side));
 if(!choices.length){
  if(state.armed[side]==='retry'){
   state.armed[side]=null;
   notice('재기의 인장 · 파클 무효','good');log((side==='player'?'나':rivalName())+' · 재기의 인장으로 파클 무효','good');
   // Generate and checkpoint the replacement roll immediately.
   return roll(state.dice.map(d=>d.type));
  }
    if(
   TOKENS[equippedBadge(side)]?.autoSalvage &&
   !state.tokenUsed[side] &&
   state.points>0
  ){
   const saveId=equippedBadge(side);
   const saved=state.points;

   state.tokenUsed[side]=true;
   state.scores[side]+=saved;
   state.armed[side]=null;
   state.retainIndex=null;
   state.points=0;
   state.selection.clear();
   state.phase='bust';

   react(side+'Bust');

   notice(
    TOKENS[saveId].name+' · '+
    saved.toLocaleString('ko-KR')+'점 확정',
    'good'
   );

   log(
    (side==='player'?'나':rivalName())+
    ' · '+TOKENS[saveId].name+
    ' · '+saved+'점 확정',
    'good'
   );

   redraw();
   later(switchTurn,1450);
   return;
  }
  if(['fish','patience'].includes(state.armed[side])){
   const saveId=state.armed[side],saved=Math.min(saveId==='patience'?500:Infinity,FarkleRules.fishSalvage(state.points));
   state.scores[side]+=saved;state.armed[side]=null;state.points=0;state.selection.clear();state.phase='bust';
   react(side+'Bust');notice(TOKENS[saveId].name+' · '+saved.toLocaleString('ko-KR')+'점 확정',saved?'good':'bad');
   log((side==='player'?'나':rivalName())+' · '+TOKENS[saveId].name+' · '+saved+'점 확정',saved?'good':'bad');
   redraw();later(switchTurn,1450);return;
  }
  // A smith charm is a reactive single-die reroll, not a free turn or a
  // second roll of the whole table. Preserve the unbanked score until chosen.
  if(canRescueBust(side)){
   if(side==='player'){
    state.phase='bust-choice';state.selection.clear();
    notice('파클 · 주사위 1개 선택 또는 파클 확정','bad');redraw();return;
   }
   const decision=AI.decide(npc(),aiContext());
   if(decision?.action==='reroll'){
    state.tokenUsed.ai=true;log(rivalName()+' · 장인의 인장 사용','good');return roll(null,[decision.index]);
   }
  }
  return finalizeBust();
 }
 // Keep the reply line visible until a meaningful roll event or the end of the turn.
 const passiveBadge=equippedBadge(side);
 if(FarkleRules.passiveCombinations(passiveBadge).length&&choices[0].score>scoring(choices[0].indexes.map(i=>state.dice[i].value))){log(TOKENS[passiveBadge].name+' · 추가 족보','good');}
 if(state.armed[side]==='courage'){state.points+=300;state.armed[side]=null;log('용기의 인장 · +300점','good');}

 if(!['aiReply','aiReplyRoll','aiReplyReroll','aiReroll','chatter','badge','rodUse','divinityUse'].includes(state.reaction?.event)){
  state.reaction=null;
 }

 if(choices[0].score>=1000&&
    !['badge','rodUse','divinityUse'].includes(state.reaction?.event)){
  react(side+'Big');

  state.bigReactionPoints=Math.max(
   state.bigReactionPoints||0,
   state.points+choices[0].score
  );
 }

 state.phase=side==='player'?'choosing':'ai-choice';notice(side==='player'?'점수가 되는 눈을 고르자.':rivalName()+'의 선택…');redraw();
 if(side==='ai')later(()=>aiChoose(choices),830);
}
function finalizeBust(){
 const side=state.side;
 if(!['rolling','bust-choice'].includes(state.phase))return false;
 state.retainIndex=null;
 state.armed[side]=null;
 state.phase='bust';
 state.selection.clear();
 react(side+'Bust');
 notice(state.points?'파클 · −'+state.points.toLocaleString('ko-KR')+'점':'파클','bad');
 log((side==='player'?'나':rivalName())+' · 파클 ('+state.points+'점 소멸)','bad');
 state.points=0;redraw();later(switchTurn,1450);return true;
}

function bank(){
 const side=state.side;
 let score=state.points;
 if(!score)return;

 if(state.armed[side]==='humility'){
  if(score>0&&score<=300){
   score+=150;
   log(
    (side==='player'?'나':rivalName())+
    ' · 겸손의 인장 +150점',
    'good'
   );
  }
  state.armed[side]=null;
 }

 if(state.armed[side]==='temperance'){score+=Math.min(250,(state.bankRemaining||0)*50);state.armed[side]=null;}
 if(['fish','patience','applause','harmony'].includes(state.armed[side]))state.armed[side]=null;
 if(state.armed[side]==='dawn'){score+=250;state.armed[side]=null;log((side==='player'?'나':rivalName())+' · 여명의 인장 +250점','good')}
 if(state.armed[side]==='amplify'){
  const bonus=Math.floor(score*.25/50)*50;
  score+=bonus;
  state.armed[side]=null;

  log(
   (side==='player'?'나':rivalName())+
   ' · 증폭의 인장 +'+bonus+'점',
   'good'
  );
 } 
 const opponent=Core.other(side),before=state.scores[side]-state.scores[opponent];
 state.scores[side]+=score;
 const reactedPoints=state.bigReactionPoints||0;

 const newBigScore=
  score>=1000&&
  (
   reactedPoints===0||
   score-reactedPoints>=1000
  );

 if(newBigScore){
  react(side+'Big');
 }else if(
  before<=0&&
  state.scores[side]>state.scores[opponent]&&
  state.scores[opponent]>0
 ){
  react(side+'Lead');
 }else if(!state.reaction?.event.endsWith('Hot')){
  state.reaction=null;
  if(side==='ai'&&(World.AURELIUSKLOSTER_NPCS?.[npcId()]||World.MONASTERY_NPCS?.[npcId()]))react('aiBank');
 }
 state.points=0;state.selection.clear();state.phase='banked';
 notice((side==='player'?'나':rivalName())+' · '+score+'점 확정','good');log((side==='player'?'나':rivalName())+' · '+score+'점 확정','good');redraw();
 later(switchTurn,1150);
}
function switchTurn(){
 if(state.phase!=='banked'&&state.phase!=='bust')return;
 state.turns[state.side]++;
 const outcome=Core.roundOutcome(state.scores,state.turns,state.terms.target);
 if(outcome.status==='win')return endMatch(outcome.winner);
 if(outcome.status==='overtime'){state.overtime++;log('동점 · 연장 '+state.overtime+'라운드 진입','good')}
 if(state.side==='player'){beginSide('ai');later(()=>{if(state.phase==='ai-ready')roll([...getDeck('ai')])},800);}
 else beginSide('player');
}
function aiContext(){
 return {dice:state.dice,deck:getDeck('ai'),points:state.points,mine:state.scores.ai,theirs:state.scores.player,
  target:state.terms.target,reply:state.turns.ai<state.turns.player,
  badge:equippedBadge('ai'),
  used:state.tokenUsed.ai,
  armed:state.armed.ai,
  retainSupported:true};
}
function armAiBadge(id){
 if(state.tokenUsed.ai||equippedBadge('ai')!==id)return;
 state.tokenUsed.ai=true;state.armed.ai=id;
 log(rivalName()+' · '+TOKENS[id].name+' 활성화','good');
}
function flipAllDice(){
 const side=state.side,id=equippedBadge(side);
 if(!TOKENS[id]?.flipAll||state.tokenUsed[side]||!['choosing','ai-choice'].includes(state.phase)||!state.dice.length)return false;
 state.tokenUsed[side]=true;log((side==='player'?'나':rivalName())+' · '+TOKENS[id].name+' 사용','good');
 state.phase='rolling';state.selection.clear();state.pendingDice=state.dice.map(d=>({...d,value:7-d.value}));rollVisual={stage:'flip',dice:state.dice,only:null};
 if(side==='ai')state.reaction={event:'badge',line:'전원! 반대 방향으로!',mood:'pleased'};
 notice('모든 주사위가 뒤집힌다.');redraw();for(const el of $('diceArea').children)el.classList.add('compass-turn');sound('clack');
 later(resolveRoll,350);return true;
}

function convertAllDice(){
 const side=state.side;
 const id=equippedBadge(side);
 const token=TOKENS[id];

 if(!token?.convertAll||
    state.tokenUsed[side]||
    !['choosing','ai-choice'].includes(state.phase)||
    !state.dice.length){
  return false;
 }

 const converted=FarkleRules.convertDice(state.dice,id);

 const changed=converted
  .map((d,i)=>d.value!==state.dice[i].value?i:-1)
  .filter(i=>i>=0);


 if(!changed.length)return false;

 state.tokenUsed[side]=true;

 if(side==='ai'&&id==='rod'&&npcId()==='gaston'){
  react('rodUse');
 }
 if(side==='ai'&&id==='divinity'&&npcId()==='benedict'){
  react('divinityUse');
 }

 log(
  (side==='player'?'나':rivalName())+
  ' · '+token.name+' 사용',
  'good'
 );

 state.phase='rolling';
 state.selection.clear();
 state.pendingDice=converted;

 rollVisual={
  stage:'flip',
  dice:state.dice,
  only:changed
 };

 notice('주사위의 눈이 바뀐다.');
 redraw();

 [...$('diceArea').children].forEach((el,i)=>{
  if(changed.includes(i)){
   el.classList.add('compass-turn');
  }
 });

 sound('clack');
 later(resolveRoll,350);

 return true;
}

function copyFace(index,source){
 const side=state.side;
 const id=equippedBadge(side);

 if(id!=='forgery'||
    state.tokenUsed[side]||
    !['choosing','ai-choice'].includes(state.phase)||
    !Number.isInteger(index)||
    !Number.isInteger(source)||
    index===source||
    !state.dice[index]||
    !state.dice[source]){
  return false;
 }

 const next=state.dice[source].value;

 if(state.dice[index].value===next){
  return false;
 }

 state.tokenUsed[side]=true;

 log(
  (side==='player'?'나':rivalName())+
  ' · '+TOKENS[id].name+' 사용',
  'good'
 );

 state.phase='rolling';
 state.selection.clear();

 state.pendingDice=state.dice.map((d,i)=>
  i===index?{...d,value:next}:d
 );

 resolveRoll();
 return true;
}

function flipCompass(index){
 const side=state.side;
 const id=equippedBadge(side);
 const token=TOKENS[id];

 if(!token||(!token.flip&&!token.set&&!token.shift)||
    state.tokenUsed[side]||
    !Number.isInteger(index)||
    !state.dice[index]||
    !['choosing','ai-choice'].includes(state.phase)){
  return false;
 }

 const current=state.dice[index].value;

 const next=token.shift
  ?current+token.shift
  :token.set||7-current;

 if(next<1||next>6)return false;

 state.tokenUsed[side]=true;

 log(
  (side==='player'?'나':rivalName())+
  ' · '+token.name+' 사용',
  'good'
 );

 state.phase='rolling';
 state.selection.clear();

 state.pendingDice=state.dice.map((d,i)=>
  i===index?{...d,value:next}:d
 );

 resolveRoll();
 return true;
}
function aiChoose(){
 if(state.phase!=='ai-choice')return;
 const decision=AI.decide(npc(),aiContext());if(!decision)return;

 if(decision.action==='convert-all')return convertAllDice();
 if(decision.action==='flip-all')return flipAllDice();
 if(decision.action==='flip')return flipCompass(decision.index);
 if(decision.action==='copy-face'){
  return copyFace(decision.index,decision.source);
 }
 if(decision.action==='reroll'){
  state.tokenUsed.ai=true;log(rivalName()+' · '+TOKENS[equippedBadge('ai')].name+' 사용','good');return roll(null,decision.indexes??decision.index);
 }
 const aiBadge=equippedBadge('ai');if(aiBadge==='harmony'&&decision.score>=400)armAiBadge(aiBadge);if(aiBadge==='temperance'&&decision.action==='bank')armAiBadge(aiBadge);if(aiBadge==='patience'&&decision.action==='roll'&&state.points+decision.score>=400)armAiBadge(aiBadge);
 state.selection=new Set(decision.indexes);redraw();sound('select');
 later(()=>{
  if(state.phase!=='ai-choice')return;
  if(
  decision.action==='roll'&&
  Number.isInteger(decision.retainIndex)
  ){
  armRetain(
    'ai',
    decision.retainIndex
  );

  state.selection=new Set(
    decision.indexes
  );
  }

  if(
  decision.action==='roll'&&
  !canContinueSelection()
  ){
  return;
  }

  const d=commitSelection();

  if(!d)return;
  
  if(decision.action==='bank'){
   if(decision.armDawn)armAiBadge('dawn');

   if(equippedBadge('ai')==='humility'&&
      state.points>0&&state.points<=300){
    armAiBadge('humility');
   }

   bank();
  }

else{
 if(decision.armRetry){
  armAiBadge('retry');
 }

 if(decision.armFish){
  armAiBadge('fish');
 }

 rollCommitted(d);
}
 },720);
}
function endMatch(side){
 if(state.phase==='done'||state.phase==='prize')return;
 state.winner=side;react(side+'Win');
 if(state.terms.mode==='dice'&&side==='player'){
  state.phase='prize';notice('승리 · 주사위 선택','good');redraw();openModal('prize');return;
 }
 let choice=null;
 if(state.terms.mode==='dice'){
  const eligible=Core.prizeOptions(state.terms,side);
  // If a previously lost die is part of this legal wager, take it back.
  // Otherwise retain the original value-based prize preference.
  choice=World.claimFor(world,npcId(),'dice',eligible)?.id||eligible.sort((a,b)=>TYPES[b].price-TYPES[a].price)[0];
 }
 finishSettlement(side,choice);
}
function finishSettlement(side,choice=null){
 if(state.phase==='done')return;
 const win=side==='player';
 let result;
 try{result=Core.settle(profile,profile.rival,state.terms,side,choice)}catch(e){notice(e.message,'bad');return;}
 state.phase='done';react(side+'Win');
 if(state.terms.mode==='special-badge'&&win&&result.badges.includes(state.terms.specialBadge)){
  const line=Dialogue.uniquePrizeLine(npcId(),state.terms.specialBadge,flavorSeed());
  if(line&&state.reaction)state.reaction.line=line;
 }
 if(!win&&state.terms.mode==='special-badge'){
  const line=Dialogue.monasteryChallengeLoss(npcId(),state.terms.specialBadge);
  if(line&&state.reaction)state.reaction.line=line;
 }
 if(win&&npcId()==='toby'&&state.terms.mode==='cash'&&state.terms.stake>0){
  if(profile.rival.coins<=20)state.reaction.line='오늘은 여기까지만 해야겠다. 아버지한테 씨앗 살 돈까지 잃었다고 할 순 없잖아.';
  else if(Dialogue.flavorUnit(flavorSeed()+'|honor')<.4)state.reaction.line='졌으니까 돈을 내야지. 아쉽긴 하지만 약속은 약속이잖아.';
 }
 World.finish(world,{winner:side,mode:state.terms.mode,stake:state.terms.stake,result,scores:state.scores});
 if(win)profile.wins++;else profile.losses++;
 if(!profile.rival.token&&profile.rival.tokens.length)profile.rival.token=profile.rival.tokens[0];
 World.ensureValcaronLoadouts(world);
 const names=[...result.dice.map(t=>TYPES[t].name),...result.badges.map(t=>TOKENS[t].name)];
 const amount=win?result.coins:-result.coins;
 const reward=names.length?names.join(' · ')+(win?' 획득':' 상실'):(amount>0?'+':'')+amount+' 크렌';
 notice(win?'승리':'패배',win?'good':'bad');log((win?'승리 · ':'패배 · ')+reward,win?'good':'bad');
 state.receipt={win,amount,reward,dice:result.dice,badges:result.badges};
 // A prize selection is the only modal involved; on settlement the player
 // remains at the table and sees the actual transfer once, never re-settles.
 if(modalType==='prize'){modalType=null;modalReturnFocus=null;$('modalOverlay').hidden=true;$('app').inert=false;syncNav();}
 renderLoadout();renderResult();redraw();
 if(World.stopDue(world))later(()=>{if(state.phase==='done'&&World.stopDue(world))resumeJourney();},Math.max(4500,speechDuration(state.reaction?.event,state.reaction?.line,npcId())+SPEECH_FADE));
 $('rollBtn').focus({preventScroll:true});
}

function renderResult(){
 const receipt=state.receipt;
 const panel=$('resultPanel');panel.replaceChildren();
 if(!receipt)return;
 panel.setAttribute('data-win',String(receipt.win));
 const title=div('result-heading',receipt.win?'승리':rivalName()+'의 승리');
 const scores=div('result-scores','나 '+state.scores.player.toLocaleString('ko-KR')+' · '+rivalName()+' '+state.scores.ai.toLocaleString('ko-KR'));
 const transfer=div('result-transfer');
 if(receipt.amount){
  const coins=div('result-coins');
  for(let i=0;i<Math.min(5,Math.ceil(Math.abs(receipt.amount)/5));i++)coins.append(div('result-coin','✦'));
  transfer.append(coins);
 }
 for(const id of receipt.dice)transfer.append(cubeNode(id,id==='jade'?5:1));
 for(const id of receipt.badges)transfer.append(badgeArt(id));
 const reward=div('result-reward',receipt.amount||receipt.dice.length||receipt.badges.length?receipt.reward:'판돈 변동 없음');
 if(transfer.children.length)panel.append(title,scores,transfer,reward);else panel.append(title,scores,reward);
}
$('rollBtn').onclick=()=>{
 if(state.phase==='done')return goWorld(state.scenePlace||'tavern');
 if(state.phase==='lobby')return;
 if(state.phase==='ready'&&state.side==='player')return roll([...getDeck('player')]);
 if(canSelect()&&canContinueSelection()){
  let x=commitSelection();
  if(x)rollCommitted(x);
 }
};
$('autoBtn').onclick=()=>{
 if(!canPickDice())return;
 if(state.selection.size){state.selection.clear();sound('release');redraw();return;}
 if(waitingForBustChoice())return;
const best=legalChoices(
 state.dice,
 equippedBadge(state.side)
).find(c=>
 activeRetainIndex()===null||
 (
  !c.indexes.includes(activeRetainIndex())&&
  state.dice.length-c.indexes.length>=2
 )
);
 if(best){state.selection=new Set(best.indexes);sound('select');redraw()}
};
$('bankBtn').onclick=()=>{if(waitingForBustChoice())return finalizeBust();if(!canSelect())return;let x=commitSelection();if(x)bank()};

$('tokenBtn').onclick=()=>{
 if(modalType||!canUsePlayerBadge())return;
let token=equippedBadge('player');

if(TOKENS[token]?.retain){
 if(armRetain(
  'player',
  [...state.selection][0]
 )){
  notice(
   '신중의 인장 · 유지할 눈을 정했다. 점수가 되는 주사위를 선택하자.',
   'good'
  );

  sound('ui');
  redraw();
 }

 return;
}

 if(TOKENS[token]?.copyFace){
  const [index,source]=[...state.selection];
  if(copyFace(index,source))sound('ui');
  return;
 }

 if(TOKENS[token]?.convertAll){
  convertAllDice();
  return;
 }

 if(TOKENS[token]?.flipAll){

  flipAllDice();
  return;
 }

 if(token==='compass'||TOKENS[token]?.set||TOKENS[token]?.shift){
  if(flipCompass([...state.selection][0]))sound('ui');
  return;
 }

 state.tokenUsed.player=true;
 if(rerollBadge(token)){let idx=[...state.selection];log(TOKENS[token].name+' 사용','good');roll(null,idx)}
 else{state.armed.player=token;notice(TOKENS[token].name+' 활성화','good');log(TOKENS[token].name+' 활성화','good');redraw()}
 sound('ui')
};

$('soundBtn').onclick=()=>{profile.sound=!profile.sound;save();renderUI();sound('ui')};
let modalType=null,modalReturnFocus=null;
// Same handlers as mouse controls; never bypass state/score/badge validation.
function handleMatchKey(e){
 if(!inMatchView||modalType||$('matchDetails').open||e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;
 const target=e.target,tag=target?.tagName?.toUpperCase();
 if(['INPUT','SELECT','TEXTAREA','OPTION'].includes(tag)||target?.isContentEditable||target?.closest?.('[contenteditable="true"]'))return;
 // Keep native keyboard navigation on links and buttons outside gameplay.
 if((tag==='BUTTON'||tag==='A')&&!target.closest?.('#diceArea, .actions'))return;
 // Physical A/Q positions also work with the Korean keyboard layout.
 const key=e.code==='KeyA'?'a':e.code==='KeyQ'?'q':e.key?.toLowerCase();
 const digit=/^[1-7]$/.test(key);
 const id=({' ':'rollBtn',enter:'bankBtn',a:'autoBtn',q:'tokenBtn'})[key];
 if(!digit&&!id)return;
 // Consume recognized in-match keys even if disabled; no held-key repeat or
 // default button activation can accidentally trigger an action.
 e.preventDefault();
 if(e.repeat)return;
 if(digit){if(canPickDice())toggleDie(Number(key)-1);return}
 const control=$(id);if(!control.disabled)control.onclick();
}
function equipCounts(){const counts={};for(let t of profile.deck)counts[t]=(counts[t]||0)+1;return counts}
function unlocked(){return !world.activeWork&&!herbWorkReceipt&&(state.phase==='lobby'||state.phase==='done')}
function modalHeader(title,sub){$('modalTitle').textContent=title;$('modalSub').textContent=sub}
function button(txt,handler,disabled=false,cl=''){let b=document.createElement('button');b.type='button';b.textContent=txt;b.disabled=disabled;b.className=cl;b.addEventListener('click',handler);return b}
function div(cl,txt=''){let e=document.createElement('div');e.className=cl;e.textContent=txt;return e}
// Presentation-only paging: retain all rendered cards and their original
// handlers. A purchase/equip redraw keeps the current page if it still exists.
const pagePositions=new Map(),activePagers=new Map();
let collectionCategory='dice',journalCategory='all',badgeCategory='general';
function pageSize(kind){
 const w=window.innerWidth||1920,h=window.innerHeight||900;
 if(kind==='rules')return 1;
 if(kind==='journal')return w<=760&&h>w?4:3;
 if(kind==='travel')return h<500?2:3;
 if(kind==='reference')return w<=760||(w>h&&h<=650)?1:3;
 if(kind==='fixed-choices')return 4;
 if(kind==='choices')return h<500?4:w<600?4:6;
 if(kind==='drinks')return h<500?3:6;
 if(kind==='cards')return w<=760&&h>w?2:3;
 return 3;
}
function paginateGrid(grid,key,kind='cards'){
 // The headless simulation uses a minimal fake DOM; paging is presentation only.
 if(!grid?.after)return;
 for(const element of activePagers.keys())if(!element.isConnected)activePagers.delete(element);
 const old=activePagers.get(grid);
 old?.nav.remove();
 const cards=Array.from(grid.children),nav=div('page-controls');
 const status=div('page-indicator');
 status.setAttribute('aria-live','polite');
 const prev=button('‹ 이전',()=>step(-1),false,'page-button'),next=button('다음 ›',()=>step(1),false,'page-button');
 let index=pagePositions.get(key)||0;
 function update(){
  const size=pageSize(kind),count=Math.max(1,Math.ceil(cards.length/size));
  index=Math.min(Math.max(0,index),count-1);pagePositions.set(key,index);
  cards.forEach((card,i)=>card.hidden=i<index*size||i>=(index+1)*size);
  nav.hidden=count<=1;prev.disabled=index===0;next.disabled=index>=count-1;
  status.textContent=(index+1)+' / '+count;
 }
 function step(delta){index+=delta;update();}
 nav.append(prev,status,next);grid.after(nav);
 activePagers.set(grid,{nav,update});update();
}
function paginateRules(body){
 if(!body?.after)return;
 const nodes=Array.from(body.children),pages=div('rule-pages');
 // Group by subject, with short groups suited to narrow and short viewports.
 const groups=[[0,1,2],[3,4],[5,6],[7],[8,9],[10],[11,12]];
 for(const indices of groups){
  const section=div('rule-page');
  for(const i of indices)if(nodes[i])section.append(nodes[i]);
  if(section.children.length)pages.append(section);
 }
 // Preserve any future rule text not covered by the current subject groups.
 for(const elem of Array.from(body.children))if(elem!==pages){const section=div('rule-page');section.append(elem);pages.append(section);}
 body.replaceChildren(pages);paginateGrid(pages,'rules','rules');
}
window.addEventListener?.('resize',()=>{
 for(const [grid,pager] of activePagers){
  if(!grid.isConnected){activePagers.delete(grid);continue;}
  pager.update();
 }
});
function itemCard(type,shop,source=null){
 let t=TYPES[type],c=div('item-card'),top=div('item-top');

 if(t.image){
  const art=document.createElement('img');
  art.className='die-catalog-art';
  art.alt=t.name;

  art.onerror=()=>{
   art.onerror=null;
   art.replaceWith(cubeNode(type,type==='jade'?5:1));
  };

  top.append(art);
  art.src=t.image;
 }else{
  top.append(cubeNode(type,type==='jade'?5:1));
 }

 let info=div('');
 info.append(div('item-name',t.name),div('item-detail',t.material));
 top.append(info);
 c.append(top,div('item-detail',t.desc));
 let max=Math.max(...t.weights),bars=div('weight-bars'),labels=div('weight-labels');t.weights.forEach((w,i)=>{let bar=div('');bar.style.height=(w/max*100)+'%';bar.title=(i+1)+'눈: '+(w/t.weights.reduce((a,b)=>a+b,0)*100).toFixed(1)+'%';bars.append(bar);labels.append(div('',String(i+1)))});c.append(bars,labels);
 let actions=div('item-actions');
 if(shop){
  const item=(source?World.traderCatalog(world,source):World.shopCatalog(world))[type];const count=World.currentStock(world,source)[type]||0;
  actions.append(button(count?item.price+' 크렌 · 구매':'품절',()=>purchase(type,source),!unlocked()||!count||profile.coins<item.price,'buy'));
  c.append(div('item-detail','재고 '+count+'개 · 보유 '+(profile.owned[type]||0)+'개'));
 }else{
  let count=equipCounts()[type]||0,maxOwned=profile.owned[type]||0;
  c.append(div('item-detail','장착 '+count+' / 보유 '+maxOwned));
  actions.append(button('−',()=>{if(!unlocked()||type==='bone'||!count)return;let i=profile.deck.indexOf(type);profile.deck[i]='bone';save();if(!inMatchView)renderWorld();renderLoadout();redraw();openModal('collection')},!unlocked()||type==='bone'||!count),button('+',()=>{if(!unlocked()||count>=maxOwned||type==='bone')return;let i=profile.deck.indexOf('bone');if(i===-1)return;profile.deck[i]=type;save();if(!inMatchView)renderWorld();renderLoadout();redraw();openModal('collection')},!unlocked()||type==='bone'||count>=maxOwned||!profile.deck.includes('bone')));
 }
 c.append(actions);return c;
}

const VALCARON_BADGE_ART=new Set([
 'ascend','descend','novice',
 'initiative','amplify','trinity',
 'rod','libra',
 'applause','temperance','humility'
]);

const badgeImageCache=new Map();

function prepareBadgeArt(element,id){
 element.setAttribute('data-art-ready','false');

 if(!VALCARON_BADGE_ART.has(id)||!window.Image){
  return;
 }

 function apply(ready){
  if(element.getAttribute('data-badge')===id){
   element.setAttribute(
    'data-art-ready',
    ready?'true':'false'
   );
  }
 }

 let entry=badgeImageCache.get(id);

 if(entry){
  if(entry.ready!==null){
   apply(entry.ready);
  }else{
   entry.listeners.add(apply);
  }
  return;
 }

 entry={
  ready:null,
  listeners:new Set([apply])
 };

 badgeImageCache.set(id,entry);

 const image=new window.Image();

 function finish(ready){
  entry.ready=ready;

  for(const listener of entry.listeners){
   listener(ready);
  }

  entry.listeners.clear();
 }

 image.onload=()=>finish(true);
 image.onerror=()=>finish(false);

 image.src='assets/badges/'+id+'.webp';
}

function badgeArt(id){
 const el=div('badge-art');

 el.setAttribute('data-badge',id);
 el.setAttribute('role','img');
 el.setAttribute('aria-label',TOKENS[id].name);

 prepareBadgeArt(el,id);

 return el;
}
function tokenCard(id,shop,source=null){
 const t=TOKENS[id];let c=div('item-card'),top=div('item-top');top.append(badgeArt(id));let info=div('');info.append(div('item-name',t.name));top.append(info);c.append(top,div('item-detail',t.desc));if(t.flavor)c.append(div('item-detail item-flavor',t.flavor));
 let actions=div('item-actions'),count=profile.tokens.filter(x=>x===id).length;
 c.append(div('item-detail','보유 '+count+'개 · '+(t.kind==='unique'?'특수 징표':'일반 징표')));
 if(shop){const item=(source?World.traderCatalog(world,source):World.shopCatalog(world))[id],remaining=World.currentStock(world,source)[id]||0;c.append(div('item-detail','재고 '+remaining+'개'));actions.append(button(remaining?item.price+' 크렌 · 구매':'품절',()=>purchase(id,source),!unlocked()||!remaining||profile.coins<item.price,'buy'))}
 else if(profile.token===id){actions.append(button('장착 해제',()=>{if(!unlocked())return;profile.token=null;save();if(!inMatchView)renderWorld();renderUI();renderLoadout();openModal('collection')},!unlocked()))}
 else actions.append(button('장착',()=>{if(!unlocked()||!count)return;profile.token=id;save();if(!inMatchView)renderWorld();renderUI();renderLoadout();openModal('collection')},!unlocked()||!count));
 c.append(actions);return c;
}

const NAV_MODAL={map:'mapNav',collection:'collectionNav',journal:'journalNav',badges:'badgeNav',rules:'rulesNav'};
function categoryTabs(values,current,change){
 const tabs=div('collection-tabs journal-tabs');
 for(const [id,label] of values){const tab=button(label,()=>change(id),false,'page-button');tab.setAttribute('aria-pressed',String(current===id));tabs.append(tab);}
 return tabs;
}
function renderMap(body){
 modalHeader('크렌델 왕국 지도','');
 const visited=new Set(World.discoveredRegions(world)),journey=world.journey;
 const map=div('kingdom-map');map.setAttribute('aria-label','현재 발견한 지역과 연결 경로');
 // Schematic only: no definitive geography until the kingdom artwork exists.
 const land=div('map-land'),nodes=div('map-nodes');
 for(const id of Object.keys(World.REGIONS)){
  const seen=visited.has(id),current=!journey&&world.region===id,node=div('map-node'+(seen?' discovered':' undiscovered')+(current?' current':''));
  node.setAttribute('data-region',id);
  node.append(div('map-mark',seen?(id==='haarsternort'?'♜':id==='saltvik'?'⚓':'⌂'):'☁'),div('map-name',seen?World.REGIONS[id].name:'미발견 지역'));
  if(current)node.append(div('map-here','현재 위치'));
  nodes.append(node);
 }
 land.append(nodes);map.append(land);body.append(map);
 if(journey)body.append(div('map-position',World.REGIONS[journey.from].name+' → '+World.REGIONS[journey.to].name+' · '+World.regionInfo(world).name));
 else body.append(div('map-position',World.REGIONS[world.region].name+' · '+(world.place==='tavern'?World.regionInfo(world).tavern:world.place==='shop'?World.regionInfo(world).shopName:World.hubName(world))));
 const roads=div('map-road-list');
 for(const r of World.ROADS.filter(r=>visited.has(r.from)&&visited.has(r.to)))roads.append(div('map-road',World.REGIONS[r.from].name+' — '+World.REGIONS[r.to].name+' · '+r.days+'일'));
 if(roads.children.length)body.append(roads);
}
function journalGroup(id){
 if(id==='thomas'&&world.visitedMonastery)return 'monastery';
 if(id==='felix'||World.TRAVEL_NPCS[id])return 'travelers';
 return Object.keys(World.REGIONS).find(key=>World.REGIONS[key].npcs.includes(id))||'travelers';
}
function renderJournal(body){
 modalHeader('인물 일지','');
 const ids=(world.journalKnown||[]).filter(id=>World.ALL_NPCS[id]),groups=[['all','전체'],...Object.keys(World.REGIONS).filter(id=>World.discoveredRegions(world).includes(id)||ids.some(n=>journalGroup(n)===id)).map(id=>[id,World.REGIONS[id].name]),['travelers','여행자']];
 if(!groups.some(([id])=>id===journalCategory))journalCategory='all';
 body.append(categoryTabs(groups,journalCategory,id=>{journalCategory=id;openModal('journal')}));
 const grid=div('inventory-grid journal-grid'),filtered=ids.filter(id=>journalCategory==='all'||journalGroup(id)===journalCategory);
 for(const id of filtered){
  const n=World.ALL_NPCS[id],card=div('journal-card'),img=document.createElement('img');if(n.portrait){img.src=n.portrait;}else{img.style.visibility='hidden';}img.alt=n.name;img.className='journal-portrait';framePortrait(img,id);
  const preview=button('',()=>openModal('journal-detail',{id}),false,'journal-preview');preview.setAttribute('aria-label',n.name+' 원본 일러스트 보기');preview.append(img);
  const info=div('journal-person');info.append(div('item-name',n.name),div('item-detail',n.role),div('journal-drink',(n.preferredDrinks||[]).map(d=>World.DRINKS[d]?.name).filter(Boolean).join(' · ')||'—'));
  card.setAttribute('data-npc',id);card.append(preview,info);grid.append(card);
 }
 if(!filtered.length)body.append(div('empty-record','아직 기록한 인물이 없다.'));
 else{body.append(grid);paginateGrid(grid,'journal-'+journalCategory,'journal');}
}
function renderJournalDetail(body,id){
 const n=World.ALL_NPCS[id];if(!n||!(world.journalKnown||[]).includes(id))return renderJournal(body);
 modalHeader(n.name,n.role);
 const detail=div('journal-detail');
const img=document.createElement('img');

loadPortrait(img,n.portrait);

img.alt=n.name+' 원본 일러스트';
img.className='journal-full-portrait';
 detail.append(img);body.append(detail);
 const actions=div('journal-detail-actions');actions.append(div('journal-drink',(n.preferredDrinks||[]).map(d=>World.DRINKS[d]?.name).filter(Boolean).join(' · ')||'—'),button('일지로 돌아가기',()=>openModal('journal'),false,'page-button'));body.append(actions);
}
function renderBadgeAlbum(body){
 modalHeader('징표 도감','');
 body.append(categoryTabs([['general','일반 징표'],['unique','고유 징표']],badgeCategory,id=>{badgeCategory=id;openModal('badges')}));
 const ids=Object.keys(TOKENS).filter(id=>TOKENS[id].kind===badgeCategory),known=new Set(profile.badgeAlbum||[]),grid=div('inventory-grid');
 body.append(div('album-count',ids.filter(id=>known.has(id)).length+' / '+ids.length+' 수집'));
 for(const id of ids){
  const t=TOKENS[id],card=div('item-card album-card');
  if(known.has(id)){
   const top=div('item-top');top.append(badgeArt(id),div('item-name',t.name));card.append(top,div('item-detail',t.desc));if(t.flavor)card.append(div('item-detail item-flavor',t.flavor));
   card.append(div('album-status',profile.tokens.includes(id)?'보유 중':'수집 기록'));card.setAttribute('data-badge-id',id);
  }else{
   card.className+=' unknown-badge';const top=div('item-top');top.append(div('album-silhouette','?'),div('item-name','미발견 징표'));card.append(top);
  }
  grid.append(card);
 }
 body.append(grid);paginateGrid(grid,'badges-'+badgeCategory);
}
function renderTravel(body){
 modalHeader('지역 이동',World.regionInfo(world).name);
 const grid=div('route-list'),routes=World.travelRoutes(world);
 for(const route of routes){
  const card=div('route-card'),info=div('route-info'),stops=World.routeStops(route.days).map(s=>s.kind==='camp'?'야영지':'여관');
  info.append(div('route-name',World.REGIONS[route.to].name),div('route-meta','일반 여정 · '+route.days+'일 · '+route.fare+'크렌'));
  if(stops.length)info.append(div('route-stops',stops.join(' → ')));
  const can=World.canTravel(world,profile,route.to);
  const departBtn=button(can?'출발':profile.coins<route.fare?'크렌 부족':'출발 불가',()=>depart(route.to),!can,'primary route-depart');
  departBtn.setAttribute('data-destination',route.to);card.append(info,departBtn);grid.append(card);
 }
 if(!routes.length)body.append(div('empty-record','이어지는 길이 없다.'));
 else{body.append(grid);paginateGrid(grid,'travel-'+world.region,'travel');}
}
function openModal(type,data={}){
 if(worldTransitionActive||world.activeWork||herbWorkReceipt)return;
 if(type==='journal-detail'&&!(world.journalKnown||[]).includes(data.id))return;
 if(type==='travel'&&(!unlocked()||inMatchView||world.place!=='village'||world.journey||world.encounter))return;
 if(state.phase==='prize'&&type!=='prize')return;if(!modalType)modalReturnFocus=document.activeElement;$('matchDetails').open=false;modalType=type;$('modalOverlay').hidden=false;$('closeModal').hidden=type==='prize';let body=$('modalBody');body.replaceChildren();
 $('modalOverlay').setAttribute('data-modal',type);$('app').inert=true;syncNav();
 if(type==='collection'){
  modalHeader('가방','');if(!unlocked())body.append(div('item-detail','대결 중에는 편성을 바꿀 수 없다.'));
  if(collectionCategory==='dice'){let deck=div('deck-summary');for(let [t,count] of Object.entries(equipCounts())){let s=document.createElement('span');s.textContent=TYPES[t].name+' × '+count;deck.append(s)}body.append(deck);}
  const tabs=div('collection-tabs');
  for(const [category,label] of [['dice','주사위'],['badge','징표'],['drinks','주류·음료']]){
   const tab=button(label,()=>{collectionCategory=category;openModal('collection')},false,'page-button');
   tab.setAttribute('aria-pressed',String(collectionCategory===category));tabs.append(tab);
  }
  body.append(tabs);

  const items=div('inventory-grid');
  if(collectionCategory==='dice'){
   for(let t of Object.keys(TYPES).filter(t=>profile.owned[t])){
    items.append(itemCard(t,false));
   }
  }
  else if(collectionCategory==='badge'){
   for(let id of new Set(profile.tokens)){
    items.append(tokenCard(id,false));
   }
   if(!profile.tokens.length){
    items.append(div('item-detail','보유한 징표 없음'));
   }
  }
  else{
   for(const [id,d] of Object.entries(World.DRINKS)){
    const count=World.drinkCount(profile,id);
    if(!count)continue;

    const c=div('item-card drink-bag-card');

    const art=document.createElement('img');
    art.className='drink-bag-art';
    art.src='assets/drinks/'+id+'.webp';
    art.alt=d.name;
    art.draggable=false;
    art.onerror=()=>{art.hidden=true;};

    c.append(
     art,
     div('item-name',d.name),
     div('item-detail',count+'잔')
    );

    if(d.description){
     c.append(div('drink-bag-description',d.description));
    }

    items.append(c);
   }
   if(!items.children.length){
    items.append(div('item-detail','준비한 음료가 없다.'));
   }
  }
  body.append(items);paginateGrid(items,'collection-'+collectionCategory);
 }else if(type==='map'){renderMap(body);
 }else if(type==='journal'){renderJournal(body);
 }else if(type==='journal-detail'){renderJournalDetail(body,data.id);
 }else if(type==='badges'){renderBadgeAlbum(body);
 }else if(type==='travel'){renderTravel(body);
 }else if(type==='shop'){closeModal();goWorld('shop');return;
 }else if(type==='rules'){
  modalHeader('규칙서','');body.innerHTML='<p>주사위 6개로 시작합니다. 풍요의 인장 사용 시 한 번만 7개를 던집니다. 점수가 되는 눈을 하나 이상 골라 보관하고, 남은 주사위를 다시 던지거나 현재 차례의 점수를 확정할 수 있습니다.</p><p><strong>파클:</strong> 새로 던진 주사위에서 점수가 되는 눈이 하나도 없으면 이번 차례의 모든 점수를 잃고 차례가 넘어갑니다. 이미 확정한 점수는 잃지 않습니다. 장인의 인장은 파클 직후에도 주사위 하나를 다시 굴릴 수 있습니다.</p><p><strong>뜨거운 주사위:</strong> 6개를 모두 점수 조합에 사용하면 6개를 다시 굴릴 수 있습니다. 점수 확정을 선택하는 것도 가능합니다.</p><p><strong>승리:</strong> 목표 점수는 내기 조건에 따라 달라집니다. 양측이 같은 횟수의 차례를 마쳤을 때만 판정하며, 목표 점수에 도달한 라운드 종료 시 더 높은 점수가 승리합니다. 동점이면 연장전을 반복합니다.</p><p><strong>내기:</strong> 크렌 내기는 판돈을, 특수 주사위 내기는 패자의 장착 특수 주사위 중 1개를, 징표 내기는 패자가 장착한 일반 징표를 승자가 획득합니다. 연습 승리 시 5크렌을 받습니다. 특수 징표 내기는 10,000점 승부로, 해당 지역의 최대 판돈을 걸어 승리 시 상대의 특수 징표를 획득하고 패배 시 크렌을 잃습니다.</p><h3>점수 조합</h3><div class="rule-list"><div><span>1 하나</span><strong>100점</strong></div><div><span>5 하나</span><strong>50점</strong></div><div><span>1 세 개</span><strong>1,000점</strong></div><div><span>같은 눈 세 개</span><strong>눈 × 100점</strong></div><div><span>같은 눈 4개</span><strong>트리플 × 2</strong></div><div><span>같은 눈 5개</span><strong>트리플 × 4</strong></div><div><span>같은 눈 6개</span><strong>트리플 × 8</strong></div><div><span>1–6 스트레이트</span><strong>1,500점</strong></div><div><span>세 쌍 (서로 다른 눈)</span><strong>1,500점</strong></div><div><span>트리플 2개</span><strong>2,500점</strong></div></div><p>선택한 주사위는 모두 조합을 구성해야 합니다. 예를 들어 1, 5, 2를 한꺼번에 선택할 수 없지만 1과 5만 선택하면 150점입니다. 특수 주사위의 확률은 가방에서 확인할 수 있고, 일반적으로 징표는 한 판에 한 번 쓸 수 있습니다. 패시브 징표는 장착 중 상시 적용됩니다.</p><h3>마을 생활</h3><p>마을이나 도심에서 지역 이동을 선택할 수 있습니다. 여객비와 이동일수는 경로마다 다르며 긴 여정에서는 야영지와 여관을 경유합니다. 왕국의 공용 화폐는 크렌입니다.</p><p>하루에는 시간 칸이 5개 있습니다. 선술집에서 손님을 기다리거나 마을 일을 도우면 1칸을 씁니다. 마을 일의 보수는 지역마다 다르며 하루 두 번까지 일할 수 있습니다. 한 번 만나거나 거절한 손님은 그날 다시 나오지 않습니다. 마지막 만남은 저녁 장면에서 진행되며, 선술집에서 하룻밤 묵으면 다음 날이 됩니다. 같은 지역의 모든 장소는 하루 시간을 공유하며 장소 이동에는 시간이 들지 않습니다. 상인은 낮에 잡화점에 있고 저녁에는 가끔 선술집에 들릅니다. 상점에서 구경하거나 구매하는 데는 시간이 들지 않지만 내기를 제안하면 시간 1칸을 쓰고 그날의 만남으로 기록됩니다.</p><h3>단축키</h3><div class="rule-list"><div><span>왼쪽부터 주사위 선택</span><strong>1–6</strong></div><div><span>던지기 / 보관 후 다시 던지기</span><strong>Space</strong></div><div><span>점수 / 파클 확정</span><strong>Enter</strong></div><div><span>자동 선택 / 모두 해제</span><strong>A</strong></div><div><span>징표 사용</span><strong>Q</strong></div></div>';
  paginateRules(body);
 }else if(type==='settings'){
  modalHeader('설정','');
  body.append(div('settings-row','저장 데이터'),button('게임 초기화',()=>openModal('reset'),!unlocked(),'settings-danger'));
  if(!unlocked())body.append(div('item-detail','대결이 끝난 뒤 초기화할 수 있다.'));
  body.append(div('item-detail','v0.14.1'));
 }else if(type==='reset'){
  modalHeader('처음부터 시작할까요?','');
  body.append(div('reset-warning','크렌, 주사위, 징표, NPC의 기억을 포함한 모든 진행 상황이 삭제됩니다.'));
  const actions=div('settings-actions');
  actions.append(button('취소',()=>openModal('settings'),false,'secondary'),button('초기화',resetGame,!unlocked(),'settings-danger'));
  body.append(actions);
 }else if(type==='prize'){
  modalHeader('승리 · 주사위 선택','PRIZE');body.append(div('prize-line','“'+(state.reaction?.line||REACTIONS[npcId()]?.playerWin||npc().lose||'좋은 승부였군요.')+'”'),div('item-detail','가져갈 주사위 하나를 고르자.'));
  const grid=div('inventory-grid');
  for(const id of Core.prizeOptions(state.terms,'player')){
   const card=div('item-card'),top=div('item-top');top.append(cubeNode(id,id==='jade'?5:1),div('item-name',TYPES[id].name));card.append(top,div('item-detail',TYPES[id].desc),button('이 주사위 획득',()=>{if(state.phase==='prize')finishSettlement('player',id)},false,'control'));grid.append(card);
  }body.append(grid);paginateGrid(grid,'prize');

 }
 if(type==='prize')body.querySelector?.('button:not([disabled])')?.focus();else $('closeModal').focus();
}
function resetGame(){
 if(modalType!=='reset'||!unlocked())return;
 try{
  // Remove legacy keys first so the migration path cannot resurrect a save.
  for(const key of ['ember-farkle-v1','ember-farkle-v2',STORAGE])localStorage.removeItem(key);
  window.location.reload();
 }catch(e){$('modalBody').append(div('error-text','저장 데이터를 초기화하지 못했습니다. 다시 시도해 주세요.'));}
}
function closeModal(){
 if(state.phase==='prize')return;
 $('modalOverlay').hidden=true;modalType=null;$('app').inert=false;syncNav();
 const focus=modalReturnFocus;modalReturnFocus=null;if(focus&&!focus.disabled)focus.focus({preventScroll:true});
 if(World.stopDue(world)&&state.phase==='done')resumeJourney();
}
function syncNav(){
 for(const id of Object.values(NAV_MODAL)){
  const el=$(id),active=NAV_MODAL[modalType]===id;
  el.classList.toggle('active',active);el.setAttribute('aria-pressed',String(active));
  el.disabled=!!world.activeWork||!!herbWorkReceipt||state.phase==='prize';
 }
 $('settingsBtn').disabled=!!world.activeWork||!!herbWorkReceipt||state.phase==='prize';
}
function worldMessage(text,kind=''){$('worldMessage').textContent=text;$('worldMessage').hidden=!text;$('worldMessage').className='world-message '+kind;}
function selectEncounterOffer(mode,stake){
 const e=world.encounter;
 if(!e||e.started||inMatchView||tradeBrowsing||world.place!==World.encounterPlace(e)||!validOffer(e.npcId,{mode,stake}))return false;
 e.offer={mode,stake};worldMessage('');renderWorld();return true;
}
function clearEncounterOffer(){
 if(!world.encounter||world.encounter.started||inMatchView)return;
 world.encounter.offer=null;tradeBrowsing=false;renderWorld();
}
function renderEncounter(e){
 const n=World.ALL_NPCS[e.npcId],account=world.accounts[e.npcId],choices=availableOffers(e.npcId);
 if(!validOffer(e.npcId,e.offer))e.offer=null;
 const selected=e.offer,trader=World.traderCatalog(world,e.npcId);if(!trader)tradeBrowsing=false;
 setPortrait($('worldPortrait'),e.npcId);$('encounterName').textContent=n.name;$('encounterRole').textContent=n.role;
 const mainLine=(tradeBrowsing?(tradeReply||Dialogue.traderShop(world,e.npcId).greeting):selected?Dialogue.wagerReply(world,e.npcId,profile,selected,choices):Dialogue.greeting(world,e.npcId,profile,choices));$('encounterLine').textContent='“'+mainLine+'”';companion(e.npcId,mainLine,e.day+'|'+e.slot+'|'+(selected?.mode||'greeting'),'encounterParrot');
 const gear=[];
 const specials=Core.special(account.deck).map(t=>TYPES[t].name);
 if(specials.length)gear.push('특수 주사위: '+specials.join(' · '));
 if(account.token&&TOKENS[account.token])gear.push('징표: '+TOKENS[account.token].name);
 $('encounterEquipment').textContent=gear.join(' / ');
 $('encounterEquipment').hidden=!gear.length;
 const list=$('encounterOffers');list.replaceChildren();list.hidden=!!selected||tradeBrowsing;
 if(!selected&&!tradeBrowsing){
  const suggestion=Dialogue.suggestedOffer(world,e.npcId,profile,choices)?.offer;
  const ordered=suggestion?[suggestion,...choices.filter(o=>o!==suggestion)]:choices;
  for(const offer of ordered){
   const b=document.createElement('button');b.type='button';b.className='dialogue-choice';
   b.append(div('dialogue-line',Dialogue.offerLine(world,e.npcId,profile,offer,choices)||offerLine(offer)),div('dialogue-meta',Core.targetFor(offer.mode,offer.stake).toLocaleString('ko-KR')+'점'));
   b.addEventListener('click',()=>selectEncounterOffer(offer.mode,offer.stake));list.append(b);
  }
  if(!choices.length)list.append(div('world-description','지금은 걸 만한 것이 없다.'));
 }
 const fixedChoices=Array.isArray(n.stakes);
 list.classList.toggle('fixed-choices',fixedChoices);

 paginateGrid(
  list,
  'offers-'+e.npcId,
  fixedChoices?'fixed-choices':'choices'
 );
 $('tradeBrowseBtn').hidden=!trader||!!selected||tradeBrowsing;
 $('tradeCatalog').hidden=!trader||!tradeBrowsing;$('tradeItems').replaceChildren();
 if(trader&&tradeBrowsing){
  for(const [item,data] of Object.entries(trader))$('tradeItems').append(data.badge?tokenCard(item,true,e.npcId):itemCard(item,true,e.npcId));
  if(!Object.keys(trader).length)$('tradeItems').append(div('item-detail','팔 만한 물건이 없다.'));
 }
 paginateGrid($('tradeItems'),'trade-'+e.npcId);
 $('offerReview').hidden=!selected||tradeBrowsing;
 $('challengeBtn').disabled=!selected||e.started;
 if(selected){
  $('offerTitle').textContent=offerTitle(selected);
  $('offerTarget').textContent=Core.targetFor(selected.mode,selected.stake).toLocaleString('ko-KR')+'점';
  $('offerAssets').textContent=offerAssets(e.npcId,selected);
 }
}
const TAVERN_ATMOSPHERE=[
 '오스윈이 장작불을 피워 두었다.',
 '문틈으로 아침 공기가 스며든다.',
 '선술집에 잔 부딪히는 소리가 울린다.',
 '테이블에 빈자리가 보인다.',
 '창밖으로 저녁 햇살이 기울었다.',
 '모두가 집으로 돌아간 것 같다.'
];
const VILLAGE_ATMOSPHERE=[
 '밀밭 너머로 아침 해가 떠오른다.',
 '마을이 조금씩 분주해진다.',
 '햇살이 지붕 위로 쏟아진다.',
 '밀밭에 늦은 빛이 내려앉는다.',
 '저녁을 알리는 종소리가 들린다.',
 '마을의 창에 하나둘 불이 꺼진다.'
];
let shopBrowsing=false,shopReply='',tradeBrowsing=false,tradeReply='',tavernMenu=null;
function canTavernAction(){
 return !worldTransitionActive&&unlocked()&&!modalType&&world.place==='tavern'&&World.canSpend(world);
}

function drinkChoice(id,meta,action,disabled=false,selected=false){
 const drink=World.DRINKS[id],el=button('',action,disabled,'tavern-action drink-choice');
 el.setAttribute('data-drink',id);
 el.setAttribute('data-action',tavernMenu==='order'?'buy':'prepare');
 el.setAttribute('aria-label',drink.name+(tavernMenu==='order'?' 구매 · ':' 올려두기 · ')+meta);
 if(tavernMenu==='table')el.setAttribute('aria-pressed',String(selected));

 const art=document.createElement('img');
 art.className='drink-art';
 art.alt='';
 art.src='assets/drinks/'+id+'.webp';
 art.draggable=false;
 art.onerror=()=>{art.hidden=true;};

 const info=div('drink-info','');
 const name=div('drink-name',drink.name);
 const detail=div('drink-meta',meta);

 info.append(name,detail);
 el.append(art,info);
 return el;
}

function renderTavernDrinks(show){
 if(!show)tavernMenu=null;
 const order=$('drinkMenuBtn'),table=$('tableDrinkBtn'),selected=world.tableDrink;
 order.hidden=!show||World.stopKind(world)==='camp';table.hidden=!show;order.disabled=order.hidden;table.disabled=!show;

 order.textContent='술을 주문한다.';
 table.textContent='술을 올려둔다.';

 if(selected&&World.DRINKS[selected]){
  const name=World.DRINKS[selected].name;
  const last=name.charCodeAt(name.length-1);
  const particle=(last-0xAC00)%28===0?'가':'이';

  table.append(
   div('prepared-drink-text',
    '('+name+particle+' 올려져 있다.)')
  );
 }

 table.setAttribute('data-prepared',selected||'');
 order.setAttribute('aria-expanded',String(show&&tavernMenu==='order'));
 table.setAttribute('aria-expanded',String(show&&tavernMenu==='table'));
 const shop=$('drinkMenu'),bag=$('tableDrinkMenu'),shopRows=$('drinkItems'),bagRows=$('tableDrinkItems');
 shop.hidden=order.hidden||tavernMenu!=='order';bag.hidden=!show||tavernMenu!=='table';
 shopRows.replaceChildren();bagRows.replaceChildren();
 $('clearTableDrinkBtn').hidden=bag.hidden||!selected;
 if(!shop.hidden){
  for(const [id,drink] of Object.entries(World.drinkCatalog(world))){
   const el=drinkChoice(id,drink.price+'크렌',()=>purchaseDrink(id),!World.canBuyDrink(world,profile,id));
   shopRows.append(el);
  }
 }
 if(!bag.hidden){
  for(const [id,drink] of Object.entries(World.DRINKS)){
   const count=World.drinkCount(profile,id);if(!count)continue;
   const meta=(id===selected?'올려둠 · ':'')+count+'잔';
   const el=drinkChoice(id,meta,()=>placeTableDrink(id),false,id===selected);
   bagRows.append(el);
  }
  if(!Object.keys(World.DRINKS).some(id=>World.drinkCount(profile,id)))bagRows.append(div('world-description','준비한 술이 없다.'));
 }
 paginateGrid(shopRows,'drink-order','drinks');paginateGrid(bagRows,'drink-inventory','drinks');
}
function purchaseDrink(id){
 if(!canTavernAction())return false;
 try{
  World.buyDrink(world,profile,id);tavernMenu='order';
  worldMessage(World.DRINKS[id].name+' 한 잔을 준비했다.','good');renderWorld();return true;
 }catch(e){worldMessage(e.message,'bad');return false;}
}
function placeTableDrink(id){
 if(!canTavernAction())return false;
 try{
  World.prepareDrink(world,profile,id);tavernMenu=null;
  worldMessage('');renderWorld();return true;
 }catch(e){worldMessage(e.message,'bad');return false;}
}
function canChallengeMerchant(){
 return world.place==='shop'&&World.shopOpen(world)&&World.canSpend(world)&&!World.ALL_NPCS[World.merchantId(world)].drinkOnly&&!world.met?.[World.merchantId(world)]&&availableOffers(World.merchantId(world)).length>0;
}

function shopDrinkCard(id){
  const drink=World.DRINKS[id];
  const item=World.shopCatalog(world)[id];
  const count=World.currentStock(world)[id]||0;

  const c=div('item-card');
  const top=div('item-top');

  const art=document.createElement('img');
  art.className='die-catalog-art';
  art.alt=drink.name;
  art.style.objectFit='contain';
  art.onerror=()=>{art.hidden=true;};
  art.src='assets/drinks/'+id+'.webp';

  const info=div('');
  info.style.minWidth='0';

  info.append(
    div('item-name',drink.name),
    div('item-detail','음료')
  );

  top.append(art,info);

  c.append(
    top,
    div('item-detail',drink.description),
    div(
      'item-detail',
      '재고 '+count+'잔 · 보유 '
      +World.drinkCount(profile,id)+'잔'
    )
  );

  const actions=div('item-actions');

  actions.append(
    button(
      count?item.price+' 크렌 · 구매':'품절',
      ()=>purchase(id),
      !unlocked()
        ||!count
        ||profile.coins<item.price
        ||World.drinkCount(profile,id)>=Number.MAX_SAFE_INTEGER,
      'buy'
    )
  );

  c.append(actions);

  return c;
}

function renderShop(show,open){
 $('shopPanel').hidden=!show;
 $('shopMerchant').hidden=!show||!open;
 $('shopClosed').hidden=!show||open;
 $('shopItems').replaceChildren();
 if(!show||!open){$('shopCatalog').hidden=true;$('shopChoices').hidden=false;}
 if(!show)return;
 if(!open){
  shopBrowsing=false;shopReply='';
  $('shopClosedLine').textContent=World.merchantLocation(world)==='tavern'?World.ALL_NPCS[World.merchantId(world)].name+'는 선술집에 간 모양이다.':'가게 문이 닫혀 있다.';
  return;
 }
 const merchant=World.ALL_NPCS[World.merchantId(world)];$('shopMerchantName').textContent=merchant.name;$('shopMerchantRole').textContent=merchant.role;
  const greeting=world.region==='monastery'
  ?(Dialogue.shopLine(world,Object.values(World.currentStock(world)||{}).some(n=>n>0)?'greeting':'soldOut')||'필요한 물건을 살펴보세요.')
  :Dialogue.shopGreeting(world,profile);
 $('shopLine').textContent='“'+(shopReply||(shopBrowsing?(Dialogue.shopLine(world,'browse')||'마음에 드는 물건이 있으면 말씀하세요.'):greeting))+'”';
 $('shopChoices').hidden=shopBrowsing;
 $('shopCatalog').hidden=!shopBrowsing;
 $('shopChallengeBtn').hidden=!canChallengeMerchant();
 if(shopBrowsing){
  for(const [id,item] of Object.entries(World.shopCatalog(world))){
    const card=item.drink
      ?shopDrinkCard(id)
      :item.badge
        ?tokenCard(id,true)
        :itemCard(id,true);

    if(world.region==='outlawden'){
      const kind={
        goblin:'goblin',
        fraud:'fraud',
        'krendel-brandy':'brandyTalk'
      }[id];

    if(kind){
      card.onclick=e=>{
       if(e.target.closest('button'))return;
       shopReply=Dialogue.shopLine(world,kind);
       $('shopLine').textContent='“'+shopReply+'”';
      };
     }
    }

     $('shopItems').append(card);
  }
 }
 paginateGrid($('shopItems'),'shop-'+world.region+'-'+(World.venueId(world,'shop')||''));
}
const VALCARON_VILLAGE_ATMOSPHERE=[
 '성벽 너머로 아침이 밝아온다.',
 '장인들이 작업장의 문을 연다.',
 '골목에 갓 구운 빵 냄새가 퍼진다.',
 '석벽에 따뜻한 햇살이 비친다.',
 '화가들이 그림을 거두어들인다.',
 '성벽 아래로 고요한 밤이 찾아왔다.'
];

const VALCARON_TAVERN_ATMOSPHERE=[
 '마르셀이 탁자를 닦고 있다.',
 '벽에 걸린 그림들이 햇빛을 받는다.',
 '어디선가 그림에 관한 논쟁이 들려온다.',
 '장인들이 하나둘 자리를 잡는다.',
 '포도주와 이야기가 오간다.',
 '빈 액자 아래로 촛불이 흔들린다.'
];

const AURELIUSKLOSTER_VILLAGE_ATMOSPHERE=[
 '포도잎에 이슬이 맺혀 있다.',
 '농부들이 포도밭을 돌보고 있다.',
 '포도밭 위로 햇살이 내리쬔다.',
 '포도를 담은 바구니가 쌓여 있다.',
 '농부들이 하나둘 일손을 놓는다.',
 '포도밭 위로 별이 떠오른다.'
];

const AURELIUSKLOSTER_TAVERN_ATMOSPHERE=[
 '오토가 등불을 밝힌다.',
 '포도주 향이 은은하게 감돈다.',
 '서늘한 공기가 기분 좋다.',
 '나무 술통 사이로 웃음소리가 들린다.',
 '하루 일을 마친 사람들이 모여든다.',
 '저장고의 등불이 꺼졌다.'
];

function renderWorld(animateArrival=false){
 const place=world.place,encounter=world.encounter,slot=World.sceneSlot(world),region=World.regionInfo(world),salt=world.region==='saltvik',haar=world.region==='haarsternort',stop=World.stopKind(world),limit=World.slotsFor(world);
 $('worldView').setAttribute('data-place',place);$('worldView').setAttribute('data-region',world.region);$('worldView').setAttribute('data-stop',stop||'');
 const scene=paintScene($('worldIllustration'),place,slot,true);
 $('dayLabel').textContent=world.day+'일차';$('dayTime').textContent=scene.time;
 $('remainingSlots').textContent=(limit-world.slot)+' / '+limit;
 $('hourSlots').replaceChildren();
 $('hourSlots').style.gridTemplateColumns='repeat('+limit+',1fr)';
 for(let i=0;i<limit;i++){const cell=div('hour-dot'+(i<world.slot?' spent':''));cell.title=World.TIMES[i];$('hourSlots').append(cell)}
 $('worldTitle').textContent=place==='tavern'?region.tavern:place==='shop'?region.shopName:region.name;
 $('worldArt').setAttribute('aria-label',region.name+' 지역 일러스트');
 $('visitTavernName').textContent=haar?'비린내':region.tavern;$('visitShopName').textContent=haar?'부두의 교역소':region.shopName;$('workName').textContent=region.workName;
 $('visitShop').hidden=!World.merchantId(world);
 const extras=$('additionalTaverns');extras.replaceChildren();
 for(const t of region.additionalTaverns||[]){
  const entry=button('',()=>{if(World.selectVenue(world,'tavern',t.id))goWorld('tavern');},!t.available,'place-button');entry.setAttribute('data-tavern',t.id);
  const name=document.createElement('strong');name.textContent=t.name;entry.append(name);extras.append(entry);
 }
 extras.hidden=!extras.children.length;
 const extraShops=$('additionalShops');extraShops.replaceChildren();
 for(const s of region.additionalShops||[]){const entry=button('',()=>{if(World.selectVenue(world,'shop',s.id))goWorld('shop');},false,'place-button');entry.setAttribute('data-shop',s.id);const name=document.createElement('strong');name.textContent=s.name;entry.append(name);extraShops.append(entry);}
 extraShops.hidden=!extraShops.children.length;
 $('travelBtn').disabled=!unlocked()||!!stop||!!world.encounter||!World.travelRoutes(world).length;
 $('worldSub').hidden=place!=='village';
 $('worldSub').textContent=place==='village'?(haar?['항구에 아침이 밝아온다.','부두가 분주하다.','화물이 쌓여 있다.','바다 위로 빛이 기운다.','도시의 등불이 켜진다.','항구에도 밤이 찾아왔다.']:world.region==='aureliuskloster'?AURELIUSKLOSTER_VILLAGE_ATMOSPHERE:world.region==='valcaron'?VALCARON_VILLAGE_ATMOSPHERE:salt?Dialogue.saltvik.atmosphere.village:VILLAGE_ATMOSPHERE)[scene.slot]:'';
 if(world.region==='monastery'&&place==='village')$('worldSub').textContent='';
 const meeting=!!encounter&&place===World.encounterPlace(encounter);
 const shopOpen=place==='shop'&&World.shopOpen(world),merchant=shopOpen&&!meeting;
 $('worldPortrait').hidden=$('worldForeground').hidden=!(meeting||merchant);
 $('villageActions').hidden=place!=='village';$('tavernActions').hidden=place!=='tavern'||meeting;
 const night=!encounter&&world.slot>=limit;
 $('workBtn').disabled=!World.canWork(world);$('workBtn').hidden=night;
 $('workStatus').textContent=
  world.region==='monastery'&&!world.journey
  ?'+'+region.workPay+'~'+(region.workPay+10)+'크렌'
  :world.region==='aureliuskloster'&&!world.journey
  ?'+'+region.workPay+'~'+(region.workPay+8)+'크렌'
  :'+'+region.workPay+'크렌';
 $('workBtn').title=World.workCount(world)>=World.WORK_LIMIT?'오늘의 일거리는 모두 끝났다.':'';
 const waiting=World.tavernWaitCandidates(world,profile).length>0||!!stop&&!world.tableDrink;
 $('meetBtn').textContent='시간을 보낸다.';$('meetBtn').disabled=!World.canSpend(world)||!waiting;$('meetBtn').hidden=meeting||night;
 renderTavernDrinks(place==='tavern'&&!meeting&&!night&&World.canSpend(world));
 $('tavernIntro').textContent=stop?(night?'여정을 이어갈 시간이다.':stop==='camp'?'모닥불 곁에 빈자리가 있다.':'여행자들의 이야기가 들려온다.'):!night&&!waiting&&!encounter?(world.tableDrink?'이 잔을 반길 손님이 보이지 않는다.':'새로운 손님은 보이지 않는다.'):(!night&&scene.slot===0&&world.region==='bramfield'&&!World.isPresent(world,'felix')&&World.memoryFor(world,'felix').meetings)?'펠릭스의 자리가 비어 있다.':(haar?(World.venueId(world,'tavern')==='big-tooth'?['창가로 아침 햇살이 들어온다.','상인들이 이야기를 나눈다.','벽에 걸린 거대한 이빨이 눈에 띈다.','등불이 하나둘 켜진다.','카타리나가 손님들을 맞는다.','모두가 자리를 떠난 모양이다.']:['하겐이 잔을 닦고 있다.','젖은 나무 냄새가 밴다.','부두에서 소란스러운 소리가 들린다.','노동자들이 하나둘 모여든다.','술잔이 부딪히는 소리가 들린다.','모두가 자리를 떠난 모양이다.']):world.region==='aureliuskloster'?AURELIUSKLOSTER_TAVERN_ATMOSPHERE:world.region==='valcaron'?VALCARON_TAVERN_ATMOSPHERE:salt?Dialogue.saltvik.atmosphere.tavern:TAVERN_ATMOSPHERE)[scene.slot];
 if(world.region==='monastery'&&!stop&&!night&&!meeting&&waiting){
  $('tavernIntro').textContent=region.tavernDescription;
 }
 $('tavernIntro').hidden=meeting;
 $('encounterCard').hidden=$('declineBtn').hidden=!meeting;
 $('returnHubBtn').hidden=place==='village'||!!stop||meeting;
 const hub=World.hubName(world);
 const returnText=hub+(['도심','포도밭','중앙 화원'].includes(hub)?'으로':'로')+' 돌아간다.';

 $('returnHubBtn').textContent=returnText;
 $('shopReturnBtn').textContent=returnText;
 $('shopLeaveBtn').textContent=returnText;
 // The shop already has a return choice; keep the persistent return when browsing.
 if(place==='shop'&&(!shopBrowsing||!shopOpen)&&!meeting)$('returnHubBtn').hidden=true;
 $('restBtn').hidden=place!=='tavern';$('restBtn').disabled=!unlocked()||(!stop&&!World.canRest(world));
 $('restBtn').textContent=stop?'여정을 이어간다':'하룻밤 묵는다.';$('restBtn').setAttribute('aria-label',$('restBtn').textContent);
 if(place==='tavern'&&night)worldMessage('');

 if(meeting){renderEncounter(encounter);if(animateArrival)revealArrival();}
 else{companion(null,null,'','encounterParrot');clearArrival();if(merchant)setPortrait($('worldPortrait'),World.merchantId(world));}
 renderShop(place==='shop'&&!meeting,shopOpen);
 $('wallet').textContent=profile.coins.toLocaleString('ko-KR');
 syncNav();save();
}
// The simulation is committed immediately underneath the overlay. Its timer is
// presentation-only, so a refresh during a journey never repeats or loses it.
const TRANSITIONS={work:{duration:720,sigil:'✦'},rest:{duration:1150,sigil:'☾'},travel:{duration:1550,sigil:'➶'}};
let worldTransitionActive=false,worldTransitionTicket=0,worldTransitionTimer=null,transitionFocus=null;
function finishWorldTransition(ticket=worldTransitionTicket){
 if(!worldTransitionActive||ticket!==worldTransitionTicket)return;
 if(worldTransitionTimer!==null){clearTimeout(worldTransitionTimer);worldTransitionTimer=null;}
 worldTransitionActive=false;
 $('worldTransition').hidden=true;
 $('app').inert=false;$('app').setAttribute('aria-busy','false');
 const previous=transitionFocus;transitionFocus=null;
 if(world.activeWork){sound('clack',world.activeWork.dice.length);renderWork(world.activeWork.dice.map((_,i)=>i));}
 const focus=world.activeWork?$('workTitle'):previous&&previous.isConnected&&!previous.disabled&&previous.offsetParent!==null?previous:$('worldTitle');
 focus?.focus({preventScroll:true});
}
function runWorldTransition(kind,action,destination=null){
 if(worldTransitionActive||!unlocked()||modalType||!TRANSITIONS[kind])return false;
 const cfg=TRANSITIONS[kind],overlay=$('worldTransition'),ticket=++worldTransitionTicket;
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const duration=reduced?180:cfg.duration;
 const line=kind==='work'?(world.region==='haarsternort'?'부두에 일손을 보탠다.':world.region==='saltvik'?'포구에 일손을 보탠다.':'마을에 일손을 보탠다.'):kind==='rest'?'밤이 깊어간다.':World.REGIONS[world.journey?.to||destination||World.travelDestination(world)].name+'로 향하는 길.';
 transitionFocus=document.activeElement;overlay.setAttribute('data-kind',kind);
 $('transitionSigil').textContent=cfg.sigil;$('transitionLine').textContent=line;
 overlay.style.setProperty('--transition-duration',duration+'ms');
 worldTransitionActive=true;overlay.hidden=false;$('app').inert=true;$('app').setAttribute('aria-busy','true');
 overlay.focus({preventScroll:true});
 try{action();}catch(e){finishWorldTransition(ticket);worldMessage(e.message,'bad');return false;}
 worldTransitionTimer=setTimeout(()=>finishWorldTransition(ticket),duration);
 return true;
}
function goWorld(place,duringTransition=false){
 if(!unlocked()||modalType||(worldTransitionActive&&!duringTransition))return;
 if(World.stopDue(world)&&!duringTransition)return resumeJourney();
 if(World.stopKind(world))place='tavern';
 if(world.encounter&&place!==World.encounterPlace(world.encounter))return;
 if(place==='shop'&&!World.merchantId(world))return;
 companion(null,null,'','encounterParrot');resetReactionSpeech();
 inMatchView=false;$('matchDetails').open=false;if(place!=='tavern')world.tableDrink=null;world.place=place;shopBrowsing=false;shopReply='';tradeBrowsing=false;tradeReply='';tavernMenu=null;
 window.scrollTo?.(0,0);
 state=newState(state.match);
 $('workView').hidden=true;$('matchView').hidden=true;$('worldView').hidden=false;
 worldMessage('');renderWorld();
}
function resumeJourney(){
 if(!World.stopKind(world)||worldTransitionActive||!unlocked()||world.encounter?.started)return false;
 return runWorldTransition('travel',()=>{if(world.encounter)World.decline(world);World.advanceJourney(world,profile);goWorld(world.place,true);});
}
function openEncounter(){return startMatch();}
function spendTime(rng=Math.random){
 if(!canTavernAction())return false;
 try{const guest=World.waitInTavern(world,profile,rng);tavernMenu=null;tradeBrowsing=false;tradeReply='';worldMessage(guest?'':'조용히 시간이 흘렀다.');if(World.stopDue(world))return resumeJourney();renderWorld(!!guest);return true;}catch(e){worldMessage(e.message,'bad');return false;}
}
function purchase(id,source=null){
 if(worldTransitionActive||!unlocked()||(!source&&(world.place!=='shop'||!World.shopOpen(world))))return;
 try{
  const price=World.buy(world,profile,id,source);
  if(source){tradeBrowsing=true;tradeReply=Dialogue.traderShop(world,source).purchase;}
else{
 shopBrowsing=true;
 const kind=world.region==='outlawden'
  ?id==='krendel-brandy'?'brandy':
   price>=150?'expensive':'purchase'
  :world.region==='monastery'&&price>=150
   ?'high':'purchase';

 shopReply=Dialogue.shopLine(world,kind)
  ||'좋은 거래였어요. 또 필요한 게 있으세요?';
}
  worldMessage(
  (TYPES[id]||TOKENS[id]||World.DRINKS[id]).name
    +' · −'+price+'크렌',
  'good'
);

renderWorld();
renderLoadout();
 }catch(e){
  if(!source&&['monastery','outlawden'].includes(world.region)){
   const kind=e.message==='소지금이 부족합니다.'?'poor':e.message==='판매 재고가 없습니다.'?'soldOut':null;
   if(kind){shopReply=Dialogue.shopLine(world,kind);renderWorld();}
  }
  worldMessage(e.message,'bad');
 }

}
for(const [type,id] of Object.entries(NAV_MODAL))$(id).onclick=()=>openModal(type);$('deckBtn').onclick=()=>openModal('collection');$('rulesBtn').onclick=()=>openModal('rules');$('settingsBtn').onclick=()=>openModal('settings');$('closeModal').onclick=closeModal;$('modalOverlay').onclick=e=>{if(e.target===$('modalOverlay'))closeModal()};document.addEventListener('keydown',e=>{if(worldTransitionActive){if(!e.ctrlKey&&!e.metaKey&&!e.altKey)e.preventDefault();return;}if(e.key==='Escape'&&modalType){e.preventDefault();closeModal();return}if(e.key==='Escape'&&$('matchDetails').open){e.preventDefault();$('matchDetails').open=false;return}if(herbWorkReceipt){if(!e.defaultPrevented&&!e.isComposing&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&e.key==='Enter'){e.preventDefault();finishLabor();}return;}if(world.activeWork){handleWorkKey(e);return;}handleMatchKey(e)
});
function depart(dest=World.travelDestination(world)){if(!World.canTravel(world,profile,dest)||worldTransitionActive||!unlocked()||inMatchView||modalType!=='travel')return false;closeModal();return runWorldTransition('travel',()=>{World.travel(world,profile,Math.random,null,dest);goWorld(world.place,true);worldMessage(World.regionInfo(world).name+'에 도착했다.','good');},dest);}
 $('travelBtn').onclick=()=>openModal('travel');
 $('returnHubBtn').onclick=()=>{
  if(['monastery','outlawden'].includes(world.region)&&world.place==='shop')return leaveMonasteryShop();
  goWorld('village');
 };
 $('tradeBrowseBtn').onclick=()=>{if(!world.encounter||world.encounter.started||!World.traderCatalog(world,world.encounter.npcId))return;tradeBrowsing=true;tradeReply='';renderWorld();};
 $('tradeBackBtn').onclick=()=>{tradeBrowsing=false;tradeReply='';renderWorld();};
 $('visitTavern').onclick=()=>{if(world.place==='village'){if(world.region==='haarsternort')World.selectVenue(world,'tavern','fish-smell');goWorld('tavern');}};$('visitShop').onclick=()=>{if(world.place==='village'){if(world.region==='haarsternort')World.selectVenue(world,'shop','dock-shop');goWorld('shop');}};
$('shopBrowseBtn').onclick=()=>{if(world.place!=='shop'||!World.shopOpen(world)||world.encounter?.npcId===World.merchantId(world))return;shopBrowsing=true;shopReply='';worldMessage('');renderWorld();};
$('shopBackBtn').onclick=()=>{shopBrowsing=false;shopReply='';worldMessage('');renderWorld();};
function leaveMonasteryShop(){
 const line=['monastery','outlawden'].includes(world.region)&&world.place==='shop'&&World.shopOpen(world)&&!world.encounter
  ?Dialogue.shopLine(world,'leave'):null;
 goWorld('village');
 if(line&&world.place==='village')worldMessage(line);
}
$('shopLeaveBtn').onclick=$('shopReturnBtn').onclick=leaveMonasteryShop;
$('shopChallengeBtn').onclick=()=>{
 if(!canChallengeMerchant())return;
 try{World.meetMerchant(world);shopBrowsing=false;shopReply='';worldMessage('');renderWorld();}catch(e){worldMessage(e.message,'bad')}
};
function toggleTavernMenu(menu){if(!canTavernAction())return;tavernMenu=tavernMenu===menu?null:menu;worldMessage('');renderWorld();}
$('drinkMenuBtn').onclick=()=>toggleTavernMenu('order');
$('tableDrinkBtn').onclick=()=>toggleTavernMenu('table');
$('clearTableDrinkBtn').onclick=()=>placeTableDrink(null);
$('meetBtn').onclick=()=>spendTime();$('challengeBtn').onclick=openEncounter;$('changeOfferBtn').onclick=clearEncounterOffer;
$('declineBtn').onclick=()=>{try{World.decline(world);if(World.stopDue(world))return resumeJourney();tradeBrowsing=false;tradeReply='';worldMessage(world.place==='shop'?'':'손님이 자리를 떠났다.');renderWorld()}catch(e){worldMessage(e.message,'bad')}};
// Painted work dice reuse the match cube geometry without inventory bonuses.
const WORK_MARKS={
'barrel-intact':{
 name:'멀쩡한 술통',mark:'▰',
 color:'#9c6334',image:'barrel-intact.webp'
},
'barrel-broken':{
 name:'깨진 술통',mark:'✕',
 color:'#963e32',image:'barrel-broken.webp'
},  
 'herb-plantain':{name:'질경이',mark:'잎',color:'#48663a',image:'herb-plantain.webp'},
 'herb-yarrow':{name:'서양톱풀',mark:'흰꽃',color:'#766b47',image:'herb-yarrow.webp'},
 'herb-sage':{name:'세이지',mark:'보라꽃',color:'#705080',image:'herb-sage.webp'},
 'herb-stjohn':{name:'성요한풀',mark:'노란꽃',color:'#906018',image:'herb-stjohn.webp'},
 'herb-poison':{name:'독초',mark:'열매',color:'#46334f',image:'herb-poison.webp'},
 'herb-stone':{name:'돌멩이',mark:'돌',color:'#655f55',image:'herb-stone.webp'},
 'grape-small':{
   name:'작은 포도송이 · 포도 +1',
   label:'+1',
   mark:'포도',
   color:'#805080',
   image:'grape-small.webp'
 },
 'grape-large':{
   name:'큰 포도송이 · 포도 +2',
   label:'+2',
   mark:'포도',
   color:'#68366d',
   image:'grape-large.webp'
 },
 'basket-small':{
   name:'작은 바구니 · 용량 +3',
   label:'+3',
   mark:'바구니',
   color:'#92633a',
   image:'basket-small.webp'
 },
 'basket-large':{
   name:'큰 바구니 · 용량 +5',
   label:'+5',
   mark:'바구니',
   color:'#80552d',
   image:'basket-large.webp'
 },
 lapisOre:{name:'청금석',mark:'◆',color:'#3159a1',image:'lapis-ore.webp'},
 lapisPowder:{name:'청금석 가루',mark:'≋',color:'#3159a1',image:'lapis-powder.webp'},
 malachiteOre:{name:'공작석',mark:'◆',color:'#32805a',image:'malachite-ore.webp'},
 malachitePowder:{name:'공작석 가루',mark:'≋',color:'#32805a',image:'malachite-powder.webp'},
 cinnabarOre:{name:'진사',mark:'◆',color:'#b84034',image:'cinnabar-ore.webp'},
 cinnabarPowder:{name:'진사 가루',mark:'≋',color:'#b84034',image:'cinnabar-powder.webp'},
 stone:{name:'돌',mark:'●',color:'#66635a'},wheat:{name:'밀',mark:'♧',color:'#876014'},bundle:{name:'밀단',mark:'≋',color:'#a47828'},
 herring:{name:'청어',mark:'➜',color:'#356b77'},cod:{name:'대구',mark:'✦',color:'#815f37'},flounder:{name:'가자미',mark:'◆',color:'#9b6b41'},
 sardine:{name:'정어리',mark:'◀',color:'#586b82'},mackerel:{name:'고등어',mark:'≋',color:'#446552'},mullet:{name:'숭어',mark:'◉',color:'#825d74'},crate:{name:'상자',mark:'▣',color:'#85582f'},barrel:{name:'나무통',mark:'▰',color:'#9c6334'},sack:{name:'자루',mark:'●',color:'#8a7959'}
};

function workCube(value,i,held,animate){
 const a=world.activeWork;
 const mineral=['lapis','malachite','cinnabar'][Math.floor(i/2)];
 const faces=a.region==='valcaron'
  ?Array.from({length:6},(_,j)=>mineral+(j<4?'Ore':'Powder'))
  :World.workJob(world).faces;
 const face=WORK_MARKS[faces[value]];
 const el=document.createElement('button');
 el.type='button';
 el.className='dice-slot die-bone work-die clickable';
 el.style.setProperty('--orientation',orientation[value+1]);
 el.style.setProperty('--rot',((i%3)-1)*5+'deg');
 el.setAttribute('aria-label',(i+1)+'번 '+face.name+(held?' 보관됨':''));
 el.setAttribute('aria-pressed',held);
 el.setAttribute('aria-keyshortcuts',String(i+1));
 el.title=a.region==='outlawden'?'':face.name;
 el.disabled=a.rerolled||a.region==='outlawden';
 el.addEventListener('click',()=>toggleWorkDie(i));
 el.classList.toggle('selected',held);
 el.classList.toggle('work-tumble',animate);
 const cube=div('cube');
 cube.setAttribute('aria-hidden','true');
 for(let j=0;j<6;j++){
  const mark=WORK_MARKS[faces[j]];
  const side=div('face face'+(j+1)+' work-face');
  if(a.region==='valcaron')side.classList.add('pigment-face');
  if(a.region==='aureliuskloster')side.classList.add('harvest-face');
  if(a.region==='monastery')side.classList.add('herb-face');
  side.style.setProperty('--mark-color',mark.color);
  const glyph=div('work-glyph work-mark-'+faces[j],mark.mark);
  if(mark.image){
   const img=document.createElement('img');
   img.alt=a.region==='outlawden'?'':mark.name;
   img.style.width='100%';
   img.style.height='100%';
   img.style.objectFit='contain';
   img.onload=()=>glyph.replaceChildren(img);
   img.src='assets/work/'+mark.image;
  }
  side.append(glyph);
    if(a.region!=='outlawden'){
    side.append(div('work-face-label',mark.label||mark.name));
  }
  cube.append(side);
 }
 el.append(cube);
 return el;
}

function herbOrderText(result){
 return result.orders.map(o=>WORK_MARKS[World.workJob(world).faces[o.face]].name+' '+o.required+'개').join(' · ');
}
function herbProgressText(result){
 return result.orders.map(o=>WORK_MARKS[World.workJob(world).faces[o.face]].name+' '+Math.min(o.collected,o.required)+'/'+o.required).join(' · ');
}
function herbLaborText(result,a){
 const needed=result.orders.reduce((sum,o)=>sum+o.required,0);
 const kind=result.full?'최고 성과':result.amount===0?'유효한 약초 없음':
  result.amount>=needed-1?'높은 성과':result.amount<=1?'낮은 성과':'일반 성과';
 const seed=[a.region,a.day,a.slot].join('|');
 const lines=[Dialogue.monasteryLaborLine(kind,seed)];
 if(World.workCount(world)>=World.WORK_LIMIT)lines.push(Dialogue.monasteryLaborLine('일일 노동 종료',seed));
 return lines.filter(Boolean).map(line=>'아그네스: “'+line+'”').join('\n');
}
function renderWork(animated=[]){
 const a=world.activeWork;if(!a)return;
 const herb=a.region==='monastery',fish=a.region==='saltvik',cargo=a.region==='haarsternort',region=World.regionInfo(world),result=World.workResult(world);
 inMatchView=false;$('worldView').hidden=true;$('matchView').hidden=true;$('workView').hidden=false;
 $('workView').setAttribute('data-region',a.region);
 $('workRegion').textContent=region.name;$('workTitle').textContent=region.workName;$('workDay').textContent=a.day+'일차 · '+World.TIMES[a.slot];
 $('workAmountLabel').textContent=
  a.region==='outlawden'?'남은 술통':
  herb?herbProgressText(result):
  a.region==='aureliuskloster'
    ?'수확량 (포도 '+result.grapes+' · 바구니 '+result.capacity+')'
    :a.region==='valcaron'
    ?'생산한 안료'
    :cargo
    ?'선적 화물'
    :fish
    ?'생선 상자'
    :'수확량';
 $('workAmount').textContent=String(result.amount);
 $('workPay').textContent=result.pay+' 크렌';
 const dice=$('workDice');dice.replaceChildren();dice.setAttribute('data-count',a.dice.length);
 a.dice.forEach((v,i)=>{
  const held=a.held.includes(i),wrap=div('work-die-wrap');
  wrap.append(workCube(v,i,held,animated.includes(i)),div('work-die-key',String(i+1)));dice.append(wrap);
 });
 $('workLegend').textContent=
   a.region==='outlawden'
   ?'깨진 술통은 자동 잠금 · 재굴림 횟수와 남은 술통에 따라 보수 지급':
  herb?[
   '아그네스: “'+Dialogue.monasteryLaborLine('노동 의뢰')+'”',
   Dialogue.monasteryLaborLine('노동 시작',[a.day,a.slot].join('|')),
   '주문: '+herbOrderText(result),
   '기본 5크렌 · 유효 약초당 +1 · 종류별 완수 +1 · 전체 완수 +2'
  ].join('\n'):
  a.region==='aureliuskloster'
  ?'작은 포도 +1 · 큰 포도 +2 · 작은 바구니 +3 · 큰 바구니 +5 · 수확량당 1크렌'
  :a.region==='valcaron'
  ?'광물 0 · 가루 1 · 가루당 2크렌 추가'
  :cargo
  ?'상자 + 나무통 + 자루 = 화물 1묶음'
  :fish
  ?'같은 생선 2개 = 상자 1개'
  :'돌 0 · 밀 1 · 밀단 2';
$('workHint').textContent=a.region==='outlawden'
  ?'재굴림 '+a.rerollsUsed+'회 · '+(result.amount===0?'모든 술통 파손':'계속 운반하거나 정산하세요.')
  :herb
  ?(a.rerolled?'재굴림 완료':'주사위 보관 · 남은 재굴림 '+(World.workJob(world).rerolls-a.rerollsUsed)+'회')
  :a.rerolled?'재굴림 완료':'주사위 보관 · 재굴림 1회';
$('workRerollBtn').disabled=a.rerolled||a.held.length===a.dice.length;
$('workFinishBtn').disabled=false;
 syncNav();$('wallet').textContent=profile.coins.toLocaleString('ko-KR');save();
}
function toggleWorkDie(i){
 if(worldTransitionActive||!World.toggleWork(world,i))return false;
 sound(world.activeWork.held.includes(i)?'select':'release');renderWork();return true;
}
function rerollLabor(){
 if(worldTransitionActive||!world.activeWork)return false;
 const indexes=world.activeWork.dice.map((_,i)=>i).filter(i=>!world.activeWork.held.includes(i));
 if(!World.rerollWork(world))return false;
 sound('clack',indexes.length);renderWork(indexes);return true;
}
function finishLabor(){
 if(worldTransitionActive)return false;
 if(herbWorkReceipt){
  const receipt=herbWorkReceipt;herbWorkReceipt=null;
  $('workFinishBtn').textContent=receipt.buttonLabel;
  goWorld('village');
  worldMessage('일삯으로 '+receipt.pay+'크렌을 받았다.','good');
  sound('ui');return true;
 }
 const a=world.activeWork;if(!a)return false;
 const result=World.finishWork(world,profile);if(!result)return false;
 if(a.region==='monastery'){
  herbWorkReceipt={pay:result.pay,buttonLabel:$('workFinishBtn').textContent};
  // Settlement has already happened. Reload can never pay it a second time.
  $('workLegend').textContent=herbLaborText(result,a);
  $('workHint').textContent='일삯으로 '+result.pay+'크렌을 받았다.';
  $('workPay').textContent=result.pay+' 크렌';
  for(const wrap of $('workDice').children)wrap.children[0].disabled=true;
  $('workRerollBtn').disabled=true;
  $('workFinishBtn').textContent='돌아가기';
  $('wallet').textContent=profile.coins.toLocaleString('ko-KR');
  syncNav();save();sound('ui');$('workFinishBtn').focus({preventScroll:true});return true;
 }
 goWorld('village');worldMessage('일삯으로 '+result.pay+'크렌을 받았다.','good');sound('ui');return true;
}
function handleWorkKey(e){
 if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
 const tag=e.target?.tagName?.toUpperCase();
 if(['INPUT','TEXTAREA','SELECT','OPTION'].includes(tag)||e.target?.isContentEditable)return;
 if((tag==='BUTTON'||tag==='A')&&!e.target.closest?.('#workView'))return;
 const key=e.code==='KeyA'?'a':e.key?.toLowerCase();
 if(e.repeat){if(/^[1-7]$/.test(key)||['a',' ','enter'].includes(key))e.preventDefault();return;}
 if(/^[1-7]$/.test(key)){e.preventDefault();toggleWorkDie(Number(key)-1);}
 else if(key==='a'&&!world.activeWork.rerolled&&world.activeWork.region!=='outlawden'){e.preventDefault();world.activeWork.held=[];sound('release');renderWork();}
 else if(key===' '){e.preventDefault();rerollLabor();}
 else if(key==='enter'){e.preventDefault();finishLabor();}
}
$('workRerollBtn').onclick=rerollLabor;$('workFinishBtn').onclick=finishLabor;
$('workBtn').onclick=()=>{if(modalType||world.place!=='village'||!World.canWork(world))return;return runWorldTransition('work',()=>{World.beginWork(world);worldMessage('');renderWork();});};
$('restBtn').onclick=()=>{if(inMatchView||world.place!=='tavern'||!unlocked()||modalType)return false;return World.stopKind(world)?resumeJourney():World.canRest(world)&&runWorldTransition('rest',()=>{World.rest(world);goWorld('village',true);});};
$('leaveMatch').onclick=()=>goWorld(state.scenePlace||'tavern');

function resume(){
 texture();
 if(world.activeWork){renderUI();renderWork();$('workTitle').focus({preventScroll:true});return;}
 $('workView').hidden=true;
 if(inMatchView){
  $('worldView').hidden=true;$('matchView').hidden=false;
  renderLoadout();renderMatchScene();notice(state.message,state.messageKind);redraw();syncNav();
 window.scrollTo?.(0,0);$('rollBtn').focus({preventScroll:true});
  // A roll saved while a previous passive rule was in force may no longer
  // contain a legal choice. Resolve those same dice without rerolling.
  if(['choosing','ai-choice'].includes(state.phase)&&FarkleRules.passiveCombinations(equippedBadge(state.side)).length&&!legalChoices(state.dice,equippedBadge(state.side)).length){state.phase='rolling';state.selection.clear();later(resolveRoll,250);}
  else if(state.phase==='rolling')later(resolveRoll,250);
  else if(state.phase==='ai-ready')later(()=>roll([...getDeck('ai')]),500);
  else if(state.phase==='ai-choice')later(()=>aiChoose(legalChoices(state.dice,equippedBadge(state.side))),500);
  else if(state.phase==='bust-choice'){if(!waitingForBustChoice())finalizeBust();else $('bankBtn').focus({preventScroll:true});}
  else if(state.phase==='banked'||state.phase==='bust')later(switchTurn,500);
  else if(state.phase==='prize')openModal('prize');
 }else{
  $('workView').hidden=true;$('matchView').hidden=true;$('worldView').hidden=false;
  renderLoadout();notice(state.message,state.messageKind);renderUI();renderWorld();if(World.stopDue(world))resumeJourney();
 }
}

$('closeMatchDetails').onclick=()=>{$('matchDetails').open=false;$('matchDetails').querySelector?.('summary')?.focus({preventScroll:true});};
$('matchDetails').addEventListener('toggle',()=>{if($('matchDetails').open){paginateGrid($('referenceCards'),'reference','reference');$('closeMatchDetails').focus({preventScroll:true});}});
if(document.fullscreenEnabled&&document.documentElement.requestFullscreen){
 const fullscreen=$('fullscreenBtn');fullscreen.hidden=false;
 fullscreen.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(_){}};
 document.addEventListener('fullscreenchange',()=>{const label=document.fullscreenElement?'전체 화면 해제':'전체 화면';fullscreen.setAttribute('aria-label',label);fullscreen.title=label;});
}
resume();

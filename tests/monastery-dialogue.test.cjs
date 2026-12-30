const {test}=require('node:test');
const assert=require('node:assert/strict');
const W=require('../dist/world.js');
const D=require('../dist/dialogue.js');
const ids=Object.keys(W.MONASTERY_NPCS);
function arrive(){
 const w=W.fresh(),p={coins:5000,owned:{bone:6,lapis:1},deck:['lapis',...Array(5).fill('bone')],tokens:['retry'],token:'retry',drinks:{}};
 for(const dest of ['saltvik','haarsternort','valcaron','aureliuskloster','monastery']){
  W.travel(w,p,()=>.5,null,dest);
  while(w.journey)W.advanceJourney(w,p,()=>.5);
 }
 return {w,p};
}
test('monastery first meetings and all wager modes have distinct authored voices and do not consume RNG',()=>{
 const {w,p}=arrive(),cash=new Set();
 const random=Math.random;Math.random=()=>{throw Error('dialogue consumed RNG')};
 try{
  for(const id of ids){
   const n=W.ALL_NPCS[id],offer={mode:'cash',stake:n.min};
   const offers=[offer,{mode:'dice',stake:0},{mode:'badge',stake:0}];
   assert.notEqual(D.greeting(w,id,p,offers),n.line);
   const line=D.wagerReply(w,id,p,offer,offers);
   assert.notEqual(line,'좋아. 그 조건으로 한 판 하지.');
   assert.ok(!cash.has(line));cash.add(line);
   for(const mode of ['dice','badge','dice-all']){
    const o={mode,stake:0};assert.notEqual(D.wagerReply(w,id,p,o,[o]),line,id+mode);
   }
   const high={mode:'cash',stake:n.max};
   assert.notEqual(D.wagerReply(w,id,p,high,[high]),line);
   assert.equal(D.wagerReply({...w,region:'saltvik'},id,p,offer,offers),line);
  }
  assert.equal(cash.size,6);
 }finally{Math.random=random;}
});
test('all six monastery characters have opening, reroll, bank, both sides reactions, reply and settlement responses',()=>{
 for(const id of ids){
  for(const event of ['matchStart','aiReroll','aiBank','aiBig','aiHot','aiBust','playerBig','playerBust','playerHot','playerLead','aiLead','aiReply','aiWin','playerWin']){
   assert.ok(D.monasteryReaction(id,event,'test'),id+' '+event);
  }
  if(id!=='agnes')assert.ok(D.monasteryReaction(id,'aiReplyReroll'));
  else assert.equal(D.monasteryReaction(id,'aiReplyReroll'),null);
 }
});
test('Rupert reroll after bust and conditional lapis wager use the planned lines',()=>{
 const {w,p}=arrive(),offer={mode:'dice',stake:0};
 assert.equal(D.monasteryReaction('rupert','aiReroll','seed',{aiBusted:true}),'설마 이번에도 파클이겠습니까?');
 assert.equal(D.monasteryReaction('rupert','aiReroll','seed'),'하나만 더 굴려보겠습니다!');
 assert.equal(D.wagerReply(w,'rupert',p,offer,[offer]),'이 파란 주사위가 마음에 드십니까?');
 w.accounts.rupert.deck=Array(6).fill('bone');p.deck=Array(6).fill('bone');
 assert.equal(D.wagerReply(w,'rupert',p,offer,[offer]),'좋아. 그 조건으로 한 판 하지.');
});
test('divinity offer, use, defeat, transfer and ownership-specific reunion select exact lines',()=>{
 const {w,p}=arrive(),offer=W.specialOffer(w,'benedict',p);
 assert.equal(D.wagerReply(w,'benedict',p,offer,[offer]),'이 십자가가 마음에 드는 모양이군. 좋네. 나를 이겨보게.');
 assert.equal(D.monasteryReaction('benedict','divinityUse'),'우리 죄를 사하여 주시옵고...');
 assert.equal(D.uniquePrizeLine('benedict','divinity','seed'),'신께서 자네의 사소한 장난도 눈감아 주시기를.');
 assert.equal(D.monasteryChallengeLoss('benedict','divinity'),'아직은 내가 간직하고 있어야 할 모양이군. 언제든 다시 오게.');
 assert.equal(D.uniquePrizeLine('dietrich','divinity','seed'),null);
 assert.equal(D.monasteryReaction('dietrich','divinityUse'),null);
 w.accounts.benedict.tokens=[];p.tokens.push('divinity');
 w.memories.benedict={...W.memoryFor(w,'benedict'),claims:[{kind:'badge',id:'divinity',day:w.day-1,count:1}]};
 assert.equal(D.greeting(w,'benedict',p,[]),'그 십자가는 잘 가지고 있나? 너무 많은 기적을 일으키지는 말게나.');
});
function collect(id,ctx){
 const seen=new Set(),used=[];
 for(let turn=0;turn<3500;turn++){
  const x=D.smallTalk(id,used,'monastery-test|'+id+'|'+turn,{region:'monastery',turn,lastTurn:turn-20,...ctx});
  if(x){seen.add(x.line);if(!used.includes(x.index))used.push(x.index);}
 }
 return seen;
}
test('monastery talk gates badge ownership, location and Rupert lapis while preserving rare pool',()=>{
 const a=collect('benedict',{place:'tavern',benedictHasDivinity:true});
 assert.equal(a.size,52);
 const b=collect('benedict',{place:'shop'});
 assert.equal(b.size,44);
 assert.ok(!b.has('세상에 좋지 않은 포도주란 없다네.'));
 const ag=collect('agnes',{place:'tavern',benedictHasDivinity:true});
 assert.equal(ag.size,55);
 assert.equal(collect('agnes',{place:'shop'}).size,47);
 assert.equal(collect('rupert',{npcOwned:{lapis:1}}).size,19);
 assert.equal(collect('rupert',{}).size,18);
});
test('Dietrich has 19 chatter lines including all three brandy legends but no candidate unique dialogue',()=>{
 const lines=collect('dietrich',{});
 assert.equal(lines.size,19);
 assert.equal([...lines].filter(l=>l.includes('크렌델 브랜디')).length,3);
 assert.equal(D.monasteryChallengeLoss('dietrich','divinity'),null);
});
test('Thomas reuses his original chatter indices and farm invitation is not spoken at monastery',()=>{
 const farm=collect('thomas',{region:'aureliuskloster'}),mono=collect('thomas',{});
 assert.ok(farm.has('수도원에 들르실 일이 있다면 저를 찾아주십시오.'));
 assert.ok(!mono.has('수도원에 들르실 일이 있다면 저를 찾아주십시오.'));
 assert.ok(mono.size>0);
 for(let i=0;i<300;i++){
  const x=D.smallTalk('thomas',[],'thomas|'+i,{region:'monastery',turn:20});
  if(x){
   const y=D.smallTalk('thomas',Array.from({length:38},(_,n)=>n).filter(n=>n!==x.index),'thomas|'+i,{region:'monastery',turn:20});
   assert.ok(y);
  }
 }
});
test('Agnes labor lines are reserved separately from match chatter and Ambrosius shop has all six situations',()=>{
 const {w}=arrive();
 for(const kind of ['노동 의뢰','노동 시작','낮은 성과','일반 성과','높은 성과','최고 성과','유효한 약초 없음','일일 노동 종료'])assert.ok(D.monasteryLaborLine(kind,'seed'));
 assert.ok(!collect('agnes',{}).has(D.monasteryLaborLine('노동 의뢰')));
 for(const kind of ['greeting','purchase','high','poor','soldOut','leave'])assert.ok(D.shopLine(w,kind),kind);
});

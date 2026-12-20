/* In-world dialogue derived from the actual, settled history of one NPC. */
(function(root,factory){
 const cjs=typeof module==='object'&&module.exports;
 const api=factory(cjs?require('./world.js'):root.BramfieldWorld,cjs?require('./rules.js'):root.FarkleRules,cjs?require('./saltvik-dialogue.js'):root.SaltvikDialogue);
 if(cjs)module.exports=api;else root.FarkleDialogue=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(W,R,S){
 'use strict';
 const LINES={
  oswin:{
   familiar:['어서 오게. 자네 자리는 비워 뒀네.','오늘도 한 잔 하러 왔나?'],
   declined:['지난번엔 주사위 소리도 못 들었군.','저번엔 바쁘게 돌아갔지. 오늘은 좀 앉아 가게.'],
   lost:['지난번엔 자네가 한 수 위였지.','허허, 저번 내기를 생각하면 아직도 아쉽군.'],
   won:['지난번처럼 좋은 판이 되면 좋겠군.','이번에는 자네 운이 더 좋을지도 모르지.'],
   losing:['자네한테 몇 번이나 당하는 건지, 허허.','오늘만큼은 주인 체면을 좀 세워 보겠네.'],
   winning:['이런, 자네 얼굴을 보면 자꾸 이긴 판이 생각나는군.','오늘은 자네가 이길 차례일지도 모르겠어.'],
   away:['허허, 오랜만이군. 자리에 앉게.','그동안 어디 다녀온 겐가?'],
   claim:item=>'그때 잃은 '+item+', 오늘 다시 걸어 보겠나?',
   remembers:item=>'자네가 가져간 '+item+', 아직도 기억나는군.',
   reward:item=>'지난번 얻은 '+item+', 제법 괜찮더군.',
   takeback:item=>'허허, '+item+'! 되찾을 기회라니 좋지.'
  },
  toby:{
   familiar:['왔구나! 오늘도 주사위 굴릴 거야?','기다렸어. 한 판 하자!'],
   declined:['저번엔 그냥 가 버렸잖아. 오늘은 꼭 한 판 하자!','지난번엔 아쉬웠어. 오늘은 어때?'],
   lost:['지난번엔 졌지만 이번엔 내가 이길 거야!','저번 판 생각이 아직 나.'],
   won:['지난번 내 운 봤지? 이번에도 기대해!','또 왔네! 지난번보단 잘 굴려 봐!'],
   losing:['이번엔 진짜 다를 거라고!','몇 번이나 졌는지 세기도 싫어.'],
   winning:['나 요즘 주사위에 재능 있는 것 같아!','이러다가 마을 최고의 실력자가 되겠는데?'],
   away:['와, 정말 오랜만이야!','어디 갔다 이제 온 거야?'],
   claim:item=>'내 '+item+'! 오늘은 꼭 되찾을 거야!',
   remembers:item=>'저번에 잃어버린 '+item+' 생각이 나.',
   reward:item=>'그때 받은 '+item+', 볼 때마다 기분이 좋아!',
   takeback:item=>'좋아! 내 '+item+', 기다려!'
  },
  edmund:{
   familiar:['왔군. 오늘도 한 수 겨뤄 보겠나?','앉게. 지난번처럼 크렌을 걸지.'],
   declined:['저번에는 시간이 없었나 보군.','오늘은 주사위를 굴릴 여유가 있겠지?'],
   lost:['지난 판의 판단을 다시 생각해 봤네.','자네가 더 노련했던 판이었지.'],
   won:['지난번 승부는 나쁘지 않았네.','이긴 판도 한 번이면 그뿐이야.'],
   losing:['같은 실수를 다시 범하지는 않겠네.','이제 자네의 습관을 조금 알 것 같군.'],
   winning:['운은 늘 한쪽으로만 흐르지 않지.','오늘은 지난번과 다른 판이 되겠군.'],
   away:['오랜만이군. 잘 지냈나?','얼굴을 본 지 꽤 됐지.'],
   claim:item=>'지난번 내 '+item+'이 생각나는군.',
   remembers:item=>'그 '+item+', 기억하고 있네.',
   reward:item=>'지난번의 '+item+'은 잘 간직하고 있네.',
   takeback:item=>'좋네. '+item+', 되찾을 기회군.'
  },
  marta:{
   familiar:['또 오셨네요. 바쁜 일은 없으신가요?','한 판이면 충분하겠죠?'],
   declined:['지난번에도 그냥 일어나셨죠. 오늘은 어떠세요?','그때는 이야기도 짧았네요.'],
   lost:['지난번엔 제 쪽이 손해를 봤죠.','손해 본 판은 쉽게 잊히지 않는답니다.'],
   won:['지난번은 꽤 수지맞는 판이었어요.','또 뵙네요. 이번에도 좋은 거래가 되길 바라요.'],
   losing:['이러다 제 단골 중 가장 무서운 분이 되겠어요.','몇 번 손해를 봤으니 오늘은 잘 계산해야겠네요.'],
   winning:['연달아 제 운이 좋았네요. 이번엔 어떨지.','지난번 덕분에 주머니가 좀 든든해졌어요.'],
   away:['오랜만이네요. 어디 다녀오셨어요?','한동안 안 보이시던데, 반가워요.'],
   claim:item=>'지난번의 '+item+', 다시 걸어 보실래요?',
   remembers:item=>'그때 잃은 '+item+', 아직 아쉬워요.',
   reward:item=>'그때 받은 '+item+', 잘 두고 있어요.',
   takeback:item=>'좋아요. 이번엔 '+item+', 꼭 되찾고 싶네요.'
  },
  elsie:{
   familiar:['또 만나네요. 오늘도 반가워요!','잠깐 앉았다 가실래요?'],
   declined:['지난번엔 급히 가셨죠. 오늘은 괜찮으세요?','오늘은 한 판 할 시간이 있으세요?'],
   lost:['지난번엔 아쉬웠지만 즐거웠어요.','오늘은 저도 좀 더 잘 굴려 볼게요.'],
   won:['저번에는 운이 참 좋았죠.','오늘도 즐거운 판이면 좋겠어요.'],
   losing:['제가 자꾸 지네요. 그래도 재미있어요.','이번에는 너무 욕심내지 않을게요.'],
   winning:['요즘 운이 제 편인 것 같아요.','또 이기면 조금 미안할 것 같아요.'],
   away:['한동안 안 보이셨네요. 잘 지내셨어요?','오랜만이에요!'],
   claim:item=>'지난번 '+item+', 혹시 다시 걸어 보실래요?',
   remembers:item=>'그때 잃은 '+item+', 아직 생각나요.',
   reward:item=>'그때 받은 '+item+', 잘 가지고 있어요.',
   takeback:item=>'좋아요. 이번엔 '+item+', 제게 돌아오면 좋겠어요.'
  },
  felix:{
   familiar:['또 만났군. 여행길이 참 좁다니까.','자네였군. 흥미로운 판이 되겠어.'],
   declined:['지난번엔 서둘러 가더군. 오늘은 앉아 보게.','그때는 한 판도 못 했지. 오늘은 어떤가?'],
   lost:['지난번엔 내가 한 수 배웠지.','그 판은 쉽게 잊히지 않더군.'],
   won:['지난번 내 솜씨를 기억하나?','이번엔 자네가 나를 놀라게 해 보게.'],
   losing:['자네에게 계속 지는 것도 이제 슬슬 재미없군.','몇 번을 졌지만, 오늘은 내가 여행길에서 배운 솜씨를 보여주지.'],
   winning:['요즘 자네와 만날 때면 운이 좋더군.','한 번쯤 자네가 나를 꺾어 봐야 하지 않겠나?'],
   away:['오랜만이군. 길에서 잃어버린 줄 알았어.','다시 만나다니, 이 또한 여행의 재미지.'],
   claim:item=>'지난번 가져간 '+item+', 다시 걸면 어떻겠나?',
   remembers:item=>'그때 잃은 '+item+', 아직도 아른거리는군.',
   reward:item=>'그때 손에 넣은 '+item+', 여행길에 잘 간직하고 있지.',
   takeback:item=>'좋아. '+item+', 되찾을 기회를 주는군.'
  }
 };
 function name(c){return (c.kind==='dice'?R.TYPES[c.id]:R.TOKENS[c.id])?.name||'내 물건';}
 function recoverable(w,id,player,offers){
  const list=[];
  if(offers.some(o=>o.mode==='dice')){
   const c=W.claimFor(w,id,'dice',player.deck.filter(x=>x!=='bone'));if(c)list.push(c);
  }
  if(offers.some(o=>o.mode==='badge')){
   const c=W.claimFor(w,id,'badge',[player.token]);if(c)list.push(c);
  }
  return list.sort((a,b)=>b.day-a.day)[0]||null;
 }
 function heldClaim(w,id,player){
  const dice=W.claimFor(w,id,'dice',Object.keys(player.owned||{}).filter(x=>player.owned[x]>0));
  const badge=W.claimFor(w,id,'badge',player.tokens||[]);
  return [dice,badge].filter(Boolean).sort((a,b)=>b.day-a.day)[0]||null;
 }
 function rememberedReward(w,id,last){
  if(last?.winner!=='ai')return null;
  const a=w.accounts[id],die=last.dice.find(t=>a.owned[t]>0),badge=last.badges.find(t=>a.tokens.includes(t));
  return die?{kind:'dice',id:die}:badge?{kind:'badge',id:badge}:null;
 }
 // Only mention actual new equipment bought since the last conversation.
 const PURCHASE_LINES={
  oswin:item=>'장사한 돈으로 '+item+', 하나 마련했네.',
  toby:item=>item+'! 일삯을 모아서 샀어.',
  edmund:item=>'얼마 전에 '+item+', 새로 마련했네.',
  marta:item=>'이번에 들여온 물건 중 '+item+', 하나는 저도 쓰기로 했어요.',
  elsie:item=>'조금씩 모은 돈으로 '+item+', 장만했어요.',
  felix:(item,source)=>source==='travel'?'외지에서 '+item+', 새로 구했지. 어때?':'돌아다니다가 '+item+', 하나 장만했네.'
 };
 function newActivityLine(w,id,m){
  const activity=W.activityFor(w,id),p=activity.lastPurchase,account=w.accounts[id],last=m.lastMeeting?.day||0;
  if(p&&p.day>last&&w.day-p.day<=8){
   const held=p.kind==='dice'?account.owned[p.id]>0&&account.deck.includes(p.id):account.token===p.id&&account.tokens.includes(p.id);
   if(held&&PURCHASE_LINES[id])return PURCHASE_LINES[id](name(p),p.source);
  }
  if(id==='felix'&&activity.lastTrip?.returnDay>last&&w.day>=activity.lastTrip.returnDay&&w.day-activity.lastTrip.returnDay<=4){
   const kit=activity.lastLoadout;
   if(kit?.source==='travel'&&kit.token&&kit.token===account.token&&kit.day===activity.lastTrip.returnDay)
    return '여행길에 징표도 바꿔 달았지. 오늘은 '+R.TOKENS[kit.token].name+', 써 보겠네.';
   return '외지 장터에 다녀왔지. 길 위에는 늘 볼 일이 많다니까.';
  }
  return null;
 }
 const DRINK_GREETINGS={
  oswin:['허허, 자네가 사는 잔인가? 그럼 나도 앉아 보지.','허허, 술까지 대접받았으니 한 판 더 하지.'],
  toby:['앗, 사과주다! 여기 앉아도 돼?','한 판 더? 좋아! 사과주 고마워!'],
  edmund:['흠, 좋은 냄새군. 한 수 겨뤄 보겠나?','오늘은 돌아가려 했는데… 한 잔 얻어 마셨으니 한 판 더 하지.'],
  marta:['포도주를 준비하셨네요. 잠깐 앉아도 될까요?','이런 대접을 받았으니 한 판 더 하지요.'],
  elsie:['벌꿀술이네요! 감사해요.','이렇게 챙겨 주시니 조금 더 머물러야겠네요.'],
  felix:['오, 벌꿀술이군. 한 판 하며 이야기도 나눠 보세.','길을 떠나기 전에 한 판 더 굴려 볼까?'],
  rowan:['허, 내 맥주를 대접받기는 오랜만이군.','좋네. 이 잔이 비기 전에 다시 한 판 하지.'],
  bart:['허허! 이 냄새라면 못 지나치지!','술까지 사주는데 그냥 갈 수야 없지!'],
  mira:['사과주인가요? 고마워요.','잔이 비기도 전에 또 굴리게 됐네요.'],
  ned:['오, 맥주! 나도 끼워 줘!','그래, 한 판 더! 이번엔 보여준다!'],
  hester:['포도주라고? 좋은 걸 골랐군.','포도주까지 내놓는다면 조금 더 앉아 있지.'],
  howell:['흠, 익숙한 냄새군. 앉아도 되겠나?','좋네. 마지막으로 한 판 더 하지.'],
  marena:['이런, 내 취향을 아는 사람이 있었군.','허, 닻을 올리기 전 한 판 더 하자고.']
 };
 function greeting(w,id,player,offers){
  const invited=w.encounter;
  if(invited?.npcId===id&&invited.drink){
   return DRINK_GREETINGS[id]?.[invited.drinkRepeat?1:0]||(invited.drinkRepeat?'한 잔 얻어 마셨으니 한 판 더 하지.':'좋은 잔이군. 함께 앉아도 되겠나?');
  }
  const base=W.ALL_NPCS[id],m=W.memoryFor(w,id),lines=LINES[id],salt=S?.npcs?.[id];
  if(w.region==='saltvik'&&salt){
   if(id!=='felix'){
    const claim=recoverable(w,id,player,offers);
    if(claim)return '지난번에 가져간 '+name(claim)+', 다시 걸겠나?';
    const activity=W.activityFor(w,id).lastPurchase;
    if(activity&&activity.day>(m.lastMeeting?.day||0)&&w.day-activity.day<=5)return name(activity)+', 얼마 전에 새로 장만했지.';
    if(m.lastMatch&&w.day-m.lastMatch.day<=5&&m.lastMeeting?.outcome==='played')return m.lastMatch.winner==='player'?salt.returnWin:salt.returnLoss;
    return salt.greetings[(w.day+m.meetings-1)%salt.greetings.length];
   }
   if(!m.lastMeeting||m.lastMeeting.region!=='saltvik')return salt.greetings[(w.day-1)%salt.greetings.length];
  }
  if(!lines)return base.line;
  const activity=newActivityLine(w,id,m);
  if(!m.lastMeeting)return activity||base.line;
  const days=w.day-m.lastMeeting.day,last=m.lastMatch;
  const pick=event=>lines[event][(m.meetings-1)%lines[event].length];
  const claim=recoverable(w,id,player,offers);
  if(claim)return lines.claim(name(claim));
  // Mention held but currently ineligible items without offering an impossible wager.
  const held=heldClaim(w,id,player);
  if(held&&w.day-held.day<=5&&m.lastMeeting.outcome==='played')return lines.remembers(name(held));
  if(days>=4)return pick('away')+(activity?' '+activity:'');
  if(activity)return activity;
  if(m.lastMeeting.outcome==='declined')return pick('declined');
  if(last&&w.day-last.day<=5){
   const reward=rememberedReward(w,id,last);if(reward)return lines.reward(name(reward));
   if(m.streak.count>=2)return pick(m.streak.winner==='player'?'losing':'winning');
   return pick(last.winner==='player'?'lost':'won');
  }
  return pick('familiar');
 }
 function suggestedOffer(w,id,player,offers){
  const claim=recoverable(w,id,player,offers);
  if(claim)return {offer:offers.find(o=>o.mode===claim.kind),claim};
  const last=W.memoryFor(w,id).lastMatch;
  if(last&&w.day-last.day<=4){
   const o=offers.find(o=>o.mode===last.mode&&(o.mode!=='cash'||o.stake===last.stake));
   if(o)return {offer:o,claim:null};
  }
  return null;
 }
 function offerLine(w,id,player,offer,offers){
  if(offer.mode==='special-badge')return '크게 한 판 해보자고.';
  const suggestion=suggestedOffer(w,id,player,offers);
  if(!suggestion||suggestion.offer.mode!==offer.mode||suggestion.offer.stake!==offer.stake)return null;
  if(suggestion.claim)return offer.mode==='dice'?'그때의 주사위를 다시 걸지.':'지난번 징표를 다시 걸어보자.';
  if(offer.mode==='cash')return offer.stake?'지난번처럼 '+offer.stake+'크렌을 걸지.':'지난번처럼 가볍게 한 판 하지.';
  return offer.mode==='dice'?'지난번처럼 주사위를 걸자.':'지난번처럼 징표를 걸자.';
 }
 function reply(w,id,player,offer,offers){
  const c=recoverable(w,id,player,offers.filter(o=>o.mode===offer.mode));
  // Both parties still have legal stakes; exact claim applies only to that mode.
  return c?(LINES[id]?.takeback(name(c))||'좋아. '+name(c)+', 되찾아 보지.'):null;
 }
 function shopGreeting(w,player){
  if(w.region==='saltvik'){
   const last=W.memoryFor(w,'hester').lastMatch;
   if(w.economy?.lastSaltDelivery?.day===w.day)return '새 물건이 들어왔어. 필요한 걸 말해.';
   if(last&&w.day-last.day<=5)return last.winner==='player'?'지난번 돈은 잘 받았겠지. 오늘은 뭘 사러 왔나?':'또 왔나. 필요한 건 뭐야?';
   return S.npcs.hester.shop.greeting;
  }
  const memory=W.memoryFor(w,'marta'),last=memory.lastMatch;
  if(w.economy?.lastDelivery?.day===w.day)return '오늘 새 물건이 들어왔어요. 천천히 구경하세요.';
  if(last?.winner==='player'&&w.day-last.day<=5){
   const id=last.dice.find(t=>player.owned?.[t]>0)||last.badges.find(t=>player.tokens?.includes(t));
   if(id)return '지난번에 가져가신 '+(R.TYPES[id]||R.TOKENS[id]).name+', 잘 쓰고 계시죠?';
   return '지난번엔 제가 손해를 봤죠. 오늘은 좋은 거래가 되면 좋겠어요.';
  }
  if(last?.winner==='ai'&&w.day-last.day<=5)return '지난번엔 즐거운 판이었어요. 오늘은 무엇이 필요하세요?';
  if(!Object.values(w.stock).some(n=>n>0))return '미안해요. 오늘은 선반이 텅 비었네요.';
  return ['어서 오세요. 주사위라도 새로 장만하시려고요?','어서 와요. 필요한 물건이 있으세요?','오셨네요. 좋은 물건이 몇 가지 있답니다.'][(w.day-1)%3];
 }
 function traderShop(w,id){
  if(id==='felix'&&w.region==='bramfield')return {
   greeting:'마침 길에서 구한 물건이 좀 있지. 어디 한 번 보겠나?',
   purchase:'잘 골랐군. 다음 장터까지 가져갈 짐이 줄었어.'
  };
  return S.npcs[id]?.shop;
 }
 return Object.freeze({saltvik:S,greeting,suggestedOffer,offerLine,reply,recoverable,shopGreeting,traderShop});
});

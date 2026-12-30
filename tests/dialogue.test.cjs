const {test}=require('node:test'),assert=require('node:assert/strict');
const W=require('../dist/world.js'),D=require('../dist/dialogue.js');
const player={coins:100,owned:{bone:6,farmer:1},deck:['farmer',...Array(5).fill('bone')],tokens:['luck'],token:'luck'};
const offers=[{mode:'cash',stake:10},{mode:'dice',stake:0},{mode:'badge',stake:0}];
function complete(w,winner,mode='cash',result={coins:10,dice:[],badges:[]}){
 W.meet(w,()=>.9999);W.start(w);W.finish(w,{winner,mode,stake:mode==='cash'?10:0,result,scores:{player:4100,ai:4000}});
}
test('memory is per NPC, records real outcome/streak, survives rest and remains compact',()=>{
 const w=W.fresh();
 complete(w,'player');W.rest(w);complete(w,'player');
 const m=W.memoryFor(w,'felix');assert.equal(m.meetings,2);assert.equal(m.matches,2);assert.deepEqual(m.streak,{winner:'player',count:2});assert.equal(m.lastMatch.day,2);
 W.rest(w);assert.ok(D.greeting(w,'felix',player,offers).includes('몇 번을 졌지만'));
 assert.equal(W.memoryFor(w,'oswin').lastMatch,null);
 complete(w,'ai');assert.deepEqual(m.streak,{winner:'ai',count:1});assert.equal(m.lastMatch.winner,'ai');
});
test('claim counts reflect actual transfers, return of one copy decrements a multi-copy claim',()=>{
 const w=W.fresh();
 complete(w,'player','dice',{coins:0,dice:['farmer'],badges:[]});W.rest(w);
 complete(w,'player','dice',{coins:0,dice:['farmer'],badges:[]});W.rest(w);
 assert.equal(W.claimFor(w,'felix','dice',['farmer']).count,2);
 complete(w,'ai','dice',{coins:0,dice:['farmer'],badges:[]});W.rest(w);
 assert.equal(W.claimFor(w,'felix','dice',['farmer']).count,1);
 complete(w,'ai','dice',{coins:0,dice:['farmer'],badges:[]});
 assert.equal(W.claimFor(w,'felix','dice',['farmer']),null);
});
test('long absences trigger distinct reunion dialogue; without present offered assets no recovery is proposed',()=>{
 const w=W.fresh();complete(w,'player','dice',{coins:0,dice:['farmer'],badges:[]});
 for(let i=0;i<6;i++)W.rest(w);
 const noGear={...player,owned:{bone:6},deck:Array(6).fill('bone'),tokens:[],token:null};
 assert.ok(D.greeting(w,'felix',noGear,[offers[0]]).includes('오랜만'));
 assert.equal(D.suggestedOffer(w,'felix',noGear,[offers[0]]),null);
 assert.equal(D.recoverable(w,'felix',player,[offers[0]]),null);
});
test('recovery suggestion and response select only actually eligible modes and do not mutate their inputs',()=>{
 const w=W.fresh();complete(w,'player','dice',{coins:0,dice:['farmer'],badges:[]});W.rest(w);
 complete(w,'player','badge',{coins:0,dice:[],badges:['luck']});W.rest(w);
 const before=JSON.stringify({w,player,offers});
 assert.equal(D.suggestedOffer(w,'felix',player,offers).offer.mode,'badge');
 assert.ok(D.reply(w,'felix',player,offers[1],offers).includes('농부의 주사위'));
 assert.ok(D.reply(w,'felix',player,offers[2],offers).includes('소박한 행운의 징표'));
 assert.equal(D.reply(w,'felix',player,offers[0],offers),null);
 assert.equal(JSON.stringify({w,player,offers}),before);
});

function simulateChatter(id,count,opts={}){
 const used=[],spoken=[];let lastTurn=null;
 for(let turn=0;turn<count;turn++){
  const seed=id+'|'+turn;
  const options={...opts,turn,lastTurn};
  const a=D.smallTalk(id,used,seed,options),b=D.smallTalk(id,used,seed,options);
  assert.deepEqual(a,b);
  if(!a)continue;
  assert.ok(a.line.length>3);
  if(spoken.length)assert.notEqual(a.index,spoken.at(-1).index,'avoid immediate repetition');
  const previous=used.indexOf(a.index);
  if(previous!==-1)used.splice(previous,1);
  used.push(a.index);spoken.push({...a,turn});lastTurn=turn;
 }
 return spoken;
}
test('Bramfield chatter continues throughout long matches without consuming gameplay RNG',()=>{
 const oldRandom=Math.random;Math.random=()=>{throw Error('Dialogue must not consume the gameplay RNG');};
 try{
  for(const id of Object.keys(W.NPCS)){
   const spoken=simulateChatter(id,100);
   assert.ok(spoken.length>2);
   assert.ok(spoken.at(-1).turn>=90,'late-match chatter');
   const gap=id==='edmund'?4:2,maxSilence=id==='edmund'?10:5;
   for(let i=1;i<spoken.length;i++){
    const interval=spoken[i].turn-spoken[i-1].turn;
    assert.ok(interval>=gap&&interval<=maxSilence);
   }
  }
  assert.equal(D.smallTalk('bart',[],'test'),null);
 }finally{Math.random=oldRandom;}
});
test('longer matches support more chatter while quiet and talkative traits remain distinct',()=>{
 for(const [id,opts] of [['edmund',{}],['oswin',{}],['howell',{region:'saltvik'}],['alonso',{}],['beatrice',{}]]){
  const short=simulateChatter(id,6,opts),long=simulateChatter(id,40,opts);
  assert.deepEqual(long.filter(s=>s.turn<6),short);
  assert.ok(long.length>short.length+2);
  assert.ok(long.at(-1).turn>=30);
 }
 const counts=['edmund','oswin','beatrice','alonso'].map(id=>simulateChatter(id,500).length);
 assert.ok(counts[0]<counts[1]&&counts[1]<counts[2]&&counts[2]<counts[3]);
});
test('ordinary lines rotate only after fresh ordinary lines are exhausted; rare lines never force repetition',()=>{
 const lines=W.TRAVEL_NPCS.alonso.talk;
 const spoken=simulateChatter('alonso',200),ordinary=spoken.filter(x=>!lines[x.index].rare);
 assert.equal(new Set(ordinary.slice(0,lines.filter(x=>!x.rare).length).map(x=>x.index)).size,lines.filter(x=>!x.rare).length);
 const rare=spoken.filter(x=>lines[x.index].rare);
 assert.equal(new Set(rare.map(x=>x.index)).size,rare.length);
 assert.ok(rare.length>0);
});
test('Elsie named sheep have a separate ten percent optional reveal and all six names occur',()=>{
 const names=['알트하르트','프리드리히','엘레오노라','지크문트','발데마르','테오도르'];
 const counts=new Map(names.map(n=>[n,{total:0,reveal:0}]));
 let plainFriedrich=false,rareFriedrich=false;
 for(let i=0;i<60000;i++){
  const talk=D.smallTalk('elsie',[],'sheep-test|'+i);if(!talk)continue;
  const name=names.find(n=>talk.line.includes(n));if(!name)continue;
  const record=counts.get(name);record.total++;
  if(talk.line.includes('는 양 이름이에요!'))record.reveal++;
  if(name==='프리드리히'){
   if(talk.line==='프리드리히가 새로 산 주사위를 먹어버렸어요...')plainFriedrich=true;
   if(talk.line==='프리드리히가 새로 산 주사위를 먹어버렸어요... 참, 프리드리히는 양 이름이에요!')rareFriedrich=true;
  }
 }
 for(const {total,reveal} of counts.values()){
  assert.ok(total>1000);assert.ok(reveal/total>.075&&reveal/total<.125,'independent approximately ten percent reveal');
 }
 assert.ok(plainFriedrich&&rareFriedrich);
});
test('Edmund is notably less talkative; Felix includes future-world rumours and Marta has no royal ambitions',()=>{
 let edmund=0,oswin=0,felixDragon=false,martaCapital=false,tobyCapital=false;
 for(let i=0;i<3000;i++){
  const seed='character|'+i;
  if(D.smallTalk('edmund',[],seed))edmund++;
  if(D.smallTalk('oswin',[],seed))oswin++;
  if(D.smallTalk('felix',[],seed)?.line.includes('용의 뼈'))felixDragon=true;
  if(D.smallTalk('marta',[],seed)?.line.includes('왕도'))martaCapital=true;
  if(D.smallTalk('toby',[],seed)?.line.includes('왕도'))tobyCapital=true;
 }
 assert.ok(edmund<oswin/2);assert.ok(felixDragon&&tobyCapital);assert.equal(martaCapital,false);
});

test('all seven coastal residents have regional, reproducible and ongoing chatter',()=>{
 const oldRandom=Math.random;Math.random=()=>{throw Error('Dialogue must not consume gameplay RNG');};
 try{
  for(const id of Object.keys(W.SALT_NPCS)){
   const spoken=simulateChatter(id,100,{region:'saltvik',badge:W.ALL_NPCS[id].specialBadge});
   assert.ok(spoken.length>3);
   assert.ok(spoken.at(-1).turn>=90);
   assert.equal(D.smallTalk(id,[],'test',{region:'bramfield'}),null);
  }
 }finally{Math.random=oldRandom;}
});
test('Felix has exactly five Saltvik-only lines, retains shared indexes and avoids named residents',()=>{
 const local=D.saltvik.npcs.felix.chatter;
 assert.equal(local.length,5);
 const shared=new Map(),seenLocal=new Set(),seenShared=new Set(),names=/토비|마르타|에드먼드|엘시|프리드리히|로언|바트|미라|네드|헤스터|하웰|마레나/;
 for(let i=0;i<10000;i++){
  const seed='felix-region|'+i;
  const bram=D.smallTalk('felix',[],seed,{region:'bramfield'});
  if(bram){assert.ok(!local.includes(bram.line));assert.ok(!names.test(bram.line));shared.set(bram.index,bram.line);}
  const salt=D.smallTalk('felix',[],seed,{region:'saltvik'});
  if(salt){assert.ok(!names.test(salt.line));if(local.includes(salt.line))seenLocal.add(salt.line);else seenShared.add(salt.line);}
 }
 assert.equal(shared.size,13);assert.equal(seenShared.size,13);assert.equal(seenLocal.size,5);
 for(let i=0;i<2000;i++){
  const t=D.smallTalk('felix',[],'stable|'+i,{region:'saltvik'});
  if(t&&shared.has(t.index))assert.equal(t.line,shared.get(t.index));
 }
});

test('Bart only mentions the fish on the table when equipped and has rare optional fish chatter',()=>{
 const fishLines=D.saltvik.npcs.bart.chatter.filter(l=>typeof l==='object');
 const rare=fishLines.find(l=>l.rare).text,seen=new Set();let count=0,rareCount=0;
 for(let i=0;i<10000;i++){
  const seed='bart-fish|'+i;
  const without=D.smallTalk('bart',[],seed,{region:'saltvik',badge:'retry'});
  if(without)assert.ok(!fishLines.some(l=>l.text===without.line));
  const withFish=D.smallTalk('bart',[],seed,{region:'saltvik',badge:'fish'});
  if(withFish){count++;seen.add(withFish.line);if(withFish.line===rare)rareCount++;}
 }
 assert.ok(fishLines.every(l=>seen.has(l.text)));
 assert.ok(rareCount/count>.035&&rareCount/count<.065);
});

test('unique prize lines match actual badge owners and Bart representative line is most common',()=>{
 const lines=D.saltvik.npcs.bart.uniquePrizeLines,counts=new Map();
 assert.equal(D.uniquePrizeLine('howell','compass','seed'),'길을 찾는 데는 쓰지 말게.');
 assert.equal(D.uniquePrizeLine('edmund','oak','seed'),'별거 아니지만, 가져가게.');
 assert.equal(D.uniquePrizeLine('bart','compass','seed'),null);
 assert.equal(D.uniquePrizeLine('rowan','retry','seed'),null);
 for(let i=0;i<1000;i++){
  const line=D.uniquePrizeLine('bart','fish','prize|'+i);
  assert.ok(lines.includes(line));counts.set(line,(counts.get(line)||0)+1);
 }
 assert.equal(counts.size,4);
 assert.ok(counts.get('쳇, 한 놈 또 잡아야겠구먼.')>600);
});

test('all implemented NPCs accept wagers in their own voice, independent of the region and gameplay RNG',()=>{
 const w=W.fresh(),cashReplies=new Set(),diceReplies=new Set(),badgeReplies=new Set();
 // Monastery NPC dialogue is pending implementation.
 const implemented=Object.entries(W.ALL_NPCS);

 const oldRandom=Math.random;Math.random=()=>{throw Error('Wager dialogue must not consume the gameplay RNG');};
 try{
  for(const [id,n] of implemented){
   const cash={mode:'cash',stake:Math.max(5,n.min)},all=[cash,...offers.slice(1)];
   const line=D.wagerReply(w,id,player,cash,all);
   assert.ok(line.length>2,id);assert.notEqual(line,'좋아. 그 조건으로 한 판 하지.',id);
   if(id==='edmund'||id==='marcel'){
 assert.equal(line,'좋네.',id);
 cashReplies.add(line+'|'+id);
}else{
 assert.notEqual(line,'좋네.',id);
 cashReplies.add(line);
}
   if(id==='headless_horseman'){
    assert.equal(line,'......');
   }
   if(!n.cashOnly&&id!=='headless_horseman'){
    const dice=D.wagerReply(w,id,player,all[1],all);
    assert.notEqual(dice,line,id+' dice');diceReplies.add(dice);
    if(!n.specialBadge){
     const badge=D.wagerReply(w,id,player,all[2],all);
     assert.notEqual(badge,line,id+' badge');assert.notEqual(badge,dice);badgeReplies.add(badge);
    }
   }
   const later={...w,region:'saltvik',journey:{stop:'inn'}};
   assert.equal(D.wagerReply(later,id,player,cash,all),line);
   if(n.min===0)assert.notEqual(D.wagerReply(w,id,player,{mode:'cash',stake:0},all),line);
   if(n.specialBadge){
    const offer={mode:'special-badge',stake:50};
    const special=D.wagerReply(w,id,player,offer,[offer]);
    assert.notEqual(special,line);

    if(id==='gaston'){
 assert.equal(
  special,
  '내 걸작이 탐나는 모양이군! 부디 두 손으로 소중히 다뤄주게.'
 );
}else if(id==='benedict'){
 assert.equal(
  special,
  '이 십자가가 마음에 드는 모양이군. 좋네. 나를 이겨보게.'
 );
}else if(id==='cornelis'){
 assert.equal(
  special,
  '좋네. 자네가 내 계획을 무너뜨릴 수 있는지 확인해 보도록 하지.'
 );
}else if(id==='eloise'){

}else if(id==='eloise'){
 assert.equal(
  special,
  '제법 큰돈이군요. 후회 없는 경기를 하도록 하지요.'
 );
}else{
 assert.match(
  special,
  id==='beggar'?/그 반지가 마음에 드시오/:/만 점/
 );
}
   }
  }
  assert.equal(cashReplies.size,implemented.length);
  assert.equal(
    diceReplies.size,
    implemented.filter(([id,n])=>
      !n.cashOnly&&id!=='headless_horseman'
    ).length
  );
  assert.equal(
    badgeReplies.size,
    implemented.filter(([id,n])=>
      !n.cashOnly&&!n.specialBadge&&id!=='headless_horseman'
    ).length
  );
 }finally{Math.random=oldRandom;}
});
test('wager responses rotate by actual visits, preserve prior-item recovery and stay deterministic',()=>{
 const w=W.fresh(),id='lothar';
 const cash=offers[0],dice=offers[1],first=D.wagerReply(w,id,player,cash,offers);
 w.memories[id]={...W.memoryFor(w,id),meetings:1,claims:[{kind:'dice',id:'farmer',count:1,day:1}]};
 const before=JSON.stringify(w);
 const next=D.wagerReply(w,id,player,cash,offers);
 assert.notEqual(first,next);
 assert.equal(D.wagerReply(w,id,player,cash,offers),next);
 const recovery=D.wagerReply(w,id,player,dice,offers);
 assert.match(recovery,/허허/);assert.match(recovery,/농부의 주사위/);
 assert.notEqual(recovery,D.wagerReply(w,id,player,dice,[cash]));
 assert.equal(JSON.stringify(w),before);
});

test('every traveler has character-specific responses for all eleven match events and no shared polite fallback',()=>{
 const events=['aiReply','playerBust','aiBust','playerBig','aiBig','playerHot','aiHot','playerLead','aiLead','playerWin','aiWin'];
 const generic=new Set(['제법이군요!','모두 사용하셨군요!','좋은 수였어요.','좋은 눈이 나왔군요.','한 번 더 굴려 보죠.','이런, 아쉽군요.','아직 승부는 끝나지 않았지요.']);
 const oldRandom=Math.random;Math.random=()=>{throw Error('Dialogue must not consume gameplay RNG');};
 try{
  for(const id of Object.keys(W.TRAVEL_NPCS))for(const event of events)for(let i=0;i<40;i++){
   const seed=id+'|'+i,line=D.travelReaction(id,event,seed);
   assert.ok(typeof line==='string'&&line.length>1,id+' '+event);
   assert.ok(!generic.has(line),id+' '+event+' generic fallback');
   assert.equal(line,D.travelReaction(id,event,seed));
   if(['alonso','lucian'].includes(id))assert.doesNotMatch(line,/(?:요|습니다|습니까)[.!?…]?(?:$|\s)/,id+' '+event+' unexpected polite register');
   if(id==='albrecht')assert.doesNotMatch(line,/(?:네요|습니다|습니까|세요|겠어요)[.!?…]?(?:$|\s)/);
  }
  assert.equal(D.travelReaction('oswin','aiBig','a'),null);
  assert.equal(D.travelReaction('alonso','nonexistent','a'),null);
 }finally{Math.random=oldRandom;}
});
test('recovered original traveler lines appear in the correct roles; theatrical and royal variants remain optional',()=>{
 assert.equal(D.travelReaction('lothar','aiBust','a'),'이런 젠장! 하하하!');
 assert.equal(D.travelReaction('alonso','aiHot','a'),'전진하세!');
 assert.equal(D.travelReaction('albrecht','aiBig','a'),'보았소? 이것이 기사의 기백이오!');
 assert.equal(D.travelReaction('lucian','aiBust','a'),'잠깐, 지금까지 모은 점수가 전부 사라진다고?');
 assert.equal(D.travelReaction('bruno','aiWin','a'),'제가 이겨버렸군요. 죄송합니다.');
 const beatrice=new Set(),beggar=new Set();
 for(let i=0;i<500;i++){beatrice.add(D.travelReaction('beatrice','aiWin','variant|'+i));beggar.add(D.travelReaction('beggar','playerWin','variant|'+i));}
 assert.equal(beatrice.size,2);assert.equal(beggar.size,2);
 assert.ok(W.TRAVEL_NPCS.konrad.talk.some(x=>typeof x==='string'&&x.startsWith('♪')));
 assert.ok(W.TRAVEL_NPCS.adela.talk.includes('1이 잘 나오게 하는 약초 같은 건 어디에도 없다구요.'));
 assert.ok(W.TRAVEL_NPCS.lucian.talk.includes('옷을 직접 빨아본 건 이번이 처음이야.'));
 assert.ok(W.TRAVEL_NPCS.clara.talk.includes('마을의 풍경은 완벽하게 기억하는데, 가는 길은 기억이 안 나네요.'));
 assert.ok(W.TRAVEL_NPCS.albrecht.talk.some(x=>x.text==='실은 술보다 우유가 맛있소.'&&x.rare));
});
test('traveler greetings remain personal after drinks and cross-region reunions',()=>{
 for(const [id,n] of Object.entries(W.TRAVEL_NPCS)){
  const w=W.fresh();w.region='saltvik';
  for(const drinkRepeat of [false,true]){
   w.encounter={npcId:id,drink:n.preferredDrinks[0],drinkRepeat};
   const line=D.greeting(w,id,player,[]);
   assert.ok(line);
   assert.notEqual(line,'한 잔 얻어 마셨으니 한 판 더 하지.');
   assert.notEqual(line,'좋은 잔이군. 함께 앉아도 되겠나?');
  }
  w.encounter=null;
  w.memories[id]={...W.memoryFor(w,id),meetings:2,lastMeeting:{day:1,region:'bramfield',outcome:'declined'}};
  const days=Array.from({length:100},(_,i)=>i+2).filter(day=>D.flavorUnit(id+day)<.25&&(id!=='beatrice'||D.flavorUnit(id+day+'|stage')>=.30));
  assert.ok(days.length);
  w.day=days[0];const line=D.greeting(w,id,player,[]);
  assert.ok(line);
  assert.notEqual(line,'브램필드에서 만났었지요. 또 만나 반갑군요.');assert.match(line,/브램필드/);
  if(id==='alonso'||id==='lucian')assert.doesNotMatch(line,/(?:요|습니다|습니까)[.!?…]?(?:$|\s)/);
 }
});

test('Gaston uses distinct practice, cash and high-stake replies',()=>{
 const w=W.fresh(),id='gaston';

 const cases=[
  [0,'공짜로 가르침을 받겠다니, 뻔뻔한 친구로군!'],
  [20,'좋네. 마침 술값이 필요했거든.'],
  [50,'좋네. 마침 술값이 필요했거든.'],
  [60,'허허! 오늘은 제법 진지하게 굴려야겠군.'],
  [80,'허허! 오늘은 제법 진지하게 굴려야겠군.']
 ];

 for(const [stake,expected] of cases){
  const offer={mode:'cash',stake};
  assert.equal(
   D.wagerReply(w,id,player,offer,[offer]),
   expected
  );
 }
});

test('Gaston uses distinct dice, badge and unique wager replies',()=>{
 const w=W.fresh(),id='gaston';

 const cases=[
  [{mode:'dice',stake:0},
   '어디 보자. 생긴 건 제법 훌륭하군.'],
  [{mode:'badge',stake:0},
   '물건을 거는 내기는 언제나 즐겁지.'],
  [{mode:'special-badge',stake:80},
   '내 걸작이 탐나는 모양이군! 부디 두 손으로 소중히 다뤄주게.']
 ];

 for(const [offer,expected] of cases){
  assert.equal(
   D.wagerReply(w,id,player,offer,[offer]),
   expected
  );
 }
});

test('Gaston recognizes an eligible lost die without mutating history',()=>{
 const w=W.fresh(),id='gaston';

 w.memories[id]={
  ...W.memoryFor(w,id),
  claims:[
   {kind:'dice',id:'farmer',count:1,day:1}
  ]
 };

 const before=JSON.stringify({w,player,offers});

 assert.equal(
  D.wagerReply(w,id,player,offers[1],offers),
  '내 손을 떠난 작품을 다시 사들이는 취미는 없지만, 이번에는 예외로 하지.'
 );

 assert.equal(
  D.wagerReply(w,id,player,offers[1],[offers[0]]),
  '어디 보자. 생긴 건 제법 훌륭하군.'
 );

 assert.equal(
  JSON.stringify({w,player,offers}),
  before
 );
});

test('Gaston recognizes an eligible lost ordinary badge',()=>{
 const w=W.fresh(),id='gaston';

 w.memories[id]={
  ...W.memoryFor(w,id),
  claims:[
   {kind:'badge',id:'luck',count:1,day:1}
  ]
 };

 assert.equal(
  D.wagerReply(w,id,player,offers[2],offers),
  '내 손을 떠난 작품을 다시 사들이는 취미는 없지만, 이번에는 예외로 하지.'
 );

 assert.equal(
  D.wagerReply(w,id,player,offers[1],offers),
  '어디 보자. 생긴 건 제법 훌륭하군.'
 );

 const noBadge={
  ...player,
  tokens:[],
  token:null
 };

 assert.equal(
  D.wagerReply(w,id,noBadge,offers[2],offers),
  '물건을 거는 내기는 언제나 즐겁지.'
 );
});

test('Gaston preserves the original unique prize transfer line',()=>{
 assert.equal(
  D.uniquePrizeLine('gaston','rod','seed'),
  '주사위를 굴릴 때만 사용하게나. 허허!'
 );

 assert.equal(
  D.uniquePrizeLine('gaston','libra','seed'),
  null
 );
});

const GASTON_OWNED_LINE='내 작품은 잘 닦아주고 있나?';

const GASTON_RARE_LINES=new Set([
 '사람들은 조각상의 얼굴을 먼저 보지. 나는 발을 먼저 본다네. 서 있는 모습만으로도 그 사람이 어떤 삶을 살았는지 알 수 있거든.',
 '아름다운 것을 만드는 일과 아름다운 것을 알아보는 일은 전혀 다르다네. 운 좋게도 나는 둘 다 잘하지.',
 '폴의 그림을 하나 사두게. 값이 오를 거라는 이야기가 아니야. 그저 좋은 그림을 곁에 두고 살라는 말일세.',
 '대리석을 깎다 보면 아주 작은 실수 하나 때문에 며칠간의 작업을 망치기도 하지. 그렇다고 망치를 살살 휘두를 수는 없는 노릇이야.'
]);

test('Gaston ownership dialogue is unavailable without owning rod',()=>{
 for(const playerBadge of [null,'luck','rod']){
  for(let i=0;i<3000;i++){
   const talk=D.smallTalk('gaston',[],'ownership|'+i,{
    region:'valcaron',
    playerBadge,
    playerOwnedBadges:[]
   });
   assert.notEqual(talk?.line,GASTON_OWNED_LINE);
  }
 }
});

test('Gaston ownership dialogue is available regardless of equipped badge',()=>{
 for(const playerBadge of [null,'luck','rod']){
  let found=false;
  for(let i=0;i<3000;i++){
   const talk=D.smallTalk('gaston',[],'ownership|'+i,{
    region:'valcaron',
    playerBadge,
    playerOwnedBadges:['rod']
   });
   if(talk?.line===GASTON_OWNED_LINE)found=true;
  }
  assert.ok(found);
 }
});

test('Gaston chatter has approximately sixty percent base probability',()=>{
 let count=0;
 const total=20000;

 for(let i=0;i<total;i++){
  if(D.smallTalk('gaston',[],'gaston-frequency|'+i,{
   region:'valcaron'
  }))count++;
 }

 const rate=count/total;
 assert.ok(rate>.57&&rate<.63,'Observed rate: '+rate);
});

test('Gaston chatter respects minimum gap and maximum silence',()=>{
 const spoken=simulateChatter('gaston',500,{
  region:'valcaron',
  playerOwnedBadges:['rod']
 });

 assert.ok(spoken.length>100);

 for(let i=1;i<spoken.length;i++){
  const gap=spoken[i].turn-spoken[i-1].turn;
  assert.ok(gap>=2&&gap<=5);
 }
});

test('Gaston uses a shared ten percent rare dialogue probability',()=>{
 let spoken=0,rare=0;
 const found=new Set();

 for(let i=0;i<30000;i++){
  const talk=D.smallTalk('gaston',[],'gaston-rare|'+i,{
   region:'valcaron'
  });

  if(!talk)continue;
  spoken++;

  if(GASTON_RARE_LINES.has(talk.line)){
   rare++;
   found.add(talk.line);
  }
 }

 const rate=rare/spoken;
 assert.equal(found.size,4);
 assert.ok(rate>.085&&rate<.115,'Observed rare rate: '+rate);
});

test('Gaston exhausts fresh ordinary lines and never repeats rare lines',()=>{
 for(const playerOwnedBadges of [[],['rod']]){
  const spoken=simulateChatter('gaston',1000,{
   region:'valcaron',
   playerOwnedBadges
  });

  const ordinary=spoken.filter(x=>!GASTON_RARE_LINES.has(x.line));
  const rare=spoken.filter(x=>GASTON_RARE_LINES.has(x.line));
  const expectedOrdinary=playerOwnedBadges.length?17:16;

  assert.equal(
   new Set(ordinary.slice(0,expectedOrdinary).map(x=>x.index)).size,
   expectedOrdinary
  );

  assert.equal(new Set(ordinary.map(x=>x.index)).size,expectedOrdinary);
  assert.equal(rare.length,4);
  assert.equal(new Set(rare.map(x=>x.index)).size,4);

  assert.equal(
   spoken.some(x=>x.line===GASTON_OWNED_LINE),
   playerOwnedBadges.includes('rod')
  );
 }
});

const PAUL_RARE_LINES=new Set([
 '같은 나무를 열 번 그렸네. 열 번 모두 다른 나무였어.',
 '그림을 왜 그리냐고? 그런 걸 생각하면서 그린 적은 없네.',
 '한동안 바다를 그리고 싶었네. 막상 바다에 가면 다른 것이 그리고 싶어질지도 모르지.',
 '그림을 그리지 않는 날에는 그림을 그릴 생각을 하네.',
 '어떤 사람이 내 그림을 보고 슬프다고 하더군. 나는 그날 기분이 좋았는데.'
]);

test('Paul uses distinct practice, cash and high-stake replies',()=>{
 const w=W.fresh();

 const cases=[
  [0,'그러지.'],
  [5,'그 정도면 괜찮겠군.'],
  [10,'그 정도면 괜찮겠군.'],
  [15,'물감을 꽤 많이 살 수 있겠어.']
 ];

 for(const [stake,expected] of cases){
  const offer={mode:'cash',stake};

  assert.equal(
   D.wagerReply(w,'paul',player,offer,[offer]),
   expected
  );
 }
});

test('Paul uses distinct item wager and recovery dialogue',()=>{
 const w=W.fresh();

 assert.equal(
  D.wagerReply(w,'paul',player,offers[1],offers),
  '주사위는 여섯 개면 충분한데.'
 );

 assert.equal(
  D.wagerReply(w,'paul',player,offers[2],offers),
  '별로 쓸 일은 없겠지만.'
 );

 w.memories.paul={
  ...W.memoryFor(w,'paul'),
  claims:[
   {kind:'dice',id:'farmer',count:1,day:1}
  ]
 };

 const before=JSON.stringify(w);

 assert.equal(
  D.wagerReply(w,'paul',player,offers[1],offers),
  '아, 그 물건 말인가.'
 );

 assert.equal(JSON.stringify(w),before);
});

test('Paul has fourteen percent base chatter and ten percent rare group probability',()=>{
 let spoken=0,rare=0;
 const total=60000;
 const found=new Set();

 for(let i=0;i<total;i++){
  const talk=D.smallTalk('paul',[],'paul-frequency|'+i,{
   region:'valcaron'
  });

  if(!talk)continue;
  spoken++;

  if(PAUL_RARE_LINES.has(talk.line)){
   rare++;
   found.add(talk.line);
  }
 }

 const rate=spoken/total;
 const rareRate=rare/spoken;

 assert.ok(rate>.125&&rate<.155,'Base rate: '+rate);
 assert.ok(rareRate>.08&&rareRate<.12,'Rare rate: '+rareRate);
 assert.equal(found.size,5);
});

test('Paul respects quiet intervals and exhausts all twenty-four chatter lines',()=>{
 const spoken=simulateChatter('paul',2000,{
  region:'valcaron'
 });

 for(let i=1;i<spoken.length;i++){
  const gap=spoken[i].turn-spoken[i-1].turn;
  assert.ok(gap>=4&&gap<=10);
 }

 const ordinary=spoken.filter(x=>!PAUL_RARE_LINES.has(x.line));
 const rare=spoken.filter(x=>PAUL_RARE_LINES.has(x.line));

 assert.equal(
  new Set(ordinary.slice(0,19).map(x=>x.index)).size,
  19
 );

 assert.equal(new Set(ordinary.map(x=>x.index)).size,19);
 assert.equal(rare.length,5);
 assert.equal(new Set(rare.map(x=>x.index)).size,5);
 assert.equal(new Set(spoken.map(x=>x.index)).size,24);

 const gaston=simulateChatter('gaston',2000,{
  region:'valcaron'
 });

 assert.ok(spoken.length<gaston.length);
});

const MARCEL_RARE_LINES=new Set([
 '그림은 그대로인데 그걸 그린 녀석들은 하나같이 늙어가는군.',
 '예전에는 그림을 찾아가는 손님보다 맡기고 가는 손님이 많았네. 지금도 별반 다르지 않지만.',
 '그림을 그리겠다고 떠난 친구가 있었네. 돌아오면 걸어달라던 그림이 있었는데, 아직 돌아오지 않았지.',
 '그림에 대해서는 잘 모르네. 그래도 벽이 텅 비어 있는 것보다는 낫지 않나?',
 '저 그림은 화가가 다시 찾아갈 때까지 걸어두기로 했네. 벌써 십 년도 더 된 이야기야.'
]);

test('Marcel uses distinct practice, cash and high-stake replies',()=>{
 const w=W.fresh();

 const cases=[
  [0,'돈을 걸지 않아도 파클은 파클이지.'],
  [10,'좋네.'],
  [20,'좋네.'],
  [25,'좋네.'],
  [30,'돈은 남겨두게. 내일도 술을 마셔야 할 것 아닌가.']
 ];

 for(const [stake,expected] of cases){
  const offer={mode:'cash',stake};

  assert.equal(
   D.wagerReply(w,'marcel',player,offer,[offer]),
   expected
  );
 }
});

test('Marcel uses distinct item wager and recovery dialogue',()=>{
 const w=W.fresh();

 assert.equal(
  D.wagerReply(w,'marcel',player,offers[1],offers),
  '제법 괜찮은 물건이군.'
 );

 assert.equal(
  D.wagerReply(w,'marcel',player,offers[2],offers),
  '가게에 장식품이 더 필요하지는 않지만 말이야.'
 );

 w.memories.marcel={
  ...W.memoryFor(w,'marcel'),
  claims:[
   {kind:'dice',id:'farmer',count:1,day:1}
  ]
 };

 const before=JSON.stringify(w);

 assert.equal(
  D.wagerReply(w,'marcel',player,offers[1],offers),
  '그리 아까웠나? 좋네.'
 );

 assert.equal(JSON.stringify(w),before);
});

test('Marcel has forty-two percent base chatter and ten percent rare group probability',()=>{
 let spoken=0,rare=0;
 const total=60000;
 const found=new Set();

 for(let i=0;i<total;i++){
  const talk=D.smallTalk('marcel',[],'marcel-frequency|'+i,{
   region:'valcaron'
  });

  if(!talk)continue;
  spoken++;

  if(MARCEL_RARE_LINES.has(talk.line)){
   rare++;
   found.add(talk.line);
  }
 }

 const rate=spoken/total;
 const rareRate=rare/spoken;

 assert.ok(rate>.40&&rate<.44,'Base rate: '+rate);
 assert.ok(rareRate>.085&&rareRate<.115,'Rare rate: '+rareRate);
 assert.equal(found.size,5);
});

test('Marcel respects chatter intervals and exhausts all twenty-seven chatter lines',()=>{
 const spoken=simulateChatter('marcel',2000,{
  region:'valcaron'
 });

 for(let i=1;i<spoken.length;i++){
  const gap=spoken[i].turn-spoken[i-1].turn;
  assert.ok(gap>=3&&gap<=7);
 }

 const ordinary=spoken.filter(x=>!MARCEL_RARE_LINES.has(x.line));
 const rare=spoken.filter(x=>MARCEL_RARE_LINES.has(x.line));

 assert.equal(
  new Set(ordinary.slice(0,22).map(x=>x.index)).size,
  22
 );

 assert.equal(new Set(ordinary.map(x=>x.index)).size,22);
 assert.equal(rare.length,5);
 assert.equal(new Set(rare.map(x=>x.index)).size,5);
 assert.equal(new Set(spoken.map(x=>x.index)).size,27);

 const lines=new Set(spoken.map(x=>x.line));

 assert.ok(lines.has(
  '클라라를 만나거든 얼굴 좀 비추라고 전해주게. 외상값도 남아 있으니.'
 ));

 assert.ok(lines.has(
  '클라라라는 녀석을 알고 있나? 집에 돌아오는 길을 까먹은 건 아닌지......'
 ));

 assert.ok(lines.has(
  '손님이든 주사위든 붙잡아둘 때와 보내줄 때를 알아야 하는 법이지.'
 ));

 const gaston=simulateChatter('gaston',2000,{
  region:'valcaron'
 });

 const paul=simulateChatter('paul',2000,{
  region:'valcaron'
 });

 assert.ok(spoken.length<gaston.length);
 assert.ok(spoken.length>paul.length);
});

const COLETTE_RARE_LINES=new Set([
 '빵은 아무리 잘 만들어도 오래 남지 않잖아요. 저는 그게 좋아요. 내일 또 만들면 되니까.',
 '어렸을 때는 아버지가 만든 빵이 세상에서 가장 맛있는 줄 알았어요. 지금은 제가 만든 빵이 조금 더 맛있는 것 같아요.',
 '가끔 빵을 사 가신 분이 다음 날 또 오시면 기분이 좋아요. 어제 드린 빵이 맛있었다는 뜻이잖아요.',
 '새벽에 빵을 구우면서 창밖을 보면 하나둘 집에 불이 켜져요. 그걸 보는 게 좋아요.',
 '화가분들은 그림에 이름을 남기시잖아요. 빵에도 이름을 남길 수 있으면 재미있겠어요.',
 '언젠가 제가 구운 빵을 먹고 자란 아이가 자기 아이를 데리고 빵집에 오면 좋겠어요.'
]);

test('Colette uses distinct practice, cash and high-stake replies',()=>{
 const w=W.fresh();

 const cases=[
  [0,'돈을 걸지 않는 것도 좋아요!'],
  [5,'그 정도라면 괜찮겠네요.'],
  [10,'그 정도라면 괜찮겠네요.'],
  [15,'그 돈이면 빵을 몇 개나 살 수 있는지 아세요?']
 ];

 for(const [stake,expected] of cases){
  const offer={mode:'cash',stake};

  assert.equal(
   D.wagerReply(w,'colette',player,offer,[offer]),
   expected
  );
 }
});

test('Colette uses distinct item wager and recovery dialogue',()=>{
 const w=W.fresh();

 assert.equal(
  D.wagerReply(w,'colette',player,offers[1],offers),
  '예쁘네요! 제가 이기면 꼭 써봐야겠어요.'
 );

 assert.equal(
  D.wagerReply(w,'colette',player,offers[2],offers),
  '이런 물건도 파클에 쓰는군요.'
 );

 w.memories.colette={
  ...W.memoryFor(w,'colette'),
  claims:[
   {kind:'dice',id:'farmer',count:1,day:1}
  ]
 };

 const before=JSON.stringify(w);

 assert.equal(
  D.wagerReply(w,'colette',player,offers[1],offers),
  '그렇게 소중한 물건이었어요? 좋아요.'
 );

 assert.equal(JSON.stringify(w),before);
});

test('Colette has fifty-five percent base chatter and ten percent rare group probability',()=>{
 let spoken=0,rare=0;
 const total=60000;
 const found=new Set();

 for(let i=0;i<total;i++){
  const talk=D.smallTalk('colette',[],'colette-frequency|'+i,{
   region:'valcaron'
  });

  if(!talk)continue;
  spoken++;

  if(COLETTE_RARE_LINES.has(talk.line)){
   rare++;
   found.add(talk.line);
  }
 }

 const rate=spoken/total;
 const rareRate=rare/spoken;

 assert.ok(rate>.53&&rate<.57,'Base rate: '+rate);
 assert.ok(rareRate>.085&&rareRate<.115,'Rare rate: '+rareRate);
 assert.equal(found.size,6);
});

test('Colette respects chatter intervals and exhausts all forty chatter lines',()=>{
 const spoken=simulateChatter('colette',2000,{
  region:'valcaron'
 });

 for(let i=1;i<spoken.length;i++){
  const gap=spoken[i].turn-spoken[i-1].turn;
  assert.ok(gap>=3&&gap<=6);
 }

 const ordinary=spoken.filter(x=>!COLETTE_RARE_LINES.has(x.line));
 const rare=spoken.filter(x=>COLETTE_RARE_LINES.has(x.line));

 assert.equal(
  new Set(ordinary.slice(0,34).map(x=>x.index)).size,
  34
 );

 assert.equal(new Set(ordinary.map(x=>x.index)).size,34);
 assert.equal(rare.length,6);
 assert.equal(new Set(rare.map(x=>x.index)).size,6);
 assert.equal(new Set(spoken.map(x=>x.index)).size,40);

 const lines=new Set(spoken.map(x=>x.line));

 const additions=[
  // 왕자님 관련: 51~53
  '왕자님을 본 적 있으세요? 정말 그렇게 잘생기셨나요?',
  '왕자님도 파클을 하실까요? 제가 이기면 무례한 일이 되려나요?',
  '왕자님께서 빵을 주문하시면 가장 예쁘게 구워진 것으로 드릴 거예요. 가격은 똑같이 받을 거지만요.',

  // 바스티앙 관련: 54~59
  '바스티앙은 인형을 만들 때는 손재주가 좋은데, 빵을 자를 때는 왜 그렇게 서투른지 모르겠어요.',
  '바스티앙에게 빵을 하나 더 넣어줬어요. 어차피 팔고 남은 거니까요!',
  '바스티앙이 만든 인형 중에는 제가 가장 좋아하는 게 있어요. 아직 팔리지 않았으면 좋겠는데.',
  '바스티앙은 제가 왕자님 이야기를 하면 꼭 다른 이야기를 꺼내더라고요.',
  '바스티앙은 제가 보기엔 가끔 저보다 어린애 같아요.',
  '바스티앙이요? 오늘은 아직 빵을 사러 오지 않았는데...... 아, 만나시면 빵집에 들르라고 해주세요!',

  // 제빵 관련: 60~64
  '바게트에는 절대로 칼을 대지 마세요!',
  '갓 구운 빵에 버터를 바르기 전에 한 입만 그냥 드셔보세요!',
  '빵 껍질을 남기시는 분들을 보면 조금 속상해요. 거기가 가장 맛있는데.',
  '아버지는 반죽을 보면 날씨를 알 수 있다고 하세요. 저는 그냥 창밖을 봐요.',
  '가스통 아저씨가 빵은 모양도 중요하다고 하셨는데, 빵은 먹는 거라고요!'
 ];

 for(const line of additions){
  assert.ok(lines.has(line),'Missing chatter: '+line);
 }

 const gaston=simulateChatter('gaston',2000,{
  region:'valcaron'
 });

 const marcel=simulateChatter('marcel',2000,{
  region:'valcaron'
 });

 assert.ok(spoken.length<gaston.length);
 assert.ok(spoken.length>marcel.length);
});

const BASTIEN_RARE_LINES=new Set([
 '인형을 만들 때는 그 인형을 가지고 놀 아이의 얼굴을 상상해요. 아직 누군지도 모르는데 말이에요.',
 '어릴 때 가지고 놀던 인형을 다시 만들어봤어요. 분명히 똑같이 만들었는데, 그때만큼 좋아 보이지는 않더라고요.',
 '나무를 깎다 보면 처음에 만들려던 것과 전혀 다른 것이 나올 때가 있어요. 가끔은 그게 더 마음에 들어요.',
 '인형은 늙지 않잖아요. 어렸을 때 가지고 놀던 인형을 어른이 되어서도 간직하는 사람이 있을까요?',
 '제가 만든 인형을 보고 누군가 웃어준다면, 그걸로 충분할 것 같아요.'
]);

test('Bastien uses distinct practice, cash and high-stake replies',()=>{
 const w=W.fresh();

 const cases=[
  [0,'연습이라면 부담 없이 할 수 있겠네요.'],
  [5,'네, 그 정도라면......'],
  [10,'네, 그 정도라면......'],
  [15,'네, 그 정도라면......'],
  [20,'이렇게 많이 걸어도 괜찮으시겠어요?']
 ];

 for(const [stake,expected] of cases){
  const offer={mode:'cash',stake};

  assert.equal(
   D.wagerReply(w,'bastien',player,offer,[offer]),
   expected
  );
 }
});

test('Bastien uses distinct item wager and recovery dialogue',()=>{
 const w=W.fresh();

 assert.equal(
  D.wagerReply(w,'bastien',player,offers[1],offers),
  '잠깐 살펴봐도 될까요? 깎은 솜씨가 좋네요.'
 );

 assert.equal(
  D.wagerReply(w,'bastien',player,offers[2],offers),
  '이런 것도 걸 수 있군요.'
 );

 w.memories.bastien={
  ...W.memoryFor(w,'bastien'),
  claims:[
   {kind:'dice',id:'farmer',count:1,day:1}
  ]
 };

 const before=JSON.stringify(w);

 assert.equal(
  D.wagerReply(w,'bastien',player,offers[1],offers),
  '아, 돌려받고 싶으신 거군요. 알겠어요.'
 );

 assert.equal(JSON.stringify(w),before);
});

test('Bastien has twenty-five percent base chatter and ten percent rare group probability',()=>{
 let spoken=0,rare=0;
 const total=60000;
 const found=new Set();

 for(let i=0;i<total;i++){
  const talk=D.smallTalk('bastien',[],'bastien-frequency|'+i,{
   region:'valcaron'
  });

  if(!talk)continue;
  spoken++;

  if(BASTIEN_RARE_LINES.has(talk.line)){
   rare++;
   found.add(talk.line);
  }
 }

 const rate=spoken/total;
 const rareRate=rare/spoken;

 assert.ok(rate>.23&&rate<.27,'Base rate: '+rate);
 assert.ok(rareRate>.085&&rareRate<.115,'Rare rate: '+rareRate);
 assert.equal(found.size,5);
});

test('Bastien respects chatter intervals and exhausts all thirty chatter lines',()=>{
 const spoken=simulateChatter('bastien',2000,{
  region:'valcaron'
 });

 for(let i=1;i<spoken.length;i++){
  const gap=spoken[i].turn-spoken[i-1].turn;
  assert.ok(gap>=4&&gap<=9);
 }

 const ordinary=spoken.filter(x=>!BASTIEN_RARE_LINES.has(x.line));
 const rare=spoken.filter(x=>BASTIEN_RARE_LINES.has(x.line));

 assert.equal(
  new Set(ordinary.slice(0,25).map(x=>x.index)).size,
  25
 );

 assert.equal(new Set(ordinary.map(x=>x.index)).size,25);
 assert.equal(rare.length,5);
 assert.equal(new Set(rare.map(x=>x.index)).size,5);
 assert.equal(new Set(spoken.map(x=>x.index)).size,30);

 const lines=new Set(spoken.map(x=>x.line));

 const coletteLines=[
  '코레트가 좋아하는 인형이 하나 있는데, 아직 팔지 않고 있어요.',
  '빵은 매일 사 먹어도 질리지 않더라고요. 특히 그 빵집의 빵은요.',
  '왕자님도 인형을 만들 줄 아실까요? 아마 모르시겠죠?',
  '코레트는 제가 만든 인형의 볼이 너무 통통하다고 하는데, 분명히 똑같이 만들었거든요.',
  '코레트에게 인형을 하나 선물하려고요. 생일은 아직 멀었지만요.',
  '오늘은 빵을 사러 두 번이나 갔어요. 첫 번째에 산 빵이 작았거든요. 정말이에요.',
  '코레트 앞에서는 이상하게 평소보다 말이 잘 안 나와요.',
  '코레트가 바게트는 손으로 뜯어 먹는 거라고 했어요. 그 뒤로는 그렇게 먹고 있어요.'
 ];

 for(const line of coletteLines){
  assert.ok(lines.has(line),'Missing chatter: '+line);
 }

 const marcel=simulateChatter('marcel',2000,{
  region:'valcaron'
 });

 const paul=simulateChatter('paul',2000,{
  region:'valcaron'
 });

 assert.ok(spoken.length<marcel.length);
 assert.ok(spoken.length>paul.length);
});

const REMI_RARE_LINES=new Set([
 '오늘은 아무 일도 일어나지 않았네. 경비병에게는 그보다 좋은 하루가 없지.',
 '성문을 나가는 사람보다 돌아오는 사람의 얼굴을 보는 게 더 좋더군.',
 '어린 시절에는 성벽 너머가 궁금했네. 지금은 성벽 안에 있는 것들이 더 소중해.',
 '사람들은 경비병이 검을 잘 써야 한다고 생각하지. 검을 뽑지 않고 일을 해결하는 게 더 어려운데 말이야.',
 '새벽에 교대를 마치고 내려오면 빵 냄새가 나기 시작하네. 그때가 되면 내가 지킨 도시가 깨어나는 기분이 들어.'
]);

test('Remi uses distinct practice, cash and high-stake replies',()=>{
 const w=W.fresh();

 const cases=[
  [0,'돈을 걸지 않아도 이기는 건 즐겁지!'],
  [5,'좋네! 굴려보자고.'],
  [10,'좋네! 굴려보자고.'],
  [15,'좋네! 굴려보자고.'],
  [20,'허허! 경비병의 봉급을 너무 높게 평가하는군.']
 ];

 for(const [stake,expected] of cases){
  const offer={mode:'cash',stake};

  assert.equal(
   D.wagerReply(w,'remi',player,offer,[offer]),
   expected
  );
 }
});

test('Remi uses distinct item wager and recovery dialogue',()=>{
 const w=W.fresh();

 assert.equal(
  D.wagerReply(w,'remi',player,offers[1],offers),
  '좋은 주사위로군. 내 손에도 한번 들어와 봤으면 좋겠는데.'
 );

 assert.equal(
  D.wagerReply(w,'remi',player,offers[2],offers),
  '이런 물건도 가지고 다니는군그래.'
 );

 w.memories.remi={
  ...W.memoryFor(w,'remi'),
  claims:[
   {kind:'dice',id:'farmer',count:1,day:1}
  ]
 };

 const before=JSON.stringify(w);

 assert.equal(
  D.wagerReply(w,'remi',player,offers[1],offers),
  '정당한 내기라면 얼마든지 환영이지.'
 );

 assert.equal(JSON.stringify(w),before);
});

test('Remi has fifty-five percent base chatter and ten percent rare group probability',()=>{
 let spoken=0,rare=0;
 const total=60000;
 const found=new Set();

 for(let i=0;i<total;i++){
  const talk=D.smallTalk('remi',[],'remi-frequency|'+i,{
   region:'valcaron'
  });

  if(!talk)continue;
  spoken++;

  if(REMI_RARE_LINES.has(talk.line)){
   rare++;
   found.add(talk.line);
  }
 }

 const rate=spoken/total;
 const rareRate=rare/spoken;

 assert.ok(rate>.53&&rate<.57,'Base rate: '+rate);
 assert.ok(rareRate>.085&&rareRate<.115,'Rare rate: '+rareRate);
 assert.equal(found.size,5);
});

test('Remi respects chatter intervals and exhausts all twenty-eight chatter lines',()=>{
 const spoken=simulateChatter('remi',2000,{
  region:'valcaron'
 });

 for(let i=1;i<spoken.length;i++){
  const gap=spoken[i].turn-spoken[i-1].turn;
  assert.ok(gap>=3&&gap<=6);
 }

 const ordinary=spoken.filter(x=>!REMI_RARE_LINES.has(x.line));
 const rare=spoken.filter(x=>REMI_RARE_LINES.has(x.line));

 assert.equal(
  new Set(ordinary.slice(0,23).map(x=>x.index)).size,
  23
 );

 assert.equal(new Set(ordinary.map(x=>x.index)).size,23);
 assert.equal(rare.length,5);
 assert.equal(new Set(rare.map(x=>x.index)).size,5);
 assert.equal(new Set(spoken.map(x=>x.index)).size,28);

 const lines=new Set(spoken.map(x=>x.line));

 const additions=[
  '바스티앙에게 빵집에 무슨 볼일이 있느냐고 물었더니 빵을 사러 왔다더군. 양손에 이미 빵을 들고 있었는데 말이야.',
  '바스티앙 녀석에게 용기를 내라고 했네. 무슨 이야기인지도 묻지 않고 얼굴부터 빨개지더군.',
  '발카론에서 가장 오랫동안 감시받는 곳은 성문이 아니라 코레트네 빵집일지도 모르겠군. 하하!',
  '진격할 때는 망설이지 않는 법이지!'
 ];

 for(const line of additions){
  assert.ok(lines.has(line),'Missing chatter: '+line);
 }

 const gaston=simulateChatter('gaston',2000,{
  region:'valcaron'
 });

 const colette=simulateChatter('colette',2000,{
  region:'valcaron'
 });

 const marcel=simulateChatter('marcel',2000,{
  region:'valcaron'
 });

 assert.ok(spoken.length<gaston.length);
 assert.ok(spoken.length>marcel.length);

 assert.ok(
  Math.abs(spoken.length-colette.length)/colette.length<.10,
  'Remi and Colette should have similar chatter frequency'
 );
});

const ELOISE_RARE_LINES=new Set([
 '수십 년 전에 만든 주사위를 아직도 사용하는 손님이 계세요. 장인에게는 그보다 좋은 칭찬이 없지요.',
 '제가 만든 주사위 중에는 제가 한 번도 가보지 못한 지방을 여행하고 있는 것들도 있겠지요.',
 '어렸을 때는 아버지의 손이 참 거칠다고 생각했어요. 어느새 제 손도 그렇게 되었군요.',
 '주사위에 새겨진 눈은 변하지 않지만, 그것을 굴리는 사람의 마음은 매번 달라지지요.',
 '오래된 주사위의 모서리가 닳아 있는 것을 보면, 그동안 얼마나 많은 사람들이 즐거워했을지 생각하게 된답니다.',
 '언젠가 제가 만든 주사위를 보고도 그것을 만든 사람이 누구인지 아무도 모르게 되겠지요. 그래도 괜찮아요.'
]);

test('Eloise uses her own practice, cash and high stake replies',()=>{
 const w={region:'valcaron',day:1,memories:{}};
 const p={coins:200,owned:{bone:6},deck:Array(6).fill('bone'),tokens:[]};

 for(const [stake,line] of [
  [0,'주사위를 알아가는 데 돈이 필요한 것은 아니지요.'],
  [20,'적당한 판돈이군요. 시작할까요?'],
  [40,'적당한 판돈이군요. 시작할까요?'],
  [60,'제법 큰돈이군요. 후회 없는 경기를 하도록 하지요.']
 ]){
  const offer={mode:'cash',stake};
  assert.equal(D.wagerReply(w,'eloise',p,offer,[offer]),line);
 }
});

test('Eloise uses personal item wager and recovery replies',()=>{
 const w={region:'valcaron',day:1,memories:{}};
 const p={
  coins:200,
  owned:{bone:6,farmer:1},
  deck:['farmer',...Array(5).fill('bone')],
  tokens:['luck'],
  token:'luck'
 };
 const dice={mode:'dice',stake:0};
 const badge={mode:'badge',stake:0};
 const offers=[dice,badge];

 assert.equal(
  D.wagerReply(w,'eloise',p,dice,offers),
  '어디 한번 볼까요? 흥미로운 물건이군요.'
 );

 assert.equal(
  D.wagerReply(w,'eloise',p,badge,offers),
  '징표에는 주사위와는 또 다른 매력이 있지요.'
 );

 w.memories.eloise={
  ...W.memoryFor(w,'eloise'),
  claims:[{kind:'dice',id:'farmer',count:1,day:1}]
 };

 const before=JSON.stringify({w,p});

 assert.equal(
  D.wagerReply(w,'eloise',p,dice,offers),
  '물건에도 정이 드는 법이지요. 이해합니다.'
 );

 assert.equal(JSON.stringify({w,p}),before);
});

test('Eloise chatter follows her base and rare group probabilities',()=>{
 let spoken=0,rare=0;
 const found=new Set();
 const trials=60000;

 for(let i=0;i<trials;i++){
  const result=D.smallTalk(
   'eloise',[],'eloise-frequency|'+i,
   {region:'valcaron'}
  );

  if(!result)continue;
  spoken++;

  if(ELOISE_RARE_LINES.has(result.line)){
   rare++;
   found.add(result.line);
  }
 }

 assert.ok(spoken/trials>=.30);
 assert.ok(spoken/trials<=.34);
 assert.ok(rare/spoken>=.085);
 assert.ok(rare/spoken<=.115);
 assert.equal(found.size,6);
});

test('Eloise respects chatter spacing and avoids premature repetition',()=>{
 const spoken=simulateChatter(
  'eloise',2000,{region:'valcaron'}
 );

 for(let i=1;i<spoken.length;i++){
  const gap=spoken[i].turn-spoken[i-1].turn;
  assert.ok(gap>=3);
  assert.ok(gap<=8);
 }

 const ordinary=spoken.filter(
  x=>!ELOISE_RARE_LINES.has(x.line)
 );

 const rare=spoken.filter(
  x=>ELOISE_RARE_LINES.has(x.line)
 );

 assert.equal(
  new Set(ordinary.slice(0,20).map(x=>x.line)).size,
  20
 );

 assert.equal(new Set(ordinary.map(x=>x.line)).size,20);
 assert.equal(rare.length,6);
 assert.equal(new Set(rare.map(x=>x.line)).size,6);
 assert.equal(new Set(spoken.map(x=>x.line)).size,26);
});

test('Eloise shop has all eight personal shop lines',()=>{
 const expected={
  greeting:[
   '어서 오세요. 여섯 면입니다. 천천히 살펴보세요.',
   '마침 새로운 주사위를 완성했답니다. 한번 보시겠어요?'
  ],
  browse:[
   '마음에 드는 주사위가 있으신가요?',
   '꼭 오늘 고르실 필요는 없답니다.'
  ],
  purchase:[
   '좋은 선택이군요. 오래 사용해 주세요.',
   '그 주사위와 즐거운 시간을 보내시기를 바라요.',
   '다음에 오시면 어떻게 굴러갔는지 들려주세요.'
  ],
  sell:[
   '잘 사용하셨군요. 손에 쥐어보면 알 수 있답니다.'
  ]
 };

 for(const [kind,lines] of Object.entries(expected)){
  const found=new Set();

  for(let day=1;day<=500;day++){
   const w={
    region:'valcaron',
    day,
    slot:1,
    stock:{bone:6}
   };

   const line=D.shopLine(w,kind);
   assert.ok(lines.includes(line),kind+': '+line);
   found.add(line);
  }

  assert.equal(found.size,lines.length,kind);
 }
});

test('Eloise shop dialogue is deterministic and does not mutate world state',()=>{
 const w={
  region:'valcaron',
  day:12,
  slot:1,
  stock:{bone:6,marble:2}
 };

 const p={coins:200,owned:{bone:6},tokens:[]};
 const before=JSON.stringify({w,p});

 assert.equal(
  D.shopGreeting(w,p),
  D.shopLine(w,'greeting')
 );

 for(const kind of ['greeting','browse','purchase','sell']){
  assert.equal(
   D.shopLine(w,kind),
   D.shopLine(w,kind)
  );
 }

 assert.equal(JSON.stringify({w,p}),before);
});

test('Eloise has personal Libra challenge and transfer dialogue',()=>{
 const w={region:'valcaron',day:1,memories:{}};
 const p={coins:200,owned:{bone:6},deck:Array(6).fill('bone'),tokens:[]};
 const offer={mode:'special-badge',stake:80};

 assert.equal(
  D.wagerReply(w,'eloise',p,offer,[offer]),
  '제법 큰돈이군요. 후회 없는 경기를 하도록 하지요.'
 );

 assert.equal(
  D.uniquePrizeLine('eloise','libra','test'),
  '어느 쪽으로 기울게 할지는 이제 그대의 몫이지요.'
 );

 assert.equal(D.uniquePrizeLine('eloise','rod','test'),null);
 assert.equal(D.uniquePrizeLine('eloise','luck','test'),null);
});

test('Eloise has distinct reactions for her own and the player Libra',()=>{
 assert.equal(
  D.portReaction('eloise','libraSuppress'),
  '이번에는 주사위에만 의지해 보도록 하지요.'
 );

 assert.equal(
  D.portReaction('eloise','libraPlayer'),
  '그 징표를 가지고 오셨군요. 공평한 경기가 되겠어요.'
 );

 assert.equal(D.portReaction('gaston','libraSuppress'),null);
 assert.equal(D.portReaction('gaston','libraPlayer'),null);
});

test('Valcaron dialogue simulation across realistic match lengths',()=>{
 const configs=[
  ['gaston',2,5,GASTON_RARE_LINES],
  ['colette',3,6,COLETTE_RARE_LINES],
  ['remi',3,6,REMI_RARE_LINES],
  ['marcel',3,7,MARCEL_RARE_LINES],
  ['eloise',3,8,ELOISE_RARE_LINES],
  ['bastien',4,9,BASTIEN_RARE_LINES],
  ['paul',4,10,PAUL_RARE_LINES]
 ];

 const lengths=[5,10,20,40];
 const trials=1000;
 const rows=[];
 const averages={};

 const oldRandom=Math.random;
 Math.random=()=>{
  throw Error('Dialogue must not consume gameplay RNG');
 };

 try{
  for(const [id,minGap,maxGap,rareLines] of configs){
   averages[id]={};

   for(const length of lengths){
    let total=0;
    let totalRare=0;
    let totalUnique=0;
    let silentMatches=0;
    let rareMatches=0;
    let gapSum=0;
    let gapCount=0;
    let repeated=0;

    for(let match=0;match<trials;match++){
     const used=[];
     const spoken=[];
     const seenRare=new Set();
     let lastTurn=null;

     for(let turn=0;turn<length;turn++){
      const result=D.smallTalk(
       id,
       used,
       'valcaron-sim|'+id+'|'+match+'|'+turn,
       {
        region:'valcaron',
        playerOwnedBadges:[],
        turn,
        lastTurn
       }
      );

      if(!result)continue;

      if(lastTurn!==null){
       const gap=turn-lastTurn;

       assert.ok(gap>=minGap,id+' minimum gap');
       assert.ok(gap<=maxGap,id+' maximum gap');

       gapSum+=gap;
       gapCount++;

       assert.notEqual(
        result.index,
        spoken.at(-1).index,
        id+' immediate repetition'
       );
      }

      if(rareLines.has(result.line)){
       assert.ok(
        !seenRare.has(result.line),
        id+' repeated rare line'
       );

       seenRare.add(result.line);
       totalRare++;
      }

      const previous=used.indexOf(result.index);

      if(previous!==-1){
       used.splice(previous,1);
       repeated++;
      }

      used.push(result.index);
      spoken.push(result);
      lastTurn=turn;
     }

     total+=spoken.length;
     totalUnique+=new Set(
      spoken.map(x=>x.index)
     ).size;

     if(!spoken.length)silentMatches++;
     if(seenRare.size)rareMatches++;
    }

    averages[id][length]=total/trials;

    rows.push({
     npc:id,
     turns:length,
     avgTalk:(total/trials).toFixed(2),
     avgUnique:(totalUnique/trials).toFixed(2),
     avgGap:gapCount
      ?(gapSum/gapCount).toFixed(2)
      :'-',
     silentPct:(silentMatches/trials*100).toFixed(1),
     rarePct:total
      ?(totalRare/total*100).toFixed(1)
      :'0.0',
     rareMatchPct:(rareMatches/trials*100).toFixed(1),
     repeatPct:total
      ?(repeated/total*100).toFixed(2)
      :'0.00'
    });
   }

   for(let i=1;i<lengths.length;i++){
    assert.ok(
     averages[id][lengths[i]]>
     averages[id][lengths[i-1]],
     id+' longer matches should contain more chatter'
    );
   }
  }

  const a=Object.fromEntries(
   configs.map(([id])=>[id,averages[id][40]])
  );

  assert.ok(a.gaston>a.colette);
  assert.ok(a.gaston>a.remi);
  assert.ok(a.colette>a.marcel);
  assert.ok(a.remi>a.marcel);
  assert.ok(a.marcel>a.eloise);
  assert.ok(a.eloise>a.bastien);
  assert.ok(a.bastien>a.paul);

  assert.ok(
   Math.abs(a.colette-a.remi)/a.colette<.10,
   'Colette and Remi should have similar frequency'
  );

  console.log('\n=== VALCARON DIALOGUE SIMULATION ===');
  console.table(rows);

 }finally{
  Math.random=oldRandom;
 }
});

// Aureliuskloster dialogue regression tests
const AURELIUS_DIALOGUE_CASES={
 "otto": {
  "first": "농장에 손님이라니. 포도주 한잔하겠나?",
  "familiar": "오, 또 왔군. 편하게 앉게나.",
  "away": "오랜만이군. 그동안 어디를 다녀왔나?",
  "won": "지난번엔 내가 좀 땄었지? 허허.",
  "lost": "지난번에 자네한테 얼마를 잃었더라?",
  "drink": "고맙네. 술통 옆에 살면서도 얻어 마시는 술이 좋더군.",
  "reunion": "또 한 판 하려고 왔나? 나는 좋지.",
  "wagers": {
   "practice": "돈을 걸지 않아도 재미는 있지.",
   "cash": "그 정도면 적당하겠군.",
   "high": "제법 많이 거는군. 뭐, 좋네.",
   "dice": "주사위가 탐나는 모양이군?",
   "dice-all": "전부 말인가? 허허, 빈손으로 돌아갈 수도 있겠군.",
   "badge": "그래, 한번 걸어보지.",
   "takeback": "그 물건이 그리 마음에 들었나?"
  },
  "reactions": {
   "matchStart": "자, 어디 한번 굴려볼까.",
   "aiReroll": "한 번쯤 더 굴려도 되겠지.",
   "aiBank": "이 정도면 됐네.",
   "aiBig": "허허, 오늘은 주사위 농사가 잘되는군.",
   "aiHot": "어라, 전부 썼군.",
   "aiBust": "이런, 욕심을 좀 부렸나 보군.",
   "playerBig": "자네는 주사위를 참 잘 굴리는군.",
   "aiLead": "어느새 내가 앞서고 있군.",
   "aiReply": "마지막이라니, 한번 잘 굴려봐야겠군.",
   "aiWin": "허허, 오늘 술값은 벌었군.",
   "playerWin": "자네가 가져가게. 다음에 따면 되지."
  },
  "talk": [
   "급한 일인가? 아니면 앉아서 이야기하지.",
   "일도 끝났고 술도 있으니, 더 바랄 게 있나?",
   "아침에 일어나서 해가 질 때까지 일하면 하루가 참 짧아.",
   "나이가 드니 앉아 있는 게 점점 좋아지는군.",
   "낮잠은 짧게 자는 것보다 길게 자는 게 좋더군.",
   "별일 없이 하루를 보내는 것도 좋은 일이지.",
   "장부를 보고 있으면 어찌나 잠이 오는지.",
   "포도는 잘 익고, 일꾼들은 건강하고. 별일 없지.",
   "우리 농장에선 다들 알아서 잘 일한다네.",
   "원래 술을 보관하는 곳인데, 다들 여기서 마시더군.",
   "마지막으로 나가는 사람이 불을 끄면 된다네.",
   "못 쓰는 포도는 프리츠와 트라우베가 나서서 처리해 준다네. 매우 좋은 친구들이야.",
   "프리츠는 포도송이만 봐도 어느 밭에서 자란 건지 안다더군.",
   "트라우베는 술을 만드는 양만큼 마시는 것 같아.",
   "쿤츠 녀석은 먹는 만큼 일을 하니 다행이지.",
   "토마스 양반은 기도를 하고, 나는 장부를 쓰지. 저녁엔 둘 다 술을 마시고.",
   "남쪽에 도적단이 자리 잡았다고 하더군. 자네도 조심하게.",
   "기도는 수도사 양반들이 잘하니까.",
   "수도원에서 일한다고 다들 신앙심이 깊은 건 아니야. 나만 봐도 그렇지.",
   "왕도에서도 우리 농장의 포도주를 마신다더군. 정작 나는 왕도에 가본 적도 없는데 말이야.",
   "발카론 사람들은 그림을 그리면서도 포도주를 마신다더군.",
   "술통 옆에서 술을 마시니 얼마나 편한가.",
   {
    "text": "신께서도 하루 일과가 끝나면 쉬시지 않겠나?",
    "rare": 0.1
   },
   {
    "text": "수도원에서 버리는 포도의 양이 줄었다고 칭찬하더군. 내가 한 일은 없는데 말이야.",
    "rare": 0.1
   },
   {
    "text": "젊었을 때는 돈을 많이 벌면 좋겠다고 생각했지. 지금은 의자가 편하면 좋겠어.",
    "rare": 0.1
   }
  ],
  "gap": 3,
  "maxSilence": 7
 },
 "fritz": {
  "first": "포도를 사러 왔나? 아니면 주사위를 굴리러 왔나?",
  "familiar": "오, 자네군. 마침 일이 끝났네.",
  "away": "그동안 포도가 제법 익었네. 자네는 어디를 다녀왔나?",
  "won": "지난번엔 자네 덕분에 술을 좀 마셨지.",
  "lost": "지난번에 가져간 내 돈은 잘 쓰고 있나?",
  "drink": "허허, 얻어 마시는 술이 제일 맛있지.",
  "reunion": "아직 주머니에 돈이 좀 남았나 보군?",
  "wagers": {
   "practice": "뭐, 손을 풀어보는 것도 좋겠지.",
   "cash": "좋아. 적당한 판돈이군.",
   "high": "오늘은 수확을 좀 기대해 봐도 되겠군.",
   "dice": "허허, 보는 눈이 있군.",
   "dice-all": "전부 걸자고? 통이 큰 친구로군.",
   "badge": "탐이 난다면 직접 따보게.",
   "takeback": "그럼 다시 자네 것이 될 수도 있겠군."
  },
  "reactions": {
   "matchStart": "자, 오늘은 얼마나 거둘 수 있을까.",
   "aiReroll": "조금만 더 거둬볼까.",
   "aiBank": "딸 수 있을 때 따두는 게 좋지.",
   "aiBig": "허허, 아주 실하게 열렸군!",
   "aiHot": "빈 가지에 포도가 또 열리는군!",
   "aiBust": "이런, 잘 익은 것까지 떨어뜨렸군.",
   "playerBig": "남의 밭에 포도가 더 잘 열리는군.",
   "aiLead": "어느새 자네보다 많이 거뒀군.",
   "aiReply": "아직 빈손으로 돌아갈 때는 아니지.",
   "aiWin": "허허, 오늘은 부수입이 좀 생겼군.",
   "playerWin": "흉년이 드는 날도 있는 법이지."
  },
  "talk": [
   "비가 올 때는 쉬고, 해가 뜨면 일하는 거지.",
   "돈이 생기면 술을 마시고, 술이 생기면 친구를 부르지.",
   "하루 종일 일만 하면 저녁이 아깝지 않나?",
   "뭐든 버리기 전에 한 번쯤 더 생각해 보는 편이네.",
   "젊을 때는 일을 끝내고도 힘이 남았는데, 요즘은 술 마실 힘만 남더군.",
   "포도는 사람보다 정직하지. 잘 돌봐주면 잘 자라거든.",
   "포도가 좀 못생겼다고 맛까지 없는 건 아니야.",
   "포도밭에선 모자 없이 하루도 버티기 힘들다네.",
   "가지를 잘라주는 것도 포도를 키우는 일이야.",
   "새들은 어찌나 잘 익은 포도만 골라 먹는지.",
   "포도 한 알을 먹어보면 수확할 때가 됐는지 알 수 있지.",
   "못 쓰는 포도라고? 허허, 세상에 못 쓰는 포도가 어디 있나.",
   "트라우베와는 서로 부족한 것을 채워주는 사이지.",
   "수도원에서는 포도의 모양도 꽤 중요하게 생각하더군. 우리야 고마운 일이지.",
   "오토가 얼마 전에 우리더러 고생이 많다고 하더군. 허허허.",
   "이 술은 수도원에 납품하는 물건이 아닐세. 그 정도만 알아두게.",
   "술을 만드는 데 꼭 예쁘게 생긴 포도가 필요한 건 아니거든.",
   "오토는 좋은 사람이야. 참 좋은 사람이지. 허허.",
   "트라우베 녀석은 술맛을 본다는 핑계로 너무 많이 마셔.",
   "토마스 수사님은 포도주를 드실 때도 참 경건하시더군.",
   "쿤츠 녀석도 제법 일손이 됐어. 아직 애송이지만.",
   "쿤츠가 자꾸 우리 둘이 무슨 일을 하느냐고 묻더군. 어린 녀석이 궁금한 것도 많지.",
   "그 녀석한테는 포도 재배만 가르쳐도 벅차다네.",
   "발카론에 가면 포도주 한 병으로 그림 한 장을 얻을 수도 있다더군.",
   "왕도에선 우리 포도주를 얼마에 팔고 있을지 궁금하군.",
   "남쪽에 사는 녀석들도 술은 참 잘 마신다더군.",
   {
    "text": "토마스 수사님께서 버려지는 포도가 줄어든 건 신의 은총이라고 하시더군. 허허, 그럼 그렇고말고.",
    "rare": 0.1
   },
   {
    "text": "쿤츠 녀석이 자기도 끼워달라기에 트라우베와 한참을 웃었지.",
    "rare": 0.1
   },
   {
    "text": "처음엔 버리기 아까워서 시작한 일이었는데 말이야. 허허.",
    "rare": 0.1
   },
   {
    "text": "오토에게 술을 한 병 선물했더니 어디서 구했느냐고 묻더군. 좋은 친구에게서 얻었다고 했지.",
    "rare": 0.1
   },
   {
    "text": "포도나무는 해마다 늙어가는데 열리는 포도는 언제나 젊단 말이지.",
    "rare": 0.1
   }
  ],
  "shop": {
   "greeting": [
    "뭐 필요한 물건이라도 있나?",
    "어서 오게. 쓸 만한 것들이 좀 있지."
   ],
   "browse": [
    "천천히 보게. 어디 도망가는 물건도 아니니.",
    "잘 찾아보면 마음에 드는 게 있을 걸세."
   ],
   "purchase": [
    "좋은 물건을 골랐군.",
    "허허, 나도 오늘 술값은 벌었네.",
    "잘 쓰게나. 아껴 쓰면 오래 쓸 수 있을 걸세."
   ],
   "sell": "어디 보자. 이 정도면 쓸 데가 있겠군."
  },
  "gap": 3,
  "maxSilence": 7
 },
 "traube": {
  "first": "처음 보는 얼굴이군! 술은 좋아하나?",
  "familiar": "오오, 자네 왔군!",
  "away": "허허허! 자네 몫의 술까지 내가 마셔버렸네!",
  "won": "지난번엔 주사위가 기가 막히게 잘 나오더군!",
  "lost": "지난번에 내가 마지막에 굴리지만 않았어도 말이지!",
  "drink": "오오! 자네는 참 좋은 사람이군!",
  "reunion": "또 굴려볼 텐가? 좋지, 좋아!",
  "wagers": {
   "practice": "돈이 없어도 주사위는 굴릴 수 있지!",
   "cash": "좋네! 어디 한번 해보자고!",
   "high": "이야, 오늘은 손에 땀이 좀 나겠군!",
   "dice": "허허! 이 녀석들을 탐내는군?",
   "dice-all": "전부?! 허허허! 좋네!",
   "badge": "그래, 그것도 재미있겠군!",
   "takeback": "아하! 자네가 그걸 찾으러 왔군!"
  },
  "reactions": {
   "matchStart": "자아! 오늘도 신나게 굴려보자고!",
   "aiReroll": "에이, 한 번 더 굴려보지 뭐!",
   "aiBank": "으음, 더 굴리고 싶은데 말이지.",
   "aiBig": "봤나? 자네도 봤지?!",
   "aiHot": "푸하하하! 또 굴릴 수 있군!",
   "aiBust": "으아아! 그냥 멈출 걸 그랬군!",
   "playerBig": "아니, 그게 그렇게 나온다고?!",
   "aiLead": "오오! 내가 앞섰어!",
   "aiReply": "제발...!!",
   "aiWin": "푸하하하! 오늘은 내가 술을 사지!",
   "playerWin": "으으... 술이나 한잔해야겠군.",
   "aiReplyRoll": [
    "한 번만! 딱 한 번만!",
    "신이시여! 이번 한 번만!",
    "으으으...!",
    "제발, 제발, 제발!"
   ],
   "aiReplyReroll": "조금만 더! 조금만 더 나오면 돼!",
   "aiReplyBust": "아아아아아!!"
  },
  "talk": [
   "술을 만드는 것도 좋지만 역시 마시는 게 더 좋지!",
   "내가 이렇게 말랐어도 먹는 양은 프리츠 못지않다네!",
   "저녁마다 술을 마시고 주사위를 굴리니 하루가 즐거워.",
   "아침에 일어나면 오늘은 술을 조금만 마셔야겠다고 생각하지.",
   "어제는 프리츠와 누가 먼저 집에 가자고 하나 기다리다가 새벽이 됐다네.",
   "웃다 보면 배가 고파지고, 배가 고프면 또 술이 생각나지!",
   "술맛을 보지 않고 어떻게 술을 만들겠나?",
   "포도주가 맛있다고? 허허허! 한잔 더 하게!",
   "이 앞치마는 빨아도 소용이 없어. 내일이면 또 이렇게 될 테니.",
   "술통마다 맛이 조금씩 다르지. 그래서 전부 맛을 봐야 한다네.",
   "술을 만드는 데는 기다리는 시간이 제법 길어. 그동안 다른 술을 마시면 되지!",
   "프리츠가 좋은 포도를 가져오면 나도 기분이 좋아진다네.",
   "프리츠가 포도를 가져오면 내가 술로 만들어주지. 얼마나 좋은 친구인가!",
   "버릴 포도라니! 포도가 들으면 섭섭해하겠군.",
   "오토가 우리더러 참 성실하다고 하더군. 푸하하하!",
   "이건 수도원에서 만든 술이 아니야. 우리가 만든 술이지!",
   "못생긴 포도로 만든 술이라고 맛까지 못생기진 않더군!",
   "프리츠는 술을 팔아야 돈이 된다고 하더군. 나도 그건 알아!",
   "프리츠는 주사위를 굴릴 때도 어찌나 이것저것 따지는지.",
   "오토가 관리인이라서 얼마나 다행인지 몰라. 허허허!",
   "토마스 수사님께서는 내가 만든 포도주를 참 좋아하신다네!",
   "쿤츠도 이제 술맛을 좀 알더군. 그래 봐야 애송이지만!",
   "쿤츠 녀석을 끼워주자고? 허허허! 자네도 농담을 잘하는군.",
   "그 녀석은 포도주 한 병을 맡기면 빈 병만 가져올 걸세.",
   "왕도에 사는 귀족들도 내가 만든 술을 마신다니, 참 신기하지 않나?",
   "남쪽 녀석들은 술맛에 대해 불평하는 법이 없더군.",
   {
    "text": "오토가 우리를 칭찬하는데 웃음을 참느라 얼마나 고생했는지 몰라!",
    "rare": 0.1
   },
   {
    "text": "토마스 수사님께서 술을 만드는 것도 신을 섬기는 일이라고 하시더군. 프리츠에게도 꼭 전해줬지!",
    "rare": 0.1
   },
   {
    "text": "쿤츠 녀석이 우리도 젊었을 때가 있지 않았느냐고 하더군. 우리가 그 녀석 나이였을 때도 그 녀석보다는 어른스러웠지!",
    "rare": 0.1
   },
   {
    "text": "프리츠가 술을 얼마나 팔았느냐고 묻기에 얼마나 마셨는지는 안다고 대답했지. 푸하하하!",
    "rare": 0.1
   },
   {
    "text": "늙어서도 프리츠와 술을 만들고 주사위를 굴릴 수 있으면 좋겠군.",
    "rare": 0.1
   }
  ],
  "gap": 2,
  "maxSilence": 6
 },
 "kunz": {
  "first": "안녕하세요! 저는 쿤츠예요. 애송이는 이름이 아니고요!",
  "familiar": "오셨어요? 오늘도 주사위 굴리실래요?",
  "away": "우와, 오랜만이에요! 어디 다녀오셨어요?",
  "won": "지난번에 제가 이긴 거 기억하시죠?",
  "lost": "어제도 혼자 주사위 굴리는 연습을 했어요!",
  "drink": "저한테요? 감사합니다!",
  "reunion": "한 판 더 해요! 아직 힘이 남았어요!",
  "wagers": {
   "practice": "좋아요! 연습은 많이 할수록 좋으니까요.",
   "cash": "좋아요! 이기면 맛있는 걸 사 먹어야지.",
   "high": "이만큼이나요? 좋아요!",
   "dice": "그 주사위는 저도 한번 써보고 싶었어요!",
   "dice-all": "전부 다요? 지면 아저씨들한테 혼나겠는데...",
   "badge": "좋아요! 저도 징표를 더 모으고 싶어요.",
   "takeback": "아, 그거요? 아직 잘 가지고 있어요!"
  },
  "reactions": {
   "matchStart": "자, 갑니다!",
   "aiReroll": "아직 주사위가 남았잖아요!",
   "aiBank": "이 정도면 잘 나온 거겠죠?",
   "aiBig": "우와! 이거 몇 점이에요?!",
   "aiHot": "어? 전부 다시 굴려도 되는 거죠?!",
   "aiBust": "어? 이게 아닌데.",
   "playerBig": "저도 그렇게 굴리고 싶어요!",
   "aiLead": "제가 앞섰어요! 이제 제가 앞선 거죠?",
   "aiReply": "아직 안 끝났어요!",
   "aiWin": "이겼다! 오늘은 저녁을 두 번 먹어야지!",
   "playerWin": "졌네요. 그래도 저녁은 먹어야죠!"
  },
  "talk": [
   "아침을 먹었는데 벌써 점심이 기다려져요.",
   "일하는 건 힘들지 않아요. 배고픈 게 힘들지.",
   "저는 이제 어른이니까 술도 마음껏 마실 수 있어요!",
   "작년에 입던 옷이 또 작아졌어요.",
   "빵은 갓 구웠을 때 먹는 게 제일 맛있어요.",
   "낮잠을 자고 일어나면 하루가 두 번 시작되는 것 같아요.",
   "저도 수염을 기르고 싶은데 아직 잘 안 자라요.",
   "포도 바구니 두 개 정도는 한꺼번에 들 수 있어요!",
   "오토 아저씨는 제가 먹는 만큼 일을 한다고 하셨어요!",
   "포도를 따다 보면 맛있어 보이는 게 자꾸 눈에 들어와요.",
   "프리츠 아저씨는 포도알만 보고도 무슨 포도인지 알아맞히세요.",
   "술통을 옮기는 건 제가 제일 잘해요!",
   "포도를 밟아서 즙을 내는 일은 꽤 재미있어요.",
   "프리츠 아저씨랑 트라우베 아저씨는 둘이서 뭘 그렇게 재미있게 하는 걸까요?",
   "저도 이제 스무 살인데 말이죠.",
   "아저씨들은 대체 몇 살부터 어른인 거예요?",
   "저한테는 맨날 포도나 따라고 하세요.",
   "두 아저씨는 제가 다가가면 하던 이야기를 멈추세요.",
   "트라우베 아저씨는 저보다 훨씬 마르셨는데 술은 저보다 많이 드세요.",
   "프리츠 아저씨가 생각 좀 하고 굴리라는데, 생각한다고 좋은 눈이 나오나요?",
   "오토 아저씨는 제가 어렸을 때부터 지금이랑 똑같이 생기셨어요.",
   "토마스 수사님은 식사 전에 기도를 하세요. 저는 빨리 끝났으면 좋겠어요.",
   "수사님께서 저도 언젠가는 철이 들 거라고 하셨어요. 이미 들었는데.",
   "오토 아저씨한테는 열쇠가 참 많아요. 전부 어디에 쓰는 건지 궁금해요.",
   "왕도에 가면 빵집이 몇 개나 있을까요?",
   "발카론에는 돌로 사람을 만드는 아저씨가 있다면서요?",
   "남쪽에는 무서운 사람들이 산대요. 혼자 가지 말라고 하셨어요.",
   "수도원에서는 밥을 얼마나 많이 주나요?",
   {
    "text": "프리츠 아저씨랑 트라우베 아저씨가 저도 나중에 나이가 들면 끼워주겠대요. 두 분도 그만큼 더 늙으실 텐데요.",
    "rare": 0.1
   },
   {
    "text": "어렸을 때는 프리츠 아저씨가 저를 번쩍 들어 올리셨어요. 이제는 제가 아저씨를 들어 올릴 수 있어요!",
    "rare": 0.1
   },
   {
    "text": "트라우베 아저씨가 술 한 병을 옮겨달라고 하셔서 맛을 조금 봤는데, 평소에 마시던 술이랑 맛이 달랐어요.",
    "rare": 0.1
   },
   {
    "text": "토마스 수사님께서 신은 모든 것을 알고 계신다고 하셨어요. 그럼 두 아저씨가 몰래 하는 일도 아시겠죠?",
    "rare": 0.1
   },
   {
    "text": "제가 나중에 늙으면 저도 어린 녀석들한테 애송이라고 불러야겠어요.",
    "rare": 0.1
   }
  ],
  "gap": 2,
  "maxSilence": 6
 },
 "thomas": {
  "first": "평안하십니까? 토마스 수사라고 합니다.",
  "familiar": "오, 오늘도 뵙는군요. 반갑습니다.",
  "away": "그동안 무탈하셨습니까?",
  "won": "지난번에는 제게 운이 따랐지요. 허허.",
  "lost": "지난번에는 참 즐거운 경기였습니다.",
  "drink": "감사히 마시겠습니다. 신의 은총이 함께하시기를.",
  "reunion": "아직 시간이 있으니 한 판 더 해도 좋겠군요.",
  "wagers": {
   "practice": "좋습니다. 돈을 걸지 않아도 즐거운 법이지요.",
   "cash": "소소한 내기 정도야 괜찮겠지요.",
   "high": "허허, 오늘은 조금 큰 내기가 되겠군요.",
   "dice": "주사위의 새로운 주인을 정하는 것도 재미있겠군요.",
   "dice-all": "전부 말입니까? 허허, 알겠습니다.",
   "badge": "물건에 너무 큰 애착을 가져서는 안 되지요.",
   "takeback": "마침 잘 보관해 두었습니다."
  },
  "reactions": {
   "matchStart": "즐거운 경기가 되기를 바랍니다.",
   "aiReroll": "조금만 더 굴려보도록 하지요.",
   "aiBank": "이 정도면 충분히 감사할 만한 점수군요.",
   "aiBig": "오오, 감사한 일이군요!",
   "aiHot": "허허, 한 번 더 기회를 얻었군요.",
   "aiBust": "아무래도 욕심을 조금 부렸나 봅니다.",
   "playerBig": "참으로 훌륭한 결과입니다!",
   "aiLead": "어느새 제가 앞서게 되었군요.",
   "aiReply": "마지막까지 최선을 다해보지요.",
   "aiWin": "좋은 경기였습니다. 자, 이제 포도주를 마시지요.",
   "playerWin": "허허, 오늘은 제 기도가 부족했나 봅니다."
  },
  "talk": [
   "신께서는 저희에게 포도와 주사위를 모두 주셨지요.",
   "오늘 해야 할 기도는 모두 마쳤습니다. 이제 한잔해도 되겠지요.",
   "좋은 포도주를 마실 때면 감사할 일이 하나 더 생기는 셈이지요.",
   "모든 사람이 수도사가 될 필요는 없지요. 저희에게도 포도를 재배해 줄 사람이 필요하니까요.",
   "기도하다가 저녁 식사 생각이 날 때도 있습니다. 저도 사람이니까요.",
   "주사위의 눈까지 신께 맡겨서는 안 되겠지요.",
   "술을 지나치게 마셔서는 안 됩니다. 허허, 이 잔까지만 마시도록 하지요.",
   "맑은 날에는 맑아서 감사하고, 비가 오는 날에는 포도나무를 생각하며 감사하지요.",
   "장부는 다 확인했습니다. 이제 주사위를 굴려볼까요?",
   "수도원에서도 이곳의 포도주를 아주 좋아한답니다.",
   "왕도에 보낼 포도주는 따로 보관하고 있지요.",
   "농장을 방문하는 날에는 평소보다 걷는 시간이 길어집니다. 좋은 운동이지요.",
   "포도가 익어가는 모습을 보고 있으면 시간이 참 빠르다는 생각이 듭니다.",
   "요즘 버려지는 포도가 부쩍 줄었습니다. 참 감사한 일이지요.",
   "오토 형제는 장부를 참 깔끔하게 정리하는 분이지요.",
   "오토 형제와 이야기를 나누다 보면 어느새 저녁이 되어 있답니다.",
   "오토 형제는 기도를 마칠 때까지 포도주를 따라놓고 기다려 주지요.",
   "제가 농장에 오는 날이면 오토 형제가 잔을 하나 더 준비해 둔답니다.",
   "프리츠 형제와 트라우베 형제는 참 부지런한 분들이지요.",
   "프리츠 형제는 포도 한 송이도 허투루 버리지 않는 분입니다.",
   "트라우베 형제가 만든 포도주는 언제 마셔도 훌륭하지요.",
   "두 분은 제가 방문할 때마다 무척 즐거워하십니다. 저도 기분이 좋더군요.",
   "프리츠 형제와 트라우베 형제에게서 배울 점이 참 많습니다.",
   "쿤츠 형제는 볼 때마다 키가 더 자란 것 같군요.",
   "쿤츠 형제가 식사 전에 기도를 마칠 때까지 기다리는 모습이 참 기특합니다.",
   "허허, 쿤츠 형제도 언젠가는 철이 들겠지요.",
   "쿤츠 형제에게 짐을 들어달라고 부탁했더니 제 몫까지 전부 들어주더군요.",
   "발카론에는 재능 있는 예술가들이 많다고 들었습니다. 언젠가 그들의 작품을 보고 싶군요.",
   "남쪽 길에는 좋지 않은 소문이 들려옵니다. 여행하실 때 부디 조심하십시오.",
   {
    "text": "수도원에 들르실 일이 있다면 저를 찾아주십시오.",
    "requiresMonastery": true
   },
   {
    "text": "프리츠 형제와 트라우베 형제가 버려지는 포도까지 손수 처리한다고 들었습니다. 두 분을 위해 기도를 드렸지요.",
    "rare": 0.1
   },
   {
    "text": "오토 형제에게 수도원에 한번 방문해 보라고 했더니 포도주는 이곳에도 충분하다고 하더군요. 허허.",
    "rare": 0.1
   },
   {
    "text": "쿤츠 형제가 수도원에서는 식사를 얼마나 많이 하느냐고 묻더군요. 수도사가 되고 싶은 모양입니다.",
    "rare": 0.1
   },
   {
    "text": "트라우베 형제는 주사위를 굴릴 때 저보다 더 간절하게 기도하더군요.",
    "rare": 0.1
   },
   {
    "text": "프리츠 형제가 포도 한 알도 버리지 않는 것이 신의 뜻이라 하더군요. 참으로 기특한 말씀이지요.",
    "rare": 0.1
   },
   {
    "text": "수도원에서도 주사위를 굴리곤 합니다. 저보다 훨씬 잘 굴리는 형제도 있답니다.",
    "rare": 0.1
   },
   {
    "text": "이곳에 처음 왔을 때에는 쿤츠 형제가 제 수도복 자락을 붙잡고 따라다녔지요. 이제는 저보다 훨씬 커졌습니다.",
    "rare": 0.1
   },
   {
    "text": "이곳의 형제님들은 한밤중에도 일을 쉬지 않더군요.",
    "rare": 0.1
   }
  ],
  "gap": 3,
  "maxSilence": 8
 }
};
test('Aureliuskloster greetings and all wager dialogue follow the approved NPC script',()=>{
 for(const [id,c] of Object.entries(AURELIUS_DIALOGUE_CASES)){
  const w={region:'aureliuskloster',day:10,memories:{}};
  assert.equal(D.greeting(w,id,player,offers),c.first);
  const m=W.memoryFor(w,id);
  w.memories[id]={...m,lastMeeting:{day:9,region:w.region,outcome:'declined'}};
  assert.equal(D.greeting(w,id,player,offers),c.familiar);
  w.memories[id].lastMeeting.day=5;
  assert.equal(D.greeting(w,id,player,offers),c.away);
  w.memories[id].lastMeeting.day=9;
  w.memories[id].lastMatch={day:9,winner:'ai'};
  assert.equal(D.greeting(w,id,player,offers),c.won);
  w.memories[id].lastMatch.winner='player';
  assert.equal(D.greeting(w,id,player,offers),c.lost);
  w.memories[id].lastMatch.day=10;
  assert.equal(D.greeting(w,id,player,offers),c.reunion);
  w.encounter={npcId:id,drink:'wine'};
  assert.equal(D.greeting(w,id,player,offers),c.drink);
  for(const [mode,stake,key] of [['cash',0,'practice'],['cash',5,'cash'],['cash',W.AURELIUSKLOSTER_NPCS[id].max,'high'],['dice',0,'dice'],['dice-all',0,'dice-all'],['badge',0,'badge']]){
   const offer={mode,stake};
   assert.equal(D.wagerReply(w,id,player,offer,[offer]),c.wagers[key],id+' '+key);
  }
  w.memories[id].claims=[{kind:'dice',id:'farmer',count:1,day:10}];
  assert.equal(D.wagerReply(w,id,player,offers[1],offers),c.wagers.takeback);
 }
});
test('Aureliuskloster all match responses are deterministic and retain their authored text',()=>{
 const old=Math.random;Math.random=()=>{throw Error('dialogue consumed gameplay RNG');};
 try{
  for(const [id,c] of Object.entries(AURELIUS_DIALOGUE_CASES)){
   for(const [event,line] of Object.entries(c.reactions)){
    if(Array.isArray(line)){
     const seen=new Set(Array.from({length:200},(_,i)=>D.farmReaction(id,event,'seed|'+i)));
     assert.deepEqual(seen,new Set(line));
    }else assert.equal(D.farmReaction(id,event,'seed'),line);
   }
  }
  assert.equal(D.farmReaction('gaston','aiReply'),null);
 }finally{Math.random=old;}
});
test('Aureliuskloster chatter uses configured intervals, avoids rare repetition and gates the monastery invitation',()=>{
 for(const [id,c] of Object.entries(AURELIUS_DIALOGUE_CASES)){
  const spoken=simulateChatter(id,2000,{region:'aureliuskloster'});
  assert.ok(spoken.length>100,id);
  const rare=new Set(),seen=new Set();
  for(let i=0;i<spoken.length;i++){
   const s=spoken[i],entry=c.talk[s.index];
   assert.equal(s.line,typeof entry==='string'?entry:entry.text);
   if(entry.requiresMonastery&&!Object.values(W.REGIONS||{}).some(r=>r.name==='성 아우렐리우스 수도원'))assert.fail('premature monastery invitation');
   if(entry.rare){assert.ok(!rare.has(s.index));rare.add(s.index);}
   if(i){const gap=s.turn-spoken[i-1].turn;assert.ok(gap>=c.gap&&gap<=c.maxSilence,id+' gap');}
   seen.add(s.index);
  }
  const locked=c.talk.filter(x=>x.requiresMonastery&&!Object.values(W.REGIONS||{}).some(r=>r.name==='성 아우렐리우스 수도원')).length;
  assert.equal(seen.size,c.talk.length-locked,id+' dialogue coverage');
  assert.equal(D.smallTalk(id,[],'x',{region:'bramfield'}),null);
 }
});
test('Fritz uses shop dialogue, not the Bramfield merchant fallback',()=>{
 const c=AURELIUS_DIALOGUE_CASES.fritz.shop;
 const w=W.fresh(),p={...player,coins:1000,owned:{bone:6},deck:Array(6).fill('bone'),tokens:[],token:null,drinks:{}};
 for(const dest of ['saltvik','haarsternort','valcaron','aureliuskloster']){
  w.place='village';W.travel(w,p,()=>.5,null,dest);
  while(w.journey)W.advanceJourney(w,p,()=>.5);
 }
 assert.equal(w.region,'aureliuskloster');
 for(const kind of ['greeting','browse','purchase','sell']){
  const expected=[c[kind]].flat();
  const seen=new Set();
  for(let day=1;day<=200;day++){
   w.day=day;
   const line=kind==='greeting'?D.shopGreeting(w,player):D.shopLine(w,kind);
   assert.ok(expected.includes(line),kind+' '+line);
   seen.add(line);
  }
  assert.deepEqual(seen,new Set(expected));
 }
});
test('Aureliuskloster NPCs have all player reaction lines',()=>{
 const ids=['otto','fritz','traube','kunz','thomas'];
 const events=[
  'playerBust',
  'playerBig',
  'playerHot',
  'playerLead',
  'playerWin'
 ];

 for(const id of ids){
  for(const event of events){
   const line=D.farmReaction(id,event);

   assert.ok(
    typeof line==='string'&&line.trim().length>0,
    `${id}: missing ${event} dialogue`
   );
  }
 }
});
const OUTLAW_IDS=[
 'cornelis','goblin','brook','headless_horseman',
 'robin','alvida','wolf','hassan'
];

test('Outlaw NPCs have personal greetings',()=>{
 const lines=new Set();

 for(const id of OUTLAW_IDS){
  const w={region:'outlawden',day:10,memories:{}};
  const line=D.greeting(w,id,player,offers);

  assert.ok(typeof line==='string'&&line.trim(),id);
  lines.add(line);
 }
 assert.equal(lines.size,8);
});

test('Outlaw NPCs have all match reactions',()=>{
 const events=[
  'start','aiReroll','aiBank','aiBig','aiHot',
  'aiBust','playerBig','playerBust','playerHot',
  'playerLead','aiLead','aiReply','aiReplyReroll',
  'aiWin','playerWin'
 ];

 for(const id of OUTLAW_IDS){
  for(const event of events){
   const line=D.monasteryReaction(id,event,'test');
   assert.ok(
    typeof line==='string'&&line.trim(),
    `${id}: missing ${event}`
   );
  }
 }
});
test('Outlaw chatter respects configured pacing',()=>{
 const configs={
  cornelis:[3,8],
  goblin:[2,6],
  brook:[2,7],
  headless_horseman:[4,10],
  robin:[2,7],
  alvida:[2,6],
  wolf:[3,8],
  hassan:[3,8]
 };

 for(const [id,[min,max]] of Object.entries(configs)){
  const used=[];
  let lastTurn=null;
  let count=0;

  for(let turn=0;turn<2000;turn++){
   const opts={region:'outlawden',turn,lastTurn};
   const seed=id+'|'+turn;
   const line=D.smallTalk(id,used,seed,opts);

   assert.deepEqual(
    line,D.smallTalk(id,used,seed,opts)
   );

   if(!line)continue;

   if(lastTurn!==null){
    const gap=turn-lastTurn;
    assert.ok(gap>=min&&gap<=max,id+' gap');
   }

   if(id==='headless_horseman'){
    assert.equal(line.line,'......');
   }

   const previous=used.indexOf(line.index);
   if(previous!==-1)used.splice(previous,1);

   used.push(line.index);
   lastTurn=turn;
   count++;
  }

  assert.ok(count>100,id);
  assert.equal(
   D.smallTalk(id,[],'test',{region:'bramfield'}),
   null
  );
 }
});
test('Cornelis has personal Glory challenge outcomes',()=>{
 const prize=D.uniquePrizeLine('cornelis','glory','test');
 const loss=D.monasteryChallengeLoss('cornelis','glory');

 assert.equal(
  prize,
  '자네라면 나보다 유용하게 사용할지도 모르겠군. 가져가게.'
 );

 assert.ok(typeof loss==='string'&&loss.trim());
});

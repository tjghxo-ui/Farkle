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

test('all 25 implemented NPCs accept wagers in their own voice, independent of the region and gameplay RNG',()=>{
 const w=W.fresh(),cashReplies=new Set(),diceReplies=new Set(),badgeReplies=new Set();
 const oldRandom=Math.random;Math.random=()=>{throw Error('Wager dialogue must not consume the gameplay RNG');};
 try{
  for(const [id,n] of Object.entries(W.ALL_NPCS)){
   const cash={mode:'cash',stake:Math.max(5,n.min)},all=[cash,...offers.slice(1)];
   const line=D.wagerReply(w,id,player,cash,all);
   assert.ok(line.length>2,id);assert.notEqual(line,'좋아. 그 조건으로 한 판 하지.',id);
   cashReplies.add(line);
   if(!n.cashOnly){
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
    assert.notEqual(special,line);assert.match(special,/만 점/);
   }
  }
  assert.equal(cashReplies.size,Object.keys(W.ALL_NPCS).length);
  assert.equal(diceReplies.size,Object.values(W.ALL_NPCS).filter(n=>!n.cashOnly).length);
  assert.equal(badgeReplies.size,Object.values(W.ALL_NPCS).filter(n=>!n.cashOnly&&!n.specialBadge).length);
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

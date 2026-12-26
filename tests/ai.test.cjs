const {test}=require('node:test');const assert=require('node:assert/strict');
const R=require('../dist/rules.js'),AI=require('../dist/ai.js'),W=require('../dist/world.js');
const Lab=require('../scripts/ai-lab.cjs');
const deck=Array(6).fill('bone'),npc=(skill,style='steady')=>({skill,style});
const context=(values,opts={})=>({dice:values.map(value=>({type:'bone',value})),deck,points:0,mine:0,theirs:0,target:2500,reply:false,badge:null,used:false,armed:null,...opts});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
test('exact probabilities: one or two fair dice, weighted die, and no missing probability mass',()=>{
 near(AI.distribution(['bone']).bust,2/3);
 near(AI.distribution(['bone','bone']).bust,4/9);
 near(AI.distribution(['ember']).bust,4/7.3);
 near(AI.distribution(['ember'],false).bust,2/3);
 for(const d of [deck,['farmer','wood','bone','jade','onyx','shepherd']]){
  const x=AI.distribution(d);near(x.bust+x.events.reduce((n,e)=>n+e.p,0),1);
 }
});
test('weighted distribution equals independent brute force on mixed dice for score and bust',()=>{
 const types=['ember','wood','shepherd'];let bust=0,mean=0;
 function visit(i,values,p){
  if(i===types.length){const x=R.legalChoices(values.map(value=>({value})))[0]?.score||0;bust+=x?0:p;mean+=p*x;return;}
  const w=R.TYPES[types[i]].weights,total=w.reduce((a,b)=>a+b,0);
  for(let v=1;v<=6;v++)visit(i+1,[...values,v],p*w[v-1]/total);
 }
 visit(0,[],1);const d=AI.distribution(types);near(d.bust,bust);near(d.mean,mean);
});
test('a new passive pattern uses shared scoring and an isolated AI distribution cache',()=>{
 const types=['bone','bone'];
 const baseline=AI.distribution(types,true),twins=AI.distribution(types,true,'twins');
 R.TOKENS.testPassive={passive:true,combinations:[{faces:[2,4],points:175},{faces:[6,6],points:225}]};
 try{
  assert.equal(R.scoring([2,4],'testPassive'),175);
  assert.equal(R.scoring([6,6],'testPassive'),225);
  assert.equal(R.scoring([2,4,5],'testPassive'),225);
  assert.equal(R.scoring([2,4,6,6],'testPassive'),-1);
  assert.equal(R.scoring([6,6,6,6],'testPassive'),1200);
  const d=AI.distribution(types,true,'testPassive');
  assert.ok(d.bust<twins.bust);assert.ok(d.mean>baseline.mean);
  assert.equal(AI.distribution(types,true),baseline);
  assert.equal(AI.distribution(types,true,'twins'),twins);
 }finally{delete R.TOKENS.testPassive;}
});
test('skills choose distinct legal subsets, leaving more scoring opportunities for the same roll',()=>{
 const c=context([1,1,5,2,3,4]);
 const novice=AI.decide(npc(1),c),skilled=AI.decide(npc(3),c);
 assert.deepEqual(novice.indexes,[0,1,2]);assert.deepEqual(skilled.indexes,[0]);
 assert.equal(novice.action,'roll');assert.equal(skilled.action,'roll');
 assert.equal(AI.remaining(c.dice,skilled,deck).length,5);
 assert.equal(AI.remaining(c.dice,novice,deck).length,3);
});
test('personality can produce distinct actions at the same skill with identical dice and points',()=>{
 let changed=false;
 for(let points=0;points<=800;points+=50){
  const c=context([1,5,2,3,4],{points});
  const cautious=AI.decide(npc(3,'cautious'),c),bold=AI.decide(npc(3,'bold'),c);
  if(cautious.action==='bank'&&bold.action==='roll')changed=true;
 }
 assert.ok(changed);
});
test('higher levels account for true weights while lower level uses fair probability estimates',()=>{
 const c=context([1,5,2],{points:50,dice:[{type:'bone',value:1},{type:'brass',value:5},{type:'jade',value:2}]});
 assert.ok(AI.distribution(['brass','jade']).bust<AI.distribution(['brass','jade'],false).bust);
 const a=AI.decide(npc(3),c);assert.ok(R.scoring(a.indexes.map(i=>c.dice[i].value))>0);
});
test('all levels finish a won reply, never knowingly bank a lost reply, and do not treat first turn as final',()=>{
 for(let level=1;level<=5;level++){
  const p=npc(level);
  assert.equal(AI.decide(p,context([1],{mine:2450,theirs:2500,reply:true})).action,'bank');
  assert.equal(AI.decide(p,context([1,5,2],{mine:1000,theirs:2600,reply:true})).action,'roll');
  const a=AI.decide(p,context([1],{mine:2400,theirs:2600,reply:false}));
  assert.ok(['bank','roll'].includes(a.action));
 }
});
test('hot dice use full original deck and badge use is limited and decision-only',()=>{
 const c=context([1,5],{deck:['bone','wood','farmer','bone','jade','ember'],badge:'retry',points:250});
 const a={indexes:[0,1]};assert.deepEqual(AI.remaining(c.dice,a,c.deck),c.deck);
 assert.equal(AI.beforeTurn(npc(1),c),true);assert.equal(AI.beforeTurn(npc(4),c),false);
 assert.equal(AI.beforeTurn(npc(1),{...c,used:true}),false);
 const won=context([1],{mine:2400,theirs:2600,reply:true,badge:'dawn'});
 const action=AI.decide(npc(4),won);assert.equal(action.action,'bank');assert.equal(action.armDawn,true);
 const used=AI.decide(npc(4),{...won,used:true});assert.equal(used.action,'roll');
});
test('decision engine is deterministic, nonmutating, independent of RNG; every selected subset scores',()=>{
 const c=context([1,1,5,3,3,3],{points:150,badge:'luck'});
 const before=JSON.stringify(c),random=Math.random;
 try{Math.random=()=>{throw Error('Decision policy must not sample RNG');};
  for(let level=1;level<=5;level++){const a=AI.decide(npc(level),c);assert.deepEqual(a,AI.decide(npc(level),c));if(a.action!=='reroll')assert.ok(R.scoring(a.indexes.map(i=>c.dice[i].value))>0);}
 }finally{Math.random=random;}
 assert.equal(JSON.stringify(c),before);
});
test('the six NPC profiles distinguish skill from style and preserve same actual dice weights',()=>{
 assert.deepEqual(Object.values(W.NPCS).map(n=>n.skill),[3,1,4,3,2,4]);
 assert.equal(W.NPCS.edmund.skill,W.NPCS.felix.skill);assert.notEqual(W.NPCS.edmund.style,W.NPCS.felix.style);
 assert.equal(W.NPCS.oswin.skill,W.NPCS.marta.skill);assert.notEqual(W.NPCS.oswin.style,W.NPCS.marta.style);
});
test('headless lab is deterministic and respects same turn count, token limits and real scoring',()=>{
 const opts={seed:2345,target:2500,decks:[['bone','bone','bone','bone','farmer','jade'],deck],badges:['luck','retry']};
 const a=Lab.battle(npc(3),npc(4),opts);assert.deepEqual(a,Lab.battle(npc(3),npc(4),opts));
 assert.equal(a.timeout,false);assert.equal(a.turns.player,a.turns.ai);assert.ok(Math.max(a.scores.player,a.scores.ai)>=2500);
 assert.ok(a.metrics.every(m=>m.badgeUses<=1));
});
test('oak badge AI evaluates two distinct reroll indexes and cannot use it twice',()=>{
 const c=context([1,1,5,2,3,4],{badge:'oak',target:10000});
 const a=AI.decide(npc(4),c);
 assert.equal(a.action,'reroll');assert.equal(a.indexes.length,2);assert.equal(new Set(a.indexes).size,2);
 assert.ok(a.indexes.every(i=>i>=3&&i<6));
 assert.notEqual(AI.decide(npc(4),{...c,used:true}).action,'reroll');
 assert.notEqual(AI.decide(npc(4),context([1],{badge:'oak'})).action,'reroll');
});
test('fish AI spends the badge on a valuable risk and does not activate it twice',()=>{
 const c=context([1,2,3,4,5,6],{points:100,mine:8500,target:10000,badge:'fish'});
 const n={skill:3,style:'bold'};
 const d=AI.decide(n,c);assert.equal(d.action,'roll');assert.equal(d.armFish,true);
 assert.notEqual(AI.decide(n,{...c,used:true,armed:'fish'}).armFish,true);
 assert.notEqual(AI.decide(n,{...c,used:true}).armFish,true);
 // Verify concrete 10,000-point matches can complete with both sides owning fish.
 for(let seed=1;seed<=12;seed++){
  const g=Lab.battle(n,n,{seed,target:10000,badges:['fish','fish']});
  assert.equal(g.timeout,false);assert.equal(g.turns.player,g.turns.ai);assert.ok(g.metrics.every(m=>m.badgeUses<=1));
 }
});
test('compass AI finds a useful deterministic face flip, only once',()=>{
 const c=context([1,1,6,3,4,2],{badge:'compass'});
 const d=AI.decide(npc(4),c);assert.equal(d.action,'flip');assert.equal(d.index,2);
 assert.notEqual(AI.decide(npc(4),{...c,used:true}).action,'flip');
});

test('smith chooses a valid weighted rescue after farkle only when unused, without sampling or mutating dice',()=>{
 const c=context([2,4],{badge:'smith',points:700,dice:[{type:'bone',value:2},{type:'rose',value:4}]});
 const before=JSON.stringify(c),expected=AI.decide(npc(5),c);
 assert.deepEqual(expected,{action:'reroll',index:1});
 for(let level=1;level<=5;level++){const action=AI.decide(npc(level),c);assert.equal(action.action,'reroll');assert.ok([0,1].includes(action.index));}
 assert.equal(AI.decide(npc(5),{...c,used:true}),null);
 assert.equal(AI.decide(npc(5),{...c,badge:'luck'}),null);
 assert.equal(JSON.stringify(c),before);
 const opts={seed:1301,target:2500,badges:['smith','smith']},a=Lab.battle(npc(3),npc(5),opts);
 assert.equal(a.timeout,false);assert.deepEqual(a,Lab.battle(npc(3),npc(5),opts));assert.ok(a.metrics.every(m=>m.badgeUses<=1));
});

// Valcaron general badge AI tests

test('ascend AI completes a useful triple of fives',()=>{
 const c=context([5,5,4],{badge:'ascend'});
 const before=JSON.stringify(c);

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);
  assert.equal(a.action,'flip');
  assert.equal(a.index,2);
 }

 assert.equal(JSON.stringify(c),before);
});

test('descend AI completes a useful triple of ones',()=>{
 const c=context([1,1,2],{badge:'descend'});

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);
  assert.equal(a.action,'flip');
  assert.equal(a.index,2);
 }
});

test('novice AI completes a useful triple of twos',()=>{
 const c=context([2,2,3,5],{badge:'novice'});

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);
  assert.equal(a.action,'flip');
  assert.equal(a.index,2);
 }
});

test('Valcaron manipulation AI avoids invalid or unprofitable changes',()=>{
 const cases=[
  ['ascend',[1,6]],
  ['descend',[1,3]],
  ['novice',[1,5]]
 ];

 for(const [badge,values] of cases){
  for(let level=1;level<=5;level++){
   const a=AI.decide(npc(level),context(values,{badge}));
   assert.ok(['bank','roll'].includes(a.action),badge);
  }
 }
});

test('Valcaron manipulation AI cannot rescue a bust or reuse a badge',()=>{
 const cases=[
  ['ascend',[5,5,4]],
  ['descend',[1,1,2]],
  ['novice',[2,2,3,5]]
 ];

 for(const [badge,values] of cases){
  for(let level=1;level<=5;level++){
   const used=AI.decide(npc(level),
    context(values,{badge,used:true}));

   assert.notEqual(used.action,'flip',badge);

   const bust=AI.decide(npc(level),
    context([2,3,4],{badge,points:700}));

   assert.equal(bust,null,badge);
  }
 }
});

test('manipulation AI preserves its badge when the current reply already wins',()=>{
 for(const badge of ['ascend','descend','novice']){
  for(let level=1;level<=5;level++){
   const a=AI.decide(npc(level),context([1],{
    badge,mine:2450,theirs:2500,reply:true
   }));

   assert.equal(a.action,'bank');
  }
 }
});

test('amplify AI activates according to skill and match progress',()=>{
 const c=context([],{badge:'amplify',target:10000});

 assert.equal(AI.beforeTurn(npc(1),c),true);
 assert.equal(AI.beforeTurn(npc(2),c),true);

 assert.equal(AI.beforeTurn(npc(3),c),false);
 assert.equal(AI.beforeTurn(npc(3),{...c,mine:2950}),false);
 assert.equal(AI.beforeTurn(npc(3),{...c,mine:3000}),true);

 for(const level of [4,5]){
  assert.equal(AI.beforeTurn(npc(level),c),false);
  assert.equal(AI.beforeTurn(npc(level),{...c,mine:4950}),false);
  assert.equal(AI.beforeTurn(npc(level),{...c,mine:5000}),true);
  assert.equal(AI.beforeTurn(npc(level),{...c,theirs:5950}),false);
  assert.equal(AI.beforeTurn(npc(level),{...c,theirs:6000}),true);
 }

 for(let level=1;level<=5;level++){
  const reply={...c,theirs:10000,reply:true};

  assert.equal(AI.beforeTurn(npc(level),reply),true);
  assert.equal(AI.beforeTurn(npc(level),{
   ...reply,used:true
  }),false);
 }
});

test('amplify AI includes rounded bonus when banking a winning reply',()=>{
 const c=context([1],{
  badge:'amplify',
  armed:'amplify',
  used:true,
  points:650,
  mine:1700,
  theirs:2500,
  reply:true
 });

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);

  assert.equal(a.action,'bank');
  assert.equal(a.points,750);
  assert.equal(a.extra,150);
  assert.equal(a.total,2600);
  assert.equal(a.armDawn,false);
 }
});

test('trinity AI recognizes its passive combination and exact bust reduction',()=>{
 const types=Array(3).fill('bone');

 const normal=AI.distribution(types,true);
 const trinity=AI.distribution(types,true,'trinity');

 near(normal.bust-trinity.bust,6/216);
 near(trinity.mean-normal.mean,200*6/216);
 near(trinity.bust+trinity.events.reduce((n,e)=>n+e.p,0),1);

 const c=context([2,3,4],{
  badge:'trinity',
  mine:2400,
  theirs:2500,
  reply:true
 });

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);

  assert.equal(a.action,'bank');
  assert.equal(a.score,200);
  assert.equal(a.total,2600);
 }

 assert.equal(AI.distribution(types,true),normal);
});

// Valcaron badge headless battle tests

test('Valcaron general badges complete deterministic headless matches',()=>{
 const badges=[
  'ascend','descend','novice',
  'initiative','amplify','trinity'
 ];

 for(const badge of badges){
  for(let seed=1;seed<=10;seed++){
   const opts={
    seed,
    target:10000,
    badges:[badge,badge]
   };

   const a=Lab.battle(npc(3),npc(5),opts);

   assert.equal(a.timeout,false,badge);
   assert.equal(a.turns.player,a.turns.ai,badge);
   assert.ok(Math.max(a.scores.player,a.scores.ai)>=10000);
   assert.ok(a.metrics.every(m=>m.badgeUses<=1));
   assert.deepEqual(a,Lab.battle(npc(3),npc(5),opts));
  }
 }
});

test('initiative grants exactly 300 initial points to either side',()=>{
 const cases=[
  ['initiative',null],
  [null,'initiative'],
  ['initiative','initiative']
 ];

 for(const badges of cases){
  const a=Lab.battle(npc(3),npc(4),{
   seed:2026,target:10000,badges
  });

  assert.equal(a.timeout,false);

  for(const [i,side] of ['player','ai'].entries()){
   const expected=badges[i]==='initiative'?300:0;

   assert.equal(a.scores[side]-a.metrics[i].points,expected);
   assert.equal(a.metrics[i].badgeUses,0);
  }
 }
});

test('Valcaron active badges are actually used during headless matches',()=>{
 for(const badge of ['ascend','descend','novice','amplify']){
  let uses=0;

  for(let seed=1;seed<=20;seed++){
   const a=Lab.battle(npc(3),npc(5),{
    seed,target:10000,badges:[badge,badge]
   });

   assert.equal(a.timeout,false,badge);
   assert.ok(a.metrics.every(m=>m.badgeUses<=1));

   uses+=a.metrics.reduce((sum,m)=>sum+m.badgeUses,0);
  }

  assert.ok(uses>0,badge+' was never used');
 }
});

test('trinity remains passive throughout headless matches',()=>{
 for(let seed=1;seed<=10;seed++){
  const a=Lab.battle(npc(3),npc(5),{
   seed,target:10000,badges:['trinity','trinity']
  });

  assert.equal(a.timeout,false);
  assert.ok(a.metrics.every(m=>m.badgeUses===0));
  assert.equal(a.scores.player,a.metrics[0].points);
  assert.equal(a.scores.ai,a.metrics[1].points);
 }
});

// Valcaron unique badge AI: rod

test('rod AI recognizes a large scoring improvement',()=>{
 const c=context([2,3,5,6,6],{
  badge:'rod',
  target:10000
 });

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);

  assert.equal(a.action,'convert-all',
   'skill '+level);
 }
});

test('lower skill rod AI avoids reducing immediate score',()=>{
 const c=context([1,1,1,4],{
  badge:'rod'
 });

 for(let level=1;level<=3;level++){
  const a=AI.decide(npc(level),c);

  assert.ok(['bank','roll'].includes(a.action));
 }
});

test('rod AI never converts a scoring roll into a bust',()=>{
 const c=context([1,4],{
  badge:'rod',
  points:700
 });

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);

  assert.ok(['bank','roll'].includes(a.action));
 }
});

test('rod AI does not activate without convertible dice',()=>{
 const c=context([4,5,6],{
  badge:'rod'
 });

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);

  assert.ok(['bank','roll'].includes(a.action));
 }
});

test('rod AI cannot reuse a consumed badge',()=>{
 const c=context([2,3,5,6,6],{
  badge:'rod',
  used:true
 });

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);

  assert.ok(['bank','roll'].includes(a.action));
 }
});

test('rod AI cannot rescue an already busted roll',()=>{
 const c=context([2,3,6],{
  badge:'rod',
  points:700
 });

 for(let level=1;level<=5;level++){
  assert.equal(AI.decide(npc(level),c),null);
 }
});

test('rod AI preserves its badge when the current reply wins',()=>{
 const c=context([1,2,3,5],{
  badge:'rod',
  mine:2450,
  theirs:2500,
  reply:true
 });

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);

  assert.equal(a.action,'bank');
  assert.equal(a.total,2600);
 }
});

test('rod AI prioritizes conversion that secures a winning reply',()=>{
 const c=context([1,2,3,5],{
  badge:'rod',
  mine:2000,
  theirs:2500,
  reply:true
 });

 const converted=R.convertDice(c.dice,'rod');

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);

  assert.equal(a.action,'convert-all');

  const after=AI.decide(npc(level),{
   ...c,
   dice:converted,
   used:true
  });

  assert.equal(after.action,'bank');
  assert.equal(after.score,650);
  assert.equal(after.total,2650);
 }
});

test('AI cannot convert when the effective badge is suppressed',()=>{
 const c=context([2,3,5,6,6],{
  badge:null
 });

 for(let level=1;level<=5;level++){
  const a=AI.decide(npc(level),c);

  assert.ok(['bank','roll'].includes(a.action));
  assert.equal(AI.beforeTurn(npc(level),c),false);
 }
});

test('rod AI is deterministic and never mutates actual dice',()=>{
 const c=context([2,3,5,6,6],{
  badge:'rod',
  target:10000,
  dice:[
   {type:'marble',value:2},
   {type:'marble',value:3},
   {type:'bone',value:5},
   {type:'lapis',value:6},
   {type:'lapis',value:6}
  ]
 });

 const before=JSON.stringify(c);
 const random=Math.random;

 try{
  Math.random=()=>{
   throw Error('Decision policy must not sample RNG');
  };

  for(let level=1;level<=5;level++){
   const n=npc(level,'calculated');
   const a=AI.decide(n,c);

   assert.deepEqual(a,AI.decide(n,c));
   assert.equal(JSON.stringify(c),before);
  }
 }finally{
  Math.random=random;
 }

 assert.equal(JSON.stringify(c),before);
});

// Valcaron unique badge headless battle tests

test('rod completes deterministic headless matches',()=>{
 for(let seed=1;seed<=10;seed++){
  const opts={
   seed,
   target:10000,
   badges:['rod','rod']
  };

  const a=Lab.battle(npc(3),npc(5),opts);

  assert.equal(a.timeout,false);
  assert.equal(a.turns.player,a.turns.ai);
  assert.ok(Math.max(a.scores.player,a.scores.ai)>=10000);
  assert.ok(a.metrics.every(m=>m.badgeUses<=1));

  assert.deepEqual(a,Lab.battle(npc(3),npc(5),opts));
 }
});

test('rod is actually used with Gaston marble dice',()=>{
 let uses=[0,0];
 const marble=Array(6).fill('marble');

 for(let seed=1;seed<=20;seed++){
  const a=Lab.battle(
   npc(5,'calculated'),
   npc(5,'calculated'),
   {
    seed,
    target:10000,
    decks:[marble,marble],
    badges:['rod','rod']
   }
  );

  assert.equal(a.timeout,false);

  for(let i=0;i<2;i++){
   assert.ok(a.metrics[i].badgeUses<=1);
   uses[i]+=a.metrics[i].badgeUses;
  }
 }

 assert.ok(uses.every(n=>n>0));
});

test('libra suppresses rod on either side',()=>{
 for(const badges of [
  ['libra','rod'],
  ['rod','libra']
 ]){
  for(let seed=1;seed<=10;seed++){
   const opts={seed,target:10000,badges};

   const a=Lab.battle(npc(5),npc(5),opts);
   const baseline=Lab.battle(npc(5),npc(5),{
    ...opts,
    badges:[null,null]
   });

   assert.equal(a.timeout,false);
   assert.ok(a.metrics.every(m=>m.badgeUses===0));
   assert.deepEqual(a,baseline);
  }
 }
});

test('libra suppresses all other badge effects',()=>{
 for(const badge of Object.keys(R.TOKENS)){
  if(badge==='libra')continue;

  for(const badges of [
   ['libra',badge],
   [badge,'libra']
  ]){
   const opts={
    seed:2026,
    target:10000,
    badges
   };

   const a=Lab.battle(npc(3),npc(5),opts);
   const baseline=Lab.battle(npc(3),npc(5),{
    ...opts,
    badges:[null,null]
   });

   assert.equal(a.timeout,false,badge);
   assert.deepEqual(a,baseline,badge);
  }
 }
});

test('two libra badges suppress each other',()=>{
 for(let seed=1;seed<=10;seed++){
  const opts={
   seed,
   target:10000,
   badges:['libra','libra']
  };

  const a=Lab.battle(npc(4),npc(5),opts);
  const baseline=Lab.battle(npc(4),npc(5),{
   ...opts,
   badges:[null,null]
  });

  assert.equal(a.timeout,false);
  assert.deepEqual(a,baseline);
 }
});

test('libra preserves weighted dice on both sides',()=>{
 const marble=Array(6).fill('marble');

 const eloise=[
  'balance','balance',
  'engraved','engraved',
  'lapis','lapis'
 ];

 for(let seed=1;seed<=10;seed++){
  for(const decks of [
   [marble,eloise],
   [eloise,marble]
  ]){
   const badges=decks[0]===marble
    ?['rod','libra']
    :['libra','rod'];

   const opts={
    seed,
    target:10000,
    decks,
    badges
   };

   const a=Lab.battle(
    npc(5,'calculated'),
    npc(4,'calculated'),
    opts
   );

   const baseline=Lab.battle(
    npc(5,'calculated'),
    npc(4,'calculated'),
    {...opts,badges:[null,null]}
   );

   assert.equal(a.timeout,false);
   assert.deepEqual(a,baseline);
  }
 }
});

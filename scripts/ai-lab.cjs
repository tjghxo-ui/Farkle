/* Reproducible headless matches; real dice weights, AI and equal-turn rules. */
const R=require('../dist/rules.js'),AI=require('../dist/ai.js'),Core=require('../dist/core.js'),W=require('../dist/world.js');
function rng(seed){
 let x=seed>>>0;return ()=>{x=(x+0x6D2B79F5)>>>0;let t=x;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
function battle(a,b,{seed=1,target=2500,decks=null,badges=[null,null]}={}){
 const fallback=Array(6).fill('bone'), sides=['player','ai'], agents=[a,b];
 const allDecks=decks||[fallback,fallback],scores={player:0,ai:0},turns={player:0,ai:0};
 const used=[false,false],armed=[null,null],streams=[rng(seed),rng(seed^0x9e3779b9)];
 const metrics=agents.map(()=>({turns:0,busts:0,rolls:0,points:0,badgeUses:0}));

 // Resolve passive badge suppression before the match.
 const effectiveBadges=badges.map((id,i)=>
  R.TOKENS[badges[1-i]]?.suppressOpponent
   ?null
   :id
 );

 for(let i=0;i<2;i++){
  const startPoints=R.TOKENS[effectiveBadges[i]]?.startPoints||0;
  scores[sides[i]]+=startPoints;
 }
 for(let round=0;round<160;round++){
  for(let i=0;i<2;i++){
   const side=sides[i],other=sides[1-i],n=agents[i],deck=allDecks[i],m=metrics[i],rand=streams[i],badge=effectiveBadges[i];
   let points=0,types=deck,dice=null,ended=false;
   const ctx=()=>({dice,deck,points,mine:scores[side],theirs:scores[other],target,
    reply:i===1,badge,used:used[i],armed:armed[i]});
   const arm=id=>{used[i]=true;armed[i]=id;m.badgeUses++;};
   if(AI.beforeTurn(n,ctx()))arm(badge);
   for(let step=0;step<200;step++){
    if(!dice){dice=types.map(type=>({type,value:R.rollValue(type,rand)}));m.rolls++;}
    if(!R.legalChoices(dice,badge).length){
     if(armed[i]==='retry'){armed[i]=null;types=dice.map(d=>d.type);dice=null;continue;}
     const rescue=R.TOKENS[badge]?.bustRescue&&!used[i]?AI.decide(n,ctx()):null;
     if(rescue?.action==='reroll'){used[i]=true;m.badgeUses++;const d=dice[rescue.index];dice[rescue.index]={...d,value:R.rollValue(d.type,rand)};m.rolls++;continue;}
          if(R.TOKENS[badge]?.autoSalvage&&!used[i]&&points>0){
      used[i]=true;
      m.badgeUses++;
      scores[side]+=points;
      m.points+=points;
      armed[i]=null;
      m.busts++;
      ended=true;
      break;
     }
     if(armed[i]==='fish'){const saved=R.fishSalvage(points);scores[side]+=saved;m.points+=saved;}
     armed[i]=null;m.busts++;ended=true;break;
    }
    const action=AI.decide(n,ctx());
        if(action.action==='copy-face'){
     const {index,source}=action;

     if(used[i]||
        !R.TOKENS[badge]?.copyFace||
        !Number.isInteger(index)||
        !Number.isInteger(source)||
        index===source||
        !dice[index]||
        !dice[source]||
        dice[index].value===dice[source].value){
      throw Error('Invalid AI copy-face: '+badge);
     }

     used[i]=true;
     m.badgeUses++;
     dice[index]={...dice[index],value:dice[source].value};
     continue;
    }
    if(action.action==='flip'){
     const token=R.TOKENS[badge];
     const d=dice[action.index];
     const next=token.shift
      ?d.value+token.shift
      :token.set||7-d.value;

     if(used[i]||next<1||next>6||next===d.value){
      throw Error('Invalid AI badge manipulation: '+badge);
     }

     used[i]=true;
     m.badgeUses++;

     dice[action.index]={...d,value:next};
     continue;
    }

    // Valcaron unique badge: rod
    if(action.action==='convert-all'){
     if(used[i]||!R.TOKENS[badge]?.convertAll){
      throw Error('Invalid AI convert-all: '+badge);
     }

     const converted=R.convertDice(dice,badge);

     const changed=converted.some(
      (d,j)=>d.value!==dice[j].value
     );

     if(!changed){
      throw Error('AI convert-all changed no dice: '+badge);
     }

     used[i]=true;
     m.badgeUses++;

     dice=converted;
     continue;
    }


    if(action.action==='flip-all'){
     if(used[i]||!R.TOKENS[badge]?.flipAll){
      throw Error('Invalid AI flip-all: '+badge);
     }

     used[i]=true;
     m.badgeUses++;

     dice=dice.map(d=>({...d,value:7-d.value}));
     continue;
    }
    if(action.action==='reroll'){
     used[i]=true;m.badgeUses++;
     for(const i of action.indexes??[action.index]){const d=dice[i];dice[i]={...d,value:R.rollValue(d.type,rand)};}m.rolls++;continue;
    }
    points+=R.scoring(action.indexes.map(j=>dice[j].value),badge);

  if(action.action==='bank'){
     if(action.armDawn)arm('dawn');

     if(badge==='humility'&&!used[i]&&points>0&&points<=300){
      arm('humility');
     }

     if(armed[i]==='humility'){
      if(points>0&&points<=300){
       points+=150;
      }
      armed[i]=null;
     }

     if(armed[i]==='dawn'){
      points+=250;
      armed[i]=null;
     }

     if(armed[i]==='amplify'){
      points+=Math.floor(points*.25/50)*50;
      armed[i]=null;
     }

     if(armed[i]==='fish')armed[i]=null;

     scores[side]+=points;
     m.points+=points;
     ended=true;
     break;
    }
    if(action.armRetry)arm('retry');
    if(action.armFish)arm('fish');
    types=AI.remaining(dice,action,deck);dice=null;
   }
   if(!ended)return {winner:null,metrics,scores,turns,timeout:true};
   turns[side]++;m.turns++;
   const result=Core.roundOutcome(scores,turns,target);
   if(result.status==='win')return {winner:sides.indexOf(result.winner),metrics,scores,turns,timeout:false};
  }
 }
 return {winner:null,metrics,scores,turns,timeout:true};
}
function analyze(agents,games=100,target=2500,seed=100,loadout='standard'){
 const rows=agents.map(n=>({name:n.name,skill:n.skill,style:n.style,wins:0,games:0,turns:0,busts:0,rolls:0,points:0,badgeUses:0,timeouts:0}));
 for(let a=0;a<agents.length;a++)for(let b=a+1;b<agents.length;b++){
  for(let game=0;game<games;game++){
   const seats=game%2?[b,a]:[a,b];
   const opts={seed:seed+game+100003*(a*agents.length+b),target};
   if(loadout==='npc'){opts.decks=seats.map(i=>[...Array(6-agents[i].extra.length).fill('bone'),...agents[i].extra]);opts.badges=seats.map(i=>agents[i].badges[0]||null);}
   const result=battle(...seats.map(i=>agents[i]),opts);
   for(let k=0;k<2;k++){
    const row=rows[seats[k]],m=result.metrics[k];row.games++;if(result.winner===k)row.wins++;if(result.timeout)row.timeouts++;
    for(const key of ['turns','busts','rolls','points','badgeUses'])row[key]+=m[key];
   }
  }
 }
 return rows.map(r=>({...r,winRate:+(100*r.wins/r.games).toFixed(2),pointsPerTurn:+(r.points/r.turns).toFixed(1),bustRate:+(100*r.busts/r.turns).toFixed(2),rollsPerTurn:+(r.rolls/r.turns).toFixed(2),turnsPerMatch:+(r.turns/r.games).toFixed(2)}));
}
if(require.main===module){
 const games=Number(process.argv[2]||100),target=Number(process.argv[3]||2500),mode=process.argv[4]||'levels',seed=Number(process.argv[5]||100);
 if(!Number.isInteger(games)||games<2||!Number.isInteger(target)||target<500||!['levels','npcs','npc-gear'].includes(mode)||!Number.isInteger(seed))throw Error('Usage: npm run sim -- 100 2500 levels|npcs|npc-gear 100');
 const agents=mode==='levels'?Array.from({length:5},(_,i)=>({name:'Lv.'+(i+1),skill:i+1,style:'steady'})):Object.values(W.NPCS);
 const data=analyze(agents,games,target,seed,mode==='npc-gear'?'npc':'standard');
 console.log(JSON.stringify({mode,seed,gamesPerPair:games,target,results:data},null,2));
}
module.exports={rng,battle,analyze};

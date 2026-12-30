/* Deterministic decision engine. No random draws, DOM, wallet, or hidden rolls.
   The same policy is used by live NPCs and the headless lab. */
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./rules.js'):root.FarkleRules);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.FarkleAI=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(R){
 'use strict';
 const STYLES=Object.freeze({
  cautious:{threshold:-150,risk:.28},prudent:{threshold:-75,risk:.13},
  steady:{threshold:0,risk:0},calculated:{threshold:0,risk:0.02},bold:{threshold:150,risk:-.16}
 });
 const LEVELS=Object.freeze({1:'초보자',2:'애호가',3:'숙련자',4:'실력자',5:'달인'});
 const fair=[1,1,1,1,1,1], powers=[1,8,64,512,4096,32768];
 const cache=new Map(),scoreCache=new Map();
 function skill(n){return Math.max(1,Math.min(5,n.skill||1));}
 function probabilities(type,weighted=true){
  const w=weighted?R.TYPES[type].weights:fair,sum=w.reduce((a,b)=>a+b,0);
  return w.map(v=>v/sum);
 }
 // Exact convolution of face count probabilities. At most C(11,5)=462
 // distinct count states for six dice, even when all six weights differ.
function distribution(
 types,
 weighted=true,
 badge=null,
 fixedFace=null
){
  const passiveKey=(
   R.passiveCombinations(badge).length||
   R.TOKENS[badge]?.kindBonus
  )?badge+':':'';
const key=passiveKey+
 (
  weighted
   ?types.slice().sort().join(',')
   :'fair:'+types.length
 )+
 (
  fixedFace===null
   ?''
   :':fixed='+fixedFace
 );
  if(cache.has(key))return cache.get(key);
let states=new Map([
 [
  fixedFace===null
   ?0
   :powers[fixedFace-1],
  1
 ]
]);
  for(const type of types){
   const next=new Map(),p=probabilities(type,weighted);
   for(const [code,prob] of states)for(let i=0;i<6;i++){
    if(!p[i])continue;const k=code+powers[i];next.set(k,(next.get(k)||0)+prob*p[i]);
   }
   states=next;
  }
  const events=new Map();let bust=0,mean=0;
  for(const [code,p] of states){
   const scoreKey=passiveKey+code;let best=scoreCache.get(scoreKey);
   if(!best){
    const dice=[];let n=code;
    for(let i=1;i<=6;i++){const c=n%8;n=Math.floor(n/8);for(let j=0;j<c;j++)dice.push({value:i});}
    const choices=R.legalChoices(dice,badge);
    best=choices[0]?{score:choices[0].score,left:dice.length-choices[0].indexes.length||6}:{score:0,left:0};
    scoreCache.set(scoreKey,best);
   }
   if(!best.score)bust+=p;
   else{const k=best.score+':'+best.left,v=events.get(k);if(v)v.p+=p;else events.set(k,{...best,p});}
   mean+=best.score*p;
  }
  const result={bust,mean,events:[...events.values()]};cache.set(key,result);return result;
 }
 function remaining(dice,choice,deck){
  const picked=new Set(choice.indexes),rest=dice.filter((_,i)=>!picked.has(i)).map(d=>d.type);
  return rest.length?rest:[...deck];
 }
 function scoreAfter(c,points,extra=0){return c.mine+points+extra;}
 function terminal(c,total){return c.reply&&Math.max(total,c.theirs)>=c.target;}
 function won(c,total){return terminal(c,total)&&total>c.theirs;}
 function threshold(n,c,left){
  let t=[0,200,350,500,650,800,1000,1050][left]+(STYLES[n.style]||STYLES.steady).threshold;
  if(c.theirs-c.mine>800)t+=100;if(c.theirs>=c.target*.8)t+=100;
  return Math.max(100,t);
 }
 function badgeExtra(c,level,points){
  if(c.badge==='humility'){
   const available=!c.used||c.armed==='humility';
   return available&&points>0&&points<=300?150:0;
  }
  if(c.armed==='amplify'){
   return Math.floor(points*.25/50)*50;
  } 

  if(c.armed==='dawn')return 250;
  if(c.badge!=='dawn'||c.used)return 0;
  const total=c.mine+points;
  // Beginners spend on the first bank. Stronger players protect the token
  // until it closes a meaningful gap or boosts a substantial bank.
  if(level<=2||points>=500||total+250>=c.target||c.reply&&total+250>=c.theirs)return 250;
  return 0;
 }
  function beforeTurn(n,c){
   if(c.used)return false;

   if(c.badge==='retry'){
    return skill(n)<=2;
   }

   if(c.badge==='amplify'){
    const level=skill(n);

    if(level<=2)return true;

    if(c.reply&&c.theirs>=c.target)return true;

    if(level===3)return c.mine>=c.target*.3;

    return c.mine>=c.target*.5||
           c.theirs>=c.target*.6;
   }

   return false;
  }
 function contextValue(c,level,points,extra=0){
  const total=scoreAfter(c,points,extra);
  // Only reply turns have final, known outcomes; no premature win on first turn.
  if(terminal(c,total)){
   if(total>c.theirs)return 3*c.target;
   if(total===c.theirs)return 1.4*c.target;
   return level>=4?.04*total:.015*total;
  }
  if(level<4)return points+extra;
  // General turn utility: progression + a modest reward for crossing the target
  // and improving the lead. This is a heuristic, not a solved win probability.
  const delta=total-c.theirs,previous=c.mine-c.theirs;
  const closeness=Math.max(0,Math.min(1,Math.max(c.mine,c.theirs)/c.target));
  return points+extra+(total>=c.target?c.target*.16:0)
   +closeness*110*(Math.tanh(delta/650)-Math.tanh(previous/650));
 }
 function mustContinue(c,total){return terminal(c,total)&&total<c.theirs;}
 function buildBank(c,level,choice){
  const points=c.points+choice.score,extra=badgeExtra(c,level,points);
  return {action:'bank',indexes:choice.indexes,score:choice.score,armDawn:c.badge==='dawn'&&extra>0&&c.armed!=='dawn',points,total:scoreAfter(c,points,extra),extra};
 }
function estimate(
 n,c,level,types,points,
 protect=false,
 salvage=false,
 fixedFace=null
){
  const d=distribution(
   types,
   level>=3,
   c.badge,
   fixedFace
  ),risk=(STYLES[n.style]||STYLES.steady).risk;
  const extra=p=>badgeExtra(c,level,p);
  const gloryAvailable=
   R.TOKENS[c.badge]?.autoSalvage&&!c.used;

  const saved=p=>
   gloryAvailable?p:
   salvage?R.fishSalvage(p):0;
  const failed=contextValue(c,level,saved(points),0);
  let success=0;
  for(const e of d.events){
   const next=points+e.score;
   let value=contextValue(c,level,next,extra(next));
   // Lv5 only: a bounded second chance estimate using the next remaining count.
   // Hot dice reuse the known deck. Other second-step dice use a fair approximation;
   // no search of unseen outcomes or arbitrary runtime RNG is involved.
   if(level>=5&&!won(c,scoreAfter(c,next,extra(next)))){
    const nextTypes=e.left===6?c.deck:Array(e.left).fill('bone'),dd=distribution(nextTypes,e.left===6,c.badge);
    let v=dd.bust*contextValue(c,level,saved(next),0);
    for(const x of dd.events){const more=next+x.score;v+=x.p*contextValue(c,level,more,extra(more));}
    value+=.30*Math.max(0,v-risk*dd.bust*(next-saved(next))-value);
   }
   success+=e.p*value;
  }
  const pBust=protect?d.bust*d.bust:d.bust;
  const expected=protect?success*(1+d.bust)+pBust*failed:success+pBust*failed;
  // Personality only changes the utility of risk, not the actual odds.
  const urgency=c.reply&&c.theirs>=c.target?0:Math.max(.25,1-Math.max(0,c.theirs-c.mine)/c.target);
  return expected-risk*urgency*pBust*(points-saved(points));
 }
 function chooseReroll(n,c,level,choices){
  const count=R.TOKENS[c.badge]?.reroll||0;
  if(c.used||!count||c.dice.length<count)return null;
  const best=choices[0],force=c.reply&&c.theirs>=c.target;
  if(won(c,scoreAfter(c,c.points+best.score,badgeExtra(c,level,c.points+best.score))))return null;
  if(level<=2){
   const indexes=c.dice.map((_,j)=>j).filter(j=>!best.indexes.includes(j)).slice(0,count);
   return best.score<=150&&c.dice.length>=3&&indexes.length===count?indexes:null;
  }
  if(best.score>300&&!force)return null;
  let chosen=null,improvement=force?20:70;
  const eligible=c.dice.map((_,i)=>i).filter(i=>force||!best.indexes.includes(i));
  // Evaluate all pairs for the oak charm using the real weighted face odds.
  // Existing one-die charms use the identical expectation, with one index.
  const evaluate=indexes=>{
   const dice=c.dice.map(d=>({...d}));let ev=0;
   function visit(depth,weight){
    if(depth===indexes.length){
     const score=R.legalChoices(dice,c.badge)[0]?.score||0;
     ev+=weight*(score||-c.points);return;
    }
    const i=indexes[depth];
    for(const [v,p] of probabilities(dice[i].type,true).entries()){
     if(p){dice[i].value=v+1;visit(depth+1,weight*p);}
    }
   }
   visit(0,1);
   if(ev-best.score>improvement){improvement=ev-best.score;chosen=indexes;}
  };
  for(let i=0;i<eligible.length;i++){
   if(count===1)evaluate([eligible[i]]);
   else for(let j=i+1;j<eligible.length;j++)evaluate([eligible[i],eligible[j]]);
  }
  return chosen;
 }
 function decide(n,c){
  const level=skill(n),choices=R.legalChoices(c.dice,c.badge);
  if(!choices.length){
   if(c.used||!R.TOKENS[c.badge]?.bustRescue)return null;
   // The bust is already known; evaluate only the selected die's six possible
   // replacements. Without a successful reroll this turn is worth zero.
   let bestIndex=-1,bestValue=0;
   for(let i=0;i<c.dice.length;i++){
    const dice=c.dice.map(d=>({...d}));let value=0;
    for(const [v,p] of probabilities(dice[i].type,level>=3).entries()){
     dice[i].value=v+1;
     const score=R.legalChoices(dice,c.badge)[0]?.score||0;
     if(score)value+=p*(contextValue(c,level,c.points+score)-contextValue(c,level,0));
    }
    if(value>bestValue){bestValue=value;bestIndex=i;}
   }
   return bestIndex<0?null:{action:'reroll',index:bestIndex};
  }
  const best=choices[0],bestBank=buildBank(c,level,best);
  // Avoid deliberately banking a loss or rolling away a completed winning reply.
  if(won(c,bestBank.total))return bestBank;

  const token=R.TOKENS[c.badge];
  // Forgery seal
if(c.badge==='forgery'&&!c.used){
 let selected=null;
 let improvement=level<=2?100:50;

 for(let i=0;i<c.dice.length;i++){
  for(let j=0;j<c.dice.length;j++){
   if(i===j)continue;
   if(c.dice[i].value===c.dice[j].value)continue;

   const changed=c.dice.map((d,k)=>
    k===i?{...d,value:c.dice[j].value}:d
   );

   const score=
    R.legalChoices(changed,c.badge)[0]?.score||0;

   if(!score)continue;

   const next={...c,dice:changed,used:true};
   const nextBank=buildBank(
    next,level,R.legalChoices(changed,c.badge)[0]
   );

   if(won(next,nextBank.total)){
    return {action:'copy-face',index:i,source:j};
   }

   const gain=score-best.score;

   if(gain>improvement){
    improvement=gain;
    selected={action:'copy-face',index:i,source:j};
   }
  }
 }

 if(selected)return selected;
}

  // Valcaron unique badge: rod
  if(token?.convertAll&&!c.used){
   const converted=R.convertDice(c.dice,c.badge);
   const changed=converted.some(
    (d,i)=>d.value!==c.dice[i].value
   );

   if(changed){
    const alts=R.legalChoices(converted,c.badge);

    if(alts.length){
     const next={...c,dice:converted,used:true};
     const nextBank=buildBank(next,level,alts[0]);

     // Secure a winning final reply.
     if(won(next,nextBank.total)){
      return {action:'convert-all'};
     }

     if(level<=3){
      const gain=alts[0].score-best.score;
      const cost=level<=2?100:50;

      if(gain>cost){
       return {action:'convert-all'};
      }
     }else{
      // Compare banking and continuing with either roll.
      const value=(ctx,list)=>{
       let result=-Infinity;

       for(const choice of list){
        const bank=buildBank(ctx,level,choice);
        const types=remaining(
         ctx.dice,choice,ctx.deck
        );

        if(!mustContinue(ctx,bank.total)){
         result=Math.max(
          result,
          contextValue(
           ctx,level,bank.points,bank.extra
          )
         );
        }

        result=Math.max(
         result,
         estimate(
          n,ctx,level,types,bank.points,false,false
         )
        );
       }

       return result;
      };

      const oldValue=value(
       {...c,used:true},choices
      );
      const newValue=value(next,alts);

      if(newValue>oldValue+60){
       return {action:'convert-all'};
      }
     }
    }
   }
  }



  if((c.badge==='compass'||token?.set||token?.shift)&&!c.used){
   let index=-1,improvement=level<=2?100:50;

   for(let i=0;i<c.dice.length;i++){
    const current=c.dice[i].value;
    const next=token.shift
     ?current+token.shift
     :token.set||7-current;

    if(next<1||next>6||next===current)continue;

    const changed=c.dice.map((d,j)=>
     j===i?{...d,value:next}:d
    );

    const score=R.legalChoices(changed,c.badge)[0]?.score||0;
    const gain=score?score-best.score:-c.points-best.score;

    if(gain>improvement||(score&&won(c,c.mine+c.points+score))){
     improvement=gain;
     index=i;
     if(won(c,c.mine+c.points+score))break;
    }
   }

   if(index>=0)return {action:'flip',index};
  }
  if(R.TOKENS[c.badge]?.flipAll&&!c.used){
   const flipped=c.dice.map(d=>({...d,value:7-d.value})),next={...c,dice:flipped,used:true},alts=R.legalChoices(flipped,c.badge);
   if(alts.length){
    const value=(ctx,list)=>{
     let result=-Infinity;
     for(const choice of list){
      const bank=buildBank(ctx,level,choice),types=remaining(ctx.dice,choice,ctx.deck);
      if(won(ctx,bank.total))return 1e9+bank.total;
      if(!mustContinue(ctx,bank.total))result=Math.max(result,contextValue(ctx,level,bank.points,bank.extra));
      result=Math.max(result,estimate(n,ctx,level,types,bank.points,false,false));
     }
     return result;
    };
    const oldValue=value({...c,used:true},choices),newValue=value(next,alts);
    if(newValue>oldValue+60)return {action:'flip-all'};
   }
  }
  const reroll=chooseReroll(n,c,level,choices);
  if(reroll!==null)return reroll.length===1?{action:'reroll',index:reroll[0]}:{action:'reroll',indexes:reroll};
  if(level===1){
   const left=remaining(c.dice,best,c.deck).length,p=bestBank.points;
   if(!mustContinue(c,bestBank.total)&&(bestBank.total>=c.target||p>=threshold(n,c,left)||left===1&&p>=150))
    return bestBank;
   return {action:'roll',indexes:best.indexes,score:best.score,...(c.badge==='fish'&&!c.used&&p>=400&&left<=3?{armFish:true}:{})};
  }
  let chosen=null,bestValue=-Infinity;
  const consider=(action,value)=>{if(value>bestValue+1e-7){chosen=action;bestValue=value;}};
  // Lv2 sees only highest immediate combination plus single scoring dice.
  // Lv3+ compares every legal subset including those keeping more dice alive.
  const candidates=level===2?choices.filter((x,i)=>i===0||x.indexes.length===1):choices;
  for(const choice of candidates){
   const bank=buildBank(c,level,choice),types=remaining(c.dice,choice,c.deck);
   if(!mustContinue(c,bank.total))consider(bank,contextValue(c,level,bank.points,bank.extra));
   const action={action:'roll',indexes:choice.indexes,score:choice.score};
   const protectedAlready=c.armed==='retry';
   const fishAlready=c.armed==='fish';
   let utility=estimate(n,c,level,types,bank.points,protectedAlready,fishAlready);
   // Modest bias toward banking when the on-table target is already reached.
   if(level<4&&bank.total>=c.target&&!mustContinue(c,bank.total))utility-=150;
   consider(action,utility);

if(
 c.retainSupported===true&&
 !c.used&&
 R.TOKENS[c.badge]?.retain
){
 const retain=R.TOKENS[c.badge].retain;

 const rest=c.dice
  .map((d,i)=>({d,i}))
  .filter(x=>!choice.indexes.includes(x.i));

 if(rest.length>=2){
  for(const {d,i} of rest){
   if(!retain.faces.includes(d.value)){
    continue;
   }

   const rollTypes=rest
    .filter(x=>x.i!==i)
    .map(x=>x.d.type);

   const cost=
    c.reply&&c.theirs>=c.target
     ?15
     :45;

   const value=estimate(
    n,
    c,
    level,
    rollTypes,
    bank.points,
    false,
    false,
    d.value
   );

   consider(
    {...action,retainIndex:i},
    value-cost
   );
  }
 }
}
   if(!protectedAlready&&c.badge==='retry'&&!c.used&&level>=3){
    const protectedValue=estimate(n,c,level,types,bank.points,true);
    // Preserve an unused one-shot badge unless it creates useful value.
    const cost=c.reply&&c.theirs>=c.target?25:110;
    consider({...action,armRetry:true},protectedValue-cost);
   }
   if(!fishAlready&&c.badge==='fish'&&!c.used){
    const salvageValue=estimate(n,c,level,types,bank.points,false,true);
    // The fish saves this turn only. Spend it when expected recovery is worth it.
    const cost=c.reply&&c.theirs>=c.target?15:65;
    consider({...action,armFish:true},salvageValue-cost);
   }
  }
  return chosen||{action:'roll',indexes:best.indexes,score:best.score};
 }
 return Object.freeze({LEVELS,STYLES,distribution,remaining,decide,beforeTurn});
});

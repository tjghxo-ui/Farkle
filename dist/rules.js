/* Shared dice catalog and rules, independent of browser or AI. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.FarkleRules=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TYPES={
 bone:{name:'뼈 주사위',desc:'기본 주사위 · 모든 눈의 확률이 동일',weights:[1,1,1,1,1,1],price:6,material:'표백된 뼈'},
 ember:{name:'불씨 주사위',desc:'1이 조금 더 자주 나온다.',weights:[2.3,1,1,1,1,1],price:65,material:'붉은 점토'},
 jade:{name:'이끼 주사위',desc:'5가 조금 더 자주 나온다.',weights:[1,1,1,1,2.3,1],price:65,material:'녹색 도자기'},
 brass:{name:'황동 주사위',desc:'1과 5에 고르게 치우친다.',weights:[1.65,1,1,1,1.65,1],price:95,material:'두드린 황동'},
 onyx:{name:'흑요석 주사위',desc:'6이 자주 나와 큰 조합을 노리기 좋다.',weights:[1,1,1,1,1,2.8],price:80,material:'광택 낸 흑요석'},
 ivory:{name:'순례자의 주사위',desc:'2와 3이 더 자주 나온다. 조합형 주사위.',weights:[1,2,2,1,1,1],price:55,material:'상아색 목재'},
 farmer:{name:'농부의 주사위',desc:'1과 5가 조금 더 자주 나온다.',weights:[3,2,2,2,3,2],price:24,material:'거친 나무'},
 wood:{name:'소박한 목제 주사위',desc:'2·3·4가 조금 더 자주 나온다.',weights:[2,3,3,3,2,2],price:36,material:'잘 다듬은 나무'},
 oldwood:{name:'오래된 목제 주사위',desc:'6에 약간 편향된 낡은 주사위.',weights:[2,2,2,2,2,4],price:40,material:'오래된 짙은 목재'},
 shepherd:{name:'양치기의 주사위',desc:'3과 5에 조금 더 편향된 주사위.',weights:[2,2,3,2,3,2],price:32,material:'뿔과 뼈'},
 wetwood:{name:'물먹은 주사위',desc:'2와 4에 편향된다.',weights:[2,5,2,5,2,2],price:32,material:'물먹은 목재'},
 shell:{name:'조개껍데기 주사위',desc:'5와 3이 자주 나온다.',weights:[2,2,3,2,5,2],price:55,material:'조개껍데기'},
 whalebone:{name:'고래뼈 주사위',desc:'6에 크게 편향된다.',weights:[2,1,1,2,1,5],price:80,material:'고래뼈'},
 sinker:{name:'그물추 주사위',desc:'짝수에 편향된다.',weights:[1,3,1,3,1,3],price:40,material:'무거운 금속'},
 sailor:{name:'선원의 주사위',desc:'1과 6에 고르게 치우친다.',weights:[4,2,2,2,2,4],price:65,material:'바닷물에 닳은 목재'},
 coral:{name:'산호 주사위',desc:'3과 5에 크게 편향된다.',weights:[1,1,4,1,4,1],price:100,material:'붉은 산호'}
};
const TOKENS={
 retry:{name:'재기의 인장',desc:'활성화 후 다음 파클 1회를 무효화하고 같은 주사위를 다시 던진다.',price:30,kind:'general',icon:'✦'},
 dawn:{name:'여명의 인장',desc:'활성화 후 다음 점수 확정에 250점을 더한다. 파클이 발생하면 효과가 사라진다.',price:110,kind:'general',icon:'✺'},
 smith:{name:'장인의 인장',desc:'굴린 주사위 중 선택한 1개를 즉시 다시 굴린다.',price:90,kind:'general',reroll:1,icon:'⚒'},
 luck:{name:'소박한 행운의 징표',desc:'한 판에 한 번, 선택한 주사위 1개를 다시 굴린다.',price:48,kind:'general',reroll:1,icon:'✧'},
 oak:{name:'참나무 징표',desc:'한 판에 한 번, 선택한 주사위 2개를 다시 굴린다. 에드먼드가 직접 깎았다.',kind:'unique',reroll:2,icon:'◆'},
 fish:{name:'축축한 생선',desc:'빈 그물 · 활성화한 차례에 파클이 나면 이번 차례에 모은 점수의 절반을 확정한다.',kind:'unique',icon:'◇'},
 compass:{name:'고장 난 나침반',desc:'한 판에 한 번, 선택한 주사위 하나를 정반대 눈으로 바꾼다. (1↔6, 2↔5, 3↔4)',kind:'unique',flip:1,icon:'✦'}
};
function scoring(vals){
 if(!vals.length)return 0;
 const c=Array(7).fill(0);for(const v of vals)c[v]++;
 const counts=c.slice(1);
 if(vals.length===6){
   if(counts.every(n=>n===1))return 1500;
   if(counts.filter(n=>n===2).length===3)return 1500;
   if(counts.filter(n=>n===3).length===2)return 2500;
 }
 let score=0;
 for(let n=1;n<=6;n++){
   let k=c[n];if(k>=3){score+=(n===1?1000:n*100)*2**(k-3);k=0;}
   if(k){if(n===1)score+=k*100;else if(n===5)score+=k*50;else return -1;}
 }
 return score;
}
function legalChoices(dice){
 let choices=[];for(let mask=1;mask<(1<<dice.length);mask++){
   let indexes=[];for(let i=0;i<dice.length;i++)if(mask&(1<<i))indexes.push(i);
   const score=scoring(indexes.map(i=>dice[i].value));
   if(score>0)choices.push({indexes,score});
 }return choices.sort((a,b)=>b.score-a.score||a.indexes.length-b.indexes.length);
}
function rollValue(type,rng=Math.random){let w=TYPES[type].weights,d=rng()*w.reduce((a,b)=>a+b,0);for(let i=0;i<6;i++){d-=w[i];if(d<0)return i+1;}return 6;}
// Preserve exact half of the unbanked turn score, including 25-point increments.
function fishSalvage(points){return Math.floor(Math.max(0,points)/2);}
return Object.freeze({TYPES,TOKENS,scoring,legalChoices,rollValue,fishSalvage});
});

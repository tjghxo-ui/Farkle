/* Shared dice catalog and rules, independent of browser or AI. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.FarkleRules=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TYPES={
 amethyst:{"name":"자수정 주사위","desc":"아름다운 물건이 반드시 쓸모없는 것은 아니다.","weights":[4,2,2,2,5,3],"price":150,"material":"자수정","image":"assets/dice/amethyst.webp"},
 navigator:{"name":"항해사의 주사위","desc":"바람의 방향은 선택할 수 없어도 항로는 선택할 수 있다.","weights":[5,2,2,2,2,6],"price":110,"material":"남색 착색 목재","image":"assets/dice/navigator.webp"},
 golden:{"name":"황금 주사위","desc":"값이 비싸다고 해서 1이 더 잘 나오는 것은 아니다.","weights":[3,3,3,3,3,3],"price":300,"material":"황금","image":"assets/dice/golden.webp"},
 ivorytusk:{"name":"상아의 주사위","desc":"먼 남쪽 땅에서 가져온 상아로 만든 주사위. 그곳에는 긴 코를 가진 괴물이 산다고 한다.","weights":[5,2,4,4,5,4],"price":110,"material":"상아","image":"assets/dice/ivorytusk.webp"},
 rose:{"name":"장미의 주사위","desc":"어떤 여인들은 꽃보다 결과를 더 중요하게 여긴다.","weights":[6,2,2,2,2,2],"price":220,"material":"포도주빛으로 착색한 뼈","image":"assets/dice/rose.webp"},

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
 whalebone:{name:'고래뼈 주사위',desc:'6에 크게 편향된다.',weights:[2,1,1,2,1,5],price:80,material:'고래뼈',image:'assets/dice/whalebone.webp'},
 sinker:{name:'그물추 주사위',desc:'짝수에 편향된다.',weights:[1,3,1,3,1,3],price:40,material:'무거운 금속'},
 sailor:{name:'선원의 주사위',desc:'1과 6에 고르게 치우친다.',weights:[4,2,2,2,2,4],price:65,material:'바닷물에 닳은 목재'},
 coral:{name:'산호 주사위',desc:'3과 5에 크게 편향된다.',weights:[1,1,4,1,4,1],price:100,material:'붉은 산호'},
 mercenary:{name:'용병의 주사위',desc:'전장에서 돌아온 자들에게는 운도 실력이다.',weights:[3, 2, 2, 2, 5, 6],price:85,material:'낡은 뼈',image:'assets/dice/mercenary.webp'},
 bard:{name:'악사의 주사위',desc:'세 번의 박수와 세 번의 야유.',weights:[2, 2, 5, 2, 2, 5],price:90,material:'어두운 목재',image:'assets/dice/bard.webp'},
 hawthorn:{name:'산사나무 주사위',desc:'가시를 잘라내고 남은 나무로 만들었다.',weights:[5, 3, 2, 3, 2, 2],price:75,material:'산사나무',image:'assets/dice/hawthorn.webp'},
 knight:{name:'기사의 주사위',desc:'기사의 명예는 주사위 위에서도 지켜져야 한다.',weights:[3, 2, 4, 2, 3, 4],price:85,material:'아이보리 뼈',image:'assets/dice/knight.webp'},
 pilgrimred:{name:'순례길의 주사위',desc:'길을 걷는 자에게는 하루의 쉼도 축복이다.',weights:[4, 3, 3, 3, 4, 3],price:65,material:'붉게 착색한 뼈',image:'assets/dice/pilgrimred.webp'},
 lion:{name:'사자의 주사위',desc:'왕의 얼굴보다 사자의 얼굴을 새기기 쉬웠던 모양이다.',weights:[4, 1, 2, 2, 4, 5],price:125,material:'검은 뼈',image:'assets/dice/lion.webp'},
 silver:{name:'백은의 주사위',desc:'은빛은 쉽게 흐려져도 값은 쉽게 떨어지지 않는다.',weights:[6, 2, 2, 2, 5, 3],price:225,material:'은테를 두른 뼈',image:'assets/dice/silver.webp'},
 painted:{name:'채색 주사위',desc:'색을 입히는 데에는 상당한 정성을 들인 듯하다.',weights:[3, 2, 3, 2, 3, 2],price:65,material:'천연 안료 목재',image:'assets/dice/painted.webp'},
 dragonbone:{name:'용골 주사위',desc:'정말 용의 뼈인지는 용만이 알 것이다.',weights:[2, 1, 2, 1, 3, 6],price:140,material:'정체불명의 뼈',image:'assets/dice/dragonbone.webp'},
 leadweight:{name:'납추 주사위',desc:'4가 자주 나온다.',weights:[2,2,2,6,2,2],price:65,material:'무광 회색 금속',image:'assets/dice/leadweight.webp'},
 trickwood:{name:'눈속임 주사위',desc:'훔친 물건이라고 주장하지만 밑면에는 잡화점의 가격표가 남아 있다.',weights:[4,3,2,2,4,3],price:35,material:'낡은 목재',image:'assets/dice/trickwood.webp'},
 mask:{name:'가면의 주사위',desc:'주사위에도 숨기고 싶은 얼굴이 있는 모양이다.',weights:[4, 2, 2, 2, 4, 4],price:90,material:'자주색 목재',image:'assets/dice/mask.webp'},

 // Valcaron dice
 marble:{name:'대리석 주사위',desc:'',weights:[2,2,2,1,1,1],price:65,material:'대리석',image:'assets/dice/marble.webp'},
 painter:{name:'화가의 주사위',desc:'물감이 마르기도 전에 굴린 모양이다.',weights:[1,1,1,1,1,1],price:0,material:'물감이 묻은 목재',image:'assets/dice/painter.webp'},
 dollmaker:{name:'인형 장인의 주사위',desc:'',weights:[1,1,1,1,2,1],price:35,material:'부드럽게 다듬은 목재',image:'assets/dice/dollmaker.webp'},
 balance:{name:'균형의 주사위',desc:'',weights:[5,3,3,3,3,5],price:75,material:'금테를 두른 뼈',image:'assets/dice/balance.webp'}, lapis:{name:'청금석 주사위',desc:'',weights:[1,1,1,1,1,3],price:90,material:'청금석',image:'assets/dice/lapis.webp'},
 unfinished:{name:'미완성 주사위',desc:'',weights:[1,3,1,1,1,1],price:15,material:'덜 다듬은 목재',image:'assets/dice/unfinished.webp'},

 engraved:{name:'세공 주사위',desc:'',weights:[2,1,1,1,2,1],price:100,material:'정교하게 세공한 뼈',image:'assets/dice/engraved.webp'},

 // Aureliuskloster dice
 grapevine:{name:'포도나무 주사위',desc:'포도를 맺지 못하게 된 가지에도 쓸모는 있다.',weights:[3,2,2,2,2,2],price:30,material:'포도나무',image:'assets/dice/grapevine.webp'},
 barrel:{name:'술통 주사위',desc:'아직 희미하게 포도주 냄새가 난다.',weights:[2,2,2,2,3,2],price:25,material:'포도주에 물든 목재',image:'assets/dice/barrel.webp'},
 monastery:{name:'수도원 주사위',desc:'수도사들이 여가 시간에 깎아 만든 주사위.',weights:[4,3,3,2,4,3],price:35,material:'잘 다듬은 목재',image:'assets/dice/monastery.webp'},
 
 // Outlaw Hideout dice
 goblin:{
   name:'고블린 주사위',
   desc:'고블린이 직접 칠했다.',
   weights:[1,4,4,4,1,2],
   price:45,
   material:'초록색으로 칠한 목재',
   image:'assets/dice/goblin-die.webp'
 },
 fraud:{
   name:'사기 주사위',
   desc:'사기를 당한 듯하다.',
   weights:[1,1,1,1,1,1],
   price:30,
   material:'금테를 두른 뼈',
   image:'assets/dice/fraud.webp'
 },
 devil:{
   name:'악마의 주사위',
   desc:'천국과 지옥 사이에는 아무것도 없는 듯하다.',
   weights:[6,1,1,1,1,6],
   price:500,
   material:'정체불명의 붉은 물질',
   image:'assets/dice/devil.webp'
 },
};

const TOKENS={
 inspection:{name:"검수의 인장",desc:"2·4·6을 200점 조합으로 인정한다. 한 굴림에 한 번, 다른 족보와 중복되지 않는다.",flavor:"모든 물건은 정해진 절차에 따라 확인되어야 한다.",price:180,kind:"general",passive:true,combinations:[{faces:[2,4,6],points:200}]},
 retry:{name:'재기의 인장',desc:'활성화 후 다음 파클 1회를 무효화하고 같은 주사위를 다시 던진다.',price:70,kind:'general',icon:'✦'},
 dawn:{name:'여명의 인장',desc:'활성화 후 다음 점수 확정에 250점을 더한다. 파클이 발생하면 효과가 사라진다.',price:110,kind:'general',icon:'✺'},
 smith:{name:'장인의 인장',desc:'한 판에 한 번, 선택한 주사위 1개를 다시 굴린다. 파클이 발생한 직후에도 사용할 수 있다.',price:90,kind:'general',reroll:1,bustRescue:true,icon:'⚒'},
 luck:{name:'소박한 행운의 징표',desc:'한 판에 한 번, 선택한 주사위 1개를 다시 굴린다.',price:48,kind:'general',reroll:1,icon:'✧'},
 oak:{name:'참나무 징표',desc:'한 판에 한 번, 선택한 주사위 2개를 다시 굴린다.',flavor:'어설픈 솜씨로 깎은 듯하다.',kind:'unique',reroll:2,icon:'◆'},
 fish:{name:'축축한 생선',desc:'활성화한 차례에 파클이 나면 이번 차례에 모은 점수의 절반을 확정한다.',flavor:'징표를 규정하는 법은 아직 없다.',kind:'unique',icon:'◇'},
 compass:{name:'고장 난 나침반',desc:'한 판에 한 번, 선택한 주사위 하나를 정반대 눈으로 바꾼다. (1↔6, 2↔5, 3↔4)',flavor:'가리키지 않더라도, 마음은 길을 안다.',kind:'unique',flip:1,icon:'✦'},
 applause:{name:'근면의 인장',desc:'활성화 후 이번 차례에 모든 주사위를 사용하면 350점을 더한다.',price:120,kind:'general'},
 royalring:{name:'낡은 인장 반지',desc:'선택한 주사위 하나를 1로 바꾼다.',flavor:'전설에 따르면, 크렌델레프 1세는 항상 반지를 착용하고 다녔다.',kind:'unique',set:1},
 temperance:{name:'절제의 인장',desc:'활성화 후 다음 점수 확정에 남은 주사위당 50점, 최대 250점을 더한다.',price:95,kind:'general'},
 humility:{name:'겸손의 인장',desc:'활성화 후 이번 차례에 300점 이하의 양수 점수를 확정하면 150점을 더한다.',price:75,kind:'general'},
 courage:{name:'용기의 인장',desc:'활성화 후 다음 굴림에서 점수가 되는 눈이 나오면 300점을 더한다.',price:120,kind:'general'},
 patience:{name:'인내의 인장',desc:'활성화한 차례에 파클이 나면 이번 차례 점수의 절반을 최대 500점까지 확정한다.',price:110,kind:'general'},
 mercy:{name:'자비의 인장',desc:'선택한 주사위 하나를 5로 바꾼다.',price:135,kind:'general',set:5},
 abundance:{name:'풍요의 인장',desc:'활성화 후 다음 굴림에 평범한 뼈 주사위 하나를 추가한다.',price:150,kind:'general'},
 harmony:{name:'조화의 인장',desc:'활성화 후 다음에 보관하는 점수 조합의 점수를 두 배로 한다.',price:150,kind:'general'},
 deception:{name:'기만의 인장',desc:'선택한 주사위 하나를 6으로 바꾼다.',price:125,kind:'general',set:6},
 anchor:{name:'닻의 인장',desc:'한 판에 한 번, 선택한 주사위 하나를 4로 바꾼다.',price:95,kind:'general',set:4},
 pact:{name:'밀약의 인장',desc:'4·4·5를 350점 조합으로 인정한다. 한 굴림에 한 번, 다른 족보와 중복되지 않는다.',flavor:'서로의 이름을 모르는 편이 오래 거래할 수 있는 법이다.',price:180,kind:'general',passive:true,combinations:[{faces:[4,4,5],points:350}]},
 piratecompass:{name:'해적의 나침반',desc:'한 판에 한 번, 현재 굴려둔 모든 주사위를 반대 눈으로 뒤집는다. (1↔6, 2↔5, 3↔4)',flavor:'자침이 항상 서쪽을 가리킨다면 북쪽도 알 수 있다.',kind:'unique',flipAll:true},
 twins:{name:'쌍환의 인장',desc:'2와 5를 200점 조합으로 인정한다. 한 번의 굴림에서 한 조합만 적용하며 기존 족보와 중복 계산하지 않는다.',price:180,kind:'general',passive:true,combinations:[{faces:[2,5],points:200}]},

 // Valcaron general badges
 ascend:{name:'상승의 인장',desc:'선택한 주사위 하나의 눈을 1 증가시킨다. 6에는 사용할 수 없다.',price:100,kind:'general',shift:1,icon:'↑'},
 descend:{name:'하강의 인장',desc:'선택한 주사위 하나의 눈을 1 감소시킨다. 1에는 사용할 수 없다.',price:110,kind:'general',shift:-1,icon:'↓'},
 novice:{name:'미숙의 인장',desc:'선택한 주사위 하나를 2로 바꾼다.',price:65,kind:'general',set:2},
 initiative:{name:'선점의 인장',desc:'경기 시작 시 300점의 확정 점수를 획득한다.',price:110,kind:'general',passive:true,startPoints:300},
 amplify:{name:'증폭의 인장',desc:'첫 굴림 이전에 사용한다. 이번 차례에 확정하는 점수가 25% 증가한다.',price:150,kind:'general'},

 trinity:{name:'삼위의 인장',desc:'2·3·4를 200점 조합으로 인정한다. 한 굴림에 한 번, 다른 족보와 중복되지 않는다.',price:180,kind:'general',passive:true,combinations:[{faces:[2,3,4],points:200}]},

 // Outlaw Hideout general badges
 thief:{
   name:'도둑의 인장',
   desc:'3·5를 200점 조합으로 인정한다. 한 굴림에 한 번, 다른 족보와 중복되지 않는다.',
   price:160,
   kind:'general',
   passive:true,
   combinations:[{faces:[3,5],points:200}]
 },
 forgery:{
   name:'위조의 인장',
   desc:'한 판에 한 번, 선택한 주사위 하나의 눈을 다른 주사위의 눈과 동일하게 바꾼다.',
   price:140,
   kind:'general',
   copyFace:true
 },

 // Outlaw Hideout unique badge
 glory:{
   name:'영광',
   desc:'한 판에 한 번, 누적 점수가 있는 상태에서 파클이 발생하면 이번 차례에 모은 점수를 전부 확정한다.',
   flavor:'찢어진 흔적은 곧 그대들에도 도래하리라',
   kind:'unique',
   autoSalvage:true
 },

 // Saint Aurelius Monastery general badges
 prudence:{
   name:'신중의 인장',
   desc:'한 판에 한 번, 다음 재굴림에서 선택한 주사위 하나의 눈을 유지한다. 2·3·4·6에만 사용할 수 있다.',
   price:130,
   kind:'general',
   retain:{faces:[2,3,4,6],count:1}
 },

 piety:{
   name:'경건의 인장',
   desc:'1·3·5를 250점 조합으로 인정한다. 한 굴림에 한 번, 다른 족보와 중복되지 않는다.',
   price:180,
   kind:'general',
   passive:true,
   combinations:[{faces:[1,3,5],points:250}]
 },

 justice:{
   name:'정의의 인장',
   desc:'2가 3개 이상인 동일 눈금 족보에 200점을 더한다.',
   price:150,
   kind:'general',
   passive:true,
   kindBonus:{face:2,min:3,points:200}
 },

 // Saint Aurelius Monastery unique badge
 divinity:{
   name:'신성의 징표',
   desc:'한 판에 한 번, 현재 굴린 모든 2를 1로 바꾼다.',
   flavor:'우리 죄를 사하여 주시옵고...',
   kind:'unique',
   convertAll:{faces:[2],to:1}
 },

 // Valcaron unique badges
 rod:{
  name:'우람한 봉',
  desc:'한 판에 한 번, 현재 굴린 눈이 3 이하인 주사위를 모두 6으로 바꾼다.',
  flavor:'작은 주름 하나조차 허투루 다루지 않은 치밀함이 엿보인다.',
  kind:'unique',
  convertAll:{faces:[1,2,3],to:6}
 },
 libra:{
  name:'천칭자리의 징표',
  desc:'대결 내내 상대의 일반 및 특수 징표 효과를 무효화한다.',
  flavor:'어느 쪽으로도 기울지 않는다.',
  kind:'unique',
  passive:true,
  suppressOpponent:true
 }
};

function standardScore(vals,badge=null){
 if(!vals.length)return 0;

 const c=Array(7).fill(0);
 for(const v of vals)c[v]++;

 const counts=c.slice(1);

 if(vals.length===6){
   if(counts.every(n=>n===1))return 1500;
   if(counts.filter(n=>n===2).length===3)return 1500;
   if(counts.filter(n=>n===3).length===2)return 2500;
 }

 const bonus=TOKENS[badge]?.kindBonus;
 let score=0;

 for(let n=1;n<=6;n++){
   let k=c[n];

   if(k>=3){
     score+=(n===1?1000:n*100)*2**(k-3);

     if(bonus&&n===bonus.face&&k>=bonus.min){
       score+=bonus.points;
     }

     k=0;
   }

   if(k){
     if(n===1)score+=k*100;
     else if(n===5)score+=k*50;
     else return -1;
   }
 }

 return score;
}
function baseScore(vals,badge=null){
 let best=standardScore(vals,badge);
 const n=vals.length;

 if(n===7){
   for(let i=0;i<n;i++){
     const a=standardScore(
       vals.filter((_,j)=>j!==i),
       badge
     );

     const b=standardScore([vals[i]],badge);

     if(a>0&&b>0){
       best=Math.max(best,a+b);
     }
   }
 }

 return best;
}
// Any passive badge can supply fixed scoring patterns. At most one pattern
// applies per selected roll; all remaining dice must be fully covered by
// standard scoring. Compare the complete totals rather than double-counting.
function passiveCombinations(badge){return TOKENS[badge]?.passive?TOKENS[badge].combinations||[]:[];}
function scoring(vals,badge=null){
 let best=baseScore(vals,badge);

 for(const {faces,points} of passiveCombinations(badge)){
   const rest=[...vals];
   let matched=true;

   for(const face of faces){
     const i=rest.indexOf(face);

     if(i<0){
       matched=false;
       break;
     }

     rest.splice(i,1);
   }

   if(!matched)continue;

   const extra=baseScore(rest,badge);

   if(extra>=0){
     best=Math.max(best,points+extra);
   }
 }

 return best;
}
function legalChoices(dice,badge=null){
 let choices=[];for(let mask=1;mask<(1<<dice.length);mask++){
   let indexes=[];for(let i=0;i<dice.length;i++)if(mask&(1<<i))indexes.push(i);
   const score=scoring(indexes.map(i=>dice[i].value),badge);
   if(score>0)choices.push({indexes,score});
 }return choices.sort((a,b)=>b.score-a.score||a.indexes.length-b.indexes.length);
}
function rollValue(type,rng=Math.random){let w=TYPES[type].weights,d=rng()*w.reduce((a,b)=>a+b,0);for(let i=0;i<6;i++){d-=w[i];if(d<0)return i+1;}return 6;}
// Preserve exact half of the unbanked turn score, including 25-point increments.
function fishSalvage(points){return Math.floor(Math.max(0,points)/2);}

 // Transform all matching dice without mutating the original roll.
 function convertDice(dice,badge){
  const effect=TOKENS[badge]?.convertAll;
  if(!effect)return dice.map(d=>({...d}));

  return dice.map(d=>({
   ...d,
   value:effect.faces.includes(d.value)?effect.to:d.value
  }));
 }

 return Object.freeze({
  TYPES,TOKENS,scoring,legalChoices,
  passiveCombinations,rollValue,fishSalvage,
  convertDice
 });
});


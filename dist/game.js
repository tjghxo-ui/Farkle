'use strict';
const TYPES={
 bone:{name:'뼈 주사위',desc:'기본 주사위 · 모든 눈의 확률이 동일',weights:[1,1,1,1,1,1],price:0,material:'표백된 뼈'},
 ember:{name:'불씨 주사위',desc:'1이 조금 더 자주 나온다.',weights:[2.3,1,1,1,1,1],price:65,material:'붉은 점토'},
 jade:{name:'이끼 주사위',desc:'5가 조금 더 자주 나온다.',weights:[1,1,1,1,2.3,1],price:65,material:'녹색 도자기'},
 brass:{name:'황동 주사위',desc:'1과 5에 고르게 치우친다.',weights:[1.65,1,1,1,1.65,1],price:95,material:'두드린 황동'},
 onyx:{name:'흑요석 주사위',desc:'6이 자주 나와 큰 조합을 노리기 좋다.',weights:[1,1,1,1,1,2.8],price:80,material:'광택 낸 흑요석'},
 ivory:{name:'순례자의 주사위',desc:'2와 3이 더 자주 나온다. 조합형 주사위.',weights:[1,2,2,1,1,1],price:55,material:'상아색 목재'}
};
const TOKENS={
 retry:{name:'재기의 인장',desc:'활성화 후 다음 파클 1회를 무효화하고 같은 주사위를 다시 던진다.',price:0,icon:'✦'},
 dawn:{name:'여명의 인장',desc:'활성화 후 다음 점수 확정에 250점을 더한다. 파클이 발생하면 효과가 사라진다.',price:110,icon:'✺'},
 smith:{name:'장인의 인장',desc:'굴린 주사위 중 선택한 1개를 즉시 다시 굴린다.',price:90,icon:'⚒'}
};
const TARGET=3000;
const $=id=>document.getElementById(id);
function getDefault(){return {coins:250,owned:{bone:6,ember:1,jade:1},deck:['bone','bone','bone','bone','ember','jade'],tokens:['retry'],token:'retry',wins:0,losses:0,sound:true};}
function load(){try{let data=JSON.parse(localStorage.getItem('ember-farkle-v1'));if(data&&Array.isArray(data.deck)&&data.deck.length===6&&data.deck.every(t=>TYPES[t])&&TOKENS[data.token]&&Number.isFinite(data.coins))return {...getDefault(),...data}}catch{}return getDefault()}
let profile=load();
function save(){try{localStorage.setItem('ember-farkle-v1',JSON.stringify(profile))}catch{}}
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
let state={phase:'lobby',side:'player',round:1,scores:{player:0,ai:0},points:0,held:[],dice:[],selection:new Set(),stake:25,tokenUsed:false,armed:null,match:0,logs:[]};
const aiDeck=['bone','bone','bone','bone','bone','ember'];
let audio;
function sound(type='clack'){
 if(!profile.sound)return;
 try{
  audio??=new (window.AudioContext||window.webkitAudioContext)();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  const n=audio.currentTime;
  if(type==='select'){
   let osc=audio.createOscillator(),g=audio.createGain();osc.type='triangle';osc.frequency.setValueAtTime(460,n);osc.frequency.exponentialRampToValueAtTime(185,n+.055);g.gain.setValueAtTime(.065,n);g.gain.exponentialRampToValueAtTime(.001,n+.08);osc.connect(g).connect(audio.destination);osc.start(n);osc.stop(n+.09);return;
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
 el.setAttribute('aria-label',TYPES[type].name+' '+value+(opts.selected?' 선택됨':''));
 el.title=TYPES[type].name+' · '+value;
 if(opts.click){el.setAttribute('aria-pressed',!!opts.selected);el.addEventListener('click',opts.click)}
 if(opts.selected)el.classList.add('selected');
 if(opts.rolling){el.classList.add('rolling');el.style.setProperty('--delay',(opts.delay||0)+'ms');el.style.setProperty('--startx',(opts.startx||0)+'px')}
 let cube=document.createElement('div');cube.className='cube';for(let i=1;i<=6;i++){let face=document.createElement('div');face.className='face face'+i;for(let p=0;p<9;p++){let pip=document.createElement('div');pip.className='pip'+(pipPos[i].includes(p)?' on':'');face.append(pip)}cube.append(face)}el.append(cube);return el;
}
function getDeck(side=state.side){return side==='player'?profile.deck:aiDeck;}
function diceFor(types){return types.map((type,i)=>({type,value:rollValue(type),rot:Math.round((Math.random()-.5)*24),key:i}))}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function log(msg,kind=''){state.logs.unshift({msg,kind});state.logs=state.logs.slice(0,12);renderHistory()}
function notice(msg,kind=''){let e=$('notice');e.textContent=msg;e.className='notice '+kind}
function selectScore(){return scoring([...state.selection].map(i=>state.dice[i].value))}
function canSelect(){return state.phase==='choosing'&&state.side==='player'}
function renderDice(rolling=false,only=null){
 let area=$('diceArea');area.innerHTML='';
 let ds=state.dice.length?state.dice:(state.phase==='lobby'?profile.deck.map((type,i)=>({type,value:[1,2,3,4,5,6][i],rot:[-9,6,-5,10,-10,4][i]})):[]);
 ds.forEach((d,i)=>{let clickable=canSelect();let node=cubeNode(d.type,d.value,{rot:d.rot,selected:state.selection.has(i),click:clickable?()=>{if(!canSelect())return;if(state.selection.has(i))state.selection.delete(i);else state.selection.add(i);sound('select');renderDice();renderUI()}:null,rolling:rolling&&(only===null||only===i),delay:only===null?i*55:0,startx:(ds.length/2-i)*38});area.append(node)});
 let h=$('heldArea');h.innerHTML='';for(const d of state.held)h.append(cubeNode(d.type,d.value));for(let i=state.held.length;i<6;i++){let e=document.createElement('div');e.className='held-placeholder';h.append(e)}
}
function renderHistory(){const h=$('history');h.replaceChildren();if(!state.logs.length){const d=document.createElement('div');d.textContent='아직 대결 기록이 없습니다.';h.append(d);return;}for(let x of state.logs){let e=document.createElement('div');e.textContent=x.msg;e.className=x.kind;h.append(e)}}
function renderLoadout(){
 const l=$('loadoutDice');l.replaceChildren();
 profile.deck.forEach((t,i)=>{let w=document.createElement('div');w.className='equip-preview';w.append(cubeNode(t,[1,5,3,4,5,6][i]));let s=document.createElement('span');s.textContent=TYPES[t].name;w.append(s);l.append(w)});
 $('activeToken').textContent=TOKENS[profile.token].name;$('tokenDesc').textContent=TOKENS[profile.token].desc;
}
function renderUI(){
 $('wallet').textContent=profile.coins;
 $('soundBtn').textContent=profile.sound?'♪':'×';$('soundBtn').title=profile.sound?'효과음 끄기':'효과음 켜기';
 $('playerScore').textContent=state.scores.player.toLocaleString('ko-KR');$('aiScore').textContent=state.scores.ai.toLocaleString('ko-KR');
 $('playerProgress').style.width=Math.min(100,state.scores.player/TARGET*100)+'%';$('aiProgress').style.width=Math.min(100,state.scores.ai/TARGET*100)+'%';
 $('round').textContent=String(state.round).padStart(2,'0');
 $('playerTurn').hidden=state.side!=='player'||state.phase==='done'||state.phase==='lobby';$('aiTurn').hidden=state.side!=='ai'||state.phase==='done';
 $('playerScoreCard').classList.toggle('active',state.side==='player'&&state.phase!=='done');$('aiScoreCard').classList.toggle('active',state.side==='ai'&&state.phase!=='done');
 $('turnPoints').innerHTML=state.points.toLocaleString('ko-KR')+' <small>점</small>';
 $('diceCount').textContent=(['lobby','ready','ai-ready'].includes(state.phase)?6:state.phase==='rolling'?(state.rollCount??state.dice.length):state.dice.length)+' / 6';
 let s=selectScore(),selected=state.selection.size,valid=s>0;
 $('selectionPoints').textContent=selected?(valid?'+'+s.toLocaleString('ko-KR'):'불가'):'0';
 $('selectionPoints').style.color=selected&&!valid?'#e9a188':'#edcf8c';
 const lobby=state.phase==='lobby'||state.phase==='done',ready=state.phase==='ready'&&state.side==='player',choosing=canSelect();
 $('stake').disabled=!lobby;$('deckBtn').disabled=!lobby;
 $('rollBtn').disabled=!(lobby||ready||(choosing&&valid));
 $('rollBtn').textContent=lobby?'대결 시작':ready?'주사위 던지기':selected===state.dice.length&&valid?'모두 다시 던지기':'보관 후 다시 던지기';
 $('bankBtn').disabled=!(choosing&&valid);
 $('autoBtn').disabled=!choosing;
 let token=TOKENS[profile.token];$('tokenBtn').disabled=state.tokenUsed||state.side!=='player'||(profile.token==='smith'?!(choosing&&selected===1):!(ready||choosing));
 $('tokenBtn').textContent=state.armed?'✦ 활성화됨':state.tokenUsed?'✦ 사용 완료':'✦ 징표 사용';$('tokenBtn').title=token.desc;
 $('record').textContent=profile.wins+'승 '+profile.losses+'패';
 let hint=lobby?'판돈을 선택한 뒤 대결을 시작하세요. 실제 결제나 현금 거래는 없습니다.':state.side==='ai'?'나그네가 자신의 차례를 진행하고 있습니다.':state.phase==='banked'?'점수를 확정했습니다.':ready?'주사위 6개를 던져 차례를 시작하세요.':choosing?(selected?(valid?'선택한 주사위를 확정하거나 보관하고 남은 주사위를 다시 던지세요.':'선택한 주사위 전부가 점수 조합을 이루어야 합니다.'):'점수가 되는 주사위를 클릭해 선택하세요.'):'주사위가 멈출 때까지 기다려 주세요.';
 if(state.armed)hint+=' · '+TOKENS[state.armed].name+' 활성화 중';
 $('hint').textContent=hint;
}
function redraw(){renderDice();renderUI()}
function startMatch(){
 const bet=Number($('stake').value);
 if(![0,10,25,50,100].includes(bet)||bet>profile.coins){notice('소지금이 부족합니다. 낮은 판돈 또는 연습을 선택하세요.','bad');return;}
 state={phase:'ready',side:'player',round:1,scores:{player:0,ai:0},points:0,held:[],dice:[],selection:new Set(),stake:bet,tokenUsed:false,armed:null,match:state.match+1,logs:[]};
 log('대결 시작 · '+(bet?bet+' 동전':'연습 대결'));notice('컵을 흔들어 첫 주사위를 던지세요.');redraw();
}
function beginSide(side){
 state.side=side;state.phase=side==='player'?'ready':'ai-ready';state.points=0;state.held=[];state.dice=[];state.selection=new Set();
 if(side==='player'){state.round++;notice('당신의 차례입니다.');}else{notice('나그네의 차례입니다.')}
 redraw();
}
function commitSelection(){
 let indexes=[...state.selection];let score=scoring(indexes.map(i=>state.dice[i].value));if(score<=0)return null;
 state.points+=score;
 let kept=state.dice.filter((_,i)=>state.selection.has(i));
 state.dice=state.dice.filter((_,i)=>!state.selection.has(i));
 let remains=state.dice.map(d=>d.type);
 state.held.push(...kept);state.selection.clear();
 if(!remains.length){remains=[...getDeck()];state.held=[];log((state.side==='player'?'나':'나그네')+' · 모든 주사위 사용!','good')}
 return {score,remains};
}
async function roll(types,only=null){
 const match=state.match,side=state.side;state.phase='rolling';state.rollCount=only===null?types.length:state.dice.length;state.selection.clear();notice('주사위를 섞는 중…');renderDice();renderUI();
 $('cup').classList.remove('shaking');void $('cup').offsetWidth;$('cup').classList.add('shaking');sound('shake');
 await wait(640);if(state.match!==match)return;
 if(only===null)state.dice=diceFor(types);else state.dice[only]={...state.dice[only],value:rollValue(state.dice[only].type),rot:Math.round((Math.random()-.5)*24)};
 renderDice(true,only);renderUI();sound('clack');
 await wait(1000+state.dice.length*55);if(state.match!==match)return;
 $('cup').classList.remove('shaking');
 let choices=legalChoices(state.dice);
 if(!choices.length){
   if(side==='player'&&state.armed==='retry'){state.armed=null;notice('재기의 인장! 파클 무효 · 다시 던집니다.','good');log('재기의 인장으로 파클 무효','good');await wait(1050);return roll(state.dice.map(d=>d.type));}
   if(side==='player')state.armed=null;
   state.phase='bust';notice('파클! 이번 차례의 '+state.points+'점을 잃었습니다.','bad');log((side==='player'?'나':'나그네')+' · 파클 ('+state.points+'점 소멸)','bad');state.points=0;redraw();
   await wait(1450);if(state.match!==match)return;return switchTurn();
 }
 state.phase=side==='player'?'choosing':'ai-choice';notice(side==='player'?'점수가 되는 눈을 골라 보관하세요.':'나그네가 점수 조합을 고르는 중…');redraw();
 if(side==='ai'){await wait(830);if(state.match===match)aiChoose(choices)}
}
function bank(){
 let side=state.side;
 let score=state.points;
 if(side==='player'&&state.armed==='dawn'){score+=250;state.armed=null;log('여명의 인장 +250점','good')}
 if(!score)return;
 state.scores[side]+=score;state.points=0;state.selection.clear();state.phase='banked';
 notice((side==='player'?'나':'나그네')+' · '+score+'점 확정','good');log((side==='player'?'나':'나그네')+' · '+score+'점 확정','good');redraw();
 if(state.scores[side]>=TARGET){setTimeout(()=>endMatch(side),850);return;}
 setTimeout(switchTurn,1150);
}
function switchTurn(){
 if(state.phase==='done'||state.phase==='lobby')return;
 if(state.side==='player'){beginSide('ai');setTimeout(()=>{if(state.phase==='ai-ready')roll([...aiDeck])},800);}
 else{beginSide('player')}
}
function aiChoose(choices){
 if(state.phase!=='ai-choice')return;
 // Compare legal subsets using immediate value and dice retained; never inspect future rolls.
 let best=choices.reduce((a,b)=>{
  const utility=x=>x.score+((x.indexes.length===state.dice.length?6:state.dice.length-x.indexes.length)*27);
  return utility(b)>utility(a)?b:a;
 });
 state.selection=new Set(best.indexes);renderDice();renderUI();sound('select');
 let current=state.points+best.score,remaining=state.dice.length-best.indexes.length;
 let needed=TARGET-state.scores.ai, gap=state.scores.player-state.scores.ai;
 let threshold=[Infinity,200,350,500,650,800,1000][remaining||6];
 if(gap>800)threshold+=100;
 if(state.scores.player>=2400)threshold+=100;
 let shouldBank=current>=needed||current>=threshold||(remaining===1&&current>=150);
 setTimeout(()=>{if(state.phase!=='ai-choice')return;let decision=commitSelection();if(!decision)return;if(shouldBank)bank();else roll(decision.remains)},720);
}
function endMatch(side){
 if(state.phase==='done')return;
 state.phase='done';let win=side==='player';let amount=win?(state.stake||5):-state.stake;
 profile.coins=Math.max(0,profile.coins+amount);if(win)profile.wins++;else profile.losses++;save();
 notice(win?'승리!':'패배. 다음 대결을 준비하세요.',win?'good':'bad');log(win?'승리 · +'+amount+' 동전':'패배 · '+amount+' 동전',win?'good':'bad');redraw();
 openModal('result',{win,amount});
}
$('rollBtn').onclick=()=>{
 if(state.phase==='lobby'||state.phase==='done')return startMatch();
 if(state.phase==='ready'&&state.side==='player')return roll([...profile.deck]);
 if(canSelect()){let x=commitSelection();if(x)roll(x.remains)}
};
$('autoBtn').onclick=()=>{if(!canSelect())return;let best=legalChoices(state.dice)[0];if(best){state.selection=new Set(best.indexes);sound('select');redraw()}};
$('bankBtn').onclick=()=>{if(!canSelect())return;let x=commitSelection();if(x)bank()};
$('tokenBtn').onclick=()=>{
 if($('tokenBtn').disabled)return;
 let token=profile.token;state.tokenUsed=true;
 if(token==='smith'){let idx=[...state.selection][0];notice('장인의 인장 · 선택한 주사위 재굴림','good');log('장인의 인장 사용','good');roll(null,idx)}
 else{state.armed=token;notice(TOKENS[token].name+' 활성화','good');log(TOKENS[token].name+' 활성화','good');renderUI()}
 sound('select')
};
$('soundBtn').onclick=()=>{profile.sound=!profile.sound;save();renderUI();sound('select')};
let modalType=null;
function equipCounts(){const counts={};for(let t of profile.deck)counts[t]=(counts[t]||0)+1;return counts}
function unlocked(){return state.phase==='lobby'||state.phase==='done'}
function modalHeader(title,sub){$('modalTitle').textContent=title;$('modalSub').textContent=sub}
function button(txt,handler,disabled=false,cl=''){let b=document.createElement('button');b.type='button';b.textContent=txt;b.disabled=disabled;b.className=cl;b.addEventListener('click',handler);return b}
function div(cl,txt=''){let e=document.createElement('div');e.className=cl;e.textContent=txt;return e}
function itemCard(type,shop){
 let t=TYPES[type],c=div('item-card'),top=div('item-top');top.append(cubeNode(type,type==='jade'?5:1));let info=div('');info.append(div('item-name',t.name),div('item-detail',t.material));top.append(info);c.append(top,div('item-detail',t.desc));
 let max=Math.max(...t.weights),bars=div('weight-bars'),labels=div('weight-labels');t.weights.forEach((w,i)=>{let bar=div('');bar.style.height=(w/max*100)+'%';bar.title=(i+1)+'눈: '+(w/t.weights.reduce((a,b)=>a+b,0)*100).toFixed(1)+'%';bars.append(bar);labels.append(div('',String(i+1)))});c.append(bars,labels);
 let actions=div('item-actions');
 if(shop){
  actions.append(button(t.price?t.price+' 동전 · 구매':'기본 지급',()=>{if(!unlocked()||profile.coins<t.price||!t.price)return;profile.coins-=t.price;profile.owned[type]=(profile.owned[type]||0)+1;save();renderUI();openModal('shop')},!unlocked()||!t.price||profile.coins<t.price,'buy'));
  c.append(div('item-detail','보유 '+(profile.owned[type]||0)+'개'));
 }else{
  let count=equipCounts()[type]||0,maxOwned=profile.owned[type]||0;
  c.append(div('item-detail','장착 '+count+' / 보유 '+maxOwned));
  actions.append(button('−',()=>{if(!unlocked()||type==='bone'||!count)return;let i=profile.deck.indexOf(type);profile.deck[i]='bone';save();renderLoadout();redraw();openModal('collection')},!unlocked()||type==='bone'||!count),button('+',()=>{if(!unlocked()||count>=maxOwned||type==='bone')return;let i=profile.deck.indexOf('bone');if(i===-1)return;profile.deck[i]=type;save();renderLoadout();redraw();openModal('collection')},!unlocked()||type==='bone'||count>=maxOwned||!profile.deck.includes('bone')));
 }
 c.append(actions);return c;
}
function tokenCard(id,shop){
 const t=TOKENS[id];let c=div('item-card'),top=div('item-top');top.append(div('seal',t.icon));let info=div('');info.append(div('item-name',t.name));top.append(info);c.append(top,div('item-detail',t.desc));
 let actions=div('item-actions'),owned=profile.tokens.includes(id);
 if(shop){actions.append(button(owned?'보유 중':t.price+' 동전 · 구매',()=>{if(!unlocked()||owned||profile.coins<t.price)return;profile.coins-=t.price;profile.tokens.push(id);save();renderUI();openModal('shop')},owned||!unlocked()||profile.coins<t.price,'buy'))}
 else{actions.append(button(profile.token===id?'장착 중':'장착',()=>{if(!unlocked()||!owned)return;profile.token=id;save();renderUI();renderLoadout();openModal('collection')},!unlocked()||!owned||profile.token===id))}
 c.append(actions);return c;
}
function openModal(type,data={}){
 modalType=type;$('modalOverlay').hidden=false;let body=$('modalBody');body.replaceChildren();
 document.querySelectorAll('.header nav .nav').forEach(n=>n.classList.remove('active'));const nav={collection:'collectionNav',shop:'shopNav',rules:'rulesNav'}[type]||'tableNav';$(nav).classList.add('active');
 if(type==='collection'){
  modalHeader('나의 주사위함','COLLECTION');let p=document.createElement('p');p.textContent=unlocked()?'기본 주사위를 특수 주사위로 교체해 6개를 편성하세요. 막대는 각 눈의 상대적인 확률입니다.':'대결 중에는 편성을 변경할 수 없습니다.';body.append(p);
  let deck=div('deck-summary');for(let [t,count] of Object.entries(equipCounts())){let s=document.createElement('span');s.textContent=TYPES[t].name+' × '+count;deck.append(s)}body.append(deck);
  let g=div('inventory-grid');for(let t of Object.keys(TYPES).filter(t=>profile.owned[t]))g.append(itemCard(t,false));body.append(g);
  let heading=document.createElement('h3');heading.textContent='징표 · 한 판에 한 번';body.append(heading);let tokens=div('inventory-grid');for(let id of profile.tokens)tokens.append(tokenCard(id,false));body.append(tokens);
 }else if(type==='shop'){
  modalHeader('방랑 상인','MERCHANT');let p=document.createElement('p');p.textContent='소지금 '+profile.coins+' 동전 · 가상 게임 재화로만 구매할 수 있습니다.'+(unlocked()?'':' 대결 종료 후 구매할 수 있습니다.');body.append(p);let heading=document.createElement('h3');heading.textContent='특수 주사위';body.append(heading);let g=div('inventory-grid');for(let t of Object.keys(TYPES).filter(t=>TYPES[t].price))g.append(itemCard(t,true));body.append(g);
  heading=document.createElement('h3');heading.textContent='징표';body.append(heading);let tokens=div('inventory-grid');for(let id of Object.keys(TOKENS))tokens.append(tokenCard(id,true));body.append(tokens);
 }else if(type==='rules'){
  modalHeader('파클 규칙','HOW TO PLAY');body.innerHTML='<p>주사위 6개로 시작합니다. 점수가 되는 눈을 하나 이상 골라 보관하고, 남은 주사위를 다시 던지거나 현재 차례의 점수를 확정할 수 있습니다.</p><p><strong>파클:</strong> 새로 던진 주사위에서 점수가 되는 눈이 하나도 없으면 이번 차례의 모든 점수를 잃고 차례가 넘어갑니다. 이미 확정한 점수는 잃지 않습니다.</p><p><strong>뜨거운 주사위:</strong> 6개를 모두 점수 조합에 사용하면 6개를 다시 굴릴 수 있습니다. 점수 확정을 선택하는 것도 가능합니다.</p><p><strong>승리:</strong> 먼저 누적 3,000점에 도달하면 승리합니다. 승리 시 판돈만큼 동전을 얻고, 패배하면 판돈만큼 잃습니다. 무료 연습 승리 시 5동전을 받습니다.</p><h3>점수 조합</h3><div class="rule-list"><div><span>1 하나</span><strong>100점</strong></div><div><span>5 하나</span><strong>50점</strong></div><div><span>1 세 개</span><strong>1,000점</strong></div><div><span>같은 눈 세 개</span><strong>눈 × 100점</strong></div><div><span>같은 눈 4개</span><strong>트리플 × 2</strong></div><div><span>같은 눈 5개</span><strong>트리플 × 4</strong></div><div><span>같은 눈 6개</span><strong>트리플 × 8</strong></div><div><span>1–6 스트레이트</span><strong>1,500점</strong></div><div><span>세 쌍 (서로 다른 눈)</span><strong>1,500점</strong></div><div><span>트리플 2개</span><strong>2,500점</strong></div></div><p>선택한 주사위는 모두 조합을 구성해야 합니다. 예를 들어 1, 5, 2를 한꺼번에 선택할 수 없지만 1과 5만 선택하면 150점입니다. 특수 주사위의 확률은 주사위함에서 확인할 수 있고, 장착한 징표는 한 판에 한 번 쓸 수 있습니다.</p>';
 }else if(type==='result'){
  modalHeader('대결 종료','RESULT');let r=div('result-modal');let h=document.createElement('h3');h.textContent=data.win?'승리했습니다!':'나그네의 승리';let p=document.createElement('p');p.textContent='나 '+state.scores.player.toLocaleString('ko-KR')+'점 · 나그네 '+state.scores.ai.toLocaleString('ko-KR')+'점';r.append(h,p,div('result-amount',(data.amount>0?'+':'')+data.amount+' 동전'),button('테이블로 돌아가기',closeModal,false,'primary'));body.append(r)
 }
 $('closeModal').focus();
}
function closeModal(){$('modalOverlay').hidden=true;modalType=null;document.querySelectorAll('.header nav .nav').forEach(n=>n.classList.remove('active'));$('tableNav').classList.add('active')}
$('tableNav').onclick=closeModal;$('collectionNav').onclick=()=>openModal('collection');$('deckBtn').onclick=()=>openModal('collection');$('shopNav').onclick=()=>openModal('shop');$('rulesNav').onclick=()=>openModal('rules');$('rulesBtn').onclick=()=>openModal('rules');$('closeModal').onclick=closeModal;$('modalOverlay').onclick=e=>{if(e.target===$('modalOverlay'))closeModal()};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modalType)closeModal()});
texture();renderLoadout();renderHistory();redraw();

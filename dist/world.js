/* Region and encounter state, independent of the game interface. */
(function(root,factory){
 const cjs=typeof module==='object'&&module.exports;
 const api=factory(cjs?require('./economy.js'):root.BramfieldEconomy);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BramfieldWorld=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(E){
 'use strict';
 const KINGDOM=Object.freeze({id:'krendel',name:'크렌델 왕국',currency:'크렌',currencyCode:'Kren'});
 const SLOTS=5, WORK_LIMIT=2, TIMES=['아침','늦은 아침','정오','오후','저녁'];
 const SCENES=['dawn','day','day','dusk','dusk','night'];
 const LIGHTS=['dawn','late-morning','noon','afternoon','evening','night'];
 // The reservation spends one time slot immediately; the scene remains at the
 // hour of that encounter until it is completed or declined.
 function sceneSlot(w){return Number.isInteger(w.encounter?.slot)?w.encounter.slot:w.slot;}
 function sceneFor(place,slot,wide=false,region='bramfield',stop=null,venue=null){
  if(stop){const i=Math.max(0,Math.min(stop==='camp'?2:3,slot||0)),night=stop==='camp'?i>=1:i>=2;return {slot:i,time:night?'밤':i?'저녁':'오후',light:night?'night':'evening',image:'assets/scenes/'+stop+'-'+(night?'night':'dusk')+'.webp'};}
  const i=Math.max(0,Math.min(SLOTS,Number.isInteger(slot)?slot:0));
  const location=['village','tavern','shop'].includes(place)?place:'village';
  
  if(region==='outlawden'){
   const image=location==='tavern'
     ?'bottomless-barrel.webp'
     :location==='shop'
      ?'goblins-treasure.webp'
      :'outlaw-den.webp';

   return {
     slot:i,time:TIMES[i]||'밤',
     light:LIGHTS[i],
     image:'assets/scenes/'+image
   };
  }

  if(region==='monastery'){
    const phase=['morning','day','day','afternoon','evening','night'][i];
    const image=location==='tavern'
      ?'sewers-end.webp'
      :(location==='shop'?'offering':'monastery')+'-'+phase+'.webp';
    return {slot:i,time:TIMES[i]||'밤',light:LIGHTS[i],
      image:'assets/scenes/'+image};
  }

  if(region==='aureliuskloster'){
    const scene=location==='village'
      ?'vineyard'
      :location==='shop'?'barn':'cellar';

    const phase=scene==='cellar'
      ?(i>=SLOTS?'unlit':'lit')
      :SCENES[i];

    return {
      slot:i,
      time:TIMES[i]||'밤',
      light:LIGHTS[i],
      image:'assets/scenes/aureliuskloster-'+scene+'-'+phase+'.webp'
    };
  }

  if(region==='valcaron'){
   const scene=location==='village'?'city':location;
   return {
    slot:i,
    time:TIMES[i]||'밤',
    light:LIGHTS[i],
    image:'assets/scenes/valcaron-'+scene+'-'+SCENES[i]+'.webp'
   };
  }
  if(region==='haarsternort'){
   const scene=location==='tavern'?(venue==='big-tooth'?'big-tooth':'tavern'):location==='shop'?(venue==='gold-shop'?'gold-shop':'dock-shop'):'city';
   return {slot:i,time:TIMES[i]||'밤',light:LIGHTS[i],image:'assets/scenes/haarsternort-'+scene+'-'+(location==='shop'?'day':SCENES[i])+'.webp'};
  }
  if(region==='saltvik')return {slot:i,time:TIMES[i]||'밤',light:LIGHTS[i],image:'assets/scenes/saltvik-'+(location==='tavern'?'outdoor-tavern':location)+'-'+SCENES[i]+'.webp'};
  return {slot:i,time:TIMES[i]||'밤',light:LIGHTS[i],image:'assets/scenes/'+location+(wide&&['tavern','shop'].includes(location)?'-wide':'')+'-'+SCENES[i]+'.webp'};
 }

 const NPCS={
  oswin:{name:'오스윈',role:'선술집 주인',coins:150,min:5,max:15,extra:[],badges:[],portrait:'assets/characters/oswin.webp',preferredDrinks:["beer"],weight:[5,4,2,4,6],line:'어서 오게. 한 판쯤 굴리고 갈 텐가?',style:'steady',skill:3},
  toby:{name:'토비',role:'농부의 아들',coins:80,min:5,max:20,extra:[],badges:[],portrait:'assets/characters/toby.webp',preferredDrinks:["cider"],weight:[2,3,5,5,4],line:'오늘은 운이 좋을 것 같아! 주사위 한 판 할래?',style:'bold',skill:1},
  edmund:{name:'에드먼드',role:'브램필드의 실력자',coins:200,min:5,max:10,extra:['oldwood'],badges:['oak'],specialBadge:'oak',portrait:'assets/characters/edmund.webp',preferredDrinks:["beer"],weight:[1,2,3,5,5],line:'운만 믿어서는 오래 버티기 어렵지. 자, 한 판 하지.',style:'calculated',skill:4,cashOnly:true},
  marta:{name:'마르타',role:'잡화점 상인',coins:350,min:10,max:30,extra:['farmer','wood'],badges:['luck'],portrait:'assets/characters/marta.webp',preferredDrinks:["wine"],weight:[1,1,2,3,5],line:'한 판 어떠세요? 저도 주사위라면 꽤 자신 있답니다.',style:'prudent',skill:3},
  elsie:{name:'엘시',role:'양치기',coins:100,min:0,max:5,extra:['shepherd'],badges:[],portrait:'assets/characters/elsie.webp',preferredDrinks:["mead"],weight:[5,4,4,2,1],line:'커다란 판돈은 부담스러워. 가볍게 한 판 어때?',style:'cautious',skill:2},
  felix:{name:'펠릭스',role:'떠돌이 행상',coins:250,min:10,max:25,extra:['farmer','wood','shepherd'],badges:['luck','retry'],portrait:'assets/characters/felix.webp',preferredDrinks:["mead"],weight:[1,2,2,4,5],line:'여행길에는 흥미로운 주사위가 참 많더군. 보여주지.',style:'bold',skill:4}
 };
 const SHOP={
  bone:{stock:12,price:6},
  farmer:{stock:2,price:24},
  wood:{stock:1,price:36},
  luck:{stock:1,price:48,badge:true}
 };
 const SALT_NPCS={
  rowan:{name:'로언',role:'선술집 주인',coins:190,min:10,max:25,extra:['wetwood'],badges:['retry'],preferredDrinks:["beer"],weight:[5,4,4,4,5],style:'steady',skill:3},
  bart:{name:'바트',role:'어부',coins:220,min:15,max:30,extra:['sinker','sinker','whalebone'],badges:['fish'],specialBadge:'fish',preferredDrinks:["moonshine"],weight:[1,2,3,5,5],style:'bold',skill:3},
  mira:{name:'미라',role:'그물 수선공',coins:180,min:10,max:25,extra:['shell','shell'],badges:['luck'],preferredDrinks:["cider"],weight:[4,4,3,3,2],style:'cautious',skill:3},
  ned:{name:'네드',role:'견습 어부',coins:85,min:0,max:10,extra:['wetwood'],badges:[],preferredDrinks:["beer"],weight:[3,4,4,5,4],style:'bold',skill:1},
  hester:{name:'헤스터',role:'잡화점 주인',coins:380,min:15,max:40,extra:['shell','sailor'],badges:['smith'],preferredDrinks:["wine"],weight:[1,1,1,2,5],style:'prudent',skill:4},
  howell:{name:'하웰',role:'은퇴한 선원',coins:250,min:10,max:20,extra:['sailor','sailor','whalebone'],badges:['compass'],specialBadge:'compass',preferredDrinks:["moonshine"],weight:[5,4,3,2,2],style:'calculated',skill:4},
  marena:{name:'마레나',role:'떠돌이 선원',coins:350,min:20,max:50,extra:['coral','whalebone','whalebone','sailor'],badges:['dawn'],preferredDrinks:["moonshine","wine"],weight:[1,2,2,3,3],style:'bold',skill:4}
 };
 for(const [id,n] of Object.entries(SALT_NPCS))n.portrait='assets/characters/'+id+'.webp';
 const TRAVEL_NPCS={
  lothar:{"name":"로타르","role":"퇴역군인","coins":250,"min":15,"max":40,"extra":["mercenary","mercenary"],"badges":["smith"],"preferredDrinks":["beer","mead"],"style":"bold","skill":4,"route":[10,8],"line":"여행 중인가? 이리 와서 늙은이와 한 판 하지.","familiar":"하하! 자네 또 만났군!","reply":["아직 한 번 남았지!","이 정도쯤이야!"],"bust":"이런 젠장! 하하하!","win":"오늘 맥주값은 벌었군!","lose":"훌륭하네! 내가 졌어.","talk":[{"text":"전쟁 때도 이런 모닥불을 피웠지.","rare":0.035},"맥주 한 잔이면 하루의 피로가 풀린다네.","군대에서도 주사위가 인기였지.",{"text":"오래전 함께 걷던 전우들이 생각나는군.","rare":0.035},"이기고 지는 게 뭐 대수겠나. 살아서 주사위를 굴리고 있는데.","이제는 아침에 일어나도 누구 하나 재촉하는 사람이 없어서 좋아.",{"text":"그때는 이 길에도 군인들이 참 많았지. 지금은 마차나 다니지만.","rare":0.03},{"text":"전쟁이 끝나면 고향으로 돌아가겠다던 녀석들이 많았네. 나는 막상 돌아갈 곳이 없더군.","rare":0.025},{"text":"그 시절엔 멀리서 피어오르는 연기가 반갑지만은 않았지.","rare":0.025},{"text":"가끔은 내가 너무 오래 살아남은 것 같기도 하네.","rare":0.02}]},
  konrad:{"name":"콘라트","role":"음유시인","coins":180,"min":10,"max":30,"extra":["bard","bard"],"badges":["applause"],"preferredDrinks":["wine","cider"],"style":"bold","skill":3,"route":[7,10],"line":"노래 한 곡, 주사위 한 판. 어느 쪽이 좋으시오?","familiar":"오, 다시 만난 이야기의 주인공!","reply":["마지막 소절은 아직 남았소!","이 노래는 끝나지 않았소."],"bust":"이런 부분은 노래에서 빼도록 하지.","win":"오늘의 노래는 승리로 끝났군!","lose":"이야기 속에서는 내가 이긴 것으로 해도 되겠소?","talk":["달빛 아래 작은 길, 바람 따라 떠도는 마음.","빈 잔은 채우고 빈 주머니는 노래로 달래지.","사연 없는 사람은 없다오.",{"text":"언젠가 용도 노래를 듣는다는 이야기를 들었소.","rare":0.05},"♪ 닳아버린 신발이여, 오늘은 어느 길인가. / 내일의 잠자리는 내일의 내가 알겠지.","♪ 주사위는 여섯, 내 동전은 셋. / 해가 지기 전에 둘 중 하나는 사라지리."]},
  beggar:{"name":"거지","role":"의문의 여행자","coins":500,"min":5,"max":50,"extra":[],"badges":["royalring"],"specialBadge":"royalring","preferredDrinks":["wine"],"style":"calculated","skill":5,"route":[2,3],"line":"남는 시간이 있다면 늙은이와 한 판 하겠소?","familiar":"인연이라는 것이 참 묘하군.","reply":["마지막까지 지켜보세.","서두를 것은 없네."],"bust":"그럴 수도 있지.","win":"즐거웠소.","lose":"좋은 승부였네.","talk":["바람이 좋은 날이군.","사람의 행색만으로는 알 수 없는 것이 많지.",{"text":"왕궁의 창문에서도 같은 달이 보이더군.","rare":0.06},{"text":"왕이라고 해서 주사위를 잘 굴리는 건 아니겠지.","rare":0.035}]},
  adela:{"name":"아델라","role":"약초상","coins":180,"min":5,"max":25,"extra":["hawthorn","hawthorn"],"badges":["temperance"],"preferredDrinks":["cider"],"style":"prudent","skill":3,"route":[10,7],"line":"주사위요? 심심하던 참이었어요.","familiar":"또 당신이네요. 별일 없었어요?","reply":["아직 제 차례가 남았어요.","한 번 더 살펴보죠."],"bust":"욕심을 부리지 말았어야 했는데.","win":"후후, 운이 따랐네요.","lose":"인정할게요. 잘하시네요.","talk":["1이 잘 나오게 하는 약초 같은 건 어디에도 없다구요.","산에 가면 좋은 약초가 많아요.","약초도 주사위도 잘 말리는 게 중요해요.","행운을 가져다준다는 풀은 없어요. 잘 팔리는 풀은 있지만.","살트비크에서는 약초를 말리기가 참 힘들어요. 바닷바람 때문이죠.","제 주사위를 만지기 전에 손 좀 닦아줄래요?"]},
  albrecht:{"name":"알브레히트","role":"젊은 기사","coins":200,"min":10,"max":30,"extra":["knight","knight","knight"],"badges":["courage"],"preferredDrinks":["milk"],"style":"bold","skill":2,"route":[6,9],"line":"알브레히트라 하오! 기억해 두시오. 언젠가 유명해질 이름이니.","familiar":"오, 그대였군! 그간 실력을 좀 갈고닦았소?","reply":["기사라면 이 정도 위험은 감수해야 하는 법이오!","용기 있는 자에게 영광이 있으리!"],"bust":"용기와 만용은 한 끗 차이라 하더군…","win":"하하! 오늘의 승리도 기억해 두겠소.","lose":"훌륭한 승부였소. 그대의 실력을 인정하지.","talk":["갑옷이 무겁냐고? 전혀 그렇지 않소. …잠시 앉아도 되겠소?","기사라면 언제나 맑은 정신을 유지해야 하는 법이오.","투구를 쓰고 주사위를 찾기는 어렵더군.","벌꿀주는 됐소. 지난번에 한 모금 마시고 말에서 떨어질 뻔했으니.","우유를 마셔야 뼈가 튼튼해진다 들었소. 기사에게 중요한 일이지.","무엇이 웃긴 것이오? 우유도 훌륭한 음료요!",{"text":"실은 술보다 우유가 맛있소.","rare":0.07}]},
  matthias:{"name":"마티아스","role":"순례자","coins":120,"min":5,"max":15,"extra":["pilgrimred","pilgrimred"],"badges":["patience"],"preferredDrinks":["wine"],"style":"prudent","skill":3,"route":[10,6],"line":"평안하시기를. 한 판 괜찮으십니까?","familiar":"이런, 또 뵙는군요. 우리의 여정이 꽤 비슷한 모양입니다.","reply":["아직 시간이 허락하네요.","마지막까지 해 보겠습니다."],"bust":"욕심을 부리지 말았어야 했는데 말이지요.","win":"감사합니다. 좋은 판이었어요.","lose":"즐거운 시간이었습니다.","talk":["성 아우렐리우스 수도원으로 향하고 있습니다.","수도원에서 맛본 포도주가 좋았지요.","가끔은 걷는 것만으로 마음이 편안해집니다.","하루 종일 걸었더니 포도주 한 잔이 간절하군요.","작은 즐거움까지 참을 필요는 없겠지요.","순례길에서는 참 많은 사람을 만나게 됩니다.","이 지팡이도 저와 제법 먼 길을 함께했답니다.","욕심을 버리라는 가르침은 참 실천하기 어렵습니다."]},
  bruno:{"name":"브루노","role":"사형집행인","coins":220,"min":5,"max":20,"extra":["lion","lion"],"badges":["mercy"],"preferredDrinks":["cider"],"style":"cautious","skill":4,"route":[7,5],"line":"저… 한 판 하시겠습니까?","familiar":"아, 또 뵙네요. 반갑습니다.","reply":["제, 제가 과연 따라갈 수 있을까요…?","그럼… 조금 무리해보겠습니다."],"bust":"아이고, 이거 어떡하지…","win":"제가 이겨버렸군요. 죄송합니다.","lose":"즐거웠습니다. 정말입니다.","talk":["바느질을 하면 마음이 편해요.","꽃이 피는 계절이 참 좋습니다.","도끼는 다른 일에 쓰는 물건입니다. 걱정 마세요."]},
  lucian:{"name":"루시안","role":"가출한 귀족 청년","coins":450,"min":15,"max":50,"extra":["silver","silver","silver","silver"],"badges":["abundance"],"preferredDrinks":["wine"],"style":"bold","skill":2,"route":[4,10],"line":"루시안이라고 해. 그냥 평범한 여행자야.","familiar":"여기서 또 만나다니! 여행이라는 건 참 재밌네.","reply":["아직 주사위가 남았잖아.","이 정도면 따라잡을 수 있겠지?"],"bust":"잠깐, 지금까지 모은 점수가 전부 사라진다고?","win":"봤어? 나 꽤 잘하지?","lose":"아쉽네! 다음에는 꼭 이길 거야.","talk":["이런 여관도 제 나름대로 매력이 있네.","직접 여행 비용을 계산해 본 건 처음이야.","집에서는 주사위를 굴리면 아버지가 무척 싫어하셨지.","여관에서는 방에 들어가도 시종이 오지 않더라.","이 망토 어때? 최대한 평범한 걸로 골랐어.","숙박비가 얼마라고? 하루에 5크렌이면 되는 거야?","옷을 직접 빨아본 건 이번이 처음이야.","말을 돌봐주는 사람이 없으니 생각보다 힘들더라.","귀족들이란 정말 답답한 사람들이야. 내가 잘 알아."]},
  clara:{"name":"클라라","role":"화가","coins":200,"min":5,"max":30,"extra":["ember","jade","brass","onyx","painted"],"badges":["harmony"],"preferredDrinks":["cider"],"style":"steady","skill":3,"route":[10,7],"line":"클라라예요. 그림을 그리다가 잠시 쉬고 있었는데, 한 판 어때요?","familiar":"어라? 또 만나네요. 저 제대로 가고 있는 거 맞겠죠?","reply":["아직 마지막 한 획이 남았네요.","한 번 더 그려 보죠."],"bust":"뭐, 모든 작품이 걸작일 수는 없으니까요.","win":"좋아요! 멋진 그림이 나왔네요.","lose":"다음엔 더 잘 그려 볼게요.","talk":["크렌델 전역의 지도를 그릴 생각이에요.","어제 그린 풍경을 다시 찾을 수가 없네요.","그림은 방향을 잘 찾아가는데 저는 좀…","그림 하나만큼은 누구에게도 뒤지지 않아요.","왕국 전체를 그려보려고요. 얼마나 아름다운 지도가 될지 상상해 보세요!","마을의 풍경은 완벽하게 기억하는데, 가는 길은 기억이 안 나네요.","북쪽이 어디라고 하셨죠?","지도가 틀린 게 아니에요. 제가 잘못 찾아온 거지.","그림에 서명하는 건 별로 좋아하지 않아요.","값비싼 안료가 반드시 아름다운 색을 내는 건 아니랍니다.","어제 그린 마을이 오늘도 나타났어요.","일단 저 산을 그렸어요. 무슨 산인지는 나중에 알아보려고요."]},
  alonso:{"name":"알론소 키하르","role":"자칭 용 사냥꾼","coins":180,"min":10,"max":30,"extra":["dragonbone","dragonbone"],"badges":["courage"],"preferredDrinks":["wine"],"style":"bold","skill":3,"route":[10,6],"line":"내 이름은 알론소 키하르! 용을 추적하는 자이지.","familiar":"오랜 벗이여! 그동안 내가 겪은 모험을 들려주겠네!","reply":["아직 나는 쓰러지지 않았네!","진정한 용기는 마지막 순간에 드러나는 법이지!"],"bust":"이것은 실로 엄청난 난제군!","win":"승리는 용감한 자의 것이니!","lose":"이 또한 위대한 모험의 일부일세!","talk":["용의 약점은 배라고 하더군. 뒤집는 방법은 아직 생각 중일세.","지난번에는 용의 알을 발견했네. 거위가 부화하더군.","용에게도 파클을 가르칠 수 있을까?","내 창은 어떤 용 앞에서도 떨리지 않는다네. 손은 좀 떨리지만.","용의 발자국인 줄 알았는데 말 발굽이었지.","나는 아직 모험을 포기하지 않았네.",{"text":"이룰 수 있는 꿈만 꾸어야 한다면 세상은 얼마나 따분하겠나.","rare":0.08},{"text":"용을 잡아 그녀에게 돌아가겠다고 했었지. 그녀는 벌써 손주가 셋이라더군.","rare":0.06},{"text":"누군가는 내가 허송세월했다고 하더군. 하지만 나는 꽤 즐거웠네.","rare":0.06},"용을 한 마리도 잡지 못했다는 것은, 아직 단 한 마리의 용도 놓아준 적 없다는 뜻이지.",{"text":"늙는다는 것은 꿈을 포기해야 한다는 뜻이 아닐세.","rare":0.025},{"text":"길의 끝에 아무것도 없다 해도, 걸어온 길이 사라지는 것은 아니지.","rare":0.025},{"text":"세상 사람들이 모두 불가능하다고 말한다면, 적어도 한 사람쯤은 가능하다고 믿어야 하지 않겠나.","rare":0.025},{"text":"젊은 시절 사랑했던 여인이 있었네. 아직도 가끔 그녀를 생각한다네.","rare":0.025},{"text":"사랑하는 이가 행복하다면, 그것으로 충분한 것 아니겠나.","rare":0.025}]},
  beatrice:{"name":"베아트리스","role":"유랑 극단 배우","coins":220,"min":10,"max":30,"extra":["mask","mask"],"badges":["deception"],"preferredDrinks":["beer"],"style":"steady","skill":3,"route":[5,10],"line":"베아트리스라고 해요. 제 얼굴이 낯익지 않으세요? 아하하, 아직 유명하지는 않거든요.","familiar":"어머, 지난 공연의 주연 배우시네요!","reply":["잠깐! 아직 제 대사가 남았거든요!","이 이야기가 비극으로 끝날지는 아직 아무도 모르는 법!"],"bust":"아아, 가혹한 운명이여! …푸흐흐.","win":"감사합니다! 앙코르 공연은 내일이에요.","lose":"훌륭한 비극이었어요. 제 지갑에는 특히 그렇고요.","talk":["어제는 여왕이었고, 오늘 아침에는 빨래를 했어요.","우리 극단에는 말 역할이 두 명 있어요. 둘 사이가 별로 좋지 않답니다.","비극을 공연했는데 관객들이 계속 웃더라고요.","울어 보라고요? 돈을 주시면요.","사랑은 왕관보다 무겁고, 이별은 검보다 날카롭다. …아하하, 낯간지럽죠?",{"text":"텅 빈 무대를 보면 조금 쓸쓸해요. 방금 전까지 그렇게 많은 사람이 웃고 있었는데.","rare":0.06},"오, 나의 사랑하는 이여! …아, 미안해요. 대사를 외우던 중이었어요."]},
  fortunatus:{"name":"포르투나투스","role":"전문 파클꾼","coins":600,"min":20,"max":50,"extra":["silver","silver","lion","lion","dragonbone","dragonbone"],"badges":["twins"],"preferredDrinks":["mead","cider"],"style":"calculated","skill":5,"route":[6,9],"line":"포르투나투스라고 합니다. 주사위 덕분에 여기까지 왔지요.","familiar":"반갑습니다. 그동안 재미있는 상대를 만나셨나요?","reply":["좋은 점수입니다. 어디 한번 따라가 보죠.","아직 주사위는 제 손에 있습니다."],"bust":"이런 경우도 계산에는 포함되어 있었습니다.","win":"즐거웠습니다. 다음 승부를 기대하죠.","lose":"좋은 경기였습니다. 다시 만나고 싶군요.","talk":["좋은 주사위 여섯 개가 반드시 좋은 조합인 건 아닙니다.","징표 하나를 바꾸면 전혀 다른 놀이가 되더군요.","숙박비를 마련하려고 파클을 하다가 노숙한 적도 있습니다.","살트비크에서는 생선까지 판돈으로 걸더군요.",{"text":"예전에는 이기려고 여행했습니다. 요즘은 여행을 계속하기 위해 이기지요.","rare":0.06},"여행 중이신가요? 저도 그렇습니다. 목적지는 주사위가 있는 곳이고요.","왕국에서 가장 파클을 잘하는 사람이 누구냐고요? 그래서 계속 여행하고 있습니다."]}
 };
 for(const [id,n] of Object.entries(TRAVEL_NPCS)){n.portrait='assets/characters/'+id+'.webp';n.weight=[4,4,4,4,4];}
 const HAAR_NPCS={
  hagen:{name:'하겐',role:'선술집 주인',coins:420,min:10,max:50,extra:['wetwood','wetwood','sailor','sailor','sinker'],badges:['anchor'],preferredDrinks:['darkbeer'],weight:[6,6,5,5,6],style:'prudent',skill:4,line:'처음 보는 얼굴이군. 외상은 안 돼.'},
  ishmael:{name:'이스마엘',role:'고래잡이 선원',coins:300,min:10,max:50,extra:['whalebone','whalebone','whalebone'],badges:[],preferredDrinks:['rum'],weight:[3,2,3,5,5],style:'calculated',skill:4,line:'이스마엘이라고 부르게. 한 판 하겠나?'},
  nichols:{name:'니콜스',role:'부두 노동자',coins:180,min:10,max:50,extra:['leadweight','leadweight','sailor'],badges:['temperance'],preferredDrinks:['darkbeer'],weight:[1,2,3,6,6],style:'steady',skill:3,line:'니콜스라고 하네. 오늘 일은 끝났으니 한 판 어떻겠나?'},
  raul:{name:'라울과 제독',role:'해적',coins:450,min:20,max:100,extra:['sailor','sailor','sinker','sinker','whalebone','whalebone'],badges:['piratecompass'],specialBadge:'piratecompass',preferredDrinks:['rum'],weight:[3,3,4,6,6],style:'bold',skill:4,line:'위대한 해적 라울이라고 하네! 들어봤겠지?'},
  sabina:{name:'사비나',role:'화물 중개인',coins:500,min:20,max:100,extra:['leadweight','leadweight','leadweight','shell','shell'],badges:['pact'],preferredDrinks:['wine'],weight:[2,3,4,6,6],style:'calculated',skill:4,line:'사비나예요. 화물을 취급하고 있죠. 어떤 화물인지는 묻지 마시고요.'},
  milo:{name:'밀로',role:'소매치기',coins:120,min:5,max:40,extra:['trickwood','trickwood'],badges:[],preferredDrinks:['cider'],weight:[2,2,3,5,7],style:'bold',skill:3,line:'쉿! 난 밀로야. 직업은… 비밀이야.'},
  katharina:{"name":"카타리나","role":"선술집 주인","coins":650,"min":20,"max":100,"extra":["amethyst","amethyst","brass","brass","silver"],"badges":["abundance"],"preferredDrinks":["wine"],"weight":[3,3,4,6,7],"style":"calculated","skill":4,"line":"어머, 꼬마 손님이네. 술은 마실 줄 아니?"},
  leonora:{"name":"레오노라","role":"상선 선장","coins":550,"min":20,"max":100,"extra":["navigator","navigator","navigator","whalebone","whalebone","sailor"],"badges":["patience"],"preferredDrinks":["rum"],"weight":[2,2,5,6,5],"style":"calculated","skill":4,"line":"레오노라다. 상선을 지휘하고 있지. 한 판 하겠나?"},
  kaspar:{"name":"카스파르","role":"세관원","coins":350,"min":10,"max":60,"extra":["sinker","sinker","sinker","leadweight","leadweight"],"badges":["inspection"],"preferredDrinks":["cider"],"weight":[1,2,3,6,6],"style":"calculated","skill":4,"line":"카스파르입니다. 다행히 지금은 근무시간이 아닙니다."},
  balthazar:{"name":"발타자르","role":"부유한 선주","coins":1200,"min":30,"max":100,"extra":["golden","golden","amethyst","amethyst","silver","silver"],"badges":["harmony"],"preferredDrinks":["wine"],"weight":[3,4,6,5,4],"style":"prudent","skill":2,"line":"내 이름을 들어보지 못했다고? 어느 배를 타고 온 겐가?"},
  zahir:{"name":"자히르","role":"외국인 무역상","coins":600,"min":20,"max":100,"extra":["ivorytusk","ivorytusk","ivorytusk","coral","coral","sailor"],"badges":["courage"],"preferredDrinks":["rum"],"weight":[4,5,5,5,5],"style":"bold","skill":4,"line":"반갑네! 자히르라고 하네. 이름이 발음하기 어렵지는 않은가?"},
  casano:{"name":"카사노","role":"전문 파클꾼","coins":900,"min":30,"max":100,"extra":["rose","rose","rose","silver","brass","brass"],"badges":["retry"],"preferredDrinks":["wine"],"weight":[2,3,4,6,7],"style":"calculated","skill":5,"line":"아름다운 여인을 기다리고 있었는데, 자네라도 좋지."}
 };
 for(const [id,n] of Object.entries(HAAR_NPCS))n.portrait='assets/characters/'+id+'.webp';
 

const VALCARON_NPCS={
  gaston:{
    name:'가스통',role:'조각가',
    coins:480,min:20,max:80,
    extra:['marble','marble','marble','marble','marble','marble'],
    badges:['rod'],
    specialBadge:'rod',
    preferredDrinks:['wine'],
    weight:[2,2,3,5,5],
    style:'calculated',skill:5
  },

  paul:{
    name:'폴 뱅상',role:'화가',
    coins:90,min:5,max:15,
    extra:['painter'],
    badges:[],
    preferredDrinks:['wine'],
    weight:[1,1,2,4,4],
    style:'bold',skill:2
  },

  marcel:{
    name:'마르셀',role:'선술집 주인',
    coins:350,min:10,max:30,
    extra:[],
    badges:['temperance'],
    preferredDrinks:['wine'],
    weight:[4,4,4,4,4],
    style:'steady',skill:3
  },

  colette:{
    name:'코레트',role:'빵집 딸',
    coins:100,min:5,max:15,
    extra:[],
    badges:[],
    preferredDrinks:['cider'],
    weight:[1,2,3,4,2],
    style:'cautious',skill:2
  },

  remi:{
    name:'레미',role:'성벽 경비병',
    coins:150,min:5,max:20,
    extra:['balance','balance'],
    badges:['courage'],
    preferredDrinks:['beer'],
    weight:[1,1,2,4,5],
    style:'bold',skill:2
  },

  bastien:{
    name:'바스티앙',role:'인형 제작 견습생',
    coins:120,min:5,max:20,
    extra:['dollmaker','dollmaker','dollmaker'],
    badges:[],
    preferredDrinks:['cider'],
    weight:[2,2,3,4,3],
    style:'steady',skill:3
  },

  eloise:{
    name:'엘로이즈',role:'주사위 장인',
    coins:500,min:20,max:60,
    extra:['balance','balance','engraved','engraved','lapis','lapis'],
    badges:['libra'],
    specialBadge:'libra',
    preferredDrinks:['wine'],
    weight:[1,1,1,2,5],
    style:'calculated',skill:4
  }
};

for(const [id,n] of Object.entries(VALCARON_NPCS)){
 n.portrait='assets/characters/'+id+'.webp';
}

const AURELIUSKLOSTER_NPCS={
 otto:{
  name:'오토',
  role:'농장 관리자',
  coins:300,min:10,max:30,
  extra:[],
  badges:['humility'],
  preferredDrinks:['wine'],
  weight:[4,4,4,4,4],
  style:'steady',skill:3
 },

 fritz:{
  name:'프리츠',
  role:'포도 재배업자',
  coins:280,min:10,max:40,
  extra:['grapevine','grapevine'],
  badges:['applause'],
  preferredDrinks:['grape-moonshine'],
  weight:[0,0,0,0,5],
  style:'calculated',skill:3
 },

 traube:{
  name:'트라우베',
  role:'양조업자',
  coins:320,min:10,max:40,
  extra:['barrel','barrel','barrel'],
  badges:['courage'],
  preferredDrinks:['grape-moonshine'],
  weight:[0,2,3,4,5],
  style:'bold',skill:3
 },

 kunz:{
  name:'애송이 쿤츠',
  role:'농노',
  coins:100,min:5,max:20,
  extra:[],
  badges:[],
  preferredDrinks:['wine'],
  weight:[0,0,2,3,5],
  style:'bold',skill:2
 },

 thomas:{
  name:'토마스 수사',
  role:'수도사',
  coins:200,min:5,max:30,
  extra:['monastery','monastery'],
  badges:['temperance'],
  preferredDrinks:['wine'],
  weight:[3,3,3,3,4],
  style:'steady',skill:3
 }
};

for(const [id,n] of Object.entries(AURELIUSKLOSTER_NPCS)){
 n.portrait='assets/characters/'+id+'.webp';
}

const MONASTERY_NPCS={
 benedict:{name:'베네딕트',role:'수도원장',coins:650,min:30,max:100,
  extra:Array(6).fill('monastery'),badges:['divinity'],
  specialBadge:'divinity',skill:5,style:'calculated'},
 agnes:{name:'아그네스',role:'수녀·의무실 담당',coins:280,min:10,max:40,
  extra:['shepherd','shepherd','shepherd','shepherd','monastery','monastery'],
  badges:['piety'],skill:4,style:'calculated'},
 anselm:{name:'안셀름',role:'수도사·필경사',coins:220,min:10,max:30,
  extra:[],badges:[],skill:4,style:'calculated'},
 rupert:{name:'루퍼트',role:'평수사',coins:120,min:5,max:20,
  extra:['lapis','lapis'],badges:['courage'],skill:2,style:'bold'},
 dietrich:{name:'디트리히',role:'용병대장',coins:500,min:20,max:80,
  extra:['mercenary','mercenary','mercenary','mercenary','balance','balance'],
  badges:['prudence'],skill:4,style:'steady'},
 ambrosius:{name:'암브로시우스',role:'회계 수도사',coins:400,min:10,max:40,
  extra:['unfinished','unfinished','unfinished','unfinished','marble','marble'],
  badges:['justice'],skill:4,style:'calculated'}
};
for(const [id,n] of Object.entries(MONASTERY_NPCS)){
 n.preferredDrinks=['wine'];
 n.weight=Array(SLOTS).fill(1);
 n.portrait='assets/characters/'+id+'.webp';
 n.line='한 판 하시겠습니까?';
}

const OUTLAW_NPCS={
 cornelis:{
  name:'코르넬리스 반 헤민',role:'무법자들의 두목',
  coins:2000,min:50,max:200,stakes:[50,100,150,200],
  extra:['devil','devil','devil','dragonbone','dragonbone','dragonbone'],
  badges:['glory'],specialBadge:'glory',
  skill:5,style:'calculated'
 },
hassan:{
   name:'하산 사바흐',role:'전직 암살자',
   coins:1500,min:40,max:150,stakes:[40,80,100,150],
   extra:Array(6).fill('fraud'),
   badges:['forgery'],skill:5,style:'calculated'
 },
 headless_horseman:{
  name:'목 없는 기수',role:'의문의 인물',
  coins:800,min:30,max:100,stakes:[30,50,80,100],
  extra:Array(6).fill('devil'),
  badges:['initiative'],skill:4,style:'calculated'
 },
 alvida:{
  name:'아비다',role:'자칭 해적 선장',
  coins:3000,min:50,max:200,stakes:[50,100,150,200],
  extra:['navigator','navigator','coral','coral','golden','golden'],
  badges:['deception'],skill:4,style:'bold'
 },
 goblin:{
  name:'고블린',role:'상인',
  coins:1800,min:30,max:120,stakes:[30,60,100,120],
  extra:['goblin','goblin','goblin','goblin','devil','devil'],
  badges:['forgery'],skill:3,style:'bold'
 },
 brook:{
  name:'쇠 몽둥이 브룩',role:'전직 용병',
  coins:600,min:20,max:80,stakes:[20,40,60,80],
  extra:['mercenary','mercenary','mercenary','mercenary','devil','devil'],
  badges:['courage'],skill:3,style:'bold'
 },
 wolf:{
  name:'볼프',role:'운반꾼',
  coins:750,min:20,max:80,stakes:[20,40,60,80],
  extra:['barrel','barrel','barrel','barrel','farmer','farmer'],
  badges:['temperance'],skill:3,style:'steady'
 },
 robin:{
  name:'로빈',role:'도둑',
  coins:120,min:5,max:30,stakes:[5,10,20,30],
  extra:['goblin','goblin','unfinished','trickwood'],
  badges:['thief'],skill:2,style:'bold'
 }
};

for(const [id,n] of Object.entries(OUTLAW_NPCS)){
 n.preferredDrinks=({
  cornelis:['wine'],
  hassan:['grape-moonshine'],
  headless_horseman:[],
  alvida:['rum'],
  goblin:['moonshine'],
  brook:['beer'],
  wolf:['moonshine'],
  robin:['beer']
 })[id];
 n.weight=Array(SLOTS).fill(1);
 n.portrait='assets/characters/'+id+'.webp';
 n.line=id==='headless_horseman'?'......':'한 판 하겠나?';
}

const ALL_NPCS={
  ...NPCS,
  ...SALT_NPCS,
  ...HAAR_NPCS,
  ...VALCARON_NPCS,
  ...AURELIUSKLOSTER_NPCS,
  ...MONASTERY_NPCS,
  ...OUTLAW_NPCS,
  ...TRAVEL_NPCS
};

 const SALT_SHOP={bone:{stock:8,price:6},wetwood:{stock:3,price:32},sinker:{stock:2,price:40},shell:{stock:2,price:55},luck:{stock:1,price:48,badge:true},retry:{stock:1,price:70,badge:true}};
 const HAAR_SHOPS={"dock-shop":{"name":"부두의 교역소","merchant":"sabina","shop":{"bone":{"stock":8,"price":6},"sinker":{"stock":3,"price":40},"shell":{"stock":2,"price":55},"sailor":{"stock":2,"price":65},"leadweight":{"stock":2,"price":65},"whalebone":{"stock":1,"price":80},"coral":{"stock":1,"price":100},"anchor":{"stock":1,"price":95,"badge":true},"courage":{"stock":1,"price":120,"badge":true}},"rare":["whalebone","coral","anchor","courage"]},"gold-shop":{"name":"황금 저울","merchant":"katharina","shop":{"navigator":{"stock":2,"price":110},"ivorytusk":{"stock":1,"price":110},"amethyst":{"stock":1,"price":150},"rose":{"stock":1,"price":220},"silver":{"stock":1,"price":225},"golden":{"stock":1,"price":300},"harmony":{"stock":1,"price":150,"badge":true},"abundance":{"stock":1,"price":150,"badge":true},"inspection":{"stock":1,"price":180,"badge":true}},"rare":["rose","silver","golden","inspection","harmony","abundance"]}};
 const TRADER_SHOPS={
  zahir:{"ivorytusk":{"stock":1,"price":110},"coral":{"stock":1,"price":100},"amethyst":{"stock":1,"price":150},"onyx":{"stock":1,"price":80},"lion":{"stock":1,"price":125},"golden":{"stock":1,"price":300},"dawn":{"stock":1,"price":110,"badge":true},"courage":{"stock":1,"price":120,"badge":true}},
  felix:{farmer:{stock:1,price:24},oldwood:{stock:1,price:40},ember:{stock:1,price:65},jade:{stock:1,price:65},brass:{stock:1,price:95},smith:{stock:1,price:90,badge:true}},
  marena:{sailor:{stock:1,price:65},whalebone:{stock:1,price:80},coral:{stock:1,price:100},ivory:{stock:1,price:55},dawn:{stock:1,price:110,badge:true}}
 };
 // Additional regions can list their own drinks here and set preferredDrinks
 // and drinkOnly on NPCs; time weights and presence still govern eligibility.

const DRINKS=Object.freeze({
  beer:{
    name:'맥주',
    price:2,
    description:'고된 하루를 마친 이들의 벗.'
  },
  cider:{
    name:'사과주',
    price:3,
    description:'사과의 향과 새콤한 맛이 남는다.'
  },
  mead:{
    name:'벌꿀술',
    price:4,
    description:'은은한 꽃향기와 꿀의 단맛이 어우러진다.'
  },
  wine:{
    name:'포도주',
    price:5,
    description:'잘 익은 포도의 향이 은은하게 퍼진다.'
  },
  moonshine:{
    name:'밀주',
    price:4,
    description:'무엇으로 빚었는지는 묻지 않는 편이 좋다.'
  },
  milk:{
    name:'우유',
    price:2,
    description:'그대의 음식으로, 그대 가족의 음식으로, 그리고 그대 아내의 음식으로 우유를 먹여라.'
  },
  darkbeer:{
    name:'흑맥주',
    price:3,
    description:'짙은 빛깔과 구수하고 쌉싸름한 맛이 특징이다.'
  },
  rum:{
    name:'럼주',
    price:6,
    description:'먼바다를 오가는 선원들이 즐겨 마시는 술.'
  },
  'grape-moonshine':{
    name:'포도 밀주',
    price:4,
    shopOnly:true,
    description:'수도원의 장부에는 존재하지 않는 술이다.'
  },
  'krendel-brandy':{
    name:'크렌델 브랜디',
    price:5000,
    shopOnly:true,
    description:'한 모금이면 몸속 깊은 곳까지 따뜻해진다. 아니, 뜨거워진다.'
  }
});



const VALCARON_SHOP={
  // Dice
  bone:      {stock:12,price:6,restock:3},
  unfinished:{stock:6,price:15,restock:3},
  dollmaker: {stock:6,price:35,restock:2},
  marble:    {stock:6,price:65,restock:2},
  painted:   {stock:6,price:65,restock:1},
  balance:   {stock:6,price:75,restock:2},
  lapis:     {stock:6,price:90,restock:1},
  engraved:  {stock:6,price:100,restock:1},

  // General badges
  luck:      {stock:2,price:48,badge:true,restock:1},
  novice:    {stock:2,price:65,badge:true,restock:1},
  retry:     {stock:1,price:70,badge:true,restock:1},
  smith:     {stock:1,price:90,badge:true,restock:1},
  temperance:{stock:2,price:95,badge:true,restock:1},
  ascend:    {stock:2,price:100,badge:true,restock:1},
  descend:   {stock:2,price:110,badge:true,restock:1},
  initiative:{stock:2,price:110,badge:true,restock:1},
  courage:   {stock:1,price:120,badge:true,restock:1},
  deception: {stock:1,price:125,badge:true,restock:1},
  amplify:   {stock:1,price:150,badge:true,restock:1},
  harmony:   {stock:1,price:150,badge:true,restock:1},
  trinity:   {stock:1,price:180,badge:true,restock:1},
  inspection:{stock:1,price:180,badge:true,restock:1}
};

const VALCARON_RARE_STOCK=[
  'amplify',
  'trinity',
  'harmony',
  'inspection'
];

const AURELIUSKLOSTER_SHOP={
  grapevine: {stock:6,price:30,restock:2},
  barrel:    {stock:6,price:25,restock:2},
  monastery: {stock:4,price:35,restock:1},

  applause:  {stock:2,price:120,badge:true,restock:1},
  temperance:{stock:2,price:95,badge:true,restock:1},
  humility:  {stock:2,price:75,badge:true,restock:1},

  'grape-moonshine':{
    stock:10,
    price:DRINKS['grape-moonshine'].price,
    drink:true,
    restock:5
  }
};

const MONASTERY_SHOP={
 monastery:{stock:8,price:35,restock:3},
 applause:{stock:3,price:120,badge:true,restock:1},
 temperance:{stock:3,price:95,badge:true,restock:1},
 humility:{stock:3,price:75,badge:true,restock:1},
 prudence:{stock:3,price:130,badge:true,restock:1},
 piety:{stock:3,price:180,badge:true,restock:1},
 justice:{stock:3,price:150,badge:true,restock:1}
};

const OUTLAW_SHOP={
 goblin:{stock:8,price:45,restock:3},
 fraud:{stock:8,price:30,restock:3},
 devil:{stock:4,price:180,restock:2},
 dragonbone:{stock:3,price:140,restock:1},
 golden:{stock:2,price:300,restock:1},
 thief:{stock:3,price:160,badge:true,restock:1},
 forgery:{stock:3,price:140,badge:true,restock:1},
 deception:{stock:2,price:125,badge:true,restock:1},
 initiative:{stock:2,price:110,badge:true,restock:1},
 'krendel-brandy':{
  stock:1,price:5000,drink:true,restock:0
 }
};

const REGIONS={
  bramfield:{name:'브램필드',tavern:'오스윈의 선술집',shopName:'마르타의 잡화점',merchant:'marta',tavernKeeper:'oswin',drinks:['beer','cider','mead','wine'],npcs:Object.keys(NPCS),shop:SHOP,maxStake:30,workPay:5,workName:'밀 수확하기',tavernDescription:'장작불과 주사위'},
  saltvik:{name:'살트비크',tavern:'로언의 야외 선술집',shopName:'헤스터의 잡화점',merchant:'hester',tavernKeeper:'rowan',drinks:['beer','cider','wine','moonshine'],npcs:[...Object.keys(SALT_NPCS),'felix'],shop:SALT_SHOP,maxStake:50,workPay:7,workName:'생선 분류하기',tavernDescription:'바닷바람과 주사위'},
  haarsternort:{name:'하르슈테른오르트',hub:'도심',tavern:'비린내',additionalTaverns:[{id:'big-tooth',name:'큰 이빨',available:true}],additionalShops:[{id:'gold-shop',name:'황금 저울'}],shopName:'부두의 교역소',merchant:'sabina',tavernKeeper:'hagen',drinks:['darkbeer','rum','wine','cider'],npcs:[...Object.keys(HAAR_NPCS),'felix'],shop:HAAR_SHOPS['dock-shop'].shop,maxStake:100,workPay:10,workName:'화물 선적하기',tavernDescription:'젖은 나무와 짠 바람'},
  valcaron:{
    name:'발카론',
    hub:'도심',
    tavern:'빈 액자',
    shopName:'여섯 면',
    merchant:'eloise',
    tavernKeeper:'marcel',
    drinks:['beer','cider','wine'],
    npcs:Object.keys(VALCARON_NPCS),
    shop:VALCARON_SHOP,
    maxStake:80,
    workPay:10,
    workName:'안료 갈기',
        tavernDescription:'그림과 포도주'
  },
    aureliuskloster:{
    name:'아우렐리우스 클로스터',
    hub:'포도밭',
    tavern:'지하 저장고',
    shopName:'헛간',
    merchant:'fritz',
    tavernKeeper:'otto',
    drinks:['wine'],
    npcs:Object.keys(AURELIUSKLOSTER_NPCS),
    shop:AURELIUSKLOSTER_SHOP,
    maxStake:40,
    workPay:5,
    workName:'포도 수확하기',
    tavernDescription:'포도주와 서늘한 공기'
  },
  monastery:{
    name:'성 아우렐리우스 수도원',
    hub:'중앙 화원',
    tavern:'하수구의 끝',
    shopName:'봉헌과 은총',
    merchant:'ambrosius',
    tavernKeeper:'benedict',
    drinks:['wine'],
    npcs:[...Object.keys(MONASTERY_NPCS),'thomas'],
    shop:MONASTERY_SHOP,
    maxStake:100,
    workPay:5,
    workName:'약초 구해오기',
    tavernDescription:'촛불과 포도주'
  },
  outlawden:{
    name:'무법자의 소굴',
    hub:'은신처',
    tavern:'밑 빠진 술통',
    shopName:'고블린의 보물',
    merchant:'goblin',
    drinks:['moonshine','grape-moonshine','rum','beer'],
    npcs:Object.keys(OUTLAW_NPCS),
    shop:OUTLAW_SHOP,
    maxStake:200,
    workPay:0,
    workName:'술통 옮기기',
    tavernDescription:'밀주와 모닥불'
  },

};
const TRAVEL_FARE=15;
 function stopKind(w){return w.journey?.stop||null;}
 function slotsFor(w){return stopKind(w)==='camp'?2:stopKind(w)==='inn'?3:SLOTS;}
 function baseRegionInfo(w){const stop=stopKind(w);return stop?{name:stop==='camp'?'야영지':'길목의 여관',tavern:stop==='camp'?'야영지':'길목의 여관',shopName:'',shop:{},npcs:[],maxStake:50,workPay:0,workName:''}:REGIONS[w.region]||REGIONS.bramfield;}
 function venueId(w,place=w.place){
  if(w.region!=='haarsternort'||w.journey)return null;
  return place==='tavern'?(w.tavernId==='big-tooth'?'big-tooth':'fish-smell'):place==='shop'?(w.shopId==='gold-shop'?'gold-shop':'dock-shop'):null;
 }
 function regionInfo(w){
  const r=baseRegionInfo(w);
  if(w.region!=='haarsternort'||w.journey)return r;
  const big=venueId(w,'tavern')==='big-tooth',shop=HAAR_SHOPS[venueId(w,'shop')];
  return {...r,tavern:big?'큰 이빨':r.tavern,tavernKeeper:big?'katharina':'hagen',drinks:big?['wine','rum','cider','milk']:r.drinks,tavernDescription:big?'황금빛 등불과 주사위':r.tavernDescription,shopName:shop.name,merchant:shop.merchant,shop:shop.shop};
 }
 function selectVenue(w,place,id){
  if(w.region!=='haarsternort'||w.journey||w.encounter||w.activeWork||w.place!=='village')return false;
  if(place==='tavern'&&['fish-smell','big-tooth'].includes(id)){w.tavernId=id;return true;}
  if(place==='shop'&&Object.hasOwn(HAAR_SHOPS,id)){w.shopId=id;return true;}
  return false;
 }
 function travellerPosition(id,day){
  const i=Object.keys(TRAVEL_NPCS).indexOf(id);if(i<0||day<3)return null;
  // Staggered itineraries between currently implemented towns. A road stop is
  // a transient segment, not a new region. Future routes can replace this cycle.
  const phase=(day-3+i*7)%32;
  if(phase<4)return {region:'bramfield'};
  if(phase<9)return {route:'bramfield-saltvik',stop:phase<7?'camp':'inn'};
  if(phase<13)return {region:'saltvik'};
  if(phase<19)return {route:'haarsternort-saltvik',stop:phase<17?'camp':'inn'};
  if(phase<24)return {region:'haarsternort'};
  if(phase<28)return {route:'haarsternort-saltvik',stop:phase<26?'camp':'inn'};
  if(phase<29)return {region:'saltvik'};
  return {route:'bramfield-saltvik',stop:phase<31?'camp':'inn'};
 }
 function routeKey(from,to){return [from,to].sort().join('-');}
 function travelNpcHere(w,id,region=w.region){const pos=travellerPosition(id,w.day);return !!pos&&(w.journey?pos.route===w.journey.route&&pos.stop===stopKind(w):pos.region===region);}
 function ensureTravelAccounts(w){for(const [id,n] of Object.entries(TRAVEL_NPCS))w.accounts[id]??=account(n);}
 function stopDue(w){return !!stopKind(w)&&w.slot>=slotsFor(w)&&!w.encounter;}
 function visitKey(w){return stopKind(w)||w.region;}

 function merchantId(w){return regionInfo(w).merchant;}
 function shopCatalog(w){return regionInfo(w).shop;}
 // Felix carries one bag of goods between regions; Marena trades only at the coast.
 function traderCatalog(w,id){
  if(id!=='felix'&&!(id==='marena'&&w.region==='saltvik')&&!(id==='zahir'&&w.region==='haarsternort'&&!w.journey&&presentHere(w,id)))return null;
  const stock=w.traderStock?.[id],display=w.traderDisplay?.[id];if(!stock)return null;
  return Object.fromEntries(Object.entries(TRADER_SHOPS[id]).filter(([item])=>stock[item]!==undefined&&(!display||display.includes(item))));
 }
 function ensureTraders(w){
  w.traderStock??={};w.traderDisplay??={};
  w.traderStock.felix??={farmer:1,oldwood:1,ember:1};
  w.traderDisplay.felix??=Object.keys(w.traderStock.felix).slice(0,3);
  if(w.visitedSaltvik){
   w.traderStock.marena??={sailor:1,whalebone:1,dawn:1};
   w.traderDisplay.marena??=Object.keys(w.traderStock.marena).slice(0,3);
  }
 }
 function currentStock(w,source=null){return source?w.traderStock?.[source]:w.region==='haarsternort'?w.haarShops?.[venueId(w,'shop')]:w.stock;}
 function ensureHaarShops(w){
  if(!w.visitedHaarsternort)return;
  w.haarShops??={};
  for(const [id,entry] of Object.entries(HAAR_SHOPS)){
   if(w.haarShops[id])continue;
   // Migration/new city: initialize once. The most expensive items begin scarce.
   w.haarShops[id]=stockFor(entry.shop);
   if(id==='gold-shop')for(const item of ['rose','silver','golden','inspection'])w.haarShops[id][item]=0;
  }
  w.tavernId=w.tavernId==='big-tooth'?'big-tooth':'fish-smell';w.shopId=w.shopId==='gold-shop'?'gold-shop':'dock-shop';
  w.traderStock??={};w.traderDisplay??={};
  w.traderStock.zahir??={ivorytusk:1,onyx:1,dawn:1};
  w.traderDisplay.zahir??=Object.keys(w.traderStock.zahir).slice(0,3);
 }
 function stockFor(shop){return Object.fromEntries(Object.entries(shop).map(([id,x])=>[id,x.stock]));}
 function introduceSaltvik(w,player){
  if(w.visitedSaltvik)return;
  w.stocks??={bramfield:w.stock};
  w.stocks.saltvik=stockFor(SALT_SHOP);
  for(const [id,n] of Object.entries(SALT_NPCS))w.accounts[id]=account(n);
  for(const [id,badge] of [['bart','fish'],['howell','compass']])if(player.tokens?.includes(badge)){const a=w.accounts[id];a.tokens=a.tokens.filter(t=>t!==badge);if(a.token===badge)a.token=null;}
  w.uniqueBadgeIntroduced??={};w.uniqueBadgeIntroduced.fish=true;w.uniqueBadgeIntroduced.compass=true;
  w.visitedSaltvik=true;ensureTraders(w);E.ensure(w);
 }
 

function introduceValcaron(w,player){
   if(w.visitedValcaron)return;

   w.stocks??={bramfield:w.stock};
   w.stocks.valcaron=stockFor(VALCARON_SHOP);

   for(const [id,n] of Object.entries(VALCARON_NPCS)){
     w.accounts[id]??=account(n);
   }

   // Unique badges must never be duplicated.
   w.uniqueBadgeIntroduced??={};

   for(const [id,badge] of [
     ['gaston','rod'],
     ['eloise','libra']
   ]){
     const a=w.accounts[id];

     if(player.tokens?.includes(badge)){
       a.tokens=a.tokens.filter(t=>t!==badge);

       if(a.token===badge){
         a.token=a.tokens[0]||null;
       }
     }

     w.uniqueBadgeIntroduced[badge]=true;
   }

     w.visitedValcaron=true;
     w.valcaronLoadoutVersion=1;
     w.valcaronShopVersion=1;
     E.ensure(w);
}


 function introduceHaar(w,player){
  if(w.visitedHaarsternort)return;
  w.stocks??={bramfield:w.stock};w.stocks.haarsternort={};
  for(const [id,n] of Object.entries(HAAR_NPCS))w.accounts[id]=account(n);
  if(player.tokens?.includes('piratecompass')){const a=w.accounts.raul;a.tokens=a.tokens.filter(t=>t!=='piratecompass');a.token=null;}
  w.uniqueBadgeIntroduced??={};w.uniqueBadgeIntroduced.piratecompass=true;
  w.visitedHaarsternort=true;ensureHaarShops(w);E.ensure(w);
 }
 // The same traveller account and daily presence are shared across both regions.
 function presentHere(w,id,region=w.region){
  if(TRAVEL_NPCS[id])return travelNpcHere(w,id,region);
  if(w.journey)return id==='felix'&&E.isPresent(w,id)&&w.day%7===0;
  if(!E.isPresent(w,id))return false;
  if(id==='thomas'){
   return E.thomasRegion(w.day)===region;
  }
  if(id==='felix')return (w.visitedHaarsternort&&w.day%7===3?'haarsternort':w.visitedSaltvik&&[4,5].includes(w.day%7)?'saltvik':'bramfield')===region;
  if(id==='marena')return region==='saltvik'&&w.day%5===0;
  if(id==='zahir')return region==='haarsternort'&&w.day%10<8;
  return REGIONS[region]?.npcs.includes(id)||false;
 }
 // Undirected road graph: each connection is declared once.
 
 const ROADS=Object.freeze([
  {from:'aureliuskloster',to:'outlawden',days:1,fare:TRAVEL_FARE},
  {from:'bramfield',to:'saltvik',days:1,fare:TRAVEL_FARE},
  {from:'saltvik',to:'haarsternort',days:5,fare:35},
  {from:'haarsternort',to:'valcaron',days:3,fare:25},
  {from:'valcaron',to:'aureliuskloster',days:5,fare:35},
  {from:'aureliuskloster',to:'monastery',days:1,fare:TRAVEL_FARE}
 ]);

 function travelRoutes(w){return ROADS.filter(r=>r.from===w.region||r.to===w.region).map(r=>({to:r.from===w.region?r.to:r.from,days:r.days,fare:r.fare}));}
 function discoveredRegions(w){return Object.keys(REGIONS).filter(id=>id==='bramfield'||id===w.region||(id==='saltvik'&&w.visitedSaltvik)||(id==='haarsternort'&&w.visitedHaarsternort)||w.discoveredRegions?.includes(id));}
 function hubName(w){return REGIONS[w.region]?.hub||'마을';}
 function canRest(w){return w.place==='tavern'&&!w.journey&&!w.activeWork&&!w.encounter?.started;}

 function travelDestination(w){return travelRoutes(w)[0]?.to;}
 function canTravel(w,player,dest=travelDestination(w)){const route=travelRoutes(w).find(r=>r.to===dest);return !!route&&!w.journey&&w.place==='village'&&!w.activeWork&&!w.encounter&&player.coins>=route.fare;}
 function routeStops(days){return days>=5?[{offset:2,kind:'camp'},{offset:days-1,kind:'inn'}]:days>=3?[{offset:days-1,kind:'camp'}]:[];}
 function drawDrinks(rng){
  const all=Object.keys(DRINKS).filter(
    id=>!DRINKS[id].shopOnly
  );
  const out=[];

  while(out.length<4){
    out.push(
      all.splice(
        Math.min(all.length-1,Math.floor(rng()*all.length)),
        1
      )[0]
    );
  }

  return out;
}

function ensureOutlaw(w){
 if(!w.visitedOutlawden&&w.region!=='outlawden')return;
 w.visitedOutlawden=true;
 w.stocks??={};

 const stock=w.stocks.outlawden??={};

 for(const [id,item] of Object.entries(OUTLAW_SHOP)){
  if(!Object.hasOwn(stock,id))stock[id]=item.stock;
 }

 for(const [id,n] of Object.entries(OUTLAW_NPCS)){
  w.accounts[id]??=account({
   ...n,badges:n.badges.filter(b=>b!==n.specialBadge)
  });
 }
 if(!w.hassanForgeryInitialized&&w.accounts.hassan){
  const a=w.accounts.hassan;
  if(!a.tokens.includes('forgery')){
    a.tokens.push('forgery');
  }
  a.token='forgery';
  w.hassanForgeryInitialized=true;
 }

 if(w.region==='outlawden')w.stock=stock;
}

function ensureMonastery(w){
 if(!w.visitedMonastery&&w.region!=='monastery')return;
 w.visitedMonastery=true;
 w.stocks??={};
 const stock=w.stocks.monastery??={};
 for(const [id,item] of Object.entries(MONASTERY_SHOP)){
  if(!Object.hasOwn(stock,id))stock[id]=item.stock;
 }
 for(const [id,n] of Object.entries(MONASTERY_NPCS)){
  // Unique badges are introduced separately, with player ownership known.
  w.accounts[id]??=account({...n,badges:n.badges.filter(b=>b!==n.specialBadge)});
 }
 w.accounts.thomas??=account(AURELIUSKLOSTER_NPCS.thomas);
 if(w.region==='monastery')w.stock=stock;
}
function introduceDivinity(w,player){
 if(!w.accounts.benedict)return;
 w.uniqueBadgeIntroduced??={};
 if(w.uniqueBadgeIntroduced.divinity)return;
 const alreadyOwned=player.tokens?.includes('divinity')||
  Object.values(w.accounts).some(a=>a.tokens?.includes('divinity'));
 if(!alreadyOwned){
  const a=w.accounts.benedict;
  a.tokens.push('divinity');
  a.token='divinity';
 }
 w.uniqueBadgeIntroduced.divinity=true;
}

function arrive(w,player,dest){
  if(dest==='outlawden'){
    w.stocks??={bramfield:w.stock};
    w.visitedOutlawden=true;
    ensureOutlaw(w);
    ensureSpecialBadges(w,player);
    E.ensure(w);
  }
  if(dest==='saltvik')introduceSaltvik(w,player);
  if(dest==='haarsternort')introduceHaar(w,player);
  if(dest==='valcaron')introduceValcaron(w,player);
    if(dest==='aureliuskloster'){
    w.stocks??={bramfield:w.stock};
    w.stocks.aureliuskloster??={};

    for(const [id,n] of Object.entries(AURELIUSKLOSTER_NPCS)){
      w.accounts[id]??=account(n);
    }

    w.visitedAureliuskloster=true;
    ensureAureliusklosterShop(w);
  }
  if(dest==='monastery'){
   w.stocks??={bramfield:w.stock};
   w.visitedMonastery=true;
   ensureMonastery(w);
   introduceDivinity(w,player);
   E.ensure(w);
  }
  w.stocks??={bramfield:w.stock};
  w.stocks[w.region]=w.stock;
  w.region=dest;
  w.discoveredRegions=[
    ...new Set([...discoveredRegions(w),dest])
  ];
  w.stock=w.stocks[dest];
  w.place='village';
  delete w.journey;
  return dest;
}

 function advanceJourney(w,player,rng=Math.random){
  if(!w.journey||w.encounter||w.activeWork)throw Error('지금은 여정을 이어갈 수 없다.');
  const j=w.journey,next=j.stops[j.index],day=next?j.departDay+next.offset:j.arrivalDay;
  while(w.day<day)advanceDay(w,rng);
  if(!next)return arrive(w,player,j.to);
  j.index++;j.stop=next.kind;j.drinks=next.kind==='inn'?drawDrinks(rng):[];w.place='tavern';return next.kind;
 }
 function travel(w,player,rng=Math.random,days=null,dest=travelDestination(w)){
  const route=travelRoutes(w).find(r=>r.to===dest);days=days??route?.days;
  if(!canTravel(w,player,dest)||!Number.isSafeInteger(days)||days<1||days>30)throw Error('지금은 길을 떠날 수 없다.');
  player.coins-=route.fare;
  w.journey={from:w.region,to:dest,route:routeKey(w.region,dest),departDay:w.day,arrivalDay:w.day+days,stops:routeStops(days),index:0,stop:null,drinks:[]};
  return advanceJourney(w,player,rng);
 }


function ensureValcaronShop(w){
  if(!w.visitedValcaron)return false;
  if(w.valcaronShopVersion>=1)return false;

  w.stocks??={};
  w.stocks.valcaron??={};

  const stock=w.stocks.valcaron;

  for(const [id,item] of Object.entries(VALCARON_SHOP)){
    if(!Object.hasOwn(stock,id)){
      stock[id]=item.stock;
    }
  }

  if(w.region==='valcaron'){
    w.stock=stock;
  }

  w.valcaronShopVersion=1;
  return true;
}
 
function ensureAureliusklosterShop(w){
  if(!w.visitedAureliuskloster)return;

  w.stocks??={};
  const stock=w.stocks.aureliuskloster??={};

  for(const [id,item] of Object.entries(AURELIUSKLOSTER_SHOP)){
    if(!Object.hasOwn(stock,id)){
      stock[id]=item.stock;
    }
  }

  if(w.region==='aureliuskloster'){
    w.stock=stock;
  }
}

function ensureRegions(w){
  ensureTravelAccounts(w);ensureTraders(w);

  if(!w.visitedSaltvik&&
    !w.visitedHaarsternort&&
    !w.visitedValcaron&&
    !w.visitedAureliuskloster&&
    !w.visitedMonastery&&w.region!=='monastery'&&
    !w.visitedOutlawden&&w.region!=='outlawden')return;

  w.stocks??={bramfield:stockFor(SHOP),saltvik:stockFor(SALT_SHOP)};

  if(w.visitedHaarsternort){
    w.stocks.haarsternort??={};
    for(const [id,n] of Object.entries(HAAR_NPCS))w.accounts[id]??=account(n);
    ensureHaarShops(w);
    if(w.encounter?.venue){
      if(w.encounter.place==='tavern')w.tavernId=w.encounter.venue;
      else if(w.encounter.place==='shop')w.shopId=w.encounter.venue;
    }
  }

  if(w.visitedValcaron){
    w.stocks.valcaron??={};
    for(const [id,n] of Object.entries(VALCARON_NPCS)){
      w.accounts[id]??=account(n);
    }
  }
  if(w.visitedAureliuskloster||
     w.region==='aureliuskloster'){
    w.visitedAureliuskloster=true;
    w.stocks.aureliuskloster??={};

    for(const [id,n] of Object.entries(AURELIUSKLOSTER_NPCS)){
      w.accounts[id]??=account(n);
    }
  }
    
  
  w.stocks[w.region]=w.stock||w.stocks[w.region];
  w.stock=w.stocks[w.region];

  ensureValcaronShop(w);
  ensureAureliusklosterShop(w);
  ensureMonastery(w);
  ensureOutlaw(w);

}


 function account(n){
  const owned={bone:6};for(const type of n.extra)owned[type]=(owned[type]||0)+1;
  return {coins:n.coins,owned,deck:[...Array(6-n.extra.length).fill('bone'),...n.extra],tokens:[...n.badges],token:n.badges[0]||null};
 }
 function fresh(){
  const w={region:'bramfield',day:1,slot:0,place:'village',encounter:null,met:{},drinkMet:{},tableDrink:null,matches:0,workCount:0,memories:{},economy:E.fresh(1),uniqueBadgeIntroduced:{oak:true},
   accounts:Object.fromEntries(Object.entries(NPCS).map(([id,n])=>[id,account(n)])),
   stock:Object.fromEntries(Object.entries(SHOP).map(([id,x])=>[id,x.stock]))};
  ensureTravelAccounts(w);ensureTraders(w);return w;
 }
 function canSpend(w){return w.slot<slotsFor(w)&&!w.encounter&&!w.activeWork;}
 // Older saves lack a work counter. Each spent slot was either a work shift
 // or a unique reserved NPC encounter (including declined encounters).
 function workCount(w){
  const count=Number.isInteger(w.workCount)?w.workCount:(w.slot||0)-Object.values(w.met||{}).reduce((sum,n)=>sum+(Number.isInteger(n)&&n>0?n:0),0);
  return Math.max(0,Math.min(WORK_LIMIT,count));
 }
  function canWork(w){
    return !w.journey&&
      canSpend(w)&&
      workCount(w)<WORK_LIMIT;
  }
 // The same merchant can never be in the shop and tavern simultaneously.
 // Preserve an already-reserved encounter, including pre-schedule saves.
 function encounterPlace(e){return e?.place==='shop'?'shop':'tavern';}
 function merchantLocation(w,slot=sceneSlot(w),id=merchantId(w)){
  if(['aureliuskloster','monastery','outlawden'].includes(w.region)&&!w.journey){
   if(w.encounter?.npcId===id)return encounterPlace(w.encounter);
   if(slot>=SLOTS)return 'home';
   return slot<4?'shop':'tavern';
  }
  if(w.region==='haarsternort'&&!w.journey){
   if(w.encounter?.npcId===id)return encounterPlace(w.encounter);
   if(slot>=SLOTS)return 'home';
   return slot<3?'shop':'tavern';
  }
  if(w.encounter?.npcId===merchantId(w))return encounterPlace(w.encounter);
  if(slot>=SLOTS)return 'home';
  if(slot<4)return 'shop';
  // On travelling-trader absence days, Marta goes to the tavern too, so
  // five different opponents can still be met if the entire day is spent there.
  return w.day%2===1||!presentHere(w,'felix')?'tavern':'shop';
 }
 function shopOpen(w){return !w.journey&&!!merchantId(w)&&(w.region!=='haarsternort'||w.place==='shop')&&merchantLocation(w)==='shop';}
 const BIG_NPCS=new Set(['katharina','leonora','kaspar','balthazar','zahir','casano']);
 function tavernForNpc(w,id){
  if(w.region!=='haarsternort'||w.journey)return null;
  if(id==='hagen')return 'fish-smell';
  if(id==='katharina')return 'big-tooth';
  if(id==='zahir')return (w.day+w.slot)%3===0?'fish-smell':'big-tooth';
  if(id==='sabina')return (w.day+w.slot)%3===1?'big-tooth':'fish-smell';
  if(id==='raul')return w.slot>=2&&(w.day+w.slot)%4===0?'big-tooth':'fish-smell';
  if(id==='leonora')return w.slot>=2&&(w.day+w.slot)%4===1?'fish-smell':'big-tooth';
  if(id==='felix'||TRAVEL_NPCS[id])return (w.day+id.length)%2?'fish-smell':'big-tooth';
  return BIG_NPCS.has(id)?'big-tooth':'fish-smell';
 }
 function atTavern(w,id){
  if(w.region==='haarsternort'&&!w.journey){
   if(['sabina','katharina'].includes(id)&&merchantLocation(w,w.slot,id)!=='tavern')return false;
   if(tavernForNpc(w,id)!==venueId(w,'tavern'))return false;
   return !!w.accounts[id]&&presentHere(w,id)&&(ALL_NPCS[id]?.weight?.[w.slot]||0)>0;
  }
  return !!w.accounts[id]&&presentHere(w,id)&&(id!==merchantId(w)||merchantLocation(w,w.slot)==='tavern')&&(ALL_NPCS[id]?.weight?.[w.slot]||0)>0;
 }
 function localTavernNpcs(w){
  if(!canSpend(w)||w.journey)return [];
  return regionInfo(w).npcs.filter(id=>!ALL_NPCS[id].drinkOnly&&!(w.met?.[id]>0)&&atTavern(w,id));
 }
 function travelCandidates(w){if(!canSpend(w))return [];return [...Object.keys(TRAVEL_NPCS),...(w.journey?['felix']:[])].filter(id=>!ALL_NPCS[id].drinkOnly&&!(w.met?.[id]>0)&&atTavern(w,id));}
 function tavernNpcs(w){return w.journey?travelCandidates(w):localTavernNpcs(w);}
 function drinkCatalog(w){
  return Object.fromEntries(
    (stopKind(w)?w.journey.drinks:regionInfo(w).drinks||[])
    .map(id=>[id,DRINKS[id]])
    .filter(([id,d])=>d&&(
      !d.shopOnly||
      (!w.journey&&w.region==='outlawden'&&id==='grape-moonshine')
    ))
 );
}
 function drinkCount(player,id){
  const n=player.drinks?.[id];return Object.hasOwn(DRINKS,id)&&Number.isSafeInteger(n)&&n>0?n:0;
 }
 function drinkCandidates(w,id){
  if(!canSpend(w)||!Object.hasOwn(DRINKS,id))return [];
  // A drink may introduce a new NPC or recall one met earlier. Each NPC
  // accepts at most one drink invitation per day, even if they decline a wager.
  return [...regionInfo(w).npcs,...Object.keys(TRAVEL_NPCS),...(w.journey?['felix']:[])].filter(npc=>
   !w.drinkMet?.[npc]&&(w.met?.[npc]||0)<2&&atTavern(w,npc)&&
   ALL_NPCS[npc].preferredDrinks?.includes(id));
 }
 function canBuyDrink(w,player,id){
  const drink=drinkCatalog(w)[id],keeper=w.accounts[regionInfo(w).tavernKeeper];
  return w.place==='tavern'&&canSpend(w)&&!!drink&&(!!keeper||stopKind(w)==='inn'||
    (!w.journey&&w.region==='outlawden'))&&player.coins>=drink.price&&drinkCount(player,id)<Number.MAX_SAFE_INTEGER;
 }
 function buyDrink(w,player,id){
  if(!canBuyDrink(w,player,id))throw Error('지금은 술을 살 수 없다.');
  const drink=DRINKS[id],keeper=w.accounts[regionInfo(w).tavernKeeper];
  player.drinks??={};player.drinks[id]=drinkCount(player,id)+1;
  player.coins-=drink.price;if(keeper)keeper.coins+=drink.price;
  return drink.price;
 }
 // Setting a drink on the table only reserves the choice, not the inventory.
 function prepareDrink(w,player,id){
  if(w.place!=='tavern'||!canSpend(w))throw Error('지금은 잔을 준비할 수 없다.');
  if(id!==null&&!drinkCount(player,id))throw Error('준비한 술이 없다.');
  w.tableDrink=id;return id;
 }
 function tavernWaitCandidates(w,player){
  if(w.tableDrink)return drinkCount(player,w.tableDrink)?drinkCandidates(w,w.tableDrink):[];
  return [...localTavernNpcs(w),...travelCandidates(w)];
 }
 function waitInTavern(w,player,rng=Math.random){
  if(w.place!=='tavern'||!canSpend(w))throw Error('지금은 기다릴 수 없다.');
  // No fallback to an ordinary guest if a placed drink has no eligible guest.
  if(w.tableDrink)return meetWithDrink(w,player,w.tableDrink,rng);
  const travelers=travelCandidates(w),locals=localTavernNpcs(w);
  if(w.journey){
   if(!travelers.length||rng()>=(stopKind(w)==='camp'?.70:.85)){w.slot++;return null;}
   return reserveEncounter(w,weightedNpc(w,travelers,rng),'tavern');
  }
  if(travelers.length&&(!locals.length||rng()>=.82))return reserveEncounter(w,weightedNpc(w,travelers,rng),'tavern');
  return meet(w,rng);
 }
 function reserveEncounter(w,id,place,drink=null){
  const slot=w.slot;w.met??={};const seen=!!w.met[id];w.met[id]=(w.met[id]||0)+1;w.slot++;
  w.encounter={npcId:id,day:w.day,slot,place,started:false,offer:null};if(w.region==='haarsternort'&&!w.journey)w.encounter.venue=venueId(w,place);w.place=place;w.tableDrink=null;
  if(drink){w.drinkMet??={};w.drinkMet[id]=1;w.encounter.drink=drink;w.encounter.drinkRepeat=seen;}
  return w.encounter;
 }
 function meetMerchant(w){
  if(!canSpend(w)||w.place!=='shop'||!shopOpen(w)||w.met?.[merchantId(w)]>0||ALL_NPCS[merchantId(w)].drinkOnly)throw Error('지금은 상인과 한 판 할 수 없다.');
  return reserveEncounter(w,merchantId(w),'shop');
 }
 function weightedNpc(w,ids,rng){
  const weights=ids.map(id=>{const n=TRAVEL_NPCS[id];if(!n)return ALL_NPCS[id].weight[w.slot];const days=w.day-(w.memories?.[id]?.lastMeeting?.day||-20),base=n.route[stopKind(w)==='inn'?1:0];return base*(days<=2?.35:days>=10?1.5:1);});
  let pick=rng()*weights.reduce((a,b)=>a+b,0),i=weights.findIndex(weight=>(pick-=weight)<0);
  return ids[i<0?ids.length-1:i];
 }
 function meet(w,rng=Math.random){
  if(!canSpend(w))throw Error('오늘의 시간이 부족하거나 현재 만남을 끝내지 않았습니다.');
  const ids=w.journey?travelCandidates(w):localTavernNpcs(w);
  if(!ids.length)throw Error('오늘은 더 이상 새로운 손님을 만날 수 없습니다.');
  return reserveEncounter(w,weightedNpc(w,ids,rng),'tavern');
 }
 function meetWithDrink(w,player,drink,rng=Math.random){
  if(w.place!=='tavern'||!canSpend(w))throw Error('지금은 잔을 권할 수 없다.');
  if(!drinkCount(player,drink))throw Error('권할 술이 없다.');
  const ids=drinkCandidates(w,drink);
  if(!ids.length)throw Error('이 잔을 반길 손님이 보이지 않는다.');
  const id=weightedNpc(w,ids,rng);
  player.drinks[drink]--;
  return reserveEncounter(w,id,'tavern',drink);
 }
 // NPC memories are compact per-person state, not a visible match-history log.
 function emptyMemory(){return {meetings:0,lastMeeting:null,matches:0,lastMatch:null,streak:{winner:null,count:0},claims:[]};}
 function memoryFor(w,id){return w.memories?.[id]||emptyMemory();}
 function recordMeeting(w,outcome){
  const e=w.encounter;if(!e)return;
  w.memories??={};const m=w.memories[e.npcId]??=emptyMemory();
  m.meetings++;m.lastMeeting={day:e.day,region:visitKey(w),outcome};return m;
 }
 function recordMatch(w,m,details){
  if(!details||!['player','ai'].includes(details.winner))return;
  const {winner,mode,stake=0,result,scores}=details;
  const dice=[...(result?.dice||[])],badges=[...(result?.badges||[])],day=w.encounter.day;
  m.matches++;m.streak={winner,count:m.streak.winner===winner?m.streak.count+1:1};
  m.lastMatch={day,region:visitKey(w),winner,mode,stake,coins:result?.coins||0,dice,badges,
   scores:{player:scores?.player||0,ai:scores?.ai||0}};
  // Ownership is by item type, so a claim is for that type, not a fictional
  // unique physical copy. Clear one claim when an equivalent item is won back.
  for(const [kind,ids] of [['dice',dice],['badge',badges]])for(const id of ids){
   const existing=m.claims.find(c=>c.kind===kind&&c.id===id);
   if(winner==='player'){
    if(existing){existing.count++;existing.day=day;}else m.claims.push({kind,id,count:1,day});
   }else if(existing){existing.count--;if(existing.count===0)m.claims=m.claims.filter(c=>c!==existing);}
  }
 }
 function claimFor(w,id,kind,eligible){
  return memoryFor(w,id).claims.filter(c=>c.kind===kind&&c.count>0&&eligible.includes(c.id)).sort((a,b)=>b.day-a.day)[0]||null;
 }
 function decline(w){if(!w.encounter||w.encounter.started)throw Error('진행 중인 대결은 건너뛸 수 없습니다.');recordMeeting(w,'declined');w.encounter=null;}
 function start(w){if(!w.encounter||w.encounter.started)throw Error('현재 만남에서는 더 이상 대결할 수 없습니다.');w.encounter.started=true;return w.encounter;}
 function finish(w,details=null){if(!w.encounter?.started)throw Error('진행 중인 대결이 없습니다.');const m=recordMeeting(w,'played');recordMatch(w,m,details);w.matches++;w.place=encounterPlace(w.encounter);w.encounter=null;}
 function rest(w,rng=Math.random){if(w.journey)throw Error('여정을 이어가세요.');return advanceDay(w,rng);}
 function advanceDay(w,rng=Math.random){if(w.activeWork)throw Error('일을 마친 후 휴식하세요.');if(w.encounter?.started)throw Error('대결을 마친 후 휴식하세요.');if(w.encounter)decline(w);const next=w.day+1;
  ensureTraders(w);
  if(w.visitedSaltvik){
   w.stocks[w.region]=w.stock;const current=w.stock;w.stock=w.stocks.bramfield;
   try{E.advance(w,next,SHOP,rng);E.advanceSalt(w,next,SALT_SHOP,w.stocks.saltvik,rng);}finally{w.stock=current;}
  }else E.advance(w,next,SHOP,rng);
  E.advanceTraders(w,next,TRADER_SHOPS,rng);
  ensureTravelAccounts(w);
  // Small off-screen earnings cover future stakes without replenishing lost prizes.
  
E.advanceTravel(w,next,rng);
E.advanceHaar(w,next,rng,HAAR_SHOPS);
E.advanceValcaron(
  w,
  next,
  rng,
  VALCARON_SHOP,
  VALCARON_RARE_STOCK
);

E.advanceAureliuskloster(
  w,
  next,
  rng,
  AURELIUSKLOSTER_SHOP
);
E.advanceMonastery(w,next,rng,MONASTERY_SHOP);
E.advanceOutlaw(w,next,rng,OUTLAW_SHOP);

  w.day=next;w.slot=0;w.met={};w.drinkMet={};w.tableDrink=null;w.matches=0;w.workCount=0;w.encounter=null;w.place='village';}
 // Work dice are fair six-sided dice, independent of the player's equipment.
 const WORK_JOBS=Object.freeze({
    outlawden:Object.freeze({
    count:6,
    faces:[
      'barrel-intact',
      'barrel-intact',
      'barrel-intact',
      'barrel-intact',
      'barrel-intact',
      'barrel-broken'
    ]
  }),
  monastery:Object.freeze({
   count:6,
   faces:['herb-plantain','herb-yarrow','herb-sage','herb-stjohn','herb-poison','herb-stone'],
   rerolls:3
  }),

  aureliuskloster:Object.freeze({
    count:6,
    faces:[
      'grape-small',
      'grape-small',
      'grape-large',
      'grape-large',
      'basket-small',
      'basket-large'
    ]
  }), 
  valcaron:Object.freeze({
   count:6,
   faces:['ore','ore','ore','ore','powder','powder']
  }),
  bramfield:Object.freeze({count:5,faces:['stone','stone','wheat','wheat','wheat','bundle']}),
  saltvik:Object.freeze({count:6,faces:['herring','cod','flounder','sardine','mackerel','mullet']}),
  haarsternort:Object.freeze({count:6,faces:['crate','crate','barrel','barrel','sack','sack']})
 });
 function workJob(w){return WORK_JOBS[w.region]||WORK_JOBS.bramfield;}
 function workFace(rng){return Math.min(5,Math.max(0,Math.floor(rng()*6)));}
 function herbOrder(rng){
  const u=rng(),first=Math.min(3,Math.floor(rng()*4));
  const others=[0,1,2,3].filter(n=>n!==first);
  const second=others[Math.min(2,Math.floor(rng()*3))];
  return [{face:first,required:u<.3?2:3},{face:second,required:u<.8?2:3}];
 }
 function validHerbOrder(order){
  return Array.isArray(order)&&order.length===2&&
   order.every(o=>o&&Number.isInteger(o.face)&&o.face>=0&&o.face<4&&[2,3].includes(o.required))&&
   order[0].face!==order[1].face;
 }
 function beginWork(w,rng=Math.random){

  if(w.place!=='village'||!canWork(w))throw Error('지금은 일할 수 없다.');
  const job=workJob(w),slot=w.slot,count=workCount(w);
  const active={region:w.region,day:w.day,slot,dice:Array.from({length:job.count},()=>workFace(rng)),held:[],rerolled:false};
  if(w.region==='monastery'){
   active.order=herbOrder(rng);
   active.rerollsUsed=0;
  }
    if(w.region==='outlawden'){
    active.rerollsUsed=0;
    active.held=active.dice
      .map((n,i)=>n===5?i:-1)
      .filter(i=>i>=0);
    active.rerolled=active.held.length===6;
  }
  w.slot++;w.workCount=count+1;w.activeWork=active;return active;

 }
 function ensureWork(w){
  const a=w.activeWork,job=workJob(w);
  if(!a||w.encounter||w.place!=='village'||a.region!==w.region||a.day!==w.day||a.slot!==w.slot-1||
    !Array.isArray(a.dice)||a.dice.length!==job.count||!a.dice.every(n=>Number.isInteger(n)&&n>=0&&n<6)||
    !Array.isArray(a.held)||!a.held.every(n=>Number.isInteger(n)&&n>=0&&n<job.count)||typeof a.rerolled!=='boolean'){
   delete w.activeWork;return null;
  }
  if(a.region==='monastery'&&(!validHerbOrder(a.order)||
    !Number.isInteger(a.rerollsUsed)||a.rerollsUsed<0||a.rerollsUsed>3||
    a.rerolled!==(a.rerollsUsed===3))){
   delete w.activeWork;return null;
  }
    if(a.region==='outlawden'){
    if(!Number.isSafeInteger(a.rerollsUsed)||
       a.rerollsUsed<0){
      delete w.activeWork;
      return null;
    }
    a.held=a.dice
      .map((n,i)=>n===5?i:-1)
      .filter(i=>i>=0);
    a.rerolled=a.held.length===6;
  }
  a.held=[...new Set(a.held)];return a;

 }
 function toggleWork(w,i){
  if(w.activeWork?.region==='outlawden')return false;
  const a=w.activeWork;if(!a||a.rerolled||!Number.isInteger(i)||i<0||i>=a.dice.length)return false;
  if(a.held.includes(i))a.held=a.held.filter(n=>n!==i);else a.held.push(i);return true;
 }
function rerollWork(w,rng=Math.random){
  const a=w.activeWork;
  if(!a||a.rerolled||a.held.length===a.dice.length)return false;

  a.dice=a.dice.map((n,i)=>
    a.held.includes(i)?n:workFace(rng)
  );

  if(a.region==='outlawden'){
    a.rerollsUsed++;
    a.held=a.dice
      .map((n,i)=>n===5?i:-1)
      .filter(i=>i>=0);
    a.rerolled=a.held.length===6;
  }else if(a.region==='monastery'){
    a.rerollsUsed++;
    a.rerolled=a.rerollsUsed>=workJob(w).rerolls;
  }else{
    a.rerolled=true;
  }

  return true;
}
 function workResult(w){
  const a=w.activeWork;if(!a)return null;
  if(a.region==='outlawden'){
    const amount=a.dice.filter(n=>n!==5).length;
    const rounds=a.rerollsUsed;
    const multiplier=
      rounds>=16?5:
      rounds>=13?3:
      rounds>=10?2:
      rounds>=7?1.5:1;

    const pay=Math.floor(rounds*amount*multiplier);

    return {
      amount,
      broken:6-amount,
      rounds,
      multiplier,
      base:0,
      bonus:pay,
      pay
    };
  }

  if(a.region==='monastery'){
   const orders=a.order.map(o=>({
    ...o,collected:a.dice.filter(n=>n===o.face).length
   }));
   const amount=orders.reduce((sum,o)=>sum+Math.min(o.required,o.collected),0);
   const completed=orders.filter(o=>o.collected>=o.required).length;
   const full=completed===2;
   const base=regionInfo(w).workPay,bonus=amount+completed+(full?2:0);
   return {amount,base,bonus,pay:base+bonus,orders,completed,full};
  }

  if(a.region==='aureliuskloster'){
    let grapes=0,capacity=0;

    for(const n of a.dice){
      if(n<2)grapes+=1;
      else if(n<4)grapes+=2;
      else if(n===4)capacity+=3;
      else capacity+=5;
    }

    const amount=Math.min(grapes,capacity);
    const base=regionInfo(w).workPay;

    return {
      amount,
      base,
      bonus:amount,
      pay:base+amount,
      grapes,
      capacity
    };
  }

  let amount,bonus;
    if(a.region==='valcaron'){
   amount=a.dice.filter(n=>n>=4).length;
   bonus=amount*2;
  }else if(a.region==='saltvik'){
   const counts=Array(6).fill(0);for(const n of a.dice)counts[n]++;
   amount=counts.reduce((sum,n)=>sum+Math.floor(n/2),0);bonus=[0,1,2,4][amount];
  }else if(a.region==='haarsternort'){
   const counts=[0,0,0];for(const n of a.dice)counts[Math.floor(n/2)]++;amount=Math.min(...counts);bonus=[0,3,7][amount];
  }else{
   amount=a.dice.reduce((sum,n)=>sum+(n<2?0:n===5?2:1),0);
   bonus=Math.min(3,Math.max(0,amount-4));
  }
  const base=regionInfo(w).workPay;return {amount,base,bonus,pay:base+bonus};
 }
 function finishWork(w,player){
  const result=workResult(w);if(!result)return null;
  player.coins+=result.pay;delete w.activeWork;return result;
 }
 function work(w,player){
  if(w.region==='outlawden'||w.region==='monastery'||w.journey||!canSpend(w))throw Error('오늘의 남은 시간이 없습니다.');
  const count=workCount(w);
  if(count>=WORK_LIMIT)throw Error('오늘은 더 이상 일거리가 없다.');
  w.slot++;w.workCount=count+1;const pay=regionInfo(w).workPay;player.coins+=pay;return pay;
 }
 // Special prizes are introduced exactly once, including older saves.

function ensureValcaronLoadouts(w){
  if(!w.visitedValcaron)return false;
  if(w.valcaronLoadoutVersion>=1)return false;

  for(const [id,n] of Object.entries(VALCARON_NPCS)){
    const a=w.accounts[id];
    if(!a)continue;

    // Restore only the missing part of the initial equipment.
    const required={};

    for(const type of n.extra){
      required[type]=(required[type]||0)+1;
    }

    for(const [type,count] of Object.entries(required)){
      a.owned[type]=Math.max(a.owned[type]||0,count);
    }

    // Preserve existing special dice and fill basic-dice slots.
    const deck=[...a.deck];
    const equipped={};

    for(const type of deck){
      equipped[type]=(equipped[type]||0)+1;
    }

    for(const [type,count] of Object.entries(required)){
      let missing=Math.max(0,count-(equipped[type]||0));

      while(missing>0){
        const index=deck.indexOf('bone');
        if(index<0)break;

        deck[index]=type;
        missing--;
      }
    }

    a.deck=deck;

    // Ordinary starting badges only.
    // Unique badges are managed separately.
    for(const badge of n.badges){
      if(badge===n.specialBadge)continue;

      if(!a.tokens.includes(badge)){
        a.tokens.push(badge);
      }

      if(!a.token){
        a.token=badge;
      }
    }
  }

  w.valcaronLoadoutVersion=1;
  return true;
}

 function ensureSpecialBadges(w,player){
  w.uniqueBadgeIntroduced??={};
  introduceDivinity(w,player);
  for(const [id,n] of Object.entries(ALL_NPCS)){
   const badge=n.specialBadge;if(!badge||!w.accounts[id]||w.uniqueBadgeIntroduced[badge])continue;
   const a=w.accounts[id];
   if(!player.tokens.includes(badge)&&!a.tokens.includes(badge)){a.tokens.push(badge);a.token=badge;}
   w.uniqueBadgeIntroduced[badge]=true;
  }
 }
 function regionMaxStake(w={region:'bramfield'}){return regionInfo(w).maxStake;}
 function specialOffer(w,id,player){
  const n=ALL_NPCS[id],r=w.accounts[id],badge=n?.specialBadge,stake=regionMaxStake(w);
  if((!regionInfo(w).npcs.includes(id)&&!TRAVEL_NPCS[id])||!badge||!r||!r.tokens.includes(badge)||player.tokens.includes(badge)||player.coins<stake)return null;
  return {mode:'special-badge',stake,badge};
 }
 function stakeOptions(npcId,player,rival,region='bramfield'){
  const n=ALL_NPCS[npcId];
  if(!n)return [];

  const max=npcId==='felix'&&region==='saltvik'?30:n.max;

  const stakes=Array.isArray(n.stakes)
    ?n.stakes
    :[0,5,10,15,20,25,30,40,50,60,80,100]
    .filter(x=>x>=n.min&&x<=max);

  return stakes.filter(x=>x<=player.coins&&x<=rival.coins);
 }
 function buy(w,player,id,source=null){
  const trader=source
    &&w.encounter?.npcId===source
    &&!w.encounter.started
    &&w.place===encounterPlace(w.encounter);

  if(source
    ?!trader
    :!shopOpen(w)
      ||w.encounter?.started
      ||w.encounter?.npcId===merchantId(w)
      ||(['haarsternort','aureliuskloster','monastery','outlawden'].includes(w.region)
        &&w.place!=='shop')
  ){
    throw Error('지금은 물건을 살 수 없다.');
  }

  const stock=currentStock(w,source);

  const item=(
    source
      ?traderCatalog(w,source)
      :shopCatalog(w)
  )?.[id];

  if(!item||!stock?.[id]){
    throw Error('판매 재고가 없습니다.');
  }

  if(player.coins<item.price){
    throw Error('소지금이 부족합니다.');
  }

  if(item.drink&&(
    !Object.hasOwn(DRINKS,id)
    ||drinkCount(player,id)>=Number.MAX_SAFE_INTEGER
  )){
    throw Error('더 이상 술을 보유할 수 없다.');
  }

  player.coins-=item.price;
  w.accounts[source||merchantId(w)].coins+=item.price;
  stock[id]--;

  if(item.drink){
    player.drinks??={};
    player.drinks[id]=drinkCount(player,id)+1;
  }else if(item.badge){
    player.tokens.push(id);
  }else{
    player.owned[id]=(player.owned[id]||0)+1;
  }

  return item.price;
 }
 return Object.freeze({KINGDOM,SLOTS,WORK_LIMIT,TIMES,NPCS,TRAVEL_NPCS,ALL_NPCS,SALT_NPCS,HAAR_NPCS,VALCARON_NPCS,AURELIUSKLOSTER_NPCS,MONASTERY_NPCS,MONASTERY_SHOP,OUTLAW_SHOP,SHOP,HAAR_NPCS,SHOP,SALT_SHOP,HAAR_SHOPS,VALCARON_SHOP,VALCARON_RARE_STOCK,REGIONS,ROADS,DRINKS,TRAVEL_FARE,discoveredRegions,hubName,canRest,regionInfo,venueId,selectVenue,tavernForNpc,merchantId,shopCatalog,drinkCatalog,drinkCount,drinkCandidates,canBuyDrink,buyDrink,prepareDrink,tavernWaitCandidates,waitInTavern,meetWithDrink,traderCatalog,currentStock,travelRoutes,travelDestination,canTravel,travel,advanceJourney,routeStops,stopKind,slotsFor,stopDue,travellerPosition,ensureRegions,presentHere,encounterPlace,merchantLocation,shopOpen,tavernNpcs,meetMerchant,sceneSlot,sceneFor,fresh,memoryFor,claimFor,activityFor:E.activityFor,isPresent:E.isPresent,ensureEconomy:E.ensure,ensureSpecialBadges,ensureValcaronLoadouts,regionMaxStake,specialOffer,canSpend,workCount,canWork,workJob,beginWork,ensureWork,toggleWork,rerollWork,workResult,finishWork,meet,decline,start,finish,rest,work,stakeOptions,buy});
});

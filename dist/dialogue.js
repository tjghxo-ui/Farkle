/* In-world dialogue derived from the actual, settled history of one NPC. */
(function(root,factory){
 const cjs=typeof module==='object'&&module.exports;
 const api=factory(cjs?require('./world.js'):root.BramfieldWorld,cjs?require('./rules.js'):root.FarkleRules,cjs?require('./saltvik-dialogue.js'):root.SaltvikDialogue);
 if(cjs)module.exports=api;else root.FarkleDialogue=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(W,R,S){
 'use strict';
 const PORT={"hagen":{"familiar":"또 너냐.","won":"지난번에 돈은 다 내고 갔었지? 그럼 앉아.","lost":"저번 일은 잊어. 오늘은 새 판이다.","away":"살아 있었군. 앉아.","drink":["흑맥주라고? 그래. 앉지.","또 한 잔인가. 컵 가져와."],"wagers":{"cash":"좋아. 돈부터 올려.","dice":"좋아. 남의 주사위 탓은 하지 말고.","badge":"졌다고 돌려달라는 소리는 하지 마라."},"reactions":{"aiBig":"흠. 나쁘지 않군.","aiBust":"젠장.","aiHot":"한 번 더.","aiLead":"아직 이 정도는 굴릴 줄 알아.","playerBig":"허, 제법이군.","playerBust":"욕심이 많았군.","playerHot":"전부 썼다고?","playerLead":"아직 끝난 거 아니다.","aiReply":"내 차례는 남았어.","aiWin":"돈 내놔.","playerWin":"그래. 가져가."},"talk":["외상은 안 돼. 아무리 단골이어도.","바닥에 생선은 던지지 마라. 냄새는 이미 충분하니까.","여기서 조용히 술 마시는 놈이 제일 좋은 손님이야.","저기 의자는 앉기 전에 다리부터 확인해.","갈매기 소리는 술 마시고도 들을 만큼 시끄럽지.","라울의 앵무새는 술값도 안 내더군.","큰 이빨? 거기 갈 돈 있으면 술 한 잔 더 마셔."]},"ishmael":{"familiar":"또 만났군. 육지에서 할 일도 별로 없으니 한 판 하지.","won":"지난번엔 바다가 내 편이었나 보군.","lost":"지난번엔 자네가 한 수 위였지.","away":"오랜만이군. 바다에 다녀왔나?","drink":["럼주라. 오랜 항해에 지친 기분이 풀리는군.","좋네. 아직 닻을 올릴 때는 아니니까."],"wagers":{"cash":"좋네. 어디 한 번 운을 시험해 보세.","dice":"좋지. 이건 바다에서 가져온 주사위라네.","badge":"좋네. 바다에서는 약속을 지켜야지."},"reactions":{"aiBig":"좋은 바람이 부는군.","aiBust":"흠, 운이 나빴어.","aiHot":"아직 바람이 남아 있군.","aiLead":"조금 앞서고 있군.","playerBig":"제법 멀리까지 항해하셨군.","playerBust":"바다도 이렇게 변덕스럽지.","playerHot":"이런, 대단한 솜씨군.","playerLead":"아직 항해는 끝나지 않았네.","aiReply":"마지막 한 번까지 굴려 보지.","aiWin":"좋은 승부였네.","playerWin":"오늘은 자네가 승자군."},"talk":["이스마엘이라고 부르게. 그거면 충분하지.","고래는 생각보다 조용히 나타나더군.","바다를 오래 바라보면 시간 감각을 잊어버리지.","이 주사위는 고래뼈로 만들었네. 손에 익숙하지.","육지에 있으면 자꾸 배가 그리워져.","수평선 너머에는 무엇이 있을까. 가 봐도 또 수평선이 있더군.",{"text":"바다 위에서는 인간이 참 작은 존재라는 생각이 들더군.","rare":0.04}]},"nichols":{"familiar":"오, 자네인가. 앉게나.","won":"지난번 덕분에 술값은 아꼈네.","lost":"저번에 잃은 돈은 다시 벌어왔지.","away":"다른 항구라도 다녀왔나? 나는 여전히 여기 있네.","drink":["이런, 내 자리가 벌써 마련되어 있었군.","한 잔 더 마시고 한 판 더 하지."],"wagers":{"cash":"좋지. 하루 품삯 정도야.","dice":"그래. 주사위도 가끔 주인을 바꿔야지.","badge":"이것도 제법 아끼는 물건인데 말이야. 좋네!"},"reactions":{"aiBig":"오늘은 일찍 쉬어도 되겠는데.","aiBust":"에이, 손이 말을 안 듣는군.","aiHot":"잔을 비우듯 깨끗하게 비웠군.","aiLead":"이 정도면 충분하겠어.","playerBig":"그렇게 한꺼번에 가져가면 내 몫은 어쩌라고.","playerBust":"너무 많이 담으면 바구니가 터지는 법이지.","playerHot":"허, 손이 제법 빠르군.","playerLead":"아직 내 차례가 남았잖나.","aiReply":"일이 끝날 때까진 퇴근할 수 없지.","aiWin":"하겐! 맥주 한 잔 더 주게.","playerWin":"뭐, 짐 몇 상자 더 나르면 되지."},"talk":["하루 종일 무거운 것만 들었더니 주사위가 이렇게 가벼울 수가 없군.","오늘은 포도주 통을 옮겼네. 한 통쯤 새어도 좋았을 텐데.","짐에는 주인이 있어도, 허리 통증은 온전히 내 것이지.","갈매기들은 일도 안 하면서 생선을 먹더군. 부러운 녀석들이야.","비 오는 날에는 짐이 무거워지고, 술은 더 맛있어지지.","가끔 빈 상자를 옮길 때가 있네. 그럴 때면 세상에 감사하지.","하겐의 맥주가 맛있냐고? 이 근처에선 제일 싸다네.","상인들은 내가 짐을 내려놓기 전부터 값을 흥정하더군.","이마의 흉터 말인가? 싸우다 생긴 건 아니네. 술통이 나보다 한 수 위였지.","밧줄에 손을 몇 번 데여 보면 주사위가 얼마나 친절한 물건인지 알게 될 걸세.",{"text":"선원들은 육지를 그리워하고, 육지 사람들은 바다를 그리워하지.","rare":0.06},{"text":"평생 배에 짐을 실었지만, 저 수평선 너머로 가본 적은 없어.","rare":0.06},{"text":"저 배들 중 하나를 타고 떠나는 상상도 해봤지. 하지만 여기서도 나름 잘 살고 있네.","rare":0.06}]},"raul":{"familiar":"오, 내 보물을 노리는 친구가 왔군.","won":"내 보물에 조금 보태줘서 고맙네.","lost":"지난번엔 내가 선심을 좀 썼지.","away":"다른 항구에서 내 이야기를 듣고 왔나?","drink":["자네, 항해의 기본을 아는군.","한 잔 더 마시지!"],"wagers":{"cash":"좋지. 크렌은 흐르는 물과 같아야 하니까.","dice":"보물을 걸어야 진짜 승부지.","unique":"이 나침반을 노리는 겐가? 배짱이 마음에 드는군!"},"reactions":{"aiBig":"순풍이 부는군!","aiBust":"이런, 암초에 걸렸어.","aiHot":"전속력으로 전진!","aiLead":"따라올 수 있겠나?","playerBig":"잠깐, 약탈은 내 전문인데.","playerBust":"거친 바다에 온 것을 환영하네.","playerHot":"자네도 선장 자질이 있군.","playerLead":"아직 배를 버릴 때는 아니야.","aiReply":"선장은 마지막까지 배에 남는 법이지.","aiWin":"오늘의 전리품은 여기까지군.","playerWin":"좋은 약탈이었다네. 당한 게 나라는 점만 빼면."},"talk":["제독에게 욕을 가르친 건 내가 아니네.","내 배는 아주 빠르다네.","왕실 함선 세 척을 따돌린 적도 있지.","해적에게 가장 중요한 것이 무엇인지 아나? 자유일세.","제독의 식비가 내 술값보다 많이 나간다네.","하겐에게 외상을 부탁했다가 쫓겨난 적이 있지.","가끔은 제독이 선장이고 내가 선원인 것 같다네.","바다에서 거대한 괴물과 마주친 적이 있네.","왕실 함선의 선장도 나를 두려워하지.","내가 가진 보물의 양은 나도 모른다네.","이 바다에서 나를 모르는 놈은 없지!","나보다 바다를 잘 아는 사내는 없지.",{"text":"바다에 오래 있다 보면 육지가 그립고, 육지에 오래 있으면 바다가 그리워지더군.","rare":0.06},{"text":"제독과는 폭풍우가 몰아치던 날부터 함께였네.","rare":0.06},{"text":"보물을 찾는 것보다 함께 돌아오는 것이 더 중요한 날도 있다네.","rare":0.06},{"text":"푸하하! 그걸 가지고 항해하겠다고?","requiresPlayerBadge":"compass"},{"text":"좋은 나침반은 말이야, 적어도 한 방향은 제대로 가리켜야지.","requiresPlayerBadge":"compass"},{"text":"그런 물건은 바다에 던져버리게.","requiresPlayerBadge":"compass"},{"text":"방향도 제대로 못 가리키는 걸 나침반이라고 들고 다니나?","requiresPlayerBadge":"compass"},{"text":"나침반 덕분에 길을 잘 찾고 있나?","requiresPlayerBadge":"piratecompass"}]},"sabina":{"familiar":"또 뵙네요. 이번에는 무슨 거래를 하실 건가요?","won":"지난번 거래는 꽤 만족스러웠어요.","lost":"지난번의 손실을 만회할 기회를 주시겠어요?","away":"꽤 먼 곳까지 다녀오셨나 봐요. 짐이 조금 늘었군요.","drink":["취향이 좋으시네요. 잠깐 시간을 내볼까요?","이 정도 접대라면 한 번 더 자리를 마련해야겠군요."],"wagers":{"cash":"조건이 명확하군요. 마음에 들어요.","dice":"물건으로 거래하는 것도 나쁘지 않죠.","badge":"꽤 귀한 물건인데, 좋습니다. 약속은 지키시는 거예요."},"reactions":{"aiBig":"예상보다 수익이 좋네요.","aiBust":"손실도 비용의 일부죠.","aiHot":"아직 거둘 것이 남았군요.","aiLead":"지금으로서는 괜찮은 계약이네요.","playerBig":"주사위는 어디서 구하셨어요? 순전히 개인적인 호기심이에요.","playerBust":"과한 욕심은 장사에도 좋지 않답니다.","playerHot":"물건이 참 잘도 돌아가는군요.","playerLead":"계산을 조금 다시 해야겠어요.","aiReply":"아직 거래가 끝난 건 아니잖아요.","aiWin":"즐거운 거래였어요.","playerWin":"이번 거래는 적자군요. 어쩔 수 없죠."},"talk":["밀수라뇨. 세관에서 아직 확인하지 못한 물건을 취급할 뿐이에요.","제 화물에는 생선이 들어 있어요. 가끔 생선이 아닌 것도 들어 있고요.","하겐은 좋은 사람이에요. 남의 일에 관심이 없거든요.","라울이 자기 배를 가지고 있다고 하던가요? 그렇군요. 흠.","저는 정직한 상인이에요. 적어도 제 손님들은 그렇게 생각하죠.","왕국의 법은 참 복잡해요. 읽어보신 적 있으세요? 저도 없어요.","뭘 그렇게 의심하세요? 지금은 주사위를 굴리고 있을 뿐인데.","큰 이빨은 의자가 편하더군요. 비린내는 술값이 편하고요.","장부를 잃어버린 적은 없지만 잃어버렸다고 말한 적은 있어요.","갈매기들은 대금을 치르는 법이 없더군요. 그런데 늘 배가 불러요.","어쩐지 오늘은 돈을 버는 것보다 주사위를 굴리는 쪽이 더 재밌네요.",{"text":"약속은 지켜야죠. 거래를 그만둔다고 해도.","rare":0.06},{"text":"오래 일하다 보면 돈보다 귀한 사람이 생기더군요.","rare":0.06},{"text":"예전에는 저도 배를 타고 먼 곳에 가보고 싶었어요. 지금은 부두에서 배를 보는 것도 나쁘지 않아요.","rare":0.06}]},"milo":{"familiar":"오늘도 털어볼까! 아, 주사위 말이야.","won":"저번에 내가 얼마나 감쪽같았는지 기억나?","lost":"지난번 건 말하지 말아 줘. 체면이 있잖아.","away":"다른 마을까지 갔다 왔어? 거기 지갑들은 어때?","drink":["사과주! 이걸 공짜로 줘도 되는 거야?","우와, 또 내 몫이야? 그럼 한 판 더!"],"wagers":{"cash":"좋아! 자발적으로 주는 돈은 더 좋지.","dice":"이거 진짜로 가져가도 돼? 좋아!","badge":"이런 것도 정당하게 훔칠 수 있어? 좋아!"},"reactions":{"aiBig":"흐흐, 아무도 모르겠지?","aiBust":"이런! 들켰다!","aiHot":"이야! 하나도 안 남았어!","aiLead":"이 정도면 꽤 감쪽같았지?","playerBig":"잠깐, 그거 내 돈 아니야?","playerBust":"나만 실수하는 건 아니구나!","playerHot":"우와, 손이 엄청 빠르네!","playerLead":"이러다 내 주머니가 먼저 비겠어!","aiReply":"잠깐! 아직 훔칠 기회가 한 번 더 남았어!","aiWin":"완벽한 소매치기였어!","playerWin":"뭐야, 너도 소매치기였어?"},"talk":["최근에 훔친 돈이 얼마냐고? 잠깐, 지난번 파클에서 얼마를 땄더라?","내가 너무 정직하게 돈을 벌고 있는 것 같아. 이러면 안 되는데.","지갑을 훔쳤는데 내 지갑이더라고.","사비나 씨는 나한테 그냥 장사를 하라고 하더라.","하겐 아저씨한테는 들킨 적이 너무 많아. 이제 인사도 해.","왕도에 가면 큰 도둑이 될 거야. 거긴 파클꾼도 많겠지?","내 주사위는 전부 훔친 거야. 돈 주고 가져온 것도 몇 개 있긴 해.","라울한테 해적이 되는 법을 물어봤는데, 배부터 사래.","하겐 아저씨가 내 술값을 장부에 적어두는데, 글자를 몰라서 얼마나 빚졌는지 모르겠어.","내가 벌어온 돈을 전부 세어봤는데, 내일도 밥을 먹을 수 있겠더라고.",{"text":"나한테 그냥 주사위나 굴리라고 한 사람이 있었어. 꽤 좋은 사람이었지.","rare":0.06},{"text":"이렇게 돈을 따면 아무도 화를 안 내더라고. 좀 신기해.","rare":0.06}]},"felix":{"talk":["이 항구에는 없는 물건이 없다더군. 값이 맞는다면 말이지.","바닷바람을 오래 맞은 물건은 가죽을 조금 더 잘 살펴야 해.","큰 도시에는 큰 판돈이 있지. 큰 손해도 있고."]}};
 Object.assign(PORT,{"katharina":{"familiar":"우리 꼬마 도박꾼이 또 왔네?","won":"지난번에 잃은 용돈은 다시 모았니?","lost":"지난번에 이겼다고 너무 들뜨지는 말고.","away":"우리 꼬마 도박꾼이 또 왔네?","drink":["어머, 이런 센스도 다 있네?","어머, 이런 센스도 다 있네?"],"wagers":{"cash":"그래, 용돈 좀 받아 볼까?","dice":"좋아. 새 장난감이 갖고 싶구나?","badge":"탐나는 물건이 있나 보네. 좋아.","high":"어머나. 어디서 그렇게 많이 벌어 왔니?"},"reactions":{"playerBust":"욕심쟁이 같으니라고.","aiBust":"…못 본 걸로 해 주겠니?","playerBig":"어머, 우리 꼬마 제법이네?","aiBig":"자, 잘 보고 배우렴.","playerHot":"그렇게 신이 났니?","aiHot":"후후, 아직 안 끝났단다.","playerLead":"어머, 조금 진지하게 해야겠네.","aiLead":"이리 내놓으렴.","aiReply":"얘야, 어른 차례에는 얌전히 기다리는 거란다.","aiWin":"울면 안 된다?","playerWin":"어머, 이렇게 빨리 커 버리면 곤란한데."},"talk":["돈 많은 손님과 돈을 많이 쓰는 손님은 전혀 다르단다.","저기 걸린 이빨? 바다괴물의 이빨이란다. 적어도 값을 치를 때는 그렇게 들었어.","왕도에서 온 귀족도 술에 취하면 그저 취객일 뿐이야.","이 가게에서 가장 비싼 물건이 뭐냐고? 글쎄, 나 아닐까?","주사위로 버는 돈보다 주사위를 굴리는 사람들에게 술을 파는 게 훨씬 낫단다.","하겐은 손님을 쫓아내는 재주가 있지. 덕분에 내가 돈을 벌고 있지만.","라울에게는 절대로 외상을 주지 마. 앵무새에게도.","밀로는 자기가 건달이라고 생각하나 봐. 귀엽기도 하지.","갑옷을 입은 어린 기사님이 오셨길래 우유를 한 잔 내줬단다.",{"text":"나도 예전에는 너처럼 여기저기 돌아다녔단다.","rare":0.06},{"text":"후후, 내가 어렸을 때는 말이야…… 됐다. 너한테 무슨 이야기를 하고 있니.","rare":0.06}]},"leonora":{"familiar":"다시 만났군. 자리에 앉게.","won":"그동안 실력이 좀 늘었나?","lost":"지난번과 같은 실수는 하지 않겠네.","away":"다시 만났군. 자리에 앉게.","drink":["좋은 럼주군. 한 판 정도는 괜찮겠어.","좋은 럼주군. 한 판 정도는 괜찮겠어."],"wagers":{"cash":"좋네. 조건은 명확하군.","dice":"서로 가진 물건의 가치는 알고 있겠지.","badge":"좋아. 약속은 반드시 지키도록 하지.","high":null},"reactions":{"playerBust":"무리한 판단이었군.","aiBust":"내 판단 착오로군.","playerBig":"훌륭한 결과군.","aiBig":"순조롭군.","playerHot":"기회를 잘 잡았군.","aiHot":"계속하지.","playerLead":"아직 승부가 끝난 건 아니지.","aiLead":"이제 흐름을 잡았군.","aiReply":"끝까지 지켜보게.","aiWin":"좋은 승부였다.","playerWin":"인정하지. 자네가 더 잘했네."},"talk":["선장의 판단 하나에 선원들의 목숨이 달려 있지.","순풍이 불 때가 아니라 역풍이 불 때 선장의 실력이 드러나는 법이야.","출항 날짜는 바람이 정하고, 항로는 내가 정하지.","배에서 가장 중요한 사람은 선장이 아니야. 자기 일을 제대로 하는 선원들이지.","계약서를 읽지 않는 사람과는 거래하지 않네.","바다에서 겁이 없는 사람은 용감한 사람이 아니라 위험한 사람이야.","운이 좋았다고 해서 판단까지 옳았던 것은 아니지.","항해가 길어지면 선원들에게도 오락이 필요하지. 파클만 한 게 없네.","좋은 배를 구분하는 법은 간단해. 겉모습이 아니라 관리 상태를 보면 되지.",{"text":"그 멍청이가 아직도 선장 행세를 하고 있나?","rare":0.18},{"text":"녀석에게 항해술을 가르치는 것보다는 앵무새에게 가르치는 편이 빠를 걸세.","rare":0.18},{"text":"분명 배 한 척을 사겠다고 했는데, 어째서 앵무새를 사 왔는지 모르겠군.","rare":0.18},{"text":"보물 이야기는 적당히 걸러 듣게. 저녁 술값도 없는 녀석이니까.","rare":0.18},{"text":"라울에게도 장점은 있네. …지금은 딱히 생각나지 않는군.","rare":0.18},{"text":"그 녀석과 함께 항해한 적은 있네. 자세한 이야기는 하지 않겠어.","rare":0.18},{"text":"그래도 나쁜 녀석은 아니야. 멍청한 것과 나쁜 것은 다르니까.","rare":0.06},{"text":"한때는 꽤 믿음직한 선원이었지. …이 이야기는 라울에게 하지 말게.","rare":0.06},{"text":"언젠가는 제 배를 가진 선장이 되겠다고 했었지. 아직 포기하지 않았으려나.","rare":0.06},{"text":"그 녀석이 아직도 그걸 쓰고 있었나? …이제 자네 차례로군.","rare":0.12,"requiresPlayerBadge":"piratecompass"},{"text":"서쪽만 가리키는 나침반이라. 라울에게는 오히려 적당한 물건이었지.","rare":0.12,"requiresPlayerBadge":"piratecompass"}]},"kaspar":{"familiar":"다시 뵙는군요. 여행에 별다른 문제는 없으셨습니까?","won":"지난번 정산에는 문제가 없었지요?","lost":"지난번의 결과는 충분히 검토했습니다.","away":"다시 뵙는군요. 여행에 별다른 문제는 없으셨습니까?","drink":["감사합니다. 사과주는 다음 날 업무에도 지장이 없지요.","감사합니다. 사과주는 다음 날 업무에도 지장이 없지요."],"wagers":{"cash":"좋습니다. 양측의 판돈은 동일하군요.","dice":"먼저 주사위의 상태를 확인하도록 하죠.","badge":"확인했습니다. 별다른 문제는 없겠군요.","high":null},"reactions":{"playerBust":"지나치게 낙관적인 판단이었습니다.","aiBust":"불쾌하지만 유효한 결과입니다.","playerBig":"계산해 보니 정확하군요. 훌륭합니다.","aiBig":"예상보다 높은 수치군요.","playerHot":"여섯 개 모두 확인했습니다.","aiHot":"그럼 처음부터 다시 계산하겠습니다.","playerLead":"계산을 수정해야겠군요.","aiLead":"이제 제가 앞서고 있습니다.","aiReply":"규칙에 따라 제 차례가 남아 있습니다.","aiWin":"정산을 마치도록 하죠.","playerWin":"확인했습니다. 약속한 금액입니다."},"talk":["장부의 숫자가 하나라도 틀리면 다시 처음부터 계산합니다.","서류를 제대로 작성하는 것이 가장 빠른 통관 방법입니다.","밀수업자들은 대체로 자신이 창의적이라고 생각하더군요.","제 휴일에는 근무하지 않습니다. 제게도 휴식할 권리는 있으니까요.","여행을 떠날 때는 반드시 소지금을 미리 세어 두십시오.","안경을 잃어버리면 상당히 곤란합니다. 여분을 가지고 다니는 이유지요.","사비나 씨의 화물 목록은 유독 복잡하더군요.","의심만으로 사람을 처벌할 수는 없습니다.","근무시간은 끝났습니다. 지금은 주사위를 굴리는 중이지요.","그분은 세금을 계산할 때보다 파클 점수를 계산할 때 훨씬 정직하더군요.","라울 씨가 신고한 선박은 아직 확인되지 않았습니다.","앵무새에게는 사정 청취가 불가능합니다.","밀로 씨는 왜 만날 때마다 본인의 직업이 비밀이라고 주장하는지 모르겠군요.","카타리나 씨의 장부는 의외로 깔끔하게 정리되어 있습니다.",{"text":"제가 재미없는 사람이라는 평가를 받은 적이 있습니다. 평가 기준이 궁금하더군요.","rare":0.06},{"text":"농담입니다. …농담처럼 들리지 않았습니까?","rare":0.06},{"text":"직업을 바꾼다면요? 글쎄요. 장부를 정리하는 일이라면 괜찮겠군요.","rare":0.06}]},"balthazar":{"familiar":"오, 자네로군. 오늘은 좀 두둑하게 가져왔나?","won":"지난번엔 제법 쏠쏠했네. 오늘도 부탁하지.","lost":"지난번 일은 잊어버리게. 내 쪽은 이미 잊었네.","away":"오, 자네로군. 오늘은 좀 두둑하게 가져왔나?","drink":["오, 포도주인가! 자네 안목이 제법이군.","오, 포도주인가! 자네 안목이 제법이군."],"wagers":{"cash":"고작 그 정도인가? 좋네, 어울려 주지.","dice":"이 물건의 가치를 제대로 알고 있는 건가?","badge":"잃어버리면 제법 아까운 물건인데 말이지…","high":"허허, 이제야 제대로 된 판돈이군!"},"reactions":{"playerBust":"하하! 자네도 돈이 아깝겠군!","aiBust":"이 주사위가 얼마짜리인데!","playerBig":"잠깐, 그렇게나 높다고?","aiBig":"역시 좋은 물건은 제값을 한다니까!","playerHot":"그걸 또 굴리겠다고? 욕심도 많군!","aiHot":"허허! 아직 더 벌 수 있다는 말이군!","playerLead":"아니, 그 정도면 벌써 물러나야 하는 것 아닌가?","aiLead":"이것 봐, 역시 주사위는 좋은 걸 써야 한다니까!","aiReply":"아직 내 돈을 가져간 게 아닐세!","aiWin":"허허! 돈은 역시 돈을 부르는 법이지.","playerWin":"…동전은 내가 직접 세겠네."},"talk":["이 주사위가 얼마인지 아나? 자네가 타고 온 배의 선실보다 비싸다네.","내 배는 돛에 쓰이는 천부터 다르다네.","카타리나가 포도주 값을 또 올렸더군. 탐욕스러운 여자 같으니.","카스파르는 사람을 보면 지갑부터 살피는 것 같단 말이지.","왕도에 있는 내 저택에는 주사위만을 위한 방도 있다네.","돈이 행복을 가져다주지는 않는다고? 돈이 없는 자들이 하는 소리지.","금으로 만든 주사위에는 품격이라는 게 있는 걸세.","포도주 한 잔에 1크렌을 더 받겠다니! 말이 되는 소린가?","상선 한 척을 더 살까 말까 고민 중이라네. 마땅한 이름이 없군.","금화는 방에 보관하는 것보다 직접 세어 보는 맛이 있지.","자네, 이 반지 좀 보게. 저 멀리 바다 건너에서 가져온 물건일세.","바다에 나가는 건 선장들의 일이지. 내 일은 그 배들이 무사히 돌아왔는지 확인하는 것일세.",{"text":"내 배에 실린 금붙이를 전부 주사위로 만들면 몇 개나 될까?","rare":0.06},{"text":"전에 거지에게 1크렌을 주고는 사흘 내내 그 일을 생각했다네.","rare":0.06},{"text":"노름을 하는 것도 결국 절약의 일종일세. 내가 이긴다는 가정하에 말이지.","rare":0.06}]},"zahir":{"familiar":"하하! 반가운 얼굴이로군!","won":"오늘은 자네에게 운이 따를지도 모르지!","lost":"지난번에는 제대로 한 수 배웠다네.","away":"하하! 반가운 얼굴이로군!","drink":["오! 크렌델에도 제대로 된 럼주가 있었군!","오! 크렌델에도 제대로 된 럼주가 있었군!"],"wagers":{"cash":"좋지! 장사는 잠시 접어두세.","dice":"다른 나라의 주사위를 모으는 것도 재미있지.","badge":"좋은 물건은 주인을 여러 번 바꾸는 법이지!","high":"하하하! 아주 마음에 드는군!"},"reactions":{"playerBust":"바람이 항상 원하는 방향으로 부는 것은 아니지.","aiBust":"하하! 오늘은 장사가 영 시원찮군!","playerBig":"이런! 자네를 내 고향에 데려가고 싶군!","aiBig":"오늘은 바람이 좋군그래!","playerHot":"자네도 여간 욕심쟁이가 아니로군!","aiHot":"한 번 더! 아직 해가 지지 않았으니!","playerLead":"오호! 이제야 재미있어지는군!","aiLead":"바람의 방향이 바뀌었네!","aiReply":"아직 항해가 끝나지 않았네, 친구!","aiWin":"하하하! 오늘은 내가 술을 사야겠군!","playerWin":"좋은 물건 하나 샀다고 생각하지 뭐!"},"talk":["긴 코를 가진 괴물? 하하하! 우리 고향에서는 짐도 나르는 녀석들인데.","내 고향에서는 차에 향신료를 넣어 마신다네.","고향의 시장은 밤이 되면 오히려 더 붐빈다네.","우리 고향에도 용에 관한 이야기가 있지. 다만 날개가 달려 있지는 않다네.","처음 이곳에 왔을 때는 모두가 상복을 입은 줄 알았다네.","크렌델 사람들은 감자에 소금만 뿌려도 훌륭한 요리라고 하더군!","눈이라는 것을 처음 봤을 때 얼마나 신기했는지 아나?","이곳의 겨울에는 향신료보다 두꺼운 모피가 더 잘 팔리겠더군.","발타자르에게 향신료를 보여주면 향기보다 가격을 먼저 물어본다네.","카스파르 덕분에 이제는 크렌델의 세관 서류를 외울 지경이라네.","카타리나는 좋은 직물을 알아보는 눈이 있더군.","라울의 앵무새가 내 고향 말도 조금 배웠다네. 뜻은 모르는 모양이지만!",{"text":"처음 크렌델에 올 때는 고향에서 가져온 물건을 모두 팔고 돌아갈 생각이었지. 그런데 이제는 돌아갈 때 가져갈 물건이 너무 많아졌다네.","rare":0.06},{"text":"바다를 건널 때마다 세상이 생각했던 것보다 넓다는 걸 깨닫는다네.","rare":0.06}]},"casano":{"familiar":"오, 오늘의 술값이 걸어 들어오는군.","won":"지난번에는 자네 덕분에 즐거운 밤을 보냈네.","lost":"자네 때문에 포도주를 한 병 덜 마셨다네.","away":"오, 오늘의 술값이 걸어 들어오는군.","drink":["자네가 여인이었다면 반했을지도 모르겠군.","자네가 여인이었다면 반했을지도 모르겠군."],"wagers":{"cash":"좋네. 잠깐의 여흥으로는 충분하겠어.","dice":"물건에 정을 붙이는 것은 좋지 않지. 좋네.","badge":"내가 아끼는 물건인데… 그래, 걸도록 하지.","high":"오늘 밤은 제법 호화롭게 보내겠군!"},"reactions":{"playerBust":"지나친 욕심은 매력을 떨어뜨리는 법이지.","aiBust":"쯧, 주사위에게도 차이는 날이 오는군.","playerBig":"흠… 자네, 제법인데?","aiBig":"역시 오늘도 아름다운 밤이 되겠어.","playerHot":"여간 정력적인 친구가 아니로군.","aiHot":"아직 끝내기에는 아쉽지 않은가?","playerLead":"이제 조금 진지해져야겠군.","aiLead":"기다리는 자에게는 기회가 오는 법이지.","aiReply":"미안하지만, 마지막 기회는 내게도 있네.","aiWin":"자, 이제 무슨 술을 마실까?","playerWin":"오늘 밤은 카타리나에게 외상을 부탁해야겠군."},"talk":["사랑과 노름에는 공통점이 있지. 물러설 때를 알아야 한다는 걸세.","직업? 방금 자네에게서 내 오늘 품삯을 받지 않았나?","아름다운 여인에게 줄 꽃을 고르는 일보다 주사위를 고르는 일이 쉽다네.","내가 사는 방에는 침대보다 거울이 더 비싸지.","귀족이 되라고? 그 답답한 예법을 전부 배우느니 그냥 이렇게 살겠네.","운이 좋다는 것과 운을 잘 이용한다는 것은 다른 이야기일세.","숙련된 승부사는 자신의 운이 나빠질 때도 생각해 두지.","아무리 좋은 주사위를 가지고 있어도 멈출 줄 모르면 소용없다네.","카타리나는 아직 자신의 마음을 깨닫지 못했을 뿐이라네.","레오노라에게 꽃을 선물한 적이 있네. 선상에 불필요한 짐은 싣지 않는다고 하더군.","발타자르에게서는 돈을 따기 쉽지. 하지만 받아내는 데 시간이 오래 걸린다네.","포르투나투스? 그 친구와는 제대로 된 승부를 한 번 더 해보고 싶군.","자히르는 좋은 향수를 가지고 있더군. 내가 상당히 큰 고객일세.",{"text":"젊었을 때는 돈이 없어 사랑을 이루지 못했지. 이제는 돈이 있는데도 마찬가지더군.","rare":0.06},{"text":"카타리나가 내가 자기 아들 같다고 하더군. 겨우 한 살 차이인데 말일세.","rare":0.06}]}});
 
const VALCARON={
 gaston:{
  first:'가스통이라네. 돌을 깎는 일과 주머니를 털어내는 일에 재능이 있지.',
  familiar:'오, 자네로군. 오늘도 아름다운 승부를 해 보세.',
  won:'지난번에는 꽤 훌륭한 작품이 나왔지.',
  lost:'자네에게도 예술적 재능이 있나 보군.',
  away:'오랜만이군! 어디 아름다운 것이라도 보고 왔나?',
  drink:['포도주라! 아름다운 선택이군.','좋아. 영감이 조금 더 필요했거든.'],
 wagers:{
    cash:'좋네. 제대로 된 승부를 해 보세.',
    dice:'흠, 제법 아름다운 주사위군.',
    badge:'좋아. 걸작은 쉽게 얻는 것이 아니지.',
    unique:'허허! 자네도 내 걸작에 반한 모양이군. 만 점까지 가 보세!'
  },
  reactions:{
   aiBig:'아름답군!',
   aiBust:'이런, 너무 많이 깎아냈군.',
   aiHot:'아직 완성된 것이 아니네.',
   aiLead:'제법 훌륭한 구도야.',
   playerBig:'자네, 안목이 있군.',
   playerBust:'과욕은 작품을 망치는 법이지.',
   playerHot:'오호, 대단한 솜씨군!',
   playerLead:'이제 조금 진지해져야겠군.',
   aiReply:'아직 마지막 손질이 남았네.',
   aiWin:'훌륭한 작품이었네!',
   playerWin:'인정하지. 아름다운 승부였어.'
  },
  talk:[
   '돌에도 저마다 어울리는 형태가 있다네.',
   '내 작품을 보고 얼굴을 붉히는 사람이 많더군.',
   '예술품을 주문해 놓고 부끄러워서 찾아가지 않는 손님도 있지.',
   '폴 뱅상은 대단한 화가야. 본인은 관심도 없는 모양이지만.',
   '빈 액자에 내 조각품을 걸어두면 어떨까?',
   '아름다운 곡선을 깎아내는 일은 생각보다 어렵다네.'
  ]
 },
 paul:{
  first:'폴 뱅상일세. 잠깐 쉬고 있었네.',
  familiar:'또 왔군. 앉게.',
  won:'오늘도 물감값을 벌 수 있으려나.',
  lost:'오늘은 어떨지 모르겠군.',
  away:'오랜만이군.',
  drink:['고맙네.','한 판 더 하지.'],
  wagers:{
   cash:'그러지.',
   dice:'좋네.',
   badge:'그렇게 하게.'
  },
  reactions:{
   aiBig:'흠.',
   aiBust:'이런.',
   aiHot:'한 번 더.',
   aiLead:'그렇군.',
   playerBig:'좋은 눈이군.',
   playerBust:'아쉽군.',
   playerHot:'제법이군.',
   playerLead:'흠.',
   aiReply:'내 차례인가.',
   aiWin:'물감을 사야겠어.',
   playerWin:'내일 사지, 뭐.'
  },
  talk:[
   '그림은 안 팔렸네. 물감은 아직 남아 있고.',
   '가스통? 조각가 말인가?',
   '오늘은 노란색이 조금 부족하군.',
   {text:'같은 나무를 열 번 그렸네. 열 번 모두 다른 나무였어.',rare:0.06},
   {text:'그림을 왜 그리냐고? 그런 걸 생각하면서 그린 적은 없네.',rare:0.06},
   {text:'한동안 바다를 그리고 싶었네. 막상 바다에 가면 다른 것이 그리고 싶어질지도 모르지.',rare:0.06},
   {text:'그림을 그리지 않는 날에는 그림을 그릴 생각을 하네.',rare:0.06}
  ]
 },
 marcel:{
  first:'빈 액자에 온 것을 환영하네. 술도 있고 주사위도 있지.',
  familiar:'어서 오게. 자리는 충분하네.',
  won:'지난번에는 술값을 좀 벌었지.',
  lost:'오늘은 주인 체면을 좀 세워 보세.',
  away:'오랜만이군. 잘 지냈나?',
  drink:['내 술을 대접받는 것도 재미있군.','좋네. 한 판 더 하지.'],
  wagers:{
   cash:'좋네. 손님이 오기 전에 끝내 보세.',
   dice:'좋아. 걸게.',
   badge:'약속은 지키도록 하지.'
  },
  reactions:{
   aiBig:'허허, 좋군.',
   aiBust:'이런.',
   aiHot:'한 번 더 하지.',
   aiLead:'오늘은 운이 좋군.',
   playerBig:'제법인데?',
   playerBust:'조금 욕심을 부렸군.',
   playerHot:'훌륭하군.',
   playerLead:'아직 끝나지 않았네.',
   aiReply:'내 차례도 남았지.',
   aiWin:'오늘 술맛이 좋겠군.',
   playerWin:'좋은 승부였네.'
  },
  talk:[
   '벽에 걸린 그림은 대부분 손님들이 그린 것이라네.',
   '가스통에게는 가게 장식을 부탁하지 않기로 했네.',
   '그림값을 술값으로 받는 일도 가끔 있지.',
   '폴 뱅상은 조용해서 좋은 손님이야.',
   {text:'그림은 그대로인데 그걸 그린 녀석들은 하나같이 늙어가는군.',rare:0.06}
  ]
 },
 colette:{
  first:'코레트예요! 빵집 일을 마치고 왔어요.',
  familiar:'또 오셨네요! 반가워요.',
  won:'지난번에는 운이 좋았어요.',
  lost:'오늘은 조금 더 잘해 볼게요.',
  away:'오랜만이에요! 어디 다녀오셨어요?',
  drink:['사과주네요! 감사해요.','한 판 더요? 좋아요!'],
  wagers:{
   cash:'좋아요! 즐겁게 굴려 봐요.',
   dice:'예쁜 주사위네요. 좋아요!',
   badge:'조금 떨리지만 해볼게요.'
  },
  reactions:{
   aiBig:'와, 잘 나왔어요!',
   aiBust:'앗, 아까워라.',
   aiHot:'한 번 더 해도 되겠죠?',
   aiLead:'오늘은 운이 좋네요!',
   playerBig:'정말 잘하시네요!',
   playerBust:'아쉬워요.',
   playerHot:'우와!',
   playerLead:'따라잡을 수 있을까요?',
   aiReply:'저도 마지막으로 굴려 볼게요.',
   aiWin:'제가 이겼네요!',
   playerWin:'즐거웠어요!'
  },
  talk:[
   '갓 구운 빵 냄새가 참 좋지 않나요?',
   '새벽부터 반죽을 하다 보면 하루가 길게 느껴져요.',
   '가스통 씨는 빵 모양에도 참견하신다니까요.',
   '폴 뱅상 씨에게 가끔 빵을 가져다 드려요.',
   {text:'빵은 아무리 잘 만들어도 오래 남지 않잖아요. 저는 그게 좋아요. 내일 또 만들면 되니까.',rare:0.06}
  ]
 },
 remi:{
  first:'성벽 경비병 레미라고 해. 지금은 근무시간이 아니야.',
  familiar:'왔어? 한 판 할까?',
  won:'지난번 내 실력 봤지?',
  lost:'이번에는 내가 이겨 볼게.',
  away:'오랜만이네! 잘 지냈어?',
  drink:['맥주! 고마워.','좋아, 한 판 더!'],
  wagers:{
   cash:'좋아! 제대로 해 보자고.',
   dice:'괜찮은 주사위네. 걸자.',
   badge:'좋아. 물러서지 않겠어.'
  },
  reactions:{
   aiBig:'좋았어!',
   aiBust:'아, 이런!',
   aiHot:'계속 가자!',
   aiLead:'이대로만 가면 되겠는데?',
   playerBig:'이야, 제법인데!',
   playerBust:'너무 욕심냈잖아.',
   playerHot:'그걸 전부 썼다고?',
   playerLead:'아직 할 만해!',
   aiReply:'마지막까지 해 봐야지.',
   aiWin:'좋았어! 내가 이겼다!',
   playerWin:'이번에는 네가 이겼네.'
  },
  talk:[
   '성벽 위에서는 발카론이 한눈에 보여.',
   '밤 근무를 서다 보면 별자리를 전부 외울 것 같아.',
   '경비병이라고 매일 싸우는 건 아니야.',
   '근무가 끝나면 맥주 생각밖에 안 나.',
   '성벽 위에서 그림을 그리는 사람도 있더라고.'
  ]
 },
 bastien:{
  first:'바스티앙이라고 합니다. 인형 만드는 일을 배우고 있어요.',
  familiar:'또 뵙네요. 한 판 하실래요?',
  won:'지난번에는 제 운이 좋았나 봐요.',
  lost:'이번에는 조금 더 잘해 볼게요.',
  away:'오랜만이에요. 반갑습니다.',
  drink:['사과주인가요? 감사합니다.','좋아요. 한 판 더 하죠.'],

  wagers:{
   cash:'좋습니다. 해보죠.',
   dice:'정교하게 만든 주사위네요.',
   badge:'좋아요. 소중히 다루겠습니다.'
  },

  reactions:{
   aiBig:'오, 잘 나왔네요.',
   aiBust:'손이 미끄러졌네요.',
   aiHot:'조금 더 해볼까요?',
   aiLead:'순조롭네요.',
   playerBig:'정말 잘하시네요.',
   playerBust:'아깝네요.',
   playerHot:'놀라운 솜씨네요.',
   playerLead:'조금 어렵겠는데요.',
   aiReply:'마지막까지 해볼게요.',
   aiWin:'제가 이겼군요!',
   playerWin:'한 수 배웠습니다.'
  },
  talk:[
   '인형의 손가락을 만드는 일이 가장 어려워요.',
   '나무를 깎는 일은 생각보다 섬세하답니다.',
   '가스통 씨처럼 능숙하게 조각하고 싶어요.',
   '언젠가는 제가 만든 인형으로 공연을 열고 싶어요.',
   '빈 액자에 걸린 인형도 저희 작업장에서 만든 거예요.'
  ]
 },
 eloise:{
  first:'엘로이즈입니다. 여섯 면에서 주사위를 만들고 있지요.',
  familiar:'또 뵙는군요. 자리에 앉으세요.',
  won:'지난번 승부는 만족스러웠습니다.',
  lost:'지난번에는 제가 한 수 배웠지요.',
  away:'오랜만이군요. 좋은 주사위를 구하셨나요?',
  drink:['좋은 포도주군요. 감사합니다.','그럼 한 판 더 하도록 하지요.'],
   wagers:{
    cash:'좋습니다. 실력을 겨뤄 보지요.',
    dice:'주사위의 상태가 훌륭하군요.',
    badge:'좋습니다. 정당한 승부를 하지요.',
    unique:'이 징표를 원하시는군요. 좋습니다. 만 점까지 실력을 겨뤄 보지요.'
  },
  reactions:{
   aiBig:'좋은 조합이군요.',
   aiBust:'판단을 그르쳤군요.',
   aiHot:'한 번 더 굴리겠습니다.',
   aiLead:'순조롭군요.',
   playerBig:'훌륭합니다.',
   playerBust:'조금 무리하셨군요.',
   playerHot:'인상적인 결과군요.',
   playerLead:'신중하게 굴려야겠군요.',
   aiReply:'아직 제 차례가 남았습니다.',
   aiWin:'좋은 승부였습니다.',
   playerWin:'귀하의 실력을 인정합니다.'
  },
  talk:[
   '주사위는 작지만 손이 많이 가는 물건이지요.',
   '재료마다 깎는 방법이 조금씩 다릅니다.',
   '좋은 주사위일수록 오래 쓰는 법이지요.',
   '가스통 씨와는 가끔 조각에 관한 이야기를 나눕니다.',
   {text:'수십 년 전에 만든 주사위를 아직도 사용하는 손님이 계세요. 장인에게는 그보다 좋은 칭찬이 없지요.',rare:0.06}
  ]
 }
};

 const PARROT={"위대한 해적 라울이라고 하네! 들어봤겠지?":"못 들어봤지!","오, 내 보물을 노리는 친구가 왔군.":"털러 왔다!","다른 항구에서 내 이야기를 듣고 왔나?":"아무도 모른다!","내 보물에 조금 보태줘서 고맙네.":"고맙다!","지난번엔 내가 선심을 좀 썼지.":"졌다!","자네, 항해의 기본을 아는군.":"한 잔 더!","좋지. 크렌은 흐르는 물과 같아야 하니까.":"내 쪽으로!","보물을 걸어야 진짜 승부지.":"전부 걸어!","이 나침반을 노리는 겐가? 배짱이 마음에 드는군!":"서쪽! 서쪽!","순풍이 부는군!":"순풍!","이런, 암초에 걸렸어.":"침몰!","전속력으로 전진!":"더 굴려!","따라올 수 있겠나?":"느리다!","잠깐, 약탈은 내 전문인데.":"털렸다!","거친 바다에 온 것을 환영하네.":"물 먹었다!","자네도 선장 자질이 있군.":"선장 교체!","아직 배를 버릴 때는 아니야.":"배 버려!","선장은 마지막까지 배에 남는 법이지.":"나부터 내려줘!","오늘의 전리품은 여기까지군.":"럼주 사라!","좋은 약탈이었다네. 당한 게 나라는 점만 빼면.":"또 털렸다!","전원! 반대 방향으로!":"서쪽!","잘 간직하게. 그건 나를 한 번도 배신한 적 없는 나침반이라네.":"항상 서쪽!","제독에게 욕을 가르친 건 내가 아니네.":"거짓말!","내 배는 아주 빠르다네.":"배 없다!","왕실 함선 세 척을 따돌린 적도 있지.":"도망쳤다!","해적에게 가장 중요한 것이 무엇인지 아나? 자유일세.":"럼주!","제독의 식비가 내 술값보다 많이 나간다네.":"배고프다!","하겐에게 외상을 부탁했다가 쫓겨난 적이 있지.":"돈 내라!","가끔은 제독이 선장이고 내가 선원인 것 같다네.":"맞다!","바다에서 거대한 괴물과 마주친 적이 있네.":"고래!","왕실 함선의 선장도 나를 두려워하지.":"도망쳐!","내가 가진 보물의 양은 나도 모른다네.":"없다!","이 바다에서 나를 모르는 놈은 없지!":"아무도 모르지!","나보다 바다를 잘 아는 사내는 없지.":"서쪽!","푸하하! 그걸 가지고 항해하겠다고?":"침몰! 침몰!","좋은 나침반은 말이야, 적어도 한 방향은 제대로 가리켜야지.":"서쪽! 서쪽!","그런 물건은 바다에 던져버리게.":"주인도 같이!","방향도 제대로 못 가리키는 걸 나침반이라고 들고 다니나?":"바보! 바보!","나침반 덕분에 길을 잘 찾고 있나?":"서쪽!"};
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
   familiar:['왔군. 앉게.','앉게. 지난번처럼 크렌을 걸지.'],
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
   lost:['지난번엔 제가 한 수 배웠죠.','손해 본 판은 쉽게 잊히지 않는답니다.'],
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
 // Optional table talk. Names in Elsie's stories are deliberately unexplained
 // unless the separate ten-percent reveal check succeeds. Stable indices are
 // serialized per match so later additions should be appended to each list.
 const SMALL_TALK={
  oswin:[
   '예전에는 맥주 한 잔에 1크렌이면 충분했는데 말이야.',
   '술값을 주사위로 갚겠다는 녀석들이 있어서 골치라네.',
   '오늘 벌어들인 돈을 내가 여기서 다 잃으면 곤란한데, 허허.',
   '토비 녀석은 주사위를 굴릴 때만큼은 아버지보다 부지런하지.',
   '에드먼드와 내기를 할 생각인가? 주머니를 단단히 챙겨 두게.',
   '펠릭스가 돌아올 때쯤이면 새로운 이야깃거리가 생기지.',
   '나도 젊었을 적에는 왕도까지 가 본 사람이야.',
   '이 선술집도 처음에는 테이블이 두 개뿐이었다네.',
   '마누라 몰래 시작한 내기가 어쩌다 평생의 취미가 됐군.'
  ],
  toby:[
   '아버지는 내가 밀밭에서도 이만큼 집중하면 좋겠대.',
   '오늘 일은 다 했냐고? 음… 거의 다 했지.',
   '밀이 자라는 속도만큼 크렌도 늘어나면 얼마나 좋을까!',
   '에드먼드 아저씨한테 이기는 게 내 목표야!',
   '오스윈 아저씨는 내가 주사위만 잡으면 욕심이 많아진대.',
   '펠릭스가 가져온 주사위 봤어? 나도 그런 거 하나 갖고 싶어.',
   '마르타 아주머니한테 외상으로 주사위를 사려고 했는데 안 된대.',
   '살트비크에 가 본 적 있어? 난 바다를 한 번도 못 봤거든.',
   '왕도에는 하루 종일 주사위만 굴리는 사람도 있지 않을까?',
   '나중에 돈을 많이 모으면 너처럼 여행을 다녀 볼 거야.',
   '어젯밤 꿈에서 주사위 여섯 개가 전부 1이 나왔어. 좋은 징조겠지?',
   '실력은 잘 모르겠지만 운도 실력이라고 하잖아!',
   '사실 내가 지는 건 큰 판에서 이길 운을 아껴 두는 거야.',
   '펠릭스 말로는 왕도에 브램필드만 한 시장이 있대!',
   '왕도에서는 길바닥도 돌로 깔려 있다는데, 정말일까?',
   '왕궁은 대체 얼마나 큰 거야? 우리 밀밭보다도 클까?',
   '왕도에도 나처럼 주사위를 잘 굴리는 사람이 있으려나?',
   '왕도에서는 한 판에 100크렌씩 걸고 그런대!',
   '아버지는 왕도에 간다고 밀을 베는 일이 달라지냐고 하시더라.',
   '언젠가는 왕도에서 번 크렌으로 아버지한테 좋은 말 한 필 사드릴 거야.',
   '왕도에 가게 되면 거기서도 나랑 한 판 해줄 거지?'
  ],
  edmund:[
   '멈추는 것도 실력이지.',
   '좋은 주사위가 좋은 판단을 대신할 수는 없네.',
   '운이 좋았군. 그뿐이야.',
   '토비 말인가? 나쁜 녀석은 아니지.',
   '오스윈의 맥주는 괜찮네.',
   '펠릭스는 아는 것이 많지. 말도 많고.',
   '나무를 깎고 있으면 마음이 편해지지.',
   '이 주사위? 오래 썼네.',
   '예전에는 나도 제법 멀리 다녔지.',
   '이곳이 조용해서 좋네.'
  ],
  marta:[
   '물건값을 깎아 달라는 분들이 꼭 주사위에는 큰돈을 거시더라고요.',
   '좋은 물건은 제가 먼저 알아보는 편이죠.',
   '오늘 장사가 시원찮았는데, 여기서라도 좀 벌어야겠어요.',
   '가게에서는 깎아 드릴 수 있어도 판돈은 안 돼요.',
   '저도 처음에는 작은 보따리 하나 들고 장사를 시작했답니다.',
   '가게 문을 닫고 마시는 포도주가 제일 맛있답니다.',
   '언젠가 에드먼드 씨가 주사위를 사러 온 적이 있어요. 한참을 고르더니 결국 아무것도 안 사고 가시더라고요.',
   '토비가 처음 주사위를 사러 왔을 때가 생각나네요. 손에 쥔 크렌을 몇 번이나 세던지.',
   '토비한테는 이제 외상을 안 해주기로 했어요.',
   '오스윈 씨는 술값에는 관대하면서 물건값은 어찌나 깎으려 드는지.',
   '펠릭스 씨가 가져오는 물건 중에는 저도 처음 보는 것들이 있어요.',
   '펠릭스가 부르는 가격을 곧이곧대로 믿지는 마세요.'
  ],
  elsie:[
   '양들에게도 전부 이름을 붙여 줬어요. 다른 사람들은 구분을 못 하지만요.',
   '오늘은 어린 양 한 마리가 자꾸 제 뒤를 따라오더라고요.',
   '양들을 돌보다 보면 해가 지는 것도 모르고 있을 때가 있어요.',
   '가끔은 양보다 토비를 돌보는 게 더 힘들 것 같아요.',
   '오스윈 씨는 가끔 제게 따뜻한 우유를 내어주세요.',
   '에드먼드 씨는 말은 별로 없으셔도 참 좋은 분이에요.',
   '토비는 또 왕도 이야기만 하더라고요. 정말 가고 싶은가 봐요.',
   '마르타 씨에게서 산 작은 방울을 양들 목에 달아 주었어요.',
   '이 마을의 아침이 좋아요. 특히 안개가 걷힐 때요.',
   '언덕에서 양들을 바라보고 있으면 걱정할 일이 별로 없어요.',
   '벌꿀술은 달콤해서 좋아요. 다른 술은 조금 쓰더라고요.',
   '주사위를 굴리는 소리도 참 좋지 않나요?',
   {sheep:'알트하르트',text:'오늘 아침에도 알트하르트와 한참 실랑이를 했어요.'},
   {sheep:'프리드리히',text:'프리드리히가 새로 산 주사위를 먹어버렸어요...'},
   {sheep:'엘레오노라',text:'엘레오노라는 브램필드에서 가장 아름답다고 생각해요.'},
   {sheep:'지크문트',text:'지크문트가 또 울타리를 넘었어요. 언젠가는 왕도까지 가겠어요.'},
   {sheep:'발데마르',text:'발데마르는 정말 느긋한 분이에요. 하루 종일 누워 계시거든요.'},
   {sheep:'테오도르',text:'테오도르가 요즘 저를 얼마나 잘 따르는지 몰라요.'}
  ],
  felix:[
   '국경요새에는 용의 뼈로 깎았다는 주사위를 가진 녀석이 있지. 내가 보기엔 소의 뼈 같던데.',
   '수도원에서 포도주를 한 잔 얻어 마셨지. 수도승들이 주사위도 꽤 잘 굴리더군.',
   '도적 소굴에서도 주사위를 굴려 봤지. 의외로 내기에는 정직한 녀석들이더군.',
   '왕도에는 신분을 밝히지 않고 파클을 즐기는 귀족들이 꽤 많다는군.',
   '광산마을의 주사위는 하나같이 묵직하더군. 짐에 넣고 다니기에는 별로야.',
   '돈을 벌려고 여행을 떠나는 건지, 여행을 떠나려고 돈을 버는 건지 모르겠군.',
   '어느 여관에서 주사위 하나로 숙박비를 치른 적도 있지.',
   '이 주사위가 어디서 났느냐고? 팔고 나면 알려주지.',
   '좋은 물건을 싸게 사는 것과 싸구려 물건을 비싸게 파는 건 전혀 다른 기술이야.',
   '어느 시골 청년에게 왕도 이야기를 너무 많이 해줬나 봐. 만날 때마다 왕도 이야기뿐이야.',
   '물건 보는 눈이 좋은 상인을 만나면 내가 벌 돈이 줄어들더군.',
   '어느 마을에서 말수가 영 적은 주사위꾼을 만났지. 손은 어찌나 빠르던지.',
   '어떤 양이 내 보따리에 머리를 들이밀더니 상품을 하나 먹어 치웠지.'
  ]
 };
 const TALK_CONFIG={
 gaston:{chance:.60},
 paul:{chance:.14,gap:4,maxSilence:10},
 marcel:{chance:.42},
 colette:{chance:.55},
 remi:{chance:.55},
 bastien:{chance:.42},
 eloise:{chance:.32,gap:3},oswin:{chance:.48},toby:{chance:.56},edmund:{chance:.14,gap:4,maxSilence:10},marta:{chance:.45},elsie:{chance:.55},felix:{chance:.55},
  rowan:{chance:.48},bart:{chance:.58},mira:{chance:.38},ned:{chance:.58},hester:{chance:.42},howell:{chance:.30,gap:3,maxSilence:7},marena:{chance:.55},
  alonso:{chance:.90,gap:1,maxSilence:3},beatrice:{chance:.66,gap:2,maxSilence:4}};
 // Independent, reproducible flavor randomness. Never consume the dice or AI
 // random stream, including when a match is refreshed before an NPC roll.
 function flavorUnit(seed){
  let h=2166136261;for(const c of String(seed)){h=Math.imul(h^c.charCodeAt(0),16777619);}
  h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;
  return (h>>>0)/4294967296;
 }
 function smallTalk(id,used,seed,{region='bramfield',badge=null,playerBadge=null,turn=null,lastTurn=null}={}){
  const shared=SMALL_TALK[id]||W.TRAVEL_NPCS[id]?.talk||[],
 local=region==='valcaron'?(VALCARON[id]?.talk||[]):
 region==='saltvik'?(S?.npcs?.[id]?.chatter||[]):
 region==='haarsternort'?(PORT[id]?.talk||[]):[];
  // Keep original common indexes stable; Saltvik-specific lines are appended.
  const lines=[...shared,...local],cfg=TALK_CONFIG[id]||(PORT[id]?{chance:id==='hagen'?.3:id==='raul'||id==='milo'?.66:.5}:W.TRAVEL_NPCS[id]?{chance:.5}:null);if(!lines.length||!cfg)return null;
  // Pace dialogue by completed AI turns, not by the total number of lines spoken.
  const elapsed=Number.isInteger(turn)?turn-(Number.isInteger(lastTurn)?lastTurn:-1):null;
  if(Number.isInteger(lastTurn)&&elapsed!==null&&elapsed<(cfg.gap??2))return null;
  if((elapsed===null||elapsed<(cfg.maxSilence??5))&&flavorUnit(seed+'|speak')>=cfg.chance)return null;
  // History is an ordered set (oldest heard first). Prefer new lines, then
  // rotate through ordinary lines from the least recently heard. Rare lines
  // remain optional and occur at most once per match.
  const history=used||[],seen=new Set(history);
  const available=lines.map((line,index)=>({line,index})).filter(x=>(!x.line.requiresBadge||x.line.requiresBadge===badge)&&(!x.line.requiresPlayerBadge||x.line.requiresPlayerBadge===playerBadge));
  const ordinary=available.filter(x=>!x.line.rare);
  const fresh=ordinary.filter(x=>!seen.has(x.index));
  const rare=available.filter(x=>x.line.rare&&!seen.has(x.index)&&flavorUnit(seed+'|rare|'+x.index)<x.line.rare);
  const oldest=ordinary.filter(x=>seen.has(x.index)).sort((a,b)=>history.indexOf(a.index)-history.indexOf(b.index));
  const pool=rare.length?rare:fresh.length?fresh:oldest.slice(0,Math.max(1,Math.floor(oldest.length/3)));
  if(!pool.length)return null;
  const {line,index}=pool[Math.floor(flavorUnit(seed+'|line')*pool.length)];
  if(typeof line==='string')return {index,line};
  if(!line.sheep)return {index,line:line.text};
  const reveal=flavorUnit(seed+'|sheep')<.1;
  return {index,line:line.text+(reveal?' 참, '+line.sheep+'는 양 이름이에요!':'')};
 }
 // Only use prize dialogue for the actual transfer of a designated unique badge.
 function uniquePrizeLine(id,badge,seed){
  if(W.ALL_NPCS[id]?.specialBadge!==badge)return null;
  if(id==='gaston'&&badge==='rod')return '주사위를 굴릴 때만 사용하게나. 허허!';
  if(id==='eloise'&&badge==='libra')return '어느 쪽으로 기울게 할지는 이제 그대의 몫이지요.';
  if(id==='edmund')return '별거 아니지만, 가져가게.';
  if(id==='raul')return '잘 간직하게. 그건 나를 한 번도 배신한 적 없는 나침반이라네.';
  if(id==='beggar')return '자네에게 잘 어울리겠군. 가져가게.';
  const lines=S?.npcs?.[id]?.uniquePrizeLines;if(!lines?.length)return null;
  const r=flavorUnit(seed+'|unique-prize');
  return lines.length===1||r<.65?lines[0]:lines[1+Math.min(lines.length-2,Math.floor((r-.65)/.35*(lines.length-1)))];
 }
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
 // The original traveler character dialogue is preferred over the former
 // shared polite responses. Where an exact prior line was not recovered,
 // use their existing characteristic wording for the adjacent event.
 const TRAVEL_REACTIONS={
  lothar:{playerBust:'살아서 돌아오는 게 제일 중요하지.',playerBig:'이 친구, 제법이군!',playerHot:'훌륭하네!',playerLead:'아직 한 번 남았지!',aiBig:'하하하! 아직 죽지 않았군!',aiHot:'이 정도면 한 번 더 가봐도 되겠어.',aiLead:'어디, 얼마나 따라올 수 있나 보세.'},
  konrad:{playerBust:'이런 부분은 노래에서 빼도록 하지.',playerBig:'아! 이 순간을 노래로 남겨야겠군!',playerHot:'오늘 밤의 노래 제목이 정해졌군.',playerLead:'아직 마지막 소절이 남았소!',aiBig:'오늘 밤의 노래 제목이 정해졌군.',aiHot:'마지막 소절은 아직 남았소!',aiLead:'오늘은 자네를 주인공으로 해드리지.'},
  beggar:{playerBust:'그럴 수도 있지.',playerBig:'허허.',playerHot:'천천히 하시오. 시간은 충분하니.',playerLead:'서두를 것은 없네.',aiBig:'허허.',aiHot:'한 번 더.',aiLead:'욕심낼 필요는 없겠지.',playerWin:['좋은 승부였네.','허허. 오늘만큼은 그대가 왕이로군.']},
  adela:{playerBust:'다음에는 조금 덜 욕심을 부려봐요.',playerBig:'인정할게요. 잘하시네요.',playerHot:'잘하시네요.',playerLead:'한 번 더 살펴보죠.',aiBig:'기대한 대로군요.',aiHot:'한 번 더 살펴보죠.',aiLead:'기대한 대로군요.',aiBust:['욕심을 부리지 말았어야 했는데.','……역시 그냥 멈출 걸 그랬어요.']},
  albrecht:{playerBust:'용기와 만용은 한 끗 차이라 하더군…',playerBig:'용기 있는 자에게 영광이 있으리!',playerHot:'그대의 실력을 인정하지.',playerLead:'기사라면 이 정도 위험은 감수해야 하는 법이오!',aiBig:'보았소? 이것이 기사의 기백이오!',aiHot:'기사라면 이 정도 위험은 감수해야 하는 법이오!',aiLead:'얼마든지 따라와 보시오!'},
  matthias:{playerBust:'이 또한 뜻이 있겠지요.',playerBig:'좋은 수였지요.',playerHot:'공들인 보람이 있군요.',playerLead:'마지막까지 해 보겠습니다.',aiBig:'이 또한 뜻이 있겠지요.',aiHot:'아직 시간이 허락하네요.',aiLead:'욕심을 버리라는 가르침은 참 실천하기 어렵습니다.'},
  bruno:{playerBust:'아이고, 아쉽네요…',playerBig:'저… 정말 잘하시네요.',playerHot:'제, 제가 과연 따라갈 수 있을까요…?',playerLead:'제, 제가 과연 따라갈 수 있을까요…?',aiBig:'어, 좋은 눈이 나왔네요.',aiHot:'저도 한 번은 더 굴릴 수 있겠죠?',aiLead:'제가… 앞선 겁니까?'},
  lucian:{playerBust:'잠깐, 지금까지 모은 점수가 전부 사라진다고?',playerBig:'잠깐, 그게 한 번에 나오는 거야?',playerHot:'잠깐, 그게 한 번에 나오는 거야?',playerLead:'이 정도면 따라잡을 수 있겠지?',aiBig:'생각보다 쉬운데?',aiHot:'아직 주사위가 남았잖아.',aiLead:'봤어? 나 꽤 잘하지?'},
  clara:{playerBust:'뭐, 모든 작품이 걸작일 수는 없으니까요.',playerBig:'아름다운 조합이에요!',playerHot:'아름다운 조합이에요!',playerLead:'아직 마지막 한 획이 남았네요.',aiBig:'좋아요! 멋진 그림이 나왔네요.',aiHot:'한 번 더 그려 보죠.',aiLead:'좋아요! 멋진 그림이 나왔네요.'},
  alonso:{playerBust:'이런! 영웅에게도 시련은 있는 법이지!',playerBig:'오호! 자네도 용사냥에 소질이 있겠군!',playerHot:'여섯 개를 모두 쓰다니! 훌륭하군!',playerLead:'아직 나는 쓰러지지 않았네!',aiBig:'보았나! 이것이 용사냥꾼의 실력일세!',aiHot:'전진하세!',aiLead:'승리의 여신이 내게 미소 짓는군!'},
  beatrice:{playerBust:'이런 결말을 쓴 작가는 누구죠?',playerBig:'관객들이 있었다면 당신에게 박수를 보냈겠어요.',playerHot:'관객들이 있었다면 당신에게 박수를 보냈겠어요.',playerLead:'잠깐! 아직 제 대사가 남았거든요!',aiBig:'아하하! 이건 저도 예상 못 했는데요!',aiHot:'좋아요. 다음 장면으로!',aiLead:'이번에는 어떤 이야기가 펼쳐지려나.',aiBust:'이런 전개는 대본에 없었는데. 아하하!'},
  fortunatus:{playerBust:'욕심은 다음 차례에 부리죠.',playerBig:'저라면 다른 수를 골랐을 텐데, 재미있군요.',playerHot:'훌륭합니다. 계속하시죠.',playerLead:'좋은 점수입니다. 어디 한번 따라가 보죠.',aiBig:['흠, 기대했던 것 이상이군요.','이 조합을 준비한 보람이 있네요.'],aiHot:'어떤 가능성이 나올지 볼까요.',aiLead:'여기까지가 적당하겠군요.'}
 };
 function travelReaction(id,event,seed){
  const npc=W.TRAVEL_NPCS[id],personal=TRAVEL_REACTIONS[id];
  if(!npc||!personal)return null;
  let line=personal[event]??({aiReply:npc.reply,aiBust:npc.bust,playerWin:npc.lose,aiWin:npc.win})[event];
  // Royal hints remain rare rather than making every victory a revelation.
  if(id==='beggar'&&event==='playerWin')line=flavorUnit(seed+'|royal-hint')<.10?line[1]:line[0];
  else if(Array.isArray(line))line=line[Math.floor(flavorUnit(seed+'|travel-reaction|'+event)*line.length)];
  if(id==='beatrice'&&flavorUnit(seed+'|reaction|'+event)<.30){
   line=({aiBust:'아아, 가혹한 운명이여! …푸흐흐.',aiBig:'이 순간만큼은 제가 여왕이랍니다!',playerBig:'그대의 재능을 시기하는 것이 나의 죄라면, 기꺼이 죄인이 되겠노라.',aiWin:'종을 울리고 궁전의 문을 열어라! 너희의 여왕이 돌아왔다!',playerWin:'나의 왕관도, 나의 왕국도, 이제는 모두 그대의 것이로다.'})[event]??line;
  }
  return line||null;
 }
 // Keep the previously visited region in the greeting. These short
 // location-aware variants adapt each character's recovered reunion line.
 const TRAVEL_REUNIONS={
  lothar:region=>'하하! '+region+'에서 만났던 친구 아닌가!',
  konrad:region=>'오, '+region+'에서 만난 이야기의 주인공!',
  beggar:region=>'인연이라는 것이 참 묘하군. '+region+'에서도 만났지.',
  adela:region=>region+'에서도 만났었죠. 길이 비슷한가 봐요.',
  albrecht:region=>'오, '+region+'에서 만난 그대였군!',
  matthias:region=>region+'에서도 뵈었지요. 우리의 여정이 꽤 비슷한 모양입니다.',
  bruno:region=>'아, '+region+'에서 뵀지요? 반갑습니다.',
  lucian:region=>region+'에서 만나고 여기서 또 만나다니! 여행이라는 건 참 재밌네.',
  clara:region=>'어라? '+region+'에서 만났던 분이네요. 저 제대로 가고 있는 거 맞겠죠?',
  alonso:region=>'오랜 벗이여! '+region+'에서의 승부 또한 위대한 모험이었지!',
  beatrice:region=>'어머, '+region+'에서 만났던 주연 배우시네요!',
  fortunatus:region=>region+'에서의 경기가 기억에 남습니다. 반갑습니다.'
 };
 const DRINK_GREETINGS={
  oswin:['허허, 자네가 사는 잔인가? 그럼 나도 앉아 보지.','허허, 술까지 대접받았으니 한 판 더 하지.'],
  toby:['앗, 사과주다! 여기 앉아도 돼?','한 판 더? 좋아! 사과주 고마워!'],
  edmund:['흠, 좋은 냄새군. 한 수 겨뤄 보겠나?','···한 판만 더 하지.'],
  marta:['포도주를 준비하셨네요. 잠깐 앉아도 될까요?','이런 대접을 받았으니 한 판 더 하지요.'],
  elsie:['벌꿀술이네요! 감사해요.','이렇게 챙겨 주시니 조금 더 머물러야겠네요.'],
  felix:['오, 벌꿀술이군. 한 판 하며 이야기도 나눠 보세.','길을 떠나기 전에 한 판 더 굴려 볼까?'],
  rowan:['허, 내 맥주를 대접받기는 오랜만이군.','좋네. 이 잔이 비기 전에 다시 한 판 하지.'],
  bart:['허허! 이 냄새라면 못 지나치지!','술까지 사주는데 그냥 갈 수야 없지!'],
  mira:['사과주인가요? 고마워요.','잔이 비기도 전에 또 굴리게 됐네요.'],
  ned:['오, 맥주! 나도 끼워 줘!','그래, 한 판 더! 이번엔 보여준다!'],
  hester:['포도주라고? 좋은 걸 골랐군.','포도주까지 내놓는다면 조금 더 앉아 있지.'],
  howell:['흠, 익숙한 냄새군. 앉아도 되겠나?','좋네. 마지막으로 한 판 더 하지.'],
  marena:['이런, 내 취향을 아는 사람이 있었군.','허, 닻을 올리기 전 한 판 더 하자고.'],
  lothar:['허허! 여행길엔 주사위 소리만 한 게 없지.','하하! 자네 또 만났군!'],
  konrad:['빈 잔은 채우고 빈 주머니는 노래로 달래지.','노래 한 곡, 주사위 한 판. 어느 쪽이 좋으시오?'],
  beggar:['인연이라는 것이 참 묘하군.','그대와의 승부는 꽤 즐거웠소.'],
  adela:['주사위요? 심심하던 참이었어요.','또 만나네요. 길이 비슷한가 봐요.'],
  albrecht:['우유를 마셔야 뼈가 튼튼해진다 들었소. 기사에게 중요한 일이지.','기사라면 언제나 맑은 정신을 유지해야 하는 법이오.'],
  matthias:['하루 종일 걸었더니 포도주 한 잔이 간절하군요.','작은 즐거움까지 참을 필요는 없겠지요.'],
  bruno:['저… 한 판 하시겠습니까?','아, 또 뵙네요. 반갑습니다.'],
  lucian:['루시안이라고 해. 그냥 평범한 여행자야.','좋아! 그 정도는 걸어야 재밌지.'],
  clara:['클라라예요. 그림을 그리다가 잠시 쉬고 있었는데, 한 판 어때요?','어라? 또 만나네요. 저 제대로 가고 있는 거 맞겠죠?'],
  alonso:['주사위 한 판이라… 용과 마주하기 전 정신을 가다듬기에 좋겠군.','오랜 벗이여! 그동안 내가 겪은 모험을 들려주겠네!'],
  beatrice:['포도주까지! 오늘 아주 훌륭한 공연이 되겠는데요?','자, 막을 올려 볼까요?'],
  fortunatus:['좋은 포도주군요. 좋은 승부도 기대하겠습니다.','반갑습니다. 그동안 재미있는 상대를 만나셨나요?']
 };
 function greeting(w,id,player,offers){
  const invited=w.encounter,port=PORT[id];
    const val=VALCARON[id];
  if(val){
   if(invited?.npcId===id&&invited.drink)
    return val.drink[invited.drinkRepeat?1:0];

   const m=W.memoryFor(w,id);
   if(!m.lastMeeting)return val.first;
   if(w.day-m.lastMeeting.day>=4)return val.away;
   if(m.lastMatch&&m.lastMatch.day===m.lastMeeting.day)
    return m.lastMatch.winner==='player'?val.lost:val.won;
   return val.familiar;
  }
  if(port&&W.HAAR_NPCS[id]){
   if(invited?.drink)return port.drink[invited.drinkRepeat?1:0];
   const m=W.memoryFor(w,id);
   if(id==='raul'&&player.token==='compass'&&flavorUnit(id+w.day+'compass')<.5)return '푸하하! 그걸 가지고 항해하겠다고?';
   if(id==='raul'&&player.token==='piratecompass'&&flavorUnit(id+w.day+'compass')<.5)return '나침반 덕분에 길을 잘 찾고 있나?';
   if(!m.lastMeeting)return W.HAAR_NPCS[id].line;
   if(w.day-m.lastMeeting.day>=4)return port.away;
   if(m.lastMatch&&m.lastMatch.day===m.lastMeeting.day)return m.lastMatch.winner==='player'?port.lost:port.won;
   return port.familiar;
  }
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
  if(W.TRAVEL_NPCS[id]){
   if(id==='beatrice'&&flavorUnit(id+w.day+'|stage')<.30)return m.lastMeeting?'돌아오셨군요! 그 오랜 세월, 나는 오직 그대만을 기다렸나이다!':'어서 오세요, 이름 모를 나그네여. 그대의 자리는 오래전부터 비어 있었답니다.';
   if(m.lastMeeting){
    if(m.meetings>1&&m.lastMeeting.region!==w.region&&!W.stopKind(w)&&W.REGIONS[m.lastMeeting.region]&&flavorUnit(id+w.day)<.25)return TRAVEL_REUNIONS[id]?.(W.REGIONS[m.lastMeeting.region].name)||base.familiar;
    if(m.lastMatch?.day===m.lastMeeting.day&&flavorUnit(id+w.day+'|last')<.3){
     if(id==='fortunatus')return m.lastMatch.winner==='player'?'지난번 당신이 보여준 수를 몇 번 연습해 봤습니다.':'지난번과는 조금 다른 조합도 생각해 봤습니다.';
     if(id==='alonso')return '지난번 승부 또한 위대한 모험이었지!';
     if(id==='beatrice')return m.lastMatch.winner==='player'?'지난번 대본은 영 마음에 안 들었어요.':'지난번 결말이 마음에 들었어요.';
    }
    return base.familiar;
   }
   return base.line;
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
 // All existing NPCs have their own acceptance set, independent of their
 // current region, shop or journey stop. Keep spoken acceptance distinct
 // from the player's offer choice and the AI's final response turn.
 const WAGER_LINES={
  oswin:{cash:['좋지. 장작불이 꺼지기 전에 한 판 끝내 보세.','허허, 이 판은 내가 좀 이겨 보겠네.'],dice:'자네 주사위도 제법 탐나는군. 좋아, 걸어 보세.',badge:'귀한 물건을 거는군. 약속은 꼭 지키세.'},
  toby:{cash:(stake)=>stake>=15?'오, 제법 큰 판이네! 이번에는 내가 이길 거야.':'좋아! 오늘은 내 운이 좋을 것 같거든.',dice:'좋아! 나도 멋진 주사위를 갖고 싶었어!',badge:'우와, 징표 내기다! 이번엔 꼭 이길 거야!'},
  edmund:{cash:'좋네.',dice:'그러지.',badge:'좋네. 걸게.',unique:stake=>'좋네. 내가 직접 깎은 징표를 걸지. 자네는 '+stake+'크렌, 만 점까지 가 보세.'},
  marta:{cash:['좋아요. 봐드리지는 않을 거예요.','후후, 좋은 거래가 되면 좋겠네요.'],dice:'마침 눈여겨보던 주사위가 있거든요.',badge:'징표까지요? 좋아요.'},
  elsie:{practice:'부담 없이 굴려요. 이겨도 져도 즐거우면 되죠!',cash:'그 정도라면 괜찮아요. 즐겁게 한 판 해봐요.',dice:'그 주사위라면 걸어볼 만하겠네요. 조심해서 굴려야겠어요.',badge:'소중한 징표인데… 좋아요. 한 판 해봐요!'},
  felix:{cash:['흥미롭군. 여행길에 크렌이 더 필요한 참이었어.','길 위에서는 한 크렌도 아쉬운 법이지. 좋아.'],dice:'흔치 않은 주사위들이지. 좋아, 손에 넣어 보게.',badge:'징표 내기라니, 오랜만에 제대로 된 승부가 되겠는걸.'},
  rowan:{cash:['좋네. 손님이 오기 전에 끝내지.','오늘 술값은 자네 돈으로 받아 볼까.'],dice:'손님들이 놓고 간 주사위만 봐선 재미가 없지. 걸게.',badge:'좋네. 진 쪽은 깨끗이 내놓도록 하지.',takeback:item=>'허, 그 '+item+'을 다시 여기 가져왔군. 걸게.'},
  bart:{cash:['하하! 그럼 제대로 굴려 보자고.','좋네! 오늘은 묵직한 그물을 올려 보자고.'],dice:'주사위도 한 놈 건져 올려야겠구먼!',unique:stake=>'뭐, 이 생선이 탐난다고? 좋아! 자네는 '+stake+'크렌, 만 점까지 가 보자고.',takeback:item=>'하하! 놓친 '+item+', 오늘은 다시 건져 올려야겠구먼.'},
  mira:{cash:['좋아요. 그렇게 하죠.','한 수씩 천천히 겨뤄 보죠.'],dice:'제 주사위도 좀 탐나시나 봐요? 좋아요.',badge:'좋아요. 잃어도 미련 갖지 않기로 해요.',takeback:item=>'그 '+item+', 이번에는 제가 잘 챙길게요.'},
  ned:{practice:'좋아! 돈 걱정 없이 실력을 보여 줄게!',cash:['좋아! 이번엔 내가 이긴다!','오늘은 그물보다 주사위를 잘 던질 자신 있어!'],dice:'우와, 그 주사위 내 거 될 수도 있는 거야?',badge:'징표라니! 좋아, 나도 한번 해 볼래!',takeback:item=>'앗, '+item+'! 이번엔 정말 되찾을 거야!'},
  hester:{cash:['좋아. 판돈은 똑똑히 세어 둬.','좋아. 손해 볼 생각은 없으니 알아 둬.'],dice:'값어치를 알고 거는 거겠지? 좋아.',badge:'좋아. 징표라도 계산은 똑같아.',takeback:item=>'그 '+item+', 아직 제대로 값도 못 치렀어. 다시 걸어.'},
  howell:{cash:['좋네. 굴려 보게.','서두를 건 없지. 한 판 하지.'],dice:'좋네. 오래 쓴 주사위일수록 주인을 알아보지.',unique:stake=>'고장 난 나침반을 원하나. 좋네. '+stake+'크렌을 걸고 만 점까지.',takeback:item=>'그 '+item+'도 아직 쓸 만하겠군. 다시 걸지.'},
  marena:{cash:['좋아. 어디 실력을 볼까.','좋아. 오늘 뱃삯은 여기서 마련하지.'],dice:'마음에 드는 주사위인데? 그럼 내가 가져가 볼까.',badge:'진 쪽은 말 바꾸기 없기다. 자, 굴려.',takeback:item=>'이런, 내 '+item+'이잖아? 다시 내 손에 넣어 보지.'},
  lothar:{cash:['좋네! 그래야 주사위 굴리는 맛이 나지.','허허! 이렇게 나와야지! 어디 한바탕 굴려 보세!'],dice:'이 녀석들도 새 주인을 만나볼 때가 됐나 보군.',badge:'좋은 물건이니 아껴 쓰게. 물론 이긴다면 말이지!',takeback:item=>'허허! 잃어버린 '+item+'을 다시 만나니 반갑구먼! 되찾아 보세.'},
  konrad:{cash:['오늘은 자네를 주인공으로 해드리지.','좋소! 이긴 사람에게 노래 한 곡을 바치지.'],dice:'주사위가 구르는 소리도 제법 운율이 있지요. 좋소.',badge:'승부가 끝나면 새 노래가 생길지도 모르겠군요.',takeback:item=>'아, 그 '+item+'! 아직 노래 한 곡이 끝나지 않았지요.'},
  beggar:{cash:'얼마든 상관없소.',dice:'좋소. 그리합시다.',unique:()=> '그 반지가 마음에 드시오? 그렇다면 조금 긴 승부를 해봅시다.',takeback:item=>'오, '+item+'. 아직 자네 곁에 있었군. 다시 걸지.'},
  adela:{cash:['좋아요. 운까지 약초로 다스릴 순 없으니 말이에요.','후후, 이 판은 약초값 정도는 벌어야겠네요.'],dice:'주사위를 건다면 조금 신중해야겠네요. 좋아요.',badge:'좋아요. 이번에는 어느 쪽이 운이 좋은지 보죠.',takeback:item=>'그 '+item+'은 아직 마음에 걸렸어요. 다시 걸어 봐요.'},
  albrecht:{cash:'기사의 명예를 걸겠소! 물론 크렌도 함께.',dice:'정정당당한 승부를 청하오!',badge:'기사의 명예를 걸겠소!',takeback:item=>'그 '+item+'! 반드시 내 손으로 되찾겠소!'},
  matthias:{cash:['좋습니다. 서로 즐거운 승부가 되기를.','순례길에 잠깐의 즐거움도 허락되겠지요.'],dice:'그 주사위도 좋은 주인을 만나기를 바랍니다. 좋습니다.',badge:'좋습니다. 결과는 겸허히 받아들이지요.',takeback:item=>'그 '+item+'도 다시 제게 돌아올 인연인지 모르겠군요.'},
  bruno:{cash:['아, 예… 좋아요. 그 정도라면 괜찮습니다.','저… 잘 부탁드립니다.'],dice:'잃어도 화내지 않으실 거죠? 그럼… 좋아요.',badge:'귀한 물건인데 정말 괜찮으시겠습니까? 저도 걸겠습니다.',takeback:item=>'저… 그 '+item+', 다시 걸어 주시면 감사하겠습니다.'},
  lucian:{cash:stake=>stake>=30?'좋아! 그 정도는 걸어야 재밌지.':'겨우 그 정도면 되는 거야?',dice:'내 주사위가 마음에 들었어? 좋아!',badge:'물건 하나쯤이야. 좋아, 걸자.',takeback:item=>'그 '+item+'은 원래 내 것이었지. 좋아, 되찾아 볼게.'},
  clara:{cash:['좋아요! 잠깐 쉬어 간다고 생각하죠.','한 판쯤은 괜찮겠죠? 그다음에 길을 찾아야 해서요.'],dice:'예쁜 주사위네요! 좋아요, 이기면 꼭 그려 봐야겠어요.',badge:'흥미로운 문양이네요. 좋아요, 한 판 해봐요!',takeback:item=>'앗, 그 '+item+'! 완성하지 못한 스케치가 있었는데. 다시 걸어요!'},
  alonso:{cash:['주사위 한 판이라… 용과 마주하기 전 정신을 가다듬기에 좋겠군.','용을 쓰러뜨리기 전에 자네부터 이겨 보겠네!', '좋네! 이 정도 판돈이면 훌륭한 모험이 되겠군!'],dice:'좋네! 용의 뼈를 얻는 것만큼이나 위대한 승부로군!',badge:'명예와 징표를 걸고 진정한 용기를 겨뤄 보세!',takeback:item=>'오, 나의 '+item+'! 영웅은 잃어버린 보물을 되찾는 법일세!'},
  beatrice:{cash:['자, 막을 올려 볼까요?','자, 막을 올리도록 하죠. 두 주인공의 운명을 걸고!', '후후, 간식값 정도는 벌어야겠어요.'],dice:'좋아요, 무대 위 소품이 하나 늘어날지도 모르겠네요.',badge:'아, 그 징표를 건 승부라! 좋은 이야기 소재가 되겠어요.',takeback:item=>'어머, 지난 공연에서 사라진 '+item+'이네요! 다시 막을 올려 볼까요?'},
  fortunatus:{cash:['좋습니다. 귀하의 수를 볼 수 있겠군요.','좋습니다. 이번에는 어떤 승부가 될지 기대됩니다.'],dice:'장비를 건 승부라니. 서로의 조합을 살펴볼 기회군요.',badge:'좋습니다. 징표까지 걸면 더욱 흥미로운 승부가 되겠지요.',takeback:item=>'그 '+item+'을 다시 거는군요. 이번에는 다른 수를 써 보겠습니다.'}
 };
 function reply(w,id,player,offer,offers){
  const c=recoverable(w,id,player,offers.filter(o=>o.mode===offer.mode));
  // Both parties still have legal stakes; exact claim applies only to that mode.
  return c?(LINES[id]?.takeback(name(c))||WAGER_LINES[id]?.takeback?.(name(c))||'좋아. '+name(c)+', 되찾아 보지.'):null;
 }
 function wagerReply(w,id,player,offer,offers){
  if(VALCARON[id]){
   const lines=VALCARON[id].wagers;
   const mode=offer.mode==='special-badge'?'unique':offer.mode;
   return lines[mode]||lines.cash;
  }
    if(W.HAAR_NPCS[id]){
   if(id==='hagen'&&offer.mode==='cash'&&offer.stake>=40)return '그 돈, 잃어도 울지 마라.';
   const lines=PORT[id].wagers;if(offer.mode==='cash'&&offer.stake>=100&&lines.high)return lines.high;if(id==='raul'&&offer.mode==='special-badge')return lines.unique+' 만 점까지 가 보자고!';return lines[offer.mode==='special-badge'?'unique':offer.mode]||lines.cash;
  }
  const recovery=reply(w,id,player,offer,offers);
  if(recovery)return recovery;
  const lines=WAGER_LINES[id];
  const mode=offer.mode==='special-badge'?'unique':offer.mode==='cash'&&offer.stake===0?'practice':offer.mode;
  const line=lines?.[mode]??lines?.cash;
  if(typeof line==='function')return line(offer.stake);
  // Stable during the encounter and reload; rotate by completed meetings.
  if(Array.isArray(line)){const visits=W.memoryFor(w,id).meetings+(w.encounter?.drinkRepeat?1:0);return line[visits%line.length];}
  return line||'좋아. 그 조건으로 한 판 하지.';
 }
 const HAAR_SHOP_LINES={
  eloise:{
   greeting:'어서 오세요. 여섯 면입니다. 천천히 살펴보세요.',
   browse:'주사위마다 재료와 만드는 방법이 다르답니다.',
   purchase:'좋은 주사위는 오래 곁에 두고 쓰는 법이지요.'
  },
  sabina:{greeting:'물건의 품질은 보증해 드려요. 출처까지 보증해 드리지는 않지만.',browse:'어제 들어온 물건이에요. 어느 배에서 왔는지는 묻지 마시고요.',purchase:'잘 쓰세요. 거래는 여기서 끝난 겁니다.'},
  katharina:{greeting:'어머, 용돈을 제법 많이 모았구나?',browse:'비싼 주사위를 샀다고 갑자기 어른이 되는 건 아니란다.',purchase:'후후, 좋은 물건을 골랐구나.'}
 };
 function shopLine(w,kind){return HAAR_SHOP_LINES[W.merchantId(w)]?.[kind]||(w.region==='saltvik'?S.npcs.hester.shop[kind]:null);}
 function shopGreeting(w,player){
  if(w.region==='haarsternort'||w.region==='valcaron')
 return shopLine(w,'greeting');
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
  if(id==='zahir'&&w.region==='haarsternort')return {greeting:'남쪽 바다 건너에서 가져온 물건들이라네. 구경해 보겠나?',purchase:'하하! 고향의 물건을 잘 골랐군.'};
  if(id==='felix'&&(w.region==='bramfield'||w.region==='haarsternort'))return {
   greeting:'마침 길에서 구한 물건이 좀 있지. 어디 한 번 보겠나?',
   purchase:'잘 골랐군. 다음 장터까지 가져갈 짐이 줄었어.'
  };
  return S.npcs[id]?.shop;
 }
 return Object.freeze({saltvik:S,portReaction:(id,event)=>VALCARON[id]?.reactions?.[event]||PORT[id]?.reactions?.[event]||null,parrotLine:(id,line)=>id==='raul'?PARROT[line]||(line?.startsWith('이 나침반을 노리는 겐가?')?'서쪽! 서쪽!':null):null,smallTalk,uniquePrizeLine,flavorUnit,greeting,suggestedOffer,offerLine,reply,wagerReply,travelReaction,recoverable,shopGreeting,shopLine,traderShop});
});

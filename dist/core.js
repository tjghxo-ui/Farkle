/* Pure match and ownership rules, shared by the browser and Node tests. */
(function (root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  else root.FarkleCore = core;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  
  const TARGETS = Object.freeze({
    0:2000,
    5:2000,
    10:2500,
    15:2500,
    20:3000,
    25:3000,
    30:3500,
    40:3500,
    50:4000,
    60:4500,
    80:5000,
    100:5000,
    120:5500,
    150:6000,
    200:7000
  });

  const other = side => side === 'player' ? 'ai' : 'player';
  const special = deck => deck.filter(t => t !== 'bone');
  const counts = values => values.reduce((acc, x) => { acc[x] = (acc[x] || 0) + 1; return acc; }, {});
  function targetFor(mode, stake=0) {
    if (mode === 'cash') {
      if (!Object.hasOwn(TARGETS, stake)) throw new Error('지원하지 않는 판돈입니다.');
      return TARGETS[stake];
    }
    if (mode === 'dice') return 4000;
    if (mode === 'badge') return 5000;
    if (mode === 'special-badge') return 10000;
    if (mode === 'dice-all') return 6000;
    throw new Error('지원하지 않는 대결 유형입니다.');
  }
  function makeTerms(player, rival, mode, stake, tokenCatalog, allowAll=false, specialOffer=null) {
    if (mode === 'dice-all' && !allowAll) throw new Error('전체 주사위 내기는 특별 이벤트 전용입니다.');
    const decks = {player:[...player.deck], ai:[...rival.deck]};
    const badges = {player:player.token || null, ai:rival.token || null};
    const eligible = {player:special(decks.player), ai:special(decks.ai)};
    const target = targetFor(mode, stake);
    if (mode === 'cash' && (stake > player.coins || stake > rival.coins))
      throw new Error('양측 모두 판돈을 지불할 수 있어야 합니다.');
    if ((mode==='dice'||mode==='dice-all') && (!eligible.player.length || !eligible.ai.length))
      throw new Error('양측 모두 특수 주사위를 장착해야 합니다.');
    if (mode==='badge') {
      for (const [side, account] of [['player',player],['ai',rival]]) {
        const id=badges[side];
        if (!id || !account.tokens.includes(id) || !tokenCatalog[id] || tokenCatalog[id].kind==='unique')
          throw new Error('양측 모두 일반 징표를 장착해야 합니다.');
      }
    }
    if (mode==='special-badge') {
      const id=specialOffer?.badge;
      if (!id || tokenCatalog[id]?.kind!=='unique'||!rival.tokens.includes(id)||player.tokens.includes(id))
        throw new Error('걸 수 있는 특수 징표가 없습니다.');
      if (!Number.isInteger(stake)||stake<=0||stake!==specialOffer.stake||player.coins<stake)
        throw new Error('이번 지역의 최대 판돈이 필요합니다.');
      badges.ai=id;
      return {mode,stake,target,decks,badges,eligible,specialBadge:id};
    }
    return {mode,stake:mode==='cash'?stake:0,target,decks,badges,eligible};
  }
  // Evaluated only once each side's turn has ended. Both players always
  // complete the same number of turns before a winner can be declared.
  function roundOutcome(scores, turns, target) {
    if (turns.player!==turns.ai || Math.max(scores.player,scores.ai)<target)
      return {status:'continue'};
    if (scores.player===scores.ai) return {status:'overtime'};
    return {status:'win',winner:scores.player>scores.ai?'player':'ai'};
  }
  function prizeOptions(terms,winner) {
    if (terms.mode !== 'dice') return [];
    return [...new Set(terms.eligible[other(winner)])];
  }
  function transferDice(winner, loser, dice) {
    const needed=counts(dice), equipped=counts(loser.deck);
    for (const [id,n] of Object.entries(needed)) {
      if (id==='bone'||(loser.owned[id]||0)<n||(equipped[id]||0)<n)
        throw new Error('내기에 걸린 주사위가 더 이상 존재하지 않습니다.');
    }
    for (const id of dice) {
      loser.owned[id]--;
      if (!loser.owned[id]) delete loser.owned[id];
      const index=loser.deck.indexOf(id);
      loser.deck[index]='bone';
      winner.owned[id]=(winner.owned[id]||0)+1;
    }
  }
  function transferBadge(winner, loser, badge) {
    const index=loser.tokens.indexOf(badge);
    if (index<0) throw new Error('내기에 걸린 징표가 존재하지 않습니다.');
    loser.tokens.splice(index,1);
    winner.tokens.push(badge);
    if (loser.token===badge&&!loser.tokens.includes(badge)) loser.token=null;
  }
  function settle(player,rival,terms,winnerSide,choice=null) {
    if (winnerSide!=='player'&&winnerSide!=='ai') throw new Error('잘못된 승자입니다.');
    const winner=winnerSide==='player'?player:rival, loser=winnerSide==='player'?rival:player;
    const loserSide=other(winnerSide);
    const result={coins:0,dice:[],badges:[]};
    if (terms.mode==='cash') {
      if (!terms.stake) {
        if (winnerSide==='player') { player.coins+=5; result.coins=5; }
      } else {
        if (loser.coins<terms.stake) throw new Error('판돈이 부족합니다.');
        loser.coins-=terms.stake; winner.coins+=terms.stake;
        result.coins=terms.stake;
      }
    } else if (terms.mode==='dice') {
      if (!prizeOptions(terms,winnerSide).includes(choice)) throw new Error('내기에 걸린 특수 주사위를 선택하세요.');
      transferDice(winner,loser,[choice]); result.dice=[choice];
    } else if (terms.mode==='dice-all') {
      const dice=[...terms.eligible[loserSide]];transferDice(winner,loser,dice);result.dice=dice;
    } else if (terms.mode==='special-badge') {
      const id=terms.specialBadge;
      if (!id||id!==terms.badges.ai||!rival.tokens.includes(id)||player.tokens.includes(id))
        throw new Error('내기에 걸린 특수 징표가 존재하지 않습니다.');
      if (winnerSide==='player') {
        transferBadge(player,rival,id);result.badges=[id];
      } else {
        if (player.coins<terms.stake) throw new Error('판돈이 부족합니다.');
        player.coins-=terms.stake;rival.coins+=terms.stake;result.coins=terms.stake;
      }
    } else if (terms.mode==='badge') {
      const id=terms.badges[loserSide];transferBadge(winner,loser,id);result.badges=[id];
    } else throw new Error('지원하지 않는 대결 유형입니다.');
    return result;
  }
  return Object.freeze({TARGETS,other,special,counts,targetFor,makeTerms,roundOutcome,prizeOptions,settle});
});

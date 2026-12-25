/* 対戦のきまり（ルール処理）。画面とは切りはなしてある。 */
(function (G) {
  'use strict';
  const COLORS = ['R', 'O', 'Y', 'G', 'B', 'I', 'V'];
  const COLOR_NAME = { R: '赤', O: '橙', Y: '黄', G: '緑', B: '青', I: '藍', V: '紫' };
  const PHASE_NAME = { mulligan: '手札の確認', start: 'スタート', main: 'メイン', action: 'アクション', set: 'セット', end: 'エンド' };
  const TYPE_NAME = { channel: 'チャンネル', liver: 'ライバー', event: 'イベント', stage: 'ステージ' };

  const INDEX = {};
  (G.CARDS || []).forEach(c => { INDEX[c.id] = c; });
  const def = id => INDEX[id] || { id, name: '（不明なカード ' + id + '）', type: 'liver', level: 0, power: 0, colors: [], tags: [], text: '' };

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  let seq = 0;
  const inst = id => ({ uid: 'u' + (++seq) + Math.random().toString(36).slice(2, 6), id, tapped: false, powerMod: 0, flags: {} });
  const reset = c => { c.tapped = false; c.powerMod = 0; c.flags = {}; return c; };
  const power = c => (def(c.id).power || 0) + (c.powerMod || 0);

  // ---------- デッキのきまり ----------
  function expandMain(main) { // {id:枚数} → [id,...]
    const out = [];
    Object.keys(main || {}).forEach(id => { for (let i = 0; i < main[id]; i++) out.push(id); });
    return out;
  }
  function validateDeck(deck) {
    const errs = [];
    const ch = deck.channel && INDEX[deck.channel];
    if (!ch || ch.type !== 'channel') errs.push('チャンネルを1枚えらんでください。');
    const ids = expandMain(deck.main);
    if (ids.length !== 50) errs.push('メインのカードは50枚ちょうどにします（いま ' + ids.length + ' 枚）。');
    let iris = 0;
    Object.keys(deck.main || {}).forEach(id => {
      const c = INDEX[id], n = deck.main[id];
      if (!c) { errs.push('データに無いカード：' + id); return; }
      if (c.type === 'channel') errs.push(c.name + '：チャンネルはメインに入れられません。');
      if (n > 4) errs.push(c.name + '（' + id + '）：同じカード番号は4枚までです。');
      if (c.irisOne) iris += n;
      if (ch && c.class !== ch.class) errs.push(c.name + '：チャンネルと同じクラス（' + ch.class + '）にそろえます。');
      if (ch && c.limit) {
        if (c.limit === 'same-tag') {
          if (!(c.tags || []).some(t => (ch.tags || []).includes(t))) errs.push(c.name + '：限定（同じ#）の条件に合いません。');
        } else if (!(ch.tags || []).includes(c.limit)) errs.push(c.name + '：限定（' + c.limit + '）の条件に合いません。');
      }
    });
    if (iris > 1) errs.push('IRIS ONE のカードはデッキ全体で1枚までです（いま ' + iris + ' 枚）。');
    return errs;
  }

  // ---------- 対戦の準備 ----------
  function newGame(opts) { // {decks:[deck,deck], names:[a,b], first:0|1}
    const players = [0, 1].map(i => {
      const d = opts.decks[i];
      return {
        name: opts.names[i], channel: inst(d.channel), deck: shuffle(expandMain(d.main).map(inst)),
        hand: [], field: [], set: null, setTurn: 0, stage: null, logPile: [],
        colorLine: shuffle(COLORS.map(c => ({ color: c, faceUp: false }))), niji: [],
        mulliganDone: false, turns: 0, channelWinUsed: false
      };
    });
    const s = { players, first: opts.first, active: opts.first, phase: 'mulligan', turnNo: 0, pending: null,
      winner: null, winReason: '', messages: [], msgSeq: 0, setUsed: false, rev: 0 };
    drawCards(s, opts.first, 5);
    drawCards(s, 1 - opts.first, 7);
    msg(s, players[opts.first].name + ' が先攻です。手札を確認してください。');
    return s;
  }

  function msg(s, t, kind) { s.msgSeq++; s.messages.push({ n: s.msgSeq, t, kind: kind || '' }); if (s.messages.length > 300) s.messages.shift(); }

  function drawCards(s, pi, n) {
    const P = s.players[pi];
    for (let i = 0; i < n; i++) { if (!P.deck.length) break; P.hand.push(P.deck.shift()); }
    checkDeckOut(s, pi);
  }
  function checkDeckOut(s, pi) {
    if (s.winner !== null) return;
    if (s.players[pi].deck.length > 0) return;
    const a = s.players[pi].niji.length, b = s.players[1 - pi].niji.length;
    let w;
    if (a < b) w = pi; else if (b < a) w = 1 - pi; else w = 1 - pi;
    win(s, w, s.players[pi].name + ' のデッキが0枚になりました（にじエリア ' + a + ' 枚 対 ' + b + ' 枚）');
  }
  function win(s, w, reason) {
    if (s.winner !== null) return;
    s.winner = w; s.winReason = reason; s.pending = null;
    msg(s, '決着：' + s.players[w].name + ' の勝ち（' + reason + '）', 'win');
  }

  // ---------- カードさがし ----------
  const ZONES = ['hand', 'field', 'deck', 'logPile'];
  function find(s, uid) {
    for (let pi = 0; pi < 2; pi++) {
      const P = s.players[pi];
      for (const z of ZONES) { const i = P[z].findIndex(c => c.uid === uid); if (i >= 0) return { pi, zone: z, idx: i, card: P[z][i] }; }
      if (P.set && P.set.uid === uid) return { pi, zone: 'set', card: P.set };
      if (P.stage && P.stage.uid === uid) return { pi, zone: 'stage', card: P.stage };
      if (P.channel.uid === uid) return { pi, zone: 'channel', card: P.channel };
    }
    return null;
  }
  function take(s, f) { // カードを今の場所から取り出す
    const P = s.players[f.pi];
    if (f.zone === 'set') P.set = null;
    else if (f.zone === 'stage') P.stage = null;
    else if (f.zone === 'channel') return null;
    else P[f.zone].splice(P[f.zone].findIndex(c => c.uid === f.card.uid), 1);
    return f.card;
  }
  function toLog(s, pi, c) { s.players[pi].logPile.push(reset(c)); }

  // ---------- 自動効果 ----------
  function runScript(s, pi, card, hook) {
    const sc = (G.CARD_SCRIPTS || {})[card.id];
    if (!sc || typeof sc[hook] !== 'function' || s.winner !== null) return;
    const api = {
      state: s, player: pi, card,
      draw: n => { drawCards(s, pi, n); msg(s, s.players[pi].name + ' は効果で ' + n + ' 枚引きました。'); },
      addPower: (uid, n) => { const f = find(s, uid); if (f && f.zone === 'field') f.card.powerMod += n; },
      message: t => msg(s, t)
    };
    try { sc[hook](api); } catch (e) { msg(s, '自動効果でエラー：' + def(card.id).name + '（' + e.message + '）'); }
  }

  // ---------- ターンの流れ ----------
  function startTurn(s) {
    const pi = s.active, P = s.players[pi];
    P.turns++; s.turnNo++; s.setUsed = false; s.phase = 'start';
    msg(s, '― ' + P.name + ' のターン（' + P.turns + '回目） ―', 'turn');
    if (P.turns > 1) {
      const n = P.hand.length < 5 ? 5 - P.hand.length : 1;
      drawCards(s, pi, n);
      msg(s, P.name + ' は ' + n + ' 枚引きました。');
      P.field.forEach(c => { if (c.flags.noUntap) delete c.flags.noUntap; else c.tapped = false; });
      if (P.stage) P.stage.tapped = false;
    }
    if (s.winner === null) s.phase = 'main';
  }
  function hasAction(s) { return !(s.active === s.first && s.players[s.active].turns === 1); }
  function endTurn(s) {
    s.phase = 'end';
    [0, 1].forEach(i => s.players[i].field.forEach(c => { c.powerMod = 0; delete c.flags.noCall; delete c.flags.noBlock; }));
    s.players[s.active].channelWinUsed = false;
    s.active = 1 - s.active;
    startTurn(s);
  }

  // ---------- バトル・カラーコール ----------
  function battle(s, ap, aUid, dUid) {
    const A = s.players[ap], D = s.players[1 - ap];
    const a = A.field.find(c => c.uid === aUid), d = D.field.find(c => c.uid === dUid);
    if (!a || !d) { msg(s, 'ライバーが場をはなれたので、アタックは中止されました。'); return; }
    const pa = power(a), pd = power(d);
    msg(s, 'バトル：' + def(a.id).name + '（' + pa + '） 対 ' + def(d.id).name + '（' + pd + '）', 'battle');
    if (pa >= pd) { D.field.splice(D.field.indexOf(d), 1); toLog(s, 1 - ap, d); }
    if (pd >= pa) { A.field.splice(A.field.indexOf(a), 1); toLog(s, ap, a); }
    if (pa > pd) {
      msg(s, def(a.id).name + ' の勝ち！');
      runScript(s, ap, a, 'onBattleWin');
    } else if (pd > pa) { msg(s, def(d.id).name + ' の勝ち！'); runScript(s, 1 - ap, d, 'onBattleWin'); }
    else msg(s, '同じパワーなので、2枚ともログに置かれました。');
  }
  function blockers(s, pi) { return s.players[pi].field.filter(c => !c.tapped && def(c.id).blocker && !c.flags.noBlock); }

  function revealColor(s, owner, idx, byEffect) {
    const P = s.players[owner], cc = P.colorLine[idx];
    if (!cc) return;
    const wasDown = !cc.faceUp;
    cc.faceUp = true;
    if (wasDown && s.active !== owner) {
      const tr = def(P.channel.id).trigger || [];
      if (tr.includes(cc.color)) return true; // トリガー
    }
    return false;
  }
  function fireTrigger(s, owner, color) {
    const ch = def(s.players[owner].channel.id);
    msg(s, '【トリガー】' + s.players[owner].name + ' の ' + COLOR_NAME[color] + ' が表になりました：' + ch.name + ' の効果を処理してください。', 'trigger');
  }

  // ---------- 行動できる人 ----------
  function canAct(s, p) {
    if (s.winner !== null) return false;
    if (s.phase === 'mulligan') return !s.players[p].mulliganDone;
    if (s.pending) return s.pending.player === p;
    return s.active === p;
  }
  function actor(s) { for (const p of [s.active, 1 - s.active]) if (canAct(s, p)) return p; return s.active; }

  // ---------- 行動 ----------
  function apply(s, p, a) {
    const r = doApply(s, p, a);
    if (r === true || r === undefined) { s.rev++; return { ok: true }; }
    return { ok: false, error: r };
  }
  function doApply(s, p, a) {
    if (s.winner !== null && a.type !== 'noop') return '対戦は終わっています。';
    const P = s.players[p], O = s.players[1 - p];
    if (a.type === 'concede') { win(s, 1 - p, P.name + ' が投了しました'); return; }
    if (a.type === 'manual') return manual(s, p, a);

    if (a.type === 'mulligan') {
      if (s.phase !== 'mulligan' || P.mulliganDone) return '今は手札の確認ではありません。';
      if (a.redraw) {
        const n = P.hand.length; P.deck.push(...P.hand); P.hand = []; shuffle(P.deck); drawCards(s, p, n);
        msg(s, P.name + ' は手札を引き直しました。');
      } else msg(s, P.name + ' はこの手札で始めます。');
      P.mulliganDone = true;
      if (s.players[0].mulliganDone && s.players[1].mulliganDone) { s.active = s.first; startTurn(s); }
      return;
    }
    if (!canAct(s, p)) return '今はあなたの番ではありません。';

    if (s.pending) {
      const pd = s.pending;
      if (pd.type === 'block' && a.type === 'block') {
        s.pending = null;
        if (a.blocker) {
          const b = P.field.find(c => c.uid === a.blocker);
          if (!b || b.tapped || !def(b.id).blocker) { s.pending = pd; return 'そのライバーではブロックできません。'; }
          b.tapped = true;
          msg(s, P.name + ' は ' + def(b.id).name + ' でブロックしました。');
          battle(s, 1 - p, pd.attacker, b.uid);
        } else {
          msg(s, P.name + ' はブロックしませんでした。');
          if (pd.kind === 'attack') battle(s, 1 - p, pd.attacker, pd.target);
          else if (O.field.some(c => c.uid === pd.attacker)) s.pending = { type: 'pickColor', player: 1 - p, attacker: pd.attacker };
          else msg(s, 'ライバーが場をはなれたので、カラーコールは中止されました。');
        }
        return;
      }
      if (pd.type === 'pickColor' && a.type === 'pickColor') {
        const at = P.field.find(c => c.uid === pd.attacker);
        s.pending = null;
        if (!at) { msg(s, 'ライバーが場をはなれたので、カラーコールは中止されました。'); return; }
        const cc = O.colorLine[a.index];
        if (!cc) { s.pending = pd; return 'そのカラーは選べません。'; }
        const trig = revealColor(s, 1 - p, a.index);
        const cols = def(at.id).colors || [];
        if (cols.includes(cc.color)) {
          O.colorLine.splice(a.index, 1); O.niji.push(cc.color);
          msg(s, 'カラーコール成功！ ' + O.name + ' の ' + COLOR_NAME[cc.color] + ' がにじエリアへ（' + O.niji.length + '/7）', 'call');
          if (O.niji.length >= 7) { win(s, p, '7色がそろいました'); return; }
          if (trig) fireTrigger(s, 1 - p, cc.color);
          runScript(s, p, at, 'onCallSuccess');
        } else {
          msg(s, 'カラーコール失敗。' + COLOR_NAME[cc.color] + ' は表のまま残ります。', 'call');
          if (trig) fireTrigger(s, 1 - p, cc.color);
        }
        return;
      }
      return '先に今の問いに答えてください。';
    }

    if (a.type === 'next') {
      if (s.phase === 'main') s.phase = hasAction(s) ? 'action' : 'set';
      else if (s.phase === 'action') s.phase = 'set';
      else if (s.phase === 'set') endTurn(s);
      else return '進められません。';
      return;
    }
    if (a.type === 'endTurn') { if (!['main', 'action', 'set'].includes(s.phase)) return '進められません。'; endTurn(s); return; }

    if (a.type === 'play') {
      if (s.phase !== 'main') return 'カードを出せるのはメインフェイズだけです。';
      let card = P.hand.find(c => c.uid === a.uid), from = 'hand';
      if (!card && P.set && P.set.uid === a.uid) {
        if (P.turns <= P.setTurn) return 'セットしたカードは次の自分のターンから出せます。';
        card = P.set; from = 'set';
      }
      if (!card) return 'そのカードは出せません。';
      const d = def(card.id), lv = d.level || 0, pay = a.pay || [];
      if (pay.length !== lv || new Set(pay).size !== pay.length) return 'ログに置くカードはちょうど ' + lv + ' 枚です。';
      let fromField = 0;
      for (const u of pay) {
        if (u === card.uid) return '出すカード自身は置けません。';
        if (P.field.some(c => c.uid === u)) fromField++;
        else if (!P.hand.some(c => c.uid === u)) return 'ログに置けるのは、手札と自分の場のライバーだけです。';
      }
      if (d.type === 'liver' && P.field.length - fromField >= 5) {
        if (!a.replace || pay.includes(a.replace) || !P.field.some(c => c.uid === a.replace)) return '場が5枚なので、ログに置くライバーを1枚えらんでください。';
      }
      pay.forEach(u => { const f = find(s, u); toLog(s, p, take(s, f)); });
      if (from === 'hand') P.hand.splice(P.hand.indexOf(card), 1); else P.set = null;
      if (d.type === 'liver') {
        if (a.replace && P.field.length >= 5) { const f = find(s, a.replace); toLog(s, p, take(s, f)); }
        P.field.push(reset(card));
        msg(s, P.name + ' は ' + d.name + '（Lv' + lv + '）を登場させました。');
        runScript(s, p, card, 'onEnter');
      } else if (d.type === 'stage') {
        if (P.stage) toLog(s, p, P.stage);
        P.stage = reset(card);
        msg(s, P.name + ' は ステージ ' + d.name + ' を置きました。');
        runScript(s, p, card, 'onEnter');
      } else {
        toLog(s, p, card);
        msg(s, P.name + ' は イベント ' + d.name + ' を出しました。' + ((G.CARD_SCRIPTS || {})[card.id] ? '' : '（効果は手動で処理してください）'));
        runScript(s, p, card, 'onPlay');
      }
      return;
    }

    if (a.type === 'set') {
      if (s.phase !== 'set') return 'セットはセットフェイズにします。';
      if (s.setUsed) return 'セットは1ターンに1回までです。';
      const c = P.hand.find(x => x.uid === a.uid);
      if (!c) return 'そのカードはセットできません。';
      P.hand.splice(P.hand.indexOf(c), 1);
      if (P.set) toLog(s, p, P.set);
      P.set = c; P.setTurn = P.turns; s.setUsed = true;
      msg(s, P.name + ' はカードを1枚セットしました。');
      return;
    }

    if (a.type === 'attack' || a.type === 'call') {
      if (s.phase !== 'action') return 'アタックとカラーコールはアクションフェイズにします。';
      const at = P.field.find(c => c.uid === a.attacker);
      if (!at || at.tapped) return 'タテのライバーを選んでください。';
      if (a.type === 'attack') {
        const tg = O.field.find(c => c.uid === a.target);
        if (!tg || !tg.tapped) return 'アタックできるのは、相手のヨコのライバーだけです。';
        at.tapped = true;
        msg(s, P.name + ' の ' + def(at.id).name + ' が ' + def(tg.id).name + ' にアタック！');
        if (blockers(s, 1 - p).length) s.pending = { type: 'block', player: 1 - p, kind: 'attack', attacker: at.uid, target: tg.uid };
        else battle(s, p, at.uid, tg.uid);
      } else {
        if (at.flags.noCall) return 'このライバーはカラーコールできません。';
        if (!O.colorLine.length) return '相手のカラーラインにカードがありません。';
        at.tapped = true;
        msg(s, P.name + ' の ' + def(at.id).name + ' がカラーコール！');
        if (blockers(s, 1 - p).length) s.pending = { type: 'block', player: 1 - p, kind: 'call', attacker: at.uid };
        else s.pending = { type: 'pickColor', player: p, attacker: at.uid };
      }
      return;
    }
    return 'できない操作です。';
  }

  // ---------- 手動操作（カードの効果を手で処理する） ----------
  const ZONE_NAME = { hand: '手札', field: '場', deck: '山札', logPile: 'ログ', set: 'セット', stage: 'ステージ', deckTop: '山札の上', deckBottom: '山札の下' };
  function manual(s, p, a) {
    const who = s.players[p].name;
    if (a.op === 'draw') { drawCards(s, p, a.n || 1); msg(s, who + '（手動）' + (a.n || 1) + '枚引く'); return; }
    if (a.op === 'shuffle') { shuffle(s.players[p].deck); msg(s, who + '（手動）山札をシャッフル'); return; }
    if (a.op === 'color' || a.op === 'colorDown' || a.op === 'colorToNiji') {
      const O = s.players[a.owner], cc = O.colorLine[a.index];
      if (!cc) return 'そのカラーはありません。';
      if (a.op === 'color') {
        const trig = revealColor(s, a.owner, a.index, true);
        msg(s, who + '（手動）' + O.name + ' のカラーを表に：' + COLOR_NAME[cc.color]);
        if (trig) fireTrigger(s, a.owner, cc.color);
      } else if (a.op === 'colorDown') { cc.faceUp = false; msg(s, who + '（手動）' + O.name + ' のカラーを裏に'); }
      else {
        O.colorLine.splice(a.index, 1); O.niji.push(cc.color);
        msg(s, who + '（手動）' + O.name + ' の ' + COLOR_NAME[cc.color] + ' をにじエリアへ（' + O.niji.length + '/7）');
        if (O.niji.length >= 7) win(s, 1 - a.owner, '7色がそろいました');
      }
      return;
    }
    if (a.op === 'nijiBack') {
      const O = s.players[a.owner], c = O.niji[a.index];
      if (!c) return 'そのカラーはありません。';
      O.niji.splice(a.index, 1); O.colorLine.push({ color: c, faceUp: true });
      msg(s, who + '（手動）' + O.name + ' の ' + COLOR_NAME[c] + ' をカラーラインへもどす');
      return;
    }
    const f = find(s, a.uid);
    if (!f) return 'カードが見つかりません。';
    const name = def(f.card.id).name, owner = s.players[f.pi];
    if (a.op === 'tap') { f.card.tapped = !f.card.tapped; msg(s, who + '（手動）' + name + ' を' + (f.card.tapped ? 'ヨコ' : 'タテ') + 'に'); return; }
    if (a.op === 'power') { if (f.zone !== 'field') return '場のライバーだけです。'; f.card.powerMod += a.delta; msg(s, who + '（手動）' + name + ' のパワー ' + (a.delta > 0 ? '+' : '') + a.delta + '（このターン中）'); return; }
    if (a.op === 'flag') { if (f.zone !== 'field') return '場のライバーだけです。'; f.card.flags[a.flag] = !f.card.flags[a.flag]; msg(s, who + '（手動）' + name + '：' + a.label + (f.card.flags[a.flag] ? ' をつけた' : ' をはずした')); return; }
    if (a.op === 'move') {
      if (f.zone === 'channel') return 'チャンネルは動かせません。';
      const to = a.to;
      if (to === 'field' && owner.field.length >= 5 && f.zone !== 'field') return '場はすでに5枚です。先に1枚ログに置いてください。';
      if (to === 'stage' && def(f.card.id).type !== 'stage') return 'ステージのカードだけ置けます。';
      const c = take(s, f);
      const leavingField = f.zone === 'field';
      if (leavingField || to !== 'field') reset(c);
      if (to === 'deckTop') owner.deck.unshift(c);
      else if (to === 'deckBottom') owner.deck.push(c);
      else if (to === 'set') { if (owner.set) toLog(s, f.pi, owner.set); owner.set = c; owner.setTurn = owner.turns; }
      else if (to === 'stage') { if (owner.stage) toLog(s, f.pi, owner.stage); owner.stage = c; }
      else owner[to].push(c);
      const hidden = (f.zone === 'hand' || f.zone === 'deck') && (to === 'hand' || to === 'deckTop' || to === 'deckBottom' || to === 'set');
      msg(s, who + '（手動）' + (hidden ? 'カード1枚' : name) + '：' + ZONE_NAME[f.zone] + ' → ' + ZONE_NAME[to]);
      if (to === 'field' || to === 'stage') runScript(s, f.pi, c, 'onEnter');
      if (f.zone === 'deck') checkDeckOut(s, f.pi);
      return;
    }
    return 'できない手動操作です。';
  }

  G.Engine = { COLORS, COLOR_NAME, PHASE_NAME, TYPE_NAME, INDEX, def, power, newGame, apply, canAct, actor,
    validateDeck, expandMain, find, hasAction, blockers };
})(window);

/* 対戦画面（ひとり回し・AI対戦・ルーム対戦） */
(function (G) {
  'use strict';
  const E = G.Engine, U = G.UI, esc = U.esc;
  const $app = document.getElementById('app');

  const Game = {
    active: false, mode: null, me: 0, state: null, net: null, decks: null, names: null,
    ui: { sel: null, mode: null }, lastMsg: 0, aiTimer: null
  };

  // ---------- 開始 ----------
  Game.startLocal = function (mode, decks, names, first) {
    Game.mode = mode; Game.me = 0; Game.decks = decks; Game.names = names;
    Game.state = E.newGame({ decks, names, first });
    open();
  };
  function open() {
    Game.active = true; Game.ui = { sel: null, mode: null }; Game.lastMsg = 0;
    location.hash = '#/game';
    document.body.classList.add('in-game');
    $app.onclick = onClick;
    after();
  }
  Game.leave = function () {
    Game.active = false; clearTimeout(Game.aiTimer);
    if (Game.net) { try { Game.net.close(); } catch (e) { } Game.net = null; }
    $app.onclick = null;
  };

  // ---------- ルーム対戦 ----------
  Game.hostRoom = function (deck, name, status) {
    if (Game.net) Game.net.close();
    const code = G.Net.makeCode();
    status('あいことば：<b class="bigcode">' + code + '</b><br>このあいことばをフレンドに伝えて、参加を待ってください。');
    Game.net = G.Net.host(code, {
      onOpen() { status('フレンドがつながりました。準備しています…'); },
      onData(d) {
        if (d.type === 'join') {
          if (d.version !== G.CARD_DATA_VERSION) { Game.net.send({ type: 'error', error: 'カードデータの版がちがいます（ルームを作った人：' + G.CARD_DATA_VERSION + '）。同じ data/cards.js を使ってください。' }); return; }
          const errs = E.validateDeck(d.deck);
          if (errs.length) { Game.net.send({ type: 'error', error: 'デッキが使えません：' + errs[0] }); return; }
          Game.mode = 'host'; Game.me = 0; Game.decks = [deck, d.deck]; Game.names = [name, d.name || 'フレンド'];
          Game.state = E.newGame({ decks: Game.decks, names: Game.names, first: Math.floor(Math.random() * 2) });
          open();
        } else if (d.type === 'action' && Game.active) {
          const r = E.apply(Game.state, 1, d.action);
          if (!r.ok) Game.net.send({ type: 'error', error: r.error });
          after();
        } else if (d.type === 'rematch' && Game.active) rematch();
      },
      onClose() { U.toast('フレンドとの接続が切れました。', 'err'); },
      onError(t) { status('<span class="ng">' + esc(t) + '</span>'); U.toast(t, 'err'); }
    });
  };
  Game.joinRoom = function (code, deck, name, status) {
    if (Game.net) Game.net.close();
    status('ルーム ' + esc(code) + ' につないでいます…');
    Game.net = G.Net.join(code, {
      onOpen() { status('つながりました。ルームを作った人の準備を待っています…'); Game.net.send({ type: 'join', name, deck: { name: deck.name, channel: deck.channel, main: deck.main }, version: G.CARD_DATA_VERSION }); },
      onData(d) {
        if (d.type === 'state') {
          Game.state = d.state;
          if (!Game.active) { Game.mode = 'guest'; Game.me = 1; open(); } else after();
        } else if (d.type === 'error') { U.toast(d.error, 'err'); status('<span class="ng">' + esc(d.error) + '</span>'); }
        else if (d.type === 'full') status('<span class="ng">そのルームはもう2人そろっています。</span>');
      },
      onClose() { U.toast('ルームとの接続が切れました。', 'err'); },
      onError(t) { status('<span class="ng">' + esc(t) + '</span>'); U.toast(t, 'err'); }
    });
  };
  function rematch() {
    const first = Game.mode === 'solo' ? Game.state.first : Math.floor(Math.random() * 2);
    Game.state = E.newGame({ decks: Game.decks, names: Game.names, first });
    Game.ui = { sel: null, mode: null }; Game.lastMsg = 0; after();
  }

  // ---------- 操作を送る ----------
  const viewer = () => Game.mode === 'solo' ? E.actor(Game.state) : Game.me;
  function dispatch(action) {
    const p = viewer();
    Game.ui.mode = null;
    if (Game.mode === 'guest') { Game.net.send({ type: 'action', action }); return; }
    const r = E.apply(Game.state, p, action);
    if (!r.ok) U.toast(r.error, 'err');
    after();
  }
  function after() {
    const s = Game.state;
    if (Game.mode === 'host' && Game.net) Game.net.send({ type: 'state', state: s });
    s.messages.forEach(m => { if (m.n > Game.lastMsg && (m.kind === 'trigger' || m.kind === 'win')) U.toast(m.t, 'trigger'); });
    Game.lastMsg = s.msgSeq;
    if (Game.ui.sel && Game.ui.sel.uid && !E.find(s, Game.ui.sel.uid)) Game.ui.sel = null;
    render();
    if (Game.mode === 'ai' && s.winner === null && E.canAct(s, 1)) { clearTimeout(Game.aiTimer); Game.aiTimer = setTimeout(aiStep, 650); }
  }
  function aiStep() {
    if (!Game.active || Game.mode !== 'ai') return;
    const s = Game.state;
    if (!E.canAct(s, 1)) return;
    const a = G.AI.step(s, 1);
    if (!a) return;
    let r = E.apply(s, 1, a);
    if (!r.ok) {
      if (s.pending && s.pending.type === 'block') r = E.apply(s, 1, { type: 'block', blocker: null });
      else if (s.pending && s.pending.type === 'pickColor') r = E.apply(s, 1, { type: 'pickColor', index: 0 });
      else r = E.apply(s, 1, { type: 'next' });
    }
    after();
  }

  // ---------- 表示 ----------
  function render() {
    if (!Game.active || !location.hash.startsWith('#/game')) return;
    const s = Game.state, v = viewer(), o = 1 - v, ui = Game.ui;
    const hl = highlights(s, v);
    const cls = c => (hl.has(c.uid) ? ' hl' : '') + (c.tapped ? ' tapped' : '') + (ui.sel && ui.sel.uid === c.uid ? ' sel' : '') + (ui.mode && ui.mode.picks && ui.mode.picks.includes(c.uid) ? ' picked' : '') + (ui.mode && (ui.mode.replace === c.uid || ui.mode.target === c.uid) ? ' picked' : '');
    const cardEl = c => U.face(E.def(c.id), c, cls(c));
    const side = (pi, mine) => {
      const P = s.players[pi];
      const colors = P.colorLine.map((cc, i) => {
        const key = pi + ':' + i, sel = ui.sel && ui.sel.color === key, h = hl.has('color:' + key);
        return '<div class="color' + (cc.faceUp ? ' up' : '') + (h ? ' hl' : '') + (sel ? ' sel' : '') + (ui.mode && ui.mode.colorPick === key ? ' picked' : '') + '" data-color="' + key + '"' +
          (cc.faceUp ? ' style="background:' + U.COLOR_CSS[cc.color] + '"' : '') + '>' + (cc.faceUp ? E.COLOR_NAME[cc.color] : '？') + '</div>';
      }).join('');
      const niji = P.niji.map((c, i) => '<div class="nj' + (ui.sel && ui.sel.niji === pi + ':' + i ? ' sel' : '') + '" data-niji="' + pi + ':' + i + '" style="background:' + U.COLOR_CSS[c] + '">' + E.COLOR_NAME[c] + '</div>').join('');
      const setEl = P.set ? (mine ? U.face(E.def(P.set.id), P.set, cls(P.set) + ' setcard') : U.back(cls(P.set), 'data-uid="' + P.set.uid + '"')) : '<div class="slot">セット</div>';
      const info = '<div class="pinfo' + (s.active === pi ? ' turn' : '') + '"><b>' + esc(P.name) + '</b>' + (s.active === pi && s.phase !== 'mulligan' ? ' <span class="tag">ターン中</span>' : '') +
        '<span>手札 ' + P.hand.length + '</span><span>山札 ' + P.deck.length + '</span>' +
        '<button class="mini" data-view="' + pi + ':logPile">ログ ' + P.logPile.length + '</button>' +
        (mine ? '<button class="mini" data-view="' + pi + ':deck">山札を見る</button>' : '') +
        '<span class="nijicount">にじエリア ' + P.niji.length + '/7</span></div>';
      const zones = '<div class="zones"><div class="zcol"><small>チャンネル</small>' + cardEl(P.channel) + '</div>' +
        '<div class="zcol"><small>ステージ</small>' + (P.stage ? cardEl(P.stage) : '<div class="slot">ステージ</div>') + '</div>' +
        '<div class="zcol"><small>セット</small>' + setEl + '</div>' +
        '<div class="zcol grow"><small>カラーライン</small><div class="colorline">' + colors + '</div><small>にじエリア</small><div class="nijiline">' + (niji || '<span class="empty">なし</span>') + '</div></div></div>';
      const field = '<div class="field"><small>場（' + P.field.length + '/5）</small><div class="cards">' + (P.field.map(cardEl).join('') || '<span class="empty">ライバーなし</span>') + '</div></div>';
      const hand = mine ? '<div class="hand"><small>手札</small><div class="cards">' + P.hand.map(cardEl).join('') + '</div></div>'
        : '<div class="hand opp"><div class="cards">' + P.hand.map(c => U.back('', '')).join('') + '</div></div>';
      return '<div class="side ' + (mine ? 'me' : 'opp') + '">' + (mine ? field + zones + hand + info : info + hand + zones + field) + '</div>';
    };
    $app.innerHTML = '<div class="game"><div class="board">' + side(o, false) + '<div class="prompt">' + prompt(s, v) + '</div>' + side(v, true) + '</div>' +
      '<aside class="panel' + (ui.sel || ui.showLog ? ' open' : '') + (ui.showLog ? ' log' : '') + '"><button class="btn small panel-close" data-act="close-panel">とじる ×</button>' + panel(s, v) + '<div class="glog"><h4>できごと</h4>' +
      s.messages.slice(-60).reverse().map(m => '<p class="m ' + m.kind + '">' + esc(m.t) + '</p>').join('') + '</div></aside></div>';
  }

  function highlights(s, v) {
    const h = new Set(), P = s.players[v], O = s.players[1 - v], m = Game.ui.mode;
    if (m && m.type === 'pay') {
      if (m.picks.length < m.need) { P.hand.forEach(c => { if (c.uid !== m.uid) h.add(c.uid); }); P.field.forEach(c => h.add(c.uid)); }
      else if (needReplace(s, v, m)) P.field.forEach(c => { if (!m.picks.includes(c.uid)) h.add(c.uid); });
    } else if (m && m.type === 'attack') O.field.forEach(c => { if (c.tapped) h.add(c.uid); });
    else if (s.pending && s.pending.player === v && s.pending.type === 'block') E.blockers(s, v).forEach(c => h.add(c.uid));
    else if (s.pending && s.pending.player === v && s.pending.type === 'pickColor') O.colorLine.forEach((c, i) => h.add('color:' + (1 - v) + ':' + i));
    return h;
  }
  function needReplace(s, v, m) {
    const P = s.players[v], card = E.find(s, m.uid);
    if (!card || E.def(card.card.id).type !== 'liver') return false;
    const fromField = m.picks.filter(u => P.field.some(c => c.uid === u)).length;
    return P.field.length - fromField >= 5;
  }

  const btn = (act, label, cls, dis) => '<button class="btn ' + (cls || '') + '" data-act="' + act + '"' + (dis ? ' disabled' : '') + '>' + label + '</button>';
  function prompt(s, v) {
    const P = s.players[v], m = Game.ui.mode;
    const who = Game.mode === 'solo' ? '<span class="tag">' + esc(P.name) + ' の操作</span> ' : '';
    if (s.winner !== null) {
      return '<b>' + esc(s.players[s.winner].name) + ' の勝ち！</b> <small>' + esc(s.winReason) + '</small> ' +
        (Game.mode !== 'guest' ? btn('rematch', 'もう一度', 'primary') : '<small>（もう一度はルームを作った人が押します）</small>') + btn('quit', '対戦をやめる');
    }
    const menu = '<span class="menu">' + btn('log', 'できごと', 'small mobile-only') + btn('concede', '投了', 'danger small') + btn('quit', 'やめる', 'small') + '</span>';
    if (s.phase === 'mulligan') {
      if (!P.mulliganDone) return who + '<b>手札を確認してください</b>（' + (s.first === v ? '先攻' : '後攻') + '）' + btn('mull-keep', 'この手札で始める', 'primary') + btn('mull-redraw', '引き直す') + menu;
      return '相手の手札の確認を待っています…' + menu;
    }
    if (!E.canAct(s, v)) return '<span class="wait">相手の操作を待っています…</span>（' + esc(s.players[s.active].name) + '：' + E.PHASE_NAME[s.phase] + 'フェイズ）' + menu;
    if (s.pending && s.pending.type === 'block') {
      const at = E.find(s, s.pending.attacker);
      return who + '<b>相手の' + (at ? esc(E.def(at.card.id).name) : 'ライバー') + 'が' + (s.pending.kind === 'call' ? 'カラーコール' : 'アタック') + 'しました。ブロックしますか？</b>' +
        '<small>光っているブロッカーを押してから「ブロックする」</small>' + btn('block', 'ブロックする', 'primary', !(Game.ui.sel && Game.ui.sel.uid && E.blockers(s, v).some(c => c.uid === Game.ui.sel.uid))) + btn('noblock', 'ブロックしない') + menu;
    }
    if (s.pending && s.pending.type === 'pickColor') {
      return who + '<b>相手のカラーを1枚えらんでください</b>' + btn('pick', 'このカラーにコール', 'primary', !(m && m.colorPick)) + menu;
    }
    if (m && m.type === 'pay') {
      const nr = m.picks.length >= m.need && needReplace(s, v, m);
      const ok = m.picks.length === m.need && (!nr || m.replace);
      return who + (nr ? '<b>場が5枚です。ログに置くライバーを1枚えらぶ</b>' : '<b>ログに置くカードを ' + m.need + ' 枚えらぶ（' + m.picks.length + '/' + m.need + '）</b>') +
        btn('cancel', 'とりけし') + btn('pay', m.need ? '支払ってプレイ' : 'プレイ', 'primary', !ok);
    }
    if (m && m.type === 'attack') return who + '<b>アタックする相手のヨコのライバーをえらぶ</b>' + btn('cancel', 'とりけし') + btn('attack-go', 'アタック！', 'primary', !m.target);
    const label = { main: E.hasAction(s) ? 'メインをおえる' : 'メインをおえる（アクションなし）', action: 'アクションをおえる', set: 'ターンをおえる' }[s.phase];
    const phases = ['main', 'action', 'set'].map(ph => '<span class="ph' + (s.phase === ph ? ' now' : '') + '">' + E.PHASE_NAME[ph] + '</span>').join('›');
    return who + '<span class="phases">' + phases + '</span> <b>何をしますか？</b>' + btn('next', label, 'primary') + (s.phase !== 'set' ? btn('endturn', 'ターン終了', 'small') : '') + menu;
  }

  function panel(s, v) {
    const sel = Game.ui.sel;
    let h = '';
    const free = E.canAct(s, v) && !s.pending && !Game.ui.mode && s.phase !== 'mulligan' && s.winner === null;
    if (sel && sel.uid) {
      const f = E.find(s, sel.uid);
      const hidden = f && f.pi !== v && (f.zone === 'hand' || f.zone === 'deck' || f.zone === 'set');
      if (!f) h += '<p>カードが見つかりません。</p>';
      else if (hidden) h += '<p>裏向きのカードです。</p>';
      else {
        const d = E.def(f.card.id), mine = f.pi === v, P = s.players[v];
        h += U.detail(d) + (f.zone === 'field' && f.card.powerMod ? '<p>いまのパワー：<b>' + E.power(f.card) + '</b></p>' : '');
        const acts = [];
        if (free && mine) {
          const playableSet = f.zone === 'set' && P.turns > P.setTurn;
          if (s.phase === 'main' && (f.zone === 'hand' || playableSet) && d.type !== 'channel') acts.push(btn('play', 'プレイ', 'primary'));
          if (s.phase === 'set' && f.zone === 'hand' && !s.setUsed) acts.push(btn('set', 'セット', 'primary'));
          if (s.phase === 'action' && f.zone === 'field' && !f.card.tapped) {
            acts.push(btn('attack', 'アタック', 'primary', !s.players[1 - v].field.some(c => c.tapped)));
            acts.push(btn('call', 'カラーコール！', 'primary', !!f.card.flags.noCall));
          }
        }
        if (acts.length) h += '<div class="acts">' + acts.join('') + '</div>';
        if (f.zone !== 'channel' && s.winner === null) {
          const mv = (to, l) => f.zone === to ? '' : btn('mv:' + to, l, 'small');
          h += '<details class="manual" open><summary>手動操作（効果の処理用）</summary><div class="acts">' +
            mv('logPile', 'ログへ') + mv('hand', '手札へ') + (d.type === 'liver' ? mv('field', '場へ登場') : '') + (d.type === 'stage' ? mv('stage', 'ステージへ') : '') +
            mv('set', 'セットへ') + btn('mv:deckTop', '山札の上へ', 'small') + btn('mv:deckBottom', '山札の下へ', 'small') +
            (f.zone === 'field' || f.zone === 'stage' ? btn('tap', f.card.tapped ? 'タテにする' : 'ヨコにする', 'small') : '') +
            (f.zone === 'field' ? btn('pw:1000', 'パワー+1000', 'small') + btn('pw:-1000', 'パワー-1000', 'small') +
              btn('fl:noUntap', '次のスタートで起きない', 'small') + btn('fl:noCall', 'カラーコール不可', 'small') + btn('fl:noBlock', 'ブロック不可', 'small') : '') +
            '</div><p class="note">' + (mine ? '' : '相手のカードです。') + '「パワー」「不可」は、このターンの終わりに消えます（起きないは次のスタートで消えます）。</p></details>';
        }
      }
    } else if (sel && sel.color) {
      const [pi, i] = sel.color.split(':').map(Number), cc = s.players[pi].colorLine[i];
      if (cc) h += '<h3>' + esc(s.players[pi].name) + ' のカラーカード</h3><p>' + (cc.faceUp ? '表：' + E.COLOR_NAME[cc.color] : '裏向き') + '</p>' +
        '<details class="manual" open><summary>手動操作（効果の処理用）</summary><div class="acts">' +
        (cc.faceUp ? btn('c:colorDown', '裏にする', 'small') : btn('c:color', '表にする', 'small')) + btn('c:colorToNiji', 'にじエリアへ', 'small') + '</div></details>';
    } else if (sel && sel.niji) {
      const [pi, i] = sel.niji.split(':').map(Number);
      h += '<h3>にじエリアのカラー</h3><p>' + E.COLOR_NAME[s.players[pi].niji[i]] + '</p><div class="acts">' + btn('n:back', 'カラーラインへもどす', 'small') + '</div>';
    } else h += '<p class="note">カードやカラーを押すと、ここに説明とできる操作が出ます。</p>';
    if (s.winner === null) h += '<details class="manual"><summary>自分の山札（手動操作）</summary><div class="acts">' + btn('draw', '1枚引く', 'small') + btn('shuffle', 'シャッフル', 'small') + btn('view-deck', '山札を見る', 'small') + '</div></details>';
    return '<div class="pbody">' + h + '</div>';
  }

  // ---------- クリック ----------
  function onClick(e) {
    const s = Game.state; if (!s) return;
    const v = viewer(), ui = Game.ui, m = ui.mode;
    const t = e.target.closest('[data-act],[data-uid],[data-color],[data-niji],[data-view]');
    if (!t) return;
    if (t.dataset.view) { showList(t.dataset.view); return; }
    if (t.dataset.act) return act(t.dataset.act);
    if (t.dataset.uid) {
      const uid = t.dataset.uid, P = s.players[v];
      if (m && m.type === 'pay') {
        const inHand = P.hand.some(c => c.uid === uid) && uid !== m.uid, inField = P.field.some(c => c.uid === uid);
        if (m.picks.includes(uid)) { m.picks.splice(m.picks.indexOf(uid), 1); m.replace = null; }
        else if (m.picks.length < m.need && (inHand || inField)) m.picks.push(uid);
        else if (m.picks.length >= m.need && inField && needReplace(s, v, m)) m.replace = m.replace === uid ? null : uid;
        render(); return;
      }
      if (m && m.type === 'attack') {
        if (s.players[1 - v].field.some(c => c.uid === uid && c.tapped)) { m.target = uid; render(); return; }
      }
      ui.sel = { uid }; ui.showLog = false; render(); return;
    }
    if (t.dataset.color) {
      const [pi] = t.dataset.color.split(':').map(Number);
      if (s.pending && s.pending.type === 'pickColor' && s.pending.player === v && pi === 1 - v) {
        ui.mode = { type: 'color', colorPick: t.dataset.color }; render(); return;
      }
      ui.sel = { color: t.dataset.color }; render(); return;
    }
    if (t.dataset.niji) { ui.sel = { niji: t.dataset.niji }; render(); }
  }

  function act(a) {
    const s = Game.state, v = viewer(), ui = Game.ui, m = ui.mode, sel = ui.sel;
    const [k, arg] = a.split(':');
    switch (k) {
      case 'mull-keep': return dispatch({ type: 'mulligan', redraw: false });
      case 'mull-redraw': return dispatch({ type: 'mulligan', redraw: true });
      case 'next': ui.sel = null; return dispatch({ type: 'next' });
      case 'endturn': ui.sel = null; return dispatch({ type: 'endTurn' });
      case 'cancel': ui.mode = null; return render();
      case 'close-panel': ui.sel = null; ui.showLog = false; return render();
      case 'log': ui.showLog = !ui.showLog; return render();
      case 'block': return dispatch({ type: 'block', blocker: sel.uid });
      case 'noblock': return dispatch({ type: 'block', blocker: null });
      case 'pick': return dispatch({ type: 'pickColor', index: +m.colorPick.split(':')[1] });
      case 'play': {
        const f = E.find(s, sel.uid), lv = E.def(f.card.id).level || 0;
        ui.mode = { type: 'pay', uid: sel.uid, need: lv, picks: [], replace: null };
        if (lv === 0 && !needReplace(s, v, ui.mode)) return dispatch({ type: 'play', uid: sel.uid, pay: [] });
        ui.sel = null; return render();
      }
      case 'pay': return dispatch({ type: 'play', uid: m.uid, pay: m.picks, replace: m.replace });
      case 'set': return dispatch({ type: 'set', uid: sel.uid });
      case 'attack': ui.mode = { type: 'attack', attacker: sel.uid, target: null }; ui.sel = null; return render();
      case 'attack-go': return dispatch({ type: 'attack', attacker: m.attacker, target: m.target });
      case 'call': return dispatch({ type: 'call', attacker: sel.uid });
      case 'mv': return dispatch({ type: 'manual', op: 'move', uid: sel.uid, to: arg });
      case 'tap': return dispatch({ type: 'manual', op: 'tap', uid: sel.uid });
      case 'pw': return dispatch({ type: 'manual', op: 'power', uid: sel.uid, delta: +arg });
      case 'fl': return dispatch({ type: 'manual', op: 'flag', uid: sel.uid, flag: arg, label: { noUntap: '次のスタートで起きない', noCall: 'カラーコール不可', noBlock: 'ブロック不可' }[arg] });
      case 'c': { const [pi, i] = sel.color.split(':').map(Number); ui.sel = null; return dispatch({ type: 'manual', op: arg, owner: pi, index: i }); }
      case 'n': { const [pi, i] = sel.niji.split(':').map(Number); ui.sel = null; return dispatch({ type: 'manual', op: 'nijiBack', owner: pi, index: i }); }
      case 'draw': return dispatch({ type: 'manual', op: 'draw', n: 1 });
      case 'shuffle': return dispatch({ type: 'manual', op: 'shuffle' });
      case 'view-deck': return showList(v + ':deck');
      case 'concede': if (confirm('投了しますか？')) dispatch({ type: 'concede' }); return;
      case 'rematch': if (Game.mode === 'guest') return; return rematch();
      case 'quit': if (s.winner !== null || confirm('対戦をやめて、準備の画面にもどりますか？')) { Game.leave(); location.hash = '#/play'; } return;
    }
  }

  function showList(key) {
    const s = Game.state, v = viewer(), [pi, zone] = key.split(':');
    const P = s.players[+pi];
    if (zone === 'deck' && +pi !== v) return;
    const list = P[zone];
    U.modal('<h3>' + esc(P.name) + ' の' + (zone === 'deck' ? '山札（上から順）' : 'ログ') + '（' + list.length + '枚）</h3><p class="note">カードを押すと、右の欄で手動操作ができます。</p>' +
      '<div class="grid small" id="listgrid">' + list.map(c => U.face(E.def(c.id), c, '')).join('') + '</div>');
    document.getElementById('listgrid').onclick = e => {
      const el = e.target.closest('[data-uid]'); if (!el) return;
      Game.ui.sel = { uid: el.dataset.uid }; U.closeModal(); render();
    };
  }

  document.addEventListener('keydown', e => { if (e.key === 'Escape' && Game.active) { Game.ui.mode = null; render(); } });
  G.Game = Game;
})(window);

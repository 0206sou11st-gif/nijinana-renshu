/* ページの切り替えと、図鑑・デッキ・対戦の準備・ルールのページ */
(function (G) {
  'use strict';
  const E = G.Engine, U = G.UI, esc = U.esc;
  const $app = document.getElementById('app');
  const CLASSES = [...new Set(G.CARDS.map(c => c.class))];
  const TAGS = [...new Set(G.CARDS.flatMap(c => c.tags || []))];

  function route() {
    if (G.Game && G.Game.active && !location.hash.startsWith('#/game')) G.Game.leave();
    const h = location.hash.replace(/^#/, '') || '/';
    const [path, q] = h.split('?');
    const params = new URLSearchParams(q || '');
    document.body.classList.toggle('in-game', path === '/game');
    if (path !== '/game') $app.onclick = null;
    if (path === '/cards') return pageCards();
    if (path === '/decks') return pageDecks();
    if (path === '/deck') return pageDeckEdit(params.get('id'));
    if (path === '/play') return pagePlay(params.get('mode'));
    if (path === '/rules') return pageRules();
    if (path === '/game') { if (!G.Game.active) location.hash = '#/play'; return; }
    return pageHome();
  }
  window.addEventListener('hashchange', route);

  // ---------- トップ ----------
  function pageHome() {
    $app.innerHTML = '<section class="hero"><p class="badge">ファンメイド・非公式・身内用</p><h1>にじなな 練習ツール</h1>' +
      '<p>カードを調べて、デッキを組んで、ひとり回し・AI対戦・フレンドとのルーム対戦で練習できます。</p></section>' +
      '<div class="menu-grid">' +
      tile('#/cards', 'カード図鑑', '収録カード ' + G.CARDS.length + ' 枚を、色・クラス・種類で絞りこんで見られます。') +
      tile('#/decks', 'デッキ', 'チャンネル1枚とメイン50枚でデッキを組んで保存します。') +
      tile('#/play?mode=solo', 'ひとり回し', '自分と相手の両方を自分で動かして、デッキの回り方を試します。') +
      tile('#/play?mode=ai', 'AI対戦', 'かんたんなAIと対戦します。') +
      tile('#/play?mode=room', 'ルーム対戦', '6文字のあいことばで、フレンドと2人で対戦します。') +
      tile('#/rules', 'ルール', '遊び方のまとめと、このツールでの操作のしかた。') +
      '</div><p class="foot">公式のカード画像・ロゴは使っていません。カードの追加は data/cards.js に書き足します。</p>';
  }
  const tile = (href, t, d) => '<a class="tile" href="' + href + '"><b>' + t + '</b><span>' + d + '</span></a>';

  // ---------- 絞りこみ ----------
  const filt = { q: '', type: '', cls: '', color: '', tag: '', lv: '' };
  function filterBar() {
    const opt = (v, l, cur) => '<option value="' + esc(v) + '"' + (cur === v ? ' selected' : '') + '>' + esc(l) + '</option>';
    return '<div class="filters">' +
      '<input id="f-q" placeholder="名前・効果・番号でさがす" value="' + esc(filt.q) + '">' +
      '<select id="f-type">' + opt('', '種類：すべて', filt.type) + Object.keys(E.TYPE_NAME).map(k => opt(k, E.TYPE_NAME[k], filt.type)).join('') + '</select>' +
      '<select id="f-cls">' + opt('', 'クラス：すべて', filt.cls) + CLASSES.map(k => opt(k, k, filt.cls)).join('') + '</select>' +
      '<select id="f-color">' + opt('', '色：すべて', filt.color) + E.COLORS.map(k => opt(k, E.COLOR_NAME[k], filt.color)).join('') + '</select>' +
      '<select id="f-lv">' + opt('', 'Lv：すべて', filt.lv) + [0, 1, 2, 3, 4, 5].map(k => opt(String(k), 'Lv' + k, filt.lv)).join('') + '</select>' +
      '<select id="f-tag">' + opt('', 'タグ：すべて', filt.tag) + TAGS.map(k => opt(k, k, filt.tag)).join('') + '</select>' +
      '</div>';
  }
  function bindFilters(cb) {
    ['q', 'type', 'cls', 'color', 'lv', 'tag'].forEach(k => {
      const el = document.getElementById('f-' + k);
      el.addEventListener(k === 'q' ? 'input' : 'change', () => { filt[k] = el.value; cb(); });
    });
  }
  function filtered(extra) {
    const q = filt.q.trim().toLowerCase();
    return G.CARDS.filter(c => (!filt.type || c.type === filt.type) && (!filt.cls || c.class === filt.cls) &&
      (!filt.color || (c.colors || c.trigger || []).includes(filt.color)) && (!filt.tag || (c.tags || []).includes(filt.tag)) &&
      (filt.lv === '' || (c.type !== 'channel' && String(c.level || 0) === filt.lv)) &&
      (!q || (c.name + ' ' + c.id + ' ' + (c.text || '') + ' ' + (c.tags || []).join(' ')).toLowerCase().includes(q)) && (!extra || extra(c)));
  }

  // ---------- カード図鑑 ----------
  function pageCards() {
    $app.innerHTML = '<h2>カード図鑑</h2>' + filterBar() + '<p class="count" id="cnt"></p><div class="grid" id="grid"></div>';
    const draw = () => {
      const list = filtered();
      document.getElementById('cnt').textContent = list.length + ' 枚';
      document.getElementById('grid').innerHTML = list.map(c => U.face(c)).join('');
    };
    bindFilters(draw); draw();
    document.getElementById('grid').onclick = e => { const el = e.target.closest('[data-id]'); if (el) U.modal(U.detail(E.def(el.dataset.id))); };
  }

  // ---------- デッキ一覧 ----------
  function pageDecks() {
    const all = U.Decks.all();
    $app.innerHTML = '<h2>デッキ</h2><div class="row"><a class="btn primary" href="#/deck">＋ 新しいデッキ</a>' +
      '<button class="btn" id="imp">デッキコードを読みこむ</button></div>' +
      '<div class="decklist">' + all.map(d => {
        const ch = E.INDEX[d.channel], errs = E.validateDeck(d);
        return '<div class="deckrow"><div><b>' + esc(d.name) + '</b> ' + (d.sample ? '<span class="tag">見本</span>' : '') +
          '<br><small>' + esc(ch ? ch.name + '（' + ch.class + '）' : 'チャンネル未選択') + '・' + U.Decks.count(d) + '枚' +
          (errs.length ? '・<span class="ng">未完成</span>' : '・<span class="ok">対戦で使えます</span>') + '</small></div>' +
          '<div class="row"><a class="btn" href="#/deck?id=' + d.id + '">' + (d.sample ? 'コピーして編集' : '編集') + '</a>' +
          '<button class="btn" data-code="' + d.id + '">コード</button>' +
          (d.sample ? '' : '<button class="btn danger" data-del="' + d.id + '">削除</button>') + '</div></div>';
      }).join('') + '</div>';
    $app.onclick = e => {
      const t = e.target;
      if (t.dataset.del) { const d = U.Decks.get(t.dataset.del); if (confirm('「' + d.name + '」を削除します。もとにもどせません。よろしいですか？')) { U.Decks.remove(d.id); pageDecks(); } }
      if (t.dataset.code) { const d = U.Decks.get(t.dataset.code); U.modal('<h3>デッキコード</h3><p>フレンドに送ると、同じデッキを読みこめます。</p><textarea class="code" readonly>' + U.Decks.toCode(d) + '</textarea>'); }
      if (t.id === 'imp') {
        U.modal('<h3>デッキコードを読みこむ</h3><textarea class="code" id="impc"></textarea><button class="btn primary" id="impgo">読みこむ</button>');
        document.getElementById('impgo').onclick = () => {
          try { const d = U.Decks.fromCode(document.getElementById('impc').value); U.Decks.save(d); U.closeModal(); U.toast('読みこみました：' + d.name); pageDecks(); }
          catch (err) { U.toast('コードが読めませんでした。', 'err'); }
        };
      }
    };
  }

  // ---------- デッキ編集 ----------
  function pageDeckEdit(id) {
    const src = id ? U.Decks.get(id) : null;
    const deck = src ? JSON.parse(JSON.stringify(src)) : { name: '新しいデッキ', channel: '', main: {} };
    if (deck.sample) { delete deck.sample; deck.id = null; deck.name += '（コピー）'; }
    $app.onclick = null;
    $app.innerHTML = '<h2>デッキ編集</h2><div class="builder"><div class="pool"><h3>カード（押すと追加）</h3>' + filterBar() +
      '<div class="grid small" id="pool"></div></div><div class="side"><input id="dname" class="dname" value="' + esc(deck.name) + '">' +
      '<div id="dside"></div><div class="row"><button class="btn primary" id="dsave">保存</button><a class="btn" href="#/decks">もどる</a></div></div></div>';
    const drawPool = () => {
      const ch = E.INDEX[deck.channel];
      document.getElementById('pool').innerHTML = filtered(c => !ch || c.type === 'channel' || c.class === ch.class).map(c => {
        const n = c.type === 'channel' ? (deck.channel === c.id ? 1 : 0) : (deck.main[c.id] || 0);
        return '<div class="poolcard">' + U.face(c) + (n ? '<span class="num">' + n + '</span>' : '') + '<button class="mini" data-info="' + c.id + '">説明</button></div>';
      }).join('');
    };
    const drawSide = () => {
      const ch = E.INDEX[deck.channel], errs = E.validateDeck(deck);
      const ids = Object.keys(deck.main).sort((a, b) => (E.def(a).level || 0) - (E.def(b).level || 0) || a.localeCompare(b));
      document.getElementById('dside').innerHTML =
        '<p><b>チャンネル：</b>' + (ch ? esc(ch.name) + '（' + ch.class + '）' : '<span class="ng">未選択（図鑑からチャンネルを押す）</span>') + '</p>' +
        '<p><b>メイン：</b>' + U.Decks.count(deck) + ' / 50 枚</p>' +
        (errs.length ? '<ul class="errs">' + errs.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p class="ok">このデッキは対戦で使えます。</p>') +
        '<table class="dtable">' + ids.map(i => {
          const c = E.def(i);
          return '<tr><td>Lv' + (c.level || 0) + '</td><td>' + esc(c.name) + '<br><small>' + i + '</small></td><td>' + U.dots(c.colors) + '</td>' +
            '<td class="qty"><button class="mini" data-minus="' + i + '">－</button> ' + deck.main[i] + ' <button class="mini" data-plus="' + i + '">＋</button></td></tr>';
        }).join('') + '</table>';
    };
    const add = id => {
      const c = E.def(id);
      if (c.type === 'channel') { deck.channel = id; drawPool(); drawSide(); return; }
      if ((deck.main[id] || 0) >= 4) { U.toast('同じカード番号は4枚までです。', 'err'); return; }
      if (U.Decks.count(deck) >= 50) { U.toast('メインは50枚までです。', 'err'); return; }
      deck.main[id] = (deck.main[id] || 0) + 1; drawPool(); drawSide();
    };
    bindFilters(drawPool); drawPool(); drawSide();
    document.getElementById('pool').onclick = e => {
      const info = e.target.dataset.info; if (info) { U.modal(U.detail(E.def(info))); return; }
      const el = e.target.closest('[data-id]'); if (el) add(el.dataset.id);
    };
    document.getElementById('dside').onclick = e => {
      const p = e.target.dataset.plus, m = e.target.dataset.minus;
      if (p) add(p);
      if (m) { deck.main[m]--; if (!deck.main[m]) delete deck.main[m]; drawPool(); drawSide(); }
    };
    document.getElementById('dsave').onclick = () => {
      deck.name = document.getElementById('dname').value.trim() || '名前のないデッキ';
      const saved = U.Decks.save(deck); U.toast('保存しました：' + saved.name);
      history.replaceState(null, '', '#/deck?id=' + saved.id);
    };
  }

  // ---------- 対戦の準備 ----------
  function deckSelect(idName, label, pick) {
    const ok = U.Decks.all().filter(d => !E.validateDeck(d).length);
    return '<label class="field">' + label + '<select id="' + idName + '">' + ok.map((d, i) => '<option value="' + d.id + '"' + (i === pick ? ' selected' : '') + '>' + esc(d.name) + '</option>').join('') + '</select></label>';
  }
  function pagePlay(mode) {
    if (!mode) {
      $app.innerHTML = '<h2>対戦</h2><div class="menu-grid">' + tile('#/play?mode=solo', 'ひとり回し', '両方を自分で動かします。') +
        tile('#/play?mode=ai', 'AI対戦', 'AIと対戦します。') + tile('#/play?mode=room', 'ルーム対戦', 'あいことばでフレンドと対戦します。') + '</div>';
      return;
    }
    const nameIn = '<label class="field">自分の名前<input id="pname" value="' + esc(localStorage.getItem('nijinana-renshu-name') || 'プレイヤー') + '"></label>';
    const saveName = () => { const n = document.getElementById('pname').value.trim() || 'プレイヤー'; localStorage.setItem('nijinana-renshu-name', n); return n; };
    const deckOf = sel => U.Decks.get(document.getElementById(sel).value);
    if (mode === 'solo') {
      $app.innerHTML = '<h2>ひとり回し</h2><p>自分（P1）と相手（P2）の両方を動かします。操作する側に画面が自動で切りかわります。</p>' +
        '<div class="form">' + deckSelect('d1', 'P1 のデッキ', 0) + deckSelect('d2', 'P2 のデッキ', 1) +
        '<label class="field">先攻<select id="first"><option value="0">P1</option><option value="1">P2</option></select></label>' +
        '<button class="btn primary" id="go">はじめる</button></div>';
      document.getElementById('go').onclick = () => G.Game.startLocal('solo', [deckOf('d1'), deckOf('d2')], ['P1', 'P2'], +document.getElementById('first').value);
    } else if (mode === 'ai') {
      $app.innerHTML = '<h2>AI対戦</h2><div class="form">' + nameIn + deckSelect('d1', '自分のデッキ', 0) + deckSelect('d2', 'AIのデッキ', 1) +
        '<label class="field">先攻・後攻<select id="first"><option value="0">自分が先攻</option><option value="1">自分が後攻</option><option value="r">ランダム</option></select></label>' +
        '<button class="btn primary" id="go">はじめる</button></div>';
      document.getElementById('go').onclick = () => {
        const f = document.getElementById('first').value;
        G.Game.startLocal('ai', [deckOf('d1'), deckOf('d2')], [saveName(), 'AI'], f === 'r' ? Math.floor(Math.random() * 2) : +f);
      };
    } else if (mode === 'room') {
      $app.innerHTML = '<h2>ルーム対戦</h2><p>2人とも、このツールを開いてインターネットにつないでください。1人が「ルームを作る」、もう1人があいことばを入れて「参加する」を押します。</p>' +
        '<div class="form">' + nameIn + deckSelect('d1', '自分のデッキ', 0) +
        '<div class="row"><button class="btn primary" id="mk">ルームを作る</button></div>' +
        '<div class="row"><input id="code" maxlength="6" placeholder="あいことば（6文字）" class="codein"><button class="btn" id="jn">参加する</button></div>' +
        '<p id="rstat" class="note"></p></div>' + (G.Net.ready() ? '' : '<p class="ng">つなぎ込みの部品を読み込めていません。インターネットにつないで、ページを読みなおしてください。</p>');
      document.getElementById('mk').onclick = () => G.Game.hostRoom(deckOf('d1'), saveName(), t => { document.getElementById('rstat').innerHTML = t; });
      document.getElementById('jn').onclick = () => {
        const c = document.getElementById('code').value.trim().toUpperCase();
        if (c.length !== 6) { U.toast('あいことばは6文字です。', 'err'); return; }
        G.Game.joinRoom(c, deckOf('d1'), saveName(), t => { document.getElementById('rstat').innerHTML = t; });
      };
    }
    if (!U.Decks.all().some(d => !E.validateDeck(d).length)) $app.insertAdjacentHTML('beforeend', '<p class="ng">対戦で使えるデッキがありません。デッキを完成させてください。</p>');
  }

  // ---------- ルール ----------
  function pageRules() {
    const sec = (t, items) => '<section class="rule"><h3>' + t + '</h3><ul>' + items.map(i => '<li>' + i + '</li>').join('') + '</ul></section>';
    $app.innerHTML = '<h2>ルールのまとめ</h2><p class="note">このツールで処理しているきまりのまとめです。くわしくは公式のルールを確かめてください。</p>' +
      sec('勝ち方', ['相手の7色のカラーカードを、すべて相手のにじエリアに送れば勝ち。',
        'どちらかのデッキが0枚になったら、にじエリアの枚数が少ないほうの勝ち。同じなら、0枚になった人の負け。', '投了もできます。']) +
      sec('デッキ', ['チャンネル1枚＋メイン50枚（ライバー・イベント・ステージ）。', '同じカード番号は4枚まで。IRIS ONE はデッキ全体で1枚まで。',
        'メインはチャンネルと同じクラスにそろえる。「限定」のカードはチャンネルのタグが条件。']) +
      sec('準備', ['先攻は5枚、後攻は7枚引く。', '1回だけ、手札を全部もどして同じ枚数を引き直せる。']) +
      sec('ターンの流れ', ['スタート：手札が5枚より少なければ5枚まで、5枚以上なら1枚引く。ヨコのカードをタテにもどす。',
        'メイン：カードを出す。出すには、レベルと同じ枚数を手札か自分の場のライバーからログに置く。',
        'アクション：タテのライバーをヨコにして、アタックかカラーコール。', 'セット：手札を1枚裏向きで置ける（次の自分のターンから出せる）。',
        'エンド：「このターン中」の効果が終わり、相手のターン。',
        '自分の最初のターンは、カードを引かない。先攻の最初のターンはアクションが無い。', '場のライバーは5枚まで。']) +
      sec('アタック・カラーコール', ['アタックできるのは相手のヨコのライバーだけ。パワーが低いほうがログへ。同じなら両方ログへ。',
        'カラーコール：相手のカラーカードを1枚えらぶ。ライバーの色のどれかと同じなら成功で、相手のにじエリアへ。ちがえば表のまま残る。',
        '相手にタテのブロッカーがいると、相手は受け止めてバトルに変えられる。',
        'チャンネルのトリガー：相手のターンに自分の裏のカラーが表になり、その色がトリガーの色なら起こる。']) +
      sec('このツールでの操作', ['カードを押すと、右（せまい画面では下）に説明と、できる操作が出ます。',
        '画面下のボタンで、フェイズを進めたり、問いに答えたりします。Escキーで操作をとりけせます。',
        'カードの効果は、自動になっているもの以外は「手動操作」で処理します（ログへ・手札へ・山札へ・タテ/ヨコ・パワー増減・カラーを表に など）。',
        'ルーム対戦では、手動操作もふくめて相手の画面に同じように反映されます。']);
  }

  route();
})(window);

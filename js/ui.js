/* 画面の共通部品 */
(function (G) {
  'use strict';
  const E = G.Engine;
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COLOR_CSS = { R: '#e5484d', O: '#f2833a', Y: '#f2c94c', G: '#3fb27f', B: '#3e8ef7', I: '#4b4fc4', V: '#9b59d0' };

  function toast(t, kind) {
    const box = document.getElementById('toast');
    const d = document.createElement('div');
    d.className = 'toast ' + (kind || '');
    d.textContent = t;
    box.appendChild(d);
    setTimeout(() => d.remove(), kind === 'trigger' ? 7000 : 3500);
  }
  function modal(html) {
    document.getElementById('modal-body').innerHTML = html;
    document.getElementById('modal').classList.remove('hidden');
  }
  function closeModal() { document.getElementById('modal').classList.add('hidden'); }
  document.addEventListener('click', e => { if (e.target.matches('[data-close]') || e.target.id === 'modal') closeModal(); });

  function dots(colors) {
    return '<span class="dots">' + (colors || []).map(c => '<i style="background:' + COLOR_CSS[c] + '" title="' + E.COLOR_NAME[c] + '"></i>').join('') + '</span>';
  }
  // カードの見た目。c = カードのデータ、inst = 対戦中のカード（なくてもよい）
  function face(c, inst, extra) {
    const pw = c.type === 'liver' ? ((c.power || 0) + (inst ? inst.powerMod : 0)) : null;
    const mod = inst && inst.powerMod ? ' <b class="mod">' + (inst.powerMod > 0 ? '+' : '') + inst.powerMod + '</b>' : '';
    const fl = inst && inst.flags ? Object.keys(inst.flags).filter(k => inst.flags[k]).map(k => ({ noUntap: '起きない', noCall: 'コール不可', noBlock: 'ブロック不可' }[k])).join('・') : '';
    return '<div class="card t-' + c.type + (extra || '') + '"' + (inst ? ' data-uid="' + inst.uid + '"' : ' data-id="' + esc(c.id) + '"') + '>' +
      '<div class="c-top"><span class="lv">' + (c.type === 'channel' ? 'CH' : 'Lv' + (c.level || 0)) + '</span>' +
      (c.irisOne ? '<span class="iris" title="IRIS ONE">◆</span>' : '') + (c.blocker ? '<span class="blk" title="ブロッカー">盾</span>' : '') + '</div>' +
      '<div class="c-name">' + esc(c.name) + '</div>' +
      (c.type === 'channel' ? '<div class="c-sub">トリガー ' + dots(c.trigger) + '</div>' : dots(c.colors)) +
      (pw !== null ? '<div class="c-pow">' + pw + mod + '</div>' : '<div class="c-pow small">' + E.TYPE_NAME[c.type] + '</div>') +
      (fl ? '<div class="c-flag">' + fl + '</div>' : '') +
      '</div>';
  }
  function back(extra, attr) { return '<div class="card back' + (extra || '') + '" ' + (attr || '') + '><span>にじなな</span></div>'; }

  function detail(c) {
    return '<div class="detail"><h3>' + esc(c.name) + ' <small>' + esc(c.id) + '</small></h3>' +
      '<table>' +
      '<tr><th>種類</th><td>' + E.TYPE_NAME[c.type] + '</td></tr>' +
      '<tr><th>クラス</th><td>' + esc(c.class || '') + '</td></tr>' +
      (c.type !== 'channel' ? '<tr><th>レベル</th><td>' + (c.level || 0) + '</td></tr>' : '') +
      (c.type === 'liver' ? '<tr><th>パワー</th><td>' + (c.power || 0) + '</td></tr><tr><th>色</th><td>' + dots(c.colors) + ' ' + (c.colors || []).map(x => E.COLOR_NAME[x]).join('・') + '</td></tr>' : '') +
      (c.type === 'channel' ? '<tr><th>トリガーの色</th><td>' + dots(c.trigger) + ' ' + (c.trigger || []).map(x => E.COLOR_NAME[x]).join('・') + '</td></tr>' : '') +
      '<tr><th>タグ</th><td>' + esc((c.tags || []).join(' ')) + '</td></tr>' +
      (c.limit ? '<tr><th>限定</th><td>' + (c.limit === 'same-tag' ? '同じ#' : esc(c.limit)) + '</td></tr>' : '') +
      (c.irisOne ? '<tr><th>しるし</th><td>IRIS ONE（デッキに1枚まで）</td></tr>' : '') +
      (c.set ? '<tr><th>収録</th><td>' + esc(c.set) + '</td></tr>' : '') +
      '</table>' +
      '<p class="text">' + (c.text ? esc(c.text).replace(/\n/g, '<br>') : '（効果なし）') + '</p>' +
      ((G.CARD_SCRIPTS || {})[c.id] ? '<p class="note">この効果は対戦で自動処理されます。</p>' : (c.text ? '<p class="note">対戦では「手動操作」で処理します。</p>' : '')) +
      '</div>';
  }

  // ---------- デッキの保存（このパソコンのブラウザにのこる） ----------
  const KEY = 'nijinana-renshu-decks';
  const Decks = {
    saved() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } },
    write(list) { localStorage.setItem(KEY, JSON.stringify(list)); },
    all() { return G.SAMPLE_DECKS.map((d, i) => Object.assign({ id: 'sample-' + i, sample: true }, d)).concat(Decks.saved()); },
    get(id) { return Decks.all().find(d => d.id === id); },
    save(d) {
      const list = Decks.saved();
      if (!d.id || String(d.id).startsWith('sample-')) d.id = 'd' + Date.now();
      const i = list.findIndex(x => x.id === d.id);
      if (i >= 0) list[i] = d; else list.push(d);
      Decks.write(list); return d;
    },
    remove(id) { Decks.write(Decks.saved().filter(d => d.id !== id)); },
    toCode(d) { return btoa(unescape(encodeURIComponent(JSON.stringify({ n: d.name, c: d.channel, m: d.main })))); },
    fromCode(code) { const o = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); return { name: o.n, channel: o.c, main: o.m }; },
    count(d) { return Object.values(d.main || {}).reduce((a, b) => a + b, 0); }
  };

  G.UI = { esc, toast, modal, closeModal, dots, face, back, detail, Decks, COLOR_CSS };
})(window);

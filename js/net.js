/* ルーム対戦のつなぎ込み（PeerJS の無料の中継サーバーで、あいことばを使って2台をつなぐ） */
(function (G) {
  'use strict';
  const PREFIX = 'nijinana-renshu-room-';
  const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function makeCode() { let s = ''; for (let i = 0; i < 6; i++) s += CHARS[Math.floor(Math.random() * CHARS.length)]; return s; }

  function ready() { return typeof G.Peer === 'function'; }

  // h = { onOpen(), onData(obj), onClose(), onError(text) }
  function host(code, h) {
    if (!ready()) { h.onError('つなぎ込みの部品を読み込めませんでした。インターネットにつながっているか確かめてください。'); return null; }
    const peer = new G.Peer(PREFIX + code);
    const ctl = { peer, conn: null, send: o => { if (ctl.conn && ctl.conn.open) ctl.conn.send(o); }, close: () => peer.destroy() };
    peer.on('connection', conn => {
      if (ctl.conn && ctl.conn.open) { conn.on('open', () => { conn.send({ type: 'full' }); conn.close(); }); return; }
      ctl.conn = conn;
      conn.on('open', () => h.onOpen());
      conn.on('data', d => h.onData(d));
      conn.on('close', () => h.onClose());
    });
    peer.on('error', e => h.onError(e.type === 'unavailable-id' ? 'このあいことばは使用中です。作り直してください。' : '通信エラー：' + e.type));
    return ctl;
  }
  function join(code, h) {
    if (!ready()) { h.onError('つなぎ込みの部品を読み込めませんでした。インターネットにつながっているか確かめてください。'); return null; }
    const peer = new G.Peer();
    const ctl = { peer, conn: null, send: o => { if (ctl.conn && ctl.conn.open) ctl.conn.send(o); }, close: () => peer.destroy() };
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code.toUpperCase(), { reliable: true });
      ctl.conn = conn;
      conn.on('open', () => h.onOpen());
      conn.on('data', d => h.onData(d));
      conn.on('close', () => h.onClose());
    });
    peer.on('error', e => h.onError(e.type === 'peer-unavailable' ? 'そのあいことばのルームが見つかりません。' : '通信エラー：' + e.type));
    return ctl;
  }
  G.Net = { makeCode, host, join, ready };
})(window);

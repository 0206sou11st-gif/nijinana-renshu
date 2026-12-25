/* AI（かんたんな考え方で動く相手）。効果の文は読まず、パワー・色・レベルで判断する。 */
(function (G) {
  'use strict';
  const E = G.Engine;
  const val = c => { const d = E.def(c.id); return (d.level || 0) * 10000 + (d.power || 0); };

  function step(s, p) {
    const P = s.players[p], O = s.players[1 - p];
    if (s.phase === 'mulligan') {
      const cheap = P.hand.filter(c => (E.def(c.id).level || 0) <= 1 && E.def(c.id).type === 'liver').length;
      return { type: 'mulligan', redraw: cheap === 0 };
    }
    if (s.pending) {
      const pd = s.pending;
      if (pd.type === 'block') {
        const at = O.field.find(c => c.uid === pd.attacker);
        const bl = E.blockers(s, p).sort((a, b) => E.power(b) - E.power(a))[0];
        if (!at || !bl) return { type: 'block', blocker: null };
        if (pd.kind === 'call') return { type: 'block', blocker: bl.uid };
        const tg = P.field.find(c => c.uid === pd.target);
        const save = tg && E.power(tg) <= E.power(at) && E.power(bl) > E.power(at);
        return { type: 'block', blocker: save ? bl.uid : null };
      }
      if (pd.type === 'pickColor') {
        const at = P.field.find(c => c.uid === pd.attacker);
        const cols = at ? (E.def(at.id).colors || []) : [];
        const line = O.colorLine;
        let i = line.findIndex(c => c.faceUp && cols.includes(c.color));
        if (i < 0) { const down = line.map((c, k) => c.faceUp ? -1 : k).filter(k => k >= 0); i = down.length ? down[Math.floor(Math.random() * down.length)] : 0; }
        return { type: 'pickColor', index: i };
      }
    }
    if (s.phase === 'main') {
      const src = P.hand.slice();
      if (P.set && P.turns > P.setTurn) src.push(P.set);
      const canUse = c => { const d = E.def(c.id); return d.type === 'liver' || (d.type === 'event' && (G.CARD_SCRIPTS || {})[c.id]); };
      const cands = src.filter(canUse).sort((a, b) => val(b) - val(a));
      for (const c of cands) {
        const d = E.def(c.id), lv = d.level || 0;
        const payers = P.hand.filter(x => x.uid !== c.uid).sort((a, b) => val(a) - val(b));
        if (payers.length < lv) continue;
        let replace = null;
        if (d.type === 'liver' && P.field.length >= 5) {
          const weak = P.field.slice().sort((a, b) => E.power(a) - E.power(b))[0];
          if (E.power(weak) >= (d.power || 0)) continue;
          replace = weak.uid;
        }
        return { type: 'play', uid: c.uid, pay: payers.slice(0, lv).map(x => x.uid), replace };
      }
      return { type: 'next' };
    }
    if (s.phase === 'action') {
      const mine = P.field.filter(c => !c.tapped).sort((a, b) => E.power(b) - E.power(a));
      for (const m of mine) {
        const targets = O.field.filter(c => c.tapped && E.power(c) < E.power(m)).sort((a, b) => E.power(b) - E.power(a));
        if (targets.length && Math.random() < 0.5) return { type: 'attack', attacker: m.uid, target: targets[0].uid };
        if (!m.flags.noCall && O.colorLine.length) return { type: 'call', attacker: m.uid };
        if (targets.length) return { type: 'attack', attacker: m.uid, target: targets[0].uid };
      }
      return { type: 'next' };
    }
    if (s.phase === 'set') {
      if (!s.setUsed && P.hand.length && !P.set) {
        const big = P.hand.slice().sort((a, b) => val(b) - val(a))[0];
        return { type: 'set', uid: big.uid };
      }
      return { type: 'next' };
    }
    return null;
  }
  G.AI = { step };
})(window);

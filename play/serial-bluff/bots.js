// Opponents for Serial Bluff.
// SerialBluffBots.decide(state, rng, style) returns {type: "bid", q, d} or {type: "call"}, where
// state = {players, digits, me, hand, bids: [{player, q, d}], standing: {player, q, d} | null, scores, past}.
// The same interface as the stronger bot being built separately, so it can replace these later.
window.SerialBluffBots = (() => {
  "use strict";

  // lean: how much a bid on a digit makes the bot think the bidder holds that digit (each bid multiplies the
  //       chance of the bidder holding k copies by 1 + lean * k).
  // bias: added to the value of raising when deciding whether to call (positive = calls later).
  // open: how much of the expected count from the other hands the opening bid claims.
  // bluff: how often it bids a digit it doesn't hold, to mislead.
  const STYLES = {
    quant: { lean: 1.5, bias: 0.0, open: 0.9, bluff: 0.05 },
    bluffer: { lean: 0.8, bias: 0.18, open: 1.3, bluff: 0.3 },
    rock: { lean: 1.5, bias: -0.12, open: 0.7, bluff: 0.0 },
    mimic: { lean: 2.4, bias: 0.05, open: 0.9, bluff: 0.08 },
  };

  const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
  const binPmf = (n, p) => Array.from({ length: n + 1 }, (_, k) => choose(n, k) * p ** k * (1 - p) ** (n - k));
  const conv = (a, b) => {
    const out = new Array(a.length + b.length - 1).fill(0);
    for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) out[i + j] += a[i] * b[j];
    return out;
  };

  // Chance that at least q copies of digit d are on the table, given my hand and what each other player has bid
  // this round. lean = 0 gives the plain binomial from my hand alone.
  function pAtLeast(state, q, d, lean) {
    const own = state.hand.filter((x) => x === d).length;
    const need = q - own;
    if (need <= 0) return 1;
    let dist = [1];
    for (let j = 0; j < state.players; j++) {
      if (j === state.me) continue;
      let pj = binPmf(state.digits, 0.1);
      if (lean > 0) {
        for (const b of state.bids) {
          if (b.player === j && b.d === d) pj = pj.map((v, k) => v * (1 + lean * k));
        }
        const s = pj.reduce((a, b) => a + b, 0);
        pj = pj.map((v) => v / s);
      }
      dist = conv(dist, pj);
    }
    let p = 0;
    for (let t = need; t < dist.length; t++) p += dist[t];
    return Math.min(1, p);
  }

  function decide(state, rng = Math.random, style = "quant") {
    const st = STYLES[style] || STYLES.quant;
    const total = state.players * state.digits;
    const own = new Array(10).fill(0);
    state.hand.forEach((x) => { own[x] += 1; });
    const others = (state.players - 1) * state.digits;
    const s = state.standing;

    if (!s) {
      // Open on the digit I hold most of (or, now and then, one I don't hold), claiming part of what the
      // other hands should add.
      const most = Math.max(...own);
      let pool = [...own.keys()].filter((d) => own[d] === most);
      const absent = [...own.keys()].filter((d) => own[d] === 0);
      if (absent.length && rng() < st.bluff) pool = absent;
      const d = pool[Math.floor(rng() * pool.length)];
      const q = Math.max(1, Math.min(total, Math.floor(own[d] + st.open * others * 0.1)));
      return { type: "bid", q, d };
    }

    const pTrue = pAtLeast(state, s.q, s.d, st.lean);
    const cands = [];
    for (let d = 0; d <= 9; d++) {
      const q0 = d > s.d ? s.q : s.q + 1;
      for (const q of [q0, q0 + 1]) {
        if (q > total) continue;
        let p = pAtLeast(state, q, d, st.lean);
        if (style === "mimic" && d === s.d) p = Math.min(1, p + 0.05); // follows the table
        cands.push({ q, d, p });
      }
    }
    if (!cands.length) return { type: "call" };
    cands.sort((a, b) => b.p - a.p || a.q - b.q || own[b.d] - own[a.d]);
    let pick = cands[0];
    if (rng() < st.bluff) {
      const alt = cands.filter((c) => c.p > 0.3 && own[c.d] === 0);
      if (alt.length) pick = alt[Math.floor(rng() * alt.length)];
    }
    // Calling wins a chip with probability 1 - pTrue. A raise only matters if someone calls it, which is
    // likelier the shakier it is: value it at (1 - p)(2p - 1).
    const evCall = 1 - 2 * pTrue;
    const evRaise = (1 - pick.p) * (2 * pick.p - 1) + st.bias;
    if (evCall > evRaise || pTrue < 0.12) return { type: "call" };
    return { type: "bid", q: pick.q, d: pick.d };
  }

  return { decide, pAtLeast, styles: Object.keys(STYLES) };
})();

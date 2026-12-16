// Hostile Takeover: the opponents. Each thinks every so often (faster up the ladder), scores every move and
// every deployment one ply deep (what it wins, what it leaves hanging, whether its CEO is exposed, what it
// threatens), adds noise, and plays the best. It knows the clocks: a piece still settling cannot recapture yet.
// Everyone here is made up.
(function (root) {
  "use strict";
  const C = root.ArcadeCore, H = root.HostileSim;

  const LEVELS = [
    { key: "chair", name: "Chairman Fogg", title: "Board chair, asleep", line: "Has not been awake for a board meeting since the merger.",
      lose: "He woke up just long enough to fire you.",
      think: 2.4, react: 1.3, window: 99, noise: 230, blunder: 0.22, kingCare: 0.55, drops: false, settle: 1.0, wake: 6,
      face: { skin: 0.18, hair: "receding", hairTone: 0.88, top: "suit", tie: true, age: 0.94, glasses: "round", jaw: 0.4, brows: 0.82 } },
    { key: "consultant", name: "Gideon Thrupp", title: "Strategy consultant", line: "Bills by the hour. Moves in L-shapes.",
      lose: "The consultant recommended your removal. It took one knight and a slide deck.",
      think: 1.6, react: 0.9, window: 99, noise: 150, blunder: 0.1, kingCare: 0.8, drops: false, settle: 1.0, knightLove: 60,
      face: { skin: 0.3, hair: "slick", hairTone: 0.25, top: "blazer", tie: false, age: 0.35, glasses: "thick", mouth: 0.7 } },
    { key: "pe", name: "Marisol Vance", title: "Private-equity partner", line: "Buys companies. Sells the furniture.",
      lose: "She bought your company and sold your desk.",
      think: 1.1, react: 0.6, window: 1.2, noise: 90, blunder: 0.05, kingCare: 0.95, drops: true, settle: 0.9,
      face: { skin: 0.45, hair: "bob", hairTone: 0.1, top: "suit", tie: false, age: 0.45, earring: true, brows: 0.6 } },
    { key: "activist", name: "Bram Holloway", title: "Activist investor", line: "Has a slide deck about your CEO. It is 300 slides long.",
      lose: "Slide 214 was about you. So was slide 215.",
      think: 0.78, react: 0.45, window: 0.8, noise: 55, blunder: 0.02, kingCare: 1, drops: true, settle: 0.8, aggro: 1.8,
      face: { skin: 0.22, hair: "short", hairTone: 0.55, top: "sweater", tie: false, age: 0.6, beard: "full", jaw: 0.7 } },
    { key: "algo", name: "QX-9", title: "High-frequency algorithm", line: "Settles in microseconds. Has never taken a lunch break.",
      lose: "Outtraded by something that has never slept.",
      think: 0.5, react: 0.32, window: 0.5, noise: 35, blunder: 0.01, kingCare: 1, drops: true, settle: 0.65, algo: true,
      face: { skin: 0.5, hair: "buzz", hairTone: 0.05, top: "turtleneck", tie: false, age: 0.1, headset: true, glasses: "square" } },
  ];

  // What a piece stands to lose where it is: nothing, the difference to the cheapest attacker, or all of it.
  function hanging(G, p, sq, side, W) {
    const att = H.attackers(G, sq, 1 - side, W);
    if (!att.length) return 0;
    if (p.type === "k") return H.VAL.k;
    let minA = Infinity;
    for (const a of att) minA = Math.min(minA, H.VAL[a.type]);
    return H.attackers(G, sq, side, 99).length ? Math.max(0, H.VAL[p.type] - minA) : H.VAL[p.type];
  }
  function threats(G, p, side, P) {
    let s = 0;
    for (const e of G.pieces) {
      if (!e.alive || e.side === side || !H.attacks(G, p, e.sq)) continue;
      if (e.type === "k") s += 160 * (P.aggro || 1);
      else if (H.VAL[e.type] > H.VAL[p.type] || !H.attackers(G, e.sq, 1 - side, 99).length) s += H.VAL[e.type] * 0.12;
    }
    return s;
  }
  const kingExposed = (G, side, W) => { const k = H.kingOf(G, side); return !!k && H.attackers(G, k.sq, 1 - side, W).length > 0; };

  function evalMove(G, side, from, to, P) {
    const B = G.board, p = B[from], v = B[to];
    if (v && v.type === "k") return 1e7;
    const W = P.window, WK = P.think + 0.4;
    let s = 0;
    const exposedBefore = kingExposed(G, side, WK);
    const hangBefore = hanging(G, p, from, side, W);
    const oldType = p.type;
    B[from] = null; B[to] = p; p.sq = to;
    if (v) { v.alive = false; s += H.VAL[v.type]; }
    if (p.type === "p" && H.rowOf(to) === H.lastRow(side)) { p.type = "q"; s += 700; }
    s += hangBefore * 0.9 - hanging(G, p, to, side, W) * 0.95;
    if (kingExposed(G, side, WK)) s -= 6000 * P.kingCare;
    s += threats(G, p, side, P);
    if (oldType === "p") s += (side === 0 ? 6 - H.rowOf(to) : H.rowOf(to) - 1) * 6;
    if ((oldType === "n" || oldType === "b") && H.rowOf(from) === (side === 0 ? 7 : 0)) s += 25;
    if (oldType === "k" && !exposedBefore) s -= 35;                     // the CEO stays in the office unless chased
    if (oldType === "n" && P.knightLove) s += P.knightLove;
    p.type = oldType; p.sq = from; B[from] = p; B[to] = v;
    if (v) v.alive = true;
    return s;
  }
  function evalDrop(G, side, idx, to, P) {
    const it = G.reserve[side][idx];
    const fake = { id: -1, side, type: it.type, sq: to, cd: G.settle[side], cdMax: 1, alive: true };
    G.board[to] = fake; G.pieces.push(fake);
    let s = 30 - hanging(G, fake, to, side, P.window) * 0.95 + threats(G, fake, side, P);
    if (kingExposed(G, side, P.think + 0.4)) s -= 6000 * P.kingCare;
    G.pieces.pop(); G.board[to] = null;
    return s;
  }

  function choose(G, side, P, rng) {
    const cands = [];
    for (const p of G.pieces) {
      if (!p.alive || p.side !== side || p.cd > 0) continue;
      for (const to of H.movesFrom(G, p.sq)) cands.push({ from: p.sq, to, s: 0 });
    }
    if (P.drops) {
      const seen = new Set();
      G.reserve[side].forEach((it, idx) => {
        if (it.ready > 0 || seen.has(it.type)) return;
        seen.add(it.type);
        for (let s = 0; s < 64; s++) if (H.canDrop(G, side, idx, s)) cands.push({ drop: idx, to: s, s: 0 });
      });
    }
    if (!cands.length) return null;
    if (P.blunder && rng.next() < P.blunder) return rng.pick(cands);
    let best = null;
    for (const m of cands) {
      m.s = (m.drop !== undefined ? evalDrop(G, side, m.drop, m.to, P) : evalMove(G, side, m.from, m.to, P)) + rng.gauss() * P.noise;
      if (!best || m.s > best.s) best = m;
    }
    return best.s > -40 ? best : null;
  }

  // A player for `side`. Returns think(dt), which moves when its own clock says so.
  function make(G, side, P, seed) {
    const rng = C.rng((seed >>> 0) || 1);
    let wait = P.wake !== undefined ? P.wake : P.think * rng.range(0.5, 1.0);
    let alarmed = false;
    const think = (dt) => {
      if (G.over) return null;
      wait -= dt;
      const threatened = kingExposed(G, side, P.window);
      if (threatened && !alarmed) { alarmed = true; if (rng.next() < P.kingCare) wait = Math.min(wait, P.react * rng.range(0.8, 1.2)); }
      if (!threatened) alarmed = false;
      if (wait > 0) return null;
      wait = P.think * rng.range(0.8, 1.25);
      const m = choose(G, side, P, rng);
      if (!m) return null;
      if (m.drop !== undefined) H.drop(G, side, m.drop, m.to); else H.move(G, side, m.from, m.to);
      return m;
    };
    think.nudge = (t) => { wait = Math.min(wait, t); };
    return think;
  }

  // Stand-ins for a person in the playtests and the attract mode.
  const PLAYERS = {
    beginner: { think: 1.4, react: 0.9, window: 99, noise: 150, blunder: 0.1, kingCare: 0.75, drops: false },
    decent: { think: 0.9, react: 0.6, window: 0.9, noise: 75, blunder: 0.04, kingCare: 0.92, drops: true, aggro: 1.2 },
    strong: { think: 0.65, react: 0.45, window: 0.7, noise: 45, blunder: 0.02, kingCare: 0.97, drops: true, aggro: 1.4 },
  };

  root.HostileBot = { LEVELS, PLAYERS, make, choose, evalMove };
})(typeof globalThis !== "undefined" ? globalThis : this);

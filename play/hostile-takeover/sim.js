// Hostile Takeover: real-time chess with no turns, as rules and data with no drawing, so bots can play it headless.
// Any piece may move at any time; after it moves it settles for a moment and cannot move again until it has.
// A captured piece is acquired: after integrating for a few seconds its new owner may deploy it on an empty
// square of their own half. Taking the CEO (the king) ends the deal. At the market close, the bigger book wins.
(function (root) {
  "use strict";
  const VAL = { p: 100, n: 300, b: 300, r: 500, q: 900, k: 5000 };      // deal value, $M
  const MAT = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const ROLE = { p: "Intern", n: "Consultant", b: "Compliance", r: "Auditor", q: "Activist", k: "CEO" };
  const BLURB = {
    p: "Interns: one square forward, two on day one. Reach the far side and they IPO as an activist.",
    n: "Consultants move in L-shapes. Nobody knows why.",
    b: "Compliance never goes straight.",
    r: "The auditor goes straight down the line.",
    q: "The activist goes anywhere it likes.",
    k: "The CEO. Lose him and the deal is off.",
  };
  const INTEGRATE = 3.0;
  const CLOSE = 180;
  const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]], ALL = DIAG.concat(ORTH);
  const sqOf = (r, c) => r * 8 + c, rowOf = (s) => s >> 3, colOf = (s) => s & 7;
  const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const dirOf = (side) => (side === 0 ? -1 : 1);                       // side 0 (you) plays up the screen
  const lastRow = (side) => (side === 0 ? 0 : 7);
  const inHalf = (side, s) => (side === 0 ? rowOf(s) >= 4 : rowOf(s) <= 3);

  const emit = (G, type, o) => { o.type = type; G.events.push(o); };
  function put(G, side, type, sq, cd) {
    const p = { id: G.nextId++, side, type, sq, cd: cd || 0, cdMax: Math.max(cd || 0, 0.001), promoted: false, alive: true };
    G.board[sq] = p; G.pieces.push(p);
    return p;
  }
  function create(opts = {}) {
    const G = {
      board: new Array(64).fill(null), pieces: [], reserve: [[], []], clock: opts.close || CLOSE, t: 0,
      over: false, winner: -1, reason: "", events: [], settle: [opts.settleW || 1.0, opts.settleB || 1.0],
      last: [null, null], nextId: 1, stats: [0, 1].map(() => ({ caps: 0, value: 0, drops: 0, moves: 0, best: 0, lost: 0 })),
    };
    const back = ["r", "n", "b", "q", "k", "b", "n", "r"];
    for (let c = 0; c < 8; c++) {
      put(G, 1, back[c], sqOf(0, c)); put(G, 1, "p", sqOf(1, c));
      put(G, 0, "p", sqOf(6, c)); put(G, 0, back[c], sqOf(7, c));
    }
    return G;
  }

  // Squares the piece on s could move to, ignoring its clock.
  function movesFrom(G, s, out = []) {
    const p = G.board[s];
    if (!p) return out;
    const r = rowOf(s), c = colOf(s), side = p.side;
    const add = (rr, cc, mode) => {          // mode 0: move or capture, 1: move only, 2: capture only
      if (!on(rr, cc)) return false;
      const t = sqOf(rr, cc), q = G.board[t];
      if (q && q.side === side) return false;
      if (mode === 1 && q) return false;
      if (mode === 2 && !q) return false;
      out.push(t);
      return !q;
    };
    switch (p.type) {
      case "p": {
        const d = dirOf(side), start = side === 0 ? 6 : 1;
        if (add(r + d, c, 1) && r === start) add(r + 2 * d, c, 1);
        add(r + d, c - 1, 2); add(r + d, c + 1, 2);
        break;
      }
      case "n": for (const [dr, dc] of KN) add(r + dr, c + dc, 0); break;
      case "k": for (const [dr, dc] of KG) add(r + dr, c + dc, 0); break;
      default: {
        const dirs = p.type === "b" ? DIAG : p.type === "r" ? ORTH : ALL;
        for (const [dr, dc] of dirs) { let rr = r + dr, cc = c + dc; while (add(rr, cc, 0)) { rr += dr; cc += dc; } }
      }
    }
    return out;
  }
  // Does piece p (where it stands) attack square t?
  function attacks(G, p, t) {
    const r = rowOf(p.sq), c = colOf(p.sq), dr = rowOf(t) - r, dc = colOf(t) - c, ar = Math.abs(dr), ac = Math.abs(dc);
    switch (p.type) {
      case "p": return dr === dirOf(p.side) && ac === 1;
      case "n": return (ar === 2 && ac === 1) || (ar === 1 && ac === 2);
      case "k": return Math.max(ar, ac) === 1;
      default: {
        const diag = ar === ac && ar !== 0, orth = (dr === 0) !== (dc === 0);
        if (p.type === "b" ? !diag : p.type === "r" ? !orth : !(diag || orth)) return false;
        const sr = Math.sign(dr), sc = Math.sign(dc);
        let rr = r + sr, cc = c + sc;
        while (rr !== r + dr || cc !== c + dc) { if (G.board[sqOf(rr, cc)]) return false; rr += sr; cc += sc; }
        return true;
      }
    }
  }
  // Pieces of `side` attacking t whose clock clears within `window` seconds.
  function attackers(G, t, side, window = Infinity, out = []) {
    for (const p of G.pieces) if (p.alive && p.side === side && p.cd <= window && p.sq !== t && attacks(G, p, t)) out.push(p);
    return out;
  }
  const kingOf = (G, side) => G.pieces.find((p) => p.alive && p.side === side && p.type === "k") || null;
  function material(G, side) {
    let m = 0;
    for (const p of G.pieces) if (p.alive && p.side === side) m += MAT[p.type];
    for (const it of G.reserve[side]) m += MAT[it.type];
    return m;
  }

  function end(G, winner, reason) {
    if (G.over) return;
    G.over = true; G.winner = winner; G.reason = reason;
    emit(G, "over", { winner, reason });
  }
  function canMove(G, side, from, to) {
    if (G.over) return false;
    const p = G.board[from];
    if (!p || p.side !== side || p.cd > 0) return false;
    return movesFrom(G, from).includes(to);
  }
  function move(G, side, from, to) {
    if (!canMove(G, side, from, to)) return false;
    const p = G.board[from], v = G.board[to];
    G.board[from] = null;
    if (v) {
      v.alive = false;
      if (v.type !== "k") G.reserve[side].push({ type: v.promoted ? "p" : v.type, ready: INTEGRATE, id: v.id });
      const st = G.stats[side];
      st.caps++; st.value += VAL[v.type]; st.best = Math.max(st.best, VAL[v.type]);
      G.stats[1 - side].lost++;
    }
    G.board[to] = p; p.sq = to;
    p.cd = p.cdMax = G.settle[side];
    G.last[side] = { from, to, t: G.t };
    G.stats[side].moves++;
    let promo = false;
    if (p.type === "p" && rowOf(to) === lastRow(side)) { p.type = "q"; p.promoted = true; promo = true; }
    emit(G, "move", { side, p, from, to, cap: v || null, promo });
    if (v && v.type === "k") end(G, side, "ceo");
    return true;
  }
  function canDrop(G, side, idx, to) {
    if (G.over) return false;
    const it = G.reserve[side][idx];
    if (!it || it.ready > 0 || G.board[to] || !inHalf(side, to)) return false;
    if (it.type === "p" && (rowOf(to) === 0 || rowOf(to) === 7)) return false;
    return true;
  }
  function drop(G, side, idx, to) {
    if (!canDrop(G, side, idx, to)) return false;
    const it = G.reserve[side].splice(idx, 1)[0];
    const p = put(G, side, it.type, to, G.settle[side]);
    G.stats[side].drops++;
    G.last[side] = { from: -1, to, t: G.t };
    emit(G, "drop", { side, p, to });
    return true;
  }
  function step(G, dt) {
    if (G.over) return;
    G.t += dt; G.clock -= dt;
    for (const p of G.pieces) if (p.alive && p.cd > 0) p.cd = Math.max(0, p.cd - dt);
    for (let side = 0; side < 2; side++) for (const it of G.reserve[side]) {
      if (it.ready > 0) { it.ready -= dt; if (it.ready <= 0) { it.ready = 0; emit(G, "ready", { side, it }); } }
    }
    if (G.clock <= 0) {
      G.clock = 0;
      const m0 = material(G, 0), m1 = material(G, 1);
      end(G, m0 > m1 ? 0 : m1 > m0 ? 1 : -1, "close");
    }
  }

  root.HostileSim = {
    create, movesFrom, attacks, attackers, canMove, move, canDrop, drop, step, material, kingOf, inHalf,
    VAL, MAT, ROLE, BLURB, INTEGRATE, CLOSE, sqOf, rowOf, colOf, lastRow, dirOf,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);

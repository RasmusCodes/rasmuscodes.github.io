// Tightening: the match, with no drawing, so the same code runs in the page and headless in the bot playtests.
// Twelve funds short each other inside a ring of cheap money that shrinks every time the central bank hikes.
// Every fund and every person in it is made up.
(function (root) {
  "use strict";
  const C = root.ArcadeCore;
  const { clamp, lerp } = C;

  const MAP = 2000;
  const START_CAP = 100;                               // $M
  const SPEED = 240, ACCEL = 2600;
  const DASH_V = 800, DASH_T = 0.16, DASH_CD = 1.4;
  const DART_V = 1000, DART_LIFE = 0.6, DART_DMG = 8, FIRE_CD = 0.25, ALGO_CD = 0.1;
  const LEV_T = 9, ALGO_T = 6, HEDGE_HITS = 3, BAILOUT = 40;
  const FIRESALE_N = 4;

  // The ring of cheap money: its radius, how long it holds, how long it then takes to shrink, and the policy rate.
  const STAGES = [
    { r: 1350, hold: 18, shrink: 10, rate: 0.25 },
    { r: 980, hold: 16, shrink: 9, rate: 1.0 },
    { r: 700, hold: 14, shrink: 8, rate: 2.25 },
    { r: 480, hold: 12, shrink: 7, rate: 3.5 },
    { r: 300, hold: 11, shrink: 6, rate: 4.75 },
    { r: 150, hold: 9, shrink: 5, rate: 6.0 },
    { r: 0, hold: 1e9, shrink: 0, rate: 8.0 },          // no cheap money left: everyone pays
  ];
  // Interest outside the ring, $M a second: a flat fee plus the rate on your capital (it is a game: per second).
  const drainOf = (rate, cap) => 2 + Math.max(0, cap) * rate * 0.025;
  const dartDmg = (cap) => Math.max(DART_DMG, cap * 0.06);   // shorting a big fund moves big money
  const radiusOf = (cap) => 13 + 4.2 * Math.sqrt(Math.max(0, cap) / 100);

  // The funds. skill: aim, reactions, dodging. aggr: how far it will go for a fight. range: the distance it likes.
  // caution: how readily it runs when low. Names and faces are invented.
  const PLAYER = { name: "You", tag: "YOU", human: true, color: "#ffb547",
    face: { skin: 0.34, hair: "short", hairTone: 0.22, top: "hoodie", tie: false, age: 0.16, jaw: 0.5, brows: 0.45, mouth: 0.6, head: 0.5 } };
  const ROSTER = [
    { name: "Gutfeel Capital", tag: "GUT", color: "#5fa8ff", skill: 0.42, pers: { aggr: 0.9, range: 260, caution: 0.1 },
      face: { skin: 0.25, hair: "slick", hairTone: 0.1, top: "suit", tie: true, age: 0.5, jaw: 0.72, brows: 0.7 } },
    { name: "Vibes Macro", tag: "VIBE", color: "#42d77d", skill: 0.36, pers: { aggr: 0.5, range: 360, caution: 0.5 },
      face: { skin: 0.55, hair: "mop", hairTone: 0.15, top: "turtleneck", tie: false, age: 0.3, glasses: "round" } },
    { name: "Diamond Hands II", tag: "DMND", color: "#c792ea", skill: 0.3, pers: { aggr: 0.75, range: 280, caution: 0 },
      face: { skin: 0.15, hair: "buzz", hairTone: 0.4, top: "tee", tie: false, age: 0.2, cap: true, beard: "stubble" } },
    { name: "Lambo Long/Short", tag: "LMBO", color: "#2ec4b6", skill: 0.5, pers: { aggr: 0.8, range: 300, caution: 0.2 },
      face: { skin: 0.4, hair: "slick", hairTone: 0.05, top: "blazer", tie: false, age: 0.25, earring: true, mouth: 0.7 } },
    { name: "Theta Gang LP", tag: "THTA", color: "#ff8fab", skill: 0.6, pers: { aggr: 0.3, range: 420, caution: 0.8 },
      face: { skin: 0.7, hair: "curly", hairTone: 0.1, top: "sweater", tie: false, age: 0.35, glasses: "thick" } },
    { name: "Exit Liquidity Partners", tag: "EXIT", color: "#a3be8c", skill: 0.66, pers: { aggr: 0.45, range: 380, caution: 0.6 },
      face: { skin: 0.2, hair: "bald", hairTone: 0.6, top: "suit", tie: true, age: 0.66, beard: "full" } },
    { name: "Alpha Decay LLC", tag: "DCAY", color: "#8ecae6", skill: 0.26, pers: { aggr: 0.3, range: 400, caution: 0.7 },
      face: { skin: 0.3, hair: "receding", hairTone: 0.7, top: "vest", tie: false, age: 0.82, glasses: "square" } },
    { name: "Dart Monkey AM", tag: "MNKY", color: "#b5e48c", skill: 0.32, pers: { aggr: 0.7, range: 330, caution: 0.35 },
      face: { skin: 0.5, hair: "bun", hairTone: 0.2, top: "blazer", tie: false, age: 0.3, earring: true } },
    { name: "Contrarian Contrarian", tag: "CNTR", color: "#cdb4db", skill: 0.55, pers: { aggr: 0.5, range: 350, caution: 0.5, contra: true },
      face: { skin: 0.1, hair: "long", hairTone: 0.35, top: "turtleneck", tie: false, age: 0.45, glasses: "round" } },
    { name: "Leverage & Sons", tag: "LEV", color: "#9aa5ff", skill: 0.58, pers: { aggr: 0.7, range: 300, caution: 0.3, greedy: true },
      face: { skin: 0.35, hair: "side", hairTone: 0.5, top: "suit", tie: true, age: 0.72, beard: "mustache" } },
    { name: "Hold My Beer Partners", tag: "BEER", color: "#e0e0e0", skill: 0.48, pers: { aggr: 1, range: 220, caution: 0 },
      face: { skin: 0.6, hair: "ponytail", hairTone: 0.1, top: "hoodie", tie: false, age: 0.25, headset: true } },
    { name: "Index Hugger Fund", tag: "HUG", color: "#ffd6a5", skill: 0.38, pers: { aggr: 0.2, range: 450, caution: 0.9 },
      face: { skin: 0.45, hair: "bob", hairTone: 0.3, top: "sweater", tie: false, age: 0.55, glasses: "square" } },
  ];
  const ITEM_KINDS = ["lev", "lev", "hedge", "hedge", "bail", "algo"];
  const IDLE = { mx: 0, my: 0, aim: null, fire: false, dash: false };

  // ------------------------------------------------------------ geometry
  function pushOut(f, o) {
    const nx = clamp(f.x, o.x, o.x + o.w), ny = clamp(f.y, o.y, o.y + o.h);
    const dx = f.x - nx, dy = f.y - ny, d2 = dx * dx + dy * dy;
    if (d2 >= f.r * f.r) return;
    if (d2 > 1e-9) {
      const d = Math.sqrt(d2), k = (f.r - d) / d, ux = dx / d, uy = dy / d;
      f.x += dx * k; f.y += dy * k;
      const vn = f.vx * ux + f.vy * uy;
      if (vn < 0) { f.vx -= vn * ux; f.vy -= vn * uy; }
    } else {                                          // centre inside: leave by the shortest side
      const l = f.x - o.x, r = o.x + o.w - f.x, t = f.y - o.y, b = o.y + o.h - f.y, m = Math.min(l, r, t, b);
      if (m === l) f.x = o.x - f.r; else if (m === r) f.x = o.x + o.w + f.r; else if (m === t) f.y = o.y - f.r; else f.y = o.y + o.h + f.r;
    }
  }
  // Does the segment a→b cross the rectangle grown by e? (slab test)
  function segHits(ax, ay, bx, by, o, e) {
    const x0 = o.x - e, x1 = o.x + o.w + e, y0 = o.y - e, y1 = o.y + o.h + e;
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dy = by - ay;
    if (Math.abs(dx) < 1e-9) { if (ax < x0 || ax > x1) return false; }
    else { let ta = (x0 - ax) / dx, tb = (x1 - ax) / dx; if (ta > tb) { const s = ta; ta = tb; tb = s; } if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return false; }
    if (Math.abs(dy) < 1e-9) { if (ay < y0 || ay > y1) return false; }
    else { let ta = (y0 - ay) / dy, tb = (y1 - ay) / dy; if (ta > tb) { const s = ta; ta = tb; tb = s; } if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return false; }
    return true;
  }

  // ------------------------------------------------------------ the match
  function create(seed, opts = {}) {
    const rng = C.rng((seed * 7919 + 17) >>> 0);
    const fx = C.rng((seed * 104729 + 3) >>> 0);       // spread and other noise, apart from the layout
    const G = {
      seed, MAP, STAGES, t: 0, pre: opts.pre === undefined ? 7 : opts.pre, started: false, over: false,
      funds: [], darts: [], items: [], cash: [], obstacles: [], events: [],
      alive: 0, human: null, dummy: null, ring: null, winner: null, humanBias: opts.humanBias || 0,
      nextItemT: 12, dartId: 1,
    };
    const emit = (type, o) => { o.type = type; G.events.push(o); };
    const obs = G.obstacles;

    // desks, server racks and pillars, never touching
    for (let tries = 0; tries < 500 && obs.length < 36; tries++) {
      const kind = rng.pick(["desk", "desk", "desk", "rack", "pillar"]);
      let w, h;
      if (kind === "desk") { w = rng.range(110, 200); h = rng.range(38, 56); if (rng.chance(0.45)) { const s = w; w = h; h = s; } }
      else if (kind === "rack") { w = rng.range(40, 56); h = rng.range(90, 150); if (rng.chance(0.4)) { const s = w; w = h; h = s; } }
      else { w = h = rng.range(44, 60); }
      const x = rng.range(140, MAP - 140 - w), y = rng.range(140, MAP - 140 - h), m = 85;
      if (obs.some((o) => x < o.x + o.w + m && x + w + m > o.x && y < o.y + o.h + m && y + h + m > o.y)) continue;
      obs.push({ x, y, w, h, kind, v: rng.next() });
    }
    const clearOf = (x, y, r) => {
      if (x < r || y < r || x > MAP - r || y > MAP - r) return false;
      for (const o of obs) { const nx = clamp(x, o.x, o.x + o.w), ny = clamp(y, o.y, o.y + o.h); if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return false; }
      return true;
    };
    const spotIn = (cx, cy, rad, r, avoid, minD, minR = 0) => {
      for (let i = 0; i < 300; i++) {
        const a = rng.range(0, Math.PI * 2), d = minR + Math.sqrt(rng.next()) * (rad - minR);
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
        if (!clearOf(x, y, r)) continue;
        if (avoid && avoid.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < minD * minD)) continue;
        return { x, y };
      }
      return null;
    };
    G.clearOf = clearOf;
    G.los = (ax, ay, bx, by) => { for (const o of obs) if (segHits(ax, ay, bx, by, o, 0)) return false; return true; };
    G.clearPath = (x, y, a, len, r) => {
      const bx = x + Math.cos(a) * len, by = y + Math.sin(a) * len;
      if (bx < r || by < r || bx > MAP - r || by > MAP - r) return false;
      for (const o of obs) if (segHits(x, y, bx, by, o, r)) return false;
      return true;
    };

    // twelve spawns, spread out
    const spawns = [];
    for (let minD = 480; spawns.length < 12 && minD > 150; minD -= 40) {
      while (spawns.length < 12) { const s = spotIn(MAP / 2, MAP / 2, 880, 40, spawns, minD); if (!s) break; spawns.push(s); }
    }
    while (spawns.length < 12) spawns.push(spotIn(MAP / 2, MAP / 2, 950, 30, null, 0) || { x: MAP / 2, y: MAP / 2 });
    rng.shuffle(spawns);

    const rivals = rng.shuffle(ROSTER.slice());
    const entries = opts.demo ? rivals.slice(0, 12) : [PLAYER].concat(rivals.slice(0, 11));
    entries.forEach((e, i) => {
      const s = spawns[i];
      G.funds.push({
        id: i, name: e.name, tag: e.tag, color: e.color, face: e.face, human: !!e.human,
        skill: e.skill === undefined ? 0.5 : e.skill, pers: e.pers || { aggr: 0.6, range: 320, caution: 0.4 },
        x: s.x, y: s.y, vx: 0, vy: 0, r: radiusOf(START_CAP), cap: START_CAP, peak: START_CAP,
        alive: true, place: 0, by: -1, outAt: 0, aim: rng.range(-Math.PI, Math.PI),
        fireCD: 0, dashCD: 0, dashT: 0, dvx: 0, dvy: 0, lev: 0, algo: 0, hedge: 0, hurtT: 0, outside: false,
        shots: 0, hits: 0, kills: 0, dealt: 0, taken: 0, bought: 0, dashes: 0, moved: 0, lastHitBy: -1, lastHitT: -99,
        think: null,
      });
    });
    G.alive = G.funds.length;
    G.human = G.funds.find((f) => f.human) || null;
    if (opts.brain) for (const f of G.funds) if (!f.human || opts.autoHuman !== undefined) f.think = opts.brain(G, f, f.human ? opts.autoHuman : undefined);

    // pickups: one near every spawn, a few more about
    const addItem = (p, kind) => { if (p) G.items.push({ x: p.x, y: p.y, kind, t: 0 }); };
    for (const s of spawns) addItem(spotIn(s.x, s.y, 230, 18, G.items.concat(spawns), 110, 120), rng.pick(["lev", "hedge", "algo"]));
    for (let i = 0; i < 6; i++) addItem(spotIn(MAP / 2, MAP / 2, 900, 18, G.items.concat(spawns), 160), rng.pick(ITEM_KINDS));

    // a practice target next to you before the bell
    if (G.human && opts.tutorial !== false && G.pre > 0) {
      const p = spotIn(G.human.x, G.human.y, 230, 26, G.items, 50, 150);
      if (p) G.dummy = { x: p.x, y: p.y, r: 19, cap: 24, max: 24, alive: true, hurtT: 0 };
    }

    // the ring
    const pickNext = (cx, cy, r, nr) => {
      for (let i = 0; i < 80; i++) {
        const a = rng.range(0, Math.PI * 2), d = rng.next() * Math.max(0, r - nr) * 0.8;
        const x = clamp(cx + Math.cos(a) * d, 220, MAP - 220), y = clamp(cy + Math.sin(a) * d, 220, MAP - 220);
        if ((x - cx) ** 2 + (y - cy) ** 2 > (r - nr) ** 2) continue;
        if (nr < 200 && !clearOf(x, y, 70)) continue;
        return { x, y };
      }
      return { x: cx, y: cy };
    };
    {
      const cx = MAP / 2 + rng.range(-60, 60), cy = MAP / 2 + rng.range(-60, 60);
      const n = pickNext(cx, cy, STAGES[0].r, STAGES[1].r);
      G.ring = { stage: 0, phase: "hold", left: STAGES[0].hold, total: STAGES[0].hold, cx, cy, r: STAGES[0].r,
        ncx: n.x, ncy: n.y, nr: STAGES[1].r, sx: cx, sy: cy, sr: STAGES[0].r, rate: STAGES[0].rate };
    }
    const ringStep = (dt) => {
      const R = G.ring;
      R.left -= dt;
      if (R.phase === "shrink") {
        const k = C.smooth(clamp(1 - R.left / R.total, 0, 1));
        R.cx = lerp(R.sx, R.ncx, k); R.cy = lerp(R.sy, R.ncy, k); R.r = lerp(R.sr, R.nr, k);
      }
      if (R.left > 0) return;
      if (R.phase === "hold") {
        const nxt = STAGES[R.stage + 1];
        if (!nxt) { R.left = 1e9; return; }
        R.phase = "shrink"; R.left = R.total = STAGES[R.stage].shrink;
        R.sx = R.cx; R.sy = R.cy; R.sr = R.r;
        const bp = Math.round((nxt.rate - R.rate) * 100);
        R.rate = nxt.rate;
        emit("fomc", { stage: R.stage + 1, rate: R.rate, bp, last: R.stage + 2 >= STAGES.length });
      } else {
        R.stage++; R.cx = R.ncx; R.cy = R.ncy; R.r = R.nr;
        const nn = STAGES[R.stage + 1];
        if (nn) { const p = pickNext(R.cx, R.cy, R.r, nn.r); R.ncx = p.x; R.ncy = p.y; R.nr = nn.r; }
        R.phase = "hold"; R.left = R.total = STAGES[R.stage].hold;
        emit("ring", { stage: R.stage });
      }
    };

    // ------------------------------------------------------------ hits, blow-ups, pickups
    const eliminate = (f, by) => {
      if (!f.alive) return;
      f.alive = false; f.cap = 0; f.place = G.alive; G.alive--; f.by = by ? by.id : -1; f.outAt = G.t;
      if (by) by.kills++;
      const val = Math.max(3, Math.round(f.peak * 0.05));
      for (let k = 0; k < FIRESALE_N; k++) {                  // the fire sale
        const a = (k / FIRESALE_N) * Math.PI * 2 + fx.range(-0.4, 0.4), dd = fx.range(18, 46);
        let x = f.x + Math.cos(a) * dd, y = f.y + Math.sin(a) * dd;
        if (!clearOf(x, y, 8)) { x = f.x; y = f.y; }
        G.cash.push({ x, y, v: val, t: 0 });
      }
      emit("blowup", { f, by, x: f.x, y: f.y });
      if (G.alive <= 1 && !G.over) {
        const w = G.funds.find((q) => q.alive);
        if (w) { w.place = 1; G.winner = w; }
        G.over = true;
        emit("over", { winner: w || null });
      }
    };
    const hit = (d, f) => {
      const s = G.funds[d.o];
      if (!G.started) { emit("closed", { f, x: d.x, y: d.y }); return; }
      if (f.hedge > 0) { f.hedge--; emit("hedged", { f, s, x: d.x, y: d.y, left: f.hedge }); return; }
      const dmg = dartDmg(f.cap) * d.mult * (f.lev > 0 ? 2 : 1), amt = Math.min(dmg, f.cap);
      f.cap -= amt; f.taken += amt; f.hurtT = 0.18; f.lastHitBy = s.id; f.lastHitT = G.t;
      if (s.alive) { s.cap += amt; if (s.cap > s.peak) s.peak = s.cap; }
      s.hits++; s.dealt += amt;
      emit("hit", { f, s, amt, x: d.x, y: d.y, lev: d.mult > 1 || f.lev > 0 });
      if (f.cap <= 1e-6) eliminate(f, s);
    };
    const take = (f, it) => {
      if (it.kind === "lev") f.lev = LEV_T;
      else if (it.kind === "algo") f.algo = ALGO_T;
      else if (it.kind === "hedge") f.hedge = HEDGE_HITS;
      else if (it.kind === "bail") { f.cap += BAILOUT; if (f.cap > f.peak) f.peak = f.cap; }
      emit("pickup", { f, kind: it.kind, x: it.x, y: it.y });
    };

    // ------------------------------------------------------------ one fund's move and shot
    const moveFund = (f, inp, dt) => {
      let mx = inp.mx || 0, my = inp.my || 0;
      const m = Math.hypot(mx, my);
      if (m > 1) { mx /= m; my /= m; }
      if (inp.aim !== null && inp.aim !== undefined) f.aim = inp.aim;
      if (inp.dash && f.dashCD <= 0 && f.dashT <= 0) {
        let dx = mx, dy = my;
        if (Math.hypot(dx, dy) < 0.2) { dx = Math.cos(f.aim); dy = Math.sin(f.aim); }
        const dm = Math.hypot(dx, dy) || 1;
        f.dvx = (dx / dm) * DASH_V; f.dvy = (dy / dm) * DASH_V; f.dashT = DASH_T; f.dashCD = DASH_CD; f.dashes++;
        emit("dash", { f });
      }
      if (f.dashT > 0) {
        f.vx = f.dvx; f.vy = f.dvy; f.dashT -= dt;
        if (f.dashT <= 0) { f.vx *= 0.35; f.vy *= 0.35; }
      } else {
        const tx = mx * SPEED, ty = my * SPEED, dvx = tx - f.vx, dvy = ty - f.vy, dv = Math.hypot(dvx, dvy), step = ACCEL * dt;
        if (dv <= step) { f.vx = tx; f.vy = ty; } else { f.vx += (dvx / dv) * step; f.vy += (dvy / dv) * step; }
      }
      const ox = f.x, oy = f.y;
      f.x += f.vx * dt; f.y += f.vy * dt;
      for (const o of obs) pushOut(f, o);
      f.x = clamp(f.x, f.r, MAP - f.r); f.y = clamp(f.y, f.r, MAP - f.r);
      f.moved += Math.hypot(f.x - ox, f.y - oy);
      if (inp.fire && f.fireCD <= 0) {
        f.fireCD = f.algo > 0 ? ALGO_CD : FIRE_CD;
        const a = f.aim + (fx.next() - 0.5) * 0.04, ux = Math.cos(a), uy = Math.sin(a);
        G.darts.push({ id: G.dartId++, o: f.id, x: f.x + ux * (f.r + 3), y: f.y + uy * (f.r + 3),
          vx: ux * DART_V + f.vx * 0.2, vy: uy * DART_V + f.vy * 0.2, life: DART_LIFE, mult: f.lev > 0 ? 2 : 1, skip: -1 });
        f.shots++;
        emit("shot", { f, x: f.x, y: f.y, a });
      }
    };
    const dartStep = (dt) => {
      const D = G.darts;
      for (let i = D.length - 1; i >= 0; i--) {
        const d = D[i];
        d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt;
        let dead = d.life <= 0 || d.x < 0 || d.y < 0 || d.x > MAP || d.y > MAP;
        if (!dead) for (const o of obs) if (d.x > o.x && d.x < o.x + o.w && d.y > o.y && d.y < o.y + o.h) { dead = true; emit("thunk", { x: d.x, y: d.y, o: d.o }); break; }
        const Dm = G.dummy;
        if (!dead && Dm && Dm.alive && G.human && d.o === G.human.id && (Dm.x - d.x) ** 2 + (Dm.y - d.y) ** 2 < (Dm.r + 3) ** 2) {
          dead = true; Dm.cap -= DART_DMG; Dm.hurtT = 0.18; G.human.hits++;
          emit("dummy", { x: d.x, y: d.y, left: Dm.cap });
          if (Dm.cap <= 0) {
            Dm.alive = false;
            for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.5; G.cash.push({ x: Dm.x + Math.cos(a) * 26, y: Dm.y + Math.sin(a) * 26, v: 2, t: 0 }); }
            emit("dummy-pop", { x: Dm.x, y: Dm.y });
          }
        }
        if (!dead) for (const f of G.funds) {
          if (!f.alive || f.id === d.o || f.id === d.skip) continue;
          const rr = f.r + 3;
          if ((f.x - d.x) ** 2 + (f.y - d.y) ** 2 > rr * rr) continue;
          if (f.dashT > 0) { d.skip = f.id; emit("dodge", { f, x: d.x, y: d.y, o: d.o }); continue; }
          dead = true; hit(d, f); break;
        }
        if (dead) D.splice(i, 1);
      }
    };

    // ------------------------------------------------------------ the step
    G.step = (dt, hin) => {
      if (!G.started) {
        G.pre -= dt;
        if (G.pre <= 0) { G.started = true; G.pre = 0; if (G.dummy) G.dummy.alive = false; emit("bell", {}); }
      } else if (!G.over) {
        G.t += dt;
        ringStep(dt);
        G.nextItemT -= dt;
        if (G.nextItemT <= 0) {
          G.nextItemT = 12;
          const R = G.ring;
          for (let k = 0; k < 2 && G.items.length < 18; k++) addItem(spotIn(R.ncx, R.ncy, R.nr * 0.85, 18, G.items, 90), rng.pick(ITEM_KINDS));
        }
      }
      for (const f of G.funds) {
        if (!f.alive) continue;
        let inp = IDLE;
        if (f.human && hin) inp = hin;
        else if (f.think && (G.started || (f.human && !hin))) inp = f.think(dt) || IDLE;
        if (!G.started && !f.human) inp = IDLE;           // the others wait for the bell
        moveFund(f, inp, dt);
        if (f.fireCD > 0) f.fireCD -= dt;
        if (f.dashCD > 0) f.dashCD -= dt;
        if (f.lev > 0) f.lev -= dt;
        if (f.algo > 0) f.algo -= dt;
        if (f.hurtT > 0) f.hurtT -= dt;
      }
      // funds shove each other apart
      const F = G.funds;
      for (let i = 0; i < F.length; i++) {
        const a = F[i]; if (!a.alive) continue;
        for (let j = i + 1; j < F.length; j++) {
          const b = F[j]; if (!b.alive) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = a.r + b.r;
          if (d2 >= min * min || d2 < 1e-6) continue;
          const d = Math.sqrt(d2), push = (min - d) / 2, ux = dx / d, uy = dy / d;
          a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
        }
      }
      dartStep(dt);
      // pickups and fire sales
      for (const f of F) {
        if (!f.alive) continue;
        for (let i = G.items.length - 1; i >= 0; i--) {
          const it = G.items[i];
          if ((it.x - f.x) ** 2 + (it.y - f.y) ** 2 < (f.r + 14) ** 2) { G.items.splice(i, 1); take(f, it); }
        }
        for (let i = G.cash.length - 1; i >= 0; i--) {
          const c = G.cash[i];
          if (c.t < 0.35) continue;                         // let it land first
          if ((c.x - f.x) ** 2 + (c.y - f.y) ** 2 < (f.r + 10) ** 2) {
            G.cash.splice(i, 1);
            f.cap += c.v; f.bought += c.v; if (f.cap > f.peak) f.peak = f.cap;
            emit("cash", { f, v: c.v, x: c.x, y: c.y });
          }
        }
      }
      for (const it of G.items) it.t += dt;
      for (const c of G.cash) c.t += dt;
      // interest outside the ring
      if (G.started && !G.over) {
        const R = G.ring;
        for (const f of F) {
          if (!f.alive) continue;
          f.outside = (f.x - R.cx) ** 2 + (f.y - R.cy) ** 2 > R.r * R.r;
          if (f.outside) { f.cap -= drainOf(R.rate, f.cap) * dt; if (f.cap <= 0) eliminate(f, null); }
        }
      }
      for (const f of F) if (f.alive) f.r = C.approach(f.r, radiusOf(f.cap), 24 * dt);
      if (G.dummy && G.dummy.hurtT > 0) G.dummy.hurtT -= dt;
    };
    G.aliveFunds = () => G.funds.filter((f) => f.alive);
    return G;
  }

  root.TighteningSim = { create, MAP, STAGES, START_CAP, SPEED, DASH_CD, DASH_T, DART_V, DART_LIFE, DART_DMG, LEV_T, ALGO_T, HEDGE_HITS, BAILOUT, ROSTER, PLAYER, radiusOf, drainOf, dartDmg, segHits };
})(typeof globalThis !== "undefined" ? globalThis : this);

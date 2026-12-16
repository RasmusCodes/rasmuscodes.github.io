// Buy the Dip: the simulation. A runner on a live price chart where every candle is a platform. No DOM here,
// so the same code runs the game, the attract-mode demo behind the title card and the headless playtests.
// World units: x to the right, y DOWN (screen style), one candle slot = 44 units. Needs ../arcade/core.js.
(function (root) {
  "use strict";
  const { rng, clamp, approach, lerp } = root.ArcadeCore;

  const SLOT = 44, BODY_L = 6, BODY_R = 38;            // a candle body spans x0+6 .. x0+38
  const PW = 20, PH = 34;                              // player box (x = centre, y = feet)
  const RUN = 250, ACC_G = 2100, ACC_A = 1400, DEC_G = 2600, DEC_A = 350;
  const JUMP = 760, G_UP = 1350, G_DOWN = 2300, VMAX = 1100;
  const COYOTE = 0.09, BUFFER = 0.13, STEP_ASSIST = 12;
  const CAT_BOUNCE = 1080, BEAR_BOUNCE = 640, BULL_SPEED = 345, RIDE_TIME = 3.4;
  const MAXLAG = 900;
  const START_CASH = 10000;

  // How high can a jump rise over k empty slots? (held jump at a fraction of top speed; feet-to-top)
  const riseLimit = (k, f) => {
    const vx = RUN * 0.86;
    const apexT = JUMP / G_UP, apexH = JUMP * JUMP / (2 * G_UP);
    if (k <= 0) return apexH * f;
    const d = k * SLOT + (SLOT - (BODY_R - BODY_L)) + 6;
    const t = d / vx;
    const hgt = t <= apexT ? apexH : apexH - 0.5 * G_DOWN * (t - apexT) * (t - apexT);
    return hgt * f;
  };

  // Regime lengths are in candles; the runner crosses about five and a half candles a second.
  const REGIMES = {
    calm:   { len: [55, 75],  up: 0.55, hUp: [4, 26],  hDn: [4, 22],   gap: 0.05, gapLen: [1, 1], shares: 0.36 },
    bubble: { len: [80, 110], up: 0.74, hUp: [24, 88], hDn: [6, 30],   gap: 0.08, gapLen: [1, 2], shares: 0.42 },
    crash:  { len: [70, 95],  up: 0.22, hUp: [8, 40],  hDn: [30, 125], gap: 0.15, gapLen: [1, 3], shares: 0.3 },
    chop:   { len: [65, 85],  up: 0.5,  hUp: [14, 66], hDn: [14, 66],  gap: 0.17, gapLen: [1, 2], shares: 0.45 },
  };
  const FULL = 1300;   // candles until the terrain reaches full difficulty (about four minutes)
  const CYCLE = ["calm", "bubble", "crash", "chop", "bubble", "crash", "calm", "chop", "crash", "bubble"];

  function create(seed, opts = {}) {
    const R = rng(seed || 1);
    const W = {
      seed, t: 0, R,
      cs: [], base: 0,                 // candles: cs[i - base]
      p: { x: 3 * SLOT + 22, y: 0, vx: 0, vy: 0, onGround: true, ground: null, coyote: 0, buf: 0, inv: 0, stun: 0, ride: null, dead: false, cause: "", face: 1, runT: 0, airT: 0, landT: 0 },
      clerk: { x: -620, y: 0, v: 60, ring: 0 },
      cash: START_CASH, lev: 1, levCount: 0, levTimer: 0, maxLev: 1,
      day: 0, maxDay: 0,
      stats: { shares: 0, dips: 0, bulls: 0, hits: 0, bounces: 0, cats: 0 },
      items: [], bears: [], bulls: [], knives: [], cats: [], hints: [],
      events: [],
      regime: "calm", regimeLeft: 0, cycle: 0, level: 0,
      gen: null, knifeT: 2, bullT: 0,
      tutorial: opts.tutorial !== false,
      over: false,
    };
    const ev = (type, o = {}) => { o.type = type; W.events.push(o); return o; };
    W.candle = (i) => (i >= W.base && i < W.base + W.cs.length ? W.cs[i - W.base] : null);

    // ------------------------------------------------------------ terrain
    const g = { i: 0, close: 0, lastTop: 0, gapRun: 0, level: 0, crashDepth: 0, crashLow: 0, since: 0 };
    W.gen = g;
    const pushCandle = (c) => { c.i = g.i++; c.x0 = c.i * SLOT; W.cs.push(c); return c; };
    const gapSlot = () => { pushCandle({ gap: true }); g.gapRun++; };
    const body = (open, close, o = {}) => {
      const green = close <= open;                     // y down: a higher price is a smaller y
      const top = Math.min(open, close), bot = Math.max(Math.max(open, close), top + 12);
      const span = bot - top;
      const c = pushCandle({ gap: false, green, open, close, top, bot,
        wt: top - (o.wickUp !== undefined ? o.wickUp : R.range(2, 10 + span * 0.25)),
        wb: bot + (o.wickDn !== undefined ? o.wickDn : R.range(2, 10 + span * 0.25)),
        sinkV: 0, sunk: 0, stood: 0, sinking: false, rise: 0, gone: false, fixed: !!o.fixed });
      g.close = close; g.lastTop = top; g.gapRun = 0;
      g.ma = g.ma === undefined ? (top + bot) / 2 : g.ma + ((open + close) / 2 - g.ma) * 0.12;
      c.ma = g.ma;
      return c;
    };
    // Make the next candle reachable from the last one: clamp how far above the last top it may start.
    const reachClamp = (open, close, k, f) => {
      const top = Math.min(open, close);
      const lim = g.lastTop - riseLimit(k, f);
      if (top < lim) { const shift = lim - top; return [open + shift, close + shift]; }
      return [open, close];
    };
    const difficulty = () => clamp(g.i / FULL, 0, 1);       // 0 at the start, 1 after about four minutes
    W.difficulty = difficulty;

    const addShare = (x, y, kind = "share") => W.items.push({ x, y, kind, taken: false, bob: R.next() * 6.28 });
    const placeShares = (c, reg) => {
      if (!c || c.gap) return;
      if (R.chance(reg.shares)) {
        const n = R.chance(0.3) ? 2 : 1;
        for (let k = 0; k < n; k++) addShare(c.x0 + 22 + (k - (n - 1) / 2) * 16, c.top - 26 - k * 0);
      }
    };

    const startRegime = () => {
      const name = CYCLE[W.cycle % CYCLE.length];
      W.cycle++;
      g.level++;
      const reg = REGIMES[name];
      W.regime = name;
      W.regimeLeft = R.int(reg.len[0], reg.len[1]);
      g.crashLow = g.lastTop;
      g.since = 0;
      g.flashAt = name === "crash" && g.level >= 3 && R.chance(0.75) ? R.int(18, Math.max(19, W.regimeLeft - 20)) : 0;
      ev("regime", { name, i: g.i });
    };

    // The opening stretch teaches the controls: walk, a step, a gap, a longer gap, a red candle that sinks.
    const tutorialStretch = () => {
      g.close = 0;
      for (let k = 0; k < 9; k++) { const c = body(0, -2, { wickUp: 4, wickDn: 4, fixed: true }); g.close = 0; c.top = -2; if (k === 2 || k === 5 || k === 8) addShare(c.x0 + 22, c.top - 26); }
      W.hints.push({ id: "move", x: 4 * SLOT + 22, y: -70, done: false });
      body(0, -60, { fixed: true });                  // a step up
      W.hints.push({ id: "jump", x: 9 * SLOT + 22, y: -110, done: false });
      for (let k = 0; k < 3; k++) body(-60, -62, { fixed: true });
      addShare(11 * SLOT + 22, -62 - 26);
      gapSlot();                                       // one empty slot
      for (let k = 0; k < 4; k++) body(-62, -64, { fixed: true });
      addShare(16 * SLOT + 22, -64 - 26);
      gapSlot(); gapSlot();                            // two empty slots: hold the jump
      W.hints.push({ id: "hold", x: 18 * SLOT + 22, y: -150, done: false });
      addShare(18 * SLOT + 22, -130);
      for (let k = 0; k < 3; k++) body(-64, -66, { fixed: true });
      body(-66, -10);                                  // a red candle: it sinks if you stand on it
      body(-10, 40);
      body(40, 30);
      for (let k = 0; k < 4; k++) { const c = body(g.close, g.close - R.range(2, 10)); placeShares(c, REGIMES.calm); }
    };

    const flashCrash = () => {
      // A single huge red candle, a dead cat at the bottom, and a wall of green that only the cat can clear.
      const drop = R.range(230, 330);
      body(g.close, g.close + drop);
      const floor = body(g.close, g.close - 4, { fixed: true });
      const catC = body(g.close, g.close - 3, { fixed: true });
      W.cats.push({ x: catC.x0 + 22, c: catC, squash: 0 });
      for (let k = 0; k < 3; k++) addShare(floor.x0 + 8 + k * 14, floor.top - 24, "dip");
      const wall = R.range(250, 300);
      const w1 = body(g.close, g.close - wall, { fixed: true });
      addShare(w1.x0 + 22, w1.top - 30);
      body(g.close, g.close - R.range(6, 20));
      ev("flash", { i: floor.i });
    };

    const genNext = () => {
      if (W.regimeLeft <= 0) startRegime();
      const reg = REGIMES[W.regime];
      const d = difficulty();
      W.regimeLeft--;
      g.since++;
      const f = lerp(0.62, 0.86, d);                  // how close to the jump limit the terrain may go
      // gaps
      if (g.since > 2 && g.gapRun === 0 && R.chance(reg.gap * lerp(0.45, 1.3, d))) {
        const maxLen = reg.gapLen[1] + (d > 0.6 && W.regime === "crash" ? 1 : 0);
        const k = R.int(reg.gapLen[0], maxLen);
        for (let j = 0; j < k; j++) gapSlot();
        if (R.chance(0.55)) addShare((g.i - k / 2) * SLOT, g.lastTop - lerp(70, 110, R.next()));
      }
      // flash crash: at most one per crash, and only once the player has the basics
      if (g.flashAt && g.since === g.flashAt) { g.flashAt = 0; flashCrash(); return; }
      const up = R.chance(reg.up);
      const hRange = up ? reg.hUp : reg.hDn;
      let hgt = R.range(hRange[0], hRange[1]) * lerp(0.8, 1.15, d);
      let open = g.close + (R.chance(0.12) ? R.range(-12, 12) : 0);
      let close = up ? open - hgt : open + hgt;
      [open, close] = reachClamp(open, close, g.gapRun, f);
      const c = body(open, close);
      placeShares(c, reg);
      // the bottom of a crash: buy the dip (a cluster of dip shares) and maybe a dead cat
      if (W.regime === "crash") {
        if (c.top > g.crashLow) g.crashLow = c.top;
        if (W.regimeLeft === 1) {
          const low = c;
          for (let k = 0; k < 3; k++) addShare(low.x0 + 8 + k * 14, low.top - 24 - (k === 1 ? 10 : 0), "dip");
          if (R.chance(0.7)) {
            const catC = body(g.close, g.close - 2, { fixed: true });
            W.cats.push({ x: catC.x0 + 22, c: catC, squash: 0 });
            const wall = R.range(140, 230);
            const w = body(g.close, g.close - wall);
            addShare(w.x0 + 22, w.top - 34);
          }
        }
      }
      // bears patrol runs of candles in crashes and chop
      if ((W.regime === "crash" || W.regime === "chop") && g.since > 3 && !c.gap && R.chance(lerp(0.05, 0.11, d))) {
        W.bears.push({ x: c.x0 + 22, y: c.top, vx: -lerp(40, 70, R.next()), dir: -1, home: c.i, bounceT: 0, gone: false, step: R.next() * 6 });
      }
    };

    const generateTo = (x) => { while (g.i * SLOT < x) genNext(); };

    // ------------------------------------------------------------ queries
    const solidAt = (i) => { const c = W.candle(i); return c && !c.gap && !c.gone ? c : null; };
    W.solidAt = solidAt;
    // the walkable top under world x (or null over a gap)
    W.topAt = (x) => {
      const i = Math.floor(x / SLOT);
      const c = solidAt(i);
      if (!c) return null;
      const lx = x - c.x0;
      if (lx < BODY_L - 2 || lx > BODY_R + 2) {
        // in the spacing between two bodies: take the higher neighbour
        const n = solidAt(lx < BODY_L ? i - 1 : i + 1);
        return n ? Math.min(n.top + n.sunk - n.rise, c.top + c.sunk - c.rise) : c.top + c.sunk - c.rise;
      }
      return c.top + c.sunk - c.rise;
    };
    // a smoothed surface for creatures that do not fall (the clerk, bulls): interpolate over gaps
    W.surfaceAt = (x) => {
      const i = Math.floor(x / SLOT);
      const c = solidAt(i);
      if (c) return c.top + c.sunk - c.rise;
      let a = i - 1, b = i + 1;
      while (a > i - 8 && !solidAt(a)) a--;
      while (b < i + 8 && !solidAt(b)) b++;
      const ca = solidAt(a), cb = solidAt(b);
      if (ca && cb) { const tt = (x - (ca.x0 + 22)) / ((cb.x0 + 22) - (ca.x0 + 22)); return lerp(ca.top, cb.top, clamp(tt, 0, 1)) - Math.sin(clamp(tt, 0, 1) * Math.PI) * 24; }
      return ca ? ca.top : cb ? cb.top : 0;
    };
    const boxBodies = (x0, x1) => {
      const out = [];
      for (let i = Math.floor((x0 - SLOT) / SLOT); i <= Math.floor((x1 + SLOT) / SLOT); i++) {
        const c = solidAt(i);
        if (!c) continue;
        const l = c.x0 + BODY_L, r = c.x0 + BODY_R;
        if (r > x0 && l < x1) out.push(c);
      }
      return out;
    };
    const cTop = (c) => c.top + c.sunk - c.rise;
    const cBot = (c) => c.bot + c.sunk - c.rise;
    W.bodiesIn = boxBodies;
    W.cTop = cTop;
    W.cBot = cBot;

    // ------------------------------------------------------------ player
    const hurt = (fromX, fee) => {
      const p = W.p;
      if (p.inv > 0 || p.ride || p.dead) return false;
      p.inv = 1.25; p.stun = 0.32;
      p.vx = (p.x >= fromX ? 1 : -1) * 120 - 230; p.vy = -380; p.onGround = false; p.ground = null;
      const cost = Math.min(W.cash, fee);
      W.cash -= cost;
      W.lev = 1; W.levCount = 0;
      W.stats.hits++;
      ev("hurt", { x: p.x, y: p.y - PH / 2, amount: -cost });
      return true;
    };
    const collect = (it) => {
      it.taken = true;
      const now = W.t;
      if (now - W.levTimer < 2.6) W.levCount++; else W.levCount = 1;
      W.levTimer = now;
      if (W.levCount >= 3 && W.lev < 5) { W.lev++; W.levCount = 0; ev("lev", { lev: W.lev }); }
      W.maxLev = Math.max(W.maxLev, W.lev);
      const v = (it.kind === "dip" ? 600 : 120) * W.lev;
      W.cash += v;
      if (it.kind === "dip") W.stats.dips++; else W.stats.shares++;
      ev(it.kind === "dip" ? "dip" : "coin", { x: it.x, y: it.y, amount: v });
    };

    const stepPlayer = (dt, inp) => {
      const p = W.p;
      if (p.dead) { p.vy = Math.min(p.vy + G_DOWN * dt, VMAX); p.y += p.vy * dt; return; }
      p.inv = Math.max(0, p.inv - dt);
      p.stun = Math.max(0, p.stun - dt);
      if (inp.jumpPressed) p.buf = BUFFER;
      else p.buf = Math.max(0, p.buf - dt);

      // riding a bull: carried along, jump to get off
      if (p.ride) {
        const b = p.ride;
        p.x = b.x; p.y = b.y - 26; p.vx = BULL_SPEED; p.vy = 0;
        b.rideT -= dt;
        if (p.buf > 0 || b.rideT <= 0) {
          p.ride = null; b.ridden = false; b.done = true;
          p.vy = -JUMP * (p.buf > 0 ? 1.02 : 0.9); p.buf = 0; p.onGround = false; p.ground = null;
          ev("jump", { x: p.x, y: p.y });
        }
        return;
      }

      const dir = p.stun > 0 ? 0 : (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (dir) { p.face = dir; p.vx = approach(p.vx, dir * RUN, (p.onGround ? ACC_G : ACC_A) * dt); }
      else p.vx = approach(p.vx, 0, (p.onGround ? DEC_G : DEC_A) * dt);
      if (Math.abs(p.vx) > RUN) p.vx = approach(p.vx, Math.sign(p.vx) * RUN, (p.onGround ? 900 : 120) * dt);

      p.coyote = p.onGround ? COYOTE : Math.max(0, p.coyote - dt);
      if (p.buf > 0 && p.coyote > 0 && p.stun <= 0) {
        p.vy = -JUMP; p.onGround = false; p.ground = null; p.coyote = 0; p.buf = 0;
        ev("jump", { x: p.x, y: p.y });
      }
      if (p.vy >= 0) p.launch = false;                // a cat launch lifts you to the top whether or not you hold
      const grav = p.vy < 0 && (inp.jump || p.launch) ? G_UP : G_DOWN;
      p.vy = Math.min(p.vy + grav * dt, VMAX);

      // carried by the candle under the feet
      if (p.onGround && p.ground) {
        const t = cTop(p.ground);
        if (!p.ground.gone) p.y = t;
      }

      // horizontal move
      const prevX = p.x;
      p.x += p.vx * dt;
      for (const c of boxBodies(p.x - PW / 2, p.x + PW / 2)) {
        const top = cTop(c), bot = cBot(c);
        if (!(top < p.y - 0.5 && bot > p.y - PH)) continue;
        if (p.onGround && top >= p.y - STEP_ASSIST && top < p.y) { p.y = top; p.ground = c; continue; }
        const l = c.x0 + BODY_L, r = c.x0 + BODY_R;
        if (prevX <= (l + r) / 2) { p.x = Math.min(p.x, l - PW / 2 - 0.01); } else { p.x = Math.max(p.x, r + PW / 2 + 0.01); }
        if ((p.vx > 0 && prevX <= l) || (p.vx < 0 && prevX >= r)) p.vx = 0;
      }

      // vertical move
      const prevY = p.y;
      p.y += p.vy * dt;
      let landed = null;
      for (const c of boxBodies(p.x - PW / 2 + 0.5, p.x + PW / 2 - 0.5)) {
        const top = cTop(c), bot = cBot(c);
        if (p.vy >= 0 && prevY <= top + 2 + (c.sinking ? c.sinkV * dt + 2 : 0) && p.y >= top) {
          if (!landed || top < cTop(landed)) landed = c;
        } else if (p.vy < 0 && prevY - PH >= bot - 1 && p.y - PH < bot) {
          p.y = bot + PH; p.vy = 0;
        }
      }
      if (landed) {
        const wasAir = !p.onGround;
        p.y = cTop(landed); p.ground = landed;
        if (wasAir && p.vy > 260) ev("land", { x: p.x, y: p.y, v: p.vy });
        p.vy = 0; p.onGround = true;
        if (wasAir) p.landT = 0.12;
      } else if (p.onGround) {
        // walked off an edge?
        const support = boxBodies(p.x - PW / 2 + 0.5, p.x + PW / 2 - 0.5).find((c) => Math.abs(cTop(c) - p.y) < 3);
        if (support) { p.ground = support; p.y = cTop(support); }
        else { p.onGround = false; p.ground = null; }
      }
      p.landT = Math.max(0, p.landT - dt);
      if (p.onGround) { p.runT += Math.abs(p.vx) * dt; p.airT = 0; } else p.airT += dt;

      // standing on a red candle makes it sink; a green one rises a little
      if (p.onGround && p.ground && !p.ground.fixed) {
        const c = p.ground;
        c.stood += dt;
        const delay = lerp(0.5, 0.28, difficulty());
        if (!c.green && c.stood > delay && !c.sinking) { c.sinking = true; ev("crumble", { i: c.i }); }
        if (c.green && c.rise < 36) c.rise = Math.min(36, c.rise + 34 * dt);
      }
    };

    // ------------------------------------------------------------ the world steps
    W.step = (dt, inp) => {
      if (W.over) return;
      W.t += dt;
      const p = W.p;
      generateTo(p.x + 1800);
      stepPlayer(dt, inp);
      W.day = Math.max(0, Math.floor(p.x / SLOT));
      if (W.day > W.maxDay && !p.dead) { W.cash += 20 * (W.day - W.maxDay); W.maxDay = W.day; }

      // candles that sink
      const i0 = Math.floor((p.x - 1400) / SLOT), i1 = Math.floor((p.x + 1800) / SLOT);
      for (let i = Math.max(W.base, i0); i <= i1; i++) {
        const c = W.candle(i);
        if (!c || c.gap || c.gone) continue;
        if (c.sinking) {
          c.sinkV = Math.min(c.sinkV + 900 * dt, 620);
          c.sunk += c.sinkV * dt;
          if (c.sunk > 1400) c.gone = true;
        }
      }

      // shares
      for (const it of W.items) {
        if (it.taken) continue;
        const iy = it.y + Math.sin(W.t * 3 + it.bob) * 3;
        if (Math.abs(it.x - p.x) < 10 + PW / 2 && iy > p.y - PH - 10 && iy < p.y + 10 && !p.dead) collect(it);
      }

      // dead cats: land on one and it throws you up
      for (const cat of W.cats) {
        cat.squash = Math.max(0, cat.squash - dt * 4);
        const top = cTop(cat.c) - 14;
        if (!p.dead && !p.ride && Math.abs(cat.x - p.x) < 20 && p.y >= top - 2 && p.y <= top + 18 && p.vy >= 0) {
          p.vy = -CAT_BOUNCE; p.launch = true; p.onGround = false; p.ground = null; p.y = top - 1; p.coyote = 0;
          cat.squash = 1; W.stats.cats++;
          ev("cat", { x: cat.x, y: top });
        }
      }

      // bears patrol their run of candles and walk toward you
      for (const b of W.bears) {
        if (b.gone) continue;
        b.bounceT = Math.max(0, b.bounceT - dt);
        b.step += dt * 6;
        const nx = b.x + b.vx * dt;
        const here = W.topAt(b.x), next = W.topAt(nx + Math.sign(b.vx) * 14);
        if (next === null || here === null || Math.abs(next - here) > 30) { b.vx = -b.vx; }
        else { b.x = nx; b.y = here; }
        if (b.x < p.x - 1600) b.gone = true;
        if (p.dead) continue;
        // jump on its head: it bounces you (bears are good trampolines); touch it otherwise: it swipes you
        const dx = Math.abs(b.x - p.x), headY = b.y - 30;
        if (dx < 26 && p.y > headY - 4 && p.y < headY + 14 && p.vy > 0 && !p.ride) {
          p.vy = -BEAR_BOUNCE; p.onGround = false; p.ground = null; b.bounceT = 0.25; W.stats.bounces++;
          ev("bear-bounce", { x: b.x, y: headY });
        } else if (dx < 24 && p.y > headY + 4 && p.y - PH < b.y) {
          if (p.ride) { b.gone = true; ev("trample", { x: b.x, y: b.y }); }
          else if (hurt(b.x, 250 + 50 * g.level)) b.vx = Math.sign(b.x - p.x || 1) * Math.abs(b.vx);
        }
      }

      // bulls: in bubbles one charges past from behind; land on its back to ride it
      if (W.regime === "bubble" && !p.dead) {
        W.bullT -= dt;
        if (W.bullT <= 0 && !W.bulls.some((b) => !b.gone)) {
          W.bullT = lerp(7, 11, W.R.next());
          W.bulls.push({ x: p.x - 520, y: 0, ph: 0, rideT: RIDE_TIME, ridden: false, done: false, gone: false, warn: 1.1 });
          ev("bull-warn", {});
        }
      }
      for (const b of W.bulls) {
        if (b.gone) continue;
        b.warn = Math.max(0, b.warn - dt);
        b.x += BULL_SPEED * dt;
        b.ph += dt * 9;
        const s = W.surfaceAt(b.x);
        b.y = s - Math.abs(Math.sin(b.ph)) * 10;
        if (b.x > p.x + 2400) b.gone = true;
        if (b.done || p.dead || p.ride) continue;
        const backY = b.y - 26;
        if (Math.abs(b.x - p.x) < 30 && p.vy >= 0 && p.y >= backY - 10 && p.y <= backY + 16 && !p.onGround) {
          p.ride = b; b.ridden = true; b.rideT = RIDE_TIME; W.stats.bulls++;
          if (W.lev < 5) { W.lev++; ev("lev", { lev: W.lev }); }
          W.maxLev = Math.max(W.maxLev, W.lev);
          ev("ride", { x: b.x, y: b.y });
        }
      }

      // falling knives in a crash: a warning mark, then the knife
      if (W.regime === "crash" && W.t > 6 && !p.dead) {
        W.knifeT -= dt;
        if (W.knifeT <= 0) {
          W.knifeT = lerp(2.1, 1.05, difficulty()) * W.R.range(0.7, 1.3);
          const lead = Math.max(0, p.vx) * 0.85;
          W.knives.push({ x: p.x + lead + W.R.range(-70, 90), y: null, vy: 0, state: "warn", t: 0.7, life: 1.2 });
        }
      }
      for (const k of W.knives) {
        if (k.state === "warn") { k.t -= dt; if (k.t <= 0) { k.state = "fall"; k.vy = 980; ev("knife", { x: k.x }); } continue; }
        if (k.state === "fall") {
          if (k.y === null) k.y = p.y - 520;
          k.y += k.vy * dt;
          const s = W.topAt(k.x);
          if (s !== null && k.y >= s) { k.y = s; k.state = "stuck"; ev("thunk", { x: k.x, y: s }); }
          else if (k.y > p.y + 900) k.state = "gone";
          if (k.state === "fall" && !p.dead && Math.abs(k.x - p.x) < PW / 2 + 4 && k.y > p.y - PH && k.y - 30 < p.y) {
            if (hurt(k.x, 200 + 50 * g.level)) k.state = "gone";
          }
        } else if (k.state === "stuck") { k.life -= dt; if (k.life <= 0) k.state = "gone"; }
      }

      // the margin clerk: walks in from the left, never more than MAXLAG behind, and he never misses a call
      const cl = W.clerk;
      const tt = W.t;
      const cap = 222 + 0.1 * tt;
      cl.v = Math.min(cap, 60 + 1.35 * tt);
      cl.x += cl.v * dt;
      if (cl.x < p.x - MAXLAG) cl.x = p.x - MAXLAG;
      const sy = W.surfaceAt(cl.x);
      cl.y = cl.y === 0 ? sy : lerp(cl.y, sy, Math.min(1, dt * 6));
      cl.ring = (p.x - cl.x);
      if (!p.dead && cl.x + 14 >= p.x - PW / 2) {
        p.dead = true; p.cause = "clerk"; p.vy = -420; ev("caught", { x: p.x, y: p.y });
      }

      // fell through a gap (or rode a sinking candle into the abyss)
      if (!p.dead) {
        const floor = W.surfaceAt(p.x);
        if (p.y > floor + 520) { p.dead = true; p.cause = "gap"; ev("fell", { x: p.x, y: p.y }); }
      }

      // tutorial hints are done when you have done the thing
      for (const hnt of W.hints) {
        if (hnt.done) continue;
        if (hnt.id === "move" && p.x > 5 * SLOT) hnt.done = true;
        if (hnt.id === "jump" && p.x > 10 * SLOT + 10) hnt.done = true;
        if (hnt.id === "hold" && p.x > 19 * SLOT + 10) hnt.done = true;
      }

      // forget what is far behind
      const keep = Math.floor((p.x - 1600) / SLOT);
      if (keep - W.base > 80) { W.cs.splice(0, keep - W.base); W.base = keep; }
      if (W.items.length > 200) W.items = W.items.filter((it) => !it.taken && it.x > p.x - 1600);
      if (W.knives.length > 30) W.knives = W.knives.filter((k) => k.state !== "gone");
      if (W.bears.length > 40) W.bears = W.bears.filter((b) => !b.gone);
      if (W.bulls.length > 10) W.bulls = W.bulls.filter((b) => !b.gone);
      if (W.cats.length > 20) W.cats = W.cats.filter((c) => c.x > p.x - 1600);
    };

    // set up
    if (W.tutorial) tutorialStretch(); else { for (let k = 0; k < 6; k++) body(0, -2, { fixed: true }); }
    startRegime();
    generateTo(W.p.x + 1800);
    const c0 = solidAt(Math.floor(W.p.x / SLOT));
    W.p.y = c0 ? c0.top : 0; W.p.ground = c0;
    W.clerk.y = W.surfaceAt(W.clerk.x);
    return W;
  }

  root.BuyTheDipSim = { create, SLOT, BODY_L, BODY_R, PW, PH, RUN, START_CASH, riseLimit,
    PHYS: { RUN, ACC_G, ACC_A, DEC_G, DEC_A, JUMP, G_UP, G_DOWN, VMAX, STEP_ASSIST, COYOTE, BULL_SPEED } };
})(typeof globalThis !== "undefined" ? globalThis : this);

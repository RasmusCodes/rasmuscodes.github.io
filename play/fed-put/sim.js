// The Fed Put: the pinball table and its physics, with no drawing, so a bot can play it headless.
// The ball is the market, the drain is a recession and the flippers are the central bank. Every rate hike makes
// the table steeper. Hits add points to the index; every lost ball costs 15% of it. The score is the all-time high.
(function (root) {
  "use strict";
  const C = root.ArcadeCore;
  const TW = 600, TH = 1000, R = 11;
  const G0 = 950;                          // pull down the table at the opening rate, units/s²
  const STEEP = 0.15;                      // each point of rate adds 15% to that pull
  const FL = { len: 95, rest: 0.5, up: -0.45, rad: 9, wUp: 30, wDown: 17 };
  const MAXV = 3300;
  const HIKE_EVERY = 20, HIKE = 0.5, CUT = 0.25, RATE0 = 0.25, RATE_MAX = 8;
  const RECESSION = 0.15;
  const GAIN = { bump: 25, sling: 5, lane: 75, put: 250, drop: 75, squeeze: 600, orbit: 150, pivot: 200, skill: 500 };
  const SAUCER = { x: 150, y: 470, r: 17 };
  const DROP_X = 522, DROP_Y = [390, 430, 470, 510], DROP_H = 36;
  const PUT_POST = { x: 280, y: 948, r: 9 };
  const SEP_X = [175, 255, 335, 415];
  const ARC = { cx: 300, cy: 300, r: 280 };

  function create(seed, opts = {}) {
    const rng = C.rng((seed * 7919 + 11) >>> 0);
    const nBalls = opts.balls || 3;
    const T = {
      W: TW, H: TH, R, FL, ARC, SAUCER, PUT_POST, SEP_X, GAIN, DROP_X, DROP_Y, DROP_H,
      t: 0, playT: 0, index: 1000, peak: 1000, balls: [], ballsLeft: nBalls, nBalls, ballNo: 1, g: G0,
      rate: RATE0, maxRate: RATE0, nextHike: HIKE_EVERY, pivotLit: false, mult: 1, multT: 0, orbitT: -99,
      save: 0, firstSave: opts.firstSave === undefined ? 12 : opts.firstSave, tilt: 0, tilted: false,
      plunger: 0, lit: [false, false, false], put: false, putBall: false, drops: [false, false, false, false],
      frenzy: false, serveT: 0, over: false, saucer: null, saucerCd: 0, skillT: 0, extraAt: 3000, ballT: 0, launched: 0,
      events: [], segs: [], circles: [], sensors: [], flippers: [],
      stats: { beats: 0, slings: 0, lanes: 0, putsArmed: 0, puts: 0, drops: 0, squeezes: 0, buybacks: 0, peakMult: 1,
        pivots: 0, cutBp: 0, skills: 0, extra: 0, saves: 0, tilts: 0, nudges: 0, ballTimes: [], escapes: 0, escapeLog: [], stuck: 0, hikes: 0 },
    };
    const emit = (type, o = {}) => { o.type = type; T.events.push(o); };
    const segs = T.segs, circles = T.circles;
    const seg = (ax, ay, bx, by, o = {}) => {
      const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy);
      const s = { ax, ay, bx, by, len2: l * l, nx: dy / l, ny: -dx / l, e: o.e === undefined ? 0.35 : o.e,
        kick: o.kick || 0, kind: o.kind || "wall", drop: o.drop, oneWay: !!o.oneWay, side: o.side || 0 };
      segs.push(s);
      return s;
    };
    const circle = (x, y, r, o = {}) => {
      const c = { x, y, r, e: o.e === undefined ? 0.5 : o.e, kick: o.kick || 0, kind: o.kind || "post", on: o.on !== false, lit: 0, i: o.i };
      circles.push(c);
      return c;
    };

    // ------------------------------------------------------------ the table
    seg(20, 650, 20, 300);                                         // left wall
    for (let i = 0, n = 32; i < n; i++) {                           // the top arc, left to right over the top
      const a0 = Math.PI + (i / n) * Math.PI, a1 = Math.PI + ((i + 1) / n) * Math.PI;
      seg(ARC.cx + Math.cos(a0) * ARC.r, ARC.cy + Math.sin(a0) * ARC.r, ARC.cx + Math.cos(a1) * ARC.r, ARC.cy + Math.sin(a1) * ARC.r, { kind: "arc" });
    }
    seg(580, 300, 580, TH + 40, { kind: "outer" });                // right wall, outside the plunger lane
    seg(540, TH + 40, 540, 334, { kind: "lane" });                  // plunger lane, inner wall
    T.gate = seg(540, 334, 580, 318, { oneWay: true, kind: "gate" });  // the ball leaves the lane and never comes back in
    seg(540, 950, 580, 950, { e: 0.1, kind: "plunger" });
    // the lower corners funnel into the inlanes; the inlane guides end at the flipper pivots
    seg(20, 650, 52, 742, { kind: "wall" });
    seg(52, 742, 160, 868, { e: 0.3, kind: "guide" });
    seg(540, 650, 508, 742, { kind: "wall" });
    seg(508, 742, 400, 868, { e: 0.3, kind: "guide" });
    seg(160, 868, 152, TH + 40, { kind: "apron" });              // the apron under the flippers keeps a drained ball in the drain
    seg(400, 868, 408, TH + 40, { kind: "apron" });
    // the buyback orbit up the left side
    seg(62, 600, 62, 330, { e: 0.35, kind: "orbit" });
    T.sensors.push({ kind: "orbit", ax: 21, ay: 520, bx: 61, by: 520 });
    // top lanes P U T
    for (const x of SEP_X) seg(x, 112, x, 178, { e: 0.35, kind: "sep" });
    for (let i = 0; i < 3; i++) T.sensors.push({ kind: "lane", i, ax: SEP_X[i] + 1, ay: 150, bx: SEP_X[i + 1] - 1, by: 150 });
    // earnings-beat bumpers
    T.bumpers = [[210, 300], [350, 300], [280, 392]].map(([x, y], i) => circle(x, y, 26, { e: 0.6, kick: 470, kind: "bumper", i }));
    // M E M E drop targets, a bank down the right side that faces the left flipper
    T.dropSegs = DROP_Y.map((y, i) => seg(DROP_X, y, DROP_X, y + DROP_H, { e: 0.35, kind: "drop", drop: i }));
    // slingshots: a triangle each, the long face kicks
    seg(108, 680, 108, 750, { kind: "slingside" }); seg(108, 750, 156, 790, { kind: "slingside" });
    seg(156, 790, 108, 680, { e: 0.5, kick: 420, kind: "sling", side: 1 });
    seg(452, 750, 452, 680, { kind: "slingside" }); seg(404, 790, 452, 750, { kind: "slingside" });
    seg(452, 680, 404, 790, { e: 0.5, kick: 420, kind: "sling", side: -1 });
    // the Fed put: a post between the flippers, there only while armed
    T.putPost = circle(PUT_POST.x, PUT_POST.y, PUT_POST.r, { e: 0.6, kind: "put", on: false });
    T.flippers = [
      { side: 1, px: 168, py: 880, a: FL.rest, w: 0, down: false, flips: 0 },
      { side: -1, px: 392, py: 880, a: FL.rest, w: 0, down: false, flips: 0 },
    ];
    const tipOf = (f, a = f.a) => [f.px + f.side * Math.cos(a) * FL.len, f.py + Math.sin(a) * FL.len];
    T.flipTip = tipOf;

    // ------------------------------------------------------------ balls and points
    const newBall = (x, y, vx, vy) => {
      const b = { x, y, vx, vy, px: x, py: y, waiting: false, held: 0, still: 0, id: T.launched++ };
      T.balls.push(b);
      return b;
    };
    const serve = () => {
      const b = newBall(560, 950 - R - 0.5, 0, 0);
      b.waiting = true;
      T.save = 0; T.tilted = false; T.tilt = 0; T.ballT = 0; T.putBall = false; T.drops = [false, false, false, false];
      return b;
    };
    serve();
    const autoLaunch = (vy = -2300) => { const b = newBall(560, 760, 0, vy); emit("launch", { auto: true }); return b; };
    const points = (base, x, y, label) => {
      const gain = base * T.mult * (T.frenzy ? 2 : 1);
      T.index += gain;
      if (T.index > T.peak) T.peak = T.index;
      emit("points", { p: gain, x, y, label });
      if (T.index >= T.extraAt) { T.extraAt *= 2; T.ballsLeft++; T.stats.extra++; emit("extra", {}); }
    };
    const skillOff = () => { T.skillT = 0; };

    // ------------------------------------------------------------ collisions
    function hitSeg(b, s) {
      if (s.drop !== undefined && T.drops[s.drop]) return;
      const abx = s.bx - s.ax, aby = s.by - s.ay;
      let t = ((b.x - s.ax) * abx + (b.y - s.ay) * aby) / s.len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = s.ax + abx * t, py = s.ay + aby * t;
      let dx = b.x - px, dy = b.y - py;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R) return;
      if (s.oneWay && (b.x - s.ax) * s.nx + (b.y - s.ay) * s.ny < 0) return;
      let d = Math.sqrt(d2);
      if (d < 1e-6) { dx = s.nx; dy = s.ny; d = 1; }
      const nx = dx / d, ny = dy / d;
      b.x = px + nx * R; b.y = py + ny * R;
      const vn = b.vx * nx + b.vy * ny;
      if (vn >= 0) return;
      b.vx -= (1 + s.e) * vn * nx; b.vy -= (1 + s.e) * vn * ny;
      if (-vn > 60) { const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty; b.vx -= tx * vt * 0.03; b.vy -= ty * vt * 0.03; }
      if (s.kick && -vn > 50) {
        const k = s.kick * (1 + T.rate * 0.04);
        b.vx += nx * k; b.vy += ny * k;
        T.stats.slings++; points(GAIN.sling, px, py);
        emit("sling", { side: s.side, x: px, y: py });
        skillOff();
      }
      if (s.drop !== undefined && nx < -0.5 && -vn > 120) {
        T.drops[s.drop] = true; T.stats.drops++;
        points(GAIN.drop, px, py, "MEME"[s.drop]);
        emit("drop", { i: s.drop, x: px, y: py });
        if (T.drops.every(Boolean)) {             // the bank stays down until the frenzy is over
          T.stats.squeezes++;
          T.frenzy = true;
          points(GAIN.squeeze, 430, 470, "Short squeeze");
          emit("squeeze", {});
          autoLaunch(-2300); autoLaunch(-2500);
        }
      }
    }
    function hitCircle(b, c) {
      if (!c.on) return;
      let dx = b.x - c.x, dy = b.y - c.y;
      const rr = R + c.r, d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) return;
      let d = Math.sqrt(d2);
      if (d < 1e-6) { dx = 0; dy = -1; d = 1; }
      const nx = dx / d, ny = dy / d;
      b.x = c.x + nx * rr; b.y = c.y + ny * rr;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= (1 + c.e) * vn * nx; b.vy -= (1 + c.e) * vn * ny; }
      if (c.kind === "bumper") {
        const k = c.kick * (1 + T.rate * 0.04);
        b.vx += nx * k; b.vy += ny * k;
        T.stats.beats++; points(GAIN.bump, c.x, c.y);
        c.lit = 0.18;
        emit("bump", { i: c.i, x: c.x, y: c.y });
        skillOff();
      } else if (c.kind === "put") {
        c.on = false; T.put = false; T.stats.puts++;
        b.vy = Math.min(b.vy, -1150); b.vx = (b.x < c.x ? -1 : 1) * 160;
        emit("put-used", { x: c.x, y: c.y });
      }
    }
    function hitFlipper(b, f) {
      const [tx, ty] = tipOf(f);
      const abx = tx - f.px, aby = ty - f.py, l2 = abx * abx + aby * aby;
      let t = ((b.x - f.px) * abx + (b.y - f.py) * aby) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = f.px + abx * t, qy = f.py + aby * t;
      const rr = R + FL.rad + (1 - t) * 3;
      let dx = b.x - qx, dy = b.y - qy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) return;
      let d = Math.sqrt(d2);
      if (d < 1e-6) { dx = 0; dy = -1; d = 1; }
      const nx = dx / d, ny = dy / d;
      b.x = qx + nx * rr; b.y = qy + ny * rr;
      // the flipper's own velocity where it touches the ball
      const l = t * FL.len, w = f.w;
      const ux = -f.side * Math.sin(f.a) * l * w, uy = Math.cos(f.a) * l * w;
      const rvx = b.vx - ux, rvy = b.vy - uy, vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        b.vx -= 1.3 * vn * nx; b.vy -= 1.3 * vn * ny;
        if (Math.abs(w) > 2 && -vn > 400) { emit("flip-hit", { x: qx, y: qy, v: -vn, side: f.side }); skillOff(); }
      }
    }
    function crossed(b, s) {
      const ex = b.x - b.px, ey = b.y - b.py, sx = s.bx - s.ax, sy = s.by - s.ay;
      const den = ex * sy - ey * sx;
      if (Math.abs(den) < 1e-9) return 0;
      const u = ((s.ax - b.px) * sy - (s.ay - b.py) * sx) / den;
      const w = ((s.ax - b.px) * ey - (s.ay - b.py) * ex) / den;
      if (u < 0 || u > 1 || w < 0 || w > 1) return 0;
      return ey < 0 ? -1 : 1;                                     // -1: the ball went up through it
    }
    function sense(b) {
      for (const s of T.sensors) {
        const dir = crossed(b, s);
        if (!dir) continue;
        if (s.kind === "lane") {
          const mx = (s.ax + s.bx) / 2;
          if (T.skillT > 0 && dir > 0) {
            T.skillT = 0; T.stats.skills++;
            points(GAIN.skill, mx, 150, "Soft landing");
            emit("skill", { i: s.i });
          }
          if (!T.lit[s.i]) { T.lit[s.i] = true; T.stats.lanes++; points(GAIN.lane, mx, s.ay, "PUT"[s.i]); emit("lane", { i: s.i }); }
          if (T.lit.every(Boolean)) {             // the Fed put arms once per ball
            T.lit = [false, false, false];
            const arm = !T.put && !T.putBall;
            points(GAIN.put, 295, 196, arm ? "Fed put armed" : "PUT");
            if (arm) { T.put = true; T.putBall = true; T.putPost.on = true; T.stats.putsArmed++; emit("put-armed", {}); }
          }
        } else if (s.kind === "orbit" && dir < 0) {
          const combo = T.t - T.orbitT < 8;
          T.orbitT = T.t;
          T.mult = combo ? Math.min(5, T.mult + 1) : Math.max(T.mult, 2);
          T.multT = 10; T.stats.buybacks++; T.stats.peakMult = Math.max(T.stats.peakMult, T.mult);
          points(GAIN.orbit, 41, 500, "Buyback ×" + T.mult);
          emit("orbit", { mult: T.mult });
          skillOff();
        }
      }
    }

    // ------------------------------------------------------------ one step: inp = { left, right, launch, nudge }
    T.step = (dt, inp) => {
      if (T.over) return;
      inp = inp || {};
      T.t += dt;
      const g = (T.g = G0 * (1 + T.rate * STEEP));
      // the plunger: hold to pull it back, let go to launch
      const waiting = T.balls.find((b) => b.waiting);
      if (inp.launch && waiting) T.plunger = Math.min(1, T.plunger + dt / 0.9);
      else if (T.plunger > 0) {
        if (waiting) {
          waiting.waiting = false;
          waiting.vy = -(1100 + 1500 * T.plunger);
          T.save = Math.max(T.save, T.firstSave > 0 ? T.firstSave : 8);
          T.firstSave = 0;
          T.skillT = 4;
          emit("launch", { power: T.plunger });
        }
        T.plunger = 0;
      }
      const live = T.balls.some((b) => !b.waiting);
      if (live) {
        T.playT += dt; T.ballT += dt;
        if (T.playT >= T.nextHike && T.rate < RATE_MAX) {
          T.nextHike += HIKE_EVERY;
          T.rate = Math.min(RATE_MAX, T.rate + HIKE); T.maxRate = Math.max(T.maxRate, T.rate); T.stats.hikes++;
          T.pivotLit = true;
          emit("hike", { rate: T.rate });
        }
        if (T.save > 0) T.save = Math.max(0, T.save - dt);
      }
      if (T.skillT > 0) T.skillT = Math.max(0, T.skillT - dt);
      if (T.multT > 0) { T.multT -= dt; if (T.multT <= 0) { T.multT = 0; T.mult = 1; emit("mult-end", {}); } }
      T.tilt = Math.max(0, T.tilt - dt * 0.5);
      if (inp.nudge && live && !T.tilted) {
        T.tilt += 1; T.stats.nudges++;
        for (const b of T.balls) if (!b.waiting && !b.held) { b.vy -= 150; b.vx += (b.x < 280 ? -90 : 90); }
        emit("nudge", { warn: T.tilt >= 2 });
        if (T.tilt >= 3) { T.tilted = true; T.stats.tilts++; T.mult = 1; T.multT = 0; emit("tilt", {}); }
      }
      for (const f of T.flippers) {
        const want = !T.tilted && (f.side > 0 ? !!inp.left : !!inp.right);
        if (want && !f.down) { f.flips++; emit("flip", { side: f.side }); }
        f.down = want;
      }
      for (const c of circles) if (c.lit > 0) c.lit -= dt;

      // the physics, in small steps: never more than 4 units of travel or 1/600 s at a time
      let vmax = 0;
      for (const b of T.balls) { const s = Math.hypot(b.vx, b.vy); if (s > vmax) vmax = s; }
      const n = Math.max(2, Math.ceil(dt * 600 - 1e-9), Math.ceil((vmax * dt) / 4));
      const h = dt / n, drag = 1 - 0.04 * h;
      for (let k = 0; k < n; k++) {
        for (const f of T.flippers) {
          const target = f.down ? FL.up : FL.rest, sp = f.down ? FL.wUp : FL.wDown, old = f.a;
          f.a = target < f.a ? Math.max(target, f.a - sp * h) : Math.min(target, f.a + sp * h);
          f.w = (f.a - old) / h;
        }
        for (const b of T.balls) {
          b.px = b.x; b.py = b.y;
          if (b.held > 0 || b.waiting) { b.vx = 0; b.vy = 0; continue; }
          b.vy += g * h;
          b.vx *= drag; b.vy *= drag;
          const sp = Math.hypot(b.vx, b.vy);
          if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; }
          b.x += b.vx * h; b.y += b.vy * h;
          for (let i = 0; i < segs.length; i++) hitSeg(b, segs[i]);
          for (let i = 0; i < circles.length; i++) hitCircle(b, circles[i]);
          hitFlipper(b, T.flippers[0]); hitFlipper(b, T.flippers[1]);
          sense(b);
          // the pivot saucer catches a ball that rolls over it
          if (!T.saucer && T.saucerCd <= 0 && (b.x - SAUCER.x) ** 2 + (b.y - SAUCER.y) ** 2 < SAUCER.r * SAUCER.r && Math.hypot(b.vx, b.vy) < 1500) {
            b.held = 1.4; b.x = SAUCER.x; b.y = SAUCER.y; b.vx = b.vy = 0; T.saucer = b;
            const cut = T.pivotLit ? Math.min(CUT, Math.max(0, T.rate - RATE0)) : 0;   // one cut per hike
            T.pivotLit = false;
            if (cut > 0) { T.rate -= cut; T.stats.cutBp += Math.round(cut * 100); }
            T.stats.pivots++;
            points(GAIN.pivot, SAUCER.x, SAUCER.y - 20, cut > 0 ? "Pivot: −" + Math.round(cut * 100) + " bp" : "Pivot");
            emit("pivot", { cut, rate: T.rate });
            skillOff();
          }
        }
        // balls knock into each other
        for (let i = 0; i < T.balls.length; i++) for (let j = i + 1; j < T.balls.length; j++) {
          const a = T.balls[i], c = T.balls[j];
          if (a.waiting || c.waiting || a.held || c.held) continue;
          const dx = c.x - a.x, dy = c.y - a.y, d2 = dx * dx + dy * dy;
          if (d2 >= 4 * R * R || d2 < 1e-9) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (2 * R - d) / 2;
          a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
          const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
          if (rel < 0) { a.vx += rel * nx * 0.95; a.vy += rel * ny * 0.95; c.vx -= rel * nx * 0.95; c.vy -= rel * ny * 0.95; }
        }
      }

      // the saucer lets go, toward the left flipper
      if (T.saucerCd > 0) T.saucerCd -= dt;
      if (T.saucer) {
        const b = T.saucer;
        b.held -= dt;
        if (b.held <= 0) {
          b.held = 0; b.x = SAUCER.x + 18; b.y = SAUCER.y + 16; b.vx = 380 + rng.range(-50, 50); b.vy = 420;
          T.saucer = null; T.saucerCd = 1;
          emit("kickout", { x: b.x, y: b.y });
        }
      }
      for (const b of T.balls) {
        if (b.waiting || b.held) { b.still = 0; continue; }
        // back at the bottom of the plunger lane after a weak launch
        if (b.x > 540 && b.y > 900 && Math.abs(b.vy) < 40 && Math.abs(b.vx) < 40) {
          if (T.balls.length === 1) { b.waiting = true; b.x = 560; b.y = 950 - R - 0.5; b.vx = b.vy = 0; emit("relaunch", {}); }
          else { b.vy = -2300; b.vx = 0; emit("launch", { auto: true }); }
          continue;
        }
        // a ball resting anywhere but a raised flipper gets a shake
        const cradled = b.y > 830 && b.y < 900 && (b.x < 262 || b.x > 298) && T.flippers.some((f) => f.down);
        b.still = Math.hypot(b.vx, b.vy) < 15 && !cradled ? b.still + dt : 0;
        if (b.still > 2.5) { b.vy = -600; b.vx = b.x < 280 ? 180 : -180; b.still = 0; T.stats.stuck++; emit("nudge", { auto: true }); }
        if (b.x < 0 || b.x > TW || b.y < 0) {
          T.stats.escapes++;
          if (T.stats.escapeLog.length < 8) T.stats.escapeLog.push({ t: +T.t.toFixed(3), at: [Math.round(b.px), Math.round(b.py)], v: [Math.round(b.vx), Math.round(b.vy)], n: T.balls.length, fl: T.flippers.map((f) => +f.a.toFixed(2)) });
          b.x = 560; b.y = 760; b.vx = 0; b.vy = -2300;
        }
        b.px = b.x; b.py = b.y;
      }
      // the drain
      for (let i = T.balls.length - 1; i >= 0; i--) {
        const b = T.balls[i];
        if (b.y < TH + 30) continue;
        T.balls.splice(i, 1);
        if (T.balls.length >= 1) {
          if (T.balls.length === 1 && T.frenzy) { T.frenzy = false; T.drops = [false, false, false, false]; emit("frenzy-end", {}); }
          emit("drain", { extra: true, x: b.x });
          continue;
        }
        if (T.save > 0 && !T.tilted) { T.stats.saves++; autoLaunch(-2200); emit("save", { x: b.x }); T.save = 0; continue; }
        T.frenzy = false;
        T.ballsLeft--;
        T.stats.ballTimes.push(T.ballT);
        const loss = T.index * RECESSION;
        T.index -= loss;
        T.mult = 1; T.multT = 0; T.lit = [false, false, false];
        emit("drain", { last: T.ballsLeft <= 0, x: b.x });
        emit("recession", { loss, last: T.ballsLeft <= 0 });
        if (T.ballsLeft <= 0) { T.over = true; emit("over", {}); }
        else T.serveT = 1.4;
      }
      if (!T.over && T.balls.length === 0 && T.serveT > 0) {
        T.serveT -= dt;
        if (T.serveT <= 0) { T.ballNo++; serve(); emit("serve", { n: T.ballNo }); }
      }
    };
    return T;
  }

  root.FedPutSim = { create, TW, TH, R, FL, G0, GAIN, HIKE_EVERY, RECESSION, RATE0 };
})(typeof globalThis !== "undefined" ? globalThis : this);

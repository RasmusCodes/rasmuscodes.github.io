// Tightening: the rival funds' brains. A fund re-thinks a few times a second: get inside the next ring before the
// hike, fight whoever is close and in sight, grab pickups and fire sales, wander otherwise. It aims with a lead,
// misses by a steady error that shrinks with skill, and sometimes dashes out of the way of a dart.
// The same brain runs the attract mode and the headless playtests (with a skill for the player's seat).
(function (root) {
  "use strict";
  const C = root.ArcadeCore, S = root.TighteningSim;
  const { clamp, lerp } = C;
  const OFFS = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8, 2.4, -2.4, Math.PI];

  function brain(G, f, skillOverride) {
    const skill = skillOverride === undefined ? f.skill : skillOverride;
    const P = f.human ? { aggr: 0.6, range: 320, caution: 0.4 } : f.pers;
    const aggr = P.aggr === undefined ? 0.5 : P.aggr, want = P.range || 330, caution = P.caution === undefined ? 0.4 : P.caution;
    const rng = C.rng((G.seed * 131 + f.id * 977 + 3) >>> 0);
    const period = lerp(0.5, 0.16, skill);
    const sigma = lerp(0.26, 0.035, skill);           // steady aim error, radians
    const lead = lerp(0.1, 1.0, skill);
    const dodgeP = lerp(0.02, 0.7, skill);
    const zoneLead = lerp(2.5, 10, skill);
    const engage = lerp(360, 600, aggr);
    const ai = { next: rng.range(0, 0.3), mode: "wander", goal: null, target: null, vis: false, strafe: rng.sign(), strafeT: rng.range(0.8, 2),
      err: 0, side: rng.sign(), steerT: 0, dir: [0, 0], wanderT: 0, seen: new Set() };
    const inp = { mx: 0, my: 0, aim: f.aim, fire: false, dash: false };

    const toward = (x, y, slowAt = 14) => {
      const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy);
      if (d < slowAt) return [0, 0];
      return [dx / d, dy / d];
    };
    const avoid = (mx, my) => {
      const m = Math.hypot(mx, my);
      if (m < 0.05) return [0, 0];
      const a0 = Math.atan2(my, mx), look = 44 + f.r, mm = Math.min(1, m);
      for (let k = 0; k < OFFS.length; k++) {
        const off = OFFS[k] * ai.side, a = a0 + off;
        if (G.clearPath(f.x, f.y, a, look, f.r * 0.9)) {
          if (k > 0) ai.side = Math.sign(off) || ai.side;
          return [Math.cos(a) * mm, Math.sin(a) * mm];
        }
      }
      return [mx / m, my / m];
    };
    const randomInNext = () => {
      const R = G.ring;
      for (let i = 0; i < 20; i++) {
        const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * R.nr * 0.7;
        const x = R.ncx + Math.cos(a) * d, y = R.ncy + Math.sin(a) * d;
        if (G.clearOf(x, y, f.r + 6)) return { x, y };
      }
      return { x: R.ncx, y: R.ncy };
    };
    const inwardGoal = () => {
      const R = G.ring, dx = f.x - R.ncx, dy = f.y - R.ncy, d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, (R.nr * 0.5) / d);
      return { x: R.ncx + dx * k, y: R.ncy + dy * k };
    };
    const itemValue = (it) => {
      if (it.v !== undefined) return 2 + it.v / 4;           // fire-sale cash
      if (it.kind === "bail") return f.cap < 70 ? 4 : 0.2;
      if (it.kind === "lev") return P.greedy ? 4 : 2;
      if (it.kind === "hedge") return f.hedge > 0 ? 0.5 : 2.2;
      return 2;                                              // algo
    };
    const bestItem = (maxD) => {
      const R = G.ring;
      let best = null, bs = -1e9;
      for (const list of [G.items, G.cash]) for (const it of list) {
        const d = Math.hypot(it.x - f.x, it.y - f.y);
        if (d > maxD) continue;
        if (G.started && Math.hypot(it.x - R.cx, it.y - R.cy) > R.r - 10) continue;
        const s = itemValue(it) - d / 160;
        if (s > bs) { bs = s; best = it; }
      }
      return best;
    };

    function decide() {
      const R = G.ring;
      const dCur = Math.hypot(f.x - R.cx, f.y - R.cy), dNext = Math.hypot(f.x - R.ncx, f.y - R.ncy);
      const outside = G.started && dCur > R.r - f.r - 6;
      const late = R.phase === "shrink" || R.left < zoneLead;
      const needIn = G.started && (outside || (late && dNext > R.nr - 40 - f.r));
      // the target: close, in sight, weak (or strong, for the contrarian), or whoever just shot me
      let best = null, bs = -1e9, bestVis = false;
      if (G.started) for (const e of G.funds) {
        if (!e.alive || e === f) continue;
        const d = Math.hypot(e.x - f.x, e.y - f.y);
        if (d > 720) continue;
        const grudge = e.id === f.lastHitBy && G.t - f.lastHitT < 3;
        if (d > engage && !grudge) continue;
        const vis = G.los(f.x, f.y, e.x, e.y);
        if (!vis && !grudge && d > 260) continue;
        let s = -d / 110 + (vis ? 2 : 0) + (grudge ? 2.5 : 0);
        s += P.contra ? (e.cap - 100) / 60 : (100 - e.cap) / 60;
        if (e.human) s += G.humanBias;
        if (s > bs) { bs = s; best = e; bestVis = vis; }
      }
      ai.target = best; ai.vis = bestVis;
      ai.err = rng.gauss() * sigma * (best && best.dashT > 0 ? 2 : 1);
      if (needIn) { ai.mode = "zone"; ai.goal = inwardGoal(); return; }
      if (best && f.cap < 28 && caution > 0.45) {
        const bail = G.items.find((it) => it.kind === "bail" && Math.hypot(it.x - f.x, it.y - f.y) < 500);
        if (bail) { ai.mode = "loot"; ai.goal = bail; return; }
        const dx = f.x - best.x, dy = f.y - best.y, d = Math.hypot(dx, dy) || 1;
        ai.mode = "flee"; ai.goal = { x: f.x + (dx / d) * 220 + (R.cx - f.x) * 0.15, y: f.y + (dy / d) * 220 + (R.cy - f.y) * 0.15 };
        return;
      }
      if (best) {
        const near = bestItem(140);
        if (near && !bestVis) { ai.mode = "loot"; ai.goal = near; return; }
        ai.mode = "fight"; return;
      }
      const it = bestItem(650);
      if (it) { ai.mode = "loot"; ai.goal = it; return; }
      const gd = ai.goal ? Math.hypot(ai.goal.x - f.x, ai.goal.y - f.y) : 0;
      if (ai.mode !== "wander" || !ai.goal || ai.wanderT <= 0 || gd < 30) { ai.goal = G.started ? randomInNext() : { x: f.x + rng.range(-150, 150), y: f.y + rng.range(-150, 150) }; ai.wanderT = rng.range(3, 6); }
      ai.mode = "wander";
    }

    function steer() {
      const T = ai.target, R = G.ring;
      let d;
      if (ai.mode === "fight" && T && T.alive) {
        const dx = T.x - f.x, dy = T.y - f.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist;
        if (!ai.vis) d = [ux, uy];                                      // go round the cover
        else {
          const radial = clamp((dist - want) / 140, -1, 1);
          d = [ux * radial - uy * ai.strafe * 0.85, uy * radial + ux * ai.strafe * 0.85];
        }
        const rx = R.cx - f.x, ry = R.cy - f.y, rd = Math.hypot(rx, ry) || 1;
        if (G.started && rd > R.r * 0.8) { d[0] += (rx / rd) * 0.9; d[1] += (ry / rd) * 0.9; }
      } else if (ai.goal) d = toward(ai.goal.x, ai.goal.y);
      else d = [0, 0];
      ai.dir = avoid(d[0], d[1]);
      // a wall in the strafe direction: switch sides
      if (ai.mode === "fight" && Math.hypot(f.vx, f.vy) < 40 && Math.hypot(ai.dir[0], ai.dir[1]) > 0.5) ai.strafe = -ai.strafe;
    }

    function dodge() {
      if (f.dashCD > 0 || f.dashT > 0) return;
      for (const d of G.darts) {
        if (d.o === f.id || ai.seen.has(d.id)) continue;
        const rx = f.x - d.x, ry = f.y - d.y;
        if (rx * rx + ry * ry > 280 * 280) continue;
        const vv = d.vx * d.vx + d.vy * d.vy, tca = (rx * d.vx + ry * d.vy) / vv;
        if (tca < 0 || tca > 0.28) continue;
        const cx = d.x + d.vx * tca - f.x, cy = d.y + d.vy * tca - f.y, cm = Math.hypot(cx, cy);
        if (cm > f.r + 6) continue;
        ai.seen.add(d.id);
        if (rng.next() >= dodgeP) continue;
        let px, py;
        if (cm > 1) { px = -cx / cm; py = -cy / cm; } else { const vm = Math.sqrt(vv); px = -d.vy / vm; py = d.vx / vm; }
        if (!G.clearPath(f.x, f.y, Math.atan2(py, px), 120, f.r * 0.9)) { px = -px; py = -py; }
        inp.dash = true; inp.mx = px; inp.my = py;
        return;
      }
      if (ai.seen.size > 300) ai.seen.clear();
    }

    return function think(dt) {
      inp.dash = false;
      ai.next -= dt; ai.strafeT -= dt; ai.steerT -= dt; ai.wanderT -= dt;
      if (ai.strafeT <= 0) { ai.strafe = -ai.strafe; ai.strafeT = rng.range(0.7, 2.2); }
      if (ai.next <= 0) { ai.next = period * rng.range(0.8, 1.25); decide(); }
      if (ai.steerT <= 0) { ai.steerT = 1 / 30; steer(); }
      inp.mx = ai.dir[0]; inp.my = ai.dir[1];
      const T = ai.target;
      if (T && T.alive) {
        const dx = T.x - f.x, dy = T.y - f.y, d = Math.hypot(dx, dy), tt = (d / S.DART_V) * lead;
        inp.aim = Math.atan2(dy + T.vy * tt, dx + T.vx * tt) + ai.err;
        inp.fire = ai.vis && d < 620;
      } else {
        inp.fire = false;
        if (Math.hypot(inp.mx, inp.my) > 0.1) inp.aim = Math.atan2(inp.my, inp.mx);
      }
      // the practice target before the bell (the player's seat only)
      if (!G.started && f.human && G.dummy && G.dummy.alive) {
        const Dm = G.dummy;
        inp.aim = Math.atan2(Dm.y - f.y, Dm.x - f.x) + ai.err * 0.5;
        inp.fire = true;
      }
      dodge();
      return inp;
    };
  }

  root.TighteningBot = { brain };
})(typeof globalThis !== "undefined" ? globalThis : this);

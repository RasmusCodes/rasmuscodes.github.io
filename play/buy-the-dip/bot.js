// Buy the Dip: a player bot, for the demo behind the title card and for headless playtests. It plays like a
// careful human: before jumping it simulates a few jump lengths and takes one that lands on a candle; in the air
// it steers toward a safe landing. skill (0..1) sets how often it looks, how sloppy its timing is and whether it
// minds knives, bears and bulls.
(function (root) {
  "use strict";
  const S = root.BuyTheDipSim, { rng, lerp, approach, clamp } = root.ArcadeCore;
  const P = S.PHYS, PW = S.PW, PH = S.PH;

  // Forward model of the player with candle collisions only, stepped like the game (1/120 s). st: {x, y, vx, vy,
  // onGround}. o: {jump, hold (s of held jump), steer (-1, 0, 1), horizon (s), safeAfter (s): still on the ground
  // at this time counts as fine}. A landing reports how much of the player's box overlaps the candle.
  function predict(W, st, o) {
    let x = st.x, y = st.y, vx = st.vx, vy = st.vy, ground = st.onGround, blocked = false;
    let t = 0;
    const dt = 1 / 120;
    if (o.jump) { vy = -P.JUMP; ground = false; }
    while (t < o.horizon) {
      t += dt;
      if (ground && o.safeAfter !== undefined && t >= o.safeAfter) return { ok: true, grounded: true, landed: false, x, y, t, blocked };
      const dir = o.steer;
      if (dir) vx = approach(vx, dir * P.RUN, (ground ? P.ACC_G : P.ACC_A) * dt);
      else vx = approach(vx, 0, (ground ? P.DEC_G : P.DEC_A) * dt);
      if (!ground) vy = Math.min(vy + (vy < 0 && t < o.hold ? P.G_UP : P.G_DOWN) * dt, P.VMAX);
      let nx = x + vx * dt;
      for (const c of W.bodiesIn(nx - PW / 2, nx + PW / 2)) {
        const top = W.cTop(c), bot = W.cBot(c);
        if (!(top < y - 0.5 && bot > y - PH)) continue;
        if (ground && top >= y - P.STEP_ASSIST) { y = top; continue; }
        const l = c.x0 + S.BODY_L, r = c.x0 + S.BODY_R;
        nx = x <= (l + r) / 2 ? Math.min(nx, l - PW / 2 - 0.01) : Math.max(nx, r + PW / 2 + 0.01);
        vx = 0; blocked = true;
      }
      x = nx;
      if (ground) {
        const sup = W.bodiesIn(x - PW / 2 + 0.5, x + PW / 2 - 0.5).find((c) => Math.abs(W.cTop(c) - y) < 3);
        if (sup) { y = W.cTop(sup); continue; }
        ground = false; vy = P.G_DOWN * dt;
      }
      const ny = y + vy * dt;
      if (vy >= 0) {
        let land = null;
        for (const c of W.bodiesIn(x - PW / 2 + 0.5, x + PW / 2 - 0.5)) {
          const top = W.cTop(c);
          if (y <= top + 2 && ny >= top && (!land || top < W.cTop(land))) land = c;
        }
        if (land) {
          const overlap = Math.min(x + PW / 2, land.x0 + S.BODY_R) - Math.max(x - PW / 2, land.x0 + S.BODY_L);
          return { ok: true, landed: true, x, y: W.cTop(land), t, c: land, blocked, overlap };
        }
      } else {
        for (const c of W.bodiesIn(x - PW / 2 + 0.5, x + PW / 2 - 0.5)) {
          const bot = W.cBot(c);
          if (y - PH >= bot - 1 && ny - PH < bot) vy = 0;
        }
      }
      y = vy === 0 && ny < y ? y : ny;
      const s = W.surfaceAt(x);
      if (y > s + 260) return { ok: false, fell: true, x, y, t, blocked };
    }
    return { ok: ground, landed: false, grounded: ground, x, y, t, blocked };
  }

  function makeBot(skill = 0.7, seed = 7) {
    const R = rng(seed);
    const every = lerp(0.15, 0.03, skill);          // seconds between looks
    const sloppy = lerp(0.32, 0.04, skill);         // noise on how long it holds the jump
    const fatFinger = lerp(0.09, 0.0, skill);       // chance of a badly timed jump
    let nextLook = 0, holdLeft = 0, steer = 1, airSince = 0;
    const HOLDS = [0.04, 0.12, 0.2, 0.28, 0.36, 0.45, 0.56];
    const hazard = (W, x) => {
      let pen = 0;
      for (const b of W.bears) if (!b.gone && Math.abs(b.x - x) < 40) pen += 250;
      if (skill > 0.35) for (const k of W.knives) if (k.state === "warn" && Math.abs(k.x - x) < 26) pen += 120;
      return pen;
    };
    const landScore = (W, r) => {
      if (!r.ok || !r.landed) return -Infinity;
      let s = r.x - hazard(W, r.x);
      if (r.overlap < 8) s -= (8 - r.overlap) * 10;      // a corner landing may turn out to be a wall
      if (r.c && !r.c.green && !r.c.fixed) s -= 18;
      if (r.c) {
        // landing on the lip of a candle right before a gap is how runs end: keep a margin
        const nextGap = !W.solidAt(r.c.i + 1);
        const marginR = r.c.x0 + S.BODY_R - (r.x + PW / 2);
        if (nextGap && marginR < 10) s -= (10 - marginR) * 8;
        const prevGap = !W.solidAt(r.c.i - 1);
        const marginL = (r.x - PW / 2) - (r.c.x0 + S.BODY_L);
        if (prevGap && marginL < 4) s -= (4 - marginL) * 8;
      }
      return s;
    };
    let wasGround = true;
    return (W, dt) => {
      const p = W.p;
      const inp = { left: false, right: steer > 0, jump: holdLeft > 0, jumpPressed: false };
      if (p.dead) return inp;
      holdLeft = Math.max(0, holdLeft - dt);
      if (p.ride) { steer = 1; return { left: false, right: true, jump: false, jumpPressed: false }; }
      nextLook -= dt;
      if (!p.onGround) airSince += dt; else airSince = 0;
      if (p.onGround && !wasGround) nextLook = Math.min(nextLook, every * 0.3);   // just landed: look again soon
      wasGround = p.onGround;
      if (nextLook > 0) return inp;
      nextLook = every * R.range(0.7, 1.3);
      const st = { x: p.x, y: p.y, vx: p.vx, vy: p.vy, onGround: p.onGround };

      if (p.onGround) {
        // knives: stand still under a warning that sits just ahead
        if (skill > 0.35 && W.knives.some((k) => k.state === "warn" && k.x > p.x - 18 && k.x < p.x + 46 + p.vx * 0.2)) {
          steer = 0; return { left: false, right: false, jump: false, jumpPressed: false };
        }
        // a bull coming from behind: hop onto it
        if (skill > 0.5) {
          const b = W.bulls.find((q) => !q.gone && !q.done && q.x < p.x && p.x - q.x > 55 && p.x - q.x < 105);
          if (b && R.chance(0.6 + skill * 0.4)) { holdLeft = 0.2; steer = 1; return { left: false, right: true, jump: true, jumpPressed: true }; }
        }
        const look = every * 1.35 + 0.035;
        // keep running if we are still on solid ground after the next look, or we step down onto something safe
        const walk = predict(W, st, { jump: false, hold: 0, steer: 1, horizon: 1.8, safeAfter: look });
        const walkOk = !walk.blocked && (walk.grounded || (walk.landed && walk.overlap >= 8 && hazard(W, walk.x) === 0));
        const bearAhead = W.bears.some((b) => !b.gone && b.x > p.x && b.x - p.x < 46 + p.vx * look && Math.abs(b.y - p.y) < 34);
        if (walkOk && !bearAhead) { steer = 1; return { left: false, right: true, jump: false, jumpPressed: false }; }
        // pick the best jump
        let best = null, bestS = -Infinity;
        for (const hold of HOLDS) for (const sv of [1, 0]) {
          const r = predict(W, st, { jump: true, hold, steer: sv, horizon: 2.2 });
          const s = landScore(W, r) - (sv === 0 ? 4 : 0);
          if (s > bestS && r.x > p.x - 8) { bestS = s; best = { hold, sv }; }
        }
        if (!best) {
          if (walk.blocked) best = { hold: 0.56, sv: 1 };                   // a wall: jump anyway
          else { steer = 0; return { left: false, right: false, jump: false, jumpPressed: false }; } // wait at the edge
        }
        let hold = best.hold * (1 + R.gauss() * sloppy);
        if (R.chance(fatFinger)) hold = R.range(0, 0.56);
        holdLeft = clamp(hold, 0, 0.6);
        steer = best.sv;
        return { left: false, right: steer > 0, jump: true, jumpPressed: true };
      }

      // in the air: steer toward the best landing
      let bestS = -Infinity, bestSteer = steer;
      for (const sv of [1, 0, -1]) {
        const r = predict(W, st, { jump: false, hold: p.launch ? 9 : holdLeft, steer: sv, horizon: 2.2 });
        const s = landScore(W, r) - (sv === steer ? 0 : 3);
        if (s > bestS) { bestS = s; bestSteer = sv; }
      }
      steer = bestSteer;
      return { left: steer < 0, right: steer > 0, jump: holdLeft > 0, jumpPressed: false };
    };
  }

  root.BuyTheDipBot = { makeBot, predict };
})(typeof globalThis !== "undefined" ? globalThis : this);

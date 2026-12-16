// The Fed Put autopilot: it plays the title-screen demo and the playtests. Skill (0 to 1) sets how far off its flip
// timing is, how often it misses a ball altogether and whether it nudges a ball that is heading down the middle.
(function (root) {
  "use strict";
  const C = root.ArcadeCore, S = root.FedPutSim;

  function autopilot(T, skill = 0.7, seed = 7) {
    const rng = C.rng((seed >>> 0) || 7);
    const sigma = C.lerp(0.05, 0.009, skill);      // timing error, seconds
    const missP = C.lerp(0.3, 0.02, skill);        // chance of not reacting to a ball at all
    const nudgeP = C.lerp(0, 0.55, skill);
    const fl = T.flippers.map(() => ({ at: -1, hold: 0, cd: 0, miss: false, seen: false }));
    let t = 0, target = -1, nudgeCd = 0;
    const FL = S.FL, R = S.R;
    // distance from (x, y) to a flipper at rest, and where along it
    const zone = (f, x, y) => {
      const tx = f.px + f.side * Math.cos(FL.rest) * FL.len, ty = f.py + Math.sin(FL.rest) * FL.len;
      const abx = tx - f.px, aby = ty - f.py;
      let u = ((x - f.px) * abx + (y - f.py) * aby) / (abx * abx + aby * aby);
      const above = (x - f.px) * aby - (y - f.py) * abx;           // which side of the flipper line
      u = C.clamp(u, 0, 1);
      return [Math.hypot(x - (f.px + abx * u), y - (f.py + aby * u)), u, f.side * above];
    };
    return (dt) => {
      t += dt;
      const inp = { left: false, right: false, launch: false, nudge: false };
      const waiting = T.balls.find((b) => b.waiting);
      if (waiting) {
        if (target < 0) target = skill > 0.6 && rng.chance(0.5) ? rng.range(0.2, 0.3) : rng.range(0.3, 1);
        if (T.plunger < target) inp.launch = true; else target = -1;
      }
      const g = T.g;
      const live = T.balls.filter((b) => !b.waiting && !b.held);
      T.flippers.forEach((f, i) => {
        const s = fl[i];
        s.cd -= dt;
        if (s.hold > 0) { s.hold -= dt; if (s.hold <= 0) s.cd = 0.1; }
        // the first moment, within a quarter second, that a ball reaches the flipper's sweet spot
        let when = -1;
        for (const b of live) {
          for (let tau = 0; tau <= 0.25; tau += 0.005) {
            const x = b.x + b.vx * tau, y = b.y + b.vy * tau + 0.5 * g * tau * tau;
            const [d, u, side] = zone(f, x, y);
            if (d < R + FL.rad + 8 && u > 0.28 && side > 0) { if (when < 0 || tau < when) when = tau; break; }
          }
        }
        if (when < 0) { s.seen = false; s.miss = false; if (s.at >= 0 && s.at - t > 0.06) s.at = -1; }
        else if (!s.seen && s.hold <= 0 && s.cd <= 0) {
          s.seen = true;
          const fast = live.reduce((m, bb) => Math.max(m, Math.hypot(bb.vx, bb.vy)), 0);
          s.miss = rng.chance(missP * C.clamp(fast / 1400, 0.15, 1.6));   // a slow ball is hard to miss
          if (!s.miss) s.at = t + Math.max(0, when - 0.018 + rng.gauss() * sigma);
        }
        if (s.at >= 0 && t >= s.at) { s.at = -1; s.hold = rng.range(0.16, 0.3); }
        if (s.hold > 0) { if (f.side > 0) inp.left = true; else inp.right = true; }
      });
      // a ball heading down the middle: nudge, if the table can take it
      nudgeCd -= dt;
      if (nudgeCd <= 0 && T.tilt < 1 && !T.tilted) {
        for (const b of live) {
          const x = b.x + b.vx * 0.1, y = b.y + b.vy * 0.1;
          if (b.vy > 0 && y > 912 && Math.abs(x - 280) < 30) { nudgeCd = 1.5; if (rng.chance(nudgeP)) inp.nudge = true; break; }
        }
      }
      return inp;
    };
  }

  root.FedPutBot = { autopilot };
})(typeof globalThis !== "undefined" ? globalThis : this);

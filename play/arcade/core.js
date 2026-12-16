// Arcade core: the parts of the arcade kit with no DOM, shared by the games' simulations (which also run
// headless in tests): a seedable random generator, small math helpers and money formatting.
(function (root) {
  "use strict";

  // mulberry32: fast, seedable, good enough for games. Same seed, same game.
  const rng = (seed) => {
    let a = (seed >>> 0) || 0x9e3779b9;
    const next = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let spare = null;
    return {
      next,
      range: (lo, hi) => lo + (hi - lo) * next(),
      int: (lo, hi) => lo + Math.floor((hi - lo + 1) * next()),
      pick: (arr) => arr[Math.floor(next() * arr.length)],
      chance: (p) => next() < p,
      sign: () => (next() < 0.5 ? -1 : 1),
      gauss: () => {
        if (spare !== null) { const s = spare; spare = null; return s; }
        let u = 0, v = 0;
        while (u === 0) u = next();
        while (v === 0) v = next();
        const m = Math.sqrt(-2 * Math.log(u));
        spare = m * Math.sin(2 * Math.PI * v);
        return m * Math.cos(2 * Math.PI * v);
      },
      shuffle: (arr) => {
        for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
        return arr;
      },
    };
  };

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
  const smooth = (t) => t * t * (3 - 2 * t);
  const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

  // Money in dollars: "$950", "$12,400", "$3.20M", "$41.5M", "$1.24bn".
  const money = (v, opts = {}) => {
    const neg = v < 0, a = Math.abs(v);
    let s;
    if (a >= 1e9) s = (a / 1e9).toFixed(a >= 1e11 ? 0 : a >= 1e10 ? 1 : 2) + "bn";
    else if (a >= 1e7 || (opts.short && a >= 1e6)) s = (a / 1e6).toFixed(a >= 1e8 ? 0 : 1) + "M";
    else if (opts.short && a >= 1e4) s = (a / 1e3).toFixed(0) + "k";
    else s = Math.round(a).toLocaleString("en-US");
    const sign = neg ? "−" : opts.plus && v > 0 ? "+" : "";
    return sign + "$" + s;
  };
  const int = (v) => Math.round(v).toLocaleString("en-US");

  root.ArcadeCore = { rng, clamp, lerp, approach, smooth, angDiff, dist2, money, int };
})(typeof globalThis !== "undefined" ? globalThis : this);

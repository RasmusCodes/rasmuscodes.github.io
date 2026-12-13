// Small helpers shared by the games. No dependencies.
window.Kit = (() => {
  "use strict";

  // Best scores live in this browser only.
  const best = (slug, score, higherIsBetter = true) => {
    const key = `play:${slug}:best`;
    let prev = null;
    try { const v = localStorage.getItem(key); prev = v === null ? null : Number(v); } catch (e) { /* storage off */ }
    const isNew = prev === null || (higherIsBetter ? score > prev : score < prev);
    if (isNew && score !== null && score !== undefined && Number.isFinite(score)) {
      try { localStorage.setItem(key, String(score)); } catch (e) { /* storage off */ }
    }
    return { best: isNew ? score : prev, prev, isNew };
  };
  const peekBest = (slug) => {
    try { const v = localStorage.getItem(`play:${slug}:best`); return v === null ? null : Number(v); } catch (e) { return null; }
  };

  const money = (v, d = 0) => {
    const s = Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
    return (v < 0 ? "−$" : "$") + s;
  };
  const signedMoney = (v, d = 0) => (v > 0 ? "+" : "") + money(v, d);
  const num = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(d);
  const signed = (v, d = 1) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d);
  const pct = (v, d = 1) => signed(v * 100, d) + "%";
  const cls = (v) => (v > 0 ? "up" : v < 0 ? "down" : "");

  // Gaussian draws (Box-Muller) and a seedable generator for repeatable rounds.
  const rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const normal = (rand = Math.random) => {
    let u = 0, v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  // Standard normal CDF (Abramowitz-Stegun 7.1.26 via erf), accurate to about 1e-7.
  const ncdf = (x) => {
    const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
    return x >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
  };

  // A plain SVG line chart: series = [{values, color, width, dash, label}], optional hlines = [{y, label, color}].
  const chart = (svg, series, opts = {}) => {
    const W = opts.width || 640, H = opts.height || 260, pad = { l: 52, r: 14, t: 12, b: 24 };
    const all = series.flatMap((s) => s.values).concat((opts.hlines || []).map((h) => h.y)).filter(Number.isFinite);
    const log = !!opts.log;
    const tf = (v) => (log ? Math.log10(Math.max(v, 1e-9)) : v);
    let lo = Math.min(...all.map(tf)), hi = Math.max(...all.map(tf));
    if (opts.min !== undefined) lo = Math.min(lo, tf(opts.min));
    if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
    const span = hi - lo; lo -= span * 0.06; hi += span * 0.06;
    const n = Math.max(...series.map((s) => s.values.length), 2);
    const nMax = opts.xMax || n - 1;
    const x = (i) => pad.l + (i / nMax) * (W - pad.l - pad.r);
    const y = (v) => pad.t + (1 - (tf(v) - lo) / (hi - lo)) * (H - pad.t - pad.b);
    const fmt = opts.fmt || ((v) => v.toFixed(0));
    const ticks = [];
    for (let k = 0; k <= 4; k++) {
      const tv = lo + (k / 4) * (hi - lo);
      ticks.push(log ? Math.pow(10, tv) : tv);
    }
    let out = `<line class="axis" x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}"/>`;
    for (const tv of ticks) {
      out += `<line class="grid" x1="${pad.l}" y1="${y(tv)}" x2="${W - pad.r}" y2="${y(tv)}"/><text x="${pad.l - 6}" y="${y(tv) + 4}" text-anchor="end">${fmt(tv)}</text>`;
    }
    for (const h of opts.hlines || []) {
      out += `<line x1="${pad.l}" y1="${y(h.y)}" x2="${W - pad.r}" y2="${y(h.y)}" stroke="${h.color || "#8d8a83"}" stroke-dasharray="5 4" stroke-width="1.5"/>`;
      if (h.label) out += `<text x="${W - pad.r - 4}" y="${y(h.y) - 5}" text-anchor="end" style="fill:${h.color || "#8d8a83"}">${h.label}</text>`;
    }
    if (opts.xLabel) out += `<text x="${W - pad.r}" y="${H - 6}" text-anchor="end">${opts.xLabel}</text>`;
    for (const s of series) {
      if (!s.values.length) continue;
      const pts = s.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
      out += `<polyline fill="none" stroke="${s.color}" stroke-width="${s.width || 2}" stroke-linejoin="round" stroke-linecap="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ""} points="${pts}"/>`;
      if (s.label) {
        const last = s.values.length - 1;
        out += `<text x="${Math.min(x(last) + 4, W - pad.r)}" y="${y(s.values[last]) - 6}" text-anchor="end" style="fill:${s.color}">${s.label}</text>`;
      }
    }
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = out;
  };

  const flash = (el, up) => {
    if (!el) return;
    el.classList.remove("g-flash-up", "g-flash-down");
    void el.offsetWidth;
    el.classList.add(up ? "g-flash-up" : "g-flash-down");
  };

  const $ = (s, el = document) => el.querySelector(s);

  // Inside a frame on a project page (or with ?embed=1): drop the top bar's back link, send links to the top
  // window and tell the page how tall the content is, so the frame fits it.
  let embedded = new URLSearchParams(location.search).has("embed");
  try { embedded = embedded || window.self !== window.top; } catch (e) { embedded = true; }
  if (embedded) {
    document.documentElement.classList.add("g-embed");
    const base = document.createElement("base");
    base.target = "_top";
    document.head.appendChild(base);
    const post = () => {
      const h = Math.ceil(document.body.getBoundingClientRect().height);
      try { window.parent.postMessage({ type: "rc-embed-height", height: h }, location.origin); } catch (e) { /* no parent */ }
    };
    if ("ResizeObserver" in window) new ResizeObserver(post).observe(document.body);
    window.addEventListener("load", post);
    post();
  }

  return { best, peekBest, money, signedMoney, num, signed, pct, cls, rng, normal, ncdf, chart, flash, $, embedded };
})();

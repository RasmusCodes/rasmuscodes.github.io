// RL Trading Lab demo: a leaky moving average on a simulated random walk, and the lab's real holdout result.
// The random walk and the rule run here; the holdout numbers come from data.js (demo-src/rl-trading-lab/extract.py).
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const { $ } = Kit;
  const YEAR = 252, YEARS = 10, T = YEAR * YEARS, WIN = 21, PRE = WIN - 1, MAXK = 10;
  const TOTAL = PRE + T + MAXK + 2;
  const CHECKS = 200;
  // 95% range of a five-year annualised Sharpe ratio when the true value is zero: 1.96 * sqrt(252 / 1260).
  const NOISE = Math.round(19.6 * Math.sqrt(YEAR / (T / 2))) / 10;

  const num = (v, d = 1) => { const s = Math.abs(v).toFixed(d); return (v < 0 && +s !== 0 ? "−" : "") + s; };
  const widthOf = (el) => Math.max(260, Math.floor(el.clientWidth));
  const set = (svg, W, H, html) => { svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H); svg.innerHTML = html; };

  let walk = null, k = 0, res = null;

  // ---------------------------------------------------------------- the random walk (the lab's negative control)
  // i.i.d. normal log returns with the drift and volatility of rlt/data/synthetic.py's "gbm" market.
  function makeWalk(seed) {
    const rand = Kit.rng(seed);
    const s = D.gbm.sigma / Math.sqrt(YEAR), m = D.gbm.mu / YEAR - 0.5 * s * s;
    const C = new Float64Array(TOTAL), S = new Float64Array(TOTAL + 1);
    let lc = Math.log(100);
    for (let t = 0; t < TOTAL; t++) {
      if (t > 0) lc += m + s * Kit.normal(rand);
      C[t] = Math.exp(lc);
      S[t + 1] = S[t] + C[t];
    }
    return { C, S, seed };
  }

  // Distance of today's close to a 21-day average whose window ends k days after today.
  // k = 0 is the honest trailing average; k = 10 is the centred average the lab planted.
  const feature = (w, t, k) => Math.log(w.C[t] / ((w.S[t + k + 1] - w.S[t + k + 1 - WIN]) / WIN));

  const sharpe = (x) => {
    let m = 0;
    for (const v of x) m += v;
    m /= x.length;
    let q = 0;
    for (const v of x) q += (v - m) * (v - m);
    const sd = Math.sqrt(q / (x.length - 1));
    return sd > 0 ? (m / sd) * Math.sqrt(YEAR) : 0;
  };

  // The rule: long when the price is below its average, short when above. Decide at the close of day t,
  // hold through day t + 1. No costs.
  function run(w, k) {
    const ret = new Float64Array(T), bh = new Float64Array(T);
    const eq = new Float64Array(T + 1), eqB = new Float64Array(T + 1);
    eq[0] = 1; eqB[0] = 1;
    for (let i = 0; i < T; i++) {
      const t = PRE + i;
      const r = w.C[t + 1] / w.C[t] - 1;
      const pos = feature(w, t, k) < 0 ? 1 : -1;
      ret[i] = pos * r;
      bh[i] = r;
      eq[i + 1] = eq[i] * (1 + ret[i]);
      eqB[i + 1] = eqB[i] * (1 + r);
    }
    const half = T / 2;
    // Causality test, as in the lab: cut the history after day t, recompute the feature, compare.
    const rand = Kit.rng(w.seed ^ 0x5bd1e995);
    let changed = 0;
    for (let c = 0; c < CHECKS; c++) {
      const t = PRE + Math.floor(rand() * T);
      const full = feature(w, t, k);
      const cut = t + k <= t ? feature(w, t, k) : NaN; // the window needs days after t that no longer exist
      if (!(cut === full)) changed += 1;
    }
    return { eq, eqB, val: sharpe(ret.subarray(0, half)), test: sharpe(ret.subarray(half)), all: sharpe(ret), bh: sharpe(bh), changed };
  }

  // ---------------------------------------------------------------- equity chart (log scale)
  // Round tick values on a log axis: decades for wide ranges, finer steps for narrow ones.
  function logTicks(lo, hi) {
    const SETS = [[1], [1, 2, 5], [1, 1.5, 2, 3, 5, 7], [1, 1.2, 1.4, 1.6, 1.8, 2, 2.5, 3, 4, 5, 6, 7, 8, 9]];
    const cands = (ms) => {
      const out = [];
      for (let e = Math.floor(Math.log10(lo)) - 1; e <= Math.ceil(Math.log10(hi)); e++) {
        for (const m of ms) { const v = +(m * Math.pow(10, e)).toPrecision(6); if (v >= lo && v <= hi) out.push(v); }
      }
      return out;
    };
    let best = [];
    for (const s of SETS) { best = cands(s); if (best.length >= 3) break; }
    while (best.length > 7) best = best.filter((_, i) => i % 2 === 0);
    return best;
  }
  const money = (v) => {
    const t = (x) => (Number.isInteger(+x.toFixed(6)) ? x.toFixed(0) : x.toFixed(1));
    if (v >= 1e6) return `$${t(v / 1e6)}m`;
    if (v >= 1e3) return `$${t(v / 1e3)}k`;
    if (v >= 1) return `$${t(v)}`;
    return `$${v.toFixed(v >= 0.1 ? 1 : 2)}`;
  };

  function drawEq() {
    const svg = $("#eq");
    const W = widthOf($("#eq-wrap"));
    const H = W < 420 ? 210 : 230;
    const pad = { l: 48, r: 10, t: 20, b: 24 };
    const step = Math.max(1, Math.floor(T / 500));
    const pts = (a) => { const o = []; for (let i = 0; i <= T; i += step) o.push([i, a[i]]); if (o[o.length - 1][0] !== T) o.push([T, a[T]]); return o; };
    const A = pts(res.eq), B = pts(res.eqB);
    let lo = Infinity, hi = -Infinity;
    for (const [, v] of A.concat(B)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    lo = Math.min(lo, 0.8); hi = Math.max(hi, 1.5);
    const L0 = Math.log10(lo) - 0.04, L1 = Math.log10(hi) + 0.04;
    const x = (i) => pad.l + (i / T) * (W - pad.l - pad.r);
    const y = (v) => pad.t + (1 - (Math.log10(v) - L0) / (L1 - L0)) * (H - pad.t - pad.b);
    let h = "";
    for (const v of logTicks(Math.pow(10, L0), Math.pow(10, L1))) {
      h += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text x="${pad.l - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${money(v)}</text>`;
    }
    h += `<line class="axis" x1="${pad.l}" x2="${W - pad.r}" y1="${H - pad.b}" y2="${H - pad.b}"/>`;
    const endLabelLeft = W - pad.r - 8 * 6.8; // "10 years" at about 6.8 px a character
    for (let yr = 0; yr < YEARS; yr += 2) {
      if (x(yr * YEAR) + 8 < endLabelLeft) h += `<text x="${x(yr * YEAR).toFixed(1)}" y="${H - 6}" text-anchor="middle">${yr}</text>`;
    }
    h += `<text x="${W - pad.r}" y="${H - 6}" text-anchor="end">10 years</text>`;
    const xs = x(T / 2);
    h += `<line class="split" x1="${xs}" x2="${xs}" y1="${pad.t - 6}" y2="${H - pad.b}"/>`;
    h += `<text class="seg" x="${xs - 6}" y="${pad.t - 8}" text-anchor="end">validation</text><text class="seg" x="${xs + 6}" y="${pad.t - 8}">test</text>`;
    const line = (P, cls) => `<polyline class="${cls}" points="${P.map(([i, v]) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}"/>`;
    h += line(B, "bh") + line(A, "rule");
    set(svg, W, H, h);
    svg.classList.add("eq");
    svg.setAttribute("aria-label", `Growth of one dollar over ten simulated years: the rule ends at ${money(res.eq[T])}, buy and hold at ${money(res.eqB[T])}`);
  }

  // ---------------------------------------------------------------- holdout dot plot
  function drawDots() {
    const svg = $("#dots");
    const W = widthOf($("#dots-wrap"));
    const rows = D.rows, rh = 22;
    const pad = { l: 100, r: 38, t: 8, b: 26 }; // room for "Buy and hold" in bold
    const H = pad.t + rows.length * rh + pad.b;
    const lo = -1.25, hi = 1.55;
    const x = (v) => pad.l + ((v - lo) / (hi - lo)) * (W - pad.l - pad.r);
    const band = D.randomBand;
    let h = `<rect class="band" x="${x(band.lo).toFixed(1)}" y="${pad.t}" width="${(x(band.hi) - x(band.lo)).toFixed(1)}" height="${rows.length * rh}"><title>Random positions on the same holdout: 90% of ${band.n} seeds between ${num(band.lo, 2)} and ${num(band.hi, 2)}</title></rect>`;
    for (const v of [-1, -0.5, 0, 0.5, 1, 1.5]) {
      h += `<line class="${v === 0 ? "zero" : "grid"}" x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" y1="${pad.t}" y2="${pad.t + rows.length * rh}"/>`;
      if (W >= 360 || Number.isInteger(v)) h += `<text x="${x(v).toFixed(1)}" y="${H - 8}" text-anchor="middle">${num(v, Number.isInteger(v) ? 0 : 1)}</text>`;
    }
    const bh = rows[0];
    h += `<line class="bh-line" x1="${x(bh.hold).toFixed(1)}" x2="${x(bh.hold).toFixed(1)}" y1="${pad.t}" y2="${pad.t + rows.length * rh}"/>`;
    rows.forEach((r, i) => {
      const cy = pad.t + i * rh + rh / 2;
      const isBh = r.kind === "baseline";
      const tip = `${r.label}: holdout Sharpe ${num(r.hold, 2)} (95% interval ${num(r.lo, 2)} to ${num(r.hi, 2)}); ` +
        (r.dev === null ? "no separate development run (tuned on development data)" : `development 2007–18: ${num(r.dev, 2)}`);
      h += `<g><title>${tip}</title><rect class="hit" x="0" y="${cy - rh / 2}" width="${W}" height="${rh}"/>`;
      h += `<text class="row-label${isBh ? " bh" : ""}" x="${pad.l - 8}" y="${cy + 4}" text-anchor="end">${r.label}</text>`;
      h += `<line class="ci${isBh ? " bh" : ""}" x1="${x(r.lo).toFixed(1)}" x2="${x(r.hi).toFixed(1)}" y1="${cy}" y2="${cy}"/>`;
      if (r.dev !== null) h += `<circle class="dev" cx="${x(r.dev).toFixed(1)}" cy="${cy}" r="4.2"/>`;
      h += `<circle class="hold${isBh ? " bh" : ""}" cx="${x(r.hold).toFixed(1)}" cy="${cy}" r="4.8"/>`;
      h += `<text class="val" x="${W - 2}" y="${cy + 4}" text-anchor="end">${num(r.hold, 2)}</text></g>`;
    });
    h += `<line class="axis" x1="${pad.l}" x2="${W - pad.r}" y1="${pad.t + rows.length * rh}" y2="${pad.t + rows.length * rh}"/>`;
    set(svg, W, H, h);
  }

  // ---------------------------------------------------------------- text
  function explain() {
    const L = D.leak;
    const s = res.test;
    if (k === 0) {
      return `Trailing average: today and the 20 days before. The rule sees only the past, so on a random walk its Sharpe ratio is noise around zero: over five years, luck alone spreads it between about −${NOISE} and ${NOISE}. In my lab, PPO without a leak scored ${num(L.gbmNone, 2)} on the same kind of walk.`;
    }
    if (k === MAXK) {
      return `Centred average: 10 days back and 10 ahead, the leak I planted in my lab. My PPO agent reached a test Sharpe of <b>${num(L.gbmCentred, 1)}</b> with it on a random walk (validation ${num(L.gbmCentredVal, 1)}) and ${num(L.spyCentred, 1)} on SPY. A validation/test split does not catch it, because both halves leak.`;
    }
    const days = k === 1 ? "the next day" : `the next ${k} days`;
    if (s < NOISE) {
      return `The window now includes ${days}. That is already a real edge, but five years of data cannot tell it from luck yet. Slide further.`;
    }
    if (s < 2) {
      return `The window now includes ${days}. Nothing else changed, yet the rule "predicts" a random walk. A Sharpe ratio like this looks like a real strategy, which is what makes small leaks dangerous.`;
    }
    return `The window now includes ${days}. Nothing else changed, and the rule looks like a money machine. I treat anything above about 2 on daily data as a bug until proven otherwise.`;
  }

  function paint() {
    res = run(walk, k);
    $("#peek-v").textContent = k;
    $("#peek").setAttribute("aria-valuetext", k === 0 ? "0 days, honest" : `${k} day${k === 1 ? "" : "s"} ahead`);
    $("#k0").setAttribute("aria-pressed", k === 0 ? "true" : "false");
    $("#k10").setAttribute("aria-pressed", k === MAXK ? "true" : "false");
    const put = (id, v) => { $(id).textContent = num(v, 1); };
    put("#s-val", res.val);
    put("#s-test", res.test);
    $("#s-bh").textContent = num(res.bh, 1);
    const pass = res.changed === 0;
    $("#check").innerHTML = pass
      ? `Causality test (cut the history after each day, recompute): <b class="up">pass</b>, the feature is unchanged on all ${CHECKS} checked days.`
      : `Causality test (cut the history after each day, recompute): <b class="down">fail</b>, the feature changes on ${res.changed} of ${CHECKS} checked days.`;
    $("#explain").innerHTML = explain();
    drawEq();
  }

  function newWalk() {
    walk = makeWalk((Math.random() * 4294967296) >>> 0);
    paint();
  }

  // ---------------------------------------------------------------- static text from the lab's results
  const rows = D.rows, bh = rows[0];
  const agents = rows.filter((r) => r.kind === "RL");
  const best = Math.max(...agents.map((r) => r.hold)), worst = Math.min(...agents.map((r) => r.hold));
  $("#sum").innerHTML = `Buy and hold <b>${num(bh.hold, 2)}</b>; the ten RL configurations ${num(best, 2)} down to ${num(worst, 2)}, every one below it. ` +
    `The development leaders (TD3, Double DQN, Q-learning) fell to the bottom: rank correlation ${num(D.rankCorr, 2)}.`;
  $("#note").textContent = `The walk is simulated in your browser: independent daily returns with ${Math.round(D.gbm.mu * 100)}% yearly drift and ${Math.round(D.gbm.sigma * 100)}% volatility, like the lab's random-walk control. ` +
    `The rule goes long when the price is below the average and short when it is above, trades at each close, holds one day and pays no costs. The holdout Sharpe ratios are my lab's results after costs, with 95% bootstrap intervals; development is the 2007–18 walk-forward test.`;

  // ---------------------------------------------------------------- wiring
  $("#peek").addEventListener("input", () => { k = +$("#peek").value; paint(); });
  $("#k0").addEventListener("click", () => { k = 0; $("#peek").value = 0; paint(); });
  $("#k10").addEventListener("click", () => { k = MAXK; $("#peek").value = MAXK; paint(); });
  $("#walk").addEventListener("click", newWalk);

  let lastW = 0, raf = 0;
  const onResize = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const w = $("#eq-wrap").clientWidth + $("#dots-wrap").clientWidth;
      if (w !== lastW) { lastW = w; if (res) drawEq(); drawDots(); }
    });
  };
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(onResize);
    ro.observe($("#eq-wrap"));
    ro.observe($("#dots-wrap"));
  } else window.addEventListener("resize", onResize);
  lastW = $("#eq-wrap").clientWidth + $("#dots-wrap").clientWidth;
  drawDots();
  newWalk();
})();

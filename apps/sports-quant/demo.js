// Sports Quant demo: bet my NBA model against Kalshi's closing price, and compare forecasts with the close.
// Every figure comes from data.js (demo-src/sports-quant/extract.py, aggregates of the project's outputs);
// the replays draw game results in the browser at the closing probabilities.
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const { $ } = Kit;
  const REPLAYS = 1000;
  const LO = -0.16, HI = 0.16, STEP = 0.01; // histogram range: return on the money staked
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const sgn = (v, d) => { const s = Math.abs(v).toFixed(d); return (+s === 0 ? "" : v < 0 ? "−" : "+") + s; };
  const fix = (v, d) => { const s = Math.abs(v).toFixed(d); return (v < 0 && +s !== 0 ? "−" : "") + s; };
  const pct = (v, d = 1) => sgn(v * 100, d) + "%";
  const cents = (v) => sgn(v * 100, 2);
  const comma = (n) => n.toLocaleString("en-US");
  const widthOf = (el) => Math.max(260, Math.floor(el.clientWidth));
  const set = (svg, W, H, html) => { svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H); svg.innerHTML = html; };
  const put = (sel, text) => { const el = $(sel); if (el.textContent !== text) el.textContent = text; };

  let when = "t24h", fee = true, league = "nba";
  let wins = null, shown = REPLAYS, timer = 0;

  // ---------------------------------------------------------------- the bets (ten bins of the backtest ledger)
  // bins: [bets, mean ask paid, mean taker fee, mean closing probability, mean model probability]
  function totals(key) {
    const s = D.bets[key];
    let n = 0, price = 0, f = 0, pc = 0, pm = 0;
    for (const [k, pr, fe, c, m] of s.bins) { n += k; price += k * pr; f += k * fe; pc += k * c; pm += k * m; }
    return { n, price, fee: f, pclose: pc, model: (pm - price) / n };
  }

  // Each replay redraws every game's result at its closing probability. A contract pays $1, so only the
  // number of winning bets matters.
  function drawWins(key, seed) {
    const rand = Kit.rng(seed);
    const out = new Int32Array(REPLAYS);
    for (let r = 0; r < REPLAYS; r++) {
      let w = 0;
      for (const b of D.bets[key].bins) { const k = b[0], c = b[3]; for (let i = 0; i < k; i++) if (rand() < c) w++; }
      out[r] = w;
    }
    return out;
  }

  function returns() {
    const t = totals(when);
    const cost = t.price + (fee ? t.fee : 0);
    return { rets: Array.from(wins, (w) => (w - cost) / cost), expected: (t.pclose - cost) / cost, t };
  }

  // ---------------------------------------------------------------- per-contract bars, in cents
  function drawPer() {
    const s = D.bets[when];
    const t = totals(when);
    const feeC = s.clv - s.net; // the project's own figures: net = closing-price edge minus fee
    $("#per-h").innerHTML = `The model expects each bet to be worth <b>about ${Math.round(t.model * 100)} cents</b> more than its price. At the closing price, in cents per $1 contract:`;
    const rows = [
      { lab: "Edge at the close", v: s.clv, ci: [s.clvLo, s.clvHi] },
      { lab: "Kalshi taker fee", v: fee ? -feeC : 0, off: !fee },
      { lab: "Net per contract", v: fee ? s.net : s.clv, net: true },
    ];
    const W = widthOf($("#per-wrap"));
    const labW = W < 400 ? 124 : 142, valW = 64, rh = 26, pad = { t: 4, b: 20 };
    const H = pad.t + rows.length * rh + pad.b;
    const lo = -0.02, hi = 0.02;
    const x = (v) => labW + ((v - lo) / (hi - lo)) * (W - labW - valW);
    let h = "";
    for (const v of [-0.02, -0.01, 0, 0.01, 0.02]) {
      h += `<line class="grid" x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" y1="${pad.t}" y2="${pad.t + rows.length * rh}"/>`;
      h += `<text x="${x(v).toFixed(1)}" y="${H - 6}" text-anchor="middle">${v === 0 ? "0" : sgn(v * 100, 0)}</text>`;
    }
    rows.forEach((r, i) => {
      const cy = pad.t + i * rh + rh / 2;
      const x0 = x(0), x1 = x(Math.max(lo, Math.min(hi, r.v)));
      const cls = r.net ? (r.v >= 0 ? "net-pos" : "net-neg") : r.v >= 0 ? "pos" : "neg";
      h += `<g class="${r.net ? "row-net" : ""}"><text class="lab" x="0" y="${cy + 4}">${r.lab}</text>`;
      if (!r.off) h += `<rect class="bar ${cls}" x="${Math.min(x0, x1).toFixed(1)}" y="${cy - 7}" width="${Math.max(1, Math.abs(x1 - x0)).toFixed(1)}" height="14"/>`;
      if (r.ci) h += `<line class="ci" x1="${x(r.ci[0]).toFixed(1)}" x2="${x(r.ci[1]).toFixed(1)}" y1="${cy}" y2="${cy}"><title>95% interval ${cents(r.ci[0])} to ${cents(r.ci[1])} cents</title></line>`;
      h += `<text class="val${r.off ? " off" : ""}" x="${W - 2}" y="${cy + 4}" text-anchor="end">${r.off ? "not paid" : cents(r.v)}</text></g>`;
    });
    h += `<line class="zero" x1="${x(0).toFixed(1)}" x2="${x(0).toFixed(1)}" y1="${pad.t}" y2="${pad.t + rows.length * rh}"/>`;
    set($("#per"), W, H, h);
  }

  // ---------------------------------------------------------------- replay histogram
  function drawHist() {
    const { rets, expected, t } = returns();
    const W = widthOf($("#hist-wrap"));
    const H = W < 420 ? 108 : 114;
    const pad = { l: 8, r: 8, t: 18, b: 20 };
    const nb = Math.round((HI - LO) / STEP);
    const counts = new Array(nb).fill(0);
    for (let i = 0; i < shown; i++) counts[Math.max(0, Math.min(nb - 1, Math.floor((rets[i] - LO) / STEP)))] += 1;
    // The numbers cover all replays at once; only the bars fill in while the replays play.
    let sum = 0, up = 0;
    for (const v of rets) { sum += v; if (v > 0) up += 1; }
    const m = sum / REPLAYS, share = Math.round((100 * up) / REPLAYS);
    const ymax = Math.max(150, ...counts);
    const x = (v) => pad.l + ((v - LO) / (HI - LO)) * (W - pad.l - pad.r);
    const base = H - pad.b, top = pad.t;
    let h = "";
    for (let i = 0; i < nb; i++) {
      if (!counts[i]) continue;
      const a = LO + i * STEP, x0 = x(a) + 0.5, w = Math.max(1, x(a + STEP) - x(a) - 1);
      const bh = (counts[i] / ymax) * (base - top);
      h += `<rect class="bar${a + STEP / 2 > 0 ? " win" : ""}" x="${x0.toFixed(1)}" y="${(base - bh).toFixed(1)}" width="${w.toFixed(1)}" height="${bh.toFixed(1)}"><title>${counts[i]} replays with a return from ${pct(a, 0)} to ${pct(a + STEP, 0)}</title></rect>`;
    }
    h += `<line class="axis" x1="${pad.l}" x2="${W - pad.r}" y1="${base}" y2="${base}"/>`;
    const ticks = W < 400 ? [-0.1, 0, 0.1] : [-0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15];
    for (const v of ticks) h += `<text x="${x(v).toFixed(1)}" y="${H - 6}" text-anchor="middle">${v === 0 ? "0" : pct(v, 0)}</text>`;
    h += `<line class="zero" x1="${x(0).toFixed(1)}" x2="${x(0).toFixed(1)}" y1="${top - 4}" y2="${base}"/>`;
    const xm = x(Math.max(LO, Math.min(HI, m)));
    const anchor = xm < W * 0.25 ? "start" : xm > W * 0.75 ? "end" : "middle";
    h += `<line class="mean" x1="${xm.toFixed(1)}" x2="${xm.toFixed(1)}" y1="${top - 2}" y2="${base}"/>`;
    h += `<text class="mean-lab" x="${xm.toFixed(1)}" y="${top - 7}" text-anchor="${anchor}">average ${pct(m)}</text>`;
    set($("#hist"), W, H, h);
    $("#hist").setAttribute("aria-label", `Return on the money staked in ${comma(REPLAYS)} replays: average ${pct(m)}, ${share}% of replays in profit; expected ${pct(expected)} at closing prices`);
    put("#s-n", comma(t.n));
    put("#s-mean", pct(m));
    $("#s-mean").className = m < 0 ? "down" : "up";
    put("#s-win", `${share}%`);
  }

  // ---------------------------------------------------------------- text
  function verdict() {
    const s = D.bets[when], k = s.kelly;
    const feeC = s.clv - s.net;
    const kelly = `My pre-registered quarter-Kelly strategy returned ${pct(k.roi)} (95% CI ${pct(k.lo)} to ${pct(k.hi)}).`;
    const ci = `95% CI ${cents(s.clvLo)} to ${cents(s.clvHi)}`;
    const t = totals(when);
    const free = (t.pclose - t.price) / t.price;
    if (when === "t24h") {
      return fee
        ? `A day ahead the model's picks do beat the closing price, by <b>${cents(s.clv)} cents</b> a contract (${ci}), the study's only reliably positive edge against the close. The ${fix(feeC * 100, 2)}-cent fee is larger. ${kelly}`
        : `Without the fee the day-ahead edge would pay: <b>${cents(s.clv)} cents</b> a contract, an expected ${pct(free)} on the money staked. Kalshi charges takers 0.07 × P × (1 − P) per contract, ${fix(feeC * 100, 2)} cents on these bets, more than the edge.`;
    }
    if (when === "t6h") {
      return fee
        ? `Six hours out the market has caught up: the picks beat the close by only ${cents(s.clv)} cents (${ci}), so the ${fix(feeC * 100, 2)}-cent fee is almost all loss. ${kelly}`
        : `Even without the fee, betting six hours out only breaks even: ${cents(s.clv)} cents a contract (${ci}). By then the price already holds what the model knows.`;
    }
    return fee
      ? `At the close the model bets against the final price itself and pays the ask above it: ${cents(s.clv)} cents before the fee, <b>${cents(s.net)} cents</b> after. ${kelly}`
      : `Even without the fee, buying at the close loses ${fix(-s.clv * 100, 2)} cents a contract: the ask sits above the closing probability, and the model's disagreement with the price is noise.`;
  }

  // ---------------------------------------------------------------- state changes
  function stopAnim() { if (timer) { cancelAnimationFrame(timer); timer = 0; } $("#hist").removeAttribute("aria-busy"); }

  function replay() {
    stopAnim();
    wins = drawWins(when, (Math.random() * 4294967296) >>> 0);
    if (reduce) { shown = REPLAYS; drawHist(); return; }
    shown = 0;
    $("#hist").setAttribute("aria-busy", "true");
    const step = () => {
      shown = Math.min(REPLAYS, shown + 80);
      drawHist();
      if (shown < REPLAYS) timer = requestAnimationFrame(step);
      else stopAnim();
    };
    step();
  }

  function paintBet(newDraw) {
    document.querySelectorAll("[data-when]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.when === when ? "true" : "false"));
    $("#hist-h").textContent = `${comma(REPLAYS)} replays of these ${comma(totals(when).n)} bets, one contract each, results drawn at the closing probabilities. Return on the money staked:`;
    drawPer();
    $("#verdict").innerHTML = verdict();
    if (newDraw) replay();
    else { shown = REPLAYS; drawHist(); }
  }

  // ---------------------------------------------------------------- calibration
  const SERIES_ORDER = ["elo", "ens", "close"]; // close drawn last, on top
  const pct0 = (p) => `${Math.round(p * 100)}%`;

  function drawCal() {
    const L = D.cal[league];
    const W = widthOf($("#cal-wrap"));
    const H = Math.round(Math.max(230, Math.min(262, W * 0.62)));
    const pad = { l: 38, r: 16, t: 20, b: 34 };
    const x = (p) => pad.l + p * (W - pad.l - pad.r);
    const y = (p) => H - pad.b - p * (H - pad.t - pad.b);
    let h = "";
    for (const v of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      h += `<line class="grid" x1="${x(v).toFixed(1)}" x2="${x(v).toFixed(1)}" y1="${y(0)}" y2="${y(1)}"/>`;
      h += `<line class="grid" x1="${x(0)}" x2="${x(1)}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`;
      h += `<text x="${x(v).toFixed(1)}" y="${H - pad.b + 14}" text-anchor="middle">${pct0(v)}</text>`;
      h += `<text x="${pad.l - 5}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${pct0(v)}</text>`;
    }
    h += `<line class="diag" x1="${x(0)}" y1="${y(0)}" x2="${x(1)}" y2="${y(1)}"/>`;
    h += `<text class="ax-title" x="${x(0.5).toFixed(1)}" y="${H - 3}" text-anchor="middle">forecast chance the home team wins</text>`;
    h += `<text class="ax-title" x="${pad.l - 30}" y="11">home team won</text>`;
    for (const key of SERIES_ORDER) {
      const s = L.series.find((q) => q.key === key);
      h += `<polyline class="s-${key}" points="${s.bins.map((b) => `${x(b[0]).toFixed(1)},${y(b[1]).toFixed(1)}`).join(" ")}"/>`;
      for (const [p, o, n, lo, hi] of s.bins) {
        h += `<g class="pt"><title>${s.label}: forecasts averaging ${pct0(p)}; the home team won ${pct0(o)} of ${n} games (95% CI ${pct0(lo)} to ${pct0(hi)})</title>`;
        h += `<circle class="s-${key}" cx="${x(p).toFixed(1)}" cy="${y(o).toFixed(1)}" r="${key === "close" ? 4 : 3.4}"/></g>`;
      }
    }
    set($("#cal"), W, H, h);
    const close = L.series.find((q) => q.key === "close");
    $("#cal").setAttribute("aria-label", `Calibration, ${L.label}: ${close.label} against my ensemble and Elo, ${comma(L.games)} games`);
  }

  function sw(key) {
    return `<svg class="sw sw-${key}" width="20" height="10" aria-hidden="true"><line x1="1" y1="5" x2="19" y2="5" stroke-width="1.6"/><circle cx="10" cy="5" r="3.2"/></svg>`;
  }

  function paintCal() {
    document.querySelectorAll("[data-league]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.league === league ? "true" : "false"));
    const L = D.cal[league];
    drawCal();
    const rows = L.series.map((s) => ({ ...s, swatch: s.key })).concat(L.extra.map((e) => ({ ...e, swatch: "none" })));
    $("#ll").innerHTML = rows.map((r) => {
      const gap = r.gap === undefined ? "" : `${sgn(r.gap, 3)}<span class="ci">${fix(r.lo, 3)} to ${fix(r.hi, 3)}</span>`;
      return `<tr><td>${sw(r.swatch)}${r.label}</td><td class="num">${fix(r.ll, 3)}</td><td class="num">${gap || "–"}</td></tr>`;
    }).join("");
    const months = (d) => new Date(`${d}T12:00:00Z`).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    $("#cal-foot").textContent = league === "nba"
      ? `${comma(L.games)} games, ${months(L.dates[0])} to ${months(L.dates[1])}. Lower log loss is better; paired gaps with 95% intervals.`
      : `${comma(L.games)} games, ${L.seasons[0]}–${L.seasons[1]} seasons, closing moneylines with the bookmaker's margin removed (Shin's method). Lower log loss is better; paired gaps with 95% intervals.`;
  }

  // ---------------------------------------------------------------- static text and wiring
  const SHORT = { t24h: "day-ahead", t6h: "six-hour", close: "closing" };
  const dropped = Object.keys(SHORT).filter((k) => D.bets[k].bets > D.bets[k].withClose)
    .map((k) => `${D.bets[k].bets - D.bets[k].withClose} of the ${comma(D.bets[k].bets)} ${SHORT[k]} bets`).join(" and ");
  $("#note").textContent = "Real results from my pipeline, all out of sample. The replays use the bets my pre-registered rule placed at each decision time " +
    "(quarter Kelly, at least 2 cents of edge after costs) at the asks it paid, grouped into ten bins by closing probability; only these averages are published, " +
    `not individual prices. Bets with no closing price are left out (${dropped}). Each replay draws every result at its closing probability, which the calibration chart shows is close to calibrated. ` +
    `In a regression on both, the close leaves my ensemble a weight of ${fix(D.encompass.w, 2)} (SE ${D.encompass.se.toFixed(2)}). NFL closing lines come from nflverse.`;

  document.querySelectorAll("[data-when]").forEach((b) => b.addEventListener("click", () => {
    if (when === b.dataset.when) return;
    when = b.dataset.when;
    paintBet(true);
  }));
  $("#fee").addEventListener("change", () => { fee = $("#fee").checked; stopAnim(); paintBet(false); });
  $("#redraw").addEventListener("click", () => replay());
  document.querySelectorAll("[data-league]").forEach((b) => b.addEventListener("click", () => { league = b.dataset.league; paintCal(); }));

  let lastW = 0, raf = 0;
  const onResize = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const w = document.documentElement.clientWidth;
      if (w === lastW) return;
      lastW = w;
      drawPer();
      if (!timer) drawHist();
      drawCal();
    });
  };
  if (window.ResizeObserver) new ResizeObserver(onResize).observe(document.body);
  else window.addEventListener("resize", onResize);

  wins = drawWins(when, (Math.random() * 4294967296) >>> 0);
  paintBet(false);
  paintCal();
  lastW = document.documentElement.clientWidth;
})();

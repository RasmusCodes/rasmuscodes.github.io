// statarb demo: the capped quality book with and without six mega-caps, and two pairs books under a trading cost
// the visitor sets. Portfolio-level figures only, from data.js (built by demo-src/statarb/build_data.py).
(() => {
  "use strict";
  const D = window.DEMO_DATA, Q = D.quality, P = D.pairs;
  const $ = (s) => document.querySelector(s);
  const MINUS = "−";
  const sgn = (v, d = 1) => {
    const a = Math.abs(v).toFixed(d);
    return (Number(a) === 0 ? "" : v > 0 ? "+" : MINUS) + a;
  };
  const num = (v, d = 1) => (Number(Math.abs(v).toFixed(d)) === 0 ? "" : v < 0 ? MINUS : "") + Math.abs(v).toFixed(d);
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const mlab = (ym) => `${MON[+ym.slice(5, 7) - 1]} ${ym.slice(0, 4)}`;
  const widthOf = (svg) => Math.max(260, Math.round(svg.getBoundingClientRect().width) || 520);
  // Round tick steps (1, 2, 2.5, 5 x 10^k), from the step below lo to the step above hi.
  function ticks(lo, hi, n) {
    const raw = (hi - lo) / n || 1;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw - 1e-12);
    const out = [];
    for (let k = Math.floor(lo / step); k <= Math.ceil(hi / step - 1e-9); k++) out.push(k * step);
    return out;
  }
  const cum = (a) => { let s = 0; return [0].concat(a.map((v) => (s += v))); };
  const yrs = (a, b) => `${a.slice(0, 4)}–${b.slice(2, 4)}`;

  // Shared line chart: months on x (a point before the first month = 0), cumulative % on y.
  function lineChart(svg, months, lines, lohi, endLabels) {
    const W = widthOf(svg), H = 210, pad = { l: 40, r: endLabels ? 52 : 10, t: 10, b: 22 };
    const n = months.length;
    const x = (i) => pad.l + (i / n) * (W - pad.l - pad.r);
    const tk = ticks(lohi[0], lohi[1], 6);
    const lo = tk[0], hi = tk[tk.length - 1];
    const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
    let s = "";
    for (const v of tk) {
      s += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`;
      s += `<text x="${pad.l - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${num(v, 0)}</text>`;
    }
    s += `<line class="zero" x1="${pad.l}" x2="${W - pad.r}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}"/>`;
    const span = (W - pad.l - pad.r) / (n / 12);
    const every = [1, 2, 3, 4, 5].find((k) => k * span >= 40) || 5;
    months.forEach((m, i) => {
      const yr = +m.slice(0, 4);
      if (m.slice(5) === "01" && yr % every === 0) {
        s += `<line class="axis" x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${H - pad.b}" y2="${H - pad.b + 4}"/>`;
        s += `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle">${yr}</text>`;
      }
    });
    for (const L of lines) {
      s += `<path class="ln ${L.cls}" d="${L.v.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}"/>`;
    }
    if (endLabels) {
      const ends = lines.filter((L) => L.end).map((L) => ({ L, yy: y(L.v[L.v.length - 1]) }));
      ends.sort((a, b) => a.yy - b.yy);
      for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 13) ends[i].yy = ends[i - 1].yy + 13;
      for (const e of ends) s += `<text class="end ${e.L.end}" x="${(W - pad.r + 5).toFixed(1)}" y="${(e.yy + 4).toFixed(1)}">${sgn(e.L.v[e.L.v.length - 1], 0)}%</text>`;
    }
    // hover: one column per month, with the values at its end
    const cw = (W - pad.l - pad.r) / n;
    months.forEach((m, i) => {
      const tip = `${mlab(m)}: ` + lines.filter((L) => L.name).map((L) => `${L.name} ${sgn(L.v[i + 1], 1)}%`).join(", ");
      s += `<rect fill="transparent" x="${(pad.l + i * cw).toFixed(2)}" y="${pad.t}" width="${cw.toFixed(2)}" height="${H - pad.t - pad.b}"><title>${tip}</title></rect>`;
    });
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("height", H);
    svg.innerHTML = s;
  }

  // ---- Quality book
  const QC = { with: cum(Q.with.series), without: cum(Q.without.series), ew: cum(Q.ew.series) };
  const QLOHI = [Math.min(0, ...QC.with, ...QC.without, ...QC.ew), Math.max(...QC.with, ...QC.without, ...QC.ew)];
  let qmode = "with";

  function drawQuality() {
    const other = qmode === "with" ? "without" : "with";
    const NAME = { with: "all companies", without: "without the six", ew: "equal weights" };
    lineChart($("#q-chart"), Q.months, [
      { v: QC.ew, cls: "ln-ew", name: NAME.ew },
      { v: QC[other], cls: "ln-other", name: NAME[other] },
      { v: QC[qmode], cls: "ln-main", name: NAME[qmode], end: "end-main" },
    ], QLOHI, true);
    const last = (k) => sgn(QC[k][QC[k].length - 1], 0);
    $("#q-chart").setAttribute("aria-label", `Gross returns added up, ${yrs(Q.first, Q.last)}: ${NAME[qmode]} ${last(qmode)}%, ${NAME[other]} ${last(other)}%, equal weights ${last("ew")}%.`);
  }

  function setQuality(m) {
    qmode = m;
    const B = Q[m];
    document.querySelectorAll("[data-q]").forEach((b) => {
      const on = b.dataset.q === m;
      b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("g-key--dark", !on);
    });
    $("#q-alpha").textContent = `${sgn(B.alpha)}%`;
    $("#q-t").textContent = num(B.t, 1);
    $("#q-late").textContent = `${sgn(B.late)}%`;
    $("#q-sharpe").textContent = num(B.sharpe, 2);
    $("#q-legend").innerHTML = m === "with"
      ? `<span class="is-on"><i></i>all companies</span><span><i class="k-other"></i>without the six</span><span><i class="k-ew"></i>equal weights</span>`
      : `<span class="is-on"><i></i>without the six</span><span><i class="k-other"></i>all companies</span><span><i class="k-ew"></i>equal weights</span>`;
    $("#q-note").innerHTML = m === "with"
      ? `Pre-registered test (H14) <b class="up">passed</b>: alpha against the market, size, value, investment and momentum factors, t ${num(Q.with.t, 1)} against a 1.96 bar (p ${Q.h14.p.toFixed(2)}). After my cost model: <b>${sgn(Q.h14.net_ret)}% a year</b>, Sharpe ${num(Q.h14.net_sharpe, 2)}.`
      : `An exploratory check, added after the results: without the six, alpha falls to <b>${sgn(Q.without.alpha)}% a year</b> (t ${num(Q.without.t, 1)}), close to equal weights (${sgn(Q.ew.alpha)}%, t ${num(Q.ew.t, 1)}). Fifteen years of data cannot separate a lasting premium from the 2020s' mega-cap run.`;
    drawQuality();
  }

  // ---- Pairs books: exact daily mean and variance of net returns at a flat cost c (bp per dollar traded)
  const KEYS = Object.keys(P.books);
  const CLS = { "CORR-ALL": "corr", "COINT-IND": "coint" };
  function at(b, c) {
    const k = c * 1e-4;
    const m = b.mg - b.mb - k * b.mt;
    const v = b.v_gb - 2 * k * b.c_gbt + k * k * b.v_t;
    return { gross: b.mg * 252 * 100, net: m * 252 * 100, sharpe: (m / Math.sqrt(v)) * Math.sqrt(252) };
  }
  const netCum = (b, c) => cum(b.g.map((g, i) => g - c * 1e-4 * b.t[i] * 100 - b.b[i]));
  // fixed y range: the extremes over every cost the slider allows
  const PLOHI = (() => {
    const all = KEYS.flatMap((k) => [...cum(P.books[k].g), ...netCum(P.books[k], 0), ...netCum(P.books[k], 30)]);
    return [Math.min(0, ...all), Math.max(0, ...all)];
  })();

  function setCost(c) {
    $("#cost-out").textContent = c.toFixed(1);
    $("#cost").setAttribute("aria-valuetext", `${c.toFixed(1)} basis points per dollar traded`);
    $("#p-rows").innerHTML = KEYS.map((k) => {
      const b = P.books[k], r = at(b, c);
      const cl = (v) => (v > 0.005 ? "up" : v < -0.005 ? "down" : "");
      return `<tr><td>${b.label}</td><td class="num">${sgn(r.gross, 2)}%</td><td class="num ${cl(r.net)}">${sgn(r.net, 2)}%</td><td class="num ${cl(r.sharpe)}">${num(r.sharpe, 2)}</td></tr>`;
    }).join("");
    const lines = [];
    for (const k of KEYS) {
      const b = P.books[k];
      lines.push({ v: cum(b.g), cls: `ln-${CLS[k]} ln-gross`, name: `${b.label} gross` });
    }
    for (const k of KEYS) {
      const b = P.books[k];
      lines.push({ v: netCum(b, c), cls: `ln-${CLS[k]}`, name: `${b.label} net`, end: `end-${CLS[k]}` });
    }
    lineChart($("#p-chart"), P.months, lines, PLOHI, true);
    $("#p-chart").setAttribute("aria-label", `Returns added up, ${yrs(P.start, P.end)}, at ${c.toFixed(1)} bp: ` +
      KEYS.map((k) => { const v = netCum(P.books[k], c); return `${P.books[k].label} net ${sgn(v[v.length - 1], 0)}%`; }).join(", ") + ".");
  }

  // ---- Wiring
  $("#q-sub").textContent = `${yrs(Q.first, Q.last)}, before costs`;
  $("#q-help").innerHTML = "Long the top 30% of S&amp;P 500 companies by <b>quality</b> (gross profitability, return on assets, low accruals), short the bottom 30%, value-weighted with no company above 5% of a leg. The six: Apple, Microsoft, Nvidia, Alphabet, Amazon and Meta.";
  document.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", () => setQuality(b.dataset.q)));

  const CA = P.books["CORR-ALL"], CI = P.books["COINT-IND"];
  $("#p-sub").textContent = `${yrs(P.start, P.end)}, after costs`;
  $("#p-help").innerHTML = "Two ways to pick pairs of S&amp;P 500 stocks that should move together: by <b>return correlation</b>, or by <b>cointegration</b> tests within an industry. Each book bets that a pair's prices converge again. Borrow fees are always charged.";
  $("#p-legend").innerHTML = `<span><i class="k-corr"></i>correlation, net</span><span><i class="k-coint"></i>cointegration, net</span><span><i class="k-dash k-other"></i>gross, before costs</span>`;
  $("#p-note").innerHTML = `My cost model (fees, half-spread, market impact) comes to about ${CA.model_bp.toFixed(1)} and ${CI.model_bp.toFixed(1)} bp per dollar traded. With it, correlation pairs made <b>${sgn(CA.net_ret, 2)}% a year</b> (Sharpe ${num(CA.net_sharpe, 2)}) and cointegration pairs <b>${sgn(CI.net_ret, 2)}%</b> (Sharpe ${num(CI.net_sharpe, 2)}): a Sharpe gap of ${num(Math.abs(P.gap.sharpe_diff), 2)}, bootstrap p ${P.gap.p.toFixed(2)}. Cointegration pairs lost money before any cost.`;
  $("#cost").addEventListener("input", (e) => setCost(+e.target.value));
  $("#source").textContent = `Sources: my statarb research notes 14 (capped value weights, pre-registered) and 01 (pairs), on free data: Yahoo prices, fundamentals from SEC XBRL filings as filed, factors from Ken French's library. Returns are added up month by month; alphas are against five factors with Newey–West errors, to ${Q.alpha_to.slice(0, 7)}.`;

  setQuality("with");
  setCost(+$("#cost").value);

  // Redraw the charts at their real width, so text stays legible on phones.
  let raf = 0, lastW = 0;
  const redraw = () => {
    const w = $("#q-chart").getBoundingClientRect().width;
    if (Math.abs(w - lastW) < 2) return;
    lastW = w;
    drawQuality();
    setCost(+$("#cost").value);
  };
  if ("ResizeObserver" in window) new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(redraw); }).observe(document.querySelector(".sa-grid"));
})();

// AltAlpha demo: the same inventory-build sort against next-quarter margins and next-month returns,
// plus the live margin screen. All figures come from data.js (built by demo-src/altalpha/build_data.py).
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const MINUS = "−";
  const sgn = (v, d = 1) => {
    const a = Math.abs(v).toFixed(d);
    return (Number(a) === 0 ? "" : v > 0 ? "+" : MINUS) + a;
  };
  const num = (v, d = 1) => (v < 0 ? MINUS : "") + Math.abs(v).toFixed(d);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const year = (d) => d.slice(0, 4);

  // Round tick steps (1, 2, 2.5, 5 x 10^k) covering [lo, hi].
  function ticks(lo, hi, n) {
    const raw = (hi - lo) / n;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw - 1e-12);
    const out = [];
    for (let v = Math.floor(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.round(v / step) * step);
    return out;
  }
  const widthOf = (svg) => Math.max(280, Math.round(svg.getBoundingClientRect().width) || 600);

  const MODES = {
    margins: {
      sub: () => `${year(D.margins.dates[0])}–${year(D.margins.dates[D.margins.dates.length - 1])}`,
      what: () => `Next quarter's year-on-year change in gross margin, pp: <b>${D.margins.firm_quarters.toLocaleString("en-US")} firm-quarters</b> from ${D.margins.firms} firms, including companies that later disappeared.`,
      unit: "pp", d: 1,
      strip: () => `Lowest minus highest fifth, each quarter (pp)`,
      spreadLabel: "Low minus high, pp",
      spread: () => sgn(D.margins.spread),
      t: () => num(D.margins.spread_t, 1),
      posLabel: "Quarters positive",
      pos: () => `${D.margins.positive} of ${D.margins.n_periods}`,
      note: () => `Pre-registered test <b class="up">passed</b>: ${num(D.margins.fm_coef_pp, 2)} pp of margin per standard deviation of build, controlling for the margin trend (t ${num(D.margins.fm_t, 1)}, Holm-adjusted p ${D.margins.holm_p.toFixed(3)}).`,
      meanLabel: (m) => `average ${sgn(m)} pp`,
      tip: (v) => `${sgn(v)} pp`,
    },
    returns: {
      sub: () => `${year(D.returns.dates[0])}–${year(D.returns.dates[D.returns.dates.length - 1])}`,
      what: () => `Return in the month after each sort, relative to all firms in the sample, % a year: about <b>${D.returns.names_per_leg} firms a fifth</b>. Free prices cover only companies still listed.`,
      unit: "% a yr", d: 1,
      strip: () => `Lowest minus highest fifth, each month (%)`,
      spreadLabel: "Low minus high, % a yr",
      spread: () => sgn(D.returns.spread_ann),
      t: () => num(D.returns.spread_t, 2),
      posLabel: "Months positive",
      pos: () => `${D.returns.positive} of ${D.returns.n_periods}`,
      note: () => `Pre-registered test <b class="down">missed</b> the 5% bar (Holm-adjusted p ${D.returns.holm_p.toFixed(3)}). After costs the investable version's Sharpe ratio was ${D.returns.investable_net_sharpe.toFixed(2)}, and high-build firms did better, not worse, at their next earnings release.`,
      meanLabel: (m) => `average ${sgn(m, 2)}% a month`,
      tip: (v) => `${sgn(v, 1)}%`,
    },
  };
  let mode = "margins";

  // Five bars: mean outcome per build fifth with its 95% interval.
  function drawBins() {
    const M = D[mode], cfg = MODES[mode], svg = $("#bins");
    const W = widthOf(svg), H = 206, pad = { l: 46, r: 8, t: 16, b: 50 };
    const lo0 = Math.min(0, ...M.bins.map((b) => b.mean - 1.96 * b.se));
    const hi0 = Math.max(0, ...M.bins.map((b) => b.mean + 1.96 * b.se));
    const tk = ticks(lo0, hi0, 4);
    const lo = Math.min(lo0, tk[0]), hi = Math.max(hi0, tk[tk.length - 1]);
    const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
    const cw = (W - pad.l - pad.r) / 5, bw = Math.min(54, cw * 0.46);
    let s = `<text x="0" y="10">${cfg.unit}</text>`;
    for (const t of tk) {
      s += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/>`;
      s += `<text x="${pad.l - 6}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end">${num(t, Number.isInteger(t) ? 0 : 1)}</text>`;
    }
    s += `<line class="zero" x1="${pad.l}" x2="${W - pad.r}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}"/>`;
    M.bins.forEach((b, i) => {
      const cx = pad.l + cw * (i + 0.5), y0 = y(0), y1 = y(b.mean);
      const wl = y(b.mean - 1.96 * b.se), wh = y(b.mean + 1.96 * b.se);
      const tip = `Fifth ${i + 1}: ${sgn(b.mean, cfg.d)} ${cfg.unit}, 95% interval ${num(b.mean - 1.96 * b.se, 1)} to ${num(b.mean + 1.96 * b.se, 1)}`;
      s += `<g><title>${tip}</title>`;
      s += `<rect class="bar" x="${(cx - bw / 2).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(y1 - y0)).toFixed(1)}"/>`;
      s += `<line class="whisk" x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${wl.toFixed(1)}" y2="${wh.toFixed(1)}"/>`;
      s += `<line class="whisk" x1="${(cx - 5).toFixed(1)}" x2="${(cx + 5).toFixed(1)}" y1="${wl.toFixed(1)}" y2="${wl.toFixed(1)}"/>`;
      s += `<line class="whisk" x1="${(cx - 5).toFixed(1)}" x2="${(cx + 5).toFixed(1)}" y1="${wh.toFixed(1)}" y2="${wh.toFixed(1)}"/>`;
      s += `</g><text x="${cx.toFixed(1)}" y="${H - 36}" text-anchor="middle">${i + 1}</text>`;
      s += `<text class="val" x="${cx.toFixed(1)}" y="${H - 21}" text-anchor="middle">${sgn(b.mean, cfg.d)}</text>`;
    });
    const narrow = W < 420;
    s += `<text x="${(pad.l + cw * 0.5 - (narrow ? 14 : 0)).toFixed(1)}" y="${H - 5}" text-anchor="${narrow ? "start" : "middle"}">lowest build</text>`;
    s += `<text x="${(pad.l + cw * 4.5 + (narrow ? 14 : 0)).toFixed(1)}" y="${H - 5}" text-anchor="${narrow ? "end" : "middle"}">highest build</text>`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("height", H);
    svg.innerHTML = s;
    const vals = M.bins.map((b, i) => `fifth ${i + 1} ${sgn(b.mean, cfg.d)}`).join(", ");
    svg.setAttribute("aria-label", `Bar chart, ${cfg.unit}, lowest to highest inventory build, with 95% intervals: ${vals}.`);
  }

  // One bar per quarter (or month): lowest-build fifth minus highest-build fifth.
  function drawStrip() {
    const M = D[mode], cfg = MODES[mode], svg = $("#strip");
    const W = widthOf(svg), H = 104, pad = { l: 46, r: 8, t: 8, b: 20 };
    const v = M.series, n = v.length;
    const lo0 = Math.min(0, ...v), hi0 = Math.max(0, ...v);
    const tk = ticks(lo0, hi0, 4);
    const lo = Math.min(lo0, tk[0]), hi = Math.max(hi0, tk[tk.length - 1]);
    const y = (x) => pad.t + (1 - (x - lo) / (hi - lo)) * (H - pad.t - pad.b);
    const step = (W - pad.l - pad.r) / n, bw = Math.max(1, step - (step > 3 ? 1 : 0));
    let s = "";
    for (const t of tk) {
      s += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/>`;
      s += `<text x="${pad.l - 6}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end">${num(t, 0)}</text>`;
    }
    const y0 = y(0);
    v.forEach((x, i) => {
      if (x === null) return;
      const y1 = y(x);
      s += `<rect class="${x > 0 ? "bar-up" : "bar-down"}" x="${(pad.l + i * step).toFixed(2)}" y="${Math.min(y0, y1).toFixed(1)}" width="${bw.toFixed(2)}" height="${Math.max(0.8, Math.abs(y1 - y0)).toFixed(1)}"><title>${M.dates[i]}: ${cfg.tip(x)}</title></rect>`;
    });
    s += `<line class="zero" x1="${pad.l}" x2="${W - pad.r}" y1="${y0.toFixed(1)}" y2="${y0.toFixed(1)}"/>`;
    const mean = v.reduce((a, b) => a + b, 0) / n;
    s += `<line class="mean" x1="${pad.l}" x2="${W - pad.r}" y1="${y(mean).toFixed(1)}" y2="${y(mean).toFixed(1)}"/>`;
    // Year labels: first period of every k-th year, spaced to fit.
    const every = W < 420 ? 5 : 4;
    let last = -99;
    M.dates.forEach((d, i) => {
      const yr = +year(d);
      if ((i === 0 || year(M.dates[i - 1]) !== year(d)) && yr % every === 0 && yr - last >= every) {
        s += `<text x="${(pad.l + i * step).toFixed(1)}" y="${H - 5}">${yr}</text>`;
        last = yr;
      }
    });
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("height", H);
    svg.innerHTML = s;
    svg.setAttribute("aria-label", `${n} bars, ${M.positive} above zero; dashed line: ${cfg.meanLabel(mean)}.`);
    $("#strip-cap").innerHTML = `${cfg.strip()}. Dashed line: ${cfg.meanLabel(mean)}.`;
  }

  function setMode(m) {
    mode = m;
    const cfg = MODES[m];
    document.querySelectorAll("[data-mode]").forEach((b) => {
      const on = b.dataset.mode === m;
      b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("g-key--dark", !on);
    });
    $("#sort-sub").textContent = cfg.sub();
    $("#what").innerHTML = cfg.what();
    $("#st-spread-l").textContent = cfg.spreadLabel;
    $("#st-spread").textContent = cfg.spread();
    $("#st-t").textContent = cfg.t();
    $("#st-pos-l").textContent = cfg.posLabel;
    $("#st-pos").textContent = cfg.pos();
    $("#note").innerHTML = cfg.note();
    drawBins();
    drawStrip();
  }

  // ---- Live screen
  const S = D.screen;
  let filter = "all", sortKey = "pred", sortDir = 1;
  const warnText = (r) => (!r.warn ? ["", ""] : r.ev === "supported" ? ["Yes", "w-yes"] : ["Weak", "w-weak"]);

  function renderTable() {
    const rows = S.rows.filter((r) => filter === "all" || r.warn)
      .sort((a, b) => sortDir * (a[sortKey] - b[sortKey]) || a.n.localeCompare(b.n));
    $("#rows").innerHTML = rows.map((r) => {
      const [wt, wc] = warnText(r);
      const tip = `${r.n}: quarter to ${r.pe}, filed ${r.f}. Gross margin ${r.gm.toFixed(1)}%, ${sgn(r.gmc)} pp on a year earlier; sales ${sgn(r.sg, 0)}%, inventory ${sgn(r.ig, 0)}% on a year earlier.`;
      const label = `<b>${esc(r.t || "")}</b><span class="nm">${esc(r.n)}</span>`;
      return `<tr title="${esc(tip)}"><td>${label}</td><td class="num ${r.pred > 0 ? "up" : r.pred < 0 ? "down" : ""}">${sgn(r.pred)}</td><td class="num">${sgn(r.fromib)}</td><td class="${wc}">${wt}</td></tr>`;
    }).join("");
    document.querySelectorAll(".aa-table th[aria-sort]").forEach((th) => {
      const k = th.querySelector("button").dataset.sort;
      th.setAttribute("aria-sort", k === sortKey ? (sortDir > 0 ? "ascending" : "descending") : "none");
    });
    $("#live").textContent = `${rows.length} companies, sorted by ${sortKey === "pred" ? "forecast" : "contribution from build"}, ${sortDir > 0 ? "lowest" : "highest"} first.`;
  }

  function initScreen() {
    const nWarn = S.rows.filter((r) => r.warn).length;
    const d = new Date(S.run_date + "T12:00:00Z");
    const when = d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    $("#screen-date").textContent = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    $("#screen-help").innerHTML = `Scored on ${when}: <b>${S.screened} of ${S.universe}</b> current filers, from their latest 10-Q or 10-K via the SEC's XBRL API. <b>Forecast</b>: next quarter's year-on-year margin change, pp. <b>From build</b>: inventory build's part of it; ${MINUS}1 pp or worse is a warning.`;
    $("#f-all").textContent = `All ${S.screened}`;
    $("#f-warn").textContent = `Build warnings ${nWarn}`;
    const T = S.track;
    $("#track").innerHTML = `Out of sample since ${T.first.slice(0, 4)} (${T.n_quarters} quarters), the best-forecast fifth beat the worst by <b>${T.q5_q1.toFixed(1)} pp</b> (t ${T.q5_q1_t.toFixed(1)}), mostly on the margin trend; build adds nothing to the ranking. Its warnings held up only where sales fell or grew under 30%, so faster growers' warnings are marked weak. Forecasts above +10 pp (memory makers) only say the trend is up.`;
    document.querySelectorAll("[data-f]").forEach((b) => b.addEventListener("click", () => {
      filter = b.dataset.f;
      document.querySelectorAll("[data-f]").forEach((x) => {
        const on = x === b;
        x.setAttribute("aria-pressed", String(on));
        x.classList.toggle("g-key--dark", !on);
      });
      renderTable();
    }));
    document.querySelectorAll(".aa-table th button").forEach((b) => b.addEventListener("click", () => {
      const k = b.dataset.sort;
      if (k === sortKey) sortDir = -sortDir; else { sortKey = k; sortDir = 1; }
      renderTable();
    }));
    renderTable();
  }

  document.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
  $("#source").textContent = "Sources: my AltAlpha study H2 (pre-registered) and its live margin screen. Fundamentals from SEC XBRL filings as first reported, returns from free daily prices. Whiskers: 95% intervals, Newey–West errors.";
  initScreen();
  setMode("margins");

  // Redraw the charts at their real width, so text stays legible on phones.
  let raf = 0, lastW = 0;
  const redraw = () => {
    const w = $("#bins").getBoundingClientRect().width;
    if (Math.abs(w - lastW) < 2) return;
    lastW = w;
    drawBins();
    drawStrip();
  };
  if ("ResizeObserver" in window) new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(redraw); }).observe($("#bins").parentElement);
})();

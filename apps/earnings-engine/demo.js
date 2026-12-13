// Earnings engine demo: one chipmaker at a time, quarter by quarter: management's revenue guidance midpoint,
// the model's forecast and the reported revenue. All figures come from data.js
// (built by demo-src/earnings-engine/build_data.py from the project's saved forecasts).
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const $ = (s) => document.querySelector(s);
  const MINUS = "−";
  const sgn = (v, d = 1) => {
    const a = Math.abs(v).toFixed(d);
    return (Number(a) === 0 ? "" : v > 0 ? "+" : MINUS) + a;
  };
  const pct = (v, d = 1) => `${sgn(v, d)}%`;
  const num = (v, d = 1) => (v < 0 ? MINUS : "") + Math.abs(v).toFixed(d);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = (iso) => `${+iso.slice(8, 10)} ${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
  const monthYr = (iso) => `${MON[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
  const money = (m) => {
    if (m >= 1000) return `$${(m / 1000).toFixed(2)}bn`;
    const r = Math.round(m * 10) / 10;
    return `$${Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1)}M`;
  };
  const yrs = (a, b) => (a === b ? a : `${a}–${b}`);
  const widthOf = (svg) => Math.max(260, Math.round(svg.getBoundingClientRect().width) || 600);
  function ticks(lo, hi, n) {
    const raw = (hi - lo) / n || 1;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw - 1e-12);
    const out = [];
    for (let v = Math.floor(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.round(v / step) * step);
    return out;
  }

  // Rows: [period end, guidance midpoint $M, model forecast $M or null, reported $M, 1 if in the holdout]
  const beat = (r) => 100 * (r[3] / r[1] - 1);
  const pbeat = (r) => (r[2] == null ? null : 100 * (r[2] / r[1] - 1));
  const H0 = D.overall.holdout, DV = D.overall.dev;
  // periods are labelled by the year the results were released, as on the project page
  const span = (p) => `${p.released[0]}–${String(p.released[1]).slice(2)}`;
  const DEV_Y = span(DV), HOLD_Y = span(H0);

  let co = null, idx = 0;
  const byT = new Map(D.companies.map((c) => [c.t, c]));

  // ---- Company chart: bars = reported vs guidance midpoint, line = the model's forecast of that gap.
  function drawBeats() {
    const rows = co.q, svg = $("#beats");
    const W = widthOf(svg), H = 226, pad = { l: 38, r: 8, t: 16, b: 22 };
    const DAY = 864e5;
    const tt = rows.map((r) => Date.parse(`${r[0]}T00:00:00Z`));
    let t0 = Math.min(...tt) - 55 * DAY, t1 = Math.max(...tt) + 55 * DAY;
    const short = Math.max(0, 500 * DAY - (t1 - t0)) / 2;  // a company with one or two quarters still gets a year axis
    t0 -= short; t1 += short;
    const x = (v) => pad.l + ((v - t0) / (t1 - t0)) * (W - pad.l - pad.r);
    const real = rows.map(beat), pred = rows.map(pbeat);
    const vals = real.concat(pred.filter((v) => v != null), [-5, 5]);  // at least -5% to +5%, so small gaps look small
    const tk = ticks(Math.min(...vals), Math.max(...vals), 5);
    const lo = Math.min(tk[0], ...vals), hi = Math.max(tk[tk.length - 1], ...vals);
    const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
    let gap = Infinity;
    for (let i = 1; i < tt.length; i++) gap = Math.min(gap, x(tt[i]) - x(tt[i - 1]));
    if (!isFinite(gap)) gap = 24;
    const bw = Math.max(1.5, Math.min(14, gap * 0.62));
    let s = "";
    // holdout shading, from halfway between the last development quarter and the first holdout quarter
    const h = rows.findIndex((r) => r[4] === 1);
    if (h >= 0) {
      const xs = h > 0 ? (x(tt[h - 1]) + x(tt[h])) / 2 : pad.l;
      s += `<rect class="hold" x="${xs.toFixed(1)}" y="${pad.t}" width="${(W - pad.r - xs).toFixed(1)}" height="${H - pad.t - pad.b}"/>`;
      s += `<text class="lbl" x="${(xs + 4).toFixed(1)}" y="${pad.t - 4}">holdout</text>`;
    }
    for (const v of tk) {
      s += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`;
      s += `<text x="${pad.l - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${num(v, Number.isInteger(v) ? 0 : 1)}</text>`;
    }
    // year labels on 1 January, thinned to fit
    const y0yr = new Date(t0).getUTCFullYear() + 1, y1yr = new Date(t1).getUTCFullYear();
    const pxYr = (x(Date.UTC(2001, 0, 1)) - x(Date.UTC(2000, 0, 1)));
    const every = [1, 2, 4, 5, 10].find((k) => k * pxYr >= 38) || 10;
    for (let yr = y0yr; yr <= y1yr; yr++) {
      if (yr % every) continue;
      const xx = x(Date.UTC(yr, 0, 1));
      s += `<line class="axis" x1="${xx.toFixed(1)}" x2="${xx.toFixed(1)}" y1="${H - pad.b}" y2="${H - pad.b + 4}"/>`;
      s += `<text x="${xx.toFixed(1)}" y="${H - 6}" text-anchor="middle">${yr}</text>`;
    }
    const z = y(0);
    s += `<line class="zero" x1="${pad.l}" x2="${W - pad.r}" y1="${z.toFixed(1)}" y2="${z.toFixed(1)}"/>`;
    rows.forEach((r, i) => {
      const cx = x(tt[i]), y1 = y(real[i]);
      s += `<rect class="${r[3] > r[1] ? "bar-up" : "bar-down"}${i === idx ? " is-sel" : ""}" x="${(cx - bw / 2).toFixed(1)}" y="${Math.min(z, y1).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(y1 - z)).toFixed(1)}"/>`;
    });
    // model line, broken where a quarter has no forecast or no guidance
    let path = "", prev = null;
    rows.forEach((r, i) => {
      if (pred[i] == null) { prev = null; return; }
      const p = `${x(tt[i]).toFixed(1)},${y(pred[i]).toFixed(1)}`;
      path += prev !== null && tt[i] - tt[prev] < 130 * DAY ? ` L${p}` : ` M${p}`;
      prev = i;
    });
    if (path) s += `<path class="pred" d="${path.trim()}"/>`;
    rows.forEach((r, i) => {
      if (pred[i] == null) return;
      const sel = i === idx;
      s += `<circle class="dot${sel ? " is-sel" : ""}" cx="${x(tt[i]).toFixed(1)}" cy="${y(pred[i]).toFixed(1)}" r="${sel ? 3.6 : 2.2}"/>`;
    });
    const cx = x(tt[idx]);
    s += `<line class="cursor" x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${pad.t}" y2="${H - pad.b}"/>`;
    // click targets: one full-height column per quarter
    rows.forEach((r, i) => {
      const a = i > 0 ? (x(tt[i - 1]) + x(tt[i])) / 2 : pad.l;
      const b = i < rows.length - 1 ? (x(tt[i]) + x(tt[i + 1])) / 2 : W - pad.r;
      const tip = `Quarter to ${day(r[0])}: reported ${pct(real[i])}${pred[i] == null ? "" : `, model ${pct(pred[i])}`} vs guidance midpoint`;
      s += `<rect class="hit" data-i="${i}" x="${a.toFixed(1)}" y="${pad.t}" width="${Math.max(1, b - a).toFixed(1)}" height="${H - pad.t - pad.b}"><title>${tip}</title></rect>`;
    });
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("height", H);
    svg.innerHTML = s;
    const nb = rows.filter((r) => r[3] > r[1]).length;
    const pv = pred.filter((v) => v != null);
    const range = (a) => (a.length === 1 ? pct(a[0]) : `from ${pct(Math.min(...a))} to ${pct(Math.max(...a))}`);
    svg.setAttribute("aria-label", `${co.n}: reported revenue against the guidance midpoint in ${rows.length} quarter${rows.length === 1 ? "" : "s"}, above it in ${nb}, ${range(real)}` +
      (pv.length ? `; the model's forecasts ${range(pv)}.` : "; no model forecasts."));
  }

  // ---- The selected quarter
  function showQuarter() {
    const r = co.q[idx];
    const tags = [];
    if (r[4] === 1) tags.push("holdout");
    else if (r[2] != null) tags.push(`before the holdout`);
    $("#when").innerHTML = `Quarter to ${day(r[0])}${tags.length ? ` <span>· ${tags.join(", ")}</span>` : ""}`;
    $("#v-guid").textContent = money(r[1]);
    const b = beat(r), cls = (v) => (v > 0 ? "up" : v < 0 ? "down" : "");
    $("#v-rep").textContent = money(r[3]);
    $("#v-rep-b").innerHTML = `<span class="${cls(b)}">${pct(b)}</span> vs guidance`;
    if (r[2] == null) {
      $("#v-model").textContent = "none";
      $("#v-model-b").textContent = `forecasts start ${DV.released[0]}`;
    } else {
      const p = pbeat(r);
      $("#v-model").textContent = money(r[2]);
      $("#v-model-b").innerHTML = `<span class="${cls(p)}">${pct(p)}</span> vs guidance`;
    }
    const q = $("#q");
    q.value = String(idx);
    q.setAttribute("aria-valuetext", `Quarter to ${day(r[0])}, ${idx + 1} of ${co.q.length}`);
  }

  // ---- One company's record: how often it beat, the model's error vs guidance, and beat-or-miss calls
  function summary() {
    const rows = co.q, n = rows.length;
    const nb = rows.filter((r) => r[3] > r[1]).length;
    const f = rows.filter((r) => r[2] != null);
    const y0 = rows[0][0].slice(0, 4), y1 = rows[n - 1][0].slice(0, 4);
    let s = `${esc(co.n)} beat its guidance midpoint in <b>${nb} of ${n}</b> quarter${n === 1 ? "" : "s"} (${yrs(y0, y1)}).`;
    if (!f.length) {
      s += ` The model's forecasts start with results reported in ${DV.released[0]}, so there are none here.`;
    } else {
      const mean = (a) => a.reduce((u, v) => u + v, 0) / a.length;
      const em = mean(f.map((r) => Math.abs(r[2] / r[3] - 1))) * 100;
      const eg = mean(f.map((r) => Math.abs(r[1] / r[3] - 1))) * 100;
      const right = f.filter((r) => (r[2] > r[1]) === (r[3] > r[1])).length;
      const always = f.filter((r) => r[3] > r[1]).length;
      const nm = f.filter((r) => r[2] <= r[1]).length;
      const times = (k) => (k === 1 ? "once" : k === 2 ? "twice" : `${k} times`);
      s += ` Over ${f.length} forecast${f.length === 1 ? "" : "s"}, the model's average error was <b>${em.toFixed(1)}%</b>, guidance's <b>${eg.toFixed(1)}%</b>.`;
      s += ` Its beat-or-miss calls were right <b>${times(right)}</b>; always saying beat would have been right <b>${times(always)}</b>`;
      s += nm ? ` (it called a miss ${times(nm)}).` : " (it never called a miss).";
    }
    $("#co-sum").innerHTML = s;
  }

  function setCompany(t, keepIdx) {
    co = byT.get(t);
    $("#co").value = t;
    document.querySelectorAll("[data-t]").forEach((b) => {
      const on = b.dataset.t === t;
      b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("g-key--dark", !on);
    });
    $("#co-name").textContent = `${co.n} · ${co.t}`;
    $("#co-sub").textContent = co.end || co.sub;
    const q = $("#q");
    q.max = String(co.q.length - 1);
    q.disabled = co.q.length < 2;
    idx = keepIdx == null ? co.q.length - 1 : keepIdx;
    summary();
    drawBeats();
    showQuarter();
  }

  function setQuarter(i) {
    idx = Math.max(0, Math.min(co.q.length - 1, i));
    drawBeats();
    showQuarter();
  }

  // ---- All companies: accuracy before and during the holdout, and the holdout calibration in tenths
  function drawDeciles() {
    const dc = H0.deciles, svg = $("#dec");
    const W = widthOf(svg), H = 160, pad = { l: 38, r: 10, t: 10, b: 34 };
    const all = dc.flatMap((d) => [d[0], d[1]]).concat([0]);
    const tk = ticks(Math.min(...all), Math.max(...all), 4);
    const lo = Math.min(tk[0], ...all), hi = Math.max(tk[tk.length - 1], ...all);
    const x = (v) => pad.l + ((v - lo) / (hi - lo)) * (W - pad.l - pad.r);
    const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
    let s = "";
    for (const v of tk) {
      s += `<line class="grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`;
      s += `<text x="${pad.l - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${num(v, 0)}</text>`;
      s += `<text x="${x(v).toFixed(1)}" y="${H - pad.b + 14}" text-anchor="middle">${num(v, 0)}</text>`;
    }
    s += `<line class="diag" x1="${x(lo).toFixed(1)}" y1="${y(lo).toFixed(1)}" x2="${x(hi).toFixed(1)}" y2="${y(hi).toFixed(1)}"/>`;
    s += `<path class="cal" d="${dc.map((d, i) => `${i ? "L" : "M"}${x(d[0]).toFixed(1)},${y(d[1]).toFixed(1)}`).join(" ")}"/>`;
    dc.forEach((d, i) => {
      s += `<circle class="dot" cx="${x(d[0]).toFixed(1)}" cy="${y(d[1]).toFixed(1)}" r="3.4"><title>Tenth ${i + 1} (${d[2]} quarters): predicted ${pct(d[0])}, actual ${pct(d[1])}</title></circle>`;
    });
    s += `<text x="${(W - pad.r).toFixed(1)}" y="${H - 3}" text-anchor="end">predicted beat, %</text>`;
    s += `<text x="${pad.l + 4}" y="${pad.t + 10}">actual, %</text>`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("height", H);
    svg.innerHTML = s;
    svg.setAttribute("aria-label", `Ten points, lowest to highest predicted beat: ${dc.map((d) => `predicted ${pct(d[0])} actual ${pct(d[1])}`).join("; ")}.`);
  }

  function initAll() {
    $("#all-sub").textContent = `${(DV.n + H0.n).toLocaleString("en-US")} forecasts`;
    $("#th-dev").textContent = DEV_Y;
    $("#th-hold").textContent = `Holdout ${HOLD_Y}`;
    const row = (label, a, b, cls = "") => `<tr${cls ? ` class="${cls}"` : ""}><td>${label}</td><td class="num">${a}</td><td class="num">${b}</td></tr>`;
    $("#all-rows").innerHTML =
      row("Error, guidance midpoint", `${DV.mape_guide.toFixed(2)}%`, `${H0.mape_guide.toFixed(2)}%`) +
      row("Error, guidance plus model", `${DV.mape_model.toFixed(2)}%`, `${H0.mape_model.toFixed(2)}%`) +
      row("Rank correlation, predicted and actual beat", DV.rank_ic.toFixed(2), H0.rank_ic.toFixed(2)) +
      row("Beat or miss called right, model", `${DV.hit_model}%`, `${H0.hit_model}%`, "gap") +
      row("Beat or miss called right, always beat", `${DV.hit_always}%`, `${H0.hit_always}%`);
    $("#all-help").textContent = `Error: average gap to reported revenue, either way. The holdout was run once, after every choice was made on ${DEV_Y}.`;
    $("#dec-cap").textContent = `The ${H0.n} holdout quarters in tenths by predicted beat. Dashed line: actual equals predicted.`;
    $("#all-note").innerHTML = `<b>How far: yes.</b> Bigger predicted beats came with bigger actual ones. <b>Whether: no.</b> In the holdout the model called a miss ${H0.pred_miss} times and ${H0.pred_miss_right} were misses; it caught ${H0.pred_miss_right} of the ${H0.misses} actual misses.`;
    drawDeciles();
  }

  // ---- Wiring
  const F = D.facts;
  $("#lede").innerHTML = `Chipmakers guide next quarter's revenue, then beat the midpoint: <b>${F.beat_share}% of ${F.n_guided.toLocaleString("en-US")}</b> guided quarters did. My model, built from SEC filings alone, forecasts <b>how far</b> a company will beat, not whether it will. Pick a company and step through its quarters.`;
  $("#co").innerHTML = D.companies.map((c) => `<option value="${esc(c.t)}">${esc(c.n)}</option>`).join("");
  $("#co").addEventListener("change", (e) => setCompany(e.target.value));
  document.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => setCompany(b.dataset.t)));
  $("#q").addEventListener("input", (e) => setQuarter(+e.target.value));
  $("#beats").addEventListener("click", (e) => {
    const hit = e.target.closest(".hit");
    if (hit) setQuarter(+hit.dataset.i);
  });
  $("#source").textContent = `Sources: my earnings engine. Revenue as first reported in 10-Q and 10-K filings, guidance midpoints parsed from 8-K earnings releases, all from SEC EDGAR. Model: a random forest on guidance and filing data, refit each quarter on results public before it; forecasts for results reported ${DV.released[0]}–${H0.released[1]}.`;
  initAll();
  setCompany("NVDA");

  // Redraw the charts at their real width, so text stays legible on phones.
  let raf = 0, lastW = 0;
  const redraw = () => {
    const w = $("#beats").getBoundingClientRect().width;
    if (Math.abs(w - lastW) < 2) return;
    lastW = w;
    drawBeats();
    drawDeciles();
  };
  if ("ResizeObserver" in window) new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(redraw); }).observe(document.querySelector(".ee-grid"));
})();

// Series against revenue: one of the AAOI tracker's public series against AAOI's reported revenue, shifted by
// up to four quarters. Every correlation is computed here, live, from the quarterly values in data.js.
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const { $, signed } = Kit;
  const SVGNS = "http://www.w3.org/2000/svg";
  const Q = D.quarters;
  const LEADS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  // Student's t, two-sided 5%, for 1 to 30 degrees of freedom
  const T975 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145,
    2.131, 2.120, 2.110, 2.101, 2.093, 2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048, 2.045, 2.042];
  const MID = { total: "total revenue", datacenter: "datacenter revenue", catv: "CATV revenue" };
  const byId = Object.fromEntries(D.series.map((s) => [s.id, s]));
  const S = { t: "datacenter", s: "capex6", m: "growth", k: 0 };

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const el = (tag, attrs = {}, text) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const ql = (q) => `Q${q.slice(5)} ${q.slice(0, 4)}`;
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"];
  const day = (s) => `${Number(s.slice(8, 10))} ${MONTHS[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}`;
  const fmtR = (r) => (r === null ? "n/a" : signed(r, 2));
  const fmtG = (g) => (Math.abs(g) < 0.005 ? "0%" : signed(Math.round(g * 100), 0).replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "%");
  const fmtVal = (v, unit, dp) => {
    const s = v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
    return unit === "$bn" ? `$${s}bn` : unit === "$m" ? `$${s}m` : unit === "$ per unit" ? `$${s} per unit` : s;
  };
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const leadText = (k) => (k === 0 ? "Same quarter" : k > 0 ? `Series leads by ${plural(k, "quarter")}`
    : `Series lags by ${plural(-k, "quarter")}`);
  const whenText = (k) => (k === 0 ? "same quarter" : k > 0 ? `${plural(k, "quarter")} earlier` : `${plural(-k, "quarter")} later`);

  // ---------------------------------------------------------------- statistics
  const yoy = (v) => v.map((x, i) => (i < 4 || x === null || v[i - 4] === null || v[i - 4] === 0 ? null : x / v[i - 4] - 1));
  // the series leads revenue by k quarters: its value at t - k is paired with revenue at t
  const shift = (v, k) => v.map((_, i) => (i - k >= 0 && i - k < v.length ? v[i - k] : null));
  const view = (v, m) => (m === "growth" ? yoy(v) : v.slice());

  function pearson(x, y) {
    const px = [], py = [];
    for (let i = 0; i < x.length; i++) if (x[i] !== null && y[i] !== null) { px.push(x[i]); py.push(y[i]); }
    const n = px.length;
    if (n < 4) return { r: null, n };
    const mx = px.reduce((a, b) => a + b, 0) / n, my = py.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) {
      sxy += (px[i] - mx) * (py[i] - my); sxx += (px[i] - mx) ** 2; syy += (py[i] - my) ** 2;
    }
    return { r: sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null, n };
  }
  // smallest |r| that is significant at 5% (two-sided) with n pairs
  const crit = (n) => {
    const df = n - 2;
    if (df < 1) return null;
    const t = df <= 30 ? T975[df - 1] : 1.96;
    return t / Math.sqrt(df + t * t);
  };
  function compute(m, k) {
    const rev = view(D.targets[S.t].values, m);
    const ser = shift(view(byId[S.s].values, m), k);
    const { r, n } = pearson(ser, rev);
    return { r, n, c: crit(n), rev, ser, raw: shift(byId[S.s].values, k) };
  }
  const passes = (res) => res.r !== null && res.c !== null && Math.abs(res.r) >= res.c;

  // ---------------------------------------------------------------- controls
  const sel = $("#series");
  const groups = [...new Set(D.series.map((s) => s.group))];
  sel.innerHTML = groups.map((g) => `<optgroup label="${esc(g)}">${D.series.filter((s) => s.group === g)
    .map((s) => `<option value="${s.id}"${s.id === S.s ? " selected" : ""}>${esc(s.name)}</option>`).join("")}</optgroup>`).join("");
  sel.addEventListener("change", () => { S.s = sel.value; render(); });
  document.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => { S.t = b.dataset.t; render(); }));
  document.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => { S.m = b.dataset.m; render(); }));
  const lead = $("#lead");
  lead.addEventListener("input", () => { S.k = Number(lead.value); render(); });
  $("#cgram").addEventListener("click", (e) => {
    const hit = e.target.closest(".hit");
    if (!hit) return;
    S.k = Number(hit.dataset.k); lead.value = S.k; render();
  });

  function syncKeys() {
    document.querySelectorAll("[data-t]").forEach((b) => {
      const on = b.dataset.t === S.t;
      b.setAttribute("aria-pressed", on); b.classList.toggle("g-key--dark", !on);
    });
    document.querySelectorAll("[data-m]").forEach((b) => {
      const on = b.dataset.m === S.m;
      b.setAttribute("aria-pressed", on); b.classList.toggle("g-key--dark", !on);
    });
    $("#lead-out").textContent = leadText(S.k);
    lead.setAttribute("aria-valuetext", leadText(S.k));
  }

  // ---------------------------------------------------------------- render
  function render() {
    const s = byId[S.s], t = D.targets[S.t];
    const cur = compute(S.m, S.k);
    const alt = compute(S.m === "growth" ? "levels" : "growth", S.k);
    syncKeys();

    $("#st-r").textContent = fmtR(cur.r);
    $("#st-n").textContent = String(cur.n);
    $("#st-c").textContent = cur.c === null ? "n/a" : `±${cur.c.toFixed(2)}`;
    $("#corr-sub").textContent = S.m === "growth" ? "growth rates" : "levels";
    $("#chart-sub").textContent = S.m === "growth" ? "% change on a year earlier" : "index, start = 100";

    const what = `${s.name}, ${whenText(S.k)}, against ${MID[S.t]}`;
    const v = $("#verdict");
    if (cur.r === null) {
      v.innerHTML = `${esc(what)}: too few shared quarters to compute r.`;
    } else if (passes(cur)) {
      v.innerHTML = `<b class="ax-pass">Clears the 5% bar.</b> ${esc(what)}: r = ${fmtR(cur.r)} on ${cur.n} quarters, against ±${cur.c.toFixed(2)} needed.`
        + (cur.r < 0 ? " Negative: they move in opposite directions." : "");
    } else {
      v.innerHTML = `<b class="ax-fail">Short of the 5% bar.</b> ${esc(what)}: r = ${fmtR(cur.r)} on ${cur.n} quarters, against ±${cur.c.toFixed(2)} needed.`;
    }

    let note = "";
    if (alt.r !== null && cur.r !== null) {
      if (S.m === "growth") {
        note = `On levels the same pair gives r = ${fmtR(alt.r)}.`
          + (Math.abs(alt.r) > Math.abs(cur.r) + 0.1 ? " Two series that trend together correlate whatever drives them, so growth rates are the fairer test." : "");
      } else {
        note = `On growth rates the same pair gives r = ${fmtR(alt.r)}.`
          + (Math.abs(cur.r) > Math.abs(alt.r) + 0.1 ? " Most of the levels correlation is shared trend." : "");
      }
    }
    note += ` With ${D.series.length} series, 3 revenue lines and ${LEADS.length} shifts to try, about one try in 20 clears the 5% bar by luck alone.`;
    $("#contrast").textContent = note;

    $("#legend").innerHTML = `<span><i class="ax-sw ax-sw--rev"></i>${esc(t.name)}</span>`
      + `<span><i class="ax-sw ax-sw--ser"></i>${esc(s.name)}, ${whenText(S.k)}</span>`;
    $("#src").innerHTML = `<b>${esc(s.name)}:</b> ${esc(s.long)}. ${esc(s.source)}`;

    drawChart(cur, s, t);
    drawGram();
  }

  // ---------------------------------------------------------------- time chart
  function ticks(lo, hi, count) {
    const span = hi - lo || 1;
    const raw = span / count, mag = Math.pow(10, Math.floor(Math.log10(raw))), e = raw / mag;
    const step = mag * (e >= 7.5 ? 10 : e >= 3.5 ? 5 : e >= 1.5 ? 2 : 1);
    const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step;
    const out = [];
    for (let x = a; x <= b + step / 1e6; x += step) out.push(Math.round(x / step) * step);
    return { lo: a, hi: b, list: out };
  }

  function drawChart(cur, s, t) {
    const svg = $("#chart");
    const Wd = Math.max(280, Math.round(svg.getBoundingClientRect().width || svg.parentNode.clientWidth - 28));
    const H = Wd < 480 ? 220 : 250;
    const pad = { l: 52, r: 10, t: 10, b: 24 };
    const growth = S.m === "growth";
    const i0 = growth ? 4 : 0, i1 = Q.length - 1;
    let rv, sv, base = null;
    if (growth) {
      rv = cur.rev.map((x) => (x === null ? null : x * 100));
      sv = cur.ser.map((x) => (x === null ? null : x * 100));
    } else {
      for (let i = i0; i <= i1 && base === null; i++) if (cur.rev[i] !== null && cur.ser[i] !== null) base = i;
      rv = cur.rev.map((x) => (x === null || base === null ? null : (x / cur.rev[base]) * 100));
      sv = cur.ser.map((x) => (x === null || base === null ? null : (x / cur.ser[base]) * 100));
    }
    svg.setAttribute("viewBox", `0 0 ${Wd} ${H}`);
    svg.innerHTML = "";
    const vals = rv.slice(i0).concat(sv.slice(i0)).filter((x) => x !== null);
    if (!vals.length) {
      svg.appendChild(el("text", { x: Wd / 2, y: H / 2, "text-anchor": "middle" }, "No shared quarters to plot"));
      return;
    }
    vals.push(growth ? 0 : 100);
    const tk = ticks(Math.min(...vals), Math.max(...vals), 4);
    const X = (i) => pad.l + ((i - i0) / (i1 - i0)) * (Wd - pad.l - pad.r);
    const Y = (x) => pad.t + (1 - (x - tk.lo) / (tk.hi - tk.lo)) * (H - pad.t - pad.b);
    const yl = (x) => (growth ? fmtG(x / 100) : Math.round(x).toLocaleString("en-US"));

    for (const x of tk.list) {
      svg.appendChild(el("line", { x1: pad.l, x2: Wd - pad.r, y1: Y(x), y2: Y(x), class: x === (growth ? 0 : 100) ? "axis" : "grid" }));
      svg.appendChild(el("text", { x: pad.l - 6, y: Y(x) + 4, "text-anchor": "end" }, yl(x)));
    }
    svg.appendChild(el("line", { x1: pad.l, x2: Wd - pad.r, y1: H - pad.b, y2: H - pad.b, class: "axis" }));
    for (let i = i0; i <= i1; i++) {
      const q1 = Q[i].endsWith("Q1");
      svg.appendChild(el("line", { x1: X(i), x2: X(i), y1: H - pad.b, y2: H - pad.b + (q1 ? 5 : 3), class: "axis" }));
      if (q1) svg.appendChild(el("text", { x: X(i), y: H - 7, "text-anchor": i === i0 ? "start" : "middle" }, Q[i].slice(0, 4)));
    }
    const pathD = (arr) => {
      let d = "", pen = false;
      for (let i = i0; i <= i1; i++) {
        if (arr[i] === null) { pen = false; continue; }
        d += `${pen ? "L" : "M"}${X(i).toFixed(1)},${Y(arr[i]).toFixed(1)}`;
        pen = true;
      }
      return d;
    };
    for (const [arr, col] of [[rv, "var(--white)"], [sv, "var(--amber)"]]) {
      svg.appendChild(el("path", { d: pathD(arr), fill: "none", stroke: col, "stroke-width": 1.6, "stroke-linejoin": "round" }));
      for (let i = i0; i <= i1; i++) if (arr[i] !== null) svg.appendChild(el("circle", { cx: X(i), cy: Y(arr[i]), r: 2.4, fill: col }));
    }
    // hover detail: one band per quarter
    const half = (Wd - pad.l - pad.r) / (i1 - i0) / 2;
    for (let i = i0; i <= i1; i++) {
      const j = i - S.k;
      const from = j >= 0 && j < Q.length ? ql(Q[j]) : "outside the data";
      let txt;
      if (growth) {
        txt = `${ql(Q[i])}: ${MID[S.t]} ${cur.rev[i] === null ? "n/a" : fmtG(cur.rev[i])} on a year earlier; `
          + `${s.name} (${from}) ${cur.ser[i] === null ? "n/a" : fmtG(cur.ser[i])}`;
      } else {
        txt = `${ql(Q[i])}: ${MID[S.t]} ${cur.rev[i] === null ? "n/a" : fmtVal(cur.rev[i], "$m", 1)}; `
          + `${s.name} (${from}) ${cur.raw[i] === null ? "n/a" : fmtVal(cur.raw[i], s.unit, s.dp)}`;
      }
      const r = el("rect", { x: X(i) - half, y: pad.t, width: half * 2, height: H - pad.t - pad.b, class: "hit" });
      r.appendChild(el("title", {}, txt));
      svg.appendChild(r);
    }
    svg.setAttribute("aria-label", `${t.name} and ${s.name} (${whenText(S.k)}), ${growth ? "growth on a year earlier" : "levels indexed to 100"}, ${ql(Q[i0])} to ${ql(Q[i1])}. r = ${fmtR(cur.r)} on ${cur.n} quarters.`);
  }

  // ---------------------------------------------------------------- correlogram
  function drawGram() {
    const svg = $("#cgram");
    const Wd = Math.max(260, Math.round(svg.getBoundingClientRect().width || svg.parentNode.clientWidth - 28));
    const H = 156, pad = { l: 34, r: 6, t: 8, b: 34 };
    const slot = (Wd - pad.l - pad.r) / LEADS.length;
    const X = (j) => pad.l + slot * (j + 0.5);
    const Y = (r) => pad.t + ((1 - r) / 2) * (H - pad.t - pad.b);
    svg.setAttribute("viewBox", `0 0 ${Wd} ${H}`);
    svg.innerHTML = "";
    for (const r of [-1, -0.5, 0, 0.5, 1]) {
      svg.appendChild(el("line", { x1: pad.l, x2: Wd - pad.r, y1: Y(r), y2: Y(r), class: r === 0 ? "axis" : "grid" }));
      svg.appendChild(el("text", { x: pad.l - 5, y: Y(r) + 4, "text-anchor": "end" }, r === 0 ? "0" : signed(r, r % 1 ? 1 : 0)));
    }
    const bw = Math.min(26, slot * 0.56);
    const summary = [];
    LEADS.forEach((k, j) => {
      const res = compute(S.m, k);
      const on = k === S.k;
      if (res.r !== null) {
        const y0 = Y(0), y1 = Y(res.r);
        svg.appendChild(el("rect", {
          x: X(j) - bw / 2, y: Math.min(y0, y1), width: bw, height: Math.max(1, Math.abs(y1 - y0)),
          fill: passes(res) ? "var(--amber)" : "var(--amber-lo)", "fill-opacity": passes(res) ? 1 : 0.55,
          stroke: on ? "var(--white)" : "none", "stroke-width": on ? 1.5 : 0,
        }));
      }
      if (res.c !== null) {
        for (const c of [res.c, -res.c]) {
          svg.appendChild(el("line", { x1: X(j) - slot * 0.42, x2: X(j) + slot * 0.42, y1: Y(c), y2: Y(c), stroke: "var(--grey)", "stroke-width": 1, "stroke-dasharray": "3 2" }));
        }
      }
      const lab = el("text", { x: X(j), y: H - pad.b + 14, "text-anchor": "middle" }, k === 0 ? "0" : signed(k, 0));
      if (on) lab.setAttribute("style", "fill: var(--white); font-weight: 600");
      svg.appendChild(lab);
      const hit = el("rect", { x: X(j) - slot / 2, y: 0, width: slot, height: H - pad.b + 18, class: "hit", "data-k": k });
      hit.appendChild(el("title", {}, `${leadText(k)}: r = ${fmtR(res.r)} on ${res.n} quarters, needs ±${res.c === null ? "n/a" : res.c.toFixed(2)}`));
      svg.appendChild(hit);
      summary.push(`${k}: ${fmtR(res.r)}`);
    });
    svg.appendChild(el("text", { x: pad.l, y: H - 3, "text-anchor": "start" }, "← series lags"));
    svg.appendChild(el("text", { x: Wd - pad.r, y: H - 3, "text-anchor": "end" }, "series leads →"));
    svg.setAttribute("aria-label", `Correlation at each shift from −4 to +4 quarters: ${summary.join(", ")}.`);
  }

  // ---------------------------------------------------------------- the seven series
  (function seven() {
    const C = D.counts;
    const cov = (vals) => {
      const idx = vals.map((x, i) => (x === null ? -1 : i)).filter((i) => i >= 0);
      return `${ql(Q[idx[0]])} to ${ql(Q[idx[idx.length - 1]])}`;
    };
    const nImports = D.series.filter((s) => s.group === "US imports").length;
    const rows = [
      ["AAOI fundamentals", "SEC XBRL company facts (10-Qs and 10-K)", "Quarterly", `Plotted: the three revenue lines and AAOI capex, ${cov(D.targets.total.values)}`],
      ["AAOI 8-K index", "SEC EDGAR filing index and press-release exhibits", "Per filing", `Not plotted: ${C.filings_8k} filings, ${day(C.first_8k)} to ${day(C.last_8k)}`],
      ["Hyperscaler capex", "SEC XBRL company concept API", "Quarterly", `Plotted: six-company total and Charter, ${cov(byId.capex6.values)}`],
      ["Peer revenue", "SEC XBRL company concept API", "Quarterly", `Plotted: Coherent, Lumentum and Fabrinet, ${cov(byId.cohr.values)}`],
      ["US imports", "US Census Bureau international trade API", "Monthly, summed to quarters here", `Plotted: ${nImports} series, ${cov(byId.tx_world.values)}`],
      ["AAOI job postings", "AAOI's public careers feed", "Snapshots", C.jobs_latest ? `Not plotted: ${C.jobs_latest[1]} open postings on ${day(C.jobs_latest[0])}, ${C.jobs_first[1]} on ${day(C.jobs_first[0])}` : "Not plotted"],
      ["Texas facility build-out", "Texas TDLR construction-project registry", "Per filing", `Not plotted: ${C.tdlr_projects} registered projects`],
    ];
    $("#seven").innerHTML = rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("");
    $("#foot").textContent = `Revenue: ${D.revenueSource} Data through ${ql(Q[Q.length - 1])}, from the tracker's refresh of ${day(D.asOf)}. `
      + "r is Pearson's correlation, computed in your browser from the quarterly values shown; growth is the change on the same quarter a year earlier. "
      + "This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.";
  })();

  if ("ResizeObserver" in window) {
    let w = 0;
    new ResizeObserver((ent) => {
      const nw = Math.round(ent[0].contentRect.width);
      if (nw !== w) { w = nw; render(); }
    }).observe($(".ax-grid"));
  }
  render();
})();

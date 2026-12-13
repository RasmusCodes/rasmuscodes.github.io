// M-score calculator: the eight Beneish indices from my forensic screen, loaded per company and period,
// editable one by one. The score is recomputed live from whatever the inputs say.
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const { $, num, signed } = Kit;
  const W = D.weights;
  const CUT = -1.78, GREY = -2.22;
  const SVGNS = "http://www.w3.org/2000/svg";

  // Each index compares this year with last year; 1 means no change.
  const IDX = [
    { k: "DSRI", name: "Receivables to sales", short: "receivables", min: 0.3, max: 3, step: 0.01, n: 1 },
    { k: "GMI", name: "Gross margin", short: "gross margin", desc: "Above 1: the margin fell", min: 0.4, max: 1.8, step: 0.01, n: 1 },
    { k: "AQI", name: "Asset quality", short: "asset quality", desc: "Other long-term assets, share of total", min: 0.3, max: 3.5, step: 0.01, n: 1 },
    { k: "SGI", name: "Sales growth", short: "sales growth", min: 0.5, max: 2.5, step: 0.01, n: 1 },
    { k: "DEPI", name: "Depreciation", short: "depreciation", desc: "Above 1: depreciating more slowly", min: 0.5, max: 2, step: 0.01, n: 1 },
    { k: "SGAI", name: "SG&A to sales", short: "SG&A", desc: "Overhead relative to sales", min: 0.4, max: 2, step: 0.01, n: 1 },
    { k: "LVGI", name: "Leverage", short: "leverage", desc: "Liabilities and debt to assets", min: 0.4, max: 2, step: 0.01, n: 1 },
    { k: "TATA", name: "Accruals", short: "accruals", desc: "Income minus cash flow, over assets", min: -0.25, max: 0.25, step: 0.005, n: 0, dp: 3 },
  ];
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const WT = IDX.map((d) => W[d.k]);
  // Widen a slider's range if any filed value falls outside it.
  IDX.forEach((d, i) => {
    for (const p of D.periods) {
      d.min = Math.min(d.min, Math.floor((p.x[i] - 0.05) * 10) / 10);
      d.max = Math.max(d.max, Math.ceil((p.x[i] + 0.05) * 10) / 10);
    }
  });

  // Same order of operations as the build script, so filed values reproduce exactly.
  const score = (x) => {
    let core = 0;
    for (let i = 0; i < 7; i++) core += WT[i] * x[i];
    return W.const + core + W.TATA * x[7];
  };
  const adds = (x) => x.map((v, i) => (i < 7 ? WT[i] * (v - 1) : W.TATA * v));
  const fmtM = (m) => num(m, Math.abs(m - CUT) < 0.005 ? 3 : 2);
  const fmtX = (v, i) => num(v, IDX[i].dp || 2);
  const pct = (g) => (g < 0 ? "−" : "+") + Math.abs(g * 100).toFixed(0) + "%";
  const status = (m) => (m > CUT ? ["Above the −1.78 cutoff: flagged", "ms-status-flag"]
    : m > GREY ? ["Grey zone, between −2.22 and −1.78", "ms-status-grey"]
    : ["Below the grey zone: not flagged", "ms-status-clear"]);
  const periods = (t, b) => D.periods.filter((p) => p.t === t && p.b === b).sort((a, z) => (a.end < z.end ? -1 : 1));
  const el = (tag, attrs = {}, text) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    return e;
  };

  const S = { rec: null, x: [] };

  // ---------------------------------------------------------------- rows
  const rowsEl = $("#rows");
  IDX.forEach((d, i) => {
    const li = document.createElement("li");
    li.className = "ms-row";
    const neutral = d.n === 1 ? "1.00" : "0";
    li.innerHTML = `
      <div class="ms-name"><b id="nm-${i}">${esc(d.name)} <abbr>${d.k}</abbr></b><small id="ds-${i}">${esc(d.desc || "")}</small></div>
      <input type="range" id="in-${i}" min="${d.min}" max="${d.max}" step="${d.step}" aria-labelledby="nm-${i}" aria-describedby="ds-${i}">
      <output id="out-${i}" for="in-${i}"></output>
      <span class="ms-adds" title="What this index adds to the M-score"><span class="ms-track" aria-hidden="true"><i></i></span><b id="ad-${i}"></b></span>
      <button class="g-key g-key--sm g-key--dark" type="button" data-n="${i}" aria-label="Set ${esc(d.name.toLowerCase())} to neutral, ${neutral}">Neutral</button>`;
    rowsEl.appendChild(li);
    const input = li.querySelector("input");
    input.addEventListener("input", () => { S.x[i] = Number(input.value); render(); });
    input.addEventListener("change", announce);
    li.querySelector("button").addEventListener("click", () => {
      S.x[i] = d.n; input.value = d.n; render(); announce();
    });
  });

  // ---------------------------------------------------------------- picking
  function syncKeys() {
    document.querySelectorAll("[data-t]").forEach((b) => {
      const on = b.dataset.t === S.rec.t;
      b.setAttribute("aria-pressed", on); b.classList.toggle("g-key--dark", !on);
    });
    document.querySelectorAll("[data-b]").forEach((b) => {
      const on = b.dataset.b === S.rec.b;
      b.setAttribute("aria-pressed", on); b.classList.toggle("g-key--dark", !on);
    });
    const sel = $("#period");
    sel.innerHTML = periods(S.rec.t, S.rec.b).reverse()
      .map((p) => `<option value="${p.end}"${p === S.rec ? " selected" : ""}>${p.label}</option>`).join("");
    $("#hist-sub").textContent = S.rec.b === "ttm" ? "Trailing twelve months" : "Fiscal years";
  }

  function load(rec) {
    S.rec = rec;
    S.x = rec.x.slice();
    IDX.forEach((d, i) => { $(`#in-${i}`).value = rec.x[i]; });
    syncKeys();
    render();
    announce();
  }

  function pick(t, b) {
    const list = periods(t, b);
    const same = S.rec && list.find((p) => p.label === S.rec.label);
    load(same || list[list.length - 1]);
  }

  document.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => pick(b.dataset.t, S.rec.b)));
  document.querySelectorAll("[data-b]").forEach((b) => b.addEventListener("click", () => {
    const list = periods(S.rec.t, b.dataset.b);
    load(list[list.length - 1]);
  }));
  $("#period").addEventListener("change", (e) => load(periods(S.rec.t, S.rec.b).find((p) => p.end === e.target.value)));
  $("#reset").addEventListener("click", () => load(S.rec));

  // ---------------------------------------------------------------- render
  function render() {
    const x = S.x, m = score(x), mF = score(S.rec.x), a = adds(x);
    const moved = x.some((v, i) => v !== S.rec.x[i]);
    const [txt, cls] = status(m);
    $("#m-val").textContent = fmtM(m);
    const st = $("#m-status");
    st.textContent = txt; st.className = cls;
    const tag = `${D.names[S.rec.t]}, ${S.rec.label}`;
    $("#score-sub").textContent = tag;
    $("#inputs-sub").textContent = moved ? "edited" : "as filed";

    IDX.forEach((d, i) => {
      const out = $(`#out-${i}`);
      out.textContent = fmtX(x[i], i);
      out.classList.toggle("is-moved", x[i] !== S.rec.x[i]);
      $(`#ad-${i}`).textContent = signed(a[i], 2);
      const bar = $(`#ad-${i}`).parentNode.querySelector("i");
      const w = Math.min(Math.abs(a[i]), 1) * 50;
      bar.className = a[i] >= 0 ? "is-up" : "is-down";
      bar.style.width = `${w}%`;
      bar.style.left = a[i] >= 0 ? "50%" : `${50 - w}%`;
    });
    $("#ds-0").textContent = `Receivables ${pct(x[0] * x[3] - 1)}, sales ${pct(x[3] - 1)}`;
    $("#ds-3").textContent = `Sales ${pct(x[3] - 1)} on the year`;

    let filed = moved
      ? `As filed: <b>${fmtM(mF)}</b>. Your changes move it <b>${signed(m - mF, 2)}</b>.`
      : `These are the filed values.`;
    if (S.rec.mr !== undefined) filed += ` Reported, with debt-extinguishment gains and losses left in: ${fmtM(S.rec.mr)}.`;
    $("#filed").innerHTML = filed;

    const order = a.map((v, i) => [v, i]);
    const ups = order.filter(([v]) => v >= 0.05).sort((p, q) => q[0] - p[0]).slice(0, 3)
      .map(([v, i]) => `${esc(IDX[i].short)} <b>${signed(v, 2)}</b>`);
    const downs = order.filter(([v]) => v <= -0.05).sort((p, q) => p[0] - q[0]).slice(0, 2)
      .map(([v, i]) => `${esc(IDX[i].short)} <b>${signed(v, 2)}</b>`);
    $("#drivers").innerHTML = (ups.length ? `Pushing it up: ${ups.join(", ")}.` : "No index adds more than 0.05.")
      + (downs.length ? ` Holding it down: ${downs.join(", ")}.` : "");
    const note = $("#note");
    note.textContent = "";
    if (!S.rec.note) {
      const b = document.createElement("b");
      b.textContent = `${D.names[S.rec.t]}: `;
      note.appendChild(b);
    }
    note.appendChild(document.createTextNode(S.rec.note || D.general[S.rec.t]));

    drawGauge(m, moved ? mF : null);
    drawHist(moved ? m : null);
  }

  function announce() {
    const m = score(S.x);
    $("#live").textContent = `${D.names[S.rec.t]} ${S.rec.label}: M-score ${fmtM(m)}. ${status(m)[0]}.`;
  }

  // ---------------------------------------------------------------- gauge
  function drawGauge(m, mF) {
    const svg = $("#gauge");
    const Wd = Math.max(260, Math.round(svg.getBoundingClientRect().width || svg.parentNode.clientWidth - 28)), H = 66;
    const lo = -4, hi = 1, L = 12, R = Wd - 12, T = 12, B = 28;
    const X = (v) => L + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (R - L);
    svg.setAttribute("viewBox", `0 0 ${Wd} ${H}`);
    svg.innerHTML = "";
    svg.appendChild(el("rect", { x: L, y: T, width: R - L, height: B - T, fill: "var(--rule)" }));
    svg.appendChild(el("rect", { x: X(GREY), y: T, width: X(CUT) - X(GREY), height: B - T, fill: "var(--rule-hi)" }));
    svg.appendChild(el("rect", { x: X(CUT), y: T, width: R - X(CUT), height: B - T, fill: "var(--down)", "fill-opacity": 0.25 }));
    for (const v of [-4, -3, -2, -1, 0, 1]) {
      svg.appendChild(el("line", { x1: X(v), x2: X(v), y1: B, y2: B + 4, class: "axis" }));
      svg.appendChild(el("text", { x: X(v), y: B + 16, "text-anchor": v === lo ? "start" : v === hi ? "end" : "middle" }, num(v, 0)));
    }
    svg.appendChild(el("line", { x1: X(CUT), x2: X(CUT), y1: T - 4, y2: B + 22, stroke: "var(--down)", "stroke-width": 1.5 }));
    svg.appendChild(el("text", { x: X(CUT) + 5, y: H - 2, "text-anchor": "start" }, "cutoff −1.78"));
    if (mF !== null) {
      svg.appendChild(el("line", { x1: X(mF), x2: X(mF), y1: T - 2, y2: B + 2, stroke: "var(--grey)", "stroke-width": 2, "stroke-dasharray": "3 2" }));
    }
    const xm = X(m);
    svg.appendChild(el("path", { d: `M${xm - 6},1 L${xm + 6},1 L${xm},9 Z`, fill: "var(--white)" }));
    svg.appendChild(el("line", { x1: xm, x2: xm, y1: 8, y2: B + 3, stroke: "var(--white)", "stroke-width": 3 }));
    svg.setAttribute("aria-label", `Gauge from −4 to 1. The score ${fmtM(m)} is ${status(m)[0].toLowerCase()}.`);
  }

  // ---------------------------------------------------------------- history
  const xval = (p) => (p.b === "fy" ? Number(p.label.slice(2))
    : Number(p.end.slice(0, 4)) + (Number(p.end.slice(5, 7)) - 1) / 12 + Number(p.end.slice(8, 10)) / 365);

  function drawHist(mWhatIf) {
    const svg = $("#hist");
    const Wd = Math.max(280, Math.round(svg.getBoundingClientRect().width || svg.parentNode.clientWidth - 28)), H = Wd < 420 ? 190 : 180;
    const pad = { l: 34, r: 62, t: 14, b: 24 };
    const b = S.rec.b;
    const series = Object.keys(D.names).map((t) => ({ t, pts: periods(t, b) }));
    const all = series.flatMap((s) => s.pts);
    const x0 = Math.min(...all.map(xval)), x1 = Math.max(...all.map(xval));
    let lo = -3.6, hi = 0.6;
    if (mWhatIf !== null) { lo = Math.min(lo, mWhatIf - 0.2); hi = Math.max(hi, mWhatIf + 0.2); }
    const X = (v) => pad.l + ((v - x0) / (x1 - x0 || 1)) * (Wd - pad.l - pad.r);
    const Y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
    svg.setAttribute("viewBox", `0 0 ${Wd} ${H}`);
    svg.innerHTML = "";
    svg.appendChild(el("rect", { x: pad.l, y: Y(CUT), width: Wd - pad.l - pad.r, height: Y(GREY) - Y(CUT), fill: "var(--rule)" }));
    for (let v = Math.ceil(lo); v <= Math.floor(hi); v++) {
      svg.appendChild(el("line", { x1: pad.l, x2: Wd - pad.r, y1: Y(v), y2: Y(v), class: "grid" }));
      svg.appendChild(el("text", { x: pad.l - 6, y: Y(v) + 4, "text-anchor": "end" }, num(v, 0)));
    }
    svg.appendChild(el("line", { x1: pad.l, x2: Wd - pad.r, y1: Y(CUT), y2: Y(CUT), stroke: "var(--down)", "stroke-width": 1.2, "stroke-dasharray": "5 4" }));
    svg.appendChild(el("text", { x: pad.l + 4, y: Y(CUT) - 5, style: "paint-order: stroke; stroke: var(--panel); stroke-width: 4px; stroke-linejoin: round" }, "cutoff −1.78"));
    svg.appendChild(el("line", { x1: pad.l, x2: Wd - pad.r, y1: H - pad.b, y2: H - pad.b, class: "axis" }));
    // x labels: years
    if (b === "fy") {
      const step = Wd < 420 ? 2 : 1;
      for (let y = Math.ceil(x0); y <= x1; y += step) svg.appendChild(el("text", { x: X(y), y: H - 7, "text-anchor": "middle" }, `FY${String(y).slice(2)}`));
    } else {
      for (let y = Math.ceil(x0); y <= x1; y++) {
        svg.appendChild(el("line", { x1: X(y), x2: X(y), y1: H - pad.b, y2: H - pad.b + 4, class: "axis" }));
        svg.appendChild(el("text", { x: X(y), y: H - 7, "text-anchor": "middle" }, String(y)));
      }
    }
    // lines: the other companies first, the selected one on top
    const sel = S.rec.t;
    const ordered = series.filter((s) => s.t !== sel).concat(series.filter((s) => s.t === sel));
    const labels = [];
    for (const s of ordered) {
      const on = s.t === sel;
      const d = s.pts.map((p, k) => `${k ? "L" : "M"}${X(xval(p)).toFixed(1)},${Y(p.m).toFixed(1)}`).join(" ");
      svg.appendChild(el("path", { d, fill: "none", stroke: on ? "var(--amber-hi)" : "var(--grey)", "stroke-width": on ? 2 : 1.2, "stroke-opacity": on ? 1 : 0.75, "stroke-linejoin": "round" }));
      const last = s.pts[s.pts.length - 1];
      labels.push({ t: s.t, on, y: Y(last.m) + 4, x: X(xval(last)) + 6 });
      if (on) for (const p of s.pts) svg.appendChild(el("circle", { cx: X(xval(p)), cy: Y(p.m), r: 2.4, fill: "var(--amber-hi)" }));
    }
    // direct labels at the line ends, nudged apart
    labels.sort((p, q) => p.y - q.y);
    for (let k = 1; k < labels.length; k++) if (labels[k].y - labels[k - 1].y < 13) labels[k].y = labels[k - 1].y + 13;
    for (const l of labels) {
      const t = el("text", { x: l.x, y: l.y }, D.names[l.t]);
      if (l.on) t.setAttribute("style", "fill: var(--white)");
      svg.appendChild(t);
    }
    // the loaded period, and the edited score if any
    const cx = X(xval(S.rec)), cy = Y(S.rec.m);
    if (mWhatIf !== null) {
      svg.appendChild(el("line", { x1: cx, x2: cx, y1: cy, y2: Y(mWhatIf), stroke: "var(--key)", "stroke-width": 1.2, "stroke-dasharray": "3 3" }));
      svg.appendChild(el("circle", { cx, cy: Y(mWhatIf), r: 5, fill: "none", stroke: "var(--key)", "stroke-width": 2 }));
    }
    svg.appendChild(el("circle", { cx, cy, r: 5, fill: "var(--amber-hi)", stroke: "#000", "stroke-width": 1.5 }));
    // hit targets with hover detail, for every point of every company
    for (const s of series) for (const p of s.pts) {
      const c = el("circle", { cx: X(xval(p)), cy: Y(p.m), r: 7, class: "hit", "data-t": p.t, "data-end": p.end });
      c.appendChild(el("title", {}, `${D.names[p.t]}, ${p.label}: ${fmtM(p.m)}`));
      svg.appendChild(c);
    }
    const latest = series.map((s) => `${D.names[s.t]} ${fmtM(s.pts[s.pts.length - 1].m)}`).join(", ");
    svg.setAttribute("aria-label", `M-score history, ${b === "ttm" ? "trailing twelve months at each quarter-end" : "fiscal years"}. Latest: ${latest}.`);
  }

  $("#hist").addEventListener("click", (e) => {
    const c = e.target.closest(".hit");
    if (!c) return;
    const rec = D.periods.find((p) => p.t === c.dataset.t && p.end === c.dataset.end && p.b === S.rec.b);
    if (rec) load(rec);
  });

  if ("ResizeObserver" in window) {
    let w = 0;
    new ResizeObserver((ent) => {
      const nw = Math.round(ent[0].contentRect.width);
      if (nw !== w && S.rec) { w = nw; render(); }
    }).observe($(".ms-grid"));
  }

  const first = periods("AAOI", "ttm");
  load(first[first.length - 1]);
})();

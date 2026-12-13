// Brands inside the total: Celsius's consolidated revenue against its three brands, from the company's own
// filings and earnings releases. Growth and like-for-like growth are computed here from the values in data.js.
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const { $, signed } = Kit;
  const SVGNS = "http://www.w3.org/2000/svg";
  const Q = D.quarters;
  const I0 = Q.indexOf(D.firstShown);
  const BR = [
    { id: "celsius", name: "CELSIUS", col: "var(--amber)" },
    { id: "alani", name: "Alani Nu", col: "var(--amber-lo)" },
    { id: "rockstar", name: "Rockstar", col: "var(--grey)" },
  ];
  const NAME = Object.fromEntries(BR.map((b) => [b.id, b.name]));
  const S = { on: { celsius: true, alani: true, rockstar: true }, qi: Q.length - 1 };

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const el = (tag, attrs = {}, text) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"];
  const day = (s) => `${Number(s.slice(8, 10))} ${MONTHS[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}`;
  const ql = (q) => `Q${q.slice(5)} ${q.slice(0, 4)}`;
  const money = (v) => `$${Math.round(v).toLocaleString("en-US")}m`;
  // whole percents: the derived brand figures are only about 1% accurate
  const fmtG = (g) => (g === null ? "n/a" : Math.abs(g) < 0.005 ? "0%" : `${signed(Math.round(g * 100), 0)}%`);
  const list = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
  // quarter in which a brand was first owned for the whole quarter
  const firstFull = (date) => {
    const y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7)), d = Number(date.slice(8, 10));
    let q = Math.floor((m - 1) / 3) + 1, yy = y;
    if (!(d === 1 && (m - 1) % 3 === 0)) { q += 1; if (q > 4) { q = 1; yy += 1; } }
    return `${yy}Q${q}`;
  };
  const addYear = (q) => `${Number(q.slice(0, 4)) + 1}${q.slice(4)}`;
  const enters = (id) => {
    const q = addYear(firstFull(D.owned[id]));
    return `${ql(q)}${q > Q[Q.length - 1] ? ", after this data ends" : ""}`;
  };
  const LFL_RULE = "Like for like counts a brand only if Celsius owned it for the whole of the same quarter a year earlier: "
    + `Alani Nu (bought ${day(D.owned.alani)}) from ${enters("alani")}, Rockstar (bought ${day(D.owned.rockstar)}) from ${enters("rockstar")}.`;

  // ---------------------------------------------------------------- growth
  const consG = (i) => (i < 4 ? null : D.consolidated[i] / D.consolidated[i - 4] - 1);
  const brandG = (id, i) => {
    const b = D.brands[id];
    if (i < 4 || b.values[i] === null) return { g: null, why: b.values[i] === null ? "not owned" : "" };
    if (b.values[i - 4] === null) return { g: null, why: "not owned a year earlier" };
    if (b.basis[i - 4] === "stub" || b.basis[i] === "stub") return { g: null, why: "a year earlier was a part quarter" };
    return { g: b.values[i] / b.values[i - 4] - 1, why: "" };
  };
  // like for like: only the shown brands that Celsius owned for the whole quarter a year earlier
  function lfl(i) {
    let cur = 0, prev = 0;
    const used = [], skipped = [];
    for (const b of BR) {
      if (!S.on[b.id]) continue;
      const r = brandG(b.id, i);
      if (r.g === null) { if (r.why && r.why !== "not owned") skipped.push([b.id, r.why]); continue; }
      cur += D.brands[b.id].values[i]; prev += D.brands[b.id].values[i - 4]; used.push(b.id);
    }
    return { g: used.length ? cur / prev - 1 : null, used, skipped };
  }

  // ---------------------------------------------------------------- controls
  const qIn = $("#quarter");
  qIn.max = String(Q.length - 1 - I0);
  qIn.value = String(S.qi - I0);
  qIn.addEventListener("input", () => { S.qi = I0 + Number(qIn.value); render(); });
  document.querySelectorAll("[data-b]").forEach((b) => b.addEventListener("click", () => {
    S.on[b.dataset.b] = !S.on[b.dataset.b];
    render();
  }));
  for (const id of ["rev", "gr"]) {
    $(`#${id}`).addEventListener("click", (e) => {
      const hit = e.target.closest(".hit");
      if (!hit) return;
      S.qi = Number(hit.dataset.i); qIn.value = String(S.qi - I0); render();
    });
  }

  // ---------------------------------------------------------------- render
  function render() {
    const i = S.qi, q = Q[i];
    document.querySelectorAll("[data-b]").forEach((b) => {
      const on = S.on[b.dataset.b];
      b.setAttribute("aria-pressed", on); b.classList.toggle("g-key--dark", !on);
    });
    $("#q-out").textContent = ql(q);
    qIn.setAttribute("aria-valuetext", ql(q));
    $("#q-title").textContent = ql(q);

    const cg = consG(i), L = lfl(i);
    $("#st-cons").textContent = fmtG(cg);
    $("#st-lfl").textContent = Object.values(S.on).some(Boolean) ? fmtG(L.g) : "none shown";

    let rows = "";
    for (const b of BR) {
      const v = D.brands[b.id].values[i], basis = D.brands[b.id].basis[i];
      const r = brandG(b.id, i);
      const approx = basis === "derived" ? "≈" : "";
      const why = r.g === null && r.why && r.why !== "not owned" ? ` title="${esc(r.why)}"` : "";
      rows += `<tr class="${S.on[b.id] ? "" : "is-off"}"><th scope="row"><span class="cx-sw cx-sw--${b.id}" aria-hidden="true"></span>${b.name}</th>`
        + `<td class="num">${v === null ? "not owned" : approx + money(v)}</td>`
        + `<td class="num"${why}>${v === null ? "" : r.g === null ? "n/a" : fmtG(r.g)}</td></tr>`;
    }
    rows += `<tr class="cx-total"><th scope="row">Consolidated</th><td class="num">${money(D.consolidated[i])}</td><td class="num">${fmtG(cg)}</td></tr>`;
    $("#q-rows").innerHTML = rows;

    // the plain-language read of the chosen quarter
    const pre = D.brands.celsius.basis[i] === "all";
    let read = `${ql(q)}: consolidated revenue ${fmtG(cg)} on a year earlier.`;
    if (!Object.values(S.on).some(Boolean)) {
      read += " Turn on at least one brand to compare.";
    } else if (pre) {
      read += S.on.celsius
        ? " Before the acquisitions the CELSIUS brand is essentially the whole company, so the two match."
        : " Alani Nu and Rockstar were not part of Celsius yet.";
    } else if (L.g !== null) {
      const who = L.used.map((id) => NAME[id]);
      read += who.length === 1 ? ` ${who[0]} alone: ${fmtG(L.g)}.` : ` ${list(who)} together, like for like: ${fmtG(L.g)}.`;
    } else {
      read += " None of the shown brands has a like-for-like comparison this quarter.";
    }
    if (!pre && L.skipped.length) {
      read += ` Left out: ${L.skipped.map(([id, why]) => `${NAME[id]} (${why})`).join(", ")}.`;
    }
    $("#read").textContent = read;

    drawRev();
    drawGr();
  }

  // ---------------------------------------------------------------- charts
  function ticks(lo, hi, count) {
    const span = hi - lo || 1;
    const raw = span / count, mag = Math.pow(10, Math.floor(Math.log10(raw))), e = raw / mag;
    const step = mag * (e >= 7.5 ? 10 : e >= 3.5 ? 5 : e >= 1.5 ? 2 : 1);
    const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step;
    const out = [];
    for (let x = a; x <= b + step / 1e6; x += step) out.push(Math.round(x / step) * step);
    return { lo: a, hi: b, list: out };
  }
  function frame(svg, H) {
    const Wd = Math.max(280, Math.round(svg.getBoundingClientRect().width || svg.parentNode.clientWidth - 28));
    svg.setAttribute("viewBox", `0 0 ${Wd} ${H}`);
    svg.innerHTML = "";
    return Wd;
  }
  function xAxis(svg, X, H, pad, Wd, band) {
    svg.appendChild(el("line", { x1: pad.l, x2: Wd - pad.r, y1: H - pad.b, y2: H - pad.b, class: "axis" }));
    for (let i = I0; i < Q.length; i++) {
      if (!Q[i].endsWith("Q1")) continue;
      svg.appendChild(el("line", { x1: X(i) - band / 2, x2: X(i) - band / 2, y1: H - pad.b, y2: H - pad.b + 5, class: "axis" }));
      svg.appendChild(el("text", { x: X(i) - band / 2 + 3, y: H - 7, "text-anchor": "start" }, Q[i].slice(0, 4)));
    }
  }
  function hits(svg, X, band, pad, H, title) {
    for (let i = I0; i < Q.length; i++) {
      const r = el("rect", { x: X(i) - band / 2, y: pad.t, width: band, height: H - pad.t - pad.b, class: "hit", "data-i": i });
      r.appendChild(el("title", {}, title(i)));
      svg.appendChild(r);
    }
  }
  const quarterTitle = (i) => {
    const parts = BR.filter((b) => D.brands[b.id].values[i] !== null)
      .map((b) => `${b.name} ${D.brands[b.id].basis[i] === "derived" ? "≈" : ""}${money(D.brands[b.id].values[i])}`);
    return `${ql(Q[i])}: consolidated ${money(D.consolidated[i])}${parts.length ? "; " + parts.join(", ") : ""}`;
  };

  function drawRev() {
    const svg = $("#rev");
    const Wd = frame(svg, 0), H = Wd < 480 ? 190 : 200;
    svg.setAttribute("viewBox", `0 0 ${Wd} ${H}`);
    const pad = { l: 48, r: 6, t: 10, b: 24 };
    const n = Q.length - I0, band = (Wd - pad.l - pad.r) / n;
    const X = (i) => pad.l + band * (i - I0 + 0.5);
    let max = 0;
    for (let i = I0; i < Q.length; i++) {
      const stack = BR.reduce((a, b) => a + (D.brands[b.id].values[i] || 0), 0);
      max = Math.max(max, D.consolidated[i], stack);
    }
    const tk = ticks(0, max, 4);
    const Y = (v) => pad.t + (1 - v / tk.hi) * (H - pad.t - pad.b);
    svg.appendChild(el("rect", { x: X(S.qi) - band / 2, y: pad.t, width: band, height: H - pad.t - pad.b, fill: "var(--rule)", "fill-opacity": 0.7 }));
    for (const v of tk.list) {
      if (v > 0) svg.appendChild(el("line", { x1: pad.l, x2: Wd - pad.r, y1: Y(v), y2: Y(v), class: "grid" }));
      svg.appendChild(el("text", { x: pad.l - 6, y: Y(v) + 4, "text-anchor": "end" }, v.toLocaleString("en-US")));
    }
    const bw = Math.max(4, band * 0.62);
    for (let i = I0; i < Q.length; i++) {
      let base = 0;
      for (const b of BR) {
        const v = D.brands[b.id].values[i];
        if (!S.on[b.id] || v === null) continue;
        svg.appendChild(el("rect", { x: X(i) - bw / 2, y: Y(base + v), width: bw, height: Y(base) - Y(base + v), fill: b.col, stroke: "var(--panel)", "stroke-width": 1 }));
        base += v;
      }
    }
    xAxis(svg, X, H, pad, Wd, band);
    let d = "";
    for (let i = I0; i < Q.length; i++) d += `${i === I0 ? "M" : "L"}${X(i).toFixed(1)},${Y(D.consolidated[i]).toFixed(1)}`;
    svg.appendChild(el("path", { d, fill: "none", stroke: "var(--white)", "stroke-width": 1.6, "stroke-linejoin": "round" }));
    for (let i = I0; i < Q.length; i++) {
      svg.appendChild(el("circle", { cx: X(i), cy: Y(D.consolidated[i]), r: i === S.qi ? 3.6 : 2.4, fill: "var(--white)", stroke: i === S.qi ? "#000" : "none" }));
    }
    hits(svg, X, band, pad, H, quarterTitle);
    const shown = BR.filter((b) => S.on[b.id]);
    $("#rev-legend").innerHTML = shown.map((b) => `<span><i class="cx-sw cx-sw--${b.id}"></i>${b.name}</span>`).join("")
      + `<span><i class="cx-line cx-line--cons"></i>Consolidated, as reported</span>`;
    svg.setAttribute("aria-label", `Quarterly revenue, ${ql(Q[I0])} to ${ql(Q[Q.length - 1])}: bars stack ${shown.length ? list(shown.map((b) => b.name)) : "no brands"}, the line is consolidated revenue. ${quarterTitle(S.qi)}.`);
  }

  function drawGr() {
    const svg = $("#gr");
    const Wd = frame(svg, 0), H = Wd < 480 ? 160 : 165;
    svg.setAttribute("viewBox", `0 0 ${Wd} ${H}`);
    const pad = { l: 48, r: 6, t: 10, b: 24 };
    const n = Q.length - I0, band = (Wd - pad.l - pad.r) / n;
    const X = (i) => pad.l + band * (i - I0 + 0.5);
    const cons = [], like = [];
    for (let i = I0; i < Q.length; i++) { cons[i] = consG(i); like[i] = lfl(i).g; }
    const vals = [0];
    for (let i = I0; i < Q.length; i++) { vals.push(cons[i] * 100); if (like[i] !== null) vals.push(like[i] * 100); }
    const tk = ticks(Math.min(...vals), Math.max(...vals), 4);
    const Y = (v) => pad.t + (1 - (v - tk.lo) / (tk.hi - tk.lo)) * (H - pad.t - pad.b);
    svg.appendChild(el("rect", { x: X(S.qi) - band / 2, y: pad.t, width: band, height: H - pad.t - pad.b, fill: "var(--rule)", "fill-opacity": 0.7 }));
    for (const v of tk.list) {
      svg.appendChild(el("line", { x1: pad.l, x2: Wd - pad.r, y1: Y(v), y2: Y(v), class: v === 0 ? "axis" : "grid" }));
      svg.appendChild(el("text", { x: pad.l - 6, y: Y(v) + 4, "text-anchor": "end" }, v === 0 ? "0%" : `${signed(v, 0)}%`));
    }
    xAxis(svg, X, H, pad, Wd, band);
    for (const [arr, col] of [[like, "var(--amber)"], [cons, "var(--white)"]]) {
      let d = "", pen = false;
      for (let i = I0; i < Q.length; i++) {
        if (arr[i] === null) { pen = false; continue; }
        d += `${pen ? "L" : "M"}${X(i).toFixed(1)},${Y(arr[i] * 100).toFixed(1)}`; pen = true;
      }
      if (d) svg.appendChild(el("path", { d, fill: "none", stroke: col, "stroke-width": 1.6, "stroke-linejoin": "round" }));
      for (let i = I0; i < Q.length; i++) {
        if (arr[i] === null) continue;
        svg.appendChild(el("circle", { cx: X(i), cy: Y(arr[i] * 100), r: i === S.qi ? 3.6 : 2.4, fill: col, stroke: i === S.qi ? "#000" : "none" }));
      }
    }
    hits(svg, X, band, pad, H, (i) => {
      const L = lfl(i);
      return `${ql(Q[i])}: consolidated ${fmtG(cons[i])}; shown brands like for like ${fmtG(L.g)}${L.used.length ? ` (${list(L.used.map((id) => NAME[id]))})` : ""}`;
    });
    $("#gr-legend").innerHTML = `<span><i class="cx-line cx-line--cons"></i>Consolidated, as reported</span>`
      + `<span><i class="cx-line cx-line--lfl"></i>Shown brands, like for like</span>`;
    $("#gr-cap").textContent = `${LFL_RULE} `
      + (S.on.celsius ? `Before ${ql(Q[D.brands.celsius.basis.indexOf("derived")])} the two lines are the same.` : "");
    const L = lfl(S.qi);
    svg.setAttribute("aria-label", `Growth on a year earlier, ${ql(Q[I0])} to ${ql(Q[Q.length - 1])}. ${ql(Q[S.qi])}: consolidated ${fmtG(consG(S.qi))}, shown brands like for like ${fmtG(L.g)}.`);
  }

  // ---------------------------------------------------------------- notes
  (function notes() {
    const last = Q[Q.length - 1];
    $("#how").innerHTML = `<ul>
      <li><b>Consolidated:</b> ${esc(D.sources.consolidated)}</li>
      <li><b>Brands:</b> ${esc(D.sources.brands)} ${esc(D.sources.derived)}</li>
    </ul>`;
    $("#foot").textContent = `Company-reported revenue only, through ${ql(last)}. ${D.sources.q4} ${D.sources.later} ${D.sources.before} `
      + "The terminal's retail-scanner figures (Circana, quoted in the releases) are licensed data and are left out.";
  })();

  if ("ResizeObserver" in window) {
    let w = 0;
    new ResizeObserver((ent) => {
      const nw = Math.round(ent[0].contentRect.width);
      if (nw !== w) { w = nw; render(); }
    }).observe($(".cx-grid"));
  }
  render();
})();

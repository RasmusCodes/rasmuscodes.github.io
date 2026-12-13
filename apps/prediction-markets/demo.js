// Prices against outcomes: how often resolved Kalshi and Polymarket markets at each price paid out, from 7 days to
// 1 hour before close, and what buying YES in one price range returned 24 hours before close.
// Data: data.js, aggregates from the prediction-markets project (see demo-src/prediction-markets/build_data.py).
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const $ = (s) => document.querySelector(s);
  const NS = "http://www.w3.org/2000/svg";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const VEN = [{ key: "Kalshi", cls: "k" }, { key: "Polymarket", cls: "p" }];
  const HL = { 168: "7 days", 72: "3 days", 24: "24 hours", 6: "6 hours", 1: "1 hour" };
  // The paper's price buckets (paper/tables/flb_returns.csv lists each venue's rows in this order).
  const BK = [
    ["0–5¢", 0, 5], ["5–10¢", 5, 10], ["10–20¢", 10, 20], ["20–35¢", 20, 35], ["35–50¢", 35, 50],
    ["50–65¢", 50, 65], ["65–80¢", 65, 80], ["80–90¢", 80, 90], ["90–95¢", 90, 95], ["95–100¢", 95, 100],
  ];

  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const text = (parent, x, y, s, anchor, cls) => {
    const t = el("text", { x, y, "text-anchor": anchor || "start" }, parent);
    if (cls) t.setAttribute("class", cls);
    t.textContent = s;
    return t;
  };
  const int = (n) => n.toLocaleString("en-US");
  const cents = (p) => { const v = p * 100; return (v < 9.95 ? v.toFixed(1) : v.toFixed(0)) + "¢"; };
  const share = (f) => { const v = f * 100; return (v < 9.95 || v > 90.05 ? v.toFixed(1) : v.toFixed(0)) + "%"; };
  const ret = (r) => Kit.signed(r * 100, 1) + "%";
  const horizon = (h) => D.horizons.find((x) => x.h === h);
  const binAt = (bins, i) => bins.find((b) => Math.round(b.lo * 10) === i) || null;
  const flb = (venue, i) => D.flb.filter((r) => r.venue === venue)[i];

  let hz = 24, bk = 0, hovered = null, anim = 0;

  // ------------------------------------------------------------------ reliability chart
  const svg = $("#cal");
  const frame = el("g", {}, svg);
  const band = el("rect", { class: "band" }, svg);
  const bandL = el("line", { class: "band-edge" }, svg);
  const bandR = el("line", { class: "band-edge" }, svg);
  const diag = el("line", { class: "diag" }, svg);
  const layer = el("g", {}, svg);
  const hitArea = el("rect", { class: "hit" }, svg);   // on top: the nearest dot to the pointer is shown
  let W = 640, H = 400;
  const P = { l: 40, r: 12, t: 22, b: 38 };
  const sx = (v) => P.l + v * (W - P.l - P.r);
  const sy = (v) => H - P.b - v * (H - P.t - P.b);

  const marks = {};
  for (const v of VEN) {
    marks[v.key] = [];
    for (let i = 0; i < 10; i++) {
      const g = el("g", { class: `mark ${v.cls}` }, layer);
      const wk = el("line", { class: "wk" }, g);
      const dot = v.cls === "k" ? el("circle", { class: "dot", r: 5 }, g) : el("rect", { class: "dot", width: 9, height: 9 }, g);
      marks[v.key].push({ g, wk, dot, venue: v.key, i, cur: null, bin: null });
    }
  }

  function nearest(e) {
    const box = svg.getBoundingClientRect();
    const x = (e.clientX - box.left) * (W / box.width), y = (e.clientY - box.top) * (H / box.height);
    let best = null, bd = 24 * 24;
    for (const v of VEN) for (const m of marks[v.key]) {
      if (!m.bin || !m.cur) continue;
      const d = (sx(m.cur[0]) - x) ** 2 + (sy(m.cur[1]) - y) ** 2;
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  hitArea.addEventListener("pointermove", (e) => { const m = nearest(e); if (m !== hovered) show(m); });
  hitArea.addEventListener("pointerdown", (e) => show(nearest(e)));
  hitArea.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") show(null); });

  function place(m, c) {
    const [p, f, lo, hi] = c, cx = sx(p), cy = sy(f);
    m.wk.setAttribute("x1", cx); m.wk.setAttribute("x2", cx);
    m.wk.setAttribute("y1", sy(lo)); m.wk.setAttribute("y2", sy(hi));
    if (m.dot.tagName === "circle") { m.dot.setAttribute("cx", cx); m.dot.setAttribute("cy", cy); }
    else { m.dot.setAttribute("x", cx - 4.5); m.dot.setAttribute("y", cy - 4.5); }
  }

  function drawFrame() {
    const w = Math.round(svg.getBoundingClientRect().width) || 640;
    W = Math.max(280, w);
    H = Math.round(Math.min(380, Math.max(270, W * 0.52)));
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    frame.textContent = "";
    for (let t = 0; t <= 100; t += 20) {
      const v = t / 100;
      el("line", { class: "grid", x1: P.l, x2: W - P.r, y1: sy(v), y2: sy(v) }, frame);
      if (t > 0) el("line", { class: "grid", x1: sx(v), x2: sx(v), y1: P.t, y2: H - P.b }, frame);
      text(frame, P.l - 6, sy(v) + 4, String(t), "end");
      text(frame, sx(v), H - P.b + 15, String(t), t === 0 ? "start" : t === 100 ? "end" : "middle");
    }
    el("line", { class: "axis", x1: P.l, x2: W - P.r, y1: H - P.b, y2: H - P.b }, frame);
    el("line", { class: "axis", x1: P.l, x2: P.l, y1: P.t, y2: H - P.b }, frame);
    text(frame, W - P.r, H - 4, "Price before close (¢)", "end");
    text(frame, 4, 11, "Happened (%)", "start");
    diag.setAttribute("x1", sx(0)); diag.setAttribute("y1", sy(0));
    diag.setAttribute("x2", sx(1)); diag.setAttribute("y2", sy(1));
    hitArea.setAttribute("x", 0); hitArea.setAttribute("y", 0);
    hitArea.setAttribute("width", W); hitArea.setAttribute("height", H - P.b + 8);
    placeBand();
    for (const v of VEN) for (const m of marks[v.key]) if (m.cur) place(m, m.cur);
  }

  function placeBand() {
    const [, lo, hi] = BK[bk];
    const x0 = sx(lo / 100), x1 = sx(hi / 100);
    band.setAttribute("x", x0); band.setAttribute("width", x1 - x0);
    band.setAttribute("y", P.t); band.setAttribute("height", H - P.t - P.b);
    for (const [ln, x] of [[bandL, x0], [bandR, x1]]) {
      ln.setAttribute("x1", x); ln.setAttribute("x2", x);
      ln.setAttribute("y1", P.t); ln.setAttribute("y2", H - P.b);
    }
  }

  function setHorizon(h, animate) {
    hz = h;
    const H0 = horizon(h);
    const targets = [];
    for (const v of VEN) {
      const bins = H0.venues[v.key].bins;
      for (const m of marks[v.key]) {
        const b = binAt(bins, m.i);
        m.bin = b;
        if (!b) { m.g.style.display = "none"; continue; }
        m.g.style.display = "";
        const to = [b.p, b.f, b.lo95, b.hi95];
        targets.push({ m, from: m.cur || to, to });
      }
    }
    cancelAnimationFrame(anim);
    if (!animate || reduced) {
      for (const t of targets) { t.m.cur = t.to; place(t.m, t.to); }
    } else {
      const t0 = performance.now(), dur = 420;
      const step = (now) => {
        const u = Math.min(1, (now - t0) / dur);
        const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        for (const t of targets) {
          t.m.cur = t.from.map((a, k) => a + (t.to[k] - a) * e);
          place(t.m, t.m.cur);
        }
        if (u < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    }
    document.querySelectorAll(".pm-keys .g-key").forEach((k) => {
      const on = Number(k.dataset.h) === h;
      k.classList.toggle("g-key--dark", !on);
      k.setAttribute("aria-pressed", String(on));
    });
    $("#cal-sub").textContent = `${HL[h]} out`;
    renderStats();
    renderTable();
    show(null);
  }

  function show(m) {
    if (hovered) hovered.g.classList.remove("is-on");
    hovered = m && m.bin ? m : null;
    const r = $("#readout");
    if (hovered) {
      hovered.g.classList.add("is-on");
      r.innerHTML = `<b>${hovered.venue}</b>, priced ${Math.round(hovered.bin.lo * 100)}–${Math.round(hovered.bin.hi * 100)}¢: ` +
        `<b>${int(hovered.bin.n)}</b> markets at an average ${cents(hovered.bin.p)}; <b>${share(hovered.bin.f)}</b> happened ` +
        `(95% interval ${share(hovered.bin.lo95)} to ${share(hovered.bin.hi95)}).`;
    } else {
      const H0 = horizon(hz);
      const k = H0.venues.Kalshi, p = H0.venues.Polymarket;
      r.innerHTML = `${HL[hz]} before close, <b>${int(k.n)}</b> Kalshi markets (${int(k.events)} events) and <b>${int(p.n)}</b> ` +
        `Polymarket markets (${int(p.events)} events) had a usable price. Point at or tap a dot for its numbers.`;
    }
  }

  function renderStats() {
    const H0 = horizon(hz);
    $("#stats").innerHTML = VEN.map((v) => {
      const s = H0.venues[v.key];
      return `<tr><td><i class="pm-mk pm-mk--${v.cls}"></i>${v.key}</td><td class="num">${int(s.n)}</td>` +
        `<td class="num">${s.b.toFixed(2)} (${s.se_b.toFixed(2)})</td><td class="num">${(s.ece * 100).toFixed(1)} pts</td></tr>`;
    }).join("");
  }

  function renderTable() {
    const H0 = horizon(hz);
    const head = "<th class='num' scope='col'>Markets</th><th class='num' scope='col'>Average price</th>" +
      "<th class='num' scope='col'>Happened</th><th class='num' scope='col'>95% interval</th>";
    let rows = "";
    for (let i = 0; i < 10; i++) {
      rows += `<tr><td>${i * 10}–${i * 10 + 10}¢</td>` + VEN.map((v) => {
        const b = binAt(H0.venues[v.key].bins, i);
        return b ? `<td class="num">${int(b.n)}</td><td class="num">${cents(b.p)}</td><td class="num">${share(b.f)}</td>` +
          `<td class="num">${share(b.lo95)} to ${share(b.hi95)}</td>` : "<td colspan='4'>No markets</td>";
      }).join("") + "</tr>";
    }
    $("#tbl").innerHTML = `<caption>${HL[hz]} before close, by 10¢ price bin.</caption>` +
      `<thead><tr><th scope="col" rowspan="2">Price bin</th><th scope="colgroup" colspan="4">Kalshi</th><th scope="colgroup" colspan="4">Polymarket</th></tr>` +
      `<tr>${head}${head}</tr></thead><tbody>${rows}</tbody>`;
  }

  // ------------------------------------------------------------------ buying one price range (24 hours out)
  const bWrap = $("#buckets");
  BK.forEach(([label], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "g-key g-key--sm" + (i === bk ? "" : " g-key--dark");
    b.textContent = label;
    b.setAttribute("aria-pressed", String(i === bk));
    b.addEventListener("click", () => setBucket(i));
    bWrap.appendChild(b);
  });

  function setBucket(i) {
    bk = i;
    bWrap.querySelectorAll(".g-key").forEach((k, j) => {
      k.classList.toggle("g-key--dark", j !== i);
      k.setAttribute("aria-pressed", String(j === i));
    });
    placeBand();
    renderBet();
  }

  function renderBet() {
    $("#bet").innerHTML = VEN.map((v) => {
      const r = flb(v.key, bk);
      return `<p class="pm-venue"><i class="pm-mk pm-mk--${v.cls}"></i><span><b>${v.key}</b>: ${int(r.n)} markets ` +
        `(${int(r.events)} events) at an average ${cents(r.p)}, <b>${share(r.won)}</b> paid out. Mean return ` +
        `<b class="${r.ret < 0 ? "down" : "up"}">${ret(r.ret)}</b> (95% interval ${ret(r.lo95)} to ${ret(r.hi95)}).</span></p>`;
    }).join("");
    drawForest();
  }

  const forest = $("#forest");
  const fg = el("g", {}, forest);
  function drawForest() {
    const w = Math.max(260, Math.round(forest.getBoundingClientRect().width) || 400), h = 86, L = 84, R = 16;
    const fx = (v) => L + ((v + 1) / 2) * (w - L - R);
    forest.setAttribute("viewBox", `0 0 ${w} ${h}`);
    fg.textContent = "";
    const narrow = w - L - R < 260;   // phones: label only -100%, 0 and +100%
    for (const t of [-1, -0.5, 0, 0.5, 1]) {
      el("line", { class: t === 0 ? "zero" : "grid", x1: fx(t), x2: fx(t), y1: 4, y2: h - 22 }, fg);
      if (narrow && Math.abs(t) === 0.5) continue;
      text(fg, fx(t), h - 7, t === 0 ? "0" : Kit.signed(t * 100, 0) + "%", t === -1 ? "start" : t === 1 ? "end" : "middle");
    }
    VEN.forEach((v, j) => {
      const r = flb(v.key, bk), y = 17 + j * 27;
      text(fg, L - 10, y + 4, v.key, "end");
      el("line", { class: v.cls + "w", x1: fx(r.lo95), x2: fx(r.hi95), y1: y, y2: y }, fg);
      if (v.cls === "k") el("circle", { class: "k", cx: fx(r.ret), cy: y, r: 5 }, fg);
      else el("rect", { class: "p", x: fx(r.ret) - 4.5, y: y - 4.5, width: 9, height: 9 }, fg);
    });
  }

  // Out-of-sample test of trading on the miscalibration (paper/tables/recalibration_oos.csv; Platt and isotonic maps,
  // rows with no trades skipped).
  const rc = D.recal.filter((r) => r.trades > 0);
  const edges = (venue) => rc.filter((r) => r.venue === venue).map((r) => r.edge).sort((a, b) => b - a)
    .map((e) => Kit.signed(e * 100, 1) + "¢").join(" and ");
  $("#recal").textContent = `Tested on the later half of each venue's markets, trading rules fitted on the earlier half ` +
    `lost money on Kalshi (${edges("Kalshi")} a contract) and made nothing distinguishable from zero on Polymarket (${edges("Polymarket")}).`;

  // ------------------------------------------------------------------ wiring
  document.querySelectorAll(".pm-keys .g-key").forEach((k) => {
    k.addEventListener("click", () => setHorizon(Number(k.dataset.h), true));
  });
  drawFrame();
  setHorizon(24, false);
  setBucket(0);
  let lastW = 0;
  const relayout = () => {
    const w = Math.round(svg.getBoundingClientRect().width);
    if (w && w !== lastW) { lastW = w; drawFrame(); drawForest(); }
  };
  if ("ResizeObserver" in window) new ResizeObserver(relayout).observe(svg.parentElement);
  else window.addEventListener("resize", relayout);
})();

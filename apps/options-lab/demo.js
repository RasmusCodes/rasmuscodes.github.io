// Option strategy builder: the options lab's structures priced in the page (engine.js), beside the lab's SVI and
// hybrid (Andreasen-Huge) fits to one SPX expiry of the 12 November 2026 close (data.js, written by
// demo-src/options-lab/build_data.py from reports/surface/ in the options-lab folder).
(() => {
  "use strict";
  const E = window.OptEngine, D = window.DEMO_DATA.smile;
  const $ = (s) => document.querySelector(s);
  const NS = "http://www.w3.org/2000/svg";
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
  const int = (v) => Math.round(v).toLocaleString("en-US");
  const money = (v) => Kit.money(Math.round(v), 0);
  const smoney = (v) => (Math.round(v) === 0 ? "$0" : Kit.signedMoney(Math.round(v), 0));
  const pct = (f) => Math.round(f * 100) + "%";
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const width = (svg, min) => Math.max(min, Math.round(svg.getBoundingClientRect().width) || 600);
  // Round chart steps: 1, 2, 2.5 or 5 times a power of ten.
  const niceStep = (span, n) => {
    const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw)));
    return [1, 2, 2.5, 5, 10].map((f) => f * p).find((s) => s >= raw);
  };

  // ------------------------------------------------------------------ strategy builder
  const NAMES = {
    straddle: ["Long straddle", "Short straddle"],
    strangle: ["Long strangle", "Short strangle"],
    put_spread: ["Put credit spread", "Put debit spread"],
    iron_condor: ["Short iron condor", "Long iron condor"],
    calendar: ["Long call calendar", "Short call calendar"],
    diagonal: ["Long call diagonal", "Short call diagonal"],
    risk_reversal: ["Long risk reversal", "Short risk reversal"],
  };
  const st = { strat: "straddle", rev: false, hedge: false, S: 7000, vol: 0.2, r: 0.04, days: 30 };
  let cur = null;

  function compute() {
    const m = E.market(st.S, st.vol, st.r);
    const pos = E.build(st.strat, m, st.days, st.rev ? -1 : 1, st.hedge);
    const v0 = E.value(pos, m);
    const z = Math.min(0.6, Math.max(0.05, 3 * st.vol * Math.sqrt(st.days / 365)));
    const N = 241, xs = [], exp = [], now = [];
    for (let i = 0; i < N; i++) {
      const X = st.S * Math.exp(-z + (2 * z * i) / (N - 1));
      xs.push(X);
      exp.push(E.pnl(pos, m, X, true, v0));
      now.push(E.pnl(pos, m, X, false, v0));
    }
    const be = [];                           // break-even levels at the (first) expiry
    const f = (X) => E.pnl(pos, m, X, true, v0);
    for (let i = 1; i < N; i++) {
      let a = xs[i - 1], b = xs[i], fa = exp[i - 1];
      if (fa === 0) { be.push(a); continue; }
      if (fa * exp[i] >= 0) continue;
      for (let j = 0; j < 60; j++) {
        const c = 0.5 * (a + b), fc = f(c);
        if (fa * fc <= 0) b = c; else { a = c; fa = fc; }
      }
      be.push(0.5 * (a + b));
    }
    return { m, pos, v0, rk: E.risk(pos, m), xs, exp, now, be, two: st.strat === "calendar" || st.strat === "diagonal" };
  }

  const pay = $("#pay");
  const pg = el("g", {}, pay);
  const cross = el("g", { class: "cross", visibility: "hidden" }, pay);
  const crossL = el("line", { class: "cross-l" }, cross);
  const crossE = el("circle", { class: "exp-dot", r: 4 }, cross);
  const crossN = el("circle", { class: "now-dot", r: 4 }, cross);
  const payHit = el("rect", { class: "hit" }, pay);
  let PX = null;                                       // current scales, for the pointer readout

  function drawPay() {
    const c = cur, W = width(pay, 280), H = Math.round(Math.min(280, Math.max(200, W * 0.36)));
    const P = { l: 52, r: 12, t: 20, b: 30 };
    pay.setAttribute("viewBox", `0 0 ${W} ${H}`);
    pg.textContent = "";
    let lo = Math.min(0, ...c.exp, ...c.now), hi = Math.max(0, ...c.exp, ...c.now);
    if (hi - lo < 1) { hi += 1; lo -= 1; }
    const yStep = niceStep(hi - lo, 4);
    lo = Math.floor(lo / yStep) * yStep; hi = Math.ceil(hi / yStep) * yStep;
    const x0 = c.xs[0], x1 = c.xs[c.xs.length - 1];
    const sx = (X) => P.l + ((X - x0) / (x1 - x0)) * (W - P.l - P.r);
    const sy = (v) => H - P.b - ((v - lo) / (hi - lo)) * (H - P.t - P.b);
    PX = { sx, sy, P, W, H, x0, x1 };
    const yLab = (v) => (v === 0 ? "0" : (v < 0 ? "−$" : "$") + (Math.abs(v) >= 1000 ? +(Math.abs(v) / 1000).toFixed(1) + "k" : int(Math.abs(v))));
    for (let j = 0; lo + j * yStep <= hi + yStep / 2; j++) {
      const v = Math.abs(lo + j * yStep) < yStep * 1e-6 ? 0 : lo + j * yStep;
      el("line", { class: "grid", x1: P.l, x2: W - P.r, y1: sy(v), y2: sy(v) }, pg);
      text(pg, P.l - 6, sy(v) + 4, yLab(Math.round(v)), "end");
    }
    el("line", { class: "zero", x1: P.l, x2: W - P.r, y1: sy(0), y2: sy(0) }, pg);
    const xStep = niceStep(x1 - x0, Math.max(3, Math.floor((W - P.l - P.r) / 90)));
    for (let X = Math.ceil(x0 / xStep) * xStep; X <= x1; X += xStep) {
      el("line", { class: "grid", x1: sx(X), x2: sx(X), y1: P.t, y2: H - P.b }, pg);
      text(pg, sx(X), H - P.b + 15, int(X), "middle");
    }
    el("line", { class: "axis", x1: P.l, x2: W - P.r, y1: H - P.b, y2: H - P.b }, pg);
    text(pg, W - P.r, H - 3, "Index level", "end");
    text(pg, 4, 11, "Profit or loss", "start");
    const strikes = [...new Set(c.pos.filter((g) => g.index === undefined).map((g) => g.K))];
    for (const K of strikes) {
      if (K >= x0 && K <= x1) el("line", { class: "strike", x1: sx(K), x2: sx(K), y1: H - P.b, y2: H - P.b - 8 }, pg);
    }
    el("line", { class: "spot", x1: sx(st.S), x2: sx(st.S), y1: P.t, y2: H - P.b }, pg);
    const path = (vals) => vals.map((v, i) => `${i ? "L" : "M"}${sx(c.xs[i]).toFixed(1)},${sy(v).toFixed(1)}`).join("");
    el("path", { class: "now", d: path(c.now) }, pg);
    el("path", { class: "exp", d: path(c.exp) }, pg);
    for (const X of c.be) el("circle", { class: "be", cx: sx(X), cy: sy(0), r: 3.5 }, pg);
    payHit.setAttribute("x", P.l); payHit.setAttribute("y", 0);
    payHit.setAttribute("width", W - P.l - P.r); payHit.setAttribute("height", H - P.b);
    crossL.setAttribute("y1", P.t); crossL.setAttribute("y2", H - P.b);
  }

  const levelChange = (X) => Kit.signed((X / st.S - 1) * 100, 1) + "%";
  function payDefault() {
    const c = cur, when = c.two ? "at the first expiry" : "at expiry";
    const cost = Math.round(c.v0) > 0 ? `Costs <b>${money(c.v0)}</b> to open` : Math.round(c.v0) < 0 ? `Brings in <b>${money(-c.v0)}</b> to open` : "Costs nothing to open";
    const lv = c.be.map((X) => `<b>${int(X)}</b>`);
    const list = lv.length > 1 ? `${lv.slice(0, -1).join(", ")} and ${lv[lv.length - 1]}` : lv[0];
    const be = lv.length ? `breaks even ${when} at ${list}` : `does not break even ${when} on this chart`;
    $("#pay-read").innerHTML = `${cost} and ${be}. Point at the chart for the P&L at any index level.`;
  }
  function payAt(e) {
    if (!PX) return;
    const box = pay.getBoundingClientRect(), x = (e.clientX - box.left) * (PX.W / box.width);
    const f = Math.min(1, Math.max(0, (x - PX.P.l) / (PX.W - PX.P.l - PX.P.r)));
    const i = Math.round(f * (cur.xs.length - 1)), X = cur.xs[i];
    crossL.setAttribute("x1", PX.sx(X)); crossL.setAttribute("x2", PX.sx(X));
    crossE.setAttribute("cx", PX.sx(X)); crossE.setAttribute("cy", PX.sy(cur.exp[i]));
    crossN.setAttribute("cx", PX.sx(X)); crossN.setAttribute("cy", PX.sy(cur.now[i]));
    cross.setAttribute("visibility", "visible");
    $("#pay-read").innerHTML = `Index at <b>${int(X)}</b> (${levelChange(X)}): <b>${smoney(cur.exp[i])}</b> ${cur.two ? "at the first expiry" : "at expiry"}, ` +
      `<b>${smoney(cur.now[i])}</b> if it moved there today.`;
  }
  payHit.addEventListener("pointermove", payAt);
  payHit.addEventListener("pointerdown", payAt);
  payHit.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    cross.setAttribute("visibility", "hidden");
    payDefault();
  });

  function renderStats() {
    const rk = cur.rk;
    const box = (label, val, title) => `<div class="g-stat"${title ? ` title="${title}"` : ""}><span>${label}</span><b>${val}</b></div>`;
    $("#risk").innerHTML =
      box("Delta, index +1%", smoney(rk.delta_1pct), "P&L of a 1% rise in the index, first order") +
      box("Gamma, 1% move", smoney(rk.gamma_1pct), "Second-order P&L of a 1% index move either way") +
      box("Vega, +1 vol pt", smoney(rk.vega_1vp), "P&L of volatility rising by one percentage point") +
      box("Theta, per day", smoney(rk.theta_1d), "P&L of one calendar day passing");
  }

  function renderLegs() {
    const rows = cur.pos.map((g) => {
      if (g.index !== undefined) {
        return `<tr><td>${g.index > 0 ? "Buy" : "Sell"} ${Math.abs(g.index).toFixed(2)} units of the index</td><td class="num">–</td>` +
          `<td class="num">–</td><td class="num">${int(g.entry)}</td></tr>`;
      }
      const days = Math.round((g.T - cur.m.t) * 365);
      return `<tr><td>${g.qty > 0 ? "Buy" : "Sell"} ${Math.abs(g.qty)} ${g.cp > 0 ? "call" : "put"}</td><td class="num">${int(g.K)}</td>` +
        `<td class="num">${days} days</td><td class="num">${E.optionPrice(g, cur.m).toFixed(2)}</td></tr>`;
    }).join("");
    $("#legs").innerHTML = `<thead><tr><th scope="col">Leg</th><th scope="col" class="num">Strike</th><th scope="col" class="num">Expiry</th>` +
      `<th scope="col" class="num">Price, index points</th></tr></thead><tbody>${rows}</tbody>`;
  }

  function update() {
    cur = compute();
    $("#pos-name").textContent = NAMES[st.strat][st.rev ? 1 : 0] + (st.hedge ? ", delta-hedged" : "");
    $("#lg-exp").textContent = cur.two ? "at the first expiry" : "at expiry";
    drawPay();
    cross.setAttribute("visibility", "hidden");
    payDefault();
    renderStats();
    renderLegs();
  }

  const sliders = {
    spot: { key: "S", fmt: (v) => int(v), to: (v) => v },
    vol: { key: "vol", fmt: (v) => v + "%", to: (v) => v / 100 },
    rate: { key: "r", fmt: (v) => v.toFixed(2) + "%", to: (v) => v / 100 },
    days: { key: "days", fmt: (v) => (st.strat === "calendar" || st.strat === "diagonal" ? `${v} and ${2 * v}` : String(v)), to: (v) => v },
  };
  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  };
  const showSlider = (id) => { $(`#${id}-o`).textContent = sliders[id].fmt(Number($(`#${id}`).value)); };
  for (const id in sliders) {
    const inp = $(`#${id}`);
    st[sliders[id].key] = sliders[id].to(Number(inp.value));
    showSlider(id);
    inp.addEventListener("input", () => {
      st[sliders[id].key] = sliders[id].to(Number(inp.value));
      showSlider(id);
      schedule();
    });
  }
  const sel = $("#strat");
  st.strat = sel.value;
  sel.addEventListener("change", () => { st.strat = sel.value; showSlider("days"); update(); });
  for (const [id, key] of [["rev", "rev"], ["hedge", "hedge"]]) {
    const b = $(`#${id}`);
    b.addEventListener("click", () => {
      st[key] = !st[key];
      b.setAttribute("aria-pressed", String(st[key]));
      b.classList.toggle("g-key--dark", !st[key]);
      update();
    });
  }

  // ------------------------------------------------------------------ SPX smile
  const smile = $("#smile");
  const sg = el("g", {}, smile);
  const sCross = el("g", { class: "cross", visibility: "hidden" }, smile);
  const sCrossL = el("line", { class: "cross-l" }, sCross);
  const sCrossA = el("circle", { class: "ah-dot", r: 4 }, sCross);
  const sCrossS = el("circle", { class: "svi-dot", r: 4 }, sCross);
  const smileHit = el("rect", { class: "hit" }, smile);
  const slices = D.slices;
  let si = Math.max(0, slices.findIndex((s) => s.label === "SPX 2026-12-18"));
  let SX = null;
  // Raw SVI (src/optlab/surface/svi.py): w(k) = a + b (rho (k - m) + sqrt((k - m)^2 + s^2)), vol = sqrt(w / T).
  const sviVol = (p, T, k) => {
    const [a, b, rho, m, s] = p, x = k - m;
    return Math.sqrt(Math.max(a + b * (rho * x + Math.sqrt(x * x + s * s)), 0) / T);
  };
  const ahVol = (s, k) => {                         // the hybrid's vols, sampled at 81 even steps from k0 to k1
    const f = ((k - s.k0) / (s.k1 - s.k0)) * (s.ah.length - 1), i = Math.min(s.ah.length - 2, Math.max(0, Math.floor(f)));
    return s.ah[i] + (s.ah[i + 1] - s.ah[i]) * (f - i);
  };
  const dateOf = (label) => {
    const [y, mo, d] = label.split(" ")[1].split("-").map(Number);
    return `${d} ${MONTHS[mo - 1]} ${y}`;
  };
  // Strike ticks in % of the forward on a log-moneyness axis: even steps when the range is narrow, otherwise the
  // roundest values that keep labels apart.
  const TIERS = [[100], [50, 200], [25, 75, 150, 300, 400], [10, 20, 30, 40, 60, 70, 80, 90, 110, 120, 125, 130, 140, 175, 250, 350]];
  function pctTicks(s, sx) {
    const pLo = 100 * Math.exp(s.k0), pHi = 100 * Math.exp(s.k1), at = (p) => sx(Math.log(p / 100));
    if (s.k1 - s.k0 < 0.8) {
      for (const step of [1, 2, 2.5, 5, 10, 20, 25, 50]) {
        if (!(at(pHi) - at(pHi - step) >= 36)) continue;
        const out = [];
        for (let p = Math.ceil(pLo / step) * step; p <= pHi; p += step) out.push(+p.toFixed(1));
        return out;
      }
    }
    const out = [];
    for (const tier of TIERS) {
      for (const p of tier) {
        if (p < pLo || p > pHi) continue;
        if (out.every((o) => Math.abs(at(o) - at(p)) >= 40)) out.push(p);
      }
    }
    return out;
  }

  function drawSmile() {
    const s = slices[si], W = width(smile, 260), H = Math.round(Math.min(270, Math.max(200, W * 0.6)));
    const P = { l: 40, r: 12, t: 20, b: 30 };
    smile.setAttribute("viewBox", `0 0 ${W} ${H}`);
    sg.textContent = "";
    const n = s.ah.length, ks = Array.from({ length: n }, (_, i) => s.k0 + ((s.k1 - s.k0) * i) / (n - 1));
    const sv = ks.map((k) => sviVol(s.svi, s.T, k));
    const all = s.ah.concat(sv).map((v) => v * 100);
    const yStep = niceStep(Math.max(...all) - Math.min(...all), 5);
    const lo = Math.floor(Math.min(...all) / yStep) * yStep, hi = Math.ceil(Math.max(...all) / yStep) * yStep;
    const sx = (k) => P.l + ((k - s.k0) / (s.k1 - s.k0)) * (W - P.l - P.r);
    const sy = (v) => H - P.b - ((v * 100 - lo) / (hi - lo)) * (H - P.t - P.b);
    SX = { s, sx, sy, P, W, H };
    el("rect", { class: "band", x: sx(s.qlo), y: P.t, width: sx(s.qhi) - sx(s.qlo), height: H - P.t - P.b }, sg);
    for (let j = 0; lo + j * yStep <= hi + yStep / 2; j++) {
      const v = lo + j * yStep;
      el("line", { class: "grid", x1: P.l, x2: W - P.r, y1: sy(v / 100), y2: sy(v / 100) }, sg);
      text(sg, P.l - 6, sy(v / 100) + 4, String(+v.toFixed(1)), "end");
    }
    for (const p of pctTicks(s, sx)) {
      const x = sx(Math.log(p / 100));
      el("line", { class: "grid", x1: x, x2: x, y1: P.t, y2: H - P.b }, sg);
      text(sg, x, H - P.b + 15, p + "%", "middle");
    }
    el("line", { class: "axis", x1: P.l, x2: W - P.r, y1: H - P.b, y2: H - P.b }, sg);
    text(sg, W - P.r, H - 3, "Strike, % of forward", "end");
    text(sg, 4, 11, "Implied vol (%)", "start");
    const path = (vals) => vals.map((v, i) => `${i ? "L" : "M"}${sx(ks[i]).toFixed(1)},${sy(v).toFixed(1)}`).join("");
    el("path", { class: "svi", d: path(sv) }, sg);
    el("path", { class: "ah", d: path(s.ah) }, sg);
    smileHit.setAttribute("x", P.l); smileHit.setAttribute("y", 0);
    smileHit.setAttribute("width", W - P.l - P.r); smileHit.setAttribute("height", H - P.b);
    sCrossL.setAttribute("y1", P.t); sCrossL.setAttribute("y2", H - P.b);
  }

  function smileDefault() {
    $("#smile-read").textContent = `${int(slices[si].n)} quotes on this expiry, all inside the shaded band; beyond it both fits ` +
      `extrapolate. Point at the chart to read both fits at a strike.`;
  }
  function smileAt(e) {
    if (!SX) return;
    const { s, sx, sy, P, W } = SX, box = smile.getBoundingClientRect(), x = (e.clientX - box.left) * (W / box.width);
    const k = s.k0 + Math.min(1, Math.max(0, (x - P.l) / (W - P.l - P.r))) * (s.k1 - s.k0);
    const a = ahVol(s, k), b = sviVol(s.svi, s.T, k);
    sCrossL.setAttribute("x1", sx(k)); sCrossL.setAttribute("x2", sx(k));
    sCrossA.setAttribute("cx", sx(k)); sCrossA.setAttribute("cy", sy(a));
    sCrossS.setAttribute("cx", sx(k)); sCrossS.setAttribute("cy", sy(b));
    sCross.setAttribute("visibility", "visible");
    const quoted = k >= s.qlo && k <= s.qhi ? "" : " (no quotes here)";
    $("#smile-read").innerHTML = `Strike at <b>${(100 * Math.exp(k)).toFixed(1)}%</b> of the forward${quoted}: hybrid <b>${(a * 100).toFixed(1)}%</b>, ` +
      `SVI <b>${(b * 100).toFixed(1)}%</b>.`;
  }
  smileHit.addEventListener("pointermove", smileAt);
  smileHit.addEventListener("pointerdown", smileAt);
  smileHit.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    sCross.setAttribute("visibility", "hidden");
    smileDefault();
  });

  function setExpiry(i) {
    si = i;
    const s = slices[si];
    $("#exp-o").textContent = `${dateOf(s.label)}, ${Math.round(s.T * 365)} days`;
    drawSmile();
    sCross.setAttribute("visibility", "hidden");
    smileDefault();
    $("#fit").innerHTML =
      `<tr><td><i class="ol-mk ol-mk--ah"></i>Hybrid</td><td class="num">${s.ah_rmse.toFixed(2)}</td><td class="num">${pct(s.ah_in)}</td></tr>` +
      `<tr><td><i class="ol-mk ol-mk--svi"></i>SVI</td><td class="num">${s.svi_rmse.toFixed(2)}</td><td class="num">${pct(s.svi_in)}</td></tr>`;
  }
  $("#fit-note").textContent = `Error: root-mean-square gap to the quotes' mid vols. Inside bid-ask: share of quotes the fit puts ` +
    `between bid and ask. Medians over all ${D.n_slices} expiries (${int(D.n_quotes)} quotes): ${D.ah_median.toFixed(2)} against ` +
    `${D.svi_median.toFixed(2)} vol points, ${pct(D.ah_in_median)} against ${pct(D.svi_in_median)}.`;
  const expIn = $("#exp");
  expIn.max = String(slices.length - 1);
  expIn.value = String(si);
  expIn.addEventListener("input", () => setExpiry(Number(expIn.value)));

  // ------------------------------------------------------------------ start
  update();
  setExpiry(si);
  const seen = new Map();
  const relayout = (entries) => {
    for (const en of entries) {
      const w = Math.round(en.contentRect.width);
      if (seen.get(en.target) === w) continue;
      seen.set(en.target, w);
      if (en.target === pay.parentElement) drawPay(); else drawSmile();
    }
  };
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(relayout);
    ro.observe(pay.parentElement);
    ro.observe(smile.parentElement);
  } else {
    window.addEventListener("resize", () => { drawPay(); drawSmile(); });
  }
})();

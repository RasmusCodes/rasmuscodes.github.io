// What GTA VI is worth to Take-Two. value() below is a line-for-line port of value() in the project's
// scripts/dcf_model.py (gta6-ttwo), taken apart into GTA VI copies, GTA VI Online and the rest of Take-Two.
// The visitor's inputs scale the model's own paths: copies scale every year's units, net revenue per copy
// scales the whole per-copy path, Online scales the Online path; bear and bull scale the same way.
(() => {
  "use strict";
  const { $ } = Kit;
  const D = window.DEMO_DATA, M = D.model;
  const SCN = ["bear", "base", "bull"];
  const NAME = { bear: "Bear", base: "Base", bull: "Bull" };
  const DEF = { units: 38, nrpu: 60, online: 1300, wacc: 9.03, sbc: true };
  const U0 = M.scen.base.units[0];                                  // 38M copies by March 2027
  const P0 = M.nrpu[0];                                             // $60 net per copy in FY27
  const O0 = M.scen.base.online[3];                                 // $1,300M of GTA VI Online in FY30
  const LIFE = M.scen.base.units.reduce((a, b) => a + b, 0);        // 139M copies to FY36
  const PRICE = M.price;

  const money = (v) => Kit.money(v, 0);
  const bn = (m, d) => "$" + (m / 1000).toFixed(d) + "B";
  const times = (x) => x.toFixed(1);

  // ---- the model
  function value(s, p) {
    const sc = M.scen[s], at = 1 - M.tax, w = p.wacc;
    const df = M.t.map((t) => Math.pow(1 + w, -t));
    const tvdf = df[9] * Math.pow(1 + w, -0.5);
    const full = [], onl = [], rest = [];
    let fnb9 = 0, onb9 = 0, base9 = 0;
    for (let i = 0; i < 10; i++) {
      const fnb = sc.units[i] * p.us * (M.nrpu[i] * p.k + (i === 0 ? sc.nrpu_adj : 0));
      const onb = sc.online[i] * p.os;
      full.push((fnb * M.game_margin - sc.mktg[i]) * at);
      onl.push(onb * M.online_margin * at);
      const zk = M.zk_nb[i] * M.zk_margin[i];
      const cat = sc.catalog[i] * M.catalog_margin * at;
      const sbc = p.sbc ? -M.sbc[i] * at : 0;
      const rock = i === 0 ? -M.rockstar_fy27_spend * at : 0;
      rest.push(zk + cat + rock - M.extra_capex[i] + sbc);
      if (i === 9) { fnb9 = fnb; onb9 = onb; base9 = zk + cat + sbc; }
    }
    // 75% of FY27's GTA VI cash arrives by 31 March 2027, the rest in FY28
    const collect = (a) => { const a0 = a[0]; a[0] = a0 * M.fy27_collected; a[1] += a0 * (1 - M.fy27_collected); };
    collect(full); collect(onl);
    rest[0] -= M.q1_fy27_fcf;                    // Q1 FY27 cash is already in the 30 June net debt
    const pv = (a) => a.reduce((acc, v, i) => acc + v * df[i], 0);
    const tvTail = (fnb9 * M.game_margin - sc.mktg[9]) * at * 0.9 / (w + 0.10);
    const tvOnline = onb9 * M.online_margin * at * (1 + M.online_g) / (w - M.online_g);
    const tvBase = base9 * (1 + M.g) / (w - M.g);
    const sh = M.shares_m;
    const o = {
      full: (pv(full) + tvTail * tvdf) / sh,
      online: (pv(onl) + tvOnline * tvdf) / sh,
      rest: (pv(rest) + tvBase * tvdf - M.net_debt) / sh,
    };
    o.total = o.full + o.online + o.rest;
    return o;
  }

  function weighted(p) {
    const res = {}, w = { full: 0, online: 0, rest: 0, total: 0 };
    for (const s of SCN) {
      res[s] = value(s, p);
      for (const k in w) w[k] += M.weights[s] * res[s][k];
    }
    return { res, w };
  }

  // Online the price needs: bisection on the base case's Online scale, as implied_scale() in the model.
  function impliedOnline(p) {
    let lo = 0, hi = 8, mid = 0;
    for (let i = 0; i < 60; i++) {
      mid = (lo + hi) / 2;
      if (value("base", Object.assign({}, p, { os: mid })).total < PRICE) lo = mid; else hi = mid;
    }
    return mid;
  }

  // ---- inputs
  const el = { units: $("#units"), nrpu: $("#nrpu"), online: $("#online"), wacc: $("#wacc"), sbc: $("#sbc") };
  const params = () => ({
    us: +el.units.value / U0,
    k: +el.nrpu.value / P0,
    os: +el.online.value / O0,
    wacc: Math.round(+el.wacc.value * 100) / 10000,
    sbc: el.sbc.checked,
  });

  // ---- value chart: stacked parts per row, price as a dashed line
  const PARTS = [["rest", "Rest of Take-Two"], ["full", "GTA VI copies"], ["online", "GTA VI Online"]];
  function drawComp(w, res) {
    const svg = $("#comp");
    const W = Math.max(280, Math.round(svg.getBoundingClientRect().width || 640));
    const labW = W < 460 ? 66 : 84, valW = 44, padR = 6;
    const rows = [{ label: "Weighted", d: w, h: 24, main: true }]
      .concat(SCN.map((s) => ({ label: `${NAME[s]} ${Math.round(M.weights[s] * 100)}%`, d: res[s], h: 15 })));
    const top = 26, gap = 14;
    let y = top;
    for (const r of rows) { r.y = y; y += r.h + gap; }
    const bottom = y - gap + 6, H = bottom + 20;
    const pos = (d) => PARTS.reduce((a, [k]) => a + Math.max(0, d[k]), 0);
    const neg = (d) => PARTS.reduce((a, [k]) => a + Math.min(0, d[k]), 0);
    const hiV = Math.max(PRICE, ...rows.map((r) => pos(r.d)));
    const loV = Math.min(0, ...rows.map((r) => neg(r.d)));
    const step = hiV > 330 ? 100 : 50;
    const xmax = Math.ceil((hiV * 1.03) / step) * step;
    const xmin = loV < 0 ? -Math.ceil(-loV / step) * step : 0;
    const x0 = labW, x1 = W - padR - valW;
    const X = (v) => x0 + ((v - xmin) / (xmax - xmin)) * (x1 - x0);
    let out = "";
    for (let v = xmin; v <= xmax + 1e-9; v += step) {
      out += `<line class="grid" x1="${X(v).toFixed(1)}" y1="${top - 6}" x2="${X(v).toFixed(1)}" y2="${bottom}"/>`;
      out += `<text x="${X(v).toFixed(1)}" y="${H - 4}" text-anchor="middle">${money(v)}</text>`;
    }
    out += `<line class="axis" x1="${X(0).toFixed(1)}" y1="${top - 6}" x2="${X(0).toFixed(1)}" y2="${bottom}"/>`;
    for (const r of rows) {
      let right = 0, left = 0;
      for (const [k, name] of PARTS) {
        const v = r.d[k];
        let a, b;
        if (v >= 0) { a = right; b = right + v; right = b; } else { b = left; a = left + v; left = a; }
        const wpx = Math.max(0, X(b) - X(a));
        out += `<rect class="seg-${k}" x="${X(a).toFixed(1)}" y="${r.y}" width="${wpx.toFixed(1)}" height="${r.h}"><title>${r.label}: ${name} ${money(v)} a share</title></rect>`;
      }
      const cy = r.y + r.h / 2 + 4;
      out += `<text class="row${r.main ? " row-w" : ""}" x="0" y="${cy}">${r.label}</text>`;
      out += `<text class="val" x="${(X(right) + 6).toFixed(1)}" y="${cy}">${money(r.d.total)}</text>`;
    }
    const px = X(PRICE);
    out += `<line class="price" x1="${px.toFixed(1)}" y1="${top - 6}" x2="${px.toFixed(1)}" y2="${bottom}"><title>Price ${Kit.money(PRICE, 2)}, close on 28 Oct 2026</title></line>`;
    const pl = `Price ${Kit.money(PRICE, 2)}`, plW = pl.length * 6.7;
    const plx = Math.min(Math.max(px, x0 + plW / 2), W - plW / 2 - 2);
    out += `<text class="pl" x="${plx.toFixed(1)}" y="${top - 10}" text-anchor="middle">${pl}</text>`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = out;
  }

  // ---- render everything that depends on the inputs
  let liveTimer = 0;
  function render() {
    const p = params();
    const { res, w } = weighted(p);
    $("#v-w").textContent = money(w.total);
    $("#v-gap").textContent = Kit.pct(w.total / PRICE - 1, 0);
    drawComp(w, res);

    const u = +el.units.value, n = +el.nrpu.value, on = +el.online.value, r = +el.wacc.value;
    $("#units-o").textContent = `${u}M`;
    $("#units-s").textContent = `${Math.round((LIFE * u) / U0)}M over the game's life to FY36`;
    $("#nrpu-o").textContent = `$${n}`;
    $("#nrpu-s").textContent = `After store fees; falls to $${Math.round(M.nrpu[9] * p.k)} by FY36`;
    $("#online-o").textContent = on === 0 ? "none" : bn(on, 2);
    $("#wacc-o").textContent = `${r.toFixed(2)}%`;

    const v0 = value("base", Object.assign({}, p, { os: 0 })).total;
    const v8 = value("base", Object.assign({}, p, { os: 8 })).total;
    let need;
    if (v0 >= PRICE) {
      need = "At these inputs the base case reaches the price without any GTA VI Online.";
    } else if (v8 < PRICE) {
      need = `Even ${bn(8 * O0, 1)} of GTA VI Online in FY30, 8 times my base case, would not take the base case to the price.`;
    } else {
      const req = impliedOnline(p) * O0;
      const vsSet = on === 0 ? "" : on === DEF.online ? `${times(req / on)} times my ${bn(on, 1)} and ` : `${times(req / on)} times the ${bn(on, 2)} set here and `;
      need = `For the base case to reach the price, GTA VI Online has to make <b>${bn(req, 1)}</b> in FY30: ${vsSet}${times(req / M.gta_online_today_est)} times what GTA Online made in FY26 (about ${bn(M.gta_online_today_est, 2)}, my estimate).`;
    }
    $("#need").innerHTML = need;

    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      $("#live").textContent = `Weighted value ${money(w.total)} a share against a ${Kit.money(PRICE, 2)} price. ` +
        "Cases: " + SCN.map((s) => `${s} ${money(res[s].total)}`).join(", ") + ".";
    }, 400);
  }

  // ---- Google searches by week before launch
  const GNAME = { gta6: "GTA VI", gta5: "GTA V", rdr2: "RDR2", cp77: "Cyberpunk 2077", hog: "Hogwarts Legacy" };
  const T = D.trends;
  const sState = { idx: null };
  const defaultSearchText = () =>
    `Weeks 8 to 4 before launch (shaded): GTA VI averaged <b>${T.pre_level.gta6.toFixed(1)}</b>, GTA V <b>${T.pre_level.gta5.toFixed(1)}</b>.`;
  let sGeom = null;
  function drawSearch() {
    const svg = $("#search");
    const W = Math.max(280, Math.round(svg.getBoundingClientRect().width || 600));
    const H = 172, pad = { l: 28, r: 10, t: 8, b: 22 };
    const wk = T.weeks, n = wk.length;
    const vals = Object.values(T.series).flat().filter((v) => v !== null);
    const ymax = Math.ceil(Math.max(...vals) / 10) * 10;
    const X = (i) => pad.l + (i / (n - 1)) * (W - pad.l - pad.r);
    const Y = (v) => pad.t + (1 - v / ymax) * (H - pad.t - pad.b);
    const dx = X(1) - X(0);
    let out = "";
    const i8 = wk.indexOf(-8), i4 = wk.indexOf(-4);
    out += `<rect class="band" x="${(X(i8) - dx / 2).toFixed(1)}" y="${pad.t}" width="${(X(i4) - X(i8) + dx).toFixed(1)}" height="${H - pad.t - pad.b}"/>`;
    for (let v = 0; v <= ymax; v += 10) {
      out += `<line class="${v === 0 ? "axis" : "grid"}" x1="${pad.l}" y1="${Y(v).toFixed(1)}" x2="${W - pad.r}" y2="${Y(v).toFixed(1)}"/>`;
      out += `<text x="${pad.l - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${v}</text>`;
    }
    const ticks = W >= 420 ? [-25, -20, -15, -10, -5, -1] : [-25, -15, -5];
    for (const t of ticks) {
      const i = wk.indexOf(t);
      if (i < 0) continue;
      const anchor = i === n - 1 ? "end" : "middle";
      out += `<text x="${X(i).toFixed(1)}" y="${H - 5}" text-anchor="${anchor}">${-t} wk</text>`;
    }
    const line = (k, cls) => {
      const pts = [];
      T.series[k].forEach((v, i) => { if (v !== null) pts.push(`${X(i).toFixed(1)},${Y(v).toFixed(1)}`); });
      return `<polyline class="${cls}" points="${pts.join(" ")}"><title>${GNAME[k]}</title></polyline>`;
    };
    out += line("rdr2", "l-oth") + line("cp77", "l-oth") + line("hog", "l-oth") + line("gta5", "l-g5") + line("gta6", "l-g6");
    out += `<line class="cur" id="s-cur" x1="0" y1="${pad.t}" x2="0" y2="${H - pad.b}" visibility="hidden"/>`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = out;
    sGeom = { W, X, n, pad };
    if (sState.idx !== null) showWeek(sState.idx);
  }
  function showWeek(i) {
    sState.idx = i;
    const cur = $("#s-cur");
    if (i === null) {
      if (cur) cur.setAttribute("visibility", "hidden");
      $("#search-r").innerHTML = defaultSearchText();
      return;
    }
    const x = sGeom.X(i).toFixed(1);
    cur.setAttribute("x1", x); cur.setAttribute("x2", x); cur.setAttribute("visibility", "visible");
    const wk = -T.weeks[i];
    const parts = ["gta6", "gta5", "rdr2", "cp77", "hog"].map((k) => {
      const v = T.series[k][i];
      const txt = v === null ? "no data yet" : v.toFixed(1);
      return k === "gta6" || k === "gta5" ? `${GNAME[k]} <b>${txt}</b>` : `${GNAME[k]} ${txt}`;
    });
    $("#search-r").innerHTML = `${wk} week${wk === 1 ? "" : "s"} before launch: ${parts.join(", ")}.`;
  }
  const searchSvg = $("#search");
  searchSvg.setAttribute("tabindex", "0");
  searchSvg.addEventListener("pointermove", (e) => {
    if (!sGeom) return;
    const box = searchSvg.getBoundingClientRect();
    const xv = ((e.clientX - box.left) / box.width) * sGeom.W;
    const step = (sGeom.X(sGeom.n - 1) - sGeom.X(0)) / (sGeom.n - 1);
    const i = Math.round((xv - sGeom.X(0)) / step);
    showWeek(Math.min(sGeom.n - 1, Math.max(0, i)));
  });
  searchSvg.addEventListener("pointerleave", () => showWeek(null));
  searchSvg.addEventListener("blur", () => showWeek(null));
  searchSvg.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const i = sState.idx === null ? T.weeks.indexOf(-4) : sState.idx + (e.key === "ArrowRight" ? 1 : -1);
    showWeek(Math.min(T.weeks.length - 1, Math.max(0, i)));
  });

  // ---- Reddit buying share with 95% intervals
  function drawIntent() {
    const svg = $("#intent");
    const W = Math.max(260, Math.round(svg.getBoundingClientRect().width || 420));
    const rows = D.intent, rowH = 29, top = 2, pad = { l: 4, r: 40 };
    const H = top + rows.length * rowH + 22;
    const lo = 0.5, hi = 1.0;
    const X = (v) => pad.l + ((v - lo) / (hi - lo)) * (W - pad.l - pad.r);
    let out = "";
    for (let v = 0.5; v <= 1.0001; v += 0.1) {
      out += `<line class="grid" x1="${X(v).toFixed(1)}" y1="${top + 14}" x2="${X(v).toFixed(1)}" y2="${H - 20}"/>`;
      out += `<text x="${X(v).toFixed(1)}" y="${H - 5}" text-anchor="${v > 0.99 ? "end" : v < 0.51 ? "start" : "middle"}">${Math.round(v * 100)}%</text>`;
    }
    rows.forEach((r, i) => {
      const y0 = top + i * rowH, yl = y0 + 12, yw = y0 + 22;
      const g = r.game === "gta6" ? "g6" : "oth";
      out += `<text class="lab" x="${pad.l}" y="${yl}">${r.label} (${r.statements})</text>`;
      out += `<line class="ci-${g}" x1="${X(r.lo).toFixed(1)}" y1="${yw}" x2="${X(r.hi).toFixed(1)}" y2="${yw}"/>`;
      out += `<circle class="dot-${g}" cx="${X(r.share).toFixed(1)}" cy="${yw}" r="5"><title>${r.label}: ${Math.round(r.share * 100)}% say buying (95% interval ${Math.round(r.lo * 100)}–${Math.round(r.hi * 100)}%), ${r.statements} purchase statements</title></circle>`;
      out += `<text class="v" x="${(X(r.hi) + 7).toFixed(1)}" y="${yw + 4}">${Math.round(r.share * 100)}%</text>`;
    });
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = out;
  }

  // ---- wiring
  for (const k of ["units", "nrpu", "online", "wacc"]) el[k].addEventListener("input", render);
  el.sbc.addEventListener("change", render);
  $("#reset").addEventListener("click", () => {
    el.units.value = DEF.units; el.nrpu.value = DEF.nrpu; el.online.value = DEF.online; el.wacc.value = DEF.wacc;
    el.sbc.checked = DEF.sbc;
    render();
  });

  const widths = new Map();
  const redraw = () => { render(); drawSearch(); drawIntent(); };
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver((entries) => {
      let changed = false;
      for (const e of entries) {
        const w = Math.round(e.contentRect.width);
        if (widths.get(e.target) !== w) { widths.set(e.target, w); changed = true; }
      }
      if (changed) redraw();
    });
    for (const id of ["#comp", "#search", "#intent"]) ro.observe($(id).parentElement);
  } else {
    window.addEventListener("resize", redraw);
  }
  redraw();
  $("#search-r").innerHTML = defaultSearchText();

  // For checking the port against the Python model (demo-src/gta6-sentiment-model/checks.json).
  window.gtaModel = { value, weighted, impliedOnline };
})();

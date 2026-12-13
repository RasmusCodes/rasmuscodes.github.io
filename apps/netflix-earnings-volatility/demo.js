// What one earnings day carries. The study's variance decomposition (nflx-vol/src/evol.py, stats_from_sums) in
// closed form: over a cycle of one reaction day and m other sessions,
//   share of variance on the reaction day = J^2 / (J^2 + m * sigma^2 / 252)
// with J the RMS reaction-day log return and sigma the annualized volatility of the other days. With NFLX's
// 2015-2026 numbers (J 11.19%, sigma 36.18%, m = 2725 / 44) this is exactly the study's 28.0%.
// Option-implied moves come from nflx_earnings_vol.py section 8 (23-Oct-2026 Cboe chain): the March 2027 expiry's
// total variance less a base vol over its sessions. Derived numbers only; see demo-src/.../build_data.py.
(() => {
  "use strict";
  const { $ } = Kit;
  const D = window.DEMO_DATA, N = D.nflx, O = D.options, ANN = 252, M = N.m;
  const p1 = (x) => `${(x * 100).toFixed(1)}%`;
  const p2 = (x) => `${(x * 100).toFixed(2)}%`;
  const p0 = (x) => `${Math.round(x * 100)}%`;
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MON[m - 1]} ${y}`; };

  const PRESETS = {
    real: { J: N.J, sig: N.sigma },
    pre: { J: O.J_pre, sig: O.pre.iv },
    fwd: { J: O.J_fwd, sig: O.fwd.vol },
  };
  const st = { p: "real", J: N.J, sig: N.sigma, cmp: "peers", helperJ: null };
  const el = { j: $("#j"), sig: $("#sig"), px: $("#px"), sp: $("#sp"), ns: $("#ns"), use: $("#use"), cmp: $("#cmp") };

  // ---- the calculator
  function calc(J, sig) {
    const J2 = J * J, other = (M * sig * sig) / ANN;
    return {
      share: J2 / (J2 + other),
      dayShare: 1 / (1 + M),
      volWith: Math.sqrt((ANN * (J2 + other)) / (1 + M)),
      days: J2 / ((sig * sig) / ANN),   // ordinary sessions with the same variance as the reaction day
    };
  }

  // ---- straddle helper: Black-76 at the money, total move to expiry less the base vol over its sessions
  function totalMove(p) {          // p = straddle price / stock price; straddle = 2F(2N(s/2) - 1)
    const target = 0.5 + p / 4;
    let lo = 0, hi = 12;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (Kit.ncdf(mid / 2) < target) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  function renderHelper() {
    const S = parseFloat(el.px.value), P = parseFloat(el.sp.value), n = Math.round(parseFloat(el.ns.value));
    st.helperJ = null;
    el.use.disabled = true;
    let msg;
    if (!(S > 0) || !(P > 0) || !(n >= 1)) {
      msg = "Enter the price of an at-the-money straddle that expires after the print.";
    } else if (P >= 1.9 * S) {
      msg = "That straddle costs almost twice the stock; check the prices.";
    } else {
      const s = totalMove(P / S);
      const J2 = s * s - (st.sig * st.sig * n) / ANN;
      if (J2 <= 0) {
        msg = `It prices a move of ${p2(s)} to expiry, no more than ${n} session${n > 1 ? "s" : ""} at ${p2(st.sig)} a year: no earnings move is left.`;
      } else {
        st.helperJ = Math.sqrt(J2);
        msg = `It prices a move of ${p2(s)} to expiry (one standard deviation). Taking out ${n} session${n > 1 ? "s" : ""} at ${p2(st.sig)} a year leaves an earnings move of ${p2(st.helperJ)}.`;
        el.use.disabled = false;
      }
    }
    $("#helper").textContent = msg;
  }

  // ---- variance budget bar
  const svgWidth = (svg, fallback) => Math.max(260, Math.round(svg.getBoundingClientRect().width || fallback));
  function drawBudget(r) {
    const svg = $("#budget");
    const W = svgWidth(svg, 640), showCi = st.p === "real";
    const y = 20, h = 22, H = showCi ? y + h + 28 : y + h + 4;
    const X = (v) => Math.min(Math.max(v, 0), 1) * W;
    const xs = X(r.share);
    let out = `<text class="l-r" x="0" y="13">Reaction day <tspan class="v">${p1(r.share)}</tspan></text>`;
    out += `<text class="l-o" x="${W - 2}" y="13" text-anchor="end">${M.toFixed(1)} other days <tspan class="v">${p1(1 - r.share)}</tspan></text>`;
    out += `<rect class="b-r" x="0" y="${y}" width="${Math.max(xs, 1).toFixed(1)}" height="${h}"><title>Reaction day: ${p1(r.share)} of the cycle's variance</title></rect>`;
    out += `<rect class="b-o" x="${xs.toFixed(1)}" y="${y}" width="${Math.max(W - xs, 0).toFixed(1)}" height="${h}"><title>${M.toFixed(1)} days between prints: ${p1(1 - r.share)}</title></rect>`;
    if (showCi) {
      const a = X(N.ci[0]), b = X(N.ci[1]), yc = y + h + 9;
      out += `<path class="ci" d="M${a.toFixed(1)} ${yc - 4}v4H${b.toFixed(1)}v-4"><title>Study's 95% interval: ${p0(N.ci[0])} to ${p0(N.ci[1])}</title></path>`;
      const lab = `95% interval ${Math.round(N.ci[0] * 100)}–${p0(N.ci[1])}`;
      const lw = lab.length * 6.6;
      const lx = b + 8 + lw <= W ? b + 8 : Math.max(a - 8 - lw, 0);
      out += `<text class="l-ci" x="${lx.toFixed(1)}" y="${yc + 4}">${lab}</text>`;
    }
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = out;
  }

  // ---- by-year chart
  const series = (key) => D.series[key];
  const cmpLabel = (key) => (key === "peers" ? "Peer median" : series(key).label);
  function drawYears() {
    const svg = $("#years");
    const W = svgWidth(svg, 1000), H = 172, pad = { l: 34, r: 6, t: 10, b: 20 };
    const nf = series("NFLX"), cm = series(st.cmp);
    const all = nf.y.map((p) => p.share).concat(cm.y.map((p) => p.share), [nf.pooled]);
    const top = Math.max(0.2, Math.ceil(Math.max(...all) * 10 - 1e-9) / 10);
    const Y = (v) => pad.t + (1 - v / top) * (H - pad.t - pad.b);
    const yrs = D.years, gw = (W - pad.l - pad.r) / yrs.length;
    const bw = Math.max(4, Math.min(24, gw * 0.34)), gap = Math.min(3, gw * 0.06);
    const stepT = top > 0.6 ? 0.2 : 0.1;
    let out = "";
    for (let v = 0; v <= top + 1e-9; v += stepT) {
      out += `<line class="${v === 0 ? "axis" : "grid"}" x1="${pad.l}" y1="${Y(v).toFixed(1)}" x2="${W - pad.r}" y2="${Y(v).toFixed(1)}"/>`;
      out += `<text x="${pad.l - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${p0(v)}</text>`;
    }
    const short = gw < 40;
    yrs.forEach((yr, i) => {
      const cx = pad.l + (i + 0.5) * gw;
      const a = nf.y.find((p) => p.year === yr), b = cm.y.find((p) => p.year === yr);
      if (a) {
        out += `<rect class="b-nf" x="${(cx - gap / 2 - bw).toFixed(1)}" y="${Y(a.share).toFixed(1)}" width="${bw.toFixed(1)}" height="${(Y(0) - Y(a.share)).toFixed(1)}">` +
          `<title>NFLX ${yr}: ${p1(a.share)} of its variance on ${a.k} reaction day${a.k > 1 ? "s" : ""} of ${a.days} sessions</title></rect>`;
      }
      if (b) {
        const t = st.cmp === "peers" ? `Peer median ${yr}: ${p1(b.share)}, ${b.k} stocks` :
          `${cm.label} ${yr}: ${p1(b.share)} of its variance on ${b.k} reaction day${b.k > 1 ? "s" : ""} of ${b.days} sessions`;
        out += `<rect class="b-cmp" x="${(cx + gap / 2).toFixed(1)}" y="${Y(b.share).toFixed(1)}" width="${bw.toFixed(1)}" height="${(Y(0) - Y(b.share)).toFixed(1)}"><title>${t}</title></rect>`;
      }
      out += `<text class="yl" x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle">${short ? "’" + String(yr).slice(2) : yr}</text>`;
    });
    out += `<line class="pool" x1="${pad.l}" y1="${Y(nf.pooled).toFixed(1)}" x2="${W - pad.r}" y2="${Y(nf.pooled).toFixed(1)}"><title>NFLX, all 44 cycles: ${p1(nf.pooled)}</title></line>`;
    out += `<line class="day" x1="${pad.l}" y1="${Y(N.K / N.n).toFixed(1)}" x2="${W - pad.r}" y2="${Y(N.K / N.n).toFixed(1)}"><title>Reaction days as a share of sessions: ${p1(N.K / N.n)}</title></line>`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = out;
  }
  function renderYears() {
    const cm = series(st.cmp);
    $("#cmp-lab").textContent = cmpLabel(st.cmp);
    const nfTxt = `NFLX: <b>${p1(series("NFLX").pooled)}</b> over its 44 cycles.`;
    let txt;
    if (st.cmp === "peers") {
      txt = `Peer median: <b>${p1(cm.pooled)}</b> over 2015–2026, 13 stocks, each on its own release calendar. ${nfTxt}`;
    } else if (st.cmp === "SPY" || st.cmp === "QQQ") {
      const rel = cm.pooled < N.K / N.n ? "below" : "above";
      txt = `${st.cmp}: <b>${p1(cm.pooled)}</b> of its variance fell on NFLX's reaction days, ${rel} their ${p1(N.K / N.n)} share of sessions. ` +
        `Netflix's reaction days are not market-wide volatility days. ${nfTxt}`;
    } else {
      const first = cm.y[0].year;
      txt = `${cm.label}: <b>${p1(cm.pooled)}</b> over ${cm.k} cycles on its own release calendar${first > 2015 ? `, from ${first}` : ""}. ${nfTxt}`;
    }
    $("#yr-r").innerHTML = txt;
    drawYears();
  }

  // ---- main render
  let liveTimer = 0;
  function render() {
    const r = calc(st.J, st.sig);
    $("#s-share").textContent = p1(r.share);
    $("#s-days").textContent = p1(r.dayShare);
    $("#s-vol").textContent = `${p1(r.volWith)} / ${p1(st.sig)}`;
    const src = { real: "realized, 2015–2026", pre: "options, 23 Oct 2026", fwd: "options, 23 Oct 2026" };
    $("#res-src").textContent = st.p ? src[st.p] : "your inputs";
    drawBudget(r);
    const times = r.days >= 9.95 ? Math.round(r.days).toLocaleString("en-US") : r.days.toFixed(1);
    const v = `One reaction day carries ${p1(r.share)} of the cycle's variance: ` +
      (r.days < 0.95 ? "less than an ordinary day's." : `${times} times an ordinary day's.`);
    if ($("#verdict").textContent !== v) $("#verdict").textContent = v;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => { $("#live").textContent = v; }, 400);
    const notes = {
      real: `Realized over the 44 cycles from Oct 2015 to Oct 2026: an RMS reaction-day move of ${p2(N.J)} and ${p2(N.sigma)} a year on the other days. The study's 95% interval for the share is ${Math.round(N.ci[0] * 100)}–${p0(N.ci[1])}.`,
      pre: `Priced at the ${day(O.asof)} close for the print expected around 19–21 Jan 2027: the ${day(O.post.exp)} expiry's ${p2(O.post.iv)} implied vol, with the ${day(O.pre.exp)} expiry's ${p2(O.pre.iv)} as the vol between prints.`,
      fwd: `Priced at the ${day(O.asof)} close for the print expected around 19–21 Jan 2027: the ${day(O.post.exp)} expiry's ${p2(O.post.iv)} implied vol, with the ${day(O.fwd.from)} to ${day(O.fwd.to)} forward vol of ${p2(O.fwd.vol)} as the vol between prints.`,
    };
    $("#note").textContent = st.p ? notes[st.p] : `A cycle here is Netflix's average from 2015 to 2026: the reaction day and ${M.toFixed(1)} sessions between prints.`;

    $("#j-o").textContent = p2(st.J);
    $("#sig-o").textContent = p2(st.sig);
    $("#j-s").textContent = `Average absolute move if normal: ${p1(st.J * Math.sqrt(2 / Math.PI))}`;
    $("#sig-s").textContent = `On the ${M.toFixed(1)} sessions between prints in a cycle`;
    renderHelper();
  }

  function setPreset(key) {
    st.p = key;
    st.J = PRESETS[key].J; st.sig = PRESETS[key].sig;
    el.j.value = (st.J * 100).toFixed(1);
    el.sig.value = (st.sig * 100).toFixed(1);
    document.querySelectorAll("[data-p]").forEach((b) => {
      const on = b.dataset.p === key;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.classList.toggle("g-key--dark", !on);
    });
    render();
  }
  function custom() {
    st.p = null;
    document.querySelectorAll("[data-p]").forEach((b) => {
      b.setAttribute("aria-pressed", "false");
      b.classList.add("g-key--dark");
    });
  }

  // ---- wiring
  document.querySelectorAll("[data-p]").forEach((b) => b.addEventListener("click", () => setPreset(b.dataset.p)));
  el.j.addEventListener("input", () => { custom(); st.J = +el.j.value / 100; render(); });
  el.sig.addEventListener("input", () => { custom(); st.sig = +el.sig.value / 100; render(); });
  for (const k of ["px", "sp", "ns"]) el[k].addEventListener("input", renderHelper);
  el.use.addEventListener("click", () => {
    if (st.helperJ === null) return;
    custom();
    st.J = st.helperJ;
    el.j.value = Math.min(Math.max(st.J * 100, 1), 25).toFixed(1);
    render();
  });
  $("#reset").addEventListener("click", () => {
    el.px.value = "65.78"; el.sp.value = ""; el.ns.value = "5";
    setPreset("real");
  });

  el.cmp.innerHTML = D.order.map((k) => `<option value="${k}">${k === "peers" ? "Peer median" : series(k).label}</option>`).join("");
  el.cmp.value = st.cmp;
  el.cmp.addEventListener("change", () => { st.cmp = el.cmp.value; renderYears(); });

  const widths = new Map();
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver((entries) => {
      let changed = false;
      for (const e of entries) {
        const w = Math.round(e.contentRect.width);
        if (widths.get(e.target) !== w) { widths.set(e.target, w); changed = true; }
      }
      if (changed) { drawBudget(calc(st.J, st.sig)); drawYears(); }
    });
    ro.observe($("#budget").parentElement);
    ro.observe($("#years").parentElement);
  } else {
    window.addEventListener("resize", () => { drawBudget(calc(st.J, st.sig)); drawYears(); });
  }
  setPreset("real");
  renderYears();

  // For checking against demo-src/netflix-earnings-volatility/checks.json.
  window.nvModel = { calc, totalMove, PRESETS };
})();

// Neocloud recovery waterfall. Ports of the project's two recovery models:
//   CoreWeave      waterfall() in crwv-capstruct/scripts/recovery_model.py (SPV-level term loans, parent secured debt)
//   Nebius, IREN   waterfall() in neoclouds/scripts/recovery_generic.py with each company's inputs and overrides
// Each scenario's recovery is averaged over 28 default dates to the Jan 2029 put expiry (weighted toward early
// defaults), then the three scenarios are weighted. Visitor inputs shift the margin, the GPU residual values and add
// new debt; everything else is the project's own inputs.
(() => {
  "use strict";
  const { $ } = Kit;
  const D = window.DEMO_DATA, G = D.grid;
  const pc = (x) => `${Math.round(x * 100)}%`;
  const bn = (x) => `$${x.toFixed(1)}bn`;
  const ZERO = { dm: 0, gpu: 0, debt: 0, ahead: false };

  const COPY = {
    crwv: {
      margin: "My input: the Q2 2026 adjusted EBITDA margin",
      lost: "Customer B, 26% of revenue,",
      src: "CoreWeave: dedicated model from the 10-Q at 30 Jun 2026. Breakeven from the notes' 22 Oct 2026 mark and Jan 2029 puts at the 23 Oct 2026 close.",
    },
    nbis: {
      margin: "My input: the AI cloud segment margin, Q2 2026",
      lost: "The largest customer, 26% of H1 2026 revenue,",
      src: "Nebius: generic model from filings to 30 Jun 2026 and later financings. Breakevens from the converts and Jan 2028 puts at the 23 Oct 2026 close.",
    },
    iren: {
      margin: "My input: the 85% project margin less 6% overhead",
      lost: "Microsoft, about 49% of forward revenue,",
      src: "IREN: generic model from the FY2026 10-K (30 Jun 2026). Breakevens from the converts and Jan 2029 puts at the 23 Oct 2026 close.",
    },
  };

  // ---- the two models
  function pvCash(rev, pre, k, deliver, c, cost, d) {
    let pv = 0;
    for (let m = k; m < rev.length; m++) {
      const f = m < 48 ? deliver : 1;
      const cash = Math.max(f * (c * Math.max(rev[m] - pre[m], 0) - cost * rev[m]), 0);
      pv += cash / Math.pow(1 + d, (m - k + 0.5) / 12);
    }
    return pv;
  }
  const sgpuOf = (sc, i, a) => (a.sgpu ? a.sgpu[i] : Math.max(sc.s_gpu + a.gpu, 0));
  const leaseCW = (rem, ann) => Math.max(ann, Math.min(0.15 * rem, 3 * ann));
  const leaseG = (rem, ann) => (rem <= 0 ? 0 : Math.max(ann, Math.min(0.15 * rem, 3 * ann)));

  function wfCoreWeave(co, T, k, i, a) {
    const P = co.P, sc = co.scen[i];
    const cost = co.cost_ratio - a.dm;
    const undrawn = P.undrawn_ddtl_3_0 + P.undrawn_ddtl_4_0 + P.undrawn_ddtl_5_0 + P.undrawn_ddtl_5_5;
    const newCapex = (sc.build * undrawn) / P.spv_advance_rate;
    const gross = P.gross_tech_equipment + P.gross_dc_equipment + P.gross_software + P.gross_cip;
    let peak = 0;
    for (let m = 0; m < 48; m++) peak = Math.max(peak, co.rev[m]);
    const deliver = Math.min(1, (gross + newCapex) / P.capex_per_revenue / (12 * peak));
    const pv = pvCash(co.rev, co.pre, k, deliver, sc.c, cost, sc.d);
    const computeCost = P.gross_tech_equipment + 0.75 * (P.gross_cip + newCapex);
    const pvRes = (sgpuOf(sc, i, a) * computeCost) / Math.pow(1 + sc.d, Math.max(co.rev.length / 12 - T, 0.25));
    const ev = pv + pvRes + 0.9 * P.accounts_receivable + P.restricted_cash + 0.1 * P.gross_software;
    const admin = P.admin_expense_share * ev;
    // claims: SPV term loans amortize per the 10-Q maturity table; undrawn loans drawn per scenario
    const spv630 = P.ddtl_1_0 + P.ddtl_2_0 + P.ddtl_2_1 + P.ddtl_3_0 + P.ddtl_4_0 + P.ddtl_5_0 + P.ddtl_5_5_drawn;
    const oemMag = P.oem_financing + P.magnetar_loan;
    const oldSec = spv630 - P.ddtl_5_5_drawn + oemMag;
    const buckets = [[0, 0.5, P.secured_amort_h2_2026], [0.5, 1.5, P.secured_amort_2027], [1.5, 2.5, P.secured_amort_2028],
      [2.5, 3.5, P.secured_amort_2029], [3.5, 4.5, P.secured_amort_2030]];
    const paid = Math.min(buckets.reduce((s, [lo, hi, amt]) => s + amt * Math.min(Math.max((T - lo) / (hi - lo), 0), 1), 0), oldSec);
    const spvOldLeft = (spv630 - P.ddtl_5_5_drawn) * (1 - paid / oldSec);
    const oemLeft = oemMag * (1 - paid / oldSec);
    const tot = sc.build * undrawn;
    const newDraw = Math.max(tot * Math.min(T / 1.0, 1.0) - (tot * Math.max(T - 1.0, 0)) / 4.5, 0);
    const spvDebt = spvOldLeft + P.ddtl_5_5_drawn * Math.max(1 - Math.max(T - 0.5, 0) / 5, 0) + newDraw;
    const nonrec = (P.ddtl_4_0 + sc.build * P.undrawn_ddtl_4_0) / (spv630 + sc.build * undrawn);
    const revolver = P.revolver_draw_at_default * P.revolver_commitment;
    const spvShare = (P.spv_noncurrent_assets + newCapex) / (P.net_ppe + newCapex);
    const evSpv = spvShare * ev;
    const evParent = (1 - spvShare) * ev - admin;
    const spvPaid = Math.min(evSpv, spvDebt);
    const deficiency = Math.max(spvDebt - evSpv, 0) * (1 - nonrec);
    const parentValue = evParent + Math.max(evSpv - spvDebt, 0);
    const newSec = a.ahead ? a.debt : 0;               // new secured debt sits with the revolver at the parent
    const parentSecured = revolver + oemLeft + newSec;
    const residual = Math.max(parentValue - parentSecured, 0);
    const leases = sc.rej_nc * (leaseCW(P.leases_not_commenced, P.leases_not_commenced / P.leases_not_commenced_term) +
      leaseCW(P.lease_single_site_max, P.lease_single_site_max / 16)) + sc.rej_c * leaseCW(P.lease_remaining_rent, P.lease_rent_next_year);
    const trade = P.accounts_payable + P.other_accrued + P.accrued_purchases * (0.5 + 0.5 * sc.build);
    const notes = P.senior_notes_usd + P.senior_notes_eur + P.converts;
    const newUnsec = a.ahead ? 0 : a.debt;
    const interest = (P.annual_unsecured_interest * P.prepetition_interest_months) / 12;
    const unsecured = notes + newUnsec + interest + trade + leases + deficiency;
    const parentSecPaid = Math.min(Math.max(parentValue, 0), parentSecured);
    return {
      ev, admin, residual, unsecured, deliver, rec: Math.min(residual / unsecured, 1), securedPaid: spvPaid + parentSecPaid,
      tranches: [
        { name: "GPU term loans in subsidiaries", claim: spvDebt, paid: spvPaid },
        { name: newSec > 0 ? "Revolver, equipment loans, new debt" : "Revolver and equipment loans", claim: parentSecured, paid: parentSecPaid },
      ],
      pool: [["notes and converts", notes], ["new debt", newUnsec], ["trade payables", trade], ["lease rejections", leases],
        ["six months' interest", interest], ["term-loan shortfall", deficiency]],
    };
  }

  function wfGeneric(co, T, k, notesClaim, i, a) {
    const sc = co.scen[i];
    const cost = co.cost_ratio - a.dm;
    const newCapex = (b) => (b * co.undrawn_secured) / co.advance_rate;
    const compute = co.compute_cost + co.fcs * newCapex(sc.build) + co.ccs * co.cash_capex;
    const full = co.compute_cost + co.fcs * newCapex(1.0) + co.ccs * co.cash_capex;
    const deliver = Math.min(sc.deliver, full > 0 ? compute / full : 1.0);
    const pv = pvCash(co.rev, co.pre, k, deliver, sc.c, cost, sc.d);
    const end = Math.max(co.end_month / 12, T + 0.25);
    const owned = co.owned_re + co.cash_re_share * co.cash_capex;
    const pvRes = (sgpuOf(sc, i, a) * compute + sc.s_re * owned) / Math.pow(1 + sc.d, end - T);
    const ev = pv + pvRes + 0.9 * co.ar + co.restricted + (sc.other || 0) * co.other_assets;
    const admin = 0.05 * ev;
    const newSec = a.ahead ? a.debt : 0;
    const total = co.secured_total + newSec;
    let old;
    if (co.amort) {
      old = Math.max(total - co.amort.reduce((s, x, j) => s + x * Math.min(Math.max(T - j, 0), 1), 0), 0);
    } else {
      old = co.secured_terms.reduce((s, [p, y]) => s + p * Math.max(1 - T / y, 0), 0) +
        (total - co.secured_terms.reduce((s, [p]) => s + p, 0));
    }
    const nw = sc.build * co.undrawn_secured;
    const secured = old + Math.max(nw * Math.min(T, 1.0) - (nw * Math.max(T - 1.0, 0)) / 4.5, 0);
    const residual = Math.max(ev - admin - secured, 0);
    const leases = sc.rej_nc * leaseG(co.lease_nc, co.lease_nc ? co.lease_nc / co.lease_nc_term : 0) +
      sc.rej_c * leaseG(co.lease_remaining, co.lease_annual);
    const otherRej = sc.rej_nc * co.other_rej_share * co.other_rej;
    const refund = sc.refund || 0;
    const newUnsec = a.ahead ? 0 : a.debt;
    const unsecured = notesClaim + co.interest / 2 + co.trade + leases + otherRej + refund + co.extra_unsecured + newUnsec;
    const secPaid = Math.min(Math.max(ev - admin, 0), secured);
    return {
      ev, admin, residual, unsecured, deliver, rec: unsecured > 0 ? Math.min(residual / unsecured, 1) : 1, securedPaid: secPaid,
      tranches: [{ name: newSec > 0 ? "Secured debt, incl. the new debt" : "Secured debt ahead", claim: secured, paid: secPaid }],
      pool: [[co.kind === "generic" && co.notes_125 > co.notes_T[0] + 1e-9 ? "notes and converts (accreted)" : "notes and converts", notesClaim],
        ["new debt", newUnsec], ["trade payables", co.trade], ["lease rejections", leases], ["six months' interest", co.interest / 2],
        ["other claims", otherRej + refund + co.extra_unsecured]],
    };
  }

  const waterfall = (key, j, i, a) => {
    const co = D.companies[key];
    const T = j === null ? G.T_detail : G.T[j], k = j === null ? G.k_detail : G.k[j];
    return co.kind === "dedicated" ? wfCoreWeave(co, T, k, i, a) : wfGeneric(co, T, k, j === null ? co.notes_125 : co.notes_T[j], i, a);
  };

  function evaluate(key, a) {
    const per = [0, 1, 2].map((i) => {
      let num = 0, den = 0;
      for (let j = 0; j < G.T.length; j++) { num += G.w[j] * waterfall(key, j, i, a).rec; den += G.w[j]; }
      return num / den;
    });
    const mix = (w) => w[0] * per[0] + w[1] * per[1] + w[2] * per[2];
    return { per, harsh: mix(D.weights.harsh), central: mix(D.weights.central), mild: mix(D.weights.mild) };
  }

  // ---- state and inputs
  const st = { co: "crwv", w: "central", ahead: false, s: 1 };
  const el = { dm: $("#dm"), gpu: $("#gpu"), debt: $("#debt") };
  const adj = () => ({ dm: +el.dm.value / 100, gpu: +el.gpu.value / 100, debt: +el.debt.value, ahead: st.ahead });
  const baseCache = {};
  const baseOf = (key) => baseCache[key] || (baseCache[key] = evaluate(key, ZERO));

  const press = (sel, attr, val) => {
    document.querySelectorAll(sel).forEach((b) => {
      const on = b.getAttribute(attr) === String(val);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.classList.toggle("g-key--dark", !on);
    });
  };

  const svgWidth = (svg, fallback) => Math.max(260, Math.round(svg.getBoundingClientRect().width || fallback));

  // ---- recovery scale
  // Breakeven labels sit under their markers; on narrow screens they are pushed apart or shortened so they never overlap.
  function placeLabels(items, W) {
    const CH = 6.6, GAP = 8;  // advance width of 11px IBM Plex Mono
    let bx = [];
    for (const key of ["long", "short"]) {
      bx = items.map((it) => { const w = it[key].length * CH; return { t: it[key], w, x: Math.min(Math.max(it.x - w / 2, 0), W - w) }; });
      for (let i = 1; i < bx.length; i++) bx[i].x = Math.max(bx[i].x, bx[i - 1].x + bx[i - 1].w + GAP);
      const last = bx[bx.length - 1];
      last.x = Math.min(last.x, W - last.w);
      for (let i = bx.length - 2; i >= 0; i--) bx[i].x = Math.min(bx[i].x, bx[i + 1].x - GAP - bx[i].w);
      if (bx[0].x >= 0) return bx;
    }
    return bx;
  }
  function drawScale(co, res, base, changed) {
    const svg = $("#scale");
    const W = svgWidth(svg, 600), H = 84, y = 38, pad = { l: 12, r: 16 };
    const X = (v) => pad.l + Math.min(Math.max(v, 0), 1) * (W - pad.l - pad.r);
    const R = res[st.w];
    let out = `<line class="track" x1="${X(0)}" y1="${y}" x2="${X(1)}" y2="${y}"/>`;
    for (const v of [0, 0.25, 0.5, 0.75, 1]) {
      out += `<line class="grid" x1="${X(v).toFixed(1)}" y1="${y - 12}" x2="${X(v).toFixed(1)}" y2="${y + 12}"/>`;
      out += `<text x="${X(v).toFixed(1)}" y="${H - 3}" text-anchor="${v === 0 ? "start" : v === 1 ? "end" : "middle"}">${pc(v)}</text>`;
    }
    out += `<rect class="band" x="${X(res.harsh).toFixed(1)}" y="${y - 8}" width="${Math.max(X(res.mild) - X(res.harsh), 1).toFixed(1)}" height="16"><title>Harsh to mild weights: ${pc(res.harsh)} to ${pc(res.mild)}</title></rect>`;
    const b = co.breakeven;
    const marks = [[b.model, b.straight === null ? "breakeven" : "full model", "full", "be"]];
    if (b.straight !== null) marks.push([b.straight, "straight bound", "straight", "be-s"]);
    for (const [v, lab, , cls] of marks) {
      out += `<path class="${cls}" d="M${X(v).toFixed(1)} ${y - 7}l7 7-7 7-7-7z"><title>Breakeven, ${lab}: ${pc(v)}</title></path>`;
    }
    for (const l of placeLabels(marks.map(([v, lab, short]) => ({ x: X(v), long: `${lab} ${pc(v)}`, short: `${short} ${pc(v)}` })), W)) {
      out += `<text class="l-be" x="${l.x.toFixed(1)}" y="${y + 24}">${l.t}</text>`;
    }
    if (changed) {
      out += `<circle class="mine" cx="${X(base.central).toFixed(1)}" cy="${y}" r="8"><title>My inputs: ${pc(base.central)}</title></circle>`;
    }
    const xr = X(R);
    out += `<circle class="rec" cx="${xr.toFixed(1)}" cy="${y}" r="6"><title>Derived recovery: ${pc(R)}</title></circle>`;
    const anchorR = xr < 40 ? "start" : xr > W - 40 ? "end" : "middle";
    out += `<text class="l-rec" x="${xr.toFixed(1)}" y="${y - 14}" text-anchor="${anchorR}">${pc(R)}</text>`;
    if (changed && Math.abs(X(base.central) - xr) > 70) {
      const xm = X(base.central);
      out += `<text x="${xm.toFixed(1)}" y="${y - 14}" text-anchor="${xm < 50 ? "start" : xm > W - 50 ? "end" : "middle"}">mine ${pc(base.central)}</text>`;
    }
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = out;
  }

  function verdictText(co, R) {
    const b = co.breakeven, r = Math.round(R * 100), m = Math.round(b.model * 100);
    if (b.straight === null) {
      if (r > m) return `Above the ${m}% breakeven: at this recovery the ${co.instrument} price more default than the puts do.`;
      return `At or below the ${m}% breakeven: at this recovery the puts price at least as much default as the ${co.instrument}.`;
    }
    const s = Math.round(b.straight * 100);
    if (r > s) return `Above both breakevens: the ${co.instrument} price more default than the puts, with or without the conversion option.`;
    if (r > m) return `Above the full-model breakeven but not the straight-bond bound: the ${co.instrument} are cheap only if the conversion option is worth what listed options imply.`;
    return `At or below both breakevens: the puts price at least as much default as the ${co.instrument}.`;
  }

  // ---- waterfall at one default date
  function niceStep(x) {
    const p = Math.pow(10, Math.floor(Math.log10(x)));
    const f = x / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }
  function drawWaterfall(r) {
    const svg = $("#wf");
    const W = svgWidth(svg, 900), pad = { l: 4, r: 10 };
    const sec0 = r.admin + r.securedPaid;
    const paid = Math.min(r.residual, r.unsecured);
    const xmaxRaw = Math.max(r.ev, sec0 + r.unsecured, 1);
    const step = niceStep(xmaxRaw / 5);
    const xmax = Math.ceil(xmaxRaw / step) * step;
    const X = (v) => pad.l + (v / xmax) * (W - pad.l - pad.r);
    const y1 = 20, y2 = 70, h = 20, H = y2 + h + 24;
    let out = "";
    for (let v = 0; v <= xmax + 1e-9; v += step) {
      out += `<line class="grid" x1="${X(v).toFixed(1)}" y1="${y1 - 4}" x2="${X(v).toFixed(1)}" y2="${y2 + h + 4}"/>`;
      out += `<text x="${X(v).toFixed(1)}" y="${H - 4}" text-anchor="${v === 0 ? "start" : v > xmax - 1e-9 ? "end" : "middle"}">$${v.toFixed(0)}bn</text>`;
    }
    const rect = (cls, a, b, y, t) => (b - a > 1e-9 ? `<rect class="${cls}" x="${X(a).toFixed(1)}" y="${y}" width="${Math.max(X(b) - X(a), 0.5).toFixed(1)}" height="${h}"><title>${t}</title></rect>` : "");
    out += rect("admin", 0, r.admin, y1, `Admin costs ${bn(r.admin)}`);
    out += rect("sec", r.admin, sec0, y1, `Secured debt paid ${bn(r.securedPaid)}`);
    out += rect("res", sec0, sec0 + r.residual, y1, `Left for unsecured claims ${bn(r.residual)}`);
    out += rect("res", sec0, sec0 + paid, y2, `Unsecured claims paid ${bn(paid)}`);
    out += rect("unpaid", sec0 + paid, sec0 + r.unsecured, y2, `Unsecured claims not paid ${bn(r.unsecured - paid)}`);
    out += `<line class="link" x1="${X(sec0).toFixed(1)}" y1="${y1 + h}" x2="${X(sec0).toFixed(1)}" y2="${y2}"/>`;
    out += `<line class="link" x1="${X(sec0 + paid).toFixed(1)}" y1="${y1 + h}" x2="${X(sec0 + paid).toFixed(1)}" y2="${y2}"/>`;
    out += `<text class="row" x="${pad.l}" y="${y1 - 7}">Value at default <tspan class="val">${bn(r.ev)}</tspan></text>`;
    const l2 = `Unsecured claims ${bn(r.unsecured)}, ${pc(r.rec)} paid`;
    const x2 = Math.max(pad.l, Math.min(X(sec0), W - pad.r - l2.length * 7.3));
    out += `<text class="row" x="${x2.toFixed(1)}" y="${y2 - 7}">Unsecured claims <tspan class="val">${bn(r.unsecured)}, ${pc(r.rec)} paid</tspan></text>`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = out;
  }

  function renderWaterfall(co, a) {
    const r = waterfall(st.co, null, st.s, a);
    drawWaterfall(r);
    const rows = r.tranches.map((t) => [t.name, t.claim, t.claim > 0 ? t.paid / t.claim : 1]);
    rows.push(["Unsecured notes and other claims", r.unsecured, r.rec]);
    $("#tranches tbody").innerHTML = rows.map(([n, c, x]) =>
      `<tr><td>${n}</td><td class="num">${c.toFixed(1)}</td><td class="num">${pc(x)}</td></tr>`).join("");
    const parts = r.pool.filter(([, v]) => v > 0.05).map(([n, v]) => `${n} ${v.toFixed(1)}`);
    $("#pool").textContent = `Unsecured claims share what is left pro rata: ${parts.join(", ")} ($bn).` +
      (r.residual > r.unsecured ? " Value beyond the claims goes to shareholders." : "");
    const sc = co.scen[st.s];
    const del = Math.round(r.deliver * 100);
    const txt = [
      `Capital markets shut; customers pay ${pc(sc.c)} of contract prices and committed facilities finish the build-out.`,
      `${COPY[st.co].lost} is lost and re-leased at half price; half the undrawn facilities are used; ${del}% of the backlog is delivered.`,
      `80% of the backlog is repriced 50% lower, nothing more is built and unstarted leases are rejected; ${del}% of the backlog is delivered.`,
    ];
    $("#scen-d").textContent = txt[st.s];
  }

  // ---- render
  let liveTimer = 0;
  function render() {
    const co = D.companies[st.co], a = adj();
    const res = evaluate(st.co, a), base = baseOf(st.co);
    const changed = a.dm !== 0 || a.gpu !== 0 || a.debt !== 0;
    const R = res[st.w];
    $("#inst").textContent = co.instrument;
    $("#wf-co").textContent = co.name;
    $("#s-rec").textContent = pc(R);
    $("#s-range").textContent = `${Math.round(res.harsh * 100)}–${pc(res.mild)}`;
    const b = co.breakeven;
    $("#s-be-l").textContent = b.straight === null ? "Breakeven" : "Breakevens, full / straight";
    $("#s-be").textContent = b.straight === null ? pc(b.model) : `${pc(b.model)} / ${pc(b.straight)}`;
    drawScale(co, res, base, changed);
    const v = verdictText(co, R);
    if ($("#verdict").textContent !== v) $("#verdict").textContent = v;
    res.per.forEach((x, i) => { $(`#p${i}`).textContent = pc(x); });
    const puts = `${co.puts.upper_bound ? "at most " : ""}${pc(co.puts.pd)} default to ${co.puts.to}` +
      (co.puts.pd_ask ? ` (${pc(co.puts.pd_ask)} at the ask, which moves the breakevens to ${pc(b.model_ask)} / ${pc(b.straight_ask)})` : "");
    const two = b.straight === null ? "" : " The full model counts the conversion option; the straight-bond bound leaves it out.";
    $("#per").textContent = `Breakeven: the recovery at which the ${co.instrument} imply as much default as the deepest listed puts, ` +
      `which price ${puts}.${two}`;

    const marginNow = 1 - co.cost_ratio + a.dm;
    $("#dm-o").textContent = `${(marginNow * 100).toFixed(1)}%`;
    $("#dm-s").textContent = a.dm === 0 ? `${COPY[st.co].margin}` : `Mine is ${((1 - co.cost_ratio) * 100).toFixed(1)}%, ${a.dm > 0 ? "+" : "−"}${Math.abs(a.dm * 100).toFixed(1)} pts here`;
    const g = +el.gpu.value;
    $("#gpu-o").textContent = `${g > 0 ? "+" : g < 0 ? "−" : "+"}${Math.abs(g)} pts`;
    $("#gpu-s").textContent = "Liquidity / loss / bust: " + co.scen.map((sc, i) => `${Math.round(sgpuOf(sc, i, a) * 100)}%`).join(" / ") + " of cost";
    $("#debt-o").textContent = a.debt === 0 ? "none" : `$${a.debt.toFixed(1)}bn`;
    renderWaterfall(co, a);
    $("#src").textContent = COPY[st.co].src + " Only derived numbers are shown, no prices.";

    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      $("#live").textContent = `${co.name}: derived recovery ${pc(R)}, ${pc(res.harsh)} to ${pc(res.mild)} across weights.`;
    }, 400);
  }

  // ---- wiring
  document.querySelectorAll("[data-co]").forEach((btn) => btn.addEventListener("click", () => {
    st.co = btn.dataset.co; press("[data-co]", "data-co", st.co); render();
  }));
  document.querySelectorAll("[data-w]").forEach((btn) => btn.addEventListener("click", () => {
    st.w = btn.dataset.w; press("[data-w]", "data-w", st.w); render();
  }));
  document.querySelectorAll("[data-rank]").forEach((btn) => btn.addEventListener("click", () => {
    st.ahead = btn.dataset.rank === "ahead"; press("[data-rank]", "data-rank", btn.dataset.rank); render();
  }));
  document.querySelectorAll("[data-s]").forEach((btn) => btn.addEventListener("click", () => {
    st.s = +btn.dataset.s; press("[data-s]", "data-s", st.s); render();
  }));
  for (const k of ["dm", "gpu", "debt"]) el[k].addEventListener("input", render);
  $("#reset").addEventListener("click", () => {
    el.dm.value = 0; el.gpu.value = 0; el.debt.value = 0;
    st.w = "central"; st.ahead = false;
    press("[data-w]", "data-w", "central"); press("[data-rank]", "data-rank", "with");
    render();
  });

  const live = document.createElement("p");
  live.className = "sr-only"; live.id = "live"; live.setAttribute("aria-live", "polite");
  document.querySelector(".g-main").appendChild(live);

  const widths = new Map();
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver((entries) => {
      let changed = false;
      for (const e of entries) {
        const w = Math.round(e.contentRect.width);
        if (widths.get(e.target) !== w) { widths.set(e.target, w); changed = true; }
      }
      if (changed) render();
    });
    ro.observe($("#scale").parentElement);
    ro.observe($("#wf").parentElement);
  } else {
    window.addEventListener("resize", render);
  }
  render();

  // For checking the port against the Python models (demo-src/neocloud-credit-models/checks.json).
  window.ncModel = { evaluate, waterfall };
})();

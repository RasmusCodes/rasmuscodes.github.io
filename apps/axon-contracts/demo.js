// Federal obligations by agency: Axon's direct US federal contract obligations from FY2008 to FY2026, by fiscal year
// and agency, split by whether the award was competed, with the awards behind every bar.
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const { $ } = Kit;
  const SVGNS = "http://www.w3.org/2000/svg";
  const PAGE = 4;
  const TOP_AG = 7;                             // agencies listed by name in "Who obligated it"
  const FIRST = 2019;                           // fiscal years from here get their own bar; earlier ones share one
  const EARLY = "early";
  const [FY0, FY1] = D.fy;
  const GROUPS = [EARLY];
  for (let y = FIRST; y <= FY1; y++) GROUPS.push(String(y));
  const NC = new Set(["s", "n"]);               // not competed: a sole-source award, or an order placed without competition
  const HOW = { s: "Not competed", n: "Schedule order, not competed", c: "Competed", o: "Schedule order, competed" };

  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmtD = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return `${d} ${MON[m - 1]} ${y}`;
  };
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const trim = (x, d) => String(parseFloat(x.toFixed(d)));
  // $516.9M, $840k, $9.7k, $450; `short` gives three significant figures for the labels on the bars
  const money = (v, short) => {
    const a = Math.abs(v), s = v < 0 ? "−" : "";
    if (a >= 999.5e3) return `${s}$${(a / 1e6).toFixed(short && a >= 99.95e6 ? 0 : 1)}M`;
    if (a >= 1e3) return `${s}$${(a / 1e3).toFixed(a >= 99.95e3 ? 0 : 1)}k`;
    return `${s}$${a.toFixed(0)}`;
  };
  const tick = (v) => {
    const a = Math.abs(v), s = v < 0 ? "−" : "";
    if (!a) return "$0";
    return a >= 1e6 ? `${s}$${trim(a / 1e6, 2)}M` : a >= 1e3 ? `${s}$${trim(a / 1e3, 2)}k` : `${s}$${trim(a, 0)}`;
  };
  const niceStep = (raw) => {
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * mag >= raw) return m * mag;
    return 10 * mag;
  };
  const groupName = (g) => (g === EARLY ? `FY${FY0}–${String(FIRST - 1).slice(2)}` : `FY${g}`);
  const groupTick = (g, short) => (g === EARLY ? `${short ? String(FY0).slice(2) : FY0}–${String(FIRST - 1).slice(2)}` : short ? g.slice(2) : g);
  const svgEl = (tag, attrs = {}, text) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    return e;
  };

  // ---------------------------------------------------------------- awards
  const A = D.awards.map((a, i) => {
    const gx = {};
    let tot = 0;
    for (const [fy, v] of Object.entries(a.f)) {
      const g = Number(fy) < FIRST ? EARLY : fy;
      gx[g] = (gx[g] || 0) + v;
      tot += v;
    }
    return Object.assign({}, a, { i, gx, tot, nc: NC.has(a.m), dept: D.agencies[a.g].d });
  });

  const S = { ag: "", fy: "", m: "", sort: "amt", shown: PAGE };
  const agKind = () => S.ag.charAt(0);
  const agNum = () => Number(S.ag.slice(1));
  const inAg = (a) => !S.ag || (agKind() === "d" ? a.dept === agNum() : a.g === agNum());
  const inM = (a) => !S.m || (S.m === "nc") === a.nc;
  const inFy = (a) => !S.fy || Math.abs(a.gx[S.fy] || 0) >= 0.005;
  const amt = (a) => (S.fy ? a.gx[S.fy] || 0 : a.tot);
  const agLabel = (short) => (!S.ag ? (short ? "all agencies" : "All agencies")
    : agKind() === "d" ? D.depts[agNum()] : D.agencies[agNum()][short ? "s" : "n"]);
  const mLabel = () => (S.m === "nc" ? "not competed" : S.m === "c" ? "competed" : "");

  // ---------------------------------------------------------------- controls
  const deptAgs = D.depts.map(() => []);
  D.agencies.forEach((g, i) => deptAgs[g.d].push(i));
  $("#f-ag").innerHTML = `<option value="">All agencies</option>` +
    `<optgroup label="Whole departments">${D.depts.map((n, d) => [n, d]).filter(([, d]) => deptAgs[d].length > 1)
      .map(([n, d]) => `<option value="d${d}">${esc(n)}, all agencies</option>`).join("")}</optgroup>` +
    `<optgroup label="Agencies, largest first">${D.agencies.map((g, i) => `<option value="a${i}">${esc(g.n)}</option>`).join("")}</optgroup>`;
  $("#f-fy").innerHTML = `<option value="">All years</option>` +
    GROUPS.slice().reverse().map((g) => `<option value="${g}">${groupName(g)}</option>`).join("");
  $("#src-pulled").textContent = fmtD(D.pulled);

  function syncControls() {
    $("#f-ag").value = S.ag;
    $("#f-fy").value = S.fy;
    $("#f-m").value = S.m;
    $("#f-sort").value = S.sort;
  }
  function setFilter(name, value) {
    S[name] = value;
    S.shown = PAGE;
    syncControls();
    renderAll(true);
  }
  function clearAll() {
    Object.assign(S, { ag: "", fy: "", m: "", sort: "amt", shown: PAGE });
    syncControls();
    renderAll(true);
  }
  [["#f-ag", "ag"], ["#f-fy", "fy"], ["#f-m", "m"], ["#f-sort", "sort"]].forEach(([sel, name]) =>
    $(sel).addEventListener("change", (e) => setFilter(name, e.target.value)));
  $("#clear").addEventListener("click", clearAll);
  $("#clear2").addEventListener("click", clearAll);

  // ---------------------------------------------------------------- stats
  // a share in whole percent that never rounds a sliver away: 99.9% reads ">99%", not "100%"
  const share = (part, tot) => {
    const p = (100 * part) / tot;
    if (part < -0.005 || part > tot + 0.005) return "–";   // de-obligations outweigh one side: no meaningful share
    if (p > 99 && part < tot - 0.005) return ">99%";
    if (p < 1 && part > 0.005) return "<1%";
    return `${Math.round(p)}%`;
  };
  const median = (xs) => {
    const s = xs.slice().sort((p, q) => p - q), h = s.length >> 1;
    return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
  };
  function renderStats() {
    const obl = base.reduce((s, a) => s + amt(a), 0);
    $("#s-obl").textContent = money(obl);
    let tot = 0, part = 0;
    for (const a of A) {
      if (!inAg(a) || !inFy(a)) continue;
      const v = amt(a);
      tot += v;
      if (S.m === "c" ? !a.nc : a.nc) part += v;
    }
    $("#s-share-l").textContent = S.m === "c" ? "Competed" : "Not competed";
    $("#s-share").textContent = tot > 0 ? share(part, tot) : "–";
    $("#s-n").textContent = String(base.length);
    const offers = base.map((a) => a.x).filter((x) => x !== null && x !== undefined);
    const m = offers.length ? median(offers) : null;
    $("#s-off").textContent = m === null ? "–" : Number.isInteger(m) ? String(m) : m.toFixed(1);
    return obl;
  }

  // ---------------------------------------------------------------- chart
  function drawChart() {
    const svg = $("#chart");
    const Wd = Math.max(260, Math.round(svg.getBoundingClientRect().width || svg.parentNode.clientWidth - 28));
    const H = 160, pad = { l: 46, r: 4, t: 16, b: 22 };
    const sums = Object.fromEntries(GROUPS.map((g) => [g, { nc: 0, c: 0 }]));
    for (const a of A) {
      if (!inAg(a) || !inM(a)) continue;
      for (const [g, v] of Object.entries(a.gx)) sums[g][a.nc ? "nc" : "c"] += v;
    }
    let hi = 0, lo = 0;
    for (const g of GROUPS) {
      const s = sums[g];
      hi = Math.max(hi, Math.max(0, s.nc) + Math.max(0, s.c));
      lo = Math.min(lo, Math.min(0, s.nc) + Math.min(0, s.c));
    }
    const step = niceStep(Math.max((hi - lo) / 3, 1));
    const top = Math.max(step, Math.ceil(hi / step) * step), bot = Math.floor(lo / step) * step;
    const gap = 0.5;                                 // extra space after the shared early bar, in bar slots
    const slot = (Wd - pad.l - pad.r) / (GROUPS.length + gap);
    const X = (i) => pad.l + (i + (i > 0 ? gap : 0)) * slot;
    const Y = (v) => pad.t + ((top - v) / (top - bot)) * (H - pad.t - pad.b);
    const short = slot < 50;
    svg.setAttribute("viewBox", `0 0 ${Wd} ${H}`);
    svg.textContent = "";
    for (let v = bot; v <= top + step / 2; v += step) {
      if (Math.abs(v) > step / 1e6) svg.appendChild(svgEl("line", { x1: pad.l, x2: Wd - pad.r, y1: Y(v), y2: Y(v), class: "grid" }));
      svg.appendChild(svgEl("text", { x: pad.l - 6, y: Y(v) + 4, "text-anchor": "end" }, tick(Math.abs(v) < step / 1e6 ? 0 : v)));
    }
    GROUPS.forEach((g, i) => {
      const s = sums[g], t = s.nc + s.c;
      const hit = svgEl("rect", { x: X(i), y: pad.t, width: slot, height: H - pad.t - pad.b, class: "hit", "data-g": g });
      hit.appendChild(svgEl("title", {}, `${groupName(g)}: ${money(t)} obligated; not competed ${money(s.nc)}, ` +
        `competed ${money(s.c)}${S.fy === g ? " (kept)" : ""}`));
      svg.appendChild(hit);
      const dim = S.fy && S.fy !== g ? " is-dim" : "";
      const x = X(i) + slot * 0.16, w = slot * 0.68;
      let up = 0, down = 0;
      for (const k of ["nc", "c"]) {
        const v = s[k];
        if (v > 0) {
          svg.appendChild(svgEl("rect", { x, y: Y(up + v), width: w, height: Y(up) - Y(up + v), class: `bar ${k}${dim}` }));
          up += v;
        } else if (v < 0) {
          svg.appendChild(svgEl("rect", { x, y: Y(down), width: w, height: Y(down + v) - Y(down), class: `bar ${k}${dim}` }));
          down += v;
        }
      }
      if (!short && Math.abs(t) >= 0.5) {
        svg.appendChild(svgEl("text", { x: X(i) + slot / 2, y: Y(up) - 4, "text-anchor": "middle",
          class: `tot${S.fy === g ? " is-sel" : ""}${dim}` }, money(t, true)));
      }
    });
    svg.appendChild(svgEl("line", { x1: pad.l, x2: Wd - pad.r, y1: Y(0), y2: Y(0), class: "axis" }));
    GROUPS.forEach((g, i) => svg.appendChild(svgEl("text", { x: X(i) + slot / 2, y: H - 6, "text-anchor": "middle",
      class: S.fy === g ? "is-sel" : "" }, groupTick(g, short))));
    $("#chart-sub").textContent = agLabel(true) + (S.m ? `, ${mLabel()}` : "");
    svg.setAttribute("aria-label", `Obligations by fiscal year, ${agLabel(true)}${S.m ? `, ${mLabel()} only` : ""}: ` +
      GROUPS.map((g) => `${groupName(g)} ${money(sums[g].nc + sums[g].c)}`).join(", ") + ".");
  }

  $("#chart").addEventListener("click", (e) => {
    const r = e.target.closest(".hit");
    if (r) setFilter("fy", S.fy === r.dataset.g ? "" : r.dataset.g);
  });

  // ---------------------------------------------------------------- agencies
  function renderAgencies() {
    const dept = agKind() === "d" ? agNum() : -1;
    const sel = agKind() === "a" ? agNum() : -1;
    const sums = new Map();
    for (const a of A) {
      if (!inM(a) || !inFy(a) || (dept >= 0 && a.dept !== dept)) continue;
      const s = sums.get(a.g) || { g: a.g, nc: 0, c: 0 };
      s[a.nc ? "nc" : "c"] += amt(a);
      sums.set(a.g, s);
    }
    const rows = [...sums.values()].map((s) => Object.assign(s, { t: s.nc + s.c })).sort((p, q) => q.t - p.t || p.g - q.g);
    const shown = rows.slice(0, TOP_AG);
    if (sel >= 0 && !shown.some((r) => r.g === sel)) shown.push(rows.find((r) => r.g === sel) || { g: sel, nc: 0, c: 0, t: 0 });
    const max = Math.max(1, ...shown.map((r) => Math.max(0, r.nc) + Math.max(0, r.c)));
    const pc = (v) => `${((100 * Math.max(0, v)) / max).toFixed(2)}%`;
    $("#ags").innerHTML = shown.map((r) => {
      const g = D.agencies[r.g];
      return `<li><button type="button" class="ax-ag" data-g="${r.g}" aria-pressed="${r.g === sel}" title="${esc(g.n)}: ` +
        `${money(r.t)}; not competed ${money(r.nc)}, competed ${money(r.c)}">` +
        `<span class="ax-agn">${esc(g.s)}</span><span class="ax-bar" aria-hidden="true"><i class="is-nc" style="width:${pc(r.nc)}"></i>` +
        `<i class="is-c" style="width:${pc(r.c)}"></i></span><span class="ax-agv">${money(r.t)}</span></button></li>`;
    }).join("") || `<li class="ax-agmore">No obligations match these filters.</li>`;
    const rest = rows.filter((r) => !shown.includes(r));
    $("#ag-more").textContent = rest.length
      ? `${plural(rest.length, "more agency", "more agencies")}: ${money(rest.reduce((s, r) => s + r.t, 0))}` : "";
    $("#ag-sub").textContent = (dept >= 0 ? `${D.depts[dept]}, ` : "") + (S.fy ? groupName(S.fy) : "all years") +
      (S.m ? `, ${mLabel()}` : "");
  }

  $("#ags").addEventListener("click", (e) => {
    const b = e.target.closest(".ax-ag");
    if (b) setFilter("ag", S.ag === `a${b.dataset.g}` ? "" : `a${b.dataset.g}`);
  });

  // ---------------------------------------------------------------- awards
  const usaspending = (a) => `https://www.usaspending.gov/award/${encodeURIComponent(a.u)}/`;
  function rowHTML(a) {
    const g = D.agencies[a.g];
    const v = amt(a);
    const what = [a.c ? a.c.split("|").map((c) => D.categories[c]).join(", ") : "no product category"];
    if (a.r) what.push(`awarded to ${D.recipients[a.r]}${a.pre ? " before Axon bought it" : a.r === 1 ? ", Axon's former name" : ""}`);
    const how = HOW[a.m] + (a.x !== null && a.x !== undefined ? ` · ${plural(a.x, "offer", "offers")}` : "");
    let title = `${a.p ? "Order" : "Contract"} ${a.id} on USAspending`;
    if (a.p) {
      const vh = D.vehicles[a.p];
      title += `. Placed under ${vh.t} ${a.p}, ${vh.e < D.pulled ? "closed to orders on" : "open to orders until"} ${fmtD(vh.e)}`;
    }
    const meta = [`${a.p ? "Order" : "Contract"} <a href="${usaspending(a)}" target="_blank" rel="noopener noreferrer"` +
      ` title="${esc(title)}">${esc(a.id)}</a>`];
    meta.push(a.e ? `${fmtD(a.s)} to ${fmtD(a.e)}` : `signed ${fmtD(a.s)}`);
    if (S.fy && Math.abs(a.tot - v) >= 0.005) meta.push(`${money(a.tot)} in all years`);
    return `<li class="ax-row" id="aw-${a.i}"><span class="ax-amt">${money(v)}</span>` +
      `<span class="ax-what" title="${esc(`${g.n} · ${what.join(" · ")}`)}"><b>${esc(g.n)}</b> · ${esc(what.join(" · "))}</span>` +
      `<span class="ax-how ${a.nc ? "is-nc" : "is-c"}">${how}</span>` +
      `<span class="ax-l2">${a.t ? `<q class="ax-desc" title="${esc(a.t)}">${esc(a.t)}</q>` : `<span class="ax-desc"></span>`}` +
      `<span class="ax-meta">${meta.join(" · ")}</span></span></li>`;
  }

  const SORTS = {
    amt: (p, q) => amt(q) - amt(p) || (p.id < q.id ? -1 : 1),
    new: (p, q) => (p.s < q.s ? 1 : p.s > q.s ? -1 : amt(q) - amt(p)),
    end: (p, q) => (p.e < q.e ? -1 : p.e > q.e ? 1 : amt(q) - amt(p)),
  };
  const TITLES = { amt: "Largest awards", new: "Newest awards", end: "Still running, ending next" };

  function renderList() {
    const ol = $("#rows");
    ol.innerHTML = list.slice(0, S.shown).map(rowHTML).join("");
    const n = list.length, shown = Math.min(S.shown, n);
    const scope = [agLabel(true), S.fy ? groupName(S.fy) : "", mLabel()].filter(Boolean).join(", ");
    $("#list-title").textContent = `${TITLES[S.sort]}: ${scope}`;
    $("#list-sub").textContent = plural(n, "award", "awards");
    $("#empty").hidden = n > 0;
    $("#empty-t").textContent = S.sort === "end" && base.length
      ? `None of these awards runs past ${fmtD(D.pulled)}, when the data was pulled.` : "No award matches these filters.";
    $("#shown").textContent = n > PAGE ? `Showing ${shown} of ${plural(n, "award", "awards")}` : "";
    const left = n - shown, more = $("#more");
    more.hidden = left <= 0;
    more.textContent = left > PAGE ? `Show ${PAGE} more` : `Show the last ${left}`;
  }

  $("#more").addEventListener("click", () => {
    const first = list[S.shown];
    S.shown += PAGE;
    renderList();
    $("#live").textContent = `${$("#shown").textContent || plural(list.length, "award", "awards")}.`;
    const link = first && $(`#aw-${first.i} a`);
    if (link) link.focus();                       // keep the keyboard where the new rows start
  });

  // ---------------------------------------------------------------- render
  let base = [], list = [];
  function renderAll(announce) {
    base = A.filter((a) => inAg(a) && inM(a) && inFy(a));
    list = S.sort === "end" ? base.filter((a) => a.e && a.e >= D.pulled) : base.slice();
    list.sort(SORTS[S.sort]);
    const obl = renderStats();
    drawChart();
    renderAgencies();
    renderList();
    if (announce) {
      $("#live").textContent = base.length
        ? `${plural(base.length, "award", "awards")}, ${money(obl)} obligated.` : "No award matches these filters.";
    }
  }

  if ("ResizeObserver" in window) {
    let w = 0;
    new ResizeObserver((ent) => {
      const nw = Math.round(ent[0].contentRect.width);
      if (nw !== w) { w = nw; drawChart(); }
    }).observe($("#chart").parentNode);
  }

  syncControls();
  renderAll(false);
})();

// Verified deal tracker: the hand-curated records of my optical-intel project, searchable and filterable,
// each with a short quote from its source and the result of the last verification run.
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const { $ } = Kit;
  const SVGNS = "http://www.w3.org/2000/svg";
  const PAGE = 10;
  const Q0 = 2023;                      // the chart gives every quarter from Q0 its own bar; older records share one

  const KIND = { deal: "deal", link: "link", launch: "launch", dev: "development", site: "site", cap: "capacity" };
  const KINDS = [["deal", "Deals"], ["link", "Links"], ["launch", "Launches"], ["dev", "Developments"],
    ["site", "Sites"], ["cap", "Capacity"]];
  const ST = {
    confirmed: { name: "Confirmed", rest: "in a party's own filing or release", cls: "is-conf" },
    management_commentary: { name: "Management said", rest: "on a call or at a conference", cls: "is-mgmt" },
    reported: { name: "Reported", rest: "by press or another company's filing", cls: "is-rep" },
    inferred: { name: "My inference", rest: "from corroborating evidence", cls: "is-inf" },
    none: { name: "No status", rest: "on launches, sites and capacity", cls: "is-none" },
  };
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmtD = (iso) => {
    const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
    return m === 1 && d === 1 ? String(y) : `${d} ${MON[m - 1]} ${y}`;   // 1 January stands for "year only"
  };
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const quarterOf = (iso) => {
    const y = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7));
    return y < Q0 ? "old" : `${y}Q${Math.ceil(m / 3)}`;
  };
  const qLabel = (k) => (k === "old" ? `Before ${Q0}` : `Q${k.slice(5)} ${k.slice(0, 4)}`);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const el = (tag, attrs = {}, text) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    return e;
  };

  // ---------------------------------------------------------------- records
  const R = D.records.map((r, i) => {
    const hay = [r.id, KIND[r.k], r.sub, r.pl, r.h, r.sm, ...(r.x || []).flat(), r.q ? r.q.s : "",
      ...r.ev.map((e) => e[1]), ...r.ev.map((e) => D.sources[e[0]].n), ST[r.st || "none"].name]
      .join(" \u0001 ").toLowerCase();
    return Object.assign({}, r, { i, hay, qk: quarterOf(r.d), stk: r.st || "none" });
  }).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.id < b.id ? -1 : 1));
  const IDS = new Set(R.map((r) => r.id));
  const byId = new Map(R.map((r) => [r.id, r]));

  const lastQ = R.reduce((m, r) => (r.qk !== "old" && r.qk > m ? r.qk : m), `${Q0}Q1`);
  const QUARTERS = [];
  for (let y = Q0; ; y++) {
    let done = false;
    for (let q = 1; q <= 4; q++) {
      QUARTERS.push(`${y}Q${q}`);
      if (`${y}Q${q}` === lastQ) { done = true; break; }
    }
    if (done) break;
  }

  const S = { q: "", terms: [], k: "", co: "", st: "", when: "", shown: PAGE, open: new Set() };

  function match(r, skip) {
    if (skip !== "k" && S.k && r.k !== S.k) return false;
    if (skip !== "co" && S.co && !(S.co === "c" ? r.c : S.co === "a" ? r.a : !r.c && !r.a)) return false;
    if (skip !== "st" && S.st && r.stk !== S.st) return false;
    if (skip !== "when" && S.when && r.qk !== S.when) return false;
    return S.terms.every((t) => r.hay.includes(t));
  }

  // ---------------------------------------------------------------- controls
  const count = (f) => R.filter(f).length;
  $("#f-k").innerHTML = `<option value="">All types</option>` +
    KINDS.map(([k, n]) => `<option value="${k}">${n} (${count((r) => r.k === k)})</option>`).join("");
  $("#f-st").innerHTML = `<option value="">Any status</option>` +
    Object.entries(ST).map(([k, s]) => `<option value="${k}">${s.name} (${count((r) => r.stk === k)})</option>`).join("");
  $("#f-when").innerHTML = `<option value="">Any time</option>` +
    QUARTERS.slice().reverse().concat("old").map((k) => `<option value="${k}">${qLabel(k)}</option>`).join("");
  $("#l-recs").textContent = `${D.totals.records} records`;
  $("#s-check").textContent = fmtD(D.asOf);

  const key = $("#key");
  key.innerHTML = Object.entries(ST).map(([k, s]) => `<li><button type="button" class="oi-kb" data-st="${k}" aria-pressed="false">
    <i class="oi-dot ${s.cls}" aria-hidden="true"></i><span><b>${s.name}</b> ${esc(s.rest)}</span><em></em></button></li>`).join("");

  function setFilter(name, value) {
    S[name] = value;
    S.shown = PAGE;
    syncControls();
    renderAll(true);
  }
  function syncControls() {
    $("#q").value = S.q;
    $("#f-k").value = S.k;
    $("#f-co").value = S.co;
    $("#f-st").value = S.st;
    $("#f-when").value = S.when;
    key.querySelectorAll(".oi-kb").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.st === S.st)));
  }
  function clearAll() {
    Object.assign(S, { q: "", terms: [], k: "", co: "", st: "", when: "", shown: PAGE });
    syncControls();
    renderAll(true);
  }

  $("#q").addEventListener("input", (e) => {
    S.q = e.target.value;
    S.terms = S.q.toLowerCase().split(/\s+/).filter(Boolean);
    S.shown = PAGE;
    renderAll(true);
  });
  [["#f-k", "k"], ["#f-co", "co"], ["#f-st", "st"], ["#f-when", "when"]].forEach(([sel, name]) =>
    $(sel).addEventListener("change", (e) => setFilter(name, e.target.value)));
  $("#clear").addEventListener("click", clearAll);
  $("#clear2").addEventListener("click", clearAll);
  key.addEventListener("click", (e) => {
    const b = e.target.closest(".oi-kb");
    if (b) setFilter("st", S.st === b.dataset.st ? "" : b.dataset.st);
  });
  $("#more").addEventListener("click", () => {
    const first = matches[S.shown];
    S.shown += PAGE;
    renderList();
    $("#live").textContent = $("#shown").textContent + ".";
    if (first) $(`#row-${first.i}`).focus();     // keep the keyboard where the new rows start
  });

  // ---------------------------------------------------------------- list
  const refs = (html) => html.replace(/\b[DRFCLV]-[A-Za-z0-9_-]*[A-Za-z0-9]/g,
    (m) => (IDS.has(m) ? `<button type="button" class="oi-ref" data-id="${m}">${m}</button>` : m));
  const srcLink = (s) => (s.u
    ? `<a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer"${s.t ? ` title="${esc(s.t)}"` : ""}>${esc(s.n)}</a>`
    : esc(s.n));
  const when = (r) => {
    if (r.d0) return r.d0 === r.d ? `evidence dated ${fmtD(r.d)}` : `evidence from ${fmtD(r.d0)} to ${fmtD(r.d)}`;
    return { announced: `announced ${fmtD(r.d)}`, date: `dated ${fmtD(r.d)}`, "as of": `as of ${fmtD(r.d)}`,
      "operating since": `operating since ${fmtD(r.d)}`, "latest source": `dated by its latest source, ${fmtD(r.d)}` }[r.dl]
      || fmtD(r.d);
  };

  function rowEl(r) {
    const li = document.createElement("li");
    const open = S.open.has(r.id);
    const st = ST[r.stk];
    li.className = "oi-rec" + (open ? " is-open" : "");
    li.innerHTML = `<button type="button" class="oi-row" id="row-${r.i}" aria-expanded="${open}" aria-controls="det-${r.i}">` +
      `<span class="oi-date">${fmtD(r.d)}</span>` +
      `<b class="oi-what">${esc(r.pl)}</b>` +
      `<span class="oi-st ${st.cls}">${r.st ? st.name : ""}</span>` +
      `<span class="oi-h"><span class="oi-kind">${KIND[r.k]} · ${esc(r.sub)}:</span> ${esc(r.h)}</span></button>` +
      `<div class="oi-det" id="det-${r.i}"${open ? "" : " hidden"}></div>`;
    if (open) fillDetail(li.querySelector(".oi-det"), r);
    li.querySelector(".oi-row").addEventListener("click", () => toggle(li, r));
    return li;
  }

  function fillDetail(box, r) {
    const out = [];
    if (r.sm) out.push(`<p class="oi-sm">${refs(esc(r.sm))}</p>`);
    if (r.x) {
      out.push(`<dl class="oi-x">${r.x.map(([k, v]) =>
        `<div><dt>${esc(k)}</dt><dd>${refs(esc(/^\d{4}-\d\d-\d\d$/.test(v) ? fmtD(v) : v))}</dd></div>`).join("")}</dl>`);
    }
    if (r.q) {
      const s = D.sources[r.ev[r.q.e][0]];
      out.push(`<figure class="oi-q"><blockquote${s.zh ? ' lang="zh"' : ""}>“${esc(r.q.s)}”</blockquote>` +
        `<figcaption>${srcLink(s)}, ${fmtD(s.d)}</figcaption></figure>`);
    }
    const groups = new Map();
    for (const [si, claim] of r.ev) {
      if (!groups.has(si)) groups.set(si, []);
      if (claim) groups.get(si).push(claim.replace(/\.$/, ""));
    }
    const nq = r.ev.length, nd = groups.size;
    out.push(`<p class="oi-vh">${nq === 1 ? "Its quote was" : `All ${nq} quotes were`} found word for word in ` +
      `${nd === 1 ? "the stored source" : `the ${nd} stored sources`} on ${fmtD(D.asOf)}. What each source supports:</p>`);
    out.push(`<ul class="oi-src">${[...groups].map(([si, claims]) => {
      const s = D.sources[si];
      return `<li>${srcLink(s)}, ${fmtD(s.d)}${s.lic ? " (licensed transcript, cited but not quoted)" : ""}` +
        `${claims.length ? `: ${esc(claims.join("; "))}` : ""}</li>`;
    }).join("")}</ul>`);
    const who = r.st ? ` · ${ST[r.st].name.toLowerCase()}${r.cf ? `, confidence ${r.cf}` : ""}` : "";
    out.push(`<p class="oi-meta">Record ${esc(r.id)} · ${when(r)}${who}</p>`);
    box.innerHTML = out.join("");
  }

  function toggle(li, r) {
    const open = !S.open.has(r.id);
    if (open) S.open.add(r.id); else S.open.delete(r.id);
    const det = li.querySelector(".oi-det");
    if (open && !det.innerHTML) fillDetail(det, r);
    det.hidden = !open;
    li.classList.toggle("is-open", open);
    li.querySelector(".oi-row").setAttribute("aria-expanded", String(open));
  }

  $("#recs").addEventListener("click", (e) => {
    const b = e.target.closest(".oi-ref");
    if (!b) return;
    const id = b.dataset.id;
    Object.assign(S, { q: id, terms: [id.toLowerCase()], k: "", co: "", st: "", when: "", shown: PAGE });
    S.open.add(id);
    syncControls();
    renderAll(true);
    const row = $(`#row-${byId.get(id).i}`);
    if (row) {
      row.focus();
      row.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  });

  let matches = [];
  function renderList() {
    const ol = $("#recs");
    ol.textContent = "";
    matches.slice(0, S.shown).forEach((r) => ol.appendChild(rowEl(r)));
    const n = matches.length, shown = Math.min(S.shown, n);
    $("#empty").hidden = n > 0;
    $(".oi-hint").hidden = n === 0;
    $("#shown").textContent = n ? `Showing ${shown} of ${plural(n, "record", "records")}` : "";
    const left = n - shown;
    const more = $("#more");
    more.hidden = left <= 0;
    more.textContent = left > PAGE ? `Show ${PAGE} more` : `Show the last ${left}`;
  }

  // ---------------------------------------------------------------- side
  function renderSide() {
    const docs = new Set(), nq = matches.reduce((s, r) => { r.ev.forEach(([si]) => docs.add(si)); return s + r.ev.length; }, 0);
    const n = matches.length;
    $("#s-recs").innerHTML = n === R.length ? String(n) : `${n}<small> of ${R.length}</small>`;
    $("#s-quotes").textContent = String(nq);
    $("#s-docs").textContent = String(docs.size);
    const base = R.filter((r) => match(r, "st"));
    key.querySelectorAll(".oi-kb").forEach((b) => {
      b.querySelector("em").textContent = String(base.filter((r) => r.stk === b.dataset.st).length);
    });
    drawChart();
  }

  function drawChart() {
    const svg = $("#chart");
    const Wd = Math.max(240, Math.round(svg.getBoundingClientRect().width || svg.parentNode.clientWidth - 28));
    const H = 160, pad = { l: 28, r: 4, t: 10, b: 22 };
    const keys = ["old", ...QUARTERS];
    const tot = {}, hit = {};
    for (const r of R) tot[r.qk] = (tot[r.qk] || 0) + 1;
    for (const r of R) if (match(r, "when")) hit[r.qk] = (hit[r.qk] || 0) + 1;
    const max = Math.max(1, ...keys.map((k) => tot[k] || 0));
    const step = max > 40 ? 20 : max > 16 ? 10 : 5;
    const top = Math.ceil(max / step) * step;
    const gap = 0.7;                                  // extra space after the "older" bar, in bar slots
    const slot = (Wd - pad.l - pad.r) / (keys.length + gap);
    const X = (i) => pad.l + (i + (i > 0 ? gap : 0)) * slot;
    const Y = (v) => pad.t + (1 - v / top) * (H - pad.t - pad.b);
    svg.setAttribute("viewBox", `0 0 ${Wd} ${H}`);
    svg.textContent = "";
    for (let v = 0; v <= top; v += step) {
      if (v) svg.appendChild(el("line", { x1: pad.l, x2: Wd - pad.r, y1: Y(v), y2: Y(v), class: "grid" }));
      svg.appendChild(el("text", { x: pad.l - 6, y: Y(v) + 4, "text-anchor": "end" }, String(v)));
    }
    keys.forEach((k, i) => {
      const t = tot[k] || 0, h = hit[k] || 0;
      const hr = el("rect", { x: X(i), y: pad.t, width: slot, height: H - pad.t - pad.b, class: "hit", "data-q": k });
      hr.appendChild(el("title", {}, `${qLabel(k)}: ${h} matching, ${t} in all${S.when === k ? " (kept)" : ""}`));
      svg.appendChild(hr);
      const x = X(i) + slot * 0.14, w = slot * 0.72;
      if (t) svg.appendChild(el("rect", { x, y: Y(t), width: w, height: Y(0) - Y(t), class: "bar", fill: "var(--rule-hi)" }));
      if (h) {
        const fill = S.when === k ? "var(--key)" : S.when ? "var(--amber-lo)" : "var(--amber)";
        svg.appendChild(el("rect", { x, y: Y(h), width: w, height: Y(0) - Y(h), class: "bar", fill }));
      }
    });
    svg.appendChild(el("line", { x1: pad.l, x2: Wd - pad.r, y1: Y(0), y2: Y(0), class: "axis" }));
    svg.appendChild(el("text", { x: X(0) + slot / 2, y: H - 6, "text-anchor": "middle" }, "older"));
    for (let i = 1; i < keys.length; i++) {
      if (!keys[i].endsWith("Q1")) continue;
      svg.appendChild(el("line", { x1: X(i), x2: X(i), y1: Y(0), y2: Y(0) + 5, class: "axis" }));
      const span = Math.min(4, keys.length - i);
      if (span >= 2) svg.appendChild(el("text", { x: X(i) + (span * slot) / 2, y: H - 6, "text-anchor": "middle" }, keys[i].slice(0, 4)));
    }
    const busiest = keys.reduce((b, k) => ((hit[k] || 0) > (hit[b] || 0) ? k : b), keys[0]);
    const nHit = keys.reduce((s, k) => s + (hit[k] || 0), 0);
    $("#chart-sub").textContent = S.when ? qLabel(S.when) : "";
    svg.setAttribute("aria-label", `Records per quarter from ${Q0} to ${lastQ.slice(0, 4)}, older ones in one bar. ` +
      (nHit ? `${plural(nHit, "record matches", "records match")} the other filters, most in ${qLabel(busiest)} (${hit[busiest]}).` : "No record matches the other filters."));
  }

  $("#chart").addEventListener("click", (e) => {
    const r = e.target.closest(".hit");
    if (r) setFilter("when", S.when === r.dataset.q ? "" : r.dataset.q);
  });

  // ---------------------------------------------------------------- render
  function renderAll(announce) {
    matches = R.filter((r) => match(r));
    renderList();
    renderSide();
    $("#list-sub").textContent = matches.length === R.length ? `all ${R.length}` : `${matches.length} of ${R.length}`;
    if (announce) $("#live").textContent = matches.length ? `${plural(matches.length, "record matches", "records match")}.` : "No record matches.";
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

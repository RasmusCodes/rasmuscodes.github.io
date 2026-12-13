// Evidence and lead-lag tests: the FTAI terminal's 135 lead-lag tests (derived statistics only) and its graded
// evidence rows (labels, dates, grades and source hosts only). Counts and summaries are computed here.
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const { $, signed } = Kit;
  const C = Object.fromEntries(D.testCols.map((c, i) => [c, i]));
  const R = Object.fromEntries(D.rowCols.map((c, i) => [c, i]));
  const LEADS = [0, 1, 2, 3, 4];
  const GRADES = ["A", "B", "C", "D"];
  const GNAME = { A: "primary", B: "secondary", C: "weak", D: "anecdotal" };
  const GDESC = {
    A: "filings, regulators and company statements (as evidence of the claim)",
    B: "named secondary sources such as trade press and sell-side notes",
    C: "weak or indirect sources such as blogs, aggregators and vendor marketing",
    D: "social media and forums",
  };
  const CHECK = { f: "fetched", s: "snippet", d: "derived" };
  const PAGE = 8;
  const short = (t) => t.replace("Aerospace Products", "AP");
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"];
  const day = (s) => `${Number(s.slice(8, 10))} ${MONTHS[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}`;

  const S = { view: "tests", t: 0, p: 0, k: 0, seg: -1, grades: new Set(GRADES), q: "", page: 0 };

  // ---------------------------------------------------------------- tests
  const T = new Map(D.tests.map((r) => [`${r[C.target]}-${r[C.predictor]}-${r[C.lead]}`, r]));
  const get = (t, p, k) => T.get(`${t}-${p}-${k}`);
  const fmtRho = (v) => signed(v, 2);
  const fmtQ = (q) => (q < 0.001 ? "<0.001" : q.toFixed(3));
  const fmtO = (v) => signed(v, Math.abs(v) >= 10 ? 1 : 2);
  const leadText = (k) => (k === 0 ? "same quarter" : `${k} quarter${k > 1 ? "s" : ""} ahead`);
  const sig = (r) => r[C.q] < 0.05;
  const beats = (r) => r[C.beats] === 1;
  const ofTarget = (t) => D.tests.filter((r) => r[C.target] === t);
  const bestCell = (t) => {
    const best = ofTarget(t).reduce((a, r) => (r[C.q] < a[C.q] ? r : a));
    return [best[C.predictor], best[C.lead]];
  };

  // target keys
  $("#targets").innerHTML = D.targets.map((t, i) => `<button class="g-key g-key--sm${i ? " g-key--dark" : ""}" type="button" data-t="${i}" aria-pressed="${!i}">${esc(short(t))}</button>`).join("");
  document.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => { S.t = Number(b.dataset.t); renderTests(); }));

  // heatmap: one button per test, roving focus with the arrow keys
  const heat = $("#heat tbody");
  heat.innerHTML = D.predictors.map((pr, p) => `<tr><th scope="row">${esc(pr[0])}</th>${LEADS.map((k) =>
    `<td><button type="button" class="fx-cell" data-p="${p}" data-k="${k}" tabindex="-1"></button></td>`).join("")}</tr>`).join("");
  heat.addEventListener("click", (e) => {
    const b = e.target.closest(".fx-cell");
    if (!b) return;
    S.p = Number(b.dataset.p); S.k = Number(b.dataset.k); renderTests();
  });
  heat.addEventListener("keydown", (e) => {
    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    let p = S.p, k = S.k;
    if (moves[e.key]) { p += moves[e.key][0]; k += moves[e.key][1]; }
    else if (e.key === "Home") k = 0;
    else if (e.key === "End") k = LEADS.length - 1;
    else return;
    e.preventDefault();
    S.p = Math.max(0, Math.min(D.predictors.length - 1, p));
    S.k = Math.max(0, Math.min(LEADS.length - 1, k));
    renderTests();
    heat.querySelector(`[data-p="${S.p}"][data-k="${S.k}"]`).focus();
  });

  function renderTests() {
    document.querySelectorAll("[data-t]").forEach((b) => {
      const on = Number(b.dataset.t) === S.t;
      b.setAttribute("aria-pressed", on); b.classList.toggle("g-key--dark", !on);
    });
    $("#hm-title").textContent = `Spearman ρ against ${short(D.targets[S.t])}`;
    heat.querySelectorAll(".fx-cell").forEach((b) => {
      const p = Number(b.dataset.p), k = Number(b.dataset.k), r = get(S.t, p, k);
      // filled only when the test survives the multiple-testing correction; stronger fill, larger |rho|
      const rho = r[C.rho], pct = Math.round(30 + Math.abs(rho) * 60);
      b.textContent = fmtRho(rho);
      b.style.background = sig(r) ? `color-mix(in srgb, var(${rho >= 0 ? "--amber" : "--grey"}) ${pct}%, var(--panel))` : "";
      b.style.color = sig(r) ? (rho >= 0 ? "var(--bg)" : "var(--white)") : "";
      b.classList.toggle("is-sig", sig(r));
      b.classList.toggle("is-oos", beats(r));
      const on = p === S.p && k === S.k;
      b.setAttribute("aria-pressed", on);
      b.tabIndex = on ? 0 : -1;
      b.setAttribute("aria-label", `${D.predictors[p][0]}, ${leadText(k)}: rho ${fmtRho(rho)}${sig(r) ? ", significant" : ""}${beats(r) ? ", beat persistence" : ""}`);
      b.title = `${D.predictors[p][0]}, ${leadText(k)}: ρ ${fmtRho(rho)}, q ${fmtQ(r[C.q])}, out-of-sample R² ${fmtO(r[C.oosR2])}`;
    });

    const r = get(S.t, S.p, S.k), pr = D.predictors[S.p];
    $("#dt-sub").textContent = short(D.targets[S.t]);
    $("#dt-what").innerHTML = `<b>${esc(pr[0])}</b> (${esc(pr[1])}), ${leadText(S.k)}, against FTAI's <b>${esc(D.targets[S.t])}</b>.`;
    $("#st-rho").textContent = fmtRho(r[C.rho]);
    $("#st-n").textContent = String(r[C.n]);
    $("#st-q").textContent = fmtQ(r[C.q]);
    $("#st-oos").innerHTML = `${fmtO(r[C.oosR2])}<small>${r[C.nOos]} test quarters</small>`;

    const nO = r[C.nOos];
    let v;
    if (sig(r) && beats(r)) v = `Significant after correcting for all ${D.tests.length} tests, and it beat a persistence forecast out of sample.`;
    else if (sig(r)) v = `Significant after correcting for all ${D.tests.length} tests, but it did worse than a persistence forecast out of sample.`;
    else if (beats(r)) v = `Not significant after correcting for all ${D.tests.length} tests. It still beat a persistence forecast out of sample.`;
    else v = `Not significant after correcting for all ${D.tests.length} tests, and no better than a persistence forecast out of sample.`;
    v += S.t === 2 ? " The Leasing sample spans COVID, when everything moved together." : ` The out-of-sample test has only ${nO} quarters.`;
    $("#dt-verdict").textContent = v;
    $("#dt-src").textContent = `Predictor: ${pr[2]}. FTAI result: segment figures from its 10-Qs and 10-Ks.`;

    const mine = ofTarget(S.t), all = D.tests;
    const cnt = (arr, f) => arr.filter(f).length;
    let sum = `${short(D.targets[S.t])}: ${cnt(mine, sig)} of ${mine.length} tests pass q < 0.05, and ${cnt(mine, (x) => sig(x) && beats(x))} of those also beat persistence.`;
    const allBeat = cnt(mine, beats);
    if (allBeat > 2 * cnt(mine, (x) => sig(x) && beats(x)) && allBeat > mine.length / 2) {
      sum += ` ${allBeat} of the ${mine.length} beat it, significant or not: a low bar over this period.`;
    }
    sum += ` All ${all.length}: ${cnt(all, sig)} pass, ${cnt(all, (x) => sig(x) && beats(x))} also beat persistence.`;
    const nAll = all.map((x) => x[C.n]);
    sum += ` The report's verdict: no demonstrated forecasting value. With ${Math.min(...nAll)} to ${Math.max(...nAll)} quarters per test, the significant correlations reflect a shared 2022–24 recovery trend, so the series work as risk monitors rather than revenue predictors.`;
    $("#dt-sum").textContent = sum;
  }

  // ---------------------------------------------------------------- evidence rows
  const segCount = D.segments.map((_, s) => GRADES.map((g) => D.rows.filter((r) => r[R.segment] === s && r[R.grade] === g).length));
  const total = GRADES.map((g) => D.rows.filter((r) => r[R.grade] === g).length);
  const order = D.segments.map((_, s) => s).sort((a, b) => segCount[b].reduce((x, y) => x + y) - segCount[a].reduce((x, y) => x + y));
  const mix = (c) => {
    const n = c.reduce((x, y) => x + y, 0) || 1;
    return `<span class="fx-mix" aria-hidden="true">${c.map((v, i) => (v ? `<i class="fx-g${GRADES[i]}" style="width:${(100 * v / n).toFixed(1)}%"></i>` : "")).join("")}</span>`;
  };
  const segItem = (s, name, c) => `<li><button type="button" class="fx-seg" data-s="${s}" aria-pressed="false" aria-label="${esc(name)}: ${c.reduce((x, y) => x + y)} rows, ${GRADES.map((g, i) => `${c[i]} grade ${g}`).join(", ")}">`
    + `<span class="fx-seg-n">${esc(name)}</span><b>${c.reduce((x, y) => x + y).toLocaleString("en-US")}</b>${mix(c)}</button></li>`;
  $("#segs").innerHTML = segItem(-1, "All segments", total) + order.map((s) => segItem(s, D.segments[s], segCount[s])).join("");
  $("#segs").addEventListener("click", (e) => {
    const b = e.target.closest(".fx-seg");
    if (!b) return;
    S.seg = Number(b.dataset.s); S.page = 0; renderRows();
  });

  $("#grades").innerHTML = GRADES.map((g) => `<button class="g-key g-key--sm" type="button" data-g="${g}" aria-pressed="true" title="Grade ${g}: ${esc(GDESC[g])}"><i class="fx-sw fx-g${g}" aria-hidden="true"></i>${g} ${GNAME[g]}</button>`).join("");
  $("#grades").addEventListener("click", (e) => {
    const b = e.target.closest("[data-g]");
    if (!b) return;
    const g = b.dataset.g;
    if (S.grades.has(g)) S.grades.delete(g); else S.grades.add(g);
    S.page = 0; renderRows();
  });
  $("#q").addEventListener("input", (e) => { S.q = e.target.value.trim().toLowerCase(); S.page = 0; renderRows(); });
  $("#prev").addEventListener("click", () => { S.page -= 1; renderRows(); });
  $("#next").addEventListener("click", () => { S.page += 1; renderRows(); });

  function renderRows() {
    document.querySelectorAll(".fx-seg").forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.s) === S.seg));
    document.querySelectorAll("[data-g]").forEach((b) => {
      const on = S.grades.has(b.dataset.g);
      b.setAttribute("aria-pressed", on); b.classList.toggle("g-key--dark", !on);
    });
    const hits = D.rows.filter((r) => (S.seg < 0 || r[R.segment] === S.seg) && S.grades.has(r[R.grade])
      && (!S.q || `${r[R.topic]} ${D.datasets[r[R.dataset]]} ${r[R.source]}`.toLowerCase().includes(S.q)));
    const pages = Math.max(1, Math.ceil(hits.length / PAGE));
    S.page = Math.max(0, Math.min(S.page, pages - 1));
    const from = S.page * PAGE, slice = hits.slice(from, from + PAGE);
    $("#tb-title").textContent = S.seg < 0 ? "All segments" : D.segments[S.seg];
    $("#tb-sub").textContent = `${hits.length.toLocaleString("en-US")} row${hits.length === 1 ? "" : "s"}, newest first`;
    $("#tb").innerHTML = slice.length ? slice.map((r) => `<tr role="row">`
      + `<td role="cell" class="fx-d">${esc(r[R.date])}</td>`
      + `<td role="cell" class="fx-t">${esc(r[R.topic])} <small>· ${esc(D.datasets[r[R.dataset]])}${S.seg < 0 ? `, ${esc(D.segments[r[R.segment]])}` : ""}</small></td>`
      + `<td role="cell" class="fx-h">${esc(r[R.source]).replace(/\./g, ".<wbr>")}</td>`
      + `<td role="cell" class="fx-gr"><i class="fx-sw fx-g${r[R.grade]}" aria-hidden="true"></i>${r[R.grade]}</td>`
      + `<td role="cell" class="fx-c">${CHECK[r[R.check]] || ""}</td></tr>`).join("")
      : `<tr role="row"><td role="cell" colspan="5" class="fx-empty">No rows match. Clear the search or turn a grade back on.</td></tr>`;
    $("#pg").textContent = hits.length ? `Rows ${from + 1}–${from + slice.length} of ${hits.length.toLocaleString("en-US")}` : "No rows";
    $("#prev").disabled = S.page === 0;
    $("#next").disabled = S.page >= pages - 1;
  }

  // ---------------------------------------------------------------- views
  const FOOT = {
    tests: `Year-on-year growth throughout. ρ is Spearman's rank correlation; q is the Benjamini–Hochberg adjusted p-value across all ${D.tests.length} tests; `
      + "out-of-sample R² compares an expanding-window regression with a persistence forecast, so above 0 means it beat persistence. "
      + "Predictors are public BTS, BLS and EIA series; only the test statistics are shown here.",
    rows: `${D.rows.length.toLocaleString("en-US")} rows collected through ${day(D.asOf)}. Grades follow the terminal's research protocol: `
      + GRADES.map((g) => `${g}, ${GDESC[g]}`).join("; ") + ". Check: fetched means read on the page, snippet means seen only in a search result, derived means arithmetic on other rows. "
      + "Shown: each row's own label, date, grade and source host; values, quotes and links stay in the terminal, and sell-side PDFs obtained through LSEG appear only as broker research. "
      + `Not included: the ${D.excluded.kpiRows}-row KPI transcription, the job-board snapshots and ${D.excluded.ungraded} rows without a grade.`,
  };
  function setView(v) {
    S.view = v;
    document.querySelectorAll("[data-v]").forEach((b) => {
      const on = b.dataset.v === v;
      b.setAttribute("aria-pressed", on); b.classList.toggle("g-key--dark", !on);
    });
    $("#tests").hidden = v !== "tests";
    $("#targets").hidden = v !== "tests";
    $("#rows").hidden = v !== "rows";
    $("#foot").textContent = FOOT[v];
  }
  document.querySelectorAll("[data-v]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.v)));
  $("#v-tests").textContent = `Lead-lag tests (${D.tests.length})`;
  $("#v-rows").textContent = `Evidence rows (${D.rows.length.toLocaleString("en-US")})`;

  [S.p, S.k] = bestCell(0);
  renderTests();
  renderRows();
  setView("tests");
})();

// Pick the winner: my pre-match model against the levels-and-trophies baseline on the held-out matches of the
// project's synthetic toy world. Every forecast, deck and attribution comes from the project's trained models and
// toy database (data.js, written by demo-src/clash-royale-ai/extract_prematch.py); the scores, the calibration
// bins and the tallies are computed here, the same way as crai/predict/modeling.py does.
(() => {
  "use strict";
  const D = window.DEMO_DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const N = D.y.length;
  const M = D.matches;

  const GROUP = {
    levels: "Card levels", matchup: "Deck matchup", deck_stats: "Deck make-up", skill: "Skill and form",
    interactions: "Air and swarm", tower_troop: "Tower troop", balance: "Balance patch", trophies: "Trophies",
  };
  const ARCH = { beatdown: "Beatdown", cycle: "Cycle", air: "Air", control: "Control", bait: "Bait", other: "Other" };

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const int = (v) => v.toLocaleString("en-US");
  const half = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  // Percent for a forecast or a rate: whole numbers, one decimal at the very ends.
  const pct = (v) => { const x = v * 100; return x > 0 && x < 1 || x > 99 && x < 100 ? `${x.toFixed(1)}%` : `${Math.round(x)}%`; };
  // Share of n with one decimal, rounded from the count (so 1,061 of 2,000 shows as 53.1%, not 53.0%).
  const share = (k, n) => `${(Math.round(k * 1000 / n) / 10).toFixed(1)}%`;
  const isTie = (p) => Math.abs(p - 0.5) < 1e-9;
  const pick = (p) => (isTie(p) ? null : p > 0.5 ? 1 : 0); // in the drawer: 1 = A, 0 = B, null = no pick
  const dayOf = (iso) => Math.round((Date.parse(iso) - Date.parse(D.split.season_start)) / 864e5) + 1;

  // ---------------------------------------------------------------- scores, as crai.predict.modeling.metrics
  function scores(p, y) {
    let right = 0, ll = 0, pos = 0;
    for (let i = 0; i < N; i++) {
      if ((p[i] > 0.5) === (y[i] > 0.5)) right++;
      const q = Math.min(Math.max(p[i], 1e-6), 1 - 1e-6);
      ll -= y[i] * Math.log(q) + (1 - y[i]) * Math.log(1 - q);
      pos += y[i];
    }
    // AUC (Mann-Whitney): tied forecasts share their average rank, as in roc_auc_score.
    const order = p.map((_, i) => i).sort((a, b) => p[a] - p[b]);
    let rankPos = 0;
    for (let i = 0; i < N;) {
      let j = i;
      while (j + 1 < N && p[order[j + 1]] === p[order[i]]) j++;
      const r = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) if (y[order[k]] === 1) rankPos += r;
      i = j + 1;
    }
    let ties = 0, tiesA = 0, halfRight = 0;
    for (let i = 0; i < N; i++) {
      if (isTie(p[i])) { ties++; tiesA += y[i]; halfRight += 0.5; } else if ((p[i] > 0.5) === (y[i] === 1)) halfRight++;
    }
    return { right, logLoss: ll / N, auc: (rankPos - pos * (pos + 1) / 2) / (pos * (N - pos)), ties, tiesA, halfRight };
  }
  const logLossOf = (idx, p) => idx.reduce((t, i) => t - (D.y[i] ? Math.log(p[i]) : Math.log(1 - p[i])), 0) / idx.length;

  // Ten bins on the forecast for A, edges k * 0.1 as numpy's linspace makes them (modeling.reliability).
  const binOf = (p) => { let b = 0; for (let k = 1; k <= 9; k++) if (p >= k * 0.1) b = k; return b; };
  function reliability(p) {
    const bins = Array.from({ length: 10 }, (_, b) => ({ b, n: 0, sp: 0, sy: 0 }));
    for (let i = 0; i < N; i++) { const x = bins[binOf(p[i])]; x.n++; x.sp += p[i]; x.sy += D.y[i]; }
    return bins.map((x) => ({ b: x.b, n: x.n, said: x.n ? x.sp / x.n : null, won: x.n ? x.sy / x.n : null }));
  }
  const binLabel = (b) => `${b * 10}–${b * 10 + 10}%`;

  const SM = scores(D.pm, D.y), SB = scores(D.pb, D.y);
  const RM = reliability(D.pm), RB = reliability(D.pb);

  // ---------------------------------------------------------------- all 2,000 matches
  const dTrain1 = 1, dVal = dayOf(D.split.val_start), dTest = dayOf(D.split.test_start), dEnd = D.world.days;
  $("#all-days").textContent = `days ${dTest}–${dEnd}`;
  $("#stats tbody").innerHTML = [
    ["Picks the winner", `of ${int(N)} matches`, (s) => `<b>${share(s.right, N)}</b><small>${int(s.right)}</small>`],
    ["AUC", "0.5 is a coin flip", (s) => `<b>${s.auc.toFixed(3)}</b>`],
    ["Log loss", `lower is better; always 50% scores ${Math.LN2.toFixed(3)}`, (s) => `<b>${s.logLoss.toFixed(3)}</b>`],
  ].map(([h, sub, f]) => `<tr><th scope="row">${h}${sub ? `<small>${sub}</small>` : ""}</th><td>${f(SM)}</td><td>${f(SB)}</td></tr>`).join("");

  $("#split-note").innerHTML = `Both were fitted on days ${dTrain1}–${dVal - 1} (${int(D.split.train)} matches), then tuned and calibrated on days ${dVal}–${dTest - 1} (${int(D.split.val)}); these ${int(N)} matches came after.`;

  const tieValue = D.pm.find(isTie);
  $("#tie-note").innerHTML = `<b>Ties.</b> The model says 50% in ${SM.ties} matches and the baseline in ${SB.ties}. The project's scorer counts only a forecast above 0.5 as a pick for A; the model's 50% sits a rounding error above it (${tieValue}), so its ties count for A and the baseline's for B. Half a point per tie gives ${share(SM.halfRight, N)} and ${share(SB.halfRight, N)}.`;

  const all = D.pb.map((_, i) => i);
  const edge = all.filter((i) => D.pb[i] < 0.01 || D.pb[i] > 0.99);
  const edgeWrong = edge.filter((i) => (D.pb[i] > 0.5) !== (D.y[i] === 1)).length;
  const edgeVals = [...new Set(edge.map((i) => pct(D.pb[i])))].sort().join(" or ");
  if (SB.logLoss > Math.LN2 && edge.length) {
    const rest = logLossOf(all.filter((i) => !edge.includes(i)), D.pb);
    $("#base-note").innerHTML = `<b>Baseline.</b> Its log loss is worse than always saying 50%. Of its forecasts, ${edge.length} sit at the ends of its calibration (${edgeVals}) and ${edgeWrong} of those went the wrong way; without those ${edge.length} it scores ${rest.toFixed(3)}, about the same as always saying 50%.`;
  }
  const L = D.report.logistic;
  $("#logit-note").innerHTML = `<b>Other models.</b> The project's report also scores a logistic regression on the same inputs: ${(L.accuracy * 100).toFixed(1)}% right, AUC ${L.auc.toFixed(3)}, log loss ${L.log_loss.toFixed(3)}, its best on log loss. The project serves the LightGBM model, the one shown here.`;

  $("#bins").innerHTML =
    `<caption>n: matches in the bin; said: the average forecast for A; won: how often A won.</caption>` +
    `<thead><tr><th scope="col" rowspan="2">Forecast for A</th><th scope="colgroup" colspan="3">Model</th><th scope="colgroup" colspan="3">Baseline</th></tr>` +
    `<tr><th scope="col">n</th><th scope="col">said</th><th scope="col">won</th><th scope="col" class="gap">n</th><th scope="col">said</th><th scope="col">won</th></tr></thead><tbody>` +
    RM.map((m, b) => {
      const c = (r, g) => (r.n ? `<td${g}>${r.n}</td><td>${pct(r.said)}</td><td>${pct(r.won)}</td>` : `<td class="none${g ? " gap" : ""}">0</td><td class="none">–</td><td class="none">–</td>`);
      return `<tr><th scope="row">${binLabel(b)}</th>${c(m, "")}${c(RB[b], ' class="gap"')}</tr>`;
    }).join("") + `</tbody>`;

  function drawCal() {
    const svg = $("#cal");
    const W = Math.max(260, Math.round(svg.getBoundingClientRect().width) || 380);
    const H = Math.round(Math.min(W * 0.66, 262));
    const pad = { l: 52, r: 12, t: 10, b: 36 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const X = (v) => (pad.l + v * pw).toFixed(1), Y = (v) => (pad.t + (1 - v) * ph).toFixed(1);
    let s = `<title id="cal-title">Calibration: how often A won against the forecast for A, in ten bins</title>`;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      s += `<line class="grid" x1="${X(0)}" x2="${X(1)}" y1="${Y(t)}" y2="${Y(t)}"/>`;
      s += `<text x="${pad.l - 6}" y="${(+Y(t) + 4).toFixed(1)}" text-anchor="end">${t * 100}%</text>`;
      s += `<text x="${X(t)}" y="${H - pad.b + 15}" text-anchor="${t === 0 ? "start" : t === 1 ? "end" : "middle"}">${t * 100}%</text>`;
    }
    s += `<line class="axis" x1="${X(0)}" x2="${X(1)}" y1="${Y(0)}" y2="${Y(0)}"/>`;
    s += `<text class="lab" x="${X(0.5)}" y="${H - 4}" text-anchor="middle">forecast that A wins</text>`;
    s += `<text class="lab" transform="translate(12 ${Y(0.5)}) rotate(-90)" text-anchor="middle">A won</text>`;
    s += `<line class="diag" x1="${X(0)}" y1="${Y(0)}" x2="${X(1)}" y2="${Y(1)}"/>`;
    const nMax = Math.max(...RM.map((b) => b.n), ...RB.map((b) => b.n));
    const rad = (n) => 2.5 + 6 * Math.sqrt(n / nMax);
    const tip = (who, b) => `${who}, ${binLabel(b.b)}: ${int(b.n)} ${b.n === 1 ? "match" : "matches"}, said ${pct(b.said)} on average, A won ${pct(b.won)}`;
    // Lines join neighbouring bins only; an empty bin breaks them.
    const lines = (R, cls) => {
      let out = "", run = [];
      for (const b of [...R, { n: 0 }]) {
        if (b.n) { run.push(`${X(b.said)},${Y(b.won)}`); continue; }
        if (run.length > 1) out += `<polyline class="${cls}" points="${run.join(" ")}"/>`;
        run = [];
      }
      return out;
    };
    s += lines(RB, "b-line");
    for (const b of RB.filter((x) => x.n)) {
      const r = rad(b.n) * 0.9;
      s += `<rect class="b-dot" x="${(+X(b.said) - r).toFixed(1)}" y="${(+Y(b.won) - r).toFixed(1)}" width="${(2 * r).toFixed(1)}" height="${(2 * r).toFixed(1)}"><title>${tip("Baseline", b)}</title></rect>`;
    }
    s += lines(RM, "m-line");
    for (const b of RM.filter((x) => x.n)) s += `<circle class="m-dot" cx="${X(b.said)}" cy="${Y(b.won)}" r="${rad(b.n).toFixed(1)}"><title>${tip("Model", b)}</title></circle>`;
    const hb = RM[binOf(D.pm[current().i])];
    if (hb.n) s += `<circle class="ring" cx="${X(hb.said)}" cy="${Y(hb.won)}" r="${(rad(hb.n) + 4).toFixed(1)}"/>`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = s;
  }

  // ---------------------------------------------------------------- the drawer
  const ids = M.map((_, k) => k);
  const pools = {
    all: ids,
    disagree: ids.filter((k) => (D.pm[M[k].i] - 0.5) * (D.pb[M[k].i] - 0.5) < 0),
    sure: ids.filter((k) => Math.max(D.pm[M[k].i], 1 - D.pm[M[k].i]) >= 0.7),
  };
  $("#pool").innerHTML =
    `<option value="all">all ${int(M.length)}</option>` +
    `<option value="disagree">the two disagree (${pools.disagree.length})</option>` +
    `<option value="sure">model 70%+ sure (${pools.sure.length})</option>`;

  let poolKey = "all", at = 0, revealed = false, call = null;
  const scored = new Set();
  const tally = { n: 0, model: 0, base: 0, you: 0, youN: 0 };
  const current = () => M[pools[poolKey][at]];
  const SCALE = Math.max(0.5, Math.ceil(Math.max(...M.flatMap((m) => m.shap.map(Math.abs))) * 2) / 2);

  function side(el, who, s, arch) {
    const cards = s.deck.map((c) => D.cards[c]).sort((p, q) => p.cost - q.cost || p.name.localeCompare(q.name));
    const avg = cards.reduce((t, c) => t + c.cost, 0) / cards.length;
    el.classList.remove("won");
    el.setAttribute("role", "group");
    el.setAttribute("aria-label", `Player ${who}`);
    el.innerHTML =
      `<h3><span class="who">${who}</span><span>${esc(ARCH[D.archetypes[arch]] || D.archetypes[arch])}</span><span class="won-tag"></span></h3>` +
      `<p class="facts"><span>card level <b>${s.lv === null ? "–" : s.lv.toFixed(2)}</b></span><span><b>${s.tr === null ? "–" : int(s.tr)}</b> trophies</span>` +
      `<span>won <b>${s.w}</b> of ${s.g} before</span><span>avg cost <b>${avg.toFixed(1)}</b></span></p>` +
      `<ul class="deck" aria-label="Deck">${cards.map((c) => `<li><span class="c">${c.cost}<span class="sr-only"> elixir</span></span>${esc(c.name)}</li>`).join("")}</ul>` +
      `<p class="tt">tower troop ${s.tt >= 0 ? esc(D.cards[s.tt].name) : "none"}</p>`;
  }

  function odds(k, p) {
    $(`#bar-${k} i`).style.width = `${(p * 100).toFixed(2)}%`;
    const pk = pick(p);
    $(`#val-${k}`).innerHTML = `<b>${pct(p)}</b> <small>${pk === null ? "no pick" : pk ? "picks A" : "picks B"}</small>`;
  }

  function why(shap) {
    $("#why").innerHTML = D.groups.map((g, k) => {
      const v = shap[k], w = Math.min(50, (Math.abs(v) / SCALE) * 50), t = Math.min(50, (D.shap_mean_abs[k] / SCALE) * 50);
      const val = Math.abs(v) < 0.005 ? `<span class="wval small">0.00</span>`
        : `<span class="wval"><span class="sr-only">toward </span>${v > 0 ? "A" : "B"} ${Math.abs(v).toFixed(2)}</span>`;
      return `<li><span class="wlab">${GROUP[g] || g}</span><span class="wtrack" aria-hidden="true">` +
        `<i class="tick" style="left:${(50 - t).toFixed(2)}%"></i><i class="tick" style="left:${(50 + t).toFixed(2)}%"></i>` +
        `<i class="bar" style="left:${(v > 0 ? 50 - w : 50).toFixed(2)}%;width:${w.toFixed(2)}%"></i></span>${val}</li>`;
    }).join("");
    const sum = shap.reduce((a, b) => a + b, 0);
    $("#why-sum").textContent = `Together ${Math.abs(sum).toFixed(2)} toward ${sum >= 0 ? "A" : "B"}, in the model's raw score before calibration.`;
  }

  function binLine() {
    const p = D.pm[current().i], b = RM[binOf(p)];
    $("#bin-line").textContent = `In the ${int(b.n)} test ${b.n === 1 ? "match" : "matches"} where the model gave A ${binLabel(b.b)}, as in this one, A won ${pct(b.won)}.`;
  }

  function syncCall() {
    $("#call-a").setAttribute("aria-pressed", String(call === 1));
    $("#call-b").setAttribute("aria-pressed", String(call === 0));
  }

  function show() {
    const list = pools[poolKey], m = current(), i = m.i;
    $("#match-title").textContent = `Match ${int(at + 1)} of ${int(list.length)}`;
    $("#match-day").textContent = `day ${m.day} of ${dEnd}`;
    side($("#side-a"), "A", m.a, m.aa);
    side($("#side-b"), "B", m.b, m.ab);
    odds("m", D.pm[i]);
    odds("b", D.pb[i]);
    why(m.shap);
    revealed = false;
    call = null;
    syncCall();
    $(".call").classList.remove("is-done");
    $("#reveal").hidden = false;
    $("#next").hidden = true;
    $("#result").textContent = "";
    $("#match-sr").textContent = `Match ${at + 1} of ${list.length}. Model ${pct(D.pm[i])} for A, baseline ${pct(D.pb[i])}.`;
    binLine();
    drawCal();
  }

  function reveal() {
    if (revealed) return;
    revealed = true;
    const m = current(), y = D.y[m.i];
    const verdict = (p) => { const k = pick(p); return k === null ? 0.5 : k === y ? 1 : 0; };
    const vm = verdict(D.pm[m.i]), vb = verdict(D.pb[m.i]), vy = call === null ? null : call === y ? 1 : 0;
    if (!scored.has(m.i)) {
      scored.add(m.i);
      tally.n++;
      tally.model += vm;
      tally.base += vb;
      if (vy !== null) { tally.youN++; tally.you += vy; }
    }
    const won = $(y ? "#side-a" : "#side-b");
    won.classList.add("won");
    $(".won-tag", won).textContent = "won";
    const word = (v) => (v === 1 ? `<span class="up">right</span>` : v === 0 ? `<span class="down">wrong</span>` : "50%, half a point");
    $("#result").innerHTML = `<b>${y ? "A" : "B"} won:</b> model ${word(vm)}<span class="sep"> · </span>baseline ${word(vb)}` +
      (vy === null ? "" : `<span class="sep"> · </span>you ${word(vy)}`);
    $("#tally").innerHTML = `Score: model <b>${half(tally.model)}</b>/${tally.n} · baseline <b>${half(tally.base)}</b>/${tally.n}` +
      (tally.youN ? ` · you <b>${tally.you}</b>/${tally.youN}` : "");
    $(".call").classList.add("is-done");
    $("#reveal").hidden = true;
    $("#next").hidden = false;
    $("#next").focus();
  }

  function next() {
    at = (at + 1) % pools[poolKey].length;
    show();
    $("#reveal").focus();
  }

  $("#call-a").addEventListener("click", () => { if (!revealed) { call = call === 1 ? null : 1; syncCall(); } });
  $("#call-b").addEventListener("click", () => { if (!revealed) { call = call === 0 ? null : 0; syncCall(); } });
  $("#reveal").addEventListener("click", reveal);
  $("#next").addEventListener("click", next);
  $("#pool").addEventListener("change", (e) => {
    poolKey = e.target.value;
    const k = pools[poolKey].findIndex((idx) => !scored.has(M[idx].i));
    at = k < 0 ? 0 : k;
    show();
  });

  // The chart is drawn in screen pixels, so redraw it when its width changes (its height can't feed back).
  let lastW = 0, timer = 0;
  const refit = () => {
    const w = Math.round($("#cal").getBoundingClientRect().width);
    if (w && w !== lastW) { lastW = w; drawCal(); }
  };
  if ("ResizeObserver" in window) new ResizeObserver(refit).observe($("#cal").parentElement);
  window.addEventListener("resize", () => { clearTimeout(timer); timer = setTimeout(refit, 120); });

  show();
  lastW = Math.round($("#cal").getBoundingClientRect().width);
})();

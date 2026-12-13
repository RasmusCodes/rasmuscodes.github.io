// Beat the Filter: track a hidden fair value through noisy prints, against a Kalman filter on the same tape.
(() => {
  "use strict";
  const { $, flash } = Kit;
  const SLUG = "beat-the-filter", N = 100, STEP_MS = 200, X0 = 100;
  const ROUNDS = [
    { name: "Quiet tape", q: 0.25, r: 0.4, brief: "Prints land close to fair value, which moves a fair amount. Follow them closely." },
    { name: "Noisy tape", q: 0.12, r: 1.2, brief: "Prints scatter widely around a value that barely moves. Don't chase every print." },
    { name: "News", q: 0.08, r: 0.9, jump: true, brief: "Noisy prints around a slow value, until news moves fair value all at once, somewhere in the round." },
  ];
  const C = { bg: "#050402", grid: "#3a2a12", axis: "#5a4119", text: "#8d8a83", print: "#8d8a83", you: "#ffb547", truth: "#f2f0ea", kf: "#42d77d" };

  const cv = $("#cv"), ctx = cv.getContext("2d");
  const S = { round: 0, phase: "ready", path: null, idx: -1, u: X0, us: [], t0: 0, total: 0, results: [], raf: 0 };

  const best0 = Kit.peekBest(SLUG);
  if (best0 !== null) $("#best").textContent = best0;

  // ------------------------------------------------------------------ a round's tape
  function makePath(cfg) {
    const rand = Kit.rng((Math.random() * 2 ** 32) >>> 0);
    const x = [X0], y = [];
    const jumpAt = cfg.jump ? Math.floor(N * (0.4 + 0.3 * rand())) : -1;
    const jump = cfg.jump ? (rand() < 0.5 ? -1 : 1) * cfg.r * (4.5 + 1.5 * rand()) : 0;
    for (let t = 1; t < N; t++) x.push(x[t - 1] + cfg.q * Kit.normal(rand) + (t === jumpAt ? jump : 0));
    for (let t = 0; t < N; t++) y.push(x[t] + cfg.r * Kit.normal(rand));
    // The filter: a random walk observed with noise, the model the tape was drawn from (minus the news).
    const kf = [y[0]];
    let est = y[0], P = cfg.r * cfg.r, gain = 0;
    for (let t = 1; t < N; t++) {
      P += cfg.q * cfg.q;
      gain = P / (P + cfg.r * cfg.r);
      est += gain * (y[t] - est);
      P *= 1 - gain;
      kf.push(est);
    }
    let half = 3 * cfg.r;
    for (const v of x) half = Math.max(half, Math.abs(v - X0) + 2.5 * cfg.r);
    return { x, y, kf, gain, jumpAt, jump, lo: X0 - half, hi: X0 + half };
  }

  // ------------------------------------------------------------------ drawing
  let W = 960, H = 420, dpr = 1;
  const pad = { l: 58, r: 14, t: 14, b: 26 };
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.round(cv.clientWidth * dpr) || 960;
    H = Math.round(cv.clientHeight * dpr) || 420;
    cv.width = W; cv.height = H;
    draw();
  }
  const yOf = (v) => { const p = S.path; return pad.t * dpr + (1 - (v - p.lo) / (p.hi - p.lo)) * (H - (pad.t + pad.b) * dpr); };
  const vOf = (py) => { const p = S.path; const f = 1 - (py - pad.t * dpr) / (H - (pad.t + pad.b) * dpr); return Math.max(p.lo, Math.min(p.hi, p.lo + f * (p.hi - p.lo))); };

  function line(vals, xOf, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width * dpr; ctx.lineJoin = "round"; ctx.beginPath();
    vals.forEach((v, i) => { if (v === null || v === undefined) return; const X = xOf(i), Y = yOf(v); i === 0 ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); });
    ctx.stroke();
  }

  function draw() {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    if (!S.path) return;
    const p = S.path, l = pad.l * dpr, r = W - pad.r * dpr;
    ctx.font = `${11 * dpr}px "IBM Plex Mono", monospace`;
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    for (let k = 0; k <= 4; k++) {
      const v = p.lo + (k / 4) * (p.hi - p.lo), Y = yOf(v);
      ctx.strokeStyle = C.grid; ctx.lineWidth = dpr; ctx.setLineDash([2 * dpr, 4 * dpr]);
      ctx.beginPath(); ctx.moveTo(l, Y); ctx.lineTo(r, Y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = C.text; ctx.fillText(`$${v.toFixed(1)}`, l - 8 * dpr, Y);
    }
    const done = S.phase === "done";
    if (done) {
      const xOf = (i) => l + (i / (N - 1)) * (r - l);
      ctx.fillStyle = C.print;
      p.y.forEach((v, i) => { ctx.beginPath(); ctx.arc(xOf(i), yOf(v), 2.2 * dpr, 0, Math.PI * 2); ctx.fill(); });
      line(p.kf, xOf, C.kf, 2);
      line(S.us, xOf, C.you, 2);
      line(p.x, xOf, C.truth, 2);
      return;
    }
    // Live: the latest prints scroll in from the right.
    const win = 50, head = l + 0.86 * (r - l), step = (head - l) / win;
    const first = Math.max(0, S.idx - win);
    const xOf = (i) => head - (S.idx - (first + i)) * step;
    ctx.fillStyle = C.print;
    for (let t = first; t <= S.idx; t++) {
      const X = head - (S.idx - t) * step;
      ctx.globalAlpha = t === S.idx ? 1 : 0.85;
      ctx.beginPath(); ctx.arc(X, yOf(p.y[t]), (t === S.idx ? 3.4 : 2.2) * dpr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (S.us.length) line(S.us.slice(first), xOf, C.you, 2);
    // Your marker, right now.
    const Y = yOf(S.u);
    ctx.strokeStyle = C.you; ctx.lineWidth = 2 * dpr;
    ctx.beginPath(); ctx.moveTo(head - 8 * dpr, Y); ctx.lineTo(r, Y); ctx.stroke();
    ctx.fillStyle = C.you; ctx.textAlign = "right"; ctx.textBaseline = "bottom";
    ctx.fillText(`you $${S.u.toFixed(2)}`, r, Y - 4 * dpr);
    if (S.phase === "ready") {
      ctx.fillStyle = C.text; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("Press start, then hold your pointer at fair value", (l + r) / 2, H / 2 - 22 * dpr);
    }
  }

  // ------------------------------------------------------------------ input
  const fromEvent = (e) => { const rect = cv.getBoundingClientRect(); return vOf(((e.clientY - rect.top) / rect.height) * H); };
  cv.addEventListener("pointermove", (e) => { if (S.path && S.phase !== "done") { S.u = fromEvent(e); if (S.phase === "ready") draw(); } });
  cv.addEventListener("pointerdown", (e) => { if (S.path && S.phase !== "done") { S.u = fromEvent(e); cv.setPointerCapture?.(e.pointerId); } });
  document.addEventListener("keydown", (e) => {
    if (!S.path || S.phase === "done" || e.target.closest("input, textarea")) return;
    const nudge = (S.path.hi - S.path.lo) / 60;
    if (e.key === "ArrowUp") { e.preventDefault(); S.u = Math.min(S.path.hi, S.u + nudge); draw(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); S.u = Math.max(S.path.lo, S.u - nudge); draw(); }
  });

  // ------------------------------------------------------------------ playing
  function setup() {
    const cfg = ROUNDS[S.round];
    S.path = makePath(cfg);
    S.phase = "ready"; S.idx = -1; S.u = X0; S.us = [];
    $("#rn").textContent = S.round + 1;
    $("#brief").innerHTML = `<b>Round ${S.round + 1}: ${cfg.name}.</b> ${cfg.brief}`;
    $("#clock").textContent = `${(N * STEP_MS / 1000).toFixed(1)} s`;
    $("#go").textContent = `Start round ${S.round + 1}`;
    $("#go").hidden = false;
    draw();
  }

  function start() {
    if (S.phase === "playing") return;
    if (S.phase === "done") { // after a round: go on
      if (S.round + 1 >= ROUNDS.length) return;
      S.round += 1; setup(); return;
    }
    S.phase = "playing"; S.idx = 0; S.t0 = performance.now();
    $("#go").hidden = true;
    cv.focus({ preventScroll: true });
    const frame = (now) => {
      const idx = Math.min(N - 1, Math.floor((now - S.t0) / STEP_MS));
      while (S.idx < idx) { S.us[S.idx] = S.u; S.idx += 1; }
      $("#clock").textContent = `${Math.max(0, (N * STEP_MS - (now - S.t0)) / 1000).toFixed(1)} s`;
      if (now - S.t0 >= N * STEP_MS) { S.us[N - 1] = S.u; endRound(); return; }
      draw();
      S.raf = requestAnimationFrame(frame);
    };
    S.raf = requestAnimationFrame(frame);
  }

  const rmse = (a, b) => Math.sqrt(a.reduce((acc, v, i) => (i === 0 ? acc : acc + (v - b[i]) ** 2), 0) / (a.length - 1));

  function endRound() {
    cancelAnimationFrame(S.raf);
    S.phase = "done";
    const p = S.path, cfg = ROUNDS[S.round];
    const mine = rmse(S.us, p.x), filt = rmse(p.kf, p.x);
    const pts = Math.min(200, Math.round((100 * filt) / Math.max(mine, 1e-6)));
    S.total += pts;
    S.results.push({ name: cfg.name, mine, filt, pts, gain: p.gain });
    $("#score").textContent = S.total;
    flash($("#score").parentElement, pts >= 100);
    $("#rows").insertAdjacentHTML("beforeend", `<tr><td>${S.round + 1}. ${cfg.name}</td><td class="num">$${mine.toFixed(2)}</td><td class="num">$${filt.toFixed(2)}</td><td class="num">${pts}</td></tr>`);
    let note = `The filter took in <b>${Math.round(p.gain * 100)}%</b> of each new print and kept the rest of its old estimate.`;
    if (cfg.jump) {
      let lag = 0;
      for (let t = p.jumpAt; t < N && Math.abs(p.kf[t] - p.x[t]) > 0.25 * Math.abs(p.jump); t++) lag += 1;
      note = `The news moved fair value by <b>$${Math.abs(p.jump).toFixed(2)}</b>. Expecting small steps, the filter took <b>${lag} prints</b> (${(lag * STEP_MS / 1000).toFixed(1)} s) to close three quarters of the gap.`;
    }
    $("#verdict").innerHTML = `${mine < filt ? "You beat the filter this round." : "The filter was closer this round."} ${note}`;
    $("#clock").textContent = "0.0 s";
    draw();
    if (S.round + 1 < ROUNDS.length) {
      $("#go").textContent = `Next: round ${S.round + 2}`;
      $("#go").hidden = false;
      $("#go").focus({ preventScroll: true });
    } else {
      finish();
    }
  }

  function finish() {
    const rec = Kit.best(SLUG, S.total, true);
    $("#best").textContent = rec.best;
    const rows = S.results.map((r, i) => `<tr><td>${i + 1}. ${r.name}</td><td class="num">$${r.mine.toFixed(2)}</td><td class="num">$${r.filt.toFixed(2)}</td><td class="num">${Math.round(r.gain * 100)}%</td><td class="num">${r.pts}</td></tr>`).join("");
    const res = $("#result");
    res.innerHTML = `
      <h2>${S.total >= 300 ? "You kept up with the filter" : "The filter tracked fair value more closely"}</h2>
      <p class="g-score">Points<b>${S.total}</b>${rec.isNew ? "A new best on this device." : `Best on this device: ${rec.best}.`}</p>
      <table><thead><tr><th>Round</th><th class="num">Your error</th><th class="num">Filter's error</th><th class="num">Filter's gain</th><th class="num">Points</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="g-learn">
        <h3>What this is about</h3>
        <p>A Kalman filter keeps one estimate and one measure of how unsure it is. Each print moves the estimate part of the way toward the print, by its <b>gain</b>: a lot when prints are precise and fair value moves fast, very little when prints are noisy and fair value is slow. That's the whole trick of the first two rounds, and the filter gets it exactly right because it knows how noisy this tape is.</p>
        <p>The third round is the catch. The filter only knows the model it was given, small random steps, so news it can't imagine takes it several prints to absorb, while a person sees the jump at once. In trading the same filter tracks a hedge ratio that drifts between two stocks, which is what my <a href="/projects/kalman-pairs/">Kalman pairs project</a> tests, and my <a href="/projects/market-particle-filter/">particle filter project</a> compares it with a filter that can handle jumps.</p>
      </div>
      <button class="g-key g-key--go" id="again">Play again</button>`;
    res.classList.add("is-on");
    $("#again").addEventListener("click", () => {
      res.classList.remove("is-on");
      S.round = 0; S.total = 0; S.results = [];
      $("#rows").innerHTML = ""; $("#score").textContent = "0";
      $("#verdict").textContent = "Error is the root-mean-square distance from fair value, in dollars, over the round's prints.";
      setup();
      window.scrollTo({ top: 0 });
    });
    res.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  $("#go").addEventListener("click", start);
  window.addEventListener("resize", resize);
  setup();
  resize();
})();

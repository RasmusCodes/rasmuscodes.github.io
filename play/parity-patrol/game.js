// Parity Patrol: find the row that breaks put-call parity.
(() => {
  "use strict";
  const { $, ncdf, flash } = Kit;
  const SLUG = "parity-patrol", SECONDS = 75;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const r2 = (v) => Math.round(v * 100) / 100;

  let score, nBoards, right, wrong, board, endAt, timer, running;
  const best0 = Kit.peekBest(SLUG);
  if (best0 !== null) $("#best").textContent = best0;

  function makeBoard() {
    const S = r2(40 + Math.random() * 200);
    const r = pick([0, 0.02, 0.04, 0.05]);
    const T = pick([0.25, 0.5, 1]);
    const df = Math.round(Math.exp(-r * T) * 1000) / 1000;   // shown to 3 decimals; parity below uses this figure
    const vol = 0.2 + Math.random() * 0.3;
    const step = S < 50 ? 2.5 : S < 100 ? 5 : S < 200 ? 10 : 20;
    const mid = Math.round(S / step) * step;
    const rows = [];
    for (let k = -2; k <= 2; k++) {
      const K = mid + k * step;
      const sd = vol * Math.sqrt(T);
      const d1 = (Math.log(S / K) + (r + 0.5 * vol * vol) * T) / sd;
      const C = r2(S * ncdf(d1) - K * df * ncdf(d1 - sd));
      const P = r2(C - S + K * df);
      rows.push({ K, C: Math.max(C, 0.05), P: Math.max(P, 0.05) });
    }
    // Make parity hold to the cent on the good rows after rounding.
    rows.forEach((row) => { row.P = r2(row.C - S + row.K * df); });
    const bad = Math.floor(Math.random() * rows.length);
    const size = Math.max(1, r2(S * (nBoards < 3 ? 0.05 : 0.03)));
    const which = Math.random() < 0.5 ? "C" : "P";
    let sign = Math.random() < 0.5 ? 1 : -1;
    if (rows[bad][which] - size < 0.05) sign = 1;
    rows[bad][which] = r2(rows[bad][which] + sign * size);
    return { S, r, T, df, rows, bad, which, sign, size };
  }

  function render() {
    const b = board;
    $("#boardn").textContent = `Board ${nBoards + 1}`;
    $("#terms").innerHTML = `
      <div><span>Stock</span><b>${b.S.toFixed(2)}</b></div>
      <div><span>Rate, a year</span><b>${(b.r * 100).toFixed(0)}%</b></div>
      <div><span>Expiry</span><b>${b.T === 1 ? "1 year" : b.T === 0.5 ? "6 months" : "3 months"}</b></div>
      <div><span>Discount factor</span><b>${b.df.toFixed(3)}</b></div>`;
    $("#chain").innerHTML = b.rows.map((row, k) =>
      `<button type="button" data-k="${k}"><span>${k + 1}</span><span>${row.K.toFixed(row.K % 1 ? 1 : 0)}</span><span>${row.C.toFixed(2)}</span><span>${row.P.toFixed(2)}</span></button>`).join("");
    $("#chain").querySelectorAll("button").forEach((btn) => btn.addEventListener("click", () => answer(Number(btn.dataset.k))));
  }

  function explain(b) {
    const row = b.rows[b.bad];
    const lhs = r2(row.C - row.P), rhs = r2(b.S - row.K * b.df);
    const rich = (lhs > rhs);
    return `Strike <b>${row.K}</b>: call − put = ${lhs.toFixed(2)}, but stock − strike × discount factor = ${rhs.toFixed(2)}. ` +
      (rich ? `The call is rich against the put: sell the call, buy the put and the stock, and borrow the strike's present value to lock in ${Math.abs(lhs - rhs).toFixed(2)}.`
            : `The put is rich against the call: buy the call, sell the put, short the stock and invest the strike's present value to lock in ${Math.abs(lhs - rhs).toFixed(2)}.`);
  }

  function answer(k) {
    if (!running) return;
    const btns = $("#chain").querySelectorAll("button");
    const ok = k === board.bad;
    if (ok) { score += 100; right += 1; } else { score -= 50; wrong += 1; }
    btns[board.bad].classList.add("is-right");
    if (!ok) btns[k].classList.add("is-wrong");
    $("#note").innerHTML = (ok ? "Right. " : "Not that one. ") + explain(board);
    $("#score").textContent = score;
    flash($("#score").parentElement, ok);
    nBoards += 1;
    $("#boards").textContent = nBoards;
    running = false;
    setTimeout(() => { if (Date.now() < endAt) { board = makeBoard(); render(); running = true; } }, reduced ? 250 : ok ? 650 : 1600);
  }

  function tick() {
    const left = Math.max(0, (endAt - Date.now()) / 1000);
    $("#clock").textContent = `${left.toFixed(1)} s`;
    $("#clock").classList.toggle("is-low", left < 10);
    if (left <= 0) { clearInterval(timer); finish(); }
  }

  function start() {
    score = 0; nBoards = 0; right = 0; wrong = 0;
    $("#score").textContent = 0; $("#boards").textContent = 0;
    $("#result").classList.remove("is-on");
    $("#start").hidden = true;
    $("#note").textContent = "Find the row that breaks parity.";
    board = makeBoard(); render(); running = true;
    endAt = Date.now() + SECONDS * 1000;
    clearInterval(timer);
    timer = setInterval(tick, 100);
    $("#chain").querySelector("button").focus({ preventScroll: true });
  }

  function finish() {
    running = false;
    const rec = Kit.best(SLUG, score, true);
    $("#best").textContent = rec.best;
    const res = $("#result");
    res.innerHTML = `
      <h2>${right >= 10 ? "Arbitrage desk material" : right >= 5 ? "Free money, found" : "The board was faster this time"}</h2>
      <p class="g-score">Score<b>${score}</b>${right} right, ${wrong} wrong. ${rec.isNew ? "A new best on this device." : `Best on this device: ${rec.best}.`}</p>
      <div class="g-learn">
        <h3>What this is about</h3>
        <p>A call minus a put with the same strike and expiry pays exactly the stock minus the strike at expiry, whatever happens. So today it must cost the stock minus the strike's present value: <b>C − P = S − K × discount factor</b>. If it doesn't, you can buy the cheap side and sell the rich side and pocket the difference with no risk. That is put-call parity, and real option markets are policed by traders doing exactly that, which is why gaps this size don't last.</p>
      </div>
      <button class="g-key g-key--go" id="again">Play again</button>`;
    res.classList.add("is-on");
    $("#start").hidden = false;
    $("#again").addEventListener("click", () => { start(); window.scrollTo({ top: 0 }); });
    res.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }

  $("#start").addEventListener("click", start);
  document.addEventListener("keydown", (e) => {
    if (!running || !/^[1-5]$/.test(e.key)) return;
    e.preventDefault();
    answer(Number(e.key) - 1);
  });
  board = makeBoard(); render(); running = false;
})();

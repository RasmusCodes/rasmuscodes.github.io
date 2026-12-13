// Sharpe Shooter: guess the Sharpe ratio of an equity curve.
(() => {
  "use strict";
  const { $, chart, normal, num } = Kit;
  const SLUG = "sharpe-shooter", ROUNDS = 8, DAYS = 252;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let round, score, cur, log;
  const best0 = Kit.peekBest(SLUG);
  if (best0 !== null) $("#best").textContent = best0;

  // One strategy: a true yearly Sharpe and volatility, and a sample of daily returns drawn from them.
  function makeCurve() {
    const years = [1, 2, 3, 3, 5][Math.floor(Math.random() * 5)];
    const trueSr = -0.5 + Math.random() * 3.5;
    const vol = 0.1 + Math.random() * 0.2;
    const mu = (trueSr * vol) / DAYS, sd = vol / Math.sqrt(DAYS);
    const n = years * DAYS, rets = [], eq = [100];
    for (let k = 0; k < n; k++) {
      const r = mu + sd * normal();
      rets.push(r);
      eq.push(eq[k] * (1 + r));
    }
    const mean = rets.reduce((a, b) => a + b, 0) / n;
    const sdev = Math.sqrt(rets.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
    const sample = (mean / sdev) * Math.sqrt(DAYS);
    // Approximate 95% range of a sample Sharpe this long around the true one, for independent daily returns
    // (Lo, 2002): the standard error of the yearly figure is sqrt((1 + SR^2 / (2 * 252)) / years).
    const half = 1.96 * Math.sqrt((1 + (trueSr * trueSr) / (2 * DAYS)) / years);
    return { years, trueSr, vol, eq, sample, half };
  }

  function start() {
    round = 0; score = 0; log = [];
    $("#rows").innerHTML = "";
    $("#result").classList.remove("is-on");
    next();
  }

  function next() {
    cur = makeCurve();
    $("#rn").textContent = round + 1;
    $("#score").textContent = score;
    $("#len").textContent = `${cur.years} ${cur.years === 1 ? "year" : "years"}`;
    $("#span").innerHTML = `Starting at 100, <b>${cur.years} ${cur.years === 1 ? "year" : "years"}</b> of daily returns.`;
    $("#reveal").hidden = true;
    $("#lock").hidden = false; $("#next").hidden = true;
    $("#guess").disabled = false;
    // Thin the drawn points for long curves; the shape is the same.
    const step = Math.max(1, Math.floor(cur.eq.length / 600));
    const pts = cur.eq.filter((_, k) => k % step === 0);
    chart($("#chart"), [{ values: pts, color: "#ffb547", width: 1.8 }], {
      height: 250, xMax: pts.length - 1, fmt: (v) => v.toFixed(0), hlines: [{ y: 100, color: "#5a4119" }],
      xLabel: `${cur.years} ${cur.years === 1 ? "year" : "years"}`,
    });
    $("#lock").focus({ preventScroll: true });
  }

  function lock() {
    const g = Number($("#guess").value);
    const err = Math.abs(g - cur.sample);
    const pts = Math.round(100 * Math.exp(-err / 0.4));
    score += pts;
    log.push({ g, sample: cur.sample, trueSr: cur.trueSr, years: cur.years, pts, half: cur.half });
    $("#score").textContent = score;
    $("#guess").disabled = true;
    const r = $("#reveal");
    r.innerHTML = `This curve's Sharpe is <b>${num(cur.sample, 2)}</b>; you said ${num(g, 1)}: <b>${pts} points</b>. The strategy behind it had a true Sharpe of ${num(cur.trueSr, 2)}, and over ${cur.years} ${cur.years === 1 ? "year" : "years"} its curve could easily have shown anything from ${num(cur.trueSr - cur.half, 1)} to ${num(cur.trueSr + cur.half, 1)}.`;
    r.hidden = false;
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${round + 1}</td><td class="num">${num(g, 1)}</td><td class="num">${num(cur.sample, 2)}</td><td class="num">${pts}</td>`;
    $("#rows").appendChild(tr);
    round += 1;
    $("#lock").hidden = true;
    if (round >= ROUNDS) { finish(); return; }
    $("#next").hidden = false;
    $("#next").focus({ preventScroll: true });
  }

  function finish() {
    const rec = Kit.best(SLUG, score, true);
    $("#best").textContent = rec.best;
    const widest = log.reduce((a, b) => (b.half > a.half ? b : a), log[0]);
    const res = $("#result");
    res.innerHTML = `
      <h2>${score >= 600 ? "A sharp eye" : score >= 400 ? "Not bad for a squint" : "Curves are hard to read"}</h2>
      <p class="g-score">Score<b>${score} / ${ROUNDS * 100}</b>${rec.isNew ? "A new best on this device." : `Best on this device: ${rec.best}.`}</p>
      <div class="g-learn">
        <h3>What this is about</h3>
        <p>The Sharpe ratio is the yearly average return divided by the yearly volatility: return per unit of risk. Most long-only funds run below 1; a Sharpe above 2 held for years is rare.</p>
        <p>The other lesson is the gap between a curve and the strategy behind it. A ${widest.years}-year record from a strategy with a true Sharpe of ${num(widest.trueSr, 1)} can plausibly show anything between ${num(widest.trueSr - widest.half, 1)} and ${num(widest.trueSr + widest.half, 1)}. That is why a short, impressive track record proves little, and why quants ask for long samples, out-of-sample tests and a reason the edge should exist.</p>
      </div>
      <button class="g-key g-key--go" id="again">Play again</button>`;
    res.classList.add("is-on");
    $("#again").addEventListener("click", () => { start(); window.scrollTo({ top: 0 }); });
    res.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }

  $("#guess").addEventListener("input", () => { $("#gv").textContent = num(Number($("#guess").value), 1); });
  $("#lock").addEventListener("click", lock);
  $("#next").addEventListener("click", next);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.target.closest("button")) return;
    e.preventDefault();
    if (!$("#lock").hidden) lock(); else if (!$("#next").hidden) next();
  });
  start();
})();

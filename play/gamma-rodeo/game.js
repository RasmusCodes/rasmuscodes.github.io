// Gamma Rodeo: delta-hedge a short call position to expiry.
(() => {
  "use strict";
  const { $, money, signedMoney, cls, chart, ncdf, normal, flash } = Kit;
  const SLUG = "gamma-rodeo";
  const S0 = 100, K = 100, VOL = 0.35, DAYS = 20, N = 1000, COST = 0.02, YEAR = 252;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Black-Scholes call (no rates or dividends), per share.
  const call = (S, tau) => {
    if (tau <= 1e-9) return { price: Math.max(S - K, 0), delta: S > K ? 1 : 0 };
    const sd = VOL * Math.sqrt(tau);
    const d1 = (Math.log(S / K) + 0.5 * sd * sd) / sd;
    return { price: S * ncdf(d1) - K * ncdf(d1 - sd), delta: ncdf(d1) };
  };
  const tauAt = (t) => (DAYS - t) / YEAR;

  let path, t, hedge, hedgePnl, costs, premium, done, hist;
  const best0 = Kit.peekBest(SLUG);
  if (best0 !== null) $("#best").textContent = money(best0);

  function start() {
    // The path is drawn up front, so the comparison hedgers see the same prices.
    path = [S0];
    const dt = 1 / YEAR;
    for (let k = 0; k < DAYS; k++) path.push(path[k] * Math.exp(-0.5 * VOL * VOL * dt + VOL * Math.sqrt(dt) * normal()));
    t = 0; hedge = 0; hedgePnl = 0; costs = 0; done = false; hist = [];
    premium = N * call(S0, tauAt(0)).price;
    $("#result").classList.remove("is-on");
    ["minus", "plus", "match", "next"].forEach((id) => { $(`#${id}`).disabled = false; });
    $("#move").textContent = `Strike $100. Volatility 35% a year. You took in ${money(premium)} of premium.`;
    render();
  }

  const mtm = () => premium - N * call(path[t], tauAt(t)).price + hedgePnl - costs;

  function render() {
    const S = path[t], opt = call(S, tauAt(t));
    const optDelta = Math.round(N * opt.delta);
    const net = hedge - optDelta;
    $("#day").textContent = t;
    $("#left").textContent = t >= DAYS ? "Expired" : `${DAYS - t} ${DAYS - t === 1 ? "day" : "days"} to expiry`;
    $("#spot").textContent = money(S, 2);
    $("#delta").textContent = optDelta.toLocaleString("en-US");
    $("#hedge").textContent = hedge.toLocaleString("en-US");
    const p = mtm();
    $("#pnl").textContent = signedMoney(p);
    $("#pnl").className = cls(p);
    $("#costs").textContent = money(costs);
    const bar = $("#net"), frac = Math.max(-1, Math.min(1, net / N));
    bar.style.left = frac >= 0 ? "50%" : `${50 + frac * 50}%`;
    bar.style.width = `${Math.abs(frac) * 50}%`;
    bar.style.background = Math.abs(net) <= 100 ? "var(--up)" : Math.abs(net) <= 300 ? "var(--amber)" : "var(--down)";
    $("#netv").textContent = net === 0 ? "net: flat" : `net: ${net > 0 ? "long" : "short"} ${Math.abs(net).toLocaleString("en-US")}`;
    chart($("#chart"), [{ values: path.slice(0, t + 1), color: "#ffb547", width: 2.2 }], {
      xMax: DAYS, height: 230, fmt: (v) => `$${v.toFixed(0)}`, min: 92,
      hlines: [{ y: K, label: "strike", color: "#8d8a83" }],
    });
  }

  function setHedge(h) {
    if (done) return;
    h = Math.max(-500, Math.min(1500, Math.round(h)));
    costs += Math.abs(h - hedge) * COST;
    hedge = h;
    render();
  }

  function nextDay() {
    if (done) return;
    const dS = path[t + 1] - path[t];
    hedgePnl += hedge * dS;
    hist.push(hedge);
    t += 1;
    render();
    flash($("#pnl").parentElement, mtm() >= 0);
    if (t >= DAYS) finish();
  }

  // The comparison hedgers trade the same path with the same cost.
  const autoHedge = () => {
    let h = 0, pnl = 0, c = 0;
    for (let k = 0; k < DAYS; k++) {
      const target = Math.round(N * call(path[k], tauAt(k)).delta);
      c += Math.abs(target - h) * COST; h = target;
      pnl += h * (path[k + 1] - path[k]);
    }
    return premium - N * Math.max(path[DAYS] - K, 0) + pnl - c;
  };
  const noHedge = () => premium - N * Math.max(path[DAYS] - K, 0);

  function finish() {
    done = true;
    ["minus", "plus", "match", "next"].forEach((id) => { $(`#${id}`).disabled = true; });
    const final = mtm(), err = Math.abs(final);
    const rec = Kit.best(SLUG, Math.round(err), false);
    $("#best").textContent = money(rec.best);
    const ST = path[DAYS], payoff = N * Math.max(ST - K, 0);
    const auto = autoHedge(), naked = noHedge();
    const res = $("#result");
    res.innerHTML = `
      <h2>${err <= Math.abs(auto) + 50 ? "Hedged like a desk" : err < Math.abs(naked) ? "You cut the risk" : "The calls got you"}</h2>
      <p class="g-score">Your P&amp;L at expiry<b>${signedMoney(final)}</b>Score: ${money(err)} away from zero (lower is better). ${rec.isNew ? "A new best on this device." : `Best on this device: ${money(rec.best)}.`}</p>
      <p>The stock finished at ${money(ST, 2)}, so the calls ${payoff > 0 ? `cost ${money(payoff)} to settle` : "expired worthless"}. You took in ${money(premium)} of premium and paid ${money(costs)} in trading costs.</p>
      <table><thead><tr><th>Same prices, hedged by</th><th class="num">P&amp;L</th></tr></thead><tbody>
        <tr><td>You</td><td class="num">${signedMoney(final)}</td></tr>
        <tr><td>Matching delta every day</td><td class="num">${signedMoney(auto)}</td></tr>
        <tr><td>Not hedging at all</td><td class="num">${signedMoney(naked)}</td></tr>
      </tbody></table>
      <div class="g-learn">
        <h3>What this is about</h3>
        <p>An option's delta is how many shares it behaves like right now. Holding that many shares cancels the first-order risk, so an option seller who matches delta every day ends near zero: the premium pays for the hedging. The delta keeps moving, though (that is gamma), fastest when the price sits near the strike close to expiry, so the hedge has to be redone as the price moves, and each change costs money.</p>
        <p>Matching delta once a day still leaves an error: what's left comes from moves between rebalances and from how much the stock actually moved compared with the 35% volatility priced into the premium. Not hedging is a bet on where the stock ends up.</p>
      </div>
      <button class="g-key g-key--go" id="again">Play again</button>`;
    res.classList.add("is-on");
    $("#again").addEventListener("click", () => { start(); window.scrollTo({ top: 0 }); });
    res.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }

  $("#minus").addEventListener("click", () => setHedge(hedge - 100));
  $("#plus").addEventListener("click", () => setHedge(hedge + 100));
  $("#match").addEventListener("click", () => setHedge(N * call(path[t], tauAt(t)).delta));
  $("#next").addEventListener("click", nextDay);
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea")) return;
    if (e.key === "-" || e.key === "_") { e.preventDefault(); setHedge(hedge - 100); }
    else if (e.key === "+" || e.key === "=") { e.preventDefault(); setHedge(hedge + 100); }
    else if (e.key.toLowerCase() === "d") { e.preventDefault(); $("#match").click(); }
    else if (e.key === "Enter" && !e.target.closest("button")) { e.preventDefault(); nextDay(); }
  });
  start();
})();

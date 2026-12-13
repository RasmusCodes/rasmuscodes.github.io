// Kelly's Coin: size 100 even-money bets on a biased coin.
(() => {
  "use strict";
  const { $, money, chart, flash } = Kit;
  const SLUG = "kelly-coin", FLIPS = 100, START = 1000, RUIN = 1;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let p, flips, i, bank, path, fracs, done;
  const best0 = Kit.peekBest(SLUG);
  if (best0 !== null) $("#best").textContent = money(best0);

  function start() {
    p = [0.55, 0.6, 0.6, 0.65][Math.floor(Math.random() * 4)];
    flips = Array.from({ length: FLIPS }, () => Math.random() < p);
    i = 0; bank = START; path = [START]; fracs = []; done = false;
    $("#p").textContent = `${Math.round(p * 100)}%`;
    $("#coin").textContent = "?"; $("#coin").className = "coin";
    $("#last").textContent = "Set your bet and flip.";
    $("#result").classList.remove("is-on");
    $("#flip1").disabled = false; $("#flip10").disabled = false;
    render();
  }

  const frac = () => Number($("#frac").value) / 100;

  function render() {
    $("#bank").textContent = money(bank, bank < 100 ? 2 : 0);
    $("#flipn").textContent = i;
    $("#flips-left").textContent = `${FLIPS - i} flips left`;
    $("#fracv").textContent = `${$("#frac").value}%`;
    $("#stake").textContent = money(bank * frac(), bank * frac() < 100 ? 2 : 0);
    chart($("#chart"), [{ values: path, color: "#ffb547", width: 2.2 }], {
      log: true, xMax: FLIPS, height: 240, min: 1, fmt: (v) => (v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${v < 10 ? v.toFixed(1) : Math.round(v)}`),
      hlines: [{ y: START, label: "start", color: "#5a4119" }],
    });
  }

  function flipOnce() {
    if (done) return false;
    const f = frac(), stake = bank * f, heads = flips[i];
    fracs.push(f);
    bank = heads ? bank + stake : bank - stake;
    i += 1;
    path.push(Math.max(bank, 0.01));
    const coin = $("#coin");
    coin.textContent = heads ? "H" : "T";
    coin.className = `coin ${heads ? "is-heads" : "is-tails"}`;
    if (!reduced) { void coin.offsetWidth; coin.classList.add("is-flip"); }
    $("#last").textContent = `${heads ? "Heads" : "Tails"}: you ${heads ? "won" : "lost"} ${money(stake, stake < 100 ? 2 : 0)}.`;
    flash($("#bank"), heads);
    if (bank < RUIN || i >= FLIPS) { finish(); return false; }
    return true;
  }

  async function flipMany(n) {
    $("#flip1").disabled = true; $("#flip10").disabled = true;
    for (let k = 0; k < n; k++) {
      if (!flipOnce()) break;
      render();
      if (!reduced) await new Promise((r) => setTimeout(r, 70));
    }
    render();
    if (!done) { $("#flip1").disabled = false; $("#flip10").disabled = false; }
  }

  // The same flips, bet at a fixed fraction.
  const ghost = (f) => {
    let b = START;
    for (const h of flips.slice(0, FLIPS)) { b = h ? b * (1 + f) : b * (1 - f); }
    return b;
  };
  const growth = (f) => (f >= 1 ? -Infinity : p * Math.log(1 + f) + (1 - p) * Math.log(1 - f));

  function finish() {
    done = true;
    $("#flip1").disabled = true; $("#flip10").disabled = true;
    const ruined = bank < RUIN;
    const score = ruined ? 0 : Math.round(bank);
    const rec = Kit.best(SLUG, score, true);
    $("#best").textContent = money(rec.best);
    const kelly = 2 * p - 1;
    const avg = fracs.reduce((a, b) => a + b, 0) / Math.max(fracs.length, 1);
    const rows = [["You (average bet " + Math.round(avg * 100) + "%)", ruined ? 0 : bank],
      [`Kelly, ${Math.round(kelly * 100)}% every time`, ghost(kelly)],
      [`Half Kelly, ${Math.round(kelly * 50)}%`, ghost(kelly / 2)],
      [`Double Kelly, ${Math.round(kelly * 200)}%`, ghost(kelly * 2)]]
      .map(([k, v]) => `<tr><td>${k}</td><td class="num">${money(v, v < 100 ? 2 : 0)}</td></tr>`).join("");
    const fs = Array.from({ length: 101 }, (_, k) => k / 100);
    const res = $("#result");
    res.innerHTML = `
      <h2>${ruined ? "Busted" : bank > START ? "You grew the bankroll" : "You finished down"}</h2>
      <p class="g-score">Final bankroll<b>${ruined ? "$0" : money(bank)}</b>${rec.isNew && !ruined ? "A new best on this device." : rec.best !== null ? `Best on this device: ${money(rec.best)}.` : ""}</p>
      <p>The coin came up heads ${flips.filter(Boolean).length} times in 100. The same flips, bet at a fixed share every time:</p>
      <table><tbody>${rows}</tbody></table>
      <svg class="g-chart" id="gchart" role="img" aria-label="Expected growth per flip for each bet size"></svg>
      <div class="g-learn">
        <h3>What this is about</h3>
        <p>With a ${Math.round(p * 100)}% coin at even money, the bet that grows money fastest over many flips is the Kelly fraction, 2p − 1 = ${Math.round(kelly * 100)}% of the bankroll. The chart shows the expected growth per flip for every bet size: it peaks at Kelly, falls to about zero at twice Kelly, and is negative beyond, even though every single bet has a positive expected value. Betting too much loses money in the long run because losses compound against a smaller base.</p>
        <p>Half Kelly gives up a quarter of the growth for much smaller swings, which is why many traders size below Kelly when they aren't sure of their edge.</p>
      </div>
      <button class="g-key g-key--go" id="again">Play again</button>`;
    res.classList.add("is-on");
    chart($("#gchart"), [{ values: fs.map((f) => Math.max(growth(f) * 100, -6)), color: "#0b3a6b", width: 2.5 }], {
      height: 200, xMax: 100, fmt: (v) => `${v.toFixed(1)}%`, xLabel: "bet size, 0 to 100% of bankroll",
      hlines: [{ y: 0, color: "#8d8a83" }, { y: growth(Math.min(avg, 0.99)) * 100, label: "your average bet", color: "#b42318" }],
    });
    $("#again").addEventListener("click", () => { start(); window.scrollTo({ top: 0 }); });
    res.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }

  $("#frac").addEventListener("input", render);
  $("#flip1").addEventListener("click", () => flipMany(1));
  $("#flip10").addEventListener("click", () => flipMany(10));
  document.addEventListener("keydown", (e) => {
    if (e.key === " " && !e.target.closest("button, input")) { e.preventDefault(); flipMany(1); }
  });
  start();
})();

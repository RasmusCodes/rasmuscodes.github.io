// Harvest: four crops, hidden harvest sizes, three bot traders. Scarce crops settle high.
(() => {
  "use strict";
  const { $, money, signedMoney, cls, flash } = Kit;
  const SLUG = "harvest", ROUNDS = 3, LOTS = 10, TICK = 250;
  const SECONDS = Math.min(300, Math.max(5, Number(new URLSearchParams(location.search).get("seconds")) || 90)); // ?seconds= for testing
  const CROPS = ["Wheat", "Corn", "Soy", "Cocoa"];
  const SUPPLY = [6, 9, 11, 14];
  const PRICE = { 6: 14, 9: 9, 11: 5, 14: 1 };
  const MAXP = 20;
  // trust: how far a trader moves toward the market's price as the bell nears; noise: a fixed misreading per crop.
  const BOTS = [
    { name: "Broker", half: 1, edge: 1, trust: 0.8, noise: 0.3, pace: 0.55 },
    { name: "Miller", half: 2, edge: 2, trust: 0.6, noise: 0.6, pace: 0.4 },
    { name: "Spec", half: 1, edge: 0.5, trust: 0.25, noise: 1.8, pace: 0.65 },
  ];
  const NAMES = ["You"].concat(BOTS.map((b) => b.name));
  const P = NAMES.length;

  const PERMS = (() => {
    const out = [];
    const rec = (a, rest) => { if (!rest.length) out.push(a); rest.forEach((x, i) => rec(a.concat(x), rest.filter((_, j) => j !== i))); };
    rec([], [0, 1, 2, 3]);
    return out;
  })();
  const choose = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };

  // Exact chances of each assignment of harvest sizes to crops, given only the lots dealt to one trader.
  function posterior(dealt) {
    const w = PERMS.map((p) => dealt.reduce((acc, h, c) => acc * choose(SUPPLY[p[c]], h), 1));
    const s = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / s);
  }
  function sizeOdds(dealt) {
    const post = posterior(dealt);
    return CROPS.map((_, c) => SUPPLY.map((__, k) => PERMS.reduce((acc, p, i) => acc + (p[c] === k ? post[i] : 0), 0)));
  }
  const worth = (odds) => odds.map((row) => row.reduce((acc, pr, k) => acc + pr * PRICE[SUPPLY[k]], 0));

  const S = {
    round: 0, phase: "ready", truth: null, dealt: [], hands: [], cash: [], books: [], last: [], tape: [], seq: 0,
    left: SECONDS, timer: null, banked: 0, perRound: [], bias: [], ev: [], mine: [], trades: 0,
  };

  const best0 = Kit.peekBest(SLUG);
  if (best0 !== null) $("#best").textContent = signedMoney(best0);
  const fmtClock = (s) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ------------------------------------------------------------------ dealing
  function deal() {
    S.truth = PERMS[Math.floor(Math.random() * PERMS.length)];
    const deck = [];
    CROPS.forEach((_, c) => { for (let k = 0; k < SUPPLY[S.truth[c]]; k++) deck.push(c); });
    shuffle(deck);
    S.dealt = NAMES.map((_, p) => CROPS.map((__, c) => deck.slice(p * LOTS, (p + 1) * LOTS).filter((x) => x === c).length));
    S.hands = S.dealt.map((h) => h.slice());
    S.cash = NAMES.map(() => 0);
    S.books = CROPS.map(() => ({ bids: [], offers: [] }));
    S.last = CROPS.map(() => null);
    S.tape = []; S.trades = 0;
    S.ev = S.dealt.map((h) => worth(sizeOdds(h)));
    S.bias = BOTS.map((b) => CROPS.map(() => Kit.normal() * b.noise));
    S.left = SECONDS;
    const ev = S.ev[0];
    S.mine = CROPS.map((_, c) => ({ bid: Math.max(0, Math.floor(ev[c] - 1)), offer: Math.min(MAXP, Math.ceil(ev[c] + 1)) }));
  }

  // ------------------------------------------------------------------ the book
  const others = (list, p) => list.filter((o) => o.p !== p);
  function bestBid(c, exclude = -1) {
    let b = null;
    for (const o of others(S.books[c].bids, exclude)) if (!b || o.price > b.price || (o.price === b.price && o.t < b.t)) b = o;
    return b;
  }
  function bestOffer(c, exclude = -1) {
    let b = null;
    for (const o of others(S.books[c].offers, exclude)) if (!b || o.price < b.price || (o.price === b.price && o.t < b.t)) b = o;
    return b;
  }
  const own = (c, side, p) => S.books[c][side].find((o) => o.p === p) || null;
  const pull = (c, side, p) => { S.books[c][side] = S.books[c][side].filter((o) => o.p !== p); };

  function trade(c, buyer, seller, price) {
    S.hands[buyer][c] += 1; S.hands[seller][c] -= 1;
    S.cash[buyer] -= price; S.cash[seller] += price;
    S.last[c] = price; S.trades += 1;
    if (S.hands[seller][c] < 1) pull(c, "offers", seller);
    const li = document.createElement("li");
    const who = (p) => (p === 0 ? `<span class="tag-you">you</span>` : NAMES[p]);
    li.innerHTML = `<span>${fmtClock(S.left)}</span><span>${buyer === 0 ? "You buy" : `${NAMES[buyer]} buys`} ${CROPS[c]} from ${who(seller)}</span><span>${money(price)}</span>`;
    $("#tape").prepend(li);
    while ($("#tape").children.length > 60) $("#tape").lastChild.remove();
    if (buyer === 0 || seller === 0) flash(document.querySelector(`.pit-row[data-c="${c}"]`), buyer === 0);
  }
  function postBid(p, c, price) {
    price = Math.max(0, Math.min(MAXP, Math.round(price)));
    pull(c, "bids", p);
    const off = bestOffer(c, p);
    if (off && price >= off.price) { pull(c, "offers", off.p); trade(c, p, off.p, off.price); return; }
    S.books[c].bids.push({ p, price, t: ++S.seq });
  }
  function postOffer(p, c, price) {
    price = Math.max(0, Math.min(MAXP, Math.round(price)));
    pull(c, "offers", p);
    if (S.hands[p][c] < 1) return;
    const bid = bestBid(c, p);
    if (bid && price <= bid.price) { pull(c, "bids", bid.p); trade(c, bid.p, p, bid.price); return; }
    S.books[c].offers.push({ p, price, t: ++S.seq });
  }

  // ------------------------------------------------------------------ the traders
  function estimate(b, c) {
    const p = b + 1, bot = BOTS[b];
    const bb = bestBid(c, p), bo = bestOffer(c, p);
    let mkt = null;
    if (bb && bo) mkt = (bb.price + bo.price) / 2;
    else if (S.last[c] !== null) mkt = S.last[c];
    const elapsed = 1 - S.left / SECONDS;
    const w = mkt === null ? 0 : (0.15 + 0.45 * elapsed) * bot.trust;
    return (1 - w) * S.ev[p][c] + w * mkt + S.bias[b][c];
  }
  function botAct(b) {
    const p = b + 1, bot = BOTS[b];
    const c = Math.floor(Math.random() * CROPS.length);
    const est = estimate(b, c);
    const off = bestOffer(c, p), bid = bestBid(c, p);
    if (off && off.price <= est - bot.edge) { pull(c, "offers", off.p); pull(c, "bids", p); trade(c, p, off.p, off.price); return; }
    if (bid && bid.price >= est + bot.edge && S.hands[p][c] > 0) { pull(c, "bids", bid.p); pull(c, "offers", p); trade(c, bid.p, p, bid.price); return; }
    const jitter = Math.random() < 0.5 ? 0 : (Math.random() < 0.5 ? -1 : 1) * 0.5;
    postBid(p, c, Math.floor(est - bot.half + jitter));
    if (S.hands[p][c] > 0) postOffer(p, c, Math.ceil(est + bot.half + jitter));
  }

  // ------------------------------------------------------------------ the clock
  function open() {
    if (S.phase !== "ready") return;
    S.phase = "open";
    $("#open").hidden = true;
    $("#pit-wait").textContent = "The pit is open. Sell at the best bid, buy at the best offer, or post your own prices and let the traders come to you.";
    // Each trader opens with a quote in every crop.
    BOTS.forEach((_, b) => CROPS.forEach((__, c) => {
      const est = estimate(b, c), p = b + 1;
      postBid(p, c, Math.floor(est - BOTS[b].half));
      if (S.hands[p][c] > 0) postOffer(p, c, Math.ceil(est + BOTS[b].half));
    }));
    let lastT = performance.now();
    S.timer = setInterval(() => {
      const now = performance.now();
      S.left -= (now - lastT) / 1000;
      lastT = now;
      BOTS.forEach((bot, b) => { if (Math.random() < bot.pace * (TICK / 1000)) botAct(b); });
      if (S.left <= 0) { settle(); return; }
      update();
    }, TICK);
    update();
  }

  function settle() {
    clearInterval(S.timer);
    S.phase = "settled";
    S.left = 0;
    const price = CROPS.map((_, c) => PRICE[SUPPLY[S.truth[c]]]);
    const value = (h) => h.reduce((acc, n, c) => acc + n * price[c], 0);
    const pnl = NAMES.map((_, p) => S.cash[p] + value(S.hands[p]) - value(S.dealt[p]));
    S.perRound.push(pnl);
    S.banked += pnl[0];
    S.books = CROPS.map(() => ({ bids: [], offers: [] }));
    update();
    const rows = NAMES.map((n, p) => `<tr><td>${p === 0 ? `<span class="tag-you">You</span>` : n}</td><td class="num">${money(value(S.dealt[p]))}</td><td class="num">${money(S.cash[p] + value(S.hands[p]))}</td><td class="num ${cls(pnl[p])}">${signedMoney(pnl[p])}</td></tr>`).join("");
    const sizes = CROPS.map((n, c) => `${n} ${SUPPLY[S.truth[c]]} lots, ${money(price[c])}`).join("; ");
    $("#settle").innerHTML = `<p class="note">The bell. Harvests: <b>${sizes}</b>.</p>
      <table><thead><tr><th>Trader</th><th class="num">Dealt lots worth</th><th class="num">Ended with</th><th class="num">Trading added</th></tr></thead><tbody>${rows}</tbody></table>`;
    flash($("#banked").parentElement, pnl[0] >= 0);
    $("#pit-wait").textContent = "The pit is closed.";
    if (S.round + 1 < ROUNDS) {
      $("#next").hidden = false;
      $("#next").focus({ preventScroll: true });
    } else {
      finish();
    }
  }

  function nextHarvest() {
    S.round += 1;
    newRound();
  }

  function newRound() {
    deal();
    S.phase = "ready";
    $("#rn").textContent = S.round + 1;
    $("#tape").innerHTML = "";
    $("#settle").innerHTML = "";
    $("#next").hidden = true;
    $("#open").hidden = false;
    $("#pit-wait").textContent = "Look at your lots below, then open the pit. Prices are whole dollars, one lot per order.";
    buildPit();
    update();
  }

  // ------------------------------------------------------------------ drawing
  function buildPit() {
    $("#pit").innerHTML = CROPS.map((n, c) => `
      <div class="pit-row" data-c="${c}">
        <div class="pit-crop"><b>${n}</b><span>you hold <b data-hold></b></span><span>last trade <b data-last>none</b></span></div>
        <div class="pit-q is-bid"><span class="lab">Best bid</span><b data-bid>none</b><small data-bidwho></small></div>
        <div class="pit-q is-off"><span class="lab">Best offer</span><b data-off>none</b><small data-offwho></small></div>
        <div class="pit-take">
          <button class="g-key g-key--sm" data-sell>Sell</button>
          <button class="g-key g-key--sm g-key--go" data-buy>Buy</button>
        </div>
        <div class="mine" data-side="bids"><span class="lab">Your bid</span><button class="g-key g-key--sm g-key--dark" data-step="-1" aria-label="Lower your ${n} bid">−</button><output data-price></output><button class="g-key g-key--sm g-key--dark" data-step="1" aria-label="Raise your ${n} bid">+</button><button class="g-key g-key--sm g-key--dark" data-post>Post</button></div>
        <div class="mine" data-side="offers"><span class="lab">Your offer</span><button class="g-key g-key--sm g-key--dark" data-step="-1" aria-label="Lower your ${n} offer">−</button><output data-price></output><button class="g-key g-key--sm g-key--dark" data-step="1" aria-label="Raise your ${n} offer">+</button><button class="g-key g-key--sm g-key--dark" data-post>Post</button></div>
      </div>`).join("");
    document.querySelectorAll(".pit-row").forEach((row) => {
      const c = Number(row.dataset.c);
      row.querySelector("[data-sell]").addEventListener("click", () => {
        if (S.phase !== "open" || S.hands[0][c] < 1) return;
        const bid = bestBid(c, 0);
        if (!bid) return;
        pull(c, "bids", bid.p); trade(c, bid.p, 0, bid.price); update();
      });
      row.querySelector("[data-buy]").addEventListener("click", () => {
        if (S.phase !== "open") return;
        const off = bestOffer(c, 0);
        if (!off) return;
        pull(c, "offers", off.p); trade(c, 0, off.p, off.price); update();
      });
      row.querySelectorAll(".mine").forEach((box) => {
        const side = box.dataset.side, key = side === "bids" ? "bid" : "offer";
        box.querySelectorAll("[data-step]").forEach((btn) => btn.addEventListener("click", () => {
          S.mine[c][key] = Math.max(0, Math.min(MAXP, S.mine[c][key] + Number(btn.dataset.step)));
          if (S.phase === "open" && own(c, side, 0)) (side === "bids" ? postBid : postOffer)(0, c, S.mine[c][key]);
          update();
        }));
        box.querySelector("[data-post]").addEventListener("click", () => {
          if (S.phase !== "open") return;
          if (own(c, side, 0)) pull(c, side, 0);
          else (side === "bids" ? postBid : postOffer)(0, c, S.mine[c][key]);
          update();
        });
      });
    });
  }

  function update() {
    const live = S.phase === "open";
    $("#clock").textContent = fmtClock(S.left);
    $("#clock-top").textContent = fmtClock(S.left);
    $("#cash-note").textContent = `Cash ${money(S.cash[0])}`;
    $("#banked").textContent = signedMoney(S.banked);
    $("#banked").className = cls(S.banked);
    $("#trades").textContent = `${S.trades} trade${S.trades === 1 ? "" : "s"}`;
    document.querySelectorAll(".pit-row").forEach((row) => {
      const c = Number(row.dataset.c);
      const bid = bestBid(c, 0), off = bestOffer(c, 0);
      row.querySelector("[data-hold]").textContent = S.hands[0][c];
      row.querySelector("[data-bid]").textContent = bid ? money(bid.price) : "none";
      row.querySelector("[data-bidwho]").textContent = bid ? NAMES[bid.p] : "";
      row.querySelector("[data-off]").textContent = off ? money(off.price) : "none";
      row.querySelector("[data-offwho]").textContent = off ? NAMES[off.p] : "";
      row.querySelector("[data-last]").textContent = S.last[c] === null ? "none" : money(S.last[c]);
      const sell = row.querySelector("[data-sell]"), buy = row.querySelector("[data-buy]");
      sell.disabled = !live || !bid || S.hands[0][c] < 1;
      sell.textContent = bid ? `Sell at ${money(bid.price)}` : "Sell";
      buy.disabled = !live || !off;
      buy.textContent = off ? `Buy at ${money(off.price)}` : "Buy";
      row.querySelectorAll(".mine").forEach((box) => {
        const side = box.dataset.side, key = side === "bids" ? "bid" : "offer";
        const mineOrder = own(c, side, 0);
        box.classList.toggle("is-live", !!mineOrder);
        box.querySelector("[data-price]").textContent = money(S.mine[c][key]);
        const post = box.querySelector("[data-post]");
        post.textContent = mineOrder ? "Pull" : "Post";
        post.disabled = !live || (side === "offers" && !mineOrder && S.hands[0][c] < 1);
      });
    });
    drawOdds();
  }

  function drawOdds() {
    const show = $("#show-odds").checked;
    const odds = sizeOdds(S.dealt[0]);
    const ev = worth(odds);
    const settled = S.phase === "settled";
    document.querySelectorAll("[data-o]").forEach((th) => { th.hidden = !show; });
    $("#odds").innerHTML = CROPS.map((n, c) => {
      const cells = show ? odds[c].map((pr, k) => `<td class="num${settled && S.truth[c] === k ? " is-truth" : ""}">${Math.round(pr * 100)}%</td>`).join("") + `<td class="num ev">${money(ev[c], 1)}</td>` : "";
      return `<tr><td>${n}</td><td class="num">${S.dealt[0][c]}</td>${cells}</tr>`;
    }).join("");
    $("#odds-note").hidden = !show;
  }
  $("#show-odds").addEventListener("change", drawOdds);
  $("#open").addEventListener("click", open);
  $("#next").addEventListener("click", nextHarvest);

  // ------------------------------------------------------------------ the end
  function finish() {
    const rec = Kit.best(SLUG, S.banked, true);
    $("#best").textContent = signedMoney(rec.best);
    const totals = NAMES.map((_, p) => S.perRound.reduce((a, r) => a + r[p], 0));
    const rows = NAMES.map((n, p) => `<tr><td>${n}</td>${S.perRound.map((r) => `<td class="num">${signedMoney(r[p])}</td>`).join("")}<td class="num"><b>${signedMoney(totals[p])}</b></td></tr>`).join("");
    const res = $("#result");
    res.innerHTML = `
      <h2>${S.banked > 0 ? "Trading added to your harvests" : S.banked === 0 ? "You broke even on your trades" : "The pit took some of your harvests"}</h2>
      <p class="g-score">What trading added<b>${signedMoney(S.banked)}</b>${rec.isNew ? "A new best on this device." : `Best on this device: ${signedMoney(rec.best)}.`}</p>
      <table><thead><tr><th>Trader</th>${S.perRound.map((_, i) => `<th class="num">Harvest ${i + 1}</th>`).join("")}<th class="num">Total</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="g-learn">
        <h3>What this is about</h3>
        <p>Your ten lots are a sample from the forty. Holding many lots of a crop makes a big harvest of it more likely, so that crop is probably cheap; holding none makes a short harvest likelier. The odds table is that calculation done exactly over the 24 ways the four harvest sizes can fall.</p>
        <p>The other traders do the same with their own lots and move toward the market's price as the bell nears, so prices carry everyone's information. Spec misreads each crop by a fixed amount and trades on it, Miller quotes wide and waits, and Broker trusts the market most. Every lot settles at a price set by the harvests, so trading is zero-sum: what you add, someone else gave up.</p>
        <p>The idea comes from the card-trading game my <a href="/projects/figgie-bot/">Figgie bot</a> plays, with different rules: here every crop pays something, and scarcity sets the price.</p>
      </div>
      <button class="g-key g-key--go" id="again">Play again</button>`;
    res.classList.add("is-on");
    $("#again").addEventListener("click", () => {
      res.classList.remove("is-on");
      S.round = 0; S.banked = 0; S.perRound = [];
      newRound();
      window.scrollTo({ top: 0 });
    });
    res.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  newRound();
})();

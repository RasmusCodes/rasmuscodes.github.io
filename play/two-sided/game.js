// Two-Sided: make a market in the sum of three hidden dice.
(() => {
  "use strict";
  const { $, money, signedMoney, cls, flash } = Kit;
  const SLUG = "two-sided", HANDS = 5, ROUNDS = 3, POINT = 100;
  const MIN_W = 1, MAX_W = 4;

  const state = {
    hand: 0, round: 0, dice: [], bid: 9, ask: 12, pos: 0, cash: 0, total: 0,
    handLog: [], trades: [], busy: false,
  };

  const roll = () => 1 + Math.floor(Math.random() * 6);
  const revealedSum = () => state.dice.slice(0, state.round).reduce((a, b) => a + b, 0);
  const hidden = () => ROUNDS - state.round;
  const flowChance = (w) => Math.max(0, Math.min(1, 1.25 - 0.25 * w));

  const best0 = Kit.peekBest(SLUG);
  if (best0 !== null) $("#best").textContent = signedMoney(best0);

  function newHand() {
    state.dice = [roll(), roll(), roll()];
    state.round = 0; state.pos = 0; state.cash = 0; state.trades = [];
    $("#hand").textContent = state.hand + 1;
    $("#hand-label").textContent = `Hand ${state.hand + 1}`;
    $("#tape").innerHTML = "";
    $("#next").hidden = true;
    $("#go").hidden = false;
    renderDice();
    renderBook();
    renderRound();
  }

  function renderDice(newIndex = -1) {
    for (let i = 0; i < 3; i++) {
      const el = $(`#d${i}`);
      const shown = i < state.round;
      el.textContent = shown ? state.dice[i] : "?";
      el.classList.toggle("is-hidden", !shown);
      el.setAttribute("aria-label", shown ? `Die shows ${state.dice[i]}` : "Hidden die");
      el.classList.toggle("is-new", i === newIndex);
    }
    const shownVals = state.dice.slice(0, state.round);
    $("#known").innerHTML = shownVals.length
      ? `Turned over: <b>${shownVals.join(" + ")} = ${revealedSum()}</b>. Hidden: <b>${hidden()} ${hidden() === 1 ? "die" : "dice"}</b>.`
      : `Turned over: none. Hidden: <b>3 dice</b>.`;
  }

  function renderQuote() {
    $("#bid").textContent = state.bid.toFixed(1);
    $("#ask").textContent = state.ask.toFixed(1);
    $("#width").textContent = (state.ask - state.bid).toFixed(1);
  }
  function renderRound() { $("#round").textContent = Math.min(state.round + 1, ROUNDS); }
  function renderBook() {
    const pos = state.pos;
    $("#pos").textContent = pos === 0 ? "flat" : (pos > 0 ? `long ${pos}` : `short ${-pos}`);
    $("#cash").textContent = signedMoney(state.cash * POINT);
    $("#total").textContent = signedMoney(state.total);
    $("#total").className = cls(state.total);
  }

  function adjust(side, delta) {
    if (state.busy) return;
    let { bid, ask } = state;
    if (side === "bid") bid += delta;
    else if (side === "ask") ask += delta;
    else if (side === "width") { bid -= delta / 2; ask += delta / 2; }   // keep the centre, change the spread
    else { bid += delta; ask += delta; }                                  // move the whole quote
    const w = ask - bid;
    if (w < MIN_W - 1e-9 || w > MAX_W + 1e-9 || bid < 0 || ask > 21) return;
    state.bid = bid; state.ask = ask;
    renderQuote();
  }

  function tapeLine(who, kind, text, cls2) {
    const li = document.createElement("li");
    li.innerHTML = `<span>R${state.round + 1}</span><span><span class="${kind === "inf" ? "tag-inf" : "tag-flow"}">${who}</span> ${text}</span><span class="${cls2 || ""}"></span>`;
    $("#tape").prepend(li);
  }

  async function quote() {
    if (state.busy || state.round >= ROUNDS) return;
    state.busy = true;
    $("#go").disabled = true;
    const { bid, ask } = state, w = ask - bid;
    const traders = [
      { who: "Informed A", kind: "inf" }, { who: "Informed B", kind: "inf" },
      { who: "Flow 1", kind: "flow" }, { who: "Flow 2", kind: "flow" },
    ].sort(() => Math.random() - 0.5);
    for (const t of traders) {
      let action = "pass";
      if (t.kind === "inf") {
        const hiddenIdx = [0, 1, 2].filter((i) => i >= state.round);
        const seen = hiddenIdx[Math.floor(Math.random() * hiddenIdx.length)];
        const est = revealedSum() + state.dice[seen] + 3.5 * (hidden() - 1);
        if (est >= ask + 0.5) action = "buy"; else if (est <= bid - 0.5) action = "sell";
      } else if (Math.random() < flowChance(w)) {
        action = Math.random() < 0.5 ? "buy" : "sell";
      }
      if (action === "buy") { state.pos -= 1; state.cash += ask; state.trades.push({ kind: t.kind, side: "sold", price: ask }); }
      if (action === "sell") { state.pos += 1; state.cash -= bid; state.trades.push({ kind: t.kind, side: "bought", price: bid }); }
      tapeLine(t.who, t.kind, action === "buy" ? `buys from you at ${ask.toFixed(1)}` : action === "sell" ? `sells to you at ${bid.toFixed(1)}` : "passes");
      renderBook();
      if (action !== "pass") flash($("#pos").parentElement, action === "sell");
      await new Promise((r) => setTimeout(r, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 260));
    }
    state.round += 1;
    renderDice(state.round - 1);
    renderRound();
    state.busy = false;
    $("#go").disabled = false;
    if (state.round >= ROUNDS) settle();
  }

  function settle() {
    const S = state.dice.reduce((a, b) => a + b, 0);
    let inf = 0, flow = 0, nInf = 0, nFlow = 0;
    for (const t of state.trades) {
      const pnl = t.side === "sold" ? t.price - S : S - t.price;
      if (t.kind === "inf") { inf += pnl; nInf += 1; } else { flow += pnl; nFlow += 1; }
    }
    const handPnl = (state.cash + state.pos * S) * POINT;
    state.total += handPnl;
    state.handLog.push({ S, handPnl, inf: inf * POINT, flow: flow * POINT, nInf, nFlow });
    const li = document.createElement("li");
    li.innerHTML = `<span>Settle</span><span>Sum ${S}. Hand P&amp;L</span><span class="${cls(handPnl)}">${signedMoney(handPnl)}</span>`;
    $("#tape").prepend(li);
    renderBook();
    flash($("#total").parentElement, handPnl >= 0);
    $("#go").hidden = true;
    if (state.hand + 1 < HANDS) {
      $("#next").hidden = false;
      $("#next").focus();
    } else {
      finish();
    }
  }

  function finish() {
    const rec = Kit.best(SLUG, state.total, true);
    $("#best").textContent = signedMoney(rec.best);
    const sum = (k) => state.handLog.reduce((a, h) => a + h[k], 0);
    const rows = state.handLog.map((h, i) => `<tr><td>Hand ${i + 1}</td><td class="num">${h.S}</td><td class="num">${h.nInf}</td><td class="num">${h.nFlow}</td><td class="num">${signedMoney(h.handPnl)}</td></tr>`).join("");
    const res = $("#result");
    res.innerHTML = `
      <h2>${state.total > 0 ? "You made money making markets" : "The informed traders won this time"}</h2>
      <p class="g-score">Total P&amp;L<b>${signedMoney(state.total)}</b>${rec.isNew ? "A new best on this device." : `Best on this device: ${signedMoney(rec.best)}.`}</p>
      <table><thead><tr><th>Hand</th><th class="num">Sum</th><th class="num">Informed trades</th><th class="num">Flow trades</th><th class="num">P&amp;L</th></tr></thead><tbody>${rows}</tbody></table>
      <p>Informed traders made ${sum("nInf")} trades with you and you ${sum("inf") >= 0 ? "made" : "lost"} ${money(Math.abs(sum("inf")))} on them. Flow traders made ${sum("nFlow")} and you ${sum("flow") >= 0 ? "made" : "lost"} ${money(Math.abs(sum("flow")))} on them.</p>
      <div class="g-learn">
        <h3>What this is about</h3>
        <p>A market maker earns the spread from traders who trade for their own reasons (the flow) and loses to traders who know more (adverse selection). The informed traders here only hit you when your price is off by more than half a point from what they know, so a quote centred on fair value loses least to them: each hidden die is worth 3.5 on average, so fair value is what's turned over plus 3.5 per hidden die.</p>
        <p>The width is the trade-off. At a spread of 1 you get all the flow but pay for every informed trade; at 4 the informed rarely trade with you but the flow mostly stays away. With the quote centred, a spread of about 3 earns the most here.</p>
      </div>
      <button class="g-key g-key--go" id="again">Play again</button>`;
    res.classList.add("is-on");
    $("#again").addEventListener("click", restart);
    res.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function restart() {
    state.hand = 0; state.total = 0; state.handLog = []; state.bid = 9; state.ask = 12;
    $("#result").classList.remove("is-on");
    renderQuote();
    newHand();
    window.scrollTo({ top: 0 });
  }

  document.querySelectorAll("[data-adj]").forEach((b) => b.addEventListener("click", () => {
    const [side, d] = b.dataset.adj.split(",");
    adjust(side, Number(d));
  }));
  $("#go").addEventListener("click", quote);
  $("#next").addEventListener("click", () => { state.hand += 1; newHand(); $("#go").focus(); });
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea")) return;
    if (e.key === "ArrowUp") { e.preventDefault(); adjust("both", 0.5); }
    else if (e.key === "ArrowDown") { e.preventDefault(); adjust("both", -0.5); }
    else if (e.key === "ArrowRight") { e.preventDefault(); adjust("width", 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); adjust("width", -1); }
    else if (e.key === "Enter" && !e.target.closest("button")) {
      e.preventDefault();
      if (!$("#go").hidden) quote(); else if (!$("#next").hidden) $("#next").click();
    }
  });

  renderQuote();
  newHand();
})();

// Matching engine sandbox: drives engine.js (the port of crates/lob) from a small order form
// and replays scenarios from crates/lob/tests/scenarios.rs. Traders A-D are owners 1-4.
(() => {
  "use strict";
  const { $ } = Kit;
  const E = window.HftEngine;
  const BUY = E.BUY, SELL = E.SELL;
  // The scenario tests' instrument (tests/common/mod.rs spec()): tick 1, lot 1, reference 100.
  const SPEC = { tick_size: 1, lot_size: 1, min_price: 1, max_price: 100000, max_order_qty: 1000000, reference_price: 100 };
  const NAME = { 1: "A", 2: "B", 3: "C", 4: "D" };
  const PHASE = { Continuous: "continuous", Auction: "call auction", Halted: "halted", Closed: "closed" };
  const PHASE_IN = { Continuous: "in continuous trading", Auction: "in a call auction", Halted: "halted", Closed: "closed" };
  const TIF = { Gtc: "GTC", Ioc: "IOC", Fok: "fill or kill" };
  const STP = { CancelResting: "cancel resting", CancelAggressor: "cancel incoming", CancelBoth: "cancel both" };
  const REJECT = {
    MarketClosed: "the market is closed", TradingHalted: "trading is halted", InvalidQty: "quantity must be positive",
    LotSize: "not a whole number of lots", MaxQty: "above the largest order size (1,000,000)", TickSize: "price not on the tick grid",
    PriceBounds: "price outside 1 to 100,000", TifNotAllowedInPhase: "a call auction takes only good-till-cancelled orders",
    InvalidPostOnly: "post-only needs a good-till-cancelled limit order, outside a call auction",
    PostOnlyWouldCross: "post-only, but it would trade on arrival", UnknownOrder: "no such live order (filled, cancelled or never sent)",
    NotOwner: "not this trader's order", MarketOrderNotModifiable: "market orders cannot be modified",
  };
  const CANCEL = {
    Requested: "cancelled", MassCancel: "cancelled by cancel-all", IocRemainder: "unfilled rest cancelled",
    FokUnfilled: "killed: not enough to fill it all", SelfTrade: "cancelled by self-trade prevention",
    ModifiedBelowFilled: "done: new total at or below what has filled", AuctionMarketRemainder: "market order left over after the uncross, cancelled",
  };

  const lim = (owner, side, price, qty, extra) => Object.assign({ t: "New", owner, tag: 0, side, price, qty, tif: "Gtc", post_only: false, stp: "None" }, extra || {});
  const mkt = (owner, side, qty, extra) => lim(owner, side, null, qty, Object.assign({ tif: "Ioc" }, extra || {}));

  // Scenarios from crates/lob/tests/scenarios.rs: the same commands and owners, and the trades
  // [price, qty, buy order, sell order] and book the test asserts.
  const SCENARIOS = [
    {
      name: "Price first, then time", test: "price_priority_then_time_priority",
      text: "A offers 5 at 101, then B and C each offer 5 at 100, B first. D bids for 12 at 101.",
      setup: [lim(1, SELL, 101, 5), lim(2, SELL, 100, 5), lim(3, SELL, 100, 5)],
      steps: [lim(4, BUY, 101, 12)],
      expect: { trades: [[100, 5, 4, 2], [100, 5, 4, 3], [101, 2, 4, 1]], ask: [101, 3] },
      done: "D buys B's 5 and C's 5 at 100 (B was first), then 2 of A's at 101, each at the resting order's price.",
    },
    {
      name: "Sweep two levels, rest the remainder", test: "sweep_levels_then_rest_the_remainder",
      text: "A offers 3 each at 100, 101 and 103. B bids for 10 at 102.",
      setup: [lim(1, SELL, 100, 3), lim(1, SELL, 101, 3), lim(1, SELL, 103, 3)],
      steps: [lim(2, BUY, 102, 10)],
      expect: { trades: [[100, 3, 4, 1], [101, 3, 4, 2]], bid: [102, 4], ask: [103, 3] },
      done: "B buys 3 at 100 and 3 at 101; 103 is above its limit, so the other 4 rest as the new best bid at 102.",
    },
    {
      name: "Market order: fill, cancel the rest", test: "market_order_sweeps_the_book_and_cancels_the_rest",
      text: "A offers 2 at 100 and 3 at 105. B sends a market buy for 10.",
      setup: [lim(1, SELL, 100, 2), lim(1, SELL, 105, 3)],
      steps: [mkt(2, BUY, 10)],
      expect: { trades: [[100, 2, 3, 1], [105, 3, 3, 2]], live: 0 },
      done: "B takes all 5 on offer; the other 5 are cancelled, because a market order never rests in continuous trading.",
    },
    {
      name: "Fill or kill, one short", test: "fok_short_by_one_lot_is_killed_without_side_effects",
      text: "9 are offered at 101 or better (4 at 100, 5 at 101), more at 102. B sends a fill-or-kill buy for 10 at 101.",
      setup: [lim(1, SELL, 100, 4), lim(3, SELL, 101, 5), lim(1, SELL, 102, 100)],
      steps: [lim(2, BUY, 101, 10, { tif: "Fok" })],
      expect: { trades: [], live: 3, ask: [100, 4] },
      done: "Killed for the full 10, and nothing in the book moved.",
    },
    {
      name: "Sizing up loses the queue", test: "size_increase_loses_time_priority",
      text: "A, then B, bid 10 at 99. A raises its order to 12, then C sells 11 at market.",
      setup: [lim(1, BUY, 99, 10), lim(2, BUY, 99, 10)],
      steps: [{ t: "Modify", owner: 1, id: 1, price: 99, qty: 12 }, mkt(3, SELL, 11)],
      expect: { trades: [[99, 10, 2, 3], [99, 1, 1, 3]] },
      done: "Raising the size sent A behind B, so B fills 10 first. Cutting it instead keeps the place (size_reduction_keeps_time_priority).",
    },
    {
      name: "Self-trade prevention", test: "stp_cancel_resting_skips_own_orders_and_keeps_matching",
      text: "A, then B, offer 5 at 100. A bids 5 at 100 with self-trade prevention set to cancel resting.",
      setup: [lim(1, SELL, 100, 5), lim(2, SELL, 100, 5)],
      steps: [lim(1, BUY, 100, 5, { stp: "CancelResting" })],
      expect: { trades: [[100, 5, 3, 2]], live: 0 },
      done: "Instead of trading with itself, A's own offer is cancelled and A buys B's 5.",
    },
    {
      name: "Post-only", test: "post_only_rests_when_passive_and_is_rejected_when_marketable",
      text: "A offers 5 at 101. B sends a post-only bid at 100, then another at 101.",
      setup: [lim(1, SELL, 101, 5)],
      steps: [lim(2, BUY, 100, 5, { post_only: true }), lim(2, BUY, 101, 5, { post_only: true })],
      expect: { trades: [], bid: [100, 5], ask: [101, 5] },
      done: "The bid at 100 rests; the one at 101 would have traded on arrival, so it is rejected.",
    },
    {
      name: "Call auction between two prices", test: "uncross_can_price_strictly_between_limit_prices",
      phase: "Auction",
      text: "In a call auction orders rest without trading, so the book can cross. A bids 10 at 104, B 3 at 101; C offers 10 at 101, D 3 at 104. Then trading reopens.",
      setup: [lim(1, BUY, 104, 10), lim(2, BUY, 101, 3), lim(3, SELL, 101, 10), lim(4, SELL, 104, 3)],
      steps: [{ t: "SetPhase", phase: "Continuous" }],
      expect: { trades: [[102, 10, 1, 3]], bid: [101, 3], ask: [104, 3] },
      done: "One price for everyone: 10 trade at 102, a price nobody quoted. It maximises volume, then minimises the surplus.",
    },
    {
      name: "Free play: a book with depth", test: "spread_mid_and_depth",
      text: "Six resting orders from the engine's depth test. Send your own orders against them.",
      setup: [lim(1, BUY, 99, 10), lim(2, BUY, 99, 5), lim(1, BUY, 98, 7), lim(3, BUY, 95, 1), lim(2, SELL, 101, 4), lim(3, SELL, 102, 6)],
      steps: [],
      expect: null,
      done: "",
    },
    {
      name: "Empty book", test: null,
      text: "An empty book in continuous trading, reference price 100. Send orders with the form.",
      setup: [], steps: [], expect: null, done: "",
    },
  ];

  let eng, ts, log, selected, sc, stepAt, stepEvents;

  // ---- words ---------------------------------------------------------------------------
  function describe(c) {
    switch (c.t) {
      case "New": {
        let s = `${NAME[c.owner] || c.owner} ${c.side === BUY ? "buys" : "sells"} ${c.qty} ${c.price === null ? "at market" : "at " + c.price}`;
        const f = [TIF[c.tif]];
        if (c.post_only) f.push("post-only");
        if (c.stp !== "None") f.push("self-trade: " + STP[c.stp]);
        return s + ` (${f.join(", ")})`;
      }
      case "Cancel": return `${NAME[c.owner]} cancels #${c.id}`;
      case "Modify": return `${NAME[c.owner]} changes #${c.id} to a total of ${c.qty} at ${c.price}`;
      case "CancelAll": return `${NAME[c.owner]} cancels all its orders`;
      case "SetPhase": return c.phase === "Continuous" && eng && eng.phase === "Auction" ? "Reopen continuous trading (uncross)" : `Phase change to ${PHASE[c.phase]}`;
      default: return "?";
    }
  }
  const who = (o) => NAME[o] || String(o);
  function eventWords(e) {
    switch (e.k) {
      case "Accepted": return [`to ${who(e.owner)}`, `accepted as #${e.order_id}`];
      case "Rejected": return [`to ${who(e.owner)}`, `#${e.order_id} rejected: ${REJECT[e.reason]}`, "no"];
      case "Fill": return [`to ${who(e.owner)}`, `#${e.order_id} filled ${e.qty} at ${e.price}, ${e.liquidity === "Maker" ? "resting" : e.liquidity === "Taker" ? "incoming" : "auction"}, ${e.leaves} left`];
      case "Cancelled": return [`to ${who(e.owner)}`, `#${e.order_id}: ${e.qty} ${CANCEL[e.reason]}`];
      case "Replaced": return [`to ${who(e.owner)}`, `#${e.order_id} now ${e.qty} open at ${e.price}, ${e.priority_kept ? "keeps its place" : "back of the queue"}`];
      case "RequestRejected": return [`to ${who(e.owner)}`, `${e.request === "Cancel" ? "cancel" : "modify"} of #${e.order_id} refused: ${REJECT[e.reason]}`, "no"];
      case "BookAdd": return ["public", `add #${e.order_id}: ${e.side === BUY ? "bid" : "offer"} ${e.qty} ${e.price === null ? "at market" : "at " + e.price}`];
      case "BookUpdate": return ["public", `#${e.order_id} reduced to ${e.qty}`];
      case "BookRemove": return ["public", `remove #${e.order_id}`];
      case "Trade": return ["public", `trade ${e.qty} at ${e.price} (buy #${e.buy_order_id}, sell #${e.sell_order_id})`, "tr"];
      case "AuctionUncross": return ["public", e.price === null ? "uncross: nothing trades" : `uncross at ${e.price}, volume ${e.volume}`, "tr"];
      case "PhaseChanged": return ["public", `phase: ${PHASE[e.phase]}`];
      default: return ["", "?"];
    }
  }
  function errorWords(err) {
    if (err.k === "NonMonotonicTime") return "refused: time went backwards";
    if (err.from === err.to) return `refused, nothing changed: already ${PHASE_IN[err.to]}`;
    return "refused, nothing changed: the book is crossed or holds market orders, so it can only reopen through a call auction";
  }
  function summary(err, out) {
    if (err) return errorWords(err);
    const trades = out.filter((e) => e.k === "Trade");
    const parts = [];
    if (trades.length) parts.push(`<b>${trades.length} trade${trades.length > 1 ? "s" : ""}</b> for ${trades.reduce((a, e) => a + e.qty, 0)}`);
    const rej = out.find((e) => e.k === "Rejected" || e.k === "RequestRejected");
    if (rej) parts.push(`refused: ${REJECT[rej.reason]}`);
    const rep = out.find((e) => e.k === "Replaced");
    const back = rep && out.find((e) => e.k === "BookAdd" && e.order_id === rep.order_id);
    const rests = out.filter((e) => e.k === "BookAdd" && e !== back);
    if (rests.length) parts.push(rests.map((e) => `#${e.order_id} rests (${e.qty})`).join(", "));
    if (rep && rep.priority_kept) parts.push(`#${rep.order_id} keeps its place`);
    if (back) parts.push(`#${back.order_id} goes to the back of the queue at ${back.price} (${back.qty})`);
    const canc = out.filter((e) => e.k === "Cancelled");
    if (canc.length) parts.push(canc.map((e) => `#${e.order_id} ${CANCEL[e.reason]}`).join(", "));
    const ph = out.find((e) => e.k === "PhaseChanged");
    if (ph) parts.push(`now ${PHASE_IN[ph.phase]}`);
    return parts.length ? parts.join("; ") : "no change";
  }

  // ---- engine ----------------------------------------------------------------------------
  function reset(phase) {
    eng = new E.Engine(SPEC, phase || "Continuous");
    ts = 0; log = []; selected = null;
  }
  function run(cmd, src) {
    ts += 10; // as the test harness does (tests/common/mod.rs H::run)
    const out = [];
    const label = describe(cmd);
    const err = eng.process(ts, cmd, out);
    log.unshift({ label, src, err, out });
    if (log.length > 60) log.pop();
    $("#last").innerHTML = `Last: ${summary(err, out)}.`;
    return out;
  }

  function loadScenario(i) {
    sc = SCENARIOS[i];
    reset(sc.phase);
    for (const c of sc.setup) run(c, "setup");
    stepAt = 0; stepEvents = [];
    $("#last").textContent = sc.setup.length ? `Set up as in the test: ${eng.liveOrders()} orders resting.` : "Nothing sent yet.";
    $("#form-err").textContent = ""; $("#mod-err").textContent = "";
    render();
  }
  function step() {
    if (!sc || stepAt >= sc.steps.length) return;
    stepEvents.push(...run(sc.steps[stepAt], "scenario"));
    stepAt += 1;
    render();
    if (stepAt >= sc.steps.length) $("#step").blur();
  }
  function checkScenario() {
    const x = sc.expect;
    const got = stepEvents.filter((e) => e.k === "Trade").map((e) => [e.price, e.qty, e.buy_order_id, e.sell_order_id]);
    let ok = JSON.stringify(got) === JSON.stringify(x.trades);
    if (x.bid) ok = ok && JSON.stringify(eng.bestBid()) === JSON.stringify(x.bid);
    if (x.ask) ok = ok && JSON.stringify(eng.bestAsk()) === JSON.stringify(x.ask);
    if (x.live !== undefined) ok = ok && eng.liveOrders() === x.live;
    return ok;
  }

  // ---- rendering -------------------------------------------------------------------------
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function chip(o) {
    const ahead = eng.queueAhead(o.order_id);
    const t = `Order #${o.order_id}: ${who(o.owner)} ${o.side === BUY ? "buys" : "sells"} ${o.price === null ? "at market" : "at " + o.price}, ${o.leaves} open of ${o.order_qty}, ${o.cum_qty} filled, ${ahead} ahead in the queue`;
    return `<button type="button" class="chip${o.cum_qty ? " part" : ""}" data-id="${o.order_id}" aria-pressed="${selected === o.order_id}" title="${esc(t)}" aria-label="${esc(t)}"><b>${who(o.owner)}</b>${o.leaves}</button>`;
  }
  function renderBook() {
    const bids = eng.ladder(BUY), asks = eng.ladder(SELL);
    const byPx = new Map();
    for (const l of bids) byPx.set(l.price, { bid: l.orders, ask: [] });
    for (const l of asks) { const r = byPx.get(l.price) || { bid: [], ask: [] }; r.ask = l.orders; byPx.set(l.price, r); }
    const prices = [...byPx.keys()].sort((a, b) => b - a);
    const mb = eng.marketQueue(BUY), ms = eng.marketQueue(SELL);
    const sum = (os) => os.reduce((a, o) => a + o.leaves, 0);
    const bb = eng.bestBid(), ba = eng.bestAsk();
    const ref = eng.referencePrice;
    let html = "";
    if (mb.length || ms.length) {
      html += `<div class="row" role="group" aria-label="Market orders waiting for the uncross"><div class="q bids">${mb.map(chip).join("")}</div><div class="sz b">${mb.length ? sum(mb) : ""}</div><div class="px">mkt</div><div class="sz a">${ms.length ? sum(ms) : ""}</div><div class="q">${ms.map(chip).join("")}</div></div>`;
    }
    let sepDone = false;
    for (const p of prices) {
      const r = byPx.get(p);
      if (!sepDone && bb && ba && bb[0] < ba[0] && p <= bb[0]) {
        html += `<div class="row sep"><span>spread ${ba[0] - bb[0]}</span></div>`;
        sepDone = true;
      }
      const lab = `Price ${p}: ${r.bid.length ? "bids " + r.bid.map((o) => who(o.owner) + " " + o.leaves).join(", ") : "no bids"}; ${r.ask.length ? "offers " + r.ask.map((o) => who(o.owner) + " " + o.leaves).join(", ") : "no offers"}`;
      html += `<div class="row" role="group" aria-label="${esc(lab)}"><div class="q bids">${r.bid.map(chip).join("")}</div><div class="sz b">${r.bid.length ? sum(r.bid) : ""}</div><div class="px">${p}${p === ref ? "<small>ref</small>" : ""}</div><div class="sz a">${r.ask.length ? sum(r.ask) : ""}</div><div class="q">${r.ask.map(chip).join("")}</div></div>`;
    }
    if (!html) html = `<div class="empty">The book is empty. Send an order.</div>`;
    $("#book").innerHTML = html;
    $("#book-meta").textContent = `${PHASE[eng.phase]} · reference price ${ref}`;
    let foot = "";
    if (eng.phase === "Auction") {
      const q = eng.indicativeAuction();
      foot = q ? `If trading reopened now: <b>${q.volume} would trade at ${q.price}</b>, surplus ${q.imbalance > 0 ? q.imbalance + " to buy" : q.imbalance < 0 ? -q.imbalance + " to sell" : "0"}.` : "If trading reopened now, nothing would trade.";
    } else {
      foot = `Best bid <b>${bb ? bb[0] + " × " + bb[1] : "none"}</b> · best offer <b>${ba ? ba[0] + " × " + ba[1] : "none"}</b>`;
    }
    $("#book-foot").innerHTML = foot;
  }
  function renderLog() {
    const raw = $("#raw").checked;
    $("#log").innerHTML = log.map((b) => {
      let lines;
      if (b.err) {
        lines = raw ? `<li class="raw">${esc(E.debugResult(b.err))}</li>` : `<li class="no"><span class="seq"></span><span class="tag">engine</span><span class="txt">${esc(errorWords(b.err))}</span></li>`;
      } else if (raw) {
        lines = b.out.map((e) => `<li class="raw">${esc(E.debugEvent(e))}</li>`).join("");
      } else {
        lines = b.out.map((e) => { const [tag, txt, cls] = eventWords(e); return `<li class="${cls || ""}"><span class="seq">${e.seq}</span><span class="tag">${tag}</span><span class="txt">${esc(txt)}</span></li>`; }).join("");
      }
      return `<li><div class="cmd">${esc(b.label)}${b.src ? ` <span class="src">· ${b.src}</span>` : ""}</div><ul>${lines}</ul></li>`;
    }).join("");
  }
  function renderScenario() {
    const n = $("#sc-next");
    $("#sc-text").textContent = sc.text;
    if (!sc.steps.length) {
      n.innerHTML = "No scripted commands here: use the order form.";
      $("#step").disabled = true;
    } else if (stepAt < sc.steps.length) {
      n.innerHTML = `Next (${stepAt + 1} of ${sc.steps.length}): <b>${esc(describe(sc.steps[stepAt]))}</b>`;
      $("#step").disabled = false;
    } else {
      const ok = checkScenario();
      n.innerHTML = `${esc(sc.done)} <span class="${ok ? "ok" : "bad"}">${ok ? "Same trades and book as" : "Differs from"} the Rust test <code>${sc.test}</code>.</span>`;
      $("#step").disabled = true;
    }
  }
  function renderSelected() {
    const owner = Number(val("owner"));
    $("#cancel-all").textContent = `Cancel all of ${who(owner)}'s orders`;
    const t = $("#sel-text");
    document.querySelectorAll(".mod").forEach((el) => { el.hidden = selected === null; });
    if (selected === null) {
      t.innerHTML = "Click an order in the book to cancel or modify it. Requests come from the trader picked in the order form, so another trader's order is refused.";
      return;
    }
    const o = eng.order(selected);
    $("#modify").textContent = `Modify #${selected} as ${who(owner)}`;
    $("#cancel").textContent = `Cancel #${selected} as ${who(owner)}`;
    if (o) {
      t.innerHTML = `<b>#${o.order_id}</b>: ${who(o.owner)} ${o.side === BUY ? "buys" : "sells"} ${o.price === null ? "at market" : "at " + o.price}, ${o.leaves} open of ${o.order_qty}, ${o.cum_qty} filled. A modify sets the order's new total, filled part included.`;
    } else {
      t.innerHTML = `<b>#${selected}</b> is no longer live, so a cancel is refused as unknown: the exchange's answer to a cancel that came too late.`;
    }
  }
  function renderPhase() {
    document.querySelectorAll("[data-phase]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.phase === eng.phase)));
  }
  function render() {
    renderBook(); renderLog(); renderScenario(); renderSelected(); renderPhase(); updateSend();
  }

  // ---- order form ------------------------------------------------------------------------
  const val = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
  function formOrder() {
    const market = val("type") === "market";
    return {
      t: "New", owner: Number(val("owner")), tag: 0, side: val("side"),
      price: market ? null : Number($("#price").value), qty: Number($("#qty").value),
      tif: $("#tif").value, post_only: $("#post").checked, stp: $("#stp").value,
    };
  }
  function updateSend() {
    const o = formOrder();
    $("#price").disabled = o.price === null;
    $("#send").textContent = "Send: " + describe(o);
  }
  function wholeOk(...xs) { return xs.every((x) => x === null || (Number.isFinite(x) && Number.isInteger(x))); }

  $("#order").addEventListener("input", () => { updateSend(); renderSelected(); });
  $("#order").addEventListener("change", () => { updateSend(); renderSelected(); });
  $("#order").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const o = formOrder();
    if ((o.price !== null && $("#price").value === "") || $("#qty").value === "" || !wholeOk(o.price, o.qty)) {
      $("#form-err").textContent = "Enter whole numbers: prices are in ticks and quantities in lots.";
      return;
    }
    $("#form-err").textContent = "";
    run(o, "");
    render();
  });
  $("#book").addEventListener("click", (ev) => {
    const b = ev.target.closest(".chip");
    if (!b) return;
    const id = Number(b.dataset.id);
    selected = selected === id ? null : id;
    $("#mod-err").textContent = "";
    const o = eng.order(id);
    if (o && selected !== null) { $("#mprice").value = o.price === null ? "" : o.price; $("#mqty").value = o.order_qty; }
    render();
  });
  $("#cancel").addEventListener("click", () => { $("#mod-err").textContent = ""; run({ t: "Cancel", owner: Number(val("owner")), id: selected }, ""); render(); });
  $("#modify").addEventListener("click", () => {
    const price = Number($("#mprice").value), qty = Number($("#mqty").value);
    if ($("#mprice").value === "" || $("#mqty").value === "" || !wholeOk(price, qty)) { $("#mod-err").textContent = "Enter a whole-number price and total quantity."; return; }
    $("#mod-err").textContent = "";
    run({ t: "Modify", owner: Number(val("owner")), id: selected, price, qty }, "");
    render();
  });
  $("#cancel-all").addEventListener("click", () => { $("#mod-err").textContent = ""; run({ t: "CancelAll", owner: Number(val("owner")) }, ""); render(); });
  document.querySelectorAll("[data-phase]").forEach((b) => b.addEventListener("click", () => { run({ t: "SetPhase", phase: b.dataset.phase }, ""); render(); }));
  $("#raw").addEventListener("change", renderLog);

  // ---- scenarios -------------------------------------------------------------------------
  $("#scenario").innerHTML = SCENARIOS.map((s, i) => `<option value="${i}">${esc(s.name)}</option>`).join("");
  $("#scenario").addEventListener("change", () => loadScenario(Number($("#scenario").value)));
  $("#step").addEventListener("click", step);
  $("#restart").addEventListener("click", () => loadScenario(SCENARIOS.indexOf(sc)));

  loadScenario(0);
})();

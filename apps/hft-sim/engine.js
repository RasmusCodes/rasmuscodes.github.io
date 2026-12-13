// A line-for-line JavaScript port of hft-sim's matching engine (crates/lob/src/engine.rs,
// book.rs and auction.rs; rules in docs/MATCHING_RULES.md, R1-R11). Prices and quantities
// are integers; nothing here reads a clock or draws a random number.
// Checked against golden event streams from the Rust engine (demo-src/hft-sim in the site repo).
window.HftEngine = (() => {
  "use strict";

  const BUY = "Buy", SELL = "Sell";
  const opposite = (s) => (s === BUY ? SELL : BUY);
  const sideIdx = (s) => (s === BUY ? 0 : 1);

  // Whether an incoming order on `side` with limit `limit` can trade with a resting order at `resting`.
  const crosses = (side, limit, resting) => (side === BUY ? resting <= limit : resting >= limit);

  class Book {
    constructor() {
      this.index = new Map(); // order id -> node
      // levels[0] (buy) ascending and levels[1] (sell) descending by price: the best level of
      // either side is the last element, as in book.rs.
      this.levels = [[], []];
      this.market = [[], []]; // market orders resting in an auction call phase, in time priority
      this.nextPrio = 1;
    }
    findLevel(side, price) {
      const lv = this.levels[sideIdx(side)];
      for (let i = 0; i < lv.length; i++) if (lv[i].price === price) return i;
      return -1;
    }
    // Append a node at the back of its queue with a fresh time priority (creating the level).
    link(node) {
      node.prio = this.nextPrio++;
      if (node.isMarket) {
        this.market[sideIdx(node.side)].push(node);
      } else {
        const lv = this.levels[sideIdx(node.side)];
        let i = this.findLevel(node.side, node.price);
        if (i < 0) {
          i = 0;
          // buy ascending, sell descending
          while (i < lv.length && (node.side === BUY ? lv[i].price < node.price : lv[i].price > node.price)) i++;
          lv.splice(i, 0, { price: node.price, orders: [] });
        }
        lv[i].orders.push(node);
      }
      this.index.set(node.id, node);
    }
    // Detach a node from its queue, removing an emptied level. It stays indexed.
    unlink(node) {
      if (node.isMarket) {
        const q = this.market[sideIdx(node.side)];
        q.splice(q.indexOf(node), 1);
      } else {
        const lv = this.levels[sideIdx(node.side)];
        const i = this.findLevel(node.side, node.price);
        const l = lv[i];
        l.orders.splice(l.orders.indexOf(node), 1);
        if (l.orders.length === 0) lv.splice(i, 1);
      }
    }
    release(node) { this.index.delete(node.id); }
    best(side) {
      const lv = this.levels[sideIdx(side)];
      return lv.length ? lv[lv.length - 1] : null;
    }
  }

  const levelQty = (l) => l.orders.reduce((a, n) => a + n.leaves, 0);

  class Engine {
    constructor(spec, phase) {
      const err = validateSpec(spec);
      if (err) throw new Error("invalid instrument spec: " + err);
      this.spec = Object.assign({}, spec);
      this.phase = phase;
      this.book = new Book();
      this.nextOrderId = 1;
      this.nextTradeId = 1;
      this.nextSeq = 1;
      this.lastTs = -Infinity;
      this.now = -Infinity;
      this.referencePrice = spec.reference_price;
    }

    // Process one command at time `ts`, appending events to `out`. Returns null, or a caller
    // error ({k: "NonMonotonicTime", ...} / {k: "InvalidPhaseTransition", ...}) with no events
    // and no state change.
    process(ts, cmd, out) {
      if (ts < this.lastTs) return { k: "NonMonotonicTime", last: this.lastTs, got: ts };
      if (cmd.t === "SetPhase") {
        const e = this.checkTransition(cmd.phase);
        if (e) return e;
      }
      this.lastTs = ts;
      this.now = ts;
      switch (cmd.t) {
        case "New": this.onNew(cmd, out); break;
        case "Cancel": this.onCancel(cmd.owner, cmd.id, out); break;
        case "Modify": this.onModify(cmd.owner, cmd.id, cmd.price, cmd.qty, out); break;
        case "CancelAll": this.onCancelAll(cmd.owner, out); break;
        case "SetPhase": this.onSetPhase(cmd.phase, out); break;
        default: throw new Error("unknown command " + cmd.t);
      }
      return null;
    }

    // ---- queries -----------------------------------------------------------------------
    bestBid() { const l = this.book.best(BUY); return l ? [l.price, levelQty(l)] : null; }
    bestAsk() { const l = this.book.best(SELL); return l ? [l.price, levelQty(l)] : null; }
    order(id) { const n = this.book.index.get(id); return n ? snap(n) : null; }
    liveOrders() { return this.book.index.size; }
    // Quantity queued ahead of a live order in its queue.
    queueAhead(id) {
      const n = this.book.index.get(id);
      if (!n) return null;
      const q = n.isMarket ? this.book.market[sideIdx(n.side)] : this.book.levels[sideIdx(n.side)][this.book.findLevel(n.side, n.price)].orders;
      let ahead = 0;
      for (const m of q) { if (m === n) break; ahead += m.leaves; }
      return ahead;
    }
    // Aggregated levels, best first.
    depth(side, levels) {
      return this.book.levels[sideIdx(side)].slice().reverse().slice(0, levels)
        .map((l) => ({ price: l.price, qty: levelQty(l), count: l.orders.length }));
    }
    // Live orders per level, best first, each level's orders in queue order.
    ladder(side) {
      return this.book.levels[sideIdx(side)].slice().reverse().map((l) => ({ price: l.price, orders: l.orders.map(snap) }));
    }
    marketQueue(side) { return this.book.market[sideIdx(side)].map(snap); }
    // Every live order in priority order: buys then sells; resting market orders first, then
    // price levels best to worst, FIFO within each (engine.rs snapshot()).
    snapshot() {
      const v = [];
      for (const side of [BUY, SELL]) {
        for (const n of this.book.market[sideIdx(side)]) v.push(snap(n));
        const lv = this.book.levels[sideIdx(side)];
        for (let i = lv.length - 1; i >= 0; i--) for (const n of lv[i].orders) v.push(snap(n));
      }
      return v;
    }
    // Price, volume and imbalance an uncross would produce now (R7); null if nothing would trade.
    indicativeAuction() {
      const bids = this.book.levels[0].map((l) => [l.price, levelQty(l)]); // ascending
      const asks = this.book.levels[1].slice().reverse().map((l) => [l.price, levelQty(l)]); // ascending
      const mq = (s) => this.book.market[s].reduce((a, n) => a + n.leaves, 0);
      return determine(bids, asks, mq(0), mq(1), this.spec.tick_size, this.referencePrice);
    }

    // ---- command handlers ----------------------------------------------------------------
    emit(out, kind) { out.push(Object.assign({ seq: this.nextSeq++, ts: this.now }, kind)); }
    takeTradeId() { return this.nextTradeId++; }

    checkQty(qty) {
      if (qty <= 0) return "InvalidQty";
      if (qty % this.spec.lot_size !== 0) return "LotSize";
      if (qty > this.spec.max_order_qty) return "MaxQty";
      return null;
    }
    checkPrice(price) {
      if (price % this.spec.tick_size !== 0) return "TickSize";
      if (price < this.spec.min_price || price > this.spec.max_price) return "PriceBounds";
      return null;
    }
    // Whether a limit order on `side` at `price` would execute against the book now.
    wouldCross(side, price) {
      if (side === BUY) { const a = this.bestAsk(); return a !== null && price >= a[0]; }
      const b = this.bestBid();
      return b !== null && price <= b[0];
    }
    // R2: the order of the checks fixes which reason is reported when several apply.
    validateNew(o) {
      if (this.phase === "Closed") return "MarketClosed";
      if (this.phase === "Halted") return "TradingHalted";
      const q = this.checkQty(o.qty);
      if (q) return q;
      if (o.price !== null) { const p = this.checkPrice(o.price); if (p) return p; }
      if (o.post_only && (o.price === null || o.tif !== "Gtc")) return "InvalidPostOnly";
      if (this.phase === "Auction") {
        if (o.tif !== "Gtc") return "TifNotAllowedInPhase";
        if (o.post_only) return "InvalidPostOnly";
      }
      if (o.post_only && o.price !== null && this.wouldCross(o.side, o.price)) return "PostOnlyWouldCross";
      return null;
    }

    onNew(o, out) {
      const order_id = this.nextOrderId++;
      const reason = this.validateNew(o);
      if (reason) {
        this.emit(out, { k: "Rejected", order_id, owner: o.owner, client_tag: o.tag, reason });
        return;
      }
      this.emit(out, { k: "Accepted", order_id, owner: o.owner, client_tag: o.tag, side: o.side, price: o.price, qty: o.qty, tif: o.tif });
      if (this.phase === "Auction") { // R6: call phase, rest without matching
        this.rest(order_id, o, o.qty, 0, out);
        return;
      }
      // R3/R4: continuous trading
      if (o.tif === "Fok" && this.fillable(o.side, o.price, o.owner, o.stp, o.qty) < o.qty) {
        this.emit(out, { k: "Cancelled", order_id, owner: o.owner, qty: o.qty, reason: "FokUnfilled" });
        return;
      }
      const t = { order_id, owner: o.owner, side: o.side, limit: o.price, leaves: o.qty, filled: 0, stp: o.stp };
      this.matchTaker(t, out);
      if (t.leaves > 0) {
        if (o.price !== null && o.tif === "Gtc") this.rest(order_id, o, t.leaves, t.filled, out);
        else this.emit(out, { k: "Cancelled", order_id, owner: o.owner, qty: t.leaves, reason: "IocRemainder" });
      }
    }

    rest(order_id, o, leaves, cum, out) {
      const node = {
        id: order_id, price: o.price === null ? 0 : o.price, leaves, orderQty: o.qty, cumQty: cum, prio: 0,
        owner: o.owner, side: o.side, isMarket: o.price === null, postOnly: o.post_only, stp: o.stp,
      };
      this.book.link(node);
      this.emit(out, { k: "BookAdd", order_id, side: o.side, price: o.price, qty: leaves });
    }

    // Quantity a FOK order could execute now, scanning in priority order and applying the
    // same self-trade prevention the walk would (R4). Stops once `need` is reached.
    fillable(side, limit, owner, stp, need) {
      let acc = 0;
      const lv = this.book.levels[sideIdx(opposite(side))];
      for (let i = lv.length - 1; i >= 0; i--) {
        if (limit !== null && !crosses(side, limit, lv[i].price)) break;
        for (const n of lv[i].orders) {
          if (stp !== "None" && n.owner === owner) {
            if (stp !== "CancelResting") return acc; // the walk would cancel the aggressor here
            // CancelResting: this order would be cancelled, contributing nothing
          } else {
            acc += n.leaves;
            if (acc >= need) return acc;
          }
        }
      }
      return acc;
    }

    // R3: walk the opposite side in price-time priority. Trades print at the resting order's
    // price. Self-trade prevention per R5.
    matchTaker(t, out) {
      const opp = opposite(t.side);
      while (t.leaves > 0) {
        const lvl = this.book.best(opp);
        if (!lvl) break;
        if (t.limit !== null && !crosses(t.side, t.limit, lvl.price)) break;
        const head = lvl.orders[0];
        if (t.stp !== "None" && head.owner === t.owner) {
          if (t.stp === "CancelResting") {
            this.cancelResting(head, "SelfTrade", out);
            continue;
          }
          if (t.stp === "CancelBoth") this.cancelResting(head, "SelfTrade", out);
          this.emit(out, { k: "Cancelled", order_id: t.order_id, owner: t.owner, qty: t.leaves, reason: "SelfTrade" });
          t.leaves = 0;
          break;
        }
        const q = Math.min(t.leaves, head.leaves);
        const trade_id = this.takeTradeId();
        const [buy_order_id, sell_order_id] = t.side === BUY ? [t.order_id, head.id] : [head.id, t.order_id];
        const price = lvl.price;
        this.emit(out, { k: "Trade", trade_id, price, qty: q, aggressor: t.side, buy_order_id, sell_order_id });
        const mLeft = head.leaves - q;
        head.leaves = mLeft;
        head.cumQty += q;
        this.emit(out, { k: "Fill", order_id: head.id, owner: head.owner, trade_id, price, qty: q, leaves: mLeft, liquidity: "Maker" });
        t.leaves -= q;
        t.filled += q;
        this.emit(out, { k: "Fill", order_id: t.order_id, owner: t.owner, trade_id, price, qty: q, leaves: t.leaves, liquidity: "Taker" });
        this.referencePrice = price;
        if (mLeft === 0) {
          lvl.orders.shift();
          if (lvl.orders.length === 0) this.book.levels[sideIdx(opp)].pop();
          this.book.release(head);
        }
      }
    }

    // Cancel a resting order's open quantity and remove it from the book.
    cancelResting(node, reason, out) {
      this.emit(out, { k: "Cancelled", order_id: node.id, owner: node.owner, qty: node.leaves, reason });
      this.emit(out, { k: "BookRemove", order_id: node.id });
      this.book.unlink(node);
      this.book.release(node);
    }

    onCancel(owner, order_id, out) {
      const node = this.book.index.get(order_id);
      let reason;
      if (!node) reason = "UnknownOrder";
      else if (node.owner !== owner) reason = "NotOwner";
      else { this.cancelResting(node, "Requested", out); return; }
      this.emit(out, { k: "RequestRejected", order_id, owner, request: "Cancel", reason });
    }

    validateModify(owner, order_id, price, qty) {
      if (this.phase === "Closed") return { reason: "MarketClosed" };
      if (this.phase === "Halted") return { reason: "TradingHalted" };
      const n = this.book.index.get(order_id);
      if (!n) return { reason: "UnknownOrder" };
      if (n.owner !== owner) return { reason: "NotOwner" };
      if (n.isMarket) return { reason: "MarketOrderNotModifiable" };
      const q = this.checkQty(qty);
      if (q) return { reason: q };
      const p = this.checkPrice(price);
      if (p) return { reason: p };
      return { node: n };
    }

    // R9: cancel/replace. `qty` is the new total order quantity, including what has filled.
    onModify(owner, order_id, price, qty, out) {
      const v = this.validateModify(owner, order_id, price, qty);
      if (!v.node) {
        this.emit(out, { k: "RequestRejected", order_id, owner, request: "Modify", reason: v.reason });
        return;
      }
      const node = v.node;
      const { side, price: oldPrice, leaves: oldLeaves, cumQty: cum, stp, postOnly } = node;
      if (qty <= cum) {
        this.cancelResting(node, "ModifiedBelowFilled", out);
        return;
      }
      const newLeaves = qty - cum;
      if (postOnly && this.phase === "Continuous" && this.wouldCross(side, price)) {
        this.emit(out, { k: "RequestRejected", order_id, owner, request: "Modify", reason: "PostOnlyWouldCross" });
        return;
      }
      if (price === oldPrice && newLeaves <= oldLeaves) {
        // Same price and no size increase: keep time priority.
        node.leaves = newLeaves;
        node.orderQty = qty;
        this.emit(out, { k: "Replaced", order_id, owner, price, qty: newLeaves, priority_kept: true });
        this.emit(out, { k: "BookUpdate", order_id, qty: newLeaves });
        return;
      }
      // Price change or size increase: leave the queue, re-enter as a new arrival.
      this.emit(out, { k: "Replaced", order_id, owner, price, qty: newLeaves, priority_kept: false });
      this.emit(out, { k: "BookRemove", order_id });
      this.book.unlink(node);
      node.price = price;
      node.orderQty = qty;
      node.leaves = newLeaves;
      let leaves = newLeaves;
      if (this.phase === "Continuous") {
        const t = { order_id, owner, side, limit: price, leaves: newLeaves, filled: 0, stp };
        this.matchTaker(t, out);
        leaves = t.leaves;
        node.leaves = t.leaves;
        node.cumQty += t.filled;
      }
      if (leaves > 0) {
        this.book.link(node);
        this.emit(out, { k: "BookAdd", order_id, side, price, qty: leaves });
      } else {
        this.book.release(node);
      }
    }

    // R10: cancel every live order of `owner`, in ascending order id.
    onCancelAll(owner, out) {
      const victims = [...this.book.index.values()].filter((n) => n.owner === owner).sort((a, b) => a.id - b.id);
      for (const n of victims) this.cancelResting(n, "MassCancel", out);
    }

    // No resting market orders and no crossed book.
    isClean() {
      const b = this.bestBid(), a = this.bestAsk();
      const crossed = b !== null && a !== null && b[0] >= a[0];
      return this.book.market[0].length === 0 && this.book.market[1].length === 0 && !crossed;
    }

    // R8: phase transition table.
    checkTransition(to) {
      const from = this.phase;
      let allowed = from !== to;
      if (allowed && (to === "Continuous" || to === "Closed")) {
        allowed = from === "Continuous" || from === "Auction" ? true : this.isClean();
      }
      return allowed ? null : { k: "InvalidPhaseTransition", from, to };
    }

    onSetPhase(to, out) {
      if (this.phase === "Auction" && (to === "Continuous" || to === "Closed")) this.uncross(out);
      this.phase = to;
      this.emit(out, { k: "PhaseChanged", phase: to });
    }

    // Orders eligible to trade at `price` in an uncross, in allocation priority: market orders
    // (time priority), then limit orders by price, then time.
    eligible(side, price) {
      const v = this.book.market[sideIdx(side)].slice();
      const lv = this.book.levels[sideIdx(side)];
      for (let i = lv.length - 1; i >= 0; i--) {
        const ok = side === BUY ? lv[i].price >= price : lv[i].price <= price;
        if (!ok) break;
        for (const n of lv[i].orders) v.push(n);
      }
      return v;
    }

    // R7: execute the call auction at a single price, then cancel unexecuted market orders.
    uncross(out) {
      const q = this.indicativeAuction();
      if (q) {
        this.emit(out, { k: "AuctionUncross", price: q.price, volume: q.volume });
        const buys = this.eligible(BUY, q.price), sells = this.eligible(SELL, q.price);
        let i = 0, j = 0, remaining = q.volume;
        while (remaining > 0) {
          const b = buys[i], s = sells[j];
          const x = Math.min(b.leaves, s.leaves, remaining);
          const trade_id = this.takeTradeId();
          this.emit(out, { k: "Trade", trade_id, price: q.price, qty: x, aggressor: null, buy_order_id: b.id, sell_order_id: s.id });
          b.leaves -= x; b.cumQty += x;
          this.emit(out, { k: "Fill", order_id: b.id, owner: b.owner, trade_id, price: q.price, qty: x, leaves: b.leaves, liquidity: "Auction" });
          s.leaves -= x; s.cumQty += x;
          this.emit(out, { k: "Fill", order_id: s.id, owner: s.owner, trade_id, price: q.price, qty: x, leaves: s.leaves, liquidity: "Auction" });
          remaining -= x;
          if (b.leaves === 0) { this.book.unlink(b); this.book.release(b); i++; }
          if (s.leaves === 0) { this.book.unlink(s); this.book.release(s); j++; }
        }
        this.referencePrice = q.price;
      } else {
        this.emit(out, { k: "AuctionUncross", price: null, volume: 0 });
      }
      for (const side of [0, 1]) {
        while (this.book.market[side].length) this.cancelResting(this.book.market[side][0], "AuctionMarketRemainder", out);
      }
    }
  }

  const snap = (n) => ({
    order_id: n.id, owner: n.owner, side: n.side, price: n.isMarket ? null : n.price,
    leaves: n.leaves, order_qty: n.orderQty, cum_qty: n.cumQty,
  });

  // auction.rs determine(): `bids` and `asks` are aggregated limit levels [price, qty], ascending.
  function determine(bids, asks, marketBuy, marketSell, tick, reference) {
    const prices = [];
    let i = 0, j = 0;
    while (i < bids.length || j < asks.length) {
      const b = bids[i], a = asks[j];
      let p;
      if (b && a && b[0] <= a[0]) { i++; if (b[0] === a[0]) j++; p = b[0]; }
      else if (b && a) { j++; p = a[0]; }
      else if (b) { i++; p = b[0]; }
      else { j++; p = a[0]; }
      prices.push(p);
    }
    if (prices.length === 0) {
      const volume = Math.min(marketBuy, marketSell);
      return volume > 0 ? { price: reference, volume, imbalance: marketBuy - marketSell } : null;
    }
    const m = prices.length;
    const buyAt = new Array(m), sellAt = new Array(m);
    let acc = marketBuy, bi = bids.length;
    for (let k = m - 1; k >= 0; k--) {
      while (bi > 0 && bids[bi - 1][0] >= prices[k]) { acc += bids[bi - 1][1]; bi--; }
      buyAt[k] = acc;
    }
    acc = marketSell;
    let ai = 0;
    for (let k = 0; k < m; k++) {
      while (ai < asks.length && asks[ai][0] <= prices[k]) { acc += asks[ai][1]; ai++; }
      sellAt[k] = acc;
    }
    const segs = [];
    for (let k = 0; k < m; k++) {
      segs.push({ lo: prices[k], hi: prices[k], buy: buyAt[k], sell: sellAt[k] });
      // Strictly between two limit prices no order changes eligibility.
      if (k + 1 < m && prices[k + 1] - prices[k] >= 2 * tick) {
        segs.push({ lo: prices[k] + tick, hi: prices[k + 1] - tick, buy: buyAt[k + 1], sell: sellAt[k] });
      }
    }
    return select(segs, reference);
  }

  function select(segs, reference) {
    const vol = (s) => Math.min(s.buy, s.sell);
    const sur = (s) => Math.abs(s.buy - s.sell);
    const vmax = Math.max(...segs.map(vol));
    if (vmax <= 0) return null;
    const smin = Math.min(...segs.filter((s) => vol(s) === vmax).map(sur));
    const best = segs.filter((s) => vol(s) === vmax && sur(s) === smin);
    let price, seg;
    if (best.every((s) => s.buy > s.sell)) {
      seg = best.reduce((a, s) => (s.hi >= a.hi ? s : a)); price = seg.hi; // max_by_key: last maximum
    } else if (best.every((s) => s.buy < s.sell)) {
      seg = best.reduce((a, s) => (s.lo < a.lo ? s : a)); price = seg.lo; // min_by_key: first minimum
    } else {
      let chosen = null;
      for (const s of best) {
        const c = Math.min(Math.max(reference, s.lo), s.hi);
        let better = chosen === null;
        if (!better) {
          const d = Math.abs(c - reference), dp = Math.abs(chosen[0] - reference);
          better = d < dp || (d === dp && c > chosen[0]);
        }
        if (better) chosen = [c, s];
      }
      [price, seg] = chosen;
    }
    return { price, volume: vmax, imbalance: seg.buy - seg.sell };
  }

  function validateSpec(s) {
    const LIMIT_P = 2 ** 61, LIMIT_Q = 2 ** 40;
    if (s.tick_size <= 0 || s.tick_size > LIMIT_P) return "TickSize";
    if (s.lot_size <= 0 || s.lot_size > LIMIT_Q) return "LotSize";
    const onGrid = (p) => p % s.tick_size === 0;
    if (s.min_price > s.max_price || Math.abs(s.min_price) > LIMIT_P || Math.abs(s.max_price) > LIMIT_P || !onGrid(s.min_price) || !onGrid(s.max_price)) return "PriceBounds";
    if (s.max_order_qty < s.lot_size || s.max_order_qty > LIMIT_Q || s.max_order_qty % s.lot_size !== 0) return "MaxOrderQty";
    if (!onGrid(s.reference_price) || s.reference_price < s.min_price || s.reference_price > s.max_price) return "ReferencePrice";
    return null;
  }

  // ---- Rust Debug formatting, for checking against the engine's own output ----------------
  const opt = (v) => (v === null || v === undefined ? "None" : `Some(${v})`);
  function debugKind(e) {
    switch (e.k) {
      case "Accepted": return `Accepted { order_id: ${e.order_id}, owner: ${e.owner}, client_tag: ${e.client_tag}, side: ${e.side}, price: ${opt(e.price)}, qty: ${e.qty}, tif: ${e.tif} }`;
      case "Rejected": return `Rejected { order_id: ${e.order_id}, owner: ${e.owner}, client_tag: ${e.client_tag}, reason: ${e.reason} }`;
      case "Fill": return `Fill { order_id: ${e.order_id}, owner: ${e.owner}, trade_id: ${e.trade_id}, price: ${e.price}, qty: ${e.qty}, leaves: ${e.leaves}, liquidity: ${e.liquidity} }`;
      case "Cancelled": return `Cancelled { order_id: ${e.order_id}, owner: ${e.owner}, qty: ${e.qty}, reason: ${e.reason} }`;
      case "Replaced": return `Replaced { order_id: ${e.order_id}, owner: ${e.owner}, price: ${e.price}, qty: ${e.qty}, priority_kept: ${e.priority_kept} }`;
      case "RequestRejected": return `RequestRejected { order_id: ${e.order_id}, owner: ${e.owner}, request: ${e.request}, reason: ${e.reason} }`;
      case "BookAdd": return `BookAdd { order_id: ${e.order_id}, side: ${e.side}, price: ${opt(e.price)}, qty: ${e.qty} }`;
      case "BookUpdate": return `BookUpdate { order_id: ${e.order_id}, qty: ${e.qty} }`;
      case "BookRemove": return `BookRemove { order_id: ${e.order_id} }`;
      case "Trade": return `Trade { trade_id: ${e.trade_id}, price: ${e.price}, qty: ${e.qty}, aggressor: ${opt(e.aggressor)}, buy_order_id: ${e.buy_order_id}, sell_order_id: ${e.sell_order_id} }`;
      case "AuctionUncross": return `AuctionUncross { price: ${opt(e.price)}, volume: ${e.volume} }`;
      case "PhaseChanged": return `PhaseChanged { phase: ${e.phase} }`;
      default: return "?";
    }
  }
  const debugEvent = (e) => `Event { seq: ${e.seq}, ts: ${e.ts}, kind: ${debugKind(e)} }`;
  const debugSnapshot = (v) => "[" + v.map((o) => `OrderSnapshot { order_id: ${o.order_id}, owner: ${o.owner}, side: ${o.side}, price: ${opt(o.price)}, leaves: ${o.leaves}, order_qty: ${o.order_qty}, cum_qty: ${o.cum_qty} }`).join(", ") + "]";
  const debugResult = (err) => {
    if (!err) return "Ok(())";
    if (err.k === "NonMonotonicTime") return `Err(NonMonotonicTime { last: ${err.last}, got: ${err.got} })`;
    return `Err(InvalidPhaseTransition { from: ${err.from}, to: ${err.to} })`;
  };
  const debugTop = (t) => (t ? `Some((${t[0]}, ${t[1]}))` : "None");
  const debugAuction = (q) => (q ? `Some(AuctionQuote { price: ${q.price}, volume: ${q.volume}, imbalance: ${q.imbalance} })` : "None");

  return { Engine, BUY, SELL, debugEvent, debugSnapshot, debugResult, debugTop, debugAuction };
})();

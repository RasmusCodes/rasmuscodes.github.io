// The bot's exact deck counter, ported from figgie/model.py (hand_likelihood,
// suit_constraint_prob, posterior, goal_probs, consensus_log_lr and the parts of Beliefs that
// turn the tape into lower bounds), following the bot's own line-for-line JavaScript port in
// web/figgie-shark.user.js (MIT). Checked against the Python with demo-src/figgie-bot.
(function () {
  "use strict";
  const SUITS = [0, 1, 2, 3]; // spades, clubs, hearts, diamonds (the bot's order)
  const PARTNER = [1, 0, 3, 2]; // same-colour suit: the goal is the partner of the 12-card suit
  const POT = 200, GOAL_PAYOUT = 10;
  const H = 10, ME = 0, OTHERS = [1, 2, 3]; // four players, ten cards each, nothing undealt

  // The 12 possible decks: one suit has 12 cards, another 8, the other two 10.
  const CONFIGS = [];
  for (let t = 0; t < 4; t++) {
    for (let e = 0; e < 4; e++) {
      if (e === t) continue;
      const counts = SUITS.map((s) => (s === t ? 12 : s === e ? 8 : 10));
      const goal = PARTNER[t];
      CONFIGS.push({ twelve: t, eight: e, counts, goal, bonus: POT - GOAL_PAYOUT * counts[goal] });
    }
  }

  const PASCAL = [];
  for (let n = 0; n <= 48; n++) {
    const row = [];
    for (let k = 0; k <= n; k++) row.push(k === 0 || k === n ? 1 : PASCAL[n - 1][k - 1] + PASCAL[n - 1][k]);
    PASCAL.push(row);
  }
  const comb = (n, k) => (n < 0 || k < 0 || k > n ? 0 : PASCAL[n][k]);
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);

  // P(my hand | deck), up to a constant: multivariate hypergeometric.
  function handLikelihood(hand) {
    return CONFIGS.map((c) => {
      let p = 1;
      for (const s of SUITS) p *= comb(c.counts[s], hand[s]);
      return p;
    });
  }

  // P(the constrained players hold at least `mins` cards of a suit) when `rem` unseen cards of
  // it are spread uniformly over the other players' nOthers hands of H cards.
  const cache = new Map();
  function suitConstraintProb(rem, mins, nOthers) {
    const k = mins.length;
    if (k === 0) return 1;
    if (rem < sum(mins)) return 0;
    const key = rem + "|" + mins.join(",") + "|" + nOthers;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const pool = (nOthers - k) * H;
    const ways = (i, left) => {
      if (i === k) return comb(pool, left);
      let acc = 0;
      for (let x = mins[i]; x <= Math.min(H, left); x++) acc += comb(H, x) * ways(i + 1, left - x);
      return acc;
    };
    const v = ways(0, rem) / comb(nOthers * H, rem);
    cache.set(key, v);
    return v;
  }

  // P(deck | my hand, lower bounds on the others' initial holdings, extra likelihoods).
  // `fallback` is true when no deck fits the bounds and the bot falls back to the hand alone.
  function posterior(hand0, mins, extra) {
    let w = handLikelihood(hand0);
    if (extra) w = w.map((a, i) => a * extra[i]);
    for (let i = 0; i < CONFIGS.length; i++) {
      if (w[i] === 0) continue;
      const c = CONFIGS[i];
      for (const s of SUITS) {
        const ms = mins.map((m) => m[s]).filter((x) => x > 0).sort((a, b) => a - b);
        if (ms.length) {
          w[i] *= suitConstraintProb(c.counts[s] - hand0[s], ms, mins.length);
          if (w[i] === 0) break;
        }
      }
    }
    let total = sum(w), fallback = false;
    if (!(total > 0)) {
      fallback = true;
      w = handLikelihood(hand0);
      total = sum(w);
      if (!(total > 0)) return { post: CONFIGS.map(() => 1 / CONFIGS.length), fallback };
    }
    return { post: w.map((x) => x / total), fallback };
  }

  function goalProbs(post) {
    const out = [0, 0, 0, 0];
    CONFIGS.forEach((c, i) => { out[c.goal] += post[i]; });
    return out;
  }

  // The consensus signal (SmartMoneyModel): the lowest of the other players' own top bids on a
  // suit, a player who has not bid counting as bid_none, adds `slope` nats per $ above `mid`
  // to "this suit is the goal", up to `cap`. Live settings: slope 0.8 times the reading
  // learner's starting trust of 0.9 at a new table, mid $5, cap 4 nats, bid_none $4.
  const sigmoid = (z) => 1 / (1 + Math.exp(-z));
  const SMART = { consensus_slope: 0.8 * sigmoid(Math.log(0.9 / (1 - 0.9))), consensus_mid: 5, consensus_cap: 4, bid_none: 4 };
  function consensusLogLR(topBy, s, m) {
    if (!(m.consensus_slope > 0) || topBy.length < 2) return 0;
    let low = Infinity;
    for (const tops of topBy) low = Math.min(low, tops[s] === null ? m.bid_none : tops[s]);
    return Math.min(m.consensus_cap, m.consensus_slope * Math.max(0, low - m.consensus_mid));
  }

  // What one seat can infer from its hand and the tape (Beliefs, the counting part).
  class Tape {
    constructor(hand0) {
      this.hand0 = hand0.slice();
      this.net = [0, 1, 2, 3].map(() => [0, 0, 0, 0]); // bought - sold, per player per suit
      this.mins = [0, 1, 2, 3].map(() => [0, 0, 0, 0]); // proven lower bounds on initial holdings
      this.topBy = [0, 1, 2, 3].map(() => [null, null, null, null]); // each player's top bid or price paid
    }
    raiseMin(p, s, need) { if (need > this.mins[p][s]) this.mins[p][s] = need; }
    noteBid(p, s, price) { const t = this.topBy[p]; if (t[s] === null || price > t[s]) t[s] = price; }
    // A sale: nobody can sell a card they do not hold, so the seller's initial holding is at
    // least what they have sold net. The price paid is a bid by the buyer.
    sell(seller, buyer, s, price) {
      this.net[buyer][s] += 1;
      this.net[seller][s] -= 1;
      if (seller !== ME) this.raiseMin(seller, s, -this.net[seller][s]);
      if (buyer !== ME) this.noteBid(buyer, s, price);
    }
    // A resting offer proves the player holds the suit right now.
    offer(p, s) { if (p !== ME) this.raiseMin(p, s, 1 - this.net[p][s]); }
    bid(p, s, price) { if (p !== ME) this.noteBid(p, s, price); }
    apply(ev) {
      if (ev.k === "sell") this.sell(ev.seller, ev.buyer, ev.suit, ev.price);
      else if (ev.k === "offer") this.offer(ev.p, ev.suit);
      else this.bid(ev.p, ev.suit, ev.price);
    }
    knownCounts() { return SUITS.map((s) => this.hand0[s] + sum(OTHERS.map((p) => this.mins[p][s]))); }
    consensus() { return SUITS.map((s) => consensusLogLR(OTHERS.map((p) => this.topBy[p]), s, SMART)); }
    posterior(useConsensus) {
      let extra = null;
      if (useConsensus) {
        const x = this.consensus();
        const byGoal = SUITS.map((s) => Math.exp(0 + x[s]));
        extra = CONFIGS.map((c) => byGoal[c.goal]);
      }
      return posterior(this.hand0, OTHERS.map((p) => this.mins[p]), extra);
    }
  }

  function run(hand, tape, useConsensus) {
    const t = new Tape(hand);
    for (const ev of tape) t.apply(ev);
    return { t, ...t.posterior(useConsensus) };
  }

  window.FiggieCount = { CONFIGS, PARTNER, SMART, handLikelihood, posterior, goalProbs, Tape, run };
})();

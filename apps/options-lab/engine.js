// Pricing for the strategy builder: a port of the options lab's own code, run in the page.
// Sources (relative to the options-lab folder):
//   src/optlab/bsm.py                  black_price: D sqrt(F K) times (intrinsic value + the out-of-the-money value)
//   src/optlab/greeks.py               bsm_greeks: delta, gamma, vega per 1.00 vol, theta per year of time passing
//   src/optlab/strategies/market.py    Market.flat, move (an index log return), roll (the clock advances)
//   src/optlab/strategies/book.py      OptionLeg (multiplier 100), IndexLeg, Position.value, greeks and risk (desk units)
//   src/optlab/strategies/builders.py  straddle, strangle, vertical, iron_condor, calendar, diagonal, risk_reversal and
//                                      delta_hedged; strikes by forward delta, at the money = the strike nearest the forward
// Simplified: a flat market only (one volatility, a constant rate, no dividends), like Market.flat. Strikes sit on a
// 5-point grid and are picked the way the builders pick listed strikes. bsm.otm_normalized rewrites the far
// out-of-the-money case (d1 < -1) with erfcx; this port keeps the textbook formula there, which differs from it by far
// less than a cent at these inputs.
window.OptEngine = (() => {
  "use strict";
  const MULT = 100, STEP = 5;

  // Standard normal CDF to double precision (Hart 1968, in the form given by G. West, 2005).
  function ncdf(x) {
    const z = Math.abs(x);
    let c = 0;
    if (z <= 37) {
      const e = Math.exp(-0.5 * z * z);
      if (z < 7.07106781186547) {
        const n = (((((3.52624965998911e-2 * z + 0.700383064443688) * z + 6.37396220353165) * z + 33.912866078383) * z
          + 112.079291497871) * z + 221.213596169931) * z + 220.206867912376;
        const d = ((((((8.83883476483184e-2 * z + 1.75566716318264) * z + 16.064177579207) * z + 86.7807322029461) * z
          + 296.564248779674) * z + 637.333633378831) * z + 793.826512519948) * z + 440.413735824752;
        c = e * n / d;
      } else {
        c = e / (z + 1 / (z + 2 / (z + 3 / (z + 4 / (z + 0.65))))) / 2.506628274631;
      }
    }
    return x > 0 ? 1 - c : c;
  }
  const npdf = (x) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);

  // bsm.otm_normalized for x <= 0: e^(x/2) N(d1) - e^(-x/2) N(d2), d1 = x/s + s/2, d2 = d1 - s.
  function otm(x, s) {
    if (!(s > 0)) return 0;
    const d1 = x / s + 0.5 * s, d2 = d1 - s;
    return Math.max(Math.exp(0.5 * x) * ncdf(d1) - Math.exp(-0.5 * x) * ncdf(d2), 0);
  }
  // bsm.black_price: Black-76 on forward F, discount factor D.
  function black(cp, F, K, T, sigma, D) {
    if (!(F > 0 && K > 0 && T >= 0 && sigma >= 0 && D > 0)) return NaN;
    const x = Math.log(F / K), s = sigma * Math.sqrt(T);
    return D * Math.sqrt(F * K) * (Math.max(cp * 2 * Math.sinh(0.5 * x), 0) + otm(-Math.abs(x), s));
  }
  // bsm.bsm_price: spot S, rate r, dividend yield q.
  const bsm = (cp, S, K, T, r, sigma, q = 0) => black(cp, S * Math.exp((r - q) * T), K, T, sigma, Math.exp(-r * T));

  // greeks.bsm_greeks for T > 0 and sigma > 0.
  function greeks(cp, S, K, T, r, sigma, q = 0) {
    const sqT = Math.sqrt(T), v = sigma * sqT;
    const d1 = (Math.log(S / K) + (r - q) * T) / v + 0.5 * v, d2 = d1 - v;
    const Dq = Math.exp(-q * T), Dr = Math.exp(-r * T), pdf = npdf(d1), Nd1 = ncdf(cp * d1), Nd2 = ncdf(cp * d2);
    return {
      price: bsm(cp, S, K, T, r, sigma, q),
      delta: cp * Dq * Nd1,
      gamma: Dq * pdf / (S * v),
      vega: S * Dq * pdf * sqT,
      theta: -S * Dq * pdf * sigma / (2 * sqT) - cp * r * K * Dr * Nd2 + cp * q * S * Dq * Nd1,
      rho: cp * K * T * Dr * Nd2,
    };
  }

  // Market.flat: forwards S e^((r - q) tau), discount factors e^(-r tau), one implied vol (floored at 1e-4 like
  // Market.iv); t is the clock, so an option expiring at T has tau = T - t left.
  const market = (S, sigma, r, q = 0, t = 0) => ({ S, sigma: Math.max(sigma, 1e-4), r, q, t });
  const fwd = (m, tau) => m.S * Math.exp((m.r - m.q) * tau);
  const disc = (m, tau) => Math.exp(-m.r * tau);
  const move = (m, x) => ({ ...m, S: m.S * Math.exp(x) });
  const roll = (m, dt) => ({ ...m, t: m.t + dt });

  // One option's price in index points (intrinsic value at the spot once it has expired, as in Position.leg_values).
  function optionPrice(g, m) {
    const tau = g.T - m.t;
    return tau > 0 ? black(g.cp, fwd(m, tau), g.K, tau, m.sigma, disc(m, tau)) : Math.max(g.cp * (m.S - g.K), 0);
  }
  // Position.value: option legs qty x 100 x price; index legs qty (S - entry).
  function value(pos, m) {
    let v = 0;
    for (const g of pos) v += g.index !== undefined ? g.index * (m.S - g.entry) : g.qty * MULT * optionPrice(g, m);
    return v;
  }
  // Position.greeks summed over legs, then Position.risk's desk units.
  function risk(pos, m) {
    const tot = { delta: 0, gamma: 0, vega: 0, theta: 0 };
    for (const g of pos) {
      if (g.index !== undefined) { tot.delta += g.index; continue; }
      const tau = g.T - m.t;
      if (tau <= 0) continue;
      const k = greeks(g.cp, m.S, g.K, tau, m.r, m.sigma, m.q);
      for (const n in tot) tot[n] += g.qty * MULT * k[n];
    }
    return {
      delta_1pct: tot.delta * m.S / 100, gamma_1pct: 0.5 * tot.gamma * (m.S / 100) ** 2,
      vega_1vp: tot.vega / 100, theta_1d: tot.theta / 365, delta_units: tot.delta,
    };
  }

  // builders.fwd_delta: N(d1) for calls, N(-d1) for puts, at the market's vol.
  function fwdDelta(m, cp, K, tau) {
    const v = m.sigma * Math.sqrt(tau);
    return ncdf(cp * (Math.log(fwd(m, tau) / K) / v + 0.5 * v));
  }
  // builders.strike_for_delta: the exact strike on the lab's bracket (+-10 standard deviations of log moneyness;
  // bisection where the lab uses brentq), then whichever neighbouring grid strike has the closer forward delta.
  function strikeForDelta(m, cp, T, target) {
    const tau = T - m.t, F = fwd(m, tau), v = m.sigma * Math.sqrt(tau);
    const f = (k) => fwdDelta(m, cp, F * Math.exp(k), tau) - target;
    let lo = -10 * v, hi = 10 * v;
    const below = f(lo) > 0;
    for (let i = 0; i < 200 && hi - lo > 1e-13; i++) {
      const mid = 0.5 * (lo + hi);
      if ((f(mid) > 0) === below) lo = mid; else hi = mid;
    }
    const K = F * Math.exp(0.5 * (lo + hi));
    const a = Math.max(STEP, Math.floor(K / STEP) * STEP), b = a + STEP;
    return Math.abs(fwdDelta(m, cp, a, tau) - target) <= Math.abs(fwdDelta(m, cp, b, tau) - target) ? a : b;
  }
  // builders.strike_atm: the grid strike nearest the forward.
  const strikeAtm = (m, T) => Math.round(fwd(m, T - m.t) / STEP) * STEP;

  const opt = (cp, K, T, qty) => ({ cp, K, T, qty });
  // The builders with the lab's default deltas; qty +1 builds the structure as named, -1 reverses every leg.
  const STRATEGIES = {
    straddle: (m, T, q) => { const K = strikeAtm(m, T); return [opt(1, K, T, q), opt(-1, K, T, q)]; },
    strangle: (m, T, q) => [opt(-1, strikeForDelta(m, -1, T, 0.25), T, q), opt(1, strikeForDelta(m, 1, T, 0.25), T, q)],
    put_spread: (m, T, q) => [opt(-1, strikeForDelta(m, -1, T, 0.25), T, -q), opt(-1, strikeForDelta(m, -1, T, 0.10), T, q)],
    iron_condor: (m, T, q) => [-1, 1].flatMap((cp) =>
      [opt(cp, strikeForDelta(m, cp, T, 0.16), T, -q), opt(cp, strikeForDelta(m, cp, T, 0.05), T, q)]),
    calendar: (m, T, q, Tf) => { const K = strikeAtm(m, T); return [opt(1, K, T, -q), opt(1, K, Tf, q)]; },
    diagonal: (m, T, q, Tf) => [opt(1, strikeForDelta(m, 1, T, 0.25), T, -q), opt(1, strikeForDelta(m, 1, Tf, 0.40), Tf, q)],
    risk_reversal: (m, T, q) => [opt(1, strikeForDelta(m, 1, T, 0.25), T, q), opt(-1, strikeForDelta(m, -1, T, 0.25), T, -q)],
  };
  // A structure with its near expiry in `days` (far expiry 2 x days for calendars and diagonals, the lab's 30/60
  // default), optionally plus the index leg that makes its delta zero (builders.delta_hedged).
  function build(name, m, days, qty, hedge) {
    const legs = STRATEGIES[name](m, m.t + days / 365, qty, m.t + 2 * days / 365);
    return hedge ? legs.concat([{ index: -risk(legs, m).delta_units, entry: m.S }]) : legs;
  }
  // P&L if the index moves to X: now, or at the first expiry (later legs keep their remaining time).
  function nearExpiry(pos) {
    return Math.min(...pos.filter((g) => g.index === undefined).map((g) => g.T));
  }
  function pnl(pos, m, X, atExpiry, v0 = value(pos, m)) {
    const base = atExpiry ? roll(m, nearExpiry(pos) - m.t) : m;
    return value(pos, move(base, Math.log(X / m.S))) - v0;
  }

  return { MULT, STEP, ncdf, black, bsm, greeks, market, fwdDelta, strikeForDelta, strikeAtm, optionPrice, value, risk,
    build, nearExpiry, pnl, STRATEGIES };
})();

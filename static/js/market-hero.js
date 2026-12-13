// The live name: the placeholder's terminal on the home page and the not-found page. A simulated limit order book,
// its tape and a Monte Carlo cone for the next 30 seconds, around a word drawn as a US-equity heatmap. Every number is
// simulated in the browser; nothing here is market data. Drawing stops while the panel is off screen, and the market
// catches up when it comes back. Markup: templates/_market_hero.html.
(() => {
  'use strict';
  const root = document.querySelector('[data-mh-root]');
  if (!root) return;
  const $ = name => root.querySelector('[data-mh="' + name + '"]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = Math.random;
  const expo = m => -Math.log(1 - rnd()) * m;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  let spare = null;
  const gauss = () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u = 0, v = 0;
    while (!u) u = rnd();
    while (!v) v = rnd();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
  const FONT = '"IBM Plex Mono", ui-monospace, monospace';

  /* ---------- the height: the panel fills the screen below the site's header ---------- */
  const setTop = () => root.style.setProperty('--mh-top', Math.max(0, Math.round(root.getBoundingClientRect().top + window.scrollY)) + 'px');
  setTop();
  window.addEventListener('resize', setTop);
  if (document.fonts) document.fonts.ready.then(setTop);

  /* ---------- the not-found page shows the address that was asked for ---------- */
  const pathEl = root.querySelector('[data-mh-path]');
  if (pathEl) {
    let p = location.pathname;
    try { p = decodeURIComponent(p); } catch (e) { /* keep it encoded */ }
    pathEl.textContent = ' · ' + (p.length > 48 ? p.slice(0, 47) + '…' : p);
  }

  /* ---------- simulated limit order book (integer ticks of 0.01) ---------- */
  const M = { bid: new Map(), ask: new Map(), bb: 10000, ba: 10002, last: 10001, open: 10001, vol: 0, prints: 0, trades: [], onTrade: null };
  const lot = d => Math.max(1, Math.round((3 + Math.max(0, d) * 1.5) * (0.3 + rnd() * 1.4)));
  const edge = (map, hi) => { let b = hi ? -Infinity : Infinity; for (const p of map.keys()) if (hi ? p > b : p < b) b = p; return b; };
  const refresh = () => { M.bb = edge(M.bid, true); M.ba = edge(M.ask, false); };
  for (let d = 0; d < 16; d++) { M.bid.set(M.bb - d, lot(d)); M.ask.set(M.ba + d, lot(d)); }
  function addOrder(side) {
    const map = side > 0 ? M.bid : M.ask;
    let px;
    if (M.ba - M.bb > 1 && rnd() < 0.45) px = side > 0 ? M.bb + 1 : M.ba - 1;
    else { const d = Math.floor(expo(3)); px = side > 0 ? M.bb - d : M.ba + d; }
    map.set(px, (map.get(px) || 0) + lot(side > 0 ? M.bb - px : px - M.ba));
    refresh();
  }
  function cancelOrder(side) {
    const map = side > 0 ? M.bid : M.ask;
    if (map.size < 7) return;
    let i = Math.floor(rnd() * map.size), px = null;
    for (const p of map.keys()) { if (i-- === 0) { px = p; break; } }
    const sz = map.get(px), cut = 1 + Math.floor(rnd() * sz);
    if (cut >= sz) map.delete(px); else map.set(px, sz - cut);
    refresh();
  }
  function marketOrder(side, t, size) {
    const map = side > 0 ? M.ask : M.bid;
    let q = size || 1 + Math.floor(expo(4.5));
    while (q > 0 && map.size > 3) {
      const px = side > 0 ? M.ba : M.bb, have = map.get(px), take = Math.min(q, have);
      q -= take;
      if (take === have) map.delete(px); else map.set(px, have - take);
      M.last = px; M.vol += take; M.prints += 1;
      const tr = { t, px, sz: take, side };
      M.trades.push(tr);
      if (M.trades.length > 700) M.trades.shift();
      if (M.onTrade) M.onTrade(tr);
      refresh();
    }
  }
  function maintain() {
    for (const hi of [true, false]) {
      const map = hi ? M.bid : M.ask, best = hi ? M.bb : M.ba;
      for (const p of Array.from(map.keys())) if (Math.abs(p - best) > 30) map.delete(p);
      while (map.size < 20) {
        const deep = edge(map, !hi);
        const px = hi ? deep - 1 - Math.floor(rnd() * 2) : deep + 1 + Math.floor(rnd() * 2);
        map.set(px, lot(Math.abs(px - best)));
      }
    }
    refresh();
  }
  function simEvent(t) {
    const r = rnd(), side = rnd() < 0.5 ? 1 : -1;
    if (r < 0.15) marketOrder(side, t);
    else if (r < 0.64) addOrder(side);
    else cancelOrder(side);
    maintain();
  }

  /* ---------- history and Monte Carlo ---------- */
  const STEP_MS = 100, hist = [];
  const sigmaStep = () => {
    const n = Math.min(hist.length - 1, 300);
    if (n < 30) return 0.35;
    let s = 0, s2 = 0;
    for (let i = hist.length - n; i < hist.length; i++) {
      const d = (hist[i].bb + hist[i].ba - hist[i - 1].bb - hist[i - 1].ba) / 2;
      s += d; s2 += d * d;
    }
    return Math.max(0.12, Math.sqrt(Math.max(0, s2 / n - (s / n) * (s / n))));
  };
  const MC_STEPS = 300, MC_N = 400, MC_SHOW = 44;
  let mc = null;
  function runMC(t) {
    const sig = sigmaStep();
    const cols = [];
    for (let k = 0; k <= MC_STEPS; k++) cols.push(new Float32Array(MC_N));
    const paths = [];
    for (let i = 0; i < MC_N; i++) {
      let x = 0;
      const keep = i < MC_SHOW ? new Float32Array(MC_STEPS + 1) : null;
      for (let k = 1; k <= MC_STEPS; k++) { x += sig * gauss(); cols[k][i] = x; if (keep) keep[k] = x; }
      if (keep) paths.push(keep);
    }
    const q = { p05: new Float32Array(MC_STEPS + 1), p25: new Float32Array(MC_STEPS + 1), p50: new Float32Array(MC_STEPS + 1), p75: new Float32Array(MC_STEPS + 1), p95: new Float32Array(MC_STEPS + 1) };
    const at = (c, p) => c[Math.round(p * (MC_N - 1))];
    for (let k = 1; k <= MC_STEPS; k++) {
      const c = cols[k].sort();
      q.p05[k] = at(c, .05); q.p25[k] = at(c, .25); q.p50[k] = at(c, .5); q.p75[k] = at(c, .75); q.p95[k] = at(c, .95);
    }
    mc = { t, sig, paths, q, cols };
  }
  // share of simulated paths at or above x (ticks from the current mid) after k steps
  const probAbove = (k, x) => {
    const c = mc.cols[k];
    let lo = 0, hi = c.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] < x) lo = m + 1; else hi = m; }
    return (c.length - lo) / c.length;
  };

  /* ---------- formatting ---------- */
  const px2 = p => (p / 100).toFixed(2);
  const shares = n => (n * 100).toLocaleString('en-US');
  const pad = (n, w) => String(n).padStart(w, '0');
  const wall = t => { const d = new Date(Date.now() - (performance.now() - t)); return pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2) + ':' + pad(d.getSeconds(), 2) + '.' + pad(d.getMilliseconds(), 3); };
  const pct = v => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';

  /* ---------- the pointer, and the lens that follows it inside the panel ---------- */
  const P = { x: -1e4, y: -1e4, on: false, touch: false, up: 0 };
  const L = { x: -1e4, y: -1e4 };
  const lensEl = $('lens');
  let lensR = 56, requestFrame = () => {}, box = root.getBoundingClientRect(), wasVis = false;
  const inside = (x, y) => x >= box.left && x < box.right && y >= box.top && y < box.bottom;
  const lensVisible = now => P.on && inside(P.x, P.y) && !(P.touch && P.up && now - P.up > 1600);
  function ripple(x, y) {
    if (reduce) return;
    const r = document.createElement('div');
    r.className = 'mh-ripple';
    r.style.left = (x - box.left) + 'px'; r.style.top = (y - box.top) + 'px';
    root.appendChild(r);
    setTimeout(() => r.remove(), 700);
  }
  const onPointer = e => {
    P.x = e.clientX; P.y = e.clientY; P.on = true; P.touch = e.pointerType !== 'mouse';
    if (e.type === 'pointerdown') {
      P.up = 0;
      box = root.getBoundingClientRect();
      if (inside(P.x, P.y)) { if (P.touch) { L.x = P.x; L.y = P.y; } ripple(P.x, P.y); }
    }
    if (L.x < -1e3) { L.x = P.x; L.y = P.y; }
    requestFrame();
  };
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('pointerdown', onPointer, { passive: true });
  const lift = e => { if (e.pointerType !== 'mouse') { P.up = performance.now(); setTimeout(requestFrame, 1700); } };
  window.addEventListener('pointerup', lift, { passive: true });
  window.addEventListener('pointercancel', lift, { passive: true });
  window.addEventListener('mouseout', e => { if (!e.relatedTarget) { P.on = false; requestFrame(); } });
  window.addEventListener('blur', () => { P.on = false; requestFrame(); });
  function moveLens(now, dt) {
    box = root.getBoundingClientRect();
    const vis = lensVisible(now);
    if (vis) {
      if (!wasVis) { L.x = P.x; L.y = P.y; }
      const k = reduce ? 1 : 1 - Math.exp(-dt * 16);
      L.x += (P.x - L.x) * k; L.y += (P.y - L.y) * k;
    }
    wasVis = vis;
    lensEl.classList.toggle('is-on', vis);
    lensEl.style.transform = 'translate3d(' + (L.x - box.left).toFixed(1) + 'px,' + (L.y - box.top).toFixed(1) + 'px,0)';
    return vis;
  }

  /* ---------- the word: a heatmap of US equities, one sector per letter ---------- */
  const GLYPH = {
    R: ['######.', '#######', '##...##', '##...##', '#######', '######.', '##..##.', '##...##', '##...##'],
    A: ['.#####.', '#######', '##...##', '##...##', '#######', '#######', '##...##', '##...##', '##...##'],
    S: ['.######', '#######', '##.....', '######.', '.######', '.....##', '.....##', '#######', '######.'],
    M: ['##...##', '###.###', '#######', '##.#.##', '##...##', '##...##', '##...##', '##...##', '##...##'],
    U: ['##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '#######', '.#####.'],
    O: ['.#####.', '#######', '##...##', '##...##', '##...##', '##...##', '##...##', '#######', '.#####.'],
    N: ['##...##', '###..##', '###..##', '##.#.##', '##.#.##', '##..###', '##..###', '##...##', '##...##'],
    I: ['#######', '#######', '..###..', '..###..', '..###..', '..###..', '..###..', '#######', '#######'],
    4: ['##...##', '##...##', '##...##', '##...##', '#######', '#######', '.....##', '.....##', '.....##'],
  };
  GLYPH[0] = GLYPH.O;
  // biggest company first: the largest tile of each letter gets the first name
  const SECTORS = [
    ['SOFTWARE', 'MSFT ORCL CRM ADBE NOW INTU IBM ACN PANW PLTR SNPS CDNS CRWD ADSK FTNT WDAY DDOG ROP NET ZS'],
    ['SEMIS & HW', 'NVDA AAPL AVGO AMD QCOM TXN AMAT MU LRCX ADI KLAC INTC MRVL ANET CSCO DELL MCHP ON HPQ MPWR'],
    ['COMMS', 'GOOGL META NFLX TMUS DIS CMCSA VZ T CHTR EA TTWO WBD OMC LYV FOXA NWSA MTCH PINS IPG NYT'],
    ['FINANCIALS', 'BRK.B JPM V MA BAC WFC GS MS AXP SPGI BLK C SCHW PGR CB MMC ICE CME PNC USB'],
    ['HEALTH CARE', 'LLY UNH JNJ ABBV MRK TMO ABT ISRG AMGN DHR PFE BSX SYK GILD VRTX MDT REGN ELV CI ZTS'],
    ['CONS DISC', 'AMZN TSLA HD MCD BKNG LOW TJX NKE SBUX CMG ORLY MAR ABNB GM HLT AZO ROST YUM F DHI'],
    ['INDUSTRIALS', 'GE CAT RTX UNP HON ETN BA LMT DE UPS ADP GD NOC WM ITW FDX CSX EMR NSC PH'],
    ['STAPLES', 'WMT COST PG KO PEP PM MDLZ MO CL TGT KMB GIS KDP KR HSY SYY STZ ADM CHD CLX'],
    ['ENERGY', 'XOM CVX COP EOG SLB WMB MPC PSX KMI OXY VLO OKE HAL DVN BKR FANG EQT TRGP CTRA APA'],
    ['UTILITIES', 'NEE SO DUK CEG SRE AEP VST D EXC PCG XEL ED PEG WEC EIX ETR AEE DTE PPL ES'],
    ['REAL ESTATE', 'PLD AMT EQIX WELL SPG PSA O DLR CCI VICI EXR AVB EQR IRM CBRE ARE SBAC ESS MAA KIM'],
    ['MATERIALS', 'LIN SHW APD ECL FCX NEM CTVA DOW DD NUE PPG MLM VMC IP BALL STLD CF MOS ALB IFF'],
  ].map(([name, syms]) => ({ name, syms: syms.split(' '), f: 0 }));
  const WORDS = (root.dataset.words || 'RASMUS SUONIO').toUpperCase().split(/\s+/).filter(Boolean);
  const LONG = Math.max(1, ...WORDS.map(w => w.length));
  const GW = LONG * 8 - 1, GH = WORDS.length * 11 - 2;
  const SIZES = [[3, 3], [2, 4], [4, 2], [3, 2], [2, 3], [5, 2], [2, 5], [2, 2], [3, 1], [1, 3], [2, 1], [1, 2], [1, 1]];

  // cut one letter's cells into rectangles: mostly large tiles, a few small ones, different on every visit
  function tileLetter(rows, gx, gy) {
    const H = rows.length, Wd = rows[0].length;
    const used = rows.map(r => new Uint8Array(r.length));
    const free = (c, r) => r < H && c < Wd && rows[r][c] === '#' && !used[r][c];
    const fits = (c, r, w, h) => { for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (!free(x, y)) return false; return true; };
    const out = [];
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < Wd; c++) {
        if (!free(c, r)) continue;
        let best = [1, 1], score = -1;
        for (const [w, h] of SIZES) {
          if (!fits(c, r, w, h)) continue;
          const s = Math.pow(w * h, 1.35) * (0.6 + rnd() * 0.8);
          if (s > score) { score = s; best = [w, h]; }
        }
        const [w, h] = best;
        for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) used[y][x] = 1;
        out.push({ x: gx + c, y: gy + r, w, h });
      }
    }
    return out;
  }
  const tiles = [], letters = [];
  WORDS.forEach((word, line) => {
    [...word].forEach((ch, i) => {
      const rows = GLYPH[ch];
      if (!rows) return;
      const sec = letters.length % SECTORS.length, gx = i * 8 + (LONG - word.length) * 4, gy = line * 11, s = SECTORS[sec];
      const lt = tileLetter(rows, gx, gy);
      for (const t of lt) t.key = t.w * t.h + rnd() * 0.9;
      lt.sort((a, b) => b.key - a.key);
      lt.forEach((t, k) => Object.assign(t, {
        sym: s.syms[k % s.syms.length], sec, idio: gauss() * 0.85, chg: 0, base: 0, sv: 0, sf: 0,
        hist: new Float32Array(60), flash: -1e9, appear: 0, scr: 0, lens: false, fs: 0,
      }));
      letters.push({ gx, gy, sec });
      tiles.push(...lt);
    });
  });
  // a market factor, a factor per sector and a name-specific part, in percent; "crash" holds the market near -2.2%
  const crash = root.dataset.mood === 'crash';
  const mkt = { mu: crash ? -2.2 : 0, f: crash ? -2.2 + gauss() * 0.3 : 0.25 + gauss() * 0.45 };
  for (const s of SECTORS) s.f = gauss() * 0.75;
  function stepMarket(now) {
    mkt.f += gauss() * 0.035 - (mkt.f - mkt.mu) * 0.003;
    for (const s of SECTORS) s.f += gauss() * 0.045 - s.f * 0.004;
    for (const t of tiles) {
      if (rnd() < 0.3) t.idio += gauss() * 0.08 - t.idio * 0.004;
      const c = clamp(mkt.f + SECTORS[t.sec].f + t.idio, -6, 6);
      if (now && Math.abs(c - t.base) > 0.18) t.flash = now;
      t.base = c;
      t.chg = clamp(c + t.sv, -6, 6);
    }
  }
  function recordHist() { for (const t of tiles) { t.hist.copyWithin(0, 1); t.hist[59] = t.chg; } }

  // a click on the map is news: a shock runs out from the click through the word and into the stock's order flow
  const SHOCK_V = 55, shocks = [], orderQ = [];
  let shockLive = false;
  function shockAt(gx, gy, now) {
    const s = (rnd() < 0.5 ? -1 : 1) * (1.3 + rnd() * 1.1);
    shocks.push({ x: gx, y: gy, t: now, s });
    if (shocks.length > 8) shocks.shift();
    const side = s > 0 ? 1 : -1, n = 5 + Math.floor(rnd() * 5);
    for (let i = 0; i < n; i++) orderQ.push({ at: now + 120 + i * 90 + rnd() * 60, side, sz: 3 + Math.floor(rnd() * 8) });
  }
  function applyShocks(now) {
    while (shocks.length && now - shocks[0].t > 16000) shocks.shift();
    if (!shocks.length && !shockLive) return;
    shockLive = shocks.length > 0;
    for (const t of tiles) {
      let v = 0, f = 0;
      const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
      for (const s of shocks) {
        const d = Math.hypot(cx - s.x, cy - s.y), age = now - s.t - d / SHOCK_V * 1000;
        if (age < 0) continue;
        const amp = s.s * Math.exp(-d / 30);
        v += amp * Math.exp(-age / 3200);
        if (age < 300) f = Math.max(f, (1 - age / 300) * Math.min(1, 0.35 + Math.abs(amp) / 2));
      }
      t.sv = v; t.sf = f; t.chg = clamp(t.base + v, -6, 6);
    }
  }
  // a click on the ladder takes every share between the touch and that price
  function sweepTo(p, t) {
    for (let n = 0; n < 40; n++) {
      if (p >= M.ba && M.ask.size > 3) marketOrder(1, t, M.ask.get(M.ba));
      else if (p <= M.bb && M.bid.size > 3) marketOrder(-1, t, M.bid.get(M.bb));
      else break;
    }
    maintain();
  }

  // diverging scale; even a flat name stays clearly lighter than the black page, so the letters hold their shape
  const STOPS = [[-3, [228, 58, 48]], [-2, [188, 50, 44]], [-1, [142, 46, 42]], [-0.25, [102, 54, 49]], [0, [78, 73, 68]],
                 [0.25, [54, 96, 64]], [1, [44, 132, 78]], [2, [44, 168, 94]], [3, [54, 206, 114]]];
  const LUT = [];
  for (let i = 0; i <= 120; i++) {
    const v = -3 + i * 0.05;
    let j = 1;
    while (j < STOPS.length - 1 && v > STOPS[j][0]) j++;
    const [v0, a] = STOPS[j - 1], [v1, b] = STOPS[j], f = clamp((v - v0) / (v1 - v0), 0, 1);
    LUT.push(a.map((x, k) => Math.round(x + (b[k] - x) * f)));
  }
  const colourOf = v => LUT[Math.round((clamp(v, -3, 3) + 3) / 0.05)];
  [...$('legend').querySelectorAll('i')].forEach((el, i) => { el.style.background = 'rgb(' + colourOf(i - 3).join(',') + ')'; });

  /* ---------- canvases ---------- */
  const fitCanvas = (cv, st) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, cv.clientWidth), h = Math.max(1, cv.clientHeight);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    st.ctx = cv.getContext('2d');
    st.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    st.w = w; st.h = h;
  };
  const depth = { cv: $('depth'), ctx: null, w: 1, h: 1, center: 0, prevB: new Map(), prevA: new Map(), flB: new Map(), flA: new Map() };
  const chart = { cv: $('chart'), ctx: null, w: 1, h: 1, lo: 0, hi: 0 };
  const mapS = { cv: $('map'), ctx: null, w: 1, h: 1, m: 8, ox: 0, oy: 0, labels: false, hover: null };
  const hatch = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 6;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(255, 181, 71, .28)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, 6); g.lineTo(6, 0); g.stroke();
    return c;
  })();
  // a small framed label, kept inside the canvas
  function tag(ctx, text, x, y, maxW, font) {
    ctx.font = font || '600 10.5px ' + FONT;
    const w = ctx.measureText(text).width + 12;
    const bx = clamp(x, 2, Math.max(2, maxW - w - 2));
    ctx.fillStyle = 'rgba(0, 0, 0, .88)'; ctx.fillRect(bx, y, w, 18);
    ctx.strokeStyle = 'rgba(255, 181, 71, .75)'; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, y + 0.5, w - 1, 17);
    ctx.fillStyle = '#ffd79a'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + 6, y + 9.5);
  }
  const local = (cv, w, h) => {
    const r = cv.getBoundingClientRect(), x = P.x - r.left, y = P.y - r.top;
    return x >= 0 && y >= 0 && x < w && y < h ? { x, y } : null;
  };

  function layoutMap() {
    const narrow = mapS.w < 560;
    const padX = narrow ? 10 : 22, padT = narrow ? 10 : 26, padB = narrow ? 10 : 14;
    mapS.m = Math.max(2, Math.min((mapS.w - 2 * padX) / GW, (mapS.h - padT - padB) / GH));
    mapS.ox = Math.round((mapS.w - GW * mapS.m) / 2);
    mapS.oy = Math.round(padT + (mapS.h - padT - padB - GH * mapS.m) / 2);
    mapS.labels = !narrow && mapS.m >= 12;
    // one-letter tickers (V, T, O) are sized like three-letter ones, so no lone giant letter sits in the word
    for (const t of tiles) t.fs = Math.min(15, (t.w * mapS.m - 7) / (Math.max(3, t.sym.length) * 0.62), t.h * mapS.m * 0.4);
  }

  const GLITCH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&';
  const scramble = n => { let s = ''; for (let i = 0; i < n; i++) s += GLITCH[Math.floor(rnd() * GLITCH.length)]; return s; };
  function drawMap(now, lensOn) {
    const S = mapS, ctx = S.ctx;
    if (!ctx) return;
    const { w, h, m, ox, oy } = S;
    applyShocks(now);
    ctx.clearRect(0, 0, w, h);
    const r = S.cv.getBoundingClientRect();
    const lx = L.x - r.left, ly = L.y - r.top, px = P.x - r.left, py = P.y - r.top, R = lensR;
    const lensHere = lensOn && lx > -R && ly > -R && lx < w + R && ly < h + R;
    const ptrHere = lensOn && px >= 0 && py >= 0 && px < w && py < h;
    // a faint grid of points; inside the lens they grow into small crosses
    const gx0 = ox - Math.floor(ox / m) * m, gy0 = oy - Math.floor(oy / m) * m;
    ctx.fillStyle = 'rgba(255, 181, 71, .1)';
    for (let y = gy0; y < h; y += m) for (let x = gx0; x < w; x += m) ctx.fillRect(x - 0.5, y - 0.5, 1, 1);
    if (lensHere) {
      for (let y = gy0; y < h; y += m) {
        if (Math.abs(y - ly) > R) continue;
        for (let x = gx0; x < w; x += m) {
          const d = Math.hypot(x - lx, y - ly);
          if (d > R) continue;
          const f = 1 - d / R, s = 1 + 3 * f;
          ctx.fillStyle = 'rgba(255, 200, 120, ' + (0.15 + 0.6 * f).toFixed(3) + ')';
          ctx.fillRect(x - s / 2, y - 0.5, s, 1);
          ctx.fillRect(x - 0.5, y - s / 2, 1, s);
        }
      }
    }
    if (S.labels) {
      ctx.font = '500 ' + Math.min(10, m * 0.56).toFixed(1) + 'px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(141, 138, 131, .95)';
      for (const lt of letters) ctx.fillText(SECTORS[lt.sec].name, ox + (lt.gx + 3.5) * m, oy + lt.gy * m - Math.max(4, m * 0.3));
    }
    const gap = m >= 10 ? 2 : 1;
    let hover = null;
    for (const t of tiles) {
      const age = now - t.appear;
      if (age < 0) continue;
      const x = ox + t.x * m, y = oy + t.y * m, tw = t.w * m, th = t.h * m;
      let lf = 0;
      if (lensHere) lf = clamp(1 - (Math.hypot(x + tw / 2 - lx, y + th / 2 - ly) - Math.min(tw, th) * 0.4) / R, 0, 1);
      if (lf > 0.08) { if (!t.lens) { t.lens = true; if (!reduce) t.scr = Math.max(t.scr, now + 260); } } else t.lens = false;
      const c = colourOf(t.chg);
      const k = Math.min(0.75, 0.3 * lf + 0.22 * Math.max(0, 1 - (now - t.flash) / 240) + 0.5 * t.sf + (age < 220 ? 0.6 * (1 - age / 220) : 0));
      ctx.fillStyle = 'rgb(' + ((c[0] + (255 - c[0]) * k) | 0) + ',' + ((c[1] + (240 - c[1]) * k) | 0) + ',' + ((c[2] + (220 - c[2]) * k) | 0) + ')';
      ctx.fillRect(x + gap / 2, y + gap / 2, tw - gap, th - gap);
      if (ptrHere && px >= x && px < x + tw && py >= y && py < y + th) hover = t;
      const fs = t.fs, small = fs < 7.5;
      if (small && !(lf > 0.3 && fs >= 4.6)) continue;
      const a = small ? Math.min(1, (lf - 0.3) / 0.35) : 1;
      const sym = now < t.scr ? scramble(t.sym.length) : t.sym;
      const two = !small && th - gap >= fs * 2.45 && tw - gap >= 28;
      const cx = x + tw / 2, cy = y + th / 2;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '600 ' + fs.toFixed(1) + 'px ' + FONT;
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.94 * a).toFixed(3) + ')';
      ctx.fillText(sym, cx, two ? cy - fs * 0.5 : cy + 0.5);
      if (two) {
        ctx.font = '500 ' + (fs * 0.8).toFixed(1) + 'px ' + FONT;
        ctx.fillStyle = 'rgba(255, 255, 255, .76)';
        ctx.fillText(pct(t.chg), cx, cy + fs * 0.62);
      }
    }
    S.hover = hover;
    if (hover) {
      const x = ox + hover.x * m, y = oy + hover.y * m;
      ctx.strokeStyle = '#ffe9c4'; ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.75, y + 0.75, hover.w * m - 1.5, hover.h * m - 1.5);
    }
    // the shock's wave front, and what it was
    for (const s of shocks) {
      const age = now - s.t;
      if (age > 1500) continue;
      const sx = ox + s.x * m, sy = oy + s.y * m;
      ctx.strokeStyle = (s.s > 0 ? 'rgba(66, 215, 125, ' : 'rgba(255, 97, 80, ') + (0.6 * (1 - age / 1500)).toFixed(3) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(sx, sy, age / 1000 * SHOCK_V * m, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = Math.min(1, (1500 - age) / 400);
      tag(ctx, 'SHOCK ' + pct(s.s), sx + 14, sy - 30 < 2 ? sy + 14 : sy - 30, w);
      ctx.globalAlpha = 1;
    }
  }

  const tip = $('tip'), tipSym = $('tip-sym'), tipSec = $('tip-sec'), tipChg = $('tip-chg'), tipCv = $('tip-spark');
  let tipT = null, tipAt = 0;
  function drawSpark(t) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = 150, H = 30;
    if (tipCv.width !== W * dpr) { tipCv.width = W * dpr; tipCv.height = H * dpr; }
    const g = tipCv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    let lo = Math.min(0, t.chg), hi = Math.max(0, t.chg);
    for (const v of t.hist) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const span = Math.max(0.2, hi - lo), Yv = v => 2 + (hi - v) / span * (H - 4);
    g.strokeStyle = 'rgba(141, 138, 131, .55)'; g.lineWidth = 1; g.setLineDash([2, 3]);
    g.beginPath(); g.moveTo(0, Yv(0)); g.lineTo(W, Yv(0)); g.stroke(); g.setLineDash([]);
    g.strokeStyle = t.chg >= 0 ? '#42d77d' : '#ff6150'; g.lineWidth = 1.4;
    g.beginPath();
    for (let i = 0; i <= 60; i++) { const x = i / 60 * W, y = Yv(i === 60 ? t.chg : t.hist[i]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
  }
  function updateTip(now, lensOn) {
    const t = lensOn ? mapS.hover : null;
    if (!t) { tip.classList.remove('is-on'); tipT = null; return; }
    if (t !== tipT || now - tipAt > 250) {
      tipSym.textContent = t.sym;
      tipSec.textContent = SECTORS[t.sec].name;
      tipChg.textContent = pct(t.chg);
      tipChg.className = t.chg >= 0 ? 'mh-up' : 'mh-down';
      drawSpark(t);
      tipT = t; tipAt = now;
    }
    tip.classList.add('is-on');
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = P.x + 20, y = P.y + 20;
    if (x + tw > window.innerWidth - 6) x = P.x - tw - 20;
    if (y + th > window.innerHeight - 6) y = P.y - th - 20;
    tip.style.transform = 'translate3d(' + Math.max(6, x).toFixed(0) + 'px,' + Math.max(6, y).toFixed(0) + 'px,0)';
  }

  function drawDepth(now, lensOn) {
    const { ctx, w, h } = depth;
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const rowH = h > 420 ? 19 : 17;
    const rows = Math.max(9, Math.floor((h - 6) / rowH));
    const mid = (M.bb + M.ba) / 2;
    if (!depth.center || Math.abs(mid - depth.center) > rows * 0.18) depth.center = Math.round(mid);
    const top = depth.center + Math.floor(rows / 2);
    const y0 = Math.floor((h - rows * rowH) / 2);
    depth.top = top; depth.y0 = y0; depth.rowH = rowH; depth.rows = rows;
    for (const [map, prev, fl] of [[M.bid, depth.prevB, depth.flB], [M.ask, depth.prevA, depth.flA]]) {
      for (const [p, s] of map) if (prev.get(p) !== s) fl.set(p, now);
      for (const p of prev.keys()) if (!map.has(p)) fl.set(p, now);
      prev.clear();
      for (const [p, s] of map) prev.set(p, s);
    }
    let maxSz = 1;
    for (let r = 0; r < rows; r++) { const p = top - r; maxSz = Math.max(maxSz, M.bid.get(p) || 0, M.ask.get(p) || 0); }
    const cx = Math.round(w / 2), pw = 68, numW = 46;
    const barMax = cx - pw / 2 - numW - 6;
    ctx.font = '500 12px ' + FONT;
    ctx.textBaseline = 'middle';
    const pattern = ctx.createPattern(hatch, 'repeat');
    for (let r = 0; r < rows; r++) {
      const p = top - r, y = y0 + r * rowH, yc = y + rowH / 2 + 0.5;
      const b = M.bid.get(p) || 0, a = M.ask.get(p) || 0;
      const inSpread = p > M.bb && p < M.ba;
      if (inSpread) { ctx.fillStyle = pattern; ctx.fillRect(0, y, w, rowH); }
      if (p === M.bb) { ctx.fillStyle = 'rgba(66, 215, 125, .12)'; ctx.fillRect(0, y, w, rowH); }
      if (p === M.ba) { ctx.fillStyle = 'rgba(255, 97, 80, .12)'; ctx.fillRect(0, y, w, rowH); }
      const fb = Math.max(0, 1 - (now - (depth.flB.get(p) || -1e9)) / 320);
      const fa = Math.max(0, 1 - (now - (depth.flA.get(p) || -1e9)) / 320);
      ctx.font = '500 12px ' + FONT;
      if (b) {
        const Lb = Math.max(2, barMax * b / maxSz);
        ctx.fillStyle = 'rgba(66, 215, 125, ' + (0.32 + 0.55 * fb) + ')';
        ctx.fillRect(cx - pw / 2 - Lb, y + 3, Lb, rowH - 6);
        ctx.textAlign = 'left';
        ctx.fillStyle = fb > 0.05 ? '#d8ffe6' : '#42d77d';
        ctx.fillText(shares(b), 8, yc);
      } else if (fb > 0) {
        ctx.fillStyle = 'rgba(66, 215, 125, ' + (0.3 * fb) + ')';
        ctx.fillRect(cx - pw / 2 - 18, y + 3, 18, rowH - 6);
      }
      if (a) {
        const La = Math.max(2, barMax * a / maxSz);
        ctx.fillStyle = 'rgba(255, 97, 80, ' + (0.32 + 0.55 * fa) + ')';
        ctx.fillRect(cx + pw / 2, y + 3, La, rowH - 6);
        ctx.textAlign = 'right';
        ctx.fillStyle = fa > 0.05 ? '#ffe0da' : '#ff6150';
        ctx.fillText(shares(a), w - 8, yc);
      } else if (fa > 0) {
        ctx.fillStyle = 'rgba(255, 97, 80, ' + (0.3 * fa) + ')';
        ctx.fillRect(cx + pw / 2, y + 3, 18, rowH - 6);
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = (p === M.bb || p === M.ba) ? '#f2f0ea' : inSpread ? '#b07a2c' : '#ffb547';
      ctx.fillText(px2(p), cx, yc);
    }
    const ra = top - M.ba, rb = top - M.bb;
    if (ra >= 0 && rb < rows) {
      const ya = y0 + ra * rowH + rowH, yb = y0 + rb * rowH;
      ctx.strokeStyle = 'rgba(255, 181, 71, .85)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, ya - 0.5); ctx.lineTo(w, ya - 0.5);
      if (yb > ya) { ctx.moveTo(0, yb + 0.5); ctx.lineTo(w, yb + 0.5); }
      ctx.stroke();
    }
    // the lens: depth summed from the touch to the level under the pointer, which a click takes
    const q = lensOn ? local(depth.cv, w, h) : null;
    if (q && q.y >= y0 && q.y < y0 + rows * rowH) {
      const row = Math.floor((q.y - y0) / rowH), p = top - row, yy = y0 + row * rowH;
      ctx.strokeStyle = '#ffd79a'; ctx.lineWidth = 1; ctx.strokeRect(0.5, yy + 0.5, w - 1, rowH - 1);
      const verb = reduce ? '' : P.touch ? 'TAP: ' : 'CLICK: ';
      let label;
      if (p <= M.bb) { let s = 0; for (const [k, v] of M.bid) if (k >= p) s += v; label = verb + 'SELL ' + shares(s) + ' DOWN TO ' + px2(p); }
      else if (p >= M.ba) { let s = 0; for (const [k, v] of M.ask) if (k <= p) s += v; label = verb + 'BUY ' + shares(s) + ' UP TO ' + px2(p); }
      else label = 'INSIDE THE SPREAD ' + px2(M.ba - M.bb);
      tag(ctx, label, q.x - 40, yy > 30 ? yy - 22 : yy + rowH + 4, w);
    }
  }

  function drawChart(now, lensOn) {
    const { ctx, w, h } = chart;
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    const padR = 62, padT = 10, padB = 20;
    const plotW = w - padR, plotH = h - padT - padB;
    const narrow = w < 560;
    const nowX = Math.round(plotW * (narrow ? 0.62 : 0.70));
    const SPAN = narrow ? 60000 : 90000;
    const tL = now - SPAN;
    const X = t => ((t - tL) / SPAN) * nowX;
    let i0 = 0;
    while (i0 < hist.length - 1 && hist[i0].t < tL) i0++;
    let lo = Math.min(M.bb, M.ba), hi = Math.max(M.bb, M.ba);
    for (let i = i0; i < hist.length; i++) { if (hist[i].bb < lo) lo = hist[i].bb; if (hist[i].ba > hi) hi = hist[i].ba; }
    const mid = (M.bb + M.ba) / 2;
    if (mc) { lo = Math.min(lo, mid + mc.q.p05[MC_STEPS]); hi = Math.max(hi, mid + mc.q.p95[MC_STEPS]); }
    const padP = Math.max(2, (hi - lo) * 0.1);
    const tLo = lo - padP, tHi = hi + padP;
    if (!chart.hi) { chart.lo = tLo; chart.hi = tHi; }
    chart.lo += (tLo - chart.lo) * 0.06; chart.hi += (tHi - chart.hi) * 0.06;
    const span = Math.max(4, chart.hi - chart.lo);
    const Y = p => padT + ((chart.lo + span) - p) / span * plotH;

    const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200];
    let g = steps[steps.length - 1];
    for (const s of steps) if (span / s <= 7) { g = s; break; }
    ctx.font = '500 11px ' + FONT;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    for (let p = Math.ceil(chart.lo / g) * g; p <= chart.lo + span; p += g) {
      const y = Math.round(Y(p)) + 0.5;
      ctx.strokeStyle = 'rgba(255, 181, 71, .09)';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(plotW, y); ctx.stroke();
      ctx.fillStyle = '#8d8a83';
      ctx.fillText(px2(p), plotW + 8, y);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const marks = narrow ? [-60, -30, 0, 30] : [-90, -60, -30, 0, 15, 30];
    for (const s of marks) {
      const x = s <= 0 ? X(now + s * 1000) : nowX + (s / 30) * (plotW - nowX);
      ctx.strokeStyle = s === 0 ? 'rgba(255, 181, 71, .45)' : 'rgba(255, 181, 71, .07)';
      ctx.setLineDash(s === 0 ? [] : [2, 4]);
      ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, padT); ctx.lineTo(Math.round(x) + 0.5, padT + plotH); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = s === 0 ? '#ffb547' : '#8d8a83';
      ctx.fillText(s === 0 ? 'NOW' : (s > 0 ? '+' : '') + s + 's', Math.min(Math.max(x, 16), plotW - 16), h - 5);
    }
    if (hist.length - i0 > 1) {
      ctx.beginPath();
      ctx.moveTo(X(hist[i0].t), Y(hist[i0].ba));
      for (let i = i0 + 1; i < hist.length; i++) { ctx.lineTo(X(hist[i].t), Y(hist[i - 1].ba)); ctx.lineTo(X(hist[i].t), Y(hist[i].ba)); }
      ctx.lineTo(nowX, Y(M.ba)); ctx.lineTo(nowX, Y(M.bb));
      for (let i = hist.length - 1; i > i0; i--) { ctx.lineTo(X(hist[i].t), Y(hist[i].bb)); ctx.lineTo(X(hist[i].t), Y(hist[i - 1].bb)); }
      ctx.lineTo(X(hist[i0].t), Y(hist[i0].bb));
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 181, 71, .2)';
      ctx.fill();
      for (const [key, col] of [['ba', 'rgba(255, 97, 80, .95)'], ['bb', 'rgba(66, 215, 125, .95)']]) {
        ctx.strokeStyle = col; ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(X(hist[i0].t), Y(hist[i0][key]));
        for (let i = i0 + 1; i < hist.length; i++) { ctx.lineTo(X(hist[i].t), Y(hist[i - 1][key])); ctx.lineTo(X(hist[i].t), Y(hist[i][key])); }
        ctx.lineTo(nowX, Y(key === 'ba' ? M.ba : M.bb));
        ctx.stroke();
      }
    }
    for (let i = M.trades.length - 1; i >= 0; i--) {
      const tr = M.trades[i];
      if (tr.t < tL) break;
      const r = narrow ? 0.7 + Math.sqrt(tr.sz) * 0.32 : 1 + Math.sqrt(tr.sz) * 0.5;
      ctx.fillStyle = tr.side > 0 ? 'rgba(66, 215, 125, .55)' : 'rgba(255, 97, 80, .55)';
      ctx.beginPath(); ctx.arc(X(tr.t), Y(tr.px), r, 0, Math.PI * 2); ctx.fill();
    }
    if (mc) {
      const FX = k => nowX + (k / MC_STEPS) * (plotW - nowX);
      const band = (a, b, fill) => {
        ctx.beginPath();
        ctx.moveTo(FX(0), Y(mid));
        for (let k = 1; k <= MC_STEPS; k += 2) ctx.lineTo(FX(k), Y(mid + a[k]));
        for (let k = MC_STEPS; k >= 1; k -= 2) ctx.lineTo(FX(k), Y(mid + b[k]));
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      };
      band(mc.q.p95, mc.q.p05, 'rgba(255, 181, 71, .08)');
      band(mc.q.p75, mc.q.p25, 'rgba(255, 181, 71, .14)');
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 181, 71, .16)';
      for (const p of mc.paths) {
        ctx.beginPath(); ctx.moveTo(FX(0), Y(mid));
        for (let k = 3; k <= MC_STEPS; k += 3) ctx.lineTo(FX(k), Y(mid + p[k]));
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffd79a'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(FX(0), Y(mid));
      for (let k = 2; k <= MC_STEPS; k += 2) ctx.lineTo(FX(k), Y(mid + mc.q.p50[k]));
      ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255, 181, 71, .55)'; ctx.lineWidth = 1;
      for (const a of [mc.q.p05, mc.q.p95]) {
        ctx.beginPath(); ctx.moveTo(FX(0), Y(mid));
        for (let k = 2; k <= MC_STEPS; k += 2) ctx.lineTo(FX(k), Y(mid + a[k]));
        ctx.stroke();
      }
      ctx.font = '600 10px ' + FONT; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 181, 71, .85)';
      ctx.fillText('P95', plotW - 4, Y(mid + mc.q.p95[MC_STEPS]) - 8);
      ctx.fillText('P50', plotW - 4, Y(mid + mc.q.p50[MC_STEPS]) - 8);
      ctx.fillText('P5', plotW - 4, Y(mid + mc.q.p05[MC_STEPS]) + 9);
    }
    const yl = Y(M.last);
    ctx.fillStyle = '#ffb547';
    ctx.fillRect(plotW + 2, yl - 8, padR - 4, 16);
    ctx.fillStyle = '#000';
    ctx.font = '600 11px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(px2(M.last), plotW + 7, yl + 0.5);
    ctx.fillStyle = '#ffd79a';
    ctx.shadowColor = 'rgba(255, 181, 71, .9)'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(nowX, Y(mid), 3, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;

    // the lens: crosshair; in the past the quote at that moment, in the future the Monte Carlo odds
    const q = lensOn ? local(chart.cv, w, h) : null;
    if (q && q.x <= plotW && q.y >= padT && q.y <= padT + plotH) {
      const price = Math.round((chart.lo + span) - (q.y - padT) / plotH * span);
      ctx.strokeStyle = 'rgba(255, 215, 154, .55)'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(0, Math.round(q.y) + 0.5); ctx.lineTo(plotW, Math.round(q.y) + 0.5);
      ctx.moveTo(Math.round(q.x) + 0.5, padT); ctx.lineTo(Math.round(q.x) + 0.5, padT + plotH);
      ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#000'; ctx.fillRect(plotW + 2, q.y - 8, padR - 4, 16);
      ctx.strokeStyle = '#ffd79a'; ctx.strokeRect(plotW + 2.5, q.y - 7.5, padR - 5, 15);
      ctx.fillStyle = '#ffd79a'; ctx.font = '600 11px ' + FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(px2(price), plotW + 7, q.y + 0.5);
      let label;
      if (q.x > nowX && mc) {
        const k = clamp(Math.round((q.x - nowX) / (plotW - nowX) * MC_STEPS), 1, MC_STEPS);
        label = 'P(ABOVE ' + px2(price) + ' IN ' + (k * STEP_MS / 1000).toFixed(1) + 's) ' + Math.round(probAbove(k, price - mid) * 100) + '%';
      } else if (hist.length) {
        const t = tL + q.x / nowX * SPAN;
        let a = 0, b = hist.length - 1;
        while (a < b) { const m = (a + b + 1) >> 1; if (hist[m].t <= t) a = m; else b = m - 1; }
        const s = hist[a];
        label = ((t - now) / 1000).toFixed(1) + 's  BID ' + px2(s.bb) + '  ASK ' + px2(s.ba);
      }
      if (label) tag(ctx, label, q.x + 12, q.y - 28 < padT ? q.y + 10 : q.y - 28, plotW, '600 11px ' + FONT);
    }
  }

  /* ---------- quote line and tape ---------- */
  const q = { last: $('q-last'), chg: $('q-chg'), bid: $('q-bid'), ask: $('q-ask'), bsz: $('q-bsz'), asz: $('q-asz'), spr: $('q-spr'), bp: $('q-bp'), vol: $('q-vol'), mc: $('q-mc') };
  const prevQ = { bb: 0, ba: 0, last: 0 }, dSpr = $('d-spr');
  const flash = (el, cls) => { el.classList.remove('mh-flash-up', 'mh-flash-down'); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 260); };
  function updateQuote() {
    const chg = M.last - M.open;
    q.last.textContent = px2(M.last);
    q.last.className = M.last > prevQ.last ? 'mh-up' : M.last < prevQ.last ? 'mh-down' : q.last.className;
    q.chg.textContent = (chg >= 0 ? '+' : '-') + px2(Math.abs(chg)) + ' ' + (chg >= 0 ? '+' : '-') + (Math.abs(chg) / M.open * 100).toFixed(2) + '%';
    q.chg.className = 'mh-chg' + (chg > 0 ? ' mh-up' : chg < 0 ? ' mh-down' : '');
    if (M.bb !== prevQ.bb) { q.bid.textContent = px2(M.bb); if (!reduce && prevQ.bb) flash(q.bid, M.bb > prevQ.bb ? 'mh-flash-up' : 'mh-flash-down'); }
    if (M.ba !== prevQ.ba) { q.ask.textContent = px2(M.ba); if (!reduce && prevQ.ba) flash(q.ask, M.ba > prevQ.ba ? 'mh-flash-up' : 'mh-flash-down'); }
    q.bsz.textContent = shares(M.bid.get(M.bb) || 0);
    q.asz.textContent = shares(M.ask.get(M.ba) || 0);
    q.spr.textContent = px2(M.ba - M.bb);
    dSpr.textContent = px2(M.ba - M.bb);
    q.bp.textContent = ((M.ba - M.bb) / ((M.ba + M.bb) / 2) * 1e4).toFixed(1) + ' bp';
    q.vol.textContent = shares(M.vol);
    if (mc) {
      const mid = (M.bb + M.ba) / 2;
      q.mc.textContent = px2(mid + mc.q.p05[MC_STEPS]) + ' / ' + px2(mid + mc.q.p50[MC_STEPS]) + ' / ' + px2(mid + mc.q.p95[MC_STEPS]);
    }
    prevQ.bb = M.bb; prevQ.ba = M.ba; prevQ.last = M.last;
  }
  const tape = $('tape'), tCount = $('t-count'), pending = [];
  let live = false;
  M.onTrade = tr => { if (live) pending.push(tr); };
  const tapeRow = (tr, fresh) => {
    const li = document.createElement('li');
    li.className = (tr.side > 0 ? 'is-buy' : 'is-sell') + (fresh && !reduce ? ' is-new' : '');
    li.innerHTML = '<time>' + wall(tr.t) + '</time><b>' + px2(tr.px) + '</b><span>' + shares(tr.sz) + '</span><i>' + (tr.side > 0 ? 'B' : 'S') + '</i>';
    if (fresh && !reduce) setTimeout(() => li.classList.remove('is-new'), 60);
    return li;
  };
  function flushTape() {
    const max = Math.max(8, Math.floor(tape.parentElement.clientHeight / 18));
    for (const tr of pending.splice(0)) tape.prepend(tapeRow(tr, true));
    while (tape.children.length > max) tape.lastElementChild.remove();
    tCount.textContent = M.prints.toLocaleString('en-US') + ' PRINTS';
  }

  /* ---------- fast-forward: the market keeps trading while nobody watches (up to 92 s of it is simulated) ---------- */
  const RATE = 36;
  function fastForward(from, to) {
    live = false;
    for (let t = Math.max(from, to - 92000); t < to; t += STEP_MS) {
      const n = Math.round(RATE * STEP_MS / 1000 * (0.4 + rnd() * 1.2));
      for (let i = 0; i < n; i++) simEvent(t + rnd() * STEP_MS);
      hist.push({ t, bb: M.bb, ba: M.ba });
    }
    while (hist.length > 1400) hist.shift();
    const secs = Math.min(60, Math.floor((to - from) / 1000));
    for (let s = 0; s < secs; s++) { for (let k = 0; k < 5; k++) stepMarket(0); recordHist(); }
    pending.length = 0;
    tape.textContent = '';
    for (const tr of M.trades.slice(-40)) tape.prepend(tapeRow(tr, false));
    runMC(to);
    live = true;
  }
  // warm-up: 90 s of history before the first frame
  const t1 = performance.now();
  fastForward(t1 - 92000, t1);
  M.open = hist[0] ? (hist[0].bb + hist[0].ba) >> 1 : M.last;

  const measureLens = () => { lensR = (lensEl.offsetWidth || 112) / 2; };
  const resize = () => { fitCanvas(depth.cv, depth); fitCanvas(chart.cv, chart); fitCanvas(mapS.cv, mapS); layoutMap(); measureLens(); };
  resize();

  if (reduce) {
    let queued = false;
    const drawAll = () => {
      queued = false;
      const now = performance.now(), on = moveLens(now, 1);
      drawMap(now, on); drawDepth(now, on); drawChart(now, on); updateTip(now, on);
    };
    requestFrame = () => { if (!queued) { queued = true; requestAnimationFrame(drawAll); } };
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(() => { resize(); requestFrame(); });
      ro.observe(depth.cv); ro.observe(chart.cv); ro.observe(mapS.cv);
    } else window.addEventListener('resize', () => { resize(); requestFrame(); });
    window.addEventListener('scroll', requestFrame, { passive: true });
    updateQuote(); flushTape(); drawAll();
    if (document.fonts) document.fonts.ready.then(() => { layoutMap(); requestFrame(); });
    return;
  }

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(resize);
    ro.observe(depth.cv); ro.observe(chart.cv); ro.observe(mapS.cv);
  } else window.addEventListener('resize', resize);
  if (document.fonts) document.fonts.ready.then(layoutMap);

  mapS.cv.addEventListener('click', e => {
    const r = mapS.cv.getBoundingClientRect();
    shockAt((e.clientX - r.left - mapS.ox) / mapS.m, (e.clientY - r.top - mapS.oy) / mapS.m, performance.now());
  });
  depth.cv.addEventListener('click', e => {
    if (!depth.rows) return;
    const r = depth.cv.getBoundingClientRect(), row = Math.floor((e.clientY - r.top - depth.y0) / depth.rowH);
    if (row >= 0 && row < depth.rows) sweepTo(depth.top - row, performance.now());
  });

  // the word builds itself left to right, tickers decoding as they land; it plays the first time the panel is seen
  let introDone = false;
  const playIntro = now => {
    const intro = now + 120;
    for (const t of tiles) { t.appear = intro + (t.x / GW) * 700 + rnd() * 160; t.scr = t.appear + 300; }
    // now and then one letter's tickers re-decode
    const glitch = () => {
      if (letters.length) {
        const li = Math.floor(rnd() * letters.length), at = performance.now();
        for (const t of tiles) if (t.sec === letters[li].sec) t.scr = at + 160 + rnd() * 260;
      }
      setTimeout(glitch, 6000 + rnd() * 5000);
    };
    setTimeout(glitch, 5000);
  };

  live = true;
  let lastT = t1, acc = 0, burst = 1, lastSample = t1, lastDraw = 0, lastUI = 0, lastMkt = t1, lastHist = t1;
  let running = false, visible = !('IntersectionObserver' in window);
  const loop = now => {
    if (!visible || document.hidden) { running = false; return; }
    if (now - lastT > 500) { fastForward(lastT, now); lastT = lastSample = lastMkt = lastHist = now; }
    const dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    if (rnd() < dt * 0.22) burst = 2 + rnd() * 2.2;
    burst += (1 - burst) * Math.min(1, dt * 0.9);
    acc += RATE * burst * dt * (0.5 + rnd());
    while (acc >= 1) { simEvent(now); acc -= 1; }
    for (let i = orderQ.length - 1; i >= 0; i--) {
      if (orderQ[i].at > now) continue;
      marketOrder(orderQ[i].side, now, orderQ[i].sz); orderQ.splice(i, 1); maintain();
    }
    if (now - lastSample >= STEP_MS) {
      if (now - lastSample > 1000) lastSample = now - STEP_MS;
      while (now - lastSample >= STEP_MS) { lastSample += STEP_MS; hist.push({ t: lastSample, bb: M.bb, ba: M.ba }); }
      while (hist.length > 1400) hist.shift();
    }
    if (now - lastMkt >= 200) { lastMkt = now; stepMarket(now); }
    if (now - lastHist >= 1000) { lastHist = now; recordHist(); }
    if (!mc || now - mc.t > 2000) runMC(now);
    const on = moveLens(now, dt);
    if (now - lastDraw >= 30) { drawMap(now, on); drawDepth(now, on); drawChart(now, on); updateTip(now, on); lastDraw = now; }
    if (now - lastUI >= 110) { updateQuote(); flushTape(); lastUI = now; }
    requestAnimationFrame(loop);
  };
  const start = () => {
    if (running || !visible || document.hidden) return;
    running = true;
    if (!introDone) { introDone = true; playIntro(performance.now()); }
    requestAnimationFrame(loop);
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) start();
      else { tip.classList.remove('is-on'); lensEl.classList.remove('is-on'); }
    }).observe(root);
  }
  document.addEventListener('visibilitychange', start);
  updateQuote();
  start();
})();

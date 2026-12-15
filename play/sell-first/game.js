/* Sell First. You run prime brokerage risk at Harrowgate & Lisle (invented). Your best client, the Lodestone
   Family Office (invented), holds enormous positions in six stocks through total return swaps with six banks, and
   each bank sees only its own slice. On Monday evening one of the stocks announces a $3bn share sale. By Thursday
   the client can't meet its margin calls and the banks talk about a standstill. The real case behind it is Archegos
   Capital Management, 22 to 26 March 2021. Every person, firm and stock in the game is made up; the facts in the
   post-mortem are not.
   Sources: the post-mortem facts (Archegos, ViacomCBS's share sale and falls, the margin calls, the banks' meeting
   and block sales, Credit Suisse's and Nomura's losses, the Credit Suisse report on limit breaches, the founder's
   conviction and sentence, the 2023 UBS takeover) come from the fact list the site owner supplied for this game.
   The execution figures in "The lesson" come from my optimal execution lab page
   (website/content/projects/optimal-execution.md). Everything else in the model is invented for the game. */
(function () {
  "use strict";
  const { h, money, clamp, box, meter, kv, spark } = Term;
  const bn = (v, dp) => money(v * 1e9, dp == null ? {} : { dp });
  const pc = (v, dp = 0) => (v * 100).toFixed(dp) + "%";
  const chg = v => (v >= 0 ? "+" : "") + (v * 100).toFixed(1) + "%";
  const f1 = v => (Math.abs(v) < 0.05 ? "0.0" : v.toFixed(1));
  const usd = v => "$" + v.toFixed(2);
  const amt = v => (Math.abs(v) >= 1 ? bn(v, 2) : bn(v));   // $1.84bn, but $224m

  const G = Term.game({
    slug: "sell-first",
    title: "Sell First",
    kicker: "Six banks, one client, one exit",
    logline: "You run prime brokerage risk at Harrowgate &amp; Lisle. Your best client, Ambrose Kell's family office, owns enormous slices of six stocks through swaps with six banks, and each bank sees only its own slice. On Monday evening one of those stocks announces a $3bn share sale. By Thursday, somebody is going to sell first.",
    clock: { startOfDay: 7 * 60, days: ["Mon", "Tue", "Wed", "Thu", "Fri"], msPerMinute: 420, speeds: [1, 2, 4] },
    castOrder: ["gideon", "ingrid", "sal", "wendy", "ambrose", "nadia", "dev", "vince"],
    cast: {
      gideon: { name: "Gideon Marsh", role: "Head of prime services", firm: "Harrowgate & Lisle", bio: "Brought Lodestone in. Thinks of Ambrose as family, the kind that pays $180m a year in fees.", mood: "smile",
        face: { skin: 0.14, hair: "slick", hairTone: 0.78, age: 0.68, top: "suit", tie: true, jaw: 0.72, brows: 0.45, head: 0.62, mouth: 0.6 } },
      ingrid: { name: "Ingrid Vos", role: "Chief risk officer", firm: "Harrowgate & Lisle", bio: "Has counted the days Lodestone has spent over its limits. She found it soothing.",
        face: { skin: 0.06, hair: "bob", hairTone: 0.92, glasses: "square", top: "blazer", tie: false, age: 0.52, head: 0.4, mouth: 0.35, brows: 0.7 } },
      sal: { name: "Sal Benedetto", role: "Head of block trading", firm: "Harrowgate & Lisle", bio: "Wants a number. Any number. Preferably now.",
        face: { skin: 0.32, hair: "buzz", hairTone: 0.18, beard: "stubble", top: "vest", tie: false, headset: true, age: 0.45, jaw: 0.88, nose: 0.65 } },
      wendy: { name: "Wendy Tolbert", role: "Compliance", firm: "Harrowgate & Lisle", bio: "Reads everything you type. Would prefer you typed less.",
        face: { skin: 0.72, hair: "bun", hairTone: 0.06, glasses: "round", top: "blazer", tie: false, age: 0.4, mouth: 0.4 } },
      ambrose: { name: "Ambrose Kell", role: "Founder", firm: "Lodestone Family Office", bio: "Charming, generous and absolutely certain. Doesn't believe in diversification.", mood: "smile",
        face: { skin: 0.42, hair: "receding", hairTone: 0.5, top: "turtleneck", tie: false, age: 0.6, mouth: 0.72, brows: 0.35, head: 0.55, jaw: 0.55 } },
      nadia: { name: "Nadia Ferreira", role: "Chief financial officer", firm: "Lodestone Family Office", bio: "Knows the real numbers. Sends them from her personal account.",
        face: { skin: 0.5, hair: "long", hairTone: 0.12, top: "sweater", tie: false, earring: true, age: 0.34 } },
      dev: { name: "Dev Malhotra", role: "Head of prime risk", firm: "Beaumont Rhys", bio: "Your friend from your first job. Shares a little more than he should.",
        face: { skin: 0.64, hair: "side", hairTone: 0.04, glasses: "thick", top: "suit", tie: false, beard: "goatee", age: 0.4 } },
      vince: { name: "Vince Delacroix", role: "Head of prime risk", firm: "Ashdown Marr", bio: "Fully aligned with everyone, on everything, always.", mood: "grin",
        face: { skin: 0.2, hair: "slick", hairTone: 0.08, top: "suit", tie: true, mouth: 0.85, jaw: 0.78, age: 0.33, brows: 0.55 } },
      kip: { name: "Kip Thornton", role: "Head of prime risk", firm: "Corrigan Hale", extra: true,
        face: { skin: 0.1, hair: "side", hairTone: 0.86, top: "vest", tie: false, age: 0.3, jaw: 0.7 } },
      gemma: { name: "Gemma Price", role: "Head of prime risk", firm: "Ludlow Finch", extra: true,
        face: { skin: 0.26, hair: "ponytail", hairTone: 0.48, top: "blazer", tie: false, age: 0.32 } },
      alistair: { name: "Alistair Bram", role: "Chief risk officer", firm: "Thistlewood", extra: true,
        face: { skin: 0.08, hair: "bald", hairTone: 0.8, beard: "full", glasses: "round", top: "suit", tie: true, age: 0.82, brows: 0.75 } },
    },
    how: [
      "Your desk shows <b>your slice</b> of Lodestone's book: what he owes you, his margin, and what you would lose if you had to sell it all today.",
      "Monday to Wednesday pass in a few decisions each. From Thursday's open the clock runs: Space pauses; 1×, 2× and 4× speed it up.",
      "Every block sold moves the price for the next one. You can't see the other banks' books, only the tape and their group chat.",
      "Answer messages with the number keys. Your score is what Harrowgate loses: lower is better.",
    ],
    endings: [
      { id: "first", title: "Sold first", hint: "Be the first bank to sell, whatever you agreed to." },
      { id: "margin", title: "Margin call in time", hint: "Ask for real margin after the news and before the crash, without losing him." },
      { id: "walked", title: "The client walked", hint: "Tighten his terms on Monday, before anyone has a reason to." },
      { id: "standstill", title: "The standstill", hint: "Agree to the standstill, and keep your word." },
      { id: "fire", title: "Fire sale", hint: "Sell the whole book in one go." },
      { id: "doubled", title: "Doubled down", hint: "Give him more room, or more time, when he asks mid-week." },
      { id: "crowd", title: "Sold with the crowd", hint: "Sell when everyone else does." },
    ],
    score: { label: "Harrowgate's loss", better: "lower", fmt: v => money(v * 1e6) },
  });

  const T = G.time, R = G.rand;
  const M = (d, hhmm) => T.m(d, hhmm);
  const SOD = 7 * 60;
  const dayOf = t => Math.floor((SOD + t) / 1440);
  const minOf = t => (SOD + t) % 1440;                       // minute of the day
  const isReg = t => { const m = minOf(t); return dayOf(t) <= 4 && m >= 570 && m < 960; };   // 09:30 to 16:00
  const blockOpen = t => { const d = dayOf(t), m = minOf(t); return (d === 3 && m >= 720 && m < 1230) || (d === 4 && m >= 300 && m < 960); };
  const volMult = t => (dayOf(t) === 3 ? 3 : dayOf(t) === 4 ? 5 : 1);
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const AT = {
    missed: M(3, "11:30"), known: M(3, "13:45"), call: M(3, "16:30"), thuNight: M(3, "21:00"),
    friPre: M(4, "05:00"), friOpen: M(4, "09:30"), friClose: M(4, "16:00"),
  };

  /* ---------- the six stocks ($bn; adv is a normal day's trading, tot is Lodestone's total across all banks) ---------- */
  const ST = [
    { tk: "FTLT", name: "Footlight Media", note: "Film studio, cable channels, a streaming service", px: 98.40, adv: 1.6, tot: 14, tue: [0.93, 0.91], wed: [0.9, 0.77] },
    { tk: "WLDN", name: "Wildacre Networks", note: "Nature documentaries and eleven cooking channels", px: 44.10, adv: 1.2, tot: 10, tue: [0.975, 0.955], wed: [0.95, 0.88] },
    { tk: "LNTR", name: "Lantern Tutoring", note: "Online tutoring; Beijing, listed in New York", px: 141.00, adv: 1.0, tot: 9, tue: [0.99, 0.98], wed: [0.97, 0.95] },
    { tk: "RVBD", name: "Riverbird Music", note: "Music streaming; Shenzhen, listed in New York", px: 31.60, adv: 0.8, tot: 8, tue: [0.985, 0.975], wed: [0.965, 0.94] },
    { tk: "KTFN", name: "Kitefin Search", note: "Search engine; Beijing, listed in New York", px: 288.00, adv: 2.5, tot: 11, tue: [0.995, 0.985], wed: [0.98, 0.965] },
    { tk: "BRMB", name: "Bramble Outlets", note: "Discount online shopping; Guangzhou, listed in New York", px: 26.80, adv: 0.9, tot: 8, tue: [0.98, 0.97], wed: [0.965, 0.95] },
  ];
  for (const s of ST) Object.assign(s, { p: s.px, advSh: s.adv / s.px, cum: 0, tgt: s.px, open: s.px, close: s.px, prev: s.px, thu: R.range(0.955, 0.975) });
  const TOTAL = ST.reduce((a, s) => a + s.tot, 0);

  /* ---------- the six banks ---------- */
  const BK = {
    you: { name: "Harrowgate & Lisle", short: "Harrowgate", who: null, book: 14, m: 0.10 },
    corrigan: { name: "Corrigan Hale", short: "Corrigan", who: "kip", book: 13, m: 0.10 },
    beaumont: { name: "Beaumont Rhys", short: "Beaumont", who: "dev", book: 11, m: 0.10 },
    ludlow: { name: "Ludlow Finch", short: "Ludlow", who: "gemma", book: 7, m: 0.10 },
    thistle: { name: "Thistlewood", short: "Thistlewood", who: "alistair", book: 6, m: 0.10 },
    ashdown: { name: "Ashdown Marr", short: "Ashdown", who: "vince", book: 9, m: 0.075 },
  };
  const BIDS = Object.keys(BK);
  const val = b => b.sh.reduce((a, q, i) => a + q * ST[i].p, 0);
  for (const id of BIDS) {
    const b = BK[id];
    Object.assign(b, { id, sh: ST.map(s => s.tot * b.book / TOTAL / s.px), proc: 0, first: null, next: 0, algo: 0, blocks: 0, done: false, outed: false });
    b.D = val(b) * (1 - b.m);
    b.v0 = val(b);
  }
  const YOU = BK.you;
  // How each rival behaves once Lodestone defaults. Drawn up front so ?seed= replays them.
  BK.corrigan.plan = { notice: null, start: M(3, "14:30") + R.int(0, 13) * 15, frac: 0.45, gap: [45, 90] };
  BK.ashdown.plan = { notice: null, start: R.chance(0.5) ? M(3, "18:30") + R.int(0, 105) : M(4, "05:10") + R.int(0, 40), frac: 0.45, gap: [40, 70] };
  BK.ludlow.plan = { notice: null, start: null, herd: R.int(2, 3), frac: 0.5, gap: [40, 55] };
  BK.beaumont.plan = { notice: null, start: null, comm: M(4, "08:30") + R.int(0, 8) * 15, frac: 0.3, gap: [55, 70] };
  BK.thistle.plan = { notice: null, start: null, late: M(4, "13:00") + R.int(0, 90) };

  /* ---------- state ---------- */
  const S = {
    phase: "mon", over: false, walked: false, skipping: false, jumping: false, evening: false, goHome: null,
    goodwill: 3, patience: 70, trust: 100,
    paid: 0, unpaid: 0, kellCash: 9.0, collateral: 0,
    ext: { mon: false, tue: false, wed: false, thu: false }, monExtra: null, tueExtra: null,
    marginEarly: false, marginLog: [], moved: 0, movedVal: 0,
    escalated: null, preapproved: false, committeeMet: null, limits: null, promised: false,
    hedge: null, know: { banks: false, dev: false, total: null, told: false, groupSizes: false },
    defaulted: false, known: false, noticeAt: null, noticeEff: null, agree: null, callDone: false, standstill: false,
    prepped: false, broke: false, beforeCall: false,
    algo: 0, pending: null, fire: false, v0: null, D0: null, sh0: null, pd: null, prints: [], hist: [], calls: [],
    soldByOpen: null, used: {}, cool: {}, busy: {}, said: {}, ftMon: ST[0].px, groupAsked: 0,
  };
  S.daysMon = { mine: YOU.sh[0] / ST[0].advSh, all: BIDS.reduce((a, id) => a + BK[id].sh[0], 0) / ST[0].advSh };
  window.__sf = { S, BK, ST };            // for the playtest driver

  /* ---------- the market ---------- */
  // Price impact. A block of x days of normal volume sells at a discount d0 + a·x + g·x² + b·X, where X is how
  // much has already been sold into that stock since the default. Afterwards the market reprices by lam·d.
  const K = { d0: 0.02, a: 0.02, g: 0.03, b: 0.03, lam: 0.14, kd: 1.0e-5, kap: 0.04, sig: 0.0007, cap: 0.7 };
  window.__sf.K = K;
  function disc(s, q, extraX = 0) { const x = q / s.advSh; return Math.min(K.cap, K.d0 + K.a * x + K.g * x * x + K.b * (s.cum + extraX)); }
  function quote(b, frac) {
    let v = 0, mv = 0;
    ST.forEach((s, i) => { const q = b.sh[i] * frac; if (q <= 1e-9) return; v += q * s.p * (1 - disc(s, q)); mv += q * s.p; });
    return { v, mv, d: mv > 0 ? 1 - v / mv : 0 };
  }
  function sellBlock(b, frac, t) {
    let v = 0, mv = 0, xs = 0;
    ST.forEach((s, i) => {
      const q = b.sh[i] * frac;
      if (q <= 1e-9) return;
      const d = disc(s, q);
      v += q * s.p * (1 - d); mv += q * s.p; xs += q / s.advSh;
      s.p *= 1 - K.lam * d; s.cum += q / s.advSh; b.sh[i] -= q;
    });
    b.proc += v; b.blocks++;
    if (b.first == null) b.first = t;
    const pr = { t, bank: b.id, v, mv, d: mv > 0 ? 1 - v / mv : 0, x: xs / ST.length, ft: ST[0].p, n: S.prints.length + 1 };
    S.prints.push(pr);
    return pr;
  }
  function algoSell(b, rate, t) {
    let v = 0;
    ST.forEach((s, i) => {
      if (b.sh[i] <= 1e-9) return;
      const q = Math.min(b.sh[i], rate * volMult(t) * s.advSh / 390);
      v += q * s.p; b.sh[i] -= q; s.cum += 0.5 * q / s.advSh; s.p *= 1 - K.kap * q / s.advSh;
    });
    if (v <= 0) return;
    b.proc += v; b.algoV = (b.algoV || 0) + v;
    if (b.first == null) b.first = t;
  }
  // What is left, priced as four blocks next week, behind everything the other banks still have to sell.
  function residual(b) {
    return b.sh.reduce((a, q, i) => {
      if (q <= 1e-9) return a;
      const s = ST[i];
      const others = BIDS.reduce((x, id) => x + (BK[id] === b ? 0 : BK[id].sh[i]), 0) / s.advSh;
      return a + q * s.p * (1 - disc(s, q / 4, others));
    }, 0);
  }
  const lossOf = b => Math.max(0, b.D - b.proc - residual(b));
  function hedgeValue() { return S.hedge ? S.hedge.legs.reduce((a, L) => a + L.units * Math.max(0, L.k - ST[L.i].p), 0) : 0; }
  const myLoss = () => lossOf(YOU) + (S.hedge ? S.hedge.cost - hedgeValue() : 0);
  // The number on the desk: sell everything you still hold in one block now. Before the default, that's the hypothetical.
  const lossNow = () => Math.max(0, YOU.D - YOU.proc - quote(YOU, 1).v) + (S.hedge ? S.hedge.cost - hedgeValue() : 0);
  const left = () => {
    if (!S.sh0) return 1;
    const all = S.sh0.reduce((a, q, i) => a + q * S.pd[i], 0);
    return all > 1e-9 ? YOU.sh.reduce((a, q, i) => a + q * S.pd[i], 0) / all : 0;
  };
  const sellers = () => BIDS.filter(id => BK[id].first != null).sort((a, b) => BK[a].first - BK[b].first);
  const rankOf = id => { const i = sellers().indexOf(id); return i < 0 ? null : i + 1; };
  const marginPct = () => { const v = val(YOU); return v > 0 ? (v - YOU.D) / v : 0; };

  function openDay(d) {
    for (const s of ST) {
      s.prev = s.p;
      if (d === 0) s.tgt = s.p * (1 + R.gauss() * 0.004);
      else if (d === 1) { s.tgt = s.p * s.tue[1]; s.p *= s.tue[0]; }
      else if (d === 2) { s.tgt = s.p * s.wed[1]; s.p *= s.wed[0]; }
      else if (d === 3) { s.tgt = s.p * s.thu; s.p *= 0.985; }
      s.open = s.p;
    }
  }
  // Variation margin at Tuesday's and Wednesday's close: every bank asks for its margin back, and Lodestone pays.
  function dailyCalls(d) {
    for (const id of BIDS) {
      const b = BK[id], need = b.D - (1 - b.m) * val(b);
      if (need <= 0.001) continue;
      if (id === "you" && d === 2 && S.ext.wed) { S.unpaid += need; S.calls.push({ d, need, paid: 0 }); continue; }
      b.D -= need; S.kellCash -= need;
      if (id === "you") { S.paid += need; S.calls.push({ d, need, paid: need }); }
    }
    if (d === 2 && marginPct() >= 0.195 && YOU.m >= 0.2) S.marginEarly = true;
  }
  function defaultNow(t) {
    S.defaulted = true;
    S.v0 = val(YOU); S.D0 = YOU.D; S.sh0 = YOU.sh.slice(); S.pd = ST.map(s => s.p);
    S.daysDef = { mine: YOU.sh[0] / ST[0].advSh, all: BIDS.reduce((a, id) => a + BK[id].sh[0], 0) / ST[0].advSh };
    for (const id of BIDS) BK[id].Ddef = BK[id].D;
    BK.corrigan.plan.notice = t + 45;
  }
  // The lenders' call at 16:30 sets what the others do next.
  function worldCall(t) {
    if (S.callDone) return;
    S.callDone = true;
    const formed = S.agree !== "no";
    S.standstill = formed;
    BK.ashdown.plan.notice = t + 15; BK.ludlow.plan.notice = t + 30; BK.thistle.plan.notice = t + 60;
    BK.beaumont.plan.notice = BK.beaumont.plan.comm; BK.beaumont.plan.start = BK.beaumont.plan.comm + 30;
    if (formed) BK.thistle.plan.start = BK.thistle.plan.late;
    else { BK.thistle.plan.start = AT.friOpen; BK.ludlow.plan.herd = Math.max(1, BK.ludlow.plan.herd - 1); }
    if (S.noticeEff == null && !S.ext.thu && !S.walked) { S.noticeAt = t; S.noticeEff = t + 30; }
  }
  function rivals(t) {
    if (!S.defaulted) return;
    const started = sellers();
    for (const id of BIDS) {
      if (id === "you") continue;
      const b = BK[id], P = b.plan;
      if (b.done) continue;
      if (val(b) < 0.03 * b.v0) { b.done = true; b.algo = 0; continue; }
      if (P.notice == null || t < P.notice) continue;
      if (id === "ludlow" && P.start == null && started.filter(x => x !== "ludlow").length >= P.herd) P.start = t + 25;
      if (id === "thistle") { if (P.start != null && t >= P.start && isReg(t)) b.algo = 0.25; continue; }
      if (P.start == null || t < P.start || !blockOpen(t) || t < b.next) continue;
      if (id === "beaumont" && !isReg(t)) continue;
      const pr = sellBlock(b, P.frac, t);
      b.next = t + R.int(P.gap[0], P.gap[1]);
      onPrint(pr);
    }
  }
  // Chart samples every 15 minutes of trading, plus Thursday evening and Friday before the open (171 in all).
  function sample(t) {
    const d = dayOf(t), m = minOf(t);
    if (d > 4 || m % 15 !== 0) return;
    const reg = m >= 570 && m <= 960, ext = (d === 3 && m > 960 && m <= 1230) || (d === 4 && m >= 300 && m < 570);
    if (reg || ext) S.hist.push({ t, p: ST.map(s => s.p) });
  }
  // One game minute of the world.
  function step(t) {
    const d = dayOf(t), m = minOf(t);
    if (d > 4) return;
    if (m === 570 && d <= 3) openDay(d);
    if (t === AT.missed) defaultNow(t);
    if (t === AT.known) S.known = true;
    if (t === AT.call + 1 && !S.callDone && (S.walked || S.skipping)) worldCall(AT.call);   // the call happens without you
    if (isReg(t)) {
      if (!S.defaulted) for (const s of ST) s.p += (s.tgt - s.p) * 0.015 + R.gauss() * s.p * 0.0005;
      else {
        for (let i = 0; i < ST.length; i++) {
          const s = ST[i], over = BIDS.reduce((a, id) => a + BK[id].sh[i], 0) / s.advSh;
          s.p *= Math.exp(-(S.known ? K.kd * over : 0) + R.gauss() * K.sig);
        }
        for (const id of BIDS) {
          const b = BK[id];
          const rate = id === "you" ? (S.noticeEff != null && t >= S.noticeEff ? S.algo : 0) : b.algo;
          if (rate <= 0) continue;
          const was = b.first;
          algoSell(b, rate, t);
          if (id === "you" && was == null && b.first != null && live()) myFirstReaction({ t });
        }
      }
    }
    if (m === 960) { for (const s of ST) s.close = s.p; if (d === 1 || d === 2) dailyCalls(d); }
    if (t === AT.friOpen && S.sh0) S.soldByOpen = 1 - left();
    rivals(t);
    sample(t);
  }

  /* ---------- talking ---------- */
  const pend = [];
  function say(who, text, o) { const p = G.chat.say(who, text, o); pend.push(p); return p; }
  const ask = (who, text, choices, o) => G.chat.ask(who, text, choices, o);
  const group = (who, text, o = {}) => say(who, text, Object.assign({ thread: "lenders" }, o));
  async function settle() { while (pend.length) await Promise.all(pend.splice(0)); }
  const live = () => !S.over && !S.walked && !S.skipping;
  const gw = d => { S.goodwill = clamp(S.goodwill + d, -5, 5); };
  const pat = d => { S.patience = clamp(S.patience + d, 0, 100); };
  const totalNow = () => BIDS.reduce((a, id) => a + val(BK[id]), 0);
  const totalDays = i => BIDS.reduce((a, id) => a + BK[id].sh[i], 0) / ST[i].advSh;
  const myDays = i => YOU.sh[i] / ST[i].advSh;
  const ftDrop = () => 1 - ST[0].p / ST[0].px;
  const kr = () => (S.know.total === "group" ? S.know.ratio : 1);   // the group's sizes include Ashdown's "like five"

  // Early in the week, time jumps from one decision to the next, a minute at a time so the market keeps up.
  function jumpTo(t) {
    if (T.now() >= t) return;
    S.jumping = true;
    while (T.now() < t && !G.ended) T.skip(1);
    S.jumping = false;
    render();
  }
  async function beat(t, fn) {
    if (!live()) return;
    await settle();
    if (!live()) return;
    jumpTo(t);
    if (!live()) return;
    await fn();
  }
  async function evening(d, until) {
    if (!live()) return;
    await settle();
    S.evening = true;
    G.objective(`<b>${DAYS[d]} evening</b> Use the desk if you need to, then go home. The day ends at ${T.short(until)}.`);
    render();
    await new Promise(res => { S.goHome = res; T.at(until, res); });
    S.evening = false; S.goHome = null;
    render();
    await settle();
  }

  function addSwaps(parts, m) {
    let amt = 0;
    for (const [i, a] of parts) { YOU.sh[i] += a / ST[i].p; amt += a; }
    YOU.D += amt * (1 - m);
    YOU.v0 += amt;
  }
  function moveToAshdown(frac) {
    const a = BK.ashdown;
    let mv = 0;
    ST.forEach((s, i) => { const q = YOU.sh[i] * frac; YOU.sh[i] -= q; a.sh[i] += q; mv += q * s.p; });
    const dd = YOU.D * frac;
    YOU.D -= dd; a.D += dd; a.v0 += mv;
    S.movedVal += mv;
    return mv;
  }
  // Ask for margin m now. Returns what he paid.
  function callTo(m, share = 1) {
    const need = Math.max(0, YOU.D - (1 - m) * val(YOU));
    const paid = need * share;
    YOU.D -= paid; S.paid += paid; S.kellCash -= paid;
    if (share < 1) S.unpaid += need - paid;
    return paid;
  }

  /* ---------- Monday ---------- */
  async function ingridLimits() {
    const a = await G.decide({ from: "ingrid", title: "Lodestone: 163 days over the limit", meta: "Monday, 7:15 am",
      body: `<p>Your Lodestone book has been over the single-client limit on 163 consecutive days. I counted. It was soothing.</p><p>Your Footlight swaps alone are ${myDays(0).toFixed(1)} days of the stock's normal trading volume. The limit for any one stock is half a day. The whole book is ${bn(val(YOU))} against ${bn(val(YOU) - YOU.D)} of margin: ${pc(marginPct())}.</p><p>I'd like to understand why. In writing, ideally today.</p>`,
      options: [
        { id: "normal", label: "The limits were set for normal clients", detail: "Ambrose is not a normal client." },
        { id: "gideon", label: "Gideon signed the exceptions", detail: "True. Eleven times." },
        { id: "fix", label: "I'll fix it this week", detail: "Ingrid will remember you said this." },
        { id: "committee", label: "Take it to the risk committee", detail: "It meets on Wednesday at 2. Gideon will hear about it." },
      ] });
    S.limits = a;
    G.chat.me({ normal: "The limits were set for normal clients. Ambrose is not a normal client.", gideon: "Gideon signed the exceptions.", fix: "I'll fix it this week.", committee: "Let's take Lodestone to the risk committee." }[a], { thread: "ingrid" });
    if (a === "normal") await say("ingrid", "Agreed. He's a much larger one.");
    else if (a === "gideon") await say("ingrid", "I know. I have them in a folder. The folder has a folder.");
    else if (a === "fix") { S.promised = true; await say("ingrid", "I'll hold you to 'this week'."); }
    else await escalate(true);
  }
  async function escalate(fromIngrid) {
    if (S.escalated != null) return;
    const t = T.now();
    S.escalated = t;
    S.committeeAt = t < M(2, "14:00") ? M(2, "14:00") : M(3, "14:00");
    pat(-20);
    if (fromIngrid) await say("ingrid", `Thank you. Eight months late, but thank you. The committee meets ${T.label(S.committeeAt)}.`, { mood: "smile" });
    await say("gideon", "You put Ambrose in front of the risk committee? He's family. He's family that pays us $180m a year.", { mood: "angry" });
  }

  async function ambroseCoffee() {
    await say("ambrose", "Good morning! What a day to own media companies.");
    const a = await G.decide({ from: "ambrose", mood: "smile", title: "Ambrose would like a little more room", meta: "Monday, 10:00 am. Coffee and two almond croissants",
      body: `<p>Ambrose wants to add ${bn(2)} of Footlight and Wildacre through new swaps, on the same terms as the rest of his book: 10% margin.</p><p><i>“You're my favourite bank. Don't tell the others. Actually, do tell them.”</i></p><p>Behind him, Gideon is nodding at you slowly, like a man landing a plane.</p>`,
      options: [
        { id: "same", label: "Yes, on the same terms", detail: `Gideon will be delighted. Your book grows to about ${bn(val(YOU) + 2, 0)}.` },
        { id: "twenty", label: "Yes, at 20% margin on the new swaps", detail: "A small ask. He'll notice." },
        { id: "no", label: "Not this week. You're over our limits already.", detail: "True. He won't enjoy hearing it." },
        { id: "whole", label: "Only if margin on the whole book goes to 20%", detail: "Asking for real margin before anyone has a reason to." },
      ] });
    S.monExtra = a;
    G.chat.me({ same: "Yes, on the same terms.", twenty: "Yes, at 20% margin on the new swaps.", no: "Not this week. You're over our limits already.", whole: "Only if margin on the whole book goes to 20%." }[a], { thread: "ambrose" });
    if (a === "same") {
      addSwaps([[0, 1.2], [1, 0.8]], 0.10); gw(+1); pat(+10);
      await say("ambrose", "Wonderful. I knew you'd see it my way. Everyone does, eventually.", { mood: "grin" });
      say("gideon", "That's how you look after a client.", { mood: "grin" });
    } else if (a === "twenty") {
      addSwaps([[0, 1.2], [1, 0.8]], 0.20);
      await say("ambrose", "Twenty. Fine. I'll pay it the way one pays for parking at a hospital.");
    } else if (a === "no") {
      gw(-1); pat(-15);
      await say("ambrose", "Of course. Rules are rules. Ashdown Marr has fewer of them, but rules are rules.", { mood: "smug" });
      say("gideon", "We'll talk about this.", { mood: "angry" });
    } else {
      const b = await ask("ambrose", "Twenty percent? On everything? Ashdown Marr offered me 7.5% last week. I said no, because I like your croissants.", [
        { id: "hold", label: "Twenty percent, Ambrose. On everything." }, { id: "drop", label: "Forget I said it" }], { pause: true });
      if (b === "hold") return tighten(0.2);
      pat(-5);
      await say("ambrose", "Already forgotten. Croissant?", { mood: "smile" });
    }
  }

  async function devMonday() {
    const a = await ask("dev", "Lunch Thursday? I'll pay. Also, unrelated: is Lodestone big for you? It's big for us.", [
      { id: "tell", label: `Big. About ${bn(val(YOU), 0)}.` },
      { id: "first", label: "How big is it for you?" },
      { id: "no", label: "Can't talk about clients. Lunch, yes." }], { pause: true });
    if (a === "first") {
      const b = await ask("dev", "You first.", [{ id: "tell", label: `Fine: about ${bn(val(YOU), 0)}.` }, { id: "no", label: "Pass. Lunch, yes." }], { pause: true });
      return devTrade(b);
    }
    return devTrade(a);
  }
  async function devTrade(a) {
    if (a === "tell") {
      S.know.dev = true; S.know.told = true; S.know.banks = S.know.banks || "dev"; S.know.devVal = val(BK.beaumont);
      await say("dev", `Ours is ${bn(val(BK.beaumont), 0)}. Huh. That's a lot of Footlight between two banks. Thursday at one, then.`);
      say("wendy", "Did you just tell a competitor the size of a client's book? In writing? Please don't do that again in writing.", { mood: "worried" });
    } else await say("dev", "Fair. Thursday at one. I'll book the place with the tablecloths.");
  }

  async function shareSale() {
    S.ftMon = ST[0].close;
    G.news("Footlight Media plans to sell $3bn of new shares", { flash: true, sub: "Announced after the close" });
    say("ambrose", "Wonderful news. They're raising money because they have more ideas than money. I relate.", { mood: "smile" });
    await say("gideon", "See? Even the share sales are good news.");
  }

  async function night(d) {
    if (!live()) return;
    await settle();
    const ft = ST[0];
    const bodies = [
      `<p>Footlight is indicated about 7% lower in after-hours trading. Three billion dollars of new stock is a lot for buyers to absorb, and somebody already owns a great deal of the old stock.</p><p>At 11:14 pm Ambrose sends you a voice note. He says the share sale is “a sign of strength” four times and “conviction” six.</p>${S.escalated != null ? "<p>Lodestone is on Wednesday's risk committee agenda, under any other business.</p>" : ""}`,
      `<p>Footlight closed at ${usd(ft.close)}, ${pc(1 - ft.close / S.ftMon)} below Monday's close. Lodestone paid your margin call${S.calls.find(c => c.d === 1) ? ` of ${amt(S.calls.find(c => c.d === 1).paid)}` : ""} without a word of complaint, which Ingrid finds more worrying than a complaint.</p><p>${S.movedVal > 0 ? `${bn(S.movedVal)} of his swaps now live at Ashdown Marr instead of with you. Gideon has stopped saying good morning.` : "Gideon sends a photo of himself and Ambrose at a charity golf day in 2019. No caption."}</p>`,
      `<p>Footlight closed at ${usd(ft.close)}: ${pc(1 - ft.close / S.ftMon)} below Monday's close. All six of Lodestone's stocks fell, on heavy volume.</p><p>${S.ext.wed ? `You gave Lodestone until Friday to pay today's call. ${bn(S.unpaid)} is now owed to you on trust.` : `Lodestone paid today's call: ${bn((S.calls.find(c => c.d === 2) || { paid: 0 }).paid)}.`} Overnight every bank Lodestone uses will send another call. You can see only yours.</p><p>Nadia, 2:12 am: “We're going to need a bigger spreadsheet.”</p>`,
    ];
    await G.interlude({ kicker: `${DAYS[d]}, ${T.short()}`, title: `${DAYS[d]} night`, body: bodies[d], ok: DAYS[d + 1] });
  }

  async function monday() {
    S.phase = "mon";
    G.scene("Monday");
    G.objective("<b>Goal</b> Keep Harrowgate's loss on Lodestone small. You can see only your own slice of his book.");
    G.news("Footlight Media (FTLT) has doubled since January; Wildacre Networks (WLDN) is up 70%", { at: "07:00" });
    await say("gideon", "Morning. Ambrose is in at ten. Lodestone paid us $180m in fees last year, so it's the good croissants.");
    await beat(M(0, "07:15"), ingridLimits);
    await beat(M(0, "09:55"), ambroseCoffee);
    await beat(M(0, "11:10"), devMonday);
    await beat(M(0, "16:35"), shareSale);
    await evening(0, M(0, "18:30"));
    await night(0);
  }

  /* ---------- Tuesday ---------- */
  async function ambroseTuesday() {
    await say("ambrose", `Footlight is down ${pc(ftDrop())} since yesterday. The market is clearing its throat.`);
    const a = await ask("ambrose", `I'd like another ${bn(1.5)} of Footlight here, through you. Same terms, obviously. You'll do it?`, [
      { id: "same", label: "Yes, same terms" }, { id: "quarter", label: "Yes, at 25% margin" }, { id: "no", label: "No more Footlight, Ambrose" }], { pause: true });
    S.tueExtra = a;
    if (a === "same") {
      addSwaps([[0, 1.5]], 0.10); S.ext.tue = true; gw(+1); pat(+5);
      await say("ambrose", "Splendid. You'll thank me on Friday.", { mood: "grin" });
    } else if (a === "quarter") {
      addSwaps([[0, 1.5]], 0.25);
      await say("ambrose", "Twenty-five. You're getting cautious in your old age. Fine.");
    } else {
      gw(-1); pat(-10);
      const a2 = BK.ashdown; a2.sh[0] += 1.5 / ST[0].p; a2.D += 1.5 * 0.925; a2.v0 += 1.5;
      await say("ambrose", "Pity. Ashdown Marr will do it before lunch. They do everything before lunch.", { mood: "smug" });
      if (S.goodwill <= 0) return walkOut("turned down his request for more Footlight");
    }
  }
  async function ingridTuesday() {
    if (S.escalated != null) return say("ingrid", "Lodestone is on the committee's agenda. They've asked for a chart. I've made three.");
    const a = await ask("ingrid", `Footlight is down ${pc(ftDrop())} since Monday and your Lodestone book is ${myDays(0).toFixed(1)} days of its volume. The risk committee meets tomorrow at 2. Do you want Lodestone on the agenda?`, [
      { id: "yes", label: "Yes, put it on the agenda" }, { id: "no", label: "Not yet. Let's see how it trades." }], { pause: true });
    if (a === "yes") await escalate(true);
    else await say("ingrid", S.promised ? "You said you'd fix it this week. It is still this week. Barely." : "It's trading down. That is how it's trading.");
  }
  async function tuesday() {
    if (!live()) return;
    S.phase = "tue";
    jumpTo(M(1, "09:31"));
    G.scene("Tuesday");
    G.objective("<b>Tuesday</b> Footlight's share sale is out. Decide what, if anything, changes about Lodestone's terms.");
    G.news(`Footlight Media opens ${pc(1 - ST[0].open / ST[0].prev)} lower after its $3bn share sale plan`);
    await beat(M(1, "09:45"), ambroseTuesday);
    await beat(M(1, "11:30"), () => say("gideon", S.tueExtra === "same" ? "He's buying more. That's conviction. You can't teach that." : S.tueExtra === "no" ? "You said no to Ambrose. Twice this week, if you count Monday. I count Monday." : "He's still buying. Good sign.", { mood: S.tueExtra === "no" ? "angry" : "smile" }));
    await beat(M(1, "12:15"), ingridTuesday);
    await beat(M(1, "13:30"), () => { S.nadiaMet = true; return say("nadia", "Hi, it's Nadia, Lodestone's CFO. Ambrose asked me to say hello. He also asked me not to send you any numbers, so: hello."); });
    await beat(M(1, "16:05"), async () => {
      const c = S.calls.find(x => x.d === 1);
      G.news(`Footlight Media closes down ${pc(1 - ST[0].close / S.ftMon)}`);
      await say("nadia", c ? `Today's margin call is paid: ${amt(c.paid)}, by wire, at 4:58 pm. Ambrose put a smiley face in the reference field.` : "No margin call from you today. Ambrose says that's what friendship looks like.");
    });
    await evening(1, M(1, "18:30"));
    await night(1);
  }

  /* ---------- Wednesday ---------- */
  async function nadiaWednesday() {
    await say("nadia", "Sorry to bother you. Ambrose asked me to ask whether today's margin call could wait until Friday. He just needs time. He's raising money. From whom, he didn't say.", { mood: "worried" });
    let a = await ask("nadia", null, [
      { id: "friday", label: "Friday is fine. He just needs time." },
      { id: "five", label: "It's due at 5, like always" },
      { id: "total", label: "First tell me what he owes everyone else" }], { pause: true });
    if (a === "total") {
      await revealTotal();
      a = await ask("nadia", "So: can today's call wait until Friday?", [{ id: "friday", label: "Friday is fine" }, { id: "five", label: "It's due at 5" }], { pause: true });
    }
    if (a === "friday") { S.ext.wed = true; gw(+1); pat(+5); await say("nadia", "Thank you. I'll tell him. He'll say he knew you would."); }
    else await say("nadia", "Understood. It'll be there. I think it'll be the last one we can pay.", { mood: "sad" });
  }
  async function revealTotal() {
    S.know.total = S.know.total || "nadia"; S.know.banks = true; S.know.totalVal = totalNow();
    await say("nadia", `Off the record, from my personal account: about ${bn(totalNow(), 0)} of stock across six banks. Footlight alone is about ${totalDays(0).toFixed(1)} days of its normal trading volume. We've paid ${bn(9 - S.kellCash)} of margin calls since Tuesday and we have about ${bn(Math.max(0.3, S.kellCash))} left. Please delete this.`, { mood: "worried" });
    say("wendy", "Receiving that is fine. Forwarding it would not be. I'm just saying things.");
  }
  async function committee(day) {
    S.committeeMet = T.now(); S.preapproved = true;
    const wed = day === 2, raised = wed && YOU.m < 0.2;
    let p = 0;
    if (raised) { YOU.m = 0.2; p = callTo(0.2); S.marginLog.push({ t: T.now(), m: 0.2, paid: p, by: "committee" }); }
    await G.memo({ from: "ingrid", title: "The risk committee has decided", meta: `${DAYS[day]}, 2:00 pm`,
      body: raised
        ? `<p>The committee raises Lodestone's margin to 20% from today and allows the desk to terminate the swaps without further approval if he misses a call.</p><p>Lodestone has been asked for ${amt(p)}. Nadia confirmed the payment within four minutes, which Ingrid finds suspicious.</p>`
        : wed
          ? `<p>The committee notes that the desk has already raised Lodestone's margin to ${pc(YOU.m)}, and allows it to terminate the swaps without further approval if he misses a call.</p><p>It asks why the limits were breached for 163 days. Ingrid has the answer in a folder.</p>`
          : "<p>The committee allows the desk to terminate Lodestone's swaps without further approval. It notes that Lodestone has already missed today's call, and asks for a lessons-learned paper by the end of the month.</p>",
      ok: "Noted" });
    say("gideon", raised ? "The committee raised Ambrose's margin. Behind my back. In a committee. I'm going to need a minute." : wed ? "The committee says you can pull the trigger if he misses a call. He won't miss a call." : "Fine. The committee says you can pull the trigger. Don't.", { mood: "angry" });
  }
  async function wednesday() {
    if (!live()) return;
    S.phase = "wed";
    jumpTo(M(2, "09:31"));
    G.scene("Wednesday");
    G.objective("<b>Wednesday</b> Footlight is falling again. Whatever you want to change before Thursday, change it today.");
    G.news(`Footlight Media falls ${pc(1 - ST[0].open / ST[0].prev)} at the open; heavy volume in Wildacre, Lantern, Riverbird, Kitefin and Bramble`);
    await beat(M(2, "10:30"), () => say("ambrose", "The market is offering me Footlight at a price I'd have begged for in January. I don't beg, but I would have.", { mood: "smile" }));
    await beat(M(2, "11:30"), () => { S.know.tape = true; return say("sal", "Odd tape today. All six of Lodestone's names are trading about three times their normal volume. Somebody big is being made to do something."); });
    await beat(M(2, "12:30"), nadiaWednesday);
    await beat(M(2, "14:00"), async () => {
      if (S.committeeAt === M(2, "14:00")) return committee(2);
      S.committeeAt = M(3, "14:00");
      await say("ingrid", S.promised ? "You said you'd fix it this week. I'm taking Lodestone to the committee myself. Tomorrow at 2." : "If you won't take Lodestone to the committee, I will. Tomorrow at 2.", { mood: "angry" });
    });
    await beat(M(2, "16:05"), async () => {
      const c = S.calls.find(x => x.d === 2);
      G.news(`Footlight Media closes down ${pc(1 - ST[0].close / ST[0].prev)} on the day; ${pc(1 - ST[0].close / S.ftMon)} since Monday`, { flash: true, sub: "Wednesday's close" });
      if (S.ext.wed) await say("nadia", `Thank you for the extra time. Ambrose says Friday. ${c ? amt(c.need) : "Today's call"} is owed to you until then.`);
      else await say("nadia", `Paid: ${amt(c ? c.paid : 0)}. That one was not easy. Please don't tell Ambrose I said that.`, { mood: "worried" });
    });
    await evening(2, M(2, "18:30"));
    await night(2);
  }

  /* ---------- desk flows, Monday to Wednesday ---------- */
  const TIGHT = [
    { ask: [-1, "He'll post it, and remember it."], 0.2: [-2, "He'll pay. He will mind a great deal."], 0.3: [-3, "Gideon thinks he'll walk to Ashdown Marr."], 0.4: [-3, "Gideon thinks he'll walk to Ashdown Marr."] },
    { ask: [0, "After last night's news, he'll post it."], 0.2: [-1, "He'll pay."], 0.3: [-1, "He'll move part of the book to a cheaper bank and pay on the rest."], 0.4: [-2, "He'll move about half the book to a cheaper bank and pay on the rest."] },
    { ask: [0, "He'll send what he can."], 0.2: [-1, "Nobody will take his swaps now, so he can't move them. He'll pay what he can."], 0.3: [-1, "He can't move them, and he can't pay all of this."], 0.4: [-1, "He can't move them, and he can't pay all of this."] },
  ];
  async function tightenFlow() {
    if (S.busy.tight || !live() || S.defaulted) return;
    S.busy.tight = true;
    try {
      const d = dayOf(T.now()), v = val(YOU), row = TIGHT[Math.min(2, d)];
      const opts = [{ id: "ask", label: "Ask nicely for $500m more collateral", detail: row.ask[1], disabled: S.cool.ask === d }];
      for (const m of [0.2, 0.3, 0.4]) {
        const need = Math.max(0, YOU.D - (1 - m) * v);
        opts.push({ id: m, label: `Raise his margin to ${pc(m)}`, detail: `A call for about ${bn(need)} today. ${row[m][1]}`, disabled: m <= YOU.m + 1e-9 });
      }
      opts.push({ id: "no", label: "Leave his terms alone" });
      const a = await G.decide({ title: "Lodestone's terms", meta: "Gideon has asked to be told first. He has not asked nicely.",
        body: `<p>Book ${bn(v)}. Lodestone owes you ${bn(YOU.D)}. Margin ${pc(marginPct())}, against ${pc(YOU.m)} required.</p><p>Selling the whole book in one block today would fetch about ${bn(quote(YOU, 1).v)}. ${quote(YOU, 1).v < YOU.D ? "That is less than he owes you." : "That still covers what he owes you."}</p><p>Gideon's note on the file: <i>“Ashdown Marr offered him 7.5%. Please don't.”</i></p>`,
        options: opts });
      if (a === "no" || a == null || !live()) return;
      if (a === "ask") return askCollateral(d);
      await tighten(a);
    } finally { S.busy.tight = false; render(); }
  }
  async function askCollateral(d) {
    S.cool.ask = d;
    const [g, , ] = TIGHT[Math.min(2, d)].ask;
    gw(g); pat(-5);
    G.chat.thread("ambrose"); G.chat.open("ambrose", true);
    G.chat.me("Ambrose, given the week, could you post another $500m of collateral?", { thread: "ambrose" });
    const amt = d < 2 ? 0.5 : 0.2;
    YOU.D -= amt; S.collateral += amt; S.kellCash -= amt;
    await say("ambrose", d === 0 ? "Five hundred million. On a Monday. Before lunch. Fine." : d === 1 ? "Of course. Nadia will send it. She sends everything." : "Nadia will send what she can. It may not be five hundred. It may be two.", { mood: d === 0 ? "smug" : "neutral" });
    if (S.goodwill <= 0) return walkOut("asked him for more collateral");
  }
  async function tighten(m) {
    const d = dayOf(T.now()), [g] = TIGHT[Math.min(2, d)][m];
    G.chat.thread("ambrose"); G.chat.open("ambrose", true);
    G.chat.me(`Ambrose, we're raising your margin to ${pc(m)} on the whole book, effective today.`, { thread: "ambrose" });
    gw(g); pat(d === 0 ? -25 : -15);
    if (S.goodwill <= 0) return walkOut(`told him his margin was going to ${pc(m)}`);
    YOU.m = m;
    let moved = 0, paid;
    if (d === 1 && m >= 0.3) moved = moveToAshdown(m >= 0.4 ? 0.5 : 0.35);
    paid = callTo(m, d >= 2 ? (m >= 0.3 ? 0.4 : 0.6) : 1);
    S.marginLog.push({ t: T.now(), m, paid, moved, by: "you" });
    if (moved) await say("ambrose", `${pc(m)}. Then I'll keep ${bn(moved)} of it at Ashdown Marr, who are still at 7.5%, and pay you on the rest. Nadia will send ${amt(paid)}.`, { mood: "smug" });
    else if (d >= 2) await say("ambrose", `${pc(m)}, today? Nadia can send ${amt(paid)}. The rest by Friday. I'm raising money.`, { mood: "worried" });
    else await say("ambrose", d === 0 ? `${pc(m)}. On a Monday. Nadia will send ${amt(paid)}. I'll remember this, fondly or otherwise.` : `Fine. Nadia will send ${amt(paid)}. You're the second bank to ask this week.`, { mood: d === 0 ? "angry" : "neutral" });
    say("gideon", d === 0 ? "You raised Ambrose's margin. On a Monday. With nothing happening. Why would you do that?" : "You raised his margin. I hope you know what you're doing.", { mood: "angry" });
  }

  async function committeeFlow() {
    if (S.busy.com || !live() || S.escalated != null || S.defaulted) return;
    S.busy.com = true;
    try {
      const when = T.now() < M(2, "14:00") ? "Wednesday at 2" : "Thursday at 2";
      const a = await G.decide({ from: "ingrid", title: "Take Lodestone to the risk committee?", meta: `Next meeting: ${when}`,
        body: "<p>The committee can raise Lodestone's margin over Gideon's head, and can let you terminate the swaps without asking anyone if he ever misses a call.</p><p>It is not quick. It has a chair, a secretary and a sandwich budget.</p>",
        options: [{ id: "yes", label: "Put Lodestone on the agenda", detail: "Gideon will find out within the hour." }, { id: "no", label: "Not yet" }] });
      if (a === "yes" && live()) await escalate(true);
    } finally { S.busy.com = false; render(); }
  }

  async function hedgeFlow() {
    if (S.busy.hedge || S.hedge || !live() || S.defaulted) return;
    S.busy.hedge = true;
    try {
      const d = dayOf(T.now()), prem = [0.04, 0.07, 0.12][Math.min(2, d)];
      const a = await G.decide({ from: "sal", title: "Hedge quietly", meta: "Through the options desk. Lodestone doesn't need to know.",
        body: `<p>Sal can buy put options on Footlight and Wildacre that pay out if the two stocks finish Friday more than 10% below today's prices. Today they cost about ${pc(prem)} of the amount protected${d ? ", more than yesterday" : ""}.</p><p>It's Harrowgate's money and Harrowgate's risk. It doesn't change what Lodestone owes you.</p>`,
        options: [{ id: 1, label: `Protect ${bn(1)}`, detail: `About ${amt(prem)} of premium.` }, { id: 2, label: `Protect ${bn(2)}`, detail: `About ${amt(2 * prem)} of premium.` }, { id: 0, label: "Not now" }] });
      if (!a || !live()) return;
      const legs = [[0, 0.5], [1, 0.5]].map(([i, w]) => ({ i, k: ST[i].p * 0.9, units: a * w / ST[i].p }));
      S.hedge = { n: a, cost: a * prem, legs, t: T.now() };
      await say("sal", `Done: ${bn(a)} of puts for ${amt(a * prem)}. The options desk asked who they're for. I said “a friend”.`);
      say("wendy", "Hedging your own exposure is fine. Please stop calling it 'betting against Ambrose' in emails.");
    } finally { S.busy.hedge = false; render(); }
  }

  async function ambroseFlow() {
    if (S.busy.amb || !live() || (S.cool.amb ?? -1) > T.now()) return;
    S.busy.amb = true;
    try {
      G.chat.thread("ambrose"); G.chat.open("ambrose", true);
      if (S.defaulted) {
        G.chat.me("Ambrose, is there any money coming?", { thread: "ambrose" });
        await say("ambrose", S.noticeAt != null ? "I don't take calls from banks that are selling my stock. Except this one, apparently." : "Monday. Everything will be fine on Monday. Monday is a great day for money.", { mood: S.noticeAt != null ? "angry" : "smile" });
        return;
      }
      G.chat.me("Quick one, Ambrose: how big is Lodestone, across all your banks?", { thread: "ambrose" });
      if (!S.know.banks || S.know.banks === "dev") {
        S.know.banks = "ambrose";
        await say("ambrose", "How big? I'm a family office. I'm as big as my convictions.");
        await say("ambrose", "You're one of six banks. Nobody has more of me than you, and nobody gets more love.", { mood: "grin" });
      } else await say("ambrose", dayOf(T.now()) === 2 ? "Big enough to buy the dip. Which, now you mention it, I'd like to do." : "Still six banks. Still the most love.");
    } finally { S.busy.amb = false; S.cool.amb = T.now() + 90; render(); }
  }
  async function nadiaFlow() {
    if (S.busy.nad || !live() || !S.nadiaMet || (S.cool.nad ?? -1) > T.now()) return;
    S.busy.nad = true;
    try {
      G.chat.thread("nadia"); G.chat.open("nadia", true);
      G.chat.me("Nadia, what does Lodestone owe across all its banks?", { thread: "nadia" });
      if (S.defaulted) await say("nadia", `About ${bn(BIDS.reduce((a, id) => a + BK[id].D, 0), 0)}, to six banks, none of which I can pay. I've started a new spreadsheet. It has one column.`, { mood: "sad" });
      else if (dayOf(T.now()) < 2) await say("nadia", "I can't share other banks' numbers. I can tell you Footlight is our biggest position, and that Ambrose has never sold anything. He says selling is for people who were wrong.");
      else await revealTotal();
    } finally { S.busy.nad = false; S.cool.nad = T.now() + 90; render(); }
  }
  const DEV_LINES = [
    "How's your Footlight? Ours is down. I've started saying 'it's a long-term position' out loud, to nobody.",
    "My committee wants a paper on Lodestone. I've written the title. It's a good title.",
    "Still on for lunch Thursday? I'll pay. Beaumont is paying for everything this week, emotionally.",
  ];
  async function devFlow() {
    if (S.busy.dev || !live() || (S.cool.dev ?? -1) > T.now()) return;
    S.busy.dev = true;
    try {
      G.chat.thread("dev"); G.chat.open("dev", true);
      if (!S.defaulted && !S.know.dev) {
        const a = await ask("dev", "Hey. Is this about Lodestone? Show me yours and I'll show you mine.", [
          { id: "tell", label: `Ours is about ${bn(val(YOU), 0)}.` }, { id: "no", label: "Just saying hello" }], { pause: true });
        return devTrade(a);
      }
      if (!S.defaulted) { await say("dev", DEV_LINES[Math.min(2, dayOf(T.now()))]); return; }
      await say("dev", devNow());
    } finally { S.busy.dev = false; S.cool.dev = T.now() + 45; render(); }
  }

  async function walkOut(why) {
    if (S.walked || S.over) return;
    S.walked = true; S.phase = "walked"; S.walkedAt = T.now(); S.walkWhy = why;
    const mv = moveToAshdown(1);
    S.walkedVal = mv;
    YOU.D = 0;
    G.news("Lodestone Family Office moves its swaps to Ashdown Marr, people familiar say");
    say("ambrose", "I've moved everything to Ashdown Marr. They do 7.5%, and they don't do lectures. No hard feelings. Some hard feelings.", { mood: "smug" });
    await say("gideon", `${bn(mv, 0)} of book and $180m a year of fees, gone to Ashdown Marr. My office. Bring the croissants back.`, { mood: "angry" });
    await settle();
    S.skipping = true;
    jumpTo(AT.friClose + 1);
    const a = BK.ashdown;
    S.ashLoss = lossOf(a);
    await G.interlude({ kicker: `${DAYS[dayOf(S.walkedAt)]} to Friday`, title: "The rest of the week",
      body: `<p>You spend the rest of the week off the account, explaining yourself to Gideon in a meeting room with no windows.</p><p>On Thursday Lodestone misses its margin calls at all five of its remaining banks. By Friday's close Footlight is ${pc(1 - ST[0].p / ST[0].px)} below Monday's price. Ashdown Marr, holding your old swaps on top of its own, ${rankOf("ashdown") === 1 ? "sold first" : rankOf("ashdown") ? `was the ${ORD[rankOf("ashdown")]} bank to sell` : "never sold"} and lost about ${bn(S.ashLoss)}.</p><p>Nobody mentions that you were right.</p>`,
      ok: "The post-mortem" });
    finish("walked");
  }

  /* ---------- Thursday and Friday: the tape and the group chat ---------- */
  const ORD = ["", "first", "second", "third", "fourth", "fifth", "sixth"];
  const per = (l, d) => Math.round(100 * l / Math.max(0.01, d));   // loss per $100 lent
  const NUM = ["no", "one", "two", "three", "four", "five"];
  function onPrint(pr) {
    if (!S.skipping && !S.over) G.news(`Blocks in FTLT, WLDN and four other stocks: ${bn(pr.mv)} offered about ${pc(pr.d)} below the last trade`, { flash: pr.n === 1, sub: "The first block since Lodestone missed its calls" });
    if (!live() || pr.bank === "you") return;
    const b = BK[pr.bank];
    const n = b.blocks;
    if (pr.bank === "corrigan" && n === 1) {
      group("gemma", `Did anyone else just see ${bn(pr.mv)} of all six names go through at ${pc(pr.d)} off?`, { notify: true });
      group("kip", "yes. us. we said we weren't standing still.");
      if (S.callDone && S.standstill) group("alistair", "You did say that. I had hoped you were being rhetorical.");
      b.outed = true;
    } else if (pr.bank === "ashdown" && n === 1) {
      group("alistair", "Another block, in every one of the six names. Corrigan?", { notify: true });
      group("kip", BK.corrigan.first != null ? "not us this time." : "not us. yet.");
      group("vince", "Not us 🙏 We're standing so still you could mistake us for furniture.");
    } else if (pr.bank === "ashdown" && n === 2) {
      group("dev", "Vince, my contact at Ashdown says it's you.");
      group("vince", "OK. A small amount of us. For hedging purposes. Spiritually we are standing still.");
      b.outed = true;
    } else if (pr.bank === "ludlow" && n === 1) {
      group("gemma", "Ludlow is selling. Everyone else was, so.", { notify: true });
      b.outed = true;
    } else if (pr.bank === "beaumont" && n === 1) {
      group("dev", "Committee says sell. They also asked why we didn't sell yesterday. I said I'd been waiting for the committee.", { notify: true });
      b.outed = true;
    }
    if (S.v0 && left() > 0.05 && S.rivalNotes < 3) {
      S.rivalNotes++;
      say("sal", `Somebody just sold ${bn(pr.mv)} of our six names at ${pc(pr.d)} off. Every block that goes before ours makes ours cheaper.`, { quiet: S.rivalNotes > 1 });
    }
  }
  S.rivalNotes = 0;

  function myFirstReaction(pr) {
    const t = pr.t;
    if (!S.callDone) {
      S.beforeCall = true; S.trust -= 40; pat(-20);
      group("alistair", "Somebody has sold blocks in all six names. Before our call. Harrowgate, is that you?", { notify: true });
      group("kip", "lol");
      group("gemma", "Should we be selling? Are we selling?");
      say("gideon", "You sold before the call? Ambrose is ringing me every four minutes. I've started letting it ring.", { mood: "angry" });
    } else if ((S.agree === "yes" || S.agree === "secret") && !BIDS.some(id => id !== "you" && id !== "corrigan" && BK[id].first != null)) {
      S.broke = true; S.trust -= 50;
      const hrs = Math.max(1, Math.round((t - AT.call) / 60));
      group("alistair", `Harrowgate. We agreed ${hrs === 1 ? "an hour" : hrs + " hours"} ago. I am writing this down.`, { notify: true });
      group("vince", "Shocking. Truly. 🙏");
      group("kip", "welcome.");
    } else if (S.agree === "yes" || S.agree === "secret") {
      S.followed = true; S.trust -= 15;
      group("alistair", "Harrowgate too. Then I suppose the standstill is now a queue.", { notify: true });
      group("vince", "Fully aligned with the queue 🙏");
    } else {
      group("gemma", "Harrowgate's selling. Well. We'll go with the room.", { notify: true });
      group("kip", "told you.");
    }
    // Selling first starts the race for everyone else, too.
    const c = BK.corrigan.plan, a = BK.ashdown.plan;
    if (BK.corrigan.first == null) c.start = Math.min(c.start, t + 30);
    if (BK.ashdown.first == null) a.start = Math.min(a.start, Math.max(t + 60, M(3, "17:00")));
  }

  function noticeLag() { let lag = S.preapproved ? 30 : 150; if (!S.preapproved && S.patience < 30) lag += 90; return lag; }
  function sendNotice() {
    const lag = noticeLag(), t = T.now();
    S.noticeAt = t; S.noticeEff = t + lag;
    if (!S.callDone) pat(-25);
    say("wendy", `Notice of default sent at ${T.short(t)}, effective ${T.short(S.noticeEff)}.${S.preapproved ? "" : " Ingrid signed it without looking up."} Please don't say “finally” on a recorded line.`);
    if (!S.preapproved && S.patience < 30) say("gideon", "I asked legal to hold it until I've spoken to Ambrose. I haven't spoken to Ambrose. I'm going to keep not speaking to Ambrose for a while.", { mood: "angry" });
    else if (!S.callDone) say("gideon", "You sent the notice? Before the call? Ambrose is going to tell everyone at the club.", { mood: "angry" });
    say("ambrose", S.ext.thu ? "So much for Monday. I see." : "I see. Disappointed. Not angry. Mostly angry.", { mood: "angry" });
    T.at(S.noticeEff, () => { if (live() && left() > 0.01) say("sal", "Notice is live. The shares are ours. I've got hedge funds on hold. Give me a number."); render(); });
    render();
  }
  async function noticeMemo() {
    const lag = noticeLag(), owe = YOU.D, need = Math.max(0, YOU.D - (1 - YOU.m) * val(YOU));
    const a = await G.decide({ from: "wendy", title: "Lodestone has missed your margin call", meta: "Thursday, 11:35 am. Legal has a notice of default drafted",
      body: `<p>Lodestone owes you ${bn(owe)} and was asked this morning for ${amt(need)} more. Nadia says nothing is coming. Once a notice of default is effective, the swaps end, and the ${bn(val(YOU))} of shares you hold as a hedge are yours to sell.</p><p>${S.preapproved ? "The risk committee has already allowed you to do this. Legal needs half an hour." : `Nobody has approved this yet. Legal needs Ingrid's signature${S.patience < 30 ? ", and Gideon has asked legal to wait until he's spoken to Ambrose" : ""}: about ${(lag / 60).toFixed(1)} hours.`}</p><p>The other banks got the same news this morning. Alistair Bram at Thistlewood has suggested everyone talks at 4:30.</p>`,
      options: [
        { id: "wait", label: "Wait for the lenders' call at 4:30", detail: "See what the others say first." },
        { id: "send", label: "Send the notice now", detail: `Effective around ${T.short(T.now() + lag)}. Gideon will hear.` },
        { id: "monday", label: "Give him until Monday", detail: "He says he's raising money. He just needs time." },
      ] });
    if (!live()) return;
    if (a === "send") sendNotice();
    else if (a === "monday") {
      S.ext.thu = true; gw(+2); pat(+15);
      say("ambrose", "I knew you'd understand. Monday. Everything is better on Monday.", { mood: "grin" });
      say("gideon", "Good. That's a relationship.", { mood: "smile" });
    } else say("ingrid", "Waiting is a decision too. I'll write it down as one.");
  }
  async function noticeFlow() {
    if (S.busy.not || !live() || S.noticeAt != null || !S.defaulted) return;
    S.busy.not = true;
    try {
      const lag = noticeLag();
      const a = await G.decide({ from: "wendy", title: "Send the notice of default?", meta: `Effective about ${T.short(T.now() + lag)}`,
        body: `<p>Once it's effective, the swaps end and the shares are Harrowgate's to sell.${S.ext.thu ? " You told Ambrose he had until Monday." : ""}${!S.callDone ? " The lenders' call is at 4:30." : ""}</p>`,
        options: [{ id: "send", label: "Send it" }, { id: "no", label: "Not yet" }] });
      if (a === "send" && live() && S.noticeAt == null) sendNotice();
    } finally { S.busy.not = false; render(); }
  }

  async function blockFlow() {
    if (S.busy.blk || !live()) return;
    S.busy.blk = true;
    try {
      G.chat.thread("sal"); G.chat.open("sal", true);
      const t = T.now();
      if (S.noticeEff == null || t < S.noticeEff) { await say("sal", S.noticeEff == null ? "Can't sell what isn't ours. No notice, no shares." : `The notice is effective at ${T.short(S.noticeEff)}. Not a minute before, says Wendy.`); return; }
      if (S.pending) { await say("sal", "I'm already working one. Patience. I know it's not your week for it."); return; }
      if (!blockOpen(t)) { await say("sal", dayOf(t) === 3 ? "Nobody takes blocks this late. Pre-market opens at 5." : "Hedge funds take blocks from 5 am. It's not 5 am."); return; }
      if (left() < 0.01) { await say("sal", "We're flat. There's nothing left to sell. I checked twice."); return; }
      const q = [0.25, 0.5, 1].map(f => quote(YOU, f));
      const a = await ask("sal", `Give me a number. I've got three hedge funds on hold and one of them is eating a sandwich. A quarter of what's left, ${bn(q[0].mv)}, goes about ${pc(q[0].d)} below the last trade. Half, about ${pc(q[1].d)}. All of it, about ${pc(q[2].d)}.`, [
        { id: 0.25, label: `A quarter: ${bn(q[0].mv)}` }, { id: 0.5, label: `Half: ${bn(q[1].mv)}` }, { id: 1, label: `All of it: ${bn(q[2].mv)}` }, { id: 0, label: "Not yet", reply: "Not yet." }],
        { timeout: 30, fallback: 0, timeoutText: "Sal hangs up on the hedge funds.", delay: 500 });
      if (!live()) return;
      if (!a) { await say("sal", "Fine. The buyers will still be there. The price won't."); return; }
      queueMine(a);
    } finally { S.busy.blk = false; render(); }
  }
  function queueMine(frac) {
    const lead = S.prepped ? 5 : 15;
    S.pending = { frac, at: T.now() + lead };
    say("sal", `Working it: ${lead} minutes.${frac === 1 ? " All of it. Brave." : ""}`);
    T.at(S.pending.at, executeMine);
    render();
  }
  function executeMine() {
    const p = S.pending;
    S.pending = null;
    if (!p || S.over || S.walked) return;
    const t = T.now();
    if (!blockOpen(t)) { say("sal", "The window closed while I was dialling. Pre-market opens at 5."); render(); return; }
    const big = p.frac * left() >= 0.7, firstOne = YOU.first == null;
    const pr = sellBlock(YOU, p.frac, t);
    if (big) S.fire = true;
    onPrint(pr);
    say("sal", `Done: ${bn(pr.mv)} of stock sold for ${bn(pr.v)}, ${pc(pr.d, 1)} below the last trade.${left() < 0.01 ? " We're flat." : ""}`, { mood: big ? "shock" : "neutral" });
    if (firstOne) myFirstReaction(pr);
    G.sfx("cash");
    render();
  }
  async function fireFlow() {
    if (S.busy.fire || !live()) return;
    const t = T.now();
    if (S.noticeEff == null || t < S.noticeEff || !blockOpen(t) || S.pending || left() < 0.01) return;
    S.busy.fire = true;
    try {
      const q = quote(YOU, 1);
      const a = await G.decide({ from: "sal", mood: "shock", title: "Sell everything, now, in one block?", meta: "One phone call, six stocks, every share you hold",
        body: `<p>${bn(q.mv)} of stock. Sal's best guess: about ${pc(q.d)} below the last trade, so about ${bn(q.v)} in cash. Lodestone still owes you ${bn(Math.max(0, YOU.D - YOU.proc))} after what you've already sold.</p><p>A block this size is several days of each stock's normal trading. Whoever buys it will want paying for that.</p>`,
        options: [{ id: "go", label: "Sell it all, now", detail: "Done in two minutes." }, { id: "no", label: "No" }] });
      if (a !== "go" || !live() || S.pending) return;
      S.pending = { frac: 1, at: T.now() + 2 };
      T.at(S.pending.at, executeMine);
    } finally { S.busy.fire = false; render(); }
  }
  function slowToggle() {
    if (!live()) return;
    const order = [0, 0.1, 0.25];
    S.algo = order[(order.indexOf(S.algo) + 1) % order.length];
    if (S.algo && !S.algoAt) S.algoAt = T.now();
    G.chat.thread("sal");
    say("sal", S.algo === 0.1 ? "Selling 10% of the volume on the screen while the market's open. Gently, like a man leaving a party." : S.algo === 0.25 ? "25% of the volume. People will notice. People are already noticing." : "Algo's off.", { quiet: true });
    render();
  }
  async function groupFlow() {
    if (S.busy.grp || !live() || !S.groupOpen || (S.cool.grp ?? -1) > T.now()) return;
    S.busy.grp = true;
    try {
      G.chat.open("lenders", true);
      G.chat.me("Quick one: is anyone selling?", { thread: "lenders" });
      S.groupAsked++;
      const c = BK.corrigan, a = BK.ashdown, l = BK.ludlow, th = BK.thistle, bm = BK.beaumont;
      const lines = [
        ["kip", c.first != null ? "yes. obviously." : "not yet."],
        ["vince", a.outed ? "A small amount. Spiritually, no." : "No 🙏 Standing still."],
        ["gemma", l.first != null ? "Yes. Everyone else was." : sellers().length ? "Should we be? It looks like people are." : "Is anyone? Should we?"],
        ["alistair", th.algo > 0 ? "Slowly. With dignity." : "Thistlewood is standing still."],
        ["dev", bm.first != null ? "Committee said yes." : "Committee."],
      ];
      for (const [who, text] of R.shuffle(lines)) group(who, text);
    } finally { S.busy.grp = false; S.cool.grp = T.now() + 60; render(); }
  }
  function devNow() {
    const b = BK.beaumont, t = T.now();
    if (b.first != null) return "Committee said sell. They also asked why we didn't sell yesterday. I said I'd been waiting for the committee.";
    if (t < AT.friPre) return BK.ashdown.first != null ? "My contact at Ashdown says it's Vince selling. Vince says it isn't Vince. One of them is lying, and it's Vince." : "Off the record: my committee meets tomorrow morning. Until then I'm a man with no opinions and a great deal of Footlight.";
    return t < b.plan.comm ? "Committee's in. They've ordered sandwiches. Nobody orders sandwiches for a short meeting." : "Committee's still in. They've ordered more sandwiches.";
  }

  async function groupForms() {
    S.groupOpen = true;
    G.chat.thread("lenders", { title: "Lodestone lenders", group: true, sub: "six banks", avatar: "LL" });
    S.know.banks = true;
    await group("alistair", "Colleagues. I gather Lodestone has missed calls at all of us. I suggest we speak at 4:30, and that in the meantime nobody does anything hasty.", { notify: true });
    group("kip", "define hasty");
    group("gemma", "What's everyone else doing?");
    group("vince", "Fully aligned. Love this group. 🤝");
    group("dev", "Beaumont's committee meets tomorrow morning. Until then I'm a man of no opinions.");
  }
  async function groupSizes() {
    const sz = id => bn(val(BK[id]), 0);
    group("kip", `not that it matters, but how big is everyone. we're ${sz("corrigan")}.`);
    group("dev", `${sz("beaumont")}.`);
    group("gemma", `${sz("ludlow")}. Is that a lot? It feels like a lot.`);
    group("alistair", `${sz("thistle")}, and comfortable.`);
    group("vince", "We're small. Like five.");
    await settle();
    if (!live()) return;
    const a = await ask("kip", "harrowgate?", [{ id: "tell", label: `About ${bn(val(YOU), 0)}` }, { id: "no", label: "We don't discuss client positions" }],
      { thread: "lenders", timeout: 25, fallback: "no", timeoutText: false });
    if (!live()) return;
    const declared = ["corrigan", "beaumont", "ludlow", "thistle"].reduce((x, id) => x + val(BK[id]), 5) + val(YOU);
    S.know.total = S.know.total || "group"; S.know.declared = declared; S.know.ratio = declared / totalNow();
    if (a === "tell") {
      S.know.toldGroup = true;
      group("gemma", `So that's about ${bn(declared, 0)} of Lodestone stock between us. Footlight trades ${bn(ST[0].adv)} on a normal day.`);
      group("alistair", "Thank you. That is a great deal of Footlight.");
    } else group("kip", "harrowgate's shy. noted.");
  }
  async function theCall() {
    const sold = YOU.proc > 0;
    const a = await G.decide({ from: "alistair", title: "The lenders' call: a standstill?", meta: "Thursday, 4:30 pm. Six banks, one dial-in, no cameras",
      body: `${sold ? "<p>Alistair opens with: “Before we begin, somebody sold blocks in all six names this afternoon.” Five people go quiet in a way you can hear.</p>" : ""}<p>Alistair proposes a standstill: nobody sells Lodestone's stock before Monday, then all six banks sell together, slowly, in an agreed order, so that nobody has to sell at the bottom.</p><p>Corrigan Hale declines: “We'll manage our own risk.” Ashdown Marr: “Fully aligned.” Beaumont Rhys: “In principle, pending our committee.” Ludlow Finch: “We'll go with the room.”</p><p>${S.know.total ? `Lodestone's stock across the six banks: about ${bn(S.know.total === "group" ? S.know.declared : totalNow(), 0)}${S.know.total === "group" ? " as declared" : ""}, some ${(totalDays(0) * kr()).toFixed(1)} days of Footlight's normal volume.` : "Nobody says how big their book is."} Everyone is waiting for Harrowgate.</p>`,
      options: [
        { id: "yes", label: "Agree to the standstill", detail: "Everyone sells together, later. If everyone keeps their word." },
        { id: "secret", label: "Agree, and tell Sal to line up buyers anyway", detail: "Your word, with a door left open." },
        { id: "no", label: "Refuse: Harrowgate will manage its own risk", detail: "Honest. Nobody will thank you for it." },
      ] });
    S.agree = a;
    if (a === "secret") S.prepped = true;
    worldCall(AT.call);
    if (!live()) return;
    if (a === "no") {
      group("alistair", "Noted. Then it isn't a standstill. It's four banks standing still and two walking.");
      group("gemma", "If two of six won't, we're not bound either. We'll go with the room.");
      group("kip", "welcome to reality");
    } else {
      group("alistair", "Good. Then it's agreed: nobody sells before Monday. Thank you, everyone.");
      group("vince", "Fully aligned 🤝 Love this group.");
      group("kip", "you know we're not in this, right");
      say("wendy", "Quick one: please don't type 'agree' in the lenders' chat. Six banks agreeing what to do with a stock has a name, and it isn't 'standstill'.");
    }
    if (a === "secret") say("sal", "Buyers lined up. Say the word and it's five minutes, not fifteen.");
    if (S.noticeAt === AT.call) {
      say("wendy", "Every bank on the call served notice at the same time. Yours is effective at 5:00.");
      T.at(S.noticeEff, () => {
        if (!live() || YOU.first != null || left() < 0.01) return;
        say("sal", a === "no" ? "Notice is live. The shares are ours. I've got hedge funds on hold. Give me a number." : a === "secret" ? "Notice is live. Officially we're standing still. Unofficially I've got three hedge funds on hold." : "Notice is live, so the shares are ours. We've agreed not to sell them. I told the hedge funds. They laughed.");
        render();
      });
    }
    render();
  }
  async function thursdayNight() {
    await settle();
    if (!live()) return;
    const ps = S.prints.filter(p => p.bank !== "you").length, mine = S.prints.filter(p => p.bank === "you");
    const body = `<p>Footlight closed Thursday at ${usd(ST[0].close)}, ${pc(1 - ST[0].close / ST[0].px)} below Monday's price.${ps ? ` Since the default, ${ps} block${ps > 1 ? "s" : ""} from other banks ${ps > 1 ? "have" : "has"} hit the tape.` : " No other bank has printed a block yet."}</p><p>${mine.length ? `You've sold ${pc(1 - left())} of your book, for ${bn(YOU.proc)}.` : S.noticeEff ? "You haven't sold a share." : "You haven't sent a notice, so the shares aren't yours to sell."} ${S.agree === "no" ? "You refused the standstill." : S.agree ? (S.beforeCall ? "You agreed to the standstill after you'd already started selling." : S.broke ? "You agreed to the standstill, and then you didn't keep to it." : S.followed ? "You agreed to the standstill, and kept to it until others didn't." : "You agreed to the standstill.") : ""}</p><p>Pre-market trading starts at 5:00. Hedge funds will be taking blocks from the first minute, and so will whoever gets there first.</p>`;
    await G.interlude({ kicker: "Thursday, 9:00 pm", title: "Thursday night", body, ok: "Friday" });
    if (!live()) return;
    jumpTo(AT.friPre);
    S.phase = "fri";
    G.scene("Friday");
    G.objective("<b>Friday</b> Pre-market blocks from 5:00, the open at 9:30, the close at 4:00. Whatever you still hold at the close gets sold next week, behind everyone else.");
    if (left() > 0.01 && S.noticeEff != null) say("sal", "Pre-market's open. Hedge funds are taking blocks. Whoever goes first sets the price for everyone after.");
  }

  function scheduleThuFri() {
    const on = (d, hhmm, fn) => T.at(M(d, hhmm), () => { if (live()) fn(); });
    const holding = () => left() > 0.01;
    on(3, "09:31", () => G.news(`Footlight Media opens ${pc(1 - ST[0].open / ST[0].prev)} lower; all six of Lodestone's stocks fall`));
    on(3, "10:15", () => say("nadia", "We can't meet today's calls. Any of them. Ambrose is in a meeting with himself.", { mood: "sad" }));
    on(3, "10:45", () => say("ambrose", "A temporary shortage of money. I have a plan, and the plan has a plan.", { mood: "smile" }));
    on(3, "11:35", noticeMemo);
    on(3, "12:05", groupForms);
    on(3, "12:40", () => say("sal", S.noticeEff ? `Notice effective ${T.short(S.noticeEff)}. I'll have buyers.` : "Do we have a notice yet? Hedge funds have started calling me 'buddy'."));
    on(3, "13:00", () => say("dev", "Lunch is cancelled, I assume. I'm eating a granola bar over a spreadsheet."));
    on(3, "13:30", groupSizes);
    on(3, "13:45", () => G.news("Family office Lodestone said to have missed margin calls at several banks", { flash: true, sub: "Its banks are said to be talking to each other" }));
    on(3, "14:00", async () => {
      if (!S.preapproved) { await committee(3); if (S.noticeEff != null && S.noticeEff > T.now() + 30) { S.noticeEff = T.now() + 30; say("wendy", `With the committee's approval the notice is now effective at ${T.short(S.noticeEff)}.`); } }
    });
    on(3, "14:30", async () => {
      if (S.noticeAt != null || S.ext.thu) return;
      const a = await ask("gideon", "Ambrose called. If we hold off, he says he'll have the money by Monday. He just needs time.", [
        { id: "send", label: "We're not waiting. Send the notice." }, { id: "monday", label: "Fine. Until Monday." }, { id: "call", label: "Let's hear the call at 4:30" }], { timeout: 40, fallback: "call", timeoutText: false });
      if (!live()) return;
      if (a === "send" && S.noticeAt == null) sendNotice();
      else if (a === "monday") { S.ext.thu = true; gw(+2); pat(+15); say("gideon", "Good. That's a relationship.", { mood: "smile" }); }
    });
    on(3, "15:15", () => { if (S.noticeEff != null && T.now() >= S.noticeEff && YOU.proc === 0 && holding()) say("sal", `Notice is live and we haven't sold a share.${BK.corrigan.first != null ? " Corrigan has." : ""} Give me a number.`); });
    on(3, "15:45", () => say("ingrid", "Whatever you do this afternoon, write down why. The committee will ask, and so will the newspapers."));
    on(3, "16:01", () => G.news(`Footlight Media closes down ${pc(1 - ST[0].close / ST[0].prev)} on Thursday, ${pc(1 - ST[0].close / ST[0].px)} since Monday`));
    on(3, "16:29", theCall);
    on(3, "17:15", () => say("gideon", YOU.proc > 0 ? "Ambrose has called me eleven times. I'm told he's 'reviewing his banking relationships', which I think means us." : S.agree === "no" ? "You refused a standstill with five other banks. Bold. Lonely, but bold." : "A standstill. Good. Gentlemen's agreement. Some of them are gentlemen.", { mood: YOU.proc > 0 ? "angry" : "neutral" }));
    on(3, "18:00", () => say("ambrose", YOU.first != null ? "I'm told you're selling my stock. Technically it's your stock. Emotionally it's mine." : S.noticeAt != null ? "Six banks served notice on me in one afternoon. I'm almost flattered." : "Monday, everyone. Monday.", { mood: S.noticeAt != null ? "angry" : "smile" }));
    on(3, "19:00", () => say("dev", devNow()));
    on(3, "20:00", () => { if (S.noticeEff != null && holding()) say("sal", "Last window tonight closes at 8:30. After that it's 5 am, and the price will be whatever the others left us."); });
    on(3, "21:00", thursdayNight);
    on(4, "06:00", () => group("alistair", S.prints.length ? "Good morning, colleagues. I note that several blocks printed overnight. I'm sure there's an explanation." : "Good morning, colleagues. A quiet night. Well done, all."));
    on(4, "06:45", () => say("gideon", "Ambrose isn't answering my calls. He has never not answered my calls.", { mood: "worried" }));
    on(4, "07:30", () => say("dev", devNow()));
    on(4, "08:15", () => say("ingrid", "Reminder: anything we still hold at 4 pm gets sold next week, behind everyone else's leftovers. Nobody will be kind about the price."));
    on(4, "09:00", () => say("ambrose", "Today's the day it turns. I can feel it.", { mood: "smile" }));
    on(4, "09:30", () => G.news(`Footlight Media opens at ${usd(ST[0].p)}, ${pc(1 - ST[0].p / ST[0].px)} below Monday's price`));
    on(4, "10:30", () => group(BK.ludlow.first != null ? "gemma" : "alistair", BK.ludlow.first == null ? (S.standstill ? "Colleagues, I'd remind everyone of what we agreed." : "Colleagues. We agreed nothing, I know. Even so, a little dignity.") : BK.ludlow.done ? "Ludlow is out, every share. I'd like to thank everyone who sold before us, and apologise to everyone selling after." : "Ludlow is still selling. Nobody's told us to stop, so."));
    on(4, "11:30", () => { if (holding()) say("sal", `We still hold ${bn(val(YOU))}. The bids are getting thinner. So am I.`); });
    on(4, "12:30", () => say("nadia", "Ambrose has asked me to tell you he's “disappointed in the banking system”. I've attached nothing.", { mood: "sad" }));
    on(4, "14:00", () => say("ingrid", "Two hours. Whatever we hold at 4, we hold into Monday."));
    on(4, "15:00", () => say("gideon", YOU.proc > 0 ? "Whatever happens, I want it noted that I always said Ambrose was a wonderful client." : "Tell me we've sold something.", { mood: "worried" }));
    on(4, "15:45", () => { if (holding()) say("sal", "Fifteen minutes to the close."); });
    T.at(AT.friClose, fridayClose);
  }
  async function thursday() {
    if (!live()) return;
    S.phase = "thu";
    jumpTo(M(3, "09:25"));
    G.scene("Thursday");
    G.objective("<b>Thursday</b> Lodestone won't meet today's margin calls. From here the clock runs: decide when to sell, how much, and what you tell the other banks.");
    G.news("Footlight, Wildacre and four US-listed tech stocks fall before the open on heavy volume", { at: "07:30" });
    scheduleThuFri();
  }
  function skipToClose() {
    if (!live() || left() > 0.01 || !S.defaulted) return;
    S.skipping = true; S.skipped = T.now();
    jumpTo(AT.friClose + 1);
  }
  function checks(t) {
    if (!live()) return;
    if (BK.thistle.algo > 0 && !S.said.thistle) { S.said.thistle = true; group("alistair", YOU.first == null ? "Harrowgate, it appears you and I are the only banks still standing still. Thistlewood will now sell, slowly, with dignity. You'll be on your own." : "We appear to be the only bank still standing still. Thistlewood will now sell, slowly, with dignity.", { notify: true }); }
    if (S.v0 && YOU.first != null && left() < 0.01 && !S.said.flat) { S.said.flat = true; say("sal", "We're flat. Every share sold. You can watch the rest from the cheap seats, or skip to the close."); }
  }

  /* ---------- the desk ---------- */
  const head = box(G.el.stage, "Lodestone at Harrowgate", { sub: "Your slice of his book" });
  const tiles = {};
  const big = h("div", { class: "sf-big" });
  for (const [k, label] of [["book", "Your book"], ["owed", "Lodestone owes you"], ["margin", "His margin with you"], ["loss", "Loss if sold now"]]) {
    const lab = h("span", { text: label }), b = h("b"), sm = h("small");
    big.append(h("div", null, lab, b, sm));
    tiles[k] = { lab, b, sm };
  }
  const NS = 171;   // chart samples: every 15 minutes of trading, plus Thursday evening and Friday before the open
  const ftSpark = spark(null, { len: NS, h: 56, min: 0, max: ST[0].px * 1.05, fill: true, label: "Footlight Media share price this week" });
  const capL = h("span"), capR = h("span");
  head.body.append(big, h("div", { class: "sf-chart" }, ftSpark.el, h("p", { class: "sf-cap" }, capL, capR)));

  const deskBox = box(G.el.stage, "Desk", { sub: "" });
  const keysEl = h("div", { class: "sf-keys" });
  deskBox.body.append(keysEl);
  function key(label, fn, cls) {
    const sm = h("small");
    const b = h("button", { type: "button", class: "tm-key " + (cls == null ? "tm-key--dark" : cls), onclick: fn }, h("span", { text: label }), sm);
    keysEl.append(b);
    return { b, sm };
  }
  const KY = {
    home: key("Go home", () => { if (S.goHome) S.goHome(); }, "tm-key--go"),
    notice: key("Send the default notice", () => noticeFlow(), "tm-key--go"),
    skip: key("Skip to Friday's close", () => skipToClose(), "tm-key--go"),
    tight: key("Tighten his terms", () => tightenFlow(), ""),
    block: key("Sell a block", () => blockFlow(), ""),
    slow: key("Sell slowly", () => slowToggle()),
    fire: key("Sell everything now", () => fireFlow(), "tm-key--red"),
    com: key("Take it to the risk committee", () => committeeFlow()),
    hedge: key("Hedge quietly", () => hedgeFlow()),
    grp: key("Ask the lenders' chat", () => groupFlow()),
    amb: key("Ask Ambrose how big he is", () => ambroseFlow()),
    nad: key("Ask Nadia for the numbers", () => nadiaFlow()),
    dev: key("Call Dev at Beaumont", () => devFlow()),
  };

  const tapeBox = box(G.el.stage, "The tape", { sub: "Blocks in Lodestone's six stocks" });
  const tapeEl = h("ol", { class: "sf-tape" });
  const tapeEmpty = h("p", { class: "sf-empty", text: "No blocks yet. Nobody can sell until Lodestone misses a call." });
  tapeBox.body.append(tapeEmpty, tapeEl);

  const posBox = box(G.el.stage, "Your swaps with Lodestone", { sub: "You hold the shares as a hedge" });
  const rowsEl = h("div", { class: "sf-rows" });
  rowsEl.append(h("div", { class: "sf-row sf-row--head" }, h("span", { text: "Stock" }), h("span", { text: "Last" }), h("span", { text: "Your swaps" }), h("span", { text: "Lodestone, all banks" })));
  const cell = () => { const b = h("b"), sm = h("small"); return { el: h("div", { class: "sf-num" }, b, sm), b, sm }; };
  const prow = ST.map(s => {
    const c = { last: cell(), mine: cell(), tot: cell() };
    rowsEl.append(h("div", { class: "sf-row" }, h("div", { class: "sf-name" }, h("b", { text: s.tk }), h("small", { text: s.name, title: s.note })), c.last.el, c.mine.el, c.tot.el));
    return c;
  });
  posBox.body.append(rowsEl);

  const expBox = box(G.el.side, "Exposure", { sub: "$bn" });
  const ex = kv(expBox.body, [["book", "Stock you hold"], ["owed", "Lodestone owes you"], ["eq", "His margin with you", { sum: true }], ["req", "Margin required"], ["sold", "Raised by selling"], ["hedge", "Your puts, today"], ["loss", "Loss if sold now", { sum: true }]]);
  const pplBox = box(G.el.side, "People");
  const gwM = meter(pplBox.body, { label: "Ambrose's goodwill", max: 5, fmt: v => (v <= 0 ? "gone" : Math.round(v) + " of 5"), invert: true, warn: 0.5, bad: 0.75 });
  const patM = meter(pplBox.body, { label: "Gideon's patience", max: 100, fmt: v => Math.round(v) + " of 100", invert: true, warn: 0.5, bad: 0.72 });
  const trM = meter(pplBox.body, { label: "The other banks' trust", max: 100, fmt: v => Math.max(0, Math.round(v)) + " of 100", invert: true, warn: 0.4, bad: 0.7 });
  const lendBox = box(G.el.side, "Lodestone's banks", { sub: "what you can see" });
  const lendKv = kv(lendBox.body, BIDS.map(id => [id, BK[id].name]));
  const knowBox = box(G.el.side, "What you know");
  const knowEl = h("ul", { class: "sf-know" });
  knowBox.body.append(knowEl);

  function bankStatus(id) {
    const b = BK[id];
    if (id === "you") return YOU.first != null ? `Selling: ${pc(1 - left())} sold` : S.agree ? (S.agree === "no" ? "Refused the standstill" : "Agreed to stand still") : S.noticeAt != null ? "Notice sent" : S.defaulted ? "Waiting" : "Lending";
    if (b.first != null && (b.outed || id === "thistle")) return id === "thistle" ? "Selling, slowly" : `Selling: ${b.blocks} block${b.blocks === 1 ? "" : "s"}`;
    if (!S.callDone) return id === "corrigan" && b.plan.notice != null && T.now() >= b.plan.notice ? "Notice sent" : "Waiting for the call";
    return { corrigan: "Refused", ashdown: b.first != null ? "Agreed. Says it isn't selling" : "Agreed", beaumont: "Agreed, pending committee", ludlow: "With the room", thistle: S.standstill ? "Agreed. Standing still" : "No standstill" }[id];
  }
  function knowLines() {
    const L = [`Your slice: ${bn(val(YOU))} of stock; ${bn(YOU.D)} owed to you.`];
    if (S.know.total === "nadia") L.push(`Lodestone's total: about ${bn(S.know.totalVal, 0)} across six banks (Nadia, off the record).`);
    else if (S.know.total === "group") L.push(`Lodestone's total: about ${bn(S.know.declared, 0)}, as the banks declared it in their chat.`);
    else if (S.know.banks === "dev") L.push("At least one other bank lends to Lodestone: Beaumont Rhys.");
    else if (S.know.banks) L.push("Lodestone uses six banks. You can't see the other five books.");
    else L.push("You don't know who else lends to Lodestone, or how much.");
    if (S.know.dev) L.push(`Beaumont Rhys: about ${bn(S.know.devVal, 0)} (Dev).`);
    L.push(S.know.total ? `Footlight: Lodestone holds about ${(totalDays(0) * kr()).toFixed(1)} days of its normal volume.` : `Footlight: your slice alone is ${myDays(0).toFixed(1)} days of its normal volume.`);
    if (S.know.tape) L.push("On Wednesday all six of his stocks traded about three times their normal volume.");
    return L;
  }
  function setKey(k, show, enabled, small) {
    const x = KY[k];
    x.b.hidden = !show;
    x.b.disabled = !enabled;
    if (small != null && x.sm.textContent !== small) x.sm.textContent = small;
  }
  const anyBusy = () => Object.values(S.busy).some(Boolean);

  function render() {
    if (S.jumping) return;
    const t = T.now(), v = val(YOU), on = live();
    const early = !S.defaulted && (S.phase === "mon" || S.phase === "tue" || S.phase === "wed");
    const late = S.phase === "thu" || S.phase === "fri";
    // tiles
    tiles.book.b.textContent = bn(v);
    tiles.book.sm.textContent = S.defaulted ? (YOU.first != null ? `${pc(1 - left())} sold, ${bn(YOU.proc)} raised` : "nothing sold yet") : `${(YOU.sh.reduce((a, q, i) => a + q / ST[i].advSh, 0) / ST.length).toFixed(1)} days of volume per stock`;
    tiles.owed.b.textContent = bn(YOU.D);
    tiles.owed.sm.textContent = S.defaulted ? "in default since Thu 11:30" : S.unpaid > 0.01 ? `${bn(S.unpaid)} of calls unpaid` : `he has paid ${bn(S.paid + S.collateral)} this week`;
    if (S.defaulted && YOU.first != null) {
      tiles.margin.lab.textContent = "Recovered so far";
      tiles.margin.b.textContent = pc(Math.min(1, YOU.proc / Math.max(0.01, YOU.D)));
      tiles.margin.b.className = "";
      tiles.margin.sm.textContent = `of the ${bn(YOU.D)} he owes`;
    } else {
      const mp = marginPct();
      tiles.margin.b.textContent = pc(mp, 1);
      tiles.margin.b.className = mp < YOU.m - 0.005 ? "down" : "";
      tiles.margin.sm.textContent = `${pc(YOU.m)} required`;
    }
    const ln = lossNow();
    tiles.loss.b.textContent = bn(ln);
    tiles.loss.b.className = ln > 0.05 ? "down" : "up";
    tiles.loss.sm.textContent = S.defaulted ? (left() > 0.01 ? "selling the rest in one block now" : S.hedge ? "what he still owes, less your puts" : "what he still owes you, for good") : "if he failed today and you sold it all at once";
    const hist = S.hist.map(x => x.p[0]);
    ftSpark.set(hist);
    capL.textContent = `FTLT, Mon 09:30: ${usd(ST[0].px)}`;
    capR.textContent = `${T.label(t)}: ${usd(ST[0].p)} (${chg(ST[0].p / ST[0].px - 1)})`;
    // positions
    ST.forEach((s, i) => {
      const c = prow[i], r = s.p / s.px - 1;
      c.last.b.textContent = usd(s.p);
      c.last.sm.textContent = `${chg(r)} since Mon`;
      c.last.sm.className = r < -0.005 ? "down" : "";
      c.mine.b.textContent = bn(YOU.sh[i] * s.p);
      c.mine.sm.textContent = `${myDays(i).toFixed(1)} days of volume`;
      c.tot.b.textContent = S.know.total ? `${(totalDays(i) * kr()).toFixed(1)} days` : "?";
      c.tot.sm.textContent = S.know.total === "group" ? "as the banks declared it" : S.know.total ? "of normal volume" : "you can't see it";
    });
    // keys
    deskBox.sub(S.walked ? "Off the account" : S.defaulted ? "Lodestone is in default" : "Lodestone is paying");
    const busy = anyBusy();
    setKey("home", on && S.evening, !busy, "End the day here");
    setKey("tight", on && early, !S.busy.tight, `Margin required ${pc(YOU.m)}`);
    setKey("com", on && early, S.escalated == null && !S.busy.com, S.escalated != null ? `Meets ${T.label(S.committeeAt)}` : t < M(2, "14:00") ? "Next meeting Wed 14:00" : "Next meeting Thu 14:00");
    setKey("hedge", on && early, !S.hedge && !S.busy.hedge, S.hedge ? `${bn(S.hedge.n)} of puts bought` : `Puts cost about ${pc([0.04, 0.07, 0.12][Math.min(2, dayOf(t))])} today`);
    setKey("amb", on && (early || late), !S.busy.amb && (S.cool.amb ?? -1) <= t, S.defaulted ? "Ask whether money is coming" : "He likes talking about himself");
    setKey("nad", on && (early || late), S.nadiaMet && !S.busy.nad && (S.cool.nad ?? -1) <= t, S.nadiaMet ? "She knows the real numbers" : "You haven't met her yet");
    setKey("dev", on && (early || late), !S.busy.dev && (S.cool.dev ?? -1) <= t, "Your friend at Beaumont Rhys");
    const eff = S.noticeEff != null && t >= S.noticeEff, flat = S.defaulted && left() < 0.01;
    setKey("notice", on && late && S.noticeAt == null, S.defaulted && !S.busy.not, !S.defaulted ? "He hasn't missed a call yet" : `Effective about ${(noticeLag() / 60).toFixed(1)} hours after sending`);
    const canBlock = eff && blockOpen(t) && !S.pending && !flat;
    setKey("block", on && late && !flat, canBlock && !S.busy.blk,
      S.noticeEff == null ? "Needs a notice of default" : !eff ? `Notice effective ${T.short(S.noticeEff)}` : S.pending ? `Sal is working one: ${T.short(S.pending.at)}` : !blockOpen(t) ? (t < AT.friPre ? "Blocks again from Fri 05:00" : "Blocks from 05:00") : `A quarter goes about ${pc(quote(YOU, 0.25).d)} off`);
    setKey("slow", on && late && !flat, S.defaulted, S.algo ? `${pc(S.algo)} of volume${eff ? (isReg(t) ? ", selling" : ", from the open") : ", once the notice is live"}` : "Off. Sells on the screen in market hours");
    setKey("fire", on && late && !flat, canBlock && !S.busy.fire, eff ? `About ${pc(quote(YOU, 1).d)} below the last trade` : "Everything, in one block");
    setKey("grp", on && late && S.groupOpen, !S.busy.grp && (S.cool.grp ?? -1) <= t, "Five banks, one question");
    setKey("skip", on && flat, true, "You've sold everything");
    // tape
    const prints = S.prints.slice(-6).reverse();
    tapeEmpty.hidden = prints.length > 0;
    if (!tapeEmpty.hidden) tapeEmpty.textContent = S.defaulted ? "No blocks yet. Lodestone has missed its calls, so any bank whose notice is live can sell." : "No blocks yet. Nobody can sell until Lodestone misses a call.";
    tapeEl.replaceChildren(...prints.map(p => {
      const who = p.bank === "you" ? "You" : BK[p.bank].outed ? BK[p.bank].short : "?";
      return h("li", { class: p.bank === "you" ? "is-me" : "" }, h("time", { text: T.label(p.t) }), h("span", { text: `${bn(p.mv)} at ${pc(p.d, 1)} off` }), h("b", { text: who }));
    }));
    // side
    ex.set("book", f1(v));
    ex.set("owed", f1(YOU.D));
    ex.set("eq", f1(v - YOU.D), v - YOU.D < 0 ? "down" : "");
    ex.set("req", pc(YOU.m));
    ex.set("sold", f1(YOU.proc), YOU.proc > 0 ? "up" : "");
    ex.set("hedge", S.hedge ? f1(hedgeValue()) : "–");
    ex.set("loss", f1(ln), ln > 0.05 ? "down" : "up");
    gwM.set(Math.max(0, S.goodwill));
    patM.set(S.patience);
    trM.set(Math.max(0, S.trust));
    for (const id of BIDS) {
      if (id === "you") { lendKv.label(id, "Harrowgate (you)"); lendKv.set(id, bankStatus(id)); continue; }
      const seen = S.groupOpen || (id === "beaumont" && S.know.dev);
      lendKv.label(id, seen ? BK[id].name : "Another bank");
      lendKv.set(id, seen ? (S.groupOpen ? bankStatus(id) : bn(S.know.devVal, 0)) : S.know.banks && S.know.banks !== "dev" ? "can't see" : "?", seen ? "" : "dim");
    }
    const kl = knowLines();
    if (knowEl.dataset.k !== kl.join("|")) { knowEl.dataset.k = kl.join("|"); knowEl.replaceChildren(...kl.map(x => h("li", { text: x }))); }
  }

  /* ---------- endings ---------- */
  const FACTS = `<p>Lodestone, Harrowgate and the six stocks are invented. Archegos Capital Management was not. It was a family office that held concentrated positions in a few stocks, including ViacomCBS, Discovery and several Chinese companies listed in the US. It held them mostly through total return swaps with several banks, so the stakes did not appear in public filings, and each bank saw only its own part.</p>
<p>On 22 March 2021 ViacomCBS announced a share sale of about $3bn. Its shares fell about 9% on 23 March and about 23% on 24 March. On Thursday 25 March Archegos could not meet its margin calls, and its banks met to discuss winding the positions down together. Some banks started selling large blocks that evening and on Friday 26 March. The banks that sold fastest lost little or nothing. Credit Suisse lost about $5.5bn and Nomura about $2.9bn; Morgan Stanley and UBS also reported losses, smaller ones.</p>
<p>An independent report commissioned by Credit Suisse found that its risk managers had known about limit breaches on the account for months. Archegos's founder was convicted of fraud and racketeering conspiracy in July 2024 and sentenced to 18 years in November 2024. Two years after the collapse, in March 2023, Credit Suisse itself was taken over by UBS in a rescue arranged by the Swiss government.</p>`;
  const lessonAll = () => {
    const dd = S.daysDef && !S.walked ? S.daysDef : S.daysMon;
    return `<p>In a run on a crowded position, the first seller sets the price for everyone after. Each block that goes before yours uses up a buyer and moves the price you will get, so the same stock is worth different amounts to different banks depending only on when they sell.</p><p>Margin set for normal markets is not margin. Ten percent covers a normal week's moves. It does not cover selling several days of a stock's volume into a market that knows you have to.</p><p>And you can't see a client's total leverage through your own slice. Your Footlight swaps were ${dd.mine.toFixed(1)} days of the stock's normal volume. Lodestone's whole Footlight position was about ${dd.all.toFixed(1)} days, spread across six banks that each thought they were being careful. In my optimal execution lab, market impact outgrew the spread once an order passed about 2% to 5% of a day's volume; Lodestone was more than a hundred times past that point.</p>`;
  };
  const ENDS = {
    first: { title: "Sold first", tone: "good",
      verdict: c => `You were the ${ORD[c.rank]} of six banks to sell${S.beforeCall ? ", before the others had even met" : S.broke ? ", not long after agreeing to stand still" : ""}. Harrowgate lost ${bn(c.loss)}, about $${per(c.loss, S.D0)} of every $100 it had lent to Lodestone. ${c.last.name}, which ${c.last.first == null ? "never sold before the close" : "sold last"}, lost $${per(c.last.loss, c.last.lent)} of every $100. The other banks will remember.`,
      lesson: "<p>Selling first wasn't clever, it was early. The hedge funds that take blocks have only so much room, and the first blocks take the best of it. Everyone after you sold into the price your blocks had set.</p>" },
    margin: { title: "Margin call in time", tone: "good",
      verdict: c => `You raised Lodestone's margin before anything broke${S.movedVal > 0 ? `, and he moved ${bn(S.movedVal)} of the book to a cheaper bank rather than pay` : ""}. When he defaulted he owed you ${bn(S.D0)} against ${bn(S.v0)} of stock, and Harrowgate lost ${bn(c.loss)}.`,
      lesson: "<p>The cheapest moment to ask for real margin was the dull one: after the share sale and before the first missed call, when Ambrose could still pay and still be annoyed about it. Margin collected on Tuesday is worth more than any block sold on Friday, because it doesn't depend on who sells first.</p>" },
    walked: { title: "The client walked", tone: "bad",
      verdict: () => `On ${DAYS[dayOf(S.walkedAt)]} you ${S.walkWhy}, and Ambrose moved all ${bn(S.walkedVal)} of his swaps with you to Ashdown Marr rather than put up with it. On Thursday he defaulted anyway. Ashdown Marr, holding your old swaps on top of its own, lost about ${bn(S.ashLoss)}. Harrowgate lost nothing, and Gideon lost $180m a year of fees.`,
      lesson: () => `<p>Being right too early looks exactly like being wrong, right up until it doesn't. Pushing Ambrose that hard ${dayOf(S.walkedAt) === 0 ? "on Monday, before any news," : "that early"} gave him a reason to leave and another bank a reason to take him. The instinct is the same as in the best ending; the timing and the dose aren't.</p>` },
    standstill: { title: "The standstill", tone: "bad",
      verdict: c => YOU.first == null
        ? `You kept your word and didn't sell a share. ${c.before === 5 ? "All five of the other banks" : `${NUM[c.before][0].toUpperCase() + NUM[c.before].slice(1)} of the other five banks`} sold before Friday's close, and what you still hold will be sold next week behind their leftovers. Harrowgate lost ${bn(c.loss)}, about $${per(c.loss, S.D0)} of every $100 it had lent.`
        : `You kept your word until ${c.before === 5 ? "all five of the other banks" : `${NUM[c.before]} of the other five banks`} had started selling. By the time Harrowgate sold, they had taken the buyers and most of the price. Harrowgate lost ${bn(c.loss)}, about $${per(c.loss, S.D0)} of every $100 it had lent.`,
      lesson: "<p>This is close to what happened to the slowest banks in 2021. A standstill holds only if every bank believes every other bank will hold, and the bank that sells first is paid for not believing it.</p>" },
    fire: { title: "Fire sale", tone: "bad",
      verdict: c => `You sold the whole book in one block: on average ${c.fireDays.toFixed(1)} days of each stock's normal trading, in one phone call. The buyers took it about ${pc(c.fireD)} below the last trade, and Harrowgate lost ${bn(c.loss)}.`,
      lesson: "<p>Going first is worth something. Going first with everything at once is worth much less: a buyer who takes days of a stock's volume in one go is taking a risk and charges for it. A few large blocks, quickly, would have done better than one enormous one.</p>" },
    doubled: { title: "Doubled down", tone: "bad",
      verdict: c => `${c.why} He didn't need time. He needed money he didn't have. Harrowgate lost ${bn(c.loss)}.`,
      lesson: "<p>“He just needs time” is the most expensive sentence in lending. Every extension this week added to what you would have to recover by selling the same stocks as five other banks.</p>" },
    crowd: { title: "Sold with the crowd", tone: "bad",
      verdict: c => YOU.first == null ? `You never sold. By Friday's close the other banks had sold what they could, and what you still held will be sold next week behind everyone else's leftovers. Harrowgate lost ${bn(c.loss)}, about $${per(c.loss, S.D0)} of every $100 it had lent.` : `You were the ${ORD[c.rank]} of six banks to start selling, ${c.before ? `after ${NUM[c.before]} of the others had` : "early, but not fast enough"}. Harrowgate lost ${bn(c.loss)}, about $${per(c.loss, S.D0)} of every $100 it had lent. ${c.first.name}, which sold ${c.rank === 1 ? "next" : "first"}, lost $${per(c.first.loss, c.first.lent)} of every $100.`,
      lesson: "<p>Selling with everyone else means selling at the price everyone else leaves you. The middle of a crowded exit is not a safe place; it's just a slower version of the back.</p>" },
  };
  function pickEnding(loss) {
    const ext = S.ext.tue || S.ext.wed || S.ext.thu;
    const rank = rankOf("you");
    const agreed = S.agree === "yes" || S.agree === "secret";
    const before = YOU.first == null ? 5 : sellers().filter(id => id !== "you" && BK[id].first < YOU.first).length;
    if (ext && loss >= 1.5) return "doubled";
    if (S.fire && loss >= 0.75) return "fire";
    if (S.marginEarly && loss <= 1.0) return "margin";
    if (agreed && !S.broke && before >= 3 && loss >= 2) return "standstill";
    if (rank != null && rank <= 2 && (S.soldByOpen ?? 1 - left()) >= 0.75) return "first";
    return "crowd";
  }
  function recap() {
    const L = [];
    L.push({ normal: "On Monday you told Ingrid the limits were set for normal clients.", gideon: "On Monday you told Ingrid that Gideon had signed the exceptions. She had them in a folder.", fix: "On Monday you promised Ingrid you'd fix the limit breaches that week.", committee: "On Monday you took Lodestone to the risk committee." }[S.limits]);
    const held = S.marginLog.some(x => x.by === "you" && dayOf(x.t) === 0 && x.m === 0.2 && S.monExtra === "whole");
    L.push({ same: "You gave Ambrose $2bn more room on Monday, on the same 10% margin.", twenty: "You gave Ambrose $2bn more room on Monday, at 20% margin.", no: "You turned down Ambrose's request for more room on Monday.", whole: held ? "On Monday you made more room conditional on 20% margin on the whole book, and held firm." : "On Monday you asked for 20% margin on the whole book, then let it drop." }[S.monExtra]);
    if (S.tueExtra) L.push({ same: "On Tuesday you financed another $1.5bn of Footlight for him at 10% margin.", quarter: "On Tuesday you financed another $1.5bn of Footlight for him, at 25% margin.", no: "On Tuesday you refused to finance more Footlight. Ashdown Marr did it instead." }[S.tueExtra]);
    for (const x of S.marginLog) L.push(x.by === "committee" ? `The risk committee raised his margin to 20% on Wednesday, and he paid ${bn(x.paid)}.` : `On ${DAYS[dayOf(x.t)]} you raised his margin to ${pc(x.m)}${x.moved ? `; he moved ${bn(x.moved)} of the book to Ashdown Marr and paid ${bn(x.paid)} on the rest` : `; he paid ${bn(x.paid)}`}.`);
    if (S.collateral) L.push(`You asked for extra collateral and got ${bn(S.collateral)}.`);
    if (S.hedge) L.push(`You bought ${bn(S.hedge.n)} of puts for ${bn(S.hedge.cost)}; at Friday's close they were worth ${bn(hedgeValue())}.`);
    if (S.ext.wed) L.push("On Wednesday you let him put off his margin call until Friday.");
    if (S.walked) {
      L.push(`On ${DAYS[dayOf(S.walkedAt)]} you ${S.walkWhy}. Ambrose moved everything to Ashdown Marr the same day.`);
      return "<ul>" + L.filter(Boolean).map(x => `<li>${x}</li>`).join("") + "</ul>";
    }
    L.push(S.know.total === "nadia" ? "Nadia told you Lodestone's total across all six banks on Wednesday." : S.know.total === "group" ? "You learned the size of the other banks' books in their chat on Thursday afternoon, with one of them lying." : "You never found out how big Lodestone was in total.");
    if (S.ext.thu) L.push("On Thursday you told Ambrose he had until Monday.");
    L.push(S.noticeAt == null ? "You never served a notice of default, so the shares were never yours to sell." : `Your notice of default went out at ${T.label(S.noticeAt)} and took effect at ${T.label(S.noticeEff)}.`);
    if (S.agree) L.push({ yes: "At the 4:30 call you agreed to the standstill", secret: "At the 4:30 call you agreed to the standstill and told Sal to line up buyers anyway", no: "At the 4:30 call you refused the standstill" }[S.agree] + (S.beforeCall ? ", after you had already started selling." : S.broke ? ", and then sold anyway, before anyone else had." : S.followed ? ", and kept to it until other banks had started selling." : "."));
    const r = rankOf("you");
    L.push(YOU.first == null ? "You never sold a share." : `You were the ${ORD[r]} of six banks to start selling, at ${T.label(YOU.first)}${S.fire ? ", with one block of nearly everything" : ""}${S.algoAt != null && YOU.algoV ? `, and sold ${bn(YOU.algoV)} slowly on the screen` : ""}.`);
    return "<ul>" + L.filter(Boolean).map(x => `<li>${x}</li>`).join("") + "</ul>";
  }
  function banksTable(results) {
    const rows = results.slice().sort((a, b) => (a.first ?? Infinity) - (b.first ?? Infinity));
    return `<table class="sf-res"><thead><tr><th>Bank</th><th>First sale</th><th>Loss</th><th>Per $100 lent</th></tr></thead><tbody>${rows.map(r => `<tr${r.id === "you" ? ' class="is-me"' : ""}><td>${r.name}</td><td>${r.first != null ? T.label(r.first) : "never"}</td><td>${bn(r.loss)}</td><td>${r.lent > 0.01 ? "$" + Math.round(100 * r.loss / r.lent) : "–"}</td></tr>`).join("")}</tbody></table>`;
  }
  // The week on one chart: Footlight's price, your blocks as dots, everyone else's as ticks.
  function slipChart() {
    if (S.hist.length < 2) return null;
    const narrow = window.innerWidth < 600;                 // a narrower drawing keeps the labels readable on phones
    const W = narrow ? 360 : 640, H = narrow ? 210 : 180, L = 40, Rr = 8, Tp = 10, B = 22;
    const u = t => {
      const d = dayOf(t), m = minOf(t), c = (x, a, b) => Math.max(a, Math.min(b, x));
      if (d <= 2) return d * 390 + c(m - 570, 0, 390);
      if (d === 3) return 1170 + c(m - 570, 0, 390) + (m > 960 ? c(m - 960, 0, 270) / 3 : 0);
      return 1650 + (m < 570 ? c(m - 300, 0, 270) / 3 : 90 + c(m - 570, 0, 390));
    };
    const U = 2130, hi = ST[0].px * 1.05;
    const x = t => (L + (u(t) / U) * (W - L - Rr)).toFixed(1);
    const y = v => (Tp + (1 - v / hi) * (H - Tp - B)).toFixed(1);
    const NSs = "http://www.w3.org/2000/svg";
    const el = (tag, attrs) => { const n = document.createElementNS(NSs, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Footlight Media's share price from Monday to Friday, with the blocks sold" });
    for (const [lab, t0] of [["Mon", M(0, "09:30")], ["Tue", M(1, "09:30")], ["Wed", M(2, "09:30")], ["Thu", M(3, "09:30")], ["Fri", M(4, "05:00")]]) {
      svg.append(el("line", { x1: x(t0), x2: x(t0), y1: Tp, y2: H - B, class: "sf-ax" }));
      const tx = el("text", { x: Number(x(t0)) + 4, y: H - 7, class: "sf-axt" }); tx.textContent = lab; svg.append(tx);
    }
    for (const v of [ST[0].px, ST[0].px / 2]) {
      svg.append(el("line", { x1: L, x2: W - Rr, y1: y(v), y2: y(v), class: "sf-grid" }));
      const tx = el("text", { x: 4, y: Number(y(v)) + 4, class: "sf-axt" }); tx.textContent = "$" + Math.round(v); svg.append(tx);
    }
    svg.append(el("polyline", { points: S.hist.map(p => `${x(p.t)},${y(p.p[0])}`).join(" "), class: "sf-line" }));
    for (const p of S.prints) {
      if (p.bank === "you") svg.append(el("circle", { cx: x(p.t), cy: y(p.ft), r: 5, class: "sf-dot" }));
      else svg.append(el("line", { x1: x(p.t), x2: x(p.t), y1: H - B - 8, y2: H - B, class: "sf-tick" }));
    }
    const mine = S.prints.filter(p => p.bank === "you").length;
    return h("div", { class: "sf-slipchart" },
      h("p", { text: `Footlight Media, Monday to Friday: ${usd(ST[0].px)} to ${usd(ST[0].p)}. ${mine ? "Dots: your blocks. " : ""}Ticks along the bottom: other banks' blocks.` }), svg);
  }
  function finish(kind) {
    if (G.ended || S.finished) return;
    S.finished = true; S.over = true;
    const loss = kind === "walked" ? 0 : Math.max(0, myLoss());
    const results = BIDS.map(id => ({ id, name: BK[id].name, first: BK[id].first, loss: id === "you" ? loss : lossOf(BK[id]), lent: BK[id].Ddef ?? BK[id].D }));
    const others = results.filter(r => r.id !== "you" && r.first != null).sort((a, b) => a.first - b.first);
    const big = S.prints.filter(p => p.bank === "you").sort((a, b) => b.mv - a.mv)[0];
    const ctx = {
      loss, rank: rankOf("you"),
      before: YOU.first == null ? others.length : others.filter(r => r.first < YOU.first).length,
      first: others[0] || results[1], last: results.filter(r => r.id !== "you").sort((a, b) => (b.first ?? Infinity) - (a.first ?? Infinity))[0],
      fireD: big ? big.d : 0, fireDays: big ? big.x : 0,
      why: (() => {
        const x = [S.ext.tue && "on Tuesday you financed another $1.5bn of Footlight at 10% margin", S.ext.wed && "on Wednesday you let his margin call wait until Friday", S.ext.thu && "on Thursday you gave him until Monday"].filter(Boolean);
        const s = x.length > 1 ? x.slice(0, -1).join(", ") + " and " + x[x.length - 1] : x[0] || "";
        return s ? s[0].toUpperCase() + s.slice(1) + "." : "";
      })(),
    };
    const e = ENDS[kind];
    const sold0 = S.sh0 ? S.sh0.reduce((a, q, i) => a + (q - YOU.sh[i]) * S.pd[i], 0) : 0;
    const stats = kind === "walked"
      ? [{ label: "Harrowgate's loss", value: "$0" }, { label: "Book moved to Ashdown Marr", value: bn(S.walkedVal) }, { label: "Fees that walked with it", value: "$180m a year" }, { label: "Ashdown Marr's loss", value: bn(S.ashLoss) }]
      : [{ label: "Harrowgate's loss", value: bn(loss) },
        { label: "Your first sale", value: YOU.first != null ? `${T.label(YOU.first)}, ${ORD[ctx.rank]} of 6` : "Never" },
        { label: "Per dollar of stock at the default", value: sold0 > 0.01 ? `${Math.round(100 * YOU.proc / sold0)} cents` : "nothing sold" },
        { label: "Footlight since Monday", value: chg(ST[0].p / ST[0].px - 1) }];
    render();
    G.end({
      ending: kind, title: e.title, tone: e.tone, verdict: e.verdict(ctx), score: kind === "walked" ? null : Math.round(loss * 1000),
      stats, extra: slipChart(),
      sections: [
        { title: "How your run went", html: recap() + (kind === "walked" ? "" : banksTable(results)) },
        { title: "What really happened", html: FACTS },
        { title: "The lesson", html: (typeof e.lesson === "function" ? e.lesson(ctx) : e.lesson) + lessonAll() },
      ],
      links: [{ href: "../../projects/optimal-execution/", label: "My optimal execution lab" }],
      delay: 1600,
    });
  }
  function fridayClose() {
    if (S.over || S.walked) return;
    if (S.soldByOpen == null && S.sh0) S.soldByOpen = 1 - left();
    G.news(`Footlight Media closes the week at ${usd(ST[0].p)}, ${pc(1 - ST[0].p / ST[0].px)} below Monday's price`, { flash: !S.skipping, sub: "Friday's close" });
    finish(pickEnding(Math.max(0, myLoss())));
  }

  /* ---------- go ---------- */
  T.onTick((now, dt) => {
    if (S.over) return;
    for (let i = dt - 1; i >= 0; i--) step(now - i);
    checks(now);
    render();
  });
  render();
  (async function main() {
    await G.intro();
    G.chat.thread("gideon");
    G.chat.thread("ingrid");
    G.chat.thread("ambrose");
    G.chat.thread("sal");
    T.start();
    G.tutorial?.([
      { el: () => tiles.loss.b.parentElement, text: "Your score: what Harrowgate would lose. Keep it small." },
      { el: ".tm-modal .tm-opts", act: true, text: "Memos are decisions. Pick one." },
      { el: () => KY.amb.b, act: true, text: "You see only your slice of his book. Ask Ambrose how big he is." },
      { el: ".tm-speed", text: "Until Thursday the days jump ahead. Then the clock runs. *Space* pauses.", phone: "Until Thursday the days jump ahead. Then the clock runs: pause it here." },
    ]);
    await monday();
    await tuesday();
    await wednesday();
    await thursday();
  })();
})();

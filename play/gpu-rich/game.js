/* GPU Rich: a coin miner in a cold town pivots into renting GPUs to AI labs, one quarter at a time, 2023 to 2026.
   Built on the Term engine (../term/). Builder notes: staged/redesign/demo-src/term/README.md. Playtest plans:
   staged/redesign/demo-src/gpu-rich/PLAYTEST.md.

   Everything inside the game is invented: Sleetwater and its people, Halide and its chips, Colonnade, Houndmind,
   Mothwing Labs, Penhallow, Undertow, Omnivore, Boreal Hash, Ravensworth, and every price, rate and multiple.
   Real companies appear only in the post-mortem, with these facts and no others:
   - From the GPU Rich fact list in demo-src/term/WAVE2-BRIEFS.md: CoreWeave began in 2017 as an Ethereum mining
     operation and moved to renting GPUs for AI. Its IPO priced at $40 a share in March 2025, below the $47 to $55
     range it had marketed, raising about $1.5bn. Microsoft was about 62% of its 2024 revenue. It financed GPUs with
     loans secured by the GPUs, including a $7.5bn facility led by Blackstone in May 2024. It depreciates its GPUs
     over six years. In 2024 Nvidia said it would release new AI chips every year. On 27 January 2025 Nvidia's shares
     fell about 17% in a day after the Chinese lab DeepSeek released a cheap, capable model. Bitcoin miners with power
     and sites signed deals to host AI computing; in July 2025 CoreWeave agreed to buy one of them, Core Scientific,
     in an all-stock deal worth about $9bn, and Core Scientific's shareholders voted it down in October 2025.
   - From website/content/projects/neocloud-credit-models.md: recovery derived from a bottom-up waterfall of the
     filings, and CoreWeave's derived recovery of 34% (24-40%). */
(function () {
  "use strict";
  const { h, money, num, clamp, box, meter } = Term;

  /* ---------- units ---------- */
  const HQ = 2190;                                   // hours in a quarter
  const LAST = 14;                                   // quarter 0 is Q2 2023, quarter 14 is Q4 2026
  const qLab = q => `Q${((q + 1) % 4) + 1} ${2023 + Math.floor((q + 1) / 4)}`;
  const M = x => money(x * 1e6);                     // the model keeps money in $m
  const usd = x => "$" + x.toFixed(2);
  const kUSD = x => "$" + Math.round(x) + "k";
  const pc = (x, dp = 0) => (x * 100).toFixed(dp) + "%";
  const mwF = x => (Math.abs(x - Math.round(x)) < 0.05 || Math.abs(x) >= 20 ? Math.round(x) : x.toFixed(1)) + " MW";
  const add = o => Object.values(o).reduce((s, x) => s + x, 0);
  const sumA = a => a.reduce((s, x) => s + x, 0);
  const r500 = x => Math.floor(x / 500 + 1e-9) * 500;
  const r05 = x => Math.round(x * 20) / 20;
  const times = n => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

  /* ---------- the world ---------- */
  // Halide's chips. list: $k each. rent: $ an hour at launch. kw: power per GPU, cooling included. opex: $ an hour to run.
  // from/until: the quarters you can order them. ship: the quarter they ship (Kestrel was already shipping in 2022).
  const GENS = [
    { name: "Kestrel", list: 30, rent: 2.6, kw: 1.4, opex: 0.45, from: 0, until: 7, ship: -2 },
    { name: "Osprey", list: 38, rent: 3.7, kw: 1.8, opex: 0.55, from: 4, until: 11, ship: 6 },
    { name: "Harrier", list: 46, rent: 4.7, kw: 2.4, opex: 0.65, from: 8, until: 13, ship: 10 },
    { name: "Condor", list: 54, rent: 5.6, kw: 3.0, opex: 0.75, from: 12, until: 13, ship: 14 },
  ];
  // One number per quarter, Q2 2023 to Q4 2026.
  const D = [1.35, 1.45, 1.45, 1.40, 1.30, 1.20, 1.10, 1.00, 1.00, 1.00, 0.97, 0.95, 0.93, 0.92, 0.90];    // rental demand
  const UD = [1.02, 1.02, 1.02, 1.00, 1.00, 1.00, 0.98, 0.92, 0.92, 0.95, 0.93, 0.92, 0.91, 0.90, 0.90];   // how busy spot GPUs are
  const RM = [1.25, 1.30, 1.25, 1.15, 1.10, 1.05, 1.00, 0.85, 0.92, 0.95, 0.92, 0.90, 0.88, 0.86, 0.85];   // the used-chip market
  const COIN = [1.0, 1.05, 1.15, 1.35, 1.2, 1.1, 1.3, 1.25, 1.2, 1.35, 1.3, 1.15, 1.2, 1.2, 1.15];         // what a mining rig earns, as an index
  const EVM = [3, 3.5, 4, 4.5, 5, 5, 5, 4.2, 4.5, 4.5, 4.4, 4.3, 4.2, 4.1, 4];                           // value / a year's cash profit
  const PE = [6, 7, 8, 9, 10, 10, 10, 8, 9, 9, 8.5, 8.5, 8, 8, 8];                                      // value / a year's reported profit
  const PV = [0.5, 0.6, 0.8, 1.0, 1.3, 1.6, 2.0, 2.4, 2.8, 3.3, 3.8, 4.3, 4.8, 5.3, 5.8];               // $m the market gives a connected MW
  const OMP = PV.map(v => v * 1.5);                                                                     // what Omnivore pays
  const PWR = 0.3;                                                                                       // the share of PV investors count
  const ALLOC = [1500, 2500, 3500, 4000, 5000, 6000, 6000, 6000, 7000, 7000, 7000, 7000, 7000, 7000, 7000];
  const MILL = [0, 0, 1.0, 1.2, 1.4, 1.7, 2.0, 2.4, 2.8];                                               // $m a MW, the paper mill's contract
  const COLWANT = [0, 2000, 4000, 5000, 6000, 8000, 8000, 6000, 6000, 8000, 6000, 0, 0, 0, 0];
  const RATE = q => (q < 4 ? 0.14 : q < 7 ? 0.11 : 0.105);
  const ADV = 0.65, COV = 0.8;                       // Penhallow lends 65% of resale; the covenant is 80%
  const MINE_REV = 0.16, MINE_COST = 0.09;           // $m per MW a quarter (revenue times the coin index)
  const BOREAL_MW = 150;
  const CN = { colonnade: "Colonnade", houndmind: "Houndmind", mothwing: "Mothwing Labs", halide: "Halide", spot: "Spot market", mining: "The coin" };

  let S = null;
  const G = Term.game({
    slug: "gpu-rich",
    title: "GPU Rich",
    kicker: "A game about renting chips in a boom, 2023 to 2026",
    logline: "Spring 2023. You run a coin miner in Sleetwater, a cold town with cheap power: a warehouse of rigs, 50 megawatts of electricity until 2038, and a co-founder who still believes in the coin. A chatbot has just gone viral, and every AI lab on earth wants graphics chips. You pivot.",
    clock: false,
    stamp: () => qLab(S ? S.q : 0),
    me: { name: "You" },
    castOrder: ["torvald", "imogen", "gwen", "cosimo", "skyler", "augusta", "leopold", "edna"],
    cast: {
      torvald: { name: "Torvald Brekke", role: "Co-founder", firm: "Sleetwater Mining", mood: "smile",
        bio: "Still mines the coin in his basement. Calls GPUs expensive heaters that answer questions.",
        face: { skin: 0.1, hair: "mop", hairTone: 0.86, beard: "full", top: "hoodie", tie: false, age: 0.42, jaw: 0.62, brows: 0.4 } },
      imogen: { name: "Imogen Stroud", role: "Finance chief", firm: "Sleetwater Mining",
        bio: "Former auditor. Keeps two spreadsheets: what the chips are worth, and what the accounts say they're worth.",
        face: { skin: 0.78, hair: "bun", hairTone: 0.04, glasses: "thick", top: "turtleneck", tie: false, earring: true, age: 0.36, mouth: 0.4, brows: 0.62 } },
      gwen: { name: "Gwendolyn Achterberg", role: "Head of procurement", firm: "Colonnade Software",
        bio: "Buys computing power by the pallet. Pays every invoice to the minute. Has never once said why.",
        face: { skin: 0.18, hair: "long", hairTone: 0.55, glasses: "square", top: "suit", tie: false, age: 0.5, mouth: 0.45, jaw: 0.45 } },
      cosimo: { name: "Cosimo Nakashima", role: "Founder", firm: "Houndmind", mood: "grin",
        bio: "Makes Goodboy, a chatbot for dogs. Has raised more money than most dogs will ever see.",
        face: { skin: 0.36, hair: "short", hairTone: 0.08, beard: "stubble", top: "tee", tie: false, cap: true, age: 0.2, mouth: 0.85, brows: 0.3 } },
      skyler: { name: "Skyler Quist", role: "Account manager", firm: "Halide Semiconductor", mood: "smile",
        bio: "Allocates chips. Has never said no, only 'not this quarter'.",
        face: { skin: 0.06, hair: "slick", hairTone: 0.32, top: "blazer", tie: false, age: 0.28, jaw: 0.66, mouth: 0.72, nose: 0.4 } },
      augusta: { name: "Augusta Marchbanks", role: "Managing director", firm: "Penhallow Credit",
        bio: "Lends against anything that can be repossessed. Extremely polite about the repossessing.",
        face: { skin: 0.12, hair: "long", hairTone: 0.97, glasses: "round", top: "suit", tie: false, age: 0.74, brows: 0.58, mouth: 0.3, head: 0.45 } },
      leopold: { name: "Leopold Sark", role: "Founder", firm: "Undertow Research", mood: "smug",
        bio: "Short seller. Publishes at 6:30 in the morning, with footnotes. Always asks one quick question first.",
        face: { skin: 0.46, hair: "receding", hairTone: 0.35, beard: "mustache", top: "sweater", tie: false, age: 0.56, nose: 0.7, brows: 0.82, jaw: 0.4 } },
      edna: { name: "Edna Halvorsen", role: "General manager", firm: "Sleetwater Public Power",
        bio: "Has run the town's dam since 1986. Knows every megawatt in the valley by name.",
        face: { skin: 0.24, hair: "curly", hairTone: 0.94, glasses: "round", top: "sweater", tie: false, age: 0.92, mouth: 0.56, brows: 0.62 } },
      tilda: { name: "Tilda Vandermeer", role: "Head of technology listings", firm: "Ravensworth", extra: true, mood: "smile",
        face: { skin: 0.6, hair: "long", hairTone: 0.08, top: "suit", tie: false, earring: true, age: 0.42, mouth: 0.62 } },
      mireille: { name: "Mireille Dufort", role: "Head of power acquisition", firm: "Omnivore", extra: true,
        face: { skin: 0.4, hair: "bob", hairTone: 0.15, top: "suit", tie: false, earring: true, age: 0.46, mouth: 0.4, brows: 0.55 } },
      lennart: { name: "Lennart Skog", role: "Chief executive", firm: "Boreal Hash", extra: true,
        face: { skin: 0.15, hair: "side", hairTone: 0.7, beard: "goatee", glasses: "square", top: "vest", tie: false, age: 0.55, jaw: 0.7 } },
      maude: { name: "Maude Kilbride", role: "Runs the diner", firm: "Sleetwater", extra: true,
        face: { skin: 0.3, hair: "ponytail", hairTone: 0.42, top: "tee", tie: false, age: 0.62, mouth: 0.5 } },
      dolph: { name: "Dolph Ekberg", role: "Drives the snowplough", firm: "Sleetwater", extra: true,
        face: { skin: 0.2, hair: "short", hairTone: 0.5, beard: "full", cap: true, top: "sweater", tie: false, age: 0.66 } },
      agnes: { name: "Agnes Tolliver", role: "Town council", firm: "Sleetwater", extra: true,
        face: { skin: 0.62, hair: "bob", hairTone: 0.88, glasses: "thick", top: "blazer", tie: false, age: 0.82 } },
      kenji: { name: "Kenji Lund", role: "Sixteen, mines in his bedroom", firm: "Sleetwater", extra: true,
        face: { skin: 0.38, hair: "mop", hairTone: 0.05, top: "hoodie", tie: false, age: 0.04, mouth: 0.6 } },
    },
    tabs: { stage: "Desk", chat: "Chat", side: "Books" },
    wire: "Wire",
    wireTitle: "The wire",
    how: [
      "<b>Three moves a quarter</b>, from Q2 2023 to Q4 2026: order chips, sign customers, borrow, raise money, buy power. Then the quarter closes and the numbers come in.",
      "<b>Chips need megawatts.</b> A GPU without power sits in its box earning nothing. New power takes quarters to arrive, and the cheap kind runs out.",
      "<b>Penhallow lends against your chips</b> and marks them to their resale price every quarter. Owe more than 80% of that and you've broken the covenant.",
      "<b>Your score is your stake</b>, in dollars, when the story ends. The cast messages you as you go: some of them know things.",
    ],
    endings: [
      { id: "lenders", title: "The lenders own a warehouse", hint: "Borrow hard against your chips, then let a new chip ship." },
      { id: "one-customer", title: "One customer", hint: "Let one customer be more than half your revenue when its contract runs out." },
      { id: "bell", title: "Ring the bell", hint: "List the company and still be standing at the end of 2026." },
      { id: "power", title: "Sold the power", hint: "Collect megawatts, not just chips, and wait for the hyperscaler to call." },
      { id: "six-years", title: "Six years", hint: "Tell the auditors your chips last six years, list, then call the short seller a liar." },
      { id: "coin", title: "Back to the coin", hint: "Listen to your co-founder." },
      { id: "vote", title: "The vote", hint: "List, buy a miner's power with your own shares, and refuse to sweeten the deal." },
    ],
    score: { label: "Your stake", better: "higher", fmt: v => money(v * 1e6) },
    startLabel: "Open the warehouse",
  });
  const R = G.rand;
  const pick = a => R.pick(a);

  /* ---------- state ---------- */
  function fresh() {
    const noise = [], coinN = [];
    for (let q = 0; q <= LAST; q++) { noise.push(Math.exp(0.04 * R.gauss())); coinN.push(Math.exp(0.1 * R.gauss())); }
    return {
      q: 0, moves: 0, open: false, busy: null, over: false, notes: [],
      name: "Sleetwater Mining", renamed: false,
      cash: 40, credit: 0, mw: 50, rigCap: 50, keepMW: 0, mineQ: false, mineQs: [],
      fleet: [], orders: [], loans: [], deals: [], projects: [], used: {},
      allocQ: -1, allocUsed: 0, bought: [0, 0, 0, 0], sold: [0, 0, 0, 0], cancelled: [],
      life: 4, lifeLog: [],
      own: { you: 40, torvald: 35, seed: 25, investors: 0, halide: 0, boreal: 0, public: 0 },
      halide: null, pub: null, filed: null, report: null, boreal: null, omniMet: false, omniDeal: null,
      hound: null, moth: null, checked: {}, flags: {},
      waiver: null, breaches: [], raises: [], borrowed: 0, powerSpent: 0,
      noise, coinN, mothGood: R.chance(0.6), houndLuck: R.chance(0.25),
      hist: [], last: null,
      peakGPU: 0, peakDebt: 0, peakLTV: { v: 0, q: 0 }, peakShare: { v: 0, c: null, q: 0 },
    };
  }
  S = fresh();

  /* ---------- the model ---------- */
  const N = () => add(S.own);
  const youFrac = () => S.own.you / N();
  function newer(g, q) { let n = 0; for (let k = g + 1; k < GENS.length; k++) if (GENS[k].ship <= q) n++; return n; }
  const age = (g, q) => Math.max(0, q - GENS[g].ship);
  const spot = (g, q = S.q) => GENS[g].rent * D[q] * Math.pow(0.7, newer(g, q)) * Math.pow(0.985, age(g, q)) * S.noise[q];
  const util = (g, q = S.q) => Math.min(0.97, [0.95, 0.88, 0.78, 0.68][newer(g, q)] * UD[q]);
  const resale = (g, q = S.q) => GENS[g].list * RM[q] * Math.pow(0.55, newer(g, q)) * Math.pow(0.97, age(g, q));
  const quote = (g, q = S.q) => (GENS[g].ship <= q ? spot(g, q) : GENS[g].rent * D[q] * S.noise[q]);
  const arrival = (g, q = S.q) => Math.max(q + (q < 3 ? 2 : 1), GENS[g].ship);
  const shipped = () => GENS.reduce((b, x, g) => (x.ship <= S.q ? g : b), 0);
  function orderable(q = S.q) { const L = []; GENS.forEach((x, g) => { if (q >= x.from && q <= x.until && arrival(g, q) <= LAST) L.push(g); }); return L; }
  function ownedBy() { const o = GENS.map(() => 0); for (const c of S.fleet) o[c.g] += c.n; return o; }
  function orderedBy() { const o = GENS.map(() => 0); for (const r of S.orders) o[r.g] += r.n; return o; }
  const gpus = () => S.fleet.reduce((s, c) => s + c.n, 0);
  const onOrder = () => S.orders.reduce((s, r) => s + r.n, 0);
  const fleetResale = (q = S.q) => S.fleet.reduce((s, c) => s + c.n * resale(c.g, q) / 1000, 0);
  const bookValue = () => S.fleet.reduce((s, c) => s + c.book, 0);
  const debt = () => S.loans.reduce((s, l) => s + l.bal, 0);
  const owed = () => S.orders.reduce((s, r) => s + r.cost - r.paid, 0);
  const collateral = () => fleetResale() + (S.q >= 4 ? 0.5 * S.orders.reduce((s, r) => s + r.cost, 0) : 0);
  const ltv = () => { const d = debt(); if (d < 0.05) return 0; const c = collateral(); return c > 0 ? d / c : 9.99; };
  const headroom = () => Math.max(0, ADV * collateral() - debt());
  const liveDeals = (q = S.q) => S.deals.filter(d => d.start <= q && q <= d.end);
  const paying = (d, q = S.q) => (d.c === "houndmind" ? q < 8 : d.c === "mothwing" ? (S.mothGood || q < 9) : true);
  const pendingMW = () => S.projects.filter(p => !p.done).reduce((s, p) => s + p.mw, 0);
  const needMW = () => sumA(ownedBy().map((n, g) => n * GENS[g].kw / 1000)) + sumA(orderedBy().map((n, g) => n * GENS[g].kw / 1000)) + S.keepMW;
  const principalDue = () => S.loans.reduce((s, l) => s + (l.q < S.q ? Math.min(l.bal, l.per) : 0), 0);

  // Who gets the power: contracts first, then the newest chips on the spot market, then the rigs.
  function alloc(q = S.q, own = ownedBy(), mineQ = S.mineQ) {
    const left = own.slice();
    let free = S.mw - S.keepMW;
    const served = new Map(), spotN = GENS.map(() => 0);
    for (const d of liveDeals(q)) {
      const got = Math.max(0, Math.min(d.n, left[d.g], Math.floor(free * 1000 / GENS[d.g].kw + 1e-6)));
      left[d.g] -= got;
      free -= got * GENS[d.g].kw / 1000;
      served.set(d, got);
    }
    if (!mineQ) for (let g = GENS.length - 1; g >= 0; g--) {
      const got = Math.max(0, Math.min(left[g], Math.floor(free * 1000 / GENS[g].kw + 1e-6)));
      left[g] -= got;
      free -= got * GENS[g].kw / 1000;
      spotN[g] = got;
    }
    const gpuMW = S.mw - S.keepMW - free;
    const mineMW = Math.min(S.rigCap, S.mw - gpuMW);
    let powered = sumA(spotN);
    for (const x of served.values()) powered += x;
    return { own, served, spotN, boxed: left, gpuMW, mineMW, idleMW: Math.max(0, S.mw - gpuMW - mineMW), powered };
  }

  // One quarter's numbers for the state as it stands. Changes nothing.
  function calc(q = S.q, o = {}) {
    const own = o.own || ownedBy();
    const a = alloc(q, own, o.mineQ != null ? o.mineQ : S.mineQ);
    const rev = { colonnade: 0, houndmind: 0, mothwing: 0, spot: 0, halide: 0, mining: 0 };
    const bill = new Map();
    let opex = 0, pre = 0, short = 0, unpaid = 0;
    for (const [d, got] of a.served) {
      const b = got * d.price * HQ / 1e6;
      const p = Math.min(Math.max(0, d.prepaid - d.preUsed), b);
      bill.set(d, { b, p });
      rev[d.c] += paying(d, q) ? b : p;
      if (!paying(d, q)) unpaid += b - p;
      pre += p;
      opex += got * GENS[d.g].opex * HQ / 1e6;
      short += d.n - got;
    }
    const idle = GENS.map(() => 0);
    for (let g = 0; g < GENS.length; g++) {
      const n = a.spotN[g];
      if (!n) continue;
      const u = util(g, q);
      rev.spot += n * u * spot(g, q) * HQ / 1e6;
      opex += n * GENS[g].opex * HQ * (0.35 + 0.65 * u) / 1e6;
      idle[g] = n * (1 - u);
    }
    if (S.halide) {
      let room = 6000;
      for (let g = GENS.length - 1; g >= 0 && room > 0; g--) {
        const x = Math.min(room, idle[g]);
        room -= x;
        rev.halide += x * 0.7 * spot(g, q) * HQ / 1e6;
        opex += x * GENS[g].opex * HQ * 0.65 / 1e6;
      }
    }
    rev.mining = a.mineMW * MINE_REV * COIN[q] * S.coinN[q];
    const mineCost = a.mineMW * MINE_COST;
    opex += mineCost;
    const over = 2 + 0.5 * sumA(own) / 1000;
    const revenue = add(rev);
    const ebitda = revenue - opex - over;
    const mineEb = rev.mining - mineCost;
    const dep = depQ(o.life || S.life, q);
    const interest = S.loans.reduce((s, l) => s + l.bal * l.rate / 4, 0);
    return { q, a, rev, revenue, opex, over, ebitda, mineEb, gpuEb: ebitda - mineEb, dep, interest, ni: ebitda - dep - interest, bill, pre, short, unpaid, cashIn: revenue - pre };
  }
  function depQ(life = S.life, q = S.q) {
    let d = 0;
    for (const c of S.fleet) d += Math.min(c.book, c.book / Math.max(1, life * 4 - (q - c.q)));
    return d;
  }
  // This quarter's numbers with next quarter's deliveries counted in: what investors price.
  function runRate(life = S.life) {
    const own = ownedBy();
    let extra = 0;
    for (const r of S.orders) if (r.arrive <= S.q + 1) { own[r.g] += r.n; extra += r.cost / (life * 4); }
    const c = calc(S.q, { own, life });
    c.dep += extra;
    c.ni = c.ebitda - c.dep - c.interest;
    return c;
  }
  // What the equity is worth: a multiple of cash profit, a multiple of reported profit, the rigs, some of what the
  // power would fetch, and net cash. This quarter and next quarter's deliveries are averaged. Never less than the
  // chips would fetch.
  function worth(life = S.life) {
    const q = S.q, r = runRate(life), r0 = calc(q, { life });
    let soon = 0, later = 0, soonRes = 0;
    for (const o of S.orders) {
      if (o.arrive <= q + 1) { soon += o.cost - o.paid; soonRes += o.n * resale(o.g, q) / 1000; } else later += o.paid;
    }
    const net = S.cash + S.credit - debt() - soon + later, site = PWR * S.mw * PV[q];
    const eb = (r.gpuEb + r0.gpuEb) / 2, mine = (r.mineEb + r0.mineEb) / 2;
    const ni = (r.gpuEb - r.dep - r.interest + r0.gpuEb - r0.dep - r0.interest) / 2;
    const v = net + site + 0.6 * EVM[q] * 4 * Math.max(0, eb) + 0.4 * PE[q] * 4 * Math.max(0, ni) + 12 * Math.max(0, mine);
    const floor = net + site + 0.9 * (fleetResale() + soonRes);
    return Math.max(1, v, floor);
  }
  const pendingB = () => (S.boreal && !S.boreal.voted ? S.boreal : null);
  const fairPS = () => { const b = pendingB(); return b ? (worth() + 0.6 * b.value) / (N() + b.dn) : worth() / N(); };
  const stake = () => (S.pub ? S.own.you * S.pub.px : youFrac() * worth());

  /* ---------- offers ---------- */
  function spareBy() {   // chips owned or on order that no contract has claimed, by generation
    const s = sumBy();
    for (const d of S.deals) if (d.end >= S.q) s[d.g] -= d.n;
    return s.map(x => Math.max(0, x));
  }
  function sumBy() { const o = ownedBy(), r = orderedBy(); return o.map((x, g) => x + r[g]); }
  function bestSpare(min = 500) { const s = spareBy(); for (let g = GENS.length - 1; g >= 0; g--) if (s[g] >= min) return { g, n: s[g] }; return null; }
  function freeOwned() {
    const f = ownedBy();
    for (const d of S.deals) if (d.end >= S.q) f[d.g] -= d.n;
    return f.map(x => Math.max(0, x));
  }
  function offers() {
    const q = S.q, L = [];
    if (COLWANT[q] > 0 && S.flags.gwenMet && !S.flags["col" + q]) {
      const b = bestSpare();
      if (b) L.push({ c: "colonnade", g: b.g, n: Math.min(COLWANT[q], r500(b.n)), price: r05(0.9 * quote(b.g)), end: 12 });
    }
    if (q >= 1 && q <= 3 && !S.hound && !S.flags.houndNo) L.push({ c: "houndmind", g: 0, n: 4000, price: 3.8, end: q + 11, pre: q >= 3 });
    if (q >= 3 && q <= 8 && !S.moth) {
      const b = bestSpare();
      const taken = L.find(o => o.c === "colonnade");
      if (b && (!taken || taken.g !== b.g || b.n - taken.n >= 500 || b.n >= 1000)) L.push({ c: "mothwing", g: b.g, n: Math.min(3000, r500(b.n)), price: r05(0.95 * quote(b.g)), end: q + 7 });
    }
    return L;
  }

  /* ---------- operations ---------- */
  function payChips(x) { const c = Math.min(S.credit, x); S.credit -= c; S.cash -= x - c; }
  function allocLeft() { return Math.max(0, ALLOC[S.q] * (S.halide ? 2 : 1) - (S.allocQ === S.q ? S.allocUsed : 0)); }
  function order(g, n) {
    const cost = n * GENS[g].list / 1000, dep = 0.25 * cost;
    payChips(dep);
    const r = { g, n, q: S.q, arrive: arrival(g), cost, paid: dep };
    S.orders.push(r);
    if (S.allocQ !== S.q) { S.allocQ = S.q; S.allocUsed = 0; }
    S.allocUsed += n;
    S.bought[g] += n;
    return r;
  }
  function deliver(r) {
    S.orders.splice(S.orders.indexOf(r), 1);
    S.fleet.push({ g: r.g, n: r.n, q: S.q, cost: r.cost, book: r.cost });
    S.peakGPU = Math.max(S.peakGPU, gpus());
  }
  function borrow(x) {
    if (x <= 0.001) return;
    S.loans.push({ bal: x, per: x / 12, rate: RATE(S.q) + (S.waiver != null ? 0.03 : 0), q: S.q });
    S.cash += x;
    S.borrowed += x;
    S.peakDebt = Math.max(S.peakDebt, debt());
  }
  function repay(x) {    // pays the loans down pro rata
    const d = debt();
    if (d <= 0 || x <= 0) return 0;
    const f = Math.min(1, x / d);
    for (const l of S.loans) { l.bal -= l.bal * f; l.per *= 1 - f; }
    S.loans = S.loans.filter(l => l.bal > 0.005);
    return Math.min(x, d);
  }
  const sharePrice = disc => (S.pub ? S.pub.px * disc : worth() / N() * disc);
  function raise(f, disc) {   // sell new shares so the buyers own f of the company afterwards
    const p = sharePrice(disc), dn = N() * f / (1 - f);
    S.own[S.pub ? "public" : "investors"] += dn;
    S.cash += dn * p;
    S.raises.push({ q: S.q, amt: dn * p, f });
    return dn * p;
  }
  function raiseCash(x, disc) {
    const dn = x / sharePrice(disc);
    S.own[S.pub ? "public" : "investors"] += dn;
    S.cash += x;
    S.raises.push({ q: S.q, amt: x, f: dn / N() });
  }
  function sellChips(g, n) {   // a broker pays 95% of resale; Penhallow takes its share first
    const price = 0.95 * resale(g), gross = n * price / 1000;
    const share = Math.min(1, debt() / Math.max(1e-9, collateral()));
    let left = n;
    for (const c of S.fleet.filter(c => c.g === g).sort((a, b) => a.q - b.q)) {
      const x = Math.min(left, c.n);
      c.book *= (c.n - x) / c.n;
      c.n -= x;
      left -= x;
      if (!left) break;
    }
    S.fleet = S.fleet.filter(c => c.n > 0);
    const paid = repay(gross * share);
    S.cash += gross - paid;
    S.sold[g] += n - left;
    return { gross, paid, price };
  }
  // Sell the oldest chips until the loan to value is back to target.
  function sellDown(target) {
    for (let g = 0; g < GENS.length && ltv() > target; g++) {
      const own = ownedBy()[g];
      if (!own) continue;
      const d = debt(), c = collateral(), per = resale(g) / 1000, share = Math.min(1, d / c);
      const den = per * (0.95 * share - target);
      let n = den > 0 ? Math.ceil((d - target * c) / den) : own;
      n = Math.min(own, Math.max(1, n));
      sellChips(g, n);
    }
  }
  function dry(fn) {   // try something, then put everything back
    const snap = JSON.stringify({ fleet: S.fleet, loans: S.loans, cash: S.cash, sold: S.sold });
    const out = fn();
    const o = JSON.parse(snap);
    S.fleet = o.fleet; S.loans = o.loans; S.cash = o.cash; S.sold = o.sold;
    return out;
  }
  function sellForCash() {   // oldest spare chips first, until cash is back above zero
    for (let g = 0; g < GENS.length && S.cash < 0; g++) {
      const own = ownedBy()[g];
      if (!own) continue;
      const share = Math.min(1, debt() / Math.max(1e-9, collateral()));
      const net = 0.95 * resale(g) / 1000 * (1 - share);
      const n = net > 1e-6 ? Math.min(own, Math.ceil(-S.cash / net)) : own;
      sellChips(g, n);
    }
  }
  const halideOpen = () => !S.halide && !S.flags.halideNo && S.q >= 2 && S.q <= 8;
  const halideAmt = () => Math.min(150, 1.3 * worth() / 3);
  function takeHalide() {
    const amt = halideAmt(), dn = amt / (1.3 * worth() / N());
    S.own.halide += dn;
    S.credit += amt;
    S.halide = { q: S.q, amt };
  }
  // The first quarter a contract's GPUs can all be running: now if they're in the warehouse, else when the last of
  // them arrives. Nobody is billed for GPUs still on a ship.
  function startOf(g, n) {
    let have = ownedBy()[g];
    for (const d of S.deals) if (d.g === g && d.end >= S.q) have -= d.n;
    if (have >= n) return S.q;
    const ords = S.orders.filter(r => r.g === g).sort((a, b) => a.arrive - b.arrive);
    for (const r of ords) { have += r.n; if (have >= n) return r.arrive; }
    return ords.length ? ords[ords.length - 1].arrive : S.q;
  }
  function sign(o, pre) {
    const start = startOf(o.g, o.n), end = o.c === "colonnade" ? o.end : start + (o.c === "houndmind" ? 11 : 7);
    const d = { c: o.c, g: o.g, n: o.n, price: o.price, start, end, prepaid: 0, preUsed: 0, billed: 0, paid: 0, unpaid: 0 };
    if (pre) { d.prepaid = 2 * d.n * d.price * HQ / 1e6; S.cash += d.prepaid; }
    S.deals.push(d);
    if (o.c === "colonnade") S.flags["col" + S.q] = true;
    if (o.c === "houndmind") S.hound = d;
    if (o.c === "mothwing") S.moth = d;
    return d;
  }
  function powerOpts() {
    const q = S.q, L = [];
    if (q <= 5 && !S.used.sub) L.push({ id: "sub", mw: 40, now: 45, later: 0, ready: q + 3, label: "Upgrade the substation" });
    if (q >= 2 && q <= 8 && !S.used.mill) L.push({ id: "mill", mw: 30, now: 30 * MILL[q], later: 0, ready: q + 1, label: "Buy the paper mill's power contract" });
    if (q >= 3 && q <= 8 && !S.used.site) L.push({ id: "site", mw: 100, now: 60, later: 90, ready: q + 5, label: "Build on the old smelter site" });
    return L;
  }
  function buyPower(p) {
    S.cash -= p.now;
    S.used[p.id] = true;
    S.projects.push({ id: p.id, mw: p.mw, ready: p.ready, due: p.later, label: p.label, paid: p.now, q: S.q });
    S.powerSpent += p.now;
  }
  const ipoWindow = (q = S.q) => (q >= 6 && q <= 8) || (q >= 11 && q <= 13);
  function fileIPO() {
    const w = worth(), k = (w / N()) / 51;
    for (const key of Object.keys(S.own)) S.own[key] *= k;
    S.filed = { q: S.q, worth: w };
  }
  const ipoPrice = mood => Math.round(clamp(51 * worth() / S.filed.worth * (mood || 1), 26, 64));
  function list(p) {
    const dn = N() / 9;
    S.own.public += dn;
    S.cash += dn * p * 0.94;
    S.pub = { q: S.q, price: p, px: p, raised: dn * p * 0.94 };
    S.filed = null;
  }
  const borealOpen = () => !!S.pub && !S.boreal && S.q >= 8 && S.q <= 11;
  function borealTerms() { const value = BOREAL_MW * PV[S.q] * 1.2; return { value, dn: value / S.pub.px }; }
  function omniOffer() {
    const pend = S.projects.filter(p => !p.done);
    const power = S.mw * OMP[S.q] + pend.reduce((s, p) => s + 0.6 * p.mw * OMP[S.q], 0);
    const chips = 0.9 * fleetResale(), deposits = S.orders.reduce((s, r) => s + r.paid, 0);
    const equity = power + chips + deposits + S.cash + S.credit - debt() - pend.reduce((s, p) => s + p.due, 0);
    return { power, chips, deposits, equity, you: youFrac() * Math.max(0, equity), ps: equity / N(), pendMW: pend.reduce((s, p) => s + p.mw, 0) };
  }
  function coinValue() {   // sell the chips, repay Penhallow, keep the rigs and the power
    const chips = 0.95 * fleetResale();
    const breakFees = S.deals.filter(d => d.end >= S.q).reduce((s, d) => s + 0.1 * d.n * d.price * HQ / 1e6 * Math.max(0, d.end - S.q), 0);
    const mine = Math.min(S.rigCap, S.mw) * (MINE_REV * COIN[S.q] * S.coinN[S.q] - MINE_COST) - 2;
    const equity = S.cash + S.credit + chips - debt() - breakFees + 12 * Math.max(0, mine) + PWR * S.mw * PV[S.q];
    return { equity: Math.max(0, equity), mine, breakFees, you: youFrac() * Math.max(0, equity) };
  }
  function severity() {
    const h0 = S.last, rev = h0 && h0.revenue > 0 ? h0.revenue : 1;
    const rel = h0 ? h0.rev.halide / rev : 0, col = h0 ? h0.rev.colonnade / rev : 0;
    return 0.25 * (S.life - 4) + (S.own.halide > 0 ? 0.15 : 0) + 1.5 * rel + 0.5 * Math.max(0, col - 0.5);
  }
  function topShare(r) {
    let best = { c: null, v: 0 };
    for (const c of ["colonnade", "houndmind", "mothwing", "halide"]) {
      const v = r.revenue > 0 ? r.rev[c] / r.revenue : 0;
      if (v > best.v) best = { c, v };
    }
    return best;
  }

  /* ---------- the quarter closes: cash, books, loans, the share price ---------- */
  function close() {
    const q = S.q, r = calc(q);
    for (const [d, x] of r.bill) {
      d.preUsed += x.p;
      d.billed += x.b;
      if (paying(d, q)) d.paid += x.b; else { d.paid += x.p; d.unpaid += x.b - x.p; }
    }
    for (const c of S.fleet) c.book -= Math.min(c.book, c.book / Math.max(1, S.life * 4 - (q - c.q)));
    let principal = 0;
    for (const l of S.loans) if (l.q < q) { const p = Math.min(l.bal, l.per); l.bal -= p; principal += p; }
    S.loans = S.loans.filter(l => l.bal > 0.005);
    S.cash += r.cashIn - r.opex - r.over - r.interest - principal;
    if (S.pub) S.pub.px = Math.max(0.5, Math.pow(S.pub.px, 0.4) * Math.pow(fairPS(), 0.6) * Math.exp(0.05 * R.gauss()));
    const top = topShare(r);
    const rec = {
      q, rev: r.rev, revenue: r.revenue, costs: r.opex + r.over, ebitda: r.ebitda, dep: r.dep, interest: r.interest, principal, ni: r.ni,
      cash: S.cash, debt: debt(), resale: fleetResale(), coll: collateral(), book: bookValue(), gpus: gpus(), powered: r.a.powered,
      boxed: sumA(r.a.boxed), mw: S.mw, gpuMW: r.a.gpuMW, mineMW: r.a.mineMW, life: S.life, px: S.pub ? S.pub.px : null,
      stake: stake(), top, short: r.short, unpaid: r.unpaid, mineQ: S.mineQ, omni: omniOffer().you,
    };
    S.hist.push(rec);
    S.last = rec;
    S.peakGPU = Math.max(S.peakGPU, rec.gpus);
    S.peakDebt = Math.max(S.peakDebt, rec.debt);
    const L = rec.coll > 0 ? rec.debt / rec.coll : 0;
    if (rec.debt > 0.05 && L > S.peakLTV.v) S.peakLTV = { v: L, q };
    if (top.v > S.peakShare.v) S.peakShare = { v: top.v, c: top.c, q };
    return r;
  }

  /* ---------- chat ---------- */
  const say = (who, text, o = {}) => G.chat.say(who, text, o);
  const town = (who, text) => G.chat.say(who, text, { thread: "town" });
  // Questions in chat close with the quarter: the question is posted, then the replies, so one still being typed
  // when the quarter ends can be waited for and expired instead of turning up in the next one.
  const expiring = new Map(), pend = {}, typing = new Set();
  function askT(who, text, choices, o = {}) {
    const tid = o.thread || who;
    pend[tid] = (pend[tid] || 0) + 1;
    expiring.set(tid, { v: o.expire === undefined ? null : o.expire, text: o.timeoutText });
    return (async () => {
      const posted = say(who, text, { thread: tid, mood: o.mood });
      typing.add(posted);
      await posted;
      typing.delete(posted);
      const v = await G.chat.ask(who, null, choices, { thread: tid });
      if (!--pend[tid]) expiring.delete(tid);
      return v;
    })();
  }
  async function expireAsks() {
    if (typing.size) await Promise.all([...typing]);
    await G.sleep(30);
    for (const [tid, x] of [...expiring]) {
      if (x.text !== false) G.chat.sys(typeof x.text === "string" ? x.text : "No answer from you. The quarter closed.", { thread: tid });
      G.chat.cancelAsk(tid, x.v);
    }
  }

  /* ---------- the turn: three moves a quarter ---------- */
  let gate = null;
  function waitMove() { return new Promise(res => { gate = res; S.open = true; render(); }); }
  function move(kind) {
    if (!gate) return;
    const g = gate;
    gate = null;
    S.open = false;
    render();
    g(kind);
  }
  async function runKey(id) {
    if (!S.open || S.busy || S.over) return;
    S.busy = id;
    render();
    let used = false;
    try { used = !!(await FLOW[id]()); } catch (e) { console.error(e); }
    S.busy = null;
    if (S.over) return;
    if (used) move("act"); else render();
  }
  async function playMoves() {
    while (!S.over && S.moves < 3) {
      const m = await waitMove();
      if (S.over || m === "end") return;
      S.moves++;
    }
  }

  const dl = rows => `<dl class="tm-kv gr-mkv">${rows.map(([k, v, cls, sum]) => `<dt${sum ? ' class="tm-sum"' : ""}>${k}</dt><dd class="${[sum ? "tm-sum" : "", cls || ""].join(" ").trim()}">${v}</dd>`).join("")}</dl>`;

  /* ---------- the keys ---------- */
  const FLOW = {};

  FLOW.order = async () => {
    const gs = orderable(), cap = allocLeft();
    if (!gs.length || cap < 500) return false;
    const fund = S.cash + S.credit, need = needMW(), have = S.mw + pendingMW();
    const rows = gs.map(g => { const x = GENS[g]; return `<tr><th>${x.name}</th><td>${kUSD(x.list)}</td><td>${qLab(arrival(g))}</td><td>${x.kw} kW</td><td>${x.ship <= S.q ? usd(spot(g)) + " an hour" : "not shipping yet"}</td></tr>`; }).join("");
    const body = `<table class="gr-mt"><thead><tr><th>Chip</th><th>Price</th><th>Arrives</th><th>Power each</th><th>Rents for</th></tr></thead><tbody>${rows}</tbody></table>
      <p>Halide takes 25% now and the rest on delivery. ${S.credit > 0.5 ? `Halide's own ${M(S.credit)} pays first. ` : ""}You have ${M(S.cash)} in cash.</p>
      <p>Power: what you own and have ordered already needs ${mwF(need)}. You have ${mwF(S.mw)}${pendingMW() ? `, with ${mwF(pendingMW())} more being built` : ""}. A GPU without power sits in its box.</p>`;
    const opts = [];
    for (const g of gs) {
      const sizes = [...new Set([Math.max(500, r500(cap / 2)), r500(cap)])].filter(n => n >= 500 && n <= cap);
      for (const n of sizes) {
        const cost = n * GENS[g].list / 1000, dep = 0.25 * cost, mw = n * GENS[g].kw / 1000;
        const short = need + mw > have + 0.01;
        opts.push({ id: `${g}:${n}`, label: `${num(n)} ${GENS[g].name}s`, disabled: dep > fund + 0.005,
          detail: `${M(cost)}: ${M(dep)} now, ${M(cost - dep)} in ${qLab(arrival(g))}. Needs ${mwF(mw)}${short ? ", which you don't have yet" : ""}.` });
      }
    }
    opts.push({ id: "no", label: "Not now" });
    const v = await G.decide({ from: "skyler", mood: "smile", title: "Order chips", meta: `Your Halide allocation this quarter: ${num(cap)} chips`, body, options: opts, wide: true });
    if (v === "no" || v == null) return false;
    const [g, n] = String(v).split(":").map(Number);
    const r = order(g, n);
    say("skyler", pick([
      `Done! ${num(n)} ${GENS[g].name}s, arriving ${qLab(r.arrive)}. I'll send a card.`,
      `Booked: ${num(n)} ${GENS[g].name}s for ${qLab(r.arrive)}. You won't regret it. Not this year.`,
      `${num(n)} ${GENS[g].name}s for ${qLab(r.arrive)}. Halide thanks you. I thank you. My quota thanks you.`,
    ]), { mood: "grin" });
    const need2 = needMW(), have2 = S.mw + pendingMW();
    if (need2 > have2 + 0.05) say("imogen", `That's ${mwF(need2)} of chips and rigs for ${mwF(have2)} of power, counting what's being built. About ${num(Math.ceil((need2 - have2) * 1000 / GENS[g].kw))} ${GENS[g].name}s will sit in their boxes unless we find more.`, { mood: "worried" });
    if (!S.flags.torvOrder) { S.flags.torvOrder = true; say("torvald", "I've cleared the north end of the warehouse for your expensive heaters. The rigs have moved to the south end. They know.", { mood: "sad" }); }
    return true;
  };

  FLOW.sell = async () => {
    const f = freeOwned(), share = Math.min(1, debt() / Math.max(1e-9, collateral()));
    const opts = [];
    f.forEach((n, g) => {
      if (n < 1) return;
      for (const k of [...new Set([n, r500(n / 2)])].filter(k => k >= 1)) {
        const gross = k * 0.95 * resale(g) / 1000;
        opts.push({ id: `${g}:${k}`, label: `Sell ${num(k)} ${GENS[g].name}s`,
          detail: `${kUSD(0.95 * resale(g))} each, ${M(gross)} in all${share > 0.001 ? `, of which Penhallow takes ${M(gross * share)}` : ""}. New, they cost ${kUSD(GENS[g].list)}.` });
      }
    });
    if (!opts.length) return false;
    opts.push({ id: "no", label: "Keep them" });
    const v = await G.decide({ from: "imogen", title: "Sell old chips", body: "<p>These are the GPUs no contract needs. A broker will take them at 95% of today's resale price. Penhallow is repaid its share first: the chips are its collateral.</p>", options: opts.slice(0, 7) });
    if (v === "no" || v == null) return false;
    const [g, n] = String(v).split(":").map(Number);
    const r = sellChips(g, n);
    say("imogen", `Sold ${num(n)} ${GENS[g].name}s at ${kUSD(r.price)} each. ${r.paid > 0.05 ? `Penhallow took ${M(r.paid)}, and ` : ""}${M(r.gross - r.paid)} came to us.`);
    return true;
  };

  FLOW.life = async () => {
    const opts = [4, 5, 6].map(y => ({ id: "y" + y, label: `${y} years${y === S.life ? ", as now" : ""}`,
      detail: `Reported profit this quarter: about ${M(runRate(y).ni)}. Investors would value the company at about ${M(worth(y))}.` }));
    opts.push({ id: "no", label: "Leave it" });
    const body = `<p>The auditors will accept any life from four to six years. Nothing about the chips changes, and nothing about the cash: only the profit we report, and so what investors will pay for it.</p>${S.q >= 6 ? `<p>For what it's worth, a Kestrel bought for $30k in 2023 would sell for ${kUSD(resale(0))} today.</p>` : ""}`;
    const v = await G.decide({ from: "imogen", title: "How long do our chips last?", meta: "Depreciation life, for the accounts", body, options: opts });
    if (v === "no" || v == null) return false;
    const y = Number(String(v).slice(1));
    if (y === S.life) return false;
    S.life = y;
    S.lifeLog.push({ q: S.q, life: y });
    say("imogen", y === 6 ? "Six years it is. The chips don't know. The profit does." : y === 5 ? "Five years: halfway between the auditors and the investors, which is where auditors like to stand." : "Four years. Conservative. Someone will be disappointed, and it won't be the auditors.", { mood: y > 4 ? "worried" : "smile" });
    if (y > 4 && S.flags.leoMet && !S.flags.leoLife) { S.flags.leoLife = true; say("leopold", "Interesting change to your accounts. No question. Just interesting.", { mood: "smug" }); }
    return true;
  };

  function houndNote() {
    if (!S.checked.houndmind && S.checked.houndmind !== 0) return "";
    return S.q <= 2 ? " Imogen: they can pay for about a quarter, then they need to raise again." : " Imogen: they can pay until about Q2 2025.";
  }
  FLOW.sign = async () => {
    const L = offers().filter(o => !o.none), opts = [];
    for (const o of L) {
      const perQ = o.n * o.price * HQ / 1e6, quarters = o.end - S.q + 1, x = GENS[o.g].name;
      if (o.c === "colonnade") opts.push({ id: "colonnade", label: `Colonnade: ${num(o.n)} ${x}s at ${usd(o.price)} an hour`,
        detail: `Take-or-pay until Q2 2026: ${M(perQ)} a quarter, up to ${M(perQ * quarters)} in all.${S.checked.colonnade != null ? " Imogen: they can pay; whether they'll still want us in 2026 is another question." : " Colonnade has never paid an invoice late."}` });
      if (o.c === "houndmind") {
        opts.push({ id: "houndmind", label: "Houndmind: 4,000 Kestrels at $3.80 an hour", detail: `Take-or-pay for three years: ${M(perQ * 12)}. You have ${num(spareBy()[0])} Kestrels to spare; the rest you'd have to buy.${houndNote()}` });
        if (o.pre) opts.push({ id: "houndpre", label: "Houndmind, with two quarters paid up front", detail: `The same contract, and ${M(perQ * 2)} in cash today. They've just raised $300m.` });
      }
      if (o.c === "mothwing") opts.push({ id: "mothwing", label: `Mothwing Labs: ${num(o.n)} ${x}s at ${usd(o.price)} an hour`,
        detail: `Take-or-pay for two years: ${M(perQ * 8)}. Mothwing writes apology emails for airlines.${S.checked.mothwing != null ? (S.mothGood ? " Imogen: good for it." : " Imogen: nine months of cash.") : ""}` });
    }
    if (!opts.length) return false;
    opts.push({ id: "no", label: "Keep them on the spot market" });
    const spare = spareBy(), b = shipped();
    const body = `<p>Take-or-pay: the customer pays for every GPU you deliver, used or not. Nobody pays for GPUs you don't have, or can't power.</p><p>Chips nobody has claimed, owned or on order: ${spare.map((n, g) => (n ? `${num(n)} ${GENS[g].name}s` : null)).filter(Boolean).join(", ") || "none"}. On the spot market a ${GENS[b].name} rents for ${usd(spot(b))} an hour and is busy about ${pc(util(b))} of the time.</p>`;
    const v = await G.decide({ title: "Sign a customer", meta: `${qLab(S.q)}: offers on the table`, body, options: opts, wide: true });
    if (v === "no" || v == null) return false;
    const o = L.find(x => x.c === (v === "houndpre" ? "houndmind" : v));
    const d = sign(o, v === "houndpre");
    if (d.c === "colonnade") {
      say("gwen", S.flags.gwenPO ? "Received. Same terms. Same page 96." : "Received. The purchase order follows: 140 pages. Page 96 is the one that matters. We can't be billed for GPUs you don't deliver.", { mood: "smile" });
      if (!S.flags.gwenPO) town("agnes", "The warehouse has a customer called Colonnade. Kenji says they make the software on the council's computers. Kenji, how do you know that?");
      S.flags.gwenPO = true;
    } else if (d.c === "houndmind") {
      say("cosimo", "WOOF. Sorry. That's the team. They're excited.", { mood: "grin" });
      if (!d.prepaid) say("imogen", "We've signed a $400m contract with a company that has raised less than a tenth of that. I've added a tab to the spreadsheet called 'dogs'.", { mood: "worried" });
      town("kenji", "wait you're doing the dog AI?? my dog is going to be so confused");
    } else {
      G.news("Mothwing Labs signs a two-year deal with Sleetwater for GPUs. Its press release apologises for the delay.");
    }
    return true;
  };

  const CHECK = {
    colonnade: () => "I've been through Colonnade. More cash than some countries, and every invoice paid to the minute. It has also bought land in three states and is hiring data-center engineers by the hundred. They can pay. Whether they'll still want us in 2026 is another question.",
    houndmind: () => (S.q <= 2 ? "Houndmind has $40m in the bank and spends $3m a month, mostly on dog treats for testing. Our contract would cost them $33m a quarter once the chips arrive. They can pay for about a quarter, then they need to raise again."
      : S.q <= 4 ? "Houndmind raised $300m and spends $25m a month. They can pay us until about Q2 2025, unless the dogs start paying."
        : S.q <= 7 ? "They raised $1bn. They spend $110m a month, $60m of it on an advert during a dog show. They can pay us until about Q2 2025. After that it depends on the dogs."
          : "They've stopped paying everyone. The books are mostly cat pictures now."),
    mothwing: () => (S.mothGood ? "Mothwing has 30 months of cash and real revenue: three airlines pay it to write their apologies. I'd lend to them."
      : "Mothwing has nine months of cash. Two of its three airlines have paused. The third has also paused, and apologised. If we sign, I'd expect the invoices to stop around Q3 2025."),
  };
  function checkable() {
    const L = [];
    if (S.q >= 1 && S.checked.colonnade == null) L.push("colonnade");
    if (S.q >= 1 && (S.q <= 3 || (S.hound && S.q <= 8))) L.push("houndmind");
    if (S.q >= 3 && S.q <= 8 && S.checked.mothwing == null) L.push("mothwing");
    return L;
  }
  FLOW.check = async () => {
    const L = checkable();
    if (!L.length) return false;
    const what = { colonnade: "The software giant. Your best prospect.", houndmind: "A chatbot for dogs.", mothwing: "Apology emails for airlines." };
    const opts = L.map(c => ({ id: c, label: CN[c], detail: what[c] }));
    opts.push({ id: "no", label: "Not now" });
    const v = await G.decide({ from: "imogen", title: "Check a customer's books", body: "<p>I can spend a week in their filings, their bank statements and their job adverts. Take-or-pay is only as good as the company paying.</p>", options: opts });
    if (v === "no" || v == null) return false;
    S.checked[v] = S.q;
    say("imogen", CHECK[v](), { mood: v === "mothwing" && !S.mothGood ? "worried" : "neutral" });
    G.chat.open("imogen");
    return true;
  };

  FLOW.loan = async () => {
    const room = headroom();
    if (room < 1) return false;
    const rate = RATE(S.q) + (S.waiver != null ? 0.03 : 0), c = collateral(), d = debt();
    const opts = [1, 0.5, 0.25].map(f => ({ id: "f" + f, label: `Borrow ${M(room * f)}`, detail: `Loan to value afterwards: ${pc((d + room * f) / c)}. Repaid over three years at ${pc(rate, 1)} a year.` }));
    opts.push({ id: "no", label: "Not now" });
    const onOrd = c - fleetResale();
    const body = dl([["Your chips would sell for", M(fleetResale())], ...(onOrd > 0.5 ? [["Half the price of chips on order", M(onOrd)]] : []), ["You owe Penhallow", M(d)], ["Loan to value now", d > 0.05 ? pc(d / c) : "no debt"], ["The limit, tested every quarter", "80%"]])
      + `<p>Penhallow lends up to 65% of what your chips would fetch today${S.q >= 4 ? ", plus half the price of chips on order" : ""}, and checks that number at the end of every quarter. Owe more than 80% of it and you've broken the covenant.</p>`;
    const v = await G.decide({ from: "augusta", title: "Borrow against your chips", meta: `Penhallow Credit, ${qLab(S.q)}`, body, options: opts });
    if (v === "no" || v == null) return false;
    const x = room * Number(String(v).slice(1));
    borrow(x);
    say("augusta", pick([`Done: ${M(x)} at ${pc(rate, 1)}. We'll mark your chips at the end of the quarter. We always do.`, `Wired. A pleasure, as ever. I'll be in touch at the end of the quarter. I'm always in touch at the end of the quarter.`]), { mood: "smile" });
    return true;
  };

  FLOW.equity = async () => {
    const disc = S.pub ? 0.93 : 0.9, p = sharePrice(disc);
    const opts = [0.05, 0.1, 0.2].map(f => { const dn = N() * f / (1 - f); return { id: "f" + f, label: `Sell ${pc(f)} of the company`, detail: `${M(dn * p)} of new money. Your stake goes from ${pc(youFrac(), 1)} to ${pc(S.own.you / (N() + dn), 1)}.` }; });
    opts.push({ id: "no", label: "Not now" });
    const body = S.pub ? `<p>A follow-on offering: new shares sold to funds at ${usd(p)}, a small discount to today's ${usd(S.pub.px)}.</p>`
      : `<p>New investors would buy in at ${M(worth() * disc)} for the whole company, a 10% discount to what it's worth today. Everyone's stake shrinks, including yours and Torvald's.</p>`;
    const v = await G.decide({ from: "imogen", title: "Raise equity", body, options: opts });
    if (v === "no" || v == null) return false;
    raise(Number(String(v).slice(1)), disc);
    say("torvald", S.raises.length === 1 ? "You've sold a slice of the company. Fine. Just don't sell the basement." : pick(["Another slice. At this rate I'll own the basement and a nice view of it.", "More new shareholders. I've started a list of their names so I can be polite to them.", "Every time you do that, my bit of the company gets smaller and somehow I still have to come to the meetings."]), { mood: "worried" });
    return true;
  };

  FLOW.halide = async () => {
    if (!halideOpen()) return false;
    const amt = halideAmt(), dn = amt / (1.3 * worth() / N());
    const body = `<p>Halide invests ${M(amt)} in new shares, at 30% more than the company is worth today. It would own ${pc(dn / (N() + dn), 1)} of you, and your stake goes to ${pc(S.own.you / (N() + dn), 1)}.</p><p>Three conditions, which Skyler calls features. The money can only be spent on Halide chips. Your allocation doubles. And Halide will rent any of your GPUs that sit idle, up to 6,000 of them, at 70% of the going rate.</p>`;
    const v = await G.decide({ from: "skyler", mood: "grin", title: "Halide's offer", body, options: [{ id: "take", label: `Take ${M(amt)} from Halide` }, { id: "no", label: "Not now" }, { id: "never", label: "No, and please stop asking" }] });
    if (v === "never") { S.flags.halideNo = true; say("skyler", "Understood! I'll stop asking. I'll start hoping.", { mood: "sad" }); render(); return false; }
    if (v !== "take") return false;
    takeHalide();
    say("skyler", "Welcome to the family! Your allocation's doubled. And if you ever have GPUs nobody wants, we'll rent them. That's how much we believe in you.", { mood: "grin" });
    say("imogen", "For the record: Halide is now our shareholder, our supplier, and possibly our customer. I've drawn a diagram. It's a circle.", { mood: "worried" });
    if (S.flags.leoMet) say("leopold", "Congratulations on the Halide money. Lovely circle.", { mood: "smug" });
    return true;
  };

  FLOW.ipo = async () => (S.pub ? answerFlow() : fileFlow());
  async function fileFlow() {
    if (!ipoWindow() || S.filed) return false;
    const w = worth();
    const body = `<p>The window is open. Ravensworth would market the company at $47 to $55 a share, which values it at ${M(w * 47 / 51)} to ${M(w * 55 / 51)}, and sell 10% of it in new shares. The roadshow takes the quarter. You price at the start of ${qLab(S.q + 1)}, at whatever the order book says then.</p><p>Windows close. That's what makes them windows.</p>`;
    const v = await G.decide({ from: "tilda", title: "File for the IPO", body, options: [{ id: "file", label: "File for the IPO", detail: "Fourteen cities, sixty meetings, one slide that matters." }, { id: "no", label: "Not now" }] });
    if (v !== "file") return false;
    fileIPO();
    say("tilda", "Filed. The roadshow starts Monday. Wear comfortable shoes and say 'megawatt' a lot.", { mood: "smile" });
    say("torvald", "If we're going public, can the ticker be COIN? No? Fine.");
    return true;
  }
  async function pricing() {
    const late = S.q === 7, p = ipoPrice();
    const where = p < 47 ? "below the $47 to $55 range" : p > 55 ? "above the range" : "inside the range";
    const cover = p < 47 ? "1.3 times" : p <= 55 ? "three times" : "eight times";
    const body = `<p>The roadshow is done. ${late ? "Then the cheap-model news hit, and half the book asked for a lower price. " : ""}The order book is covered ${cover} at $${p}, ${where}. At that price the company is worth ${M(p * N())} before the new money, and you'd raise ${M(N() / 9 * p * 0.94)} after fees.</p>`;
    const v = await G.decide({ from: "tilda", title: "Price the IPO", meta: `${qLab(S.q)}, the night before the listing`, body,
      options: [{ id: "price", label: `Price at $${p}`, detail: "Ring the bell in the morning." }, { id: "pull", label: "Pull the IPO", detail: ipoWindow() ? "You can file again while the window's open." : "The next window may be a while." }] });
    if (v === "pull") {
      S.filed = null;
      say("tilda", "Pulled. I'll tell the fourteen cities. They'll be fine. They're cities.", { mood: "sad" });
      return;
    }
    list(p);
    G.news(`Sleetwater Compute lists as SLWC at $${p} a share, ${where}.`, { flash: true });
    say("tilda", p < 47 ? "Priced, below the range. Nobody remembers the price. Everybody remembers the bell. Mostly." : "Priced. Ring the bell gently: the last client broke it.", { mood: "smile" });
    say("torvald", "I rang the bell. Then I rang it again. They asked me to stop. Is that normal?", { mood: "grin" });
    town("kenji", `my teacher says you're on the stock market now. can i buy 1 share. it's $${p}. i have $11`);
    render();
  }

  function reportTitle(s) {
    if (S.life >= 6) return "Six years: why Sleetwater Compute's chips don't last that long";
    if (S.own.halide > 0) return "Halide's best customer is Halide";
    if (s >= 0.2) return "One customer, many questions";
    return "Sleetwater Compute: a few questions";
  }
  function publishReport() {
    const s = severity(), pre = S.pub.px;
    S.pub.px *= 1 - (0.08 + 0.25 * Math.min(1.2, s));
    S.report = { q: S.q, s, pre, answer: null, title: reportTitle(s), low: S.pub.px };
    G.news(`Undertow Research publishes "${S.report.title}", and says it is short SLWC. The shares fall ${pc(1 - S.pub.px / pre)}.`, { flash: true });
    const h0 = S.last || { rev: { halide: 0, colonnade: 0 }, revenue: 1 };
    const finds = [];
    if (S.life > 4) finds.push(`You depreciate your chips over ${S.life} years. Halide ships a new one every year, and a 2023 Kestrel already sells for ${pc(resale(0) / 30)} of its price.${S.leoQuote === "four" ? " In 2023 your company told me they last 'about four years'." : ""}`);
    if (S.own.halide > 0) finds.push(`Halide owns ${pc(S.own.halide / N(), 1)} of you, paid for chips with its own money, and pays rent on GPUs nobody else wants: ${pc(h0.rev.halide / Math.max(1, h0.revenue))} of last quarter's revenue.`);
    if (h0.rev.colonnade / Math.max(1, h0.revenue) > 0.5) finds.push(`One customer, Colonnade, is ${pc(h0.rev.colonnade / h0.revenue)} of your revenue.`);
    if (!finds.length) finds.push("Mostly, your power contract is suspiciously cheap. That's not a crime. Yet.");
    say("leopold", `Good morning. The report is public. In short: ${finds.join(" ")}`, { mood: "smug" });
    say("imogen", s >= 0.45 ? "Leopold's report is out. I've read it twice. Some of it is unfair. None of it is wrong." : "Leopold's report is out. It's thin. Mostly he's annoyed that we're boring.", { mood: s >= 0.45 ? "worried" : "neutral" });
  }
  async function answerFlow() {
    const r = S.report;
    if (!r || r.q !== S.q || r.answer) return false;
    const niNow = runRate().ni, ni4 = runRate(4).ni;
    const bb = Math.min(S.cash * 0.4, 0.05 * S.pub.px * N());
    const opts = [
      { id: "restate", label: S.life > 4 ? "Restate to four years and publish the Halide contracts" : "Publish everything: the lives, the contracts, the lot",
        detail: S.life > 4 ? `Reported profit falls from ${M(niNow)} to ${M(ni4)} a quarter. The shares fall a little more today.` : "Show Undertow's readers what's in the books." },
      { id: "deny", label: "Call it a hit piece and sue", detail: "Lawyers, a press release, and a very confident tone." },
      { id: "buyback", label: `Buy back ${M(bb)} of shares`, detail: "Tell the market the shares are cheap, with money.", disabled: bb < 1 },
      { id: "no", label: "Not now" },
    ];
    const v = await G.decide({ from: "imogen", title: "Answer Undertow", meta: `"${r.title}"`, body: `<p>The shares are down ${pc(1 - S.pub.px / r.pre)} since the report came out. The auditors have asked for a meeting. They've never asked for a meeting before.</p>`, options: opts });
    if (v === "no" || v == null) return false;
    r.answer = v;
    if (v === "restate") {
      if (S.life > 4) { S.life = 4; S.lifeLog.push({ q: S.q, life: 4, restated: true }); }
      S.pub.px *= r.s >= 0.45 ? 0.94 : 1.04;
      say("leopold", "Credit where it's due. I've covered my short. Mostly.", { mood: "neutral" });
    } else if (v === "deny") {
      S.pub.px *= 1.06;
      say("leopold", "A lawsuit. How flattering. I'll wait for the auditors.", { mood: "smug" });
    } else {
      S.cash -= bb;
      S.own.public = Math.max(0, S.own.public - bb / S.pub.px);
      S.pub.px *= 1.05;
      say("leopold", "A buyback. With the cash from the chips that last six years? Lovely.", { mood: "smug" });
    }
    return true;
  }

  FLOW.power = async () => {
    const L = powerOpts();
    if (!L.length) return false;
    const opts = L.map(p => ({ id: p.id, label: `${p.label}: +${p.mw} MW`, disabled: p.now > S.cash + 0.005,
      detail: `${M(p.now)} now${p.later ? ` and ${M(p.later)} when it's done` : ""}. Ready in ${qLab(p.ready)}.` }));
    opts.push({ id: "no", label: "Not now" });
    const body = `<p>You have ${mwF(S.mw)} today. The chips you own or have ordered need ${mwF(needMW())}${pendingMW() ? `, and ${mwF(pendingMW())} more is being built` : ""}.</p>${S.q >= 4 ? "<p>The Omnivore woman rang again. She asks about megawatts the way my grandson asks about biscuits.</p>" : "<p>Power doesn't arrive overnight. Nothing in this valley does.</p>"}`;
    const v = await G.decide({ from: "edna", title: "More power", meta: "Sleetwater Public Power", body, options: opts });
    if (v === "no" || v == null) return false;
    const p = L.find(x => x.id === v);
    buyPower(p);
    say("edna", { sub: "The substation crew starts Monday. Same crew as 1994. Two of them, anyway.", mill: "The paper mill's contract is yours. The mill's last day is Friday. They're having a cake.", site: "The old smelter site it is. 100 MW, five quarters and a great deal of concrete." }[p.id], { mood: "smile" });
    if (!S.flags.townPower) { S.flags.townPower = true; town("agnes", "Council has approved the warehouse's new power. Maude abstained, loudly."); }
    return true;
  };

  FLOW.mine = async () => {
    const now = calc(S.q), alt = calc(S.q, { mineQ: true });
    const live = S.deals.filter(d => d.end >= S.q).length;
    const cv = coinValue(), spotNow = sumA(now.a.spotN);
    const opts = [
      { id: "quarter", label: "Plug the rigs back in for a quarter", disabled: S.mineQ || !spotNow,
        detail: S.mineQ ? "They're already on." : !spotNow ? "No spot GPUs to switch off: the rigs already get every spare megawatt." : `Spot GPUs off until the quarter ends. Revenue this quarter: about ${M(alt.revenue)} instead of ${M(now.revenue)}. Contracts keep running.` },
      { id: "good", label: "Go back to the coin for good", detail: `Sell every chip, pay off Penhallow${live ? ", buy your way out of the contracts" : ""}, and mine. Your stake would be worth about ${M(cv.you)}. The story ends here.` },
      { id: "no", label: "Not now" },
    ];
    const v = await G.decide({ from: "torvald", mood: "grin", title: "Back to mining", meta: `The rigs can use ${mwF(S.rigCap)}`, body: "<p>The rigs are still there, at the south end of the warehouse. They've been waiting. I've been dusting them.</p>", options: opts });
    if (v === "quarter") {
      S.mineQ = true;
      S.mineQs.push(S.q);
      say("torvald", "THE RIGS ARE BACK. Sorry. Shouting. The rigs are back.", { mood: "shout" });
      return true;
    }
    if (v === "good") { finish("coin", { forGood: true }); return true; }
    return false;
  };

  FLOW.omni = async () => {
    if (!(S.q >= 8 && S.omniMet)) return false;
    const o = omniOffer(), blocked = S.pub && o.ps <= S.pub.px;
    const body = dl([[`${mwF(S.mw)} of connected power, ${M(OMP[S.q])} a megawatt`, M(S.mw * OMP[S.q])], ...(o.pendMW ? [[`${mwF(o.pendMW)} being built`, M(o.power - S.mw * OMP[S.q])]] : []),
      ["Your chips, at 90% of resale", M(o.chips)], ...(o.deposits > 0.5 ? [["Deposits on chips on order", M(o.deposits)]] : []),
      ["Your cash", M(S.cash + S.credit)], ["Less what you owe Penhallow", M(-debt())], ["For the company", M(o.equity), "", true], ["For your stake", M(o.you), "", true]])
      + `<p>${S.pub ? `That's ${usd(o.ps)} a share, against ${usd(S.pub.px)} on the market today.` : "Omnivore pays cash and takes everything: the site, the contracts, the rigs and the chips."} The number goes up every quarter, for now.</p>`;
    const v = await G.decide({ from: "mireille", title: "Sell to Omnivore", meta: `Omnivore's offer, ${qLab(S.q)}`, body,
      options: [{ id: "sell", label: `Sell to Omnivore for ${M(Math.max(0, o.equity))}`, disabled: blocked || o.equity <= 0, detail: blocked ? "Your shareholders would vote it down: the market pays more." : `Your stake: ${M(o.you)}. The story ends here.` }, { id: "no", label: "Not now" }] });
    if (v !== "sell") return false;
    S.omniDeal = o;
    finish("power", { stake: o.you });
    return true;
  };

  FLOW.boreal = async () => {
    if (!borealOpen()) return false;
    const t = borealTerms();
    const body = `<p>Boreal Hash has ${BOREAL_MW} MW of connected power and 20,000 rigs mining the coin. Lennart wants ${M(t.value)}, paid in your shares: ${num(t.dn, 1)}m new shares at today's ${usd(S.pub.px)}. A fixed number of shares, however the price moves.</p><p>Boreal's shareholders vote at the end of ${qLab(S.q + 1)}. Until then the power is theirs.</p>`;
    const v = await G.decide({ from: "lennart", title: "Buy Boreal Hash", body, options: [{ id: "sign", label: "Sign the all-stock deal", detail: `${BOREAL_MW} MW, if the vote passes.` }, { id: "no", label: "Not now" }] });
    if (v !== "sign") return false;
    const before = fairPS();
    S.boreal = { q: S.q, px: S.pub.px, dn: t.dn, value: t.value };
    S.pub.px *= fairPS() / before;
    G.news(`Sleetwater Compute agrees to buy Boreal Hash, a coin miner with ${BOREAL_MW} MW, in an all-stock deal worth ${M(t.value)}. SLWC falls ${pc(1 - fairPS() / before)}.`);
    say("lennart", "Signed. Our shareholders vote at the end of next quarter. They're miners. They watch prices very closely.", { mood: "smile" });
    say("torvald", "We're buying a coin miner? With rigs? I've never been prouder of this company.", { mood: "grin" });
    return true;
  };

  /* ---------- the start of a quarter ---------- */
  async function arrivals() {
    const due = S.orders.filter(r => r.arrive <= S.q).sort((a, b) => a.q - b.q);
    for (const r of due) {
      let bal = r.cost - r.paid;
      const c = Math.min(S.credit, bal);
      S.credit -= c; r.paid += c; bal -= c;
      if (bal > S.cash + 0.005) {
        const v = await balanceMemo(r, bal - S.cash + 2);
        if (S.over) return;
        if (v === "cancel") {
          S.orders.splice(S.orders.indexOf(r), 1);
          S.cancelled.push({ g: r.g, n: r.n, lost: r.paid, q: S.q });
          S.bought[r.g] -= r.n;
          say("skyler", `No problem! Your ${num(r.n)} ${GENS[r.g].name}s have gone to someone who could pay. The deposit stays with us. That's what deposits are for.`, { mood: "sad" });
          continue;
        }
      }
      S.cash -= bal;
      r.paid += bal;
      deliver(r);
      G.news(`${num(r.n)} ${GENS[r.g].name}s arrive at the Sleetwater warehouse.`);
      if (!S.renamed) {
        S.renamed = true;
        S.name = "Sleetwater Compute";
        G.cast.torvald.firm = S.name;
        G.cast.imogen.firm = S.name;
        G.news("Sleetwater Mining renames itself Sleetwater Compute.");
        say("torvald", "They've changed the sign. I watched from the car park. I'm fine.", { mood: "sad" });
        town("maude", "Sign on the warehouse says Sleetwater Compute now. Torvald was out there in the snow watching them put it up.");
      }
    }
  }
  async function balanceMemo(r, need) {
    const x = GENS[r.g], extra = r.n * resale(r.g) / 1000 - (S.q >= 4 ? 0.5 * r.cost : 0);
    const room = Math.max(0, ADV * (collateral() + extra) - debt());
    const disc = S.pub ? 0.85 : 0.8, dn = need / sharePrice(disc);
    const v = await G.decide({ from: "skyler", title: "Chips arriving: pay the balance", meta: `${num(r.n)} ${x.name}s, ${qLab(S.q)}`,
      body: `<p>Your ${num(r.n)} ${x.name}s are on the loading dock. Halide needs the other ${M(r.cost - r.paid)} before the truck is unloaded. You have ${M(S.cash)}, so you're ${M(need - 2)} short, plus a little to keep the lights on.</p>`,
      options: [
        { id: "borrow", label: `Borrow ${M(need)} from Penhallow against them`, disabled: room < need, detail: room < need ? `Penhallow would lend ${M(room)}.` : `Loan to value afterwards: ${pc((debt() + need) / (collateral() + extra))}.` },
        { id: "raise", label: `Sell ${pc(dn / (N() + dn), 1)} of the company to pay`, disabled: dn / (N() + dn) > 0.4, detail: `At a discount, because Halide's truck is waiting. Your stake goes to ${pc(S.own.you / (N() + dn), 1)}.` },
        { id: "cancel", label: "Cancel the order", detail: `Halide keeps the ${M(r.paid)} deposit.` },
      ] });
    if (v === "borrow") borrow(need);
    if (v === "raise") raiseCash(need, disc);
    return v;
  }
  async function projectsDue() {
    for (const p of S.projects.filter(p => !p.done && p.ready <= S.q)) {
      if (p.due > 0) {
        if (p.due > S.cash + 0.005) {
          const need = p.due - Math.max(0, S.cash), disc = S.pub ? 0.85 : 0.8, dn = need / sharePrice(disc);
          const v = await G.decide({ from: "edna", title: "Pay the contractors", meta: p.label, body: `<p>The smelter site is finished. The contractors would like their ${M(p.due)}. You have ${M(S.cash)}.</p>`,
            options: [{ id: "raise", label: `Sell ${pc(dn / (N() + dn), 1)} of the company to pay`, disabled: dn / (N() + dn) > 0.4 }, { id: "drop", label: "Walk away from the site", detail: `You lose the ${M(p.paid)} already spent, and the 100 MW.` }] });
          if (S.over) return;
          if (v === "drop") { p.done = true; p.dropped = true; say("edna", "The site's gone back to the town. Kenji has started using it to practise driving.", { mood: "sad" }); continue; }
          raiseCash(need, disc);
        }
        S.cash -= p.due;
        p.paid += p.due;
        p.due = 0;
      }
      p.done = true;
      S.mw += p.mw;
      G.news(`${p.mw} MW of new power comes online at Sleetwater: ${p.label.toLowerCase().replace(/^upgrade/, "the upgraded").replace(/^buy the/, "the").replace(/^build on the/, "the")}.`);
      say("edna", `Your ${p.mw} MW is live. I switched it on myself. I always do.`, { mood: "smile" });
    }
  }
  async function specials() {
    const q = S.q;
    if (S.filed && S.filed.q < q) await pricing();
    if (S.over) return;
    if (S.pub && !S.report && q >= Math.max(9, S.pub.q + 2)) publishReport();
    const b = S.boreal;
    if (b && !b.voted && b.q === q - 1) {
      const need = 0.97 * b.px;
      if (S.pub.px >= need) { say("lennart", "Our holders are happy. The vote is at the end of the quarter. I'm told it's a formality. I've been told that before."); return; }
      const gap = (need - S.pub.px) * b.dn;
      const v = await G.decide({ from: "lennart", title: "Boreal's shareholders want more", meta: `They vote at the end of ${qLab(q)}`,
        body: `<p>When we signed, your shares were ${usd(b.px)}. Today they're ${usd(S.pub.px)}, so my holders are being offered ${M(b.dn * S.pub.px)} for a company they were promised ${M(b.value)} for. They vote at the end of the quarter.</p><p>Add ${M(gap)} in cash and I can get it through. Otherwise I can't promise anything, except that they'll vote.</p>`,
        options: [{ id: "pay", label: `Add ${M(gap)} in cash`, disabled: S.cash < gap }, { id: "hold", label: "Hold firm", detail: "The exchange ratio is the exchange ratio." }] });
      if (v === "pay") { S.cash -= gap; b.sweet = gap; say("lennart", "Thank you. That should do it. Probably."); }
      else { b.firm = true; say("lennart", "Understood. I'll pass that on. They'll be thrilled.", { mood: "worried" }); }
    }
  }
  function objective() {
    const q = S.q;
    G.objective(q <= 1 ? "<b>Pivot.</b> Order chips, find customers, borrow against what you own. Three moves a quarter, then the numbers."
      : q <= 5 ? "<b>Grow while chips are scarce.</b> In 2023 and 2024 they pay for themselves fast. Power takes quarters to build."
        : q <= 10 ? "<b>Every launch marks your chips down.</b> Keep what you owe Penhallow under 80% of what the chips would fetch."
          : q <= 12 ? "<b>Colonnade's agreement ends in Q2 2026.</b> Don't let one customer be most of your revenue when it does."
            : "<b>The end of 2026 is close.</b> Your score is your stake: list, sell, or keep going.");
  }
  // Omnivore buys data centers, not coin mines: it calls once a few thousand GPUs are running, from Q2 2025.
  function omniCheck(first) {
    if (S.omniMet || S.q < 8) return;
    if (alloc().powered >= 4000) {
      S.omniMet = true;
      say("mireille", "Mireille Dufort, Omnivore. We'd like to buy your site. And your power. And, I suppose, the chips. There's a number on your desk. It goes up every quarter. For now.");
    } else if (first) say("mireille", "Mireille Dufort, Omnivore. We buy data centers, not coin mines. When you're running a few thousand GPUs, I'll call again. I always call again.");
  }
  async function startQ(q) {
    S.q = q;
    S.moves = 0;
    S.mineQ = false;
    S.notes = [];
    G.setClock(qLab(q));
    G.scene(`Quarter ${q + 1} of 15`);
    objective();
    render();
    await arrivals();
    if (S.over) return;
    await projectsDue();
    if (S.over) return;
    await BEATS[q]();
    if (S.over) return;
    if (q > 8) omniCheck(false);
    await specials();
    render();
  }

  /* ---------- what happens each quarter ---------- */
  const BEATS = [
    async () => {   // Q2 2023
      const k = spot(0), perMW = 1000 / GENS[0].kw * k * 0.95 * HQ / 1e6;
      const rig = MINE_REV * COIN[0] * S.coinN[0], rigNet = 50 * (rig - MINE_COST);
      G.news("A chatbot goes viral. Every AI lab on earth wants graphics chips.", { flash: true });
      G.news(`Kestrel GPUs rent for about ${usd(k)} an hour, when anyone has one to rent.`);
      say("imogen", `Morning. Where we are: ${M(S.cash)} in cash, 50 MW of power at four cents a kilowatt-hour until 2038, and 6,000 mining rigs that clear about ${M(rigNet)} a quarter after the power bill.`);
      say("imogen", `A Kestrel GPU rents for ${usd(k)} an hour. A megawatt of Kestrels would bring in about ${M(perMW)} a quarter. A megawatt of rigs brings in ${M(rig)}. I did the arithmetic twice, then once more in pen.`);
      say("skyler", "Hi! Skyler, Halide Semiconductor. I hear you have power! I can do Kestrels: two quarters' lead time, 25% deposit, the rest on delivery. Allocation is tight. But I like you.");
      say("edna", "Edna Halvorsen, Sleetwater Public Power. Your contract is 50 MW until 2038. If you ever want more, the substation can take another 40 MW: $45m and three quarters. Nobody's asked since 1994.");
      town("maude", "Who ordered 40 pallets to the old warehouse? The truck is parked across my diner.");
      town("dolph", "Plough's broken again, if anyone's wondering about the road.");
      say("torvald", "The coin is up 4% this week and the rigs are humming. Why is Imogen sending me spreadsheets about chatbots?");
      askT("torvald", "One thing. Whatever we do, can we keep 5 MW of rigs running? For the coin. And for me.", [
        { id: "keep", label: "Keep 5 MW for the rigs", reply: "Keep 5 MW for the rigs. For the coin." },
        { id: "no", label: "The power goes where it earns most", reply: "The power goes where it earns most. Sorry, Torvald." },
      ], { expire: "none" }).then(v => {
        if (v === "keep") { S.keepMW = 5; say("torvald", "Thank you. The rigs thank you. I'll tell them.", { mood: "grin" }); }
        else if (v === "no") say("torvald", "Fine. I still have my basement.", { mood: "sad" });
        else say("torvald", "I'll take that as a maybe. The rigs will take it as a no.", { mood: "sad" });
        render();
      });
    },
    async () => {   // Q3 2023
      G.news("Houndmind, a start-up building a chatbot for dogs, raises $40m.");
      G.news(`Kestrel rental rates reach ${usd(spot(0))} an hour. Halide calls demand "unprecedented, and also very good".`);
      say("cosimo", "Hi!! Cosimo, Houndmind. We make Goodboy, a chatbot for dogs. Dogs talk to it. It talks back. They love it. We think.");
      say("cosimo", "We need 4,000 Kestrels for three years at $3.80 an hour, take-or-pay. That's $400m. I've rounded. It's on your desk.");
      say("imogen", "Houndmind raised $40m in July. It wants to sign a contract for $400m. I've checked the maths three times. The maths is fine. It's the dogs I'm worried about.");
      say("gwen", "Gwendolyn Achterberg, procurement, Colonnade Software. We need capacity. How many GPUs can you have powered by the end of the year? We pay every invoice on time. To the minute.");
      S.flags.gwenMet = true;
      say("augusta", "Augusta Marchbanks, Penhallow Credit. We lend against GPUs: up to 65% of what they'd fetch today, repaid over three years. We check that value every quarter. We're very flexible about everything except that.");
      town("kenji", "is it true the warehouse is building an AI. can it do chemistry");
      town("agnes", "Kenji, it's a school night.");
      if (!S.orders.length && !S.fleet.length) say("imogen", "We still haven't ordered a single chip. Skyler's allocation won't wait, and the lead time is two quarters.", { mood: "worried" });
    },
    async () => {   // Q4 2023
      G.news("Used Kestrels sell for more than new ones. A broker calls it 'a completely normal market'.");
      say("skyler", "Big news! Halide would like to invest in you. Up to $150m. You'd spend it on our chips, which is what makes it such a good investment.", { mood: "grin" });
      S.flags.leoMet = true;
      askT("leopold", "Hello. Leopold Sark, Undertow Research. Quick question for a project I'm working on: how long do your chips last?", [
        { id: "four", label: "About four years", reply: "About four years." },
        { id: "auditors", label: "As long as the auditors say", reply: "As long as the auditors say." },
        { id: "none", label: "No comment", reply: "No comment." },
      ], { expire: "none", timeoutText: false }).then(v => {
        S.leoQuote = v;
        say("leopold", v === "four" ? "Four. Noted. Thank you." : v === "auditors" ? "Lovely answer. I've written it down." : "Noted.", { mood: "smug" });
      });
      town("maude", "The warehouse roof is so warm the snow slides straight off. Dolph hasn't had to plough that road once.");
      town("dolph", "Feels wrong.");
      if (S.fleet.length && S.deals.length === 0) say("imogen", "Our first chips are on the spot market with no contract. That's fine while rents are this high. Rents are not always this high.");
    },
    async () => {   // Q1 2024
      G.news("Halide announces Osprey, 'much faster' than Kestrel. It ships in Q4 2024.", { flash: true });
      G.news("Houndmind raises $300m at a $2bn valuation.");
      G.news("Mothwing Labs, which writes apology emails for airlines, raises $120m.");
      say("imogen", "Two things. Osprey ships in Q4 2024, and the day it does, every Kestrel we own is worth less. Penhallow marks our chips at the end of every quarter.");
      if (gpus() > 0) {
        const r4 = runRate(4).ni, r6 = runRate(6).ni;
        say("imogen", `And: the auditors will accept a depreciation life of four to six years. We're on ${S.life}. On six, this quarter we'd report about ${M(r6)} instead of ${M(r4)}. Nothing else changes. That's rather the point.`);
      } else say("imogen", "And: if we ever own any chips, the auditors will let us say they last anything from four to six years. I mention it so you hear it from me first.");
      say("skyler", "Osprey pre-orders open next quarter! I've saved you a place in the queue. The queue is a spreadsheet. You're on row 4,000.");
      town("agnes", "The council has received a complaint about 'a hum'. The complainant is Maude.");
      town("maude", "It's in my teeth, Agnes.");
    },
    async () => {   // Q2 2024
      G.news("Halide says it will release a new AI chip every year.", { flash: true });
      G.news("Penhallow Credit raises its largest fund yet for loans secured by GPUs.");
      say("augusta", "Good news. Penhallow will now lend against chips you've ordered, not just chips you own: half the price. Rates are down to 11%. The covenant is unchanged. It is always unchanged.", { mood: "smile" });
      say("edna", "A woman from a company called Omnivore rang. She asked how many megawatts Sleetwater has. I said 'enough'. She laughed in a way I didn't care for.");
      if (S.hound) askT("cosimo", "Quick one: could the dogs get priority on the GPUs? Some of them are very senior dogs.", [
        { id: "yes", label: "Of course", reply: "Of course. Seniority matters." },
        { id: "no", label: "Every customer gets the same GPUs", reply: "Every customer gets the same GPUs, Cosimo." },
      ], { expire: "no", timeoutText: false }).then(v => say("cosimo", v === "yes" ? "The senior dogs thank you. One of them is our chief of staff." : "Totally fair. I'll tell the dogs. They won't understand, but they'll forgive you.", { mood: v === "yes" ? "grin" : "smile" }));
      if (gpus() > 0) {
        const now = calc(S.q), alt = calc(S.q, { mineQ: true });
        askT("torvald", "The coin hit a record this week. The rigs earn less than ever, because everyone else switched theirs on too. Can we plug the rigs back in for a quarter? Just to feel something.", [
          { id: "yes", label: "Fine, one quarter", reply: "Fine. One quarter." },
          { id: "no", label: "Not now", reply: "Not now, Torvald." },
        ], { expire: "no", timeoutText: false }).then(v => {
          if (v === "yes" && !S.mineQ && !S.over) { S.mineQ = true; S.mineQs.push(S.q); say("torvald", "THE RIGS ARE BACK. Sorry. Shouting. The rigs are back.", { mood: "shout" }); }
          else if (v !== "yes") say("torvald", "Understood. I'll feel something in the basement.", { mood: "sad" });
          render();
        });
        say("imogen", `If you say yes to Torvald: the rigs would make about ${M(alt.rev.mining)} this quarter, and our spot GPUs would stop making about ${M(now.rev.spot + now.rev.halide)}.`);
      }
      town("kenji", "my rig made 4 cents today. torvald says that's the spirit");
    },
    async () => {   // Q3 2024
      G.news("Houndmind raises $1bn at a $9bn valuation. Goodboy now tells dogs they're good in 41 languages.");
      if (!S.used.sub) say("edna", "Last call for the substation upgrade. After this quarter the queue for new connections is full until 2031.", { mood: "worried" });
      say("gwen", "Colonnade wants Ospreys. As many as you'll have. I'm told it's urgent. I'm always told it's urgent.");
      const d = debt();
      if (d > 0.05) {
        const res6 = S.fleet.reduce((s, c) => s + c.n * resale(c.g, 6) / 1000, 0) + S.orders.filter(r => r.arrive <= 6).reduce((s, r) => s + r.n * resale(r.g, 6) / 1000, 0);
        const ordC = S.orders.filter(r => r.arrive > 6).reduce((s, r) => s + 0.5 * r.cost, 0);
        const proj = (d - principalDue()) / Math.max(1, res6 + ordC);
        say("imogen", `Osprey ships next quarter. If used Kestrels fall the way the brokers expect, our loan to value goes from ${pc(ltv())} to about ${pc(proj)}. The limit is 80%.`, { mood: proj > 0.75 ? "worried" : "neutral" });
      }
      town("dolph", "A man from Omnivore asked me where the substation is. I pointed at it. Was that wrong?");
    },
    async () => {   // Q4 2024
      G.news(`Osprey ships. Kestrel rental rates fall to ${usd(spot(0))} an hour.`, { flash: true });
      G.news(`Used Kestrels now sell for about ${kUSD(resale(0))}, down from ${kUSD(resale(0, 5))} last quarter.`);
      S.notes.push(`Osprey shipped. A used Kestrel now fetches ${kUSD(resale(0))}, against ${kUSD(resale(0, 5))} a quarter ago, and Kestrels rent for ${usd(spot(0))} an hour.`);
      if (!S.pub) say("tilda", "Tilda Vandermeer, Ravensworth. The window for listings is open. I can market you at $47 to $55 a share. Windows close. That's what makes them windows.", { mood: "smile" });
      if (ltv() > 0.6) say("augusta", `We've marked your chips. Your loan to value is ${pc(ltv())}. The limit is 80%. I mention it because I'm required to, and because I enjoy it.`, { mood: "smile" });
      say("skyler", "Ospreys are shipping! Kestrels are still great, by the way. For some things. Smaller things.");
      town("maude", "Diner's doing breakfast for the warehouse night shift now. One of them tried to tip me in the coin.");
    },
    async () => {   // Q1 2025
      G.news("A small lab abroad releases a cheap, capable model. Halide's shares fall 17% in a day.", { flash: true });
      G.news("Rental rates for GPUs slip as labs wonder whether they need quite so many.");
      if (S.pub) {
        S.pub.px *= 0.85;
        say("imogen", "Our shares fell 15% this morning. We don't make models. We rent chips to people who do. Nobody is in the mood for the distinction.", { mood: "worried" });
      }
      say("gwen", "We're reviewing all capacity commitments. Nothing will change. We're just reviewing them.");
      say("cosimo", "Cheap models are great news for dogs! Dogs are very cheap!", { mood: "grin" });
      say("skyler", "Halide's view: cheaper models mean more people use models, which means more chips. Halide's view is always that it means more chips.");
      town("agnes", "Council would like to know whether the warehouse is still 'the future'. Asking for the minutes.");
    },
    async () => {   // Q2 2025
      G.news("Houndmind pivots to cats. 'Dogs were a beachhead,' says its founder.", { flash: true });
      if (S.hound) {
        S.hound.end0 = S.hound.end;
        S.hound.end = Math.min(S.hound.end, S.q);
        S.hound.defaulted = S.q;
        say("cosimo", "Big news! We're pivoting to cats. Cats don't need GPUs: they ignore everything. So we won't be needing yours. Lawyers will be in touch about the take-or-pay. Ours. Yours too, probably.", { mood: "grin" });
        S.notes.push(`Houndmind stopped paying. Its ${num(S.hound.n)} Kestrels sat idle while the lawyers talked; next quarter they go back on the spot market.`);
        askT("cosimo", "Honest question. Would you take Houndmind shares instead of what we owe you? They're worth a lot. On paper. To cats.", [
          { id: "paper", label: "Take the shares", reply: "Fine. Send the shares." },
          { id: "court", label: "See you in court", reply: "See you in court, Cosimo." },
        ], { expire: "court" }).then(v => {
          S.flags.houndAns = v;
          say("cosimo", v === "paper" ? "Amazing. You won't regret it. Whiskerly is going to be huge." : "Totally get it. Our lawyers love you already.", { mood: "grin" });
        });
        if (S.pub) S.pub.px *= 0.92;
      } else say("imogen", "Houndmind stopped paying everyone this morning. I've never been so glad to have been ignored by a dog company.");
      omniCheck(true);
      if (S.pub) say("lennart", "Lennart Skog, Boreal Hash. We have 150 MW and a lot of rigs. You have a share price. Shall we?");
      else say("lennart", "Lennart Skog, Boreal Hash. We have 150 MW. If you ever list, call me. I only take shares I can sell.");
      say("skyler", "Harrier pre-orders are open! It's the fastest chip ever made. Until next year.");
      town("kenji", "my cat is apparently an AI customer now");
    },
    async () => {   // Q3 2025
      G.news("Spot rates for Ospreys slip as Harrier pre-orders pile up.");
      if (S.moth && !S.mothGood && S.moth.end >= S.q) {
        S.moth.end0 = S.moth.end;
        S.moth.end = Math.min(S.moth.end, S.q);
        S.moth.defaulted = S.q;
        G.news("Mothwing Labs stops paying its suppliers. Its own software wrote the apology.", { flash: true });
        say("imogen", "Mothwing has stopped paying. Its apology arrived before the invoice did. It's very good.", { mood: "worried" });
        S.notes.push(`Mothwing Labs stopped paying. Its ${num(S.moth.n)} ${GENS[S.moth.g].name}s go back on the spot market next quarter.`);
      }
      if (COLWANT[S.q] && S.flags.gwenMet) say("gwen", "We can take more GPUs through to the end of our agreement in Q2 2026, if you have them.");
      town("agnes", "Council has renamed the warehouse road 'Compute Way'. Dolph has refused to plough a road with that name.");
    },
    async () => {   // Q4 2025
      G.news(`Harrier ships. Osprey rental rates fall to ${usd(spot(1))} an hour.`, { flash: true });
      G.news(`Used Ospreys now sell for about ${kUSD(resale(1))}, from ${kUSD(resale(1, 9))} a quarter ago.`);
      S.notes.push(`Harrier shipped. A used Osprey now fetches ${kUSD(resale(1))}, a Kestrel ${kUSD(resale(0))}.`);
      if (S.omniMet) say("mireille", `Omnivore's number for your company has gone up again: ${M(Math.max(0, omniOffer().equity))}. It will keep going up until the day it doesn't.`);
      town("maude", "Two people from Omnivore came in for coffee. They measured the diner. Twice.");
    },
    async () => {   // Q1 2026
      G.news("Colonnade will build its own data centers. 'We love our partners,' says a spokesperson.", { flash: true });
      G.news("Halide announces Condor. It ships in Q4 2026.");
      if (S.pub) S.pub.px *= 0.88;
      if (S.deals.some(d => d.c === "colonnade")) {
        say("gwen", "Nothing personal. When our agreement ends in Q2 we'll renew a small part of it. About 20%. Possibly less. I'll know when I'm told.");
        const r = calc(S.q), sh = r.revenue > 0 ? r.rev.colonnade / r.revenue : 0;
        say("imogen", `Colonnade is ${pc(sh)} of our revenue this quarter. Its agreement ends after Q2. If it's still more than half when it goes, we have a problem with a very simple shape.`, { mood: sh >= 0.5 ? "worried" : "neutral" });
      }
      if (S.flags.houndAns === "paper") {
        if (S.houndLuck) { const x = 0.25 * S.hound.n * S.hound.price * HQ / 1e6 * 4; S.cash += x; S.flags.houndCash = x; G.news(`Omnivore buys Whiskerly, Houndmind's chatbot for cats. Your Houndmind shares become ${M(x)}.`); }
        else { S.flags.houndCash = 0; G.news("Houndmind closes Whiskerly. Cats, it turns out, also ignore chatbots."); }
      } else if (S.flags.houndAns === "court") {
        const x = 0.04 * S.hound.n * S.hound.price * HQ / 1e6 * Math.max(1, (S.hound.end0 || S.hound.end) - S.hound.end);
        S.cash += x;
        S.flags.houndCash = x;
        G.news(`A court awards Sleetwater Compute ${M(x)} from what is left of Houndmind.`);
      }
      if (!S.pub) say("tilda", "The window has reopened. Not as wide. $47 to $55 is still possible, if you squint.");
      town("agnes", "The Colonnade news is on the radio. Maude has started a jar for the warehouse.");
    },
    async () => {   // Q2 2026
      G.news("Colonnade's first data center opens. It looks a lot like yours.");
      if (S.deals.some(d => d.c === "colonnade" && d.end === 12)) {
        say("gwen", "Our agreement ends this quarter. The renewal letter is short: about 20% of the GPUs, at whatever the market pays then. That's the whole letter.");
        const r = calc(S.q), sh = r.revenue > 0 ? r.rev.colonnade / r.revenue : 0;
        if (sh >= 0.45) say("imogen", `Colonnade is still ${pc(sh)} of revenue. After this quarter, about four fifths of that stops.`, { mood: "worried" });
      }
      town("dolph", "Plough's broken again. First time in three years. Feels right.");
    },
    async () => {   // Q3 2026
      say("edna", "After forty years I'm retiring. My replacement starts Monday. He's from Omnivore's consultants. I'm joking. He's from Omnivore.");
      askT("edna", "Will you come to the party at the dam on Friday? There'll be cake.", [
        { id: "come", label: "I'll be there", reply: "I'll be there." },
        { id: "flowers", label: "Send flowers", reply: "I can't make it. I'll send flowers." },
      ], { expire: "flowers", timeoutText: false }).then(v => {
        if (v === "come") say("edna", "Thank you for coming. One last thing, from someone who has watched megawatts for forty years: don't sell yours cheap. Nobody is making more of them round here.", { mood: "smile" });
        else say("edna", "The flowers are lovely. The card says 'from Sleetwater Compute'. Very corporate. I've put them by the turbines.", { mood: "neutral" });
      });
      G.news("Omnivore pays a record price per megawatt for a power site in the north.");
      town("maude", "Edna's party is Friday at the dam. Bring a dish. Not a GPU.");
    },
    async () => {   // Q4 2026
      G.news(`Condor ships. Harrier rental rates fall to ${usd(spot(2))} an hour.`, { flash: true });
      S.notes.push(`Condor shipped. A used Harrier now fetches ${kUSD(resale(2))}; an Osprey, ${kUSD(resale(1))}.`);
      say("imogen", "Last quarter of 2026. The board meets in January and would like to know what we are.");
      say("torvald", "Whatever happens, the rigs still work. I checked. I check every day.");
      town("kenji", "update: my rig has made 11 dollars");
    },
  ];

  /* ---------- the end of a quarter ---------- */
  function quarterNotes(r) {
    const L = S.notes.slice();
    const boxed = sumA(r.a.boxed);
    if (S.mineQ) L.push("The rigs had the power this quarter. Torvald took photographs.");
    else if (boxed > 0) L.push(`${num(boxed)} GPUs sat in their boxes, with no power to run them.`);
    if (r.short > 0) L.push(`Your contracts were ${num(r.short)} GPUs short, and nobody pays for GPUs that aren't there.`);
    if (r.unpaid > 0.05) L.push(`${M(r.unpaid)} of invoices went unpaid.`);
    return L.slice(0, 4);
  }
  function resultsBody(r) {
    const h0 = S.last, rv = r.rev;
    const src = [["Colonnade", rv.colonnade], ["Houndmind", rv.houndmind], ["Mothwing Labs", rv.mothwing], ["Spot market", rv.spot], ["Halide, renting idle GPUs", rv.halide], ["Mining the coin", rv.mining]].filter(x => x[1] >= 0.05);
    const row = (k, v, cls) => `<tr${cls ? ` class="${cls}"` : ""}><th>${k}</th><td>${v}</td></tr>`;
    const t1 = '<table class="gr-res"><caption>The quarter</caption>' + row("Revenue", M(r.revenue), "gr-tot") + src.map(([k, v]) => row(k, M(v), "gr-sub")).join("")
      + row("Power, people and overheads", M(-(r.opex + r.over))) + row("Cash profit", M(r.ebitda), "gr-tot") + row(`Depreciation, ${S.life}-year life`, M(-r.dep))
      + row("Interest", M(-r.interest)) + row("Reported profit", M(r.ni), "gr-tot" + (r.ni < 0 ? " gr-neg" : "")) + "</table>";
    const L = h0.coll > 0 ? h0.debt / h0.coll : 0;
    const t2 = '<table class="gr-res"><caption>The covenant test</caption>' + row("Cash", M(S.cash), S.cash < 0 ? "gr-neg" : "") + row("Your chips would sell for", M(h0.resale))
      + (h0.coll - h0.resale > 0.5 ? row("Half the price of chips on order", M(h0.coll - h0.resale)) : "") + row("You owe Penhallow", M(h0.debt))
      + row("Loan to value, limit 80%", h0.debt > 0.05 ? `${pc(L)}, ${L > COV ? "broken" : "passed"}` : "no debt", "gr-tot" + (L > COV ? " gr-neg" : ""))
      + row(S.pub ? `Your stake, at ${usd(S.pub.px)} a share` : "Your stake", M(h0.stake)) + "</table>";
    return quarterNotes(r).map(n => `<p>${n}</p>`).join("") + `<div class="gr-resgrid">${t1}${t2}</div>`;
  }
  async function endQ() {
    S.open = false;
    render();
    await expireAsks();
    if (S.over) return;
    const r = close();
    render();
    await G.interlude({ kicker: S.name, title: `${qLab(S.q)} results`, body: resultsBody(r), ok: S.q < LAST ? `On to ${qLab(S.q + 1)}` : "The board meets" });
    if (S.over) return;
    await afterClose(r);
  }
  function resolveReport() {
    const r = S.report;
    r.done = true;
    const bad = (r.answer === "deny" || r.answer === "buyback") ? r.s >= 0.45 : !r.answer ? r.s >= 0.6 : false;
    if (bad && S.life <= 4) {   // nothing for the auditors to restate on the chips: the Halide story still costs you
      S.pub.px *= 0.8;
      say("leopold", "The auditors made you publish the Halide contracts. Your chip accounting they liked. I'm keeping my position anyway.", { mood: "smug" });
      return;
    }
    if (bad) {
      const before = S.pub.px;
      S.pub.px *= 0.3;
      r.crash = { before, after: S.pub.px };
      if (S.life > 4) { S.lifeLog.push({ q: S.q, life: 4, forced: true }); S.life = 4; }
      finish("six-years");
      return;
    }
    if (r.answer !== "restate") { S.pub.px *= 1.03; say("leopold", "I've closed my position. It was a good report. Early, perhaps.", { mood: "neutral" }); }
  }
  function vote() {
    const b = S.boreal;
    b.voted = true;
    if (b.sweet || S.pub.px >= 0.97 * b.px) {
      b.passed = true;
      S.mw += BOREAL_MW;
      S.rigCap += BOREAL_MW;
      S.own.boreal += b.dn;
      G.news(`Boreal Hash's shareholders approve the deal. Sleetwater Compute now has ${mwF(S.mw)} of power.`);
      say("lennart", "Approved. The rigs are yours. So are the people who look after them. They have opinions about the coin.", { mood: "smile" });
      return;
    }
    b.failed = { px: S.pub.px };
    S.pub.px *= 0.6;
    finish("vote");
  }
  function colonnadeEnds(r) {
    const deals = S.deals.filter(d => d.c === "colonnade" && d.end === 12);
    const n = deals.reduce((s, d) => s + d.n, 0);
    if (!n) return;
    const share = r.revenue > 0 ? r.rev.colonnade / r.revenue : 0;
    const keep = r500(n * 0.2);
    S.colEnd = { share, n, keep };
    if (share >= 0.5) {
      const w0 = worth();
      for (const d of deals) d.end = 11;
      const w1 = worth();
      S.colEnd.drop = w1 / w0;
      if (S.pub) { S.colEnd.px0 = S.pub.px; S.pub.px *= 0.6 * w1 / w0; }
      else S.colEnd.after = 0.6 * w1;
      finish("one-customer");
      return;
    }
    const g = deals.reduce((b, d) => Math.max(b, d.g), 0);
    if (keep) S.deals.push({ c: "colonnade", g, n: keep, price: r05(0.95 * spot(g, 13)), start: 13, end: 20, prepaid: 0, preUsed: 0, billed: 0, paid: 0, unpaid: 0 });
    G.news(`Colonnade renews ${num(keep)} of the ${num(n)} GPUs it rented from Sleetwater Compute.`);
  }
  async function afterClose(r) {
    const q = S.q;
    if (S.report && S.report.q === q && !S.report.done) { resolveReport(); if (S.over) return; }
    if (S.boreal && !S.boreal.voted && S.boreal.q === q - 1) { vote(); if (S.over) return; }
    if (q === 12) { colonnadeEnds(r); if (S.over) return; }
    if (debt() > 0.05 && ltv() > COV) { await breach(); if (S.over) return; }
    if (S.cash < -0.005) { await shortfall(); if (S.over) return; }
    if (q === LAST) await finale();
  }
  async function breach() {
    const d = debt(), c = collateral(), need = Math.max(0, d - 0.75 * c);
    const canSell = dry(() => { sellDown(0.75); return ltv() <= 0.751; });
    const disc = S.pub ? 0.75 : 0.6, dn = need / sharePrice(disc), f = dn / (N() + dn);
    S.breaches.push({ q: S.q, ltv: d / c });
    const opts = [
      { id: "pay", label: `Pay down ${M(need)} from cash`, disabled: S.cash < need, detail: S.cash < need ? `You have ${M(S.cash)}.` : `Leaves ${M(S.cash - need)} in the bank.` },
      { id: "sell", label: "Sell chips to pay it down", disabled: !canSell, detail: canSell ? "Oldest first, at 95% of resale, until debt is back under 75%." : "You'd run out of chips before you ran out of debt." },
      { id: "raise", label: `Sell ${pc(f, 1)} of the company`, disabled: f > 0.35, detail: f > 0.35 ? "Nobody will buy that much of a company in breach." : `At a steep discount, to raise ${M(need)}. Your stake goes to ${pc(S.own.you / (N() + dn), 1)}.` },
      { id: "waiver", label: "Ask Augusta for a waiver", disabled: S.waiver != null || S.cash < 0.02 * d,
        detail: S.waiver != null ? "You've had your waiver." : `A fee of ${M(0.02 * d)}, and three points more on every loan from now on. Penhallow gives one.` },
    ];
    if (S.q >= 8 && S.omniMet) { const o = omniOffer(); opts.push({ id: "omni", label: "Sell everything to Omnivore", disabled: o.equity <= 0, detail: `${M(o.you)} for your stake. The story ends here.` }); }
    opts.push({ id: "keys", label: "Hand over the keys", detail: "Penhallow takes the chips. Then, probably, the rest. The story ends here.", sfx: "thud" });
    const v = await G.decide({ from: "augusta", mood: "smile", title: "Covenant breach", meta: `${qLab(S.q)} test: loan to value ${pc(d / c)}, limit 80%`,
      body: `<p>We've marked your chips. You owe us ${M(d)} against collateral worth ${M(c)}: ${pc(d / c)}. The limit is 80%. We'd like it back under 75% by the end of the week. I've listed the ways. One of them is us.</p>`, options: opts });
    if (v === "pay") { repay(need); S.cash -= need; say("augusta", "Thank you. Prompt and complete. My favourite kind of borrower.", { mood: "smile" }); }
    else if (v === "sell") { sellDown(0.75); say("augusta", "Received. A shame about the chips. They were lovely chips.", { mood: "smile" }); }
    else if (v === "raise") { raiseCash(need, disc); repay(need); S.cash -= need; say("torvald", "We sold part of the company to pay the people who lent us money to buy heaters. I want that on my gravestone.", { mood: "sad" }); }
    else if (v === "waiver") { S.waiver = S.q; S.cash -= 0.02 * d; for (const l of S.loans) l.rate += 0.03; say("augusta", "Of course. Once.", { mood: "smile" }); }
    else if (v === "omni") { S.omniDeal = omniOffer(); finish("power", { stake: S.omniDeal.you, forced: true }); }
    else finish("lenders");
    render();
  }
  async function shortfall() {
    const need = -S.cash + 1, room = headroom();
    const disc = S.pub ? 0.8 : 0.75, dn = need / sharePrice(disc), f = dn / (N() + dn);
    const canSell = dry(() => { sellForCash(); return S.cash >= 0; });
    const opts = [
      { id: "borrow", label: `Borrow ${M(need)} from Penhallow`, disabled: room < need, detail: room < need ? `Penhallow would lend ${M(room)}.` : `Loan to value afterwards: ${pc((debt() + need) / collateral())}.` },
      { id: "raise", label: `Sell ${pc(f, 1)} of the company`, disabled: f > 0.45, detail: `At a discount. Your stake goes to ${pc(S.own.you / (N() + dn), 1)}.` },
      { id: "sell", label: "Sell chips for cash", disabled: !canSell, detail: canSell ? "Oldest first. Penhallow takes its share of every sale." : "Not enough chips to cover it." },
    ];
    if (S.q >= 8 && S.omniMet) { const o = omniOffer(); opts.push({ id: "omni", label: "Sell everything to Omnivore", disabled: o.equity <= 0, detail: `${M(o.you)} for your stake. The story ends here.` }); }
    opts.push({ id: "keys", label: "Hand over the keys", detail: "Penhallow takes the chips. Then, probably, the rest. The story ends here.", sfx: "thud" });
    const v = await G.decide({ from: "imogen", mood: "worried", title: "Cash shortfall", meta: `${qLab(S.q)}: the bank account is ${M(S.cash)}`,
      body: "<p>We've spent more than we had. Payroll and the power bill are due on Monday, and Halide doesn't take promises.</p>", options: opts });
    if (v === "borrow") borrow(need);
    else if (v === "raise") raiseCash(need, disc);
    else if (v === "sell") sellForCash();
    else if (v === "omni") { S.omniDeal = omniOffer(); finish("power", { stake: S.omniDeal.you, forced: true }); }
    else finish("lenders");
    render();
  }
  async function finale() {
    if (S.pub) { finish("bell"); return; }
    const last = S.last;
    if (last && last.mineMW > last.gpuMW + 0.01) { finish("coin"); return; }
    const o = omniOffer(), cv = coinValue();
    fileIPO();
    const p = ipoPrice(0.86);
    S.filed = null;
    const v = await G.decide({ title: "The board wants a way out", meta: "January 2027, the board room above the warehouse",
      body: "<p>The investors who came in since 2023 would like their money back at some point, ideally this one. The board has three ideas.</p>",
      options: [
        { id: "list", label: "List the company", detail: `Ravensworth thinks about $${p} a share in a quiet market, against a $47 to $55 range.` },
        { id: "omni", label: "Sell everything to Omnivore", disabled: o.equity <= 0, detail: `${M(o.equity)} for the company; ${M(o.you)} for your stake.` },
        { id: "coin", label: "Plug the rigs back in", detail: `Sell the chips, pay Penhallow, mine the coin. About ${M(cv.you)} for your stake. Torvald has a speech ready.` },
      ] });
    if (v === "omni") { S.omniDeal = o; finish("power", { stake: o.you }); return; }
    if (v === "coin") { finish("coin", { forGood: true }); return; }
    fileIPO();
    list(p);
    S.pub.late = true;
    G.news(`Sleetwater Compute lists as SLWC at $${p} a share.`, { flash: true });
    finish("bell");
  }

  /* ---------- the desk ---------- */
  function lines(o = {}) {
    const W = o.w || 300, H = o.h || 64, NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("class", "gr-lines");
    svg.setAttribute("role", "img");
    if (o.label) svg.setAttribute("aria-label", o.label);
    const mk = cls => { const p = document.createElementNS(NS, "polyline"); p.setAttribute("class", cls); p.setAttribute("vector-effect", "non-scaling-stroke"); svg.append(p); return p; };
    const base = mk("gr-lines__base"), a = mk("gr-lines__a"), b = mk("gr-lines__b");
    return {
      el: svg,
      set(va, vb) {
        const n = Math.max(o.len || 2, va.length, 2);
        const hi = Math.max(1, ...va, ...vb) * 1.1;
        const x = i => ((i / (n - 1)) * W).toFixed(1);
        const y = v => (H - 2 - (v / hi) * (H - 4)).toFixed(1);
        const pts = v => (v.length === 1 ? `${x(0)},${y(v[0])} ${x(0.25)},${y(v[0])}` : v.map((t, i) => `${x(i)},${y(t)}`).join(" "));
        a.setAttribute("points", va.length ? pts(va) : "");
        b.setAttribute("points", vb.length ? pts(vb) : "");
        base.setAttribute("points", `0,${H - 1} ${W},${H - 1}`);
      },
    };
  }

  const head = box(G.el.stage, S.name, { sub: qLab(0) });
  const big = h("div", { class: "gr-big" });
  const tiles = {};
  for (const [k, lab] of [["cash", "Cash"], ["gpus", "GPUs running"], ["ltv", "Loan to value"], ["stake", "Your stake"]]) {
    const b = h("b"), sm = h("small");
    big.append(h("div", null, h("span", { text: lab }), b, sm));
    tiles[k] = { b, sm };
  }
  const pips = h("span", { class: "gr-pips", "aria-hidden": "true" }, h("i"), h("i"), h("i"));
  const pipTxt = h("span", { class: "gr-piptxt" });
  const turnNote = h("p", { class: "gr-turnnote" });
  const endBtn = h("button", { type: "button", class: "tm-key tm-key--go", dataset: { k: "end" }, onclick: () => { if (S.open && !S.busy && !S.over) move("end"); } }, "End the quarter");
  const chart = lines({ len: LAST + 1, label: "What your chips would sell for, and what you owe Penhallow, by quarter" });
  const capL = h("span"), capR = h("span");
  head.body.append(big,
    h("div", { class: "gr-turn" }, h("div", { class: "gr-turntxt" }, h("p", { class: "gr-turnline" }, pips, pipTxt), turnNote), endBtn),
    h("div", { class: "gr-chart" },
      h("p", { class: "gr-legend" }, h("span", { class: "gr-la" }, "What your chips would sell for"), h("span", { class: "gr-lb" }, "What you owe Penhallow")),
      chart.el, h("p", { class: "gr-cap" }, capL, capR)));

  const KEYS = {};
  const GROUPS = [
    ["Chips", "what you rent out", [["order", "Order chips", ""], ["sell", "Sell old chips", "tm-key--dark"], ["life", "Depreciation life", "tm-key--dark"]]],
    ["Customers", "who pays for them", [["sign", "Sign a customer", ""], ["check", "Check a customer's books", "tm-key--dark"]]],
    ["Money", "where the chips come from", [["loan", "Borrow against chips", ""], ["equity", "Raise equity", ""], ["halide", "Take Halide's money", "tm-key--dark"], ["ipo", "File for the IPO", "tm-key--dark"]]],
    ["Power and deals", "what the chips run on", [["power", "More power", ""], ["mine", "Back to mining", "tm-key--dark"], ["omni", "Sell to Omnivore", "tm-key--red"], ["boreal", "Buy Boreal Hash", "tm-key--dark"]]],
  ];
  const desk = box(G.el.stage, "The desk", { sub: "each key is a move" });
  for (const [title, sub, keys] of GROUPS) {
    const grid = h("div", { class: "gr-keys" });
    desk.body.append(h("div", { class: "gr-grp" }, h("p", { class: "gr-grplab" }, h("b", { text: title }), " ", h("small", { text: sub })), grid));
    for (const [id, label, cls] of keys) {
      const lab = h("span", { class: "gr-klab", text: label }), sm = h("small");
      const b = h("button", { type: "button", class: "tm-key" + (cls ? " " + cls : ""), dataset: { k: id }, onclick: () => runKey(id) }, lab, sm);
      grid.append(b);
      KEYS[id] = { b, lab, sm };
    }
  }

  const fleetBox = box(G.el.side, "The fleet", { sub: "GPUs" });
  const fleetTbl = h("table", { class: "gr-fleet" });
  fleetBox.body.append(fleetTbl);
  const powerBox = box(G.el.side, "Power");
  const pMeter = meter(powerBox.body, { label: "Spoken for by your chips", max: 1, fmt: v => pc(v), warn: 0.85, bad: 1 });
  const pList = h("dl", { class: "tm-kv gr-side-kv" });
  powerBox.body.append(pList);
  const custBox = box(G.el.side, "Customers", { sub: "this quarter" });
  const cList = h("dl", { class: "tm-kv gr-side-kv" });
  custBox.body.append(cList);
  const cMeter = meter(custBox.body, { label: "Biggest customer's share", max: 1, fmt: v => pc(v), warn: 0.4, bad: 0.5 });
  const bsBox = box(G.el.side, "Balance sheet");
  const bList = h("dl", { class: "tm-kv gr-side-kv" });
  bsBox.body.append(bList);
  const ownBox = box(G.el.side, "Who owns the company");
  const oList = h("dl", { class: "tm-kv gr-side-kv" });
  ownBox.body.append(oList);
  function dlRows(el, list) {
    el.replaceChildren(...list.flatMap(([k, v, cls, sum]) => [h("dt", { class: sum ? "tm-sum" : null, text: k }), h("dd", { class: [sum ? "tm-sum" : "", cls || ""].join(" ").trim() || null, text: v })]));
  }

  function keyState(id) {
    const live = S.open && !S.busy && !S.over, q = S.q;
    switch (id) {
      case "order": { const gs = orderable(), cap = allocLeft(); return [live && gs.length > 0 && cap >= 500, !gs.length ? "Nothing that arrives by 2026" : cap < 500 ? "Allocation used this quarter" : `${GENS[gs[gs.length - 1]].name}s, up to ${num(cap)}`]; }
      case "sell": { const n = sumA(freeOwned()); return [live && n > 0, n ? `${num(n)} without a contract` : "Nothing spare to sell"]; }
      case "life": return [live && gpus() + onOrder() > 0, `Now ${S.life} years`];
      case "sign": { const n = offers().length; return [live && n > 0, n ? `${n === 1 ? "One offer" : n + " offers"} on the table` : q === 0 ? "Nobody's called yet" : COLWANT[q] && S.flags.gwenMet && !S.flags["col" + q] ? "Colonnade wants spare chips" : "No offers this quarter"]; }
      case "check": { const n = checkable().length; return [live && n > 0, q < 1 ? "No customers yet" : n ? "Imogen reads their books" : "Nothing left to check"]; }
      case "loan": { const r = headroom(); return [live && q >= 1 && r >= 1, q < 1 ? "Penhallow calls next quarter" : r >= 1 ? `Room for ${M(r)}` : "No room: buy chips first"]; }
      case "equity": return [live, S.pub ? `About ${usd(S.pub.px * 0.93)} a share` : `Values you at ${M(worth() * 0.9)}`];
      case "halide": return [live && halideOpen(), S.halide ? `Took ${M(S.halide.amt)}` : q < 2 ? "Skyler hasn't asked yet" : q > 8 || S.flags.halideNo ? "Off the table" : `${M(halideAmt())}, with conditions`];
      case "ipo":
        if (S.pub) { const r = S.report; return [live && !!r && r.q === q && !r.answer, !r ? `Listed at $${S.pub.price}` : r.answer ? "Answered" : r.q === q ? "Undertow's report is out" : "Old news"]; }
        return [live && ipoWindow() && !S.filed, S.filed ? "Pricing next quarter" : ipoWindow() ? "The window is open" : q < 6 ? "Window opens Q4 2024" : q < 11 ? "Window shut until 2026" : "Window shut"];
      case "power": { const n = powerOpts().length; return [live && n > 0, n ? `${n === 1 ? "One option" : n + " options"} from Edna` : "Nothing left to buy"]; }
      case "mine": return [live, S.mineQ ? "Rigs on this quarter" : "Torvald is ready"];
      case "omni": return [live && q >= 8 && S.omniMet, q < 8 ? "Nobody's asked. Yet" : !S.omniMet ? "Wants a data center first" : `${M(Math.max(0, omniOffer().equity))} for everything`];
      case "boreal": return [live && borealOpen(), S.boreal ? (S.boreal.passed ? "Bought" : S.boreal.voted ? "Voted down" : "Vote pending") : !S.pub ? "Lennart only takes listed shares" : q < 8 ? "Not for sale. Yet" : q > 11 ? "Off the table" : `${BOREAL_MW} MW for shares`];
    }
    return [false, ""];
  }

  function render() {
    const q = S.q, a = alloc(q), cur = calc(q);
    head.title(S.name);
    head.sub(S.pub ? `${qLab(q)}, SLWC ${usd(S.pub.px)}` : qLab(q));
    const flow = cur.cashIn - cur.opex - cur.over - cur.interest - principalDue();
    const soon = S.orders.filter(r => r.arrive === q + 1).reduce((s, r) => s + r.cost - r.paid, 0);
    tiles.cash.b.textContent = M(S.cash);
    tiles.cash.b.className = S.cash < 5 ? "down" : "";
    tiles.cash.sm.textContent = S.credit > 0.5 ? `plus ${M(S.credit)} of Halide credit` : soon > 0.5 ? `${M(soon)} due on chips next quarter` : `${money(flow * 1e6, { plus: true })} this quarter, as things stand`;
    const own = gpus(), boxed = sumA(a.boxed);
    tiles.gpus.b.textContent = num(a.powered);
    tiles.gpus.b.className = boxed > 0 && !S.mineQ ? "down" : "";
    tiles.gpus.sm.textContent = S.mineQ && own ? "spot GPUs off: the rigs are on" : boxed > 0 ? `${num(boxed)} in boxes, no power` : own ? `${mwF(a.gpuMW)} of ${mwF(S.mw)} in use${onOrder() ? `, ${num(onOrder())} on order` : ""}` : onOrder() ? `${num(onOrder())} on order` : "none yet";
    const L = ltv(), d = debt();
    tiles.ltv.b.textContent = d > 0.05 ? pc(L) : "None";
    tiles.ltv.b.className = L > COV ? "down" : "";
    tiles.ltv.sm.textContent = d > 0.05 ? `${M(d)} owed, limit 80%` : "No debt yet";
    const st = stake();
    tiles.stake.b.textContent = M(st);
    tiles.stake.sm.textContent = S.pub ? `${num(S.own.you, 1)}m shares at ${usd(S.pub.px)}` : `${pc(youFrac(), 1)} of ${M(worth())}`;

    const left = Math.max(0, 3 - S.moves);
    [...pips.children].forEach((p, i) => p.classList.toggle("is-on", i < left && !S.over));
    pipTxt.textContent = S.over ? "The story's over" : `${left} ${left === 1 ? "move" : "moves"} left in ${qLab(q)}`;
    turnNote.textContent = S.over ? "" : S.busy ? "In a meeting…" : !S.open ? "The quarter is moving." : "A move is a meeting, a call or a signature.";
    endBtn.disabled = !(S.open && !S.busy && !S.over);

    const res = S.hist.map(x => x.resale), dbt = S.hist.map(x => x.debt);
    if (!S.over) { res.push(fleetResale()); dbt.push(d); }
    chart.set(res, dbt);
    capL.textContent = qLab(0);
    capR.textContent = `now: ${M(fleetResale())} against ${M(d)}`;

    for (const id of Object.keys(KEYS)) {
      const [en, txt] = keyState(id);
      KEYS[id].b.disabled = !en;
      KEYS[id].sm.textContent = txt;
    }
    KEYS.ipo.lab.textContent = S.pub ? "Answer Undertow" : "File for the IPO";

    // the fleet
    const ob = ownedBy(), ord = orderedBy(), con = GENS.map(() => 0);
    for (const [dd, got] of a.served) con[dd.g] += got;
    const rowsG = GENS.map((x, g) => ({ g, x })).filter(({ g, x }) => ob[g] || ord[g] || x.ship <= q || x.from <= q);
    fleetTbl.replaceChildren(
      h("thead", null, h("tr", null, h("th", { text: "" }), h("th", { text: "Owned" }), h("th", { text: "Contract" }), h("th", { text: "Ordered" }))),
      h("tbody", null, rowsG.map(({ g, x }) => h("tr", null,
        h("th", null, x.name, h("small", { text: x.ship <= q ? `${usd(spot(g))} an hour, ${kUSD(resale(g))} used` : `ships ${qLab(x.ship)}` })),
        h("td", { text: ob[g] ? num(ob[g]) : "–" }), h("td", { text: con[g] ? num(con[g]) : "–" }), h("td", { text: ord[g] ? num(ord[g]) : "–" })))));
    // power: how much of it the chips you own and have ordered will need
    const proj = S.projects.filter(p => !p.done), need = needMW(), cap = S.mw + pendingMW();
    pMeter.set(cap > 0 ? Math.min(1, need / cap) : 0);
    dlRows(pList, [
      ["Connected", mwF(S.mw)], ["Running GPUs", mwF(a.gpuMW)], ["Running rigs", mwF(a.mineMW)],
      ...(S.keepMW ? [["Kept for Torvald's rigs", mwF(S.keepMW), "dim"]] : []),
      ...(a.idleMW > 0.05 ? [["Spare", mwF(a.idleMW)]] : []),
      ...proj.map(p => [`Ready ${qLab(p.ready)}`, `+${mwF(p.mw)}`, "up"]),
      ["Chips owned and ordered need", mwF(need), need > cap + 0.05 ? "down" : "", true],
    ]);
    // customers
    const tot = cur.revenue || 1, top = topShare(cur);
    dlRows(cList, [...["colonnade", "houndmind", "mothwing", "halide", "spot", "mining"].filter(c => cur.rev[c] >= 0.05).map(c => [CN[c], `${M(cur.rev[c])}, ${pc(cur.rev[c] / tot)}`]), ["Revenue", M(cur.revenue), "", true]]);
    cMeter.set(top.v);
    // balance sheet
    dlRows(bList, [
      ["Cash", M(S.cash), S.cash < 0 ? "down" : ""], ...(S.credit > 0.5 ? [["Halide credit, chips only", M(S.credit)]] : []),
      ...(owed() > 0.5 ? [["Still owed on chips ordered", M(owed())]] : []),
      ["Owed to Penhallow", M(d)], ["Chips at resale", M(fleetResale())], ["Chips at book value", M(bookValue()), bookValue() > fleetResale() * 1.3 ? "down" : ""],
      ["Loan to value, limit 80%", d > 0.05 ? pc(L) : "–", L > COV ? "down" : L > 0.7 ? "hi" : "", true],
      ["Depreciation life", `${S.life} years`],
    ]);
    // owners
    const n0 = N(), names = { you: "You", torvald: "Torvald", seed: "Seed investors", investors: "Later investors", halide: "Halide", boreal: "Boreal's holders", public: "The public" };
    dlRows(oList, [...Object.keys(names).filter(k => S.own[k] > 1e-6).map(k => [names[k], pc(S.own[k] / n0, 1), k === "you" ? "hi" : ""]),
      S.pub ? ["SLWC", usd(S.pub.px), "", true] : ["The company is worth", M(worth()), "", true]]);
  }

  /* ---------- endings ---------- */
  const FACTS = `<p>Sleetwater, Halide, Penhallow and every other company and person in the game are invented. CoreWeave is real. It began in 2017 as an Ethereum mining operation and moved to renting GPUs for AI. It financed its GPUs with loans secured by the GPUs, including a $7.5bn facility led by Blackstone in May 2024, and it depreciates its GPUs over six years. Microsoft was about 62% of its revenue in 2024.</p>
<p>In 2024 Nvidia said it would release new AI chips every year. On 27 January 2025 Nvidia's shares fell about 17% in a day after the Chinese lab DeepSeek released a cheap, capable model. CoreWeave's IPO priced at $40 a share in March 2025, below the $47 to $55 range it had marketed, and raised about $1.5bn.</p>
<p>Bitcoin miners with power and sites signed deals to host AI computing. In July 2025 CoreWeave agreed to buy one of them, Core Scientific, in an all-stock deal worth about $9bn. Core Scientific's shareholders voted it down in October 2025.</p>
<p>My neocloud credit models ask what CoreWeave's creditors would get back in a default. The recovery is derived, not assumed: a waterfall built bottom-up from the filings, with the debt stack, what ranks ahead of the unsecured notes, the leases, and the assets left for creditors. The derived recovery is 34%, in a range of 24 to 40%.</p>`;
  const LESSON = "<p>Three things hold in every run. A GPU loses value every year a newer one ships, so a loan secured on GPUs is a bet on the next launch. The scarce thing was never the chips: it was megawatts with a connection. And one giant customer is a concentration, not a moat.</p>";

  const ENDS = {
    lenders: {
      title: "The lenders own a warehouse", tone: "bad",
      verdict: () => {
        const d = debt(), got = 0.9 * fleetResale();
        return `Penhallow took ${num(gpus())} GPUs and sold them for ${M(got)} against the ${M(d)} you owed: a recovery of ${pc(Math.min(1, got / Math.max(0.01, d)))} on the chips alone. Then it took the warehouse and the power contract. Augusta sent a handwritten card thanking you for your business.`;
      },
      lesson: () => "<p>A loan secured on GPUs is a bet that the GPUs keep their value until the loan is repaid. They don't. Each new chip knocks down the resale price of every older one, and Penhallow tested the covenant at the new price. Borrowing 65% of a chip's value against an 80% limit leaves room for a fall of about 19%. A launch takes more than that in a quarter.</p>",
    },
    "one-customer": {
      title: "One customer", tone: "bad",
      verdict: () => `Colonnade was ${pc(S.colEnd.share)} of your revenue when its agreement ran out. It renewed nothing it didn't have to, and ${num(S.colEnd.n)} GPUs went back to the spot market in the same week.`,
      lesson: () => "<p>Colonnade was the best customer you had: it paid every invoice to the minute. It was also most of your revenue, with one renewal date and land of its own. The best credit in the world can still decide to build its own data centers, and you can't diversify in the quarter it tells you.</p>",
    },
    bell: {
      title: "Ring the bell", tone: "good",
      verdict: () => S.pub.late ? `You listed in January 2027 at $${S.pub.price}${S.pub.price < 47 ? ", below the $47 to $55 range" : ""}. You're public, you're standing, and nobody can say you rushed it.`
        : `You listed in ${qLab(S.pub.q)} at $${S.pub.price}${S.pub.price < 47 ? ", below the $47 to $55 range" : S.pub.price > 55 ? ", above the range" : ""}, and at the end of 2026 you're still standing, at ${usd(S.pub.px)} a share.`,
      lesson: () => `<p>You got public and you got through, which is most of what anyone gets. The listing price was set by the market's mood that quarter${S.pub.q === 7 ? ", and that quarter the mood was a cheap model and a 17% fall in Halide's shares" : ""}. What the company was worth afterwards was set by the same three things as ever: what the chips would fetch, who was paying for them, and whether there was power to run them.</p>`,
    },
    power: {
      title: "Sold the power", tone: "good",
      verdict: () => `Omnivore paid ${M(Math.max(0, S.omniDeal.equity))} for the company: ${mwF(S.mw)} of connected power${S.omniDeal.pendMW ? ` and ${mwF(S.omniDeal.pendMW)} being built` : ""}, a warehouse, and ${num(gpus())} GPUs it described as "a nice extra". Your stake: ${M(S.omniDeal.you)}.`,
      lesson: () => {
        const extra = S.powerSpent > 0 || (S.boreal && S.boreal.passed) ? ` You paid ${M(S.powerSpent)} for ${mwF(S.mw - 50 - (S.boreal && S.boreal.passed ? BOREAL_MW : 0))} of new power${S.boreal && S.boreal.passed ? ", and shares for Boreal's" : ""}; Omnivore paid ${M(OMP[S.q])} a megawatt.` : " You never bought more than the 50 MW you started with. Omnivore paid for those anyway.";
        return `<p>The chips were never the scarce thing. Halide made more every year, and each new one made the old ones cheaper. What nobody could make quickly was a megawatt with a connection.${extra}${S.omniDeal && S.omniDeal.power > 0 ? ` The power was ${pc(S.omniDeal.power / Math.max(1, S.omniDeal.power + S.omniDeal.chips))} of what they paid for your assets.` : ""}</p>`;
      },
    },
    "six-years": {
      title: "Six years", tone: "bad",
      verdict: () => {
        const a = S.report.answer, said = a === "deny" ? "You called it a hit piece." : a === "buyback" ? "You answered with a buyback." : "You said nothing.";
        return `Undertow said your chips don't last ${(S.lifeLog.filter(x => !x.forced).slice(-1)[0] || { life: 6 }).life === 5 ? "five" : "six"} years${S.own.halide > 0 ? ", and that Halide was paying rent on GPUs it had paid for" : ""}. ${said} The auditors called it a restatement. The shares fell ${pc(1 - S.report.crash.after / S.report.crash.before)} in a day, to ${usd(S.pub.px)}.`;
      },
      lesson: () => `<p>Depreciation is an opinion about how long a chip earns money. Halide shipped a new one every year, and each launch cut the rent and the resale price of every older chip. A longer life made the reported profit bigger, not the cash. The short seller only had to wait for the resale market to say so${S.report.answer === "deny" ? ", and for you to deny it in public first" : S.report.answer === "buyback" ? ", and for you to spend the cash defending the price first" : ""}.</p>`,
    },
    coin: {
      title: "Back to the coin", tone: "bad",
      verdict: () => {
        const m = M(Math.max(0, S.coinOut.mine)), l = S.last;
        if (!S.flags.never) return `You sold the chips, paid off Penhallow and plugged the rigs back in. They make about ${m} a quarter. Torvald has framed the last GPU invoice.`;
        const had = sumA(S.bought) > 0 && l;
        const lead = had ? `At the end the rigs still had more of the power than your GPUs did: ${mwF(l.mineMW)} against ${mwF(l.gpuMW)}. ` : "";
        return `${lead}You never really pivoted. ${had ? "The board sold the chips and kept the rigs, which make" : "The rigs make"} about ${m} a quarter, and Torvald was right, or at least he was there.`;
      },
      lesson: () => `<p>Mining was the safe choice that wasn't safe: the coin swings, and the rigs age. But the power they ran on became the thing everyone wanted. By the end of 2026 a buyer was paying ${M(OMP[LAST])} for a connected megawatt, and you had ${mwF(S.mw)} of them, mining.</p>`,
    },
    vote: {
      title: "The vote", tone: "bad",
      verdict: () => `Boreal's shareholders voted the deal down. When you signed, SLWC was ${usd(S.boreal.px)}; on the day of the vote it was ${usd(S.boreal.failed.px)}, so the same shares bought ${pc(1 - S.boreal.failed.px / S.boreal.px)} less of Boreal. You're left without its ${BOREAL_MW} MW, and the market noticed: ${usd(S.pub.px)} a share.`,
      lesson: () => "<p>An all-stock deal is priced in your shares, so the other side is paid in whatever your shares are worth on the day of the vote. When your price fell, Boreal's holders were offered less for the same megawatts. They knew what power was worth by then, and they voted for keeping it.</p>",
    },
  };

  function recap() {
    const L = [];
    const bought = sumA(S.bought);
    if (bought) L.push(`You ordered ${num(bought)} GPUs from Halide: ${S.bought.map((n, g) => (n ? `${num(n)} ${GENS[g].name}s` : null)).filter(Boolean).join(", ")}.`);
    else L.push("You never ordered a GPU.");
    if (S.cancelled.length) L.push(`You cancelled ${times(S.cancelled.length).replace("once", "one order").replace("twice", "two orders").replace(" times", " orders")} on the loading dock and lost ${M(S.cancelled.reduce((s, c) => s + c.lost, 0))} of deposits.`);
    if (sumA(S.sold)) L.push(`You sold ${num(sumA(S.sold))} used chips back into the market.`);
    const col = S.deals.filter(d => d.c === "colonnade" && d.start <= 12);
    if (col.length) L.push(`Colonnade rented ${num(col.reduce((s, d) => s + d.n, 0))} of your GPUs under its agreement and paid ${M(col.reduce((s, d) => s + d.paid, 0))}${S.peakShare.c === "colonnade" ? `; at the peak, in ${qLab(S.peakShare.q)}, it was ${pc(S.peakShare.v)} of your revenue` : ""}.`);
    if (S.hound) L.push(`You signed Houndmind's $400m take-or-pay contract for a chatbot for dogs${S.hound.prepaid ? ", with two quarters paid up front" : ""}. It paid ${M(S.hound.paid)}${S.q >= 8 ? " before it pivoted to cats" : ""}${S.flags.houndAns === "paper" && S.q >= 11 ? `; its shares, taken for the rest, came to ${M(S.flags.houndCash || 0)}` : S.flags.houndAns === "court" && S.q >= 11 ? `; a court got you ${M(S.flags.houndCash || 0)} more` : ""}.`);
    if (S.moth) L.push(S.mothGood || S.q < 9 ? `Mothwing Labs paid ${M(S.moth.paid)} and never missed an invoice.` : `Mothwing Labs paid ${M(S.moth.paid)}, then stopped in Q3 2025.`);
    if (S.halide) {
      const hr = S.hist.reduce((s, x) => s + x.rev.halide, 0);
      L.push(`You took ${M(S.halide.amt)} from Halide to spend on Halide's chips${hr > 0.5 ? `, and Halide paid ${M(hr)} to rent GPUs nobody else wanted` : ""}.`);
    }
    if (S.borrowed > 0) L.push(`You borrowed ${M(S.borrowed)} from Penhallow against your chips. Loan to value peaked at ${pc(S.peakLTV.v)} in ${qLab(S.peakLTV.q)}${S.breaches.length ? `, and you broke the 80% limit ${times(S.breaches.length)}` : ""}${S.waiver != null ? `, with one waiver in ${qLab(S.waiver)}` : ""}.`);
    else L.push("You never borrowed against your chips.");
    const lv = S.lifeLog.filter(x => !x.forced && !x.restated);
    if (lv.length) L.push(`You had the accounts depreciate the chips over ${lv[lv.length - 1].life} years from ${qLab(lv[lv.length - 1].q)}${S.lifeLog.some(x => x.restated) ? ", then restated to four after Undertow's report" : S.lifeLog.some(x => x.forced) ? ", until the auditors restated it to four" : ""}.`);
    const built = S.projects.filter(p => p.done && !p.dropped);
    const addMW = built.reduce((s, p) => s + p.mw, 0) + (S.boreal && S.boreal.passed ? BOREAL_MW : 0);
    if (addMW) L.push(`You added ${addMW} MW of power: ${[...built.map(p => p.label.toLowerCase().replace("upgrade the substation", "the substation upgrade").replace("buy the paper mill's power contract", "the paper mill's contract").replace("build on the old smelter site", "the old smelter site")), ...(S.boreal && S.boreal.passed ? ["Boreal Hash"] : [])].join(", ")}.`);
    else if (S.projects.length) L.push("You paid for new power that never came online in time.");
    else L.push("You never added power: 50 MW was all you ever had.");
    if (S.raises.length) L.push(`You sold new shares ${times(S.raises.length)}${S.pub && S.raises.every(r => r.q < S.pub.q) ? " before you listed" : ""}, raising ${M(S.raises.reduce((s, x) => s + x.amt, 0))}.`);
    if (S.pub) L.push(`You listed in ${S.pub.late ? "January 2027" : qLab(S.pub.q)} at $${S.pub.price}${S.pub.price < 47 ? ", below the $47 to $55 range" : S.pub.price > 55 ? ", above the range" : ", inside the $47 to $55 range"}, and raised ${M(S.pub.raised)}.`);
    if (S.report) L.push(`Undertow published "${S.report.title}" in ${qLab(S.report.q)}. ${S.report.answer === "restate" ? "You published everything." : S.report.answer === "deny" ? "You called it a hit piece." : S.report.answer === "buyback" ? "You answered with a buyback." : "You said nothing."}`);
    if (S.boreal) L.push(S.boreal.passed ? `Boreal Hash's shareholders approved your all-stock deal${S.boreal.sweet ? ` after you added ${M(S.boreal.sweet)} in cash` : ""}.` : S.boreal.voted ? "Boreal Hash's shareholders voted your all-stock deal down." : "Your deal for Boreal Hash was still waiting for its vote.");
    if (youFrac() < 0.3995) L.push(`All told, your stake went from 40% of the company to ${pc(youFrac(), 1)}.`);
    if (S.keepMW) L.push("Torvald kept 5 MW of rigs running the whole time, for the coin.");
    if (S.mineQs.length) L.push(`You plugged the rigs back in for ${S.mineQs.length === 1 ? "a quarter" : S.mineQs.length + " quarters"}.`);
    return "<ul>" + L.map(x => `<li>${x}</li>`).join("") + "</ul>";
  }
  function slipChart() {
    const res = S.hist.map(x => x.resale), dbt = S.hist.map(x => x.debt);
    if (res.length < 2 || Math.max(...res, ...dbt) < 0.05) return null;   // no chips, no debt: nothing to draw
    const c = lines({ len: Math.max(res.length, 2), h: 70, label: "What your chips would sell for, and what you owed Penhallow, by quarter" });
    c.set(res, dbt);
    const peak = Math.max(...res), qi = res.indexOf(peak);
    return h("div", { class: "gr-slipchart" },
      h("p", { text: `What your chips would sell for (navy) and what you owed Penhallow (red), one point a quarter from ${qLab(S.hist[0].q)} to ${qLab(S.hist[S.hist.length - 1].q)}. The chips peaked at ${M(peak)} in ${qLab(S.hist[qi].q)}.` }), c.el);
  }
  function finish(kind, o = {}) {
    if (S.over) return;
    if (!S.hist.length || S.hist[S.hist.length - 1].q !== S.q) S.hist.push({ q: S.q, resale: fleetResale(), debt: debt(), rev: { halide: 0, colonnade: 0 }, revenue: 0 });
    let st;
    if (kind === "lenders") st = 0;
    else if (kind === "power") st = o.stake;
    else if (kind === "coin") {
      S.coinOut = coinValue();
      if (!o.forGood) S.flags.never = sumA(S.bought) === 0 || (S.last && S.last.mineMW > S.last.gpuMW);
      st = S.coinOut.you;
    } else if (kind === "one-customer") st = S.pub ? S.own.you * S.pub.px : youFrac() * S.colEnd.after;
    else st = stake();
    st = Math.max(0, st || 0);
    S.over = true;
    S.open = false;
    S.result = { kind, stake: st };
    render();
    const e = ENDS[kind];
    const sc = S.peakShare;
    G.end({
      ending: kind, title: e.title, tone: e.tone, verdict: e.verdict(), score: Math.round(st * 10) / 10,
      stats: [
        { label: "Peak GPUs", value: num(S.peakGPU) },
        { label: "Peak debt", value: M(S.peakDebt) },
        { label: sc.c ? `${CN[sc.c]}'s peak share of revenue` : "Biggest customer's share", value: sc.c ? pc(sc.v) : "None" },
        { label: "Your stake", value: M(st) },
      ],
      extra: slipChart(),
      sections: [
        { title: "How your run went", html: recap() },
        { title: "What really happened", html: FACTS },
        { title: "The lesson", html: e.lesson() + LESSON },
      ],
      links: [{ href: "../../projects/neocloud-credit-models/", label: "My neocloud credit models" }],
      delay: 1600,
    });
  }

  window.__gr = {
    get S() { return S; },
    idle: () => !!(S.open && !S.busy && !S.over),
    worth, stake, ltv, debt, collateral, calc, runRate, omniOffer, coinValue, severity,
  };

  /* ---------- go ---------- */
  render();
  (async function main() {
    await G.intro();
    G.chat.thread("imogen");
    G.chat.thread("torvald");
    G.chat.thread("skyler");
    G.chat.thread("edna");
    G.chat.thread("town", { title: "Sleetwater Neighbours", group: true, sub: "212 members", avatar: "SN" });
    G.chat.open("imogen");
    G.tutorial?.([
      { el: () => tiles.stake.b.parentElement, text: "Your score: your stake at the end of 2026." },
      { reply: true, text: "{who} wants an answer. Tap one, or press its number.", phone: "{who} wants an answer. Tap one." },
      { el: '[data-k="order"]', act: true, text: "Three moves a quarter. Start here: order chips." },
      { el: ".gr-turn", text: "Moves left this quarter. End it to see the numbers." },
    ]);
    for (let q = 0; q <= LAST; q++) {
      await startQ(q);
      if (S.over) return;
      await playMoves();
      if (S.over) return;
      await endQ();
      if (S.over) return;
    }
  })();
})();

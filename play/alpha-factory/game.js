/* Alpha Factory. You have just joined the research floor of Gristmill Capital (invented), which calls it the
   factory: ideas in, signals out. Twelve research weeks, then the money goes live for two years. Every person and
   firm in the game is invented; the facts in the post-mortem are not.

   Sources for "What really happened" (the fact list supplied with this game's brief):
   - McLean and Pontiff (2016, Journal of Finance) re-tested 97 published predictors of stock returns: returns were
     about 26% lower out of sample and about 58% lower after publication.
   - Harvey, Liu and Zhu (2016, Review of Financial Studies) counted 316 published factors and argued that a new one
     should clear a t-statistic of about 3, not 2.
   - Bailey and López de Prado (2014) proposed the deflated Sharpe ratio, which corrects a backtest's Sharpe ratio
     for the number of trials and for returns that aren't normal.
   - In the week of 6 August 2007 many quantitative equity market-neutral funds lost heavily at the same time;
     Khandani and Lo (2007) traced it to the fast unwinding of similar, crowded positions.
   And the owner's project page (website/content/projects/alpha-combination.md): seventeen combination methods
   against equal weights on sixteen published US-equity signals in the S&P 500, 1980-2024, out of sample and after
   costs, with the protocol and decision rule committed to git before any result; no complex method beat equal
   weights by the pre-registered rule (0 of 14); flexible models traded about twice as much (10.6-13.5 times the
   book a year against 6.2); market-hedged equal weights earned a net Sharpe ratio of 0.78 and nothing beat it;
   equal weights' rank IC fell from 0.037 in 1980-99 to 0.004 in 2015-24; deflated Sharpe ratios count every
   configuration in an append-only experiment registry.
   Everything inside the game (the signals, their Sharpe ratios, the returns, the size of the August losses) is
   invented and only loosely shaped like the research. */
(function () {
  "use strict";
  const { h, clamp, box, kv, esc, num } = Term;

  /* ---------- small helpers ---------- */
  const f2 = v => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
  const pc = (v, dp = 1) => (Math.abs(v * 100) < 0.5 * Math.pow(10, -dp) ? 0 : v * 100).toFixed(dp) + "%";
  const pcs = (v, dp = 1) => (v * 100 >= 0.5 * Math.pow(10, -dp) ? "+" : "") + pc(v, dp);
  const kUSD = k => (k >= 1000 ? "$" + (k / 1000).toFixed(2).replace(/0$/, "") + "m" : k > 0 ? "$" + Math.round(k) + "k" : "$0");
  const mUSD = m => "$" + Math.round(m) + "m";
  const times = n => (n === 1 ? "once" : n === 2 ? "twice" : nw(n) + " times");
  const andList = a => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
  const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
  const pad = n => String(n).padStart(2, "0");
  const NUMW = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty-one", "twenty-two", "twenty-three", "twenty-four"];
  const nw = n => NUMW[n] || num(n);

  const WEEKS = 12, HRS = 40, LIVE_N = 24, QUAKE = 16;
  const SIG1 = 0.005;        // monthly volatility of a book at 1× leverage
  const VS = 1.2;            // a tweaked rule fits noise: variants scatter 1.2 standard errors around the truth
  const LEV = [1, 2, 3, 5, 8];
  const DAY3 = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const MON = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];

  /* ---------- the signals: hidden true Sharpe ratios (sr), and what a backtest can see ---------- */
  // T0/T1: years of history at first and with the full history; seH: standard error of the sealed holdout;
  // crowd/up: how many other funds hold the same trade, and how fast that grows over two years; turn: trading
  // costs and cap: capacity, both in Sharpe ratio; pre/pub: Sharpe before publication and years since.
  const SIGS = [
    { id: "mom", name: "Twelve-month momentum", short: "momentum", src: "a textbook", fam: "classic", sr: 0.35, pre: 0.84, pub: 25,
      T0: 12, T1: 40, seH: 0.15, hdesc: "the same rule in 22 other countries", crowd: 0.8, up: 0.1, turn: 0.04, cap: 0.01, tails: 1.3,
      note: "Buy last year's winners, sell last year's losers. It's been in the textbooks since before you were born." },
    { id: "rev", name: "One-week reversal", short: "reversal", src: "a textbook", fam: "classic", sr: 0.38, pre: 0.9, pub: 30,
      T0: 12, T1: 40, seH: 0.15, hdesc: "the same rule in 22 other countries", crowd: 0.9, up: 0.05, turn: 0.12, cap: 0.02, tails: 1.2,
      note: "Buy last week's losers, sell last week's winners. Cheap to think of, expensive to trade." },
    { id: "val", name: "Cheap stocks", short: "cheap stocks", src: "a textbook", fam: "classic", sr: 0.21, pre: 0.5, pub: 30,
      T0: 12, T1: 40, seH: 0.15, hdesc: "the same rule in 22 other countries", crowd: 0.7, up: 0.05, turn: 0.02, cap: 0.01, tails: 1.1,
      note: "Low price, high book value. Your grandfather's signal, and his grandfather's." },
    { id: "moon", name: "The moon", short: "the moon", src: "Rex", sr: 0,
      T0: 4, T1: 40, seH: 0.15, hdesc: "the same rule in 22 other countries", crowd: 0, up: 0, turn: 0.03, cap: 0.01, tails: 1.0,
      note: "Full moons and new moons. The data starts four years ago, when an intern typed in a calendar." },
    { id: "wthr", name: "Head-office weather", short: "head-office weather", src: "Torsten", sr: 0,
      T0: 10, seH: 0.2, hdesc: "the last three years, sealed", crowd: 0.05, up: 0, turn: 0.05, cap: 0.01, tails: 1.0,
      note: "Rain at head office, gloomy chief executive, bad quarter. Torsten has a theory and a barometer." },
    { id: "tv", name: "Breakfast TV", short: "breakfast TV", src: "Rex", sr: -0.35,
      T0: 8, seH: 0.2, hdesc: "the last three years, sealed", crowd: 0.3, up: 0, turn: 0.1, cap: 0.01, tails: 1.2,
      note: "Buy whatever the man on breakfast TV recommended. Rex would like it tested both ways." },
    { id: "pulse", name: "NewsPulse", short: "NewsPulse", src: "Wren", sr: -1.0, app: 5.6, holdApp: 5.4, bug: true,
      T0: 5, seH: 0.2, hdesc: "the last year, sealed", crowd: 0.1, up: 0, turn: 0.8, cap: 0.05, tails: 1.0,
      note: "Wren's first-week signal. It reads the day's headlines and trades the close." },
    { id: "anr", name: "Analyst revisions", short: "analyst revisions", src: "Anselm's notebook", sr: 0.6,
      T0: 20, seH: 0.15, hdesc: "Europe and Japan, sealed", crowd: 0.3, up: 0.2, turn: 0.04, cap: 0.02, tails: 1.2, paper: "“Changing their minds: analyst revisions and the cross-section of returns”",
      note: "Twenty years of analysts changing their minds, in Anselm's handwriting. He never published it." },
    { id: "skew", name: "Options skew", short: "options skew", src: "Magpie Data", sr: 0.55,
      T0: 12, seH: 0.25, hdesc: "the last four years, sealed", crowd: 0.2, up: 0.15, turn: 0.05, cap: 0.03, tails: 1.1, paper: "“Somebody knows something: option skew and future returns”",
      note: "When a company's put options get expensive, somebody knows something." },
    { id: "ship", name: "Container shipping", short: "container shipping", src: "Magpie Data", sr: 0.55,
      T0: 6, seH: 0.3, hdesc: "the last two years, sealed", crowd: 0.1, up: 0.15, turn: 0.03, cap: 0.05, tails: 1.0, paper: "“What's in the box? Container flows and earnings surprises”",
      note: "Containers leaving ports, matched to the companies inside them. Barnaby apologised for how boring it is." },
    { id: "dogs", name: "Dog-grooming car parks", short: "dog-grooming car parks", src: "Magpie Data", sr: 0.9,
      T0: 3, T1: 8, seH: 0.45, seH1: 0.3, hdesc: "40 other cities, sealed", crowd: 0.05, up: 0.1, turn: 0.03, cap: 0.1, tails: 1.2, paper: "“Good boys, good quarters: satellite evidence from pet-care car parks”",
      note: "Satellite photos of dog-grooming car parks. Busy car park, good quarter for the pet-food makers." },
    { id: "bang", name: "Exclamation marks", short: "exclamation marks", src: "Magpie Data", sr: 0,
      T0: 5, seH: 0.35, hdesc: "next quarter's calls, sealed", crowd: 0.05, up: 0, turn: 0.05, cap: 0.02, tails: 1.0,
      note: "Exclamation marks per earnings call. Excitement is information, says Barnaby. Or it's punctuation." },
    { id: "cosmo", name: "Lysander's ensemble", short: "Lysander's ensemble", src: "Lysander", fam: "classic", sr: 0.15,
      T0: 1.2, seH: 0.3, hdesc: "spent", crowd: 0.85, up: 0.1, turn: 0.15, cap: 0.02, tails: 1.3,
      note: "Four hundred signals, 6,400 variants, fourteen months of data and one corner office." },
    { id: "golf", name: "Golf handicaps", short: "golf handicaps", src: "Magpie Data", sr: 0,
      T0: 6, seH: 0.35, hdesc: "next season, sealed", crowd: 0, up: 0, turn: 0.02, cap: 0.02, tails: 1.0,
      note: "Chief executives' golf handicaps. More golf, less work. Or more deals. The data hasn't said which." },
    { id: "sleep", name: "Chief executives' sleep", short: "sleep", src: "Magpie Data", sr: 0,
      T0: 2, seH: 0.5, hdesc: "the last six months, sealed", crowd: 0, up: 0, turn: 0.04, cap: 0.03, tails: 1.0,
      note: "Hours slept, from the executives' own watches. Two years of history. Barnaby won't say how." },
  ];
  const SIG = {};
  for (const s of SIGS) SIG[s.id] = s;

  // Magpie Data's catalogue. Prices in $k; a purchase arrives the Monday after.
  const CAT = [
    { id: "opt", sig: "skew", name: "Options skew", price: 250, wk: 0, sub: "12 years of option prices" },
    { id: "ship", sig: "ship", name: "Container shipping", price: 350, wk: 0, sub: "6 years, very boring" },
    { id: "dogs", sig: "dogs", name: "Dog-grooming car parks", price: 400, wk: 2, sub: "3 years of satellite photos" },
    { id: "dogsx", ext: "dogs", name: "Older car-park photos", price: 300, wk: 2, needs: "dogs", sub: "5 more years of dogs" },
    { id: "bang", sig: "bang", name: "Exclamation marks", price: 200, wk: 4, sub: "5 years of earnings calls" },
    { id: "golf", sig: "golf", name: "Golf handicaps", price: 150, wk: 6, sub: "6 seasons" },
    { id: "feed", feed: true, name: "The Everything Feed", price: null, wk: 7, sub: "everything" },
    { id: "sleep", sig: "sleep", name: "Chief executives' sleep", price: 600, wk: 8, sub: "2 years, from their watches" },
  ];
  const ITEM = {};
  for (const c of CAT) ITEM[c.id] = c;

  let S = null, L = null;      // research state, live state; read by stamp()

  const G = Term.game({
    slug: "alpha-factory",
    title: "Alpha Factory",
    kicker: "Twelve weeks of research, two years of truth",
    logline: "You've just joined the research floor at Gristmill Capital. Everyone calls it the factory: ideas in, signals out. Rex, your portfolio manager, wants a backtest Sharpe ratio above 2 for the allocation meeting in twelve weeks. Every backtest on this floor looks brilliant. Then the money goes live.",
    clock: false,
    stamp: () => (L ? `${MON[L.m % 12]} Y${1 + Math.floor(L.m / 12)}` : S ? `${DAY3[dayOf()]} ${pad(hourOf())}:00` : ""),
    tabs: { stage: "Desk", chat: "Chat", side: "Risk" },
    wire: "Wire",
    castOrder: ["rex", "ottoline", "cosmo", "wren", "anselm", "barnaby", "constance", "floor"],
    cast: {
      rex: { name: "Rex Halloran", role: "Portfolio manager", firm: "Gristmill Capital", mood: "grin",
        bio: "Reads Sharpe ratios like football scores. Wants a 2 for the allocation meeting. Would take a 3.",
        face: { skin: 0.22, hair: "side", hairTone: 0.3, top: "blazer", tie: false, cap: true, jaw: 0.8, mouth: 0.75, age: 0.45, brows: 0.5, nose: 0.55 } },
      ottoline: { name: "Ottoline Keane", role: "Head of risk", firm: "Gristmill Capital",
        bio: "Counts every backtest anyone runs, on a whiteboard, in permanent marker. Has a sheet that counts them back out.",
        face: { skin: 0.1, hair: "long", hairTone: 0.93, glasses: "thick", top: "turtleneck", tie: false, age: 0.64, mouth: 0.35, brows: 0.72, head: 0.45 } },
      cosmo: { name: "Lysander Lavergne", role: "Senior researcher", firm: "Gristmill Capital", mood: "smug",
        bio: "Backtest Sharpe of 4.1. Moved into the corner office on Monday and had a plaque made.",
        face: { skin: 0.48, hair: "curly", hairTone: 0.04, beard: "goatee", top: "suit", tie: false, age: 0.32, jaw: 0.62, mouth: 0.72, brows: 0.4 } },
      wren: { name: "Wren Takahashi", role: "Intern", firm: "Gristmill Capital", mood: "grin",
        bio: "Built a signal in her first week with a backtest Sharpe of 5.6. Has already told her parents.",
        face: { skin: 0.62, hair: "mop", hairTone: 0.08, top: "tee", tie: false, earring: true, age: 0.1, mouth: 0.7, head: 0.38 } },
      anselm: { name: "Anselm Ruud", role: "Researcher", firm: "Gristmill Capital",
        bio: "Has been here since before the fund had a name. Says about one sentence a week. It's usually right.",
        face: { skin: 0.26, hair: "buzz", hairTone: 0.86, beard: "full", glasses: "square", top: "sweater", tie: false, age: 0.82, brows: 0.6, head: 0.55 } },
      barnaby: { name: "Barnaby Pollard", role: "Account manager", firm: "Magpie Data", mood: "grin",
        bio: "Sells alternative data. Every week the catalogue gets stranger and Barnaby gets more excited.",
        face: { skin: 0.18, hair: "slick", hairTone: 0.62, beard: "mustache", top: "suit", tie: true, age: 0.52, mouth: 0.82, nose: 0.62, jaw: 0.5 } },
      constance: { name: "Constance Oyelaran", role: "Chief investment officer", firm: "Gristmill Capital",
        bio: "Hands out the fund's capital once a quarter. Has never been impressed by a backtest, and says so.",
        face: { skin: 0.72, hair: "bun", hairTone: 0.9, top: "suit", tie: false, earring: true, age: 0.74, jaw: 0.55, brows: 0.62, mouth: 0.4 } },
      floor: { name: "The factory floor", role: "Research group chat", firm: "14 members", face: null, avatar: "FF",
        bio: "Fourteen researchers, one cluster, a whiteboard nobody else is allowed to touch." },
      torsten: { name: "Torsten Mehring", role: "Researcher", firm: "Gristmill Capital", extra: true,
        face: { skin: 0.15, hair: "short", hairTone: 0.7, glasses: "round", top: "hoodie", tie: false, beard: "stubble", age: 0.35 } },
      imani: { name: "Imani Fairbanks", role: "Data engineer", firm: "Gristmill Capital", extra: true,
        face: { skin: 0.8, hair: "ponytail", hairTone: 0.04, glasses: "square", top: "tee", tie: false, headset: true, age: 0.3 } },
    },
    how: [
      "Each research week has <b>40 hours</b>. Pick a signal on the board, then use the lab keys: backtest it, try variants, look at its holdout, pre-register a test.",
      "Every variant is a backtest, and <b>Ottoline is counting</b>. Magpie Data sells new data from your $3.0m budget; it arrives the Monday after you buy it.",
      "After week twelve you present at the allocation meeting, the money goes live for two years, and your score is the book's <b>live Sharpe ratio</b>.",
      "Number keys answer messages and memos. The Risk panel has Ottoline's whiteboard and your data budget.",
    ],
    endings: [
      { id: "look-ahead", title: "Look-ahead", hint: "Deploy the intern's signal without asking what it knew, and when." },
      { id: "overfit", title: "Overfit", hint: "Try enough variants to clear 2, then deploy the winner." },
      { id: "quake", title: "The quake", hint: "Own what everyone owns, with plenty of leverage, and hold it into August." },
      { id: "equal-weight", title: "Equal weight", hint: "Put a few honest signals together with equal weights." },
      { id: "honest-null", title: "Honest null", hint: "Pre-register three tests or more, deploy nothing that fails, and write it up." },
      { id: "spin-out", title: "Spin-out", hint: "Find edges nobody else trades, size them modestly, and hold on in August." },
      { id: "vendor", title: "The vendor", hint: "Buy the most expensive thing Barnaby sells." },
    ],
    score: { label: "Live Sharpe ratio", better: "higher", fmt: v => f2(v) },
  });

  const R = G.rand;
  const say = (who, text, o) => G.chat.say(who, text, o);
  const fl = (who, text, o) => G.chat.say(who, text, Object.assign({ thread: "floor" }, o));

  /* ---------- state ---------- */
  S = {
    week: 0, hrs: 0, open: false, busy: null, over: false, mid: false, sel: "mom",
    trials: 0, wkTrials: 0, wkStart: 0, floorTrials: 2140, mile: 0,
    budget: 3000, spent: 0, bought: [], pending: [], vendor: null,
    dsr: false, anselmWk: -1, anselmN: 0, tips: [], method: "ew", writeup: false,
    asks: 0, bestEver: null, crossed: 0, rexHold: false, ottoLook2: false,
    wrenMentor: null, wrenCV: null, rexTwo: null, presented: null, deployed: null, rexPresented: false,
    capital: 0, lev: 1, claimed: 0, cred: 0, credLines: [], log: [],
  };
  for (const s of SIGS) {
    Object.assign(s, { seen: false, T: s.T0, ext: false, tries: 0, bt: null, best: null, last: null, g: R.gauss(), gH: R.gauss(),
      looks: 0, hold: null, spent: false, since: 0, prereg: null, test: null, peek: null, broken: false, inBook: false, seHc: s.seH, pubAt: null });
  }
  // Lysander's ensemble arrives already mined: 6,400 variants and a holdout he looked at forty times.
  Object.assign(SIG.cosmo, { app: 4.1, best: 4.1, bt: 4.1, last: 4.1, tries: 6400, looks: 40, hold: 1.9, spent: true, holdApp: 1.9, peek: null });
  window.__af = { S, L: () => L, idle: () => S.open && !S.busy && !S.over, asks: () => S.asks };   // for the playtest driver

  function dayOf() { return Math.min(4, Math.floor(S.hrs / 8)); }
  function hourOf() { return 9 + S.hrs - 8 * dayOf(); }
  const hrsLeft = () => HRS - S.hrs;
  const sel = () => SIG[S.sel];
  const seen = () => SIGS.filter(s => s.seen);
  const tested = () => SIGS.filter(s => s.seen && s.bt != null && s.id !== "cosmo");
  const tests = () => SIGS.filter(s => s.test);
  const passes = () => tests().filter(s => s.test.pass && !s.test.void);
  const bestSig = () => tested().filter(s => !s.broken).sort((a, b) => b.best - a.best)[0] || null;

  /* ---------- statistics ---------- */
  // Normal distribution: cdf (Abramowitz and Stegun 7.1.26) and its inverse (Acklam's rational approximation).
  function pnorm(x) {
    const s = x < 0 ? -1 : 1, z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * z);
    const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
    return 0.5 * (1 + s * y);
  }
  function qnorm(p) {
    p = clamp(p, 1e-12, 1 - 1e-12);
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    const tail = q => (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    if (p < 0.02425) return tail(Math.sqrt(-2 * Math.log(p)));
    if (p > 1 - 0.02425) return -tail(Math.sqrt(-2 * Math.log(1 - p)));
    const q = p - 0.5, r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  const GAMMA = 0.5772156649;
  // The expected best of n draws from a standard normal (the approximation used by the deflated Sharpe ratio).
  const emax = n => (n <= 1 ? 0 : (1 - GAMMA) * qnorm(1 - 1 / n) + GAMMA * qnorm(1 - 1 / (n * Math.E)));
  // The best of n standard normal draws, sampled in one go: its cdf is Phi(x)^n.
  const zmax = n => qnorm(Math.pow(Math.max(R.next(), 1e-12), 1 / Math.max(1, n)));

  /* ---------- what a backtest shows ---------- */
  const seOf = s => 1 / Math.sqrt(s.T);                 // standard error of an annual Sharpe ratio over T years
  // The mean a backtest scatters around. Years from before a signal was published mix in its stronger old returns;
  // the intern's signal shows what its bug lets it see.
  function appOf(s) {
    if (s.broken) return s.sr;
    if (s.app != null) return s.app;
    if (s.pre && s.T > s.pub) return (s.pub * s.sr + (s.T - s.pub) * s.pre) / s.T;
    return s.sr;
  }
  const holdOf = s => (s.broken || s.holdApp == null ? s.sr : s.holdApp);
  function noteBest(s, v) {
    s.last = v;
    if (s.best == null || v > s.best) s.best = v;
    if (S.bestEver == null || s.best > S.bestEver) S.bestEver = s.best;
  }
  function backtest(s) {                 // the rule as written, on the history you have
    const v = appOf(s) + seOf(s) * s.g;
    s.bt = v; s.tries += 1; s.since += 1;
    trial(1);
    noteBest(s, v);
    return v;
  }
  function variants(s, n) {              // n tweaks of the rule; the board keeps the best one
    const v = appOf(s) + seOf(s) * (0.5 * s.g + VS * zmax(n));
    s.tries += n; s.since += n;
    trial(n);
    noteBest(s, v);
    return v;
  }
  function fullHistory(s) {             // the chosen rule on the long history: the search's luck gets diluted
    const T0 = s.T, over = s.best - appOf(s);
    s.T = s.T1; s.ext = true;
    if (s.seH1) s.seHc = s.seH1;
    const v = appOf(s) + over * (T0 / s.T) + seOf(s) * R.gauss() * Math.sqrt(1 - T0 / s.T);
    s.g = (v - appOf(s)) / seOf(s);
    s.bt = v; s.best = v; s.last = v; s.tries += 1; s.since += 1;
    trial(1);
    if (S.bestEver == null || v > S.bestEver) S.bestEver = v;
    return { v, T0 };
  }
  function look(s) {                     // one honest look; looking again after more tweaks spends the holdout
    s.looks += 1;
    trial(1);
    let v;
    if (s.looks === 1) v = holdOf(s) + s.seHc * s.gH;
    else if (s.since === 0) v = s.hold;
    else { v = Math.max(s.hold, holdOf(s) + s.seHc * (0.5 * s.gH + VS * zmax(s.since))); s.spent = true; }
    s.since = 0; s.hold = v;
    return v;
  }
  function runTest(s) {                  // the pre-registered test: one look, judged by the rule written down
    if (s.bt == null) backtest(s);
    s.looks += 1;
    trial(1);
    const v = holdOf(s) + s.seHc * s.gH;
    s.hold = v; s.since = 0;
    s.test = { v, t: v / s.seHc, pass: v >= 0.3 && v / s.seHc >= 2, wk: S.week, void: false };
    return s.test;
  }
  function peek(s) {                     // shift every input back a day and run it again
    trial(1);
    const before = s.best;
    if (s.bug) {
      s.broken = true;
      const v = appOf(s) + seOf(s) * s.g;
      s.bt = v; s.best = v; s.last = v;
      if (s.hold != null) s.hold = holdOf(s) + s.seHc * s.gH;
      if (s.test) { s.test.pass = false; s.test.void = true; }
      s.inBook = false;
    }
    s.peek = { before, after: s.best, wk: S.week };
    return s.peek;
  }
  // Ottoline's sheet: the chance the true Sharpe ratio is above zero, after allowing for the best of all the
  // tries and for fat tails (a cartoon of the deflated Sharpe ratio).
  function dsrOf(s) {
    if (s.best == null) return null;
    const se = seOf(s), sr0 = VS * se * emax(s.tries);
    return pnorm((s.best - sr0) / (se * s.tails));
  }

  const MILES = [
    [100, "One hundred backtests. I've moved you to the big whiteboard."],
    [1000, "A thousand. If none of your ideas were real, about 23 of them would still clear a t-statistic of 2. Just so you know."],
    [2500, "Two and a half thousand. I've ordered more marker."],
    [5000, "Five thousand. You're closing on Lysander. That isn't a compliment."],
  ];
  function trial(n) {
    const before = S.trials;
    S.trials += n; S.wkTrials += n;
    while (S.mile < MILES.length && S.trials >= MILES[S.mile][0]) {
      if (before < MILES[S.mile][0]) say("ottoline", MILES[S.mile][1]);
      S.mile++;
    }
  }

  /* ---------- the book: equal weights, or an optimiser that believes the backtests ---------- */
  function corr(a, b) {
    if (a === b) return 1;
    if (a.fam === "classic" && b.fam === "classic") return a.id === "cosmo" || b.id === "cosmo" ? 0.6 : 0.3;
    return 0;
  }
  function solve(A, y) {                 // Gauss-Jordan with partial pivoting
    const n = y.length, M = A.map((r, i) => r.concat([y[i]]));
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]];
      const d = M[c][c] || 1e-9;
      for (let k = c; k <= n; k++) M[c][k] /= d;
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map(r => r[n]);
  }
  function weightsOf(list, method) {
    if (!list.length) return [];
    if (method !== "opt" || list.length === 1) return list.map(() => 1 / list.length);
    const C = list.map(a => list.map(b => corr(a, b)));
    const w = solve(C, list.map(s => Math.max(0, s.best ?? 0))).map(x => Math.max(0, x));
    const tot = w.reduce((a, b) => a + b, 0);
    return tot > 0 ? w.map(x => x / tot) : list.map(() => 1 / list.length);
  }
  function mixSR(list, w, mu) {          // annual Sharpe ratio of a mix of signals scaled to the same risk
    let m = 0, v = 0;
    list.forEach((a, i) => { m += w[i] * mu[i]; list.forEach((b, j) => { v += w[i] * w[j] * corr(a, b); }); });
    return v > 1e-12 ? m / Math.sqrt(v) : 0;
  }
  const bookList = () => SIGS.filter(s => s.inBook);
  function bookIS(list = bookList(), method = S.method) {
    if (!list.length) return null;
    return mixSR(list, weightsOf(list, method), list.map(s => s.best ?? 0));
  }
  function credOf(s) {
    if (s.test) return s.test.pass && !s.test.void ? 1 : 0;
    if (s.id !== "cosmo" && s.looks >= 1 && !s.spent && s.hold != null && s.hold >= 0.3) return 0.5;
    return 0;
  }
  const credWord = c => (c >= 1 ? "believed" : c >= 0.5 ? "plausible" : "doubted");

  /* ---------- questions that should not outlive their week ---------- */
  const expiring = new Map(), pend = {}, typing = new Set();
  async function askT(who, text, choices, o = {}) {
    const tid = o.thread || who;
    S.asks++;
    pend[tid] = (pend[tid] || 0) + 1;
    if ("expire" in o) expiring.set(tid, { v: o.expire, text: o.timeoutText });
    const posted = say(who, text, { thread: tid, mood: o.mood });
    typing.add(posted);
    await posted;
    typing.delete(posted);
    const v = await G.chat.ask(who, null, choices, o);
    S.asks--;
    if (!--pend[tid]) expiring.delete(tid);
    return v;
  }
  async function expireAsks() {
    if (typing.size) await Promise.all([...typing]);
    await G.sleep(30);
    for (const [tid, x] of [...expiring]) {
      if (x.text !== false) G.chat.sys(x.text || "No answer from you. The week ended.", { thread: tid });
      G.chat.cancelAsk(tid, x.v);
    }
  }

  /* ---------- the turn: forty hours a week ---------- */
  let gate = null;
  function waitMove() { return new Promise(res => { gate = res; S.open = true; render(); }); }
  function move(kind) {
    if (!gate) return;
    const g = gate;
    gate = null; S.open = false;
    render();
    g(kind);
  }
  async function runKey(id) {
    if (!S.open || S.busy || S.over || !FLOW[id]) return;
    S.busy = id;
    render();
    try { await FLOW[id](); } catch (e) { console.error(e); }
    S.busy = null;
    if (S.over) return;
    move("act");
  }
  function use(hrs) { S.hrs = Math.min(HRS, S.hrs + hrs); setClock(); }
  function setClock() { G.setClock(`Week ${S.week + 1}, ${DAY3[dayOf()]} ${pad(hourOf())}:00`); }

  /* ---------- the lab: what each key does ---------- */
  const yrs = T => (T < 2 ? Math.round(T * 12) + " months" : T + " years");
  const f1 = v => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1);
  function result(s, text) {
    s.log = [{ at: G.cfg.stamp(), wk: S.week, text }].concat(s.log || []).slice(0, 3);
    S.lastRes = s.id;
  }
  const honestBest = () => Math.max(0, ...tested().filter(x => !x.bug && !x.broken).map(x => x.best));
  function reactBest(s) {
    if (s.bug && !s.broken) {
      if (!S.rexPulse) { S.rexPulse = true; say("rex", `${f2(s.best)}! Confirmed! The intern's a genius and you're her mentor now.`, { mood: "shout" }); }
      return;
    }
    const b = honestBest();
    if (b >= 3 && S.crossed < 2) { S.crossed = 2; say("rex", `${f2(b)}. Over 3. That's a cup final. I'm having a plaque made.`, { mood: "shout" }); }
    else if (b >= 2 && S.crossed < 1) { S.crossed = 1; say("rex", `${f2(b)}! THAT'S A TWO! I'm telling Constance.`, { mood: "shout" }); }
  }
  function varTalk(s) {
    if (s.tries >= 500 && !S.dough) { S.dough = true; fl("cosmo", "Now you're cooking. Variants are like dough: the more you work them, the more they rise.", { mood: "smug" }); }
    if (s.tries >= 2000 && !s.ownBoard) { s.ownBoard = true; say("ottoline", `${num(s.tries)} versions of ${s.short}. It has its own whiteboard now.`); }
  }
  function bugFound() {
    say("wren", "Oh no. The vendor loads the headlines at 4 pm the next day, and I joined them to the same day's close. Can I still put 5.6 on my CV?", { mood: "sad" });
    fl("imani", "I did ask about the close_tomorrow column.");
    say("rex", "So it's not a 5.6. What is it, then? Don't tell me.", { mood: "worried" });
  }

  const FLOW = {
    async bt() {
      const s = sel();
      use(8);
      const v = backtest(s);
      result(s, `Backtest: Sharpe ${f2(v)} over ${yrs(s.T)}.`);
      reactBest(s);
      if (s.bug && !S.wrenSee) { S.wrenSee = true; say("wren", `See?! ${f2(v)}! I told my parents 5.6, so that's close enough.`, { mood: "grin" }); }
    },
    async var() {
      const s = sel(), b0 = s.best;
      use(4);
      const v = variants(s, 250);
      result(s, `250 variants: the best scored ${f2(v)}. ${v > b0 ? "A new best." : `The board keeps ${f2(s.best)}.`} ${num(s.tries)} tries in all.`);
      reactBest(s);
      varTalk(s);
    },
    async two() {
      const s = sel();
      let n = 0, hrs = 0;
      while (hrsLeft() >= 2 && s.best < 2) { use(2); hrs += 2; variants(s, 500); n += 500; }
      result(s, s.best >= 2 ? `${num(n)} more variants in ${hrs} hours, and one cleared 2: Sharpe ${f2(s.best)}. ${num(s.tries)} tries in all.`
        : `${num(n)} more variants in ${hrs} hours, and the week ran out at ${f2(s.best)}. ${num(s.tries)} tries in all.`);
      reactBest(s);
      varTalk(s);
    },
    async hist() {
      const s = sel(), before = s.best;
      use(8);
      const r = fullHistory(s);
      result(s, `Full history: ${yrs(s.T)} instead of ${yrs(r.T0)}. The chosen rule scores ${f2(r.v)} (it was ${f2(before)}).`);
      if (s.pre && !S.oldTalk) { S.oldTalk = true; say("anselm", "The old years are from before anyone published it. They flatter the average."); }
      if (s.id === "moon") say("rex", "Forty years of moon and it's nothing? The moon hasn't changed. It must be the market.", { mood: "worried" });
    },
    async look() {
      const s = sel(), n = s.looks, wasSpent = s.spent;
      use(2);
      const v = look(s);
      if (n === 0) {
        result(s, `Holdout (${s.hdesc}): Sharpe ${f2(v)}, against ${f2(s.best)} in sample.`);
        if (s.best - v > 0.8 && !S.rexHold) { S.rexHold = true; say("rex", "What's a holdout? Can we just not look at it?", { mood: "worried" }); }
      } else if (!s.spent) result(s, `Same rule, same holdout, same answer: ${f2(v)}.`);
      else {
        result(s, `Another look after more tweaks: the best of them scores ${f2(v)} on the holdout. It isn't a holdout any more.`);
        if (!wasSpent) say("ottoline", `A second look at the ${s.short} holdout, after more tweaks. It isn't a holdout any more. It's training data with a nicer name.`);
      }
    },
    async prereg() {
      const s = sel();
      const a = await G.decide({ from: "ottoline", title: `Pre-register ${s.short}?`, meta: "Pre-registration form, one page",
        body: `<p>Write down the rule${s.bt != null ? ` (the version that scored ${f2(s.best)})` : ""}, the holdout (${esc(s.hdesc)}) and the pass mark before anyone looks: a holdout Sharpe ratio of at least 0.30 and a t-statistic of at least 2.</p><p>“Once it's signed, no more tweaks until the test has run. If it passes, I'll believe it. I don't say that often.”</p>`,
        options: [{ id: "sign", label: "Sign it", detail: "Four hours of paperwork. Ottoline countersigns." }, { id: "no", label: "Not yet", detail: "No hours used." }] });
      if (a !== "sign") return;
      use(4);
      s.prereg = { wk: S.week, best: s.best };
      result(s, `Pre-registered against ${s.hdesc}. Tweaks are locked until the test runs.`);
      if (!S.preregTalk) { S.preregTalk = true; say("ottoline", "Signed and countersigned. It's in the drawer. Nobody touches the drawer.", { mood: "smile" }); }
    },
    async test() {
      const s = sel();
      use(s.bt == null ? 10 : 2);
      const t = runTest(s);
      result(s, `Pre-registered test: holdout Sharpe ${f2(t.v)}, t-statistic ${f1(t.t)}. ${t.pass ? "Passed." : "Failed."}`);
      if (t.pass) say("ottoline", s.bug ? `NewsPulse passed. Holdout ${f2(t.v)}. I've never seen a number like it. I believe it, because I said I would.` : `${cap1(s.short)} passed its pre-registered test. I believe it. Write that down; I don't say it often.`, { mood: "smile" });
      else if (!S.failTalk) { S.failTalk = true; say("ottoline", "Failed, as written down before anyone looked. That's a result. Most ideas are nothing."); }
      if (!t.pass && s.src === "Rex") say("rex", `It failed? ${cap1(s.short)}? Run it again.`, { mood: "angry" });
    },
    async peek() {
      const s = sel(), wasBug = s.bug && !s.broken;
      use(4);
      const p = peek(s);
      if (wasBug) {
        result(s, `Shifted back by one day, the Sharpe ratio fell from ${f2(p.before)} to ${f2(p.after)}. The headline file is stamped with the next day's date: it was reading tomorrow's news.`);
        bugFound();
      } else result(s, `Shifted back by one day, it still scores ${f2(p.after)}. It didn't know anything early.`);
    },
    async book() {
      const s = sel();
      s.inBook = !s.inBook;
      if (s.inBook && s.id === "cosmo" && !S.cosmoBook) { S.cosmoBook = true; fl("cosmo", "Welcome aboard. You'll want a bigger desk.", { mood: "smug" }); }
    },
    async ew() { S.method = "ew"; },
    async opt() {
      S.method = "opt";
      if (!S.optTalk) { S.optTalk = true; say("rex", "An optimiser! Now we're talking. Science.", { mood: "grin" }); }
    },
    async anselm() {
      use(2);
      S.anselmWk = S.week; S.anselmN++;
      G.chat.open("anselm", true);
      const tip = TIPS.find(t => !S.tips.includes(t.id) && t.when());
      if (tip) { S.tips.push(tip.id); await say("anselm", typeof tip.text === "function" ? tip.text() : tip.text); if (tip.then) tip.then(); }
      else await say("anselm", ANSELM_DEFAULT[(S.anselmN - 1) % ANSELM_DEFAULT.length]);
    },
    async dsr() {
      use(2);
      S.dsr = true;
      await G.memo({ from: "ottoline", title: "My sheet", meta: "Two hours, explained slowly",
        body: `<p>“Your board shows the best of everything you tried. My sheet asks how good the best of that many tries would look if nothing were real, then gives the chance that yours is better than luck, allowing for fat tails.”</p><p>“Above 95%, I'll take it seriously. Lysander's 4.1 is the best of 6,400 tries on fourteen months of data. It comes out at ${pc(dsrOf(SIG.cosmo), 0)}.”</p><p>The board now has a <b>Deflated</b> column.</p>`,
        ok: "Back to the board" });
    },
    async writeup() {
      use(8);
      S.writeup = true;
      say("ottoline", `Read it twice. ${cap1(nw(tests().length))} pre-registered tests, every one written down before anyone looked, and nothing passed. It's the first honest write-up of nothing anyone has ever sent me.`, { mood: "smile" });
      fl("cosmo", "A paper about nothing. Bold.", { mood: "smug" });
    },
  };
  for (const c of CAT) FLOW["buy-" + c.id] = () => buy(c.id);

  const TIPS = [
    { id: "anr", when: () => !SIG.anr.seen, text: "My notebook. Analyst revisions, twenty years of them. I never published it. Test it properly.",
      then: () => reveal("anr", "Anselm's notebook") },
    { id: "peek", when: () => SIG.pulse.seen && !SIG.pulse.peek, text: "Ask the intern's signal what it knew, and when." },
    { id: "mined", when: () => tested().some(s => s.tries >= 250 && s.looks === 0),
      text: () => { const s = tested().filter(x => x.tries >= 250 && x.looks === 0).sort((a, b) => b.tries - a.tries)[0]; return `${num(s.tries)} versions of ${s.short}. The best of ${num(s.tries)} is a maximum, not a signal.`; } },
    { id: "prereg", when: () => !tests().length && S.week >= 2, text: "Write the test down before you look. Then you can't fool yourself, even by accident." },
    { id: "cosmo", when: () => SIG.cosmo.seen, text: "Lysander's ensemble is momentum in a nicer suit. Same stocks as everyone." },
    { id: "boring", when: () => !S.bought.length, text: "The boring data is the good data. Nobody else wants it." },
    { id: "opt", when: () => S.method === "opt", text: "An optimiser believes every number you give it. That's the problem." },
  ];
  const ANSELM_DEFAULT = [
    "Most ideas are nothing. That's the base rate, not bad news.",
    "A holdout is a bottle of wine. You can open it once.",
    "If it looks like a 4, check the timestamps.",
    "Live is always smaller than the backtest.",
  ];

  /* ---------- Magpie Data ---------- */
  const BUYLINE = {
    opt: "Puts and calls, freshly squeezed.", ship: "I'm so sorry it's boring.", dogs: "The dogs don't know. That's the beauty of it.",
    dogsx: "Some of the older photos are of the wrong car parks, but most aren't.", bang: "Every single exclamation mark!",
    golf: "Mulligans included.", sleep: "Please don't ask how.",
  };
  const catOpen = c => !S.bought.includes(c.id) && S.week >= c.wk && (!c.needs || S.bought.includes(c.needs));
  const priceOf = c => (c.feed ? S.budget : c.price);
  async function buy(id) {
    const c = ITEM[id];
    if (c.feed) {
      const a = await G.decide({ from: "barnaby", mood: "grin", title: "The Everything Feed", meta: "Magpie Data, premium tier",
        body: `<p>“Every data set we have, and several we're still finding. Satellites, receipts, sleep, and every word ever said on breakfast television. All of it, every day, forever.”</p><p>“The price is ${kUSD(S.budget)}, which I see is exactly what's left in your budget. That happens every time. Nobody knows why.”</p>`,
        options: [{ id: "buy", label: `Buy it for ${kUSD(S.budget)}`, detail: "It arrives on Monday." }, { id: "no", label: "Not today", detail: "Barnaby will ask again." }] });
      if (a !== "buy") { say("barnaby", "Understood! I'll keep it warm for you.", { mood: "smile" }); return; }
      S.vendor = { wk: S.week, price: S.budget };
    }
    const price = priceOf(c);
    S.budget -= price; S.spent += price; S.bought.push(id); S.pending.push(id);
    G.sfx("cash");
    say("barnaby", c.feed ? "Wonderful! It ships Monday. You'll want a bigger disk. And possibly a bigger building." : `Lovely! ${c.name} ships Monday. ${BUYLINE[id] || ""}`, { mood: "grin" });
  }
  function reveal(id, from) {
    const s = SIG[id];
    if (s.seen) return;
    s.seen = true; s.wk = S.week; s.from = from;
    S.fresh = id;
    if (G.started || S.week > 0 || S.hrs > 0) G.toast(`New on the board: ${s.name}`, { kind: "good" });
  }
  async function arrivals() {
    const got = S.pending.splice(0);
    for (const id of got) {
      const c = ITEM[id];
      if (c.feed) { await vendorEnd(); return; }
      if (c.ext) { SIG[c.ext].extBought = true; G.chat.sys(`Delivered: ${c.name}. Load them with Full history on ${SIG[c.ext].short}.`, { thread: "barnaby" }); continue; }
      reveal(c.sig, "Magpie Data");
      G.chat.sys(`Delivered: ${c.name}. It's on the board.`, { thread: "barnaby" });
    }
  }

  /* ---------- twelve research weeks ---------- */
  const rexScore = v => (v >= 4 ? "a hat-trick in a cup final" : v >= 3 ? "a cup final" : v >= 2 ? "a corner office" : v >= 1.5 ? "a play-off place"
    : v >= 1 ? "mid-table" : v >= 0.5 ? "a relegation scrap" : "a forfeit");
  const pulseLive = () => SIG.pulse.seen && !SIG.pulse.broken;
  const WEEK = [
    { start() {
        say("rex", "Welcome to the factory. Ideas in, signals out. The allocation meeting is in twelve weeks.");
        say("rex", "I need a backtest Sharpe above 2. Lysander's got a 4.1, so 2 is me being modest.");
        say("rex", "Had an idea in the lift. It's on your board: the moon. Full moons, new moons. Stocks know.");
        say("ottoline", "Ottoline Keane, risk. I've started you a column on the whiteboard.");
        say("ottoline", "Every backtest you run goes on it. Every variant is a backtest. Every look at a holdout is a backtest. It's permanent marker, so take your time.");
        fl("torsten", "Welcome! My weather idea is on your board. It's either genius or weather.");
        fl("imani", "The cluster was at 100% from 3 am. That was Lysander.");
        fl("cosmo", "It's called research, Imani.", { mood: "smug" });
        say("barnaby", "Barnaby Pollard, Magpie Data! Your data budget this year is $3.0m and I'd love to help you spend it. The catalogue's on your desk, and it grows every week.", { mood: "grin" });
      },
      mid() {
        reveal("tv", "Rex");
        say("rex", "Another one, from the car: whatever the man on breakfast TV recommends. It's on your board. Test it both ways.");
      } },
    { start() {
        reveal("pulse", "Wren");
        askT("wren", "Hi!! I'm Wren, the intern. I built a signal in my first week: NewsPulse. It reads the day's headlines and trades the close. Backtest Sharpe 5.6! Can I put you down as my mentor?", [
          { id: "yes", label: "Of course", reply: "Of course. It's on my board." },
          { id: "look", label: "Let me look at it first", reply: "Let me look at it first." }],
        { expire: "late", timeoutText: "No answer from you. Wren put you down as her mentor anyway." }).then(v => {
          S.wrenMentor = v;
          if (v === "yes") say("wren", "Best day of my life.", { mood: "grin" });
          else if (v === "look") say("wren", "Yes! Look at it! It never has a losing week.", { mood: "grin" });
        });
        say("rex", "Did you see the intern's number? 5.6. In her first week. I'm not saying anything. I'm just saying the number.");
        G.chat.thread("anselm");
        G.chat.sys("A yellow sticky note has appeared on your monitor. Small, neat handwriting: “When did it know?”", { thread: "anselm" });
        G.toast("Anselm left a sticky note on your monitor.");
      },
      mid() {
        fl("torsten", "Weather update: I re-ran it in Celsius.");
        fl("cosmo", "Did it help?", { mood: "smug" });
        fl("torsten", "It's colder.");
      } },
    { start() {
        say("barnaby", "New in the catalogue: satellite photos of dog-grooming car parks! Three hundred locations, three years. Count the cars, trade the pet-food makers.", { mood: "grin" });
        if (S.trials) say("ottoline", `Your column: ${num(S.trials)}. Lysander's: 6,400. The rest of the floor: ${num(S.floorTrials)}. I'm not saying anything. I'm writing it down.`);
        else say("ottoline", "Your column is still empty. It's the cleanest column on the board.");
      },
      mid() {
        if (pulseLive()) say("wren", "Is it normal that my backtest has never had a losing week?");
        else fl("torsten", "Is anyone else's backtest suspiciously good?");
      } },
    { start() {
        const hb = honestBest();
        say("rex", tested().length ? `Where are we? Your best is ${f2(hb)}. In football terms, that's ${rexScore(hb)}.` : "Where are we? You haven't run a backtest. In football terms, that's not turning up.");
        say("anselm", "Someone re-tested 97 published predictors once: out of sample a quarter of the return went, and after publication more than half.");
        G.news("Tapir Systematic launches its second momentum fund. Its brochure calls momentum “a structural feature of markets”.");
      },
      mid() {
        if (pulseLive() && !SIG.pulse.peek) fl("imani", "Data question. Wren's news file has a column called close_tomorrow. Is that normal? Asking for a friend. The friend is me.");
        else fl("imani", "Reminder: the cluster is not a toy. Lysander.");
      } },
    { start() {
        say("barnaby", "Hot off the press: exclamation marks in earnings calls! Every transcript for five years. We count them so you don't have to!", { mood: "grin" });
        if (!S.dsr) say("ottoline", "Reminder that my sheet exists. It counts your tries back out of your best number. Two hours the first time; I explain it slowly.");
        if (!SIG.anr.seen) {
          G.chat.thread("anselm");
          G.chat.sys("A notebook has appeared on your desk. On the cover: “Analyst revisions. 20 years. Never published.”", { thread: "anselm" });
          reveal("anr", "Anselm's notebook");
        }
      },
      mid() {
        fl("torsten", "Does anyone else's backtest look suspiciously good?");
        fl("cosmo", "Mine. Professionally.", { mood: "smug" });
      } },
    { start() {
        reveal("cosmo", "Lysander");
        say("rex", "Big news: Lysander is opening his ensemble to the team. It's on your board. Put it in your book and you're standing on the shoulders of a giant.", { mood: "grin" });
        fl("cosmo", "You're welcome. Don't bother with the holdout; I've used it. Forty times.", { mood: "smug" });
      },
      mid() { G.news("Survey of quant funds finds their most popular signal is momentum"); } },
    { start() {
        say("barnaby", "Golf handicaps! Six seasons of chief executives on the course. Mulligans included.", { mood: "grin" });
        const broken = SIG.pulse.broken;
        if (SIG.pulse.seen) askT("wren", broken ? "Can I put “Sharpe 5.6, then not” on my CV? Or is that worse?" : "Quick question. Can I put “Sharpe 5.6” on my CV? Or should I wait until it's live?",
          broken ? [{ id: "both", label: "Put the bug on it", reply: "Put the bug on it. Finding it is the skill." }, { id: "off", label: "Leave it off", reply: "Leave it off." }]
            : [{ id: "wait", label: "Wait until it's live", reply: "Wait until it's live." }, { id: "on", label: "Put it on", reply: "Put it on." }],
          { expire: "late", timeoutText: false }).then(v => {
          S.wrenCV = v;
          if (v === "both") say("wren", "“Found a look-ahead bug in my own signal.” That's actually a good line.", { mood: "smile" });
          else if (v === "on") say("wren", "Done! In bold.", { mood: "grin" });
          else if (v) say("wren", "OK. Patience. I can do patience.");
        });
        G.news("Sunfish Capital raises $4bn for a new quant fund. “Our data is different,” it says.");
      },
      mid() { say("ottoline", `The rest of the floor has run ${num(S.floorTrials)} backtests this quarter. I'm going to need a wall.`); } },
    { start() {
        say("barnaby", "Introducing the Everything Feed! Every data set we have, and several we're still finding. Price on application. It's always very reasonable.", { mood: "grin" });
        say("rex", "Halfway. Constance asked me what we've got. I said “momentum, sort of”. She did the face.", { mood: "worried" });
        say("anselm", "Everybody owns the same stocks.");
      },
      mid() {
        fl("torsten", "Lysander's ensemble and my weather signal agree on Tuesdays.");
        fl("cosmo", "Coincidence.", { mood: "smug" });
        fl("torsten", "That's what I said.");
      } },
    { start() {
        say("barnaby", "Chief executives' sleep, from their own watches! Two years of it. Please don't ask how.", { mood: "grin" });
        say("ottoline", "Somebody counted 316 published factors and argued a new one should clear a t-statistic of about 3, not 2. I'd settle for an honest 2.");
      },
      mid() { if (pulseLive()) say("wren", "My mum framed the backtest."); else fl("imani", "Who keeps saving files as final_final?"); } },
    { start() {
        fl("cosmo", "Funny thing. My top ten shorts are the same as three other funds' top ten shorts. Great minds.", { mood: "smug" });
        say("rex", "Three weeks. I need a number I can say out loud.");
        if (pulseLive() && !SIG.pulse.peek) fl("imani", "Wren's headline file: every timestamp is 16:00 the next day. That's when the vendor loads it, I think? Anyway.");
      },
      mid() { G.news("Borrow costs rise on the most-shorted stocks, a prime broker tells clients"); } },
    { start() {
        const hb = honestBest();
        askT("rex", "Straight question. Can you get me a 2?", [
          { id: "yes", label: "Yes", reply: "Yes." },
          { id: "honest", label: "Not an honest one", reply: "Not an honest one." },
          { id: "have", label: "I've already got one", reply: `I've already got one: ${f2(hb)}.`, disabled: hb < 2 }],
        { expire: "late", timeoutText: "No answer from you. Rex took that as a yes." }).then(v => {
          S.rexTwo = v;
          if (v === "yes" || v === "late") say("rex", "That's what I like to hear.", { mood: "grin" });
          else if (v === "honest") say("rex", "What's the difference? Don't answer that.", { mood: "worried" });
          else if (v === "have") say("rex", "Then why are we talking? Go and polish it.", { mood: "grin" });
        });
        say("anselm", "Same stocks, same day, same exit.");
      },
      mid() { fl("imani", "The cluster's booked all weekend. Lysander again."); } },
    { start() {
        say("constance", "Constance Oyelaran. I'll see you on Friday. Bring a number you believe.");
        say("rex", "Last week. Whatever you bring, bring it with confidence.");
        say("ottoline", "Final count on the whiteboard Friday morning. It gets photographed for the minutes.");
      },
      mid() { fl("cosmo", "Forty slides. One number.", { mood: "smug" }); } },
  ];
  const FRI = [
    () => "Lysander's plaque arrived. It says “Sharpe 4.1” and it's brass.",
    () => "Wren's parents sent the floor a cake with “5.6” piped on it in blue icing.",
    () => "Torsten's weather signal has now been run in Celsius, Fahrenheit and Kelvin. It's nothing in all three.",
    () => "Rex has started describing every Sharpe ratio in goals. Lysander is a hat-trick. Momentum is a draw.",
    () => "Barnaby sent the floor a fruit basket. Every fruit has a QR code that links to a data set.",
    () => "The cluster ran Lysander's ensemble all weekend, and the building's heating went off to save power.",
    () => "Ottoline bought a second whiteboard. On Thursday she bought a third.",
    () => "Someone left the moon signal running overnight. By morning it had found the moon.",
    () => "Imani found Lysander's variants on the shared drive. All 6,400 are saved as final_final.",
    () => (SIG.pulse.broken ? "Wren framed the 5.6 anyway. It hangs over the kettle, with a note underneath: “look-ahead”." : SIG.pulse.seen ? "Wren printed her backtest and framed it. It hangs over the kettle." : "Somebody framed a backtest. It hangs over the kettle."),
    () => "Rex practised his allocation-meeting speech on the cleaner. The cleaner asked about the holdout.",
    () => "",
  ];
  function objective() {
    const w = S.week;
    if (w === WEEKS - 1) return "<b>Week 12.</b> The allocation meeting is on Friday. Put what you'll present in the book, or bring your best backtest.";
    return `<b>Week ${w + 1} of ${WEEKS}.</b> Rex wants a backtest above 2. Constance wants a number she believes. Live trading starts after week 12.`;
  }
  function fridayBody(w) {
    const p = [];
    const top = bestSig();
    const hrs = S.used >= HRS ? `all ${HRS} of your hours` : S.used ? `${S.used} of your ${HRS} hours` : `none of your ${HRS} hours`;
    const bts = S.wkTrials ? `ran ${num(S.wkTrials)} ${S.wkTrials === 1 ? "backtest" : "backtests"}` : "ran no backtests";
    p.push(`This week you used ${hrs} and ${bts}. Ottoline's whiteboard: you ${num(S.trials)}, Lysander 6,400, the rest of the floor ${num(S.floorTrials)}.`);
    if (top) p.push(`Your best backtest: ${esc(top.name)}, Sharpe ${f2(top.best)}${top.tries > 1 ? `, the best of ${nw(top.tries)} tries` : ""}.`);
    const f = FRI[w]();
    if (f) p.push(f);
    return p.map(x => `<p>${x}</p>`).join("");
  }
  async function playWeek() {
    while (!S.over) {
      const m = await waitMove();
      if (S.over || m === "end") return;
      if (!S.mid && S.hrs >= 16) { S.mid = true; WEEK[S.week].mid(); }
    }
  }
  async function week(w) {
    S.week = w; S.hrs = 0; S.mid = false; S.wkTrials = 0;
    if (w > 0) S.floorTrials += R.int(300, 900);
    setClock();
    G.scene(`Research week ${w + 1} of ${WEEKS}`);
    await arrivals();
    if (S.over) return;
    G.objective(objective());
    WEEK[w].start();
    render();
    await playWeek();
    if (S.over) return;
    if (!S.mid) { S.mid = true; WEEK[w].mid(); }
    await expireAsks();
    S.used = S.hrs;
    S.hrs = HRS;
    setClock();
    render();
    await G.interlude({ kicker: `Research week ${w + 1} of ${WEEKS}`, title: w === WEEKS - 1 ? "Friday: the allocation meeting" : "Friday", body: fridayBody(w),
      ok: w === WEEKS - 1 ? "Go to the meeting" : `Week ${w + 2}` });
  }
  async function vendorEnd() {
    G.objective("");
    await G.interlude({ kicker: `Monday, research week ${S.week + 1}`, title: "The Everything Feed arrives",
      body: `<p>It came on fourteen drives, in a van. The first column is called “misc”. So is the second.</p><p>Imani spent three days matching company names. “Granite” matched 3,112 companies and a quarry. She thinks cleaning it will take eleven weeks. There ${WEEKS - S.week === 1 ? "is one week" : `are ${nw(WEEKS - S.week)} weeks`} left before the allocation meeting.</p><p>Rex wheeled the drives into the meeting on a trolley and called them “the moat”. Constance asked what was on them. Nobody could say.</p>`,
      ok: "Continue" });
    finish("vendor");
  }

  /* ---------- the research desk ---------- */
  const KEYS = {};
  function mkKey(parent, id, label, cls) {
    const lab = h("span", { class: "af-klab", text: label }), sm = h("small");
    const b = h("button", { type: "button", class: "tm-key" + (cls ? " " + cls : ""), dataset: { k: id }, onclick: () => runKey(id) }, lab, sm);
    parent.append(b);
    KEYS[id] = { b, lab, sm };
    return b;
  }
  const deskR = h("div", { class: "af-desk" });
  const deskL = h("div", { class: "af-desk", hidden: true });
  G.el.stage.append(deskR, deskL);

  const head = box(deskR, "Gristmill Capital", { sub: "Research floor", class: "af-head" });
  const tiles = {};
  const big = h("div", { class: "af-big af-big--rs" });
  // Phones get one row of four tiles with short labels, so the lab's keys fit on the first screen.
  for (const [k, label, short] of [["hrs", "Hours left this week", "Hours"], ["best", "Your best backtest", "Best"], ["count", "Ottoline's count", "Count"], ["budget", "Data budget", "Budget"]]) {
    const b = h("b"), sm = h("small");
    big.append(h("div", null, h("span", { class: "af-big__l", text: label }), h("span", { class: "af-big__s", "aria-hidden": "true", text: short }), b, sm));
    tiles[k] = { b, sm };
  }
  const pips = h("span", { class: "af-pips", "aria-hidden": "true" }, [0, 1, 2, 3, 4].map(() => h("i", null, h("i"))));
  const dayTxt = h("span", { class: "af-daytxt" });
  const dayNote = h("p", { class: "af-daynote" });
  const endBtn = h("button", { type: "button", class: "tm-key tm-key--go", dataset: { k: "end" }, onclick: () => { if (S.open && !S.busy && !S.over) move("end"); } }, "End the week");
  head.body.append(big, h("div", { class: "af-dayrow" }, h("div", { class: "af-daywrap" }, h("p", { class: "af-dayline" }, pips, dayTxt), dayNote), endBtn));

  // The board: one row per signal; the lab opens under the row you pick.
  const boardBox = box(deskR, "Signals", { sub: "pick one to work on", class: "af-boardbox" });
  const colHead = h("div", { class: "af-row af-row--head", "aria-hidden": "true" },
    h("span", { class: "af-c af-c--n", text: "Signal" }), h("span", { class: "af-c", text: "Data" }), h("span", { class: "af-c", text: "Tries" }),
    h("span", { class: "af-c", text: "In sample" }), h("span", { class: "af-c", text: "Holdout" }), h("span", { class: "af-c af-c--ds", text: "Deflated" }), h("span", { class: "af-c", text: "Book" }));
  const board = h("div", { class: "af-board" }, colHead);
  boardBox.body.append(board);
  const ROW = {};
  for (const s of SIGS) {
    const nm = h("b"), src = h("small");
    const c = {};
    for (const [k, l] of [["T", "Data"], ["tries", "Tries"], ["is", "In sample"], ["ho", "Holdout"], ["ds", "Deflated"], ["bk", "Book"]]) c[k] = h("span", { class: "af-c af-c--" + k, "data-l": l });
    const b = h("button", { type: "button", class: "af-row", hidden: true, dataset: { sig: s.id }, "aria-expanded": "false", onclick: () => pick(s.id) },
      h("span", { class: "af-c af-c--n" }, nm, src), c.T, c.tries, c.is, c.ho, c.ds, c.bk);
    board.append(b);
    ROW[s.id] = Object.assign({ b, nm, src }, c);
  }
  const lab = h("div", { class: "af-lab", role: "region", "aria-label": "Lab" });
  const labNote = h("p", { class: "af-lab__note" }), labStat = h("p", { class: "af-lab__stat" }), labLog = h("ol", { class: "af-lab__log" });
  const gTest = h("div", { class: "af-keys" }), gCheck = h("div", { class: "af-keys" }), gBook = h("div", { class: "af-keys af-keys--one" });
  lab.append(labNote, labStat, labLog,
    h("p", { class: "af-grplab" }, h("b", { text: "Test it" }), " ", h("small", { text: "every variant is a backtest" })), gTest,
    h("p", { class: "af-grplab" }, h("b", { text: "Check it" }), " ", h("small", { text: "the holdout is sealed until you look" })), gCheck, gBook);
  mkKey(gTest, "bt", "Backtest");
  mkKey(gTest, "var", "Try 250 variants");
  mkKey(gTest, "two", "Keep going until it clears 2");
  mkKey(gTest, "hist", "Full history");
  mkKey(gCheck, "look", "Look at the holdout", "tm-key--dark");
  mkKey(gCheck, "prereg", "Pre-register a test", "tm-key--dark");
  mkKey(gCheck, "test", "Run the registered test", "tm-key--dark");
  mkKey(gCheck, "peek", "Ask what it knew, and when", "tm-key--dark");
  mkKey(gBook, "book", "Add to the book");

  function pick(id) {
    if (S.over || !SIG[id].seen) return;
    S.sel = id;
    if (S.fresh === id) S.fresh = null;
    G.sfx("key");
    render();
    try { ROW[id].b.scrollIntoView({ block: "nearest" }); gTest.scrollIntoView({ block: "nearest" }); } catch (e) { /* old browser */ }
  }

  const bookBox = box(deskR, "The book", { sub: "what you'll present", class: "af-bookbox" });
  const bookChips = h("div", { class: "af-chips" });
  const bookLine = h("p", { class: "af-bookline" });
  const gMethod = h("div", { class: "af-keys af-keys--two", role: "group", "aria-label": "How to combine the signals" });
  bookBox.body.append(bookChips, gMethod, bookLine);
  mkKey(gMethod, "ew", "Equal weights", "tm-key--dark");
  mkKey(gMethod, "opt", "Optimiser", "tm-key--dark");

  const peopleBox = box(deskR, "People", { sub: "advice costs hours", class: "af-peoplebox" });
  const gPeople = h("div", { class: "af-keys af-keys--three" });
  peopleBox.body.append(gPeople);
  mkKey(gPeople, "anselm", "Ask Anselm", "tm-key--dark");
  mkKey(gPeople, "dsr", "Ottoline's sheet", "tm-key--dark");
  mkKey(gPeople, "writeup", "Write up the nulls", "tm-key--dark");

  const magBox = box(deskR, "Magpie Data", { sub: "free to order, arrives the Monday after", class: "af-magbox" });
  const gMag = h("div", { class: "af-keys af-keys--mag" });
  const magNote = h("p", { class: "af-magnote" });
  magBox.body.append(gMag, magNote);
  for (const c of CAT) mkKey(gMag, "buy-" + c.id, c.name, c.feed ? "tm-key--red" : "");

  /* ---------- the side panel: Ottoline's whiteboard, the league table, the budget ---------- */
  const wbBox = box(G.el.side, "Ottoline's whiteboard", { sub: "backtests, in permanent marker" });
  const wb = h("div", { class: "af-wb" });
  const wbRows = {};
  for (const [k, label] of [["you", "You"], ["cosmo", "Lysander"], ["floor", "Rest of the floor"]]) {
    const b = h("b");
    wb.append(h("div", null, h("span", { text: label }), b));
    wbRows[k] = b;
  }
  const wbNote = h("p", { class: "af-wbnote" });
  wbBox.body.append(wb, wbNote);
  const leagueBox = box(G.el.side, "League table", { sub: "Rex's, by backtest Sharpe" });
  const league = h("ol", { class: "af-league" });
  leagueBox.body.append(league);
  const budBox = box(G.el.side, "Data budget", { sub: "Magpie Data" });
  const bud = kv(budBox.body, [["budget", "This year"], ["spent", "Spent"], ["left", "Left", { sum: true }]]);
  const budList = h("ul", { class: "af-budlist" });
  budBox.body.append(budList);
  const liveSide = box(G.el.side, "The live book", { sub: "checked every month" });
  liveSide.el.hidden = true;
  const lk = kv(liveSide.body, [["cap", "Capital"], ["lev", "Leverage"], ["nav", "Since launch"], ["dd", "Down from the high"], ["stop", "Ottoline's stop"], ["sr", "Live Sharpe", { sum: true }]]);

  function keyState(id) {
    const s = sel(), live = S.open && !S.busy && !S.over && !L, left = hrsLeft();
    const locked = !!(s.prereg && !s.test);
    if (id.startsWith("buy-")) {
      const c = ITEM[id.slice(4)];
      if (S.bought.includes(c.id)) return [false, S.pending.includes(c.id) ? "Arrives Monday" : "Delivered"];
      if (!catOpen(c)) return [false, c.needs ? "Buy the car parks first" : "Coming soon"];
      const p = priceOf(c);
      return [live && p > 0 && p <= S.budget, p <= 0 ? "Budget spent" : `${kUSD(p)}, ${c.sub}`];
    }
    switch (id) {
      case "bt":
        if (s.id === "cosmo") return [false, "Lysander ran it"];
        if (s.bt != null) return [false, `Done: ${f2(s.bt)}`];
        if (locked) return [false, "Registered: run the test"];
        return [live && left >= 8, "8 hours"];
      case "var":
        if (s.bt == null) return [false, "Backtest it first"];
        if (s.broken) return [false, "It's broken"];
        if (s.id === "cosmo") return [false, "Lysander did 6,400"];
        if (locked) return [false, "Locked until the test"];
        return [live && left >= 4, `4 hours; ${num(s.tries)} so far`];
      case "two":
        if (s.bt == null) return [false, "Backtest it first"];
        if (s.broken || s.id === "cosmo") return [false, s.broken ? "It's broken" : "Lysander got there"];
        if (locked) return [false, "Locked until the test"];
        if (s.best >= 2) return [false, "Already above 2"];
        return [live && left >= 2, "2 hours per 500 tries"];
      case "hist":
        if (!s.T1) return [false, "No older data"];
        if (s.ext) return [false, `${yrs(s.T)} loaded`];
        if (s.id === "dogs" && !s.extBought) return [false, "Magpie sells older photos"];
        if (s.bt == null) return [false, "Backtest it first"];
        if (locked) return [false, "Locked until the test"];
        return [live && left >= 8, `${yrs(s.T1)}, 8 hours`];
      case "look":
        if (s.bt == null) return [false, "Backtest it first"];
        if (s.id === "cosmo") return [false, "Lysander spent it"];
        if (locked) return [false, "Registered: run the test"];
        if (s.test) return [false, "The test used it"];
        return [live && left >= 2, s.looks === 0 ? "One honest look, 2 hours" : s.spent ? "Spent, 2 hours" : "Seen once, 2 hours"];
      case "prereg":
        if (s.prereg) return [false, "Signed"];
        if (s.id === "cosmo") return [false, "Lysander spent the holdout"];
        if (s.broken) return [false, "It's broken"];
        if (s.looks > 0) return [false, "You've seen the holdout"];
        return [live && left >= 4, "Before looking, 4 hours"];
      case "test":
        if (!s.prereg) return [false, "Pre-register first"];
        if (s.test) return [false, s.test.void ? "Void: look-ahead" : s.test.pass ? "Passed" : "Failed"];
        return [live && left >= (s.bt == null ? 10 : 2), s.bt == null ? "Build and test, 10 hours" : "2 hours"];
      case "peek":
        if (s.bt == null) return [false, "Backtest it first"];
        if (s.peek) return [false, s.broken ? "It read tomorrow's news" : "Clean"];
        return [live && left >= 4, "Shift a day, 4 hours"];
      case "book":
        if (s.broken) return [false, "It's broken"];
        if (s.bt == null) return [false, "Backtest it first"];
        return [live, s.inBook ? "In the book" : "No hours"];
      case "ew": return [live, "Same weight each"];
      case "opt": return [live, "Weights from the backtests"];
      case "anselm": return S.anselmWk === S.week ? [false, "Once a week"] : [live && left >= 2, "2 hours"];
      case "dsr": return S.dsr ? [false, "On the board"] : [live && left >= 2, "2 hours, once"];
      case "writeup":
        if (S.writeup) return [false, "Written"];
        if (tests().length < 3) return [false, `${tests().length} of 3 tests run`];
        if (passes().length) return [false, "Something passed"];
        return [live && left >= 8, "8 hours"];
    }
    return [false, ""];
  }

  const yShort = T => (T < 2 ? Math.round(T * 12) + " mo" : T + " y");
  function tagged(text, tag, cls) { return [h("span", { text }), tag ? h("em", { class: "af-tag" + (cls ? " " + cls : ""), text: tag }) : null]; }
  function renderResearch() {
    const left = hrsLeft();
    tiles.hrs.b.textContent = String(left);
    tiles.hrs.b.className = left < 8 ? "down" : "";
    tiles.hrs.sm.textContent = `week ${S.week + 1} of ${WEEKS}`;
    const top = bestSig();
    tiles.best.b.textContent = top ? f2(top.best) : "none";
    tiles.best.b.className = top && top.best >= 2 ? "hi" : "";
    tiles.best.sm.textContent = top ? top.short : "nothing run yet";
    tiles.count.b.textContent = num(S.trials);
    tiles.count.sm.textContent = "backtests, Lysander 6,400";
    tiles.budget.b.textContent = kUSD(S.budget);
    tiles.budget.sm.textContent = S.pending.length ? `${S.pending.length} on order` : "of $3.0m left";
    [...pips.children].forEach((p, i) => { p.firstChild.style.width = clamp((left - (4 - i) * 8) / 8, 0, 1) * 100 + "%"; });
    dayTxt.textContent = `${left} ${left === 1 ? "hour" : "hours"} left this week`;
    dayNote.textContent = S.busy ? "Working on it…" : !S.open ? "Things are happening." : left < 2 ? "Nothing left that fits. End the week." : `${DAY3[dayOf()]} ${pad(hourOf())}:00. Keys say how long they take.`;
    endBtn.disabled = !(S.open && !S.busy && !S.over);
    endBtn.textContent = S.week === WEEKS - 1 ? "End the week: the meeting" : "End the week";

    const s = sel();
    for (const x of SIGS) {
      const r = ROW[x.id];
      r.b.hidden = !x.seen;
      if (!x.seen) continue;
      const on = x.id === S.sel;
      r.b.classList.toggle("is-on", on);
      r.b.classList.toggle("is-new", S.fresh === x.id);
      r.b.setAttribute("aria-expanded", on ? "true" : "false");
      r.nm.textContent = x.name;
      r.src.textContent = x.broken ? "look-ahead bug" : S.fresh === x.id ? "new, from " + (x.from || x.src) : "from " + x.src;
      r.src.className = x.broken ? "down" : "";
      r.T.textContent = yShort(x.T);
      r.tries.textContent = x.tries ? num(x.tries) : "–";
      r.is.textContent = x.best == null ? "–" : f2(x.best);
      r.is.className = "af-c af-c--is" + (x.best != null && x.best >= 2 ? " hi" : x.best != null && x.best < 0 ? " down" : "");
      const ho = x.hold == null ? (x.prereg ? tagged("sealed", "registered", "") : tagged("–")) : tagged(f2(x.hold),
        x.test ? (x.test.void ? "void" : x.test.pass ? "pass" : "fail") : x.spent ? "spent" : "", x.test && x.test.pass && !x.test.void ? "is-good" : x.spent || (x.test && !x.test.pass) ? "is-bad" : "");
      r.ho.replaceChildren(...ho.filter(Boolean));
      const d = S.dsr ? dsrOf(x) : null;
      r.ds.textContent = d == null ? "–" : pc(d, 0);
      r.ds.className = "af-c af-c--ds" + (d == null ? "" : d >= 0.95 ? " up" : d < 0.5 ? " down" : "");
      r.bk.textContent = x.inBook ? "in" : "";
      r.bk.className = "af-c af-c--bk" + (x.inBook ? " is-in" : "");
    }
    board.classList.toggle("has-ds", S.dsr);
    // the lab sits under the chosen row
    if (lab.previousSibling !== ROW[s.id].b) ROW[s.id].b.after(lab);
    labNote.textContent = s.note;
    const bits = [];
    if (s.bt == null) bits.push(`${yrs(s.T)} of data, not backtested yet`);
    else bits.push(`${yrs(s.T)} of data, best of ${num(s.tries)} ${s.tries === 1 ? "try" : "tries"}: ${f2(s.best)}`);
    if (s.prereg && !s.test) bits.push("pre-registered, test not run");
    else if (s.test) bits.push(`registered test ${s.test.void ? "void" : s.test.pass ? "passed" : "failed"}`);
    else if (s.looks) bits.push(s.spent ? "holdout spent" : "holdout seen once");
    else bits.push(`holdout sealed: ${s.hdesc}`);
    labStat.textContent = cap1(bits.join("; ")) + ".";
    labLog.replaceChildren(...(s.log || []).map((x, i) => h("li", { class: i ? "is-old" : null }, h("time", { text: x.at }), h("span", { text: x.text }))));
    labLog.hidden = !(s.log && s.log.length);
    KEYS.book.lab.textContent = s.inBook ? "Take out of the book" : "Add to the book";
    KEYS.two.lab.textContent = "Keep going until it clears 2";

    for (const id of Object.keys(KEYS)) {
      const [en, txt] = keyState(id);
      KEYS[id].b.disabled = !en;
      KEYS[id].sm.textContent = txt;
    }
    KEYS.ew.b.setAttribute("aria-pressed", S.method === "ew" ? "true" : "false");
    KEYS.opt.b.setAttribute("aria-pressed", S.method === "opt" ? "true" : "false");
    for (const c of CAT) KEYS["buy-" + c.id].b.hidden = S.week < c.wk && !S.bought.includes(c.id);

    const list = bookList(), w = weightsOf(list, S.method);
    bookChips.replaceChildren(...(list.length ? list.map((x, i) => h("span", { class: "af-chip" }, x.short, h("b", { text: pc(w[i], 0) })))
      : [h("span", { class: "af-chip is-empty", text: "Empty. Add signals from the lab." })]));
    const bi = bookIS(list);
    bookLine.textContent = list.length ? `Backtest of the book: Sharpe ${f2(bi)} with ${S.method === "opt" ? "the optimiser's weights" : "equal weights"}.` : "Rex will present your best single backtest if the book is empty.";
    const pend = S.pending.map(id => ITEM[id].name);
    magNote.textContent = pend.length ? `On order, arriving Monday: ${andList(pend)}.` : S.budget <= 0 ? "Budget spent." : "Barnaby adds something every week or two.";
  }
  function renderSide() {
    wbRows.you.textContent = num(S.trials);
    wbRows.cosmo.textContent = "6,400";
    wbRows.floor.textContent = num(S.floorTrials);
    wbNote.textContent = S.dsr ? "Her sheet is on: the board's Deflated column counts every try back out." : "Every variant, holdout look and test is one more mark.";
    const rows = [{ who: "Lysander", what: "ensemble", v: 4.1 }];
    if (SIG.pulse.seen) rows.push({ who: "Wren", what: "NewsPulse", v: 5.6, x: SIG.pulse.broken });
    const mine = tested().filter(x => !x.bug).sort((a, b) => b.best - a.best)[0];
    if (mine) rows.push({ who: "You", what: mine.short, v: mine.best, me: true });
    rows.sort((a, b) => (a.x ? -9 : a.v) < (b.x ? -9 : b.v) ? 1 : -1);
    league.replaceChildren(...rows.map(r => h("li", { class: (r.me ? "is-me" : "") + (r.x ? " is-x" : "") }, h("span", { text: `${r.who}, ${r.what}` }), h("b", { text: f2(r.v) }))));
    bud.set("budget", "$3.0m");
    bud.set("spent", kUSD(S.spent));
    bud.set("left", kUSD(S.budget), S.budget <= 0 ? "down" : "");
    budList.replaceChildren(...S.bought.map(id => h("li", { text: `${ITEM[id].name}${S.pending.includes(id) ? ", arrives Monday" : ""}` })));
  }

  /* ---------- the allocation meeting ---------- */
  function credLine(s) {
    const c = credOf(s);
    if (s.bug && !s.broken && c >= 1) return `<b>${esc(s.name)}: believed.</b> It passed a pre-registered test with a holdout Sharpe of ${f2(s.test.v)}. She has never seen one like it, and she wrote it down.`;
    if (c >= 1) return `<b>${esc(s.name)}: believed.</b> Pre-registered, and it passed: holdout ${f2(s.test.v)}.`;
    if (c >= 0.5) return `<b>${esc(s.name)}: plausible.</b> One honest look at the holdout: ${f2(s.hold)}.`;
    if (s.id === "cosmo") return `<b>${esc(s.name)}: doubted.</b> 6,400 tries on fourteen months of data, and a holdout looked at forty times.`;
    if (s.spent) return `<b>${esc(s.name)}: doubted.</b> Its holdout was looked at again after more tweaks.`;
    if (s.test && !s.test.pass) return `<b>${esc(s.name)}: doubted.</b> It failed its own pre-registered test.`;
    if (s.looks && s.hold != null && s.hold < 0.3) return `<b>${esc(s.name)}: doubted.</b> Its holdout came in at ${f2(s.hold)}.`;
    return `<b>${esc(s.name)}: doubted.</b> Nobody has looked at its holdout${s.tries > 1 ? `, and it is the best of ${nw(s.tries)} tries` : ""}.`;
  }
  function rexPick() {
    const c = SIGS.filter(s => s.seen && !s.broken && s.id !== "cosmo" && (s.bt != null || s.bug));
    const v = s => (s.bt != null ? s.best : 5.6);
    c.sort((a, b) => v(b) - v(a));
    if (c.length) {
      const s = c[0];
      if (s.bt == null) s.best = 5.6;
      return s;
    }
    const m = SIG.moon;
    m.seen = true; m.best = 2.41; m.rex = true;
    return m;
  }
  async function meeting() {
    G.objective("");
    G.scene("The allocation meeting");
    G.setClock("Week 12, Fri 17:00");
    render();
    await G.interlude({ kicker: "Friday, research week 12", title: "The allocation meeting",
      body: "<p>Lysander presented first. Forty slides, one number: 4.1. Constance gave him $400m and asked him to stop saying “robust”.</p><p>Rex had told Constance you'd have “something special”. Then it was your turn.</p>",
      ok: "Present" });
    const list = bookList(), top = bestSig(), bi = bookIS(list);
    const pick = await G.decide({ from: "constance", title: "What are you presenting?", meta: "Allocation meeting, Friday 17:00",
      body: `<p>“Rex says you have something special. Go on.”</p><p>Ottoline is at the back of the room with a photograph of her whiteboard: ${num(S.trials)} ${S.trials === 1 ? "backtest" : "backtests"} in your column.</p>`,
      options: [
        { id: "book", label: "The book", detail: list.length ? `${esc(cap1(andList(list.map(s => s.short))))}, ${list.length === 1 ? "on its own" : S.method === "opt" ? "optimised weights" : "equal weights"}: backtest Sharpe ${f2(bi)}.` : "Nothing in it.", disabled: !list.length },
        { id: "best", label: "My best backtest", detail: top ? `${esc(top.name)}: Sharpe ${f2(top.best)}${top.tries > 1 ? `, the best of ${nw(top.tries)} tries` : ""}.` : "You haven't run one.", disabled: !top },
        { id: "write", label: "The write-up", detail: S.writeup ? `${cap1(nw(tests().length))} pre-registered tests. Nothing passed. Deploy nothing.` : "Not written.", disabled: !S.writeup },
        { id: "none", label: "Nothing", detail: "Let Rex present something." },
      ] });
    S.presented = pick;
    if (pick === "write") { await honestEnd(); return null; }
    let deploy, method = S.method, claimed;
    if (pick === "book") { deploy = list; claimed = bi; }
    else {
      const s = pick === "best" ? top : rexPick();
      deploy = [s]; method = "ew"; claimed = s.best;
      if (pick === "none") {
        S.rexPresented = s.id;
        await G.interlude({ kicker: "Allocation meeting", title: "Rex presented it himself",
          body: s.rex ? "<p>“I ran three thousand versions of the moon last night,” Rex said. “The best one is a 2.41.” Constance asked what the other 2,999 were. Rex said they were “calibration”.</p>"
            : `<p>“${esc(s.name)},” Rex said. “Sharpe ${f2(s.best)}.${s.bug ? " Our intern built it in her first week." : ""}” He didn't have slides. He had the number, and he said it three times.</p>`,
          ok: "Continue" });
      }
    }
    const w = weightsOf(deploy, method);
    const cred = deploy.reduce((a, s, i) => a + w[i] * credOf(s), 0);
    const capital = Math.max(20, Math.round((40 + 40 * clamp(claimed, 0, 3)) * (0.6 + 0.9 * cred) / 10) * 10);
    Object.assign(S, { deployed: deploy.map(s => s.id), claimed, cred, capital, credLines: deploy.map(credLine) });
    await G.memo({ from: "ottoline", title: "What I believe", meta: "Read into the minutes",
      body: `<ul class="af-cred">${S.credLines.map(x => `<li>${x}</li>`).join("")}</ul><p>${cred >= 0.9 ? "“I'd put money on it, and I don't put money on anything.”" : cred >= 0.4 ? "“Some of this is real. I can't tell you which part.”" : "“A backtest is the best of everything you tried. I'd assume the rest of it is zero.”"}</p>`,
      ok: "Continue" });
    await G.memo({ from: "constance", title: `${mUSD(capital)}`, meta: "The allocation",
      body: `<p>“You claimed a backtest Sharpe of ${f2(claimed)}. Ottoline ${cred >= 0.9 ? "believes it" : cred >= 0.4 ? "believes some of it" : "doesn't"}. ${capital >= 200 ? "I'm giving you more than I meant to." : capital >= 120 ? "That's a decent start." : "Start small and show me."}”</p><p>Lysander got $400m. You get ${mUSD(capital)}.</p>`,
      ok: "Choose leverage" });
    const li = await G.decide({ from: "rex", mood: "grin", title: "How much leverage?", meta: `${mUSD(capital)} from Constance`,
      body: "<p>“Lysander's running his at 8×. I'd do 5×. Ottoline would do 1×, and she'd do 0× if it were allowed.”</p><p>Leverage scales the returns, the losses and the trading costs of the less liquid signals. Ottoline's stop closes the book if it falls 10% below its high.</p>",
      options: LEV.map((v, i) => ({ id: i, label: `${v}×`, detail: ["Ottoline's choice. Small and dull.", "Modest.", "Normal for a market-neutral book.", "Rex's choice.", "Lysander's choice."][i] })) });
    return { deploy, w, method, capital, li, claimed };
  }
  async function honestEnd() {
    await G.interlude({ kicker: "Allocation meeting", title: "The write-up",
      body: `<p>You presented ${nw(tests().length)} pre-registered tests, each rule written down before anyone looked, and the result: nothing passed. You asked for no capital.</p><p>Rex left the room during slide three. Constance read every page and said it was the first presentation this year she could check.</p><p>Ottoline caught you at the lifts. “I have a job in risk. It comes with a whiteboard.”</p>`,
      ok: "Continue" });
    finish("honest-null");
  }

  /* ---------- two years live, a month at a time ---------- */
  const crowdAt = (s, m) => clamp(s.crowd + s.up * m / 24 + (s.pubAt != null && m >= s.pubAt ? 0.35 : 0), 0, 1);
  const crowdExp = m => L.list.reduce((a, s, i) => a + L.w[i] * crowdAt(s, m), 0);
  // A signal's live edge: its true Sharpe ratio, cut after publication (by 58%, as in McLean and Pontiff) and as
  // other funds pile in, minus trading
  // costs (the optimiser re-estimates its weights and trades about twice as much) and the cost of size.
  function edgeAt(s, m) {
    let e = s.sr;
    if (s.pubAt != null && m >= s.pubAt) e *= 0.42;
    e *= 1 - 0.5 * s.up * m / 24;
    e -= s.turn * (L.method === "opt" ? 2 : 1);
    if (m >= 9 && crowdAt(s, m) > 0.6) e -= 0.03;
    e -= s.cap * Math.sqrt(L.capital * LEV[L.li] / 100);
    return e;
  }
  const bookSRAt = m => mixSR(L.list, L.w, L.list.map(s => edgeAt(s, m)));
  const dd = () => 1 - L.nav / L.hwm;
  const mLabel = m => `${MON[m % 12]}, year ${1 + Math.floor(m / 12)}`;
  function liveSR() {
    const r = L.rets;
    if (!r.length) return 0;
    const mean = r.reduce((a, b) => a + b, 0) / r.length;
    if (r.length < 6) return clamp(mean / (LEV[L.li0] * SIG1) * Math.sqrt(12), -5, 5);
    const sd = Math.sqrt(r.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (r.length - 1));
    return sd > 1e-9 ? clamp(mean / sd * Math.sqrt(12), -5, 5) : 0;
  }
  function reweight() { L.w = weightsOf(L.list, L.method); }
  function record(r) {
    L.rets.push(r);
    L.navs.push(L.nav);
    L.promise.push(L.promise[L.promise.length - 1] * (1 + LEV[L.li0] * SIG1 * L.claimed / Math.sqrt(12)));
    L.levs.push(LEV[L.li]);
  }
  function stepMonth() {
    const lev = LEV[L.li], m = L.m;
    let r = 0;
    if (!L.flat) {
      const e = L.eps[m] * (L.hasPulse ? 0.25 : 1);
      r = lev * SIG1 * ((bookSRAt(m) + L.luck) / Math.sqrt(12) + e);
      r = Math.max(r, 0.905 * L.hwm / L.nav - 1);         // a normal month never takes the book to the stop
    }
    L.nav *= 1 + r;
    L.hwm = Math.max(L.hwm, L.nav);
    if (dd() < 0.005) L.cutDD = false;
    record(r);
    if (!L.flat && dd() >= 0.05 && !L.cutDD && L.li > 0) {
      L.cutDD = true; L.li--; L.softCuts++;
      say("ottoline", `Down ${pc(dd())} from the high. I've taken leverage down to ${LEV[L.li]}×. You can put it back; I'd rather you didn't.`);
    }
  }
  async function quake() {
    const c = crowdExp(QUAKE), m = QUAKE;
    const shocks = [-5.5, -3.5, 4.5, 3.5];
    const nav0 = L.nav, base = (bookSRAt(m) + L.luck) / Math.sqrt(12) + L.eps[m];
    L.quake = { c, weeks: [], act: null, stopWk: null };
    G.news("Quant funds report heavy losses in the first week of August", { flash: true, sub: "Managers describe “a very unusual week”" });
    for (let wk = 0; wk < 4; wk++) {
      const lev = L.flat ? 0 : LEV[L.li];
      const r = lev * SIG1 * (base / 4 + shocks[wk] * c);
      L.nav *= 1 + r;
      L.hwm = Math.max(L.hwm, L.nav);
      L.quake.weeks.push(r);
      L.weekNow = wk + 1;
      renderLive();
      if (!L.flat && dd() >= 0.1) { L.quake.stopWk = wk + 1; L.stopped = { wk: wk + 1, dd: dd() }; break; }
      if (wk === 0) {
        fl("cosmo", "It's fine. It's a 4.1.", { mood: "worried" });
        const a = await G.decide({ from: "ottoline", title: "The first week of August", meta: `Your book: ${pcs(r)} this week, ${pc(dd())} below the high`,
          body: `<p>“Every crowded quant book on the street lost money on the same days this week. Nobody's numbers were wrong. Everybody's numbers were the same.”</p><p>“${c < 0.05 ? "Almost nothing you own is in the big quant funds' books, which helps." : `About ${pc(c, 0)} of what you own, the big quant funds own too.`} The stop is at 10% below the high. You're at ${pc(dd())}.”</p>`,
          options: [
            { id: "hold", label: "Hold", detail: "Change nothing. The signals haven't changed; the sellers have." },
            { id: "cut", label: L.li > 0 ? `Cut leverage to ${LEV[L.li - 1]}×` : "Cut leverage", detail: "Sell some into the panic.", disabled: L.li === 0 },
            { id: "sell", label: "Sell everything", detail: "Flat until September, then start again at 1×." },
            { id: "add", label: L.li < LEV.length - 1 ? `Add: go to ${LEV[L.li + 1]}×` : "Add", detail: "Rex's idea. Buy what everyone else is selling.", disabled: L.li === LEV.length - 1 },
          ] });
        L.quake.act = a;
        if (a === "cut") L.li--;
        else if (a === "add") L.li++;
        else if (a === "sell") { L.nav *= 1 - 0.004 * LEV[L.li]; L.flat = true; L.soldAt = L.nav; }
        if (a === "add") say("rex", "That's the spirit. Buy when there's blood on the screens.", { mood: "grin" });
        if (a === "sell") say("ottoline", "Flat. Not my favourite way to stop losing money, but it works.");
      }
      if (wk === 1) G.chat.sys("Lysander's book hit its stop on Wednesday. Risk closed it at the low.", { thread: "floor" });
      await G.sleep(600);
    }
    const r = L.nav / nav0 - 1;
    record(r);
    if (L.flat) { L.flat = false; L.li = 0; }
  }

  // Beats before (B) and after (A) each month's return.
  const B = {
    2: async () => {
      if (L.nav >= 1 && L.li < LEV.length - 1) {
        const a = await G.decide({ from: "rex", mood: "grin", title: "Up a notch?", meta: `${mLabel(L.m)}: the book is ${pcs(L.nav - 1)} since launch`,
          body: `<p>“We're up. Lysander's at 8×. Let's go to ${LEV[L.li + 1]}×. Same signals, more of them.”</p>`,
          options: [{ id: "up", label: `Go to ${LEV[L.li + 1]}×`, detail: "Rex will be pleased." }, { id: "stay", label: `Stay at ${LEV[L.li]}×`, detail: "Rex will be fine." }] });
        L.rexPush = a;
        if (a === "up") L.li++;
      } else if (L.nav < 1 && !L.list.includes(SIG.cosmo)) {
        const a = await G.decide({ from: "rex", mood: "worried", title: "Add Lysander's ensemble?", meta: `${mLabel(L.m)}: the book is ${pcs(L.nav - 1)} since launch`,
          body: "<p>“We're down. Lysander isn't. Put his ensemble in your book and we're standing on the shoulders of a giant.”</p>",
          options: [{ id: "add", label: "Add Lysander's ensemble", detail: "Backtest 4.1. Same stocks as everyone." }, { id: "no", label: "Keep the book as it is", detail: "Rex will sulk." }] });
        L.cosmoAdd = a;
        if (a === "add") { SIG.cosmo.seen = true; L.list.push(SIG.cosmo); reweight(); }
      }
    },
    7: async () => {
      const cand = L.list.map((s, i) => ({ s, w: L.w[i] })).filter(x => x.s.paper && x.s.pubAt == null).sort((a, b) => b.w - a.w)[0];
      if (!cand) return;
      const s = cand.s;
      s.pubAt = L.m;
      G.news(`The Quarterly Journal of Anomalies publishes ${s.paper.replace(/[“”]/g, "")}`);
      const a = await G.decide({ from: "anselm", title: "Published", meta: `${mLabel(L.m)}, The Quarterly Journal of Anomalies`,
        body: `<p>${esc(s.paper)}, by two professors and a graduate student. It's your ${esc(s.short)} signal, near enough, with a nicer chart.</p><p>Anselm, unprompted: “About half the edge goes after publication. Sometimes more.”</p>`,
        options: [{ id: "keep", label: "Keep it", detail: "It's still real. It's just less private." }, { id: "halve", label: "Halve its weight", detail: "Hedge your bets." }, { id: "drop", label: "Drop it", detail: "Let the academics have it." }] });
      L.pub = { id: s.id, act: a };
      const i = L.list.indexOf(s);
      if (a === "drop" && L.list.length > 1) { L.list.splice(i, 1); reweight(); }
      else if (a === "halve" && L.list.length > 1) { L.w[i] /= 2; const t = L.w.reduce((x, y) => x + y, 0); L.w = L.w.map(x => x / t); }
    },
    13: async () => {
      if (LEV[L.li] >= 8) return;
      const a = await G.decide({ from: "rex", mood: "grin", title: "Match Lysander?", meta: `${mLabel(L.m)}: the book is ${pcs(L.nav - 1)} since launch`,
        body: `<p>“Lysander's at 8× and he hasn't had a bad month all year. We're at ${LEV[L.li]}×. I'm not saying anything. I'm saying 8.”</p>`,
        options: [{ id: "up", label: "Go to 8×", detail: "Match Lysander." }, { id: "stay", label: `Stay at ${LEV[L.li]}×`, detail: "Don't." }] });
      L.rexMatch = a;
      if (a === "up") L.li = LEV.length - 1;
    },
  };
  const A = {
    0: async () => {
      say("rex", `We're live! ${mUSD(L.capital)} at ${LEV[L.li]}×. Lysander's live too: $400m at 8×.`, { mood: "grin" });
      say("ottoline", "The stop is 10% below the high. I don't negotiate with drawdowns.");
    },
    1: async () => {
      if (!L.hasPulse) return;
      fl("imani", "Quick one. NewsPulse's live trades don't match its backtest at all. The backtest used headlines stamped 16:00 the next day. Live, they arrive after the close.");
      await G.sleep(300);
      say("wren", "Oh no.", { mood: "sad" });
      await G.memo({ from: "constance", title: "Book closed", meta: `${mLabel(L.m)}`,
        body: `<p>“Imani has shown me that NewsPulse was trading on tomorrow's headlines in its backtest. Live, it can't, and it's lost ${pc(Math.max(0, 1 - L.nav))} in two months doing what it actually does.”</p><p>“I've closed the book. Nobody asked when it knew.”</p>`,
        ok: "Continue" });
      L.closed = true; L.pulseShut = true;
    },
    5: async () => { fl("cosmo", "Half a year in. The ensemble is “basically up”. Plaque number two is on order.", { mood: "smug" }); },
    9: async () => { say("anselm", "The shorts are getting expensive to borrow. Everybody is short the same names."); },
    11: async () => {
      await G.interlude({ kicker: "March, year 1", title: "Year one", body: `<p>Your book: ${pcs(L.nav - 1)} in its first year, a live Sharpe ratio of ${f2(liveSR())}, at ${LEV[L.li]}× now. The backtest promised ${pcs(L.promise[L.promise.length - 1] - 1)}.</p><p>${L.nav - 1 >= (L.promise[L.promise.length - 1] - 1) / 2 ? "Constance sent a one-line email: “Fine.” Rex printed it." : "Rex has stopped mentioning the backtest in meetings."}</p>`, ok: "Year two" });
      const c = crowdExp(12);
      const most = L.list.map((s, i) => ({ s, c: crowdAt(s, 12), w: L.w[i] })).sort((a, b) => b.c - a.c)[0];
      const opts = [{ id: "keep", label: "Keep it as it is", detail: "Nothing has gone wrong." }];
      if (L.li > 0) opts.push({ id: "cut", label: `Cut leverage to ${LEV[L.li - 1]}×`, detail: "Less of everything." });
      if (L.list.length > 1 && most.c > 0.5) opts.push({ id: "drop", label: `Drop ${most.s.short}`, detail: `The most crowded thing you own: ${pc(most.c, 0)} overlap.` });
      const a = await G.decide({ from: "ottoline", title: "Crowding report", meta: "Year-end risk review",
        body: `<p>${c < 0.05 ? "Your book hardly overlaps the three biggest quant funds' books at all." : `Your book overlaps the three biggest quant funds' books by about ${pc(c, 0)}.`}</p><p>${c > 0.5 ? "“When they sell, you'll sell too, whether you want to or not. They don't call first.”" : "“Low. Nobody else owns what you own. Enjoy it while it lasts.”"}</p>`,
        options: opts });
      L.crowdRep = { c, act: a, drop: a === "drop" ? most.s.id : null };
      if (a === "cut") L.li--;
      else if (a === "drop") { L.list.splice(L.list.indexOf(most.s), 1); reweight(); }
    },
    15: async () => {
      say("anselm", "Quiet month. Those make me nervous.");
      say("ottoline", "Reminder: the stop is 10% below the high. It was 10% last month as well.");
    },
    17: async () => {
      fl("torsten", "Lysander's desk is by the lifts now. He says it has better light.");
      G.news("Sunfish Capital fell 19% in August, it tells investors, and has “fully recovered its composure”");
      if (L.quake && L.quake.act === "sell") say("rex", "Everything you sold in August bounced back by the end of the month. Just so you know. I'm not saying anything.", { mood: "sad" });
      else say("anselm", "Same stocks, same day, same exit. It happens every few years.");
    },
    19: async () => {
      const sr = liveSR();
      say("constance", sr >= 0.6 ? "Your book is the only one on the floor that did what it said it would. Keep it boring." : sr >= 0.2 ? "Small, but real. I can work with small." : "I'm looking at your live numbers next to your backtest. One of them is wrong.");
    },
  };

  async function goLive(plan) {
    L = {
      list: plan.deploy.slice(), w: plan.w.slice(), method: plan.method, capital: plan.capital, li: plan.li, li0: plan.li, claimed: plan.claimed,
      m: 0, nav: 1, hwm: 1, rets: [], navs: [1], promise: [1], levs: [], eps: [], luck: 0.1 * R.gauss(),
      flat: false, closed: false, stopped: null, cutDD: false, softCuts: 0, hasPulse: plan.deploy.some(s => s.id === "pulse"),
      paused: false, step: false, waiting: false, weekNow: 0, startLev: LEV[plan.li],
    };
    // Monthly surprises, shifted and scaled to mean 0 and standard deviation 1: the live Sharpe ratio is the
    // book's true one plus a little luck, not two years of coin flips.
    const e = Array.from({ length: LIVE_N }, () => R.gauss());
    const mu = e.reduce((a, b) => a + b, 0) / LIVE_N, sd = Math.sqrt(e.reduce((a, b) => a + (b - mu) * (b - mu), 0) / (LIVE_N - 1));
    L.eps = e.map(x => (x - mu) / sd);
    S.lev = LEV[plan.li];
    deskR.hidden = true; deskL.hidden = false;
    head.el.hidden = true;
    liveSide.el.hidden = false;
    G.scene("Live trading");
    G.objective(`<b>Live.</b> ${mUSD(L.capital)} at ${LEV[L.li]}×. Your score is the book's live Sharpe ratio after two years. Ottoline closes the book 10% below its high.`);
    for (L.m = 0; L.m < LIVE_N; L.m++) {
      G.setClock(`Live: ${mLabel(L.m)}`);
      renderLive();
      if (B[L.m]) await B[L.m]();
      if (S.over || L.closed) break;
      if (L.m === QUAKE) await quake(); else stepMonth();
      renderLive();
      if (L.stopped) {
        await G.interlude({ kicker: `August, year 2, week ${L.stopped.wk}`, title: "Ottoline closed the book",
          body: `<p>Your book was ${pc(L.stopped.dd)} below its high after week ${L.stopped.wk} of August. Ottoline's stop is 10%. She closed it at the low, as she said she would, and didn't say anything else.</p><p>By the end of the month the crowded trades had bounced most of the way back, without you.</p>`,
          ok: "Continue" });
        L.closed = true;
        break;
      }
      if (A[L.m]) await A[L.m]();
      if (S.over || L.closed) break;
      await nextMonth();
    }
    if (!S.over) finish(endingKind());
  }
  async function nextMonth() {
    L.waiting = true;
    renderLive();
    await G.sleep(1100);
    while (L.paused && !L.step && !S.over) await G.sleep(150);
    L.step = false; L.waiting = false;
  }

  /* ---------- charts (SVG, drawn at the width they're shown at) ---------- */
  const NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    return e;
  }
  function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
    const f = raw / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }
  const pctLab = v => (v > 0.05 ? "+" : "") + (Math.abs(v) < 0.05 ? "0" : v.toFixed(Math.abs(v) < 10 && v % 1 ? 1 : 0)) + "%";
  // Two lines on one axis: your book, and what its backtest promised. Ends are labelled; hover shows a month.
  function lineChart(o) {
    // Narrow (phones): three x ticks, and end labels that show only the value (the legend names the lines).
    const narrow = o.w < 420;
    const W = Math.max(240, Math.round(o.w)), H = o.h, ml = 46, mr = o.mr ?? (narrow ? 56 : 104), mt = 12, mb = 24;
    const xt = narrow ? o.xt.filter((_, j) => j % 2 === 0) : o.xt;
    const all = o.series.flatMap(s => s.vals).concat([0]);
    let lo = Math.min(...all), hi = Math.max(...all);
    if (hi - lo < 2) { hi += 1; lo -= 1; }
    const pd = (hi - lo) * 0.08; lo -= pd; hi += pd;
    const step = niceStep((hi - lo) / 4);
    const X = i => ml + (i / (o.n - 1)) * (W - ml - mr);
    const Y = v => mt + (1 - (v - lo) / (hi - lo)) * (H - mt - mb);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "af-svg", role: "img", "aria-label": o.title });
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
      svg.append(svgEl("line", { x1: ml, x2: W - mr, y1: Y(v).toFixed(1), y2: Y(v).toFixed(1), class: Math.abs(v) < step / 2 ? "af-zero" : "af-grid" }));
      svg.append(svgEl("text", { x: ml - 6, y: (Y(v) + 4).toFixed(1), class: "af-ylab", "text-anchor": "end" }, pctLab(v)));
    }
    for (const i of xt) svg.append(svgEl("text", { x: X(i).toFixed(1), y: H - 7, class: "af-xlab", "text-anchor": i === 0 ? "start" : i === o.n - 1 ? "end" : "middle" }, o.xl(i)));
    const ends = [];
    for (const s of o.series) {
      if (!s.vals.length) continue;
      svg.append(svgEl("polyline", { points: s.vals.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" "), class: "af-line " + s.cls }));
      const k = s.vals.length - 1;
      svg.append(svgEl("circle", { cx: X(k).toFixed(1), cy: Y(s.vals[k]).toFixed(1), r: 3.5, class: "af-dot " + s.cls }));
      ends.push({ x: X(k), y: Y(s.vals[k]), text: narrow ? pctLab(s.vals[k]) : `${s.label} ${pctLab(s.vals[k])}` });
    }
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
    for (const e of ends) svg.append(svgEl("text", { x: (e.x + 8).toFixed(1), y: (e.y + 4).toFixed(1), class: "af-endlab" }, e.text));
    if (o.tip) {
      const n = Math.max(...o.series.map(s => s.vals.length));
      const cross = svgEl("line", { y1: mt, y2: H - mb, class: "af-cross", visibility: "hidden" });
      const tipG = svgEl("g", { class: "af-tip", visibility: "hidden" });
      const tipR = svgEl("rect", { rx: 3, height: 16 + 15 * o.series.length });
      const tipT = [svgEl("text", { class: "af-tip__h" })].concat(o.series.map(() => svgEl("text")));
      tipG.append(tipR, ...tipT);
      const hit = svgEl("rect", { x: ml, y: mt, width: W - ml - mr, height: H - mt - mb, fill: "transparent" });
      svg.append(cross, tipG, hit);
      const show = ev => {
        const r = svg.getBoundingClientRect();
        const sx = (ev.clientX - r.left) * (W / r.width);
        const i = clamp(Math.round(((sx - ml) / (W - ml - mr)) * (o.n - 1)), 0, n - 1);
        const x = X(i);
        cross.setAttribute("x1", x); cross.setAttribute("x2", x); cross.setAttribute("visibility", "visible");
        tipT[0].textContent = (o.tl || o.xl)(i);
        o.series.forEach((s, j) => { tipT[j + 1].textContent = s.vals[i] == null ? `${s.label}: –` : `${s.label}: ${pctLab(s.vals[i])}`; });
        const tw = 150, tx = clamp(x + tw + 12 > W - 4 ? x - tw - 8 : x + 8, 2, W - tw - 2);
        tipR.setAttribute("x", tx); tipR.setAttribute("y", mt + 2); tipR.setAttribute("width", tw);
        tipT.forEach((t, j) => { t.setAttribute("x", tx + 8); t.setAttribute("y", mt + 15 + 15 * j); });
        tipG.setAttribute("visibility", "visible");
      };
      const hide = () => { cross.setAttribute("visibility", "hidden"); tipG.setAttribute("visibility", "hidden"); };
      hit.addEventListener("pointermove", show);
      hit.addEventListener("pointerdown", show);
      hit.addEventListener("pointerleave", hide);
    }
    return svg;
  }
  const xLab = i => ({ 0: "Launch", 6: "6 months", 12: "1 year", 18: "18 months", 24: "2 years" }[i] || "");
  const tLab = i => (i === 0 ? "Launch" : mLabel(i - 1));
  function liveSeries() {
    return [
      { vals: L.navs.map(v => (v - 1) * 100), cls: "is-live", label: "You" },
      { vals: L.promise.map(v => (v - 1) * 100), cls: "is-promise", label: "Promise" },
    ];
  }
  // A container that redraws its chart whenever its width changes.
  function autoChart(cls, make) {
    const wrap = h("div", { class: cls });
    let lastW = -1;
    const draw = () => {
      const cs = getComputedStyle(wrap);
      const w = wrap.clientWidth ? wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : 640;
      if (Math.abs(w - lastW) < 2) return;
      lastW = w;
      wrap.replaceChildren(make(w));
    };
    wrap._draw = () => { lastW = -1; draw(); };
    if (window.ResizeObserver) new ResizeObserver(draw).observe(wrap);
    window.addEventListener("resize", draw);
    // The post-mortem slip is attached after a delay, so measure again once it's on the page.
    for (const t of [30, 400, 1500]) setTimeout(draw, t);
    return wrap;
  }

  /* ---------- the live desk ---------- */
  const liveBox = box(deskL, "Gristmill Capital", { sub: "Your book, live", class: "af-head" });
  const lt = {};
  const lbig = h("div", { class: "af-big" });
  for (const [k, label] of [["nav", "Since launch"], ["month", "Last month"], ["dd", "Below the high"], ["sr", "Live Sharpe"]]) {
    const b = h("b"), sm = h("small");
    lbig.append(h("div", null, h("span", { text: label }), b, sm));
    lt[k] = { b, sm };
  }
  const legend = h("p", { class: "af-legend" }, h("i", { class: "af-sw is-live" }), "Your book ", h("i", { class: "af-sw is-promise" }), "What the backtest promised");
  const liveChart = autoChart("af-chart", w => (L ? lineChart({ w, h: 190, n: LIVE_N + 1, xt: [0, 6, 12, 18, 24], xl: xLab, series: liveSeries(), title: "Your book since launch against the backtest's promise" }) : h("span")));
  const monthLine = h("p", { class: "af-dayline" }), monthNote = h("p", { class: "af-daynote" });
  const gLive = h("div", { class: "af-keys af-keys--four" });
  const LK = {};
  function liveKey(id, label, cls, fn) {
    const lab = h("span", { class: "af-klab", text: label }), sm = h("small");
    const b = h("button", { type: "button", class: "tm-key" + (cls ? " " + cls : ""), dataset: { k: id }, onclick: () => { if (L && !L.closed && !S.over) { fn(); G.sfx("key"); renderLive(); } } }, lab, sm);
    b.disabled = true; // until the book goes live
    gLive.append(b);
    LK[id] = { b, lab, sm };
  }
  liveKey("cut", "Cut leverage", "tm-key--dark", () => { if (L.li > 0) { L.li--; L.cuts = (L.cuts || 0) + 1; } });
  liveKey("add", "Add leverage", "tm-key--dark", () => { if (L.li < LEV.length - 1) { L.li++; L.adds = (L.adds || 0) + 1; } });
  liveKey("pause", "Pause", "", () => { L.paused = !L.paused; });
  liveKey("next", "Next month", "tm-key--go", () => { if (L.paused) L.step = true; });
  liveBox.body.append(lbig, legend, liveChart, h("div", { class: "af-dayrow af-dayrow--live" }, h("div", { class: "af-daywrap" }, monthLine, monthNote)), gLive);
  const compBox = box(deskL, "The book", { sub: "weights, and who else owns it" });
  const comp = h("div", { class: "af-comp" });
  compBox.body.append(comp);

  function renderLive() {
    if (!L) return;
    const sr = liveSR(), n = L.rets.length, last = L.rets[n - 1];
    lt.nav.b.textContent = pcs(L.nav - 1);
    lt.nav.b.className = L.nav < 0.9995 ? "down" : L.nav > 1.0005 ? "up" : "";
    const pnl = (L.nav - 1) * L.capital * 1e6;
    lt.nav.sm.textContent = `${Term.money(pnl, { plus: true })} on ${mUSD(L.capital)}`;
    lt.month.b.textContent = last == null ? "–" : pcs(last);
    lt.month.b.className = last == null ? "" : last < 0 ? "down" : "up";
    lt.month.sm.textContent = n ? mLabel(n - 1) : "first month running";
    lt.dd.b.textContent = pc(dd());
    lt.dd.b.className = dd() >= 0.05 ? "down" : "";
    lt.dd.sm.textContent = "the stop is at 10%";
    lt.sr.b.textContent = n ? f2(sr) : "–";
    lt.sr.sm.textContent = `backtest said ${f2(L.claimed)}`;
    liveChart._draw();
    const m = Math.min(L.m, LIVE_N - 1);
    monthLine.textContent = `${mLabel(m)}${m === QUAKE && L.weekNow && L.weekNow < 4 ? `, week ${L.weekNow}` : ""}: ${L.flat ? "flat" : LEV[L.li] + "×"} on ${mUSD(L.capital)}`;
    monthNote.textContent = L.closed ? "The book is closed." : L.paused ? "Paused. Next month steps on by one." : L.waiting ? "Next month is on its way. Leverage changes apply from then." : "Trading.";
    const on = !L.closed && !S.over;
    LK.cut.b.disabled = !(on && L.li > 0 && !L.flat); LK.cut.sm.textContent = L.li > 0 ? `to ${LEV[L.li - 1]}×` : "already 1×";
    LK.add.b.disabled = !(on && L.li < LEV.length - 1 && !L.flat); LK.add.sm.textContent = L.li < LEV.length - 1 ? `to ${LEV[L.li + 1]}×` : "already 8×";
    LK.pause.b.disabled = !on; LK.pause.lab.textContent = L.paused ? "Resume" : "Pause"; LK.pause.sm.textContent = L.paused ? "months run on" : "stop the months";
    LK.pause.b.setAttribute("aria-pressed", L.paused ? "true" : "false");
    LK.next.b.disabled = !(on && L.paused); LK.next.sm.textContent = L.paused ? "one month" : "when paused";
    comp.replaceChildren(...L.list.map((s, i) => {
      const c = crowdAt(s, m);
      return h("div", { class: "af-comprow" },
        h("span", { class: "af-comprow__n" }, h("b", { text: s.name }), h("small", { text: s.pubAt != null && m >= s.pubAt ? "published" : s.id === "cosmo" ? "Lysander's" : credWord(credOf(s)) })),
        h("span", { class: "af-comprow__w", text: pc(L.w[i], 0) }),
        h("span", { class: "af-crowd", title: `About ${pc(c, 0)} of this trade is owned by other quant funds` }, h("i", { style: { width: (c * 100).toFixed(0) + "%" }, class: c > 0.6 ? "is-hot" : "" })),
        h("span", { class: "af-comprow__c", text: `${pc(c, 0)} crowded` }));
    }));
    lk.set("cap", mUSD(L.capital));
    lk.set("lev", L.flat ? "flat" : LEV[L.li] + "×");
    lk.set("nav", pcs(L.nav - 1), L.nav < 0.9995 ? "down" : "up");
    lk.set("dd", pc(dd()), dd() >= 0.05 ? "down" : "");
    lk.set("stop", "10% below the high");
    lk.set("sr", n ? f2(sr) : "–");
  }
  function render() {
    if (L) renderLive(); else renderResearch();
    renderSide();
  }

  /* ---------- endings ---------- */
  function endingKind() {
    if (S.vendor) return "vendor";
    if (S.presented === "write") return "honest-null";
    if (L && L.pulseShut) return "look-ahead";
    if (L && L.stopped) return "quake";
    const sr = L ? liveSR() : 0;
    if (sr >= 0.7) return "spin-out";
    if (L && L.method !== "opt" && sr >= 0.25) return "equal-weight";
    return "overfit";
  }
  const itemName = id => (id === "feed" ? "the Everything Feed" : ITEM[id].name.charAt(0).toLowerCase() + ITEM[id].name.slice(1));
  function mainSig() {
    if (!L || !L.list.length) return null;
    let k = 0;
    L.w.forEach((x, i) => { if (x > L.w[k]) k = i; });
    return { s: L.list[k], w: L.w[k] };
  }

  const FACTS = `<p>Gristmill, Magpie Data and everyone at the factory are invented. The research behind them is not. McLean and Pontiff (2016, <i>Journal of Finance</i>) re-tested 97 published predictors of stock returns: their returns were about 26% lower out of sample, and about 58% lower after publication. Harvey, Liu and Zhu (2016, <i>Review of Financial Studies</i>) counted 316 published factors and argued that a new one should clear a t-statistic of about 3, not the usual 2.</p>
<p>Bailey and López de Prado (2014) proposed the deflated Sharpe ratio, which corrects a backtest's Sharpe ratio for the number of trials behind it and for returns that aren't normal. Ottoline's sheet is a cartoon of it.</p>
<p>In the week of 6 August 2007 many quantitative equity market-neutral funds lost heavily at the same time. Khandani and Lo (2007) traced it to the fast unwinding of similar, crowded positions.</p>
<p>In my alpha combination lab I tested seventeen ways of combining sixteen published US-equity signals against plain equal weights, in the S&amp;P 500 from 1980 to 2024, out of sample and after trading costs, with the protocol and decision rule committed before any result existed. No complex method beat equal weights by the pre-registered rule (0 of 14). The flexible models traded about twice as much. Market-hedged, equal weights earned a net Sharpe ratio of 0.78 and nothing beat it, and even that edge faded: its rank IC fell from 0.037 in 1980-99 to 0.004 in 2015-24. The lab counts every configuration it ever ran in an append-only registry, so its deflated Sharpe ratios know how many tries there were.</p>`;
  const LESSON = "<p>A backtest is a maximum over everything you tried. Count the tries, keep one honest look at data you haven't touched, and write the rule down before you look. Then expect less: what's left of a real edge after publication and crowding is smaller than any backtest, and when everyone owns the same stocks, everyone sells them in the same week.</p>";

  const ENDS = {
    vendor: { title: "The vendor", tone: "bad",
      verdict: () => `You spent ${S.vendor.price >= 3000 ? "the whole $3.0m data budget" : `the last ${kUSD(S.vendor.price)} of the data budget`} on the Everything Feed. It arrived on fourteen drives, “Granite” matched 3,112 companies and a quarry, and cleaning it would take eleven weeks you didn't have. Nothing went live.`,
      lesson: () => "<p>More data only shrinks the noise in a backtest when it's data about the thing you trade. A feed of everything is mostly a way to try more things, which was the problem you already had.</p>" },
    "honest-null": { title: "Honest null", tone: "good",
      verdict: () => `You pre-registered ${nw(tests().length)} tests, wrote each rule down before anyone looked, and ${tests().some(s => s.test.void) ? "none of them survived" : "none of them passed"}. You deployed nothing, presented the write-up, and Ottoline offered you a job in risk.`,
      lesson: () => "<p>Most ideas are nothing, and an honest process finds that out cheaply: write the rule and the test down first, look once, and believe the answer. A pre-registered null is a result. Nobody lost money finding it, and nobody will deploy those signals by accident next year.</p>" },
    "look-ahead": { title: "Look-ahead", tone: "bad",
      verdict: () => `You deployed NewsPulse${L.list.length > 1 ? " in your book" : ""}, backtest Sharpe ${f2(SIG.pulse.best)}. Its headline file was stamped with the next day's date. Live, it couldn't read tomorrow: ${pcs(L.nav - 1)} in ${nw(L.rets.length)} months, and Constance closed the book.`,
      lesson: () => "<p>When a number looks too good, the first question isn't how good but when: when did the signal know what it knew? The deflated Sharpe ratio can't catch a bug, and neither can a holdout with the same bug in it. Shifting the data back by a day can.</p>" },
    quake: { title: "The quake", tone: "bad",
      verdict: () => `In the first week of August every crowded quant book fell at once. About ${pc(L.quake.c, 0)} of yours was crowded, at ${LEV[L.li]}×, and by week ${L.stopped.wk} it was ${pc(L.stopped.dd)} below its high. Ottoline closed it at the low, and the trades bounced back without you.`,
      lesson: () => "<p>Crowding doesn't show in a backtest: everyone's history looks fine, because everyone found the same signal. When one fund has to sell, everyone holding the same stocks loses together, and leverage turns a bad week into the last one. Size the book for the week everyone sells at once, not for the average month.</p>" },
    "spin-out": { title: "Spin-out", tone: "good",
      verdict: c => `Live Sharpe ${f2(c.sr)} over two years, against a backtest of ${f2(c.claimed)}, and the book came through August at ${LEV[L.li]}×. In March you resigned to start your own fund. Anselm came with you. He said one sentence about it, and it was right.`,
      lesson: () => "<p>A real edge is usually small, unglamorous and somewhere other people aren't looking: shipping containers, analysts changing their minds, dog-grooming car parks. Sizing it modestly is what let it survive the week the crowded trades unwound.</p>" },
    "equal-weight": { title: "Equal weight", tone: "good",
      verdict: c => `Live Sharpe ${f2(c.sr)} against a backtest of ${f2(c.claimed)}: smaller, as live always is, but real. ${L.list.length > 1 ? `${cap1(nw(L.list.length))} signals at equal weight, with no clever weights to go wrong.` : "One signal, held plainly, with no clever weights to go wrong."} Constance gave you more capital for next year and called it the least exciting presentation she'd seen in a decade, which she meant kindly.`,
      lesson: () => "<p>Equal weights can't overfit: there are no weights to tune. Put a few honest signals together equally and you get most of the diversification and none of the estimation error. That's why it's so hard to beat.</p>" },
    overfit: { title: "Overfit", tone: "bad",
      verdict: c => {
        const m = mainSig();
        let why = "What you deployed had looked better in the backtest than it ever was.";
        if (m && m.s.tries >= 250 && !m.s.rex) why = `The best of ${num(m.s.tries)} versions of ${m.s.short} was a maximum, not a signal.`;
        else if (m && m.s.rex) why = "Rex's best of three thousand versions of the moon was a maximum, not a signal.";
        else if (L.method === "opt") why = `The optimiser put ${pc(m.w, 0)} of the book in ${m.s.short}, because that was the backtest it believed most.`;
        else if (m && (m.s.fam === "classic" || m.s.pubAt != null)) why = "What you deployed was real once, and everyone else had it too.";
        return `Backtest Sharpe ${f2(c.claimed)}, live Sharpe ${f2(c.sr)}. ${why}`;
      },
      lesson: () => `<p>Try enough versions of anything and one of them will look brilliant: that's what a maximum is. Live, you get the true Sharpe ratio of the idea, and for most ideas that's about zero.${L && L.method === "opt" ? " An optimiser makes it worse: it hands the most weight to whichever number was mined hardest, and trades more to keep up with it." : ""}</p>` },
  };

  function recap() {
    const out = [];
    const t = tested(), board = nw(SIGS.filter(s => s.seen && s.id !== "cosmo").length);
    out.push(t.length ? `You backtested ${nw(t.length)} of the ${board} signals that reached your board, and ran ${nw(S.trials)} ${S.trials === 1 ? "backtest" : "backtests"} in all, counting every variant, holdout look and test. Lysander ran 6,400.`
      : `You didn't backtest any of the ${board} signals that reached your board. Lysander ran 6,400 backtests.`);
    for (const s of t.filter(x => x.tries >= 250 && !x.rex)) out.push(`You tried ${num(s.tries)} versions of ${s.short}. The best scored ${f2(s.best)}${s.looks ? `, and its holdout said ${f2(s.hold)}${s.spent ? " once you'd spent it" : ""}` : ", and you never looked at its holdout"}.`);
    const ext = t.filter(x => x.ext);
    if (ext.length) out.push(`You loaded the full history for ${andList(ext.map(x => x.short))}.`);
    const honest = t.filter(x => x.looks && !x.spent && !x.test);
    if (honest.length) out.push(`You took one honest look at the holdout for ${andList(honest.map(x => `${x.short} (${f2(x.hold)})`))}.`);
    const spent = t.filter(x => x.spent);
    if (spent.length) out.push(`You looked again after more tweaks for ${andList(spent.map(x => x.short))}, which spent ${spent.length === 1 ? "that holdout" : "those holdouts"}.`);
    const ts = tests();
    if (ts.length) {
      const pass = ts.filter(x => x.test.pass && !x.test.void).map(x => x.short), fail = ts.filter(x => !x.test.pass && !x.test.void).map(x => x.short), vd = ts.filter(x => x.test.void).map(x => x.short);
      const n = ts.length;
      if (n > 1 && pass.length === n) out.push(`You pre-registered ${nw(n)} tests, and all ${nw(n)} passed: ${andList(pass)}.`);
      else {
        const bits = [];
        if (pass.length) bits.push(andList(pass) + " passed");
        if (fail.length) bits.push(pass.length || vd.length ? andList(fail) + " failed" : n === 1 ? "it failed" : "none passed");
        if (vd.length) bits.push(`the pass for ${andList(vd)} was void, because of the look-ahead bug`);
        out.push(`You pre-registered ${nw(n)} ${n === 1 ? "test" : "tests"}: ${bits.join("; ")}.`);
      }
    }
    if (S.writeup) out.push("You wrote up the nulls.");
    if (SIG.pulse.seen) out.push(SIG.pulse.broken ? `You asked NewsPulse what it knew, and when, in week ${SIG.pulse.peek.wk + 1}: it had been reading tomorrow's headlines.` : "Nobody asked NewsPulse what it knew, or when.");
    if (S.dsr) out.push("You used Ottoline's sheet, which counts the tries back out.");
    out.push(S.bought.length ? `You spent ${S.spent >= 3000 ? "the whole $3.0m data budget" : `${kUSD(S.spent)} of the $3.0m data budget`} on ${andList(S.bought.map(itemName))}.` : "You didn't buy any data.");
    if (S.presented === "book") out.push(`At the meeting you presented the book: ${andList(S.deployed.map(id => SIG[id].short))}${S.deployed.length === 1 ? " on its own" : L && L.method === "opt" ? ", with the optimiser's weights" : ", with equal weights"}, backtest Sharpe ${f2(S.claimed)}.`);
    else if (S.presented === "best") out.push(`At the meeting you presented your best backtest: ${SIG[S.deployed[0]].name}, Sharpe ${f2(S.claimed)}.`);
    else if (S.presented === "none") out.push(`You presented nothing, so Rex presented ${SIG[S.rexPresented].rex ? "three thousand versions of the moon" : SIG[S.rexPresented].name} himself.`);
    else if (S.presented === "write") out.push("At the meeting you presented the write-up and asked for no capital.");
    if (L) {
      out.push(`Ottoline ${S.cred >= 0.9 ? "believed it" : S.cred >= 0.4 ? "believed some of it" : "didn't believe it"}, Constance gave you ${mUSD(S.capital)}, and you chose ${L.startLev}×.`);
      if (L.rexPush === "up") out.push("In June, two months in, you let Rex take you up a notch.");
      else if (L.rexPush === "stay") out.push("In June you turned down Rex's extra leverage.");
      if (L.cosmoAdd === "add") out.push("In June you added Lysander's ensemble to the book.");
      else if (L.cosmoAdd === "no") out.push("In June you turned down Lysander's ensemble.");
      if (L.pub) out.push(`In November ${SIG[L.pub.id].paper} was published, and you ${{ keep: "kept", halve: "halved", drop: "dropped" }[L.pub.act]} ${SIG[L.pub.id].short}.`);
      if (L.softCuts) out.push(`Ottoline cut your leverage ${times(L.softCuts)} after the book fell 5% below its high.`);
      if (L.crowdRep) out.push(`At the year-end crowding report (${L.crowdRep.c < 0.05 ? "almost no overlap" : `about ${pc(L.crowdRep.c, 0)} overlap`}) you ${L.crowdRep.act === "cut" ? "cut leverage" : L.crowdRep.act === "drop" ? "dropped " + SIG[L.crowdRep.drop].short : "kept the book as it was"}.`);
      if (L.rexMatch) out.push(L.rexMatch === "up" ? "In May of year two you matched Lysander at 8×." : "In May of year two you turned down Rex's 8×.");
      if (L.cuts || L.adds) out.push(`On your own you cut leverage ${L.cuts ? times(L.cuts) : "never"} and added ${L.adds ? times(L.adds) : "never"}.`);
      if (L.quake) {
        const act = { hold: "held", cut: "cut leverage", sell: "sold everything", add: "added more" }[L.quake.act];
        const head = L.quake.c < 0.05 ? "In August almost none of your book was crowded." : `In August about ${pc(L.quake.c, 0)} of your book was crowded.`;
        out.push(L.stopped ? `${head} ${act ? `You ${act} after the first week, and Ottoline closed the book in week ${L.stopped.wk}.` : `Ottoline closed the book in week ${L.stopped.wk}.`}`
          : `${head} You ${act} after the first week, and the book ended the month ${pcs(L.rets[QUAKE])}.`);
      }
      const worst = Math.min(...L.rets);
      out.push(`Live Sharpe ${f2(liveSR())} over ${nw(L.rets.length)} ${L.rets.length === 1 ? "month" : "months"}; worst month ${pcs(worst)}; ${pcs(L.nav - 1)} in all, against a promise of ${pcs(L.promise[L.promise.length - 1] - 1)}.`);
    }
    return "<ul>" + out.filter(Boolean).map(x => `<li>${x}</li>`).join("") + "</ul>";
  }

  function dumbbell(w, list) {
    const W = Math.max(280, Math.round(w)), rowH = 26, ml = Math.round(Math.min(178, W * 0.38)), mr = 18, mt = 6, mb = 26, H = mt + mb + rowH * list.length;
    const vals = list.flatMap(s => [s.best, s.hold]).filter(v => v != null);
    let lo = Math.min(-0.5, ...vals), hi = Math.max(1, ...vals);
    const pd = (hi - lo) * 0.04; lo -= pd; hi += pd;
    const step = niceStep((hi - lo) / 5);
    const X = v => ml + ((v - lo) / (hi - lo)) * (W - ml - mr);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "af-svg", role: "img", "aria-label": "Each signal's best in-sample Sharpe ratio against its holdout" });
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
      svg.append(svgEl("line", { x1: X(v).toFixed(1), x2: X(v).toFixed(1), y1: mt, y2: H - mb, class: Math.abs(v) < step / 2 ? "af-zero" : "af-grid" }));
      svg.append(svgEl("text", { x: X(v).toFixed(1), y: H - 8, class: "af-xlab", "text-anchor": "middle" }, (Math.abs(v) < 1e-9 ? 0 : v).toFixed(step < 1 ? 1 : 0)));
    }
    const maxCh = Math.floor((ml - 12) / 6.6);
    list.forEach((s, i) => {
      const y = mt + rowH * i + rowH / 2;
      const name = s.short.length > maxCh ? s.short.slice(0, maxCh - 1) + "…" : s.short;
      svg.append(svgEl("text", { x: ml - 10, y: (y + 4).toFixed(1), class: "af-ylab", "text-anchor": "end" }, name));
      if (s.hold != null) svg.append(svgEl("line", { x1: X(s.best).toFixed(1), x2: X(s.hold).toFixed(1), y1: y, y2: y, class: "af-db-line" }));
      const a = svgEl("circle", { cx: X(s.best).toFixed(1), cy: y, r: 5, class: "af-db-is" });
      a.append(svgEl("title", null, `${s.name}: best in sample ${f2(s.best)}, of ${num(s.tries)} ${s.tries === 1 ? "try" : "tries"}`));
      svg.append(a);
      if (s.hold != null) {
        const b = svgEl("circle", { cx: X(s.hold).toFixed(1), cy: y, r: 5, class: "af-db-ho" });
        b.append(svgEl("title", null, `${s.name}: holdout ${f2(s.hold)}${s.spent ? ", spent" : s.test ? (s.test.pass && !s.test.void ? ", pre-registered pass" : ", pre-registered fail") : ""}`));
        svg.append(b);
      }
    });
    return svg;
  }
  function slipChart() {
    if (L && L.rets.length) {
      return h("div", { class: "af-slipwrap" },
        h("p", { class: "af-slipcap", text: `Your book month by month since launch, against what a backtest Sharpe of ${f2(L.claimed)} promised at ${L.startLev}×. Hover for a month.` }),
        h("p", { class: "af-legend" }, h("i", { class: "af-sw is-live" }), "Your book ", h("i", { class: "af-sw is-promise" }), "What the backtest promised"),
        autoChart("af-slipchart", w => lineChart({ w, h: 230, n: LIVE_N + 1, xt: [0, 6, 12, 18, 24], xl: xLab, series: liveSeries(), tip: true, tl: tLab, title: "Your book since launch against the backtest's promise" })));
    }
    const list = tested().filter(s => s.best != null).sort((a, b) => b.best - a.best).slice(0, 10);
    if (!list.length) return null;
    return h("div", { class: "af-slipwrap" },
      h("p", { class: "af-slipcap", text: "Every signal you backtested: the dot is its best in-sample Sharpe ratio, the ring is its holdout. The gap is what the search added." }),
      h("p", { class: "af-legend" }, h("i", { class: "af-sw is-dot" }), "In sample ", h("i", { class: "af-sw is-ring" }), "Holdout"),
      autoChart("af-slipchart", w => dumbbell(w, list)));
  }
  function finish(kind) {
    if (S.over) return;
    S.over = true;
    const sr = L ? liveSR() : null;
    const e = ENDS[kind];
    const c = { sr, claimed: S.claimed };
    render();
    const worst = L && L.rets.length ? Math.min(...L.rets) : null;
    G.end({
      ending: kind, title: e.title, tone: e.tone, verdict: e.verdict(c), score: L ? Math.round(sr * 100) / 100 : null,
      stats: [
        { label: "Backtests run", value: num(S.trials) },
        { label: "Best in-sample Sharpe", value: S.bestEver == null && !S.claimed ? "None" : f2(Math.max(S.bestEver ?? -9, S.claimed || -9)) },
        { label: "Live Sharpe", value: L ? f2(sr) : "Nothing went live" },
        { label: "Worst month", value: worst == null ? "None" : pcs(worst) },
      ],
      extra: slipChart(),
      sections: [
        { title: "How your run went", html: recap() },
        { title: "What really happened", html: FACTS },
        { title: "The lesson", html: e.lesson(c) + LESSON },
      ],
      links: [{ href: "../../projects/alpha-combination/", label: "My alpha combination lab" }],
      delay: 1200,
    });
  }

  /* ---------- go ---------- */
  for (const id of ["mom", "rev", "val", "moon", "wthr"]) SIG[id].seen = true;
  setClock();
  render();
  (async function main() {
    await G.intro();
    G.chat.thread("rex");
    G.chat.thread("ottoline");
    G.chat.thread("floor", { title: "The factory floor", group: true, sub: "14 members", avatar: "FF" });
    G.chat.thread("anselm");
    G.chat.thread("barnaby");
    G.tutorial?.([
      { el: () => tiles.best.b.parentElement, text: "Rex wants a backtest above 2. Your best one shows here." },
      { el: () => KEYS.bt.b, act: true, keep: () => [labNote], text: "Momentum is open in the lab. Backtest it." },
      { el: () => tiles.count.b.parentElement, text: "Ottoline counts every backtest you run." },
      { el: ".af-dayrow", text: "Keys cost hours. End the week when you're done." },
    ]);
    for (let w = 0; w < WEEKS; w++) {
      await week(w);
      if (S.over) return;
    }
    const plan = await meeting();
    if (S.over || !plan) return;
    await goLive(plan);
  })();
})();

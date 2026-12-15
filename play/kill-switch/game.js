/* Kill Switch. You run electronic trading at Ferncastle Securities (invented) on the morning a stock exchange
   opens a pool for retail orders. Overnight the new router code reached seven of your eight order routers.
   The real case behind it is Knight Capital, 1 August 2012. Every person and firm in the game is made up;
   the facts in the post-mortem are not.
   Sources for "What really happened": the SEC's order against Knight Capital Americas LLC (October 2013) and
   Knight Capital Group's own statements of August 2012, as listed in the builder brief. Everything inside the
   game (Ferncastle's capital, share price, the stocks, the discount on the block sale) is invented. */
(function () {
  "use strict";
  const { h, money, clamp, box, meter, kv, spark, num } = Term;
  const m$ = (v, dp) => money(v, dp == null ? {} : { dp });
  const neg = v => (v > 0.5 ? "-" + money(v) : "$0");

  const G = Term.game({
    slug: "kill-switch",
    title: "Kill Switch",
    kicker: "One morning, eight order routers, one of them wrong",
    logline: "You run electronic trading at Ferncastle Securities, a market maker. Today the Eastern Stock Exchange opens a new pool for retail orders. At 3 am your release engineer copied the new routing code to all eight of your order routers. Probably all eight. The market opens at 9:30.",
    clock: { startOfDay: 7 * 60 + 30, days: ["Wed"], msPerMinute: 2400, speeds: [1, 2, 4] },
    castOrder: ["marcus", "ronnie", "ingrid", "gus", "clifford", "vernon", "tasha", "lyle"],
    cast: {
      marcus: { name: "Desmond Prescott", role: "Chief technology officer", firm: "Ferncastle Securities", bio: "Says the launch is fully tested. Has a slide that says “Fully tested”.", mood: "smug",
        face: { skin: 0.3, hair: "slick", hairTone: 0.12, top: "blazer", tie: false, jaw: 0.72, mouth: 0.65, age: 0.42, brows: 0.45 } },
      ronnie: { name: "Ronnie Szabo", role: "Release engineer", firm: "Ferncastle Securities", bio: "Copied the new code to eight servers at 3 am. Is fairly sure it was eight.", mood: "sad",
        face: { skin: 0.22, hair: "mop", hairTone: 0.32, top: "hoodie", tie: false, beard: "stubble", age: 0.18, head: 0.4 } },
      ingrid: { name: "Margit Solberg", role: "Head of compliance", firm: "Ferncastle Securities", bio: "Signs the form that says the firm can stop its own orders. Would like to see it done once.",
        face: { skin: 0.06, hair: "bob", hairTone: 0.78, glasses: "square", top: "blazer", tie: false, age: 0.62, mouth: 0.35, brows: 0.65 } },
      gus: { name: "Gus Moretti", role: "Head trader", firm: "Ferncastle Securities", bio: "Has watched screens since prices were quoted in fractions. Has never seen a screen do this.",
        face: { skin: 0.36, hair: "buzz", hairTone: 0.55, top: "vest", tie: false, jaw: 0.88, nose: 0.75, age: 0.56, headset: true } },
      clifford: { name: "Clifford Ames", role: "Chief executive", firm: "Ferncastle Securities", bio: "Flying to Phoenix to speak on a panel about trust in markets. Will not pay $34 for the plane's Wi-Fi.", mood: "smile",
        face: { skin: 0.14, hair: "receding", hairTone: 0.86, age: 0.78, top: "suit", tie: true, jaw: 0.6, head: 0.6, brows: 0.5 } },
      vernon: { name: "Vernon Achebe", role: "Market operations", firm: "Eastern Stock Exchange", bio: "Watches every firm's share of the exchange's volume. Today he is watching yours.",
        face: { skin: 0.88, hair: "bald", hairTone: 0.2, glasses: "round", top: "suit", tie: true, age: 0.6, brows: 0.62, jaw: 0.55 } },
      tasha: { name: "Tasha Bloom", role: "Head of order routing", firm: "Larkspur Brokerage", bio: "Sends you the orders of four million retail customers. Can send them somewhere else by lunch.",
        face: { skin: 0.62, hair: "ponytail", hairTone: 0.05, top: "turtleneck", tie: false, earring: true, age: 0.34, mouth: 0.45 } },
      lyle: { name: "Lyle Fenwick", role: "Developer, retired", firm: "formerly Ferncastle Securities", bio: "Wrote the Perpetual Peg order type in 2003. Lives on a houseboat with a landline and a heron.",
        face: { skin: 0.18, hair: "short", hairTone: 0.95, beard: "full", cap: true, top: "sweater", tie: false, age: 0.9, glasses: "thick" } },
      bea: { name: "Bea Okonjo", role: "Trader", firm: "Ferncastle Securities", extra: true,
        face: { skin: 0.72, hair: "curly", hairTone: 0.05, top: "sweater", tie: false, age: 0.28, headset: true } },
      celeste: { name: "Celeste Dunmore", role: "Managing partner", firm: "Ironbark Partners", extra: true, mood: "smug",
        face: { skin: 0.45, hair: "long", hairTone: 0.1, top: "blazer", tie: false, earring: true, age: 0.48, mouth: 0.4 } },
      nadia: { name: "Paola Brennan", role: "Head of program trading", firm: "Montclair Brothers", extra: true,
        face: { skin: 0.28, hair: "bun", hairTone: 0.35, glasses: "round", top: "suit", tie: false, age: 0.4 } },
    },
    me: { name: "You" },
    tabs: { stage: "Desk", chat: "Chat", side: "Firm" },
    wire: "News", wireTitle: "News wire",
    how: [
      "Before the 9:30 open, look around. The <b>inbox</b>, the <b>deploy log</b> and the <b>servers</b> each have something to tell you, and checking takes time.",
      "After the open the clock slows down. While something is running away, every minute costs money, and every fix has a side effect.",
      "Your colleagues have opinions, and the keys on your desk act on them. Some of them are right.",
      "Answer messages with the number keys. Space pauses; the clock runs at 1×, 2× or 4×.",
    ],
    endings: [
      { id: "quiet", title: "A quiet Wednesday", hint: "Somebody should read one of those alert emails before the open, and then check the servers." },
      { id: "kill", title: "Kill switch", hint: "Stop everything within a few minutes of the open. Then find out what you stopped." },
      { id: "surgical", title: "One server", hint: "Find the server that is sending the orders, and take only that one out." },
      { id: "rescued", title: "Rescued", hint: "Let it run until somebody else stops it." },
      { id: "rollback", title: "Rollback", hint: "The trouble started when the new code went live. Undo the new code, and wait." },
      { id: "erroneous", title: "Clearly erroneous", hint: "Ask the exchange to cancel the trades, and stay on the line." },
      { id: "unplugged", title: "Unplugged", hint: "There is a cable in the comms room labelled DO NOT UNPLUG." },
    ],
    score: { label: "Smallest loss", better: "lower", fmt: v => money(v) },
  });

  const T = G.time, R = G.rand;
  const say = (who, text, o) => G.chat.say(who, text, o);
  const ask = (who, text, choices, o) => G.chat.ask(who, text, choices, o);
  const OPEN = 120;                                  // 9:30, in game minutes since 7:30
  const M = hhmm => T.m(0, hhmm);
  const NEW = "4.2.0", OLD = "3.9.12";
  const LOSS_PM = 7.0e6;                             // trading loss a minute, per server running Perpetual Peg
  const GROSS_PM = 148e6;                            // unwanted positions a minute, per server
  const EXEC_PM = 89000, SHARES_PM = 8.8e6;          // executions and shares a minute, per server
  const CAPITAL = 365e6, MINCAP = 165e6;             // capital this morning; what the firm needs to keep trading
  const NEED = CAPITAL - MINCAP;                     // a loss above this needs outside money
  const RESCUE = 400e6, FRIENDS = 150e6;
  const FAIL = CAPITAL + RESCUE - MINCAP;            // a loss above this, nobody can fix
  const P0 = 11.4, SHARES_OUT = 100e6;               // FERN
  const RATE_PRE = 2400, RATE_RUN = 6500;
  const disc = g => clamp(0.018 + 0.0006 * g / 1e9, 0.018, 0.045);   // Montclair's discount for one block

  /* ---------- the firm ---------- */
  const S = {
    phase: "pre",                                    // pre | open | incident | after | over
    bad: R.int(0, 7),
    srv: [],
    flag: true, routing: true, exCut: false, dark: false, unplugged: false,
    rollback: "none", rolledLive: false, rollAt: null,
    E: { alert: false, log: false, builds: false, lyle: false, trace: false },
    buildsAt: null, buildsShown: false, traceAt: null, lyleState: "none", lyleAt: null,
    loss: 0, gross: 0, long: 0, short: 0, nLong: 0, nShort: 0, execs: 0, shares: 0, active: 0,
    runMin: 0, hiShare: 0, maxK: 0, firstRun: null, stopAt: null, stopBy: null, lastCause: null, stopPending: false,
    share: 0.03, rate: 0, hist: [], peakGross: 0,
    lantern: 100, lanternGone: false, tashaAway: false, offMin: 0,
    fern: P0,
    alerts: 0, alertsRead: 0, mail: [],
    ronnie: "desk", killTested: false, killTest: "none", attest: null, checklist: null, goNoGo: null, wifi: null,
    phone: false, phoneMin: 0, phoneStart: null, cancelled: [], cancelledLoss: 0,
    pulls: [], restarts: 0, keptOff: false,
    pos: null, posCost: 0, raise: null, final: 0, failed: false,
    busy: {}, said: {}, nextDesk: 0, over: false,
  };
  for (let i = 0; i < 8; i++) S.srv.push({ name: "rtr-0" + (i + 1), build: i === S.bad ? OLD : NEW, out: false, pulling: false, rolled: false });
  const BAD = () => S.srv[S.bad].name;

  /* ---------- the stocks in the Retail Pool: 154 of them, all invented ---------- */
  const NAMED = [
    ["TFSH", "Amalgamated Tinned Fish"], ["GRVL", "Great Lakes Gravel"], ["KNOB", "Ohio Valley Doorknob"], ["UMBR", "Consolidated Umbrella"],
    ["PLNK", "Plank & Sons Lumber"], ["BEIG", "Beige Paint Holdings"], ["SPRK", "Sparkwell Spark Plugs"], ["GLUE", "National Adhesives"],
    ["CRTN", "Carton Corp. of America"], ["MOOR", "Moorland Dairies"], ["BRIK", "Allied Brick"], ["SOCK", "Hosiery Trust"],
    ["DUCT", "Ductwork Partners"], ["RIVT", "Western Rivet"], ["CORK", "Cork & Bottle Industries"], ["HNGR", "Coat Hanger Group"],
    ["SILO", "Prairie Silo"], ["ASPH", "Asphalt Systems"], ["FERY", "Harbour Ferry Lines"], ["WICK", "Candlewick Brands"],
    ["LDDR", "Stepwise Ladders"], ["TWNE", "Twine & Rope"], ["MUFN", "Muffin Bros. Bakeries"], ["GUTR", "Gutterline Homes"],
    ["NAIL", "Bolt & Nail Hardware"], ["MULE", "Packmule Logistics"], ["LTHR", "Lather Labs"], ["VELV", "Velvet Curtain Co."],
    ["TRBN", "Turbine Mutual"], ["BUOY", "Buoyant Marine"], ["QUIL", "Quill Office Supply"], ["ANVL", "Anvil Forge Works"],
    ["PRSM", "Prism Glassworks"], ["OATS", "Golden Oat Mills"], ["CHIM", "Chimney Sweep Services"], ["PEAR", "Pearwood Orchards"],
    ["FLNL", "Flannel Mills"], ["TOLG", "Tollgate Bridges"], ["WAXF", "Wax Fruit International"], ["DRMH", "Drumhead Percussion"],
  ];
  const ADJ = ["Allied", "Consolidated", "Keystone", "Prairie", "Atlantic", "Pioneer", "Midland", "Coastal", "Granite", "Union", "Summit", "Harbor", "Liberty", "Northern", "Delta", "Frontier"];
  const NOUN = ["Gravel", "Twine", "Hinge", "Gutter", "Biscuit", "Pallet", "Mattress", "Thimble", "Valve", "Bucket", "Kettle", "Barrel", "Funnel", "Shingle", "Doormat", "Ladle"];
  const SUF = ["Holdings", "Industries", "Group", "Corp.", "& Co.", "Trust"];
  const STOCKS = [];
  const seen = new Set();
  const mk = (t, n, named) => {
    while (seen.has(t)) t = t.slice(0, 3) + String.fromCharCode(65 + R.int(0, 25));
    seen.add(t);
    STOCKS.push({ t, n, px: Math.round(R.range(4, 90) * 100) / 100, side: R.chance(0.52) ? 1 : -1, w: -Math.log(1 - R.next()) * (named ? 1.7 : 1), val: 0, sh: 0, pnl: 0, on: false, cxl: false });
  };
  for (const [t, n] of NAMED) mk(t, n, true);
  while (STOCKS.length < 154) {
    const a = R.pick(ADJ), b = R.pick(NOUN);
    mk((a.slice(0, 2) + b.slice(0, 2)).toUpperCase(), `${a} ${b} ${R.pick(SUF)}`, false);
  }
  const ORDER = R.shuffle(STOCKS.map((_, i) => i));
  const top = n => STOCKS.filter(s => s.on && s.val > 0).sort((a, b) => b.val - a.val).slice(0, n);
  const topName = () => { const t = top(1)[0]; return t ? t.n : NAMED[0][1]; };

  /* ---------- helpers ---------- */
  const preOpen = () => T.now() < OPEN;
  const pegBoxes = () => S.srv.filter(s => !s.out && s.build === OLD).length;   // servers that read the flag the old way
  const live = () => S.flag && S.routing && !S.exCut;
  const runK = () => (!preOpen() && S.phase !== "pre" && S.phase !== "over" && live() ? pegBoxes() : 0);
  const exitCost = () => S.gross * disc(S.gross);
  const lossNow = () => S.loss + exitCost();
  const evidence = () => S.E.alert && (S.E.lyle || S.E.builds || S.E.log);
  const ronnieWhere = () => ({ desk: "Under his desk, asleep", awake: "At his desk, awake", home: "At home, asleep", woken: "At home, logged in" })[S.ronnie];
  // Ronnie does the work on the servers. From home, the first job waits for him to wake up and log in.
  function ronnieDelay(base) {
    if (S.ronnie === "home") { S.ronnie = "woken"; say("ronnie", "was asleep. logging in from home. my laptop wants to install 31 updates first", { mood: "sad" }); return base + 8; }
    if (S.ronnie === "desk") S.ronnie = "awake";
    return base;
  }
  const busyNow = () => S.over || S.phone || S.dark || S.phase === "after";

  /* ---------- the inbox ---------- */
  const ALERTS = {};                                 // 97 emails before the open if nothing changes
  ALERTS[31] = 4;
  const extra = new Set(R.shuffle(Array.from({ length: 88 }, (_, i) => 32 + i)).slice(0, 5));
  for (let t = 32; t < OPEN; t++) ALERTS[t] = 1 + (extra.has(t) ? 1 : 0);
  let mailN = 0;
  function mail(o) {
    const m = Object.assign({ id: ++mailN, at: T.short(), read: false }, o);
    S.mail.push(m);
    if (S.mail.length > 400) S.mail.splice(S.mail.findIndex(x => x.kind === "alert"), 1);
    return m;
  }
  function addAlerts(n) {
    for (let i = 0; i < n; i++) {
      S.alerts++;
      mail({ kind: "alert", from: "heron-alerts", subj: "HERON: PPEG disabled", pid: 3117, ord: (7731 + S.alerts).toString(16) });
    }
  }
  const NOTES = [
    [1, "Desmond Prescott", "Retail Pool launch: fully tested!", "<p>Team, the new HERON router code (4.2.0) is on all eight routers for today's Retail Pool launch. The regression suite passed in the test environment. Fully tested. Drinks on Friday.</p><p>Desmond</p>"],
    [3, "Cafeteria", "Wednesday is waffle day", "<p>The waffle iron has been repaired. The waffles have not.</p>"],
    [6, "Facilities", "The comms room", "<p>Whoever keeps unplugging the coffee machine in the comms room: it shares a power strip with something important. Please stop.</p><p>Facilities</p>"],
    [18, "IT service desk", "Your password expires today", "<p>Your new password cannot be any of your last 24 passwords, your name, or the word “password”. Including with a 1 on the end.</p>"],
    [25, "Margit Solberg", "Quarterly market access attestation", "<p>Please initial section 4 by 9:00: <i>“The firm maintains controls reasonably designed to prevent the entry of erroneous orders, including a tested means of stopping all order flow.”</i></p><p>Margit</p>"],
    [47, "HR", "Fire drill moved to Thursday", "<p>The 11:00 fire drill is moved to Thursday because of the Retail Pool launch. Please do not leave the building today, even if it is on fire.</p>"],
    [74, "Larkspur Brokerage", "Retail Pool routing confirmation", "<p>Larkspur Brokerage will route marketable retail orders to Ferncastle's Retail Pool connection from 9:30. Four million customers. Please confirm you are ready. You said you were ready.</p>"],
    [96, "Ronnie Szabo", "deploy report", "<p>deploy finished 03:12. 8 of 8 OK. log attached (heron_deploy_0312.log)</p><p>going to sleep now</p>"],
  ];
  /* ---------- one game minute ---------- */
  function sumBook() {
    let L = 0, Sh = 0, nl = 0, ns = 0;
    for (const s of STOCKS) if (s.val > 0) { if (s.side > 0) { L += s.val; nl++; } else { Sh += s.val; ns++; } }
    S.long = L; S.short = Sh; S.gross = L + Sh; S.nLong = nl; S.nShort = ns;
    S.peakGross = Math.max(S.peakGross, S.gross);
  }
  // k servers run Perpetual Peg for a minute: each one buys at the offer and sells at the bid in every stock it touches.
  function trade(k) {
    const n = Math.min(STOCKS.length, Math.round(STOCKS.length * (1 - Math.exp(-S.runMin * k / 5))));
    let fresh = 0;
    while (S.active < n) {
      const s = STOCKS[ORDER[S.active++]];
      s.on = true;
      if (fresh++ < 2 && !S.dark) mail({ kind: "risk", from: "risk-monitor", subj: `Position limit breached: ${s.t}`, stock: s.t });
    }
    const noise = clamp(1 + R.gauss() * 0.18, 0.55, 1.5);
    const lAdd = LOSS_PM * k * noise, gAdd = GROSS_PM * k * R.range(0.85, 1.15);
    let wsum = 0;
    for (const s of STOCKS) if (s.on) wsum += s.w;
    for (const s of STOCKS) if (s.on) { const f = s.w / wsum; s.val += gAdd * f; s.sh += gAdd * f / s.px; s.pnl -= lAdd * f; }
    S.loss += lAdd;
    S.execs += EXEC_PM * k * R.range(0.9, 1.1);
    S.shares += SHARES_PM * k * R.range(0.9, 1.1);
    const before = exitCost();
    sumBook();
    S.rate = S.rate * 0.5 + (lAdd + exitCost() - before) * 0.5;
  }

  function step(t) {
    if (t < OPEN) {
      const n = ALERTS[t];
      if (n && S.flag && S.routing) { const k = pegBoxes(); if (k) addAlerts(n * k); }
      return;
    }
    if (S.phase === "pre" || S.phase === "over") return;
    const k = runK();
    if (k > 0) {
      if (S.firstRun == null) startIncident(t);
      if (S.phase === "after") S.phase = "incident";
      S.stopPending = false;
      S.runMin++;
      S.maxK = Math.max(S.maxK, k);
      if (S.srv.some(s => s.rolled && !s.out)) S.rolledLive = true;
      trade(k);
      S.share = 0.03 + 0.97 * (1 - Math.pow(0.88, k));
      if (S.share >= 0.4) S.hiShare++;
      if (!S.tashaAway && t >= (S.tashaFrom || OPEN)) S.lantern -= 0.8 * Math.min(k, 3);
      if (S.runMin >= 50 || S.hiShare >= 10 || (S.dark && t >= S.darkAt + 10)) exchangeCuts();
    } else {
      S.share += (0.03 - S.share) * 0.5;
      S.rate *= 0.4;
      if (S.phase === "incident" && !S.stopPending) { S.stopPending = true; S.stopAt = t; S.stopBy = S.lastCause || "exchange"; T.after(2, settle); }
      if (!S.routing && !S.exCut) { S.offMin++; S.lantern -= 2.5; }
      else S.lantern = Math.min(100, S.lantern + 0.15);
    }
    S.lantern = Math.max(0, S.lantern);
    const target = P0 * Math.max(0.12, 1 - 1.7 * lossNow() / (P0 * SHARES_OUT));
    S.fern = Math.max(0.5, S.fern + (target - S.fern) * 0.25 + R.gauss() * S.fern * 0.004);
    if (S.firstRun != null && S.phase !== "after") S.hist.push(lossNow());
  }

  function exchangeCuts() {
    if (S.exCut) return;
    S.exCut = true; S.lastCause = "exchange";
    G.news("Eastern Stock Exchange disconnects Ferncastle Securities' order routers", { flash: true });
    if (!S.dark) say("vernon", "We've disconnected your routers from the exchange. All of them. You can reconnect when you can tell me, in one sentence, what happened.", { mood: "angry" });
  }
  function lanternLeaves() {
    S.lanternGone = true;
    G.news("Larkspur Brokerage moves its retail orders away from Ferncastle Securities");
    say("tasha", S.routing ? "We're routing our customers' orders to another market maker. For the rest of the week. Maybe the year. Nothing personal: I have four million people and one of them is my mother." : "Your connection has rejected every order we've sent for twenty minutes. We've moved our flow somewhere else. Call me when you have a market again.", { mood: "angry" });
  }
  function settle() {
    if (S.over || S.phase !== "incident" || runK() > 0) return;
    aftermath();
  }

  /* ---------- the trading desk chat ---------- */
  const DESK = {
    early: [["bea", "We just sold 400,000 shares of {any}. I didn't know {any} was public"],
      ["gus", "Every stock we're long is going up and every stock we're short is going down. We're the reason"], ["bea", "Risk system says we've breached our limits. It says so in an email. A polite email"],
      ["gus", "Somebody is paying the offer and hitting the bid in every name on my screen. It's us, isn't it"], ["bea", "Someone on a message board just called us 'the whale'. I don't think it's a compliment"]],
    bad: [["gus", "We're the biggest holder of {top} in the world now. I checked. I've never held {top}"], ["bea", "My mother texted 'is this you' with a link to the news"],
      ["gus", "The prints are coming so fast my screen is just a colour now"], ["bea", "{any} is up 9% today. We did that. Nobody has ever wanted {any} this much"],
      ["gus", "Twenty-six years in this job and I've never wanted a stock to stop going up"], ["bea", "Our own stock is on my screen next to {top}. One of them is going up"],
      ["gus", "A broker just called to ask if we know something about {any}. I told him we know nothing about anything"], ["bea", "Risk system has sent me 900 emails. I've started reading them as a kind of poem"],
      ["gus", "The guys at the bagel place downstairs are watching our stock on the TV. They look worried for us"], ["bea", "I just bought {any} and I'm not even touching my keyboard. Nobody is. That's the problem"]],
    fast: [["gus", "IT JUST GOT FASTER. WHY DID IT GET FASTER"], ["bea", "We're half the volume on the whole exchange. Half"],
      ["gus", "Whatever we did a few minutes ago, undo it"], ["bea", "The blotter can't keep up. It's showing positions from two minutes ago, and those were already a lot"]],
  };
  function deskLine() {
    const b = runK() >= 3 ? "fast" : lossNow() > 1e8 ? "bad" : "early";
    S.said[b] = S.said[b] || [];
    const left = DESK[b].filter((_, i) => !S.said[b].includes(i));
    if (!left.length) return;
    const line = R.pick(left);
    S.said[b].push(DESK[b].indexOf(line));
    const on = STOCKS.filter(s => s.on);
    say(line[0], line[1].replace(/\{top\}/g, topName()).replace(/\{any\}/g, (on.length ? R.pick(on) : STOCKS[0]).n), { thread: "desk" });
  }
  const MILESTONES = [
    [3e7, "Unusual volume in dozens of stocks at the open; traders point to one market maker", false],
    [1e8, "Ferncastle Securities shares fall as traders blame its systems for erratic trading", false],
    [2e8, "Ferncastle's losses from erratic trading top $200m, people familiar say", true],
    [4e8, "Ferncastle's losses may exceed its capital, analysts say", true],
    [6e8, "Ferncastle's clearing firm 'reviewing its exposure'", true],
  ];
  function checks(t) {
    if (S.over) return;
    if (S.lantern <= 0 && !S.lanternGone && S.phase !== "pre") lanternLeaves();
    if (S.phase === "incident" && runK() > 0 && t >= S.nextDesk && !S.dark && !S.over) { deskLine(); S.nextDesk = t + R.int(4, 6); }
    for (const [lv, txt, fl] of MILESTONES) if (lossNow() >= lv && !S.said["m" + lv]) { S.said["m" + lv] = true; G.news(txt, { flash: fl }); }
  }

  /* ---------- before the open ---------- */
  function script() {
    T.at(0, () => {
      say("marcus", "Morning! Retail Pool goes live at 9:30. The new router code is on all eight routers. Fully tested.", { mood: "smug" });
      say("ronnie", "deploy finished 3:12am. 8 of 8. going to lie down under my desk for a bit");
    });
    for (const [t, from, subj, body] of NOTES) T.at(t, () => mail({ kind: "note", from, subj, body }));
    T.at(5, cliffordBoards);
    T.at(10, ingridAttest);
    T.at(15, () => { say("gus", "Waffles are rubber again", { thread: "desk" }); say("bea", "Retail Pool day. Larkspur has called twice already and it's 7:45", { thread: "desk" }); });
    T.at(20, tashaMorning);
    T.at(32, () => { if (S.alerts) say("bea", `anyone else getting emails from heron-alerts? 'PPEG disabled'. ${S.alerts} so far`, { thread: "desk" }); });
    T.at(35, ronnieHome);
    T.at(42, () => { if (S.alerts) { say("gus", `I've got ${S.alerts} of those PPEG emails now. Is that a lot? Feels like a lot`, { thread: "desk" }); say("bea", "I made a rule. Mine go straight to a folder called 'Later'", { thread: "desk" }); } });
    T.at(45, checklist);
    T.at(55, () => say("vernon", "Vernon Achebe, market operations at the Eastern Stock Exchange. Confirming Ferncastle is live in the Retail Pool at 9:30. We expect record retail volume. Any problems, call me on this line, not the main desk."));
    T.at(60, () => G.news("Stock futures flat ahead of the open; 14 market makers signed up for the Retail Pool"));
    T.at(72, () => { if (S.alerts > 40) say("bea", `'Later' folder: ${S.alerts}. It's like a pen pal who only knows one sentence`, { thread: "desk" }); });
    T.at(80, () => say("clifford", S.wifi === "wifi" ? "Taxiing. Still not paying for the Wi-Fi. Desmond says we're fully tested. Make me proud." : "Taxiing. Phone going off now. Desmond says we're fully tested. Make me proud.", { mood: "smile" }));
    T.at(88, () => { if (S.attest == null || S.attest === "late") say("ingrid", "Initials on section 4, please. The kill switch one. By 9:00."); });
    T.at(90, () => say("marcus", "Go/no-go at 9:15. I'll need a 'go' from you. Formality.", { mood: "smug" }));
    T.at(98, ronnieHint);
    T.at(105, goNoGo);
    T.at(115, () => { G.news("Five minutes to the open"); say("tasha", "Our flow is pointed at you from 9:30. Here we go."); });
    T.at(OPEN, marketOpens);
    T.at(OPEN + 15, quietCheck);
  }

  async function cliffordBoards() {
    const a = await ask("clifford", "Boarding for Phoenix. I'm on a panel at 2 about trust in markets. The Wi-Fi on this plane is $34 and I'm not paying that on principle. Anything I should know before I go dark?", [
      { id: "fine", label: "All quiet. Have a good flight." },
      { id: "wifi", label: "Maybe pay for the Wi-Fi, just in case." },
      { id: "reach", label: "How do I reach you if something goes wrong?" }], { timeout: 40, fallback: "fine", timeoutText: false });
    if (S.over) return;
    S.wifi = a;
    say("clifford", { wifi: "Thirty-four dollars. For Wi-Fi. On a plane I'm already paying for. No.", reach: "Nothing will go wrong. Desmond says it's fully tested. I land around 12:30 your time.", fine: "Excellent. Quiet is what we like." }[a] || "Excellent.");
  }

  async function ingridAttest() {
    let a = await ask("ingrid", "Morning. I need your initials on the quarterly market access attestation. Section 4 says we have “a tested means of stopping all order flow”. That's the kill switch. We have one, yes?", [
      { id: "sign", label: "Yes. Initial it for me." },
      { id: "where", label: "Where is it documented?" },
      { id: "test", label: "Have Ronnie test it before the open." }], { timeout: 70, fallback: "late", timeoutText: false });
    if (a === "where" && !S.over) {
      a = await ask("ingrid", "There's a wiki page from 2009. And Lyle Fenwick made a laminated card before he retired. I've never seen either of them used.", [
        { id: "sign", label: "Good enough. Initial it." }, { id: "test", label: "Then have Ronnie test it before the open." }], { timeout: 50, fallback: "late", timeoutText: false });
    }
    if (S.over) return;
    S.attest = a;
    if (a === "sign") say("ingrid", "Initialled. Section 4: check. Somewhere, a kill switch exists.");
    else if (a === "test") killTest();
  }
  function killTest() {
    if (S.killTest !== "none") return;
    S.killTest = "testing";
    say("ingrid", "Good. I'll initial it once he's done.");
    const d = ronnieDelay(15);
    say("ronnie", `test the kill switch? ok. give me ${d} min. i have to find it first`);
    T.after(d, () => {
      if (S.over) return;
      S.killTest = "done"; S.killTested = true; S.attest = "tested";
      say("ronnie", "found it. the wiki page is wrong, it points at a server we switched off in 2011. lyle's laminated card works. it's taped inside the comms room door. tried it on the test system: about a minute to stop everything");
      say("ingrid", "Tested. I'll initial it. First time in four years I've meant it.", { mood: "smile" });
      render();
    });
  }

  async function tashaMorning() {
    const a = await ask("tasha", "Tasha Bloom, Larkspur. We point our retail flow at your Retail Pool connection at 9:30. Four million customers. You're ready?", [
      { id: "ready", label: "Ready." }, { id: "think", label: "Ready, as far as I know." }, { id: "ten", label: "Could you start at 10:00 instead?" }], { timeout: 45, fallback: "ready", timeoutText: false });
    if (S.over) return;
    if (a === "ten") { S.tashaFrom = M("10:00"); say("tasha", "10:00. You owe me lunch. Not the place with the waffles."); }
    else say("tasha", a === "think" ? "Most honest thing anyone's said to me this week. Ready it is." : "Love it. See you at 9:30.");
  }

  async function ronnieHome() {
    let a = await ask("ronnie", "can i go home? been up since yesterday. the deploy's done, 8 of 8", [
      { id: "home", label: "Go home. Get some sleep." }, { id: "stay", label: "Stay until the open, please." }, { id: "sure", label: "Before you go: are you sure it was eight?" }],
      { timeout: 30, fallback: "home", timeoutText: "Ronnie takes the silence as a yes." });
    if (a === "sure" && !S.over) {
      a = await ask("ronnie", "pretty sure. the script said OK eight times. well, seven OKs and one 'OK (timeout)'. but it still said OK. can i go?", [
        { id: "home", label: "Go home." }, { id: "check", label: "Stay, and compare the builds on all eight." }], { timeout: 30, fallback: "home", timeoutText: "Ronnie takes the silence as a yes." });
    }
    if (S.over) return;
    if (a === "home") { if (S.ronnie === "desk") S.ronnie = "home"; say("ronnie", S.ronnie === "home" ? "thank you. phone on loud. probably" : "can't, i'm doing a thing for you. after that", { mood: "smile" }); }
    else { S.ronnie = "awake"; if (a === "check") buildsFlow(); else say("ronnie", "ok. getting coffee. the machine in the comms room is unplugged again", { mood: "sad" }); }
    render();
  }
  function ronnieHint() {
    if (S.over || S.ronnie !== "awake" || S.E.builds || !S.alerts || !S.flag) return;
    say("ronnie", `hey. those PPEG emails. ${S.alerts} of them and they all come from the same process number, 3117. that's one box, right?`);
  }

  async function checklist() {
    if (S.over) return;
    const body = `<ul class="ks-check"><li>New router code on all routers: <b>8 of 8</b> (deploy log)</li><li>Regression suite: <b>passed</b> (test environment)</li><li>Alerts overnight: <b>none critical</b></li><li>Kill switch: <b>documented</b> (wiki)</li></ul><p>Sign here, Head of electronic trading.</p>`;
    let a = await G.decide({ from: "marcus", mood: "smug", title: "Retail Pool launch readiness", meta: "Checklist, due at the 9:15 go/no-go", body, options: [
      { id: "sign", label: "Sign it" },
      { id: "log", label: "Read the deploy log first" },
      { id: "alerts", label: "Ask about the PPEG emails" },
      { id: "later", label: "Not yet", detail: "Desmond needs it by 9:15." }] });
    if (S.over) return;
    if (a === "log") {
      await deployLog();
      a = await G.decide({ from: "marcus", title: "Retail Pool launch readiness", meta: "Checklist, due at the 9:15 go/no-go", body: "<p>Read it? Great. Sign here.</p>", options: [{ id: "sign", label: "Sign it" }, { id: "later", label: "Not yet" }] });
    } else if (a === "alerts") {
      await say("marcus", "PPEG is Perpetual Peg, an order type we retired in 2003. 'Disabled' means it's off, which is what we want. The emails are noise. Fully tested.", { mood: "smug" });
      a = "later";
    }
    if (S.over) return;
    S.checklist = a;
    if (a === "sign") say("marcus", "Signed. Love it.", { mood: "grin" });
  }
  async function goNoGo() {
    if (S.over) return;
    if (!S.flag) { S.goNoGo = "off"; say("marcus", "No go/no-go needed: we're sitting this one out. Clifford is going to love that.", { mood: "sad" }); return; }
    const out = S.srv.filter(s => s.out).map(s => s.name);
    const body = `<dl class="tm-kv"><dt>Routers in service</dt><dd>${8 - out.length} of 8${out.length ? " (" + out.join(", ") + " out)" : ""}</dd><dt>PPEG alerts this morning</dt><dd>${S.alerts}</dd><dt>Retail flag</dt><dd>on</dd><dt>Kill switch</dt><dd>${S.killTested ? "tested this morning" : "documented (wiki)"}</dd></dl><p>“Go” means Ferncastle trades in the Retail Pool from 9:30.</p>`;
    const a = await G.decide({ from: "marcus", mood: "smug", title: "Go/no-go for the Retail Pool", meta: "9:15, fifteen minutes to the open", body, options: [
      { id: "go", label: "Go" },
      { id: "nogo", label: "No-go: turn off the retail flag", detail: "Ferncastle sits out the launch. Desmond will want a reason." }] });
    if (S.over) return;
    S.goNoGo = a;
    if (a === "nogo") await flagFlow(true);
    else say("marcus", "Go! Fully tested. See you on the other side.", { mood: "grin" });
  }

  function marketOpens() {
    if (S.over) return;
    S.phase = "open";
    G.scene("After the open");
    G.news("Opening bell: the Retail Pool goes live", { flash: true, sub: "Eastern Stock Exchange, 9:30" });
    say("gus", "Bell. Here we go.", { thread: "desk" });
    if (runK() === 0) G.objective("<b>Goal</b> The market is open and the Retail Pool is live. Keep an eye on things.");
  }
  function quietCheck() {
    if (S.over || S.firstRun != null) return;
    say("gus", "Quiet open. The Retail Pool's busy, we're busy, nothing's on fire. I'm getting a waffle.", { thread: "desk" });
    T.after(2, () => { if (!S.over && S.firstRun == null) finish(); });
  }

  function startIncident(t) {
    S.firstRun = t; S.phase = "incident"; S.nextDesk = t + 4;
    T.rate(RATE_RUN);
    G.scene("Incident");
    G.objective("<b>Goal</b> Something is trading on its own and losing money every minute. Find it. Stop it.");
    G.chat.thread("bridge", { title: "Incident bridge", group: true, sub: "conference line 4471", avatar: "IB" });
    incidentBeats(t);
  }
  function incidentBeats(f) {
    const at = (dt, fn) => T.at(f + dt, () => { if (!S.over && !S.dark && S.phase === "incident") fn(); });
    at(1, () => { say("gus", `Uh. Why are we buying ${topName()}? A lot of it?`, { thread: "desk", mood: "worried" }); S.nextDesk = f + 4; });
    at(2, () => { say("bea", "Risk system's sending an email for every stock we breach. I'm getting about one a second", { thread: "desk" }); });
    at(3, marcusRollback);
    at(4, vernonFirst);
    at(6, tashaFills);
    at(8, ingridKill);
    at(11, () => { if (runK() > 0) say("gus", `We're long ${money(S.long)} and short ${money(S.short)}. We've never been long more than $50m in our lives.`, { thread: "desk", mood: "shock" }); });
    at(13, () => { if (runK() > 0 && S.rollback === "none") say("marcus", "I still say roll it back. Everything was fine until the new code went in.", { thread: "bridge" }); });
    at(15, cliffordWifi);
  }

  async function marcusRollback() {
    if (S.rollback !== "none" || runK() === 0) return;
    const opts = [
      { id: "roll", label: "Roll it back." },
      { id: "trace", label: "Not yet. Find out what's sending the orders." },
      { id: "kill", label: "Pull the kill switch instead." }];
    if (S.E.lyle) opts.push({ id: "lyle", label: "Lyle says rolling back would make it worse." });
    const a = await ask("marcus", "OK, everybody on the bridge. It started at 9:30, which is exactly when the new code went live. Textbook: roll back the new code on all eight routers. Ronnie can do it in five minutes. Say the word.", opts,
      { thread: "bridge", timeout: 4, fallback: "wait", timeoutText: "Desmond takes your silence as a maybe." });
    if (S.over || S.phase !== "incident") return;
    if (a === "roll") rollbackFlow(true);
    else if (a === "trace") { say("marcus", "Fine. Quickly.", { thread: "bridge", mood: "worried" }); traceFlow(); }
    else if (a === "kill") killFlow();
    else if (a === "lyle") say("marcus", "Who is Lyle? ...Fine. Your call.", { thread: "bridge", mood: "worried" });
  }
  async function vernonFirst() {
    if (runK() === 0) return;
    const a = await ask("vernon", `Vernon, market operations. Ferncastle is ${Math.round(S.share * 100)}% of our volume this morning, in ${S.active} stocks. You're usually about 3%. Is everything all right over there?`, [
      { id: "fine", label: "Everything's fine. Busy launch." },
      { id: "work", label: "We have a problem. We're working on it." },
      { id: "cancel", label: "Can you cancel our trades?" }], { timeout: 5, fallback: "none", timeoutText: "Vernon hangs up. He has other screens to watch." });
    if (S.over) return;
    if (a === "fine") { S.vernonLied = true; say("vernon", "Busy. Sure. I'll keep watching.", { mood: "worried" }); }
    else if (a === "work") say("vernon", "Thanks for telling me. Work faster. If it doesn't stop, we'll have to stop it for you.");
    else if (a === "cancel") phoneFlow();
  }
  async function tashaFills() {
    if (runK() === 0 || S.lanternGone || S.tashaAway) return;
    const a = await ask("tasha", `My customers are getting filled at strange prices. A man in Ohio bought ten shares of ${topName()} at the high of the year and has emailed me eleven times, in capitals. What is going on?`, [
      { id: "on", label: "We have a problem. We're on it." },
      { id: "market", label: "It's the market, not us." },
      { id: "away", label: "Send your orders somewhere else for an hour." }], { timeout: 5, fallback: "none", timeoutText: false });
    if (S.over) return;
    if (a === "away") { S.tashaAway = true; say("tasha", "Done. We route elsewhere until you call me. I'll remember that you told me to.", { mood: "worried" }); }
    else if (a === "market") { S.lantern -= 15; say("tasha", "It's not the market. Your firm's name is on every one of these fills.", { mood: "angry" }); }
    else if (a === "on") say("tasha", "Be on it faster.");
    else { S.lantern -= 10; say("tasha", "Not answering is also an answer.", { mood: "angry" }); }
  }
  function ingridKill() {
    if (runK() === 0) return;
    say("ingrid", S.killTested ? "Ronnie tested the kill switch this morning: Lyle's laminated card. It works. I'm only saying it exists."
      : S.attest === "sign" ? "I initialled a form this morning saying we have a tested way to stop all our orders. Do we? Where is it?"
      : "Do we have a kill switch? I was about to initial a form that says we do.", { mood: "worried" });
  }
  async function cliffordWifi() {
    if (runK() === 0) return;
    const drop = Math.max(1, Math.round((1 - S.fern / P0) * 100));
    const a = await ask("clifford", `The seatback TV says our stock is down ${drop}%. I paid the $34. What is happening?`, [
      { id: "algo", label: "One of our routers is trading on its own. We're stopping it." },
      { id: "glitch", label: "A small technical glitch." },
      { id: "kill", label: "Do I have your OK to stop all our trading?" }], { timeout: 6, fallback: "none", timeoutText: "Clifford's Wi-Fi drops out." });
    S.wifi = "paid";
    if (S.over) return;
    if (a === "kill") say("clifford", "Whatever it takes. I'm rewriting my panel remarks on a napkin. They're getting shorter.");
    else if (a === "glitch") say("clifford", `A small glitch doesn't take ${drop}% off a stock. I'm on a plane, not in a coma. Don't manage me.`, { mood: "angry" });
    else if (a === "algo") say("clifford", "On its own. Who told it it could do that?", { mood: "shock" });
  }

  /* ---------- finding it ---------- */
  const hms = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(x => String(x).padStart(2, "0")).join(":");
  function alertBody(m) {
    const [hh, mm] = m.at.split(":").map(Number);
    const sec = hh * 3600 + mm * 60 + (m.id * 7) % 60;
    return `<pre class="ks-pre">HERON order router    Wed ${hms(sec)}
Event:         PPEG disabled
Order flag:    RP (0x40)
Parent order:  ${m.ord || "7731"}
Process:       heron-route, pid ${m.pid || 3117}
Action taken:  none

This message is automatic. Please do not reply.</pre>`;
  }
  async function readMail(m) {
    if (S.over || S.busy.mail) return;
    S.busy.mail = true;
    try {
      if (!m.read) { m.read = true; if (m.kind === "alert") S.alertsRead++; }
      render();
      if (m.kind === "alert") {
        S.E.alert = true;
        const opts = [{ id: "close", label: "Close" }, { id: "marcus", label: "Ask Desmond what PPEG is" }, { id: "lyle", label: "Find whoever wrote PPEG", disabled: S.lyleState !== "none" }, { id: "ronnie", label: "Ask Ronnie which server sent it" }];
        const a = await G.decide({ title: "HERON: PPEG disabled", meta: `From heron-alerts, ${m.at}. One of ${S.alerts}.`, body: alertBody(m), options: opts, closable: true, closeValue: "close" });
        if (S.over) return;
        if (a === "marcus") say("marcus", preOpen() ? "PPEG is Perpetual Peg, an order type we retired in 2003. 'Disabled' means it's off, which is what we want. It's noise. Fully tested." : "PPEG? Retired in 2003. Not now!", { mood: preOpen() ? "smug" : "angry" });
        else if (a === "lyle") pageLyle();
        else if (a === "ronnie") ronnieWhich();
      } else if (m.kind === "risk") {
        const s = STOCKS.find(x => x.t === m.stock);
        await G.memo({ title: m.subj, meta: `From risk-monitor, ${m.at}. Automated.`, body: `<p>Ferncastle's position in ${s ? s.n : m.stock} is over its limit of $2m. Position now: ${s ? money(s.val) : "large"}.</p><p>The risk system has sent you this email. Sending emails is all the risk system does.</p>`, ok: "Close" });
      } else {
        await G.memo({ title: m.subj, meta: `From ${m.from}, ${m.at}`, body: m.body, ok: "Close" });
      }
    } finally { S.busy.mail = false; render(); }
  }
  async function ronnieWhich() {
    if (S.E.builds || S.busy.builds) { say("ronnie", S.E.builds ? `the build check says ${BAD()}.` : "already checking the builds. hang on"); return; }
    if (S.ronnie === "home" || S.ronnie === "woken") G.chat.sys("Ronnie is at home. You call his mobile.", { thread: "ronnie" });
    const a = await ask("ronnie", "which server? the alert doesn't say. pid 3117 is the router process, every box has one. i'd have to compare the builds on all eight. want me to?", [
      { id: "yes", label: "Yes, compare them." }, { id: "no", label: "Not now." }]);
    if (a === "yes" && !S.over) buildsFlow();
  }

  async function deployLog() {
    if (S.over || S.busy.log) return;
    S.busy.log = true;
    try {
      S.E.log = true;
      const lines = ["03:02:11  deploy heron 4.2.0 to 8 hosts (retail pool)"];
      let s = 3 * 3600 + 2 * 60 + 14;
      for (let i = 0; i < 8; i++) {
        const n = S.srv[i].name;
        if (i === S.bad) {
          lines.push(`${hms(s)}  ${n}  copy 4.2.0 ... timeout after 30s (retries: 0 of 0)`);
          s += 31;
          lines.push(`${hms(s)}  ${n}  restart ... OK (running 3.9.12)`);
        } else {
          lines.push(`${hms(s)}  ${n}  copy 4.2.0 ... OK`);
          s += 52 + (i * 13) % 20;
          lines.push(`${hms(s)}  ${n}  restart ... OK (running 4.2.0)`);
        }
        s += 9 + (i * 7) % 11;
      }
      lines.push("03:12:31  deploy complete: 8 of 8 hosts OK");
      await G.decide({ title: "heron_deploy_0312.log", meta: "Ronnie's deploy script, last night", body: `<pre class="ks-pre ks-log">${lines.map(l => `<span>${l}</span>`).join("")}</pre>`, options: [{ id: "ok", label: "Close" }], wide: true, closable: true });
    } finally { S.busy.log = false; render(); }
  }

  function buildsFlow() {
    if (S.over || S.busy.builds) return;
    S.busy.builds = true;
    const d = ronnieDelay(preOpen() ? 8 : 4);
    S.buildsAt = T.now() + d;
    say("ronnie", `checking the build on each router. about ${d} min`);
    T.after(d, () => {
      S.busy.builds = false;
      if (S.over) return;
      S.E.builds = true; S.buildsShown = true; S.buildsTime = T.now();
      const old = S.srv.filter(s => s.build === OLD).map(s => s.name);
      let txt;
      if (old.length === 1) txt = `${old[0]} is on ${OLD}. the other seven are on ${NEW}. the copy must have timed out on that one last night. the script still said OK. it always says OK`;
      else if (old.length === 8) txt = `all eight are on ${OLD} now. that's the rollback. but ${BAD()} was on ${OLD} before it: its copy timed out last night`;
      else txt = `${old.join(", ")} are on ${OLD}. the rest are on ${NEW}. ${BAD()} never got the new code last night`;
      say("ronnie", txt, { mood: "shock" });
      render();
    });
    render();
  }

  function traceFlow() {
    if (S.over || S.busy.trace) return;
    if (runK() === 0) { say("gus", preOpen() ? "Trace what? Nothing's trading yet. The market opens at 9:30." : "Nothing's running away right now. Nothing to trace.", { thread: "desk" }); return; }
    S.busy.trace = true;
    S.traceAt = T.now() + 4;
    say("gus", "Pulling the router tags off every runaway order. Four minutes. Nobody touch my keyboard.", { thread: "desk" });
    T.after(4, () => {
      S.busy.trace = false;
      if (S.over) return;
      S.E.trace = true; S.traceTime = T.now();
      const on = S.srv.filter(s => !s.out && s.build === OLD).map(s => s.name);
      if (!on.length || runK() === 0) say("gus", `Whatever it was, it's stopped sending. The tags I pulled said ${BAD()}.`, { thread: "desk" });
      else if (on.length === 1) say("gus", `Every runaway order carries the same router tag: ${on[0]}. One server. The other seven are trading normally.`, { thread: "desk", mood: "shock" });
      else say("gus", `Runaway orders are coming from ${on.length} routers now: ${on.join(", ")}. ${BAD()} was the first.`, { thread: "desk", mood: "shout" });
      render();
    });
    render();
  }

  async function pageFlow() {
    if (S.over || S.busy.page) return;
    S.busy.page = true;
    try {
      const a = await G.decide({ title: "Page the people who wrote the code", meta: "HERON order router", body: "<p>The new Retail Pool code was written by a contractor. Perpetual Peg, the order type in the alert emails, was written in 2003 by a developer who has since retired.</p>",
        options: [
          { id: "new", label: "The contractor who wrote the new code", detail: "Contract ended on Friday." },
          { id: "old", label: "Lyle Fenwick, who wrote Perpetual Peg", disabled: S.lyleState !== "none", detail: S.lyleState === "none" ? "Retired in 2009. Lives on a houseboat. Has a landline." : S.lyleState === "paged" ? `Paged. He calls back around ${T.short(S.lyleAt)}.` : "You've already spoken to him." },
          { id: "no", label: "Never mind" }] });
      if (S.over) return;
      if (a === "new") await G.memo({ title: "Automatic reply", meta: "From the contractor", body: "<p><i>I'm hiking the Appalachian Trail until October, with no signal. For anything urgent, please contact Kyle.</i></p><p>Nobody at Ferncastle is called Kyle.</p>", ok: "Close" });
      else if (a === "old") pageLyle();
    } finally { S.busy.page = false; render(); }
  }
  function pageLyle() {
    if (S.lyleState !== "none" || S.over) return;
    S.lyleState = "paged";
    const d = preOpen() ? 18 : 9;
    S.lyleAt = T.now() + d;
    G.chat.sys(`You leave a message with the marina office for Lyle Fenwick. They say he usually calls back within ${d} minutes, tides permitting.`, { thread: "lyle" });
    T.at(S.lyleAt, lyleCall);
    render();
  }
  async function lyleCall() {
    if (S.over || S.dark) { if (S.dark) T.after(15, lyleCall); return; }
    S.lyleState = "talking";
    render();
    const running = runK() > 0;
    await ask("lyle", running ? "Lyle Fenwick. The marina says it's urgent, and your stock is on the TV in the bait shop. Is this about Perpetual Peg?" : "Lyle Fenwick, returning your call. The marina said it was about Perpetual Peg. Nobody has asked me about Perpetual Peg since 2005.", [
      { id: "what", label: "What does Perpetual Peg do?" }, { id: "why", label: "Why would it email us that it's disabled?" }], { pause: true });
    if (S.over) return;
    await say("lyle", "It takes a big parent order and keeps sending small child orders until the whole thing is filled. It counts the fills to know when to stop. In 2005 somebody moved the fill counting into another module. So if it ever ran again, it would never know when to stop.");
    await say("lyle", "The 'disabled' email is the old code seeing its old flag. In my day, the bit you now call the retail flag meant 'use Perpetual Peg'. Every box with your new code reads it as 'retail'. Any box still on the old code reads it as 'go'.");
    S.E.lyle = true;
    const a = await ask("lyle", "", [{ id: "fix", label: "So how do we stop it?" }, { id: "roll", label: "Should we roll back to the old code?" }], { pause: true });
    if (S.over) return;
    if (a === "roll") await say("lyle", "Good lord, no. Put the old code back on all eight while that flag is still on and you'll have eight of them doing it. Hold on, there's a heron on the deck.");
    await say("lyle", "Find the box that's still on the old build and take it out of service, or stop setting the flag. Either one works. And if you need to stop everything, I made a laminated card. It used to be taped inside the comms room door.");
    S.lyleState = "done";
    say("lyle", "The heron's gone. Good luck.", { delay: 900 });
    render();
  }
  /* ---------- stopping it ---------- */
  async function pullFlow(i) {
    const s = S.srv[i];
    if (S.over || s.out || s.pulling || busyNow()) return;
    let swap = null;
    if (preOpen()) {
      const other = S.srv.find(x => x.out || x.pulling);
      if (other) {
        if (other.pulling) { say("ronnie", `still taking ${other.name} out. one at a time`); return; }
        const a = await G.decide({ from: "marcus", title: `Swap ${other.name} for ${s.name}?`, meta: "The launch needs seven routers",
          body: `<p>We need seven routers in service for launch volume. If ${s.name} comes out, ${other.name} goes back in.</p>`,
          options: [{ id: "swap", label: `${other.name} back in, ${s.name} out` }, { id: "no", label: "Leave things as they are" }] });
        if (a !== "swap" || S.over || s.out || s.pulling) return;
        swap = other;
      }
    }
    const d = ronnieDelay(preOpen() ? 4 : 3);
    s.pulling = true; s.pullAt = T.now() + d;
    say("ronnie", `taking ${s.name} out of service${swap ? ` and putting ${swap.name} back in` : ""}. about ${d} min`);
    T.after(d, () => {
      s.pulling = false;
      if (S.over) return;
      s.out = true;
      if (swap) swap.out = false;
      const pre = T.now() < OPEN;
      S.pulls.push({ name: s.name, at: T.now(), bad: i === S.bad, pre });
      if (s.build === OLD) S.lastCause = "server";
      say("ronnie", `${s.name} is out of service.`);
      if (pre && i === S.bad && S.flag) T.after(4, () => { if (!S.over && preOpen()) say("bea", "huh. the PPEG emails stopped", { thread: "desk" }); });
      if (pre && swap && swap.build === OLD && S.flag) T.after(4, () => { if (!S.over && preOpen()) say("bea", "PPEG emails are back. I had a whole four minutes off", { thread: "desk" }); });
      if (!pre && s.build !== OLD) { S.lantern -= 4; if (runK() > 0) T.after(1, () => { if (!S.over && runK() > 0) say("gus", `${s.name}'s out and nothing changed. Whatever it is, it isn't ${s.name}.`, { thread: "desk" }); }); }
      render();
    });
    render();
  }

  async function flagFlow(gate) {
    if (S.over || !S.flag || S.flagging || S.busy.flag || (busyNow() && !gate)) return;
    S.busy.flag = true;
    try {
      if (preOpen()) {
        if (!evidence()) {
          await say("marcus", S.E.alert ? "Pull out of the launch because of emails that say 'disabled'? Disabled is good. No. Fully tested." : "Turn off the retail flag? On launch day? Because of what? No. Fully tested.", { mood: "angry" });
          if (gate) { S.goNoGo = "overruled"; say("marcus", "We're a go.", { mood: "smug" }); }
          return;
        }
        const a = await G.decide({ from: "marcus", mood: "worried", title: "Sit out the Retail Pool launch?", meta: "Turning off the retail flag before the open",
          body: `<p>You'd be the only one of 14 market makers not in the Retail Pool at 9:30. Clifford will ask why, from a plane.</p><p>${S.E.builds ? `I've seen the build check. I hate it, but I can't argue with ${BAD()} being on ${OLD}.` : S.E.lyle ? "Lyle's story about the flag is plausible. I hate that it's plausible." : "The deploy log does say one box restarted on the old build. I hate that it says that."}</p>`,
          options: [{ id: "off", label: "Turn off the flag", detail: "No Retail Pool orders today, so nothing reads the flag, the old way or the new." }, { id: "keep", label: "Keep it on" }] });
        if (a !== "off" || S.over) { if (gate) S.goNoGo = "go"; return; }
      } else {
        const a = await G.decide({ from: "marcus", mood: "angry", title: "Turn off the retail flag?", meta: "In the middle of the launch",
          body: "<p>That pulls us out of the Retail Pool on day one. Vernon will notice. Tasha will notice. The Retail Pool was the whole point of this week.</p>",
          options: [{ id: "off", label: "Turn it off", detail: "About two minutes to push the change to every router." }, { id: "keep", label: "Leave it on" }] });
        if (a !== "off" || S.over) return;
      }
      const d = ronnieDelay(2);
      S.flagging = true;
      say("ronnie", `turning off the retail flag on every router. ${d} min`);
      T.after(d, () => {
        S.flagging = false;
        if (S.over) return;
        S.flag = false; S.flagAt = T.now(); S.lastCause = "flag";
        G.news(T.now() < OPEN ? "Ferncastle Securities sits out the Retail Pool launch" : "Ferncastle Securities pulls out of the Retail Pool after erratic trading");
        say("ronnie", "flag's off everywhere.");
        render();
      });
    } finally { S.busy.flag = false; render(); }
  }

  async function rollbackFlow(fromMarcus) {
    if (S.over || S.rollback !== "none" || busyNow()) return;
    if (!fromMarcus) {
      const a = await G.decide({ from: "marcus", mood: "smile", title: "Roll back the new code?", meta: "All eight routers back to last week's build",
        body: `<p>Seven routers go back to ${OLD}, the build we ran for years. Ronnie can do it in about five minutes.</p><p>The retail flag is set upstream, in the order gateway, so it stays on.</p>`,
        options: [{ id: "roll", label: "Roll it back" }, { id: "no", label: "Not yet" }] });
      if (a !== "roll" || S.over || S.rollback !== "none") return;
    }
    S.rollback = "rolling"; S.rollAt = T.now();
    const wait = ronnieDelay(0);
    say("ronnie", `rolling back to ${OLD}. one box at a time, about five minutes`, { thread: S.firstRun != null ? "bridge" : "ronnie" });
    const order = R.shuffle(S.srv.filter(s => s.build === NEW));
    const when = [1, 2, 2, 3, 4, 4, 5];
    order.forEach((s, j) => T.after(wait + when[j], () => {
      if (S.over) return;
      s.build = OLD; s.rolled = true;
      say("ronnie", `${s.name} rolled back to ${OLD}`, { thread: S.firstRun != null ? "bridge" : "ronnie", quiet: true });
      if (j === order.length - 1) {
        S.rollback = "done"; S.rollDone = T.now();
        if (runK() > 1) T.after(1, () => { if (!S.over && runK() > 1 && !S.dark) say("gus", "IT JUST GOT FASTER. WHAT DID WE DO", { thread: "desk", mood: "shout" }); });
      }
      render();
    }));
    render();
  }

  async function killFlow() {
    if (S.over || !S.routing || S.exCut || S.killing || S.busy.kill || busyNow() || preOpen()) return;
    S.busy.kill = true;
    try {
      const opts = [];
      if (S.killTested) opts.push({ id: "tested", label: "The card Ronnie tested this morning", detail: "About a minute." });
      opts.push(
        { id: "wiki", label: "The wiki page", detail: "“Emergency stop procedure”. Last edited in 2009." },
        { id: "card", label: "The laminated card", detail: "People say it's taped inside the comms room door. Lyle made it." },
        { id: "cable", label: "The cable", detail: "Gus is sure there's one cable in the comms room that turns everything off." },
        { id: "no", label: "Not yet" });
      const a = await G.decide({ from: "ingrid", mood: "worried", title: "Where is the kill switch?", meta: "Section 4 of this morning's attestation",
        body: "<p>Pulling it stops every order Ferncastle sends: the runaway ones, the good ones and every client's. Nobody in the room has ever used it.</p>", options: opts });
      if (a === "no" || a == null || S.over || !S.routing) return;
      if (a === "cable") { await commsRoom(); return; }
      const d = { tested: 1, card: 3, wiki: 8 }[a];
      S.killing = { how: a, at: T.now() + d };
      if (a === "wiki") {
        say("ronnie", "wiki says run stop_all.sh on heron-admin-02. heron-admin-02 was switched off in 2011. looking for a copy of the script", { thread: "bridge" });
        T.after(4, () => { if (!S.over && S.killing) say("ronnie", "found a copy in somebody's home folder. it's called stop_all_FINAL_v2.sh. running it", { thread: "bridge" }); });
      } else if (a === "card") say("gus", "Found the card. Inside the door, under a menu for a Thai place that closed. It says: 'KILL SWITCH. From any router console: heron ctl halt --all. Then call Lyle.'", { thread: "bridge" });
      else say("ronnie", "doing the thing from the card. one minute", { thread: "bridge" });
      T.after(d, () => {
        const how = S.killing && S.killing.how;
        S.killing = null;
        if (S.over || !S.routing) return;
        S.routing = false; S.killAt = T.now(); S.killHow = how; S.lastCause = "kill"; S.kills = (S.kills || 0) + 1;
        G.news("Ferncastle Securities halts all of its order routing", { flash: true });
        say("ronnie", "everything's stopped. every router, every order. even the good ones", { thread: "bridge" });
        render();
      });
    } finally { S.busy.kill = false; render(); }
  }

  async function commsRoom() {
    const a = await G.decide({ from: "gus", title: "The comms room", meta: "A closet with three racks, a coffee machine and a door that doesn't close",
      body: "<p>Gus points at three cables. Nobody on the floor is sure where the routers physically are.</p>",
      options: [
        { id: "grey", label: "The thick grey one labelled DO NOT UNPLUG", detail: "It looks important. Important is what you want." },
        { id: "old", label: "The dusty one labelled ROUTERS (OLD)", detail: "It does say routers." },
        { id: "coffee", label: "The coffee machine", detail: "Gus: “Don't you dare.”" },
        { id: "back", label: "Go back to the desk" }] });
    if (S.over || a === "back" || a == null) return;
    if (a === "old") { S.pulledOld = true; say("gus", "Pulled it. Nothing happened. It goes to a rack that was emptied in 2011.", { thread: "desk", mood: "sad" }); return; }
    if (a === "coffee") { S.coffee = true; say("gus", "You unplugged the coffee machine. During this. I want that on the record.", { thread: "desk", mood: "angry" }); return; }
    if (runK() === 0) { S.blackout = true; G.news("Brief power cut on Ferncastle Securities' trading floor"); say("gus", "That was the floor's power. Lights out for four minutes. Nothing else happened, because nothing was running away. Facilities is coming up with a strongly worded laminated sign.", { thread: "desk", mood: "angry" }); return; }
    lightsOut();
  }
  async function lightsOut() {
    S.unplugged = true; S.dark = true; S.darkAt = T.now();
    if (S.phone) endCall();
    G.sfx("thud");
    render();
    await G.interlude({ kicker: T.label(), title: "Lights out",
      body: "<p>The screens go black. Then the phones. Then the coffee machine, which was on the same power strip.</p><p>The routers are not in this building. They're in a data centre twenty miles away, and they keep trading.</p><p>Somebody finds a flashlight. Nobody can find the exchange's number, because it was on a screen.</p>",
      ok: "Wait in the dark" });
    let guard = 0;
    while (!S.over && !S.exCut && runK() > 0 && guard++ < 90) T.skip(1);
    S.dark = false;
    S.darkMin = T.now() - S.darkAt;
    G.news(S.exCut ? "Power restored at Ferncastle Securities after the exchange cuts it off" : "Power restored on Ferncastle Securities' trading floor", { flash: true });
    say("gus", S.exCut ? "Facilities plugged it back in. While we were in the dark the exchange couldn't reach us, so it disconnected us." : "Facilities plugged it back in. The runaway stopped while we were sitting in the dark, which is the only good news I have.", { thread: "desk", mood: "sad" });
    render();
  }

  /* ---------- the exchange's clearly erroneous review ---------- */
  function endCall() {
    if (!S.phone) return;
    S.phoneMin += T.now() - S.phoneStart;
    S.phone = false;
    G.chat.cancelAsk("vernon", "hang");
    render();
  }
  function cancelTrades(n) {
    const pick = STOCKS.filter(s => s.on && !s.cxl && s.val > 0).sort((a, b) => a.pnl - b.pnl).slice(0, n);
    for (const s of pick) { S.cancelledLoss -= s.pnl; S.loss += s.pnl; s.cxl = true; s.val = 0; s.sh = 0; s.pnl = 0; S.cancelled.push(s.n); }
    sumBook();
    return pick.map(s => s.n);
  }
  async function phoneFlow() {
    if (S.over || S.phone || S.firstRun == null || S.dark || S.phase === "after") return;
    S.phone = true; S.phoneStart = T.now(); S.calls = (S.calls || 0) + 1;
    G.chat.cancelAsk("vernon", "call");                 // an unanswered question from Vernon is overtaken by the call
    render();
    G.chat.open("vernon", true);
    const onHold = async (dm, text) => { G.chat.sys(text, { thread: "vernon" }); await T.wait(dm); return S.phone && !S.over; };
    try {
      let a = await ask("vernon", "Clearly erroneous review. I'll need every trade you want looked at: the stock, the time and the price. How many stocks?", [
        { id: "all", label: `All of them. About ${S.active}.` }, { id: "hang", label: "Hang up" }]);
      if (a !== "all" || !S.phone || S.over) return;
      if (!(await onHold(5, "Vernon puts you on hold. The hold music is a pan-flute version of a song you used to like."))) return;
      a = await ask("vernon", "Our rule looks at how far each trade is from the price just before it. Most of yours are inside the band: bad prices, but believable ones. Those stand. I can review the ones that moved most.", [
        { id: "go", label: "Start with the worst ones." }, { id: "hang", label: "Hang up" }]);
      if (a !== "go" || !S.phone || S.over) return;
      if (!(await onHold(6, "Hold. The pan flute starts the song again from the top."))) return;
      let got = cancelTrades(2);
      a = await ask("vernon", `We've reviewed four stocks. Trades in ${got.length} of them are cancelled as clearly erroneous: ${got.join(" and ")}. The rest stand.`, [
        { id: "more", label: "Keep going." }, { id: "hang", label: "Hang up" }]);
      if (a !== "more" || !S.phone || S.over) return;
      if (!(await onHold(6, "Hold. A recorded voice thanks you for your patience, which it has measured."))) return;
      got = cancelTrades(1);
      await ask("vernon", `Six more reviewed, one more cancelled: ${got.join("")}. That's every stock that qualifies.${runK() > 0 ? " For the record, your router has been sending orders the whole time we've been talking. It bought some of those stocks again." : ""}`, [{ id: "bye", label: "Thank you, Vernon." }]);
    } finally { endCall(); }
  }
  function vernonWatch() {
    if (S.dark || S.phase !== "incident" || runK() === 0) return;
    if (S.hiShare >= 2 && !S.said.vHi) { S.said.vHi = true; say("vernon", `You are ${Math.round(S.share * 100)}% of everything that trades on this exchange. If that's still true in a few minutes, we disconnect you.`, { mood: "angry" }); }
    if (S.runMin >= 25 && !S.said.v25) { S.said.v25 = true; say("vernon", "Twenty-five minutes of this. At fifty, we disconnect you. I'd rather you did it yourselves.", { mood: "worried" }); }
    if (S.runMin >= 42 && !S.said.v42) { S.said.v42 = true; say("vernon", "Eight minutes. I'm not joking about the disconnecting.", { mood: "angry" }); }
  }
  /* ---------- after the bleeding stops ---------- */
  const fixed = () => !S.flag || pegBoxes() === 0;
  async function aftermath() {
    if (S.over || S.phase !== "incident") return;
    S.phase = "after";
    if (S.phone) endCall();
    G.scene("After");
    if (S.stopBy === "kill" && !S.routing && !S.exCut) {
      const resumed = await restartFlow();
      if (S.over || resumed) return;
    }
    const opener = { exchange: "The exchange cut us off.", kill: "Everything's off.", flag: "It stopped.", server: "It stopped." }[S.stopBy] || "It stopped.";
    say("gus", `${opener} My screen stopped. I can hear the air conditioning. We're long ${money(S.long)} in ${S.nLong} stocks and short ${money(S.short)} in ${S.nShort}.`, { thread: "desk", mood: "worried" });
    G.objective("<b>Goal</b> The bleeding has stopped. Now get rid of what it bought, and keep the firm alive.");
    await G.sleep(2200);
    if (S.over) return;
    await positionsFlow();
    if (S.over) return;
    await moneyFlow();
    if (!S.over) finish();
  }

  async function restartFlow() {
    const off = T.short(S.killAt);
    const a = await G.decide({ from: "tasha", mood: "angry", title: "Turn routing back on?", meta: `Ferncastle has rejected every order since ${off}`,
      body: `<p>Every client order sent to Ferncastle is bouncing. Larkspur alone has four million customers, and Tasha has their emails.</p><p>${fixed() ? "The cause is dealt with: nothing on the routers will read the retail flag the old way." : "Nobody has dealt with the cause yet. Whatever ran away is still installed, waiting for routing to come back."}</p>`,
      options: [
        { id: "now", label: "Turn routing back on now", detail: fixed() ? "Clients come back." : "Clients come back. So might the problem." },
        { id: "find", label: fixed() ? "Check once more, then turn it on" : "Find the cause first, then turn it on", detail: S.E.builds || S.E.trace ? `Ronnie already knows: ${BAD()}.` : "Ronnie compares the builds. A few more minutes with clients locked out." },
        { id: "off", label: "Leave it off for the rest of the day", detail: "Nothing can go wrong. Nothing can go right either." }] });
    if (S.over) return false;
    if (a === "off") {
      S.keptOff = true; S.lantern = Math.min(S.lantern, 10);
      say("tasha", "Off for the day. Got it. We'll route elsewhere and see how we feel about you tomorrow.", { mood: "angry" });
      return false;
    }
    if (a === "find" && !fixed()) {
      if (!S.E.builds) { buildsFlow(); let guard = 0; while (!S.E.builds && !S.over && guard++ < 40) await T.wait(1); }
      if (S.over) return false;
      const old = S.srv.filter(s => !s.out && s.build === OLD).map(s => s.name);
      const b = await G.decide({ from: "ronnie", title: "Fix it before routing comes back", meta: "Ronnie's build check",
        body: `<p>Still on the old build: <b>${old.join(", ")}</b>. Those read the retail flag as “run Perpetual Peg”.</p>`,
        options: [
          { id: "pull", label: old.length === 1 ? `Take ${old[0]} out, then turn routing on` : `Take those ${old.length} routers out, then turn routing on`, disabled: old.length >= 8, detail: old.length >= 8 ? "That's all of them." : "The rest carry the load." },
          { id: "flag", label: "Turn off the retail flag, then turn routing on", detail: "Out of the Retail Pool for today. Nothing reads the flag." }] });
      if (S.over) return false;
      if (b === "pull") for (const s of S.srv) { if (!s.out && s.build === OLD) { s.out = true; S.pulls.push({ name: s.name, at: T.now(), bad: s === S.srv[S.bad], pre: false }); } }
      else { S.flag = false; S.flagAt = T.now(); }
      say("ronnie", b === "pull" ? `${old.join(", ")} out of service. ok to turn routing on` : "flag's off everywhere. ok to turn routing on", { thread: "bridge" });
      await T.wait(2);
      if (S.over) return false;
    }
    S.routing = true; S.restarts++;
    S.restartAt = T.now();
    G.news("Ferncastle Securities resumes order routing");
    if (fixed()) { say("tasha", "Orders are going through. I'm still angry, but in a quieter voice.", { mood: "neutral" }); return false; }
    S.resumedUnfixed = (S.resumedUnfixed || 0) + 1;
    S.phase = "incident"; S.stopPending = false;
    T.after(1, () => { if (!S.over && runK() > 0) say("gus", "It's back. It's doing it again. Same stocks, same speed.", { thread: "desk", mood: "shout" }); });
    return true;
  }

  async function positionsFlow() {
    const g = S.gross;
    if (g < 1e6) { S.pos = "none"; S.posCost = 0; return; }
    const block = g * disc(g), coll = 0.15 * g, capLeft = CAPITAL - S.loss;
    const small = g < 1.5e8, canCarry = small || coll <= capLeft - block;
    const a = await G.decide({ from: "nadia", title: "What do you do with the positions?", meta: `Long ${money(S.long)} in ${S.nLong} stocks, short ${money(S.short)} in ${S.nShort}`,
      body: `<p>Paola Brennan at Montclair Brothers will buy the whole book, longs and shorts, in one trade, at a discount. Or you can sell it yourself and carry the risk until it's gone.</p><dl class="tm-kv"><dt>Long</dt><dd>${money(S.long)}</dd><dt>Short</dt><dd>${money(S.short)}</dd><dt>Net</dt><dd>${money(S.long - S.short, { plus: true })}</dd><dt class="tm-sum">Gross</dt><dd class="tm-sum">${money(g)}</dd></dl>`,
      options: [
        { id: "block", label: "Sell it all to Montclair Brothers in one trade", detail: `A ${Term.pct(disc(g))} discount: about ${money(block)}. Done by 4:00.` },
        { id: "work", label: small ? "Let the desk trade out of it this afternoon" : "Work it out over the next three days", disabled: !canCarry,
          detail: small ? "Small enough to unwind quietly. Probably cheaper; you carry the risk until it's gone." : canCarry ? `Probably cheaper. Your clearing firm wants ${money(coll)} of collateral while you hold it.` : `Not allowed: your clearing firm wants ${money(coll)} of collateral to let you hold it overnight, and you have ${money(Math.max(0, capLeft))} of capital left.` }] });
    if (S.over) return;
    if (a === "block") {
      S.pos = "block"; S.posCost = block;
      G.news("Ferncastle Securities sells its unwanted positions to Montclair Brothers in a single trade");
      await say("nadia", "Done. All of it, longs and shorts. A pleasure doing business on a day like this.", { mood: "smile" });
    } else {
      S.pos = "work"; S.posGap = R.chance(0.2);
      S.posCost = g * (0.006 + 0.012 * Math.abs(R.gauss())) + (S.posGap ? g * 0.02 : 0);
      await say("gus", S.posGap ? `Bad news: the market gapped against what we were still holding. Working it out cost ${money(S.posCost)}.` : `Worked it all out. Cost us ${money(S.posCost)}, which is less than I feared and more than I'd like.`, { thread: "desk", mood: S.posGap ? "sad" : "neutral" });
    }
    sumBook();
  }

  async function moneyFlow() {
    S.final = S.loss + S.posCost;
    const left = CAPITAL - S.final;
    if (S.final <= NEED) { S.raise = "none"; return; }
    if (S.final > FAIL && S.rolledLive) {
      S.failed = true; S.raise = "failed";
      await G.memo({ from: "celeste", title: "Ironbark passes", meta: "Wednesday evening",
        body: `<p>You lost ${money(S.final)}. Ferncastle started the day with ${money(CAPITAL)} of capital and needs about ${money(MINCAP)} to keep trading. Ironbark looked at the hole, looked at the ${money(RESCUE)} it was prepared to put in, and went home.</p><p>On Thursday morning your clearing firm stops clearing your trades.</p>`, ok: "Close the firm" });
      return;
    }
    const enough = left + FRIENDS >= MINCAP;
    const a = await G.decide({ from: "celeste", title: "Ironbark Partners would like to help", meta: "Wednesday evening, by phone",
      body: `<p>You lost ${money(S.final)}. Ferncastle started the day with ${money(CAPITAL)} of capital and needs about ${money(MINCAP)} to keep trading. Your clearing firm wants an answer before Monday.</p><p>Celeste's offer: ${money(RESCUE)} for 73% of the firm.</p>`,
      options: [
        { id: "iron", label: `Take Ironbark's ${money(RESCUE)}`, detail: "The firm survives. Today's shareholders keep about a quarter of it." },
        { id: "friends", label: `Ask Clifford's friends for ${money(FRIENDS)} instead`, disabled: !enough, detail: enough ? "They want 40% and a seat on the board. One of them wants to rename the trading floor after himself." : "Not enough to fill the hole." }] });
    if (S.over) return;
    S.raise = a;
    G.news(a === "iron" ? "Ironbark Partners to invest $400m in Ferncastle Securities, taking a 73% stake" : "Ferncastle Securities raises $150m from a group of private investors");
    await say("clifford", a === "iron" ? "I'm told Ironbark owns most of us now. My panel went well, apart from the questions." : "My friends are in. One of them wants the trading floor named after him. I said yes before he finished the sentence.", { mood: "sad" });
  }

  /* ---------- endings ---------- */
  function classify() {
    if (S.firstRun == null) return "quiet";
    if (S.failed) return "rollback";
    if (S.unplugged) return "unplugged";
    if (S.phoneMin >= 15) return "erroneous";
    const small = S.final <= NEED;
    if (S.stopBy === "kill" && small) return "kill";
    if ((S.stopBy === "flag" || S.stopBy === "server") && small) return "surgical";
    return "rescued";
  }
  const fate = () => (S.raise === "iron" ? "Ironbark Partners now owns 73% of it" : S.raise === "friends" ? "Clifford's friends put in $150m for 40% of it" : "it still belongs to its shareholders");
  const STOPWORDS = { kill: "you pulled the kill switch", flag: "you turned off the retail flag", exchange: "the exchange disconnected you",
    get server() { return S.rollback === "none" ? `${BAD()} came out of service` : "the last router on the old code came out of service"; } };
  const FACTS = `<p>Ferncastle Securities is invented. Knight Capital was not. On 1 August 2012 the New York Stock Exchange launched its Retail Liquidity Program. To trade in it, Knight deployed new code to its order router, SMARS, which ran on eight servers. A technician did not copy the new code to one of the eight.</p>
<p>The new code reused a flag that had once switched on an old order type called Power Peg, unused since 2003. On the server without the new code, orders carrying the flag ran Power Peg, which kept sending child orders because the code that counted filled shares had been moved years earlier. Before the open, Knight's systems sent 97 automated emails to staff that mentioned SMARS and an error described as “Power Peg disabled”. Nobody acted on them.</p>
<p>In about 45 minutes after the 9:30 open, the router sent millions of orders and made more than 4 million executions in 154 stocks, trading about 397 million shares. Knight ended up net long about $3.5bn in 80 stocks and net short about $3.15bn in 74. While trying to fix it, staff uninstalled the new code from the seven servers where it had been deployed correctly. With the flag still set, that made those servers run Power Peg too, and made things worse.</p>
<p>Knight sold the whole unwanted position to Goldman Sachs that day. It lost more than $460m (it reported a pre-tax loss of about $440m). Within days it raised $400m from a group of outside investors, who took most of the company, and in 2013 it merged with Getco. In October 2013 the SEC fined Knight $12m, its first case under the market access rule, which requires brokers to have controls to stop erroneous orders.</p>`;
  const ENDS = {
    quiet: { title: "A quiet Wednesday", tone: "good",
      verdict: () => S.flag
        ? `At 9:30 the Retail Pool opened with Ferncastle on seven routers. ${BAD()}, the one still running last week's code, sat out of service with nothing to do. Nothing happened. Nobody will ever know, and nobody will thank you.`
        : "At 9:30 the Retail Pool opened without Ferncastle. Nothing set the retail flag, so nothing read it the old way. Nothing happened. On Thursday Clifford will ask why you sat out the launch, and you'll have to describe a disaster that didn't happen.",
      lesson: () => "<p>Every alert email said the same thing, and the useful question was not whether “disabled” sounds harmless but why a retired order type was talking at all. A reused flag and a deploy that skipped one server are exactly how dead code comes back. The cheapest incident is the one you find in your inbox at 8 am, and the reward for finding it is that nothing happens.</p>" },
    kill: { title: "Kill switch", tone: "good",
      verdict: () => `You pulled the kill switch${S.kills > 1 ? " twice" : ""}, and the router ran away for ${S.runMin} minutes in all. It cost ${money(S.final)} and a morning of your clients' patience${S.lanternGone ? ", including Larkspur's order flow" : ""}. ${S.keptOff ? "You left routing off for the rest of the day." : S.resumedUnfixed ? "You did turn it back on once before the cause was fixed." : "It came back on only after the cause was fixed."}`,
      lesson: () => `<p>When you don't know what is wrong, a way to stop everything is worth more than a diagnosis. It works only if somebody knows where it is and has tried it: ${S.killTested ? "Ronnie had, two hours earlier." : "nobody at Ferncastle had, so you found out during the incident."} Then comes the hard part: turning things back on without turning the problem back on.</p>` },
    surgical: { title: "One server", tone: "good",
      verdict: () => `${S.stopBy === "flag" ? "You turned off the retail flag" : `You took ${BAD()} out of service`} ${S.stopAt - S.firstRun} minutes into the runaway. The loss was ${money(S.final)}: painful, survivable, and Ferncastle still belongs to its shareholders.`,
      lesson: () => "<p>You fixed the cause rather than the symptom: one server on old code, and one flag that meant something different to it. The diagnosis took minutes, and at about $10m a minute every one of them mattered. Everything that would have found it before the open (the alert emails, the deploy log, a build check) was there all morning.</p>" },
    rescued: { title: "Rescued", tone: "bad",
      verdict: () => `The runaway ran for ${S.runMin} minutes and stopped when ${STOPWORDS[S.stopBy]}. It cost ${money(S.final)}. Ferncastle survives because ${fate()}.`,
      lesson: () => "<p>This is close to how the real day went. Most of the loss is time: about $10m for every minute nobody could find the cause or stop the machine. Every automated trading system needs a way to stop it that someone has tested, and somebody with the authority to use it without calling a meeting.</p>" },
    rollback: { title: "Rollback", tone: "bad",
      verdict: () => `You rolled back the new code with the retail flag still on, and ${S.maxK >= 8 ? "all eight routers" : S.maxK + " routers"} ran Perpetual Peg instead of one. The loss came to ${money(S.final)}, more than anyone would put in. Ferncastle closes on Thursday.`,
      lesson: () => "<p>A rollback is a change too. Undoing the new code felt like the safe move, because the trouble started when it went live. But the flag was still being set, and the old code read it the old way. One broken server became eight. The real firm did the same thing and survived it only because it was rescued.</p>" },
    erroneous: { title: "Clearly erroneous", tone: "bad",
      verdict: () => `You spent ${S.phoneMin} minutes on the phone asking the exchange to cancel trades. It cancelled ${S.cancelled.length ? `trades in ${S.cancelled.length} stocks, worth ${money(S.cancelledLoss)}` : "none"}. Meanwhile the router ran for ${S.runMin} minutes and the loss came to ${money(S.final)}${S.final > NEED ? `. Ferncastle survives because ${fate()}` : ""}.`,
      lesson: () => "<p>An exchange's rule for cancelling trades is narrow on purpose: a trade at a bad but believable price stands, because somebody else was on the other side of it in good faith. Asking for cancellations is paperwork for after the bleeding stops, not a way to stop it.</p>" },
    unplugged: { title: "Unplugged", tone: "bad",
      verdict: () => `You pulled the cable labelled DO NOT UNPLUG. It powered the trading floor, not the routers, which kept trading in the dark for ${S.stopAt > S.darkAt ? S.stopAt - S.darkAt : S.darkMin} more minutes until ${STOPWORDS[S.stopBy] || "the exchange disconnected you"}. The loss came to ${money(S.final)}${S.final > NEED ? `, and Ferncastle survives because ${fate()}` : ""}.`,
      lesson: () => "<p>A kill switch nobody has documented is a guess with a cable attached. The routers were in a data centre twenty miles away; the way to stop them was a command on a laminated card. Automated systems need a tested, written way to stop them, and everybody on the floor needs to know where it is.</p>" },
  };
  function recap() {
    const it = [];
    it.push(S.alertsRead ? `You opened ${S.alertsRead === 1 ? "one" : S.alertsRead} of the ${S.alerts} “PPEG disabled” emails.` : S.alerts ? `${S.alerts} emails said “PPEG disabled”. You opened none of them.` : "The PPEG alert emails never got going.");
    if (S.E.log) it.push(`You read the deploy log. It said ${BAD()} timed out and restarted on ${OLD}, above a last line that said “8 of 8 hosts OK”.`);
    it.push(S.E.builds ? `Ronnie's build check found ${BAD()} on the old code at ${T.short(S.buildsTime)}${S.buildsTime < OPEN ? ", before the open" : ""}.` : "Nobody compared the builds on the eight routers.");
    if (S.E.lyle) it.push("Lyle Fenwick explained what the retail flag meant to his old code.");
    it.push(S.killTested ? "Ronnie tested the kill switch before the open." : S.attest === "sign" ? "Margit initialled a form saying the firm had a tested way to stop all its orders. Nobody had tested it." : "Nobody tested the kill switch before the open.");
    const pre = S.pulls.filter(p => p.pre);
    if (pre.length) it.push(`Before the open you took ${pre.map(p => p.name).join(", then ")} out of service${pre.some(p => p.bad) ? "" : "; none of them was the one on the old code"}.`);
    if (S.goNoGo === "nogo" || S.goNoGo === "overruled") it.push(S.goNoGo === "overruled" ? "At the go/no-go you tried to sit out the launch. Desmond wanted evidence and you didn't have enough." : "At the go/no-go you sat out the launch.");
    if (S.rollback !== "none") it.push(S.rolledLive ? `You rolled back the new code at ${T.short(S.rollAt)} with the retail flag still on. Up to ${S.maxK} routers ran Perpetual Peg at once.` : `You rolled back the new code at ${T.short(S.rollAt)}, but the flag was off by the time it mattered, so nothing read it.`);
    if (S.firstRun != null) {
      if (S.E.trace) it.push(`Gus traced the runaway orders to their router at ${T.short(S.traceTime)}.`);
      it.push(`The runaway started at ${T.short(S.firstRun)} and ran for ${S.runMin} minutes in all. It ${S.resumedUnfixed ? "finally " : ""}stopped at ${T.short(S.stopAt)}: ${STOPWORDS[S.stopBy]}.`);
      if (S.resumedUnfixed) it.push("You turned routing back on before the cause was fixed, and it started again.");
      if (S.killAt != null) it.push(S.keptOff ? `Routing was off from ${T.short(S.killAt)} for the rest of the day, and every client order after that was rejected.`
        : `Routing was off from ${T.short(S.killAt)}${S.restartAt > S.killAt ? ` to ${T.short(S.restartAt)}` : ""}, and every client order in between was rejected.`);
      if (S.calls) it.push(`You spent ${S.phoneMin} minutes on the phone with the exchange. It cancelled trades in ${S.cancelled.length} stocks${S.cancelled.length ? " (" + S.cancelled.join(", ") + ")" : ""}.`);
      if (S.unplugged) it.push(`You pulled the cable labelled DO NOT UNPLUG at ${T.short(S.darkAt)}.`);
      if (S.pulledOld) it.push("You also pulled a cable labelled ROUTERS (OLD). It was connected to nothing.");
      if (S.pos === "block") it.push(`You sold everything to Montclair Brothers in one trade, at a discount of ${money(S.posCost)}.`);
      else if (S.pos === "work") it.push(`You worked the positions out yourself, at a cost of ${money(S.posCost)}${S.posGap ? ", including a bad gap in the market" : ""}.`);
      if (S.lanternGone) it.push("Larkspur Brokerage moved its customers' orders to another market maker.");
      if (S.raise === "iron") it.push("Ironbark Partners put in $400m and now owns 73% of Ferncastle.");
      else if (S.raise === "friends") it.push("Clifford's friends put in $150m for 40% of Ferncastle and a trading floor with a new name.");
      else if (S.raise === "failed") it.push("Nobody would put money into the hole. Your clearing firm stopped clearing your trades.");
    }
    return "<ul>" + it.map(x => `<li>${x}</li>`).join("") + "</ul>";
  }
  function slipChart() {
    const hist = S.hist.slice();
    if (hist.length < 2) return null;
    if (S.final) hist.push(S.final);
    const c = spark(null, { len: hist.length, h: 70, min: 0, fill: true, label: "Loss by minute" });
    c.set(hist);
    return h("div", { class: "ks-slipchart" },
      h("p", { text: `Loss by minute from ${T.short(S.firstRun)}, including the cost of getting out: $0 to ${money(S.final)}` }), c.el);
  }
  function finish() {
    if (S.over) return;
    if (S.firstRun == null) S.final = 0;
    else if (!S.final) S.final = S.loss + S.posCost;
    const kind = classify();
    S.over = true; S.phase = "over";
    const e = ENDS[kind];
    render();
    const owners = { iron: "Ironbark, 73%", friends: "Its shareholders, 60%", failed: "Closed", none: "Its shareholders" }[S.raise] || "Its shareholders";
    G.end({
      ending: kind, title: e.title, tone: e.tone, verdict: e.verdict(), score: Math.round(S.final),
      stats: [
        { label: "Loss", value: S.final ? money(S.final) : "$0" },
        { label: "Minutes of runaway trading", value: String(S.runMin) },
        { label: "Unwanted positions at the peak", value: S.peakGross ? money(S.peakGross) : "$0" },
        { label: "Who owns Ferncastle", value: owners },
      ],
      extra: slipChart(),
      sections: [
        { title: "How your run went", html: recap() },
        { title: "What really happened", html: FACTS },
        { title: "The lesson", html: e.lesson() },
      ],
      links: [{ href: "../../projects/hft-sim/", label: "My exchange simulator" }],
      delay: 1600,
    });
  }
  /* ---------- the desk ---------- */
  const head = box(G.el.stage, "Ferncastle Securities", { sub: "Electronic trading desk" });
  const tiles = {};
  const big = h("div", { class: "ks-big" });
  for (const k of ["a", "b", "c", "d"]) { const lab = h("span"), b = h("b"), sm = h("small"); big.append(h("div", null, lab, b, sm)); tiles[k] = { lab, b, sm }; }
  const chartEmpty = h("p", { class: "ks-empty", text: "Nothing has traded yet. The market opens at 9:30." });
  const lossChart = spark(null, { len: 60, h: 56, min: 0, fill: true, label: "Loss by minute since the runaway started" });
  const capL = h("span"), capR = h("span");
  const chartCap = h("p", { class: "ks-cap" }, capL, capR);
  head.body.append(big, h("div", { class: "ks-chart" }, chartEmpty, lossChart.el, chartCap));

  const grid1 = h("div", { class: "ks-grid" });
  G.el.stage.append(grid1);
  const srvBox = box(grid1, "Order routers", { sub: "HERON, 8 servers" });
  const srvRows = S.srv.map((s, i) => {
    const build = h("span", { class: "ks-build" }), st = h("span", { class: "ks-st" });
    const act = h("button", { type: "button", class: "tm-key tm-key--dark ks-mini", onclick: () => pullFlow(i) }, "Take out");
    const row = h("div", { class: "ks-srv" }, h("b", { text: s.name }), build, st, act);
    srvBox.body.append(row);
    return { row, build, st, act };
  });
  const inBox = box(grid1, "Inbox", { sub: "" });
  const inList = h("div", { class: "ks-mails" });
  inBox.body.append(inList);

  const grid2 = h("div", { class: "ks-grid" });
  G.el.stage.append(grid2);
  const diagBox = box(grid2, "Find it", { sub: "Checks take time" });
  const stopBox = box(grid2, "Stop it", { sub: "Every fix has a side effect" });
  function key(parent, label, fn, cls) {
    const lab = h("span", { text: label }), sm = h("small");
    const b = h("button", { type: "button", class: "tm-key" + (cls ? " " + cls : ""), onclick: fn }, lab, sm);
    parent.append(b);
    return { b, lab, sm };
  }
  const diagKeys = h("div", { class: "ks-keys" }), stopKeys = h("div", { class: "ks-keys" });
  diagBox.body.append(diagKeys);
  stopBox.body.append(stopKeys);
  const kLog = key(diagKeys, "Read the deploy log", () => deployLog(), "tm-key--dark");
  const kBuilds = key(diagKeys, "Compare builds", () => buildsFlow(), "tm-key--dark");
  const kTrace = key(diagKeys, "Trace the orders", () => traceFlow(), "tm-key--dark");
  const kPage = key(diagKeys, "Page the code's authors", () => pageFlow(), "tm-key--dark");
  const kFlag = key(stopKeys, "Turn off the retail flag", () => flagFlow(false));
  const kRoll = key(stopKeys, "Roll back the new code", () => rollbackFlow(false));
  const kKill = key(stopKeys, "Pull the kill switch", () => killFlow(), "tm-key--red");
  const kPhone = key(stopKeys, "Ask the exchange to cancel trades", () => (S.phone ? endCall() : phoneFlow()), "tm-key--dark");

  const blotBox = box(G.el.stage, "Positions you didn't mean to have", { sub: "154 stocks in the Retail Pool" });
  const blot = h("div", { class: "ks-blot" });
  blotBox.body.append(blot);

  const firmBox = box(G.el.side, "The firm", { sub: "FERN" });
  const firm = kv(firmBox.body, [["cap", "Capital this morning"], ["loss", "Trading loss"], ["exit", "Cost to get out, est."], ["left", "Capital left", { sum: true }], ["min", "Needed to keep trading"]]);
  const stBox = box(G.el.side, "FERN", { sub: "Ferncastle shares" });
  const stk = kv(stBox.body, [["px", "Last"], ["chg", "Today"], ["mcap", "Market value"]]);
  const prBox = box(G.el.side, "Pressure");
  const pat = v => Math.max(0, Math.round(v)) + " of 100";
  const exM = meter(prBox.body, { label: "The exchange's patience", max: 100, fmt: pat, invert: true, warn: 0.5, bad: 0.75 });
  const lnM = meter(prBox.body, { label: "Larkspur's patience", max: 100, fmt: pat, invert: true, warn: 0.5, bad: 0.75 });
  const volM = meter(prBox.body, { label: "Your share of exchange volume", max: 1, fmt: v => Math.round(v * 100) + "%", warn: 0.1, bad: 0.3 });
  const whoBox = box(G.el.side, "Who's where");
  const who = kv(whoBox.body, [["ceo", "Clifford"], ["cto", "Desmond"], ["rel", "Ronnie"], ["lyle", "Lyle"]]);
  who.el.classList.add("ks-who");

  let inSig = "";
  function renderInbox() {
    const shown = S.mail.slice(-7).reverse();
    const sig = S.mail.length + ":" + shown.map(m => m.id + (m.read ? "r" : "")).join(",");
    if (sig === inSig) return;
    inSig = sig;
    if (!shown.length) inList.replaceChildren(h("p", { class: "ks-empty", text: "Nothing yet." }));
    else inList.replaceChildren(...shown.map(m => h("button", { type: "button", class: "ks-mail" + (m.read ? " is-read" : "") + " is-" + m.kind, onclick: () => readMail(m) },
      h("time", { text: m.at }), h("b", { text: m.from }), h("span", { text: m.subj }))));
    const unread = S.mail.filter(m => !m.read).length;
    inBox.sub(`${unread} unread${S.alerts ? `, ${S.alerts} from heron-alerts` : ""}`);
  }
  function renderBlotter() {
    const rows = top(8);
    if (!rows.length) { blot.replaceChildren(h("p", { class: "ks-empty", text: S.firstRun == null ? "No positions. You make markets; you don't keep things." : "Flat." })); return; }
    blot.replaceChildren(
      h("div", { class: "ks-brow is-head" }, ["Stock", "Company", "Side", "Shares", "Value", "P&L"].map((x, i) => h("span", { class: i === 1 ? "ks-co" : null, text: x }))),
      ...rows.map(s => h("div", { class: "ks-brow" }, h("b", { text: s.t }), h("span", { class: "ks-co", text: s.n }),
        h("span", { class: s.side > 0 ? "up" : "down", text: s.side > 0 ? "Long" : "Short" }), h("span", { text: num(Math.round(s.sh)) }),
        h("span", { text: money(s.val) }), h("span", { class: "down", text: money(s.pnl) }))),
      S.active > rows.length ? h("p", { class: "ks-more", text: `and ${S.active - rows.length} more stocks. Long ${money(S.long)} in ${S.nLong}, short ${money(S.short)} in ${S.nShort}.` }) : null);
  }
  function tile(k, label, value, small, cls) { const x = tiles[k]; x.lab.textContent = label; x.b.textContent = value; x.b.className = cls || ""; x.sm.textContent = small; }

  function render() {
    const t = T.now(), k = runK(), dis = busyNow();
    if (S.firstRun == null) {
      const left = Math.max(0, OPEN - t);
      tile("a", "Time to the open", preOpen() ? `${Math.floor(left / 60)}h ${String(left % 60).padStart(2, "0")}m` : "Open", "the Retail Pool launches at 9:30");
      const out = S.srv.filter(s => s.out).length;
      tile("b", "Routers in service", `${8 - out} of 8`, S.flag ? "retail flag on" : "retail flag off");
      tile("c", "PPEG alerts", String(S.alerts), S.alerts ? `${S.alertsRead} opened` : "none yet", S.alerts > 50 ? "down" : "");
      tile("d", "P&L today", "$0", preOpen() ? "nothing trades before 9:30" : "a normal morning");
    } else {
      tile("a", "P&L today", neg(S.loss), k > 0 ? `losing about ${money(S.rate)} a minute` : S.stopAt != null ? `stopped at ${T.short(S.stopAt)}` : "", S.loss > 1 ? "down" : "");
      tile("b", "Positions you didn't want", money(S.gross), `long ${money(S.long)}, short ${money(S.short)}`);
      tile("c", "Executions", num(Math.round(S.execs)), `${num(S.shares / 1e6, 1)}m shares in ${S.active} stocks`);
      tile("d", "Runaway minutes", String(S.runMin), k > 0 ? `${k} of 8 routers running Perpetual Peg` : "nothing running away", k > 0 ? "down" : "");
      if (!S.E.trace && !S.E.lyle && k > 0) tiles.d.sm.textContent = "something is still sending orders";
    }
    const hist = S.hist, on = hist.length > 1;
    chartEmpty.hidden = on;
    lossChart.el.style.display = on ? "" : "none";
    chartCap.hidden = !on;
    if (on) {
      lossChart.set(hist.length > 60 ? hist.filter((_, i) => i % Math.ceil(hist.length / 60) === 0 || i === hist.length - 1) : hist);
      capL.textContent = `Loss since ${T.short(S.firstRun)}, with the cost of getting out`;
      capR.textContent = money(hist[hist.length - 1]);
    }

    S.srv.forEach((s, i) => {
      const r = srvRows[i];
      r.build.textContent = S.buildsShown ? s.build : "unchecked";
      r.build.className = "ks-build" + (!S.buildsShown ? " dim" : s.build === OLD ? " down" : "");
      let st = s.out ? "Out of service" : s.pulling ? `Coming out at ${T.short(s.pullAt)}` : s.rolled ? "Rolled back" : "In service";
      if (S.E.trace && k > 0 && !s.out && s.build === OLD) st = "Sending runaway orders";
      r.st.textContent = st;
      r.st.className = "ks-st" + (st === "Sending runaway orders" ? " down" : s.out ? " dim" : "");
      r.act.textContent = s.out ? "Out" : "Take out";
      r.act.disabled = s.out || s.pulling || dis || (preOpen() && S.srv.some(x => x.pulling));
      r.row.classList.toggle("is-old", S.buildsShown && s.build === OLD);
    });
    renderInbox();

    kLog.b.disabled = S.over || S.dark || S.busy.log;
    kLog.sm.textContent = S.E.log ? "Read. 3:02 to 3:12 am" : "Ronnie's script, 3:02 to 3:12 am";
    kBuilds.b.disabled = dis || !!S.busy.builds;
    kBuilds.sm.textContent = S.busy.builds ? `Ronnie is checking; done ${T.short(S.buildsAt)}` : S.E.builds ? `Checked at ${T.short(S.buildsTime)}. Again?` : `Ronnie checks all eight: about ${preOpen() ? 8 : 4} min${S.ronnie === "home" ? ", once he's up" : ""}`;
    kTrace.b.disabled = dis || !!S.busy.trace || k === 0;
    kTrace.sm.textContent = S.busy.trace ? `Gus is reading tags; done ${T.short(S.traceAt)}` : k === 0 ? (S.firstRun == null ? "Once something is trading" : "Nothing is running away") : "Gus reads the router tag on each order: 4 min";
    kPage.b.disabled = dis || !!S.busy.page;
    kPage.sm.textContent = S.lyleState === "none" ? "New code: a contractor. Old code: Lyle." : S.lyleState === "paged" ? `Lyle calls back about ${T.short(S.lyleAt)}` : S.lyleState === "talking" ? "Lyle is on the line" : "You've spoken to Lyle";
    kFlag.lab.textContent = S.flag ? "Turn off the retail flag" : "Retail flag is off";
    kFlag.b.disabled = dis || !S.flag || !!S.flagging || !!S.busy.flag;
    kFlag.sm.textContent = S.flagging ? "Pushing it to every router…" : !S.flag ? `Off since ${T.short(S.flagAt)}` : preOpen() ? "Sits out the launch. Desmond has to agree." : "Pulls you out of the Retail Pool. About 2 min.";
    kRoll.lab.textContent = S.rollback === "none" ? "Roll back the new code" : S.rollback === "rolling" ? "Rolling back…" : "Rolled back";
    kRoll.b.disabled = dis || S.rollback !== "none";
    kRoll.sm.textContent = S.rollback === "none" ? `All eight back to last week's ${OLD}. About 5 min.` : S.rollback === "rolling" ? "One router at a time" : `Done at ${T.short(S.rollDone)}`;
    const routed = S.routing && !S.exCut;
    kKill.lab.textContent = routed ? "Pull the kill switch" : "Routing is off";
    kKill.b.disabled = dis || !routed || preOpen() || !!S.killing;
    kKill.sm.textContent = preOpen() ? "Nothing to stop before 9:30" : S.killing ? `Stopping; done ${T.short(S.killing.at)}` : S.exCut ? "The exchange disconnected you" : !S.routing ? `Off since ${T.short(S.killAt)}` : "Stops every order: yours and your clients'";
    kPhone.lab.textContent = S.phone ? "Hang up on the exchange" : "Ask the exchange to cancel trades";
    kPhone.b.disabled = S.over || S.dark || (!S.phone && (dis || S.firstRun == null));
    kPhone.sm.textContent = S.phone ? `On hold for ${T.now() - S.phoneStart} min` : S.firstRun == null ? "Once there are trades to cancel" : "Clearly erroneous review. Vernon's line.";
    stopBox.el.classList.toggle("is-phone", S.phone);

    renderBlotter();

    const exitE = S.pos ? S.posCost : exitCost();
    firm.label("exit", S.pos ? "Cost to get out" : "Cost to get out, est.");
    firm.set("cap", money(CAPITAL));
    firm.set("loss", neg(S.loss), S.loss > 1 ? "down" : "");
    firm.set("exit", neg(exitE), exitE > 1 ? "down" : "");
    const capLeft = CAPITAL - S.loss - exitE;
    firm.set("left", money(capLeft), capLeft < MINCAP ? "down" : "");
    firm.set("min", money(MINCAP), "dim");
    stk.set("px", "$" + S.fern.toFixed(2));
    const chg = S.fern / P0 - 1;
    stk.set("chg", (chg >= 0 ? "+" : "") + (chg * 100).toFixed(1) + "%", chg < -0.005 ? "down" : chg > 0.005 ? "up" : "");
    stk.set("mcap", money(S.fern * SHARES_OUT));
    exM.set(clamp(100 * (1 - Math.max(S.runMin / 50, S.hiShare / 10)), 0, 100));
    lnM.set(S.lantern);
    volM.set(S.share);
    who.set("ceo", t < 80 ? "At the gate" : S.wifi === "paid" ? "On a plane, paid for the Wi-Fi" : t < 360 ? "On a plane, no Wi-Fi" : "In Phoenix");
    who.set("cto", S.rollback !== "none" ? "Says the rollback was textbook" : S.firstRun != null ? "Says roll it back" : "Says it's fully tested");
    who.set("rel", ronnieWhere());
    who.set("lyle", { none: "On a houseboat", paged: "Being fetched by the marina", talking: "On the phone", done: "Back with his heron" }[S.lyleState]);
  }

  /* ---------- go ---------- */
  T.onTick((now, dt) => {
    if (S.over) return;
    for (let i = dt - 1; i >= 0; i--) step(now - i);
    checks(now);
    vernonWatch();
    render();
  });
  render();
  (async function main() {
    await G.intro();
    G.chat.thread("marcus");
    G.chat.thread("ronnie");
    G.chat.thread("desk", { title: "Trading desk", group: true, sub: "Gus, Bea and 14 others", avatar: "TD" });
    G.scene("Before the open");
    G.objective("<b>Goal</b> The Retail Pool opens at 9:30. Make sure Ferncastle is ready for it.");
    G.news("Eastern Stock Exchange launches its Retail Pool for retail orders at today's open", { at: "07:30" });
    script();
    T.start();
    G.tutorial?.([
      { el: ".tm-objective", text: "Your job: be ready for the 9:30 open. The clock is running." },
      { el: () => inList.querySelector(".ks-mail"), act: true, text: "Mail lands here. Open one." },
      { reply: true, text: "{who} wants an answer. Tap one, or press its number.", phone: "{who} wants an answer. Tap one." },
      { el: () => diagBox.el, text: "Checks find problems. Each one takes time." },
      { el: () => stopBox.el, text: "If something runs away, these stop it. Every fix has a side effect." },
    ]);
  })();
})();

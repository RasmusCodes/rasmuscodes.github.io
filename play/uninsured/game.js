/* Uninsured. You are the CFO of Runway Bank (invented) on the evening it tells the market about a
   $1.8bn bond loss. Keep it open past Friday's close. The real case behind it is Silicon Valley Bank,
   8 to 10 March 2023. Every person and firm in the game is made up; the facts in the post-mortem are not. */
(function () {
  "use strict";
  const { h, money, clamp, box, meter, kv, spark } = Term;
  const bn = (v, dp) => money(v * 1e9, dp == null ? {} : { dp });
  const deg = v => Math.round(v * 100) + "°";
  const f1 = v => (Math.abs(v) < 0.05 ? "0.0" : v.toFixed(1));

  const G = Term.game({
    slug: "uninsured",
    title: "Uninsured",
    kicker: "A bank run in forty hours",
    logline: "You are the CFO of Runway Bank. At 4:01 on Wednesday afternoon you told the market you had sold $21bn of bonds at a $1.8bn loss. Nine in ten dollars your customers keep with you sit above the insurance limit, and all of those customers are in the same group chat.",
    clock: { startOfDay: 16 * 60, days: ["Wed", "Thu", "Fri", "Sat", "Sun", "Mon"], msPerMinute: 420, speeds: [1, 2, 4] },
    castOrder: ["walt", "priya", "duncan", "cro", "brock", "gary", "okafor", "whitcomb"],
    cast: {
      walt: { name: "Walt Ashby", role: "Chief executive", firm: "Runway Bank", bio: "Thirty years in banking. Believes every problem is a morale problem.", mood: "smile",
        face: { skin: 0.12, hair: "receding", hairTone: 0.78, age: 0.7, top: "suit", tie: true, jaw: 0.6, brows: 0.4, head: 0.6 } },
      priya: { name: "Priya Nandakumar", role: "Treasurer", firm: "Runway Bank", bio: "Knows where every dollar is. Has not slept since Tuesday.",
        face: { skin: 0.55, hair: "bun", hairTone: 0.04, glasses: "round", top: "blazer", tie: false, age: 0.35, head: 0.35, brows: 0.6 } },
      duncan: { name: "Duncan Ferris", role: "Head of communications", firm: "Runway Bank", bio: "Can make any number sound proactive.", mood: "smug",
        face: { skin: 0.16, hair: "slick", hairTone: 0.3, top: "suit", tie: true, jaw: 0.7, mouth: 0.6, age: 0.4 } },
      cro: { name: "Chief Risk Officer", role: "Vacant since April", firm: "Runway Bank", bio: "Out of office.", face: null, avatar: "—" },
      brock: { name: "Brock Kessler", role: "Partner", firm: "Talon Ventures", bio: "Advises four hundred portfolio companies, mostly on when to panic.", mood: "smug",
        face: { skin: 0.22, hair: "buzz", hairTone: 0.45, top: "vest", tie: false, beard: "stubble", jaw: 0.8, age: 0.4 } },
      gary: { name: "Gary Pruitt", role: "Relationship manager", firm: "Federal Home Loan Bank of the West", bio: "Will lend you money once the collateral moves. Accepts donuts.", mood: "smile",
        face: { skin: 0.25, hair: "short", hairTone: 0.6, beard: "mustache", top: "sweater", tie: false, age: 0.62, head: 0.85, nose: 0.7 } },
      okafor: { name: "Adaeze Okafor", role: "Discount window officer", firm: "Federal Reserve", bio: "Has a form for that, and a form for the form.",
        face: { skin: 0.85, hair: "bob", hairTone: 0.04, glasses: "square", top: "blazer", tie: false, age: 0.45, mouth: 0.4 } },
      whitcomb: { name: "Dale Whitcomb", role: "Commissioner", firm: "State Department of Financial Protection", bio: "Decides whether you open tomorrow. Keeps his patience in a spreadsheet.",
        face: { skin: 0.1, hair: "bald", hairTone: 0.72, age: 0.82, glasses: "thick", top: "suit", tie: true, brows: 0.75, jaw: 0.65 } },
      sloane: { name: "Sloane Mercer", role: "Managing director", firm: "Halberd & Co.", extra: true,
        face: { skin: 0.3, hair: "long", hairTone: 0.85, top: "blazer", tie: false, earring: true, age: 0.35, jaw: 0.4 } },
      morgan: { name: "Morgan Dyer", role: "Chief executive", firm: "Colossus Bank", extra: true, mood: "smug",
        face: { skin: 0.18, hair: "side", hairTone: 0.92, age: 0.76, top: "suit", tie: true, jaw: 0.85, brows: 0.6 } },
      kat: { name: "Kat Lindqvist", role: "Reporter", firm: "The Ledger", extra: true,
        face: { skin: 0.08, hair: "ponytail", hairTone: 0.7, top: "turtleneck", tie: false, glasses: "thick", age: 0.3 } },
      brittany: { name: "Brittany Holt", role: "People team", firm: "Runway Bank", extra: true, mood: "grin",
        face: { skin: 0.35, hair: "long", hairTone: 0.45, top: "sweater", tie: false, mouth: 0.7, age: 0.25 } },
      maya: { name: "Maya Lindgren", role: "Founder", firm: "Plinthwise", extra: true, face: { skin: 0.05, hair: "bob", hairTone: 0.92, top: "vest", tie: false, age: 0.25 } },
      theo: { name: "Theo Brandt", role: "Founder", firm: "Kombucha DAO", extra: true, face: { skin: 0.2, hair: "mop", hairTone: 0.35, top: "hoodie", tie: false, beard: "full", age: 0.3 } },
      jules: { name: "Jules Okonkwo", role: "Founder", firm: "Petfolio", extra: true, face: { skin: 0.78, hair: "curly", hairTone: 0.04, top: "tee", tie: false, glasses: "round", age: 0.25 } },
      raj: { name: "Raj Menon", role: "Founder", firm: "Stackstack", extra: true, face: { skin: 0.6, hair: "short", hairTone: 0.04, top: "hoodie", tie: false, headset: true, age: 0.3 } },
      ines: { name: "Inès Garnier", role: "Founder", firm: "Leafmint", extra: true, face: { skin: 0.15, hair: "ponytail", hairTone: 0.2, top: "tee", tie: false, earring: true, age: 0.28 } },
      chad: { name: "Chad Pemberton", role: "Business development", firm: "Meridian First Bank", extra: true, mood: "grin",
        face: { skin: 0.12, hair: "side", hairTone: 0.8, top: "vest", tie: false, mouth: 0.8, jaw: 0.75, age: 0.3 } },
      felix: { name: "Felix Aurel", role: "Chief executive", firm: "Aurel Biotherapeutics", extra: true,
        face: { skin: 0.3, hair: "receding", hairTone: 0.3, glasses: "square", top: "turtleneck", tie: false, beard: "goatee", age: 0.55 } },
      dom: { name: "Dom Castellane", role: "Owner", firm: "Velvet Ridge Vineyards", extra: true,
        face: { skin: 0.4, hair: "curly", hairTone: 0.6, top: "vest", tie: false, beard: "full", age: 0.6, cap: true } },
    },
    how: [
      "Every withdrawal is paid from <b>cash at the Fed</b>. When it runs out, wires stop going out and the regulator's patience drains.",
      "The keys on your desk raise cash. Some lands in minutes, some takes hours, and some needed starting last night.",
      "Fear spreads through the founders' group chat. What you say, and who says it, moves it.",
      "Answer messages with the number keys. Space pauses; the clock runs at 1×, 2× or 4×.",
    ],
    endings: [
      { id: "closed-thursday", title: "Closed on Thursday", hint: "Run out of cash in the middle of Thursday, and stay out." },
      { id: "closed-friday", title: "Closed before Friday's open", hint: "Get through Thursday, then come up short." },
      { id: "bonus", title: "Bonus day", hint: "The people team only needs one click." },
      { id: "marked", title: "Marked to market", hint: "Sell the bonds you promised to hold to maturity." },
      { id: "sold", title: "Sold for a dollar", hint: "Someone at Colossus Bank buys banks on weekends." },
      { id: "open", title: "Open on Monday", hint: "Pledge collateral before you need it, then show people the numbers." },
    ],
    score: { label: "Hours open after the announcement", better: "higher", fmt: v => v + " hours" },
  });

  const T = G.time, R = G.rand;
  const say = (who, text, o) => G.chat.say(who, text, o);
  const ask = (who, text, choices, o) => G.chat.ask(who, text, choices, o);
  const M = (d, hhmm) => T.m(d, hhmm);
  const AT = {
    wedClose: M(0, "17:00"), tonight: M(0, "21:00"), wedNight: M(0, "21:30"),
    thuBond: M(1, "05:00"), note: M(1, "05:55"), thuOpen: M(1, "06:00"), pricing: M(1, "06:20"), saleFirst: M(1, "07:00"),
    bondClose: M(1, "14:00"), saleLast: M(1, "15:30"), fhlbClose: M(1, "16:00"), wiresClose: M(1, "17:00"), talkLast: M(1, "17:30"), thuEnd: M(1, "18:00"),
    friWake: M(2, "05:20"), friOffer: M(2, "05:30"), fri6: M(2, "06:00"), friBonus: M(2, "06:55"), friVerdict: M(2, "07:00"), fri9: M(2, "09:00"),
  };
  const absMin = t => 960 + t;                          // minutes since Wednesday 00:00
  const dayOf = t => Math.floor(absMin(t) / 1440);
  const hourOf = t => (absMin(t) % 1440) / 60;
  const awake = t => { const hr = hourOf(t); return hr >= 6 && hr < 23.5; };
  const thuDay = t => dayOf(t) === 1 && hourOf(t) >= 6 && hourOf(t) < 18;
  const wiresOpen = t => t >= AT.thuOpen && t < AT.wiresClose;
  const bondDesk = t => t < AT.wedClose || (t >= AT.thuBond && t < AT.bondClose);
  const talkHours = t => (t < M(0, "23:00")) || (t >= AT.thuOpen && t < AT.talkLast);
  const HTM_RATIO = 76.2 / 91.3;

  /* ---------- the bank ($bn) ---------- */
  const S = {
    deposits: 173.0, unins: 155.7, cash: 14.0,
    afs: 4.9, afsState: "held",
    htmBook: 91.3, htmMarked: false, loans: 74.0, other: 18.3,
    equity: 14.5,
    fhlb: { base: 15, cap: 20, booked: 0, arrived: 0, prepped: false, moving: false, readyAt: null },
    dw: { state: "none", readyAt: null, cap: 0, booked: 0, arrived: 0 },
    raise: "planned", raised: 0, sale: { state: "none", readyAt: null },
    incoming: [],
    queue: 0, withdrawn: 0, thuOut: 0, rate: 0,
    fear: 0.05, mult: 1, calmUntil: -1, patience: 100,
    stock: 267.83, stock0: 267.83, shares: 0.0592,
    bonus: null, note: 0, points: null, waltCall: null, rateOffers: 0, firstFail: null,
    chatCount: 0, peakFear: 0.05, worstQueue: 0, depHist: [],
    cool: {}, busy: {}, warned: {}, called: [], used: {}, lastHour: 0,
    nextFounder: 24, over: false,
  };
  const pendingIn = () => S.incoming.reduce((s, x) => s + x.amt, 0);
  const firstArrival = () => S.incoming.reduce((m, x) => Math.min(m, x.at), Infinity);
  const addFear = d => { S.fear = clamp(S.fear + d, 0.01, 0.995); S.peakFear = Math.max(S.peakFear, S.fear); };
  // Cash you could put in front of people today: what's at the Fed, on its way, and lines that are ready.
  function readyNow() {
    let x = S.cash + pendingIn();
    if (S.afsState === "held") x += S.afs - 0.2;
    if (S.fhlb.prepped) x += S.fhlb.cap - S.fhlb.booked;
    if (S.dw.state === "ready") x += S.dw.cap - S.dw.booked;
    return x;
  }
  // What Friday morning looks like: requests lined up for the open against what you can raise by 9:00.
  function friday() {
    const q = S.queue + S.unins * 0.8 * Math.pow(S.fear, 1.6);
    let avail = S.cash + pendingIn() + (S.fhlb.cap - S.fhlb.booked);
    if (S.afsState === "held") avail += S.afs - 0.2;
    const dwReady = S.dw.state === "ready" || (S.dw.state === "pledging" && S.dw.readyAt <= AT.fri9);
    if (dwReady) avail += S.dw.cap - S.dw.booked;
    return { q, avail, dwReady };
  }

  function land(inc) {
    S.cash += inc.amt;
    if (inc.src === "afs") { S.afs = 0; S.afsState = "sold"; S.equity -= 0.2; }
    if (inc.src === "fhlb") S.fhlb.arrived += inc.amt;
    if (inc.src === "dw") S.dw.arrived += inc.amt;
    if (inc.src === "htm") S.htmBook -= inc.amt;
    if (!S.over) say("priya", `Landed: ${bn(inc.amt)} from ${inc.label}. Cash at the Fed is ${bn(S.cash)}.`, { delay: 500, mood: "neutral" });
  }

  // One game minute.
  function step(t) {
    if (S.incoming.length) for (const inc of S.incoming.filter(x => x.at <= t)) { S.incoming.splice(S.incoming.indexOf(inc), 1); land(inc); }
    const day = thuDay(t), up = awake(t);
    let m = S.mult;
    if (t < S.calmUntil) m *= 0.55;
    if (day && S.queue > 0.3) m *= 1.45;
    if (S.stock < 140) m *= 1.12;
    const beta = day ? 0.0068 : up ? 0.0024 : 0.001;
    addFear(beta * S.fear * (1 - S.fear) * m);
    const k = day ? 0.00062 : up ? 0.00016 : 0.00006;
    const req = S.unins * k * S.fear * S.fear;
    S.queue += req;
    S.rate = S.rate * 0.93 + req * 0.07;
    if (wiresOpen(t)) {
      const pay = Math.min(S.cash, S.queue);
      if (pay > 0) {
        S.cash -= pay; S.queue -= pay; S.deposits -= pay; S.withdrawn += pay; S.thuOut += pay;
        S.unins = Math.max(0, S.unins - pay * 0.96);
      }
      if (S.queue > 0.25) { S.patience -= 0.1 + 0.06 * S.queue; if (S.firstFail == null) S.firstFail = t; }
      else S.patience = Math.min(100, S.patience + 0.02);
      S.worstQueue = Math.max(S.worstQueue, S.queue);
    }
    const d = dayOf(t), hr = hourOf(t);
    if ((d === 0 && hr < 17) || (d === 1 && hr >= 6.5 && hr < 17)) {
      const target = S.stock0 * (1 - 0.74 * Math.pow(S.fear, 1.15)) * (S.raise === "priced" ? 1.04 : 1) * (S.htmMarked ? 0.3 : 1);
      S.stock = Math.max(0.5, S.stock + (target - S.stock) * 0.035 + R.gauss() * S.stock * 0.0022);
    }
    S.chatCount += Math.round((up ? 1.5 : 0.2) + S.fear * (day ? 16 : 4) * R.next());
    if (t >= AT.thuOpen && t <= AT.wiresClose && (t - AT.thuOpen) % 5 === 0) S.depHist.push(S.deposits);
  }

  /* ---------- the founders' group chat ---------- */
  const LINES = {
    calm: [
      ["maya", "anyone read the Runway 8-K? what's an AFS"],
      ["raj", "available for sale. it's a bond that's emotionally available"],
      ["theo", "my CFO says this is fine. my CFO is also my cofounder's roommate"],
      ["jules", "can someone explain 'held to maturity' like i'm a seed-stage founder"],
      ["raj", "you hold it until it matures. like a cap table. or a grudge"],
      ["ines", "honestly $1.8bn is like two of my seed rounds"],
      ["maya", "my board member just sent '??' with no context"],
    ],
    uneasy: [
      ["theo", "my lead investor just emailed 'no pressure, but consider diversifying your banking' with four exclamation marks"],
      ["jules", "is the $250k insurance per company or per vibe"],
      ["maya", "we have 18 months of runway in there. 18 months is our entire personality"],
      ["raj", "opened a second account at Meridian First just in case. they gave me a tote bag"],
      ["chad", "Hey founders! 👋 Meridian First: same-day accounts, free tote bag, zero drama"],
      ["theo", "how do you send a wire. like physically. is there a button"],
      ["ines", "my wire says 'pending'. what does pending mean emotionally"],
      ["jules", "everyone stay calm. (i have moved half)"],
    ],
    scared: [
      ["maya", "MOVE YOUR MONEY. not financial advice. ok it is financial advice"],
      ["raj", "is the Runway website down or is it just me"],
      ["theo", "our payroll is friday. our payroll is IN THERE"],
      ["jules", "anyone know someone at Runway who can 'expedite'"],
      ["ines", "my board said get it out 'by any means necessary'. we sell NFTs of houseplants"],
      ["theo", "i'm at the branch. there's a line. there's a guy selling coffee to the line"],
      ["chad", "Meridian First now offering tote bags AND a branded water bottle 🙌"],
      ["maya", "WIRE WENT THROUGH. i feel like i escaped a burning building"],
    ],
    panic: [
      ["raj", "the Runway app now just shows a picture of a calm lake"],
      ["jules", "is it too late to be insured"],
      ["theo", "my mom is asking if her money is ok. she banks at a credit union in Ohio"],
      ["ines", "THEY SHOULD BAIL US OUT. i'm a free-market person BUT"],
      ["maya", "someone is livestreaming the branch. 40k viewers. the coffee guy has a sponsor now"],
      ["raj", "who has a contact at the Fed. anyone. a cousin. a cousin's dog"],
      ["chad", "Meridian First is at capacity, please stop wiring us 🙏"],
      ["jules", "update: my wire is now 'processing'. we've been through so much together"],
    ],
  };
  const REACT = {
    note: [["maya", "Talon just told all their founders to move their cash out of Runway"], ["theo", "Brock's email says 'out of an abundance of caution', which is VC for RUN"], ["raj", "moving ours now. sorry Runway, it's not you, it's my lead investor"]],
    raiseOk: [["jules", "they raised the $2.25bn. ok. ok ok ok"], ["maya", "phew? phew."]],
    raiseDead: [["ines", "their share sale just died"], ["raj", "if investors won't buy the stock why would i keep my money in the bank"]],
    pulled: [["raj", "they pulled the share sale?? why"], ["theo", "'why' is the scariest word in banking"]],
    tonight: [["ines", "they sold shares at a 25% discount at 9pm. normal stuff. very normal"]],
    numbersGood: [["raj", "ok wait. Runway posted their numbers. that's actually a lot of money"], ["maya", "{have} ready against {owe} of deposits. i did the division and i feel better"], ["jules", "staying put for now. (keeping the wire form open in a tab)"]],
    numbersMid: [["raj", "Runway posted numbers. it's... fine? not amazing?"], ["ines", "'fine but not amazing' is how i'd describe my seed round"]],
    numbersBad: [["raj", "they published {have} ready against {owe} of deposits"], ["maya", "that's {cents} cents on the dollar??"], ["theo", "i'm not a finance guy but i can divide"]],
    walt: [["jules", "the Runway CEO just told 400 VCs to stay calm"], ["ines", "when a bank CEO tells you to stay calm, you do not stay calm"], ["theo", "wiring everything. the kombucha can ferment somewhere else"]],
    cfoPost: [["maya", "wait. the CFO is in this chat??"], ["raj", "that is EXACTLY what a CFO would say"], ["jules", "screenshotting this for my grandchildren"]],
    tote: [["chad", "Meridian First also has tote bags. Ours are canvas 😎"], ["ines", "a tote bag war. the free market at work"]],
    meme: [["theo", "lol"], ["maya", "ok that was funny. still moving half though"]],
    podcast: [["jules", "that billionaire podcast guy is screaming about Runway on every platform"], ["maya", "he has 2 million followers and every one of them has a startup"]],
    podcastMeh: [["raj", "the podcast guy says Runway 'seems fine?'"], ["ines", "the question mark is doing a lot of work"]],
    failing: [["theo", "my wire FAILED. it just says 'failed'"], ["ines", "mine too. this is how it starts"], ["raj", "is it 'failed' or 'failed failed'"]],
    marked: [["raj", "they sold the held-to-maturity bonds. that's the one thing you don't do"], ["maya", "i don't know what that means but everyone is typing in caps"]],
  };
  function founderLine() {
    const b = S.fear < 0.18 ? "calm" : S.fear < 0.45 ? "uneasy" : S.fear < 0.75 ? "scared" : "panic";
    const pool = LINES[b];
    S.used[b] = S.used[b] || [];
    let left = pool.filter((_, i) => !S.used[b].includes(i));
    if (!left.length) { S.used[b] = []; left = pool; }
    const line = R.pick(left);
    S.used[b].push(pool.indexOf(line));
    say(line[0], line[1], { thread: "founders" });
  }
  function react(key, fill = {}) {
    for (const [who, text] of REACT[key] || []) say(who, text.replace(/\{(\w+)\}/g, (_, k) => (fill[k] ?? "")), { thread: "founders" });
    S.nextFounder = T.now() + 14;
  }

  /* ---------- what you say ---------- */
  function publishEffect(scale = 1) {
    const have = readyNow(), r = have / Math.max(1, S.unins);
    const fill = { have: bn(have), owe: bn(S.unins), cents: Math.max(1, Math.round(r * 100)) };
    if (r >= 0.4) { addFear(-0.11 * scale); S.calmUntil = T.now() + 240; react("numbersGood", fill); return "good"; }
    if (r >= 0.22) { addFear(-0.02 * scale); S.calmUntil = Math.max(S.calmUntil, T.now() + 60); react("numbersMid", fill); return "mid"; }
    addFear(0.05); react("numbersBad", fill); return "bad";
  }
  function numbersTable() {
    const ready = (S.fhlb.prepped ? S.fhlb.cap - S.fhlb.booked : 0), dw = S.dw.state === "ready" ? S.dw.cap - S.dw.booked : 0;
    const have = readyNow();
    const rows = [
      ["Cash at the Fed", bn(S.cash)], ["Cash already on its way", bn(pendingIn())],
      ["Bonds we can still sell today", bn(S.afsState === "held" ? S.afs - 0.2 : 0)],
      ["Home Loan Bank line, collateral in place", bn(ready)], ["Fed discount window, pledged and ready", bn(dw)],
    ];
    return h("div", null,
      h("p", { text: "What we'd publish. People will divide the total by the second number." }),
      h("dl", { class: "tm-kv" }, rows.map(([a, b]) => [h("dt", { text: a }), h("dd", { text: b })]),
        h("dt", { class: "tm-sum", text: "Ready today" }), h("dd", { class: "tm-sum", text: bn(have) }),
        h("dt", { text: "Deposits above the insurance limit" }), h("dd", { text: bn(S.unins) }),
        h("dt", { text: "Cents ready per uninsured dollar" }), h("dd", { text: String(Math.round(100 * have / Math.max(1, S.unins))) })));
  }

  async function publishFlow() {
    const t = T.now();
    if (S.busy.pub || S.over || !talkHours(t) || (S.cool.pub ?? -1) > t) return;
    S.busy.pub = true;
    try {
      const a = await G.decide({ from: "duncan", title: "Publish the liquidity numbers?", meta: "Press release, draft 1", body: numbersTable(),
        options: [{ id: "go", label: "Publish" }, { id: "no", label: "Not yet" }] });
      if (a !== "go" || S.over) return;
      S.cool.pub = T.now() + 120;
      const have = readyNow();
      const res = publishEffect(1);
      G.news(`Runway Bank says it has ${bn(have, 0)} of cash and credit ready today`);
      say("duncan", { good: "Numbers are out. The chat is... calmer? I didn't know that could happen.", mid: "Numbers are out. Reaction: a shrug. A nervous shrug.", bad: "Numbers are out. People are doing division. I hate division." }[res], { mood: res === "bad" ? "worried" : "smug" });
    } finally { S.busy.pub = false; render(); }
  }

  const DEPOSITORS = [
    { id: "felix", size: 1.2, note: "Runs a cancer drug trial out of your bank.", line: "Felix Aurel. Every dollar of our Phase III trial is in your bank. Tell me why it should stay there.",
      yes: "Fine. It stays. If I lose this trial because of a group chat I will write a very long letter.", no: "I'm sorry. My board has already signed the wire form. Twice." },
    { id: "dom", size: 0.22, note: "Harvest loan, payroll, nerves.", line: "Dom Castellane, Velvet Ridge Vineyards. Our harvest loan, our payroll and my nerves are all with you.",
      yes: "Alright. We stay. I'm sending you a case of the 2019. It's not great.", no: "We're moving it. Nothing personal. The 2019 isn't great either." },
    { id: "maya", size: 0.31, note: "Seed-funded. Very online.", line: "hi!! my board says move everything. my board is two people and a dog. convince me",
      yes: "ok staying. posting in the chat that you called me personally, hope that's ok", no: "sorry!! wiring it. the dog voted yes" },
    { id: "theo", size: 0.095, note: "The DAO votes on everything.", line: "The DAO voted 4,000 to 3 to withdraw. I was the 3. Give me something to tell them.",
      yes: "New vote: 2,000 to 2,000. We stay by tradition, which is a thing I just invented.", no: "Vote's final. It's on the blockchain, which means it's forever, unlike us." },
    { id: "jules", size: 0.14, note: "Holds dog-walking escrow for 80,000 dogs.", line: "Petfolio here. All our dog-walking escrow is with you. The dogs are nervous.",
      yes: "OK, we stay. The dogs remain nervous, but that's baseline.", no: "Moving it. I can't explain a bank run to 80,000 dogs." },
    { id: "ines", size: 0.4, note: "Sells NFTs of houseplants. Somehow has $400m.", line: "Inès, Leafmint. Our treasury is with you and our community is screaming. Talk to me.",
      yes: "Fine, we stay. I'll mint an NFT of this phone call.", no: "Bridging it out. The community voted. With emojis." },
  ];
  async function callsFlow() {
    const t = T.now();
    if (S.busy.call || S.over || !talkHours(t) || (S.cool.call ?? -1) > t) return;
    S.busy.call = true;
    try {
      const pool = DEPOSITORS.filter(d => !S.called.includes(d.id));
      if (!pool.length) { await say("priya", "You've called everyone big. Some of them twice."); return; }
      const opts = R.shuffle(pool).slice(0, 3).map(d => ({ id: d.id, label: `${G.cast[d.id].name}, ${G.cast[d.id].firm}`, detail: `${bn(d.size)} on deposit. ${d.note}` }));
      opts.push({ id: "none", label: "Never mind" });
      const who = await G.decide({ title: "Call a big depositor", meta: "A call takes about twenty minutes of your day", body: "<p>Who do you call?</p>", options: opts });
      if (who === "none" || who == null || S.over) return;
      S.called.push(who);
      S.cool.call = T.now() + 20;
      const d = DEPOSITORS.find(x => x.id === who);
      G.chat.thread(who);
      G.chat.open(who, true);
      const how = await ask(who, d.line, [
        { id: "numbers", label: "Walk them through the numbers" },
        { id: "favour", label: "Ask them to stay, as a personal favour" },
        { id: "rate", label: "Offer them a better rate to stay" }]);
      if (S.over) return;
      const r = readyNow() / Math.max(1, S.unins);
      let stays;
      if (how === "numbers") stays = r >= 0.3 || R.chance(0.2);
      else if (how === "favour") stays = R.chance(clamp(0.72 - S.fear * 0.6, 0.1, 0.72));
      else {
        stays = R.chance(0.8);
        S.rateOffers++;
        if (S.rateOffers === 2) { G.news("Runway Bank offers above-market rates to keep deposits"); addFear(0.03); }
      }
      if (stays) { addFear(d.size >= 1 ? -0.04 : -0.02); await say(who, d.yes, { mood: "smile" }); }
      else { S.queue += d.size; addFear(0.015); await say(who, d.no, { mood: "worried" }); }
    } finally { S.busy.call = false; render(); }
  }

  async function postFlow() {
    const t = T.now();
    if (S.busy.post || S.over || !talkHours(t) || (S.cool.post ?? -1) > t) return;
    S.busy.post = true;
    try {
      const a = await G.decide({ title: "Post in Founders Who Lunch", meta: "212 members, at least three of them reporters", body: "<p>You've been reading along. You could say something.</p>", options: [
        { id: "fine", label: "“Runway Bank is fine. Source: I'm the CFO.”" },
        { id: "numbers", label: "Post the liquidity numbers", detail: "Works like publishing them, with more emoji." },
        { id: "tote", label: "“Free tote bags for everyone who stays!”" },
        { id: "meme", label: "Post a meme of a calm lake" },
        { id: "no", label: "Keep lurking" }] });
      if (a === "no" || a == null || S.over) return;
      S.cool.post = T.now() + 90;
      G.chat.open("founders", true);
      if (a === "fine") {
        G.chat.me("Runway Bank is fine. Source: I'm the CFO.", { thread: "founders" });
        addFear(0.05); S.mult *= 1.05; react("cfoPost");
        G.news("Runway CFO posts in founders' group chat: 'Runway Bank is fine'");
      } else if (a === "numbers") {
        G.chat.me(`Numbers: ${bn(readyNow())} ready today against ${bn(S.unins)} of uninsured deposits. Ask me anything.`, { thread: "founders" });
        S.cool.pub = T.now() + 120;
        publishEffect(0.9);
      } else if (a === "tote") {
        G.chat.me("Free Runway tote bags for everyone who stays!", { thread: "founders" });
        addFear(0.01); react("tote");
      } else {
        G.chat.me("[image: a very calm lake]", { thread: "founders" });
        react("meme");
      }
    } finally { S.busy.post = false; render(); }
  }

  /* ---------- raising cash ---------- */
  async function afsFlow() {
    if (S.busy.afs || S.afsState !== "held" || S.over) return;
    S.busy.afs = true;
    try {
      if (!bondDesk(T.now())) { await say("priya", "The bond desk is closed. It opens at 5:00 tomorrow."); return; }
      const a = await G.decide({ from: "priya", title: "Sell the last of the bonds for sale?", body: `<p>We have ${bn(S.afs)} of available-for-sale bonds left after the big sale. Selling them costs about $0.2bn more in losses. The cash lands in about 30 minutes.</p>`,
        options: [{ id: "sell", label: "Sell them" }, { id: "no", label: "Keep them for now" }] });
      if (a !== "sell" || S.over) return;
      S.afsState = "selling";
      const at = T.now() + 30;
      S.incoming.push({ amt: S.afs - 0.2, at, src: "afs", label: "the bond sale" });
      say("priya", `Sold. ${bn(S.afs - 0.2)} lands around ${T.short(at)}.`);
    } finally { S.busy.afs = false; render(); }
  }

  async function htmFlow() {
    if (S.busy.htm || S.htmMarked || S.over) return;
    S.busy.htm = true;
    try {
      if (!bondDesk(T.now())) { await say("priya", "The bond desk is closed. Also, please don't."); return; }
      const a = await G.decide({ from: "priya", mood: "worried", title: "Sell bonds we said we'd hold to maturity?",
        body: `<p>We could sell $20bn of held-to-maturity bonds today for about ${bn(20 * HTM_RATIO)} in cash.</p><p>But if we sell any of them, the accounting rules say we can't call the rest “held to maturity” either. The whole ${bn(S.htmBook)} book gets marked to market at once: a ${bn(S.htmBook * (1 - HTM_RATIO))} loss against ${bn(S.equity)} of equity.</p><p>Please don't make me do this.</p>`,
        options: [{ id: "sell", label: "Sell $20bn anyway", detail: "Cash in an hour. Capital, gone." }, { id: "no", label: "Don't", detail: "Priya exhales." }] });
      if (a !== "sell" || S.over) { if (a === "no") say("priya", "Thank you. I'm going to go breathe into a bag.", { mood: "neutral" }); return; }
      const loss = S.htmBook * (1 - HTM_RATIO);
      S.htmMarked = true; S.equity -= loss; S.htmBook -= loss; S.stock *= 0.35;
      S.incoming.push({ amt: 20 * HTM_RATIO, at: T.now() + 60, src: "htm", label: "the bond sale" });
      addFear(0.22); S.mult *= 1.3;
      G.news(`Runway Bank sells held-to-maturity bonds, books ${bn(loss)} loss`, { flash: true });
      react("marked");
      say("whitcomb", "I've just read your filing. Your capital is gone. I'm on my way over.", { mood: "angry" });
      T.after(45, () => closeBank("marked"));
    } finally { S.busy.htm = false; render(); }
  }

  async function fhlbFlow(scripted) {
    if (S.busy.fhlb || S.over) return;
    S.busy.fhlb = true;
    try {
      const t = T.now();
      const left = S.fhlb.cap - S.fhlb.booked;
      if (left <= 0.05) { await say("gary", "You've used the whole line. That's all the collateral we can take, I'm afraid."); return; }
      if (t >= AT.fhlbClose) { await say("gary", "We closed at 4! Wires are done for the day. First thing tomorrow?"); return; }
      if (t < AT.thuOpen) {
        if (S.fhlb.prepped || S.fhlb.moving) { await say("gary", "Collateral's moving tonight. It'll be ready at 6, and so will I."); return; }
        let a = await ask("gary", scripted
          ? "Hi! Gary at the Home Loan Bank. Saw the news! If you might borrow tomorrow, let's move collateral tonight so it's ready first thing. Our wires close at 4 pm sharp."
          : "Gary here! It's after hours, but I can start moving collateral tonight so you can borrow first thing tomorrow.", [
          { id: "move", label: "Move it tonight" }, { id: "how", label: "How much could we get?" }, { id: "later", label: "Tomorrow is fine" }]);
        if (a === "how") {
          a = await ask("gary", `About ${bn(S.fhlb.cap, 0)} more, against the mortgages you already have with us. I can stay late if somebody brings donuts.`, [
            { id: "move", label: "Move it tonight. Donuts are on me." }, { id: "later", label: "Tomorrow is fine" }]);
        }
        if (a !== "move") { await say("gary", "No problem! Moving collateral takes about two hours, so call early."); return; }
        S.fhlb.moving = true; S.fhlb.readyAt = AT.thuOpen;
        T.at(AT.thuOpen, () => { S.fhlb.prepped = true; S.fhlb.moving = false; render(); });
        const b = await ask("gary", "On it! Collateral will be in place by 6 am. Want me to book an advance to land at the open?", [
          { id: 10, label: "$10bn at 6:00" }, { id: 20, label: "$20bn at 6:00" }, { id: 0, label: "Not yet", reply: "Not yet, thanks." }]);
        if (b) { S.fhlb.booked += b; S.incoming.push({ amt: b, at: AT.thuOpen, src: "fhlb", label: "the Home Loan Bank" }); await say("gary", `Booked: ${bn(b, 0)} at 6:00 tomorrow. Donuts appreciated, not required.`); }
        return;
      }
      const lead = S.fhlb.prepped ? 30 : S.fhlb.moving ? Math.max(30, S.fhlb.readyAt - t + 30) : 120;
      const opts = [];
      if (left >= 5.05) opts.push({ id: 5, label: "$5bn" });
      if (left >= 10.05) opts.push({ id: 10, label: "$10bn" });
      opts.push({ id: Math.round(left * 10) / 10, label: `All of it: ${bn(left)}` }, { id: 0, label: "Never mind", reply: "Never mind, Gary." });
      const a = await ask("gary", S.fhlb.prepped ? "Collateral's here, so it's about 30 minutes once you say go. How much?" : "Happy to! Collateral has to move from your custodian first. That's about two hours. How much?", opts);
      if (!a || S.over) return;
      if (T.now() >= AT.fhlbClose) { await say("gary", "Oh no. We closed at 4 while you were deciding. Tomorrow?"); return; }
      const arrives = T.now() + lead;
      if (!S.fhlb.prepped && !S.fhlb.moving) {
        S.fhlb.moving = true; S.fhlb.readyAt = T.now() + 120;
        T.at(S.fhlb.readyAt, () => { S.fhlb.prepped = true; S.fhlb.moving = false; render(); });
      }
      S.fhlb.booked += a;
      S.incoming.push({ amt: a, at: arrives, src: "fhlb", label: "the Home Loan Bank" });
      await say("gary", `Booked: ${bn(a)}, landing around ${T.short(arrives)}.${a >= 10 ? " Donuts appreciated, not required." : ""}`);
    } finally { S.busy.fhlb = false; render(); }
  }

  async function dwFlow() {
    if (S.busy.dw || S.over) return;
    S.busy.dw = true;
    try {
      if (S.dw.state === "none") await pledgeFlow();
      else if (S.dw.state === "pledging") await say("okafor", `Your collateral is still being processed. Estimated ready: ${T.label(S.dw.readyAt)}. We appreciate your patience.`);
      else await borrowFlow();
    } finally { S.busy.dw = false; render(); }
  }
  async function pledgeFlow() {
    if (T.now() >= AT.talkLast && T.now() < AT.friWake) { await say("okafor", "Our collateral team has gone home for the day. Kindly resubmit tomorrow."); return; }
    const pick = await G.decide({ from: "okafor", title: "Pledging collateral at the discount window", meta: "Form OC-10, page 1 of 14",
      body: "<p>To borrow from the discount window, a bank pledges collateral in advance: loan tapes, bond schedules, custody instructions and a board resolution. Processing takes most of a day.</p><p>Section 9 must be signed by your <b>Chief Risk Officer</b>.</p>",
      options: [
        { id: "sign", label: "Sign it yourself as acting Chief Risk Officer", detail: "Nobody else is in the seat. Processing starts now." },
        { id: "cro", label: "Send it to the Chief Risk Officer", detail: "The proper way." },
        { id: "no", label: "Not now", detail: "Nothing is pledged until somebody signs." }] });
    if (pick === "no" || pick == null || S.over) return;
    let delay = 0;
    if (pick === "cro") {
      G.chat.me("Need your signature on Form OC-10, section 9. Urgent.", { thread: "cro" });
      await say("cro", "Automatic reply: this position is vacant. Your message has been forwarded to the Chief Risk Officer.", { thread: "cro", delay: 400 });
      await say("priya", "The form bounced off the empty seat. I've signed it as you. We lost about two hours.", { mood: "worried" });
      delay = 120;
    }
    const t = T.now(), wed = t < M(1, "00:00");
    S.dw.state = "pledging";
    S.dw.cap = wed ? 60 : 35;
    S.dw.readyAt = (wed ? Math.max(M(1, "08:00"), t + 720) : t + 960) + delay;
    say("okafor", `Received. Your collateral should be ready ${T.label(S.dw.readyAt)}. Kindly do not fax the same pages twice.`);
    T.at(S.dw.readyAt, () => {
      if (S.over) return;
      S.dw.state = "ready";
      say("okafor", `Your collateral is accepted. Runway Bank may borrow up to ${bn(S.dw.cap, 0)}. Draws settle in about 20 minutes.`, { mood: "smile" });
      render();
    });
  }
  async function borrowFlow() {
    const left = S.dw.cap - S.dw.booked;
    if (left <= 0.05) { await say("okafor", "You have borrowed against all of your pledged collateral."); return; }
    const opts = [];
    if (left >= 10.05) opts.push({ id: 10, label: "$10bn" });
    if (left >= 25.05) opts.push({ id: 25, label: "$25bn" });
    opts.push({ id: Math.round(left * 10) / 10, label: `All of it: ${bn(left)}` }, { id: 0, label: "Never mind", reply: "Never mind." });
    const a = await ask("okafor", "How much would you like to borrow?", opts);
    if (!a || S.over) return;
    const first = S.dw.booked === 0;
    S.dw.booked += a;
    const at = T.now() + 20;
    S.incoming.push({ amt: a, at, src: "dw", label: "the discount window" });
    await say("okafor", `Approved: ${bn(a)}, settling around ${T.short(at)}.`);
    if (first) say("okafor", "For your records: the Federal Reserve publishes discount window loans about two years after they are made. Have a lovely day.");
  }

  async function raiseFlow(scripted) {
    if (S.busy.raise || S.over) return;
    S.busy.raise = true;
    try {
      if (S.raise === "planned" && T.now() < AT.tonight) {
        const a = await ask("sloane", scripted
          ? "Sloane at Halberd. Book update on your $2.25bn: an anchor investor is in for $500m. We price tomorrow at 6:20, before the open. If the stock trades off hard tonight, the deal gets harder."
          : "Sloane. We price at 6:20 tomorrow unless you tell me otherwise.", [
          { id: "plan", label: "Price it tomorrow as planned" },
          { id: "tonight", label: "Price tonight: smaller, at a discount" },
          { id: "pull", label: "Pull the deal" }]);
        if (S.over || S.raise !== "planned") return;
        if (a === "plan") await say("sloane", "Great. Get some sleep. Nobody will.");
        else if (a === "tonight") {
          S.raise = "tonight";
          await say("sloane", "We can do $1.25bn at a 25% discount by 9 pm. It will look like what it is.");
          T.at(Math.max(T.now() + 30, AT.tonight), priceTonight);
        } else {
          S.raise = "pulled"; addFear(0.03);
          G.news("Runway Bank pulls planned $2.25bn share sale");
          await say("sloane", "Pulled. People will ask why.");
          react("pulled");
        }
      } else {
        const line = { planned: "We price at 6:20 tomorrow. Nothing to do until then except not panic.", tonight: "Pricing at 9 pm. Stay off the group chat.", priced: "You're done. The money's in.", dead: "The deal is dead. I'm sorry. Investors read the group chat too.", pulled: "You pulled it. Want to un-pull it? You can't." }[S.raise];
        await say("sloane", line);
      }
    } finally { S.busy.raise = false; render(); }
  }
  function priceTonight() {
    if (S.over || S.raise !== "tonight") return;
    S.raise = "priced"; S.raised = 1.25; S.cash += 1.25; S.equity += 1.25; addFear(0.02);
    G.news("Runway Bank sells $1.25bn of shares at a 25% discount");
    say("sloane", "Done: $1.25bn. Nobody's happy about the price, which is how you know it's a real price.");
    react("tonight");
    render();
  }
  function pricing() {
    if (S.over || S.raise !== "planned") return;
    if (S.fear < 0.3) {
      S.raise = "priced"; S.raised = 2.25; S.cash += 2.25; S.equity += 2.25; addFear(-0.04);
      G.news("Runway Bank raises $2.25bn in share sale");
      say("sloane", "Priced. $2.25bn, done. Go drink some water.", { mood: "smile" });
      react("raiseOk");
    } else {
      S.raise = "dead"; addFear(0.07); S.mult *= 1.1;
      G.news("Runway Bank's $2.25bn share sale collapses as investors walk", { flash: true });
      say("sloane", "The book fell apart overnight. Investors read the group chat too. I'm sorry.", { mood: "sad" });
      react("raiseDead");
    }
    render();
  }

  async function saleFlow(scripted) {
    if (S.busy.sale || S.over) return;
    S.busy.sale = true;
    try {
      const t = T.now();
      if (S.sale.state === "none") {
        if (t < AT.saleFirst) { await say("priya", "Colossus doesn't take calls until Thursday. Nobody buys a bank on a Wednesday night, apparently."); return; }
        if (t > AT.saleLast) { await say("morgan", "Too late for my team to finish before Friday. Call me if you're still around next week."); return; }
        const a = await ask("morgan", scripted ? "Morgan Dyer, Colossus. I'm hearing things. If you want to talk about options, my team works weekends." : "Morgan Dyer. You called me, which tells me something.", [
          { id: "open", label: "Open the data room. Let's talk." }, { id: "no", label: "We're fine, thanks." }]);
        if (S.over) return;
        if (a === "open") {
          if (T.now() > AT.saleLast) { await say("morgan", "Too late now for my team to finish before Friday."); return; }
          S.sale.state = "diligence"; S.sale.readyAt = T.now() + 14 * 60;
          await say("morgan", "Good. My team needs about 14 hours in your books. If you're still standing then, we'll talk price.");
          morganQuestions();
        } else await say("morgan", "Sure you are. My number doesn't change.");
      } else if (S.sale.state === "diligence") await say("morgan", `Still digging. Done around ${T.label(S.sale.readyAt)}.`);
      else await say("morgan", "You know what we'll pay.");
    } finally { S.busy.sale = false; render(); }
  }
  function morganQuestions() {
    const qs = [
      [90, "First question from my team: why is your Chief Risk Officer seat empty?", [["It's a long story", "Noted."], ["Budget", "Bold."], ["We're all chief risk officers here", "That's what I was afraid of."]]],
      [210, "Second: what is a Kombucha DAO, and why does it have $95m with you?", [["It's a decentralized kombucha company", "My team needs a minute."], ["Honestly, no idea", "Refreshing."]]],
      [330, "Third: your held-to-maturity bonds are $15bn under water. I assume you've noticed.", [["We noticed", "Good."], ["'Under water' is a strong phrase", "It's the correct phrase."]]],
    ];
    for (const [dt, q, opts] of qs) {
      T.after(dt, async () => {
        if (S.over || S.sale.state !== "diligence" || T.now() >= AT.wiresClose) return;
        const a = await ask("morgan", q, opts.map((o, i) => ({ id: i, label: o[0] })));
        if (a != null && !S.over) say("morgan", opts[a][1]);
      });
    }
  }
  async function morganOffer() {
    if (S.over || S.sale.state !== "diligence") return;
    S.sale.state = "offer";
    G.chat.open("morgan", true);
    const a = await ask("morgan", "We've been through the books. Colossus will buy Runway Bank. Depositors keep every dollar, shareholders get nothing. The price is one dollar. Not per share. One dollar.", [
      { id: "take", label: "Take the dollar" }, { id: "two", label: "Counter at two dollars" }, { id: "no", label: "No deal. We'll open on our own." }], { pause: true });
    if (S.over) return;
    if (a === "two") {
      const b = await ask("morgan", "Ha. One dollar, and I'll throw in a tote bag.", [{ id: "take", label: "Deal" }, { id: "no", label: "No deal" }], { pause: true });
      if (b === "take") return takeDeal();
    } else if (a === "take") return takeDeal();
    S.sale.state = "declined";
    say("morgan", "Your call. Good luck at 7.");
  }
  function takeDeal() {
    if (S.over) return;
    S.over = true; S.sale.state = "done";
    G.news("Colossus Bank agrees to buy Runway Bank for $1", { flash: true });
    finish("sold", { f: friday() });
  }

  /* ---------- the script ---------- */
  async function priyaOpening() {
    await say("priya", "Before anyone celebrates: after the sale we have $14.0bn at the Fed against $173bn of deposits. About $156bn of that is above the $250k insurance limit. Those customers can leave by lunchtime.", { mood: "worried" });
    let a = await ask("priya", "Should I start pledging collateral at the Fed's discount window tonight? We've never used it. It's a lot of paperwork.", [
      { id: "yes", label: "Yes, start tonight" }, { id: "what", label: "What's the discount window?" }, { id: "later", label: "Tomorrow. It's late." }]);
    if (a === "what") {
      a = await ask("priya", "The Fed lends to banks against collateral. It exists for exactly this. Nobody uses it, because using it looks like trouble, so nobody is ready to use it either.", [
        { id: "yes", label: "Then let's be ready. Start tonight." }, { id: "later", label: "Tomorrow." }]);
    }
    if (S.over) return;
    if (a === "yes") { if (S.dw.state === "none") await dwFlow(); }
    else say("priya", "OK. If we need it tomorrow, it takes most of a day to set up. Just so you know.", { mood: "worried" });
  }

  async function duncanPoints() {
    await say("duncan", "Investor call at 5:30. I need a headline for the talking points.");
    const a = await G.decide({ from: "duncan", title: "Talking points for the 5:30 call", meta: "Draft 4, Duncan's edits in red", body: "<p>One line sets the tone for everything after it. Pick it.</p>", options: [
      { id: "proactive", label: "“Proactive steps to strengthen our balance sheet”", detail: "Sounds calm. Somebody will ask why a strong balance sheet needs strengthening." },
      { id: "ample", label: "“We have ample liquidity and a strong capital position”", detail: "The reassurance every bank uses, usually right before it needs it." },
      { id: "honest", label: "“Here is the hole, and here is every dollar we can raise against it”", detail: "Puts the $15bn of losses on bonds held to maturity next to the credit lines. Only works if the lines are real." },
      { id: "none", label: "No comment until the share sale prices", detail: "Lawyers love it. Nobody else does." }] });
    S.points = a;
    say("duncan", { proactive: "Proactive it is. I love proactive.", ample: "Ample. Strong. Classic.", honest: "Bold. I'll put the losses on slide two so they're not the first thing anyone sees.", none: "Silence it is. Very dignified." }[a] || "OK.");
  }
  function investorCall() {
    if (S.over) return;
    const ready = S.dw.state !== "none";
    const p = S.points || "proactive";
    let d, head;
    if (p === "proactive") { d = 0.03; head = "Runway CFO on call: 'proactive steps to strengthen our balance sheet'"; }
    else if (p === "ample") { d = 0.04; head = "Runway Bank says it has 'ample liquidity'"; }
    else if (p === "honest") { d = ready ? -0.02 : 0.06; head = ready ? "Runway Bank lays out its $15bn bond hole and the credit lines behind it" : "Runway Bank discloses $15bn of losses on bonds it plans to hold"; }
    else { d = 0.05; head = "Runway Bank declines to take questions on its losses"; }
    addFear(d);
    G.news(head);
    say("duncan", d <= 0 ? "Call's done. Fewer follow-up emails than I expected. Suspiciously few." : "Call's done. Twelve follow-up emails, all with the subject line 'quick question'.", { mood: d <= 0 ? "smug" : "worried" });
  }

  async function katWednesday() {
    const a = await ask("kat", "Kat Lindqvist, The Ledger. I'm hearing VCs are telling founders to move money out of Runway. Any comment?", [
      { id: "fine", label: "We're well capitalized and highly liquid." },
      { id: "none", label: "No comment." },
      { id: "who", label: "Who told you that?" },
      { id: "off", label: "Off the record: we're working the phones." }], { timeout: 60, fallback: "late", timeoutText: "Kat files without you." });
    if (S.over) return;
    const r = {
      fine: ["Runway Bank: 'well capitalized and highly liquid'", 0.02, "Thanks. It's the quote everyone gives, but it's a quote."],
      none: ["Runway Bank declines to comment on reports of VC withdrawals", 0.03, "Noted."],
      late: ["Runway Bank did not respond to requests for comment", 0.03, null],
      who: ["Runway Bank questions sources as VCs weigh withdrawals", 0.03, "Everyone. Everyone told me that."],
      off: ["Runway Bank 'working the phones' as VCs weigh withdrawals, person familiar says", 0.04, "There's no off the record during a bank run. Thanks though!"],
    }[a];
    if (r[2]) say("kat", r[2]);
    G.news(r[0]); addFear(r[1]);
  }

  async function brockAsk() {
    const a = await ask("brock", "Hey! Love you guys. Quick q, totally casual: how much cash do you have on hand? Asking for 400 portfolio companies.", [
      { id: "real", label: `The real numbers: ${bn(S.cash)} at the Fed, plus credit lines` },
      { id: "plenty", label: "Plenty. Don't worry about it." },
      { id: "call", label: "Listen to the investor call recording" },
      { id: "read", label: "Leave him on read", reply: false }], { timeout: 75, fallback: "read", timeoutText: false });
    if (S.over) return;
    if (a === "real") {
      if (S.dw.state !== "none") { S.note = 0; await say("brock", "Huh. With the Fed line being set up, that's actually fine. I'll tell the founders to sit tight. For now.", { mood: "neutral" }); }
      else { S.note = 0.7; await say("brock", `${bn(S.cash)} against $173bn, and the credit lines aren't even set up? Going to have to tell them to diversify. Nothing personal!`, { mood: "worried" }); }
    } else if (a === "plenty") { S.note = 1; await say("brock", "'Don't worry about it' is what my last portfolio company said. Right before."); }
    else if (a === "call") { S.note = 0.85; await say("brock", "I don't listen to calls. I'm a VC."); }
    else { S.note = 1; await say("brock", "?", { delay: 900 }); }
  }

  async function bonusAsk() {
    let a = await ask("brittany", "Hi!! Quick one: the annual bonus run goes out Friday at 6:55 am as scheduled. Can you approve it in the portal? Everyone is SO excited 🎉", [
      { id: "yes", label: "Approve it" }, { id: "hold", label: "Hold it for now" }, { id: "now", label: "Is now really the time?" }]);
    if (a === "now") a = await ask("brittany", "It's been scheduled since January! The portal locks at midnight.", [{ id: "yes", label: "Fine. Approve it." }, { id: "hold", label: "Hold it." }]);
    if (S.over) return;
    S.bonus = a === "yes";
    say("brittany", S.bonus ? "Approved!! You're the best. The people team loves you." : "Oh! OK. I'll let everyone know. They'll be... fine!", { mood: S.bonus ? "grin" : "worried" });
  }

  async function wednesdayNight() {
    if (S.over) return;
    T.skip(AT.note - 5 - T.now());
    render();
    await G.interlude({
      kicker: "Wednesday, 9:30 pm", title: "Wednesday night",
      body: `<p>You go home. You do not sleep.</p><p>By morning the founders' group chat has posted ${S.chatCount.toLocaleString("en-US")} messages. ${bn(S.queue)} of withdrawal requests are waiting for the wire desk to open at 6:00.</p>${S.dw.state === "pledging" ? "<p>At the Fed, somebody is processing your collateral.</p>" : ""}${S.fhlb.moving ? "<p>At the Home Loan Bank, Gary is moving your collateral. You owe him donuts.</p>" : ""}`,
      ok: "Thursday",
    });
  }
  function noteGoesOut() {
    if (S.over) return;
    if (S.note > 0) {
      addFear(Math.max(0, 0.12 - S.fear) + 0.2 * S.note);
      G.news("Talon Ventures tells portfolio companies to move cash out of Runway Bank", { flash: true });
      say("brock", "Sent a note to the portcos. Nothing personal! Fiduciary duty 🙏");
      react("note");
    } else {
      addFear(0.04);
      G.news("Some venture firms advise founders to diversify bank deposits");
      say("brock", "FYI, a couple of other funds sent 'diversify your banking' notes. We didn't. You're welcome.");
    }
  }
  function thursdayOpens() {
    if (S.over) return;
    G.scene("Thursday");
    G.objective("<b>Goal</b> Pay every wire until the 5:00 pm cutoff, then line up enough cash for Friday's open.");
    say("priya", `Wire desk is open. ${bn(S.queue)} of requests came in overnight. We have ${bn(S.cash)} at the Fed${pendingIn() > 0.05 ? " and " + bn(pendingIn()) + " on the way" : ""}.`);
  }
  function premarket() {
    if (S.over) return;
    S.stock = S.stock0 * (1 - 0.74 * Math.pow(S.fear, 1.15)) * (S.raise === "priced" ? 1.04 : 1);
    const chg = Math.round((S.stock / S.stock0 - 1) * 100);
    G.news(`Runway Bank shares ${chg < 0 ? "fall " + -chg : "rise " + chg}% before the open`);
  }
  function ratingsCut() {
    if (S.over) return;
    if (S.fear > 0.35) { G.news("Brackett Ratings cuts Runway Bank two notches, citing 'deposit volatility'"); addFear(0.03); }
    else G.news("Brackett Ratings affirms Runway Bank, outlook negative");
  }
  function podcaster() {
    if (S.over) return;
    if (S.fear > 0.3) { G.news("Billionaire podcaster to 2 million followers: 'GET YOUR MONEY OUT OF RUNWAY. NOW.'", { flash: true }); addFear(0.07); react("podcast"); }
    else { G.news("Billionaire podcaster on Runway Bank: 'honestly seems fine?'"); react("podcastMeh"); }
  }
  async function waltCall() {
    if (S.over) return;
    await say("walt", "I'm getting on a call with the VCs at 1. All 400. I'm going to tell them to stay calm. It worked at my kid's soccer game.", { mood: "smile" });
    const a = await G.decide({ from: "walt", mood: "smile", title: "Walt wants to tell 400 VCs to stay calm", meta: "1:00 pm call, dial-in already sent",
      body: `<p>Walt's opening line: <i>“The last thing anyone should do right now is panic.”</i></p><p>You could hand him numbers instead. Right now you can show ${bn(readyNow())} of usable cash against ${bn(S.unins)} of uninsured deposits.</p>`,
      options: [
        { id: "walt", label: "Let Walt do it his way", detail: "He's the CEO. He's very calm." },
        { id: "numbers", label: "Give him the numbers to read out", detail: "Cash, credit lines, what's ready today." },
        { id: "cancel", label: "Cancel the call", detail: "Four hundred VCs will notice the cancellation." }] });
    if (S.over) return;
    S.waltCall = a;
    T.at(Math.max(T.now() + 1, M(1, "13:00")), () => {
      if (S.over) return;
      S.waltDone = true;
      if (a === "walt") {
        addFear(0.08); S.mult *= 1.25;
        G.news("Runway CEO to venture investors: 'the last thing anyone should do is panic'", { flash: true });
        react("walt");
        say("walt", "Nailed it. Very calm call. Lots of people dropped off early, which I take as a sign they felt reassured.");
      } else if (a === "numbers") {
        S.cool.pub = T.now() + 120;
        const res = publishEffect(0.8);
        G.news(`Runway CEO walks investors through ${bn(readyNow(), 0)} of available cash`);
        say("walt", res === "bad" ? "Read the numbers. People did math out loud. I don't love it." : "Read out the numbers. Felt weird. Fewer questions than I expected?");
      } else {
        addFear(0.03);
        G.news("Runway Bank cancels call with venture investors");
        say("walt", "Fine. The sound bath guy says I'm holding tension in my jaw anyway.", { mood: "sad" });
      }
      render();
    });
  }
  async function katThursday() {
    if (S.over) return;
    const out = S.thuOut;
    const a = await ask("kat", `Kat again. I'm hearing ${bn(out, 0)} has left Runway today. Can you confirm?`, [
      { id: "confirm", label: "Confirm it, along with what we have left to pay" }, { id: "deny", label: "Deny it" }, { id: "none", label: "No comment" }],
      { timeout: 45, fallback: "none", timeoutText: "Kat files without you." });
    if (S.over) return;
    if (a === "confirm") {
      const res = publishEffect(0.6);
      G.news(res === "bad" ? `Runway Bank confirms ${bn(out, 0)} of outflows` : `Runway Bank confirms ${bn(out, 0)} of outflows, says ${bn(readyNow(), 0)} is ready`);
      say("kat", "Appreciate it. Genuinely.");
    } else if (a === "deny") {
      addFear(0.06);
      G.news(`Runway Bank denies heavy outflows; customers report ${bn(out, 0)} withdrawn`);
      say("kat", "Bold, given the line outside your branch.");
    } else { addFear(0.02); G.news("Runway Bank declines to comment on outflows"); }
  }
  function failWires() {
    S.warned.q1 = true;
    G.news("Runway Bank customers report failed wires", { flash: true });
    say("priya", `We're out of cash at the Fed. ${bn(S.queue)} of wires are stuck and the pile is growing.`, { mood: "shock" });
    say("whitcomb", "Wires are failing at Runway Bank. My patience is a real number. I keep it in a spreadsheet.", { mood: "angry" });
    react("failing");
  }
  function wiresClosed() {
    if (S.over) return;
    G.news(`Customers pulled ${bn(S.thuOut)} from Runway Bank on Thursday`);
    if (S.queue > 0.25) {
      S.patience -= 20;
      say("priya", `Wire desk is closed. We paid ${bn(S.thuOut)} today and we're ${bn(S.queue)} short at the Fed tonight.`, { mood: "sad" });
      if (S.patience <= 0) closeBank("closed-thursday");
    } else {
      say("priya", `Wire desk is closed. We paid ${bn(S.thuOut)} today, all of it on time. ${bn(S.cash)} left at the Fed.`, { mood: S.thuOut > 20 ? "worried" : "smile" });
      if (S.worstQueue < 0.25) {
        // Everyone who asked for their money got it. That travels too.
        addFear(-0.06); S.mult *= 0.85;
        G.news("Runway Bank paid every withdrawal on Thursday, people familiar say");
        say("raj", "ok my wire went through in like 20 minutes. honestly kind of anticlimactic", { thread: "founders" });
      }
    }
  }
  async function thursdayNight() {
    if (S.over) return;
    const pctOut = Math.round(100 * S.thuOut / 173);
    T.skip(AT.friWake - T.now());
    render();
    const f = friday();
    G.scene("Friday, before the open");
    G.objective("<b>Goal</b> Have enough cash lined up for the 9:00 open. Commissioner Whitcomb calls at 7:00.");
    await G.interlude({
      kicker: "Thursday, 6:00 pm", title: "Thursday night",
      body: `<p>Customers took ${bn(S.thuOut)} out of Runway Bank today, about ${pctOut}% of what they kept with you on Wednesday.${S.worstQueue > 0.25 ? ` At the worst point ${bn(S.worstQueue)} of wires were stuck.` : " Every wire went out on time."}</p><p>Overnight the requests keep coming. By 5:00 am ${bn(f.q)} is lined up for the 9:00 open, and still climbing. What you can raise by then: ${bn(f.avail)}.</p>${S.sale.state === "diligence" ? "<p>Colossus Bank's team is still in your books.</p>" : ""}`,
      ok: "Friday",
    });
  }
  function fridayNumbers() {
    if (S.over) return;
    const f = friday();
    say("priya", `Requests lined up for the 9:00 open: ${bn(f.q)}. What we can raise by then: ${bn(f.avail)}.${f.avail >= f.q ? " We can cover it." : " We can't."}`, { mood: f.avail >= f.q ? "smile" : "sad" });
  }
  async function verdict() {
    if (S.over) return;
    const f = friday();
    if (f.avail >= f.q) {
      await G.memo({ from: "whitcomb", title: "You can open", meta: "Friday, 7:00 am",
        body: `<p>Requests for the open: ${bn(f.q)}. Cash you can raise by 9:00: ${bn(f.avail)}.</p><p>You open. If a single wire fails today, I'll be in your lobby by lunch.</p>`, ok: "Open the doors" });
      if (S.over) return;
      S.over = true;
      finish("open", { f });
    } else {
      S.over = true;
      G.news("Regulators close Runway Bank; FDIC named receiver", { flash: true });
      finish(S.bonus ? "bonus" : "closed-friday", { f });
    }
  }
  function closeBank(kind) {
    if (S.over) return;
    S.over = true;
    G.news(kind === "marked" ? "Regulators seize Runway Bank after bond loss wipes out its capital" : "Regulators take possession of Runway Bank", { flash: true });
    finish(kind);
  }

  function script() {
    T.at(0, () => {
      G.news("Runway Bank sells $21bn of bonds at a $1.8bn loss, plans $2.25bn share sale", { flash: true, sub: "Filed at 4:01 pm" });
      say("walt", "8-K is out. Clean, transparent, proactive. We're getting ahead of this.", { mood: "smile" });
      say("walt", "Rates went up, bonds went down, we fixed it. Sloane says the book for the share sale is strong.");
    });
    T.at(1, priyaOpening);
    T.at(14, duncanPoints);
    T.at(48, () => raiseFlow(true));
    T.at(90, investorCall);
    T.at(122, katWednesday);
    T.at(150, brockAsk);
    T.at(204, bonusAsk);
    T.at(236, () => say("walt", "Heading to the leadership offsite first thing. Call if anything happens. Nothing will happen.", { mood: "smile" }));
    T.at(262, () => { if (!S.fhlb.prepped && !S.fhlb.moving) fhlbFlow(true); });
    T.at(AT.wedNight, wednesdayNight);
    T.at(AT.note, noteGoesOut);
    T.at(AT.thuOpen, thursdayOpens);
    T.at(AT.pricing, pricing);
    T.at(M(1, "06:30"), premarket);
    T.at(M(1, "07:00"), () => say("whitcomb", "Commissioner Whitcomb, Department of Financial Protection. We are watching your outflows. I want numbers every hour, and I want them to be true."));
    T.at(M(1, "07:40"), () => { if (S.fear > 0.3) say("walt", "Saw some chatter. This is a morale problem, not a money problem."); });
    T.at(M(1, "09:05"), () => say("walt", "The offsite has a sound bath at 10. Phone's on silent, but I'll feel it."));
    T.at(M(1, "10:00"), ratingsCut);
    T.at(M(1, "11:00"), podcaster);
    T.at(M(1, "11:30"), () => { if (S.sale.state === "none") saleFlow(true); });
    T.at(M(1, "12:00"), waltCall);
    T.at(M(1, "13:10"), () => { if (!S.over && S.fear > 0.5) G.news("Regional bank shares slide as the run on Runway Bank spreads"); });
    T.at(M(1, "14:00"), katThursday);
    T.at(M(1, "15:20"), () => { if (!S.over && S.fhlb.booked < S.fhlb.cap - 0.1) say("gary", "Friendly reminder: Home Loan Bank wires close at 4:00 sharp! Donuts optional."); });
    T.at(M(1, "15:40"), () => { if (!S.over) say("walt", "The sound bath guy says energy is contagious. That explains a lot, actually."); });
    T.at(M(1, "16:30"), () => { if (!S.over) say("priya", `Thirty minutes to the wire cutoff. ${S.queue > 0.25 ? bn(S.queue) + " is still waiting to go out." : "Everything requested so far has gone out."}`); });
    T.at(AT.wiresClose, wiresClosed);
    T.at(M(1, "17:30"), () => { if (!S.over) say("whitcomb", S.queue > 0.25 ? `You ended the day ${bn(S.queue)} short at the Fed. I'll call at 7 tomorrow morning with a decision.` : "You paid everything today. I'll call at 7 tomorrow morning about the open."); });
    T.at(AT.thuEnd, thursdayNight);
    T.at(AT.friOffer, () => { if (S.sale.state === "diligence" && S.sale.readyAt <= AT.friOffer) morganOffer(); });
    T.at(AT.fri6, fridayNumbers);
    T.at(M(2, "06:20"), () => { if (!S.over) say("walt", "Big day! I have a good feeling. I had a good feeling yesterday too, but this one's different."); });
    T.at(AT.friBonus, () => { if (!S.over && S.bonus) say("brittany", "Bonus run is complete!! 🎉 Have a great Friday, everyone!", { mood: "grin" }); });
    T.at(AT.friVerdict, verdict);
  }

  // Things that happen because of the numbers, not the clock.
  function checks(t) {
    if (S.over) return;
    if (awake(t) && t >= S.nextFounder && t < AT.friVerdict) { founderLine(); S.nextFounder = t + Math.round(R.range(5, 13) * (S.fear > 0.5 ? 0.6 : 1)); }
    if (!wiresOpen(t)) return;
    if (S.queue > 0.5 && !S.warned.q1) failWires();
    if (S.patience < 55 && !S.warned.p55) { S.warned.p55 = true; say("whitcomb", "Your wires have been failing for a while now. The spreadsheet is not pleased.", { mood: "angry" }); }
    if (S.patience < 25 && !S.warned.p25) { S.warned.p25 = true; say("whitcomb", "I've told the FDIC to have a team ready. They've asked about parking.", { mood: "angry" }); }
    if (S.patience <= 0) { closeBank("closed-thursday"); return; }
    if (S.cash < 3 && S.queue < 0.25 && pendingIn() < 1 && !S.warned.c3) { S.warned.c3 = true; say("priya", `Under ${bn(3, 0)} at the Fed and nothing on the way. We need to raise cash now.`, { mood: "worried" }); }
    const hr = Math.floor((t - AT.thuOpen) / 60);
    if (hr > S.lastHour && t < AT.wiresClose - 30) { S.lastHour = hr; priyaUpdate(t); }
  }
  function priyaUpdate(t) {
    const left = S.cash + pendingIn();
    let pace;
    if (S.rate < 0.002) pace = "at this pace we're fine for today.";
    else {
      const until = t + left / S.rate;
      pace = until >= AT.wiresClose ? "at this pace we make it to the 5:00 cutoff." : `at this pace we run dry around ${T.short(Math.floor(until))}.`;
    }
    say("priya", `${T.short(t)} update: ${bn(S.thuOut)} out so far. ${bn(S.cash)} at the Fed${pendingIn() > 0.05 ? ", " + bn(pendingIn()) + " on the way" : ""}; ${pace}`, { mood: S.queue > 0.25 ? "sad" : S.cash < 5 ? "worried" : "neutral", quiet: true });
  }

  /* ---------- the desk ---------- */
  const head = box(G.el.stage, "Runway Bank", { sub: "RUNW" });
  const tiles = {};
  const big = h("div", { class: "uw-big" });
  for (const [k, label] of [["dep", "Deposits"], ["cash", "Cash at the Fed"], ["queue", "Wires waiting"], ["fear", "Fear in the group chat"]]) {
    const b = h("b"), sm = h("small");
    big.append(h("div", null, h("span", { text: label }), b, sm));
    tiles[k] = { b, sm };
  }
  const chartEmpty = h("p", { class: "uw-empty", text: "The run starts when the wire desk opens: Thursday, 6:00 am." });
  const depChart = spark(null, { len: 133, h: 56, min: 0, max: 180, fill: true, label: "Deposits on Thursday" });
  const capL = h("span"), capR = h("span");
  const chartCap = h("p", { class: "uw-cap" }, capL, capR);
  head.body.append(big, h("div", { class: "uw-chart" }, chartEmpty, depChart.el, chartCap));

  const liq = box(G.el.stage, "Cash you can raise", { sub: "Everything lands at the Fed" });
  const rowsEl = h("div", { class: "uw-rows" });
  liq.body.append(rowsEl);
  const rows = {};
  function addRow(key, name, detail, onclick, keyCls, rowCls) {
    const size = h("div", { class: "uw-size" }), status = h("div", { class: "uw-status" });
    const btn = h("button", { type: "button", class: "tm-key" + (keyCls ? " " + keyCls : ""), onclick });
    rowsEl.append(h("div", { class: "uw-row" + (rowCls ? " " + rowCls : "") }, h("div", null, h("b", { text: name }), h("small", { text: detail })), size, status, btn));
    rows[key] = { size, status, btn };
  }
  addRow("afs", "Sell the last bonds", "Available-for-sale bonds. A small loss; cash in 30 minutes.", () => afsFlow());
  addRow("fhlb", "Home Loan Bank advance", "Borrow against mortgages. The collateral has to move first.", () => fhlbFlow(false));
  addRow("dw", "Fed discount window", "Borrow against loans and bonds, once they're pledged.", () => dwFlow());
  addRow("raise", "Share sale", "New equity, run by Halberd & Co.", () => raiseFlow(false));
  addRow("sale", "Sell the bank", "Colossus Bank buys banks on weekends.", () => saleFlow(false));
  addRow("htm", "Bonds held to maturity", "Bought when rates were low. You promised to hold them.", () => htmFlow(), "tm-key--red", "is-trap");

  const talk = box(G.el.stage, "Talk", { sub: "What you say moves the chat" });
  const talkRow = h("div", { class: "uw-talk" });
  talk.body.append(talkRow);
  function talkKey(label, fn) {
    const sm = h("small");
    const b = h("button", { type: "button", class: "tm-key tm-key--dark", onclick: fn }, h("span", { text: label }), sm);
    talkRow.append(b);
    return { b, sm };
  }
  const tk = { pub: talkKey("Publish liquidity numbers", () => publishFlow()), call: talkKey("Call a big depositor", () => callsFlow()), post: talkKey("Post in the founders' chat", () => postFlow()) };

  const bsBox = box(G.el.side, "Balance sheet", { sub: "$bn" });
  const bs = kv(bsBox.body, [
    ["cash", "Cash at the Fed"], ["afs", "Bonds for sale"], ["htm", "Bonds held to maturity"], ["loans", "Loans"], ["other", "Everything else"], ["assets", "Assets", { sum: true }],
    ["dep", "Deposits"], ["unins", "Above the insurance limit"], ["fhlb", "Home Loan Bank"], ["dw", "Discount window"], ["eq", "Equity", { sum: true }], ["eqm", "Equity with bonds at market"],
  ]);
  const prBox = box(G.el.side, "Pressure");
  const fearM = meter(prBox.body, { label: "Fear in the group chat", max: 1, fmt: deg, warn: 0.35, bad: 0.65 });
  const patM = meter(prBox.body, { label: "Commissioner's patience", max: 100, fmt: v => Math.max(0, Math.round(v)) + " of 100", invert: true, warn: 0.5, bad: 0.75 });
  const stBox = box(G.el.side, "RUNW", { sub: "Runway Bank shares" });
  const stk = kv(stBox.body, [["px", "Last"], ["chg", "Since the announcement"], ["mcap", "Market value"]]);
  const orgBox = box(G.el.side, "Who's in");
  const org = kv(orgBox.body, [["ceo", "Chief executive"], ["cfo", "Finance"], ["tre", "Treasury"], ["cro", "Chief Risk Officer"]]);
  org.el.classList.add("uw-org");

  function setRow(key, size, status, tone, label, enabled) {
    const r = rows[key];
    r.size.textContent = size;
    r.status.textContent = status;
    r.status.className = "uw-status" + (tone ? " is-" + tone : "");
    r.btn.textContent = label;
    r.btn.disabled = !enabled;
  }
  function render() {
    const t = T.now();
    const pin = pendingIn();
    tiles.dep.b.textContent = bn(S.deposits);
    tiles.dep.sm.textContent = S.withdrawn > 0.05 ? `${bn(S.withdrawn)} paid out` : "as of Wednesday's close";
    tiles.cash.b.textContent = bn(S.cash);
    tiles.cash.b.className = S.cash < 1 && wiresOpen(t) ? "down" : "";
    tiles.cash.sm.textContent = pin > 0.05 ? `+${bn(pin)} landing ${T.short(firstArrival())}` : wiresOpen(t) ? "wire desk open" : "wire desk closed";
    const failing = wiresOpen(t) && S.queue > 0.25;
    tiles.queue.b.textContent = bn(S.queue);
    tiles.queue.b.className = failing ? "down" : "";
    tiles.queue.sm.textContent = failing ? "stuck: no cash to send them" : wiresOpen(t) ? "paid as they come in" : t < AT.thuOpen ? "paid from Thu 06:00" : "paid from Fri 09:00";
    tiles.fear.b.textContent = deg(S.fear);
    tiles.fear.b.className = S.fear > 0.65 ? "down" : "";
    tiles.fear.sm.textContent = `${S.chatCount.toLocaleString("en-US")} messages since Wednesday`;
    const hist = S.depHist, on = hist.length > 1;
    chartEmpty.hidden = on;
    depChart.el.style.display = on ? "" : "none";
    chartCap.hidden = !on;
    if (on) { depChart.set(hist); capL.textContent = `06:00 ${bn(hist[0])}`; capR.textContent = `${bn(hist[hist.length - 1])} at ${T.short(Math.min(t, AT.wiresClose))}`; }

    const desk = bondDesk(t);
    if (S.afsState === "held") setRow("afs", bn(S.afs), desk ? "Bond desk open" : "Bond desk opens at 5:00", "", "Sell", desk && !S.busy.afs && !S.over);
    else if (S.afsState === "selling") setRow("afs", bn(S.afs), `Sold; lands ${T.short(S.incoming.find(x => x.src === "afs")?.at ?? t)}`, "good", "Selling", false);
    else setRow("afs", "–", "Sold", "", "Sold", false);

    const fleft = S.fhlb.cap - S.fhlb.booked;
    const fp = S.incoming.filter(x => x.src === "fhlb");
    let fs = S.fhlb.prepped ? "Collateral in place: 30 minutes a draw" : S.fhlb.moving ? `Collateral moving, ready ${T.short(S.fhlb.readyAt)}` : "Collateral not moved: about 2 hours";
    if (fp.length) fs = `${bn(fp.reduce((s, x) => s + x.amt, 0))} landing ${T.short(fp[0].at)}`;
    else if (fleft <= 0.05) fs = "Line used up";
    if (t >= AT.fhlbClose && !fp.length) fs = fleft > 0.05 ? "Closed for the day" : "Line used up";
    setRow("fhlb", fleft > 0.05 ? bn(fleft) + " left" : "–", fs, fp.length || S.fhlb.prepped ? "good" : "", "Call Gary", fleft > 0.05 && t < AT.fhlbClose && !S.busy.fhlb && !S.over);

    if (S.dw.state === "none") setRow("dw", "–", "Nothing pledged. Takes most of a day", t >= AT.thuOpen ? "bad" : "", "Pledge", !S.busy.dw && !S.over && !(t >= AT.talkLast));
    else if (S.dw.state === "pledging") setRow("dw", bn(S.dw.cap, 0), `Pledging; ready ${T.label(S.dw.readyAt)}`, "", "Check", !S.busy.dw && !S.over);
    else {
      const dleft = S.dw.cap - S.dw.booked, dp = S.incoming.filter(x => x.src === "dw");
      setRow("dw", dleft > 0.05 ? bn(dleft) + " left" : "–", dp.length ? `${bn(dp.reduce((s, x) => s + x.amt, 0))} landing ${T.short(dp[0].at)}` : "Ready: 20 minutes a draw", "good", "Borrow", dleft > 0.05 && !S.busy.dw && !S.over);
    }

    const rs = { planned: ["$2.25bn", "Prices Thursday 06:20", ""], tonight: ["$1.25bn", "Pricing tonight at 9:00", ""], priced: [bn(S.raised), "Priced, money in", "good"], dead: ["–", "Collapsed", "bad"], pulled: ["–", "Pulled", "bad"] }[S.raise];
    setRow("raise", rs[0], rs[1], rs[2], "Call Sloane", S.raise === "planned" && t < AT.tonight && !S.busy.raise && !S.over);

    const ss = S.sale.state;
    let saleTxt = "Colossus takes calls from Thursday 07:00", saleTone = "";
    if (ss === "none" && t >= AT.saleFirst) saleTxt = t <= AT.saleLast ? "Their diligence takes 14 hours" : "Too late to finish before Friday";
    if (ss === "diligence") { saleTxt = `Colossus in your books, done ${T.label(S.sale.readyAt)}`; saleTone = "good"; }
    if (ss === "offer") { saleTxt = "Offer on the table: one dollar"; saleTone = "good"; }
    if (ss === "declined") saleTxt = "You turned down the dollar";
    setRow("sale", ss === "offer" ? "$1" : "–", saleTxt, saleTone, "Call Colossus", ss === "none" && t >= AT.saleFirst && t <= AT.saleLast && !S.busy.sale && !S.over);

    if (!S.htmMarked) setRow("htm", bn(S.htmBook), `Worth ${bn(S.htmBook * HTM_RATIO)}. Selling any marks all of it down.`, "bad", "Sell", desk && !S.busy.htm && !S.over);
    else setRow("htm", bn(S.htmBook), "Marked to market", "bad", "Sold", false);

    const tl = (key, cdKey) => {
      if (S.over || !talkHours(t)) return [false, t < AT.thuOpen ? "From Thursday 06:00" : "Not tonight"];
      if ((S.cool[cdKey] ?? -1) > t) return [false, `Again at ${T.short(S.cool[cdKey])}`];
      return [!S.busy[key], key === "pub" ? `${Math.round(100 * readyNow() / Math.max(1, S.unins))} cents ready per uninsured dollar` : key === "call" ? `${DEPOSITORS.length - S.called.length} big depositors left to call` : "212 founders, 3 reporters"];
    };
    for (const [key, cd] of [["pub", "pub"], ["call", "call"], ["post", "post"]]) { const [en, txt] = tl(key, cd); tk[key].b.disabled = !en; tk[key].sm.textContent = txt; }

    const assets = S.cash + (S.afsState === "sold" ? 0 : S.afs) + S.htmBook + S.loans + S.other;
    bs.set("cash", f1(S.cash), S.cash < 1 ? "down" : "");
    bs.set("afs", f1(S.afsState === "sold" ? 0 : S.afs));
    bs.set("htm", f1(S.htmBook));
    bs.set("loans", f1(S.loans));
    bs.set("other", f1(S.other));
    bs.set("assets", f1(assets));
    bs.set("dep", f1(S.deposits));
    bs.set("unins", f1(S.unins), "dim");
    bs.set("fhlb", f1(S.fhlb.base + S.fhlb.arrived));
    bs.set("dw", f1(S.dw.arrived));
    bs.set("eq", f1(S.equity), S.equity < 0 ? "down" : "");
    const eqm = S.equity - (S.htmMarked ? 0 : S.htmBook * (1 - HTM_RATIO));
    bs.set("eqm", f1(eqm), eqm < 0 ? "down" : "up");
    fearM.set(S.fear);
    patM.set(Math.max(0, S.patience));
    stk.set("px", "$" + S.stock.toFixed(2));
    const chg = S.stock / S.stock0 - 1;
    stk.set("chg", (chg >= 0 ? "+" : "") + (chg * 100).toFixed(1) + "%", chg < -0.005 ? "down" : chg > 0.005 ? "up" : "");
    stk.set("mcap", bn(S.stock * S.shares));
    org.set("ceo", t < AT.thuOpen ? "Walt Ashby" : "Walt Ashby, at an offsite");
    org.set("cfo", "You");
    org.set("tre", "Priya Nandakumar");
    org.set("cro", "Vacant since April", "down");
  }

  /* ---------- endings ---------- */
  const FACTS = `<p>Runway Bank is invented. Silicon Valley Bank was not. On Wednesday 8 March 2023 it said it had sold about $21bn of bonds at a loss of about $1.8bn and would raise $2.25bn of new capital. On Thursday its shares fell about 60% and customers asked to take out $42bn in a single day. By that evening the bank was about $958m short at the Fed, and customers had lined up roughly another $100bn for Friday. California regulators closed it on the morning of Friday 10 March and handed it to the FDIC. At the time it was the second-largest bank failure in US history.</p>
<p>The hole had been there for a year: about $91bn of bonds the bank meant to hold to maturity were worth about $15bn less than it had paid, close to its whole equity of about $16bn. About nine in ten dollars of its deposits sat above the $250,000 insurance limit, and many of the depositors were startups that shared the same investors and the same group chats. The bank had gone without a chief risk officer for about eight months in 2022.</p>
<p>On Sunday 12 March the Treasury, the Fed and the FDIC invoked the systemic risk exception to protect every depositor, insured or not, and the Fed opened a lending programme that valued bonds at par. HSBC bought the bank's UK arm for £1 on the Monday. First Citizens bought most of the US bank later that month.</p>`;
  const ENDS = {
    "closed-thursday": { title: "Closed on Thursday", tone: "bad",
      verdict: () => `The wires stopped going out at ${T.short(S.firstFail ?? T.now())} on Thursday, and Commissioner Whitcomb's spreadsheet ran out of patience before your customers ran out of requests.`,
      lesson: "<p>A run is a timing problem before it is a solvency problem. Cash that lands at four doesn't pay a wire at eleven: the Home Loan Bank needs a couple of hours to move collateral, and the discount window needs most of a day.</p>" },
    "closed-friday": { title: "Closed before Friday's open", tone: "bad",
      verdict: c => `You got through Thursday. Then the requests lined up for Friday morning came to ${bn(c.f.q)}, and by 9:00 you could raise ${bn(c.f.avail)}.`,
      lesson: "<p>This is close to how the real bank ended. The money existed somewhere: bonds the Fed would lend against, a Home Loan Bank line. It just wasn't pledged, moved and ready when the run started, and by then the run was faster than the paperwork.</p>" },
    bonus: { title: "Bonus day", tone: "bad",
      verdict: c => `At 6:55 on Friday the annual bonuses went out. At 7:00 Commissioner Whitcomb called: ${bn(c.f.q)} of requests for the open, ${bn(c.f.avail)} you could raise. The bank closed. The bonuses did not come back.`,
      lesson: "<p>Silicon Valley Bank paid staff their annual bonuses on 10 March 2023, hours before regulators took it over, according to reports at the time. Nobody approving a routine payment run expects it to be the bank's last.</p>" },
    marked: { title: "Marked to market", tone: "bad",
      verdict: () => "You sold bonds you had promised to hold to maturity. After that the accounting rules wouldn't let you call the rest of the book held to maturity either, so all of it was marked down at once, and the bank's capital went with it.",
      lesson: "<p>The $15bn loss on bonds held to maturity was real all along, but it only reached capital if the bonds were sold. Selling them to raise cash turned a liquidity problem into a solvency problem in one afternoon.</p>" },
    sold: { title: "Sold for a dollar", tone: "good",
      verdict: c => c.f && c.f.avail >= c.f.q
        ? `Colossus Bank bought Runway Bank for one dollar. You had ${bn(c.f.avail)} ready against ${bn(c.f.q)} of requests for the open, so you could have opened on your own. Colossus's shareholders would like to thank you personally.`
        : "Colossus Bank bought Runway Bank for one dollar. Depositors kept every cent, shareholders kept nothing, and Walt kept his parking space for one more week.",
      lesson: "<p>A sale protected every depositor without the government stepping in, which is more than the real bank managed. It only worked because the buyer's diligence started a day before the end, while there was still a bank to sell.</p>" },
    open: { title: "Open on Monday", tone: "good",
      verdict: c => `At 9:00 on Friday the wires went out: ${bn(c.f.q)}, all of it on time. By noon the requests had slowed to a trickle. Runway Bank opens on Monday with fewer deposits and a reputation for paperwork. Walt credits the sound bath.`,
      lesson: "<p>You did what the real bank didn't: collateral pledged before anyone needed it, and numbers instead of adjectives. A run stops when people believe they can get their money out, and the quickest way to make them believe it is to let them.</p>" },
  };
  function recap() {
    const items = [];
    items.push(S.dw.state === "none" ? "You never pledged collateral at the discount window."
      : `Your collateral at the discount window was ready ${T.label(S.dw.readyAt)}${S.dw.readyAt <= M(1, "09:00") ? ", before the run got going" : ", after the run had started"}.`);
    items.push(S.fhlb.booked > 0 ? `You borrowed ${bn(S.fhlb.booked)} from the Home Loan Bank${S.fhlb.readyAt != null && S.fhlb.readyAt <= AT.thuOpen ? ", with the collateral moved the night before" : ""}.` : "You never drew on the Home Loan Bank line.");
    items.push(S.note > 0 ? "Talon Ventures told its founders to move their money at 5:55 on Thursday morning." : "Brock never sent his note.");
    if (S.waltCall) items.push(!S.waltDone && S.waltCall !== "cancel" ? "Walt's 1:00 call with 400 VCs never happened. The bank closed first."
      : { walt: "Walt told 400 VCs not to panic. They panicked.", numbers: "Walt read out numbers instead of adjectives.", cancel: "You cancelled Walt's call, which people noticed." }[S.waltCall]);
    items.push({ priced: "The share sale priced.", dead: "The share sale collapsed on Thursday morning.", pulled: "You pulled the share sale.", tonight: "The share sale never priced.", planned: "The share sale never priced." }[S.raise]);
    items.push(`Fear in the founders' chat peaked at ${deg(S.peakFear)}${S.worstQueue > 0.25 ? `, and at the worst point ${bn(S.worstQueue)} of wires were stuck` : ", and every wire went out on time"}.`);
    return "<ul>" + items.map(x => `<li>${x}</li>`).join("") + "</ul>";
  }
  function slipChart() {
    const hist = S.depHist;
    if (hist.length < 2) return null;
    const c = spark(null, { len: 133, h: 70, min: 0, max: 180, fill: true, label: "Deposits on Thursday" });
    c.set(hist);
    return h("div", { class: "uw-slipchart" },
      h("p", { text: `Deposits on Thursday, 6:00 am to 5:00 pm: ${bn(hist[0])} to ${bn(hist[hist.length - 1])}` }), c.el);
  }
  function finish(kind, ctx = {}) {
    const end = T.now();
    const hours = kind === "open" ? 113 : Math.round(end / 60);
    const e = ENDS[kind];
    render();
    G.end({
      ending: kind, title: e.title, tone: e.tone, verdict: e.verdict(ctx), score: hours,
      stats: [
        { label: "Hours open", value: kind === "open" ? "113, and counting" : String(hours) },
        { label: "Deposits paid out", value: bn(S.withdrawn + (kind === "open" && ctx.f ? ctx.f.q : 0)) },
        { label: "Peak fear in the chat", value: deg(S.peakFear) },
        { label: "RUNW at the end", value: "$" + S.stock.toFixed(2) },
      ],
      extra: slipChart(),
      sections: [
        { title: "How your run went", html: recap() },
        { title: "What really happened", html: FACTS },
        { title: "The lesson", html: e.lesson },
      ],
      links: [{ href: "../../projects/contagion-simulator/", label: "My contagion simulator" }],
      delay: 1600,
    });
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
    G.chat.thread("walt");
    G.chat.thread("priya");
    G.chat.thread("founders", { title: "Founders Who Lunch", group: true, sub: "212 members", avatar: "FW" });
    G.scene("Wednesday evening");
    G.objective("<b>Goal</b> Keep Runway Bank open past Friday's close. Every withdrawal is paid from cash at the Fed.");
    G.news("Runway Bank (RUNW) closes at $267.83 ahead of results update", { at: "16:00" });
    script();
    T.start();
    G.tutorial?.([
      { el: () => tiles.cash.b.parentElement, text: "Every withdrawal is paid from this cash. Stay open past Friday's close." },
      { reply: true, text: "{who} needs an answer. Tap one, or press its number.", phone: "{who} needs an answer. Tap one." },
      { el: ".tm-modal .tm-opts", act: true, text: "Memos are decisions. Pick one." },
      { el: () => rowsEl.firstChild, text: "Keys like this raise cash. Some take hours to land." },
      { el: ".tm-speed", text: "Time runs. Pause or speed it up. *Space* pauses.", phone: "Time runs. Pause or speed it up here." },
    ]);
  })();
})();

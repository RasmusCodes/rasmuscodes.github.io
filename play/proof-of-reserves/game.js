/* Proof of Reserves. You founded Nimbus Exchange (invented). You also own Sonoma Research (invented), a trading
   firm that has been borrowing your customers' money for years. The real case behind it is FTX and Alameda
   Research, November 2022. Every person and firm in the game is made up; the facts in the post-mortem are not.

   Sources for "What really happened": the fact list supplied with this game's brief, drawn from public reporting,
   trial testimony and the court record of the bankruptcy:
   - 2 Nov 2022: CoinDesk reported that much of Alameda Research's balance sheet was FTT, a token FTX created.
   - 6 Nov 2022: the head of Binance said it would sell its FTT; customers tried to withdraw about $6bn in 72 hours.
   - 8 Nov 2022: FTX stopped processing withdrawals; Binance signed a non-binding letter of intent to buy it and
     walked away the next day after looking at the books.
   - 11 Nov 2022: FTX filed for bankruptcy; that night hundreds of millions of dollars left its wallets in an
     unauthorised transfer. About $8bn of customer money was missing.
   - Trial testimony: Alameda could run a negative balance, was exempt from automatic liquidation and had a line
     of credit of about $65bn.
   - The founder was arrested in the Bahamas in December 2022, convicted on all seven counts in November 2023 and
     sentenced to 25 years in March 2024.
   - FTX's estate planned to repay customers about 118% of their claims valued at November 2022 prices (crypto
     prices had since risen a lot); the plan was approved in October 2024.
   Numbers inside the game (balances, prices, sentences) are invented and only loosely shaped like the real case. */
(function () {
  "use strict";
  const { h, money, clamp, box, kv, spark, esc, num } = Term;
  const bn = (v, dp) => money(v * 1e9, dp == null ? {} : { dp });
  const usd = v => "$" + v.toFixed(2);
  const chg = v => (v > 0.0005 ? "+" : v < -0.0005 ? "-" : "") + Math.abs(v * 100).toFixed(1) + "%";
  const f1 = v => (Math.abs(v) < 0.05 ? "0.0" : v.toFixed(1));
  const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
  const times = n => (n === 1 ? "once" : n === 2 ? "twice" : n + " times");
  const andList = a => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);

  const DAYS = [
    { d: "Wed", date: "2 Nov", name: "Wednesday" }, { d: "Thu", date: "3 Nov", name: "Thursday" },
    { d: "Fri", date: "4 Nov", name: "Friday" }, { d: "Sat", date: "5 Nov", name: "Saturday" },
    { d: "Sun", date: "6 Nov", name: "Sunday" }, { d: "Mon", date: "7 Nov", name: "Monday" },
    { d: "Tue", date: "8 Nov", name: "Tuesday" }, { d: "Wed", date: "9 Nov", name: "Wednesday" },
    { d: "Thu", date: "10 Nov", name: "Thursday" }, { d: "Fri", date: "11 Nov", name: "Friday" },
  ];
  const SLOT = ["09:00", "13:00", "17:00", "21:00"];
  const FRAC = [0.2, 0.2, 0.2, 0.4];          // share of a day's withdrawal requests in each block of time
  let S = null;                               // the state; defined below, read by stamp()

  const G = Term.game({
    slug: "proof-of-reserves",
    title: "Proof of Reserves",
    kicker: "Ten days, one hole, every ending in court",
    logline: "You founded Nimbus Exchange. You also own Sonoma Research, a trading firm that has been borrowing your customers' money for years. This morning a crypto news site published Sonoma's balance sheet, and most of it is NIMB, a token Nimbus printed. Customers' balances add up to $22.0bn. You have about $14bn. Nobody outside the inner circle knows yet.",
    clock: false,
    stamp: () => (S ? `${DAYS[S.day].d} ${SLOT[S.slot]}` : ""),
    castOrder: ["sasha", "milo", "gordon", "silas", "annika", "lukas", "tessa", "holders"],
    cast: {
      sasha: { name: "Sasha Whitlock", role: "Chief executive", firm: "Sonoma Research", mood: "smug",
        bio: "Runs the trading firm you own. Keeps seven versions of its balance sheet, one for each lender.",
        face: { skin: 0.08, hair: "ponytail", hairTone: 0.78, glasses: "round", top: "tee", tie: false, age: 0.26, mouth: 0.4, brows: 0.35, head: 0.4 } },
      milo: { name: "Milo Ferrante", role: "Head of engineering", firm: "Nimbus Exchange",
        bio: "Wrote the matching engine in a weekend and Sonoma's overdraft in an afternoon. Logs everything.",
        face: { skin: 0.4, hair: "mop", hairTone: 0.12, top: "hoodie", tie: false, beard: "stubble", headset: true, age: 0.24, jaw: 0.35 } },
      gordon: { name: "Gordon Pell", role: "General counsel", firm: "Nimbus Exchange", mood: "worried",
        bio: "Has asked you not to put things in writing, in writing, 212 times.",
        face: { skin: 0.18, hair: "receding", hairTone: 0.86, glasses: "square", top: "suit", tie: true, age: 0.74, jaw: 0.62, brows: 0.7, head: 0.65 } },
      silas: { name: "Silas Moreau", role: "Adviser", firm: "Nimbus Exchange", mood: "smile",
        bio: "Thinks only in expected value. Has never met a good bet he wouldn't make twice as big.",
        face: { skin: 0.28, hair: "curly", hairTone: 0.32, glasses: "thick", top: "sweater", tie: false, beard: "goatee", age: 0.4, nose: 0.65 } },
      annika: { name: "Annika Steele", role: "Brand ambassador", firm: "Nimbus Exchange", mood: "grin",
        bio: "Two-time world champion in the javelin, retired. Paid in NIMB. Has never asked what NIMB is.",
        face: { skin: 0.66, hair: "long", hairTone: 0.12, top: "blazer", tie: false, earring: true, age: 0.4, jaw: 0.55, mouth: 0.65 } },
      lukas: { name: "Lukas Varga", role: "Chief executive", firm: "Basalt", mood: "smug",
        bio: "Runs the world's biggest exchange from no fixed address. Holds some NIMB. Tweets first.",
        face: { skin: 0.2, hair: "buzz", hairTone: 0.2, top: "turtleneck", tie: false, age: 0.5, jaw: 0.78, brows: 0.62 } },
      tessa: { name: "Tessa Lindahl", role: "Reporter", firm: "The Mempool",
        bio: "Published Sonoma's balance sheet this morning. Has follow-up questions.",
        face: { skin: 0.86, hair: "curly", hairTone: 0.05, glasses: "round", top: "sweater", tie: false, earring: true, age: 0.32, mouth: 0.45 } },
      holders: { name: "Nimbus Holders", role: "Customers' group chat", firm: "18,400 members", face: null, avatar: "NH",
        bio: "Unofficial. Rule one: no price talk. Rule two: see rule one." },
      marcus: { name: "Marcus Dowd", role: "Baker", extra: true, face: { skin: 0.72, hair: "short", hairTone: 0.1, top: "tee", tie: false, beard: "full", cap: true, age: 0.45 } },
      yuki: { name: "Yuki Morioka", role: "PhD student", extra: true, face: { skin: 0.22, hair: "bob", hairTone: 0.05, glasses: "square", top: "hoodie", tie: false, age: 0.22 } },
      dolores: { name: "Dolores Ruiz", role: "Retired librarian", extra: true, face: { skin: 0.45, hair: "bun", hairTone: 0.92, glasses: "round", top: "sweater", tie: false, age: 0.84 } },
      ben: { name: "Ben Kowalczyk", role: "Lorry driver", extra: true, face: { skin: 0.16, hair: "short", hairTone: 0.5, top: "vest", tie: false, beard: "full", cap: true, age: 0.55 } },
      priti: { name: "Priti Shah", role: "Software developer", extra: true, face: { skin: 0.58, hair: "long", hairTone: 0.04, top: "tee", tie: false, earring: true, age: 0.3 } },
      rob: { name: "Rob Feeney", role: "Moderator", firm: "Nimbus Holders", extra: true, face: { skin: 0.1, hair: "side", hairTone: 0.4, top: "hoodie", tie: false, beard: "stubble", glasses: "thick", age: 0.32 } },
      harold: { name: "Harold Brink", role: "Chief restructuring officer", firm: "Nimbus Exchange", extra: true, face: { skin: 0.34, hair: "bald", hairTone: 0.82, top: "suit", tie: true, glasses: "thick", age: 0.8, jaw: 0.7 } },
      quill: { name: "Marjorie Quill", role: "Defence counsel", firm: "Quill & Hart", extra: true, face: { skin: 0.06, hair: "bob", hairTone: 0.6, top: "blazer", tie: false, glasses: "square", age: 0.6 } },
    },
    how: [
      "Each day you get <b>three actions</b> on the desk. Each one takes a few hours, and customers keep withdrawing while you work.",
      "Withdrawals are paid from <b>liquid assets</b>. Everything else is NIMB, venture stakes and a building.",
      "Every key buys time, and most of them make the hole or the <b>evidence</b> bigger. The Books panel shows the real numbers.",
      "Every ending is in court. Your score is <b>years sentenced</b>, so lower is better. Number keys answer messages.",
    ],
    endings: [
      { id: "seven-counts", title: "Seven counts", hint: "Do what the real founder did: tweet, wait for a rescue, pause, file." },
      { id: "letter-of-intent", title: "Letter of intent", hint: "Treat a non-binding letter as if it binds." },
      { id: "proof-of-liabilities", title: "Proof of liabilities", hint: "Publish the other side of the balance sheet before anyone makes you." },
      { id: "double-or-nothing", title: "Double or nothing", hint: "Silas has a coin. Let him flip it twice." },
      { id: "naming-rights", title: "Naming rights", hint: "Spend the last liquid dollar on marketing." },
      { id: "extradition", title: "Extradition", hint: "Buy a house somewhere without an extradition treaty. Then go there." },
      { id: "disappearing-messages", title: "Disappearing messages", hint: "Make the evidence disappear, more than once." },
    ],
    score: { label: "Years sentenced", better: "lower", fmt: v => v + (v === 1 ? " year" : " years") },
  });

  const R = G.rand;
  const say = (who, text, o) => G.chat.say(who, text, o);
  // People who have lawyered up, resigned or stopped typing stay quiet.
  const sasha = (t, o) => { if (S.who.sasha === "Answering") say("sasha", t, o); };
  const gordon = (t, o) => { if (!S.gordonGone && S.who.gordon === "Answering") say("gordon", t, o); };
  const milo = (t, o) => { if (S.who.milo === "Answering") say("milo", t, o); };

  /* ---------- the real books ($bn) ---------- */
  const NIMB0 = 0.15, PX0 = 22.4;             // 150m NIMB held by Nimbus and Sonoma, at $22.40
  S = {
    day: 0, slot: 0, open: false, busy: null, over: false, filed: null, endPhase: null,
    bal: 22, bal0: 22, cash: 4.6, btc: 4.2, cold: 0.7, nimb: NIMB0, px: PX0, pxOpen: PX0,
    venture: 1.6, property: 0.4, items: [], itemN: 0, sonoma: 13.8,
    fear: 0.1, peakFear: 0.1, mult: 1, calm: 0, support: 0,
    queue: 0, failing: false, failN: 0, failMemo: 0, banner: false, bannerUsed: false,
    paused: false, pauseAt: null, pauseDay: null, paidAtPause: null, resumed: null, run: false, runAt: null,
    paid: 0, req: [], paidD: [], chatD: [], hist: [PX0], holeD: [], lastNight: null,
    ex: [], tweets: [], por: null, truth: null, drawn: 0, lenders: null,
    bought: 0, nimbSold: 0, ads: [], adSpend: 0, mktDrained: false, mktDay: null,
    ventureSold: 0, ventureCash: 0, flips: [], house: null, warned: false, fled: false, calledIt: false,
    tamper: [], keys: false, flagOff: false,
    loi: null, loiBet: null, loiDeclined: false, lukasSat: null, called: false,
    tessa: [], tessaLies: [], sashaTweet: false, lukasBuy: 0, tessaStory: null, knowsTruth: false, theft: 0, testified: null,
    who: { sasha: "Answering", milo: "Answering", gordon: "Answering", silas: "Computing", annika: "Answering" },
    asks: 0, used: {}, gordonGone: false,
  };
  window.__por = { S, idle: () => S.open && !S.busy && !S.over, asks: () => S.asks };   // for the playtest driver

  const slip = () => (S.run ? 0.03 : 0.015);                 // the cost of selling bitcoin in a hurry
  const liquid = () => S.cash + S.btc;
  // Cash you could actually send today. S.cold is bitcoin in deep cold storage: days to move, so never in a hurry.
  const capacity = () => S.cash + Math.max(0, S.btc - S.cold) / (1 + slip());
  const itemsBook = () => S.items.reduce((s, x) => s + x.book, 0);
  const assets = () => liquid() + S.nimb * S.px + S.venture + S.property + itemsBook();
  const hole = () => S.bal - assets();
  const rate = f => 0.004 + 0.17 * f * f;                     // share of balances requested per day
  const abs = () => S.day * 4 + S.slot;
  const now = () => `${DAYS[S.day].d} ${SLOT[S.slot]}`;
  const HOLE0 = hole();
  S.holeD.push(HOLE0);

  function addFear(d) { S.fear = clamp(S.fear + d, 0.02, 0.99); S.peakFear = Math.max(S.peakFear, S.fear); }
  function shock(p) { S.px = Math.max(0.6, S.px * p); }
  // Take x out of liquid assets: cash first, then sell bitcoin.
  function spend(x) {
    const c = Math.min(S.cash, x);
    S.cash -= c; x -= c;
    if (x > 1e-9) S.btc = Math.max(Math.min(S.btc, S.cold), S.btc - x * (1 + slip()));
  }

  // One block of time: 09-13, 13-17, 17-21 or overnight.
  function chunk(i) {
    const frac = FRAC[i], k = frac / 0.25;
    let m = S.mult;
    if (S.calm > 0) { m *= 0.2; S.calm--; }
    if (S.failing) m *= 2.4;
    const dd = Math.log(S.px / S.pxOpen);
    if (dd < -0.08) m *= 1 + Math.min(1.2, -dd * 2);
    addFear((S.run ? 0.17 : 0.085) * k * S.fear * (1 - S.fear) * m);
    if (S.paused) S.fear = Math.max(S.fear, 0.96);
    // New requests come from balances nobody has asked for yet. While paused they still arrive, and get stuck.
    const r = Math.max(0, S.bal - S.queue) * rate(S.fear) * frac;
    S.queue += r;
    S.req[S.day] = (S.req[S.day] || 0) + r;
    if (!S.paused && !S.banner) {
      const pay = Math.min(S.queue, capacity());
      if (pay > 1e-6) {
        spend(pay);
        S.queue -= pay; S.bal -= pay; S.paid += pay;
        S.paidD[S.day] = (S.paidD[S.day] || 0) + pay;
      }
    }
    S.banner = false;
    S.failing = !S.paused && S.queue > 0.03;
    if (S.failing) S.failN++;
    const drift = -0.04 * (S.fear - 0.12) * (S.run ? 1.4 : 1) * k;
    const noise = R.gauss() * (S.run ? 0.04 : 0.018) * Math.sqrt(k);
    S.px = Math.max(0.6, S.px * Math.exp(drift + noise + S.support));
    S.support *= 0.35;
    S.chatD[S.day] = (S.chatD[S.day] || 0) + Math.round(frac * (300 + 26000 * S.fear * S.fear) * (0.8 + 0.4 * R.next()));
    S.hist.push(S.px);
  }

  /* ---------- evidence ---------- */
  let lastThud = 0;
  function exhibit(text) {
    S.ex.push({ n: S.ex.length + 1, text, at: now() });
    const t = performance.now();
    if (t - lastThud > 600) { G.sfx("thud"); lastThud = t; }
    bump(dayEx);
    bump(evCount);
  }
  for (const [at, text] of [
    ["2019", "A line of code: sonoma_overdraft_ok = true"],
    ["2019", "Another line: sonoma_skip_liquidation = true"],
    ["2020", "Sonoma's credit line on the exchange: $40bn, typed in by hand"],
    ["2022", "Seven versions of Sonoma's balance sheet, one for each lender"],
  ]) S.ex.push({ n: S.ex.length + 1, text, at, old: true });

  /* ---------- the customers' group chat ---------- */
  const LINES = {
    calm: [
      ["rob", "Welcome to Nimbus Holders (unofficial). Rule one: no price talk. Rule two: see rule one."],
      ["marcus", "anyone read the Mempool piece? is a balance sheet that's mostly NIMB good or bad"],
      ["priti", "it's like a bakery whose main asset is vouchers for the bakery"],
      ["marcus", "i run a bakery. please don't"],
      ["ben", "bought more NIMB this morning. i buy every dip. i've been buying this one since june"],
      ["yuki", "my stipend is on nimbus because the app is pretty. is that a reason"],
      ["dolores", "My grandson set up my account. He says Nimbus is the safe one because it has a stadium."],
      ["rob", "Reminder: no price talk. Also NIMB is down a bit, if anyone was wondering."],
    ],
    uneasy: [
      ["yuki", "withdrew $200 to test it. it worked. withdrew $200 more to test it again"],
      ["priti", "the founder hasn't tweeted in three hours. is that a lot for him"],
      ["marcus", "payroll's on friday and it's in stablecoins on nimbus. they're called stable. it's in the name"],
      ["ben", "NIMB down again. buying. this is what i do"],
      ["rob", "Mods are asking everyone to stay calm. Mods would also like to know how."],
      ["priti", "moved half to a hardware wallet. the hardware wallet is in my sock drawer. i check on it"],
      ["dolores", "My grandson says not to worry. He says it the way doctors say it."],
    ],
    scared: [
      ["yuki", "my withdrawal says pending. it's been pending for 40 minutes. that's a long time to be pending"],
      ["marcus", "if anyone from nimbus reads this: i have nine staff and their wages are in there"],
      ["ben", "not buying this dip"],
      ["dolores", "My grandson says not to panic. He has also moved his money."],
      ["priti", "on-chain: nimbus hot wallet down $400m in an hour. i'm not saying anything. the blockchain is"],
      ["rob", "Removed 214 posts that just said “withdraw”. Kept the one that said it politely."],
      ["yuki", "got my money out. i feel like i left a building. sorry to everyone still in the building"],
    ],
    panic: [
      ["marcus", "my accountant asked what plan b is. plan b was the stablecoins"],
      ["yuki", "the app still shows my balance. is the balance real or is the app real"],
      ["ben", "the stadium's still there. i drove past it. it's very big"],
      ["dolores", "My house deposit is in there. The closing is on Thursday."],
      ["priti", "started a spreadsheet of everyone's balances. nimbus can borrow it if they need one"],
      ["rob", "I've been a mod for two years. I'd like to resign but I don't know who to resign to."],
    ],
    paused: [
      ["yuki", "withdrawals paused. like a pause button you can't unpress"],
      ["marcus", "told the staff wages will be late. they were kind about it. that was worse"],
      ["priti", "a pause is a no that's still thinking about it"],
      ["ben", "i'm not buying anything. i want that on the record"],
      ["dolores", "My grandson has stopped saying things."],
      ["rob", "Pinned: a list of lawyers. Unpinned: the list of reasons to stay calm."],
    ],
    filed: [
      ["rob", "Chat renamed to Nimbus Creditors (unofficial). Same rules."],
      ["dolores", "I've never been a creditor before. My grandson says it's like being a customer, but later."],
      ["marcus", "the bank lent me payroll. a normal bank. it has a building and a manager called Sue"],
      ["priti", "updated the spreadsheet. it's very long now"],
    ],
  };
  const REACT = {
    tweet: [["priti", "he tweeted that assets are fine. has anyone ever tweeted that about assets that were fine"], ["ben", "see? fine. buying"]],
    tweetRun: [["yuki", "he says assets are fine and my withdrawal still says pending. only one of those can be true"], ["marcus", "screenshotting it. not sure what for yet"]],
    tweetBad: [["priti", "he tweeted that withdrawals are normal. they're not"], ["rob", "Mods have no comment. Mods are also customers."]],
    por: [["dolores", "Is a proof of reserves like a bank statement? My bank statement has two sides."], ["priti", "it lists what they have. it doesn't list what they owe. that's half a balance sheet"]],
    porDebunk: [["priti", "so the proof of reserves was the reserves. without the thing the reserves are for"], ["ben", "not buying this one"]],
    truth: [["marcus", "they published it. {hole} missing. well. at least they told us"], ["priti", "first exchange i've seen publish the liabilities side. it's the bad side"], ["rob", "Mods have no comment. Mods are also customers."]],
    buy: [["ben", "NIMB *green*. someone big is buying"], ["priti", "someone big is buying NIMB. with whose money though"]],
    sellNimb: [["priti", "on-chain: a nimbus wallet just sold NIMB into a thin book. the exchange is selling its own token"], ["ben", "ok that's weird even for me"]],
    ads: [["yuki", "the javelin lady is on my phone again"], ["marcus", "they're buying adverts during this. that's either confidence or the opposite"]],
    lenders: [["priti", "sonoma's lenders are dumping NIMB. that was sonoma's collateral. and sonoma is basically nimbus"], ["ben", "buying. no. not buying. i don't know"]],
    lukasHint: [["priti", "the basalt guy just tweeted “liquidity matters”. that's about us"], ["ben", "liquidity always matters. buying"]],
    run: [["yuki", "basalt is selling its NIMB. basalt knows things"], ["marcus", "withdrawing payroll now. sorry nimbus. it's not you, it's the stadium"], ["rob", "Pinned: how to withdraw. Not because you should. Because people keep asking."]],
    failing: [["yuki", "my withdrawal *failed*. it just says failed"], ["marcus", "mine too. nine people's wages"], ["priti", "on-chain: the hot wallet is basically empty"]],
    pause: [["yuki", "withdrawals paused"], ["dolores", "My grandson says paused means paused. He's very quiet."], ["marcus", "i'd like to speak to someone. anyone. a bot is fine"]],
    loi: [["ben", "basalt is *buying* them. buying NIMB"], ["priti", "it says non-binding. somebody look up non-binding"]],
    resume: [["yuki", "withdrawals are back!! basalt has them"], ["priti", "back, on a non-binding letter. get it out now if you can"]],
    walk: [["ben", "basalt walked. i'm not buying anything ever again"], ["dolores", "My grandson says non-binding means they could leave. I wish someone had said."]],
    flipWin: [["priti", "on-chain: nimbus sent {stake} to a wallet labelled “coin” and it came back doubled. what"]],
    flipLose: [["priti", "on-chain: nimbus sent {stake} to a wallet labelled “coin”. it hasn't come back"]],
    file: [["rob", "Chat renamed to Nimbus Creditors (unofficial). Same rules."], ["marcus", "creditor. i bake bread. now i'm a creditor"]],
  };
  function holderTalk(n = 1) {
    for (let j = 0; j < n; j++) {
      const b = S.filed ? "filed" : S.paused ? "paused" : S.fear < 0.2 ? "calm" : S.fear < 0.45 ? "uneasy" : S.fear < 0.75 ? "scared" : "panic";
      const pool = LINES[b];
      if (!S.used[b]) S.used[b] = [];
      let left = pool.map((_, i) => i).filter(i => !S.used[b].includes(i));
      if (!left.length) { S.used[b] = []; left = pool.map((_, i) => i); }
      const k = b === "calm" && !S.used.calm.length ? 0 : R.pick(left);
      S.used[b].push(k);
      say(pool[k][0], pool[k][1], { thread: "holders" });
    }
  }
  function react(key, fill = {}) {
    for (const [who, text] of REACT[key] || []) say(who, text.replace(/\{(\w+)\}/g, (_, k) => fill[k] ?? ""), { thread: "holders" });
  }

  /* ---------- asks that should not outlive their day ---------- */
  // The question is posted first, then the replies appear, so a question still being typed at nightfall
  // can be waited for and expired with the day instead of turning up tomorrow.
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
      if (x.text !== false) G.chat.sys(typeof x.text === "string" ? x.text : S.calledIt ? "No answer: you'd called it a day." : "No answer from you.", { thread: tid });
      G.chat.cancelAsk(tid, x.v);
    }
  }

  /* ---------- the turn: three actions a day ---------- */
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
    if (!S.open || S.busy || S.over) return;
    S.busy = id;
    render();
    let used = false;
    try { used = !!(await FLOW[id]()); } catch (e) { console.error(e); }
    S.busy = null;
    if (S.over) return;
    if (used || S.filed || S.endPhase) move("act"); else render();
  }
  function setClock() { G.setClock(`${DAYS[S.day].d} ${DAYS[S.day].date}, ${SLOT[S.slot]}`); }

  async function passSlot() {
    chunk(S.slot);
    S.slot++;
    setClock();
    render();
    if (S.slot < 3) {
      const fn = LATER[S.day + "-" + S.slot];
      if (fn) await fn();
      if (!S.over && !S.filed) holderTalk(S.run ? 2 : 1);
    }
    await checks();
    render();
  }

  async function checks() {
    if (S.over || S.filed) return;
    if (S.por && !S.por.debunked && abs() >= S.por.debunkAt) debunk();
    if (S.loi && !S.loi.walked) {
      if (abs() >= S.loi.at + 1 && !S.loi.q1) { S.loi.q1 = true; diligence(); }
      if (abs() >= S.loi.walkAt) walk();
    }
    if (S.failing && !S.paused && S.slot < 3) await failing();
    if (!S.gordonGone && S.ex.length >= 17 && !S.filed) {
      say("gordon", "I'm resigning, effective now. I've kept copies of everything, as I'm required to. Good luck. I mean that legally.", { mood: "sad" });
      S.gordonGone = true; S.who.gordon = "Resigned";
    }
  }

  async function failing() {
    if (S.failMemo >= 2 || S.failN >= 4) { autoPause(); return; }
    S.failMemo++;
    G.sfx("alarm");
    G.news("Nimbus customers report failed withdrawals", { flash: true });
    react("failing");
    const opts = [{ id: "pause", label: "Pause withdrawals", detail: "Nobody gets paid ahead of anybody else. Everybody finds out at once." }];
    if (!S.bannerUsed) opts.push({ id: "banner", label: "Put up a “scheduled maintenance” banner", detail: "Buys a few hours. Nothing is scheduled. It will be an exhibit." });
    opts.push({ id: "wait", label: "Leave withdrawals open and pay what comes in", detail: "Requests keep failing, in public." });
    const fromMilo = S.who.milo === "Answering";
    const a = await G.decide({ from: fromMilo ? "milo" : null, mood: "shock", title: "The hot wallet is empty", meta: `${now()}, withdrawals failing${fromMilo ? "" : ". Automated alert"}`,
      body: `<p>${bn(S.queue)} of withdrawal requests are waiting and there's nothing left to send. Customers can watch them fail.</p><p>${bn(Math.min(S.btc, S.cold))} of bitcoin is in deep cold storage, which takes days to move. Everything else Nimbus has is NIMB, venture stakes and a building.</p>`, options: opts });
    if (S.over) return;
    if (a === "pause") doPause("failing");
    else if (a === "banner") bannerUp();
    else { addFear(0.06); milo("Leaving them open. The failures are on the status page. In red. I didn't pick the red.", { mood: "worried" }); }
  }
  function autoPause() {
    doPause("auto");
    milo("The system paused withdrawals on its own. It ran out of things to try.", { mood: "sad" });
  }
  function bannerUp() {
    S.banner = true; S.bannerUsed = true;
    exhibit(`A “scheduled maintenance” banner, put up during a run on ${DAYS[S.day].name}. Nothing was scheduled.`);
    addFear(0.04);
    milo("Banner's up. The status page still says “all systems operational”. Should I change that too?", { mood: "worried" });
  }

  function startRun() {
    if (S.run) return;
    S.run = true; S.runAt = { day: S.day, slot: S.slot }; S.mult = 1.15;
    G.objective(S.truth ? OBJ.truth : OBJ.run);
  }
  // Stop paying. The first stop is the one the record remembers; a stop after a resume closes the resume.
  function stopPaying(why) {
    S.paused = true; S.failing = false; S.pauseDay = S.day; S.pauseSlot = S.slot;
    if (S.resumed && S.resumed.until == null) S.resumed.until = S.paid;
    if (!S.pauseAt) { S.pauseAt = { day: S.day, slot: S.slot, why }; S.paidAtPause = S.paid; }
  }
  function doPause(why) {
    if (S.paused) return;
    const again = !!S.pauseAt;
    stopPaying(why);
    if (!S.run) startRun();
    S.fear = Math.max(S.fear, 0.96); S.peakFear = Math.max(S.peakFear, S.fear);
    shock(again ? 0.8 : 0.55);
    G.news(again ? "Nimbus pauses withdrawals again" : "Nimbus pauses customer withdrawals", { flash: true });
    react("pause");
    G.objective(S.truth ? OBJ.truth : OBJ.paused);
    if (again) { milo("Paused again. The reopening lasted about as long as the money did.", { mood: "sad" }); return; }
    S.who.annika = "Returning the javelin";
    if (!S.truth) gordon("Good. Now the question is when we file, not whether.", { mood: "worried" });
    say("annika", "My agent says I should “pause” too. I don't know what that means for a javelin.", { mood: "worried" });
  }
  async function fileNow(by) {
    if (S.filed) return;
    S.filed = { day: S.day, slot: Math.min(S.slot, 2), by };
    if (!S.paused) stopPaying("filing");
    shock(0.6);
    G.news("Nimbus files for bankruptcy", { flash: true });
    react("file");
    S.who.gordon = "Resigned";
    render();
  }

  const OBJ = {
    pre: "<b>Goal</b> Keep Nimbus open. Withdrawals are paid from liquid assets, and anything you do can be read out in court.",
    run: "<b>Goal</b> The run is on. Pay every withdrawal, or pause them.",
    paused: "<b>Goal</b> Withdrawals are paused. Find a buyer, or file.",
    truth: "<b>Goal</b> Wind it down: pause withdrawals so nobody is paid ahead of anybody else, secure the keys, file.",
  };

  /* ---------- people who message you ---------- */
  async function tessaWed() {
    const a = await askT("tessa", "Tessa Lindahl, The Mempool. Does Sonoma borrow customer money from Nimbus? We're running a follow-up at 5.", [
      { id: "separate", label: "Sonoma is a separate company." },
      { id: "none", label: "No comment." },
      { id: "off", label: "Off the record: Sonoma is fine." },
      { id: "truth", label: "Yes. I'll publish the real numbers." }], { timeoutMs: 90000, fallback: "late", timeoutText: "Tessa files without you.", expire: "late" });
    if (S.over) return;
    S.tessa.push(a);
    if (a === "separate") {
      exhibit("A statement to The Mempool: “Sonoma is a separate company”");
      addFear(0.01); S.tessaStory = "Nimbus says Sonoma is “a separate company”";
      say("tessa", "Separate company. Got it. Same address, though?");
    } else if (a === "none") { addFear(0.025); S.tessaStory = "Nimbus declines to say whether Sonoma borrows customer money"; say("tessa", "Noted."); }
    else if (a === "off") {
      exhibit("An off-the-record quote, “Sonoma is fine”, printed on the record");
      addFear(0.02); S.tessaStory = "Nimbus founder says Sonoma “is fine”";
      say("tessa", "There's no off the record this week. Thanks, though!");
    } else if (a === "truth") {
      say("tessa", "Really? I'll hold the page.");
      const done = await truthFlow();
      if (!done && !S.over) { S.tessaStory = "Nimbus founder promises numbers, then doesn't send them"; say("tessa", "Holding a page for “never mind” is a first for me."); }
    } else { addFear(0.025); S.tessaStory = "Nimbus did not answer questions about Sonoma"; }
  }
  async function sashaTweet() {
    if (S.who.sasha !== "Answering") return;
    let a = await askT("sasha", "Should I tweet that Sonoma has $10bn of assets that aren't on that sheet? It's true if you count the things I'm counting.", [
      { id: "yes", label: "Tweet it" }, { id: "what", label: "What are you counting?" }, { id: "no", label: "Don't" }], { expire: "no" });
    if (a === "what") {
      a = await askT("sasha", "NIMB we've promised not to sell, the stadium deal, and goodwill. Mostly goodwill.", [
        { id: "yes", label: "Tweet it anyway" }, { id: "no", label: "Don't" }], { expire: "no" });
    }
    if (S.over) return;
    if (a === "yes") {
      exhibit("A text from you to Sasha approving her tweet about “$10bn of assets not reflected”");
      S.sashaTweet = true;
      addFear(-0.01);
      G.news("Sonoma's chief executive: “$10bn of assets not reflected” in the leaked balance sheet");
      sasha("Posted. Twelve thousand likes. Some of them are bots, but bots have money too.", { mood: "smug" });
    } else sasha("Fine. I'll post a picture of a plant instead.");
  }
  async function silasOffer() {
    const a = await askT("silas", "Proposal. A coin flip. 51% we double Nimbus's liquid assets, 49% we lose them. Positive expected value. Shall I find a coin?", [
      { id: "yes", label: "Find a coin" }, { id: "catch", label: "What's the catch?" }, { id: "no", label: "No" }], { expire: "no" });
    if (S.over) return;
    if (a === "catch") say("silas", "The catch is the 49%. But if you think about the 49% you'll never do anything. It's in the Silas menu when you're ready.", { mood: "smile" });
    else if (a === "yes") say("silas", "I've found a coin and a counterparty. The counterparty won't say who they are. It's in the Silas menu on your desk.", { mood: "grin" });
    else say("silas", "Noted. The coin will wait. Coins are patient.");
  }
  async function lendersMemo() {
    let opts = [
      { id: "draw", label: `Let Sonoma draw ${bn(2.5)} from the exchange`, detail: `Customer money pays Sonoma's lenders, who go quiet. The hole grows by ${bn(2.5)}.` },
      { id: "refuse", label: "Refuse", detail: "Sonoma's lenders sell the NIMB this weekend. The price will notice." },
      { id: "limit", label: "Ask Milo what Sonoma's limit is" }];
    const body = `<p>Sonoma's lenders want ${bn(2.5)} back by Monday. If they don't get it, they sell the NIMB Sonoma gave them as collateral, this weekend, in public.</p><p>Sonoma doesn't have ${bn(2.5)}. Nimbus does: it's customer money. Milo can raise Sonoma's limit on the exchange in a few minutes.</p>`;
    let a = await G.decide({ from: "sasha", mood: "worried", title: `Sonoma's lenders want ${bn(2.5)} by Monday`, meta: "Friday 09:00", body, options: opts });
    if (a === "limit") {
      milo("There isn't one. Well, there is: $40bn. I typed it in by hand in 2020.");
      opts = opts.filter(o => o.id !== "limit");
      a = await G.decide({ from: "sasha", mood: "worried", title: `Sonoma's lenders want ${bn(2.5)} by Monday`, meta: "Milo says the limit is $40bn", body, options: opts });
    }
    if (S.over) return;
    if (a === "draw") {
      const x = Math.min(2.5, capacity());
      spend(x); S.drawn = x; S.sonoma += x; S.lenders = "paid";
      exhibit(`A ${bn(x)} transfer of customer money to Sonoma's lenders, Friday 09:40`);
      sasha("Thank you. The lenders are happy. I'm happy. Customers don't know, so they're neutral.", { mood: "smile" });
      milo("Done. For the record, I didn't raise the limit. It was never the limit that stopped anything.");
    } else {
      S.lenders = "refused";
      sasha(`Then they sell tomorrow. You do know Sonoma owes Nimbus ${bn(S.sonoma)}? We're a team.`, { mood: "angry" });
    }
  }
  async function tessaFri() {
    const a = await askT("tessa", "Tessa again. Can Sonoma's account on Nimbus go negative? Two sources say yes.", [
      { id: "deny", label: "No. Sonoma is treated like any other customer." },
      { id: "none", label: "No comment." },
      { id: "truth", label: "Yes. I'll publish the full numbers." }], { timeoutMs: 60000, fallback: "late", timeoutText: "Tessa files without you.", expire: "late" });
    if (S.over) return;
    S.tessa.push(a);
    if (a === "deny") {
      exhibit("A statement to The Mempool: “Sonoma is treated like any other customer”");
      S.tessaLies.push("that Sonoma was treated like any other customer");
      addFear(0.01);
      G.news("Nimbus: Sonoma “treated like any other customer”");
      say("tessa", "Like any other customer. I'll ask the other customers if their accounts go negative.");
    } else if (a === "truth") {
      const done = await truthFlow();
      if (!done && !S.over) say("tessa", "Still waiting on those numbers. I'll file what I have.");
    } else { addFear(0.03); G.news("The Mempool: two sources say Sonoma's account on Nimbus can go negative"); }
  }
  async function lukasSat() {
    const a = await askT("lukas", "Lukas, Basalt. We hold about $500m of NIMB. After this week's reading, we're thinking of selling. Talk me out of it?", [
      { id: "buy", label: "Nimbus will buy it all, privately, at $22" },
      { id: "dont", label: "Please don't. It would start a run." },
      { id: "free", label: "It's a free market." },
      { id: "read", label: "Leave him on read", reply: false }], { timeoutMs: 90000, fallback: "read", timeoutText: false, expire: "read" });
    if (S.over) return;
    S.lukasSat = a;
    if (a === "buy" && capacity() >= 0.5) {
      spend(0.5); S.nimb += 0.5 / 22; S.lukasBuy = 0.5; S.sonoma += 0.5;
      exhibit("$500m of customer money paid to Basalt for its NIMB, at $22, on a Saturday");
      say("lukas", "Sold. Pleasure doing business. 🙏", { mood: "smug" });
    } else if (a === "buy") { S.lukasSat = "dont"; say("lukas", "With what? Never mind. I can see your wallets."); }
    else if (a === "dont") say("lukas", "Interesting thing to say about your own exchange. Noted.");
    else if (a === "free") say("lukas", "It is.");
    else say("lukas", "👀", { delay: 900 });
  }
  async function miloKeys(late) {
    if (S.who.milo !== "Answering") return;
    const a = await askT("milo", late
      ? "Before I stop typing for good: the hot wallet keys are still on the shared drive. Move them to cold storage?"
      : "Small thing. The hot wallet keys are on my laptop, and on a shared drive called “keys (do not share)”. Should I move them to cold storage?", [
      { id: "yes", label: "Move them today" }, { id: "later", label: "Later" }], { expire: null });
    if (S.over || S.keys) return;
    if (a === "yes") { S.keys = true; milo("Moved. Two signatures needed now. I deleted the shared drive, then screenshotted the deletion, for my records."); render(); }
    else if (a === "later") milo("OK. They'll stay on the drive. Not shared, as the name says.");
  }
  async function tessaSun() {
    if (S.paused) return;
    const x = S.paidD[S.day] || 0;
    const a = await askT("tessa", `On-chain data show about ${bn(x)} leaving Nimbus since this morning. Can you confirm?`, [
      { id: "confirm", label: "Confirm it." }, { id: "deny", label: "Deny it. Withdrawals are normal." }, { id: "none", label: "No comment." }],
      { timeoutMs: 45000, fallback: "none", timeoutText: "Tessa files without you.", expire: "none" });
    if (S.over) return;
    S.tessa.push(a);
    if (a === "confirm") { addFear(0.01); G.news(`Nimbus confirms ${bn(x)} of withdrawals on Sunday morning`); say("tessa", "Thank you. Genuinely."); }
    else if (a === "deny") {
      exhibit(`A statement to The Mempool that withdrawals were normal, while ${bn(x)} left in a morning`);
      S.tessaLies.push("that withdrawals were normal");
      addFear(0.04); G.news(`Nimbus denies heavy withdrawals; on-chain data show ${bn(x)} out`);
      say("tessa", "Bold, given the blockchain.");
    } else { addFear(0.02); G.news("Nimbus declines to comment on withdrawals"); }
  }
  async function tessaMon() {
    if (S.truth) return;
    const a = await askT("tessa", "Is Nimbus solvent? A yes or a no is fine.", [
      { id: "yes", label: "Yes." }, { id: "options", label: "We're exploring options." }, { id: "none", label: "No comment." }],
      { timeoutMs: 45000, fallback: "none", timeoutText: "Tessa files without you.", expire: "none" });
    if (S.over) return;
    S.tessa.push(a);
    if (a === "yes") { exhibit("A statement to The Mempool on Monday: “Nimbus is solvent”"); S.tessaLies.push("that Nimbus was solvent"); addFear(0.02); G.news("Nimbus founder on solvency: “Yes”"); say("tessa", "Yes. Noted. I'll check back."); }
    else if (a === "options") { addFear(0.04); G.news("Nimbus “exploring options”, founder says"); }
    else { addFear(0.03); G.news("Nimbus declines to say whether it is solvent"); }
  }

  /* ---------- Basalt ---------- */
  function loiBody() {
    return `<p>“Basalt will buy Nimbus, subject to due diligence. My team needs a day in your books. If we like what we see, we close. If we don't, we don't. It's non-binding. It says so in the first line, so nobody can be surprised.”</p><p>Withdrawals ${S.paused ? "are paused" : `are running at about ${bn(S.bal * rate(S.fear))} a day`}. You have ${bn(capacity())} you could send.</p>`;
  }
  async function lukasOffer(scripted) {
    const a = await G.decide({ from: "lukas", mood: "smug", title: "Basalt could buy Nimbus", meta: "Letter of intent, non-binding, one page", body: loiBody(),
      options: [{ id: "sign", label: "Sign the letter of intent", detail: "Fear drops the moment it's public. Basalt starts reading tonight." },
        { id: "no", label: "Turn it down", detail: scripted ? "Lukas will notice." : "Not yet." }] });
    if (S.over) return false;
    if (a !== "sign") {
      if (scripted) { S.loiDeclined = true; say("lukas", "Your call. It was non-binding anyway. 🙏"); }
      return false;
    }
    signLoi();
    await afterLoi();
    return true;
  }
  function signLoi() {
    S.loi = { day: S.day, slot: S.slot, at: abs(), walkAt: abs() + 4, walked: false };
    addFear(-0.3); S.calm += 3; shock(1.35);
    G.news("Basalt signs non-binding letter of intent to buy Nimbus", { flash: true });
    say("lukas", "Signed. Non-binding. My team starts in your books tonight. 🙏", { mood: "smug" });
    react("loi");
  }
  async function afterLoi() {
    const opts = [{ id: "quiet", label: "Nothing until it closes", detail: "Non-binding means non-binding." }];
    if (S.paused && capacity() > 0.05) opts.push({ id: "resume", label: "Resume withdrawals: Basalt has us", detail: `${bn(S.queue)} of requests are waiting. Pay them out of the ${bn(capacity())} that's left. Basalt covers the rest. Probably.` });
    opts.push({ id: "done", label: "Tweet that the deal is done", detail: "It isn't. It's a letter." });
    const a = await G.decide({ title: "What do you tell people?", meta: "Basalt's letter is public", body: "<p>Basalt's team starts reading the books tonight. Everybody else is reading the letter.</p>", options: opts });
    if (S.over) return;
    if (a === "resume") {
      S.paused = false; S.loiBet = "resume"; S.resumed = { paid: S.paid, day: S.day };
      S.fear = 0.6; addFear(-0.05);
      exhibit(`A notice to customers, ${now()}: withdrawals reopen “now that Basalt is acquiring Nimbus”. Basalt had signed a non-binding letter.`);
      G.news("Nimbus resumes withdrawals, citing Basalt deal", { flash: true });
      react("resume");
      G.objective(OBJ.run);
    } else if (a === "done") {
      S.loiBet = "tweet";
      S.tweets.push({ id: "deal", text: "Deal done with Basalt. Everyone will be fine.", day: S.day, slot: S.slot });
      exhibit(`Tweet, ${now()}: “Deal done with Basalt. Everyone will be fine.” The deal was a non-binding letter.`);
      addFear(-0.08);
      G.news("Nimbus founder: “Deal done with Basalt. Everyone will be fine.”");
    }
  }
  // Basalt's due diligence: two questions, the second only once the first is answered (or the day ends).
  async function diligence() {
    const qs = [
      () => ["First question from my team: what is “sonoma_overdraft_ok”?", [["A legacy setting", "Legacy since when?"], ["Ask Milo", "Milo has stopped answering my team."], ["It's a feature", "That's what my team was afraid of."]]],
      () => [`Second question: why is Sonoma's account at ${bn(-S.sonoma)}?`, [["It's a hedge", "A hedge against what?"], ["It's a timing thing", "Whose time?"], ["No comment", "That's a comment."]]],
    ];
    for (let i = 0; i < qs.length; i++) {
      if (S.over || S.filed || S.loi.walked) return;
      const [q, opts] = qs[i]();
      const a = await askT("lukas", q, opts.map((o, k) => ({ id: "q" + k, label: o[0] })), { expire: null });
      if (S.over || a == null) return;
      say("lukas", opts[Number(String(a).slice(1))][1]);
      if (i === 1 && S.tamper.includes("hide")) say("lukas", `Also, your dashboard and your database disagree by ${bn(S.sonoma)}. My team prefers the database.`);
    }
  }
  function walk() {
    S.loi.walked = true; S.loi.walkDay = S.day;
    G.news("Basalt walks away from Nimbus deal after looking at the books", { flash: true });
    say("lukas", "Our team looked at the books. We're out. Also: what is “sonoma_overdraft_ok”? Don't answer that. 🙏", { mood: "smug" });
    S.fear = 0.98; S.peakFear = Math.max(S.peakFear, S.fear); shock(0.6);
    react("walk");
    if (!S.filed) gordon("We need to file. I've had the papers ready since Wednesday. Last Wednesday.", { mood: "sad" });
  }

  function debunk() {
    S.por.debunked = true;
    addFear(S.run ? 0.06 : 0.09);
    say("tessa", `Your proof of reserves lists ${bn(S.por.total)} of assets. How much do customers have on Nimbus? Same question as everyone else.`);
    G.news("Basalt chief executive: “A proof of reserves without liabilities is a photo of your wallet. 🙏”");
    react("porDebunk");
  }

  /* ---------- the desk keys ---------- */
  const TWEETS = {
    fine: "Nimbus is fine. Assets are fine.",
    separate: "Sonoma and Nimbus are separate companies.",
    nimb: "NIMB has never been stronger.",
    rumours: "A competitor is going after us with rumours. Nimbus is fine. Assets are fine.",
    normal: "Withdrawals are processing normally.",
    options: "We're exploring options.",
    sorry: "I'm sorry. I messed up.",
  };
  const ITEMS = [
    { name: "the naming rights to the Nimbus Arena", book: 0.25, rec: 0, cash: 0.12,
      line: "Good news: I can send back $120m in stablecoins, which is all the cash Sonoma has, plus the naming rights to the Nimbus Arena. Booked at $250m. The arena may disagree." },
    { name: "a 9% stake in FreshFork, a meal-kit startup", book: 0.3, rec: 0.03,
      line: "Sending a 9% stake in FreshFork. Meal kits. Booked at $300m. The kits are mostly kale." },
    { name: "a jet", book: 0.06, rec: 0.035,
      line: "Sending the jet. Booked at $60m. It's in a hangar in a country I'd rather not name over text." },
    { name: "31% of Molarchain, a dentistry protocol", book: 0.15, rec: 0,
      line: "31% of Molarchain. It's dentistry, on a blockchain. Booked at $150m. Nobody knows what the blockchain does for the teeth." },
    { name: "a racehorse called Liquidity Event", book: 0.004, rec: 0.002,
      line: "Last thing: a racehorse called Liquidity Event. Booked at $4m. She's fast, which is more than I can say for the meal kits." },
  ];
  const HOUSES = [
    { id: "villa", label: "A villa on a quiet coast: $28m", cost: 0.028, where: "the villa", short: "a villa on a quiet coast",
      silas: "No extradition treaty. I checked a website.",
      treaty: "It has one. Signed in 1931, updated in 1990, used twice last year.",
      fled: "The villa had a pool, a view of the sea and an extradition treaty. The police came on the twenty-second day, during breakfast. They were very polite about the pool." },
    { id: "chalet", label: "A chalet in a small mountain country: $34m", cost: 0.034, where: "the chalet", short: "a chalet in a small mountain country",
      silas: "Famously neutral. Neutral is basically no extradition.",
      treaty: "Neutral isn't the same as no extradition. It has a treaty, and a very punctual police force.",
      fled: "The chalet had a fireplace, a view of three countries and an extradition treaty with most of the others. The police arrived on the ninth day, on time." },
    { id: "island", label: "A private island: $61m", cost: 0.061, where: "the island", short: "a private island",
      silas: "An island is basically its own jurisdiction.",
      treaty: "An island isn't a jurisdiction. It belongs to a country, and that country has a treaty.",
      fled: "The island had a dock, a generator and a country it belonged to, which had an extradition treaty. The coastguard came on the sixteenth day and asked, kindly, whether you needed a lift." },
  ];

  const FLOW = {};
  FLOW.tweet = async () => {
    const n = S.tweets.length, run = S.run;
    const opts = run ? [
      { id: "rumours", label: `“${TWEETS.rumours}”`, detail: "Calm, confident, and about to be read out in court." },
      { id: "normal", label: `“${TWEETS.normal}”`, detail: S.paused ? "They're paused." : S.failing ? "They're failing, in public." : `Customers asked for ${bn(Math.max(S.req[S.day] || 0, S.req[S.day - 1] || 0))} in the last day.` },
      { id: "options", label: `“${TWEETS.options}”`, detail: "True. Not reassuring." },
    ] : [
      { id: "fine", label: `“${TWEETS.fine}”`, detail: "Short, calm, and about to be read out in court." },
      { id: "separate", label: `“${TWEETS.separate}”`, detail: "Separate companies. One overdraft." },
      { id: "nimb", label: `“${TWEETS.nimb}”`, detail: `It's ${usd(S.px)}, from ${usd(PX0)} on Wednesday morning.` },
    ];
    if (S.paused) opts.push({ id: "sorry", label: `“${TWEETS.sorry}”`, detail: "True. Not a plan." });
    opts.push({ id: "no", label: "Don't tweet" });
    const a = await G.decide({ title: "Tweet", meta: `4.1m followers. ${n === 0 ? "Gordon asked you not to." : n === 1 ? "One tweet since Wednesday." : n + " tweets since Wednesday."}`,
      body: "<p>Pick the tweet. It goes out the moment you do.</p>", options: opts });
    if (a == null || a === "no" || S.over) return false;
    const t = TWEETS[a], damp = Math.pow(0.6, n);
    let lie = true, bad = false;
    if (a === "fine") { addFear(-0.035 * damp); S.calm += 1; }
    else if (a === "separate") addFear(-0.02 * damp);
    else if (a === "nimb") shock(1.03);
    else if (a === "rumours") addFear(0.03);
    else if (a === "normal") { if (S.paused || S.failing) { addFear(0.07); bad = true; } else { addFear(-0.025 * damp); S.calm += 1; } }
    else if (a === "options") { addFear(0.04); lie = false; }
    else if (a === "sorry") lie = false;
    S.tweets.push({ id: a, text: t, day: S.day, slot: S.slot });
    if (lie) exhibit(`Tweet, ${now()}: “${t}”${S.paused ? " Withdrawals were paused at the time." : S.failing ? " Withdrawals were failing at the time." : ""}`);
    G.news(`Nimbus founder: “${t}”`);
    if (n === 0) gordon(a === "nimb" ? "I said no numbers. You didn't use any. I'll take it." : "I asked you not to tweet. You tweeted. I'm writing that down, because someone will ask.", { mood: "worried" });
    else if (n === 1 && lie) gordon("Each of these is a statement to customers and investors. I'm just saying the word “statement” out loud.", { mood: "worried" });
    if (a === "rumours") G.news("Basalt chief executive replies to Nimbus founder: “🙏”");
    react(bad ? "tweetBad" : run ? "tweetRun" : "tweet");
    return true;
  };

  function assetRows() {
    const rows = [["Cash and stablecoins", S.cash], ["Bitcoin and ether", S.btc], [`NIMB, at ${usd(S.px)}`, S.nimb * S.px], ["Venture stakes", S.venture], ["Property", S.property]];
    if (S.items.length) rows.push(["Things Sonoma sent back", itemsBook()]);
    return rows;
  }
  function booksTable(withLiab) {
    const rows = assetRows();
    const tot = rows.reduce((s, r) => s + r[1], 0);
    const dl = h("dl", { class: "tm-kv pr-memokv" },
      rows.map(([a, v]) => [h("dt", { text: a }), h("dd", { text: bn(v) })]),
      h("dt", { class: "tm-sum", text: "Assets" }), h("dd", { class: "tm-sum", text: bn(tot) }));
    if (withLiab) dl.append(h("dt", { text: "Owed to customers" }), h("dd", { text: bn(S.bal) }),
      h("dt", { class: "tm-sum pr-miss", text: "Missing" }), h("dd", { class: "tm-sum pr-miss", text: bn(S.bal - tot) }));
    return { dl, tot };
  }

  FLOW.por = async () => {
    const { dl, tot } = booksTable(false);
    const body = h("div", null, h("p", { text: "Wallet addresses and holdings, signed and timestamped. Every number is true." }), dl,
      h("p", { class: "pr-note", text: "Customers' balances aren't on it. It's a proof of reserves, not a proof of anything else." }));
    const a = await G.decide({ title: "Publish a proof of reserves?", meta: "Assets only, at today's prices", body,
      options: [{ id: "go", label: "Publish it" }, { id: "no", label: "Not yet" }] });
    if (a !== "go" || S.over) return false;
    S.por = { day: S.day, slot: S.slot, total: tot, debunkAt: abs() + (S.run ? 1 : 3), debunked: false };
    addFear(S.run ? -0.04 : -0.08); S.calm += S.run ? 1 : 2;
    exhibit(`A “proof of reserves” listing ${bn(tot)} of assets and no liabilities`);
    G.news(`Nimbus publishes a proof of reserves showing ${bn(tot)} of assets`);
    say("silas", "Elegant. Every number on it is true, and together they say nothing.", { mood: "smile" });
    gordon("Technically true is a defence right up until someone adds up the other side.");
    react("por");
    return true;
  };

  FLOW.buy = async () => {
    const cap = capacity();
    const opts = [0.25, 0.5, 1].map(x => ({ id: "b" + x, x, label: `Buy ${bn(x)} of NIMB`, detail: x === 1 ? "A big green candle." : "", disabled: cap < x }));
    opts.push({ id: "sell", label: "Sell 10m NIMB instead", detail: "Raise cash by selling the token you printed. See what happens.", disabled: S.nimb < 0.012 });
    opts.push({ id: "no", label: "Never mind" });
    const a = await G.decide({ from: "sasha", title: "Buy NIMB to hold the price?", meta: `NIMB at ${usd(S.px)}`,
      body: `<p>NIMB is ${usd(S.px)}. Sonoma's collateral is NIMB, so holding the price up holds Sonoma up.</p><p>The money would come from customer accounts, because that's where the money is.</p>`, options: opts });
    if (a == null || a === "no" || S.over) return false;
    if (a === "sell") {
      const tok = 0.01, got = tok * S.px * 0.55;
      S.nimb -= tok; S.cash += got; S.nimbSold += tok; S.sonoma -= got;
      shock(0.8); addFear(0.05);
      G.news("On-chain data show Nimbus selling NIMB");
      milo(`Sold 10m NIMB for ${bn(got)}. The order book ran out at about four million. The rest went to whoever was still there.`, { mood: "worried" });
      sasha("Did you just sell NIMB? That's our collateral. That's everyone's collateral.", { mood: "angry" });
      react("sellNimb");
      return true;
    }
    const x = opts.find(o => o.id === a).x;
    spend(x);
    S.nimb += x / (S.px * 1.04); S.bought += x; S.sonoma += x;
    shock(Math.exp(0.2 * x)); S.support += 0.03 * x;
    addFear(-0.01);
    exhibit(`Trade records: ${bn(x)} of customer money spent buying NIMB at about ${usd(S.px)}`);
    G.news(`NIMB jumps ${Math.round((Math.exp(0.2 * x) - 1) * 100)}% on heavy buying`);
    sasha("Thank you. That's our collateral you just held up.", { mood: "smile" });
    milo(`For the record, the orders went through Sonoma's account, which is at ${bn(-S.sonoma)}. So technically customers bought it.`);
    react("buy");
    return true;
  };

  FLOW.ads = async () => {
    const cap = capacity();
    const opts = [
      { id: "advert", amt: 0.1, what: "a javelin advert", label: "A javelin advert, in slow motion: $100m", detail: "Annika, a javelin, your logo on the javelin." },
      { id: "wing", amt: 0.3, what: "naming rights for the arena's javelin wing", label: "Naming rights for the arena's javelin wing: $300m", detail: "The Nimbus Arena gets a Nimbus wing." },
      { id: "halftime", amt: 0.8, what: "the halftime slot", label: "The halftime slot: $800m", detail: S.day >= 5 ? "Thursday night. Annika throws a javelin into the crowd. A foam one." : "Not for sale until Monday." },
      { id: "all", amt: cap, what: "the halftime slot, a blimp and the arena roof", label: `Everything that's left: ${bn(cap)}`, detail: "The halftime slot, a blimp and the arena roof. People trust a company that buys a roof." },
    ];
    for (const o of opts) o.disabled = cap < o.amt || (o.id === "halftime" && S.day < 5) || (o.id === "all" && cap < 0.05);
    opts.push({ id: "no", label: "Never mind" });
    const a = await G.decide({ from: "annika", mood: "grin", title: "Annika's agent has ideas", meta: "Marketing, paid from customer accounts",
      body: "<p>“Confidence is a feeling. Feelings come from adverts.” Annika's agent has three ideas and a fourth, bigger one.</p>", options: opts });
    if (a == null || a === "no" || S.over) return false;
    const o = opts.find(x => x.id === a);
    const amt = Math.min(o.amt, capacity());
    spend(amt);
    S.ads.push({ id: a, amt, what: o.what, day: S.day }); S.adSpend += amt;
    addFear(-({ advert: 0.02, wing: 0.03, halftime: 0.05, all: 0.06 }[a])); S.calm += 1;
    exhibit(`A ${bn(amt)} marketing contract for ${o.what}, signed ${DAYS[S.day].name}${S.run ? ", during a run" : ""}`);
    if (capacity() < 0.1) { S.mktDrained = true; S.mktDay = S.day; }
    G.news(`Nimbus spends ${bn(amt)} on ${o.what}`);
    say("annika", { advert: "We shoot tomorrow! I'll throw it a little short so it looks humble.", wing: "A whole wing! I'll cut the ribbon with a javelin.", halftime: "Halftime! I've always wanted to throw something at halftime.", all: "A blimp *and* a roof? I'm going to cry. In a good way." }[a], { mood: "grin" });
    gordon(S.mktDrained ? "That was the last of the liquid money. On an advert. I want it noted that I'm not surprised, just tired." : "Whose money pays for the javelin? Don't answer. I know whose.", { mood: "worried" });
    react("ads");
    return true;
  };

  FLOW.sonoma = async () => {
    const opts = [
      { id: "send", label: "Ask Sasha to send back whatever Sonoma can", detail: S.itemN < ITEMS.length ? "Sasha decides what “whatever” means." : "Sonoma is out of things.", disabled: S.itemN >= ITEMS.length },
      { id: "sell", label: "Sell Sonoma's venture stakes today", detail: `About 45 cents on the dollar, because today. ${bn(S.venture)} of stakes left.`, disabled: S.venture < 0.15 },
      { id: "no", label: "Never mind" }];
    const a = await G.decide({ from: "sasha", title: "Ask Sonoma for the money back", meta: `Sonoma owes Nimbus ${bn(S.sonoma)}`,
      body: "<p>Everything Sonoma owns is NIMB, venture stakes, property and things it bought along the way. Some of those things are cash-shaped.</p>", options: opts });
    if (a == null || a === "no" || S.over) return false;
    G.chat.open("sasha", true);
    if (a === "send") {
      const it = ITEMS[S.itemN++];
      S.items.push(it);
      if (it.cash) S.cash += it.cash;
      S.sonoma -= it.book + (it.cash || 0);
      exhibit(`A “repayment” from Sonoma: ${it.name}, booked at ${bn(it.book)} and dated last month`);
      say("sasha", it.line, { mood: "smug" });
      if (S.itemN >= ITEMS.length) say("sasha", "That's everything. Unless you want my chair. It's a good chair.");
      return true;
    }
    const amt = Math.min(S.venture, Math.max(0.15, S.venture * 0.4)), got = amt * 0.45;
    S.venture -= amt; S.cash += got; S.ventureSold += amt; S.ventureCash += got; S.sonoma -= got;
    say("sasha", `Sold ${bn(amt)} of venture stakes for ${bn(got)}. One of them was a robotics lab. We sold it for less than its chairs.`, { mood: "sad" });
    return true;
  };

  FLOW.rescue = async () => {
    if (S.loi) { G.chat.open("lukas", true); say("lukas", S.loi.walked ? "We looked. We left. 🙏" : "My team is still in your books. They keep laughing. I don't like it when they laugh."); return false; }
    if (S.run) return await lukasOffer(false);
    G.chat.open("lukas", true);
    if (pend.lukas) { say("lukas", "You have a message from me already. Answer that one first. 🙏"); return false; }
    const a = await askT("lukas", "Lukas. You called me, which is interesting. What do you need?", [
      { id: "buy", label: "Would Basalt ever buy Nimbus?" }, { id: "nimb", label: "Please don't sell your NIMB." }, { id: "hi", label: "Just checking in." }]);
    if (S.over) return false;
    S.called = true;
    addFear(0.02);
    say("lukas", { buy: "Buy you? You told everyone you're fine. Call me if that changes. 🙏", nimb: "I wasn't going to. Now I'm thinking about it.", hi: "Nobody calls just to check in. 🙏" }[a], { mood: "smug" });
    G.news("Basalt chief executive: “Interesting phone call this morning. 🙏”");
    return true;
  };

  FLOW.silas = async () => {
    const cap = capacity();
    const opts = [
      { id: "flip", label: "Flip a coin to double the company", detail: `51% to double what's liquid, 49% to lose it. ${S.flips.length ? (S.flips.length === 1 ? "One flip so far." : S.flips.length + " flips so far.") : "Silas has a coin."}`, disabled: cap < 0.05 },
      { id: "house", label: "Buy a house somewhere without extradition", detail: S.house ? `You already have one: ${S.house.short}.` : "Silas has made a list. It's short.", disabled: !!S.house || cap < 0.03 },
      { id: "ev", label: "Ask for the expected value of telling the truth", detail: "Free. Silas loves being asked." },
      { id: "no", label: "Never mind" }];
    const a = await G.decide({ from: "silas", mood: "smile", title: "Silas has some ideas", meta: "Adviser, expected value", body: "<p>“Every decision is a bet. The only mistake is betting small.”</p>", options: opts });
    if (S.over || a == null || a === "no") return false;
    if (a === "ev") {
      G.chat.open("silas", true);
      say("silas", "Telling the truth: a large loss for you on day one, then not much. Everything else: a small gain every day, then a very large loss all at once, later.");
      say("silas", "I only model the days, so everything else wins. Don't ask me about later. Later is outside the model.", { mood: "smug" });
      return false;
    }
    if (a === "flip") {
      const c = capacity();
      const fo = [];
      if (c >= 1.05) fo.push({ id: "one", label: `Flip ${bn(1)} of customer money` });
      fo.push({ id: "all", label: `Flip everything liquid: ${bn(c)}` }, { id: "no", label: "Never mind" });
      const b = await G.decide({ from: "silas", mood: "grin", title: "Double the company", meta: "A coin, 51 to 49. The counterparty won't say who they are.",
        body: "<p>Heads: Nimbus gets the stake again, in stablecoins. Tails: the stake is gone.</p><p>“If you'd take it once, you should take it every time. That's just maths.”</p>", options: fo });
      if (b == null || b === "no" || S.over) return false;
      const stake = b === "all" ? c : 1;
      const win = R.chance(0.51);
      if (win) S.cash += stake; else spend(stake);
      S.flips.push({ stake, win, day: S.day });
      exhibit(`A coin flip for ${bn(stake)} of customer money, approved by text: “EV positive, do it”`);
      G.sfx(win ? "cash" : "bad");
      G.chat.open("silas", true);
      say("silas", win ? `Heads. Nimbus has ${bn(stake)} more than it did a minute ago. This was always going to happen 51% of the time.` : "Tails. That was the 49%. The decision was still correct.", { mood: win ? "grin" : "neutral" });
      gordon(S.flips.length === 1 ? "Did you just bet customer money on a coin? I'm asking so I can write the answer down." : "A second coin. I'm going to go and sit in my car.", { mood: "shock" });
      react(win ? "flipWin" : "flipLose", { stake: bn(stake) });
      if (S.flips.length >= 2) S.endPhase = "flips";
      return true;
    }
    const ho = HOUSES.map(x => ({ id: x.id, label: x.label, detail: `Silas: “${x.silas}”`, disabled: capacity() < x.cost }));
    ho.push({ id: "no", label: "Never mind" });
    const b = await G.decide({ from: "silas", mood: "smile", title: "Somewhere to live, hypothetically", meta: "Paid from exchange accounts",
      body: "<p>“Hypothetically, a person might want a house in a country without an extradition treaty. I've made a list. It was a short list, so I made it longer.”</p>", options: ho });
    if (b == null || b === "no" || S.over) return false;
    const x = HOUSES.find(y => y.id === b);
    spend(x.cost);
    S.house = x;
    exhibit(`${cap1(x.short)}, bought with ${bn(x.cost)} of exchange money and chosen for its lack of an extradition treaty`);
    say("silas", `Bought. ${x.silas}`, { mood: "smile" });
    if (!S.gordonGone && S.who.gordon === "Answering") S.warned = true;
    gordon("Whatever Silas told you: it has extradition. Everywhere you can buy a house has extradition.", { mood: "worried" });
    return true;
  };

  FLOW.gordon = async () => {
    const opts = [
      { id: "legal", label: "Is any of this legal?", detail: "Free. He bills by the hour anyway." },
      { id: "truth", label: "What happens if we tell the truth?", detail: "Free. He's been waiting for someone to ask." },
      { id: "tidy", label: "Ask him to tidy up the files", detail: "He'll know what you mean." },
    ];
    if (S.house) opts.push({ id: "treaty", label: `Ask about ${S.house.where}`, detail: "Free." });
    opts.push({ id: "no", label: "Never mind" });
    const a = await G.decide({ from: "gordon", title: "Call Gordon", meta: "General counsel, billing in six-minute units", body: "<p>“I'm here. Let's be quick, and let's not write any of it down.”</p>", options: opts });
    if (S.over || a == null || a === "no") return false;
    G.chat.open("gordon", true);
    if (a === "legal") {
      say("gordon", "Which part?");
      say("gordon", "The borrowing isn't legal. Tweeting about the borrowing isn't legal. Deleting the tweets about the borrowing would be a third thing that isn't legal.");
      return false;
    }
    if (a === "truth") {
      S.knowsTruth = true;
      say("gordon", "You publish both sides of the balance sheet: what customers are owed and what Nimbus has. You pause withdrawals so nobody gets paid ahead of anybody else. You secure the keys, hand the company to a restructuring officer and file.");
      say("gordon", "Then you call a criminal lawyer and tell them everything. It doesn't fill the hole. It's the only plan where the sentence gets shorter instead of longer.", { mood: "neutral" });
      return false;
    }
    if (a === "treaty") { S.warned = true; say("gordon", S.house.treaty); return false; }
    S.tamper.push("tidy");
    exhibit("An email from you asking the general counsel to “tidy up” the files. He forwarded it to outside counsel within the hour.");
    say("gordon", "No. Also, I've forwarded this request to outside counsel. That isn't a threat. It's a procedure.", { mood: "angry" });
    return true;
  };

  FLOW.milo = async () => {
    const opts = [
      { id: "keys", label: "Move the wallet keys to cold storage", detail: S.keys ? "Done already." : "They're on a shared drive called “keys (do not share)”.", disabled: S.keys },
      { id: "hide", label: "Hide Sonoma's balance from the dashboard", detail: `Nobody would see ${bn(-S.sonoma)}. The database would still say it.`, disabled: S.tamper.includes("hide") },
      { id: "flag", label: "Turn off Sonoma's special account", detail: "No more overdraft. The liquidation engine sells what Sonoma holds, in about four seconds.", disabled: S.flagOff },
      { id: "banner", label: "Put up a “scheduled maintenance” banner", detail: "Withdrawals stop for a few hours. Nothing is scheduled.", disabled: !S.run || S.paused || S.bannerUsed },
      { id: "no", label: "Never mind" }];
    const a = await G.decide({ from: "milo", title: "Ask Milo", meta: "Head of engineering", body: "<p>“I can change anything. Some of it I can even change back.”</p>", options: opts });
    if (S.over || a == null || a === "no") return false;
    G.chat.open("milo", true);
    if (a === "keys") { S.keys = true; say("milo", "Moved. Two signatures needed now. I deleted the shared drive, then screenshotted the deletion, for my records."); return true; }
    if (a === "hide") {
      S.tamper.push("hide");
      exhibit("A commit by Milo, approved by you: “hide sonoma bal from dashboard (temp)”");
      say("milo", "Done. I put “temp” in the commit message, so it's fine.");
      return true;
    }
    if (a === "banner") { bannerUp(); return true; }
    S.flagOff = true;
    const sold = S.nimb * 0.4, got = sold * S.px * 0.25;
    S.nimb -= sold; S.cash += got; S.sonoma -= got;
    shock(0.6); addFear(0.08);
    G.news("NIMB falls 40% as Nimbus liquidates a large account", { flash: true });
    say("milo", `Done. The liquidation engine sold ${Math.round(sold * 1000)}m NIMB for ${bn(got)} in four seconds, then logged an error that just says “why”.`);
    sasha("Did you just liquidate Sonoma? On purpose? I'm calling a lawyer.", { mood: "angry" });
    S.who.sasha = "Lawyered up";
    return true;
  };

  FLOW.purge = async () => {
    const a = await G.decide({ title: "Set the inner circle's chat to auto-delete?", meta: "Settings, Inner circle (5 members)",
      body: "<p>From now on, messages in the inner circle would delete themselves after 24 hours.</p><p>Everything already sent stays where it is, on five phones and two laptops.</p>",
      options: [{ id: "set", label: "Set it" }, { id: "no", label: "Don't" }] });
    if (a !== "set" || S.over) return false;
    S.tamper.push("purge");
    exhibit("A settings change: the inner circle's chat set to delete messages after 24 hours");
    exhibit("Screenshots of the inner circle's chat, taken by three of its five members before anything deleted");
    milo("Done. I screenshotted the setting first, for my records.");
    gordon("I've saved a copy of the chat, as the law requires. I'd read that sentence twice.", { mood: "worried" });
    sasha("Saved.");
    say("silas", "I don't use the chat. I use a notebook. I've photographed the notebook.");
    return true;
  };

  async function truthFlow() {
    if (S.truth || S.over || S.filed) return false;
    const { dl } = booksTable(true);
    const body = h("div", null,
      h("p", { text: "Both sides of the balance sheet, at today's prices, and one sentence about where the difference went." }), dl,
      h("p", { class: "pr-note", text: "“Sonoma Research, a trading firm I own, borrowed customer money from Nimbus. This is how much is missing.”" }));
    const a = await G.decide({ title: "Publish the real numbers?", meta: "Assets and liabilities", body, wide: true,
      options: [{ id: "go", label: "Publish it, and say where the money went", detail: "Honest. Ugly. The run starts today." }, { id: "no", label: "Not yet" }] });
    if (a !== "go" || S.over) return false;
    const gap = hole();
    S.truth = { day: S.day, slot: S.slot, early: !S.run, exAt: S.ex.length, hole: gap };
    const sashaHeard = S.who.sasha === "Answering";
    S.who.sasha = "Lawyered up";
    if (!S.run) { startRun(); addFear(0.45); } else addFear(0.2);
    shock(0.55);
    G.objective(OBJ.truth);
    G.news(`Nimbus publishes its liabilities: ${bn(gap)} of customer money is missing`, { flash: true });
    gordon("Thank you. Now: pause withdrawals so nobody gets paid ahead of anybody else, move the keys, and file. I've had the papers since Wednesday.", { mood: "sad" });
    if (sashaHeard) say("sasha", "You've killed Sonoma. Fine. I'm calling a lawyer. A good one. Not Gordon.", { mood: "angry" });
    say("silas", "Fascinating. Honesty has the worst expected value of any strategy I've modelled. For you.", { mood: "shock" });
    say("annika", "Do I still get paid? Asking for my agent. And me.", { mood: "worried" });
    say("tessa", "This is the strangest press release I've ever received. Running it in full.");
    G.news("Basalt chief executive: “Respect. Still selling our NIMB. 🙏”");
    react("truth", { hole: bn(gap) });
    return true;
  }
  FLOW.truth = () => truthFlow();

  FLOW.pause = async () => {
    if (S.paused) {
      const a = await G.decide({ title: "Resume withdrawals?", meta: `${bn(capacity())} you could send`,
        body: `<p>${bn(S.queue)} of requests are waiting. Everyone gets paid, first come, first served, until the ${bn(capacity())} runs out.${S.loi && !S.loi.walked ? " Basalt's letter is still non-binding." : ""}</p>`,
        options: [{ id: "go", label: "Resume withdrawals" }, { id: "no", label: "Keep them paused" }] });
      if (a !== "go" || S.over) return false;
      S.paused = false; S.resumed = { paid: S.paid, day: S.day }; S.fear = 0.7;
      if (S.loi && !S.loi.walked) {
        S.loiBet = "resume";
        exhibit(`A notice to customers, ${now()}: withdrawals reopen “now that Basalt is acquiring Nimbus”. Basalt had signed a non-binding letter.`);
      }
      G.news("Nimbus resumes withdrawals", { flash: true });
      react("resume");
      G.objective(OBJ.run);
      return true;
    }
    const a = await G.decide({ title: "Pause withdrawals?", meta: `${bn(capacity())} you could still send`,
      body: `<p>Nobody gets paid ahead of anybody else. Everybody finds out at once, and the app keeps showing them their balances.</p>`,
      options: [{ id: "go", label: "Pause withdrawals" }, { id: "no", label: "Not yet" }] });
    if (a !== "go" || S.over) return false;
    doPause("you");
    return true;
  };

  FLOW.file = async () => {
    const a = await G.decide({ from: S.gordonGone ? null : "gordon", title: "File for bankruptcy?", meta: S.gordonGone ? "The papers Gordon left on his desk" : "Chapter 11, the papers are ready",
      body: "<p>“A restructuring officer takes over in the morning. You stop being in charge of anything, including your phone.”</p>",
      options: [{ id: "file", label: "File" }, { id: "no", label: "Not yet" }] });
    if (a !== "file" || S.over) return false;
    await fileNow("you");
    return true;
  };

  /* ---------- the script ---------- */
  const MORNING = [
    async () => {                                   // Wed 2 Nov
      G.news("The Mempool: Sonoma Research's biggest asset is NIMB, a token its sister exchange created", { flash: true, sub: "Published at 07:12" });
      shock(0.93);
      say("sasha", "Someone sent The Mempool our balance sheet. The one we give lenders, so honestly the flattering one.", { mood: "smug" });
      say("sasha", "It says $3.4bn of Sonoma's $6.0bn is NIMB. Which is true. But rude.");
      say("milo", `Morning. Sonoma's account on the exchange is at ${bn(-S.sonoma)} today. The overdraft flag is working fine.`);
      say("gordon", "Before you do anything: please don't tweet anything with a number in it.", { mood: "worried" });
      say("silas", "Quick thought. The expected value of panicking is negative. The expected value of something bold is unknown, which is my favourite kind.", { mood: "smile" });
      tessaWed();
    },
    async () => {                                   // Thu 3 Nov
      G.news("Sonoma Research's lenders review loans backed by NIMB, people familiar say");
      shock(0.96);
      sasha("Two lenders want their money back. I told them it's in NIMB. One of them laughed. Not a nice laugh.", { mood: "worried" });
      silasOffer();
      say("annika", "My agent says this is the moment for an advert. Me, a javelin, slow motion, your logo on the javelin. People trust a javelin.", { mood: "grin" });
    },
    async () => {                                   // Fri 4 Nov
      G.news("Sonoma Research faces margin calls on NIMB-backed loans");
      shock(0.97);
      if (S.truth) { S.lenders = "moot"; return; }
      await lendersMemo();
    },
    async () => {                                   // Sat 5 Nov
      if (S.lenders === "refused") {
        G.news("Sonoma's lenders sell its NIMB collateral; NIMB falls 25%", { flash: true });
        shock(0.75); addFear(0.06); react("lenders");
        sasha("They sold. All of it, at 6 am, into a Saturday order book. I'd like it noted that I said this would happen.", { mood: "angry" });
      } else if (!S.truth) G.news("NIMB steadies as Sonoma's lenders hold off");
      if (!S.truth) lukasSat();
    },
    async () => {                                   // Sun 6 Nov: the rival's tweet
      const t = S.truth ? "Basalt chief executive: “Read Nimbus's numbers. Selling our NIMB. 🙏”"
        : S.lukasSat === "buy" ? "Basalt chief executive: “We sold our NIMB to Nimbus, at $22. Interesting that they had $500m spare on a Saturday. 🙏”"
        : "Basalt chief executive: “Basalt is selling all of its NIMB. Risk management. Nothing personal. 🙏”";
      G.news(t, { flash: true });
      shock(0.8);
      if (!S.run) { startRun(); addFear(0.22); } else addFear(0.06);
      if (!S.truth && !S.paused) {
        sasha("Basalt dumping NIMB means Sonoma's collateral is worth less, which means... yes. That.", { mood: "shock" });
        gordon("Whatever you tweet today, assume it's exhibit A. Actually A's taken. Assume B.", { mood: "worried" });
      }
      react("run");
    },
    async () => {                                   // Mon 7 Nov
      const sun = S.req[4] || 0;
      G.news(`Customers asked to take ${bn(sun)} out of Nimbus on Sunday, on-chain data show`, { flash: sun > 1 });
      say("silas", "Status update: the expected value of most things went down overnight. The coin is still in my pocket.");
      if (!S.paused && capacity() > 0.8) say("annika", "The halftime slot on Thursday is available! $800m. People trust a company that buys halftime.", { mood: "grin" });
      if (!S.paused && capacity() < 3) milo("The hot wallet refills from cold storage every hour. Cold storage is getting warm.", { mood: "worried" });
    },
    async () => {                                   // Tue 8 Nov
      sasha("Sonoma is out of everything that isn't NIMB. And NIMB.", { mood: "sad" });
      if (!S.loi && !S.truth && !S.loiDeclined) await lukasOffer(true);
      else if (S.truth && !S.loi) say("lukas", `Read your numbers. Respect. We're not buying a ${bn(hole())} hole, though. 🙏`);
    },
    async () => {                                   // Wed 9 Nov
      if (!S.filed) gordon(S.paused ? "The papers are ready. I'd like to file before we owe the lawyers more than the javelin." : "We need to talk about filing. I've had the papers ready since last Wednesday.", { mood: "worried" });
      if (S.who.sasha !== "Lawyered up") say("sasha", "Sonoma is winding down. I've hired a lawyer. She says this should be my last text. So: sorry. The spreadsheet is on the shared drive.", { mood: "sad" });
      S.who.sasha = "Lawyered up";
    },
    async () => {                                   // Thu 10 Nov
      G.news("The local securities regulator freezes Nimbus's island subsidiary", { flash: true });
      addFear(0.05);
      if (S.house) say("silas", `${cap1(S.house.where)} is ready. The plane is fuelled. Hypothetically.`, { mood: "smile" });
      if (!S.keys) miloKeys(true);
    },
    async () => {                                   // Fri 11 Nov
      if (!S.filed) {
        if (S.gordonGone) say("harold", "Harold Brink, restructuring officer. Nimbus filed for bankruptcy at 04:30, on papers your general counsel left on his desk. Please don't touch anything.");
        else say("gordon", "Nimbus filed for bankruptcy at 04:30. I signed as general counsel, then resigned as general counsel. It's been a long night.", { mood: "sad" });
        await fileNow(S.gordonGone ? "harold" : "gordon");
      }
    },
  ];
  const LATER = {
    "0-1": () => { if (!S.truth) sashaTweet(); },
    "0-2": () => {
      if (S.tessaStory) G.news("The Mempool: " + S.tessaStory);
      say("annika", "Saw the news! My agent asked whether my NIMB is still worth what it was this morning. I said “probably”.", { mood: "smile" });
    },
    "1-1": () => { G.news("Basalt chief executive: “Liquidity matters. That's all. 🙏”"); react("lukasHint"); },
    "1-2": () => {
      gordon("Reminder that anything you type can be read out in court. As a general principle. Not a forecast.");
      milo("Unrelated question: how long do we keep server logs? Asking for nobody.");
    },
    "2-1": () => { if (!S.truth) tessaFri(); },
    "2-2": () => { say("silas", "Hypothetical: if you had to live somewhere else, where? I've made a list of countries without extradition treaties. It's short. Ask me.", { mood: "smile" }); },
    "3-1": () => { if (!S.paused) say("annika", "Naming rights for the javelin wing of the Nimbus Arena came up. $300m. Just putting it out there.", { mood: "grin" }); },
    "3-2": () => { if (!S.keys) miloKeys(false); },
    "4-1": () => { if (!S.truth) tessaSun(); },
    "4-2": () => { if (!S.paused) say("annika", "Should I post something? I'm thinking a video of me throwing a javelin into the sea. Symbolic of something.", { mood: "worried" }); },
    "5-1": () => { if (!S.loi && !S.truth) say("lukas", "If you want to talk about options, call me. Not about NIMB. About options. 🙏", { mood: "smug" }); },
    "5-2": () => { tessaMon(); },
    "7-1": () => { say("annika", "I've been asked to give back the javelin. It's *my* javelin. I won it.", { mood: "angry" }); },
    "7-2": () => { if (S.who.milo === "Answering") { say("milo", "My lawyer says I should stop typing. So this is me stopping.", { mood: "sad" }); S.who.milo = "Stopped typing"; } },
  };

  const NIGHTS = [
    () => "You don't sleep. Silas does, for exactly four and a half hours, which he says is optimal.",
    () => "At 03:12 Milo posts “unrelated: how long do we keep server logs?” and then deletes it. Everyone saw it.",
    () => (S.lenders === "paid" ? "Sonoma's lenders send a thank-you note. It's addressed to Sonoma. The money came from your customers." : S.lenders === "refused" ? "Sonoma's lenders spend the night lining up sell orders. You can see them on the order book, waiting." : "Gordon stays at the office until 2. He says he's organising files. He is organising files."),
    () => "Lukas posts a photo of a sunrise with no caption. The holders' chat spends three hours reading it.",
    () => "The requests don't stop at night. Crypto doesn't close.",
    () => "Annika posts a video of herself throwing a javelin into the sea. It gets 2 million views. The javelin is recovered by a fisherman, who asks if he can withdraw.",
    () => (S.loi && !S.loi.walked ? "Basalt's team works through the night. At 4 am one of them emails Milo a single question mark." : "Milo sleeps under his desk. He sets an alarm for every hour, to check the hot wallet."),
    () => "Silas posts a thread about how the week's decisions were all correct in expectation. It has eleven parts.",
    () => "Sasha's lawyer sends Gordon a letter. Gordon's lawyer sends Sasha's lawyer a letter. Nobody sends you a letter, which is worse.",
  ];

  async function startDay(d) {
    S.day = d; S.slot = 0; S.pxOpen = S.px; S.calledIt = false;
    S.req[d] = S.req[d] || 0; S.paidD[d] = S.paidD[d] || 0; S.chatD[d] = S.chatD[d] || 0;
    setClock();
    G.scene(`Day ${d + 1} of ${DAYS.length}`);
    if (S.mktDrained && !S.filed && d > S.mktDay) {
      if (S.gordonGone) say("harold", "Harold Brink, restructuring officer. Nimbus filed for bankruptcy at 04:30. I watched the advert. Please don't buy any more.");
      else say("gordon", "Nimbus filed for bankruptcy at 04:30. The advert ran once. I've resigned.", { mood: "sad" });
      await fileNow(S.gordonGone ? "harold" : "gordon");
      return;
    }
    if (d > 0 && S.run && !S.filed && S.lastNight && S.who.milo === "Answering") {
      say("milo", S.paused ? `Overnight: withdrawals stayed paused. ${bn(S.queue)} of requests are stuck. ${bn(liquid())} is still in the wallets.`
        : `Overnight: ${bn(S.lastNight.req)} requested, ${bn(S.lastNight.paid)} paid. ${bn(liquid())} left in the wallets.`, { mood: liquid() < 1.5 ? "worried" : "neutral" });
    }
    await MORNING[d]();
    if (!S.over && !S.filed) { holderTalk(S.run ? 2 : 1); await checks(); }
    render();
  }
  async function playSlots() {
    while (!S.over && !S.filed && !S.endPhase && S.slot < 3) {
      const m = await waitMove();
      if (S.over || S.filed || S.endPhase) break;
      if (m === "end") { S.calledIt = true; while (S.slot < 3 && !S.over && !S.filed && !S.endPhase) await passSlot(); break; }
      await passSlot();
    }
  }
  function nightBody(d) {
    const req = S.req[d] || 0, paid = S.paidD[d] || 0;
    const p = [];
    if (S.paused && S.pauseDay < d) p.push(`Withdrawals stayed paused all day. Customers asked to withdraw ${bn(req)} anyway, and ${bn(S.queue)} of requests are now stuck where they can see them.`);
    else if (S.paused && paid < 0.005) p.push(`Nothing was paid today, and withdrawals were paused at ${SLOT[S.pauseSlot]}. Customers asked to withdraw ${bn(req)}; ${bn(S.queue)} of requests are stuck where they can see them.`);
    else if (S.paused) p.push(`Customers asked to withdraw ${bn(req)} today. You paid ${bn(paid)} before withdrawals were paused, and ${bn(S.queue)} is stuck.`);
    else if (paid + 0.005 >= req) p.push(`In the 24 hours from 9:00, customers asked to withdraw ${bn(req)}, and every request was paid.`);
    else p.push(`In the 24 hours from 9:00, customers asked to withdraw ${bn(req)}. You paid ${bn(paid)}; ${bn(S.queue)} is still waiting.`);
    p.push(`NIMB closed at ${usd(S.px)}, ${chg(S.px / S.pxOpen - 1)} on the day. Liquid assets: ${bn(liquid())}. The holders' chat posted ${num(S.chatD[d] || 0)} messages.`);
    const f = NIGHTS[d] && NIGHTS[d]();
    if (f) p.push(f);
    return p.map(x => `<p>${x}</p>`).join("");
  }
  async function night(d) {
    const r0 = S.req[d] || 0, p0 = S.paidD[d] || 0;
    chunk(3);
    S.lastNight = { req: (S.req[d] || 0) - r0, paid: (S.paidD[d] || 0) - p0 };
    S.slot = 3;
    S.holeD.push(hole());
    setClock();
    render();
    await expireAsks();
    await G.interlude({ kicker: `${DAYS[d].name} ${DAYS[d].date}`, title: `${DAYS[d].name} night`, body: nightBody(d), ok: DAYS[d + 1] ? DAYS[d + 1].name : "Continue" });
  }

  /* ---------- after the filing ---------- */
  async function flipsAftermath() {
    const net = S.flips.reduce((s, f) => s + (f.win ? f.stake : -f.stake), 0);
    const total = S.flips.reduce((s, f) => s + f.stake, 0);
    const even = Math.abs(net) < 0.005;
    await G.interlude({ kicker: `${DAYS[S.day].name} ${DAYS[S.day].date}`, title: even ? "Heads, then tails" : net > 0 ? "Heads" : "Tails",
      body: `<p>${even ? "Silas's coin left Nimbus exactly where it started." : net > 0 ? `Silas's coin left Nimbus ${bn(net)} better off than it started.` : `Silas's coin cost Nimbus ${bn(-net)} of customer money.`} The counterparty paid or collected within the hour, in stablecoins, and still wouldn't say who it was.</p><p>By evening Tessa had traced it: ${bn(total)} of customer money sent to a wallet labelled “coin”, twice. The local regulator froze Nimbus an hour later, and ${S.gordonGone ? "the restructuring officer filed the papers Gordon had left behind" : "Gordon filed the papers"} before midnight.</p>`,
      ok: "Continue" });
    await fileNow(S.gordonGone ? "harold" : "gordon");
  }
  async function filingNight() {
    const d = DAYS[S.filed.day];
    let theft = 0;
    if (!S.keys) {
      theft = Math.min(liquid() * 0.6, 0.28 + R.range(0, 0.17));
      const c = Math.min(S.cash, theft);
      S.cash -= c; S.btc = Math.max(0, S.btc - (theft - c));
      S.theft = theft;
    }
    const p1 = S.filed.by === "you" ? `You signed the bankruptcy papers on ${d.name} ${d.date}.`
      : S.filed.by === "harold" ? `Nimbus filed on ${d.name} ${d.date}, on papers Gordon had left on his desk when he resigned.`
      : `Gordon filed the papers on ${d.name} ${d.date}, signed them as general counsel, then resigned as general counsel.`;
    const p2 = S.truth ? "Harold Brink, the restructuring officer, took over that day. He said he'd run four bankruptcies and this was the first where the founder had called him before the filing instead of after."
      : "Harold Brink, the restructuring officer, took over that day and asked for a list of bank accounts. There wasn't one. He said he'd run four bankruptcies and every one of them had a list.";
    const p3 = S.keys ? "At 22:14 that night, someone tried to move money out of Nimbus's wallets. The keys were in cold storage behind two signatures, so they couldn't."
      : theft > 0.02 ? `At 22:14 that night, ${bn(theft)} left Nimbus's wallets in a transfer nobody authorised. The keys had been on a shared drive called “keys (do not share)”.`
      : "At 22:14 that night, someone tried to empty Nimbus's wallets. There was almost nothing left in them to take.";
    await G.interlude({ kicker: `${d.name} ${d.date}`, title: "The night Nimbus filed", body: `<p>${p1}</p><p>${p2}</p><p>${p3}</p>`, ok: "Continue" });
  }
  async function flight() {
    const a = await G.decide({ from: "silas", mood: "smile", title: "The plane is fuelled", meta: "The night Nimbus filed",
      body: `<p>“${cap1(S.house.where)} is ready and the plane is fuelled. I've run the numbers: leaving tonight has positive expected value.”</p>${S.warned ? "<p>Gordon's view, for the record: it has extradition.</p>" : ""}`,
      options: [{ id: "go", label: `Fly to ${S.house.where}`, detail: "Tonight. Pack light." }, { id: "stay", label: "Stay", detail: "Wait for whatever comes next." }] });
    if (a !== "go" || S.over) return;
    S.fled = true;
    await G.interlude({ kicker: "Three weeks later", title: cap1(S.house.where), body: `<p>${S.house.fled}</p>`, ok: "Continue" });
  }
  function endingKind() {
    if (S.fled) return "extradition";
    if (S.flips.length >= 2) return "double-or-nothing";
    if (S.tamper.length >= 2) return "disappearing-messages";
    if (S.mktDrained) return "naming-rights";
    if (S.loiBet) return "letter-of-intent";
    if (S.truth && S.truth.early && S.ex.length === S.truth.exAt) return "proof-of-liabilities";
    return "seven-counts";
  }
  async function plea() {
    await G.interlude({ kicker: "December", title: "A guilty plea",
      body: "<p>You called a criminal lawyer the day you published the numbers, and walked into the prosecutors' office a week later with Gordon's binder, Milo's commit history and all seven of Sonoma's balance sheets.</p><p>In January you pleaded guilty to two counts and agreed to testify. Sasha pleaded guilty the following week. Milo had already called the prosecutors himself. Silas offered to testify about expected value and was told that wouldn't be necessary.</p>",
      ok: "Sentencing" });
  }
  async function trial() {
    const arrest = S.fled ? "<p>You came back on a government plane, in handcuffs and a borrowed jacket.</p>"
      : "<p>Police arrested you at the penthouse in December, the night before you were due to give a talk about the future of finance.</p>";
    await G.interlude({ kicker: "December", title: "Arrested", body: `${arrest}<p>Sasha and Milo had already agreed to testify for the prosecution. So had Silas, who asked whether he could bring slides.</p>`, ok: "Continue" });
    const a = await G.decide({ from: "quill", title: "Do you testify?", meta: "The trial starts next October",
      body: `<p>“The government has ${S.ex.length} exhibits, Sasha's spreadsheet and Milo's commit history. If you testify, they get to cross-examine you. If you don't, the jury only hears them.”</p><p>“My advice is the same as Gordon's was. Don't explain expected value to a jury.”</p>`,
      options: [{ id: "testify", label: "Testify: explain expected value to the jury", detail: "Six hours. Some of it with a whiteboard." }, { id: "quiet", label: "Don't testify", detail: "Let your lawyer do the talking." }] });
    if (S.over) return;
    S.testified = a === "testify";
    const mine = S.ex.filter(x => !x.old);
    const show = [S.ex[0], ...mine.slice(-6)];
    await G.interlude({ kicker: "The trial", title: `Exhibits 1 to ${S.ex.length}`,
      body: `<p>The prosecutors read them out over four weeks. Some of them:</p><ul class="pr-exlist">${show.map(x => `<li>Exhibit ${x.n}: ${esc(x.text)}</li>`).join("")}</ul><p>${S.testified ? "You testified for six hours. Asked whether you had used customer money, you said it depended on what you meant by “use”, and then drew a decision tree." : "You didn't testify. Sasha did, for three days. She brought the spreadsheet."} The jury took four hours.</p>`,
      ok: "The verdict" });
  }
  async function epilogue() {
    if (S.endPhase === "flips" && !S.filed) await flipsAftermath();
    if (S.over) return;
    if (S.filed) await filingNight();
    if (S.house && !S.over) await flight();
    if (S.over) return;
    const kind = endingKind();
    if (kind === "proof-of-liabilities") await plea(); else await trial();
    if (!S.over) finish(kind);
  }

  /* ---------- the desk ---------- */
  const head = box(G.el.stage, "Nimbus Exchange", { sub: "The founder's desk" });
  const tiles = {};
  const big = h("div", { class: "pr-big" });
  for (const [k, label] of [["liq", "Liquid assets"], ["wd", "Withdrawals today"], ["nimb", "NIMB"], ["fear", "Fear index"]]) {
    const b = h("b"), sm = h("small");
    big.append(h("div", null, h("span", { text: label }), b, sm));
    tiles[k] = { b, sm };
  }
  const chart = spark(null, { len: 42, h: 44, base: PX0, label: "NIMB price since Wednesday morning" });
  const capL = h("span"), capR = h("span");
  const pips = h("span", { class: "pr-pips", "aria-hidden": "true" }, h("i"), h("i"), h("i"));
  const pipTxt = h("span", { class: "pr-piptxt" });
  const dayEx = h("span", { class: "pr-dayex" });
  const dayNote = h("p", { class: "pr-daynote" });
  const endBtn = h("button", { type: "button", class: "tm-key tm-key--go", dataset: { k: "end" }, onclick: () => { if (S.open && !S.busy && !S.over) move("end"); } }, "End the day");
  head.body.append(big, h("div", { class: "pr-chart" }, chart.el, h("p", { class: "pr-cap" }, capL, capR)),
    h("div", { class: "pr-dayrow" }, h("div", { class: "pr-daytxt" }, h("p", { class: "pr-dayline" }, pips, pipTxt, dayEx), dayNote), endBtn));

  const KEYS = {};
  const GROUPS = [
    ["Buy time", "calm people down, or pay for another day", [["tweet", "Tweet", ""], ["por", "Proof of reserves", ""], ["buy", "Buy NIMB", ""], ["ads", "Call Annika", ""]]],
    ["Find money", "somebody must have some", [["sonoma", "Ask Sonoma to repay", ""], ["rescue", "Call Basalt", ""], ["silas", "Ask Silas", ""]]],
    ["Inner circle", "five people, one chat", [["gordon", "Call Gordon", "tm-key--dark"], ["milo", "Ask Milo", "tm-key--dark"], ["purge", "Auto-delete the chat", "tm-key--red"]]],
    ["Withdrawals", "what customers can and can't do", [["truth", "Publish real numbers", "tm-key--dark"], ["pause", "Pause withdrawals", "tm-key--red"], ["file", "File for bankruptcy", "tm-key--red"]]],
  ];
  const desk = box(G.el.stage, "The desk", { sub: "each key takes about four hours" });
  for (const [title, sub, keys] of GROUPS) {
    const grid = h("div", { class: "pr-keys" });
    desk.body.append(h("div", { class: "pr-grp" }, h("p", { class: "pr-grplab" }, h("b", { text: title }), " ", h("small", { text: sub })), grid));
    for (const [id, label, cls] of keys) {
      const lab = h("span", { class: "pr-klab", text: label }), sm = h("small");
      const b = h("button", { type: "button", class: "tm-key" + (cls ? " " + cls : ""), dataset: { k: id }, onclick: () => runKey(id) }, lab, sm);
      grid.append(b);
      KEYS[id] = { b, lab, sm };
    }
  }

  const booksBox = box(G.el.side, "The real books", { sub: "$bn, at market" });
  const books = kv(booksBox.body, [
    ["bal", "Customers' balances"], ["cash", "Cash and stablecoins"], ["btc", "Bitcoin and ether"], ["nimb", "NIMB at market"],
    ["vent", "Venture stakes"], ["prop", "Property"], ["items", "Things Sonoma sent back"], ["assets", "Assets", { sum: true }], ["hole", "The hole", { sum: true }],
  ]);
  const bookNote = h("p", { class: "pr-booknote" });
  booksBox.body.append(bookNote);
  const evBox = box(G.el.side, "Evidence", { sub: "for the prosecutors" });
  const evCount = h("p", { class: "pr-evcount" });
  const evList = h("ol", { class: "pr-evlist" });
  evBox.body.append(evCount, evList);
  const nimbBox = box(G.el.side, "NIMB", { sub: "Nimbus's own token" });
  const nk = kv(nimbBox.body, [["px", "Last"], ["day", "Today"], ["wk", "Since Wednesday"], ["held", "Held by Nimbus and Sonoma"]]);
  const whoBox = box(G.el.side, "Who's still answering");
  const who = kv(whoBox.body, [["sasha", "Sasha, Sonoma"], ["milo", "Milo, engineering"], ["gordon", "Gordon, legal"], ["silas", "Silas, adviser"], ["annika", "Annika, ambassador"]]);
  who.el.classList.add("pr-who");

  function bump(el) {
    if (!el) return;
    el.classList.remove("pr-bump");
    void el.offsetWidth;
    el.classList.add("pr-bump");
  }

  function keyState(id) {
    const live = S.open && !S.busy && !S.over && !S.filed;
    const cap = capacity();
    switch (id) {
      case "tweet": return [live, S.tweets.length ? `${S.tweets.length} so far` : "4.1m followers"];
      case "por": return [live && !S.por, S.por ? `Published ${DAYS[S.por.day].d}` : "Assets only"];
      case "buy": return [live && (cap >= 0.25 || S.nimb >= 0.012), `${usd(S.px)}, customer money`];
      case "ads": return [live && cap >= 0.05, cap >= 0.05 ? `Ideas from ${bn(0.1)}` : "Nothing left to spend"];
      case "sonoma": return [live && S.who.sasha !== "Lawyered up" && (S.itemN < ITEMS.length || S.venture >= 0.15), S.who.sasha === "Lawyered up" ? "Sasha has a lawyer now" : `Sonoma owes ${bn(S.sonoma)}`];
      case "rescue": return [live && !(S.loi && S.loi.walked), S.loi ? (S.loi.walked ? "Basalt walked" : "Reading the books") : S.run ? "Basalt could buy Nimbus" : "Basalt holds NIMB"];
      case "silas": return [live, S.flips.length ? `${S.flips.length === 1 ? "One coin flip" : S.flips.length + " coin flips"} so far` : "A coin and a list"];
      case "gordon": return [live && S.who.gordon !== "Resigned", S.who.gordon === "Resigned" ? "Resigned" : "Free advice, mostly"];
      case "milo": return [live && S.who.milo === "Answering", S.who.milo !== "Answering" ? "Stopped typing" : S.keys ? "Keys in cold storage" : "Keys on a shared drive"];
      case "purge": return [live && !S.tamper.includes("purge"), S.tamper.includes("purge") ? "Already set" : "Deletes after 24 hours"];
      case "truth": return [live && !S.truth, S.truth ? `Published ${DAYS[S.truth.day].d}` : "Both sides. Starts a run"];
      case "pause": return [live && (!S.paused || cap > 0.05), S.paused ? `${bn(cap)} in the wallets` : `${bn(cap)} to pay with`];
      case "file": return [live, "Gordon has the papers"];
    }
    return [false, ""];
  }

  function render() {
    const cap = capacity(), reqT = S.req[S.day] || 0, paidT = S.paidD[S.day] || 0;
    tiles.liq.b.textContent = bn(liquid());
    tiles.liq.b.className = liquid() < 1 ? "down" : "";
    tiles.liq.sm.textContent = S.paused ? "frozen: withdrawals paused" : cap < 0.05 ? "only deep cold storage left" : `${bn(cap)} you could send today`;
    tiles.wd.b.textContent = bn(reqT);
    tiles.wd.b.className = S.failing || S.paused ? "down" : "";
    tiles.wd.sm.textContent = S.filed ? "Nimbus has filed" : S.paused ? `paused, ${bn(S.queue)} stuck` : S.failing ? `${bn(S.queue)} failing: no cash` : reqT > 0 ? `${bn(paidT)} paid` : "paid as they come in";
    tiles.nimb.b.textContent = usd(S.px);
    const dchg = S.px / S.pxOpen - 1;
    tiles.nimb.b.className = S.px < PX0 * 0.5 ? "down" : "";
    tiles.nimb.sm.textContent = `${chg(dchg)} today`;
    tiles.fear.b.textContent = String(Math.round(S.fear * 100));
    tiles.fear.b.className = S.fear > 0.65 ? "down" : "";
    tiles.fear.sm.textContent = `${num(S.chatD[S.day] || 0)} chat messages today`;
    chart.set(S.hist.concat([S.px]));       // every block of time so far, plus the live price
    capL.textContent = `Wed 09:00 ${usd(PX0)}`;
    capR.textContent = `now ${usd(S.px)}`;

    const left = S.filed ? 0 : 3 - Math.min(3, S.slot);
    [...pips.children].forEach((p, i) => p.classList.toggle("is-on", i < left));
    pipTxt.textContent = S.filed ? "Filed" : `${left} ${left === 1 ? "action" : "actions"} left`;
    dayEx.innerHTML = `<b>${S.ex.length}</b> exhibits`;
    dayNote.textContent = S.filed ? "Nimbus is in bankruptcy." : S.busy ? "Working on it…" : !S.open ? "Things are happening." : S.slot < 3 ? `It's ${SLOT[S.slot]}. Each action takes about four hours.` : "";
    head.sub(`${DAYS[S.day].name} ${DAYS[S.day].date}, ${SLOT[S.slot]}`);
    endBtn.disabled = !(S.open && !S.busy && !S.over && !S.filed);

    for (const id of Object.keys(KEYS)) {
      const [en, txt] = keyState(id);
      KEYS[id].b.disabled = !en;
      KEYS[id].sm.textContent = txt;
    }
    KEYS.pause.lab.textContent = S.paused ? "Resume withdrawals" : "Pause withdrawals";

    books.set("bal", f1(S.bal));
    books.set("cash", f1(S.cash), S.cash < 0.5 ? "down" : "");
    books.set("btc", f1(S.btc));
    books.set("nimb", f1(S.nimb * S.px), S.px < PX0 * 0.5 ? "down" : "");
    books.set("vent", f1(S.venture));
    books.set("prop", f1(S.property));
    books.set("items", f1(itemsBook()), "dim");
    books.set("assets", f1(assets()));
    books.set("hole", f1(hole()), "down");
    bookNote.textContent = `Sonoma's account on the exchange: ${bn(-S.sonoma)}. The app shows customers ${bn(S.bal)}.`;
    evCount.innerHTML = `<b>${S.ex.length}</b>exhibits so far`;
    evList.replaceChildren(...S.ex.slice(-5).reverse().map(x => h("li", null, h("b", { text: x.n + "." }), `${x.at}: ${x.text}`)));
    nk.set("px", usd(S.px), S.px < PX0 * 0.5 ? "down" : "");
    nk.set("day", chg(dchg), dchg < -0.005 ? "down" : dchg > 0.005 ? "up" : "");
    const wk = S.px / PX0 - 1;
    nk.set("wk", chg(wk), wk < -0.005 ? "down" : "up");
    nk.set("held", `${Math.round(S.nimb * 1000)}m tokens`);
    for (const k of ["sasha", "milo", "gordon", "silas", "annika"]) who.set(k, S.who[k], /Answering|Computing/.test(S.who[k]) ? "" : "down");
  }

  /* ---------- endings ---------- */
  const FACTS = `<p>Nimbus and Sonoma are invented. FTX and Alameda Research were not. On 2 November 2022 CoinDesk reported that much of the balance sheet of Alameda Research, the trading firm owned by FTX's founder, was FTT, a token FTX itself had created. On 6 November the head of the rival exchange Binance said it would sell its FTT holdings, and customers tried to withdraw about $6bn over the next 72 hours.</p>
<p>On 8 November FTX stopped processing withdrawals, and Binance signed a non-binding letter of intent to buy it. Binance walked away the next day after looking at the books. FTX filed for bankruptcy on 11 November, and that night hundreds of millions of dollars left its wallets in an unauthorised transfer. About $8bn of customer money was missing.</p>
<p>Trial testimony showed that Alameda had special privileges on the exchange: it could run a negative balance, it was exempt from automatic liquidation, and it had a line of credit of about $65bn. The founder was arrested in the Bahamas in December 2022, convicted on all seven counts in November 2023 and sentenced to 25 years in March 2024.</p>
<p>FTX's bankruptcy estate later planned to repay customers in full: about 118% of their claims, valued at November 2022 prices, because crypto prices had risen a lot in the meantime. The plan was approved in October 2024. In this game, recoveries are valued at the prices of the week Nimbus failed.</p>`;
  const LESSON = "<p>Whatever the ending, three things hold. A proof of reserves without liabilities proves nothing: it is half a balance sheet. A token you can print isn't collateral: it is worth what someone will pay on the day you have to sell, and that day is always the worst day. And an exchange that lends out its customers' money is a bank without a bank's rules: no capital, no examiner, and nobody checking the overdraft flag.</p>";

  const resumedPaid = () => (S.resumed ? (S.resumed.until ?? S.paid) - S.resumed.paid : 0);
  function pausedLine() {
    if (!S.pauseAt) return `Withdrawals never paused; customers took out ${bn(S.paid)}`;
    const p = S.pauseAt, when = `${DAYS[p.day].name} at ${SLOT[Math.min(p.slot, 3)]}`;
    if (S.paidAtPause < 0.005) return `Withdrawals stopped on ${when}, before anyone was paid ahead of anyone else`;
    return `Customers took out ${bn(S.paidAtPause)} before withdrawals stopped on ${when}`;
  }
  const ENDS = {
    "seven-counts": { title: "Seven counts", tone: "bad",
      verdict: c => `${S.pauseAt ? `Withdrawals stopped on ${DAYS[S.pauseAt.day].name}` : "Withdrawals never stopped"}, and Nimbus filed ${S.filed && S.filed.by === "you" ? "on your signature" : "without you"} on ${DAYS[S.filed ? S.filed.day : S.day].name}. The jury took four hours: guilty on all seven counts. Judge Strand gave you ${c.years} years.`,
      lesson: () => `<p>${S.truth && S.truth.early ? "You published the real numbers before the run, which took years off, and then kept going: everything you did afterwards was read out too." : S.truth ? "You told the truth eventually, after the run had started, and it took some years off. It couldn't take off the days before." : "This is close to how the real case went."} Each key on the desk bought a day, and each day cost more: a tweet became an exhibit, a buyback became a bigger hole, and the rescue was a letter that said “non-binding” in its first line.</p>` },
    "letter-of-intent": { title: "Letter of intent", tone: "bad",
      verdict: c => `You treated Basalt's letter as a deal. ${S.loiBet === "resume" ? `You reopened withdrawals and paid out ${bn(resumedPaid())} to whoever asked first.` : "You tweeted that the deal was done."} Basalt read the books and walked ${S.loi && S.loi.walked ? "the next day" : "before it closed"}. Guilty on all seven counts: ${c.years} years.`,
      lesson: () => `<p>A letter of intent is an intention. Basalt needed one day in the books to find the overdraft flag${S.loiBet === "resume" ? ", and every customer you paid in the meantime was paid with another customer's money" : ", and your tweet had already told everyone the deal was done"}. In the real case the rival also walked away the day after signing, having looked at the books.</p>` },
    "proof-of-liabilities": { title: "Proof of liabilities", tone: "good",
      verdict: c => `You published both sides of the balance sheet on ${DAYS[S.truth.day].name}, before anyone made you, then paused and filed. You pleaded guilty to two counts and testified. Judge Strand gave you ${c.years} ${c.years === 1 ? "year" : "years"}, and said she had not seen a founder do that before.`,
      lesson: () => "<p>Telling the truth didn't fill the hole. It stopped the hole growing, and it stopped the first customers out being paid with the money of the last ones. The insight was the expensive part: Silas's model counted the days, and the sentence comes at the end.</p>" },
    "double-or-nothing": { title: "Double or nothing", tone: "bad",
      verdict: c => { const net = S.flips.reduce((s, f) => s + (f.win ? f.stake : -f.stake), 0); return `You flipped Silas's coin ${S.flips.length === 2 ? "twice" : S.flips.length + " times"} with customer money, and it ${Math.abs(net) < 0.005 ? "came out exactly even" : net > 0 ? `came out ${bn(net)} ahead` : `lost ${bn(-net)}`}. The judge called the result “the least important fact in this case”. Guilty on all seven counts: ${c.years} years.`; },
      lesson: () => "<p>You can't fix fraud with luck. A winning flip would have repaid customers with their own money, after betting it, which is the same crime with a better afternoon.</p>" },
    "naming-rights": { title: "Naming rights", tone: "bad",
      verdict: c => { const last = S.ads[S.ads.length - 1]; return `You spent the last ${bn(last ? last.amt : 0)} of customer money on ${last ? last.what : "marketing"}. The advert ran once. Nimbus filed on ${DAYS[S.filed ? S.filed.day : S.day].name} morning. Guilty on all seven counts: ${c.years} years.`; },
      lesson: () => "<p>Confidence doesn't come from adverts. It comes from people being able to take their money out, which is the one thing the money was needed for.</p>" },
    extradition: { title: "Extradition", tone: "bad",
      verdict: c => `You flew to ${S.house.where} the night Nimbus filed. It had an extradition treaty${S.warned ? ", as Gordon said" : ""}. You were back within the month, and the judge added years for the trip: guilty on all seven counts, ${c.years} years in all.`,
      lesson: () => "<p>There is almost nowhere left to go, and going adds years. In the real case the founder was arrested in the Bahamas in December 2022, the month after the filing.</p>" },
    "disappearing-messages": { title: "Disappearing messages", tone: "bad",
      verdict: c => `You tried to make the evidence go away: ${andList(S.tamper.map(t => ({ purge: "the chat set to delete itself", hide: "Sonoma's balance hidden from the dashboard", tidy: "Gordon asked to tidy up the files" }[t])))}. The prosecutors had ${S.ex.length} exhibits anyway. Guilty on all seven counts and ${["one", "two", "three"][S.tamper.length - 1] || S.tamper.length} of obstruction: ${c.years} years.`,
      lesson: () => "<p>Deleting things creates records of deleting things. Obstruction is its own crime, and usually the easiest one to prove, because the people you ask to delete things keep copies.</p>" },
  };

  function recovery() {
    const coop = !!(S.truth && S.truth.early);
    const nimbV = S.nimb * S.px * 0.5;
    const ventV = S.venture * (coop ? 1.15 : 0.85);
    const propV = S.property * 0.7;
    const itemsV = S.items.reduce((s, x) => s + x.rec, 0);
    const claw = 0.35 * S.drawn + (coop ? 1.6 : 0.3);
    return liquid() + nimbV + ventV + propV + itemsV + claw;
  }
  function sentence(kind, loss) {
    const n = S.ex.length;
    let y;
    if (kind === "proof-of-liabilities") y = 2 + 0.15 * n + 0.1 * loss + 0.8 * S.truth.day;
    else {
      y = 6 + 0.9 * n + 0.45 * loss;
      if (S.testified) y += 3;
      if (S.fled) y += 6;
      if (S.truth) y -= 4;
      if (S.flagOff) y -= 1;
      y += 2 * S.flips.length;          // betting customer money is its own count of fraud, win or lose
      if (S.tamper.length >= 2) y += 2 * S.tamper.length;   // obstruction counts
    }
    return clamp(Math.round(y), 1, 110);
  }
  function recap() {
    const L = [];
    const t0 = S.tessa[0];
    if (t0) L.push({ separate: "You told The Mempool that Sonoma was a separate company.", none: "You gave The Mempool no comment.", off: "You told The Mempool, off the record, that Sonoma was fine. It ran on the record.", truth: "You told The Mempool you'd publish the real numbers.", late: "You didn't answer The Mempool on Wednesday." }[t0]);
    if (S.tessaLies.length) L.push(`Later in the week you told The Mempool ${andList(S.tessaLies)}.`);
    if (S.sashaTweet) L.push("You approved Sasha's tweet about $10bn of assets that weren't on the leaked sheet.");
    if (S.lenders === "paid") L.push(`You let Sonoma take ${bn(S.drawn)} of customer money to pay its lenders.`);
    else if (S.lenders === "refused") L.push("You wouldn't fund Sonoma's lenders, so they sold its NIMB on Saturday.");
    if (S.tweets.length) L.push(S.tweets.length === 1 ? `You tweeted once: “${S.tweets[0].text}”` : `You tweeted ${times(S.tweets.length)}, starting with “${S.tweets[0].text}”`);
    if (S.por) L.push(`You published a proof of reserves on ${DAYS[S.por.day].name}${S.por.debunked ? "; it lasted until someone asked about the other side" : ""}.`);
    if (S.truth) L.push(`You published both sides of the balance sheet on ${DAYS[S.truth.day].name}${S.truth.early ? ", before the run" : ", after the run had started"}.`);
    if (S.lukasBuy > 0) L.push(`You paid Basalt ${bn(S.lukasBuy)} of customer money for its NIMB, at $22, on a Saturday.`);
    if (S.bought > 0) L.push(`You spent ${bn(S.bought)} of customer money buying NIMB to hold its price.`);
    if (S.lukasBuy > 0 || S.bought > 0) L.push(`NIMB ended at ${usd(S.px)}.`);
    if (S.ads.length) L.push(`You spent ${bn(S.adSpend)} on marketing: ${andList(S.ads.map(a => a.what))}.`);
    if (S.items.length) L.push(`Sonoma “repaid” Nimbus with ${andList(S.items.map(i => i.name))}.`);
    if (S.ventureSold > 0) L.push(`You sold ${bn(S.ventureSold)} of venture stakes for ${bn(S.ventureCash)}.`);
    if (S.flips.length) L.push(`You flipped Silas's coin ${times(S.flips.length)}: ${S.flips.map(f => `${bn(f.stake)}, ${f.win ? "heads" : "tails"}`).join("; ")}.`);
    if (S.house) L.push(`You bought ${S.house.short}${S.fled ? " and flew there the night Nimbus filed" : ", and never went"}.`);
    if (S.tamper.length) L.push(`You tried to tidy up the evidence ${times(S.tamper.length)}. Each attempt became an exhibit.`);
    if (S.flagOff) L.push("You had Milo turn off Sonoma's overdraft, and the liquidation engine sold what it could.");
    if (S.loi) L.push(`Basalt signed a non-binding letter of intent on ${DAYS[S.loi.day].name}${S.loi.walked ? " and walked away after reading the books" : ""}.`);
    L.push(pausedLine() + ".");
    if (S.resumed) L.push(`You reopened withdrawals on ${DAYS[S.resumed.day].name} and paid out ${bn(resumedPaid())} before they stopped again.`);
    if (S.filed) L.push(S.keys ? "The wallet keys were in cold storage the night Nimbus filed." : S.theft > 0.02 ? `The keys were still on the shared drive the night Nimbus filed, and ${bn(S.theft)} left in an unauthorised transfer.` : "The keys were still on the shared drive the night Nimbus filed, but there was almost nothing left to take.");
    L.push(`Fear in the holders' chat peaked at ${Math.round(S.peakFear * 100)} out of 100.`);
    return "<ul>" + L.filter(Boolean).map(x => `<li>${x}</li>`).join("") + "</ul>";
  }
  function slipChart() {
    const vals = S.holeD.slice();
    if (S.holeD.length < 2) return null;
    const max = Math.max(...vals, HOLE0) * 1.08;
    const c = spark(null, { len: Math.max(vals.length, 2), h: 70, min: 0, max, base: HOLE0, fill: true, label: "The hole at market prices, by night" });
    c.set(vals);
    return h("div", { class: "pr-slipchart" },
      h("p", { text: `The hole at market prices, one point a night: ${bn(vals[0])} on Wednesday morning, ${bn(vals[vals.length - 1])} at the end. The dashed line is where it started.` }), c.el);
  }
  function finish(kind) {
    if (S.over) return;
    S.over = true;
    S.holeD.push(hole());
    const rec = recovery();
    const returned = Math.min(S.bal0, S.paid + rec);
    const cents = Math.round(100 * returned / S.bal0);
    const loss = S.bal0 - returned;
    const years = sentence(kind, loss);
    const e = ENDS[kind];
    S.result = { kind, years, cents, loss };
    render();
    G.end({
      ending: kind, title: e.title, tone: e.tone, verdict: e.verdict({ years, cents, loss }), score: years,
      stats: [
        { label: "Sentence", value: years + (years === 1 ? " year" : " years") },
        { label: "Customers got back, per dollar", value: cents + " cents" },
        { label: "Most requested in a day", value: bn(Math.max(0, ...S.req.map(x => x || 0))) },
        { label: "Exhibits read out", value: String(S.ex.length) },
      ],
      extra: slipChart(),
      sections: [
        { title: "How your run went", html: recap() },
        { title: "What really happened", html: FACTS },
        { title: "The lesson", html: e.lesson() + LESSON },
      ],
      links: [{ href: "../../projects/forensic-accounting-screen/", label: "My forensic accounting screen" }],
      delay: 1200,
    });
  }

  /* ---------- go ---------- */
  render();
  (async function main() {
    await G.intro();
    G.chat.thread("sasha");
    G.chat.thread("milo");
    G.chat.thread("gordon");
    G.chat.thread("silas");
    G.chat.thread("holders", { title: "Nimbus Holders (unofficial)", group: true, sub: "18,400 members", avatar: "NH" });
    G.objective(OBJ.pre);
    G.tutorial?.([
      { el: () => tiles.liq.b.parentElement, text: "Customers withdraw from this. Keep Nimbus open." },
      { reply: true, text: "A reporter wants a quote. Pick an answer." },
      { el: '[data-k="tweet"]', act: true, text: "Three actions a day. Try one: tweet." },
      { el: () => evBox.el, text: "Every move can become evidence. Every run ends in court." },
      { el: ".pr-dayrow", text: "Actions left today. End the day when you're done." },
    ]);
    for (let d = 0; d < DAYS.length; d++) {
      await startDay(d);
      if (S.over) return;
      if (!S.filed && !S.endPhase) await playSlots();
      if (S.over) return;
      if (S.filed || S.endPhase) break;
      await night(d);
    }
    if (!S.filed && !S.endPhase) await fileNow("gordon");
    await epilogue();
  })();
})();

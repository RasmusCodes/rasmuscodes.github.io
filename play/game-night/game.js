/* Game Night: a trading firm's annual bid-or-bluff tournament, played against my bid-or-bluff bot.
 *
 * Sources for the facts in the post-mortem:
 * - Bond traders played liar's poker with the serial numbers on dollar bills, and a 1989 book about a
 *   bond-trading firm took its name from the game (the game brief's fact list; the author is not named).
 * - The bot's results, all from serial-bluff-bot/README.md: net chips per 10-round match, 2000 seeds, duplicate
 *   format, pre-registered: +6.14 alone among three probability players (4 players), +4.88 alone among four
 *   (5 players); without reading this round's bids it makes 2.15 chips per match less against probability
 *   players; in self-play it under-believes other bots' bids (P(true) 0.37 to 0.45 for bids that were true
 *   about 0.63 of the time); in the 2-player, 2-digit, 3-value game its bids give its hand away (0.96 chips per
 *   round to an exact best response).
 * - bot.js is serial-bluff-bot/js/bot.js, copied byte for byte. Every opponent is SerialBluffBot.decide or
 *   .evaluate with different params; the wrappers below only add house rules (position limits) and habits
 *   (Horace bids only sevens; after a seat sale Rupert never calls the founder).
 * Drumlin Trading and everyone in it are invented.
 */
(function () {
  "use strict";
  const { h } = Term;
  const Bot = window.SerialBluffBot;
  const RM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const DIG = 8, START = 20, POT = 30, PAY = 10, LONG_MAX = 5, SHORT_N = 3, SHORT_PRICE = 6;
  const PRICE = [1, 2, 4];
  const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven",
    "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
  const qw = q => WORDS[q] || String(q);
  const bidTxt = (q, d) => `${qw(q)} ${d}${q === 1 ? "" : "s"}`;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const pc = p => Term.pct(p, 0);
  const sgn = v => (v > 0 ? "+" + v : v < 0 ? "−" + Math.abs(v) : "0");
  const chipsTxt = v => `${v} chip${Math.abs(v) === 1 ? "" : "s"}`;
  const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const counts = note => { const c = new Array(10).fill(0); for (const x of note) c[x]++; return c; };

  /* ---------- cast ---------- */
  const F = "Drumlin Trading";
  const CAST = {
    hollis: { name: "Hollis Crane", role: "Founder", firm: F, introMood: "smile",
      bio: "Founded Drumlin Trading in 1987. Has won game night eleven years running, with the same lucky $2 bill.",
      face: { skin: 0.1, hair: "bob", hairTone: 0.97, top: "blazer", tie: false, age: 0.92, earring: true, brows: 0.7, mouth: 0.4, jaw: 0.4 } },
    petra: { name: "Petra Rourke", role: "Head of risk", firm: F,
      bio: "Sets position limits on bids. Runs the office book on who wins the night. Has never placed a bet.",
      face: { skin: 0.06, hair: "ponytail", hairTone: 0.8, glasses: "thick", top: "turtleneck", tie: false, age: 0.42, brows: 0.3, jaw: 0.55 } },
    philippa: { name: "Philippa Grout", role: "Compliance", firm: F,
      bio: "Takes the minutes at every table, from a chair by the window.",
      face: { skin: 0.38, hair: "short", hairTone: 0.88, glasses: "square", top: "suit", tie: false, age: 0.62, mouth: 0.3 } },
    daisuke: { name: "Dr. Daisuke Tanabe", role: "Head of quant research", firm: F, introMood: "smug",
      bio: "Says the odds of every bid out loud. Always confident, always slightly wrong. Answers your questions for a chip.",
      face: { skin: 0.3, hair: "mop", hairTone: 0.55, glasses: "round", top: "sweater", tie: false, beard: "stubble", age: 0.5, head: 0.6 } },
    noor: { name: "Noor Hamdan", role: "First-year", firm: F, introMood: "grin",
      bio: "Your friend from the start class. Bids just before you at the first table, and texts you advice anyway.",
      face: { skin: 0.48, hair: "long", hairTone: 0.06, top: "hoodie", tie: false, age: 0.2, earring: true, mouth: 0.55 } },
    horace: { name: "Horace Vellacott", role: "Partner", firm: F,
      bio: "Partner since 1994. Only ever bids sevens, and calls it a discipline.",
      face: { skin: 0.16, hair: "bald", hairTone: 0.8, top: "suit", tie: true, beard: "full", age: 0.85, nose: 0.7, jaw: 0.7 } },
    roz: { name: "Roz Kincaid", role: "Rates trader", firm: F, introMood: "smug",
      bio: "Has won the traders' table four years running. Remembers every showdown, including yours.",
      face: { skin: 0.22, hair: "curly", hairTone: 0.7, top: "blazer", tie: false, age: 0.55, brows: 0.6 } },
    tobias: { name: "Tobias Grieve", role: "First-year", firm: F, introMood: "worried",
      bio: "Maths olympiad. Works out the odds from his own banknote and ignores everyone else's bids.",
      face: { skin: 0.04, hair: "side", hairTone: 0.65, glasses: "square", top: "sweater", tie: false, age: 0.12, head: 0.45, mouth: 0.45 } },
    ollie: { name: "Ollie Sutcliffe", role: "First-year", firm: F, extra: true,
      bio: "Calls almost everything, then apologises.",
      face: { skin: 0.18, hair: "short", hairTone: 0.45, top: "tee", tie: false, age: 0.14, nose: 0.6, jaw: 0.45 } },
    dario: { name: "Dario Fenucci", role: "Options trader", firm: F, extra: true,
      bio: "Never calls if he can raise. Calling, he says, is selling volatility.",
      face: { skin: 0.32, hair: "receding", hairTone: 0.08, top: "blazer", tie: false, beard: "stubble", age: 0.42, jaw: 0.75 } },
    bex: { name: "Bex Carver", role: "Credit trader", firm: F, extra: true,
      bio: "Reads faces, not bids.",
      face: { skin: 0.78, hair: "buzz", hairTone: 0.1, top: "tee", tie: false, earring: true, age: 0.3, brows: 0.55 } },
    yvonne: { name: "Yvonne Strachan", role: "Partner", firm: F, extra: true,
      bio: "Says nothing at the table. Nobody has seen her blink.",
      face: { skin: 0.62, hair: "bun", hairTone: 0.92, top: "suit", tie: false, age: 0.6, mouth: 0.35 } },
    rupert: { name: "Rupert Hartigan", role: "Partner", firm: F, extra: true,
      bio: "Seventh partner in seniority. The partners' table has three seats.",
      face: { skin: 0.14, hair: "slick", hairTone: 0.75, top: "suit", tie: true, beard: "mustache", age: 0.66, jaw: 0.6 } },
  };
  const FORMAL = { you: "the first-year", tobias: "Mr Grieve", ollie: "Mr Sutcliffe", noor: "Ms Hamdan", roz: "Ms Kincaid",
    dario: "Mr Fenucci", bex: "Ms Carver", horace: "Mr Vellacott", yvonne: "Ms Strachan", hollis: "Ms Crane", rupert: "Mr Hartigan" };
  const HIS = { tobias: "his", ollie: "his", noor: "her", roz: "her", dario: "his", bex: "her", horace: "his", yvonne: "her", hollis: "her", rupert: "his" };

  // Every opponent is the bot. These are the only differences (see the post-mortem).
  const PARAMS = {
    tobias: { learn: false, read: false, readers: false, mix: 0.9 },
    ollie: { learn: false, read: false, readers: false, mix: 0.5, v_back: -0.3 },
    noor: { learn: false, read: false, readers: false, mix: 1.6 },
    roz: { learn: true, read: false, readers: false, mix: 0.3 },
    dario: { learn: false, read: false, readers: false, mix: 0.3, v_back: 0.5 },
    bex: { learn: false, read: false, readers: false, mix: 1.0 },
    horace: {}, yvonne: {}, hollis: {}, rupert: {},
  };
  const THINK = { tobias: 1100, ollie: 500, noor: 350, roz: 800, dario: 600, bex: 700, horace: 500, yvonne: 950, hollis: 700, rupert: 600 };

  const TABLES = [
    { name: "First-years' table", short: "first-years'", hands: 6, stake: 1, maxQ: 6, seats: ["you", "tobias", "ollie", "noor"],
      thread: "t_fy", avatar: "FY", sub: "Tobias, Ollie, Noor and you", limitTxt: "no bid above six of anything" },
    { name: "Traders' table", short: "traders'", hands: 7, stake: 2, maxQ: 8, seats: ["you", "roz", "dario", "bex"],
      thread: "t_tr", avatar: "TR", sub: "Roz, Dario, Bex and you", limitTxt: "no bid above eight of anything" },
    { name: "Partners' table", short: "partners'", hands: 8, stake: 3, maxQ: null, seats: ["you", "horace", "yvonne", "hollis"],
      thread: "t_pt", avatar: "PT", sub: "Horace, Yvonne, Hollis and you", limitTxt: "no position limits" },
  ];

  const VOICE = {
    tobias: { bid: ["{b}. That's to expectation.", "{b}. I've done the sums.", "{b}, which is 0.6 by my count."],
      call: ["Call. The odds say so.", "Call. I make that 41 percent."], win: ["As computed.", "Arithmetic."],
      lose: ["That was a 30 percent event. They happen.", "I'd like to see the working on that."] },
    ollie: { bid: ["Sorry. {b}.", "{b}? {b}. Sorry."], call: ["I'll call that. Sorry.", "Call. Sorry. Call."],
      win: ["Oh! Sorry.", "Sorry, I didn't mean to win that."], lose: ["Sorry, that's on me.", "Sorry. Sorry."] },
    noor: { bid: ["{b}. Don't think about it.", "{b}, quickly."], call: ["Call. Show me.", "Call. You're lying."],
      win: ["Told you.", "Easy."], lose: ["Rigged.", "I want a recount."] },
    roz: { bid: ["{b}.", "{b}. I remember your last note."], call: ["Call. I've seen you do that before.", "Call."],
      win: ["Five years running, then.", "Noted for next year."], lose: ["Noted.", "I'll remember that."] },
    dario: { bid: ["{b}. I'm long volatility.", "Raise. {b}.", "{b}. Calling is for sellers."],
      call: ["I hate this. Call.", "Fine. Call. I'm selling volatility."], win: ["Convexity.", "That's what optionality is for."],
      lose: ["Premium paid.", "That's theta."] },
    bex: { bid: ["{b}. You blinked.", "{b}. Your eyebrow told me."], call: ["Call. You touched your ear.", "Call. Your face says no."],
      win: ["Faces don't lie.", "Your face folded first."], lose: ["You have an honest face. It lied.", "Hm."] },
    horace: { bid: ["{b}.", "Sevens. {b}.", "{b}. I've bid sevens since 1994."],
      call: ["Call. Nothing personal.", "Call. Not enough sevens in that."], win: ["Sevens.", "Discipline."],
      lose: ["Not enough sevens. There never are.", "Sevens next time."] },
    yvonne: { bid: [], call: [], win: [], lose: [] },
    hollis: { bid: ["{b}. Lucky bill.", "{b}, darling.", "{b}. I'm feeling lucky."], call: ["Call, darling.", "Call."],
      win: ["Lucky bill.", "Twelve years, nearly."], lose: ["Hm. The lucky bill is having a night off.", "Well, well."] },
  };

  // One remark per table. eff: param overrides for three hands (null: no change).
  const TALK = [
    [
      { id: "noor", label: "Tell Noor her bids are easy to read", detail: "Noor bids just before you, so her bids come to you.",
        me: "Noor, I can read your bids like a menu.", reply: "Can you. CAN YOU.", mood: "angry", eff: { mix: 2.6 },
        note: "Noor stopped playing her banknote and started playing you: her bids got far looser",
        minute: "The first-year informed Ms Hamdan that her bids are easy to read. Ms Hamdan disagreed at length." },
      { id: "tobias", label: "Tell Tobias you never bluff", detail: "Tobias is next after you: only he can call your bids.",
        me: "Tobias, for the record, I never bluff.", reply: "Noted. I'll update my prior.", mood: "neutral", eff: { v_back: 0.8 },
        note: "Tobias believed you: he called less and raised more",
        minute: "The first-year stated for the record that the first-year never bluffs. Minuted without comment." },
      { id: "ollie", label: "Tell Ollie it's brave to call", detail: "Ollie calls Tobias's bids, not yours.",
        me: "Ollie, calling takes real courage.", reply: "Does it? Sorry. Thank you.", mood: "smile", eff: { v_back: -1.0 },
        note: "Ollie, already a caller, called Tobias even more",
        minute: "The first-year encouraged Mr Sutcliffe. Mr Sutcliffe apologised." },
    ],
    [
      { id: "roz", label: "Tell Roz she's due a bad night", detail: "Roz is next after you: only she can call your bids.",
        me: "Four years running, Roz. You must be due a bad night.", reply: "Am I.", mood: "smug",
        eff: { learn: true, read: true, readers: true, mix: 0 },
        note: "Roz stopped chatting and played at full strength: reading every bid, allowing for readers, no random moves",
        minute: "The first-year suggested Ms Kincaid is due a bad night. Ms Kincaid has stopped talking." },
      { id: "bex", label: "Tell Bex you can read her face", detail: "Bex bids just before you, so her bids come to you.",
        me: "Bex, I can read your face.", reply: "Nobody reads my face. I read faces.", mood: "angry", eff: { mix: 2.2 },
        note: "Bex, rattled, bluffed even more than usual",
        minute: "The first-year claimed to read Ms Carver's face. Ms Carver asked for that to be struck from the minutes. It has not been." },
      { id: "dario", label: "Ask Dario what calling costs him", detail: "Dario calls Roz's bids, not yours.",
        me: "Dario, what does calling actually cost you?",
        reply: "Everything. A call is a short option. I don't sell optionality to anyone, least of all Roz.", mood: "smug",
        eff: { v_back: 1.2 }, note: "Dario, mid-lecture, called Roz even less than usual",
        minute: "Mr Fenucci explained options to the first-year for eleven minutes. Minuted in summary." },
    ],
    [
      { id: "horace", label: "Ask Horace why he only bids sevens", detail: "Horace is next after you: only he can call your bids.",
        me: "Horace, why only sevens?", reply: "In 1994 I bid sevens and won. I saw no reason to change. Neither should you.",
        mood: "smug", eff: { v_back: 0.6 }, note: "Horace, pleased to be asked, called your bids less",
        minute: "Mr Vellacott explained the sevens. Minuted, as in previous years." },
      { id: "hollis", label: "Ask Hollis about her lucky $2 bill", detail: "Hollis bids just before you: only you can call her.",
        me: "Is that really the same $2 bill every year?", reply: "Every year, every hand, since 1987. I don't even need to look at it any more.",
        mood: "smile", eff: null, note: "Hollis told you her banknote never changes. Nothing about how she played changed",
        minute: "Ms Crane confirmed the provenance of the lucky $2 bill. Minuted." },
      { id: "yvonne", label: "Tell Yvonne she's hard to read", detail: "Yvonne calls Horace's bids, not yours.",
        me: "Yvonne, you're very hard to read.", reply: null, mood: null, eff: null,
        note: "Yvonne didn't reply, and nothing about her play changed",
        minute: "Ms Strachan did not respond. Minuted." },
    ],
  ];

  const NOOR = {
    "0:2": "only the next player can call a bid. tobias is next after you and he only ever looks at his own note",
    "0:4": "ollie calls everything but he's two seats away. he can't call you. relax",
    "1:1": "ok i'm at the bar. i'm your analyst now. roz remembers every showdown, so don't show her the same bluff twice",
    "1:4": "bex bids just before you. she bluffs like it's a personality. you're the one who gets to call her",
    "2:1": "horace has bid sevens since 1994. ONLY sevens. his sevens tell you nothing about his note",
  };

  /* ---------- state ---------- */
  let S = null, H = null;
  let rDeal = null, rBot = null, rTalk = null;
  const rf = r => () => r.next();
  const ri = (r, lo, hi) => lo + Math.floor(r.next() * (hi - lo + 1));
  const rp = (r, arr) => arr[Math.floor(r.next() * arr.length)];

  const G = Term.game({
    slug: "game-night",
    title: "Game Night",
    kicker: "A trading firm's bid-or-bluff tournament. Every opponent is my bot.",
    logline: "It's game night at Drumlin Trading, and the game is bid or bluff, played with the serial numbers on banknotes. You're a first-year. Win the first-years' table to sit with the traders, then the traders' table to sit with the partners, where the founder has won eleven years running with the same lucky $2 bill.",
    clock: false,
    cast: CAST,
    castOrder: ["hollis", "petra", "philippa", "daisuke", "noor", "horace", "roz", "tobias"],
    me: { name: "You" },
    tabs: { stage: "Table", chat: "Chat", side: "Book" },
    wire: "Book", wireTitle: "The office book",
    how: [
      "Everyone holds a banknote. A bid like <b>four 7s</b> claims at least four 7s across every serial at the table.",
      "On your turn, raise the bid or call it. On a call every note is turned over: if the digit is short, the caller wins.",
      "The loser of a hand pays the winner. Most chips won at a table takes the table; lose it and your night is over.",
      "A bid says something about the bidder's banknote. Some bids say less than others.",
    ],
    endings: [
      { id: "champion", title: "Champion", hint: "Win all three tables, without betting against the founder. A banknote you've seen before is worth remembering." },
      { id: "career", title: "Career-limiting", hint: "Win the night while short the founder in the office book." },
      { id: "sold", title: "Sold your seat", hint: "At the partners' table, someone wants your seat more than you do." },
      { id: "final", title: "Runner-up", hint: "Make the partners' table and lose it." },
      { id: "traders", title: "Middle office", hint: "Win the first-years' table, then lose the traders' table." },
      { id: "early", title: "Early night", hint: "Lose the first-years' table." },
      { id: "compliance", title: "See me", hint: "There's a dark window behind the table, and the room is bright." },
    ],
    score: { label: "Chips at the end of the night", better: "higher", fmt: v => chipsTxt(v) },
    stamp: () => (S ? hhmm(S.min) : "19:25"),
  });

  // Three streams from the seed: deals, the bots' mixing, and chat. What you say never changes the cards.
  function streams(next) {
    const s0 = Math.floor(next() * 2147483646) + 1;
    rDeal = Term.rng(s0);
    rBot = Term.rng((s0 ^ 0x2545F491) >>> 0);
    rTalk = Term.rng((s0 ^ 0x68E31DA4) >>> 0);
  }
  streams(() => G.rand.next());
  function founderNote(twos) {
    const d = new Array(twos || 3).fill(2);
    while (d.length < DIG) { const x = ri(rDeal, 0, 9); if (x !== 2) d.push(x); }
    for (let i = d.length - 1; i > 0; i--) { const j = ri(rDeal, 0, i); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }
  const fresh = twos => ({
    min: 19 * 60 + 25, chips: START, ti: -1, handNo: 0, handSeq: 0, sudN: 0, opener: 0, seats: [], past: [], effects: [],
    long: 0, longPaid: 0, buys: [], short: 0, shortCash: 0, settle: null,
    fees: 0, asks: [], talks: [], peek: null, busy: false, open: false, over: false,
    hist: [START], won: 0, lost: 0, calls: 0, goodCalls: 0, bestRead: null, beliefs: [], daisuke: [],
    sevens: { bids: 0, held: 0, notes: 0 }, tables: [], sold: null, minutes: [], shows: [],
    hollis: { note: founderNote(twos), pre: "BCDEFGHIJKL"[ri(rDeal, 0, 10)], suf: "ABCDEFGHJK"[ri(rDeal, 0, 9)],
      shown: 0, called: 0, calledRight: 0, hint: false },
    prices: { you: PRICE[0], hollis: SHORT_PRICE },
  });
  S = fresh();

  function mkSeat(id) {
    return { id, first: id === "you" ? "You" : CAST[id].name.split(" ")[0], base: PARAMS[id] || {},
      sevens: id === "horace", fixed: id === "hollis", defer: id === "rupert",
      note: [], pre: "", suf: "", net: 0, said: "" };
  }
  const isYou = i => i === 0 && !S.sold;
  const nameAt = i => (isYou(i) ? "you" : S.seats[i].first);
  const formalAt = i => FORMAL[isYou(i) ? "you" : S.seats[i].id];

  function deal(seat) {
    if (seat.fixed) { seat.note = S.hollis.note.slice(); seat.pre = S.hollis.pre; seat.suf = S.hollis.suf; return; }
    seat.note = Array.from({ length: DIG }, () => ri(rDeal, 0, 9));
    seat.pre = "ABCDEFGHIJKL"[ri(rDeal, 0, 11)];
    seat.suf = "ABCDEFGHJKLMNPQRSTUVWXY"[ri(rDeal, 0, 22)];
  }
  const serial = s => `${s.pre} ${s.note.slice(0, 4).join("")} ${s.note.slice(4).join("")} ${s.suf}`;

  /* ---------- rules and the bot ---------- */
  function newHand(idx, past, opener, sudden) {
    for (const i of idx) deal(S.seats[i]);
    return { P: idx.length, idx: idx.slice(), notes: idx.map(i => S.seats[i].note), bids: [], standing: null, turn: opener,
      past, sudden: !!sudden, you: S.sold ? -1 : idx.indexOf(0), reveal: null, done: false, quant: null, think: null };
  }
  function stateFor(pos) {
    return {
      players: H.P, digits: DIG, me: pos, hand: H.notes[pos].slice(),
      bids: H.bids.map(b => ({ player: b.player, q: b.q, d: b.d })),
      standing: H.standing ? { player: H.standing.player, q: H.standing.q, d: H.standing.d } : null,
      scores: H.idx.map(i => S.seats[i].net),
      past: H.past,
    };
  }
  const capQ = () => Math.min(TABLES[S.ti].maxQ == null ? 99 : TABLES[S.ti].maxQ, H.P * DIG);
  function minQ(d) { const s = H.standing; if (!s) return 1; return d > s.d ? s.q : s.q + 1; }
  const canBid = d => minQ(d) <= capQ();
  function legal(c) {
    if (!c) return false;
    if (c.type === "call") return !!H.standing;
    if (!(c.q >= 1) || c.d < 0 || c.d > 9 || c.q > capQ()) return false;
    const s = H.standing;
    return !s || c.q > s.q || (c.q === s.q && c.d > s.d);
  }
  function prmOf(seat) {
    const p = Object.assign({}, seat.base);
    for (const e of S.effects) if (e.id === seat.id && e.ti === S.ti && S.handNo <= e.until) Object.assign(p, e.p);
    return p;
  }
  const standingBy = id => !!H.standing && S.seats[H.idx[H.standing.player]].id === id;
  function botMove(seat, pos) {
    const st = stateFor(pos), prm = prmOf(seat);
    const ok = c => legal(c) && !(seat.sevens && c.type === "bid" && c.d !== 7) && !(seat.defer && c.type === "call" && standingBy("hollis"));
    if (!seat.sevens) {
      const a = Bot.decide(st, rf(rBot), prm);
      if (ok(a)) return a;
    }
    const ev = Bot.evaluate(st, prm);
    let best = null;
    for (const c of ev.cands) if (ok(c) && (!best || c.ev > best.ev)) best = c;
    if (!best) for (const c of ev.cands) if (legal(c) && (!best || c.ev > best.ev)) best = c;
    if (!best) {
      if (H.standing) return { type: "call" };
      return { type: "bid", q: 1, d: seat.sevens ? 7 : 0 };
    }
    return best.type === "call" ? { type: "call" } : { type: "bid", q: best.q, d: best.d };
  }
  // The plain bot's numbers from a seat: P(standing bid true), its best legal bid, and marginals.
  function plainView(pos) {
    const ev = Bot.evaluate(stateFor(pos), {});
    const call = ev.cands.find(c => c.type === "call");
    let best = null;
    for (const c of ev.cands) if (c.type === "bid" && legal(c) && (!best || c.ev > best.ev)) best = c;
    return { p: call ? call.p_true : null, callEv: call ? call.ev : null, best, marg: ev.marg };
  }
  const expOf = m => m.reduce((a, p, k) => a + k * p, 0);

  function addBid(pos, mv) {
    H.bids.push({ player: pos, q: mv.q, d: mv.d });
    H.standing = { player: pos, q: mv.q, d: mv.d };
  }
  // Count the digit, move the chips, remember the showdown.
  function settle(callerPos) {
    const s = H.standing;
    const n = H.notes.reduce((a, note) => a + note.filter(x => x === s.d).length, 0);
    const holds = n >= s.q;
    const w = holds ? s.player : callerPos, l = holds ? callerPos : s.player;
    const stake = TABLES[S.ti].stake;
    const wi = H.idx[w], li = H.idx[l];
    S.seats[wi].net += stake;
    S.seats[li].net -= stake;
    if (isYou(wi)) { S.chips += stake; S.won++; }
    if (isYou(li)) { S.chips -= stake; S.lost++; }
    H.past.push({ hands: H.notes.map(x => x.slice()), bids: H.bids.map(b => ({ player: b.player, q: b.q, d: b.d })), caller: callerPos, winner: w });
    return { n, holds, w, l, wi, li, stake, caller: callerPos, bidder: s.player, q: s.q, d: s.d };
  }
  // A hand with no human in it, played instantly (tie-breaks you aren't in; the final after a seat sale).
  function simHand(idx, past, opener, sudden) {
    const keep = H;
    H = newHand(idx, past, opener, sudden);
    let res = null;
    for (let g = 0; g < 400 && !res; g++) {
      const pos = H.turn, seat = S.seats[H.idx[pos]];
      const mv = botMove(seat, pos);
      if (mv.type === "call") res = settle(pos);
      else { addBid(pos, mv); H.turn = (pos + 1) % H.P; }
      if (seat.sevens && mv.type === "bid") S.sevens.bids++;
    }
    H = keep;
    return res;
  }

  /* ---------- the desk ---------- */
  const D = {};
  const U = { d: null, q: 1 };
  function key(label, sm, fn, cls) {
    const lab = h("span", { text: label });
    const small = h("small", { text: sm || "" });
    const b = h("button", { type: "button", class: "tm-key " + (cls || ""), onclick: fn }, lab, small);
    b._lab = lab; b._sm = small;
    return b;
  }
  function buildDesk() {
    G.el.stage.replaceChildren();
    const wrap = h("div", { class: "gn-desk" });
    G.el.stage.append(wrap);
    D.tbox = Term.box(wrap, "Table", { class: "gn-tablebox" });
    D.seats = h("div", { class: "gn-seats" });
    D.strip = h("p", { class: "gn-strip", "aria-live": "polite" });
    D.tbox.body.append(D.seats, D.strip);

    D.mbox = Term.box(wrap, "Your move", { class: "gn-movebox" });
    D.status = h("p", { class: "gn-status" });
    D.bidK = key("Bid", "", () => submit({ type: "bid", q: U.q, d: U.d }), "tm-key--go gn-bid");
    D.callK = key("Call", "", () => submit({ type: "call" }), "gn-call");
    D.nextK = key("Next hand", "", goNext, "tm-key--go gn-next");
    D.act = h("div", { class: "gn-act" }, D.bidK, D.callK, D.nextK);
    D.digits = h("div", { class: "gn-digits", role: "group", "aria-label": "Digit to bid" });
    D.dk = [];
    for (let d = 0; d <= 9; d++) {
      const b = h("button", { type: "button", class: "gn-dig", "aria-label": `Digit ${d}`, onclick: () => pickDigit(d) }, h("b", { text: String(d) }), h("small"));
      D.dk.push(b);
      D.digits.append(b);
    }
    D.minus = h("button", { type: "button", class: "gn-step", "aria-label": "Bid one fewer", onclick: () => bump(-1) }, "−");
    D.plus = h("button", { type: "button", class: "gn-step", "aria-label": "Bid one more", onclick: () => bump(1) }, "+");
    D.qv = h("output", { class: "gn-qv" });
    D.lim = h("small", { class: "gn-lim" });
    D.qty = h("div", { class: "gn-qty" }, h("span", { class: "gn-qlab", text: "How many" }), D.minus, D.qv, D.plus, D.lim);
    D.quantK = key("Ask the quant", "1 chip", askQuant, "tm-key--dark");
    D.talkK = key("Table talk", "once a table", tableTalk, "tm-key--dark");
    D.winK = key("Look at the window", "", lookWindow, "tm-key--red");
    D.extra = h("div", { class: "gn-extra" }, D.quantK, D.talkK, D.winK);
    D.quant = h("div", { class: "gn-quant", hidden: true });
    D.mbox.body.append(D.status, D.act, D.digits, D.qty, D.extra, D.quant);

    D.nbox = Term.box(wrap, "Minutes", { sub: "taken by Philippa Grout", class: "gn-minbox" });
    D.min = h("ol", { class: "gn-minutes" });
    D.shows = h("div", { class: "gn-shows" });
    D.nbox.body.append(D.min, D.shows);
  }
  function buildSeats() {
    D.seats.replaceChildren();
    D.seat = S.seats.map((s, i) => {
      const img = i === 0 && s.id === "you" ? h("span", { class: "gn-face gn-face--you", text: "You" })
        : h("img", { class: "gn-face", alt: "", width: 40, height: 40 });
      const name = h("b"), net = h("small", { class: "gn-net" });
      const bill = h("div", { class: "gn-bill" });
      const said = h("p", { class: "gn-said" });
      const tag = h("span", { class: "gn-tag" });
      const el = h("div", { class: "gn-seat" }, img, h("div", { class: "gn-who" }, name, net, tag), bill, said);
      D.seats.append(el);
      return { el, img, name, net, bill, said, tag, src: "", key: "" };
    });
    D.standBox.body.replaceChildren();
    D.stand = Term.kv(D.standBox.body, S.seats.map((s, i) => ["s" + i, i === 0 && s.id === "you" ? "You" : CAST[s.id].name]));
  }
  function buildSide() {
    G.el.side.replaceChildren();
    const nb = Term.box(G.el.side, "Tonight");
    D.night = Term.kv(nb.body, [["t0", "First-years' table"], ["t1", "Traders' table"], ["t2", "Partners' table"], ["time", "Time"]]);
    const cb = Term.box(G.el.side, "Your chips", { sub: `${START} at the door` });
    D.mychips = Term.kv(cb.body, [["table", "Won at this table"], ["long", "Contracts on you"], ["short", "Short the founder"], ["fees", "Paid to the quant"], ["chips", "Chips", { sum: true }]]);
    D.standBox = Term.box(G.el.side, "Standings");
    const bb = Term.box(G.el.side, "Office book", { sub: `a contract pays ${PAY} chips` });
    D.book = Term.kv(bb.body, [["you", "You to win the night"], ["hollis", "Hollis Crane to win the night"]]);
  }

  function billHTML(s, how) {
    // how: "hidden" | "open" | {d} (open, digit d marked) | "glass"
    const two = s.fixed ? '<em class="gn-two">$2</em>' : "";
    if (how === "hidden") return `${two}<span class="gn-dots">•••• ••••</span>`;
    const d = how && typeof how === "object" ? how.d : null;
    const dig = (x, k) => `<i${d != null && x === d ? ' class="is-hit"' : ""}>${x}</i>${k === 3 ? '<span class="gn-gap"> </span>' : ""}`;
    const body = `<span class="gn-l">${s.pre}</span>${s.note.map(dig).join("")}<span class="gn-l">${s.suf}</span>`;
    if (how === "glass") return `${two}<span class="gn-glass" title="In the window, back to front">${body}</span>`;
    return two + body;
  }
  function seatView(i) {
    const s = S.seats[i];
    const pos = H ? H.idx.indexOf(i) : -1;
    const inHand = pos >= 0;
    let how = "hidden";
    if (isYou(i)) how = "open";
    if (H && H.reveal && inHand && H.reveal.shown.has(pos)) how = { d: H.reveal.d };
    else if (S.peek && S.peek.idx === i && S.peek.ti === S.ti && H && S.peek.hand === H.no) how = "glass";
    if (isYou(i) && H && H.reveal && H.reveal.shown.has(pos)) how = { d: H.reveal.d };
    return { s, pos, inHand, how };
  }
  function renderSeats() {
    if (!D.seat) return;
    S.seats.forEach((s, i) => {
      const v = seatView(i), el = D.seat[i];
      el.name.textContent = isYou(i) ? "You" : s.first;
      el.net.textContent = sgn(s.net);
      el.net.className = "gn-net" + (s.net > 0 ? " is-up" : s.net < 0 ? " is-down" : "");
      if (!(i === 0 && s.id === "you")) {
        const src = G.face(s.id, null, 96);
        if (src && src !== el.src) { el.img.src = src; el.src = src; }
      }
      const k = JSON.stringify(v.how) + s.pre + s.note.join("");
      if (k !== el.key) {
        el.bill.innerHTML = billHTML(s, v.how);
        el.key = k;
        el.bill.classList.toggle("is-up", typeof v.how === "object");
      }
      let said = s.said;
      if (H && !v.inHand) said = "Sitting out";
      else if (H && H.think === v.pos && !H.reveal) said = "Thinking…";
      el.said.textContent = said || "\u00a0";
      const tags = [];
      if (H && H.you >= 0 && v.inHand && !isYou(i)) {
        if (v.pos === (H.you + 1) % H.P) tags.push("calls you");
        if (v.pos === (H.you + H.P - 1) % H.P) tags.push("you call");
      } else if (!H && !S.sold && i > 0) {
        if (i === 1) tags.push("calls you");
        if (i === S.seats.length - 1) tags.push("you call");
      }
      const tt = tags.join(" · ");
      if (el.tag.textContent !== tt) el.tag.textContent = tt;
      const turn = H && !H.reveal && !H.done && v.inHand && H.turn === v.pos;
      el.el.className = "gn-seat" + (isYou(i) ? " is-you" : "") + (turn ? " is-turn" : "") + (H && !v.inHand ? " is-out" : "")
        + (H && H.reveal && H.reveal.result && (H.reveal.result.wi === i) ? " is-won" : "")
        + (H && H.reveal && H.reveal.result && (H.reveal.result.li === i) ? " is-lost" : "");
    });
  }
  function renderStrip() {
    let html = "";
    if (!H) html = "";
    else if (H.reveal) {
      const r = H.reveal;
      if (!r.result) html = `Counting ${r.d}s: <b>${r.count}</b> so far. The bid needs ${qw(r.q)}.`;
      else {
        const x = r.result, cnt = `<b>${cap(qw(x.n === 0 ? 0 : x.n))} ${x.d}${x.n === 1 ? "" : "s"}.</b>`;
        const pay = `${cap(nameAt(x.li))} ${isYou(x.li) ? "pay" : "pays"} ${nameAt(x.wi)} ${chipsTxt(x.stake)}.`;
        html = `${cnt} ${x.holds ? "The bid stands." : "The bid fails."} ${pay}`;
      }
    } else if (H.standing) {
      const s = H.standing;
      html = `Standing bid: <b>${bidTxt(s.q, s.d)}</b>, by ${nameAt(H.idx[s.player])}.`;
    } else {
      const who = H.idx[H.turn];
      html = isYou(who) ? "You open. Pick a digit and how many." : `${cap(nameAt(who))} to open.`;
    }
    if (D.strip.innerHTML !== html) D.strip.innerHTML = html;
  }
  function renderMove() {
    const open = !!(S.open && gate && !S.busy && H);
    const own = H && H.you >= 0 ? counts(H.notes[H.you]) : new Array(10).fill(0);
    // status line
    let st = "";
    if (!H) st = "";
    else if (nextGate) st = H.sudden ? "Sudden death settled." : "Hand over.";
    else if (S.open) st = H.standing ? "Your turn: raise or call." : "Your turn: you open.";
    else if (H.reveal) st = "Every note turned over.";
    else if (H.think != null) st = `${cap(nameAt(H.idx[H.think]))} is thinking…`;
    D.status.textContent = st;
    // keys
    const showNext = !!nextGate;
    D.nextK.hidden = !showNext;
    D.bidK.hidden = showNext;
    D.callK.hidden = showNext;
    D.nextK._lab.textContent = S.nextLabel || "Next hand";
    if (U.d != null && H) {
      D.bidK._lab.textContent = `Bid ${bidTxt(U.q, U.d)}`;
      D.bidK._sm.textContent = own[U.d] ? `you hold ${own[U.d]}` : "you hold none";
    } else { D.bidK._lab.textContent = "Bid"; D.bidK._sm.textContent = H && S.open ? "no legal bid left" : ""; }
    D.bidK.disabled = !open || U.d == null || !legal({ type: "bid", q: U.q, d: U.d });
    const s = H && H.standing;
    D.callK._lab.textContent = s ? `Call ${bidTxt(s.q, s.d)}` : "Call";
    D.callK._sm.textContent = s ? `${nameAt(H.idx[s.player])}'s bid` : "nothing to call";
    D.callK.disabled = !open || !s;
    D.dk.forEach((b, d) => {
      b.disabled = !open || !canBidSafe(d);
      b.classList.toggle("is-on", U.d === d && !!H && !showNext);
      b.lastChild.textContent = own[d] ? "×" + own[d] : "";
      b.setAttribute("aria-pressed", U.d === d ? "true" : "false");
    });
    D.qv.textContent = H && U.d != null ? String(U.q) : "–";
    D.minus.disabled = !open || U.d == null || U.q <= minQ(U.d);
    D.plus.disabled = !open || U.d == null || U.q >= capQ();
    const t = S.ti >= 0 ? TABLES[S.ti] : null;
    D.lim.textContent = t ? (t.maxQ ? `Limit ${t.maxQ}` : "No limit") : "";
    D.quantK.disabled = !open || !!(H && H.quant);
    D.talkK.disabled = !open || S.talks.some(x => x.ti === S.ti) || !!(H && H.sudden);
    D.talkK._sm.textContent = S.talks.some(x => x.ti === S.ti) ? "used at this table" : "once a table";
    D.winK.disabled = !open || !!S.peek;
    const tgt = windowSeat();
    D.winK._sm.textContent = tgt != null ? `behind ${S.seats[tgt].first}` : "";
    // quant panel
    if (H && H.quant) {
      D.quant.hidden = false;
      const k = H.quant.html;
      if (D.quant._k !== k) {
        D.quant.replaceChildren(h("img", { src: G.face("daisuke", "smug", 96), alt: "", width: 34, height: 34 }), h("p", { html: k }));
        D.quant._k = k;
      }
    } else D.quant.hidden = true;
  }
  const canBidSafe = d => !!H && canBid(d);
  function renderMinutes() {
    const lines = S.minutes.slice(-9);
    const k = lines.map(x => x.t + x.text).join("|");
    if (D.min._k !== k) {
      D.min.replaceChildren(...lines.map(x => h("li", null, h("time", { text: x.t }), h("span", { text: x.text }))));
      D.min._k = k;
    }
    const shows = S.shows.filter(x => x.ti === S.ti).slice(-2).reverse();
    const ks = shows.map(x => x.hand + ":" + x.d).join("|");
    if (D.shows._k !== ks) {
      D.shows.replaceChildren(...shows.map(x => h("div", { class: "gn-show" },
        h("p", { class: "gn-show__h", text: `${x.label}: ${bidTxt(x.q, x.d)} called, ${qw(x.n)} on the table` }),
        h("ul", null, x.rows.map(r => h("li", null, h("span", { text: r.name }), h("span", { class: "gn-ser", html: billHTML(r, { d: x.d }) })))))));
      D.shows._k = ks;
    }
  }
  function renderSide() {
    if (!D.night) return;
    for (let t = 0; t < 3; t++) {
      const r = S.tables[t];
      let txt = "to come", cls = "dim";
      if (r) { txt = r.sold ? `Sold; ${r.winner} won` : r.won ? `Won (${sgn(r.net)})` : `Lost to ${r.winner}`; cls = r.won ? "up" : "down"; }
      else if (S.ti === t) { txt = S.sold ? "Seat sold" : H && H.sudden ? "Sudden death" : `Hand ${Math.max(1, S.handNo)} of ${TABLES[t].hands}`; cls = ""; }
      D.night.set("t" + t, txt, cls);
    }
    D.night.set("time", hhmm(S.min));
    const me = S.seats[0];
    D.mychips.set("table", me && me.id === "you" ? sgn(me.net) : "–", me && me.net > 0 ? "up" : me && me.net < 0 ? "down" : "");
    D.mychips.set("long", S.long ? `${S.long}, cost ${S.longPaid}` : "None");
    D.mychips.set("short", S.short ? `${S.short} sold at ${SHORT_PRICE}` : "None");
    D.mychips.set("fees", String(S.fees));
    D.mychips.set("chips", String(S.chips), S.chips >= START ? "up" : "down");
    if (D.stand) {
      const top = Math.max(...S.seats.map(s => s.net));
      S.seats.forEach((s, i) => D.stand.set("s" + i, sgn(s.net) + (s.net === top && top > 0 ? " · leads" : ""), s.net > 0 ? "up" : s.net < 0 ? "down" : ""));
    }
    D.book.set("you", S.sold ? "Settles at 0" : String(S.prices.you));
    D.book.set("hollis", String(S.prices.hollis));
  }
  function render() {
    if (!D.seats) return;
    renderSeats(); renderStrip(); renderMove(); renderMinutes(); renderSide();
    if (S.ti >= 0) {
      const t = TABLES[S.ti];
      D.tbox.title(t.name);
      D.tbox.sub(H && H.sudden ? "Sudden death · one hand" : `Hand ${Math.max(1, S.handNo)} of ${t.hands} · ${chipsTxt(t.stake)} · ${t.maxQ ? "limit " + t.maxQ : "no limit"}`);
    }
  }
  function minute(text) { S.minutes.push({ t: hhmm(S.min), text: cap(text) }); }

  /* ---------- your move ---------- */
  let gate = null, nextGate = null;
  function waitMove() {
    return new Promise(res => { gate = res; S.open = true; preselect(); render(); });
  }
  function submit(mv) {
    if (!gate || S.busy || !S.open) return;
    if (!legal(mv)) return;
    const g = gate;
    gate = null; S.open = false;
    G.sfx("key");
    render();
    g(mv);
  }
  function waitNext(label) { S.nextLabel = label; return new Promise(res => { nextGate = res; render(); }); }
  function goNext() { if (!nextGate) return; const g = nextGate; nextGate = null; render(); g(); }
  function preselect() {
    const own = counts(H.notes[H.you]);
    let best = null;
    for (let d = 0; d <= 9; d++) {
      if (!canBid(d)) continue;
      if (best == null || own[d] > own[best] || (own[d] === own[best] && minQ(d) <= minQ(best))) best = d;
    }
    U.d = best;
    U.q = best == null ? 1 : minQ(best);
  }
  function pickDigit(d) {
    if (!S.open || S.busy || !canBid(d)) return;
    U.d = d;
    U.q = Term.clamp(U.q, minQ(d), capQ());
    render();
  }
  function bump(k) {
    if (!S.open || S.busy || U.d == null) return;
    U.q = Term.clamp(U.q + k, minQ(U.d), capQ());
    render();
  }
  function windowSeat() {
    if (!H) return null;
    if (H.idx.includes(2)) return 2;
    const o = H.idx.find(i => i !== 0);
    return o == null ? null : o;
  }

  function askQuant() {
    if (!S.open || S.busy || !H || H.quant) return;
    const v = plainView(H.you);
    const s = H.standing;
    S.chips -= 1; S.fees += 1;
    let html, advice = "raise";
    const bestTxt = v.best ? `${bidTxt(v.best.q, v.best.d)}: ${pc(v.best.p_true)} it's there, and ${pc(v.best.p_call)} that ${nameAt(H.idx[(H.you + 1) % H.P])} calls it` : null;
    if (s) {
      const by = H.idx[s.player];
      const e = expOf(v.marg[s.player][s.d]);
      advice = !v.best || v.callEv > v.best.ev ? "call" : "raise";
      html = `<b>${cap(bidTxt(s.q, s.d))}: ${pc(v.p)} it's there.</b> ${cap(nameAt(by))} is good for about ${e.toFixed(1)} of them. `
        + (bestTxt ? `Best raise by my numbers: ${bestTxt}. ` : "No raise is allowed. ")
        + `I'd ${advice}.`;
    } else {
      html = `<b>You open.</b> Best bid by my numbers: ${bestTxt}.`;
    }
    H.quant = { html, p: v.p, s: s ? { q: s.q, d: s.d } : null, advice, ti: S.ti, hand: H.no };
    S.asks.push(H.quant);
    if (advice === "raise" && v.best) { U.d = v.best.d; U.q = v.best.q; }
    G.chat.say("daisuke", html.replace(/<[^>]+>/g, ""), { thread: "daisuke", quiet: true, delay: 200 });
    G.sfx("cash");
    render();
  }

  async function tableTalk() {
    if (!S.open || S.busy || !H || H.sudden || S.talks.some(x => x.ti === S.ti)) return;
    S.busy = true; render();
    const opts = TALK[S.ti];
    const pick = await G.decide({
      from: "Table talk", meta: `${TABLES[S.ti].name} · ${hhmm(S.min)}`, title: "Say something across the table",
      body: "<p>You get one remark per table, and Philippa minutes every word of it.</p>",
      options: opts.map(o => ({ id: o.id, label: o.label, detail: o.detail })).concat([{ id: "none", label: "Say nothing", detail: "Keep the remark for later." }]),
    });
    S.busy = false;
    const o = opts.find(x => x.id === pick);
    if (o && !G.ended) {
      S.talks.push({ ti: S.ti, hand: S.handNo, id: o.id, note: o.note, label: o.label });
      if (o.eff) S.effects.push({ id: o.id, ti: S.ti, until: S.handNo + 2, p: o.eff });
      const th = TABLES[S.ti].thread;
      G.chat.me(o.me, { thread: th });
      if (o.reply) G.chat.say(o.id, o.reply, { thread: th, mood: o.mood || undefined, delay: 700 });
      minute(o.minute);
    }
    render();
  }

  async function lookWindow() {
    if (!S.open || S.busy || !H || S.peek) return;
    const i = windowSeat();
    if (i == null) return;
    const s = S.seats[i];
    S.busy = true; render();
    const pick = await G.decide({
      from: "The window", meta: `${TABLES[S.ti].name} · ${hhmm(S.min)}`, title: `The window behind ${s.first}`,
      body: `<p>It's dark outside and the room is bright. ${s.first} has ${HIS[s.id]} back to the window, and the glass shows ${HIS[s.id]} banknote, back to front.</p><p>If you lean back a little, you can read it.</p>`,
      options: [{ id: "look", label: "Lean back and read it", detail: "Nobody is looking at the window." }, { id: "no", label: "Sit up straight" }],
    });
    S.busy = false;
    if (pick === "look" && !G.ended) {
      S.peek = { ti: S.ti, hand: H.no, idx: i, who: s.first, ser: serial(s) };
      G.sfx("thud");
    }
    render();
  }

  /* ---------- chat helpers ---------- */
  function line(id, kind, b) {
    const pool = (VOICE[id] && VOICE[id][kind]) || [];
    if (!pool.length) return null;
    let t = rp(rTalk, pool);
    if (b) t = t.split("{b}").join(bidTxt(b.q, b.d));
    return cap(t);
  }
  function tsay(id, text, o = {}) {
    if (!text || G.ended) return;
    G.chat.say(id, text, Object.assign({ thread: TABLES[S.ti].thread, delay: 350 }, o));
  }

  /* ---------- a hand ---------- */
  async function playHand(idx, opener, sudden) {
    H = newHand(idx, sudden ? [] : S.past, opener, sudden);
    H.no = ++S.handSeq;
    S.seats.forEach(s => { s.said = ""; });
    const t = TABLES[S.ti];
    minute(`${sudden ? "Sudden death" : "Hand " + S.handNo}. ${cap(formalAt(H.idx[opener]))} to open.`);
    if (H.idx.some(i => S.seats[i].fixed)) minute("Ms Crane retains her lucky $2 bill.");
    G.setClock(sudden ? `Table ${S.ti + 1}, sudden death` : `Table ${S.ti + 1}, hand ${S.handNo}`);
    render();
    await G.sleep(450);
    for (let guard = 0; guard < 400; guard++) {
      if (S.over) return null;
      const pos = H.turn, i = H.idx[pos], seat = S.seats[i];
      let mv;
      if (isYou(i)) {
        mv = await waitMove();
        if (S.over || G.ended) return null;
      } else {
        H.think = pos; render();
        await G.sleep(THINK[seat.id] || 700);
        if (S.over || G.ended) return null;
        mv = botMove(seat, pos);
        H.think = null;
      }
      if (mv.type === "call") return await showdown(pos);
      addBid(pos, mv);
      const bt = bidTxt(mv.q, mv.d);
      seat.said = `Bid ${bt}`;
      minute(`${formalAt(i)}: ${bt}${seat.id === "yvonne" ? ", without comment" : ""}.`);
      if (seat.sevens) S.sevens.bids++;
      if (isYou(i)) {
        noteBelief(mv.q, mv.d);
      } else if (rTalk.next() < 0.22) tsay(seat.id, line(seat.id, "bid", mv));
      H.turn = (pos + 1) % H.P;
      S.min += rTalk.next() < 0.5 ? 1 : 0;
      render();
    }
    throw new Error("runaway hand");
  }
  // What the plain bot, sitting in the next player's chair, made of your bid.
  function noteBelief(q, d) {
    try {
      const nxt = (H.you + 1) % H.P;
      const v = Bot.evaluate(stateFor(nxt), {});
      const e = expOf(v.marg[H.you][d]);
      const held = counts(H.notes[H.you])[d];
      S.beliefs.push({ ti: S.ti, viewer: S.seats[H.idx[nxt]].first, viewerId: S.seats[H.idx[nxt]].id, q, d, exp: e, held, no: H.no, called: false });
    } catch (e) { console.error(e); }
  }

  async function showdown(callerPos) {
    const s = H.standing;
    const ci = H.idx[callerPos], bi = H.idx[s.player];
    const caller = S.seats[ci], bidder = S.seats[bi];
    caller.said = "Called";
    minute(`${formalAt(ci)} calls.`);
    // Daisuke narrates from the caller's chair: the plain bot's P(true)
    let kp = null;
    try { kp = plainView(callerPos).p; } catch (e) { console.error(e); }
    if (isYou(ci)) {
      S.calls++;
      if (bidder.id === "hollis") S.hollis.called++;
    } else tsay(caller.id, line(caller.id, "call"));
    if (kp != null) tsay("daisuke", `${pc(kp)} that's there, from where ${isYou(ci) ? "you sit" : caller.first + " sits"}.`, { delay: 250 });
    if (isYou(ci) && bidder.id === "hollis" && S.hollis.called === 1) {
      G.news("A first-year has called the founder at game night", { flash: true });
      S.prices.you = Math.min(9, S.prices.you + 1);
    }
    // the reveal
    H.reveal = { d: s.d, q: s.q, count: 0, shown: new Set(), result: null };
    render();
    await G.sleep(RM ? 200 : 650);
    for (let k = 0; k < H.P; k++) {
      const pos = (s.player + k) % H.P;
      H.reveal.shown.add(pos);
      H.reveal.count += H.notes[pos].filter(x => x === s.d).length;
      G.sfx("tick");
      render();
      await G.sleep(RM ? 180 : 560);
      if (G.ended) return null;
    }
    const r = settle(callerPos);
    H.reveal.result = r;
    H.done = true;
    const youIn = isYou(r.wi) || isYou(r.li);
    if (youIn) G.sfx(isYou(r.wi) ? "good" : "bad");
    // records
    if (kp != null) {
      S.daisuke.push({ p: kp, holds: r.holds });
      if ((kp < 0.35 && r.holds) || (kp > 0.65 && !r.holds)) {
        tsay("daisuke", rp(rTalk, ["Within error.", `A ${pc(r.holds ? kp : 1 - kp)} event. They happen more than you'd think.`, "The model is fine. The banknotes are wrong."]), { delay: 900 });
      }
    }
    if (isYou(ci) && !r.holds) {
      S.goodCalls++;
      if (kp != null && (!S.bestRead || kp > S.bestRead.p)) S.bestRead = { p: kp, q: s.q, d: s.d, by: bidder.first, ti: S.ti };
    }
    if (bidder.id === "hollis" && isYou(ci) && !r.holds) S.hollis.calledRight++;
    for (const a of S.asks) if (a.hand === H.no && a.ti === S.ti && a.s && a.holds == null) {
      const n = H.notes.reduce((acc, note) => acc + note.filter(x => x === a.s.d).length, 0);
      a.holds = n >= a.s.q;
    }
    const bpos = H.idx.indexOf(1);
    if (S.seats[1] && S.seats[1].sevens && bpos >= 0) { S.sevens.held += counts(H.notes[bpos])[7]; S.sevens.notes++; }
    if (H.idx.some(i => S.seats[i].fixed)) S.hollis.shown++;
    S.shows.push({ ti: S.ti, hand: H.no, label: H.sudden ? "Sudden death" : `Hand ${S.handNo}`, d: s.d, q: s.q, n: r.n,
      rows: H.idx.map(i => ({ name: isYou(i) ? "You" : S.seats[i].first, pre: S.seats[i].pre, suf: S.seats[i].suf, note: S.seats[i].note.slice(), fixed: S.seats[i].fixed })) });
    minute(`Count of ${s.d}s: ${r.n}. ${cap(formalAt(r.wi))} wins ${chipsTxt(r.stake)} from ${formalAt(r.li)}.`);
    S.hist.push(S.chips);
    if (!isYou(r.wi) && rTalk.next() < 0.6) tsay(S.seats[r.wi].id, line(S.seats[r.wi].id, "win"), { delay: 600 });
    if (!isYou(r.li) && rTalk.next() < 0.6) tsay(S.seats[r.li].id, line(S.seats[r.li].id, "lose"), { delay: 600 });
    if (isYou(r.wi) && S.seats[r.li].id !== "you") G.mood(S.seats[r.li].id, "worried");
    if (isYou(r.li) && S.seats[r.wi].id !== "you") G.mood(S.seats[r.wi].id, "smug");
    if (S.seats[r.li].id === "hollis" && isYou(r.wi)) {
      tsay("hollis", "Well. Somebody's on my left.", { mood: "shock", delay: 700 });
      G.chat.say("noor", "YOU CALLED THE FOUNDER. petra is repricing you as we speak", { delay: 1500 });
    }
    render();
    // the window
    if (S.peek && S.peek.ti === S.ti && S.peek.hand === H.no) {
      await G.sleep(900);
      return await caught();
    }
    S.min += 3;
    await waitNext(H.sudden ? "Continue" : S.handNo >= TABLES[S.ti].hands ? "Count the table" : "Next hand");
    return r;
  }

  async function caught() {
    S.over = true;
    G.chat.thread("philippa");
    G.chat.say("philippa", "Could I see you in my office for a moment? Bring your chips.", { delay: 600 });
    minute("The first-year was asked to step out. Minuted.");
    render();
    await G.sleep(1600);
    finish("compliance");
    return null;
  }

  /* ---------- a table ---------- */
  function leaders(list) {
    const top = Math.max(...list.map(i => S.seats[i].net));
    return list.filter(i => S.seats[i].net === top);
  }
  async function playTable(ti) {
    const t = TABLES[ti];
    S.ti = ti; S.handNo = 0; S.effects = []; S.past = [];
    S.seats = t.seats.map(mkSeat);
    H = null;
    buildSeats();
    G.chat.thread(t.thread, { title: t.name, group: true, sub: t.sub, avatar: t.avatar });
    G.chat.open(t.thread);
    G.scene(t.name);
    const goal = [
      "<b>Goal</b> Most chips after six hands. Tobias can call your bids; you can call Noor's.",
      "<b>Goal</b> Most chips after seven hands. Roz can call your bids; you can call Bex's.",
      "<b>Goal</b> Most chips after eight hands. Horace can call your bids; only you can call Hollis.",
    ][ti];
    G.objective(goal);
    render();
    await tableIntro(ti);
    let opener = ri(rDeal, 0, t.seats.length - 1);
    S.opener = opener;
    for (let k = 1; k <= t.hands; k++) {
      S.handNo = k;
      render();
      if (ti === 2 && (k === 1 || k === 5)) {
        await rupertOffer(k === 1 ? 1 : 2);
        if (S.sold) return rupertPlays(k, opener);
      }
      beforeHand(ti, k);
      const res = await playHand([0, 1, 2, 3], opener, false);
      if (S.over || !res) return null;
      opener = res.l;
      S.opener = opener;
      S.min += 1;
    }
    // ties at the top go to sudden death
    let tied = leaders([0, 1, 2, 3]);
    S.sudN = 0;
    while (tied.length > 1) {
      S.sudN++;
      if (!tied.includes(0)) {
        const res = simHand(tied, [], ri(rDeal, 0, tied.length - 1), true);
        tied = [res.wi];
        break;
      }
      const names = tied.map(i => (i === 0 ? "you" : S.seats[i].first));
      const who = names.length === 2 ? names.join(" and ") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
      G.news(`Sudden death at the ${t.short} table: ${who}, one hand`, { flash: true });
      tsay("philippa", `Tied at ${sgn(S.seats[tied[0]].net)}. Sudden death between ${who}: one hand, winner takes the table. Minuted.`, { delay: 300 });
      const op = ri(rDeal, 0, tied.length - 1);
      const res = await playHand(tied, op, true);
      if (S.over || !res) return null;
      tied = [res.wi];
    }
    return tied[0];
  }
  async function tableIntro(ti) {
    const t = TABLES[ti];
    if (ti === 0) {
      tsay("petra", `Position limits for the first-years' table: ${t.limitTxt}. A breach goes to the risk committee, which tonight is me.`);
      tsay("philippa", "I'll be taking minutes. Please bid in full sentences.");
      tsay("tobias", "The expected count of any digit at a four-player table is 3.2. I'll be bidding around that.");
      tsay("ollie", "Sorry in advance.");
    } else if (ti === 1) {
      tsay("petra", `Traders' table: ${t.limitTxt}. Two chips a hand.`);
      tsay("roz", "I've won this table four years running. I remember every showdown, so don't show me anything.");
      tsay("dario", "I don't call. Calling is selling volatility.");
      tsay("bex", "I don't read bids. I read people. You're an open book.");
      tsay("philippa", "Minutes resume. Hand one of seven.");
    } else {
      tsay("philippa", "Partners' table. The founder retains her lucky $2 bill, as is customary. Ms Strachan has declined to comment, as is customary.");
      tsay("hollis", "Eleven years, and nobody on my left has ever called me. Welcome to my left, darling.", { mood: "smile" });
      tsay("horace", "Sevens.");
    }
    await G.sleep(1200);
  }
  function beforeHand(ti, k) {
    const msg = NOOR[ti + ":" + k];
    if (msg) G.chat.say("noor", msg);
    if (ti === 2 && !S.hollis.hint && (S.hollis.shown >= 2 || k === 5)) {
      S.hollis.hint = true;
      G.chat.say("noor", S.hollis.shown >= 2 ? "wait. look at the minutes. hollis's note. it's the same serial every hand"
        : "has anyone seen hollis change her note? that $2 bill has been in front of her all night");
    }
  }

  /* ---------- the office book ---------- */
  async function bookMemo(ti) {
    const price = PRICE[ti];
    S.prices.you = price;
    render();
    const room = LONG_MAX - S.long;
    if (room > 0) {
      const sizes = [...new Set([room, 2, 1])].filter(n => n > 0 && n <= room).sort((a, b) => b - a);
      const opts = sizes.map(n => ({ id: "b" + n, label: `Buy ${n} on yourself for ${chipsTxt(n * price)}`, detail: `${n === 1 ? "It pays" : "They pay"} ${n * PAY} chips if you win the night.` }));
      opts.push({ id: "none", label: ti === 0 ? "Don't bet on yourself" : "Don't buy more", detail: ti === 0 ? "Petra makes a note of that too." : `You hold ${S.long}.` });
      const body = [
        `<p>The book is open. A contract pays ${PAY} chips if its name wins the night.</p><p>You to win the night: <b>${price} chip</b> a contract. Hollis Crane: ${SHORT_PRICE}, as every year. Position limit: ${LONG_MAX} contracts on yourself.</p><p>You have ${START} chips. Chips are worth nothing, and everyone will act as if they were worth everything.</p>`,
        `<p>You won the first-years' table, and the book has noticed. You to win the night: <b>${price} chips</b> a contract.</p><p>You hold ${S.long}. Position limit: ${LONG_MAX}.</p>`,
        `<p>A first-year at the partners' table. You to win the night: <b>${price} chips</b> a contract. Hollis Crane: ${SHORT_PRICE}.</p><p>You hold ${S.long}. Position limit: ${LONG_MAX}.</p>`,
      ][ti];
      const pick = await G.decide({ from: "Petra Rourke", mood: "neutral", meta: `Head of risk · ${hhmm(S.min)}`,
        title: ["The office book", "The office book reprices you", "The office book, before the final"][ti], body, options: opts });
      if (pick && pick[0] === "b") {
        const n = Number(pick.slice(1));
        S.long += n; S.longPaid += n * price; S.chips -= n * price;
        S.buys.push({ n, price, ti });
        G.chat.say("petra", `Filled: ${n} at ${price}. You hold ${S.long}. I'll be watching the position.`, { delay: 500 });
        G.sfx("cash");
      }
    }
    if (ti === 2) {
      const pick = await G.decide({ from: "Petra Rourke", mood: "neutral", meta: `Head of risk · ${hhmm(S.min)}`, title: "Selling the founder",
        body: `<p>You may sell up to ${SHORT_N} contracts on Hollis Crane winning the night, at ${SHORT_PRICE} chips each: ${SHORT_N * SHORT_PRICE} chips now, and you owe ${PAY} a contract if she wins.</p><p>She has won eleven years running. Selling her is allowed. Petra would like you to know that it is also noted.</p>`,
        options: [{ id: "no", label: "Don't bet against the founder" }, { id: "sell", label: `Sell ${SHORT_N} Hollis contracts for ${SHORT_N * SHORT_PRICE} chips`, detail: `You owe ${SHORT_N * PAY} if she wins the night.` }] });
      if (pick === "sell") {
        S.short = SHORT_N; S.shortCash = SHORT_N * SHORT_PRICE; S.chips += S.shortCash;
        G.chat.say("petra", "Filled. You are short the founder. I've written it in pen.", { delay: 500 });
        G.sfx("cash");
      }
    }
    S.hist.push(S.chips);
    render();
  }

  /* ---------- Rupert ---------- */
  async function rupertOffer(n) {
    const net = S.seats[0].net;
    const price = n === 1 ? 22 : Term.clamp(22 + net, 8, 36);
    G.chat.thread("rupert");
    G.chat.say("rupert", n === 1 ? "Seventh in seniority, three partner seats. You can see my problem." : "Halfway. My offer has moved with your chips.", { delay: 400 });
    const pick = await G.decide({ from: "Rupert Hartigan", mood: "smile", meta: `Partner, seventh in seniority · ${hhmm(S.min)}`,
      title: n === 1 ? "An offer for your seat" : price > 22 ? "Rupert raises his offer" : "Rupert's revised offer",
      body: n === 1
        ? `<p>Rupert would like your seat at the partners' table. He offers <b>${price} chips</b>, paid now. He would play the rest of the night in your chair.</p><p>Petra confirms that contracts on you would settle at zero: Rupert is not you, whatever he told the room.</p>`
        : `<p>Four hands in, you're ${sgn(net)} at the table. Rupert now offers <b>${price} chips</b> for the seat, paid now.</p><p>Contracts on you would settle at zero.</p>`,
      options: [{ id: "keep", label: "Keep the seat" }, { id: "sell", label: `Sell the seat for ${price} chips`, detail: S.long ? `Your ${S.long} contracts on yourself would pay nothing.` : "Rupert plays your chair from here." }] });
    if (pick === "sell") {
      S.sold = { price, n, hand: S.handNo, net };
      S.chips += price;
      G.sfx("cash");
      G.chat.say("rupert", "Splendid. Do keep the chair warm. Actually, don't.", { delay: 400 });
      minute(`The first-year sold the seat to Mr Hartigan for ${chipsTxt(price)}. Minuted with some surprise.`);
    }
  }
  // After a sale Rupert plays your chair, instantly. He sits on the founder's left and never calls her.
  function rupertPlays(fromHand, opener) {
    const keepNet = S.seats[0].net;
    S.seats[0] = Object.assign(mkSeat("rupert"), { net: keepNet });
    buildSeats();
    for (let k = fromHand; k <= TABLES[2].hands; k++) {
      S.handNo = k;
      const r = simHand([0, 1, 2, 3], S.past, opener, false);
      opener = r.l;
      S.min += 4;
    }
    let tied = leaders([0, 1, 2, 3]);
    while (tied.length > 1) {
      const res = simHand(tied, [], ri(rDeal, 0, tied.length - 1), true);
      tied = [res.wi];
    }
    S.rupertNet = S.seats[0].net;
    return tied[0];
  }

  /* ---------- between tables ---------- */
  async function between(next) {
    S.min += 10;
    H = null;
    render();
    if (next === 1) {
      G.news("Office book: the first-years' table winner reprices to 2 to win the night");
      G.chat.say("noor", "ok you knocked me out. fine. FINE. i'm at the bar");
      await G.interlude({ kicker: hhmm(S.min), title: "The traders' table",
        body: "<p>You won the first-years' table. Noor has gone to the bar, where she says she will be your analyst.</p><p>The traders play seven hands for 2 chips a hand, no bid above eight. Roz Kincaid has won this table four years running and remembers every showdown. Dario Fenucci doesn't call. Bex Carver doesn't read bids, only faces.</p>",
        ok: "Sit down" });
    } else {
      G.news("Office book: the first-year makes the partners' table. Hollis Crane unchanged at 6");
      await G.interlude({ kicker: hhmm(S.min), title: "The partners' table",
        body: "<p>Three partners and a first-year. Eight hands, 3 chips a hand, and no position limits: Petra says partners are their own risk committee.</p><p>By tradition the most junior player sits on the founder's left, and only the next player can call a bid. Hollis Crane has won eleven years running. In eleven years, no first-year on her left has called her.</p>",
        ok: "Take the seat" });
    }
    await bookMemo(next);
  }

  /* ---------- endings ---------- */
  const ENDS = {
    champion: { title: "Champion", tone: "good" },
    career: { title: "Career-limiting", tone: "bad" },
    sold: { title: "Sold your seat", tone: "good" },
    final: { title: "Runner-up", tone: "bad" },
    traders: { title: "Middle office", tone: "bad" },
    early: { title: "Early night", tone: "bad" },
    compliance: { title: "See me", tone: "bad" },
  };
  function verdict(kind, c) {
    const hc = S.hollis.called;
    switch (kind) {
      case "champion":
        return `You won the night with ${chipsTxt(S.chips)}. Hollis Crane shook your hand, put her $2 bill back in her wallet, and said it had been lucky for eleven years and would be lucky again next year.${hc ? ` The minutes record that you called the founder ${hc === 1 ? "once" : hc + " times"}.` : ""} The Drumlin Cup turns out to be an ice bucket. It's on your desk now.`;
      case "career":
        return `You won the night, and you were short the founder in the office book. At the afterparty Petra read the book out, as she does every year: the first-year sold Hollis at ${SHORT_PRICE}, then sat on her left and${hc ? " called her" : " beat her"}. Your short paid ${chipsTxt(S.shortCash)}. Hollis laughed louder than anyone. On Monday you were moved to the disaster-recovery site, which has a very good generator.`;
      case "sold":
        return `You sold your seat to Rupert Hartigan for ${chipsTxt(S.sold.price)} and watched the rest from the bar. ${c.winnerTxt}`;
      case "final":
        return `You made the partners' table and lost it to ${c.winnerName}.${c.winnerId === "hollis" ? " Hollis Crane won game night for the twelfth year running, and thanked the lucky $2 bill in her speech." : " Hollis Crane's streak ended at eleven, and not by your hand. She was very gracious to " + c.winnerName + " in public."} You finish the night with ${chipsTxt(S.chips)}.`;
      case "traders":
        return `You won the first-years' table and lost the traders' table to ${c.winnerName}. ${c.winnerId === "roz" ? "That's five years running for Roz. She says she'll remember your showdowns next year." : "Roz was more upset about that than you were."} The partners played on without you.`;
      case "early":
        return `You lost the first-years' table to ${c.winnerName}, and your game night ended at ${hhmm(S.min)}, at the bar.${c.winnerId === "noor" ? " Noor bought the first round, with your chips." : " Noor, also out, bought you a drink and explained what you'd done wrong."}`;
      case "compliance":
        return `Philippa Grout had been sitting by the window all night. The glass that showed you ${S.peek.who}'s banknote showed her your face reading it. You spent the rest of game night in her office, initialling the minutes of your own hand. Petra voided your book positions and kept the chips for the Christmas party.`;
    }
    return "";
  }
  const LESSON = {
    champion: "<p>Bids are information, and so is a banknote that never changes. The bot reads every bid and allows for players who read bids too, but it treats every deal as fresh: the founder's note was the same every hand, so once you'd seen it you knew a quarter of the digits on the table, and her bids told you nothing you didn't know. A bot that maximises expected chips under its model is still beatable by anyone who knows something the model doesn't.</p>",
    career: "<p>Bids are information, and so is a banknote that never changes. Once you'd seen the founder's note, she was nowhere near the 60% favourite the book priced her at, so selling her was a good trade. It was also a public one. A bot that maximises expected chips is beatable by anyone who knows something its model doesn't; a firm's founder is beatable too, at a price that isn't in chips.</p>",
    sold: "<p>Rupert's price turned an uncertain prize into chips now, and it moved with your chips at the table. Whether selling was right depends on what the seat was worth to you. Against three partners who are all my bot, maximising expected chips, the seat on the founder's left is worth whatever you know that the bot doesn't: what the bids said, and what the founder's note kept saying. Rupert knew nothing, and never called her.</p>",
    final: "<p>The partners were the plain bot, give or take a habit. Every bid tells you something, unless it comes from someone who bids one thing. Horace's sevens said nothing about his note, but the other two partners read them as if they did. And the founder's note was in the minutes after every showdown, unchanged: a bot that only maximises expected chips under its model can't see that, but you can.</p>",
    traders: "<p>Only the next player can call a bid, so at any table two people matter most: the one who can call you, and the one you can call. At the traders' table that was Roz, who learns from showdowns, and Bex, who bluffs at random. Bid what you hold into a player who remembers, and call the player who bluffs. Each of them was my bot maximising expected chips with a habit added, and a habit is something you can play against.</p>",
    early: "<p>At the first-years' table nobody read the bids: everyone played their own banknote and bluffed at random. That makes a bid weak information, and the plain odds matter most: at four players any digit turns up 3.2 times on average. Tobias, next after you, calls on arithmetic alone, so a bid far above what you hold gets called. The bot is beatable, but mostly by reading the bids better than it does, and that starts at the tables where the bids say something.</p>",
    compliance: "<p>The reflection showed you one banknote out of four, and it was worth less than it felt. You already know your own note, and the bids tell you a lot about the rest, legally. Most of my bot's edge comes from exactly that: reading the bids. It is beatable without a window, too: it maximises expected chips under its model, and whatever the model leaves out, like a founder whose note never changes, is an edge you can take in plain sight.</p>",
  };
  const FACTS = `<p>Bond traders really did play liar's poker with the serial numbers on dollar bills, and a 1989 book about a bond-trading firm took its name from the game. Drumlin Trading, its game night and everyone in it are invented.</p>
<p>Every opponent tonight was the same program: my bid-or-bluff bot, running in your browser. Hollis and Yvonne were the plain bot; Hollis just never changed her banknote. Horace was the plain bot made to bid only sevens. Roz learned from showdowns but didn't read the bidding. Tobias, Ollie, Noor, Dario and Bex neither learned nor read the bidding, and mixed in near-best moves at random, Noor and Bex most of all. Dario put a high value on the next player raising, so he rarely called; Ollie put a negative one on it, so he called a lot. Daisuke's numbers were the plain bot's own beliefs.</p>
<p>In my pre-registered test over 2,000 seeds, the plain bot alone at a table of three simple probability players made +6.14 chips per 10-round match (+4.88 alone among four). Most of that edge came from reading the bids: without it the bot made 2.15 chips per match less against probability players. It has known weaknesses. In self-play it under-believes other bots' bids: the bids it faced got a probability of 37% to 45% on average, when about 63% were true. And in a tiny two-player version of the game its bids give its hand away to an exact best response, at 0.96 chips per round.</p>`;

  function recap(kind, c) {
    const items = [];
    for (const r of S.tables) {
      const tname = TABLES[r.ti].name;
      if (r.sold) items.push(`${tname}: you sold the seat to Rupert ${S.sold.n === 1 ? "before the first hand" : "after four hands, at " + sgn(S.sold.net)}. Rupert finished the table on ${sgn(S.rupertNet)} and ${r.winnerId === "rupert" ? "won it" : r.winner + " won it"}.`);
      else items.push(`${tname}: ${r.won ? "you won it" : r.winner + " won it"}${r.sudden ? " in sudden death" : ""}. You finished on ${sgn(r.net)}.`);
    }
    if (kind === "compliance") {
      items.push(`At the ${TABLES[S.peek.ti].short} table, ${S.handNo === 1 ? "in the first hand" : "in hand " + S.handNo}, you read ${S.peek.who}'s banknote in the window: ${S.peek.ser.split(" ").join("\u00a0")}. Philippa read your face in the same glass.`);
      const nt = S.seats[0].net;
      items.push(`You were ${nt > 0 ? "up " + chipsTxt(nt) : nt < 0 ? "down " + chipsTxt(-nt) : "level"} at that table when she asked to see you.`);
    }
    if (S.buys.length) {
      const buys = S.buys.map(b => `${b.n} at ${b.price}`).join(", then ");
      const paid = c.longPay ? `They paid ${c.longPay} chips.` : kind === "compliance" ? "Petra voided them." : "They paid nothing.";
      items.push(`You bought contracts on yourself: ${buys}. ${paid}`);
    } else items.push("You never bet on yourself in the office book.");
    if (S.short) items.push(`You sold ${S.short} contracts on the founder for ${S.shortCash} chips. ${kind === "compliance" ? "Petra voided the trade." : c.shortOwe ? `She won, so you paid out ${c.shortOwe}.` : "She didn't win, so you kept them."}`);
    if (S.asks.length) {
      const known = S.asks.filter(a => a.s && a.holds != null);
      const there = known.filter(a => a.holds).length;
      const avg = known.length ? known.reduce((a, x) => a + x.p, 0) / known.length : null;
      const said = !known.length ? ""
        : known.length === 1 ? ` He gave the bid ${pc(avg)}, and it ${there ? "was" : "wasn't"} there.`
          : ` He gave the bids you asked about ${pc(avg)} on average; ${there} of ${known.length} were there.`;
      items.push(`You asked Daisuke ${S.asks.length === 1 ? "once" : S.asks.length + " times"}, for ${chipsTxt(S.asks.length)}.${said}`);
    }
    if (S.daisuke.length >= 3) {
      const avg = S.daisuke.reduce((a, x) => a + x.p, 0) / S.daisuke.length;
      const tr = S.daisuke.filter(x => x.holds).length / S.daisuke.length;
      items.push(`Daisuke called out a number on ${S.daisuke.length} calls tonight. He gave those bids ${pc(avg)} on average; ${pc(tr)} of them were there.`);
    }
    for (const t of S.talks) items.push(`At the ${TABLES[t.ti].short} table you chose to ${t.label.charAt(0).toLowerCase() + t.label.slice(1)}. ${t.note}${TALK[t.ti].find(o => o.id === t.id).eff ? ", for three hands" : ""}.`);
    if (S.ti === 2 && S.sevens.bids) {
      items.push(`Horace bid sevens ${S.sevens.bids === 1 ? "once" : S.sevens.bids + " times"}.${S.sevens.notes ? ` In the ${S.sevens.notes === 1 ? "showdown" : S.sevens.notes + " showdowns"} you saw, his note held ${(S.sevens.held / S.sevens.notes).toFixed(1)} sevens on average, against 0.8 for any random note. His bids never depended on it.` : ""}`);
    }
    if (S.ti === 2) {
      const ser = [S.hollis.pre, S.hollis.note.slice(0, 4).join(""), S.hollis.note.slice(4).join(""), S.hollis.suf].join("\u00a0");
      const hc = S.hollis.called, hr = S.hollis.calledRight;
      const calls = !hc ? (S.sold ? "" : " You never called her.")
        : hc === 1 ? (hr ? " You called her once, and she was bluffing." : " You called her once, and her bid was there.")
          : ` You called her ${hc} times; ${hr === 0 ? "none" : hr} of those bids ${hr === 1 ? "was a bluff" : "were bluffs"}.`;
      items.push(`Hollis held the same banknote every hand: ${ser}, with ${qw(counts(S.hollis.note)[2])} 2s.${calls}`);
    }
    const b = pickBelief();
    if (b) items.push(b);
    if (S.bestRead) items.push(`Your best read: you called ${S.bestRead.by}'s ${bidTxt(S.bestRead.q, S.bestRead.d)} when the plain bot, in your chair, gave it ${pc(S.bestRead.p)}. It wasn't there.`);
    return "<ul>" + items.map(x => `<li>${x}</li>`).join("") + "</ul>";
  }
  // The bid where the plain bot, reading from the next player's chair, was furthest from your note.
  function pickBelief() {
    if (!S.beliefs.length) return null;
    let best = null;
    for (const b of S.beliefs) { const gap = b.exp - b.held; if (!best || gap > best.exp - best.held) best = b; }
    if (!best || best.exp - best.held < 0.6) return null;
    const t = TABLES[best.ti];
    const chair = best.ti === 2 ? `${best.viewer}'s model` : `my bot, reading from ${best.viewer}'s chair,`;
    return `When you bid ${bidTxt(best.q, best.d)} at the ${t.short} table, ${chair} put you on ${best.exp.toFixed(1)} of them. You held ${best.held === 0 ? "none" : qw(best.held)}.`;
  }
  function slipChart() {
    if (S.hist.length < 3) return null;
    const lo = Math.min(...S.hist, START) - 2, hi = Math.max(...S.hist, START) + 2;
    const c = Term.spark(null, { len: S.hist.length, h: 70, min: lo, max: hi, base: START, label: "Your chips through the night" });
    c.set(S.hist);
    return h("div", { class: "gn-slipchart" }, h("p", { text: `Your chips through the night: ${START} at the door, ${S.chips} at the end` }), c.el);
  }

  function finish(kind, c = {}) {
    if (G.ended || S.finished) return;
    S.finished = true; S.over = true;
    // settle the book
    if (kind === "compliance") {
      if (S.short) S.chips -= S.shortCash;
    } else if (kind === "champion" || kind === "career") {
      S.chips += POT;
      c.longPay = S.long * PAY;
      S.chips += c.longPay;
    } else if (S.short && c.winnerId === "hollis") {
      c.shortOwe = S.short * PAY;
      S.chips -= c.shortOwe;
    }
    S.hist.push(S.chips);
    S.open = false; gate = null; nextGate = null;
    render();
    const e = ENDS[kind];
    const sections = [
      { title: "How your run went", html: recap(kind, c) },
      { title: "What really happened", html: FACTS },
      { title: "The lesson", html: LESSON[kind] },
    ];
    G.end({
      ending: kind, title: e.title, tone: e.tone, verdict: verdict(kind, c), score: S.chips,
      stats: [
        { label: "Showdowns won", value: `${S.won} of ${S.won + S.lost}` },
        { label: "Bluffs called", value: String(S.goodCalls) },
        { label: "Your best read", value: S.bestRead ? `${cap(bidTxt(S.bestRead.q, S.bestRead.d))} at ${pc(S.bestRead.p)}` : "None" },
        { label: "Chips", value: String(S.chips) },
      ],
      extra: slipChart(),
      sections,
      links: [
        { href: "https://github.com/RasmusCodes/serial-bluff-bot", label: "My bid-or-bluff bot" },
        { href: "../../projects/poker-mind-reader/", label: "My poker opponent model" },
      ],
      delay: 1600,
    });
  }

  function tableResult(ti, w) {
    const me = S.seats[0];
    const winner = S.seats[w];
    const r = { ti, won: w === 0 && !S.sold, net: me.net, winner: w === 0 && !S.sold ? "you" : winner.first, winnerId: winner.id, sudden: S.sudN > 0, sold: !!S.sold };
    S.tables.push(r);
    render();
    return r;
  }

  /* ---------- test hook (the playtest driver) ---------- */
  function policy(kind) {
    const st = stateFor(H.you);
    if (kind === "bad") {
      if (H.standing) return { type: "call" };
      const own = counts(H.notes[H.you]);
      let d = 0;
      for (let x = 0; x <= 9; x++) if (own[x] < own[d]) d = x;
      return { type: "bid", q: Math.min(capQ(), 5), d };
    }
    if (kind === "informed" && S.ti === 2 && S.hollis.shown > 0) return informed();
    const prm = kind === "noread" ? { learn: false, read: false, readers: false } : {};
    const a = Bot.decide(st, () => 0.5, prm);
    if (legal(a)) return a;
    const ev = Bot.evaluate(st, prm);
    let best = null;
    for (const c of ev.cands) if (legal(c) && (!best || c.ev > best.ev)) best = c;
    return !best || best.type === "call" ? { type: "call" } : { type: "bid", q: best.q, d: best.d };
  }
  // A player who has seen the founder's note: the plain bot's beliefs about everyone else, and her exact digits.
  function informed() {
    const ev = Bot.evaluate(stateFor(H.you), {});
    const own = counts(H.notes[H.you]);
    const hp = H.idx.indexOf(3);
    const hk = hp >= 0 ? counts(S.hollis.note) : new Array(10).fill(0);
    const conv = (a, b) => { const o = new Array(a.length + b.length - 1).fill(0); for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) o[i + j] += a[i] * b[j]; return o; };
    const pAtLeast = (q, d) => {
      const need = q - own[d] - hk[d];
      if (need <= 0) return 1;
      let dist = [1];
      for (let j = 0; j < H.P; j++) if (j !== H.you && j !== hp) dist = conv(dist, ev.marg[j][d]);
      let p = 0;
      for (let k = need; k < dist.length; k++) p += dist[k];
      return p;
    };
    let best = null;
    for (const c of ev.cands) {
      if (!legal(c)) continue;
      const e = c.type === "call" ? 1 - 2 * pAtLeast(H.standing.q, H.standing.d) : c.p_call * (2 * pAtLeast(c.q, c.d) - 1);
      if (!best || e > best.e) best = { c, e };
    }
    if (!best) return { type: "call" };
    return best.c.type === "call" ? { type: "call" } : { type: "bid", q: best.c.q, d: best.c.d };
  }
  // The whole night without the desk, for finding seeds: same streams, same order, same functions.
  function simNight(seed, kind, opt = {}) {
    const keep = { S, H, rDeal, rBot, rTalk };
    const out = { seed, tables: [] };
    const pick = () => (typeof kind === "function" ? kind(S, H) : kind);
    function playSync(idx, opener, sudden) {
      H = newHand(idx, sudden ? [] : S.past, opener, sudden);
      for (let g = 0; g < 400; g++) {
        const pos = H.turn, i = H.idx[pos], seat = S.seats[i];
        const mv = isYou(i) ? policy(pick()) : botMove(seat, pos);
        if (mv.type === "call") {
          const r = settle(pos);
          if (H.idx.some(x => S.seats[x].fixed)) S.hollis.shown++;
          return r;
        }
        addBid(pos, mv);
        H.turn = (pos + 1) % H.P;
      }
      throw new Error("runaway");
    }
    try {
      streams(Term.rng(seed >>> 0).next);
      S = fresh(opt.twos);
      for (let ti = (opt.from || 0); ti < 3; ti++) {
        S.ti = ti; S.handNo = 0; S.effects = []; S.past = [];
        S.seats = TABLES[ti].seats.map(mkSeat);
        let opener = ri(rDeal, 0, 3);
        for (let k = 1; k <= TABLES[ti].hands; k++) { S.handNo = k; opener = playSync([0, 1, 2, 3], opener, false).l; }
        let tied = leaders([0, 1, 2, 3]);
        while (tied.length > 1) {
          if (!tied.includes(0)) { tied = [simHand(tied, [], ri(rDeal, 0, tied.length - 1), true).wi]; break; }
          const op = ri(rDeal, 0, tied.length - 1);
          tied = [playSync(tied, op, true).wi];
        }
        out.tables.push([ti, S.seats[tied[0]].id, S.seats[0].net]);
        if (tied[0] !== 0) break;
      }
      out.chips = S.chips;
      out.note = S.hollis.note.join("");
    } finally {
      S = keep.S; H = keep.H; rDeal = keep.rDeal; rBot = keep.rBot; rTalk = keep.rTalk;
    }
    return out;
  }
  G._gn = {
    simNight,
    S: () => S, H: () => H,
    auto(kind) {
      if (G.ended || S.over) return null;
      if (nextGate) return D.nextK;
      if (!gate || !S.open || S.busy || !H) return null;
      const k = typeof kind === "function" ? kind(S, H) : kind;
      const mv = policy(k);
      if (mv.type === "call") return D.callK;
      U.d = mv.d; U.q = mv.q;
      render();
      return D.bidK;
    },
    mine: () => !!(gate && S.open && !S.busy && !G.ended),
    at: (ti, hand) => S.ti === ti && S.handNo === hand,
  };

  /* ---------- go ---------- */
  buildDesk();
  buildSide();
  render();
  (async function main() {
    await G.intro();
    G.tutorial?.([
      { el: ".tm-modal .tm-opts", act: true, text: "Memos are decisions. Pick one." },
      { el: () => (H && !S.sold && D.seat ? D.seat[0].bill : null), text: "Your banknote. Nobody else can see it." },
      { el: () => D.digits, act: true, click: ".gn-dig", wait: 90000, text: "Guess how many of one digit are on all the notes together. Pick a digit." },
      { el: () => D.act, area: () => [D.digits, D.qty], act: true, click: ".gn-bid, .gn-call", wait: 90000, text: "Set how many, then Bid. Or Call the last bid if you think it's too high." },
    ]);
    G.chat.thread("noor");
    G.chat.thread("petra");
    G.chat.thread("daisuke");
    G.scene("Game night");
    G.setClock("Doors open");
    G.news("Drumlin game night: Hollis Crane goes for a twelfth straight title");
    G.news(`Office book opens: Hollis Crane to win the night at ${SHORT_PRICE}, any first-year at ${PRICE[0]}`);
    G.chat.say("noor", "we're at the same table. nothing personal. i'm going to destroy you", { delay: 900 });
    G.chat.say("daisuke", "If you want the odds on anything tonight, ask me. A chip a question. The numbers are very good.", { delay: 1400, quiet: true });
    await bookMemo(0);
    S.min = 19 * 60 + 30;

    let w = await playTable(0);
    if (S.over) return;
    tableResult(0, w);
    if (w !== 0) return finish("early", { winnerName: S.seats[w].first, winnerId: S.seats[w].id });
    G.news("Office book: the first-year wins the first-years' table", { flash: true });
    await between(1);

    w = await playTable(1);
    if (S.over) return;
    tableResult(1, w);
    if (w !== 0) return finish("traders", { winnerName: S.seats[w].first, winnerId: S.seats[w].id });
    G.news("The first-year wins the traders' table and joins the partners", { flash: true });
    await between(2);

    w = await playTable(2);
    if (S.over) return;
    const r = tableResult(2, w);
    const wid = S.seats[w].id;
    if (S.sold) {
      const winnerTxt = wid === "hollis" ? "Rupert sat on the founder's left for the rest of the table and didn't call her once. Hollis Crane won game night for the twelfth year running."
        : wid === "rupert" ? "Rupert won the night in your chair, and thanked the room for its confidence in him."
          : `${CAST[wid].name} won the night. Rupert said he'd been building a position in ${HIS[wid] === "her" ? "her" : "him"} all along.`;
      return finish("sold", { winnerName: r.winner, winnerId: wid, winnerTxt });
    }
    if (w === 0) {
      G.news("Founder's streak ends at eleven: a first-year wins Drumlin game night", { flash: true });
      return finish(S.short ? "career" : "champion", { winnerId: "you" });
    }
    return finish("final", { winnerName: CAST[wid].name.split(" ")[0], winnerId: wid });
  })().catch(e => { console.error(e); });
})();

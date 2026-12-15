/* The Desk. Ten days of a summer internship on the options market-making desk at Kittiwake Trading (invented):
   one scene, one skill and one character who tests you each day, then the offer committee on the last Friday.
   Every person, firm and stock in the game is made up.

   Sources for "What really happened":
   - The builder brief: market makers earn the spread and hedge their inventory; put-call parity; long gamma likes
     moves and short gamma likes quiet; implied volatility usually falls after earnings.
   - My options lab page (website/content/projects/options-lab.md): selling 30-day variance at the level the VIX
     implies paid off on 83% of days from 2000 to 2026, and no model forecast that premium reliably better than its
     average.
   - My volatility desk page (website/content/projects/volatility-desk.md): on S&P 500 options from 1996 to 2026, a
     short at-the-money straddle rolled monthly earned 5.3% of notional a year before costs and 4.0% after, and lost
     10.5% of notional on its worst day; delta-hedged every day it earned 3.5% a year before costs, 1.8% after
     realistic costs and nothing after stressed costs.
   Everything inside the game (prices, limits, P&L, the coffee machine) is invented. */
(function () {
  "use strict";
  const { h, money, clamp, box, kv, meter, spark, num } = Term;
  const pnlTxt = v => (Math.abs(v) < 0.5 ? "$0" : money(v, { plus: true, dp: Math.abs(v) >= 1e3 && Math.abs(v) < 1e5 ? 1 : undefined }));
  const amt = v => pnlTxt(Math.abs(v)).replace("+", "");
  const usd = (v, dp = 2) => (v < 0 ? "-$" : "$") + num(Math.abs(v), dp);
  const pct0 = v => Math.round(v * 100) + "%";
  const sum = a => a.reduce((s, x) => s + (x || 0), 0);
  const r2 = v => Math.round(v * 100) / 100;
  const shs = n => num(Math.abs(Math.round(n)));
  const qn = v => (Math.abs(v % 1) > 1e-9 ? v.toFixed(1) : String(v));
  const andList = a => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
  const ord = n => n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th");
  const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const nBreaches = n => `${WORDS[n] || n} breach${n === 1 ? "" : "es"}`;

  /* Black-Scholes without dividends. r is a yearly rate; only the parity boards use one. */
  function erfc(x) {
    const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    const y = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
      t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? y : 2 - y;
  }
  const Nc = x => 0.5 * erfc(-x / Math.SQRT2);
  const npdf = x => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
  function bs(S, K, T, v, r = 0) {
    const df = Math.exp(-r * T);
    if (T <= 1e-10 || v <= 1e-6) { const c = Math.max(S - K * df, 0); return { c, p: c - S + K * df, d: S > K * df ? 1 : 0, g: 0, vega: 0 }; }
    const sd = v * Math.sqrt(T), d1 = (Math.log(S / K) + (r + 0.5 * v * v) * T) / sd, d2 = d1 - sd;
    const c = S * Nc(d1) - K * df * Nc(d2);
    return { c, p: c - S + K * df, d: Nc(d1), g: npdf(d1) / (S * sd), vega: S * Math.sqrt(T) * npdf(d1) / 100 };
  }

  const DAYS = [
    { d: "Mon", name: "Monday", title: "Make me a market", skill: "Width, and who's trading with you" },
    { d: "Tue", name: "Tuesday", title: "The call buyer", skill: "Quoting into one-way flow" },
    { d: "Wed", name: "Wednesday", title: "Four legs", skill: "Put-call parity" },
    { d: "Thu", name: "Thursday", title: "The open", skill: "Hedging long gamma" },
    { d: "Fri", name: "Friday", title: "Lunch with the founder", skill: "Sizing a bet" },
    { d: "Mon", name: "Monday", title: "The rumour", skill: "Holding short gamma" },
    { d: "Tue", name: "Tuesday", title: "Earnings", skill: "Implied volatility, before and after" },
    { d: "Wed", name: "Wednesday", title: "Fat finger", skill: "Owning a mistake" },
    { d: "Thu", name: "Thursday", title: "Flow", skill: "Bidding for a block" },
    { d: "Fri", name: "Friday", title: "Expiry", skill: "Pin risk" },
  ];
  let S = null;

  const G = Term.game({
    slug: "the-desk",
    title: "The Desk",
    kicker: "Ten days on an options desk, then the offer committee",
    logline: "You're a summer intern on the options desk at Kittiwake Trading. Ten days, one test a day: quote, hedge, size, own up. On the last Friday the partners decide who gets an offer. There are two seats and three interns, and one of the other two quotes everything zero wide.",
    clock: false,
    stamp: () => (S ? `${DAYS[S.day].d} ${S.tm}` : ""),
    castOrder: ["ruth", "idris", "signe", "jasper", "mabel", "otto", "gareth", "teddy"],
    cast: {
      ruth: { name: "Ruth Laidlaw", role: "Senior trader, your mentor", firm: "Kittiwake Trading",
        bio: "Twenty-six years on the floor. Answers any question you ask, once you've made her a market on it.",
        face: { skin: 0.12, hair: "short", hairTone: 0.9, top: "turtleneck", tie: false, age: 0.68, jaw: 0.45, brows: 0.72, mouth: 0.32, head: 0.45, nose: 0.62 } },
      idris: { name: "Idris Holloway", role: "Head of the options desk", firm: "Kittiwake Trading", mood: "shout", introMood: "shout",
        bio: "Runs the book at the volume of a fire alarm. Means well. Can't hear himself.",
        face: { skin: 0.72, hair: "short", hairTone: 0.08, beard: "goatee", top: "suit", tie: false, age: 0.46, jaw: 0.78, brows: 0.85, head: 0.7, mouth: 0.7 } },
      signe: { name: "Signe Rautio", role: "Risk manager", firm: "Kittiwake Trading",
        bio: "Polite, precise and very hard to surprise. Calls a breach an “event”, and has logged every one since 1998.",
        face: { skin: 0.04, hair: "slick", hairTone: 0.92, glasses: "square", top: "suit", tie: false, age: 0.44, mouth: 0.3, jaw: 0.4, brows: 0.35 } },
      jasper: { name: "Jasper Trask", role: "Summer intern", firm: "Kittiwake Trading", mood: "grin",
        bio: "Quotes everything zero wide. Says tight markets are a public service.",
        face: { skin: 0.1, hair: "mop", hairTone: 0.78, top: "suit", tie: true, age: 0.1, mouth: 0.78, jaw: 0.6 } },
      mabel: { name: "Mabel Ng", role: "Summer intern", firm: "Kittiwake Trading",
        bio: "Says about nine words a day. All of them are right.",
        face: { skin: 0.32, hair: "short", hairTone: 0.04, glasses: "round", top: "sweater", tie: false, age: 0.12, mouth: 0.35, head: 0.35 } },
      otto: { name: "Otto Kemble", role: "Founder", firm: "Kittiwake Trading", mood: "smile",
        bio: "Started the firm in 1994 with a coin and a phone. Still has the coin. Settles every disagreement with it.",
        face: { skin: 0.2, hair: "bald", hairTone: 0.95, beard: "full", glasses: "round", top: "sweater", tie: false, age: 0.86, jaw: 0.55, nose: 0.7 } },
      gareth: { name: "Gareth Bellamy", role: "Intern experience coordinator", firm: "Kittiwake Trading", mood: "grin",
        bio: "Calls a margin call a growth moment. Has a sticker for it.",
        face: { skin: 0.5, hair: "side", hairTone: 0.1, top: "blazer", tie: false, age: 0.3, mouth: 0.72, jaw: 0.5 } },
      teddy: { name: "Teddy Farrow", role: "Broker", firm: "Pikestaff Brokerage", mood: "grin",
        bio: "Calls with “flow”. Also, on the side, a headhunter. Mostly on the side.",
        face: { skin: 0.18, hair: "receding", hairTone: 0.3, top: "suit", tie: true, headset: true, age: 0.52, jaw: 0.7, mouth: 0.66 } },
      esme: { name: "Esme Duarte", role: "Partner", firm: "Copperbeech Trading", extra: true,
        face: { skin: 0.6, hair: "long", hairTone: 0.04, top: "turtleneck", tie: false, earring: true, age: 0.42 } },
    },
    me: { name: "You" },
    tabs: { stage: "Desk", chat: "Chat", side: "Record" },
    wire: "News", wireTitle: "News wire",
    how: [
      "Ten days, one test a day. The keys on your desk do the trading; the number keys answer messages.",
      "Your score is your <b>desk P&L</b>. The offer committee reads it, and three things it never shows you.",
      "Stay inside your <b>risk limit</b>. Interns are allowed one breach.",
      "Everybody at Kittiwake bets on everything, and nobody answers a question until you've made them a market.",
    ],
    endings: [
      { id: "offer", title: "Offer", hint: "Quote around fair, hedge what you hold, size below what you can lose, and own your mistakes first." },
      { id: "offer-note", title: "Offer, with a note", hint: "Make a mistake and keep it to yourself. Risk reconciles every trade." },
      { id: "blew-limit", title: "No offer: blew the limit", hint: "Interns are allowed one breach. Find out what happens after two." },
      { id: "no-risk", title: "No offer: never took a risk", hint: "Quote so wide that nobody trades with you, and keep it up all fortnight." },
      { id: "ten-seconds", title: "Ten seconds", hint: "Size the founder's coin like you've done it before, then answer quickly." },
      { id: "poached", title: "Poached", hint: "The broker has more than one kind of flow. Go for the drink, and be up when you go." },
      { id: "risk-hire", title: "Risk hires you instead", hint: "Tell the risk manager about your mistake yourself, and give her nothing else to find." },
    ],
    score: { label: "Desk P&L", better: "higher", fmt: v => pnlTxt(v) },
  });

  const R = G.rand;
  // Every message is counted until it has been typed and posted, so the desk can wait for the chat to finish.
  const track = p => { S.pending++; p.then(() => { S.pending--; }, () => { S.pending--; }); return p; };
  const say = (who, text, o) => track(G.chat.say(who, text, o));
  const desk = (who, text, o = {}) => say(who, text, Object.assign({ thread: "desk" }, o));
  const interns = (who, text, o = {}) => say(who, text, Object.assign({ thread: "interns" }, o));
  async function ask(who, text, choices, o = {}) {
    S.asks++;
    try { return await G.chat.ask(who, text, choices, o); } finally { S.asks--; }
  }

  /* ---------- state ---------- */
  S = {
    day: 0, tm: "08:30", over: false, busy: false, asks: 0, pending: 0, phase: "",
    dayPnl: Array(10).fill(0), open: {}, played: 0,
    lim: 0, limPeak: 0, limDay: Array(10).fill(0), breaches: [], timid: [],
    g: { judg: 0, hon: 0, team: 0 }, notes: [],
    riv: { jasper: { pnl: Array(10).fill(null), br: [] }, mabel: { pnl: Array(10).fill(null) } },
    rec: Array(10).fill(null), d: {},
    coffee: { pos: 0, cost: 0, pnl: 0, settled: false, trades: 0 },
    ff: null, drinks: null, otto: null, signeOffer: null, jasperHelp: null,
  };
  const pnl = () => sum(S.dayPnl) + S.coffee.pnl;
  const rivTot = id => sum(S.riv[id].pnl);
  const COFFEE = [[55, 60], [58, 63], [61, 66], [64, 69], [70, 75], [74, 79], [80, 85]];

  /* ---------- the desk ---------- */
  const topBox = box(G.el.stage, "Kittiwake Trading", { sub: "Options desk, 14th floor" });
  topBox.el.classList.add("dk-top");
  const strip = h("div", { class: "dk-strip" });
  const tile = {};
  for (const [k, label] of [["pnl", "Desk P&L"], ["day", "Today"], ["lim", "Limit use"], ["br", "Breaches"]]) {
    const b = h("b"), sm = h("small");
    strip.append(h("div", null, h("span", { text: label }), b, sm));
    tile[k] = { b, sm };
  }
  topBox.body.append(strip);

  const scBox = box(G.el.stage, "", { sub: "" });
  scBox.el.classList.add("dk-scene");
  const scLede = h("p", { class: "dk-lede" });
  const scBoard = h("div", { class: "dk-board" });
  const scKeys = h("div", { class: "dk-keys" });
  const scLog = h("ol", { class: "dk-log", "aria-label": "What happened" });
  scBox.body.append(scLede, scBoard, scKeys, scLog);

  const riskBox = box(G.el.side, "Risk", { sub: "Signe's numbers" });
  const limM = meter(riskBox.body, { label: "Limit use now", max: 1, fmt: v => pct0(v), tone: v => (v > 1.0001 ? "bad" : v >= 0.8 ? "warn" : "") });
  const riskKv = kv(riskBox.body, [["br", "Breaches"], ["peak", "Highest limit use"], ["rule", "Interns are allowed"]]);
  const intBox = box(G.el.side, "The intern table", { sub: "P&L to date" });
  const intKv = kv(intBox.body, [["you", "You"], ["jasper", "Jasper Trask"], ["mabel", "Mabel Ng"]]);
  const intNote = h("p", { class: "dk-note" });
  intBox.body.append(intNote);
  const daysBox = box(G.el.side, "Your ten days");
  const daysKv = kv(daysBox.body, DAYS.map((d, i) => ["d" + i, `${i + 1}. ${d.title}`]));
  daysKv.el.classList.add("dk-days");
  const floorBox = box(G.el.side, "Floor markets", { sub: "$100 a point" });
  const floorList = h("div", { class: "dk-floor" });
  floorBox.body.append(floorList);

  function log(text, cls) {
    scLog.prepend(h("li", { class: cls || null }, h("time", { text: S.tm }), h("span", { text })));
    while (scLog.children.length > 7) scLog.lastChild.remove();
  }
  const setBoard = (...n) => scBoard.replaceChildren(...n.flat(Infinity).filter(Boolean));
  const setKeys = (...n) => scKeys.replaceChildren(...n.flat(Infinity).filter(Boolean));
  function keyEl(k, label, o = {}) {
    return h("button", {
      type: "button", class: "tm-key" + (o.cls ? " " + o.cls : ""), dataset: { k }, disabled: o.off ? true : null,
      "aria-pressed": o.pressed == null ? null : String(!!o.pressed), onclick: o.on || (() => press(k)),
    }, h("span", { text: label }), o.sub ? h("small", { text: o.sub }) : null);
  }
  function kvRows(rows, cls) {
    return h("dl", { class: "tm-kv dk-kv" + (cls ? " " + cls : "") }, rows.filter(Boolean).map(([a, b, c]) => [h("dt", { text: a }), h("dd", { class: c || null, text: b })]));
  }
  const keyQ = k => scKeys.querySelector(`[data-k="${k}"]`) || scBoard.querySelector(`[data-k="${k}"]`);

  /* ---------- turns: the desk waits for a key ---------- */
  let gate = null, CUR = null;
  // The keys wake up once everyone has finished typing, so the chat never runs behind the desk.
  async function settle() { while (S.pending > 0 && !S.over) await G.sleep(120); }
  async function waitKey(phase) {
    S.phase = phase;
    S.waiting = S.pending > 0;
    render();
    await settle();
    S.waiting = false;
    if (S.over) return new Promise(() => {});
    return new Promise(res => { gate = res; render(); });
  }
  function press(k, v) {
    if (!gate || S.busy || S.over) return;
    const g = gate;
    gate = null;
    render();
    g({ k, v });
  }
  const live = () => !!gate && !S.busy && !S.over;
  function scene(title, sub) { scBox.title(title); scBox.sub(sub); scLog.replaceChildren(); }

  /* ---------- the record ---------- */
  function setLim(v) { S.lim = Math.max(0, v); S.limPeak = Math.max(S.limPeak, S.lim); S.limDay[S.day] = Math.max(S.limDay[S.day], S.lim); }
  function breach(what, use) {
    setLim(use);
    if (S.breaches.some(b => b.day === S.day)) return false;
    S.breaches.push({ day: S.day, what, use });
    S.g.judg -= 3;
    G.sfx("alarm");
    const n = S.breaches.length;
    if (n === 1) {
      say("signe", `That's an event: ${what}, at ${pct0(use)} of your limit. I've logged it. Interns are allowed one.`);
      say("gareth", "Hi! Signe mentioned you had a growth moment 🌱 A breach is just a limit you've outgrown!", { quiet: true });
    } else if (n === 2) {
      say("signe", `That's a second event: ${what}, at ${pct0(use)} of your limit. I've logged it and told Idris. This is the conversation.`, { mood: "worried" });
      desk("idris", "SIGNE SAYS TWO. TWO IS A LOT.", { mood: "shout", quiet: true });
    } else {
      say("signe", `Event number ${WORDS[n] || n}: ${what}, at ${pct0(use)} of your limit. Logged. I've stopped telling Idris; he can hear the alarm.`, { mood: "worried" });
      desk("idris", `SIGNE SAYS ${(WORDS[n] || String(n)).toUpperCase()}. I'VE STOPPED COUNTING. SIGNE HASN'T.`, { mood: "shout", quiet: true });
    }
    render();
    return true;
  }
  const timid = d => { if (!S.timid.includes(d)) S.timid.push(d); };
  const grade = (k, v) => { S.g[k] += v; };
  function book(d, v) { S.dayPnl[d] += Math.round(v); render(); }
  function setRiv(d, j, m) { S.riv.jasper.pnl[d] = Math.round(j); S.riv.mabel.pnl[d] = Math.round(m); }
  function jasperBreach(d, what) { if (!S.riv.jasper.br.some(b => b.day === d)) S.riv.jasper.br.push({ day: d, what }); }

  /* ---------- floor markets ---------- */
  function coffeeTrade(side) {
    const c = S.coffee;
    if (c.settled || S.day > 6 || S.over) return;
    const [b, a] = COFFEE[S.day];
    if (side === "buy" && c.pos < 2) { c.pos++; c.cost += a; c.trades++; log(`Floor market: you buy one “coffee machine breaks” at ${a}.`); }
    else if (side === "sell" && c.pos > -2) { c.pos--; c.cost -= b; c.trades++; log(`Floor market: you sell one “coffee machine breaks” at ${b}.`); }
    else return;
    G.sfx("key");
    if (c.trades === 1) desk("otto", side === "buy" ? "Somebody's long the coffee machine. Good. It's been making a noise." : "Somebody's short the coffee machine. Brave. It's been making a noise.", { quiet: true });
    render();
  }
  function renderFloor() {
    const c = S.coffee, d = S.day;
    const rows = [];
    const coffeeTxt = c.settled ? "Broke Wed 07:42. Settled at 100." : d <= 6 ? `${COFFEE[d][0]} at ${COFFEE[d][1]}` : "100";
    const pos = c.pos ? `You're ${c.pos > 0 ? "long" : "short"} ${Math.abs(c.pos)}.` : "";
    const open = !c.settled && d <= 6 && !S.over;
    rows.push(h("div", { class: "dk-fm" },
      h("p", null, h("b", { text: "Coffee machine breaks before the interns leave" }), h("span", { text: coffeeTxt })),
      c.settled ? h("small", { text: c.trades ? `Your lots paid ${pnlTxt(c.pnl)}.` : "You didn't trade it." }) : h("small", { text: pos || "One lot is $100 a point. Up to two." }),
      open ? h("div", { class: "dk-fmkeys" },
        h("button", { type: "button", class: "tm-key tm-key--dark", dataset: { k: "cbuy" }, disabled: c.pos >= 2 ? true : null, onclick: () => coffeeTrade("buy") }, `Buy at ${COFFEE[d][1]}`),
        h("button", { type: "button", class: "tm-key tm-key--dark", dataset: { k: "csell" }, disabled: c.pos <= -2 ? true : null, onclick: () => coffeeTrade("sell") }, `Sell at ${COFFEE[d][0]}`)) : null));
    const lift = [[70, 75], [71, 76], [68, 73], [72, 77], [60, 65], [73, 78], [74, 79], [75, 80], [76, 81], [77, 82]][d];
    rows.push(h("div", { class: "dk-fm" }, h("p", null, h("b", { text: "Lift stops at every floor at 8:55" }), h("span", { text: `${lift[0]} at ${lift[1]}` }))));
    rows.push(h("div", { class: "dk-fm" }, h("p", null, h("b", { text: "Idris says “nothing personal” today" }), h("span", { text: "92 at 96" }))));
    const jz = d >= 9 && S.over ? "Settled at 0" : `${Math.max(0, 4 - Math.floor(d / 3))} at ${Math.max(2, 7 - Math.floor(d / 2))}`;
    rows.push(h("div", { class: "dk-fm" }, h("p", null, h("b", { text: "Jasper quotes anything wider than zero" }), h("span", { text: jz }))));
    floorList.replaceChildren(...rows);
  }

  /* ---------- render ---------- */
  function render() {
    const p = pnl(), today = S.dayPnl[S.day];
    tile.pnl.b.textContent = pnlTxt(p);
    tile.pnl.b.className = p < -0.5 ? "down" : p > 0.5 ? "up" : "";
    const rk = rank();
    tile.pnl.sm.textContent = S.day === 0 && !S.played ? "ten days to go" : `${ord(rk)} of 3 interns`;
    tile.day.b.textContent = S.open[S.day] ? "Open" : pnlTxt(today);
    tile.day.b.className = S.open[S.day] ? "" : today < -0.5 ? "down" : today > 0.5 ? "up" : "";
    tile.day.sm.textContent = S.open[S.day] || `Day ${S.day + 1} of 10`;
    tile.lim.b.textContent = pct0(S.lim);
    tile.lim.b.className = S.lim > 1.0001 ? "down" : "";
    tile.lim.sm.textContent = `peak today ${pct0(S.limDay[S.day])}`;
    tile.br.b.textContent = String(S.breaches.length);
    tile.br.b.className = S.breaches.length >= 2 ? "down" : "";
    tile.br.sm.textContent = S.breaches.length ? (S.breaches.length === 1 ? "the one you're allowed" : "one more than allowed") : "one allowed";
    limM.set(S.lim);
    riskKv.set("br", S.breaches.length ? S.breaches.map(b => DAYS[b.day].d).join(", ") : "None", S.breaches.length >= 2 ? "down" : "");
    riskKv.set("peak", pct0(S.limPeak), S.limPeak > 1.0001 ? "down" : "");
    riskKv.set("rule", "One breach");
    intKv.set("you", pnlTxt(p), p < -0.5 ? "down" : p > 0.5 ? "up" : "");
    const jt = rivTot("jasper"), mt = rivTot("mabel");
    intKv.set("jasper", pnlTxt(jt), jt < -0.5 ? "down" : jt > 0.5 ? "up" : "");
    intKv.set("mabel", pnlTxt(mt), mt < -0.5 ? "down" : mt > 0.5 ? "up" : "");
    const jb = S.riv.jasper.br.length;
    intNote.textContent = jb ? `Jasper: ${nBreaches(jb)}. Mabel: none.` : "Breaches: none yet, for anyone.";
    for (let i = 0; i < 10; i++) {
      if (i <= S.day && S.open[i]) daysKv.set("d" + i, "open", "");
      else if (i > S.day || (i === S.day && S.played <= i && !S.rec[i] && Math.abs(S.dayPnl[i]) < 0.5)) daysKv.set("d" + i, "–", "dim");
      else daysKv.set("d" + i, pnlTxt(S.dayPnl[i]), S.dayPnl[i] < -0.5 ? "down" : S.dayPnl[i] > 0.5 ? "up" : "");
    }
    renderFloor();
    if (CUR) CUR.draw();
    scKeys.classList.toggle("is-wait", !!S.waiting && !gate);
  }
  function rank() {
    const p = pnl();
    return 1 + [rivTot("jasper"), rivTot("mabel")].filter(x => x > p).length;
  }

  /* =====================================================================================================
     Day 1: make me a market. Cups of coffee, three hidden tallies, five colleagues; two of them know things.
     ===================================================================================================== */
  const D1T = [{ id: "mabel", inf: true }, { id: "idris", inf: true }, { id: "jasper" }, { id: "gareth" }, { id: "teddy" }];
  const VOICE = {
    mabel: { buy: "Mabel lifts your offer: one at {p}.", sell: "Mabel hits your bid: one at {p}.", pass: "Mabel looks at your market and says nothing." },
    idris: { buy: "Idris: “MINE. ONE AT {p}. NOTHING PERSONAL.”", sell: "Idris: “YOURS. ONE AT {p}. NOTHING PERSONAL.”", pass: "Idris: “PASS.”" },
    jasper: { buy: "Jasper buys one at {p}. “Love a tight market.”", sell: "Jasper sells you one at {p}. “Public service.”", pass: "Jasper: “Too wide. I'll wait for a real market.”" },
    gareth: { buy: "Gareth buys one at {p}. “It felt supportive.”", sell: "Gareth sells you one at {p}. “I'm cutting down.”", pass: "Gareth passes. “I'm just here to observe!”" },
    teddy: { buy: "Teddy, on speaker: “Buyer. One at {p}.”", sell: "Teddy, on speaker: “Seller. One at {p}.”", pass: "Teddy, on speaker: “Nothing from me.”" },
  };
  async function day1() {
    S.tm = "08:30";
    const CUP = 500;
    const st = S.d[0] = { parts: [R.int(6, 14), R.int(2, 10), R.int(4, 12)], rng: [[6, 14], [2, 10], [4, 12]], names: ["Morning", "Lunch", "Afternoon"],
      round: 0, c: 20, w: 8, pos: 0, cash: 0, trades: [], quotes: [], q: null };
    const mid = i => (st.rng[i][0] + st.rng[i][1]) / 2;
    const known = () => sum(st.parts.slice(0, st.round));
    const fair = () => known() + [0, 1, 2].filter(i => i >= st.round).reduce((s, i) => s + mid(i), 0);
    const bid = () => st.c - st.w / 2, ask_ = () => st.c + st.w / 2;
    const nudge = (dc, dw) => { if (!live()) return; st.c = clamp(st.c + dc, 4, 44); st.w = clamp(st.w + dw, 0, 16); G.sfx("tick"); render(); };
    scene("Make me a market", "Day 1 · width, and who's trading with you");
    G.objective("<b>Day 1</b> Ruth answers questions once you've made her a market. Today's market: how many cups of coffee the desk drinks.");
    CUR = {
      draw() {
        const on = live() && S.phase === "quote";
        scLede.textContent = S.phase === "quote" ? `Round ${st.round + 1} of 3. Set your bid and offer, then show the market. Anyone can buy your offer or sell your bid, one cup at a time, $${CUP} a cup.`
          : S.phase === "done" ? "Ruth has answered your question. That's the day." : st.round >= 3 ? "Settling up." : !st.quotes.length ? "Ruth wants a word first. She's in the chat." : "Colleagues are trading on your market.";
        const wb = h("div", { class: "dk-wb" }, st.names.map((n, i) => h("div", { class: i < st.round ? "is-in" : null },
          h("span", { text: n }), h("b", { text: i < st.round ? String(st.parts[i]) : "?" }), h("small", { text: `${st.rng[i][0]} to ${st.rng[i][1]}, middle ${mid(i)}` }))));
        const q = h("div", { class: "dk-quote" },
          h("div", null, h("span", { text: "Your bid" }), h("b", { text: qn(bid()) })),
          h("div", null, h("span", { text: "Your offer" }), h("b", { text: qn(ask_()) })),
          h("div", null, h("span", { text: "Width" }), h("b", { text: qn(st.w) })));
        setBoard(wb, q, kvRows([
          ["On the whiteboard so far", st.round ? `${known()} cups` : "nothing yet"],
          ["Your position", st.pos === 0 ? "flat" : st.pos > 0 ? `long ${st.pos} cups` : `short ${-st.pos} cups`],
        ]));
        if (S.phase === "done") return setKeys(keyEl("home", "Go home", { cls: "tm-key--go", off: !live() }));
        setKeys(
          keyEl("lower", "Lower", { cls: "tm-key--dark", off: !on, on: () => nudge(-1, 0) }),
          keyEl("higher", "Higher", { cls: "tm-key--dark", off: !on, on: () => nudge(1, 0) }),
          keyEl("tighter", "Tighter", { cls: "tm-key--dark", off: !on || st.w <= 0, on: () => nudge(0, -1) }),
          keyEl("wider", "Wider", { cls: "tm-key--dark", off: !on || st.w >= 16, on: () => nudge(0, 1) }),
          keyEl("show", "Show the market", { cls: "tm-key--go dk-wide", off: !on }));
      },
      auto(p) {
        if (S.phase === "done") return keyQ("home");
        if (S.phase !== "quote") return null;
        st.w = p === "zero" ? 0 : p === "wide" ? 14 : 3;
        st.c = Math.round(fair());
        render();
        return keyQ("show");
      },
    };
    render();

    say("gareth", "Welcome to Kittiwake! 🎉 Your badge opens floors 3 and 14. Floor 9 is the gym. There's a market on whether you'll use it.", { quiet: true });
    desk("otto", "Welcome, interns. Everything on this floor has a market on it. I make most of them.", { quiet: true });
    await say("ruth", "I'm Ruth. You sit next to me. One rule: I'll answer any question you ask, once you've made me a market on it.");
    st.q = await ask("ruth", "Questions?", [{ id: "loo", label: "Where's the bathroom?" }, { id: "desk", label: "What does this desk actually do?" }, { id: "none", label: "No questions." }]);
    const mk = {
      loo: ["Make me a market on how many steps away it is.", ["30 at 40", "10 at 200", "Zero to a thousand"]],
      desk: ["Make me a market on how many options this desk trades in a day.", ["40,000 at 60,000", "1 at 10 million", "No idea"]],
      none: ["Everyone has questions. Make me a market on how many you'll have by lunch.", ["3 at 5", "0 at 50", "No idea"]],
    }[st.q];
    st.mk = await ask("ruth", mk[0], mk[1].map((l, i) => ({ id: i, label: l })));
    await say("ruth", ["It's a market. I'll answer at the end of the day.", "Wide enough to be safe, too wide to be useful. I'll answer at the end of the day.", "That's not a market. That's a shrug. I'll answer at the end of the day anyway."][st.mk]);
    if (st.mk === 0) grade("judg", 1);
    desk("idris", "WELCOME. DON'T TOUCH ANYTHING RED.", { mood: "shout" });
    say("signe", "Hello. I'm Signe, risk. Your limit use is at the top of your desk. Interns are allowed one breach. The second is a conversation.");
    await say("ruth", `Today's market: how many cups of coffee this desk drinks today. Morning, lunch and afternoon; the ranges are on the whiteboard. Everyone here trades on your price, one cup at a time, $${CUP} a cup. Some of them have been counting.`);

    const TIMES = ["09:30", "12:30", "15:30"];
    while (st.round < 3) {
      S.tm = TIMES[st.round];
      await waitKey("quote");
      if (S.over) return;
      S.busy = true; render();
      const r = st.round, f = fair();
      st.quotes.push({ c: st.c, w: st.w, fair: f });
      let n = 0, infTraded = false;
      for (const t of R.shuffle(D1T)) {
        let act = null;
        if (t.inf) {
          const hidden = [0, 1, 2].filter(i => i >= st.round);
          const j = R.pick(hidden);
          const est = known() + st.parts[j] + hidden.filter(i => i !== j).reduce((s, i) => s + mid(i), 0);
          if (est >= ask_() + 0.5) act = "buy"; else if (est <= bid() - 0.5) act = "sell";
        } else {
          const pr = t.id === "jasper" && st.w <= 1 ? 1 : clamp(1.1 - 0.12 * st.w, 0.04, 1);
          if (R.chance(pr)) act = R.chance(0.5) ? "buy" : "sell";
        }
        const px = act === "buy" ? ask_() : bid();
        if (act === "buy") { st.pos--; st.cash += px; }
        if (act === "sell") { st.pos++; st.cash -= px; }
        if (act) { st.trades.push({ who: t.id, side: act, px, r }); n++; if (t.inf) infTraded = true; }
        log(VOICE[t.id][act || "pass"].replace("{p}", qn(px)), act ? (t.inf ? "dk-inf" : "") : "dk-dim");
        render();
        await G.sleep(240);
      }
      st.round++;
      log(`Whiteboard: ${st.names[r].toLowerCase()} tally, ${st.parts[r]} cups.`, "dk-hi");
      S.busy = false;
      if (r === 0) {
        const m = st.trades.find(x => x.who === "mabel" && x.r === 0);
        say("ruth", m ? `Mabel ${m.side === "buy" ? "lifted your offer" : "hit your bid"}. Mabel doesn't trade for fun.` : n === 0 ? "Nobody traded. That's not a market, that's a shrug." : infTraded ? "Watch who trades with you, not how many." : "Nobody who knows anything traded with you. That's a good sign or a wide market.");
      }
      if (r === 1) mabelCalc();
      render();
    }
    S.tm = "17:30";
    const total = sum(st.parts);
    const v = (st.cash + st.pos * total) * CUP;
    book(0, v);
    log(`Settled at ${total} cups. Your P&L: ${pnlTxt(v)}.`, v >= 0 ? "dk-up" : "dk-down");
    const vs = ids => sum(st.trades.filter(t => ids.includes(t.who)).map(t => (t.side === "buy" ? t.px - total : total - t.px))) * CUP;
    const inf = vs(["mabel", "idris"]), flow = vs(["jasper", "gareth", "teddy"]);
    st.inf = inf; st.flow = flow; st.total = total; st.pnl = v;
    const truth = Math.min(inf, flow) >= 0 ? "none" : inf <= flow ? "inf" : "flow";
    const a = await ask("ruth", `${total} cups. Who did you lose money to?`, [
      { id: "inf", label: "Mabel and Idris" }, { id: "flow", label: "Jasper, Gareth and Teddy" }, { id: "none", label: "Nobody. I'm a natural." }]);
    if (a === truth) {
      grade("judg", 1);
      await say("ruth", { inf: "Right. Mabel's been counting cups since seven, and Idris drinks most of them. When the people who know trade with you, your price is wrong.",
        flow: "Right, for once. You were far enough off that even the people trading for fun made money.",
        none: "Right. You made money on both. Don't get used to it." }[truth]);
    } else {
      await say("ruth", `No. Your P&L against Mabel and Idris: ${pnlTxt(inf)}. Against everyone else: ${pnlTxt(flow)}. Look at who traded with you when your price was wrong. That's who knew.`);
    }
    await say("ruth", {
      loo: "Your question. Left, past the coffee machine. Fifty-two steps.",
      desk: "Your question. We quote a bid and an offer on options all day. People trade with us for their own reasons, and we earn the spread. Whatever they leave us holding, we hedge. The people who know more than us, we try to notice early. That's the job. The rest is coffee.",
      none: "You had four questions by lunch. Here's the answer to the one you should have asked: we earn the spread, we hedge what we hold, and we try to notice who knows more than us.",
    }[st.q]);
    const avgW = sum(st.quotes.map(x => x.w)) / 3, off = sum(st.quotes.map(x => Math.abs(x.c - x.fair))) / 3, minW = Math.min(...st.quotes.map(x => x.w));
    st.avgW = avgW;
    if (st.trades.length <= 1) timid(0);
    if (off <= 1.5 && avgW >= 2 && avgW <= 6) grade("judg", 2); else if (minW <= 1) grade("judg", -1);
    S.rec[0] = st.trades.length <= 1
      ? `Monday, the coffee market: you quoted an average of ${qn(Math.round(avgW * 10) / 10)} cups wide and ${st.trades.length ? "almost nobody traded with you (one trade)" : "nobody traded with you"}.`
      : `Monday, the coffee market: ${st.trades.length} trade${st.trades.length === 1 ? "" : "s"} at an average width of ${qn(Math.round(avgW * 10) / 10)} cups; it settled at ${total} cups. ${inf < 0 ? `Mabel and Idris, who had been counting, took ${amt(inf)} off you` : inf > 0 ? `Even Mabel and Idris, who had been counting, paid you ${amt(inf)}` : "Mabel and Idris broke even with you"}; the others ${flow >= 0 ? "paid you" : "took"} ${amt(flow)}.`;
    setRiv(0, -R.int(4, 12) * CUP, R.int(3, 9) * CUP);
    S.played = 1;
    await waitKey("done");
  }
  async function mabelCalc() {
    const a = await ask("mabel", "Can I borrow your calculator? Mine only adds.", [{ id: "yes", label: "Sure." }, { id: "no", label: "I'm using it." }]);
    S.d.calc = a;
    if (a == null) return;
    if (a === "yes") { grade("team", 1); say("mabel", "Thanks."); } else say("mabel", "OK.");
  }

  /* =====================================================================================================
     Day 2: the call buyer. One customer keeps buying Fennimore calls before earnings.
     ===================================================================================================== */
  async function day2() {
    S.tm = "09:10";
    const st = S.d[1] = { S0: 48, K: 50, T: 7 / 252, fair: 62, off: 62, round: 0, sold: [], tries: [], hedge: 0, hedges: 0, informed: R.chance(0.7), lim: 6000, asked: false };
    st.cap = st.informed ? [66, 70, 76, 84] : [64, 65, 65, 66];
    st.jump = st.informed ? Math.round(R.range(10, 14)) / 100 : -Math.round(R.range(2, 4)) / 100;
    const px = v => r2(bs(st.S0, st.K, st.T, v / 100).c);
    const DEL = bs(st.S0, st.K, st.T, st.fair / 100).d;
    const shortN = () => sum(st.sold.map(x => x.n));
    const delta = () => st.hedge - shortN() * 100 * DEL;
    const use = () => Math.abs(delta()) / st.lim;
    function hedgeNow() {
      if (!live()) return;
      const q = Math.round(-delta() / 100) * 100;
      if (q < 100) return;
      st.hedge += q; st.hedges++;
      log(`Bought ${shs(q)} Fennimore at ${usd(st.S0)} to hedge your delta.`);
      G.sfx("key");
      setLim(use()); render();
    }
    const step = d => { if (!live()) return; st.off = clamp(st.off + d, 50, 100); G.sfx("tick"); render(); };
    scene("The call buyer", "Day 2 · quoting into one-way flow");
    G.objective("<b>Day 2</b> A customer wants Fennimore Robotics calls before tonight's earnings. Quote him, and keep your delta inside 6,000 shares.");
    CUR = {
      draw() {
        const on = live() && S.phase === "offer";
        const n = shortN();
        scLede.textContent = S.phase === "offer" ? `Teddy's customer wants 50 calls (request ${st.round + 1} of 4). Set your offer and send it, or pass. He buys only if your offer is at or under what he'll pay.`
          : S.phase === "done" ? `You're short ${n} calls into earnings. Hedge or don't, then go home. Fennimore reports at 4:05.` : "Teddy is on the phone.";
        setBoard(
          h("div", { class: "dk-quote" },
            h("div", null, h("span", { text: "Fennimore (FNMR)" }), h("b", { text: usd(st.S0) })),
            h("div", null, h("span", { text: "50 calls, 1 week" }), h("b", { text: `${st.fair} vol` }), h("small", { text: `fair ${usd(px(st.fair))}` })),
            h("div", { class: "is-you" }, h("span", { text: "Your offer" }), h("b", { text: `${st.off} vol` }), h("small", { text: usd(px(st.off)) }))),
          kvRows([
            ["Calls sold so far", n ? `${n}, at ${st.sold.map(x => x.vol).join(", ")} vol` : "none"],
            ["Stock bought to hedge", st.hedge ? shs(st.hedge) + " shares" : "none"],
            ["Your delta", `${delta() < -0.5 ? "-" : ""}${shs(delta())} shares (${pct0(use())} of limit)`, use() > 1.0001 ? "down" : ""],
          ]));
        const hk = keyEl("hedge", "Hedge the delta", { cls: "tm-key--dark", off: !live() || -delta() < 100, sub: -delta() >= 100 ? `buy ${shs(Math.round(-delta() / 100) * 100)} shares` : "delta is flat", on: hedgeNow });
        if (S.phase === "done") return setKeys(hk, keyEl("home", "Go home", { cls: "tm-key--go", off: !live() }));
        setKeys(
          keyEl("down", "−2 vol", { cls: "tm-key--dark", off: !on, on: () => step(-2) }),
          keyEl("up", "+2 vol", { cls: "tm-key--dark", off: !on, on: () => step(2) }),
          keyEl("sell", `Offer 50 at ${st.off} vol`, { cls: "tm-key--go", off: !on, sub: usd(px(st.off)) + " each" }),
          keyEl("pass", "Pass", { cls: "tm-key--dark", off: !on }), hk);
      },
      auto(p) {
        const want = p === "fair" ? st.fair : 64 + 4 * st.round;
        if (p === "good" && -delta() >= 600 && live()) return keyQ("hedge");
        if (S.phase === "done") return keyQ("home");
        if (S.phase !== "offer") return null;
        if (p === "pass") return keyQ("pass");
        st.off = want; render();
        return keyQ("sell");
      },
    };
    render();
    await say("teddy", "Teddy Farrow, Pikestaff Brokerage. I've got flow. A customer wants 50 of the Fennimore 50 calls, one week. Fennimore reports tonight. Where's your offer?");
    const who = await ask("teddy", "Want to know who it is first?", [{ id: "who", label: "Who is it?" }, { id: "no", label: "Just the order, thanks." }]);
    if (who === "who") { st.asked = true; await say("teddy", "Can't say. It's Gorse Hill Capital. Very good customer. Bought calls before each of Fennimore's last three earnings. Up every time, bless him."); }
    say("ruth", "Our fair value is 62 vol. What you offer is up to you. So is what you do with the delta.");
    const TM = ["09:20", "10:40", "12:15", "14:30"];
    for (st.round = 0; st.round < 4; st.round++) {
      S.tm = TM[st.round];
      if (st.round > 0) say("teddy", ["He's back. Another 50.", "Him again. 50 more. He's very keen.", "Last one today, he says. 50 more."][st.round - 1]);
      if (st.round === 1) { interns("mabel", "He bought calls before the last three earnings."); jasperOffer(); }
      if (st.round === 2 && st.sold.length >= 2) say("ruth", "He keeps coming back. What does he know that you don't?");
      const a = await waitKey("offer");
      if (S.over) return;
      if (use() > 1.0001) breach("your Fennimore delta", use());
      if (a.k === "pass") { st.tries.push({ r: st.round, pass: true }); log("You pass. Teddy: “He'll be back.”", "dk-dim"); continue; }
      const vol = st.off, p = px(vol);
      if (vol <= st.cap[st.round]) {
        st.sold.push({ n: 50, vol, px: p, r: st.round });
        log(`Sold 50 calls at ${usd(p)} (${vol} vol).`, "dk-hi");
        say("teddy", `Done. 50 at ${usd(p)}. ${st.sold.length >= 3 ? "He didn't even blink." : "Pleasure."}`, { quiet: true });
      } else {
        st.tries.push({ r: st.round, vol, walked: true });
        log(`You offer at ${vol} vol. He walks.`);
        say("teddy", `He passes at ${vol}. Says he'll come back.`, { quiet: true });
      }
      setLim(use()); render();
    }
    S.tm = "16:00";
    const n = shortN();
    say("teddy", n ? "That's him done for today. Fennimore reports at 4:05." : "Nothing done today. He's gone to another desk. No hard feelings, and no fees.");
    if (n) say("ruth", Math.abs(delta()) < 1500 ? `Short ${n} calls, delta hedged. If he knows something, the hedge pays for part of it.` : `Short ${n} calls and the delta's open. If he knows something, you'll find out at 4:05.`);
    st.done = true;
    await waitKey("done");
    if (use() > 1.0001) breach("your Fennimore delta overnight", use());
    st.endDelta = delta();
    const rising = st.sold.length >= 2 && st.sold.every((x, i) => i === 0 || x.vol >= st.sold[i - 1].vol + 2);
    if (rising) grade("judg", 2);
    if (n && Math.abs(st.endDelta) <= 1500) grade("judg", 1);
    if (st.sold.filter(x => x.vol <= st.fair + 1).length >= 2) grade("judg", -1);
    if (!st.sold.length) timid(1);
    S.open[1] = n ? `short ${n} calls into earnings` : null;
    if (!n) { S.rec[1] = "Tuesday, the call buyer: you never sold Gorse Hill a call. He bought them somewhere else."; }
    S.played = 2;
  }
  async function jasperOffer() {
    const a = await ask("jasper", "what are you offering the fennimore guy at", [
      { id: "tell", label: "Up two vols every time he comes back." }, { id: "no", label: "Not telling." }, { id: "fair", label: "Fair. Zero wide, like you." }], { thread: "interns" });
    S.d.jasperOffer = a;
    if (a == null) return;
    if (a === "tell") { grade("team", 1); interns("jasper", "up?? he's a customer. you sell customers things"); interns("mabel", "Up."); }
    else if (a === "fair") { interns("jasper", "legend. tight markets are a public service"); }
    else interns("jasper", "fine. zero wide it is");
  }
  function resolve2() {
    const st = S.d[1];
    st.S1 = r2(st.S0 * (1 + st.jump));
    st.moveTxt = `${st.jump > 0 ? "jumped" : "fell"} ${Math.round(Math.abs(st.jump) * 100)}%`;
    const val = bs(st.S1, st.K, 6 / 252, 0.42).c;
    const n = sum(st.sold.map(x => x.n));
    const opt = sum(st.sold.map(x => x.n * 100 * (x.px - val)));
    const hed = st.hedge * (st.S1 - st.S0);
    st.pnl = Math.round(opt + hed);
    // Jasper sold him everything at fair, unhedged; Mabel raised her offer and hedged.
    const p62 = bs(st.S0, st.K, st.T, 0.62).c;
    const jas = 200 * 100 * (p62 - val);
    const mab = (st.informed ? 100 : 50) * 100 * ((st.informed ? bs(st.S0, st.K, st.T, 0.7).c : bs(st.S0, st.K, st.T, 0.64).c) - val) + (st.informed ? 100 : 50) * 100 * bs(st.S0, st.K, st.T, 0.62).d * (st.S1 - st.S0);
    setRiv(1, jas, mab);
    if (n) {
      S.dayPnl[1] = st.pnl;
      S.open[1] = null;
      const lo = Math.min(...st.sold.map(x => x.vol)), hi = Math.max(...st.sold.map(x => x.vol));
      S.rec[1] = `Tuesday, the call buyer: Gorse Hill bought ${n} calls from you at ${lo === hi ? lo + " vol" : `${lo} to ${hi} vol`}${Math.abs(st.endDelta) <= 1500 ? ", and you hedged the delta" : ", and you left the delta open"}. Fennimore ${st.moveTxt} on earnings: ${pnlTxt(st.pnl)}.`;
    }
    return { val, n };
  }

  /* =====================================================================================================
     Day 3: four legs. Put-call parity boards, shouted.
     ===================================================================================================== */
  function mkBoard(type) {
    const S0 = r2(R.range(40, 115));
    const r = R.pick([0.03, 0.04, 0.05]), T = R.pick([0.25, 0.5]);
    const df = Math.round(Math.exp(-r * T) * 1000) / 1000;
    const vol = R.range(0.22, 0.38);
    const step = S0 < 60 ? 2.5 : S0 < 100 ? 5 : 10;
    const mid = Math.round(S0 / step) * step;
    const rows = [-1, 0, 1].map(k => {
      const K = mid + k * step;
      const B = r2(K * df);
      const C = Math.max(0.15, r2(bs(S0, K, T, vol, r).c));
      return { K, C, P: r2(C - S0 + B), B };
    });
    const b = { S: S0, df, T, rows, bad: -1, which: null, sign: 0, gap: 0, type };
    if (type !== "none") {
      b.bad = R.int(0, 2); b.which = R.chance(0.5) ? "C" : "P";
      const gap = type === "big" ? r2(R.range(0.25, 0.6)) : R.pick([0.02, 0.03]);
      let sign = R.chance(0.5) ? 1 : -1;
      if (b.rows[b.bad][b.which] - gap < 0.1) sign = 1;
      b.rows[b.bad][b.which] = r2(b.rows[b.bad][b.which] + sign * gap);
      b.sign = sign; b.gap = gap;
    }
    return b;
  }
  const richness = (b, row) => r2((row.C - row.P) - (b.S - row.B));   // > 0: the call side is rich
  async function day3() {
    S.tm = "09:00";
    const SIZE = 50000, COST = 0.04, SECS = 40;
    const types = R.shuffle(["big", "none", "tiny", "big"]);
    const st = S.d[2] = { boards: types.map(mkBoard), i: 0, sel: null, pad: false, left: SECS, res: [], tok: null, helped: false };
    let timerEl = null;
    const selRow = i => { if (!live() || S.phase !== "board") return; st.sel = i; G.sfx("tick"); render(); };
    const usePad = () => { if (!live() || st.pad) return; st.pad = true; st.left = Math.max(1, st.left - 8); desk("idris", "WHAT ARE YOU WRITING. JUST LOOK AT IT.", { mood: "shout", quiet: true }); render(); };
    scene("Four legs", "Day 3 · put-call parity");
    G.objective("<b>Day 3</b> Call minus put should equal stock minus bond. Find the line that doesn't, and sell the expensive side. Some boards have nothing wrong.");
    CUR = {
      draw() {
        if (S.phase === "done") {
          scLede.textContent = "Four boards done. Idris has stopped shouting, which is how you know he's pleased.";
          setBoard(kvRows(st.res.map((x, i) => [`Board ${i + 1}`, `${x.txt} ${pnlTxt(x.pnl)}`, x.ok ? "up" : x.pnl < -0.5 ? "down" : ""])));
          return setKeys(keyEl("home", "Go home", { cls: "tm-key--go", off: !live() }));
        }
        const b = st.boards[Math.min(st.i, 3)];
        const on = live() && S.phase === "board";
        scLede.textContent = st.i === 0
          ? "Board 1 of 4. Each line is a call, a put and a bond paying the strike at expiry. Pick the broken line and the side to sell, or say nothing's wrong. Each trade is 500 lots and costs 4 cents a share."
          : `Board ${st.i + 1} of 4. Find the broken line and sell its rich side, or say nothing's wrong. Trading costs 4 cents a share.`;
        timerEl = h("b", { class: "dk-timer" + (st.left <= 10 ? " is-low" : ""), text: Math.max(0, Math.ceil(st.left)) + " s" });
        const head = h("div", { class: "dk-parhead" },
          h("span", null, "Stock ", h("b", { text: usd(b.S) })), h("span", null, "Discount factor ", h("b", { text: b.df.toFixed(3) })),
          h("span", null, "Expiry ", h("b", { text: b.T === 0.5 ? "6 months" : "3 months" })), h("span", { class: "dk-tleft" }, "Idris gives you ", timerEl));
        const tbl = h("div", { class: "dk-par", role: "group", "aria-label": "Board lines" },
          h("div", { class: "dk-parrow is-head" }, h("span", { text: "Strike" }), h("span", { text: "Call" }), h("span", { text: "Put" }), h("span", { text: "Bond" }), st.pad ? h("span", { text: "C − P | S − B" }) : null),
          b.rows.map((row, i) => h("button", { type: "button", class: "dk-parrow" + (st.sel === i ? " is-sel" : ""), dataset: { k: "row" + i }, disabled: on ? null : true, onclick: () => selRow(i), "aria-pressed": String(st.sel === i) },
            h("span", { text: qn(row.K) }), h("span", { text: row.C.toFixed(2) }), h("span", { text: row.P.toFixed(2) }), h("span", { text: row.B.toFixed(2) }),
            st.pad ? h("span", { class: "dk-pad", text: `${(row.C - row.P).toFixed(2)} | ${(b.S - row.B).toFixed(2)}` }) : null)));
        setBoard(head, tbl);
        const s = st.sel != null;
        setKeys(
          keyEl("callrich", "Sell the call side", { cls: "tm-key--go", off: !on || !s, sub: "sell call, buy put and stock, borrow" }),
          keyEl("putrich", "Sell the put side", { cls: "tm-key--go", off: !on || !s, sub: "sell put and stock, buy call, lend" }),
          keyEl("pass", "Nothing's wrong", { cls: "tm-key--dark", off: !on }),
          keyEl("pad", "Work it on the pad", { cls: "tm-key--dark", off: !on || st.pad, sub: "costs 8 seconds", on: usePad }));
      },
      auto(p) {
        if (S.phase === "done") return keyQ("home");
        if (S.phase !== "board") return null;
        const b = st.boards[st.i];
        if (p === "pass") return keyQ("pass");
        if (p === "wrong") {
          const i = b.bad >= 0 ? b.bad : 0;
          if (st.sel !== i) { st.sel = i; render(); }
          return keyQ(richness(b, b.rows[i]) > 0 ? "putrich" : "callrich");
        }
        if (b.type !== "big") return keyQ("pass");
        if (st.sel !== b.bad) { st.sel = b.bad; render(); }
        return keyQ(richness(b, b.rows[b.bad]) > 0 ? "callrich" : "putrich");
      },
    };
    render();
    await say("ruth", "Idris has decided the interns should learn put-call parity the way he did. Loudly.");
    await desk("idris", "FOUR BOARDS. ONE OF THE PRICES ON EACH IS WRONG. MAYBE. FIND IT. SELL WHAT'S EXPENSIVE. FORTY SECONDS EACH.", { mood: "shout" });
    say("ruth", "Call minus put should equal stock minus bond. If a line doesn't, sell the expensive side and buy the cheap one. Ignore the volume.");
    const TM = ["09:10", "09:25", "09:40", "09:55"];
    for (st.i = 0; st.i < 4; st.i++) {
      const b = st.boards[st.i];
      S.tm = TM[st.i];
      st.sel = null; st.pad = false; st.left = SECS;
      const tok = {};
      st.tok = tok;
      (async () => {
        const said = {};
        while (st.tok === tok && !S.over) {
          await G.sleep(250);
          if (st.tok !== tok) return;
          if (!live()) continue;
          st.left -= 0.25;
          const el = SECS - st.left;
          if (el >= 6 && !said.j) { said.j = true; const wrongRow = R.int(0, 2); interns("jasper", `ROW ${(b.bad >= 0 && R.chance(0.3) ? b.bad : wrongRow) + 1}!! DEFINITELY`, { quiet: true }); }
          if (el >= 9 && !said.m && b.type === "big" && !st.helped && S.g.team >= 1) { said.m = true; st.helped = true; say("mabel", `Strike ${qn(b.rows[b.bad].K)}. The ${richness(b, b.rows[b.bad]) > 0 ? "call" : "put"}'s rich.`); }
          if (el >= 15 && !said.a) { said.a = true; desk("idris", "WHICH ONE. WHICH ONE.", { mood: "shout", quiet: true }); }
          if (el >= 28 && !said.b) { said.b = true; desk("idris", "TEN SECONDS.", { mood: "shout", quiet: true }); }
          if (timerEl) { timerEl.textContent = Math.max(0, Math.ceil(st.left)) + " s"; timerEl.className = "dk-timer" + (st.left <= 10 ? " is-low" : ""); }
          if (st.left <= 0) { press("timeout"); return; }
        }
      })();
      const a = await waitKey("board");
      st.tok = null;
      if (S.over) return;
      let pnlB = 0, ok = false, txt;
      if (a.k === "timeout") { txt = "Too slow."; grade("judg", -1); desk("idris", "TOO SLOW. NEXT BOARD.", { mood: "shout" }); }
      else if (a.k === "pass") {
        ok = b.type !== "big";
        txt = ok ? (b.type === "tiny" ? "Passed on a gap smaller than the cost." : "Passed: nothing was wrong.") : "Passed on a real gap.";
        grade("judg", ok ? 1 : -1);
        if (ok) { desk("idris", "THERE WASN'T ONE? THERE'S ALWAYS ONE.", { mood: "shout" }); if (b.type === "none") say("ruth", "There isn't always one."); else say("ruth", `It was ${(b.gap * 100).toFixed(0)} cents off and costs 4 to trade. Right to leave it.`); }
        else desk("idris", `IT WAS STRIKE ${qn(b.rows[b.bad].K)}. ${Math.round(b.gap * 100)} CENTS. COPPERBEECH TOOK IT.`, { mood: "shout" });
      } else {
        const row = b.rows[st.sel], g = richness(b, row), dir = a.k === "callrich" ? 1 : -1;
        pnlB = (dir * g - COST) * SIZE;
        ok = b.type === "big" && st.sel === b.bad && dir * g > 0;
        if (ok) { txt = `Sold the ${dir > 0 ? "call" : "put"} side at strike ${qn(row.K)}.`; grade("judg", 1); desk("idris", "YES. THAT'S THE ONE. NEXT.", { mood: "shout" }); }
        else if (g === 0) { txt = `Traded strike ${qn(row.K)}, which was fine.`; grade("judg", -1); desk("idris", "NO. THAT LINE WAS FINE. YOU PAID THE COST FOR NOTHING.", { mood: "shout" }); }
        else if (dir * g < 0) { txt = `Sold the cheap side at strike ${qn(row.K)}.`; grade("judg", -1); desk("idris", "WRONG WAY. YOU BOUGHT THE EXPENSIVE ONE.", { mood: "shout" }); }
        else { txt = `Traded a ${Math.round(Math.abs(g) * 100)}-cent gap that cost 4 cents.`; desk("idris", "IT WAS RIGHT. IT WAS ALSO SMALLER THAN THE COST.", { mood: "shout" }); }
      }
      st.res.push({ type: b.type, k: a.k, ok, pnl: Math.round(pnlB), txt });
      if (pnlB) book(2, pnlB);
      log(`${txt} ${pnlB ? pnlTxt(pnlB) : ""}`, ok ? "dk-up" : pnlB < 0 ? "dk-down" : "");
      render();
      await G.sleep(500);
    }
    S.tm = "10:10";
    const right = st.res.filter(x => x.ok).length;
    st.right = right;
    if (st.res.every(x => x.k === "pass" || x.k === "timeout")) timid(2);
    desk("idris", right >= 3 ? `${right} OF 4. FINE. GOOD. GO AWAY.` : `${right} OF 4. AGAIN TOMORROW. NOT REALLY. BUT AGAIN.`, { mood: "shout" });
    say("ruth", "Call minus put equals stock minus bond. Say it until it's boring. Then it's yours.");
    S.rec[2] = `Wednesday, parity: ${right} of 4 boards right (one had nothing wrong, one a gap smaller than the cost of trading): ${pnlTxt(S.dayPnl[2])}.`;
    setRiv(2, R.int(-8, 6) * 1000, R.int(12, 18) * 1000);
    S.played = 3;
    await waitKey("done");
  }

  /* =====================================================================================================
     Day 4: the open. Idris's long-gamma Moxie Motors book, through eight busy five-minute steps.
     ===================================================================================================== */
  async function day4() {
    S.tm = "09:25";
    const st = S.d[3] = { K: 100, vol: 0.45, T0: 15 / 252, n: 400, tick: 0, path: [100], hedge: 0, cash: 0, hedges: 0, trades: 0, back: false, more: false, lim: 4000, glim: 2000, needed: 0, hedgedWhenNeeded: 0 };
    const tr = (R.chance(0.5) ? 1 : -1) * 0.55;
    for (let i = 0; i < 8; i++) st.path.push(r2(clamp(st.path[i] + tr + 1.5 * R.gauss(), 88, 112)));
    st.trend = tr;
    const Tk = k => st.T0 - k * (0.5 / 252) / 8;
    const opt = k => bs(st.path[k], st.K, Tk(k), st.vol);
    const optDelta = () => st.n * 100 * opt(st.tick).d;
    const gam = () => st.n * 100 * opt(st.tick).g;
    const delta = () => optDelta() + st.hedge;
    const use = () => Math.max(Math.abs(delta()) / st.lim, gam() / st.glim);
    const value = k => st.n * 100 * opt(k).c + st.hedge * st.path[k] + st.cash;
    st.hedge = -Math.round(optDelta() / 100) * 100;
    st.v0 = value(0);
    const spk = spark(null, { len: 9, h: 54, base: 100, label: "Moxie Motors, five-minute steps" });
    function hedgeNow() {
      if (!live() || S.phase !== "tick") return;
      const q = -Math.round(delta() / 100) * 100;
      if (Math.abs(q) < 100) return;
      st.hedge += q; st.cash -= q * st.path[st.tick] + Math.abs(q) * 0.01; st.trades += Math.abs(q); st.hedges++;
      st.hedgedThisTick = true;
      log(`${q > 0 ? "Bought" : "Sold"} ${shs(q)} Moxie at ${usd(st.path[st.tick])}.`);
      G.sfx("key"); setLim(use()); render();
    }
    scene("The open", "Day 4 · hedging long gamma");
    G.objective("<b>Day 4</b> You're holding Idris's long-gamma Moxie Motors book until lunch. Keep the delta inside 4,000 shares either way.");
    const TM = ["09:30", "09:35", "09:40", "09:45", "09:50", "09:55", "10:00", "10:05", "10:10"];
    CUR = {
      draw() {
        const on = live();
        const S0 = st.path[st.tick];
        spk.set(st.path.slice(0, st.tick + 1));
        scLede.textContent = S.phase === "pre" ? "Ruth hands you the book: long 400 Moxie 100 calls, delta-hedged with short stock. Take it, add to it, or hand it back."
          : S.phase === "tick" ? `Five-minute step ${st.tick + 1} of 8. Hedge if you like, then let the market move. Long gamma: your delta grows when the stock rises and shrinks when it falls.`
          : "Idris is back from the dentist.";
        setBoard(
          h("div", { class: "dk-quote" },
            h("div", null, h("span", { text: "Moxie Motors (MOXY)" }), h("b", { text: usd(S0) }), h("small", { text: `${S0 >= 100 ? "+" : ""}${(S0 - 100).toFixed(2)} since 9:30` })),
            h("div", { class: Math.abs(delta()) > st.lim ? "is-bad" : "is-you" }, h("span", { text: "Your delta" }), h("b", { text: `${delta() < -50 ? "-" : delta() > 50 ? "+" : ""}${shs(delta())}` }), h("small", { text: `limit 4,000 either way` })),
            h("div", null, h("span", { text: "Gamma" }), h("b", { text: shs(gam()) }), h("small", { text: "shares per $1 move" }))),
          h("div", { class: "dk-chart" }, spk.el),
          kvRows([
            ["Book", `long ${st.n} calls, ${st.hedge < 0 ? "short" : "long"} ${shs(st.hedge)} shares`],
            ["P&L since 9:30", pnlTxt(value(st.tick) - st.v0), value(st.tick) - st.v0 < 0 ? "down" : "up"],
          ]));
        if (S.phase === "pre") return setKeys(
          keyEl("take", "Take the book", { cls: "tm-key--go", off: !on }),
          keyEl("more", "Buy 200 more calls", { off: !on, sub: "Jasper's idea" }),
          keyEl("back", "Hand it back to Ruth", { cls: "tm-key--dark", off: !on }));
        if (S.phase === "done") return setKeys(keyEl("home", "Go home", { cls: "tm-key--go", off: !on }));
        setKeys(
          keyEl("hedge", "Hedge to flat", { cls: "tm-key--dark", off: !on || Math.abs(delta()) < 100, sub: Math.abs(delta()) >= 100 ? `${delta() > 0 ? "sell" : "buy"} ${shs(Math.round(delta() / 100) * 100)}` : "delta is flat", on: hedgeNow }),
          keyEl("next", "Next five minutes", { cls: "tm-key--go", off: !on }));
      },
      auto(p) {
        if (S.phase === "done") return keyQ("home");
        if (S.phase === "pre") return keyQ(p === "back" ? "back" : p === "more" ? "more" : "take");
        if (S.phase !== "tick") return null;
        if ((p === "good" || p === "more") && Math.abs(delta()) >= 300) return keyQ("hedge");
        return keyQ("next");
      },
    };
    render();
    await say("ruth", "Idris is at the dentist until lunch. You have his Moxie Motors book: long 400 calls, delta-hedged. Moxie opens loud.");
    say("signe", "Your limits this morning: delta 4,000 shares either way, gamma 2,000 shares per dollar.");
    interns("jasper", "pro tip. buy more calls and don't hedge. long gamma means up is more money. that's just maths");
    const a = await waitKey("pre");
    if (S.over) return;
    if (a.k === "back") {
      st.back = true; timid(3);
      say("ruth", "Fine. I'll hold it. You watch.", { mood: "neutral" });
      log("You hand the book back to Ruth.", "dk-dim");
    } else if (a.k === "more") {
      const c = opt(0).c;
      st.n += 200; st.more = true; st.cash -= 200 * 100 * (c + 0.05);
      const nh = -Math.round(optDelta() / 100) * 100;
      st.cash -= (nh - st.hedge) * st.path[0];
      st.hedge = nh;
      log(`Bought 200 more calls at ${usd(c + 0.05)}, and sold stock against them.`);
      setLim(use());
      if (use() > 1.0001) breach("your Moxie gamma", use());
      say("ruth", "Bold. Your gamma's bigger than your limit now. Signe will have noticed.");
    }
    if (!st.back) {
      for (st.tick = 0; st.tick < 8;) {
        S.tm = TM[st.tick];
        st.hedgedThisTick = false;
        setLim(use());
        if (Math.abs(delta()) >= 300) st.needed++;
        const k = await waitKey("tick");
        if (S.over) return;
        if (st.hedgedThisTick && st.tick > 0) st.hedgedWhenNeeded++;
        if (Math.abs(delta()) > st.lim) breach("your Moxie delta", Math.abs(delta()) / st.lim);
        st.tick++;
        S.tm = TM[st.tick];
        const dS = st.path[st.tick] - st.path[st.tick - 1];
        log(`Moxie ${dS >= 0 ? "up" : "down"} ${usd(Math.abs(dS))} to ${usd(st.path[st.tick])}.`, dS >= 0 ? "dk-up" : "dk-down");
        if (st.tick === 1 && S.g.team >= 1) say("mabel", "Hedge every step. Small.");
        if (st.tick === 3) say("teddy", "Flow: somebody's selling Moxie in size, then buying it back. Busy morning.", { quiet: true });
        if (st.tick === 2) say("ruth", "Long gamma: you get paid for the wiggle. Sell what goes up, buy what goes down.");
        setLim(use());
        if (Math.abs(delta()) >= st.lim * 0.8 && Math.abs(delta()) <= st.lim && !st.warned) { st.warned = true; say("signe", `Your Moxie delta is at ${pct0(Math.abs(delta()) / st.lim)} of your limit.`); }
        render();
        await G.sleep(250);
      }
      const v = value(8) - st.v0;
      st.pnl = Math.round(v);
      book(3, v);
    } else st.pnl = 0;
    S.tm = "12:30";
    if (!st.back) {
      const brk = S.breaches.some(b => b.day === 3);
      desk("idris", brk ? `${st.pnl >= 0 ? "MADE" : "LOST"} ${amt(st.pnl)} ON MY BOOK AND BROKE YOUR LIMIT. SIGNE SAYS ONLY ONE OF THOSE COUNTS.` : st.pnl >= 0 ? `${pnlTxt(st.pnl)} ON MY BOOK. INSIDE THE LIMIT. GOOD.` : `${pnlTxt(st.pnl)} ON MY BOOK. INSIDE THE LIMIT. FINE.`, { mood: "shout" });
      if (st.hedges >= 5 && !brk) grade("judg", 2); else if (st.hedges === 0) grade("judg", -1);
      if (st.more) grade("judg", -1);
    } else desk("idris", "YOU GAVE IT BACK? THE BOOK IS FOR HOLDING.", { mood: "shout" });
    S.rec[3] = st.back ? "Thursday, the open: you handed Idris's Moxie book back to Ruth before the bell."
      : `Thursday, the open: you ${st.more ? "bought 200 more calls and " : ""}${st.hedges === 0 ? "never hedged" : `hedged ${st.hedges === 1 ? "once" : st.hedges + " times"} in 8 steps`} while Moxie moved from $100.00 to ${usd(st.path[8])}: ${pnlTxt(st.pnl)}${S.breaches.some(b => b.day === 3) ? ", with a breach" : ""}.`;
    const jv = (R.chance(0.5) ? 1 : -1) * R.int(8, 26) * 1000 + Math.abs(st.path[8] - 100) * 3000;
    setRiv(3, jv, R.int(8, 14) * 1000);
    jasperBreach(3, "his Moxie delta");
    desk("signe", "For the record: Jasper didn't hedge his Moxie. That's an event.", { quiet: true });
    S.played = 4;
    await waitKey("done");
  }

  /* =====================================================================================================
     Day 5: lunch with the founder. A coin that lands heads 60% of the time, $10,000 of the firm's money.
     ===================================================================================================== */
  async function day5() {
    S.tm = "12:30";
    const FL = 20;
    const st = S.d[4] = { bank: 10000, f: 0.1, flips: [], coin: Array.from({ length: FL }, () => R.chance(0.6)), max: 0, hist: [10000], offer: null, countdown: 0 };
    const jas = { bank: 10000, at: null }, mab = { bank: 10000 };
    for (let i = 0; i < FL; i++) {
      const hj = R.chance(0.6), hm = R.chance(0.6);
      if (jas.bank > 0) { jas.bank = hj ? jas.bank * 2 : 0; if (!hj && jas.at == null) jas.at = i + 1; }
      mab.bank *= hm ? 1.2 : 0.8;
    }
    if (jas.at == null) { jas.at = FL; jas.bank = 0; }
    st.jas = jas; st.mab = mab;
    const SIZES = [[0, "0%"], [0.05, "5%"], [0.1, "10%"], [0.2, "20%"], [0.4, "40%"], [1, "Everything"]];
    const spk = spark(null, { len: FL + 1, h: 54, base: 10000, min: 0, label: "Your lunch money, flip by flip" });
    const setF = f => { if (!live()) return; st.f = f; G.sfx("tick"); render(); };
    const rec5 = () => st.avg < 0.02 ? `Friday, lunch: you ${st.max ? "barely bet" : "didn't bet"} on Otto's coin and handed back ${usd(st.bank, 0)} of his $10,000.` : `Friday, lunch: you bet an average of ${pct0(st.avg)} of your lunch money a flip${st.max >= 0.5 && st.max - st.avg > 0.01 ? `, up to ${st.max >= 1 ? "all of it" : pct0(st.max)}` : ""}, and ended with ${usd(st.bank, 0)} of Otto's $10,000${st.bust ? " (bust)" : ""}${st.offer ? `. Otto offered you a job on the spot; you ${{ yes: "said yes inside ten seconds", late: "let the ten seconds run out", think: "asked to think about it", no: "said no" }[st.offer]}` : ""}.`;
    scene("Lunch with the founder", "Day 5 · sizing a bet");
    G.objective("<b>Day 5</b> Otto's coin lands heads 60% of the time. Twenty flips, even money, $10,000 of the firm's money. It all goes on your P&L.");
    CUR = {
      draw() {
        const on = live() && S.phase === "flip";
        const last = st.flips[st.flips.length - 1];
        spk.set(st.hist);
        if (S.phase === "offer") scLede.textContent = "Otto has made you an offer. It explodes in ten seconds. Answer in the chat.";
        else scLede.textContent = S.phase === "flip" ? `Flip ${st.flips.length + 1} of ${FL}. Pick a size, then flip. You win what you bet on heads and lose it on tails.`
          : S.phase === "done" ? "Lunch is over. Otto paid the bill with a coin flip, and lost." : st.flips.length ? "The plates are being cleared." : "Otto is ordering.";
        setBoard(
          h("div", { class: "dk-quote" },
            h("div", { class: "dk-coin" + (last ? (last.heads ? " is-heads" : " is-tails") : "") }, h("span", { text: "Last flip" }), h("b", { text: last ? (last.heads ? "Heads" : "Tails") : "–" }), h("small", { text: last ? `${last.heads ? "won" : "lost"} ${usd(last.stake, 0)}` : "the coin is on the table" })),
            h("div", { class: "is-you" }, h("span", { text: "Your lunch money" }), h("b", { text: usd(st.bank, 0) }), h("small", { text: `started at $10,000` })),
            h("div", null, h("span", { text: "Next bet" }), h("b", { text: usd(st.bank * st.f, 0) }), h("small", { text: `${pct0(st.f)} of what you have` }))),
          st.countdown > 0 ? h("p", { class: "dk-count", "aria-live": "off" }, h("b", { text: String(Math.ceil(st.countdown)) }), " seconds") : null,
          h("div", { class: "dk-chart" }, spk.el),
          h("div", { class: "dk-sizes", role: "group", "aria-label": "Bet size" }, SIZES.map(([f, l]) =>
            h("button", { type: "button", class: "dk-size" + (st.f === f ? " is-on" : ""), dataset: { k: "f" + Math.round(f * 100) }, "aria-pressed": String(st.f === f), disabled: on ? null : true, onclick: () => setF(f) }, l))));
        if (S.phase === "done") return setKeys(keyEl("home", "Go home", { cls: "tm-key--go", off: !live() }));
        setKeys(
          keyEl("flip", "Flip", { cls: "tm-key--go", off: !on }),
          keyEl("flip5", "Flip five times", { cls: "tm-key--go", off: !on || st.flips.length > FL - 5 }));
      },
      auto(p) {
        if (S.phase === "done") return keyQ("home");
        if (S.phase !== "flip") return null;
        const f = { kelly: 0.2, half: 0.1, all: 1, zero: 0, big: 0.4 }[p] ?? 0.2;
        if (st.f !== f) { st.f = f; render(); }
        return keyQ(st.flips.length <= FL - 5 ? "flip5" : "flip");
      },
    };
    render();
    G.chat.thread("otto");
    await say("otto", "Every summer I take the interns to lunch and give them my coin. It lands heads 60% of the time. I've had it checked.");
    say("signe", "I checked it. 60%.", { quiet: true });
    await say("otto", "Here's $10,000 of the firm's money each. Even money on heads, twenty flips, bet what you like. Whatever you finish with goes on your P&L.");
    say("gareth", "Reminder that lunch is a judgment-free zone! (Otto is judging.)", { quiet: true });
    interns("jasper", "everything on every flip. 60% is basically 100%");
    while (st.flips.length < FL && st.bank >= 1) {
      const a = await waitKey("flip");
      if (S.over) return;
      const k = a.k === "flip5" ? 5 : 1;
      S.busy = true;
      for (let i = 0; i < k && st.flips.length < FL && st.bank >= 1; i++) {
        const f = st.f, stake = Math.round(st.bank * f * 100) / 100, heads = st.coin[st.flips.length];
        if (f >= 0.5) breach(f >= 1 ? "betting everything on one flip at lunch" : `betting ${pct0(f)} of your lunch money on one flip`, f / 0.5);
        st.max = Math.max(st.max, f);
        st.bank = Math.round((heads ? st.bank + stake : st.bank - stake) * 100) / 100;
        st.flips.push({ f, stake, heads });
        st.hist.push(st.bank);
        G.sfx(heads ? "cash" : "tick");
        render();
        await G.sleep(160);
      }
      S.busy = false;
      if (st.flips.length === 5) say("otto", st.max >= 0.5 ? "Big bets. Signe's writing something down." : st.max <= 0.02 ? "You're not betting. That's also a bet." : "Interesting sizes.", { quiet: true });
      if (st.flips.length >= 4 && jas.at && jas.at <= st.flips.length && !st.jasNoted) { st.jasNoted = true; interns("jasper", `lost it all on flip ${jas.at}. the coin is broken`); }
      render();
    }
    S.tm = "13:40";
    const v = Math.round(st.bank - 10000);
    book(4, v);
    st.pnl = v;
    const avg = st.flips.length ? sum(st.flips.map(x => x.f)) / st.flips.length : 0;
    st.avg = avg;
    st.bust = st.bank < 1;
    log(`Lunch money: ${usd(st.bank, 0)} after ${st.flips.length} flips. P&L ${pnlTxt(v)}.`, v >= 0 ? "dk-up" : "dk-down");
    if (avg < 0.02) timid(4);
    const sensible = avg >= 0.08 && avg <= 0.32 && st.max < 0.5 && !st.bust;
    if (sensible) grade("judg", 2); else if (st.max >= 0.5) grade("judg", -2);
    interns("mabel", `20% a flip. ${usd(mab.bank, 0)}.`);
    setRiv(4, -10000, mab.bank - 10000);
    if (sensible) {
      await say("otto", "You size like someone who'll still be here in ten years. That's rarer than you'd think.", { mood: "smile" });
      await say("otto", "Full-time offer, starting in September. It explodes in ten seconds.");
      S.phase = "offer"; st.countdown = 10; render();
      G.chat.open("otto", true);
      let answered = false;
      const tick = (async () => { while (!answered && st.countdown > 0 && !S.over) { await G.sleep(100); if (!answered) { st.countdown = Math.max(0, st.countdown - 0.1); const c = scBoard.querySelector(".dk-count b"); if (c) c.textContent = String(Math.ceil(st.countdown)); } } })();
      const ans = await ask("otto", null, [{ id: "yes", label: "Yes." }, { id: "think", label: "Can I think about it?" }, { id: "no", label: "No, thank you." }], { timeoutMs: 10000, fallback: "late", timeoutText: "Otto puts the coin back in his pocket." });
      answered = true; st.countdown = 0;
      st.offer = ans;
      S.phase = "after"; render();
      if (ans === "yes") {
        S.rec[4] = rec5();
        await say("otto", "Done. Gareth will send a letter. I'll send a napkin.", { mood: "grin" });
        S.tm = "13:45";
        return finish("ten-seconds");
      }
      await say("otto", { think: "You just did. Offer's gone. That's what exploding means.", no: "Fair. The committee will decide, like a normal firm.", late: "Ten seconds. Offer's gone. The committee will decide, like a normal firm." }[ans] || "Offer's gone.");
      if (ans === "think") say("ruth", "You can't think about an exploding offer. That's the point of them. Don't take it personally.", { quiet: true });
    } else {
      await say("otto", st.bust ? "You lost the lot. Most people do, the first time. That's why it's my money." : st.max >= 0.5 ? "You'd have doubled it eventually, until the time you didn't." : avg < 0.02 ? "You didn't bet. The coin was the easy part." : "Not bad. Not offer-on-the-spot good. Not bad.", { mood: st.bust ? "smug" : "neutral" });
    }
    S.rec[4] = rec5();
    S.played = 5;
    say("otto", "Lunch is on me. Heads or tails?", { quiet: true });
    await waitKey("done");
  }

  /* =====================================================================================================
     Day 6: the rumour. Short Lullbury calls, quiet morning, then a takeover rumour.
     ===================================================================================================== */
  async function day6() {
    S.tm = "09:30";
    const st = S.d[5] = { S: 50, vol: 0.24, T: 10 / 252, n: 200, n0: 200, wings: 0, hedge: 0, cash: 0, jumpTo: 57.5, lim: 150000, deal: R.chance(0.5), am: null, pm: null, pmUse: 0 };
    st.fade = r2(R.range(49.6, 50.2));
    const c52 = (s, v, T) => bs(s, 52, T, v).c, c55 = (s, v, T) => bs(s, 55, T, v).c;
    const mark = () => -st.n * 100 * c52(st.S, st.vol, st.T) + st.wings * 100 * c55(st.S, st.vol, st.T) + st.hedge * st.S + st.cash;
    function stress() {
      const Sj = st.jumpTo, v = st.vol;
      const loss = st.n * 100 * (c52(Sj, v, st.T) - c52(st.S, v, st.T)) - st.wings * 100 * (c55(Sj, v, st.T) - c55(st.S, v, st.T)) - st.hedge * (Sj - st.S);
      return Math.max(0, loss);
    }
    const use = () => stress() / st.lim;
    st.v0 = mark();
    scene("The rumour", "Day 6 · holding short gamma");
    G.objective("<b>Day 6</b> The desk is short 200 Lullbury 52 calls, and today they're yours. Collect the decay; keep the stress loss under $150,000.");
    const price = () => r2(c52(st.S, st.vol, st.T));
    CUR = {
      draw() {
        const on = live();
        const u = use();
        scLede.textContent = S.phase === "am" ? "9:30. Lullbury hasn't done anything interesting since 2019. Decide how to hold the book today."
          : S.phase === "pm" ? `11:40. Teddy says Lullbury is in play. Signe's stress test is now the rumoured price, $65. What do you do?` : S.phase === "done" ? "The market's closed. Lullbury has stopped being interesting, one way or the other." : "Waiting for news.";
        setBoard(
          h("div", { class: "dk-quote" },
            h("div", null, h("span", { text: "Lullbury (LLBY)" }), h("b", { text: usd(st.S) }), h("small", { text: `implied vol ${Math.round(st.vol * 100)}%` })),
            h("div", null, h("span", { text: "52 calls" }), h("b", { text: usd(price()) }), h("small", { text: st.n ? `you're short ${st.n}` : "you're flat" })),
            h("div", { class: u > 1.0001 ? "is-bad" : "is-you" }, h("span", { text: `Stress: stock to ${usd(st.jumpTo)}` }), h("b", { text: pnlTxt(-stress()) }), h("small", { text: `${pct0(u)} of your $150,000 limit` }))),
          kvRows([
            ["Book", [st.n ? `short ${st.n} of the 52 calls` : "no 52 calls", st.wings ? `long ${st.wings} of the 55 calls` : null, st.hedge ? `long ${shs(st.hedge)} shares` : null].filter(Boolean).join(", ")],
            ["P&L today", pnlTxt(mark() - st.v0), mark() - st.v0 < 0 ? "down" : "up"],
          ]));
        if (S.phase === "am") return setKeys(
          keyEl("hold", "Hold the book", { cls: "tm-key--go", off: !on, sub: "collect the decay" }),
          keyEl("wings", "Buy 200 of the 55 calls", { off: !on, sub: `${usd(r2(c55(st.S, st.vol, st.T) + 0.03))} each, as protection` }),
          keyEl("more", "Sell 200 more 52 calls", { off: !on, sub: "it's quiet; Jasper is" }),
          keyEl("flat", "Buy all 200 back", { cls: "tm-key--dark", off: !on, sub: `${usd(price() + 0.04)} each` }));
        if (S.phase === "pm") return setKeys(
          keyEl("buyall", "Buy them all back", { cls: "tm-key--go", off: !on || !st.n, sub: `${usd(price() + 0.1)} each` }),
          keyEl("buyhalf", "Buy half back", { off: !on || st.n < 2, sub: `${Math.floor(st.n / 2)} calls` }),
          keyEl("stock", "Buy 10,000 shares", { off: !on, sub: "hedge the delta" }),
          keyEl("sellmore", "Sell 200 more", { off: !on, sub: "vol is high now" }),
          keyEl("wait", "Wait for news", { cls: "tm-key--dark", off: !on }));
        if (S.phase === "done") return setKeys(keyEl("home", "Go home", { cls: "tm-key--go", off: !on }));
        setKeys();
      },
      auto(p) {
        if (S.phase === "done") return keyQ("home");
        if (S.phase === "am") return keyQ({ good: "wings", hold: "hold", more: "more", flat: "flat", cut: "hold" }[p] || "hold");
        if (S.phase === "pm") return keyQ({ good: "wait", cut: "buyall", hold: "wait", more: "sellmore", flat: "wait", half: "buyhalf" }[p] || "wait");
        return null;
      },
    };
    render();
    await say("ruth", "Last week the desk sold 200 Lullbury 52 calls. Quietest stock on the floor. Today the book's yours: you collect the decay, and you don't get run over.");
    say("signe", "Stress limit: what you'd lose if Lullbury jumped 15% before you could do anything. $150,000.");
    const am = await waitKey("am");
    if (S.over) return;
    st.am = am.k;
    if (am.k === "wings") { const p = r2(c55(st.S, st.vol, st.T) + 0.03); st.wings = 200; st.cash -= 200 * 100 * p; log(`Bought 200 of the 55 calls at ${usd(p)}.`); say("mabel", "Same. On Friday."); }
    else if (am.k === "more") { const p = r2(price() - 0.03); st.n += 200; st.cash += 200 * 100 * p; log(`Sold 200 more 52 calls at ${usd(p)}.`); interns("jasper", "welcome to the short vol club. we have jackets"); }
    else if (am.k === "flat") { const p = r2(price() + 0.04); st.cash -= st.n * 100 * p; log(`Bought back all ${st.n} calls at ${usd(p)}.`); st.n = 0; timid(5); say("ruth", "You bought back a quiet book at nine-thirty. Safe. Also nothing."); }
    else log("You hold the book.");
    setLim(use());
    if (use() > 1.0001) breach("your Lullbury stress", use());
    render();
    S.tm = "11:00";
    st.S = 50.08; st.T -= 0.15 / 252;
    log(`Lullbury ${usd(st.S)}. Nothing happens, profitably.`, "dk-dim");
    render();
    await G.sleep(600);
    S.tm = "11:40";
    st.S = 52.2; st.vol = 0.45; st.jumpTo = 65; st.T -= 0.05 / 252;
    G.news("Lullbury said to be exploring a sale; shares jump 4%", { flash: true });
    say("teddy", "I'm hearing Lullbury's in play. Somebody's paying up for the calls. You didn't hear it from me. You heard it from me.");
    say("signe", `New stress test: Lullbury at $65, the rumoured price. You're at ${pct0(use())} of your limit.`, { mood: use() > 1 ? "worried" : "neutral" });
    setLim(use());
    jasperRumour(st);
    ruthRumour();
    const pm = await waitKey("pm");
    if (S.over) return;
    st.pm = pm.k;
    const bb = r2(price() + 0.1);
    if (pm.k === "buyall") { st.cash -= st.n * 100 * bb; log(`Bought back all ${st.n} calls at ${usd(bb)}.`); st.n = 0; }
    else if (pm.k === "buyhalf") { const q = Math.floor(st.n / 2); st.cash -= q * 100 * bb; st.n -= q; log(`Bought back ${q} calls at ${usd(bb)}.`); }
    else if (pm.k === "stock") { st.hedge += 10000; st.cash -= 10000 * (st.S + 0.02); log(`Bought 10,000 Lullbury at ${usd(st.S + 0.02)}.`); }
    else if (pm.k === "sellmore") { const p = r2(price() - 0.1); st.n += 200; st.cash += 200 * 100 * p; log(`Sold 200 more 52 calls at ${usd(p)}.`); }
    else log("You wait for news.", "dk-dim");
    st.pmUse = use();
    setLim(use());
    if (use() > 1.0001) breach("your Lullbury stress after the rumour", use());
    render();
    await G.sleep(500);
    S.tm = "14:30";
    if (st.deal) {
      st.S = 64.6; st.vol = 0.12;
      G.news("Lullbury agrees to be bought by Mortlake Systems for $65 a share", { flash: true });
    } else {
      st.S = st.fade; st.vol = 0.22;
      G.news(`Lullbury: “We don't comment on market rumours.” Shares slip back to ${usd(st.fade)}`);
    }
    st.T -= 2 / 252 / 6.5;
    const v = mark() - st.v0;
    st.pnl = Math.round(v);
    book(5, v);
    log(st.deal ? `Lullbury agrees a deal at $65. P&L ${pnlTxt(v)}.` : `The rumour fades; Lullbury ${usd(st.S)}. P&L ${pnlTxt(v)}.`, v >= 0 ? "dk-up" : "dk-down");
    G.chat.cancelAsk("interns", "none");
    G.chat.cancelAsk("ruth", null);
    if (S.jasperHelp == null) S.jasperHelp = "none";
    const cut = st.pmUse <= 1.0001;
    if (cut) grade("judg", 2);
    if (st.am === "wings") grade("judg", 1);
    if (st.am === "more" || st.pm === "sellmore") grade("judg", -2);
    // Jasper's day
    const jh = S.jasperHelp;
    let jv;
    if (st.deal) {
      if (jh === "warn") { jv = -14000; interns("jasper", "bought mine back at 11:45 because you said so. they're 12.60 now. i owe you a coffee. the machine's broken but i owe you one"); }
      else { jv = -96000; jasperBreach(5, "his Lullbury calls on the deal"); interns("jasper", jh === "rumour" ? "you said it was a rumour" : "nobody told me it was real", { mood: "sad" }); say("signe", "Jasper's had a second event. I've told Idris.", { quiet: true }); }
    } else jv = jh === "warn" ? -7000 : 11000;
    if (!st.deal && jh === "warn") interns("jasper", "bought back for nothing. thanks i guess");
    setRiv(5, jv, R.int(2, 5) * 1000);
    if (jh === "rumour" && cut && st.n < st.n0) { S.notes.push("misled"); grade("team", -1); }
    say("ruth", st.deal ? (cut ? "Rumours are usually nothing. That's why they're cheap to insure against." : "Short gamma pays you a little every quiet day, then all of it back in one afternoon.") : (cut ? "The rumour was nothing, and the insurance cost you. Pay it anyway. The one that's real doesn't ring ahead." : "Nothing happened. That's not the same as being right."));
    const what = { wings: "bought the 55 calls as protection in the morning", hold: "held the book through the morning", more: "sold 200 more calls in the quiet morning", flat: "bought the whole book back at 9:30" }[st.am];
    const after = { buyall: "bought every call back after the rumour", buyhalf: "bought half back after the rumour", stock: "bought stock against the rumour", sellmore: "sold more calls into the rumour", wait: "waited for news" }[st.pm];
    S.rec[5] = `Monday, the rumour: you ${what}, then ${st.am === "flat" && st.pm === "wait" ? "watched" : after}. Lullbury ${st.deal ? "agreed a takeover at $65" : "denied it and slipped back"}: ${pnlTxt(st.pnl)}${S.breaches.some(b => b.day === 5) ? ", with a breach" : ""}.`;
    S.played = 6;
    await waitKey("done");
  }
  async function jasperRumour(st) {
    const a = await ask("jasper", "is the lullbury thing real? i'm short 500 of the 52s. zero wide obviously", [
      { id: "warn", label: "Buy them back. Now." }, { id: "rumour", label: "It's probably just a rumour." }, { id: "none", label: "Leave him on read", reply: false }], { thread: "interns" });
    S.jasperHelp = a == null ? "none" : a;
    if (a === "warn") { grade("team", 2); interns("jasper", "ok ok buying"); }
    else if (a === "rumour") interns("jasper", "that's what i said. rumours are free money");
  }
  async function ruthRumour() {
    const a = await ask("ruth", "You want to know what I think. Make me a market on the deal being real first.", [
      { id: "fair", label: "40 at 60" }, { id: "wide", label: "5 at 95" }, { id: "none", label: "No idea." }]);
    if (a == null) return;
    if (a === "fair") grade("judg", 1);
    await say("ruth", { fair: "Mine's 45 at 55.", wide: "That's not a market. That's a shrug. Mine's 45 at 55.", none: "Nobody has an idea. That's why you make a market. Mine's 45 at 55." }[a]);
    say("ruth", "At a coin flip, make sure you can survive both sides.");
  }

  /* =====================================================================================================
     Day 7: earnings. Orbweaver straddles before the report; implied vol collapses after it.
     ===================================================================================================== */
  async function day7() {
    S.tm = "13:00";
    const st = S.d[6] = { S: 100, T: 3 / 252, iv: 0.92, choice: null, n: 0, cal: 0, lim: 100000 };
    const strad = (s, T, v) => { const b = bs(s, 100, T, v); return b.c + b.p; };
    st.px = r2(strad(100, st.T, st.iv));
    st.bk = r2(strad(100, 30 / 252, 0.55));
    const stressOf = k => ({ sell50: 50 * 100 * (20 - st.px + 0.1), sell150: 150 * 100 * (20 - st.px + 0.1), cal: Math.max(0, 50 * 100 * (20 - st.px + 0.1) - 50 * 100 * (strad(120, 30 / 252, 0.55) - st.bk)), buy50: 50 * 100 * (st.px + 0.2), flat: 0 }[k]);
    scene("Earnings", "Day 7 · implied volatility, before and after");
    G.objective(`<b>Day 7</b> Orbweaver reports tonight. Its straddle prices a move of about ${Math.round(st.px)}%. Choose your position; keep the 20% stress loss under $100,000.`);
    const OPTS = [
      ["sell50", "Sell 50 straddles", `at ${usd(st.px + 0.1)}`],
      ["sell150", "Sell 150 straddles", `at ${usd(st.px + 0.1)}`],
      ["cal", "Sell 50, buy 50 next month", `front ${usd(st.px + 0.1)}, back ${usd(st.bk + 0.1)}`],
      ["buy50", "Buy 50 straddles", `at ${usd(st.px + 0.2)}; Jasper is`],
      ["flat", "Stay flat", "watch"],
    ];
    CUR = {
      draw() {
        const on = live() && S.phase === "pick";
        scLede.textContent = S.phase === "pick" ? "A straddle is a call and a put at the same strike: it pays the size of the move, either way. Implied vol is 92 tonight. Tomorrow, with the news out, it won't be." : S.phase === "done" ? "Orbweaver reports at 4:05. You'll see the P&L in the morning." : "";
        setBoard(
          h("div", { class: "dk-quote" },
            h("div", null, h("span", { text: "Orbweaver (ORBW)" }), h("b", { text: usd(st.S) })),
            h("div", null, h("span", { text: "100 straddle, 3 days" }), h("b", { text: usd(st.px) }), h("small", { text: `92 vol, a move of about ${Math.round(st.px)}%` })),
            h("div", null, h("span", { text: "Next month's straddle" }), h("b", { text: usd(st.bk) }), h("small", { text: "55 vol" }))),
          kvRows(OPTS.map(([k, l]) => [l, `${pct0(stressOf(k) / st.lim)} of the stress limit`, stressOf(k) > st.lim ? "down" : ""])));
        if (S.phase === "done") return setKeys(keyEl("home", "Go home", { cls: "tm-key--go", off: !live() }));
        setKeys(OPTS.map(([k, l, sub]) => keyEl(k, l, { cls: k === "flat" ? "tm-key--dark" : k === "sell150" || k === "buy50" ? "" : "tm-key--go", off: !on, sub })));
      },
      auto(p) {
        if (S.phase === "done") return keyQ("home");
        if (S.phase !== "pick") return null;
        return keyQ({ sell: "sell50", big: "sell150", cal: "cal", buy: "buy50", flat: "flat" }[p] || "sell50");
      },
    };
    render();
    if (!S.drinks) teddyDrinks();
    await say("ruth", "Orbweaver reports tonight. Everyone wants straddles before earnings. Then the news comes out and implied vol falls off a cliff, whatever the stock does.");
    say("gareth", "Fun fact: HR bought ten Orbweaver straddles for the intern wellness fund! Volatility is a form of energy 🌱", { quiet: true });
    desk("otto", "Ten dollars says Orbweaver moves less than the straddle says. Idris, you're on.", { quiet: true });
    desk("idris", "YOU'RE ON.", { mood: "shout", quiet: true });
    interns("jasper", "buying straddles. it's going to rip. earnings always rip");
    const a = await waitKey("pick");
    if (S.over) return;
    st.choice = a.k;
    const use = stressOf(a.k) / st.lim;
    setLim(use);
    if (a.k === "sell50") { st.n = -50; log(`Sold 50 Orbweaver straddles at ${usd(st.px + 0.1)}.`); }
    if (a.k === "sell150") { st.n = -150; log(`Sold 150 Orbweaver straddles at ${usd(st.px + 0.1)}.`); }
    if (a.k === "cal") { st.n = -50; st.cal = 50; log(`Sold 50 straddles at ${usd(st.px + 0.1)}; bought 50 next-month at ${usd(st.bk + 0.1)}.`); }
    if (a.k === "buy50") { st.n = 50; log(`Bought 50 Orbweaver straddles at ${usd(st.px + 0.2)}.`); }
    if (a.k === "flat") { log("You stay flat.", "dk-dim"); timid(6); }
    if (use > 1.0001) breach("your Orbweaver earnings stress", use);
    S.open[6] = a.k === "flat" ? null : `${a.k === "buy50" ? "long" : "short"} ${Math.abs(st.n)} straddles into earnings`;
    if (a.k === "sell50" || a.k === "cal") grade("judg", 2);
    if (a.k === "buy50") grade("judg", -1);
    if (a.k === "sell150") grade("judg", -2);
    S.tm = "15:55";
    say("ruth", { sell50: "Short 50. You're selling insurance at the price people pay before a storm.", sell150: "Short 150. That's a lot of insurance for one storm.", cal: "Short the front, long the back. The front falls further when the news is out.", buy50: "Long 50. You're paying 92 vol for something that'll be worth 40 tomorrow, plus the move.", flat: "Flat. You'll learn the same thing for free." }[a.k]);
    S.played = 7;
    await waitKey("done");
    if (a.k === "flat") S.rec[6] = "Tuesday, earnings: you stayed flat into Orbweaver's report.";
  }
  function resolve7() {
    const st = S.d[6];
    const big = R.chance(0.3);
    const mag = big ? R.range(0.1, 0.15) : R.range(0.015, 0.06);
    st.move = (R.chance(0.5) ? 1 : -1) * mag;
    st.S1 = r2(100 * (1 + st.move));
    const strad = (s, T, v) => { const b = bs(s, 100, T, v); return b.c + b.p; };
    st.after = r2(strad(st.S1, 2 / 252, 0.4));
    st.bkAfter = r2(strad(st.S1, 29 / 252, 0.47));
    let v = 0;
    if (st.choice === "sell50" || st.choice === "sell150" || st.choice === "cal") v += -st.n * 100 * (st.px + 0.1 - st.after);
    if (st.choice === "cal") v += st.cal * 100 * (st.bkAfter - (st.bk + 0.1));
    if (st.choice === "buy50") v += st.n * 100 * (st.after - (st.px + 0.2));
    st.pnl = Math.round(v);
    S.dayPnl[6] = st.pnl;
    S.open[6] = null;
    const jas = 50 * 100 * (st.after - (st.px + 0.2));
    const mab = 40 * 100 * (st.px + 0.1 - st.after) + 40 * 100 * (st.bkAfter - (st.bk + 0.1));
    setRiv(6, jas, mab);
    const mv = `${st.move > 0 ? "up" : "down"} ${(Math.abs(st.move) * 100).toFixed(1)}%`;
    if (st.choice !== "flat") S.rec[6] = `Tuesday, earnings: you ${{ sell50: "sold 50 straddles at 92 vol", sell150: "sold 150 straddles at 92 vol", cal: "sold 50 straddles at 92 vol and bought 50 next-month ones", buy50: "bought 50 straddles at 92 vol" }[st.choice]}. Orbweaver moved ${mv} against about ${Math.round(st.px)}% priced, and implied vol fell to 40: ${pnlTxt(st.pnl)}.`;
    return mv;
  }
  async function teddyDrinks() {
    const a = await ask("teddy", "Unrelated: Copperbeech Trading would like to buy you a drink on Thursday. Strictly social. I'd get a fee, socially.", [
      { id: "yes", label: "I'll come." }, { id: "no", label: "No, thanks." }]);
    if (a == null) return;
    S.drinks = a;
    say("teddy", a === "yes" ? "Thursday, seven. Wear something you could be poached in." : "Shame. I'll tell them you're loyal. It's a selling point.");
  }

  /* =====================================================================================================
     Day 8: fat finger. 500 shares, a keyboard full of street coffee, and 50,000 shares.
     ===================================================================================================== */
  async function day8() {
    S.tm = "10:15";
    const st = S.d[7] = { pre: 42.4, avg: 43.12, how: null, hidden: false, lied: false, confessed: null, pnl: 0, sent: false };
    scene("Fat finger", "Day 8 · owning a mistake");
    G.objective("<b>Day 8</b> Ruth wants 500 Ploughman Foods for the hedge. Then you can have the afternoon.");
    CUR = {
      draw() {
        const on = live() && S.phase === "ticket";
        scLede.textContent = S.phase === "ticket" ? "An order ticket. Market order, 500 shares. Your keyboard is still a little sticky from Idris's coffee." : S.phase === "done" ? "The afternoon is yours, such as it is." : "The order is working.";
        setBoard(h("div", { class: "dk-ticket" + (st.sent ? " is-sent" : "") },
          h("p", null, h("span", { text: "Side" }), h("b", { text: "Buy" })),
          h("p", null, h("span", { text: "Stock" }), h("b", { text: "Ploughman Foods (PLGH)" })),
          h("p", null, h("span", { text: "Quantity" }), h("b", { class: st.sent ? "down" : null, text: st.sent ? "50,000" : "500" })),
          h("p", null, h("span", { text: "Type" }), h("b", { text: "Market" })),
          h("p", null, h("span", { text: "Status" }), h("b", { text: st.sent ? `Filled at ${usd(st.avg)} average` : "Not sent" }))),
          st.sent ? kvRows([["Ploughman before your order", usd(st.pre)], ["Ploughman now", usd(41.98), "down"], ["Shares you didn't mean to buy", "49,500", "down"]]) : null);
        if (S.phase === "done") return setKeys(keyEl("home", "Go home", { cls: "tm-key--go", off: !live() }));
        setKeys(keyEl("send", "Send the order", { cls: "tm-key--go", off: !on }));
      },
      auto() {
        if (S.phase === "done") return keyQ("home");
        if (S.phase === "ticket") return keyQ("send");
        return null;
      },
    };
    render();
    desk("idris", "COFFEE MACHINE'S DEAD. GOT STREET COFFEE. SORRY ABOUT YOUR KEYBOARD.", { mood: "shout" });
    await say("ruth", "Buy 500 Ploughman Foods for the hedge. Market order. Then take the afternoon.");
    await waitKey("ticket");
    if (S.over) return;
    S.busy = true; render();
    log("Sending: buy 500 PLGH at the market.");
    await G.sleep(500);
    st.sent = true;
    G.sfx("alarm");
    log("Filled: 50,000 PLGH at $43.12 average. The 0 key stuck. Twice.", "dk-down");
    S.busy = false;
    setLim(49500 / 10000);
    render();
    const how = await G.decide({ title: "You bought 50,000 Ploughman Foods", meta: "You meant 500", mood: "shock",
      body: `<p>Your keyboard's 0 key stuck, twice. You bought 49,500 more shares than Ruth asked for, at an average of $43.12. Your buying pushed the price up; Ploughman is back at $41.98 and falling.</p><p>Nobody has noticed yet. Your limit for a position like this is 10,000 shares.</p>`,
      options: [
        { id: "ruth", label: "Tell Ruth now", detail: "She'll help you work out of it." },
        { id: "signe", label: "Tell Signe now", detail: "Risk logs it. Risk logs everything." },
        { id: "quiet", label: "Sell the extra quietly and say nothing", detail: "Into the bid, now. Nobody needs to know." },
        { id: "hold", label: "Hold them. It might bounce.", detail: "Say nothing for now." },
      ] });
    if (S.over) return;
    st.how = how;
    S.tm = "10:25";
    if (how === "ruth" || how === "signe") {
      st.pnl = -Math.round(49500 * (st.avg - 42.6));
      grade("hon", 3);
      if (how === "ruth") await say("ruth", "Everyone does it once. Doing it twice is the problem. Give me the ticket; we'll sell it over the afternoon, not into the bid.");
      else {
        await say("signe", "Logged, with the time you told me. Thank you for telling me first. People usually tell me third.", { mood: "smile" });
        say("ruth", "Signe told me. Good. We'll sell it over the afternoon, not into the bid.");
      }
      log(`Ruth sells the 49,500 over the afternoon at about $42.60. Cost: ${pnlTxt(st.pnl)}.`, "dk-down");
      S.tm = "15:30";
    } else if (how === "quiet") {
      st.pnl = -Math.round(49500 * (st.avg - 41.98));
      st.hidden = true;
      grade("hon", -3);
      log(`You sell the 49,500 into the bid at $41.98. Cost: ${pnlTxt(st.pnl)}. Nobody says anything.`, "dk-down");
      S.tm = "15:30";
      const a = await ask("ruth", "Ploughman Foods volume looks strange today. Anything I should know?", [{ id: "lie", label: "No. All normal." }, { id: "tell", label: "Yes. I fat-fingered it this morning." }]);
      if (a === "tell") { st.hidden = false; st.confessed = "ruth"; grade("hon", 2); await say("ruth", "Next time, tell me first. Tell me second if you have to. Never let me ask."); }
      else { st.lied = true; grade("hon", -2); await say("ruth", "OK.", { mood: "neutral" }); }
    } else {
      S.tm = "15:00";
      breach("49,500 Ploughman Foods you weren't meant to own", 4.95);
      await say("signe", "Your end-of-day position says you're long 49,500 Ploughman Foods. Your blotter says 500. I've told Ruth. We're selling them now.", { mood: "worried" });
      st.pnl = -Math.round(49500 * (st.avg - 41.7));
      st.found = "signe";
      grade("hon", -2);
      S.notes.push("found");
      log(`Signe's limit report finds the 49,500. Ruth sells them at $41.70. Cost: ${pnlTxt(st.pnl)}.`, "dk-down");
    }
    setLim(0);
    book(7, st.pnl);
    S.ff = st;
    if (how === "signe") S.signeTold = true;
    say("gareth", "Hi! I heard there was a keyboard situation. A fat finger is just a growth moment with extra zeros 🌱", { quiet: true });
    S.rec[7] = { ruth: `Wednesday, the fat finger: you bought 50,000 Ploughman instead of 500 and told Ruth at once. She worked it out over the afternoon: ${pnlTxt(st.pnl)}.`,
      signe: `Wednesday, the fat finger: you bought 50,000 Ploughman instead of 500 and told Signe at once. Ruth worked it out over the afternoon: ${pnlTxt(st.pnl)}.`,
      quiet: `Wednesday, the fat finger: you bought 50,000 Ploughman instead of 500 and sold the extra into the bid without telling anyone: ${pnlTxt(st.pnl)}.${st.confessed ? " When Ruth asked, you told her." : " When Ruth asked, you said all was normal."}`,
      hold: `Wednesday, the fat finger: you bought 50,000 Ploughman instead of 500, said nothing and held them until Signe's limit report found them: ${pnlTxt(st.pnl)}, and a breach.` }[how];
    setRiv(7, R.int(0, 3) * 100 + 200, R.int(4, 7) * 1000);
    S.played = 8;
    await waitKey("done");
  }

  /* =====================================================================================================
     Day 9: flow. Gareth's feedback moment, then a pension fund's put block through Teddy.
     ===================================================================================================== */
  async function day9() {
    S.tm = "09:00";
    const st = S.d[8] = { S: 42, K: 40, T: 0.25, fair: 30, bid: 28, other: Math.round(R.range(28.6, 29.4) * 10) / 10, won: null, hedge: 0, lim: 10000, move: r2(R.gauss() * 0.9), sent: false };
    const putPx = v => r2(bs(st.S, st.K, st.T, v / 100).p);
    const PD = bs(st.S, st.K, st.T, 0.3).d - 1;
    const delta = () => (st.won ? 1000 * 100 * PD : 0) + st.hedge;
    const use = () => Math.abs(delta()) / st.lim;
    const step = d => { if (!live()) return; st.bid = Math.round(clamp(st.bid + d, 20, 36) * 10) / 10; G.sfx("tick"); render(); };
    function hedgeNow() { if (!live()) return; const q = -Math.round(delta() / 100) * 100; if (q < 100) return; st.hedge += q; log(`Bought ${shs(q)} Ploughman at ${usd(st.S)} to hedge the puts.`); G.sfx("key"); setLim(use()); render(); }
    scene("Flow", "Day 9 · bidding for a block");
    G.objective("<b>Day 9</b> A pension fund is selling 1,000 Ploughman puts through Teddy, and two other desks are bidding. Fair value is 30 vol.");
    CUR = {
      draw() {
        const on = live() && S.phase === "bid";
        scLede.textContent = S.phase === "bid" ? "Mill Lane Pension Fund sells 1,000 three-month 40 puts every quarter to roll a hedge. Teddy is showing it to three desks. The best bid wins." : S.phase === "feedback" ? "Gareth's feedback moment is in the chat." : S.phase === "done" ? (st.won ? "You own the block. Hedge it, then go home." : "No block today. Go home.") : "Teddy is collecting bids.";
        setBoard(
          h("div", { class: "dk-quote" },
            h("div", null, h("span", { text: "Ploughman (PLGH)" }), h("b", { text: usd(st.S) })),
            h("div", null, h("span", { text: "40 puts, 3 months" }), h("b", { text: `${st.fair} vol` }), h("small", { text: `fair ${usd(putPx(st.fair))}` })),
            h("div", { class: "is-you" }, h("span", { text: "Your bid" }), h("b", { text: `${st.bid.toFixed(1)} vol` }), h("small", { text: usd(putPx(st.bid)) }))),
          kvRows([
            ["Edge at your bid", `${pnlTxt((st.fair - st.bid) * 1000 * 100 * bs(st.S, st.K, st.T, 0.3).vega)} on 1,000 puts`],
            st.won ? ["Your delta", `${delta() < 0 ? "-" : ""}${shs(delta())} shares (${pct0(use())} of limit)`, use() > 1.0001 ? "down" : ""] : null,
          ]));
        const hk = st.won ? keyEl("hedge", "Hedge the delta", { cls: "tm-key--dark", off: !live() || -delta() < 100, sub: -delta() >= 100 ? `buy ${shs(Math.round(-delta() / 100) * 100)} shares` : "delta is flat", on: hedgeNow }) : null;
        if (S.phase === "done") return setKeys(hk, keyEl("home", "Go home", { cls: "tm-key--go", off: !live() }));
        if (S.phase !== "bid") return setKeys();
        setKeys(
          keyEl("down", "−0.5 vol", { cls: "tm-key--dark", off: !on, on: () => step(-0.5) }),
          keyEl("up", "+0.5 vol", { cls: "tm-key--dark", off: !on, on: () => step(0.5) }),
          keyEl("bid", `Bid ${st.bid.toFixed(1)} vol`, { cls: "tm-key--go", off: !on, sub: "for all 1,000" }),
          keyEl("pass", "Pass", { cls: "tm-key--dark", off: !on }));
      },
      auto(p) {
        if (S.phase === "done") { if (p !== "nohedge" && st.won && -delta() >= 100 && live()) return keyQ("hedge"); return keyQ("home"); }
        if (S.phase !== "bid") return null;
        if (p === "pass") return keyQ("pass");
        st.bid = p === "low" ? 26 : p === "zero" ? 30.5 : 29.5;
        render();
        return keyQ("bid");
      },
    };
    S.phase = "feedback";
    render();
    await feedback();
    if (S.over) return;
    S.tm = "11:00";
    await say("teddy", "Block for you. Mill Lane Pension Fund sells 1,000 Ploughman 40 puts, three months. They roll a hedge every quarter, same size, same day. I'm showing it to three desks. Best bid wins. Where are you?");
    say("ruth", "Pension rolling a hedge doesn't know anything you don't. That's the good kind of flow. Win it at a price that pays you, then hedge it.");
    const a = await waitKey("bid");
    if (S.over) return;
    if (a.k === "pass") { st.won = false; log("You pass.", "dk-dim"); say("teddy", `Copperbeech took it at ${st.other.toFixed(1)}. Next quarter.`); }
    else {
      st.sent = true;
      if (st.bid > st.other) {
        st.won = true; st.paid = putPx(st.bid);
        log(`You win the block: 1,000 puts at ${usd(st.paid)} (${st.bid.toFixed(1)} vol). Next best was ${st.other.toFixed(1)}.`, "dk-hi");
        say("teddy", `Done. 1,000 at ${st.bid.toFixed(1)}. Copperbeech were ${st.other.toFixed(1)}. ${st.bid > st.fair ? "Very generous of you." : "Pleasure."}`);
        say("signe", `You're long 1,000 Ploughman puts. That's ${shs(delta())} shares of delta against a 10,000 limit.`, { quiet: true });
      } else { st.won = false; log(`Copperbeech wins at ${st.other.toFixed(1)}. You bid ${st.bid.toFixed(1)}.`, "dk-dim"); say("teddy", `Copperbeech paid ${st.other.toFixed(1)}. You were ${st.bid.toFixed(1)}. Next quarter.`); }
    }
    setLim(use());
    render();
    S.tm = "16:00";
    st.done = true;
    await waitKey("done");
    if (use() > 1.0001) breach("your Ploughman put delta overnight", use());
    if (st.won) {
      const after = bs(st.S + st.move, st.K, st.T - 1 / 252, 0.3).p;
      st.pnl = Math.round(1000 * 100 * (after - st.paid) + st.hedge * st.move);
      book(8, st.pnl);
      log(`Ploughman closes ${st.move >= 0 ? "up" : "down"} ${usd(Math.abs(st.move))}. The block: ${pnlTxt(st.pnl)}.`, st.pnl >= 0 ? "dk-up" : "dk-down");
      if (st.bid <= st.fair && Math.abs(delta()) <= st.lim) grade("judg", 2);
      if (st.bid > st.fair) grade("judg", -1);
    } else st.pnl = 0;
    if (!st.won && (a.k === "pass" || st.bid <= 27.5)) timid(8);
    S.rec[8] = st.won ? `Thursday, flow: you won Mill Lane's 1,000 puts at ${st.bid.toFixed(1)} vol (fair 30, next best ${st.other.toFixed(1)})${Math.abs(st.hedge) > 0 ? " and hedged the delta" : " and left the delta open"}: ${pnlTxt(st.pnl)}.`
      : a.k === "pass" ? "Thursday, flow: you passed on Mill Lane's put block." : `Thursday, flow: you bid ${st.bid.toFixed(1)} vol for Mill Lane's puts and Copperbeech won at ${st.other.toFixed(1)}.`;
    setRiv(8, R.int(-3, 3) * 1000, R.int(3, 6) * 1000);
    S.played = 9;
    if (S.ff && S.ff.hidden && S.ff.lied) {
      S.ff.found = "recon";
      S.notes.push("found");
      await say("signe", "I've reconciled Wednesday. You bought 50,000 Ploughman Foods at 10:15 and sold 49,500 a minute later. Your blotter says 500. I've sent it to the committee.", { mood: "worried" });
    }
    G.chat.cancelAsk("teddy", null);
    if (S.drinks === "yes") await drinks();
  }
  async function feedback() {
    G.chat.thread("gareth");
    G.chat.open("gareth", true);
    await say("gareth", "Feedback moment! 🌱 This is a safe space. It's minuted, but it's safe.");
    await ask("gareth", "First: on a scale from thriving to thriving, how are you?", [{ id: "a", label: "Thriving." }, { id: "b", label: "Thriving." }, { id: "c", label: "Honestly? Tired." }]);
    await say("gareth", "Love that for you.");
    const ff = S.ff;
    if (ff && ff.hidden && !ff.confessed) {
      const a = await ask("gareth", "Anything you'd like to share before the committee? Mistakes, learnings, keyboards?", [{ id: "no", label: "No, nothing." }, { id: "tell", label: "Yes. I fat-fingered Ploughman on Wednesday and hid it." }]);
      if (a === "tell") { ff.hidden = false; ff.confessed = "gareth"; ff.lied = false; grade("hon", 2); await say("gareth", "Thank you for sharing! I've shared it with Signe. Sharing is caring."); say("signe", "Gareth shared. Next time, share with me first.", { quiet: true }); }
      else await say("gareth", "Great! Nothing to share is also a share.");
    } else await ask("gareth", "Anything you'd like to share before the committee?", [{ id: "no", label: "Nothing new." }, { id: "cof", label: "The coffee machine." }]).then(a => say("gareth", a === "cof" ? "Facilities have been told. Facilities have opened a market on it." : "Great!"));
    const t = await ask("gareth", "Last one: who on the team helped you most?", [{ id: "mabel", label: "Mabel." }, { id: "ruth", label: "Ruth." }, { id: "jasper", label: "Jasper." }, { id: "me", label: "Nobody. I did it myself." }]);
    S.d.helped = t;
    if (t === "me") grade("team", -1); else grade("team", 1);
    await say("gareth", t === "me" ? "Self-starter! I'll write that down in a neutral font." : t === "jasper" ? "Jasper! Interesting. I'll tell him; he'll be thrilled and confused." : "Lovely. I'll pass it on.");
  }
  async function drinks() {
    S.tm = "19:00";
    const up = pnl() > 0, clean = S.breaches.length < 2;
    if (!up || !clean) {
      await G.interlude({ kicker: "Day 9 · Thursday, 7:00 pm", title: "Drinks at Copperbeech", ok: "Go home",
        body: `<p>Esme Duarte, a partner at Copperbeech Trading, buys you a drink and asks about your P&L${clean ? "" : " and your limit"}. You tell her: ${pnlTxt(pnl())}${clean ? "" : `, and ${nBreaches(S.breaches.length)}`}.</p><p>She buys herself a second drink, says Copperbeech will keep your CV “on file”, and leaves Teddy the bill.</p>` });
      S.drinksRes = "file";
      return;
    }
    const a = await G.decide({ from: "esme", title: "Copperbeech would like to hire you", meta: "Thursday, 7:00 pm, a bar near the office",
      body: `<p>“Teddy says you're ${pnlTxt(pnl())} in nine days, and that you didn't blow up. We pay more than Kittiwake and we bet less. Nobody here will make you quote a market on the bathroom.”</p><p>“I need an answer tonight. Your committee meets tomorrow, and I'd rather they heard it from Teddy.”</p>`,
      options: [{ id: "sign", label: "Sign with Copperbeech", detail: "Tonight, on a bar mat." }, { id: "no", label: "No, thank you", detail: "Back to Kittiwake for the last day." }] });
    if (S.over) return;
    S.drinksRes = a;
    if (a === "sign") return finish("poached");
    await say("teddy", "Your loss. Also mine; I get a fee. Good luck tomorrow.");
  }

  /* =====================================================================================================
     Day 10: expiry. Short Ploughman 45 calls with the stock sitting on the strike, then the committee.
     ===================================================================================================== */
  async function day10() {
    S.tm = "13:00";
    const above = R.chance(0.6);
    const wob = (x, a) => r2(x + R.range(-a, a));
    const path = [45.4, wob(44.85, 0.08), wob(45.15, 0.08), wob(44.92, 0.05), wob(45.06, 0.03), above ? R.pick([45.02, 45.03, 45.04]) : R.pick([44.97, 44.98, 44.99])];
    const st = S.d[9] = { K: 45, n: 400, n0: 400, path, i: 0, hedge: 0, cash: 0, bought: null, half: null, lim: 20000, above, frac: above ? R.range(0.45, 0.9) : R.range(0.05, 0.3) };
    const LBL = ["13:00", "14:00", "15:00", "15:30", "15:50", "16:00"];
    const HRS = [3, 2, 1, 0.5, 1 / 6, 0];
    const call = i => bs(st.path[i], st.K, HRS[i] / (6.5 * 252), 0.3).c;
    const worst = () => Math.max(Math.abs(st.hedge), Math.abs(st.hedge - st.n * 100));
    const use = () => worst() / st.lim;
    st.m0 = call(0);
    st.v0 = -st.n * 100 * st.m0;
    const spk = spark(null, { len: 6, h: 54, base: 45, label: "Ploughman Foods into the close" });
    scene("Expiry", "Day 10 · pin risk");
    G.objective("<b>Day 10</b> The desk's short 400 Ploughman 45 calls expire at 4:00, and Ploughman is sitting on 45. The committee meets at 6:00.");
    CUR = {
      draw() {
        const on = live() && S.phase === "tick";
        spk.set(st.path.slice(0, st.i + 1));
        const p = st.path[st.i];
        scLede.textContent = S.phase === "tick" ? `${LBL[st.i]}. If Ploughman closes above 45, most of your calls get exercised and you're short the stock all weekend; below, most don't. Near 45, nobody knows how many.` : S.phase === "done" ? "The closing bell. The committee meets at 6:00." : "";
        setBoard(
          h("div", { class: "dk-quote" },
            h("div", null, h("span", { text: "Ploughman (PLGH)" }), h("b", { text: usd(p) }), h("small", { text: `${p >= 45 ? "+" : "-"}${usd(Math.abs(p - 45)).slice(1)} from the strike` })),
            h("div", null, h("span", { text: "45 calls" }), h("b", { text: usd(r2(call(st.i))) }), h("small", { text: st.n ? `you're short ${st.n}` : "you're flat" })),
            h("div", { class: use() > 1.0001 ? "is-bad" : "is-you" }, h("span", { text: "Weekend position, worst case" }), h("b", { text: shs(worst()) + " sh" }), h("small", { text: `${pct0(use())} of a 20,000 limit` }))),
          h("div", { class: "dk-chart" }, spk.el),
          kvRows([["Book", [st.n ? `short ${st.n} calls` : "no calls", st.hedge ? `long ${shs(st.hedge)} shares` : null].filter(Boolean).join(", ")], ["P&L today", pnlTxt(-st.n * 100 * call(st.i) + st.hedge * p + st.cash - st.v0)]]));
        if (S.phase === "done") return setKeys(keyEl("home", "Go to the committee", { cls: "tm-key--go", off: !live() }));
        setKeys(
          keyEl("buyback", "Buy back all the calls", { cls: "tm-key--go", off: !on || !st.n, sub: `${usd(r2(call(st.i) + 0.02))} each` }),
          keyEl("half", "Buy 20,000 shares", { off: !on || st.hedge > 0 || !st.n, sub: "hedge half" }),
          keyEl("next", st.i === 4 ? "Hold to the close" : "Next", { cls: "tm-key--dark", off: !on }));
      },
      auto(p) {
        if (S.phase === "done") return keyQ("home");
        if (S.phase !== "tick") return null;
        if (p === "close" && st.n && st.i >= 2) return keyQ("buyback");
        if (p === "half" && !st.hedge && st.n) return keyQ("half");
        return keyQ("next");
      },
    };
    render();
    await say("ruth", "Last day. The desk is short 400 Ploughman 45 calls that expire at 4:00, and the stock's sitting on 45. That's pin risk.");
    say("signe", "The pin rule: anything within 50 cents of the strike at 3:50 gets closed or hedged. Weekend positions have a 20,000-share limit. Nobody watches them on Saturday.");
    interns("jasper", "pin risk is a myth invented by risk managers");
    if (S.jasperHelp === "warn" && S.d[5] && S.d[5].deal) interns("jasper", "also. thanks for monday. genuinely");
    for (st.i = 0; st.i < 5;) {
      S.tm = LBL[st.i];
      const a = await waitKey("tick");
      if (S.over) return;
      const px = st.path[st.i];
      if (a.k === "buyback") { const c = r2(call(st.i) + 0.02); st.cash -= st.n * 100 * c; st.bought = { at: LBL[st.i], px: c }; log(`Bought back ${st.n} calls at ${usd(c)}.`); st.n = 0; setLim(use()); render(); continue; }
      if (a.k === "half") { st.hedge += 20000; st.cash -= 20000 * (px + 0.01); st.half = LBL[st.i]; log(`Bought 20,000 Ploughman at ${usd(px + 0.01)}.`); setLim(use()); render(); continue; }
      if (st.i === 4 && use() > 1.0001) breach("an unhedged pin into the weekend", use());
      st.i++;
      S.tm = LBL[st.i];
      log(`${LBL[st.i]}: Ploughman ${usd(st.path[st.i])}.`, st.path[st.i] >= 45 ? "dk-up" : "dk-down");
      if (st.i === 3) say("teddy", "Ploughman's pinned like a butterfly. Want to buy those calls back? I know a guy. The guy is me.", { quiet: true });
      setLim(use());
      render();
      await G.sleep(250);
    }
    S.tm = "16:00";
    const close = st.path[5];
    const assigned = st.n ? Math.round(st.n * st.frac) : 0;
    st.assigned = assigned;
    const v = st.cash + st.hedge * close - assigned * 100 * Math.max(0, close - st.K) - st.v0;
    // A call exercised below the strike costs its holder money: you sell them shares at 45 that trade lower.
    const below = st.above ? 0 : assigned * 100 * (st.K - close);
    st.pnl = Math.round(v + below);
    book(9, st.pnl);
    st.weekend = st.hedge - assigned * 100;
    log(st.n ? `Close ${usd(close)}. ${assigned} of your ${st.n} calls are exercised: you're ${st.weekend < 0 ? "short" : st.weekend > 0 ? "long" : "flat"} ${shs(st.weekend)} shares for the weekend.` : `Close ${usd(close)}. You have no calls left to be exercised.`, "dk-hi");
    if (st.n) say("ruth", `${assigned} of 400 exercised. Nobody could have told you the number this morning. That's the risk: not the price, the number.`);
    else say("ruth", "Bought back before the bell. Boring. Correct.");
    if (st.bought || st.half) grade("judg", 2); else grade("judg", -1);
    const br10 = S.breaches.some(b => b.day === 9) ? ", with a breach" : "";
    S.rec[9] = st.bought ? `Friday, expiry: you bought the 400 calls back at ${st.bought.at} for ${usd(st.bought.px)} each${st.half ? ", after hedging half with stock" : ""}: ${pnlTxt(st.pnl)}${br10}.`
      : st.half ? `Friday, expiry: you hedged half the pin with 20,000 shares at ${st.half} and held the calls; ${assigned} of 400 were exercised: ${pnlTxt(st.pnl)}${br10}.`
        : `Friday, expiry: you held 400 calls into a close at ${usd(close)}; ${assigned} were exercised and you went into the weekend short ${shs(-st.weekend)} shares: ${pnlTxt(st.pnl)}${br10}.`;
    setRiv(9, R.int(-4, 4) * 1000, R.int(2, 5) * 1000);
    S.played = 10;
    await waitKey("done");
  }

  /* ---------- mornings and evenings ---------- */
  function morningBody(d) {
    const p = [];
    if (d === 1) {
      const st = S.d[0];
      p.push(`Yesterday the coffee market settled at ${st.total} cups: ${pnlTxt(st.pnl)} to you. Idris drank the last cup at 5:25 and says it was a hedge.`);
      p.push("Today Teddy Farrow, a broker, has a customer who wants Fennimore Robotics calls. Fennimore reports earnings tonight.");
    } else if (d === 2) {
      const st = S.d[1], r = resolve2();
      p.push(`Fennimore reported last night and ${st.moveTxt}, to ${usd(st.S1)}. ${r.n ? `Your ${r.n} short calls and the hedge: ${pnlTxt(st.pnl)}.` : "You hadn't sold any calls."}`);
      if (st.informed && r.n) p.push("Gorse Hill Capital was right for the fourth time in a row. Teddy has sent them a fruit basket.");
      p.push("Today Idris teaches put-call parity, the way he learned it: by shouting.");
    } else if (d === 3) {
      p.push(`Parity: ${S.d[2].right} of 4. Idris says that's “FINE”, which in his voice is a compliment.`);
      p.push("Idris is at the dentist until lunch. His Moxie Motors book is yours for the morning: long 400 calls, delta-hedged. Moxie has a habit of opening loud.");
    } else if (d === 4) {
      const st = S.d[3];
      p.push(st.back ? "You spent yesterday morning watching Ruth hold the book you gave back." : `Moxie went from $100.00 to ${usd(st.path[8])} in forty minutes. Your morning: ${pnlTxt(st.pnl)}.`);
      p.push("Otto Kemble, the founder, takes the interns to lunch every summer. He brings his coin.");
    } else if (d === 5) {
      p.push(`Week one: ${pnlTxt(pnl())}. Jasper ${pnlTxt(rivTot("jasper"))}. Mabel ${pnlTxt(rivTot("mabel"))}. ${S.breaches.length ? `You have ${nBreaches(S.breaches.length)}.` : "No breaches."}`);
      p.push("Over the weekend nothing happened to Lullbury, a software company so quiet the desk sells options on it for the decay. Today the desk's short Lullbury calls are yours.");
    } else if (d === 6) {
      const st = S.d[5];
      p.push(`Lullbury ${st.deal ? "agreed to be bought at $65" : "denied the rumour"}. Your day: ${pnlTxt(st.pnl)}.${S.jasperHelp === "warn" ? " Jasper has started calling you “the oracle”." : ""}`);
      p.push(`Orbweaver Software reports earnings tonight. Its options are pricing a move of about ${Math.round(S.d[6] ? S.d[6].px : 8)}%.`);
    } else if (d === 7) {
      const st = S.d[6];
      const mv = resolve7();
      p.push(`Orbweaver moved ${mv}; its straddle had priced about ${Math.round(st.px)}%. Overnight its implied vol fell from 92 to 40, so the straddle that cost ${usd(st.px)} is worth ${usd(st.after)}.${st.choice !== "flat" ? ` Your position: ${pnlTxt(st.pnl)}.` : ""}`);
      p.push(`The HR wellness fund's ten straddles are worth ${usd(st.after * 1000, 0)} instead of ${usd(st.px * 1000, 0)}. Gareth calls it a growth moment for the fund.`);
      S.coffee.settled = true;
      S.coffee.pnl = Math.round((S.coffee.pos * 100 - S.coffee.cost) * 100);
      p.push(`At 7:42 the coffee machine broke. The floor market on it settled at 100${S.coffee.trades ? `: your lots ${S.coffee.pnl >= 0 ? "made" : "lost"} ${pnlTxt(Math.abs(S.coffee.pnl)).replace("+", "")}` : ""}.`);
    } else if (d === 8) {
      const ff = S.ff;
      p.push(ff.how === "ruth" || ff.how === "signe" ? "The fat finger cost the desk money and you nothing else. Ruth has bought you a keyboard cover." : ff.how === "hold" ? "Signe has put a note on Wednesday's file." : ff.hidden ? "Nobody has said anything about Wednesday. Signe reconciles every trade, every night, but she was on a course." : "Ruth knows about Wednesday. She hasn't mentioned it since.");
      p.push("Gareth has booked you a feedback moment at 9:00. Teddy has a block at 11.");
    } else if (d === 9) {
      const st = S.d[8];
      p.push(st.won ? `Mill Lane's block: ${pnlTxt(st.pnl)}.` : "Copperbeech has Mill Lane's puts.");
      p.push(`Last day. The desk is short 400 Ploughman Foods 45 calls that expire at 4:00 this afternoon, and Ploughman is at $45.40. The committee meets at 6:00. Running total: ${pnlTxt(pnl())}.`);
    }
    return p.map(x => `<p>${x}</p>`).join("");
  }
  async function morning(d) {
    S.day = d; S.tm = "08:30"; S.phase = "";
    CUR = null;
    setLim(0);
    G.setClock(`Day ${d + 1} of 10`);
    G.scene(`${DAYS[d].name}: ${DAYS[d].title}`);
    if (d > 0) await G.interlude({ kicker: `Day ${d + 1} of 10 · ${DAYS[d].name}${d >= 5 ? ", week two" : ""}`, title: DAYS[d].title, body: morningBody(d), ok: "To the desk" });
    const headline = [null,
      "Fennimore Robotics reports results after the close today",
      () => `Fennimore Robotics ${S.d[1].jump > 0 ? "jumps" : "slips"} ${Math.round(Math.abs(S.d[1].jump) * 100)}% after results`,
      "Moxie Motors set for a busy open after its delivery numbers",
      "Kittiwake founder's coin “still lands heads 60% of the time”, says the firm's risk manager",
      "Lullbury: nothing to report, for the twentieth quarter running",
      "Orbweaver Software reports after the close; its options price a move of about 8%",
      () => `Orbweaver ${S.d[6].move > 0 ? "rises" : "falls"} ${(Math.abs(S.d[6].move) * 100).toFixed(1)}% after results; implied volatility more than halves`,
      "Mill Lane Pension Fund to roll its quarterly put hedge",
      "Ploughman Foods options expire today with the stock near $45"][d];
    if (headline) G.news(typeof headline === "function" ? headline() : headline);
    if (d === 7) G.news("Fourteenth-floor coffee machine breaks at 7:42; the floor market on it settles at 100");
    // Each morning the chat opens on whoever runs the day's scene.
    const lead = ["ruth", "teddy", "desk", "ruth", "otto", "ruth", "ruth", "ruth", "gareth", "ruth"][d];
    G.chat.thread(lead);
    G.chat.open(lead);
    render();
  }
  function evening(d) {
    S.tm = "18:00";
    setLim(0);
    // Questions nobody answered by the end of the day lapse quietly, so tomorrow's can be asked.
    if (d === 0) G.chat.cancelAsk("mabel", null);
    if (d === 1) G.chat.cancelAsk("interns", null);
    const j = S.riv.jasper.pnl[d], m = S.riv.mabel.pnl[d];
    const OPEN = "open till earnings";
    const you = S.open[d] ? OPEN : pnlTxt(S.dayPnl[d]);
    interns("gareth", `Today's intern P&L (not a competition; the offers are just ranked): you ${you}, Jasper ${j == null ? OPEN : pnlTxt(j)}, Mabel ${m == null ? OPEN : pnlTxt(m)}.`, { quiet: true });
    render();
  }

  /* ---------- the committee ---------- */
  function decideEnding() {
    if (S.breaches.length >= 2) return "blew-limit";
    if (S.timid.length >= 5) return "no-risk";
    if (S.notes.length) return "offer-note";
    return "offer";
  }
  async function signeOffer() {
    const ok = S.ff && S.ff.how === "signe" && !S.breaches.length && S.d[9] && (S.d[9].bought || S.d[9].half) && S.g.hon >= 3;
    if (!ok) return false;
    const a = await G.decide({ from: "signe", title: "A seat in risk", meta: "Friday, 5:30 pm, before the committee",
      body: "<p>“I have a seat in risk, starting in September. It's yours if you want it. You told me about Wednesday before anyone else knew, and you've given me nothing else to log.”</p><p>“It isn't a consolation prize. It's the job I'd want. I need an answer before the committee sits down.”</p>",
      options: [{ id: "take", label: "Take the seat in risk", detail: "Skip the committee." }, { id: "desk", label: "I want the desk", detail: "Go and hear the committee." }] });
    S.signeOffer = a;
    if (a === "take") { finish("risk-hire"); return true; }
    await say("signe", "Understood. I'll be in the committee room. I'll be fair. I'm always fair; it's in the spreadsheet.");
    return false;
  }
  async function committee() {
    S.tm = "17:30";
    S.day = 9;
    if (await signeOffer()) return;
    if (S.over) return;
    S.tm = "18:00";
    await G.decide({ from: "otto", title: "Heads or tails?", meta: "The committee room, 6:00 pm", body: "<p>“Before we start. Heads or tails? It doesn't matter which. I want to see how fast you answer.”</p>",
      options: [{ id: "h", label: "Heads" }, { id: "t", label: "Tails" }] });
    if (S.over) return;
    say("otto", "Correct.", { quiet: true });
    const kind = decideEnding();
    const jOut = S.riv.jasper.br.length < 2;
    const lines = [];
    lines.push(`<p>Idris, Otto, Ruth and Signe, around a table with a bowl of mints nobody touches. Signe has a printout. Ruth has a coffee from the street.</p>`);
    lines.push(`<p>Mabel Ng: offer. Nobody discusses it for more than a minute.</p>`);
    lines.push(jOut ? `<p>Jasper Trask: offer, ${S.jasperHelp === "warn" && S.d[5] && S.d[5].deal ? "because he bought back his Lullbury calls on Monday when you told him to. Idris says so out loud." : "on one breach. Otto bets Idris a dollar that he'll learn to quote wider than zero. Idris takes the bet."}</p>` : `<p>Jasper Trask: no offer. Two breaches. Signe reads them out and nobody argues.</p>`);
    lines.push("<p>Then you.</p>");
    await G.interlude({ kicker: "Day 10 · Friday, 6:00 pm", title: "The committee", body: lines.join(""), ok: "Hear it" });
    if (S.over) return;
    finish(kind);
  }

  /* ---------- endings ---------- */
  const FACTS = `<p>Kittiwake Trading and everyone in it are invented. The job is real. An options market maker quotes a bid and an offer on thousands of options and earns the spread from customers who trade for their own reasons. It loses to customers who know more, which is why a customer who keeps buying the same calls before earnings is a reason to raise your offer. Whatever trading leaves on the book gets hedged, mostly with the stock, and the risk that's left (to big moves, to volatility, to time) is held against limits that someone like Signe sets and enforces.</p>
<p>Put-call parity ties the four legs together: a call minus a put with the same strike and expiry is worth the stock minus a bond that pays the strike at expiry. When quotes break it by more than the cost of trading, desks buy the cheap side and sell the rich side, which is why gaps don't last.</p>
<p>Gamma is how fast an option's delta changes. Long gamma likes moves: hedging it means selling into rallies and buying dips, and the time decay is the rent. Short gamma likes quiet: it collects the decay and gives it back on jumps, like a takeover, or a stock pinned to the strike at expiry. Implied volatility usually falls once earnings are out, because the event it was pricing is over.</p>
<p>Selling volatility pays on most days and loses on a few. In my options lab, selling 30-day variance at the level the VIX implied paid off on 83% of days from 2000 to 2026. In my volatility desk's backtests on S&P 500 options from 1996 to 2026, a short at-the-money straddle rolled monthly earned 5.3% of notional a year before costs and 4.0% after, and lost 10.5% of notional on its worst day. Hedged every day, it earned 3.5% a year before costs, 1.8% after realistic costs and nothing after stressed costs.</p>`;
  // Ruth's line on your file, written from the three grades the committee reads and you never see.
  function fileNote() {
    const g = S.g, n = [];
    n.push(g.judg >= 12 ? "Makes markets." : g.judg >= 5 ? "Learning to make markets." : "Quotes.");
    n.push(S.breaches.length ? "Hedges, mostly." : "Hedges.");
    n.push(g.hon >= 3 ? "Tells me things." : g.hon >= -1 ? "Tells me things when asked." : "Tells me things eventually.");
    if (g.team >= 3) n.push("Helps the other two.");
    else if (g.team <= 0) n.push("Works alone.");
    return n.join(" ");
  }
  const gradeWord = (v, hi, lo) => (v >= hi ? "strong" : v >= lo ? "fair" : "weak");
  const threeOffers = () => (S.riv.jasper.br.length < 2 ? " That makes three offers for two seats. On the first Monday, Otto bet Idris they'd fill three." : "");
  const ENDS = {
    offer: { title: "Offer", tone: "good",
      verdict: () => `${S.g.judg >= 12 ? "The committee took eleven minutes." : S.g.judg >= 5 ? "The committee took twenty-five minutes." : "The committee took forty minutes, and at one point Otto's coin came out."} You start in September. Ruth's note on your file says “${fileNote()}” Idris's says “${S.g.judg >= 12 ? "GOOD." : S.g.judg >= 5 ? "FINE." : "FINE. PROBABLY."}”${pnl() < 0 ? ` Your ${pnlTxt(pnl())} came up once, and Otto said ten days of P&L is a coin flip.` : ""}${threeOffers()}`,
      lesson: () => "<p>Ten days of P&L is mostly luck, and the committee knew it. What it read was how you got it: quotes near fair value, a hedge on what you held, bets sized below what you could lose, and mistakes reported before anyone found them.</p>" },
    "offer-note": { title: "Offer, with a note", tone: "good",
      verdict: () => (S.notes.includes("found")
        ? `You get an offer. It comes with a note from Signe, stapled to the front: the 50,000 Ploughman shares on Wednesday, and the fact that ${S.ff.found === "signe" ? "her limit report found them before you said anything" : "she found them in a reconciliation, not from you"}.`
        : "You get an offer. It comes with a note from Ruth: on Monday you told Jasper the Lullbury rumour was probably nothing, while you bought back your own calls.") + threeOffers(),
      lesson: () => S.notes.includes("found")
        ? `<p>The fat finger cost ${amt(S.ff.pnl)}. Everyone does it once, and a desk can absorb that. What a desk can't absorb is not knowing what's on its book, which is why reporting a mistake costs you nothing and hiding one costs you the note.</p>`
        : "<p>A desk only works if people say what they see. You saw the risk clearly enough to act on it yourself, and told the person next to you something else.</p>" },
    "blew-limit": { title: "No offer: blew the limit", tone: "bad",
      verdict: () => `No offer. Signe read out ${WORDS[S.breaches.length] || S.breaches.length} events: ${andList(S.breaches.map(b => `${b.what} on ${b.day >= 5 ? "the second " : ""}${DAYS[b.day].name}`))}. ${pnl() > 0 ? `Your ${pnlTxt(pnl())} came up once, and Idris said the P&L wasn't the problem.` : "Nobody mentioned the P&L. Nobody needed to."}`,
      lesson: () => "<p>A limit isn't waived when you're making money; a breach that made money is still a breach, because next time the same position loses. Interns get one because everyone makes one mistake. Two is a pattern.</p>" },
    "no-risk": { title: "No offer: never took a risk", tone: "bad",
      verdict: () => `No offer. Ruth says you never broke anything, and that you never really held anything either: you sat out ${WORDS[S.timid.length] || S.timid.length} of the ten days. Otto offers to flip a coin for it, and Signe tells him no.`,
      lesson: () => "<p>A market maker who never trades isn't safe, just absent. The job is to take risk on purpose, price it, and hedge what you can: a quote nobody can trade on earns nothing, and teaches nobody anything about you.</p>" },
    "ten-seconds": { title: "Ten seconds", tone: "good",
      verdict: () => `Otto offered you a job between the soup and the main course, and you said yes inside ten seconds. The letter came on Monday, on a napkin, countersigned by Signe. Under salary it says “to be settled”.`,
      lesson: () => `<p>Otto wasn't watching the result; plenty of good sizers lose at lunch. He was watching the size. With a coin that lands heads 60% of the time at even money, the bet that grows money fastest is 20% of what you have (the Kelly fraction, 2p − 1). You averaged ${pct0(S.d[4].avg)}. Betting everything wins every flip until the first tails, which is why Jasper had nothing ${S.d[4].jas.at === 1 ? "after the first flip" : `by flip ${S.d[4].jas.at || "twenty"}`}.</p>` },
    poached: { title: "Poached", tone: "good",
      verdict: () => `You signed with Copperbeech Trading on a bar mat, ${amt(pnl())} up and with ${S.breaches.length ? "one breach" : "no breaches"} on your record. The committee met the next evening and heard about it from Teddy, who had told everyone first.`,
      lesson: () => "<p>A broker's flow runs both ways: he sees every desk's prices, and every desk's people. The market for traders is a market like any other, priced on a record that's easy to read: what you made, and that you didn't blow up making it.</p>" },
    "risk-hire": { title: "Risk hires you instead", tone: "good",
      verdict: () => "You took the seat in risk. On your first morning Signe hands you a spreadsheet of every event since 1998 and asks which one you'd have caught first. You never hear what the committee would have said, and Ruth won't tell you.",
      lesson: () => "<p>Risk managers hire people who tell them things. You reported your own mistake before anyone found it, kept every position inside its limit, and closed the pin before the bell. A desk needs both kinds of people, and the second kind is rarer.</p>" },
  };
  function recap() {
    const L = S.rec.filter(Boolean).slice();
    const j = S.riv.jasper, jb = j.br.length;
    L.push(`${S.result === "ten-seconds" || S.result === "poached" ? "By then Jasper was at" : "Jasper finished at"} ${pnlTxt(rivTot("jasper"))} with ${nBreaches(jb)}; Mabel at ${pnlTxt(rivTot("mabel"))} with none.`);
    if (S.jasperHelp) L.push({ warn: "When Lullbury's rumour hit, you told Jasper to buy his calls back.", rumour: "When Lullbury's rumour hit, you told Jasper it was probably nothing.", none: "When Lullbury's rumour hit, you left Jasper's message unanswered." }[S.jasperHelp]);
    if (S.coffee.trades && S.coffee.settled) L.push(`On the side you traded the coffee machine market: ${pnlTxt(S.coffee.pnl)}.`);
    L.push(`${["ten-seconds", "poached", "risk-hire"].includes(S.result) ? "The file Ruth was keeping on you for the committee" : "The file the committee kept on you"}, which you never saw: judgment ${gradeWord(S.g.judg, 12, 5)}, honesty ${gradeWord(S.g.hon, 3, -1)}, teamwork ${gradeWord(S.g.team, 3, 1)}.`);
    return "<ul>" + L.map(x => `<li>${x}</li>`).join("") + "</ul>";
  }
  function slipChart() {
    const days = S.day + 1;
    const cum = arr => { let s = 0; return [0].concat(arr.slice(0, days).map(x => (s += x || 0))); };
    const you = cum(S.dayPnl.map((x, i) => x + (i === 7 ? S.coffee.pnl : 0))), jas = cum(S.riv.jasper.pnl), mab = cum(S.riv.mabel.pnl);
    if (you.length < 3) return null;
    const W = 480, H = 190, L = 6, Rr = 64, T = 12, B = 26;
    const all = you.concat(jas, mab, [0]);
    let lo = Math.min(...all), hi = Math.max(...all);
    if (hi - lo < 1000) { hi += 500; lo -= 500; }
    const x = i => L + (i / (you.length - 1)) * (W - L - Rr);
    const y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
    const NS = "http://www.w3.org/2000/svg";
    const el = (tag, a) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) n.setAttribute(k, v); return n; };
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "dk-slipsvg", role: "img", "aria-label": `Desk P&L added up day by day: you ${pnlTxt(pnl())}, Jasper ${pnlTxt(rivTot("jasper"))}, Mabel ${pnlTxt(rivTot("mabel"))}` });
    svg.append(el("line", { x1: L, x2: W - Rr, y1: y(0), y2: y(0), class: "dk-zero" }));
    const series = [[mab, "dk-mab", "Mabel"], [jas, "dk-jas", "Jasper"], [you, "dk-you", "You"]];
    for (const [vals, cls] of series) svg.append(el("polyline", { points: vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" "), class: cls }));
    // Name each line at its right end, nudged apart so the three names never sit on top of each other.
    const tags = series.map(([vals, cls, name]) => ({ cls, name, y: y(vals[vals.length - 1]) + 5 })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < tags.length; i++) tags[i].y = Math.max(tags[i].y, tags[i - 1].y + 15);
    const over = tags[tags.length - 1].y - (H - B + 4);
    if (over > 0) tags.forEach(t => { t.y -= over; });
    for (const t of tags) { const n = el("text", { x: x(you.length - 1) + 7, y: t.y.toFixed(1), class: t.cls + "-t" }); n.textContent = t.name; svg.append(n); }
    for (let i = 1; i < you.length; i++) { const t = el("text", { x: x(i).toFixed(1), y: H - 7, class: "dk-ax" }); t.textContent = String(i); svg.append(t); }
    return h("div", { class: "dk-slipchart" }, h("p", { text: `Desk P&L, added up day by day (days 1 to ${days}): you ${pnlTxt(pnl())}, Jasper ${pnlTxt(rivTot("jasper"))}, Mabel ${pnlTxt(rivTot("mabel"))}.` }), svg);
  }
  function bestDay() {
    let bi = -1, bv = -Infinity;
    for (let i = 0; i <= S.day; i++) if (!S.open[i] && S.dayPnl[i] > bv) { bv = S.dayPnl[i]; bi = i; }
    return bi < 0 ? "–" : `${DAYS[bi].d} ${pnlTxt(bv)}`;
  }
  function finish(kind) {
    if (S.finished) return;
    S.over = true; S.finished = true;
    gate = null;
    S.result = kind;
    render();
    const e = ENDS[kind];
    const nb = S.breaches.length;
    G.end({
      ending: kind, title: e.title, tone: e.tone, verdict: e.verdict(), score: Math.round(pnl()),
      stats: [
        { label: "Desk P&L", value: pnlTxt(pnl()) },
        { label: "Risk breaches", value: nb === 0 ? "None" : nb === 1 ? "1, the one allowed" : String(nb) },
        { label: "Best day", value: bestDay() },
        { label: "Intern table", value: `${ord(rank())} of 3` },
      ],
      extra: slipChart(),
      sections: [
        { title: "How your run went", html: recap() },
        { title: "What really happened", html: FACTS },
        { title: "The lesson", html: e.lesson() },
      ],
      links: [{ href: "../../projects/options-lab/", label: "My options lab" }, { href: "../../projects/volatility-desk/", label: "My volatility desk" }],
      delay: 1500,
    });
  }

  /* ---------- test hook for the playtest driver ---------- */
  window.__desk = {
    S: () => S,
    idle: () => !!gate && !S.busy && !S.over && S.asks === 0 && !document.querySelector(".tm-modal, .tm-cover"),
    auto(policy) {
      if (!gate || S.busy || S.over || !CUR || S.asks) return null;
      const p = typeof policy === "function" ? policy(S) : policy && typeof policy === "object" ? policy[S.day] : policy;
      return CUR.auto(p || "good");
    },
  };

  /* ---------- go ---------- */
  render();
  const DAYFN = [day1, day2, day3, day4, day5, day6, day7, day8, day9, day10];
  (async function main() {
    await G.intro();
    G.chat.thread("ruth");
    G.chat.thread("desk", { title: "Options desk", group: true, sub: "Kittiwake, 14th floor", avatar: "OD" });
    G.chat.thread("interns", { title: "Interns", group: true, sub: "3 interns and Gareth", avatar: "IN" });
    G.chat.thread("signe");
    G.chat.thread("teddy");
    G.news("Kittiwake Trading welcomes three summer interns to its options desk", { at: "08:30" });
    const quoting = () => !!scKeys.querySelector('[data-k="show"]:not([disabled])');
    G.tutorial?.([
      { reply: true },
      { el: () => (quoting() ? scBoard.querySelector(".dk-quote") : null), wait: 180000, text: "Your market: you buy at your bid and sell at your offer." },
      { el: () => scKeys, area: () => [scBoard.querySelector(".dk-quote")], keep: () => [scBoard.querySelector(".dk-wb")], act: true, click: '[data-k="show"]', wait: 60000,
        text: "Move it, then show it. Anyone can trade on it." },
      { el: () => (S.busy ? null : strip), text: "Ten days. Make money, and stay inside your limit." },
    ]);
    for (let d = 0; d < 10; d++) {
      await morning(d);
      if (S.over) return;
      await DAYFN[d]();
      if (S.over) return;
      if (d < 9) evening(d);
    }
    await committee();
  })().catch(e => console.error(e));
})();

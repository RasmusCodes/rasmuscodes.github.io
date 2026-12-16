// The Fed Put: drawing, input and the run, around the table (sim.js) and the autopilot (bot.js).
// The central bank, its chair and everyone else here are made up.
(function () {
  "use strict";
  const S = window.FedPutSim, BOT = window.FedPutBot, C = window.ArcadeCore;
  const { clamp } = C;
  const COL = {
    amber: "#ffb547", amberHi: "#ffd79a", amberLo: "#b07a2c", white: "#f2f0ea", grey: "#8d8a83", rule: "#3a2a12", ruleHi: "#5a4119",
    up: "#42d77d", down: "#ff6150", key: "#f2c230", keyEdge: "#9c7a14", red: "#d8342a", ink: "#0f1a2b", paper: "#fdfdfb",
  };
  const MONO = '"IBM Plex Mono", ui-monospace, Consolas, monospace';
  const SERIF = 'Newsreader, Georgia, serif';
  const TAU = Math.PI * 2;
  const fmt = (v) => Math.round(v).toLocaleString("en-US");
  const clock = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const slopeOf = (rate) => (Math.asin(clamp(Math.sin((6.5 * Math.PI) / 180) * (1 + rate * 0.15), 0, 1)) * 180) / Math.PI;

  // ------------------------------------------------------------ portraits
  const CHAIR = { skin: 0.22, hair: "bob", hairTone: 0.86, glasses: "round", top: "suit", tie: false, age: 0.72, jaw: 0.45, brows: 0.5, mouth: 0.5, head: 0.5 };
  const TRADER = { skin: 0.55, hair: "slick", hairTone: 0.08, top: "vest", tie: true, age: 0.32, jaw: 0.6, brows: 0.35, mouth: 0.55, head: 0.5, headset: true };
  const RETAIL = { skin: 0.15, hair: "mop", hairTone: 0.42, top: "hoodie", tie: false, age: 0.14, jaw: 0.5, brows: 0.55, mouth: 0.6, head: 0.48 };
  const faceCache = new Map();
  const face = (spec, mood) => {
    const key = mood;
    let img = faceCache.get(key);
    if (!img) {
      img = new Image();
      try { if (window.Faces) img.src = Faces.url(spec, mood, 128); } catch (e) { /* no portrait */ }
      faceCache.set(key, img);
    }
    return img;
  };
  const drawHead = (ctx, img, x, y, r) => {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = COL.paper; ctx.fill();
    if (img && img.complete && img.naturalWidth) {
      ctx.clip();
      const k = img.naturalWidth / 200, half = 62;
      ctx.drawImage(img, (100 - half) * k, (94 - half) * k, 2 * half * k, 2 * half * k, x - r, y - r, 2 * r, 2 * r);
    }
    ctx.restore();
    ctx.strokeStyle = COL.amberLo; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r + 0.5, 0, TAU); ctx.stroke();
  };

  const A = Arcade.create({
    slug: "fed-put", title: "The Fed Put", code: "PUT",
    aria: "The Fed Put: a pinball table where the ball is the market, the flippers are the central bank and the drain is a recession.",
    attract: true,
    fmtScore: (v) => fmt(v),
    ticket: {
      color: "blue", head: "Arcade, 2 to 5 min", concept: "The Fed put",
      tagline: "Keep the market up with two flippers. Earnings beats bounce it, buybacks multiply it, and a meme squeeze brings three balls at once. Every rate hike makes the table steeper. The drain is a recession.",
      cast: [{ face: CHAIR, mood: "smug" }, { face: TRADER, mood: "shock" }, { face: RETAIL, mood: "grin" }],
      keys: [[["Z", "/"], "flippers"], [["Space"], "hold to launch, tap to nudge"]],
      touchKeys: [[["Left half", "Right half"], "flippers"], [["Hold right"], "launch"]],
    },
    init, layout, update, render, onStart, onTitle, onPointer,
  });
  A.bind({
    left: ["KeyZ", "ShiftLeft", "ArrowLeft"], right: ["Slash", "ShiftRight", "ArrowRight", "NumpadDivide"],
    launch: ["Space", "ArrowDown", "Enter", "NumpadEnter"], nudge: ["Space", "ArrowUp", "KeyX"],
  });
  A.hud.add("index", "Index");
  A.hud.add("ball", "Ball");
  A.hud.add("rate", "Rate", { wide: true });
  A.hud.add("best", "Best", { wide: true });
  A.touch.zone("left", (x, y, w) => x < w / 2);
  A.touch.zone("right", (x, y, w) => x >= w / 2);
  const btnNudge = A.touch.button("nudge", { label: "Nudge", slop: 8 });

  // ------------------------------------------------------------ state
  const REF = S.create(1);                    // the fixed geometry, for drawing
  let T = null, demo = false, demoBot = null, demoWait = 0, auto = null;
  let k = 0.6, ox = 0, oy = 0, strip = null, panels = null;
  let staticCv = null, staticKey = "";
  let parts = [], floats = [], banner = null, shake = 0, flash = 0, nudgeT = 0, nudgeDir = 1;
  let hist = [], histT = 0, quip = null, chairMood = "neutral", moodT = 0;
  let slingFlash = [0, 0], dropFlash = [0, 0, 0, 0], hintsSeen = false, hints = null, mouseSide = null;
  const autoSkill = A.params.has("auto") ? A.qnum("auto", 0.8) : null;

  function init() {
    hintsSeen = !!A.store.get("hints", false);
    A.hud.set("best", A.best() === null ? "–" : fmt(A.best()));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { staticKey = ""; });
  }
  function layout() {
    const W = A.W, H = A.H, portrait = H > W * 1.05;
    panels = null; strip = null;
    if (portrait) {
      const top = 52, bottom = A.touch.on ? 64 : 12;
      k = Math.min((W - 8) / 600, (H - top - bottom) / 1000);
      ox = (W - 600 * k) / 2;
      oy = top + Math.max(0, (H - top - bottom - 1000 * k) / 2);
      strip = { x: 8, y: 6, w: W - 16, h: top - 12 };
    } else {
      k = Math.min((H - 16) / 1000, (W - 16) / 600);
      ox = (W - 600 * k) / 2; oy = (H - 1000 * k) / 2;
      const room = ox - 24;
      if (room >= 170) panels = { w: Math.min(280, room), lx: ox - 16 - Math.min(280, room), rx: ox + 600 * k + 16, y: oy + 8 };
      else strip = null;
    }
    btnNudge.place(W / 2, H - 32, 24);
    staticKey = "";
  }

  // ------------------------------------------------------------ runs
  const newTable = (seed, isDemo) => {
    demo = isDemo;
    T = S.create(seed, { firstSave: isDemo ? 0 : 12 });
    demoBot = isDemo ? BOT.autopilot(T, 0.85, seed + 5) : null;
    auto = !isDemo && autoSkill !== null ? BOT.autopilot(T, autoSkill, seed + 9) : null;
    parts = []; floats = []; banner = null; shake = 0; flash = 0; nudgeT = 0; demoWait = 0;
    hist = [T.index]; histT = 0; quip = null; chairMood = "neutral";
    slingFlash = [0, 0]; dropFlash = [0, 0, 0, 0];
    hints = { launch: false, left: 0, right: 0, nudge: false, nudgeShown: 0 };
  };
  function onTitle() { newTable(((Date.now() % 100000) | 0) + 3, true); }
  function onStart() {
    const seed = A.params.has("seed") ? A.qnum("seed", 1) : ((Date.now() / 7) % 1e6) | 0;
    newTable(seed, false);
    say("Markets open.", "smile");
    A.sfx("bell");
  }
  function onPointer(kind, p) {
    if (p.type !== "mouse" || A.mode !== "play") { mouseSide = null; return; }
    if (kind === "down") mouseSide = p.x < A.W / 2 ? "left" : "right";
    else if (kind === "up") mouseSide = null;
  }

  // ------------------------------------------------------------ input
  function humanInput() {
    const waiting = T.balls.some((b) => b.waiting);
    let left = A.down("left") || mouseSide === "left";
    let right = A.down("right") || mouseSide === "right";
    let launch = A.down("launch");
    if (waiting && right && (A.touch.on || mouseSide === "right")) { launch = true; right = false; }
    const nudge = !waiting && A.pressed("nudge");
    return { left, right, launch, nudge };
  }

  // ------------------------------------------------------------ effects
  const LINES = {
    hike: ["Data-dependent.", "Hiking. Sorry.", "Inflation first."],
    pivot: ["Pivot!", "Cutting.", "Fine. A cut."],
    putArmed: ["The put is in."],
    putUsed: ["We've got you.", "Moral hazard? Never heard of it."],
    squeeze: ["Not our mandate.", "Is that a meme?"],
    recession: ["Transitory.", "Technically a soft landing.", "We'll look through it."],
    tilt: ["Trading halted."],
    extra: ["Stimulus checks are out."],
    skill: ["Soft landing!"],
    buyback: ["Buybacks: still legal."],
    save: ["Bailout. Just this once."],
  };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const say = (text, mood) => { if (demo) return; quip = { text, t: 2.4 }; chairMood = mood || "neutral"; moodT = 2.4; };
  const puff = (x, y, n, color, spd = 260, life = 0.45, size = 3) => {
    if (A.reduced) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = spd * (0.3 + Math.random() * 0.9);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.7), max: life, color, size: size * (0.6 + Math.random() * 0.8) });
    }
  };
  const confetti = (x, y, n) => {
    if (A.reduced) n = Math.ceil(n / 3);
    const cols = [COL.up, COL.key, COL.amber, COL.white, "#5fa8ff"];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 300 + Math.random() * 500;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.4 + Math.random(), max: 2.2, color: cols[i % cols.length], size: 4 + Math.random() * 3, paper: true, rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 14 });
    }
  };
  const floatText = (x, y, text, color, big) => floats.push({ x, y, text, color, life: big ? 1.5 : 0.9, max: big ? 1.5 : 0.9, big: !!big });
  const kick = (a) => { if (!A.reduced) shake = Math.max(shake, a); };
  const show = (text, sub, t = 1.8, kind = "") => { banner = { text, sub, t, max: t, kind }; };

  function handle(e) {
    const loud = !demo;
    switch (e.type) {
      case "points":
        if (e.label) floatText(e.x, e.y - 18, e.label, COL.amberHi, true);
        else floatText(e.x, e.y - 14, "+" + fmt(e.p), e.p >= 50 ? COL.amberHi : COL.amber, false);
        break;
      case "bump": if (loud) A.sfx("bump", 40); puff(e.x, e.y, 6, COL.up, 220, 0.35, 2.5); kick(1.2); break;
      case "sling": slingFlash[e.side > 0 ? 0 : 1] = 0.12; if (loud) A.sfx("pop", 40); puff(e.x, e.y, 4, COL.down, 200, 0.3, 2); break;
      case "lane": if (loud) A.sfx("ding", 40); break;
      case "put-armed": if (loud) { A.sfx("ring"); say(pick(LINES.putArmed), "smug"); } show("Fed put armed", "One save between the flippers", 1.8, "good"); break;
      case "put-used": if (loud) { A.sfx("boing"); say(pick(LINES.putUsed), "grin"); } show("The Fed put", "Saved. Moral hazard noted.", 1.8, "good"); puff(e.x, e.y, 18, COL.up, 360, 0.6, 3); kick(3); break;
      case "drop": dropFlash[e.i] = 0.25; if (loud) A.sfx("hit", 40); puff(e.x, e.y, 6, COL.key, 240, 0.35, 2.5); break;
      case "squeeze":
        if (loud) { A.sfx("bigcoin"); A.sfx("whoosh"); say(pick(LINES.squeeze), "shock"); }
        show("Short squeeze", "Meme frenzy: three balls, double points", 2.2, "good");
        confetti(430, 470, 60); kick(5); flash = Math.max(flash, 0.25);
        break;
      case "frenzy-end": floatText(280, 560, "Frenzy over", COL.grey, true); break;
      case "orbit":
        if (loud) A.sfx("cash");
        if (e.mult >= 3 && loud) say(pick(LINES.buyback), "smug");
        break;
      case "pivot":
        if (loud) { A.sfx("pickup"); if (e.cut > 0) say(pick(LINES.pivot), "smile"); }
        if (e.cut > 0) show("Pivot", "Rates −" + Math.round(e.cut * 100) + " bp: the table eases", 1.6, "good");
        puff(T.SAUCER.x, T.SAUCER.y, 10, COL.amberHi, 200, 0.5, 2.5);
        break;
      case "kickout": if (loud) A.sfx("thud", 60); break;
      case "launch": if (loud && !e.auto) { A.sfx("whoosh"); hints.launch = true; } break;
      case "save": if (loud) { A.sfx("boing"); say(pick(LINES.save), "worried"); } show("Bailout", "Ball saved", 1.4, "good"); break;
      case "drain": if (e.extra && loud) A.sfx("thud", 60); break;
      case "recession":
        if (loud) { A.sfx(e.last ? "lose" : "thud"); if (!e.last) A.sfx("lose"); say(pick(LINES.recession), "sad"); }
        show("Recession", e.last ? "Index −15%. Market closed." : "Index −15%. Next ball.", 2.2, "bad");
        puff(280, 990, 26, COL.down, 380, 0.7, 3.5); kick(7); flash = Math.max(flash, 0.5);
        hist.push(T.index);
        break;
      case "hike":
        if (loud) { A.sfx("alarm"); say(pick(LINES.hike), "worried"); }
        show("Rate hike", "+50 bp: the table tilts to " + slopeOf(e.rate).toFixed(1) + "°", 2, "bad");
        kick(2.5);
        break;
      case "nudge":
        if (!e.auto) { nudgeT = 0.14; nudgeDir = -nudgeDir; hints.nudge = true; if (loud) A.sfx("thud", 80); if (e.warn) show("Careful", "One more shake trips the circuit breaker", 1.2, "bad"); }
        break;
      case "tilt": if (loud) { A.sfx("alarm"); say(pick(LINES.tilt), "angry"); } show("Circuit breaker", "Trading halted for this ball", 2.4, "bad"); break;
      case "serve": if (loud) A.sfx("click"); show("Ball " + e.n, T.ballsLeft > 1 ? T.ballsLeft - 1 + " more after this" : "Last ball", 1.4); break;
      case "extra": if (loud) { A.sfx("win"); say(pick(LINES.extra), "grin"); } show("Stimulus", "Extra ball", 1.8, "good"); break;
      case "skill": if (loud) { A.sfx("bigcoin"); say(pick(LINES.skill), "smile"); } show("Soft landing", "Skill shot", 1.6, "good"); break;
      case "flip": if (loud) A.sfx("flip", 25); if (!demo) { if (e.side > 0) hints.left++; else hints.right++; } break;
      default: break;
    }
  }

  // ------------------------------------------------------------ update
  function update(dt) {
    for (const p of parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.paper) { p.vx *= 1 - 1.5 * dt; p.vy = p.vy * (1 - 1.5 * dt) + 520 * dt; p.rot += p.spin * dt; }
      else { p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; }
    }
    parts = parts.filter((p) => p.life > 0);
    if (parts.length > 360) parts.splice(0, parts.length - 360);
    for (const f of floats) { f.life -= dt; f.y -= 40 * dt; }
    floats = floats.filter((f) => f.life > 0);
    if (floats.length > 40) floats.splice(0, floats.length - 40);
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
    if (quip) { quip.t -= dt; if (quip.t <= 0) quip = null; }
    if (moodT > 0) { moodT -= dt; if (moodT <= 0) chairMood = "neutral"; }
    shake = Math.max(0, shake - dt * 30);
    flash = Math.max(0, flash - dt * 1.6);
    nudgeT = Math.max(0, nudgeT - dt);
    slingFlash = slingFlash.map((v) => Math.max(0, v - dt));
    dropFlash = dropFlash.map((v) => Math.max(0, v - dt));
    if (!T) return;
    if (A.mode === "over") return;
    if (A.mode === "title" && !demo) newTable(((Date.now() % 100000) | 0) + 3, true);
    if (demo) {
      if (T.over) { demoWait += dt; if (demoWait > 2.5) newTable(((Date.now() % 100000) | 0) + 9, true); return; }
      T.step(dt, demoBot(dt));
      for (const e of T.events) handle(e);
      T.events.length = 0;
      return;
    }
    if (A.mode !== "play" && A.mode !== "ending") return;
    const inp = A.mode === "play" ? (auto ? auto(dt) : humanInput()) : {};
    T.step(dt, inp);
    for (const e of T.events) handle(e);
    T.events.length = 0;
    histT += dt;
    if (histT >= 0.25) {
      histT = 0;
      if (T.balls.some((b) => !b.waiting)) { hist.push(T.index); if (hist.length > 480) hist = hist.filter((v, i) => i % 2 === 0 || i === hist.length - 1); }
    }
    if (A.mode === "play") {
      const total = T.ballNo + Math.max(0, T.ballsLeft - (T.balls.length || T.serveT > 0 ? 1 : 0));
      A.hud.set("index", fmt(T.index), T.index > 1000.5 ? "up" : T.index < 999.5 ? "down" : "");   // against the open
      A.hud.set("ball", Math.min(T.ballNo, total) + " of " + total);
      A.hud.set("rate", T.rate.toFixed(2) + "%", T.rate > 0.25 ? "down" : "");
      if (!hintsSeen && hints.launch && hints.left >= 3 && hints.right >= 3) { hintsSeen = true; A.store.set("hints", true); }
      if (T.over) finish();
    }
  }

  const END_LINES = [
    "The Fed put held right up until it didn't.",
    "Every recession was transitory. Then you ran out of balls.",
    "Don't fight the Fed. You were the Fed, and you still lost.",
    "Rates went up. The market went down the middle.",
    "The market stayed irrational longer than you stayed in play.",
    "Priced for perfection. Delivered a drain.",
  ];
  function finish() {
    const st = T.stats, peak = Math.round(T.peak);
    const title = peak < 2000 ? "Lost decade" : peak < 5000 ? "Hard landing" : peak < 12000 ? "Soft landing" : "Irrational exuberance";
    const r = C.rng(peak + st.beats * 7 + 1);
    const res = A.end({
      stamp: "Market closed", good: peak >= 5000,
      kicker: "The Fed Put · " + (T.nBalls + st.extra) + " balls",
      title, line: r.pick(END_LINES),
      scoreLabel: "All-time high", score: peak,
      stats: [
        ["Closed at", fmt(T.index)],
        ["Earnings beats", String(st.beats)],
        ["Short squeezes", String(st.squeezes)],
        ["Buybacks", String(st.buybacks)],
        ["Fed puts used", String(st.puts)],
        ["Peak rate", T.maxRate.toFixed(2) + "%"],
        ["Time in market", clock(T.playT)],
      ],
    }, 1800);
    if (res) A.hud.set("best", fmt(res.best));
  }

  // ------------------------------------------------------------ the table, drawn once per size
  function buildStatic() {
    const key = k.toFixed(4) + "|" + A.dpr;
    if (staticCv && staticKey === key) return;
    staticKey = key;
    const cv = staticCv || document.createElement("canvas");
    cv.width = Math.max(1, Math.ceil(600 * k * A.dpr)); cv.height = Math.max(1, Math.ceil(1000 * k * A.dpr));
    const g = cv.getContext("2d");
    g.setTransform(k * A.dpr, 0, 0, k * A.dpr, 0, 0);
    drawStatic(g);
    staticCv = cv;
  }
  function drawStatic(g) {
    g.fillStyle = "#040302"; g.fillRect(0, 0, 600, 1000);
    // the playfield
    g.save();
    g.beginPath(); g.moveTo(20, 1000); g.lineTo(20, 300); g.arc(300, 300, 280, Math.PI, TAU); g.lineTo(580, 1000); g.closePath();
    const grd = g.createLinearGradient(0, 0, 0, 1000);
    grd.addColorStop(0, "#1a130a"); grd.addColorStop(0.6, "#110c07"); grd.addColorStop(1, "#090604");
    g.fillStyle = grd; g.fill();
    g.clip();
    g.strokeStyle = "rgba(255,181,71,.05)"; g.lineWidth = 1;
    g.beginPath();
    for (let x = 20; x <= 580; x += 40) { g.moveTo(x, 0); g.lineTo(x, 1000); }
    for (let y = 20; y <= 1000; y += 40) { g.moveTo(0, y); g.lineTo(600, y); }
    g.stroke();
    // a faint chart across the middle, and the motto
    const r = C.rng(23);
    let v = 600;
    for (let i = 0; i < 11; i++) {
      const x = 190 + i * 24, o = v, c = v - r.range(-14, 22);
      const hi = Math.min(o, c) - r.range(3, 12), lo = Math.max(o, c) + r.range(3, 12), up = c < o;
      g.strokeStyle = g.fillStyle = up ? "rgba(66,215,125,.13)" : "rgba(255,97,80,.13)";
      g.lineWidth = 2; g.beginPath(); g.moveTo(x, hi); g.lineTo(x, lo); g.stroke();
      g.fillRect(x - 7, Math.min(o, c), 14, Math.max(3, Math.abs(c - o)));
      v = c;
    }
    g.fillStyle = "rgba(255,181,71,.13)"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = `600 20px ${SERIF}`; g.fillText("IN LIQUIDITY WE TRUST", 285, 652);
    // the plunger lane and the dead corners
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(540, 320, 40, 680);
    g.fillStyle = "#0a0805";
    g.beginPath(); g.moveTo(0, 650); g.lineTo(20, 650); g.lineTo(52, 742); g.lineTo(160, 868); g.lineTo(152, 1000); g.lineTo(0, 1000); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(540, 650); g.lineTo(508, 742); g.lineTo(400, 868); g.lineTo(408, 1000); g.lineTo(540, 1000); g.closePath(); g.fill();
    // the drain
    const dg = g.createLinearGradient(0, 905, 0, 1000);
    dg.addColorStop(0, "rgba(0,0,0,0)"); dg.addColorStop(1, "rgba(80,10,6,.55)");
    g.fillStyle = dg; g.fillRect(152, 905, 256, 95);
    g.restore();

    g.lineCap = "round"; g.lineJoin = "round";
    const line = (pts, w = 4.5, col = COL.amber) => {
      g.strokeStyle = col; g.lineWidth = w;
      g.beginPath(); g.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.stroke();
    };
    g.shadowColor = "rgba(255,181,71,.5)"; g.shadowBlur = 6 * A.dpr;
    g.strokeStyle = COL.amber; g.lineWidth = 5;
    g.beginPath(); g.moveTo(20, 650); g.lineTo(20, 300); g.arc(300, 300, 280, Math.PI, TAU); g.lineTo(580, 1000); g.stroke();
    line([540, 1000, 540, 334]);
    line([20, 650, 52, 742, 160, 868]);
    line([540, 650, 508, 742, 400, 868]);
    line([160, 868, 152, 1000], 3, COL.amberLo); line([400, 868, 408, 1000], 3, COL.amberLo);
    line([62, 600, 62, 330]);
    for (const x of REF.SEP_X) line([x, 112, x, 178], 4);
    g.shadowBlur = 0;
    line([540, 334, 580, 318], 2.5, COL.amberHi);          // the one-way gate
    // slingshots
    for (const side of [1, -1]) {
      const X = (x) => (side > 0 ? x : 560 - x);
      g.fillStyle = "#241808";
      g.beginPath(); g.moveTo(X(108), 680); g.lineTo(X(108), 750); g.lineTo(X(156), 790); g.closePath(); g.fill();
      line([X(108), 680, X(108), 750, X(156), 790], 3, COL.amberLo);
    }
    // bumpers
    for (const b of REF.bumpers) {
      g.fillStyle = "#0c1d12"; g.beginPath(); g.arc(b.x, b.y, 26, 0, TAU); g.fill();
      g.strokeStyle = COL.up; g.lineWidth = 3; g.stroke();
      g.strokeStyle = "rgba(66,215,125,.4)"; g.lineWidth = 1.5; g.beginPath(); g.arc(b.x, b.y, 18, 0, TAU); g.stroke();
      g.fillStyle = COL.up; g.font = `700 11px ${MONO}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("BEAT", b.x, b.y + 1);
    }
    // the saucer
    const Sc = REF.SAUCER;
    g.fillStyle = "#000"; g.beginPath(); g.arc(Sc.x, Sc.y, 15, 0, TAU); g.fill();
    g.strokeStyle = COL.amberLo; g.lineWidth = 2.5; g.beginPath(); g.arc(Sc.x, Sc.y, 17, 0, TAU); g.stroke();
    g.fillStyle = COL.amber; g.font = `700 13px ${MONO}`; g.fillText("PIVOT", Sc.x, Sc.y + 33);
    // labels
    const vtext = (text, x, y, col, size = 12) => {
      g.save(); g.translate(x, y); g.rotate(-Math.PI / 2);
      g.fillStyle = col; g.font = `700 ${size}px ${MONO}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 0, 0); g.restore();
    };
    vtext("BUYBACK", 41, 420, COL.amberLo, 13);
    vtext("LAUNCH", 560, 760, COL.amberLo, 12);
    g.fillStyle = "rgba(255,97,80,.55)"; g.font = `700 12px ${MONO}`; g.textAlign = "center"; g.fillText("RECESSION", 280, 990);
    g.fillStyle = COL.amberLo; g.font = `700 10px ${MONO}`;
    g.fillText("BAILOUT", 88, 900); g.fillText("BREAKER", 88, 948);
    g.fillText("BUYBACK", 462, 900); g.fillText("RATE", 462, 948);
    // the launch power scale, with the soft-landing band
    g.fillStyle = "#000"; g.fillRect(516, 780, 14, 210);
    g.fillStyle = "rgba(66,215,125,.35)"; g.fillRect(516, 990 - 0.28 * 210, 14, 0.08 * 210);
    g.strokeStyle = COL.amberLo; g.lineWidth = 1.5; g.strokeRect(516, 780, 14, 210);
  }

  // ------------------------------------------------------------ drawing
  function render(ctx) {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, A.W, A.H);
    if (!T) return;
    buildStatic();
    let sx = 0, sy = 0;
    if (shake > 0 && !A.reduced) { sx = (Math.random() - 0.5) * shake; sy = (Math.random() - 0.5) * shake; }
    if (nudgeT > 0 && !A.reduced) sx += nudgeDir * nudgeT * 40;
    const X0 = ox + sx, Y0 = oy + sy;
    ctx.drawImage(staticCv, X0, Y0, 600 * k, 1000 * k);
    ctx.save();
    ctx.translate(X0, Y0); ctx.scale(k, k);
    drawLights(ctx);
    drawFlippers(ctx);
    drawBalls(ctx);
    drawParts(ctx);
    ctx.restore();
    if (flash > 0) { ctx.fillStyle = `rgba(255,60,40,${(flash * (A.reduced ? 0.25 : 0.45)).toFixed(3)})`; ctx.fillRect(ox, oy, 600 * k, 1000 * k); }
    if (T.tilted && !demo) { ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(ox, oy, 600 * k, 1000 * k); }
    if (!demo && A.mode === "play") drawHints(ctx);
    drawBanner(ctx);
    if (strip) drawStrip(ctx);
    if (panels) drawPanels(ctx);
  }

  const lamp = (ctx, x, y, r, on, col, label, labelCol) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = on ? col : "#140f08"; ctx.fill();
    ctx.strokeStyle = on ? col : COL.ruleHi; ctx.lineWidth = 2; ctx.stroke();
    if (label) { ctx.fillStyle = on ? labelCol || "#000" : COL.amberLo; ctx.font = `700 ${Math.round(r * 1.15)}px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(label, x, y + 1); }
  };
  const blink = (rate = 6) => A.reduced || Math.sin(A.time * rate) > -0.2;

  function drawLights(ctx) {
    // P U T lanes
    for (let i = 0; i < 3; i++) lamp(ctx, (T.SEP_X[i] + T.SEP_X[i + 1]) / 2, 130, 15, T.lit[i], COL.amber, "PUT"[i]);
    // bumpers flash
    for (const b of T.bumpers) if (b.lit > 0) {
      ctx.fillStyle = `rgba(66,215,125,${clamp(b.lit / 0.18, 0, 1).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(b.x, b.y, 27, 0, TAU); ctx.fill();
      ctx.fillStyle = "#04140a"; ctx.font = `700 11px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("BEAT", b.x, b.y + 1);
    }
    // the buyback orbit: chevrons light with the multiplier
    for (let i = 0; i < 3; i++) {
      const y = 580 - i * 34, on = T.mult > 1 && (T.multT > 3 || blink(10));
      ctx.strokeStyle = on ? COL.key : COL.ruleHi; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(30, y + 8); ctx.lineTo(41, y - 4); ctx.lineTo(52, y + 8); ctx.stroke();
    }
    // drop targets M E M E
    for (let i = 0; i < 4; i++) {
      const y = T.DROP_Y[i], down = T.drops[i];
      if (!down || dropFlash[i] > 0) {
        ctx.fillStyle = dropFlash[i] > 0 ? COL.white : COL.key; ctx.fillRect(T.DROP_X, y + 1, 9, T.DROP_H - 2);
        ctx.fillStyle = COL.keyEdge; ctx.fillRect(T.DROP_X + 9, y + 1, 3, T.DROP_H - 2);
      } else { ctx.strokeStyle = COL.ruleHi; ctx.lineWidth = 1.5; ctx.strokeRect(T.DROP_X + 1, y + 2, 9, T.DROP_H - 4); }
      ctx.fillStyle = down ? COL.ruleHi : COL.key; ctx.font = `700 15px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("MEME"[i], T.DROP_X - 16, y + T.DROP_H / 2 + 1);
    }
    // slingshot rubbers
    for (const side of [1, -1]) {
      const X = (x) => (side > 0 ? x : 560 - x), f = slingFlash[side > 0 ? 0 : 1];
      ctx.strokeStyle = f > 0 ? COL.white : COL.down; ctx.lineWidth = f > 0 ? 6 : 4.5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(X(156), 790); ctx.lineTo(X(108), 680); ctx.stroke();
    }
    // the pivot saucer
    const Sc = T.SAUCER;
    if (T.pivotLit) {
      const p = A.reduced ? 1 : 0.6 + 0.4 * Math.sin(A.time * 7);
      ctx.strokeStyle = `rgba(255,215,154,${p.toFixed(3)})`; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(Sc.x, Sc.y, 23, 0, TAU); ctx.stroke();
      ctx.fillStyle = COL.amberHi; ctx.font = `700 11px ${MONO}`; ctx.textAlign = "center"; ctx.fillText("CUT LIT", Sc.x, Sc.y - 31);
    }
    if (T.saucer) { ctx.fillStyle = "rgba(255,181,71,.35)"; ctx.beginPath(); ctx.arc(Sc.x, Sc.y, 19, 0, TAU); ctx.fill(); }
    // the Fed put post
    const P = T.PUT_POST;
    if (T.putPost.on) {
      if (!A.reduced) { ctx.fillStyle = "rgba(66,215,125,.22)"; ctx.beginPath(); ctx.arc(P.x, P.y, 17 + 3 * Math.sin(A.time * 6), 0, TAU); ctx.fill(); }
      ctx.fillStyle = COL.up; ctx.beginPath(); ctx.arc(P.x, P.y, P.r, 0, TAU); ctx.fill();
      ctx.fillStyle = COL.up; ctx.font = `700 11px ${MONO}`; ctx.textAlign = "center"; ctx.fillText("PUT", P.x, P.y + 22);
    } else {
      ctx.strokeStyle = COL.ruleHi; ctx.setLineDash([3, 3]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(P.x, P.y, P.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    // apron lamps
    lamp(ctx, 88, 920, 9, T.save > 0 && (T.save > 2 || blink(12)), COL.up);
    for (let i = 0; i < 3; i++) lamp(ctx, 68 + i * 20, 968, 7, T.tilted || T.tilt >= i + 0.999, COL.down);
    lamp(ctx, 462, 920, 13, T.mult > 1, COL.key, "×" + T.mult);
    ctx.fillStyle = T.rate > 0.25 ? COL.down : COL.amber; ctx.font = `700 15px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(T.rate.toFixed(2) + "%", 462, 968);
    // the plunger and its power
    const pull = T.plunger, waiting = T.balls.some((b) => b.waiting);
    ctx.fillStyle = COL.grey; ctx.fillRect(556, 952 + pull * 34, 8, 60);
    ctx.fillStyle = COL.amberHi; ctx.fillRect(546, 950 + pull * 34, 28, 6);
    if (pull > 0 || waiting) {
      const h = pull * 210;
      ctx.fillStyle = pull >= 0.2 && pull <= 0.28 ? COL.up : pull > 0.85 ? COL.down : COL.amber;
      ctx.fillRect(518, 990 - h, 10, h);
      if (waiting && !A.reduced) { ctx.strokeStyle = `rgba(255,215,154,${(0.4 + 0.4 * Math.sin(A.time * 6)).toFixed(3)})`; ctx.lineWidth = 2; ctx.strokeRect(514, 778, 18, 214); }
    }
    // the launch-lane chevrons blink while a ball waits
    for (let i = 0; i < 3; i++) {
      const y = 880 - i * 30, on = waiting && (A.reduced || Math.sin(A.time * 8 - i * 1.2) > 0);
      ctx.strokeStyle = on ? COL.amberHi : COL.ruleHi; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(551, y + 7); ctx.lineTo(560, y - 3); ctx.lineTo(569, y + 7); ctx.stroke();
    }
  }

  function drawFlippers(ctx) {
    for (const f of T.flippers) {
      const [tx, ty] = T.flipTip(f);
      const dx = tx - f.px, dy = ty - f.py, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, r0 = 12, r1 = 9;
      ctx.fillStyle = T.tilted ? COL.grey : COL.white;
      ctx.beginPath();
      ctx.moveTo(f.px + nx * r0, f.py + ny * r0); ctx.lineTo(tx + nx * r1, ty + ny * r1);
      ctx.lineTo(tx - nx * r1, ty - ny * r1); ctx.lineTo(f.px - nx * r0, f.py - ny * r0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(f.px, f.py, r0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(tx, ty, r1, 0, TAU); ctx.fill();
      ctx.strokeStyle = T.tilted ? COL.ruleHi : COL.red; ctx.lineWidth = 3; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(f.px + dx * 0.18, f.py + dy * 0.18); ctx.lineTo(f.px + dx * 0.9, f.py + dy * 0.9); ctx.stroke();
      ctx.fillStyle = COL.amberLo; ctx.beginPath(); ctx.arc(f.px, f.py, 4, 0, TAU); ctx.fill();
    }
  }

  function drawBalls(ctx) {
    for (const b of T.balls) {
      const x = b.x, y = b.y + (b.waiting ? T.plunger * 34 : 0);
      ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.beginPath(); ctx.arc(x + 3, y + 4, 11, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(x - 4, y - 5, 1, x, y, 11.5);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.35, "#d7dce4"); g.addColorStop(1, "#4d5662");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill();
    }
  }

  function drawParts(ctx) {
    for (const p of parts) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a; ctx.fillStyle = p.color;
      if (p.paper) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore(); }
      else ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const f of floats) {
      ctx.globalAlpha = clamp(f.life / f.max * 2, 0, 1);
      ctx.font = `700 ${f.big ? 20 : 15}px ${MONO}`;
      ctx.fillStyle = "#000"; ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  // keycaps and touch hints in the first seconds
  const keycap = (ctx, x, y, label) => {
    ctx.font = `600 12px ${MONO}`;
    const w = Math.max(24, ctx.measureText(label).width + 14), h = 24;
    ctx.fillStyle = COL.keyEdge; ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2) + 3, w, h);
    ctx.fillStyle = COL.key; ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    ctx.fillStyle = COL.ink; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(label, x, y + 1);
    return w;
  };
  const caption = (ctx, x, y, text, color = COL.white) => {
    ctx.font = `500 12px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = "rgba(0,0,0,.72)"; ctx.fillRect(x - w / 2, y - 10, w, 20);
    ctx.fillStyle = color; ctx.fillText(text, x, y + 0.5);
  };
  const SX = (u) => ox + u * k, SY = (v) => oy + v * k;
  function drawHints(ctx) {
    const waiting = T.balls.some((b) => b.waiting);
    const learning = !hintsSeen;
    const pulse = A.reduced ? 1 : 0.75 + 0.25 * Math.sin(A.time * 6);
    if (waiting && (learning || T.ballNo === 1)) {
      ctx.globalAlpha = pulse;
      if (A.touch.on) {
        ctx.fillStyle = "rgba(255,181,71,.10)"; ctx.fillRect(A.W / 2, 0, A.W / 2, A.H);
        caption(ctx, A.W * 0.75, SY(700), "Hold here, then let go", COL.amberHi);
      } else {
        keycap(ctx, SX(462), SY(812), "Space");
        caption(ctx, SX(462), SY(812) + 30, "hold, then let go", COL.amberHi);
      }
      ctx.globalAlpha = 1;
      if (T.plunger > 0) caption(ctx, A.touch.on ? A.W * 0.75 : SX(462), (A.touch.on ? SY(700) : SY(812)) + 54, T.plunger >= 0.2 && T.plunger <= 0.28 ? "soft landing zone" : T.plunger > 0.28 ? "full send" : "a bit more", T.plunger >= 0.2 && T.plunger <= 0.28 ? COL.up : COL.amber);
      return;
    }
    if (!learning) return;
    const live = T.balls.filter((b) => !b.waiting);
    const near = (side) => live.some((b) => b.y > 700 && (side > 0 ? b.x < 300 : b.x > 260));
    if (hints.left < 3 || hints.right < 3) {
      for (const f of T.flippers) {
        const n = f.side > 0 ? hints.left : hints.right;
        if (n >= 3) continue;
        ctx.globalAlpha = near(f.side) ? pulse : 0.55;
        const x = SX(f.side > 0 ? 196 : 364), y = SY(950);
        if (A.touch.on) caption(ctx, f.side > 0 ? A.W * 0.25 : A.W * 0.75, Math.min(A.H - 84, y), f.side > 0 ? "◀ tap left" : "tap right ▶", COL.amberHi);
        else keycap(ctx, x, y, f.side > 0 ? "Z" : "/");
      }
      ctx.globalAlpha = 1;
    } else if (!hints.nudge && hints.nudgeShown < 3) {
      const danger = live.some((b) => b.y > 880 && Math.abs(b.x - 280) < 50 && b.vy > 0);
      if (danger) hints.nudgeShown += 1 / 60;
      if (danger || (hints.nudgeShown > 0 && hints.nudgeShown < 3 && Math.floor(A.time * 2) % 2 === 0 && live.some((b) => b.y > 820))) {
        if (A.touch.on) caption(ctx, A.W / 2, A.H - 70, "Nudge saves a drain", COL.amberHi);
        else { keycap(ctx, SX(280), SY(905), "Space"); caption(ctx, SX(280), SY(905) + 26, "nudge", COL.amberHi); }
      }
    }
  }

  function drawBanner(ctx) {
    if (!banner) return;
    const a = clamp(banner.t * 3, 0, 1) * clamp((banner.max - banner.t) * 8, 0, 1);
    const small = A.W < 500 || k < 0.5;
    const y = SY(236);
    ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `600 ${small ? 24 : 32}px ${SERIF}`;
    const w = Math.min(A.W - 16, Math.max(ctx.measureText(banner.text).width + 36, banner.sub ? 0 : 0));
    ctx.font = `500 12px ${MONO}`;
    const ws = banner.sub ? ctx.measureText(banner.sub).width + 24 : 0;
    const bw = Math.min(A.W - 12, Math.max(w, ws)), bh = banner.sub ? (small ? 62 : 70) : 50;
    const bad = banner.kind === "bad", good = banner.kind === "good";
    ctx.fillStyle = bad ? "rgba(60,8,4,.66)" : "rgba(11,9,6,.66)"; ctx.fillRect(A.W / 2 - bw / 2, y - 25, bw, bh);
    ctx.strokeStyle = bad ? COL.down : good ? COL.up : COL.amberLo; ctx.lineWidth = 1.5; ctx.strokeRect(A.W / 2 - bw / 2 + 0.75, y - 24.25, bw - 1.5, bh - 1.5);
    ctx.font = `600 ${small ? 24 : 32}px ${SERIF}`;
    ctx.fillStyle = bad ? "#ffd0c8" : good ? "#d6f7e1" : COL.white; ctx.fillText(banner.text, A.W / 2, y);
    if (banner.sub) { ctx.font = `500 12px ${MONO}`; ctx.fillStyle = bad ? COL.down : good ? COL.up : COL.amber; ctx.fillText(banner.sub, A.W / 2, y + (small ? 24 : 28)); }
    ctx.globalAlpha = 1;
  }

  // the index chart: a sparkline with the all-time high
  function drawChart(ctx, x, y, w, h) {
    const src = demo ? [1000, 1000] : hist.concat([T.index]);
    let lo = Infinity, hi = -Infinity;
    for (const v of src) { if (v < lo) lo = v; if (v > hi) hi = v; }
    hi = Math.max(hi, T.peak); lo = Math.min(lo, 1000) * 0.98;
    if (hi - lo < 50) hi = lo + 50;
    const px = (i) => x + (src.length < 2 ? w : (i / (src.length - 1)) * w), py = (v) => y + h - ((v - lo) / (hi - lo)) * h;
    ctx.fillStyle = "rgba(255,181,71,.06)"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgba(66,215,125,.5)"; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, py(T.peak) + 0.5); ctx.lineTo(x + w, py(T.peak) + 0.5); ctx.stroke(); ctx.setLineDash([]);
    ctx.lineWidth = 1.8; ctx.lineJoin = "round";
    for (let i = 1; i < src.length; i++) {
      ctx.strokeStyle = src[i] < src[i - 1] - 1 ? COL.down : COL.amber;
      ctx.beginPath(); ctx.moveTo(px(i - 1), py(src[i - 1])); ctx.lineTo(px(i), py(src[i])); ctx.stroke();
    }
    ctx.fillStyle = COL.amberHi; ctx.beginPath(); ctx.arc(px(src.length - 1), py(src[src.length - 1]), 2.5, 0, TAU); ctx.fill();
  }

  function drawStrip(ctx) {
    const s = strip, headR = 18;
    ctx.font = `600 10px ${MONO}`; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillStyle = COL.grey;
    ctx.fillText(demo ? "INDEX · DEMO" : "INDEX · ATH " + fmt(T.peak), s.x, s.y);
    drawChart(ctx, s.x, s.y + 13, s.w - headR * 2 - 14, s.h - 13);
    const hx = s.x + s.w - headR, hy = s.y + s.h / 2;
    drawHead(ctx, face(CHAIR, chairMood), hx, hy, headR);
    if (quip) {
      ctx.globalAlpha = clamp(quip.t * 3, 0, 1);
      ctx.font = `italic 500 14px ${SERIF}`; ctx.textAlign = "right"; ctx.textBaseline = "middle";
      const w = ctx.measureText(quip.text).width + 16, bx = hx + headR - w, by = hy + headR + 8;
      ctx.fillStyle = COL.paper; ctx.fillRect(bx, by, w, 24);
      ctx.fillStyle = COL.ink; ctx.fillText(quip.text, hx + headR - 8, by + 12.5);
      ctx.globalAlpha = 1;
    }
  }

  function drawPanels(ctx) {
    const P = panels, w = P.w;
    // left: the index
    let x = P.lx, y = P.y;
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillStyle = COL.grey; ctx.font = `600 11px ${MONO}`; ctx.fillText(demo ? "INDEX · DEMO" : "INDEX", x, y);
    ctx.fillStyle = COL.amberHi; ctx.font = `600 30px ${MONO}`; ctx.fillText(fmt(T.index), x, y + 16);
    drawChart(ctx, x, y + 58, w, Math.min(150, w * 0.6));
    y += 58 + Math.min(150, w * 0.6) + 12;
    ctx.font = `500 12px ${MONO}`; ctx.fillStyle = COL.up; ctx.fillText("All-time high " + fmt(T.peak), x, y);
    y += 26;
    // the slope: a side view of the table that steepens with every hike
    const deg = slopeOf(T.rate), ww = Math.min(150, w - 10), a = (deg * Math.PI) / 180 * 2.2;
    ctx.fillStyle = COL.grey; ctx.font = `600 11px ${MONO}`; ctx.fillText("RATE " + T.rate.toFixed(2) + "%  ·  SLOPE " + deg.toFixed(1) + "°", x, y);
    y += 20;
    const bx = x, by = y + 46;
    ctx.fillStyle = "#1a1208"; ctx.strokeStyle = T.rate > 0.25 ? COL.down : COL.amberLo; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + ww, by); ctx.lineTo(bx + ww, by - Math.tan(a) * ww); ctx.closePath(); ctx.fill(); ctx.stroke();
    const t = (T.t * 0.6) % 1, bxx = bx + ww * (1 - t), byy = by - Math.tan(a) * ww * (1 - t) - 5;
    if (!A.reduced) { ctx.fillStyle = COL.white; ctx.beginPath(); ctx.arc(bxx, byy, 4, 0, TAU); ctx.fill(); }
    y = by + 22;
    ctx.fillStyle = COL.grey; ctx.font = `600 11px ${MONO}`; ctx.fillText("NEXT HIKE IN " + Math.max(0, Math.ceil(T.nextHike - T.playT)) + " s", x, y);
    // right: the chair
    x = P.rx; y = P.y;
    drawHead(ctx, face(CHAIR, chairMood), x + 40, y + 40, 38);
    ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillStyle = COL.white; ctx.font = `600 13px ${MONO}`; ctx.fillText("The Chair", x + 90, y + 18);
    ctx.fillStyle = COL.grey; ctx.font = `500 11px ${MONO}`; ctx.fillText("of the central bank", x + 90, y + 36);
    y += 92;
    if (quip) {
      ctx.globalAlpha = clamp(quip.t * 3, 0, 1);
      ctx.font = `italic 500 18px ${SERIF}`; ctx.fillStyle = COL.paper;
      wrap(ctx, "“" + quip.text + "”", x, y, w - 6, 22);
      ctx.globalAlpha = 1;
    }
    y += 64;
    // the keys, while they are new
    if (!demo && (!hintsSeen || A.time < 20)) {
      ctx.fillStyle = COL.grey; ctx.font = `600 11px ${MONO}`; ctx.textAlign = "left"; ctx.fillText("KEYS", x, y);
      y += 26;
      const row = (caps, label) => {
        let cx = x;
        for (const c of caps) { const kw = keycap(ctx, cx + 14, y, c); cx += kw + 6; }
        ctx.fillStyle = COL.amber; ctx.font = `500 12px ${MONO}`; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(label, cx + 6, y + 1);
        y += 34;
      };
      row(["Z", "/"], "flippers");
      row(["Space"], "hold to launch");
      row(["Space"], "tap to nudge");
    }
  }
  const wrap = (ctx, text, x, y, w, lh) => {
    const words = text.split(" ");
    let line = "";
    for (const wd of words) {
      const t = line ? line + " " + wd : wd;
      if (ctx.measureText(t).width > w && line) { ctx.fillText(line, x, y); y += lh; line = wd; } else line = t;
    }
    if (line) ctx.fillText(line, x, y);
  };

  A.debug = () => ({ T, hints, hintsSeen, k, ox, oy, mode: A.mode, demo });   // for the playtests
  A.run();
})();

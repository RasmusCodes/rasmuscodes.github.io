// Tightening: drawing, input and the match, around the simulation (sim.js) and the rival brains (bot.js).
// Every fund and every person in it is made up.
(function () {
  "use strict";
  const S = window.TighteningSim, BOT = window.TighteningBot, C = window.ArcadeCore;
  const { clamp, lerp } = C;
  const COL = {
    amber: "#ffb547", amberHi: "#ffd79a", amberLo: "#b07a2c", white: "#f2f0ea", grey: "#8d8a83", rule: "#3a2a12", ruleHi: "#5a4119",
    up: "#42d77d", down: "#ff6150", key: "#f2c230", keyEdge: "#9c7a14", ink: "#0f1a2b", paper: "#fdfdfb", blue: "#5fa8ff", violet: "#c792ea",
  };
  const MONO = '"IBM Plex Mono", ui-monospace, Consolas, monospace';
  const SERIF = 'Newsreader, Georgia, serif';
  const mm = (v) => (v >= 1000 ? "$" + (v / 1000).toFixed(2) + "bn" : "$" + Math.max(0, Math.round(v)) + "M");
  const TAU = Math.PI * 2;

  // ------------------------------------------------------------ portraits (faces.js) as round heads
  const faceCache = new Map();
  const face = (spec, mood) => {
    const key = JSON.stringify([spec, mood]);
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
      const k = img.naturalWidth / 200, half = 60;
      ctx.drawImage(img, (100 - half) * k, (92 - half) * k, 2 * half * k, 2 * half * k, x - r, y - r, 2 * r, 2 * r);
    }
    ctx.restore();
  };

  const A = Arcade.create({
    slug: "tightening", title: "Tightening", code: "HIKE",
    aria: "Tightening: twelve funds short each other inside a ring of cheap money that shrinks with every rate hike.",
    attract: true,
    fmtScore: (v) => mm(v),
    ticket: {
      color: "green", head: "Arcade, 1 to 3 min", concept: "Rate hikes",
      tagline: "Twelve funds, one ring of cheap money, and it shrinks at every rate hike. Short anyone in sight: their capital becomes yours. Outside the ring, interest eats you.",
      cast: [{ face: S.PLAYER.face, mood: "grin" }, { face: S.ROSTER[0].face, mood: "angry" }, { face: S.ROSTER[5].face, mood: "smug" }],
      keys: [[["W", "A", "S", "D"], "move"], [["Click"], "short"], [["Space"], "dash"]],
      touchKeys: [[["Left thumb"], "move"], [["Right thumb"], "aim and short"], [["Dash"], "dodge"]],
    },
    init, layout, update, render, onStart, onTitle,
  });
  A.bind({ up: ["KeyW", "ArrowUp"], down: ["KeyS", "ArrowDown"], left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"], dash: ["Space", "ShiftLeft", "ShiftRight"], fire: ["KeyJ", "KeyK", "KeyF"] });
  A.hud.add("cap", "Capital");
  A.hud.add("left", "Funds");
  A.hud.add("rate", "Rate", { wide: true });
  A.hud.add("best", "Best", { wide: true });
  const stickM = A.touch.stick("move", { zone: (x, y, w) => x < w * 0.5, radius: 50 });
  const stickA = A.touch.stick("aim", { zone: (x, y, w) => x >= w * 0.5, radius: 50 });
  const btnDash = A.touch.button("dash", { label: "Dash", slop: 12 });

  // ------------------------------------------------------------ state
  let G = null, demo = false, demoWait = 0, featured = null;
  let sc = 1, mini = 100;
  const cam = { x: 1000, y: 1000, ready: false };
  let parts = [], floats = [], feed = [], banner = null, shake = 0, flash = 0;
  let hints = { move: false, shoot: false, dash: false }, hintsSeen = false;
  let mouseT = -99, lastAim = 0;
  const autoSkill = A.params.has("auto") ? A.qnum("auto", 0.8) : null;

  function init() {
    hintsSeen = !!A.store.get("hints", false);
    A.hud.set("best", A.best() === null ? "–" : mm(A.best()));
    const cv = document.querySelector(".ar-canvas");
    if (cv) cv.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  function layout() {
    const portrait = A.H > A.W * 1.1;
    sc = portrait ? A.W / 520 : Math.min(A.W / 900, A.H / 580);
    sc = clamp(sc, 0.55, 1.4);
    mini = portrait ? 76 : 104;
    stickM.home(74, A.H - 96);
    stickA.home(A.W - 74, A.H - 96);
    btnDash.place(A.W - 62, A.H - 214, 30);
  }

  const newMatch = (seed, isDemo) => {
    demo = isDemo;
    const tutorial = !isDemo;
    G = S.create(seed, { brain: BOT.brain, demo: isDemo, pre: isDemo ? 0 : hintsSeen ? 3.5 : 7, tutorial, autoHuman: !isDemo && autoSkill !== null ? autoSkill : undefined });
    parts = []; floats = []; feed = []; banner = null; shake = 0; flash = 0; demoWait = 0;
    hints = { move: false, shoot: false, dash: false };
    featured = isDemo ? G.funds[0] : G.human;
    cam.ready = false;
    miniBg = null;
  };
  function onTitle() { newMatch(((Date.now() % 100000) | 0) + 3, true); }
  function onStart() {
    const seed = A.params.has("seed") ? A.qnum("seed", 1) : ((Date.now() / 7) % 1e6) | 0;
    newMatch(seed, false);
    if (G.pre > 0) banner = { text: "Pre-market", sub: hintsSeen ? "" : "Practise on the cardboard cut-out", t: Math.min(G.pre, 3.2) };
    A.sfx("cash");
  }

  // ------------------------------------------------------------ input
  const toWorld = (px, py) => [(px - A.W / 2) / sc + cam.x, (py - A.H / 2) / sc + cam.y];
  // The visible fund (or the cut-out) nearest an angle, for keyboard and thumb aiming.
  function assist(f, ang, cone) {
    let best = null, bs = 1e9;
    const consider = (x, y, vx, vy) => {
      const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy);
      if (d > 640 || d < 1) return;
      const off = Math.abs(C.angDiff(ang === null ? 0 : ang, Math.atan2(dy, dx)));
      if (ang !== null && off > cone) return;
      if (!G.los(f.x, f.y, x, y)) return;
      const s = d + (ang === null ? 0 : off * 400);
      if (s < bs) { const tt = d / S.DART_V; bs = s; best = Math.atan2(dy + vy * tt, dx + vx * tt); }
    };
    if (G.started) { for (const e of G.funds) if (e.alive && e !== f) consider(e.x, e.y, e.vx, e.vy); }
    else if (G.dummy && G.dummy.alive) consider(G.dummy.x, G.dummy.y, 0, 0);
    return best;
  }
  function humanInput() {
    const f = G.human;
    let mx = (A.down("right") ? 1 : 0) - (A.down("left") ? 1 : 0), my = (A.down("down") ? 1 : 0) - (A.down("up") ? 1 : 0);
    if (stickM.active && stickM.mag > 0.12) { mx = stickM.x; my = stickM.y; }
    const m = Math.hypot(mx, my);
    if (m > 1) { mx /= m; my /= m; }
    let aim = lastAim, fire = false;
    if (A.touch.on) {
      if (stickA.active && stickA.mag > 0.28) {
        const a = assist(f, stickA.ang, 0.26);
        aim = a === null ? stickA.ang : a;
        fire = stickA.mag > 0.42;
      } else if (m > 0.2) aim = Math.atan2(my, mx);
    } else {
      const fresh = A.pointer.type === "mouse" && A.pointer.x >= 0 && A.time - mouseT < 4;
      if (fresh) { const [wx, wy] = toWorld(A.pointer.x, A.pointer.y); aim = Math.atan2(wy - f.y, wx - f.x); }
      fire = (A.pointer.down && A.pointer.type !== "touch") || A.down("fire");
      if (A.down("fire") && !fresh) { const a = assist(f, null, 0); if (a !== null) aim = a; else if (m > 0.2) aim = Math.atan2(my, mx); }
      else if (!fresh && m > 0.2) aim = Math.atan2(my, mx);
    }
    lastAim = aim;
    return { mx, my, aim, fire, dash: A.pressed("dash") };
  }

  // ------------------------------------------------------------ effects from sim events
  const nameOf = (f, subject) => (f.human ? (subject ? "You" : "you") : f.name);
  const FEED_SHOT = [(a, b) => `${a} shorted ${b} to zero`, (a, b) => `${a} took ${b} private`, (a, b) => `${a} front-ran ${b}`, (a, b) => `${a} liquidated ${b}`];
  const FEED_FED = [(b) => `${b} couldn't refinance`, (b) => `${b} drowned in interest`, (b) => `The Fed blew up ${b.replace(/^You$/, "you")}`];
  const ITEM = {
    lev: { label: "Leverage", glyph: "2×", color: COL.key, got: "Leverage 2×: dealt and taken" },
    hedge: { label: "Hedge", glyph: "H", color: COL.blue, got: "Hedged: 3 shorts blocked" },
    bail: { label: "Bailout", glyph: "+", color: COL.up, got: "Bailout +$40M" },
    algo: { label: "HFT", glyph: "»", color: COL.violet, got: "HFT: rapid fire" },
  };
  const near = (x, y, d) => (x - cam.x) ** 2 + (y - cam.y) ** 2 < d * d;
  const puff = (x, y, n, color, spd = 140, life = 0.5, size = 3, kind = "dot") => {
    if (A.reduced) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = spd * (0.35 + Math.random() * 0.8);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.7 + Math.random() * 0.6), max: life, color, size: size * (0.6 + Math.random() * 0.8), kind, rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 12 });
    }
  };
  const floatText = (x, y, text, color, big) => floats.push({ x, y, text, color, life: big ? 1.6 : 1.1, max: big ? 1.6 : 1.1, big: !!big });
  const kick = (a) => { if (!A.reduced) shake = Math.max(shake, a); };
  const pushFeed = (text, mine) => { feed.unshift({ text, t: 6, mine }); if (feed.length > 5) feed.length = 5; };
  function handle(e) {
    const loud = !demo;
    const H = G.human;
    switch (e.type) {
      case "shot":
        e.f._shotAt = A.time;
        if (loud && e.f.human) A.sfx("shoot", 45);
        else if (loud && H && H.alive && (e.f.x - H.x) ** 2 + (e.f.y - H.y) ** 2 < 420 * 420) A.sfx("tick", 110);
        break;
      case "hit":
        puff(e.x, e.y, 6, e.lev ? COL.key : COL.down, 150, 0.35, 2.4);
        if (e.f.human) { floatText(e.f.x, e.f.y - e.f.r - 14, "−" + mm(e.amt), COL.down); kick(5); flash = 0.22; if (loud) A.sfx("hurt", 70); }
        else if (e.s.human) { floatText(e.x, e.y - 12, "+" + mm(e.amt), COL.up); if (loud) A.sfx("hit", 45); }
        break;
      case "hedged":
        puff(e.x, e.y, 6, COL.blue, 120, 0.35, 2.2);
        if (e.f.human || e.s.human) { floatText(e.x, e.y - 14, "Hedged", COL.blue); if (loud) A.sfx("bump", 80); }
        break;
      case "dodge": if (e.f.human) { floatText(e.f.x, e.f.y - 26, "Dodged", COL.white); if (loud) A.sfx("whoosh", 120); } break;
      case "thunk": if (H && e.o === H.id) { puff(e.x, e.y, 3, COL.amberLo, 70, 0.25, 2); if (loud) A.sfx("click", 90); } break;
      case "dash": if (e.f.human) { hints.dash = true; if (loud) A.sfx("dash"); } break;
      case "pickup":
        puff(e.x, e.y, 10, ITEM[e.kind].color, 120, 0.5, 2.4);
        if (e.f.human) { floatText(e.x, e.y - 20, ITEM[e.kind].got, ITEM[e.kind].color, true); if (loud) A.sfx("pickup"); }
        break;
      case "cash": if (e.f.human) { floatText(e.x, e.y - 14, "+" + mm(e.v) + " fire sale", COL.up); if (loud) A.sfx("coin", 40); } break;
      case "blowup": {
        const col = e.f.color;
        puff(e.x, e.y, 26, col, 260, 0.9, 4, "confetti");
        puff(e.x, e.y, 10, COL.up, 170, 1.0, 5, "bill");
        if (near(e.x, e.y, 700)) { kick(e.f.human ? 12 : 6); if (loud) A.sfx("boom", 60); }
        const by = e.by;
        if (by) pushFeed(C.rng((e.f.id + 1) * 31 + (by.id + 1)).pick(FEED_SHOT)(nameOf(by, true), nameOf(e.f, false)), by.human || e.f.human);
        else pushFeed(C.rng(e.f.id * 7 + 3).pick(FEED_FED)(nameOf(e.f, true)), e.f.human);
        if (by && by.human && !e.f.human) { floatText(e.x, e.y - 34, "Blew up " + e.f.name, COL.key, true); if (loud) A.sfx("cash"); }
        break;
      }
      case "fomc":
        banner = e.last ? { text: "Cheap money is gone", sub: "Rates " + e.rate.toFixed(2) + "%. Everyone pays.", t: 2.6, bad: true }
          : { text: "Rates +" + e.bp + " bp", sub: "Cheap money shrinks", t: 2.2, bad: true };
        pushFeed("FOMC: rates now " + e.rate.toFixed(2) + "%", false);
        if (loud) A.sfx("alarm");
        break;
      case "bell": banner = { text: "Opening bell", sub: "Eleven other funds. Short them.", t: 2.2 }; if (loud) A.sfx("bell"); break;
      case "closed": if (e.f && H && G.dummy) floatText(e.x, e.y - 12, "Market's closed", COL.grey); break;
      case "dummy": puff(e.x, e.y, 5, COL.paper, 120, 0.3, 2.4); hints.shoot = true; if (loud) A.sfx("hit", 45); break;
      case "dummy-pop": puff(e.x, e.y, 18, COL.paper, 220, 0.7, 3.5, "confetti"); floatText(e.x, e.y - 30, "Fire sale: grab the cash", COL.up, true); if (loud) A.sfx("pop"); break;
    }
  }

  // ------------------------------------------------------------ update
  function update(dt) {
    for (const q of parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 2.6 * dt; q.vy *= 1 - 2.6 * dt; q.rot += q.spin * dt; }
    parts = parts.filter((q) => q.life > 0);
    if (parts.length > 400) parts.splice(0, parts.length - 400);
    for (const f of floats) { f.life -= dt; f.y -= 30 * dt; }
    floats = floats.filter((f) => f.life > 0);
    for (const l of feed) l.t -= dt;
    feed = feed.filter((l) => l.t > 0);
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
    shake = Math.max(0, shake - dt * 28);
    flash = Math.max(0, flash - dt);
    if (!G) return;
    if (A.mode === "over") { updateCamera(dt); return; }
    if (A.mode === "title" && !demo) newMatch(((Date.now() % 100000) | 0) + 3, true);
    if (A.pointer.x >= 0 && A.pointer.type === "mouse" && (A.pointer.moved || 0) > 0) mouseT = A.time - Math.min(4, (performance.now() - A.pointer.moved) / 1000);

    if (demo) {
      G.step(dt, null);
      if (G.over) { demoWait += dt; if (demoWait > 2.5) newMatch(((Date.now() % 100000) | 0) + 9, true); }
    } else if (A.mode === "play" || A.mode === "ending") {
      const H = G.human;
      const hin = A.mode === "play" && H.alive && autoSkill === null ? humanInput() : null;
      if (hin) { if (Math.hypot(hin.mx, hin.my) > 0.3 && H.moved > 60) hints.move = true; }
      G.step(dt, hin);
    }
    for (const e of G.events) handle(e);
    G.events.length = 0;

    if (!demo && A.mode === "play") {
      const H = G.human;
      A.hud.set("cap", mm(H.cap), H.cap < 100 ? "down" : H.cap > 100 ? "up" : "");
      A.hud.set("left", String(G.alive));
      A.hud.set("rate", G.ring.rate.toFixed(2) + "%");
      if (!hintsSeen && hints.move && hints.shoot && hints.dash) { hintsSeen = true; A.store.set("hints", true); }
      if (!H.alive) finish(false);
      else if (G.over) finish(true);
    }
    updateCamera(dt);
  }

  function updateCamera(dt) {
    if (!G) return;
    let tx, ty;
    if (demo) {
      if (!featured || !featured.alive) { const al = G.funds.filter((f) => f.alive).sort((a, b) => b.cap - a.cap); featured = al[0] || featured; }
      tx = featured.x; ty = featured.y;
    } else {
      const H = G.human;
      tx = H.x; ty = H.y;
      if (H.alive && !A.touch.on && A.pointer.x >= 0 && A.time - mouseT < 4) {
        const [wx, wy] = toWorld(A.pointer.x, A.pointer.y);
        tx += clamp((wx - H.x) * 0.16, -150, 150); ty += clamp((wy - H.y) * 0.16, -110, 110);
      }
    }
    if (!cam.ready) { cam.x = tx; cam.y = ty; cam.ready = true; return; }
    const k = 1 - Math.exp(-dt * (demo ? 2.5 : 7));
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  }

  const WIN_LINES = ["Everyone else was a greater fool.", "Last one holding capital. That is the whole job.", "The Fed tightened. You did not.", "You are now the market. Congratulations, and sorry."];
  const FED_LINES = ["Interest ate you. It always does.", "You were outside the cheap money when the music stopped.", "Rates went up. You did not move.", "You could not refinance. Nobody could."];
  const SHOT_LINES = (by) => [`${by} took your fund private.`, `${by} shorted you to zero and kept the change.`, `${by} front-ran you, then you ran out.`, `Your investors now work for ${by}.`];
  const ord = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");
  const clock = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  function finish(won) {
    const f = G.human, place = won ? 1 : f.place, n = G.funds.length;
    const by = f.by >= 0 ? G.funds[f.by] : null;
    const r = C.rng(Math.round(f.peak * 7) + f.shots);
    const res = A.end({
      stamp: won ? "Last fund" : "Blown up", good: won,
      kicker: `Tightening · ${ord(place)} of ${n}`,
      title: won ? "Last fund standing" : by ? "Shorted to zero" : "Margin-called by the Fed",
      line: won ? r.pick(WIN_LINES) : by ? r.pick(SHOT_LINES(by.name)) : r.pick(FED_LINES),
      scoreLabel: "Peak AUM", score: Math.round(f.peak),
      stats: [
        ["Place", ord(place) + " of " + n],
        ["Shorts landed", f.hits + " of " + f.shots],
        ["Funds blown up", String(f.kills)],
        ["Capital taken", mm(f.dealt)],
        ["Fire sales bought", mm(f.bought)],
        ["Survived", clock(won ? G.t : f.outAt)],
      ],
    }, won ? 1600 : 1500);
    if (res) A.hud.set("best", mm(res.best));
    if (won) { A.sfx("win"); kick(4); } else A.sfx("lose");
  }

  // ------------------------------------------------------------ drawing
  let hatch = null, miniBg = null;
  const hatchPattern = (ctx) => {
    if (hatch) return hatch;
    const c = document.createElement("canvas"); c.width = c.height = 14;
    const g = c.getContext("2d");
    g.strokeStyle = "rgba(255,97,80,.30)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-2, 16); g.lineTo(16, -2); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(12, 16); g.lineTo(16, 12); g.stroke();
    hatch = ctx.createPattern(c, "repeat");
    return hatch;
  };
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
    ctx.fillStyle = "rgba(0,0,0,.65)"; const w = ctx.measureText(text).width + 10; ctx.fillRect(x - w / 2, y - 9, w, 18);
    ctx.fillStyle = color; ctx.fillText(text, x, y + 0.5);
  };

  function render(ctx) {
    ctx.fillStyle = "#050403"; ctx.fillRect(0, 0, A.W, A.H);
    if (!G) return;
    const sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? (Math.random() - 0.5) * shake : 0;
    const ox = A.W / 2 - cam.x * sc + sx, oy = A.H / 2 - cam.y * sc + sy;
    const X = (x) => ox + x * sc, Y = (y) => oy + y * sc;
    const vw = A.W / sc, vh = A.H / sc, x0 = cam.x - vw / 2 - 60, x1 = cam.x + vw / 2 + 60, y0 = cam.y - vh / 2 - 60, y1 = cam.y + vh / 2 + 60;
    const inView = (x, y, m = 40) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;

    // the trading floor
    ctx.fillStyle = "#0b0906"; ctx.fillRect(X(0), Y(0), S.MAP * sc, S.MAP * sc);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = Math.max(0, Math.floor(x0 / 100) * 100); gx <= Math.min(S.MAP, x1); gx += 100) { const px = Math.round(X(gx)) + 0.5; ctx.moveTo(px, Math.max(0, Y(0))); ctx.lineTo(px, Math.min(A.H, Y(S.MAP))); }
    for (let gy = Math.max(0, Math.floor(y0 / 100) * 100); gy <= Math.min(S.MAP, y1); gy += 100) { const py = Math.round(Y(gy)) + 0.5; ctx.moveTo(Math.max(0, X(0)), py); ctx.lineTo(Math.min(A.W, X(S.MAP)), py); }
    ctx.strokeStyle = "rgba(255,181,71,.055)"; ctx.stroke();
    ctx.strokeStyle = COL.ruleHi; ctx.lineWidth = 2; ctx.strokeRect(X(0), Y(0), S.MAP * sc, S.MAP * sc);

    // desks, racks, pillars
    for (const o of G.obstacles) {
      if (o.x > x1 || o.x + o.w < x0 || o.y > y1 || o.y + o.h < y0) continue;
      const rx = X(o.x), ry = Y(o.y), rw = o.w * sc, rh = o.h * sc;
      ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.fillRect(rx + 4 * sc, ry + 6 * sc, rw, rh);
      if (o.kind === "rack") {
        ctx.fillStyle = "#101216"; ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = "#3a4250"; ctx.lineWidth = 1.5; ctx.strokeRect(rx + 0.75, ry + 0.75, rw - 1.5, rh - 1.5);
        const vert = o.h > o.w, n = Math.floor((vert ? o.h : o.w) / 16);
        for (let i = 1; i < n; i++) {
          const on = ((i * 7 + Math.floor(A.time * 3 + o.v * 10)) % 5) !== 0;
          ctx.fillStyle = on ? (i % 3 ? "#42d77d" : COL.amber) : "#1d2a1f";
          const lx = vert ? rx + rw * 0.3 : rx + i * 16 * sc, ly = vert ? ry + i * 16 * sc : ry + rh * 0.3;
          ctx.fillRect(lx, ly, 2.2 * sc + 1, 2.2 * sc + 1);
        }
      } else if (o.kind === "pillar") {
        ctx.fillStyle = "#18120b"; ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = COL.ruleHi; ctx.lineWidth = 1.5; ctx.strokeRect(rx + 0.75, ry + 0.75, rw - 1.5, rh - 1.5);
        ctx.strokeRect(rx + rw * 0.25, ry + rh * 0.25, rw * 0.5, rh * 0.5);
      } else {
        ctx.fillStyle = "#1c150c"; ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = COL.ruleHi; ctx.lineWidth = 1.5; ctx.strokeRect(rx + 0.75, ry + 0.75, rw - 1.5, rh - 1.5);
        // monitors along the long side
        const horiz = o.w >= o.h, len = horiz ? o.w : o.h, n = Math.max(2, Math.floor(len / 46));
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n, mw = 30, mh = 9;
          const cx = horiz ? o.x + o.w * t : o.x + o.w * 0.5, cy = horiz ? o.y + o.h * 0.42 : o.y + o.h * t;
          const w = (horiz ? mw : mh) * sc, h = (horiz ? mh : mw) * sc;
          ctx.fillStyle = "#0d1624"; ctx.fillRect(X(cx) - w / 2, Y(cy) - h / 2, w, h);
          ctx.fillStyle = (i + Math.floor(o.v * 7)) % 3 === 0 ? "rgba(255,97,80,.75)" : "rgba(66,215,125,.7)";
          if (horiz) ctx.fillRect(X(cx) - w / 2 + 2, Y(cy) - 1, w - 4, Math.max(1, 1.4 * sc));
          else ctx.fillRect(X(cx) - 1, Y(cy) - h / 2 + 2, Math.max(1, 1.4 * sc), h - 4);
        }
      }
    }

    // the ring of cheap money
    const R = G.ring;
    if (G.started || demo) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, A.W, A.H);
      if (R.r > 0) ctx.arc(X(R.cx), Y(R.cy), R.r * sc, 0, TAU, true);
      ctx.fillStyle = "rgba(255,70,50,.10)"; ctx.fill("evenodd");
      ctx.fillStyle = hatchPattern(ctx); ctx.fill("evenodd");
      ctx.restore();
      if (R.r > 0) {
        ctx.lineWidth = 3; ctx.strokeStyle = COL.down;
        ctx.beginPath(); ctx.arc(X(R.cx), Y(R.cy), R.r * sc, 0, TAU); ctx.stroke();
      }
      if (R.phase === "hold" && R.nr > 0 && G.STAGES[R.stage + 1]) {
        ctx.setLineDash([10, 8]); ctx.lineWidth = 1.6; ctx.strokeStyle = "rgba(242,240,234,.55)";
        ctx.beginPath(); ctx.arc(X(R.ncx), Y(R.ncy), R.nr * sc, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
    }

    // pickups and fire-sale cash
    const H = G.human;
    for (const it of G.items) {
      if (!inView(it.x, it.y)) continue;
      const k = ITEM[it.kind], bob = A.reduced ? 0 : Math.sin(A.time * 3 + it.x) * 2.5, pop = Math.min(1, it.t * 4);
      const x = X(it.x), y = Y(it.y + bob), r = 12 * sc * pop + 2;
      ctx.fillStyle = "rgba(0,0,0,.5)"; ctx.beginPath(); ctx.ellipse(x, Y(it.y) + 13 * sc, r * 0.9, r * 0.35, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = COL.ink; ctx.stroke();
      ctx.fillStyle = COL.ink; ctx.font = `600 ${Math.round(12 * sc + 3)}px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(k.glyph, x, y + 1);
      if (H && H.alive && (it.x - H.x) ** 2 + (it.y - H.y) ** 2 < 300 * 300) {
        ctx.font = `500 10px ${MONO}`; ctx.fillStyle = k.color; ctx.fillText(k.label, x, y + r + 10);
      }
    }
    for (const c of G.cash) {
      if (!inView(c.x, c.y)) continue;
      const x = X(c.x), y = Y(c.y), w = 15 * sc + 3, h = 9 * sc + 2;
      ctx.save(); ctx.translate(x, y); ctx.rotate(((c.x * 13 + c.y * 7) % 10) / 10 - 0.5);
      ctx.fillStyle = "#1f7a45"; ctx.fillRect(-w / 2, -h / 2 + 2, w, h);
      ctx.fillStyle = COL.up; ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = "#0b3d22"; ctx.font = `600 ${Math.round(8 * sc + 3)}px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("$", 0, 0.5);
      ctx.restore();
    }

    // the practice cut-out
    const Dm = G.dummy;
    if (Dm && Dm.alive && !G.started) {
      const x = X(Dm.x), y = Y(Dm.y), w = 30 * sc, h = 40 * sc, jig = Dm.hurtT > 0 && !A.reduced ? (Math.random() - 0.5) * 4 : 0;
      ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(x - w / 2 + 4, y - h / 2 + 6, w, h);
      ctx.fillStyle = Dm.hurtT > 0 ? COL.white : "#c9a86a"; ctx.fillRect(x - w / 2 + jig, y - h / 2, w, h);
      ctx.strokeStyle = "#6b5330"; ctx.lineWidth = 1.5; ctx.strokeRect(x - w / 2 + jig, y - h / 2, w, h);
      ctx.fillStyle = COL.ink; ctx.font = `600 ${Math.round(7 * sc + 3)}px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("PAPER", x + jig, y - 5 * sc); ctx.fillText("HANDS", x + jig, y + 6 * sc);
      ctx.fillStyle = COL.down; ctx.fillRect(x - w / 2, y + h / 2 + 4, w * (Dm.cap / Dm.max), 3);
    }

    // darts
    ctx.lineCap = "round";
    for (const d of G.darts) {
      if (!inView(d.x, d.y)) continue;
      const mine = H && d.o === H.id;
      ctx.strokeStyle = d.mult > 1 ? COL.key : mine ? COL.amberHi : COL.down;
      ctx.lineWidth = (d.mult > 1 ? 3.2 : 2.4) * Math.max(0.8, sc);
      ctx.beginPath(); ctx.moveTo(X(d.x - d.vx * 0.016), Y(d.y - d.vy * 0.016)); ctx.lineTo(X(d.x), Y(d.y)); ctx.stroke();
    }
    ctx.lineCap = "butt";

    // funds
    for (const f of G.funds) if (f.alive && inView(f.x, f.y)) drawFund(ctx, f, X, Y);

    // particles and floats
    for (const q of parts) {
      if (!inView(q.x, q.y)) continue;
      ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
      ctx.fillStyle = q.color;
      if (q.kind === "confetti" || q.kind === "bill") {
        ctx.save(); ctx.translate(X(q.x), Y(q.y)); ctx.rotate(q.rot);
        const w = q.kind === "bill" ? q.size * 2.2 : q.size * 1.4, h = q.kind === "bill" ? q.size * 1.1 : q.size * 0.6;
        ctx.fillRect(-w / 2 * sc, -h / 2 * sc, w * sc, h * sc); ctx.restore();
      } else ctx.fillRect(X(q.x) - q.size / 2, Y(q.y) - q.size / 2, q.size, q.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const f of floats) {
      if (!inView(f.x, f.y)) continue;
      ctx.globalAlpha = clamp(f.life / f.max * 1.6, 0, 1);
      ctx.font = `600 ${f.big ? 14 : 12}px ${MONO}`;
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillText(f.text, X(f.x) + 1, Y(f.y) + 1);
      ctx.fillStyle = f.color; ctx.fillText(f.text, X(f.x), Y(f.y));
    }
    ctx.globalAlpha = 1;

    // aim reticle
    if (!demo && H && H.alive && A.mode === "play" && !A.touch.on && A.pointer.x >= 0 && A.time - mouseT < 4) {
      const px = A.pointer.x, py = A.pointer.y;
      ctx.strokeStyle = COL.amberHi; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(px, py, 9, 0, TAU);
      ctx.moveTo(px - 15, py); ctx.lineTo(px - 5, py); ctx.moveTo(px + 5, py); ctx.lineTo(px + 15, py);
      ctx.moveTo(px, py - 15); ctx.lineTo(px, py - 5); ctx.moveTo(px, py + 5); ctx.lineTo(px, py + 15); ctx.stroke();
    }

    if (!demo && H) drawPlayerAids(ctx, X, Y, H);
    drawMinimap(ctx);
    drawFeed(ctx);
    drawBanner(ctx);
    if (flash > 0 && H && !demo) { ctx.fillStyle = `rgba(255,97,80,${(flash * (A.reduced ? 0.4 : 0.8)).toFixed(3)})`; ctx.fillRect(0, 0, A.W, A.H); }
    if (A.params.get("fps") === "1") { ctx.fillStyle = COL.amber; ctx.font = `500 11px ${MONO}`; ctx.textAlign = "left"; ctx.fillText(A.fps().toFixed(0) + " fps", 6, A.H - 8); }
  }

  function drawFund(ctx, f, X, Y) {
    const x = X(f.x), y = Y(f.y), r = f.r * sc;
    if (f.dashT > 0 && !A.reduced) {
      ctx.globalAlpha = 0.3; ctx.fillStyle = f.color;
      for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(x - f.vx * 0.018 * k * sc, y - f.vy * 0.018 * k * sc, r, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.beginPath(); ctx.ellipse(x + 3, y + r * 0.85, r * 0.95, r * 0.4, 0, 0, TAU); ctx.fill();
    // aim notch
    const ax = Math.cos(f.aim), ay = Math.sin(f.aim);
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.moveTo(x + ax * (r + 9 * sc + 2), y + ay * (r + 9 * sc + 2)); ctx.lineTo(x + ax * r - ay * 6 * sc, y + ay * r + ax * 6 * sc); ctx.lineTo(x + ax * r + ay * 6 * sc, y + ay * r - ax * 6 * sc); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r + 3, 0, TAU); ctx.fill();
    let mood;
    if (f.hurtT > 0) mood = "shock";
    else if (f.cap < 30 || f.outside) mood = "worried";
    else if (f.human) mood = A.time - (f._shotAt || -9) < 0.4 ? "shout" : "grin";
    else mood = A.time - (f._shotAt || -9) < 0.5 ? "angry" : f.cap > 160 ? "smug" : "neutral";
    drawHead(ctx, face(f.face, mood), x, y, r);
    ctx.lineWidth = 1.4; ctx.strokeStyle = COL.ink; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    if (f.hurtT > 0) { ctx.globalAlpha = 0.45; ctx.fillStyle = COL.down; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    if (f.hedge > 0) {
      ctx.strokeStyle = COL.blue; ctx.lineWidth = 2.5;
      for (let k = 0; k < f.hedge; k++) { const a0 = -Math.PI / 2 + (k * TAU) / 3 + 0.12; ctx.beginPath(); ctx.arc(x, y, r + 8, a0, a0 + TAU / 3 - 0.24); ctx.stroke(); }
    }
    if (f.lev > 0) {
      ctx.strokeStyle = COL.key; ctx.lineWidth = 2;
      ctx.globalAlpha = A.reduced ? 0.9 : 0.55 + 0.45 * Math.sin(A.time * 10); ctx.beginPath(); ctx.arc(x, y, r + 5, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (f.algo > 0) { ctx.fillStyle = COL.violet; for (let k = 0; k < 3; k++) { const a = A.time * 6 + (k * TAU) / 3; ctx.fillRect(x + Math.cos(a) * (r + 7) - 1.5, y + Math.sin(a) * (r + 7) - 1.5, 3, 3); } }
    // name and capital
    ctx.font = `600 10px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const label = f.human ? "YOU" : f.tag;
    ctx.fillStyle = "rgba(0,0,0,.65)"; const lw = ctx.measureText(label).width + 8; ctx.fillRect(x - lw / 2, y - r - 21, lw, 13);
    ctx.fillStyle = f.human ? COL.amber : f.color; ctx.fillText(label, x, y - r - 14);
    ctx.font = `500 10px ${MONO}`; ctx.fillStyle = f.cap < 30 ? COL.down : COL.white;
    ctx.fillText(mm(f.cap), x, y + r + 12);
  }

  function drawPlayerAids(ctx, X, Y, H) {
    const R = G.ring;
    // pre-market: the controls, drawn where they are used
    if (!G.started && A.mode === "play") {
      const left = Math.max(0, G.pre);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `600 ${A.W < 500 ? 22 : 28}px ${SERIF}`; ctx.fillStyle = COL.white;
      ctx.fillText("Market opens in " + Math.ceil(left), A.W / 2, A.H * (A.W < 500 ? 0.3 : 0.26));
      if (!A.touch.on) {
        if (!hints.move) { let x = X(H.x) - 54; for (const k of ["W", "A", "S", "D"]) { keycap(ctx, x, Y(H.y) - 62, k); x += 36; } caption(ctx, X(H.x), Y(H.y) - 90, "move"); }
        if (!hints.dash) { keycap(ctx, X(H.x), Y(H.y) + 60, "Space"); caption(ctx, X(H.x), Y(H.y) + 86, "dash"); }
      }
      const Dm = G.dummy;
      if (Dm && Dm.alive && !hints.shoot) {
        if (A.touch.on) caption(ctx, X(Dm.x), Y(Dm.y) - 46, "Right thumb: aim and short it", COL.key);
        else { keycap(ctx, X(Dm.x), Y(Dm.y) - 50, "Click"); caption(ctx, X(Dm.x), Y(Dm.y) - 76, "short it"); }
      }
    }
    if (A.touch.on && A.mode === "play" && (!G.started || G.t < 8) && !(hints.move && hints.shoot && hints.dash)) {
      caption(ctx, 74, A.H - 166, "move");
      caption(ctx, A.W - 74, A.H - 166, "aim · short");
      if (!hints.dash) caption(ctx, A.W - 62, A.H - 262, "dash", COL.key);
    }
    if (!H.alive || !G.started) return;
    // outside the ring: say so, and point home
    if (H.outside) {
      const pulse = A.reduced ? 0.6 : 0.5 + 0.5 * Math.sin(A.time * 8);
      const g = ctx.createRadialGradient(A.W / 2, A.H / 2, Math.min(A.W, A.H) * 0.35, A.W / 2, A.H / 2, Math.max(A.W, A.H) * 0.75);
      g.addColorStop(0, "rgba(255,70,50,0)"); g.addColorStop(1, `rgba(255,70,50,${(0.18 + 0.14 * pulse).toFixed(3)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, A.W, A.H);
      const per = S.drainOf(R.rate, H.cap);
      caption(ctx, A.W / 2, A.H - (A.touch.on ? 200 : 40), R.r > 0 ? `Outside cheap money: −${mm(per)} a second` : `Rates ${R.rate.toFixed(2)}%: −${mm(per)} a second`, COL.down);
      if (R.r > 0) {
        const a = Math.atan2(R.cy - H.y, R.cx - H.x), x = X(H.x) + Math.cos(a) * (H.r * sc + 34), y = Y(H.y) + Math.sin(a) * (H.r * sc + 34);
        ctx.fillStyle = COL.white;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); ctx.lineTo(x + Math.cos(a + 2.4) * 10, y + Math.sin(a + 2.4) * 10); ctx.lineTo(x + Math.cos(a - 2.4) * 10, y + Math.sin(a - 2.4) * 10); ctx.fill();
      }
    }
    // rivals off screen: ticks on the edge
    const m = 14;
    for (const f of G.funds) {
      if (!f.alive || f.human) continue;
      const d = Math.hypot(f.x - H.x, f.y - H.y);
      if (d > 950) continue;
      const px = X(f.x), py = Y(f.y);
      if (px > -10 && px < A.W + 10 && py > -10 && py < A.H + 10) continue;
      const a = Math.atan2(py - A.H / 2, px - A.W / 2);
      const kx = (A.W / 2 - m) / Math.abs(Math.cos(a) || 1e-6), ky = (A.H / 2 - m) / Math.abs(Math.sin(a) || 1e-6), k = Math.min(kx, ky);
      const ex = A.W / 2 + Math.cos(a) * k, ey = A.H / 2 + Math.sin(a) * k;
      ctx.globalAlpha = clamp(1.2 - d / 950, 0.25, 1);
      ctx.fillStyle = f.color;
      ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * 8, ey + Math.sin(a) * 8); ctx.lineTo(ex + Math.cos(a + 2.5) * 8, ey + Math.sin(a + 2.5) * 8); ctx.lineTo(ex + Math.cos(a - 2.5) * 8, ey + Math.sin(a - 2.5) * 8); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMinimap(ctx) {
    const M = mini, pad = 10, x0 = A.W - M - pad, y0 = pad, k = M / S.MAP;
    if (!miniBg) {
      miniBg = document.createElement("canvas"); miniBg.width = miniBg.height = M * 2;
      const g = miniBg.getContext("2d"); g.scale(2, 2);
      g.fillStyle = "rgba(11,9,6,.88)"; g.fillRect(0, 0, M, M);
      g.fillStyle = "#3a2a12"; for (const o of G.obstacles) g.fillRect(o.x * k, o.y * k, Math.max(1, o.w * k), Math.max(1, o.h * k));
    }
    ctx.drawImage(miniBg, x0, y0, M, M);
    const R = G.ring;
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, M, M); ctx.clip();
    if (G.started || demo) {
      ctx.beginPath(); ctx.rect(x0, y0, M, M); if (R.r > 0) ctx.arc(x0 + R.cx * k, y0 + R.cy * k, R.r * k, 0, TAU, true);
      ctx.fillStyle = "rgba(255,70,50,.28)"; ctx.fill("evenodd");
      if (R.r > 0) { ctx.strokeStyle = COL.down; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x0 + R.cx * k, y0 + R.cy * k, R.r * k, 0, TAU); ctx.stroke(); }
      if (R.phase === "hold" && R.nr > 0 && G.STAGES[R.stage + 1]) { ctx.setLineDash([3, 3]); ctx.strokeStyle = COL.white; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x0 + R.ncx * k, y0 + R.ncy * k, R.nr * k, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    }
    const H = G.human;
    if (H && H.alive && !demo) { ctx.fillStyle = COL.amber; ctx.fillRect(x0 + H.x * k - 2.5, y0 + H.y * k - 2.5, 5, 5); }
    ctx.restore();
    ctx.strokeStyle = COL.ruleHi; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, M - 1, M - 1);
    // the policy clock under the map
    ctx.font = `500 10.5px ${MONO}`; ctx.textAlign = "right"; ctx.textBaseline = "top";
    let line;
    if (!G.started) line = "Opens in " + Math.ceil(G.pre);
    else if (R.phase === "hold" && G.STAGES[R.stage + 1]) line = "FOMC in " + clock(Math.max(0, R.left));
    else if (R.phase === "shrink") line = "Hiking " + clock(Math.max(0, R.left));
    else line = "No cheap money";
    ctx.fillStyle = "rgba(0,0,0,.6)"; const w = ctx.measureText(line).width + 8; ctx.fillRect(A.W - pad - w, y0 + M + 4, w, 15);
    ctx.fillStyle = R.phase === "shrink" || !G.STAGES[R.stage + 1] ? COL.down : COL.amberHi; ctx.fillText(line, A.W - pad - 4, y0 + M + 6);
    const line2 = "Rate " + R.rate.toFixed(2) + "% · " + G.alive + " funds";
    const w2 = ctx.measureText(line2).width + 8;
    ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(A.W - pad - w2, y0 + M + 20, w2, 15);
    ctx.fillStyle = COL.grey; ctx.fillText(line2, A.W - pad - 4, y0 + M + 22);
  }

  function drawFeed(ctx) {
    if (!feed.length) return;
    const maxW = A.W - mini - 40;
    ctx.font = `500 ${A.W < 500 ? 10.5 : 11.5}px ${MONO}`; ctx.textAlign = "left"; ctx.textBaseline = "top";
    let y = 10;
    for (const l of feed.slice(0, A.W < 500 ? 3 : 5)) {
      ctx.globalAlpha = clamp(l.t, 0, 1);
      let t = l.text;
      while (ctx.measureText(t).width > maxW && t.length > 8) t = t.slice(0, -2);
      if (t !== l.text) t = t.slice(0, -1) + "…";
      const w = ctx.measureText(t).width + 10;
      ctx.fillStyle = "rgba(0,0,0,.62)"; ctx.fillRect(8, y, w, 17);
      ctx.fillStyle = l.mine ? COL.key : COL.white; ctx.fillText(t, 13, y + 2.5);
      y += 20;
    }
    ctx.globalAlpha = 1;
  }

  function drawBanner(ctx) {
    if (!banner) return;
    const a = clamp(banner.t * 2.5, 0, 1), y = A.H * (A.W < 500 ? 0.2 : 0.17);
    ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `600 ${A.W < 500 ? 26 : 34}px ${SERIF}`;
    const w = ctx.measureText(banner.text).width + 36;
    ctx.fillStyle = banner.bad ? "rgba(60,8,4,.82)" : "rgba(11,9,6,.85)"; ctx.fillRect(A.W / 2 - w / 2, y - 26, w, banner.sub ? 70 : 52);
    ctx.strokeStyle = banner.bad ? COL.down : COL.amberLo; ctx.lineWidth = 1.5; ctx.strokeRect(A.W / 2 - w / 2 + 0.75, y - 25.25, w - 1.5, (banner.sub ? 70 : 52) - 1.5);
    ctx.fillStyle = banner.bad ? "#ffd0c8" : COL.white; ctx.fillText(banner.text, A.W / 2, y);
    if (banner.sub) { ctx.font = `500 12px ${MONO}`; ctx.fillStyle = banner.bad ? COL.down : COL.amber; ctx.fillText(banner.sub, A.W / 2, y + 28); }
    ctx.globalAlpha = 1;
  }

  A.debug = () => G;   // for the playtests
  A.run();
})();

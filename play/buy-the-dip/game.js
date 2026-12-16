// Buy the Dip: drawing, input and the run, around the simulation (sim.js) and the demo bot (bot.js).
// Everyone in it is made up.
(function () {
  "use strict";
  const S = window.BuyTheDipSim, BOT = window.BuyTheDipBot, C = window.ArcadeCore;
  const { clamp, lerp } = C;
  const SLOT = S.SLOT;
  const COL = {
    amber: "#ffb547", amberHi: "#ffd79a", amberLo: "#b07a2c", white: "#f2f0ea", grey: "#8d8a83", rule: "#3a2a12",
    up: "#42d77d", upHi: "#b9f3cf", down: "#ff6150", downHi: "#ffc0b6", key: "#f2c230", keyEdge: "#9c7a14",
    ink: "#0f1a2b", navy: "#0b2a4a", paper: "#fdfdfb",
  };
  const MONO = '"IBM Plex Mono", ui-monospace, Consolas, monospace';
  const PLAYER_FACE = { skin: 0.3, hair: "side", hairTone: 0.12, top: "vest", tie: false, age: 0.2, jaw: 0.55, brows: 0.42, mouth: 0.62, head: 0.45 };
  const CLERK_FACE = { skin: 0.14, hair: "receding", hairTone: 0.6, glasses: "square", top: "suit", tie: true, age: 0.74, jaw: 0.42, brows: 0.72, mouth: 0.3, nose: 0.62 };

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
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = COL.paper; ctx.fill();
    if (img && img.complete && img.naturalWidth) {
      ctx.clip();
      const k = img.naturalWidth / 200, half = 58;
      ctx.drawImage(img, (100 - half) * k, (90 - half) * k, 2 * half * k, 2 * half * k, x - r, y - r, 2 * r, 2 * r);
    }
    ctx.restore();
    ctx.lineWidth = 1.6; ctx.strokeStyle = COL.ink;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  };

  const A = Arcade.create({
    slug: "buy-the-dip", title: "Buy the Dip", code: "DIP",
    aria: "Buy the Dip: a runner on a live price chart. The candles are platforms.",
    attract: true,
    fmtScore: (v) => C.money(v),
    ticket: {
      head: "Arcade, 1 to 4 min", concept: "Margin call",
      tagline: "Run along a live price chart. Every candle is a platform. A man from the margin desk is walking up behind you.",
      cast: [{ face: PLAYER_FACE, mood: "grin" }, { face: CLERK_FACE, mood: "smug" }],
      keys: [[["←", "→"], "run"], [["Space"], "jump, hold for higher"]],
      touchKeys: [[["◀", "▶"], "run"], [["▲"], "jump, hold for higher"]],
    },
    init, layout, update, render, onStart, onTitle,
  });
  A.bind({ left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"], jump: ["Space", "ArrowUp", "KeyW", "KeyZ", "KeyK"] });
  A.hud.add("cash", "Portfolio");
  A.hud.add("lev", "Leverage");
  A.hud.add("day", "Day", { wide: true });
  A.hud.add("best", "Best", { wide: true });

  const btnL = A.touch.button("left", { icon: "left", group: "dpad", slop: 22 });
  const btnR = A.touch.button("right", { icon: "right", group: "dpad", slop: 22 });
  const btnJ = A.touch.button("jump", { icon: "up", slop: 30 });

  // ------------------------------------------------------------ state
  let W = null, demo = false, bot = null, demoWait = 0;
  let view = { x: 0, y: 0, w: 1, h: 1 }, sc = 1, padH = 0;
  let cam = { x: 0, y: 0, ready: false };
  let parts = [], floats = [], banner = null, shake = 0, flash = 0;
  let ringT = 0, hintsSeen = false;
  let runSeed = 1;
  const autoSkill = A.params.has("auto") ? A.qnum("auto", 0.8) : null;
  let autoBot = null;

  function init() {
    hintsSeen = !!A.store.get("hints", false);
    A.hud.set("best", A.best() === null ? "–" : C.money(A.best()));
  }

  function layout() {
    const portraitPads = A.touch.on && A.H > A.W * 1.1;
    padH = portraitPads ? clamp(Math.round(A.H * 0.22), 140, 190) : 0;
    view = { x: 0, y: 0, w: A.W, h: A.H - padH };
    sc = Math.min(view.w / (A.portrait ? 420 : 520), view.h / 420, 1.6);   // phones: a closer camera
    const r = portraitPads ? clamp(Math.round(A.W * 0.11), 34, 44) : 34;
    const by = portraitPads ? A.H - padH / 2 + 4 : A.H - r - 20;
    btnL.place(20 + r, by, r);
    btnR.place(20 + 3 * r + 16, by, r);
    btnJ.place(A.W - 20 - r * 1.2, by, Math.round(r * 1.2));
  }

  const newWorld = (seed, isDemo) => {
    W = S.create(seed, { tutorial: true });
    demo = isDemo;
    bot = isDemo ? BOT.makeBot(0.78, seed + 99) : null;
    parts = []; floats = []; banner = null; shake = 0; flash = 0;
    cam.ready = false;
  };
  function onTitle() { newWorld((Date.now() % 100000) + 7, true); }
  function onStart() {
    runSeed = A.params.has("seed") ? A.qnum("seed", 1) : ((Date.now() / 7) % 1e6) | 0;
    newWorld(runSeed, false);
    autoBot = autoSkill === null ? null : BOT.makeBot(autoSkill, runSeed + 5);
    A.sfx("cash");
  }

  // ------------------------------------------------------------ effects from sim events
  const puff = (x, y, n, color, spd = 120, life = 0.5, size = 3) => {
    if (A.reduced) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = spd * (0.4 + Math.random() * 0.8);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spd * 0.3, life, max: life, color, size: size * (0.6 + Math.random() * 0.8), g: 400 });
    }
  };
  const floatText = (x, y, text, color) => floats.push({ x, y, text, color, life: 1.1 });
  const kick = (a) => { if (!A.reduced) shake = Math.max(shake, a); };
  const REGIME_NAMES = { calm: "Calm", bubble: "Bubble", crash: "Crash", chop: "Chop" };
  const handle = (e) => {
    const quiet = demo;
    switch (e.type) {
      case "jump": if (!quiet) A.sfx("jump"); break;
      case "land": puff(e.x, e.y, 5, "rgba(242,240,234,.5)", 60, 0.35, 2.5); if (!quiet && e.v > 700) A.sfx("land"); break;
      case "coin": puff(e.x, e.y, 6, COL.amberHi, 110, 0.4, 2); floatText(e.x, e.y - 14, "+" + C.money(e.amount), COL.amberHi); if (!quiet) A.sfx("coin", 25); break;
      case "dip": puff(e.x, e.y, 14, COL.key, 170, 0.6, 2.6); floatText(e.x, e.y - 16, "Bought the dip +" + C.money(e.amount), COL.key); if (!quiet) A.sfx("bigcoin"); break;
      case "hurt": puff(e.x, e.y, 10, COL.down, 160, 0.5, 3); if (e.amount) floatText(e.x, e.y - 20, C.money(e.amount), COL.down); kick(9); flash = 0.25; if (!quiet) A.sfx("hurt"); break;
      case "crumble": if (!quiet) A.sfx("thud", 120); break;
      case "cat": puff(e.x, e.y, 8, COL.white, 150, 0.45, 2.5); kick(4); if (!quiet) A.sfx("boing"); break;
      case "bear-bounce": puff(e.x, e.y, 6, COL.white, 90, 0.35, 2); if (!quiet) A.sfx("pop"); break;
      case "trample": puff(e.x, e.y, 12, COL.down, 200, 0.5, 3); floatText(e.x, e.y - 30, "Bears trampled", COL.up); if (!quiet) A.sfx("thud"); break;
      case "ride": puff(e.x, e.y, 10, COL.up, 150, 0.5, 3); floatText(e.x, e.y - 50, "Bull market", COL.up); if (!quiet) { A.sfx("pickup"); A.sfx("whoosh"); } break;
      case "bull-warn": if (!quiet) A.sfx("rumble"); break;
      case "knife": if (!quiet) A.sfx("whoosh", 200); break;
      case "thunk": puff(e.x, e.y, 4, COL.white, 70, 0.3, 2); if (!quiet) A.sfx("click", 60); break;
      case "lev": floatText(W.p.x, W.p.y - 64, "Leverage ×" + e.lev, COL.key); if (!quiet) A.sfx("ding"); break;
      case "regime": banner = { text: REGIME_NAMES[e.name] || e.name, t: 1.9, kind: e.name }; if (!quiet && e.name === "crash") A.sfx("alarm"); if (!quiet && e.name === "bubble") A.sfx("cash"); break;
      case "flash": banner = { text: "Flash crash", t: 2.2, kind: "crash" }; if (!quiet) A.sfx("alarm"); kick(6); break;
      case "caught": kick(10); if (!quiet) { A.sfx("ring"); A.sfx("lose"); } break;
      case "fell": if (!quiet) A.sfx("lose"); break;
    }
  };
  A.sound.define("rumble", () => { A.sound.noise(0.9, { filter: "lowpass", freq: 260, sweep: 120, gain: 0.12, q: 0.4 }); A.sound.tone(55, 0.8, { gain: 0.07, slide: 1.3 }); });

  // ------------------------------------------------------------ update
  const DEMO_PAUSE = 1.4;
  function update(dt) {
    if (!W) return;
    // particles and floats run in every mode
    for (const q of parts) { q.life -= dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
    if (parts.length > 260) parts.splice(0, parts.length - 260);
    parts = parts.filter((q) => q.life > 0);
    for (const f of floats) { f.life -= dt; f.y -= 34 * dt; }
    floats = floats.filter((f) => f.life > 0);
    if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
    shake = Math.max(0, shake - dt * 30);
    flash = Math.max(0, flash - dt);

    if (A.mode === "over") return;
    if (A.mode === "title" && !demo) newWorld(((Date.now() % 100000) | 0) + 7, true);
    let inp;
    if (demo) {
      if (W.p.dead) { demoWait += dt; if (demoWait > DEMO_PAUSE) { demoWait = 0; newWorld(((Date.now() % 100000) | 0) + 11, true); } }
      inp = bot(W, dt);
    } else if (A.mode === "play" && autoBot) {
      inp = autoBot(W, dt);                       // ?auto=0.8: the bot plays the real game (testing)
    } else if (A.mode === "play") {
      inp = { left: A.down("left"), right: A.down("right"), jump: A.down("jump"), jumpPressed: A.pressed("jump") };
    } else inp = { left: false, right: false, jump: false, jumpPressed: false };
    W.step(dt, inp);
    for (const e of W.events) handle(e);
    W.events.length = 0;

    if (!demo) {
      // the clerk's phone rings faster as he closes in
      const gap = W.p.x - W.clerk.x;
      if (!W.p.dead && gap < 420) {
        ringT -= dt * (gap < 200 ? 2 : 1);
        if (ringT <= 0) { ringT = 1.3; A.sfx("ring"); }
      }
      if (A.mode === "play") {
        A.hud.set("cash", C.money(W.cash), W.cash >= S.START_CASH ? "" : "down");
        A.hud.set("lev", "×" + W.lev, W.lev > 1 ? "up" : "");
        A.hud.set("day", String(W.maxDay));
        if (!hintsSeen && W.hints.length && W.hints.every((h) => h.done)) { hintsSeen = true; A.store.set("hints", true); }
        if (W.p.dead) finish();
      }
    }
    updateCamera(dt);
  }

  function updateCamera(dt) {
    const p = W.p;
    const vw = view.w / sc, vh = view.h / sc;
    const tx = p.x - vw * (A.portrait ? 0.22 : 0.33);
    let sum = 0, n = 0;
    for (let x = p.x - 40; x <= p.x + 360; x += 40) { const s = W.surfaceAt(x); sum += s; n++; }
    let ty = sum / n - vh * 0.6;
    if (!p.dead && p.y - 52 < ty + vh * 0.12) ty = p.y - 52 - vh * 0.12;
    if (!p.dead && p.y > ty + vh * 0.86) ty = p.y - vh * 0.86;
    if (!cam.ready) { cam.x = tx; cam.y = ty; cam.ready = true; return; }
    cam.x += (tx - cam.x) * (1 - Math.exp(-dt * 9));
    if (!(p.dead && p.cause === "gap")) cam.y += (ty - cam.y) * (1 - Math.exp(-dt * (p.y - 52 < cam.y + vh * 0.1 ? 9 : 3.5)));
  }

  const DEATH_LINES = {
    clerk: ["He had been trying to reach you about your account.", "The margin clerk would like a word. The word is “liquidated”.", "He walked the whole way. He never once ran.", "You were up a lot, then up less, then a man with a phone arrived."],
    gap: ["You bought the dip. The dip kept dipping.", "Technically the floor was lower than anyone expected.", "There was no bid down there. There was no anything down there.", "Your stop-loss was a hole."],
  };
  function finish() {
    const p = W.p, ret = W.cash / S.START_CASH - 1;
    const lines = DEATH_LINES[p.cause] || DEATH_LINES.gap;
    const res = A.end({
      stamp: p.cause === "clerk" ? "Liquidated" : "Gapped",
      kicker: "Buy the Dip · day " + W.maxDay,
      title: p.cause === "clerk" ? "Margin called" : "Gapped down",
      line: lines[(W.maxDay + W.stats.shares) % lines.length],
      scoreLabel: "Portfolio", score: Math.round(W.cash),
      stats: [
        ["Return on $10,000", (ret >= 0 ? "+" : "−") + Math.abs(ret * 100).toFixed(0) + "%"],
        ["Days traded", C.int(W.maxDay)],
        ["Shares bought", C.int(W.stats.shares)],
        ["Dips bought", C.int(W.stats.dips)],
        ["Top leverage", "×" + W.maxLev],
        ["Bulls ridden", C.int(W.stats.bulls)],
      ],
    }, 1200);
    if (res) A.hud.set("best", C.money(res.best));
  }

  // ------------------------------------------------------------ drawing
  const price = (y) => 100 * Math.exp(-y / 1600);
  let scan = null;
  const scanPattern = (ctx) => {
    if (scan) return scan;
    const c = document.createElement("canvas"); c.width = 4; c.height = 3;
    const g = c.getContext("2d"); g.fillStyle = "rgba(255,181,71,0.022)"; g.fillRect(0, 0, 4, 1);
    scan = ctx.createPattern(c, "repeat");
    return scan;
  };

  function render(ctx) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, A.W, A.H);
    if (!W) return;
    const vw = view.w / sc, vh = view.h / sc;
    const sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? (Math.random() - 0.5) * shake : 0;
    const ox = view.x - cam.x * sc + sx, oy = view.y - cam.y * sc + sy;
    const X = (wx) => ox + wx * sc, Y = (wy) => oy + wy * sc;
    ctx.save();
    ctx.beginPath(); ctx.rect(view.x, view.y, view.w, view.h); ctx.clip();

    // background: watermark, grid, price axis
    ctx.fillStyle = scanPattern(ctx); ctx.fillRect(view.x, view.y, view.w, view.h);
    ctx.font = `600 ${Math.round(Math.min(view.w, view.h) * 0.22)}px ${MONO}`;
    ctx.fillStyle = "rgba(255,181,71,0.035)"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("DIP 1D", view.x + view.w / 2, view.y + view.h * 0.42);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(255,181,71,0.07)";
    ctx.beginPath();
    const i0 = Math.floor(cam.x / SLOT / 5) * 5, i1 = Math.ceil((cam.x + vw) / SLOT);
    for (let i = i0; i <= i1; i += 5) { const x = Math.round(X(i * SLOT)) + 0.5; ctx.moveTo(x, view.y); ctx.lineTo(x, view.y + view.h); }
    const y0 = Math.floor(cam.y / 100) * 100;
    for (let y = y0; y <= cam.y + vh; y += 100) { const yy = Math.round(Y(y)) + 0.5; ctx.moveTo(view.x, yy); ctx.lineTo(view.x + view.w, yy); }
    ctx.stroke();
    ctx.font = `500 11px ${MONO}`; ctx.fillStyle = "rgba(176,122,44,0.85)"; ctx.textAlign = "right"; ctx.textBaseline = "bottom";
    for (let y = y0; y <= cam.y + vh; y += 100) ctx.fillText("$" + price(y).toFixed(2), view.x + view.w - 6, Y(y) - 2);
    ctx.textAlign = "left"; ctx.textBaseline = "bottom";
    for (let i = Math.max(0, i0); i <= i1; i += 5) if (i % 10 === 0) ctx.fillText("d" + i, X(i * SLOT) + 3, view.y + view.h - 4);

    // world layer
    ctx.setTransform(A.dpr * sc, 0, 0, A.dpr * sc, A.dpr * ox, A.dpr * oy);
    drawChart(ctx, vw, vh);
    drawItems(ctx);
    for (const cat of W.cats) if (cat.x > cam.x - 60 && cat.x < cam.x + vw + 60) drawCat(ctx, cat);
    for (const k of W.knives) if (k.state === "fall" || k.state === "stuck") drawKnife(ctx, k);
    for (const b of W.bears) if (!b.gone && b.x > cam.x - 60 && b.x < cam.x + vw + 60) drawBear(ctx, b);
    for (const b of W.bulls) if (!b.gone && b.x > cam.x - 80 && b.x < cam.x + vw + 80) drawBull(ctx, b);
    drawClerk(ctx);
    drawPlayer(ctx);
    for (const q of parts) { ctx.globalAlpha = clamp(q.life / q.max, 0, 1); ctx.fillStyle = q.color; ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size); }
    ctx.globalAlpha = 1;
    ctx.font = `600 13px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const f of floats) { ctx.globalAlpha = clamp(f.life * 1.6, 0, 1); ctx.fillStyle = "#000"; ctx.fillText(f.text, f.x + 1, f.y + 1); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y); }
    ctx.globalAlpha = 1;
    if (!demo && !hintsSeen && A.mode === "play") drawHints(ctx);

    // screen layer: edge markers, last-price tag, banner
    ctx.setTransform(A.dpr, 0, 0, A.dpr, 0, 0);
    drawEdgeMarkers(ctx, X, Y, vw);
    const lp = price(W.p.y);
    const ty = clamp(Y(W.p.y), view.y + 10, view.y + view.h - 10);
    ctx.font = `600 11px ${MONO}`;
    const tw = ctx.measureText("$" + lp.toFixed(2)).width + 10;
    ctx.fillStyle = COL.amber; ctx.fillRect(view.x + view.w - tw, ty - 8, tw, 16);
    ctx.fillStyle = "#000"; ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillText("$" + lp.toFixed(2), view.x + view.w - 5, ty + 0.5);
    if (banner) drawBanner(ctx);
    if (flash > 0 && !A.reduced) { ctx.fillStyle = `rgba(255,97,80,${(flash * 0.5).toFixed(3)})`; ctx.fillRect(view.x, view.y, view.w, view.h); }
    ctx.restore();

    if (padH) {
      ctx.fillStyle = "#0b0905"; ctx.fillRect(0, A.H - padH, A.W, padH);
      ctx.fillStyle = "#3a2a12"; ctx.fillRect(0, A.H - padH, A.W, 1);
    }
    if (A.params.get("fps") === "1") { ctx.fillStyle = COL.amber; ctx.font = `500 11px ${MONO}`; ctx.textAlign = "left"; ctx.fillText(A.fps().toFixed(0) + " fps", 6, 14); }
  }

  function drawChart(ctx, vw) {
    const i0 = Math.max(W.base, Math.floor(cam.x / SLOT) - 1), i1 = Math.ceil((cam.x + vw) / SLOT) + 1;
    // moving average
    ctx.beginPath();
    let started = false;
    for (let i = i0; i <= i1; i++) {
      const c = W.candle(i);
      if (!c || c.gap || c.ma === undefined) continue;
      const x = c.x0 + SLOT / 2;
      if (!started) { ctx.moveTo(x, c.ma); started = true; } else ctx.lineTo(x, c.ma);
    }
    ctx.strokeStyle = "rgba(255,181,71,0.32)"; ctx.lineWidth = 1.6 / sc; ctx.stroke();
    for (let i = i0; i <= i1; i++) {
      const c = W.candle(i);
      if (!c || c.gap || c.gone) continue;
      let dx = 0;
      if (!c.green && !c.fixed && c.stood > 0.12 && !c.sinking) dx = A.reduced ? 0 : Math.sin(W.t * 70 + i) * 1.2;
      const top = W.cTop(c), bot = W.cBot(c);
      const alpha = c.sinking ? clamp(1 - c.sunk / 500, 0, 1) : 1;
      if (alpha <= 0) continue;
      ctx.globalAlpha = alpha;
      const l = c.x0 + S.BODY_L + dx, w = S.BODY_R - S.BODY_L, mid = c.x0 + SLOT / 2 + dx;
      const color = c.green ? COL.up : COL.down;
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(mid, c.wt + c.sunk - c.rise); ctx.lineTo(mid, top); ctx.moveTo(mid, bot); ctx.lineTo(mid, c.wb + c.sunk - c.rise); ctx.stroke();
      ctx.fillStyle = c.green ? "rgba(66,215,125,0.78)" : "rgba(255,97,80,0.8)";
      ctx.fillRect(l, top, w, bot - top);
      ctx.fillStyle = c.green ? COL.upHi : COL.downHi;
      ctx.fillRect(l, top, w, Math.min(3, bot - top));
      if (!c.green && c.stood > 0.25 && !c.fixed) { // cracks
        ctx.strokeStyle = "rgba(0,0,0,0.55)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(l + 8, top + 3); ctx.lineTo(l + 13, top + 10); ctx.lineTo(l + 10, top + 16); ctx.moveTo(l + 22, top + 3); ctx.lineTo(l + 19, top + 9); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawItems(ctx) {
    const vw = view.w / sc;
    for (const it of W.items) {
      if (it.taken || it.x < cam.x - 30 || it.x > cam.x + vw + 30) continue;
      const y = it.y + Math.sin(W.t * 3 + it.bob) * (A.reduced ? 0 : 3);
      if (it.kind === "dip") {
        ctx.fillStyle = COL.key; ctx.fillRect(it.x - 11, y - 8, 22, 16);
        ctx.strokeStyle = COL.keyEdge; ctx.lineWidth = 1.5; ctx.strokeRect(it.x - 11, y - 8, 22, 16);
        ctx.fillStyle = "#000"; ctx.font = `700 8px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("DIP", it.x, y + 0.5);
      } else {
        ctx.fillStyle = COL.paper; ctx.fillRect(it.x - 8, y - 6, 16, 12);
        ctx.strokeStyle = COL.navy; ctx.lineWidth = 1.4; ctx.strokeRect(it.x - 8, y - 6, 16, 12);
        ctx.fillStyle = "#2f7a49"; ctx.beginPath(); ctx.moveTo(it.x - 4, y + 3); ctx.lineTo(it.x, y - 3); ctx.lineTo(it.x + 4, y + 3); ctx.closePath(); ctx.fill();
      }
    }
  }

  function drawPlayer(ctx) {
    const p = W.p;
    if (A.mode === "title" && !demo) return;
    if (p.inv > 0 && !p.dead && Math.floor(W.t * 14) % 2 === 0) ctx.globalAlpha = A.reduced ? 0.55 : 0.25;
    const f = p.face || 1;
    const x = p.x, y = p.y;
    const run = p.onGround && Math.abs(p.vx) > 20;
    const ph = p.runT / 11;
    const legA = run ? Math.sin(ph) * 7 : p.onGround ? 0 : 5;
    const legB = run ? -Math.sin(ph) * 7 : p.onGround ? 0 : -3;
    ctx.lineCap = "round";
    if (p.ride) {
      ctx.strokeStyle = "#20242c"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x + 8, y - 6); ctx.moveTo(x, y - 14); ctx.lineTo(x - 7, y - 5); ctx.stroke();
    } else {
      ctx.strokeStyle = "#20242c"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x - 2, y - 14); ctx.lineTo(x - 2 + legA, y - (p.onGround ? 0 : 4)); ctx.moveTo(x + 2, y - 14); ctx.lineTo(x + 2 + legB, y - (p.onGround ? 0 : 6)); ctx.stroke();
    }
    // shirt and vest
    ctx.fillStyle = COL.white; ctx.fillRect(x - 6, y - 29, 12, 16);
    ctx.fillStyle = COL.navy;
    ctx.beginPath(); ctx.moveTo(x - 7, y - 28); ctx.lineTo(x - 1, y - 20); ctx.lineTo(x - 1, y - 13); ctx.lineTo(x - 7, y - 13); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 7, y - 28); ctx.lineTo(x + 1, y - 20); ctx.lineTo(x + 1, y - 13); ctx.lineTo(x + 7, y - 13); ctx.closePath(); ctx.fill();
    // arms
    const arm = run ? Math.sin(ph + Math.PI) * 6 : p.onGround ? 0 : -6;
    ctx.strokeStyle = COL.white; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x + f * 3 + arm, y - 17 + (p.onGround ? 0 : -8)); ctx.stroke();
    const mood = p.dead ? "shock" : p.inv > 0.8 ? "worried" : (W.p.x - W.clerk.x < 260 ? "worried" : (p.ride || W.lev >= 4 ? "grin" : "neutral"));
    drawHead(ctx, face(PLAYER_FACE, mood), x + f * 1.5, y - 37, 10.5);
    ctx.globalAlpha = 1;
  }

  function drawClerk(ctx) {
    const c = W.clerk;
    const vw = view.w / sc;
    if (c.x < cam.x - 40 || c.x > cam.x + vw + 40) return;
    const x = c.x, y = c.y, ph = W.t * 7;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2a2f3a"; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(x - 2, y - 16); ctx.lineTo(x - 2 + Math.sin(ph) * 6, y); ctx.moveTo(x + 2, y - 16); ctx.lineTo(x + 2 - Math.sin(ph) * 6, y); ctx.stroke();
    ctx.fillStyle = "#5a6475"; ctx.fillRect(x - 8, y - 34, 16, 20);
    ctx.fillStyle = COL.white; ctx.beginPath(); ctx.moveTo(x - 3, y - 34); ctx.lineTo(x + 3, y - 34); ctx.lineTo(x, y - 27); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#b3261e"; ctx.fillRect(x - 1, y - 32, 2, 9);
    // the phone, at the ear, ringing
    ctx.strokeStyle = "#5a6475"; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(x + 6, y - 31); ctx.lineTo(x + 10, y - 44); ctx.stroke();
    ctx.fillStyle = "#111"; ctx.fillRect(x + 8, y - 52, 5, 10);
    drawHead(ctx, face(CLERK_FACE, "smug"), x, y - 45, 12);
    const r = (W.t * 2) % 1;
    ctx.strokeStyle = `rgba(255,181,71,${(1 - r).toFixed(2)})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x + 11, y - 48, 8 + r * 10, -0.9, 0.5); ctx.stroke();
  }

  function drawBear(ctx, b) {
    const x = b.x, y = b.y, d = b.vx < 0 ? -1 : 1, st = A.reduced ? 0 : Math.sin(b.step) * 3;
    const squash = b.bounceT > 0 ? 0.75 : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, squash);
    ctx.lineWidth = 2; ctx.strokeStyle = "#000"; ctx.fillStyle = COL.down;
    ctx.fillRect(-12 + st * 0.5, -9, 6, 9); ctx.fillRect(6 - st * 0.5, -9, 6, 9);
    ctx.beginPath(); ctx.ellipse(0, -16, 17, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(d * 15, -24, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(d * 10, -32, 3.5, 0, Math.PI * 2); ctx.arc(d * 19, -32, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(d * 18, -25, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COL.white; ctx.fillRect(d * 21 - 2, -22, 4, 3);
    ctx.restore();
  }

  function drawBull(ctx, b) {
    const x = b.x, y = b.y, ph = b.ph;
    ctx.save(); ctx.translate(x, y);
    ctx.lineWidth = 2; ctx.strokeStyle = "#000"; ctx.fillStyle = COL.up;
    const l = A.reduced ? 0 : Math.sin(ph) * 6;
    ctx.fillRect(-16 + l, -10, 5, 10); ctx.fillRect(-8 - l, -10, 5, 10); ctx.fillRect(8 + l, -10, 5, 10); ctx.fillRect(14 - l, -10, 5, 10);
    ctx.beginPath(); ctx.ellipse(0, -18, 22, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(22, -22, 9, 8, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = COL.white; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(18, -28); ctx.quadraticCurveTo(14, -38, 20, -40); ctx.moveTo(26, -28); ctx.quadraticCurveTo(32, -38, 27, -41); ctx.stroke();
    ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(25, -24, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = COL.key; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(29, -18, 3, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    if (!b.ridden && !b.done && !A.reduced) puff(x - 20, y - 2, 1, "rgba(242,240,234,.35)", 40, 0.3, 2);
  }

  function drawCat(ctx, cat) {
    const top = W.cTop(cat.c);
    const x = cat.x, y = top, sq = 1 - cat.squash * 0.4;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, sq);
    ctx.lineWidth = 1.6; ctx.strokeStyle = "#000"; ctx.fillStyle = "#d9d4c7"; ctx.lineCap = "round";
    ctx.strokeStyle = "#d9d4c7"; ctx.lineWidth = 3;
    ctx.beginPath(); for (const lx of [-8, -3, 4, 9]) { ctx.moveTo(lx, -8); ctx.lineTo(lx + (lx < 0 ? -2 : 2), -19); } ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -6); ctx.quadraticCurveTo(24, -6, 22, -14); ctx.stroke();
    ctx.strokeStyle = "#000"; ctx.lineWidth = 1.6; ctx.fillStyle = "#d9d4c7";
    ctx.beginPath(); ctx.ellipse(1, -6, 14, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-15, -6, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-20, -1); ctx.lineTo(-23, 3); ctx.lineTo(-17, 1); ctx.moveTo(-11, -1); ctx.lineTo(-9, 3); ctx.lineTo(-13, 1); ctx.stroke();
    ctx.lineWidth = 1.3; ctx.beginPath();
    for (const ex of [-18, -12]) { ctx.moveTo(ex - 1.6, -9.6); ctx.lineTo(ex + 1.6, -6.4); ctx.moveTo(ex + 1.6, -9.6); ctx.lineTo(ex - 1.6, -6.4); }
    ctx.stroke();
    ctx.fillStyle = "#e07a8a"; ctx.fillRect(-16, -4, 2.5, 3);
    ctx.restore();
  }

  function drawKnife(ctx, k) {
    const x = k.x, y = k.y;
    if (k.state === "stuck") ctx.globalAlpha = clamp(k.life * 2, 0, 1);
    ctx.fillStyle = "#e9edf2"; ctx.strokeStyle = "#000"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y - 24); ctx.lineTo(x + 3, y - 24); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#6b4a2b"; ctx.fillRect(x - 3, y - 35, 6, 11); ctx.strokeRect(x - 3, y - 35, 6, 11);
    ctx.fillStyle = COL.key; ctx.fillRect(x - 0.8, y - 31, 1.6, 1.6);
    ctx.globalAlpha = 1;
  }

  function drawHints(ctx) {
    const touch = A.touch.on;
    for (const h of W.hints) {
      if (h.done) continue;
      const near = Math.abs(h.x - W.p.x) < 260;
      if (!near) continue;
      const label = h.id === "move" ? (touch ? "▶" : "→") : h.id === "jump" ? (touch ? "▲" : "Space") : (touch ? "Hold ▲" : "Hold Space");
      keycap(ctx, h.x, h.y + Math.sin(W.t * 4) * (A.reduced ? 0 : 3), label);
    }
  }
  function keycap(ctx, x, y, text) {
    ctx.font = `600 13px ${MONO}`;
    const w = Math.max(28, ctx.measureText(text).width + 16), hh = 26;
    ctx.fillStyle = COL.keyEdge; ctx.fillRect(x - w / 2, y - hh / 2 + 3, w, hh);
    ctx.fillStyle = COL.key; ctx.fillRect(x - w / 2, y - hh / 2, w, hh - 2);
    ctx.fillStyle = "#000"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, x, y - 1);
  }

  function drawEdgeMarkers(ctx, X, Y, vw) {
    // the clerk, off screen to the left: a ringing phone at the edge
    const c = W.clerk, p = W.p;
    if (c.x < cam.x - 10 && !p.dead) {
      const gap = p.x - c.x, near = clamp(1 - (gap - 120) / 800, 0.15, 1);
      const yy = clamp(Y(c.y) - 30, view.y + 24, view.y + view.h - 24);
      ctx.globalAlpha = 0.35 + near * 0.65;
      ctx.fillStyle = "#111"; ctx.strokeStyle = COL.amber; ctx.lineWidth = 1.5;
      ctx.fillRect(view.x + 8, yy - 10, 11, 20); ctx.strokeRect(view.x + 8, yy - 10, 11, 20);
      const r = (A.time * (1 + near * 2)) % 1;
      ctx.beginPath(); ctx.arc(view.x + 14, yy, 12 + r * 10, -1, 1); ctx.stroke();
      ctx.font = `600 11px ${MONO}`; ctx.fillStyle = COL.amber; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(Math.max(0, gap / SLOT).toFixed(0) + "d", view.x + 26, yy);
      ctx.globalAlpha = 1;
    }
    // a bull charging in from behind
    for (const b of W.bulls) {
      if (b.gone || b.done || b.x > cam.x) continue;
      const yy = clamp(Y(b.y) - 20, view.y + 24, view.y + view.h - 24);
      ctx.fillStyle = COL.up;
      ctx.beginPath(); ctx.moveTo(view.x + 10, yy - 9); ctx.lineTo(view.x + 22, yy); ctx.lineTo(view.x + 10, yy + 9); ctx.closePath(); ctx.fill();
      ctx.font = `600 11px ${MONO}`; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText("bull", view.x + 26, yy);
    }
    // knife warnings along the top edge
    for (const k of W.knives) {
      if (k.state !== "warn") continue;
      const x = X(k.x);
      if (x < view.x || x > view.x + view.w) continue;
      const on = A.reduced || Math.floor(A.time * 10) % 2 === 0;
      ctx.fillStyle = on ? COL.down : "rgba(255,97,80,0.4)";
      ctx.beginPath(); ctx.moveTo(x - 8, view.y + 6); ctx.lineTo(x + 8, view.y + 6); ctx.lineTo(x, view.y + 18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,97,80,0.25)"; ctx.setLineDash([4, 6]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, view.y + 20); ctx.lineTo(x, view.y + view.h); ctx.stroke(); ctx.setLineDash([]);
    }
  }

  function drawBanner(ctx) {
    const b = banner;
    const a = clamp(b.t * 2, 0, 1) * clamp((2.2 - b.t) * 6, 0, 1);
    ctx.globalAlpha = A.reduced ? (b.t > 0.2 ? 1 : 0) : a;
    ctx.font = `600 ${A.W < 500 ? 16 : 20}px ${MONO}`;
    const tw = ctx.measureText(b.text).width + 28, x = view.x + view.w / 2, y = view.y + 44;
    ctx.fillStyle = b.kind === "crash" ? COL.down : b.kind === "bubble" ? COL.up : COL.amber;
    ctx.fillRect(x - tw / 2, y - 16, tw, 32);
    ctx.fillStyle = "#000"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(b.text, x, y + 1);
    ctx.globalAlpha = 1;
  }

  A.run();
})();

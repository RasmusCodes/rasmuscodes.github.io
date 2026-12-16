// Hostile Takeover: the board, the pieces, input and the five-round ladder, around the rules (sim.js) and the
// opponents (bot.js). Everyone in it is made up.
(function () {
  "use strict";
  const H = window.HostileSim, BOT = window.HostileBot, C = window.ArcadeCore;
  const { clamp, lerp } = C;
  const COL = {
    amber: "#ffb547", amberHi: "#ffd79a", amberLo: "#b07a2c", white: "#f2f0ea", grey: "#8d8a83", rule: "#3a2a12", ruleHi: "#5a4119",
    up: "#42d77d", down: "#ff6150", red: "#d8342a", key: "#f2c230", keyEdge: "#9c7a14", ink: "#0f1a2b", paper: "#fdfdfb", gold: "#f2c230",
    light: "#f1ece0", dark: "#c3ccd8",
  };
  const MONO = '"IBM Plex Mono", ui-monospace, Consolas, monospace';
  const SERIF = "Newsreader, Georgia, serif";
  const TAU = Math.PI * 2;
  const bn = (v) => (v >= 1000 ? "$" + (v / 1000).toFixed(v >= 10000 ? 1 : 2) + "bn" : "$" + Math.round(v) + "M");
  const clock = (t) => Math.floor(Math.max(0, t) / 60) + ":" + String(Math.floor(Math.max(0, t) % 60)).padStart(2, "0");
  const LEVELS = BOT.LEVELS, ROUNDS = LEVELS.length;
  const PLAYER_FACE = { skin: 0.32, hair: "side", hairTone: 0.3, top: "suit", tie: true, age: 0.3, jaw: 0.6, brows: 0.55, mouth: 0.62 };

  // ------------------------------------------------------------ portraits and piece sprites
  const faceCache = new Map();
  const face = (spec, mood) => {
    const key = JSON.stringify([spec, mood]);
    let img = faceCache.get(key);
    if (!img) {
      img = new Image();
      try { if (window.Faces) img.src = Faces.url(spec, mood, 160); } catch (e) { /* no portrait */ }
      faceCache.set(key, img);
    }
    return img;
  };
  const SHAPES = {
    p(b) { b.circle(0.5, 0.29, 0.12); b.poly([[0.41, 0.39], [0.59, 0.39], [0.64, 0.49], [0.57, 0.51], [0.66, 0.78], [0.34, 0.78], [0.43, 0.51], [0.36, 0.49]]); b.rect(0.25, 0.78, 0.5, 0.11); },
    r(b) { b.poly([[0.26, 0.37], [0.26, 0.16], [0.36, 0.16], [0.36, 0.23], [0.45, 0.23], [0.45, 0.16], [0.55, 0.16], [0.55, 0.23], [0.64, 0.23], [0.64, 0.16], [0.74, 0.16], [0.74, 0.37], [0.67, 0.42], [0.67, 0.77], [0.33, 0.77], [0.33, 0.42]]); b.rect(0.24, 0.77, 0.52, 0.12); },
    n(b) { b.poly([[0.3, 0.79], [0.33, 0.62], [0.46, 0.5], [0.36, 0.52], [0.25, 0.57], [0.16, 0.5], [0.2, 0.41], [0.35, 0.26], [0.39, 0.12], [0.47, 0.21], [0.6, 0.21], [0.72, 0.35], [0.77, 0.56], [0.73, 0.79]]); b.rect(0.24, 0.79, 0.54, 0.1); },
    b(b) { b.circle(0.5, 0.14, 0.055); b.ellipse(0.5, 0.37, 0.15, 0.2); b.poly([[0.4, 0.54], [0.6, 0.54], [0.66, 0.79], [0.34, 0.79]]); b.rect(0.26, 0.79, 0.48, 0.1); },
    q(b) {
      b.poly([[0.3, 0.79], [0.17, 0.3], [0.27, 0.48], [0.34, 0.2], [0.42, 0.44], [0.5, 0.15], [0.58, 0.44], [0.66, 0.2], [0.73, 0.48], [0.83, 0.3], [0.7, 0.79]]);
      for (const [x, y] of [[0.17, 0.28], [0.34, 0.18], [0.5, 0.13], [0.66, 0.18], [0.83, 0.28]]) b.circle(x, y, 0.045);
      b.rect(0.25, 0.79, 0.5, 0.1);
    },
    k(b) { b.poly([[0.3, 0.8], [0.33, 0.5], [0.23, 0.38], [0.5, 0.3], [0.77, 0.38], [0.67, 0.5], [0.7, 0.8]]); b.rect(0.465, 0.07, 0.07, 0.22); b.rect(0.4, 0.13, 0.2, 0.065); b.rect(0.24, 0.8, 0.52, 0.11); },
  };
  const builder = (g, cx, cy, s) => {
    const X = (u) => cx + (u - 0.5) * s, Y = (v) => cy + (v - 0.5) * s;
    return {
      X, Y,
      circle(u, v, r) { g.moveTo(X(u) + r * s, Y(v)); g.arc(X(u), Y(v), r * s, 0, TAU); },
      ellipse(u, v, rx, ry) { g.moveTo(X(u) + rx * s, Y(v)); g.ellipse(X(u), Y(v), rx * s, ry * s, 0, 0, TAU); },
      rect(u, v, w, h) { g.rect(X(u), Y(v), w * s, h * s); },
      poly(pts) { g.moveTo(X(pts[0][0]), Y(pts[0][1])); for (let i = 1; i < pts.length; i++) g.lineTo(X(pts[i][0]), Y(pts[i][1])); g.closePath(); },
    };
  };
  const spriteCache = new Map();
  function sprite(type, side, px) {
    const dpr = Math.min(2, A.dpr || 1), size = Math.max(10, Math.round(px)), key = type + side + ":" + size + "@" + dpr;
    let c = spriteCache.get(key);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = c.height = Math.ceil(size * dpr);
    const g = c.getContext("2d");
    g.scale(dpr, dpr);
    const fill = side === 0 ? COL.paper : "#1b2638", line = side === 0 ? COL.ink : "#04070c", detail = side === 0 ? COL.ink : "#e9e4d8";
    const b = builder(g, size / 2, size / 2, size * 0.94);
    g.beginPath(); SHAPES[type](b);
    g.fillStyle = fill; g.fill();
    g.lineJoin = "round"; g.lineWidth = Math.max(1.2, size * 0.045); g.strokeStyle = line; g.stroke();
    g.lineWidth = Math.max(1, size * 0.035); g.strokeStyle = detail; g.fillStyle = detail;
    if (type === "n") { g.beginPath(); g.arc(b.X(0.33), b.Y(0.36), size * 0.028, 0, TAU); g.fill(); }
    if (type === "b") { g.beginPath(); g.moveTo(b.X(0.56), b.Y(0.29)); g.lineTo(b.X(0.46), b.Y(0.43)); g.stroke(); }
    if (type === "k") {   // the CEO's red tie
      g.beginPath(); g.moveTo(b.X(0.5), b.Y(0.46)); g.lineTo(b.X(0.455), b.Y(0.53)); g.lineTo(b.X(0.5), b.Y(0.73)); g.lineTo(b.X(0.545), b.Y(0.53)); g.closePath();
      g.fillStyle = COL.red; g.fill(); g.lineWidth = Math.max(0.8, size * 0.02); g.strokeStyle = line; g.stroke();
    }
    spriteCache.set(key, c);
    return c;
  }
  const drawSprite = (ctx, type, side, cx, cy, size, alpha = 1) => {
    const c = sprite(type, side, size);
    ctx.globalAlpha = alpha;
    ctx.drawImage(c, cx - size / 2, cy - size / 2, size, size);
    ctx.globalAlpha = 1;
  };

  // ------------------------------------------------------------ the shell
  const A = Arcade.create({
    slug: "hostile-takeover", title: "Hostile Takeover", code: "M&A",
    aria: "Hostile Takeover: chess with no turns against a ladder of five opponents.",
    attract: true,
    fmtScore: (v) => bn(v),
    ticket: {
      color: "pink", head: "Arcade, 1 to 2 min a round", concept: "Real-time chess",
      tagline: "Chess with no turns. Move any piece any time; each one needs a second to settle. What you capture, you acquire. Take their CEO and he leaves by golden parachute.",
      cast: [{ face: PLAYER_FACE, mood: "grin" }, { face: LEVELS[1].face, mood: "smug" }, { face: LEVELS[3].face, mood: "angry" }],
      keys: [[["Drag"], "move a piece"], [["Click", "Click"], "or pick, then place"]],
      touchKeys: [[["Drag"], "move a piece"], [["Tap", "Tap"], "or pick, then place"]],
    },
    init, layout, update, render, onStart, onTitle, onPointer,
  });
  A.bind({ up: ["ArrowUp", "KeyW"], down: ["ArrowDown", "KeyS"], left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"], act: ["Space", "Enter"],
    t1: ["Digit1"], t2: ["Digit2"], t3: ["Digit3"], t4: ["Digit4"], t5: ["Digit5"], t6: ["Digit6"] });
  A.hud.add("deal", "Deal value");
  A.hud.add("round", "Round");
  A.hud.add("close", "Close", { wide: true });
  A.hud.add("best", "Best", { wide: true });

  // ------------------------------------------------------------ state
  let G = null, bot = null, demo = false, demoBots = null, demoWait = 0;
  let round = 0, deal = 0, roundDeal = 0, phase = "intro", phaseT = 0, result = null;
  let sel = null, drag = null, queued = null, hoverSq = -1;
  const cursor = { r: 6, c: 4, shown: false };
  const anims = new Map();
  let parts = [], floats = [], para = null, shake = 0, botWoke = false, lastCapBy = [-9, -9];
  let tut = null, hintsSeen = false, alarmFor = null, alarmAt = -9;
  let run = null, autoBot = null;
  const autoName = A.params.get("auto");
  const geo = { s: 60, bx: 0, by: 0, bw: 480, portrait: false, top: null, bottom: null, panel: null, trays: [null, null] };

  function init() {
    hintsSeen = !!A.store.get("hints", false);
    A.hud.set("best", A.best() === null ? "–" : bn(A.best()));
    A.hud.set("round", "–"); A.hud.set("deal", "–"); A.hud.set("close", "–");
  }
  function layout() {
    const portrait = A.H > A.W * 1.05;
    geo.portrait = portrait;
    if (portrait) {
      const topH = 62, botH = 104, gap = 10;
      const s = Math.floor(Math.min(A.W - 12, A.H - topH - botH - 2 * gap - 16) / 8);
      geo.s = s; geo.bw = s * 8;
      geo.bx = Math.round((A.W - geo.bw) / 2);
      const total = topH + gap + geo.bw + gap + botH;
      const y0 = Math.max(6, Math.round((A.H - total) / 2));
      geo.top = { x: geo.bx, y: y0, w: geo.bw, h: topH };
      geo.by = y0 + topH + gap;
      geo.bottom = { x: geo.bx, y: geo.by + geo.bw + gap, w: geo.bw, h: botH };
      const cellO = 26, colsO = 5;
      geo.trays[1] = { x: geo.bx + geo.bw - cellO * colsO, y: y0 + 4, cell: cellO, cols: colsO, rows: 2 };
      const cellM = 38, colsM = Math.max(4, Math.floor((geo.bw - 120) / cellM));
      geo.trays[0] = { x: geo.bx, y: geo.bottom.y + 20, cell: cellM, cols: colsM, rows: 2 };
      geo.panel = null;
    } else {
      const PW = clamp(Math.round(A.W * 0.27), 220, 300);
      const s = Math.floor(Math.min(A.H - 36, A.W - PW - 64) / 8);
      geo.s = s; geo.bw = s * 8;
      geo.bx = Math.max(16, Math.round((A.W - PW - 28 - geo.bw) / 2));
      geo.by = Math.round((A.H - geo.bw) / 2);
      geo.panel = { x: geo.bx + geo.bw + 28, y: geo.by, w: PW, h: geo.bw };
      const cell = clamp(Math.floor(PW / 6), 32, 44);
      geo.trays[1] = { x: geo.panel.x, y: geo.by + 118, cell: Math.round(cell * 0.82), cols: Math.floor(PW / Math.round(cell * 0.82)), rows: 2 };
      geo.trays[0] = { x: geo.panel.x, y: geo.by + geo.bw - 2 * cell - 34, cell, cols: Math.floor(PW / cell), rows: 2 };
      geo.top = geo.bottom = null;
    }
  }

  const cellXY = (sq) => [geo.bx + H.colOf(sq) * geo.s, geo.by + H.rowOf(sq) * geo.s];
  const cellC = (sq) => [geo.bx + (H.colOf(sq) + 0.5) * geo.s, geo.by + (H.rowOf(sq) + 0.5) * geo.s];
  const byId = (id) => (G ? G.pieces.find((p) => p.id === id && p.alive) : null) || null;
  const trayCell = (side, i) => { const T = geo.trays[side]; return [T.x + (i % T.cols) * T.cell, T.y + Math.floor(i / T.cols) * T.cell]; };
  function hitTest(x, y) {
    const c = Math.floor((x - geo.bx) / geo.s), r = Math.floor((y - geo.by) / geo.s);
    if (c >= 0 && c < 8 && r >= 0 && r < 8) return { kind: "sq", sq: H.sqOf(r, c) };
    if (G) {
      const T = geo.trays[0];
      for (let i = 0; i < G.reserve[0].length && i < T.cols * T.rows; i++) {
        const [tx, ty] = trayCell(0, i);
        if (x >= tx - 3 && x < tx + T.cell + 3 && y >= ty - 3 && y < ty + T.cell + 3) return { kind: "tray", idx: i };
      }
    }
    return null;
  }

  // ------------------------------------------------------------ rounds
  function newRun() {
    run = { won: 0, acquired: 0, biggest: 0, drops: 0, fastest: null, lostTo: null };
    deal = 0;
  }
  function startRound(n) {
    round = n;
    const L = LEVELS[n];
    G = H.create({ settleW: 1.0, settleB: L.settle });
    bot = BOT.make(G, 1, L, ((Date.now() / 13) | 0) + n * 101);
    autoBot = autoName && BOT.PLAYERS[autoName] ? BOT.make(G, 0, BOT.PLAYERS[autoName], ((Date.now() / 17) | 0) + n) : null;   // ?auto=decent: a stand-in plays you (testing)
    sel = drag = queued = null; anims.clear(); parts = []; floats = []; para = null; roundDeal = 0; botWoke = false; alarmFor = null;
    lastCapBy = [-9, -9];
    phase = "intro"; phaseT = n === 0 && !hintsSeen ? 3.4 : 2.6;
    tut = n === 0 && !hintsSeen ? { step: 0, t: 0, moves: 0 } : null;
    A.hud.set("round", (n + 1) + " of " + ROUNDS);
  }
  function startDemo() {
    demo = true;
    G = H.create({ settleW: 1.0, settleB: 1.0 });
    const seed = (Date.now() / 7) | 0;
    demoBots = [BOT.make(G, 0, BOT.PLAYERS.decent, seed), BOT.make(G, 1, LEVELS[2], seed + 1)];
    sel = drag = queued = null; anims.clear(); parts = []; floats = []; para = null; demoWait = 0;
    phase = "play"; round = 2;
  }
  function onTitle() { startDemo(); }
  function onStart() {
    demo = false;
    newRun();
    startRound(0);
    A.hud.set("deal", bn(0));
    A.sfx("cash");
  }

  // ------------------------------------------------------------ input
  function selectSquare(sq) {
    const p = G.board[sq];
    if (p && p.side === 0) { sel = { kind: "sq", sq, pid: p.id }; return true; }
    return false;
  }
  function act(to) {
    if (!sel || !G || G.over) return;
    if (sel.kind === "sq") {
      const p = byId(sel.pid);
      if (!p || p.sq !== sel.sq) { sel = null; return; }
      if (to === p.sq) return;
      if (!H.movesFrom(G, p.sq).includes(to)) { sel = null; return; }
      if (p.cd > 0) { queued = { pid: p.id, from: p.sq, to }; sel = null; A.sfx("tick"); return; }
      H.move(G, 0, p.sq, to);
      sel = null;
      if (queued && queued.pid === p.id) queued = null;
    } else {
      const it = G.reserve[0][sel.idx];
      if (!it) { sel = null; return; }
      if (H.canDrop(G, 0, sel.idx, to)) { H.drop(G, 0, sel.idx, to); sel = null; }
      else if (it.ready > 0) A.sfx("tick");
      else sel = null;
    }
  }
  function onPointer(kind, p) {
    if (demo || !G || A.mode !== "play") return;
    if (phase === "result" && kind === "down") { phaseT = Math.min(phaseT, 0.05); return; }
    if (phase !== "play") return;
    const hit = hitTest(p.x, p.y);
    if (kind === "down") {
      cursor.shown = false;
      if (hit && hit.kind === "sq") {
        const pc = G.board[hit.sq];
        if (pc && pc.side === 0 && !(sel && sel.kind === "tray")) {
          selectSquare(hit.sq);
          drag = { kind: "sq", pid: pc.id, from: hit.sq, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false };
          return;
        }
        if (sel) { act(hit.sq); return; }
        sel = null;
      } else if (hit && hit.kind === "tray") {
        sel = { kind: "tray", idx: hit.idx };
        drag = { kind: "tray", idx: hit.idx, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false };
      } else sel = null;
    } else if (kind === "move") {
      hoverSq = hit && hit.kind === "sq" ? hit.sq : -1;
      if (drag) { drag.x = p.x; drag.y = p.y; if (Math.hypot(p.x - drag.sx, p.y - drag.sy) > 6) drag.moved = true; }
    } else if (kind === "up" && drag) {
      if (drag.moved) {
        if (hit && hit.kind === "sq") act(hit.sq);
        else if (drag.kind === "tray") sel = null;
      }
      drag = null;
    }
  }
  function keyboard() {
    let moved = false;
    if (A.pressed("up")) { cursor.r = Math.max(0, cursor.r - 1); moved = true; }
    if (A.pressed("down")) { cursor.r = Math.min(7, cursor.r + 1); moved = true; }
    if (A.pressed("left")) { cursor.c = Math.max(0, cursor.c - 1); moved = true; }
    if (A.pressed("right")) { cursor.c = Math.min(7, cursor.c + 1); moved = true; }
    if (moved) cursor.shown = true;
    if (A.pressed("act")) {
      cursor.shown = true;
      const sq = H.sqOf(cursor.r, cursor.c), pc = G.board[sq];
      if (pc && pc.side === 0 && !(sel && sel.kind === "tray") && !(sel && sel.sq === sq)) selectSquare(sq);
      else if (sel) act(sq);
    }
    for (let i = 1; i <= 6; i++) if (A.pressed("t" + i) && G.reserve[0][i - 1]) { sel = { kind: "tray", idx: i - 1 }; cursor.shown = true; }
  }

  // ------------------------------------------------------------ effects
  const burst = (x, y, color, n, spd = 160) => {
    if (A.reduced) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = spd * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 260, life: 0.6 + Math.random() * 0.3, max: 0.9, color, size: 2 + Math.random() * 3 }); }
  };
  const floatText = (x, y, text, color, big) => floats.push({ x, y, text, color, life: big ? 1.7 : 1.2, max: big ? 1.7 : 1.2, big: !!big });
  function handle(e) {
    const loud = !demo;
    if (e.type === "move") {
      anims.set(e.p.id, { from: e.from, to: e.to, t: 0 });
      const [x, y] = cellC(e.to);
      if (e.cap) {
        lastCapBy[e.side] = A.time;
        burst(x, y, e.side === 0 ? COL.key : COL.down, 14);
        if (!demo) {
          if (e.side === 0) {
            const v = H.VAL[e.cap.type];
            deal += v; roundDeal += v; run.acquired++; run.biggest = Math.max(run.biggest, v);
            floatText(x, y - geo.s * 0.45, "Acquired " + H.ROLE[e.cap.type] + " +" + bn(v), COL.key, e.cap.type !== "p");
            if (loud) A.sfx(e.cap.type === "k" ? "win" : "cash");
          } else {
            floatText(x, y - geo.s * 0.45, "Lost your " + H.ROLE[e.cap.type], COL.down);
            if (!A.reduced) shake = Math.max(shake, 5);
            if (loud) A.sfx("hurt");
          }
        }
        if (e.cap.type === "k") { para = { side: e.cap.side, sq: e.to, t: 0 }; if (loud) A.sfx("whoosh"); }
      } else if (loud) A.sfx(e.side === 0 ? "click" : "tick", 40);
      if (e.promo && !demo) { floatText(x, y - geo.s * 0.7, e.side === 0 ? "IPO! Your intern is now an activist" : "Their intern IPO'd", e.side === 0 ? COL.key : COL.down, true); if (loud) A.sfx("ding"); }
      if (e.side === 0 && !demo) {
        if (tut) { tut.moves++; if (tut.step === 0) { tut.step = 1; tut.t = 0; } else if (tut.step === 1 && tut.moves >= 3) { tut.step = 2; tut.t = 0; } }
        if (round === 0 && bot && bot.nudge) bot.nudge(2.2);       // the chairman wakes up when you move
      }
      if (e.side === 1) botWoke = true;
    } else if (e.type === "drop") {
      anims.set(e.p.id, { drop: true, to: e.to, t: 0 });
      const [x, y] = cellC(e.to);
      burst(x, y, e.side === 0 ? COL.up : COL.down, 8, 110);
      if (!demo) {
        floatText(x, y - geo.s * 0.45, (e.side === 0 ? "Deployed " : "They deployed ") + H.ROLE[e.p.type], e.side === 0 ? COL.up : COL.down);
        if (e.side === 0) run.drops++;
        if (loud) A.sfx("pop");
      }
      if (e.side === 1) botWoke = true;
    } else if (e.type === "ready") {
      if (e.side === 0 && loud) A.sfx("ding", 500);
    }
  }

  // ------------------------------------------------------------ update
  function update(dt) {
    for (const q of parts) { q.life -= dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
    parts = parts.filter((q) => q.life > 0);
    for (const f of floats) { f.life -= dt; f.y -= 26 * dt; }
    floats = floats.filter((f) => f.life > 0);
    for (const [id, a] of anims) { a.t += dt; if (a.t > 0.25) anims.delete(id); }
    shake = Math.max(0, shake - dt * 30);
    if (para) para.t += dt;
    if (!G) return;
    if (A.mode === "title" && !demo) startDemo();

    if (demo) {
      if (A.mode !== "title" && A.mode !== "over") return;
      H.step(G, dt); demoBots[0](dt); demoBots[1](dt);
      for (const e of G.events) handle(e);
      G.events.length = 0;
      if (G.over) { demoWait += dt; if (demoWait > 2.6) startDemo(); }
      return;
    }
    if (A.mode !== "play") return;
    if (tut) tut.t += dt;
    phaseT -= dt;
    if (phase === "intro") {
      if (phaseT <= 0) { phase = "play"; A.sfx("bell"); }
    } else if (phase === "play") {
      keyboard();
      H.step(G, dt);
      bot(dt);
      if (autoBot) autoBot(dt);
      if (queued) {
        const p = byId(queued.pid);
        if (!p || p.sq !== queued.from) queued = null;
        else if (p.cd <= 0) { H.move(G, 0, queued.from, queued.to); queued = null; }
      }
      if (sel && sel.kind === "sq") { const p = byId(sel.pid); if (!p || p.sq !== sel.sq) sel = null; }
      if (sel && sel.kind === "tray" && !G.reserve[0][sel.idx]) sel = null;
      for (const e of G.events) handle(e);
      G.events.length = 0;
      // your CEO under attack: say so once per attack
      const k = H.kingOf(G, 0);
      const att = k ? H.attackers(G, k.sq, 1) : [];
      const key = att.map((a) => a.id).join(",");
      if (att.length && key !== alarmFor) { alarmFor = key; alarmAt = A.time; A.sfx("alarm"); }
      if (!att.length) alarmFor = null;
      if (G.over) roundOver();
    } else if (phase === "para") {
      if (phaseT <= 0) {
        if (result.kind === "lose") { finish(false); return; }
        phase = "result"; phaseT = 2.8;
      }
    } else if (phase === "result") {
      if (A.pressed("act")) phaseT = 0;
      if (phaseT <= 0) {
        if (result.kind === "win") { if (round + 1 >= ROUNDS) { finish(true); return; } startRound(round + 1); }
        else startRound(round);
      }
    }
    A.hud.set("deal", bn(deal), deal > 0 ? "up" : "");
    A.hud.set("close", clock(G.clock), G.clock < 20 ? "down" : "");
    if (tut && !hintsSeen && tut.step === 2 && tut.t > 5) { hintsSeen = true; A.store.set("hints", true); tut = null; }
  }

  function roundOver() {
    if (G.winner === 0) {
      let bonus = 0;
      if (G.reason === "ceo") {
        bonus = Math.round(G.clock) * 10;
        deal += bonus; roundDeal += bonus;
        run.fastest = run.fastest === null ? G.t : Math.min(run.fastest, G.t);
      }
      run.won++;
      result = { kind: "win", bonus, reason: G.reason, gain: roundDeal };
      phase = G.reason === "ceo" ? "para" : "result"; phaseT = G.reason === "ceo" ? 2.0 : 2.8;
      if (G.reason !== "ceo") A.sfx("win");
    } else if (G.winner === 1) {
      run.lostTo = LEVELS[round];
      result = { kind: "lose", reason: G.reason };
      phase = "para"; phaseT = G.reason === "ceo" ? 2.0 : 0.8;
      A.sfx("lose");
    } else {
      result = { kind: "draw" };
      phase = "result"; phaseT = 2.8;
      A.sfx("bump");
    }
    sel = drag = queued = null;
  }

  function finish(won) {
    const L = LEVELS[Math.min(round, ROUNDS - 1)];
    const res = A.end({
      stamp: won ? "Takeover complete" : "Ousted", good: won,
      kicker: "Hostile Takeover · round " + (round + 1) + " of " + ROUNDS,
      title: won ? "You own everything" : "Ousted by " + L.name,
      line: won ? "Five boards, one owner. Every parachute was golden." : result && result.reason === "close" ? "The market closed with their book bigger than yours." : L.lose,
      scoreLabel: "Deal value", score: Math.round(deal),
      stats: [
        ["Rounds won", run.won + " of " + ROUNDS],
        ["Pieces acquired", String(run.acquired)],
        ["Biggest deal", run.biggest ? bn(run.biggest) : "–"],
        ["Acquisitions deployed", String(run.drops)],
        ["Fastest close", run.fastest === null ? "–" : clock(run.fastest)],
      ],
    }, 400);
    if (res) A.hud.set("best", bn(res.best));
  }

  // ------------------------------------------------------------ drawing
  const wrap = (ctx, text, maxW) => {
    const words = text.split(" "), lines = [];
    let line = "";
    for (const w of words) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
    if (line) lines.push(line);
    return lines;
  };
  function drawAvatar(ctx, L, x, y, size, mood) {
    ctx.fillStyle = COL.paper; ctx.fillRect(x, y, size, size);
    if (L && L.algo) {
      ctx.fillStyle = "#06140c"; ctx.fillRect(x, y, size, size);
      ctx.strokeStyle = COL.up; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i <= 20; i++) { const u = i / 20, v = Math.sin(u * 9 + A.time * 6) * 0.12 + Math.sin(u * 23 + A.time * 11) * 0.06; const px = x + 6 + u * (size - 12), py = y + size * (0.62 + v); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke();
      ctx.fillStyle = COL.up; ctx.font = `600 ${Math.round(size * 0.24)}px ${MONO}`; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText("QX-9", x + size * 0.1, y + size * 0.3);
      if (Math.floor(A.time * 2) % 2 === 0) ctx.fillRect(x + size * 0.72, y + size * 0.2, size * 0.1, size * 0.2);
    } else {
      const img = face(L ? L.face : PLAYER_FACE, mood);
      if (img.complete && img.naturalWidth) ctx.drawImage(img, x, y, size, size);
    }
    ctx.strokeStyle = COL.ruleHi; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
  }
  const oppMood = () => {
    if (!G) return "neutral";
    const k = H.kingOf(G, 1);
    if (k && H.attackers(G, k.sq, 0).length) return "worried";
    if (G.over && G.winner === 0) return "shock";
    if (A.time - lastCapBy[1] < 1.2) return "smug";
    if (A.time - lastCapBy[0] < 1.2) return "angry";
    return "neutral";
  };

  function render(ctx) {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, A.W, A.H);
    if (!G) return;
    const s = geo.s, bx = geo.bx + (shake ? (Math.random() - 0.5) * shake : 0), by = geo.by + (shake ? (Math.random() - 0.5) * shake : 0);
    ctx.save();
    ctx.translate(bx - geo.bx, by - geo.by);
    drawBoard(ctx);
    ctx.restore();
    drawPanels(ctx);
    drawEffects(ctx);
    if (!demo) drawOverlays(ctx);
    if (A.params.get("fps") === "1") { ctx.fillStyle = COL.amber; ctx.font = `500 11px ${MONO}`; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillText(A.fps().toFixed(0) + " fps", 6, A.H - 8); }
  }

  function drawBoard(ctx) {
    const s = geo.s, bx = geo.bx, by = geo.by;
    ctx.fillStyle = "#1a1308"; ctx.fillRect(bx - 6, by - 6, s * 8 + 12, s * 8 + 12);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { ctx.fillStyle = (r + c) % 2 ? COL.dark : COL.light; ctx.fillRect(bx + c * s, by + r * s, s, s); }
    // coordinates, in the corners like a printed board
    ctx.font = `600 ${Math.max(8, Math.round(s * 0.16))}px ${MONO}`; ctx.textBaseline = "alphabetic";
    for (let c = 0; c < 8; c++) { ctx.fillStyle = c % 2 ? COL.light : COL.dark; ctx.textAlign = "right"; ctx.fillText("abcdefgh"[c], bx + (c + 1) * s - 3, by + 8 * s - 3); }
    for (let r = 0; r < 8; r++) { ctx.fillStyle = r % 2 ? COL.light : COL.dark; ctx.textAlign = "left"; ctx.fillText(String(8 - r), bx + 3, by + r * s + Math.max(9, s * 0.2)); }
    // last moves
    const tint = (sq, color) => { const [x, y] = cellXY(sq); ctx.fillStyle = color; ctx.fillRect(x, y, s, s); };
    for (let side = 0; side < 2; side++) {
      const L = G.last[side];
      if (!L) continue;
      const col = side === 0 ? "rgba(242,194,48,.38)" : "rgba(255,97,80,.30)";
      if (L.from >= 0) tint(L.from, col);
      tint(L.to, col);
    }
    // selection and where it can go
    let targets = [];
    if (sel && sel.kind === "sq" && !G.over) {
      const p = byId(sel.pid);
      if (p) { tint(p.sq, "rgba(242,194,48,.62)"); targets = H.movesFrom(G, p.sq); }
    } else if (sel && sel.kind === "tray" && !G.over) {
      for (let q = 0; q < 64; q++) if (!G.board[q] && H.inHalf(0, q) && !(G.reserve[0][sel.idx] && G.reserve[0][sel.idx].type === "p" && H.rowOf(q) === 7)) targets.push(q);
    }
    for (const t of targets) {
      const [cx, cy] = cellC(t);
      if (G.board[t]) { ctx.strokeStyle = "rgba(216,52,42,.8)"; ctx.lineWidth = Math.max(2, s * 0.07); ctx.beginPath(); ctx.arc(cx, cy, s * 0.44, 0, TAU); ctx.stroke(); }
      else { ctx.fillStyle = sel.kind === "tray" ? "rgba(47,168,79,.5)" : "rgba(15,26,43,.32)"; ctx.beginPath(); ctx.arc(cx, cy, s * 0.13, 0, TAU); ctx.fill(); }
    }
    // CEO danger: red under your king, amber under theirs, with a line from each attacker
    for (let side = 0; side < 2; side++) {
      const k = H.kingOf(G, side);
      if (!k || G.over || phase !== "play") continue;
      const att = H.attackers(G, k.sq, 1 - side);
      if (!att.length) continue;
      const pulse = A.reduced ? 0.7 : 0.5 + 0.5 * Math.sin(A.time * 9);
      const [x, y] = cellXY(k.sq);
      ctx.fillStyle = side === 0 ? `rgba(216,52,42,${(0.35 + 0.3 * pulse).toFixed(3)})` : `rgba(242,194,48,${(0.3 + 0.3 * pulse).toFixed(3)})`;
      ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = side === 0 ? "rgba(216,52,42,.7)" : "rgba(156,122,20,.75)"; ctx.lineWidth = Math.max(2, s * 0.05); ctx.setLineDash([s * 0.12, s * 0.08]);
      const [kx, ky] = cellC(k.sq);
      for (const a of att) { const [ax, ay] = cellC(a.sq); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(kx, ky); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    // pieces, each with its settling clock
    const dragging = drag && drag.moved && drag.kind === "sq" ? drag.pid : -1;
    for (const p of G.pieces) {
      if (!p.alive) continue;
      if (para && p.type === "k" && p.side === para.side) continue;
      let [cx, cy] = cellC(p.sq);
      let alpha = p.id === dragging ? 0.3 : 1, size = s * 0.9;
      const an = anims.get(p.id);
      if (an && !A.reduced) {
        const k = clamp(an.t / 0.13, 0, 1), e = 1 - (1 - k) * (1 - k);
        if (an.drop) { size *= 0.6 + 0.4 * e; alpha *= e; }
        else { const [fx, fy] = cellC(an.from); cx = lerp(fx, cx, e); cy = lerp(fy, cy, e); }
      }
      drawSprite(ctx, p.type, p.side, cx, cy, size, alpha);
      if (p.cd > 0) {
        const f = p.cd / p.cdMax;
        ctx.fillStyle = "rgba(15,26,43,.40)";
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, s * 0.46, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.closePath(); ctx.fill();
      }
    }
    // a premove waits for its piece to settle
    if (queued) {
      const p = byId(queued.pid);
      if (p) {
        const [ax, ay] = cellC(queued.from), [tx, ty] = cellC(queued.to);
        ctx.strokeStyle = "rgba(156,122,20,.85)"; ctx.lineWidth = Math.max(2.5, s * 0.08); ctx.setLineDash([s * 0.14, s * 0.1]);
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(156,122,20,.85)"; ctx.lineWidth = 2; ctx.strokeRect(...cellXY(queued.to), s, s);
      }
    }
    // keyboard cursor
    if (cursor.shown && !demo) {
      const [x, y] = cellXY(H.sqOf(cursor.r, cursor.c));
      ctx.strokeStyle = COL.amberLo; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.strokeRect(x + 2, y + 2, s - 4, s - 4); ctx.setLineDash([]);
    }
    // the dragged piece follows the pointer
    if (drag && drag.moved) {
      if (drag.kind === "sq") { const p = byId(drag.pid); if (p) drawSprite(ctx, p.type, 0, drag.x, drag.y - s * 0.1, s * 1.05); }
      else { const it = G.reserve[0][drag.idx]; if (it) drawSprite(ctx, it.type, 0, drag.x, drag.y - s * 0.1, s * 1.05, it.ready > 0 ? 0.5 : 1); }
    }
    // the golden parachute
    if (para) {
      const [kx, ky] = cellC(para.sq), t = para.t, rise = A.reduced ? 0 : t * s * 1.6, sway = A.reduced ? 0 : Math.sin(t * 3) * s * 0.25;
      const px = kx + sway, py = ky - rise;
      const cw = s * 1.3, ch = s * 0.7, cy = py - s * 1.25;
      ctx.strokeStyle = "rgba(15,26,43,.7)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px - cw / 2, cy); ctx.lineTo(px - s * 0.15, py - s * 0.3); ctx.moveTo(px + cw / 2, cy); ctx.lineTo(px + s * 0.15, py - s * 0.3); ctx.moveTo(px, cy - ch * 0.1); ctx.lineTo(px, py - s * 0.35); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? COL.paper : COL.gold;
        ctx.beginPath(); ctx.moveTo(px, cy); ctx.arc(px, cy, cw / 2, Math.PI + (i * Math.PI) / 4, Math.PI + ((i + 1) * Math.PI) / 4); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = COL.keyEdge; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, cy, cw / 2, Math.PI, TAU); ctx.closePath(); ctx.stroke();
      drawSprite(ctx, "k", para.side, px, py, s * 0.9);
      if (!A.reduced && Math.random() < 0.5) parts.push({ x: px + (Math.random() - 0.5) * cw, y: cy, vx: (Math.random() - 0.5) * 40, vy: 30, g: 300, life: 0.9, max: 0.9, color: COL.gold, size: 3 + Math.random() * 2, coin: true });
    }
  }

  function drawTray(ctx, side) {
    const T = geo.trays[side], items = G.reserve[side];
    const max = T.cols * T.rows;
    for (let i = 0; i < Math.min(items.length, max); i++) {
      const it = items[i], [x, y] = trayCell(side, i), c = T.cell;
      const ready = it.ready <= 0, chosen = side === 0 && sel && sel.kind === "tray" && sel.idx === i;
      ctx.fillStyle = chosen ? "rgba(242,194,48,.35)" : "#14100a"; ctx.fillRect(x + 1, y + 1, c - 2, c - 2);
      ctx.strokeStyle = chosen ? COL.key : ready && side === 0 ? COL.amberLo : COL.rule; ctx.lineWidth = chosen ? 2 : 1; ctx.strokeRect(x + 1.5, y + 1.5, c - 3, c - 3);
      const dragged = side === 0 && drag && drag.moved && drag.kind === "tray" && drag.idx === i;
      drawSprite(ctx, it.type, side, x + c / 2, y + c / 2, c * 0.86, dragged ? 0.3 : ready ? 1 : 0.55);
      if (!ready) {
        ctx.fillStyle = "rgba(0,0,0,.55)";
        ctx.beginPath(); ctx.moveTo(x + c / 2, y + c / 2); ctx.arc(x + c / 2, y + c / 2, c * 0.4, -Math.PI / 2, -Math.PI / 2 + TAU * (it.ready / H.INTEGRATE)); ctx.closePath(); ctx.fill();
      }
      if (side === 0 && !A.touch.on && i < 6 && !geo.portrait) { ctx.fillStyle = COL.grey; ctx.font = `500 9px ${MONO}`; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText(String(i + 1), x + 4, y + 3); }
    }
    if (items.length > max) { const [x, y] = trayCell(side, max - 1); ctx.fillStyle = COL.grey; ctx.font = `500 10px ${MONO}`; ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText("+" + (items.length - max + 1), x + T.cell - 3, y + T.cell - 2); }
  }

  function drawPanels(ctx) {
    const L = demo ? LEVELS[2] : LEVELS[round];
    const mood = oppMood();
    ctx.textBaseline = "alphabetic";
    if (geo.portrait) {
      const T = geo.top, B = geo.bottom;
      drawAvatar(ctx, L, T.x, T.y + 4, 52, mood);
      ctx.textAlign = "left";
      ctx.fillStyle = COL.white; ctx.font = `600 17px ${SERIF}`; ctx.fillText(L.name, T.x + 62, T.y + 22);
      ctx.fillStyle = COL.grey; ctx.font = `500 10.5px ${MONO}`; ctx.fillText(L.title, T.x + 62, T.y + 39);
      if (!demo) { ctx.fillStyle = COL.amber; ctx.fillText("Round " + (round + 1) + " of " + ROUNDS, T.x + 62, T.y + 54); }
      if (!botWoke && !demo && round === 0 && phase === "play") { ctx.fillStyle = COL.paper; ctx.font = `600 12px ${MONO}`; ctx.fillText("z z", T.x + 34 + Math.sin(A.time * 2) * 2, T.y + 14); }
      drawTray(ctx, 1);
      // bottom strip: your tray on the left, the clock on the right
      ctx.fillStyle = COL.grey; ctx.font = `500 10.5px ${MONO}`; ctx.textAlign = "left";
      ctx.fillText(G.reserve[0].length ? "Your acquisitions" : "Captures land here", B.x, B.y + 12);
      drawTray(ctx, 0);
      ctx.textAlign = "right";
      ctx.fillStyle = COL.grey; ctx.fillText("Market close", B.x + B.w, B.y + 12);
      ctx.fillStyle = G.clock < 20 ? COL.down : COL.white; ctx.font = `600 26px ${MONO}`; ctx.fillText(clock(G.clock), B.x + B.w, B.y + 42);
      if (!demo) { ctx.fillStyle = COL.amber; ctx.font = `600 12px ${MONO}`; ctx.fillText(bn(deal), B.x + B.w, B.y + 62); }
      return;
    }
    const P = geo.panel, x = P.x, w = P.w;
    drawAvatar(ctx, L, x, P.y, 76, mood);
    ctx.textAlign = "left";
    ctx.fillStyle = COL.white; ctx.font = `600 20px ${SERIF}`; ctx.fillText(L.name, x + 88, P.y + 22);
    ctx.fillStyle = COL.grey; ctx.font = `500 11px ${MONO}`; ctx.fillText(L.title, x + 88, P.y + 42);
    if (!demo) { ctx.fillStyle = COL.amber; ctx.fillText("Round " + (round + 1) + " of " + ROUNDS, x + 88, P.y + 60); }
    if (!botWoke && !demo && round === 0 && phase === "play") { ctx.fillStyle = COL.grey; ctx.font = `600 13px ${MONO}`; ctx.fillText("z z z", x + 48 + Math.sin(A.time * 2) * 3, P.y - 4); }
    ctx.fillStyle = COL.grey; ctx.font = `500 10.5px ${MONO}`; ctx.fillText(G.reserve[1].length ? "Their acquisitions" : "", x, P.y + 110);
    drawTray(ctx, 1);
    const midY = P.y + P.h / 2 - 16;
    ctx.fillStyle = COL.grey; ctx.font = `500 11px ${MONO}`; ctx.fillText("Market close", x, midY - 30);
    ctx.fillStyle = G.clock < 20 ? COL.down : COL.white; ctx.font = `600 34px ${MONO}`; ctx.fillText(clock(G.clock), x, midY + 4);
    if (!demo) {
      ctx.fillStyle = COL.grey; ctx.font = `500 11px ${MONO}`; ctx.fillText("Deal value", x, midY + 30);
      ctx.fillStyle = COL.amber; ctx.font = `600 18px ${MONO}`; ctx.fillText(bn(deal), x, midY + 52);
    }
    const T = geo.trays[0];
    ctx.fillStyle = COL.grey; ctx.font = `500 10.5px ${MONO}`;
    ctx.fillText(G.reserve[0].length ? "Your acquisitions: drag one onto your half" : "Your acquisitions land here", x, T.y - 8);
    drawTray(ctx, 0);
    // what the piece you point at does
    let info = null;
    const pc = sel && sel.kind === "sq" ? byId(sel.pid) : hoverSq >= 0 ? G.board[hoverSq] : null;
    if (sel && sel.kind === "tray" && G.reserve[0][sel.idx]) info = G.reserve[0][sel.idx].type;
    else if (pc) info = pc.type;
    if (info && !demo) {
      ctx.fillStyle = COL.white; ctx.font = `500 11px ${MONO}`;
      const lines = wrap(ctx, H.ROLE[info] + ": " + H.BLURB[info], w);
      lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, x, midY + 84 + i * 14));
    }
  }

  function drawEffects(ctx) {
    for (const q of parts) {
      ctx.globalAlpha = clamp(q.life / q.max, 0, 1); ctx.fillStyle = q.color;
      if (q.coin) { ctx.beginPath(); ctx.arc(q.x, q.y, q.size, 0, TAU); ctx.fill(); }
      else ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const f of floats) {
      ctx.globalAlpha = clamp((f.life / f.max) * 1.6, 0, 1);
      ctx.font = `600 ${f.big ? 14 : 12}px ${MONO}`;
      const w = ctx.measureText(f.text).width + 10;
      const x = clamp(f.x, w / 2 + 4, A.W - w / 2 - 4);
      ctx.fillStyle = "rgba(0,0,0,.72)"; ctx.fillRect(x - w / 2, f.y - 10, w, 20);
      ctx.fillStyle = f.color; ctx.fillText(f.text, x, f.y + 0.5);
    }
    ctx.globalAlpha = 1;
  }

  function caption(ctx, text, y, color = COL.white) {
    ctx.font = `500 ${geo.portrait ? 11.5 : 13}px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const lines = wrap(ctx, text, geo.bw - 24), lh = geo.portrait ? 16 : 18, h = lines.length * lh + 12;
    ctx.fillStyle = "rgba(15,26,43,.9)"; ctx.fillRect(geo.bx + 6, y - h / 2, geo.bw - 12, h);
    ctx.fillStyle = color; lines.forEach((l, i) => ctx.fillText(l, geo.bx + geo.bw / 2, y - h / 2 + 6 + lh / 2 + i * lh));
  }
  function card(ctx, h) {
    const w = Math.min(geo.bw - 24, 440), x = geo.bx + (geo.bw - w) / 2, y = geo.by + (geo.bw - h) / 2;
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(geo.bx, geo.by, geo.bw, geo.bw);
    ctx.fillStyle = "#0b0906"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = COL.amberLo; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
    return [x, y, w];
  }
  function drawOverlays(ctx) {
    const s = geo.s, small = geo.portrait;
    if (phase === "intro") {
      const L = LEVELS[round];
      const [x, y, w] = card(ctx, small ? 250 : 290);
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.fillStyle = COL.amber; ctx.font = `600 12px ${MONO}`; ctx.fillText("Round " + (round + 1) + " of " + ROUNDS, x + w / 2, y + 26);
      const av = small ? 64 : 84;
      drawAvatar(ctx, L, x + w / 2 - av / 2, y + 38, av, "smug");
      ctx.fillStyle = COL.white; ctx.font = `600 ${small ? 22 : 28}px ${SERIF}`; ctx.fillText(L.name, x + w / 2, y + 38 + av + 30);
      ctx.fillStyle = COL.grey; ctx.font = `500 12px ${MONO}`; ctx.fillText(L.title, x + w / 2, y + 38 + av + 50);
      ctx.fillStyle = COL.amberHi; ctx.font = `italic 400 ${small ? 14 : 16}px ${SERIF}`;
      wrap(ctx, L.line, w - 36).forEach((l, i) => ctx.fillText(l, x + w / 2, y + 38 + av + 74 + i * 19));
      const n = Math.ceil(phaseT);
      ctx.fillStyle = COL.key; ctx.font = `600 ${small ? 18 : 20}px ${MONO}`;
      ctx.fillText(phaseT > 0.4 ? String(n) : "Open", x + w / 2, y + (small ? 236 : 276));
    } else if (phase === "result" && result) {
      const [x, y, w] = card(ctx, 190);
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      let head, sub, next = null;
      if (result.kind === "win") {
        head = result.reason === "ceo" ? "Deal closed" : "Closed at the bell";
        sub = "+" + bn(result.gain) + (result.bonus ? " (with " + bn(result.bonus) + " for speed)" : "") + " this round";
        if (round + 1 < ROUNDS) next = "Next: " + LEVELS[round + 1].name + ", " + LEVELS[round + 1].title.toLowerCase();
      } else { head = "Merger of equals"; sub = "Even books at the close. Same opponent, new board."; }
      ctx.fillStyle = COL.white; ctx.font = `600 ${small ? 26 : 32}px ${SERIF}`; ctx.fillText(head, x + w / 2, y + 50);
      ctx.fillStyle = result.kind === "win" ? COL.up : COL.amber; ctx.font = `500 12.5px ${MONO}`;
      wrap(ctx, sub, w - 30).forEach((l, i) => ctx.fillText(l, x + w / 2, y + 84 + i * 17));
      if (next) { ctx.fillStyle = COL.grey; ctx.font = `500 11.5px ${MONO}`; wrap(ctx, next, w - 30).forEach((l, i) => ctx.fillText(l, x + w / 2, y + 128 + i * 16)); }
      ctx.fillStyle = COL.amberLo; ctx.font = `500 11px ${MONO}`; ctx.fillText(A.touch.on ? "Tap to go on" : "Click or Space to go on", x + w / 2, y + 176);
    } else if (phase === "play") {
      const capY = geo.by + geo.bw / 2;
      if (alarmFor && A.time - alarmAt < 2.4) caption(ctx, "Your CEO is under attack. Move him, block, or take the attacker before its clock clears.", capY, "#ffb3a8");
      else if (tut) {
        if (tut.step === 0) {
          caption(ctx, A.touch.on ? "Drag a piece to move it. There are no turns." : "Drag a piece to move it. There are no turns.", capY);
          // a ghost hand drags the e-pawn forward
          const from = H.sqOf(6, 4), to = H.sqOf(4, 4), cyc = (A.time % 2.2) / 2.2, k = clamp((cyc - 0.15) / 0.55, 0, 1), e = k * k * (3 - 2 * k);
          if (G.board[from] && G.board[from].side === 0 && !A.reduced) {
            const [fx, fy] = cellC(from), [tx, ty] = cellC(to), hx = lerp(fx, tx, e), hy = lerp(fy, ty, e);
            drawSprite(ctx, "p", 0, hx, hy - s * 0.08, s * 0.9, 0.45);
            drawHand(ctx, hx + s * 0.18, hy + s * 0.12, s);
          }
        } else if (tut.step === 1) caption(ctx, "Each piece settles for a second after it moves (the grey clock). Move others meanwhile.", capY);
        else if (tut.step === 2 && tut.t < 5) caption(ctx, "Their CEO wears the red tie. Take him to close the deal.", capY, COL.key);
      }
    }
  }
  function drawHand(ctx, x, y, s) {
    const k = s / 60;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.fillStyle = COL.paper; ctx.strokeStyle = COL.ink; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, -22); ctx.quadraticCurveTo(4, -27, 8, -22); ctx.lineTo(8, -8); ctx.lineTo(14, -10); ctx.quadraticCurveTo(19, -10, 19, -5);
    ctx.lineTo(24, -6); ctx.quadraticCurveTo(28, -5, 27, 0); ctx.lineTo(27, 12); ctx.quadraticCurveTo(24, 22, 14, 22); ctx.lineTo(4, 22); ctx.quadraticCurveTo(-6, 16, -8, 6); ctx.lineTo(-10, -2); ctx.quadraticCurveTo(-8, -6, -3, -2); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  A.debug = () => ({ G, phase, round, deal, sel, queued, geo, startRound });
  A.run();
})();

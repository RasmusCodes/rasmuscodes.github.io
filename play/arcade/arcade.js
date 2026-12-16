// Arcade kit for the action games on /play/. A canvas stage under a terminal top bar; a loop that steps the game
// in slices of at most 1/120 s and stops when the tab is hidden or loses focus; keyboard, mouse and touch input
// mapped to named actions (with on-screen pads and thumb sticks on phones); synthesized sound sharing the mute
// setting of the story games; best scores in localStorage; the title ticket, the pause card and the score slip.
// Needs core.js. Uses games/term/faces.js for portraits when it is loaded.
window.Arcade = (() => {
  "use strict";
  const C = window.ArcadeCore;

  const h = (tag, props, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "html") el.innerHTML = v;
      else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
      else if (k === "dataset") Object.assign(el.dataset, v);
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat(3)) {
      if (kid === null || kid === undefined || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  };

  const ICON = {
    pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.4" height="12" fill="currentColor"/><rect x="9.6" y="2" width="3.4" height="12" fill="currentColor"/></svg>',
    play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor"/></svg>',
    sound: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3.5v11L5 10H2z" fill="currentColor"/><path d="M11 5.2c1 .8 1.5 1.8 1.5 2.8s-.5 2-1.5 2.8M12.6 3.4C14 4.6 14.8 6.2 14.8 8s-.8 3.4-2.2 4.6" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
    muted: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l4-3.5v11L5 10H2z" fill="currentColor"/><path d="M11 5.5l4 5M15 5.5l-4 5" stroke="currentColor" stroke-width="1.4"/></svg>',
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3L5 12l11 9z" fill="currentColor"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3l11 9-11 9z" fill="currentColor"/></svg>',
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17L12 5l9 12z" fill="currentColor"/></svg>',
  };

  // ---------------------------------------------------------------- sound
  // Small synthesized effects. Silent until the first click, tap or key. Mute is shared with the story games.
  const Sound = (() => {
    let ctx = null, master = null, noiseBuf = null;
    let muted = false;
    try { muted = localStorage.getItem("play:sound") === "off"; } catch (e) { /* storage off */ }
    const ensure = () => {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain();
      master.gain.value = 0.8;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
      return ctx;
    };
    const tone = (freq, dur, o = {}) => {
      const c = ensure();
      if (!c) return;
      const t0 = c.currentTime + (o.at || 0);
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = o.type || "sine";
      osc.frequency.setValueAtTime(freq, t0);
      if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * o.slide), t0 + dur);
      if (o.vib) {
        const lfo = c.createOscillator(), lg = c.createGain();
        lfo.frequency.value = o.vib; lg.gain.value = freq * 0.06;
        lfo.connect(lg).connect(osc.frequency); lfo.start(t0); lfo.stop(t0 + dur + 0.05);
      }
      const peak = o.gain === undefined ? 0.05 : o.gain;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    };
    const noise = (dur, o = {}) => {
      const c = ensure();
      if (!c) return;
      if (!noiseBuf) {
        noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const t0 = c.currentTime + (o.at || 0);
      const src = c.createBufferSource();
      src.buffer = noiseBuf; src.loop = true;
      const f = c.createBiquadFilter();
      f.type = o.filter || "bandpass";
      f.frequency.setValueAtTime(o.freq || 1800, t0);
      if (o.sweep) f.frequency.exponentialRampToValueAtTime(o.sweep, t0 + dur);
      f.Q.value = o.q === undefined ? 0.9 : o.q;
      const g = c.createGain();
      g.gain.setValueAtTime(o.gain === undefined ? 0.05 : o.gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f).connect(g).connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.05);
    };
    const LIB = {
      jump: () => tone(300, 0.16, { type: "square", gain: 0.03, slide: 2.1 }),
      land: () => noise(0.07, { freq: 380, gain: 0.07, q: 0.7 }),
      coin: () => { tone(1320, 0.06, { type: "square", gain: 0.022 }); tone(1980, 0.13, { type: "square", gain: 0.02, at: 0.05 }); },
      bigcoin: () => { [988, 1319, 1568, 1976].forEach((f, i) => tone(f, 0.12, { type: "square", gain: 0.022, at: i * 0.05 })); },
      hurt: () => { tone(220, 0.3, { type: "sawtooth", gain: 0.05, slide: 0.45 }); noise(0.18, { freq: 900, gain: 0.06 }); },
      shoot: () => tone(880, 0.07, { type: "square", gain: 0.014, slide: 0.55 }),
      hit: () => { noise(0.05, { freq: 2600, gain: 0.05 }); tone(240, 0.06, { type: "square", gain: 0.02, slide: 0.7 }); },
      boom: () => { noise(0.55, { filter: "lowpass", freq: 1200, sweep: 70, gain: 0.16, q: 0.3 }); tone(80, 0.45, { gain: 0.13, slide: 0.5 }); },
      dash: () => noise(0.16, { filter: "highpass", freq: 900, sweep: 4200, gain: 0.05 }),
      pickup: () => { tone(660, 0.08, { type: "triangle", gain: 0.05 }); tone(990, 0.14, { type: "triangle", gain: 0.05, at: 0.07 }); },
      bell: () => { tone(880, 1.2, { gain: 0.06 }); tone(1320, 0.9, { gain: 0.02 }); tone(1760, 0.6, { gain: 0.012 }); },
      flip: () => { noise(0.035, { freq: 1500, gain: 0.07, q: 1.4 }); tone(140, 0.05, { type: "square", gain: 0.02 }); },
      bump: () => { tone(520, 0.09, { type: "square", gain: 0.03 }); tone(780, 0.09, { type: "square", gain: 0.018, at: 0.02 }); noise(0.04, { freq: 3000, gain: 0.04 }); },
      ding: () => tone(1568, 0.3, { type: "triangle", gain: 0.05 }),
      tick: () => tone(1250, 0.02, { type: "square", gain: 0.012 }),
      win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, { type: "triangle", gain: 0.05, at: i * 0.09 })); },
      lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, { type: "triangle", gain: 0.05, at: i * 0.18 })); },
      ring: () => { for (let i = 0; i < 3; i++) { tone(1180, 0.05, { type: "square", gain: 0.016, at: i * 0.1 }); tone(1480, 0.05, { type: "square", gain: 0.016, at: i * 0.1 + 0.05 }); } },
      whoosh: () => noise(0.35, { filter: "bandpass", freq: 300, sweep: 2600, gain: 0.06, q: 0.6 }),
      boing: () => tone(180, 0.38, { type: "sine", gain: 0.09, slide: 3.2, vib: 18 }),
      pop: () => tone(700, 0.06, { type: "sine", gain: 0.06, slide: 1.6 }),
      click: () => noise(0.02, { freq: 2400, gain: 0.05, q: 2 }),
      alarm: () => { for (let i = 0; i < 3; i++) { tone(880, 0.1, { type: "square", gain: 0.022, at: i * 0.22 }); tone(622, 0.1, { type: "square", gain: 0.022, at: i * 0.22 + 0.11 }); } },
      cash: () => { tone(1568, 0.07, { type: "square", gain: 0.02 }); tone(2093, 0.2, { type: "square", gain: 0.02, at: 0.07 }); },
      thud: () => { tone(90, 0.25, { gain: 0.12, slide: 0.6 }); noise(0.08, { freq: 300, gain: 0.05 }); },
    };
    const last = {};
    return {
      tone, noise,
      define(name, fn) { LIB[name] = fn; },
      play(name, minGapMs = 35) {
        if (muted || !LIB[name]) return;
        const now = performance.now();
        if (last[name] && now - last[name] < minGapMs) return;
        last[name] = now;
        const c = ensure();
        if (!c) return;
        if (c.state === "suspended") c.resume();
        try { LIB[name](); } catch (e) { /* audio refused */ }
      },
      unlock() { const c = ensure(); if (c && c.state === "suspended") c.resume(); },
      get muted() { return muted; },
      setMuted(v) {
        muted = !!v;
        try { localStorage.setItem("play:sound", muted ? "off" : "on"); } catch (e) { /* storage off */ }
      },
    };
  })();

  // ---------------------------------------------------------------- the game shell
  function create(cfg) {
    const params = new URLSearchParams(location.search);
    const qnum = (k, d) => { const v = Number(params.get(k)); return params.has(k) && Number.isFinite(v) ? v : d; };
    const reducedMQ = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : null;
    const A = {
      cfg, h, C, sound: Sound, params, qnum,
      W: 0, H: 0, dpr: 1, mode: "boot", time: 0, frame: 0,
      get reduced() { return !!(reducedMQ && reducedMQ.matches) || params.get("motion") === "0"; },
    };
    const store = {
      get(k, d) { try { const v = localStorage.getItem(`play:${cfg.slug}:${k}`); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem(`play:${cfg.slug}:${k}`, JSON.stringify(v)); } catch (e) { /* storage off */ } },
    };
    A.store = store;
    A.best = () => store.get("best", null);
    A.testRun = params.has("auto");               // a bot is playing: never save its score
    A.submit = (score) => {
      const prev = A.best();
      const isNew = Number.isFinite(score) && (prev === null || score > prev);
      if (isNew && !A.testRun) store.set("best", score);
      return { best: isNew ? score : prev, prev, isNew };
    };

    // DOM
    document.body.classList.add("ar");
    const hud = h("div", { class: "ar-hud" });
    const pauseBtn = h("button", { class: "ar-tool", type: "button", "aria-label": "Pause", html: ICON.pause, onclick: (e) => { e.currentTarget.blur(); togglePause(); } });
    const muteBtn = h("button", { class: "ar-tool", type: "button", onclick: (e) => { e.currentTarget.blur(); toggleMute(); } });
    const top = h("header", { class: "ar-top" },
      h("a", { class: "ar-back", href: cfg.back || "../" }, "‹ Games"),
      h("h1", { class: "ar-title" }, cfg.title),
      hud,
      h("div", { class: "ar-tools" }, pauseBtn, muteBtn));
    const canvas = h("canvas", { class: "ar-canvas", tabindex: "-1", role: "img", "aria-label": cfg.aria || cfg.title });
    const layer = h("div", { class: "ar-touch", "aria-hidden": "true" });
    const over = h("div", { class: "ar-over", hidden: true });
    const stage = h("main", { class: "ar-stage" }, canvas, layer, over);
    document.body.append(top, stage);
    const ctx = canvas.getContext("2d");
    Object.assign(A, { canvas, ctx, stage, layer, el: { top, hud, over } });

    const drawMute = () => {
      muteBtn.innerHTML = Sound.muted ? ICON.muted : ICON.sound;
      muteBtn.setAttribute("aria-label", Sound.muted ? "Sound off" : "Sound on");
      muteBtn.setAttribute("aria-pressed", String(Sound.muted));
    };
    const toggleMute = () => { Sound.setMuted(!Sound.muted); drawMute(); if (!Sound.muted) Sound.play("tick"); };
    drawMute();
    A.sfx = (name, gap) => Sound.play(name, gap);

    // HUD slots in the top bar
    const slots = {};
    A.hud = {
      add(key, label, o = {}) {
        const b = h("b", { text: o.value || "" });
        const el = h("span", { class: "ar-hud__i" + (o.wide ? " is-wide" : "") }, h("small", { text: label }), b);
        hud.append(el);
        slots[key] = { el, b, text: "", cls: "" };
      },
      set(key, text, cls = "") {
        const s = slots[key];
        if (!s) return;
        if (s.text !== text) { s.b.textContent = text; s.text = text; }
        if (s.cls !== cls) { s.b.className = cls; s.cls = cls; }
      },
      label(key, text) { const s = slots[key]; if (s) s.el.firstChild.textContent = text; },
    };

    // Size: the canvas covers the stage; drawing is in CSS pixels.
    const resize = () => {
      const r = stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, cfg.maxDpr || 2);
      A.W = Math.max(1, Math.round(r.width));
      A.H = Math.max(1, Math.round(r.height));
      A.dpr = dpr;
      A.portrait = A.H > A.W;
      canvas.width = Math.round(A.W * dpr);
      canvas.height = Math.round(A.H * dpr);
      if (cfg.layout) cfg.layout(A);
      if (A.mode !== "boot" && cfg.render) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); cfg.render(ctx, A); }
    };
    if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);
    window.addEventListener("resize", resize);

    // ------------------------------------------------------------ input: actions
    const binds = {};      // code -> [actions]
    const held = {};       // action -> Set of sources
    let pressed = new Set(), released = new Set();
    const ensureAct = (a) => (held[a] || (held[a] = new Set()));
    const hold = (a, src) => { const s = ensureAct(a); if (!s.size) pressed.add(a); s.add(src); };
    const unhold = (a, src) => { const s = ensureAct(a); if (s.delete(src) && !s.size) released.add(a); };
    A.bind = (map) => {
      for (const [action, codes] of Object.entries(map)) for (const c of codes) (binds[c] || (binds[c] = [])).push(action);
    };
    A.down = (a) => !!(held[a] && held[a].size);
    A.pressed = (a) => pressed.has(a);
    A.released = (a) => released.has(a);
    A.press = (a, on, src = "api") => (on ? hold(a, src) : unhold(a, src));   // for tests and drivers
    const releaseAll = () => { for (const [a, s] of Object.entries(held)) { if (s.size) released.add(a); s.clear(); } A.pointer.down = false; };

    // Pointer on the canvas (mouse; touch only for games without touch controls).
    A.pointer = { x: -1, y: -1, down: false, pressed: false, released: false, inside: false, type: "mouse", moved: 0 };
    const ptrPos = (e) => { const r = canvas.getBoundingClientRect(); A.pointer.x = e.clientX - r.left; A.pointer.y = e.clientY - r.top; };
    canvas.addEventListener("pointerdown", (e) => {
      ptrPos(e); A.pointer.type = e.pointerType; A.pointer.down = true; A.pointer.pressed = true; A.pointer.inside = true;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
      canvas.focus({ preventScroll: true });
      if (cfg.onPointer) cfg.onPointer("down", A.pointer, e);
    });
    canvas.addEventListener("pointermove", (e) => {
      ptrPos(e); A.pointer.inside = true; A.pointer.moved = performance.now();
      if (e.pointerType === "mouse") A.pointer.type = "mouse";
      if (cfg.onPointer) cfg.onPointer("move", A.pointer, e);
    });
    const ptrUp = (e) => {
      if (!A.pointer.down) return;
      ptrPos(e); A.pointer.down = false; A.pointer.released = true;
      if (cfg.onPointer) cfg.onPointer("up", A.pointer, e);
    };
    canvas.addEventListener("pointerup", ptrUp);
    canvas.addEventListener("pointercancel", ptrUp);
    canvas.addEventListener("pointerleave", () => { A.pointer.inside = false; });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    // ------------------------------------------------------------ input: touch controls
    const controls = [];
    const ptrs = new Map();   // pointerId -> control
    A.touch = {
      on: false,
      button(action, o = {}) {
        const el = h("div", { class: "ar-pad", html: o.icon ? ICON[o.icon] || o.icon : "" });
        if (!o.icon && o.label) el.textContent = o.label;
        layer.append(el);
        const ctl = { kind: "button", action, el, group: o.group || null, x: -999, y: -999, r: 30, slop: o.slop === undefined ? 16 : o.slop, hidden: false };
        ctl.place = (x, y, r) => {
          ctl.x = x; ctl.y = y; ctl.r = r;
          el.style.left = (x - r) + "px"; el.style.top = (y - r) + "px";
          el.style.width = el.style.height = (2 * r) + "px";
        };
        ctl.show = (v) => { ctl.hidden = !v; el.hidden = !v; };
        controls.push(ctl);
        return ctl;
      },
      stick(id, o = {}) {
        const knob = h("i");
        const el = h("div", { class: "ar-stick is-rest" }, knob);
        layer.append(el);
        const st = { kind: "stick", id, el, knob, zone: o.zone, R: o.radius || 52, x: 0, y: 0, mag: 0, ang: 0, active: false, cx: 0, cy: 0, hx: -999, hy: -999, hidden: false };
        st.home = (x, y) => { st.hx = x; st.hy = y; if (!st.active) { el.style.left = x + "px"; el.style.top = y + "px"; } };
        st.show = (v) => { st.hidden = !v; el.hidden = !v; };
        controls.push(st);
        return st;
      },
      zone(action, zoneFn) {
        const z = { kind: "zone", action, zone: zoneFn, hidden: false };
        controls.push(z);
        return z;
      },
    };
    const hitControl = (x, y) => {
      let best = null, bd = Infinity;
      for (const c of controls) {
        if (c.hidden || c.kind !== "button") continue;
        const d = Math.hypot(x - c.x, y - c.y);
        if (d <= c.r + c.slop && d < bd) { best = c; bd = d; }
      }
      if (best) return best;
      for (const c of controls) {
        if (c.hidden || c.kind === "button") continue;
        if (c.kind === "stick" && c.active) continue;
        if (c.zone && c.zone(x, y, A.W, A.H)) return c;
      }
      return null;
    };
    const engage = (c, id, x, y) => {
      ptrs.set(id, c);
      if (c.kind === "button") { hold(c.action, "t" + id); c.el.classList.add("is-down"); }
      else if (c.kind === "zone") hold(c.action, "t" + id);
      else if (c.kind === "stick") {
        c.active = true; c.cx = x; c.cy = y; c.x = c.y = c.mag = 0;
        c.el.classList.remove("is-rest");
        c.el.style.left = x + "px"; c.el.style.top = y + "px";
        c.knob.style.transform = "";
      }
    };
    const disengage = (id) => {
      const c = ptrs.get(id);
      if (!c) return;
      ptrs.delete(id);
      if (c.kind === "button") { unhold(c.action, "t" + id); if (![...ptrs.values()].includes(c)) c.el.classList.remove("is-down"); }
      else if (c.kind === "zone") unhold(c.action, "t" + id);
      else if (c.kind === "stick") {
        c.active = false; c.x = c.y = c.mag = 0;
        c.el.classList.add("is-rest");
        c.knob.style.transform = "";
        c.el.style.left = c.hx + "px"; c.el.style.top = c.hy + "px";
      }
    };
    const layerPos = (e) => { const r = layer.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    layer.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      Sound.unlock();
      const [x, y] = layerPos(e);
      const c = hitControl(x, y);
      if (!c) return;
      try { layer.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
      engage(c, e.pointerId, x, y);
    });
    layer.addEventListener("pointermove", (e) => {
      const c = ptrs.get(e.pointerId);
      if (!c) return;
      const [x, y] = layerPos(e);
      if (c.kind === "stick") {
        let dx = x - c.cx, dy = y - c.cy;
        const d = Math.hypot(dx, dy);
        if (d > c.R) { // drag the base along so the stick never feels stuck
          const k = (d - c.R) / d;
          c.cx += dx * k; c.cy += dy * k; dx = x - c.cx; dy = y - c.cy;
          c.el.style.left = c.cx + "px"; c.el.style.top = c.cy + "px";
        }
        c.x = dx / c.R; c.y = dy / c.R; c.mag = Math.min(1, Math.hypot(c.x, c.y)); c.ang = Math.atan2(dy, dx);
        c.knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      } else if (c.kind === "button" && c.group) {
        const n = hitControl(x, y);
        if (n && n !== c && n.kind === "button" && n.group === c.group) { disengage(e.pointerId); engage(n, e.pointerId, x, y); }
      }
    });
    const layerUp = (e) => disengage(e.pointerId);
    layer.addEventListener("pointerup", layerUp);
    layer.addEventListener("pointercancel", layerUp);
    layer.addEventListener("lostpointercapture", layerUp);

    const coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches;
    const setTouch = (on) => {
      if (A.touch.on === on) return;
      A.touch.on = on;
      layer.classList.toggle("is-on", on && controls.length > 0);
      for (const c of controls) if (c.el) c.el.style.display = on ? "" : "none";
      if (!on) for (const id of [...ptrs.keys()]) disengage(id);
      resize();
    };
    window.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") setTouch(true); else if (e.pointerType === "mouse") setTouch(false); }, true);
    A.setTouch = setTouch;

    // ------------------------------------------------------------ keyboard
    const isField = (t) => t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
    let cardKeys = null;   // when a card is open: { primary, secondary, lockUntil }
    window.addEventListener("keydown", (e) => {
      Sound.unlock();
      if (isField(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code !== "Tab") setTouch(false);
      if (cardKeys) {
        const onBtn = e.target && e.target.closest && e.target.closest(".ar-over button, .ar-over a");
        if ((e.code === "Enter" || e.code === "Space" || e.code === "NumpadEnter") && !onBtn) {
          e.preventDefault();
          if (!e.repeat && performance.now() >= cardKeys.lockUntil && cardKeys.primary) cardKeys.primary();
        } else if ((e.code === "Escape" || e.code === "KeyP") && cardKeys.escape) {
          e.preventDefault(); cardKeys.escape();
        } else if (e.code === "KeyM") toggleMute();
        else if (binds[e.code]) e.preventDefault();
        return;
      }
      if (e.code === "KeyM") { toggleMute(); return; }
      if (e.code === "Escape" || e.code === "KeyP") { if (A.mode === "play") { e.preventDefault(); pause(); } return; }
      const acts = binds[e.code];
      if (acts) {
        e.preventDefault();
        if (!e.repeat) for (const a of acts) hold(a, "k" + e.code);
      }
    });
    window.addEventListener("keyup", (e) => {
      const acts = binds[e.code];
      if (acts) for (const a of acts) unhold(a, "k" + e.code);
    });

    // ------------------------------------------------------------ cards
    const closeOver = () => { over.hidden = true; over.replaceChildren(); cardKeys = null; canvas.focus({ preventScroll: true }); };
    const openOver = (card, keys, clear = false) => {
      over.replaceChildren(card);
      over.classList.toggle("is-clear", clear);
      over.hidden = false;
      cardKeys = Object.assign({ lockUntil: 0 }, keys);
      const f = card.querySelector("[data-primary]");
      if (f) setTimeout(() => f.focus({ preventScroll: true }), 30);
    };
    const keycaps = (rows) => h("ul", { class: "ar-keys" }, rows.map(([keys, label]) =>
      h("li", null, keys.map((k) => h("span", { class: "ar-kc", text: k })), label)));

    A.title = () => {
      A.mode = "title";
      releaseAll();
      if (cfg.onTitle) cfg.onTitle(A);
      const t = cfg.ticket || {};
      const cast = (t.cast || []).map((c) => {
        const img = h("img", { alt: "", width: 52, height: 52 });
        try { if (window.Faces) img.src = Faces.url(c.face, c.mood || "neutral", 104); } catch (e) { /* no portrait */ }
        return img;
      });
      const best = A.best();
      const play = h("button", { class: "ar-key", type: "button", "data-primary": "", onclick: () => begin() }, "Play");
      const rows = A.touch.on ? t.touchKeys : t.keys;
      const card = h("div", { class: `ar-ticket ar-ticket--${t.color || "yellow"}`, role: "dialog", "aria-label": cfg.title },
        h("div", { class: "ar-ticket__head" }, h("span", { text: cfg.code || "" }), h("span", { text: t.head || "Arcade" })),
        h("div", { class: "ar-ticket__body" },
          cast.length ? h("div", { class: "ar-ticket__cast", "aria-hidden": "true" }, cast) : null,
          h("h2", { text: cfg.title }),
          t.tagline ? h("p", { text: t.tagline }) : null,
          rows && rows.length ? keycaps(rows) : null,
          best !== null ? h("p", { class: "ar-ticket__best", text: `Best: ${cfg.fmtScore ? cfg.fmtScore(best) : best}` }) : null),
        h("div", { class: "ar-ticket__stub" }, h("span", { text: t.concept || "" }), play));
      openOver(card, { primary: () => begin() });
      pauseBtn.disabled = true;
    };
    const begin = () => {
      Sound.unlock();
      closeOver();
      releaseAll();
      pressed = new Set(); released = new Set();
      A.mode = "play";
      A.time = 0;
      pauseBtn.disabled = false;
      if (cfg.onStart) cfg.onStart(A);
    };
    A.begin = begin;

    const pause = () => {
      if (A.mode !== "play") return;
      A.mode = "pause";
      releaseAll();
      pauseBtn.innerHTML = ICON.play; pauseBtn.setAttribute("aria-label", "Resume");
      const resumeBtn = h("button", { class: "ar-key", type: "button", "data-primary": "", onclick: () => resume() }, "Resume");
      const card = h("div", { class: "ar-pause", role: "dialog", "aria-label": "Paused" }, h("h2", { text: "Paused" }), resumeBtn);
      openOver(card, { primary: () => resume(), escape: () => resume() });
      if (cfg.onPause) cfg.onPause(A, true);
    };
    const resume = () => {
      if (A.mode !== "pause") return;
      closeOver();
      pressed = new Set(); released = new Set();
      A.mode = "play";
      pauseBtn.innerHTML = ICON.pause; pauseBtn.setAttribute("aria-label", "Pause");
      last = performance.now();
      if (cfg.onPause) cfg.onPause(A, false);
    };
    const togglePause = () => (A.mode === "play" ? pause() : A.mode === "pause" ? resume() : null);
    A.pause = pause;
    A.resume = resume;
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
    window.addEventListener("blur", () => pause());

    // The run is over: the game keeps animating for `delay` ms, then the slip appears.
    // slip: { stamp, good, kicker, title, line, scoreLabel, score, stats: [[label, value]] }
    A.end = (slip, delay = 900) => {
      if (A.mode !== "play") return;
      A.mode = "ending";
      pauseBtn.disabled = true;
      releaseAll();
      const res = A.submit(slip.score);
      setTimeout(() => {
        A.mode = "over";
        const fmt = cfg.fmtScore || String;
        const again = h("button", { class: "ar-key", type: "button", "data-primary": "", onclick: () => begin() }, "Again");
        const card = h("div", { class: "ar-slip", role: "dialog", "aria-label": slip.title || "Run over" },
          slip.stamp ? h("span", { class: "ar-stamp" + (slip.good ? " ar-stamp--good" : ""), text: slip.stamp }) : null,
          h("p", { class: "ar-slip__kicker", text: slip.kicker || cfg.title }),
          h("h2", { text: slip.title || "Run over" }),
          slip.line ? h("p", { class: "ar-slip__line", text: slip.line }) : null,
          h("div", { class: "ar-slip__score" }, h("span", { text: slip.scoreLabel || "Score" }), h("b", { text: fmt(slip.score) })),
          h("p", { class: "ar-slip__best" + (res.isNew ? " is-new" : ""), text: res.isNew ? (res.prev === null ? "First run on record." : `New best. Old best: ${fmt(res.prev)}.`) : `Best: ${fmt(res.best)}` }),
          slip.stats && slip.stats.length ? h("dl", null, slip.stats.map(([k, v]) => [h("dt", { text: k }), h("dd", { text: v })])) : null,
          h("div", { class: "ar-slip__btns" }, again, h("a", { class: "ar-key ar-key--dark", href: cfg.back || "../" }, "‹ Games")));
        openOver(card, { primary: () => begin(), lockUntil: performance.now() + 700 });
        if (cfg.onOver) cfg.onOver(A, res);
      }, A.params.has("fastend") ? 0 : delay);
      return res;
    };

    // ------------------------------------------------------------ loop
    const MAXSTEP = 1 / 120;
    const speed = qnum("speed", 1);
    let last = performance.now(), raf = 0, fpsEMA = 60;
    const step = (dt) => {
      const n = Math.max(1, Math.ceil(dt / MAXSTEP - 1e-9));
      const sub = dt / n;
      for (let i = 0; i < n; i++) {
        A.time += sub;
        cfg.update(sub, A);
        pressed = new Set(); released = new Set();
        A.pointer.pressed = false; A.pointer.released = false;
      }
    };
    const running = () => A.mode === "play" || A.mode === "ending" || (A.mode === "title" && cfg.attract) || (A.mode === "over" && cfg.attract);
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 0) fpsEMA += (1 / Math.max(dt, 1e-3) - fpsEMA) * 0.05;
      dt = C.clamp(dt, 0, 0.05) * speed;
      if (running() && dt > 0) step(dt);
      A.frame++;
      ctx.setTransform(A.dpr, 0, 0, A.dpr, 0, 0);
      cfg.render(ctx, A);
    };
    A.fps = () => fpsEMA;

    // Test hooks: step the game without animation frames (the preview pane may be hidden).
    A.advance = (seconds, dtStep = 1 / 60) => {
      let t = 0;
      while (t < seconds - 1e-9) { const d = Math.min(dtStep, seconds - t); if (running()) step(d); t += d; }
      ctx.setTransform(A.dpr, 0, 0, A.dpr, 0, 0);
      cfg.render(ctx, A);
    };
    window.__arcade = A;

    A.run = () => {
      resize();
      if (cfg.init) cfg.init(A);
      setTouch(!!coarse);
      for (const c of controls) if (c.el) c.el.style.display = A.touch.on ? "" : "none";
      if (params.get("skip") === "1") begin(); else A.title();
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    return A;
  }

  return { create, h, sound: Sound, ICON };
})();

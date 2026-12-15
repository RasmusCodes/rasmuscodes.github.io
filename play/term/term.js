/* Term: the shell every story game runs in. A trading-terminal screen with a cast who message you,
   a news tape, decisions that arrive as paper memos, a game clock, endings and a printed post-mortem.
   Each game is one script on top of this file. Builder notes: staged/redesign/demo-src/term/README.md */
(function () {
  "use strict";

  /* ---------- helpers every game can use: Term.h, Term.money, ... ---------- */
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "text") el.textContent = v;
        else if (k === "html") el.innerHTML = v;
        else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
        else if (k === "dataset") Object.assign(el.dataset, v);
        else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? "" : v);
      }
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const pad = n => String(n).padStart(2, "0");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Chat text: plain text, *stars* for emphasis, newlines kept.
  const rich = s => esc(s).replace(/\*([^*\n]+)\*/g, "<em>$1</em>").replace(/\n/g, "<br>");
  const strip = s => String(s).replace(/<[^>]*>/g, "");

  // money(42.1e9) -> "$42.1bn"; money(-1.8e9, {plus: true}) -> "-$1.8bn"
  function money(v, o = {}) {
    const sign = v < 0 ? "-" : (o.plus && v > 0 ? "+" : "");
    const a = Math.abs(v);
    const dp = o.dp;
    let s;
    if (a >= 1e12) s = (a / 1e12).toFixed(dp ?? 2) + "tn";
    else if (a >= 1e9) s = (a / 1e9).toFixed(dp ?? (a >= 1e11 ? 0 : 1)) + "bn";
    else if (a >= 1e6) s = (a / 1e6).toFixed(dp ?? (a >= 1e8 ? 0 : 1)) + "m";
    else if (a >= 1e3) s = (a / 1e3).toFixed(dp ?? 0) + "k";
    else s = a.toFixed(dp ?? 0);
    return sign + "$" + s;
  }
  const pct = (v, dp = 1, plus = false) => (plus && v > 0 ? "+" : "") + (v * 100).toFixed(dp) + "%";
  const num = (v, dp = 0) => Number(v).toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });

  // Seeded random numbers (mulberry32). Same seed, same game: ?seed=123 in the address.
  function rng(seed) {
    let a = seed >>> 0;
    const next = () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      range: (lo, hi) => lo + next() * (hi - lo),
      int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
      pick: arr => arr[Math.floor(next() * arr.length)],
      chance: p => next() < p,
      gauss() { let u = 0, v = 0; while (!u) u = next(); while (!v) v = next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
      shuffle(arr) { const b = arr.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; },
    };
  }

  function makeStore(prefix) {
    return {
      get(k, d) { try { const v = localStorage.getItem(prefix + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem(prefix + k, JSON.stringify(v)); } catch (e) { /* storage off */ } },
    };
  }

  /* Panels for numbers: Term.box, Term.meter, Term.kv, Term.spark */
  function box(parent, title, o = {}) {
    const t = h("span", { text: title });
    const sub = h("small", { text: o.sub || "" });
    const body = h("div", { class: "tm-box__body" });
    const el = h("section", { class: "tm-box" + (o.class ? " " + o.class : "") }, h("p", { class: "tm-bar" }, t, sub), body);
    if (parent) parent.append(el);
    return { el, body, title: s => { t.textContent = s; }, sub: s => { sub.textContent = s; } };
  }

  // A labelled bar. warn/bad are fractions of max where the bar turns yellow/red (invert: low is bad).
  function meter(parent, o = {}) {
    const val = h("b");
    const fill = h("i");
    const bar = h("div", { class: "tm-meter__bar", role: "meter", "aria-label": o.label, "aria-valuemin": "0", "aria-valuemax": String(o.max ?? 1) }, fill);
    const el = h("div", { class: "tm-meter" }, h("div", { class: "tm-meter__lab" }, h("span", { text: o.label }), val), bar);
    if (parent) parent.append(el);
    let cur = null;
    const api = {
      el,
      set(v) {
        cur = v;
        const f = clamp(v / (o.max ?? 1), 0, 1);
        fill.style.width = (f * 100).toFixed(2) + "%";
        val.textContent = (o.fmt || (x => String(Math.round(x))))(v);
        bar.setAttribute("aria-valuenow", String(v));
        let tone = o.tone ? o.tone(v, f) : "";
        if (!o.tone) {
          const x = o.invert ? 1 - f : f;
          if (o.bad != null && x >= o.bad) tone = "bad";
          else if (o.warn != null && x >= o.warn) tone = "warn";
          else if (o.good) tone = "good";
        }
        el.className = "tm-meter" + (tone ? " is-" + tone : "");
      },
      get value() { return cur; },
    };
    if (o.value != null) api.set(o.value);
    return api;
  }

  // A key-value list: rows = [[key, label, {sum: true}], ...]; set(key, text, "up"|"down"|"dim"|"hi")
  function kv(parent, rows) {
    const dl = h("dl", { class: "tm-kv" });
    const map = {};
    for (const [key, label, o = {}] of rows) {
      const dt = h("dt", { class: o.sum ? "tm-sum" : null, text: label });
      const dd = h("dd", { class: o.sum ? "tm-sum" : null, text: "–" });
      dl.append(dt, dd);
      map[key] = { dd, dt, sum: !!o.sum };
    }
    if (parent) parent.append(dl);
    return {
      el: dl,
      set(key, text, cls) {
        const r = map[key];
        if (!r) return;
        const s = String(text);
        if (r.dd.textContent !== s) r.dd.textContent = s;
        r.dd.className = (r.sum ? "tm-sum " : "") + (cls || "");
      },
      label(key, text) { if (map[key]) map[key].dt.textContent = text; },
    };
  }

  // A small line chart. len fixes the number of points across, so a day fills left to right.
  function spark(parent, o = {}) {
    const W = o.w || 300, H = o.h || 64, NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("class", "tm-spark" + (o.class ? " " + o.class : ""));
    svg.setAttribute("role", "img");
    if (o.label) svg.setAttribute("aria-label", o.label);
    const base = document.createElementNS(NS, "line");
    base.setAttribute("class", "tm-spark__base");
    const line = document.createElementNS(NS, "polyline");
    line.setAttribute("class", "tm-spark__line");
    line.setAttribute("vector-effect", "non-scaling-stroke");
    // fill: shade the area under the line down to the bottom of the box (use with min: 0)
    const area = o.fill ? document.createElementNS(NS, "polygon") : null;
    if (area) { area.setAttribute("class", "tm-spark__area"); svg.append(area); }
    svg.append(base, line);
    if (parent) parent.append(svg);
    let vals = [];
    function draw() {
      if (!vals.length) { line.setAttribute("points", ""); if (area) area.setAttribute("points", ""); return; }
      const lo = o.min ?? Math.min(...vals, o.base ?? Infinity);
      const hi = o.max ?? Math.max(...vals, o.base ?? -Infinity);
      const span = hi - lo || 1;
      const n = Math.max(o.len || vals.length, 2);
      const y = v => (H - 3 - ((v - lo) / span) * (H - 6)).toFixed(1);
      const x = i => ((i / (n - 1)) * W).toFixed(1);
      const pts = vals.map((v, i) => `${x(i)},${y(v)}`).join(" ");
      line.setAttribute("points", pts);
      if (area) area.setAttribute("points", `0,${H} ${pts} ${x(vals.length - 1)},${H}`);
      if (o.base != null) { base.setAttribute("x1", "0"); base.setAttribute("x2", String(W)); base.setAttribute("y1", y(o.base)); base.setAttribute("y2", y(o.base)); }
    }
    return {
      el: svg,
      set(v) { vals = v.slice(); draw(); },
      push(v) { vals.push(v); if (o.len && vals.length > o.len) vals.shift(); draw(); },
      get values() { return vals; },
    };
  }

  /* ---------- the game ---------- */
  function game(cfg) {
    const qs = new URLSearchParams(location.search);
    const seed = qs.has("seed") ? (Number(qs.get("seed")) >>> 0) : (Math.random() * 4294967296) >>> 0;
    const rand = rng(seed);
    const store = makeStore("play:" + cfg.slug + ":");
    const cast = cfg.cast || {};
    const me = Object.assign({ name: "You" }, cfg.me);
    const moods = {};
    for (const id of Object.keys(cast)) moods[id] = cast[id].mood || "neutral";
    const fast = Math.max(0.1, Number(qs.get("fast")) || 1);
    const mq = window.matchMedia("(max-width: 899px)");
    let uid = 0;

    const sfx = name => { try { if (window.Sfx) window.Sfx.play(name); } catch (e) { /* audio off */ } };
    // face: null in a cast entry means no portrait (an empty seat, a bot); they get a block with `avatar` text.
    const face = (id, mood, px = 96) => (window.Faces && cast[id] && cast[id].face !== null) ? window.Faces.url(cast[id].face || {}, mood || moods[id] || "neutral", px) : "";
    const nameOf = id => (cast[id] ? cast[id].name : id);
    const initials = s => String(s).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");
    function avatar(id, mood, px, size) {
      const src = face(id, mood, px);
      if (src) return h("img", { src, alt: "", width: size, height: size });
      return h("span", {
        class: "tm-group tm-av", "aria-hidden": "true",
        style: { width: size + "px", height: size + "px", fontSize: Math.max(11, Math.round(size * 0.34)) + "px" },
        text: (cast[id] && cast[id].avatar) || initials(nameOf(id)),
      });
    }

    const ck = cfg.clock === false ? null : Object.assign({
      startOfDay: 9 * 60, days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], msPerMinute: 500, speeds: [1, 2, 4],
    }, cfg.clock || {});

    /* ----- layout ----- */
    const el = {};
    const tabNames = Object.assign({ stage: "Desk", chat: "Chat", side: "Books" }, cfg.tabs);
    el.clock = h("b");
    el.mute = h("button", { type: "button", class: "tm-mute", title: "Sound (M)", onclick: () => toggleMute() });
    const speedBtns = [];
    let speedBox = null;
    if (ck) {
      speedBox = h("span", { class: "tm-speed", role: "group", "aria-label": "Clock speed" });
      const pb = h("button", { type: "button", "aria-pressed": "false", title: "Pause (Space)", onclick: () => togglePause() }, "Pause");
      speedBox.append(pb);
      speedBtns.push({ b: pb, v: 0 });
      for (const v of ck.speeds) {
        const b = h("button", { type: "button", "aria-pressed": "false", title: `Clock at ${v}×`, onclick: () => { setSpeed(v); if (userPaused) togglePause(false); } }, `${v}×`);
        speedBox.append(b);
        speedBtns.push({ b, v });
      }
    }
    el.scene = h("span", { class: "tm-scene" });
    // How to play: replays the game's tutorial (shown once G.tutorial has steps); while a tour runs it skips it.
    // It sits in the header, and on phones at the end of the Desk / Chat / Books bar, where the header is full.
    const helpKey = () => (tour ? tour.stop() : runTour(true));
    el.helpTxt = h("span", { class: "tm-help__t", text: "How to play" });
    el.help = h("button", { type: "button", class: "tm-help", hidden: true, title: "How to play (?)", "aria-label": "How to play", onclick: helpKey },
      h("span", { class: "tm-help__q", "aria-hidden": "true", text: "?" }), el.helpTxt);
    el.helpTab = h("button", { type: "button", class: "tm-tabhelp", hidden: true, title: "How to play", "aria-label": "How to play", onclick: helpKey },
      h("span", { class: "tm-help__q", "aria-hidden": "true", text: "?" }));
    el.top = h("header", { class: "tm-top" },
      h("a", { class: "tm-back", href: cfg.back || "../" }, "‹ Games"),
      h("h1", { class: "tm-title", text: cfg.title }),
      el.scene,
      h("div", { class: "tm-clock" }, el.clock, speedBox, el.help, el.mute));

    el.tabs = h("nav", { class: "tm-tabs", role: "tablist", "aria-label": "Panels" });
    const tabBtns = {};
    for (const k of ["stage", "chat", "side"]) {
      const n = h("span", { class: "tm-n", hidden: true });
      const b = h("button", { type: "button", role: "tab", "aria-selected": k === "stage" ? "true" : "false", onclick: () => setTab(k) }, tabNames[k], n);
      b._n = n;
      tabBtns[k] = b;
      el.tabs.append(b);
    }

    el.threads = h("div", { class: "tm-threads", role: "tablist", "aria-label": "Conversations" });
    el.convo = h("div", { class: "tm-convo", role: "log", "aria-live": "polite" });
    el.typing = h("p", { class: "tm-typing", "aria-hidden": "true" });
    el.replies = h("div", { class: "tm-replies" });
    el.chat = h("section", { class: "tm-chat", "aria-label": "Messages" }, el.threads, el.convo, el.typing, el.replies);

    el.flash = h("div", { class: "tm-flash", role: "alert", hidden: true });
    el.objective = h("p", { class: "tm-objective", hidden: true });
    el.stage = h("div", { class: "tm-main" });
    el.stageWrap = h("main", { class: "tm-stage" }, el.flash, el.objective, el.stage);
    el.side = h("aside", { class: "tm-side", "aria-label": tabNames.side });

    el.track = h("div", { class: "tm-ticker__track" });
    el.ticker = h("div", {
      class: "tm-ticker", role: "button", tabindex: "0", "aria-label": "News wire. Open the full list.",
      onclick: () => newsLog(), onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); newsLog(); } },
    }, h("span", { class: "tm-ticker__tag", text: cfg.wire || "News" }), h("div", { class: "tm-ticker__win" }, el.track));

    el.app = h("div", { class: "tm-app", "data-tab": "stage" }, el.top, el.tabs, el.helpTab, el.chat, el.stageWrap, el.side, el.ticker);
    el.toasts = h("div", { class: "tm-toasts", "aria-live": "polite" });
    document.body.append(el.app, el.toasts);

    function renderMute() { el.mute.textContent = window.Sfx && window.Sfx.muted ? "Sound off" : "Sound on"; }
    function toggleMute() { if (!window.Sfx) return; window.Sfx.setMuted(!window.Sfx.muted); renderMute(); }
    renderMute();

    let tab = "stage";
    function setTab(k) {
      tab = k;
      el.app.dataset.tab = k;
      for (const [n, b] of Object.entries(tabBtns)) b.setAttribute("aria-selected", n === k ? "true" : "false");
      if (k === "chat") {
        const t = threads.get(cur);
        if (t) { t.unread = 0; renderChip(t); }
        scrollConvo();
      }
      renderBadges();
    }
    const chatVisible = () => !mq.matches || tab === "chat";

    /* ----- time: one clock for the game; holds freeze it (memos, covers, hidden tab) ----- */
    let held = 0, userPaused = false, started = false, ended = false;
    let speedNow = ck ? ck.speeds[0] : 1;
    let gameMin = 0, whole = 0, activeMs = 0, clockText = "";
    let events = [], evN = 0;
    const tickers = [];
    let sleeps = [];

    function hold() { held++; let done = false; return () => { if (!done) { done = true; held--; } }; }
    const running = () => held === 0 && !document.hidden && !userPaused && !ended;

    function sleep(ms) { return new Promise(r => { sleeps.push({ until: activeMs + ms, r }); }); }
    function flushSleeps() {
      if (!sleeps.length) return;
      const due = sleeps.filter(s => s.until <= activeMs);
      if (!due.length) return;
      sleeps = sleeps.filter(s => s.until > activeMs);
      due.sort((a, b) => a.until - b.until).forEach(s => s.r());
    }

    function at(t, fn) {
      const ev = { t, fn, n: evN++ };
      let i = events.length;
      while (i > 0 && events[i - 1].t > t) i--;
      events.splice(i, 0, ev);
      return () => { const k = events.indexOf(ev); if (k >= 0) events.splice(k, 1); };
    }
    const after = (dm, fn) => at(whole + dm, fn);
    function every(dm, fn, first = dm) {
      let stopped = false, cancel = () => {};
      const loop = t => { if (stopped) return; fn(t); if (!stopped) cancel = at(whole + dm, loop); };
      cancel = at(whole + first, loop);
      return () => { stopped = true; cancel(); };
    }
    const wait = dm => new Promise(r => after(dm, r));
    function fireDue() {
      while (events.length && events[0].t <= whole && !ended) {
        const ev = events.shift();
        try { ev.fn(whole); } catch (e) { console.error(e); }
      }
    }
    // Events may call time.skip() while we are firing them; the inner advance then does the ticking,
    // and lastTick makes sure every minute is handed to the tick listeners exactly once.
    let lastTick = 0, advanceN = 0;
    function advance(ticks = true) {
      const w = Math.floor(gameMin);
      if (w <= whole) return;
      whole = w;
      const mark = ++advanceN;
      fireDue();
      if (mark !== advanceN) return;
      const dtm = whole - lastTick;
      lastTick = whole;
      if (ticks && dtm > 0) for (const f of tickers.slice()) { try { f(whole, dtm); } catch (e) { console.error(e); } }
      renderClock();
    }

    let last = performance.now();
    function frame(now) {
      const dt = Math.min(200, Math.max(0, now - last));
      last = now;
      if (running()) {
        activeMs += dt * fast;
        flushSleeps();
        if (ck && started) {
          gameMin += (dt * speedNow * fast) / ck.msPerMinute;
          advance();
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    function label(m = whole) {
      if (ck.format) return ck.format(m);
      const tot = ck.startOfDay + m;
      const d = Math.floor(tot / 1440), mm = ((tot % 1440) + 1440) % 1440;
      return `${ck.days[d] ?? "Day " + (d + 1)} ${pad(Math.floor(mm / 60))}:${pad(mm % 60)}`;
    }
    function short(m = whole) {
      const mm = (((ck.startOfDay + m) % 1440) + 1440) % 1440;
      return `${pad(Math.floor(mm / 60))}:${pad(mm % 60)}`;
    }
    // Game minute for day index d (0 = the first day) at "HH:MM".
    function clockOf(d, hhmm) { const [hh, mi] = String(hhmm).split(":").map(Number); return d * 1440 + hh * 60 + (mi || 0) - ck.startOfDay; }
    const stamp = () => (ck ? short() : (cfg.stamp ? cfg.stamp() : clockText));

    function renderClock() {
      el.clock.textContent = ck ? label() : clockText;
      el.clock.parentElement.classList.toggle("is-paused", userPaused);
      for (const { b, v } of speedBtns) b.setAttribute("aria-pressed", (v === 0 ? userPaused : (!userPaused && v === speedNow)) ? "true" : "false");
    }
    function togglePause(force) {
      if (!ck || !started || ended) return;
      userPaused = force == null ? !userPaused : !!force;
      renderClock();
    }
    function setSpeed(v) { speedNow = v; renderClock(); }

    const time = {
      start() { started = true; fireDue(); renderClock(); },
      stop() { started = false; },
      now: () => whole,
      exact: () => gameMin,
      label, short, m: clockOf, at, after, every, wait,
      onTick(fn) { tickers.push(fn); return () => { const i = tickers.indexOf(fn); if (i >= 0) tickers.splice(i, 1); }; },
      // Jump ahead (overnight). ticks:false skips the per-minute listeners but still fires scheduled events.
      skip(dm, o = {}) { gameMin = Math.floor(gameMin) + dm; advance(o.ticks !== false); },
      speed(v) { if (v != null) setSpeed(v); return speedNow; },
      // Real milliseconds per game minute at 1×: slow a tense act down, speed a quiet one up.
      rate(ms) { if (ck && ms > 0) ck.msPerMinute = ms; return ck ? ck.msPerMinute : null; },
      pause: () => togglePause(true),
      resume: () => togglePause(false),
      paused: () => userPaused,
    };
    function setClock(text) { clockText = text; renderClock(); }
    if (ck) renderClock(); else if (speedBox) speedBox.hidden = true;

    /* ----- chat ----- */
    const threads = new Map();
    let cur = null;

    function thread(id, o) {
      let t = threads.get(id);
      if (!t) {
        t = { id, title: nameOf(id), group: false, sub: "", avatar: "", msgs: [], unread: 0, ask: null, askChain: Promise.resolve(), queue: Promise.resolve(), typing: null };
        t.chip = h("button", { type: "button", class: "tm-thread", role: "tab", "aria-selected": "false", onclick: () => openThread(id, true) });
        threads.set(id, t);
        el.threads.append(t.chip);
      }
      if (o) for (const k of ["title", "group", "sub", "avatar"]) if (o[k] != null) t[k] = o[k];
      renderChip(t);
      if (!cur) openThread(id);
      return t;
    }
    function renderChip(t) {
      const av = t.group || !cast[t.id]
        ? h("span", { class: "tm-group", "aria-hidden": "true", text: t.avatar || initials(t.title) })
        : avatar(t.id, null, 64, 26);
      const kids = [av, h("span", { text: t.title })];
      if (t.ask) kids.push(h("span", { class: "tm-n is-ask", text: "Reply" }));
      else if (t.unread) kids.push(h("span", { class: "tm-n", text: String(t.unread) }));
      t.chip.replaceChildren(...kids);
      t.chip.classList.toggle("is-on", t.id === cur);
      t.chip.setAttribute("aria-selected", t.id === cur ? "true" : "false");
      t.chip.setAttribute("aria-label", t.title + (t.unread ? `, ${t.unread} new` : "") + (t.ask ? ", waiting for your reply" : ""));
    }
    function renderBadges() {
      let n = 0;
      for (const t of threads.values()) n += t.unread + (t.ask ? 1 : 0);
      const b = tabBtns.chat._n;
      b.textContent = String(n);
      b.hidden = !n || tab === "chat";
    }
    function openThread(id, byUser) {
      const t = threads.get(id);
      if (!t) return;
      const prev = threads.get(cur);
      cur = id;
      if (prev && prev !== t) renderChip(prev);
      if (chatVisible()) t.unread = 0;
      renderChip(t);
      el.convo.replaceChildren(convoHead(t), ...t.msgs.map(msgEl));
      renderReplies();
      renderTyping();
      renderBadges();
      scrollConvo();
      if (byUser && mq.matches && tab !== "chat") setTab("chat");
      t.chip.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    function convoHead(t) {
      const c = cast[t.id];
      const txt = t.group ? [t.title, t.sub].filter(Boolean).join(", ") : c ? [c.name, c.role, c.firm].filter(Boolean).join(", ") : [t.title, t.sub].filter(Boolean).join(", ");
      return h("p", { class: "tm-convo__head", text: txt });
    }
    function msgEl(m) {
      if (m.who === "sys") return h("div", { class: "tm-msg is-sys" }, h("p", { class: "tm-msg__txt", html: m.html }));
      if (m.who === "me") {
        return h("div", { class: "tm-msg is-me" },
          h("div", null, h("p", { class: "tm-msg__by" }, h("b", { text: me.name }), m.at ? " " + m.at : ""), h("p", { class: "tm-msg__txt", html: m.html })));
      }
      return h("div", { class: "tm-msg" },
        avatar(m.who, m.mood, 96, 38),
        h("div", null,
          h("p", { class: "tm-msg__by" }, h("b", { text: nameOf(m.who) }), m.at ? " " + m.at : ""),
          h("p", { class: "tm-msg__txt", html: m.html })));
    }
    const nearBottom = () => el.convo.scrollHeight - el.convo.scrollTop - el.convo.clientHeight < 90;
    function scrollConvo() { el.convo.scrollTop = el.convo.scrollHeight; }

    let lastPing = 0;
    function post(t, m, o = {}) {
      m.at = m.at ?? stamp();
      t.msgs.push(m);
      if (t.msgs.length > 400) t.msgs.shift();
      const seen = t.id === cur && chatVisible();
      if (t.id === cur) {
        const near = nearBottom();
        el.convo.append(msgEl(m));
        if (near || m.who === "me") scrollConvo();
      }
      const fromCast = m.who !== "me" && m.who !== "sys";
      if (!seen && fromCast) { t.unread++; renderChip(t); renderBadges(); }
      if (fromCast && !o.quiet) {
        const now = performance.now();
        if (now - lastPing > 350) { sfx("ping"); lastPing = now; }
        if (!seen && (!t.group || o.notify)) {
          const snip = m.text.length > 72 ? m.text.slice(0, 70) + "…" : m.text;
          toast(`${nameOf(m.who)}: ${snip}`, { onclick: () => openThread(t.id, true) });
        }
      }
    }
    function typingMs(text) { return clamp(380 + String(text).length * 16, 450, 2200) / Math.sqrt(ck ? speedNow : 1); }
    function renderTyping() {
      const t = threads.get(cur);
      el.typing.textContent = t && t.typing ? `${nameOf(t.typing)} is typing…` : "";
    }

    // say(who, text, {thread, mood, delay, html, quiet, notify}) -> Promise once posted
    function say(who, text, o = {}) {
      const t = thread(o.thread || who);
      const job = t.queue.then(async () => {
        if (ended) return;
        const d = o.delay != null ? o.delay : typingMs(text);
        if (d > 0) {
          t.typing = who;
          if (t.id === cur) renderTyping();
          await sleep(d);
          t.typing = null;
          if (t.id === cur) renderTyping();
        }
        if (ended) return;
        if (o.mood) mood(who, o.mood);
        post(t, { who, html: o.html ? text : rich(text), text: o.html ? strip(text) : String(text), mood: moods[who] }, o);
      });
      t.queue = job.catch(() => {});
      return job;
    }
    function meSay(text, o = {}) {
      const t = thread(o.thread || cur);
      post(t, { who: "me", html: rich(text), text: String(text) });
      sfx("send");
    }
    function sys(text, o = {}) {
      const t = thread(o.thread || cur);
      post(t, { who: "sys", html: o.html ? text : rich(text), text: String(text) }, { quiet: true });
    }

    // ask(who, text, choices, {thread, mood, timeout (game minutes), timeoutMs, fallback, timeoutText, pause})
    // choices: strings or {id, label, reply (what you say; false for nothing), disabled}. Resolves with the id.
    async function ask(who, text, choices, o = {}) {
      const tid = o.thread || who;
      const t = thread(tid);
      const prev = t.askChain;
      let release;
      t.askChain = new Promise(r => { release = r; });
      await prev;
      if (text) await say(who, text, Object.assign({}, o, { thread: tid }));
      if (ended) return new Promise(() => {});
      const opts = choices.map((c, i) => (typeof c === "string" ? { id: i, label: c } : Object.assign({}, c, { id: c.id ?? i })));
      const result = await new Promise(resolve => {
        const a = { who, opts, resolve, o, cancelT: null, releaseHold: o.pause ? hold() : null };
        t.ask = a;
        if (o.timeout != null && ck) a.cancelT = after(o.timeout, () => timeoutAsk(t, a));
        else if (o.timeoutMs != null) sleep(o.timeoutMs).then(() => timeoutAsk(t, a));
        renderChip(t);
        renderBadges();
        if (t.id === cur) renderReplies();
        if (t.id !== cur || !chatVisible()) toast(`${nameOf(who)} is waiting for an answer`, { kind: "ask", onclick: () => openThread(tid, true) });
      });
      release();
      return result;
    }
    function finishAsk(t, a) {
      t.ask = null;
      if (a.cancelT) a.cancelT();
      if (a.releaseHold) a.releaseHold();
      renderChip(t);
      renderBadges();
      if (t.id === cur) renderReplies();
    }
    function pickAsk(t, i) {
      const a = t.ask;
      if (!a) return;
      const op = a.opts[i];
      if (!op || op.disabled) return;
      finishAsk(t, a);
      if (op.reply !== false) meSay(op.reply ?? op.label, { thread: t.id });
      else sfx("key");
      a.resolve(op.id);
    }
    function timeoutAsk(t, a) {
      if (t.ask !== a) return;
      finishAsk(t, a);
      if (a.o.timeoutText !== false) sys(a.o.timeoutText || "No answer from you.", { thread: t.id });
      a.resolve(a.o.fallback === undefined ? null : a.o.fallback);
    }
    function cancelAsk(tid, value = null) {
      const t = threads.get(tid);
      if (!t || !t.ask) return;
      const a = t.ask;
      finishAsk(t, a);
      a.resolve(value);
    }
    function renderReplies() {
      const t = threads.get(cur);
      if (!t || !t.ask) { el.replies.replaceChildren(); return; }
      el.replies.replaceChildren(...t.ask.opts.map((op, i) => h("button", {
        type: "button", class: "tm-reply", disabled: op.disabled ? true : null, onclick: () => pickAsk(t, i),
      }, h("kbd", { text: String(i + 1) }), h("span", { text: op.label }))));
    }

    function mood(id, m) {
      if (!m) return moods[id];
      moods[id] = m;
      const t = threads.get(id);
      if (t) renderChip(t);
      return m;
    }

    /* ----- news tape and flashes ----- */
    const newsItems = [];
    let flashN = 0;
    function news(text, o = {}) {
      const item = { text, at: o.at || stamp(), flash: !!o.flash };
      newsItems.push(item);
      const items = newsItems.slice(-7).reverse();
      el.track.replaceChildren(...items.map(it => h("span", { class: "tm-ticker__item" + (it.flash ? " is-flash" : "") }, h("time", { text: it.at }), it.text)));
      const chars = items.reduce((s, it) => s + it.text.length + 10, 0);
      el.track.style.setProperty("--tape-s", Math.max(16, chars * 0.17).toFixed(1) + "s");
      el.track.style.animation = "none";
      void el.track.offsetWidth;
      el.track.style.animation = "";
      if (o.flash) {
        sfx("flash");
        const id = ++flashN;
        el.flash.replaceChildren(...[h("span", { text }), o.sub ? h("small", { text: o.sub }) : null].filter(Boolean));
        el.flash.hidden = false;
        sleep(o.ms || 7000).then(() => { if (flashN === id) el.flash.hidden = true; });
        if (mq.matches && tab !== "stage") toast(text, { kind: "bad" });
      }
      return item;
    }

    function toast(text, o = {}) {
      const t = h("div", {
        class: "tm-toast" + (o.kind ? " is-" + o.kind : "") + (o.onclick ? " is-link" : ""),
        role: o.onclick ? "button" : null, tabindex: o.onclick ? "0" : null, text,
      });
      if (o.onclick) {
        const go = () => { o.onclick(); t.remove(); };
        t.addEventListener("click", go);
        t.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
      }
      el.toasts.append(t);
      while (el.toasts.children.length > 3) el.toasts.firstChild.remove();
      setTimeout(() => t.remove(), o.ms || 4200);
      return t;
    }

    function objective(html) { el.objective.innerHTML = html || ""; el.objective.hidden = !html; }
    function scene(text) { el.scene.textContent = text || ""; }

    /* ----- memos, interludes and covers (one at a time, queued) ----- */
    let modal = null;
    let modalChain = Promise.resolve();
    function queueModal(fn) {
      const p = modalChain.then(() => (ended ? new Promise(() => {}) : fn()));
      modalChain = p.catch(() => {});
      return p;
    }

    // decide({from, mood, meta, title, body (html string or node), options: [{id, label, detail, disabled}], closable, wide})
    function decide(o) { return queueModal(() => showMemo(o)); }
    function memo(o) { return decide(Object.assign({}, o, { options: [{ id: "ok", label: o.ok || "Continue" }] })); }

    function showMemo(o) {
      return new Promise(resolve => {
        const release = hold();
        const opts = (o.options && o.options.length ? o.options : [{ label: "Continue" }])
          .map((op, i) => (typeof op === "string" ? { id: i, label: op } : Object.assign({}, op, { id: op.id ?? i })));
        const c = o.from ? cast[o.from] : null;
        const tid = "tm-m" + (++uid);
        const meta = [];
        if (c) meta.push(h("b", { text: c.name }), [c.role, c.firm].filter(Boolean).length ? ", " + [c.role, c.firm].filter(Boolean).join(", ") : "");
        if (o.meta) meta.push(meta.length ? h("br") : null, o.meta);
        const head = h("div", { class: "tm-memo__head" + (c ? "" : " is-plain") },
          c ? avatar(o.from, o.mood, 128, 64) : null,
          h("div", null,
            meta.length ? h("p", { class: "tm-memo__meta" }, meta) : null,
            h("h2", { class: "tm-memo__title", id: tid, text: o.title || "" })));
        const body = o.body == null ? null : h("div", { class: "tm-memo__body" }, typeof o.body === "string" ? h("div", { html: o.body }) : o.body);
        const prevFocus = document.activeElement;
        let m = null;
        const close = val => {
          if (modal !== m) return;
          modal = null;
          wrap.remove();
          release();
          try { if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true }); } catch (e) { /* gone */ }
          resolve(val);
        };
        const pick = i => { const op = opts[i]; if (!op || op.disabled) return; sfx(op.sfx || "key"); close(op.id); };
        const btns = opts.map((op, i) => h("button", { type: "button", class: "tm-opt", disabled: op.disabled ? true : null, onclick: () => pick(i) },
          h("kbd", { text: String(i + 1) }),
          h("div", null, h("b", { text: op.label }), op.detail ? h("span", { html: op.detail }) : null)));
        const wrap = h("div", { class: "tm-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": tid },
          h("div", { class: "tm-memo" + (o.wide ? " is-wide" : "") }, head, body, h("div", { class: "tm-opts" }, btns)));
        m = { pick, esc: o.closable ? () => close(o.closeValue ?? null) : null };
        if (o.closable) wrap.addEventListener("click", e => { if (e.target === wrap) close(o.closeValue ?? null); });
        modal = m;
        document.body.append(wrap);
        if (o.sfx !== false) sfx(o.sfx || "bell");
        const first = btns.find(b => !b.disabled);
        if (first) first.focus({ preventScroll: true });
      });
    }

    function newsLog() {
      if (modal || !newsItems.length) return;
      const list = h("ol", { class: "tm-log" }, newsItems.slice().reverse().map(it =>
        h("li", { class: it.flash ? "is-flash" : null }, h("time", { text: it.at }), h("span", { text: it.text }))));
      decide({ title: cfg.wireTitle || "News wire", meta: `${newsItems.length} headlines, newest first`, body: list, options: [{ label: "Back to the desk" }], closable: true, sfx: false });
    }

    // A full-screen card between acts: interlude({kicker, title, body (html), ok})
    function interlude(o) {
      return queueModal(() => new Promise(resolve => {
        const release = hold();
        const btn = h("button", { type: "button", class: "tm-key tm-key--go", onclick: () => go() }, o.ok || "Continue");
        const cov = h("div", { class: "tm-cover tm-cover--card", role: "dialog", "aria-modal": "true", "aria-label": o.title },
          h("div", { class: "tm-cover__in" },
            o.kicker ? h("p", { class: "tm-kicker", text: o.kicker }) : null,
            h("h2", { class: "tm-card-title", text: o.title }),
            o.body ? h("div", { class: "tm-card-body", html: o.body }) : null,
            h("div", { class: "tm-start" }, btn)));
        let m = null;
        const go = () => { if (modal !== m) return; modal = null; sfx("key"); cov.remove(); release(); resolve(); };
        m = { pick: i => { if (i === 0) go(); }, esc: null };
        modal = m;
        document.body.append(cov);
        if (o.sfx) sfx(o.sfx);
        btn.focus({ preventScroll: true });
      }));
    }

    function foundLine() {
      const got = store.get("endings", []);
      const parts = [];
      const defs = cfg.endings || [];
      if (defs.length) {
        const n = defs.filter(e => got.includes(e.id)).length;
        parts.push(h("span", null, h("b", { text: `${n} of ${defs.length}` }), " endings found"));
      }
      const best = store.get("best", null);
      if (best != null && cfg.score) parts.push(h("span", null, `. ${cfg.score.label}, your best: `, h("b", { text: cfg.score.fmt ? cfg.score.fmt(best) : String(best) })));
      return parts.length ? h("p", { class: "tm-found" }, parts) : null;
    }

    // The cold open: title, logline, the cast, how to play. Resolves on Start.
    function intro() {
      return queueModal(() => new Promise(resolve => {
        const release = hold();
        const order = cfg.castOrder || Object.keys(cast).filter(id => !cast[id].extra);
        const cards = order.map(id => {
          const c = cast[id];
          return h("div", { class: "tm-card" },
            avatar(id, c.introMood || moods[id], 160, 72),
            h("div", null, h("b", { text: c.name }), h("span", { text: [c.role, c.firm].filter(Boolean).join(", ") }), c.bio ? h("p", { text: c.bio }) : null));
        });
        const startBtn = h("button", { type: "button", class: "tm-key tm-key--go", onclick: () => go() }, cfg.startLabel || "Start");
        const cov = h("div", { class: "tm-cover", role: "dialog", "aria-modal": "true", "aria-label": cfg.title },
          h("div", { class: "tm-cover__in" },
            h("p", { class: "tm-kicker" }, h("a", { class: "tm-back", href: cfg.back || "../" }, "‹ Games")),
            cfg.kicker ? h("p", { class: "tm-kicker", text: cfg.kicker }) : null,
            h("h1", null, cfg.title, h("span", { class: "tm-caret", "aria-hidden": "true" })),
            cfg.logline ? h("p", { class: "tm-logline", html: cfg.logline }) : null,
            cards.length ? h("div", { class: "tm-cast" }, cards) : null,
            cfg.how && cfg.how.length ? h("ul", { class: "tm-how" }, cfg.how.map(x => h("li", { html: x }))) : null,
            h("div", { class: "tm-start" }, startBtn, foundLine())));
        let m = null;
        const go = () => {
          if (modal !== m) return;
          modal = null;
          try { if (window.Sfx) window.Sfx.unlock(); } catch (e) { /* audio off */ }
          sfx("key");
          cov.remove();
          release();
          resolve();
        };
        m = { pick: i => { if (i === 0) go(); }, esc: null };
        modal = m;
        document.body.append(cov);
        startBtn.focus({ preventScroll: true });
        if (qs.has("skip")) go();
      }));
    }

    // end({ending, title, verdict, stats: [{label, value}], score, tone: "good"|"bad", extra (node),
    //      sections: [{title, html}], links: [{href, label}], delay (ms)})
    function end(o = {}) {
      if (ended) return;
      ended = true;
      if (tour) tour.stop();
      for (const t of threads.values()) {
        if (t.ask) { const a = t.ask; t.ask = null; if (a.cancelT) a.cancelT(); renderChip(t); }
        t.typing = null;
      }
      el.replies.replaceChildren();
      renderTyping();
      renderBadges();
      if (modal) { document.querySelectorAll(".tm-modal").forEach(n => n.remove()); modal = null; }
      const got = store.get("endings", []);
      const isNew = !!(o.ending && !got.includes(o.ending));
      if (isNew) { got.push(o.ending); store.set("endings", got); }
      let newBest = false;
      if (o.score != null && cfg.score) {
        const best = store.get("best", null);
        const lower = cfg.score.better === "lower";
        if (best == null || (lower ? o.score < best : o.score > best)) { store.set("best", o.score); newBest = best != null; }
      }
      const show = () => {
        sfx(o.tone === "good" ? "win" : "lose");
        const defs = cfg.endings || [];
        let endBlock = null;
        if (defs.length) {
          const missing = defs.filter(e => !got.includes(e.id));
          const hinted = missing.filter(e => e.hint);
          const hint = hinted.length ? hinted[Math.floor(Math.random() * hinted.length)] : null;
          endBlock = [
            h("h3", { text: `Endings: ${defs.length - missing.length} of ${defs.length} found` }),
            h("ul", { class: "tm-endings" }, defs.map(e => h("li", { class: got.includes(e.id) ? "is-got" : null, text: got.includes(e.id) ? e.title : "Not found" }))),
            hint ? h("p", { class: "tm-hint", text: "One you haven't found: " + hint.hint }) : null,
          ];
        }
        const again = h("button", { type: "button", class: "tm-key tm-key--go", onclick: () => location.assign(location.pathname) }, "Play again");
        const back = h("a", { class: "tm-key tm-key--dark", href: cfg.back || "../" }, "All games");
        const links = (o.links || []).map(l => h("a", { class: "tm-key tm-key--dark", href: l.href }, l.label));
        const slip = h("article", { class: "tm-slip" },
          h("p", { class: "tm-slip__k", text: [o.kicker || "Post-mortem", isNew ? "new ending" : "", newBest ? "new best" : ""].filter(Boolean).join(", ") }),
          h("h2", { text: o.title || "The end" }),
          o.verdict ? h("p", { class: "tm-verdict", html: o.verdict }) : null,
          o.stats && o.stats.length ? h("div", { class: "tm-score" }, o.stats.map(s => h("div", null, h("span", { text: s.label }), h("b", { text: s.value })))) : null,
          o.extra || null,
          (o.sections || []).map(s => [h("h3", { text: s.title }), h("div", { html: s.html })]),
          endBlock,
          h("div", { class: "tm-keys" }, again, back, links));
        const cov = h("div", { class: "tm-cover", role: "dialog", "aria-modal": "true", "aria-label": o.title || "The end" },
          h("div", { class: "tm-cover__in" },
            h("p", { class: "tm-kicker" }, h("a", { class: "tm-back", href: cfg.back || "../" }, "‹ Games")),
            h("p", { class: "tm-kicker", text: cfg.title }),
            slip));
        document.body.append(cov);
        again.focus({ preventScroll: true });
      };
      if (o.delay) setTimeout(show, o.delay); else show();
    }

    /* ----- the tutorial: coach marks on the real controls ----- */
    // G.tutorial(steps) registers a short tour. It runs by itself on a player's first visit (remembered in
    // localStorage; ?tour=1 forces it, ?tour=0 and ?skip=1 leave it out) and the "How to play" key or the ? key
    // replays it. A step is a few words on one control:
    //   { el: css selector | () => element, text, phone: "text on phones", act: true, click: "css selector of the
    //     buttons inside el that make the move" (default: any button), area: () => [elements the player may also
    //     use during the step], until: () => bool, wait: ms, ok: "Got it", at: ["right", "below", ...] (where the
    //     tip may go), keep: () => [elements to leave readable] }
    //   { reply: true, text, phone }   the replies to whichever chat question is open; it leads the player to that
    //                                  chat. {who} in the text is the asker's first name.
    // act: true waits for the player to use the control (a real move), with no Next button on the first run.
    // A step whose control isn't on screen yet waits for it while the game runs (up to `wait` ms of play, 30 s by
    // default, then it is dropped); a step on screen holds the clock. On phones the tour switches to the right
    // tab, or, for an act step, points at the tab first. A last step on the How to play key is added.
    let tourSteps = null, tour = null;
    const HAND = '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M5 2.5 18.6 12.7l-6.1 1 3.8 7-3 1.6-3.8-7.1L5 19.4z"/></svg>';
    const onScreen = n => { if (!n || !n.isConnected) return false; const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const panelOf = n => (el.chat.contains(n) ? "chat" : el.side.contains(n) ? "side" : el.stageWrap.contains(n) ? "stage" : null);
    const FOCUSABLE = "button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])";
    const focusIn = n => (n ? [n, ...n.querySelectorAll(FOCUSABLE)].filter(x => x.matches(FOCUSABLE) && onScreen(x)) : []);

    function tutorial(steps) {
      tourSteps = (steps || []).filter(Boolean);
      el.help.hidden = el.helpTab.hidden = !tourSteps.length;
      el.app.classList.toggle("has-help", tourSteps.length > 0);
      const q = qs.get("tour");
      if (!tourSteps.length || q === "0" || (q !== "1" && (qs.has("skip") || store.get("tour", false)))) return Promise.resolve(false);
      store.set("tour", true);
      return runTour(false);
    }

    function runTour(replay) {
      if (!tourSteps || !tourSteps.length || tour || ended) return Promise.resolve(false);
      const steps = tourSteps.concat([{ el: () => (mq.matches ? el.helpTab : el.help), text: "Lost? Press *?* or this key to see this again.", phone: "Lost? Tap *?* to see this again.", ok: "Play", last: true }]);
      return new Promise(resolve => {
        let i = 0, shown = null, release = null, waitFrom = activeMs, raf = 0, clicked = false, shownAt = 0;
        const prevFocus = document.activeElement;
        const ui = {
          txt: h("p", { class: "tm-tour__txt", "aria-live": "polite" }),
          n: h("span", { class: "tm-tour__n" }),
          skip: h("button", { type: "button", class: "tm-tour__skip", onclick: () => stop() }, "Skip tutorial"),
          next: h("button", { type: "button", class: "tm-tour__next", onclick: () => advance() }, "Next"),
          ring: h("div", { class: "tm-tour__ring" }),
          hand: h("div", { class: "tm-tour__hand", html: HAND }),
          // The shade dims the screen except the control and what the player must read (holes in an SVG mask);
          // transparent blocks around the control catch stray clicks.
          shade: h("div", { class: "tm-tour__shade", "aria-hidden": "true", html: '<svg width="100%" height="100%"><defs><mask id="tm-tour-mask"><rect width="100%" height="100%" fill="#fff"/><g></g></mask></defs><rect width="100%" height="100%" mask="url(#tm-tour-mask)"/></svg>' }),
          blk: [0, 1, 2, 3, 4].map(() => h("div", { class: "tm-tour__blk", onclick: () => blocked() })),
        };
        ui.holes = ui.shade.querySelector("mask g");
        ui.tip = h("div", { class: "tm-tour__tip", role: "dialog", "aria-label": "Tutorial" }, ui.txt, h("div", { class: "tm-tour__bar" }, ui.n, ui.skip, ui.next));
        ui.root = h("div", { class: "tm-tour", hidden: true }, ui.shade, ui.blk, ui.ring, ui.hand, ui.tip);
        document.body.append(ui.root);
        const helpLabel = on => {
          for (const b of [el.help, el.helpTab]) {
            b.querySelector(".tm-help__q").textContent = on ? "×" : "?";
            b.setAttribute("aria-label", on ? "Skip the tutorial" : "How to play");
          }
          el.helpTxt.textContent = on ? "Skip tutorial" : "How to play";
          el.app.classList.toggle("is-touring", on);
        };
        helpLabel(true);

        // What step s points at now: { t: element, text, act, lead } (lead: a detour to the right chat or tab).
        function resolve(s) {
          let r = null, waiting = null;
          if (s.reply) {
            const c = threads.get(cur);
            let q = c && c.ask ? c : null;
            if (!q) for (const x of threads.values()) if (x.ask && !q) q = x;
            if (q) { const id = q.ask.who; waiting = cast[id] && cast[id].face !== null ? nameOf(id).split(" ")[0] : nameOf(id); }
            const line = String((mq.matches && s.phone) || s.text || "{who} needs an answer. Tap one, or press its number.").replace(/\{who\}/g, waiting || "Someone");
            if (q && q === c) r = { t: el.replies, text: line, act: true };
            else if (q) r = { t: q.chip, text: `*${waiting}* is waiting. Open the chat.`, act: true, lead: true };
          } else {
            const t = typeof s.el === "function" ? s.el() : document.querySelector(s.el);
            if (t) r = { t, text: typeof s.text === "function" ? s.text() : s.text, act: !!s.act, click: s.click || null, area: s.area || null };
          }
          if (r && mq.matches && s.phone && !s.reply) r.text = s.phone;
          if (r && !r.lead) {
            // Keep visible what the move is about: the question being answered, or the memo's text.
            const memoEl = r.t.closest && r.t.closest(".tm-memo");
            if (s.keep) r.keep = s.keep;
            else if (r.t === el.replies) r.keep = () => [...el.convo.querySelectorAll(".tm-msg")].slice(-1);
            else if (memoEl) r.keep = () => [memoEl.querySelector(".tm-memo__head"), memoEl.querySelector(".tm-memo__body")];
            r.at = s.at || (r.t === el.replies ? ["right", "top", "above", "left", "below", "bottom"] : memoEl ? ["below", "right", "left", "bottom", "top", "above"] : null);
          }
          if (r && mq.matches) {
            const p = panelOf(r.t);
            if (p && p !== tab) {
              if (r.act && !replay) r = { t: tabBtns[p], text: waiting ? `*${waiting}* is waiting. Open *${tabNames[p]}*.` : `Open the *${tabNames[p]}* tab.`, act: true, lead: true };
              else setTab(p);
            }
          }
          return r;
        }
        // A control is usable when it's on screen, not under a memo or card, and (for a move on the first run)
        // has an enabled button to press; a move never shows while it can't be made, or the held clock would stall.
        function usable(r) {
          if (!r || !onScreen(r.t)) return false;
          const over = [...document.querySelectorAll(".tm-modal, .tm-cover")].pop();
          if (over && !over.contains(r.t)) return false;
          if (!r.act || replay) return true;
          const sel = r.click || "button, a[href], [role=button], [role=tab]";
          return [r.t, ...r.t.querySelectorAll(sel)].some(x => x.matches(sel) && !x.disabled && onScreen(x));
        }
        function check() {
          if (!tour) return;
          if (ended) { stop(); return; }
          const s = steps[i];
          if (!s) { stop(true); return; }
          if (clicked) {
            clicked = false;
            if (shown && shown.lead) hide(); else if (shown) { advance(); return; }
          }
          const r = resolve(s);
          const ok = usable(r);
          if (shown) {
            if (ok && r.t === shown.t && r.text === shown.text) {
              if (s.until && s.until()) advance(); else place();
              return;
            }
            if (!ok && shown.act && !shown.lead) { advance(); return; }   // the move was made, or the moment passed
            if (ok) { show(r, s); return; }
            hide();
            return;
          }
          if (ok) { show(r, s); return; }
          const over = document.querySelector(".tm-modal, .tm-cover");
          if (replay && !r && !over) { advance(); return; }
          if (activeMs - waitFrom > (s.wait || 30000)) advance();
        }
        function advance() {
          hide();
          i++;
          waitFrom = activeMs;
          check();
        }
        function show(r, s) {
          const fresh = !shown || shown.t !== r.t;
          shown = r;
          if (!release) release = hold();
          if (s.last) helpLabel(false);
          ui.root.hidden = false;
          ui.root.classList.toggle("is-act", !!r.act);
          ui.txt.innerHTML = rich(r.text || "");
          ui.n.textContent = `${i + 1} of ${steps.length}`;
          ui.next.hidden = !!r.act && !replay;
          ui.next.textContent = s.ok || (s.last ? "Done" : "Next");
          ui.hand.hidden = !r.act;
          if (fresh) {
            shownAt = performance.now();
            try { r.t.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) { /* old browser */ }
          }
          place();
          if (fresh) {
            const f = r.act ? focusIn(r.t)[0] : null;
            (f || (ui.next.hidden ? ui.skip : ui.next)).focus({ preventScroll: true });
          }
          if (!raf) raf = requestAnimationFrame(loop);
        }
        function hide() {
          shown = null;
          ui.root.hidden = true;
          if (release) { release(); release = null; }
        }
        function loop() { raf = 0; if (shown) { place(); raf = requestAnimationFrame(loop); } }
        function box4(n, x, y, w, hh) { Object.assign(n.style, { left: x + "px", top: y + "px", width: Math.max(0, w) + "px", height: Math.max(0, hh) + "px" }); }
        // The ring and the gap in the shade go round the control and any `area` the step adds (controls the
        // player may use on the way, such as a quantity next to a Bid key); the hand points at the control.
        const areaOf = sh => (sh.area ? [].concat(sh.area()).filter(onScreen) : []);
        function place() {
          if (!shown) return;
          const tr = shown.t.getBoundingClientRect();
          const rs = [tr, ...areaOf(shown).map(n => n.getBoundingClientRect())];
          const r = { left: Math.min(...rs.map(q => q.left)), top: Math.min(...rs.map(q => q.top)), right: Math.max(...rs.map(q => q.right)), bottom: Math.max(...rs.map(q => q.bottom)) };
          const W = document.documentElement.clientWidth, H = window.innerHeight, pad = 5, gap = 12;
          const x0 = Math.max(3, r.left - pad), y0 = Math.max(3, r.top - pad), x1 = Math.min(W - 3, r.right + pad), y1 = Math.min(H - 3, r.bottom + pad);
          box4(ui.ring, x0, y0, x1 - x0, y1 - y0);
          const [top, bot, lef, rig, mid] = ui.blk;
          box4(top, 0, 0, W, y0); box4(bot, 0, y1, W, H - y1); box4(lef, 0, y0, x0, y1 - y0); box4(rig, x1, y0, W - x1, y1 - y0); box4(mid, x0, y0, x1 - x0, y1 - y0);
          mid.hidden = !!shown.act;
          // The tip goes next to the control, or pinned to the top or bottom of the screen, wherever it covers
          // neither the control nor what the player needs to read (the question being answered, a memo's text).
          const tw = ui.tip.offsetWidth, th = ui.tip.offsetHeight, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
          const keep = (shown.keep ? [].concat(shown.keep()) : []).filter(onScreen).map(n => n.getBoundingClientRect());
          const NSS = "http://www.w3.org/2000/svg";
          ui.holes.replaceChildren(...[[x0, y0, x1, y1], ...keep.map(k => [k.left - 3, k.top - 3, k.right + 3, k.bottom + 3])].map(([a, b, c, d]) => {
            const q = document.createElementNS(NSS, "rect");
            for (const [k, v] of [["x", a], ["y", b], ["width", Math.max(0, c - a)], ["height", Math.max(0, d - b)], ["rx", 3]]) q.setAttribute(k, String(v));
            return q;
          }));
          const hit = (a, b) => Math.max(0, Math.min(a.r, b.right) - Math.max(a.l, b.left)) * Math.max(0, Math.min(a.b, b.bottom) - Math.max(a.t, b.top));
          const hx = x => clamp(x, 8, Math.max(8, W - tw - 8)), vy = y => clamp(y, 8, Math.max(8, H - th - 8));
          const spots = {
            below: [hx(mx - tw / 2), y1 + gap], above: [hx(mx - tw / 2), y0 - gap - th],
            right: [x1 + gap, vy(my - th / 2)], left: [x0 - gap - tw, vy(my - th / 2)],
            bottom: [hx(mx - tw / 2), H - th - 8], top: [hx(mx - tw / 2), 8],
          };
          let best = null;
          for (const side of shown.at || ["below", "above", "right", "left", "bottom", "top"]) {
            const [x, y] = spots[side];
            if (x < 8 || y < 8 || x + tw > W - 8 || y + th > H - 8) continue;
            const a = { l: x, t: y, r: x + tw, b: y + th };
            if (hit(a, { left: x0, top: y0, right: x1, bottom: y1 }) > 0) continue;
            const cost = keep.reduce((s, k) => s + hit(a, k), 0);
            if (!best || cost < best.cost) best = { side, x, y, cost };
            if (!cost) break;
          }
          if (!best) best = { side: "over", x: hx(mx - tw / 2), y: vy(y1 - th - 10) };
          Object.assign(ui.tip.style, { left: best.x + "px", top: best.y + "px" });
          ui.tip.dataset.side = best.side;
          ui.tip.style.setProperty("--cx", clamp(mx - best.x, 18, tw - 18) + "px");
          ui.tip.style.setProperty("--cy", clamp(my - best.y, 18, th - 18) + "px");
          if (shown.act) Object.assign(ui.hand.style, { left: (tr.left + Math.min(tr.width / 2, 44) - 6) + "px", top: (tr.top + Math.min(tr.height / 2, 22) - 3) + "px" });
        }
        function blocked() {
          if (!shown || performance.now() - shownAt < 450) return;
          if (!shown.act) { advance(); return; }      // a tap anywhere moves an info step on
          ui.tip.classList.remove("is-nudge");
          void ui.tip.offsetWidth;
          ui.tip.classList.add("is-nudge");
        }
        const onClick = e => {
          if (!shown || !shown.act) return;
          const c = e.target && e.target.closest && e.target.closest(shown.click || "button, a, [role=button], [role=tab]");
          if (c && shown.t.contains(c)) { clicked = true; setTimeout(check, 0); }
        };
        document.addEventListener("click", onClick, true);
        const onResize = () => { if (shown) place(); };
        window.addEventListener("resize", onResize);
        const tmr = setInterval(check, 120);

        function stop(done) {
          if (!tour) return;
          tour = null;
          clearInterval(tmr);
          if (raf) cancelAnimationFrame(raf);
          document.removeEventListener("click", onClick, true);
          window.removeEventListener("resize", onResize);
          hide();
          ui.root.remove();
          helpLabel(false);
          try { if (prevFocus && prevFocus.isConnected && prevFocus.focus && !document.querySelector(".tm-modal, .tm-cover")) prevFocus.focus({ preventScroll: true }); } catch (e) { /* gone */ }
          resolve(!!done);
        }
        // Keys while a step is on screen: Escape skips, Tab stays inside the step, number keys only make an act step's move.
        function key(e) {
          if (!shown) return false;
          if (e.key === "Escape") { e.preventDefault(); stop(); return true; }
          if (e.key === "Tab") {
            const own = shown.act ? [shown.t, ...areaOf(shown)].flatMap(focusIn) : [];
            const list = [...own.sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1)), ui.skip, ...(ui.next.hidden ? [] : [ui.next])];
            const k = list.indexOf(document.activeElement);
            const nx = list[(k + (e.shiftKey ? -1 : 1) + list.length) % list.length] || ui.skip;
            e.preventDefault();
            nx.focus();
            return true;
          }
          if (!shown.act && /^[1-9]$/.test(e.key)) { e.preventDefault(); return true; }
          return false;
        }
        tour = { stop, key, get shown() { return !!shown; } };
        check();
      });
    }

    /* ----- keys: 1-9 answer the open memo or the visible chat question, Space pauses, M mutes, ? replays the tutorial ----- */
    document.addEventListener("keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const tag = (e.target && e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || (e.target && e.target.isContentEditable)) return;
      if (tour && tour.key(e)) return;
      if (modal) {
        if (/^[1-9]$/.test(e.key)) { e.preventDefault(); modal.pick(Number(e.key) - 1); }
        else if (e.key === "Escape" && modal.esc) { e.preventDefault(); modal.esc(); }
        return;
      }
      if (ended) return;
      if ((e.key === "?" || e.key === "h" || e.key === "H") && tourSteps && tourSteps.length && !tour) { e.preventDefault(); runTour(true); return; }
      if (/^[1-9]$/.test(e.key)) {
        const t = threads.get(cur);
        if (t && t.ask && chatVisible()) { e.preventDefault(); pickAsk(t, Number(e.key) - 1); }
        return;
      }
      if (e.key === " " && ck && started && tag !== "button" && tag !== "a") { e.preventDefault(); togglePause(); return; }
      if (e.key === "m" || e.key === "M") toggleMute();
    });
    mq.addEventListener("change", () => { renderBadges(); });

    const G = {
      cfg, seed, rand, store, cast, me, el, sfx, face, mood, scene, objective, setClock, setTab,
      intro, interlude, decide, memo, news, toast, end, hold, sleep, time, tutorial,
      get touring() { return !!tour; },
      // open(id, true) also brings the chat panel forward on phones (use it when the player started the talk)
      chat: { thread, open: (id, focus) => openThread(id, !!focus), say, me: meSay, sys, ask, cancelAsk, current: () => cur },
      get ended() { return ended; },
      get started() { return started; },
      // Test hook: run the clock forward by ms of real time, even in a hidden tab (holds still apply).
      _tick(ms) {
        if (held !== 0 || userPaused || ended) return false;
        activeMs += ms;
        flushSleeps();
        if (ck && started) { gameMin += (ms * speedNow) / ck.msPerMinute; advance(); }
        return true;
      },
    };
    window.__game = G;
    return G;
  }

  window.Term = { game, h, money, pct, num, clamp, esc, rng, box, meter, kv, spark };
})();

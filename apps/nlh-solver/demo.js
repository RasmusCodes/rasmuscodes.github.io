// Push/fold chart explorer. Every number is read from data.js (my NLH solver's own replies, packed by
// demo-src/nlh-solver/build_data.py) or is plain arithmetic on them: EV differences and combo counts.
(() => {
  "use strict";
  const { $ } = Kit;
  const D = window.DEMO_DATA;
  const NAMES = D.classes; // index = row * 13 + column, aces first; suited above the diagonal, offsuit below

  // ---- unpacking (see build_data.py): strategy tokens "0", "1" or "~xy"; EVs as two digits of centi-bb + 2048
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const IDX = Object.create(null);
  for (let i = 0; i < 64; i++) IDX[B64[i]] = i;
  const two = (s, i) => IDX[s[i]] * 64 + IDX[s[i + 1]];
  const combos = (i) => { const r = Math.floor(i / 13), c = i % 13; return r === c ? 6 : r < c ? 4 : 12; };

  const solveOf = (n, stack) => D.solves[`${n}-${stack}`];
  const cache = new Map();
  const decision = (n, stack, seat, facing) => {
    const key = `${n}-${stack}:${seat}:${facing}`;
    if (cache.has(key)) return cache.get(key);
    const solve = solveOf(n, stack);
    const row = solve ? solve.d.find((x) => x[0] === seat && x[1] === facing) : null;
    let out = null;
    if (row) {
      const s = row[6], e = row[7], strat = [], ev = [];
      for (let i = 0; i < s.length;) {
        if (s[i] === "0") { strat.push(0); i += 1; }
        else if (s[i] === "1") { strat.push(1); i += 1; }
        else { strat.push(two(s, i + 1) / 1000); i += 3; }
      }
      for (let i = 0; i < e.length; i += 2) ev.push(e[i] === "_" && e[i + 1] === "_" ? null : (two(e, i) - 2048) / 100);
      out = { reach: row[2], freq: row[3], foldEv: row[4], price: row[5], strat, ev, solve };
    }
    cache.set(key, out);
    return out;
  };
  const positions = (n) => solveOf(n, D.stacks[0]).players.map((p) => p[0]);
  // Preflop order: UTG ... CO, then BTN, SB, BB (seats 0, 1, 2). Heads-up the button acts first.
  const actOrder = (n) => (n === 2 ? [0, 1] : [...Array.from({ length: n - 3 }, (_, k) => k + 3), 0, 1, 2]);
  const spotsFor = (n, seat) => {
    const order = actOrder(n), earlier = order.slice(0, order.indexOf(seat));
    const d = solveOf(n, D.stacks[0]).d;
    return [-1, ...earlier].filter((f) => d.some((x) => x[0] === seat && x[1] === f));
  };

  // ---- formatting
  const pct = (v, d = 1) => (v * 100).toFixed(d) + "%";
  const share = (p) => (p <= 0 ? "0%" : p >= 1 ? "100%" : p < 0.01 ? "under 1%" : p > 0.99 ? "over 99%" : Math.round(p * 100) + "%");
  const shareShort = (p) => (p <= 0 ? "0%" : p >= 1 ? "100%" : p < 0.01 ? "<1%" : p > 0.99 ? ">99%" : Math.round(p * 100) + "%");
  const bb = (v, d = 2) => {
    const r = Number(v.toFixed(d));
    return (r > 0 ? "+" : r < 0 ? "−" : "") + Math.abs(r).toFixed(d) + " bb";
  };
  const sig = (v) => String(Number(v.toPrecision(2)));
  const list = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]);
  const ink = (p) => (p >= 0.5 ? "is-most" : p >= 0.05 ? "is-some" : ""); // text colour that stays readable on the shade
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---- state
  const st = { n: 6, si: Math.max(0, D.stacks.indexOf(10)), seat: 0, facing: -1, pinned: NAMES.indexOf("A2o"), hover: null };
  const current = () => decision(st.n, D.stacks[st.si], st.seat, st.facing);

  // ---- controls
  const tables = $("#tables"), seats = $("#seats"), spots = $("#spots"), slider = $("#stack"), out = $("#stack-out");
  const keyHtml = (attr, text, on, label) =>
    `<button type="button" class="g-key g-key--sm${on ? "" : " g-key--dark"}" ${attr} aria-pressed="${on}"${label ? ` aria-label="${esc(label)}"` : ""}>${esc(text)}</button>`;
  const press = (box, isOn) => {
    for (const b of box.querySelectorAll("button")) {
      const on = isOn(b);
      b.classList.toggle("g-key--dark", !on);
      b.setAttribute("aria-pressed", String(on));
    }
  };
  tables.innerHTML = D.tables.map((n) => keyHtml(`data-n="${n}"`, String(n), n === st.n, n === 2 ? "2 players, heads-up" : `${n} players`)).join("");
  slider.max = String(D.stacks.length - 1);
  slider.value = String(st.si);
  $("#ticks").innerHTML = D.stacks.map((s, k) =>
    `<span style="left: calc(8px + (100% - 16px) * ${k / (D.stacks.length - 1)})">${s}</span>`).join("");

  const buildSeats = () => {
    const pos = positions(st.n);
    seats.innerHTML = actOrder(st.n).map((s) => keyHtml(`data-seat="${s}"`, pos[s], s === st.seat,
      st.n === 2 && s === 0 ? "BTN, the small blind" : "")).join("");
  };
  const buildSpots = () => {
    const pos = positions(st.n);
    spots.innerHTML = spotsFor(st.n, st.seat).map((f) => f < 0
      ? keyHtml('data-f="-1"', "First in", f === st.facing, "First in: everyone before folds")
      : keyHtml(`data-f="${f}"`, `vs ${pos[f]}`, f === st.facing, `vs ${pos[f]}: facing an all-in from ${pos[f]}`)).join("");
  };
  const pickFacing = (opts, want) => (opts.includes(want) ? want : opts[0] === -1 ? -1 : opts[opts.length - 1]);

  tables.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || Number(b.dataset.n) === st.n) return;
    const oldPos = positions(st.n), n = Number(b.dataset.n), pos = positions(n);
    const seatName = oldPos[st.seat], faceName = st.facing >= 0 ? oldPos[st.facing] : null;
    st.n = n;
    st.seat = pos.includes(seatName) ? pos.indexOf(seatName) : 0;
    st.facing = pickFacing(spotsFor(n, st.seat), faceName === null ? -1 : pos.indexOf(faceName));
    press(tables, (x) => Number(x.dataset.n) === n);
    buildSeats();
    buildSpots();
    render();
  });
  seats.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || Number(b.dataset.seat) === st.seat) return;
    st.seat = Number(b.dataset.seat);
    st.facing = pickFacing(spotsFor(st.n, st.seat), st.facing);
    press(seats, (x) => Number(x.dataset.seat) === st.seat);
    buildSpots();
    render();
  });
  spots.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || Number(b.dataset.f) === st.facing) return;
    st.facing = Number(b.dataset.f);
    press(spots, (x) => Number(x.dataset.f) === st.facing);
    render();
  });
  slider.addEventListener("input", () => { st.si = Number(slider.value); render(); });

  // ---- chart
  const chart = $("#chart"), cells = [];
  for (let r = 0; r < 13; r++) {
    const row = document.createElement("div");
    row.className = "pf-row";
    row.setAttribute("role", "row");
    for (let c = 0; c < 13; c++) {
      const i = r * 13 + c, el = document.createElement("div");
      el.className = "pf-cell";
      el.setAttribute("role", "gridcell");
      el.tabIndex = i === st.pinned ? 0 : -1;
      el.dataset.i = String(i);
      el.innerHTML = `<i></i><span>${NAMES[i]}</span>`;
      row.appendChild(el);
      cells.push(el);
    }
    chart.appendChild(row);
  }
  const pin = (i, focus) => {
    if (i !== st.pinned) {
      cells[st.pinned].tabIndex = -1;
      cells[st.pinned].classList.remove("is-pinned");
      cells[st.pinned].setAttribute("aria-selected", "false");
      st.pinned = i;
    }
    cells[i].tabIndex = 0;
    cells[i].classList.add("is-pinned");
    cells[i].setAttribute("aria-selected", "true");
    if (focus && document.activeElement !== cells[i]) cells[i].focus();
    showHand(st.hover === null ? i : st.hover);
  };
  chart.addEventListener("focusin", (e) => { const el = e.target.closest(".pf-cell"); if (el) pin(Number(el.dataset.i), false); });
  chart.addEventListener("click", (e) => { const el = e.target.closest(".pf-cell"); if (el) { st.hover = null; pin(Number(el.dataset.i), true); } });
  chart.addEventListener("mouseover", (e) => {
    const el = e.target.closest(".pf-cell");
    if (!el || Number(el.dataset.i) === st.hover) return;
    st.hover = Number(el.dataset.i);
    showHand(st.hover);
  });
  chart.addEventListener("mouseleave", () => { st.hover = null; showHand(st.pinned); });
  chart.addEventListener("keydown", (e) => {
    let r = Math.floor(st.pinned / 13), c = st.pinned % 13;
    switch (e.key) {
      case "ArrowUp": r = Math.max(0, r - 1); break;
      case "ArrowDown": r = Math.min(12, r + 1); break;
      case "ArrowLeft": c = Math.max(0, c - 1); break;
      case "ArrowRight": c = Math.min(12, c + 1); break;
      case "Home": c = 0; if (e.ctrlKey) r = 0; break;
      case "End": c = 12; if (e.ctrlKey) r = 12; break;
      case "PageUp": r = 0; break;
      case "PageDown": r = 12; break;
      default: return;
    }
    e.preventDefault();
    st.hover = null;
    pin(r * 13 + c, true);
  });

  // ---- depth strip: the same seat, spot and hand at every stack depth
  const strip = $("#strip");
  strip.innerHTML = D.stacks.map((s, k) => `<button type="button" data-si="${k}"><i></i><span>${s} bb</span><span class="v"></span></button>`).join("");
  strip.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    st.si = Number(b.dataset.si);
    slider.value = String(st.si);
    render();
  });

  // ---- spot sentence: who folded, who went all in, then this seat's play
  const spotSentence = (d) => {
    const pos = positions(st.n), order = actOrder(st.n), before = order.slice(0, order.indexOf(st.seat));
    const name = (s) => (st.n === 2 && s === 0 ? "BTN (the small blind)" : pos[s]);
    const parts = [];
    let run = [];
    const flush = () => { if (run.length) parts.push(`${list(run.map(name))} fold${run.length === 1 ? "s" : ""}`); run = []; };
    for (const s of before) {
      if (s === st.facing) { flush(); parts.push(`${name(s)} goes all in`); } else run.push(s);
    }
    flush();
    const lead = parts.length ? parts.join(", ") + "; " : "";
    if (st.facing < 0) {
      return `${lead}${name(st.seat)} ${before.length ? "" : "acts first and "}goes all in with <b>${pct(d.freq)}</b> of hands.`;
    }
    return `${lead}${name(st.seat)} needs <b>${pct(d.price)}</b> equity to call and calls with <b>${pct(d.freq)}</b> of hands.`;
  };

  // ---- hand detail
  const showHand = (i) => {
    const d = current(), call = st.facing >= 0, p = d.strat[i], ev = d.ev[i];
    const act = call ? "Call" : "All in";
    $("#hand-sub").textContent = `${NAMES[i]}, ${combos(i)} combos`;
    $("#hand-play").innerHTML = p >= 1 ? `<b>${act}</b> every time`
      : p <= 0 ? "<b>Fold</b> every time"
      : `<b>${act} ${share(p)}</b> of the time, fold otherwise`;
    $("#ev-act-l").textContent = call ? "EV if calling" : "EV if all in";
    const diff = ev === null ? null : ev - d.foldEv;
    const evEl = $("#ev-act"), diffEl = $("#ev-diff");
    evEl.textContent = ev === null ? "n/a" : bb(ev);
    $("#ev-fold").textContent = bb(d.foldEv);
    diffEl.textContent = diff === null ? "n/a" : bb(diff);
    diffEl.className = diff === null || Math.abs(diff) < 0.005 ? "" : diff > 0 ? "up" : "down";
    const verb = call ? "Calling" : "Going all in", noun = call ? "calling" : "going all in";
    const trace = (diff !== null && diff >= 0.005 && p > 0.99 && p < 1) ? `; the under-1% left on folding is a trace in the solver's average strategy.`
      : (diff !== null && diff <= -0.005 && p > 0 && p < 0.01) ? `; the under-1% share is a trace in the solver's average strategy.` : ".";
    $("#hand-why").textContent = diff === null ? ""
      : diff >= 0.005 ? `${verb} earns ${Math.abs(diff).toFixed(2)} bb more than folding${trace}`
      : diff <= -0.005 ? `Folding earns ${Math.abs(diff).toFixed(2)} bb more than ${noun}${trace}`
      : `Both choices earn the same to within 0.01 bb: the hand is on the edge of the range.`;
    [...strip.children].forEach((b, k) => {
      const q = decision(st.n, D.stacks[k], st.seat, st.facing).strat[i];
      b.style.setProperty("--p", String(q));
      b.className = [ink(q), k === st.si ? "is-now" : ""].join(" ").trim();
      b.querySelector(".v").textContent = shareShort(q);
      b.setAttribute("aria-label", `${D.stacks[k]} bb: ${NAMES[i]} ${q <= 0 ? "folds" : (call ? "calls " : "goes all in ") + share(q)}${k === st.si ? " (shown)" : ""}`);
      b.setAttribute("aria-pressed", String(k === st.si));
    });
  };

  // ---- legend
  const legendShares = [0, 0.25, 0.5, 0.75, 1];
  const renderLegend = () => {
    const what = st.facing >= 0 ? "Share of the time each hand calls" : "Share of the time each hand goes all in";
    $("#legend").innerHTML = `<span>${what}:</span>` +
      legendShares.map((q) => `<span class="sw"><i style="--p:${q}"></i>${q * 100}%</span>`).join("") +
      `<span class="pf-pin"><i></i>hand shown</span>`;
  };

  // ---- everything that depends on the spot
  const render = () => {
    const n = st.n, stack = D.stacks[st.si], d = current(), solve = d.solve, pos = positions(n), call = st.facing >= 0;
    out.textContent = `${stack} bb`;
    slider.setAttribute("aria-valuetext", `${stack} big blinds each`);
    [...$("#ticks").children].forEach((t, k) => t.classList.toggle("is-now", k === st.si));

    const spotName = call ? `${pos[st.seat]} vs ${pos[st.facing]} all-in` : `${pos[st.seat]} first in`;
    $("#chart-sub").textContent = `${spotName}, ${stack} bb`;
    $("#spot-line").innerHTML = spotSentence(d);
    cells.forEach((el, i) => {
      const q = d.strat[i];
      el.firstChild.style.opacity = String(q);
      el.className = ["pf-cell", ink(q), i === st.pinned ? "is-pinned" : ""].join(" ").trim();
      el.setAttribute("aria-selected", String(i === st.pinned));
      el.setAttribute("aria-label", `${NAMES[i]}: ${q <= 0 ? "fold" : (call ? "call " : "all in ") + share(q)}`);
    });
    renderLegend();

    $("#spot-sub").textContent = `${n === 2 ? "heads-up" : n + " players"}, ${stack} bb`;
    $("#s-play-l").textContent = call ? "Hands that call" : "Hands that go all in";
    $("#s-play").textContent = pct(d.freq);
    $("#s-reach").textContent = pct(d.reach);
    const seatRow = solve.players[st.seat];
    $("#s-seat-l").textContent = `${seatRow[0]} EV a hand`;
    $("#s-seat").textContent = bb(seatRow[1]);
    const run = `${solve.it} iterations, ${solve.sec.toFixed(1)} s.`;
    if (n === 2) {
      const exPct = (solve.ex / solve.pot) * 100;
      $("#s-gap-l").textContent = "Exploitability, % of pot";
      $("#s-gap").textContent = `${sig(exPct)}%`;
      $("#gap-note").innerHTML = `Exploitability: a perfect opponent could win at most <b>${sig(solve.ex)} bb a hand</b> against these charts. ${run}`;
    } else {
      $("#s-gap-l").textContent = "NashConv, % of pot";
      $("#s-gap").textContent = `${sig(solve.ncPct)}%`;
      $("#gap-note").innerHTML = `NashConv: all players together could gain at most <b>${sig(solve.nc)} bb a hand</b> by switching to best responses. With three or more players an equilibrium guarantees nothing. ${run}`;
    }
    $("#label").textContent = solve.label;
    $("#model").textContent = D.models[solve.model];
    showHand(st.hover === null ? st.pinned : st.hover);
  };

  buildSeats();
  buildSpots();
  render();
})();

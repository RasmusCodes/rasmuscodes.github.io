// Solved flop browser. Every number is read from data.js (exact flops from my PLO solver's library, extracted and
// checked against the library's own summaries by demo-src/plo-solver/extract_flops.py) or is arithmetic on them.
(() => {
  "use strict";
  const { $ } = Kit;
  const D = window.DEMO_DATA;
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const RANKS = "23456789TJQKA", SUITS = "cdhs";
  const SYM = { c: "♣", d: "♦", h: "♥", s: "♠" };
  const SHORT_MADE = ["Full house+", "Flush", "Straight", "Set", "Trips", "Two pair", "Overpair", "Top pair", "Weaker pair", "No made hand"];
  const SHORT_DRAW = ["FD + straight draw", "Nut flush draw", "Flush draw", "Wrap", "Open-ended", "Gutshot", "No draw"];
  const TEXTURES = [["rainbow", "Rainbow"], ["two-tone", "Two-tone"], ["monotone", "Monotone"], ["paired", "Paired"]];
  const NM = D.made.length, ND = D.draws.length;

  // ---- formatting
  const pct = (x, d = 1) => (x * 100).toFixed(d) + "%";
  const pctCell = (x) => (x <= 0 ? "0%" : x >= 1 ? "100%" : x < 0.005 ? "<1%" : x > 0.995 ? ">99%" : Math.round(x * 100) + "%");
  const shareText = (pm) => (pm < 1 ? "<0.1%" : (pm / 10).toFixed(pm < 100 ? 1 : 0) + "%");
  const bb = (x) => (x === null || x === undefined ? "n/a" : x.toFixed(2) + " bb");
  const secs = (s) => (s < 120 ? `${s} s` : `${(s / 60).toFixed(1)} min`);
  const ink = (p) => (p >= 0.5 ? "is-most" : p >= 0.05 ? "is-some" : "");
  const cardHtml = (r, s) => `<span class="${s === "h" || s === "d" ? "r" : "k"}">${r}${SYM[s]}</span>`;
  const boardHtml = (f) => `<span class="cards">${[0, 2, 4].map((i) => cardHtml(f[i], f[i + 1])).join("")}</span>`;
  const boardText = (f, sep = "") => [0, 2, 4].map((i) => f[i] + SYM[f[i + 1]]).join(sep);
  const handHtml = (code) => `<span class="cards">${[...code].map((ch) => {
    const c = B64.indexOf(ch);
    return cardHtml(RANKS[c >> 2], SUITS[c & 3]);
  }).join("")}</span>`;
  const handText = (code) => [...code].map((ch) => { const c = B64.indexOf(ch); return RANKS[c >> 2] + SYM[SUITS[c & 3]]; }).join("");
  // "Bet 33% (2.5 bb)" -> "33% of the pot (2.5 bb)"; "Bet 100% (7.5 bb)" -> "the pot (7.5 bb)"
  const sizeName = (a) => {
    const m = /^Bet (\d+)% \(([\d.]+) bb\)$/.exec(a);
    return !m ? a.toLowerCase() : m[1] === "100" ? `the pot (${m[2]} bb)` : `${m[1]}% of the pot (${m[2]} bb)`;
  };
  const list = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]);
  const lower = (s) => (/^[A-Z]{2}/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
  const className = (m, d) => `${D.made[m][1]}, ${lower(D.draws[d][1])}`;

  // ---- state and data access
  const st = {
    spot: Math.max(0, D.spots.findIndex((s) => s.id === "6max100-btn-bb")),
    menu: "flop2", dec: "ip", flop: "Td9d6c", pinned: null, hover: null,
  };
  const spot = () => D.spots[st.spot];
  const rec = () => spot().menus[st.menu].find((f) => f.flop === st.flop);
  const view = () => (st.dec === "ip" ? rec().ip : rec().oop);
  const nBets = (v) => v.actions.length - 1;
  const cellMap = (v) => {
    const m = new Map(), k = nBets(v);
    for (const c of v.cells) {
      m.set(c[0], { md: c[0], share: c[1], bets: c.slice(2, 2 + k).map((x) => x / 1000), ev: c[2 + k] === null ? null : c[2 + k] / 100, ex: c[3 + k] });
    }
    return m;
  };
  const fixMenu = () => { if (!spot().menus[st.menu]) st.menu = Object.keys(spot().menus)[0]; };
  const fixDec = () => { if (st.dec === "ip" && !rec().ip) st.dec = "oop"; };

  // ---- pickers
  const spotSel = $("#spot"), menus = $("#menus"), decs = $("#decs"), flopsBox = $("#flops");
  spotSel.innerHTML = D.spots.map((s, i) => `<option value="${i}">${s.title}</option>`).join("");
  spotSel.value = String(st.spot);
  const key = (attr, text, on, extra = "") =>
    `<button type="button" class="g-key g-key--sm${on ? "" : " g-key--dark"}" ${attr} aria-pressed="${on}"${extra}>${text}</button>`;
  const buildMenus = () => {
    const have = spot().menus;
    menus.innerHTML = [["pot", "Pot"], ["flop2", "33% or pot"]].map(([m, t]) =>
      key(`data-menu="${m}"`, t, st.menu === m, have[m] ? "" : ' disabled title="Not solved for this spot"')).join("");
  };
  const buildDecs = () => {
    const [oop, ip] = spot().positions, r = rec();
    decs.innerHTML = key('data-dec="oop"', `${oop} first`, st.dec === "oop", ` aria-label="${oop} first: ${oop} acts first"`) +
      key('data-dec="ip"', `${ip} after a check`, st.dec === "ip", ` aria-label="${ip} after a check by ${oop}"${r.ip ? "" : " disabled"}`);
  };
  const buildFlops = () => {
    flopsBox.innerHTML = TEXTURES.map(([t, name]) => {
      const keys = D.flops.map((f, i) => [f, i]).filter(([, i]) => D.texture[i] === t).map(([f, i]) => {
        const on = f === st.flop;
        return `<button type="button" class="g-key g-key--sm${on ? "" : " g-key--dark"}" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-flop="${f}" aria-label="${boardText(f, " ")}, stands for ${pct(D.weights[i])} of flops">${boardText(f)}</button>`;
      }).join("");
      return `<div class="fb-flop-group"><span>${name}</span>${keys}</div>`;
    }).join("");
  };
  const flopKeys = () => [...flopsBox.querySelectorAll("button")];
  const selectFlop = (f, focus) => {
    st.flop = f;
    fixDec();
    for (const b of flopKeys()) {
      const on = b.dataset.flop === f;
      b.classList.toggle("g-key--dark", !on);
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    }
    buildDecs();
    render();
  };

  spotSel.addEventListener("change", () => {
    st.spot = Number(spotSel.value);
    fixMenu();
    fixDec();
    buildMenus();
    buildDecs();
    render();
  });
  menus.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled || b.dataset.menu === st.menu) return;
    st.menu = b.dataset.menu;
    fixDec();
    buildMenus();
    buildDecs();
    render();
    menus.querySelector(`[data-menu="${st.menu}"]`).focus();
  });
  decs.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled || b.dataset.dec === st.dec) return;
    st.dec = b.dataset.dec;
    buildDecs();
    render();
    decs.querySelector(`[data-dec="${st.dec}"]`).focus();
  });
  flopsBox.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b && b.dataset.flop !== st.flop) selectFlop(b.dataset.flop, true);
  });
  flopsBox.addEventListener("keydown", (e) => {
    const order = D.flops, i = order.indexOf(st.flop);
    let j = i;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") j = (i + 1) % order.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") j = (i - 1 + order.length) % order.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = order.length - 1;
    else return;
    e.preventDefault();
    selectFlop(order[j], true);
  });

  // ---- grid: made hands (rows) by draws (columns)
  const grid = $("#grid"), tds = [];
  grid.innerHTML = `<thead><tr><th scope="col"><span class="sr-only">Made hand</span></th>${SHORT_DRAW.map((s, d) =>
    `<th scope="col" title="${D.draws[d][1]}">${s}</th>`).join("")}</tr></thead><tbody></tbody>`;
  const tbody = grid.querySelector("tbody");
  for (let m = 0; m < NM; m++) {
    const tr = document.createElement("tr");
    tr.innerHTML = `<th scope="row" title="${D.made[m][1]}">${SHORT_MADE[m]}</th>`;
    for (let d = 0; d < ND; d++) {
      const td = document.createElement("td");
      td.setAttribute("role", "gridcell");
      td.tabIndex = -1;
      td.dataset.md = String(m * ND + d);
      td.innerHTML = "<i></i><span></span><small></small>";
      tr.appendChild(td);
      tds[m * ND + d] = td;
    }
    tbody.appendChild(tr);
  }
  const pin = (md, focus) => {
    if (st.pinned !== null && tds[st.pinned]) {
      tds[st.pinned].tabIndex = -1;
      tds[st.pinned].classList.remove("is-pinned");
      tds[st.pinned].setAttribute("aria-selected", "false");
    }
    st.pinned = md;
    tds[md].tabIndex = 0;
    tds[md].classList.add("is-pinned");
    tds[md].setAttribute("aria-selected", "true");
    if (focus && document.activeElement !== tds[md]) tds[md].focus();
    showCell(st.hover === null ? md : st.hover);
  };
  grid.addEventListener("focusin", (e) => { const td = e.target.closest("td"); if (td) pin(Number(td.dataset.md), false); });
  grid.addEventListener("click", (e) => { const td = e.target.closest("td"); if (td) { st.hover = null; pin(Number(td.dataset.md), true); } });
  grid.addEventListener("mouseover", (e) => {
    const td = e.target.closest("td");
    if (!td || td.classList.contains("is-empty") || Number(td.dataset.md) === st.hover) return;
    st.hover = Number(td.dataset.md);
    showCell(st.hover);
  });
  grid.addEventListener("mouseleave", () => { st.hover = null; if (st.pinned !== null) showCell(st.pinned); });
  grid.addEventListener("keydown", (e) => {
    if (st.pinned === null) return;
    let m = Math.floor(st.pinned / ND), d = st.pinned % ND;
    switch (e.key) {
      case "ArrowUp": m = Math.max(0, m - 1); break;
      case "ArrowDown": m = Math.min(NM - 1, m + 1); break;
      case "ArrowLeft": d = Math.max(0, d - 1); break;
      case "ArrowRight": d = Math.min(ND - 1, d + 1); break;
      case "Home": d = 0; break;
      case "End": d = ND - 1; break;
      default: return;
    }
    e.preventDefault();
    st.hover = null;
    pin(m * ND + d, true);
  });

  // ---- one hand class in detail
  const showCell = (md) => {
    const sp = spot(), v = view(), who = st.dec === "ip" ? sp.positions[1] : sp.positions[0];
    const c = cellMap(v).get(md), m = Math.floor(md / ND), d = md % ND;
    $("#cell-sub").textContent = `${SHORT_MADE[m]}, ${lower(SHORT_DRAW[d])}`;
    const facts = $("#cell-facts"), bar = $("#cell-bar");
    if (!c) {
      $("#cell-play").innerHTML = `<b>No hands</b>`;
      bar.innerHTML = "";
      facts.innerHTML = `<dt>Class</dt><dd>${className(m, d)}</dd>`;
      $("#cell-note").textContent = `None of ${who}'s hands at this decision fall in this class on ${boardText(st.flop, " ")}.`;
      return;
    }
    const bet = c.bets.reduce((a, b) => a + b, 0), check = Math.max(0, 1 - bet);
    $("#cell-play").innerHTML = bet <= 0 ? "<b>Checks</b> every time" : bet >= 1 ? "<b>Bets</b> every time"
      : `<b>Bets ${pctCell(bet)}</b> of the time`;
    const freqs = [check, ...c.bets];
    bar.innerHTML = freqs.map((f, a) => `<i class="a${a === 0 ? 0 : nBets(v) === 1 ? 2 : a}" style="width:${(f * 100).toFixed(2)}%"></i>`).join("");
    const mix = freqs.map((f, a) => `<span><i class="a${a === 0 ? 0 : nBets(v) === 1 ? 2 : a}"></i>${a === 0 ? "Check" : "Bet " + sizeName(v.actions[a])} <b>${pct(f)}</b></span>`).join("");
    facts.innerHTML =
      `<dt>Class</dt><dd>${className(m, d)}</dd>` +
      `<dt>Play</dt><dd><div class="fb-mix">${mix}</div></dd>` +
      `<dt>Share of range</dt><dd>${shareText(c.share)} of ${who}'s hands here</dd>` +
      `<dt>EV</dt><dd>${bb(c.ev)} on average, of a ${rec().pot} bb pot</dd>` +
      `<dt>Example</dt><dd>${handHtml(c.ex)}<span class="sr-only"> (${handText(c.ex)})</span></dd>`;
    $("#cell-note").textContent = "Shares and averages weight each hand by how often it reaches this decision times the opponent's hands it does not block, as the solver weights its own reports. The example is the class's hand with the most weight.";
  };

  // ---- everything that depends on spot, menu, decision and flop
  const legendHtml = () => `<span>Share of the time each kind of hand bets, any size:</span>` +
    [0, 0.25, 0.5, 0.75, 1].map((q) => `<span class="sw"><i style="--p:${q}"></i>${q * 100}%</span>`).join("") +
    `<span>The small number is the class's share of the range. Point at a cell, or tab into the grid and use the arrow keys, for detail.</span>`;

  const render = () => {
    fixMenu();
    fixDec();
    const sp = spot(), r = rec(), v = view(), [oop, ip] = sp.positions, who = st.dec === "ip" ? ip : oop;
    const fi = D.flops.indexOf(st.flop), cells = cellMap(v);
    const betShare = 1 - v.freq[0] / 1000;

    $("#grid-sub").textContent = `${st.dec === "ip" ? `${ip} after ${oop} checks` : `${oop} first`}, ${boardText(st.flop, " ")}`;
    const parts = [`checks with ${pct(v.freq[0] / 1000)} of its range`].concat(
      v.actions.slice(1).map((a, i) => `bets ${sizeName(a)} with ${pct(v.freq[i + 1] / 1000)}`));
    $("#line").innerHTML = (st.dec === "ip" ? `After ${oop} checks on ${boardHtml(st.flop)}, ${ip} ` : `${oop} acts first on ${boardHtml(st.flop)}: it `) +
      list(parts).replace(/(\d+\.\d%)/g, "<b>$1</b>") + ".";

    for (let md = 0; md < NM * ND; md++) {
      const td = tds[md], c = cells.get(md), m = Math.floor(md / ND), d = md % ND;
      const label = className(m, d);
      if (!c) {
        td.className = "is-empty";
        td.firstChild.style.opacity = "0";
        td.children[1].textContent = "·";
        td.children[2].textContent = "";
        td.setAttribute("aria-label", `${label}: no hands`);
      } else {
        const bet = c.bets.reduce((a, b) => a + b, 0);
        td.className = ink(bet);
        td.firstChild.style.opacity = String(bet);
        td.children[1].textContent = pctCell(bet);
        td.children[2].textContent = shareText(c.share);
        td.setAttribute("aria-label", `${label}: bets ${pctCell(bet)}, ${shareText(c.share)} of the range`);
      }
      td.setAttribute("aria-selected", "false");
      td.tabIndex = -1;
    }
    if (st.pinned === null || !cells.has(st.pinned)) {
      st.pinned = [...cells.values()].sort((a, b) => b.share - a.share)[0].md;
    }
    pin(st.pinned, false);
    $("#legend").innerHTML = legendHtml();

    $("#stat-sub").textContent = `${boardText(st.flop, " ")}, pot ${r.pot} bb`;
    $("#s-bet-l").textContent = `${who} bets`;
    $("#s-bet").textContent = pct(betShare);
    $("#s-ev-l").textContent = `${who}'s EV here`;
    $("#s-ev").textContent = bb(v.ev);
    $("#s-expl").textContent = `${r.expl.toFixed(2)}%`;
    $("#s-weight").textContent = pct(D.weights[fi]);
    const aevs = v.actions.map((a, i) => (v.aev[i] === null ? null : `${i === 0 ? "check" : "bet " + sizeName(a)} ${bb(v.aev[i])}`)).filter(Boolean);
    const icm = /ICM/.test(sp.title);
    const start = r.eq[0] === null || r.ev[1] === null ? ""
      : `At the start of the flop ${oop}'s range has ${pct(r.eq[0])} equity and an EV of ${bb(r.ev[0])}, ${ip}'s ${pct(r.eq[1])} and ${bb(r.ev[1])}, with ${r.stack} bb behind${icm ? " (EVs are prize equity in chip-equivalent big blinds, ICM)" : ""}. `;
    $("#stat-note").innerHTML =
      `Average EV of the hands taking each action: ${list(aevs)}. ${start}` +
      `Solved exactly with DCFR: <b>${r.it} iterations, ${secs(r.sec)}</b>, ${r.hands[0].toLocaleString("en-US")} hands per side.`;
  };

  // ---- source
  const nFlops = D.spots.reduce((a, s) => a + Object.values(s.menus).reduce((b, m) => b + m.length, 0), 0);
  const both = D.spots.filter((s) => s.menus.flop2).length;
  $("#source").textContent = `Source: ${nFlops} exact flop solutions from my PLO solver's library: ${D.spots.length} spots on the same 30 standard flops with pot-sized flop bets, and ${both} of them also with the 33%-or-pot menu, read from the saved flop-level strategies and checked against the library's own summaries. Ranges are the blueprint's, sampled to 1,000 hands per side; turns and rivers use one pot-sized bet. Hand classes are the solver's own made-hand and draw classes; EVs are in big blinds counted from the start of the flop. A flop's weight is its share of all 22,100 flops when every flop goes to the nearest of the 30 by texture and rank, the solver's own rule.`;
  $("#label").textContent = D.label;

  fixMenu();
  buildMenus();
  buildDecs();
  buildFlops();
  render();
})();

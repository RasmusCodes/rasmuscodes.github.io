// Count the cards: drives counter.js (the bot's exact deck counter) from a hand picker and a tape.
(() => {
  "use strict";
  const { $ } = Kit;
  const F = window.FiggieCount;
  const NAMES = ["spades", "clubs", "hearts", "diamonds"];
  const ONE = ["spade", "club", "heart", "diamond"];
  const WHO = ["you", "B", "C", "D"];
  const EXAMPLE_HAND = [1, 5, 2, 2]; // the example hand in my write-up
  const MAX_LINES = 40;

  let hand = EXAMPLE_HAND.slice();
  let tape = [];
  let dealt = null; // the deck the hand was dealt from, while the hand is unchanged
  let shown = false;

  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const cfgIndex = (t, e) => t * 3 + (e < t ? e : e - 1);
  function pct(p) {
    if (p === 0) return "0%";
    if (p < 0.005) return "<1%";
    if (p > 0.995 && p < 1) return ">99%";
    return Math.round(p * 100) + "%";
  }
  const cards = (n, s) => `${n} ${n === 1 ? ONE[s] : NAMES[s]}`;
  const deckName = (c) => `12 ${NAMES[c.twelve]}, 8 ${NAMES[c.eight]}, 10 each of the others`;
  const NO_BOUNDS = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];

  // ---- hand -------------------------------------------------------------------------------
  $("#hand").innerHTML = NAMES.map((n, s) => `<div class="suit"><span class="sname" id="sn${s}">${cap(n)}</span>` +
    `<button type="button" class="g-key g-key--dark g-key--sm" data-s="${s}" data-d="-1" aria-label="One ${ONE[s]} fewer">−</button>` +
    `<output class="cnt" id="cnt${s}" aria-labelledby="sn${s}"></output>` +
    `<button type="button" class="g-key g-key--dark g-key--sm" data-s="${s}" data-d="1" aria-label="One ${ONE[s]} more">+</button></div>`).join("");
  $("#hand").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-s]");
    if (!b) return;
    const s = Number(b.dataset.s), d = Number(b.dataset.d);
    if (d < 0 && hand[s] === 0) return;
    if (d > 0 && sum(hand) >= 10) return;
    hand[s] += d;
    dealt = null; shown = false;
    render();
  });
  function deal() {
    const ci = Math.floor(Math.random() * F.CONFIGS.length);
    const c = F.CONFIGS[ci];
    const deck = [];
    for (let s = 0; s < 4; s++) for (let i = 0; i < c.counts[s]; i++) deck.push(s);
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    hand = [0, 0, 0, 0];
    for (let i = 0; i < 10; i++) hand[deck[i]] += 1;
    dealt = ci; shown = false; tape = [];
    render();
  }
  $("#deal").addEventListener("click", deal);
  $("#reveal").addEventListener("click", () => { shown = true; render(); });

  // ---- tape -------------------------------------------------------------------------------
  function lineText(e) {
    if (e.k === "sell") return `${WHO[e.seller]} sold a ${ONE[e.suit]} to ${WHO[e.buyer]} at $${e.price}`;
    if (e.k === "offer") return `${WHO[e.p]} offered a ${ONE[e.suit]} at $${e.price}`;
    return `${WHO[e.p]} bid $${e.price} for a ${ONE[e.suit]}`;
  }
  function addLines(lines) {
    if (tape.length + lines.length > MAX_LINES) { $("#f-err").textContent = `The tape holds up to ${MAX_LINES} lines here: remove some first.`; return; }
    $("#f-err").textContent = "";
    tape.push(...lines);
    render();
    const el = $("#tape");
    el.scrollTop = el.scrollHeight;
  }
  function syncForm() {
    const who = Number($("#f-who").value);
    const to = $("#f-to"), keep = to.value;
    to.innerHTML = [0, 1, 2, 3].filter((p) => p !== who).map((p) => `<option value="${p}">${WHO[p]}</option>`).join("");
    if ([...to.options].some((o) => o.value === keep)) to.value = keep;
    $("#f-to-wrap").hidden = $("#f-kind").value !== "sell";
  }
  $("#f-who").addEventListener("change", syncForm);
  $("#f-kind").addEventListener("change", syncForm);
  $("#add").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const raw = $("#f-price").value, price = Number(raw);
    if (raw === "" || !Number.isInteger(price) || price < 1 || price > 999) { $("#f-err").textContent = "Prices are whole dollars, from $1."; return; }
    const who = Number($("#f-who").value), kind = $("#f-kind").value, suit = Number($("#f-suit").value);
    addLines([kind === "sell" ? { k: "sell", seller: who, buyer: Number($("#f-to").value), suit, price } : { k: kind, p: who, suit, price }]);
  });
  $("#ex-sell").addEventListener("click", () => addLines([
    { k: "sell", seller: 1, buyer: 2, suit: 1, price: 2 }, { k: "sell", seller: 1, buyer: 3, suit: 1, price: 1 },
    { k: "sell", seller: 1, buyer: 0, suit: 1, price: 2 }, { k: "sell", seller: 1, buyer: 2, suit: 1, price: 1 },
  ]));
  $("#ex-bid").addEventListener("click", () => addLines([
    { k: "bid", p: 1, suit: 2, price: 9 }, { k: "bid", p: 2, suit: 2, price: 8 }, { k: "bid", p: 3, suit: 2, price: 10 },
  ]));
  $("#tape").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-i]");
    if (!b) return;
    tape.splice(Number(b.dataset.i), 1);
    render();
    const next = $("#tape button[data-i]") || $("#f-add");
    next.focus();
  });
  $("#clear").addEventListener("click", () => { tape = []; render(); });
  $("#consensus").addEventListener("change", render);

  // ---- rendering --------------------------------------------------------------------------
  // Drawn in screen pixels (the width of its panel), so the labels keep their size on phones.
  function drawChart(goal, handOnly) {
    const svg = $("#goal-chart");
    const W = Math.max(280, Math.round(svg.parentNode.clientWidth - 28) || 600);
    const top = 4, rowH = 38, L = W < 420 ? 84 : 96, R = 50, bw = W - L - R - 8, H = top + 4 * rowH + 22;
    let s = `<title id="goal-title">Probability that each suit is the goal</title>`;
    for (const g of [0, 0.25, 0.5, 0.75, 1]) {
      const x = L + g * bw;
      s += `<line class="${g === 0 ? "axis" : "grid"}" x1="${x}" x2="${x}" y1="${top}" y2="${top + 4 * rowH}"/>`;
      s += `<text x="${x}" y="${H - 4}" text-anchor="middle">${g * 100}%</text>`;
    }
    for (let i = 0; i < 4; i++) {
      const y = top + i * rowH;
      s += `<text class="lab" x="0" y="${y + 24}">${cap(NAMES[i])}</text>`;
      if (goal) {
        const tip = `${cap(NAMES[i])}: ${pct(goal[i])} with the tape, ${pct(handOnly[i])} from the hand alone`;
        s += `<rect class="bar" x="${L}" y="${y + 10}" width="${(goal[i] * bw).toFixed(1)}" height="19"><title>${tip}</title></rect>`;
        const mx = (L + handOnly[i] * bw).toFixed(1);
        s += `<line class="mark" x1="${mx}" x2="${mx}" y1="${y + 5}" y2="${y + 34}"><title>${tip}</title></line>`;
        s += `<text class="val" x="${W}" y="${y + 24}" text-anchor="end">${pct(goal[i])}</text>`;
      } else {
        s += `<text class="val" x="${W}" y="${y + 24}" text-anchor="end">–</text>`;
      }
    }
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = s;
  }
  let lastW = 0;
  window.addEventListener("resize", () => {
    const w = $("#goal-chart").parentNode.clientWidth;
    if (w !== lastW) { lastW = w; render(); }
  });

  function drawTable(post, fallback) {
    const max = post ? Math.max(...post) : 1;
    let h = `<caption class="sr-only">Probability of each of the 12 possible decks</caption><thead><tr><th scope="col">12-card suit</th>`;
    for (let e = 0; e < 4; e++) h += `<th scope="col">8 ${NAMES[e]}</th>`;
    h += `<th scope="col">Goal</th></tr></thead><tbody>`;
    for (let t = 0; t < 4; t++) {
      h += `<tr><th scope="row">12 ${NAMES[t]}</th>`;
      let row = 0;
      for (let e = 0; e < 4; e++) {
        if (e === t) { h += `<td class="none" title="No such deck: one suit can't have both 12 and 8 cards">·</td>`; continue; }
        const i = cfgIndex(t, e), c = F.CONFIGS[i];
        const truth = shown && dealt === i ? " truth" : "";
        const tip = `${cap(deckName(c))}; goal ${NAMES[c.goal]} with ${c.counts[c.goal]} cards, bonus $${c.bonus}`;
        if (!post) { h += `<td class="${truth}" title="${tip}"><span class="v">–</span></td>`; continue; }
        const p = post[i];
        row += p;
        const out = p === 0 && !fallback;
        h += `<td class="${out ? "out" : ""}${truth}" title="${tip}"><span class="v">${out ? "ruled out" : pct(p)}</span>` +
          `<span class="track" aria-hidden="true"><i style="width:${((p / max) * 100).toFixed(1)}%"></i></span></td>`;
      }
      const g = F.PARTNER[t];
      h += `<td class="goal">${NAMES[g]} <b>${post ? pct(row) : "–"}</b></td></tr>`;
    }
    $("#decks").innerHTML = h + "</tbody>";
  }

  function render() {
    const n = sum(hand);
    for (let s = 0; s < 4; s++) $(`#cnt${s}`).textContent = hand[s];
    document.querySelectorAll("#hand button[data-s]").forEach((b) => {
      const s = Number(b.dataset.s);
      b.disabled = Number(b.dataset.d) < 0 ? hand[s] === 0 : n >= 10;
    });
    $("#hand-count").textContent = n === 10 ? "10 cards" : `${n} of 10 cards`;
    $("#reveal").hidden = dealt === null;
    $("#reveal").disabled = shown;
    const c = dealt !== null ? F.CONFIGS[dealt] : null;
    $("#reveal-text").textContent = shown && c ? `Dealt from the deck with ${deckName(c)}: the goal is ${NAMES[c.goal]} (outlined in the table).` :
      dealt === null && sum(hand) === 10 && hand.join() === EXAMPLE_HAND.join() && !tape.length ? "The example hand from my write-up: five clubs make clubs the likely 12-card suit, so spades is the likely goal." : "";

    // replay the tape line by line, noting what each line proves
    const useCons = $("#consensus").checked;
    const t = new F.Tape(n === 10 ? hand : [0, 0, 0, 0]);
    const tags = tape.map((e) => {
      const before = t.mins.map((m) => m.slice());
      t.apply(e);
      const p = e.k === "sell" ? e.seller : e.p;
      const s = e.suit;
      if (e.k === "bid") return "a bid: proves nothing";
      if (t.mins[p][s] > before[p][s]) return `proves ${WHO[p]} started with at least ${cards(t.mins[p][s], s)}`;
      return "no new fact";
    });
    $("#tape").innerHTML = tape.map((e, i) => `<li><span class="ln">${lineText(e)}</span><span class="tag">${tags[i]}</span>` +
      `<button type="button" class="rm" data-i="${i}" aria-label="Remove: ${lineText(e)}">×</button></li>`).join("");
    $("#tape-count").textContent = tape.length ? `${tape.length} line${tape.length > 1 ? "s" : ""}` : "empty";
    $("#clear").hidden = !tape.length;

    // proven holdings
    const facts = [];
    for (const p of [1, 2, 3]) for (let s = 0; s < 4; s++) if (t.mins[p][s] > 0) facts.push(`${WHO[p]} ≥ ${cards(t.mins[p][s], s)}`);
    let proven = facts.length ? `Proven: ${facts.join("; ")}.` : "Nothing proven yet: sales and offers prove holdings, bids don't.";
    if (n === 10) {
      const known = t.knownCounts();
      const notes = [];
      for (const p of [1, 2, 3]) for (let s = 0; s < 4; s++) if (t.mins[p][s] > 10) notes.push(`${WHO[p]} can't have started with ${t.mins[p][s]} ${NAMES[s]}: hands have ten cards`);
      for (let s = 0; s < 4; s++) {
        if (known[s] > 12) notes.push(`${known[s]} ${NAMES[s]} can't all exist`);
        else if (known[s] > 10) notes.push(`with yours, ${known[s]} ${NAMES[s]} are proven, so ${NAMES[s]} must be the 12-card suit`);
        else if (known[s] > 8) notes.push(`with yours, ${known[s]} ${NAMES[s]} are proven, so ${NAMES[s]} can't be the 8-card suit`);
      }
      if (notes.length) proven += " " + cap(notes.join("; ")) + ".";
    }
    $("#proven").textContent = proven;

    // consensus
    const x = t.consensus();
    const tops = [1, 2, 3].map((p) => t.topBy[p]);
    const live = [];
    for (let s = 0; s < 4; s++) if (x[s] > 0) live.push(`${NAMES[s]} ×${Math.exp(x[s]).toFixed(1)} (lowest top bid $${Math.min(...tops.map((tb) => (tb[s] === null ? F.SMART.bid_none : tb[s])))})`);
    $("#cons-text").textContent = !useCons ? "Off: bids stay on the tape but don't move the count." :
      live.length ? `Votes: ${live.join(", ")}.` : "No suit has been bid above $5 by all three other players yet.";

    // the count
    let msg = "";
    if (n !== 10) {
      drawChart(null, null); drawTable(null, false);
      msg = `A Figgie hand has ten cards: ${n < 10 ? "add" : "remove"} ${Math.abs(10 - n)} to see the count.`;
      $("#prob-note").textContent = "";
      $("#goal-sr").textContent = msg;
    } else {
      const res = t.posterior(useCons);
      const goal = F.goalProbs(res.post);
      const handOnly = F.goalProbs(F.posterior(hand, NO_BOUNDS, null).post);
      drawChart(goal, handOnly); drawTable(res.post, res.fallback);
      if (res.fallback) msg = "No deck fits every line of the tape (someone would have started with more cards of a suit than they could hold or than exist), so the bot falls back to the hand alone.";
      const best = goal.indexOf(Math.max(...goal));
      $("#prob-note").textContent = `most likely: ${NAMES[best]}`;
      $("#goal-sr").textContent = "Goal suit: " + NAMES.map((nm, s) => `${nm} ${pct(goal[s])}`).join(", ") + ".";
    }
    $("#msg").textContent = msg;
    $("#msg").hidden = !msg;
  }

  syncForm();
  render();
})();

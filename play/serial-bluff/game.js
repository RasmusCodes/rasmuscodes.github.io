// Serial Bluff: liar's poker with eight-digit serial numbers against three or four bots.
(() => {
  "use strict";
  const { $, flash } = Kit;
  const SLUG = "serial-bluff", ROUNDS = 10, DIGITS = 8;
  const BOTS = [
    { name: "Quant", style: "quant", note: "bids the odds" },
    { name: "Bluffer", style: "bluffer", note: "bids big, calls late" },
    { name: "Rock", style: "rock", note: "bids low, calls early" },
    { name: "Mimic", style: "mimic", note: "follows the table" },
  ];
  const slow = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 120 : 750);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const S = {
    nBots: 3, players: [], hands: [], chips: [], round: 0, opener: 0, turn: 0, bids: [], standing: null,
    past: [], sel: { q: 1, d: 0 }, phase: "setup", token: 0,
    stats: { bidsCalled: 0, bidsHeld: 0, calls: 0, callsWon: 0 },
  };
  const n = () => S.players.length;
  const total = () => n() * DIGITS;
  const bidText = (q, d) => (q === 1 ? `1 × ${d}` : `${q} × ${d}s`);
  const pct = (p) => (p > 0.995 ? "over 99%" : p < 0.005 ? "under 1%" : `${Math.round(p * 100)}%`);

  const best0 = Kit.peekBest(SLUG);
  if (best0 !== null) $("#best").textContent = Kit.signed(best0, 0);

  // ------------------------------------------------------------------ rules
  const legal = (q, d) => {
    if (q < 1 || q > total() || d < 0 || d > 9) return false;
    if (!S.standing) return true;
    return q > S.standing.q || (q === S.standing.q && d > S.standing.d);
  };
  const minLegal = (d) => (!S.standing ? 1 : d > S.standing.d ? S.standing.q : S.standing.q + 1);
  const anyRaise = () => !S.standing || S.standing.q < total() || S.standing.d < 9;
  const deal = () => Array.from({ length: DIGITS }, () => Math.floor(Math.random() * 10));
  const stateFor = (i) => ({
    players: n(), digits: DIGITS, me: i, hand: S.hands[i].slice(), bids: S.bids.map((b) => ({ ...b })),
    standing: S.standing ? { ...S.standing } : null, scores: S.chips.slice(), past: S.past,
  });

  // ------------------------------------------------------------------ setup
  document.querySelectorAll("[data-n]").forEach((b) => b.addEventListener("click", () => {
    S.nBots = Number(b.dataset.n);
    document.querySelectorAll("[data-n]").forEach((x) => {
      x.classList.toggle("is-on", x === b);
      x.setAttribute("aria-pressed", String(x === b));
    });
  }));
  $("#start").addEventListener("click", startMatch);

  function startMatch() {
    S.token += 1;
    S.players = [{ name: "You", note: "your seat" }].concat(BOTS.slice(0, S.nBots));
    S.chips = S.players.map(() => 0);
    S.round = 0; S.past = [];
    S.stats = { bidsCalled: 0, bidsHeld: 0, calls: 0, callsWon: 0 };
    S.opener = Math.floor(Math.random() * n());
    $("#setup").hidden = true;
    $("#table").hidden = false;
    $("#result").classList.remove("is-on");
    buildKeypad();
    newRound();
  }

  function buildKeypad() {
    const pad = $("#keypad");
    pad.innerHTML = "";
    for (let d = 0; d <= 9; d++) {
      const b = document.createElement("button");
      b.className = "g-key g-key--sm g-key--dark";
      b.textContent = d;
      b.dataset.d = d;
      b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-label", `Digit ${d}`);
      b.addEventListener("click", () => pickDigit(d));
      pad.appendChild(b);
    }
  }

  // ------------------------------------------------------------------ a round
  function newRound() {
    S.hands = S.players.map(deal);
    S.bids = []; S.standing = null; S.turn = S.opener; S.phase = "bidding";
    $("#rn").textContent = S.round + 1;
    $("#tape").innerHTML = "";
    $("#show-panel").hidden = true;
    $("#next").hidden = true;
    $("#standing").textContent = "";
    S.players.forEach((p) => { p.last = ""; });
    $("#table-note").textContent = `${total()} digits`;
    defaultSelection();
    render();
    advance();
  }

  function defaultSelection() {
    const own = new Array(10).fill(0);
    S.hands[0].forEach((x) => { own[x] += 1; });
    if (!S.standing) {
      const d = own.indexOf(Math.max(...own));
      S.sel = { d, q: Math.max(1, own[d] + Math.floor((total() - DIGITS) * 0.1)) };
    } else {
      const d = S.standing.d;
      S.sel = { d, q: minLegal(d) };
      if (!legal(S.sel.q, d)) {
        const alt = [...Array(10).keys()].find((x) => legal(minLegal(x), x));
        if (alt !== undefined) S.sel = { d: alt, q: minLegal(alt) };
      }
    }
  }

  async function advance() {
    const token = S.token;
    render();
    if (S.phase !== "bidding") return;
    if (S.turn === 0) {
      defaultSelection();
      render();
      $("#bid").disabled ? $("#call").focus() : $("#bid").focus({ preventScroll: true });
      return;
    }
    await sleep(slow());
    if (token !== S.token || S.phase !== "bidding") return;
    const act = SerialBluffBots.decide(stateFor(S.turn), Math.random, S.players[S.turn].style);
    if (act.type === "call" && S.standing) return call(S.turn);
    let { q, d } = act;
    if (!legal(q, d)) { q = minLegal(d); if (!legal(q, d)) return call(S.turn); }
    bid(S.turn, q, d);
  }

  function bid(who, q, d) {
    S.bids.push({ player: who, q, d });
    S.standing = { player: who, q, d };
    S.players[who].last = `bid ${bidText(q, d)}`;
    tapeLine(who, `bids <b class="bidline">${bidText(q, d)}</b>`);
    $("#standing").textContent = `standing: ${bidText(q, d)}`;
    S.turn = (who + 1) % n();
    advance();
  }

  function call(caller) {
    const { player: bidder, q, d } = S.standing;
    const count = S.hands.flat().filter((x) => x === d).length;
    const holds = count >= q;
    const winner = holds ? bidder : caller, loser = holds ? caller : bidder;
    S.chips[winner] += 1; S.chips[loser] -= 1;
    S.players[caller].last = `called ${bidText(q, d)}`;
    tapeLine(caller, `calls <b class="bidline">${bidText(q, d)}</b>`);
    if (bidder === 0) { S.stats.bidsCalled += 1; if (holds) S.stats.bidsHeld += 1; }
    if (caller === 0) { S.stats.calls += 1; if (!holds) S.stats.callsWon += 1; }
    S.past.push({ hands: S.hands.map((h) => h.slice()), bids: S.bids.slice(), caller, winner });
    S.phase = "showdown";
    S.opener = loser;
    S.round += 1;
    showdown({ bidder, caller, q, d, count, holds, winner, loser });
    render();
    if (winner === 0 || loser === 0) flash($("#chips").parentElement, winner === 0);
    if (S.round >= ROUNDS) {
      $("#next").textContent = "See the result";
    } else {
      $("#next").textContent = "Next round";
    }
    $("#next").hidden = false;
    $("#next").focus({ preventScroll: true });
  }

  function showdown(r) {
    const name = (i) => S.players[i].name;
    $("#show-bid").textContent = `${bidText(r.q, r.d)} called`;
    const rows = S.players.map((p, i) => {
      const k = S.hands[i].filter((x) => x === r.d).length;
      const cells = S.hands[i].map((x) => `<span class="is-shown${x === r.d ? " is-match" : ""}">${x}</span>`).join("");
      return `<div class="show-row"><span>${p.name}</span><span class="hid">${cells}</span><span>${bidText(k, r.d)}</span></div>`;
    }).join("");
    const pays = r.loser === 0 ? "You pay" : `${name(r.loser)} pays`;
    const to = r.winner === 0 ? "you" : name(r.winner);
    $("#showdown").innerHTML = `${rows}<p class="verdict">There ${r.count === 1 ? "is" : "are"} <b>${bidText(r.count, r.d)}</b> on the table against a bid of ${bidText(r.q, r.d)}, so the bid ${r.holds ? "holds" : "was a bluff"}. ${pays} ${to} a chip.</p>`;
    $("#show-panel").hidden = false;
  }

  function tapeLine(who, html) {
    const li = document.createElement("li");
    li.innerHTML = `<span class="${who === 0 ? "tag-you" : ""}">${S.players[who].name}</span><span>${html}</span><span></span>`;
    $("#tape").appendChild(li);
  }

  // ------------------------------------------------------------------ your controls
  function pickDigit(d) {
    if (S.phase !== "bidding" || S.turn !== 0) return;
    S.sel.d = d;
    S.sel.q = Math.max(S.sel.q, minLegal(d));
    if (!legal(S.sel.q, d)) S.sel.q = minLegal(d);
    render();
  }
  function stepCount(delta) {
    if (S.phase !== "bidding" || S.turn !== 0) return;
    const q = S.sel.q + delta;
    if (q < minLegal(S.sel.d) || q > total()) return;
    S.sel.q = q;
    render();
  }
  $("#q-up").addEventListener("click", () => stepCount(1));
  $("#q-down").addEventListener("click", () => stepCount(-1));
  $("#bid").addEventListener("click", () => {
    if (S.phase === "bidding" && S.turn === 0 && legal(S.sel.q, S.sel.d)) bid(0, S.sel.q, S.sel.d);
  });
  $("#call").addEventListener("click", () => {
    if (S.phase === "bidding" && S.turn === 0 && S.standing) call(0);
  });
  $("#next").addEventListener("click", () => {
    if (S.phase !== "showdown") return;
    if (S.round >= ROUNDS) finish(); else newRound();
  });
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key)) { pickDigit(Number(e.key)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); stepCount(1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); stepCount(-1); }
    else if (e.key === "c" || e.key === "C") { $("#call").click(); }
    else if (e.key === "Enter" && !e.target.closest("button")) {
      e.preventDefault();
      if (!$("#next").hidden) $("#next").click(); else $("#bid").click();
    }
  });

  // ------------------------------------------------------------------ drawing
  function render() {
    const yourTurn = S.phase === "bidding" && S.turn === 0;
    const showing = S.phase === "showdown";
    const d0 = S.standing ? S.standing.d : -1;
    $("#seats").innerHTML = S.players.map((p, i) => {
      const cells = S.hands[i].map((x) => {
        if (i === 0 || showing) return `<span class="is-shown${showing && x === d0 ? " is-match" : ""}">${x}</span>`;
        return `<span aria-hidden="true">·</span>`;
      }).join("");
      const turn = S.phase === "bidding" && S.turn === i;
      const chips = S.chips[i] > 0 ? `+${S.chips[i]}` : S.chips[i] < 0 ? `−${-S.chips[i]}` : "0";
      return `<li class="seat${turn ? " is-turn" : ""}">
        <span class="seat__who"><b>${p.name}</b><span>${p.note}</span></span>
        <span class="hid" aria-label="${i === 0 || showing ? "Serial " + S.hands[i].join("") : "Serial hidden"}">${cells}</span>
        <span class="seat__chips" aria-label="${p.name} chips ${chips}">${chips}</span>
        <span class="seat__act">${turn ? (i === 0 ? "Your turn" : "Thinking…") : p.last || ""}</span>
      </li>`;
    }).join("");
    $("#turn-note").textContent = showing ? "showdown" : yourTurn ? "your turn" : `${S.players[S.turn].name} to act`;

    $("#serial").innerHTML = S.hands[0].map((x) => {
      const match = showing && x === d0, sel = yourTurn && x === S.sel.d;
      return `<span class="${match ? "is-match" : sel ? "is-sel" : ""}">${x}</span>`;
    }).join("");
    $("#q").textContent = S.sel.q;
    document.querySelectorAll("#keypad .g-key").forEach((b) => {
      const d = Number(b.dataset.d), on = d === S.sel.d && yourTurn;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", String(on));
      b.disabled = !yourTurn || !legal(Math.max(minLegal(d), 1), d);
    });
    const canBid = yourTurn && anyRaise() && legal(S.sel.q, S.sel.d);
    $("#bid").disabled = !canBid;
    $("#bid").textContent = yourTurn && anyRaise() ? `Bid ${bidText(S.sel.q, S.sel.d)}` : "Bid";
    $("#call").disabled = !(yourTurn && S.standing);
    $("#q-up").disabled = !yourTurn || S.sel.q >= total();
    $("#q-down").disabled = !yourTurn || S.sel.q <= minLegal(S.sel.d);
    const c = S.chips[0];
    $("#chips").textContent = c > 0 ? `+${c}` : c < 0 ? `−${-c}` : "0";
    $("#chips").className = Kit.cls(c);

    let odds = "";
    if (yourTurn) {
      const st = stateFor(0);
      const pSel = SerialBluffBots.pAtLeast(st, S.sel.q, S.sel.d, 0);
      odds = anyRaise() ? `Your bid <b>${bidText(S.sel.q, S.sel.d)}</b> is true ${pct(pSel)} of the time, counting only your own serial.` : "No higher bid exists: you have to call.";
      if (S.standing) {
        const pS = SerialBluffBots.pAtLeast(st, S.standing.q, S.standing.d, 0);
        odds += ` The standing bid <b>${bidText(S.standing.q, S.standing.d)}</b>: ${pct(pS)}.`;
      } else {
        odds += " You open, so you must bid.";
      }
    } else if (S.phase === "bidding") {
      odds = "Wait for your turn. The bids so far are on the right.";
    } else if (showing) {
      odds = "";
    }
    $("#odds").innerHTML = odds;
  }

  // ------------------------------------------------------------------ the end
  function finish() {
    S.phase = "over";
    const mine = S.chips[0];
    const rec = Kit.best(SLUG, mine, true);
    $("#best").textContent = Kit.signed(rec.best, 0);
    const order = S.players.map((p, i) => ({ name: p.name, chips: S.chips[i], i })).sort((a, b) => b.chips - a.chips);
    const rank = 1 + S.chips.filter((c) => c > mine).length;
    const tied = S.chips.filter((c) => c === mine).length > 1;
    const ord = ["", "first", "second", "third", "fourth", "fifth"][rank];
    const fmt = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0");
    const rows = order.map((o) => `<tr><td>${o.name}</td><td class="num">${fmt(o.chips)}</td></tr>`).join("");
    const st = S.stats;
    const others = total() - DIGITS;
    const ex = SerialBluffBots.pAtLeast({ players: n(), digits: DIGITS, me: 0, hand: [7, 7, 1, 2, 3, 4, 5, 6], bids: [] }, 4, 7, 0);
    const ex2 = SerialBluffBots.pAtLeast({ players: n(), digits: DIGITS, me: 0, hand: [7, 7, 1, 2, 3, 4, 5, 6], bids: [] }, 5, 7, 0);
    const res = $("#result");
    res.innerHTML = `
      <h2>${tied ? `You tied for ${ord} of ${n()}` : rank === 1 ? "You finished first" : `You finished ${ord} of ${n()}`}</h2>
      <p class="g-score">Your chips<b>${fmt(mine)}</b>${rec.isNew ? "A new best on this device." : `Best on this device: ${fmt(rec.best)}.`}</p>
      <table><thead><tr><th>Player</th><th class="num">Chips</th></tr></thead><tbody>${rows}</tbody></table>
      <p>Your bids were called ${st.bidsCalled} time${st.bidsCalled === 1 ? "" : "s"} and held ${st.bidsHeld}. You called ${st.calls} time${st.calls === 1 ? "" : "s"} and caught ${st.callsWon} bluff${st.callsWon === 1 ? "" : "s"}.</p>
      <div class="g-learn">
        <h3>What this is about</h3>
        <p>Each digit you can't see shows any given number one time in ten, so the other ${others} digits hold ${(others / 10).toFixed(1)} of any digit on average. A bid is a claim about your count plus theirs. Holding two 7s, four 7s is true about ${pct(ex)} of the time and five 7s about ${pct(ex2)}: the odds fall fast as the count rises.</p>
        <p>Bids also carry information. Players tend to bid digits they hold, so a bid on 7s makes more 7s likely, which is what the bots assume. Quant and Rock lean on it, Mimic leans on it hardest, and Bluffer bids digits it doesn't hold to exploit it. Calling wins whenever the standing bid is less likely than not; raising only costs you if someone calls you, so a raise you're fairly sure of is often better than a marginal call.</p>
      </div>
      <button class="g-key g-key--go" id="again">Play again</button>`;
    res.classList.add("is-on");
    $("#again").addEventListener("click", () => {
      res.classList.remove("is-on");
      $("#table").hidden = true;
      $("#setup").hidden = false;
      S.phase = "setup";
      window.scrollTo({ top: 0 });
      $("#start").focus();
    });
    res.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
})();

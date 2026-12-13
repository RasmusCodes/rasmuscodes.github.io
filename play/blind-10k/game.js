// Blind 10-K: match four anonymous filings to four companies. Data: data.js, built from SEC XBRL company facts.
(() => {
  "use strict";
  const K = window.Kit;
  const D = window.BLIND10K;
  const SLUG = "blind-10k";
  const ROUNDS = 6;
  const L = ["A", "B", "C", "D"];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // How each industry group reads in a round title: [plural noun for a pair round, sentence for an all-four round].
  const FAM = {
    shops: ["shops or restaurants", "all four are shops or restaurants"],
    brands: ["consumer brands", "all four are consumer brands"],
    tech: ["tech companies", "all four are in tech and software"],
    chips: ["chipmakers", "all four are chipmakers"],
    health: ["health-care companies", "all four are in health care"],
    media: ["media or marketplace companies", "all four are media companies or online marketplaces"],
    heavy: ["industrial, energy or transport companies", "all four are in industry, energy or transport"],
    yield: ["utilities, telecoms, hotel groups or landlords", "all four are utilities, telecoms, hotel groups or landlords"],
  };

  const params = new URLSearchParams(location.search);
  const seed0 = params.has("seed") ? Number(params.get("seed")) >>> 0 : ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  let rand = K.rng(seed0);

  const $ = (id) => document.getElementById(id);
  const ui = {
    rn: $("rn"), matched: $("matched"), best: $("best"), title: $("round-title"), score: $("round-score"),
    head: $("fil-head"), body: $("fil-body"), names: $("names"), check: $("check"), clear: $("clear"),
    next: $("next"), hint: $("hint"), tells: $("tells"), result: $("result"), src: $("src"),
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // Formatting
  const pc = (v, d = 1) => (v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(d) + "%";
  const pcs = (v, d = 1) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(d) + "%";
  const bn = (v) => "$" + (v >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(1)) + "bn";
  const month = (end) => { const [y, m] = end.split("-").map(Number); return `${MONTHS[m - 1]} ${y}`; };
  const marginWord = (c) => (c.pretax ? "Pre-tax margin" : "Operating margin");

  const ROWS = [
    { label: "Year ended", cell: (c) => [month(c.end)] },
    { label: "Revenue", cell: (c) => [bn(c.rev)] },
    { label: "Revenue growth", cell: (c) => [pcs(c.g), c.g < 0 ? "neg" : ""] },
    { label: "Operating margin", cell: (c) => [c.pretax ? `${pc(c.om)}<small>pre-tax</small>` : pc(c.om), c.om < 0 ? "neg" : ""] },
    { label: "R&amp;D ÷ revenue", cell: (c) => (c.rd > 0 ? [pc(c.rd)] : ["no line", "dim"]) },
    { label: "Capex ÷ revenue", cell: (c) => [pc(c.capex)] },
    { label: "Revenue ÷ assets", cell: (c) => [c.turn.toFixed(2) + "×"] },
    { label: "Cash ÷ assets", cell: (c) => [pc(c.cash)] },
    { label: "Equity ÷ assets", cell: (c) => [pc(c.eq), c.eq < 0 ? "neg" : ""] },
    { label: "Dividends ÷ net income", cell: (c) => (c.pay === 0 ? ["none", "dim"] : c.pay < 0 ? ["n/m<small>net loss</small>", "neg"] : [pc(c.pay, 0)]) },
  ];

  // The one-line "tell" on the reveal: the measure where this company stands furthest from the other three.
  const SCALE = { g: 0.06, om: 0.05, rd: 0.03, capex: 0.05, turn: 0.25, cash: 0.05, eq: 0.1, pay: 0.15, rev: 0.35 };
  const val = (c, k) => (k === "rev" ? Math.log(c.rev) : k === "pay" ? Math.max(0, c.pay) : c[k]);
  const sentence = (c, k, hi) => {
    switch (k) {
      case "g":
        if (hi) return `Revenue grew ${pcs(c.g)}, the fastest of the four.`;
        return c.g < 0 ? `Revenue fell ${pc(-c.g)}, the weakest of the four.` : `Revenue grew just ${pcs(c.g)}, the slowest of the four.`;
      case "om":
        if (hi) return `${marginWord(c)} of ${pc(c.om)}, the widest of the four.`;
        return c.om < 0 ? `${c.pretax ? "A pre-tax" : "An operating"} loss of ${pc(-c.om)} of revenue.` : `${marginWord(c)} of ${pc(c.om)}, the thinnest of the four.`;
      case "rd":
        if (hi) return `Spent ${pc(c.rd)} of revenue on R&D, the most of the four.`;
        return c.rd === 0 ? "The only one of the four with no R&D line." : `Spent ${pc(c.rd)} of revenue on R&D, the least of the four.`;
      case "capex":
        return hi ? `Capex came to ${pc(c.capex)} of revenue, the heaviest of the four.` : `Capex came to just ${pc(c.capex)} of revenue, the lightest of the four.`;
      case "turn":
        return hi ? `Sales were ${c.turn.toFixed(2)}× its assets, the fastest turnover of the four.` : `Sales were only ${c.turn.toFixed(2)}× its assets, the most asset-heavy of the four.`;
      case "cash":
        return hi ? `Held ${pc(c.cash)} of its assets as cash, the most of the four.` : `Held just ${pc(c.cash)} of its assets as cash, the least of the four.`;
      case "eq":
        if (hi) return `Equity was ${pc(c.eq)} of assets, the most of the four.`;
        return c.eq < 0 ? `Equity was below zero: ${pc(c.eq)} of assets.` : `Equity was only ${pc(c.eq)} of assets, the least of the four.`;
      case "pay":
        if (hi) return `Paid out ${pc(c.pay, 0)} of net income as dividends, the most of the four.`;
        if (c.pay < 0) return "Kept paying a dividend through a net loss.";
        return c.pay === 0 ? "The only one of the four paying no dividend." : `Paid out just ${pc(c.pay, 0)} of net income, the least of the four.`;
      case "rev":
        return hi ? `The biggest of the four by revenue: ${bn(c.rev)}.` : `The smallest of the four by revenue: ${bn(c.rev)}.`;
      default:
        return "";
    }
  };
  const tellFor = (c, set) => {
    let top = null;
    for (const k of Object.keys(SCALE)) {
      const v = val(c, k);
      const others = set.filter((o) => o !== c).map((o) => val(o, k));
      const up = v - Math.max(...others);
      const down = Math.min(...others) - v;
      const gap = Math.max(up, down) / SCALE[k];
      if (gap > 0 && (!top || gap > top.gap)) top = { k, gap, hi: up > 0 };
    }
    return top ? sentence(c, top.k, top.hi) : "";
  };

  // A game: rounds 1-2 mix four industries, 3-4 pair two, 5-6 keep all four in one. No company twice.
  const shuffle = (a) => {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    return b;
  };
  const byFam = {};
  D.companies.forEach((c) => (byFam[c.fam] = byFam[c.fam] || []).push(c));
  const plan = () => {
    const used = new Set();
    const left = (f) => byFam[f].filter((c) => !used.has(c.t));
    const take = (f, n) => { const got = shuffle(left(f)).slice(0, n); got.forEach((c) => used.add(c.t)); return got; };
    const fams = Object.keys(byFam);
    const rounds = [];
    for (let r = 0; r < 2; r++) {
      const f = shuffle(fams.filter((x) => left(x).length >= 1)).slice(0, 4);
      rounds.push({ kind: "mix", fams: f, cos: f.flatMap((x) => take(x, 1)) });
    }
    for (let r = 0; r < 2; r++) {
      const f = shuffle(fams.filter((x) => left(x).length >= 2)).slice(0, 2);
      rounds.push({ kind: "pair", fams: f, cos: f.flatMap((x) => take(x, 2)) });
    }
    const done = new Set();
    for (let r = 0; r < 2; r++) {
      const f = shuffle(fams.filter((x) => !done.has(x) && left(x).length >= 4))[0];
      done.add(f);
      rounds.push({ kind: "same", fams: [f], cos: take(f, 4) });
    }
    return rounds.map((r) => ({ ...r, cos: shuffle(r.cos), names: shuffle(r.cos) }));
  };
  const titleOf = (r) => {
    if (r.kind === "mix") return "four different industries";
    if (r.kind === "pair") return `two ${FAM[r.fams[0]][0]} and two ${FAM[r.fams[1]][0]}`;
    return FAM[r.fams[0]][1];
  };

  // State
  let game, ri, assign, pickName, pickCol, checked, total, scores;

  const start = () => {
    game = plan();
    ri = 0; total = 0; scores = [];
    ui.result.classList.remove("is-on");
    ui.result.innerHTML = "";
    beginRound();
  };
  const beginRound = () => {
    assign = [null, null, null, null];
    pickName = null; pickCol = null; checked = false;
    ui.tells.hidden = true; ui.tells.innerHTML = "";
    ui.check.hidden = false; ui.clear.hidden = false; ui.next.hidden = true;
    const r = game[ri];
    ui.title.textContent = `Round ${ri + 1} of ${ROUNDS}: ${titleOf(r)}`;
    ui.score.textContent = "";
    renderBody();
    update();
  };

  const renderBody = () => {
    const r = game[ri];
    ui.body.innerHTML = ROWS.map((row) => `<tr><th scope="row">${row.label}</th>${r.cos.map((c) => {
      const [txt, cl] = row.cell(c);
      return `<td${cl ? ` class="${cl}"` : ""}>${txt}</td>`;
    }).join("")}</tr>`).join("");
  };

  const renderHead = () => {
    const r = game[ri];
    ui.head.innerHTML = `<tr><th scope="col" class="fil__lab"><span class="sr-only">Measure</span></th>${r.cos.map((c, col) => {
      const guess = assign[col] === null ? null : r.names[assign[col]];
      if (checked) {
        const ok = guess.t === c.t;
        return `<th scope="col"><button class="slot ${ok ? "is-right" : "is-wrong"}" disabled aria-label="Filing ${L[col]}: ${esc(c.name)}${ok ? ", your match was right" : `, you said ${esc(guess.name)}`}">` +
          `<span class="slot__id">${L[col]} ${ok ? "✓" : "✗"}</span><span class="slot__bar">${esc(c.name)}${ok ? "" : `<s>${esc(guess.name)}</s>`}</span></button></th>`;
      }
      const cls = ["slot", guess ? "is-filled" : "", pickCol === col ? "is-picked" : ""].join(" ").trim();
      const label = guess ? `Filing ${L[col]}: your pick is ${guess.name}` : `Filing ${L[col]}: no company yet`;
      return `<th scope="col"><button class="${cls}" data-col="${col}" aria-pressed="${pickCol === col}" aria-label="${esc(label)}">` +
        `<span class="slot__id">${L[col]}</span><span class="slot__bar">${guess ? esc(guess.name) : ""}</span></button></th>`;
    }).join("")}</tr>`;
  };

  const renderNames = () => {
    const r = game[ri];
    ui.names.innerHTML = r.names.map((c, i) => {
      const at = assign.indexOf(i);
      const cls = ["g-key", pickName === i ? "" : "g-key--dark", "name", pickName === i ? "is-picked" : "", at >= 0 ? "is-placed" : ""].join(" ").replace(/\s+/g, " ").trim();
      return `<button class="${cls}" data-n="${i}" aria-pressed="${pickName === i}"${checked ? " disabled" : ""}>` +
        `<kbd>${i + 1}</kbd>${esc(c.name)}${at >= 0 ? `<span class="at">${L[at]}</span>` : ""}</button>`;
    }).join("");
  };

  const hint = () => {
    const r = game[ri];
    if (checked) return "";
    if (pickName !== null) return `Now pick the filing for <b>${esc(r.names[pickName].name)}</b>.`;
    if (pickCol !== null) return `Now pick the company for filing <b>${L[pickCol]}</b>.`;
    if (assign.every((a) => a !== null)) return "All four placed. Check when you're ready.";
    return "Pick a company, then the filing it belongs to.";
  };

  const update = () => {
    renderHead();
    renderNames();
    ui.hint.innerHTML = hint();
    ui.check.disabled = checked || assign.some((a) => a === null);
    ui.rn.textContent = String(ri + 1);
    ui.matched.textContent = String(total);
    const b = K.peekBest(SLUG);
    ui.best.textContent = b === null ? "none yet" : `${b}/24`;
  };

  const place = (col, ni) => {
    for (let c = 0; c < 4; c++) if (assign[c] === ni) assign[c] = null;
    assign[col] = ni;
    pickName = null; pickCol = null;
    update();
  };
  const onName = (ni) => {
    if (checked) return;
    if (pickCol !== null) { place(pickCol, ni); return; }
    pickName = pickName === ni ? null : ni;
    update();
  };
  const onCol = (col) => {
    if (checked) return;
    if (pickName !== null) { place(col, pickName); return; }
    if (assign[col] !== null) {
      // Lift the name out of this filing so it can go somewhere else.
      pickName = assign[col];
      assign[col] = null;
      update();
      return;
    }
    pickCol = pickCol === col ? null : col;
    update();
  };

  const check = () => {
    if (checked || assign.some((a) => a === null)) return;
    checked = true;
    const r = game[ri];
    const right = r.cos.filter((c, col) => r.names[assign[col]].t === c.t).length;
    scores.push(right);
    total += right;
    ui.score.textContent = `${right} of 4 right`;
    ui.tells.innerHTML = r.cos.map((c, col) => {
      const guess = r.names[assign[col]];
      const ok = guess.t === c.t;
      return `<li><span class="lt ${ok ? "ok" : "bad"}">${L[col]}</span><div><b>${esc(c.name)}</b> <span class="what">${esc(c.what)}.</span>` +
        `<span class="tell">${esc(tellFor(c, r.cos))}</span>` +
        (c.note ? `<span class="note">${esc(c.note)}</span>` : "") +
        (ok ? "" : `<span class="yours">You had ${esc(guess.name)} here.</span>`) + `</div></li>`;
    }).join("");
    ui.tells.hidden = false;
    ui.check.hidden = true; ui.clear.hidden = true;
    ui.next.hidden = false;
    ui.next.textContent = ri + 1 < ROUNDS ? "Next round" : "See my score";
    update();
    K.flash(ui.score.parentElement, right >= 3);
    ui.next.focus({ preventScroll: true });
  };

  const next = () => {
    if (!checked) return;
    if (ri + 1 < ROUNDS) { ri += 1; beginRound(); ui.title.scrollIntoView({ block: "nearest" }); return; }
    finish();
  };

  const finish = () => {
    const b = K.best(SLUG, total);
    update();
    const head = total === 24 ? "Every filing named." : total >= 20 ? "Sharp reading." : total >= 14 ? "A solid read." :
      total >= 8 ? "Better than guessing." : "The filings won this one.";
    const rows = game.map((r, i) => `<tr><td>${i + 1}</td><td>${r.cos.map((c) => esc(c.name)).join(", ")}</td><td class="num">${scores[i]} of 4</td></tr>`).join("");
    ui.result.innerHTML = `
      <p class="g-score">You matched<b>${total} of 24</b>${b.isNew && b.prev !== null ? "A new best." : b.prev !== null ? `Your best is ${b.best}.` : ""}</p>
      <h2>${head}</h2>
      <p>Matching at random averages 6 of 24: one per round.</p>
      <table><thead><tr><th>Round</th><th>Companies</th><th class="num">Matched</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="g-learn">
        <h3>Reading a filing blind</h3>
        <p>Margins show pricing power. Nvidia kept 60 cents of operating profit from each dollar of sales; Costco kept under 4 cents and made it up on volume, selling more than three times its assets in a year. Landlords and utilities sit at the other end: under a quarter of a dollar of sales per dollar of assets, with much of the profit paid out as dividends.</p>
        <p>Equity below zero is rarely distress here. McDonald's, Starbucks and Lowe's got there by handing back more cash through buybacks and dividends than they earned, year after year, and borrowing the difference. R&amp;D and capex show where the money goes next: Meta put more than a quarter of its revenue into each.</p>
        <p>The same reading drives my <a href="/projects/forensic-accounting-screen/">forensic accounting screen</a> and the model behind my <a href="/research/netflix-investment-memo/">Netflix memo</a>.</p>
      </div>
      <button class="g-key g-key--go" id="again">Play again</button>`;
    ui.result.classList.add("is-on");
    $("again").addEventListener("click", () => { rand = K.rng((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0); start(); ui.title.scrollIntoView({ block: "nearest" }); });
    ui.result.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };

  // Wiring
  ui.head.addEventListener("click", (e) => { const b = e.target.closest("button[data-col]"); if (b) onCol(Number(b.dataset.col)); });
  ui.names.addEventListener("click", (e) => { const b = e.target.closest("button[data-n]"); if (b) onName(Number(b.dataset.n)); });
  ui.check.addEventListener("click", check);
  ui.next.addEventListener("click", next);
  ui.clear.addEventListener("click", () => { if (checked) return; assign = [null, null, null, null]; pickName = null; pickCol = null; update(); });
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    const onButton = e.target && e.target.closest && e.target.closest("button, a, input");
    if (k === "enter") {
      if (onButton) return;
      if (!checked) check(); else next();
      e.preventDefault();
      return;
    }
    if (k === "escape") { pickName = null; pickCol = null; if (!checked) update(); return; }
    const col = L.map((x) => x.toLowerCase()).indexOf(k);
    if (col >= 0) { onCol(col); return; }
    if (/^[1-4]$/.test(k)) onName(Number(k) - 1);
  });

  // Source line, from the data itself.
  const ends = D.companies.map((c) => c.end).sort();
  ui.src.textContent = `Source: each company's latest 10-K, via SEC XBRL company facts. Fiscal years ended ${month(ends[0])} to ${month(ends[ends.length - 1])}; ${D.companies.length} companies in the deck.`;

  start();
})();

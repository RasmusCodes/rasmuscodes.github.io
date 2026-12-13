// Mistake Trainer controller: drill modes, grading against the precomputed engine grades, sessions and progress.
(() => {
  const DATA = window.TRAINER_DATA;
  const $ = (s) => document.querySelector(s);
  const SESSION = 20;
  const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

  const allowed = (p) => p.type === "mistake" && p.kind === "allowed";
  const MODES = {
    daily: { label: "Daily mix", blurb: "Reviews that are due come first, then new positions, weighted toward the patterns you allow most often." },
    threat: { label: "Spot the threat", source: allowed,
              blurb: "You see the move you played in the game. Play your opponent's reply that punishes it." },
    safe: { label: "Find a safe move", source: allowed,
            blurb: "The position just before one of your blunders. Find any move that holds." },
    judge: { label: "Safe or blunder?", source: allowed,
             blurb: "A candidate move is shown with a blue arrow. Decide quickly: does it hold, or does it allow a tactic?" },
    missed: { label: "Missed shots", source: (p) => p.type === "mistake" && p.kind === "missed",
              blurb: "Your opponent had just gone wrong and you missed it. Find the strongest move." },
    opening: { label: "Opening fixes", source: (p) => p.type === "opening",
               blurb: "Positions you reach again and again where your usual move costs points. Find a better move." },
  };
  const DRILLS = ["threat", "safe", "judge", "missed", "opening"];
  const TIME_LIMIT = { threat: 20, safe: 30, judge: 10, missed: 30, opening: 15 };
  const THEMES = {
    "knight-fork": { label: "Knight forks", allowed: "Check every square their knights can reach in one move.", missed: "A knight jump can hit two targets." },
    fork: { label: "Forks (queen, bishop, pawn, rook)", allowed: "Look for one enemy move that hits two of your pieces, or your king and a piece.", missed: "One move can attack two things at once." },
    pin: { label: "Pins", allowed: "Is one of your pieces stuck in front of your king, queen or rook on a line?", missed: "One of their pieces is stuck in front of a bigger one." },
    skewer: { label: "Skewers", allowed: "Your king or queen sits on a line with another of your pieces behind it.", missed: "Attack the big piece and win the one behind it." },
    mate: { label: "Mating attacks", allowed: "Count every check your opponent gets after your move.", missed: "Look at forcing checks against their king." },
    "back-rank": { label: "Back-rank mates", allowed: "Does your king have an escape square off the back rank?", missed: "Their king has no escape square." },
    discovered: { label: "Discovered attacks", allowed: "A piece moving out of the way can uncover an attack on you.", missed: "Move one piece to unmask another." },
    hanging: { label: "Hanging pieces", allowed: "After your move, which of your pieces is undefended or attacked too often?", missed: "Something of theirs is simply loose." },
    promotion: { label: "Promotions", allowed: "Watch passed pawns close to promotion.", missed: "A pawn is close to queening." },
    opening: { label: "Openings", allowed: "", missed: "" },
  };

  const els = {
    modes: $("#modes"), theme: $("#theme"), clock: $("#clock-toggle"), statsBtn: $("#stats-btn"),
    title: $("#prompt-title"), sub: $("#prompt-sub"), chips: $("#chips"), context: $("#context"),
    timer: $("#timer"), judge: $("#judge"), feedback: $("#feedback"), lines: $("#lines"),
    hint: $("#hint-btn"), answer: $("#answer-btn"), retry: $("#retry-btn"), next: $("#next-btn"),
    session: $("#session"), flip: $("#flip-btn"), stats: $("#stats"), statsBody: $("#stats-body"),
  };
  const board = new Board($("#board"), { onMove: (uci) => onMove(uci) });
  const S = { mode: SRS.setting("mode") || "daily", queue: [], i: 0, results: [], cur: null, timers: [] };

  // ---------------------------------------------------------------- helpers
  const cid = (p, mode) => `${p.id}|${mode}`;
  const sqs = (uci) => (uci ? [uci.slice(0, 2), uci.slice(2, 4)] : []);
  const side = (c) => (c === "w" ? "White" : "Black");
  const pct = (x) => `${Math.round(x * 100)}%`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const later = (fn, ms) => { const t = setTimeout(fn, ms); S.timers.push(t); return t; };
  function clearTimers() { S.timers.forEach(clearTimeout); S.timers = []; if (S.tick) clearInterval(S.tick); S.tick = null; }

  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function priority(p) {
    const ex = (DATA.excess[p.theme] || 0) / 100;
    const weight = p.type === "opening" ? 1.3 : p.kind === "allowed" ? 1 + ex : 1;
    const ageYears = p.meta && p.meta.date ? (Date.now() - Date.parse(p.meta.date)) / (365 * SRS.DAY) : 1;
    return weight * (0.6 + 0.4 / (1 + ageYears)) * (0.75 + 0.5 * Math.random());
  }

  // Tokens for a line with move numbers, each carrying the position after it.
  function lineTokens(basePos, line) {
    let pos = basePos;
    return line.map(([uci, san], i) => {
      const label = pos.turn === "w" ? `${pos.fullmove}.${san}` : i === 0 ? `${pos.fullmove}...${san}` : san;
      pos = ChessLite.applyUci(pos, uci);
      return { label, pos, uci };
    });
  }

  // ---------------------------------------------------------------- queue
  function buildQueue() {
    const theme = els.theme.value, now = Date.now();
    const modes = S.mode === "daily" ? DRILLS : [S.mode];
    const due = [], fresh = [], seen = [];
    for (const m of modes) {
      for (const p of DATA.puzzles) {
        if (!MODES[m].source(p) || (theme !== "all" && p.theme !== theme)) continue;
        const card = SRS.get(cid(p, m)), it = { p, mode: m };
        if (!card) fresh.push(it); else if (card.due <= now) due.push(it); else seen.push(it);
      }
    }
    due.sort((a, b) => SRS.get(cid(a.p, a.mode)).due - SRS.get(cid(b.p, b.mode)).due);
    fresh.forEach((it) => { it.pr = priority(it.p); });
    fresh.sort((a, b) => b.pr - a.pr);
    let picked = [];
    const reviews = due.slice(0, S.mode === "daily" ? 14 : SESSION);
    const nFresh = SESSION - reviews.length;
    if (S.mode === "daily") {
      // a blunder is introduced as "spot the threat"; the harder drills of it unlock once that card reached box 2
      const unlocked = (it) => !["safe", "judge"].includes(it.mode) || (SRS.get(cid(it.p, "threat"))?.box ?? 0) >= 2;
      const share = { threat: 0.45, missed: 0.15, judge: 0.15, safe: 0.15, opening: 0.1 };
      for (const [m, s] of Object.entries(share)) {
        picked.push(...fresh.filter((it) => it.mode === m && unlocked(it)).slice(0, Math.ceil(nFresh * s)));
      }
      picked = shuffle(picked).slice(0, nFresh);
      if (picked.length < nFresh) picked.push(...fresh.filter((it) => it.mode === "threat" && !picked.includes(it)).slice(0, nFresh - picked.length));
    } else {
      picked = fresh.slice(0, nFresh);
    }
    let queue = [...reviews, ...picked];
    if (queue.length < SESSION) {
      seen.sort((a, b) => SRS.get(cid(a.p, a.mode)).box - SRS.get(cid(b.p, b.mode)).box || Math.random() - 0.5);
      queue.push(...seen.slice(0, SESSION - queue.length));
    }
    if (S.mode === "daily") queue = shuffle(queue);
    return queue;
  }

  function startRound() {
    clearTimers();
    S.queue = buildQueue();
    S.i = 0;
    S.results = [];
    if (!S.queue.length) {
      board.setLegal(null);
      els.title.textContent = "Nothing to practise with this filter";
      els.sub.textContent = "Pick another theme or drill.";
      els.feedback.innerHTML = "";
      return;
    }
    show(S.queue[0]);
  }

  // ---------------------------------------------------------------- showing a card
  function resetPanel() {
    els.feedback.className = "feedback";
    els.feedback.innerHTML = "";
    els.lines.innerHTML = "";
    els.judge.classList.add("hidden");
    els.timer.textContent = "";
    els.timer.className = "timer";
    els.next.disabled = true;
    els.retry.classList.add("hidden");
    els.hint.disabled = false;
    els.answer.disabled = false;
  }

  function show(item, retry = false) {
    clearTimers();
    resetPanel();
    const p = item.p;
    S.cur = { ...item, done: false, hinted: false, recorded: retry ? true : false, pos0: ChessLite.parseFen(p.fen) };
    board.setOrientation(p.color);
    board.setArrows([]);
    renderChips(p, item.mode);
    renderContext(p, false);
    ({ threat: setupThreat, safe: setupSafe, judge: setupJudge, missed: setupMissed, opening: setupOpening })[item.mode](p);
    els.hint.disabled = item.mode === "judge";
    updateSession();
  }

  function renderChips(p, mode) {
    const t = THEMES[p.theme] || { label: p.theme };
    const card = SRS.get(cid(p, mode));
    const status = !card ? "new" : card.box >= 4 ? "mature" : card.box >= 2 ? "review" : "learning";
    els.chips.innerHTML = `<span class="chip mode">${MODES[mode].label}</span>` +
      `<span class="chip">${esc(t.label)}</span><span class="chip ${status}">${status}</span>`;
  }

  function renderContext(p, revealed) {
    if (p.type === "opening") {
      const m = p.meta;
      els.context.innerHTML = `Reached <b>${m.times}</b> times in your games · you scored <b>${pct(m.score)}</b> ` +
        `(rating-expected ${pct(m.expected)})` + (revealed && m.url ? ` · <a href="${esc(m.url)}" target="_blank" rel="noopener">example game</a>` : "");
      return;
    }
    const m = p.meta;
    const site = m.site === "lichess" ? "lichess" : "chess.com";
    const clock = m.clock != null ? ` · your clock ${Math.floor(m.clock / 60)}:${String(m.clock % 60).padStart(2, "0")}` : "";
    const res = { W: "won", L: "lost", D: "drawn" }[m.result] || "";
    els.context.innerHTML = `${esc(m.date)} · ${site} ${esc(m.speed)} ${esc(m.tc)}${m.opp ? ` · vs ${esc(m.opp)}` : ""}` +
      `${m.oppRating ? ` (${m.oppRating})` : ""}${clock}` +
      (revealed ? `<br>In the game you played <b>${esc(p.moveNo + p.playedSan)}</b> after ${m.spent ?? "?"}s ` +
        `(Win% ${m.wpBefore} → ${m.wpAfter}); the game was ${res}.` +
        (m.url ? ` <a href="${esc(m.url)}" target="_blank" rel="noopener">Open the game</a>` +
        (m.site === "chesscom" ? ` (move ${esc(p.moveNo)})` : "") : "") : "");
  }

  function setPrompt(title, sub) { els.title.textContent = title; els.sub.textContent = sub; }

  function startTimer(mode) {
    if (!els.clock.checked) return;
    const limit = TIME_LIMIT[mode];
    const t0 = Date.now();
    const draw = () => {
      const left = Math.max(0, limit - (Date.now() - t0) / 1000);
      els.timer.textContent = `${left.toFixed(0)}s`;
      els.timer.className = "timer" + (left < 5 ? " low" : "");
      if (left <= 0 && !S.cur.done) { clearInterval(S.tick); S.tick = null; timeUp(); }
    };
    draw();
    S.tick = setInterval(draw, 250);
  }

  // ---------------------------------------------------------------- drills
  function setupThreat(p) {
    const pos0 = S.cur.pos0;
    setPrompt(`You played ${p.moveNo}${p.playedSan}`, "What does it allow? You now move your opponent's pieces: play the reply that punishes it.");
    board.setPosition(pos0);
    board.setMarks({ lastMove: sqs(p.prev) });
    board.setArrows([{ from: p.played.slice(0, 2), to: p.played.slice(2, 4), color: "red" }]);
    board.setLegal(null);
    later(() => {
      const pos1 = ChessLite.applyUci(pos0, p.played);
      S.cur.pos1 = pos1;
      board.setPosition(pos1);
      board.setMarks({ lastMove: sqs(p.played) });
      board.setArrows([]);
      board.setLegal(p.replies.map((r) => r[0]));
      startTimer("threat");
    }, 1100);
  }

  function setupSafe(p) {
    setPrompt(`${side(p.color)} to move: find a safe move`, "In the game, a natural-looking move here lost to a tactic. Find any move that holds.");
    board.setPosition(S.cur.pos0);
    board.setMarks({ lastMove: sqs(p.prev) });
    board.setLegal(p.moves.map((m) => m[0]));
    startTimer("safe");
  }

  function setupJudge(p) {
    const best = p.moves[0][2];
    const safe = p.moves.filter((m) => m[2] >= best - 3 && m[0] !== p.played);
    const blunder = Math.random() < 0.5 || !safe.length;
    const c = blunder ? [p.played, p.playedSan] : safe[Math.floor(Math.random() * Math.min(3, safe.length))];
    S.cur.cand = { uci: c[0], san: c[1], blunder };
    setPrompt(`Is ${p.moveNo}${c[1]} safe?`, "Blue arrow = the candidate move. Does it hold, or does it allow a tactic? (keys: S / B)");
    board.setPosition(S.cur.pos0);
    board.setMarks({ lastMove: sqs(p.prev) });
    board.setArrows([{ from: c[0].slice(0, 2), to: c[0].slice(2, 4), color: "blue" }]);
    board.setLegal(null);
    els.judge.classList.remove("hidden");
    startTimer("judge");
  }

  function setupMissed(p) {
    setPrompt(`${side(p.color)} to move: find the strongest move`, "Your opponent's last move (highlighted) was a mistake. Punish it.");
    board.setPosition(S.cur.pos0);
    board.setMarks({ lastMove: sqs(p.prev) });
    board.setLegal(p.moves.map((m) => m[0]));
    startTimer("missed");
  }

  function setupOpening(p) {
    let pos = ChessLite.parseFen(START_FEN);
    board.setPosition(pos);
    board.setMarks({});
    board.setLegal(null);
    setPrompt("Opening: watch the moves…", p.line.map((m) => m[1]).join(" "));
    const step = Math.max(120, Math.min(300, 2400 / Math.max(1, p.line.length)));
    p.line.forEach(([uci], i) => later(() => {
      pos = ChessLite.applyUci(pos, uci);
      board.setPosition(pos);
      board.setMarks({ lastMove: sqs(uci) });
    }, (i + 1) * step));
    later(() => {
      const moveText = lineTokens(ChessLite.parseFen(START_FEN), p.line).map((t) => t.label).join(" ");
      setPrompt(`${side(p.color)} to move: find a good move`, moveText || "Starting position");
      board.setLegal((p.legal || p.moves).map((m) => m[0]));
      startTimer("opening");
    }, (p.line.length + 1) * step);
  }

  // ---------------------------------------------------------------- grading
  function onMove(uci) {
    const c = S.cur;
    if (!c || c.done) return;
    const p = c.p;
    if (c.mode === "threat") return gradeThreat(p, uci);
    if (c.mode === "safe") return gradeSafe(p, uci);
    if (c.mode === "missed") return gradeMissed(p, uci);
    if (c.mode === "opening") return gradeOpening(p, uci);
  }

  function gradeThreat(p, uci) {
    const r = p.replies.find((x) => x[0] === uci), best = p.replies[0];
    const ok = r[2] >= best[2] - 5;
    const pos1 = S.cur.pos1;
    if (ok) {
      board.setPosition(ChessLite.applyUci(pos1, uci));
      board.setMarks({ lastMove: sqs(uci), good: [uci.slice(2, 4)] });
      finish("ok", `<b>Yes: ${esc(r[1])}</b> punishes it. Your opponent's Win% after it: ${Math.round(r[2])}.` +
        (uci !== best[0] ? ` (${esc(best[1])} was the engine's first choice.)` : ""));
    } else {
      board.setPosition(pos1);
      board.setMarks({ lastMove: sqs(p.played), bad: [uci.slice(2, 4)] });
      board.setArrows([{ from: best[0].slice(0, 2), to: best[0].slice(2, 4), color: "green" },
                       { from: uci.slice(0, 2), to: uci.slice(2, 4), color: "red", opacity: 0.5 }]);
      finish("fail", `<b>${esc(r[1])}</b> lets you off the hook (their Win% ${Math.round(r[2])}). ` +
        `The punishment was <b>${esc(best[1])}</b> (their Win% ${Math.round(best[2])}).`);
    }
  }

  // Right answer: show the position after the move. Miss: back to the puzzle position, your move red, the answer green.
  function showHit(uci) {
    board.setPosition(ChessLite.applyUci(S.cur.pos0, uci));
    board.setMarks({ lastMove: sqs(uci), good: [uci.slice(2, 4)] });
  }

  function showMiss(uci, bestUci, lastMove) {
    board.setPosition(S.cur.pos0);
    board.setMarks({ lastMove: sqs(lastMove), bad: [uci.slice(2, 4)] });
    board.setArrows([{ from: bestUci.slice(0, 2), to: bestUci.slice(2, 4), color: "green" },
                     { from: uci.slice(0, 2), to: uci.slice(2, 4), color: "red", opacity: 0.55 }]);
  }

  function gradeSafe(p, uci) {
    const m = p.moves.find((x) => x[0] === uci), best = p.moves[0];
    const played = p.moves.find((x) => x[0] === p.played);
    const diff = best[2] - m[2];
    if (diff <= 10) {
      showHit(uci);
      finish("ok", `<b>${diff <= 5 ? "Good" : "Safe enough"}: ${esc(m[1])}</b> keeps Win% ${Math.round(m[2])}` +
        (uci !== best[0] ? ` (best: ${esc(best[1])}, ${Math.round(best[2])})` : "") +
        `. In the game you played <b>${esc(p.playedSan)}</b> (Win% ${Math.round(played[2])}).`);
    } else {
      showMiss(uci, best[0], p.prev);
      const same = uci === p.played ? " That's exactly the move you played in the game." : "";
      finish("fail", `<b>${esc(m[1])}</b> drops to Win% ${Math.round(m[2])}.${same} ` +
        `A move that holds: <b>${esc(best[1])}</b> (Win% ${Math.round(best[2])}).`);
    }
  }

  function gradeMissed(p, uci) {
    const m = p.moves.find((x) => x[0] === uci), best = p.moves[0];
    const played = p.moves.find((x) => x[0] === p.played);
    const ok = m[2] >= best[2] - 5 && m[2] >= played[2] + 8;
    if (ok) {
      showHit(uci);
      finish("ok", `<b>Found it: ${esc(m[1])}</b> (Win% ${Math.round(m[2])}). In the game you played ` +
        `<b>${esc(p.playedSan)}</b> (Win% ${Math.round(played[2])}).`);
    } else {
      showMiss(uci, best[0], p.prev);
      finish("fail", `<b>${esc(m[1])}</b> gives Win% ${Math.round(m[2])}. The shot was <b>${esc(best[1])}</b> ` +
        `(Win% ${Math.round(best[2])}).`);
    }
  }

  function gradeOpening(p, uci) {
    const m = p.moves.find((x) => x[0] === uci), best = p.moves[0];
    const san = m ? m[1] : (p.legal || []).find((x) => x[0] === uci)?.[1] || uci;
    const ok = m && m[2] >= best[2] - 3;
    if (ok) {
      showHit(uci);
      finish("ok", `<b>Good: ${esc(san)}</b> (Win% ${Math.round(m[2])}` +
        (uci !== best[0] ? `; engine's first choice ${esc(best[1])}, ${Math.round(best[2])}` : "") +
        `). Your usual move here was <b>${esc(p.playedSan)}</b> (Win% ${Math.round(p.moves.find((x) => x[0] === p.played)[2])}).`);
      return;
    }
    showMiss(uci, best[0], p.line.length ? p.line[p.line.length - 1][0] : null);
    let msg;
    if (uci === p.played) {
      msg = `<b>${esc(san)}</b> is your usual move: ${p.meta.times} games, ${pct(p.meta.score)} scored vs ` +
        `${pct(p.meta.expected)} expected, Win% ${Math.round(m[2])}.`;
    } else if (m) {
      msg = `<b>${esc(san)}</b> is playable but loses ground (Win% ${Math.round(m[2])}).`;
    } else {
      msg = `<b>${esc(san)}</b> isn't among the engine's top choices here.`;
    }
    finish("fail", `${msg} The engine prefers <b>${esc(best[1])}</b> (Win% ${Math.round(best[2])}).`);
  }

  function answerJudge(saysBlunder) {
    const c = S.cur;
    if (!c || c.done || c.mode !== "judge") return;
    const p = c.p, cand = c.cand;
    const ok = saysBlunder === cand.blunder;
    els.judge.classList.add("hidden");
    const after = ChessLite.applyUci(c.pos0, cand.uci);
    board.setPosition(after);
    if (cand.blunder) {
      const ref = p.replies[0];
      board.setMarks({ lastMove: sqs(cand.uci), bad: [cand.uci.slice(2, 4)] });
      board.setArrows([{ from: ref[0].slice(0, 2), to: ref[0].slice(2, 4), color: "red" }]);
      finish(ok ? "ok" : "fail", `${ok ? "<b>Right, it's a blunder.</b>" : "<b>It's a blunder.</b>"} ` +
        `<b>${esc(ref[1])}</b> punishes it (your Win% ${p.meta.wpBefore} → ${p.meta.wpAfter}). You played this in the game.`);
    } else {
      const mv = p.moves.find((x) => x[0] === cand.uci);
      board.setMarks({ lastMove: sqs(cand.uci), good: [cand.uci.slice(2, 4)] });
      finish(ok ? "ok" : "fail", `${ok ? "<b>Right, it's safe.</b>" : "<b>It's safe.</b>"} ` +
        `${esc(cand.san)} keeps Win% ${Math.round(mv[2])}. In the game you played <b>${esc(p.playedSan)}</b>, which lost to a tactic.`);
    }
  }

  function timeUp() {
    const c = S.cur;
    if (!c || c.done) return;
    board.setLegal(null);
    els.judge.classList.add("hidden");
    showAnswer("Time's up.");
  }

  function showAnswer(prefix = "") {
    const c = S.cur;
    if (!c || c.done) return;
    const p = c.p;
    let html;
    if (c.mode === "threat") {
      const best = p.replies[0];
      board.setPosition(c.pos1 || ChessLite.applyUci(c.pos0, p.played));
      board.setMarks({ lastMove: sqs(p.played) });
      board.setArrows([{ from: best[0].slice(0, 2), to: best[0].slice(2, 4), color: "green" }]);
      html = `The punishment is <b>${esc(best[1])}</b> (their Win% ${Math.round(best[2])}).`;
    } else if (c.mode === "judge") {
      const cand = c.cand;
      html = cand.blunder ? `<b>${esc(cand.san)}</b> is a blunder: <b>${esc(p.replies[0][1])}</b> punishes it.`
        : `<b>${esc(cand.san)}</b> is safe here.`;
      board.setArrows([{ from: cand.uci.slice(0, 2), to: cand.uci.slice(2, 4), color: cand.blunder ? "red" : "green" }]);
    } else {
      const best = p.moves[0];
      board.setPosition(c.pos0);
      board.setArrows([{ from: best[0].slice(0, 2), to: best[0].slice(2, 4), color: "green" }]);
      html = `Best here: <b>${esc(best[1])}</b> (Win% ${Math.round(best[2])}).`;
    }
    finish("fail", `${prefix} ${html}`.trim());
  }

  function finish(result, html) {
    const c = S.cur;
    c.done = true;
    clearTimers();
    board.setLegal(null);
    els.judge.classList.add("hidden");
    const final = result === "ok" && c.hinted ? "hard" : result;
    if (!c.recorded) {
      SRS.record(cid(c.p, c.mode), final, { mode: c.mode, theme: c.p.theme });
      c.recorded = true;
      S.results.push({ theme: c.p.theme, mode: c.mode, r: final });
    }
    els.feedback.className = "feedback " + (result === "ok" ? "ok" : "fail");
    els.feedback.innerHTML = (result === "ok" ? "✓ " : "✗ ") + html;
    renderContext(c.p, true);
    renderLines(c.p, c.mode);
    els.next.disabled = false;
    els.hint.disabled = true;
    els.answer.disabled = true;
    if (result !== "ok") els.retry.classList.remove("hidden");
    updateSession();
    els.next.focus();
  }

  // ---------------------------------------------------------------- lines under the feedback
  function renderLines(p, mode) {
    const blocks = [];
    const pos0 = ChessLite.parseFen(p.fen);
    const afterPlayed = ChessLite.applyUci(pos0, p.played);
    const playedTok = { label: `${p.moveNo}${p.playedSan}`, pos: afterPlayed, uci: p.played };
    if (p.refLine && p.refLine.length) {
      const title = p.type === "opening" ? "Your usual move and the engine's answer" : "What your game move allowed";
      blocks.push({ title, start: pos0, tokens: [playedTok, ...lineTokens(afterPlayed, p.refLine)], bad: 0 });
    }
    if (p.bestLine && p.bestLine.length) {
      const title = mode === "missed" ? "The shot" : p.type === "opening" ? "Engine's line" : "A line that holds";
      blocks.push({ title, start: pos0, tokens: lineTokens(pos0, p.bestLine) });
    }
    if (mode === "missed") blocks.reverse();
    els.lines.innerHTML = "";
    S.lineTokens = [];
    for (const b of blocks) {
      const div = document.createElement("div");
      div.className = "line-block";
      div.innerHTML = `<div class="line-title">${esc(b.title)}</div>`;
      const row = document.createElement("div");
      row.className = "line-moves";
      b.tokens.forEach((t, i) => {
        const span = document.createElement("button");
        span.className = "mv" + (b.bad === i ? " bad" : "");
        span.textContent = t.label;
        span.addEventListener("click", () => viewToken(t, span));
        row.append(span);
        S.lineTokens.push({ t, span });
      });
      div.append(row);
      els.lines.append(div);
    }
    if (blocks.length) {
      const hint = document.createElement("div");
      hint.className = "line-help";
      hint.textContent = "Click a move (or use ← →) to see the position.";
      els.lines.append(hint);
    }
    S.viewIdx = -1;
  }

  function viewToken(t, span) {
    board.setPosition(t.pos);
    board.setMarks({ lastMove: sqs(t.uci) });
    board.setArrows([]);
    document.querySelectorAll(".mv.active").forEach((x) => x.classList.remove("active"));
    span.classList.add("active");
    S.viewIdx = S.lineTokens.findIndex((x) => x.span === span);
  }

  function stepLine(d) {
    if (!S.lineTokens || !S.lineTokens.length) return;
    const i = Math.max(0, Math.min(S.lineTokens.length - 1, (S.viewIdx ?? -1) + d));
    viewToken(S.lineTokens[i].t, S.lineTokens[i].span);
  }

  // ---------------------------------------------------------------- hint / session
  function hint() {
    const c = S.cur;
    if (!c || c.done || c.mode === "judge") return;
    c.hinted = true;
    const p = c.p, t = THEMES[p.theme] || {};
    let text = "", mark = [];
    if (c.mode === "threat") {
      text = t.allowed || "";
      mark = [p.replies[0][0].slice(0, 2)];
    } else if (c.mode === "safe") {
      text = `In the game you played ${p.moveNo}${p.playedSan} here. It allowed: ${t.label ? t.label.toLowerCase() : "a tactic"}. ${t.allowed || ""}`;
    } else if (c.mode === "missed") {
      text = t.missed || "";
      mark = [p.moves[0][0].slice(0, 2)];
    } else if (c.mode === "opening") {
      text = `Your usual move here is ${p.playedSan}; the engine prefers something else.`;
    }
    els.feedback.className = "feedback hint-box";
    els.feedback.innerHTML = `Hint: ${esc(text)}`;
    if (mark.length) board.setMarks({ ...board.marks, hint: mark });
  }

  function next() {
    if (!S.cur || !S.cur.done) return;
    S.i += 1;
    if (S.i >= S.queue.length) return summary();
    show(S.queue[S.i]);
  }

  function summary() {
    clearTimers();
    board.setLegal(null);
    board.setArrows([]);
    const ok = S.results.filter((r) => r.r === "ok").length;
    const byTheme = {};
    for (const r of S.results) { const t = (byTheme[r.theme] ||= { n: 0, ok: 0 }); t.n++; if (r.r === "ok") t.ok++; }
    setPrompt(`Round complete: ${ok} / ${S.results.length}`, "Misses come back in about 10 minutes; solved positions come back in days, then weeks.");
    els.chips.innerHTML = "";
    els.context.innerHTML = "";
    els.feedback.className = "feedback";
    els.feedback.innerHTML = Object.entries(byTheme).map(([k, v]) =>
      `<div class="sum-row"><span>${esc((THEMES[k] || { label: k }).label)}</span><span>${v.ok} / ${v.n}</span></div>`).join("");
    els.lines.innerHTML = "";
    els.next.disabled = false;
    els.next.textContent = "Start next round";
    S.cur = { done: true, summary: true };
    updateSession();
  }

  function updateSession() {
    const done = S.results.length, ok = S.results.filter((r) => r.r === "ok").length;
    els.session.textContent = `Round: ${Math.min(S.i + 1, S.queue.length)} / ${S.queue.length} · correct so far ${ok} / ${done}`;
  }

  // ---------------------------------------------------------------- progress dialog
  function renderStats() {
    const log = SRS.log, cards = SRS.cards;
    const now = Date.now();
    const days = new Set(log.map((l) => new Date(l.t).toDateString()));
    let streak = 0;
    const d = new Date();
    if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);  // not practised yet today: count from yesterday
    while (days.has(d.toDateString())) { streak++; d.setDate(d.getDate() - 1); }
    const recent = log.filter((l) => now - l.t < 30 * SRS.DAY);
    const acc = (arr) => (arr.length ? pct(arr.filter((l) => l.r === "ok").length / arr.length) : "–");
    const themeRows = Object.entries(THEMES).map(([k, t]) => {
      const total = DATA.puzzles.filter((p) => p.theme === k).length;
      if (!total) return "";
      const att = log.filter((l) => l.theme === k), att30 = recent.filter((l) => l.theme === k);
      const mature = Object.entries(cards).filter(([id, c]) => c.box >= 4 && DATA.byId[id.split("|")[0]]?.theme === k).length;
      const ex = DATA.excess[k] ? `+${DATA.excess[k]}%` : "";
      return `<tr><td>${esc(t.label)}</td><td>${ex}</td><td>${total}</td><td>${att.length}</td><td>${acc(att30)}</td><td>${mature}</td></tr>`;
    }).join("");
    const modeRows = DRILLS.map((m) => {
      const att = log.filter((l) => l.mode === m), att30 = recent.filter((l) => l.mode === m);
      return `<tr><td>${MODES[m].label}</td><td>${att.length}</td><td>${acc(att30)}</td><td>${acc(att)}</td></tr>`;
    }).join("");
    const boxes = { learning: 0, review: 0, mature: 0 };
    Object.values(cards).forEach((c) => { boxes[c.box >= 4 ? "mature" : c.box >= 2 ? "review" : "learning"]++; });
    const dueNow = Object.values(cards).filter((c) => c.due <= now).length;
    els.statsBody.innerHTML = `
      <div class="tiles">
        <div class="tile"><div class="tile-v">${log.length}</div><div class="tile-l">attempts</div></div>
        <div class="tile"><div class="tile-v">${acc(recent)}</div><div class="tile-l">correct, last 30 days</div></div>
        <div class="tile"><div class="tile-v">${streak}</div><div class="tile-l">day streak</div></div>
        <div class="tile"><div class="tile-v">${dueNow}</div><div class="tile-l">reviews due now</div></div>
      </div>
      <p class="muted">Cards: ${boxes.learning} learning · ${boxes.review} in review · ${boxes.mature} mature (box 4+, next review 16+ days out).</p>
      <h3>By pattern</h3>
      <table><thead><tr><th>Pattern</th><th title="How much more often you allow it than your opponents (blitz, last 12 months)">In your games</th>
      <th>Positions</th><th>Attempts</th><th>Correct (30 d)</th><th>Mature</th></tr></thead><tbody>${themeRows}</tbody></table>
      <h3>By drill</h3>
      <table><thead><tr><th>Drill</th><th>Attempts</th><th>Correct (30 d)</th><th>Correct (all)</th></tr></thead><tbody>${modeRows}</tbody></table>`;
  }

  function exportProgress() {
    const blob = new Blob([SRS.exportJson()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `mistake-trainer-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---------------------------------------------------------------- wiring
  function setMode(m) {
    S.mode = m;
    SRS.setting("mode", m);
    els.modes.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.mode === m));
    $("#mode-blurb").textContent = MODES[m].blurb;
    els.next.textContent = "Next";
    startRound();
  }

  function init() {
    DATA.byId = Object.fromEntries(DATA.puzzles.map((p) => [p.id, p]));
    els.modes.innerHTML = Object.entries(MODES).map(([k, m]) => `<button data-mode="${k}">${m.label}</button>`).join("");
    els.modes.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setMode(b.dataset.mode); });
    const themeCounts = {};
    DATA.puzzles.forEach((p) => { themeCounts[p.theme] = (themeCounts[p.theme] || 0) + 1; });
    els.theme.innerHTML = `<option value="all">All patterns</option>` + Object.entries(THEMES)
      .filter(([k]) => themeCounts[k]).map(([k, t]) => `<option value="${k}">${t.label} (${themeCounts[k]})</option>`).join("");
    els.theme.value = SRS.setting("theme") || "all";
    els.theme.addEventListener("change", () => { SRS.setting("theme", els.theme.value); startRound(); });
    els.clock.checked = !!SRS.setting("clock");
    els.clock.addEventListener("change", () => SRS.setting("clock", els.clock.checked));
    els.next.addEventListener("click", () => {
      if (S.cur && S.cur.summary) { els.next.textContent = "Next"; startRound(); } else next();
    });
    els.retry.addEventListener("click", () => { if (S.cur && S.cur.done && !S.cur.summary) show({ p: S.cur.p, mode: S.cur.mode }, true); });
    els.hint.addEventListener("click", hint);
    els.answer.addEventListener("click", () => showAnswer());
    els.flip.addEventListener("click", () => board.flip());
    $("#judge-safe").addEventListener("click", () => answerJudge(false));
    $("#judge-blunder").addEventListener("click", () => answerJudge(true));
    els.statsBtn.addEventListener("click", () => { renderStats(); els.stats.classList.remove("hidden"); });
    $("#stats-close").addEventListener("click", () => els.stats.classList.add("hidden"));
    els.stats.addEventListener("click", (e) => { if (e.target === els.stats) els.stats.classList.add("hidden"); });
    $("#export-btn").addEventListener("click", exportProgress);
    $("#import-input").addEventListener("change", async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try { SRS.importJson(await f.text()); renderStats(); alert("Progress imported."); }
      catch (err) { alert("Could not import: " + err.message); }
    });
    $("#reset-btn").addEventListener("click", () => {
      if (confirm("Delete all trainer progress on this computer?")) { SRS.reset(); renderStats(); startRound(); }
    });
    document.addEventListener("keydown", (e) => {
      if (e.target.closest("input, select, textarea") || !els.stats.classList.contains("hidden")) return;
      const k = e.key.toLowerCase();
      if (k === "enter" || k === "n") { if (S.cur && S.cur.done) { e.preventDefault(); els.next.click(); } }
      else if (k === "h") hint();
      else if (k === "a") showAnswer();
      else if (k === "r") els.retry.click();
      else if (k === "f") board.flip();
      else if (k === "arrowright") stepLine(1);
      else if (k === "arrowleft") stepLine(-1);
      else if (k === "s" && S.cur && S.cur.mode === "judge") answerJudge(false);
      else if (k === "b" && S.cur && S.cur.mode === "judge") answerJudge(true);
    });
    $("#data-note").textContent = `${DATA.puzzles.length} positions from your games · built ${DATA.generated}`;
    setMode(S.mode in MODES ? S.mode : "daily");
  }

  init();
})();

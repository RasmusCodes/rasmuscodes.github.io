// Spaced repetition (Leitner boxes) and attempt log, kept in localStorage.
// A card is one puzzle in one drill mode ("<puzzle id>|<mode>").
const SRS = (() => {
  const KEY = "rpc-mistake-trainer-v1";
  const DAY = 86400e3;
  const INTERVAL_DAYS = [0, 1, 3, 7, 16, 35, 75];  // by box; box 0 = still learning
  const RELEARN_MS = 10 * 60e3;                      // a miss comes back ~10 minutes later

  let state = load();

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.cards && s.log) return s;
    } catch (e) { /* fall through to a fresh state */ }
    return { cards: {}, log: [], settings: {} };
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { console.warn("could not save progress", e); }
  }

  function get(id) { return state.cards[id] || null; }

  // result: "ok" (moves up a box), "hard" (solved after a hint: same box, back tomorrow), "fail" (back to box 0)
  function record(id, result, meta) {
    const now = Date.now();
    const c = state.cards[id] || { box: 0, due: 0, seen: 0, right: 0 };
    c.seen += 1;
    if (result === "ok") {
      c.right += 1;
      c.box = Math.min(c.box + 1, INTERVAL_DAYS.length - 1);
      c.due = now + INTERVAL_DAYS[c.box] * DAY;
    } else if (result === "hard") {
      c.due = now + DAY;
    } else {
      c.box = 0;
      c.due = now + RELEARN_MS;
    }
    c.last = now;
    c.lastResult = result;
    state.cards[id] = c;
    state.log.push({ t: now, id, r: result, mode: meta.mode, theme: meta.theme });
    if (state.log.length > 50000) state.log.splice(0, state.log.length - 50000);
    save();
    return c;
  }

  function setting(k, v) {
    if (v === undefined) return state.settings[k];
    state.settings[k] = v;
    save();
  }

  function exportJson() { return JSON.stringify(state); }

  function importJson(text) {
    const s = JSON.parse(text);
    if (!s || !s.cards || !s.log) throw new Error("not a trainer progress file");
    state = s;
    save();
  }

  function reset() { state = { cards: {}, log: [], settings: state.settings || {} }; save(); }

  return { get, record, setting, exportJson, importJson, reset, get log() { return state.log; },
           get cards() { return state.cards; }, DAY };
})();

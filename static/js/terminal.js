// The terminal: market clock, command line, keyboard shortcuts, quote-board rows.
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;

  // ------------------------------------------------------------------ paper / night key
  const word = $("[data-theme-word]");
  const syncWord = () => { if (word) word.textContent = root.getAttribute("data-theme") === "dark" ? "Paper" : "Night"; };
  syncWord();
  new MutationObserver(syncWord).observe(root, { attributes: true, attributeFilter: ["data-theme"] });

  // ------------------------------------------------------------------ market clock (New York)
  // NYSE full-day holidays and 13:00 early closes for 2026-2027, worked out from the exchange's holiday rules
  // (a Saturday holiday moves to Friday, a Sunday one to Monday). Extend the lists each year.
  const HOLIDAYS = new Set(["2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19",
    "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25", "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26",
    "2027-05-31", "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24"]);
  const EARLY = new Set(["2026-11-27", "2026-12-24", "2027-11-26"]);
  const clockTime = $("[data-clock-time]");
  const clockMkt = $("[data-clock-mkt]");
  const nyParts = () => {
    const f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" });
    const o = {};
    for (const p of f.formatToParts(new Date())) o[p.type] = p.value;
    return o;
  };
  const tick = () => {
    if (!clockTime) return;
    let o;
    try { o = nyParts(); } catch (e) { return; }
    clockTime.textContent = `${o.hour}:${o.minute}`;
    const day = `${o.year}-${o.month}-${o.day}`;
    const mins = Number(o.hour) * 60 + Number(o.minute);
    const weekend = o.weekday === "Sat" || o.weekday === "Sun";
    const close = EARLY.has(day) ? 13 * 60 : 16 * 60;
    let state;
    if (weekend) state = ["closed", "NYSE closed, weekend"];
    else if (HOLIDAYS.has(day)) state = ["closed", "NYSE closed, holiday"];
    else if (mins >= 9 * 60 + 30 && mins < close) state = ["open", EARLY.has(day) ? "NYSE open, closes 13:00" : "NYSE open"];
    else if (mins >= 4 * 60 && mins < 9 * 60 + 30) state = ["closed", "Pre-market"];
    else if (mins >= close && mins < 20 * 60) state = ["closed", "After hours"];
    else state = ["closed", "NYSE closed"];
    clockMkt.textContent = state[1];
    clockMkt.className = state[0] === "open" ? "is-open" : "is-closed";
  };
  tick();
  setInterval(tick, 15000);

  // ------------------------------------------------------------------ command line
  const form = $("[data-cmd]");
  const input = $("#tm-cmd-input");
  const list = $("#tm-suggest");
  let index = null, loading = null, matches = [], sel = -1;
  const load = () => {
    if (index || loading) return loading;
    loading = fetch("/search.json", { cache: "force-cache" }).then((r) => r.json()).then((d) => { index = d; return d; })
      .catch(() => { index = []; return index; });
    return loading;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const score = (item, q) => {
    const code = (item.c || "").toLowerCase();
    const title = item.t.toLowerCase();
    if (code && code === q) return 100;
    if (code && code.split(" ").includes(q)) return 95;
    if (code && code.startsWith(q)) return 80;
    if (title.startsWith(q)) return 70;
    if (title.includes(q)) return 55;
    const words = (item.w || title);
    const terms = q.split(/\s+/).filter(Boolean);
    if (terms.length && terms.every((t) => words.includes(t))) return 40;
    return 0;
  };
  const render = () => {
    if (!matches.length) {
      list.innerHTML = input.value.trim() ? `<li class="tm-suggest__note">Nothing by that name. Press GO to search the archive.</li>` : "";
      list.hidden = !input.value.trim();
      input.setAttribute("aria-expanded", String(!list.hidden));
      return;
    }
    list.innerHTML = matches.map((m, i) =>
      `<li role="option" id="tm-opt-${i}" aria-selected="${i === sel}"><a href="${esc(m.u)}"><span>${esc(m.c || "")}</span><span>${esc(m.t)}</span><span>${esc(m.k)}</span></a></li>`).join("");
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    if (sel >= 0) input.setAttribute("aria-activedescendant", `tm-opt-${sel}`); else input.removeAttribute("aria-activedescendant");
  };
  const update = async () => {
    const q = input.value.trim().toLowerCase();
    if (!q) { matches = []; sel = -1; render(); return; }
    await load();
    matches = index.map((it) => [score(it, q), it]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).slice(0, 8).map(([, it]) => it);
    sel = matches.length ? 0 : -1;
    render();
  };
  if (form && input && list) {
    input.addEventListener("focus", load, { once: true });
    input.addEventListener("input", update);
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && matches.length) { e.preventDefault(); sel = (sel + 1) % matches.length; render(); }
      else if (e.key === "ArrowUp" && matches.length) { e.preventDefault(); sel = (sel - 1 + matches.length) % matches.length; render(); }
      else if (e.key === "Escape") { matches = []; sel = -1; list.hidden = true; input.blur(); }
    });
    form.addEventListener("submit", async (e) => {
      const q = input.value.trim();
      if (!q) { e.preventDefault(); input.focus(); return; }
      e.preventDefault();
      if (!matches.length) await update();
      const target = matches[sel >= 0 ? sel : 0];
      location.href = target ? target.u : `/archive/?q=${encodeURIComponent(q)}`;
    });
    document.addEventListener("click", (e) => { if (!e.target.closest(".tm-cmd-wrap")) list.hidden = true; });
  }

  // "/" anywhere focuses the command line, as in a terminal.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
    if (!input) return;
    e.preventDefault();
    input.focus();
  });

  // ------------------------------------------------------------------ quote board rows open their project
  $$(".qb tbody tr[data-href]").forEach((tr) => {
    tr.addEventListener("click", (e) => {
      if (e.target.closest("a, button")) return;
      if (e.metaKey || e.ctrlKey) window.open(tr.dataset.href, "_blank", "noopener");
      else location.href = tr.dataset.href;
    });
  });

  // ------------------------------------------------------------------ demos on project pages size themselves
  // A demo in a frame posts its height (see /play/kit/kit.js); only frames on this site, and only marked ones.
  window.addEventListener("message", (e) => {
    if (e.origin !== location.origin || !e.data || e.data.type !== "rc-embed-height") return;
    $$("iframe[data-autoheight]").forEach((f) => {
      if (f.contentWindow === e.source) {
        const h = Math.max(240, Math.min(6000, Math.ceil(Number(e.data.height) || 0)));
        if (Math.abs(f.offsetHeight - h) > 2) f.style.height = `${h}px`;
      }
    });
  });

  // ------------------------------------------------------------------ archive: ?q= from the command line
  const search = $("[data-search]");
  const q = new URLSearchParams(location.search).get("q");
  if (search && q) {
    search.value = q;
    requestAnimationFrame(() => search.dispatchEvent(new Event("input", { bubbles: true })));
  }
})();

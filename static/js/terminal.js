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
  // An empty command line suggests where to start (items in /search.json that carry d, in that order, under their
  // group g); typing switches to the matching items; clearing the line brings the suggestions straight back.
  // Pick one with the arrow keys and Enter, the mouse or a tap.
  const form = $("[data-cmd]");
  const input = $("#tm-cmd-input");
  const list = $("#tm-suggest");
  const wrap = list && list.closest(".tm-cmd-wrap");
  let index = null, loading = null, matches = [], sel = -1, mode = "";
  const load = () => {
    if (index) return Promise.resolve(index);
    if (!loading) {
      loading = fetch("/search.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
        .then((d) => { index = Array.isArray(d) ? d : []; return index; })
        .catch(() => { loading = null; return []; });  // try again on the next focus
    }
    return loading;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // Suggestions before anything is typed. An index built before they existed has no d: fall back to About and the
  // main sections.
  const defaults = () => {
    const all = index || [];
    const marked = all.filter((it) => it.d).sort((a, b) => a.d - b.d);
    if (marked.length) return marked;
    return ["/about/", "/projects/", "/research/", "/play/"].map((u) => all.find((it) => it.u === u)).filter(Boolean)
      .map((it) => Object.assign({}, it, { g: it.u === "/about/" ? "About me" : "Browse" }));
  };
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
  const option = (m, i, short) =>
    `<li role="option" id="tm-opt-${i}" aria-selected="${i === sel}"><a href="${esc(m.u)}" tabindex="-1"><span>${esc(m.c || "")}</span><span>${esc(short && m.n ? m.n : m.t)}</span><span>${esc(m.k)}</span></a></li>`;
  const close = () => {
    mode = ""; matches = []; sel = -1;
    list.hidden = true; list.innerHTML = "";
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  };
  const render = () => {
    let html = "";
    if (mode === "suggest") {
      html = `<li class="tm-suggest__head" role="none" aria-hidden="true"><span>Suggestions</span><span class="tm-suggest__keys">↑↓ move · Enter opens · Esc closes</span></li>`;
      let group = null, n = 0;
      matches.forEach((m, i) => {
        if (m.g !== group) {
          if (group !== null) html += "</ul></li>";
          group = m.g; n += 1;
          html += `<li role="group" aria-labelledby="tm-grp-${n}"><div class="tm-suggest__group" id="tm-grp-${n}">${esc(group)}</div><ul role="none">`;
        }
        html += option(m, i, true);
      });
      if (group !== null) html += "</ul></li>";
    } else if (matches.length) {
      html = matches.map((m, i) => option(m, i, false)).join("");
    } else {
      html = `<li class="tm-suggest__note" role="none">Nothing by that name. Press GO to search the archive.</li>`;
    }
    list.innerHTML = html;
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    if (sel >= 0) {
      input.setAttribute("aria-activedescendant", `tm-opt-${sel}`);
      const el = document.getElementById(`tm-opt-${sel}`);
      if (el) el.scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  };
  const update = async () => {
    await load();
    const q = input.value.trim().toLowerCase();
    if (!q) {
      mode = "suggest"; matches = defaults(); sel = -1;
      if (!matches.length) { close(); return; }
    } else {
      mode = "search";
      matches = (index || []).map((it) => [score(it, q), it]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).slice(0, 8).map(([, it]) => it);
      sel = matches.length ? 0 : -1;
    }
    render();
  };
  if (form && input && list) {
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-haspopup", "listbox");
    input.setAttribute("aria-expanded", "false");
    input.addEventListener("focus", update);
    input.addEventListener("click", () => { if (list.hidden) update(); });
    input.addEventListener("input", update);
    input.addEventListener("keydown", (e) => {
      const n = matches.length;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (list.hidden) { update(); return; }
        if (!n) return;
        if (e.key === "ArrowDown") sel = (sel + 1) % n;
        else sel = sel <= 0 ? n - 1 : sel - 1;
        render();
      } else if (e.key === "Escape") {
        if (!list.hidden) { e.preventDefault(); close(); } else input.blur();
      }
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) {
        if (mode === "suggest" && matches[sel]) { location.href = matches[sel].u; return; }
        input.focus();
        update();
        return;
      }
      if (mode !== "search") await update();
      const target = matches[sel >= 0 ? sel : 0];
      location.href = target ? target.u : `/archive/?q=${encodeURIComponent(q)}`;
    });
    // A press anywhere else closes the list. Leaving it with the keyboard does too; a tap on a suggestion moves no
    // focus on some phones, so a blur without a destination is left to this click handler.
    document.addEventListener("click", (e) => { if (!list.hidden && !e.target.closest(".tm-cmd-wrap")) close(); });
    wrap.addEventListener("focusout", (e) => { if (e.relatedTarget && !wrap.contains(e.relatedTarget)) close(); });
    // Fetch the index (about 10 KB compressed) once the page is idle, so the suggestions open at once on first focus.
    if ("requestIdleCallback" in window) window.requestIdleCallback(load, { timeout: 4000 });
    else setTimeout(load, 2000);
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

  // ------------------------------------------------------------------ home: the shelf of featured projects
  // Without scripts the tabs are links to the projects and every tear sheet is printed. Here they become tabs: a
  // click takes a sheet off the shelf, a second click on the open tab follows its link to the project.
  const shelf = $("[data-shelf]");
  const tabs = shelf ? $$("[data-shelf-tab]", shelf) : [];
  const panels = shelf ? $$("[data-shelf-panel]", shelf) : [];
  if (shelf && tabs.length > 1 && tabs.length === panels.length) {
    const strip = $("[data-shelf-tabs]", shelf);
    const pager = $("[data-shelf-pager]", shelf);
    const pos = $("[data-shelf-pos]", shelf);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const label = (t) => `${$(".shw__tabcode", t).firstChild.textContent.trim()} ${$(".shw__tabname", t).textContent.trim()}`;
    let cur = 0;
    shelf.classList.add("is-live");
    strip.setAttribute("role", "tablist");
    tabs.forEach((t, i) => {
      t.setAttribute("role", "tab");
      panels[i].setAttribute("role", "tabpanel");
      panels[i].setAttribute("aria-labelledby", t.id);
    });
    const show = (i, focus) => {
      cur = (i + tabs.length) % tabs.length;
      tabs.forEach((t, j) => {
        const on = j === cur;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        panels[j].classList.toggle("is-off", !on);
        panels[j].inert = !on;
      });
      const prev = tabs[(cur - 1 + tabs.length) % tabs.length], next = tabs[(cur + 1) % tabs.length];
      $("[data-shelf-label='-1']", pager).textContent = label(prev);
      $("[data-shelf-label='1']", pager).textContent = label(next);
      pos.textContent = `${cur + 1} of ${tabs.length}`;
      if (focus) tabs[cur].focus({ preventScroll: true });
      // keep the open tab in view on a strip that scrolls sideways, without moving the page
      const t = tabs[cur];
      if (strip.scrollWidth > strip.clientWidth + 1) {
        const left = t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2;
        strip.scrollTo({ left: Math.max(0, left), behavior: still.matches ? "auto" : "smooth" });
      }
    };
    tabs.forEach((t, i) => t.addEventListener("click", (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;  // a new tab or window: the link
      if (i === cur) return;                                                         // already open: go to the project
      e.preventDefault();
      show(i, false);
    }));
    strip.addEventListener("keydown", (e) => {
      const to = { ArrowRight: cur + 1, ArrowLeft: cur - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      show(to, true);
    });
    $$("[data-shelf-step]", pager).forEach((b) => b.addEventListener("click", () => show(cur + Number(b.dataset.shelfStep), false)));
    pager.hidden = false;
    const fromHash = panels.findIndex((p) => `#${p.id}` === location.hash);
    show(fromHash >= 0 ? fromHash : 0, false);
  }

  // ------------------------------------------------------------------ archive: ?q= from the command line
  const search = $("[data-search]");
  const q = new URLSearchParams(location.search).get("q");
  if (search && q) {
    search.value = q;
    requestAnimationFrame(() => search.dispatchEvent(new Event("input", { bubbles: true })));
  }
})();

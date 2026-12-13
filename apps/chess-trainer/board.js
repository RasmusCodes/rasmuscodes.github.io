// Chess board component: renders a position, takes moves by click or drag, draws highlights and arrows.
// Input is limited to the legal moves the controller passes in (setLegal), so no rules engine is needed here.
const Board = (() => {
  const SVGNS = "http://www.w3.org/2000/svg";
  const FILES = "abcdefgh";
  const GLYPH = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
  const ARROW_COLORS = { green: "#15781b", red: "#c8312f", blue: "#2a78d6", orange: "#e8742d" };

  function pieceEl(piece) {
    const s = document.createElement("span");
    s.className = "piece " + (piece === piece.toUpperCase() ? "w" : "b");
    s.textContent = GLYPH[piece.toLowerCase()] + "︎";
    return s;
  }

  class Board {
    constructor(el, opts = {}) {
      this.el = el;
      this.onMove = opts.onMove || (() => {});
      this.orientation = "w";
      this.pos = null;
      this.legal = null;
      this.marks = {};
      this.arrows = [];
      this.selected = null;
      this.drag = null;
      el.classList.add("board");
      this.squaresEl = document.createElement("div");
      this.squaresEl.className = "squares";
      this.svg = document.createElementNS(SVGNS, "svg");
      this.svg.setAttribute("viewBox", "0 0 8 8");
      this.svg.classList.add("arrows");
      this.promoEl = document.createElement("div");
      this.promoEl.className = "promo hidden";
      el.append(this.squaresEl, this.svg, this.promoEl);
      el.addEventListener("pointerdown", (e) => this._down(e));
      window.addEventListener("pointermove", (e) => this._dragMove(e));
      window.addEventListener("pointerup", (e) => this._up(e));
      el.addEventListener("contextmenu", (e) => e.preventDefault());
      new ResizeObserver(() => el.style.setProperty("--sq", el.clientWidth / 8 + "px")).observe(el);
    }

    setPosition(pos) { this.pos = pos; this.selected = null; this._hidePromo(); this.render(); }
    setOrientation(color) { this.orientation = color; this.render(); }
    flip() { this.setOrientation(this.orientation === "w" ? "b" : "w"); }
    setMarks(marks) { this.marks = marks || {}; this.render(); }
    setArrows(arrows) { this.arrows = arrows || []; this._drawArrows(); }

    // ucis: array of legal moves for the side to move, or null to disable input
    setLegal(ucis) {
      this.selected = null;
      if (!ucis) { this.legal = null; this.render(); return; }
      const m = new Map();
      for (const u of ucis) {
        const f = u.slice(0, 2), t = u.slice(2, 4);
        if (!m.has(f)) m.set(f, new Map());
        if (!m.get(f).has(t)) m.get(f).set(t, []);
        m.get(f).get(t).push(u);
      }
      this.legal = m;
      this.render();
    }

    _sqAt(x, y) {
      const r = this.el.getBoundingClientRect();
      const c = Math.floor((x - r.left) / (r.width / 8)), row = Math.floor((y - r.top) / (r.height / 8));
      if (c < 0 || c > 7 || row < 0 || row > 7) return null;
      const file = this.orientation === "w" ? c : 7 - c, rank = this.orientation === "w" ? 7 - row : row;
      return FILES[file] + (rank + 1);
    }

    _xy(sq) {
      const f = FILES.indexOf(sq[0]), r = Number(sq[1]) - 1;
      return this.orientation === "w" ? [f, 7 - r] : [7 - f, r];
    }

    render() {
      if (!this.pos) return;
      const frag = document.createDocumentFragment();
      const dests = this.selected && this.legal ? this.legal.get(this.selected) : null;
      const mk = this.marks;
      const has = (list, sq) => Array.isArray(list) && list.includes(sq);
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
          const file = this.orientation === "w" ? col : 7 - col, rank = this.orientation === "w" ? 7 - row : row;
          const sq = FILES[file] + (rank + 1);
          const d = document.createElement("div");
          let cls = "sq " + ((file + rank) % 2 ? "light" : "dark");
          if (has(mk.lastMove, sq)) cls += " last";
          if (has(mk.good, sq)) cls += " good";
          if (has(mk.bad, sq)) cls += " bad";
          if (has(mk.hint, sq)) cls += " hint";
          if (sq === this.selected) cls += " selected";
          if (this.legal && this.legal.has(sq)) cls += " movable";
          const piece = this.pos.board[sq];
          if (dests && dests.has(sq)) cls += piece ? " dest-capture" : " dest";
          d.className = cls;
          d.dataset.sq = sq;
          if (piece) {
            const p = pieceEl(piece);
            if (this.drag && this.drag.moved && this.drag.from === sq) p.classList.add("ghosted");
            d.append(p);
          }
          if (col === 0) { const l = document.createElement("span"); l.className = "coord rank"; l.textContent = rank + 1; d.append(l); }
          if (row === 7) { const l = document.createElement("span"); l.className = "coord file"; l.textContent = FILES[file]; d.append(l); }
          frag.append(d);
        }
      }
      this.squaresEl.replaceChildren(frag);
      this._drawArrows();
    }

    _drawArrows() {
      const defs = Object.entries(ARROW_COLORS).map(([k, c]) =>
        `<marker id="ah-${k}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="2.6" markerHeight="2.6" orient="auto-start-reverse">` +
        `<path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`).join("");
      const lines = this.arrows.map((a) => {
        const [x1, y1] = this._xy(a.from), [x2, y2] = this._xy(a.to);
        const cx1 = x1 + 0.5, cy1 = y1 + 0.5, cx2 = x2 + 0.5, cy2 = y2 + 0.5;
        const len = Math.hypot(cx2 - cx1, cy2 - cy1) || 1;
        const ex = cx2 - ((cx2 - cx1) / len) * 0.38, ey = cy2 - ((cy2 - cy1) / len) * 0.38;
        const color = a.color || "green";
        return `<line x1="${cx1}" y1="${cy1}" x2="${ex}" y2="${ey}" stroke="${ARROW_COLORS[color]}" stroke-width="0.17" ` +
          `stroke-linecap="round" opacity="${a.opacity || 0.85}" marker-end="url(#ah-${color})"/>`;
      }).join("");
      this.svg.innerHTML = `<defs>${defs}</defs>${lines}`;
    }

    _movable(sq) { return this.legal && this.legal.has(sq); }

    _down(e) {
      if (e.button !== 0 || !this.pos) return;
      const sq = this._sqAt(e.clientX, e.clientY);
      if (!sq || !this.legal) return;
      if (this.selected && this.legal.get(this.selected)?.has(sq)) { this._tryMove(this.selected, sq); return; }
      if (this._movable(sq)) {
        this.selected = sq;
        this.drag = { from: sq, x: e.clientX, y: e.clientY, moved: false, ghost: null };
        this.render();
        e.preventDefault();
      } else if (this.selected) {
        this.selected = null;
        this.render();
      }
    }

    _dragMove(e) {
      const d = this.drag;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) {
        d.moved = true;
        d.ghost = pieceEl(this.pos.board[d.from]);
        d.ghost.classList.add("drag-ghost");
        d.ghost.style.fontSize = (this.el.clientWidth / 8) * 0.84 + "px";
        document.body.append(d.ghost);
        this.render();
      }
      if (d.ghost) { d.ghost.style.left = e.clientX + "px"; d.ghost.style.top = e.clientY + "px"; }
    }

    _up(e) {
      const d = this.drag;
      if (!d) return;
      this.drag = null;
      if (d.ghost) d.ghost.remove();
      if (d.moved) {
        const sq = this._sqAt(e.clientX, e.clientY);
        if (sq && this.legal && this.legal.get(d.from)?.has(sq)) this._tryMove(d.from, sq);
        else this.render();
      }
    }

    _tryMove(from, to) {
      const ucis = this.legal.get(from).get(to);
      this.selected = null;
      if (ucis.length === 1) { this.render(); this.onMove(ucis[0]); return; }
      this._showPromo(ucis);
    }

    _showPromo(ucis) {
      const white = this.pos.turn === "w";
      this.promoEl.replaceChildren(...["q", "r", "b", "n"].filter((p) => ucis.some((u) => u[4] === p)).map((p) => {
        const b = document.createElement("button");
        b.append(pieceEl(white ? p.toUpperCase() : p));
        b.addEventListener("pointerdown", (ev) => {
          ev.stopPropagation();
          this._hidePromo();
          this.onMove(ucis.find((u) => u[4] === p));
        });
        return b;
      }));
      this.promoEl.classList.remove("hidden");
    }

    _hidePromo() { this.promoEl.classList.add("hidden"); }
  }

  return Board;
})();

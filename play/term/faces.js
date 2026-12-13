// Newspaper-style portraits for the game casts: a dot screen for the shading, ink lines for the features.
// Faces.url(spec, mood, px) -> data URL (cached). Everything is drawn in a 200 x 200 design space.
window.Faces = (() => {
  "use strict";
  const D = 200;
  const INK = "#0f1a2b";
  const PAPER = "#fdfdfb";
  const MOODS = ["neutral", "smile", "grin", "worried", "angry", "shock", "smug", "sad", "shout"];
  const cache = new Map();

  const DEFAULTS = {
    skin: 0.2, hair: "short", hairTone: 0.15, beard: "none", glasses: "none", top: "suit", tie: true,
    head: 0.5, jaw: 0.5, age: 0.3, brows: 0.5, nose: 0.5, mouth: 0.5, earring: false, headset: false, cap: false,
  };
  const gray = (v) => { const c = Math.max(0, Math.min(255, Math.round(v))); return `rgb(${c},${c},${c})`; };

  // Geometry shared by both passes.
  const geom = (s) => {
    const cx = 100, cy = 94;
    const w = 38 + s.head * 9;
    const h = 51;
    return { cx, cy, w, h, ey: cy - 3, ex: w * 0.42, my: cy + 33, chin: cy + h };
  };

  const headPath = (ctx, g, s) => {
    const { cx, cy, w, h } = g;
    const top = cy - h, chin = cy + h;
    const jw = w * (0.5 + 0.32 * s.jaw);
    ctx.beginPath();
    ctx.moveTo(cx, top);
    ctx.bezierCurveTo(cx + w * 0.78, top, cx + w, cy - h * 0.55, cx + w, cy - h * 0.06);
    ctx.bezierCurveTo(cx + w, cy + h * 0.42, cx + jw * 1.02, cy + h * 0.78, cx + jw * 0.48, chin - 3);
    ctx.quadraticCurveTo(cx, chin + 2, cx - jw * 0.48, chin - 3);
    ctx.bezierCurveTo(cx - jw * 1.02, cy + h * 0.78, cx - w, cy + h * 0.42, cx - w, cy - h * 0.06);
    ctx.bezierCurveTo(cx - w, cy - h * 0.55, cx - w * 0.78, top, cx, top);
    ctx.closePath();
  };

  // Hair silhouettes. "back" parts are drawn behind the head, "front" parts over it.
  const hairCap = (ctx, g, lift = 0, spread = 3) => {
    const { cx, cy, w, h } = g;
    ctx.beginPath();
    ctx.moveTo(cx - w - spread, cy - 4);
    ctx.bezierCurveTo(cx - w - spread - 2, cy - h - 10, cx - w * 0.3, cy - h - 16, cx + 4, cy - h - 12);
    ctx.bezierCurveTo(cx + w * 0.7, cy - h - 10, cx + w + spread + 3, cy - h * 0.7, cx + w + spread, cy - 4);
    ctx.lineTo(cx + w - 2, cy - 4);
    ctx.bezierCurveTo(cx + w - 4, cy - h * 0.45 + lift, cx + w * 0.55, cy - h * 0.62 + lift, cx + w * 0.1, cy - h * 0.6 + lift);
    ctx.bezierCurveTo(cx - w * 0.35, cy - h * 0.62 + lift, cx - w * 0.85, cy - h * 0.5 + lift, cx - w + 2, cy - 4);
    ctx.closePath();
  };
  const hairBack = (ctx, g, s, tone) => {
    const { cx, cy, w, h } = g;
    if (!["long", "bob", "ponytail"].includes(s.hair)) return;
    const bottom = s.hair === "long" ? 176 : s.hair === "bob" ? cy + h * 0.62 : cy + 10;
    ctx.fillStyle = gray(tone);
    ctx.beginPath();
    ctx.moveTo(cx - w - 6, cy - 6);
    ctx.bezierCurveTo(cx - w - 12, cy - h - 14, cx + w + 12, cy - h - 14, cx + w + 6, cy - 6);
    ctx.bezierCurveTo(cx + w + 10, cy + 30, cx + w + 6, bottom - 10, cx + w - 2, bottom);
    ctx.lineTo(cx - w + 2, bottom);
    ctx.bezierCurveTo(cx - w - 6, bottom - 10, cx - w - 10, cy + 30, cx - w - 6, cy - 6);
    ctx.closePath();
    ctx.fill();
    if (s.hair === "ponytail") {
      ctx.beginPath();
      ctx.ellipse(cx + w + 8, cy + 10, 9, 26, -0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const hairFront = (ctx, g, s, tone, skin) => {
    const { cx, cy, w, h } = g;
    ctx.fillStyle = gray(tone);
    switch (s.hair) {
      case "bald":
        if (s.age > 0.45) { // fringe at the sides
          ctx.beginPath(); ctx.ellipse(cx - w + 2, cy - 8, 6, 16, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(cx + w - 2, cy - 8, 6, 16, -0.2, 0, Math.PI * 2); ctx.fill();
        }
        return;
      case "buzz":
        ctx.fillStyle = gray((tone + skin) / 2 - 10);
        hairCap(ctx, g, 4, 0); ctx.fill();
        return;
      case "receding":
        hairCap(ctx, g, -14, 2); ctx.fill();
        ctx.fillStyle = gray(skin);
        ctx.beginPath(); ctx.ellipse(cx, cy - h * 0.72, w * 0.62, 15, 0, 0, Math.PI * 2); ctx.fill();
        return;
      case "curly":
      case "mop": {
        const r = s.hair === "mop" ? 11 : 9;
        hairCap(ctx, g, 4, 6); ctx.fill();
        for (let a = Math.PI * 1.02; a <= Math.PI * 1.98; a += 0.2) {
          const x = cx + Math.cos(a) * (w + 4), y = cy - 6 + Math.sin(a) * (h + 8);
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
        if (s.hair === "mop") { // a fringe over the forehead
          for (let x = cx - w * 0.7; x <= cx + w * 0.75; x += 11) {
            ctx.beginPath(); ctx.arc(x, cy - h * 0.58, 9, 0, Math.PI * 2); ctx.fill();
          }
        }
        return;
      }
      case "bun":
        hairCap(ctx, g, -2, 1); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + 2, cy - h - 16, 15, 0, Math.PI * 2); ctx.fill();
        return;
      case "long":
      case "bob":
      case "ponytail":
        hairCap(ctx, g, 2, 4); ctx.fill();
        if (s.hair !== "ponytail") { // strands framing the face
          ctx.beginPath();
          ctx.moveTo(cx - w - 4, cy - 10); ctx.quadraticCurveTo(cx - w - 2, cy + 24, cx - w + 4, cy + (s.hair === "long" ? 60 : 34));
          ctx.lineTo(cx - w + 9, cy + (s.hair === "long" ? 58 : 32)); ctx.quadraticCurveTo(cx - w + 3, cy + 10, cx - w + 6, cy - 20); ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(cx + w + 4, cy - 10); ctx.quadraticCurveTo(cx + w + 2, cy + 24, cx + w - 4, cy + (s.hair === "long" ? 60 : 34));
          ctx.lineTo(cx + w - 9, cy + (s.hair === "long" ? 58 : 32)); ctx.quadraticCurveTo(cx + w - 3, cy + 10, cx + w - 6, cy - 20); ctx.closePath(); ctx.fill();
        }
        return;
      case "slick":
        hairCap(ctx, g, -6, 1); ctx.fill();
        return;
      case "side":
      case "short":
      default:
        hairCap(ctx, g, s.hair === "side" ? 0 : 2, 2); ctx.fill();
    }
  };

  const topTone = { suit: 48, hoodie: 125, vest: 70, tee: 205, turtleneck: 36, blazer: 100, sweater: 150, scrubs: 170 };

  const drawTop = (ctx, g, s) => {
    const { cx } = g;
    const shoulders = () => {
      ctx.beginPath();
      ctx.moveTo(-2, D + 2); ctx.lineTo(-2, 194);
      ctx.bezierCurveTo(6, 174, 30, 165, 64, 160);
      ctx.lineTo(136, 160);
      ctx.bezierCurveTo(170, 165, 194, 174, 202, 194);
      ctx.lineTo(202, D + 2); ctx.closePath();
    };
    const base = topTone[s.top] ?? 90;
    if (s.top === "vest") { // a fleece vest over a button-down shirt
      ctx.fillStyle = gray(222); shoulders(); ctx.fill();
      ctx.fillStyle = gray(base);
      ctx.beginPath(); ctx.moveTo(-2, D + 2); ctx.lineTo(-2, 194); ctx.bezierCurveTo(8, 176, 30, 167, 56, 162); ctx.lineTo(84, 166); ctx.lineTo(96, D + 2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(202, D + 2); ctx.lineTo(202, 194); ctx.bezierCurveTo(192, 176, 170, 167, 144, 162); ctx.lineTo(116, 166); ctx.lineTo(104, D + 2); ctx.closePath(); ctx.fill();
      return;
    }
    ctx.fillStyle = gray(base); shoulders(); ctx.fill();
    if (s.top === "suit" || s.top === "blazer") {
      ctx.fillStyle = gray(244); // shirt
      ctx.beginPath(); ctx.moveTo(cx - 20, 160); ctx.lineTo(cx, D + 2); ctx.lineTo(cx + 20, 160); ctx.closePath(); ctx.fill();
      if (s.top === "suit" && s.tie) {
        ctx.fillStyle = gray(34);
        ctx.beginPath(); ctx.moveTo(cx - 6, 163); ctx.lineTo(cx + 6, 163); ctx.lineTo(cx + 4, 172); ctx.lineTo(cx - 4, 172); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - 4, 172); ctx.lineTo(cx + 4, 172); ctx.lineTo(cx + 8, 198); ctx.lineTo(cx, D + 2); ctx.lineTo(cx - 8, 198); ctx.closePath(); ctx.fill();
      }
    } else if (s.top === "hoodie") {
      ctx.fillStyle = gray(base - 22);
      ctx.beginPath(); ctx.ellipse(cx, 162, 40, 12, 0, 0, Math.PI * 2); ctx.fill();
    } else if (s.top === "scrubs") {
      ctx.fillStyle = gray(base - 30);
      ctx.beginPath(); ctx.moveTo(cx - 18, 160); ctx.lineTo(cx, 184); ctx.lineTo(cx + 18, 160); ctx.closePath(); ctx.fill();
    }
  };

  // Pass 1: grey tones, later turned into dots.
  const drawTone = (ctx, s, g) => {
    const { cx, cy, w, h, ey, ex, my } = g;
    const skin = 232 - s.skin * 128;
    const hair = 26 + s.hairTone * 205;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, D, D);
    hairBack(ctx, g, s, hair);
    drawTop(ctx, g, s);
    // neck, with the chin's shadow on it
    ctx.fillStyle = gray(skin - 12);
    ctx.beginPath(); ctx.moveTo(cx - 17, cy + h - 22); ctx.lineTo(cx + 17, cy + h - 22); ctx.lineTo(cx + 19, 166); ctx.quadraticCurveTo(cx, 174, cx - 19, 166); ctx.closePath(); ctx.fill();
    if (s.top === "turtleneck") { ctx.fillStyle = gray(topTone.turtleneck); ctx.fillRect(cx - 22, cy + h - 6, 44, 30); }
    ctx.fillStyle = "rgba(0,0,0,.28)";
    ctx.beginPath(); ctx.ellipse(cx + 2, cy + h - 6, 19, 8, 0, 0, Math.PI * 2); ctx.fill();
    // ears
    ctx.fillStyle = gray(skin - 6);
    ctx.beginPath(); ctx.ellipse(cx - w - 1, ey + 8, 6.5, 11, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + w + 1, ey + 8, 6.5, 11, 0.1, 0, Math.PI * 2); ctx.fill();
    // head, lit from the left
    ctx.fillStyle = gray(skin);
    headPath(ctx, g, s); ctx.fill();
    ctx.save();
    headPath(ctx, g, s); ctx.clip();
    let gr = ctx.createLinearGradient(cx - w, 0, cx + w, 0);
    gr.addColorStop(0, "rgba(255,255,255,.22)"); gr.addColorStop(0.5, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.30)");
    ctx.fillStyle = gr; ctx.fillRect(0, 0, D, D);
    gr = ctx.createLinearGradient(0, cy + h * 0.3, 0, cy + h);
    gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.18)");
    ctx.fillStyle = gr; ctx.fillRect(0, 0, D, D);
    // eye sockets, the shadow under the nose and lip
    ctx.fillStyle = "rgba(0,0,0,.10)";
    ctx.beginPath(); ctx.ellipse(cx - ex, ey, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + ex, ey, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.16)";
    ctx.beginPath(); ctx.ellipse(cx + 5, ey + 21, 5, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 1, my + 9, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    // beards
    if (s.beard !== "none") {
      ctx.fillStyle = s.beard === "stubble" ? gray(skin - 58) : gray(hair);
      ctx.beginPath();
      if (s.beard === "full" || s.beard === "stubble") {
        ctx.moveTo(cx - w + 1, ey + 8);
        ctx.bezierCurveTo(cx - w + 4, cy + h * 0.75, cx - 20, cy + h + 6, cx, cy + h + 6);
        ctx.bezierCurveTo(cx + 20, cy + h + 6, cx + w - 4, cy + h * 0.75, cx + w - 1, ey + 8);
        ctx.bezierCurveTo(cx + w - 12, my - 4, cx + 22, my - 12, cx, my - 11);
        ctx.bezierCurveTo(cx - 22, my - 12, cx - w + 12, my - 4, cx - w + 1, ey + 8);
      } else if (s.beard === "goatee") {
        ctx.ellipse(cx, my + 12, 13, 14, 0, 0, Math.PI * 2);
      }
      if (s.beard === "mustache" || s.beard === "goatee") {
        ctx.moveTo(cx - 17, my - 1); ctx.quadraticCurveTo(cx, my - 13, cx + 17, my - 1); ctx.quadraticCurveTo(cx, my - 6, cx - 17, my - 1);
      }
      ctx.fill();
    }
    ctx.restore();
    hairFront(ctx, g, s, hair, skin);
    if (s.cap) {
      ctx.fillStyle = gray(60);
      ctx.beginPath(); ctx.moveTo(cx - w - 6, cy - h * 0.42); ctx.bezierCurveTo(cx - w - 4, cy - h - 22, cx + w + 4, cy - h - 22, cx + w + 6, cy - h * 0.42); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx - 18, cy - h * 0.42, w * 0.95, 7, -0.05, 0, Math.PI * 2); ctx.fill();
    }
  };

  // Pass 3: ink lines.
  const stroke = (ctx, lw, fn, color = INK) => { ctx.lineWidth = lw; ctx.strokeStyle = color; ctx.beginPath(); fn(); ctx.stroke(); };

  const drawLines = (ctx, s, g, mood) => {
    const { cx, cy, w, h, ey, ex, my } = g;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    // jaw and cheek contour, below the hairline only
    ctx.save(); ctx.beginPath(); ctx.rect(0, ey - 6, D, D); ctx.clip();
    ctx.lineWidth = 1.7; ctx.strokeStyle = INK; headPath(ctx, g, s); ctx.stroke();
    ctx.restore();
    // ears
    stroke(ctx, 1.5, () => { ctx.ellipse(cx - w - 1, ey + 8, 6.5, 11, -0.1, Math.PI * 0.55, Math.PI * 1.55); });
    stroke(ctx, 1.5, () => { ctx.ellipse(cx + w + 1, ey + 8, 6.5, 11, 0.1, -Math.PI * 0.55, Math.PI * 0.45); });

    // brows
    const bw = 2.6 + s.brows * 2.4;
    const by = ey - 13;
    const browSet = {
      neutral: [0, -1], smile: [-2, -3], grin: [-3, -3], worried: [-6, 1], sad: [-5, 2],
      angry: [4, -3], shout: [5, -4], shock: [-7, -6], smug: [0, -1],
    }[mood] || [0, -1];
    [-1, 1].forEach((side) => {
      let [inner, outer] = browSet;
      if (mood === "smug" && side === 1) { inner = -5; outer = -7; }
      stroke(ctx, bw, () => {
        ctx.moveTo(cx + side * 7, by + inner);
        ctx.quadraticCurveTo(cx + side * 16, by + Math.min(inner, outer) - 3, cx + side * 25, by + outer);
      });
    });

    // eyes
    [-1, 1].forEach((side) => {
      const x = cx + side * ex;
      if (mood === "grin") {
        stroke(ctx, 2.2, () => { ctx.moveTo(x - 7, ey + 2); ctx.quadraticCurveTo(x, ey - 6, x + 7, ey + 2); });
        return;
      }
      if (mood === "shock") {
        stroke(ctx, 1.8, () => { ctx.arc(x, ey, 6.5, 0, Math.PI * 2); });
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, ey, 2.1, 0, Math.PI * 2); ctx.fill();
        return;
      }
      const lid = mood === "smug" ? 1.5 : mood === "angry" || mood === "shout" ? side * -2.5 : 0;
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + (mood === "smug" ? 1 : 0), ey + 1, 3.1, 0, Math.PI * 2); ctx.fill();
      if (mood === "smug") { // heavy lids
        ctx.fillStyle = PAPER; ctx.fillRect(x - 6, ey - 4, 12, 4.2);
        stroke(ctx, 2.2, () => { ctx.moveTo(x - 8, ey); ctx.lineTo(x + 8, ey - 0.5); });
      } else if (mood === "angry" || mood === "shout") {
        stroke(ctx, 2.3, () => { ctx.moveTo(x - 8, ey - 2 - lid); ctx.quadraticCurveTo(x, ey - 4, x + 8, ey - 2 + lid); });
      } else {
        const droop = mood === "sad" || mood === "worried" ? 1.5 : 0;
        stroke(ctx, 2.1, () => { ctx.moveTo(x - 8, ey + (side === -1 ? droop : 0)); ctx.quadraticCurveTo(x, ey - 6, x + 8, ey + (side === 1 ? droop : 0)); });
      }
      stroke(ctx, 1, () => { ctx.moveTo(x - 5, ey + 5.5); ctx.quadraticCurveTo(x, ey + 7, x + 5, ey + 5.5); });
    });

    // nose, shaded on the right
    const nl = 18 + s.nose * 10;
    stroke(ctx, 1.6, () => { ctx.moveTo(cx + 5, ey + 4); ctx.quadraticCurveTo(cx + 9, ey + nl * 0.6, cx + 8, ey + nl); });
    stroke(ctx, 1.6, () => { ctx.moveTo(cx + 8, ey + nl); ctx.quadraticCurveTo(cx + 2, ey + nl + 5, cx - 5, ey + nl + 1); });
    stroke(ctx, 1.4, () => { ctx.moveTo(cx - 9, ey + nl - 1); ctx.quadraticCurveTo(cx - 7, ey + nl + 2, cx - 4, ey + nl + 1); });

    // mouth
    const mw = 13 + s.mouth * 6;
    const y = my;
    ctx.fillStyle = INK;
    switch (mood) {
      case "smile":
        stroke(ctx, 2.1, () => { ctx.moveTo(cx - mw, y - 2); ctx.quadraticCurveTo(cx, y + 8, cx + mw, y - 2); });
        break;
      case "grin":
        ctx.fillStyle = PAPER;
        ctx.beginPath(); ctx.moveTo(cx - mw - 1, y - 3); ctx.quadraticCurveTo(cx, y + 1, cx + mw + 1, y - 3); ctx.quadraticCurveTo(cx, y + 15, cx - mw - 1, y - 3); ctx.fill();
        stroke(ctx, 2, () => { ctx.moveTo(cx - mw - 1, y - 3); ctx.quadraticCurveTo(cx, y + 1, cx + mw + 1, y - 3); ctx.quadraticCurveTo(cx, y + 15, cx - mw - 1, y - 3); });
        stroke(ctx, 1, () => { ctx.moveTo(cx - mw + 3, y + 1.5); ctx.quadraticCurveTo(cx, y + 4, cx + mw - 3, y + 1.5); });
        break;
      case "worried":
        stroke(ctx, 2, () => { ctx.moveTo(cx - mw, y + 2); ctx.bezierCurveTo(cx - mw / 3, y - 3, cx + mw / 3, y + 4, cx + mw, y); });
        break;
      case "angry":
        stroke(ctx, 2.3, () => { ctx.moveTo(cx - mw, y + 3); ctx.quadraticCurveTo(cx, y - 5, cx + mw, y + 3); });
        break;
      case "sad":
        stroke(ctx, 2, () => { ctx.moveTo(cx - mw + 2, y + 4); ctx.quadraticCurveTo(cx, y - 2, cx + mw - 2, y + 4); });
        break;
      case "shock":
        ctx.beginPath(); ctx.ellipse(cx, y + 3, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
        break;
      case "shout":
        ctx.beginPath(); ctx.ellipse(cx, y + 4, 12, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PAPER; ctx.fillRect(cx - 8, y - 4.5, 16, 3.5);
        break;
      case "smug":
        stroke(ctx, 2.1, () => { ctx.moveTo(cx - mw, y + 1); ctx.quadraticCurveTo(cx + 3, y + 3, cx + mw + 2, y - 5); });
        break;
      default:
        stroke(ctx, 2, () => { ctx.moveTo(cx - mw, y); ctx.quadraticCurveTo(cx, y + 2, cx + mw, y); });
    }
    if (mood !== "shout" && mood !== "shock") stroke(ctx, 1.1, () => { ctx.moveTo(cx - 6, y + 9); ctx.quadraticCurveTo(cx, y + 10.5, cx + 6, y + 9); });

    // age
    if (s.age > 0.45) {
      stroke(ctx, 1, () => { ctx.moveTo(cx - 16, by - 9); ctx.quadraticCurveTo(cx, by - 12, cx + 16, by - 9); });
      if (s.age > 0.6) {
        stroke(ctx, 1.1, () => { ctx.moveTo(cx - 14, ey + 22); ctx.quadraticCurveTo(cx - 20, my - 4, cx - mw - 3, my + 4); });
        stroke(ctx, 1.1, () => { ctx.moveTo(cx + 15, ey + 22); ctx.quadraticCurveTo(cx + 21, my - 4, cx + mw + 3, my + 4); });
      }
      if (s.age > 0.75) {
        [-1, 1].forEach((side) => stroke(ctx, 0.9, () => { const x = cx + side * (ex + 10); ctx.moveTo(x, ey - 1); ctx.lineTo(x + side * 5, ey - 3); ctx.moveTo(x, ey + 2); ctx.lineTo(x + side * 5, ey + 3); }));
      }
    }

    // glasses
    if (s.glasses !== "none") {
      const lw = s.glasses === "thick" ? 3.4 : 1.8;
      [-1, 1].forEach((side) => {
        const x = cx + side * ex;
        stroke(ctx, lw, () => {
          if (s.glasses === "round") ctx.arc(x, ey + 1, 11, 0, Math.PI * 2);
          else ctx.roundRect(x - 12, ey - 7, 24, 16, 4);
        });
        stroke(ctx, 1.4, () => { ctx.moveTo(x + side * 12, ey); ctx.lineTo(cx + side * (w + 1), ey + 2); });
      });
      stroke(ctx, lw * 0.8, () => { ctx.moveTo(cx - ex + 11, ey); ctx.quadraticCurveTo(cx, ey - 4, cx + ex - 11, ey); });
    }

    // hair detail
    ctx.save();
    if (s.hair === "slick") {
      [-14, -4, 8].forEach((dx) => stroke(ctx, 1.3, () => { ctx.moveTo(cx + dx - 8, cy - h * 0.5); ctx.quadraticCurveTo(cx + dx, cy - h - 4, cx + dx + 14, cy - h - 8); }, "rgba(253,253,251,.75)"));
    } else if (s.hair === "side") {
      stroke(ctx, 1.4, () => { ctx.moveTo(cx - w * 0.38, cy - h * 0.62); ctx.quadraticCurveTo(cx - w * 0.42, cy - h - 2, cx - w * 0.3, cy - h - 10); }, "rgba(253,253,251,.8)");
    } else if (s.hair === "short" || s.hair === "long" || s.hair === "bob") {
      stroke(ctx, 1.1, () => { ctx.moveTo(cx - 6, cy - h * 0.6); ctx.quadraticCurveTo(cx - 2, cy - h - 4, cx + 10, cy - h - 10); }, "rgba(253,253,251,.6)");
    }
    ctx.restore();

    // clothes
    if (s.top === "suit" || s.top === "blazer") {
      stroke(ctx, 1.6, () => { ctx.moveTo(cx - 20, 160); ctx.lineTo(cx - 6, 196); ctx.moveTo(cx + 20, 160); ctx.lineTo(cx + 6, 196); });
      stroke(ctx, 1.4, () => { ctx.moveTo(cx - 20, 160); ctx.lineTo(cx - 9, 170); ctx.lineTo(cx - 3, 162); ctx.moveTo(cx + 20, 160); ctx.lineTo(cx + 9, 170); ctx.lineTo(cx + 3, 162); });
    } else if (s.top === "vest") {
      stroke(ctx, 1.5, () => { ctx.moveTo(cx - 14, 162); ctx.lineTo(cx - 4, 175); ctx.lineTo(cx, 166); ctx.lineTo(cx + 4, 175); ctx.lineTo(cx + 14, 162); });
      stroke(ctx, 1.2, () => { ctx.moveTo(84, 166); ctx.lineTo(96, 200); ctx.moveTo(116, 166); ctx.lineTo(104, 200); });
      stroke(ctx, 1, () => { ctx.moveTo(cx, 176); ctx.lineTo(cx, 200); });
    } else if (s.top === "hoodie") {
      stroke(ctx, 1.4, () => { ctx.moveTo(cx - 8, 168); ctx.lineTo(cx - 10, 194); ctx.moveTo(cx + 8, 168); ctx.lineTo(cx + 10, 192); });
    } else if (s.top === "tee" || s.top === "sweater" || s.top === "scrubs") {
      stroke(ctx, 1.5, () => { ctx.moveTo(cx - 20, 161); ctx.quadraticCurveTo(cx, 176, cx + 20, 161); });
    }
    if (s.earring) { stroke(ctx, 1.4, () => { ctx.arc(cx - w - 1, ey + 21, 2.6, 0, Math.PI * 2); }); }
    if (s.headset) {
      stroke(ctx, 4, () => { ctx.arc(cx, cy - 4, w + 7, Math.PI * 1.08, Math.PI * 1.92); });
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.roundRect(cx - w - 9, ey - 2, 9, 20, 3); ctx.fill();
      ctx.beginPath(); ctx.roundRect(cx + w, ey - 2, 9, 20, 3); ctx.fill();
      stroke(ctx, 2.4, () => { ctx.moveTo(cx - w - 4, ey + 16); ctx.quadraticCurveTo(cx - w + 2, my + 6, cx - mw - 4, my + 2); });
    }
  };

  // Pass 2: the dot screen, at 45 degrees like newsprint.
  const halftone = (src, out, px) => {
    const sctx = src.getContext("2d");
    const data = sctx.getImageData(0, 0, px, px).data;
    const octx = out.getContext("2d");
    const sp = Math.max(2.0, px / 46);
    const rmax = sp * 0.76;
    const c = Math.SQRT1_2;
    octx.fillStyle = INK;
    const n = Math.ceil((px * 1.5) / sp);
    for (let i = -n; i <= n; i++) {
      for (let j = -n; j <= n; j++) {
        const x = px / 2 + (i - j) * c * sp;
        const y = px / 2 + (i + j) * c * sp;
        if (x < 0 || y < 0 || x >= px || y >= px) continue;
        const k = ((y | 0) * px + (x | 0)) * 4;
        const dark = 1 - data[k] / 255;
        if (dark <= 0.05) continue;
        const r = rmax * Math.pow(dark, 0.72);
        if (r < 0.3) continue;
        octx.beginPath(); octx.arc(x, y, r, 0, Math.PI * 2); octx.fill();
      }
    }
  };

  const render = (spec, mood, px) => {
    const s = { ...DEFAULTS, ...spec };
    const g = geom(s);
    const k = px / D;
    const tone = document.createElement("canvas");
    tone.width = tone.height = px;
    const tctx = tone.getContext("2d");
    tctx.scale(k, k);
    drawTone(tctx, s, g);
    const out = document.createElement("canvas");
    out.width = out.height = px;
    const octx = out.getContext("2d");
    octx.fillStyle = PAPER; octx.fillRect(0, 0, px, px);
    halftone(tone, out, px);
    octx.save(); octx.scale(k, k);
    drawLines(octx, s, g, mood);
    octx.restore();
    return out.toDataURL("image/png");
  };

  return {
    moods: MOODS,
    url(spec = {}, mood = "neutral", px = 160) {
      const m = MOODS.includes(mood) ? mood : "neutral";
      const key = JSON.stringify([spec, m, px]);
      if (!cache.has(key)) cache.set(key, render(spec, m, px));
      return cache.get(key);
    },
  };
})();

// Small synthesized sound effects (Web Audio). Silent until the first click or key; mute is remembered.
window.Sfx = (() => {
  "use strict";
  let ctx = null;
  let master = null;
  let muted = false;
  try { muted = localStorage.getItem("play:sound") === "off"; } catch (e) { /* storage off */ }

  const ensure = () => {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    return ctx;
  };

  const tone = (freq, dur, { type = "sine", gain = 0.06, at = 0, slide = 0 } = {}) => {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  };

  const noise = (dur, { gain = 0.03, at = 0, freq = 2400 } = {}) => {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + at;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(master);
    src.start(t0);
  };

  const SOUNDS = {
    ping: () => { tone(988, 0.09, { gain: 0.045 }); tone(1480, 0.13, { gain: 0.035, at: 0.07 }); },
    send: () => tone(660, 0.07, { type: "triangle", gain: 0.04 }),
    key: () => noise(0.03, { gain: 0.05, freq: 3200 }),
    flash: () => { [0, 0.15, 0.3].forEach((a) => tone(233, 0.11, { type: "square", gain: 0.03, at: a })); },
    good: () => { [523, 659, 784].forEach((f, i) => tone(f, 0.13, { type: "triangle", gain: 0.05, at: i * 0.07 })); },
    bad: () => tone(311, 0.38, { type: "sawtooth", gain: 0.03, slide: 0.5 }),
    cash: () => { tone(1568, 0.07, { type: "square", gain: 0.02 }); tone(2093, 0.2, { type: "square", gain: 0.02, at: 0.07 }); },
    bell: () => { tone(880, 1.3, { gain: 0.055 }); tone(1320, 1.0, { gain: 0.018 }); tone(1760, 0.7, { gain: 0.012 }); },
    alarm: () => { for (let i = 0; i < 4; i++) { tone(880, 0.11, { type: "square", gain: 0.025, at: i * 0.24 }); tone(622, 0.11, { type: "square", gain: 0.025, at: i * 0.24 + 0.12 }); } },
    tick: () => tone(1250, 0.018, { type: "square", gain: 0.01 }),
    lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, { type: "triangle", gain: 0.05, at: i * 0.2 })); },
    win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { type: "triangle", gain: 0.05, at: i * 0.1 })); },
    thud: () => { tone(90, 0.25, { type: "sine", gain: 0.12, slide: 0.6 }); noise(0.08, { gain: 0.05, freq: 300 }); },
  };

  return {
    play(name) {
      if (muted) return;
      const c = ensure();
      if (!c) return;
      if (c.state === "suspended") c.resume();
      try { if (SOUNDS[name]) SOUNDS[name](); } catch (e) { /* audio refused */ }
    },
    get muted() { return muted; },
    setMuted(m) {
      muted = !!m;
      try { localStorage.setItem("play:sound", muted ? "off" : "on"); } catch (e) { /* storage off */ }
    },
    unlock() { const c = ensure(); if (c && c.state === "suspended") c.resume(); },
    names: Object.keys(SOUNDS),
  };
})();

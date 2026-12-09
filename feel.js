/* Sound and vibration for Bubutchki's Day Planner. Every sound is made in the browser, so there are no
   audio files. Vibration works on Android phones. iPhones don't let websites vibrate, but Safari plays a
   light tap when a switch is flipped, so the planner uses a hidden switch for that. The bell button in
   the header turns both off and on, and the phone remembers the choice. */
(() => {
const KEY = "bubutchki-day-planner-feel";
let on = true;
try { on = localStorage.getItem(KEY) !== "off"; } catch (e) {}

/* sound */
let ctx = null, out = null;
function audio() {
  if (!on) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    if (!ctx) { ctx = new AC(); out = ctx.createGain(); out.gain.value = 0.55; out.connect(ctx.destination); }
    if (ctx.state === "suspended") ctx.resume();
  } catch (e) { return null; }
  return ctx;
}
// a small bell: one clear note with two quieter, slightly out-of-tune overtones
function bell(freq, delay = 0, vol = 0.16, len = 1.2) {
  const c = audio(); if (!c) return;
  const t = c.currentTime + delay;
  [[1, 1], [2.76, 0.3], [5.4, 0.1]].forEach(([m, v]) => {
    const o = c.createOscillator(), g = c.createGain(), end = t + len / Math.sqrt(m);
    o.type = "sine"; o.frequency.value = freq * m;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(g); g.connect(out); o.start(t); o.stop(end + 0.05);
  });
}
function noiseBuffer(c, seconds) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
// sleigh bells: short bright bursts of filtered noise
function sleigh(delay = 0, hits = 7) {
  const c = audio(); if (!c) return;
  const buf = noiseBuffer(c, 0.12);
  for (let i = 0; i < hits; i++) {
    const t = c.currentTime + delay + i * 0.085 + Math.random() * 0.012;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = "bandpass"; f.frequency.value = 6500 + Math.random() * 2000; f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(i % 2 ? 0.07 : 0.11, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 0.12);
  }
}
// a purr: soft rumbling noise that pulses about 25 times a second, in two breaths
function purr(delay = 0, seconds = 1.5) {
  const c = audio(); if (!c) return;
  const n = Math.ceil(c.sampleRate * seconds), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / c.sampleRate, breath = t < seconds / 2 ? t / (seconds / 2) : (t - seconds / 2) / (seconds / 2);
    const rate = t < seconds / 2 ? 24 : 27, pulse = Math.pow(0.5 + 0.5 * Math.sin(2 * Math.PI * rate * t), 3);
    lp += 0.08 * ((Math.random() * 2 - 1) - lp);
    d[i] = lp * pulse * Math.sin(Math.PI * breath) * 2.2;
  }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = "bandpass"; f.frequency.value = 420; f.Q.value = 0.6; g.gain.value = 0.9;
  s.connect(f); f.connect(g); g.connect(out); s.start(c.currentTime + delay);
}
function tick(delay = 0, freq = 1700) {
  const c = audio(); if (!c) return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = "triangle"; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + 0.05);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.08);
}

/* vibration */
const canVibrate = typeof navigator.vibrate === "function";
const touch = matchMedia("(pointer: coarse)").matches;
function switchTap() {
  try {
    const label = document.createElement("label"), input = document.createElement("input");
    label.setAttribute("aria-hidden", "true"); label.style.display = "none";
    input.type = "checkbox"; input.setAttribute("switch", "");
    label.appendChild(input); document.head.appendChild(label); label.click(); label.remove();
  } catch (e) {}
}
// pattern: vibrate, pause, vibrate... in milliseconds
function buzz(pattern) {
  if (!on || !touch) return;
  if (canVibrate) { try { navigator.vibrate(pattern); } catch (e) {} return; }
  const p = [].concat(pattern);
  let at = 0;
  for (let i = 0; i < p.length && i < 6; i += 2) { setTimeout(switchTap, at); at += p[i] + (p[i + 1] || 0); }
}

// the light string climbs a cheerful scale, one note per answer
const SCALE = [784, 880, 988, 1175, 1319, 1568, 1760, 1976, 2349, 2637];
const PURR = [18, 26, 18, 26, 18, 26, 18, 26, 18, 26, 18, 26, 18, 26, 18];

window.Feel = {
  get on() { return on; },
  answer(i) { bell(SCALE[Math.min(i, SCALE.length - 1)]); buzz(14); },
  back() { bell(659, 0, 0.1, 0.7); buzz(8); },
  tap() { tick(); buzz(10); },
  done() {
    [1047, 1319, 1568, 2093].forEach((f, i) => bell(f, 0.25 + i * 0.11, 0.14));
    sleigh(0.3); purr(1.05);
    buzz([22, 60, 22, 60, 40, 220].concat(PURR));
  },
  pet() { purr(0, 1.3); buzz(PURR); },
  set(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) {}
    if (on) { bell(1319, 0, 0.12, 0.8); buzz(14); }
  }
};
})();

/* Sound and vibration for Bubutchki's Day Planner. Every sound is made in the browser, except his purr: that
   is a real cat's, the same recording as in Bubutchki's Kitchen (purr.mp3). Vibration works on Android phones. iPhones don't let websites vibrate, but Safari plays a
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
    if (!ctx) {
      ctx = new AC(); out = ctx.createGain(); out.gain.value = 0.55; out.connect(ctx.destination);
      // a silent blip right away, so iPhones let the purr play once the file is ready
      const u = ctx.createBufferSource(); u.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); u.connect(ctx.destination); u.start(0);
    }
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
/* his purr, the same as in Bubutchki's Kitchen: a real cat's, cut from a recording. purr.mp3 holds two breaths,
   1.7 seconds. Until that file is ready, or if it can't load, the made-up purr below plays instead. */
let pbuf = null, pload = null, purrBytes = null;
const fetchPurr = () => (purrBytes = fetch("purr.mp3").then(r => r.ok ? r.arrayBuffer() : Promise.reject(new Error("purr"))));
setTimeout(() => { if (!purrBytes) fetchPurr().catch(() => { purrBytes = null; }); }, 1500);
function loadPurr(c) {
  if (!pload) pload = (purrBytes || fetchPurr()).then(a => new Promise((ok, bad) => c.decodeAudioData(a, ok, bad)))
    .then(b => (pbuf = b), e => { pload = null; purrBytes = null; throw e; });
  return pload;
}
function realPurr(c, delay, seconds) {
  try {
    const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + delay + 0.01, len = Math.min(seconds, pbuf.duration);
    s.buffer = pbuf; s.connect(g); g.connect(out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.03);
    g.gain.setValueAtTime(1, t + Math.max(0.04, len - 0.15)); g.gain.linearRampToValueAtTime(0, t + len);
    s.start(t); s.stop(t + len + 0.02);
  } catch (e) {}
}
function purr(delay = 0, seconds = 1.7) {
  const c = audio(); if (!c) return;
  if (pbuf) return realPurr(c, delay, seconds);
  let done = false;
  const made = () => { if (!done) { done = true; madePurr(c, delay, seconds); } };
  const wait = setTimeout(made, 300);
  loadPurr(c).then(() => { if (!done) { done = true; clearTimeout(wait); realPurr(c, delay, seconds); } }, () => { clearTimeout(wait); made(); });
}
// the made-up purr: soft rumbling noise that pulses about 25 times a second, in two breaths
function madePurr(c, delay, seconds) {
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
  pet() { purr(0, 1.7); buzz(PURR); },
  set(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? "on" : "off"); } catch (e) {}
    if (on) { bell(1319, 0, 0.12, 0.8); buzz(14); }
  }
};
})();

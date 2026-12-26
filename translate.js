/* "What does it say?" (#translate): point the camera at a menu, a sign or a notice, and it's in the language of the app.
   On the phone the app does it all by itself, in translate/worker.js: live in the camera picture, or in a photo. It
   downloads what it needs once and works without internet after that. Nothing leaves the phone, unless you send a photo on.
   Inside Claude there's no live camera, so a photo goes to Claude there, and you can go on asking about it.
   app.js calls Translate.show(...) with a few of its own helpers, and Translate.hide() when you leave the page. */
(() => {
const {T, H, tx, esc} = LANG;
/* It translates into the language of the app (TO), out of the others. Whole sentences for each language, because the words
   around its name change with it. The app puts them into its own language when they show (T, H). */
let TO = "en", LANGS = [];
const NAMES = {it: "Italian", fr: "French", de: "German", en: "English"};
const LEARN = {it: "Learn Italian", fr: "Learn French", de: "Learn German", en: "Learn English"};
const FROM = {it: "Translated from Italian.", fr: "Translated from French.", de: "Translated from German.", en: "Translated from English."};
const LEARNED = {it: "Italian is ready.", fr: "French is ready.", de: "German is ready.", en: "English is ready."};
const NOT_YET = {it: "This is Italian, and Bubutchki hasn't learned that yet.", fr: "This is French, and Bubutchki hasn't learned that yet.", de: "This is German, and Bubutchki hasn't learned that yet.", en: "This is English, and Bubutchki hasn't learned that yet."};
// what a language needs besides the eyes: the way from it into English, and from English into the app's language
const needs = l => [l !== "en" && l, TO !== "en" && "to-" + TO].filter(Boolean);
let PACK = null;                       // the list of what there is to download (translate/pack.js), when somebody needs it
let A = null, open = false;            // the app's helpers, and whether this page is showing
const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const size = l => (PACK.parts[l] || []).reduce((n, f) => n + f.size, 0);
// how much of a language still has to be downloaded
const toGet = l => needs(l).filter(p => !parts[p]).reduce((n, p) => n + size(p), parts.eyes ? 0 : size("eyes"));
const mb = n => Math.max(1, Math.round(n / 1e6));

/* ---------- the worker ---------- */
let worker = null, count = 0, calls = {}, ready = [], rest = 0;
function ask(m, move, step) {
  if (!worker) {
    worker = new Worker("translate/worker.js");
    worker.onmessage = ({data: d}) => {
      const c = calls[d.n]; if (!c) return;
      if (d.step) return c.step && c.step(d.step);
      delete calls[d.n]; d.err !== undefined ? c.no(new Error(d.err)) : c.ok(d.ok);
    };
    worker.onerror = e => { if (e.preventDefault) e.preventDefault(); stopWorker("old"); };
  }
  return new Promise((ok, no) => { const n = ++count; calls[n] = {ok, no, step}; worker.postMessage({...m, n}, move || []); });
}
// it needs a lot of memory, so it goes when nobody needs it
function stopWorker(why) {
  if (worker) worker.terminate();
  worker = null; ready = [];
  const c = calls; calls = {}; Object.values(c).forEach(x => x.no(new Error(why || "stopped")));
}

/* ---------- what's on the phone already ---------- */
const script = src => new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(); }; document.head.append(s); });
async function packList() { if (PACK) return; await script("translate/store.js"); await script("translate/pack.js"); PACK = window.PACK; }
async function stock() {
  const here = new Set(await Store.list().catch(() => [])), out = {};
  Object.keys(PACK.parts).forEach(p => { out[p] = PACK.parts[p].every(f => here.has(f.sha)) || (p === "eyes" ? ready.length > 0 : ready.some(l => needs(l).includes(p))); });
  parts = out;
  return Object.fromEntries(LANGS.map(l => [l, out.eyes && needs(l).every(p => out[p])]));
}
let parts = {}, store = {}, busy = "";  // which parts are here, which languages it knows, and the one that's just being fetched

const WHY = {
  old: "This phone's browser is too old for the translator. On an iPhone it needs iOS 16.4 or newer.",
  net: "The download stopped. Check the internet connection and try again. What's here already stays."
};
async function getReady(langs, on) {
  const got = await ask({do: "open", langs, to: TO}, null, on);
  ready = got;
  store = await stock();
  return got;
}

/* ---------- the page ---------- */
function show(app) {
  A = app; open = true; clearTimeout(rest);
  TO = LANG.code; LANGS = ["it", "fr", "de", "en"].filter(l => l !== TO);
  A.hero(T("What does it say?"), A.claude ? T("Take a photo of a menu, a sign or a notice, and Claude puts it into English.") : T("Point the camera at a menu, a sign or a notice, and Bubutchki puts it into English."), true);
  if (A.claude) return claudePage();
  A.view.innerHTML = `<section class="wrap say" id="say">
    <div id="sayready"></div>
    <div id="sayuse" hidden>
      <div class="row first" id="saystart"><button type="button" class="btn gold" id="saycam">${H("Turn on the camera")}</button><button type="button" class="btn" id="sayshot">${H("Take a photo")}</button><button type="button" class="btn" id="saypick">${H("Choose a photo")}</button></div>
      <div class="stage" id="stage" hidden><video id="sayvideo" playsinline muted autoplay aria-hidden="true"></video><canvas id="saycanvas" aria-hidden="true"></canvas></div>
      <div class="row tight" id="saybtns"></div>
      <p class="status" id="saystat" role="status"></p>
      <div id="saymiss"></div>
      <h2 id="sayh" tabindex="-1" hidden>${H("In English")}</h2>
      <ol class="words" id="said" role="list"></ol>
      <p class="hint" id="saycare" hidden>${H(CARE)}</p>
      <div class="row" id="sayafter"></div>
      <div id="saymore"></div>
    </div>
    <input type="file" id="sayfile1" accept="image/*" capture="environment" hidden tabindex="-1"><input type="file" id="sayfile2" accept="image/*" hidden tabindex="-1">
    <div class="row"><a class="btn" href="${A.home}">${esc(A.back)}</a></div></section>`;
  $("saycam").addEventListener("click", () => { A.F.tap(); camera(); });
  $("sayshot").addEventListener("click", () => { A.F.tap(); $("sayfile1").click(); });
  $("saypick").addEventListener("click", () => { A.F.tap(); $("sayfile2").click(); });
  ["sayfile1", "sayfile2"].forEach(id => $(id).addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) photo(f); }));
  begin();
}
function hide() {
  if (!open) return;
  open = false; cameraOff(); hush();
  clearTimeout(rest); rest = setTimeout(() => { if (!open) stopWorker(); }, 45000);
}

async function begin() {
  try { await packList(); } catch (e) { if (open && $("sayready")) $("sayready").innerHTML = `<div class="note"><p>${H("The translator is on the app's own page: {link}.", {link: `<a href="${A.site}#translate">${H("open it there")}</a>`})}</p></div>`; return; }
  store = await stock();
  if (!open || !$("sayready")) return;
  const mine = LANGS.filter(l => store[l]);
  if (!mine.length) return firstTime();
  $("sayready").innerHTML = ""; $("sayuse").hidden = false;
  if (!("mediaDevices" in navigator)) $("saycam").hidden = true;
  more();
  // from the phone's own store, so this only takes a moment
  if (!mine.every(l => ready.includes(l))) { say(T("Getting ready...")); try { await getReady(mine.slice(-2)); say(""); } catch (e) { fail(e); } }
}
const CARE = "A translation can be wrong. If something matters, like an allergy, ask the people there too.";
const say = t => { const s = $("saystat"); if (s && s.textContent !== t) s.textContent = t; };
const fail = e => { if (open) say(e.message === "stopped" ? "" : T(WHY[e.message] || "Something went wrong. Try it again.")); };

const getBtn = (l, gold) => `<button type="button" class="btn${gold ? " gold" : ""}" data-get="${l}">${H(LEARN[l])} (${H("{n} MB", {n: mb(toGet(l))})})</button>`;
// the first time: what it needs, for the language of the place first
function firstTime(note) {
  const home = LANGS.includes(A.tongue) ? A.tongue : LANGS[0], list = [home].concat(LANGS.filter(l => l !== home));
  $("sayuse").hidden = true;
  $("sayready").innerHTML = `<div class="note"><p><b>${H("Bubutchki has to learn it first.")}</b> ${H("He reads and translates on the phone itself. Your pictures stay on it, and it works without internet too. He only has to download what he needs once, best on Wi-Fi.")}</p></div>
    <div class="row first">${list.map((l, i) => getBtn(l, !i)).join("")}</div>
    <div class="load" id="sayload" hidden><progress id="saybar" max="100" value="0" aria-label="${H("Download")}"></progress></div>
    <p class="status" id="saywait" role="status">${note ? esc(note) : ""}</p>`;
  $("sayready").querySelectorAll("[data-get]").forEach(b => b.addEventListener("click", () => { A.F.tap(); fetchLang(b.dataset.get, true); }));
}
async function fetchLang(l, first) {
  if (busy) return; busy = l;
  const box = first ? $("sayready") : $("saymore");
  box.querySelectorAll("[data-get]").forEach(b => { b.disabled = true; });
  const load = box.querySelector(".load"), bar = box.querySelector("progress"), text = box.querySelector(".status");
  load.hidden = false; text.textContent = T("Starting...");
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  let lock = null; try { lock = await navigator.wakeLock.request("screen"); } catch (e) {}
  let spoken = 0;
  const on = ({got, of}) => { if (!open || !bar.isConnected) return; const p = Math.min(100, Math.round(got / of * 100)); bar.value = p; if (p >= spoken + 10 || p === 100) { spoken = p; text.textContent = p >= 100 ? T("Almost there...") : T("{got} of {all} MB", {got: mb(got), all: mb(of)}); } };
  try {
    const keep = first ? [] : ready.filter(x => x !== l).slice(-1);
    await getReady(keep.concat(l), on);
    busy = ""; A.F.done();
    if (!open || !$("sayready")) return;
    await begin(); say(T(LEARNED[l]));
    if (still && last && last.missing.includes(l)) reading();
  } catch (e) {
    busy = ""; store = await stock();
    if (!open || !$("sayready")) return;
    const why = T(WHY[e.message] || "The download stopped. Try it again.");
    if (first) firstTime(why); else { more(); $("saymore").querySelector("details").open = true; $("saymore").querySelector(".status").textContent = why; }
  } finally { if (lock) lock.release().catch(() => {}); }
}
// the other languages
function more() {
  const box = $("saymore"); if (!box) return;
  const have = LANGS.filter(l => store[l]), need = LANGS.filter(l => !store[l]);
  box.innerHTML = `<details class="tongues"${need.length === LANGS.length ? " open" : ""}><summary>${H("Languages")}</summary><p>${H("On this phone: {languages}. Bubutchki works out by himself which one it is.", {languages: esc(LANG.list(have.map(l => T(NAMES[l]))))})}</p>
    ${need.length ? `<div class="row first">${need.map(l => getBtn(l)).join("")}</div>` : ""}
    <div class="load" hidden><progress max="100" value="0" aria-label="${H("Download")}"></progress></div><p class="status" role="status"></p></details>`;
  box.querySelectorAll("[data-get]").forEach(b => b.addEventListener("click", () => { A.F.tap(); fetchLang(b.dataset.get); }));
}

/* ---------- the live camera ---------- */
let stream = null, live = false, still = null, last = null, plain = false, seen = "", closer = 1;
async function camera() {
  hush(); still = null; last = null; seen = ""; plain = false; closer = 1; anchor = null;
  say(T("Starting the camera..."));
  try {
    stream = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: {ideal: "environment"}, width: {ideal: 1920}, height: {ideal: 1080}}});
  } catch (e) {
    say(T(e.name === "NotAllowedError" ? "The camera isn't allowed yet. Allow it for this app in the phone's settings, or take a photo instead." : "The camera didn't start. Take a photo instead."));
    return;
  }
  if (!open || !$("sayvideo")) return cameraOff();
  const v = $("sayvideo"), stage = $("stage");
  v.srcObject = stream; v.style.transform = ""; stage.className = "stage live"; stage.hidden = false; stage.style.aspectRatio = "";
  $("saystart").hidden = true; $("said").innerHTML = ""; $("sayh").hidden = $("saycare").hidden = true; $("saymiss").innerHTML = ""; $("sayafter").innerHTML = "";
  await v.play().catch(() => {});
  liveButtons();
  stage.scrollIntoView({behavior: A.reduce ? "auto" : "smooth", block: "start"});
  live = true; loop(); follow();
}
function cameraOff() {
  live = false;
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null;
  const v = $("sayvideo"); if (v) v.srcObject = null;
}
const track = () => stream && stream.getVideoTracks()[0];
function liveButtons() {
  const t = track(), can = t && t.getCapabilities ? t.getCapabilities() : {};
  $("saybtns").innerHTML = `<button type="button" class="btn gold" id="sayhold">${H("Hold the picture")}</button><button type="button" class="btn" id="saynear" aria-pressed="false">${H("Zoom in")}</button>${can.torch ? `<button type="button" class="btn" id="saylight" aria-pressed="false">${H("Light")}</button>` : ""}<button type="button" class="btn" id="sayoff">${H("Turn off")}</button>`;
  $("sayhold").addEventListener("click", () => { A.F.tap(); hold(); });
  $("sayoff").addEventListener("click", () => { A.F.tap(); cameraOff(); reset(); });
  // the camera's own zoom is sharper. Without one, the middle of the picture has to do.
  $("saynear").addEventListener("click", async () => {
    A.F.tap(); const on = $("saynear").getAttribute("aria-pressed") !== "true", z = can.zoom && can.zoom.max >= (can.zoom.min || 1) * 1.8;
    if (z) await t.applyConstraints({advanced: [{zoom: Math.min(can.zoom.max, (can.zoom.min >= 1 ? can.zoom.min : 1) * (on ? 2 : 1))}]}).catch(() => {}); else closer = on ? 2 : 1;
    if ($("sayvideo")) $("sayvideo").style.transform = closer > 1 ? `scale(${closer})` : "";
    if ($("saynear")) $("saynear").setAttribute("aria-pressed", on);
    anchor = null;
  });
  const l = $("saylight"); if (l) l.addEventListener("click", () => { const on = l.getAttribute("aria-pressed") !== "true"; t.applyConstraints({advanced: [{torch: on}]}).then(() => l.setAttribute("aria-pressed", on)).catch(() => {}); });
}
function reset() {
  $("stage").hidden = true; $("saybtns").innerHTML = ""; $("saystart").hidden = false; $("said").innerHTML = ""; $("sayh").hidden = $("saycare").hidden = true; $("sayafter").innerHTML = ""; $("saymiss").innerHTML = ""; say("");
}
// the part of the camera picture that shows on the stage
let work = null;
function part() {
  const v = $("sayvideo"), s = $("stage"), vw = v.videoWidth, vh = v.videoHeight, want = s.clientWidth / s.clientHeight;
  const sw = (vw / vh > want ? vh * want : vw) / closer, sh = (vw / vh > want ? vh : vw / want) / closer;
  return [(vw - sw) / 2, (vh - sh) / 2, sw, sh];
}
function frame(most) {
  const v = $("sayvideo"), [sx, sy, sw, sh] = part(), k = Math.min(1, most / Math.max(sw, sh));
  const c = most > 1300 ? document.createElement("canvas") : (work || (work = document.createElement("canvas")));
  const w = Math.round(sw * k), h = Math.round(sh * k); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  c.getContext("2d", {willReadFrequently: true}).drawImage(v, sx, sy, sw, sh, 0, 0, w, h);
  return c;
}
/* Reading takes a moment, and a hand is never quite still. So the labels follow the picture in between: a tiny grey copy of
   it shows how far it has moved since the frame they belong to. If it has moved too far, they step aside. */
const TW = 60;
let tinyC = null, anchor = null, shift = [0, 0], lost = 0;
function tiny() {
  const s = $("stage"), h = Math.round(TW * s.clientHeight / s.clientWidth);
  if (!tinyC) tinyC = document.createElement("canvas");
  if (tinyC.width !== TW || tinyC.height !== h) { tinyC.width = TW; tinyC.height = h; }
  const x = tinyC.getContext("2d", {willReadFrequently: true}); x.drawImage($("sayvideo"), ...part(), 0, 0, TW, h);
  const d = x.getImageData(0, 0, TW, h).data, g = new Float32Array(TW * h); let sum = 0;
  for (let i = 0, k = 0; i < g.length; i++, k += 4) sum += g[i] = d[k] + 2 * d[k + 1] + d[k + 2];
  sum /= g.length; for (let i = 0; i < g.length; i++) g[i] -= sum;
  return {g, h};
}
// how far picture b has moved from picture a, near a first guess: [x, y, how different they still are, compared with not looking]
function moved(a, b, [gx, gy], r) {
  const h = a.h, cost = (dx, dy) => {
    let s = 0, n = 0;
    for (let y = Math.max(1, -dy); y < Math.min(h - 1, h - dy); y += 2) for (let x = Math.max(1, -dx), i = y * TW + x, j = (y + dy) * TW + x + dx, e = Math.min(TW - 1, TW - dx); x < e; x += 2, i += 2, j += 2) { s += Math.abs(a.g[i] - b.g[j]); n++; }
    return n > 200 ? s / n : Infinity;
  };
  let best = [Infinity, 0, 0], sum = 0, n = 0;
  const cx = Math.round(gx), cy = Math.round(gy);
  for (let dy = cy - r; dy <= cy + r; dy++) for (let dx = cx - r; dx <= cx + r; dx++) { const c = cost(dx, dy); if (c === Infinity) continue; sum += c; n++; if (c < best[0]) best = [c, dx, dy]; }
  const [c, dx, dy] = best, fine = (l, m) => l === Infinity || m === Infinity || l + m - 2 * c <= 0 ? 0 : Math.max(-0.5, Math.min(0.5, (l - m) / (2 * (l + m - 2 * c))));
  return [dx + fine(cost(dx - 1, dy), cost(dx + 1, dy)), dy + fine(cost(dx, dy - 1), cost(dx, dy + 1)), n ? c / (sum / n) : 1];
}
function place(dx, dy, on) {
  const c = $("saycanvas"), k = $("stage").clientWidth / TW;
  c.style.transform = on ? `translate(${(dx * k).toFixed(1)}px,${(dy * k).toFixed(1)}px)` : ""; c.style.opacity = on ? "" : "0";
}
function follow() {
  let odd = false;
  const step = () => {
    if (!live || !open || !$("sayvideo")) { const c = $("saycanvas"); if (c) { c.style.transform = ""; c.style.opacity = ""; } return; }
    requestAnimationFrame(step);
    if ((odd = !odd) || !anchor || document.hidden || $("sayvideo").readyState < 2) return;
    const now = tiny(); if (now.h !== anchor.h) return;
    const [dx, dy, rest] = moved(anchor, now, shift, 4);
    lost = rest < 0.8 ? 0 : lost + 1;
    if (!lost) shift = [dx, dy];
    place(shift[0], shift[1], lost < 4 && Math.abs(shift[0]) < TW * 0.4 && Math.abs(shift[1]) < anchor.h * 0.4);
  };
  requestAnimationFrame(step);
}
const pixels = c => { const d = c.getContext("2d", {willReadFrequently: true}).getImageData(0, 0, c.width, c.height).data; return {w: c.width, h: c.height, data: d.buffer}; };
async function loop() {
  let none = 0;
  while (live && open) {
    const v = $("sayvideo");
    if (!v || v.readyState < 2 || !v.videoWidth || document.hidden) { await wait(120); continue; }
    const img = pixels(frame(1280)), then = tiny(); let r;
    try { r = await ask({do: "look", img, lang: "", live: true}, [img.data]); } catch (e) { if (live) { cameraOff(); reset(); fail(e); } return; }
    if (!live || !open) return;
    try { if (await wake(r)) continue; } catch (e) {}
    last = r; paint(r);
    // since then the picture has moved on a little, more or less as far as it had for the labels before
    const far = moved(then, tiny(), [0, 0], 9); anchor = then; shift = [far[0], far[1]]; lost = far[2] < 0.8 ? 0 : 4; place(shift[0], shift[1], !lost);
    const texts = r.blocks.filter(b => !b.same && b.out);
    const need = unknown(r); none = texts.length || need ? 0 : none + 1;
    if (texts.length) say(T(r.left > 2 ? "Reading..." : FROM[r.main] || "Translated.")); else if (need) missing(r); else if (r.cut > 1) say(T("Go back a little, so whole lines fit into the picture.")); else if (r.main === TO && r.blocks.length) say(T("That's in English already.")); else if (none > 1) say(T("Looking for text. Go a little closer, and hold the phone still."));
    if (!need) $("saymiss").innerHTML = "";
    list(texts);
    await wait(r.left ? 10 : 160);   // nothing new in the picture: go easy on the battery
  }
}

/* ---------- a photo, or the camera picture held still ---------- */
async function hold() {
  const c = frame(2560); cameraOff(); place(0, 0, true); $("sayvideo").style.transform = ""; $("stage").className = "stage held"; $("stage").style.aspectRatio = c.width + " / " + c.height;
  still = c; await reading(true);
}
async function photo(file) {
  hush(); cameraOff(); say(T("Opening the photo..."));
  const c = await draw(file, 2560).catch(() => null);
  if (!open) return;
  if (!c) return say(T("This photo can't be opened. Try another one."));
  still = c; const s = $("stage"); s.hidden = false; s.className = "stage held"; s.style.aspectRatio = c.width + " / " + c.height;
  $("saystart").hidden = true; $("said").innerHTML = ""; $("sayh").hidden = $("saycare").hidden = true; $("saymiss").innerHTML = "";
  s.scrollIntoView({behavior: A.reduce ? "auto" : "smooth", block: "start"});
  await reading();
}
async function draw(file, most) {
  const u = URL.createObjectURL(file), i = new Image();
  try { i.src = u; await i.decode(); } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); }
  const k = Math.min(1, most / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas");
  c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext("2d", {willReadFrequently: true}).drawImage(i, 0, 0, c.width, c.height);
  return c;
}
async function reading() {
  const pic = still; plain = false; last = null; paint(null);
  heldButtons(false); say(T("Reading..."));
  let r;
  try {
    if (!ready.length) await getReady(LANGS.filter(l => store[l]).slice(-2));
    for (let i = 0; i < 2; i++) {
      const img = pixels(pic); r = await ask({do: "look", img, lang: "", live: false}, [img.data], s => { if (still === pic && open && s.of > 7) say(T("Reading {n} of {all} lines...", {n: s.read, all: s.of})); });
      if (still !== pic || !open || !(await wake(r))) break;
    }
  } catch (e) { return fail(e); }
  if (still !== pic || !open) return;
  last = r; paint(r); list(r.blocks.filter(b => b.out || /[A-Za-zÀ-ÿ]{3}/.test(b.text)), true); heldButtons(true);
  const n = r.blocks.filter(b => !b.same && b.out).length;
  const need = unknown(r); if (need) missing(r); else $("saymiss").innerHTML = "";
  say(need && !n ? "" : T(!r.blocks.length ? "There's no text Bubutchki can read. Try it a little closer, or with more light." : n ? FROM[r.main] || "Translated." : r.main === TO ? "That's in English already." : "Nothing to translate, only names or numbers."));
  // a screen reader goes on at the translation. Nothing moves on the screen
  if (n) { $("sayh").hidden = $("saycare").hidden = false; A.F.done(); $("sayh").focus({preventScroll: true}); }
}
function heldButtons(done) {
  const cam = "mediaDevices" in navigator;
  $("saybtns").innerHTML = `${done ? `<button type="button" class="btn" id="sayplain" aria-pressed="false">${H("Show the original")}</button>` : ""}${cam ? `<button type="button" class="btn gold" id="sayon">${H("Camera")}</button>` : ""}<button type="button" class="btn" id="saynext">${H("Another photo")}</button>`;
  if ($("sayon")) $("sayon").addEventListener("click", () => { A.F.tap(); camera(); });
  $("saynext").addEventListener("click", () => { A.F.tap(); hush(); still = null; reset(); $("saystart").scrollIntoView({block: "center"}); $("sayshot").focus({preventScroll: true}); });
  if (done) $("sayplain").addEventListener("click", flip);
  const box = $("sayafter"); box.innerHTML = "";
  if (!done || !last || !last.blocks.length) return;
  if ("speechSynthesis" in window && last.blocks.some(b => b.out && !b.same)) { box.insertAdjacentHTML("beforeend", `<button type="button" class="btn" id="sayloud" aria-pressed="false">${H("Read it to me")}</button>`); $("sayloud").addEventListener("click", loud); }
  const pic = still;
  pic.toBlob(b => {
    if (!b || still !== pic || !open) return;
    const file = new File([b], "what-does-it-say.jpg", {type: "image/jpeg"});
    if (!(navigator.canShare && navigator.canShare({files: [file]}))) return;
    box.insertAdjacentHTML("beforeend", `<button type="button" class="btn" id="sayask">${H("Ask Claude about it")}</button>`);
    $("sayask").addEventListener("click", () => { A.F.tap(); navigator.share({files: [file], text: A.where ? T("What does it say here in {place}? Please put it into English, and tell me if there's anything I should know about it.", {place: A.where}) : T("What does it say here? Please put it into English, and tell me if there's anything I should know about it.")}).catch(() => {}); });
    box.insertAdjacentHTML("beforeend", `<p class="hint full">${H("Pick Claude in the list that opens, and ask about the photo in the chat. If Claude isn't there, save the picture and add it to a chat yourself.")}</p>`);
  }, "image/jpeg", 0.88);
}
function flip() { plain = !plain; const b = $("sayplain"); if (b) { b.setAttribute("aria-pressed", plain); b.textContent = T(plain ? "Show the translation" : "Show the original"); } paint(last); }
// Two languages at most stay in memory. If the picture is in one that's on the phone but not in there, it comes in now.
async function wake(r) {
  if (!store[r.main] || !r.missing.includes(r.main)) return false;
  await getReady(ready.filter(l => l !== r.main).slice(-1).concat(r.main));
  return ready.includes(r.main);
}
// a language Bubutchki hasn't learned. If the same picture says it in another one too, nobody needs it.
const unknown = r => r.missing.filter(l => !store[l] && (l === r.main || !r.blocks.some(b => b.out && !b.same)))[0];
function missing(r) {
  const l = unknown(r), box = $("saymiss"); if (!l || box.dataset.l === l && box.innerHTML) return;
  box.dataset.l = l;
  box.innerHTML = `<div class="note"><p>${H(NOT_YET[l])}</p><button type="button" class="btn gold" id="sayget">${H(LEARN[l])} (${H("{n} MB", {n: mb(toGet(l))})})</button></div>`;
  $("sayget").addEventListener("click", () => { A.F.tap(); if (live) hold(); const d = $("saymore").querySelector("details"); if (d) { d.open = true; d.scrollIntoView({block: "center"}); } fetchLang(l); });
}

/* ---------- the translation in the picture ---------- */
const INK = "#13201a";
function paint(r) {
  const c = $("saycanvas"), s = $("stage"); if (!c || s.hidden) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1), base = still ? {w: still.width, h: still.height} : r || {w: 3, h: 4};
  const W = Math.round(still ? Math.min(still.width, Math.max(s.clientWidth * dpr, 1500)) : s.clientWidth * dpr), H = Math.round(W * base.h / base.w);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const x = c.getContext("2d"), k = W / base.w;
  x.clearRect(0, 0, W, H);
  if (still) x.drawImage(still, 0, 0, W, H);
  if (!r || plain) return;
  x.textAlign = "left"; x.textBaseline = "alphabetic";
  // is it written in the middle, like on most signs, or along the left side, like on a menu?
  const ls = r.blocks.reduce((n, b) => n.concat(b.lines), []), off = f => { const v = ls.map(f), m = v.reduce((n, q) => n + q, 0) / v.length; return v.reduce((n, q) => n + Math.abs(q - m), 0); };
  const mid = off(l => l.x) < 0.6 * off(l => l.x - l.w / 2) || ls.length === 1;
  const all = r.blocks.filter(b => b.out && !b.same).map(b => fit(x, b, k, base, r.all || [], mid));
  // texts of about the same size look calmer in exactly the same size
  all.sort((p, q) => p.h1 - q.h1).forEach((p, i) => { const q = all[i - 1]; if (q && p.rows.length === 1 && q.rows.length === 1 && p.h1 < q.h1 * 1.25 && p.n > q.n && p.n < q.n * 1.35) p.n = q.n; });
  all.forEach(p => cover(x, p)); all.forEach(p => write(x, p));
}
const FONT = n => `700 ${n}px "Atkinson Hyperlegible",system-ui,sans-serif`;
// one text: a box in the colour behind the original, over all of its lines, with the translation as big as it fits. If it's
// longer than the original, it may go on to the right, up to the next text in the picture.
function fit(x, b, k, base, others, mid) {
  const L = b.lines, a = L.reduce((n, l) => n + l.a * l.w, 0) / L.reduce((n, l) => n + l.w, 0), co = Math.cos(a), si = Math.sin(a);
  const turn = l => { const u = l.x * co + l.y * si, v = l.y * co - l.x * si; return [u - l.w / 2, u + l.w / 2, v - l.h / 2, v + l.h / 2]; };
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  L.forEach(l => { const t = turn(l); u0 = Math.min(u0, t[0]); u1 = Math.max(u1, t[1]); v0 = Math.min(v0, t[2]); v1 = Math.max(v1, t[3]); });
  const h0 = L.map(l => l.h).sort((p, q) => p - q)[L.length >> 1], h1 = h0 * k, h = (v1 - v0) * k, w = (u1 - u0) * k;
  let end = u0 + (base.w - (u0 * co - v0 * si)) / co - h0 * 0.3, start = u0 - (u0 * co - v0 * si) / co + h0 * 0.3;
  others.forEach(l => {
    const t = turn(l); if (Math.min(t[3], v1) - Math.max(t[2], v0) < 0.25 * Math.min(l.h, v1 - v0)) return;
    if (t[0] > u0 + h0 && t[0] > u1 - h0) end = Math.min(end, t[0] - h0 * 0.4); else if (t[1] < u1 - h0 && t[1] < u0 + h0) start = Math.max(start, t[1] + h0 * 0.4);
  });
  const c = (u0 + u1) / 2, room = Math.max(w, Math.min((mid ? 2 * Math.min(end - c, c - start) : end - u0) * k, w * 2.5)), words = (b.within ? b.out + " " + b.price : b.out).split(" ");
  const wrap = (n, most) => { x.font = FONT(n); const out = [""]; words.forEach(t => { const i = out.length - 1, s = out[i] ? out[i] + " " + t : t; if (out[i] && x.measureText(s).width > most) out.push(t); else out[i] = s; }); return out; };
  let n = h1 * 0.74, rows;
  const good = most => { rows = wrap(n, most); return rows.length * n * 1.18 <= h * 1.04 && rows.every(t => x.measureText(t).width <= most * 1.01); };
  while (!good(w) && !good(room) && n > h1 * 0.36) n *= 0.94;
  x.font = FONT(n);
  const seen = L.map(l => l.back).filter(Boolean), back = [0, 1, 2].map(i => [0, 1, 2].map(j => seen.length ? Math.round(seen.reduce((s, q) => s + q[i][j], 0) / seen.length) : 255));
  const wide = Math.max(w, ...rows.map(t => x.measureText(t).width)), from = mid ? c - wide / k / 2 : u0;
  return {x: (from * co - v0 * si) * k, y: (from * si + v0 * co) * k, a, n, h1, rows, mid, w: wide, h: Math.max(h, rows.length * n * 1.18 + n * 0.2), back, light: [0.2126, 0.7152, 0.0722].reduce((s, f, j) => s + f * Math.pow(back[1][j] / 255, 2.2), 0) > 0.17};
}
function cover(x, p) {
  const pad = p.h1 * 0.14, up = p.h1 * 0.07;
  x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.beginPath();
  const g = x.createLinearGradient(0, 0, p.w, 0); p.back.forEach((b, i) => g.addColorStop((2 * i + 1) / 6, `rgb(${b.join(",")})`)); x.fillStyle = g;
  if (x.roundRect) x.roundRect(-pad, -up, p.w + 2 * pad, p.h + 2 * up, p.h1 * 0.18); else x.rect(-pad, -up, p.w + 2 * pad, p.h + 2 * up);
  x.fill(); x.restore();
}
function write(x, p) {
  const step = p.n * 1.18, top = (p.h - p.rows.length * step) / 2;
  x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.light ? INK : "#ffffff"; x.font = FONT(p.n);
  p.rows.forEach((t, i) => x.fillText(t, p.mid ? (p.w - x.measureText(t).width) / 2 : 0, top + p.n * 0.95 + i * step));
  x.restore();
}

/* ---------- the translation as text ---------- */
function list(blocks, all) {
  const box = $("said"), key = blocks.map(b => b.text + b.out).join("|");
  if (!box || (!all && key === seen)) return;
  seen = key;
  box.innerHTML = blocks.map(b => b.same || !b.out
    ? `<li class="same"><p class="orig" lang="${b.lang || "it"}">${esc(b.text)}</p></li>`
    : `<li><p class="out">${esc(b.out)}${b.price ? ` <span class="cost">${esc(b.price)}</span>` : ""}</p>${b.about ? `<p class="about">${esc(b.about)}</p>` : ""}<p class="orig" lang="${b.lang}">${esc(b.text)}</p></li>`).join("");
}
function loud() {
  if (speechSynthesis.speaking || speechSynthesis.pending) return hush();
  const b = $("sayloud"); b.setAttribute("aria-pressed", "true"); b.textContent = T("Stop reading");
  const all = last.blocks.filter(x => x.out && !x.same);
  all.forEach((x, i) => { const u = new SpeechSynthesisUtterance([x.out, x.about, x.price].filter(Boolean).join(". ")); u.lang = LANG.locale; if (i === all.length - 1) u.onend = hush; speechSynthesis.speak(u); });
}
function hush() { if ("speechSynthesis" in window) speechSynthesis.cancel(); const b = $("sayloud"); if (b) { b.setAttribute("aria-pressed", "false"); b.textContent = T("Read it to me"); } }
document.addEventListener("visibilitychange", () => { if (document.hidden) { hush(); if (live && stream) { cameraOff(); if (open && $("sayuse")) { reset(); } } } });

/* ---------- inside Claude: a photo goes to Claude, and you can go on asking ---------- */
let sample = null, shot = null, found = null, talk = [], stop = null;
const rules = () => `You translate what is written in a photo for people on holiday who speak ${NAMES[TO]}. Reply with only this JSON:
{"language": "it", "items": [{"original": "...", "translation": "...", "price": "", "about": ""}]}
language: the language in the photo, as its two letters. One item for each text that belongs together (a dish, a line of a sign, a paragraph), in reading order. translation and about: in ${NAMES[TO]}. price: only if one belongs to it. about: one short line where it helps, like what a dish is made of and whether there's meat or fish in it, or what a sign means for them. Otherwise leave it empty. Leave out what you can't read, and don't guess. No exclamation marks and no dashes.`;
const SORRY = {not_granted: "Claude may only look at the photo if you allow it.", rate_limited: "That was a lot of questions. Wait a little, then try it again.", session_expired: "You have to sign in to Claude again.", image_rejected: "This photo can't be opened. Try another one.", images_unavailable: "Claude can't look at photos in this window.", refused: "Claude can't help with this one."};
async function claudePage() {
  A.view.innerHTML = `<section class="wrap say" id="say">
    <div class="note"><p>${H("Here you take a photo, and Claude puts it into English and answers your questions about it. For the live camera, {link} on your phone.", {link: `<a href="${A.site}#translate" target="_blank" rel="noopener">${H("open the translator in the app")}</a>`})}</p></div>
    <div class="row first" id="saystart"><button type="button" class="btn gold" id="sayshot">${H("Take a photo")}</button><button type="button" class="btn" id="saypick">${H("Choose a photo")}</button></div>
    <div class="stage held" id="stage" hidden><canvas id="saycanvas" aria-hidden="true"></canvas></div>
    <p class="status" id="saystat" role="status"></p>
    <h2 id="sayh" tabindex="-1" hidden>${H("In English")}</h2>
    <ol class="words" id="said" role="list"></ol>
    <p class="hint" id="saycare" hidden>${H(CARE)}</p>
    <div id="saychat" hidden><h2>${H("Ask about it")}</h2><ol class="talk" id="saytalk" role="list" aria-live="polite"></ol>
      <form class="find" id="sayform"><label class="modehead" for="sayq">${H("What would you like to know?")}</label><div class="findrow"><input id="sayq" type="text" placeholder="${H("Like what's in it")}" autocomplete="off" enterkeyhint="send"><button type="submit" class="btn gold" id="saysend">${H("Ask")}</button></div></form></div>
    <input type="file" id="sayfile1" accept="image/*" capture="environment" hidden tabindex="-1"><input type="file" id="sayfile2" accept="image/*" hidden tabindex="-1">
    <div class="row"><a class="btn" href="${A.home}">${esc(A.back)}</a></div></section>`;
  $("sayshot").addEventListener("click", () => { A.F.tap(); $("sayfile1").click(); });
  $("saypick").addEventListener("click", () => { A.F.tap(); $("sayfile2").click(); });
  ["sayfile1", "sayfile2"].forEach(id => $(id).addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) toClaude(f); }));
  $("sayform").addEventListener("submit", e => { e.preventDefault(); const q = $("sayq").value.trim(); if (q) question(q); });
  if (shot && found) { showShot(); fill(); }
  sample = await A.claude.use("sample").catch(() => null);
  const can = sample && await sample.limits().catch(() => null);
  if (!open || !$("sayshot")) return;
  if (!can || !can.images) { $("saystart").hidden = true; say(T("Claude can't look at photos in this window. The app on your phone translates by itself.")); }
}
let pic = null;
function showShot() { const s = $("stage"), c = $("saycanvas"); s.hidden = false; s.style.aspectRatio = pic.width + " / " + pic.height; c.width = pic.width; c.height = pic.height; c.getContext("2d").drawImage(pic, 0, 0); }
async function toClaude(file) {
  if (stop) stop.abort();
  say(T("Opening the photo..."));
  const c = await draw(file, 1568).catch(() => null);
  if (!open) return;
  if (!c || !sample) return say(T(c ? SORRY.images_unavailable : SORRY.image_rejected));
  pic = c; found = null; talk = []; $("said").innerHTML = ""; $("sayh").hidden = $("saycare").hidden = true; $("saychat").hidden = true; $("saytalk").innerHTML = "";
  showShot(); $("stage").scrollIntoView({behavior: A.reduce ? "auto" : "smooth", block: "start"});
  shot = await new Promise(r => c.toBlob(r, "image/jpeg", 0.88));
  say(T("Claude is reading it. That takes a moment..."));
  const mine = stop = new AbortController();
  try {
    const r = await sample.json(rules(), {images: [shot], signal: mine.signal});
    if (!open || stop !== mine) return;
    found = {language: String((r && r.language) || ""), items: (Array.isArray(r && r.items) ? r.items : []).slice(0, 80).map(x => ({original: String((x && x.original) || ""), translation: String((x && x.translation) || ""), price: String((x && x.price) || ""), about: String((x && x.about) || "")}))};
    fill(); A.F.done();
  } catch (e) { if (open && stop === mine) say(e.code === "cancelled" ? "" : T(SORRY[e.code] || "That didn't work. Try it again.")); }
}
function fill() {
  const n = found.items.length;
  say(T(n ? FROM[found.language.slice(0, 2).toLowerCase()] || "Translated." : "There's no text in it that Claude can read. Try it a little closer."));
  $("sayh").hidden = $("saycare").hidden = !n; $("saychat").hidden = false;
  $("said").innerHTML = found.items.map(x => `<li><p class="out">${esc(x.translation || x.original)}${x.price ? ` <span class="cost">${esc(x.price)}</span>` : ""}</p>${x.about ? `<p class="about">${esc(x.about)}</p>` : ""}${x.translation ? `<p class="orig">${esc(x.original)}</p>` : ""}</li>`).join("");
  $("saytalk").innerHTML = talk.map(t => `<li class="${t.role}"><p>${esc(t.content)}</p></li>`).join("");
}
async function question(q) {
  if (!sample || !shot) return;
  A.F.tap(); if (stop) stop.abort();
  const mine = stop = new AbortController(), box = $("saytalk");
  talk.push({role: "user", content: q}); $("sayq").value = "";
  box.insertAdjacentHTML("beforeend", `<li class="user"><p>${esc(q)}</p></li><li class="assistant"><p>${H("Thinking...")}</p></li>`);
  const p = box.lastElementChild.firstElementChild; p.scrollIntoView({behavior: A.reduce ? "auto" : "smooth", block: "center"});
  const start = `People on holiday took this photo${A.place ? ` in ${A.place}` : ""} and ask you about it. With food, say if there's meat or fish in it. Answer in ${NAMES[TO]}, short and plain, as text without formatting, exclamation marks or dashes. If the photo doesn't show the answer, say so. This is what you read in it before: ${JSON.stringify(found).slice(0, 12000)}`;
  try {
    const r = await sample([{role: "user", content: start}].concat(talk.slice(-12)), {images: [shot], cache: false, signal: mine.signal, onText: ({text}) => { if (p.isConnected) p.textContent = text; }});
    talk.push({role: "assistant", content: r.text}); if (p.isConnected) p.textContent = r.text;
  } catch (e) { talk.pop(); if (p.isConnected) p.textContent = e.text || T(e.code === "cancelled" ? "Stopped." : SORRY[e.code] || "That didn't work. Try it again."); }
}

window.Translate = {show, hide};
})();

/* Bubutchki's Day Planner. Content is in plans.js, scoring in planner.js. */
(() => {
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const PLANS = window.PLANS || [];
const KEY = "bubutchki-day-planner-v1";
const view = $("view"), cat = $("cat"), reduce = matchMedia("(prefers-reduced-motion: reduce)");
const F = window.Feel || {answer() {}, back() {}, tap() {}, done() {}, pet() {}, set() {}, on: false};

/* inside Claude the page can save to a shared list; in a normal browser results stay on this phone */
const claudeApi = () => (window.claude && typeof window.claude.use === "function") ? window.claude : null;
let dbPromise = null;
const getDb = () => { const c = claudeApi(); if (!c) return Promise.resolve(null); if (!dbPromise) dbPromise = c.use("db").catch(() => null); return dbPromise; };

let store = {last: {}, history: []};
try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && typeof s === "object") store = {last: s.last || {}, history: Array.isArray(s.history) ? s.history : []}; } catch (e) {}
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

let plan = PLANS[0], picks = [], step = 0, done = null, saveMsg = "", unsub = null;

/* the light string: one bulb per question */
const WIRE = [[[-10, 12], [90, 54], [180, 22]], [[180, 22], [270, 54], [370, 12]]];
const SAMPLES = [];
WIRE.forEach(([a, c, b]) => { for (let i = 0; i <= 200; i++) { const t = i / 200, u = 1 - t; SAMPLES.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); } });
const wireY = x => SAMPLES.reduce((best, p) => Math.abs(p[0] - x) < Math.abs(best[0] - x) ? p : best)[1];
function drawBulbs(lit) {
  const n = plan.questions.length;
  $("bulbs").innerHTML = plan.questions.map((q, i) => {
    const x = 24 + i * (312 / Math.max(1, n - 1)), y = wireY(x) + 2;
    return `<g class="bulb c${i % 5}${i < lit ? " on" : ""}"><circle class="glow" cx="${x}" cy="${y + 9}" r="12"/><rect x="${x - 3}" y="${y - 2}" width="6" height="5" rx="1" fill="#06261b"/><ellipse class="glass" cx="${x}" cy="${y + 9}" rx="5.2" ry="7"/><ellipse class="shine" cx="${x - 1.8}" cy="${y + 6.5}" rx="1.3" ry="2.2" fill="#ffffff"/></g>`;
  }).join("");
}
function cheer() {
  if (!cat) return;
  cat.dataset.face = "happy";
  const hop = cat.querySelector(".hop");
  if (hop && !reduce.matches) { hop.classList.remove("jump"); void hop.getBBox(); hop.classList.add("jump"); }
  clearTimeout(cheer.t); cheer.t = setTimeout(() => { if (!done) cat.dataset.face = "open"; }, 800);
}
function hero(title, lede) { $("hTitle").textContent = title; $("hLede").textContent = lede; }

function quiz() {
  hero(plan.title, plan.intro); drawBulbs(step); if (cat) cat.dataset.face = "open";
  const q = plan.questions[step];
  view.innerHTML = `<section class="wrap quiz"><p class="qn">Question ${step + 1} of ${plan.questions.length}</p>
    <h2 id="qh" tabindex="-1">${esc(q.q)}</h2>
    <div class="ans">${q.a.map((a, i) => `<button type="button" id="a${step}-${i}" data-i="${i}" class="${picks[step] === i ? "sel" : ""}">${esc(a.t)}</button>`).join("")}</div>
    <div class="row">${step ? `<button type="button" class="link" id="back">Back to the last question</button>` : ""}</div></section>`;
  view.querySelectorAll(".ans button").forEach(b => b.addEventListener("click", () => {
    picks[step] = +b.dataset.i; cheer(); F.answer(step);
    if (step < plan.questions.length - 1) { step++; quiz(); $("qh").focus({preventScroll: true}); }
    else finish();
  }));
  const back = $("back"); if (back) back.addEventListener("click", () => { F.back(); step--; quiz(); });
}

function planText(r) {
  return "My " + plan.day + "\n" + r.map(x => `${x.option.at[x.slot]} ${x.option.name} (${x.option.where})`).join("\n");
}

function result() {
  hero("Your " + plan.day, "This is the day your answers picked.");
  drawBulbs(plan.questions.length); if (cat) cat.dataset.face = "happy";
  const r = done, inClaude = !!claudeApi();
  view.innerHTML = `<section class="wrap"><p class="lead">Three stops, in order. Each one says which of your answers led there.</p>
    <ol class="route">${r.map(x => {
      const o = x.option, lab = plan.slots.find(s => s.id === x.slot).label;
      const why = x.reasons.length ? `Because you said <b>${x.reasons.map(esc).join("</b> and <b>")}</b>.` : "It fits best with the rest of your day.";
      return `<li class="stop"><div class="time">${o.about ? "<small>about</small>" : ""}${esc(o.at[x.slot])}</div><div class="rail"></div>
        <article class="card"><p class="slot">${esc(lab)}</p><h3>${esc(o.name)}</h3><p class="where">${esc(o.where)}</p><p>${esc(o.pitch)}</p>
        <ul class="facts">${o.facts.map(f => `<li>${esc(f)}</li>`).join("")}</ul>
        <p class="why">${why}${x.pairWhy ? " " + esc(x.pairWhy) : ""}</p></article></li>`;
    }).join("")}</ol>
    <p class="status" id="status">${esc(saveMsg)}</p>
    <div class="row"><button type="button" class="btn gold" id="send">${inClaude ? "Copy my day" : "Send my day to Loi"}</button><button type="button" class="btn" id="again">Start over</button></div>
    <div id="shareBox"></div></section>`;
  $("send").addEventListener("click", () => { F.tap(); sendDay(r); });
  $("again").addEventListener("click", () => { F.tap(); picks = []; step = 0; done = null; saveMsg = ""; delete store.last[plan.id]; persist(); quiz(); window.scrollTo({top: 0}); });
}

async function sendDay(r) {
  const text = planText(r), btn = $("send");
  if (!claudeApi() && navigator.share) {
    try { await navigator.share({title: "My " + plan.day, text}); return; } catch (e) { if (e && e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(text); btn.textContent = "Copied. Paste it into a message to Loi"; return; } catch (e) {}
  $("shareBox").innerHTML = `<p class="status">Copy this and send it to Loi:</p><p class="share">${esc(text)}</p>`;
}

function setStatus(m) { saveMsg = m; const s = $("status"); if (s) s.textContent = m; }

async function finish() {
  done = Planner.best(plan, picks);
  const now = new Date();
  const entry = {id: now.getTime() + "-" + Math.random().toString(36).slice(2, 7), plan: plan.id, createdAt: now.getTime(),
    when: now.toLocaleString("en-GB", {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}),
    picks: done.map(x => ({slot: x.slot, id: x.option.id, name: x.option.name})),
    answers: picks.map((ai, qi) => ({q: plan.questions[qi].q, a: plan.questions[qi].a[ai].t}))};
  store.last[plan.id] = picks.slice(); store.history.unshift(entry); store.history = store.history.slice(0, 30); persist();
  saveMsg = claudeApi() ? "Saving your answers for Loi..." : "Your day is saved on this phone. Send it to Loi so she knows.";
  result(); F.done(); window.scrollTo({top: 0, behavior: reduce.matches ? "auto" : "smooth"});
  if (!claudeApi()) return;
  const timer = setTimeout(() => setStatus("Couldn't save right now. Tap Copy my day and send it to Loi."), 10000);
  const db = await getDb();
  if (!db) { clearTimeout(timer); return setStatus("Couldn't save here. Tap Copy my day and send it to Loi."); }
  try { const {id, ...data} = entry; await db.collection("results").doc(id).set(data); clearTimeout(timer); setStatus("Saved. Loi can see your result."); }
  catch (e) { clearTimeout(timer); setStatus("Couldn't save. Tap Copy my day and send it to Loi."); }
}

function listHTML(items) {
  return items.map(v => `<li><h3>${esc(v.when)}</h3>
    ${(v.picks || []).map(p => `<div><b>${esc(p.slot)}:</b> ${esc(p.name)}</div>`).join("")}
    <details><summary>The answers</summary>${(v.answers || []).map(a => `<div>${esc(a.q)} <b>${esc(a.a)}</b></div>`).join("")}</details>
    <button type="button" class="link" data-del="${esc(v.id)}">Remove</button></li>`).join("");
}
function bindRemove(list, remove) {
  list.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", async () => {
    F.tap();
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Tap again to remove"; return; }
    try { await remove(b.dataset.del); } catch (e) { b.textContent = "Couldn't remove"; }
  }));
}

async function saved() {
  hero("Saved answers", "Every finished quiz, newest first."); drawBulbs(plan.questions.length);
  view.innerHTML = `<section class="wrap"><p class="lead" id="sstat">Loading...</p><ul class="saved" id="list"></ul><div class="row"><a class="btn" href="#">Back to the quiz</a></div></section>`;
  const db = await getDb();
  if (!db) {
    const paint = () => {
      const list = $("list"); if (!list) return;
      $("sstat").textContent = store.history.length ? "Saved on this phone only." : "Nothing saved on this phone yet.";
      list.innerHTML = listHTML(store.history);
      bindRemove(list, id => { store.history = store.history.filter(h => h.id !== id); persist(); paint(); });
    };
    return paint();
  }
  const timer = setTimeout(() => { const s = $("sstat"); if (s) s.textContent = "Saved answers aren't loading. Try again later."; }, 10000);
  if (unsub) unsub();
  unsub = db.collection("results").orderBy("createdAt", "desc").limit(30).onSnapshot(snap => {
    clearTimeout(timer); const list = $("list"); if (!list) return;
    $("sstat").textContent = snap.docs.length ? "" : "Nothing saved yet.";
    list.innerHTML = listHTML(snap.docs.map(d => ({...d.data(), id: d.id})));
    bindRemove(list, id => db.collection("results").doc(id).delete());
  }, () => { clearTimeout(timer); const s = $("sstat"); if (s) s.textContent = "Saved answers can't be shown with your access."; });
}

function route() {
  const h = location.hash.slice(1);
  if (h === "results") return saved();
  if (unsub) { unsub(); unsub = null; }
  const p = PLANS.find(x => x.id === h);
  if (p && p !== plan) { plan = p; picks = []; step = 0; done = null; saveMsg = ""; }
  const last = store.last[plan.id];
  if (!done && Array.isArray(last) && last.length === plan.questions.length && last.every((a, i) => plan.questions[i].a[a])) {
    picks = last.slice(); done = Planner.best(plan, picks);
    saveMsg = claudeApi() ? "You already did the quiz. Start over to take it again." : "Saved on this phone. Send it to Loi if you haven't yet.";
  }
  done ? result() : quiz();
}

/* pet Bubutchki: she jumps and purrs */
if (cat) {
  const pet = () => { cheer(); F.pet(); };
  cat.addEventListener("click", pet);
  cat.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pet(); } });
}
/* the bell button turns sound and vibration on and off */
const feelBtn = $("feel");
if (feelBtn) {
  const show = () => { feelBtn.setAttribute("aria-pressed", F.on ? "true" : "false"); feelBtn.title = F.on ? "Sound and vibration on" : "Sound and vibration off"; };
  feelBtn.addEventListener("click", () => { F.set(!F.on); show(); });
  show();
}

if (!plan) { view.textContent = "No plans found."; return; }
window.addEventListener("hashchange", route);
route();

/* works offline once installed, on a normal website only */
if (!claudeApi() && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();

/* Bubutchki's Day Planner. Content is in plans.js, scoring in planner.js, the forecast in weather.js, sound in feel.js. */
(() => {
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const pad = n => String(n).padStart(2, "0");
const MOODS = window.MOODS || [];
const KEY = "bubutchki-day-planner-v1";
const view = $("view"), cat = $("cat"), heroBand = document.querySelector(".hero"), replanBtn = $("replan");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const F = window.Feel || {answer() {}, back() {}, tap() {}, done() {}, pet() {}, set() {}, on: false};

/* the clock. To try a change of plans at another time, add ?now=2026-12-20T15:30 to the address. */
const NOW = (() => { const m = /[?&]now=([^&#]+)/.exec(location.search); const d = m ? new Date(decodeURIComponent(m[1])) : null; return d && !isNaN(d) ? d : null; })();
const now = () => NOW || new Date();
const dayOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clock = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const stamp = d => d.toLocaleString("en-GB", {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});

/* inside Claude the page can save to a shared list; in a normal browser results stay on this phone */
const claudeApi = () => (window.claude && typeof window.claude.use === "function") ? window.claude : null;
let dbPromise = null;
const getDb = () => { const c = claudeApi(); if (!c) return Promise.resolve(null); if (!dbPromise) dbPromise = c.use("db").catch(() => null); return dbPromise; };

/* last: his answers. days: the day those answers picked, kept as it was so new places never change it.
   changes: every change of plans on top of that day, newest last. history: finished quizzes and changes.
   film: the film he picked for "A film at home", per day. bag: the challenges drawn on each stop, per day.
   retake: when he takes the quiz again on the day itself: the stops that stay, the day before, and when.
   mode: how they get around that day: car, transit or walk.
   extras: extra stops he added with the search, per day: [{id, at, q}].
   city: the city picked last in the calendar.
   skipped: the stops that didn't happen, per day, as place ids. They don't count as done, so they can come up
   on another day.
   auto: the questions the forecast answered for him, per day. sky: what he saw outside, on the day itself.
   food: the meals they have food for where they're staying, per day. */
let store = {last: {}, days: {}, changes: {}, history: [], film: {}, bag: {}, retake: {}, mode: {}, extras: {}, city: "", skipped: {}, auto: {}, sky: {}, food: {}};
try {
  const s = JSON.parse(localStorage.getItem(KEY) || "null");
  if (s && typeof s === "object") store = {last: s.last || {}, days: s.days || {}, changes: s.changes || {}, history: Array.isArray(s.history) ? s.history : [], film: s.film || {}, bag: s.bag || {}, retake: s.retake || {}, mode: s.mode || {}, extras: s.extras || {}, city: s.city || "", skipped: s.skipped || {}, auto: s.auto || {}, sky: s.sky || {}, food: s.food || {}};
} catch (e) {}
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };
/* days used to be fixed plans with their own ids. Their answers and days now belong to the city and date. */
const OLD_IDS = {"dec20": "munich-2026-12-20", "ao-dec25": "aosta-2026-12-25", "ao-dec26": "aosta-2026-12-26", "ao-dec27": "aosta-2026-12-27",
  "ao-dec28": "aosta-2026-12-28", "ao-dec29": "aosta-2026-12-29", "ao-dec30": "aosta-2026-12-30", "ao-dec31": "aosta-2026-12-31", "ao-jan01": "aosta-2027-01-01"};
const newId = id => OLD_IDS[id] || id;
{
  let moved = false;
  ["last", "days", "changes", "film", "bag", "retake", "mode", "extras"].forEach(k => Object.keys(store[k]).forEach(id => {
    if (!OLD_IDS[id] && id !== "ao-dec24") return;
    if (OLD_IDS[id] && !store[k][OLD_IDS[id]]) store[k][OLD_IDS[id]] = store[k][id];
    delete store[k][id]; moved = true;
  }));
  store.history.forEach(h => { if (OLD_IDS[h.plan]) { h.plan = OLD_IDS[h.plan]; moved = true; } });
  if (moved) persist();
}

/* free times for the escape rooms, from slots.json, which an hourly check keeps up to date on the day. Only a
   check from the last three hours counts. Without one the escape rooms don't come up, so he never gets a room
   that might have sold out. It is fetched again right before a day is planned. */
const SLOT_AGE = 3 * 60 * 60 * 1000;
let slotData = null;
const useSlots = () => {
  const c = slotData && Date.parse(slotData.checked);
  window.SLOTS = c && now().getTime() - c < SLOT_AGE ? slotData : null;
};
async function loadSlots() {
  try {
    const res = await Promise.race([fetch("slots.json", {cache: "no-store"}), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 6000))]);
    if (res.ok) { const j = await res.json(); if (j && j.days && j.checked) slotData = j; }
  } catch (e) {}
  useSlots();
}
/* a new forecast from weather.js, when the app opens, when it comes back to the front and right before a day is planned */
const loadWeather = () => window.Weather ? window.Weather.load() : Promise.resolve(false);
const checkedAt = () => window.SLOTS ? clock(new Date(Date.parse(window.SLOTS.checked))) : "";
const freeNow = (o, at) => { const d = window.SLOTS && window.SLOTS.days[plan.date]; return !!(d && (d[o.id] || []).includes(at)); };
const onDay = () => !!plan && plan.date === dayOf(now());

/* the cities (Munich, Aosta) are in CITIES in plans.js, each with its own places, pairs and quiz. A day is a city
   and a date, picked in the calendar, with an id like "munich-2027-01-15". Each date has one plan. */
const CITIES = window.CITIES || {};
const cityOf = p => (p && p.city) || "munich";
const cityName = p => (CITIES[cityOf(p)] || {}).name || "";
const lib = () => (plan && plan.options) || window.PLACES || [];
const pairsOf = () => (plan && plan.pairs) || window.PAIRS || [];
const extrasNow = () => (window.EXTRAS || []).filter(x => (x.city || "munich") === cityOf(plan));
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const dateOf = d => new Date(d + "T12:00:00");
const addDays = (d, n) => { const t = dateOf(d); t.setDate(t.getDate() + n); return dayOf(t); };
// "Sunday, 20 December", with the year if it isn't this year
const dayName = d => { const t = dateOf(d); return `${WEEKDAYS[t.getDay()]}, ${t.getDate()} ${MONTHS[t.getMonth()]}${d.slice(0, 4) !== dayOf(now()).slice(0, 4) ? " " + d.slice(0, 4) : ""}`; };
const parseId = id => { const m = /^([a-z]+)-(\d{4}-\d{2}-\d{2})$/.exec(newId(id || "")); return m && CITIES[m[1]] ? {city: m[1], date: m[2]} : null; };
/* the forecast (weather.js) decides which places and answers come up. For a later day it also answers the question
   about the sky. On the day itself he gets asked, and what he sees outside beats the forecast. */
const skySaid = p => { const s = store.sky[p.id]; return s && s.on === p.date && p.date === dayOf(now()) ? s.sky : ""; };
function setWeather(p) {
  p.past = p.date < dayOf(now()); p.sky = skySaid(p); p.auto = p.date > dayOf(now()) ? Planner.auto(p) : {};
  p.at = p.date === dayOf(now()) ? Planner.mins(clock(now())) : null;   // when the quiz starts, on the day itself
  return p;
}
// the questions he gets, as numbers in the plan's list
const asked = p => Planner.asks(p);
const skyText = w => { const s = Planner.sky(w);
  return s === "clear" ? (w.sun >= .75 ? "sunny" : "mostly sunny") : s === "cloud" ? (w.sun >= .25 ? "some sun" : "cloudy")
    : s === "snow" ? (w.rain >= 1 ? "snow and rain" : w.snow >= 10 ? "heavy snow" : "snow") : w.rain >= 10 ? "heavy rain" : w.snow >= 1 ? "rain and snow" : "rain"; };
// "Aosta: sunny, up to 13°. Courmayeur: sunny, up to 10°."
const forecastLine = p => p.past ? "" : (p.show || []).map(id => [p.spots[id].name, Planner.wx(id, p.date)]).filter(([, w]) => w)
  .map(([n, w]) => `${n}: ${skyText(w)}, up to ${Planner.deg(w.hi)}.`).join(" ");
// the line on top of the quiz. How many questions there are depends on the forecast and on the food they have
function introOf(p) {
  const n = asked(p).length, sky = forecastLine(p);
  return `${p.about ? p.about + " " : ""}${sky ? `The forecast for ${sky} ` : ""}Answer ${NUM[n] || n} questions and your answers pick the day.`;
}
// a day to plan: the city's quiz on that date, with a title and an intro
function planFor(id) {
  const x = parseId(id), p = x && Planner.day(CITIES, x.city, x.date);
  if (!p) return null;
  p.food = store.food[p.id] || [];
  setWeather(p);
  const today = dayOf(now());
  p.day = dayName(p.date);
  p.title = p.date === today ? "How should today go?" : p.date === addDays(today, 1) ? "How should tomorrow go?" : `How should ${WEEKDAYS[dateOf(p.date).getDay()]} go?`;
  p.intro = introOf(p);
  return p;
}
// the days already planned, as ids, and the one on a date (any city)
const plannedIds = () => Object.keys(store.days).filter(id => parseId(id)).sort((a, b) => parseId(a).date < parseId(b).date ? -1 : 1);
const plannedOn = date => plannedIds().find(id => parseId(id).date === date) || null;
/* places already planned for another day in the same city count less in this one, so the days don't repeat */
function withUsed(p) {
  if (!p) return p;
  const used = new Set();
  plannedIds().forEach(id => {
    if (id === p.id || parseId(id).city !== p.city) return;
    const ch = (store.changes[id] || []).slice(-1)[0], skipped = store.skipped[id] || [];
    ((ch && ch.day) || store.days[id] || []).forEach(e => { if (!skipped.includes(e.id)) used.add(e.id); });
  });
  return used.size ? {...p, used: [...used]} : p;
}
// the app opens on today's day if it's planned, otherwise on the calendar
let plan = withUsed(planFor(plannedOn(dayOf(now())))), picks = [], step = 0, done = null, saveMsg = "", unsub = null;
/* the line on top of the quiz and the day: which day and where, with a way to pick another */
const dayLine = () => `<p class="dayline">${esc(plan.day)} in ${esc(cityName(plan))}. <a href="#where">Pick another day</a></p>`;

/* the light string: one bulb per question he gets */
const nq = () => asked(plan).length;
const WIRE = [[[-10, 12], [90, 54], [180, 22]], [[180, 22], [270, 54], [370, 12]]];
const SAMPLES = [];
WIRE.forEach(([a, c, b]) => { for (let i = 0; i <= 200; i++) { const t = i / 200, u = 1 - t; SAMPLES.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); } });
const wireY = x => SAMPLES.reduce((best, p) => Math.abs(p[0] - x) < Math.abs(best[0] - x) ? p : best)[1];
/* each colour: the glass, and the near white it glows at in the middle. The bulbs are drawn in the picture;
   their light is a blurred glow behind it, the same kind as the neon on the buttons, so it looks like light
   in every browser and the cat stays in front of it. */
const BULBS = [["#ff4d5e", "#ffe4e7"], ["#ffc94a", "#fff8de"], ["#4fb6ff", "#e6f6ff"], ["#6fe38c", "#e8fcee"], ["#ff7ad6", "#ffe8f8"]];
const sceneSvg = document.querySelector(".scene"), glowBox = $("glows");
let spots = [], shownLit = null, loose = null;
const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
/* the whole string is always on. A bulb flashes when its question is answered, and they all flash in a row
   when the day is ready. */
function drawBulbs(lit) {
  const n = plan ? nq() : 8, gap = 312 / Math.max(1, n - 1), k = Math.min(1, gap / 32), f = v => (v * k).toFixed(2);
  const from = shownLit == null || lit <= shownLit ? lit : shownLit, flash = i => i >= from && i < lit;
  shownLit = lit;
  spots = [];
  $("bulbs").innerHTML = Array.from({length: n}, (q, i) => {
    const x = 24 + i * gap, y = wireY(x) + 2, c = i % 5, [col, core] = BULBS[c], cy = y + 9 * k;
    spots.push([x, cy, col, k]);
    return `<g class="bulb c${c} on${flash(i) ? " flash" : ""}" style="--f:${((i - from) * 0.12).toFixed(2)}s"><rect x="${x - 3 * k}" y="${y - 2}" width="${6 * k}" height="${5 * k}" rx="1" fill="#06261b"/><ellipse class="glass" cx="${x}" cy="${cy}" rx="${f(5.6)}" ry="${f(7.4)}" fill="${col}"/><ellipse class="core" cx="${x}" cy="${(cy + 0.4 * k).toFixed(2)}" rx="${f(3.3)}" ry="${f(4.6)}" fill="${core}"/><ellipse class="shine" cx="${x - 1.8 * k}" cy="${cy - 2.6 * k}" rx="${f(1.3)}" ry="${f(2.2)}" fill="#ffffff"/></g>`;
  }).join("");
  if (glowBox) glowBox.innerHTML = spots.map((sp, i) => `<i class="on${flash(i) ? " flash" : ""}" style="--d:${(-((i * 1.37) % 3)).toFixed(2)}s;--f:${((i - from) * 0.12).toFixed(2)}s"></i>`).join("");
  placeGlows();
  if (loose == null || loose >= spots.length) {
    // never the bulb behind Bubutchki's hat, where nobody would see it
    const seen = spots.map((sp, i) => i).filter(i => !(spots[i][0] > 195 && spots[i][0] < 240));
    loose = seen[Math.floor(Math.random() * seen.length)];
    flickerLater();
  }
}
/* one loose bulb: now and then it goes off and on a few times, like a bad contact. Which bulb it is changes
   every time the app opens. Nothing flickers for people who turned off motion on their device. */
function flickerLater() { clearTimeout(flickerLater.t); flickerLater.t = setTimeout(flicker, 3000 + Math.random() * 7000); }
function flicker() {
  const bulb = document.querySelectorAll("#bulbs .bulb")[loose], light = glowBox && glowBox.children[loose];
  if (document.hidden || reduce.matches || !bulb) return flickerLater();
  const parts = [bulb, light].filter(Boolean), steps = [], blinks = 2 + Math.floor(Math.random() * 2);
  for (let b = 0; b < blinks; b++) steps.push(60 + Math.random() * 80, 120 + Math.random() * 180);
  if (Math.random() < 0.35) steps[steps.length - 2] = 280 + Math.random() * 220;  // sometimes it stays off a moment
  parts.forEach(el => el.classList.add("flicker"));
  let t = 0;
  steps.forEach((ms, i) => { setTimeout(() => parts.forEach(el => el.classList.toggle("dim", i % 2 === 0)), t); t += ms; });
  setTimeout(() => { parts.forEach(el => el.classList.remove("dim", "flicker")); flickerLater(); }, t);
}
/* puts each glow behind its bulb, whatever size the picture is drawn at */
function placeGlows() {
  if (!sceneSvg || !glowBox) return;
  const r = sceneSvg.getBoundingClientRect(), s = Math.min(r.width / 360, r.height / 210);
  if (!s) return;
  const ox = (r.width - 360 * s) / 2, oy = r.height - 210 * s;
  glowBox.querySelectorAll("i").forEach((el, i) => {
    const [x, y, col, k] = spots[i], z = s * k;
    el.style.left = (ox + x * s).toFixed(1) + "px"; el.style.top = (oy + y * s).toFixed(1) + "px";
    el.style.width = el.style.height = (7 * z).toFixed(1) + "px";
    el.style.background = rgba(col, .9);
    el.style.boxShadow = `0 0 ${(5 * z).toFixed(1)}px ${(3 * z).toFixed(1)}px ${rgba(col, .95)}, 0 0 ${(16 * z).toFixed(1)}px ${(8 * z).toFixed(1)}px ${rgba(col, .6)}, 0 0 ${(36 * z).toFixed(1)}px ${(15 * z).toFixed(1)}px ${rgba(col, .3)}`;
  });
}
const glowWatch = typeof ResizeObserver === "function" && sceneSvg ? new ResizeObserver(placeGlows) : null;
if (glowWatch) glowWatch.observe(sceneSvg);
function cheer() {
  if (!cat) return;
  cat.dataset.face = "happy";
  const hop = cat.querySelector(".hop");
  if (hop && !reduce.matches) { hop.classList.remove("jump"); void hop.getBBox(); hop.classList.add("jump"); }
  clearTimeout(cheer.t); cheer.t = setTimeout(() => { if (!done) cat.dataset.face = "open"; }, 800);
}
function hero(title, lede) { $("hTitle").textContent = title; $("hLede").textContent = lede; }
/* the signpost at the top only shows when there is a day to change */
function showReplan(on) { if (replanBtn) replanBtn.hidden = !on; if (heroBand) heroBand.classList.toggle("can-replan", !!on); }
const SIGN = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5v2.5M12 10.5v3M12 18.5v3"/><path d="M5 5h11.5l3 2.75-3 2.75H5z"/><path d="M19 13.5H7.5l-3 2.5 3 2.5H19z"/></svg>`;

/* food where they're staying: for which meals they have food. They say it for each day on its own, so it starts empty
   and nothing is assumed. The choice is above the first question, and on the planned day next to how they get around.
   With food for a meal, the planner keeps cafés and restaurants out of it and plans it at home (food in planner.js). */
const MEALS = {breakfast: "Breakfast", brunch: "Brunch", lunch: "Lunch", dinner: "Dinner"};
const joined = a => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
const stayAt = () => plan.where || "at home";
const nowMins = () => onDay() ? Planner.mins(clock(now())) : null;
function foodBox() {
  const list = plan.past ? [] : Planner.meals(plan, nowMins());
  if (!list.length) return "";
  return `<div class="foodbox"><p class="modehead" id="foodhead">Got food ${esc(stayAt())}?</p>
    <p class="hint" id="foodhint">Tap the meals you have food for, and Bubutchki plans them ${esc(stayAt())} instead of sending you out.</p>
    <div class="moods" role="group" aria-labelledby="foodhead" aria-describedby="foodhint">${list.map(m => `<button type="button" class="chip" data-food="${esc(m)}" aria-pressed="${Planner.has(plan, m)}">${esc(MEALS[m] || m)}</button>`).join("")}</div>
    <p class="status" id="foodmsg" role="status"></p></div>`;
}
function keepFood(list) {
  plan.food = Planner.meals(plan).filter(m => list.includes(m));
  if (plan.food.length) store.food[plan.id] = plan.food; else delete store.food[plan.id];
  persist();
}
const withMeal = (meal, on) => on ? plan.food.concat(meal) : plan.food.filter(m => m !== meal);

function quiz() {
  showReplan(false);
  const rt = onDay() && store.retake[plan.id];
  hero(plan.title, rt ? (rt.keep.length ? "Answer again and Bubutchki plans the rest of your day from now. Anything that has started, or starts in the next few minutes, stays." : "Answer again and Bubutchki plans your day from now.") : plan.intro);
  drawBulbs(step); if (cat) cat.dataset.face = "open";
  if (!step) Object.assign(picks, plan.auto);
  view.innerHTML = `<section class="wrap quiz">${step ? "" : dayLine() + foodBox()}<div id="qbox"></div>${step ? "" : leftOut()}</section>`;
  question();
  view.querySelectorAll("[data-food]").forEach(b => b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    F.tap(); b.setAttribute("aria-pressed", String(on)); keepFood(withMeal(b.dataset.food, on));
    // some questions and answers are about meals out, so the first question and their number can change
    plan.intro = introOf(plan); if (!rt) $("hLede").textContent = plan.intro;
    drawBulbs(step); question();
    $("foodmsg").textContent = plan.food.length ? `Noted: ${joined(plan.food)} ${stayAt()}.` : `Noted: no food ${stayAt()}.`;
  }));
}
// the question he's at. Drawn again only if something in it changed, so a screen reader doesn't read it out for nothing
function question() {
  const list = asked(plan), qi = list[step], q = plan.questions[qi], show = Planner.answers(plan, q, nowMins()), box = $("qbox");
  const html = `<p class="qn">Question ${step + 1} of ${list.length}</p>
    <h2 id="qh" tabindex="-1">${esc(q.q)}</h2>
    <div class="ans">${show.map(i => [q.a[i], i]).sort((x, y) => !!x[0].last - !!y[0].last).map(([a, i]) => `<button type="button" id="a${step}-${i}" data-i="${i}" class="${picks[qi] === i ? "sel" : ""}">${esc(Planner.say(a, plan))}</button>`).join("")}</div>
    <div class="row">${step ? `<button type="button" class="link" id="back">Back to the last question</button>` : ""}</div>`;
  if (box.dataset.html === html) return;
  box.innerHTML = html; box.dataset.html = html;
  box.querySelectorAll(".ans button").forEach(b => b.addEventListener("click", () => {
    picks[qi] = +b.dataset.i; cheer(); F.answer(step);
    // what he sees outside today counts from the next question on
    if (q.sky && onDay()) { store.sky[plan.id] = {sky: q.a[picks[qi]].sky || "", on: plan.date}; plan.sky = skySaid(plan); persist(); }
    if (step < list.length - 1) { step++; quiz(); $("qh").focus({preventScroll: true}); }
    else finish();
  }));
  const back = $("back"); if (back) back.addEventListener("click", () => { F.back(); step--; quiz(); });
}

/* what the weather rules out that day, folded in, with the reason for each. Above the day the forecast comes first. */
function leftOut() {
  const out = plan.past ? [] : Planner.prepare(plan).weathered, n = out.length;
  if (!n) return "";
  return `<details class="wx"><summary>${n === 1 ? "One place" : `${NUM[n] ? NUM[n][0].toUpperCase() + NUM[n].slice(1) : n} places`} left out because of the weather</summary>
    <ul>${out.map(x => `<li><b>${esc(x.name)}</b>. ${esc(x.why)}</li>`).join("")}</ul></details>`;
}
// where the forecast is from, and from when
function weatherFrom() {
  const at = new Date(Date.parse(window.WEATHER.checked));
  return `Forecast by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>, ${dayOf(at) === dayOf(now()) ? `checked at ${clock(at)}` : `from ${esc(dayName(dayOf(at)))}`}.`;
}
function weatherNote() {
  const line = forecastLine(plan);
  if (!line || !window.WEATHER) return "";
  return `<div class="note wxnote"><p><b>The weather.</b> ${esc(line)}</p>${leftOut()}
    <p class="src">${weatherFrom()}</p></div>`;
}

/* a day is stored as plain data and rebuilt from the places list when it is shown */
const pack = day => day.map(x => ({slot: x.slot, id: x.option.id, at: x.option.at[x.slot], about: !!x.option.about,
  show: x.option.show ? x.option.show.title : "", reasons: x.reasons || [], pairWhy: x.pairWhy || "", changed: x.changed || ""}));
function unpack(list) {
  const P = Planner.prepare(plan);
  return list.map(e => {
    // a place that has closed since is no longer among the day's options, but his day still shows it, with a warning
    const base = P.options.find(o => o.id === e.id) || lib().find(o => o.id === e.id);
    if (!base) throw new Error("place gone");
    const shows = base.shows || [];
    const show = shows.find(s => s.title === e.show) || (shows.length ? Planner.bestShow(base, Planner.tally(P, picks)) : null);
    return {slot: e.slot, option: {...base, at: {[e.slot]: e.at}, about: e.about, show}, reasons: e.reasons || [], pairWhy: e.pairWhy || "", changed: e.changed || ""};
  });
}
const lastChange = () => (store.changes[plan.id] || []).slice(-1)[0] || null;

/* the day as it stands: the quiz result, plus the latest change of plans */
function currentDay() {
  const ch = store.changes[plan.id] || [];
  for (let i = ch.length - 1; i >= 0; i--) { try { return unpack(ch[i].day); } catch (e) {} }
  try { if (store.days[plan.id]) return unpack(store.days[plan.id]); } catch (e) {}
  // answers given before days were kept: hold on to the places from his saved result if they still exist
  const h = store.history.find(e => e.plan === plan.id && !e.change && Array.isArray(e.picks));
  const ids = h ? Object.fromEntries(h.picks.map(p => [p.slot, p.id])) : null;
  const day = (ids && Planner.rebuild(plan, picks, ids)) || Planner.best(plan, picks);
  store.days[plan.id] = pack(day); persist();
  return day;
}
/* booked places that were in the day and aren't any more, so the booking can be cancelled */
function dropped() {
  let first = [];
  try { first = store.days[plan.id] ? unpack(store.days[plan.id]) : []; } catch (e) {}
  const ids = (done || []).map(x => x.option.id);
  return first.filter(x => x.option.booked && !ids.includes(x.option.id)).map(x => x.option);
}

/* after taking the quiz again on the day: what was in the day before and isn't now, and may need cancelling */
function retakeDropped() {
  const rt = onDay() && store.retake[plan.id];
  if (!rt || lastChange()) return [];
  let before = [];
  try { before = unpack(rt.before); } catch (e) {}
  const ids = (done || []).map(x => x.option.id);
  return before.filter(x => (x.option.booked || x.option.needsFree) && !ids.includes(x.option.id)).map(x => x.option);
}
const offLine = o => o.booked ? `${o.name} (${o.booked.note || "booked"})` : `${o.name} (if you already booked it)`;

/* the film for "A film at home": the one set in the plan, or the one he picked with the film questions */
const FILMS = window.FILMS || [], FILM_QUIZ = window.FILM_QUIZ || null;
const filmNow = () => plan.film || FILMS.find(f => store.film[plan.id] && f.id === store.film[plan.id].id) || null;
const runs = m => m ? `${Math.floor(m / 60)} h ${pad(m % 60)} min` : "";

function planText(r) {
  const ch = lastChange(), off = ch ? dropped() : retakeDropped(), rt = !ch && onDay() && store.retake[plan.id];
  return `Our ${plan.day} in ${cityName(plan)}${ch ? ` (changed at ${ch.time})` : rt ? ` (new answers at ${rt.time})` : ""}, getting around ${modeNow().by}\n` + r.map((x, i) => { const rt = x.option.routes && i ? x.option.routes[r[i - 1].option.id] : null, b = pauseOf(x.option, x.option.at[x.slot]);
      return `${x.option.at[x.slot]} ${x.option.name}${rt ? `: ${rt.title}` : ""}${x.option.film && filmNow() ? `: ${filmNow().title}` : ""} (${rt ? "loop from " + rt.from.split(",")[0] : x.option.where})${b ? `, with a break at ${b.cafe.name} at about ${b.at}` : ""}${(foodNotes[x.slot] || {}).pack ? ", with our own lunch" : ""}${!x.extra && skippedNow().has(x.option.id) ? ", didn't happen" : ""}`; }).join("\n")
    + off.map(o => `\nOff the plan: ${offLine(o)}`).join("");
}

/* how they get around, like the choice in Google Maps. The day is planned the same way whichever they pick. Each stop
   then says how to get there that way, with a link that opens the directions in Google Maps. */
const ICON = d => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const MODES = [
  {id: "car", label: "Car", by: "by car", maps: "driving", icon: ICON(`<path d="M4 15.5v-3.5l2.2-5h11.6l2.2 5v3.5"/><path d="M3.5 12h17v4.5h-17z"/><circle cx="7.5" cy="18" r="1.6"/><circle cx="16.5" cy="18" r="1.6"/>`)},
  {id: "transit", label: "Public transport", by: "by public transport", maps: "transit", icon: ICON(`<rect x="5.5" y="3" width="13" height="13.5" rx="3"/><path d="M5.5 10h13"/><circle cx="9" cy="13.3" r=".9"/><circle cx="15" cy="13.3" r=".9"/><path d="M8.5 16.5 6.5 21M15.5 16.5l2 4.5"/>`)},
  {id: "walk", label: "Walking", by: "on foot", maps: "walking", icon: ICON(`<circle cx="13" cy="4" r="1.9"/><path d="M12.5 7.5 9.5 12l3 2.5V21"/><path d="M12.5 7.5l3.5 4h2.5"/><path d="M9.5 12 7 15.5"/><path d="M12.5 14.5 16 21"/>`)}];
// a day can offer fewer ways (modes in plans.js): in Aosta it's the car or on foot
const modesNow = () => MODES.filter(m => !plan.modes || plan.modes.includes(m.id));
const modeNow = () => modesNow().find(m => m.id === store.mode[plan.id]) || modesNow()[0];
// the walk's loop, for the stop before it
const loopOf = (o, prev) => o.routes && prev ? o.routes[prev.id] || null : null;
// where Google Maps goes for a stop: its address, or the start of the walk's loop. Home has none.
const spot = (o, prev) => { const rt = loopOf(o, prev); return rt ? rt.start || "" : o.maps || ""; };
function mapsUrl(travel, from, to, via) {
  const q = new URLSearchParams({api: "1", destination: to, travelmode: travel});
  if (from) q.set("origin", from);   // left out, Google Maps starts from where the phone is
  if (via && via.length) q.set("waypoints", via.join("|"));
  return "https://www.google.com/maps/dir/?" + q.toString();
}
// where you're staying (home in plans.js, Aosta): the day starts there, so the first stop in town says how far
// the old town is, a stop at home after town says how far back it is, and so does the last stop in town
function homeLine(o, prev, m) {
  const h = plan.home; if (!h) return "";
  if (o.home) {
    if (!prev || prev.home) return "";
    if (prev.drive) return `Back to the flat: about ${prev.drive} minutes by car.`;
    return m.id === "car" ? `Back to the flat: about ${h.car} minutes by car.` : `Back up to the flat: about ${h.up} minutes on foot, uphill.`;
  }
  if (o.drive) return "";
  const park = o.park || h.park;
  // coming back into town from a trip, or on to a place with its own car park: only where to park
  if (prev && !prev.home) return m.id === "car" && (prev.drive || prev.afoot || o.park) ? park : "";
  return m.id === "car" ? `From the flat it's about ${h.car} minutes by car. ${park}` : `From the flat it's about ${h.walk} minutes on foot, downhill.`;
}
function lastLine(o, m, back) {
  const h = plan.home; if (!h || o.home || o.drive) return "";
  if (back === "car") return `Afterwards it's about ${h.car} minutes by car back to the flat, for whoever hasn't had a drink.`;
  if (back === "walk") return `Afterwards it's about ${h.up} minutes on foot back up to the flat.`;
  return `Afterwards it's about ${h.up} minutes back up to the flat on foot, or ${h.car} by car for whoever hasn't had a drink.`;
}
// the "Getting there" box: the line for this way of getting around, and the directions
function goBox(o, i, day) {
  // when they walk, a stop out of town is by car, and so is a way that would make too long a walk (onFoot in planner.js)
  const m0 = modeNow(), walk = m0.id === "walk" && day ? Planner.onFoot(plan, day) : null, w = walk ? walk.stops[i] : {by: m0.id};
  const m = MODES.find(x => x.id === w.by) || m0;
  const why = w.why === "far" ? "It's too far to walk, so this one is by car."
    : w.why === "along" ? "The car comes along from the start, because this trip also goes out of town."
    : w.why === "long" ? (w.mins > Planner.walks().way ? `It would be about ${w.mins} minutes on foot, so this one is ${m.by}.` : `On foot it would be too long in one go, so this one is ${m.by}.`) : "";
  const prev = i && day && day[i - 1] ? day[i - 1].option : null, before = i > 1 && day[i - 2] ? day[i - 2].option : null;
  const pair = prev ? pairsOf().find(p => p.a === prev.id && p.b === o.id) : null;
  const line = [why, !why && pair ? (m.id === "car" ? pair.why : pair[m.id] || "") : "",
    homeLine(o, prev, m), day && i === day.length - 1 ? lastLine(o, m, walk && walk.back) : ""].filter(Boolean).join(" ");
  const rt = loopOf(o, prev), to = spot(o, prev), from = prev ? spot(prev, before) : "";
  let link = "";
  if (rt && rt.start) link = `<a href="${esc(mapsUrl("walking", rt.start, rt.start, rt.via))}" target="_blank" rel="noopener">The loop in Google Maps</a>`;
  else if (to) link = `<a href="${esc(mapsUrl(m.maps, from, to))}" target="_blank" rel="noopener">Directions in Google Maps</a>`;
  if (!line && !link) return "";
  return `<div class="go">${m.icon}<div><p class="lab">Getting there ${esc(m.by)}</p>${line ? `<p>${esc(line)}</p>` : ""}${link ? `<p>${link}</p>` : ""}</div></div>`;
}

// something long on foot comes in two halves with a café in between (pause in plans.js): when each half starts, and where
// the break is. On a day planned before one of its cafés closed, any other on the way will do.
const pauseOf = (o, at) => o.pause && !plan.past ? Planner.pauseAt(o, plan.date, at) : null;
function pauseBox(o, at) {
  const p = o.pause; if (!p || plan.past) return "";
  const b = pauseOf(o, at), c = b && b.cafe, t = n => Planner.hhmm(Planner.mins(at) + n);
  return `<div class="onnow"><p class="lab">In two halves, with a café break</p><ol class="halves" role="list">
    <li><p class="ttl">${esc(at)} First half</p><p>${esc(p.first)}</p></li>
    <li><p class="ttl">${t(p.after)} ${c ? `Break at ${esc(c.name)}` : "Café break"}</p>${c ? `<p>${esc(c.where)}</p><p>${esc(c.t)}</p><p><a href="${esc(mapsUrl("walking", "", c.maps))}" target="_blank" rel="noopener">The way to the café in Google Maps</a></p>` : "<p>Take it at a café on the way.</p>"}</li>
    <li><p class="ttl">${t(p.after + p.mins)} Second half</p><p>${esc(p.then)} You're done at about ${t(o.stay)}.</p></li></ol></div>`;
}

const COUNT = ["No stops", "One stop", "Two stops", "Three stops", "Four stops", "Five stops", "Six stops", "Seven stops"];
const LIVE = window.LIVE || {places: {}};
const dateText = d => { const t = new Date(d + "T12:00:00"); return t.toLocaleDateString("en-GB", {day: "numeric", month: "long", ...(d.slice(0, 4) !== plan.date.slice(0, 4) ? {year: "numeric"} : {})}); };
const said = list => `<b>${list.map(t => esc(String(t).replace(/\.$/, ""))).join("</b> and <b>")}</b>`;

/* the challenge bag, like the city challenge date: one challenge at a time, from the stop's own place first,
   then its kind and time of day, then the ones that fit anywhere. All of them come out before one comes back. */
const CHALLENGES = window.CHALLENGES || null;
const bagOn = () => !!CHALLENGES && plan.challenges !== false;
function draw(o, slot) {
  const C = CHALLENGES, key = slot + ":" + o.id, bags = store.bag[plan.id] || (store.bag[plan.id] = {});
  const b = bags[key] || (bags[key] = {t: "", used: []});
  // at home nobody orders from a menu, so a meal there leaves out the challenges for the time of day
  const own = [].concat((C.place || {})[o.id] || [], ...[].concat(o.kind || []).map(k => (C.kind || {})[k] || []), (!o.kitchen && (C.slot || {})[slot]) || []), any = C.any || [];
  let left = own.filter(t => !b.used.includes(t));
  if (!left.length) left = any.filter(t => !b.used.includes(t));
  if (!left.length) { b.used = []; left = own.concat(any).filter(t => t !== b.t); }
  if (left.length) { b.t = left[Math.floor(Math.random() * left.length)]; b.used.push(b.t); persist(); }
  return b.t;
}
const BAG = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 3.5h7l-2 3.5h-3z"/><path d="M10.5 7C6.5 8.5 4 12.5 4 16c0 3.2 3 4.5 8 4.5s8-1.3 8-4.5c0-3.5-2.5-7.5-6.5-9"/><path d="M9.5 7h5"/></svg>`;
function bagBox(o, slot) {
  if (!bagOn()) return "";
  const b = (store.bag[plan.id] || {})[slot + ":" + o.id], t = b && b.t ? b.t : "";
  return `<div class="bag"><button type="button" class="bagbtn" data-slot="${esc(slot)}">${BAG}<span>${t ? "Draw another challenge" : "Draw a challenge"}</span></button><p class="challenge" role="status">${esc(t)}</p></div>`;
}

/* a stop that didn't happen: from the day itself on, each stop can be marked, and it stops counting as done */
const skippedNow = () => new Set(store.skipped[plan.id] || []);
const markable = () => plan.date <= dayOf(now());
// the lines about a meal they have food for when it isn't at home that day, by stop. Not on one that has already started
let foodNotes = {};
function noteFood(day) {
  const nm = nowMins(), all = plan.past ? {} : Planner.foodLines(plan, day);
  day.forEach(x => { if (nm != null && Planner.mins(x.option.at[x.slot]) <= nm) delete all[x.slot]; });
  return (foodNotes = all);
}
function card(x, i, day) {
  const o = x.option, gone = !x.extra && skippedNow().has(o.id), lab = x.extra ? "Extra stop" : (plan.slots.find(s => s.id === x.slot) || {}).label || x.slot;
  // the walk: the loop from wherever the car is parked after the stop before
  const m = modeNow(), rt = loopOf(o, i && day && day[i - 1] ? day[i - 1].option : null);
  const routeBox = rt ? `<div class="onnow"><p class="lab">Your loop</p><p class="ttl">${esc(rt.title)}</p><p>${esc(rt.path)}</p><p>${esc(rt.length)}. ${m.id === "car" ? "You end up back at the car." : "You end up back where you started."}</p></div>` : "";
  const meal = o.kitchen ? (plan.slots.find(s => s.id === x.slot) || {}).meal : "", fd = foodNotes[x.slot];
  const why = x.extra ? `You looked for <b>${esc(x.extra.q)}</b>.` : meal ? `You have food for ${esc(meal)}${x.reasons.length ? `, and you said ${said(x.reasons)}` : ""}.` : x.reasons.length ? `Because you said ${said(x.reasons)}.` : "It fits best with the rest of your day.";
  const badge = gone ? `<span class="badge soft">Didn't happen</span>` : x.extra ? `<span class="badge">Added</span>` : x.changed === "new" ? `<span class="badge">New</span>` : x.changed === "moved" ? `<span class="badge soft">New time</span>` : "";
  const warn = Planner.check(plan, o.id, o.at[x.slot], x.slot);
  const s = o.show, tracked = LIVE.places && LIVE.places[o.id] && LIVE.checked;
  const onNow = s ? `<div class="onnow"><p class="lab">On now, until ${esc(dateText(s.to))}</p><p class="ttl">${esc(s.title)}</p><p>${esc(s.what)}${s.tip ? " " + esc(s.tip) : ""}</p></div>` : "";
  const fl = o.film ? filmNow() : null;
  const filmBox = !o.film ? "" : fl ? `<div class="onnow"><p class="lab">The film</p><p class="ttl">${esc(fl.title)}${fl.year ? ` (${esc(String(fl.year))})` : ""}</p>${fl.what ? `<p>${esc(fl.what)}</p>` : ""}${fl.mins ? `<p>${runs(fl.mins)}</p>` : ""}</div>${plan.film || !FILM_QUIZ ? "" : `<p class="more"><a href="#film">Pick a different film</a></p>`}`
    : FILM_QUIZ && FILMS.length ? `<p class="more"><a href="#film">Help me pick the film</a></p>` : "";
  // a fact can be for part of the year (dates), for one way of getting around (mode), for some weather, or for when
  // they have food for a meal or don't (food, eatOut)
  const fits = n => !plan.past && Planner.wx(n.at, plan.date) && !Planner.weatherNo(n, plan);
  const facts = (o.facts || []).filter(f => typeof f === "string" || ((!f.dates || Planner.during(plan.date, f.dates)) && (!f.mode || f.mode === m.id) && (!f.weather || fits(f.weather)) && Planner.foodOk(f, plan))).map(f => typeof f === "string" ? f : f.t)
    .concat(o.film && !fl && !(FILM_QUIZ && FILMS.length) ? ["You pick the film together"] : [])
    .concat(o.needsFree && freeNow(o, o.at[x.slot]) ? [`${o.at[x.slot]} was still free when Bubutchki checked at ${checkedAt()}`] : [])
    .concat(tracked ? [`Exhibitions and closures checked on ${dateText(LIVE.checked)}`] : []);
  return `<li class="stop${x.changed === "new" || x.extra ? " fresh" : ""}${gone ? " skipped" : ""}"${x.extra ? ` data-extra="${esc(o.id)}"` : ""}><div class="time">${o.about ? "<small>about</small>" : ""}${esc(o.at[x.slot])}</div><div class="rail"></div>
    <article class="card"><p class="slot">${esc(lab)}${badge}</p><h3>${esc(o.name)}</h3><p class="where">${esc(rt ? (m.id === "car" ? "Starts and ends where you parked, at " : "Starts and ends at ") + rt.from : o.where)}</p>
    ${goBox(o, i, day)}
    ${warn ? `<p class="warn"><b>Heads up:</b> ${esc(warn)} Tap the signpost at the top to change this stop.</p>` : ""}
    ${fd ? `<div class="onnow"><p class="lab">${esc(MEALS[fd.meal])}</p><p>${esc(fd.t)}</p></div>` : ""}
    <p>${esc(Planner.say(o, plan, "pitch"))}</p>${onNow}${filmBox}${routeBox}${pauseBox(o, o.at[x.slot])}
    <ul class="facts">${facts.map(f => `<li>${esc(f)}</li>`).join("")}</ul>
    ${o.link ? `<p class="more"><a href="${esc(o.link.href)}" target="_blank" rel="noopener">${esc(o.link.text)}</a></p>` : ""}
    ${o.eats && !plan.past && (CITIES[plan.city] || {}).tongue !== "de" ? `<p class="more"><a href="#translate">Translate the menu</a></p>` : ""}
    ${bagBox(o, x.slot)}
    <p class="why">${why}</p>${x.extra ? `<p class="more"><button type="button" class="link" data-unextra="${esc(o.id)}">Take it off my day</button></p>` : ""}
    ${!x.extra && markable() ? `<p class="more"><button type="button" class="link" data-skip="${esc(o.id)}">${gone ? "We did do it after all" : "We didn't do this"}</button></p>` : ""}</article></li>`;
}

/* the search: "Looking for something?" on his day. He types a word, like sweet, and gets places that fit
   what's left of the day. An extra stop (EXTRAS in plans.js) goes into a gap between two stops; a place from
   the quiz takes the place of a stop, and the rest of the day moves as little as it can. */
const WORDS = window.SEARCH_WORDS || {};
const norm = t => String(t || "").toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const STOP = new Set("something some want wanna the a an and or to for with we i me us like after now go get have do more please maybe anything nice little bit etwas und oder was ein eine einen mit noch jetzt bitte".split(" "));
function searchTerms(q) {
  const raw = norm(q).split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOP.has(w)), words = new Set(raw), groups = [];
  const phrase = raw.join(" ");
  Object.keys(WORDS).forEach(key => {
    const list = [key].concat(WORDS[key]).map(norm);
    const hit = list.includes(phrase) || raw.some(w => list.some(x => x === w || (w.length >= 4 && x.length >= 4 && (x.startsWith(w) || w.startsWith(x)))));
    if (hit) { groups.push(key); list.forEach(x => words.add(x)); }
  });
  return {raw, words: [...words], groups};
}
function matchScore(o, T) {
  let n = 0;
  T.groups.forEach(g => { const v = (o.tags || {})[g]; if (v > 0) n += v; });
  const name = norm(o.name), own = norm([].concat(o.kind || []).concat(o.words || []).join(" ")), text = norm([o.where, o.pitch].join(" "));
  const has = (w, t) => new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(t);
  // a word he typed counts more than a word from its group
  T.words.forEach(w => {
    const typed = T.raw.includes(w);
    if (has(w, name)) n += typed ? 5 : 2; else if (has(w, own)) n += typed ? 4 : 2; else if (has(w, text)) n += typed ? 2 : 1;
  });
  return n;
}
// a stop for the day: an extra stop, or a place from the quiz as it is that day (its free times, its exhibition)
const placeFor = (id, P) => extrasNow().find(x => x.id === id) || (P || Planner.prepare(plan)).options.find(x => x.id === id) || null;
// an extra stop he added: shown in time order between the stops of his day, unless it now clashes with one
function withExtras(day) {
  const P = Planner.prepare(plan);
  const list = (store.extras[plan.id] || []).map(e => {
    const o = placeFor(e.id, P) || lib().find(x => x.id === e.id);
    if (!o) return null;
    const show = (o.shows || []).length ? Planner.bestShow(o, Planner.tally(P, picks)) : null;
    return {slot: "extra-" + o.id, extra: e, option: {...o, at: {["extra-" + o.id]: e.at}, about: false, show}, reasons: [], pairWhy: "", changed: ""};
  }).filter(Boolean);
  const span = x => { const a = Planner.mins(x.option.at[x.slot]); return [a, a + (x.option.stay || 120)]; };
  const fits = list.filter(x => { const [a, b] = span(x); return !day.some(y => { const [c, d] = span(y); return a < d && b > c; }); });
  return day.concat(fits).sort((x, y) => span(x)[0] - span(y)[0]);
}
// the first gap in his day where a stop fits: after one stop ends and before the next begins, with 20 minutes
// to get there and on. A place with set start times (an escape room) only at those; the walk only after a stop
// it has a route from, and never before it, since it starts where breakfast was.
function gapFor(o, day) {
  const today = onDay(), nowM = Planner.mins(clock(now()));
  const floor = today ? Math.ceil((nowM + 20) / 15) * 15 : 9 * 60, stay = o.stay || 60;
  const set = o.times && !o.about ? [...new Set(Object.values(o.times).flat())].map(Planner.mins).sort((x, y) => x - y) : null;
  const stops = day.map(y => { const a = Planner.mins(y.option.at[y.slot]); return {a, b: a + (y.option.stay || 120), o: y.option}; }).sort((x, y) => x.a - y.a);
  for (let i = 0; i <= stops.length; i++) {
    const prev = stops[i - 1], next = stops[i];
    if (next && next.o.routes) continue;
    if (!prev && !today) continue;
    if (o.routes && !(prev && o.routes[prev.o.id])) continue;
    const first = Math.ceil(Math.max(floor, prev ? prev.b + 20 : 0) / 15) * 15, last = next ? next.a - 20 - stay : 22 * 60;
    const times = set ? set.filter(t => t >= first && t <= last) : Array.from({length: Math.max(0, Math.floor((last - first) / 15) + 1)}, (_, k) => first + 15 * k);
    for (const t of times) if (Planner.goes(o, plan.date, Planner.hhmm(t), stay)) return {at: Planner.hhmm(t), prev: prev && prev.o, next: next && next.o};
  }
  return null;
}
const short = o => o.name.replace(/^(Breakfast|Brunch|Coffee and cake|Cake|Kaiserschmarrn|Pastries|Ramen|Dinner|Drinks|Cocktails|A|An) (at|on|in) (the )?/, "");
function findHits(q, day) {
  const T = searchTerms(q);
  if (!T.raw.length) return {T, hits: []};
  // whoever looks for a restaurant gets one, even with food for that meal (wide)
  const free = {...plan, wide: true}, P = Planner.prepare(free), ids = day.map(x => x.option.id), nowM = onDay() ? Planner.mins(clock(now())) : null;
  const soon = nowM == null ? -1 : Math.ceil((nowM + 20) / 15) * 15;
  const cur = (done || []).map(x => ({slot: x.slot, id: x.option.id, at: x.option.at[x.slot], reasons: x.reasons, pairWhy: x.pairWhy, done: Planner.mins(x.option.at[x.slot]) < soon}));
  const hits = [], EXTRAS = extrasNow();
  EXTRAS.concat(lib()).forEach(raw => {
    const score = matchScore(raw, T);
    if (score < 3 || ids.includes(raw.id) || (raw.same && ids.includes(raw.same))) return;
    const o = placeFor(raw.id, P);
    if (!o) return;   // closed that day, sold out, or not on the list for this day
    // first into a gap, so nothing else changes; a place from the quiz can also take the place of a stop
    const gap = gapFor(o, day);
    // close to the stop before it: it comes first, and says so
    const close = gap && gap.prev && o.near && o.near[gap.prev.id];
    if (gap) return void hits.push({kind: "extra", o, score: score + 1 + (close ? 4 : 0), gap, close});
    if (EXTRAS.includes(o)) return;
    const next = Planner.swapIn(free, picks, cur, o.id, nowM);
    if (next) hits.push({kind: "swap", o: (next.find(x => x.option.id === o.id) || {}).option || o, score, next});
  });
  hits.sort((a, b) => b.score - a.score);
  return {T, hits: hits.slice(0, 5)};
}
// what the day would look like: which stop it takes the place of, and what else moves
function swapText(h) {
  const x = h.next.find(y => y.option.id === h.o.id), was = (done || []).find(y => y.slot === x.slot);
  const parts = [`<b>${esc(x.option.at[x.slot])}</b>${was ? `, instead of ${esc(short(was.option))}` : ""}.`];
  h.next.forEach(y => {
    if (y === x) return;
    const w = (done || []).find(z => z.slot === y.slot);
    if (w && w.option.id !== y.option.id) parts.push(`${esc(short(y.option))} instead of ${esc(short(w.option))} at ${esc(y.option.at[y.slot])}.`);
    else if (w && w.option.at[w.slot] !== y.option.at[y.slot]) parts.push(`${esc(short(y.option))} moves to ${esc(y.option.at[y.slot])}.`);
  });
  return parts.join(" ");
}
function hitHTML(h, i) {
  const o = h.o, fit = h.kind === "extra"
    ? `<b>${esc(h.gap.at)}</b>${h.gap.prev && h.gap.next ? `, between ${esc(short(h.gap.prev))} and ${esc(short(h.gap.next))}` : h.gap.prev ? `, after ${esc(short(h.gap.prev))}` : h.gap.next ? `, before ${esc(short(h.gap.next))}` : ""}. Nothing else in your day changes.${h.close ? ` ${esc(h.close)}` : ""}`
    : swapText(h);
  return `<li class="hit"><p class="slot">${h.kind === "extra" ? `Extra stop, about ${(o.stay || 60) >= 90 ? runs(o.stay) : (o.stay || 60) + " minutes"}` : "Changes your day"}</p><h3>${esc(o.name)}</h3>
    <p class="where">${esc(o.where)}</p><p>${esc(o.pitch)}${o.pause ? " It comes in two halves, with a café break." : ""}</p><p class="fit">${fit}</p>
    <button type="button" class="btn gold" data-hit="${i}">${h.kind === "extra" ? "Add it to my day" : "Put it in my day"}</button></li>`;
}
function showHits(q) {
  const box = $("found"); if (!box) return;
  const {T, hits} = findHits(q, withExtras(done));
  if (!T.raw.length) { box.innerHTML = ""; return; }
  const off = hits.length || plan.past ? [] : Planner.prepare(plan).weathered.filter(x => { const o = lib().find(y => y.id === x.id); return o && matchScore(o, T) >= 3; });
  box.innerHTML = hits.length
    ? `<p class="status">${hits.length === 1 ? "One idea" : COUNT[hits.length].replace("stops", "ideas")} for <b>${esc(q)}</b> that ${hits.length === 1 ? "fits" : "fit"} what's left of your day.</p><ul class="found">${hits.map(hitHTML).join("")}</ul>`
    : off.length ? `<p class="status">The weather isn't right for <b>${esc(q)}</b> that day.</p><ul class="facts">${off.map(x => `<li><b>${esc(x.name)}</b>. ${esc(x.why)}</li>`).join("")}</ul>`
    : `<p class="status">Nothing for <b>${esc(q)}</b> fits what's left of your day. Try another word, like cake, museum, walk or film.</p>`;
  $("find").scrollIntoView({behavior: reduce.matches ? "auto" : "smooth", block: "start"});
  box.querySelectorAll("[data-hit]").forEach(b => b.addEventListener("click", () => {
    const h = hits[+b.dataset.hit];
    if (h.kind === "extra") {
      const list = store.extras[plan.id] || (store.extras[plan.id] = []);
      list.push({id: h.o.id, at: h.gap.at, q});
      persist(); F.done(); cheer();
      record({change: `Looked for ${q}: ${h.o.name} at ${h.gap.at}`}, "Saving the new plan...", "Saved.", "The new plan is saved on this phone.");
      result();
      const card = view.querySelector(`[data-extra="${h.o.id}"]`);
      if (card) card.scrollIntoView({behavior: reduce.matches ? "auto" : "smooth", block: "center"});
    } else apply(h.next, [{t: q}], {search: q, pick: h.o.name});
  }));
}

function result() {
  showReplan(true);
  const r = done, ch = lastChange(), off = ch ? dropped() : [], inClaude = !!claudeApi();
  const rt = !ch && onDay() && store.retake[plan.id], offR = rt ? retakeDropped() : [];
  hero("Your " + plan.day, ch ? `Changed at ${ch.time}. The new stops are marked.` : rt ? `New answers at ${rt.time}.` : "This is the day your answers picked.");
  drawBulbs(nq()); if (cat) cat.dataset.face = "happy";
  const top = ch
    ? `<div class="note"><p><b>${ch.food ? `Food ${esc(stayAt())}.` : "Change of plans."}</b> ${ch.food ? (ch.food.on ? `You have food for ${esc(ch.food.meal)}, so Bubutchki planned around it.` : `No food for ${esc(ch.food.meal)} any more, so Bubutchki planned that meal out again.`) : ch.search ? `You looked for <b>${esc(ch.search)}</b> and picked ${esc(ch.pick)}.` : `You said ${said(ch.moods)}.`}</p>
        ${off.map(o => `<p>Off the plan now: ${esc(o.name)} (${esc(o.booked.note || "booked")}). Cancel the booking if you can.</p>`).join("")}
        <p>If you feel different again, tap the signpost ${SIGN} at the top.</p>
        <button type="button" class="link" id="undo">Undo this change</button></div>`
    : rt ? `<div class="note"><p><b>New answers at ${esc(rt.time)}.</b> ${rt.keep.length ? "What had already started stays, and the rest of the day is new." : "Your new answers planned the day from now."}</p>
        ${offR.map(o => `<p>Off the plan now: ${esc(o.name)}. ${o.booked ? `${esc(o.booked.note || "It was booked")}, so cancel the booking if you can.` : "If you already booked it, cancel it while you still can."}</p>`).join("")}
        <p>Tap the bag ${BAG} at any stop to draw a challenge, and the signpost ${SIGN} at the top if you feel different later.</p>
        <button type="button" class="link" id="unretake">Go back to the day before</button></div>`
    : `<p class="lead">${COUNT[r.length] || r.length + " stops"}, in order. Each one says which of your answers led there. If you feel different later, tap the signpost ${SIGN} at the top and Bubutchki reworks the rest of the day.</p>${bagOn() ? `<p class="lead">At any stop, tap the bag ${BAG} to draw a challenge, like on your city challenge date.</p>` : ""}`;
  const m = modeNow(), shown = withExtras(r), modes = modesNow();
  noteFood(shown);
  // the day's note is about restaurants, so it goes when dinner is where they're staying
  const dinnerIn = Planner.has(plan, "dinner") && !r.some(x => x.option.eats && (plan.slots.find(s => s.id === x.slot) || {}).meal === "dinner");
  const hint = markable() ? `<p class="lead">Left something out? Tap "We didn't do this" on it. It won't count as done, so it can come up on another day.</p>` : "";
  view.innerHTML = `<section class="wrap">${dayLine()}${weatherNote()}${plan.note && !dinnerIn ? `<div class="note daynote"><p>${esc(plan.note)}</p></div>` : ""}${top}${hint}
    <form class="find" id="find" role="search"><label class="modehead" for="q">Looking for something?</label>
      <div class="findrow"><input id="q" type="search" placeholder="Like sweet, museum or walk" autocomplete="off" enterkeyhint="search"><button type="submit" class="btn gold">Find</button></div></form>
    <div id="found"></div>
    <p class="modehead" id="modehead">How are you getting around?</p>
    <div class="modes${modes.length === 2 ? " two" : ""}" role="group" aria-labelledby="modehead">${modes.map(x => `<button type="button" aria-pressed="${x.id === m.id}" data-mode="${x.id}">${x.icon}<span>${esc(x.label)}</span></button>`).join("")}</div>
    ${foodBox()}
    <ol class="route" id="route">${shown.map(card).join("")}</ol>
    <p class="status" id="status" role="status">${esc(saveMsg)}</p>
    <div class="row"><button type="button" class="btn gold" id="send">${inClaude ? "Copy this day" : ch || rt ? "Share the new plan" : "Share this day"}</button><button type="button" class="btn" id="again">${onDay() ? "Take the quiz again" : "Start over"}</button></div>
    <div id="shareBox"></div></section>`;
  $("send").addEventListener("click", () => { F.tap(); sendDay(shown); });
  $("find").addEventListener("submit", e => { e.preventDefault(); F.tap(); const q = $("q").value.trim(); showHits(q); if (q) $("q").blur(); });
  const bags = () => { view.querySelectorAll(".bagbtn").forEach(btn => btn.addEventListener("click", () => {
    const x = shown.find(y => y.slot === btn.dataset.slot);
    if (!x) return;
    btn.parentNode.querySelector(".challenge").textContent = draw(x.option, x.slot);
    btn.querySelector("span").textContent = "Draw another challenge";
    F.tap(); btn.classList.remove("shake"); void btn.offsetWidth; btn.classList.add("shake");
  }));
  // an extra stop from the search comes off again
  view.querySelectorAll("[data-unextra]").forEach(b => b.addEventListener("click", () => {
    F.back(); store.extras[plan.id] = (store.extras[plan.id] || []).filter(e => e.id !== b.dataset.unextra); persist(); result();
  }));
  // a stop that didn't happen, or did after all
  view.querySelectorAll("[data-skip]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.skip, set = skippedNow(), x = shown.find(y => y.option.id === id);
    if (set.has(id)) { set.delete(id); F.tap(); } else { set.add(id); F.back(); }
    if (set.size) store.skipped[plan.id] = [...set]; else delete store.skipped[plan.id];
    persist();
    $("route").innerHTML = shown.map(card).join(""); bags();
    const again = view.querySelector(`[data-skip="${id}"]`); if (again) again.focus();
    setStatus(set.has(id) ? `${x.option.name}: marked as didn't happen. It can come up on another day.` : `${x.option.name} counts as done again.`);
  })); };
  bags();
  // another way of getting around: the stops are drawn again with its lines and directions, the day stays the same
  view.querySelectorAll(".modes button").forEach(b => b.addEventListener("click", () => {
    if (b.getAttribute("aria-pressed") === "true") return;
    F.tap(); store.mode[plan.id] = b.dataset.mode; persist();
    view.querySelectorAll(".modes button").forEach(y => y.setAttribute("aria-pressed", String(y === b)));
    $("route").innerHTML = shown.map(card).join(""); bags();
  }));
  view.querySelectorAll("[data-food]").forEach(b => b.addEventListener("click", () => foodOnDay(b.dataset.food, b.getAttribute("aria-pressed") !== "true")));
  $("again").addEventListener("click", () => {
    F.tap();
    // on the day itself the quiz plans only what's ahead: stops already started stay, and the day before is
    // kept to go back to, and so bookings that drop out are listed
    if (onDay()) {
      // what has started, or starts too soon to change (the planner starts nothing new in the next 20 minutes)
      const soon = Math.ceil((Planner.mins(clock(now())) + 20) / 15) * 15;
      store.retake[plan.id] = {keep: pack(r.filter(x => Planner.mins(x.option.at[x.slot]) < soon)), before: pack(r), picks: picks.slice(), auto: store.auto[plan.id] || {}, food: plan.food.slice(), time: clock(now())};
    } else { delete store.retake[plan.id]; delete store.film[plan.id]; delete store.extras[plan.id]; delete store.skipped[plan.id]; }
    picks = []; step = 0; done = null; saveMsg = ""; plan.unsaid = {};
    delete store.last[plan.id]; delete store.days[plan.id]; delete store.changes[plan.id]; delete store.auto[plan.id]; delete store.sky[plan.id]; persist();
    setWeather(plan); plan.intro = introOf(plan);
    quiz(); window.scrollTo({top: 0});
  });
  const unretake = $("unretake");
  if (unretake) unretake.addEventListener("click", () => {
    F.back(); dayBefore(rt);
    done = currentDay(); saveMsg = ""; result(); window.scrollTo({top: 0});
  });
  const undo = $("undo");
  if (undo) undo.addEventListener("click", () => {
    F.back();
    const list = store.changes[plan.id] || [], last = list.pop(); if (!list.length) delete store.changes[plan.id]; persist();
    if (last && last.food) keepFood(withMeal(last.food.meal, !last.food.on));
    done = currentDay(); saveMsg = ""; result();
  });
}

// back to the day he had before he took the quiz again
function dayBefore(rt) {
  store.days[plan.id] = rt.before; store.last[plan.id] = rt.picks; store.auto[plan.id] = plan.unsaid = rt.auto || {};
  picks = rt.picks.slice(); delete store.retake[plan.id]; keepFood(rt.food || []);
}

/* food for a meal, said or taken back on a day that's already planned. Only that meal changes (refood in planner.js),
   with an undo like any other change. The page stays where it is, and what changed is said right under the choice. */
function foodOnDay(meal, on) {
  const was = done, nm = nowMins(), soon = nm == null ? -1 : Math.ceil((nm + 20) / 15) * 15;
  const start = x => Planner.mins(x.option.at[x.slot]), key = d => d.map(x => [x.slot, x.option.id, x.option.at[x.slot]].join()).join(";");
  const cur = was.map(x => ({slot: x.slot, id: x.option.id, at: x.option.at[x.slot], reasons: x.reasons, pairWhy: x.pairWhy, done: start(x) < soon}));
  const busy = withExtras(was).filter(x => x.extra).map(x => [start(x), start(x) + (x.option.stay || 120)]);
  keepFood(withMeal(meal, on));
  const next = Planner.refood(plan, picks, cur, meal, nm, busy), changed = !!next && key(next) !== key(was);
  if (changed) {
    (store.changes[plan.id] || (store.changes[plan.id] = [])).push({day: pack(next), moods: [], time: clock(now()), at: Date.now(), food: {meal, on}});
    done = next; persist();
    record({change: `${on ? "Food" : "No more food"} ${stayAt()} for ${meal}`, off: dropped().map(o => o.name)}, "Saving the new plan...", "Saved.", "The new plan is saved on this phone.");
    F.done(); cheer();
  } else F.tap();
  const spotOf = () => { const b = view.querySelector(`[data-food="${meal}"]`); return b ? b.getBoundingClientRect().top : 0; }, y = spotOf();
  view.setAttribute("aria-live", "off");   // only the line below gets read out, not the whole day again
  result();
  window.scrollBy(0, spotOf() - y);
  const b = view.querySelector(`[data-food="${meal}"]`); if (b) b.focus({preventScroll: true});
  const text = !next ? "Nothing else fits at this time of day, so your day stays as it is." : foodSaid(meal, on, was, changed ? next : was);
  setTimeout(() => { const s = $("foodmsg"); if (s) s.textContent = text; }, 100);
  setTimeout(() => view.setAttribute("aria-live", "polite"), 900);
}
// what that did to the day, in words
function foodSaid(meal, on, was, day) {
  const parts = [], at = x => `${x.option.about ? "at about" : "at"} ${x.option.at[x.slot]}`;
  day.forEach(x => {
    const w = was.find(y => y.slot === x.slot);
    if (!w) parts.push(`${x.option.name} is in your day now, ${at(x)}.`);
    else if (w.option.id !== x.option.id) parts.push(`${x.option.name} ${at(x)}, instead of ${w.option.name}.`);
    else if (w.option.at[w.slot] !== x.option.at[x.slot]) parts.push(`${short(x.option)} moves to ${x.option.at[x.slot]}.`);
  });
  was.forEach(w => { if (!day.some(x => x.slot === w.slot)) parts.push(`${w.option.name} is off your day.`); });
  const line = on && Object.keys(foodNotes).find(k => foodNotes[k].meal === meal), stop = line && day.find(x => x.slot === line);
  if (stop) parts.push(`${foodNotes[line].t} It's on the card for ${stop.option.name}.`);
  return parts.join(" ") || (on ? "Noted. Your day already fits that." : "Noted. Nothing in your day changes.");
}

/* change of plans: how he feels now decides what happens to the stops that are still ahead */
function changeView() {
  showReplan(false);
  hero("Change of plans", "Tell Bubutchki how you feel now. He keeps what still fits and reworks the rest.");
  drawBulbs(nq()); if (cat) cat.dataset.face = "open";
  const today = plan.date === dayOf(now()), nm = Planner.mins(clock(now()));
  const rows = done.map(x => {
    const o = x.option, start = Planner.mins(o.at[x.slot]);
    return {x, past: today && start + (o.stay || 120) <= nm, booked: o.booked || null};
  });
  if (rows.every(r => r.past)) {
    view.innerHTML = `<section class="wrap"><p class="lead">Your day is over. Bubutchki hopes it was a good one.</p><div class="row"><a class="btn" href="#">Back to my day</a></div></section>`;
    return;
  }
  view.innerHTML = `<section class="wrap change">
    ${today ? `<p class="qn">It's ${clock(now())} now.</p>` : ""}
    <h2 id="ch" tabindex="-1">How do you feel now?</h2>
    <p class="hint">Pick as many as fit.</p>
    <div class="moods">${MOODS.filter(m => Planner.onDate(m, plan.date)).map(m => `<button type="button" class="chip" aria-pressed="false" data-m="${esc(m.id)}">${esc(m.t)}</button>`).join("")}</div>
    <h2>What can change?</h2>
    <p class="hint">${rows.some(r => r.booked && !r.past) ? "Booked stops stay unless you tick them." : "Untick anything you want to keep."}</p>
    <ul class="pick">${rows.map(r => {
      const o = r.x.option, t = esc(o.at[r.x.slot]);
      if (r.past) return `<li class="past"><span class="t">${t}</span><span class="n">${esc(o.name)}<small>Done</small></span></li>`;
      return `<li><label><input type="checkbox" data-slot="${esc(r.x.slot)}"${r.booked ? "" : " checked"}><span class="t">${t}</span><span class="n">${esc(o.name)}${r.booked ? `<small>${esc(r.booked.note || "Booked")}</small>` : ""}</span></label></li>`;
    }).join("")}</ul>
    <p class="status" id="cstat" role="status"></p>
    <div class="row" id="crow"><button type="button" class="btn gold" id="go">Rework my day</button><a class="btn" href="#">Keep my day</a></div>
  </section>`;
  view.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
    b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true"); F.tap();
  }));
  view.querySelectorAll(".pick input").forEach(i => i.addEventListener("change", () => F.tap()));
  $("go").addEventListener("click", async () => { await Promise.all([loadSlots(), loadWeather()]); rework(rows, today, nm, false); });
  window.scrollTo({top: 0});
  $("ch").focus({preventScroll: true});
}

function rework(rows, today, nm, fresh) {
  const say = m => { const s = $("cstat"); if (s) s.textContent = m; };
  const moods = [...view.querySelectorAll(".chip[aria-pressed=true]")].map(b => MOODS.find(m => m.id === b.dataset.m)).filter(Boolean);
  const change = [...view.querySelectorAll(".pick input:checked")].map(i => i.dataset.slot);
  if (!change.length) { F.back(); return say("Tick at least one stop that can change."); }
  const use = fresh && !moods.some(m => m.fresh) ? moods.concat(MOODS.filter(m => m.fresh).slice(0, 1)) : moods;
  const cur = rows.map(r => ({slot: r.x.slot, id: r.x.option.id, at: r.x.option.at[r.x.slot], reasons: r.x.reasons, pairWhy: r.x.pairWhy, done: r.past}));
  const next = Planner.replan(plan, picks, cur, change, use, today ? nm : null);
  if (!next || (!next.some(x => x.changed === "new") && (fresh || !use.length || use.some(m => m.fresh)))) {
    F.back(); return say("Nothing else fits at this time of day. Keep your day, or tick other stops.");
  }
  if (!next.some(x => x.changed === "new")) {
    F.back(); say("Your day already fits that, so nothing needs to change.");
    if (!$("anyway")) {
      $("go").insertAdjacentHTML("afterend", `<button type="button" class="btn" id="anyway">Show me something different anyway</button>`);
      $("anyway").addEventListener("click", () => rework(rows, today, nm, true));
    }
    return;
  }
  apply(next, use.length ? use : MOODS.filter(m => m.fresh).slice(0, 1));
}

/* the film questions: a few answers, then Bubutchki suggests a film. "Show me another" goes down his list. */
let fpicks = [], fstep = 0, franked = null, fshown = 0;
function filmView() {
  showReplan(false);
  hero("Pick the film", "A few questions, and Bubutchki finds a film for you.");
  drawBulbs(nq()); if (cat) cat.dataset.face = "open";
  const qs = FILM_QUIZ.questions, q = qs[fstep];
  view.innerHTML = `<section class="wrap quiz"><p class="qn">Film question ${fstep + 1} of ${qs.length}</p>
    <h2 id="qh" tabindex="-1">${esc(q.q)}</h2>
    <div class="ans">${q.a.map((a, i) => `<button type="button" data-i="${i}" class="${fpicks[fstep] === i ? "sel" : ""}">${esc(a.t)}</button>`).join("")}</div>
    <div class="row">${fstep ? `<button type="button" class="link" id="back">Back to the last question</button>` : `<a class="link" href="#">Back to my day</a>`}</div></section>`;
  view.querySelectorAll(".ans button").forEach(b => b.addEventListener("click", () => {
    fpicks[fstep] = +b.dataset.i; cheer(); F.answer(fstep);
    if (fstep < qs.length - 1) { fstep++; filmView(); $("qh").focus({preventScroll: true}); }
    else { franked = Planner.films(FILMS, FILM_QUIZ, fpicks); fshown = 0; filmPick(); F.done(); }
  }));
  const back = $("back"); if (back) back.addEventListener("click", () => { F.back(); fstep--; filmView(); });
}
function filmPick() {
  const r = franked[fshown % franked.length], f = r.film;
  hero("Pick the film", fshown ? "Here's another one." : "Here's Bubutchki's pick.");
  if (cat) cat.dataset.face = "happy";
  const why = r.reasons.length ? `Because you said ${said(r.reasons)}.` : "It's the next best fit.";
  view.innerHTML = `<section class="wrap">
    <div class="onnow"><p class="lab">${fshown ? "Another idea" : "Bubutchki's pick"}</p><p class="ttl" id="fh" tabindex="-1">${esc(f.title)} (${esc(String(f.year))})</p><p>${esc(f.what)}</p><p>${runs(f.mins)}</p></div>
    <p class="why">${why}</p>
    <div class="row"><button type="button" class="btn gold" id="take">That's the one</button><button type="button" class="btn" id="another">Show me another</button></div>
    <div class="row"><button type="button" class="link" id="redo">Answer again</button><a class="link" href="#">Back to my day</a></div></section>`;
  $("take").addEventListener("click", () => {
    store.film[plan.id] = {id: f.id, picks: fpicks.slice(), at: Date.now()}; persist();
    record({film: `${f.title} (${f.year})`}, "Saving the film...", "Saved.", "Saved on this phone.");
    F.done(); cheer(); location.hash = "";
  });
  $("another").addEventListener("click", () => { F.tap(); fshown++; filmPick(); });
  $("redo").addEventListener("click", () => { F.back(); fpicks = []; fstep = 0; filmView(); });
  window.scrollTo({top: 0}); $("fh").focus({preventScroll: true});
}

function apply(next, moods, extra) {
  const t = now(), list = store.changes[plan.id] || (store.changes[plan.id] = []);
  list.push({day: pack(next), moods: moods.map(m => m.t), time: clock(t), at: Date.now(), ...(extra || {})});
  done = next; persist();
  const off = dropped().map(o => o.name);
  record({change: extra && extra.search ? `Looked for ${extra.search}: ${extra.pick}` : moods.map(m => m.t).join(" "), off}, "Saving the new plan...", "Saved.", "The new plan is saved on this phone.");
  F.done(); cheer();
  if (location.hash.slice(1) === "change") location.hash = ""; else result();
  window.scrollTo({top: 0, behavior: reduce.matches ? "auto" : "smooth"});
}

async function sendDay(r) {
  const text = planText(r), btn = $("send");
  if (!claudeApi() && navigator.share) {
    try { await navigator.share({title: "My " + plan.day, text}); return; } catch (e) { if (e && e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(text); btn.textContent = "Copied. Paste it wherever you like"; return; } catch (e) {}
  $("shareBox").innerHTML = `<p class="status">Copy this and send it:</p><p class="share">${esc(text)}</p>`;
}

function setStatus(m) { saveMsg = m; const s = $("status"); if (s) s.textContent = m; }

/* keeps a finished quiz or a change in the saved list, and inside Claude in the shared list */
async function record(extra, saving, saved, local) {
  const t = now(), real = Date.now();
  const entry = {id: real + "-" + Math.random().toString(36).slice(2, 7), plan: plan.id, createdAt: real, when: stamp(t),
    picks: done.map(x => ({slot: x.slot, id: x.option.id, name: x.option.name})), ...extra};
  store.history.unshift(entry); store.history = store.history.slice(0, 30); persist();
  saveMsg = claudeApi() ? saving : local;
  if (!claudeApi()) return;
  const timer = setTimeout(() => setStatus("Couldn't save right now. Tap Copy this day to keep it."), 10000);
  const db = await getDb();
  if (!db) { clearTimeout(timer); return setStatus("Couldn't save here. Tap Copy this day to keep it."); }
  try { const {id, ...data} = entry; await db.collection("results").doc(id).set(data); clearTimeout(timer); setStatus(saved); }
  catch (e) { clearTimeout(timer); setStatus("Couldn't save. Tap Copy this day to keep it."); }
}

async function finish() {
  shownLit = 0;
  view.innerHTML = `<section class="wrap"><p class="lead" role="status">Bubutchki is planning your day...</p></section>`;
  await Promise.all([loadSlots(), loadWeather()]);
  // the questions the forecast answers get its newest answer, and don't count as something he said
  const sky = Planner.auto(plan);
  Object.keys(plan.auto).forEach(i => { if (sky[i] != null) plan.auto[i] = sky[i]; picks[i] = plan.auto[i]; });
  plan.unsaid = {...plan.auto};
  // questions he didn't get, or answers about a meal out that he now has food for, don't count
  const got = asked(plan);
  picks = plan.questions.map((q, i) => plan.auto[i] != null || (got.includes(i) && picks[i] != null && Planner.foodOk(q.a[picks[i]], plan)) ? picks[i] : null);
  const rt = onDay() && store.retake[plan.id];
  const day = Planner.best(plan, picks, onDay() ? {now: Planner.mins(clock(now())), keep: rt ? rt.keep : []} : {});
  if (!day.length || (rt && day.every(x => rt.keep.some(k => k.id === x.option.id)))) {
    // nothing new fits at this time of day: keep the day he had
    if (rt) { dayBefore(rt); done = currentDay(); saveMsg = "Nothing new fits at this time of day, so your day stays as it was."; result(); return; }
    view.innerHTML = `<section class="wrap"><p class="lead">Nothing fits at this time of day any more. Bubutchki hopes it was a good one.</p></section>`;
    return;
  }
  done = day;
  store.last[plan.id] = picks.slice(); store.days[plan.id] = pack(done); delete store.changes[plan.id]; store.auto[plan.id] = plan.unsaid; persist();
  record({answers: (plan.food.length ? [{q: `Food ${stayAt()}:`, a: joined(plan.food)}] : [])
      .concat(picks.map((ai, qi) => ai == null ? null : {q: plan.unsaid[qi] != null ? "From the forecast:" : plan.questions[qi].q, a: Planner.say(plan.questions[qi].a[ai], plan)}).filter(Boolean))},
    "Saving your day...", "Saved.", "Your day is saved on this phone.");
  result(); F.done(); window.scrollTo({top: 0, behavior: reduce.matches ? "auto" : "smooth"});
}

function listHTML(items) {
  return items.map(v => { const pl = planFor(v.plan), lab = s => ((pl && pl.slots.find(x => x.id === s)) || {}).label || s;
    return `<li><h3>${esc(v.when)}${v.change ? ` <span class="badge">Change of plans</span>` : ""}${v.film ? ` <span class="badge">Film</span>` : ""}</h3>
    ${pl ? `<p class="said">For ${esc(pl.day)} in ${esc(cityName(pl))}</p>` : ""}
    ${v.film ? `<p class="said">${esc(v.film)}</p>` : ""}
    ${v.change ? `<p class="said">${esc(v.change)}</p>` : ""}
    ${(v.picks || []).map(p => `<div><b>${esc(lab(p.slot))}:</b> ${esc(p.name)}</div>`).join("")}
    ${(v.off || []).map(n => `<div><b>Off the plan:</b> ${esc(n)}</div>`).join("")}
    ${(v.answers || []).length ? `<details><summary>The answers</summary>${v.answers.map(a => `<div>${esc(a.q)} <b>${esc(a.a)}</b></div>`).join("")}</details>` : ""}
    <button type="button" class="link" data-del="${esc(v.id)}">Remove</button></li>`; }).join("");
}
function bindRemove(list, remove) {
  list.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", async () => {
    F.tap();
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Tap again to remove"; return; }
    try { await remove(b.dataset.del); } catch (e) { b.textContent = "Couldn't remove"; }
  }));
}

async function saved() {
  showReplan(false);
  hero("Saved answers", "Every finished quiz and change of plans, newest first."); drawBulbs(plan ? nq() : 0);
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

function restore() {
  const last = store.last[plan.id];
  // answers saved before a question was added at the end still count; the new question just has no answer, and neither
  // has one he didn't get (null)
  if (Array.isArray(last) && last.some(a => a != null) && last.length <= plan.questions.length && last.every((a, i) => a == null || plan.questions[i].a[a])) {
    picks = last.slice(); plan.unsaid = store.auto[plan.id] || {};
    const sky = Planner.auto(plan); Object.keys(plan.unsaid).forEach(i => { if (sky[i] != null) picks[i] = sky[i]; });
    done = currentDay();
    saveMsg = claudeApi() ? "You already did the quiz. Start over to take it again." : "Saved on this phone.";
  }
}

/* the cinnamon roll gets eaten through the day. From the morning on, bites appear in it, and crumbs gather
   around Bubutchki; by the evening there's much less left, but he never finishes it. It goes by the clock
   (and by ?now= when testing). Each bite is a round cut with tooth marks along its edge, an outline where it
   was cut and a strip of soft dough inside it. */
// bitten from the right, a column of bites at a time, so by the evening about half is left
const BITES = [[334, 152, 9], [332, 139, 8.5], [331, 169, 10], [325, 149, 9.5], [324, 136, 9], [323, 169, 10.5],
  [316, 152, 9.5], [315, 138, 9], [315, 170, 10.5], [308, 148, 9.5], [306, 135, 9], [307, 169, 10.5]];
const CRUMBS = 30, SVGNS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs, parent) => { const e = document.createElementNS(SVGNS, tag); Object.keys(attrs).forEach(k => e.setAttribute(k, attrs[k])); if (parent) parent.appendChild(e); return e; };
// a bite, as circles: the bite itself and three tooth marks along its inner edge
function biteParts([cx, cy, r]) {
  const a0 = Math.atan2(155 - cy, 300 - cx);
  return [[cx, cy, r]].concat([-0.75, 0, 0.75].map(a => [cx + Math.cos(a0 + a) * r * .84, cy + Math.sin(a0 + a) * r * .84, r * .34]));
}
// crumbs: always the same places, so new ones join the ones already there
const CRUMB_SPOTS = (() => {
  let seed = 20261220; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const areas = [[112, 246, 189, 196], [104, 126, 181, 190], [236, 258, 182, 192], [128, 148, 170, 177], [212, 232, 170, 177], [246, 266, 186, 193]];
  const weight = [10, 4, 5, 3, 3, 5];
  return Array.from({length: CRUMBS}, () => {
    let w = rnd() * weight.reduce((x, y) => x + y), i = 0;
    while (w > weight[i]) w -= weight[i++];
    const [x0, x1, y0, y1] = areas[i], x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0), r = .9 + rnd() * 1.3, k = 5 + Math.floor(rnd() * 2);
    const pts = Array.from({length: k}, (_, j) => { const t = j / k * Math.PI * 2 + rnd() * .5, d = r * (.7 + rnd() * .5); return (x + Math.cos(t) * d).toFixed(2) + " " + (y + Math.sin(t) * d * .8).toFixed(2); });
    return {d: "M" + pts.join(" L") + " Z", fill: ["#c07230", "#eeb26a", "#d98c48", "#f6d39c"][Math.floor(rnd() * 4)]};
  });
})();
let roll = null;
function nibble() {
  const bun = $("bun"), scene = document.querySelector(".scene");
  if (!bun || !scene || !window.Planner) return;
  if (!roll) {
    const defs = svgEl("defs", {}, null); scene.insertBefore(defs, scene.firstChild);
    const mask = svgEl("mask", {id: "bites", maskUnits: "userSpaceOnUse", x: 230, y: 100, width: 130, height: 100}, defs);
    svgEl("rect", {x: 230, y: 100, width: 130, height: 100, fill: "#fff"}, mask);
    const holes = svgEl("g", {fill: "#000"}, mask);
    // the roll's own shape, so the cut edges are only drawn on the roll
    const clip = svgEl("clipPath", {id: "rollshape"}, defs);
    svgEl("ellipse", {cx: 300, cy: 150, rx: 31, ry: 17.5}, clip);
    svgEl("path", {d: "M269 151 C268 160 270 167 276 171 C286 177 314 177 324 171 C330 167 332 160 331 151 Z"}, clip);
    const eaten = svgEl("g", {mask: "url(#bites)"}, null);
    [...bun.children].slice(2).forEach(c => eaten.appendChild(c));   // the plate stays whole
    bun.appendChild(eaten);
    const edges = svgEl("g", {"clip-path": "url(#rollshape)", mask: "url(#bites)", fill: "none"}, bun);
    const crumbs = svgEl("g", {class: "crumbs", stroke: "#4A2B26", "stroke-width": ".55", "stroke-linejoin": "round"}, null);
    scene.insertBefore(crumbs, $("cat"));
    roll = {holes, edges, crumbs, bites: -1, crumbsShown: -1};
  }
  const m = Planner.mins(clock(now())), p = Math.max(0, Math.min(1, (m - 8 * 60) / (14 * 60)));
  const bites = Math.round(p * BITES.length), crumbs = Math.round(p * CRUMBS);
  if (bites !== roll.bites) {
    roll.bites = bites; roll.holes.textContent = ""; roll.edges.textContent = "";
    const parts = BITES.slice(0, bites).flatMap(biteParts);
    parts.forEach(([x, y, r]) => svgEl("circle", {cx: x, cy: y, r: r.toFixed(2)}, roll.holes));
    // soft dough first, then the outline on the cut edge; the inside half of each is masked away with the bite
    [["#f6d39c", 11], ["#4A2B26", 6]].forEach(([col, w]) => parts.forEach(([x, y, r]) => svgEl("circle", {cx: x, cy: y, r: r.toFixed(2), stroke: col, "stroke-width": w}, roll.edges)));
  }
  if (crumbs !== roll.crumbsShown) {
    roll.crumbsShown = crumbs; roll.crumbs.textContent = "";
    CRUMB_SPOTS.slice(0, crumbs).forEach(c => svgEl("path", {d: c.d, fill: c.fill}, roll.crumbs));
  }
}
nibble(); setInterval(nibble, 60 * 1000);

/* getting the app on his phone. Android offers its own install button; on an iPhone it goes through Safari's
   Share menu. Inside Claude it can't be installed, so the button opens the Day Planner's own page. */
const SITE = "https://louenahasani.github.io/bubutchki-plans/";
let installPrompt = null;
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(navigator.userAgent);
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installPrompt = e; if (location.hash === "#install") installView(); });
addEventListener("appinstalled", () => { installPrompt = null; getApp(); if (location.hash === "#install") installView(); });
// the "Get the app" button under the title, until it runs as an app
function getApp() {
  let row = $("getappRow");
  if (!row) {
    const ht = document.querySelector(".htext"); if (!ht) return;
    ht.insertAdjacentHTML("beforeend", `<p class="getapp" id="getappRow"><a class="btn gold" id="getapp" href="#install">Get the app</a></p>`);
    row = $("getappRow");
    if (claudeApi()) { const a = $("getapp"); a.href = SITE + "#install"; a.target = "_blank"; a.rel = "noopener"; }
  }
  row.hidden = standalone() || location.hash === "#install";
}
function installView() {
  showReplan(false); getApp();
  hero("Get the app", "Put Bubutchki's Day Planner on your home screen. It opens like an app and keeps working without internet.");
  drawBulbs(plan && done ? nq() : step); if (cat) cat.dataset.face = "happy";
  const ios = `<section class="${isIOS ? "mine" : ""}"><h3>On iPhone or iPad</h3><ol>
      <li>Open this page in Safari.</li>
      <li>Tap the Share button, the square with an arrow pointing up. If you only see three dots, tap them first.</li>
      <li>Tap <b>Add to Home Screen</b>. You may have to scroll down or tap <b>More</b> to find it.</li>
      <li>Tap <b>Add</b>. Bubutchki appears on your home screen.</li></ol>
      <p>The app on an iPhone doesn't see answers given in Safari, so take the quiz in the app.</p></section>`;
  const and = `<section class="${isAndroid ? "mine" : ""}"><h3>On Android</h3>${installPrompt
    ? `<p>Tap the button and confirm.</p><button type="button" class="btn gold" id="doinstall">Install the app</button>`
    : `<ol><li>Open this page in Chrome.</li><li>Tap the menu, the three dots at the top right.</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li><li>Confirm. Bubutchki appears on your home screen.</li></ol>`}</section>`;
  view.innerHTML = `<section class="wrap">
    ${standalone() ? `<div class="note"><p><b>You're already in the app.</b></p></div>` : ""}
    ${claudeApi() && !standalone() ? `<div class="note"><p>It can't be installed from inside Claude. <a href="${SITE}#install" target="_blank" rel="noopener">Open the Day Planner's own page</a> on the phone and follow the steps there.</p></div>` : ""}
    <div class="how">${isAndroid ? and + ios : ios + and}</div>
    <div class="row"><a class="btn" href="#">${!plan ? "Back to the calendar" : done ? "Back to your day" : "Back to the quiz"}</a></div></section>`;
  const b = $("doinstall");
  if (b) b.addEventListener("click", () => { F.tap(); const pr = installPrompt; pr.prompt(); pr.userChoice.finally(() => { installPrompt = null; installView(); }); });
}

/* #where: the calendar. Pick the city, then a day: today, tomorrow or any day in the month. A day that's already
   planned opens its plan. Every date has one plan, so a date planned in the other city asks first. */
let calCity = "", calMonth = "";
const monthOf = d => d.slice(0, 7);
const DAYCOLS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const canPlan = (c, d) => d >= dayOf(now()) && !!Planner.day(CITIES, c, d);
// the days a city can be planned: from today to a year ahead, or its own dates (Aosta)
function cityRange(c) {
  const today = dayOf(now()), C = CITIES[c];
  if (!C.dates) return [today, addDays(today, 365)];
  const a = C.dates.map(r => r[0]).sort()[0], b = C.dates.map(r => r[1]).sort().pop();
  return [a < today ? today : a, b];
}
// the stops of a planned day, short, for the list under the calendar
function stopsOf(id) {
  const x = parseId(id), ch = (store.changes[id] || []).slice(-1)[0], list = (ch && ch.day) || store.days[id] || [];
  const all = (CITIES[x.city].places || []).concat(window.EXTRAS || []);
  const skipped = store.skipped[id] || [], names = list.filter(Boolean).map(e => [all.find(o => o.id === e.id), skipped.includes(e.id)]).filter(([o]) => o);
  const did = names.filter(([, s]) => !s).map(([o]) => short(o)), not = names.filter(([, s]) => s).map(([o]) => short(o));
  return [did.join(", "), not.length ? `Didn't happen: ${not.join(", ")}` : ""].filter(Boolean).join(". ");
}
function forget(id) {
  ["last", "days", "changes", "film", "bag", "retake", "mode", "extras", "skipped", "auto", "sky", "food"].forEach(k => delete store[k][id]); persist();
  if (plan && plan.id === id) { plan = null; done = null; picks = []; step = 0; }
}
const ARROW = d => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
function calendarView() {
  showReplan(false); getApp();
  hero("Plan a day", "Pick where and when. Bubutchki asks a few questions and plans the day from your answers.");
  drawBulbs(0); if (cat) cat.dataset.face = "open";
  const today = dayOf(now()), cities = Object.keys(CITIES);
  if (!CITIES[calCity]) calCity = (plan && plan.city) || cities.find(c => CITIES[c].dates && canPlan(c, today)) || (CITIES[store.city] ? store.city : cities[0]);
  const C = CITIES[calCity], [first, last] = cityRange(calCity), any = first <= last;
  if (!calMonth || !any || calMonth < monthOf(first) || calMonth > monthOf(last))
    calMonth = any ? monthOf(plan && plan.city === calCity && plan.date >= first && plan.date <= last ? plan.date : first) : monthOf(today);
  const [y, m] = calMonth.split("-").map(Number), startCol = (new Date(y, m - 1, 1).getDay() + 6) % 7, len = new Date(y, m, 0).getDate();
  const cells = Array(startCol).fill(null).concat(Array.from({length: len}, (_, i) => `${calMonth}-${pad(i + 1)}`));
  while (cells.length % 7) cells.push(null);
  const cell = d => {
    if (!d) return `<td></td>`;
    const id = plannedOn(d), mine = id && parseId(id).city === calCity, other = id && !mine, ok = canPlan(calCity, d) || !!id;
    const label = `${dayName(d)}${d === today ? ", today" : ""}${mine ? ", planned" : other ? `, planned in ${CITIES[parseId(id).city].name}` : ""}`;
    return `<td><button type="button" class="dbtn${d === today ? " today" : ""}${mine ? " mine" : ""}${other ? " other" : ""}" data-date="${d}" aria-label="${esc(label)}"${ok ? "" : " disabled"}><span aria-hidden="true">${Number(d.slice(8))}</span></button></td>`;
  };
  const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(`<tr>${cells.slice(i, i + 7).map(cell).join("")}</tr>`);
  const here = d => { const id = plannedOn(d); return id && parseId(id).city === calCity; };
  const quick = [[today, "Today"], [addDays(today, 1), "Tomorrow"]].filter(([d]) => canPlan(calCity, d) || here(d));
  const upcoming = plannedIds().filter(id => parseId(id).date >= today);
  view.innerHTML = `<section class="wrap calview">
    <p class="modehead" id="cityhead">Where?</p>
    <div class="modes two cities" role="group" aria-labelledby="cityhead">${cities.map(c => `<button type="button" aria-pressed="${c === calCity}" data-city="${esc(c)}"><span>${esc(CITIES[c].name)}</span></button>`).join("")}</div>
    <p class="modehead">When?</p>
    ${any ? `${quick.length ? `<div class="row quick">${quick.map(([d, t]) => `<button type="button" class="btn gold" data-date="${d}">${t}${here(d) ? `, planned` : plannedOn(d) ? `, planned in ${esc(CITIES[parseId(plannedOn(d)).city].name)}` : ""}</button>`).join("")}</div>` : ""}
    <div class="monthbar"><button type="button" class="mbtn" id="prevm" aria-label="Earlier month"${calMonth <= monthOf(first) ? " disabled" : ""}>${ARROW("M15 5l-7 7 7 7")}</button>
      <h2 id="mlab" aria-live="polite">${MONTHS[m - 1]} ${y}</h2>
      <button type="button" class="mbtn" id="nextm" aria-label="Later month"${calMonth >= monthOf(last) ? " disabled" : ""}>${ARROW("M9 5l7 7-7 7")}</button></div>
    <table class="cal" aria-labelledby="mlab"><thead><tr>${DAYCOLS.map(x => `<th scope="col" abbr="${x}">${x.slice(0, 2)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>
    <p class="calkey"><span class="key mine"></span> Planned here <span class="key other"></span> Planned in the other city</p>`
    : `<p class="lead">${esc(C.name)} can't be planned any more: those days are over.</p>`}
    <div id="calmsg"></div>
    <h2 class="cityhead">Planned days</h2>
    ${upcoming.length ? `<ul class="days">${upcoming.map(id => { const x = parseId(id); return `<li><a class="dayrow" href="#${esc(id)}"><span class="dname">${esc(dayName(x.date))}</span><span class="dsub">${esc(CITIES[x.city].name)}: ${esc(stopsOf(id))}</span>${x.date === today ? `<span class="dtags"><span class="badge">Today</span></span>` : ""}</a></li>`; }).join("")}</ul>`
      : `<p class="lead">Nothing planned yet.</p>`}
    <h2 class="cityhead">What does it say?</h2>
    <p class="lead">Point the camera at a menu, a sign or a notice in Italian, French or German, and it's in English.</p>
    <div class="row"><a class="btn" href="#translate">Translate something</a></div>
  </section>`;
  view.querySelectorAll("[data-city]").forEach(btn => btn.addEventListener("click", () => {
    if (btn.dataset.city === calCity) return;
    F.tap(); calCity = btn.dataset.city; calMonth = ""; store.city = calCity; persist(); calendarView();
    const f = view.querySelector(`[data-city="${calCity}"]`); if (f) f.focus();
  }));
  const month = n => { F.tap(); const t = new Date(y, m - 1 + n, 1); calMonth = `${t.getFullYear()}-${pad(t.getMonth() + 1)}`; calendarView(); const b = $(n < 0 ? "prevm" : "nextm"); if (b && !b.disabled) b.focus(); else { const l = $("mlab"); l.setAttribute("tabindex", "-1"); l.focus(); } };
  if ($("prevm")) $("prevm").addEventListener("click", () => month(-1));
  if ($("nextm")) $("nextm").addEventListener("click", () => month(1));
  view.querySelectorAll("[data-date]").forEach(btn => btn.addEventListener("click", () => { F.tap(); goDate(btn.dataset.date); }));
}
// a date in the calendar: its plan if it has one here, the quiz if it has none, a question if it's planned in the other city
function goDate(d) {
  const id = plannedOn(d), want = calCity + "-" + d;
  if (!id || id === want) { location.hash = want; return; }
  const box = $("calmsg"), other = CITIES[parseId(id).city].name;
  box.innerHTML = `<div class="note" tabindex="-1" id="calnote"><p><b>${esc(dayName(d))}</b> is already planned in ${esc(other)}: ${esc(stopsOf(id))}. Every day has one plan.</p>
    <div class="row"><a class="btn gold" href="#${esc(id)}">Open that plan</a>${canPlan(calCity, d) ? `<button type="button" class="btn" id="replace">Plan it in ${esc(CITIES[calCity].name)} instead</button>` : ""}</div></div>`;
  const r = $("replace"); if (r) r.addEventListener("click", () => { F.tap(); forget(id); location.hash = want; });
  const n = $("calnote"); n.scrollIntoView({behavior: reduce.matches ? "auto" : "smooth", block: "center"}); n.focus({preventScroll: true});
}

/* the translator, in translate.js: it gets the few things it needs from here */
function translateView() {
  if (unsub) { unsub(); unsub = null; }
  showReplan(false); if (cat) cat.dataset.face = "open";
  const today = dayOf(now()), at = Object.keys(CITIES).find(c => (CITIES[c].dates || []).length && Planner.during(today, CITIES[c].dates)) || "munich";
  Translate.show({view, esc, hero, F, reduce: reduce.matches, tongue: CITIES[at].tongue || "", where: at === "munich" ? "Munich" : `${CITIES[at].name}, Italy`, claude: claudeApi(), site: SITE,
    back: !plan ? "Back to the calendar" : done ? "Back to your day" : "Back to the quiz"});
  window.scrollTo({top: 0}); $("hTitle").focus({preventScroll: true});
}

function route() {
  const h = location.hash.slice(1);
  getApp();
  if (h === "translate" && window.Translate) return translateView();
  if (window.Translate) Translate.hide();
  if (h === "install") return installView();
  if (h === "results") return saved();
  if (unsub) { unsub(); unsub = null; }
  if (h === "where" || h === "calendar") return calendarView();
  const p = planFor(h);
  if (p && (!plan || p.id !== plan.id)) { plan = withUsed(p); picks = []; step = 0; done = null; saveMsg = ""; shownLit = null; calCity = p.city; calMonth = ""; }
  if (!plan) return calendarView();
  if (!done) restore();
  if (h === "change" && done) return changeView();
  if (h === "film" && done && FILM_QUIZ && FILMS.length) { fpicks = []; fstep = 0; return filmView(); }
  done ? result() : quiz();
}

/* now and then Bubutchki kneads his cushion with his eyes shut, like cats do. Not for people who turned off
   motion on their device. */
const sceneEl = document.querySelector(".scene");
function kneadLater() { clearTimeout(kneadLater.t); kneadLater.t = setTimeout(knead, 9000 + Math.random() * 14000); }
function knead() {
  if (!cat || !sceneEl || document.hidden || reduce.matches || sceneEl.classList.contains("kneading")) return kneadLater();
  const face = cat.dataset.face;
  sceneEl.classList.add("kneading"); cat.dataset.face = "happy";
  setTimeout(() => {
    sceneEl.classList.remove("kneading");
    if (face === "open" && !done && cat.dataset.face === "happy") cat.dataset.face = "open";
    kneadLater();
  }, 2300);
}
kneadLater();

/* pet Bubutchki: he jumps and purrs */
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
/* the signpost opens the change of plans */
if (replanBtn) replanBtn.addEventListener("click", () => { F.tap(); location.hash = "change"; });

/* a new forecast while the app is open: the quiz (before the first answer) or the day is drawn again, but only if
   the forecast changes something on it */
const wxState = () => plan ? JSON.stringify([forecastLine(plan), Planner.prepare(plan).weathered, done ? done.map(x => Planner.check(plan, x.option.id, x.option.at[x.slot], x.slot)) : Planner.auto(plan)]) : "";
async function newWeather() {
  const was = wxState();
  if (!(await loadWeather()) || !plan) return;
  // nothing changed for this day: only the time of the check is new
  if (wxState() === was) { const s = view.querySelector(".wxnote .src"); if (s) s.innerHTML = weatherFrom(); return; }
  const h = location.hash.slice(1);
  if (h && !parseId(h)) return;
  if (done) return result();
  if (step || asked(plan).some(i => picks[i] != null)) return;
  picks = []; plan = withUsed(planFor(plan.id)); quiz();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) newWeather(); });

window.addEventListener("hashchange", route);
route();
loadSlots(); newWeather();

/* works offline once installed, on a normal website only */
if (!claudeApi() && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();

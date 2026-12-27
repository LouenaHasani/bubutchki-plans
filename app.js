/* Bubutchki's Day Planner. Content is in plans.js, scoring in planner.js, the forecast in weather.js, sound in feel.js,
   the languages in lang.js, and things to do on the way (a pharmacy, a supermarket) in needs.js and errands.js.
   Every text goes through T, H or tx from lang.js, so it can be in another language. */
LANG.start(() => {
const $ = id => document.getElementById(id);
const {T, H, tx, esc, cap} = LANG;
const pad = n => String(n).padStart(2, "0");
const MOODS = window.MOODS || [];
const KEY = "bubutchki-day-planner-v1", APP = "Bubutchki's Day Planner";
const view = $("view"), cat = $("cat"), heroBand = document.querySelector(".hero"), replanBtn = $("replan");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const F = window.Feel || {answer() {}, back() {}, tap() {}, done() {}, pet() {}, set() {}, on: false};

/* text size: normal text, or larger text from the switch in the menu, which the phone remembers. Larger text makes the
   body text a quarter bigger and the headings a little bigger (--fs and --hs in styles.css). The texts don't follow the
   text size set on the phone: that made everything too big to use. Pinch zoom still works for more. */
const TEXT_KEY = "bubutchki-day-planner-text";
let bigText = false;
try { bigText = localStorage.getItem(TEXT_KEY) === "large"; } catch (e) {}
const showText = () => { document.documentElement.dataset.text = bigText ? "large" : "normal"; };
showText();
const smooth = () => reduce.matches ? "auto" : "smooth";

/* the clock. To try a change of plans at another time, add ?now=2026-12-20T15:30 to the address. */
const NOW = (() => { const m = /[?&]now=([^&#]+)/.exec(location.search); const d = m ? new Date(decodeURIComponent(m[1])) : null; return d && !isNaN(d) ? d : null; })();
const now = () => NOW || new Date();
const dayOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clock = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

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
   food: the meals they have food for where they're staying, per day.
   trip: the answers from the very beginning: how many people, the money, a car (TRIP in plans.js).
   needs: what they need to do, per day: [{kind, place, at, by, mins, after, off}], place as errands.js found it. */
const PER_DAY = ["last", "days", "changes", "film", "bag", "retake", "mode", "extras", "skipped", "auto", "sky", "food", "needs"];
let store = {history: [], city: "", trip: null};
PER_DAY.forEach(k => { store[k] = {}; });
try {
  const s = JSON.parse(localStorage.getItem(KEY) || "null");
  if (s && typeof s === "object") {
    PER_DAY.forEach(k => { if (s[k] && typeof s[k] === "object") store[k] = s[k]; });
    store.history = Array.isArray(s.history) ? s.history : []; store.city = s.city || ""; store.trip = s.trip || null;
  }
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

/* what a screen reader says when something changes without a new page: the line outside the page (#tell). Pages say what
   they are by themselves: a new page moves the focus to its title. */
function tell(text) { const s = $("tell"); if (!s) return; s.textContent = ""; clearTimeout(tell.t); tell.t = setTimeout(() => { s.textContent = text; }, 120); }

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
const cityNamed = c => T((CITIES[c] || {}).name || "");
const cityName = p => cityNamed(cityOf(p));
const lib = () => (plan && plan.options) || window.PLACES || [];
const pairsOf = () => (plan && plan.pairs) || window.PAIRS || [];
const extrasNow = () => (window.EXTRAS || []).filter(x => (x.city || "munich") === cityOf(plan));
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const num = n => NUM[n] ? T(NUM[n]) : String(n);
const dateOf = d => new Date(d + "T12:00:00");
const addDays = (d, n) => { const t = dateOf(d); t.setDate(t.getDate() + n); return dayOf(t); };
// "Sunday, 20 December", with the year if it isn't this year
const dayName = d => LANG.day(dateOf(d), d.slice(0, 4) !== dayOf(now()).slice(0, 4));
const parseId = id => { const m = /^([a-z]+)-(\d{4}-\d{2}-\d{2})$/.exec(newId(id || "")); return m && CITIES[m[1]] ? {city: m[1], date: m[2]} : null; };
/* the forecast (weather.js) decides which places and answers come up. For a later day it also answers the question
   about the sky. On the day itself he gets asked, and what he sees outside beats the forecast. */
const skySaid = p => { const s = store.sky[p.id]; return s && s.on === p.date && p.date === dayOf(now()) ? s.sky : ""; };
function setWeather(p) {
  p.past = p.date < dayOf(now()); p.sky = skySaid(p); p.auto = p.date > dayOf(now()) ? Planner.auto(p) : {};
  p.at = p.date === dayOf(now()) ? Planner.mins(clock(now())) : null;   // the time, on the day itself: the day starts from then
  return p;
}
// the time again, whenever something gets planned: the app may have been open for hours. And the parts of the day that
// have already started, of the planned day or of the one before the quiz was taken again
function tick() {
  if (!plan) return;
  const nm = plan.at = nowMins(), rt = nm != null && store.retake[plan.id];
  const on = nm == null ? [] : done ? done.map(x => ({slot: x.slot, id: x.option.id, at: x.option.at[x.slot]})).filter(x => Planner.mins(x.at) <= nm) : rt ? rt.keep : [];
  plan.kept = on.map(x => x.slot); plan.busy = Planner.busy(plan, on);
}
// the title before the quiz. On the day itself it depends on what's left of it
const startsAt = p => p.at == null ? 0 : Planner.floor(p, p.at), evening = p => startsAt(p) >= 17 * 60;
function titleOf(p) {
  const today = dayOf(now());
  return p.date === today ? T(evening(p) ? "How should this evening go?" : startsAt(p) >= 11 * 60 ? "How should the rest of today go?" : "How should today go?")
    : p.date === addDays(today, 1) ? T("How should tomorrow go?") : T("How should {weekday} go?", {weekday: LANG.weekday(dateOf(p.date))});
}
// "It's 13:10, so this plans the day from about 13:30 on." Not in the morning, when all of it is still ahead
const fromLine = p => p.at == null || p.at < 9 * 60 + 30 ? "" : T(evening(p) ? "It's {time}, so this plans the evening from about {from} on." : "It's {time}, so this plans the day from about {from} on.", {time: clock(now()), from: Planner.hhmm(startsAt(p))});
// the questions he gets, as numbers in the plan's list
const asked = p => Planner.asks(p);
const skyText = w => { const s = Planner.sky(w);
  return T(s === "clear" ? (w.sun >= .75 ? "sunny" : "mostly sunny") : s === "cloud" ? (w.sun >= .25 ? "some sun" : "cloudy")
    : s === "snow" ? (w.rain >= 1 ? "snow and rain" : w.snow >= 10 ? "heavy snow" : "snow") : w.rain >= 10 ? "heavy rain" : w.snow >= 1 ? "rain and snow" : "rain"); };
// "Aosta: sunny, up to 13°. Courmayeur: sunny, up to 10°."
const forecastLine = p => p.past ? "" : (p.show || []).map(id => [p.spots[id].name, Planner.wx(id, p.date)]).filter(([, w]) => w)
  .map(([n, w]) => T("{place}: {sky}, up to {t}.", {place: T(n), sky: skyText(w), t: Planner.deg(w.hi)})).join(" ");
// the line under the title before the quiz: what's special about that day, and the forecast. In the evening both are over
function introOf(p) {
  if (evening(p)) return "";
  const sky = forecastLine(p);
  return [p.about ? T(p.about) : "", sky ? T("The forecast for {sky}", {sky}) : ""].filter(Boolean).join(" ") || T("A few questions, and your answers pick the day.");
}
// a day to plan: the city's quiz on that date, with a title and an intro
function planFor(id) {
  const x = parseId(id), p = x && Planner.day(CITIES, x.city, x.date);
  if (!p) return null;
  p.food = store.food[p.id] || [];
  p.trip = store.trip;
  setWeather(p);
  p.day = dayName(p.date);
  p.title = titleOf(p);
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
let plan = withUsed(planFor(plannedOn(dayOf(now())))), picks = [], step = -1, done = null, saveMsg = "", unsub = null;
/* the line on top of the quiz and the day: which day and where, with a way to pick another */
const dayLine = () => `<p class="dayline">${H("{day} in {city}.", {day: esc(cap(plan.day)), city: esc(cityName(plan))})} <a href="#where">${H("Pick another day")}</a></p>`;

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
   when the day is ready. In the evening there are only a few questions, but on every other page the string stays full. */
function drawBulbs(lit) {
  const n = !plan ? 8 : done ? Math.max(8, nq()) : nq() || 8, gap = 312 / Math.max(1, n - 1), k = Math.min(1, gap / 32), f = v => (v * k).toFixed(2);
  if (done && lit) lit = n;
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
/* the title of a page and the line under it, in the green band. small: without the picture, for pages where the space
   is for something else. The title of the browser tab follows. */
function hero(title, lede, small) {
  $("hTitle").textContent = title; $("hLede").textContent = lede || ""; $("hLede").hidden = !lede;
  document.title = title === APP ? APP : `${title} · ${APP}`;
  if (heroBand) heroBand.classList.toggle("small", !!small);
}
/* a new page: a screen reader starts at its title, and everybody at the top. Not on the very first one, that's where
   it starts anyway. */
let arrived = false;
function arrive(el) {
  window.scrollTo({top: 0});
  if (arrived) { const t = el || $("hTitle"); if (t) t.focus({preventScroll: true}); }
  arrived = true;
}
/* the signpost at the top only shows when there is a day to change */
function showReplan(on) { if (replanBtn) replanBtn.hidden = !on; if (heroBand) heroBand.classList.toggle("can-replan", !!on); }
const SIGN = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5v2.5M12 10.5v3M12 18.5v3"/><path d="M5 5h11.5l3 2.75-3 2.75H5z"/><path d="M19 13.5H7.5l-3 2.5 3 2.5H19z"/></svg>`;
// words only a screen reader gets, for buttons and links that look the same on every card
const only = html => `<span class="sr"> ${html}</span>`, about = html => `<span class="sr">: ${html}</span>`;

/* food where they're staying: for which meals they have food. They say it for each day on its own, so it starts empty
   and nothing is assumed. The choice comes before the first question, and on a planned day it's under "Adjust".
   With food for a meal, the planner keeps cafés and restaurants out of it and plans it at home (food in planner.js). */
const MEALS = {breakfast: "Breakfast", brunch: "Brunch", lunch: "Lunch", dinner: "Dinner"};
const mealsSaid = list => LANG.list(list.map(m => T(m)));
const stayAt = () => T(plan.where || "at home");
const nowMins = () => onDay() ? Planner.mins(clock(now())) : null;
function foodBox() {
  const list = plan.past ? [] : Planner.meals(plan, nowMins());
  if (!list.length) return "";
  return `<section class="part foodbox"><h2 class="cityhead" id="foodhead">${H("Got food {where}?", {where: esc(stayAt())})}</h2>
    <div class="moods" role="group" aria-labelledby="foodhead">${list.map(m => `<button type="button" class="chip tick" data-food="${esc(m)}" aria-pressed="${Planner.has(plan, m)}">${tx(MEALS[m] || m)}</button>`).join("")}</div>
    <p class="status" id="foodmsg"></p></section>`;
}
function keepFood(list) {
  plan.food = Planner.meals(plan).filter(m => list.includes(m));
  if (plan.food.length) store.food[plan.id] = plan.food; else delete store.food[plan.id];
  persist();
}
const withMeal = (meal, on) => on ? plan.food.concat(meal) : plan.food.filter(m => m !== meal);

/* before the first question: what they already know about the day, the food they have and what they need to get done */
const retaking = () => onDay() && store.retake[plan.id];
function startView() {
  showReplan(false); step = -1; tick(); plan.title = titleOf(plan);
  const rt = retaking();
  if (plan.at != null && !Planner.left(plan)) return rt ? stays(rt) : lateView();
  hero(plan.title, rt ? T(rt.keep.length ? "What has already started stays. The rest of the day gets planned again from now." : "The day gets planned again from now.") : [plan.intro, fromLine(plan)].filter(Boolean).join(" "));
  drawBulbs(0); if (cat) cat.dataset.face = "open";
  Object.assign(picks, plan.auto);
  view.innerHTML = `<div class="wrap start">${dayLine()}${foodBox()}${needBox()}
    <div class="row first"><button type="button" class="btn gold big" id="begin"></button></div>
    ${tripLine()}${startsAt(plan) > 15 * 60 + 30 ? "" : leftOut()}</div>`;
  // late in the evening there may be only one left, or none
  const count = () => { const n = asked(plan).length; $("begin").textContent = n > 1 ? T("Start the {n} questions", {n}) : T(n ? "Start with one question" : "Plan it"); };
  count();
  view.querySelectorAll("[data-food]").forEach(b => b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    F.tap(); b.setAttribute("aria-pressed", String(on)); keepFood(withMeal(b.dataset.food, on));
    // some questions are about meals out, so their number can change
    drawBulbs(0); count();
  }));
  view.querySelectorAll("[data-need]").forEach(b => b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    F.tap(); b.setAttribute("aria-pressed", String(on)); wantNeed(b.dataset.need, on);
  }));
  $("begin").addEventListener("click", () => { F.tap(); if (!asked(plan).length) return finish(); step = 0; quiz(); arrive($("qh")); });
}

// late in the evening nothing new starts any more: tomorrow instead
function lateView() {
  const d = addDays(plan.date, 1), ok = canPlan(plan.city, d), there = plannedOn(d);
  hero(T("Today is nearly over"), T("It's {time}, so nothing new starts today.", {time: clock(now())}) + (ok || there ? " " + T("How about tomorrow?") : ""));
  drawBulbs(0); if (cat) cat.dataset.face = "happy";
  view.innerHTML = `<div class="wrap start">${dayLine()}<div class="row first">${there ? `<a class="btn gold big" href="#${esc(there)}">${H("{day}, planned", {day: H("Tomorrow")})}</a>` : ok ? `<a class="btn gold big" href="#${esc(plan.city)}-${d}">${H("Plan tomorrow")}</a>` : ""}<a class="btn" href="#where">${H("Pick another day")}</a></div></div>`;
}
// he took the quiz again, but nothing new fits: the day stays as it was
function stays(rt) { dayBefore(rt); done = currentDay(); saveMsg = T("Nothing new fits at this time of day, so your day stays as it was."); go(plan.id); }

function quiz() {
  const list = asked(plan), qi = list[step], q = plan.questions[qi], show = Planner.answers(plan, q, plan.at);
  showReplan(false);
  hero(plan.title);
  drawBulbs(step); if (cat) cat.dataset.face = "open";
  view.innerHTML = `<section class="wrap quiz"><h2 id="qh" tabindex="-1"><span class="qn">${H("Question {n} of {all}", {n: step + 1, all: list.length})}<span class="sr">.</span></span> ${tx(Planner.ask(q, plan))}</h2>
    <div class="ans" role="group" aria-label="${esc(T("Answers"))}">${show.map(i => [q.a[i], i]).sort((x, y) => !!x[0].last - !!y[0].last).map(([a, i]) => `<button type="button" id="a${step}-${i}" data-i="${i}"${picks[qi] === i ? ` class="sel" aria-pressed="true"` : ""}>${tx(Planner.say(a, plan))}</button>`).join("")}</div>
    <div class="row"><button type="button" class="link" id="back">${H(step ? "Back to the last question" : "Back")}</button></div></section>`;
  view.querySelectorAll(".ans button").forEach(b => b.addEventListener("click", () => {
    picks[qi] = +b.dataset.i; cheer(); F.answer(step);
    // a meal they've already had: no more questions about it
    plan.ate = Planner.ate(plan, picks);
    // what he sees outside today counts from the next question on
    if (q.sky && onDay()) { store.sky[plan.id] = {sky: q.a[picks[qi]].sky || "", on: plan.date}; plan.sky = skySaid(plan); persist(); }
    if (step < asked(plan).length - 1) { step++; quiz(); $("qh").focus({preventScroll: true}); }
    else finish();
  }));
  $("back").addEventListener("click", () => { F.back(); step--; if (step < 0) { startView(); $("hTitle").focus({preventScroll: true}); } else { quiz(); $("qh").focus({preventScroll: true}); } });
}

/* what the weather rules out that day, folded in, with the reason for each */
function leftOut() {
  const out = plan.past ? [] : Planner.prepare(plan).weathered, n = out.length;
  if (!n) return "";
  return `<details class="wx"><summary>${n === 1 ? H("One place left out because of the weather") : esc(cap(T("{n} places left out because of the weather", {n: num(n)})))}</summary>
    <ul>${out.map(x => `<li><b>${tx(x.name)}</b>. ${esc(x.why)}</li>`).join("")}</ul></details>`;
}
// where the forecast is from, and from when
function weatherFrom() {
  const at = new Date(Date.parse(window.WEATHER.checked)), by = `<a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>`;
  return dayOf(at) === dayOf(now()) ? H("Forecast by {by}, checked at {time}.", {by, time: clock(at)}) : H("Forecast by {by}, from {day}.", {by, day: esc(dayName(dayOf(at)))});
}
function weatherNote() {
  const line = forecastLine(plan);
  if (!line || !window.WEATHER) return "";
  return `<div class="note wxnote"><p><b>${H("The weather.")}</b> ${esc(line)}</p>${leftOut()}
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
  const rt = retaking();
  if (!rt || lastChange()) return [];
  let before = [];
  try { before = unpack(rt.before); } catch (e) {}
  const ids = (done || []).map(x => x.option.id);
  return before.filter(x => (x.option.booked || x.option.needsFree) && !ids.includes(x.option.id)).map(x => x.option);
}
const offLine = o => o.booked ? `${T(o.name)} (${T(o.booked.note || "booked")})` : T("{name} (if you already booked it)", {name: T(o.name)});

/* the film for "A film at home": the one set in the plan, or the one he picked with the film questions */
const FILMS = window.FILMS || [], FILM_QUIZ = window.FILM_QUIZ || null;
const filmNow = () => plan.film || FILMS.find(f => store.film[plan.id] && f.id === store.film[plan.id].id) || null;
const runs = m => m ? T("{h} h {m} min", {h: Math.floor(m / 60), m: pad(m % 60)}) : "";

function planText(r) {
  const ch = lastChange(), off = ch ? dropped() : retakeDropped(), rt = !ch && retaking();
  const head = T("Our {day} in {city}, getting around {by}", {day: plan.day, city: cityName(plan), by: T(modeNow().by)}) + (ch ? ` (${T("changed at {time}", {time: ch.time})})` : rt ? ` (${T("new answers at {time}", {time: rt.time})})` : "");
  return head + "\n" + r.map((x, i) => { const o = x.option, rt = o.routes && i ? o.routes[r[i - 1].option.id] : null, b = pauseOf(o, o.at[x.slot]);
      const where = rt ? T("loop from {place}", {place: T(rt.from).split(",")[0]}) : T(o.where);
      return `${o.at[x.slot]} ${T(o.name)}${rt ? `: ${T(rt.title)}` : ""}${o.film && filmNow() ? `: ${T(filmNow().title)}` : ""}${where ? ` (${where})` : ""}${b ? ", " + T("with a break at {cafe} at about {time}", {cafe: T(b.cafe.name), time: b.at}) : ""}${(foodNotes[x.slot] || {}).pack ? ", " + T("with our own lunch") : ""}${!x.extra && !x.need && skippedNow().has(o.id) ? ", " + T("didn't happen") : ""}`; }).join("\n")
    + off.map(o => "\n" + T("Off the plan: {name}", {name: offLine(o)})).join("");
}

/* how they get around, like the choice in Google Maps. The day is planned the same way whichever they pick. Each stop
   then says how to get there that way, with a link that opens the directions in Google Maps. */
const ICON = d => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const MODES = [
  {id: "car", label: "Car", by: "by car", maps: "driving", icon: ICON(`<path d="M4 15.5v-3.5l2.2-5h11.6l2.2 5v3.5"/><path d="M3.5 12h17v4.5h-17z"/><circle cx="7.5" cy="18" r="1.6"/><circle cx="16.5" cy="18" r="1.6"/>`)},
  {id: "transit", label: "Public transport", by: "by public transport", maps: "transit", icon: ICON(`<rect x="5.5" y="3" width="13" height="13.5" rx="3"/><path d="M5.5 10h13"/><circle cx="9" cy="13.3" r=".9"/><circle cx="15" cy="13.3" r=".9"/><path d="M8.5 16.5 6.5 21M15.5 16.5l2 4.5"/>`)},
  {id: "walk", label: "Walking", by: "on foot", maps: "walking", icon: ICON(`<circle cx="13" cy="4" r="1.9"/><path d="M12.5 7.5 9.5 12l3 2.5V21"/><path d="M12.5 7.5l3.5 4h2.5"/><path d="M9.5 12 7 15.5"/><path d="M12.5 14.5 16 21"/>`)}];
// a day can offer fewer ways (modes in plans.js): in Aosta it's the car or on foot. Without a car on the trip there's no
// car to pick, and public transport comes in instead
function modesNow() {
  const has = plan.modes || MODES.map(m => m.id), car = !store.trip || store.trip.car !== false;
  return MODES.filter(m => m.id === "car" ? car && has.includes("car") : m.id === "transit" ? has.includes("transit") || !car : has.includes(m.id));
}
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
const mapsLink = (url, text, to) => `<a href="${esc(url)}" target="_blank" rel="noopener">${H(text)}${to ? only(H("to {name}", {name: tx(to)})) : ""}</a>`;
// where you're staying (home in plans.js, Aosta): the day starts there, so the first stop in town says how far
// the old town is, a stop at home after town says how far back it is, and so does the last stop in town
function homeLine(o, prev, m) {
  const h = plan.home; if (!h) return "";
  if (o.home) {
    if (!prev || prev.home) return "";
    if (prev.drive) return T(m.id === "transit" ? "Back to the flat: allow about {n} minutes." : "Back to the flat: about {n} minutes by car.", {n: prev.drive + (m.id === "transit" ? 30 : 0)});
    return m.id === "car" ? T("Back to the flat: about {n} minutes by car.", {n: h.car}) : T("Back up to the flat: about {n} minutes on foot, uphill.", {n: h.up});
  }
  if (o.drive) return "";
  const park = T(o.park || h.park);
  // coming back into town from a trip, or on to a place with its own car park: only where to park
  if (prev && !prev.home) return m.id === "car" && (prev.drive || prev.afoot || o.park) ? park : "";
  return m.id === "car" ? T("From the flat it's about {n} minutes by car.", {n: h.car}) + " " + park : T("From the flat it's about {n} minutes on foot, downhill.", {n: h.walk});
}
function lastLine(o, m, back) {
  const h = plan.home; if (!h || o.home || o.drive) return "";
  if (back === "car") return T("Afterwards it's about {n} minutes by car back to the flat, for whoever hasn't had a drink.", {n: h.car});
  if (back === "walk" || (store.trip && store.trip.car === false)) return T("Afterwards it's about {n} minutes on foot back up to the flat.", {n: h.up});
  return T("Afterwards it's about {n} minutes back up to the flat on foot, or {car} by car for whoever hasn't had a drink.", {n: h.up, car: h.car});
}
// the "Getting there" box: the line for this way of getting around, and the directions
function goBox(o, i, day) {
  // when they walk, a stop out of town is by car, and so is a way that would make too long a walk (onFoot in planner.js)
  const m0 = modeNow(), noCar = !!store.trip && store.trip.car === false, walk = m0.id === "walk" && day ? Planner.onFoot(noCar ? {...plan, modes: ["transit", "walk"]} : plan, day) : null, w = walk ? walk.stops[i] : {by: m0.id};
  const by = noCar && w.by === "car" ? "transit" : w.by, m = MODES.find(x => x.id === by) || m0, prev = i && day && day[i - 1] ? day[i - 1].option : null, before = i > 1 && day[i - 2] ? day[i - 2].option : null;
  const why = w.why === "far" ? T(noCar ? "It's too far to walk, so this one is by public transport." : "It's too far to walk, so this one is by car.")
    : w.why === "along" && !noCar ? T("The car comes along from the start, because this trip also goes out of town.")
    : w.why === "long" ? (w.mins > Planner.walks(plan).way ? T("It would be about {n} minutes on foot, so this one is {by}.", {n: w.mins, by: T(m.by)}) : T("On foot it would be too long in one go, so this one is {by}.", {by: T(m.by)})) : "";
  const pair = prev ? pairsOf().find(p => p.a === prev.id && p.b === o.id) : null;
  const line = [why, !why && pair ? T((m.id === "car" ? pair.why : pair[m.id]) || "") : "", m.id === "transit" && o.bus ? T(o.bus) : "", o.way || "",
    homeLine(o, prev, m), day && i === day.length - 1 ? lastLine(o, m, walk && walk.back) : ""].filter(Boolean).join(" ");
  const rt = loopOf(o, prev), to = spot(o, prev), from = prev ? spot(prev, before) : "";
  const link = rt && rt.start ? mapsLink(mapsUrl("walking", rt.start, rt.start, rt.via), "The loop in Google Maps") : to ? mapsLink(mapsUrl(m.maps, from, to), "Directions in Google Maps", o.name) : "";
  if (!line && !link) return "";
  return `<div class="go">${m.icon}<div><p class="lab">${H("Getting there {by}", {by: tx(m.by)})}</p>${line ? `<p>${esc(line)}</p>` : ""}${link ? `<p>${link}</p>` : ""}</div></div>`;
}

// something long on foot comes in two halves with a café in between (pause in plans.js): when each half starts, and where
// the break is. On a day planned before one of its cafés closed, any other on the way will do.
const pauseOf = (o, at) => o.pause && !plan.past ? Planner.pauseAt(o, plan.date, at) : null;
function pauseBox(o, at) {
  const p = o.pause; if (!p || plan.past) return "";
  const b = pauseOf(o, at), c = b && b.cafe, t = n => Planner.hhmm(Planner.mins(at) + n);
  return `<div class="onnow"><p class="lab">${H("In two halves, with a café break")}</p><ol class="halves" role="list">
    <li><p class="ttl">${H("{time} First half", {time: esc(at)})}</p><p>${tx(p.first)}</p></li>
    <li><p class="ttl">${c ? H("{time} Break at {cafe}", {time: t(p.after), cafe: tx(c.name)}) : H("{time} Café break", {time: t(p.after)})}</p>${c ? `<p>${tx(c.where)}</p><p>${tx(c.t)}</p><p>${mapsLink(mapsUrl("walking", "", c.maps), "The way to the café in Google Maps")}</p>` : `<p>${H("Take it at a café on the way.")}</p>`}</li>
    <li><p class="ttl">${H("{time} Second half", {time: t(p.after + p.mins)})}</p><p>${tx(p.then)} ${H("You're done at about {time}.", {time: t(o.stay)})}</p></li></ol></div>`;
}

const LIVE = window.LIVE || {places: {}};
const dateText = d => LANG.date(dateOf(d), d.slice(0, 4) !== plan.date.slice(0, 4));
// what he said, in bold: "Fondue" and "Pizza"
const saidList = list => LANG.list(list.map(t => `<b>${tx(String(t)).replace(/\.(<\/span>)?$/, "$1")}</b>`));

/* the challenge bag, like the city challenge date: one challenge at a time, from the stop's own place first,
   then its kind and time of day, then the ones that fit anywhere. All of them come out before one comes back.
   The challenges are for two or more, so whoever travels alone has no bag. */
const CHALLENGES = window.CHALLENGES || null;
const bagOn = () => !!CHALLENGES && plan.challenges !== false && !(store.trip && store.trip.n === 1);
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
  return `<div class="bag"><button type="button" class="bagbtn" data-slot="${esc(slot)}">${BAG}<span>${H(t ? "Draw another challenge" : "Draw a challenge")}</span>${only(H("for {name}", {name: tx(o.name)}))}</button><p class="challenge" role="status">${tx(t)}</p></div>`;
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
// the time beside the card is for the eye. A screen reader gets it in the heading, for whoever jumps from stop to stop
const timeBox = (at, about) => `<div class="time" aria-hidden="true">${about ? `<small>${H("about")}</small> ` : ""}${esc(at)}</div><div class="rail"></div>`;
const heading = (name, at, about, badge) => `<h2 tabindex="-1">${name}<span class="sr">, ${about ? H("about {time}", {time: esc(at)}) : esc(at)}${badge ? ", " + badge : ""}</span></h2>`;
function card(x, i, day) {
  if (x.need) return needCard(x, i, day);
  const o = x.option, gone = !x.extra && skippedNow().has(o.id), lab = x.extra ? "Extra stop" : (plan.slots.find(s => s.id === x.slot) || {}).label || x.slot, at = o.at[x.slot];
  // the walk: the loop from wherever the car is parked after the stop before
  const m = modeNow(), rt = loopOf(o, i && day && day[i - 1] ? day[i - 1].option : null);
  const routeBox = rt ? `<div class="onnow"><p class="lab">${H("Your loop")}</p><p class="ttl">${tx(rt.title)}</p><p>${tx(rt.path)}</p><p>${tx(rt.length)}. ${H(m.id === "car" ? "You end up back at the car." : "You end up back where you started.")}</p></div>` : "";
  const meal = o.kitchen ? (plan.slots.find(s => s.id === x.slot) || {}).meal : "", fd = foodNotes[x.slot], said = x.reasons.length ? saidList(x.reasons) : "";
  const why = x.extra ? H("You looked for {q}.", {q: `<b>${esc(x.extra.q)}</b>`}) : meal ? (said ? H("You have food for {meal}, and you said {said}.", {meal: tx(meal), said}) : H("You have food for {meal}.", {meal: tx(meal)}))
    : said ? H("Because you said {said}.", {said}) : H("It fits best with the rest of your day.");
  const mark = gone ? "Didn't happen" : x.extra ? "Added" : x.changed === "new" ? "New" : x.changed === "moved" ? "New time" : "";
  const badge = mark ? `<span class="badge${gone || mark === "New time" ? " soft" : ""}" aria-hidden="true">${H(mark)}</span>` : "";
  const warn = Planner.check(plan, o.id, at, x.slot);
  const s = o.show, tracked = LIVE.places && LIVE.places[o.id] && LIVE.checked;
  const onNow = s ? `<div class="onnow"><p class="lab">${H("On now, until {date}", {date: esc(dateText(s.to))})}</p><p class="ttl">${esc(s.title)}</p><p>${tx(s.what)}${s.tip ? " " + tx(s.tip) : ""}</p></div>` : "";
  const fl = o.film ? filmNow() : null;
  const filmBox = !o.film ? "" : fl ? `<div class="onnow"><p class="lab">${H("The film")}</p><p class="ttl">${tx(fl.title)}${fl.year ? ` (${esc(String(fl.year))})` : ""}</p>${fl.what ? `<p>${tx(fl.what)}</p>` : ""}${fl.mins ? `<p>${runs(fl.mins)}</p>` : ""}</div>${plan.film || !FILM_QUIZ ? "" : `<p class="more"><a href="#film">${H("Pick a different film")}</a></p>`}`
    : FILM_QUIZ && FILMS.length ? `<p class="more"><a href="#film">${H("Help me pick the film")}</a></p>` : "";
  // a fact can be for part of the year (dates), for one way of getting around (mode), for some weather, or for when
  // they have food for a meal or don't (food, eatOut)
  const fits = n => !plan.past && Planner.wx(n.at, plan.date) && !Planner.weatherNo(n, plan);
  const facts = (o.facts || []).filter(f => typeof f === "string" || ((!f.dates || Planner.during(plan.date, f.dates)) && (!f.mode || f.mode === m.id) && (!f.weather || fits(f.weather)) && Planner.foodOk(f, plan))).map(f => tx(typeof f === "string" ? f : f.t))
    .concat(o.film && !fl && !(FILM_QUIZ && FILMS.length) ? [H("You pick the film together")] : [])
    .concat(o.needsFree && freeNow(o, at) ? [H("{at} was still free when Bubutchki checked at {time}", {at: esc(at), time: checkedAt()})] : [])
    .concat(tracked ? [H("Exhibitions and closures checked on {date}", {date: esc(dateText(LIVE.checked))})] : []);
  const name = tx(o.name);
  return `<li class="stop${x.changed === "new" || x.extra ? " fresh" : ""}${gone ? " skipped" : ""}" data-stop="${esc(o.id)}">${timeBox(at, o.about)}
    <article class="card"><p class="slot">${tx(lab)}${badge}</p>${heading(name, at, o.about, mark ? H(mark) : "")}<p class="where">${rt ? H(m.id === "car" ? "Starts and ends where you parked, at {place}" : "Starts and ends at {place}", {place: tx(rt.from)}) : tx(o.where)}</p>
    ${goBox(o, i, day)}
    ${warn ? `<p class="warn"><b>${H("Heads up:")}</b> ${esc(warn)} <a href="#change">${H("Change this stop")}</a></p>` : ""}
    ${fd ? `<div class="onnow"><p class="lab">${tx(MEALS[fd.meal])}</p><p>${esc(fd.t)}</p></div>` : ""}
    <p>${tx(Planner.say(o, plan, "pitch"))}</p>${onNow}${filmBox}${routeBox}${pauseBox(o, at)}${waysBox(x)}
    <ul class="facts">${facts.map(f => `<li>${f}</li>`).join("")}</ul>
    ${o.link ? `<p class="more"><a href="${esc(o.link.href)}" target="_blank" rel="noopener">${tx(o.link.text)}${only(H("for {name}", {name}))}</a></p>` : ""}
    ${o.eats && !plan.past && canTranslate() ? `<p class="more"><a href="#translate">${H("Translate the menu")}</a></p>` : ""}
    ${bagBox(o, x.slot)}
    <p class="why">${why}</p>${x.extra ? `<p class="more"><button type="button" class="link" data-unextra="${esc(o.id)}">${H("Take it off my day")}${about(name)}</button></p>` : ""}
    ${!x.extra && markable() ? `<p class="more"><button type="button" class="link" data-skip="${esc(o.id)}">${H(gone ? "We did do it after all" : "We didn't do this")}${about(name)}</button></p>` : ""}</article></li>`;
}
// is the menu in this city in another language than the app's?
const canTranslate = () => !!window.Translate && (CITIES[plan.city] || {}).tongue !== LANG.code;

/* the search: "Looking for something?" under "Adjust". He types a word, like sweet, and gets places that fit
   what's left of the day. An extra stop (EXTRAS in plans.js) goes into a gap between two stops; a place from
   the quiz takes the place of a stop, and the rest of the day moves as little as it can. */
const WORDS = window.SEARCH_WORDS || {};
const norm = t => String(t || "").toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const STOP = new Set("something some want wanna the a an and or to for with we i me us like after now go get have do more please maybe anything nice little bit etwas und oder was ein eine einen mit noch jetzt bitte un una il la le les des du de con per qualcosa cosa quelque chose pour avec".split(" "));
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
function matchScore(o, X) {
  let n = 0;
  X.groups.forEach(g => { const v = (o.tags || {})[g]; if (v > 0) n += v; });
  // the texts in English and in the language of the app, so a word from either finds it
  const both = t => LANG.code === "en" ? t : `${t} ${T(t)}`;
  const name = norm(both(o.name)), own = norm([].concat(o.kind || []).concat(o.words || []).join(" ")), text = norm([both(o.where), both(o.pitch)].join(" "));
  const has = (w, t) => new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(t);
  // a word he typed counts more than a word from its group
  X.words.forEach(w => {
    const typed = X.raw.includes(w);
    if (has(w, name)) n += typed ? 5 : 2; else if (has(w, own)) n += typed ? 4 : 2; else if (has(w, text)) n += typed ? 2 : 1;
  });
  return n;
}
// a stop for the day: an extra stop, or a place from the quiz as it is that day (its free times, its exhibition)
const placeFor = (id, P) => extrasNow().find(x => x.id === id) || (P || Planner.prepare(plan)).options.find(x => x.id === id) || null;
const span = x => { const a = Planner.mins(x.option.at[x.slot]); return [a, a + (x.option.stay || 120)]; };
// an extra stop he added: shown in time order between the stops of his day, unless it now clashes with one
function withExtras(day) {
  const P = Planner.prepare(plan);
  const list = (store.extras[plan.id] || []).map(e => {
    const o = placeFor(e.id, P) || lib().find(x => x.id === e.id);
    if (!o) return null;
    const show = (o.shows || []).length ? Planner.bestShow(o, Planner.tally(P, picks)) : null;
    return {slot: "extra-" + o.id, extra: e, option: {...o, at: {["extra-" + o.id]: e.at}, about: false, show}, reasons: [], pairWhy: "", changed: ""};
  }).filter(Boolean);
  const fits = list.filter(x => { const [a, b] = span(x); return !day.some(y => { const [c, d] = span(y); return a < d && b > c; }); });
  return day.concat(fits).sort((x, y) => span(x)[0] - span(y)[0]);
}
// is somebody back home for good before this stop? Then nothing out comes any more
const homeBefore = (day, i) => Planner.settled(plan, day, i, onDay() ? day.filter(x => span(x)[1] <= nowMins()).map(x => x.option.id) : []);
// the first gap in his day where a stop fits: after one stop ends and before the next begins, with 20 minutes
// to get there and on. A place with set start times (an escape room) only at those; the walk only after a stop
// it has a route from, and never before it, since it starts where breakfast was.
function gapFor(o, day) {
  const today = onDay(), nowM = Planner.mins(clock(now()));
  const floor = today ? Math.ceil((nowM + 20) / 15) * 15 : 9 * 60, stay = o.stay || 60;
  const set = o.times && !o.about ? [...new Set(Object.values(o.times).flat())].map(Planner.mins).sort((x, y) => x - y) : null;
  const all = day.slice().sort((x, y) => span(x)[0] - span(y)[0]), stops = all.map(y => ({a: span(y)[0], b: span(y)[1], o: y.option}));
  for (let i = 0; i <= stops.length; i++) {
    const prev = stops[i - 1], next = stops[i];
    if (next && next.o.routes) continue;
    if (!prev && !today) continue;
    if (!o.home && homeBefore(all, i)) continue;
    if (o.routes && !(prev && o.routes[prev.o.id])) continue;
    const first = Math.ceil(Math.max(floor, prev ? prev.b + 20 : 0) / 15) * 15, last = next ? next.a - 20 - stay : 22 * 60;
    const times = set ? set.filter(t => t >= first && t <= last) : Array.from({length: Math.max(0, Math.floor((last - first) / 15) + 1)}, (_, k) => first + 15 * k);
    for (const t of times) if (Planner.goes(o, plan.date, Planner.hhmm(t), stay)) return {at: Planner.hhmm(t), prev: prev && prev.o, next: next && next.o};
  }
  return null;
}
// a stop's name inside a sentence: short in plans.js, or its name without the "Dinner at"
const LEAD = /^(Breakfast|A late breakfast|Brunch|Lunch|A Georgian lunch|Turkish brunch|Dim sum brunch|Georgian dinner|Coffee and cake|Cake|Kaiserschmarrn|Pastries|Ramen|Dinner|Drinks|Cocktails|A long lunch|Cheese tasting|Wine tasting|Wine|Valley food without meat|Fondue|Pizza|Gin|Hot pools|Sledding|Sleds and lunch in the snow|Ice skating|Royal sleighs|Christmas market) (at|on|in) (the )?(?=[A-Z\u00c0-\u00de0-9])/;
const short = o => { if (o.short) return T(o.short); const s = o.name.replace(LEAD, ""); return s !== o.name ? s : LANG.code !== "en" ? T(o.name) : o.home ? s.charAt(0).toLowerCase() + s.slice(1) : s.replace(/^An? (?=[a-z])/, "the "); };
function findHits(q, day) {
  const X = searchTerms(q);
  if (!X.raw.length) return {X, hits: []};
  tick();
  // whoever looks for a restaurant gets one, even with food for that meal (wide)
  const free = {...plan, wide: true}, P = Planner.prepare(free), ids = day.map(x => x.option.id), nowM = onDay() ? Planner.mins(clock(now())) : null;
  const soon = nowM == null ? -1 : Math.ceil((nowM + 20) / 15) * 15;
  const cur = (done || []).map(x => ({slot: x.slot, id: x.option.id, at: x.option.at[x.slot], reasons: x.reasons, pairWhy: x.pairWhy, done: Planner.mins(x.option.at[x.slot]) < soon}));
  const hits = [], EXTRAS = extrasNow();
  EXTRAS.concat(lib()).forEach(raw => {
    const score = matchScore(raw, X);
    if (score < 3 || ids.includes(raw.id) || (raw.same && ids.includes(raw.same)) || day.some(x => x.option.same === raw.id) || !Planner.suits(raw, plan)) return;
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
  // a restaurant is there for lunch and for dinner, but once in the list is enough
  const one = o => o.same || o.id;
  return {X, hits: hits.filter((h, i) => EXTRAS.includes(h.o) || !hits.slice(0, i).some(g => one(g.o) === one(h.o))).slice(0, 5)};
}
// what the day would look like: which stop it takes the place of, and what else moves
function swapText(h) {
  const x = h.next.find(y => y.option.id === h.o.id), was = (done || []).find(y => y.slot === x.slot), time = `<b>${esc(x.option.at[x.slot])}</b>`;
  const parts = [was ? H("{time}, instead of {name}.", {time, name: esc(short(was.option))}) : time + "."];
  h.next.forEach(y => {
    if (y === x) return;
    const w = (done || []).find(z => z.slot === y.slot), at = esc(y.option.at[y.slot]);
    if (w && w.option.id !== y.option.id) parts.push(H("{new} instead of {old} at {time}.", {new: esc(short(y.option)), old: esc(short(w.option)), time: at}));
    else if (w && w.option.at[w.slot] !== y.option.at[y.slot]) parts.push(H("{name} moves to {time}.", {name: esc(short(y.option)), time: at}));
  });
  return parts.join(" ");
}
const between = (time, prev, next) => { const v = {time, a: prev ? esc(short(prev)) : "", b: next ? esc(short(next)) : ""};
  return prev && next ? H("{time}, between {a} and {b}.", v) : prev ? H("{time}, after {a}.", v) : next ? H("{time}, before {b}.", v) : time + "."; };
function hitHTML(h, i) {
  const o = h.o, len = o.stay || 60, extra = h.kind === "extra";
  const fit = extra ? `${between(`<b>${esc(h.gap.at)}</b>`, h.gap.prev, h.gap.next)} ${H("Nothing else in your day changes.")}${h.close ? ` ${tx(h.close)}` : ""}` : swapText(h);
  return `<li class="hit"><p class="slot">${extra ? H("Extra stop, about {time}", {time: len >= 90 ? runs(len) : H("{n} minutes", {n: len})}) : H("Changes your day")}</p><h3>${tx(o.name)}</h3>
    <p class="where">${tx(o.where)}</p><p>${tx(o.pitch)}${o.pause ? " " + H("It comes in two halves, with a café break.") : ""}</p><p class="fit">${fit}</p>
    <button type="button" class="btn gold" data-hit="${i}">${H(extra ? "Add it to my day" : "Put it in my day")}${about(tx(o.name))}</button></li>`;
}
function showHits(q) {
  const box = $("found"); if (!box) return;
  const day = withAll(done), {X, hits} = findHits(q, day), b = `<b>${esc(q)}</b>`;
  if (!X.raw.length) { box.innerHTML = ""; return; }
  // a pharmacy, a supermarket or cash is something they need to do, so it goes that way
  const need = needKind(X.raw);
  const off = hits.length || need || plan.past ? [] : Planner.prepare(plan).weathered.filter(x => { const o = lib().find(y => y.id === x.id); return o && matchScore(o, X) >= 3; });
  box.innerHTML = need ? "" : hits.length
    ? `<p class="status">${hits.length === 1 ? H("One idea for {q} that fits what's left of your day.", {q: b}) : H("{n} ideas for {q} that fit what's left of your day.", {n: esc(cap(num(hits.length))), q: b})}</p><ul class="found" role="list">${hits.map(hitHTML).join("")}</ul>`
    : off.length ? `<p class="status">${H("The weather isn't right for {q} that day.", {q: b})}</p><ul class="facts">${off.map(x => `<li><b>${tx(x.name)}</b>. ${esc(x.why)}</li>`).join("")}</ul>`
    : `<p class="status">${H("Nothing for {q} fits what's left of your day. Try another word, like cake, museum, walk or film.", {q: b})}</p>`;
  if (need) { const chip = view.querySelector(`[data-need="${need}"]`); if (chip) { if (chip.getAttribute("aria-pressed") !== "true") chip.click(); chip.scrollIntoView({behavior: smooth(), block: "center"}); chip.focus({preventScroll: true}); } return; }
  tell(box.querySelector(".status").textContent);
  $("find").scrollIntoView({behavior: smooth(), block: "start"});
  box.querySelectorAll("[data-hit]").forEach(b => b.addEventListener("click", () => {
    const h = hits[+b.dataset.hit];
    if (h.kind === "extra") {
      const list = store.extras[plan.id] || (store.extras[plan.id] = []);
      list.push({id: h.o.id, at: h.gap.at, q});
      persist(); F.done(); cheer();
      record({change: T("Looked for {q}: {name} at {time}", {q, name: T(h.o.name), time: h.gap.at})}, "Saving the new plan...", "Saved.", "The new plan is saved on this phone.");
      go(plan.id, () => toStop(h.o.id));
    } else apply(h.next, [{t: q}], {search: q, pick: h.o.name}, h.o.id);
  }));
}
// opens a page and then does something there, like moving to a stop
let then = null;
function go(hash, f) { then = f || null; if (location.hash.slice(1) === hash) route(); else location.hash = hash; }
function toStop(id) {
  const c = view.querySelector(`[data-stop="${id}"]`); if (!c) return;
  c.scrollIntoView({behavior: smooth(), block: "center"}); const h = c.querySelector("h2"); if (h) h.focus({preventScroll: true});
}

/* a planned day has three tabs: the day itself, "Adjust" with everything that changes it, and "How it works" */
const tabs = on => `<nav class="tabs" aria-label="${esc(T("This day"))}"><ul role="list">${[[plan.id, "Your day"], ["adjust", "Adjust"], ["help", "How it works"]].map(([h, t]) =>
  `<li><a href="#${esc(h)}"${h === on ? ` aria-current="page"` : ""}>${H(t)}</a></li>`).join("")}</ul></nav>`;

function result() {
  showReplan(true); shownIn = "day";
  const r = done, ch = lastChange(), off = ch ? dropped() : [], inClaude = !!claudeApi();
  const rt = !ch && retaking(), offR = rt ? retakeDropped() : [];
  hero(T("Your {day}", {day: plan.day}), T("In {city}.", {city: cityName(plan)}) + (ch ? " " + T("Changed at {time}, the new stops are marked.", {time: ch.time}) : rt ? " " + T("New answers at {time}.", {time: rt.time}) : ""));
  drawBulbs(nq()); if (cat) cat.dataset.face = "happy";
  const cancel = o => `<p>${H("Off the plan now: {name} ({note}). Cancel the booking if you can.", {name: tx(o.name), note: tx((o.booked || {}).note || "booked")})}</p>`;
  const top = ch
    ? `<div class="note"><p><b>${ch.food ? H("Food {where}.", {where: esc(stayAt())}) : H("Change of plans.")}</b> ${ch.food ? H(ch.food.on ? "You have food for {meal}, so Bubutchki planned around it." : "No food for {meal} any more, so Bubutchki planned that meal out again.", {meal: tx(ch.food.meal)})
      : ch.out ? H("Out for breakfast, to {name}.", {name: tx(ch.pick)}) : ch.search ? H("You looked for {q} and picked {name}.", {q: `<b>${esc(ch.search)}</b>`, name: tx(ch.pick)}) : H("You said {said}.", {said: saidList(ch.moods)})}</p>
        ${off.map(cancel).join("")}<button type="button" class="link" id="undo">${H("Undo this change")}</button></div>`
    : rt ? `<div class="note"><p>${H(rt.keep.length ? "What had already started stays, and the rest of the day is new." : "Your new answers planned the day from now.")}</p>
        ${offR.map(o => o.booked ? cancel(o) : `<p>${H("Off the plan now: {name}. If you already booked it, cancel it while you still can.", {name: tx(o.name)})}</p>`).join("")}
        <button type="button" class="link" id="unretake">${H("Go back to the day before")}</button></div>` : "";
  const shown = withAll(r);
  noteFood(shown);
  // the day's note is about restaurants, so it goes when dinner is where they're staying
  const dinnerIn = Planner.has(plan, "dinner") && !r.some(x => x.option.eats && (plan.slots.find(s => s.id === x.slot) || {}).meal === "dinner");
  view.innerHTML = `<div class="wrap">${tabs(plan.id)}${weatherNote()}${plan.note && !dinnerIn ? `<div class="note daynote"><p>${tx(plan.note)}</p></div>` : ""}${top}${needNotes()}
    <ol class="route" id="route" role="list">${shown.map(card).join("")}</ol>
    <p class="status" id="status" role="status">${esc(saveMsg)}</p>
    <div class="row"><button type="button" class="btn gold" id="send">${H(inClaude ? "Copy this day" : ch || rt ? "Share the new plan" : "Share this day")}</button><a class="btn" href="#where">${H("Pick another day")}</a></div>
    <div id="shareBox"></div></div>`;
  $("send").addEventListener("click", () => { F.tap(); sendDay(shown); });
  const redraw = f => { $("route").innerHTML = shown.map(card).join(""); bags(); const b = f && view.querySelector(f); if (b) b.focus(); };
  const bags = () => { view.querySelectorAll(".bagbtn").forEach(btn => btn.addEventListener("click", () => {
    const x = shown.find(y => y.slot === btn.dataset.slot);
    if (!x) return;
    btn.parentNode.querySelector(".challenge").innerHTML = tx(draw(x.option, x.slot));
    btn.querySelector("span").textContent = T("Draw another challenge");
    F.tap(); btn.classList.remove("shake"); void btn.offsetWidth; btn.classList.add("shake");
  }));
  // an extra stop from the search comes off again
  view.querySelectorAll("[data-unextra]").forEach(b => b.addEventListener("click", () => {
    const e = shown.find(y => y.option.id === b.dataset.unextra);
    F.back(); store.extras[plan.id] = (store.extras[plan.id] || []).filter(e => e.id !== b.dataset.unextra); persist(); result(); $("hTitle").focus({preventScroll: true});
    if (e) tell(T("{name} is off your day.", {name: T(e.option.name)}));
  }));
  // a stop that didn't happen, or did after all
  view.querySelectorAll("[data-skip]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.skip, set = skippedNow(), x = shown.find(y => y.option.id === id);
    if (set.has(id)) { set.delete(id); F.tap(); } else { set.add(id); F.back(); }
    if (set.size) store.skipped[plan.id] = [...set]; else delete store.skipped[plan.id];
    persist(); redraw(`[data-skip="${id}"]`);
    tell(set.has(id) ? T("{name}: marked as didn't happen. It can come up on another day.", {name: T(x.option.name)}) : T("{name} counts as done again.", {name: T(x.option.name)}));
  }));
  bindNeeds(shown); bindWays(); };
  bags();
  const unretake = $("unretake");
  if (unretake) unretake.addEventListener("click", () => {
    F.back(); dayBefore(rt);
    done = currentDay(); saveMsg = ""; result(); arrive();
  });
  const undo = $("undo");
  if (undo) undo.addEventListener("click", () => {
    F.back();
    const list = store.changes[plan.id] || [], last = list.pop(); if (!list.length) delete store.changes[plan.id]; persist();
    if (last && last.food) keepFood(withMeal(last.food.meal, !last.food.on));
    done = currentDay(); saveMsg = ""; result(); arrive(); tell(T("The change is undone."));
  });
}
let shownIn = "";   // the page that's on the screen, for what comes in later: a forecast, or places near a stop

/* "Adjust": everything that changes a planned day, each with a word about what it did */
function adjustView() {
  showReplan(true); shownIn = "adjust";
  hero(T("Adjust your day"), cap(plan.day) + ".", true);
  drawBulbs(nq()); if (cat) cat.dataset.face = "open";
  const m = modeNow(), modes = modesNow();
  view.innerHTML = `<div class="wrap">${tabs("adjust")}
    <section class="part"><h2 class="cityhead" id="modehead">${H("How are you getting around?")}</h2>
      <div class="modes${modes.length === 2 ? " two" : ""}" role="group" aria-labelledby="modehead">${modes.map(x => `<button type="button" aria-pressed="${x.id === m.id}" data-mode="${x.id}">${x.icon}<span>${H(x.label)}</span></button>`).join("")}</div>
      <p class="status" id="modemsg"></p></section>
    ${foodBox()}${needBox()}
    <section class="part"><h2 class="cityhead" id="findhead">${H("Looking for something?")}</h2>
      <form class="find" id="find" role="search"><div class="findrow"><input id="q" type="search" aria-labelledby="findhead" placeholder="${esc(T("Like sweet or museum"))}" autocomplete="off" enterkeyhint="search"><button type="submit" class="btn gold">${H("Find")}</button></div></form>
      <div id="found"></div></section>
    <section class="part"><h2 class="cityhead">${H("Feel different now?")}</h2>
      <div class="row first"><a class="btn" href="#change">${SIGN}&nbsp;${H("Change of plans")}</a><button type="button" class="btn" id="again">${H(onDay() ? "Take the quiz again" : "Start over")}</button></div></section>
    ${tripLine()}
    <div class="row"><a class="btn gold" href="#${esc(plan.id)}">${H("Back to your day")}</a></div></div>`;
  $("find").addEventListener("submit", e => { e.preventDefault(); F.tap(); const q = $("q").value.trim(); showHits(q); if (q) $("q").blur(); });
  // another way of getting around: the day stays the same, its cards say how to get there that way
  view.querySelectorAll(".modes button").forEach(b => b.addEventListener("click", () => {
    F.tap(); store.mode[plan.id] = b.dataset.mode; persist();
    view.querySelectorAll(".modes button").forEach(y => y.setAttribute("aria-pressed", String(y === b)));
    say2("modemsg", T("Noted. Each stop now says how to get there {by}.", {by: T(modeNow().by)}));
  }));
  view.querySelectorAll("[data-food]").forEach(b => b.addEventListener("click", () => foodOnDay(b.dataset.food, b.getAttribute("aria-pressed") !== "true")));
  view.querySelectorAll("[data-need]").forEach(b => b.addEventListener("click", () => needOnDay(b.dataset.need, b.getAttribute("aria-pressed") !== "true")));
  $("again").addEventListener("click", () => { F.tap(); startOver(); });
}
// a line on the page that a screen reader says too
function say2(id, text) { const s = $(id); if (s) s.textContent = text; tell(text); }

function startOver() {
  // on the day itself the quiz plans only what's ahead: stops already started stay, and the day before is
  // kept to go back to, and so bookings that drop out are listed
  if (onDay()) {
    // what has started, or starts too soon to change (the planner starts nothing new in the next 20 minutes)
    const soon = Math.ceil((Planner.mins(clock(now())) + 20) / 15) * 15;
    store.retake[plan.id] = {keep: pack(done.filter(x => Planner.mins(x.option.at[x.slot]) < soon)), before: pack(done), picks: picks.slice(), auto: store.auto[plan.id] || {}, food: plan.food.slice(), time: clock(now())};
  } else { delete store.retake[plan.id]; delete store.film[plan.id]; delete store.extras[plan.id]; delete store.skipped[plan.id]; }
  picks = []; step = -1; done = null; saveMsg = "";
  delete store.last[plan.id]; delete store.days[plan.id]; delete store.changes[plan.id]; delete store.auto[plan.id]; delete store.sky[plan.id]; persist();
  plan = withUsed(planFor(plan.id)); plan.unsaid = {};
  go(plan.id);
}

// back to the day he had before he took the quiz again
function dayBefore(rt) {
  store.days[plan.id] = rt.before; store.last[plan.id] = rt.picks; store.auto[plan.id] = plan.unsaid = rt.auto || {};
  picks = rt.picks.slice(); plan.ate = Planner.ate(plan, picks); delete store.retake[plan.id]; keepFood(rt.food || []);
}

/* food for a meal, said or taken back on a day that's already planned. Only that meal changes (refood in planner.js),
   with an undo on the day like any other change. What changed is said right under the choice. */
function foodOnDay(meal, on) {
  tick();
  const was = done, nm = nowMins(), soon = nm == null ? -1 : Math.ceil((nm + 20) / 15) * 15;
  const start = x => Planner.mins(x.option.at[x.slot]), key = d => d.map(x => [x.slot, x.option.id, x.option.at[x.slot]].join()).join(";");
  const cur = was.map(x => ({slot: x.slot, id: x.option.id, at: x.option.at[x.slot], reasons: x.reasons, pairWhy: x.pairWhy, done: start(x) < soon}));
  const busy = withExtras(was).filter(x => x.extra).map(x => [start(x), start(x) + (x.option.stay || 120)]);
  keepFood(withMeal(meal, on));
  const next = Planner.refood(plan, picks, cur, meal, nm, busy), changed = !!next && key(next) !== key(was);
  if (changed) {
    (store.changes[plan.id] || (store.changes[plan.id] = [])).push({day: pack(next), moods: [], time: clock(now()), at: Date.now(), food: {meal, on}});
    done = next; persist();
    record({change: T(on ? "Food {where} for {meal}" : "No more food {where} for {meal}", {where: stayAt(), meal: T(meal)}), off: dropped().map(o => o.name)}, "Saving the new plan...", "Saved.", "The new plan is saved on this phone.");
    F.done(); cheer();
  } else F.tap();
  noteFood(withAll(done));
  const b = view.querySelector(`[data-food="${meal}"]`); if (b) { b.setAttribute("aria-pressed", String(on)); }
  say2("foodmsg", !next ? T("Nothing else fits at this time of day, so your day stays as it is.") : foodSaid(meal, on, was, changed ? next : was));
}
// what that did to the day, in words
function foodSaid(meal, on, was, day) {
  const parts = [], when = x => T(x.option.about ? "at about {time}" : "at {time}", {time: x.option.at[x.slot]});
  day.forEach(x => {
    const w = was.find(y => y.slot === x.slot), name = T(x.option.name);
    if (!w) parts.push(T("{name} is in your day now, {when}.", {name, when: when(x)}));
    else if (w.option.id !== x.option.id) parts.push(T("{name} {when}, instead of {old}.", {name, when: when(x), old: T(w.option.name)}));
    else if (w.option.at[w.slot] !== x.option.at[x.slot]) parts.push(T("{name} moves to {time}.", {name: short(x.option), time: x.option.at[x.slot]}));
  });
  was.forEach(w => { if (!day.some(x => x.slot === w.slot)) parts.push(T("{name} is off your day.", {name: T(w.option.name)})); });
  const line = on && Object.keys(foodNotes).find(k => foodNotes[k].meal === meal), stop = line && day.find(x => x.slot === line);
  if (stop) parts.push(foodNotes[line].t);
  return parts.join(" ") || T(on ? "Noted. Your day already fits that." : "Noted. Nothing in your day changes.");
}

/* change of plans: how he feels now decides what happens to the stops that are still ahead */
function changeView() {
  showReplan(false); shownIn = "change";
  hero(T("Change of plans"), T("Tell Bubutchki how you feel now. He keeps what still fits and reworks the rest."), true);
  drawBulbs(nq()); if (cat) cat.dataset.face = "open";
  const today = plan.date === dayOf(now()), nm = Planner.mins(clock(now()));
  const rows = done.map(x => {
    const o = x.option, start = Planner.mins(o.at[x.slot]);
    return {x, past: today && start + (o.stay || 120) <= nm, booked: o.booked || null};
  });
  const back = `#${esc(plan.id)}`;
  if (rows.every(r => r.past)) {
    view.innerHTML = `<div class="wrap"><p class="lead">${H("Your day is over. Bubutchki hopes it was a good one.")}</p><div class="row"><a class="btn" href="${back}">${H("Back to your day")}</a></div></div>`;
    return;
  }
  view.innerHTML = `<div class="wrap change">
    ${today ? `<p class="qn">${H("It's {time} now.", {time: clock(now())})}</p>` : ""}
    <h2 id="ch">${H("How do you feel now?")}</h2>
    <p class="hint">${H("Pick as many as fit.")}</p>
    <div class="moods" role="group" aria-labelledby="ch">${MOODS.filter(m => Planner.onDate(m, plan.date)).map(m => `<button type="button" class="chip" aria-pressed="false" data-m="${esc(m.id)}">${tx(m.t)}</button>`).join("")}</div>
    <h2 id="canhead">${H("What can change?")}</h2>
    <p class="hint">${H(rows.some(r => r.booked && !r.past) ? "Booked stops stay unless you tick them." : "Untick anything you want to keep.")}</p>
    <ul class="pick" role="list" aria-labelledby="canhead">${rows.map(r => {
      const o = r.x.option, t = esc(o.at[r.x.slot]);
      if (r.past) return `<li class="past"><span class="t">${t}</span><span class="n">${tx(o.name)}<small>${H("Done")}</small></span></li>`;
      return `<li><label><input type="checkbox" data-slot="${esc(r.x.slot)}"${r.booked ? "" : " checked"}><span class="t">${t}</span><span class="n">${tx(o.name)}${r.booked ? `<small>${tx(r.booked.note || "Booked")}</small>` : ""}</span></label></li>`;
    }).join("")}</ul>
    <p class="status" id="cstat"></p>
    <div class="row" id="crow"><button type="button" class="btn gold" id="go">${H("Rework my day")}</button><a class="btn" href="${back}">${H("Keep my day")}</a></div>
  </div>`;
  view.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
    b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true"); F.tap();
  }));
  view.querySelectorAll(".pick input").forEach(i => i.addEventListener("change", () => F.tap()));
  $("go").addEventListener("click", async () => { await Promise.all([loadSlots(), loadWeather()]); rework(rows, today, nm, false); });
}

function rework(rows, today, nm, fresh) {
  tick();
  const say = m => say2("cstat", T(m));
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
      $("go").insertAdjacentHTML("afterend", `<button type="button" class="btn" id="anyway">${H("Show me something different anyway")}</button>`);
      $("anyway").addEventListener("click", () => rework(rows, today, nm, true));
    }
    return;
  }
  apply(next, use.length ? use : MOODS.filter(m => m.fresh).slice(0, 1));
}

/* the film questions: a few answers, then Bubutchki suggests a film. "Show me another" goes down his list. */
let fpicks = [], fstep = 0, franked = null, fshown = 0;
function filmView() {
  showReplan(false); shownIn = "film";
  hero(T("Pick the film"), "", true);
  drawBulbs(nq()); if (cat) cat.dataset.face = "open";
  const qs = FILM_QUIZ.questions, q = qs[fstep];
  view.innerHTML = `<section class="wrap quiz"><h2 id="qh" tabindex="-1"><span class="qn">${H("Film question {n} of {all}", {n: fstep + 1, all: qs.length})}<span class="sr">.</span></span> ${tx(q.q)}</h2>
    <div class="ans" role="group" aria-label="${esc(T("Answers"))}">${q.a.map((a, i) => `<button type="button" data-i="${i}"${fpicks[fstep] === i ? ` class="sel" aria-pressed="true"` : ""}>${tx(a.t)}</button>`).join("")}</div>
    <div class="row">${fstep ? `<button type="button" class="link" id="back">${H("Back to the last question")}</button>` : `<a class="link" href="#${esc(plan.id)}">${H("Back to your day")}</a>`}</div></section>`;
  view.querySelectorAll(".ans button").forEach(b => b.addEventListener("click", () => {
    fpicks[fstep] = +b.dataset.i; cheer(); F.answer(fstep);
    if (fstep < qs.length - 1) { fstep++; filmView(); $("qh").focus({preventScroll: true}); }
    else { franked = Planner.films(FILMS, FILM_QUIZ, fpicks); fshown = 0; filmPick(); F.done(); }
  }));
  const back = $("back"); if (back) back.addEventListener("click", () => { F.back(); fstep--; filmView(); $("qh").focus({preventScroll: true}); });
}
function filmPick() {
  const r = franked[fshown % franked.length], f = r.film;
  if (cat) cat.dataset.face = "happy";
  const why = r.reasons.length ? H("Because you said {said}.", {said: saidList(r.reasons)}) : H("It's the next best fit.");
  view.innerHTML = `<section class="wrap">
    <div class="onnow"><p class="lab">${H(fshown ? "Another idea" : "Bubutchki's pick")}</p><h2 class="ttl" id="fh" tabindex="-1">${tx(f.title)} (${esc(String(f.year))})</h2><p>${tx(f.what)}</p><p>${runs(f.mins)}</p></div>
    <p class="why">${why}</p>
    <div class="row"><button type="button" class="btn gold" id="take">${H("That's the one")}</button><button type="button" class="btn" id="another">${H("Show me another")}</button></div>
    <div class="row"><button type="button" class="link" id="redo">${H("Answer again")}</button><a class="link" href="#${esc(plan.id)}">${H("Back to your day")}</a></div></section>`;
  $("take").addEventListener("click", () => {
    store.film[plan.id] = {id: f.id, picks: fpicks.slice(), at: Date.now()}; persist();
    record({film: `${f.title} (${f.year})`}, "Saving the film...", "Saved.", "Saved on this phone.");
    F.done(); cheer(); go(plan.id);
  });
  $("another").addEventListener("click", () => { F.tap(); fshown++; filmPick(); });
  $("redo").addEventListener("click", () => { F.back(); fpicks = []; fstep = 0; filmView(); $("qh").focus({preventScroll: true}); });
  window.scrollTo({top: 0}); $("fh").focus({preventScroll: true});
}

function apply(next, moods, extra, stop) {
  const t = now(), list = store.changes[plan.id] || (store.changes[plan.id] = []);
  list.push({day: pack(next), moods: moods.map(m => m.t), time: clock(t), at: Date.now(), ...(extra || {})});
  done = next; persist();
  const off = dropped().map(o => o.name);
  record({change: extra && extra.out ? T("Out for breakfast, to {name}.", {name: T(extra.pick)}) : extra && extra.search ? T("Looked for {q}: {name}", {q: extra.search, name: T(extra.pick)}) : moods.map(m => T(m.t)).join(" "), off}, "Saving the new plan...", "Saved.", "The new plan is saved on this phone.");
  F.done(); cheer();
  go(plan.id, stop ? () => toStop(stop) : null);
}

async function sendDay(r) {
  const text = planText(r), btn = $("send");
  if (!claudeApi() && navigator.share) {
    try { await navigator.share({title: T("Your {day}", {day: plan.day}), text}); return; } catch (e) { if (e && e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(text); btn.textContent = T("Copied. Paste it wherever you like"); tell(btn.textContent); return; } catch (e) {}
  $("shareBox").innerHTML = `<p class="status">${H("Copy this and send it:")}</p><p class="share">${esc(text)}</p>`;
}

function setStatus(m) { saveMsg = m; const s = $("status"); if (s) s.textContent = m; }

/* keeps a finished quiz or a change in the saved list, and inside Claude in the shared list */
async function record(extra, saving, saved, local) {
  const t = now(), real = Date.now();
  const entry = {id: real + "-" + Math.random().toString(36).slice(2, 7), plan: plan.id, createdAt: real, when: LANG.stamp(t),
    picks: done.map(x => ({slot: x.slot, id: x.option.id, name: x.option.name})), ...extra};
  store.history.unshift(entry); store.history = store.history.slice(0, 30); persist();
  saveMsg = T(claudeApi() ? saving : local);
  if (!claudeApi()) return;
  const lost = T("Couldn't save right now. Tap Copy this day to keep it."), timer = setTimeout(() => setStatus(lost), 10000);
  const db = await getDb();
  if (!db) { clearTimeout(timer); return setStatus(lost); }
  try { const {id, ...data} = entry; await db.collection("results").doc(id).set(data); clearTimeout(timer); setStatus(T(saved)); }
  catch (e) { clearTimeout(timer); setStatus(lost); }
}

async function finish() {
  shownLit = 0;
  view.innerHTML = `<div class="wrap"><p class="lead">${H("Bubutchki is planning your day...")}</p></div>`;
  tell(T("Bubutchki is planning your day..."));
  await Promise.all([loadSlots(), loadWeather()]);
  tick();
  // the questions the forecast answers get its newest answer, and don't count as something he said
  const sky = Planner.auto(plan);
  Object.keys(plan.auto).forEach(i => { if (sky[i] != null) plan.auto[i] = sky[i]; picks[i] = plan.auto[i]; });
  plan.unsaid = {...plan.auto};
  // questions he didn't get, or answers about a meal out that he now has food for, don't count
  const got = asked(plan);
  picks = plan.questions.map((q, i) => plan.auto[i] != null || (got.includes(i) && picks[i] != null && Planner.foodOk(q.a[picks[i]], plan)) ? picks[i] : null);
  plan.ate = Planner.ate(plan, picks);
  const rt = retaking();
  const day = Planner.best(plan, picks, onDay() ? {now: Planner.mins(clock(now())), keep: rt ? rt.keep : []} : {});
  if (!day.length || (rt && day.every(x => rt.keep.some(k => k.id === x.option.id)))) {
    // nothing new fits at this time of day: keep the day he had
    if (rt) return stays(rt);
    view.innerHTML = `<div class="wrap"><p class="lead">${H("Nothing fits at this time of day any more. Bubutchki hopes it was a good one.")}</p><div class="row"><a class="btn" href="#where">${H("Pick another day")}</a></div></div>`;
    return;
  }
  done = day;
  store.last[plan.id] = picks.slice(); store.days[plan.id] = pack(done); delete store.changes[plan.id]; store.auto[plan.id] = plan.unsaid; persist();
  record({answers: (plan.food.length ? [{q: "Food where you're staying:", a: mealsSaid(plan.food)}] : [])
      .concat(picks.map((ai, qi) => ai == null ? null : {q: plan.unsaid[qi] != null ? "From the forecast:" : Planner.ask(plan.questions[qi], plan), a: Planner.say(plan.questions[qi].a[ai], plan)}).filter(Boolean))},
    "Saving your day...", "Saved.", "Your day is saved on this phone.");
  F.done(); go(plan.id);
}

function listHTML(items) {
  return items.map(v => { const pl = planFor(v.plan), lab = s => ((pl && pl.slots.find(x => x.id === s)) || {}).label || s;
    return `<li><h2>${esc(v.when)}${v.change ? ` <span class="badge">${H("Change of plans")}</span>` : ""}${v.film ? ` <span class="badge">${H("Film")}</span>` : ""}</h2>
    ${pl ? `<p class="said">${H("For {day} in {city}", {day: esc(pl.day), city: esc(cityName(pl))})}</p>` : ""}
    ${v.film ? `<p class="said">${tx(v.film.replace(/ \(\d{4}\)$/, ""))}${esc((/ \(\d{4}\)$/.exec(v.film) || [""])[0])}</p>` : ""}
    ${v.change ? `<p class="said">${esc(v.change)}</p>` : ""}
    ${(v.picks || []).map(p => `<div><b>${tx(lab(p.slot))}:</b> ${tx(p.name)}</div>`).join("")}
    ${(v.off || []).map(n => `<div><b>${H("Off the plan:")}</b> ${tx(n)}</div>`).join("")}
    ${(v.answers || []).length ? `<details><summary>${H("The answers")}</summary>${v.answers.map(a => `<div>${tx(a.q)} <b>${tx(a.a)}</b></div>`).join("")}</details>` : ""}
    <button type="button" class="link" data-del="${esc(v.id)}">${H("Remove")}${about(esc(v.when))}</button></li>`; }).join("");
}
function bindRemove(list, remove) {
  list.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", async () => {
    F.tap();
    if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = T("Tap again to remove"); tell(b.textContent); return; }
    try { await remove(b.dataset.del); } catch (e) { b.textContent = T("Couldn't remove"); tell(b.textContent); }
  }));
}

async function saved() {
  showReplan(false); shownIn = "results";
  hero(T("Saved answers"), T("Every finished quiz and change of plans, newest first."), true); drawBulbs(plan ? nq() : 0);
  view.innerHTML = `<div class="wrap"><p class="lead" id="sstat">${H("Loading...")}</p><ul class="saved" id="list" role="list"></ul><div class="row">${backLink()}</div></div>`;
  const db = await getDb();
  if (!db) {
    const paint = () => {
      const list = $("list"); if (!list) return;
      $("sstat").textContent = T(store.history.length ? "Saved on this phone only." : "Nothing saved on this phone yet.");
      list.innerHTML = listHTML(store.history);
      bindRemove(list, id => { store.history = store.history.filter(h => h.id !== id); persist(); paint(); });
    };
    return paint();
  }
  const timer = setTimeout(() => { const s = $("sstat"); if (s) s.textContent = T("Saved answers aren't loading. Try again later."); }, 10000);
  if (unsub) unsub();
  unsub = db.collection("results").orderBy("createdAt", "desc").limit(30).onSnapshot(snap => {
    clearTimeout(timer); const list = $("list"); if (!list) return;
    $("sstat").textContent = snap.docs.length ? "" : T("Nothing saved yet.");
    list.innerHTML = listHTML(snap.docs.map(d => ({...d.data(), id: d.id})));
    bindRemove(list, id => db.collection("results").doc(id).delete());
  }, () => { clearTimeout(timer); const s = $("sstat"); if (s) s.textContent = T("Saved answers can't be shown with your access."); });
}

function restore() {
  const last = store.last[plan.id];
  // answers saved before a question was added at the end still count; the new question just has no answer, and neither
  // has one he didn't get (null)
  if (Array.isArray(last) && last.some(a => a != null) && last.length <= plan.questions.length && last.every((a, i) => a == null || plan.questions[i].a[a])) {
    picks = last.slice(); plan.unsaid = store.auto[plan.id] || {}; plan.ate = Planner.ate(plan, picks);
    const sky = Planner.auto(plan); Object.keys(plan.unsaid).forEach(i => { if (sky[i] != null) picks[i] = sky[i]; });
    done = currentDay();
    saveMsg = claudeApi() ? "" : T("Saved on this phone.");
  }
}
// the way back from a page that isn't part of a day: to the day, the quiz or the calendar
const home = () => plan ? plan.id : "where";
const backText = () => T(!plan ? "Back to the calendar" : done ? "Back to your day" : "Back to the quiz");
const backLink = () => `<a class="btn" href="#${esc(home())}">${esc(backText())}</a>`;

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

/* things they need to do on the way: a supermarket, a pharmacy, cash (needs.js). errands.js finds the closest one that's
   open when they pass by, and it goes into the day as a small stop. store.needs keeps, per day, what they need, the place,
   the time and between which stops it is. When the day changes, it's looked for again. */
const NEEDS = window.NEEDS || {kinds: []};
const needsNow = () => store.needs[plan.id] || [];
const placeOf = id => Errands.city(plan.city).places.find(p => p.id === id) || null;
function needBox() {
  if (plan.past || !NEEDS.kinds.length) return "";
  const on = needsNow().map(n => n.kind);
  return `<section class="part"><h2 class="cityhead" id="needhead">${H("Anything you need to get done?")}</h2>
    <div class="moods" role="group" aria-labelledby="needhead">${NEEDS.kinds.map(k => `<button type="button" class="chip tick" data-need="${esc(k.id)}" aria-pressed="${on.includes(k.id)}">${tx(k.t)}</button>`).join("")}</div>
    <p class="status" id="needmsg"></p></section>`;
}
function wantNeed(kind, on) {
  const list = needsNow().filter(n => n.kind !== kind); if (on) list.push({kind, off: []});
  if (list.length) store.needs[plan.id] = list; else delete store.needs[plan.id];
  persist();
}
// a word from the search that means one of them
const needKind = raw => { const w = raw.map(norm).join(" "); const k = plan.past ? null : NEEDS.kinds.find(k => k.words.some(x => norm(x) === w || (raw.length < 4 && raw.some(r => r === norm(x))))); return k ? k.id : ""; };
/* the stops of the day as errands.js wants them. Where a stop is: its own spot (ll), or the middle of the old town */
const middle = () => (CITIES[plan.city] || {}).ll || null;
function errandStops(day) {
  return day.map((x, i) => { const o = x.option, [a, b] = span(x), loop = i ? loopOf(o, day[i - 1].option) : null;
    return {id: o.id, name: o.name, a, b, ll: o.home ? null : o.ll || (loop && day[i - 1].option.ll) || (o.drive ? null : middle()), home: !!o.home, drive: o.drive, side: o.side, settled: Planner.settles(plan.slots.find(s => s.id === x.slot), o)}; });
}
const errandOpt = () => { const w = Planner.walks(plan); return {now: nowMins(), by: modeNow().id, way: Math.min(25, w.way)}; };
/* the day with everything in it: his stops, the extra ones from the search, and what they need to do */
let unplaced = [];
function withAll(day) {
  let all = withExtras(day); unplaced = [];
  if (plan.past && !needsNow().length) return all;
  let moved = false;
  needsNow().forEach(n => {
    const K = Errands.kind(n.kind); if (!K) return;
    const fits = e => { const a = Planner.mins(e.at), b = a + K.stay; return !all.some(y => { const [c, d] = span(y); return a < d && b > c; }); };
    const around = at => { const t = Planner.mins(at), before = all.filter(x => span(x)[0] <= t).pop(), after = all.find(x => span(x)[0] > t); return [before && before.option.id, after && after.option.id].join(">"); };
    // what's in the day already stays, as long as it's between the same stops, or its time has come
    let place = n.at && (n.id && n.id.startsWith("near-") ? {id: n.id, kind: n.kind, usual: true} : placeOf(n.id));
    if (place && !(fits(n) && (n.early || n.around === around(n.at) || (onDay() && Planner.mins(n.at) <= nowMins()) || plan.past))) place = null;
    if (!place && !plan.past) {
      const found = Errands.find(plan, n.kind, errandStops(all), errandOpt()).filter(h => !(n.off || []).includes(h.place.id))[0];
      ["id", "at", "around", "near", "before", "by", "mins", "until", "always", "ask", "unknown", "early"].forEach(k => delete n[k]);
      if (found) { place = found.place; Object.assign(n, {id: found.place.id, at: Errands.hhmm(found.at), near: found.near.id, before: found.before, by: found.by, mins: found.mins, until: found.until, always: found.always, ask: found.ask, unknown: found.unknown}); n.around = around(n.at); }
      moved = true;
    }
    if (!place) { unplaced.push(n); return; }
    const near = all.find(x => x.option.id === n.near), o = near && near.option, far = o && (o.drive || 0) >= 10;
    all = all.concat({slot: "need-" + n.kind, need: n, reasons: [], pairWhy: "", changed: "", option: {id: "need-" + n.kind, name: place.usual ? K.t : place.name, where: place.where || "", place, kind: "need", stay: K.stay, about: true, at: {["need-" + n.kind]: n.at},
      maps: place.usual ? "" : place.maps, ...(far ? {drive: o.drive, side: o.side} : {})}}).sort((x, y) => span(x)[0] - span(y)[0]);
  });
  if (moved) persist();
  return all;
}
const nameOf = id => { const n = /^need-/.test(id) && needsNow().find(y => "need-" + y.kind === id); if (n) return T((placeOf(n.id) || Errands.kind(n.kind)).name || Errands.kind(n.kind).t); const o = lib().concat(extrasNow()).find(x => x.id === id); return o ? short(o) : ""; };
// what Google Maps finds near a stop, or, without one, near the phone
const nearLink = (K, id) => { const o = lib().concat(extrasNow()).find(x => x.id === id); return "https://www.google.com/maps/search/?" + new URLSearchParams({api: "1", query: o ? `${K.search} near ${o.maps || o.where}` : K.search}); };
// "About 5 minutes on foot from the market"
const needWay = n => { if (!n.near) return ""; const v = {n: Math.max(2, n.mins || 0), name: nameOf(n.near)};
  return !n.mins ? T("Close to {name}.", v) : T(n.by === "car" ? (n.before ? "About {n} minutes by car to {name}." : "About {n} minutes by car from {name}.") : n.by === "transit" ? (n.before ? "About {n} minutes by public transport to {name}." : "About {n} minutes by public transport from {name}.")
    : n.before ? "About {n} minutes on foot to {name}." : "About {n} minutes on foot from {name}.", v); };
const needHours = n => { const p = placeOf(n.id), call = p && p.tel ? " " + T("Call first: {tel}.", {tel: p.tel}) : "";
  return n.early ? T("It opens at {time}.", {time: n.at}) : n.always ? T("Open day and night.") : n.until ? T("Open until {time}.", {time: Errands.hhmm(n.until)}) : n.ask ? T("Its hours on that day weren't published.") + call : n.unknown ? T("Its opening hours weren't published, so check before you go.") + call : ""; };
function needCard(x) {
  const n = x.need, K = Errands.kind(n.kind), o = x.option, p = o.place, m = MODES.find(y => y.id === n.by) || modeNow(), name = tx(o.name), link = p.usual ? nearLink(K, n.near) : "", prev = n.before ? "" : (lib().find(y => y.id === n.near) || {}).maps || "";
  const L = (Errands.city(plan.city).links || {})[n.kind], hours = needHours(n);
  return `<li class="stop errand" data-stop="${esc(o.id)}">${timeBox(n.at, true)}
    <article class="card"><p class="slot">${H("To get done")}<span class="badge soft">${tx(K.t)}</span></p>${heading(name, n.at, true, "")}${p.where ? `<p class="where">${tx(p.where)}</p>` : ""}
    <div class="go">${m.icon}<div>${n.near ? `<p>${esc(needWay(n))}</p>` : ""}<p>${p.usual ? `<a href="${esc(link)}" target="_blank" rel="noopener">${H("The closest one in Google Maps")}</a>` : mapsLink(mapsUrl(m.maps, prev, p.maps), "Directions in Google Maps", o.name)}</p></div></div>
    ${hours || p.t ? `<p>${esc(hours)}${p.t ? ` ${tx(p.t)}` : ""}</p>` : ""}${p.usual && !n.always ? `<p>${H("Most of them are open then.")}</p>` : ""}
    ${L ? `<p class="more"><a href="${esc(L.href)}" target="_blank" rel="noopener">${tx(L.t)}</a></p>` : ""}
    <div class="row tight"><button type="button" class="btn slim" data-other="${esc(n.kind)}">${H("Another one")}${about(name)}</button><button type="button" class="link" data-unneed="${esc(n.kind)}">${H("Take it off my day")}${about(name)}</button></div></article></li>`;
}
// what doesn't fit anywhere, and why, with a page that knows more
function unplacedText(n) {
  const K = Errands.kind(n.kind), C = Errands.city(plan.city), why = (C.none || {})[n.kind];
  return {t: (n.off || []).length ? T("No other place for {what} fits into this day.", {what: T(K.a)}) : T("{what} doesn't fit into this day.", {what: cap(T(K.a))}) + (why ? " " + T(why) : ""), link: (C.links || {})[n.kind] || null};
}
const needNotes = () => unplaced.map(n => { const u = unplacedText(n); return `<div class="note"><p>${esc(u.t)}</p>${u.link ? `<p><a href="${esc(u.link.href)}" target="_blank" rel="noopener">${tx(u.link.t)}</a></p>` : ""}<button type="button" class="link" data-unneed="${esc(n.kind)}">${H("Take it off my list")}${about(tx(Errands.kind(n.kind).t))}</button></div>`; }).join("");
// where it is now, in one sentence
function needSaid(kind) {
  const n = needsNow().find(y => y.kind === kind), day = withAll(done), i = day.findIndex(x => x.need && x.need.kind === kind);
  if (!n) return "";
  if (i < 0) return unplacedText(n).t;
  return T("{name} is in your day now, {when}.", {name: T(day[i].option.name), when: T("at about {time}", {time: n.at})}) + " " + needWay(n);
}
// on a planned day, under "Adjust"
function needOnDay(kind, on) {
  wantNeed(kind, on); if (on) F.done(); else F.back();
  const b = view.querySelector(`[data-need="${kind}"]`); if (b) b.setAttribute("aria-pressed", String(on));
  say2("needmsg", on ? needSaid(kind) : T("{name} is off your day.", {name: T(Errands.kind(kind).t)}));
}
function bindNeeds() {
  view.querySelectorAll("[data-unneed]").forEach(b => b.addEventListener("click", () => {
    const k = Errands.kind(b.dataset.unneed); F.back(); wantNeed(k.id, false); result(); $("hTitle").focus({preventScroll: true}); tell(T("{name} is off your day.", {name: T(k.t)}));
  }));
  view.querySelectorAll("[data-other]").forEach(b => b.addEventListener("click", () => {
    const kind = b.dataset.other, n = needsNow().find(y => y.kind === kind); if (!n) return;
    F.tap(); n.off = (n.off || []).concat(n.id); n.at = ""; persist();
    const y = window.scrollY; result(); window.scrollTo(0, y);
    const c = view.querySelector(`[data-stop="need-${kind}"] h2`); if (c) toStop("need-" + kind); else { window.scrollTo({top: 0}); $("hTitle").focus({preventScroll: true}); }
    tell(needSaid(kind));
  }));
}

/* breakfast when nobody said there's food where they're staying: both ways are on the card, eating in, with the supermarket
   to get it from, and going out to a café. Whichever isn't the plan has a button. */
const breakfastOf = x => { const s = plan.slots.find(y => y.id === x.slot) || {}; return ["breakfast", "brunch"].includes(s.meal) && !plan.past && !Planner.has(plan, s.meal) ? s.meal : ""; };
function cafeFor(x) {
  const P = Planner.prepare(plan), t = Planner.tally(P, picks), nm = nowMins();
  return P.options.filter(o => o.eats && o.slots.includes(x.slot) && !(nm != null && Planner.mins(o.at[x.slot]) < nm + 20)).map(o => [Planner.points(o, t, x.slot), o]).sort((a, b) => b[0] - a[0]).map(y => y[1])[0] || null;
}
function waysBox(x) {
  const meal = breakfastOf(x), o = x.option, at = o.at[x.slot]; if (!meal || (onDay() && Planner.mins(at) <= nowMins())) return "";
  const s = Errands.supplies(plan, dayOf(now()), nowMins(), o.home ? null : Planner.mins(at)), out = o.home ? cafeFor(x) : o;
  if (!s && !out) return "";
  const shop = s && `${s.usual ? H("You'd need to get it first. Most supermarkets open at {time} that morning.", {time: Errands.hhmm(s.from)}) : s.morning ? H("You'd need to get it first: {shop}, {where}, opens at {time} that morning.", {shop: `<b>${tx(s.place.name)}</b>`, where: tx(s.place.where), time: Errands.hhmm(s.from)})
    : H("You'd need to get it the day before: {shop}, {where}, is open until {time} on {day}.", {shop: `<b>${tx(s.place.name)}</b>`, where: tx(s.place.where), time: Errands.hhmm(s.until), day: esc(LANG.weekday(dateOf(s.day)))})}`;
  const dir = s && s.usual ? `<p><a href="${esc(nearLink(Errands.kind("food"), ""))}" target="_blank" rel="noopener">${H("The closest one in Google Maps")}</a></p>` : s ? `<p>${mapsLink(mapsUrl(modeNow().maps, "", s.place.maps), "Directions in Google Maps", s.place.name)}</p>` : "", now0 = `<span class="badge soft">${H("In your day")}</span>`;
  return `<div class="onnow ways"><p class="lab">${H(meal === "brunch" ? "Brunch, two ways" : "Breakfast, two ways")}</p><ol class="halves" role="list">
    <li><p class="ttl">${esc(cap(stayAt()))}${o.home ? " " + now0 : ""}</p><p>${shop || H(onDay() ? "Nobody said there's food there yet, so look what's in the kitchen first." : "Nobody said there's food there yet, so get it the day before.")}</p>${dir}${o.home ? "" : `<button type="button" class="btn slim" data-in="${esc(meal)}">${H("We'll eat in")}</button>`}</li>
    ${out ? `<li><p class="ttl">${H("Out at a café")}${o.home ? "" : " " + now0}</p><p>${H("{name}, {where}.", {name: `<b>${tx(out.name)}</b>`, where: tx(out.where)})}</p>${o.home ? `<button type="button" class="btn slim" data-out="${esc(out.id)}">${H("We'll go out")}</button>` : ""}</li>` : ""}</ol></div>`;
}
function bindWays() {
  view.querySelectorAll("[data-in]").forEach(b => b.addEventListener("click", () => {
    const meal = b.dataset.in, x = done.find(y => breakfastOf(y) === meal), s = Errands.supplies(plan, dayOf(now()), nowMins(), x && !x.option.home ? Planner.mins(x.option.at[x.slot]) : null);
    foodOnDay(meal, true);
    // the shopping goes into the day before, if that's when it has to happen
    if (s && s.day) { const id = plan.city + "-" + s.day, list = store.needs[id] || (store.needs[id] = []); if (!list.some(n => n.kind === "food")) list.push({kind: "food", off: []}); persist(); }
    else if (s) { const list = needsNow().filter(n => n.kind !== "food"); list.push({kind: "food", off: [], id: s.usual ? "near-home" : s.place.id, at: Errands.hhmm(Math.max(s.from, 480)), near: "", by: "car", until: null, early: true}); store.needs[plan.id] = list; persist(); }
    result(); toMeal(meal);
    tell(s && s.day ? T("Breakfast is where you're staying now, and a supermarket is on your list for {day}.", {day: dayName(s.day)}) : T("Breakfast is where you're staying now."));
  }));
  view.querySelectorAll("[data-out]").forEach(b => b.addEventListener("click", () => {
    const nowM = nowMins(), soon = nowM == null ? -1 : nowM + 20, cur = done.map(x => ({slot: x.slot, id: x.option.id, at: x.option.at[x.slot], reasons: x.reasons, pairWhy: x.pairWhy, done: Planner.mins(x.option.at[x.slot]) < soon}));
    const next = Planner.swapIn(plan, picks, cur, b.dataset.out, nowM); if (!next) return tell(T("Nothing else fits at this time of day, so your day stays as it is."));
    apply(next, [], {out: true, pick: (lib().find(o => o.id === b.dataset.out) || {}).name}, b.dataset.out);
  }));
}
const toMeal = meal => { const x = done.find(y => (plan.slots.find(s => s.id === y.slot) || {}).meal === meal); if (x) toStop(x.option.id); };

/* getting the app on his phone. Android offers its own install button; on an iPhone it goes through Safari's
   Share menu. Inside Claude it can't be installed, so the button opens the Day Planner's own page. */
const SITE = "https://louenahasani.github.io/bubutchki-plans/";
let installPrompt = null;
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(navigator.userAgent);
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installPrompt = e; if (location.hash === "#install") installView(); });
addEventListener("appinstalled", () => { installPrompt = null; if (location.hash === "#install") installView(); });
function installView() {
  showReplan(false); shownIn = "install";
  hero(T("Get the app"), T("Put Bubutchki's Day Planner on your home screen. It opens like an app and keeps working without internet."));
  drawBulbs(plan && done ? nq() : 0); if (cat) cat.dataset.face = "happy";
  const steps = list => `<ol>${list.map(x => `<li>${H(x, {b: "<b>", _b: "</b>"})}</li>`).join("")}</ol>`;
  const ios = `<section class="${isIOS ? "mine" : ""}"><h2>${H("On iPhone or iPad")}</h2>${steps(["Open this page in Safari.", "Tap the Share button, the square with an arrow pointing up. If you only see three dots, tap them first.",
      "Tap {b}Add to Home Screen{_b}. You may have to scroll down or tap {b}More{_b} to find it.", "Tap {b}Add{_b}. Bubutchki appears on your home screen."])}
      <p>${H("The app on an iPhone doesn't see answers given in Safari, so take the quiz in the app.")}</p></section>`;
  const and = `<section class="${isAndroid ? "mine" : ""}"><h2>${H("On Android")}</h2>${installPrompt
    ? `<p>${H("Tap the button and confirm.")}</p><button type="button" class="btn gold" id="doinstall">${H("Install the app")}</button>`
    : steps(["Open this page in Chrome.", "Tap the menu, the three dots at the top right.", "Tap {b}Install app{_b} or {b}Add to Home screen{_b}.", "Confirm. Bubutchki appears on your home screen."])}</section>`;
  view.innerHTML = `<div class="wrap">
    ${standalone() ? `<div class="note"><p><b>${H("You're already in the app.")}</b></p></div>` : ""}
    ${claudeApi() && !standalone() ? `<div class="note"><p>${H("It can't be installed from inside Claude. {a}Open the Day Planner's own page{_a} on the phone and follow the steps there.", {a: `<a href="${SITE}#install" target="_blank" rel="noopener">`, _a: "</a>"})}</p></div>` : ""}
    <div class="how">${isAndroid ? and + ios : ios + and}</div>
    <div class="row">${backLink()}</div></div>`;
  const b = $("doinstall");
  if (b) b.addEventListener("click", () => { F.tap(); const pr = installPrompt; pr.prompt(); pr.userChoice.finally(() => { installPrompt = null; installView(); }); });
}

/* #where: the calendar. Pick the city, then a day: today, tomorrow or any day in the month. A day that's already
   planned opens its plan. Every date has one plan, so a date planned in the other city asks first. */
let calCity = "", calMonth = "";
const monthOf = d => d.slice(0, 7);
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
  return [did.join(", "), not.length ? T("Didn't happen: {list}", {list: not.join(", ")}) : ""].filter(Boolean).join(". ");
}
function forget(id) {
  PER_DAY.forEach(k => delete store[k][id]); persist();
  if (plan && plan.id === id) { plan = null; done = null; picks = []; step = -1; }
}
const ARROW = d => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
function calendarView() {
  showReplan(false); shownIn = "where";
  hero(T("Plan a day"), T("Where and when?"));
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
    const label = [cap(dayName(d)), d === today ? T("today") : "", mine ? T("planned") : other ? T("planned in {city}", {city: cityNamed(parseId(id).city)}) : ""].filter(Boolean).join(", ");
    return `<td><button type="button" class="dbtn${d === today ? " today" : ""}${mine ? " mine" : ""}${other ? " other" : ""}" data-date="${d}" aria-label="${esc(label)}"${d === today ? ` aria-current="date"` : ""}${ok ? "" : " disabled"}><span aria-hidden="true">${Number(d.slice(8))}</span></button></td>`;
  };
  const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(`<tr>${cells.slice(i, i + 7).map(cell).join("")}</tr>`);
  const here = d => { const id = plannedOn(d); return id && parseId(id).city === calCity; };
  const quick = [[today, "Today"], [addDays(today, 1), "Tomorrow"]].filter(([d]) => canPlan(calCity, d) || here(d));
  const upcoming = plannedIds().filter(id => parseId(id).date >= today);
  const cols = Array.from({length: 7}, (_, i) => cap(LANG.weekday(new Date(2024, 0, 1 + i))));   // 1 January 2024 was a Monday
  view.innerHTML = `<div class="wrap calview">
    <h2 class="cityhead" id="cityhead">${H("Where?")}</h2>
    <div class="modes two cities" role="group" aria-labelledby="cityhead">${cities.map(c => `<button type="button" aria-pressed="${c === calCity}" data-city="${esc(c)}"><span>${esc(cityNamed(c))}</span></button>`).join("")}</div>
    <h2 class="cityhead">${H("When?")}</h2>
    ${any ? `${quick.length ? `<div class="row quick">${quick.map(([d, t]) => `<button type="button" class="btn gold" data-date="${d}">${here(d) ? H("{day}, planned", {day: H(t)}) : plannedOn(d) ? H("{day}, planned in {city}", {day: H(t), city: esc(cityNamed(parseId(plannedOn(d)).city))}) : H(t)}</button>`).join("")}</div>` : ""}
    <div class="monthbar"><button type="button" class="mbtn" id="prevm" aria-label="${esc(T("Earlier month"))}"${calMonth <= monthOf(first) ? " disabled" : ""}>${ARROW("M15 5l-7 7 7 7")}</button>
      <h3 id="mlab" tabindex="-1">${esc(cap(LANG.month(new Date(y, m - 1, 1))))}</h3>
      <button type="button" class="mbtn" id="nextm" aria-label="${esc(T("Later month"))}"${calMonth >= monthOf(last) ? " disabled" : ""}>${ARROW("M9 5l7 7-7 7")}</button></div>
    <table class="cal" aria-labelledby="mlab"><thead><tr>${cols.map(x => `<th scope="col" abbr="${esc(x)}">${esc(x.slice(0, 2))}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>
    <p class="calkey"><span class="key mine"></span> ${H("Planned here")} <span class="key other"></span> ${H("Planned in the other city")}</p>`
    : `<p class="lead">${H("{city} can't be planned any more: those days are over.", {city: esc(cityNamed(calCity))})}</p>`}
    <div id="calmsg"></div>
    <h2 class="cityhead">${H("Planned days")}</h2>
    ${upcoming.length ? `<ul class="days" role="list">${upcoming.map(id => { const x = parseId(id); return `<li><a class="dayrow" href="#${esc(id)}"><span class="dname">${esc(cap(dayName(x.date)))}</span><span class="dsub">${esc(cityNamed(x.city))}: ${esc(stopsOf(id))}</span>${x.date === today ? `<span class="dtags"><span class="badge">${H("Today")}</span></span>` : ""}</a></li>`; }).join("")}</ul>`
      : `<p class="lead">${H("Nothing planned yet.")}</p>`}
    ${tripLine()}
    <div class="row"><a class="btn" href="#help">${H("How it works")}</a>${standalone() ? "" : `<a class="btn" ${claudeApi() ? `href="${SITE}#install" target="_blank" rel="noopener"` : `href="#install"`}>${H("Get the app")}</a>`}</div>
  </div>`;
  view.querySelectorAll("[data-city]").forEach(btn => btn.addEventListener("click", () => {
    if (btn.dataset.city === calCity) return;
    F.tap(); calCity = btn.dataset.city; calMonth = ""; store.city = calCity; persist(); calendarView();
    const f = view.querySelector(`[data-city="${calCity}"]`); if (f) f.focus();
  }));
  const month = n => { F.tap(); const t = new Date(y, m - 1 + n, 1); calMonth = `${t.getFullYear()}-${pad(t.getMonth() + 1)}`; calendarView(); const b = $(n < 0 ? "prevm" : "nextm"); if (b && !b.disabled) b.focus(); else $("mlab").focus(); tell($("mlab").textContent); };
  if ($("prevm")) $("prevm").addEventListener("click", () => month(-1));
  if ($("nextm")) $("nextm").addEventListener("click", () => month(1));
  view.querySelectorAll("[data-date]").forEach(btn => btn.addEventListener("click", () => { F.tap(); goDate(btn.dataset.date); }));
}
// a date in the calendar: its plan if it has one here, the quiz if it has none, a question if it's planned in the other city
function goDate(d) {
  const id = plannedOn(d), want = calCity + "-" + d;
  if (!id || id === want) return go(want);
  const box = $("calmsg");
  box.innerHTML = `<div class="note" tabindex="-1" id="calnote"><p>${H("{day} is already planned in {city}: {stops}. Every day has one plan.", {day: `<b>${esc(cap(dayName(d)))}</b>`, city: esc(cityNamed(parseId(id).city)), stops: esc(stopsOf(id))})}</p>
    <div class="row"><a class="btn gold" href="#${esc(id)}">${H("Open that plan")}</a>${canPlan(calCity, d) ? `<button type="button" class="btn" id="replace">${H("Plan it in {city} instead", {city: esc(cityNamed(calCity))})}</button>` : ""}</div></div>`;
  const r = $("replace"); if (r) r.addEventListener("click", () => { F.tap(); forget(id); go(want); });
  const n = $("calnote"); n.scrollIntoView({behavior: smooth(), block: "center"}); n.focus({preventScroll: true});
}

/* the translator, in translate.js: it gets the few things it needs from here */
function translateView() {
  showReplan(false); shownIn = "translate"; if (cat) cat.dataset.face = "open";
  const today = dayOf(now()), at = Object.keys(CITIES).find(c => (CITIES[c].dates || []).length && Planner.during(today, CITIES[c].dates)) || "munich";
  Translate.show({view, esc, hero, F, reduce: reduce.matches, tongue: CITIES[at].tongue || "", where: at === "munich" ? cityNamed(at) : T("{city}, Italy", {city: cityNamed(at)}), place: at === "munich" ? "Munich" : `${CITIES[at].name}, Italy`, claude: claudeApi(), site: SITE,
    back: backText(), home: "#" + home()});
}

/* the trip, asked once before anything else (TRIP in plans.js), and later under "About your trip" in the menu: how many
   people, the money, a car. It leaves out what doesn't suit them (suits in planner.js). */
const TRIP = window.TRIP || [];
let tans = {}, tstep = 0, tone = "", tnext = null;   // the answers so far, the question, only this one, and where to go then
const tripAsks = a => TRIP.filter(q => !q.when || Object.keys(q.when).every(k => q.when[k].includes(a[k])));
const tripSays = (q, a) => q.a.find(x => x.v === a[q.id]) || null;
function tripLine() {
  if (!store.trip) return "";
  const list = tripAsks(store.trip).map(q => (tripSays(q, store.trip) || {}).s).filter(Boolean).map(s => T(s));
  return `<p class="tripline">${H("Your trip: {list}.", {list: esc(list.join(", "))})} <a href="#trip">${H("Change it")}</a></p>`;
}
function tripView() {
  showReplan(false); shownIn = "trip"; drawBulbs(0); if (cat) cat.dataset.face = "open";
  if (store.trip && !tone) return tripList();
  const qs = tripAsks(tans), q = tone ? TRIP.find(x => x.id === tone) : qs[tstep];
  hero(T(store.trip ? "About your trip" : "First, a little about your trip"), store.trip ? "" : T("Bubutchki asks this once, so he only suggests what suits you."));
  drawBulbs(tone ? 0 : tstep);
  view.innerHTML = `<section class="wrap quiz"><h2 id="qh" tabindex="-1">${tone ? "" : `<span class="qn">${H("Question {n} of {all}", {n: tstep + 1, all: qs.length})}<span class="sr">.</span></span> `}${tx(q.q)}</h2>
    <div class="ans" role="group" aria-label="${esc(T("Answers"))}">${q.a.map((a, i) => `<button type="button" data-i="${i}"${tans[q.id] === a.v ? ` class="sel" aria-pressed="true"` : ""}>${tx(a.t)}</button>`).join("")}</div>
    <div class="row">${tone || tstep ? `<button type="button" class="link" id="back">${H(tone ? "Back" : "Back to the last question")}</button>` : ""}</div></section>`;
  view.querySelectorAll(".ans button").forEach(b => b.addEventListener("click", () => {
    tans[q.id] = q.a[+b.dataset.i].v; cheer(); F.answer(tstep);
    const now = tripAsks(tans);
    if (tone) {
      // an answer can bring another question with it, like how old the youngest is
      const open = now.find(x => tans[x.id] === undefined);
      if (open) { tone = open.id; tripView(); return $("qh").focus({preventScroll: true}); }
      keepTrip(); const was = q.id; tone = ""; tripView(); const f = view.querySelector(`[data-trip="${was}"]`); if (f) f.focus();
      return;
    }
    if (tstep < now.length - 1) { tstep++; tripView(); return $("qh").focus({preventScroll: true}); }
    keepTrip(); F.done();
    const to = tnext; tnext = null; go(to || "");
  }));
  const back = $("back"); if (back) back.addEventListener("click", () => { F.back(); if (tone) tone = ""; else tstep--; tripView(); ($("qh") || $("hTitle")).focus({preventScroll: true}); });
}
function keepTrip() {
  const a = {}; tripAsks(tans).forEach(q => { a[q.id] = tans[q.id]; });
  store.trip = {kids: "", ...a}; persist();
  // a day that's planned stays as it is; one that isn't gets its questions again
  if (plan && done) { plan.trip = store.trip; } else if (plan) { plan = withUsed(planFor(plan.id)); picks = []; step = -1; }
}
function tripList() {
  tans = {...store.trip};
  hero(T("About your trip"), T("It keeps out what doesn't suit you. Days that are planned already stay as they are."), true);
  view.innerHTML = `<div class="wrap"><ul class="days" role="list">${tripAsks(store.trip).map(q => { const a = tripSays(q, store.trip); return `<li><button type="button" class="dayrow" data-trip="${esc(q.id)}"><span class="dname">${tx(q.q)}</span><span class="dsub">${tx(a ? a.t : "")}</span><span class="dtags"><span class="badge soft">${H("Change")}</span></span></button></li>`; }).join("")}</ul>
    <div class="row">${backLink()}</div></div>`;
  view.querySelectorAll("[data-trip]").forEach(b => b.addEventListener("click", () => { F.tap(); tone = b.dataset.trip; tripView(); $("qh").focus({preventScroll: true}); }));
}

/* "How it works": the explanations, away from the day itself (HELP in help.js) */
function helpView() {
  showReplan(!!done); shownIn = "help";
  hero(T("How it works"), "", true);
  drawBulbs(plan && done ? nq() : 0); if (cat) cat.dataset.face = "open";
  const pics = {sign: SIGN, bag: BAG, menu: MENU, eye: EYE};
  view.innerHTML = `<div class="wrap">${done ? tabs("help") : ""}
    ${(window.HELP || []).map((x, i) => `<section class="how1"><h2><button type="button" aria-expanded="false" aria-controls="how${i}">${tx(x.h)}</button></h2><div id="how${i}" hidden>${x.t.map(p => `<p>${H(p, pics)}</p>`).join("")}</div></section>`).join("")}
    <div class="row">${backLink()}</div></div>`;
  view.querySelectorAll(".how1 button").forEach(b => b.addEventListener("click", () => {
    const on = b.getAttribute("aria-expanded") !== "true"; F.tap(); b.setAttribute("aria-expanded", String(on)); $(b.getAttribute("aria-controls")).hidden = !on;
  }));
}

/* the menu: a side bar with every page, the language, sound and vibration, and larger text */
const menuBtn = $("menubtn"), menuBox = $("menu");
const icon = d => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const MENU = icon(`<path d="M4 6.5h16M4 12h16M4 17.5h16"/>`), EYE = icon(`<path d="M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5"/><path d="M8 9h8M8 12.2h8M8 15.4h4.5"/>`);
const ENTRIES = () => {
  const today = plannedOn(dayOf(now())), mine = plan && done ? plan.id : today;
  return [mine ? [mine, "Your day", icon(`<circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="18" r="2.2"/><path d="M8.2 6H15a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h6.8"/>`)] : null,
    ["where", "Pick a day", icon(`<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10.5h16M8.5 3v4M15.5 3v4"/>`)],
    ["translate", "Translate a menu or a sign", EYE],
    ["trip", "About your trip", icon(`<rect x="4" y="8" width="16" height="12" rx="2.5"/><path d="M9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8M9 8v12M15 8v12"/>`)],
    ["help", "How it works", icon(`<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2.9-1.2 1.8M12 16.8v.1"/>`)],
    standalone() ? null : ["install", "Get the app", icon(`<rect x="6.5" y="3" width="11" height="18" rx="2.5"/><path d="M12 7.5v6M9.5 11l2.5 2.5 2.5-2.5"/>`)],
    ["results", "Saved answers", icon(`<path d="M5 4.5h14v15l-7-3.5-7 3.5z"/>`)]].filter(Boolean);
};
function openMenu() {
  const here = location.hash.slice(1) || (plan ? plan.id : "where");
  menuBox.innerHTML = `<div class="sidehead"><h2 id="menuhead">${H("Menu")}</h2><button type="button" class="mbtn" id="menuoff" aria-label="${esc(T("Close the menu"))}">${ARROW("M6 6l12 12M18 6L6 18")}</button></div>
    <nav aria-labelledby="menuhead"><ul role="list">${ENTRIES().map(([h, t, i]) => `<li><a href="${h === "install" && claudeApi() ? SITE + "#install" : "#" + esc(h)}"${h === "install" && claudeApi() ? ` target="_blank" rel="noopener"` : ""}${h === here ? ` aria-current="page"` : ""}>${i}<span>${H(t)}</span></a></li>`).join("")}</ul></nav>
    <div class="sideset"><button type="button" class="swit" id="feel" role="switch" aria-checked="${F.on}"><span>${H("Sound and vibration")}</span><i aria-hidden="true"></i></button>
      <button type="button" class="swit" id="bigtext" role="switch" aria-checked="${bigText}"><span>${H("Larger text")}</span><i aria-hidden="true"></i></button>
      <label for="langsel">${H("Language")}</label><select id="langsel">${Object.keys(LANG.ALL).map(k => `<option value="${k}" lang="${k}"${k === LANG.code ? " selected" : ""}>${esc(LANG.ALL[k][0])}</option>`).join("")}</select></div>`;
  if (menuBox.showModal) menuBox.showModal(); else menuBox.setAttribute("open", "");
  document.documentElement.classList.add("inmenu"); menuBtn.setAttribute("aria-expanded", "true");
  $("menuoff").addEventListener("click", () => { F.tap(); closeMenu(); });
  menuBox.querySelectorAll("nav a").forEach(a => a.addEventListener("click", () => { F.tap(); const same = a.getAttribute("href") === "#" + here; closeMenu(); if (same) arrive(); }));
  $("feel").addEventListener("click", () => { F.set(!F.on); $("feel").setAttribute("aria-checked", String(F.on)); });
  $("bigtext").addEventListener("click", () => {
    bigText = !bigText; F.tap(); showText(); $("bigtext").setAttribute("aria-checked", String(bigText));
    try { localStorage.setItem(TEXT_KEY, bigText ? "large" : "normal"); } catch (e) {}
  });
  $("langsel").addEventListener("change", e => LANG.pick(e.target.value));
}
function closeMenu() { if (!menuBox || !menuBox.hasAttribute("open")) return; if (menuBox.close) menuBox.close(); else { menuBox.removeAttribute("open"); menuClosed(); } }
function menuClosed() { document.documentElement.classList.remove("inmenu"); menuBtn.setAttribute("aria-expanded", "false"); }
if (menuBtn && menuBox) {
  menuBtn.addEventListener("click", () => { F.tap(); openMenu(); });
  menuBox.addEventListener("close", menuClosed);
  // a tap beside the side bar closes it
  menuBox.addEventListener("click", e => { if (e.target === menuBox) { const r = menuBox.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right) closeMenu(); } });
  menuBtn.setAttribute("aria-label", T("Menu")); menuBtn.title = T("Menu");
}

/* which page the address asks for */
const ANYTIME = ["install", "help", "translate", "results"];   // the pages that don't need to know the trip
function route() {
  const h = location.hash.slice(1), f = then; then = null;
  closeMenu(); tick();
  if (window.Translate && h !== "translate") Translate.hide();
  if (unsub) { unsub(); unsub = null; }
  show(h);
  if (f) f(); else arrive();
}
function show(h) {
  if (!store.trip && TRIP.length && !ANYTIME.includes(h)) { if (h !== "trip") tnext = h; if (shownIn !== "trip") { tstep = 0; tans = {}; } return tripView(); }
  if (h === "translate" && window.Translate) return translateView();
  if (h === "install") return installView();
  if (h === "results") return saved();
  if (h === "trip") { tone = ""; return tripView(); }
  if (h === "where" || h === "calendar") return calendarView();
  const p = planFor(h);
  if (p && (!plan || p.id !== plan.id)) { plan = withUsed(p); picks = []; step = -1; done = null; saveMsg = ""; shownLit = null; calCity = p.city; calMonth = ""; }
  if (plan && !done) restore();
  tick();
  if (h === "help") return helpView();
  if (!plan) return calendarView();
  if (h === "adjust" && done) return adjustView();
  if (h === "change" && done) return changeView();
  if (h === "film" && done && FILM_QUIZ && FILMS.length) { fpicks = []; fstep = 0; return filmView(); }
  if (done) return result();
  step = -1; shownIn = "start"; startView();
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
  cat.setAttribute("aria-label", T("Pet Bubutchki"));
}
if (sceneEl) sceneEl.setAttribute("aria-label", T("Bubutchki the cat in a Santa hat, sitting on a red cushion between a signpost and a cinnamon roll, under a string of Christmas lights"));
/* the signpost opens the change of plans, and the frame opens the translator */
if (replanBtn) { replanBtn.addEventListener("click", () => { F.tap(); go("change"); }); replanBtn.setAttribute("aria-label", T("Change of plans")); replanBtn.title = T("Change of plans"); }
if ($("totrans")) { $("totrans").setAttribute("aria-label", T("Translate a menu or a sign")); $("totrans").title = T("Translate a menu or a sign"); }
if ($("skip")) { $("skip").textContent = T("Skip to the page"); $("skip").addEventListener("click", e => { e.preventDefault(); $("hTitle").focus(); }); }
if ($("footline")) $("footline").innerHTML = H("Made with Bubutchki. Times and prices checked in December 2026. Weather data by {meteo}, places to get things done from {osm}.", {meteo: `<a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a>`, osm: `<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>`});

/* a new forecast while the app is open: the page before the questions or the day is drawn again, but only if
   the forecast changes something on it */
const wxState = () => plan ? JSON.stringify([forecastLine(plan), Planner.prepare(plan).weathered, done ? done.map(x => Planner.check(plan, x.option.id, x.option.at[x.slot], x.slot)) : Planner.auto(plan)]) : "";
async function newWeather() {
  const was = wxState();
  if (!(await loadWeather()) || !plan) return;
  // nothing changed for this day: only the time of the check is new
  if (wxState() === was) { const s = view.querySelector(".wxnote .src"); if (s) s.innerHTML = weatherFrom(); return; }
  if (shownIn === "day" && done) return result();
  if (shownIn !== "start" || step >= 0) return;
  picks = []; plan = withUsed(planFor(plan.id)); startView();
}
// back in the app after a while: the page before the questions goes by the time, and so does the day itself
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  if (shownIn === "start" && step < 0 && plan && !done) { if (plan.date < dayOf(now())) return go("where"); if (plan.at !== (onDay() ? nowMins() : null)) { picks = []; plan = withUsed(planFor(plan.id)); startView(); } }
  newWeather();
});

window.addEventListener("hashchange", route);
route();
loadSlots(); newWeather();

/* works offline once installed, on a normal website only */
if (!claudeApi() && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
});

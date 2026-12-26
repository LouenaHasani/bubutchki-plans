/* Checks the planner's data before it goes online: node tools/check.js
   It loads plans.js, live.js, forecast.js, weather.js and planner.js like the app does, checks them for mistakes,
   plans a sample of answer sets for each city on many dates (CITIES) to make sure each one gives a full day without
   overlaps, and lists what's on at the museums that day. Both cities are planned in four kinds of weather: the saved
   forecast, cold with snow, heavy rain, and no forecast at all. They're also planned on the day itself, at every time of
   it: nothing starts in the past or before they can get there, no question is about something that's over, and around noon
   there's lunch. Every day is also planned with food where they're
   staying, for every combination of meals, and each meal is switched on or off on the planned day. No walk may be
   longer than an hour and a half in one go, with the ways before and after it, and something longer needs a café that's
   open for a break in the middle. Whoever is back where they're staying in the afternoon or evening stays there. Every kind
   of trip (TRIP) gets full days that suit it, and the things to do on the way (needs.js) are open and fit between the
   stops. The translator gets checked too: its dictionary, its big files against their list, a few
   signs and dishes, and that everything it needs offline is in sw.js. And the languages (lang/): every text has to be in
   German, Italian and French too, with the same {names} in it. Only texts from live.js, which change every week, may still
   be in English. Exits with an error if anything is wrong. */
const path = require("path"), dir = path.join(__dirname, "..");
global.window = globalThis;
require(path.join(dir, "plans.js"));
require(path.join(dir, "live.js"));
require(path.join(dir, "forecast.js"));
require(path.join(dir, "weather.js"));
require(path.join(dir, "help.js"));
require(path.join(dir, "needs.js"));
// the free times for escape rooms; the check plans with them as if they were fresh
global.SLOTS = JSON.parse(require("fs").readFileSync(path.join(dir, "slots.json"), "utf8"));
const P = require(path.join(dir, "planner.js")), E = require(path.join(dir, "errands.js"));

const CITIES = window.CITIES || {};
const TAGS = ["art", "oldmasters", "conceptual", "design", "clever", "mystery", "story", "playful"];
const problems = [], notes = [];
const W = window.WALKS || {};
if (!(W.most > 0 && W.most <= 90)) problems.push("plans.js WALKS: most is at most 90, no walk is ever longer than an hour and a half");
if (!(W.usual > 0 && W.usual <= 60 && W.way > 0 && W.way <= W.usual)) problems.push("plans.js WALKS: usual is at most 60, and way no more than that");
const isDate = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d + "T12:00:00"));
const style = (where, text) => { if (/[!–—]/.test(text || "")) problems.push(`${where}: no exclamation marks or dashes in "${text}"`); };

const L = window.LIVE;
if (!L || !isDate(L.checked)) problems.push("live.js: checked must be a date like 2026-12-10");
// every places library: Munich's PLACES and the one for Aosta. Ids have to be unique across all of them.
const LIBS = Object.entries(CITIES).map(([k, c]) => [k, c.places || [], c.pairs || []]);
const ALL = LIBS.flatMap(l => l[1]);
// the meals of a place's city, for food where they're staying: an answer, a line or another text can depend on one
const cityOfPlace = p => Object.values(CITIES).find(c => (c.places || []).includes(p)) || {slots: []};
const mealsOf = c => (c.slots || []).map(s => s.meal).filter(Boolean);
const foodRule = (w, x, meals) => ["food", "eatOut"].forEach(k => { if (x[k] !== undefined && !meals.includes(x[k])) problems.push(`${w}: ${k} has to be a meal of its city (${meals.join(", ") || "it has none"})`); });
const altRule = (w, x, meals, key) => { if (x.alt === undefined) return; foodRule(`${w} alt`, x.alt, meals); if (!x.alt.food || !x.alt[key]) problems.push(`${w}: alt needs food and ${key}`); style(w, x.alt[key]); };
const ids = new Set();
ALL.forEach(p => { if (ids.has(p.id)) problems.push(`plans.js ${p.id}: the same id is used twice`); ids.add(p.id); });
const munichIds = new Set(PLACES.map(p => p.id));
for (const [id, v] of Object.entries((L && L.places) || {})) {
  if (!munichIds.has(id) && !ids.has(id)) problems.push(`live.js: ${id} is not a place in plans.js`);
  (v.closed || []).forEach((c, i) => {
    const w = `live.js ${id} closed ${i + 1}`;
    if (!isDate(c.from)) problems.push(`${w}: from must be a date`);
    if (c.to && !isDate(c.to)) problems.push(`${w}: to must be a date or empty`);
    if (c.to && c.from > c.to) problems.push(`${w}: ends before it starts`);
    style(w, c.why);
  });
  (v.shows || []).forEach((s, i) => {
    const w = `live.js ${id} "${s.title || "show " + (i + 1)}"`;
    if (!s.title) problems.push(`${w}: needs a title`);
    if (!isDate(s.from) || !isDate(s.to)) problems.push(`${w}: from and to must be dates`);
    else if (s.from > s.to) problems.push(`${w}: ends before it starts`);
    else if (L.checked && s.to < L.checked) notes.push(`${w} ended on ${s.to} and can be removed`);
    if (!s.what) problems.push(`${w}: needs a what line`);
    const tags = Object.entries(s.tags || {});
    if (!tags.length) problems.push(`${w}: needs tags`);
    for (const [k, n] of tags) {
      if (!TAGS.includes(k)) problems.push(`${w}: unknown tag ${k} (use ${TAGS.join(", ")})`);
      if (![1, 2, 3].includes(n)) problems.push(`${w}: tag ${k} must be 1, 2 or 3`);
    }
    style(w, s.what); style(w, s.tip);
  });
}

// plans.js: the texts, facts that only show part of the year, and pairs
const isTime = t => typeof t === "string" && /^\d{2}:\d{2}$/.test(t);
const isDay = d => typeof d === "string" && (/^\d{2}-\d{2}$/.test(d) || isDate(d));
// weather: {...} on a place or a fact. The spot has to be one of its city's, and every need one the planner knows
const spotsOf = p => (Object.values(CITIES).find(c => (c.places || []).includes(p)) || {}).spots || {};
const NEEDS = {at: "string", cold: "number", warm: "number", snow: "number", rain: "number", wind: "number", clear: "boolean", dry: "boolean", frost: "boolean", what: "string"};
const weather = (w, n, spots, fact) => {
  if (n === undefined) return;
  if (!spots[n.at]) problems.push(`${w}: weather needs at, one of the spots of its city`);
  Object.entries(n).forEach(([k, v]) => { if (typeof v !== NEEDS[k]) problems.push(`${w}: weather ${k} isn't known or isn't a ${NEEDS[k]}`); });
  if (!fact && ["cold", "warm", "snow", "wind"].some(k => n[k] !== undefined) && !n.what) problems.push(`${w}: weather needs what, for the reason it gives`);
  style(w, n.what);
};
for (const p of ALL) {
  const w = `plans.js ${p.id}`;
  [p.name, p.where, p.pitch].forEach(t => style(w, t));
  // minutes by car from where you stay, and which way up or down the valley
  if (p.drive !== undefined && !(p.drive >= 0)) problems.push(`${w}: drive must be minutes, 0 or more`);
  if (p.side !== undefined && !["west", "east", "south", "north"].includes(p.side)) problems.push(`${w}: side must be west, east, south or north`);
  if (p.drive > 0 && !p.side) problems.push(`${w}: a place with a drive needs a side`);
  weather(w, p.weather, spotsOf(p));
  // the latest start of its own, a break over midday, and the place it also is
  Object.entries(p.last || {}).forEach(([k, t]) => { if (!p.slots.includes(k) || !isTime(t)) problems.push(`${w}: last needs one of its slots and a time, like {evening: "22:30"}`); });
  [p.open || {}].concat((p.open || {}).periods || []).filter(x => x.break).forEach(x => (Array.isArray(x.break) ? [x.break] : Object.values(x.break).filter(Boolean)).forEach(b => { if (b.length !== 2 || !b.every(isTime) || b[0] >= b[1]) problems.push(`${w}: break needs from and to, like ["12:30", "14:00"]`); }));
  if (p.same && !ids.has(p.same)) problems.push(`${w}: same must be an id from PLACES`);
  if (p.fed !== undefined && p.fed !== true) problems.push(`${w}: fed is true or left out`);
  const C = cityOfPlace(p), meals = mealsOf(C), mealSlots = p.slots.filter(sl => (C.slots.find(x => x.id === sl) || {}).meal);
  if (p.eats && !mealSlots.length) problems.push(`${w}: eats is for a place you go to for a meal, and none of its slots has one`);
  if (p.kitchen && (!p.home || mealSlots.length !== p.slots.length)) problems.push(`${w}: kitchen is for a meal at home, so it needs home: true and only slots with a meal`);
  if (p.eats && p.home) problems.push(`${w}: a place is either a meal out (eats) or at home (home)`);
  altRule(w, p, meals, "pitch");
  // walks: an hour at most, and anything over an hour and a half never comes up (WALKS)
  if (p.onFoot !== undefined && !(p.onFoot > 0)) problems.push(`${w}: onFoot must be minutes`);
  if (p.onFoot > W.usual && p.onFoot <= W.most && !p.pause) problems.push(`${w}: ${p.onFoot} minutes on foot is too long, a walk takes ${W.usual} at most`);
  if (p.onFoot > W.most) notes.push(`${p.name}: ${p.onFoot} minutes on foot, so it never comes up`);
  // something longer with a break in the middle: the halves add up, and there's a café open for it all week
  if (p.pause !== undefined) {
    const b = p.pause, rest = p.stay - b.after - b.mins, longer = Math.max(b.after, rest);
    if (!(b.after > 0) || !(b.mins > 0) || !(rest > 0)) problems.push(`${w} pause: after and mins are minutes, and stay has to leave time for the second half`);
    else if (p.onFoot !== longer) problems.push(`${w} pause: onFoot has to be the longer half, ${longer} minutes`);
    for (const k of ["first", "then"]) { if (typeof b[k] !== "string" || !b[k]) problems.push(`${w} pause: needs ${k}, a line for that half`); style(`${w} pause`, b[k]); }
    if (!Array.isArray(b.cafes) || !b.cafes.length) problems.push(`${w} pause: needs cafes`);
    else {
      b.cafes.forEach((c, i) => { if (["name", "where", "maps", "t"].some(k => typeof c[k] !== "string" || !c[k])) problems.push(`${w} pause: café ${i + 1} needs name, where, maps and t`); [c.name, c.where, c.t].forEach(t => style(`${w} pause`, t)); });
      // Monday to Sunday in a week without holidays
      ["11", "12", "13", "14", "15", "16", "17"].forEach(n => { if (p.slots.some(sl => [].concat(p.at[sl]).every(t => !P.pauseAt(p, "2027-01-" + n, t)))) problems.push(`${w} pause: no café is open for the break on 2027-01-${n}`); });
    }
  }
  if ([].concat(p.kind || []).some(x => ["walk", "wander", "nature"].includes(x)) && !p.onFoot) problems.push(`${w}: a walk needs onFoot, how many minutes it takes on foot`);
  for (const [from, rt] of Object.entries(p.routes || {})) if (!(rt.mins > 0) || rt.mins > W.usual) problems.push(`${w} route from ${from}: needs mins, ${W.usual} at most`);
  // for the trip, the quiz at the very beginning
  if (p.cost !== undefined && p.cost !== 3) problems.push(`${w}: cost is 3 for a place that costs a lot, or left out`);
  if (p.age !== undefined && !(p.age > 0 && p.age <= 18)) problems.push(`${w}: age is the youngest who may come`);
  ["two", "small", "cat"].forEach(k => { if (p[k] !== undefined && p[k] !== true) problems.push(`${w}: ${k} is true or left out`); });
  if (p.bus !== undefined && !(typeof p.bus === "string" && p.drive >= 10)) problems.push(`${w}: bus is the line on how to get there without a car, for a place out of town`);
  style(w, p.bus); style(w, p.short);
  if (!C.home && p.maps && !(Array.isArray(p.ll) && p.ll.length === 2 && Math.abs(p.ll[0] - 48.14) < 0.15 && Math.abs(p.ll[1] - 11.57) < 0.25)) problems.push(`${w}: needs ll, [latitude, longitude] in Munich, to know how long the way there takes on foot`);
  if (C.home && p.maps && !(Array.isArray(p.ll) && p.ll[0] > 45.5 && p.ll[0] < 45.95 && p.ll[1] > 6.8 && p.ll[1] < 7.95)) problems.push(`${w}: needs ll, [latitude, longitude] in the Aosta valley, to find the closest pharmacy`);
  for (const [sl, t] of Object.entries(p.notFor || {})) { if (!C.slots.some(x => x.id === sl) || p.slots.includes(sl)) problems.push(`${w} notFor: ${sl} has to be a part of the day it doesn't come up in`); style(w, t); }
  (p.facts || []).forEach((f, i) => {
    if (typeof f === "string") return style(w, f);
    weather(`${w} fact ${i + 1}`, f.weather, spotsOf(p), true);
    if (!f || !f.t) return problems.push(`${w} fact ${i + 1}: needs t, the line itself`);
    style(w, f.t);
    if (f.mode !== undefined && !["car", "transit", "walk"].includes(f.mode)) problems.push(`${w} fact ${i + 1}: mode must be car, transit or walk`);
    foodRule(`${w} fact ${i + 1}`, f, meals);
    if (["dates", "mode", "weather", "food", "eatOut"].every(k => f[k] === undefined)) problems.push(`${w} fact ${i + 1}: needs dates, a mode, weather, food or eatOut, or just write the line as text`);
    if (f.dates !== undefined && (!Array.isArray(f.dates) || !f.dates.length || !f.dates.every(r => Array.isArray(r) && r.length === 2 && r.every(isDay))))
      problems.push(`${w} fact ${i + 1}: dates must be a list like [["11-16", "12-22"]]`);
  });
  // the address Google Maps gets: every place you go out to needs one; the walk uses its routes instead
  if (p.maps !== undefined && (typeof p.maps !== "string" || !p.maps.trim())) problems.push(`${w}: maps must be an address`);
  for (const [from, rt] of Object.entries(p.routes || {})) {
    if (!ids.has(from)) problems.push(`${w} route from ${from}: not a place in PLACES`);
    [rt.title, rt.from, rt.path, rt.length].forEach(t => style(`${w} route from ${from}`, t));
    if (typeof rt.start !== "string" || !rt.start) problems.push(`${w} route from ${from}: needs start, the address Google Maps starts the loop at`);
    if (rt.via !== undefined && (!Array.isArray(rt.via) || rt.via.length > 3)) problems.push(`${w} route from ${from}: via is a list of at most 3 places, as many as Google Maps takes on a phone`);
  }
}
// the extra stops for the search
const extraIds = new Set();
for (const e of window.EXTRAS || []) {
  const w = `plans.js extra ${e.id}`;
  if (!e.id || extraIds.has(e.id) || ids.has(e.id)) problems.push(`${w}: needs its own id, not one from PLACES`);
  extraIds.add(e.id);
  for (const k of ["name", "where", "maps", "pitch"]) if (typeof e[k] !== "string" || !e[k]) problems.push(`${w}: needs ${k}`);
  [e.name, e.where, e.pitch].concat((e.facts || []).map(f => typeof f === "string" ? f : f.t)).forEach(x => style(w, x));
  (e.facts || []).forEach((f, i) => { if (typeof f !== "string" && !["car", "transit", "walk"].includes(f.mode) && !f.dates) problems.push(`${w} fact ${i + 1}: needs dates or a mode`); });
  if (!(e.stay > 0)) problems.push(`${w}: stay must be minutes`);
  if (!Array.isArray(e.ll)) problems.push(`${w}: needs ll, [latitude, longitude], to know how long the way there takes on foot`);
  if (e.same && !ids.has(e.same)) problems.push(`${w}: same must be an id from PLACES`);
  if (!Array.isArray(e.words)) problems.push(`${w}: words must be a list`);
  for (const [id, line] of Object.entries(e.near || {})) { if (!ids.has(id)) problems.push(`${w} near: ${id} is not a place in PLACES`); style(w, line); }
}
for (const [k, list] of Object.entries(window.SEARCH_WORDS || {})) if (!Array.isArray(list) || list.some(x => typeof x !== "string" || x !== x.toLowerCase())) problems.push(`plans.js SEARCH_WORDS ${k}: a list of words in small letters`);

for (const [name, list, pairs] of LIBS) for (const p of pairs) {
  const own = new Set(list.map(x => x.id));
  if (!own.has(p.a) || !own.has(p.b)) problems.push(`plans.js pair ${p.a} > ${p.b}: not a place in ${name}`);
  // why is the line for going by car; transit and walk are the lines for the other two ways
  [p.why, p.transit, p.walk].filter(t => t !== undefined).forEach(t => style(`plans.js pair ${p.a} > ${p.b}`, t));
}
// the cities: their texts, slots, questions and answers, the days with lines of their own, and bookings
const isRanges = r => Array.isArray(r) && r.length && r.every(x => Array.isArray(x) && x.length === 2 && x.every(isDay));
const DAYKEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
for (const [k, c] of Object.entries(CITIES)) {
  const w = `plans.js city ${k}`, lib = new Set((c.places || []).map(x => x.id));
  if (!c.name || !Array.isArray(c.places) || !c.places.length || !Array.isArray(c.slots) || !Array.isArray(c.questions)) { problems.push(`${w}: needs name, places, slots and questions`); continue; }
  style(w, c.name);
  if (c.dates !== undefined && !isRanges(c.dates)) problems.push(`${w}: dates must be a list like [["2026-12-24", "2027-01-01"]]`);
  if (c.modes !== undefined && (!Array.isArray(c.modes) || !c.modes.length || c.modes.some(m => !["car", "transit", "walk"].includes(m)))) problems.push(`${w}: modes is a list of car, transit and walk`);
  const when = (x, ww) => { if (x.dates !== undefined && !isRanges(x.dates)) problems.push(`${ww}: dates must be a list like [["11-15", "01-06"]]`); if (x.not !== undefined && !isRanges(x.not)) problems.push(`${ww}: not must be a list like [["01-01", "01-01"]]`); };
  c.slots.forEach(sl => { if (!sl.id || !sl.label) problems.push(`${w}: every slot needs an id and a label`); style(w, sl.label); when(sl, `${w} slot ${sl.id}`); if (sl.until !== undefined && !isTime(sl.until)) problems.push(`${w} slot ${sl.id}: until must be a time like 11:45`);
    if (sl.start !== undefined && (!isTime(sl.start) || !sl.kitchen)) problems.push(`${w} slot ${sl.id}: start is a time like 12:00, on the slot for lunch`); });
  for (const [id, x] of Object.entries(c.spots || {})) { if (!x.name || ![x.lat, x.lon, x.m].every(Number.isFinite)) problems.push(`${w} spot ${id}: needs name, lat, lon and m`); style(`${w} spot ${id}`, x.name); }
  (c.show || []).forEach(id => { if (!(c.spots || {})[id]) problems.push(`${w} show: ${id} isn't one of its spots`); });
  const slotIds = new Set(c.slots.map(sl => sl.id)), meals = mealsOf(c);
  // food where they're staying: every meal you can go out for needs a version at home, and lunch at home its time
  if (meals.length && !c.where) problems.push(`${w}: needs where, like "at the flat", to talk about the food there`);
  style(w, c.where);
  c.slots.forEach(sl => {
    if (sl.after !== undefined && !meals.includes(sl.after)) problems.push(`${w} slot ${sl.id}: after has to be a meal`);
    if (sl.kitchen && (!sl.meal || !sl.until)) problems.push(`${w} slot ${sl.id}: kitchen needs a meal and until`);
    if (sl.meal && (c.places || []).some(o => o.eats && o.slots.includes(sl.id)) && !(c.places || []).some(o => o.home && c.slots.some(x => x.meal === sl.meal && o.slots.includes(x.id)))) problems.push(`${w} slot ${sl.id}: nothing at home for ${sl.meal}`);
  });
  (c.places || []).forEach(o => o.slots.forEach(sl => { if (!slotIds.has(sl)) problems.push(`plans.js ${o.id}: ${k} has no ${sl} slot`); }));
  c.questions.forEach((q, i) => {
    const qw = `${w} question ${i + 1}`;
    [q.q, ...q.a.map(x => x.t)].forEach(t => style(qw, t)); when(q, qw); q.a.forEach((x, j) => when(x, `${qw} answer ${j + 1}`));
    if (q.a.filter(x => !x.dates && !x.not && !x.needs && !x.from && !x.food).length < 2 || q.a.filter(x => !x.dates && !x.not && !x.needs && !x.from && !x.eatOut).length < 2) problems.push(`${qw}: needs at least two answers that show every day, with and without food`);
    foodRule(qw, q, meals); q.a.forEach((x, j) => { foodRule(`${qw} answer ${j + 1}`, x, meals); altRule(`${qw} answer ${j + 1}`, x, meals, "t"); });
    if (q.trip !== undefined && !Object.entries(q.trip).every(([k, v]) => { const t = TRIP.find(x => x.id === k); return t && [].concat(v).every(y => t.a.some(z => z.v === y)); })) problems.push(`${qw}: trip needs answers from TRIP`);
    // by the time of the day: from, until, other words later on, and a meal they've already had
    [q].concat(q.a, q.late || []).forEach(x => ["from", "until"].forEach(k => { if (x[k] !== undefined && !isTime(x[k])) problems.push(`${qw}: ${k} must be a time like 17:00`); }));
    if (q.late !== undefined) { if (!q.late.from || !q.late.q) problems.push(`${qw}: late needs from and q`); style(qw, q.late.q); }
    q.a.forEach((x, j) => { if (x.hadnt !== undefined && !meals.includes(x.hadnt)) problems.push(`${qw} answer ${j + 1}: hadnt has to be a meal`); if (x.ate !== undefined && (!meals.includes(x.ate) || !x.from)) problems.push(`${qw} answer ${j + 1}: ate has to be a meal, and it needs from`); if (!x.ate && !x.tags) problems.push(`${qw} answer ${j + 1}: needs tags`); });
    if (q.noon !== undefined && !c.slots.some(x => x.start)) problems.push(`${qw}: noon needs a slot for lunch with a start`);
    if (q.pos !== undefined && !Number.isFinite(q.pos)) problems.push(`${qw}: pos must be a number, like 5.5 for between the sixth and the seventh`);
    if (q.slot !== undefined && !(c.slots.find(x => x.id === q.slot) || {}).until) problems.push(`${qw}: slot has to be one of the city's slots with an until`);
    q.a.forEach((x, j) => [].concat(x.needs || []).forEach(id => { if (!lib.has(id)) problems.push(`${qw} answer ${j + 1}: needs ${id}, which isn't one of its places`); }));
    if (q.sky && (!(c.spots || {})[q.sky] || !["clear", "cloud", "snow"].every(k => q.a.some(x => x.sky === k)))) problems.push(`${qw}: sky needs a spot, and answers for clear, cloud and snow`);
  });
  for (const [d, v] of Object.entries(c.days || {})) {
    const dw = `${w} days ${d}`;
    if (!DAYKEYS.includes(d) && !isDay(d)) problems.push(`${dw}: use a weekday (mon), a date in any year (12-24) or one date (2027-01-15)`);
    style(dw, v.about); style(dw, v.note);
    if (v.from !== undefined && !/^\d{2}:\d{2}$/.test(v.from)) problems.push(`${dw}: from must be a time like 11:30`);
    (v.skip || []).forEach(id => { if (!lib.has(id)) problems.push(`${dw}: skip ${id} isn't one of its places`); });
  }
  for (const [d, list] of Object.entries(c.bookings || {})) {
    if (!isDate(d)) problems.push(`${w} bookings: ${d} must be a date like 2027-01-15`);
    for (const [id, bk] of Object.entries(list || {})) {
      const o = (c.places || []).find(x => x.id === id);
      if (!o) { problems.push(`${w} bookings ${d}: ${id} isn't one of its places`); continue; }
      if (bk.slot && !o.slots.includes(bk.slot)) problems.push(`${w} bookings ${d} ${id}: ${o.name} has no ${bk.slot} slot`);
      if (bk.at && !/^\d{2}:\d{2}$/.test(bk.at)) problems.push(`${w} bookings ${d} ${id}: at must be a time like 20:15`);
      style(`${w} bookings ${d}`, bk.note);
    }
  }
}
// the trip, "How it works", and the things to do on the way
TRIP.forEach(q => {
  const w = `plans.js TRIP ${q.id}`;
  style(w, q.q); q.a.forEach(a => { style(w, a.t); style(w, a.s); if (a.v === undefined || !a.t) problems.push(`${w}: an answer needs v and t`); });
  Object.entries(q.when || {}).forEach(([k, v]) => { if (!TRIP.some(x => x.id === k && v.every(y => x.a.some(z => z.v === y)))) problems.push(`${w}: when needs answers to another question`); });
});
HELP.forEach(x => { style("help.js", x.h); x.t.forEach(t => { style(`help.js ${x.h}`, t); (t.match(/\{\w+\}/g) || []).forEach(m => { if (!["{sign}", "{bag}", "{eye}", "{menu}"].includes(m)) problems.push(`help.js ${x.h}: ${m} isn't one of the little pictures`); }); }); });
{
  const N = window.NEEDS, kinds = new Set(N.kinds.map(k => k.id)), seen = new Set(), RULE = /^(always|((mon|tue|wed|thu|fri|sat|sun)(-(mon|tue|wed|thu|fri|sat|sun))?|holiday|\d{2}-\d{2}|\d{4}-\d{2}-\d{2}) (closed|\d{2}:\d{2}-\d{2}:\d{2}( \d{2}:\d{2}-\d{2}:\d{2})*))$/;
  if (!isDate(N.checked)) problems.push("needs.js: checked must be a date");
  N.kinds.forEach(k => { const w = `needs.js ${k.id}`; [k.t, k.a].forEach(t => style(w, t)); if (!(k.stay > 0) || !k.search || !Array.isArray(k.words)) problems.push(`${w}: needs stay, search and words`); });
  const open = (w, r) => { if (r !== undefined) r.split(";").forEach(x => { if (!RULE.test(x.trim())) problems.push(`${w}: "${x.trim()}" isn't a rule for opening hours`); }); };
  for (const [k, c] of Object.entries(N.cities)) {
    if (!CITIES[k]) problems.push(`needs.js: ${k} isn't a city`);
    c.places.forEach(p => {
      const w = `needs.js ${p.id}`;
      if (seen.has(p.id)) problems.push(`${w}: the same id is used twice`); seen.add(p.id);
      if (!kinds.has(p.kind) || !p.name || !p.where || !p.maps || !Array.isArray(p.ll)) problems.push(`${w}: needs kind, name, where, ll and maps`);
      if (Array.isArray(p.ll) && E.dist(p.ll, CITIES[k].ll) > 45000) problems.push(`${w}: is too far from ${CITIES[k].name}`);
      open(w, p.open); if (p.ask) p.ask.split(";").forEach(d => { if (!isDay(d.trim())) problems.push(`${w}: ask is a list of dates`); });
      [p.name, p.where, p.t].forEach(t => style(w, t));
    });
    Object.entries(c.usual || {}).forEach(([x, r]) => open(`needs.js ${k} usual ${x}`, r));
    (c.home || []).forEach(id => { if (!c.places.some(p => p.id === id)) problems.push(`needs.js ${k} home: ${id} isn't one of its places`); });
    Object.values(c.links || {}).forEach(l => { style(`needs.js ${k}`, l.t); if (!/^https:/.test(l.href)) problems.push(`needs.js ${k}: a link needs https`); });
    Object.values(c.none || {}).forEach(t => style(`needs.js ${k}`, t));
    (c.holidays || []).forEach(d => { if (!isDay(d)) problems.push(`needs.js ${k} holidays: ${d} isn't a date`); });
  }
}
// forecast.js: a time, and for every spot whole numbers for each day
{
  const S = window.FORECAST, ids = Weather.spots().map(x => x[0]);
  if (!S || isNaN(Date.parse(S.checked)) || !/[+-]\d{2}:\d{2}$|Z$/.test(S.checked)) problems.push('forecast.js: checked must be a time with its offset, like "2026-12-25T11:20:00+01:00"');
  ids.forEach(id => { if (!((S || {}).spots || {})[id]) notes.push(`forecast.js has nothing for ${id} yet, so there the app waits for its own forecast. node tools/forecast.js gets a new one`); });
  for (const [id, days] of Object.entries((S && S.spots) || {})) for (const [d, x] of Object.entries(days))
    if (!isDate(d) || !["hi", "lo", "sun", "rain", "snow", "gust"].every(k => Number.isFinite(x[k])) || x.lo > x.hi + 1) problems.push(`forecast.js ${id} ${d}: needs hi, lo, sun, rain, snow and gust`);
}
// slots.json: a check time, and per day only places with needsFree, with times like "13:15"
{
  const S = global.SLOTS;
  if (!S || isNaN(Date.parse(S.checked)) || !/[+-]\d{2}:\d{2}$|Z$/.test(S.checked)) problems.push('slots.json: checked must be a time with its offset, like "2026-12-20T09:41:00+01:00"');
  for (const [d, places] of Object.entries((S && S.days) || {})) {
    if (!isDate(d)) problems.push(`slots.json: ${d} is not a date like 2026-12-20`);
    for (const [id, list] of Object.entries(places || {})) {
      const o = PLACES.find(p => p.id === id);
      if (!o || !o.needsFree) problems.push(`slots.json ${d}: ${id} is not a place with needsFree`);
      if (!Array.isArray(list) || !list.every(t => /^\d{2}:\d{2}$/.test(t))) problems.push(`slots.json ${d} ${id}: needs a list of times like ["13:15"]`);
    }
  }
  for (const o of PLACES.filter(p => p.needsFree)) {
    const f = o.needsFree;
    if (!f.site || !f.room) problems.push(`plans.js ${o.id}: needsFree needs site and room`);
  }
}
// the challenge bag: every line follows the same writing rules, and places and kinds have to exist
if (window.CHALLENGES) {
  const C = CHALLENGES, kinds = new Set(ALL.flatMap(p => [].concat(p.kind || []))), slotIds = new Set(Object.values(CITIES).flatMap(c => c.slots.map(s => s.id)));
  const lines = (w, list) => { if (!Array.isArray(list)) return problems.push(`${w}: needs a list of lines`); list.forEach(t => style(w, t)); };
  for (const [k, list] of Object.entries(C.place || {})) { if (!ids.has(k)) problems.push(`CHALLENGES place ${k}: not a place in PLACES`); lines(`CHALLENGES place ${k}`, list); }
  for (const [k, list] of Object.entries(C.kind || {})) { if (!kinds.has(k)) problems.push(`CHALLENGES kind ${k}: no place has this kind`); lines(`CHALLENGES kind ${k}`, list); }
  for (const [k, list] of Object.entries(C.slot || {})) { if (!slotIds.has(k)) problems.push(`CHALLENGES slot ${k}: no city has this slot`); lines(`CHALLENGES slot ${k}`, list); }
  lines("CHALLENGES any", C.any || []);
}
MOODS.forEach(m => style(`plans.js mood ${m.id}`, m.t));
// films for "A film at home", and the questions that pick one
const FILM_TAGS = ["festive", "funny", "warm", "mystery", "clever", "exciting", "machines", "design", "animated", "classic"];
const filmIds = new Set();
for (const f of (typeof FILMS !== "undefined" ? FILMS : [])) {
  const w = `plans.js film ${f.id}`;
  if (!f.id || filmIds.has(f.id)) problems.push(`${w}: needs its own id`); filmIds.add(f.id);
  if (!f.title || !/^\d{4}$/.test(String(f.year)) || !(f.mins > 0) || !f.what) problems.push(`${w}: needs title, year, mins and what`);
  Object.keys(f.tags || {}).forEach(k => { if (!FILM_TAGS.includes(k)) problems.push(`${w}: unknown tag ${k}`); });
  style(w, f.title); style(w, f.what);
}
if (typeof FILM_QUIZ !== "undefined") FILM_QUIZ.questions.forEach((q, i) => [q.q, ...q.a.map(a => a.t)].forEach(t => style(`plans.js film question ${i + 1}`, t)));

// sample days: Munich every day for the next weeks and then one day a month for a year, Aosta every day you're there
let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const plus = (d, n) => { const t = new Date(d + "T12:00:00"); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
const START = "2026-12-20", samples = [];
for (const [k, c] of Object.entries(CITIES)) {
  if (c.dates) c.dates.forEach(([a, b]) => { for (let d = a; d <= b; d = plus(d, 1)) samples.push([k, d, 1500]); });
  else { for (let i = 0; i < 28; i++) samples.push([k, plus(START, i), 600]); for (let m = 1; m <= 12; m++) samples.push([k, plus(START, 30 * m + 5), 600]); }
}
const film = MOODS.find(m => m.id === "film");
MOODS.forEach(m => { if (m.dates !== undefined && !isRanges(m.dates)) problems.push(`plans.js mood ${m.id}: dates must be a list like [["11-15", "01-06"]]`); });
// the weathers: a city with spots gets planned in each of them
const every = x => ({checked: "2026-12-25T08:00:00+01:00", spots: Object.fromEntries(Weather.spots().map(([id]) => [id, Object.fromEntries(Array.from({length: 40}, (_, i) => [plus(START, i), x]))]))});
const WEATHERS = [["the saved forecast", window.FORECAST, 1], ["cold with snow", every({hi: -2, lo: -8, sun: 0.7, rain: 0, snow: 5, ground: 60, gust: 20}), 0.3],
  ["heavy rain", every({hi: 6, lo: 3, sun: 0, rain: 30, snow: 0, ground: 0, gust: 80}), 0.3], ["no forecast", null, 0.3]];
const runs = samples.flatMap(([k, date, n]) => WEATHERS.filter((w, i) => !i || CITIES[k].spots).map(([name, w, part]) => [k, date, Math.round(n * part), name, w]));
for (const [k, date, n, wname, W] of runs) {
  window.WEATHER = W;
  const usual = wname === WEATHERS[0][0], plan = P.day(CITIES, k, date), day0 = usual ? date : `${date} (${wname})`;
  if (!plan) { problems.push(`${k} ${day0}: can't be planned`); continue; }
  const qs = plan.questions, prepared = P.prepare(plan);
  let bad = 0;
  for (let i = 0; i < n; i++) {
    // only answers that show that day, in that weather
    const picks = qs.map((q, qi) => { const ok = P.foodOk(q, plan) ? P.answers(plan, q) : []; return ok.length ? ok[Math.floor(rnd() * ok.length)] : null; });
    const d = P.best(plan, picks);
    // a stop with a break in the middle has to have a café that's open then
    if (d.some(x => x.option.pause && !P.pauseAt(x.option, date, x.option.at[x.slot]))) { bad++; continue; }
    if (d.length !== prepared.slots.length || d.some(x => x.option.swapOnly && (x.option.swapOnly === true || x.option.swapOnly.includes(x.slot)))) { bad++; continue; }
    for (let j = 1; j < d.length; j++) {
      const a = d[j - 1].option, b = d[j].option;
      if (P.mins(b.at[d[j].slot]) < P.mins(a.at[d[j - 1].slot]) + (a.stay || 120)) bad++;
    }
  }
  if (bad) problems.push(`${k} ${day0}: ${bad} of ${n} sampled answer sets don't give a full day`);
  if (!usual) continue;
  // a change of plans to a film at home has to work for the afternoon and for the evening
  const swaps = plan.options.filter(p => p.swapOnly).map(p => p.id);
  if (film && swaps.length) {
    const picks = qs.map(() => 0), day = P.best(plan, picks);
    const cur = day.map((x, i) => ({slot: x.slot, id: x.option.id, at: x.option.at[x.slot], reasons: x.reasons, done: i === 0}));
    day.slice(1).forEach(x => {
      const next = P.replan(plan, picks, cur, [x.slot], [film], null);
      if (!next || !next.some(y => y.slot === x.slot && swaps.includes(y.option.id))) problems.push(`${k} ${date}: "${film.t}" doesn't bring a film into the ${x.slot}`);
    });
  }
  // the next week in detail, with what's on at the museums
  if (date <= plus(START, 6) || CITIES[k].dates) {
    console.log(`${k} ${date}: ${prepared.options.length} places open, ${qs.length} questions`);
    prepared.weathered.forEach(x => console.log(`  left out: ${x.name}. ${x.why}`));
    if (date <= plus(START, 1)) plan.options.filter(p => [].concat(p.kind || []).includes("museum")).forEach(m => {
      const o = prepared.options.find(x => x.id === m.id);
      const why = o ? "" : (P.check(plan, m.id, [].concat(m.at.afternoon || "14:30")[0]) || "closed that day");
      console.log(`  ${m.name}: ${o ? (o.shows.length ? o.shows.map(s => s.title).join("; ") : "open, no special exhibition") : "not offered. " + why}`);
    });
  }
}
const subsets = a => a.reduce((r, x) => r.concat(r.map(y => y.concat(x))), [[]]);
// food where they're staying: every combination of meals on every sampled day, in the usual weather. No meal out where
// there's food, no meal at home without it, a word about every lunch, and a meal can be switched on and off afterwards
{
  window.WEATHER = WEATHERS[0][1];
  let count = 0, stretch = 0;
  // the longest stretch on foot of a day in "Walking": the ways, and the walks they lead to, until they sit down again
  const longest = (p, d) => {
    const ways = P.onFoot(p, d), h = p.home, o = i => d[i].option, loop = i => i > 0 && o(i).routes ? o(i).routes[o(i - 1).id] : null, foot = i => (loop(i) || {}).mins || o(i).onFoot || 0;
    let cur = 0, max = 0;
    d.forEach((x, i) => {
      const out = !i || o(i - 1).home, by = ways.stops[i].by;
      const way = by !== "walk" ? 0 : !h ? (i && !loop(i) && P.wayOnFoot(loop(i - 1) ? o(i - 2) : o(i - 1), o(i))) || 0
        : o(i).home ? (out ? 0 : h.up + (o(i - 1).afoot || 0)) : out ? h.walk + (o(i).afoot || 0) : Math.max(o(i).afoot || 0, o(i - 1).afoot || 0, 10);
      cur = (by === "walk" ? cur : 0) + way + foot(i); max = Math.max(max, cur);
      // they sit down at a stop that isn't on foot, and for the break in the middle of a longer one: then only its second half counts
      if (!foot(i)) cur = 0; else if (o(i).pause) cur = o(i).stay - o(i).pause.after - o(i).pause.mins;
    });
    if (h && ways.back === "walk" && !o(d.length - 1).home) max = Math.max(max, cur + h.up);
    return max;
  };
  for (const [k, date] of samples) for (const food of subsets(P.meals(P.day(CITIES, k, date)))) {
    const plan = {...P.day(CITIES, k, date), food}, w = `${k} ${date} with food for ${food.join(", ") || "nothing"}`, defs = Object.fromEntries(plan.slots.map(x => [x.id, x])), bad = new Set();
    plan.auto = P.auto(plan);
    const look = (p, d, how) => {
      const lines = P.foodLines(p, d), lunchSlot = p.slots.find(x => x.kitchen);
      d.forEach((x, i) => {
        const o = x.option, meal = defs[x.slot].meal, t = P.mins(o.at[x.slot]), prev = d[i - 1];
        if (o.eats && P.has(p, meal)) bad.add(`${how}: ${o.name}, although there's food for ${meal}`);
        if (o.kitchen && !P.has(p, meal)) bad.add(`${how}: ${o.name} without food for ${meal}`);
        if (prev && t < P.mins(prev.option.at[prev.slot]) + (prev.option.stay || 120)) bad.add(`${how}: stops overlap`);
        if (P.tooLate(p, x.slot, t, o)) bad.add(`${how}: ${o.name} at ${o.at[x.slot]} is too late for ${x.slot}`);
        if (meal === "dinner" && P.has(p, "dinner") && !o.home && !lines[x.slot]) bad.add(`${how}: no word about dinner on ${o.name}`);
        if (!o.home && !defs[x.slot].again && P.settled(p, d, i)) bad.add(`${how}: back home, and then out again to ${o.name}`);
      });
      if (lunchSlot && P.has(p, lunchSlot.meal) && !d.some(x => x.slot === lunchSlot.id) && !Object.values(lines).some(x => x.meal === lunchSlot.meal)) bad.add(`${how}: no word about lunch`);
    };
    for (let i = 0; i < 20; i++) {
      const ask = P.asks(plan), picks = plan.questions.map((q, qi) => { if (plan.auto[qi] != null) return plan.auto[qi]; if (!ask.includes(qi)) return null; const ok = P.answers(plan, q); return ok[Math.floor(rnd() * ok.length)]; });
      const d = P.best(plan, picks), full = P.prepare(plan).slots.filter(x => !x.kitchen).length;
      count++;
      if (d.filter(x => !defs[x.slot].kitchen).length !== full) { bad.add("not a full day"); continue; }
      look(plan, d, "planned");
      const far = longest(plan, d);
      if (far > W.most) bad.add(`${far} minutes on foot in one go`);
      if (far > stretch) stretch = far;
      const all = P.meals(plan), meal = all[Math.floor(rnd() * all.length)], on = !food.includes(meal), then = {...plan, food: on ? food.concat(meal) : food.filter(m => m !== meal)};
      const next = P.refood(then, picks, d.map(x => ({slot: x.slot, id: x.option.id, at: x.option.at[x.slot], reasons: x.reasons, done: false})), meal, null);
      if (!next) bad.add(`${meal} switched ${on ? "on" : "off"}: nothing fits`); else look(then, next, `${meal} switched ${on ? "on" : "off"}`);
    }
    bad.forEach(x => problems.push(`${w}: ${x}`));
  }
  console.log(`${count} days planned with food where they're staying, never more than ${stretch} minutes on foot in one go`);
}
// on the day itself, at every time of the day: the quiz as it comes up then, and the day it gives
{
  window.WEATHER = WEATHERS[0][1];
  let count = 0, noons = 0, again = 0; const bad = new Set(), last = {};
  // the quiz as it comes up in the app, one question after the other, with any of the answers
  const take = (plan, w) => {
    const picks = [];
    for (let step = 0; ; step++) {
      const list = P.asks(plan); if (step >= list.length) break;
      const qi = list[step], q = plan.questions[qi], ok = P.answers(plan, q, plan.at);
      if (ok.length < 2) bad.add(`${w}: "${q.q}" has only ${ok.length} answers`);
      picks[qi] = ok[Math.floor(rnd() * ok.length)]; if (q.sky) plan.sky = q.a[picks[qi]].sky || ""; plan.ate = P.ate(plan, picks);
    }
    // the app only counts answers to questions that are still asked at the end
    const got = P.asks(plan), said = plan.ate.join(), out = plan.questions.map((q, qi) => got.includes(qi) && picks[qi] != null ? picks[qi] : null);
    if (P.ate(plan, out).join() !== said) bad.add(`${w}: forgets that they've already had ${said}`);
    return out;
  };
  const dates = {aosta: ["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-31", "2027-01-01"], munich: ["2026-12-26", "2026-12-28", "2026-12-31", "2027-01-01", "2027-01-05", "2027-01-10", "2027-05-19", "2027-07-03"]};
  for (const k of Object.keys(CITIES)) for (const date of dates[k] || [plus(START, 6)]) for (let at = 6 * 60; at < 24 * 60; at += 25) for (let i = 0; i < 5; i++) {
    const some = ["breakfast", "brunch", "lunch", "dinner"].filter(() => rnd() < 0.25), plan = {...P.day(CITIES, k, date), at, auto: {}, ate: [], sky: ""}, w = `${k} ${date} at ${P.hhmm(at)}`;
    plan.food = P.meals(plan, at).filter(m => some.includes(m));
    if (!P.left(plan)) { if (at < 22 * 60) bad.add(`${w}: nothing left to plan`); last[k] = Math.min(last[k] || 9999, at); continue; }
    const picks = take(plan, w), d = P.best(plan, picks, {now: at, keep: []}), from = P.floor(plan, at), defs = Object.fromEntries(plan.slots.map(x => [x.id, x])); count++;
    if (!d.length) { bad.add(`${w}: no day at all`); continue; }
    d.forEach((x, j) => {
      const o = x.option, t = P.mins(o.at[x.slot]), prev = d[j - 1], meal = defs[x.slot].meal, name = `${w}: ${o.name} at ${o.at[x.slot]}`;
      if (t < from || (!j && (o.drive || 0) >= 10 && t < at + 20 + o.drive)) bad.add(`${name} is too soon`);
      if (P.tooLate(plan, x.slot, t, o)) bad.add(`${name} is too late for ${x.slot}`);
      if (prev && t < P.mins(prev.option.at[prev.slot]) + (prev.option.stay || 120)) bad.add(`${w}: stops overlap`);
      if ((o.eats || o.kitchen) && plan.ate.includes(meal)) bad.add(`${name}, although they've already eaten`);
      if (!o.home && !defs[x.slot].again && P.settled(plan, d, j)) bad.add(`${name}, although they're back home`);
    });
    // the quiz again later that day: what has started by then stays as it is, and the rest fits around it
    const at2 = at + 30 + Math.floor(rnd() * 480), start = x => P.mins(x.option.at[x.slot]), keep = d.filter(x => start(x) < Math.ceil((at2 + 20) / 15) * 15).map(x => ({slot: x.slot, id: x.option.id, at: x.option.at[x.slot], reasons: []}));
    const then = {...P.day(CITIES, k, date), at: at2, auto: {}, ate: [], sky: "", food: [], kept: keep.map(x => x.slot)};
    then.busy = P.busy(then, keep);
    if (at2 < 23 * 60 && keep.length && P.left(then)) {
      const d2 = P.best(then, take(then, `${w} and again at ${P.hhmm(at2)}`), {now: at2, keep}), list = d2.map(x => `${x.option.at[x.slot]} ${x.option.name}`).join(", "); again++;
      if (keep.some(x => !d2.some(y => y.option.id === x.id && y.option.at[y.slot] === x.at))) bad.add(`${w} and again at ${P.hhmm(at2)}: loses a stop that had started (${list})`);
      if (d2.some((x, j) => j && start(x) < start(d2[j - 1]) + (d2[j - 1].option.stay || 120))) bad.add(`${w} and again at ${P.hhmm(at2)}: stops overlap (${list})`);
    }
    if (!P.noon(plan)) continue;
    noons++;
    if (d.some(x => ["breakfast", "brunch"].includes(defs[x.slot].meal))) bad.add(`${w}: breakfast, although it's time for lunch`);
    if (!plan.ate.includes("lunch") && !d.some(x => x.slot === P.noon(plan).id || x.option.fed)) bad.add(`${w}: no lunch`);
  }
  [...bad].slice(0, 40).forEach(x => problems.push(x));
  console.log(`${count} days planned on the day itself, ${noons} of them around noon, and ${again} again later that day. Nothing new starts from ${Object.entries(last).map(([k, t]) => `${P.hhmm(t)} in ${CITIES[k].name}`).join(" and ")}`);
}
// every kind of trip: full days that suit it. And what they need to do on the way: open then, and between two stops
{
  window.WEATHER = WEATHERS[0][1];
  const trips = []; for (const n of [1, 2, 4, 6]) for (const kids of n > 1 ? ["", "big", "small"] : [""]) for (const money of [1, 2, 3]) for (const car of [true, false]) for (const walk of [1, 2, 3]) trips.push({n, kids, money, car, walk, cat: rnd() < 0.5});
  let count = 0, placed = 0, asked = 0; const bad = new Set();
  for (const [k, date] of samples) for (let i = 0; i < 12; i++) {
    const trip = trips[Math.floor(rnd() * trips.length)], food = subsets(P.meals(P.day(CITIES, k, date)))[Math.floor(rnd() * 4)] || [], plan = {...P.day(CITIES, k, date), trip, food};
    plan.auto = P.auto(plan);
    const w = `${k} ${date} for ${JSON.stringify(trip)}`, ask = P.asks(plan), picks = plan.questions.map((q, qi) => { if (plan.auto[qi] != null) return plan.auto[qi]; if (!ask.includes(qi)) return null; const ok = P.answers(plan, q); if (ok.length < 2) bad.add(`${w}: "${q.q}" has only ${ok.length} answers`); return ok.length ? ok[Math.floor(rnd() * ok.length)] : null; });
    const d = P.best(plan, picks), full = P.prepare(plan).slots.filter(x => !x.kitchen).length; count++;
    if (d.filter(x => !plan.slots.find(s => s.id === x.slot).kitchen).length !== full || full < CITIES[k].slots.filter(s => !s.kitchen && P.onDate(s, date)).length - 1) { bad.add(`${w}: not a full day`); continue; }
    d.forEach(x => { if (!x.option.booked && !P.suits(x.option, plan)) bad.add(`${w}: ${x.option.name} doesn't suit it`); if ((x.option.onFoot || 0) > P.walks(plan).most) bad.add(`${w}: ${x.option.name} is too long a walk`); });
    const stops = d.map(x => { const a = P.mins(x.option.at[x.slot]); return {id: x.option.id, a, b: a + (x.option.stay || 120), ll: x.option.home ? null : x.option.ll, home: !!x.option.home, drive: x.option.drive, settled: P.settles(plan.slots.find(s => s.id === x.slot), x.option)}; });
    window.NEEDS.kinds.forEach(kind => {
      asked++;
      const hit = E.find(plan, kind.id, stops, {by: trip.car ? "car" : "transit", way: 25})[0]; if (!hit) return;
      placed++;
      if (stops.some(s => hit.at < s.b && hit.at + hit.stay > s.a)) bad.add(`${w}: ${hit.place.id} at ${P.hhmm(hit.at)} is in the middle of a stop`);
      if (!hit.ask && !hit.unknown && !E.fits(plan, hit.place, hit.at, hit.stay)) bad.add(`${w}: ${hit.place.id} is closed at ${P.hhmm(hit.at)}`);
      const i = stops.findIndex(s => s.settled); if (i >= 0 && hit.at > stops[i].a) bad.add(`${w}: ${hit.place.id} after they're back home`);
    });
  }
  [...bad].slice(0, 40).forEach(x => problems.push(x));
  console.log(`${count} days for ${trips.length} kinds of trips, and ${placed} of ${asked} things to do fit in`);
}
// the translator: translate.js and the folder translate
{
  const fs = require("fs"), T = path.join(dir, "translate"), read = f => fs.readFileSync(path.join(T, f), "utf8");
  const Words = require(path.join(T, "words.js")), Meaning = require(path.join(T, "meaning.js")), Read = require(path.join(T, "read.js")), PACK = require(path.join(T, "pack.js"));
  // the dictionary: every line is "phrase = translation | a word about it", and no phrase comes twice
  const src = read("words.js"); let n = 0;
  ["IT", "FR", "DE"].forEach(l => {
    const seen = {};
    src.split(`var ${l} = \``)[1].split("`")[0].split("\n").filter(x => x.trim()).forEach(x => {
      const m = /^\s*(\+ )?(.+?) = (.+?)(?: \| (.+))?\s*$/.exec(x), w = `translate/words.js ${l} "${x.trim()}"`;
      if (!m) return problems.push(`${w}: not a phrase = translation`);
      const k = Words.key(m[2]); if (seen[k]) problems.push(`${w}: is in there twice`); seen[k] = 1; n++;
      style(w, m[3]); style(w, m[4]);
    });
  });
  ["it", "fr", "de"].forEach(l => [Words[l].ends, Words[l].styles].forEach(o => Object.entries(o).forEach(([k, v]) => { if (Words.key(k) !== k) problems.push(`translate/words.js ${l} "${k}": write it as "${Words.key(k)}"`); style(`translate/words.js ${l} ${k}`, v); })));
  // the big files are the ones on the list. GitHub takes nothing over 100 MB
  const listed = Object.values(PACK.parts).flat();
  listed.forEach(f => {
    const p = path.join(T, "pack", f.name), b = fs.existsSync(p) && fs.readFileSync(p);
    if (!b) problems.push(`translate/pack/${f.name} is missing`);
    else if (b.length !== f.size || require("crypto").createHash("sha256").update(b).digest("hex") !== f.sha) problems.push(`translate/pack/${f.name} isn't the one in pack.js: run tools/pack.py again`);
    if (f.size > 50e6) problems.push(`translate/pack/${f.name} is too big`);
  });
  fs.readdirSync(path.join(T, "pack")).forEach(f => { if (!listed.some(x => x.name === f)) problems.push(`translate/pack/${f} isn't used`); });
  // a few signs and dishes, without the engine
  Meaning.load(read("pieces.txt"));
  [["it", "SOSTA VIETATA", "No parking", ""], ["it", "Polenta concia 12 €", "Polenta with melted cheese", "12 €"], ["it", "Coperto € 2,50", "Cover charge", "€ 2,50"], ["it", "Ultima corsa ore 16.30", "Last ride at 16.30", ""],
    ["fr", "Fermeture annuelle", "Closed for the holidays", ""], ["fr", "Jambon de Bosses", "Bosses ham", ""], ["de", "Heute Ruhetag", "Closed today", ""], ["de", "Käsespätzle 11,90 €", "Cheese spaetzle", "11,90 €"]].forEach(([l, t, out, price]) => {
    const m = Meaning.meaning(t, l, x => x); if (m.out !== out || m.price !== price) problems.push(`translate/meaning.js: "${t}" gives "${m.out}" and the price "${m.price}"`);
  });
  [["de", "10 bis 13 Uhr", "10:00 bis 13:00"], ["fr", "de 9h à 12h30", "de 9:00 à 12:30"], ["it", "dalle 8 alle 19.30", "dalle 8:00 alle 19:30"], ["it", "ore 9", "alle 9:00"]].forEach(([l, t, out]) => { const o = Meaning.times(t, l); if (o !== out) problems.push(`translate/meaning.js: the times in "${t}" become "${o}"`); });
  if (Meaning.tongues(["Chiuso il martedì", "Si prega di suonare"]).main !== "it" || Meaning.tongues(["Fermé le mardi", "Prière de sonner"]).main !== "fr" || Meaning.tongues(["Dienstag geschlossen", "Bitte klingeln"]).main !== "de") problems.push("translate/meaning.js: takes one language for another");
  // a price goes to its dish, also when the menu is a little crooked
  const at = (text, x, y, w) => ({text, x, y: y + x * 0.04, w, h: 30, a: 0.04, sure: 1});
  const menu = Read.blocks([at("Polenta concia", 200, 100, 220), at("€ 12,00", 800, 100, 90), at("Zuppa di cipolle", 210, 145, 240), at("€ 9,00", 800, 145, 80), at("Vin brulé", 160, 190, 140), at("€ 4,00", 800, 190, 80)]);
  if (menu.length !== 3 || menu.map(b => b.price && b.price.text).join() !== "€ 12,00,€ 9,00,€ 4,00") problems.push("translate/read.js: prices end up with the wrong dish");
  // without internet
  const sw = fs.readFileSync(path.join(dir, "sw.js"), "utf8"), files = [...sw.split("const FILES")[1].split("];")[0].matchAll(/"\.\/([^"]+)"/g)].map(m => m[1]);
  files.forEach(f => { if (!fs.existsSync(path.join(dir, f))) problems.push(`sw.js: ${f} doesn't exist`); });
  fs.readdirSync(T).filter(f => /\.(js|mjs|txt)$/.test(f)).concat("../translate.js").forEach(f => { const x = f === "../translate.js" ? "translate.js" : "translate/" + f; if (!files.includes(x)) problems.push(`sw.js: ${x} is missing in FILES`); });
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  [...html.matchAll(/<script src="([^"]+)"/g)].forEach(m => { if (!files.includes(m[1])) problems.push(`sw.js: ${m[1]} is missing in FILES`); });
  if (files.some(f => f.includes("translate/pack/"))) problems.push("sw.js: the big files in translate/pack stay out of FILES");

  // the languages: every text of the app (tools/texts.js), and every sign and dish the translator knows
  const LANG = require(path.join(dir, "lang.js")), texts = require("./texts.js")(), known = new Set(texts.map(t => t.text)), names = t => (t.match(/\{\w+\}/g) || []).sort().join();
  const glosses = new Set(["it", "fr", "de"].flatMap(l => Object.values(Words[l].all).flatMap(v => [v.t, v.about]).concat(Object.values(Words[l].ends), Object.values(Words[l].styles)).filter(Boolean)));
  Object.keys(LANG.ALL).filter(l => l !== "en").forEach(l => {
    if (!files.includes(`lang/${l}.js`)) problems.push(`sw.js: lang/${l}.js is missing in FILES`);
    require(path.join(dir, "lang", l + ".js")); require(path.join(T, `words-${l}.js`));
    const W = window.WORDS[l], G = globalThis.Glosses[l], no = texts.filter(t => W[t.text] == null), hard = no.filter(t => !t.often), old = Object.keys(W).filter(t => !known.has(t));
    hard.forEach(t => problems.push(`lang/${l}.js: "${t.text}" is missing (${t.where})`));
    if (no.length > hard.length) notes.push(`lang/${l}.js: ${no.length - hard.length} texts from live.js are still in English: ${no.filter(t => t.often).map(t => `"${t.text}"`).join(", ")}`);
    if (old.length) notes.push(`lang/${l}.js: no longer in the app: ${old.map(t => `"${t}"`).join(", ")}`);
    Object.entries(W).forEach(([en, t]) => { style(`lang/${l}.js`, t); if (names(en) !== names(t)) problems.push(`lang/${l}.js: "${t}" needs ${names(en) || "no curly brackets"}`); });
    glosses.forEach(g => { if (!G[g]) problems.push(`translate/words-${l}.js: "${g}" is missing`); });
    Object.values(G).forEach(t => style(`translate/words-${l}.js`, t));
    // and a sign or a dish in that language, without the engine
    const m = Meaning.meaning("Polenta concia 12 €", "it", x => x, l, x => x); if (l !== "it" && m.out !== G["Polenta with melted cheese"]) problems.push(`translate/meaning.js: in ${l} it gives "${m.out}"`);
  });
  console.log(`${texts.length} texts, in ${Object.values(LANG.ALL).map(x => x[0]).join(", ")}`);
  console.log(`the translator knows ${n} signs and dishes by heart, and its files are ${Math.round(listed.reduce((s, f) => s + f.size, 0) / 1e6)} MB`);
}
console.log(`${samples.length} days sampled, ${runs.length} with the different weathers`);
notes.forEach(n => console.log("note: " + n));
if (problems.length) { console.log("\nProblems:\n" + problems.map(p => "  " + p).join("\n")); process.exit(1); }
console.log("\nAll fine.");

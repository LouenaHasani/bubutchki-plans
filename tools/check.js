/* Checks the planner's data before it goes online: node tools/check.js
   It loads plans.js, live.js and planner.js like the app does, checks live.js for mistakes, plans a sample
   of answer sets for every day in PLANS to make sure each one gives a full day without overlaps, and lists
   what's on at the museums that day. Exits with an error if anything is wrong. */
const path = require("path"), dir = path.join(__dirname, "..");
global.window = globalThis;
require(path.join(dir, "plans.js"));
require(path.join(dir, "live.js"));
// the free times for escape rooms; the check plans with them as if they were fresh
global.SLOTS = JSON.parse(require("fs").readFileSync(path.join(dir, "slots.json"), "utf8"));
const P = require(path.join(dir, "planner.js"));

const TAGS = ["art", "oldmasters", "conceptual", "design", "clever", "mystery", "story", "playful"];
const problems = [], notes = [];
const isDate = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d + "T12:00:00"));
const style = (where, text) => { if (/[!–—]/.test(text || "")) problems.push(`${where}: no exclamation marks or dashes in "${text}"`); };

const L = window.LIVE;
if (!L || !isDate(L.checked)) problems.push("live.js: checked must be a date like 2026-12-10");
// every places library: Munich's PLACES and the one for Aosta. Ids have to be unique across all of them.
const LIBS = [["PLACES", PLACES, PAIRS]].concat(window.AOSTA ? [["AOSTA", window.AOSTA, window.AOSTA_PAIRS || []]] : []);
const ALL = LIBS.flatMap(l => l[1]);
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
const isDay = d => typeof d === "string" && (/^\d{2}-\d{2}$/.test(d) || isDate(d));
for (const p of ALL) {
  const w = `plans.js ${p.id}`;
  [p.name, p.where, p.pitch].forEach(t => style(w, t));
  // minutes by car from where you stay, and which way up or down the valley
  if (p.drive !== undefined && !(p.drive >= 0)) problems.push(`${w}: drive must be minutes, 0 or more`);
  if (p.side !== undefined && !["west", "east", "south", "north"].includes(p.side)) problems.push(`${w}: side must be west, east, south or north`);
  if (p.drive > 0 && !p.side) problems.push(`${w}: a place with a drive needs a side`);
  (p.facts || []).forEach((f, i) => {
    if (typeof f === "string") return style(w, f);
    if (!f || !f.t) return problems.push(`${w} fact ${i + 1}: needs t, the line itself`);
    style(w, f.t);
    if (f.mode !== undefined && !["car", "transit", "walk"].includes(f.mode)) problems.push(`${w} fact ${i + 1}: mode must be car, transit or walk`);
    if (f.dates === undefined && f.mode === undefined) problems.push(`${w} fact ${i + 1}: needs dates or a mode, or just write the line as text`);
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
for (const plan of PLANS) plan.questions.forEach((q, i) => [q.q, ...q.a.map(a => a.t)].forEach(t => style(`${plan.id} question ${i + 1}`, t)));
// every day: its own texts, a city that exists, and a date nobody else has
const CITIES = window.CITIES || {}, dates = new Set(), planIds = new Set();
for (const plan of PLANS) {
  const w = `plans.js plan ${plan.id}`;
  [plan.day, plan.short, plan.title, plan.intro, plan.note].forEach(t => style(w, t));
  if (planIds.has(plan.id)) problems.push(`${w}: the same plan id is used twice`); planIds.add(plan.id);
  if (!isDate(plan.date)) problems.push(`${w}: date must be like 2026-12-24`);
  if (plan.city && !CITIES[plan.city]) problems.push(`${w}: city ${plan.city} isn't in CITIES`);
  if (dates.has(plan.date + (plan.city || "munich"))) problems.push(`${w}: there's already a day for ${plan.date} there`); dates.add(plan.date + (plan.city || "munich"));
  if (plan.from !== undefined && !/^\d{2}:\d{2}$/.test(plan.from)) problems.push(`${w}: from must be a time like 11:30`);
  if (plan.modes !== undefined && (!Array.isArray(plan.modes) || !plan.modes.length || plan.modes.some(m => !["car", "transit", "walk"].includes(m)))) problems.push(`${w}: modes is a list of car, transit and walk`);
  const lib = new Set((plan.options || PLACES).map(x => x.id));
  (plan.skip || []).forEach(id => { if (!lib.has(id)) problems.push(`${w}: skip ${id} isn't one of its places`); });
}
// free start times for one day: only for places that exist, in a slot they have, as HH:MM
for (const plan of PLANS) for (const [id, v] of Object.entries(plan.times || {})) {
  const o = (plan.options || PLACES).find(p => p.id === id);
  if (!o) { problems.push(`${plan.id} times: ${id} is not one of its places`); continue; }
  for (const [s, list] of Object.entries(v)) {
    if (!o.slots.includes(s)) problems.push(`${plan.id} times ${id}: ${o.name} has no ${s} slot`);
    if (!Array.isArray(list) || !list.length || !list.every(t => /^\d{2}:\d{2}$/.test(t))) problems.push(`${plan.id} times ${id} ${s}: needs a list like ["13:15"]`);
  }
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
  const C = CHALLENGES, kinds = new Set(ALL.flatMap(p => [].concat(p.kind || []))), slotIds = new Set(PLANS.flatMap(p => p.slots.map(s => s.id)));
  const lines = (w, list) => { if (!Array.isArray(list)) return problems.push(`${w}: needs a list of lines`); list.forEach(t => style(w, t)); };
  for (const [k, list] of Object.entries(C.place || {})) { if (!ids.has(k)) problems.push(`CHALLENGES place ${k}: not a place in PLACES`); lines(`CHALLENGES place ${k}`, list); }
  for (const [k, list] of Object.entries(C.kind || {})) { if (!kinds.has(k)) problems.push(`CHALLENGES kind ${k}: no place has this kind`); lines(`CHALLENGES kind ${k}`, list); }
  for (const [k, list] of Object.entries(C.slot || {})) { if (!slotIds.has(k)) problems.push(`CHALLENGES slot ${k}: no plan has this slot`); lines(`CHALLENGES slot ${k}`, list); }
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
for (const plan of PLANS) if (plan.film) {
  const f = plan.film;
  if (!f.title || typeof f.title !== "string") problems.push(`${plan.id} film: needs a title`);
  if (f.year != null && !/^\d{4}$/.test(String(f.year))) problems.push(`${plan.id} film: year should be like 2011`);
  style(`${plan.id} film`, f.title); style(`${plan.id} film`, f.what);
}

let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const plan of PLANS) {
  const qs = plan.questions, prepared = P.prepare(plan);
  let bad = 0;
  for (let n = 0; n < 3000; n++) {
    const d = P.best(plan, qs.map(q => Math.floor(rnd() * q.a.length)));
    if (d.length !== prepared.slots.length || d.some(x => x.option.swapOnly && (x.option.swapOnly === true || x.option.swapOnly.includes(x.slot)))) { bad++; continue; }
    for (let k = 1; k < d.length; k++) {
      const a = d[k - 1].option, b = d[k].option;
      if (P.mins(b.at[d[k].slot]) < P.mins(a.at[d[k - 1].slot]) + (a.stay || 120)) bad++;
    }
  }
  if (bad) problems.push(`${plan.id}: ${bad} of 3000 sampled answer sets don't give a full day`);
  // a change of plans to a film at home has to work for the afternoon and for the evening
  const film = MOODS.find(m => m.id === "film"), swaps = (plan.options || PLACES).filter(p => p.swapOnly).map(p => p.id);
  if (film && swaps.length) {
    const picks = qs.map(() => 0), day = P.best(plan, picks);
    const cur = day.map((x, i) => ({slot: x.slot, id: x.option.id, at: x.option.at[x.slot], reasons: x.reasons, done: i === 0}));
    day.slice(1).forEach(x => {
      const next = P.replan(plan, picks, cur, [x.slot], [film], null);
      if (!next || !next.some(y => y.slot === x.slot && swaps.includes(y.option.id))) problems.push(`${plan.id}: "${film.t}" doesn't bring a film into the ${x.slot}`);
    });
  }
  console.log(`${plan.id}, ${plan.date}: ${prepared.options.length} places open`);
  (plan.options || PLACES).filter(p => [].concat(p.kind || []).includes("museum")).forEach(m => {
    const o = prepared.options.find(x => x.id === m.id);
    const why = o ? "" : (P.check(plan, m.id, [].concat(m.at.afternoon || "14:30")[0]) || "closed that day");
    console.log(`  ${m.name}: ${o ? (o.shows.length ? o.shows.map(s => s.title).join("; ") : "open, no special exhibition") : "not offered. " + why}`);
  });
}
notes.forEach(n => console.log("note: " + n));
if (problems.length) { console.log("\nProblems:\n" + problems.map(p => "  " + p).join("\n")); process.exit(1); }
console.log("\nAll fine.");

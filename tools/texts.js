/* Every text the app can show, in the order of its files: tools/check.js uses it to list what lang/ is still missing.
     const texts = require("./texts.js")();   // [{text, where, often}]
   often: true for a text from live.js or forecast.js, which change all the time. The content files have to be loaded.
   From the code (app.js, planner.js, ...) it takes what's written out in T("..."), H("...") and tx("...") from lang.js. */
const fs = require("fs"), path = require("path"), dir = path.join(__dirname, "..");
const CODE = ["app.js", "planner.js", "errands.js", "weather.js", "translate.js", "lang.js"];
// the fields that hold a text. Everything else (ids, times, dates, addresses for Google Maps) isn't one
const FIELDS = {
  trip: ["q", "t", "s"],
  place: ["name", "short", "where", "pitch", "t", "text", "title", "from", "path", "length", "first", "then", "bus", "park", "what", "note"],
  pair: ["why", "transit", "walk"],
  city: ["name", "where", "park", "label", "note", "q", "t", "about", "what"],
  film: ["title", "what", "q", "t"],
  live: ["why", "what", "tip"],   // the title of an exhibition stays the way the museum writes it
  need: ["t", "a", "name", "where"]
};

// the texts in the first argument of T( ... ), H( ... ) and tx( ... ), and in the lists of texts those are called with (LISTS)
const LISTS = /^(?:const|let) (?:NUM|MEALS|MODES|NAMES|LEARN|FROM|LEARNED|NOT_YET|WHY|SORRY|CARE) = |\/\* texts \*\//gm;
const NOT = ["Bubutchki's Day Planner", "AbortError", "NotAllowedError", "MacIntel", "Atkinson Hyperlegible", "Dinner at", "Enter", "Extra", "driving", "walking", "transit", "Deutsch", "Italiano", "Fran\u00e7ais"];
function fromCode(src) {
  const out = [], take = (i, all) => {
    let depth = 0;
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === '"' || c === "'") {
        let j = i + 1; while (src[j] !== c) j += src[j] === "\\" ? 2 : 1;
        const before = src.slice(Math.max(0, i - 12), i);
        // not something it's only compared with, the name of a field, or what another function gets
        if (c === '"' && (all || /(?:^|[?:(]|\|\|)\s*$/.test(before) && !/\w\(\s*$/.test(before.slice(0, -1).length ? before.replace(/(?:T|H|tx)\($/, "(") : before))) out.push(JSON.parse(src.slice(i, j + 1)));
        i = j; continue;
      }
      if (c === "`") { if (all) continue; break; }
      if ("([{".includes(c)) depth++;
      else if (")]}".includes(c)) { if (!depth) break; depth--; if (all && !depth) break; }
      else if (!depth && (c === "," || (all && c === ";"))) break;
    }
  };
  const re = /(?<![\w.$])(?:LANG\.)?(?:T|H|tx)\(/g;
  for (let m; (m = re.exec(src));) take(re.lastIndex, false);
  // and everything else that starts like a text, such as a label that T gets later
  (src.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/ .*$/gm, "").match(/"(?:[^"\\\n]|\\.)*"/g) || []).forEach(x => { if (/^"(?:[A-Z][a-z']|\{\w+\}|[AI] )[^<>=${]*(?:\{\w+\}[^<>=${]*)*"$/.test(x) && !NOT.includes(JSON.parse(x))) out.push(JSON.parse(x)); });
  LISTS.lastIndex = 0;
  for (let m; (m = LISTS.exec(src));) take(LISTS.lastIndex, true);
  return out.filter(t => !NOT.includes(t) && !/^M[\d.]+[ v]/.test(t));
}

module.exports = () => {
  const seen = new Map(), w = globalThis;
  const add = (text, where, often) => { if (typeof text === "string" && /[A-Za-z\u00c0-\u024f]/.test(text) && !seen.has(text)) seen.set(text, {text, where, often: !!often}); };
  // walks through some content and takes the fields that hold a text
  const walk = (v, where, fields, often) => {
    if (Array.isArray(v)) return v.forEach(x => walk(x, where, fields, often));
    if (!v || typeof v !== "object" || v instanceof RegExp) return;
    Object.entries(v).forEach(([k, x]) => {
      if (typeof x === "string") { if (fields.includes(k)) add(x, where, often); return; }
      if (k === "facts") [].concat(x).forEach(f => typeof f === "string" ? add(f, where, often) : walk(f, where, fields, often));
      else if (k === "near") Object.values(x).forEach(n => typeof n === "string" ? add(n, where, often) : walk(n, where, fields, often));
      else walk(x, where, fields, often);
    });
  };
  // the browser knows the weekdays and the months
  const DATES = /^(?:(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|January|February|March|April|May|June|July|August|September|October|November|December)$/;
  CODE.forEach(f => fromCode(fs.readFileSync(path.join(dir, f), "utf8")).forEach(t => { if (!DATES.test(t)) add(t, f); }));
  walk(w.TRIP, "TRIP", FIELDS.trip);
  Object.entries(w.CITIES).forEach(([id, c]) => {
    const {places, pairs, extras, ...rest} = c;
    walk(rest, "city " + id, FIELDS.city);
    (c.slots || []).forEach(x => add(x.meal, "city " + id));
    (places || []).forEach(p => walk({p}, "place " + p.id, FIELDS.place));
    walk(pairs, "pairs " + id, FIELDS.pair);
  });
  (w.EXTRAS || []).forEach(p => walk({p}, "place " + p.id, FIELDS.place));
  walk(w.MOODS, "MOODS", ["t"]);
  walk(w.FILMS, "FILMS", FIELDS.film); walk(w.FILM_QUIZ, "FILM_QUIZ", FIELDS.film);
  const dares = (v, k) => typeof v === "string" ? add(v, "challenge " + k) : Object.entries(v).forEach(([n, x]) => dares(x, Array.isArray(v) ? k : n));
  dares(w.CHALLENGES, "");
  (w.HELP || []).forEach(h => { add(h.h, "help"); h.t.forEach(t => add(t, "help")); });
  walk(w.NEEDS, "needs", FIELDS.need);
  Object.values(w.NEEDS.cities).forEach(c => Object.values(c.none || {}).forEach(t => add(t, "needs")));
  walk(w.LIVE, "live", FIELDS.live, true);
  return [...seen.values()];
};

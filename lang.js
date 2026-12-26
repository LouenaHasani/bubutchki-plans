/* The languages of Bubutchki's Day Planner. Every text in the app is written in English, in plans.js, live.js, app.js and
   the other files. lang/de.js, lang/it.js and lang/fr.js hold the same texts in German, Italian and French, as
   {"the English text": "the text in that language"}. A text that isn't in there yet shows in English, marked as English
   so a screen reader says it right. node tools/check.js lists what's missing.
   To add a language: add it to ALL below, write lang/xx.js, and put that file into FILES in sw.js.

   T("From {a} to {b}", {a: 1, b: 2}) gives a text in the language of the app, with the values put in.
   H does the same for HTML: the values are HTML already (escaped), the text around them gets escaped here.
   tx gives a text from the content files as HTML. */
(function (root) {
  var ALL = {en: ["English", "en-GB"], de: ["Deutsch", "de-DE"], it: ["Italiano", "it-IT"], fr: ["Fran\u00e7ais", "fr-FR"]};
  var KEY = "bubutchki-language", code = "en", words = null, missed = {}, waiting = [], ready = false;
  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]; }); }
  function fill(s, v) { return v ? s.replace(/\{(\w+)\}/g, function (m, k) { return v[k] == null ? m : v[k]; }) : s; }
  function has(text) { return code === "en" || !!(words && words[text] != null); }
  function T(text, v) { if (text && !has(text)) missed[text] = 1; return fill(words && words[text] != null ? words[text] : String(text == null ? "" : text), v); }
  function H(text, v) { return fill(esc(T(text)), v); }
  function tx(text) { return !text ? "" : has(text) ? esc(T(text)) : '<span lang="en">' + esc(text) + "</span>"; }
  // the first letter as a capital, for a weekday at the start of a line in Italian or French
  function cap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }

  /* dates in the language of the app. d is a Date. */
  function intl(d, o) { return new Intl.DateTimeFormat(ALL[code][1], o).format(d); }
  function weekday(d) { return code === "en" ? WEEKDAYS[d.getDay()] : intl(d, {weekday: "long"}); }
  function month(d) { return code === "en" ? MONTHS[d.getMonth()] + " " + d.getFullYear() : intl(d, {month: "long", year: "numeric"}); }
  // "20 December", and "Sunday, 20 December" with the weekday
  function date(d, year) { return code === "en" ? d.getDate() + " " + MONTHS[d.getMonth()] + (year ? " " + d.getFullYear() : "") : intl(d, year ? {day: "numeric", month: "long", year: "numeric"} : {day: "numeric", month: "long"}); }
  function day(d, year) { return code === "en" ? weekday(d) + ", " + date(d, year) : intl(d, year ? {weekday: "long", day: "numeric", month: "long", year: "numeric"} : {weekday: "long", day: "numeric", month: "long"}); }
  function stamp(d) { return d.toLocaleString(ALL[code][1], {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}); }
  // "a", "a and b", "a, b and c"
  function list(a) { return a.length < 2 ? a.join("") : T("{list} and {last}", {list: a.slice(0, -1).join(", "), last: a[a.length - 1]}); }

  /* the language: the one picked in the menu, or else the first one of the phone's languages that the app has. Whoever used
     the app before it had languages keeps English until they pick another one. */
  function first() {
    var c = "en", own = (root.navigator && (navigator.languages || [navigator.language])) || [];
    try {
      var k = root.localStorage.getItem(KEY); if (ALL[k]) return k;
      if (root.localStorage.getItem("bubutchki-day-planner-v1")) own = [];
    } catch (e) {}
    for (var i = 0; i < own.length; i++) { var x = String(own[i] || "").slice(0, 2).toLowerCase(); if (ALL[x]) { c = x; break; } }
    try { root.localStorage.setItem(KEY, c); } catch (e) {}
    return c;
  }
  function done() { ready = true; waiting.splice(0).forEach(function (f) { f(); }); }
  // calls f once the texts are there
  function start(f) { if (ready) f(); else waiting.push(f); }
  function pick(c) { if (!ALL[c] || c === code) return; try { root.localStorage.setItem(KEY, c); } catch (e) {} root.location.reload(); }

  var api = {ALL: ALL, T: T, H: H, tx: tx, esc: esc, has: has, cap: cap, weekday: weekday, month: month, date: date, day: day, stamp: stamp, list: list, start: start, pick: pick,
    // the texts that had to stay in English, for finding what's missing: LANG.missed in the browser's console
    missed: missed,
    get code() { return code; }, get locale() { return ALL[code][1]; },
    // for tools/check.js: another language, with its words
    use: function (c, w) { code = c; words = w; }};
  root.LANG = api; root.T = T;
  if (typeof module !== "undefined") { module.exports = api; return; }
  code = first();
  var doc = root.document;
  doc.documentElement.lang = code;
  if (code === "en") return done();
  var s = doc.createElement("script");
  s.src = "lang/" + code + ".js";
  s.onload = function () { words = (root.WORDS || {})[code] || null; done(); };
  // without its file (offline before it was ever loaded) the app is in English
  s.onerror = function () { code = "en"; doc.documentElement.lang = "en"; done(); };
  doc.head.appendChild(s);
})(typeof window !== "undefined" ? window : globalThis);

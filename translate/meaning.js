/* From the text to its meaning: which language it is, and what it says in English. The words come from words.js, whole
   sentences from the translation engine (say.wasm with a language's files), which this file gets as a function. */
(function (root) {
  var W = root.Words || (typeof require === "function" ? require("./words.js") : null), LANGS = ["it", "fr", "de", "en"], pieces = null;

  /* Which language? pieces lists which pieces of words are typical for Italian, French, German and English, one per line,
     with a sign for each language. It's a small part of the Efficient Language Detector by Nito T.M. (Apache License 2.0),
     and tongue adds up its points in the same way: pieces of four letters, every three letters. */
  function load(txt) {
    pieces = new Map();
    txt.split("\n").forEach(function (l) { var i = l.length - 4; if (i > 1) pieces.set(l.slice(0, i - 1), l.slice(i)); });
  }
  function tongue(t) {
    var s = [0, 0, 0, 0], seen = {};
    if (!pieces) return s;
    var enc = unescape(encodeURIComponent(t.toLowerCase().replace(/’/g, "'").replace(/[^a-zà-öø-ÿœ']+/g, " ").trim()));
    enc.split(" ").forEach(function (w) {
      if (!w) return;
      var n = Math.min(w.length, 70), j;
      for (j = 0; j + 4 < n; j += 3) seen[(j ? "" : " ") + w.slice(j, j + 4)] = 1;
      seen[(j ? "" : " ") + w.slice(n !== 3 ? Math.max(0, n - 4) : 0) + " "] = 1;
    });
    for (var k in seen) { var v = pieces.get(k); if (v) for (var i = 0; i < 4; i++) if (v[i] !== "-") s[i] += (v.charCodeAt(i) - 48) * 2 + 53; }
    // a word from the dictionary is a strong hint
    ["it", "fr", "de"].forEach(function (l, i) { if (W && W[l].all[W.key(t)]) s[i] += 260; });
    return s;
  }
  // The language of every text on a picture. They mostly share one, so a short text goes with the others unless it's clear.
  function tongues(texts) {
    var each = texts.map(tongue), sum = [0, 0, 0, 0];
    each.forEach(function (s, i) { var len = Math.min(3, texts[i].length / 12), top = Math.max.apply(null, s) || 1; s.forEach(function (v, k) { sum[k] += v / top * len; }); });
    var main = sum.indexOf(Math.max.apply(null, sum));
    return {main: sum[main] ? LANGS[main] : "", each: each.map(function (s, i) {
      var b = s.indexOf(Math.max.apply(null, s));
      return LANGS[b !== main && s[b] > 1.3 * s[main] && s[b] - s[main] > 120 ? b : main];
    })};
  }

  // Sentences: after a full stop, unless it belongs to a date, a number or something short like "ca."
  var SHORT = /(?:^|[\s(])(?:ca|z\.\s?B|bzw|inkl|zzgl|evtl|usw|Nr|Str|St|Dr|Prof|Tel|tel|Sig|Sigg|S|Ss|art|Art|n|N|p|es|ecc|min|max|M|Mme|Mlle|av|bd|etc|ex)$/;
  function sentences(t, lang) {
    var out = [], last = 0, re = /([.!?…]+["”»)]*)\s+(?=["“„«(]?[A-ZÀ-ÖØ-Þ0-9])/g, m;
    while ((m = re.exec(t))) {
      var before = t.slice(last, m.index);
      if (m[1][0] === "." && (SHORT.test(before) || (lang === "de" && /(?:^|\s|\/|-)\d{1,2}$/.test(before)))) continue;
      out.push(t.slice(last, m.index + m[1].length)); last = re.lastIndex;
    }
    out.push(t.slice(last));
    // the engine takes about a hundred words at once
    return out.reduce(function (r, s) {
      while (s.length > 420) { var c = Math.max(s.lastIndexOf("; ", 400), s.lastIndexOf(", ", 400), s.lastIndexOf(": ", 400)); if (c < 80) c = s.lastIndexOf(" ", 400); if (c < 80) break; r.push(s.slice(0, c + 1)); s = s.slice(c + 1).trim(); }
      r.push(s); return r;
    }, []).filter(function (s) { return s.trim(); });
  }
  // SOSTA VIETATA is easier to translate as Sosta vietata
  function calm(t) {
    var up = (t.match(/[A-ZÀ-ÖØ-Þ]/g) || []).length, low = (t.match(/[a-zß-öø-ÿ]/g) || []).length;
    if (up < 4 || low > up * 0.35) return t;
    var c = t.toLowerCase(); return c.charAt(0).toUpperCase() + c.slice(1);
  }
  function first(t, like) { return /^[^a-zß-öø-ÿ]*[A-ZÀ-ÖØ-Þ]/.test(like) ? t.replace(/^([^A-Za-zÀ-ÿ]*)([a-zß-öø-ÿ])/, function (m, a, b) { return a + b.toUpperCase(); }) : t; }
  // the second half of a line starts small, unless it's a name
  function small(t) { return /^\S[A-Z]|^(?:Aosta|Ital|French|Fontina|Grana|Parm|Savoy|Bavaria|Barolo|Swiss|Castelmagno|Gorgonzola|Mont)|^\S+ [A-Z]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1); }
  // signs the engine knows only as bytes, like <0xE2><0x82><0xAC> for the euro sign
  function bytes(t) { return t.replace(/<0x[0-9A-F]{2}>(?:\s?<0x[0-9A-F]{2}>)*/g, function (m) { try { return decodeURIComponent((m.match(/[0-9A-F]{2}(?=>)/g) || []).map(function (x) { return "%" + x; }).join("")); } catch (e) { return ""; } }); }
  // "al burro" after a dish means with butter
  var WITH = {it: [/^(?:al|allo|alla|ai|agli|alle)\s+|^all'/i, "con "], fr: [/^(?:aux?|à la)\s+|^à l'/i, "avec "]};
  /* Times and other numbers have to be right. 13 Uhr, 14h30 and ore 9.30 become 13:00, 14:30 and 9:30, which the engine mostly
     leaves alone. If a number has changed all the same, only the words around the numbers go through the engine. */
  var TO = "(\\s*(?:bis|-|–|alle|a|à|et|e|und)\\s*)", HM = "([01]?\\d|2[0-4])(?:[.:]([0-5]\\d))?";
  function two(m) { return m || "00"; }
  function times(t, lang) {
    if (lang === "de") return t.replace(new RegExp("\\b" + HM + "(?:\\s*Uhr)?" + TO + HM + "\\s*Uhr\\b", "gi"), function (x, a, b, to, c, d) { return a + ":" + two(b) + to + c + ":" + two(d); }).replace(new RegExp("\\b" + HM + "\\s*Uhr\\b", "gi"), function (x, a, b) { return a + ":" + two(b); });
    if (lang === "fr") return t.replace(/\b([01]?\d|2[0-4])\s?[hH](?:\s?([0-5]\d))?(?![A-Za-z0-9/])/g, function (x, a, b) { return a + ":" + two(b); });
    return t.replace(new RegExp("\\b(dalle|dalle ore)\\s+" + HM + "(\\s+alle)(?: ore)?\\s+" + HM + "(?![\\d.,:]\\d|\\d)", "gi"), function (x, p, a, b, to, c, d) { return "dalle " + a + ":" + two(b) + to + " " + c + ":" + two(d); })
      .replace(new RegExp("\\b((?:(?:alle|dalle|le) )?ore|alle)\\s+" + HM + "(?![\\d.,:]\\d|\\d)", "gi"), function (x, p, a, b) { return p.replace(/^ore$/i, "alle").replace(/ ore$/i, "") + " " + a + ":" + two(b); })
      .replace(/\b([01]?\d|2[0-4])[.:]([0-5]\d)(\s*[-–]\s*)([01]?\d|2[0-4])[.:]([0-5]\d)\b/g, "$1:$2$3$4:$5");
  }
  function numbers(t) {
    return (t.replace(/(\d{1,2})(?:[.:](\d\d))?\s?([ap])\.?m\b\.?/gi, function (x, h, m, p) { return " " + ((+h % 12) + (/p/i.test(p) ? 12 : 0)) + ":" + two(m) + " "; }).match(/\d+/g) || []).map(Number).filter(Boolean).sort().join(" ");
  }
  function safe(s, say) {
    var o = bytes(say(s)).trim();
    if (numbers(s) === numbers(o)) return o;
    // the words between the numbers on their own
    return s.split(/(\d[\d.,:]*(?:\s*(?:bis|-|–|alle|à|a)\s*\d[\d.,:]*)?)/).map(function (p, i) {
      if (i % 2) return p.replace(/\s*(?:bis|alle|à|a)\s*/, " to ");
      return /[A-Za-zÀ-ÿ]{2}/.test(p) ? (/^\s/.test(p) ? " " : "") + (i ? small(bytes(say(p.trim())).trim()) : bytes(say(p.trim())).trim()).replace(/\.$/, "") + (/\s$/.test(p) ? " " : "") : p;
    }).join("");
  }
  function engine(t, lang, say) {
    var was = t; ((W && W.swaps[lang]) || []).forEach(function (s) { t = t.replace(s[0], s[1]); });
    t = times(t, lang);
    // a price stays as it is
    var o = sentences(t, lang).map(function (s) { return safe(calm(s.trim()), say); }).join(" ").replace(/€\s+(?=\d)/g, "€").replace(/\s+([,.;:!?])/g, "$1")
      .replace(/(\d:\d\d)\s*([-–/])\s*(?=\d{1,2}:\d\d)/g, "$1 $2 ");
    ((W && W.mends[lang]) || []).forEach(function (s) { if (s[0].test(was)) o = o.replace(s[1], s[2]); });
    return o;
  }

  /* What does it say? say(sentence) is the engine for that language. Returns {out, about, price, same}: about is a word
     about a dish, same means there is nothing to translate, like a name. */
  // words that go on with what was before, and need no comma
  var GOES = /^(?:con|e|ed|al|allo|alla|ai|agli|alle|in|su|sul|di|del|della|per|dal|dalle|fino|o|od|avec|et|au|aux|à|sur|de|du|pour|jusqu|ou|mit|und|im|auf|vom|von|an|oder|bis|ab|für)(?=[\s']|$)|^all'/i;
  function meaning(text, lang, say) {
    var t = text.trim(), price = "", tail = "", m;
    // a price or the numbers of the allergens at the end of a dish. Without a euro sign it could also be a time.
    if ((m = /^(.*[^\s\d.,€-])[\s.…]+((?:€|EUR\b)?\s?\d{1,3}(?:[.,]\d{1,2})?\s?(?:€|EUR)?)$/i.exec(t)) && (/€|eur/i.test(m[2]) || (/[.,]\d\d$/.test(m[2]) && !/\d[.:]\d\d/.test(m[1]) && !/(?:^|\s)(?:alle|dalle|delle|ore|h|fino|entro|bis|um|von|ab|vor|gegen|à|de|dès)$/i.test(m[1]))) && !/\d\s?(?:€|EUR)|(?:€|EUR)\s?\d/i.test(m[1])) { t = m[1]; price = m[2].trim(); }
    if ((m = /^(.*\S)\s*(\((?:\s*[A-Z0-9]{1,2}\s*[,.;]?)+\))$/.exec(t))) { t = m[1]; tail = " " + m[2]; }
    // a protected name of origin says nothing here, and confuses the engine
    t = t.replace(/\s+(?:D\.?O\.?P|I\.?G\.?P|A\.?O\.?P|DOCG?|STG)\b\.?(?=\s|$|,)/g, "");
    if (!/[A-Za-zÀ-ÿ]{2}/.test(t) || lang === "en" || !W[lang]) return {out: text, about: "", price: "", same: true};
    var D = W[lang], c = calm(t), k = W.key(c), hit = D.all[k];
    if (hit) return {out: hit.t + tail, about: hit.about, price: price, same: false};
    // a dish at the start of a longer line
    var w = c.split(/\s+/), kw = w.map(W.key), n, i;
    function rest(from) {
      var r = w.slice(from).join(" ").replace(/^[,:\s-]+/, ""), at, goes = GOES.test(r), end = D.ends[W.key(r)] || D.styles[W.key(r)];
      if (!r) return "";
      if (end) return " " + end;
      if ((at = /^(?:(?:alle )?ore|alle|um|à|h)?\s*(\d{1,2}[.:h]\d\d)(?:\s*(?:uhr|h))?$/i.exec(r))) return " at " + at[1];
      return (goes ? " " : ", ") + small(say ? engine(WITH[lang] ? r.replace(WITH[lang][0], WITH[lang][1]) : r, lang, say) : r);
    }
    for (n = Math.min(D.words + 1, w.length - 1); n > 0; n--) {
      var d = D.dishes[W.key(w.slice(0, n).join(" "))];
      if (!d || (n === 1 && w.length > 7)) continue;
      var go = rest(n);
      return {out: (/ on$/.test(d.t) ? d.t + go.replace(/^,/, "") : (go.charAt(0) === "," ? d.t : d.t.replace(/, .+/, "")) + go) + tail, about: d.about || (go.charAt(0) !== "," && /, /.test(d.t) ? d.t.replace(/^.+?, /, "").replace(/^./, function (x) { return x.toUpperCase(); }) : ""), price: price, same: false};
    }
    // the way it's made, in a short line: alla valdostana, alla mugnaia
    if (say && w.length < 10) for (i = 1; i < w.length; i++) for (n = Math.min(4, w.length - i); n > 1; n--) {
      var way = D.styles[kw.slice(i, i + n).join(" ")];
      if (way) return {out: first(engine(w.slice(0, i).join(" "), lang, say), t) + " " + way + rest(i + n) + tail, about: "", price: price, same: false};
    }
    if (!say) return {out: "", about: "", price: price, same: false};
    var o = first(engine(c, lang, say), t);
    return {out: o + tail, about: "", price: price, same: W.key(o) === W.key(t)};
  }

  var api = {times: times, numbers: numbers, load: load, tongue: tongue, tongues: tongues, sentences: sentences, meaning: meaning, LANGS: LANGS};
  root.Meaning = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof self !== "undefined" ? self : globalThis);

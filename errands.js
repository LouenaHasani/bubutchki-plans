/* Finds where something they need to do fits into a planned day: the closest supermarket, pharmacy, cash machine or place to
   change money (needs.js) that's open when they pass by. No internet and no AI needed: it knows the places, their opening
   hours and where the stops of the day are.

   Errands.find(plan, kind, stops, opt) gives the possibilities, best first:
     stops: the day in order, [{id, name, a, b, ll, home, drive, side, settled}], a and b in minutes since midnight.
            home: where they're staying. settled: they're back there for good, so nothing comes after it.
     opt:   {now: minutes since midnight on the day itself, by: "car", "transit" or "walk", way: the longest way on foot}
   and each one is {place, at, stay, near, by, mins, until, ask, unknown, usual}: near is the stop it's close to, mins the way
   from there, until when it closes, ask that nobody published its hours for that day, unknown that nobody knows them at all,
   and usual that it isn't a place from the list but whatever Google Maps finds near that stop. */
(function (root) {
  var DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"], WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  function mins(t) { var p = t.split(":"); return +p[0] * 60 + +p[1]; }
  function hhmm(m) { return ("0" + Math.floor(m / 60) % 24).slice(-2) + ":" + ("0" + m % 60).slice(-2); }
  function city(c) { return ((root.NEEDS || {}).cities || {})[c] || {places: [], holidays: [], usual: {}, links: {}, none: {}, home: []}; }
  function kindOf(id) { return ((root.NEEDS || {}).kinds || []).filter(function (k) { return k.id === id; })[0] || null; }
  function onDay(list, date) { return (list || []).some(function (d) { return d === date || d === date.slice(5); }); }

  /* The opening hours on a date, as [[from, to]] in minutes: [] is closed, null is not known. rules: see open in needs.js. */
  function hours(rules, date, holidays) {
    if (!rules) return null;
    if (rules === "always") return [[0, 1440]];
    var wd = DAYS[new Date(date + "T12:00:00").getDay()], holiday = onDay(holidays, date), best = -1, out = [];
    rules.split(";").forEach(function (r) {
      var w = r.trim().split(/\s+/), k = w[0], rank = -1;
      if (k === date) rank = 4; else if (k === date.slice(5)) rank = 3; else if (k === "holiday") rank = holiday ? 2 : -1;
      else if (/^[a-z]{3}(-[a-z]{3})?$/.test(k)) { var p = k.split("-"), i = WEEK.indexOf(p[0]), j = WEEK.indexOf(p[1] || p[0]), n = WEEK.indexOf(wd); if (n >= i && n <= j) rank = 1; }
      if (rank < 0 || rank < best) return;
      best = rank;
      out = w.slice(1).filter(function (x) { return x !== "closed"; }).map(function (x) { return x.split("-").map(mins); });
    });
    return out;
  }
  // is it open from then on for so long? Gives the closing time, or null
  function openFor(h, at, stay) { var x = (h || []).filter(function (p) { return at >= p[0] && at + stay <= p[1]; })[0]; return x ? x[1] : null; }

  // straight to metres, and what that means on foot and by car. The streets make it longer than a straight line.
  function dist(a, b) { var r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) / 2 * r), y = (b[0] - a[0]) * r; return Math.sqrt(x * x + y * y) * 6371000; }
  function foot(m) { return Math.max(1, Math.round(m * 1.3 / 70)); }
  // the way between two points: on foot if it's short, or else however they get around
  function way(a, b, by, most) {
    if (!a || !b) return {by: by, mins: 0, none: true};
    var m = dist(a, b), f = foot(m);
    if (f <= (by === "walk" ? most : Math.min(most, 15))) return {by: "walk", mins: f};
    return by === "car" ? {by: "car", mins: Math.round(4 + m * 1.4 / 500)} : {by: "transit", mins: Math.round(10 + m * 1.4 / 350)};
  }

  // from a stop to a place. A stop out of town is as far from town as its drive (plans.js) says
  function leg(s, p, by, most) {
    if (!s || !s.ll) return null;
    if ((s.drive || 0) >= 10 && dist(s.ll, p.ll) > 5000) return {by: by === "transit" ? "transit" : "car", mins: s.drive};
    return way(s.ll, p.ll, by, most);
  }

  function find(plan, kind, stops, opt) {
    opt = opt || {};
    var K = kindOf(kind), C = city(plan.city), out = [], most = opt.way || 25, by = opt.by || "walk";
    if (!K) return out;
    var list = C.places.filter(function (p) { return p.kind === kind; });
    var end = stops.length; stops.some(function (s, i) { if (s.settled) { end = i; return true; } return false; });
    // the gaps: before the first stop, between two, and after the last one before they're home for good
    for (var i = 0; i <= end; i++) {
      var prev = stops[i - 1] || null, next = stops[i] || null, from = prev && !prev.home ? prev : null, to = next && !next.home ? next : null;
      if (!from && !to) continue;
      var first = Math.max(opt.now == null ? 0 : opt.now + 10, prev ? prev.b : 8 * 60);
      var anchors = [from, to].filter(Boolean), cands = list.slice();
      // no place on the list anywhere near: whatever Google Maps finds by this stop, at the usual hours
      anchors.forEach(function (s) {
        if (!s.ll || !(C.usual || {})[kind] || list.some(function (p) { return dist(p.ll, s.ll) < 500; })) return;
        cands.push({kind: kind, id: "near-" + s.id, near: s, ll: s.ll, open: C.usual[kind], usual: true});
      });
      cands.forEach(function (p) {
        // only what's really close to one of the two stops. Out of town a place further off isn't on the way
        var a = leg(from, p, by, most), b = leg(to, p, by, most);
        var close = a && b ? (a.mins <= b.mins ? a : b) : a || b;
        if (!close || close.mins > (close.by === "walk" ? most : 20)) return;
        var h = hours(p.open, plan.date, C.holidays), ask = hoursAsk(p, plan.date), known = h && !ask;
        // not known: offered in the daytime, with a word that it's better to call first
        if (!known) h = ask && h && h.length ? h : [[9 * 60, 12 * 60 + 30], [15 * 60 + 30, 18 * 60 + 30]];
        var way1 = a ? a.mins : from ? 15 : 0, way2 = b ? b.mins : to ? 15 : 0, t0 = Math.ceil((first + way1) / 5) * 5;
        var last = next ? next.a - way2 - K.stay - (next.home && !next.settled ? 10 : 0) : 21 * 60, at = null, until = null;
        if (next && next.settled) last = Math.max(last, t0 + 45);   // back home a little later is fine
        // before the first stop it's as late as it can be, so nobody has to get up for it
        var step = prev ? 5 : -5;
        for (var t = prev ? t0 : Math.floor(last / 5) * 5; t >= t0 && t <= last && at == null; t += step) { until = openFor(h, t, K.stay); if (until != null) at = t; }
        if (at == null) return;
        var left = stops.slice(i, end).filter(function (s) { return !s.home; }).length;
        // what it costs: the detour, waiting for it to open, carrying the shopping around, and not knowing the hours
        var base = from && to && from.ll && to.ll ? Math.max((from.drive || 0) >= 10 || (to.drive || 0) >= 10 ? Math.abs((from.drive || 0) - (to.drive || 0)) : 0, dist(from.ll, to.ll) < 5000 ? way(from.ll, to.ll, by, most).mins : 0) : 0;
        var cost = Math.max(0, way1 + way2 - base) + (at - t0) * 0.15 + (K.last ? left * 14 : i * 4) + (known ? 0 : ask ? 25 : 18) + (p.usual ? 6 : 0) + (from ? 0 : 8);
        var near = a && (!b || a.mins <= b.mins) ? from : to;
        out.push({place: p, at: at, stay: K.stay, near: near, before: near === to, by: close.by, mins: p.usual ? 0 : close.mins, until: known && until < 1440 ? until : null, always: known && until >= 1440, ask: !!ask, unknown: !known && !ask, usual: !!p.usual, cost: cost, prev: prev && prev.id, next: next && next.id});
      });
    }
    // each place once, at its best time
    var seen = {};
    return out.sort(function (x, y) { return x.cost - y.cost; }).filter(function (x) { if (seen[x.place.id]) return false; seen[x.place.id] = 1; return true; });
  }
  function hoursAsk(p, date) { return onDay((p.ask || "").split(";").map(function (x) { return x.trim(); }).filter(Boolean), date); }
  // is it (still) open then? For something that's in the day already
  function fits(plan, place, at, stay) {
    var h = hours(place.open, plan.date, city(plan.city).holidays);
    return !h || hoursAsk(place, plan.date) || openFor(h, at, stay) != null;
  }

  /* Breakfast where they're staying, without any food there yet: the supermarket to get it from, and when. That morning if
     one opens by half past eight (and before they want to eat), or else the day before. {place, morning: true, from} or
     {place, day: the day before, until}, or null if nobody knows one. In a city where there's a supermarket on every corner
     (usual) it's {usual: true, morning: true, from}. today: today's date, now: minutes since midnight on the day itself. */
  function supplies(plan, today, now, eat) {
    var C = city(plan.city), food = C.places.filter(function (p) { return p.kind === "food"; });
    var list = (C.home || []).map(function (id) { return food.filter(function (p) { return p.id === id; })[0]; }).filter(Boolean);
    if (!list.length) list = food;
    function first(date, f) { for (var i = 0; i < list.length; i++) { if (hoursAsk(list[i], date)) continue; var x = f(hours(list[i].open, date, C.holidays), list[i]); if (x) return x; } return null; }
    var u = !(C.home || []).length && (hours((C.usual || {}).food, plan.date, C.holidays) || [])[0];
    if (u && u[0] <= 510 && u[0] + 45 <= (eat || 540) && !(now != null && now + 45 > (eat || 540))) return {usual: true, morning: true, from: u[0]};
    var here = first(plan.date, function (h, p) { var x = (h || [])[0]; return x && x[0] <= 510 && x[0] + 45 <= (eat || 540) && !(now != null && now + 45 > (eat || 540)) ? {place: p, morning: true, from: x[0]} : null; });
    if (here) return here;
    var d = new Date(plan.date + "T12:00:00"); d.setDate(d.getDate() - 1);
    var was = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    if (was < today) return null;
    return first(was, function (h, p) { var x = (h || []).slice(-1)[0]; return x ? {place: p, day: was, until: x[1]} : null; });
  }

  var api = {find: find, hours: hours, openFor: openFor, fits: fits, supplies: supplies, kind: kindOf, city: city, dist: dist, foot: foot, hhmm: hhmm, mins: mins, ask: hoursAsk};
  root.Errands = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

/* Scoring: keeps only the places that are open on the plan's date and time, then picks one per slot
   with the highest total, and finds the answers behind each pick. Exhibitions and closures come from
   live.js, the forecast from weather.js. replan() reworks a day that is already planned, from how he
   feels now, and keeps what still fits. */
(function (root) {
  var DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  var MOOD_WEIGHT = 3;

  function inRange(date, r) {
    if (r[0].length === 10) return date >= r[0] && date <= r[1];
    var d = date.slice(5);
    return r[0] <= r[1] ? d >= r[0] && d <= r[1] : d >= r[0] || d <= r[1];
  }
  // Is the date inside one of these periods? No periods means always.
  function during(date, list) { return !list || !date || list.some(function (r) { return inRange(date, r); }); }
  function listed(date, list) {
    return (list || []).some(function (x) { return x.length === 10 ? x === date : x === date.slice(5); });
  }
  function mins(t) { var p = t.split(":"); return +p[0] * 60 + +p[1]; }
  function hhmm(m) { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
  function many(x) { return x == null ? [] : [].concat(x); }
  function copy(o) { var c = {}; for (var k in o) c[k] = o[k]; return c; }
  // a text in the language of the app (lang.js), or in English without it
  function T(s, v) { return root.T ? root.T(s, v) : v ? s.replace(/\{(\w+)\}/g, function (m, k) { return v[k] == null ? m : v[k]; }) : s; }
  var weekdays = {};
  function weekday(date) { return weekdays[date] || (weekdays[date] = DAYS[new Date(date + "T12:00:00").getDay()]); }

  /* what's on, from live.js */
  function live(id) { return (root.LIVE && root.LIVE.places && root.LIVE.places[id]) || {}; }
  function closure(id, date) {
    return (live(id).closed || []).filter(function (c) { return date >= c.from && (!c.to || date <= c.to); })[0] || null;
  }
  function showsOn(id, date) {
    return (live(id).shows || []).filter(function (s) { return date >= s.from && date <= s.to; });
  }

  /* food where they're staying: plan.food lists the meals they said they have food for that day, like ["lunch",
     "dinner"]. It's never assumed: without it a day is planned as if there's none. In plans.js a slot says which meal
     falls into it (meal), a place if you go there to eat (eats), and a meal at home that it needs the food (kitchen). */
  function has(plan, meal) { return !!meal && many(plan.food).indexOf(meal) >= 0; }
  // the meals of a city's day, in order: what they can say they have food for. With now (minutes since midnight, on the
  // day itself) without the ones that are over, because nothing can start in that part of the day any more.
  function meals(plan, now) {
    var over = {}, from = floorOf(plan, now), L = noon(plan), kept = many(plan.kept);
    if (now != null) plan.slots.forEach(function (s) {
      // over: too late for it, breakfast at noon, or it has already started
      if (tooLate(plan, s.id, from) || (L && early(s)) || (kept.indexOf(s.id) >= 0 && (s.kitchen || s.meal !== "lunch"))) over[s.meal] = true;
    });
    return plan.slots.filter(function (s) { return !s.late || L; }).map(function (s) { return s.meal; }).filter(function (m, i, all) { return m && !over[m] && all.indexOf(m) === i; });
  }
  // Does a question, an answer or a line on a card fit the food they have? eatOut: "dinner" only comes up without food
  // for dinner, food: "dinner" only with it.
  function foodOk(x, plan) { return !(x.eatOut && has(plan, x.eatOut)) && !(x.food && !has(plan, x.food)); }
  // Does a question make sense for this trip? One with trip: {money: 1} isn't asked when the trip already answers it.
  function tripOk(q, plan) { var g = plan.trip, x = q.trip; return !g || !x || !Object.keys(x).every(function (k) { return many(x[k]).indexOf(g[k]) >= 0; }); }
  // A text in its version for someone with food: alt: {food: "lunch", t: "..."} on an answer, or a pitch on a place.
  function say(x, plan, key) { var k = key || "t"; return x.alt && x.alt[k] && has(plan, x.alt.food) ? x.alt[k] : x[k]; }

  /* the trip, from the quiz at the very beginning (trip.js): plan.trip = {n: how many people, kids: "" or "small" (under 6)
     or "big" (6 to 13), money: 1 (watching it) to 3, car: true or false, walk: 1 (as little as possible) to 3, cat: true or
     false}. suits says if a place fits it: cost 3 is out when they watch the money, age is the youngest who may come, two is
     for places that take at least two, small is too small for five or more, cat only makes sense with a cat along, and
     without a car a place out of town needs a bus. Without a trip, everything fits. */
  function suits(o, plan) {
    var g = plan.trip;
    if (!g) return true;
    if (o.cost >= 3 && g.money === 1) return false;
    if (o.age && g.kids && o.age > (g.kids === "small" ? 3 : 8)) return false;
    if (o.two && g.n < 2) return false;
    if (o.small && g.n > 4) return false;
    if (o.cat && !g.cat) return false;
    return g.car !== false || !((o.drive || 0) >= 10) || !!o.bus;
  }
  // what the trip adds to the points of his answers
  function tripTags(g) {
    var t = {};
    function add(o) { for (var k in o) t[k] = (t[k] || 0) + o[k]; }
    if (!g) return t;
    if (g.money === 1) add({value: 2, treat: -2}); else if (g.money === 3) add({treat: 1});
    if (g.kids) add({playful: 2, sled: 1, carriage: 1, castle: 1, games: 1});
    if (g.n > 4) add({sharing: 1, lively: 1});
    return t;
  }

  /* walking: walks stay short (WALKS in plans.js). most: the most minutes on foot in one go, usual: a walk with the way
     to or from it, way: the longest way between two stops. Whoever wants to walk less (the trip) gets shorter ones. */
  function walks(plan) {
    var w = root.WALKS || {most: 90, usual: 60, way: 45}, less = plan && plan.trip && plan.trip.walk;
    return less === 1 ? {most: 30, usual: 25, way: 15} : less === 2 ? {most: 45, usual: 45, way: 25} : w;
  }
  // How long the way between two places takes on foot, in minutes, at an easy pace. null if nobody knows where they are (ll).
  function wayOnFoot(a, b) {
    if (!a || !b || !a.ll || !b.ll) return null;
    var r = Math.PI / 180, x = (b.ll[1] - a.ll[1]) * r * Math.cos((a.ll[0] + b.ll[0]) / 2 * r), y = (b.ll[0] - a.ll[0]) * r;
    // the streets make it about a third longer than a straight line, and 70 metres a minute is an easy pace
    return Math.round(Math.sqrt(x * x + y * y) * 6371000 * 1.3 / 70 / 5) * 5;
  }
  // Is a way of so many minutes fine on foot, with the walk right before or after it (beside)?
  function footOk(way, beside, plan) {
    var w = walks(plan), all = way + (beside || 0);
    return way <= w.way && all <= w.most && (all <= w.usual || way <= 15);
  }
  /* "Walking" as the way of getting around: how each stop of a day is really reached. A stop out of town is by car, and
     so is every way that would make too long a walk (footOk): in Munich it's by public transport instead. In Aosta the
     car is up at the flat, so it comes along for the whole outing, from leaving the flat to being back.
       day: the stops in order, [{slot, option}].
     Returns {stops: [{by, why, other, mins}], back}: by is walk, car or transit; why is far (out of town), along (the car
     is needed for another stop, other) or long (too long on foot, mins if known); back is the way home at the end. */
  function onFoot(raw, day) {
    var n = day.length, h = raw.home, out = day.map(function () { return {by: "walk"}; }), back = "walk";
    function o(i) { return day[i].option; }
    function loop(i) { return i > 0 && o(i).routes ? o(i).routes[o(i - 1).id] : null; }
    function foot(i) { var l = loop(i); return (l && l.mins) || o(i).onFoot || 0; }
    function far(i) { return (o(i).drive || 0) >= 10; }
    if (!h) {
      for (var j = 1; j < n; j++) {
        // a loop starts and ends at the stop before it
        var from = loop(j - 1) ? o(j - 2) : o(j - 1), w = loop(j) ? 0 : wayOnFoot(from, o(j));
        if (w != null && !footOk(w, foot(j - 1) + foot(j), raw)) out[j] = {by: !raw.modes || raw.modes.indexOf("transit") >= 0 ? "transit" : "car", why: "long", mins: w};
      }
      return {stops: out, back: back};
    }
    for (var a = 0; a < n; a++) {
      if (o(a).home) continue;
      var b = a, trip = null, long = false;
      while (b + 1 < n && !o(b + 1).home) b++;
      long = !footOk(h.walk + (o(a).afoot || 0), foot(a), raw) || !footOk(h.up + (o(b).afoot || 0), foot(b), raw);
      for (var i = a; i <= b; i++) {
        if (far(i)) { trip = trip || o(i); out[i] = {by: "car", why: "far"}; }
        else if (i > a && far(i - 1)) out[i] = {by: "car"};
        else if (i > a && !footOk(Math.max(o(i).afoot || 0, o(i - 1).afoot || 0, 10), foot(i) + foot(i - 1), raw)) { long = true; out[i] = {by: "car", why: "long"}; }
      }
      if (trip || long) {
        // with the car along, nobody walks to or from a place outside the old town
        for (i = a + 1; i <= b; i++) if (out[i].by === "walk" && (o(i).afoot || o(i - 1).afoot)) out[i] = {by: "car"};
        if (!far(a)) out[a] = trip ? {by: "car", why: "along", other: trip} : {by: "car", why: "long"};
        if (b + 1 < n) out[b + 1] = {by: "car"}; else back = "car";
      }
      a = b;
    }
    return {stops: out, back: back};
  }

  /* the weather, from weather.js. wx: the forecast for a spot on a date, or null. sky: that day in one word, clear,
     cloud, snow or rain. */
  function wx(spot, date) { var s = root.WEATHER && root.WEATHER.spots && root.WEATHER.spots[spot]; return (s && date && s[date]) || null; }
  function sky(w) {
    if (!w) return "";
    if (w.snow >= 1 && w.snow >= w.rain) return "snow";
    return w.rain >= 1 ? "rain" : w.sun >= 0.5 ? "clear" : "cloud";
  }
  function spotName(plan, id) { return T(((plan.spots || {})[id] || {}).name || "the mountains"); }
  function deg(n) { return (n < 0 ? "\u2212" + -n : String(n)) + "\u00b0"; }
  /* Does the weather fit what a place needs that day (weather: {...} in plans.js)? null if it does, or the reason
     why not. plan.sky is what he sees outside, if he answered that today, and counts more than the forecast.
     Without a forecast nobody knows if it's cold enough or clear enough, so a place that needs that stays out.
     sure: only say no when the forecast says no, for a day that is already planned. */
  function weatherNo(n, plan, sure) {
    if (!n || !plan.date || plan.past) return null;
    var w = wx(n.at, plan.date), s = plan.sky || sky(w), lift = /^the /.test(n.what || ""), v = {place: spotName(plan, n.at), what: T(n.what || "this"), t: w ? deg(w.hi) : ""};
    var white = !!w && (w.snow >= 1 || plan.sky === "snow");
    if (n.clear && s && s !== "clear") return T(s === "cloud" ? "It's cloudy in {place}, so there's no view." : s === "snow" ? "Snow is forecast in {place}, so there's no view." : "Rain is forecast in {place}, so there's no view.", v);
    // rain down here can be snow up there, so what he sees only counts for where he is
    if (plan.sky === "rain" && (n.dry || (n.rain != null && n.rain <= 3)) && (plan.questions || []).some(function (q) { return q.sky === n.at; })) return T("It's raining in {place}.", v);
    if (!w) return sure || !(n.cold != null || n.snow || (n.clear && !s)) ? null : T("There's no forecast for that day yet.");
    if (n.cold != null && w.hi > n.cold) return T("It gets up to {t} in {place}, too mild for {what}.", v);
    if (n.warm != null && w.hi < n.warm) return T("It only gets up to {t} in {place}, too cold for {what}.", v);
    if (n.snow && w.ground != null && w.ground + w.snow < n.snow) return T("There isn't enough snow in {place} for {what}.", v);
    if (n.rain != null && w.rain > n.rain) return T("Rain is forecast in {place}.", v);
    if (n.dry && (w.rain >= 1 || white)) return T(white ? "Snow is forecast in {place}." : "Rain is forecast in {place}.", v);
    if (n.wind != null && w.gust > n.wind) return T(lift ? "Strong wind is forecast in {place}, so {what} may not run." : "Strong wind is forecast in {place}, too windy for {what}.", v);
    if (n.frost && w.lo > 0 && w.snow < 1) return T("It isn't freezing in {place}.", v);
    return null;
  }

  // A place that's closed over midday (break in plans.js): from when until when nobody starts there, in minutes, or null.
  function middayOff(o, date) {
    var r = o.open || {}, p = date && (r.periods || []).filter(function (x) { return x.break && during(date, x.dates); })[0], g = (p || r).break, d = date ? weekday(date) : "";
    if (g && !Array.isArray(g)) g = d in g ? g[d] : g.other;
    return g ? [mins(g[0]), mins(g[1])] : null;
  }
  // Is place o open on this date ("YYYY-MM-DD") at this time ("HH:MM")? With minutes, it also has to stay
  // open that long, so a visit never runs past closing time.
  function openAt(o, date, time, minutes) {
    var r = o.open;
    if (!r) return true;
    var day = date ? weekday(date) : null, period = null;
    if (date) {
      if (r.dates && !r.dates.some(function (x) { return inRange(date, x); })) return false;
      if (listed(date, r.closedOn)) return false;
      period = (r.periods || []).filter(function (p) { return p.dates.some(function (x) { return inRange(date, x); }); })[0] || null;
      var days = period ? period.days : r.days;
      if (days && days.indexOf(day) < 0 && !listed(date, r.alsoOn)) return false;
    }
    var off = time ? middayOff(o, date) : null;
    if (off && mins(time) >= off[0] && mins(time) < off[1]) return false;
    var special = date && r.hours && (r.hours[date] || r.hours[date.slice(5)]);
    var hours = (period && period.hours) || r.hours;
    var h = special || (hours && ((day && hours[day]) || hours.other));
    if (h && time) {
      var t = mins(time), a = mins(h[0]);
      if (!h[1]) return t >= a;
      var b = mins(h[1]);
      if (b <= a) { b += 1440; if (t < a) t += 1440; }
      return t >= a && t < b && t + (minutes || 0) <= b;
    }
    return true;
  }

  /* something long on foot comes in two halves with a café in between (pause in plans.js). When the break is if it starts
     at this time, and the first of its cafés that's open for all of it: {at, cafe}. null if none is. */
  function pauseAt(o, date, time) {
    var p = o.pause, at = p ? hhmm(mins(time) + p.after) : "";
    var cafe = p ? p.cafes.filter(function (c) { return openAt(c, date, at, p.mins); })[0] : null;
    return cafe ? {at: at, cafe: cafe} : null;
  }
  // Can he start here at this time? It has to stay open for the whole visit, and a café for the break if there is one. For a
  // meal it's enough to be there an hour before they close.
  function goes(o, date, time, minutes) { return openAt(o, date, time, minutes || (o.eats ? Math.min(o.stay || 120, 60) : o.stay || 120)) && (!o.pause || !!pauseAt(o, date, time)); }

  /* free start times from slots.json, for places with needsFree (the escape rooms): the list for that day, or
     null if nobody checked that day. The app only hands the planner a recent check; without one it's null. */
  function freeOn(id, date) {
    var d = root.SLOTS && root.SLOTS.days && date && root.SLOTS.days[date];
    return d ? (d[id] || []) : null;
  }

  /* A day to plan: the quiz of a city in CITIES (plans.js) on a date, with what only holds that day: slots,
     questions and answers with dates (or not), its bookings, and the city's lines for that weekday or date.
     null if the city can't be planned that day. Its id is city and date, like "munich-2027-01-15". */
  function onDate(x, date) { return !!x && (!x.dates || during(date, x.dates)) && !(x.not && during(date, x.not)); }
  function day(cities, city, date) {
    var c = cities && cities[city];
    if (!c || !/^\d{4}-\d{2}-\d{2}$/.test(date || "") || isNaN(new Date(date + "T12:00:00")) || (c.dates && !during(date, c.dates))) return null;
    var sp = {};
    [weekday(date), date.slice(5), date].forEach(function (k) { var v = (c.days || {})[k]; if (v) for (var f in v) sp[f] = v[f]; });
    return {id: city + "-" + date, city: city, date: date, options: c.places, pairs: c.pairs, travel: c.travel, modes: c.modes,
      taste: c.taste, challenges: c.challenges, home: c.home, where: c.where, spots: c.spots, show: c.show, bookings: (c.bookings || {})[date] || {},
      slots: c.slots.filter(function (s) { return onDate(s, date); }), questions: c.questions.filter(function (q) { return onDate(q, date); }),
      from: sp.from, skip: sp.skip, note: sp.note, about: sp.about};
  }

  // Builds the day's options from the shared library: open places only, in the right weather, with bookings and
  // exhibitions. times[slot] lists every start time that works; at[slot] is the first of them. weathered lists
  // the places that are open but that the weather rules out, with the reason. A café or restaurant isn't offered for
  // a meal they have food for, unless it's booked or he looks for one himself (plan.wide, for the search).
  function prepare(plan) {
    if (plan._ready) return plan;
    var meal = {}, after = {}, lunch = {}, begun = {}, L = noon(plan), ate = many(plan.ate);
    plan.slots.forEach(function (s) { meal[s.id] = s.meal; after[s.id] = s.after; lunch[s.id] = !!s.kitchen; begun[s.id] = early(s) && !!(L || ate.indexOf(s.meal) >= 0); });
    var places = plan.options || root.PLACES || [], book = plan.bookings || {}, skip = plan.skip || [], free = plan.times || {}, opts = [], weathered = [];
    places.forEach(function (o) {
      if (skip.indexOf(o.id) >= 0) return;
      var b = book[o.id];
      if ((o.onFoot || 0) > walks(plan).most) return;   // too long a walk
      if (!b && !suits(o, plan)) return;   // not for this trip
      if (plan.date && closure(o.id, plan.date)) return;
      var shows = plan.date ? showsOn(o.id, plan.date) : [];
      if (o.needsShow && !shows.length) return;
      var at = {}, times = {}, slots = [];
      // a place that has to have a free slot only comes up at the times that were still free at the last check
      var open = o.needsFree && !b ? freeOn(o.id, plan.date) || [] : null;
      o.slots.forEach(function (s) {
        if (b && b.slot && b.slot !== s) return;
        if (o.eats && !b && !plan.wide && has(plan, meal[s])) return;
        if (o.kitchen && !has(plan, meal[s])) return;
        // lunch out is a stop of its own only when the day starts around noon. Then the day out isn't lunch as well, and
        // there's no breakfast any more
        if ((o.eats && !b && meal[s] === "lunch" && lunch[s] !== !!L) || begun[s]) return;
        // they said they've already had that meal
        if ((o.eats || o.kitchen) && !b && !plan.wide && meal[s] && ate.indexOf(meal[s]) >= 0) return;
        // after a dinner at home nobody goes out again (after on a slot)
        if (after[s] && has(plan, after[s]) && !o.home && !b && !plan.wide) return;
        // a booking fixes the time; otherwise the day's free start times, if they were checked, or the usual ones
        var ok = many(b && b.at ? b.at : (free[o.id] && free[o.id][s]) || o.at[s]).filter(function (t) { return goes(o, plan.date, t) && (!open || open.indexOf(t) >= 0); });
        if (ok.length) { slots.push(s); at[s] = ok[0]; times[s] = ok; }
      });
      if (!slots.length) return;
      var no = b ? null : weatherNo(o.weather, plan);
      if (no) { weathered.push({id: o.id, name: o.name, why: no}); return; }
      var c = copy(o);
      c.slots = slots; c.at = at; c.times = times; c.shows = shows;
      if (b) { c.about = false; c.booked = b; if (b.note) c.facts = [b.note].concat(o.facts || []); }
      opts.push(c);
    });
    var slots = plan.slots.filter(function (s) { return opts.some(function (o) { return o.slots.indexOf(s.id) >= 0; }); });
    var out = copy(plan);
    out.options = opts; out.slots = slots; out.pairs = plan.pairs || root.PAIRS || []; out.library = places; out.weathered = weathered; out.all = plan.slots; out._ready = true;
    return out;
  }

  // The points per tag: what you already know you like (taste), what the trip adds, plus every answer. An answer about a meal out doesn't
  // count any more once they have food for that meal.
  function tally(plan, picks) {
    var t = tripTags(plan.trip), base = plan.taste || {};
    for (var k in base) t[k] = (t[k] || 0) + base[k];
    picks.forEach(function (ai, qi) {
      var q = plan.questions[qi], a = q && q.a[ai];
      if (!a || !foodOk(q, plan) || !foodOk(a, plan) || !tripOk(q, plan)) return;
      for (var k in a.tags) t[k] = (t[k] || 0) + a.tags[k];
    });
    return t;
  }
  function score(tags, t) { var s = 0; for (var k in tags) s += tags[k] * (t[k] || 0); return s; }
  // A place can count differently at one time of day: slotTags replaces its tags in that slot.
  function tagsIn(o, slot) { return (o.slotTags && o.slotTags[slot]) || o.tags; }
  // The exhibition on now that suits him best, if the place has any.
  function bestShow(o, t) {
    var best = null, top = -Infinity;
    (o.shows || []).forEach(function (s) { var v = score(s.tags || {}, t); if (v > top) { top = v; best = s; } });
    return best;
  }
  // How well a place fits. A museum gets the points of its best show too. One with a collection of its own
  // never loses points for a show he'd skip; the Kunsthalle has nothing else, so its show counts either way.
  function fit(o, t, slot) {
    var v = score(tagsIn(o, slot), t), s = bestShow(o, t);
    if (s) { var w = score(s.tags || {}, t); v += o.needsShow ? w : Math.max(w, 0); }
    return v;
  }
  function tagsWithShow(o, slot, t) {
    var g = copy(tagsIn(o, slot)), s = bestShow(o, t);
    if (s) for (var k in s.tags) g[k] = (g[k] || 0) + s.tags[k];
    return g;
  }
  function pair(plan, a, b) {
    for (var i = 0; i < plan.pairs.length; i++) { var p = plan.pairs[i]; if (p.a === a && p.b === b) return p; }
    return null;
  }

  // Minutes from one stop to the next: the pair's own time if it has one. Places with a drive (minutes by car
  // from where you stay, as in Aosta) are that far apart: the difference if they're up the same side of the
  // valley, both drives added up if not. Anything else takes the plan's usual travel time.
  function travel(plan, a, b) {
    var p = pair(plan, a.id, b.id), base = plan.travel || 30;
    if (p && p.travel != null) return p.travel;
    // where you're staying (home: true in plans.js): no time between two things at home, and the town's own
    // time (home.travel) between home and a stop in town
    var h = plan.home && plan.home.travel;
    if (h != null && (a.home || b.home)) {
      if (a.home && b.home) return 5;
      if (!(a.home ? b : a).drive) return h;
    }
    if (a.drive == null || b.drive == null || (!a.drive && !b.drive)) return base;
    if (a.side && a.side === b.side) return Math.max(base, Math.abs(a.drive - b.drive) + 10);
    return Math.max(base, a.drive + b.drive);
  }
  // The earliest a changeable stop can start: 20 minutes from now on the day itself, and never before the
  // plan's own start (from: "11:30" on New Year's Day). null = no limit.
  function floorOf(plan, now) {
    var a = now == null ? null : Math.ceil((now + 20) / 15) * 15, b = plan.from ? mins(plan.from) : null;
    return a == null ? b : b == null ? a : Math.max(a, b);
  }
  // a place he already has on another day of the same trip (plan.used) counts less: a lot for a trip you make
  // once (once: true), not at all for one that's fine every day (again: true), a little for anything else
  function usedCost(o) { return o.once ? 45 : o.again ? 0 : 10; }

  // When can o start after the stop before it, and not before floor? It takes the first of its wanted
  // times that fits. A flexible ("about") place moves later, in quarter hours, if it is still open long
  // enough then. null = it doesn't fit.
  function startAfter(plan, prev, prevStart, o, wants, floor) {
    var earliest = floor || 0;
    if (prev) earliest = Math.max(earliest, prevStart + (prev.stay || 120) + travel(plan, prev, o));
    // on the day itself they still have to get there: a drive counts from now, from the stop before if they've only just
    // been there, or else from where they're staying
    if (floor != null && plan.at != null) {
      var near = prev && prevStart + (prev.stay || 120) > plan.at - 60, way = near && Math.max(prev.drive || 0, o.drive || 0) >= 10 ? travel(plan, prev, o) : o.drive || 0;
      if (way >= 10) earliest = Math.max(earliest, plan.at + 20 + way);
    }
    for (var i = 0; i < wants.length; i++) { var w = mins(wants[i]); if (w >= earliest) return w; }
    if (!o.about) return null;
    var m = Math.ceil(earliest / 15) * 15;
    // nothing starts after midnight: that would be the next day
    if (m >= 24 * 60) return null;
    // in the middle of its midday break: right after that
    var off = middayOff(o, plan.date);
    if (off && m >= off[0] && m < off[1]) m = off[1];
    return goes(o, plan.date, hhmm(m)) ? m : null;
  }

  // On the day itself (plan.at), from when on something new can start: a little after now, or once the stop they're at is over
  // (plan.busy). null on any other day.
  function freeFrom(plan, now) {
    var at = now == null ? plan.at : now;
    return at == null ? null : Math.max(floorOf(plan, at), plan.busy ? Math.ceil(plan.busy / 15) * 15 : 0);
  }
  // Is this start too late for its part of the day (until on a slot)? Breakfast at two in the afternoon is lunch. A place
  // can have a latest start of its own there (last): dinner is over by nine, but a bar or a film can still wait.
  function tooLate(plan, slot, start, o) { return plan.slots.some(function (s) { var u = (o && o.last && o.last[slot]) || s.until; return s.id === slot && u && start > mins(u); }); }
  // Is a part of the day over, so nothing can start in it any more? from: when the first new stop could start.
  function over(plan, slot, from) {
    return from != null && tooLate(plan, slot, from) && !(plan.options || []).some(function (o) { return o.last && o.last[slot] && o.slots.indexOf(slot) >= 0 && from <= mins(o.last[slot]); });
  }
  /* The time they take the quiz counts, on the day itself (plan.at, minutes since midnight): the day starts after it, and
     only what's still ahead gets asked and planned. Around noon (from start to until on the slot for lunch) lunch comes
     first, at home or out, and breakfast is over. noon is that slot, or null. A slot with late: true (lunch in Munich, where
     a day usually starts with brunch) is only there then, or when they've already had breakfast, and not on a day that
     did start with brunch (kept: the parts of the day that have already started). early: is this a meal before lunch? */
  function noon(plan) {
    var from = freeFrom(plan), ate = many(plan.ate), kept = many(plan.kept);
    return from == null ? null : (plan.all || plan.slots).filter(function (s) {
      if (s.late && kept.some(function (k) { return early(slotOf(plan, k)); })) return false;
      return s.start && from <= mins(s.until) && (from >= mins(s.start) || (s.late && ate.indexOf("brunch") >= 0));
    })[0] || null;
  }
  function early(s) { return s.meal === "breakfast" || s.meal === "brunch"; }
  // Can this place still come up on that day? With now (minutes since midnight, on the day itself) only if it
  // still fits before it closes.
  function canCome(P, id, now) {
    var o = P.options.filter(function (x) { return x.id === id; })[0], floor = now == null ? floorOf(P, now) : freeFrom(P, now), kept = many(P.kept);
    return !!o && o.slots.some(function (s) {
      if (kept.indexOf(s) >= 0) return false;   // that part of the day has already started
      var start = P.slots.some(function (x) { return x.id === s; }) ? startAfter(P, null, null, o, o.times[s], floor) : null;
      return start != null && !tooLate(P, s, start, o);
    });
  }
  // Can anything still happen that day, at the time they take the quiz?
  function left(plan) { var P = prepare(plan); return P.options.some(function (o) { return canCome(P, o.id, plan.at); }); }
  // The answers a question offers that day, as numbers in its list: the ones inside their dates, and an answer
  // about certain places (needs) only while one of them can come up, so nobody picks sledding in the rain. The same
  // goes for food: nobody gets asked about a café when breakfast is in the kitchen.
  function answers(plan, q, now, ready) {
    var P = ready || null, out = [];
    q.a.forEach(function (a, i) {
      if (!onDate(a, plan.date) || !foodOk(a, plan) || !timely(a, plan) || (a.hadnt && many(plan.ate).indexOf(a.hadnt) >= 0)) return;
      if (a.needs) { P = P || prepare(plan); if (!many(a.needs).some(function (id) { return canCome(P, id, now); })) return; }
      out.push(i);
    });
    return out;
  }
  // Does a question or an answer make sense at the time they take the quiz? until: not once the day starts later than that.
  // from: only on the day itself, once it does ("We've already eaten.").
  function timely(x, plan) {
    var from = freeFrom(plan);
    return !(x.from && (from == null || from < mins(x.from))) && !(x.until && from != null && from > mins(x.until));
  }
  // The words of a question. After dark some need others: late: {from: "16:45", q: "..."}.
  function ask(q, plan) { return q.late && timely({from: q.late.from}, plan) ? q.late.q : q.q; }
  // The questions he gets, in order, as numbers in the plan's list: without the ones the forecast answered (plan.auto),
  // and a question about a meal only if it fits the food they have. On the day itself (plan.at: the time the quiz started)
  // there's none about a part of the day that's over (slot, until) or has already started (plan.kept), or about a meal they've
  // already had (plan.ate), and none that has only one answer left. noon: only when the day starts with lunch. pos: where a question comes, if not at its own
  // place in the list (new ones go at the end of the list, so answers saved before still line up).
  function asks(plan) {
    var qs = plan.questions, pos = function (i) { return qs[i].pos == null ? i : qs[i].pos; }, from = freeFrom(plan), L = noon(plan), ate = many(plan.ate), kept = many(plan.kept), P = null;
    return qs.map(function (q, i) { return i; }).filter(function (i) {
      var q = qs[i], s = q.slot && slotOf(plan, q.slot);
      if ((plan.auto && plan.auto[i] != null) || !foodOk(q, plan) || !tripOk(q, plan) || !timely(q, plan) || (q.noon && (!L || kept.indexOf(L.id) >= 0))) return false;
      if (plan.at == null) return true;
      if (s && kept.indexOf(s.id) >= 0) return false;
      // a meal they've already had: only the question where they said so stays, because its answer has to count
      if (s && s.meal && ate.indexOf(s.meal) >= 0) { if (!q.a.some(function (a) { return a.ate; })) return false; }
      else if (s && s.id && (over(plan, s.id, from) || (L && early(s)))) return false;
      return answers(plan, q, plan.at, P = P || prepare(plan)).length > 1;
    }).sort(function (a, b) { return pos(a) - pos(b); });
  }
  // Questions the forecast can answer: the one about the sky (sky: a spot), as {question: answer}. The app only
  // uses it for a later day; on the day itself he looks outside.
  function auto(plan) {
    var out = {};
    plan.questions.forEach(function (q, qi) {
      var s = q.sky && sky(wx(q.sky, plan.date)); if (s === "rain" && !q.a.some(function (a) { return a.sky === s; })) s = "cloud";
      if (s) q.a.forEach(function (a, ai) { if (a.sky === s && out[qi] == null) out[qi] = ai; });
    });
    return out;
  }

  /* Lunch at home is a part of the day of its own (kitchen: true on the slot), and only there when they have food for
     it. It has no fixed place: usually it comes after the day out, before it when the day starts late, and it stays
     out when they're away over lunch, so they take it along (foodLines). versions lists these days to try. fixed: the
     stops that stay, and from: when the first new stop can start, both as in search. Planned around lunchtime, a day
     without it still leaves 45 minutes to eat before going out (wait).
     A day that starts around noon (noon) has lunch in it, at home or out, unless the trip comes with lunch (fed: true on a
     place). If there's no time for a trip after it, the trip goes, and a day without any lunch is the last resort (cost). Whoever has had dinner already doesn't need another stop
     before the bar. */
  function versions(plan, fixed, from) {
    var list = lunches(plan, fixed || {}, from);
    if (many(plan.ate).indexOf("dinner") >= 0) list.slice().forEach(function (p) {
      var slots = p.slots.filter(function (s) { return s.meal !== "dinner" || (fixed || {})[s.id]; });
      if (slots.length < p.slots.length && slots.some(function (s) { return s.after === "dinner"; })) { var q = copy(p); q.slots = slots; list.push(q); }
    });
    return list;
  }
  function lunches(plan, f, from) {
    var L = plan.slots.filter(function (s) { return s.kitchen; })[0];
    if (!L) return [plan];
    var at = plan.slots.indexOf(L), rest = plan.slots.filter(function (s) { return s !== L; }), trip = at > 0 ? rest[at - 1] : null;
    var first = copy(plan), bare = copy(plan), fl = f[L.id], ft = trip && f[trip.id];
    bare.slots = rest;
    var out = rest.some(function (s) { var x = f[s.id]; return x && x.done ? mins(x.at) + (x.o.stay || 120) > from : s.meal === "breakfast"; });
    if (from >= 660 && from <= 855 && !out) bare.wait = 45;
    if (trip) { var l = copy(L); l.first = true; first.slots = rest.slice(0, at - 1).concat([l], rest.slice(at - 1)); }
    if (!fl && noon(plan) === L) {
      var fed = copy(bare), less = copy(plan), gone = trip && trip.meal === "lunch" && !ft; fed.wait = 0; fed.fed = true; bare.cost = 100;
      less.slots = plan.slots.filter(function (s) { return s !== trip; }); less.cost = 30;
      return (trip && !(ft && ft.done) ? [first] : []).concat([plan], rest.some(function (s) { return s.meal === "lunch"; }) ? [fed] : [], gone ? [less] : [], [bare]);
    }
    if (!fl) return [plan].concat(trip && !(ft && ft.done) ? [first] : [], [bare]);
    if (!trip) return [plan];
    if (ft && ft.at && fl.at) return [mins(ft.at) < mins(fl.at) ? plan : first];
    return fl.done ? [first] : [plan, first];
  }
  // Is this a good time for lunch at home? At least three hours after breakfast. Before the day out (first) only if
  // the morning is over: the stop before ends at 11:00 or later, or the day starts then.
  function lunchtime(plan, i, start, chosen, times, from) {
    var prev = chosen[i - 1];
    if (plan.slots[i].first && Math.max(prev ? times[i - 1] + (prev.stay || 120) : 0, from || 0) < 660) return false;
    return !plan.slots.slice(0, i).some(function (s, k) { return s.meal === "breakfast" && start < times[k] + 180; });
  }
  // The best of several versions of a day. Lunch at home counts a little extra, so it's there whenever the day leaves
  // room for it, but a trip he really wants still wins.
  function seek(plans, t, opt) {
    var top = null;
    plans.forEach(function (p) {
      var x = search(p, t, opt);
      if (!x) return;
      x.plan = p; x.total = x.score + (p.slots.some(function (s) { return s.kitchen; }) ? 4 : 0) - (p.cost || 0);
      if (!top || x.total > top.total) top = x;
    });
    return top;
  }

  /* Whoever goes back to where they're staying in the afternoon or the evening stays there: nothing out comes after it.
     A morning, a brunch or a lunch at home doesn't count, the day has only just begun. On New Year's Eve you can go out
     again for midnight (again: true on that slot). settles: is this stop one of those? */
  function settles(slot, o) { return !!(o && o.home && slot && !slot.kitchen && ["breakfast", "brunch", "lunch"].indexOf(slot.meal) < 0); }
  // Is somebody back home for good before the stop with this number? day: [{slot, option}], done: ids of stops already over.
  function settled(plan, day, i, done) {
    return day.slice(0, i).some(function (x) { return settles(slotOf(plan, x.slot), x.option) && !(done && done.indexOf(x.option.id) >= 0); });
  }

  // Tries every combination and keeps the best one.
  //   fixed:  {slot: {o, at, done}} stops that stay. at = their time (or their usual time if left out),
  //           done = already over, so its time can't move.
  //   avoid:  {slot: id} a place not to use in that slot.   prefer: {slot: id} wins a tie in that slot.
  //   from:   no changeable stop starts before this (minutes since midnight).
  //   swap:   a change of plans, so places marked swapOnly can come up too.
  //   only:   {slot: [ids]} the places to choose from in that slot.
  //   still:  the stops in fixed should stay where they are: moving one costs a little, and it never leaves its part
  //           of the day (until).   busy: [[from, to]] times something else is planned, in minutes.
  function search(plan, t, opt) {
    opt = opt || {};
    var first = opt.from == null ? null : opt.from + (plan.wait || 0);
    var slots = plan.slots.map(function (s) { return s.id; }), fixed = opt.fixed || {}, top = null, memo = {}, used = {};
    (plan.used || []).forEach(function (id) { used[id] = true; });
    function fitOf(o, s) { var k = o.id + "|" + s; return k in memo ? memo[k] : (memo[k] = fit(o, t, s)); }
    // kind can be one word or a list: a stop that is two things at once clashes with either
    function kinds(o) { return [].concat(o.kind || []); }
    // same: the id of the same place under another name, like a restaurant for lunch that's also there for dinner
    function clash(o, others) { var k = kinds(o); return others.some(function (c) { return (c.same || c.id) === (o.same || o.id) || kinds(c).some(function (x) { return k.indexOf(x) >= 0; }); }); }
    // the places for each slot, and the most each slot could still add: a branch that can't beat the best day
    // found so far stops early. It only skips days that would lose or tie, so the day it finds stays the same.
    var cand = slots.map(function (s) { return fixed[s] ? [fixed[s].o] : plan.options.filter(function (o) {
      return o.slots.indexOf(s) >= 0 && !(opt.only && opt.only[s] && opt.only[s].indexOf(o.id) < 0);
    }); });
    var bonus = (opt.prefer ? 0.5 : 0) + Math.max.apply(null, [0].concat((plan.pairs || []).map(function (p) { return p.bonus || 0; })));
    var rest = [0];
    for (var j = slots.length - 1; j >= 0; j--) {
      var m = Math.max.apply(null, [-Infinity].concat(cand[j].map(function (o) { return fitOf(o, slots[j]); })));
      rest.unshift(rest[0] + (m === -Infinity ? 0 : m) + bonus);
    }
    function walk(i, chosen, times, score) {
      if (i === slots.length) { if (!top || score > top.score) top = {score: score, chosen: chosen.slice(), times: times.slice()}; return; }
      if (top && score + rest[i] <= top.score) return;
      var s = slots[i], f = fixed[s], prev = chosen[i - 1];
      var later = slots.slice(i + 1).map(function (x) { return fixed[x] && fixed[x].o; }).filter(Boolean);
      var cands = cand[i];
      cands.forEach(function (o) {
        var start;
        if (f) {
          // free: the place he picked in the search, which can't start in the past and needs its route like the walk
          if (f.free && o.routes && !(prev && o.routes[prev.id])) return;
          // what has already happened can't have a new stop before it that ends later
          if (f.done && prev && !(fixed[slots[i - 1]] || {}).done && mins(f.at) < times[i - 1] + (prev.stay || 120)) return;
          start = f.done ? mins(f.at) : startAfter(plan, prev, times[i - 1], o, f.at ? [f.at] : (o.times && o.times[s]) || [o.at[s]], f.free ? opt.from : null);
        } else {
          if (o.swapOnly && !opt.swap && (o.swapOnly === true || o.swapOnly.indexOf(s) >= 0)) return;
          // back home already, so only what's at home comes now; and nobody goes home who still has to go out again,
          // unless it's a change of plans where they keep that stop themselves
          if (!o.home && !plan.slots[i].again && chosen.some(function (c, k) { return settles(plan.slots[k], c) && !(fixed[slots[k]] && fixed[slots[k]].done); })) return;
          if (!opt.swap && settles(plan.slots[i], o) && plan.slots.some(function (x, k) { return k > i && fixed[x.id] && !fixed[x.id].o.home && !x.again; })) return;
          if (opt.avoid && opt.avoid[s] === o.id) return;
          if (clash(o, chosen) || clash(o, later)) return;
          if (o.needs && !chosen.some(function (c) { return c.id === o.needs; })) return;
          // a place with routes (the walk) only comes after a stop it has a route from
          if (o.routes && !(prev && o.routes[prev.id])) return;
          start = startAfter(plan, prev, times[i - 1], o, (o.times && o.times[s]) || [o.at[s]], first);
        }
        if (start == null || ((!f || f.free) && tooLate(plan, s, start, o))) return;
        var moved = opt.still && f && f.at && !f.done ? start - mins(f.at) : 0;
        if (moved > 0 && tooLate(plan, s, start, o)) return;
        if (!f && plan.slots[i].kitchen && !lunchtime(plan, i, start, chosen, times, opt.from)) return;
        // this day has no lunch of its own, so it has to come with the trip
        if (!f && plan.fed && plan.slots[i].meal === "lunch" && !(o.fed && start <= 780)) return;
        if (!f && (opt.busy || []).some(function (x) { return start < x[1] && start + (o.stay || 120) > x[0]; })) return;
        var p = prev ? pair(plan, prev.id, o.id) : null;
        var extra = (p ? p.bonus : 0) + (opt.prefer && opt.prefer[s] === o.id ? 0.5 : 0);
        // a long drive between two stops costs a little, and so does a place already on another day
        if (prev) extra -= Math.max(0, travel(plan, prev, o) - 45) / 10;
        if (!f && used[o.id]) extra -= usedCost(o);
        extra -= moved / 10;
        chosen.push(o); times.push(start);
        walk(i + 1, chosen, times, score + fitOf(o, s) + extra);
        chosen.pop(); times.pop();
      });
    }
    walk(0, [], [], 0);
    return top;
  }

  // The two answers that count most for a place. For a meal at home only what he said about that meal.
  function quizReasons(plan, picks, o, slot, t) {
    var reasons = [], g = tagsWithShow(o, slot, t), meal = o.kitchen ? slotOf(plan, slot).meal : "";
    picks.forEach(function (ai, qi) {
      var q = plan.questions[qi], a = q && q.a[ai], c = 0;
      // unsaid: answered by the forecast, so it isn't something he said
      if (!a || (plan.unsaid && plan.unsaid[qi] != null) || !foodOk(q, plan) || !foodOk(a, plan) || !tripOk(q, plan)) return;
      if (meal && q.food !== meal && a.food !== meal) return;
      for (var k in a.tags) c += a.tags[k] * (g[k] || 0);
      if (c > 0) reasons.push({t: say(a, plan), c: c});
    });
    reasons.sort(function (x, y) { return y.c - x.c; });
    return reasons.slice(0, 2).map(function (r) { return r.t; });
  }
  function moodReasons(moods, o, slot, t) {
    var g = tagsWithShow(o, slot, t);
    return (moods || []).filter(function (m) { return score(m.tags, g) > 0; }).map(function (m) { return m.t; });
  }

  function build(plan, top, t, reasonsFor) {
    var slots = plan.slots.map(function (s) { return s.id; });
    return top.chosen.map(function (orig, i) {
      var o = copy(orig);
      o.at = {}; o.at[slots[i]] = hhmm(top.times[i]); o.show = bestShow(orig, t);
      var p = i ? pair(plan, top.chosen[i - 1].id, o.id) : null;
      return {slot: slots[i], option: o, reasons: reasonsFor(o, slots[i]), pairWhy: p ? p.why : ""};
    });
  }

  // A stop that is already in his day, even if it wouldn't be offered now: an escape room you've booked
  // shows as taken at the next check, and it still has to stay in his day. The same goes for a place that has moved
  // to another part of the day since.
  function known(plan, id, slot, at) {
    var o = plan.options.filter(function (x) { return x.id === id && x.slots.indexOf(slot) >= 0; })[0];
    if (o) return o;
    var base = (plan.library || []).filter(function (x) { return x.id === id; })[0];
    if (!base || !at) return null;
    var c = copy(base);
    c.slots = [slot]; c.at = {}; c.at[slot] = at; c.times = {}; c.times[slot] = [at]; c.shows = showsOn(id, plan.date); c.about = false;
    return c;
  }

  // The meals he says they've already had (ate on an answer, like "We've already eaten.").
  function ate(plan, picks) {
    return (picks || []).map(function (ai, qi) { var q = plan.questions[qi], a = q && q.a[ai]; return a && foodOk(q, plan) ? a.ate : ""; }).filter(Boolean);
  }
  // When the last of these stops is over, in minutes: [{id, at}]
  function busy(raw, stops) {
    return Math.max.apply(null, [0].concat(stops.map(function (c) {
      var o = (raw.options || root.PLACES || []).filter(function (x) { return x.id === c.id; })[0];
      return c.at && o ? mins(c.at) + (o.stay || 120) : 0;
    })));
  }
  // the plan with that, and with the parts of the day that have already started (current: the day so far, with done)
  function soFar(raw, picks, current, but) {
    var p = copy(raw); p.ate = ate(raw, picks).filter(function (m) { return m !== but; });
    var done = (current || []).filter(function (c) { return c.done; });
    p.kept = done.map(function (c) { return c.slot; });
    p.busy = busy(raw, done);
    return p;
  }

  // The best day for his answers.
  //   keep: when he takes the quiz again on the day, the stops already done or under way, [{slot, id, at, reasons}].
  //         They stay as they are and the rest of the day is planned around them.
  //   now:  minutes since midnight on the day itself, so nothing new starts in the past.
  function best(raw, picks, opt) {
    opt = opt || {};
    var plan = prepare(soFar(raw, picks, (opt.keep || []).map(function (c) { return {slot: c.slot, id: c.id, at: c.at, done: true}; }))), t = tally(plan, picks), fixed = {}, kept = {};
    (opt.keep || []).forEach(function (c) {
      var o = known(plan, c.id, c.slot, c.at);
      if (o) { fixed[c.slot] = {o: o, at: c.at, done: true}; kept[c.slot] = c; }
    });
    // what already happened stays, even if that part of the day has nothing else to offer now
    var slots = plan.slots;
    plan = copy(plan); plan.slots = plan.all.filter(function (s) { return slots.indexOf(s) >= 0 || fixed[s.id]; });
    var from = floorOf(plan, opt.now);
    var top = seek(versions(plan, fixed, from), t, {fixed: fixed, from: from});
    // on the day itself, a part of the day that can't happen any more is left out, earliest first, so a quiz
    // taken at lunchtime plans the afternoon and evening without a brunch
    while (!top && opt.now != null) {
      var gone = plan.slots.filter(function (s) { return !fixed[s.id]; })[0];
      if (!gone) break;
      plan = copy(plan); plan.slots = plan.slots.filter(function (s) { return s !== gone; });
      top = seek(versions(plan, fixed, from), t, {fixed: fixed, from: from});
    }
    return top ? build(top.plan, top, t, function (o, s) { return kept[s] ? kept[s].reasons || [] : quizReasons(plan, picks, o, s, t); }) : [];
  }

  // The day for answers given before, with the same places: ids is {slot: id}. null if a place is gone.
  function rebuild(raw, picks, ids) {
    var plan = prepare(raw), t = tally(plan, picks), fixed = {}, ok = true;
    for (var s in ids) {
      var o = known(plan, ids[s], s, (plan.library || []).filter(function (x) { return x.id === ids[s]; }).map(function (x) { return [].concat(x.at[s] || [])[0]; })[0]);
      if (o) fixed[s] = {o: o}; else ok = false;
    }
    if (!ok || plan.slots.some(function (s) { return !fixed[s.id]; })) return null;
    var top = search(plan, t, {fixed: fixed});
    return top ? build(plan, top, t, function (o, s) { return quizReasons(plan, picks, o, s, t); }) : null;
  }

  // The parts of the day a planned day really has, in the city's order: planned after noon, it has no breakfast. With
  // room, the part for lunch at home comes in too if they have food for it, so a change can make room for it.
  function asIs(plan, current, room) {
    var p = copy(plan);
    p.slots = plan.all.filter(function (s) {
      return current.some(function (c) { return c.slot === s.id; }) || (room && s.kitchen && has(plan, s.meal));
    });
    return p;
  }
  function slotOf(plan, id) { return (plan.all || plan.slots).filter(function (s) { return s.id === id; })[0] || {}; }
  // What changed, for the marks on the cards: "new" for another place, "moved" for another time.
  function mark(day, was) {
    day.forEach(function (x) {
      var c = was[x.slot];
      if (!c || c.id !== x.option.id) x.changed = "new";
      else if (c.at !== x.option.at[x.slot]) x.changed = "moved";
    });
    return day;
  }

  // Reworks a planned day.
  //   current: the day as it is now, [{slot, id, at, reasons, pairWhy, done}]
  //   change:  the slots that may change. The others stay as they are.
  //   moods:   what he picked from MOODS. Without any, or with a fresh one, it finds different places.
  //   now:     minutes since midnight if the day is today, so nothing new starts in the past; else null.
  // Returns the new day, with changed: "new" on new places and "moved" on stops that only moved, or
  // null if nothing fits.
  function replan(raw, picks, current, change, moods, now) {
    var plan = prepare(soFar(raw, picks, current)), t = tally(plan, picks), fresh = !moods || !moods.length, fixed = {}, avoid = {}, prefer = {}, from = floorOf(plan, now);
    (moods || []).forEach(function (m) {
      for (var k in m.tags) t[k] = (t[k] || 0) + MOOD_WEIGHT * m.tags[k];
      if (m.fresh) fresh = true;
    });
    current.forEach(function (c) {
      // a part of the day where nothing new can start any more stays as it is
      var past = over(plan, c.slot, from), keep = c.done || past || change.indexOf(c.slot) < 0;
      var o = keep ? known(plan, c.id, c.slot, c.at) : plan.options.filter(function (x) { return x.id === c.id && x.slots.indexOf(c.slot) >= 0; })[0];
      if (o && keep) fixed[c.slot] = {o: o, at: c.at, done: !!c.done || past};
      else if (fresh && !slotOf(plan, c.slot).kitchen) avoid[c.slot] = c.id;
      else prefer[c.slot] = c.id;
    });
    var days = versions(asIs(plan, current, true), fixed, from);
    var top = seek(days, t, {fixed: fixed, avoid: avoid, prefer: prefer, from: from, swap: true});
    if (!top && fresh) top = seek(days, t, {fixed: fixed, prefer: prefer, from: from, swap: true});
    if (!top) return null;
    var was = {};
    current.forEach(function (c) { was[c.slot] = c; });
    return mark(build(top.plan, top, t, function (o, s) {
      var c = was[s];
      if (fixed[s] && c && c.reasons) return c.reasons;
      var r = moodReasons(moods, o, s, t);
      return r.length ? r : quizReasons(plan, picks, o, s, t);
    }), was);
  }

  // Puts a place he found with the search into his day, changing as little as possible: first every other stop
  // stays, and only if that doesn't work, only the stops already under way stay.
  //   current: the day as it is now, [{slot, id, at, reasons, pairWhy, done}], done = under way or over.
  //   id:      the place.   now: minutes since midnight if the day is today, else null.
  // Returns the new day, with changed as in replan, or null if the place doesn't fit.
  function swapIn(raw, picks, current, id, now) {
    var plan = prepare(soFar(raw, picks, current)), t = tally(plan, picks), from = floorOf(plan, now);
    var o = plan.options.filter(function (x) { return x.id === id; })[0];
    if (!o) return null;
    var was = {}, top = null;
    current.forEach(function (c) { was[c.slot] = c; });
    o.slots.forEach(function (s) {
      if (!was[s] || was[s].done || was[s].id === id) return;
      var p = asIs(plan, current), lunch = p.slots.some(function (x) { return x.kitchen; });
      // everything else stays; if that doesn't work, everything but lunch at home; and then only what's under way
      ["all", "lunch", "done"].some(function (keep) {
        var fixed = {};
        if (keep === "lunch" && !lunch) return false;
        current.forEach(function (c) {
          if (c.slot === s || !(c.done || keep === "all" || (keep === "lunch" && !slotOf(plan, c.slot).kitchen))) return;
          var k = known(p, c.id, c.slot, c.at);
          if (k) fixed[c.slot] = {o: k, at: c.at, done: !!c.done};
        });
        fixed[s] = {o: o, free: true};
        var found = seek(versions(p, fixed, from), t, {fixed: fixed, from: from, swap: true, still: lunch});
        if (!found) return false;
        var q = found.plan, changes = found.chosen.filter(function (c, i) { var w = was[q.slots[i].id]; return !w || w.id !== c.id; }).length + p.slots.length - q.slots.length;
        if (!top || changes < top.changes || (changes === top.changes && found.score > top.found.score)) top = {found: found, plan: q, changes: changes};
        return true;
      });
    });
    if (!top) return null;
    return mark(build(top.plan, top.found, t, function (x, s) {
      var c = was[s];
      return c && c.id === x.id ? c.reasons || [] : quizReasons(top.plan, picks, x, s, t);
    }), was);
  }

  /* They have food for a meal after all, or none any more, on a day that's already planned. Only that meal changes: with
     food, the café or restaurant for it makes way for a meal at home, and without, the meal at home makes way for what
     his answers pick. Every other stop stays, and only moves later if it has to. If that doesn't work, the stops after
     it may change too, and if nothing fits there at all, that part of the day is left out.
       raw.food: the food they have now.   meal: the one that changed.   busy: times of extra stops, as in search.
     Returns the day, with changed as in replan, or null if nothing fits. */
  function refood(raw, picks, current, meal, now, busy) {
    var plan = prepare(soFar(raw, picks, current, meal)), t = tally(plan, picks), on = has(plan, meal), from = floorOf(plan, now), fixed = {}, was = {}, only = {}, open = null;
    var p = asIs(plan, current, on && meal === "lunch");
    current.forEach(function (c) {
      var s = slotOf(plan, c.slot), o = known(plan, c.id, c.slot, c.at) || {}, past = c.done || over(plan, c.slot, from);
      was[c.slot] = c;
      var change = !past && s.meal === meal && !(raw.bookings || {})[c.id] && (on ? o.eats : o.home);
      if (!change) { if (o.id) fixed[c.slot] = {o: o, at: c.at, done: past}; return; }
      // no more food for lunch: the part for lunch at home goes, or it's lunch out if the day has only just started with it
      if (s.kitchen && !on && !noon(plan)) { p.slots = p.slots.filter(function (x) { return x.id !== s.id; }); return; }
      var home = plan.options.filter(function (x) { return x.home && x.slots.indexOf(c.slot) >= 0; });
      if (on && home.length) only[c.slot] = home.map(function (x) { return x.id; });
      open = c.slot;
    });
    function attempt(q, keep) { return seek(versions(q, keep, from), t, {fixed: keep, only: only, from: from, still: true, busy: busy}); }
    var top = attempt(p, fixed);
    if (!top && open) {
      var ids = p.slots.map(function (s) { return s.id; }), before = {};
      for (var k in fixed) if (fixed[k].done || (raw.bookings || {})[fixed[k].o.id] || ids.indexOf(k) < ids.indexOf(open)) before[k] = fixed[k];
      top = attempt(p, before);
    }
    if (!top && open) {
      var less = copy(p); less.slots = p.slots.filter(function (s) { return s.id !== open; });
      if (less.slots.length) top = attempt(less, fixed);
    }
    if (!top) return null;
    return mark(build(top.plan, top, t, function (o, s) {
      var c = was[s];
      return c && c.id === o.id ? c.reasons || [] : quizReasons(plan, picks, o, s, t);
    }), was);
  }

  /* A meal they have food for on a day when it isn't at home: a line for the stop it falls into.
       day: the stops in order, [{slot, option}].   Returns {slot: {meal, pack, t}}, pack: take it along. */
  function foodLines(raw, day) {
    var out = {}, where = T(raw.where || "at home");
    function from(x) { return mins(x.option.at[x.slot]); }
    function to(x) { return from(x) + (x.option.stay || 120); }
    if (has(raw, "lunch") && !day.some(function (x) { return slotOf(raw, x.slot).kitchen; })) {
      var away = day.filter(function (x) { return !x.option.home; });
      // away over lunchtime; or the day only starts around then; or lunch falls between two stops
      var over = away.filter(function (x) { return from(x) <= 750 && to(x) >= 780; })[0], first = away[0], gap = away.filter(function (x) { return to(x) >= 660 && to(x) < 870; }).pop();
      if (over) out[over.slot] = {meal: "lunch", pack: true, t: T("You have food for lunch, so pack it and take it along.")};
      else if (first && from(first) > 750 && from(first) <= 900) out[first.slot] = {meal: "lunch", t: T("You have food for lunch, so eat {where} before you go.", {where: where})};
      else if (gap) out[gap.slot] = {meal: "lunch", pack: true, t: T("You have food for lunch, so take it along and have it after this.")};
    }
    // an evening out with food for dinner: they eat once they're back, and stay
    if (has(raw, "dinner")) day.forEach(function (x) {
      if (slotOf(raw, x.slot).meal === "dinner" && !x.option.home && !x.option.eats) out[x.slot] = {meal: "dinner", t: T("You have food for dinner, so have it {where} when you're back.", {where: where})};
    });
    return out;
  }

  // Is a planned stop still on? null if it is, or a short reason if it isn't (closed for building work,
  // no exhibition any more, not open at that time, the forecast turned, too long a walk, or not a place for that part of
  // the day: notFor in plans.js). Used to warn about a day planned before the news.
  function check(raw, id, time, slot) {
    var o = (raw.options || root.PLACES || []).filter(function (x) { return x.id === id; })[0];
    if (!o || !raw.date) return null;
    var c = closure(id, raw.date);
    if (c) return T(c.why || "It's closed that day.");
    if (o.needsShow && !showsOn(id, raw.date).length) return T("There's no exhibition on that day.");
    if (!(raw.bookings || {})[id] && !openAt(o, raw.date, time)) return T("It isn't open at {time} that day.", {time: time});
    if (!raw.past && (o.onFoot || 0) > walks().most) return T("It's a longer walk than it should be.");
    if (!raw.past && slot && o.notFor && o.notFor[slot]) return T(o.notFor[slot]);
    return weatherNo(o.weather, raw, true);
  }

  // The films for "A film at home", best first, each with the two answers that count most for it.
  // Films under 100 minutes count as short, from 125 minutes as long.
  function films(list, quiz, picks) {
    var qs = quiz.questions, t = {}, base = quiz.taste || {};
    for (var k in base) t[k] = base[k];
    picks.forEach(function (ai, qi) { var a = qs[qi] && qs[qi].a[ai]; if (a) for (var k in a.tags) t[k] = (t[k] || 0) + a.tags[k]; });
    return list.map(function (f, i) {
      var g = copy(f.tags || {});
      g.short = f.mins <= 100 ? 2 : 0; g.long = f.mins >= 125 ? 2 : 0;
      var reasons = [];
      picks.forEach(function (ai, qi) {
        var a = qs[qi] && qs[qi].a[ai], c = 0;
        if (!a) return;
        for (var k in a.tags) c += a.tags[k] * (g[k] || 0);
        if (c > 0) reasons.push({t: a.t, c: c});
      });
      reasons.sort(function (x, y) { return y.c - x.c; });
      return {film: f, score: score(g, t), order: i, reasons: reasons.slice(0, 2).map(function (r) { return r.t; })};
    }).sort(function (x, y) { return y.score - x.score || x.order - y.order; });
  }

  var api = {day: day, onDate: onDate, films: films, best: best, rebuild: rebuild, replan: replan, swapIn: swapIn, prepare: prepare, openAt: openAt, goes: goes, pauseAt: pauseAt, check: check, answers: answers, asks: asks, ask: ask, ate: ate, auto: auto, noon: noon, left: left, busy: busy, floor: floorOf,
    has: has, meals: meals, foodOk: foodOk, say: say, refood: refood, foodLines: foodLines, walks: walks, wayOnFoot: wayOnFoot, footOk: footOk, onFoot: onFoot,
    tooLate: tooLate, wx: wx, sky: sky, deg: deg, weatherNo: weatherNo, suits: suits, tripOk: tripOk, settles: settles, settled: settled, slotOf: slotOf,
    tally: tally, points: fit, bestShow: bestShow, mins: mins, hhmm: hhmm, during: during, travel: function (raw, a, b) { return travel(prepare(raw), a, b); }};
  root.Planner = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

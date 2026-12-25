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

  /* the weather, from weather.js. wx: the forecast for a spot on a date, or null. sky: that day in one word, clear,
     cloud, snow or rain. */
  function wx(spot, date) { var s = root.WEATHER && root.WEATHER.spots && root.WEATHER.spots[spot]; return (s && date && s[date]) || null; }
  function sky(w) {
    if (!w) return "";
    if (w.snow >= 1 && w.snow >= w.rain) return "snow";
    return w.rain >= 1 ? "rain" : w.sun >= 0.5 ? "clear" : "cloud";
  }
  function spotName(plan, id) { return ((plan.spots || {})[id] || {}).name || "the mountains"; }
  function deg(n) { return (n < 0 ? "\u2212" + -n : String(n)) + "\u00b0"; }
  /* Does the weather fit what a place needs that day (weather: {...} in plans.js)? null if it does, or the reason
     why not. plan.sky is what he sees outside, if he answered that today, and counts more than the forecast.
     Without a forecast nobody knows if it's cold enough or clear enough, so a place that needs that stays out.
     sure: only say no when the forecast says no, for a day that is already planned. */
  function weatherNo(n, plan, sure) {
    if (!n || !plan.date || plan.past) return null;
    var w = wx(n.at, plan.date), at = spotName(plan, n.at), s = plan.sky || sky(w), what = n.what || "this";
    if (n.clear && s && s !== "clear") return (s === "cloud" ? "It's cloudy in " + at : (s === "snow" ? "Snow" : "Rain") + " is forecast in " + at) + ", so there's no view.";
    if (!w) return sure || !(n.cold != null || n.snow || (n.clear && !s)) ? null : "There's no forecast for that day yet.";
    if (n.cold != null && w.hi > n.cold) return "It gets up to " + deg(w.hi) + " in " + at + ", too mild for " + what + ".";
    if (n.warm != null && w.hi < n.warm) return "It only gets up to " + deg(w.hi) + " in " + at + ", too cold for " + what + ".";
    if (n.snow && w.ground != null && w.ground + w.snow < n.snow) return "There isn't enough snow in " + at + " for " + what + ".";
    if (n.rain != null && w.rain > n.rain) return "Rain is forecast in " + at + ".";
    if (n.dry && (w.rain >= 1 || w.snow >= 1 || plan.sky === "snow")) return (w.snow >= 1 || plan.sky === "snow" ? "Snow" : "Rain") + " is forecast in " + at + ".";
    if (n.wind != null && w.gust > n.wind) return "Strong wind is forecast in " + at + (/^the /.test(what) ? ", so " + what + " may not run." : ", too windy for " + what + ".");
    if (n.frost && w.lo > 0 && w.snow < 1) return "It isn't freezing in " + at + ".";
    return null;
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
      taste: c.taste, challenges: c.challenges, home: c.home, spots: c.spots, show: c.show, bookings: (c.bookings || {})[date] || {},
      slots: c.slots.filter(function (s) { return onDate(s, date); }), questions: c.questions.filter(function (q) { return onDate(q, date); }),
      from: sp.from, skip: sp.skip, note: sp.note, about: sp.about};
  }

  // Builds the day's options from the shared library: open places only, in the right weather, with bookings and
  // exhibitions. times[slot] lists every start time that works; at[slot] is the first of them. weathered lists
  // the places that are open but that the weather rules out, with the reason.
  function prepare(plan) {
    if (plan._ready) return plan;
    var places = plan.options || root.PLACES || [], book = plan.bookings || {}, skip = plan.skip || [], free = plan.times || {}, opts = [], weathered = [];
    places.forEach(function (o) {
      if (skip.indexOf(o.id) >= 0) return;
      if (plan.date && closure(o.id, plan.date)) return;
      var shows = plan.date ? showsOn(o.id, plan.date) : [];
      if (o.needsShow && !shows.length) return;
      var b = book[o.id], at = {}, times = {}, slots = [];
      // a place that has to have a free slot only comes up at the times that were still free at the last check
      var open = o.needsFree && !b ? freeOn(o.id, plan.date) || [] : null;
      o.slots.forEach(function (s) {
        if (b && b.slot && b.slot !== s) return;
        // a booking fixes the time; otherwise the day's free start times, if they were checked, or the usual ones
        var ok = many(b && b.at ? b.at : (free[o.id] && free[o.id][s]) || o.at[s]).filter(function (t) { return openAt(o, plan.date, t, o.stay || 120) && (!open || open.indexOf(t) >= 0); });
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
    out.options = opts; out.slots = slots; out.pairs = plan.pairs || root.PAIRS || []; out.library = places; out.weathered = weathered; out._ready = true;
    return out;
  }

  // The points per tag: what you already know you like (taste), plus every answer.
  function tally(plan, picks) {
    var t = {}, base = plan.taste || {};
    for (var k in base) t[k] = base[k];
    picks.forEach(function (ai, qi) {
      var q = plan.questions[qi], a = q && q.a[ai];
      if (!a) return;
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
    for (var i = 0; i < wants.length; i++) { var w = mins(wants[i]); if (w >= earliest) return w; }
    if (!o.about) return null;
    var m = Math.ceil(earliest / 15) * 15;
    // nothing starts after midnight: that would be the next day
    if (m >= 24 * 60) return null;
    return openAt(o, plan.date, hhmm(m), o.stay || 120) ? m : null;
  }

  // Is this start too late for its part of the day (until on a slot)? Breakfast at two in the afternoon is lunch.
  function tooLate(plan, slot, start) { return plan.slots.some(function (s) { return s.id === slot && s.until && start > mins(s.until); }); }
  // Can this place still come up on that day? With now (minutes since midnight, on the day itself) only if it
  // still fits before it closes.
  function canCome(P, id, now) {
    var o = P.options.filter(function (x) { return x.id === id; })[0], floor = floorOf(P, now);
    return !!o && o.slots.some(function (s) {
      var start = P.slots.some(function (x) { return x.id === s; }) ? startAfter(P, null, null, o, o.times[s], floor) : null;
      return start != null && !tooLate(P, s, start);
    });
  }
  // The answers a question offers that day, as numbers in its list: the ones inside their dates, and an answer
  // about certain places (needs) only while one of them can come up, so nobody picks sledding in the rain.
  function answers(plan, q, now) {
    var P = null, out = [];
    q.a.forEach(function (a, i) {
      if (!onDate(a, plan.date)) return;
      if (a.needs) { P = P || prepare(plan); if (!many(a.needs).some(function (id) { return canCome(P, id, now); })) return; }
      out.push(i);
    });
    return out;
  }
  // Questions the forecast can answer: the one about the sky (sky: a spot), as {question: answer}. The app only
  // uses it for a later day; on the day itself he looks outside.
  function auto(plan) {
    var out = {};
    plan.questions.forEach(function (q, qi) {
      var s = q.sky && sky(wx(q.sky, plan.date)); if (s === "rain") s = "cloud";
      if (s) q.a.forEach(function (a, ai) { if (a.sky === s && out[qi] == null) out[qi] = ai; });
    });
    return out;
  }

  // Tries every combination and keeps the best one.
  //   fixed:  {slot: {o, at, done}} stops that stay. at = their time (or their usual time if left out),
  //           done = already over, so its time can't move.
  //   avoid:  {slot: id} a place not to use in that slot.   prefer: {slot: id} wins a tie in that slot.
  //   from:   no changeable stop starts before this (minutes since midnight).
  //   swap:   a change of plans, so places marked swapOnly can come up too.
  function search(plan, t, opt) {
    opt = opt || {};
    var slots = plan.slots.map(function (s) { return s.id; }), fixed = opt.fixed || {}, top = null, memo = {}, used = {};
    (plan.used || []).forEach(function (id) { used[id] = true; });
    function fitOf(o, s) { var k = o.id + "|" + s; return k in memo ? memo[k] : (memo[k] = fit(o, t, s)); }
    // kind can be one word or a list: a stop that is two things at once clashes with either
    function kinds(o) { return [].concat(o.kind || []); }
    function clash(o, others) { var k = kinds(o); return others.some(function (c) { return c.id === o.id || kinds(c).some(function (x) { return k.indexOf(x) >= 0; }); }); }
    // the places for each slot, and the most each slot could still add: a branch that can't beat the best day
    // found so far stops early. It only skips days that would lose or tie, so the day it finds stays the same.
    var cand = slots.map(function (s) { return fixed[s] ? [fixed[s].o] : plan.options.filter(function (o) { return o.slots.indexOf(s) >= 0; }); });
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
          start = f.done ? mins(f.at) : startAfter(plan, prev, times[i - 1], o, f.at ? [f.at] : (o.times && o.times[s]) || [o.at[s]], f.free ? opt.from : null);
        } else {
          if (o.swapOnly && !opt.swap && (o.swapOnly === true || o.swapOnly.indexOf(s) >= 0)) return;
          if (opt.avoid && opt.avoid[s] === o.id) return;
          if (clash(o, chosen) || clash(o, later)) return;
          if (o.needs && !chosen.some(function (c) { return c.id === o.needs; })) return;
          // a place with routes (the walk) only comes after a stop it has a route from
          if (o.routes && !(prev && o.routes[prev.id])) return;
          start = startAfter(plan, prev, times[i - 1], o, (o.times && o.times[s]) || [o.at[s]], opt.from);
        }
        if (start == null || ((!f || f.free) && tooLate(plan, s, start))) return;
        var p = prev ? pair(plan, prev.id, o.id) : null;
        var extra = (p ? p.bonus : 0) + (opt.prefer && opt.prefer[s] === o.id ? 0.5 : 0);
        // a long drive between two stops costs a little, and so does a place already on another day
        if (prev) extra -= Math.max(0, travel(plan, prev, o) - 45) / 10;
        if (!f && used[o.id]) extra -= usedCost(o);
        chosen.push(o); times.push(start);
        walk(i + 1, chosen, times, score + fitOf(o, s) + extra);
        chosen.pop(); times.pop();
      });
    }
    walk(0, [], [], 0);
    return top;
  }

  // The two answers that count most for a place.
  function quizReasons(plan, picks, o, slot, t) {
    var reasons = [], g = tagsWithShow(o, slot, t);
    picks.forEach(function (ai, qi) {
      var q = plan.questions[qi], a = q && q.a[ai], c = 0;
      // unsaid: answered by the forecast, so it isn't something he said
      if (!a || (plan.unsaid && plan.unsaid[qi] != null)) return;
      for (var k in a.tags) c += a.tags[k] * (g[k] || 0);
      if (c > 0) reasons.push({t: a.t, c: c});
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
  // shows as taken at the next check, and it still has to stay in his day.
  function known(plan, id, slot, at) {
    var o = plan.options.filter(function (x) { return x.id === id && x.slots.indexOf(slot) >= 0; })[0];
    if (o) return o;
    var base = (plan.library || []).filter(function (x) { return x.id === id; })[0];
    if (!base || base.slots.indexOf(slot) < 0 || !at) return null;
    var c = copy(base);
    c.slots = [slot]; c.at = {}; c.at[slot] = at; c.times = {}; c.times[slot] = [at]; c.shows = showsOn(id, plan.date); c.about = false;
    return c;
  }

  // The best day for his answers.
  //   keep: when he takes the quiz again on the day, the stops already done or under way, [{slot, id, at, reasons}].
  //         They stay as they are and the rest of the day is planned around them.
  //   now:  minutes since midnight on the day itself, so nothing new starts in the past.
  function best(raw, picks, opt) {
    opt = opt || {};
    var plan = prepare(raw), t = tally(plan, picks), fixed = {}, kept = {};
    (opt.keep || []).forEach(function (c) {
      var o = known(plan, c.id, c.slot, c.at);
      if (o) { fixed[c.slot] = {o: o, at: c.at, done: true}; kept[c.slot] = c; }
    });
    var from = floorOf(plan, opt.now);
    var top = search(plan, t, {fixed: fixed, from: from});
    // on the day itself, a part of the day that can't happen any more is left out, earliest first, so a quiz
    // taken at lunchtime plans the afternoon and evening without a brunch
    while (!top && opt.now != null) {
      var gone = plan.slots.filter(function (s) { return !fixed[s.id]; })[0];
      if (!gone) break;
      plan = copy(plan); plan.slots = plan.slots.filter(function (s) { return s !== gone; });
      top = search(plan, t, {fixed: fixed, from: from});
    }
    return top ? build(plan, top, t, function (o, s) { return kept[s] ? kept[s].reasons || [] : quizReasons(plan, picks, o, s, t); }) : [];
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

  // Reworks a planned day.
  //   current: the day as it is now, [{slot, id, at, reasons, pairWhy, done}]
  //   change:  the slots that may change. The others stay as they are.
  //   moods:   what he picked from MOODS. Without any, or with a fresh one, it finds different places.
  //   now:     minutes since midnight if the day is today, so nothing new starts in the past; else null.
  // Returns the new day, with changed: "new" on new places and "moved" on stops that only moved, or
  // null if nothing fits.
  function replan(raw, picks, current, change, moods, now) {
    var plan = prepare(raw), t = tally(plan, picks), fresh = !moods || !moods.length, fixed = {}, avoid = {}, prefer = {};
    (moods || []).forEach(function (m) {
      for (var k in m.tags) t[k] = (t[k] || 0) + MOOD_WEIGHT * m.tags[k];
      if (m.fresh) fresh = true;
    });
    current.forEach(function (c) {
      var keep = c.done || change.indexOf(c.slot) < 0;
      var o = keep ? known(plan, c.id, c.slot, c.at) : plan.options.filter(function (x) { return x.id === c.id && x.slots.indexOf(c.slot) >= 0; })[0];
      if (o && keep) fixed[c.slot] = {o: o, at: c.at, done: !!c.done};
      else if (fresh) avoid[c.slot] = c.id;
      else prefer[c.slot] = c.id;
    });
    var from = floorOf(plan, now);
    var top = search(plan, t, {fixed: fixed, avoid: avoid, prefer: prefer, from: from, swap: true});
    if (!top && fresh) top = search(plan, t, {fixed: fixed, prefer: prefer, from: from, swap: true});
    if (!top) return null;
    var was = {};
    current.forEach(function (c) { was[c.slot] = c; });
    var day = build(plan, top, t, function (o, s) {
      var c = was[s];
      if (fixed[s] && c && c.reasons) return c.reasons;
      var r = moodReasons(moods, o, s, t);
      return r.length ? r : quizReasons(plan, picks, o, s, t);
    });
    day.forEach(function (x) {
      var c = was[x.slot];
      if (!c || c.id !== x.option.id) x.changed = "new";
      else if (c.at !== x.option.at[x.slot]) x.changed = "moved";
    });
    return day;
  }

  // Puts a place he found with the search into his day, changing as little as possible: first every other stop
  // stays, and only if that doesn't work, only the stops already under way stay.
  //   current: the day as it is now, [{slot, id, at, reasons, pairWhy, done}], done = under way or over.
  //   id:      the place.   now: minutes since midnight if the day is today, else null.
  // Returns the new day, with changed as in replan, or null if the place doesn't fit.
  function swapIn(raw, picks, current, id, now) {
    var plan = prepare(raw), t = tally(plan, picks), from = floorOf(plan, now);
    var o = plan.options.filter(function (x) { return x.id === id; })[0];
    if (!o) return null;
    var was = {}, top = null;
    current.forEach(function (c) { was[c.slot] = c; });
    o.slots.forEach(function (s) {
      if (!was[s] || was[s].done || was[s].id === id) return;
      var p = copy(plan);
      p.slots = plan.slots.filter(function (x) { return was[x.id]; });
      [true, false].some(function (keepAll) {
        var fixed = {};
        current.forEach(function (c) {
          if (c.slot === s || !(c.done || keepAll)) return;
          var k = known(p, c.id, c.slot, c.at);
          if (k) fixed[c.slot] = {o: k, at: c.at, done: !!c.done};
        });
        fixed[s] = {o: o, free: true};
        var found = search(p, t, {fixed: fixed, from: from, swap: true});
        if (!found) return false;
        var changes = found.chosen.filter(function (c, i) { var w = was[p.slots[i].id]; return !w || w.id !== c.id; }).length;
        if (!top || changes < top.changes || (changes === top.changes && found.score > top.found.score)) top = {found: found, plan: p, changes: changes};
        return true;
      });
    });
    if (!top) return null;
    var day = build(top.plan, top.found, t, function (x, s) {
      var c = was[s];
      return c && c.id === x.id ? c.reasons || [] : quizReasons(top.plan, picks, x, s, t);
    });
    day.forEach(function (x) {
      var c = was[x.slot];
      if (!c || c.id !== x.option.id) x.changed = "new";
      else if (c.at !== x.option.at[x.slot]) x.changed = "moved";
    });
    return day;
  }

  // Is a planned stop still on? null if it is, or a short reason if it isn't (closed for building work,
  // no exhibition any more, not open at that time, the forecast turned). Used to warn about a day planned
  // before the news.
  function check(raw, id, time) {
    var o = (raw.options || root.PLACES || []).filter(function (x) { return x.id === id; })[0];
    if (!o || !raw.date) return null;
    var c = closure(id, raw.date);
    if (c) return c.why || "It's closed that day.";
    if (o.needsShow && !showsOn(id, raw.date).length) return "There's no exhibition on that day.";
    if (!(raw.bookings || {})[id] && !openAt(o, raw.date, time)) return "It isn't open at " + time + " that day.";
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

  var api = {day: day, onDate: onDate, films: films, best: best, rebuild: rebuild, replan: replan, swapIn: swapIn, prepare: prepare, openAt: openAt, check: check, answers: answers, auto: auto,
    wx: wx, sky: sky, deg: deg, weatherNo: weatherNo,
    tally: tally, bestShow: bestShow, mins: mins, hhmm: hhmm, during: during, travel: function (raw, a, b) { return travel(prepare(raw), a, b); }};
  root.Planner = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

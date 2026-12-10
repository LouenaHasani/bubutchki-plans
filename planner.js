/* Scoring: keeps only the places that are open on the plan's date and time, then picks one per slot
   with the highest total, and finds the answers behind each pick. replan() reworks a day that is
   already planned, from how he feels now, and keeps what still fits. */
(function (root) {
  var DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  var MOOD_WEIGHT = 3;

  function inRange(date, r) {
    if (r[0].length === 10) return date >= r[0] && date <= r[1];
    var d = date.slice(5);
    return r[0] <= r[1] ? d >= r[0] && d <= r[1] : d >= r[0] || d <= r[1];
  }
  function listed(date, list) {
    return (list || []).some(function (x) { return x.length === 10 ? x === date : x === date.slice(5); });
  }
  function mins(t) { var p = t.split(":"); return +p[0] * 60 + +p[1]; }
  function hhmm(m) { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
  function many(x) { return x == null ? [] : [].concat(x); }
  function copy(o) { var c = {}; for (var k in o) c[k] = o[k]; return c; }

  // Is place o open on this date ("YYYY-MM-DD") at this time ("HH:MM")?
  function openAt(o, date, time) {
    var r = o.open;
    if (!r) return true;
    var day = date ? DAYS[new Date(date + "T12:00:00").getDay()] : null, period = null;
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
      return t >= a && t < b;
    }
    return true;
  }

  // Builds the day's options from the shared library: open places only, with bookings applied.
  // times[slot] lists every start time that is open; at[slot] is the first of them.
  function prepare(plan) {
    if (plan._ready) return plan;
    var places = plan.options || root.PLACES || [], book = plan.bookings || {}, skip = plan.skip || [], opts = [];
    places.forEach(function (o) {
      if (skip.indexOf(o.id) >= 0) return;
      var b = book[o.id], at = {}, times = {}, slots = [];
      o.slots.forEach(function (s) {
        if (b && b.slot && b.slot !== s) return;
        var ok = many(b && b.at ? b.at : o.at[s]).filter(function (t) { return openAt(o, plan.date, t); });
        if (ok.length) { slots.push(s); at[s] = ok[0]; times[s] = ok; }
      });
      if (!slots.length) return;
      var c = copy(o);
      c.slots = slots; c.at = at; c.times = times;
      if (b) { c.about = false; c.booked = b; if (b.note) c.facts = [b.note].concat(o.facts || []); }
      opts.push(c);
    });
    var slots = plan.slots.filter(function (s) { return opts.some(function (o) { return o.slots.indexOf(s.id) >= 0; }); });
    var out = copy(plan);
    out.options = opts; out.slots = slots; out.pairs = plan.pairs || root.PAIRS || []; out._ready = true;
    return out;
  }

  function tally(plan, picks) {
    var t = {};
    picks.forEach(function (ai, qi) {
      var a = plan.questions[qi].a[ai];
      for (var k in a.tags) t[k] = (t[k] || 0) + a.tags[k];
    });
    return t;
  }
  // A place can count differently at one time of day: slotTags replaces its tags in that slot.
  function tagsIn(o, slot) { return (o.slotTags && o.slotTags[slot]) || o.tags; }
  function fit(o, t, slot) { var g = tagsIn(o, slot), s = 0; for (var k in g) s += g[k] * (t[k] || 0); return s; }
  function pair(plan, a, b) {
    for (var i = 0; i < plan.pairs.length; i++) { var p = plan.pairs[i]; if (p.a === a && p.b === b) return p; }
    return null;
  }

  // When can o start after the stop before it, and not before floor? It takes the first of its wanted
  // times that fits. A flexible ("about") place moves later, in quarter hours, if it is still open then.
  // null = it doesn't fit.
  function startAfter(plan, prev, prevStart, o, wants, floor) {
    var earliest = floor || 0;
    if (prev) {
      var p = pair(plan, prev.id, o.id);
      earliest = Math.max(earliest, prevStart + (prev.stay || 120) + (p && p.travel != null ? p.travel : (plan.travel || 30)));
    }
    for (var i = 0; i < wants.length; i++) { var w = mins(wants[i]); if (w >= earliest) return w; }
    if (!o.about) return null;
    var m = Math.ceil(earliest / 15) * 15;
    return openAt(o, plan.date, hhmm(m)) ? m : null;
  }

  // Tries every combination and keeps the best one.
  //   fixed:  {slot: {o, at, done}} stops that stay. at = their time (or their usual time if left out),
  //           done = already over, so its time can't move.
  //   avoid:  {slot: id} a place not to use in that slot.   prefer: {slot: id} wins a tie in that slot.
  //   from:   no changeable stop starts before this (minutes since midnight).
  function search(plan, t, opt) {
    opt = opt || {};
    var slots = plan.slots.map(function (s) { return s.id; }), fixed = opt.fixed || {}, top = null;
    function clash(o, others) { return others.some(function (c) { return c.id === o.id || (o.kind && c.kind === o.kind); }); }
    function walk(i, chosen, times, score) {
      if (i === slots.length) { if (!top || score > top.score) top = {score: score, chosen: chosen.slice(), times: times.slice()}; return; }
      var s = slots[i], f = fixed[s], prev = chosen[i - 1];
      var later = slots.slice(i + 1).map(function (x) { return fixed[x] && fixed[x].o; }).filter(Boolean);
      var cands = f ? [f.o] : plan.options.filter(function (o) { return o.slots.indexOf(s) >= 0; });
      cands.forEach(function (o) {
        var start;
        if (f) {
          start = f.done ? mins(f.at) : startAfter(plan, prev, times[i - 1], o, f.at ? [f.at] : (o.times && o.times[s]) || [o.at[s]], null);
        } else {
          if (opt.avoid && opt.avoid[s] === o.id) return;
          if (clash(o, chosen) || clash(o, later)) return;
          if (o.needs && !chosen.some(function (c) { return c.id === o.needs; })) return;
          start = startAfter(plan, prev, times[i - 1], o, (o.times && o.times[s]) || [o.at[s]], opt.from);
        }
        if (start == null) return;
        var p = prev ? pair(plan, prev.id, o.id) : null;
        var extra = (p ? p.bonus : 0) + (opt.prefer && opt.prefer[s] === o.id ? 0.5 : 0);
        chosen.push(o); times.push(start);
        walk(i + 1, chosen, times, score + fit(o, t, s) + extra);
        chosen.pop(); times.pop();
      });
    }
    walk(0, [], [], 0);
    return top;
  }

  // The two answers that count most for a place.
  function quizReasons(plan, picks, o, slot) {
    var reasons = [], g = tagsIn(o, slot);
    picks.forEach(function (ai, qi) {
      var a = plan.questions[qi].a[ai], c = 0;
      for (var k in a.tags) c += a.tags[k] * (g[k] || 0);
      if (c > 0) reasons.push({t: a.t, c: c});
    });
    reasons.sort(function (x, y) { return y.c - x.c; });
    return reasons.slice(0, 2).map(function (r) { return r.t; });
  }
  function moodReasons(moods, o, slot) {
    var g = tagsIn(o, slot);
    return (moods || []).filter(function (m) {
      var c = 0; for (var k in m.tags) c += m.tags[k] * (g[k] || 0);
      return c > 0;
    }).map(function (m) { return m.t; });
  }

  function build(plan, top, reasonsFor) {
    var slots = plan.slots.map(function (s) { return s.id; });
    return top.chosen.map(function (orig, i) {
      var o = copy(orig);
      o.at = {}; o.at[slots[i]] = hhmm(top.times[i]);
      var p = i ? pair(plan, top.chosen[i - 1].id, o.id) : null;
      return {slot: slots[i], option: o, reasons: reasonsFor(o, slots[i]), pairWhy: p ? p.why : ""};
    });
  }

  function best(raw, picks) {
    var plan = prepare(raw), top = search(plan, tally(plan, picks), {});
    return top ? build(plan, top, function (o, s) { return quizReasons(plan, picks, o, s); }) : [];
  }

  // The day for answers given before, with the same places: ids is {slot: id}. null if a place is gone.
  function rebuild(raw, picks, ids) {
    var plan = prepare(raw), fixed = {}, ok = true;
    for (var s in ids) {
      var o = plan.options.filter(function (x) { return x.id === ids[s] && x.slots.indexOf(s) >= 0; })[0];
      if (o) fixed[s] = {o: o}; else ok = false;
    }
    if (!ok || plan.slots.some(function (s) { return !fixed[s.id]; })) return null;
    var top = search(plan, tally(plan, picks), {fixed: fixed});
    return top ? build(plan, top, function (o, s) { return quizReasons(plan, picks, o, s); }) : null;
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
      var o = plan.options.filter(function (x) { return x.id === c.id && x.slots.indexOf(c.slot) >= 0; })[0];
      if (o && (c.done || change.indexOf(c.slot) < 0)) fixed[c.slot] = {o: o, at: c.at, done: !!c.done};
      else if (fresh) avoid[c.slot] = c.id;
      else prefer[c.slot] = c.id;
    });
    var from = now == null ? null : Math.ceil((now + 20) / 15) * 15;
    var top = search(plan, t, {fixed: fixed, avoid: avoid, prefer: prefer, from: from});
    if (!top && fresh) top = search(plan, t, {fixed: fixed, prefer: prefer, from: from});
    if (!top) return null;
    var was = {};
    current.forEach(function (c) { was[c.slot] = c; });
    var day = build(plan, top, function (o, s) {
      var c = was[s];
      if (fixed[s] && c && c.reasons) return c.reasons;
      var r = moodReasons(moods, o, s);
      return r.length ? r : quizReasons(plan, picks, o, s);
    });
    day.forEach(function (x) {
      var c = was[x.slot];
      if (!c || c.id !== x.option.id) x.changed = "new";
      else if (c.at !== x.option.at[x.slot]) x.changed = "moved";
    });
    return day;
  }

  var api = {best: best, rebuild: rebuild, replan: replan, prepare: prepare, openAt: openAt, mins: mins, hhmm: hhmm};
  root.Planner = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

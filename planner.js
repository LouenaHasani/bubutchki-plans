/* Scoring: keeps only the places that are open on the plan's date and time, then picks one per slot
   with the highest total, and finds the answers behind each pick. */
(function (root) {
  var DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

  function inRange(date, r) {
    if (r[0].length === 10) return date >= r[0] && date <= r[1];
    var d = date.slice(5);
    return r[0] <= r[1] ? d >= r[0] && d <= r[1] : d >= r[0] || d <= r[1];
  }
  function listed(date, list) {
    return (list || []).some(function (x) { return x.length === 10 ? x === date : x === date.slice(5); });
  }
  function mins(t) { var p = t.split(":"); return +p[0] * 60 + +p[1]; }

  // Is place o open on this date ("YYYY-MM-DD") at this time ("HH:MM")?
  function openAt(o, date, time) {
    var r = o.open;
    if (!r) return true;
    var day = date ? DAYS[new Date(date + "T12:00:00").getDay()] : null;
    if (date) {
      if (r.dates && !r.dates.some(function (x) { return inRange(date, x); })) return false;
      if (listed(date, r.closedOn)) return false;
      if (r.days && r.days.indexOf(day) < 0 && !listed(date, r.alsoOn)) return false;
    }
    var h = r.hours && ((day && r.hours[day]) || r.hours.other);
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
  function prepare(plan) {
    if (plan._ready) return plan;
    var places = plan.options || root.PLACES || [], book = plan.bookings || {}, skip = plan.skip || [], opts = [];
    places.forEach(function (o) {
      if (skip.indexOf(o.id) >= 0) return;
      var b = book[o.id], at = {}, slots = [];
      o.slots.forEach(function (s) {
        if (b && b.slot && b.slot !== s) return;
        var t = b && b.at ? b.at : o.at[s];
        if (openAt(o, plan.date, t)) { slots.push(s); at[s] = t; }
      });
      if (!slots.length) return;
      var c = {};
      for (var k in o) c[k] = o[k];
      c.slots = slots; c.at = at;
      if (b) { c.about = false; if (b.note) c.facts = [b.note].concat(o.facts || []); }
      opts.push(c);
    });
    var slots = plan.slots.filter(function (s) { return opts.some(function (o) { return o.slots.indexOf(s.id) >= 0; }); });
    var out = {};
    for (var k in plan) out[k] = plan[k];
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
  function fit(o, t) { var s = 0; for (var k in o.tags) s += o.tags[k] * (t[k] || 0); return s; }
  function pair(plan, a, b) {
    for (var i = 0; i < plan.pairs.length; i++) { var p = plan.pairs[i]; if (p.a === a && p.b === b) return p; }
    return null;
  }
  function hhmm(m) { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }

  // When can o start after the stop before it? Fixed times must fit as they are; flexible ("about")
  // times move later, in quarter hours, and must still fall within opening hours. null = doesn't fit.
  function startAfter(plan, prev, prevStart, o, slot) {
    var want = mins(o.at[slot]);
    if (!prev) return want;
    var p = pair(plan, prev.id, o.id);
    var earliest = prevStart + (prev.stay || 120) + (p && p.travel != null ? p.travel : (plan.travel || 30));
    if (want >= earliest) return want;
    if (!o.about) return null;
    var m = Math.ceil(earliest / 15) * 15;
    return openAt(o, plan.date, hhmm(m)) ? m : null;
  }

  function best(raw, picks) {
    var plan = prepare(raw), t = tally(plan, picks), slots = plan.slots.map(function (s) { return s.id; }), top = null;
    function walk(i, chosen, times, score) {
      if (i === slots.length) { if (!top || score > top.score) top = {score: score, chosen: chosen.slice(), times: times.slice()}; return; }
      plan.options.forEach(function (o) {
        if (o.slots.indexOf(slots[i]) < 0) return;
        if (chosen.some(function (c) { return c.id === o.id || (o.kind && c.kind === o.kind); })) return;
        if (o.needs && !chosen.some(function (c) { return c.id === o.needs; })) return;
        var prev = chosen[i - 1], start = startAfter(plan, prev, times[i - 1], o, slots[i]);
        if (start == null) return;
        var p = prev ? pair(plan, prev.id, o.id) : null;
        chosen.push(o); times.push(start);
        walk(i + 1, chosen, times, score + fit(o, t) + (p ? p.bonus : 0));
        chosen.pop(); times.pop();
      });
    }
    walk(0, [], [], 0);
    if (!top) return [];
    return top.chosen.map(function (orig, i) {
      var o = {};
      for (var k in orig) o[k] = orig[k];
      o.at = {}; o.at[slots[i]] = hhmm(top.times[i]);
      var reasons = [];
      picks.forEach(function (ai, qi) {
        var a = plan.questions[qi].a[ai], c = 0;
        for (var k in a.tags) c += a.tags[k] * (o.tags[k] || 0);
        if (c > 0) reasons.push({t: a.t, c: c});
      });
      reasons.sort(function (x, y) { return y.c - x.c; });
      var p = i ? pair(plan, top.chosen[i - 1].id, o.id) : null;
      return {slot: slots[i], option: o, reasons: reasons.slice(0, 2).map(function (r) { return r.t; }), pairWhy: p ? p.why : ""};
    });
  }

  var api = {best: best, prepare: prepare, openAt: openAt};
  root.Planner = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

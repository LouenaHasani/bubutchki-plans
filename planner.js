/* Scoring: picks one option per slot with the highest total, and finds the answers behind each pick. */
(function (root) {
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
  function best(plan, picks) {
    var t = tally(plan, picks), slots = plan.slots.map(function (s) { return s.id; }), top = null;
    function walk(i, chosen, score) {
      if (i === slots.length) { if (!top || score > top.score) top = {score: score, chosen: chosen.slice()}; return; }
      plan.options.forEach(function (o) {
        if (o.slots.indexOf(slots[i]) < 0) return;
        if (chosen.some(function (c) { return c.id === o.id; })) return;
        if (o.needs && !chosen.some(function (c) { return c.id === o.needs; })) return;
        var prev = chosen[i - 1], p = prev ? pair(plan, prev.id, o.id) : null;
        chosen.push(o); walk(i + 1, chosen, score + fit(o, t) + (p ? p.bonus : 0)); chosen.pop();
      });
    }
    walk(0, [], 0);
    return top.chosen.map(function (o, i) {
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
  root.Planner = {best: best};
  if (typeof module !== "undefined") module.exports = {best: best};
})(typeof window !== "undefined" ? window : globalThis);

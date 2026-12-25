/* Reading text in a picture, on the phone itself. Two small networks (PP-OCRv6 from PaddleOCR) do the hard part: one
   finds the lines of text (find.onnx), the other one reads a line (read.onnx). This file is everything around them, with
   plain numbers only, so it runs in the worker and in the tests alike.
     shrink   a picture as numbers for finding, about as big as asked for
     lines    the lines of text on the map that comes out of it
     strip    one line, turned straight and 48 pixels high, as numbers for reading
     glance   a tiny picture of a line, to know it again (alike) in the next frame of the camera
     letters  the text in what comes out of that
     blocks   lines that belong together, in reading order */
(function (root) {
  // A picture {w, h, data: RGBA} at a size of about long pixels on its longer side, in steps of 32 as the network needs it.
  // Every pixel is the average of the ones it stands for.
  function shrink(img, long) {
    var s = Math.min(1, long / Math.max(img.w, img.h)), W = Math.max(32, Math.round(img.w * s / 32) * 32), H = Math.max(32, Math.round(img.h * s / 32) * 32);
    var out = new Float32Array(3 * W * H), d = img.data, n = W * H, fx = img.w / W, fy = img.h / H;
    for (var y = 0; y < H; y++) {
      var y0 = Math.floor(y * fy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * fy));
      for (var x = 0; x < W; x++) {
        var x0 = Math.floor(x * fx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * fx)), r = 0, g = 0, b = 0, c = 0;
        for (var j = y0; j < y1; j++) for (var i = x0, k = (j * img.w + x0) * 4; i < x1; i++, k += 4) { r += d[k]; g += d[k + 1]; b += d[k + 2]; c++; }
        var o = y * W + x; c *= 127.5;
        out[o] = b / c - 1; out[o + n] = g / c - 1; out[o + 2 * n] = r / c - 1;
      }
    }
    return {data: out, w: W, h: H, fx: fx, fy: fy};
  }

  // The smallest upright or tilted box around some points: {x, y (its middle), w, h, a (its angle)}
  function box(pts) {
    pts.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var hull = [], i, j;
    function turn(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    for (j = 0; j < 2; j++) {
      var from = hull.length;
      for (i = 0; i < pts.length; i++) {
        var p = pts[j ? pts.length - 1 - i : i];
        while (hull.length >= from + 2 && turn(hull[hull.length - 2], hull[hull.length - 1], p) <= 0) hull.pop();
        hull.push(p);
      }
      hull.pop();
    }
    var best = null;
    for (i = 0; i < hull.length; i++) {
      var a = hull[i], b = hull[(i + 1) % hull.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!l) continue;
      var ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (j = 0; j < hull.length; j++) { var q = hull[j], u = q[0] * ux + q[1] * uy, v = q[1] * ux - q[0] * uy; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
      var area = (u1 - u0) * (v1 - v0);
      if (!best || area < best.area) best = {area: area, ux: ux, uy: uy, w: u1 - u0, h: v1 - v0, x: (u0 + u1) / 2 * ux - (v0 + v1) / 2 * uy, y: (u0 + u1) / 2 * uy + (v0 + v1) / 2 * ux};
    }
    if (!best) return null;
    // along the text means more or less from left to right
    var ang = Math.atan2(best.uy, best.ux), w = best.w, h = best.h;
    while (ang > Math.PI / 4) { ang -= Math.PI / 2; var t = w; w = h; h = t; }
    while (ang <= -Math.PI / 4) { ang += Math.PI / 2; t = w; w = h; h = t; }
    return {x: best.x, y: best.y, w: w, h: h, a: ang};
  }

  // The lines of text on the map (how likely every pixel belongs to one), as boxes in the picture's own pixels. The map
  // only marks the middle of a line, so its box grows again.
  function lines(map, small, opt) {
    opt = opt || {};
    var W = small.w, H = small.h, n = W * H, seen = new Uint8Array(n), stack = new Int32Array(n), lo = new Int32Array(H), hi = new Int32Array(H), who = new Int32Array(H), out = [];
    var min = opt.min || 0.3, sure = opt.sure || 0.5, grow = opt.grow || 1.6;
    for (var s = 0; s < n; s++) {
      if (seen[s] || map[s] <= min) continue;
      var top = 0, count = 0, sum = 0, y0 = H, y1 = -1;
      stack[top++] = s; seen[s] = 1;
      while (top) {
        var i = stack[--top], x = i % W, y = (i - x) / W;
        count++; sum += map[i];
        if (y < y0) y0 = y; if (y > y1) y1 = y;
        // the first and the last pixel of every row is all the box needs
        if (who[y] !== s + 1) { who[y] = s + 1; lo[y] = hi[y] = x; } else if (x < lo[y]) lo[y] = x; else if (x > hi[y]) hi[y] = x;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          var m = ny * W + nx; if (!seen[m] && map[m] > min) { seen[m] = 1; stack[top++] = m; }
        }
      }
      if (count < 12 || sum / count < sure) continue;
      var pts = [];
      for (y = y0; y <= y1; y++) if (who[y] === s + 1) pts.push([lo[y], y], [hi[y] + 1, y], [lo[y], y + 1], [hi[y] + 1, y + 1]);
      // back to the size of the picture first: the map can be squeezed a little to fit the steps of 32
      var b = box(pts.map(function (p) { return [p[0] * small.fx, p[1] * small.fy]; }));
      if (!b) continue;
      var d = b.w * b.h * grow / (2 * (b.w + b.h)) * 2;
      b.w += d; b.h += d; b.sure = sum / count;
      if (Math.min(b.w, b.h) >= 7) out.push(b);
    }
    return out;
  }

  // One line as numbers for reading: straight, 48 pixels high, and as wide as it comes. A line that stands upright is turned.
  // back: the colour behind the text, on the left, in the middle and on the right, because light is rarely even.
  function strip(img, b, most) {
    var w = b.w, h = b.h, a = b.a;
    if (h > w * 1.5) { a -= Math.PI / 2; w = b.h; h = b.w; }
    var S = 48, W = Math.max(8, Math.min(most || 2400, Math.round(w / h * S))), sx = w / W, sy = h / S, nx = Math.min(4, Math.max(1, Math.ceil(sx))), ny = Math.min(4, Math.max(1, Math.ceil(sy)));
    var full = Math.max(160, Math.ceil(W / 16) * 16), N = full * S, out = new Float32Array(3 * N), d = img.data, iw = img.w, ih = img.h, c = Math.cos(a), si = Math.sin(a), edge = [0, 1, 2].map(function () { return [[], [], []]; });
    for (var y = 0; y < S; y++) for (var x = 0; x < W; x++) {
      var r = 0, g = 0, bl = 0;
      for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
        var u = (x + (i + 0.5) / nx) * sx - w / 2, v = (y + (j + 0.5) / ny) * sy - h / 2;
        var px = b.x + u * c - v * si - 0.5, py = b.y + u * si + v * c - 0.5;
        if (px < 0) px = 0; if (py < 0) py = 0; if (px > iw - 1.001) px = iw - 1.001; if (py > ih - 1.001) py = ih - 1.001;
        var x0 = px | 0, y0 = py | 0, fx = px - x0, fy = py - y0, k = (y0 * iw + x0) * 4, q = k + iw * 4, w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
        r += d[k] * w00 + d[k + 4] * w10 + d[q] * w01 + d[q + 4] * w11;
        g += d[k + 1] * w00 + d[k + 5] * w10 + d[q + 1] * w01 + d[q + 5] * w11;
        bl += d[k + 2] * w00 + d[k + 6] * w10 + d[q + 2] * w01 + d[q + 6] * w11;
      }
      var t = nx * ny; r /= t; g /= t; bl /= t;
      var o = y * full + x;
      out[o] = bl / 127.5 - 1; out[o + N] = g / 127.5 - 1; out[o + 2 * N] = r / 127.5 - 1;
      if (y < 3 || y > S - 4) { var e = edge[Math.min(2, (x * 3 / W) | 0)]; e[0].push(r); e[1].push(g); e[2].push(bl); }
    }
    return {data: out, w: full, h: S, back: edge.map(function (e) { return e.map(function (v) { v.sort(function (p, q) { return p - q; }); return Math.round(v[v.length >> 1] || 0); }); })};
  }
  // A tiny grey picture of a line, to recognise it again in the next frame of the camera without reading it
  function glance(img, b) {
    var X = 32, Y = 6, m = new Float32Array(X * Y), c = Math.cos(b.a), s = Math.sin(b.a), d = img.data, sum = 0, sq = 0, i;
    for (var y = 0; y < Y; y++) for (var x = 0; x < X; x++) {
      var v = 0;
      for (var j = 0; j < 3; j++) for (i = 0; i < 4; i++) {
        var u = ((x + (i + 0.5) / 4) / X - 0.5) * b.w, w = ((y + (j + 0.5) / 3) / Y - 0.5) * b.h;
        var px = Math.min(img.w - 1, Math.max(0, Math.round(b.x + u * c - w * s))), py = Math.min(img.h - 1, Math.max(0, Math.round(b.y + u * s + w * c))), k = (py * img.w + px) * 4;
        v += d[k] + 2 * d[k + 1] + d[k + 2];
      }
      m[y * X + x] = v; sum += v;
    }
    sum /= X * Y; for (i = 0; i < m.length; i++) { m[i] -= sum; sq += m[i] * m[i]; }
    sq = Math.sqrt(sq) || 1; for (i = 0; i < m.length; i++) m[i] /= sq;
    return m;
  }
  function alike(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }

  // The text: at every step the likeliest letter, without repeats and without the steps between letters (0)
  function letters(p, steps, n, abc) {
    var t = "", last = 0, sum = 0, c = 0;
    for (var i = 0; i < steps; i++) {
      var best = 0, top = -1;
      for (var k = 0, o = i * n; k < n; k++, o++) if (p[o] > top) { top = p[o]; best = k; }
      if (best && best !== last) { t += abc[best - 1]; sum += top; c++; }
      last = best;
    }
    return {text: t.trim().replace(/\s+/g, " "), sure: c ? sum / c : 0};
  }

  /* Lines that belong together, in reading order. A line goes on with the next one if that sits right below it in the same
     size, and the text says so: it starts with a small letter, or this one ends with a hyphen, a comma or a word that
     can't end a sentence. A menu stays a list that way, and a notice becomes whole sentences. Prices on the right stay
     with their dish. Three or more lines of the same length are a paragraph. */
  var GOES_ON = /(?:[,\-–]|(?:^|\s)(?:e|ed|o|di|del|dello|della|dei|degli|delle|da|dal|dalla|dai|dalle|a|al|allo|alla|ai|agli|alle|in|nel|nella|con|per|su|sul|sulla|tra|fra|il|lo|la|i|gli|le|un|uno|una|che|non|si|et|ou|de|du|des|d'|à|au|aux|avec|pour|sur|dans|les|une|ne|qui|que|sans|und|oder|der|die|das|den|dem|des|ein|eine|einen|einem|einer|mit|von|vom|zu|zum|zur|für|im|am|auf|aus|bei|nach|nicht|the|of|and|or|with|for|to|on|at))$/i;
  function price(t) { return /^[€£$]?\s*\d{1,4}(?:[.,]\d{1,2})?\s*(?:€|EUR|Euro|,-|\.-)?$/i.test(t); }
  // Which dish does a price belong to? The line to its left whose own direction leads closest to it. Long lines show the
  // direction best, so a short one borrows it from the nearest long one.
  function prices(ls) {
    var long = ls.filter(function (l) { return l.w > 7 * l.h; }), pairs = [];
    ls.forEach(function (p) {
      if (!price(p.text)) return;
      ls.forEach(function (l) {
        if (l === p || price(l.text) || l.x + l.w / 2 > p.x - p.w / 2 + 0.6 * p.h) return;
        var by = l.w > 7 * l.h ? l : long.slice().sort(function (a, b) { return Math.abs(a.y - l.y) - Math.abs(b.y - l.y); })[0] || l;
        var off = Math.abs((p.y - l.y) * Math.cos(by.a) - (p.x - l.x) * Math.sin(by.a)) / Math.max(p.h, l.h);
        if (off < 0.8) pairs.push({p: p, l: l, off: off});
      });
    });
    pairs.sort(function (a, b) { return a.off - b.off; });
    pairs.forEach(function (x) { if (!x.p.of && !x.l.price) { x.p.of = x.l; x.l.price = x.p; } });
  }
  function blocks(ls) {
    ls = ls.map(function (l) { return {x: l.x, y: l.y, w: l.w, h: l.h, a: l.a, text: l.text, sure: l.sure, back: l.back, cut: l.cut}; }).sort(function (a, b) { return a.y - b.y; });
    prices(ls);
    ls = ls.filter(function (l) { return !l.of; });
    // rows first: what stands side by side, from left to right
    var rows = [];
    ls.forEach(function (l) {
      var r = rows.filter(function (r) { var m = r[r.length - 1]; return Math.abs((l.y - m.y) * Math.cos(m.a) - (l.x - m.x) * Math.sin(m.a)) < 0.45 * Math.min(l.h, m.h) && r.every(function (q) { return Math.abs(q.x - l.x) > (q.w + l.w) / 2 * 0.8; }); })[0];
      if (r) r.push(l); else rows.push([l]);
    });
    rows.forEach(function (r) { r.sort(function (a, b) { return a.x - b.x; }); });
    // does line l sit right below line m, in the same size? and with the same left edge, or centred below it?
    function below(m, l) {
      var gap = l.y - m.y, size = l.h / m.h, big = Math.max(l.h, m.h), lean = Math.sin(-m.a) * gap;
      if (size < 0.72 || size > 1.4 || gap < 0.4 * big || gap > 1.75 * big || Math.abs(l.a - m.a) > 0.12) return "";
      return Math.abs((l.x - l.w / 2) - (m.x - m.w / 2) - lean) < 1.3 * big ? "left" : Math.abs(l.x - m.x - lean) < 1.1 * big ? "middle" : "";
    }
    function even(a, b) { return Math.abs(a.w - b.w) < 0.08 * Math.max(a.w, b.w) && a.w > 9 * a.h; }
    var alone = rows.filter(function (r) { return r.length === 1; }).map(function (r) { return r[0]; });
    alone.forEach(function (a) {
      var b = alone.filter(function (x) { return below(a, x) === "left" && even(a, x); })[0], c = b && alone.filter(function (x) { return below(b, x) === "left" && even(b, x); })[0];
      if (c) a.long = b.long = c.long = true;
    });
    var out = [], open = [];
    rows.forEach(function (r) {
      r.forEach(function (l) {
        var own = l.price || null, on = null;
        if (!price(l.text) && !l.cut) open.forEach(function (b) {
          var m = b.lines[b.lines.length - 1], where = on || m.cut ? "" : below(m, l);
          if (!where) return;
          // a time at the end is the end of a line of opening hours
          if (/\d[.:]\d\d(?:\s*(?:Uhr|h|ore))?$/i.test(m.text)) return;
          if (/[.!?:;]$/.test(m.text) && !/\b(?:ca|z\.B|bzw|min|max|str|tel|art|n|p|s)\.$/i.test(m.text)) return;
          if (/^[a-zà-öø-ÿ(]/.test(l.text) || GOES_ON.test(m.text) || (m.long && where === "left")) on = b;
        });
        if (on) { on.lines.push(l); if (own && !on.price) on.price = own; }
        else { var nb = {lines: [l], price: own}; out.push(nb); open.push(nb); if (open.length > 12) open.shift(); }
      });
    });
    out.forEach(function (b) {
      b.text = b.lines.reduce(function (t, l) { return !t ? l.text : /[a-zà-öø-ÿ]-$/.test(t) && /^[a-zà-öø-ÿ]/.test(l.text) ? t.slice(0, -1) + l.text : t + " " + l.text; }, "");
    });
    return out;
  }

  var api = {shrink: shrink, box: box, lines: lines, strip: strip, glance: glance, alike: alike, letters: letters, blocks: blocks, price: price};
  root.Read = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof self !== "undefined" ? self : globalThis);

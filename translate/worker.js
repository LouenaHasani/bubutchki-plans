/* The translator's engine room. It runs beside the page, so the camera picture stays smooth, and everything happens on the
   phone: no picture and no text goes anywhere.
     finding the text (find.onnx) > reading it line by line (read.onnx) > sorting it into sentences (read.js)
     > which language (meaning.js) > what it says (words.js, and say.wasm with the language's model)
   The page sends {n, do, ...} and gets {n, ok} or {n, err} back, and {n, step} in between.
     open {langs, to}         gets everything ready, and downloads what isn't on the phone yet. to: the language of the app.
                              Every language goes into English first. If the app isn't in English, it goes on from there with
                              another model (to-de, to-it, to-fr).
     look {img, lang, live}   reads and translates a picture {w, h, data}. lang: "" to work it out. live: a frame of the
                              camera, which has to be quick: it knows lines again that it has read before, and reads new ones
                              only for half a second at a time, starting in the middle of the picture. */
importScripts("pack.js", "store.js", "ort.wasm.min.js", "read.js", "words.js", "meaning.js");

const here = f => new URL(f, self.location.href).href;
const TOO_OLD = "old", NO_NET = "net";

/* the files: from the phone's own store, or downloaded and checked once */
async function bring(file, tell) {
  let data = await Store.get(file.sha).catch(() => null);
  if (data && data.byteLength === file.size) tell(file.size);
  else {
    let res; try { res = await fetch(here("pack/" + file.name + "?v=" + file.sha.slice(0, 8))); } catch (e) { throw new Error(NO_NET); }
    if (!res.ok || !res.body) throw new Error(NO_NET);
    const parts = [], from = res.body.getReader();
    try { for (;;) { const {done, value} = await from.read(); if (done) break; parts.push(value); tell(value.length); } } catch (e) { throw new Error(NO_NET); }
    data = await new Blob(parts).arrayBuffer();
    const sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].map(x => x.toString(16).padStart(2, "0")).join("");
    if (sum !== file.sha) throw new Error(NO_NET);
    await Store.put(file.sha, data).catch(() => {});   // no room? Then it works until the app closes
  }
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
// files of an older version go
async function tidy() {
  const now = new Set(Object.values(PACK.parts).flat().map(f => f.sha));
  for (const sum of await Store.list()) if (!now.has(sum)) await Store.drop(sum);
}

/* the two networks that find and read text */
let find = null, read = null;
const letters = [...PACK.letters];
async function eyes(tell) {
  if (read) return;
  const [runtime, f, r, say] = PACK.parts.eyes, wasm = await bring(runtime, tell), opt = {executionProviders: ["wasm"], graphOptimizationLevel: "all"};
  sayWasm = await bring(say, tell);
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm.buffer; ort.env.wasm.wasmPaths = here("./");
  find = await ort.InferenceSession.create(await bring(f, tell), opt);
  read = await ort.InferenceSession.create(await bring(r, tell), opt);
}
const run = async (net, data, h, w) => { const out = await net.run({[net.inputNames[0]]: new ort.Tensor("float32", data, [1, 3, h, w])}); return out[net.outputNames[0]]; };

/* the translation engine: say.wasm, once for each language. Two languages at most stay in memory, and the one from English
   into the app's language (to-de). */
let sayWasm = null, to = "en";
const says = new Map(), told = new Map();
const onward = () => "to-" + to, knows = l => (l === "en" ? to !== "en" : says.has(l)) && (to === "en" || says.has(onward()));
async function tongue(lang, tell) {
  if (says.has(lang)) { const e = says.get(lang); says.delete(lang); says.set(lang, e); return; }
  if (lang.slice(0, 3) !== "to-") { const old = [...says.keys()].filter(k => k.slice(0, 3) !== "to-"); if (old.length >= 2) says.delete(old[0]); }
  const [model, vocab] = PACK.parts[lang], m = await bring(model, tell), v = await bring(vocab, tell);
  const x = (await WebAssembly.instantiate(sayWasm, {})).instance.exports, enc = new TextEncoder(), dec = new TextDecoder();
  const put = b => { const p = x.take(b.length) >>> 0; new Uint8Array(x.memory.buffer, p, b.length).set(b); return p; };
  const e = x.load(put(m), m.length, put(v), v.length);
  if (!e) throw new Error(TOO_OLD);
  says.set(lang, t => {
    const b = enc.encode(t), p = put(b), r = x.say(e, p, b.length) >>> 0; x.give(p, b.length);
    const n = new DataView(x.memory.buffer).getUint32(r, true), s = dec.decode(new Uint8Array(x.memory.buffer, r + 4, n)); x.done(r);
    return s;
  });
}
function meaning(text, lang) {
  const k = lang + "|" + text;
  if (!told.has(k)) { if (told.size > 600) told.clear(); told.set(k, Meaning.meaning(text, lang, says.get(lang), to, says.get(onward()))); }
  return told.get(k);
}

/* one picture */
let known = [], shot = 0;   // the lines it has read lately: {see, wide, text, sure, reads, at, x, y, shot}
/* Which lines has it read before? They look the same and have moved like the lines around them since the last frame. Looks
   alone aren't enough: on a menu, one price looks much like the next. */
function remember(lines, img) {
  const same = (k, l) => Math.abs(k.wide / (l.w / l.h) - 1) < 0.12;
  lines.forEach(l => { l.see = Read.glance(img, l); l.like = known.filter(k => same(k, l)).map(k => ({k, a: Read.alike(k.see, l.see)})).filter(c => c.a > 0.82).sort((p, q) => q.a - p.a); });
  const firm = lines.filter(l => l.w > 6 * l.h && l.like[0] && l.like[0].a > 0.94 && l.like[0].k.shot === shot - 1).map(l => ({x: l.x, y: l.y, dx: l.x - l.like[0].k.x, dy: l.y - l.like[0].k.y}));
  const mid = v => v.sort((p, q) => p - q)[v.length >> 1];
  lines.forEach(l => {
    const near = firm.map(f => ({f, d: Math.hypot(f.x - l.x, (f.y - l.y) * 3)})).sort((p, q) => p.d - q.d).slice(0, 3).map(n => n.f), dx = near.length ? mid(near.map(f => f.dx)) : 0, dy = near.length ? mid(near.map(f => f.dy)) : 0;
    const there = l.like.find(c => c.k.shot === shot - 1 && Math.abs(c.k.x + dx - l.x) < 0.8 * l.h && Math.abs(c.k.y + dy - l.y) < 0.45 * l.h);
    const c = there || (l.w > 6 * l.h && l.like[0] && l.like[0].a > 0.95 ? l.like[0] : null);
    if (c) l.k = c.k;
  });
  // one line can't be in two places
  const taken = new Set(); lines.forEach(l => { if (l.k) { if (taken.has(l.k)) l.k = null; else { taken.add(l.k); Object.assign(l.k, {x: l.x, y: l.y, shot}); } } });
}
async function lineText(img, l) {
  const s = Read.strip(img, l), r = await run(read, s.data, s.h, s.w);
  l.back = s.back;
  return Read.letters(r.data, r.dims[1], r.dims[2], letters);
}
const good = (t, sure, live) => sure >= (live ? 0.75 : 0.6) && /[\p{L}\d]/u.test(t) && (t.length > 1 || /\d/.test(t));
async function look({img, lang, live}, step) {
  const t0 = performance.now(), took = () => performance.now() - t0;
  const small = Read.shrink(img, live ? 640 : 1024); let lines = Read.lines((await run(find, small.data, small.h, small.w)).data, small);
  // small print: find it again in a bigger picture
  if (!live && lines.length) {
    const hs = lines.map(l => Math.min(l.w, l.h) / small.fy).sort((a, b) => a - b), mid = hs[hs.length >> 1], more = Math.min(1600, Math.max(img.w, img.h));
    // that needs three times the memory, and if the phone hasn't got it, the first look has to do
    if (mid < 26 && more > 1200) try { const big = Read.shrink(img, more), again = Read.lines((await run(find, big.data, big.h, big.w)).data, big); if (again.length >= lines.length * 0.8) lines = again; } catch (e) {}
  }
  // a line that runs out of the picture is only half a line: it stands alone, and in the live picture it's left out
  lines.forEach(l => { l.cut = l.x - l.w / 2 < 4 || l.x + l.w / 2 > img.w - 4 || l.y - l.h * 0.36 < 0 || l.y + l.h * 0.36 > img.h; });
  const found = took(), now = Date.now();
  let todo = lines;
  if (live) {
    known = known.filter(k => now - k.at < 20000).slice(-160); shot++;
    remember(lines, img); lines.forEach(l => { if (l.k) l.k.at = now; });
    // new lines first, from the middle outwards, then the ones it isn't sure about
    const far = l => Math.hypot((l.x / img.w - 0.5), (l.y / img.h - 0.5)) - Math.min(0.3, l.h / img.h * 3);
    todo = lines.filter(l => !l.cut && (!l.k || (l.k.reads < 3 && l.k.sure < 0.96))).sort((a, b) => (a.k ? 1 : 0) - (b.k ? 1 : 0) || far(a) - far(b));
  }
  let n = 0;
  for (const l of todo) {
    if (live && n && took() - found > 500) break;
    const r = await lineText(img, l); n++;
    if (live) {
      if (!l.k) { l.k = {see: l.see, wide: l.w / l.h, text: r.text, sure: r.sure, reads: 0, at: now, x: l.x, y: l.y, shot}; known.push(l.k); }
      else if (r.sure > l.k.sure) { l.k.text = r.text; l.k.sure = r.sure; l.k.see = l.see; l.k.wide = l.w / l.h; }
      l.k.reads++; l.k.back = l.back;
    } else { l.text = r.text; l.sure = r.sure; if (n % 4 === 0) step({read: n, of: todo.length}); }
  }
  let got = lines.filter(l => { if (l.k) { l.text = l.k.text; l.sure = l.k.sure; l.back = l.back || l.k.back; } return l.text && good(l.text, l.sure, live); });
  const cut = got.filter(l => l.cut && !Read.price(l.text)).length;
  if (live) got = got.filter(l => !l.cut);
  const texts = Read.blocks(got), said = Meaning.tongues(texts.map(b => b.text)), missing = {};
  const out = texts.map((b, i) => {
    const l = lang || said.each[i] || said.main, at = b.lines.map(x => ({x: x.x, y: x.y, w: x.w, h: x.h, a: x.a, back: x.back}));
    let m = {out: "", about: "", price: "", same: true};
    if (l && l !== to) { if (knows(l)) m = meaning(b.text, l); else missing[l] = (missing[l] || 0) + b.text.length; }
    return {text: b.text, lang: l, out: m.out, about: m.about, price: m.price || (b.price ? b.price.text : ""), within: !!m.price, same: m.same, lines: at};
  });
  // all: every line in the picture, so the page sees how much room there is beside a text
  return {w: img.w, h: img.h, main: lang || said.main, blocks: out, all: lines.map(l => ({x: l.x, y: l.y, w: l.w, h: l.h})), left: live ? todo.length - n : 0, cut, missing: Object.keys(missing).sort((a, b) => missing[b] - missing[a]), ms: [Math.round(found), Math.round(took())]};
}

const JOBS = {
  async open({langs, to: target}, step) {
    if (typeof DecompressionStream === "undefined" || !WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]))) throw new Error(TOO_OLD);
    to = target || "en";
    const need = langs.filter(l => l !== "en").concat(to === "en" ? [] : onward());
    const files = PACK.parts.eyes.concat(...need.map(l => PACK.parts[l])), of = files.reduce((n, f) => n + f.size, 0);
    let got = read ? PACK.parts.eyes.reduce((n, f) => n + f.size, 0) : 0, last = 0;
    need.forEach(l => { if (says.has(l)) got += PACK.parts[l].reduce((n, f) => n + f.size, 0); });
    const tell = n => { got += n; if (Date.now() - last > 150 || got >= of) { last = Date.now(); step({got, of}); } };
    if (!Meaning.ready) { Meaning.load(await (await fetch(here("pieces.txt"))).text()); Meaning.ready = true; }
    if (to !== "en" && !Meaning.has(to)) importScripts("words-" + to + ".js");
    await eyes(tell);
    for (const l of need) await tongue(l, tell);
    tidy().catch(() => {});
    return ["it", "fr", "de", "en"].filter(l => l !== to && knows(l));
  },
  look: ({img, lang, live}, step) => look({img: {w: img.w, h: img.h, data: new Uint8ClampedArray(img.data)}, lang, live}, step)
};
// one after the other
let line = Promise.resolve();
self.onmessage = e => {
  const m = e.data;
  line = line.then(async () => {
    try { self.postMessage({n: m.n, ok: await JOBS[m.do](m, step => self.postMessage({n: m.n, step}))}); }
    catch (x) { self.postMessage({n: m.n, err: String((x && x.message) || x)}); }
  });
};

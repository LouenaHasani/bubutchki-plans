"""Packs the files the translator needs on the phone: python3 tools/pack.py <folder with the sources>

It only has to run again when one of the sources changes. It writes translate/pack/*.gz and translate/pack.js, the list with
sizes and checksums. The app downloads a file once, checks it, and keeps it on the phone under its checksum. If a file changes,
phones fetch the new one and throw the old one away.

The sources, all free to use (see translate/README.md):
  PP-OCRv6_det_small.onnx, PP-OCRv6_rec_small.onnx   PaddleOCR's text recognition, from the Python package rapidocr 3.10.1
  ort-wasm-simd-threaded.wasm                        ONNX Runtime Web 1.31.1, from the npm package onnxruntime-web (dist/)
  say.wasm                                           the translation engine, built from translate/engine
  it/, fr/, de/ with model.bin and vocab.spm         Mozilla's Firefox Translations models to English (base-memory), from the
                                                     npm packages @langle/mt-it-en, mt-fr-en and mt-de-en (model parts joined)
  to-it/, to-fr/, to-de/ with the same               the models from English, for an app in another language: @langle/mt-en-it,
                                                     mt-en-fr and mt-en-de
Needs: pip install onnx numpy"""
import gzip, hashlib, json, os, sys
import numpy as np, onnx
from onnx import TensorProto, helper, numpy_helper as nh

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "translate")
# the letters the reading network keeps: the original knows 18,708, mostly Chinese
LETTERS = " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]_abcdefghijklmnopqrstuvwxyz|~ÀÁÂÄÆÇÈÉÊËÌÍÎÏÑÒÓÔÖÙÚÛÜßàáâäæçèéêëìíîïñòóôöùúûüœŒ€£°ªº½¼¾×–—‘’“”«»…•·§©®™Ÿÿ²³"


def half(m):
    """Weights as 16 bit numbers, half the size. The runtime turns them back once, when it loads."""
    g, new, casts = m.graph, [], []
    for i in g.initializer:
        a = nh.to_array(i)
        if a.dtype == np.float32 and a.size > 64 and np.abs(a).max() < 65000:
            new.append(nh.from_array(a.astype(np.float16), i.name + "_h"))
            casts.append(helper.make_node("Cast", [i.name + "_h"], [i.name], to=TensorProto.FLOAT))
        else:
            new.append(i)
    del g.initializer[:], g.value_info[:], m.metadata_props[:]
    g.initializer.extend(new)
    nodes = casts + list(g.node)
    del g.node[:]
    g.node.extend(nodes)
    return m.SerializeToString()


def reader():
    """The reading network with only the letters it needs. Returns it and the letters in its order."""
    m = onnx.load(os.path.join(SRC, "PP-OCRv6_rec_small.onnx"))
    # 0 is "nothing here", the last one a space
    signs = [""] + [x for x in m.metadata_props if x.key == "character"][0].value.split("\n") + [" "]
    keep = [c for c in dict.fromkeys(LETTERS) if c in signs]
    at = [0] + [len(signs) - 1 if c == " " else signs.index(c) for c in keep]
    found = 0
    for i, x in enumerate(list(m.graph.initializer)):
        a = nh.to_array(x)
        if a.ndim and a.shape[-1] == len(signs):
            m.graph.initializer[i].CopyFrom(nh.from_array(a[..., at].copy(), x.name))
            found += 1
    assert found == 2, "the last layer looks different"
    m.graph.output[0].type.tensor_type.shape.dim[2].dim_value = len(at)
    return half(m), "".join(keep)


def pack(name, data):
    z = gzip.compress(data, 9, mtime=0)
    open(os.path.join(OUT, "pack", name + ".gz"), "wb").write(z)
    return {"name": name + ".gz", "size": len(z), "sha": hashlib.sha256(z).hexdigest()}


raw = lambda p: open(os.path.join(SRC, p), "rb").read()
read, letters = reader()
parts = {
    "eyes": [pack("runtime.wasm", raw("ort-wasm-simd-threaded.wasm")), pack("find.onnx", half(onnx.load(os.path.join(SRC, "PP-OCRv6_det_small.onnx")))), pack("read.onnx", read), pack("say.wasm", raw("say.wasm"))],
}
for l in ("it", "fr", "de", "to-de", "to-it", "to-fr"):
    parts[l] = [pack(l + ".model", raw(l + "/model.bin")), pack(l + ".vocab", raw(l + "/vocab.spm"))]
with open(os.path.join(OUT, "pack.js"), "w", encoding="utf-8") as f:
    f.write("/* What the translator downloads once and then keeps on the phone, written by tools/pack.py. eyes: for finding and reading\n"
            "   text, needed for every language. letters: the ones the reading network knows, in its order. */\n"
            "(function (root) {\n  var PACK = " + json.dumps({"letters": letters, "parts": parts}, ensure_ascii=False, indent=2).replace("\n", "\n  ") + ";\n"
            "  root.PACK = PACK;\n  if (typeof module !== \"undefined\") module.exports = PACK;\n})(typeof self !== \"undefined\" ? self : globalThis);\n")
for k, v in parts.items():
    print(k, round(sum(x["size"] for x in v) / 1e6, 1), "MB", [(x["name"], x["size"]) for x in v])

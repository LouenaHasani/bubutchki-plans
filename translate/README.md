# The translator

What's behind "What does it say?" in the Day Planner. `translate.js` in the folder above is the page with the camera; this folder does the reading and translating, in a worker beside the page. Everything happens on the phone.

1. Find the text: `find.onnx` marks the lines of text in a picture, and `read.js` turns that into boxes.
2. Read it: `read.onnx` reads one line at a time.
3. Put it together: `read.js` joins lines that belong together, and gives every price to its dish.
4. Which language: `meaning.js` with `pieces.txt`. Italian, French, German, and English, which stays as it is.
5. What it says: `words.js` knows about 700 signs and dishes by heart. Everything else goes through the translation engine (`say.wasm`) with the model for that language. Times and numbers are checked afterwards, so 13 Uhr can't turn into 3 o'clock.
6. In an app that isn't in English it goes on from there: the signs and dishes are in `words-de.js`, `words-it.js` and `words-fr.js`, and the rest goes through the engine again, with a model from English (`to-de`, `to-it`, `to-fr`).

`worker.js` runs all that. In the live picture it recognises the lines it has read before, by their looks and by how they have moved, and only reads new ones.

## Adding a word

Add a line to `words.js`: `phrase = translation`, with `| a word about it` if that helps. A `+` in front is for dishes, which also count at the start of a longer line. Its translation goes into `words-de.js`, `words-it.js` and `words-fr.js` too. Then run `node tools/check.js` and change `VERSION` in `sw.js`.

## The big files

They are in `pack`, squeezed with gzip, and `pack.js` lists them with their checksums. The phone downloads them once, 13 MB for reading and about 24 MB for each language, checks them, and keeps them (`store.js`). To make them again: `python3 tools/pack.py <folder with the sources>`; the sources are listed there.

`say.wasm` is built from `engine`: `RUSTFLAGS="-C target-feature=+simd128" cargo build --release --target wasm32-unknown-unknown`, then `wasm-opt -O3` on the result.

## Where it all comes from

| Part | From | Licence | Changes |
| --- | --- | --- | --- |
| `find.onnx`, `read.onnx` | PP-OCRv6 small by [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR), Copyright PaddlePaddle Authors, as ONNX files by [RapidOCR](https://github.com/RapidAI/RapidOCR), Copyright RapidAI (Python package rapidocr 3.10.1) | [Apache 2.0](licenses/Apache-2.0.txt) | Numbers stored with 16 bits. The reading network keeps 167 of its 18,708 letters. |
| `runtime.wasm`, `ort.wasm.min.js`, `ort-wasm-simd-threaded.mjs` | [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.31.1, Copyright Microsoft Corporation | [MIT](licenses/MIT-onnxruntime.txt) | It asks for 512 MB of memory at most instead of 4 GB, which iPhones may refuse. |
| `it.model`, `fr.model`, `de.model`, `to-it.model`, `to-fr.model`, `to-de.model` and the vocabularies | [Firefox Translations](https://github.com/mozilla/translations) by Mozilla, base-memory models to English and from English (npm packages @langle/mt-it-en, mt-fr-en, mt-de-en, mt-en-it, mt-en-fr and mt-en-de) | [MPL 2.0](licenses/MPL-2.0.txt) | None |
| `say.wasm` | [fxtranslate](https://crates.io/crates/fxtranslate) 0.5.1 by Greg Tatum, with the small door in `engine` | [MPL 2.0](licenses/MPL-2.0.txt) | None to fxtranslate |
| `pieces.txt` | [Efficient Language Detector](https://github.com/nitotm/efficient-language-detector-js) 2.1.1 by Nito T.M. | [Apache 2.0](licenses/Apache-2.0.txt) | Cut down to four languages |

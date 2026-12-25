/* Writes forecast.js, the forecast saved with the app, from Open-Meteo.com.
     node tools/forecast.js               gets the forecast itself
     node tools/forecast.js --url         prints the address, for a computer that can't reach Open-Meteo:
                                          open it in a browser and save the answer
     node tools/forecast.js answer.json   writes forecast.js from that saved answer
   Then change VERSION in sw.js and publish, like after any other change. */
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
global.window = globalThis;
require(path.join(root, "plans.js"));
const Weather = require(path.join(root, "weather.js")), list = Weather.spots(), arg = process.argv[2];

const HEAD = fs.readFileSync(path.join(root, "forecast.js"), "utf8").split("window.FORECAST")[0];
function write(json) {
  const spots = Weather.read(json, list);
  const day = d => "{" + Object.entries(d).map(([k, v]) => `${k}: ${v}`).join(", ") + "}";
  const spot = ([id, days]) => `    ${id}: {\n` + Object.entries(days).map(([date, d]) => `      "${date}": ${day(d)}`).join(",\n") + "\n    }";
  fs.writeFileSync(path.join(root, "forecast.js"),
    `${HEAD}window.FORECAST = {\n  checked: "${new Date().toISOString().slice(0, 19)}Z",\n  spots: {\n${Object.entries(spots).map(spot).join(",\n")}\n  }\n};\n`);
  console.log(`forecast.js: ${Object.keys(spots).length} spots, ${Object.keys(Object.values(spots)[0]).length} days`);
}

if (arg === "--url") console.log(Weather.url(list));
else if (arg) write(JSON.parse(fs.readFileSync(arg, "utf8")));
else fetch(Weather.url(list)).then(r => { if (!r.ok) throw new Error("Open-Meteo says " + r.status); return r.json(); }).then(write)
  .catch(e => { console.error("No forecast: " + e.message + ". Try --url."); process.exit(1); });

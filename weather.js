/* The weather. Some places in plans.js only make sense in the right weather (weather: {...} on a place, see the
   top of plans.js): sledding needs cold and snow, the Skyway a clear sky. This file gets the forecast for the
   spots in a city (spots in CITIES) and puts it in WEATHER, where planner.js reads it.
   - On a normal website the forecast comes fresh from Open-Meteo.com (free, no key) and stays on the phone,
     so the last one still counts without internet.
   - Inside Claude, where other websites are blocked, and until the first forecast arrives, forecast.js counts:
     the forecast saved with the app. The newest one always wins.
   WEATHER = {checked, spots: {spot: {"YYYY-MM-DD": {hi, lo, sun, rain, snow, ground, gust}}}}
     hi: the warmest it gets during the day, 9:00 to 18:00, and lo: the coldest in the whole day, in degrees
     sun: how much of the daylight has sunshine, 0 to 1.  rain: mm.  snow: new snow in cm
     ground: snow lying on the ground in cm, from the weather model, so an estimate.  gust: km/h */
(function (root) {
  var KEY = "bubutchki-weather-v1", FRESH = 45 * 60 * 1000, DAYS = 16;

  // every spot of every city, as [id, {name, lat, lon, m}]
  function spots() {
    var out = [];
    Object.keys(root.CITIES || {}).forEach(function (c) {
      var s = root.CITIES[c].spots || {};
      Object.keys(s).forEach(function (id) { out.push([id, s[id]]); });
    });
    return out;
  }
  function url(list) {
    var of = function (k) { return list.map(function (x) { return x[1][k]; }).join(","); };
    return "https://api.open-meteo.com/v1/forecast?latitude=" + of("lat") + "&longitude=" + of("lon") + "&elevation=" + of("m") +
      "&daily=temperature_2m_min,rain_sum,showers_sum,snowfall_sum,snow_depth_mean,sunshine_duration,daylight_duration,wind_gusts_10m_max" +
      "&hourly=temperature_2m&temporal_resolution=hourly_3&timezone=Europe%2FRome&forecast_days=" + DAYS;
  }
  // Open-Meteo's answer (one entry per spot) as WEATHER.spots
  function read(json, list) {
    var all = [].concat(json), out = {};
    if (all.length !== list.length) throw new Error("spots");
    all.forEach(function (f, i) {
      var d = f.daily, h = f.hourly, days = {};
      d.time.forEach(function (date, k) {
        var day = [];
        h.time.forEach(function (t, j) { if (t.slice(0, 10) === date && /T(09|12|15|18):/.test(t) && h.temperature_2m[j] != null) day.push(h.temperature_2m[j]); });
        if (!day.length || d.temperature_2m_min[k] == null) return;
        var r1 = function (v) { return Math.round((v || 0) * 10) / 10; }, light = d.daylight_duration[k];
        days[date] = {hi: Math.round(Math.max.apply(null, day)), lo: Math.round(d.temperature_2m_min[k]),
          sun: light ? Math.round(100 * (d.sunshine_duration[k] || 0) / light) / 100 : 0,
          rain: r1((d.rain_sum[k] || 0) + (d.showers_sum[k] || 0)), snow: r1(d.snowfall_sum[k]),
          ground: d.snow_depth_mean[k] == null ? null : Math.round(100 * d.snow_depth_mean[k]), gust: Math.round(d.wind_gusts_10m_max[k] || 0)};
      });
      out[list[i][0]] = days;
    });
    return out;
  }

  var good = function (w) { return !!(w && w.spots && !isNaN(Date.parse(w.checked))); };
  var newer = function (a, b) { return !good(b) ? a : !good(a) ? b : Date.parse(a.checked) >= Date.parse(b.checked) ? a : b; };
  var kept = null;
  try { kept = JSON.parse(root.localStorage.getItem(KEY) || "null"); } catch (e) {}
  root.WEATHER = newer(kept, root.FORECAST) || null;
  if (!good(root.WEATHER)) root.WEATHER = null;

  /* gets a new forecast if the last one is older than 45 minutes. true if there is a new one. It never waits
     longer than 6 seconds, and without internet it simply keeps the one it has. */
  function load() {
    var list = spots(), w = root.WEATHER;
    if (!list.length || (root.claude && typeof root.claude.use === "function")) return Promise.resolve(false);
    // one from before a spot was added is too old, however fresh it is
    if (w && w.live && Date.now() - Date.parse(w.checked) < FRESH && list.every(function (x) { return w.spots[x[0]]; })) return Promise.resolve(false);
    if (load.busy) return load.busy;
    var slow = new Promise(function (_, no) { setTimeout(function () { no(new Error("slow")); }, 6000); });
    load.busy = Promise.race([fetch(url(list)).then(function (r) { if (!r.ok) throw new Error("status " + r.status); return r.json(); }), slow])
      .then(function (j) {
        root.WEATHER = {checked: new Date().toISOString(), live: true, spots: read(j, list)};
        try { root.localStorage.setItem(KEY, JSON.stringify(root.WEATHER)); } catch (e) {}
        return true;
      }).catch(function () { return false; }).then(function (x) { load.busy = null; return x; });
    return load.busy;
  }

  root.Weather = {load: load, url: url, read: read, spots: spots};
  if (typeof module !== "undefined") module.exports = root.Weather;
})(typeof window !== "undefined" ? window : globalThis);

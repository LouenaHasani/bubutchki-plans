/* The forecast saved with the app, for the Claude version (which can't read other websites) and for the first
   moment before a fresh one arrives. On a normal website the app gets its own forecast from Open-Meteo.com and
   that one wins, so this file only needs a new one now and then: node tools/forecast.js writes it, or ask
   Claude to refresh the day planner's forecast. weather.js explains the numbers. Weather data by Open-Meteo.com, CC BY 4.0. */
window.FORECAST = {
  checked: "2026-12-25T11:21:00+01:00",
  spots: {
    aosta: {
      "2026-12-25": {hi: 19, lo: 11, sun: 0.87, rain: 0, snow: 0, ground: 0, gust: 59},
      "2026-12-26": {hi: 13, lo: 6, sun: 0.89, rain: 0, snow: 0, ground: 0, gust: 19},
      "2026-12-27": {hi: 11, lo: 2, sun: 0.81, rain: 0.1, snow: 0, ground: 0, gust: 39},
      "2026-12-28": {hi: 12, lo: 2, sun: 0.87, rain: 0, snow: 0, ground: 0, gust: 18},
      "2026-12-29": {hi: 13, lo: 4, sun: 0.89, rain: 0, snow: 0, ground: 0, gust: 15},
      "2026-12-30": {hi: 6, lo: 0, sun: 0, rain: 6, snow: 0, ground: 24, gust: 36},
      "2026-12-31": {hi: 3, lo: 0, sun: 0.59, rain: 2.4, snow: 0, ground: 38, gust: 36},
      "2027-01-01": {hi: 6, lo: 0, sun: 0, rain: 24.5, snow: 0, ground: 51, gust: 43},
      "2027-01-02": {hi: 11, lo: 5, sun: 0.07, rain: 39.2, snow: 0, ground: 82, gust: 67}},
    pila: {
      "2026-12-25": {hi: 9, lo: 4, sun: 0.82, rain: 0, snow: 0, ground: 59, gust: 32},
      "2026-12-26": {hi: 10, lo: 8, sun: 0.89, rain: 0, snow: 0, ground: 53, gust: 30},
      "2026-12-27": {hi: 2, lo: -5, sun: 0.6, rain: 0.4, snow: 0.5, ground: 27, gust: 40},
      "2026-12-28": {hi: 3, lo: -5, sun: 0.86, rain: 0, snow: 0, ground: 10, gust: 29},
      "2026-12-29": {hi: 4, lo: -3, sun: 0.89, rain: 0, snow: 0, ground: 10, gust: 23},
      "2026-12-30": {hi: -2, lo: -8, sun: 0, rain: 0, snow: 4.2, ground: 27, gust: 36},
      "2026-12-31": {hi: -5, lo: -8, sun: 0.59, rain: 0, snow: 1.7, ground: 38, gust: 36},
      "2027-01-01": {hi: -2, lo: -7, sun: 0, rain: 0, snow: 18.1, ground: 39, gust: 51},
      "2027-01-02": {hi: 4, lo: -4, sun: 0.19, rain: 18.7, snow: 11, ground: 58, gust: 60}},
    courmayeur: {
      "2026-12-25": {hi: 11, lo: 2, sun: 0.87, rain: 0, snow: 0, ground: 22, gust: 21},
      "2026-12-26": {hi: 10, lo: 2, sun: 0.89, rain: 0, snow: 0, ground: 21, gust: 14},
      "2026-12-27": {hi: 4, lo: -3, sun: 0.77, rain: 0.2, snow: 0, ground: 24, gust: 29},
      "2026-12-28": {hi: 6, lo: -4, sun: 0.86, rain: 0, snow: 0, ground: 26, gust: 23},
      "2026-12-29": {hi: 6, lo: 2, sun: 0.89, rain: 0, snow: 0, ground: 25, gust: 19},
      "2026-12-30": {hi: 2, lo: -3, sun: 0, rain: 8.1, snow: 1.9, ground: 66, gust: 43},
      "2026-12-31": {hi: -2, lo: -3, sun: 0.14, rain: 0, snow: 4.6, ground: 92, gust: 45},
      "2027-01-01": {hi: 2, lo: -3, sun: 0, rain: 28.2, snow: 3.9, ground: 88, gust: 49},
      "2027-01-02": {hi: 6, lo: -1, sun: 0, rain: 48.4, snow: 0, ground: 104, gust: 64}},
    flassin: {
      "2026-12-25": {hi: 10, lo: 5, sun: 0.86, rain: 2.6, snow: 0, ground: 19, gust: 64},
      "2026-12-26": {hi: 12, lo: 7, sun: 0.89, rain: 0, snow: 0, ground: 15, gust: 26},
      "2026-12-27": {hi: 4, lo: -3, sun: 0.8, rain: 0.2, snow: 0, ground: 14, gust: 36},
      "2026-12-28": {hi: 6, lo: -4, sun: 0.87, rain: 0, snow: 0, ground: 13, gust: 17},
      "2026-12-29": {hi: 6, lo: -1, sun: 0.89, rain: 0, snow: 0, ground: 12, gust: 16},
      "2026-12-30": {hi: 0, lo: -3, sun: 0, rain: 1.6, snow: 5.8, ground: 52, gust: 32},
      "2026-12-31": {hi: -3, lo: -5, sun: 0.31, rain: 0, snow: 3.4, ground: 76, gust: 26},
      "2027-01-01": {hi: 0, lo: -4, sun: 0, rain: 10.4, snow: 14.3, ground: 76, gust: 31},
      "2027-01-02": {hi: 5, lo: 0, sun: 0.05, rain: 43.6, snow: 0, ground: 92, gust: 44}},
    cogne: {
      "2026-12-25": {hi: 10, lo: 5, sun: 0.88, rain: 0, snow: 0, ground: 30, gust: 43},
      "2026-12-26": {hi: 7, lo: 2, sun: 0.89, rain: 0, snow: 0, ground: 28, gust: 9},
      "2026-12-27": {hi: 3, lo: -3, sun: 0.7, rain: 0.5, snow: 0.4, ground: 74, gust: 62},
      "2026-12-28": {hi: 5, lo: -3, sun: 0.88, rain: 0, snow: 0, ground: 104, gust: 48},
      "2026-12-29": {hi: 3, lo: 1, sun: 0.89, rain: 0, snow: 0, ground: 104, gust: 22},
      "2026-12-30": {hi: -2, lo: -7, sun: 0.54, rain: 0, snow: 1.3, ground: 52, gust: 34},
      "2026-12-31": {hi: -4, lo: -7, sun: 0.87, rain: 0, snow: 0, ground: 33, gust: 37},
      "2027-01-01": {hi: -4, lo: -7, sun: 0, rain: 0, snow: 13.8, ground: 29, gust: 73},
      "2027-01-02": {hi: 4, lo: -5, sun: 0.45, rain: 19.6, snow: 6.2, ground: 41, gust: 95}},
    montblanc: {
      "2026-12-25": {hi: -4, lo: -10, sun: 0.68, rain: 0.8, snow: 2.6, ground: 198, gust: 135},
      "2026-12-26": {hi: 1, lo: -3, sun: 0.89, rain: 0, snow: 0, ground: 186, gust: 90},
      "2026-12-27": {hi: -11, lo: -17, sun: 0.67, rain: 0, snow: 4.6, ground: 190, gust: 104},
      "2026-12-28": {hi: -9, lo: -15, sun: 0.87, rain: 0, snow: 0, ground: 196, gust: 94},
      "2026-12-29": {hi: -8, lo: -11, sun: 0.89, rain: 0, snow: 0, ground: 196, gust: 62},
      "2026-12-30": {hi: -11, lo: -17, sun: 0, rain: 0, snow: 10.7, ground: 136, gust: 96},
      "2026-12-31": {hi: -17, lo: -18, sun: 0, rain: 0, snow: 8.9, ground: 130, gust: 102},
      "2027-01-01": {hi: -16, lo: -20, sun: 0, rain: 1, snow: 27.3, ground: 205, gust: 109},
      "2027-01-02": {hi: -12, lo: -22, sun: 0, rain: 3.2, snow: 38.4, ground: 304, gust: 77}}
  }
};

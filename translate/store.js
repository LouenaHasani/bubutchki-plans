/* The translator's own store on the phone, for the big files it downloads once. It isn't the app's cache on purpose: that
   one is emptied whenever the app changes, and these files should stay. Every file is kept under its checksum, so a new one
   never gets mixed up with an old one. Used by the page (translate.js) and by the worker. */
(function (root) {
  function open() {
    return new Promise(function (ok, no) {
      var r = indexedDB.open("bubutchki-translate", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("files"); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = r.onblocked = function () { no(r.error || new Error("blocked")); };
    });
  }
  function run(mode, what) {
    return open().then(function (db) {
      return new Promise(function (ok, no) {
        var t = db.transaction("files", mode), q = what(t.objectStore("files"));
        t.oncomplete = function () { db.close(); ok(q.result); };
        t.onerror = t.onabort = function () { db.close(); no(t.error || new Error("store")); };
      });
    });
  }
  root.Store = {
    get: function (sum) { return run("readonly", function (s) { return s.get(sum); }); },
    put: function (sum, bytes) { return run("readwrite", function (s) { return s.put(bytes, sum); }); },
    drop: function (sum) { return run("readwrite", function (s) { return s.delete(sum); }); },
    list: function () { return run("readonly", function (s) { return s.getAllKeys(); }); }
  };
})(typeof self !== "undefined" ? self : globalThis);

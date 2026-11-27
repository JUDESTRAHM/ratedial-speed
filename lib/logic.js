/* Rate Dial pure logic. No DOM access, unit tested in test/logic.test.js */
(function (root) {
  "use strict";
  var MIN = 0.0625, MAX = 16;

  function clamp(v) {
    v = Number(v);
    if (!isFinite(v)) return 1;
    if (v < MIN) return MIN;
    if (v > MAX) return MAX;
    return v;
  }
  function round(v) { return Math.round(v * 100) / 100; }
  function stepSpeed(current, delta) {
    return clamp(round(clamp(current) + Number(delta || 0)));
  }
  function formatSpeed(v) {
    return round(v).toFixed(2).replace(/0$/, "").replace(/\.0$/, ".0") + "x";
  }
  // Host list entries: "example.com" matches example.com and any subdomain.
  // "*.example.com" same. "file://" matches local files. Lines starting # ignored.
  function parseSiteList(text) {
    return String(text || "").split(/[\n,]+/).map(function (s) {
      return s.trim().toLowerCase();
    }).filter(function (s) { return s && s[0] !== "#"; });
  }
  function siteMatches(urlStr, list) {
    var u;
    try { u = new URL(urlStr); } catch (e) { return false; }
    var host = u.hostname.toLowerCase();
    var isFile = u.protocol === "file:";
    for (var i = 0; i < list.length; i++) {
      var p = String(list[i]).trim().toLowerCase();
      if (!p) continue;
      if (p === "file://" || p === "file:") { if (isFile) return true; continue; }
      if (isFile) continue;
      p = p.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^\*\./, "");
      if (host === p || host.endsWith("." + p)) return true;
    }
    return false;
  }
  function normalizeKey(k) {
    if (typeof k !== "string" || !k) return "";
    return k.length === 1 ? k.toLowerCase() : k;
  }
  function matchAction(key, bindings) {
    var k = normalizeKey(key);
    if (!k) return null;
    for (var name in bindings) {
      if (Object.prototype.hasOwnProperty.call(bindings, name) && normalizeKey(bindings[name]) === k) return name;
    }
    return null;
  }
  var PRO_ENABLED = false; // reserved stub, no paid features in 1.0.0
  var DEFAULTS = {
    step: 0.1, seek: 10, defaultSpeed: 1, remember: true, showOverlay: true,
    disabledSites: [],
    keys: { slower: "s", faster: "d", reset: "r", rewind: "z", advance: "x" }
  };
  var api = { PRO_ENABLED: PRO_ENABLED, MIN: MIN, MAX: MAX, DEFAULTS: DEFAULTS, clamp: clamp, round: round, stepSpeed: stepSpeed,
    formatSpeed: formatSpeed, parseSiteList: parseSiteList, siteMatches: siteMatches,
    normalizeKey: normalizeKey, matchAction: matchAction };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RateDialLogic = api;
})(typeof self !== "undefined" ? self : this);

(function () {
  "use strict";
  var L = self.RateDialLogic, D = L.DEFAULTS, $ = function (i) { return document.getElementById(i); };
  var keys = {};
  Object.keys(D.keys).forEach(function (n) {
    var el = $("k-" + n);
    el.addEventListener("keydown", function (e) {
      if (e.key === "Tab" || e.key === "Shift") return;
      e.preventDefault(); keys[n] = L.normalizeKey(e.key); el.value = keys[n];
    });
  });
  browser.storage.local.get(null).then(function (s) {
    keys = Object.assign({}, D.keys, s.keys || {});
    Object.keys(keys).forEach(function (n) { $("k-" + n).value = keys[n]; });
    $("step").value = s.step != null ? s.step : D.step;
    $("seek").value = s.seek != null ? s.seek : D.seek;
    $("remember").checked = s.remember != null ? s.remember : D.remember;
    $("showOverlay").checked = s.showOverlay != null ? s.showOverlay : D.showOverlay;
    $("sites").value = (s.disabledSites || []).join("\n");
  });
  $("save").addEventListener("click", function () {
    var step = Number($("step").value), seek = Number($("seek").value);
    browser.storage.local.set({
      keys: keys, step: step > 0 ? step : D.step, seek: seek > 0 ? seek : D.seek,
      remember: $("remember").checked, showOverlay: $("showOverlay").checked,
      disabledSites: L.parseSiteList($("sites").value)
    }).then(function () { $("msg").textContent = "Saved"; });
  });
})();

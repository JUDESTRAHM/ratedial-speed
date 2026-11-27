(function () {
  "use strict";
  var L = self.RateDialLogic, $ = function (i) { return document.getElementById(i); };
  var host = "", isFile = false;
  $("o").addEventListener("click", function () { browser.runtime.openOptionsPage(); window.close(); });
  browser.tabs.query({ active: true, currentWindow: true }).then(function (tabs) {
    var u; try { u = new URL(tabs[0].url); } catch (e) { u = null; }
    if (!u || (u.protocol !== "http:" && u.protocol !== "https:" && u.protocol !== "file:")) {
      $("h").textContent = "Not available on this page."; $("t").style.display = "none"; return;
    }
    isFile = u.protocol === "file:";
    host = isFile ? "file://" : u.hostname;
    $("h").textContent = isFile ? "Local files" : host;
    refresh(tabs[0].url);
  });
  function refresh(url) {
    browser.storage.local.get("disabledSites").then(function (s) {
      var list = s.disabledSites || [], off = L.siteMatches(url, list);
      $("t").textContent = off ? "Enable on this site" : "Disable on this site";
      $("t").onclick = function () {
        var next = off ? list.filter(function (x) { return !L.siteMatches(isFile ? "file:///x" : "https://" + host + "/", [x]); })
                       : list.concat([host]);
        browser.storage.local.set({ disabledSites: next }).then(function () { refresh(url); });
      };
    });
  }
})();

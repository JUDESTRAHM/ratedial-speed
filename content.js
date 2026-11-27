/* Rate Dial content script. Local only: no network, no tracking. */
(function () {
  "use strict";
  var L = self.RateDialLogic;
  var api = (typeof browser !== "undefined") ? browser : chrome;
  var cfg = JSON.parse(JSON.stringify(L.DEFAULTS));
  var disabled = false;
  var seen = new WeakSet();
  var observedRoots = new WeakSet();
  var wanted = new WeakMap();   // media -> speed we set
  var fights = new WeakMap();   // media -> {t, n} guard against sites that force rate
  var lastMedia = null;
  var host, bar, label, hideTimer, saveTimer, pending = [], scanTimer;

  function loadCfg(items) {
    var k = Object.assign({}, L.DEFAULTS.keys, (items && items.keys) || {});
    cfg = Object.assign({}, L.DEFAULTS, items || {});
    cfg.keys = k;
    disabled = L.siteMatches(location.href, cfg.disabledSites || []);
  }

  function setRate(m, v) {
    v = L.clamp(v);
    wanted.set(m, v);
    try { m.playbackRate = v; } catch (e) {}
    return v;
  }

  function register(m) {
    if (seen.has(m)) return;
    seen.add(m);
    m.addEventListener("ratechange", onRateChange, true);
    if (!disabled && cfg.remember && cfg.defaultSpeed !== 1) setRate(m, cfg.defaultSpeed);
  }

  function onRateChange(e) {
    var m = e.target;
    if (disabled) return;
    var w = wanted.get(m);
    if (w === undefined || Math.abs(m.playbackRate - w) < 0.001) return;
    // A page script changed the rate. Re-apply, but give up if it keeps fighting us.
    var f = fights.get(m) || { t: 0, n: 0 };
    var now = Date.now();
    if (now - f.t > 1000) { f.t = now; f.n = 0; }
    if (++f.n > 4) { wanted.delete(m); return; }
    fights.set(m, f);
    try { m.playbackRate = w; } catch (err) {}
  }

  function scanNode(n) {
    if (!n || n.nodeType !== 1) return;
    if (n.localName === "video" || n.localName === "audio") register(n);
    if (n.querySelectorAll) {
      n.querySelectorAll("video,audio").forEach(register);
      // open shadow roots below this node
      var all = n.querySelectorAll("*");
      for (var i = 0; i < all.length; i++) if (all[i].shadowRoot) watchRoot(all[i].shadowRoot);
    }
    if (n.shadowRoot) watchRoot(n.shadowRoot);
  }
  function watchRoot(r) {
    if (observedRoots.has(r)) return;
    observedRoots.add(r);
    r.querySelectorAll("video,audio").forEach(register);
    var all = r.querySelectorAll("*");
    for (var i = 0; i < all.length; i++) if (all[i].shadowRoot) watchRoot(all[i].shadowRoot);
    mo.observe(r, { childList: true, subtree: true });
  }
  var mo = new MutationObserver(function (recs) {
    for (var i = 0; i < recs.length; i++)
      for (var j = 0; j < recs[i].addedNodes.length; j++) pending.push(recs[i].addedNodes[j]);
    if (scanTimer) return;
    scanTimer = setTimeout(function () {
      scanTimer = null;
      var p = pending; pending = [];
      p.forEach(scanNode);
    }, 400);
  });

  // Capture-phase media events find media that never hits the observer (e.g. new Audio()).
  ["loadedmetadata", "play"].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var t = e.target;
      if (t && (t.localName === "video" || t.localName === "audio")) { register(t); lastMedia = t; }
    }, true);
  });

  function allMedia() {
    var out = [];
    (function walk(root) {
      root.querySelectorAll("video,audio").forEach(function (m) { out.push(m); });
      root.querySelectorAll("*").forEach(function (e) { if (e.shadowRoot) walk(e.shadowRoot); });
    })(document);
    return out;
  }
  function pickMedia() {
    if (lastMedia && lastMedia.isConnected) return lastMedia;
    var list = allMedia(), best = null, score = -1;
    list.forEach(function (m) {
      var r = m.getBoundingClientRect(), s = r.width * r.height + (m.paused ? 0 : 1e9);
      if (s > score) { score = s; best = m; }
    });
    return best;
  }

  // ---- overlay (built lazily, one shared instance, shadow DOM isolated) ----
  function buildOverlay() {
    host = document.createElement("div");
    host.style.cssText = "all:initial;position:fixed;z-index:2147483647;display:none;top:0;left:0;";
    var root = host.attachShadow({ mode: "closed" });
    var style = document.createElement("style");
    style.textContent = ".b{display:flex;align-items:center;gap:2px;background:rgba(20,20,24,.82);color:#fff;font:600 12px/1 system-ui,sans-serif;border-radius:6px;padding:3px;user-select:none}" +
      "button{all:unset;cursor:pointer;min-width:20px;height:20px;text-align:center;border-radius:4px;line-height:20px}button:hover{background:rgba(255,255,255,.22)}" +
      ".l{min-width:44px;text-align:center}";
    bar = document.createElement("div"); bar.className = "b";
    function btn(t, title, fn) {
      var b = document.createElement("button"); b.textContent = t; b.title = title;
      b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
      b.addEventListener("dblclick", function (e) { e.stopPropagation(); });
      return b;
    }
    label = document.createElement("span"); label.className = "l";
    bar.appendChild(btn("−", "Slower", function () { act("slower"); }));
    bar.appendChild(label);
    bar.appendChild(btn("+", "Faster", function () { act("faster"); }));
    bar.appendChild(btn("↺", "Reset to 1x", function () { act("reset"); }));
    bar.addEventListener("mouseenter", function () { clearTimeout(hideTimer); });
    bar.addEventListener("mouseleave", function () { hideLater(); });
    root.appendChild(style); root.appendChild(bar);
  }
  function showOverlay(m) {
    if (!cfg.showOverlay || !m) return;
    if (!host) buildOverlay();
    var parent = document.fullscreenElement || document.documentElement;
    if (host.parentNode !== parent) parent.appendChild(host);
    var r = m.getBoundingClientRect();
    if (r.width < 80 || r.height < 40) { host.style.display = "none"; return; }
    label.textContent = L.formatSpeed(m.playbackRate);
    host.style.left = Math.max(0, r.left + 8) + "px";
    host.style.top = Math.max(0, r.top + 8) + "px";
    host.style.display = "block";
    hideLater();
  }
  function hideLater() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () { if (host) host.style.display = "none"; }, 2000);
  }
  var hoverT;
  document.addEventListener("mouseover", function (e) {
    if (disabled || !cfg.showOverlay) return;
    var t = e.target;
    if (!t || (t.localName !== "video" && t.localName !== "audio")) return;
    clearTimeout(hoverT);
    hoverT = setTimeout(function () { lastMedia = t; register(t); showOverlay(t); }, 120);
  }, true);

  function persist(v) {
    if (!cfg.remember) return;
    cfg.defaultSpeed = v;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { api.storage.local.set({ defaultSpeed: v }); }, 400);
  }

  function act(name) {
    var m = pickMedia();
    if (!m) return;
    register(m); lastMedia = m;
    var v;
    if (name === "slower") v = setRate(m, L.stepSpeed(m.playbackRate, -cfg.step));
    else if (name === "faster") v = setRate(m, L.stepSpeed(m.playbackRate, cfg.step));
    else if (name === "reset") v = setRate(m, 1);
    else if (name === "rewind") { m.currentTime = Math.max(0, m.currentTime - cfg.seek); }
    else if (name === "advance") { m.currentTime = m.currentTime + cfg.seek; }
    if (v !== undefined) persist(v);
    showOverlay(m);
  }

  function typing(e) {
    var t = e.composedPath ? e.composedPath()[0] : e.target;
    if (!t || !t.localName) return false;
    return t.isContentEditable || t.localName === "input" || t.localName === "textarea" || t.localName === "select";
  }
  document.addEventListener("keydown", function (e) {
    if (disabled || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
    var name = L.matchAction(e.key, cfg.keys);
    if (!name) return;
    if (!pickMedia()) return;
    e.preventDefault(); e.stopPropagation();
    act(name);
  }, true);

  api.storage.onChanged.addListener(function (ch, area) {
    if (area !== "local") return;
    api.storage.local.get(null).then(function (items) {
      var prev = disabled;
      loadCfg(items);
      if (prev && !disabled) allMedia().forEach(register);
    });
  });

  api.storage.local.get(null).then(function (items) {
    loadCfg(items);
    if (disabled) return;
    scanNode(document.documentElement);
    mo.observe(document, { childList: true, subtree: true });
  });
})();

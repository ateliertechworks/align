/*
 * Optional review script. Add to the client's website: <script src="https://YOUR-APP/review.js" defer></script>
 * Lets the review screen follow which page is open and jump to the exact spot. It does nothing unless the page is
 * shown inside the app it was loaded from, and it talks to no other site.
 */
(function () {
  var self = document.currentScript;
  if (parent === window || !self) return;
  var APP = new URL(self.src).origin, ok = false, tick = 0, lib = null;
  function post(m) { if (ok) parent.postMessage(m, APP); }
  function send() { post({ pw: 1, path: location.pathname + location.search + location.hash, sy: Math.max(0, Math.round(scrollY)) }); }
  function soon() { if (!tick) tick = requestAnimationFrame(function () { tick = 0; send(); }); }
  ['pushState', 'replaceState'].forEach(function (k) {
    var o = history[k];
    history[k] = function () { var r = o.apply(this, arguments); soon(); return r; };
  });
  ['scroll', 'popstate', 'hashchange'].forEach(function (e) { addEventListener(e, soon, { passive: true }); });
  function load() {
    return lib = lib || new Promise(function (done, fail) {
      var s = document.createElement('script');
      s.src = APP + '/html2canvas-pro.min.js'; s.onload = done; s.onerror = fail;
      document.head.appendChild(s);
    });
  }
  function shot(id) {
    load().then(function () {
      return window.html2canvas(document.documentElement, { x: scrollX, y: scrollY, width: innerWidth, height: innerHeight, useCORS: true, logging: false, imageTimeout: 5000, scale: Math.min(2, 1280 / innerWidth) });
    }).then(function (c) { post({ pw: 3, id: id, img: c.toDataURL('image/jpeg', 0.85) }); }, function () { post({ pw: 3, id: id }); });
  }
  addEventListener('message', function (e) {
    var d = e.data;
    if (e.source !== parent || e.origin !== APP || !d || d.pw !== 2) return;
    if (d.cmd === 'hi') { ok = true; send(); }
    else if (d.cmd === 'shot') shot(d.id);
    else if (d.sy != null) scrollTo({ top: d.sy, behavior: 'instant' });
  });
  parent.postMessage({ pw: 0 }, '*');
})();

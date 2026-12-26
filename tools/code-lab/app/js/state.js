/* ============================================================
   NEXORA · App / State & shared infrastructure
   Loaded first by the shell. Owns the NXApp namespace,
   fragment cache, dynamic-content hydration, and event bus.
   ============================================================ */

window.NXApp = window.NXApp || {};

(function () {
  "use strict";

  /* ---------- Shared state ---------- */
  NXApp.state = {
    screen: null,
    auth: (function () {
      try {
        return localStorage.getItem("nexora-auth") === "1";
      } catch (e) {
        return false;
      }
    })()
  };

  /* Screen + plugin registries (populated by screen/component files) */
  NXApp.screens = {}; /* name -> init(rootEl) */
  NXApp.plugins = {}; /* "sidebar" | "topDock" -> mount(rootEl) */

  /* ---------- Event bus ---------- */
  NXApp.emit = function (type, detail) {
    document.dispatchEvent(new CustomEvent(type, { detail: detail }));
  };

  /* ---------- Fragment loader (HTML partials, cached per session) ----------
     Screens now use stale-while-revalidate: the first load fetches over the
     network, but repeat visits (back/forward, returning to a tab) render
     instantly from the in-memory cache while the next version is fetched in
     the background. This removes the network round-trip that used to gate
     every sidebar tab switch, without giving up server-shipped updates. */
  var cache = {};
  var fresh = {};                    // url -> timestamp of the last successful fetch
  var SCREEN_TTL_MS = 60000;         // revalidate screens in the background at most this often

  NXApp.loadFragment = function (url, opts) {
    opts = opts || {};
    var isScreen = url.indexOf("screens/") === 0 || url.indexOf("/screens/") !== -1;

    if (opts.reload) { delete cache[url]; delete fresh[url]; }

    // Instant path: reuse the already-loaded fragment so navigation never waits
    // on the network. Screens are refreshed asynchronously (never blocking the
    // current render) so HTML/CSS updates still propagate without a reload.
    if (cache[url]) {
      if (isScreen && Date.now() - (fresh[url] || 0) > SCREEN_TTL_MS) {
        fetch(url, { credentials: "same-origin", cache: "no-store" })
          .then(function (res) { return res.ok ? res.text() : null; })
          .then(function (text) {
            if (text === null) return;
            fresh[url] = Date.now();
            cache[url] = Promise.resolve(text);
          })
          .catch(function () { /* keep the stale copy on failure */ });
      }
      return cache[url];
    }

    // First load (or explicit reload): fetch once, keep the resolved promise so
    // .then() on a repeat hit runs immediately.
    var p = fetch(url, { credentials: "same-origin", cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("Failed to load " + url + " (" + res.status + ")");
      fresh[url] = Date.now();
      return res.text();
    });
    p.catch(function () { delete cache[url]; delete fresh[url]; });
    cache[url] = p;
    return p;
  };

  NXApp.clearFragmentCache = function () {
    cache = {};
    fresh = {};
  };

  // auto-clear when SW updates
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      cache = {};
    });
  }

  /* ---------- Hydrate dynamically injected content ----------
     Reuses the landing's animation utilities (window.NX.*)
     for counters, bars, rings and reveal-on-scroll.        */
  var io = null;

  function observer() {
    if (io || !("IntersectionObserver" in window)) return io;
    io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          if (el.dataset.count !== undefined) {
            window.NX.animateNumber(el, parseFloat(el.dataset.count), {
              suffix: el.dataset.suffix || "",
              decimals: parseInt(el.dataset.decimals || "0", 10)
            });
          } else if (el.classList.contains("bar")) {
            window.NX.setBar(el, parseFloat(el.dataset.bar));
          } else if (el.classList.contains("ring-fg")) {
            window.NX.setRingPct(el, parseFloat(el.dataset.ring || "0"));
          } else if (el.classList.contains("reveal")) {
            el.classList.add("is-visible");
          }
          io.unobserve(el);
        });
      },
      { threshold: 0.25, rootMargin: "0px 0px -4% 0px" }
    );
    return io;
  }

  NXApp.hydrate = function (root) {
    var els = root.querySelectorAll("[data-count], .bar[data-bar], .ring-fg[data-ring], .reveal");
    var inst = observer();
    if (!inst) {
      els.forEach(function (el) {
        el.classList.add("is-visible");
        if (el.classList.contains("bar")) window.NX.setBar(el, parseFloat(el.dataset.bar));
        if (el.classList.contains("ring-fg")) window.NX.setRingPct(el, parseFloat(el.dataset.ring || "0"));
      });
      return;
    }
    els.forEach(function (el) {
      inst.observe(el);
    });
  };

  /* ---------- Tiny render helpers (shared by screens) ---------- */
  function ic(name) {
    return '<svg class="icon" aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  }

  NXApp.render = {
    icon: ic,

    oppTile: function (o) {
      return (
        '<article class="card card-hover card-edge opp-tile" data-type="' + o.type + '">' +
          '<div class="opp-top"><span class="badge ' + o.accent + '">' + o.badge + "</span>" +
          '<span class="opp-match">' + o.match + '% match</span></div>' +
          "<h4>" + o.title + "</h4>" +
          '<span class="opp-org">' + ic(o.orgIcon) + o.org + "</span>" +
          '<div class="opp-skills">' +
            o.skills.map(function (s) { return '<span class="skill-tag">' + s + "</span>"; }).join("") +
          "</div>" +
        "</article>"
      );
    }
  };
})();

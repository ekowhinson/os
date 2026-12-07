// ekowHinson website: finds the latest release and offers the right installer.
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  var cfg = window.EH_SITE || {};
  var repo = cfg.releasesRepo;
  var releasesUrl = "https://github.com/" + repo + "/releases";
  var LABEL = { windows: "Windows", mac: "macOS", linux: "Linux" };

  document.querySelectorAll("[data-releases-href]").forEach(function (a) { a.href = releasesUrl; });
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

  // Reveal sections as they scroll in.
  var revealed = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    revealed.forEach(function (el) { io.observe(el); });
  } else {
    revealed.forEach(function (el) { el.classList.add("in"); });
  }

  function detectOs() {
    var ua = navigator.userAgent || "";
    var platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
    if (/Android|iPhone|iPad|iPod/i.test(ua) || (/Mac/.test(platform) && navigator.maxTouchPoints > 1)) return "mobile";
    if (/Win/i.test(platform) || /Windows/i.test(ua)) return "windows";
    if (/Mac/i.test(platform) || /Mac OS X/i.test(ua)) return "mac";
    if (/Linux|X11|CrOS/i.test(platform + ua)) return "linux";
    return "unknown";
  }

  /** Sorts a release's assets into platforms, best choice first. Ignores updater files. */
  function classify(assets) {
    var out = { windows: [], mac: [], linux: [] };
    assets.forEach(function (a) {
      var n = a.name;
      if (/\.(sig|tar\.gz|zip|json|txt|sha256)$/i.test(n)) return;
      if (/\.exe$/i.test(n)) out.windows.push({ a: a, label: "Installer", kind: ".exe", rank: 0 });
      else if (/\.msi$/i.test(n)) out.windows.push({ a: a, label: "MSI package", kind: ".msi", rank: 1 });
      else if (/\.dmg$/i.test(n)) {
        var arm = /aarch64|arm64/i.test(n), universal = /universal/i.test(n);
        out.mac.push({ a: a, label: universal ? "Universal" : arm ? "Apple silicon" : "Intel", kind: ".dmg", rank: universal ? 0 : arm ? 1 : 2 });
      }
      else if (/\.AppImage$/i.test(n)) out.linux.push({ a: a, label: "AppImage", kind: "any distro", rank: 0 });
      else if (/\.deb$/i.test(n)) out.linux.push({ a: a, label: "Debian / Ubuntu", kind: ".deb", rank: 1 });
      else if (/\.rpm$/i.test(n)) out.linux.push({ a: a, label: "Fedora / openSUSE", kind: ".rpm", rank: 2 });
    });
    Object.keys(out).forEach(function (k) { out[k].sort(function (x, y) { return x.rank - y.rank; }); });
    return out;
  }

  function size(bytes) {
    return bytes >= 1e9 ? (bytes / 1e9).toFixed(1) + " GB" : Math.max(1, Math.round(bytes / 1e6)) + " MB";
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function renderPlatform(platform, items, detected) {
    var card = document.querySelector('.dl-card[data-platform="' + platform + '"]');
    if (!card) return;
    var box = card.querySelector("[data-links]");
    box.textContent = "";
    if (platform === detected) {
      card.classList.add("detected");
      card.parentElement.classList.add("has-detected");
    }
    if (!items.length) {
      var p = el("p", "dl-pending");
      p.append("Not in this release yet. ");
      var link = el("a", null, "See all releases");
      link.href = releasesUrl;
      p.append(link);
      box.append(p);
      return;
    }
    items.forEach(function (it, i) {
      var a = el("a", "dl-link" + (i === 0 ? " primary" : ""));
      a.href = it.a.browser_download_url;
      a.setAttribute("download", "");
      if (it.a.digest) a.title = it.a.name + "\n" + it.a.digest;
      a.append(el("span", "name", it.label), el("span", "meta", it.kind + " · " + size(it.a.size)));
      box.append(a);
    });
  }

  function renderPending(message) {
    ["windows", "mac", "linux"].forEach(function (p) {
      var box = document.querySelector('.dl-card[data-platform="' + p + '"] [data-links]');
      if (!box) return;
      box.textContent = "";
      box.append(el("p", "dl-pending", message));
    });
  }

  function setHero(os, best, version) {
    var btn = document.getElementById("hero-download");
    var label = btn.querySelector("[data-hero-label]");
    var icon = btn.querySelector("[data-os-icon]");
    var fine = document.querySelector("[data-hero-fine]");
    if (best && LABEL[os]) {
      btn.href = best.a.browser_download_url;
      btn.setAttribute("download", "");
      label.textContent = "Download for " + LABEL[os];
      icon.className = "os-icon " + (os === "windows" ? "win" : os);
      if (fine) fine.textContent = "Version " + version + " · " + best.label + " " + best.kind + " · " + size(best.a.size) + ". Free, no account needed.";
    } else if (os === "mobile") {
      label.textContent = "Get it for your computer";
      if (fine) fine.textContent = "Phone and tablet editions are coming. Download on Windows, macOS or Linux today.";
    }
  }

  function apply(release) {
    var version = String(release.tag_name || release.name || "").replace(/^v/, "");
    document.querySelectorAll("[data-version]").forEach(function (e) { e.textContent = version; });
    var meta = document.querySelector("[data-release-meta]");
    if (meta && release.published_at) {
      var d = new Date(release.published_at);
      meta.textContent = "Released " + d.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) + ". Free for Windows, macOS and Linux.";
    }
    var groups = classify(release.assets || []);
    var os = detectOs();
    ["windows", "mac", "linux"].forEach(function (p) { renderPlatform(p, groups[p], os); });
    setHero(os, groups[os] && groups[os][0], version);
  }

  var CACHE = "eh-release:" + repo;
  function load() {
    try {
      var cached = JSON.parse(sessionStorage.getItem(CACHE) || "null");
      if (cached && Date.now() - cached.t < 10 * 60 * 1000) return Promise.resolve(cached.r);
    } catch (e) { /* storage blocked */ }
    return fetch("https://api.github.com/repos/" + repo + "/releases/latest", { headers: { Accept: "application/vnd.github+json" } })
      .then(function (res) {
        if (res.status === 404) return null;
        if (!res.ok) throw new Error("GitHub answered " + res.status);
        return res.json();
      })
      .then(function (r) {
        try { if (r) sessionStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), r: r })); } catch (e) { /* ignore */ }
        return r;
      });
  }

  if (!repo) { renderPending("Downloads are coming soon."); return; }
  load()
    .then(function (release) {
      if (release) apply(release);
      else renderPending("The first build is on its way. Check back soon.");
    })
    .catch(function () {
      renderPending("Couldn't load the latest build here. Use the releases page below.");
    });
})();

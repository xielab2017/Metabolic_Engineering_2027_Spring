(function () {
  var ZH_REGIONS = { CN: 1, HK: 1, MO: 1, TW: 1 };
  var root = document.documentElement;

  function browserLang() {
    var list = navigator.languages || [navigator.language || ""];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i]).toLowerCase().indexOf("zh") === 0) return "zh";
    }
    return "en";
  }

  function sync() {
    var lang = root.dataset.lang === "zh" ? "zh" : "en";
    root.lang = lang === "zh" ? "zh-Hans" : "en";
    document.title = lang === "zh"
      ? "代谢工程 · 2027 春 · 深圳理工大学"
      : "Metabolic Engineering · Spring 2027 · SUAT";
    var buttons = document.querySelectorAll("[data-set-lang]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-set-lang") === lang ? "true" : "false");
    }
  }

  function choose(lang, source, remember) {
    root.dataset.lang = lang;
    root.dataset.langSource = source;
    if (remember) {
      try { localStorage.setItem("me2027-lang", lang); } catch (e) {}
    }
    sync();
  }

  function detectCountry() {
    if (window.__meCountry && typeof window.__meCountry.then === "function") return window.__meCountry;
    return Promise.resolve("");
  }

  var buttons = document.querySelectorAll("[data-set-lang]");
  for (var i = 0; i < buttons.length; i++) {
    buttons[i].addEventListener("click", function (event) {
      choose(event.currentTarget.getAttribute("data-set-lang"), "manual", true);
    });
  }

  if (root.dataset.lang === "zh" || root.dataset.lang === "en") {
    sync();
    return;
  }

  detectCountry().then(function (code) {
    if (ZH_REGIONS[code]) choose("zh", "ip", false);
    else if (code) choose("en", "ip", false);
    else choose(browserLang(), "browser", false);
  });
})();

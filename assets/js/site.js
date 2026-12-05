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

  function countryFrom(url, pick) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 3500);
    return fetch(url, { signal: controller.signal, cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
      })
      .then(function (data) {
        var code = String(pick(data) || "").trim().toUpperCase();
        if (!/^[A-Z]{2}$/.test(code)) throw new Error("code");
        return code;
      })
      .finally(function () { clearTimeout(timer); });
  }

  function detectCountry() {
    var jobs = [
      countryFrom("https://api.country.is/", function (data) { return data.country; }),
      countryFrom("https://get.geojs.io/v1/ip/country.json", function (data) { return data.country; }),
      countryFrom("https://ipwho.is/", function (data) { return data.country_code; })
    ];
    return Promise.any(jobs).catch(function () { return ""; });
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

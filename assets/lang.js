/* Language menu. Each language has its own address: English at the root,
   the others in fr/, ar/, ja/ and ko/ (made by tools/build.js).
   A language chosen in the menu is remembered for the next visit. */
(function () {
  var LANGS = ["en", "fr", "ar", "ja", "ko"];
  var here = document.documentElement.lang;
  function address(l) {
    var file = location.pathname.split("/").pop();
    if (file === "index.html") file = "";
    return (here === "en" ? "./" : "../") + (l === "en" ? "" : l + "/") + file + location.hash;
  }
  function remember(l) { try { localStorage.setItem("lang", l); } catch (e) {} }

  var asked = null, saved = null;
  try { asked = new URLSearchParams(location.search).get("lang"); } catch (e) {}
  try { saved = localStorage.getItem("lang"); } catch (e) {}
  if (LANGS.indexOf(asked) > -1) {
    remember(asked);
    if (asked !== here) { location.replace(address(asked)); return; }
  } else if (here === "en" && saved !== "en" && LANGS.indexOf(saved) > -1 &&
             document.referrer.indexOf(location.origin + "/") !== 0) {
    location.replace(address(saved)); return;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var menu = document.querySelector(".lang-switch select");
    if (menu) menu.addEventListener("change", function () {
      remember(menu.value);
      if (window.umami && typeof window.umami.track === "function") {
        window.umami.track("language-change", { language: menu.value });
      }
      location.href = address(menu.value);
    });
    document.querySelectorAll(".footer-langs a").forEach(function (a) {
      a.addEventListener("click", function () { remember(a.lang); });
    });
  });
  window.addEventListener("pageshow", function () {
    var menu = document.querySelector(".lang-switch select");
    if (menu) menu.value = here;
  });
})();

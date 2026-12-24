// Colors for the canvases, light or dark to match the site.
//
// Every color the page shares with the canvases is a CSS variable in index.html;
// THEME.c holds their current values. Data colors (map scales, groups) are the
// same in both modes and live next to their data.
"use strict";

var THEME = (function () {
  var NAMES = ["text", "muted", "un", "scen", "men", "women", "surface", "grid", "band", "marker", "outline", "ocean", "coast",
    "edge", "nodata", "select", "hover", "ghost"];
  // Seven colors that stay apart for every pair, color-blind readers included
  // (checked with simulated red- and green-blindness). No green, on purpose.
  var CATS = { blue: "#1e5d99", copper: "#bc6838", brass: "#f2bd61", plum: "#a667a4", sky: "#93cefc", stone: "#a19f9b", umber: "#6f5546" };
  var FONT = "Geist, system-ui, -apple-system, sans-serif";
  var c = {}, listeners = [];

  /** The site's page around the embed, or null in a tab of its own. */
  function site() {
    try { return window.parent !== window ? window.parent.document.documentElement : null; } catch (e) { return null; }
  }
  function isDark() {
    var root = site(), saved = null;
    if (root && /(^|\s)(dark|light)(\s|$)/.test(root.className)) return root.classList.contains("dark");
    try { saved = localStorage.getItem("theme"); } catch (e) { /* storage blocked */ }
    if (saved === "dark" || saved === "light") return saved === "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function apply() {
    var mode = isDark() ? "dark" : "light", root = document.documentElement;
    if (root.getAttribute("data-theme") === mode && c.text) return;
    root.setAttribute("data-theme", mode);
    var css = getComputedStyle(root);
    NAMES.forEach(function (n) { c[n] = css.getPropertyValue("--" + n).trim(); });
    listeners.forEach(function (fn) { fn(); });
  }

  if (typeof document !== "undefined") { // the tests load this file without a page
    apply();
    if (site()) new MutationObserver(apply).observe(site(), { attributes: true, attributeFilter: ["class"] });
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", apply);
    window.addEventListener("storage", apply);
  }

  return { c: c, CATS: CATS, FONT: FONT, onChange: function (fn) { listeners.push(fn); } };
})();

// Kit example tool logic. Pattern: read inputs, validate, compute, render, then count one use.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var form = $("dc-form");
  if (!form) return;

  function parse(v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
    var d = new Date(v + "T00:00:00Z");
    return isNaN(d) ? null : d;
  }
  function fmt(n) { return n.toLocaleString("en-US"); }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var a = parse($("dc-start").value), b = parse($("dc-end").value), err = $("dc-error");
    if (!a || !b) { err.textContent = "Pick both dates."; err.hidden = false; return; }
    if (b <= a) { err.textContent = "The end date must be after the start date."; err.hidden = false; return; }
    err.hidden = true;
    var cal = Math.round((b - a) / 86400000), wd = 0;
    for (var i = 1; i <= cal; i++) {
      var day = new Date(a.getTime() + i * 86400000).getUTCDay();
      if (day !== 0 && day !== 6) wd++;
    }
    $("dc-weekdays").textContent = fmt(wd);
    $("dc-cal").textContent = fmt(cal);
    $("dc-wd").textContent = fmt(wd);
    $("dc-we").textContent = fmt(cal - wd);
    $("dc-range").textContent = $("dc-start").value + " to " + $("dc-end").value;
    $("dc-empty").hidden = true;
    $("dc-result").hidden = false;
    // one completed main action = one use
    if (window.LamportKit) window.LamportKit.countUse();
  });
})();

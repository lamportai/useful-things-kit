/* LamportAI Useful Things kit v1: use-counter client.
 *
 * Counts one "use" = one completed run of a tool's main action.
 * Sends exactly three fields: slug, day (UTC, YYYY-MM-DD) and returning (true or false).
 * Never sends: IP-derived data (the client has none), cookies (credentials: "omit"),
 * anything the visitor typed, the page URL, the referrer, a user ID or a fingerprint.
 *
 * Config, read from the page:
 *   <meta name="lk-slug" content="my-tool">            required, [a-z0-9-]{2,64}
 *   <meta name="lk-counter" content="https://...">      the Worker endpoint; empty or missing = do nothing
 *   <meta name="lk-hosts" content="lamportai.com">       hosts allowed to count; previews (localhost, pages.dev) never count
 *
 * Internal runs: open any tool once with ?internal=1 and this browser is marked internal in
 * localStorage ("lk_internal" = "1") and never counts again on this origin. ?internal=0 clears it.
 *
 * Use from a tool:   window.LamportKit.countUse();   // call after the main action finishes
 */
(function () {
  "use strict";
  var SLUG_RE = /^[a-z0-9-]{2,64}$/;
  var MIN_GAP_MS = 1500; // one use per click, not per double click

  function meta(name) {
    var el = document.querySelector('meta[name="' + name + '"]');
    return el ? (el.getAttribute("content") || "").trim() : "";
  }
  function store() {
    try { var s = window.localStorage; s.getItem("lk_probe"); return s; } catch (e) { return null; }
  }
  function today() { return new Date().toISOString().slice(0, 10); }

  var ls = store();
  var params;
  try { params = new URLSearchParams(window.location.search); } catch (e) { params = null; }
  var internalParam = params ? params.get("internal") : null;
  if (ls && internalParam === "1") { try { ls.setItem("lk_internal", "1"); } catch (e) {} }
  if (ls && internalParam === "0") { try { ls.removeItem("lk_internal"); } catch (e) {} }

  function isInternal() {
    if (internalParam === "1") return true;
    return !!(ls && ls.getItem("lk_internal") === "1");
  }

  var lastSent = 0;
  var sentCount = 0;

  function countUse() {
    var slug = meta("lk-slug");
    var endpoint = meta("lk-counter");
    if (!SLUG_RE.test(slug)) return { sent: false, reason: "bad-slug" };
    if (isInternal()) return { sent: false, reason: "internal" };
    var hosts = meta("lk-hosts").split(/\s+/).filter(Boolean);
    var host = (window.location && window.location.hostname) || "";
    if (hosts.indexOf(host) === -1) return { sent: false, reason: "other-host" };
    if (!/^https:\/\/[^\s"'<>]+$/.test(endpoint)) return { sent: false, reason: "no-endpoint" };
    var now = Date.now();
    if (now - lastSent < MIN_GAP_MS) return { sent: false, reason: "too-soon" };
    if (sentCount >= 50) return { sent: false, reason: "page-cap" };
    lastSent = now;
    sentCount += 1;

    var day = today();
    var key = "lk_first_" + slug;
    var first = ls ? ls.getItem(key) : null;
    var returning = !!(first && first !== day);
    if (ls && !first) { try { ls.setItem(key, day); } catch (e) {} }

    var body = JSON.stringify({ slug: slug, day: day, returning: returning });
    // fetch with credentials "omit" sends no cookies. referrerPolicy "strict-origin" sends only the
    // origin (never the path or query), so the no-cors POST carries a real Origin header for the
    // counter to check (no-referrer would make it Origin: null). text/plain keeps it a
    // CORS simple request (no preflight). sendBeacon is not used because it always sends cookies.
    try {
      if (window.fetch) {
        window.fetch(endpoint, { method: "POST", body: body, credentials: "omit", keepalive: true, mode: "no-cors", cache: "no-store", referrerPolicy: "strict-origin", headers: { "Content-Type": "text/plain;charset=UTF-8" } }).catch(function () {});
        return { sent: true, returning: returning };
      }
    } catch (e) {}
    return { sent: false, reason: "no-transport" };
  }

  window.LamportKit = window.LamportKit || {};
  window.LamportKit.countUse = countUse;
  window.LamportKit.isInternal = isInternal;
})();

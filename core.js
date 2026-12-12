// Pure logic, shared by the app (window.CftCore) and by test.js in node.
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.CftCore = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function computeCft(width, thickness, length, lengthUnit, piecesPerBundle, bundles) {
    var divisor = lengthUnit === "in" ? 1728 : 144;
    return (width * thickness * length * (piecesPerBundle || 1) * (bundles || 1)) / divisor;
  }

  function fmt(n) {
    return isFinite(n) ? Number(n).toFixed(2) : "0.00";
  }

  // "M/s  Ramesh Timber." -> "m s ramesh timber"; keeps Hindi letters as they are
  function normalizeName(s) {
    return String(s == null ? "" : s)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function score(q, n) {
    if (!q || !n) return 0;
    if (q === n) return 1;
    // only trust "one contains the other" for names long enough to be meant
    if (Math.min(q.length, n.length) >= 4 && (q.indexOf(n) >= 0 || n.indexOf(q) >= 0)) return 0.9;
    var qt = q.split(" ");
    var nt = n.split(" ");
    var hits = nt.filter(function (t) { return t.length > 2 && qt.indexOf(t) >= 0; }).length;
    return hits ? hits / Math.max(qt.length, nt.length) : 0;
  }

  // Spoken (or typed) text -> a saved client's name, or null when unsure.
  // clients: [{ name: "Ramesh Timber", aliases: ["रमेश टिम्बर"] }]
  function matchParty(spoken, clients) {
    var q = normalizeName(spoken);
    if (!q) return null;
    var best = null;
    var bestScore = 0;
    (clients || []).forEach(function (c) {
      [c.name].concat(c.aliases || []).forEach(function (n) {
        var s = score(q, normalizeName(n));
        if (s > bestScore) { bestScore = s; best = c.name; }
      });
    });
    return bestScore >= 0.5 ? best : null;
  }

  var HEADERS = ["Date", "Party", "Sr", "Width (in)", "Thickness (in)", "Length",
    "Length unit", "Pcs/Bundle", "Bundles", "Total pcs", "CFT", "Note"];

  function csvCell(v) {
    var s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // Excel would read these as a formula
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  // calcs: [{ date: "12/12/2026", party: "Ramesh Timber", entries: [...] }]
  function buildCsv(calcs, businessName) {
    var lines = [];
    if (businessName) lines.push(csvCell(businessName));
    lines.push(HEADERS.join(","));
    (calcs || []).forEach(function (c) {
      var totPcs = 0;
      var totCft = 0;
      (c.entries || []).forEach(function (e, i) {
        var pcs = (e.piecesPerBundle || 1) * (e.bundles || 1);
        totPcs += pcs;
        totCft += e.cft || 0;
        lines.push([c.date, c.party, i + 1, e.width, e.thickness, e.length,
          e.lengthUnit === "in" ? "in" : "ft", e.piecesPerBundle, e.bundles, pcs,
          fmt(e.cft), e.note || ""].map(csvCell).join(","));
      });
      lines.push(["", "TOTAL", "", "", "", "", "", "", "", totPcs, fmt(totCft), ""].join(","));
      lines.push("");
    });
    return "﻿" + lines.join("\r\n");
  }

  // One name per line -> client objects, keeping the voice aliases already learnt
  function parseClientList(text, existing) {
    var byName = {};
    (existing || []).forEach(function (c) { byName[normalizeName(c.name)] = c; });
    var seen = {};
    var out = [];
    String(text || "").split("\n").forEach(function (line) {
      var name = line.trim();
      var key = normalizeName(name);
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push({ name: name, aliases: (byName[key] && byName[key].aliases) || [] });
    });
    return out;
  }

  return {
    computeCft: computeCft,
    fmt: fmt,
    normalizeName: normalizeName,
    matchParty: matchParty,
    buildCsv: buildCsv,
    parseClientList: parseClientList,
    HEADERS: HEADERS,
  };
});

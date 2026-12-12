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

  // Type "a" -> only parties starting with "a"; if none do, fall back to
  // names containing it so a search can never come back empty-handed.
  function filterClients(query, clients) {
    var q = normalizeName(query);
    var names = (clients || []).map(function (c) { return c.name; });
    if (!q) return names;
    var starts = names.filter(function (n) { return normalizeName(n).indexOf(q) === 0; });
    if (starts.length) return starts;
    return names.filter(function (n) { return normalizeName(n).indexOf(q) >= 0; });
  }

  // Entries in the order their party first appeared, so one list can hold
  // several parties and each still reads as its own block.
  function groupByParty(entries) {
    var order = [];
    var byParty = {};
    (entries || []).forEach(function (e) {
      var name = (e.party || "").trim();
      var key = normalizeName(name) || "~none";
      if (!byParty[key]) {
        byParty[key] = { party: name, entries: [], cft: 0, pcs: 0, bundles: 0 };
        order.push(key);
      }
      var g = byParty[key];
      g.entries.push(e);
      g.cft += e.cft || 0;
      g.pcs += (e.piecesPerBundle || 1) * (e.bundles || 1);
      g.bundles += e.bundles || 1;
    });
    return order.map(function (k) { return byParty[k]; });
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
        lines.push([c.date, e.party || c.party || "", i + 1, e.width, e.thickness, e.length,
          e.lengthUnit === "in" ? "in" : "ft", e.piecesPerBundle, e.bundles, pcs,
          fmt(e.cft), e.note || ""].map(csvCell).join(","));
      });
      lines.push(["", "TOTAL", "", "", "", "", "", "", "", totPcs, fmt(totCft), ""].join(","));
      lines.push("");
    });
    return "﻿" + lines.join("\r\n");
  }

  // One name per line -> client objects, keeping the voice aliases already learnt
  function parseClientList(text) {
    var seen = {};
    var out = [];
    String(text || "").split("\n").forEach(function (line) {
      var name = line.trim();
      var key = normalizeName(name);
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push({ name: name });
    });
    return out;
  }

  // Phone B keeps every name it already has, in its own spelling, and only
  // gains the ones it was missing. "Ramesh  Timber" and "ramesh timber" are
  // the same party, so a shared list can be merged again and again safely.
  function mergeClients(existing, text) {
    var out = (existing || []).slice();
    var seen = {};
    out.forEach(function (c) { seen[normalizeName(c.name)] = true; });
    var added = [];
    var total = 0;
    String(text == null ? "" : text).split("\n").forEach(function (line) {
      var name = line.trim();
      var key = normalizeName(name);
      if (!key) return;
      total++;
      if (seen[key]) return;
      seen[key] = true;
      out.push({ name: name });
      added.push(name);
    });
    return { clients: out, added: added, total: total };
  }

  return {
    computeCft: computeCft,
    fmt: fmt,
    normalizeName: normalizeName,
    filterClients: filterClients,
    groupByParty: groupByParty,
    buildCsv: buildCsv,
    parseClientList: parseClientList,
    mergeClients: mergeClients,
    HEADERS: HEADERS,
  };
});

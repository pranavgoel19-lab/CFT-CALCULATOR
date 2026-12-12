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

  var HEADERS = ["Date", "Mill", "Party", "Sr", "Width (in)", "Thickness (in)", "Length",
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
        lines.push([c.date, e.mill || c.mill || "", e.party || c.party || "", i + 1, e.width, e.thickness, e.length,
          e.lengthUnit === "in" ? "in" : "ft", e.piecesPerBundle, e.bundles, pcs,
          fmt(e.cft), e.note || ""].map(csvCell).join(","));
      });
      lines.push(["", "", "TOTAL", "", "", "", "", "", "", "", totPcs, fmt(totCft), ""].join(","));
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

  // ---- master sheet ----
  // Identical work merges into one line: same mill, same party, same size.
  // Across munshis, because it is the same stack of wood however many people
  // measured it — never across mills, or the mill column would stop meaning
  // anything. Pcs/Bundle is dropped on a merged line (two entries can reach
  // the same pieces by different splits); total pieces and bundles are summed.
  function clubEntries(entries) {
    var order = [];
    var rows = {};
    (entries || []).forEach(function (e) {
      var mill = (e.mill || "").toString().trim();
      var party = (e.party || "").trim();
      var unit = e.lengthUnit === "in" ? "in" : "ft";
      var key = [normalizeName(mill), normalizeName(party), e.width, e.thickness, e.length, unit].join("|");
      if (!rows[key]) {
        rows[key] = {
          mill: mill, party: party, width: e.width, thickness: e.thickness,
          length: e.length, lengthUnit: unit,
          pcs: 0, bundles: 0, cft: 0, count: 0, munshis: [],
        };
        order.push(key);
      }
      var r = rows[key];
      r.pcs += (e.piecesPerBundle || 1) * (e.bundles || 1);
      r.bundles += e.bundles || 1;
      r.cft += e.cft || 0;
      r.count += 1;
      var who = (e.munshi || "").trim();
      if (who && r.munshis.indexOf(who) < 0) r.munshis.push(who);
    });
    return order.map(function (k) { return rows[k]; });
  }

  // Party by party, A to Z, each with its own total; mills stay as a column.
  function masterByParty(entries) {
    var groups = {};
    var names = [];
    clubEntries(entries).forEach(function (r) {
      var key = normalizeName(r.party) || "~none";
      if (!groups[key]) {
        groups[key] = { party: r.party, rows: [], cft: 0, pcs: 0, bundles: 0 };
        names.push(key);
      }
      var g = groups[key];
      g.rows.push(r);
      g.cft += r.cft;
      g.pcs += r.pcs;
      g.bundles += r.bundles;
    });
    names.sort(function (a, b) {
      if (a === "~none") return 1;        // unnamed work sits at the bottom
      if (b === "~none") return -1;
      return a < b ? -1 : a > b ? 1 : 0;
    });
    return names.map(function (k) {
      var g = groups[k];
      g.rows.sort(function (x, y) {
        if (x.mill !== y.mill) return x.mill < y.mill ? -1 : 1;
        return (y.cft || 0) - (x.cft || 0);
      });
      return g;
    });
  }

  var MASTER_HEADERS = ["Date", "Mill", "Party", "Width (in)", "Thickness (in)", "Length",
    "Length unit", "Total pcs", "Bundles", "CFT", "Entries merged", "Entered by"];

  function buildMasterCsv(entries, dateLabel, title) {
    var lines = [];
    if (title) lines.push(csvCell(title));
    lines.push(MASTER_HEADERS.join(","));
    var dayCft = 0;
    var dayPcs = 0;
    masterByParty(entries).forEach(function (g) {
      g.rows.forEach(function (r) {
        lines.push([dateLabel, r.mill, r.party, r.width, r.thickness, r.length, r.lengthUnit,
          r.pcs, r.bundles, fmt(r.cft), r.count, r.munshis.join(" / ")].map(csvCell).join(","));
      });
      lines.push(["", "", csvCell((g.party || "No party").toUpperCase() + " TOTAL"), "", "", "", "",
        g.pcs, g.bundles, fmt(g.cft), "", ""].join(","));
      lines.push("");
      dayCft += g.cft;
      dayPcs += g.pcs;
    });
    lines.push(["", "", "DAY TOTAL", "", "", "", "", dayPcs, "", fmt(dayCft), "", ""].join(","));
    return "\uFEFF" + lines.join("\r\n");
  }

  return {
    computeCft: computeCft,
    fmt: fmt,
    normalizeName: normalizeName,
    filterClients: filterClients,
    groupByParty: groupByParty,
    clubEntries: clubEntries,
    masterByParty: masterByParty,
    buildMasterCsv: buildMasterCsv,
    MASTER_HEADERS: MASTER_HEADERS,
    buildCsv: buildCsv,
    parseClientList: parseClientList,
    HEADERS: HEADERS,
  };
});

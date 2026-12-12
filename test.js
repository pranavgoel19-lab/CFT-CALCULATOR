// node test.js
var assert = require("assert");
var C = require("./core.js");

// ---- CFT maths ----
assert.strictEqual(C.fmt(C.computeCft(6, 2, 10, "ft", 1, 1)), "0.83");   // 6x2x10ft / 144
assert.strictEqual(C.fmt(C.computeCft(6, 2, 120, "in", 1, 1)), "0.83");  // same log in inches
assert.strictEqual(C.fmt(C.computeCft(6, 2, 10, "ft", 5, 2)), "8.33");   // 10 pieces
assert.strictEqual(C.fmt(C.computeCft(6, 2, 10, "ft", 0, 0)), "0.83");   // blank pcs/bundles = 1

// ---- party search ----
var clients = [
  { name: "Ramesh Timber" },
  { name: "Rama Saw Mill" },
  { name: "Bela Bhai Jalau" },
  { name: "Gupta Traders" },
];
assert.strictEqual(C.filterClients("", clients).length, 4);                       // tap = whole list
assert.deepStrictEqual(C.filterClients("ram", clients), ["Ramesh Timber", "Rama Saw Mill"]);
assert.deepStrictEqual(C.filterClients("R", clients), ["Ramesh Timber", "Rama Saw Mill"]);
assert.deepStrictEqual(C.filterClients("bela", clients), ["Bela Bhai Jalau"]);
assert.deepStrictEqual(C.filterClients("traders", clients), ["Gupta Traders"]);   // no prefix hit, falls back
assert.deepStrictEqual(C.filterClients("zzz", clients), []);

// ---- grouping one list by party ----
var mixed = [
  { party: "Ramesh Timber", cft: 2, piecesPerBundle: 5, bundles: 1 },
  { party: "Gupta Traders", cft: 3, piecesPerBundle: 2, bundles: 2 },
  { party: "ramesh  timber", cft: 1, piecesPerBundle: 1, bundles: 1 },   // same party, typed loosely
  { party: "", cft: 4, piecesPerBundle: 1, bundles: 1 },
];
var groups = C.groupByParty(mixed);
assert.strictEqual(groups.length, 3);
assert.strictEqual(groups[0].party, "Ramesh Timber");       // order of first appearance
assert.strictEqual(groups[0].entries.length, 2);
assert.strictEqual(C.fmt(groups[0].cft), "3.00");
assert.strictEqual(groups[0].pcs, 6);
assert.strictEqual(groups[1].party, "Gupta Traders");
assert.strictEqual(groups[2].party, "");                    // unnamed bundles still counted
assert.strictEqual(C.fmt(groups[2].cft), "4.00");

// ---- client list ----
var parsed = C.parseClientList(" Ramesh Timber \n\nGupta Traders\nramesh timber\n");
assert.strictEqual(parsed.length, 2);                       // blank + duplicate dropped
assert.strictEqual(parsed[0].name, "Ramesh Timber");

// ---- merging a shared list ----
var mine = [{ name: "Ramesh Timber" }, { name: "Gupta Traders" }];
var sent = "Ramesh  Timber\ngupta traders\nAjay Wood Works\n\n";
var merged = C.mergeClients(mine, sent);
assert.deepStrictEqual(merged.added, ["Ajay Wood Works"]);        // only the one that is new
assert.strictEqual(merged.total, 3);
assert.deepStrictEqual(merged.clients.map(function (c) { return c.name; }),
  ["Ramesh Timber", "Gupta Traders", "Ajay Wood Works"]);          // my own spelling is kept
assert.deepStrictEqual(C.mergeClients(merged.clients, sent).added, []);   // sending it twice adds nothing
assert.deepStrictEqual(C.mergeClients([], "A\nB").added, ["A", "B"]);     // a fresh phone takes the lot
assert.deepStrictEqual(C.mergeClients(mine, "").added, []);

// ---- CSV ----
var csv = C.buildCsv([{
  date: "12/12/2026",
  party: "",
  entries: [
    { party: 'Ramesh "Bhai", Timber', width: 6, thickness: 2, length: 10, lengthUnit: "ft", piecesPerBundle: 5, bundles: 2, cft: 8.3333, note: "Teak\nLot 3" },
    { party: "Gupta Traders", width: 4, thickness: 2, length: 8, lengthUnit: "ft", piecesPerBundle: 1, bundles: 1, cft: 0.4444, note: "" },
  ],
}], "Goel Timber");
var lines = csv.split("\r\n");
assert.ok(csv.charCodeAt(0) === 0xFEFF, "BOM so Excel reads Hindi correctly");
assert.strictEqual(lines[1], C.HEADERS.join(","));
assert.ok(lines[2].indexOf('"Ramesh ""Bhai"", Timber"') >= 0, "quotes and commas escaped");
assert.ok(csv.indexOf('"Teak\nLot 3"') >= 0, "newline in a note stays inside one cell");
var totalLine = lines.filter(function (l) { return l.indexOf(",TOTAL,") === 0; })[0];
assert.ok(totalLine, "a TOTAL row per calculation");
assert.ok(totalLine.indexOf(",11,8.78,") >= 0, "total pcs and CFT: " + totalLine);
assert.ok(C.buildCsv([{ date: "1/1/2026", party: "-Risky",
  entries: [{ party: "-Risky", width: 1, thickness: 1, length: 1, lengthUnit: "ft", piecesPerBundle: 1, bundles: 1, cft: 0.007 }] }]).indexOf("'-Risky") >= 0,
  "a name starting with - is not left as an Excel formula");

console.log("all tests passed");

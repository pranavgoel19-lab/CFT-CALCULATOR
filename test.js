// node test.js
var assert = require("assert");
var C = require("./core.js");

// ---- CFT maths ----
assert.strictEqual(C.fmt(C.computeCft(6, 2, 10, "ft", 1, 1)), "0.83");   // 6x2x10ft / 144
assert.strictEqual(C.fmt(C.computeCft(6, 2, 120, "in", 1, 1)), "0.83");  // same log in inches
assert.strictEqual(C.fmt(C.computeCft(6, 2, 10, "ft", 5, 2)), "8.33");   // 10 pieces
assert.strictEqual(C.fmt(C.computeCft(6, 2, 10, "ft", 0, 0)), "0.83");   // blank pcs/bundles = 1

// ---- party matching ----
var clients = [
  { name: "Ramesh Timber", aliases: [] },
  { name: "Omkar Saw Mill", aliases: ["ओमकार"] },
  { name: "Bela Bhai Jalau", aliases: [] },
];
assert.strictEqual(C.matchParty("ramesh timber", clients), "Ramesh Timber");
assert.strictEqual(C.matchParty("M/s. Ramesh  Timber", clients), "Ramesh Timber");
assert.strictEqual(C.matchParty("party ka naam bela bhai jalau hai", clients), "Bela Bhai Jalau");
assert.strictEqual(C.matchParty("ओमकार", clients), "Omkar Saw Mill");        // learnt alias
assert.strictEqual(C.matchParty("omkar", clients), "Omkar Saw Mill");
assert.strictEqual(C.matchParty("gupta traders", clients), null);            // not ours
assert.strictEqual(C.matchParty("", clients), null);
assert.strictEqual(C.matchParty("om", [{ name: "Omkar Saw Mill" }]), null);   // too short to trust

// ---- client list ----
var parsed = C.parseClientList(" Ramesh Timber \n\nOmkar Saw Mill\nramesh timber\n", clients);
assert.strictEqual(parsed.length, 2);                       // blank + duplicate dropped
assert.deepStrictEqual(parsed[1].aliases, ["ओमकार"]);        // alias survives a re-save

// ---- CSV ----
var csv = C.buildCsv([{
  date: "12/12/2026",
  party: 'Ramesh "Bhai", Timber',
  entries: [
    { width: 6, thickness: 2, length: 10, lengthUnit: "ft", piecesPerBundle: 5, bundles: 2, cft: 8.3333, note: "Teak\nLot 3" },
    { width: 4, thickness: 2, length: 8, lengthUnit: "ft", piecesPerBundle: 1, bundles: 1, cft: 0.4444, note: "" },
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
  entries: [{ width: 1, thickness: 1, length: 1, lengthUnit: "ft", piecesPerBundle: 1, bundles: 1, cft: 0.007 }] }]).indexOf("'-Risky") >= 0,
  "a name starting with - is not left as an Excel formula");

console.log("all tests passed");

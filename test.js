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

// ---- CSV ----
var csv = C.buildCsv([{
  date: "12/12/2026",
  party: "",
  entries: [
    { party: 'Ramesh "Bhai", Timber', mill: "7", width: 6, thickness: 2, length: 10, lengthUnit: "ft", piecesPerBundle: 5, bundles: 2, cft: 8.3333, note: "Teak\nLot 3" },
    { party: "Gupta Traders", mill: "7", width: 4, thickness: 2, length: 8, lengthUnit: "ft", piecesPerBundle: 1, bundles: 1, cft: 0.4444, note: "" },
  ],
}], "Mill 7");
var lines = csv.split("\r\n");
assert.ok(csv.charCodeAt(0) === 0xFEFF, "BOM so Excel reads Hindi correctly");
assert.strictEqual(lines[1], C.HEADERS.join(","));
assert.ok(lines[2].indexOf('"Ramesh ""Bhai"", Timber"') >= 0, "quotes and commas escaped");
assert.ok(lines[2].indexOf("12/12/2026,7,") === 0, "mill has its own column: " + lines[2]);
assert.ok(csv.indexOf('"Teak\nLot 3"') >= 0, "newline in a note stays inside one cell");
var totalLine = lines.filter(function (l) { return l.indexOf(",,TOTAL,") === 0; })[0];
assert.ok(totalLine, "a TOTAL row per calculation");
assert.ok(totalLine.indexOf(",11,8.78,") >= 0, "total pcs and CFT: " + totalLine);
assert.ok(C.buildCsv([{ date: "1/1/2026", party: "-Risky",
  entries: [{ party: "-Risky", width: 1, thickness: 1, length: 1, lengthUnit: "ft", piecesPerBundle: 1, bundles: 1, cft: 0.007 }] }]).indexOf("'-Risky") >= 0,
  "a name starting with - is not left as an Excel formula");

console.log("all tests passed");

// ---- master sheet: several munshis, several mills, one day ----
var day = [
  // two munshis measured the same stack of 6x2x10 for Pranav Bhai at mill 7
  { mill: "7", munshi: "Ramu", party: "Pranav Bhai", width: 6, thickness: 2, length: 10, lengthUnit: "ft", piecesPerBundle: 5, bundles: 2, cft: 8.3333 },
  { mill: "7", munshi: "Suresh", party: "Pranav Bhai", width: 6, thickness: 2, length: 10, lengthUnit: "ft", piecesPerBundle: 10, bundles: 2, cft: 16.6667 },
  // same party and size but a different mill — must stay a separate line
  { mill: "3", munshi: "Kallu", party: "Pranav Bhai", width: 6, thickness: 2, length: 10, lengthUnit: "ft", piecesPerBundle: 5, bundles: 1, cft: 4.1667 },
  // a different size for the same party
  { mill: "7", munshi: "Ramu", party: "Pranav Bhai", width: 4, thickness: 3, length: 12, lengthUnit: "ft", piecesPerBundle: 2, bundles: 3, cft: 6 },
  { mill: "3", munshi: "Kallu", party: "Gupta Traders", width: 6, thickness: 2, length: 8, lengthUnit: "ft", piecesPerBundle: 10, bundles: 1, cft: 6.6667 },
];

var clubbed = C.clubEntries(day);
assert.strictEqual(clubbed.length, 4, "five entries become four lines");
assert.strictEqual(clubbed[0].count, 2, "the two mill-7 entries merged");
assert.deepStrictEqual(clubbed[0].munshis, ["Ramu", "Suresh"], "both names kept on the merged line");
assert.strictEqual(clubbed[0].pcs, 30);
assert.strictEqual(clubbed[0].bundles, 4);
assert.strictEqual(C.fmt(clubbed[0].cft), "25.00");
assert.strictEqual(clubbed[1].mill, "3", "same party and size at another mill stays its own line");
assert.strictEqual(clubbed[1].count, 1);

var master = C.masterByParty(day);
assert.strictEqual(master.length, 2);
assert.strictEqual(master[0].party, "Gupta Traders", "parties A to Z");
assert.strictEqual(master[1].party, "Pranav Bhai");
assert.strictEqual(C.fmt(master[1].cft), "35.17", "party total across mills and munshis");
assert.deepStrictEqual(master[1].rows.map(function (r) { return r.mill; }), ["3", "7", "7"], "mills sorted inside a party");

var mcsv = C.buildMasterCsv(day, "12/12/2026", "Master sheet");
var ml = mcsv.split("\r\n");
assert.strictEqual(ml[1], C.MASTER_HEADERS.join(","));
assert.ok(mcsv.indexOf("Ramu / Suresh") >= 0, "merged line names both munshis");
assert.ok(mcsv.indexOf("PRANAV BHAI TOTAL") >= 0);
assert.ok(mcsv.indexOf("GUPTA TRADERS TOTAL") >= 0);
assert.ok(/DAY TOTAL,,,,,51,,41\.83/.test(mcsv.replace(/\r\n/g, "\n")),
  "day total is every piece and every CFT: " + ml[ml.length - 1]);

// an unnamed entry still counts, and sits last
var withNone = C.masterByParty(day.concat([{ mill: "7", party: "", width: 1, thickness: 1, length: 1, lengthUnit: "ft", piecesPerBundle: 1, bundles: 1, cft: 0.01 }]));
assert.strictEqual(withNone[withNone.length - 1].party, "");

console.log("master sheet tests passed");

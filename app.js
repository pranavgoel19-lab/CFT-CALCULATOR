(function () {
  "use strict";

  var STORAGE_KEY = "cft_entries_v1";
  var BUSINESS_KEY = "cft_business_name_v1";
  var CLIENTS_KEY = "cft_clients_v1";
  var HISTORY_KEY = "cft_history_v1";
  var PARTY_KEY = "cft_party_v1";
  var CURRENT_KEY = "cft_current_id_v1";

  var els = {
    businessName: document.getElementById("businessName"),
    width: document.getElementById("width"),
    thickness: document.getElementById("thickness"),
    length: document.getElementById("length"),
    lengthUnitToggle: document.getElementById("lengthUnitToggle"),
    piecesPerBundle: document.getElementById("piecesPerBundle"),
    bundles: document.getElementById("bundles"),
    note: document.getElementById("note"),
    noteToggle: document.getElementById("noteToggle"),
    noteField: document.getElementById("noteField"),
    livePreview: document.getElementById("livePreview"),
    addBtn: document.getElementById("addBtn"),
    entryTable: document.getElementById("entryTable"),
    entryTableBody: document.getElementById("entryTableBody"),
    emptyState: document.getElementById("emptyState"),
    clearAllBtn: document.getElementById("clearAllBtn"),
    totalValue: document.getElementById("totalValue"),
    totalPcs: document.getElementById("totalPcs"),
    totalBundles: document.getElementById("totalBundles"),
    partyName: document.getElementById("partyName"),
    shareBtn: document.getElementById("shareBtn"),
    renderCanvas: document.getElementById("renderCanvas"),
    partyList: document.getElementById("partyList"),
    micBtn: document.getElementById("micBtn"),
    excelBtn: document.getElementById("excelBtn"),
    clientsBtn: document.getElementById("clientsBtn"),
    clientsSheet: document.getElementById("clientsSheet"),
    clientsText: document.getElementById("clientsText"),
    clientsSave: document.getElementById("clientsSave"),
    historyBtn: document.getElementById("historyBtn"),
    historySheet: document.getElementById("historySheet"),
    historyList: document.getElementById("historyList"),
    exportAllBtn: document.getElementById("exportAllBtn"),
    voiceSheet: document.getElementById("voiceSheet"),
    voiceHeard: document.getElementById("voiceHeard"),
    voiceList: document.getElementById("voiceList"),
  };

  var state = {
    lengthUnit: "ft",
    entries: [],
    clients: [],
    history: [],
    currentId: "",
  };

  // ---------- persistence ----------
  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) state.entries = parsed;
      }
      var biz = localStorage.getItem(BUSINESS_KEY);
      if (biz) els.businessName.value = biz;
      state.clients = readJson(CLIENTS_KEY, []);
      state.history = readJson(HISTORY_KEY, []);
      state.currentId = localStorage.getItem(CURRENT_KEY) || "";
      els.partyName.value = localStorage.getItem(PARTY_KEY) || "";
    } catch (e) {}
  }

  function readJson(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || "null");
      return Array.isArray(v) ? v : fallback;
    } catch (e) { return fallback; }
  }

  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  function saveEntries() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
    } catch (e) {}
  }

  els.businessName.addEventListener("input", function () {
    try {
      localStorage.setItem(BUSINESS_KEY, els.businessName.value);
    } catch (e) {}
  });

  // ---------- calculation ----------
  var computeCft = CftCore.computeCft;
  var fmt = CftCore.fmt;

  // ---------- length unit toggle ----------
  els.lengthUnitToggle.addEventListener("click", function (e) {
    var btn = e.target.closest(".toggle-btn");
    if (!btn) return;
    state.lengthUnit = btn.getAttribute("data-unit");
    Array.prototype.forEach.call(els.lengthUnitToggle.querySelectorAll(".toggle-btn"), function (b) {
      b.classList.toggle("active", b === btn);
    });
    updateLivePreview();
  });

  // ---------- live preview ----------
  function readFormValues() {
    return {
      width: parseFloat(els.width.value),
      thickness: parseFloat(els.thickness.value),
      length: parseFloat(els.length.value),
      lengthUnit: state.lengthUnit,
      piecesPerBundle: parseInt(els.piecesPerBundle.value, 10) || 1,
      bundles: parseInt(els.bundles.value, 10) || 1,
      note: els.note.value.trim(),
    };
  }

  function updateLivePreview() {
    var v = readFormValues();
    if (!v.width || !v.thickness || !v.length) {
      els.livePreview.textContent = "Enter dimensions to see CFT";
      return;
    }
    var cft = computeCft(v.width, v.thickness, v.length, v.lengthUnit, v.piecesPerBundle, v.bundles);
    var totalPieces = v.piecesPerBundle * v.bundles;
    els.livePreview.textContent =
      v.width + '"x' + v.thickness + '"x' + v.length + (v.lengthUnit === "in" ? '"' : "'") +
      "  ×  " + totalPieces + " pcs  =  " + fmt(cft) + " CFT";
  }

  ["width", "thickness", "length", "piecesPerBundle", "bundles"].forEach(function (id) {
    els[id].addEventListener("input", updateLivePreview);
  });

  // ---------- note toggle ----------
  els.noteToggle.addEventListener("click", function () {
    var show = els.noteField.hidden;
    els.noteField.hidden = !show;
    els.noteToggle.textContent = show ? "− Hide note" : "+ Add note";
    if (show) els.note.focus();
  });

  // ---------- add entry ----------
  els.addBtn.addEventListener("click", function () {
    var v = readFormValues();
    if (!v.width || v.width <= 0) return showToast("Enter a valid width");
    if (!v.thickness || v.thickness <= 0) return showToast("Enter a valid thickness");
    if (!v.length || v.length <= 0) return showToast("Enter a valid length");

    var cft = computeCft(v.width, v.thickness, v.length, v.lengthUnit, v.piecesPerBundle, v.bundles);

    state.entries.push({
      id: Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      width: v.width,
      thickness: v.thickness,
      length: v.length,
      lengthUnit: v.lengthUnit,
      piecesPerBundle: v.piecesPerBundle,
      bundles: v.bundles,
      note: v.note,
      cft: cft,
    });

    saveEntries();
    renderEntries();

    // reset form for the next entry — width & thickness carry over since a
    // worker typically measures many logs of the same stock before the
    // dimensions change, only length/pieces/bundles/note vary per log
    els.length.value = "";
    els.piecesPerBundle.value = "";
    els.bundles.value = "";
    els.note.value = "";
    updateLivePreview();
    els.length.focus();
  });

  // ---------- clear all ----------
  els.clearAllBtn.addEventListener("click", function () {
    if (!state.entries.length) return;
    if (!confirm("Clear all entries and start a new calculation?")) return;
    state.entries = [];
    state.currentId = "";
    try { localStorage.removeItem(CURRENT_KEY); } catch (e) {}
    saveEntries();
    renderEntries();
  });

  // ---------- render entries ----------
  function lengthLabel(e) {
    return e.length + (e.lengthUnit === "in" ? '"' : "'");
  }

  function renderEntries() {
    els.entryTableBody.innerHTML = "";
    els.entryTable.style.display = state.entries.length ? "" : "none";
    els.emptyState.style.display = state.entries.length ? "none" : "";

    state.entries.forEach(function (e, idx) {
      var row = document.createElement("tr");
      row.innerHTML =
        "<td>" + (idx + 1) + "</td>" +
        "<td>" + e.width + '"</td>' +
        "<td>" + e.thickness + '"</td>' +
        "<td>" + lengthLabel(e) + "</td>" +
        "<td>" + e.piecesPerBundle + "</td>" +
        "<td>" + e.bundles + "</td>" +
        '<td class="col-cft">' + fmt(e.cft) + "</td>" +
        '<td><button class="entry-delete" data-id="' + e.id + '" aria-label="Delete">×</button></td>';
      els.entryTableBody.appendChild(row);

      if (e.note) {
        var noteRow = document.createElement("tr");
        noteRow.className = "entry-note-row";
        noteRow.innerHTML = '<td colspan="8" class="col-note">' + escapeHtml(e.note) + "</td>";
        els.entryTableBody.appendChild(noteRow);
      }
    });

    updateTotal();
  }

  els.entryTableBody.addEventListener("click", function (e) {
    var btn = e.target.closest(".entry-delete");
    if (!btn) return;
    var id = btn.getAttribute("data-id");
    state.entries = state.entries.filter(function (en) { return en.id !== id; });
    saveEntries();
    renderEntries();
  });

  function updateTotal() {
    var totalCft = state.entries.reduce(function (sum, e) { return sum + e.cft; }, 0);
    var totalPcs = state.entries.reduce(function (sum, e) { return sum + e.piecesPerBundle * e.bundles; }, 0);
    var totalBundles = state.entries.reduce(function (sum, e) { return sum + e.bundles; }, 0);
    els.totalValue.textContent = fmt(totalCft);
    els.totalPcs.textContent = totalPcs;
    els.totalBundles.textContent = totalBundles;
    els.shareBtn.disabled = state.entries.length === 0;
    els.excelBtn.disabled = state.entries.length === 0;
  }

  function escapeHtml(s) {
    var d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML;
  }

  // ---------- toast ----------
  var toastTimer = null;
  function showToast(msg) {
    var t = document.querySelector(".toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "toast";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(function () { t.classList.add("show"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }

  // ---------- WhatsApp share (image) ----------
  els.shareBtn.addEventListener("click", function () {
    if (!state.entries.length) return;
    saveCurrent();
    shareAsImage();
  });

  function shareAsImage() {
    var canvas = buildSummaryCanvas();
    canvas.toBlob(async function (blob) {
      if (!blob) return showToast("Could not generate image");
      var fileName = "CFT-Calculation-" + Date.now() + ".png";
      var file = new File([blob], fileName, { type: "image/png" });

      var total = state.entries.reduce(function (sum, e) { return sum + e.cft; }, 0);
      var shareText = (els.businessName.value.trim() || "CFT Calculation") +
        (els.partyName.value.trim() ? " - " + els.partyName.value.trim() : "") +
        " | Total: " + fmt(total) + " CFT";

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: "CFT Calculation",
            text: shareText,
          });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return; // user cancelled
        }
      }

      // Fallback: download the image, then open WhatsApp with text
      downloadBlob(blob, fileName);
      showToast("Image saved. Opening WhatsApp — attach the saved image.");
      setTimeout(function () {
        window.open("https://wa.me/?text=" + encodeURIComponent(shareText), "_blank");
      }, 600);
    }, "image/png", 0.95);
  }

  function downloadBlob(blob, fileName) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function buildSummaryCanvas() {
    var scale = 2; // crisp on high-dpi screens
    var width = 720;
    var rowHeight = 44;
    var noteRowHeight = 24;
    var noteRows = state.entries.filter(function (e) { return e.note; }).length;
    var headerHeight = 150;
    var partyHeight = els.partyName.value.trim() ? 40 : 0;
    var colHeaderHeight = 34;
    var footerHeight = 130;
    var height = headerHeight + partyHeight + colHeaderHeight +
      state.entries.length * rowHeight + noteRows * noteRowHeight + footerHeight;

    var canvas = els.renderCanvas;
    canvas.width = width * scale;
    canvas.height = height * scale;
    var ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    var wood = "#8B4513";
    var woodDark = "#6b3410";
    var ink = "#2a1e15";
    var muted = "#7a6a5a";
    var border = "#e3d5c4";
    var bg = "#ffffff";
    var stripe = "#faf3ea";

    // background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // header band
    var grad = ctx.createLinearGradient(0, 0, width, headerHeight);
    grad.addColorStop(0, wood);
    grad.addColorStop(1, woodDark);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, headerHeight);

    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "alphabetic";
    ctx.font = "bold 30px Arial";
    var bizName = els.businessName.value.trim() || "Timber CFT Calculation";
    ctx.fillText(bizName, 28, 52);

    ctx.font = "16px Arial";
    ctx.globalAlpha = 0.9;
    var now = new Date();
    var dateStr = now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) +
      "  ·  " + now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    ctx.fillText("CFT Calculation Summary  —  " + dateStr, 28, 80);
    ctx.globalAlpha = 1;

    ctx.font = "bold 15px Arial";
    ctx.fillText(state.entries.length + " entr" + (state.entries.length === 1 ? "y" : "ies") + " listed below", 28, headerHeight - 16);

    var y = headerHeight;

    if (partyHeight) {
      ctx.fillStyle = "#fff8ee";
      ctx.fillRect(0, y, width, partyHeight);
      ctx.fillStyle = woodDark;
      ctx.font = "bold 16px Arial";
      ctx.fillText("Party: " + els.partyName.value.trim(), 28, y + 26);
      y += partyHeight;
    }

    // column layout: # | W | T | L | Pcs | Bdl | CFT — grid edges define 7 columns
    var edges = [16, 60, 195, 330, 460, 550, 620, width - 16];
    var cols = [
      { key: "#", x: edges[0] + 8, align: "left" },
      { key: "W", x: edges[2] - 10, align: "right" },
      { key: "T", x: edges[3] - 10, align: "right" },
      { key: "L", x: edges[4] - 10, align: "right" },
      { key: "PCS", x: edges[5] - 10, align: "right" },
      { key: "BDL", x: edges[6] - 10, align: "right" },
      { key: "CFT", x: edges[7] - 10, align: "right" },
    ];

    var headerTop = y;

    ctx.fillStyle = "#f0e4d6";
    ctx.fillRect(0, y, width, colHeaderHeight);
    ctx.fillStyle = woodDark;
    ctx.font = "bold 13px Arial";
    cols.forEach(function (c) {
      ctx.textAlign = c.align;
      ctx.fillText(c.key, c.x, y + 22);
    });
    ctx.textAlign = "left";
    y += colHeaderHeight;

    var rowSegments = [{ top: headerTop, bottom: y }]; // header row grid segment

    state.entries.forEach(function (e, idx) {
      if (idx % 2 === 0) {
        ctx.fillStyle = stripe;
        ctx.fillRect(0, y, width, rowHeight);
      }

      var midY = y + rowHeight / 2 + 6;
      ctx.fillStyle = ink;
      ctx.font = "13px Arial";
      ctx.textAlign = "left";
      ctx.fillText(String(idx + 1), cols[0].x, midY);

      ctx.font = "bold 16px Arial";
      ctx.textAlign = "right";
      ctx.fillText(e.width + '"', cols[1].x, midY);
      ctx.fillText(e.thickness + '"', cols[2].x, midY);
      ctx.fillText(lengthLabel(e), cols[3].x, midY);

      ctx.font = "15px Arial";
      ctx.fillText(String(e.piecesPerBundle), cols[4].x, midY);
      ctx.fillText(String(e.bundles), cols[5].x, midY);

      ctx.fillStyle = woodDark;
      ctx.font = "bold 17px Arial";
      ctx.fillText(fmt(e.cft), cols[6].x, midY);
      ctx.textAlign = "left";

      rowSegments.push({ top: y, bottom: y + rowHeight });
      y += rowHeight;

      if (e.note) {
        ctx.fillStyle = muted;
        ctx.font = "italic 13px Arial";
        ctx.fillText("Note: " + e.note, edges[0] + 8, y + 16);
        y += noteRowHeight;
      }
    });

    var gridBottom = y;

    // grid lines — vertical dividers only across header/data rows, skipping note rows
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    edges.forEach(function (ex) {
      rowSegments.forEach(function (seg) {
        ctx.beginPath();
        ctx.moveTo(ex + 0.5, seg.top);
        ctx.lineTo(ex + 0.5, seg.bottom);
        ctx.stroke();
      });
    });
    // horizontal rules between every row (including header)
    rowSegments.forEach(function (seg) {
      ctx.beginPath();
      ctx.moveTo(0, seg.bottom + 0.5);
      ctx.lineTo(width, seg.bottom + 0.5);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(0, headerTop + 0.5);
    ctx.lineTo(width, headerTop + 0.5);
    ctx.stroke();
    ctx.strokeStyle = woodDark;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, headerTop + 0.75, width - 1.5, gridBottom - headerTop - 1.5);

    // total band
    var totalCft = state.entries.reduce(function (sum, e) { return sum + e.cft; }, 0);
    var totalPcs = state.entries.reduce(function (sum, e) { return sum + e.piecesPerBundle * e.bundles; }, 0);
    var totalBundles = state.entries.reduce(function (sum, e) { return sum + e.bundles; }, 0);

    ctx.fillStyle = wood;
    ctx.fillRect(0, y, width, footerHeight);

    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.85;
    ctx.font = "bold 14px Arial";
    ctx.fillText("TOTAL PIECES", 28, y + 32);
    ctx.fillText("TOTAL BUNDLES", 28, y + 62);
    ctx.font = "bold 22px Arial";
    ctx.globalAlpha = 1;
    ctx.fillText(String(totalPcs), 190, y + 34);
    ctx.fillText(String(totalBundles), 190, y + 64);

    ctx.font = "bold 20px Arial";
    ctx.globalAlpha = 0.85;
    ctx.textAlign = "right";
    ctx.fillText("TOTAL CFT", width - 28, y + 40);
    ctx.font = "bold 44px Arial";
    ctx.globalAlpha = 1;
    ctx.fillText(fmt(totalCft), width - 28, y + 82);
    ctx.textAlign = "left";

    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.8;
    ctx.font = "12px Arial";
    ctx.fillText("Generated with CFT Calculator", 28, y + footerHeight - 14);
    ctx.globalAlpha = 1;

    return canvas;
  }


  // ---------- party / clients ----------
  els.partyName.addEventListener("input", function () {
    try { localStorage.setItem(PARTY_KEY, els.partyName.value); } catch (e) {}
  });

  function setParty(name) {
    els.partyName.value = name;
    try { localStorage.setItem(PARTY_KEY, name); } catch (e) {}
  }

  function renderPartyList() {
    els.partyList.innerHTML = "";
    state.clients.forEach(function (c) {
      var o = document.createElement("option");
      o.value = c.name;
      els.partyList.appendChild(o);
    });
  }

  function findClient(name) {
    var key = CftCore.normalizeName(name);
    var found = null;
    state.clients.forEach(function (c) {
      if (CftCore.normalizeName(c.name) === key) found = c;
    });
    return found;
  }

  // every party typed on a saved calculation joins the list by itself
  function addClient(name) {
    if (!name || findClient(name)) return;
    state.clients.push({ name: name, aliases: [] });
    writeJson(CLIENTS_KEY, state.clients);
    renderPartyList();
  }

  function addAlias(name, spoken) {
    var c = findClient(name);
    var heard = String(spoken || "").trim();
    if (!c || !heard) return;
    c.aliases = c.aliases || [];
    if (c.aliases.indexOf(heard) < 0) {
      c.aliases.push(heard);
      writeJson(CLIENTS_KEY, state.clients);
    }
  }

  els.clientsBtn.addEventListener("click", function () {
    els.clientsText.value = state.clients.map(function (c) { return c.name; }).join("\n");
    openSheet(els.clientsSheet);
  });

  els.clientsSave.addEventListener("click", function () {
    state.clients = CftCore.parseClientList(els.clientsText.value, state.clients);
    writeJson(CLIENTS_KEY, state.clients);
    renderPartyList();
    closeSheets();
    showToast(state.clients.length + " clients saved");
  });

  // ---------- voice ----------
  // iOS Safari quirks this works around: it returns nothing at all unless
  // interimResults is on, and a lang the phone has no dictation pack for just
  // ends silently — so a Hindi run that hears nothing retries in English once.
  var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) els.micBtn.hidden = true;

  var listening = null;

  els.micBtn.addEventListener("click", function () {
    if (!SpeechRec) return;
    if (listening) { stopListening(); return; }
    openVoiceSheet("\uD83C\uDFA4 Listening\u2026 say the party name");
    startListening("hi-IN", true);
  });

  function stopListening() {
    var rec = listening;
    listening = null;
    els.micBtn.classList.remove("listening");
    if (rec) { try { rec.abort(); } catch (e) {} }
  }

  function startListening(lang, mayRetry) {
    var rec;
    try { rec = new SpeechRec(); } catch (e) { askWhichParty(""); return; }
    var heard = "";
    var failed = "";
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = function (ev) {
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        var t = ev.results[i][0] && ev.results[i][0].transcript;
        if (t && t.trim()) heard = t.trim();
      }
      if (heard) els.voiceHeard.textContent = '\u201C' + heard + '\u201D';
    };

    rec.onerror = function (e) { failed = (e && e.error) || "error"; };

    rec.onend = function () {
      clearTimeout(rec.__timer);
      if (listening !== rec) return;        // superseded by stop or a retry
      listening = null;
      els.micBtn.classList.remove("listening");
      if (heard) { finishVoice(heard); return; }
      if (failed === "not-allowed" || failed === "service-not-allowed") {
        closeSheets();
        showToast("Allow the microphone for this site, then tap the mic again");
        return;
      }
      if (mayRetry) { startListening("en-IN", false); return; }
      askWhichParty("");
    };

    listening = rec;
    els.micBtn.classList.add("listening");
    rec.__timer = setTimeout(function () { try { rec.stop(); } catch (e) {} }, 8000);
    try {
      rec.start();
    } catch (e) {
      clearTimeout(rec.__timer);
      listening = null;
      els.micBtn.classList.remove("listening");
      askWhichParty("");
    }
  }

  function finishVoice(spoken) {
    var match = CftCore.matchParty(spoken, state.clients);
    if (match) {
      setParty(match);
      closeSheets();
      showToast("Party: " + match);
      return;
    }
    askWhichParty(spoken);
  }

  // The sheet opens the moment he taps the mic, with every client already
  // listed — voice fills it in if it works, and he can tap the name if it does
  // not. Tapping a name after a wrong or missed hearing teaches it that name.
  function openVoiceSheet(heading, spoken) {
    els.voiceHeard.textContent = heading;
    els.voiceList.innerHTML = "";
    state.clients.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "sheet-row sheet-row-btn";
      b.textContent = c.name;
      b.addEventListener("click", function () {
        stopListening();
        setParty(c.name);
        if (spoken) addAlias(c.name, spoken);
        closeSheets();
        showToast("Party: " + c.name);
      });
      els.voiceList.appendChild(b);
    });
    if (spoken) {
      var keep = document.createElement("button");
      keep.type = "button";
      keep.className = "sheet-row sheet-row-btn sheet-row-plain";
      keep.textContent = 'Use \u201C' + spoken + '\u201D as a new party';
      keep.addEventListener("click", function () {
        setParty(spoken);
        closeSheets();
      });
      els.voiceList.appendChild(keep);
    }
    els.voiceSheet.hidden = false;
  }

  function askWhichParty(spoken) {
    if (!state.clients.length) {
      closeSheets();
      if (spoken) { setParty(spoken); showToast('Heard \u201C' + spoken + '\u201D'); }
      else showToast("Nothing heard \u2014 say the party name again");
      return;
    }
    openVoiceSheet(spoken ? 'Heard: \u201C' + spoken + '\u201D' : "Not heard \u2014 tap the party", spoken);
  }

  // ---------- saved calculations ----------
  function dateStr(ts) {
    var d = new Date(ts);
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear();
  }

  function currentId() {
    if (!state.currentId) {
      state.currentId = Date.now() + "_" + Math.random().toString(36).slice(2, 7);
      try { localStorage.setItem(CURRENT_KEY, state.currentId); } catch (e) {}
    }
    return state.currentId;
  }

  // Sharing or exporting is "done" — no extra Save button for the munshi to learn.
  // Same calculation saved twice just updates its record.
  function saveCurrent() {
    if (!state.entries.length) return;
    var party = els.partyName.value.trim();
    var rec = {
      id: currentId(),
      savedAt: Date.now(),
      date: dateStr(Date.now()),
      party: party,
      business: els.businessName.value.trim(),
      entries: state.entries.slice(),
    };
    var at = -1;
    state.history.forEach(function (h, i) { if (h.id === rec.id) at = i; });
    if (at >= 0) state.history[at] = rec; else state.history.unshift(rec);
    writeJson(HISTORY_KEY, state.history);
    addClient(party);
  }

  function calcTotal(rec) {
    return (rec.entries || []).reduce(function (sum, e) { return sum + (e.cft || 0); }, 0);
  }

  els.historyBtn.addEventListener("click", function () {
    renderHistory();
    openSheet(els.historySheet);
  });

  function renderHistory() {
    els.historyList.innerHTML = "";
    if (!state.history.length) {
      els.historyList.innerHTML = '<div class="empty-state">Nothing saved yet. Share or export a calculation and it is kept here.</div>';
      els.exportAllBtn.disabled = true;
      return;
    }
    els.exportAllBtn.disabled = false;
    state.history.forEach(function (rec) {
      var row = document.createElement("div");
      row.className = "sheet-row";
      row.innerHTML =
        '<div class="sheet-row-main">' +
          '<div class="sheet-row-title">' + escapeHtml(rec.party || "(no party)") + "</div>" +
          '<div class="sheet-row-sub">' + rec.date + "  ·  " + (rec.entries || []).length + " entries</div>" +
        "</div>" +
        '<div class="sheet-row-cft">' + fmt(calcTotal(rec)) + "</div>" +
        '<button type="button" class="entry-delete" data-del="' + rec.id + '" aria-label="Delete">&times;</button>';
      els.historyList.appendChild(row);
    });
  }

  els.historyList.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-del]");
    if (!btn) return;
    var id = btn.getAttribute("data-del");
    if (!confirm("Delete this saved calculation?")) return;
    state.history = state.history.filter(function (h) { return h.id !== id; });
    writeJson(HISTORY_KEY, state.history);
    renderHistory();
  });

  // ---------- Excel (CSV) export ----------
  els.excelBtn.addEventListener("click", function () {
    if (!state.entries.length) return;
    saveCurrent();
    var party = els.partyName.value.trim();
    exportCsv([{ date: dateStr(Date.now()), party: party, entries: state.entries }],
      "CFT-" + (party ? party.replace(/[^\w]+/g, "-") + "-" : "") + dateStr(Date.now()).replace(/\//g, "-") + ".csv");
  });

  els.exportAllBtn.addEventListener("click", function () {
    if (!state.history.length) return;
    var calcs = state.history.slice().sort(function (a, b) { return a.savedAt - b.savedAt; });
    exportCsv(calcs, "CFT-all-" + dateStr(Date.now()).replace(/\//g, "-") + ".csv");
  });

  function exportCsv(calcs, fileName) {
    var csv = CftCore.buildCsv(calcs, els.businessName.value.trim());
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var text = (els.businessName.value.trim() || "CFT Calculation") + " — Excel file";
    shareOrDownload(blob, fileName, text);
  }

  function shareOrDownload(blob, fileName, text) {
    var file = null;
    try { file = new File([blob], fileName, { type: blob.type }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: fileName, text: text }).then(function () {
        showToast("Excel file sent");
      }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        downloadBlob(blob, fileName);
        showToast("Excel file saved to your phone");
      });
      return;
    }
    downloadBlob(blob, fileName);
    showToast("Excel file saved to your phone");
  }

  // ---------- sheets ----------
  function openSheet(el) { el.hidden = false; }

  function closeSheets() {
    if (listening) stopListening();
    [els.clientsSheet, els.historySheet, els.voiceSheet].forEach(function (el) { el.hidden = true; });
  }

  [els.clientsSheet, els.historySheet, els.voiceSheet].forEach(function (el) {
    el.addEventListener("click", function (e) {
      if (e.target === el || e.target.closest("[data-close]")) closeSheets();
    });
  });

  // ---------- init ----------
  loadState();
  renderPartyList();
  renderEntries();
  updateLivePreview();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();

(function () {
  "use strict";

  var STORAGE_KEY = "cft_entries_v1";
  var MILL_KEY = "cft_mill_v1";
  var MUNSHI_KEY = "cft_munshi_v1";
  var CLIENTS_KEY = "cft_clients_v1";
  var HISTORY_KEY = "cft_history_v1";
  var PARTY_KEY = "cft_party_v1";
  var CURRENT_KEY = "cft_current_id_v1";

  var els = {
    millNo: document.getElementById("millNo"),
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
    partySearch: document.getElementById("partySearch"),
    partyClear: document.getElementById("partyClear"),
    partyOptions: document.getElementById("partyOptions"),
    partyCombo: document.getElementById("partyCombo"),
    shareBtn: document.getElementById("shareBtn"),
    renderCanvas: document.getElementById("renderCanvas"),
    excelBtn: document.getElementById("excelBtn"),
    clientsBtn: document.getElementById("clientsBtn"),
    clientsSheet: document.getElementById("clientsSheet"),
    clientsText: document.getElementById("clientsText"),
    clientsSave: document.getElementById("clientsSave"),
    clientsHint: document.getElementById("clientsHint"),
    whoAmI: document.getElementById("whoAmI"),
    signoutBtn: document.getElementById("signoutBtn"),
    signinScreen: document.getElementById("signinScreen"),
    ownerSheet: document.getElementById("ownerSheet"),
    ownerEmail: document.getElementById("ownerEmail"),
    ownerPass: document.getElementById("ownerPass"),
    ownerBtn: document.getElementById("ownerBtn"),
    ownerError: document.getElementById("ownerError"),
    ownerLoginBtn: document.getElementById("ownerLoginBtn"),
    signinName: document.getElementById("signinName"),
    signinBtn: document.getElementById("signinBtn"),
    signinError: document.getElementById("signinError"),
    sentLine: document.getElementById("sentLine"),
    masterBtn: document.getElementById("masterBtn"),
    masterSheet: document.getElementById("masterSheet"),
    masterDate: document.getElementById("masterDate"),
    masterRefresh: document.getElementById("masterRefresh"),
    masterBody: document.getElementById("masterBody"),
    masterExport: document.getElementById("masterExport"),
    historyBtn: document.getElementById("historyBtn"),
    historySheet: document.getElementById("historySheet"),
    historyList: document.getElementById("historyList"),
    exportAllBtn: document.getElementById("exportAllBtn"),
  };

  var state = {
    lengthUnit: "ft",
    entries: [],
    clients: [],
    history: [],
    munshi: "",
    cloudOn: false,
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
      els.millNo.value = localStorage.getItem(MILL_KEY) || "";
      state.clients = readJson(CLIENTS_KEY, []);
      state.history = readJson(HISTORY_KEY, []);
      state.currentId = localStorage.getItem(CURRENT_KEY) || "";
      state.munshi = localStorage.getItem(MUNSHI_KEY) || "";
      setParty(localStorage.getItem(PARTY_KEY) || "");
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

  els.millNo.addEventListener("input", function () {
    try { localStorage.setItem(MILL_KEY, els.millNo.value.trim()); } catch (e) {}
  });

  function currentMill() {
    return els.millNo.value.trim();
  }

  function millLabel() {
    return currentMill() ? "Mill " + currentMill() : "CFT Calculation";
  }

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
      party: currentParty(),
      mill: currentMill(),
      cft: cft,
    });
    addClient(currentParty());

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
    var pending = unsentEntries().length;
    if (state.cloudOn && pending) {
      if (confirm(pending + (pending === 1 ? " row has" : " rows have") +
          " not gone to the office yet.\n\nSend " +
          (pending === 1 ? "it" : "them") + " now?")) {
        submitToOffice();
      } else if (!confirm("Clear without sending? The office will never see " +
          (pending === 1 ? "that row" : "those rows") + ".")) {
        return;
      }
    } else if (!confirm("Clear all entries and start a new calculation?")) return;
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

    CftCore.groupByParty(state.entries).forEach(function (g) {
      var head = document.createElement("tr");
      head.className = "party-head-row";
      head.innerHTML =
        '<td colspan="6">' + escapeHtml(g.party || "No party") + "</td>" +
        '<td class="col-cft">' + fmt(g.cft) + "</td><td></td>";
      els.entryTableBody.appendChild(head);

      g.entries.forEach(function (e, idx) {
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
    });

    updateTotal();
  }

  els.entryTableBody.addEventListener("click", function (e) {
    var btn = e.target.closest(".entry-delete");
    if (!btn) return;
    var id = btn.getAttribute("data-id");
    state.entries.forEach(function (en) {
      if (en.id === id && en.cloudId && state.cloudOn) CftCloud.removeEntry(en.cloudId);
    });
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
    renderSentLine();
  }

  function unsentEntries() {
    return state.entries.filter(function (e) { return !e.cloudId; });
  }

  function renderSentLine() {
    if (!state.cloudOn || !state.entries.length) {
      els.sentLine.textContent = "";
      els.sentLine.className = "sent-line";
      return;
    }
    var left = unsentEntries().length;
    if (left) {
      els.sentLine.textContent = left + (left === 1 ? " row not sent yet" : " rows not sent yet");
      els.sentLine.className = "sent-line unsent";
    } else {
      els.sentLine.textContent = "Sent to the office \u2713";
      els.sentLine.className = "sent-line sent";
    }
  }

  function dayKey(ts) {
    var d = new Date(ts);
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  // Tapping WhatsApp or Excel is what finishes a shipment, so that is when
  // the office gets it. Rows already sent are not sent twice.
  function submitToOffice() {
    if (!state.cloudOn || !CftCloud.user()) return;
    var pending = unsentEntries();
    if (!pending.length) return;
    CftCloud.submitEntries(pending, {
      munshi: state.munshi,
      mill: currentMill(),
      day: dayKey(Date.now()),
    }, function (ids) {
      ids.forEach(function (pair) {
        state.entries.forEach(function (e) {
          if (e.id === pair.localId) e.cloudId = "";
        });
      });
      saveEntries();
      renderSentLine();
      showToast("The office did not accept these rows — tell the owner");
    }).then(function (ids) {
      ids.forEach(function (pair) {
        state.entries.forEach(function (e) {
          if (e.id === pair.localId) e.cloudId = pair.cloudId;
        });
      });
      saveEntries();
      renderSentLine();
    }).catch(function () {});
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
    submitToOffice();
    shareAsImage();
  });

  function shareAsImage() {
    var canvas = buildSummaryCanvas();
    canvas.toBlob(async function (blob) {
      if (!blob) return showToast("Could not generate image");
      var fileName = "CFT-Calculation-" + Date.now() + ".png";
      var file = new File([blob], fileName, { type: "image/png" });

      var total = state.entries.reduce(function (sum, e) { return sum + e.cft; }, 0);
      var shareText = millLabel() +
        (partySummary() ? " - " + partySummary() : "") +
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
    var groups = CftCore.groupByParty(state.entries);
    var partyBandHeight = 38;
    var colHeaderHeight = 34;
    var footerHeight = 130;
    var height = headerHeight + colHeaderHeight + groups.length * partyBandHeight +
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
    ctx.fillText(millLabel(), 28, 52);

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

    groups.forEach(function (g) {
      // party band: whose logs the rows under it are
      ctx.fillStyle = "#fff3e2";
      ctx.fillRect(0, y, width, partyBandHeight);
      ctx.fillStyle = woodDark;
      ctx.font = "bold 17px Arial";
      ctx.textAlign = "left";
      ctx.fillText(g.party || "No party", edges[0] + 8, y + 25);
      ctx.textAlign = "right";
      ctx.font = "bold 16px Arial";
      ctx.fillText(fmt(g.cft) + " CFT", cols[6].x, y + 25);
      ctx.textAlign = "left";
      y += partyBandHeight;

      g.entries.forEach(function (e, idx) {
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
  // A plain combobox: tap to see every client and scroll, or type to narrow
  // the list down. Native <select> cannot be searched and <datalist> is a
  // thin strip on a phone, so the list is drawn here.
  function currentParty() {
    return els.partySearch.value.trim();
  }

  function setParty(name) {
    els.partySearch.value = name;
    els.partyClear.hidden = !name;
    try { localStorage.setItem(PARTY_KEY, name); } catch (e) {}
  }

  function renderPartyOptions(query) {
    var names = CftCore.filterClients(query, state.clients);
    els.partyOptions.innerHTML = "";
    if (!state.clients.length) {
      els.partyOptions.innerHTML = '<div class="combo-empty">No clients saved yet — add them with the 👥 button at the top.</div>';
      return;
    }
    if (!names.length) {
      els.partyOptions.innerHTML = '<div class="combo-empty">No party matches that. It will be added as a new one.</div>';
      return;
    }
    names.forEach(function (name) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "combo-option";
      b.textContent = name;
      b.addEventListener("mousedown", function (ev) { ev.preventDefault(); }); // keep focus, avoid blur race
      b.addEventListener("click", function () {
        setParty(name);
        closePartyList();
      });
      els.partyOptions.appendChild(b);
    });
  }

  function openPartyList() {
    renderPartyOptions(els.partySearch.value);
    els.partyOptions.hidden = false;
    els.partyCombo.classList.add("open");
  }

  function closePartyList() {
    els.partyOptions.hidden = true;
    els.partyCombo.classList.remove("open");
  }

  els.partySearch.addEventListener("focus", openPartyList);
  els.partySearch.addEventListener("click", openPartyList);
  els.partySearch.addEventListener("input", function () {
    els.partyClear.hidden = !els.partySearch.value;
    openPartyList();
  });
  els.partySearch.addEventListener("blur", function () {
    setTimeout(closePartyList, 150);
    try { localStorage.setItem(PARTY_KEY, currentParty()); } catch (e) {}
  });
  els.partySearch.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); els.partySearch.blur(); }
  });
  els.partyClear.addEventListener("click", function () {
    setParty("");
    els.partySearch.focus();
  });

  function findClient(name) {
    var key = CftCore.normalizeName(name);
    var found = null;
    state.clients.forEach(function (c) {
      if (CftCore.normalizeName(c.name) === key) found = c;
    });
    return found;
  }

  // a party typed by hand joins the saved list, so it is one tap next time
  function addClient(name) {
    if (!name || findClient(name)) return;
    state.clients.push({ name: name });
    writeJson(CLIENTS_KEY, state.clients);
  }

  els.clientsBtn.addEventListener("click", function () {
    els.clientsText.value = state.clients.map(function (c) { return c.name; }).join("\n");
    openSheet(els.clientsSheet);
  });

  els.clientsSave.addEventListener("click", function () {
    var parsed = CftCore.parseClientList(els.clientsText.value);
    var names = parsed.map(function (c) { return c.name; });
    if (state.cloudOn && !CftCloud.isOwner()) {
      showToast("Only the owner's phone can change this list");
      return;
    }
    state.clients = parsed;
    writeJson(CLIENTS_KEY, state.clients);
    if (state.cloudOn) {
      CftCloud.saveClients(names).then(function () {
        showToast(names.length + " clients saved for every phone");
      }).catch(function () {
        showToast("Saved here — it will reach the other phones when there is signal");
      });
    } else {
      showToast(names.length + " clients saved");
    }
    closeSheets();
  });

  // ---------- cloud: who is signed in, and the shared client list ----------
  function startCloud() {
    if (!CftCloud.available() || !CftCloud.init()) return;   // no signal on first ever load: work on this phone alone
    state.cloudOn = true;

    CftCloud.onAuth(function (user) {
      if (!user) return;
      applyRole();
    });

    CftCloud.onClients(function (names) {
      state.clients = names.map(function (n) { return { name: n }; });
      writeJson(CLIENTS_KEY, state.clients);                  // kept for the next time there is no signal
      if (!els.partyOptions.hidden) renderPartyOptions(els.partySearch.value);
      if (!els.clientsSheet.hidden) els.clientsText.value = names.join("\n");
    });

  }

  function applyRole() {
    var owner = CftCloud.isOwner();
    els.whoAmI.textContent = owner ? CftCloud.ownerEmail : (state.munshi || "This phone");
    els.ownerLoginBtn.hidden = owner;
    els.signoutBtn.hidden = !owner;
    els.clientsText.readOnly = !owner;
    els.clientsSave.hidden = !owner;
    els.masterBtn.hidden = !owner;
    els.clientsHint.textContent = owner
      ? "One name on each line. Saving sends this list to every phone."
      : "This list comes from the owner's phone and updates by itself.";
  }

  // Asked once on a new phone, so the master sheet can say whose work it is.
  els.signinBtn.addEventListener("click", function () {
    var name = els.signinName.value.trim();
    if (!name) { els.signinError.textContent = "Type your name"; return; }
    state.munshi = name;
    try { localStorage.setItem(MUNSHI_KEY, name); } catch (e) {}
    els.signinError.textContent = "";
    els.signinScreen.hidden = true;
    if (state.cloudOn) applyRole();
  });

  els.ownerLoginBtn.addEventListener("click", function () {
    els.ownerError.textContent = "";
    openSheet(els.ownerSheet);
  });

  els.ownerBtn.addEventListener("click", function () {
    var email = els.ownerEmail.value.trim();
    var pass = els.ownerPass.value;
    if (!email || !pass) { els.ownerError.textContent = "Type the login and password"; return; }
    els.ownerError.textContent = "";
    els.ownerBtn.disabled = true;
    CftCloud.signIn(email, pass).then(function () {
      els.ownerPass.value = "";
      closeSheets();
      showToast("Owner phone — client list and master sheet unlocked");
    }).catch(function (err) {
      els.ownerError.textContent = CftCloud.message(err);
    }).then(function () {
      els.ownerBtn.disabled = false;
    });
  });

  els.signoutBtn.addEventListener("click", function () {
    if (!confirm("Sign out of the owner login on this phone?")) return;
    CftCloud.signOut().then(function () { location.reload(); });
  });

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
    var rec = {
      id: currentId(),
      savedAt: Date.now(),
      date: dateStr(Date.now()),
      party: partySummary(),
      mill: currentMill(),
      entries: state.entries.slice(),
    };
    var at = -1;
    state.history.forEach(function (h, i) { if (h.id === rec.id) at = i; });
    if (at >= 0) state.history[at] = rec; else state.history.unshift(rec);
    writeJson(HISTORY_KEY, state.history);
  }

  // "Ramesh Timber" / "Ramesh Timber + 2 more" — one line fit for a caption
  function partySummary(entries) {
    var groups = CftCore.groupByParty(entries || state.entries);
    var named = groups.filter(function (g) { return g.party; });
    if (!named.length) return "";
    if (named.length === 1) return named[0].party;
    return named[0].party + " + " + (named.length - 1) + " more";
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
    submitToOffice();
    var party = partySummary();
    exportCsv([{ date: dateStr(Date.now()), party: "", entries: state.entries }],
      "CFT-" + (currentMill() ? "Mill" + currentMill() + "-" : "") + (party ? party.replace(/[^\w]+/g, "-") + "-" : "") + dateStr(Date.now()).replace(/\//g, "-") + ".csv");
  });

  els.exportAllBtn.addEventListener("click", function () {
    if (!state.history.length) return;
    var calcs = state.history.slice().sort(function (a, b) { return a.savedAt - b.savedAt; });
    exportCsv(calcs, "CFT-all-" + dateStr(Date.now()).replace(/\//g, "-") + ".csv");
  });

  function exportCsv(calcs, fileName) {
    var csv = CftCore.buildCsv(calcs, millLabel());
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var text = millLabel() + " — Excel file";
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

  // ---------- master sheet (owner only) ----------
  els.masterBtn.addEventListener("click", function () {
    if (!els.masterDate.value) els.masterDate.value = dayKey(Date.now());
    openSheet(els.masterSheet);
    loadMaster();
  });

  els.masterRefresh.addEventListener("click", loadMaster);
  els.masterDate.addEventListener("change", loadMaster);

  var masterEntries = [];

  function loadMaster() {
    var day = els.masterDate.value || dayKey(Date.now());
    els.masterBody.innerHTML = '<div class="empty-state">Loading\u2026</div>';
    CftCloud.fetchDay(day).then(function (rows) {
      masterEntries = rows;
      renderMaster();
    }).catch(function () {
      masterEntries = [];
      els.masterBody.innerHTML = '<div class="empty-state">Could not load the day. Check the signal and tap Refresh.</div>';
      els.masterExport.disabled = true;
    });
  }

  function renderMaster() {
    var groups = CftCore.masterByParty(masterEntries);
    els.masterExport.disabled = !masterEntries.length;
    if (!groups.length) {
      els.masterBody.innerHTML = '<div class="empty-state">No entries sent for this day yet.</div>';
      return;
    }
    var html = "";
    var dayCft = 0;
    groups.forEach(function (g) {
      dayCft += g.cft;
      html += '<div class="master-party"><span>' + escapeHtml(g.party || "No party") +
        "</span><span>" + fmt(g.cft) + " CFT</span></div>";
      g.rows.forEach(function (r) {
        var size = r.width + '" x ' + r.thickness + '" x ' + r.length + (r.lengthUnit === "in" ? '"' : "'");
        var sub = "Mill " + escapeHtml(r.mill || "-") + "  \u00b7  " + r.pcs + " pcs  \u00b7  " +
          r.bundles + " bdl" + (r.count > 1 ? "  \u00b7  " + r.count + " entries" : "") +
          (r.munshis.length ? "  \u00b7  " + escapeHtml(r.munshis.join(" / ")) : "");
        html += '<div class="master-row"><span>' + size +
          '<span class="master-row-sub">' + sub + "</span></span>" +
          '<span class="master-row-cft">' + fmt(r.cft) + "</span></div>";
      });
    });
    html += '<div class="master-day"><span>DAY TOTAL</span><span>' + fmt(dayCft) + " CFT</span></div>";
    els.masterBody.innerHTML = html;
  }

  els.masterExport.addEventListener("click", function () {
    if (!masterEntries.length) return;
    var day = els.masterDate.value || dayKey(Date.now());
    var shown = day.split("-").reverse().join("/");
    var csv = CftCore.buildMasterCsv(masterEntries, shown, "Master sheet — " + shown);
    shareOrDownload(new Blob([csv], { type: "text/csv;charset=utf-8" }),
      "CFT-master-" + day + ".csv", "Master sheet " + shown);
  });

  // ---------- sheets ----------
  function openSheet(el) { el.hidden = false; }

  function closeSheets() {
    [els.clientsSheet, els.historySheet, els.masterSheet, els.ownerSheet].forEach(function (el) { el.hidden = true; });
  }

  [els.clientsSheet, els.historySheet, els.masterSheet, els.ownerSheet].forEach(function (el) {
    el.addEventListener("click", function (e) {
      if (e.target === el || e.target.closest("[data-close]")) closeSheets();
    });
  });

  // ---------- init ----------
  loadState();
  if (!state.munshi) els.signinScreen.hidden = false;
  startCloud();
  renderEntries();
  updateLivePreview();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();

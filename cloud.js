// The shared half of the app: who is signed in, and the client list every
// phone follows. Deliberately a thin wrapper — app.js never touches Firebase
// directly, and everything still works from the phone's own copy when there
// is no signal.
window.CftCloud = (function () {
  "use strict";

  var CONFIG = {
    apiKey: "AIzaSyA5PhrG_q9rp--Wj-Pkm4qvxWDV6WNN73A",
    authDomain: "cft-calculator-e03b9.firebaseapp.com",
    projectId: "cft-calculator-e03b9",
    storageBucket: "cft-calculator-e03b9.firebasestorage.app",
    messagingSenderId: "395290334285",
    appId: "1:395290334285:web:cabf2c3a5debddc094f804"
  };

  var OWNER_EMAIL = "owner@cftcalc.app";
  var CLIENTS_DOC = "config/clients";

  var db = null;
  var auth = null;
  var user = null;
  var authWatchers = [];
  var clientWatchers = [];
  var stopClients = null;
  var anonTried = false;

  function available() {
    return typeof firebase !== "undefined" && !!firebase.initializeApp;
  }

  function init() {
    if (!available()) return false;
    firebase.initializeApp(CONFIG);
    auth = firebase.auth();
    db = firebase.firestore();
    // keeps the last client list and queues writes while the yard has no signal
    db.enablePersistence({ synchronizeTabs: true }).catch(function () {});
    auth.onAuthStateChanged(function (u) {
      user = u || null;
      if (stopClients) { stopClients(); stopClients = null; }
      if (user) watchClients();
      authWatchers.forEach(function (cb) { cb(user); });
      // No login for the munshis: the phone signs itself in, silently, once ever.
      if (!user && !anonTried) { anonTried = true; signInAnon(); }
    });
    return true;
  }

  // Signs the phone in with no login box at all. The account it gets is kept
  // on the phone for good, so this happens once and never shows the munshi
  // anything. Without signal it simply fails and the app works on its own.
  function signInAnon() {
    if (!auth) return Promise.reject(new Error("offline"));
    return auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).then(function () {
      return auth.signInAnonymously();
    }).catch(function () {});
  }

  function signIn(email, password) {
    if (!auth) return Promise.reject(new Error("offline"));
    // the session is kept until someone signs out, so a munshi signs in once ever
    return auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).then(function () {
      return auth.signInWithEmailAndPassword(String(email).trim(), password);
    });
  }

  function signOut() {
    return auth ? auth.signOut() : Promise.resolve();
  }

  function watchClients() {
    stopClients = db.doc(CLIENTS_DOC).onSnapshot(function (snap) {
      var names = (snap.exists && snap.data().names) || [];
      clientWatchers.forEach(function (cb) { cb(names); });
    }, function () {});
  }

  function saveClients(names) {
    if (!db || !isOwner()) return Promise.reject(new Error("not the owner"));
    return db.doc(CLIENTS_DOC).set({
      names: names,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedBy: user ? user.email : "",
    });
  }

  // Entries are written when a munshi finishes a shipment. Firestore keeps
  // them on the phone and sends them itself, so a yard with no signal only
  // means the office sees them a little later.
  function submitEntries(entries, meta, onRefused) {
    if (!db || !user) return Promise.reject(new Error("not signed in"));
    var batch = db.batch();
    var ids = [];
    entries.forEach(function (e) {
      var ref = db.collection("entries").doc();
      ids.push({ localId: e.id, cloudId: ref.id });
      batch.set(ref, {
        uid: user.uid,
        munshi: (meta && meta.munshi) || "",
        mill: (meta && meta.mill) || "",
        day: (meta && meta.day) || "",
        party: e.party || "",
        width: e.width, thickness: e.thickness, length: e.length,
        lengthUnit: e.lengthUnit === "in" ? "in" : "ft",
        piecesPerBundle: e.piecesPerBundle || 1,
        bundles: e.bundles || 1,
        cft: e.cft || 0,
        note: e.note || "",
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
    });
    // Not awaited: with no signal the SDK holds the write and sends it later.
    // A refusal (wrong rules, say) is different — the office will never get
    // these rows, so the phone must stop claiming they are sent.
    batch.commit().catch(function (err) { if (onRefused) onRefused(ids, err); });
    return Promise.resolve(ids);
  }

  function removeEntry(cloudId) {
    if (!db || !user || !cloudId) return;
    db.collection("entries").doc(cloudId).delete().catch(function () {});
  }

  // The owner's view of one day, from every munshi at every mill.
  function fetchDay(day) {
    if (!db || !isOwner()) return Promise.reject(new Error("not the owner"));
    return db.collection("entries").where("day", "==", day).get().then(function (snap) {
      var out = [];
      snap.forEach(function (d) {
        var v = d.data();
        v.id = d.id;
        out.push(v);
      });
      return out;
    });
  }

  function isOwner() {
    return !!user && user.email === OWNER_EMAIL;
  }

  function message(err) {
    var code = (err && err.code) || "";
    if (code === "auth/invalid-email") return "That does not look like one of the app's logins";
    if (code === "auth/invalid-credential" || code === "auth/wrong-password" ||
        code === "auth/user-not-found") return "Wrong login or password";
    if (code === "auth/network-request-failed") return "No internet — connect and try again";
    if (code === "auth/too-many-requests") return "Too many tries, wait a minute";
    return "Could not sign in, try again";
  }

  return {
    init: init,
    available: available,
    signIn: signIn,
    signInAnon: signInAnon,
    signOut: signOut,
    saveClients: saveClients,
    submitEntries: submitEntries,
    removeEntry: removeEntry,
    fetchDay: fetchDay,
    isOwner: isOwner,
    ownerEmail: OWNER_EMAIL,
    user: function () { return user; },
    onAuth: function (cb) { authWatchers.push(cb); if (user) cb(user); },
    onClients: function (cb) { clientWatchers.push(cb); },
    message: message,
  };
})();

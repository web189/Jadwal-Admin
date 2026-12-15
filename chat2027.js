/* ==========================================================================
   CHAT 2027 — Chat Grup Real Time Sistem benyoriki.com
   --------------------------------------------------------------------------
   Menggantikan fungsi chat lama (initChat, loadChatMessages, sendChatMessage,
   openChat, closeChat, toggleChat, updateChatBadge) tanpa menyentuh jadwal.
   • Real time sungguhan (Firebase onValue / WebSocket) — bukan polling 5 dtk.
   • Kirim foto: dikompres di HP (maks 1280px, ±100-200 KB), foto disimpan di
     node terpisah chatImg/<id> dan dimuat malas (lazy) -> daftar chat tetap ringan.
   • Reaksi, balas (swipe), edit, hapus, sematkan, cari, mengetik, online,
     draf, balasan cepat, emoji, lightbox foto, drag-drop & paste foto.
   Tidak memakai library. Aman Chrome 109 / Windows 7.
   ========================================================================== */
(function () {
  "use strict";
  if (window.__cx2027) return;
  window.__cx2027 = true;

  /* ---------- konstanta ---------- */
  var MAX_SHOW = 120;           // pesan yang ditampilkan
  var MAX_KEEP = 300;           // lebih dari ini, pesan tertua dibersihkan
  var IMG_TTL = 7 * 864e5;      // foto otomatis dihapus setelah 7 hari
  var MAX_B64 = 230000;         // batas ukuran foto setelah kompres (karakter base64)
  var MAX_PHOTOS = 5;
  var NOEMO = !!window.__NOEMOJI;
  var RX = NOEMO ? ["+1", "<3", ":D", "!!", "OK", "Siap"] : ["👍", "❤️", "😂", "😮", "🙏", "✅"];
  var QUICK = NOEMO
    ? ["Siap", "Oke", "Otw", "Barang sudah datang", "Mohon tunggu", "Terima kasih", "Sudah selesai", "Ada kendala"]
    : ["Siap ✅", "Oke 👍", "Otw 🚛", "Barang sudah datang 📦", "Mohon tunggu ⏳", "Terima kasih 🙏", "Sudah selesai ✔️", "Ada kendala ⚠️"];
  var EMO = NOEMO ? { ":)": [":)", ":D", ";)", ":(", "<3", "(y)", "OK", "Siap", "Oke", "Mantap", "Sip", "Makasih"] } : {
    "😀": ["😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "😇", "🙂", "😉", "😍", "🥰", "😘", "😎", "🤩", "🥳", "🤔", "😴", "😮", "😢", "😭", "😡"],
    "👍": ["👍", "👎", "👌", "✌️", "🤝", "👏", "🙌", "🙏", "💪", "👋", "🤞", "☝️", "👉", "👈", "✍️", "🫡", "🤙", "🖐️", "🫶", "🤲"],
    "📦": ["📦", "🚛", "🚚", "🏭", "🧹", "🧰", "📋", "📝", "📅", "⏰", "⏳", "🔧", "🔒", "🔑", "📍", "📞", "💻", "🖨️", "📷", "🧾", "🛒", "🧯", "🦺", "🪜"],
    "❤️": ["❤️", "🧡", "💛", "💚", "💙", "💜", "🔥", "⭐", "✨", "🎉", "✅", "❌", "⚠️", "❗", "❓", "💯", "🚨", "☕", "🍜", "🌧️", "☀️", "🌙", "🎯", "🏆"]
  };
  var WEBP = (function () { try { return document.createElement("canvas").toDataURL("image/webp").indexOf("data:image/webp") === 0; } catch (e) { return false; } })();
  var COARSE = !!(window.matchMedia && matchMedia("(pointer: coarse)").matches);

  var IC = {
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    more: '<circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/>',
    reply: '<path d="M9 14 4 9l5-5"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    pin: '<path d="M12 17v5"/><path d="M9 3h6l-1 7 4 3v2H6v-2l4-3z"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    check2: '<path d="M2 12.5l4.5 4.5L16 7.5"/><path d="M11 15.5l2 1.5L22 7.5"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    shrink: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    bellOff: '<path d="M13.7 21a2 2 0 0 1-3.4 0"/><path d="M18.6 13A17 17 0 0 1 18 8a6 6 0 0 0-9.3-5"/><path d="M6.3 6.3A6 6 0 0 0 6 8c0 7-3 9-3 9h14"/><path d="m1 1 22 22"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>'
  };
  function ic(n, c) { return '<svg class="cx-i ' + (c || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || "") + "</svg>"; }

  /* ---------- state ---------- */
  var S = {
    me: "", msgs: {}, ids: [], pend: {}, known: {}, nodes: {}, pin: null, typing: {}, pres: {},
    open: false, loaded: false, started: false, conn: true, sound: true, wide: false,
    lastRead: 0, unreadFrom: 0, unread: 0, replyTo: null, editId: null, files: [],
    imgs: {}, imgOrder: [], gone: {}, imgQ: [], imgBusy: 0, search: "", atBottom: true, newBelow: 0,
    hs: false, io: null, lastTypeW: 0, typeT: 0, hbT: 0, prunedOnce: false, firstRender: true, popId: null
  };

  /* ---------- util ---------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } }
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  /* Mode tampilan: "mobile" = layar penuh ala WhatsApp. Termasuk HP yang membuka "Situs desktop"
     (lebar halaman 980px tetapi layar fisik < 600px) -> panel diskalakan agar tulisan tetap terbaca. */
  function calcMode() {
    var iw = window.innerWidth || 1024, sw = 0;
    try { sw = Math.min(screen.width || 0, screen.height || 0); } catch (e) { }
    var phone = !!(COARSE && sw && sw <= 600);
    var vw = (window.visualViewport && window.visualViewport.width) || iw;
    S.mobile = iw <= 768 || phone;
    S.ph = phone && iw > 768;
    S.f = S.ph && sw ? clamp(vw / sw, 1, 4) : 1;
    var h = document.documentElement;
    h.classList.toggle("cx-m", S.mobile); h.classList.toggle("cx-ph", S.ph);
    h.style.setProperty("--cx-f", S.f.toFixed(3));
  }
  function isMobile() { return !!S.mobile; }
  function fit(node) {
    if (!node) return;
    var st = node.style;
    if (!S.mobile) { st.left = st.top = st.width = st.height = st.right = st.bottom = st.transform = st.transformOrigin = ""; return; }
    var vv = window.visualViewport, f = S.f || 1;
    var w = vv ? vv.width : window.innerWidth, h = vv ? vv.height : window.innerHeight;
    st.left = (vv ? vv.offsetLeft : 0) + "px"; st.top = (vv ? vv.offsetTop : 0) + "px"; st.right = "auto"; st.bottom = "auto";
    st.width = (w / f) + "px"; st.height = (h / f) + "px";
    st.transformOrigin = "0 0"; st.transform = f > 1.01 ? "scale(" + f + ")" : "";
  }
  function relayout() {
    calcMode();
    var p = $("chatPanel"); if (!p) return;
    if (S.open) { fit(p); fit($("cxLb")); if (S.mobile && S.atBottom) scrollBottom(false); }
    else if (!S.mobile) fit(p);
  }
  function isAdminNow() { try { return !!isAdmin; } catch (e) { return false; } }
  function nk(n) { return String(n || "anon").replace(/[.#$\/\[\]\s]+/g, "_").slice(0, 30) || "anon"; }
  function hue(n) { var h = 7; n = String(n || ""); for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 360; return h; }
  function initials(n) { var p = String(n || "?").trim().split(/\s+/); return ((p[0] || "?")[0] + (p.length > 1 ? p[1][0] : "")).toUpperCase(); }
  function timeStr(t) { try { return new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } }
  function dayKey(t) { var d = new Date(t); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function dayLabel(t) {
    var d = new Date(t), n = new Date(), y = new Date(Date.now() - 864e5);
    if (dayKey(d) === dayKey(n)) return "Hari Ini";
    if (dayKey(d) === dayKey(y)) return "Kemarin";
    try { return d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" }); } catch (e) { return d.toDateString(); }
  }
  function newId() { return "msg_" + Date.now() + "_" + Math.random().toString(36).substr(2, 5); }
  function setOpenFlag(v) { try { chatOpen = v; } catch (e) { } }
  function setGlobalName(n) { try { currentUserName = n; } catch (e) { } }
  function preview(m) { return m.img && !m.pesan ? (NOEMO ? "[Foto]" : "📷 Foto") : (m.pesan || ""); }
  function raw() { return (window.__fbRaw && window.db && !window.__fbOffline) ? window.__fbRaw : null; }
  function toast(t) {
    var p = $("chatPanel"); if (!p) return;
    var old = p.querySelector(".cx-toast"); if (old) old.remove();
    var e = el("div", "cx-toast"); e.textContent = t; p.appendChild(e);
    setTimeout(function () { if (e.parentNode) e.remove(); }, 2500);
  }
  function vib(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }

  /* ---------- format teks ---------- */
  var URL_RE = /https?:\/\/[^\s<>"']+/g;
  function fmtInline(t) {
    t = esc(t);
    t = t.replace(/`([^`\n]+)`/g, "<code>$1</code>");
    t = t.replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s).,!?])/g, "$1<b>$2</b>");
    t = t.replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s).,!?])/g, "$1<i>$2</i>").replace(/(^|[\s(])~([^~\n]+)~(?=$|[\s).,!?])/g, "$1<s>$2</s>");
    t = t.replace(/(^|[\s(])@([\w.\-]{2,24})/g, '$1<span class="cx-mention">@$2</span>');
    return t;
  }
  function fmt(raw_) {
    var s = String(raw_ || ""), out = "", last = 0, m;
    URL_RE.lastIndex = 0;
    while ((m = URL_RE.exec(s))) {
      var u = m[0], tail = "", tm = u.match(/[.,;:!?)\]]+$/);
      if (tm) { tail = tm[0]; u = u.slice(0, -tail.length); }
      out += fmtInline(s.slice(last, m.index));
      var label = u.replace(/^https?:\/\//, ""); if (label.length > 38) label = label.slice(0, 36) + "…";
      out += '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + "</a>" + fmtInline(tail);
      last = m.index + m[0].length;
    }
    out += fmtInline(s.slice(last));
    return out.replace(/\n/g, "<br>");
  }

  /* ==========================================================================
     STATIS: ikon pada markup awal, nama, event
     ========================================================================== */
  function injectIcons() {
    var map = { cxLogoIc: "chat", chatToggleBtn: "chat", cxSearchBtn: "search", cxMenuBtn: "more", cxExpandBtn: "expand", cxCloseBtn: "x", cxEmojiBtn: "smile", cxAttachBtn: "image", cxQuickBtn: "bolt", cxSend: "send", cxJump: "down", cxPinIc: "pin", cxReplyIc: "reply" };
    Object.keys(map).forEach(function (id) { var e = $(id); if (e && !e.querySelector("svg")) e.insertAdjacentHTML("afterbegin", ic(map[id])); });
    var sx = $("cxSearchClose"); if (sx && !sx.querySelector("svg")) sx.innerHTML = ic("x");
    var pu = $("cxPinX"); if (pu && !pu.querySelector("svg")) pu.innerHTML = ic("x");
    var rx = $("cxReplyX"); if (rx && !rx.querySelector("svg")) rx.innerHTML = ic("x");
  }

  function wireUI() {
    var panel = $("chatPanel"); if (!panel) return false;
    injectIcons();
    $("cxCloseBtn").addEventListener("click", function () { closeChat(); });
    $("cxExpandBtn").addEventListener("click", toggleWide);
    $("cxSearchBtn").addEventListener("click", function () { toggleSearch(); });
    $("cxSearchClose").addEventListener("click", function () { toggleSearch(false); });
    $("cxSearchInput").addEventListener("input", function () { S.search = this.value.trim().toLowerCase(); applySearch(); });
    $("cxMenuBtn").addEventListener("click", function (e) { e.stopPropagation(); toggleMenu(); });
    $("cxSend").addEventListener("click", send);
    $("cxEmojiBtn").addEventListener("click", function (e) { e.stopPropagation(); togglePicker("emoji"); });
    $("cxAttachBtn").addEventListener("click", function (e) { e.stopPropagation(); if (COARSE) togglePicker("attach"); else $("cxFileGallery").click(); });
    $("cxQuickBtn").addEventListener("click", function () { var q = $("cxQuick"); q.hidden = !q.hidden; this.classList.toggle("on", !q.hidden); closePickers(); });
    $("cxFileGallery").addEventListener("change", function () { addFiles(this.files); this.value = ""; });
    $("cxFileCamera").addEventListener("change", function () { addFiles(this.files); this.value = ""; });
    $("cxReplyX").addEventListener("click", cancelCompose);
    $("cxPinX").addEventListener("click", function (e) { e.stopPropagation(); setPin(null); });
    $("cxPin").addEventListener("click", function () { if (S.pin && S.pin.id) jumpTo(S.pin.id); });
    $("cxJump").addEventListener("click", function () { scrollBottom(true); });

    // daftar balasan cepat
    var q = $("cxQuick");
    QUICK.forEach(function (t) { var b = el("button"); b.type = "button"; b.textContent = t; b.addEventListener("click", function () { var ta = $("cxInput"); ta.value = (ta.value ? ta.value + " " : "") + t; onInput(); if (!COARSE) ta.focus(); }); q.appendChild(b); });

    // textarea
    var ta = $("cxInput");
    ta.addEventListener("input", onInput);
    ta.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    });
    ta.addEventListener("paste", function (e) {
      var items = (e.clipboardData && e.clipboardData.files) || [];
      var imgs = []; for (var i = 0; i < items.length; i++) if (/^image\//.test(items[i].type)) imgs.push(items[i]);
      if (imgs.length) { e.preventDefault(); addFiles(imgs); }
    });

    // daftar pesan: delegasi
    var box = $("chatMessages");
    box.addEventListener("scroll", onScroll, { passive: true });
    box.addEventListener("click", onMsgClick);
    box.addEventListener("contextmenu", function (e) { var b = e.target.closest(".cx-bub"); if (!b) return; e.preventDefault(); openActions(b.parentNode.dataset.id, e.clientX, e.clientY); });
    wireTouch(box);

    // drag & drop foto
    var dragN = 0;
    panel.addEventListener("dragenter", function (e) { if (hasFiles(e)) { dragN++; panel.classList.add("dragging"); } });
    panel.addEventListener("dragover", function (e) { if (hasFiles(e)) e.preventDefault(); });
    panel.addEventListener("dragleave", function () { dragN = Math.max(0, dragN - 1); if (!dragN) panel.classList.remove("dragging"); });
    panel.addEventListener("drop", function (e) { dragN = 0; panel.classList.remove("dragging"); if (hasFiles(e)) { e.preventDefault(); addFiles(e.dataTransfer.files); } });

    // klik di luar menutup picker/menu
    document.addEventListener("click", function (e) {
      if (!e.target.closest || !e.target.closest("#cxMenu, #cxMenuBtn")) closeMenu();
      if (!e.target.closest(".cx-emoji, .cx-attach, #cxEmojiBtn, #cxAttachBtn")) closePickers();
    });
    // Esc berlapis (lightbox > popover > pencarian) sebelum handler lama menutup chat
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !S.open) return;
      if ($("cxLb")) { closeLightbox(); e.stopImmediatePropagation(); return; }
      if (panel.querySelector(".cx-pop, .cx-dialog")) { closePop(); e.stopImmediatePropagation(); return; }
      if (!$("cxSearch").hidden) { toggleSearch(false); e.stopImmediatePropagation(); return; }
      if ($("cxMenu") || panel.querySelector(".cx-emoji, .cx-attach")) { closeMenu(); closePickers(); e.stopImmediatePropagation(); return; }
      if (S.editId || S.replyTo) { cancelCompose(); e.stopImmediatePropagation(); }
    }, true);
    window.addEventListener("popstate", function () { if (S.hs) { S.hs = false; if (S.open) closeChat(true); } });
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) { heartbeat(); if (S.open) markRead(); }
    });
    window.addEventListener("pagehide", function () { if (S.me && window.firebaseSet && window.db) { try { window.firebaseSet(window.firebaseRef(window.db, "presence/" + nk(S.me)), null); } catch (e) { } } });

    // keyboard HP (iOS/Android): sesuaikan tinggi panel
    calcMode();
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", relayout);
      window.visualViewport.addEventListener("scroll", function () { if (S.open && S.mobile) fit(panel), fit($("cxLb")); });
    }
    window.addEventListener("resize", relayout);
    window.addEventListener("orientationchange", function () { setTimeout(relayout, 250); });
    S.onVV = relayout;

    S.wide = lsGet("cxWide") === "1"; panel.classList.toggle("cx-wide", S.wide); updateWideIcon();
    S.sound = lsGet("cxSound") !== "0";
    S.me = lsGet("chatNama") || "";
    S.lastRead = +lsGet("cxLastRead") || 0;
    var draft = lsGet("cxDraft"); if (draft) { ta.value = draft; autoGrow(); }
    updateSend();
    return true;
  }
  function hasFiles(e) { var t = e.dataTransfer && e.dataTransfer.types; if (!t) return false; for (var i = 0; i < t.length; i++) if (t[i] === "Files") return true; return false; }

  /* ---------- buka / tutup ---------- */
  function openChat() {
    var panel = $("chatPanel"); if (!panel) return;
    S.unreadFrom = S.lastRead;
    S.open = true; setOpenFlag(true);
    panel.classList.add("open"); panel.setAttribute("aria-hidden", "false");
    document.body.classList.add("cx-open");
    calcMode();
    if (isMobile()) { document.documentElement.classList.add("cx-lock"); pushHist(); }
    fit(panel);
    var b = $("chatBadge"); if (b) b.style.display = "none";
    S.unread = 0; setBadge(0);
    if (!S.me && S.started) showOnboard(false);
    S.firstRender = true;
    render();
    // gulir ke "pesan baru" bila ada, kalau tidak ke bawah
    setTimeout(function () {
      var d = panel.querySelector(".cx-unread");
      if (d) { var box = $("chatMessages"); box.scrollTop = Math.max(0, d.offsetTop - 60); onScroll(); } else scrollBottom(false);
      markRead();
    }, 30);
    if (!COARSE && S.me) setTimeout(function () { var t = $("cxInput"); if (t) t.focus(); }, 260);
    heartbeat();
  }
  function closeChat(fromPop) {
    var panel = $("chatPanel"); if (!panel) return;
    closePop(); closeMenu(); closePickers(); closeLightbox();
    S.open = false; setOpenFlag(false); S.unreadFrom = 0;
    panel.classList.remove("open"); panel.setAttribute("aria-hidden", "true");
    document.body.classList.remove("cx-open");
    document.documentElement.classList.remove("cx-lock");
    var ps = panel.style; ps.height = ps.top = ps.bottom = ps.left = ps.right = ps.width = ps.transform = ps.transformOrigin = "";
    toggleSearch(false);
    stopTyping();
    if (S.hs && !fromPop) { S.hs = false; try { history.back(); } catch (e) { } }
  }
  function toggleChat() { S.open ? closeChat() : openChat(); }
  function pushHist() { if (!S.hs) { try { history.pushState({ cx: 1 }, ""); S.hs = true; } catch (e) { } } }
  function toggleWide() { S.wide = !S.wide; lsSet("cxWide", S.wide ? "1" : "0"); $("chatPanel").classList.toggle("cx-wide", S.wide); updateWideIcon(); setTimeout(function () { if (S.atBottom) scrollBottom(false); }, 280); }
  function updateWideIcon() { var b = $("cxExpandBtn"); if (b) { b.innerHTML = ic(S.wide ? "shrink" : "expand"); b.title = S.wide ? "Perkecil" : "Perbesar"; } }

  /* ---------- badge ---------- */
  function setBadge(n) {
    var b = $("chatBadge"); if (!b) return;
    if (n > 0) { b.style.display = "flex"; b.textContent = n > 99 ? "99+" : n; b.classList.add("pulse"); }
    else { b.style.display = "none"; b.classList.remove("pulse"); }
  }

  /* ==========================================================================
     DATA REAL TIME
     ========================================================================== */
  function startData() {
    var r = raw();
    if (r && r.onValue) {
      try {
        r.onValue(r.ref(window.db, "chatGlobal"), function (s) { S.rt = true; onMsgs(s.exists() ? s.val() : {}); }, function () { S.rt = false; fallbackPoll(); });
        r.onValue(r.ref(window.db, "chatPin"), function (s) { S.pin = s.exists() ? s.val() : null; renderPin(); }, function () { });
        r.onValue(r.ref(window.db, "typing"), function (s) { S.typing = s.exists() ? s.val() : {}; renderSub(); }, function () { });
        r.onValue(r.ref(window.db, "presence"), function (s) { S.pres = s.exists() ? s.val() : {}; renderSub(); }, function () { });
        r.onValue(r.ref(window.db, ".info/connected"), function (s) { S.conn = s.val() === true; renderSub(); }, function () { });
        return;
      } catch (e) { }
    }
    fallbackPoll();
  }
  function fallbackPoll() {
    if (S.poll || !window.firebaseGet || !window.db) return;
    var go = function () {
      if (!S.open && Date.now() - (S.lastPoll || 0) < 30000) return;
      if (document.hidden) return;
      S.lastPoll = Date.now();
      window.firebaseGet(window.firebaseRef(window.db, "chatGlobal")).then(function (s) { onMsgs(s.exists() ? s.val() : {}); }).catch(function () { });
    };
    go(); S.poll = setInterval(go, 5000);
  }

  function saveCache() {
    if (S.cacheT) return;
    S.cacheT = setTimeout(function () {
      S.cacheT = 0;
      try {
        var o = {}; S.ids.slice(-60).forEach(function (k) { var m = S.msgs[k]; o[k] = { nama: m.nama, pesan: m.pesan, waktu: m.waktu, replyTo: m.replyTo, img: m.img ? { w: m.img.w, h: m.img.h } : undefined, edited: m.edited }; });
        var j = JSON.stringify(o); if (j.length < 120000) lsSet("cxCache", j);
      } catch (e) { }
    }, 3000);
  }
  function onMsgs(d, fromCache) {
    var first = !S.synced; if (!fromCache) S.synced = true; S.loaded = true;
    S.msgs = d && typeof d === "object" ? d : {};
    var ids = Object.keys(S.msgs).filter(function (k) { var m = S.msgs[k]; return m && typeof m === "object" && m.waktu; });
    ids.sort(function (a, b) { return (S.msgs[a].waktu - S.msgs[b].waktu) || (a < b ? -1 : 1); });
    S.ids = ids;
    Object.keys(S.pend).forEach(function (k) { if (S.msgs[k]) delete S.pend[k]; });

    var fresh = [];
    ids.forEach(function (k) { if (!S.known[k]) { S.known[k] = 1; if (!first) fresh.push(k); } });
    var newest = ids.length ? S.msgs[ids[ids.length - 1]].waktu : 0;
    if (first && !S.lastRead) { S.lastRead = newest; lsSet("cxLastRead", String(newest)); }

    var others = fresh.filter(function (k) { return S.msgs[k].nama !== S.me; });
    if (others.length && (!S.open || document.hidden)) notify(others);
    if (!S.open) {
      S.unread = ids.filter(function (k) { return S.msgs[k].nama !== S.me && S.msgs[k].waktu > S.lastRead; }).length;
      setBadge(S.unread);
    }
    var wasBottom = S.atBottom;
    render();
    if (S.open) {
      if (wasBottom) { scrollBottom(!first); markRead(); }
      else if (others.length) { S.newBelow += others.length; updateJump(); }
    }
    if (!fromCache) saveCache();
    if (!fromCache && !S.prunedOnce && S.me && ids.length) { S.prunedOnce = true; setTimeout(prune, 4000); }
  }

  function notify(keys) {
    if (S.sound) beep();
    if (window.showOSNotification) {
      try {
        var lines = keys.slice(-3).map(function (k) { var m = S.msgs[k]; return "<b>" + esc(m.nama) + "</b>: " + esc(preview(m)).substring(0, 60); });
        window.showOSNotification({ kind: "chat", title: "Chat Grup Real Time", lines: lines, onClick: function () { openChat(); } });
      } catch (e) { }
    }
  }
  function beep() {
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      var ctx = S.ac || (S.ac = new C()); if (ctx.state === "suspended") ctx.resume();
      var o = ctx.createOscillator(), g = ctx.createGain(); o.connect(g); g.connect(ctx.destination);
      o.type = "sine"; o.frequency.setValueAtTime(880, ctx.currentTime); o.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + .09);
      g.gain.setValueAtTime(.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.14, ctx.currentTime + .02); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .28);
      o.start(); o.stop(ctx.currentTime + .3);
    } catch (e) { }
  }

  function markRead() {
    if (!S.open || document.hidden) return;
    var newest = S.ids.length ? S.msgs[S.ids[S.ids.length - 1]].waktu : 0;
    if (newest > S.lastRead) { S.lastRead = newest; lsSet("cxLastRead", String(newest)); }
    S.unread = 0; setBadge(0);
  }

  /* kebersihan data (diam-diam; gagal tidak masalah) */
  function prune() {
    try {
      var r = raw(), now = Date.now(), n = 0;
      S.ids.forEach(function (k) {
        var m = S.msgs[k];
        if (m && m.img && now - m.waktu > IMG_TTL && n < 8) { n++; S.gone[k] = 1; markGone(null, k); if (r) r.set(r.ref(window.db, "chatImg/" + k), null).catch(function () { }); }
      });
      if (S.ids.length > MAX_KEEP) {
        var cut = S.ids.slice(0, Math.min(S.ids.length - (MAX_KEEP - 50), 80));
        cut.forEach(function (k) {
          window.firebaseSet(window.firebaseRef(window.db, "chatGlobal/" + k), null).catch(function () { });
          if (S.msgs[k] && S.msgs[k].img && r) r.set(r.ref(window.db, "chatImg/" + k), null).catch(function () { });
        });
      }
    } catch (e) { }
  }

  /* ==========================================================================
     RENDER
     ========================================================================== */
  function allIds() {
    var ids = S.ids.slice(-MAX_SHOW);
    var p = Object.keys(S.pend).filter(function (k) { return !S.msgs[k]; }).sort(function (a, b) { return S.pend[a].waktu - S.pend[b].waktu; });
    return ids.concat(p);
  }
  function getMsg(id) { return S.msgs[id] || S.pend[id]; }

  function sigOf(id, m) {
    var st = !S.msgs[id] ? (m._st || "sending") : "ok";
    return [m.nama, m.pesan, m.edited || 0, JSON.stringify(m.rx || 0), m.replyTo ? (m.replyTo.id || "") + (m.replyTo.pesan || "") : "", m.img ? 1 : 0, st, S.me === m.nama ? 1 : 0, mentionsMe(m) ? 1 : 0, S.pin && S.pin.id === id ? 1 : 0].join("\u0001");
  }
  function mentionsMe(m) { return !!(S.me && m.nama !== S.me && m.pesan && new RegExp("@" + S.me.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\w])", "i").test(m.pesan)); }

  function rowHTML(id, m) {
    var mine = m.nama === S.me, h = hue(m.nama);
    var st = !S.msgs[id] ? (m._st || "sending") : "ok";
    var html = "";
    if (!mine) html += '<div class="cx-av" style="--h:' + h + '" aria-hidden="true">' + esc(initials(m.nama)) + "</div>";
    html += '<div class="cx-bub' + (m.img ? " cx-hasimg" : "") + (m.img && !m.pesan ? " ionly" : "") + '"><div class="cx-name" style="--h:' + h + '">' + esc(m.nama) + "</div>";
    if (m.replyTo) {
      var rp = m.replyTo.img && !m.replyTo.pesan ? (NOEMO ? "[Foto]" : "📷 Foto") : (m.replyTo.pesan || "");
      html += '<button type="button" class="cx-quote"' + (m.replyTo.id ? ' data-jump="' + esc(m.replyTo.id) + '"' : "") + "><b>" + esc(m.replyTo.nama) + "</b><span>" + esc(String(rp).substring(0, 90)) + "</span></button>";
    }
    if (m.img) {
      var w = clamp(+m.img.w || 4, 1, 4000), hh = clamp(+m.img.h || 3, 1, 4000);
      html += '<button type="button" class="cx-img" data-img="' + esc(id) + '" style="aspect-ratio:' + w + " / " + hh + '" aria-label="Buka foto">' +
        (m.img.t ? '<img class="cx-tn" alt="" src="' + esc(m.img.t) + '">' : "") + '<img class="cx-fl" alt="Foto dari ' + esc(m.nama) + '" decoding="async"><span class="cx-spin"></span>' +
        '<span class="cx-gone" hidden>' + ic("image") + " Foto sudah kedaluwarsa</span></button>";
    }
    if (m.pesan) html += '<div class="cx-txt">' + fmt(m.pesan) + "</div>";
    var rx = m.rx && typeof m.rx === "object" ? m.rx : null;
    if (rx) {
      var chips = "";
      Object.keys(rx).forEach(function (e) {
        var who = rx[e] && typeof rx[e] === "object" ? Object.keys(rx[e]) : []; if (!who.length) return;
        var me = who.indexOf(nk(S.me)) > -1;
        chips += '<button type="button" class="cx-rx' + (me ? " mine" : "") + '" data-rx="' + esc(e) + '" title="' + esc(who.join(", ").replace(/_/g, " ")) + '">' + esc(e) + " <b>" + who.length + "</b></button>";
      });
      if (chips) html += '<div class="cx-rxs">' + chips + "</div>";
    }
    var tick = !mine ? "" : (st === "ok" ? ic("check2") : (st === "failed" ? ic("alert") : ic("clock")));
    html += '<div class="cx-meta">' + (m.edited ? '<span class="cx-ed">diedit</span>' : "") + "<time>" + timeStr(m.waktu) + "</time>" + tick + "</div>";
    if (st === "failed") html += '<button type="button" class="cx-retry" data-retry="' + esc(id) + '">Gagal terkirim · Ketuk untuk kirim ulang</button>';
    html += "</div>";
    html += '<button type="button" class="cx-more" aria-label="Aksi pesan" tabindex="-1">' + ic("more", "cx-fill") + "</button>";
    html += '<span class="cx-swipe-ic">' + ic("reply") + "</span>";
    return html;
  }

  function rowEl(id, m) {
    var sig = sigOf(id, m), old = S.nodes[id];
    if (old && old._sig === sig) return old;
    var n = el("div", "cx-row " + (m.nama === S.me ? "me" : "other"), rowHTML(id, m));
    n.dataset.id = id; n._sig = sig;
    if (!S.firstRender && !old && S.loaded) n.classList.add("cx-new");
    if (mentionsMe(m)) n.classList.add("cx-mentioned");
    if (!S.msgs[id]) n.classList.add(m._st === "failed" ? "cx-failed" : "cx-sending");
    S.nodes[id] = n;
    var im = n.querySelector(".cx-img"); if (im) { if (S.gone[id]) markGone(n, id); else if (S.imgs[id]) applyImg(id, n); else observe(im); }
    return n;
  }

  function render() {
    var box = $("chatMessages"); if (!box) return;
    if (!S.loaded) {
      if (!box.querySelector(".cx-skel")) box.innerHTML = '<div class="cx-skel"><i></i><i></i><i></i><i></i></div>';
      return;
    }
    var sk = box.querySelector(".cx-skel"); if (sk) sk.remove();
    var ids = allIds(), want = [];
    if (!ids.length) {
      var e = S.nodes.__empty || (S.nodes.__empty = el("div", "cx-empty", '<div class="cx-eic">' + ic("chat") + "</div><b>Belum ada pesan</b><span>Mulai percakapan pertama di grup real time ini. Foto, balasan, dan reaksi siap dipakai.</span>"));
      want.push(e);
    } else {
      var lastDay = "", prev = null, placed = false, rows = [];
      ids.forEach(function (id) {
        var m = getMsg(id), dk = dayKey(m.waktu);
        if (dk !== lastDay) {
          var dn = S.nodes["d:" + dk] || (S.nodes["d:" + dk] = el("div", "cx-day")); dn.textContent = dayLabel(m.waktu);
          want.push(dn); lastDay = dk; prev = null;
        }
        if (S.unreadFrom && !placed && m.nama !== S.me && m.waktu > S.unreadFrom) {
          var un = S.nodes.__unread || (S.nodes.__unread = el("div", "cx-unread", "Pesan baru")); want.push(un); placed = true; prev = null;
        }
        var row = rowEl(id, m);
        var cont = !!(prev && prev.nama === m.nama && (m.waktu - prev.waktu) < 300000);
        row._cont = cont; want.push(row); rows.push(row); prev = m;
      });
      for (var i = 0; i < want.length; i++) {
        var w = want[i]; if (!w.classList || !w.classList.contains("cx-row")) continue;
        var nx = want[i + 1];
        w.classList.toggle("cx-cont", !!w._cont);
        w.classList.toggle("cx-last", !(nx && nx.classList && nx.classList.contains("cx-row") && nx._cont));
      }
    }
    // rekonsiliasi DOM (hanya ubah yang berbeda)
    for (var j = 0; j < want.length; j++) { if (box.children[j] !== want[j]) box.insertBefore(want[j], box.children[j] || null); }
    while (box.children.length > want.length) box.removeChild(box.lastChild);
    // bersihkan cache node yang sudah tidak ada
    Object.keys(S.nodes).forEach(function (k) { if (k.indexOf("__") === 0) return; var n = S.nodes[k]; if (n && !n.parentNode) delete S.nodes[k]; });
    S.firstRender = false;
    applySearch();
    renderPin(); renderSub();
  }

  /* ---------- scroll ---------- */
  function onScroll() {
    var b = $("chatMessages"); if (!b) return;
    S.atBottom = b.scrollHeight - b.scrollTop - b.clientHeight < 90;
    if (S.atBottom) { S.newBelow = 0; markRead(); }
    updateJump();
  }
  function updateJump() {
    var j = $("cxJump"); if (!j) return;
    j.hidden = S.atBottom;
    j.classList.toggle("has", S.newBelow > 0);
    var n = $("cxJumpN"); if (n) n.textContent = S.newBelow > 99 ? "99+" : S.newBelow;
  }
  function scrollBottom(smooth) {
    var b = $("chatMessages"); if (!b) return;
    var go = function () { try { b.scrollTo({ top: b.scrollHeight, behavior: smooth ? "smooth" : "auto" }); } catch (e) { b.scrollTop = b.scrollHeight; } };
    go(); requestAnimationFrame(go);
    S.atBottom = true; S.newBelow = 0; updateJump();
  }
  function jumpTo(id) {
    var n = S.nodes[id];
    if (!n || !n.parentNode) { toast("Pesan lama tidak tersedia"); return; }
    try { n.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { n.scrollIntoView(); }
    n.classList.remove("cx-flash"); void n.offsetWidth; n.classList.add("cx-flash");
    setTimeout(function () { n.classList.remove("cx-flash"); }, 1500);
  }

  /* ---------- header: online / mengetik / koneksi ---------- */
  function renderSub() {
    var s = $("chatOnlineSub"), live = $("cxLive"), dots = $("cxDots"); if (!s) return;
    var now = Date.now(), typers = Object.keys(S.typing || {}).filter(function (k) { return k !== nk(S.me) && now - (+S.typing[k] || 0) < 5000; });
    var on = Object.keys(S.pres || {}).filter(function (k) { var v = S.pres[k]; return v && v.ts && now - v.ts < 120000; });
    if (S.me && on.indexOf(nk(S.me)) < 0) on.push(nk(S.me));
    if (live) live.classList.toggle("off", !S.conn);
    if (typers.length) {
      s.textContent = typers.slice(0, 2).join(", ").replace(/_/g, " ") + (typers.length > 2 ? " dan lainnya" : "") + " sedang mengetik";
      if (dots) dots.hidden = false;
    } else {
      if (dots) dots.hidden = true;
      var pend = 0; try { pend = window.OfflineSync ? window.OfflineSync.pending() : 0; } catch (e) { }
      s.textContent = !S.conn ? ("Offline" + (pend ? " · " + pend + " menunggu kirim" : "")) : (S.loaded ? ("Real Time · " + Math.max(1, on.length) + " online") : "Menghubungkan…");
    }
  }

  /* ---------- sematan ---------- */
  function renderPin() {
    var bar = $("cxPin"); if (!bar) return;
    if (!S.pin || !S.pin.pesan && !S.pin.img) { bar.hidden = true; return; }
    bar.hidden = false;
    $("cxPinWho").textContent = "Disematkan · " + (S.pin.nama || "");
    $("cxPinTx").textContent = S.pin.img && !S.pin.pesan ? (NOEMO ? "[Foto]" : "📷 Foto") : S.pin.pesan;
  }
  function setPin(m, id) {
    if (!window.firebaseSet) return;
    var val = m ? { id: id, nama: m.nama, pesan: String(m.pesan || "").slice(0, 120), img: !!m.img, by: S.me, ts: Date.now() } : null;
    var before = S.pin;
    S.pin = val; renderPin();
    window.firebaseSet(window.firebaseRef(window.db, "chatPin"), val).catch(function () {
      S.pin = before; renderPin();   /* jangan tampilkan sematan yang sebenarnya tidak tersimpan */
      toast("Gagal menyematkan — tambahkan aturan chatPin di Firebase");
    });
  }

  /* ---------- pencarian ---------- */
  function toggleSearch(force) {
    var bar = $("cxSearch"); if (!bar) return;
    var show = force == null ? bar.hidden : force;
    bar.hidden = !show; $("chatMessages").classList.toggle("cx-searching", !!show && !!S.search);
    if (show) { setTimeout(function () { $("cxSearchInput").focus(); }, 30); }
    else { $("cxSearchInput").value = ""; S.search = ""; applySearch(); }
  }
  function applySearch() {
    var q = S.search, box = $("chatMessages"); if (!box) return;
    box.classList.toggle("cx-searching", !!q);
    var n = 0, rows = box.querySelectorAll(".cx-row");
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i], m = getMsg(r.dataset.id), hit = !q || (m && ((m.pesan || "").toLowerCase().indexOf(q) > -1 || (m.nama || "").toLowerCase().indexOf(q) > -1));
      r.hidden = !hit; if (q && hit) n++;
    }
    var c = $("cxCount"); if (c) c.textContent = q ? n + " cocok" : "";
  }

  /* ==========================================================================
     FOTO
     ========================================================================== */
  function observe(node) {
    if (!("IntersectionObserver" in window)) { loadImg(node.dataset.img); return; }
    if (!S.io) S.io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { S.io.unobserve(en.target); loadImg(en.target.dataset.img); } });
    }, { root: $("chatMessages"), rootMargin: "400px 0px" });
    S.io.observe(node);
  }
  function applyImg(id, node) {
    node = node || S.nodes[id]; if (!node) return;
    var b = node.querySelector(".cx-img"), f = node.querySelector(".cx-fl"); if (!b || !f) return;
    if (S.imgs[id]) { if (f.getAttribute("src") !== S.imgs[id]) f.src = S.imgs[id]; f.onload = function () { b.classList.add("ok"); }; if (f.complete && f.naturalWidth) b.classList.add("ok"); }
  }
  function markGone(node, id) {
    node = node || S.nodes[id]; if (!node) return;
    var b = node.querySelector(".cx-img"); if (!b) return;
    b.classList.add("gone"); b.disabled = true; var g = b.querySelector(".cx-gone"); if (g) g.hidden = false;
  }
  function cacheOpen() { return ("caches" in window) ? caches.open("cx-img-v1") : Promise.reject(); }
  function cacheGet(id) { return cacheOpen().then(function (c) { return c.match("/__cx/" + id); }).then(function (r) { return r ? r.text() : null; }).catch(function () { return null; }); }
  function cachePut(id, v) {
    cacheOpen().then(function (c) {
      c.put("/__cx/" + id, new Response(v));
      return c.keys().then(function (ks) { if (ks.length > 80) for (var i = 0; i < ks.length - 80; i++) c.delete(ks[i]); });
    }).catch(function () { });
  }
  function remember(id, v) {
    S.imgs[id] = v; S.imgOrder.push(id);
    if (S.imgOrder.length > 40) { var d = S.imgOrder.shift(); if (d !== id && !S.pend[d]) delete S.imgs[d]; }
  }
  function loadImg(id) {
    if (!id || S.imgs[id] || S.gone[id]) { if (S.imgs[id]) applyImg(id); return; }
    if (S.imgQ.indexOf(id) < 0) S.imgQ.push(id);
    pumpImg();
  }
  function pumpImg() {
    while (S.imgBusy < 2 && S.imgQ.length) {
      (function (id) {
        S.imgBusy++;
        var done = function () { S.imgBusy--; pumpImg(); };
        cacheGet(id).then(function (v) {
          if (v) return v;
          var r = raw(); if (!r) throw new Error("offline");
          return r.get(r.ref(window.db, "chatImg/" + id)).then(function (s) {
            if (!s.exists()) { S.gone[id] = 1; return null; }
            var val = s.val(); cachePut(id, val); return val;
          });
        }).then(function (v) {
          if (v) { remember(id, v); applyImg(id); if (S.lbId === id) openLightbox(id); }
          else if (S.gone[id]) markGone(null, id);
        }).catch(function () {
          var n = S.nodes[id]; if (n) { var b = n.querySelector(".cx-img"); if (b) { var sp = b.querySelector(".cx-spin"); if (sp) sp.style.display = "none"; } }
        }).then(done, done);
      })(S.imgQ.shift());
    }
  }

  function addFiles(list) {
    if (!list || !list.length) return;
    if (!raw()) { toast("Kirim foto butuh koneksi internet"); return; }
    var arr = Array.prototype.slice.call(list).filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name || ""); });
    if (!arr.length) { toast("File bukan foto"); return; }
    if (S.files.length + arr.length > MAX_PHOTOS) { toast("Maksimal " + MAX_PHOTOS + " foto sekali kirim"); arr = arr.slice(0, Math.max(0, MAX_PHOTOS - S.files.length)); }
    arr.forEach(function (f) {
      if (f.size > 30 * 1048576) { toast("Foto terlalu besar (maks 30 MB)"); return; }
      var item = { key: Math.random().toString(36).slice(2), state: "work", url: URL.createObjectURL(f) };
      S.files.push(item); renderFiles();
      compress(f).then(function (r) { item.full = r.full; item.w = r.w; item.h = r.h; item.t = r.t; item.state = "ready"; item.prev = r.t; renderFiles(); updateSend(); })
        .catch(function () { item.state = "bad"; toast("Foto tidak bisa dibaca"); renderFiles(); setTimeout(function () { removeFile(item.key); }, 900); });
    });
    updateSend();
    if (!COARSE) $("cxInput").focus();
  }
  function removeFile(key) {
    S.files = S.files.filter(function (f) { if (f.key === key && f.url) { try { URL.revokeObjectURL(f.url); } catch (e) { } } return f.key !== key; });
    renderFiles(); updateSend();
  }
  function renderFiles() {
    var box = $("cxFiles"); if (!box) return;
    if (!S.files.length) { box.hidden = true; box.innerHTML = ""; $("cxInput").placeholder = "Ketik pesan…"; return; }
    box.hidden = false;
    box.innerHTML = S.files.map(function (f) {
      return '<div class="cx-file ' + (f.state === "ready" ? "ready" : f.state === "bad" ? "bad" : "") + '"><img alt="" src="' + esc(f.url) + '"><span class="cx-spin"></span><button type="button" data-rmf="' + f.key + '" aria-label="Hapus foto">' + ic("x") + "</button></div>";
    }).join("") + '<div class="cx-file-hint">' + S.files.length + " foto · tulis keterangan lalu kirim</div>";
    $("cxInput").placeholder = "Tambah keterangan foto…";
    Array.prototype.forEach.call(box.querySelectorAll("[data-rmf]"), function (b) { b.addEventListener("click", function () { removeFile(b.dataset.rmf); }); });
  }
  function compress(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        try {
          var w = im.naturalWidth, h = im.naturalHeight; if (!w || !h) throw new Error("size");
          var sc = Math.min(1, 1280 / Math.max(w, h)), cw = Math.round(w * sc), ch = Math.round(h * sc);
          var c = document.createElement("canvas"), x = c.getContext("2d"), mime = WEBP ? "image/webp" : "image/jpeg";
          var draw = function () { c.width = cw; c.height = ch; x.fillStyle = "#fff"; x.fillRect(0, 0, cw, ch); x.drawImage(im, 0, 0, cw, ch); };
          draw(); var q = .74, out = c.toDataURL(mime, q), g = 0;
          while (out.length > MAX_B64 && g++ < 6) { if (q > .46) q -= .1; else { cw = Math.round(cw * .85); ch = Math.round(ch * .85); draw(); } out = c.toDataURL(mime, q); }
          var ts = Math.min(1, 28 / Math.max(w, h)), tw = Math.max(1, Math.round(w * ts)), th = Math.max(1, Math.round(h * ts));
          var tc = document.createElement("canvas"); tc.width = tw; tc.height = th; var tx = tc.getContext("2d"); tx.drawImage(im, 0, 0, tw, th);
          var thumb = tc.toDataURL("image/jpeg", .5);
          URL.revokeObjectURL(u); res({ full: out, w: cw, h: ch, t: thumb });
        } catch (e) { URL.revokeObjectURL(u); rej(e); }
      };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("decode")); };
      im.src = u;
    });
  }

  /* lightbox */
  function openLightbox(id) {
    var m = getMsg(id); if (!m) return;
    S.lbId = id; var old = $("cxLb"); if (old) old.remove();
    var v = S.imgs[id];
    var lb = el("div", "cx-lb"); lb.id = "cxLb"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-label", "Foto");
    lb.innerHTML = '<div class="cx-lb-top"><div class="cx-lb-who"><b>' + esc(m.nama) + "</b><span>" + esc(dayLabel(m.waktu)) + " · " + timeStr(m.waktu) + "</span></div>" +
      (v ? '<a class="cx-ib" id="cxLbDl" title="Simpan foto" download="' + esc("chat-" + nk(m.nama) + "-" + m.waktu + (v.indexOf("image/webp") > 4 ? ".webp" : ".jpg")) + '" href="' + esc(v) + '">' + ic("download") + "</a>" : "") +
      '<button type="button" class="cx-ib" id="cxLbX" aria-label="Tutup">' + ic("x") + '</button></div><div class="cx-lb-stage" id="cxLbStage">' +
      (v ? '<img alt="Foto" src="' + esc(v) + '">' : '<div class="cx-lb-load"></div>') + "</div>";
    document.body.appendChild(lb); fit(lb);
    lb.querySelector("#cxLbX").addEventListener("click", closeLightbox);
    var st = lb.querySelector("#cxLbStage");
    st.addEventListener("click", function (e) { if (e.target.tagName === "IMG") st.classList.toggle("zoom"); else closeLightbox(); });
    if (!v) loadImg(id);
  }
  function closeLightbox() { var l = $("cxLb"); if (l) l.remove(); S.lbId = null; }

  /* ==========================================================================
     KIRIM / EDIT / HAPUS / REAKSI
     ========================================================================== */
  function autoGrow() { var t = $("cxInput"); if (!t) return; t.style.height = "auto"; t.style.height = Math.min(128, t.scrollHeight + 2) + "px"; }
  function updateSend() {
    var b = $("cxSend"), t = $("cxInput"); if (!b || !t) return;
    var busy = S.files.some(function (f) { return f.state === "work"; });
    var has = t.value.trim().length > 0 || S.files.some(function (f) { return f.state === "ready"; });
    b.disabled = !has || busy;
  }
  function onInput() {
    autoGrow(); updateSend();
    lsSet("cxDraft", S.editId ? null : $("cxInput").value || null);
    if (!S.me || !window.firebaseSet || !window.db || S.editId) return;
    var now = Date.now();
    if ($("cxInput").value && now - S.lastTypeW > 2000) { S.lastTypeW = now; try { window.firebaseSet(window.firebaseRef(window.db, "typing/" + nk(S.me)), now); } catch (e) { } }
    clearTimeout(S.typeT); S.typeT = setTimeout(stopTyping, 3000);
  }
  function stopTyping() {
    clearTimeout(S.typeT); S.lastTypeW = 0;
    if (S.me && window.firebaseSet && window.db) { try { window.firebaseSet(window.firebaseRef(window.db, "typing/" + nk(S.me)), null); } catch (e) { } }
  }
  function cancelCompose() {
    S.replyTo = null; S.editId = null;
    $("cxReply").hidden = true; $("cxInput").value = lsGet("cxDraft") || ""; autoGrow(); updateSend();
  }
  function setReply(id) {
    var m = getMsg(id); if (!m) return;
    S.editId = null; S.replyTo = { id: id, nama: m.nama, pesan: String(m.pesan || "").slice(0, 120), img: !!m.img };
    showComposeBar("reply", "Membalas " + m.nama, preview(m));
    $("cxInput").focus();
  }
  function startEdit(id) {
    var m = getMsg(id); if (!m || m.nama !== S.me) return;
    S.replyTo = null; S.editId = id;
    showComposeBar("edit", "Mengedit pesan", preview(m));
    var t = $("cxInput"); t.value = m.pesan || ""; autoGrow(); updateSend(); t.focus();
  }
  function showComposeBar(kind, title, text) {
    var bar = $("cxReply"); bar.hidden = false;
    $("cxReplyIc").innerHTML = ic(kind === "edit" ? "edit" : "reply");
    $("cxReplyName").textContent = title; $("cxReplyText").textContent = text;
  }

  function ensureName(cb) { if (S.me) return cb(); showOnboard(false, cb); }

  function send() {
    var ta = $("cxInput"), text = ta.value.trim();
    if (S.editId) return saveEdit(text);
    var ready = S.files.filter(function (f) { return f.state === "ready"; });
    if (S.files.some(function (f) { return f.state === "work"; })) { toast("Tunggu, foto sedang disiapkan…"); return; }
    if (!text && !ready.length) return;
    ensureName(function () {
      if (ready.length) sendPhotos(ready, text); else sendText(text);
      ta.value = ""; lsSet("cxDraft", null); autoGrow(); updateSend(); stopTyping();
      var b = $("cxSend"); b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); vib(8);
    });
  }
  function takeReply() {
    var r = S.replyTo; S.replyTo = null; $("cxReply").hidden = true;
    return r ? { id: r.id, nama: r.nama, pesan: r.pesan, img: r.img || null } : null;
  }
  function sendText(text) {
    var id = newId(), msg = { nama: S.me, pesan: text.slice(0, 1000), waktu: Date.now() }, rp = takeReply();
    if (rp) { if (!rp.img) delete rp.img; msg.replyTo = rp; }
    S.pend[id] = Object.assign({ _st: "sending" }, msg);
    S.atBottom = true; render(); scrollBottom(true);
    writeMsg(id, msg);
  }
  function writeMsg(id, msg) {
    window.firebaseSet(window.firebaseRef(window.db, "chatGlobal/" + id), msg).then(function () {
      if (!S.rt) { S.lastPoll = 0; fallbackPollOnce(); }
    }).catch(function () {
      if (S.pend[id]) { S.pend[id]._st = "failed"; S.pend[id]._msg = msg; render(); }
      toast("Pesan gagal terkirim");
    });
    renderSub();
  }
  function fallbackPollOnce() { if (window.firebaseGet && window.db) window.firebaseGet(window.firebaseRef(window.db, "chatGlobal")).then(function (s) { onMsgs(s.exists() ? s.val() : {}); }).catch(function () { }); }

  function sendPhotos(items, caption) {
    var r = raw(); if (!r) { toast("Kirim foto butuh koneksi internet"); return; }
    var rp = takeReply();
    S.files.forEach(function (f) { try { URL.revokeObjectURL(f.url); } catch (e) { } });
    S.files = []; renderFiles();
    items.forEach(function (it, i) {
      var id = newId() + i, msg = { nama: S.me, pesan: i === 0 ? caption.slice(0, 500) : "", waktu: Date.now() + i, img: { w: it.w, h: it.h, t: it.t } };
      if (i === 0 && rp) { if (!rp.img) delete rp.img; msg.replyTo = rp; }
      remember(id, it.full);
      S.pend[id] = Object.assign({ _st: "sending" }, msg);
      S.atBottom = true; render(); scrollBottom(true);
      r.set(r.ref(window.db, "chatImg/" + id), it.full).then(function () {
        return window.firebaseSet(window.firebaseRef(window.db, "chatGlobal/" + id), msg);
      }).then(function () { if (!S.rt) fallbackPollOnce(); }).catch(function (e) {
        r.set(r.ref(window.db, "chatImg/" + id), null).catch(function () { });
        if (S.pend[id]) { S.pend[id]._st = "failed"; S.pend[id]._msg = null; S.pend[id]._fail = "img"; render(); }
        var denied = e && /permission|denied/i.test(String(e.code || e.message || ""));
        toast(denied ? "Foto ditolak server — cek aturan Firebase (chatImg)" : "Foto gagal terkirim");
      });
    });
  }
  function retry(id) {
    var m = S.pend[id]; if (!m) return;
    if (m._fail === "img") { delete S.pend[id]; render(); toast("Pilih ulang fotonya"); return; }
    if (m._msg) { m._st = "sending"; render(); writeMsg(id, m._msg); }
  }
  function saveEdit(text) {
    var id = S.editId, m = S.msgs[id]; if (!m) { cancelCompose(); return; }
    if (!text && !m.img) { toast("Pesan tidak boleh kosong"); return; }
    S.editId = null; $("cxReply").hidden = true;
    $("cxInput").value = ""; autoGrow(); updateSend();
    if (text === (m.pesan || "")) return;
    var now = Date.now(); m.pesan = text.slice(0, 1000); m.edited = now; render();
    window.firebaseSet(window.firebaseRef(window.db, "chatGlobal/" + id + "/pesan"), m.pesan).then(function () {
      return window.firebaseSet(window.firebaseRef(window.db, "chatGlobal/" + id + "/edited"), now);
    }).catch(function () { toast("Gagal menyimpan perubahan"); fallbackPollOnce(); });
  }
  function delMsg(id) {
    var m = getMsg(id); if (!m) return;
    delete S.msgs[id]; delete S.pend[id]; S.ids = S.ids.filter(function (k) { return k !== id; }); render();
    window.firebaseSet(window.firebaseRef(window.db, "chatGlobal/" + id), null).catch(function () { toast("Gagal menghapus"); fallbackPollOnce(); });
    var r = raw(); if (m.img && r) r.set(r.ref(window.db, "chatImg/" + id), null).catch(function () { });
    if (S.pin && S.pin.id === id) setPin(null);
    toast("Pesan dihapus");
  }
  function react(id, e) {
    var m = S.msgs[id]; if (!m) return;
    if (!S.me) { ensureName(function () { react(id, e); }); return; }
    var k = nk(S.me); m.rx = m.rx || {}; m.rx[e] = m.rx[e] || {};
    var had = !!m.rx[e][k]; if (had) delete m.rx[e][k]; else m.rx[e][k] = 1;
    if (!Object.keys(m.rx[e]).length) delete m.rx[e];
    render(); vib(6);
    window.firebaseSet(window.firebaseRef(window.db, "chatGlobal/" + id + "/rx/" + e + "/" + k), had ? null : 1).catch(function () { toast("Reaksi gagal"); fallbackPollOnce(); });
  }

  /* ==========================================================================
     INTERAKSI PESAN: klik, tekan lama, geser untuk balas, menu aksi
     ========================================================================== */
  function onMsgClick(e) {
    var t = e.target, row = t.closest && t.closest(".cx-row"); if (!row) return;
    var id = row.dataset.id, b;
    if ((b = t.closest(".cx-rx"))) { react(id, b.dataset.rx); return; }
    if ((b = t.closest(".cx-quote")) && b.dataset.jump) { jumpTo(b.dataset.jump); return; }
    if ((b = t.closest(".cx-retry"))) { retry(id); return; }
    if ((b = t.closest(".cx-img"))) { if (!b.classList.contains("gone")) openLightbox(id); return; }
    if ((b = t.closest(".cx-more"))) { var r = b.getBoundingClientRect(); openActions(id, r.left, r.top); return; }
  }
  function wireTouch(box) {
    var sx = 0, sy = 0, row = null, bub = null, lp = 0, moved = false, swiped = false, dx = 0;
    box.addEventListener("touchstart", function (e) {
      var b = e.target.closest && e.target.closest(".cx-bub"); if (!b || e.touches.length > 1) return;
      bub = b; row = b.parentNode; sx = e.touches[0].clientX; sy = e.touches[0].clientY; moved = false; swiped = false; dx = 0;
      clearTimeout(lp);
      lp = setTimeout(function () { if (!moved && row) { vib(14); openActions(row.dataset.id, sx, sy); row = null; } }, 430);
    }, { passive: true });
    box.addEventListener("touchmove", function (e) {
      if (!row) return;
      var fz = S.f || 1, x = (e.touches[0].clientX - sx) / fz, y = (e.touches[0].clientY - sy) / fz;   /* bagi skala agar jarak geser sama di mode "Situs desktop" */
      if (!moved && (Math.abs(x) > 8 || Math.abs(y) > 8)) { moved = true; clearTimeout(lp); }
      if (moved && Math.abs(x) > Math.abs(y) * 1.4 && x > 0) {
        dx = Math.min(x, 90); swiped = dx > 60; bub.style.transition = "none"; bub.style.transform = "translateX(" + dx + "px)"; row.classList.add("swiping");
      }
    }, { passive: true });
    var end = function () {
      clearTimeout(lp);
      if (bub) { bub.style.transition = ""; bub.style.transform = ""; }
      if (row) { row.classList.remove("swiping"); if (swiped) { vib(10); ensureName(function () { setReply(row.dataset.id); }); } }
      row = null; bub = null;
    };
    box.addEventListener("touchend", end, { passive: true });
    box.addEventListener("touchcancel", end, { passive: true });
  }

  function closePop() { var p = $("chatPanel"); if (!p) return; Array.prototype.forEach.call(p.querySelectorAll(".cx-pop, .cx-scrim, .cx-dialog"), function (n) { n.remove(); }); }
  function openActions(id, x, y) {
    var m = getMsg(id); if (!m) return;
    closePop(); closeMenu(); closePickers();
    var panel = $("chatPanel"), mine = m.nama === S.me, canDel = mine || isAdminNow(), pinned = S.pin && S.pin.id === id, ok = !!S.msgs[id];
    var myRx = {}; if (m.rx) Object.keys(m.rx).forEach(function (k) { if (m.rx[k] && m.rx[k][nk(S.me)]) myRx[k] = 1; });
    var sc = el("div", "cx-scrim"), pop = el("div", "cx-pop");
    var li = function (a, i, t, c) { return '<button type="button" data-act="' + a + '"' + (c ? ' class="' + c + '"' : "") + ">" + ic(i) + "<span>" + t + "</span></button>"; };
    pop.innerHTML = (ok ? '<div class="cx-pop-rx">' + RX.map(function (e) { return '<button type="button" data-act="rx" data-e="' + esc(e) + '" class="' + (myRx[e] ? "mine" : "") + '" aria-label="Reaksi ' + esc(e) + '">' + esc(e) + "</button>"; }).join("") + "</div>" : "") +
      '<div class="cx-pop-list">' + (ok ? li("reply", "reply", "Balas") : "") +
      (m.pesan ? li("copy", "copy", "Salin teks") : "") + (m.img && S.imgs[id] ? li("save", "download", "Simpan foto") : "") +
      (ok ? li("pin", "pin", pinned ? "Lepas sematan" : "Sematkan") : "") +
      (mine && ok ? li("edit", "edit", "Edit pesan") : "") + (canDel ? li("del", "trash", "Hapus pesan", "danger") : "") + "</div>";
    panel.appendChild(sc); panel.appendChild(pop);
    sc.addEventListener("click", closePop);
    if (!isMobile()) {
      var pr = panel.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
      pop.style.left = clamp(x - pr.left - 20, 10, pr.width - pw - 10) + "px";
      pop.style.top = clamp(y - pr.top - 10, 70, pr.height - ph - 80) + "px";
    }
    pop.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-act]"); if (!b) return;
      var a = b.dataset.act; closePop();
      if (a === "rx") react(id, b.dataset.e);
      else if (a === "reply") ensureName(function () { setReply(id); });
      else if (a === "copy") copyText(m.pesan);
      else if (a === "save") { var v = S.imgs[id], l = document.createElement("a"); l.href = v; l.download = "chat-" + m.waktu + ".jpg"; document.body.appendChild(l); l.click(); l.remove(); }
      else if (a === "pin") { if (pinned) setPin(null); else ensureName(function () { setPin(m, id); toast("Pesan disematkan"); }); }
      else if (a === "edit") startEdit(id);
      else if (a === "del") confirmBox("Hapus pesan ini?", "Pesan akan hilang untuk semua anggota grup.", "Hapus", function () { delMsg(id); });
    });
  }
  function confirmBox(title, text, okLabel, cb) {
    closePop();
    var panel = $("chatPanel"), sc = el("div", "cx-scrim"), d = el("div", "cx-dialog");
    d.innerHTML = "<b>" + esc(title) + "</b><p>" + esc(text) + '</p><div class="cx-btns"><button type="button" class="cx-btn" data-n>Batal</button><button type="button" class="cx-btn dng" data-y>' + esc(okLabel) + "</button></div>";
    panel.appendChild(sc); panel.appendChild(d);
    sc.addEventListener("click", closePop);
    d.querySelector("[data-n]").addEventListener("click", closePop);
    d.querySelector("[data-y]").addEventListener("click", function () { closePop(); cb(); });
  }
  function copyText(t) {
    var ok = function () { toast("Disalin"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, fb); else fb();
    function fb() { try { var a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); document.execCommand("copy"); a.remove(); ok(); } catch (e) { toast("Gagal menyalin"); } }
  }

  /* ---------- menu header ---------- */
  function toggleMenu() { if ($("cxMenu")) { closeMenu(); return; } closePop(); closePickers(); buildMenu(); }
  function closeMenu() { var m = $("cxMenu"); if (m) m.remove(); }
  function buildMenu() {
    var m = el("div", "cx-menu"); m.id = "cxMenu";
    m.innerHTML = '<button type="button" data-m="search">' + ic("search") + "Cari pesan</button>" +
      '<button type="button" data-m="pin">' + ic("pin") + "Lihat pesan tersemat</button>" +
      '<button type="button" data-m="sound">' + ic(S.sound ? "bell" : "bellOff") + (S.sound ? "Suara notifikasi: aktif" : "Suara notifikasi: mati") + "</button>" +
      '<button type="button" data-m="name">' + ic("user") + "Ubah nama (" + esc(S.me || "belum diatur") + ")</button>";
    $("cxHact").appendChild(m);
    m.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-m]"); if (!b) return; var a = b.dataset.m; closeMenu();
      if (a === "search") toggleSearch(true);
      else if (a === "pin") { if (S.pin && S.pin.id) jumpTo(S.pin.id); else toast("Belum ada pesan tersemat"); }
      else if (a === "sound") { S.sound = !S.sound; lsSet("cxSound", S.sound ? "1" : "0"); toast(S.sound ? "Suara aktif" : "Suara dimatikan"); if (S.sound) beep(); }
      else if (a === "name") showOnboard(true);
    });
  }

  /* ---------- emoji & lampiran ---------- */
  function closePickers() { var p = $("chatPanel"); if (!p) return; Array.prototype.forEach.call(p.querySelectorAll(".cx-emoji, .cx-attach"), function (n) { n.remove(); }); }
  function togglePicker(kind) {
    var had = $("chatPanel").querySelector(kind === "emoji" ? ".cx-emoji" : ".cx-attach"); closePickers(); closeMenu(); if (had) return;
    var host = $("cxComposer"), p;
    if (kind === "attach") {
      p = el("div", "cx-attach", '<button type="button" data-a="cam"><span class="cx-ico c">' + ic("camera") + '</span>Ambil foto</button><button type="button" data-a="gal"><span class="cx-ico g">' + ic("image") + "</span>Pilih dari galeri</button>");
      p.addEventListener("click", function (e) { var b = e.target.closest("button[data-a]"); if (!b) return; closePickers(); $(b.dataset.a === "cam" ? "cxFileCamera" : "cxFileGallery").click(); });
    } else {
      var cats = Object.keys(EMO); p = el("div", "cx-emoji" + (NOEMO ? " txt" : ""));
      p.innerHTML = (cats.length > 1 ? '<div class="cx-emoji-tabs">' + cats.map(function (c, i) { return '<button type="button" data-c="' + i + '" class="' + (i ? "" : "on") + '">' + esc(c) + "</button>"; }).join("") + "</div>" : "") + '<div class="cx-emoji-grid"></div>';
      var grid = p.querySelector(".cx-emoji-grid");
      var fill = function (i) { grid.innerHTML = ""; EMO[cats[i]].forEach(function (em) { var b = el("button"); b.type = "button"; b.textContent = em; b.addEventListener("click", function () { insertAtCursor(em); }); grid.appendChild(b); }); };
      fill(0);
      p.addEventListener("click", function (e) { var t = e.target.closest("[data-c]"); if (!t) return; Array.prototype.forEach.call(p.querySelectorAll("[data-c]"), function (x) { x.classList.remove("on"); }); t.classList.add("on"); fill(+t.dataset.c); });
    }
    host.appendChild(p);
  }
  function insertAtCursor(txt) {
    var t = $("cxInput"), s = t.selectionStart == null ? t.value.length : t.selectionStart, e = t.selectionEnd == null ? s : t.selectionEnd;
    t.value = t.value.slice(0, s) + txt + t.value.slice(e); t.selectionStart = t.selectionEnd = s + txt.length; onInput(); if (!COARSE) t.focus();
  }

  /* ---------- nama pengguna ---------- */
  function showOnboard(isRename, cb) {
    var panel = $("chatPanel"), old = panel.querySelector(".cx-onb"); if (old) old.remove();
    closePop(); closePickers();
    var o = el("div", "cx-onb"), start = S.me && S.me !== "Anonim" ? S.me : "";
    o.innerHTML = '<div class="cx-onb-card"><div class="cx-onb-av" id="cxOnbAv" style="--h:' + hue(start || "?") + '">' + esc(initials(start || "?")) + "</div><h3>" + (isRename ? "Ubah nama" : "Siapa nama Anda?") + "</h3><p>" +
      (isRename ? "Nama baru dipakai untuk pesan berikutnya." : "Nama tampil di setiap pesan grup. Cukup sekali, tersimpan di perangkat ini.") + '</p><input id="cxOnbIn" type="text" maxlength="24" autocomplete="nickname" placeholder="Contoh: Riki" value="' + esc(start) + '"><button type="button" class="cx-btn pri" id="cxOnbGo">' + (isRename ? "Simpan" : "Mulai Chat") + "</button>" +
      ('<button type="button" class="cx-link" id="cxOnbNo">' + (isRename ? "Batal" : (cb ? "Nanti saja" : "Lihat dulu tanpa nama")) + "</button>") + "</div>";
    panel.appendChild(o);
    var inp = o.querySelector("#cxOnbIn"), av = o.querySelector("#cxOnbAv"), go = o.querySelector("#cxOnbGo");
    var upd = function () { var v = inp.value.trim(); av.textContent = initials(v || "?"); av.style.setProperty("--h", hue(v || "?")); go.disabled = v.length < 2; };
    inp.addEventListener("input", upd); upd(); setTimeout(function () { inp.focus(); inp.select(); }, 120);
    var save = function (name) { setName(name); o.remove(); if (cb) cb(); };
    go.addEventListener("click", function () { var v = inp.value.trim(); if (v.length >= 2) save(v); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go.click(); } });
    var no = o.querySelector("#cxOnbNo"); if (no) no.addEventListener("click", function () { o.remove(); });
  }
  function setName(n) {
    n = String(n).trim().slice(0, 24) || "Anonim";
    var changed = S.me && S.me !== n;
    if (changed && window.firebaseSet && window.db) { try { window.firebaseSet(window.firebaseRef(window.db, "presence/" + nk(S.me)), null); } catch (e) { } }
    S.me = n; lsSet("chatNama", n); setGlobalName(n);
    heartbeat(); render();
    toast("Halo, " + n + "!");
  }

  /* ---------- online ---------- */
  function heartbeat() {
    if (!S.me || !window.firebaseSet || !window.db || document.hidden) return;
    try { window.firebaseSet(window.firebaseRef(window.db, "presence/" + nk(S.me)), { online: true, ts: Date.now() }); } catch (e) { }
  }

  /* ==========================================================================
     INISIALISASI & OVERRIDE FUNGSI LAMA
     ========================================================================== */
  function initChat() {
    if (S.started) return;
    S.started = true;
    try { if (typeof chatPollingInterval !== "undefined" && chatPollingInterval) { clearInterval(chatPollingInterval); chatPollingInterval = null; } } catch (e) { }
    if (S.me) setGlobalName(S.me);
    try { var c = JSON.parse(lsGet("cxCache") || "null"); if (c && typeof c === "object") onMsgs(c, true); } catch (e) { }
    render(); startData();
    setTimeout(function () { if (!S.loaded) { S.loaded = true; render(); } }, 7000);
    clearInterval(S.hbT); S.hbT = setInterval(function () { heartbeat(); renderSub(); }, 45000);
    setInterval(function () { if (S.open && !document.hidden) renderSub(); }, 2500);
    heartbeat();
  }

  window.initChat = initChat;
  window.loadChatMessages = function () { if (!S.rt) fallbackPollOnce(); };
  window.sendChatMessage = send;
  window.openChat = openChat;
  window.closeChat = closeChat;
  window.toggleChat = toggleChat;
  window.updateChatBadge = setBadge;
  window.scrollChatToBottom = scrollBottom;
  window.toggleEmojiPicker = function () { togglePicker("emoji"); };
  window.handleTypingIndicator = function () { };
  window.__cx = S; // untuk pemeriksaan/debug

  function boot() {
    if (!wireUI()) return;
    // bila data Firebase sudah siap tetapi app.js belum memanggil initChat (jaga-jaga)
    var tries = 0, t = setInterval(function () {
      if (S.started || ++tries > 60) { clearInterval(t); return; }
      if (window.firebaseReady && window.db) { clearInterval(t); initChat(); }
    }, 500);
    render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

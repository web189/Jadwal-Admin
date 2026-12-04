/* mobile-table.js v36nx03
   Menambah atribut ringkas (data-d, data-n, data-wk) pada header hari tabel jadwal,
   dipakai CSS HP (ui-mobile-table.css) untuk menampilkan "SEN / 30" saja.
   Tidak mengubah teks/isi sel mana pun, jadi pembacaan tanggal oleh skrip lain tetap sama. */
(function () {
  "use strict";
  var DAY = { senin: "SEN", selasa: "SEL", rabu: "RAB", kamis: "KAM", jumat: "JUM", "jum'at": "JUM", sabtu: "SAB", minggu: "MIN", ahad: "MIN" };
  var RX = /(\d{1,2})\/(\d{1,2})\/(\d{4})\s*([A-Za-z']+)/;

  function enhance() {
    var t = document.getElementById("scheduleTable");
    if (!t) return;
    var ths = t.querySelectorAll("tr:first-child th");
    for (var i = 0; i < ths.length; i++) {
      var th = ths[i];
      if (th.classList.contains("nama-col-header") || th.hasAttribute("data-d")) continue;
      var m = RX.exec(th.textContent.replace(/\s+/g, " "));
      if (!m) continue;
      var name = m[4].toLowerCase();
      th.setAttribute("data-d", DAY[name] || m[4].slice(0, 3).toUpperCase());
      th.setAttribute("data-n", String(parseInt(m[1], 10)));
      th.setAttribute("data-wk", (name === "sabtu" || name === "minggu" || name === "ahad") ? "1" : "0");
      th.setAttribute("title", m[1] + "/" + m[2] + "/" + m[3] + " " + m[4]);
    }
  }

  function start() {
    var t = document.getElementById("scheduleTable");
    if (!t) return;
    enhance();
    /* tabel dirender ulang lewat innerHTML saat ganti minggu / data masuk */
    new MutationObserver(enhance).observe(t, { childList: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

# Redesign v35 — Modern Enterprise Command Center 2026

## Yang berubah (hanya tampilan)
- `app.css` + 5 lapisan tema (tema2026, tema-pro, tema-nova, tema-terang, tema-gelap; ±1.900 `!important`)
  diganti 5 file terstruktur (±88 KB, 7 `!important` saja, hanya untuk menimpa style inline JS):
  `ui-fonts.css` (font + ikon, diekstrak apa adanya) → `ui-core.css` (token terang/gelap, header, sidebar)
  → `ui-dashboard.css` (petugas, statistik, ticker, tabel, dll) → `ui-overlays.css` (modal, chat, notifikasi)
  → `ui-mobile.css` (layout HP).
- File CSS lama disimpan di `_arsip-css-v34/` (tidak dimuat, tidak di-cache) untuk rollback.
- `index.html`: daftar CSS baru, `<body class="formal-theme cc">`, tombol lonceng (memanggil tombol notifikasi yang sudah ada).
- `sw.js`: VERSION `v35cc01`, daftar CORE diganti. `offline-plus.js` & daftar pantau update di `jd.js`: hanya nama file CSS.
- JavaScript aplikasi, ID, class, data-attribute, Firebase, PWA: tidak diubah.

## Warna jadwal
Nilai P/S/M/OFF/C, Libur Nasional, Cuti Bersama disalin persis dari v34 (terang & gelap);
diverifikasi otomatis lewat computed style: 0 perbedaan.

## Rollback
Kembalikan 6 file dari `_arsip-css-v34/` ke root, kembalikan `<link>` di index.html, dan daftar di sw.js.

## Pembaruan v35cc02
- Loading screen: botol air baru (tutup bergerigi, leher, gelombang ganda, gelembung, tetesan, cincin berputar, bayangan), 4 detik, terang & gelap; animasi dimatikan pada `html.lite`.
- Popup promo benyoriki.com diperkecil (288px desktop, 244px HP, tombol 30px).
- Bug data kosong: pembacaan Firebase yang gagal (timeout/offline tanpa cache) dulu melempar error sehingga jadwal/serah terima/kegiatan tetap kosong. Sekarang jatuh ke cache lokal atau hasil kosong yang aman, timeout GET 8s→5s, dan setelah gagal tidak menunggu ulang selama 30 detik. SW cache: v35cc02.

## v35cc03
- Kartu statistik (Pagi/Sore/Malam/OFF/Total Staff) dipindah ke bawah tabel jadwal (urutan: petugas → ticker → pencarian → tabel → statistik → hari libur → keterangan → progres).

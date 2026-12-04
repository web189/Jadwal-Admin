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

## v35cc04
- Pencarian staff dihapus total: markup (`search-bar-wrap`, `staffSearchInput`, `searchClear`, ikon), listener, `applySearchFilter()` dan pemanggilannya di MutationObserver — di `index.html`, `app.js` (sumber) dan `jd.js` (bundel yang dimuat browser). CSS pencarian dihapus dari `ui-dashboard.css` & `ui-mobile.css`.
- Navigasi minggu didesain ulang: satu baris penuh (tombol ‹ | WEEK nn + rentang tanggal | tombol ›), panah chevron CSS, hover/active/focus-visible, target sentuh 48–52px di HP. ID `prevWeekBtn`, `nextWeekBtn`, `quickNavLabel`, `weekSelect` dan `changeWeek()` tidak berubah.
- Warna badge jadwal, Firebase, OfflineSync, PWA: tidak disentuh. SW cache: v35cc04.
- Berkas diubah: index.html, app.js, jd.js, ui-dashboard.css, ui-mobile.css, sw.js, CATATAN-REDESIGN-v35.md.

## v35cc05 — penyempurnaan PC (≥1180px)
- File baru `ui-pc.css` (dimuat terakhir, hanya berlaku di layar PC): latar dengan cahaya gradasi statis, bayangan kartu bertingkat (terang & gelap), garis aksen header, kartu petugas lebih ringkas (tabel naik ke layar pertama), navigasi minggu + chip "Kembali ke minggu ini" sejajar satu baris, header tabel bergradasi, kolom hari ini dengan aksen, baris hover dengan penanda kiri, bayangan kolom nama, angka tabular, fokus keyboard jelas.
- Tanpa blur, tanpa animasi berulang. Warna badge jadwal tidak disentuh.
- Terdaftar di `index.html`, `sw.js` (CORE, cache v35cc05), `jd.js` & `offline-plus.js` (daftar pantau update).

## v35cc06 — jadwal week 50+ , week 53 , tahun 2027
- Pola Week 50 dan seterusnya = pola Week 50 (`basePattern50`); 6 admin (termasuk RIAN) berotasi normal tiap minggu (urutan Week 50: Kamil, Randhika, Rian, Budiyansah, Riki, M Daud; siklus 6 minggu). Week 49 tidak berubah.
- Week 53 (28 Des 2026 – 3 Jan 2027) ditambahkan. Setelahnya Week 01 2027 (4 Jan 2027) dst. sampai Week 52 2027 (27 Des 2027 – 2 Jan 2028). Penomoran internal berlanjut (54–105) agar rotasi, kunci Firebase `schedules/week_N`, dan override rotasi tetap memakai logika lama; di layar tampil "Week 1 · 2027".
- Libur nasional & cuti bersama 2027 (SKB 3 Menteri No. 1205/3/2 Tahun 2026, 15 Sep 2026): 18 tanggal libur nasional + 8 tanggal cuti bersama.
- Label progres tahun, tombol "Kembali ke minggu ini", ekspor Excel, dan riwayat rotasi ikut label tahun. Batas week 52 → 105 (jd.js, offline-plus.js). SW cache v35cc06.

## v35cc07 — tema tahun 2027
- File baru `ui-2027.css`: aktif otomatis lewat `body[data-year="2027"]` saat Week 01 2027 dst. dipilih. Terang = putih-mint + cyan dalam; gelap = navy-teal + cyan/indigo. Hiasan: lencana tahun gradien, label minggu pil gradien, garis aksen di kartu petugas & tabel, sidebar teal-navy.
- Warna badge jadwal (P/S/M/OFF/C), permukaan tabel, dan identitas shift TIDAK diubah.
- `jd.js`: fungsi baru `applyYearTheme()` (dipanggil dari `updateQuickNavLabel`) mengganti otomatis tahun di lencana header, brand sidebar, menu, footer, judul tab, dan "Progress Tahun". Kembali ke minggu 2026 → tampilan 2026 kembali.
- Terdaftar di index.html, sw.js (cache v35cc07), jd.js, offline-plus.js.

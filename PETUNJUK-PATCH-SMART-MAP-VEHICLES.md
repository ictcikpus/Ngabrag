# NGABRAG — Smart Map Expansion & Drive Any Car
Release: smart-map-vehicles-20261212

## Prasyarat
Patch incremental di atas Map, Body & NPC Update (12 Desember 2026). Pastikan kedua perangkat multiplayer memakai build yang sama. Tidak ada perubahan Firebase Rules/config; Rules lengkap fase 7 sudah menerima ID kendaraan alfanumerik 1–22 karakter. Jangan mengganti Rules dengan fragment.

## Instalasi
Ekstrak ZIP, salin index.html, sw.js, src/ui/full-world-map.js ke path yang sama di repo GitHub. Folder tests dan panduan opsional untuk runtime. Commit seluruh file runtime bersamaan, tunggu deployment, tutup tab lama dan buka ulang game agar PWA menerima release baru. Jangan hapus localStorage atau progres hero. Tidak ada migrasi save. Jangan menimpa perubahan lokal lain tanpa merge.

## Peta
L atau ketuk minimap; L/Esc/Tutup untuk menutup. Filter Semua/Lokasi/Misi/Pemain, daftar lokasi, tombol +/- (hingga 400%), reset, geser saat zoom, klik ikon untuk detail. Label memakai piksel CSS, prioritas, singkatan, pemeriksaan benturan dan penyembunyian label kecil. Peta mengikuti koordinat dunia, bukan gambar statis. Marker multiplayer berasal dari snapshot posisi pemain dan marker misi Alliance yang ada. Peta tidak membuat data Firebase baru.

## Area
Enam lokasi di lahan kosong, tanpa mengubah batas kota atau jalan utama dan titik misi lama: Terminal Utara (-110,-110), Gudang Logistik (110,-110), Taman Barat Daya (-185,110), Ruko Karawang (110,110), SPBU Utara (-35,-185), Lapangan Selatan (110,185). Area berisi model sederhana, papan nama, jalur masuk dan bangku. Terminal, Ruko dan SPBU juga memiliki masing-masing satu mobil parkir baru. SPBU belum melayani isi BBM, gudang/ruko belum memiliki transaksi baru. Area terbuka sama di solo dan multiplayer; bangunan gudang/ruko merupakan eksterior. Ukuran dunia tetap 440 x 440 unit.

## Mobil
20 kendaraan lalu lintas, termasuk polisi, sekarang memiliki ID deterministik; tiga mobil parkir baru juga memakai ID tetap. Mendekati mobil yang terlihat, tidak rusak dan melambat/berhenti, tekan E/G atau tombol aksi. Mobil yang dikendalikan hero tidak lagi menjalankan rute AI; setelah ditinggalkan, tetap berada pada posisi terakhir selama sesi. Mobil bergerak cepat tidak dapat dinaiki demi menghindari teleportasi. Model dekorasi non-kendaraan tidak bisa dikendarai. Kendaraan lama tetap tersedia. Di multiplayer pengemudi/penumpang menggunakan lease kursi yang sudah ada, posisi mobil dikendalikan oleh driver dan diterima melalui snapshot pemain. AI lalu lintas yang belum dinaiki tetap lokal; posisi mobil kosong setelah ditinggalkan tidak disimpan secara global bagi pemain yang baru masuk/reload. Tidak ada animasi mengeluarkan pengemudi NPC, maupun sistem kepemilikan baru.

## Pengujian
Jalankan dari direktori repo: `for f in tests/qa-*.mjs; do node "$f" || exit 1; done` (bash). 17 skrip Node lulus pada build ini: 16 regresi + qa-smart-map-vehicles.mjs. Uji baru meliputi 6 rute area dari jalan, 20 ID mobil lalu lintas lintas instance, 3 mobil parkir, 12 kombinasi viewport/zoom untuk benturan label, aksi masuk/kendara/keluar pada controller sebenarnya, simulasi penolakan dan keberhasilan reservasi dan posisi remote, serta kontrol map dengan DOM mock. Chromium tidak dapat menavigasi halaman uji (ERR_BLOCKED_BY_ADMINISTRATOR); belum ada verifikasi WebGL, perangkat fisik, Firebase live, ataupun benchmark FPS.

## Uji manual setelah deploy
1. Solo: buka peta, pilih Terminal Utara, zoom, geser, filter, tutup. Periksa jalan dan bangunan sesuai peta. Coba HP portrait dan landscape.
2. Solo: dekati mobil NPC yang melambat, naik, kemudikan, turun. Pastikan tidak kembali ke rute AI. Uji malam dan mobil rusak.
3. Multiplayer: dua perangkat versi sama, buat room, dekati mobil yang sama. Uji hanya satu driver, satu penumpang, posisi/siluet sama, turun lalu naik lagi, dan putus sambung. Pastikan chat dan Alliance tetap bekerja.
4. Jika update tidak muncul, tutup semua tab Ngabrag dan buka kembali setelah deployment; jangan hapus data situs.

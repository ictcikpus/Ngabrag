# NGABRAG — Business Empire (Fase 5)
Release: `business-empire-20261212`

## Instalasi
1. Backup repositori dan penyimpanan `ngabrag_save_v1` sebelum deployment.
2. Ekstrak ZIP patch, upload isinya ke root repositori Ngabrag. Pertahankan folder `src/` dan `tests/`; timpa file yang sama. Patch kumulatif mencakup fase Living City, Smart Society, Survival Life, Combat Evolution, dan Business Empire dibanding source awal `Ngabrag-main.zip`.
3. Tunggu GitHub Pages menyelesaikan deployment, tutup menu/game saat aman agar updater PWA mengaktifkan release yang baru. Jangan hapus data situs atau localStorage.
4. Tidak ada perubahan konfigurasi atau rules Firebase.

## Cara bermain
- Buka menu fitur lipat HUD, pilih **ASET & USAHA** saat hero berjalan kaki. Untuk membeli atau mengelola aset, datangi lokasi yang tercantum. Rumah dapat diakses dari pintu menggunakan E/AKSI.
- **Rumah Hero Kampung Barat** (-190, 48 di dunia game) berharga Rp1.200.000. Pintu terkunci sebelum dibeli. Rumah memiliki tempat duduk untuk istirahat dan tidur singkat (gunakan menu Aset & Usaha saat berada di dalam). Ada area parkir di samping rumah. Bukan garasi tertutup.
- **Kemitraan Warteg Bahari** Rp650.000: stok Rp6.500/unit, omzet Rp11.000/unit, biaya layanan Rp1.000/unit. Kapasitas 24. Interval penjualan dasar 45 detik aktif.
- **Kemitraan Bengkel Cikarang** Rp1.800.000: stok Rp15.000/unit, omzet Rp26.000/unit, biaya layanan Rp3.000/unit. Kapasitas 16. Interval dasar 65 detik aktif.
- Stok awal kosong. Datangi counter Warteg/Bengkel, buka Aset & Usaha, tambah stok (maksimal 8 per klik, sesuai saldo/kapasitas). Penjualan merupakan simulasi agregat, bukan kunjungan NPC fisik; berlangsung hanya pukul 06–18 waktu game saat game aktif, usaha dibuka, stok tersedia, dan lokasi tidak hancur. Reputasi memengaruhi permintaan; hujan mengurangi permintaan warteg. Tidak ada keuntungan offline. Kas per usaha maksimal Rp150.000; penarikan gabungan maksimum Rp120.000 per hari kalender lokal; sisa kas tidak hangus.
- Pembelian kendaraan di showroom sekarang menyimpan hak milik (maksimal satu unit per model). Setelah membeli, buka Aset & Usaha di Bengkel Cikarang atau rumah milik hero untuk mengeluarkan kendaraan di area parkir kosong. Kondisi kendaraan disimpan secara berkala dan saat menyimpan. Parkir manual hanya mode solo dengan kendaraan dekat, berhenti, dan hero di luar kendaraan. Kendaraan otomatis kembali sebagai aset tersimpan ketika game dimuat ulang. Kendaraan dengan kondisi nol harus diperbaiki sebelum dikeluarkan. Tidak ada teleportasi kendaraan saat sedang dipakai.
- Saldo, kostum, robot, jurus, statistik, karier, pertemanan, dan kebutuhan hidup sebelumnya tetap menggunakan save versi 1. Kendaraan yang dibeli pada versi lama tidak memiliki catatan kepemilikan permanen sehingga tidak bisa dipulihkan otomatis dari save lama.
- Kepemilikan rumah, usaha, dan garasi bersifat lokal per browser, bukan properti global multiplayer. Kendaraan yang dikeluarkan mengikuti mekanisme multiplayer lama; parkir online dinonaktifkan agar tidak menghapus kendaraan yang mungkin digunakan pemain lain. Belum ada validasi server-authoritative atau kepemilikan eksklusif antar akun.

## QA
Dari root game setelah patch diterapkan, jalankan `for f in tests/*.mjs; do node "$f" || exit; done` dengan Node.js. Dua belas skrip lulus di lingkungan pengujian; mencakup simulasi ekonomi, save, kondisi kendaraan, geometri rumah/area parkir aktual (Three.js), dan regresi sebelumnya. Belum ada verifikasi visual di browser/HP atau uji Firebase live pada fase ini.

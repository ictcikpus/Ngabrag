# NGABRAG — Survival Life (12 Desember 2026)
Patch kumulatif dari source Ngabrag-main.zip tanggal 3 Desember 2026, termasuk Living City dan Smart Society. Salin isi ZIP ke root repository tanpa menghapus file yang tidak ada di patch. Timpa file bernama sama dan pertahankan struktur folder. Jika repository sudah berisi modifikasi lain setelah Smart Society, gabungkan perubahan index.html dan modul terkait secara manual agar tidak tertimpa.

## Cara bermain
- Buka Ransel untuk melihat Kenyang, Hidrasi, dan Istirahat. Ketiganya dimulai dari 100% untuk save lama yang belum memiliki data survival.
- Selama simulasi aktif, kebutuhan berkurang perlahan. Lari, olahraga, terbang dan bertarung mempercepat penurunan; cuaca cerah tengah hari menambah sedikit kebutuhan minum di luar bangunan. Kendaraan biasa tidak dihitung sebagai olahraga.
- Jika kebutuhan terendah kurang dari 35%, pemulihan stamina pasif turun secara bertahap hingga minimum 60% dari kecepatan lama. Tidak ada pengurangan HP, kematian, atau pemblokiran aktivitas karena kebutuhan rendah. Pemulihan dari item dan bangku serta sistem HP sebelumnya tetap berlaku.
- Beli Air Mineral Rp4.000 di toko umum/kategori makanan (Hidrasi +58, stamina +18); makanan/minuman lainnya menggunakan nilai gizi permainan tersendiri. Obat tidak menambah Kenyang/Hidrasi.
- Duduk di bangku taman menggunakan E/AKSI. Dalam keadaan aman, setelah duduk tenang 8 detik, Hero otomatis tidur singkat jika Istirahat belum penuh. Gerak atau E untuk bangun. Bermain gitar atau ancaman sekitar mengakhiri pemulihan tidur. Tidur singkat tidak mempercepat jam dunia. Istirahat pulih +0,45 per detik saat duduk, +2,4 per detik saat tidur singkat.
- Petunjuk kebutuhan muncul sementara melalui panel hint lama, tidak menambah HUD permanen. Prioritas HP dan navigasi kritis tetap berlaku; menu Ransel menampilkan semua nilai.
- Kebutuhan tidak berkurang ketika game ditutup, dijeda, berada dalam pelajaran arena edukasi, cutscene tertentu atau perawatan RS. Tidak ada perubahan Firebase; kebutuhan merupakan progres lokal tiap pemain.

## Instalasi dan verifikasi
1. Backup repository (commit/tag) sebelum mengganti file. Jangan hapus localStorage pemain (`ngabrag_save_v1`).
2. Ekstrak ZIP ke root proyek lalu commit/push ke GitHub Pages. PWA memakai release `survival-life-20261212`; tunggu aset berhasil dicache lalu buka ulang game bila perlu, tanpa menghapus data situs.
3. Tes HP/PC: buka Ransel, periksa tiga nilai, beli air dan gunakan; lari/olahraga, kemudian duduk di bangku selama lebih dari 8 detik. Uji kembali setelah refresh, termasuk saldo, kostum, reputasi kurir/warga dan kemampuan lama. Uji multiplayer dua perangkat.
4. QA otomatis: dari root repo, jalankan `node tests/qa-survival-life.mjs` dan semua 9 skrip QA lama (`for f in tests/*.mjs; do node "$f" || exit 1; done` di bash). Seluruh 10 skrip lulus pada source gabungan. Pengujian visual/interaksi perangkat nyata dan layanan Firebase live belum dilakukan.

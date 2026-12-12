# NGABRAG — Living City | 12 Desember 2026

Basis: arsip Ngabrag-main.zip (commit yang tercantum di ZIP d27b1efbfbe0d8e94507db123a571052acebdd9b, berkas 3 Desember 2026).

## Pemasangan patch
1. Buat commit/cadangan repositori lama terlebih dahulu. Patch ini bukan repositori lengkap.
2. Ekstrak ZIP. Salin file ke root repositori Ngabrag, pertahankan struktur `src/world/` dan `tests/`.
3. Ganti `index.html` dan `sw.js`; tambahkan `src/world/living-city.js`.
4. `tests/qa-living-city.mjs` baru dan `tests/qa-rooftop-sky-world.mjs` diperbarui untuk memuat modul baru. Keduanya hanya untuk QA, tidak diperlukan browser.
5. Commit dan push ke GitHub Pages. Pastikan ketiga file runtime diterbitkan bersama. Kembali ke halaman awal game atau tutup semua tab dan buka kembali agar service worker dapat mengambil rilis baru. Jangan hapus data situs atau menggunakan fitur Reset Progres.
6. Tidak ada perubahan konfigurasi Firebase atau schema room di patch ini. Karier kurir milik masing-masing pemain dan disimpan di perangkat, bukan di Firebase. Data lama tetap memakai `ngabrag_save_v1`.

## Cara bermain
- Buka MISI, pilih Antar Paket Reguler, lalu menuju penanda kuning. Turun dari kendaraan dan dekati titik pada permukaan tanah; paket diambil otomatis.
- Antar ke penanda hijau dan turun di tujuan. Kondisi barang mulai 100%. Benturan kendaraan yang dikemudikan hero dapat mengurangi kondisi selama barang dibawa. Barang rapuh lebih sensitif. Jika kondisi mencapai nol, misi gagal.
- Hadiah dihitung dari kondisi barang dan waktu tersisa. Bonus cepat 10% berlaku jika kondisi minimal 90% dan waktu tersisa lebih dari 40% durasi dasar kontrak. Batas harian misi Rp220.000 tetap berlaku, termasuk bonus. HUD adalah estimasi sebelum batas harian.
- Reputasi +5 jika kondisi minimal 90%, +2 jika 60–89%, -2 jika kurang dari 60%; gagal atau batal menurunkan 3 poin. Reputasi 0–100. Pada 15, kontrak barang rapuh terbuka; nominal dasarnya 35% lebih tinggi untuk rute sama. Level 35 dan 70 membuka gelar (bukan fitur tambahan). Tiga pengiriman berkualitas minimal 90% dari reputasi nol cukup untuk membuka barang rapuh.
- Cuaca basah mengurangi akselerasi, kemampuan rem dan belok, serta batas kecepatan kendaraan yang dikemudikan hero. Kuda tidak menggunakan model traksi ini. HUD speedometer menampilkan Jalan licin saat level cuaca >0,5.

## Pengujian
Jalankan `node tests/qa-living-city.mjs` atau semua 8 file `tests/qa-*.mjs` dari root repositori. Semua lulus pada lingkungan Node.js. Uji integrasi MissionSystem menjalankan metode nyata dengan audio dan rendering tiruan. Uji Chromium tidak bisa dijalankan karena lingkungan memblokir navigasi localhost (ERR_BLOCKED_BY_ADMINISTRATOR). Uji visual, perangkat fisik, PWA setelah deploy, dan Firebase multiplayer live belum diverifikasi.

## Checklist setelah deploy
- Buka game dari akun/perangkat lama; periksa saldo, kostum, jurus dan prestasi. Gunakan perangkat cadangan jika memungkinkan.
- Selesaikan misi tanpa tabrakan; uji penurunan kualitas pada tabrakan saat mengemudi; uji batal dan waktu habis.
- Coba tiga misi bersih, buka misi rapuh, dan muat ulang untuk memeriksa reputasi.
- Bandingkan kendaraan saat cuaca cerah dan badai; cek tampilan HP dan PC.
- Masuk room bersama dua perangkat; cek bahwa sinkronisasi fitur lama tetap berjalan dan reputasi masing-masing independen.

## Ruang lingkup
Patch tidak mengganti engine Three.js, model 3D, database, atau aturan multiplayer. Misi aktif yang belum selesai tetap tidak disimpan seperti versi sebelumnya; saldo, inventaris dan progres lama tetap memakai mekanisme simpan asli. Save lokal bukan sistem ekonomi anti-cheat server-authoritative. Pembaruan tidak menambahkan simulasi fisika ban realistis penuh; traksi adalah model arcade yang dipengaruhi cuaca.

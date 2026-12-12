# NGABRAG — Full Map, Body & NPC Update (2026-12-12)

## Pemasangan
Patch incremental untuk versi Visual Remastered (Fase 8), bukan paket game lengkap.
Ekstrak ZIP lalu timpa file yang sama dan tambahkan file baru pada path yang sesuai di repositori GitHub. Semua file runtime di ZIP wajib diunggah, termasuk kedua modul baru dan sw.js. Folder tests dan panduan ini opsional untuk hosting. Jika sebelumnya ada perubahan lokal lain pada index.html atau physique-system.js, gabungkan sebelum menimpa.

Tidak ada perubahan Firebase Config, Authentication, Realtime Database, atau Firebase Rules. Jangan reset localStorage; format ngabrag_save_v1 dan protokol multiplayer tetap sama. Semua pemain perlu menggunakan versi terbaru agar tampilan perut sama.

## Peta penuh
- Ketuk minimap atau tekan L untuk membuka peta seluruh kota (batas koordinat ±220). M tetap untuk mini-game.
- Pilih wilayah kota, Hutan Terlarang, atau arena sekolah jika terdaftar. Wilayah terpisah ditampilkan sebagai gambaran area, bukan peta detail interior. Saat pelajaran sekolah aktif, UI sekolah tetap diprioritaskan.
- Peta menunjukkan posisi hero, bangunan/landmark yang terdaftar, rumah, sekolah, misi, insiden dan pemain online pada wilayah terkait. Peta bukan GPS dengan petunjuk belokan.
- Tutup peta dengan tombol Tutup, L atau Esc. Minimap lama tetap terlihat setelah peta ditutup.
- Selama peta terbuka, simulasi lokal dijeda dan input gerak direset. Pemain lain dalam room tetap bermain; timer operasi server dapat tetap berjalan.

## Bentuk perut
SphereGeometry 24x16 menggantikan balok perut. Pertumbuhan elipsoid mengikuti nilai fat yang sudah tersimpan, dengan transisi halus yang sudah tersedia. Material kaos/kulit mengikuti tier pakaian. Bentuk baru diterapkan melalui applyPhysique pada hero lokal dan rig peer. Tidak mengubah nilai fat atau muscleXP.

## Pergerakan NPC
- Warga biasa punya tujuan lokal, jeda istirahat, dan perjalanan kembali. Tujuan diutamakan dekat tepi jalan bila tersedia.
- Warga dengan aktivitas/jadwal yang sudah tersedia tetap memakai rutinitasnya, dengan pathfinding, akselerasi, pembatas kecepatan putar, antisipasi kendaraan bergerak dan animasi berdasarkan jarak nyata.
- Collision tidak lagi memutar warga secara acak saat berdesakan. Warga yang tertahan menghentikan langkah; rute yang gagal dicoba ulang dengan grid lebih rapat. Penghuni tidak lagi otomatis diteleport pulang setelah 52 detik.
- AI warga masih lokal per klien. Ini bukan navmesh global atau sistem trotoar/zebra cross penuh; aktivitas spesifik (misalnya duduk/olahraga) dan AI pertarungan tetap menggunakan logika sebelumnya.

## QA
16 skrip Node.js lulus. QA tambahan menggunakan Three.js asli, 14 rute pada geometri kota asli, simulasi penghindaran kendaraan, uji animasi berhenti, ukuran layar portrait/landscape, marker dunia, dan mock interaksi buka/tutup peta. Uji render WebGL nyata, HP dan Firebase live belum dilakukan pada patch ini.

Jalankan dari folder game: node tests/qa-map-body-npc.mjs
Uji manual: buka/tutup peta dengan sentuhan dan keyboard, putar layar HP, naik kendaraan lalu buka peta, bandingkan bentuk perut di dua klien terbaru, ikuti warga selama beberapa menit termasuk pergantian jam dan persimpangan.

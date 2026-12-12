# NGABRAG — Multiplayer Alliance (Fase 7)
Rilis: 12 Desember 2026. Patch kumulatif fase 1–7.

## Instalasi GitHub
1. Cadangkan repositori dan Rules Firebase aktif. Ekstrak ZIP dan salin isi ke root repositori Ngabrag, pertahankan struktur direktori. Jangan hapus file lain.
2. Jangan ubah `firebase-config.js`, jangan reset `ngabrag_save_v1`. PWA memuat release baru setelah reload aman.
3. Semua pemain perlu menggunakan rilis baru.

## Wajib: Firebase Realtime Database Rules
ZIP sumber tidak menyertakan `database.rules.json` lama. Karena itu paket ini hanya berisi **fragment** `firebase-alliance-rules-fragment.json`, bukan Rules lengkap. Jangan menempel fragment sebagai seluruh Rules, jangan membuka `.read` atau `.write` global.

- Buka Firebase Console > Realtime Database > Rules. Simpan salinan Rules aktif.
- Pada objek `rules.ngabragMultiplayerV1.<wildcard room yang sudah ada>.shared`, tambahkan properti `"alliance"` dengan **seluruh isi objek JSON** dari fragment. Pertahankan properti `world`, `occupancy`, `chat`, dan semua aturan lain yang sudah ada. Jika `shared` belum ada, buat objek di bawah wildcard room yang benar; jangan membuat wildcard kedua yang bertabrakan.
- Jalur data baru: `ngabragMultiplayerV1/{roomCode}/shared/alliance`.
- Audit `.read` dan `.write` di root, namespace, room dan shared: izin luas pada parent tidak dapat dibatasi oleh child. Jangan Publish konfigurasi dengan write terbuka. Uji Rules di Firebase Emulator atau Rules Playground sebelum Publish. Fragment ditinjau secara statis dan lolos parsing JSON, **belum diuji oleh emulator Firebase atau proyek live**; perlu memastikan kesesuaian dengan aturan aktif. Dokumentasi: https://firebase.google.com/docs/database/security/core-syntax dan https://firebase.google.com/docs/reference/security/database/.
- Jika izin belum tersedia, menu Alliance menampilkan status belum tersambung/ditolak; fungsi multiplayer sebelumnya tetap berjalan.

## Cara bermain
1. Pemain A membuat room, pemain B masuk room yang sama. Room tetap maksimal 8 pemain; satu operasi Alliance beranggotakan tepat 2 orang.
2. Dalam menu MULTIPLAYER > ALLIANCE pilih satu dari empat rute lalu Buat Operasi. B menekan Gabung sebagai Rekan (90 detik untuk bergabung). Operasi otomatis mulai dengan 180 detik waktu bersama. Waktu berjalan menurut clock Firebase walaupun menu/pause terbuka.
3. Tutup dialog. Pemain A menuju titik hijau, turun dari kendaraan, tidak terbang, lalu tekan E/AKSI. B kemudian menuju titik kedua dan tekan E/AKSI. Titik kuning menandai tugas milik rekan. Tidak ada hadiah dari sekadar bergabung. Pemain ketiga tidak dapat mengambil slot yang sudah terisi.
4. Jika dua tugas selesai, masing-masing memperoleh maksimal Rp18.000, sesuai kategori batas harian rescue/mission lama. Catatan reward tersimpan bersama save game. Hasil tersedia 60 detik; pemain yang putus koneksi harus kembali ke room dengan UID yang sama sebelum hasil kedaluwarsa. Jika pemain keluar ketika tugas belum selesai, operasi dapat kedaluwarsa; tidak ada pengganti anggota di tengah operasi. Setelah kedaluwarsa buat operasi baru.
5. PvP pukulan biasa antaranggota operasi aktif tidak memberi damage pada klien terbaru yang sudah menerima status tim. Bukan kekebalan terhadap NPC, ledakan atau hazard lain. Tidak mengubah PvP pemain lain.

## Batasan dan keamanan
- Transaksi RTDB membatasi satu operasi dan urutan dua tugas pada klien normal. Fragment Rules menambahkan validasi identitas, slot aktif, tahap, tenggat dan posisi yang dilaporkan. Posisi dan ekonomi masih client-authoritative, bukan anti-cheat server-authoritative. Reward dedupe bersifat lokal dalam save normal; manipulasi save, UID, multi-tab dan client mod tidak dijamin aman. Jangan menggunakan sistem ini untuk hadiah bernilai uang nyata.
- Misi tim adalah empat rute tetap berbasis logistik dan bantuan; bukan simulasi banjir/kebakaran fisik bersama. World Crisis fase 6 tetap solo. Boss kooperatif, guild permanen dan squad >2 belum diimplementasikan.
- 14 skrip Node QA lulus termasuk mock dua klien dan geometry 3D asli. Pengujian perangkat nyata, browser dan Firebase live belum dilakukan. Uji dua HP, koneksi putus/sambung, percobaan klaim ulang, aturan akses, serta rollback sebelum digunakan secara luas.

## Pengujian lokal
Dengan Node.js 22, jalankan dari root repo: `for t in tests/qa-*.mjs; do node "$t" || exit 1; done`.

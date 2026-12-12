# NGABRAG — Visual Remastered (Fase 8)
Release: `visual-remastered-20261212`

## Yang baru
- Langit prosedural bergradasi sesuai warna jam dan cuaca, glow matahari, bintang pada malam cerah. Langit khusus hutan, arena belajar, arena udara, rumah sakit dan cutscene tetap memakai tampilan lama.
- Tekstur aspal deterministik dengan butiran dan jejak ban halus; marka lama tetap. Detail bingkai, refleksi ilustratif dan ambang jendela pada tekstur fasad.
- Material jalan menggelap dan roughness menurun secara bertahap ketika hujan, kembali kering secara halus. Ini bukan ray tracing, pantulan objek real-time, atau simulasi air fisik.
- 16 lingkaran cahaya lampu jalan (satu InstancedMesh dengan tekstur alpha), muncul pada malam hari di profil Seimbang/Tinggi. Bukan lampu fisik tambahan.
- Sudut kepala, dada, sepatu, rambut dan bodi/kabin/kap mobil serta tangki/bodi motor lebih membulat dengan geometri prosedural. Pivot, skala, warna, pose dan collision lama dipertahankan. Rig dan factory kendaraan yang sama digunakan multiplayer.
- Perataan FOV dan posisi/fokus kamera eksponensial; collision avoidance tetap berjalan.
- Partikel hujan mengikuti profil grafis (45%, 72%, 100% dari jumlah maksimum lama; masih disesuaikan intensitas hujan). Hanya partikel yang dirender ikut diperbarui.
- Pengaturan Pause > Pengaturan > Grafis menampilkan estimasi FPS terakhir saat bermain. Profil Otomatis lama tetap menyesuaikan resolusi dan tingkat grafis dari frame time. Anisotropi tekstur jalan dibatasi kemampuan GPU. Profil Tinggi menggunakan shadow map hingga 2048 x 2048 dan bias bayangan diperbarui.

## Instalasi
1. Backup repository sebelum update, khususnya bila ada edit di luar patch yang diberikan.
2. Ekstrak ZIP ini ke root repo Ngabrag, pertahankan semua struktur folder. Timpa file yang sama. Patch kumulatif dari fase 1–8; bukan seluruh game.
3. Commit dan deploy GitHub Pages. Pastikan `src/visual/visual-remastered.js` tersedia. Service worker mengunduh satu rilis konsisten; tutup tab/keluar dari sesi bermain agar rilis baru dapat aktif. Jangan hapus localStorage.
4. Firebase: tidak perlu Rules baru. Pertahankan Rules lengkap fase 7. Jika Rules Alliance belum dipasang, gunakan panduan fase 7; file fragment bukan Rules lengkap.

## Uji pada perangkat nyata
- Coba siang, sore, malam cerah, hujan, badai; periksa langit, jalan, lampu, bayangan, objek transparan, dan transisi.
- Coba profil Hemat, Seimbang, Tinggi, Otomatis. Periksa FPS di menu pengaturan. Jika terasa lambat, pilih Hemat. Jangan menganggap nilai FPS hasil pengujian Node sebagai benchmark perangkat.
- Coba masuk bangunan, hutan, arena belajar, boss, terbang, naik kendaraan, PvP, Alliance dua pemain, serta save/reload.
- Jalankan seluruh `node tests/qa-*.mjs` satu per satu (atau `for f in tests/qa-*.mjs; do node "$f" || exit; done` di shell Bash).

## Hasil QA dan batasan
15 skrip Node.js lulus, termasuk pengujian geometri asli Three.js, transisi material, anggaran partikel, cache dan regresi fitur sebelumnya. Pengujian Chromium tidak sampai tahap render karena `ERR_BLOCKED_BY_ADMINISTRATOR`. Kompilasi shader GPU, tampilan HP, FPS nyata, PWA deployment dan koneksi Firebase live belum diverifikasi. Tidak ada model Blender/glTF baru, LOD geometri berbasis jarak, atau refleksi real-time dalam fase ini. Progres dan data Firebase tidak diubah; fitur Alliance tetap memakai Rules fase 7.

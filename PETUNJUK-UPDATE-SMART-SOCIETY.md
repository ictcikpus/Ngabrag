# NGABRAG — Smart Society (2026-12-12)

## Pemasangan
Patch kumulatif dari `Ngabrag-main.zip` (versi 3 Desember 2026) dan patch Living City. Dapat dipasang langsung di atas salah satu versi tersebut. Jika sudah ada perubahan lokal lain pada index.html atau sw.js, gabungkan perubahan terlebih dahulu dan simpan cadangan repositori.

1. Ekstrak ZIP. Unggah isi ZIP ke root repositori Ngabrag dengan struktur folder yang sama. Jangan unggah folder pembungkus atau hapus file lain.
2. Timpa `index.html`, `sw.js`, serta file tes yang sama; tambahkan modul baru di `src/world/`. File `living-city.js` disertakan sebagai dependensi jika Living City belum terpasang.
3. Commit semua file bersama-sama agar Service Worker dapat meng-cache satu rilis lengkap. Tunggu deployment GitHub Pages selesai. Tutup dan buka kembali game setelah pemberitahuan pembaruan; jangan menghapus penyimpanan situs.
4. Periksa Papan Misi > Hubungan warga. Label versi HTML dan cache adalah `smart-society-20261212`.

## Perubahan gameplay
- Warga dari roster awal memiliki identitas internal independen dari nama tampilan; warga bernama sama tetap berbeda. Identitas terikat pada urutan roster awal yang deterministik pada versi ini. Saat mengubah roster di masa depan, jangan ubah urutan tanpa migrasi ID.
- Hubungan individual -30 sampai 30: Takut (-15 ke bawah), Waspada (-14 sampai -1), Netral (0–2), Kenalan (3–11), Teman (12 ke atas).
- Mendekat (sekitar 3 meter) dan tekan E atau ketuk prompt untuk menyapa. Sapaan positif +3; saat hubungan negatif, permintaan maaf +4, sekali setiap 90 detik per warga. Cooldown tersimpan antarsesi; tidak memberi uang atau XP. Dialog berulang dibatasi 4 detik per NPC dalam sesi.
- Reputasi sosial kota -100 sampai 100; terpisah dari reputasi kurir Living City. Misi paket kondisi >=60% menambah 2 poin; misi pertolongan atau perlindungan yang berhasil menambah 4. Warga terdekat (maksimal 3 dalam radius 14 m, lantai serupa) juga mendapatkan +4 kepercayaan. Pemilik titipan +6.
- Pukulan yang bukan pertahanan atau misi sah mengurangi reputasi sosial 5 dan hubungan korban 10; tabrakan kendaraan masing-masing 8 dan 15. Hingga empat saksi yang terlihat dan berada pada ketinggian serupa dalam radius 12 m kehilangan 4 kepercayaan. Tidak menggunakan raycast garis pandang; saksi di balik dinding mungkin ikut bereaksi. Penalti sosial per korban dibatasi 3 detik; sistem polisi sebelumnya tetap bekerja terpisah.
- Melawan preman yang menyerang, atau target misi sah, tidak menurunkan reputasi; jagoan sekitar tidak ikut membela preman/target tersebut. Polisi tetap menangani pelanggaran menurut aturan lama.
- Teman menyapa otomatis; warga takut menjaga jarak jika memungkinkan. Reaksi spontan dibatasi interval 6 detik secara global dan 35 detik per warga, pemindaian tiap 0,5 detik. Aktivitas warga, jadwal, monster, dan sistem lain tetap dipertahankan. Obrolan NPC sesekali mengikuti reputasi kota.
- Jika teman berada dalam radius 18 m, reputasi kota di atas -15 dan tidak sedang dicari petugas, Papan Misi menawarkan `Titipan [nama warga]`. Rute menggunakan titik pengiriman yang tersedia, bukan mengikuti posisi NPC yang bergerak. Hadiah memakai sistem kurir lama, termasuk kondisi barang, waktu dan batas penghasilan harian; tidak ada pengali uang baru. Pekerjaan yang berhasil menambah hubungan pemilik.

## Data & multiplayer
- Field `society` ditambahkan pada `ngabrag_save_v1`, tanpa mengganti key dan tanpa reset progres lama. Saldo, pakaian, kemampuan, dan karier kurir tetap mengikuti mekanisme simpan lama.
- Relasi NPC dan reputasi sosial adalah progres lokal masing-masing browser/hero, bukan keadaan bersama dalam Firebase. NPC tidak mendapat sinkronisasi sosial lintas pemain pada patch ini. Tidak memerlukan perubahan konfigurasi atau rules Firebase.
- Tidak ada perubahan aset 3D atau penambahan library/CDN.

## Verifikasi
Seluruh 9 skrip QA lulus menggunakan Node.js, termasuk tes modul baru, integrasi CitizenManager dan MissionSystem, migrasi save, dan pengujian regresi sebelumnya. Sintaks JS lolos. Pengujian visual Chromium tidak dapat dilakukan karena navigasi diblokir lingkungan (ERR_BLOCKED_BY_ADMINISTRATOR). Perlu uji tampilan di HP/PC, PWA aktual dan multiplayer Firebase setelah deploy. Tidak mengklaim telah menguji ketiganya secara live.

Uji manual: buka game lama tanpa reset, catat saldo, sapa satu warga empat kali dengan jarak waktu 90 detik, cek status Teman, buka Papan Misi dekat warga tersebut, selesaikan titipan, muat ulang dan pastikan status serta saldo tersimpan. Bandingkan reaksi setelah melawan preman agresif dengan menyerang warga netral. Periksa performa dan HUD saat warga ramai.

# NGABRAG — Terbang setelah 3 hari aktif

Perubahan:
- Target terbang turun dari 7 menjadi 3 hari aktif berturut-turut berdasarkan tanggal WIB.
- Hari dihitung ketika Hero aktif bergerak; membuka halaman atau mengulang login pada hari yang sama tidak menambah hari.
- Jika melewatkan satu hari sebelum terbuka, hitungan beruntun dimulai lagi dari 1 sesuai aturan sebelumnya.
- Pil Kuat tetap harus digunakan. Setelah kemampuan terbang terbuka, hak terbang tidak dicabut karena absen.
- Save lama dengan progres 3 hari atau lebih otomatis memenuhi syarat hari pada saat dimuat. Kemampuan terbang yang sebelumnya sudah terbuka tetap tersimpan.
- Keterangan menu dan versi cache PWA sudah diperbarui. Kunci save tetap ngabrag_save_v1.

## Pemasangan

Ini paket patch, bukan seluruh source game. Salin seluruh isinya ke root repositori NGABRAG yang sudah ada dan timpa file bernama sama. Pertahankan folder src/combat dan src/hero. Paket ini juga memuat seluruh file dari patch Combat/PvP/Kendaraan/HP yang dilampirkan.

Sesudah deployment, muat ulang game dan terapkan pembaruan PWA yang tersedia. Jangan menghapus data situs karena progres lokal tersimpan di sana.

Kontrol terbang: PC tekan Y; HP tahan tombol GAYA (slot interaksi). Kemampuan tersedia di area terbuka seperti aturan sebelumnya.

# NGABRAG — Sinkronisasi Hero Multiplayer

## Pembaruan

- **Audio adaptif:** backsound tenang saat pagi/siang/sore, jangkrik malam, kicauan burung pagi, serta ketukan dan musik tegang saat hero dikejar atau monster menyerang. Suasana berpindah otomatis sesuai jam dan kondisi game.
- **Efek kejadian:** pukulan berlapis lebih terasa, warga dan hero mengeluarkan suara kesakitan saat terkena serangan, Grakhor menggeram saat terpukul, dan bangunan/kendaraan mengeluarkan efek kehancuran sesuai jarak.
- **Patroli polisi:** mobil polisi berlampu merah-biru bergerak di rute kota; sirine aktif saat pengejaran atau serangan monster dan mengecil ketika mobil menjauh. Tidak ada suara sirine saat situasi normal.
- Seluruh audio dibuat langsung menggunakan Web Audio API, tanpa streaming atau file suara tambahan. Tombol Audio, menu Pause, serta radio kendaraan tetap berfungsi.
- Tampilan rambut/topi, baju, celana, warna, dan perlengkapan hero dikirim ke teman dalam satu ruang multiplayer.
- Bentuk tubuh (otot, lemak, dan tahap robeknya pakaian) kini juga dikirim. Pemain lain melihat bentuk tubuh yang sama dengan pemilik hero.
- Saat permainan berjalan, buka **Pause → Ubah Kostum & Tampilan Hero** untuk mengubah penampilan. Setelah **Simpan & Pakai di Lapangan**, tampilan disimpan di perangkat dan disinkronkan ke ruang online. Menu Pause akan terbuka kembali.
- Pratinjau 3D kostum menggunakan bentuk tubuh hero saat itu, bukan tubuh standar.

## Wajib saat menerbitkan pembaruan

1. Unggah **semua file** dari folder ini ke repositori/hosting GitHub Pages dengan struktur folder tetap sama. Jangan hanya mengganti `index.html`.
2. Di Firebase Console → Realtime Database → **Rules**, terapkan isi terbaru `database.rules.json` dan publikasikan. Aturan baru mengizinkan kolom `body` untuk sinkronisasi otot; **jika Rules lama masih aktif, penulisan multiplayer versi baru bisa ditolak**.
3. Pastikan seluruh pemain menggunakan rilis terbaru. Service worker akan memeriksa rilis dan memperbarui cache; saat sedang bermain, game menunggu sampai kembali ke halaman awal agar sesi tidak terputus mendadak.

## Pengujian

1. Buka game di dua HP/browser, pastikan keduanya mendapat versi baru, dan masuk ke kode ruang yang sama.
2. Di HP A, buka Pause → Ubah Kostum; ganti topi, baju, celana, dan warna; simpan.
3. Di HP B, cek karakter HP A berubah tanpa perlu keluar dari ruang.
4. Latih otot atau ubah berat badan karakter HP A; cek perubahan bentuk tubuh terlihat di HP B (dan pada pratinjau kostum HP A).
5. Ubah jam lewat tombol jam game ke pagi, malam, dan siang; dengarkan burung/jangkrik serta perubahan musik latar.
6. Jalankan misi kejar polisi atau bangkitkan Grakhor. Pastikan suara sirine/ketegangan/kehancuran muncul sesuai jarak, lalu kembali normal ketika bahaya selesai.
7. Nonaktifkan audio melalui HUD atau menu Pause dan periksa semua efek ikut berhenti.

**Catatan:** Kemajuan dan pakaian setiap akun tetap tersimpan secara lokal di perangkat masing-masing, sedangkan penampilan setiap hero aktif dibagikan ke pemain lain dalam ruang multiplayer.

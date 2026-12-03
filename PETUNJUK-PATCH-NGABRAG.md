# NGABRAG — Petunjuk pemulihan di HUD

Ekstrak ZIP, lalu salin seluruh isinya ke folder utama repositori NGABRAG. Timpa file yang namanya sama dan pertahankan susunan folder `src` dan `tests`. Gunakan repositori yang sudah berisi aset dan modul game dari rilis sebelumnya. Setelah perubahan muncul di server, buka ulang game dan terapkan pembaruan jika muncul pemberitahuan PWA. Progres tetap menggunakan penyimpanan game yang sama.


Petunjuk singkat di pojok kiri atas muncul sekitar lima detik, satu per satu. Saat Hero baru terkena pukulan, cari tempat aman sebelum memulihkan HP. Saat aman, petunjuk mengikuti kondisi Hero: gunakan obat atau santap bekal dari Ransel, duduk di bangku, atau pergi ke RS Bekasi Sehat bila HP kritis tanpa bekal. PC memakai **I** untuk membuka Ransel, sedangkan HP memakai **Menu → Ransel**. Petunjuk juga memberi tahu saat stamina menipis, kendaraan rusak berat, atau HP pulih setelah menghabiskan bekal. Petunjuk tidak menerima sentuhan dan tersembunyi saat chat, menu, atau perawatan rumah sakit terbuka.

Saat Hero terkena pukulan pemain lain, badan tersentak, tepi layar memerah, kamera bergoyang, dan angka kehilangan HP muncul. Tangkisan memberi kilatan biru, bunyi tangkis, dan reaksi yang lebih ringan. Penyerang melihat efek saat pembaruan HP lawan diterima. Besaran damage dan aturan database tetap sama seperti patch motor, gym, cuaca, dan chat. Kedua pemain perlu memuat ulang game untuk mendapatkan semua efek baru di perangkat masing-masing.

Untuk mengaktifkan chat, buka **Firebase Console → Realtime Database → Rules** pada proyek NGABRAG, terapkan bagian `ngabragMultiplayerV1` dari `database.rules.json`, lalu klik **Publish**. Jika database yang sama dipakai aplikasi lain, pertahankan aturan untuk jalur aplikasi tersebut. Minta semua pemain memuat ulang versi game terbaru sebelum bergabung lagi.

- **Motor dan mobil.** PC memakai **G** untuk naik atau turun. HP tetap harus menahan **TURUN**. Melepas jari sebelum waktunya, pindah tab, atau koneksi putus sesaat tidak dianggap sebagai perintah turun. Kendaraan yang rusak total dan penindakan petugas ketika Hero berstatus buronan masih dapat memaksa Hero turun.
- **Alat gym.** Bench press, treadmill, dan lompat tali berhenti ketika menekan **E** di PC atau **SELESAI** di HP. Stamina yang habis membuat Hero beristirahat di tempat. Saat tersambung lagi, game mencoba memperbarui hak pakai dan hanya mengakhiri sesi jika tempat itu benar-benar sudah ditempati pemain lain.
- **Cuaca.** Saat sinkronisasi dunia aktif, semua pemain mengikuti cuaca room. Host dapat menggunakan tombol cuaca. Jika backend belum memberi akses sinkronisasi dunia, pemain dengan patch ini memakai jadwal cuaca yang sama berdasarkan waktu room.
- **Chat teks.** Buka **Chat** di HUD atau tekan **Enter** di PC setelah masuk room. Pesan dapat dibaca pemain dalam room yang sama tanpa syarat jarak antar Hero. Panjang pesan maksimal 160 karakter. Chat menampilkan hingga 48 pesan terbaru, dan panel dapat ditutup kembali saat bermain.

| Aksi | PC | HP |
| --- | --- | --- |
| Terbang atau mendarat | Y | Tahan GAYA untuk terbang. Tahan MENDARAT saat di udara. |
| Naik atau turun saat terbang | Spasi / Z | NAIK / TURUN |
| Serangan dan jurus di udara | F / X | PUKUL / JURUS |
| Ambil atau lempar peti dan drum | J | Tahan PUKUL saat petunjuk muncul. |

- **Terbang** terbuka setelah menggunakan Pil Kuat dan aktif bergerak sekitar dua detik pada masing-masing dari tiga hari berturut-turut berdasarkan WIB. Progres hari yang sudah tersimpan tetap berlaku.
- **Pendaratan** berlaku di atap rumah, gedung, musala, kanopi GOR, warung, pos teduh, dan panggung sasana. Hero bisa berjalan, melompat, dan lepas landas kembali dari atap. Atap warung yang hancur bisa digunakan lagi setelah diperbaiki.
- **Lempar barang** dengan mengambil peti atau drum bertanda di sekitar alun-alun, area kuliner, Pasar Timur, Kampung Barat, atau Kebun Selatan. Peti bisa dibawa terbang. Barang yang dilempar bisa mengenai preman yang menyerang atau Awanraga.
- **Warung** di area kuliner dan Pasar Timur bisa rusak akibat benturan mobil. Benturan keras membuat kap dan lampu mobil rusak. Warga memperbaiki warung yang hancur setelah sekitar 17 detik. Beri ruang kerja dengan menjauhkan mobil dari warung.
- **Awanraga** muncul dalam mode solo. Terbang ke atas tengah Alun-Alun Bekasi–Karawang, lalu naik sampai melewati pusaran bercincin biru. Awanraga membawa Hero ke atas awan. Hindari lingkaran petir dan serang saat inti terbuka. Hasil pertemuan tersimpan setelah Awanraga dikalahkan.
- **Joystick HP** menetap di kiri bawah. Alas dan tombol lebih besar dan sedikit transparan. Tarik bagian tengah untuk menggerakkan Hero.

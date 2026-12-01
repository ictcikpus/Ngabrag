# Panduan Pengembangan Modular NGABRAG

Tahap 2 + PWA auto-update aman + fisik Hero hasil latihan + antrean alat/kendaraan multiplayer + Sekolah Edukasi + antarmuka Bekasi–Karawang + ikon vektor dan 8 pelajaran + ekonomi seimbang dan Robot Transformasi + HUD sentuh fleksibel + berkendara stabil, pertahanan diri, pemulihan HP, lima animasi bela diri dan PvP — `combat-pvp-vehicle-healing-20261201`. Panduan ini ditujukan untuk pengembang dan AI lain yang melanjutkan game.

## Struktur aktif

| Modul | Tanggung jawab | Antarmuka |
| --- | --- | --- |
| `src/core/game-state.js` | Nilai awal state game, bentuk data Hero dan inventory | `NgabragCoreState.create(isMobileDevice)` |
| `src/audio/sound-engine.js` | Semua efek suara, hujan, rumah sakit, suara manusia, musik suasana | `NgabragAudio.create({ GameState, Haptics, clamp })` |
| `src/economy/shop-controller.js` | Katalog makanan, alat, Store, Ransel, pembelian, pemakaian kostum, kustomisasi | `NgabragShop.create({ GameState, GameIcons, THREE, CharacterRigFactory, GameStats, clamp, showToast, formatRupiah })` |
| `economy-balance.js` | Batas hadiah harian berdasarkan jenis aktivitas, pembatasan uang berulang | `NgabragEconomy.earn(state, activity, nominal)`, `.dailyCaps` |
| `robot-system.js` | Katalog tiga robot premium, armor 3D modular, transformasi, energi, dan kontrol | `NgabragRobot.forms`, `.applyToRig(THREE, rig, form)`, `.RobotController` |
| `src/hero/rig-factory.js` | Rangka tubuh, rambut, pakaian, material, dan aksesori karakter 3D | `NgabragHeroRig.create({ GameState, THREE })` |
| `src/hero/hero-controller.js` | Gerakan, animasi, kombo pukulan, tendangan, serta interaksi Hero | `NgabragHeroController.create({ GameState, THREE, CharacterRigFactory, GameStats, clamp, showToast, isTwoWheel, rideSeat })` |
| `src/hero/physique-system.js` | Perubahan massa otot/lemak, visual pakaian akibat fisik, olahraga, serta area kolam dan sepeda | `NgabragPhysique.create({ GameState, THREE, CharacterRigFactory, GameStats, Haptics, clamp, showToast })` |
| `src/combat/jurus-system.js` | Jurus khusus, stamina, pilihan gaya bela diri, mode elemen, efek dan penerbangan | `NgabragJurus.create({ GameState, THREE, clamp, showToast })` |
| `hero-style-catalog.js` | Data paket kostum, gaya bertarung dan empat gerakan tiap aliran | `NgabragHeroCatalog.moveByStyle(styleId, combo)` |
| `combat-elements.js` | Empat mode elemen dan finisher | `NgabragElementalCombat` |
| `narrative.js` | Bab cerita, jurnal dan epilog | `NgabragNarrative` |
| `learning-arena.js` | Gedung sekolah di kota, penanda minimap, dan kampus edukasi yang terpisah dari pertarungan | `NgabragLearningArena` |
| `ui-icons.js` | Ikon UI dan ilustrasi pelajaran SVG konsisten, tanpa emoji maupun font ikon eksternal | `window.NgabragUIIcons.svg(name)`, `.picture(code)` |
| `multiplayer.js` | Koneksi Firebase, posisi real-time, pose, nyawa dan pukulan PvP antar-Hero | `NgabragMultiplayer` |
| `multiplayer-combat.js` | Pemeriksaan jangkauan/direction pukulan PvP, urutan pukulan, prediksi posisi yang dibatasi | `createStrike`, `strikeHitsHero`, `estimatePeerVelocity`, `predictedPeerPosition` |
| `multiplayer-world.js` | Dunia ruang bersama (jalan, tanah, bangunan, pohon, cuaca), transaksi perubahan, FX elemen | `captureRoomWorld`, `mergeWorldChange`, `applyRoomWorld`, `createRoomEffect`, `playRoomEffect` |
| `multiplayer-occupancy.js` | Kunci sementara server untuk antrean alat gym dan kursi kendaraan, perebutan atomik, perpanjangan masa sewa, pelepasan aman | `leasePath`, `claimLease`, `refreshLease`, `releaseLease` |
| `index.html` | Bootstrap, HUD, dunia, NPC, efek, statistik, progres, dan integrasi yang belum diekstrak | Tetap menjadi entry point |

Modul hasil ekstraksi menggunakan factory dengan dependensi eksplisit karena game saat ini masih memuat script klasik langsung dari HTML tanpa bundler. **Jangan menambahkan `import` atau `export` ke dalam script klasik** tanpa lebih dulu mengubah strategi pemuatan. Semua script modul harus termuat sebelum script utama `index.html`.

Penting: `CharacterRigFactory` dibuat lebih awal karena dipakai Store dan NPC. `HeroController` baru dibuat **setelah `GameStats`**, untuk menghindari error urutan inisialisasi. `JurusSystem` dibuat sebelum aplikasi game dijalankan. Jangan memindahkan baris-baris inisialisasi tersebut tanpa memastikan seluruh dependensinya sudah siap.

## Kontrak kompatibilitas — wajib dijaga

1. **Jangan ganti kunci save** `ngabrag_save_v1`; perubahan bentuk data harus menggunakan migrasi yang kompatibel. Pertahankan uang, inventaris, skin aktif, fisik, elemen, gaya bertarung, pendidikan, misi, dan progres monster dari pemain lama.
2. Jangan mengganti kode tampilan Hero atau format snapshot `multiplayer.js` tanpa memverifikasi kesamaan kostum, warna kulit, otot, lemak dan posisi di perangkat lain.
3. Pertahankan `firebase-config.js` dan `database.rules.json` kecuali ada perubahan protokol multiplayer yang benar-benar memerlukan izin baru dan sudah diuji.
4. Setiap ada file JS baru/perubahan produksi, ubah **dua penanda versi yang sama**: `<meta name="ngabrag-release">` di `index.html` serta `release` di `sw.js`. Pastikan setiap asset baru ditambahkan dalam daftar precache service worker.
5. Perubahan audio tidak boleh menghapus suara pukulan, suara kesakitan, hujan asli, sirine polisi, dan ambience rumah sakit. Perubahan Store tidak boleh memberi uang ketika warga dipukul.
6. Jaga pilihan grafis hemat/seimbang/tinggi dan kontrol HP; modul baru tidak boleh selalu membuat efek visual berat di perangkat rendah.
7. Identitas publik baru adalah **Jalur Bekasi–Karawang**. ID internal kostum lama seperti `pantura_senja` dan `legenda_pantura` **jangan diganti**: itu adalah kunci pembelian dan progres lama, bukan teks yang diperlihatkan ke pemain.

## Rilis ekonomi, Robot Transformasi dan kisah dramatis (1 Desember 2026)

- Ekonomi diberi batas pemasukan harian terpisah untuk kuis edukasi, tinju, mini-game, memancing, mengamen, koin temuan, misi, bantuan, dan monster lewat `NgabragEconomy.earn`. Ini mengurangi farming tanpa menghilangkan permainan, hadiah prestasi, atau latihan. Batas tersimpan sebagai `earningsDaily` di **save lama yang sama** `ngabrag_save_v1`. Nilai uang **yang sudah dimiliki tidak diubah dan tidak direset**.
- Harga skin menjadi 3x sebelumnya dan ditambahkan delapan kostum baru (total 30). Harga alat, perlengkapan, motor sport, dan mobil sport meningkat; makanan dan obat tetap wajar. Barang yang telah dibeli pemain lama tetap milik mereka, tanpa penarikan biaya ulang.
- Store sekarang memiliki tab **Robot Transformasi** untuk Robot Penjaga, Robot Badai, dan Robot Garuda, masing-masing Rp 2,8 juta / 4,9 juta / 8,3 juta. Pembelian tersimpan dalam `ownedItems`, pilihan terakhir pada `activeRobot`. Pembelian robot tidak me-reset kostum atau bentuk otot Hero.
- Pemain yang berjalan dapat menekan tombol **ROBOT** dalam HUD atau tombol **T** di keyboard. Robot adalah armor prosedural hemat aset yang menempel pada pivot Hero, sehingga pukulan, gerak, jurus, dan gerakan multiplayer lama bekerja seperti biasa. Mode berlangsung maksimal 90 detik, mengurangi stamina ~0,42 poin/detik, serta memiliki 24 detik isi ulang. Tidak menambah damage PvP hanya karena pemain membayar lebih mahal.
- `GameState.robotForm` adalah wujud temporer, **tidak disimpan** saat reload agar Hero kembali normal dengan aman. Multiplayer mengodekan nomor robot 0–3 ke tiga bit atas byte flag `style` yang sebelumnya kosong; string payload tetap **29 karakter** dan cocok dengan regex Firebase yang sudah ada. Tidak perlu menyentuh `database.rules.json`. Pemain dengan versi lama mungkin hanya melihat Hero biasa sampai PWA mereka diperbarui.
- Narasi mendapat tiga bab robot yang dipicu oleh pembelian pertama, transformasi pertama, dan menyelesaikan pertolongan warga saat menjadi robot. Bab kota, kemenangan, dan pemulihan kini memiliki dialog sedih, lega, dan penuh harapan beserta pesan edukasi. Semuanya tersimpan di jurnal `storyLog` lama.
- **QA lokal:** dari root game jalankan `node tests/qa-economy-robot.mjs` (disertakan dalam patch). Pengujian tambahan `qa-sync.mjs`, `qa-hero-body-training.mjs`, dan `qa-pwa-updates.mjs` juga lulus di workspace pengembangan. Tetap perlu tes langsung dua HP di Firebase, touchscreen, PWA offline, dan perangkat hemat karena pengujian Node tidak menggantikan browser nyata.

## Rilis HUD mobile dan joystick geser (1 Desember 2026)

- Di HP landscape dengan tinggi layar terbatas, joystick diperkecil menjadi 98px, knob 46px. Jarak knob mengikuti ukuran joystick agar gerakan tetap presisi. Tombol pukul, lompat, guling dan jurus tidak dipindahkan atau kehilangan event kontrol lamanya.
- Pegangan **GESER** di tepi joystick dapat ditarik untuk mengubah posisi di sisi kiri layar, tanpa menyeret joystick gerak. Posisi disimpan pada kunci terpisah `ngabrag_joystick_pos_v1` (normalisasi 0–1 agar tetap cocok saat orientasi/resolusi berubah). Ketuk dua kali pegangan atau pilih **Jeda → Pengaturan → Posisi joystick → Atur Ulang** untuk kembali ke lokasi bawaan. Batas perpindahan mencegah joystick menutupi dock aksi kanan.
- Menu fitur kini mengambang lebih kecil dan ditempatkan secara dinamis di sisi kanan joystick; tidak lagi memanjang di belakangnya. Tombol **STATUS** mengungkap ringkasan statistik hanya bila dibutuhkan. Panel mendukung scroll layar pendek, tombol fitur menutup panel setelah dipilih, dan area menu tambahan tidak tampil bersamaan.
- Tombol **Misi Baru** dan status misi berada di sisi kanan atas, tidak lagi di tengah depan Hero. Toast tetap di samping layar. Fitur edukasi, Robot, ekonomi, narasi, fisik Hero dan multiplayer tidak berubah pada rilis UI ini.
- Uji orientasi portrait/landscape, penggeseran joystick saat bermain, reset posisi, multi-touch bersama PUKUL, menu fitur + STATUS, serta buka/tutup PWA. Penanda rilis PWA `touch-hud-drag-20261201` **harus sama** di `index.html` dan `sw.js`.

## Rilis Sekolah Edukasi & peta multiplayer (30 November 2026)

- Sekolah Ngabrag ditambahkan di petak kosong kota pada **(-110, 108)**, dengan gerbang aktivitas pada **(-110, 91)**, dekat jalan `z = 70`. Gedung dibuat dari geometri ringan tanpa aset gambar eksternal. Tabrakan pada badan sekolah mencegah Hero menembus bangunan.
- Gerbang sekolah membawa Hero ke kampus belajar 3D yang kini memiliki sayap kelas dan papan nama sekolah, namun tetap menggunakan **lima pos pembelajaran** dan progres baca/hitung lama. Kampus edukasi terpisah di `(1200,300)` dan logika pembatas dunianya tidak boleh disamakan dengan Hutan Terlarang `(900,900)`.
- `NgabragLearningArena.drawMinimap` menampilkan lingkaran **S hijau = sekolah**; koordinat yang berada di luar potongan minimap tetap ditandai pada tepinya. Saat berada di arena hutan, penanda sekolah disembunyikan.
- `NgabragMultiplayer.drawMinimap` menggambar penanda **biru berinisial Hero**, nama singkat sampai tiga pemain, dan tetap menunjukkan lokasi pemain yang jauh pada tepi minimap. Peta hanya memperlihatkan pemain dalam area yang sama. Tidak ada perubahan Firebase Rules maupun payload sinkronisasi.
- **Pakaian, rambut, celana, aksesori, warna, dan gaya bela diri** bisa diubah dari tombol **KOSTUM** dalam HUD atau **Jeda → Ubah Kostum**. Tombol **Simpan & Pakai** mempertahankan save dan menyebarkan tampilan melalui `snapshot.style` multiplayer yang sudah ada. Pembelajaran di kampus tetap dijalankan terpisah saat mode solo; belum ada kelas edukasi bersama dalam ruang multiplayer.
- Halaman pembuka didesain ulang menjadi **dua kolom di layar lebar dan satu kolom scrollable di HP**. ID tombol lama tetap, sehingga handler awal dan instal PWA tetap kompatibel. Semua papan/narasi berlabel Bekasi–Karawang; kunci penyimpanan `ngabrag_save_v1` tetap.
- Release `bekasi-karawang-sekolah-ui-20261130` harus seragam antara meta HTML dan `sw.js`. Deploy file patch **di atas seluruh isi proyek sebelumnya** (tidak hanya ZIP ini sebagai situs terpisah), termasuk modul `narrative.js`, agar service worker tidak gagal precache akibat 404.

## Rilis ikon vektor dan 8 pelajaran (30 November 2026)

- Seluruh ikon emoji di landing page, menu jurus, toko, HUD, dan Arena Edukasi diganti SVG bergaris yang sama di Android/PC. Huruf, gambar objek, dan penanda hitung di pelajaran memakai ilustrasi vektor lokal `ui-icons.js`; tidak bergantung pada emoji per sistem operasi atau sumber gambar eksternal.
- Halaman pembuka dibuat lebih ringkas: logo, identitas wilayah, input nama Hero, tombol utama, dua mode, dan kostum. Elemen penjelasan panjang, chip dekoratif, dan ikon emoji dihapus. Struktur ID tombol tetap kompatibel.
- Arena sekolah sekarang memiliki **8 pos**: Huruf, Suku Kata, Kata, Kalimat, Hitung, Pahami Cerita, Tambah & Kurang, dan Pola Angka. Tiga pos baru menyediakan pertanyaan dan audio berbahasa Indonesia, pilihan jawaban besar untuk touchscreen, progres singkat, serta kalimat tertulis agar tetap bisa belajar tanpa TTS.
- Mode lanjutan dibuka bertahap berdasarkan sesi belajar terkait: Pahami Cerita setelah latihan Kalimat, Tambah & Kurang setelah Hitung, Pola Angka setelah Tambah & Kurang. Arena 3D sekolah tetap dapat menjajal seluruh pos. Bintang/sesi lama tetap disimpan pada kunci `ngabrag_reading_tk_v1` dan riwayat `levelSessions` diperpanjang tanpa reset.
- CSS edukasi dirapikan menjadi kartu ringkas, panel instruksi terfokus, indikator progres horizontal, tombol besar ramah sentuh, dan informasi orang tua yang bisa dibuka bila dibutuhkan. Dilarang mengembalikan emoji mentah ke UI.
- Rilis `vector-icons-eight-lessons-20261130` menggunakan penanda versi yang identik di `index.html` dan `sw.js`, dengan `./ui-icons.js` sebagai asset wajib precache. Saat deploy, **unggah file baru tersebut**, jika tidak update offline akan ditolak dan worker lama tetap aktif.

## Urutan aman untuk AI lain

1. Baca dokumen ini serta file modul terkait sebelum mengubahnya.
2. Perbaiki satu sistem pada satu tahap, hindari memindahkan beberapa kelas sekaligus tanpa pengujian.
3. Perbarui modul beserta script pemuatannya dan cache PWA.
4. Uji skenario pemain baru dan save lama. Uji di PC, Android touchscreen, offline PWA, dan dua pemain multiplayer.
5. Kirim ZIP berisi **file yang benar-benar berubah atau baru saja**, mempertahankan struktur folder di dalam ZIP.

## Tahap modular selanjutnya

- Tahap 3: pisahkan `CitizenManager`, logika pertarungan dunia, cuaca, kehancuran, dan bangun sistem kejadian kota acak dengan pembatasan performa sesuai perangkat.
- Tahap 4: pemisahan `ProgressSystem`, pengujian migrasi save dan sinkronisasi multiplayer, lalu evaluasi konversi ke native ES Modules.

Status tahap 1: logika kelas audio, Store dan state awal dipindah **tanpa mengubah isi class/objek aslinya**; gameplay sengaja tidak ditambah pada tahap ini untuk meminimalkan risiko regresi.

Status tahap 2: `CharacterRigFactory`, `HeroController`, `ExtrasSystem`, dan `JurusSystem` telah diekstrak dalam keadaan sama persis, dengan antarmuka aplikasi lama tetap dipertahankan. Belum ada perubahan aturan combat, damage, save atau pengiriman data multiplayer pada tahap ini.

## Multiplayer PvP (rilis 30 November 2026)

- Hero dalam ruang yang sama dapat memukul Hero lain pada bingkai benturan kombo/tendangan khusus. Penerima memeriksa jarak, arah, area dan urutan ID pukulan; efek tidak memberi uang atau mengubah ekonomi.
- Setiap dari 8 slot Firebase dipantau terpisah, data gerakan dikirim kira-kira tiap 85 ms ketika berubah, dan animasi Hero lain diperlancar dengan perkiraan kecepatan yang dibatasi maksimum 140 ms. Koneksi internet tetap menentukan latensi sebenarnya.
- **Wajib terapkan perubahan `database.rules.json` melalui Firebase Console → Realtime Database → Rules dan Publish**. Aturan lama menolak properti `hp` dan `strike`; game tetap mengizinkan sinkronisasi posisi dengan aturan lama, tetapi PvP nonaktif dan pesan informasi muncul.
- `multiplayer-combat.js` adalah ES module yang diimpor oleh `multiplayer.js`, jadi tidak boleh ditambah sebagai `<script>` biasa. Keduanya diprecache di `sw.js` untuk PWA.
- Uji setidaknya dua perangkat di ruang yang sama: jalan, lari, berganti kostum, menghadap/memukul, pengurangan HP sekali per benturan, KO/rumah sakit, keluar/masuk ruang, koneksi buruk, dan kondisi setelah service worker versi lama diperbarui.
- Penegakan PvP ini dilakukan pada sisi pemain penerima dan validasi RTDB. Untuk kompetisi publik yang rentan kecurangan, migrasikan logika damage otoritatif ke server (mis. Cloud Functions atau server permainan) sebelum memberi peringkat/hadiah.

## Sinkronisasi dunia bersama (rilis 30 November 2026)

- Satu ruang Firebase memiliki **`shared/world`**: kondisi jalan retak, lubang/tanah bekas serangan, kerusakan/runtuh-pulih bangunan, status pohon tumbang, serta keadaan cuaca. Pemain yang baru masuk menerima keadaan dunia yang terakhir; yang pertama masuk menjadi sumber awal bila ruang masih kosong.
- Perubahan dunia menggunakan **Realtime Database transaction** sehingga dua pemain yang merusak objek berbeda hampir bersamaan tidak saling menimpa data. Aksi solo yang dibawa ke ruang disimpan sebagai keadaan lokal sementara dan dikembalikan setelah keluar, tanpa mengganti progres edukasi atau inventaris pemain.
- Efek petir badai hanya dipicu pada satu pemain pemimpin (slot aktif terendah) dan dikirim lewat `effect` pada snapshot Hero. Efek jurus listrik/api/angin/pedang, mode kekuatan, efek benturan elemen, serta debu saat bangunan runtuh muncul juga pada pemain lain yang berada di dekatnya. Aura mode elemen dan pedang cahaya terlihat di Hero lawan, dengan frekuensi efek yang dikurangi pada kualitas hemat.
- **Wajib Publish versi `database.rules.json` terbaru** di Firebase Console → Realtime Database → Rules. Tanpa itu Hero masih bisa multiplayer, tetapi dunia bersama dan efek jarak jauh belum bisa aktif; game memberi pesan yang menjelaskan alasannya.
- Batas saat ini: status HP dan posisi monster/boss belum sepenuhnya menjadi simulasi otoritatif server. Kondisi kehancuran lingkungan disatukan, sedangkan AI monster yang berjalan di masing-masing perangkat dapat berbeda. Untuk sistem monster yang benar-benar tunggal pada banyak pemain, diperlukan sinkronisasi spawn/AI/damage monster pada tahap terpisah.

## Pembaruan PWA dan keamanan data pemain (rilis 30 November 2026)

- `sw.js` mengunduh **seluruh file inti game secara bersama** sebelum sebuah rilis baru boleh dipakai. Bila salah satu file inti gagal diunduh, pekerja lama tetap aktif; suara dan ikon tambahan tidak lagi menggagalkan update kode inti.
- `pwa.js` memeriksa versi baru saat pertama dibuka, ketika online/fokus kembali, dan sekitar 45 detik selama halaman berjalan. Versi baru dipersiapkan dalam cache di latar belakang. Aktivasi/reload dilakukan otomatis di **halaman awal yang aman**, tidak secara tiba-tiba di tengah pertarungan atau multiplayer.
- Saat semua jendela game ditutup, browser dapat mengaktifkan pekerja yang menunggu. Pada pembukaan berikutnya PWA memeriksa versi dan memuat halaman baru bila perlu. Perangkat/OS dapat membatasi pekerjaan ketika PWA benar-benar ditutup; tidak dapat menjanjikan download saat aplikasi sepenuhnya mati.
- Sebelum auto-reload, jalankan `window.ngabragApp?.progress?.save()`; jika penyimpanan gagal, jangan reload otomatis. Key pemain **`ngabrag_save_v1` tetap sama**. Service worker hanya mengelola Cache Storage berprefix rilis, bukan menghapus `localStorage`, inventaris, uang, progres edukasi, atau kostum.
- Rilis ini memiliki **bridge aktivasi satu kali** di `sw.js` untuk migrasi dari `pwa.js` lama yang belum tahu cara mengaktifkan worker menunggu. Bridge berhenti sendiri pada rilis berikutnya karena dibandingkan dengan ID rilis khusus.
- Setiap deploy file JS/HTML/CSS penting harus menaikkan nama `release` di `sw.js` **dan meta rilis di `index.html` secara identik**. Jika lupa, browser dapat tetap menggunakan cache lama; jangan menyarankan pemain menghapus semua data situs karena itu dapat menghapus save lokal.
- QA wajib: tiga situasi (halaman awal terbuka, game sedang dimainkan, PWA lama setelah ditutup), dua HP dengan versi berbeda, offline setelah update, suara ikon opsional gagal, serta pemulihan `ngabrag_save_v1` setelah reload.

## Pertumbuhan otot Hero dan visual multiplayer (rilis 30 November 2026)

- **Tubuh awal Hero normal**: `GameState.physique.muscleXP` bernilai 0, terpisah dari `stats.kekuatan`, `dayaTahan`, dan `kelincahan`. Bonus dari misi, makanan, pembelian, memancing, dan level kemampuan tidak boleh langsung membuat Hero berotot.
- Pertumbuhan massa otot diperoleh dari **latihan beban dan memukul samsak**. Berenang aktif menambah sedikit kemajuan otot; treadmill dan lompat tali melatih kardio serta menurunkan lemak tanpa langsung memperbesar otot. Perubahan bentuk tetap bertahap dan mengikuti batas performa visual lama.
- Penyimpanan tetap menggunakan **`ngabrag_save_v1`**, ditambah objek `physique: { muscleXP }` sehingga progres otot baru bertahan setelah refresh/PWA update. Data uang, statistik kemampuan, kostum, inventaris, misi, dan progres pemain lama tetap dipertahankan. Karena save versi sebelumnya tidak mencatat latihan terpisah dari bonus statistik, pada pembukaan pertama sesudah update **otot lama kembali ke postur normal** dan berikutnya berkembang serta tersimpan dari latihan nyata; tidak mungkin merekonstruksi riwayat latihan sebelumnya secara pasti.
- Di multiplayer, `multiplayer.js` sudah mengirim **`body` untuk setiap Hero** (massa otot, lemak, tingkatan robekan baju) bersama penampilan masing-masing, dan menerapkannya ke rig pemain lain. Format snapshot tidak diubah; sinkronisasi menggunakan saluran yang sudah berjalan. Uji dua HP dengan progres latihan berbeda, pergantian kostum, keluar-masuk ruangan, dan perubahan latihan sewaktu tersambung.

## Perebutan alat olahraga dan kursi kendaraan multiplayer (rilis 30 November 2026)

- Di ruang yang sama, `gym_bench_0`, `gym_treadmill_0`, dan `gym_rope_0` diambil **secara atomik lewat Firebase transaction** sebelum aktivitas atau pembayaran tiket dimulai. Pemain kedua harus menunggu pemain pertama selesai; alat lain masih dapat digunakan paralel. Samsak sengaja **tidak dikunci** supaya bebas dipukul bersama.
- Armada lima kendaraan awal (`f0`–`f4`) memiliki identitas sama di setiap HP. Sepeda, motor dan kuda memiliki satu kunci pengendara. Mobil memiliki **dua kunci terpisah** (`driver` kiri, `passenger` kanan); Hero penumpang tidak menggerakkan kendaraan, dan posisi mobil/motor mengikuti snapshot pengemudi. Kendaraan yang dibeli memiliki identitas unik; ketika pengemudinya terlihat di ruang, HP pemain lain membuat **salinan kendaraan yang dapat dinaiki**, dibatasi 8 salinan agar ringan.
- **Perubahan `database.rules.json` wajib dipublikasikan ke Firebase Console → Realtime Database → Rules → Publish** sebelum hak pakai baru berfungsi. Rules menolak dua pemilik aktif pada satu resource dan memeriksa UID serta token. Klien memakai lease maksimal 10 detik, diperpanjang setiap 3 detik; jika HP terputus/keluar mendadak, kunci kedaluwarsa maksimal sekitar 10 detik kemudian. Berhenti/keluar normal langsung melepas klaim.
- Pemain yang baru bergabung harus turun dari kendaraan/menyelesaikan aktivitas lebih dulu. Mobil yang ditinggal pengemudi otomatis menurunkan penumpang setelah jeda singkat. Posisi pengemudi dikirim real-time selama dikendarai; **penyimpanan posisi parkir lintas sesi/HP yang terlambat bergabung belum dibuat** dan harus menjadi peningkatan berikutnya jika diperlukan.
- QA penting: dua HP menekan alat yang sama bersamaan, kedua HP memilih alat berbeda, sopir + penumpang masuk mobil, motor tidak membolehkan penumpang, sopir keluar, perpindahan posisi kendaraan, hilang internet, reload PWA saat aktif, tab berbeda dengan UID sama, dan Rules belum dipublikasikan. Uji perlu dilakukan pada Firebase live dengan dua perangkat untuk mengukur jaringan nyata.

## Berkendara, bela diri dan HP (1 Desember 2026)

- **Kendaraan:** `VehicleManager.update` berjalan sebelum `HeroController.update` sehingga posisi Hero terikat ke kendaraan pada frame yang sama. Kursi pengemudi/penumpang ada di depan kabin, atap dan kaca mobil sedikit transparan agar karakter terlihat jelas. Pengemudi memegang setang/setir dan penumpang duduk dengan pose santai. Di HP, **tekan dan tahan tombol TURUN sekitar 0,5 detik**; ketukan singkat tidak menurunkan Hero. Keyboard tetap menggunakan **G**, tombol **Q** tidak lagi mengeluarkan Hero dari kendaraan.
- **Gangguan jaringan:** kegagalan memperbarui lease karena timeout dicoba ulang, bukan otomatis dianggap melepas kursi. Saat koneksi benar-benar putus lalu tersambung, kepemilikan divalidasi ulang dengan transaksi; jika kursi telah diambil pemain lain, Hero keluar dengan pemberitahuan. Penumpang tidak langsung diturunkan hanya karena snapshot sopir terlambat beberapa detik (toleransi 12 detik). Kecelakaan kendaraan hancur atau tindakan petugas saat Hero sudah dicari tetap bisa memaksa Hero turun.
- **Preman dan polisi:** melawan preman yang dalam keadaan menyerang/mengancam (hostile) tidak menambah heat. Menyerang preman pasif, menabrak orang, menyerang warga maupun petugas tetap berisiko dicari polisi. Misi pengejaran pencopet dan bounty tetap dikecualikan seperti sebelumnya.
- **Pemulihan HP:** duduk di bangku taman memulihkan 2,5 HP/detik; berdiri diam pada kondisi aman 0,55 HP/detik; berjalan santai 0,12 HP/detik. Makan, minum, obat di Ransel, dan perawatan rumah sakit tetap menjadi pilihan pemulihan lebih cepat. Tidak ada regenerasi saat dikejar polisi atau preman dekat Hero, dan HP tidak boleh melebihi 100.
- **Aliran bela diri:** semua lima gaya memiliki empat gerakan. Tinju (jab/cross/hook/uppercut); Silat (tepak/tepis/sapuan/sikut); Karate (pukulan lurus dan tendangan); Taekwondo (tendangan depan/memutar/samping/belakang); Muay Thai (teep/sikut/lutut/tendangan). Pose/kuda-kuda, jangkauan, animasi kaki/tangan, dan nama serangan berbeda. Finisher jurus lama tetap tersedia.
- **PvP:** serangan antarpemain kini mendapat bantuan bidik seperti melawan NPC; tendangan/lutut menggunakan jangkauan dan damage serangan khusus. Hero korban mengurangi HP pada perangkat sendiri, memutar impact/suara sakit, memperlihatkan angka damage, sedikit terdorong, dapat menangkis atau menghindar dengan guling, serta menyiarkan HP baru pada snapshot berikutnya. Server memeriksa field `hp` **dan** `strike` ketika mengaktifkan PvP; jika Realtime Database masih memakai Rules lama, game tetap berjalan online **tanpa PvP** dan layar multiplayer meminta publikasi `database.rules.json`.
- **Pengujian otomatis baru:** jalankan `node tests/qa-vehicle-justice-healing.mjs` dan `node tests/qa-combat-style-pvp.mjs`. Pengujian dua HP Android pada Firebase live dan rendering WebGL nyata tetap diperlukan sebelum dinyatakan bebas bug pada semua perangkat.

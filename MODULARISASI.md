# Panduan Pengembangan Modular NGABRAG

Tahap 1 — `modular-core-20261130`. Panduan ini ditujukan untuk pengembang dan AI lain yang melanjutkan game.

## Struktur aktif

| Modul | Tanggung jawab | Antarmuka |
| --- | --- | --- |
| `src/core/game-state.js` | Nilai awal state game, bentuk data Hero dan inventory | `NgabragCoreState.create(isMobileDevice)` |
| `src/audio/sound-engine.js` | Semua efek suara, hujan, rumah sakit, suara manusia, musik suasana | `NgabragAudio.create({ GameState, Haptics, clamp })` |
| `src/economy/shop-controller.js` | Katalog makanan, alat, Store, Ransel, pembelian, pemakaian kostum, kustomisasi | `NgabragShop.create({ GameState, GameIcons, THREE, CharacterRigFactory, GameStats, clamp, showToast, formatRupiah })` |
| `hero-style-catalog.js` | Data paket kostum dan gaya bertarung, transaksi kostum | `NgabragHeroCatalog` |
| `combat-elements.js` | Empat mode elemen dan finisher | `NgabragElementalCombat` |
| `narrative.js` | Bab cerita, jurnal dan epilog | `NgabragNarrative` |
| `learning-arena.js` | Arena pendidikan yang terpisah dari gameplay utama | `NgabragLearningArena` |
| `multiplayer.js` | Snapshot dan sinkronisasi Hero antarperangkat | `NgabragMultiplayer` |
| `index.html` | Bootstrap, HUD, dunia, NPC, pertarungan utama, progres, dan integrasi yang belum diekstrak | Tetap menjadi entry point |

Modul hasil ekstraksi menggunakan factory dengan dependensi eksplisit karena game saat ini masih memuat script klasik langsung dari HTML tanpa bundler. **Jangan menambahkan `import` atau `export` ke dalam script klasik** tanpa lebih dulu mengubah strategi pemuatan. Semua script modul harus termuat sebelum script utama `index.html`.

## Kontrak kompatibilitas — wajib dijaga

1. **Jangan ganti kunci save** `ngabrag_save_v1`; perubahan bentuk data harus menggunakan migrasi yang kompatibel. Pertahankan uang, inventaris, skin aktif, fisik, elemen, gaya bertarung, pendidikan, misi, dan progres monster dari pemain lama.
2. Jangan mengganti kode tampilan Hero atau format snapshot `multiplayer.js` tanpa memverifikasi kesamaan kostum, warna kulit, otot, lemak dan posisi di perangkat lain.
3. Pertahankan `firebase-config.js` dan `database.rules.json` kecuali ada perubahan protokol multiplayer yang benar-benar memerlukan izin baru dan sudah diuji.
4. Setiap ada file JS baru/perubahan produksi, ubah **dua penanda versi yang sama**: `<meta name="ngabrag-release">` di `index.html` serta `release` di `sw.js`. Pastikan setiap asset baru ditambahkan dalam daftar precache service worker.
5. Perubahan audio tidak boleh menghapus suara pukulan, suara kesakitan, hujan asli, sirine polisi, dan ambience rumah sakit. Perubahan Store tidak boleh memberi uang ketika warga dipukul.
6. Jaga pilihan grafis hemat/seimbang/tinggi dan kontrol HP; modul baru tidak boleh selalu membuat efek visual berat di perangkat rendah.

## Urutan aman untuk AI lain

1. Baca dokumen ini serta file modul terkait sebelum mengubahnya.
2. Perbaiki satu sistem pada satu tahap, hindari memindahkan beberapa kelas sekaligus tanpa pengujian.
3. Perbarui modul beserta script pemuatannya dan cache PWA.
4. Uji skenario pemain baru dan save lama. Uji di PC, Android touchscreen, offline PWA, dan dua pemain multiplayer.
5. Kirim ZIP berisi **file yang benar-benar berubah atau baru saja**, mempertahankan struktur folder di dalam ZIP.

## Tahap modular selanjutnya

- Tahap 2: `HeroController`, `CharacterRigFactory`, dan sistem postur fisik (ikuti sinkronisasi multiplayer).
- Tahap 3: sistem Combat, NPC, dunia, cuaca, efek kehancuran dan kejadian kota acak.
- Tahap 4: pemisahan `ProgressSystem`, pengujian migrasi save, lalu evaluasi konversi ke native ES Modules.

Status tahap 1: logika kelas audio, Store dan state awal dipindah **tanpa mengubah isi class/objek aslinya**; gameplay sengaja tidak ditambah pada tahap ini untuk meminimalkan risiko regresi.

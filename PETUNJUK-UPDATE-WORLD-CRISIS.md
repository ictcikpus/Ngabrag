# NGABRAG — World Crisis (2026-12-12)

Patch kumulatif fase 1–6 dari Ngabrag-main.zip. Ekstrak dan timpa file dengan path yang sama di root repositori GitHub. Jangan hapus file lain. Jika ada perubahan lokal setelah Business Empire, gabungkan perubahan sebelum mengganti file. Tidak perlu reset save, Firebase, atau localStorage.

## Cara bermain
- Mainkan mode solo di kota. Insiden pertama dicoba setelah 80 detik simulasi aktif ketika tidak ada misi/konflik utama dan hero berada di luar bangunan. Bila lokasi tidak valid, sistem mencoba lagi setelah 35 detik.
- Hujan lebat memicu kemungkinan genangan atau insiden lalu lintas; cuaca lebih kering memicu kemungkinan kebakaran (simulasi asap) atau insiden lalu lintas. Satu insiden aktif sekaligus.
- Penanda wajik jingga di minimap menunjukkan tawaran. Buka MISI, terima dalam 150 detik. Misi berjalan dengan batas 160 detik + waktu perjalanan dari posisi hero (jarak/4).
- Dekati perimeter aman, berjalan kaki di permukaan tanah dan tekan E/AKSI. Ikuti penanda hijau ke Pos Aman dan tekan E/AKSI lagi.
- Hadiah dasar: banjir Rp32.000, kebakaran Rp38.000, lalu lintas Rp26.000. Batas hadiah rescue lama Rp90.000/hari kalender berlaku gabungan dengan misi bantuan lama. Bonus beruntun misi yang sudah ada tetap berlaku. Reputasi sosial +4, jumlah bantuan +1 jika selesai.
- Genangan membatasi kecepatan maksimum kendaraan yang dikemudikan hero menjadi 52% dan insiden lalu lintas 68% dalam radius 9 m dari pusat. Faktor traksi/cuaca lama tetap berlaku. Visual tidak menambah collider atau kerusakan kota permanen.
- Insiden baru berikutnya dicoba 150–240 detik setelah selesai/kedaluwarsa. Abaikan tawaran tanpa penalti. Misi yang diterima lalu dibatalkan/gagal dicatat. Statistik tersimpan, tetapi insiden aktif tidak dilanjutkan setelah reload (seperti misi lama).
- Saat konflik monster/wanted berlangsung, insiden dan timer krisis dijeda. Masuk multiplayer membatalkan insiden lokal; belum ada sinkronisasi krisis bersama. Insiden tidak memakai sistem NPC evakuasi fisik, simulasi hidrologi, perambatan api, atau AI pemadam. Monster Grakhor lama tetap tersedia.

## Validasi
Jalankan `for t in tests/*.mjs; do node "$t" || break; done` dari root. 13 skrip lulus, termasuk integrasi MissionSystem, geometri Three.js, titik aman di 4 distrik asli, transisi multiplayer, batas hadiah, save dan PWA. Pengujian browser/HP dan Firebase live belum dilakukan. Uji manual setelah deploy: mulai solo, tunggu insiden, terima, berkendara melewati genangan, selesaikan kedua titik, reload dan periksa statistik, masuk multiplayer, periksa tidak ada insiden lokal yang tertinggal.

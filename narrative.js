'use strict';

// Narasi terpisah dari mesin 3D agar bab, dialog, dan pesan edukasi mudah diperbarui.
(() => {
  const CHAPTERS = Object.freeze({
    prologue: {
      title: 'Prolog — Suara dari Hutan',
      detail: 'Di balik jalanan Bekasi–Karawang, tanah bergetar. Hero memasuki Hutan Terlarang untuk mencari sumber ancaman bagi warga.',
      lesson: 'Keberanian dimulai dengan memahami masalah, bukan bertindak gegabah.'
    },
    'forest-1': {
      title: 'Bab I — Keberanian Pertama',
      detail: 'Grakhor jatuh untuk pertama kali. Hero berhasil melindungi jalan keluar, tetapi hutan belum sepenuhnya aman.',
      lesson: 'Berani berarti menghadapi bahaya dengan persiapan dan tetap menjaga keselamatan.'
    },
    'forest-2': {
      title: 'Bab II — Kekuatan dan Kendali Diri',
      detail: 'Kekuatan Grakhor bertambah, namun Hero belajar membaca serangan dan menahan diri pada saat yang tepat.',
      lesson: 'Kekuatan tanpa pengendalian diri dapat merugikan diri sendiri dan orang lain.'
    },
    'forest-3': {
      title: 'Bab III — Melindungi Sesama',
      detail: 'Pertarungan di hutan usai. Grakhor mencari jalan menuju kota, dan keselamatan warga menjadi prioritas Hero.',
      lesson: 'Tanggung jawab sosial berarti memikirkan dampak tindakan kita bagi orang lain.'
    },
    'city-arrival': {
      title: 'Bab IV — Kota dalam Bahaya',
      detail: 'Grakhor menerobos perbatasan hutan. Aspal retak, lampu padam, dan seorang anak kehilangan pegangan tangan ibunya dalam kepanikan. "Jangan tinggalkan kami!" teriak seorang warga. Hero menarik napas: yang terpenting bukan menang cepat, melainkan menyelamatkan mereka semua.',
      lesson: 'Saat bencana terjadi, utamakan keselamatan, evakuasi, dan kerja sama.'
    },
    'city-1': {
      title: 'Bab V — Warga Tidak Sendiri',
      detail: 'Hero memukul mundur Grakhor dari kota untuk pertama kalinya. Warga dan petugas bertahan bersama.',
      lesson: 'Gotong royong membuat sebuah komunitas lebih kuat menghadapi kesulitan.'
    },
    'city-2': {
      title: 'Bab VI — Bangkit Setelah Gagal',
      detail: 'Grakhor kembali menyerang. Hero tidak menyerah dan mencoba strategi baru sambil melindungi lingkungan.',
      lesson: 'Kegagalan adalah kesempatan belajar, mengevaluasi langkah, dan memperbaiki cara.'
    },
    'city-3': {
      title: 'Bab VII — Harapan Bekasi–Karawang',
      detail: 'Grakhor akhirnya mundur. Seorang anak berlari memeluk ibunya yang selamat; untuk sesaat jalan dipenuhi tangis bahagia. Tetapi cahaya aneh di langit menandakan ancaman terakhir. Hero berjanji: "Kalian tak perlu menghadapi ini sendirian."',
      lesson: 'Rayakan keberhasilan dengan rendah hati dan tetap siap menghadapi tantangan.'
    },
    'moon-arrival': {
      title: 'Bab VIII — Tamu dari Langit',
      detail: 'Varkal turun dari bulan. Hero harus memanfaatkan semua pelajaran dari pertarungan sebelumnya.',
      lesson: 'Pengetahuan, latihan, dan ketekunan lebih berguna daripada keberanian tanpa rencana.'
    },
    final: {
      title: 'Bab IX — Kemenangan yang Sesungguhnya',
      detail: 'Varkal menjadi abu. Setelah hening yang panjang, terdengar tawa anak-anak dan isak lega dari para keluarga. Hero memandangi rumah yang rusak, lalu mendekati warga yang kehilangan tempat berlindung. "Pertarungan selesai," katanya, "sekarang kita bangun kembali bersama."',
      lesson: 'Pahlawan sejati tidak hanya mengalahkan musuh; ia juga membantu memulihkan kehidupan.'
    },
    'epilogue-repair': {
      title: 'Epilog I — Bekasi–Karawang Dibangun Kembali',
      detail: 'Warga, relawan, dan petugas saling mengoper batu bata dan makanan. Seorang kakek tersenyum melihat jalan ke rumahnya kembali rata. Tak ada tepuk tangan besar, tetapi setiap tangan yang membantu membuat kota terasa seperti rumah lagi.',
      lesson: 'Menjaga fasilitas umum adalah tanggung jawab bersama, bukan hanya tugas petugas.'
    },
    'epilogue-missions': {
      title: 'Epilog II — Berguna bagi Tetangga',
      detail: 'Setelah dua misi bantuan, semakin banyak warga percaya bahwa Hero hadir untuk kebaikan kota.',
      lesson: 'Kepedulian terlihat dari tindakan kecil yang konsisten dan bermanfaat.'
    },
    'epilogue-games': {
      title: 'Epilog III — Terus Belajar',
      detail: 'Hero kembali mengikuti kegiatan dan memenangkan sebuah lomba. Hidup tidak berhenti setelah pertarungan.',
      lesson: 'Belajar, berlatih, dan bermain dengan sportif adalah bagian dari perkembangan diri.'
    },
    'epilogue-end': {
      title: 'Bekasi–Karawang Baru — Cerita Terus Berjalan',
      detail: 'Kota pulih, warga terbantu, dan Hero terus berkembang. Misi, sekolah, olahraga, pekerjaan, dan kegiatan harian tetap tersedia. Kisah warga berlanjut setiap lima misi.',
      lesson: 'Keberhasilan bukan akhir perjalanan. Jadilah pribadi yang berguna setiap hari.'
    },
    'daily-neighbors': {
      title: 'Kisah Warga — Tetangga yang Saling Bantu',
      detail: 'Warga Bekasi–Karawang kembali beraktivitas. Bantuan kecil untuk tetangga ternyata membuat lingkungan lebih aman dan akrab.',
      lesson: 'Tolong-menolong sebaiknya menjadi kebiasaan, bukan hanya dilakukan ketika terjadi bencana.'
    },
    'daily-learning': {
      title: 'Kisah Warga — Masa Depan Bekasi–Karawang',
      detail: 'Setelah kota kembali tenang, anak-anak dan orang dewasa melanjutkan belajar serta mengembangkan keterampilan.',
      lesson: 'Ilmu dan keterampilan perlu dilatih sepanjang hidup agar kita mampu menghadapi perubahan.'
    },
    'daily-environment': {
      title: 'Kisah Warga — Kota Milik Bersama',
      detail: 'Jalan dan bangunan yang telah diperbaiki kini ramai digunakan. Warga berjanji lebih peduli terhadap lingkungan.',
      lesson: 'Merawat fasilitas publik, tertib lalu lintas, dan menjaga kebersihan adalah bentuk tanggung jawab.'
    },
    'robot-purchased': {
      title: 'Bab Robot I — Janji di Tengah Puing',
      detail: 'Di bengkel yang gelap, Hero menemukan rangka robot penjaga. Seorang teknisi teringat anaknya yang sempat menangis saat jalan menuju sekolah runtuh. "Mesin ini bukan untuk membalas dendam," katanya lirih. "Tolong jaga mereka." Hero mengangguk: kekuatan baru membawa tanggung jawab baru.',
      lesson: 'Teknologi terbaik dipakai untuk melindungi kehidupan dan membantu sesama.'
    },
    'robot-activated': {
      title: 'Bab Robot II — Harapan yang Menyala',
      detail: 'Cahaya menyala dari dada robot. Langkah bajanya bergetar di tanah Bekasi–Karawang. Dari balik jendela, seorang anak berseru, "Ibu, penjaga kita datang!" Di tengah rasa takut, harapan kecil itu membuat Hero berani melangkah. Musuh bukan alasan untuk melukai orang yang tidak bersalah.',
      lesson: 'Keberanian berarti menjaga orang lain meski kita sendiri takut.'
    },
    'robot-helped': {
      title: 'Bab Robot III — Tangan Baja, Hati Lembut',
      detail: 'Pertolongan selesai. Warga yang tadi cemas tersenyum lega; seorang ibu memeluk anaknya. "Terima kasih sudah kembali," ucapnya dengan suara bergetar. Hero mematikan mesin sejenak, menyadari bahwa senyum warga jauh lebih berharga daripada hadiah apa pun.',
      lesson: 'Kebaikan tidak diukur dari kekuatan, kostum mahal, atau uang; melainkan tindakan nyata.'
    }
  });

  class NgabragNarrative {
    constructor(app, state) {
      this.app = app;
      this.state = state;
      this.queue = [];
      this.remaining = 0;
      state.storyLog ||= [];
      state.epilogue ||= { missions: 0, games: 0, repaired: false };
      const card = document.createElement('section');
      card.id = 'story-card';
      card.setAttribute('role', 'status');
      card.setAttribute('aria-live', 'polite');
      card.hidden = true;
      card.innerHTML = `<div class="story-card-head"><span>KISAH HERO • PELAJARAN HIDUP</span><button type="button" id="story-dismiss" aria-label="Tutup narasi">✕</button></div>
        <strong id="story-heading"></strong><p id="story-detail"></p><p id="story-lesson"></p>`;
      document.body.appendChild(card);
      card.querySelector('#story-dismiss').addEventListener('click', () => {
        this.remaining = 0;
        this._next();
      });
      this.card = card;
      if (state.invasionChapter === 'defended' && !state.storyLog.includes('final')) {
        this.record('final', false);
      }
    }

    record(id, announce = true) {
      if (!CHAPTERS[id] || this.state.storyLog.includes(id)) return false;
      this.state.storyLog.push(id);
      if (this.state.storyLog.length > 24) this.state.storyLog.shift();
      if (announce) {
        this.queue.push(id);
        if (this.remaining <= 0) this._next();
      }
      this.app.progress?.save();
      return true;
    }

    _next() {
      const id = this.queue.shift();
      const beat = CHAPTERS[id];
      if (!beat) {
        this.remaining = 0;
        this.card.hidden = true;
        return;
      }
      this.card.querySelector('#story-heading').textContent = beat.title;
      this.card.querySelector('#story-detail').textContent = beat.detail;
      this.card.querySelector('#story-lesson').textContent = 'Pesan edukasi: ' + beat.lesson;
      this.card.hidden = false;
      this.remaining = 7.2;
    }

    update(dt) {
      if (this.remaining <= 0) return;
      this.remaining -= dt;
      if (this.remaining <= 0) this._next();
    }

    defeat(boss, state) {
      if (boss.lunar) this.record('final');
      else if (state.cityVictories > 0 && state.invasionChapter !== 'forest') {
        this.record('city-' + state.cityVictories);
      } else {
        this.record('forest-' + Math.min(3, state.bossKills));
      }
    }

    onRepairDone() {
      if (this.state.invasionChapter !== 'defended' || this.state.epilogue.repaired) return;
      this.state.epilogue.repaired = true;
      this.record('epilogue-repair');
      this._completeEpilogue();
    }

    onMissionComplete() {
      if (this.state.invasionChapter !== 'defended') return;
      const progress = this.state.epilogue;
      if (progress.missions >= 9999) return;
      progress.missions = Math.min(9999, progress.missions + 1);
      if (progress.missions === 2) this.record('epilogue-missions');
      else if (progress.missions > 2 && progress.missions % 5 === 0) {
        const chapters = ['daily-neighbors', 'daily-learning', 'daily-environment'];
        const id = chapters[(progress.missions / 5 - 1) % chapters.length];
        if (!this.record(id)) {
          this.queue.push(id);
          if (this.remaining <= 0) this._next();
        }
      } else this.app.progress?.save();
      this._completeEpilogue();
    }

    onMinigameWin() {
      if (this.state.invasionChapter !== 'defended') return;
      if (this.state.epilogue.games >= 1) return;
      this.state.epilogue.games = 1;
      this.record('epilogue-games');
      this._completeEpilogue();
    }

    _completeEpilogue() {
      const p = this.state.epilogue;
      if (p.repaired && p.missions >= 2 && p.games >= 1) this.record('epilogue-end');
    }

    renderJournal() {
      const container = document.getElementById('pause-story-content');
      if (!container) return;
      container.replaceChildren();
      const goals = document.createElement('div');
      goals.className = 'story-goals';
      if (this.state.invasionChapter === 'defended') {
        const p = this.state.epilogue;
        const goalsText = [
          `${p.repaired ? '✓' : '○'} Pulihkan jalan, tanah, dan bangunan`,
          `${p.missions >= 2 ? '✓' : '○'} Bantu warga: ${Math.min(2, p.missions)}/2 misi`,
          `${p.games >= 1 ? '✓' : '○'} Menangkan satu lomba atau mini-game`
        ];
        goalsText.forEach(value => {
          const line = document.createElement('p');
          line.textContent = value;
          goals.appendChild(line);
        });
        container.appendChild(goals);
      } else {
        const lead = document.createElement('p');
        lead.className = 'story-goals';
        lead.textContent = 'Teruskan petualangan melawan monster. Setiap kemenangan membuka bab dan pesan kehidupan.';
        container.appendChild(lead);
      }
      for (const id of [...this.state.storyLog].reverse()) {
        const beat = CHAPTERS[id];
        if (!beat) continue;
        const entry = document.createElement('article');
        entry.className = 'story-journal-entry';
        const heading = document.createElement('strong');
        heading.textContent = beat.title;
        const detail = document.createElement('p');
        detail.textContent = beat.detail;
        const lesson = document.createElement('p');
        lesson.className = 'story-journal-lesson';
        lesson.textContent = 'Pesan edukasi: ' + beat.lesson;
        entry.append(heading, detail, lesson);
        container.appendChild(entry);
      }
      if (!this.state.storyLog.length) {
        const empty = document.createElement('p');
        empty.textContent = 'Kisah Hero akan tercatat setelah memasuki Hutan Terlarang.';
        container.appendChild(empty);
      }
    }
  }

  window.NgabragNarrative = NgabragNarrative;
})();

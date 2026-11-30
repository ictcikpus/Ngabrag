'use strict';

// Modul aktivitas belajar: dapat dipakai di arena edukasi 3D, terisolasi dari pertarungan.
// Tidak memakai nama, lokasi, atau data pribadi anak; hanya jumlah bintang tersimpan lokal.
(() => {
  const STORAGE = 'ngabrag_reading_tk_v1';
  const SESSION_SIZE = 6;
  const UNLOCK_SESSIONS = [2, 3, 2, 0, 0, 0, 0, 0]; // progres dasar tetap; mode lanjutan dibuka oleh latihan.
  const LEVELS = [
    { name: 'Kenal Huruf', icon: 'alphabet', subtitle: 'A • I • U • E • O', items: [
      ['A', 'apple'], ['I', 'fish'], ['U', 'snake'], ['E', 'bird'], ['O', 'orange'],
      ['B', 'ball'], ['M', 'eyes'], ['S', 'cow'], ['P', 'rice'], ['K', 'foot'],
      ['L', 'candle'], ['T', 'cap']
    ] },
    { name: 'Suku Kata', icon: 'syllables', subtitle: 'BA • BI • BU', items: [
      ['BA', 'syllables'], ['BI', 'syllables'], ['BU', 'syllables'], ['BE', 'syllables'], ['BO', 'syllables'],
      ['MA', 'syllables'], ['MI', 'syllables'], ['MU', 'syllables'], ['ME', 'syllables'], ['MO', 'syllables'],
      ['SA', 'syllables'], ['SI', 'syllables'], ['SU', 'syllables'], ['PA', 'syllables'], ['PI', 'syllables'], ['PU', 'syllables']
    ] },
    { name: 'Kata & Gambar', icon: 'book', subtitle: 'BUKU • BOLA • MATA', items: [
      ['BOLA', 'ball', 'BO • LA'], ['BUKU', 'book', 'BU • KU'],
      ['MATA', 'eyes', 'MA • TA'], ['SAPI', 'cow', 'SA • PI'],
      ['SUSU', 'milk', 'SU • SU'], ['ROTI', 'bread', 'RO • TI'],
      ['TOPI', 'cap', 'TO • PI'], ['IKAN', 'fish', 'I • KAN'],
      ['PADI', 'rice', 'PA • DI'], ['KAKI', 'foot', 'KA • KI'],
      ['PITA', 'ribbon', 'PI • TA'], ['MEJA', 'table', 'ME • JA']
    ] },
    { name: 'Baca Kalimat', icon: 'sentence', subtitle: 'INI BOLA • IBU BACA', items: [
      ['INI BOLA.', 'ball', 'i-ni bo-la'], ['INI BUKU.', 'book', 'i-ni bu-ku'],
      ['AKU MAKAN ROTI.', 'bread', 'a-ku ma-kan ro-ti'], ['SAPI MAKAN.', 'cow', 'sa-pi ma-kan'],
      ['INI TOPI.', 'cap', 'i-ni to-pi'], ['IBU BACA BUKU.', 'woman-book', 'i-bu ba-ca bu-ku'],
      ['AKU MINUM SUSU.', 'milk', 'a-ku mi-num su-su'], ['ADA IKAN.', 'fish', 'a-da i-kan'],
      ['INI MEJA.', 'table', 'i-ni me-ja'], ['BOLA ITU BIRU.', 'blue-ball', 'bo-la i-tu bi-ru'],
      ['ADA DUA KAKI.', 'foot:2', 'a-da du-a ka-ki'], ['INI PITA.', 'ribbon', 'i-ni pi-ta']
    ] },
    { name: 'Belajar Berhitung', icon: 'calculator', subtitle: '1 + 1 • 2 + 3', items: [
      ['1', 'apple:1', '1 - 0', 'satu dikurangi nol'],
      ['2', 'apple:2', '1 + 1', 'satu ditambah satu'],
      ['3', 'apple:3', '2 + 1', 'dua ditambah satu'],
      ['4', 'apple:4', '2 + 2', 'dua ditambah dua'],
      ['5', 'apple:5', '3 + 2', 'tiga ditambah dua'],
      ['6', 'orange:6', '3 + 3', 'tiga ditambah tiga'],
      ['7', 'orange:7', '4 + 3', 'empat ditambah tiga'],
      ['8', 'star:8', '5 + 3', 'lima ditambah tiga'],
      ['9', 'star:9', '5 + 4', 'lima ditambah empat'],
      ['10', 'star:10', '5 + 5', 'lima ditambah lima']
    ] },
    { name: 'Pahami Cerita', icon: 'sentence', subtitle: 'Dengarkan • Baca • Jawab', items: [
      ['BUKU', 'book', 'Apa yang dibaca Ibu?', 'Ibu sedang membaca buku. Apa yang dibaca Ibu?'],
      ['IKAN', 'book', 'Hewan apa yang berenang?', 'Di kolam ada ikan yang berenang. Hewan apa yang berenang?'],
      ['ROTI', 'book', 'Apa yang dimakan Adi?', 'Adi makan roti di pagi hari. Apa yang dimakan Adi?'],
      ['TOPI', 'book', 'Apa yang dipakai Budi?', 'Budi memakai topi saat pergi. Apa yang dipakai Budi?'],
      ['SAPI', 'book', 'Hewan apa di kandang?', 'Di kandang ada seekor sapi. Hewan apa di kandang?'],
      ['BOLA', 'book', 'Apa yang ditendang Raka?', 'Raka bermain dan menendang bola. Apa yang ditendang Raka?'],
      ['SUSU', 'book', 'Apa yang diminum Siti?', 'Siti minum susu hangat. Apa yang diminum Siti?'],
      ['PADI', 'book', 'Apa yang dipanen petani?', 'Petani sedang memanen padi. Apa yang dipanen petani?'],
      ['PITA', 'book', 'Apa yang dipakai di rambut?', 'Nina memakai pita di rambut. Apa yang dipakai di rambut?'],
      ['MEJA', 'book', 'Buku diletakkan di mana?', 'Kakak meletakkan buku di meja. Buku diletakkan di mana?'],
      ['MATA', 'book', 'Apa yang dipakai melihat?', 'Kita melihat menggunakan mata. Apa yang dipakai melihat?'],
      ['KAKI', 'book', 'Apa yang dipakai berjalan?', 'Kita berjalan menggunakan kaki. Apa yang dipakai berjalan?']
    ] },
    { name: 'Tambah & Kurang', icon: 'calculator', subtitle: 'Bilangan hingga 20', items: [
      ['7', 'apple:7', '4 + 3', 'empat ditambah tiga'],
      ['11', 'apple:6', '6 + 5', 'enam ditambah lima'],
      ['9', 'orange:9', '12 - 3', 'dua belas dikurangi tiga'],
      ['13', 'star:8', '8 + 5', 'delapan ditambah lima'],
      ['5', 'apple:9', '9 - 4', 'sembilan dikurangi empat'],
      ['15', 'orange:7', '7 + 8', 'tujuh ditambah delapan'],
      ['6', 'apple:10', '10 - 4', 'sepuluh dikurangi empat'],
      ['12', 'star:9', '9 + 3', 'sembilan ditambah tiga'],
      ['8', 'apple:10', '14 - 6', 'empat belas dikurangi enam'],
      ['16', 'star:8', '8 + 8', 'delapan ditambah delapan'],
      ['10', 'orange:10', '16 - 6', 'enam belas dikurangi enam'],
      ['14', 'apple:9', '9 + 5', 'sembilan ditambah lima']
    ] },
    { name: 'Pola Angka', icon: 'calculator', subtitle: 'Urutan • Tebak angka', items: [
      ['8', 'calculator', '2, 4, 6, ...', 'dua, empat, enam. Angka berikutnya adalah'],
      ['14', 'calculator', '2, 6, 10, ...', 'dua, enam, sepuluh. Angka berikutnya adalah'],
      ['12', 'calculator', '3, 6, 9, ...', 'tiga, enam, sembilan. Angka berikutnya adalah'],
      ['9', 'calculator', '3, 5, 7, ...', 'tiga, lima, tujuh. Angka berikutnya adalah'],
      ['16', 'calculator', '4, 8, 12, ...', 'empat, delapan, dua belas. Angka berikutnya adalah'],
      ['20', 'calculator', '5, 10, 15, ...', 'lima, sepuluh, lima belas. Angka berikutnya adalah'],
      ['10', 'calculator', '4, 6, 8, ...', 'empat, enam, delapan. Angka berikutnya adalah'],
      ['13', 'calculator', '7, 9, 11, ...', 'tujuh, sembilan, sebelas. Angka berikutnya adalah'],
      ['15', 'calculator', '9, 11, 13, ...', 'sembilan, sebelas, tiga belas. Angka berikutnya adalah'],
      ['18', 'calculator', '12, 14, 16, ...', 'dua belas, empat belas, enam belas. Angka berikutnya adalah'],
      ['7', 'calculator', '1, 3, 5, ...', 'satu, tiga, lima. Angka berikutnya adalah'],
      ['11', 'calculator', '2, 5, 8, ...', 'dua, lima, delapan. Angka berikutnya adalah']
    ] }
  ];

  const vector = name => window.NgabragUIIcons?.svg(name) || '';
  const picture = name => window.NgabragUIIcons?.picture(name) || '';

  class NgabragReading {
    constructor() {
      this.stats = this._load();
      this.mode = 0;
      this.question = 0;
      this.mistakes = 0;
      this.busy = false;
      this.opened = false;
      this.arenaMode = false;
      this.arenaCloseFn = null;
      this.timer = null;
      this.exitTimer = null;
      this.audioContext = null;
      this.el = document.createElement('div');
      this.el.id = 'ng-reading';
      this.el.hidden = true;
      this.el.setAttribute('role', 'dialog');
      this.el.setAttribute('aria-modal', 'true');
      this.el.setAttribute('aria-label', 'Ngabrag Mini, belajar membaca untuk anak');
      this.el.innerHTML = `
        <div class="nr-shell">
          <header class="nr-header">
            <div class="nr-brand">${vector('school')} NGABRAG MINI <small>BERMAIN • MENDENGAR • MEMBACA</small></div>
            <button id="nr-exit" class="nr-exit" type="button" aria-label="Tahan dua detik untuk kembali ke halaman awal">${vector('lock')} Kembali (tahan)</button>
          </header>
          <main class="nr-panel">
            <section id="nr-home">
              <div class="nr-hero-mark" aria-hidden="true">${vector('book')}${vector('star')}</div>
              <h2 class="nr-title">Ayo Belajar Membaca!</h2>
              <p class="nr-lead">Dengarkan suara, lihat gambar, lalu sentuh jawaban.</p>
              <div id="nr-levels" class="nr-levels"></div>
              <div class="nr-menu-actions">
                <button type="button" class="nr-primary" id="nr-start">${vector('play')} Ayo Mulai!</button>
                <button type="button" class="nr-secondary" id="nr-test-speech">${vector('volume')} Coba Suara</button>
              </div>
              <details class="nr-parent-note"><summary>Informasi untuk orang tua</summary>
                <p id="nr-parent-note">Kegiatan tanpa timer dan tanpa hukuman jawaban salah. Panduan suara memakai pembaca bahasa Indonesia pada perangkat.</p></details>
            </section>
            <section id="nr-game" hidden>
              <div class="nr-game-top">
                <span class="nr-stage-name" id="nr-stage-name"></span>
                <button id="nr-speak" type="button" class="nr-repeat-audio">${vector('volume')} Dengar Lagi</button>
              </div>
              <div class="nr-progress-wrap"><div class="nr-progress" id="nr-progress" role="status" aria-label="Kemajuan belajar"></div>
                <span id="nr-progress-label" class="nr-progress-label">1 / 6</span></div>
              <div class="nr-question">
                <div class="nr-question-picture" id="nr-picture" aria-hidden="true"></div>
                <p class="nr-story" id="nr-story" hidden></p>
                <p class="nr-question-main" id="nr-display"></p>
                <p class="nr-question-hint" id="nr-hint">Dengarkan lalu pilih, ya!</p>
              </div>
              <div id="nr-choices" class="nr-options"></div>
              <p class="nr-feedback" id="nr-feedback" role="status" aria-live="polite"></p>
              <button type="button" id="nr-menu" class="nr-secondary">${vector('home')} Menu Belajar</button>
            </section>
            <section id="nr-finished" hidden>
              <div class="nr-hero-mark" aria-hidden="true">${vector('star')}${vector('book')}${vector('star')}</div>
              <h2 class="nr-title">Hebat Sekali!</h2>
              <div class="nr-finish-stars" aria-hidden="true">${vector('star')}${vector('star')}${vector('star')}</div>
              <p id="nr-finish-message" class="nr-finish-text"></p>
              <div class="nr-menu-actions" style="margin-top:22px">
                <button type="button" id="nr-continue" class="nr-primary">${vector('play')} Lanjut Belajar</button>
                <button type="button" id="nr-again" class="nr-secondary">${vector('rotate')} Main Lagi</button>
              </div>
            </section>
          </main>
        </div>`;
      document.body.appendChild(this.el);
      this._wire();
    }

    $(selector) { return this.el.querySelector(selector); }

    _load() {
      try {
        const raw = JSON.parse(localStorage.getItem(STORAGE) || 'null') || {};
        return {
          unlocked: Number.isInteger(raw.unlocked) ? Math.max(0, Math.min(3, raw.unlocked)) : 0,
          stars: Number.isInteger(raw.stars) ? Math.max(0, Math.min(99999, raw.stars)) : 0,
          sessions: Number.isInteger(raw.sessions) ? Math.max(0, Math.min(99999, raw.sessions)) : 0,
          levelSessions: LEVELS.map((_, i) => Number.isInteger(raw.levelSessions?.[i])
            ? Math.max(0, Math.min(9999, raw.levelSessions[i])) : 0)
        };
      } catch (_) { return { unlocked: 0, stars: 0, sessions: 0, levelSessions: LEVELS.map(() => 0) }; }
    }

    _save() {
      try { localStorage.setItem(STORAGE, JSON.stringify(this.stats)); } catch (_) { /* lokal bisa diblokir */ }
    }

    _wire() {
      document.getElementById('btn-start-reading')?.addEventListener('click', () => {
        if (!window.ngabragApp?.learningArena) this.open();
      });
      this.$('#nr-start').addEventListener('click', () => this.start(this.stats.unlocked));
      this.$('#nr-test-speech').addEventListener('click', () => this._say('Halo adik! Ayo bermain sambil belajar membaca.'));
      this.$('#nr-speak').addEventListener('click', () => this._prompt());
      this.$('#nr-menu').addEventListener('click', () => this.home());
      this.$('#nr-again').addEventListener('click', () => this.start(this.mode));
      this.$('#nr-continue').addEventListener('click', () => this.start(this._nextSuggestedMode()));
      const exit = this.$('#nr-exit');
      const stopHold = () => {
        clearTimeout(this.exitTimer);
        this.exitTimer = null;
        exit.classList.remove('holding');
      };
      const startHold = event => {
        if (!this.opened || this.exitTimer) return;
        event.preventDefault();
        exit.classList.add('holding');
        this.exitTimer = setTimeout(() => { stopHold(); this.close(); }, 1800);
      };
      exit.addEventListener('pointerdown', startHold);
      for (const event of ['pointerup', 'pointercancel', 'pointerleave']) exit.addEventListener(event, stopHold);
      exit.addEventListener('click', event => event.preventDefault());
      exit.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') startHold(event);
      });
      exit.addEventListener('keyup', stopHold);
      window.addEventListener('keydown', event => {
        if (this.opened && event.key === 'Escape') event.preventDefault();
      }, true);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.opened) this._stopSpeech();
      });
      window.speechSynthesis?.addEventListener?.('voiceschanged', () => this._voiceNote());
    }

    open() {
      const start = document.getElementById('start-screen');
      if (!start || start.classList.contains('hidden')) return;
      this.arenaMode = false;
      this.arenaCloseFn = null;
      this.opened = true;
      this.el.hidden = false;
      this.previousScroll = document.body.style.overflow;
      this.previousInert = start.inert;
      document.body.style.overflow = 'hidden';
      start.inert = true;
      this.home();
      this.$('#nr-start').focus();
      this._say('Halo adik! Selamat datang di Ngabrag Mini. Ayo pilih permainan huruf.');
    }

    openArena(mode = 0, onClose = null) {
      if (this.opened) return false;
      this.arenaMode = true;
      this.arenaCloseFn = onClose;
      this.opened = true;
      this.el.hidden = false;
      this.el.classList.add('arena-embedded');
      this.previousScroll = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      this.home();
      this.start(mode);
      this.$('#nr-speak').focus();
      return true;
    }

    close() {
      const wasArena = this.arenaMode;
      const afterClose = this.arenaCloseFn;
      this.opened = false;
      this._clearTimer();
      this._stopSpeech();
      this.el.hidden = true;
      this.el.classList.remove('arena-embedded');
      document.body.style.overflow = this.previousScroll || '';
      const start = document.getElementById('start-screen');
      if (!wasArena && start) start.inert = Boolean(this.previousInert);
      this.arenaMode = false;
      this.arenaCloseFn = null;
      if (wasArena) afterClose?.();
      else document.getElementById('btn-start-reading')?.focus();
    }

    home() {
      this._clearTimer();
      this._stopSpeech();
      this.busy = false;
      this._show('home');
      const levels = this.$('#nr-levels');
      levels.replaceChildren();
      LEVELS.forEach((level, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'nr-level';
        button.disabled = !this.arenaMode && !this._canPlay(index);
        button.setAttribute('aria-label', button.disabled ? `Tingkat ${index + 1} belum terbuka` : `Main tingkat ${index + 1}: ${level.name}`);
        const icon = document.createElement('span');
        icon.className = 'nr-level-icon';
        icon.innerHTML = vector(button.disabled ? 'lock' : level.icon);
        const desc = document.createElement('span');
        desc.textContent = `${index + 1}. ${level.name}`;
        const hint = document.createElement('small');
        hint.textContent = button.disabled ? 'Buka lewat latihan sebelumnya'
          : index < 3 ? `Latihan ${Math.min(this.stats.levelSessions[index], UNLOCK_SESSIONS[index])}/${UNLOCK_SESSIONS[index]} • ${level.subtitle}`
            : level.subtitle;
        button.append(icon, desc, hint);
        button.addEventListener('click', () => this.start(index));
        levels.appendChild(button);
      });
      this.$('#nr-start').innerHTML = `${vector('play')} ${this.stats.sessions ? 'Lanjut Belajar' : 'Ayo Mulai!'}`;
      this._voiceNote();
    }

    _canPlay(mode) {
      if (mode <= 3) return mode <= this.stats.unlocked;
      if (mode === 4) return true;
      if (mode === 5) return this.stats.levelSessions[3] >= 1;
      if (mode === 6) return this.stats.levelSessions[4] >= 1;
      if (mode === 7) return this.stats.levelSessions[6] >= 1;
      return false;
    }

    _nextSuggestedMode() {
      const next = { 0: 1, 1: 2, 2: 3, 3: 5, 4: 6, 5: 5, 6: 7, 7: 7 }[this.mode];
      return next != null && (this.arenaMode || this._canPlay(next)) ? next : this.mode;
    }

    _voiceNote() {
      const note = this.$('#nr-parent-note');
      if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
        note.textContent = 'Perangkat ini belum menyediakan pembaca suara otomatis. Anak perlu didampingi orang tua untuk mendengar pengucapan huruf, suku kata, dan kata.';
        return;
      }
      const voices = window.speechSynthesis.getVoices?.() || [];
      if (voices.length && !voices.some(voice => /^id(-|_)/i.test(voice.lang))) {
        note.textContent = 'Suara Bahasa Indonesia belum terpasang di perangkat ini. Aktifkan suara TTS Bahasa Indonesia pada pengaturan perangkat atau dampingi anak membaca.';
      } else {
        note.textContent = 'Untuk orang tua: kegiatan singkat tanpa timer dan tanpa hukuman jawaban salah. Panduan suara menggunakan pembaca Bahasa Indonesia perangkat. Dampingi anak bila suara tidak terdengar.';
      }
    }

    start(mode) {
      if (!this.opened || !Number.isInteger(mode) || mode < 0 || mode >= LEVELS.length ||
          (!this.arenaMode && !this._canPlay(mode))) return;
      this._clearTimer();
      this._stopSpeech();
      this.mode = mode;
      this.question = 0;
      this.mistakes = 0;
      this.busy = false;
      this._show('game');
      this.el.dataset.readingStage = String(mode);
      this.$('#nr-stage-name').innerHTML = `${vector(LEVELS[mode].icon)} ${LEVELS[mode].name} <span class="nr-stage-score">${vector('star')} ${this.stats.stars}</span>`;
      this._nextQuestion();
    }

    _show(view) {
      this.$('#nr-home').hidden = view !== 'home';
      this.$('#nr-game').hidden = view !== 'game';
      this.$('#nr-finished').hidden = view !== 'finished';
    }

    _nextQuestion() {
      if (!this.opened) return;
      const bank = LEVELS[this.mode].items;
      const shift = (this.stats.levelSessions[this.mode] * SESSION_SIZE) % bank.length;
      this.current = bank[(shift + this.question) % bank.length];
      this.mistakes = 0;
      this.busy = false;
      this.$('#nr-picture').innerHTML = picture(this.mode === 6 ? 'calculator' : this.current[1]);
      const story = this.$('#nr-story');
      story.hidden = this.mode !== 5;
      if (this.mode === 5) story.textContent = this.current[3].split(/[.!?]/)[0] + '.';
      this.$('#nr-display').textContent = this.mode === 4 || this.mode === 6 ? `${this.current[2]} = ?`
        : this.mode === 5 || this.mode === 7 ? this.current[2]
          : this.mode >= 2 ? '?' : this.current[0];
      this.$('#nr-hint').textContent = this.mode === 5 ? 'Dengarkan cerita, baca pertanyaan, lalu pilih jawabannya.'
        : this.mode === 7 ? 'Cari urutan angka selanjutnya.'
          : this.mode === 4 || this.mode === 6 ? 'Hitung, lalu sentuh jawabannya!'
            : this.mode >= 2 ? 'Lihat gambar dan pilih tulisan yang sesuai!' : 'Cari tulisan yang sama!';
      this.$('#nr-feedback').textContent = 'Dengarkan, lalu sentuh jawaban.';
      this._renderProgress();
      const alternatives = bank.filter(item => item[0] !== this.current[0]);
      this._shuffle(alternatives);
      const options = [this.current, ...alternatives.slice(0, 2)];
      this._shuffle(options);
      const area = this.$('#nr-choices');
      area.replaceChildren();
      options.forEach(item => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'nr-option' + (this.mode === 2 || this.mode === 3 || this.mode === 5 ? ' word' : '');
        button.textContent = item[0];
        button.setAttribute('aria-label', `Pilihan ${item[0]}`);
        if (this.mode === 2 || this.mode === 3) {
          const syllables = document.createElement('small');
          syllables.textContent = item[2];
          button.appendChild(syllables);
        }
        button.addEventListener('click', () => this._answer(item[0], button));
        area.appendChild(button);
      });
      this._prompt();
    }

    _renderProgress() {
      const progress = this.$('#nr-progress');
      progress.replaceChildren();
      progress.setAttribute('aria-label', `${this.question} dari ${SESSION_SIZE} berhasil`);
      this.$('#nr-progress-label').textContent = `${Math.min(this.question + 1, SESSION_SIZE)} / ${SESSION_SIZE}`;
      for (let i = 0; i < SESSION_SIZE; i++) {
        const dot = document.createElement('span');
        dot.className = 'nr-dot' + (i < this.question ? ' done' : '');
        dot.textContent = '';
        dot.setAttribute('aria-label', i < this.question ? 'Selesai' : 'Belum selesai');
        progress.appendChild(dot);
      }
    }

    _answer(value, button) {
      if (!this.opened || this.busy || !this.current) return;
      if (value !== this.current[0]) {
        this.mistakes++;
        button.classList.add('try-again');
        this.$('#nr-feedback').textContent = 'Tidak apa-apa, coba lagi!';
        this._say('Tidak apa-apa. Kita coba lagi, ya. ' + this._promptText());
        if (this.mistakes >= 2) {
          for (const option of this.$('#nr-choices').children) {
            if (option.textContent.startsWith(this.current[0])) option.classList.add('helped');
          }
        }
        return;
      }
      this.busy = true;
      button.classList.add('correct');
      this.$('#nr-feedback').textContent = 'Pintar! Bagus sekali!';
      this._chime();
      this._say('Hebat! ' + this.current[0] + '. Bagus sekali!');
      this.question++;
      this._renderProgress();
      this.timer = setTimeout(() => {
        this.timer = null;
        if (!this.opened) return;
        if (this.question >= SESSION_SIZE) this._finish();
        else this._nextQuestion();
      }, 1900);
    }

    _finish() {
      this.stats.sessions = Math.min(99999, this.stats.sessions + 1);
      this.stats.stars = Math.min(99999, this.stats.stars + SESSION_SIZE);
      this.stats.levelSessions[this.mode] = Math.min(9999, this.stats.levelSessions[this.mode] + 1);
      if (this.mode === this.stats.unlocked && this.mode < 3 &&
          this.stats.levelSessions[this.mode] >= UNLOCK_SESSIONS[this.mode]) {
        this.stats.unlocked++;
      }
      this._save();
      this._show('finished');
      const morePractice = this.mode === this.stats.unlocked && this.mode < 3;
      this.$('#nr-finish-message').textContent = `Kamu mendapat ${SESSION_SIZE} bintang! Total ${this.stats.stars} bintang. ` +
        (morePractice ? 'Ayo latihan lagi agar makin lancar!' : 'Ayo belajar lagi dengan gembira!');
      this.$('#nr-continue').innerHTML = `${vector('play')} ${morePractice ? 'Latihan Lagi'
        : this._nextSuggestedMode() !== this.mode ? 'Tingkat Berikutnya' : 'Main Lagi'}`;
      this._chime();
      this._say('Hore! Kamu berhasil! Enam bintang untukmu. Kamu hebat!');
      this.$('#nr-continue').focus();
    }

    _promptText() {
      const word = this.current?.[0] || '';
      if (this.mode === 0) return `Ini huruf ${word}. Sentuh huruf ${word} yang sama.`;
      if (this.mode === 1) return `Dengarkan suku kata ${word.toLowerCase()}. Cari tulisan ${word.toLowerCase()}.`;
      if (this.mode === 2) return `Lihat gambar. Ini ${word.toLowerCase()}. Cari kata ${word.toLowerCase()}.`;
      if (this.mode === 3) return `Lihat gambar dan baca kalimat berikut. ${word.toLowerCase()} Pilih kalimat yang sesuai.`;
      if (this.mode === 5) return `Dengarkan cerita. ${this.current[3]} Pilih jawabannya.`;
      if (this.mode === 6) return `Ayo berhitung lebih lanjut! ${this.current[3]}. Berapa hasilnya?`;
      if (this.mode === 7) return `Cari polanya. ${this.current[3]}?`;
      return `Ayo berhitung! ${this.current[3]}. Berapa hasilnya?`;
    }

    _prompt() { if (this.opened && this.current) this._say(this._promptText()); }

    _say(message) {
      if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) return false;
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        const utterance = new window.SpeechSynthesisUtterance(message);
        utterance.lang = 'id-ID';
        utterance.rate = 0.82;
        utterance.pitch = 1.08;
        utterance.volume = 1;
        const indonesian = synth.getVoices?.().find(v => /^id(-|_)/i.test(v.lang));
        if (indonesian) utterance.voice = indonesian;
        synth.speak(utterance);
        return true;
      } catch (_) { return false; }
    }

    _stopSpeech() { try { window.speechSynthesis?.cancel(); } catch (_) {} }

    _chime() {
      try {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        const ctx = this.audioContext ||= new Audio();
        if (ctx.state === 'suspended') void ctx.resume();
        for (const [freq, delay] of [[523, 0], [659, .12], [784, .25]]) {
          const osc = ctx.createOscillator(), gain = ctx.createGain();
          osc.type = 'sine'; osc.frequency.value = freq;
          gain.gain.setValueAtTime(.0001, ctx.currentTime + delay);
          gain.gain.exponentialRampToValueAtTime(.07, ctx.currentTime + delay + .016);
          gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + delay + .29);
          osc.connect(gain); gain.connect(ctx.destination);
          osc.start(ctx.currentTime + delay); osc.stop(ctx.currentTime + delay + .31);
        }
      } catch (_) { /* suara bonus opsional */ }
    }

    _shuffle(items) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
    }

    _clearTimer() {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  window.NgabragReading = NgabragReading;
  const init = () => {
    if (document.getElementById('btn-start-reading') && !window.ngabragReading) {
      window.ngabragReading = new NgabragReading();
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();

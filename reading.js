'use strict';

// Modul aktivitas belajar: dapat dipakai di arena edukasi 3D, terisolasi dari pertarungan.
// Tidak memakai nama, lokasi, atau data pribadi anak; hanya jumlah bintang tersimpan lokal.
(() => {
  const STORAGE = 'ngabrag_reading_tk_v1';
  const SESSION_SIZE = 6;
  const UNLOCK_SESSIONS = [2, 3, 2, 0, 0]; // huruf, suku kata, kata; hitung tersedia bebas.
  const LEVELS = [
    { name: 'Kenal Huruf', icon: '🔤', subtitle: 'A • I • U • E • O', items: [
      ['A', '🍎'], ['I', '🐟'], ['U', '🐍'], ['E', '🦅'], ['O', '🍊'],
      ['B', '⚽'], ['M', '👀'], ['S', '🐄'], ['P', '🌾'], ['K', '🦶'],
      ['L', '🕯️'], ['T', '🧢']
    ] },
    { name: 'Suku Kata', icon: '👏', subtitle: 'BA • BI • BU', items: [
      ['BA', '👏'], ['BI', '👏'], ['BU', '👏'], ['BE', '👏'], ['BO', '👏'],
      ['MA', '👏'], ['MI', '👏'], ['MU', '👏'], ['ME', '👏'], ['MO', '👏'],
      ['SA', '👏'], ['SI', '👏'], ['SU', '👏'], ['PA', '👏'], ['PI', '👏'], ['PU', '👏']
    ] },
    { name: 'Kata & Gambar', icon: '📖', subtitle: 'BUKU • BOLA • MATA', items: [
      ['BOLA', '⚽', 'BO • LA'], ['BUKU', '📚', 'BU • KU'],
      ['MATA', '👀', 'MA • TA'], ['SAPI', '🐄', 'SA • PI'],
      ['SUSU', '🥛', 'SU • SU'], ['ROTI', '🍞', 'RO • TI'],
      ['TOPI', '🧢', 'TO • PI'], ['IKAN', '🐟', 'I • KAN'],
      ['PADI', '🌾', 'PA • DI'], ['KAKI', '🦶', 'KA • KI'],
      ['PITA', '🎀', 'PI • TA'], ['MEJA', '🪑', 'ME • JA']
    ] },
    { name: 'Baca Kalimat', icon: '🗣️', subtitle: 'INI BOLA • IBU BACA', items: [
      ['INI BOLA.', '⚽', 'i-ni bo-la'], ['INI BUKU.', '📚', 'i-ni bu-ku'],
      ['AKU MAKAN ROTI.', '🍞', 'a-ku ma-kan ro-ti'], ['SAPI MAKAN.', '🐄', 'sa-pi ma-kan'],
      ['INI TOPI.', '🧢', 'i-ni to-pi'], ['IBU BACA BUKU.', '👩📚', 'i-bu ba-ca bu-ku'],
      ['AKU MINUM SUSU.', '🥛', 'a-ku mi-num su-su'], ['ADA IKAN.', '🐟', 'a-da i-kan'],
      ['INI MEJA.', '🪑', 'i-ni me-ja'], ['BOLA ITU BIRU.', '🔵⚽', 'bo-la i-tu bi-ru'],
      ['ADA DUA KAKI.', '🦶🦶', 'a-da du-a ka-ki'], ['INI PITA.', '🎀', 'i-ni pi-ta']
    ] },
    { name: 'Belajar Berhitung', icon: '🔢', subtitle: '1 + 1 • 2 + 3', items: [
      ['1', '🍎', '1 - 0', 'satu dikurangi nol'],
      ['2', '🍎🍎', '1 + 1', 'satu ditambah satu'],
      ['3', '🍎🍎🍎', '2 + 1', 'dua ditambah satu'],
      ['4', '🍎🍎🍎🍎', '2 + 2', 'dua ditambah dua'],
      ['5', '🍎🍎🍎🍎🍎', '3 + 2', 'tiga ditambah dua'],
      ['6', '🍊🍊🍊🍊🍊🍊', '3 + 3', 'tiga ditambah tiga'],
      ['7', '🍊🍊🍊🍊🍊🍊🍊', '4 + 3', 'empat ditambah tiga'],
      ['8', '⭐⭐⭐⭐⭐⭐⭐⭐', '5 + 3', 'lima ditambah tiga'],
      ['9', '⭐⭐⭐⭐⭐⭐⭐⭐⭐', '5 + 4', 'lima ditambah empat'],
      ['10', '⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐', '5 + 5', 'lima ditambah lima']
    ] }
  ];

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
            <div class="nr-brand">🌈 NGABRAG MINI <small>BERMAIN • MENDENGAR • MEMBACA</small></div>
            <button id="nr-exit" class="nr-exit" type="button" aria-label="Tahan dua detik untuk kembali ke halaman awal">🔒 Kembali (tahan)</button>
          </header>
          <main class="nr-panel">
            <section id="nr-home">
              <div class="nr-hero-emoji" aria-hidden="true">🐻 📚 🌟</div>
              <h2 class="nr-title">Ayo Belajar Membaca!</h2>
              <p class="nr-lead">Dengarkan suara, lihat gambar, lalu sentuh jawaban.</p>
              <div id="nr-levels" class="nr-levels"></div>
              <div class="nr-menu-actions">
                <button type="button" class="nr-primary" id="nr-start">▶ Ayo Mulai!</button>
                <button type="button" class="nr-secondary" id="nr-test-speech">🔊 Coba Suara</button>
              </div>
              <p class="nr-parent-note" id="nr-parent-note">👨‍👩‍👧 Untuk orang tua: kegiatan singkat tanpa timer dan tanpa hukuman jawaban salah. Panduan suara memakai pembaca bahasa Indonesia pada perangkat. Dampingi anak bila suara tidak terdengar.</p>
            </section>
            <section id="nr-game" hidden>
              <div class="nr-game-top">
                <span class="nr-stage-name" id="nr-stage-name"></span>
                <button id="nr-speak" type="button" class="nr-repeat-audio">🔊 Dengar Lagi</button>
              </div>
              <div class="nr-progress" id="nr-progress" role="status" aria-label="Kemajuan belajar"></div>
              <div class="nr-question">
                <div class="nr-question-emoji" id="nr-emoji" aria-hidden="true"></div>
                <p class="nr-question-main" id="nr-display"></p>
                <p class="nr-question-hint" id="nr-hint">Dengarkan lalu pilih, ya!</p>
              </div>
              <div id="nr-choices" class="nr-options"></div>
              <p class="nr-feedback" id="nr-feedback" role="status" aria-live="polite"></p>
              <button type="button" id="nr-menu" class="nr-secondary">🏠 Menu Belajar</button>
            </section>
            <section id="nr-finished" hidden>
              <div class="nr-hero-emoji" aria-hidden="true">🎉 🐻 🎉</div>
              <h2 class="nr-title">Hebat Sekali!</h2>
              <div class="nr-finish-stars" aria-hidden="true">🌟🌟🌟</div>
              <p id="nr-finish-message" class="nr-finish-text"></p>
              <div class="nr-menu-actions" style="margin-top:22px">
                <button type="button" id="nr-continue" class="nr-primary">▶ Lanjut Belajar</button>
                <button type="button" id="nr-again" class="nr-secondary">🔄 Main Lagi</button>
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
          levelSessions: [0, 1, 2, 3, 4].map(i => Number.isInteger(raw.levelSessions?.[i])
            ? Math.max(0, Math.min(9999, raw.levelSessions[i])) : 0)
        };
      } catch (_) { return { unlocked: 0, stars: 0, sessions: 0, levelSessions: [0, 0, 0, 0, 0] }; }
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
      this.$('#nr-continue').addEventListener('click', () => this.start(
        this.mode < 3 && (this.arenaMode || this.stats.unlocked > this.mode) ? this.mode + 1 : this.mode));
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
        button.disabled = !this.arenaMode && index > this.stats.unlocked && index !== 4;
        button.setAttribute('aria-label', button.disabled ? `Tingkat ${index + 1} belum terbuka` : `Main tingkat ${index + 1}: ${level.name}`);
        const icon = document.createElement('span');
        icon.className = 'nr-level-icon';
        icon.textContent = button.disabled ? '🔒' : level.icon;
        const desc = document.createElement('span');
        desc.textContent = `${index + 1}. ${level.name}`;
        const hint = document.createElement('small');
        hint.textContent = button.disabled ? 'Selesaikan tingkat sebelumnya'
          : index < 3 ? `Latihan ${Math.min(this.stats.levelSessions[index], UNLOCK_SESSIONS[index])}/${UNLOCK_SESSIONS[index]} • ${level.subtitle}`
            : level.subtitle;
        button.append(icon, desc, hint);
        button.addEventListener('click', () => this.start(index));
        levels.appendChild(button);
      });
      this.$('#nr-start').textContent = this.stats.sessions ? '▶ Lanjut Belajar' : '▶ Ayo Mulai!';
      this._voiceNote();
    }

    _voiceNote() {
      const note = this.$('#nr-parent-note');
      if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
        note.textContent = '👨‍👩‍👧 Perangkat ini belum menyediakan pembaca suara otomatis. Anak perlu didampingi orang tua untuk mendengar pengucapan huruf, suku kata, dan kata.';
        return;
      }
      const voices = window.speechSynthesis.getVoices?.() || [];
      if (voices.length && !voices.some(voice => /^id(-|_)/i.test(voice.lang))) {
        note.textContent = '👨‍👩‍👧 Suara Bahasa Indonesia belum terpasang di perangkat ini. Aktifkan suara TTS Bahasa Indonesia pada pengaturan perangkat atau dampingi anak membaca.';
      } else {
        note.textContent = '👨‍👩‍👧 Untuk orang tua: kegiatan singkat tanpa timer dan tanpa hukuman jawaban salah. Panduan suara menggunakan pembaca Bahasa Indonesia perangkat. Dampingi anak bila suara tidak terdengar.';
      }
    }

    start(mode) {
      if (!this.opened || !Number.isInteger(mode) || mode < 0 || mode >= LEVELS.length ||
          (!this.arenaMode && mode !== 4 && mode > this.stats.unlocked)) return;
      this._clearTimer();
      this._stopSpeech();
      this.mode = mode;
      this.question = 0;
      this.mistakes = 0;
      this.busy = false;
      this._show('game');
      this.el.dataset.readingStage = String(mode);
      this.$('#nr-stage-name').textContent = `${LEVELS[mode].icon} ${LEVELS[mode].name}  •  ⭐ ${this.stats.stars}`;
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
      this.$('#nr-emoji').textContent = this.current[1];
      this.$('#nr-display').textContent = this.mode === 4 ? `${this.current[2]} = ?`
        : this.mode >= 2 ? '❔' : this.current[0];
      this.$('#nr-hint').textContent = this.mode === 4 ? 'Hitung, lalu sentuh jawabannya!'
        : this.mode >= 2 ? 'Lihat gambar dan pilih tulisan yang sesuai!' : 'Cari tulisan yang sama!';
      this.$('#nr-feedback').textContent = '🌟 Dengarkan, lalu sentuh jawaban.';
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
        button.className = 'nr-option' + (this.mode === 2 || this.mode === 3 ? ' word' : '');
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
      for (let i = 0; i < SESSION_SIZE; i++) {
        const dot = document.createElement('span');
        dot.className = 'nr-dot' + (i < this.question ? ' done' : '');
        dot.textContent = i < this.question ? '✓' : '☆';
        progress.appendChild(dot);
      }
    }

    _answer(value, button) {
      if (!this.opened || this.busy || !this.current) return;
      if (value !== this.current[0]) {
        this.mistakes++;
        button.classList.add('try-again');
        this.$('#nr-feedback').textContent = '💛 Tidak apa-apa, coba lagi!';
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
      this.$('#nr-feedback').textContent = '🌟 Pintar! Bagus sekali!';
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
      this.$('#nr-finish-message').textContent = `Kamu mendapat ${SESSION_SIZE} bintang! ⭐ Total ${this.stats.stars} bintang. ` +
        (morePractice ? 'Ayo latihan lagi agar makin lancar!' : 'Ayo belajar lagi dengan gembira!');
      this.$('#nr-continue').textContent = morePractice ? '▶ Latihan Lagi'
        : this.mode < 3 ? '▶ Tingkat Berikutnya' : '▶ Main Lagi';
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

'use strict';

// Kampus edukasi 3D terpisah: tidak menyentuh mesin pertarungan, NPC, maupun multiplayer.
(() => {
  const CENTER = { x: 1200, z: 300, r: 55 };
  const SCHOOL = { x: -110, z: 108 }; // lahan kosong di antara ruas jalan -150/-70 dan 70/150
  const GATE = { x: -110, z: 91 }; // gerbang sekolah di sisi jalan z=70
  const STAGES = [
    { title: 'Huruf', icon: 'alphabet', sample: 'A I U', color: 0x14b8a6, x: -28, z: -7 },
    { title: 'Suku Kata', icon: 'syllables', sample: 'BA BI BU', color: 0x3b82f6, x: -15, z: -22 },
    { title: 'Kata', icon: 'book', sample: 'BOLA', color: 0xf59e0b, x: 0, z: -27 },
    { title: 'Kalimat', icon: 'sentence', sample: 'INI BOLA', color: 0xa855f7, x: 15, z: -22 },
    { title: 'Hitung', icon: 'calculator', sample: '2 + 3', color: 0xef4444, x: 28, z: -7 },
    { title: 'Pahami Cerita', icon: 'sentence', sample: 'BACA & JAWAB', color: 0x0e7490, x: -26, z: 13 },
    { title: 'Tambah & Kurang', icon: 'calculator', sample: '10 - 3', color: 0xd97706, x: 0, z: 13 },
    { title: 'Pola Angka', icon: 'calculator', sample: '2 4 6', color: 0x7c3aed, x: 26, z: 13 }
  ];

  class NgabragLearningArena {
    constructor(app, THREE, state) {
      this.app = app;
      this.T = THREE;
      this.state = state;
      this.active = false;
      this.lessonOpen = false;
      this.nearest = -1;
      this.elapsed = 0;
      this.world = app.world;
      this.scene = app.scene;
      this.world.educationArena = { ...CENTER };
      this._buildIsland();
      this._buildEntrance();
      this._buildUI();
    }

    _mat(color, extra = {}) {
      return new this.T.MeshStandardMaterial({ color, roughness: 0.84, flatShading: true, ...extra });
    }

    _mesh(group, geometry, material, x = 0, y = 0, z = 0) {
      const mesh = new this.T.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = false;
      mesh.castShadow = false;
      group.add(mesh);
      return mesh;
    }

    _sign(text, subtitle, bg) {
      const canvas = document.createElement('canvas');
      canvas.width = 448; canvas.height = 248;
      const context = canvas.getContext('2d');
      if (!context) return new this.T.MeshBasicMaterial({ color: bg, side: this.T.DoubleSide });
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, 448, 248);
      context.fillStyle = bg;
      context.fillRect(10, 10, 428, 228);
      context.strokeStyle = '#ffffff';
      context.lineWidth = 7;
      context.strokeRect(22, 22, 404, 204);
      context.textAlign = 'center';
      context.fillStyle = '#ffffff';
      context.font = 'bold 51px sans-serif';
      context.fillText(text, 224, 118, 394);
      context.font = 'bold 34px sans-serif';
      context.fillText(subtitle, 224, 183, 394);
      const texture = new this.T.CanvasTexture(canvas);
      texture.encoding = this.T.sRGBEncoding;
      return new this.T.MeshBasicMaterial({ map: texture, side: this.T.DoubleSide });
    }

    _buildIsland() {
      const T = this.T, root = new T.Group();
      root.position.set(CENTER.x, 0, CENTER.z);
      this.scene.add(root);
      this.root = root;
      const grass = this._mat(0x86efac), border = this._mat(0x047857), path = this._mat(0xfef3c7);
      this._mesh(root, new T.CylinderGeometry(59, 59, 0.75, 48), grass, 0, -0.42, 0);
      const rim = this._mesh(root, new T.TorusGeometry(57, 0.7, 6, 64), border, 0, 0.15, 0);
      rim.rotation.x = Math.PI / 2;
      this._mesh(root, new T.BoxGeometry(12, 0.05, 49), path, 0, 0.04, 2);
      this._mesh(root, new T.CylinderGeometry(14, 14, 0.09, 28), path, 0, 0.055, -11);

      // Sayap kelas mengapit lapangan belajar; tanpa atap tengah agar kamera Hero tidak terhalang.
      const schoolWall = this._mat(0xfef3c7), schoolRoof = this._mat(0x0f766e), windowMat = this._mat(0x67e8f9);
      for (const side of [-1, 1]) {
        this._mesh(root, new T.BoxGeometry(5, 6.4, 42), schoolWall, side * 49, 3.2, -10);
        this._mesh(root, new T.BoxGeometry(7, 0.7, 44), schoolRoof, side * 49, 6.8, -10);
        for (let j = 0; j < 4; j++) {
          this._mesh(root, new T.BoxGeometry(0.12, 2.2, 4.4), windowMat,
            side * 46.42, 3.6, -26 + j * 10);
        }
      }
      this._mesh(root, new T.BoxGeometry(90, 6, 5), schoolWall, 0, 3, -38);
      this._mesh(root, new T.BoxGeometry(93, 0.8, 7), schoolRoof, 0, 6.4, -38);
      this._mesh(root, new T.PlaneGeometry(19, 3.4),
        this._sign('SEKOLAH NGABRAG', 'BACA & HITUNG', '#115e59'), 0, 3.6, -35.42);

      // Pohon dan pagar poligon rendah menjaga arena ringan pada HP.
      const trunk = this._mat(0x8b5e3c), leaves = [this._mat(0x22c55e), this._mat(0x16a34a)];
      for (let i = 0; i < 11; i++) {
        const a = (i + 0.4) * Math.PI * 2 / 11;
        const x = Math.cos(a) * 47, z = Math.sin(a) * 47;
        this._mesh(root, new T.CylinderGeometry(0.45, 0.65, 3, 6), trunk, x, 1.5, z);
        this._mesh(root, new T.ConeGeometry(2.6, 6.3, 7), leaves[i % 2], x, 5.2, z);
      }

      this.stations = STAGES.map((stage, index) => {
        const group = new T.Group(); group.position.set(stage.x, 0, stage.z); root.add(group);
        const material = this._mat(stage.color);
        this._mesh(group, new T.CylinderGeometry(5.3, 5.9, 0.55, 20), material, 0, 0.23, 0);
        this._mesh(group, new T.CylinderGeometry(0.36, 0.42, 3.1, 7), this._mat(0xf8fafc), 0, 1.82, -1.7);
        const board = this._mesh(group, new T.PlaneGeometry(6.5, 3.6),
          this._sign(stage.title, stage.sample, '#' + stage.color.toString(16).padStart(6, '0')), 0, 4.1, -1.7);
        const pulse = this._mesh(group, new T.RingGeometry(4.5, 5, 28),
          new T.MeshBasicMaterial({ color: stage.color, side: T.DoubleSide, transparent: true, opacity: 0.55 }), 0, 0.54, 0);
        pulse.rotation.x = -Math.PI / 2;
        const marker = this._mesh(group, new T.IcosahedronGeometry(0.72, 0),
          new T.MeshBasicMaterial({ color: 0xfff7d6 }), 0, 6.5, 0);
        return { ...stage, index, group, board, pulse, marker,
          worldX: CENTER.x + stage.x, worldZ: CENTER.z + stage.z };
      });
      const arch = this._mesh(root, new T.BoxGeometry(17, 2.5, 0.7),
        this._mat(0x059669), 0, 6.8, 30);
      const title = this._mesh(root, new T.PlaneGeometry(15, 2.8),
        this._sign('SEKOLAH NGABRAG', 'ARENA EDUKASI', '#0f766e'), 0, 6.8, 30.42);
      for (const side of [-1, 1]) {
        this._mesh(root, new T.BoxGeometry(1.1, 5.5, 1.1), this._mat(0x059669), side * 7.5, 3.1, 30);
      }
    }

    _buildEntrance() {
      const T = this.T;
      // Sekolah kota berada di petak kosong, tidak menggantikan bangunan/misi lain.
      const school = new T.Group();
      school.position.set(SCHOOL.x, this.world.getGroundHeight(SCHOOL.x, SCHOOL.z), SCHOOL.z);
      this.scene.add(school);
      this.citySchool = school;
      const cream = this._mat(0xfff4d6), teal = this._mat(0x0f766e), glass = this._mat(0x7dd3fc);
      const yellow = this._mat(0xfbbf24), dark = this._mat(0x134e4a);
      this._mesh(school, new T.BoxGeometry(39, 0.18, 26), this._mat(0xcbd5e1), 0, 0.05, -0.8);
      this._mesh(school, new T.BoxGeometry(32, 8, 18), cream, 0, 4, 0);
      this._mesh(school, new T.BoxGeometry(35, 0.9, 20), teal, 0, 8.35, 0);
      this._mesh(school, new T.BoxGeometry(8, 5, 0.25), dark, 0, 2.5, -9.12);
      this._mesh(school, new T.BoxGeometry(4.5, 4.3, 0.3), glass, 0, 2.15, -9.31);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const x = side * (7.1 + i * 3.5);
          this._mesh(school, new T.BoxGeometry(2.3, 2.4, 0.22), glass, x, 4.8, -9.13);
          this._mesh(school, new T.BoxGeometry(2.5, 0.17, 0.36), dark, x, 3.55, -9.33);
        }
      }
      this._mesh(school, new T.BoxGeometry(18, 2.5, 0.35),
        this._sign('SEKOLAH NGABRAG', 'BEKASI–KARAWANG', '#0f766e'), 0, 7.4, -9.55);
      for (const side of [-1, 1]) {
        this._mesh(school, new T.BoxGeometry(1.2, 6, 1.2), yellow, side * 17.8, 3.1, -10);
      }
      this.world.addBoxCollider?.(SCHOOL.x, SCHOOL.z, 32, 18);
      this.world.school = { ...GATE, name: 'Sekolah Ngabrag', building: { ...SCHOOL } };

      const root = new T.Group();
      root.position.set(GATE.x, this.world.getGroundHeight(GATE.x, GATE.z), GATE.z);
      this.scene.add(root);
      this._mesh(root, new T.BoxGeometry(4.3, 0.14, 30), this._mat(0xfef9c3), 0, 0.04, -5);
      const emerald = this._mat(0x10b981);
      const base = this._mesh(root, new T.CylinderGeometry(2.8, 3, 0.36, 20), emerald, 0, 0.18, 0);
      base.receiveShadow = false;
      const portal = this._mesh(root, new T.TorusGeometry(2.2, 0.18, 7, 28),
        new T.MeshBasicMaterial({ color: 0x34d399 }), 0, 2.8, 0);
      this._mesh(root, new T.PlaneGeometry(7.2, 2.2), this._sign('SEKOLAH', 'BELAJAR [E]', '#047857'), 0, 5.7, -0.3);
      this.cityGate = { root, portal };
    }

    drawMinimap(canvas, origin) {
      if (!canvas || !origin || this.active || this.app.forest?.active) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const rawX = canvas.width / 2 + (GATE.x - origin.x) * 0.58;
      const rawY = canvas.height / 2 + (GATE.z - origin.z) * 0.58;
      const x = Math.max(10, Math.min(canvas.width - 10, rawX));
      const y = Math.max(10, Math.min(canvas.height - 10, rawY));
      ctx.save();
      ctx.fillStyle = '#047857'; ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('S', x, y);
      ctx.fillStyle = '#fef08a'; ctx.font = 'bold 8px sans-serif';
      ctx.fillText('Sekolah', Math.max(19, Math.min(canvas.width - 19, x)),
        y < 21 ? y + 15 : y - 14);
      ctx.restore();
    }

    _buildUI() {
      const ui = document.createElement('section');
      ui.id = 'ng-learning-arena';
      ui.hidden = true;
      ui.innerHTML = `<div class="nla-header">
        <div class="nla-title">${window.NgabragUIIcons?.svg('school') || ''} SEKOLAH NGABRAG <small>Pilih kelas untuk belajar</small></div>
        <button id="nla-exit" type="button" class="nla-parent-exit">${window.NgabragUIIcons?.svg('lock') || ''} Keluar (tahan)</button>
      </div>
      <nav id="nla-stations" class="nla-stations" aria-label="Pilih pos belajar"></nav>
      <div id="nla-nearby" class="nla-nearby" hidden>
        <strong id="nla-nearby-name"></strong>
        <button id="nla-interact" type="button">${window.NgabragUIIcons?.svg('book') || ''} Mulai Belajar (E)</button>
      </div>
      <p class="nla-guide">WASD / joystick untuk berjalan. Tekan E untuk mulai belajar.</p>`;
      document.body.appendChild(ui);
      this.ui = ui;
      const nav = ui.querySelector('#nla-stations');
      STAGES.forEach((stage, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'nla-station-button';
        button.setAttribute('aria-label', `Buka pos ${stage.title}`);
        const icon = document.createElement('span');
        icon.innerHTML = window.NgabragUIIcons?.svg(stage.icon) || '';
        icon.setAttribute('aria-hidden', 'true');
        const label = document.createElement('small');
        label.textContent = stage.title;
        button.append(icon, label);
        button.addEventListener('click', () => this.openLesson(index, true));
        nav.appendChild(button);
      });
      ui.querySelector('#nla-interact').addEventListener('click', () => this.interact());
      const exit = ui.querySelector('#nla-exit');
      let timer = null;
      const cancel = () => { clearTimeout(timer); timer = null; exit.classList.remove('holding'); };
      const begin = event => {
        if (!this.active || timer) return;
        event.preventDefault();
        exit.classList.add('holding');
        timer = setTimeout(() => { cancel(); this.exit(); }, 1800);
      };
      exit.addEventListener('pointerdown', begin);
      for (const event of ['pointerup', 'pointercancel', 'pointerleave', 'keyup']) exit.addEventListener(event, cancel);
      exit.addEventListener('click', event => event.preventDefault());
      exit.addEventListener('keydown', event => { if (['Enter', ' '].includes(event.key)) begin(event); });
      const cityBtn = document.createElement('button');
      cityBtn.id = 'nla-city-gate';
      cityBtn.type = 'button';
      cityBtn.hidden = true;
      cityBtn.innerHTML = `${window.NgabragUIIcons?.svg('school') || ''} Masuk Sekolah (E)`;
      cityBtn.addEventListener('click', () => this.enter(false));
      document.body.appendChild(cityBtn);
      this.cityBtn = cityBtn;
      this.nearby = ui.querySelector('#nla-nearby');
    }

    canEnterFromCity() {
      if (this.active || !this.state.started || this.state.paused || this.state.inVehicle || this.state.currentBuilding ||
          this.app.forest?.active || this.app.forest?.cityRampage || this.app.forest?.chapterScene ||
          this.app.recovery?.active || this.app.life?.busy || this.app.power?.flying ||
          this.app.multiplayer?.room?.ready || document.querySelector('dialog[open]')) return false;
      const hero = this.app.hero.pos;
      return Math.hypot(hero.x - GATE.x, hero.z - GATE.z) < 5.2;
    }

    updateEntrance() {
      const nearby = this.canEnterFromCity();
      this.cityBtn.hidden = !nearby;
      if (this.cityGate?.portal) this.cityGate.portal.rotation.z += 0.008;
      return nearby;
    }

    enter(fromStart = false) {
      if (this.active || (!fromStart && !this.canEnterFromCity())) return false;
      const hero = this.app.hero;
      this.fromStart = fromStart;
      this.saved = { pos: hero.pos.clone(), yaw: hero.yaw, cameraYaw: this.app.camCtrl.yaw };
      this.active = true;
      this.lessonOpen = false;
      this.cityBtn.hidden = true;
      this.state.currentBuilding = null;
      this.state.nearestCitizen = this.state.nearestDoor = this.state.nearestVehicle = this.state.nearestServiceZone = null;
      this.app.input?.resetMovement();
      hero.pos.set(CENTER.x, 0, CENTER.z + 23);
      hero.yaw = Math.PI;
      hero.velY = 0;
      hero.isGrounded = true;
      hero.attackTimer = hero.rollTimer = 0;
      hero.pendingHit = null;
      hero.rig.root.position.copy(hero.pos);
      hero.rig.root.rotation.y = hero.yaw;
      this.app.camCtrl.yaw = Math.PI;
      this.app.camCtrl.currentLookAt.set(CENTER.x, 1.5, CENTER.z + 23);
      const contextLabel = document.getElementById('slot-top3-label');
      if (contextLabel) { this.oldContextLabel = contextLabel.textContent; contextLabel.textContent = 'BELAJAR'; }
      document.body.classList.add('ngabrag-learning');
      this.ui.hidden = false;
      this._readSpeech('Selamat datang di Sekolah Ngabrag Bekasi–Karawang! Pilih gambar huruf, kata, kalimat, atau angka.');
      return true;
    }

    _readSpeech(message) {
      const reading = window.ngabragReading;
      if (reading?._say) reading._say(message);
    }

    update(dt) {
      if (!this.active) return;
      this.elapsed += dt;
      for (const station of this.stations) {
        station.marker.position.y = 6.4 + Math.sin(this.elapsed * 2.7 + station.index) * 0.35;
        station.marker.rotation.y += dt * 0.6;
        station.pulse.material.opacity = 0.32 + Math.sin(this.elapsed * 3.2 + station.index) * 0.16;
      }
      if (this.lessonOpen) return;
      const hero = this.app.hero.pos;
      let nearest = -1, best = 7.3;
      for (const station of this.stations) {
        const distance = Math.hypot(hero.x - station.worldX, hero.z - station.worldZ);
        if (distance < best) { best = distance; nearest = station.index; }
      }
      this.nearest = nearest;
      this.nearby.hidden = nearest < 0;
      if (nearest >= 0) this.ui.querySelector('#nla-nearby-name').innerHTML =
        (window.NgabragUIIcons?.svg(STAGES[nearest].icon) || '') + ' Pos ' + STAGES[nearest].title;
    }

    interact() {
      if (!this.active || this.lessonOpen) return false;
      if (this.nearest < 0) {
        this._readSpeech('Pilih salah satu pos belajar di bagian atas layar.');
        return false;
      }
      return this.openLesson(this.nearest, false);
    }

    openLesson(index, teleport = false) {
      if (!this.active || this.lessonOpen || !Number.isInteger(index) || index < 0 || index >= STAGES.length) return false;
      const reading = window.ngabragReading;
      if (!reading?.openArena) return false;
      if (teleport) {
        const station = this.stations[index];
        const hero = this.app.hero;
        hero.pos.set(station.worldX, 0, station.worldZ + 6.1);
        hero.yaw = Math.PI;
        hero.velY = 0;
        hero.rig.root.position.copy(hero.pos);
        this.app.camCtrl.currentLookAt.set(hero.pos.x, 1.4, hero.pos.z);
      }
      this.lessonOpen = true;
      this.app.input?.resetMovement();
      const success = reading.openArena(index, () => {
        this.lessonOpen = false;
        this.app.input?.resetMovement();
        this.ui.hidden = false;
      });
      if (!success) this.lessonOpen = false;
      return success;
    }

    exit() {
      if (!this.active) return;
      if (this.lessonOpen) window.ngabragReading?.close();
      this.active = false;
      this.lessonOpen = false;
      this.ui.hidden = true;
      this.nearby.hidden = true;
      document.body.classList.remove('ngabrag-learning');
      const contextLabel = document.getElementById('slot-top3-label');
      if (contextLabel && this.oldContextLabel != null) contextLabel.textContent = this.oldContextLabel;
      this.app.input?.resetMovement();
      if (this.saved && !this.fromStart) {
        const hero = this.app.hero;
        hero.pos.copy(this.saved.pos);
        hero.yaw = this.saved.yaw;
        hero.velY = 0;
        hero.rig.root.position.copy(hero.pos);
        this.app.camCtrl.yaw = this.saved.cameraYaw;
        this.app.camCtrl.currentLookAt.copy(hero.pos).add(new this.T.Vector3(0, 1.4, 0));
      } else {
        this.app.progress?.save();
        location.reload();
      }
    }
  }

  window.NgabragLearningArena = NgabragLearningArena;
})();

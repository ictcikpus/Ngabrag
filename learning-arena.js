'use strict';

// Pulau 3D terpisah: tidak menyentuh mesin pertarungan, NPC, maupun multiplayer.
(() => {
  const CENTER = { x: 1200, z: 300, r: 55 };
  const GATE = { x: 3, z: 19 }; // tepi jalan dekat titik mulai hero, bukan di atas bangunan
  const STAGES = [
    { title: 'Huruf', icon: '🔤', sample: 'A I U', color: 0x14b8a6, x: -28, z: -7 },
    { title: 'Suku Kata', icon: '👏', sample: 'BA BI BU', color: 0x3b82f6, x: -15, z: -22 },
    { title: 'Kata', icon: '📚', sample: 'BOLA', color: 0xf59e0b, x: 0, z: -27 },
    { title: 'Kalimat', icon: '🗣️', sample: 'INI BOLA', color: 0xa855f7, x: 15, z: -22 },
    { title: 'Hitung', icon: '🔢', sample: '2 + 3', color: 0xef4444, x: 28, z: -7 }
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
      context.fillText(text, 224, 118);
      context.font = 'bold 34px sans-serif';
      context.fillText(subtitle, 224, 183);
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

      // Pohon, taman, dan pagar poligon rendah memberi konteks 3D tanpa aset berat.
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
        this._sign('TAMAN BELAJAR', 'PANTURA', '#0f766e'), 0, 6.8, 30.42);
      for (const side of [-1, 1]) {
        this._mesh(root, new T.BoxGeometry(1.1, 5.5, 1.1), this._mat(0x059669), side * 7.5, 3.1, 30);
      }
    }

    _buildEntrance() {
      const T = this.T;
      const root = new T.Group();
      root.position.set(GATE.x, this.world.getGroundHeight(GATE.x, GATE.z), GATE.z);
      this.scene.add(root);
      const emerald = this._mat(0x10b981);
      const base = this._mesh(root, new T.CylinderGeometry(2.8, 3, 0.36, 20), emerald, 0, 0.18, 0);
      base.receiveShadow = false;
      const portal = this._mesh(root, new T.TorusGeometry(2.2, 0.18, 7, 28),
        new T.MeshBasicMaterial({ color: 0x34d399 }), 0, 2.8, 0);
      portal.rotation.y = Math.PI / 2;
      this._mesh(root, new T.PlaneGeometry(5.8, 2.2), this._sign('ARENA EDUKASI', 'MASUK E', '#047857'), 0, 5.7, 0);
      this.cityGate = { root, portal };
    }

    _buildUI() {
      const ui = document.createElement('section');
      ui.id = 'ng-learning-arena';
      ui.hidden = true;
      ui.innerHTML = `<div class="nla-header">
        <div class="nla-title">🌈 ARENA EDUKASI ANAK <small>Jelajahi taman, pilih gambar, lalu belajar!</small></div>
        <button id="nla-exit" type="button" class="nla-parent-exit">🔒 Keluar (tahan)</button>
      </div>
      <nav id="nla-stations" class="nla-stations" aria-label="Pilih pos belajar"></nav>
      <div id="nla-nearby" class="nla-nearby" hidden>
        <strong id="nla-nearby-name"></strong>
        <button id="nla-interact" type="button">📚 Mulai Belajar (E)</button>
      </div>
      <p class="nla-guide">🕹️ Jalan dengan WASD / joystick. Tekan E atau ketuk gambar pos belajar.</p>`;
      document.body.appendChild(ui);
      this.ui = ui;
      const nav = ui.querySelector('#nla-stations');
      STAGES.forEach((stage, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'nla-station-button';
        button.setAttribute('aria-label', `Buka pos ${stage.title}`);
        const icon = document.createElement('span');
        icon.textContent = stage.icon;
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
      cityBtn.textContent = '📚 Masuk Arena Edukasi (E)';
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
      this._readSpeech('Selamat datang di Taman Belajar Pantura! Pilih gambar huruf, kata, kalimat, atau angka.');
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
      if (nearest >= 0) this.ui.querySelector('#nla-nearby-name').textContent =
        STAGES[nearest].icon + ' Pos ' + STAGES[nearest].title;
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

/* Robot pelindung dikendalikan dengan rig, kombo dan kontrol Hero yang sama.
 * Model low-poly prosedural: tidak perlu aset jaringan atau physics tambahan.
 */
(() => {
  'use strict';
  const forms = Object.freeze([
    { id: 'robot_penjaga', code: 1, name: 'Robot Penjaga', price: 2800000, main: 0x2563eb, edge: 0xe2e8f0, glow: 0x38bdf8,
      desc: 'Armor biru penjaga warga. Transformasi dapat dikendalikan dengan kontrol pukul, jurus dan lari biasa.' },
    { id: 'robot_badai', code: 2, name: 'Robot Badai', price: 4900000, main: 0x6d28d9, edge: 0x94a3b8, glow: 0x67e8f9,
      desc: 'Robot perak-ungu bermata cahaya. Jurus elemen tetap dapat dipilih dari menu Jurus.' },
    { id: 'robot_garuda', code: 3, name: 'Robot Garuda', price: 8300000, main: 0xb45309, edge: 0xfde68a, glow: 0xf97316,
      desc: 'Armor emas-oranye dengan pelindung bahu lebar, untuk kisah penjaga Bekasi–Karawang.' }
  ]);
  const byId = id => forms.find(item => item.id === id) || null;
  const byCode = code => forms.find(item => item.code === Number(code)) || null;

  function applyToRig(THREE, rig, code = 0) {
    if (!rig?.root) return;
    const form = byCode(code);
    if (!form) {
      if (rig.robotArmor) rig.robotArmor.parts.forEach(part => { part.visible = false; });
      if (rig.robotArmor) rig.robotArmor.code = 0;
      return;
    }
    if (!rig.robotArmor) {
      const armor = {
        code: 0, parts: [],
        materials: {
          plate: new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.58, roughness: 0.35 }),
          trim: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.68, roughness: 0.28 }),
          glow: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.65, metalness: 0.25 }),
          visor: new THREE.MeshStandardMaterial({ color: 0x081b35, metalness: 0.75, roughness: 0.12 })
        }
      };
      // Kelompok terpisah mengikuti pivot kepala, tangan dan kaki ketika Hero beranimasi.
      function slot(pivot) {
        const g = new THREE.Group();
        pivot.add(g);
        armor.parts.push(g);
        return g;
      }
      function box(parent, kind, w, h, d, x, y, z) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), armor.materials[kind]);
        mesh.position.set(x, y, z);
        mesh.castShadow = false; // hemat biaya di HP
        parent.add(mesh);
      }
      const chest = slot(rig.torso);
      box(chest, 'plate', 0.63, 0.45, 0.39, 0, 0.33, 0);
      box(chest, 'trim', 0.52, 0.08, 0.43, 0, 0.53, 0);
      box(chest, 'glow', 0.2, 0.14, 0.045, 0, 0.37, 0.22);
      box(chest, 'trim', 0.12, 0.13, 0.07, -0.15, 0.38, 0.22);
      box(chest, 'trim', 0.12, 0.13, 0.07, 0.15, 0.38, 0.22);
      const hip = slot(rig.pelvis);
      box(hip, 'plate', 0.53, 0.25, 0.34, 0, 0.01, 0);
      box(hip, 'glow', 0.15, 0.06, 0.04, 0, 0.06, 0.19);
      const helm = slot(rig.head);
      box(helm, 'plate', 0.46, 0.44, 0.46, 0, 0.19, 0);
      box(helm, 'trim', 0.5, 0.1, 0.42, 0, 0.41, -0.025);
      box(helm, 'visor', 0.39, 0.12, 0.08, 0, 0.21, 0.24);
      box(helm, 'glow', 0.28, 0.043, 0.08, 0, 0.24, 0.29);
      for (const pivot of [rig.leftShoulderPivot, rig.rightShoulderPivot]) {
        const shoulder = slot(pivot);
        box(shoulder, 'plate', 0.27, 0.28, 0.25, 0, -0.10, 0);
        box(shoulder, 'trim', 0.28, 0.07, 0.26, 0, 0.04, 0);
      }
      for (const pivot of [rig.leftElbowPivot, rig.rightElbowPivot]) {
        const arm = slot(pivot);
        box(arm, 'plate', 0.21, 0.3, 0.21, 0, -0.15, 0);
        box(arm, 'glow', 0.14, 0.065, 0.035, 0, -0.18, 0.12);
        box(arm, 'trim', 0.23, 0.14, 0.25, 0, -0.3, 0);
      }
      for (const pivot of [rig.leftHipPivot, rig.rightHipPivot]) {
        const thigh = slot(pivot);
        box(thigh, 'plate', 0.25, 0.38, 0.27, 0, -0.21, 0);
        box(thigh, 'trim', 0.23, 0.075, 0.29, 0, -0.38, 0);
      }
      for (const pivot of [rig.leftKneePivot, rig.rightKneePivot]) {
        const calf = slot(pivot);
        box(calf, 'plate', 0.23, 0.38, 0.26, 0, -0.17, 0);
        box(calf, 'glow', 0.13, 0.12, 0.035, 0, -0.18, 0.15);
        box(calf, 'trim', 0.27, 0.11, 0.32, 0, -0.39, 0.055);
      }
      rig.robotArmor = armor;
    }
    const armor = rig.robotArmor;
    if (armor.code !== form.code) {
      armor.materials.plate.color.setHex(form.main);
      armor.materials.trim.color.setHex(form.edge);
      armor.materials.glow.color.setHex(form.glow);
      armor.materials.glow.emissive.setHex(form.glow);
      armor.code = form.code;
    }
    armor.parts.forEach(part => { part.visible = true; });
  }

  class RobotController {
    constructor(app, THREE, state) {
      this.app = app;
      this.THREE = THREE;
      this.state = state;
      this.remaining = 0;
      this.cooldown = 0;
      this._updateButton();
    }

    _updateButton() {
      const el = document.getElementById('btn-hud-robot');
      if (!el) return;
      el.setAttribute('aria-pressed', this.state.robotForm ? 'true' : 'false');
      const label = el.querySelector('[data-robot-label]');
      if (label) label.textContent = this.state.robotForm ? 'NORMAL' : 'ROBOT';
      el.title = this.state.robotForm ? 'Kembali ke wujud Hero (T)' : 'Transformasi Robot (T)';
    }

    activate(id = this.state.activeRobot) {
      const form = byId(id);
      if (!form || !this.state.ownedItems.has(id)) return false;
      if (!this.state.started || this.state.paused || this.state.inVehicle || this.app.learningArena?.active || this.app.life?.busy) return false;
      if (this.cooldown > 0) { this.app.showRobotNotice?.(`Energi robot mengisi: ${Math.ceil(this.cooldown)} detik`); return false; }
      if (this.state.nitro < 25) { this.app.showRobotNotice?.('Butuh minimal 25% stamina untuk transformasi robot.'); return false; }
      this.state.activeRobot = id;
      this.state.robotForm = form.code;
      this.remaining = 90;
      applyToRig(this.THREE, this.app.hero.rig, form.code);
      this.app.fx?.screenFlash('56,189,248', 0.27, 450);
      this.app.sound?.playLevelUp?.();
      this.app.story?.record('robot-activated');
      this._updateButton();
      this.app.progress?.save();
      return true;
    }

    select(id) {
      const form = byId(id);
      if (!form || !this.state.ownedItems.has(id)) return false;
      this.state.activeRobot = id;
      // Mengganti robot saat sudah berubah tidak mengulang timer/stamina.
      if (this.state.robotForm) {
        this.state.robotForm = form.code;
        applyToRig(this.THREE, this.app.hero.rig, form.code);
      }
      this._updateButton();
      this.app.progress?.save();
      return true;
    }

    deactivate(silent = false) {
      if (!this.state.robotForm) return;
      this.state.robotForm = 0;
      this.remaining = 0;
      this.cooldown = 24;
      applyToRig(this.THREE, this.app.hero.rig, 0);
      if (!silent) this.app.showRobotNotice?.('Kembali ke wujud Hero. Robot mengisi ulang energi.');
      this._updateButton();
      this.app.progress?.save();
    }

    toggle() {
      if (this.state.robotForm) { this.deactivate(); return; }
      if (!this.state.activeRobot || !this.state.ownedItems.has(this.state.activeRobot)) {
        this.app.showRobotNotice?.('Belum punya robot. Pilih Robot di Toko.');
        this.app.shopCtrl.openShop('robot');
        return;
      }
      if (this.activate()) this.app.showRobotNotice?.(`${byId(this.state.activeRobot).name} aktif! Pukul, lari dan jurus tetap bisa dipakai.`);
    }

    update(dt) {
      this.cooldown = Math.max(0, this.cooldown - dt);
      if (!this.state.robotForm) return;
      this.remaining -= dt;
      this.state.nitro = Math.max(0, this.state.nitro - dt * 0.42);
      if (this.remaining <= 0 || this.state.nitro <= 0 || this.state.inVehicle || this.app.learningArena?.active) this.deactivate(true);
    }
  }

  window.NgabragRobot = Object.freeze({ forms, byId, byCode, applyToRig, RobotController });
})();

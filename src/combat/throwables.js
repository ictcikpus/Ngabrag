/* Visible, reusable props that the Hero can pick up and throw. */
(function (root) {
  'use strict';
  root.NgabragThrowables = class {
    constructor(app, THREE, state, showToast) {
      Object.assign(this, { app, THREE, state, showToast });
      this.held = null;
      this.cooldown = 0;
      this.hint = document.getElementById('hud-throw-item');
      this.labels = { crate: 'Peti kayu', barrel: 'Drum kosong' };
      this.objects = [
        { x: 13, z: 25, type: 'crate' }, { x: -16, z: -25, type: 'crate' },
        { x: 27, z: 31, type: 'barrel' }, { x: 168, z: -37, type: 'barrel' },
        { x: -162, z: 38, type: 'crate' }, { x: 40, z: 179, type: 'barrel' }
      ].map(({ x, z, type }) => {
        const spot = new THREE.Vector3(x, app.world.getGroundHeight(x, z) + 0.42, z);
        const mesh = this._mesh(type);
        mesh.position.copy(spot);
        app.scene.add(mesh);
        return { mesh, spot, type, phase: 'ready', timer: 0, vel: new THREE.Vector3() };
      });
    }

    _mesh(type) {
      const T = this.THREE;
      const group = new T.Group();
      const barrel = type === 'barrel';
      const side = new T.MeshStandardMaterial({ color: barrel ? 0xad532e : 0xb08854, roughness: 0.82 });
      const trim = new T.MeshStandardMaterial({ color: barrel ? 0xd9b496 : 0x593c26, roughness: 0.83 });
      const shell = new T.Mesh(barrel ? new T.CylinderGeometry(0.33, 0.35, 0.77, 10) : new T.BoxGeometry(0.78, 0.74, 0.76), side);
      shell.castShadow = true;
      group.add(shell);
      for (const y of [-0.26, 0.26]) {
        const band = new T.Mesh(barrel ? new T.CylinderGeometry(0.367, 0.367, 0.06, 10) : new T.BoxGeometry(0.80, 0.11, 0.79), trim);
        band.position.y = y;
        group.add(band);
      }
      return group;
    }

    _canUse() {
      const { forest, recovery, sky, life, learningArena } = this.app;
      return this.state.started && !this.state.paused && !this.state.inVehicle &&
        !this.state.vehicleTransition && !this.state.roomTransition && !recovery.active &&
        !forest.active && !forest.chapterScene && !sky.carrying && !life.busy && !learningArena?.active;
    }

    _nearby() {
      const pos = this.app.hero.pos;
      return this.objects.find(item => item.phase === 'ready' && item.spot.distanceToSquared(pos) < 2.05 ** 2);
    }

    canHandle() { return this._canUse() && Boolean(this.held || this._nearby() || this.app.physics?.canHandle()); }

    act() {
      if (!this._canUse() || this.cooldown > 0) return false;
      if (this.held) {
        this._launch();
        return true;
      }
      if (this.app.physics?.held) return this.app.physics.act();
      const item = this._nearby();
      if (!item) return this.app.physics?.act() || false;
      this.held = item;
      item.phase = 'held';
      this.cooldown = 0.25;
      this.app.sound.playPickup();
      this._holdMesh(item);
      return true;
    }

    _holdMesh(item) {
      const { hero } = this.app;
      const { yaw, pos } = hero;
      item.mesh.position.set(pos.x + Math.sin(yaw) * 0.70 - Math.cos(yaw) * 0.32,
        pos.y + 1.02, pos.z + Math.cos(yaw) * 0.70 + Math.sin(yaw) * 0.32);
      item.mesh.rotation.set(0, yaw, 0);
    }

    _launch() {
      const { hero, sky, sound } = this.app;
      const item = this.held;
      this.held = null;
      item.phase = 'flying';
      item.timer = 3.4;
      this.cooldown = 0.42;
      const yaw = hero.yaw;
      item.vel.set(Math.sin(yaw), 0, Math.cos(yaw));
      const aim = sky.aim(hero.pos, item.vel, 15);
      if (aim) item.vel.subVectors(aim, item.mesh.position).normalize();
      item.vel.multiplyScalar(item.type === 'barrel' ? 21 : 18);
      item.vel.y += aim ? 1.3 : this.app.power.flying ? 1.8 : 4.25;
      sound.playPunchSwing(2);
    }

    _remove(item) {
      if (this.held === item) this.held = null;
      item.phase = 'resetting';
      item.timer = 18;
      item.mesh.visible = false;
    }

    _updateProjectile(dt, item) {
      const { world, sky, citizens, fx, sound } = this.app;
      const pos = item.mesh.position;
      const prevY = pos.y;
      item.vel.y -= 13 * dt;
      pos.addScaledVector(item.vel, dt);
      item.mesh.rotation.x += dt * 6.7;
      item.mesh.rotation.z += dt * 4.3;
      item.timer -= dt;
      const damage = item.type === 'barrel' ? 27 : 22;
      if (sky.hitProjectile(pos, damage)) { this._remove(item); return; }
      const npc = citizens.list.find(c => c.hostile > 0 && !c.offShift && !c.atHome &&
        !c.grakhorCaptured && c.downTimer <= 0 &&
        Math.hypot(c.pos.x - pos.x, c.pos.y + 1 - pos.y, c.pos.z - pos.z) < 0.86);
      if (npc) {
        const push = item.vel.clone().setY(0).normalize();
        citizens.onHitCitizen(npc, damage, push, false, 2);
        sound.playHitImpact(true, false);
        fx.impactBurst(pos, push, 0.7);
        this._remove(item);
        return;
      }
      const ground = world.getGroundHeight(pos.x, pos.z);
      const surface = world.getLandingSurface(pos.x, pos.z, prevY + 0.03);
      const floor = Math.max(ground, surface ?? ground);
      const hit = pos.y < floor + 0.32 || world.isCircleBlocked(pos.x, pos.z, 0.21, pos.y);
      if (hit) {
        fx.dustPuff(pos, 5, 0.48, item.type === 'barrel' ? 0xca744f : 0xab8e68);
        sound.playBump();
      }
      if (hit || item.timer <= 0) this._remove(item);
    }

    update(dt) {
      this.cooldown = Math.max(0, this.cooldown - dt);
      if (this.held) {
        const { forest, recovery, learningArena } = this.app;
        if (this.state.inVehicle || this.state.vehicleTransition || recovery.active || forest.active || learningArena?.active) this._remove(this.held);
        else this._holdMesh(this.held);
      }
      for (const item of this.objects) {
        if (item.phase === 'flying') this._updateProjectile(dt, item);
        else if (item.phase === 'resetting') {
          item.timer -= dt;
          if (item.timer <= 0) {
            item.phase = 'ready';
            item.mesh.position.copy(item.spot);
            item.mesh.rotation.set(0, 0, 0);
            item.mesh.visible = true;
          }
        }
      }
      if (!this.hint) return;
      const physics = this.app.physics;
      const vehicle = this._canUse() && (physics?.held?.v || (!this.held && !this._nearby() && physics?.nearby()));
      if (vehicle) { this.hint.hidden = false; this.hint.textContent = `${physics.held ? 'Lempar' : 'Angkat'} mobil · ${this.state.touchUIEnabled ? 'tahan PUKUL' : 'J'}`; return; }
      const item = this._canUse() && (this.held || this._nearby());
      this.hint.hidden = !item;
      if (!item) return;
      const key = this.state.touchUIEnabled ? 'tahan PUKUL' : 'J';
      const label = `${this.held ? 'Lempar' : 'Ambil'} ${this.labels[item.type]} · ${key}`;
      if (this.hint.textContent !== label) this.hint.textContent = label;
    }
  };
})(window);

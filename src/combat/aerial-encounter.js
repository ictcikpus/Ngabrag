/* Awanraga, a local story encounter above Alun-Alun Bekasi–Karawang. */
(function (root) {
  'use strict';
  const center = { x: 0, z: 0 };
  const gateY = 22;
  const arenaY = 50;
  const maxHP = 245;
  const radius = 34;
  const ease = t => t * t * (3 - 2 * t);

  root.NgabragAerialEncounter = class {
    constructor(app, THREE, state, showToast, poses) {
      Object.assign(this, { app, THREE, state, showToast, poses });
      this.phase = 'idle';
      this.cooldown = 0;
      this.time = 0;
      this.timer = 0;
      this.attackNumber = 0;
      this.hp = maxHP;
      this.status = document.getElementById('hud-sky-boss');
      this.statusText = document.getElementById('hud-sky-boss-status');
      this.health = document.getElementById('hud-sky-boss-health');
      this._buildScene();
    }

    get carrying() { return this.phase === 'arrive' || this.phase === 'carry'; }
    get inArena() { return !['idle', 'arrive', 'carry'].includes(this.phase); }
    get vulnerable() { return this.phase === 'open' || this.phase === 'circle'; }

    _buildScene() {
      const T = this.THREE;
      this.group = new T.Group();
      this.group.visible = false;
      this.app.scene.add(this.group);
      this.boss = new T.Group();
      this.group.add(this.boss);
      const shell = new T.MeshStandardMaterial({ color: 0x202042, metalness: 0.38, roughness: 0.48, flatShading: true });
      const plates = new T.MeshStandardMaterial({ color: 0x5567ab, metalness: 0.34, roughness: 0.36, flatShading: true });
      const membrane = new T.MeshStandardMaterial({ color: 0x5057b8, emissive: 0x242d75, emissiveIntensity: 0.45,
        roughness: 0.82, side: T.DoubleSide, flatShading: true });
      this.coreMat = new T.MeshStandardMaterial({ color: 0x8df1ff, emissive: 0x52dcff, emissiveIntensity: 0.92, roughness: 0.3 });
      const part = (geometry, material, position, scale, parent = this.boss) => {
        const mesh = new T.Mesh(geometry, material);
        mesh.position.set(...position);
        mesh.scale.set(...scale);
        parent.add(mesh);
        return mesh;
      };
      const facet = new T.IcosahedronGeometry(1, 0);
      const prism = new T.OctahedronGeometry(1, 0);
      part(facet, shell, [0, 0, 0], [2.2, 0.99, 2.7]);
      part(facet, plates, [0, 0.02, 1.95], [1.25, 0.7, 1.35]);
      part(prism, this.coreMat, [0, -0.37, 2.75], [0.49, 0.54, 0.45]);
      for (const side of [-1, 1]) {
        part(prism, this.coreMat, [side * 0.68, 0.38, 2.83], [0.28, 0.14, 0.22]);
        const horn = part(prism, plates, [side * 0.77, 0.64, 1.61], [0.25, 1.32, 0.26]);
        horn.rotation.z = -side * 0.61;
      }
      this.claws = [-1, 1].map(side => {
        const claw = part(prism, plates, [side * 0.62, -1.51, 0], [0.26, 0.98, 0.35]);
        claw.rotation.z = side * 0.28;
        claw.visible = false;
        return claw;
      });
      this.wings = [-1, 1].map(side => {
        const wing = new T.Group();
        wing.position.x = side * 1.28;
        this.boss.add(wing);
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute([
          0, 0, 1.15, side * 2.7, 0.42, 0.82, side * 6.8, 0.05, -1.7,
          side * 4.7, -0.1, -2.75, side * 3.3, -0.15, -2.02, side * 1.1, -0.2, -2.4
        ], 3));
        geo.setIndex([0, 1, 5, 1, 4, 5, 1, 2, 4, 2, 3, 4]);
        geo.computeVertexNormals();
        const sail = new T.Mesh(geo, membrane);
        wing.add(sail);
        for (const [x, y, z, size] of [[1.45, 0.25, 0.77, 1.65], [3.45, 0.27, -.03, 2.04], [5.48, 0.14, -.97, 1.66]]) {
          const spar = part(prism, plates, [side * x, y, z], [size, 0.22, 0.3], wing);
          spar.rotation.y = side * 0.34;
        }
        part(prism, this.coreMat, [side * 5.8, 0.16, -1.27], [0.82, 0.09, 0.12], wing).rotation.y = side * 0.45;
        return wing;
      });
      this.tail = new T.Group();
      this.tail.position.z = -1.37;
      this.boss.add(this.tail);
      for (let i = 0; i < 6; i++) {
        const size = 0.7 - i * 0.085;
        part(prism, i === 5 ? this.coreMat : plates, [0, -i * 0.14, -i * 0.79], [size, size * 0.75, 0.86], this.tail);
      }
      this.gate = new T.Group();
      this.gate.position.set(center.x, gateY, center.z);
      const gateMat = new T.MeshBasicMaterial({ color: 0x9bebff, transparent: true, opacity: 0.52, depthWrite: false });
      for (const y of [0, 1.1, 2.2]) {
        const ring = new T.Mesh(new T.TorusGeometry(5 - y * 0.36, 0.075, 6, 32), gateMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = y;
        this.gate.add(ring);
      }
      this.gate.visible = false;
      this.app.scene.add(this.gate);
      const cloudMat = new T.MeshStandardMaterial({ color: 0xc7dbff, roughness: 1, flatShading: true });
      const clouds = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), cloudMat, 45);
      const dummy = new T.Object3D();
      for (let i = 0; i < 45; i++) {
        const angle = i * 2.39996;
        const distance = 7 + Math.sqrt(i) * 8.3;
        dummy.position.set(Math.cos(angle) * distance, 34 + Math.sin(i * 3.26) * 2.4, Math.sin(angle) * distance);
        dummy.scale.set(6 + i % 5 * 2.1, 1 + i % 4 * 0.41, 5 + i % 7 * 0.96);
        dummy.updateMatrix();
        clouds.setMatrixAt(i, dummy.matrix);
      }
      this.group.add(clouds);
      this.ringMat = new T.MeshBasicMaterial({ color: 0xffc16d, transparent: true, opacity: 0.6, depthWrite: false });
      this.warning = new T.Mesh(new T.TorusGeometry(1, 0.04, 6, 36), this.ringMat);
      this.warning.rotation.x = Math.PI / 2;
      this.warning.visible = false;
      this.group.add(this.warning);
      this.target = new T.Vector3();
      this.velocity = new T.Vector3();
      this.from = new T.Vector3();
      this.to = new T.Vector3();
    }

    _setPhase(phase, duration, label) {
      this.phase = phase;
      this.timer = duration;
      this.duration = duration;
      if (this.statusText) this.statusText.textContent = label;
    }

    _healthBar() {
      if (this.health) this.health.value = this.hp;
    }

    _start() {
      const { hero, sound, camCtrl } = this.app;
      this.hp = maxHP;
      this.attackNumber = 0;
      this.boss.visible = true;
      this.group.visible = true;
      this.gate.visible = false;
      if (this.status) this.status.hidden = false;
      this._healthBar();
      this.from.copy(hero.pos).add(new this.THREE.Vector3(Math.sin(hero.yaw) * 16, 7, Math.cos(hero.yaw) * 16));
      this.to.copy(hero.pos).add(new this.THREE.Vector3(Math.sin(hero.yaw) * 1.4, 3.1, Math.cos(hero.yaw) * 1.4));
      this.boss.position.copy(this.from);
      this.boss.rotation.y = hero.yaw + Math.PI;
      this.app.input.resetMovement();
      hero.pendingHit = null;
      hero.attackTimer = 0;
      sound.playTone(240, 0.7, 'triangle', 0.14, 65);
      camCtrl.addShake(0.28, 0.27);
      this._setPhase('arrive', 1.8, 'Sosok bersayap muncul dari pusaran.');
      this.showToast('“Kenapa kau membawa badai ke kota?” — Hero', 'bolt');
    }

    _carryHero() {
      const { hero } = this.app;
      hero.pos.copy(this.boss.position).add(new this.THREE.Vector3(0, -3.1, 0));
      hero.rig.root.position.copy(hero.pos);
      hero.rig.root.rotation.set(0.30, hero.yaw, 0);
      this.poses.apply(hero.rig, { ls: [-2.3, 0.12, 0.27], rs: [-2.3, -0.12, -0.27],
        le: -0.52, re: -0.52, hl: [-0.37, 0, 0.08], hr: [0.24, 0, -0.08], kl: 0.57, kr: 0.23 });
      hero.isGrounded = false;
      hero.velY = 0;
    }

    clampHero(pos) {
      const dx = pos.x - center.x, dz = pos.z - center.z;
      const distance = Math.hypot(dx, dz);
      if (distance <= radius) return;
      pos.x = center.x + dx / distance * radius;
      pos.z = center.z + dz / distance * radius;
    }

    aim(origin, forward, reach) {
      if (!this.inArena || this.phase === 'resolved') return null;
      const pos = this.boss.position;
      const x = pos.x - origin.x, z = pos.z - origin.z;
      const flatDistance = Math.hypot(x, z);
      if (Math.abs(pos.y - origin.y) > 3.25 || flatDistance > reach ||
          (flatDistance > 0.1 && (x * forward.x + z * forward.z) / flatDistance < -0.08)) return null;
      return pos;
    }

    hitFrom(origin, forward, reach, damage) {
      if (!this.aim(origin, forward, reach)) return false;
      this._damage(damage);
      return true;
    }

    hitProjectile(point, damage) {
      if (!this.inArena || this.phase === 'resolved' || point.distanceTo(this.boss.position) > 2.15) return false;
      this._damage(damage);
      return true;
    }

    _damage(damage) {
      const { fx, sound, camCtrl } = this.app;
      const hit = this.boss.position.clone();
      const guarded = !this.vulnerable;
      this.hp = Math.max(0, this.hp - (guarded ? Math.max(1, Math.round(damage * 0.24)) : damage));
      this._healthBar();
      fx.impactBurst(hit, new this.THREE.Vector3(0, 1, 0), guarded ? 0.45 : 0.83);
      fx.floatText(hit.add(new this.THREE.Vector3(0, 1.55, 0)), guarded ? 'PERISAI BADAI' : `−${damage}`, '#a5efff', 0.75);
      if (guarded) sound.playBlock();
      else sound.playHitImpact(true, damage > 30);
      if (this.hp > 0) return;
      this.state.skyDefeated = true;
      this.app.progress.save();
      this._setPhase('resolved', 4.25, 'Awanraga tenang. Awan membuka jalan pulang.');
      this.warning.visible = false;
      camCtrl.addShake(0.27, 0.31);
      this.showToast('“Aku menjaga awan karena takut sendirian. Terima kasih sudah mendengarkanku.” — Awanraga', 'trophy');
    }

    _hurtHero(damage) {
      const { hero, sound, fx, camCtrl, recovery } = this.app;
      const direction = this.boss?.position ? hero.pos.clone().sub(this.boss.position).setY(0).normalize() : new this.THREE.Vector3(0, 0, 0);
      const defense = hero.consumeGuard?.(direction, 0.44) || { guarded: hero.guardTimer > 0, factor: hero.guardTimer > 0 ? 0.44 : 1 };
      const guarded = defense.guarded;
      const hit = Math.max(1, Math.ceil(damage * defense.factor));
      hero.reactToPvp?.(direction, guarded, true);
      this.state.health = Math.max(0, this.state.health - hit);
      const at = hero.pos.clone();
      at.y += 1.5;
      fx.impactBurst(at, new this.THREE.Vector3(0, 1, 0), 0.88);
      fx.floatText(at, guarded ? `TANGKIS −${hit}` : `−${hit} HP`, '#fca5a5', 0.9);
      if (guarded) sound.playBlock();
      else sound.playHeroHurt();
      camCtrl.addShake(0.24, 0.27);
      if (this.state.health === 0) {
        this.leave();
        recovery.checkDamage();
      }
    }

    leave() {
      if (this.phase === 'idle') return false;
      this.phase = 'idle';
      this.cooldown = 8;
      this.group.visible = false;
      this.warning.visible = false;
      if (this.status) this.status.hidden = true;
      this.app.power.flightHeight = 22;
      return true;
    }

    _open() {
      this.warning.visible = false;
      this._setPhase('open', 2.55, 'Inti terbuka. Dekatkan Hero dan serang.');
    }

    _battle(dt) {
      const { hero, sound } = this.app;
      const pos = this.boss.position;
      const dx = hero.pos.x - pos.x, dz = hero.pos.z - pos.z;
      const flat = Math.hypot(dx, dz);
      this.boss.rotation.y = Math.atan2(dx, dz);
      if (this.phase === 'circle') {
        const angle = Math.atan2(-dz, -dx) + dt * 0.65;
        const goalDistance = Math.max(3.45, flat - dt * 14);
        this.target.set(hero.pos.x + Math.cos(angle) * goalDistance, hero.pos.y + 0.40, hero.pos.z + Math.sin(angle) * goalDistance);
        this.clampHero(this.target);
        pos.lerp(this.target, Math.min(1, dt * 5));
        if (this.timer <= 0) {
          this.attackNumber++;
          const pulse = this.attackNumber % 2 === 0;
          this.target.copy(hero.pos);
          this.warning.position.copy(pulse ? pos : hero.pos);
          this.warning.scale.setScalar(pulse ? 5.6 : 3.3);
          this.warning.visible = true;
          sound.playTone(pulse ? 530 : 340, 0.44, 'triangle', 0.13, 160);
          this._setPhase(pulse ? 'charge' : 'aim', 1.05,
            pulse ? 'Lingkar petir. Keluar dari lingkaran!' : 'Awanraga membidik. Bergerak ke samping!');
        }
      } else if (this.phase === 'aim' && this.timer <= 0) {
        this.warning.visible = false;
        this.velocity.subVectors(this.target, pos);
        this.velocity.clampLength(0, 22).multiplyScalar(2.1);
        this.diveHit = false;
        this._setPhase('dive', 0.58, 'Terjangan angin!');
      } else if (this.phase === 'dive') {
        pos.addScaledVector(this.velocity, dt);
        this.clampHero(pos);
        if (!this.diveHit && pos.distanceTo(hero.pos) < 2.75) {
          this.diveHit = true;
          this._hurtHero(22);
          if (this.phase === 'idle') return;
        }
        if (this.timer <= 0) this._open();
      } else if (this.phase === 'charge' && this.timer <= 0) {
        this.app.fx.impactBurst(pos, new this.THREE.Vector3(0, 1, 0), 1.7);
        if (pos.distanceTo(hero.pos) <= 5.6) this._hurtHero(26);
        if (this.phase !== 'idle') this._open();
      } else if (this.phase === 'open' && this.timer <= 0) {
        this._setPhase('circle', this.hp < maxHP * 0.45 ? 1.45 : 2.45, 'Awanraga berputar menyiapkan serangan.');
      }
    }

    update(dt) {
      const { hero, power, forest, multiplayer, recovery } = this.app;
      this.time += dt;
      if (this.phase === 'idle') {
        this.cooldown = Math.max(0, this.cooldown - dt);
        const available = power.flightUnlocked && !this.state.skyDefeated && !recovery.active &&
          !forest.active && !forest.chapterScene && !multiplayer?.room?.ready;
        this.gate.visible = available;
        if (!available) return;
        this.gate.rotation.y = this.time * 0.15;
        this.gate.position.y = gateY + Math.sin(this.time * 1.7) * 0.42;
        if (power.flying && this.cooldown <= 0 && hero.pos.y >= gateY - 0.5 &&
            Math.hypot(hero.pos.x - center.x, hero.pos.z - center.z) < 9) this._start();
        return;
      }
      if (!power.flying || recovery.active) { this.leave(); return; }
      this.timer -= dt;
      const progress = this.THREE.MathUtils.clamp(1 - this.timer / this.duration, 0, 1);
      if (this.phase === 'arrive') {
        this.boss.position.lerpVectors(this.from, this.to, ease(progress));
        if (this.timer <= 0) {
          this.from.copy(this.boss.position);
          this.to.set(center.x, arenaY + 3.1, center.z);
          this._setPhase('carry', 3.3, 'Awanraga membawa Hero menembus awan.');
          this.showToast('“Lihatlah dari langit. Dengarkan apa yang selama ini tak kaudengar.” — Awanraga', 'bolt');
        }
      } else if (this.phase === 'carry') {
        this.boss.position.lerpVectors(this.from, this.to, ease(progress));
        this.boss.position.x += Math.sin(progress * Math.PI) * 4.2;
        this._carryHero();
        if (this.timer <= 0) {
          this.app.input.resetMovement();
          power.flightHeight = arenaY;
          this.boss.position.add(new this.THREE.Vector3(Math.sin(hero.yaw) * 3.42, -2.6, Math.cos(hero.yaw) * 3.42));
          this._setPhase('open', 2.4, 'Gunakan serangan saat inti Awanraga terbuka.');
        }
      } else if (this.phase === 'resolved') {
        this.boss.position.y += dt * 4;
        if (this.timer <= 0) { this.leave(); return; }
      } else {
        this._battle(dt);
      }
      this.claws.forEach(claw => { claw.visible = this.phase === 'carry'; });
      const fast = this.phase === 'dive' || this.phase === 'carry';
      const flap = Math.sin(this.time * (fast ? 8.5 : 4.2)) * (fast ? 0.16 : 0.31);
      this.wings.forEach((wing, i) => { wing.rotation.z = (i === 0 ? -1 : 1) * flap; });
      this.tail.rotation.y = Math.sin(this.time * 3.3) * 0.29;
      this.coreMat.emissiveIntensity = this.vulnerable ? 1.15 + Math.sin(this.time * 6) * 0.25 : 0.48;
    }
  };
})(window);

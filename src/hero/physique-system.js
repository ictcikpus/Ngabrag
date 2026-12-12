/* Extracted NGABRAG module. Original class implementation preserved. */
(function(root) {
  'use strict';
  root.NgabragPhysique = Object.freeze({
    create({ GameState, THREE, CharacterRigFactory, GameStats, Haptics, clamp, showToast }) {
    class ExtrasSystem {
      constructor(app) {
        this.app = app;
        this.scene = app.scene;
        this.world = app.world;
        this.t = 0;
        this.m = 0;
        this.f = 0;
        this.tier = undefined;
        this.ftier = undefined;
        this.debris = [];
        this.rings = [];
        this.swimmers = [];
        this.mats = {};
        GameState.fat = Math.max(0, Math.min(1, GameState.fat || 0));
        this._buildPool();
        this._buildStable();
        this._buildBikeStand();
        this.m = this._muscleRaw();
        this.f = GameState.fat;
        this._lastKey = '';
        this.applyPhysique(app.hero.rig, true);
      }

      // ---------------- helpers ----------------
      _mat(color, rough = 0.8, extra = null) {
        const key = `${color}|${rough}|${extra ? JSON.stringify(extra) : ''}`;
        if (!this.mats[key]) this.mats[key] = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough }, extra || {}));
        return this.mats[key];
      }

      _box(parent, w, h, d, mat, x, y, z, cast = true) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        m.castShadow = cast;
        m.receiveShadow = true;
        parent.add(m);
        return m;
      }

      // ======================== FISIK: OTOT & GENDUT ========================
      _muscleRaw() {
        // Combat XP isn't proof of a workout. A new Hero stays naturally built
        // until they train; this separate stat is saved and sent to peers.
        return clamp((Number(GameState.physique?.muscleXP) || 0) / 48, 0, 1);
      }

      _tierOf(m) { return m >= 0.8 ? 3 : (m >= 0.55 ? 2 : (m >= 0.3 ? 1 : 0)); }

      _ftierOf(f, cur) {
        if (cur === 2) return f < 0.55 ? (f < 0.28 ? 0 : 1) : 2;
        if (cur === 1) return f >= 0.62 ? 2 : (f < 0.26 ? 0 : 1);
        return f >= 0.6 ? 2 : (f >= 0.34 ? 1 : 0);
      }

      onEat(item) {
        let add = clamp((item.hpGain || 10) * 0.0016 + (item.nitroGain || 0) * 0.0007, 0.012, 0.13);
        if (item.id === 'food_protein') add *= 0.25;
        if (item.consumeType === 'drink' && item.id !== 'food_kopi_susu') add *= 0.5;
        GameState.fat = clamp((GameState.fat || 0) + add, 0, 1);
      }

      onTrain(pts, kind = 'strength') {
        const effort = clamp(Number(pts) || 0, 0, 3);
        if (effort <= 0) return;
        GameState.physique ||= { muscleXP: 0 };
        // Resistance training develops muscle. Sustained swimming adds a small
        // amount; cardio is good for endurance and fat, not instant big arms.
        const muscleGain = kind === 'strength' ? effort : kind === 'swim' ? effort * 0.12 : 0;
        GameState.physique.muscleXP = clamp((Number(GameState.physique.muscleXP) || 0) + muscleGain, 0, 48);
        GameState.fat = Math.max(0, (GameState.fat || 0) - 0.011 * effort);
        this.app.progress?.bump('train');
      }

      _buildPh(rig) {
        const b = rig.body;
        const sk = rig.materials.skinMat;
        const shirt = rig.materials.shirtMat;
        const skD = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.6 });
        const torso = rig.torso;
        const P = { skD, parts: {} };
        const mk = (parent, w, h, d, mat, x, y, z) => { const m = this._box(parent, w, h, d, mat, x, y, z, false); m.visible = false; return m; };
        // An ellipsoid, not a stretched box. Use unique geometry per rig because remote rigs are disposed independently.
        P.belly = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), shirt);
        P.belly.visible = false;
        P.belly.castShadow = true;
        P.belly.receiveShadow = true;
        torso.add(P.belly);
        P.pecL = mk(torso, 0.21, 0.15, 0.06, skD, -0.12, 0.4, 0.15);
        P.pecR = mk(torso, 0.21, 0.15, 0.06, skD, 0.12, 0.4, 0.15);
        P.abs = [];
        [0.29, 0.2, 0.11].forEach(y => [-0.055, 0.055].forEach(x => P.abs.push(mk(torso, 0.09, 0.065, 0.03, skD, x, y, 0.145))));
        P.back = mk(torso, 0.5, 0.56, 0.04, shirt, 0, 0.28, -0.15);
        P.collar = mk(torso, 0.34, 0.07, 0.3, shirt, 0, 0.53, 0.0);
        P.hem = [];
        [-0.18, -0.09, 0, 0.1, 0.19].forEach((x, i) => { const h = mk(torso, 0.08, 0.11 + (i % 2) * 0.05, 0.03, shirt, x, 0.06, 0.145); h.rotation.z = (i - 2) * 0.18; P.hem.push(h); });
        P.stubs = [];
        [rig.leftShoulderPivot, rig.rightShoulderPivot].forEach((sp, i) => {
          const g = new THREE.Group();
          g.visible = false;
          sp.add(g);
          this._box(g, 0.17, 0.1, 0.17, shirt, 0, -0.06, 0, false);
          const s1 = this._box(g, 0.05, 0.1, 0.04, shirt, -0.05, -0.15, 0.04, false); s1.rotation.z = 0.25;
          const s2 = this._box(g, 0.05, 0.07, 0.04, shirt, 0.04, -0.13, -0.03, false); s2.rotation.z = -0.3;
          P.stubs.push(g);
        });
        return P;
      }

      applyPhysique(rig, force = false, remote = null) {
        const b = rig && rig.body;
        if (!b) return;
        if (!rig._ph) rig._ph = this._buildPh(rig);
        const P = rig._ph;
        const m = remote ? clamp(remote.muscle, 0, 1) : this.m;
        const f = remote ? clamp(remote.fat, 0, 1) : this.f;
        const tier = remote ? clamp(remote.tier, 0, 3) : (this.tier || 0);
        const appearance = remote?.appearance || GameState.appearance;
        const mv = m * (1 - 0.75 * f);
        const sk = rig.materials.skinMat;
        const shirt = rig.materials.shirtMat;
        P.skD.color.copy(sk.color).multiplyScalar(0.8);

        const cx = 1 + 0.22 * mv + 0.4 * f;
        const cz = 1 + 0.16 * mv + 0.45 * f;
        b.chest.scale.set(cx, 1, cz);
        b.hip.scale.set(1 + 0.1 * mv + 0.45 * f, 1, 1 + 0.35 * f);
        const ua = 1 + 0.7 * mv + 0.12 * f;
        const fa = 1 + 0.45 * mv + 0.08 * f;
        const th = 1 + 0.3 * mv + 0.45 * f;
        b.uaL.scale.set(ua, 1, ua); b.uaR.scale.set(ua, 1, ua);
        b.faL.scale.set(fa, 1, fa); b.faR.scale.set(fa, 1, fa);
        b.thL.scale.set(th, 1, th); b.thR.scale.set(th, 1, th);
        const sh = 1 + 0.15 * mv + 0.14 * f;
        b.shL.scale.set(sh, 1, sh); b.shR.scale.set(sh, 1, sh);
        rig.leftShoulderPivot.position.x = 0.32 + 0.07 * mv + 0.05 * f;
        rig.rightShoulderPivot.position.x = -(0.32 + 0.07 * mv + 0.05 * f);
        rig.leftHipPivot.position.x = 0.13 + 0.04 * f;
        rig.rightHipPivot.position.x = -(0.13 + 0.04 * f);
        b.headMesh.scale.set(1 + 0.22 * f, 1, 1 + 0.15 * f);

        // baju sobek
        b.uaL.material = b.uaR.material = tier >= 1 ? sk : shirt;
        b.chest.material = tier >= 2 ? sk : shirt;
        P.stubs.forEach(g => { g.visible = tier >= 1 && tier < 3; g.scale.set(ua, 1, ua); });
        P.back.visible = tier === 2;
        P.back.position.z = -(0.14 * cz + 0.01);
        P.back.scale.set(cx, 1, 1);
        P.collar.visible = tier >= 2;
        P.collar.scale.set(cx * 0.9, 1, cz);
        P.tier = tier;
        CharacterRigFactory.applyOutfit(rig, appearance, tier);

        // perut buncit
        // Scale the round belly continuously with saved body fat. The back half blends into the torso.
        P.belly.visible = f > 0.1;
        P.belly.material = tier >= 2 ? sk : shirt;
        const bellyGrowth = clamp((f - 0.1) / 0.9, 0, 1);
        P.belly.scale.set(0.22 + 0.14 * bellyGrowth, 0.15 + 0.115 * bellyGrowth, 0.055 + 0.275 * bellyGrowth);
        P.belly.position.set(0, 0.20 - 0.025 * f, 0.14 * cz - 0.05 + 0.06 * bellyGrowth);

        // otot dada & perut kotak-kotak
        const showMuscle = tier >= 2 && mv > 0.32;
        const pm = 0.65 + 0.7 * mv;
        P.pecL.visible = P.pecR.visible = showMuscle;
        P.pecL.scale.set(pm, pm, 1 + mv); P.pecR.scale.set(pm, pm, 1 + mv);
        P.pecL.position.set(-0.12 * cx, 0.4, 0.14 * cz + 0.01);
        P.pecR.position.set(0.12 * cx, 0.4, 0.14 * cz + 0.01);
        const showAbs = showMuscle && f < 0.25;
        P.abs.forEach(a => { a.visible = showAbs; a.position.z = 0.14 * cz + 0.005; });
        // sisa sobekan di tepi bawah baju
        P.hem.forEach(h => { h.visible = tier >= 2 && f < 0.3; h.position.z = 0.14 * cz + 0.005; });
        this._at = tier;
        this._am = m;
        this._af = f;
      }

      _tearFx(tier) {
        const app = this.app;
        const hero = app.hero;
        const lines = ['', 'LENGAN BAJU ROBEK!', 'BAJU SOBEK! OTOT KEKAR!', 'BAJU HANCUR! BODY BUILDER!'];
        const up = hero.pos.clone();
        up.y += 2.5;
        if (app.fx) {
          app.fx.floatText(up, lines[tier], '#fbbf24', 1.35);
          app.fx.screenFlash('250,204,21', 0.35, 520);
          app.fx.impactBurst(hero.pos.clone().setY(hero.pos.y + 1.3), new THREE.Vector3(0, 0.4, 1), 0.9);
        }
        if (app.camCtrl && app.camCtrl.addShake) app.camCtrl.addShake(0.14, 0.3);
        app.sound.playLevelUp();
        app.sound.playNoiseBurst && app.sound.playNoiseBurst({ duration: 0.22, filterType: 'highpass', startFreq: 2600, endFreq: 900, Q: 1.1, gainVal: 0.2, wet: 0.1 });
        Haptics.buzz([40, 20, 70]);
        showToast(tier === 1 ? 'Lengan makin kekar — lengan baju robek!' : (tier === 2 ? 'Dada membesar! Bajumu sobek terkoyak otot!' : 'Fisik puncak! Bajumu hancur jadi serpihan!'), 'trophy');
        const shirtMat = hero.rig.materials.shirtMat;
        const dir = new THREE.Vector3(Math.sin(hero.yaw), 0, Math.cos(hero.yaw));
        for (let i = 0; i < 6 + tier * 3; i++) {
          const w = 0.07 + Math.random() * 0.1;
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, w * 1.4), shirtMat);
          mesh.position.copy(hero.pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 1.1 + Math.random() * 0.5, (Math.random() - 0.5) * 0.3));
          this.scene.add(mesh);
          this.debris.push({
            mesh, life: 1.6 + Math.random() * 0.6,
            v: new THREE.Vector3((Math.random() - 0.5) * 3.4 + dir.x * 1.5, 2.2 + Math.random() * 2.6, (Math.random() - 0.5) * 3.4 + dir.z * 1.5),
            r: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9)
          });
        }
      }

      _updateDebris(dt) {
        for (let i = this.debris.length - 1; i >= 0; i--) {
          const d = this.debris[i];
          d.life -= dt;
          if (d.life <= 0) { this.scene.remove(d.mesh); d.mesh.geometry.dispose(); this.debris.splice(i, 1); continue; }
          d.v.y -= 7 * dt;
          d.v.x *= 1 - 0.8 * dt; d.v.z *= 1 - 0.8 * dt;
          d.mesh.position.addScaledVector(d.v, dt);
          const gy = this.world.getGroundHeight(d.mesh.position.x, d.mesh.position.z) + 0.02;
          if (d.mesh.position.y < gy) { d.mesh.position.y = gy; d.v.set(0, 0, 0); d.r.multiplyScalar(0.1); }
          d.mesh.rotation.x += d.r.x * dt; d.mesh.rotation.y += d.r.y * dt; d.mesh.rotation.z += d.r.z * dt;
        }
      }

      // ======================== KOLAM RENANG ========================
      _buildPool() {
        const life = this.app.life;
        const CX = 36; const CZ = 106;
        const W = 24; const D = 12;
        const x0 = CX - W / 2; const x1 = CX + W / 2; const z0 = CZ - D / 2; const z1 = CZ + D / 2;
        const waterY = 0.26;
        this.pool = { x0, x1, z0, z1, waterY, exitX: x0 - 1.7, exitZ: CZ, entryX: x0 + 1.6, entryZ: CZ };
        const g = new THREE.Group();
        this.scene.add(g);
        const tile = this._mat(0xe2e8f0, 0.5);
        const stone = this._mat(0xcbd5e1, 0.85);

        // lantai dek (keramik) di sekeliling kolam
        const deckTex = (() => {
          const cv = document.createElement('canvas'); cv.width = cv.height = 128;
          const x = cv.getContext('2d'); x.fillStyle = '#d6d3d1'; x.fillRect(0, 0, 128, 128);
          x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 2;
          for (let i = 0; i <= 128; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
          const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 8); return t;
        })();
        const deck = new THREE.Mesh(new THREE.PlaneGeometry(W + 12, D + 14), new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.9 }));
        deck.rotation.x = -Math.PI / 2; deck.position.set(CX, 0.012, CZ + 0.5); deck.receiveShadow = true; g.add(deck);

        // lantai dasar kolam bergaris lintasan
        const floorTex = (() => {
          const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
          const x = cv.getContext('2d'); x.fillStyle = '#38bdf8'; x.fillRect(0, 0, 256, 128);
          x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 1.5;
          for (let i = 0; i <= 256; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); }
          for (let j = 0; j <= 128; j += 16) { x.beginPath(); x.moveTo(0, j); x.lineTo(256, j); x.stroke(); }
          x.fillStyle = '#0c4a6e';
          [32, 64, 96].forEach(y => x.fillRect(10, y - 2, 236, 4));
          return new THREE.CanvasTexture(cv);
        })();
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.4 }));
        floor.rotation.x = -Math.PI / 2; floor.position.set(CX, 0.02, CZ); floor.receiveShadow = true; g.add(floor);

        // air
        const wTex = (() => {
          const cv = document.createElement('canvas'); cv.width = cv.height = 128;
          const x = cv.getContext('2d'); x.fillStyle = 'rgba(14,165,233,1)'; x.fillRect(0, 0, 128, 128);
          for (let i = 0; i < 46; i++) {
            x.strokeStyle = `rgba(207,250,254,${0.1 + Math.random() * 0.25})`; x.lineWidth = 1 + Math.random() * 1.6;
            const px = Math.random() * 128; const py = Math.random() * 128;
            x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 9, py - 4, px + 20, py); x.stroke();
          }
          const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 2.5); return t;
        })();
        this.waterTex = wTex;
        this.waterMat = new THREE.MeshStandardMaterial({ map: wTex, transparent: true, opacity: 0.68, roughness: 0.1, metalness: 0.2, emissive: 0x0369a1, emissiveIntensity: 0.12 });
        const water = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.waterMat);
        water.rotation.x = -Math.PI / 2; water.position.set(CX, waterY, CZ); water.renderOrder = 3; g.add(water);

        // bibir kolam
        const rimH = 0.42; const rimW = 0.5;
        const rim = (w, d, x, z) => { this._box(g, w, rimH, d, stone, x, rimH / 2, z); this.world.addBoxCollider(x, z, w, d); };
        rim(W + rimW * 2, rimW, CX, z0 - rimW / 2);
        rim(W + rimW * 2, rimW, CX, z1 + rimW / 2);
        rim(rimW, D, x1 + rimW / 2, CZ);
        rim(rimW, 4.2, x0 - rimW / 2, z0 + 2.1);
        rim(rimW, 4.2, x0 - rimW / 2, z1 - 2.1);
        // tangga masuk (celah di sisi barat)
        const ladderMat = this._mat(0xe5e7eb, 0.25, { metalness: 0.8 });
        [-0.5, 0.5].forEach(dz => {
          const arc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 6, 12, Math.PI), ladderMat);
          arc.position.set(x0 - 0.25, 0.5, CZ + dz);
          arc.rotation.y = Math.PI / 2;
          g.add(arc);
        });
        for (let i = 0; i < 3; i++) this._box(g, 0.05, 0.03, 1.0, ladderMat, x0 - 0.26 - i * 0.1, 0.18 + i * 0.1, CZ, false);

        // tali lintasan
        const laneMat = [this._mat(0xef4444, 0.5), this._mat(0xf8fafc, 0.5)];
        [-2, 2].forEach(zz => {
          for (let i = 0; i < 24; i++) {
            const s = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), laneMat[i % 2]);
            s.position.set(x0 + 0.5 + i * 0.98, waterY + 0.04, CZ + zz);
            g.add(s);
          }
        });

        // papan loncat
        const board = this._box(g, 0.7, 0.08, 2.6, this._mat(0x2563eb, 0.4), x1 + 1.2, 0.85, CZ, true);
        this._box(g, 0.5, 0.85, 0.5, stone, x1 + 1.2, 0.42, CZ - 0.9);
        this.world.addBoxCollider(x1 + 1.2, CZ - 0.9, 0.7, 0.7);
        board.rotation.x = 0.04;

        // kursi berjemur & payung
        const wood = this._mat(0xb45309, 0.8);
        [[-8, z0 - 3.2], [-4, z0 - 3.2], [8, z0 - 3.2], [-8, z1 + 3.4], [8, z1 + 3.4]].forEach(([dx, zz], i) => {
          const lg = new THREE.Group(); lg.position.set(CX + dx, 0, zz); lg.rotation.y = zz < CZ ? Math.PI : 0; g.add(lg);
          this._box(lg, 0.7, 0.1, 1.9, this._mat(i % 2 ? 0xfacc15 : 0xf97316, 0.7), 0, 0.32, 0);
          const back = this._box(lg, 0.7, 0.1, 0.7, this._mat(i % 2 ? 0xfacc15 : 0xf97316, 0.7), 0, 0.6, -0.78); back.rotation.x = -0.9;
          [-0.3, 0.3].forEach(lx => [-0.8, 0.8].forEach(lz => this._box(lg, 0.06, 0.28, 0.06, wood, lx, 0.14, lz, false)));
          this.world.addBoxCollider(CX + dx, zz, 0.8, 1.9);
        });
        [[-4, z0 - 3.2, 0xef4444], [8, z1 + 3.4, 0x38bdf8]].forEach(([dx, zz, col]) => {
          this._cyl(g, 0.04, 0.04, 2.6, this._mat(0xe5e7eb, 0.4), CX + dx + 2, 1.3, zz);
          const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.5, 8), this._mat(col, 0.6)); cone.position.set(CX + dx + 2, 2.55, zz); cone.castShadow = true; g.add(cone);
        });

        // ruang bilas / loket
        const hut = new THREE.Group(); hut.position.set(CX + 2, 0, z1 + 8.6); g.add(hut);
        this._box(hut, 12, 3.2, 3.4, this._mat(0x0ea5e9, 0.7), 0, 1.6, 0);
        this._box(hut, 12.6, 0.3, 4, this._mat(0xf8fafc, 0.7), 0, 3.35, 0);
        this._box(hut, 1.6, 2.4, 0.1, this._mat(0x1e3a8a, 0.6), -3, 1.2, -1.74);
        this._box(hut, 1.6, 2.4, 0.1, this._mat(0x9d174d, 0.6), 1, 1.2, -1.74);
        this.world.addBoxCollider(CX + 2, z1 + 8.6, 12, 3.4);
        if (life && life._sign) life._sign(g, 'KOLAM RENANG', 'Tirta Bekasi–Karawang • Berenang tiap hari', '#38bdf8', 7.4, 1.5, CX + 2, 5.0, z1 + 6.9, Math.PI);

        // gerbang masuk dari jalan
        [CX - 5, CX + 5].forEach(px => this._cyl(g, 0.22, 0.22, 3.2, this._mat(0xf8fafc, 0.6), px, 1.6, z0 - 7.4));
        if (life && life._sign) life._sign(g, 'KOLAM RENANG', 'Tirta Bekasi–Karawang', '#22d3ee', 10, 1.2, CX, 3.7, z0 - 7.4, 0);

        // lampu bawah air
        if (life && life._light) life._light(CX, 1.4, CZ, 0x22d3ee, 1.8, 0.1, 24);

        // zona interaksi
        if (life) life._zone(this.pool.exitX + 0.3, CZ, 2.0, 'pool_swim', 'Berenang di Kolam Tirta Bekasi–Karawang [E]');

        // perenang & penjaga (hiasan hidup)
        const mkSwimmer = (shirt, skin, lane, spd, ph) => {
          const rig = CharacterRigFactory.createRig({ hair: 'hair_short', top: 'top_kaos', pants: 'pants_jeans', shirtColor: shirt, pantsColor: '#0ea5e9', shoesColor: '#f8fafc', skinColor: skin });
          rig.root.rotation.order = 'YXZ';
          this.scene.add(rig.root);
          this.swimmers.push({ rig, lane: CZ + lane, spd, ph, x: x0 + 4 + Math.random() * 12, dir: Math.random() < 0.5 ? 1 : -1, t: Math.random() * 6 });
        };
        mkSwimmer('#ef4444', '#c68642', -3.9, 1.5, 0);
        mkSwimmer('#f59e0b', '#8d5524', 0, 1.1, 1.2);
        mkSwimmer('#22c55e', '#e0ac69', 3.9, 1.8, 2.4);
      }

      _cyl(parent, rt, rb, h, mat, x, y, z, seg = 10) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
        m.position.set(x, y, z);
        m.castShadow = true;
        parent.add(m);
        return m;
      }

      static poseSwim(rig, t, moving, floatBack = false) {
        const ph = t * (moving ? 6.2 : 1.6);
        const amp = moving ? 1 : 0.25;
        rig.leftShoulderPivot.rotation.set(Math.PI + Math.sin(ph) * 1.5 * amp - (moving ? 0 : 1.4), 0, 0.15);
        rig.rightShoulderPivot.rotation.set(Math.PI + Math.sin(ph + Math.PI) * 1.5 * amp - (moving ? 0 : 1.4), 0, -0.15);
        rig.leftElbowPivot.rotation.set(-0.35 - Math.max(0, Math.sin(ph)) * 0.5 * amp, 0, 0);
        rig.rightElbowPivot.rotation.set(-0.35 - Math.max(0, -Math.sin(ph)) * 0.5 * amp, 0, 0);
        const kick = Math.sin(t * (moving ? 14 : 3));
        rig.leftHipPivot.rotation.set(kick * 0.38 * (moving ? 1 : 0.4), 0, 0.04);
        rig.rightHipPivot.rotation.set(-kick * 0.38 * (moving ? 1 : 0.4), 0, -0.04);
        rig.leftKneePivot.rotation.set(0.15 + Math.max(0, -kick) * 0.35, 0, 0);
        rig.rightKneePivot.rotation.set(0.15 + Math.max(0, kick) * 0.35, 0, 0);
        rig.torso.rotation.set(0, moving ? Math.sin(ph) * 0.22 : 0, 0);
        rig.head.rotation.set(floatBack ? 0.1 : -1.05, moving ? Math.sin(ph) * 0.5 : 0, 0);
        rig.pelvis.position.y = 0.95;
        rig.pelvis.rotation.set(0, 0, 0);
      }

      // menempatkan rig horizontal (telungkup) di air: x,z = titik tengah badan
      _placeSwimRig(rig, x, z, yaw, floatBack, bob) {
        const fx = Math.sin(yaw); const fz = Math.cos(yaw);
        rig.root.visible = true;
        rig.root.rotation.set(1.5, yaw, 0);
        rig.root.position.set(x - fx * 0.9, this.pool.waterY + 0.02 + bob, z - fz * 0.9);
      }

      _ring(x, z) {
        const wy = this.pool.waterY + 0.02;
        const m = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 20), new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, wy, z);
        m.renderOrder = 4;
        this.scene.add(m);
        this.rings.push({ m, t: 0 });
      }

      _updateRings(dt) {
        for (let i = this.rings.length - 1; i >= 0; i--) {
          const r = this.rings[i];
          r.t += dt;
          const k = r.t / 1.1;
          if (k >= 1) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); this.rings.splice(i, 1); continue; }
          r.m.scale.setScalar(1 + k * 4);
          r.m.material.opacity = 0.7 * (1 - k);
        }
      }

      startSwim() {
        const life = this.app.life;
        const P = this.pool;
        if (life.busy) return;
        life._begin({ type: 'swim', dist: 0, acc: 0, splT: 0, h: 0, dive: 0 });
        life.heroAct.dist = 0;
        this.app.sound.playSplash(true);
        this._ring(P.entryX, P.entryZ);
        showToast('Masuk kolam! Gerak untuk berenang • tahan Lari untuk ngebut • [E] naik', 'wave');
      }

      swimUpdate(dt, input, A, camYaw) {
        const hero = this.app.hero;
        const rig = hero.rig;
        const P = this.pool;
        const fatPen = 1 - 0.25 * (GameState.fat || 0);
        const fwdAmt = -input.moveY;
        const rightAmt = input.moveX;
        const mag = Math.min(1, Math.hypot(rightAmt, fwdAmt));
        const blend = Math.min(1, A.t / 0.7);
        const eb = blend * blend * (3 - 2 * blend);
        if (A.t < 0.7) {
          hero.pos.set(A.from.x + (P.entryX - A.from.x) * eb, A.from.y + (P.waterY - A.from.y) * eb + Math.sin(eb * Math.PI) * 0.9, A.from.z + (P.entryZ - A.from.z) * eb);
        } else {
          let wx = 0; let wz = 0;
          if (mag > 0.1) {
            wx = Math.sin(camYaw) * fwdAmt + (-Math.cos(camYaw)) * rightAmt;
            wz = Math.cos(camYaw) * fwdAmt + Math.sin(camYaw) * rightAmt;
            const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l;
          }
          const sprint = input.sprint && mag > 0.2 && GameState.nitro > 3;
          const sp = (sprint ? 3.8 : 2.2) * fatPen * mag;
          if (sprint) GameState.nitro = Math.max(0, GameState.nitro - 9 * dt);
          hero.pos.x = clamp(hero.pos.x + wx * sp * dt, P.x0 + 0.6, P.x1 - 0.6);
          hero.pos.z = clamp(hero.pos.z + wz * sp * dt, P.z0 + 0.6, P.z1 - 0.6);
          hero.pos.y = P.waterY;
          if (mag > 0.1) {
            const want = Math.atan2(wx, wz);
            let da = want - hero.yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
            hero.yaw += da * Math.min(1, dt * 7);
          }
          A.dist += sp * dt;
          if (mag > 0.12) A.acc += dt * (0.1 + mag * 0.2) * (sprint ? 1.6 : 1);
          if (A.acc >= 1 && mag > 0.12) {
            A.acc = 0;
            GameStats.add('dayaTahan', 0.6);
            GameStats.add('kelincahan', 0.15);
            this.onTrain(0.75, 'swim');
            if (this.app.fx) this.app.fx.floatText(hero.pos.clone().setY(hero.pos.y + 1.3), '+DAYA TAHAN', '#22d3ee', 0.8);
          }
          A.splT -= dt;
          if (A.splT <= 0 && mag > 0.15) {
            A.splT = sprint ? 0.3 : 0.5;
            this._ring(hero.pos.x, hero.pos.z);
            this.app.sound.playSplash(false);
            if (this.app.fx && sprint) this.app.fx.impactBurst(hero.pos.clone().setY(P.waterY + 0.3), new THREE.Vector3(-wx, 0.8, -wz), 0.25);
          }
          // keluar lewat tangga
          if (A.t > 1.4 && hero.pos.x < P.x0 + 1.3 && Math.abs(hero.pos.z - P.entryZ) < 1.4 && wx < -0.3) { this.app.life.endHeroActivity(); return true; }
        }
        const moving = mag > 0.12 && A.t > 0.7;
        A.h += ((moving ? 1 : 0.55) - A.h) * Math.min(1, dt * 4);
        const bob = Math.sin(this.t * 2.2) * 0.02;
        ExtrasSystem.poseSwim(rig, A.t, moving, false);
        this._placeSwimRig(rig, hero.pos.x, hero.pos.z, hero.yaw, false, bob);
        if (!moving) {
          rig.root.rotation.x = 1.5 - 0.1 * Math.sin(this.t * 1.5);
        }
        return true;
      }

      onSwimEnd(A) {
        const rig = this.app.hero.rig;
        rig.root.rotation.set(0, this.app.hero.yaw, 0);
        if (A.dist > 1) showToast(`Selesai berenang — ${Math.round(A.dist)} m. Badan segar!`, 'trophy');
      }

      _updateSwimmers(dt) {
        const P = this.pool;
        const near = Math.hypot(this.app.hero.pos.x - (P.x0 + P.x1) / 2, this.app.hero.pos.z - (P.z0 + P.z1) / 2) < 70;
        this.swimmers.forEach(s => {
          const slot = this.app.life.routineSlot;
          s.rig.root.visible = near && (slot === 1 || slot === 2);
          if (!s.rig.root.visible) return;
          s.t += dt;
          s.x += s.dir * s.spd * dt;
          if (s.x > P.x1 - 1.2) { s.dir = -1; this._ring(s.x, s.lane); }
          if (s.x < P.x0 + 1.4) { s.dir = 1; this._ring(s.x, s.lane); }
          ExtrasSystem.poseSwim(s.rig, s.t + s.ph, true);
          this._placeSwimRig(s.rig, s.x, s.lane, s.dir > 0 ? Math.PI / 2 : -Math.PI / 2, false, Math.sin(s.t * 2 + s.ph) * 0.02);
          if (Math.random() < dt * 0.9) this._ring(s.x, s.lane);
        });
      }

      // ======================== KANDANG KUDA ========================
      _buildStable() {
        const life = this.app.life;
        const CX = -36; const CZ = 106;
        const g = new THREE.Group();
        this.scene.add(g);
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(36, 30), this._grassHay());
        ground.rotation.x = -Math.PI / 2; ground.position.set(CX, 0.012, CZ); ground.receiveShadow = true; g.add(ground);
        const woodMat = this._mat(0x8b5a2b, 0.9);
        const post = (x, z) => this._box(g, 0.22, 1.5, 0.22, woodMat, x, 0.75, z);
        const rail = (x0, z0, x1, z1) => {
          const len = Math.hypot(x1 - x0, z1 - z0);
          const cx = (x0 + x1) / 2; const cz = (z0 + z1) / 2;
          const ang = Math.atan2(x1 - x0, z1 - z0);
          [0.55, 1.1].forEach(y => { const r = this._box(g, 0.1, 0.1, len, woodMat, cx, y, cz); r.rotation.y = ang; });
          this.world.addBoxCollider(cx, cz, Math.abs(x1 - x0) < 0.01 ? 0.4 : len, Math.abs(z1 - z0) < 0.01 ? 0.4 : len);
        };
        const X0 = CX - 16; const X1 = CX + 16; const Z0 = CZ - 13; const Z1 = CZ + 6;
        for (let x = X0; x <= X1 + 0.1; x += 4) { if (Math.abs(x - CX) > 3.9) post(x, Z0); post(x, Z1); }
        for (let z = Z0; z <= Z1 + 0.1; z += 4) { post(X0, z); post(X1, z); }
        rail(X0, Z0, CX - 4, Z0);
        rail(CX + 4, Z0, X1, Z0);
        rail(X0, Z0, X0, Z1);
        rail(X1, Z0, X1, Z1);
        rail(X0, Z1, X1, Z1);
        // lumbung kuda
        const barn = new THREE.Group(); barn.position.set(CX, 0, CZ + 12); g.add(barn);
        this._box(barn, 16, 4, 6, this._mat(0xb91c1c, 0.8), 0, 2, 0);
        const roof1 = this._box(barn, 17, 0.3, 4.2, this._mat(0x3f2a1d, 0.9), 0, 4.9, -1.6); roof1.rotation.x = 0.42;
        const roof2 = this._box(barn, 17, 0.3, 4.2, this._mat(0x3f2a1d, 0.9), 0, 4.9, 1.6); roof2.rotation.x = -0.42;
        this._box(barn, 5, 3, 0.2, this._mat(0x451a03, 0.9), 0, 1.5, -3.05);
        this._box(barn, 5.4, 0.25, 0.3, this._mat(0xf8fafc, 0.9), 0, 3.1, -3.1);
        this.world.addBoxCollider(CX, CZ + 12, 16, 6);
        if (life && life._sign) life._sign(g, 'KANDANG KUDA', 'Naik kuda keliling Bekasi–Karawang', '#f59e0b', 8, 1.4, CX, 5.8, CZ + 8.8, 0);
        // jerami & palung air
        for (let i = 0; i < 4; i++) {
          const hb = this._box(g, 1.2, 0.8, 0.8, this._mat(0xd4a24c, 1), CX - 12 + i * 1.3, 0.4, CZ + 4.2 - (i % 2) * 0.4);
          hb.rotation.y = i * 0.2;
        }
        this.world.addBoxCollider(CX - 10.7, CZ + 4.0, 5.4, 1.4);
        this._box(g, 2.8, 0.6, 0.8, this._mat(0x64748b, 0.6), CX + 10, 0.3, CZ - 10);
        this._box(g, 2.5, 0.05, 0.6, this._mat(0x38bdf8, 0.2), CX + 10, 0.58, CZ - 10, false);
        this.world.addBoxCollider(CX + 10, CZ - 10, 2.8, 0.8);
        // kuda
        const horses = [
          { name: 'Kuda Coklat "Kuncung"', color: 0x8b5a2b, x: CX - 6, z: CZ - 4, yaw: 1.2 },
          { name: 'Kuda Hitam "Bayu"', color: 0x1f1a17, x: CX + 4, z: CZ - 8, yaw: -0.6 },
          { name: 'Kuda Putih "Salju"', color: 0xe5e7eb, x: CX + 8, z: CZ - 1, yaw: 2.6 }
        ];
        horses.forEach(h => this.app.vehicles.addVehicle({ name: h.name, type: 'horse', color: h.color, maxSpeed: 15, accel: 10, turnRate: 2.7, x: h.x, z: h.z, yaw: h.yaw }));
      }

      _grassHay() {
        const cv = document.createElement('canvas'); cv.width = cv.height = 128;
        const x = cv.getContext('2d'); x.fillStyle = '#7a7040'; x.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 260; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(80,100,40,0.35)' : 'rgba(200,170,90,0.35)'; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 5); }
        const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 8);
        return new THREE.MeshStandardMaterial({ map: t, roughness: 1 });
      }

      // ======================== SEWA SEPEDA ========================
      _buildBikeStand() {
        const life = this.app.life;
        const CX = 15; const CZ = 82;
        const g = new THREE.Group();
        this.scene.add(g);
        const metal = this._mat(0x1f2937, 0.5, { metalness: 0.5 });
        [-3.2, 3.2].forEach(dx => [-1.3, 1.3].forEach(dz => this._cyl(g, 0.08, 0.08, 3, metal, CX + dx, 1.5, CZ + dz)));
        this._box(g, 7.2, 0.18, 3.2, this._mat(0x16a34a, 0.7), CX, 3.05, CZ);
        this._box(g, 6.6, 0.06, 2.6, this._mat(0x14532d, 0.9), CX, 0.02, CZ, false);
        this.world.addBoxCollider(CX - 3.2, CZ - 1.3, 0.3, 0.3);
        this.world.addBoxCollider(CX + 3.2, CZ - 1.3, 0.3, 0.3);
        this.world.addBoxCollider(CX - 3.2, CZ + 1.3, 0.3, 0.3);
        this.world.addBoxCollider(CX + 3.2, CZ + 1.3, 0.3, 0.3);
        if (life && life._sign) life._sign(g, 'SEWA SEPEDA', 'Gratis • keliling Bekasi–Karawang', '#4ade80', 5.2, 0.9, CX, 3.7, CZ - 1.4, 0);
        const cols = [0xef4444, 0x2563eb, 0xfacc15, 0x16a34a];
        cols.forEach((c, i) => this.app.vehicles.addVehicle({ name: `Sepeda Bekasi–Karawang ${i + 1}`, type: 'bicycle', color: c, maxSpeed: 9, accel: 6.5, turnRate: 2.7, x: CX - 2.7 + i * 1.8, z: CZ, yaw: Math.PI / 2 }));
      }

      // ======================== LOOP ========================
      update(dt) {
        this.t += dt;
        GameState.fat = Math.max(0, (GameState.fat || 0) - dt * 0.0004);
        const tm = this._muscleRaw();
        const tf = clamp(GameState.fat, 0, 1);
        this.m += (tm - this.m) * Math.min(1, dt * 1.5);
        this.f += (tf - this.f) * Math.min(1, dt * 1.5);
        const tier = this._tierOf(tm);
        if (this.tier === undefined) { this.tier = tier; this.ftier = this._ftierOf(tf, 0); this._lastKey = ''; }
        if (tier > this.tier) { this.tier = tier; this._tearFx(tier); this._lastKey = ''; } else if (tier < this.tier) { this.tier = tier; this._lastKey = ''; }
        const ft = this._ftierOf(tf, this.ftier);
        if (ft !== this.ftier) {
          if (ft > this.ftier) showToast(ft === 2 ? 'Hero jadi GENDUT! Gerak melambat — ayo olahraga/renang & kurangi jajan.' : 'Perut mulai buncit... kurangi jajan, rajin olahraga!', 'alert');
          else showToast(ft === 0 ? 'Badan kembali ideal. Mantap!' : 'Perut mengecil, lanjutkan olahraga!', 'trophy');
          this.ftier = ft;
        }
        const key = `${this.tier}|${this.m.toFixed(2)}|${this.f.toFixed(2)}`;
        if (key !== this._lastKey) { this._lastKey = key; this.applyPhysique(this.app.hero.rig); }
        this._updateDebris(dt);
        this._updateRings(dt);
        if (this.waterTex) { this.waterTex.offset.x += dt * 0.012; this.waterTex.offset.y += dt * 0.006; }
        if (this.pool) this._updateSwimmers(dt);
      }
    }


      return ExtrasSystem;
    }
  });
})(window);

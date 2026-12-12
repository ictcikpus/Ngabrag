/* Extracted NGABRAG module. Original class implementation preserved. */
(function(root) {
  'use strict';
  root.NgabragJurus = Object.freeze({
    create({ GameState, THREE, clamp, showToast }) {
    class JurusSystem {
      static techniques = [
        { id: 'telapak', name: 'Telapak Tenang', description: 'Dorongan dua telapak ke satu lawan.', requirement: 'Selesaikan 3 sesi ibadah.',
          unlocked: s => s.ibadah >= 3, stamina: 13, cooldown: 1.4, duration: 0.54, impact: 0.46, lunge: 2.5, reach: 3.25, cone: 0.42, damage: 1.95, combo: 3, color: '#99f6e4' },
        { id: 'sapuan', name: 'Sapuan Angin', description: 'Tendangan berputar yang mengenai beberapa lawan dalam jangkauan.', requirement: 'Selesaikan 3 sesi ibadah dan 3 sesi doa.',
          unlocked: s => s.ibadah >= 3 && s.doa >= 3, stamina: 20, cooldown: 2.1, duration: 0.67, impact: 0.44, lunge: 1.4, reach: 3.5, cone: -0.08, damage: 1.52, combo: 3, color: '#93c5fd', splash: true },
        { id: 'palu', name: 'Palu Grakhor', description: 'Hantaman berat dari atas dengan jangkauan pendek.', requirement: 'Gunakan Pil Kuat dari Grakhor.',
          unlocked: s => s.forest, stamina: 24, cooldown: 2.4, duration: 0.79, impact: 0.54, lunge: 1.3, reach: 2.9, cone: 0.45, damage: 2.65, combo: 4, color: '#facc15' },
      ];

      constructor(app) {
        this.app = app;
        this.hero = app.hero;
        this.cooldown = 0;
        this.surge = 0;
        this.surgeCooldown = 0;
        this.sparkTime = 0;
        this.scorched = new Map();
        this.sootColor = new THREE.Color(0x211a1b);
        this.flying = false;
        this.flightHeight = 8;
        this.playCheck = 2;
        this.dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
        this.modal = document.getElementById('modal-jurus');
        this.actions = document.getElementById('hud-jurus-actions');
        this.moveButton = document.getElementById('btn-use-jurus');
        this.surgeButton = document.getElementById('btn-use-petir');
        this.flightButton = document.getElementById('btn-fly-jurus');
        this.consumeButton = document.getElementById('btn-consume-pil-kuat');
        this.elemental = window.NgabragElementalCombat
          ? new window.NgabragElementalCombat(app, THREE, GameState) : null;
        this.arcs = this._createElectricArcs();
        this.guideLabel = document.getElementById('hud-power-guide');
        this.guide = null;
        this.guideMark = new THREE.Mesh(
          new THREE.CylinderGeometry(0.29, 0.74, 7, 12, 1, true),
          new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }),
        );
        this.guideMark.visible = false;
        this.app.scene.add(this.guideMark);

        document.getElementById('btn-hud-jurus').addEventListener('click', () => this.open());
        document.getElementById('btn-close-jurus').addEventListener('click', () => {
          this.modal.classList.add('hidden');
          GameState.paused = false;
        });
        this.moveButton.addEventListener('click', () => this.useTechnique());
        this.surgeButton.addEventListener('click', () => this.activateSurge());
        this.flightButton.addEventListener('click', () => this.toggleFlight());
        this.consumeButton.addEventListener('click', () => this.consumePill());
        for (const id of ['musala', 'hutan', 'latihan']) {
          document.getElementById('guide-' + id).addEventListener('click', () => this.setGuide(id));
        }
        this.guideLabel.addEventListener('click', () => { this.guide = null; this.updateGuide(); });
      }

      get selected() {
        const state = GameState.jurus;
        const unlocked = JurusSystem.techniques.filter(move => move.unlocked(state));
        return unlocked.find(move => move.id === state.selected) || unlocked[0];
      }

      get surgeUnlocked() {
        const state = GameState.jurus;
        return state.forest || (state.ibadah >= 3 && state.doa >= 3);
      }

      get damageFactor() { return this.surge > 0 ? (this.elemental?.current.multiplier || 1.75) : 1; }
      get flightUnlocked() { return GameState.jurus.forest && GameState.jurus.flightEarned; }

      open() {
        if (!GameState.started || GameState.paused) return;
        GameState.paused = true;
        this.modal.classList.remove('hidden');
        this.renderMenu();
      }

      renderMenu() {
        const state = GameState.jurus;
        const selected = this.selected?.id;
        document.getElementById('jurus-milestones').textContent =
          `Musala Bekasi–Karawang, utara alun-alun · Ibadah ${Math.min(3, state.ibadah)}/3 · Doa ${Math.min(3, state.doa)}/3`;
        document.getElementById('guide-latihan').textContent = state.training >= 3
          ? 'Tandai Samsak · Bonus latihan sudah diraih'
          : `Latihan Jurus di Samsak · ${state.training}/3 · Rp35.000`;
        const list = document.getElementById('jurus-options');
        list.replaceChildren();
        for (const move of JurusSystem.techniques) {
          const allowed = move.unlocked(state);
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.jurus = move.id;
          button.disabled = !allowed;
          button.setAttribute('aria-pressed', String(selected === move.id));
          button.className = 'rounded-xl border px-3 py-2.5 text-left text-sm ' +
            (selected === move.id ? 'border-cyan-300 bg-cyan-400/15 text-cyan-100' :
              'border-white/10 bg-slate-900 text-slate-200 disabled:text-slate-400');
          const title = document.createElement('strong');
          title.textContent = selected === move.id ? `${move.name} · Dipakai` : move.name;
          const detail = document.createElement('span');
          detail.className = 'mt-0.5 block text-xs';
          detail.textContent = allowed ? move.description : move.requirement;
          button.append(title, detail);
          button.addEventListener('click', () => {
            state.selected = move.id;
            this.app.progress.save();
            this.renderMenu();
          });
          list.append(button);
        }
        const styleList = document.getElementById('jurus-combat-styles');
        if (styleList && window.NgabragHeroCatalog) {
          styleList.replaceChildren();
          for (const style of window.NgabragHeroCatalog.styles) {
            const active = GameState.combatStyle === style.id;
            const button = document.createElement('button');
            button.type = 'button';
            button.setAttribute('aria-pressed', String(active));
            button.className = 'rounded-xl border px-2.5 py-2.5 text-left transition ' +
              (active ? 'border-amber-300 bg-amber-500/20 text-amber-100' : 'border-slate-700 bg-slate-900 text-slate-300');
            const title = document.createElement('strong');
            title.className = 'block text-xs';
            title.innerHTML = `${window.NgabragUIIcons?.svg(style.icon) || ''} ${style.name}${active ? ' ✓' : ''}`;
            const info = document.createElement('small');
            info.className = 'mt-1 block text-[10px] leading-snug text-slate-400';
            info.textContent = style.note;
            button.append(title, info);
            button.addEventListener('click', () => {
              GameState.combatStyle = style.id;
              this.app.progress?.save();
              this.renderMenu();
            });
            styleList.append(button);
          }
        }
        const elementList = document.getElementById('jurus-elements');
        if (elementList && this.elemental) {
          elementList.replaceChildren();
          for (const mode of window.NgabragElementalCombat.modes) {
            const btn = document.createElement('button');
            const active = this.elemental.current.id === mode.id;
            btn.type = 'button';
            btn.disabled = !this.surgeUnlocked;
            btn.dataset.element = mode.id;
            btn.setAttribute('aria-pressed', String(active));
            btn.className = 'rounded-xl border px-2 py-2.5 text-left transition ' +
              (active ? 'border-cyan-300 bg-cyan-500/20 text-cyan-100' :
                'border-slate-700 bg-slate-900 text-slate-300 disabled:opacity-50');
            const title = document.createElement('strong');
            title.className = 'block text-xs';
            title.innerHTML = `${window.NgabragUIIcons?.svg(mode.icon) || ''} ${mode.name}${active ? ' ✓' : ''}`;
            const description = document.createElement('small');
            description.className = 'mt-1 block text-[10px] leading-snug text-slate-400';
            description.textContent = mode.note;
            btn.append(title, description);
            btn.addEventListener('click', () => {
              if (this.elemental.select(mode.id)) this.renderMenu();
            });
            elementList.appendChild(btn);
          }
        }
        this.consumeButton.classList.toggle('hidden', state.pills === 0 || state.forest);
        this.consumeButton.textContent = `Gunakan Pil Kuat (${state.pills})`;
        document.getElementById('jurus-petir-info').textContent = this.surgeUnlocked
          ? `Mode ${this.elemental?.current.name || 'Listrik'} siap: V atau tahan JONGKOK. Aktif 18 detik.`
          : 'Mode elemen terbuka setelah 3 sesi ibadah dan 3 sesi doa, atau dengan Pil Kuat.';
        const today = this._playDate();
        const streak = state.flightEarned ? 3 : (state.lastPlayDay >= today - 1 ? Math.min(3, state.playedDays) : 0);
        const skyInfo = document.getElementById('jurus-sky-info');
        if (skyInfo) skyInfo.hidden = !this.flightUnlocked || GameState.skyDefeated === true;
        document.getElementById('jurus-flight-info').textContent = this.flightUnlocked
          ? 'Terbang/Mendarat [Y] · Naik [Spasi] · Turun [Z] · Boost [Shift]. Arahkan Hero ke atas atap untuk mendarat.'
          : `Terbang Super memerlukan Pil Kuat dan 3 hari aktif bermain berturut-turut (${streak}/3 hari). Hari dihitung saat Hero aktif bergerak (waktu WIB).`;
      }

      setGuide(id) {
        const { world, forest, life } = this.app;
        const bag = life.bags[0].base;
        this.guide = {
          musala: { name: 'Musala Bekasi–Karawang', ...world.prayerSpot, color: 0x6ee7b7,
            hint: 'Dekati area Ibadah atau Doa di teras, lalu tekan E hingga sesi selesai.' },
          hutan: { name: 'Gerbang Hutan', x: forest.EX, z: forest.EZ, color: 0xc4a4ff,
            hint: 'Masuk lewat gerbang ungu dengan berjalan kaki. Kalahkan Grakhor, lalu gunakan Pil Kuat di Menu → Jurus.' },
          latihan: { name: 'Samsak Bekasi–Karawang', x: bag.x, z: bag.z, color: 0x67e8f9,
            hint: 'Setelah membuka jurus, hadap samsak dan tekan X. Tiga jurus yang mengenai samsak memberi bonus latihan.' },
        }[id];
        this.modal.classList.add('hidden');
        GameState.paused = false;
        this.updateGuide();
      }

      _guideDestination() {
        const forest = this.app.forest;
        if (this.guide && forest?.active) {
          return { name: 'Gerbang Keluar Hutan', x: forest.exitX, z: forest.exitZ, color: 0x86efac };
        }
        return this.guide;
      }

      updateGuide() {
        let target = this._guideDestination();
        if (target?.hint && Math.hypot(this.hero.pos.x - target.x, this.hero.pos.z - target.z) < 7) {
          showToast(target.hint, 'route');
          this.guide = target = null;
        }
        this.guideMark.visible = Boolean(target);
        this.guideLabel.hidden = !target;
        if (!target) return;
        const distance = Math.round(Math.hypot(this.hero.pos.x - target.x, this.hero.pos.z - target.z));
        const text = `${target.name} · ${distance} m · ×`;
        if (this.guideLabel.textContent !== text) this.guideLabel.textContent = text;
        this.guideMark.position.set(target.x, this.app.world.getGroundHeight(target.x, target.z) + 3.5, target.z);
        this.guideMark.material.color.setHex(target.color);
      }

      drawGuide(canvas, heroPos) {
        const target = this._guideDestination();
        if (!target || !canvas) return;
        const ctx = canvas.getContext('2d');
        const x = clamp(canvas.width / 2 + (target.x - heroPos.x) * 0.58, 11, canvas.width - 11);
        const y = clamp(canvas.height / 2 + (target.z - heroPos.z) * 0.58, 11, canvas.height - 11);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#' + target.color.toString(16).padStart(6, '0');
        ctx.strokeStyle = '#08131b';
        ctx.lineWidth = 2;
        ctx.fillRect(-5, -5, 10, 10);
        ctx.strokeRect(-5, -5, 10, 10);
        ctx.restore();
      }

      recordPractice() {
        const state = GameState.jurus;
        if (state.training >= 3) return;
        state.training++;
        if (state.training === 3) {
          GameState.cash += 35000;
          this.app.sound.playLevelUp();
          showToast('Latihan jurus selesai! Bonus Rp35.000.', 'trophy');
        } else showToast(`Latihan jurus ${state.training}/3`, 'bolt');
        this.app.progress.save();
      }

      recordSession(kind) {
        const state = GameState.jurus;
        const before = JurusSystem.techniques.filter(move => move.unlocked(state));
        state[kind]++;
        const unlocked = JurusSystem.techniques.find(move => move.unlocked(state) && !before.includes(move));
        if (unlocked) {
          this.app.sound.playLevelUp();
          const extra = this.surgeUnlocked && unlocked.id === 'sapuan' ? ' dan Mode Petir' : '';
          showToast(`${unlocked.name}${extra} terbuka!`, 'bolt');
        } else {
          showToast(kind === 'ibadah' ? 'Sesi ibadah selesai.' : 'Sesi doa selesai.', 'check');
        }
        this.app.progress.save();
      }

      consumePill() {
        const state = GameState.jurus;
        if (state.forest || state.pills < 1) return;
        state.pills--;
        state.forest = true;
        state.selected = 'palu';
        this.app.sound.playLevelUp();
        showToast(this.flightUnlocked ? 'Palu Grakhor, Mode Petir, dan Terbang Super terbuka!' : 'Palu Grakhor dan Mode Petir terbuka!', 'bolt');
        this.app.progress.save();
        this.renderMenu();
      }

      canUse() {
        return GameState.started && !GameState.paused && !GameState.inVehicle
          && !GameState.vehicleTransition && !GameState.roomTransition && !this.app.life.busy
          && this.hero.rollTimer <= 0 && !(this.hero.consumeTimer > 0) && !this.app.sky?.carrying;
      }

      useTechnique({ auto = false } = {}) {
        if (!this.canUse()) return false;
        const selected = this.selected;
        if (!selected) { if (!auto) this.open(); return false; }
        if (this.cooldown > 0 || this.hero.attackTimer > 0.12) return false;
        if (GameState.nitro < selected.stamina) {
          showToast('Stamina belum cukup untuk memakai jurus.', 'bolt');
          return false;
        }
        const move = this.elemental?.enhanceTechnique(selected) || selected;
        GameState.nitro -= selected.stamina;
        this.cooldown = selected.cooldown;
        this.hero.startTechnique(move);
        this.elemental?.onCast();
        // Setiap jurus menutup rangkaian pukulan; tidak boleh memicu finisher ganda.
        this.hero.attackCombo = 0;
        this.hero.comboResetTimer = 0;
        return true;
      }

      activateSurge() {
        if (!this.canUse()) return;
        if (!this.surgeUnlocked) { this.open(); return; }
        if (this.surge > 0 || this.surgeCooldown > 0) return;
        this.surge = 18;
        this.surgeCooldown = 46;
        this.app.sound.playTone(260, 0.35, 'triangle', 0.12, 780);
        this.elemental?.onActivate();
        showToast(`Mode ${this.elemental?.current.name || 'Listrik'} aktif!`, 'bolt');
        this.update(0);
      }

      _playDate(now = new Date()) {
        return Math.floor(Date.parse(this.dayFormat.format(now) + 'T00:00:00Z') / 86400000);
      }

      recordPlayDay(now = new Date()) {
        const state = GameState.jurus;
        const today = this._playDate(now);
        const last = state.lastPlayDay;
        if (state.flightEarned || (last !== null && today <= last)) return;
        state.playedDays = last === today - 1 ? Math.min(3, state.playedDays + 1) : 1;
        state.lastPlayDay = today;
        if (state.playedDays >= 3) {
          state.flightEarned = true;
          if (this.flightUnlocked) showToast('Terbang Super terbuka! Tekan Y atau tombol Terbang.', 'bolt');
        }
        this.app.progress.save();
      }

      toggleFlight() {
        if (!GameState.started || GameState.paused || this.app.sky?.carrying) return;
        if (this.flying) {
          const p = this.hero.pos;
          const { world } = this.app;
          const floor = world.getGroundHeight(p.x, p.z);
          const surface = world.getLandingSurface(p.x, p.z, p.y + 0.035);
          if (world.isCircleBlocked(p.x, p.z, 0.58, Math.max(floor, surface ?? floor))) {
            if (this.app.playerHints) this.app.playerHints.noteObstacle('landing', 0.25);
            else showToast('Geser ke atas permukaan yang bisa dipijak untuk mendarat.', 'bolt');
            return;
          }
          this.stopFlight();
          this.update(0);
          return;
        }
        if (!this.canUse()) return;
        if (!this.flightUnlocked) { this.open(); return; }
        const { hero, world, forest } = this.app;
        const { x, y, z } = hero.pos;
        const overhead = world.getLandingSurface(x, z);
        if (forest.active || (overhead != null && overhead > y + 0.15)) {
          showToast('Geser ke tempat terbuka untuk lepas landas.', 'bolt');
          return;
        }
        this.flying = true;
        if (!this.flightTipShown && !GameState.skyDefeated && !this.app.multiplayer?.room?.ready) {
          this.flightTipShown = true;
          showToast('Ada pusaran di atas Alun-Alun. Naik melewati cincin awan untuk menyelidikinya.', 'bolt');
        }
        const ground = world.getGroundHeight(hero.pos.x, hero.pos.z);
        this.flightHeight = clamp(Math.max(8, hero.pos.y - ground), 6, 28);
        hero.pendingHit = null;
        hero.attackTimer = 0;
        hero.lungeVel = 0;
        hero.stance = GameState.heroStance = 0;
        hero.isCrouching = false;
        hero.isGrounded = false;
        hero.velY = 0;
        this.app.sound.playTone(190, 0.23, 'triangle', 0.12, 630);
        this.update(0);
      }

      adjustFlight(amount) {
        if (this.app.sky?.carrying) return;
        this.flightHeight = this.app.sky?.inArena
          ? clamp(this.flightHeight + amount, 43, 64)
          : clamp(this.flightHeight + amount, 6, 28);
      }

      stopFlight() {
        this.app.sky?.leave();
        this.flying = false;
        const hero = this.hero;
        hero.rig.root.rotation.set(0, hero.yaw, 0);
        LifePoses.apply(hero.rig, {});
        hero.velY = 0;
        hero.isGrounded = false;
      }

      updateFlight(dt, dx, dz, inputMag, boost) {
        const hero = this.hero;
        const { world, fx } = this.app;
        const length = Math.hypot(dx, dz) || 1;
        const inArena = this.app.sky?.inArena;
        const attacking = hero.attackTimer > 0;
        const speed = inArena ? (boost ? 31 : 18) : (boost ? 44 : 26);
        const distance = dt * speed * inputMag * (attacking ? 0.68 : hero.guardTimer > 0 ? 0.65 : 1);
        const limit = world.worldLimit - 0.65;
        const nextX = hero.pos.x + dx / length * distance;
        const nextZ = hero.pos.z + dz / length * distance;
        hero.pos.x = clamp(nextX, -limit, limit);
        hero.pos.z = clamp(nextZ, -limit, limit);
        if (inArena) this.app.sky.clampHero(hero.pos);
        const contact = inputMag > 0.08 ? (this.flightContact ??= { kind: null }) : null;
        if (contact) contact.kind = Math.hypot(hero.pos.x - nextX, hero.pos.z - nextZ) > 0.005 ? 'boundary' : null;
        world.resolveCircleCollision(hero.pos, 0.58, true, contact);
        if (contact?.kind) this.app.playerHints?.noteObstacle(contact.kind, dt);
        const { x, y, z } = hero.pos;
        const elevation = world.getGroundHeight(x, z);
        const surface = world.getLandingSurface(x, z, y + 0.035);
        this.landingSurfaceY = surface != null && surface > elevation + 0.35 ? surface : null;
        const targetY = Math.max(this.flightHeight + elevation, (surface ?? elevation) + 0.75);
        hero.pos.y += clamp(targetY - y, -12 * dt, 13 * dt);
        if (inputMag > 0.08) {
          const offset = Math.atan2(dx, dz) - hero.yaw;
          hero.yaw += Math.atan2(Math.sin(offset), Math.cos(offset)) * Math.min(1, dt * 11);
        }
        GameState.currentBuilding = null;
        hero.rig.root.position.copy(hero.pos);
        hero.rig.root.rotation.set(inputMag * (boost ? 0.84 : 0.57), hero.yaw, 0);
        this._poseFlight(hero, attacking);
        if (boost && inputMag > 0.1 && this.sparkTime <= 0) fx.trail(hero.pos.clone().add(new THREE.Vector3(0, 0.72, 0)), 0x38bdf8, 0.8);
      }

      _poseFlight(hero, attacking) {
        if (!attacking && hero.guardTimer > 0) {
          hero.rig.root.rotation.x *= 0.35;
          LifePoses.apply(hero.rig, { ls: [-1.2, 0.2, 0.2], rs: [-1.2, -0.2, -0.2], le: -2.1, re: -2.1,
            hl: [0.18, 0, 0.1], hr: [0.18, 0, -0.1], kl: 0.45, kr: 0.45, torso: [0.14, 0, 0] });
          return;
        }
        if (!attacking) {
          LifePoses.apply(hero.rig, {
            ls: [-1.95, 0.12, 0.21], rs: [-2.12, -0.13, -0.19], le: -0.22, re: -0.16,
            hl: [0.14, 0, 0.06], hr: [0.04, 0, -0.06], kl: 0.12, kr: 0.10, head: [-0.18, 0, 0],
          });
          return;
        }
        const phase = clamp(1 - hero.attackTimer / hero.attackDuration, 0, 1);
        const swing = Math.sin(phase * Math.PI);
        const left = hero.attackCombo % 2 === 1;
        const kind = hero.currentMove?.kind;
        const leg = kind === 'kick' || kind === 'knee';
        const both = Boolean(hero.attackTechnique);
        const leftStrike = !leg && (left || both);
        const rightStrike = !leg && (!left || both);
        const kick = kind === 'knee' ? 1.45 : 2.05;
        hero.rig.root.rotation.x *= 0.32;
        LifePoses.apply(hero.rig, {
          ls: [-1.13 - (leftStrike ? swing * 0.94 : 0), (leftStrike ? -swing * 0.3 : 0.12), 0.23],
          rs: [-1.13 - (rightStrike ? swing * 0.94 : 0), (rightStrike ? swing * 0.3 : -0.12), -0.23],
          le: leftStrike ? -1.4 + swing * 1.2 : -1.4,
          re: rightStrike ? -1.4 + swing * 1.2 : -1.4,
          hl: [leg && left ? -swing * kick : 0.24, 0.08, 0.14],
          hr: [leg && !left ? -swing * kick : 0.24, -0.08, -0.14],
          kl: leg && left && kind === 'kick' ? 0.8 - swing * 0.65 : 0.72,
          kr: leg && !left && kind === 'kick' ? 0.8 - swing * 0.65 : 0.72,
          torso: [0.04, (left ? -1 : 1) * swing * 0.48, 0],
        });
      }

      scorch(target) {
        if (this.surge <= 0) return;
        if (this.elemental && !['listrik', 'api'].includes(this.elemental.current.id)) return;
        let mark = this.scorched.get(target);
        if (!mark) {
          const mats = target.mats || [target.rig.materials.skinMat, target.rig.materials.shirtMat, target.rig.materials.pantsMat];
          mark = { mats: [...new Set(mats)].map(mat => [mat, mat.color.clone()]), time: 0, smoke: 0 };
          this.scorched.set(target, mark);
        }
        mark.time = 4.2;
        mark.smoke = 0.25;
        mark.mats.forEach(([mat, original]) => mat.color.copy(original).lerp(this.sootColor, 0.91));
        const where = target.pos.clone().add(new THREE.Vector3(0, target.mats ? 3.4 : 1.55, 0));
        this.app.fx.dustPuff(where, 8, target.mats ? 1.3 : 0.85, 0x29272b);
        const fire = this.elemental?.current.id === 'api';
        this.app.fx.floatText(where.clone().add(new THREE.Vector3(0, 0.5, 0)),
          fire ? 'MEMBARA!' : 'GOSONG!', fire ? '#fb923c' : '#a5f3fc', 0.72);
      }

      _updateScorched(dt) {
        for (const [target, mark] of this.scorched) {
          mark.time -= dt;
          mark.smoke -= dt;
          const strength = 0.91 * clamp(mark.time / 0.85, 0, 1);
          mark.mats.forEach(([mat, original]) => mat.color.copy(original).lerp(this.sootColor, strength));
          if (mark.time <= 0) this.scorched.delete(target);
          else if (mark.smoke <= 0 && (target.root || target.rig.root).visible) {
            mark.smoke = 0.43;
            const where = target.pos.clone().add(new THREE.Vector3(0, target.mats ? 3.6 : 1.85, 0));
            this.app.fx.dustPuff(where, 2, 0.7, 0x39363c);
          }
        }
      }

      _createElectricArcs() {
        const rig = this.hero.rig;
        const sites = [
          [rig.head, 0.41, 0.26],
          [rig.leftElbowPivot, -0.28, 0.18],
          [rig.rightElbowPivot, -0.28, 0.18],
        ];
        const lightCore = new THREE.LineBasicMaterial({ color: 0xd9fbff, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false });
        const outerArc = new THREE.LineBasicMaterial({ color: 0x41d9ff, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false });
        const sparkMaterial = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
        const sparkGeometry = new THREE.OctahedronGeometry(0.034, 0);
        return sites.map(([anchor, y, radius]) => {
          const group = new THREE.Group();
          group.position.y = y;
          anchor.add(group);
          group.visible = false;
          const lines = [lightCore, outerArc, outerArc].map(material => {
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3).setUsage(THREE.DynamicDrawUsage));
            const line = new THREE.Line(geometry, material);
            line.frustumCulled = false;
            group.add(line);
            return line;
          });
          const sparks = Array.from({ length: 3 }, () => {
            const spark = new THREE.Mesh(sparkGeometry, sparkMaterial);
            group.add(spark);
            return spark;
          });
          return { group, lines, sparks, radius };
        });
      }

      _scatterArcs() {
        this.arcs.forEach(({ lines, sparks, radius }) => {
          lines.forEach((line, i) => {
            const attr = line.geometry.attributes.position;
            const base = Math.random() * Math.PI * 2 + i * 2;
            for (let n = 0; n < attr.count; n++) {
              const angle = base + n * 0.46;
              const r = radius * (0.64 + Math.random() * 0.55);
              attr.setXYZ(n, Math.cos(angle) * r, (Math.random() - 0.35) * radius * 1.45, Math.sin(angle) * r);
            }
            attr.needsUpdate = true;
          });
          sparks.forEach((spark, i) => {
            const angle = Math.random() * Math.PI * 2 + i;
            spark.position.set(Math.cos(angle) * radius, (Math.random() - 0.2) * radius, Math.sin(angle) * radius);
            spark.scale.setScalar(0.5 + Math.random() * 0.8);
          });
        });
      }

      update(dt) {
        this.cooldown = Math.max(0, this.cooldown - dt);
        this.surge = Math.max(0, this.surge - dt);
        this.surgeCooldown = Math.max(0, this.surgeCooldown - dt);
        this.sparkTime -= dt;
        this._updateScorched(dt);
        const input = this.app.input;
        if (GameState.started && !GameState.paused && !GameState.jurus.flightEarned &&
            input && Math.hypot(input.moveX, input.moveY) > 0.1) {
          this.playCheck -= dt;
          if (this.playCheck <= 0) {
            this.playCheck = 2;
            this.recordPlayDay();
          }
        }
        this.elemental?.update(dt, this);
        const charged = ((this.surge > 0 && (!this.elemental || this.elemental.current.id === 'listrik')) || this.flying) && !GameState.inVehicle;
        this.arcs.forEach(({ group }) => { group.visible = charged; });
        if (charged && this.sparkTime <= 0) { this._scatterArcs(); this.sparkTime = 0.085; }
        const show = Boolean(this.selected) && !GameState.inVehicle && !this.app.life.busy && !GameState.touchUIEnabled;
        this.actions.classList.toggle('hidden', !show);
        this.moveButton.classList.toggle('hidden', !this.selected);
        this.surgeButton.classList.toggle('hidden', !this.surgeUnlocked);
        this.flightButton.classList.toggle('hidden', !this.flightUnlocked);
        const flightLabel = this.flying ? 'Mendarat [Y]' : 'Terbang [Y]';
        if (this.flightButton.textContent !== flightLabel) this.flightButton.textContent = flightLabel;
        const labels = [
          this.cooldown > 0 ? `Jurus ${Math.ceil(this.cooldown)} dtk` : 'Jurus [X]',
          this.surge > 0 ? `${this.elemental?.current.name || 'Listrik'} ${Math.ceil(this.surge)} dtk` :
            (this.surgeCooldown > 0 ? `Mode ${Math.ceil(this.surgeCooldown)} dtk` : `Mode ${this.elemental?.current.name || 'Listrik'} [V]`),
        ];
        if (this.moveButton.textContent !== labels[0]) this.moveButton.textContent = labels[0];
        if (this.surgeButton.textContent !== labels[1]) this.surgeButton.textContent = labels[1];
        const comboLabel = document.getElementById('slot-bot1-combo');
        if (comboLabel) {
          comboLabel.hidden = !this.selected || GameState.inVehicle;
          const count = this.hero.comboResetTimer > 0 ? Math.min(3, this.hero.attackCombo) : 0;
          const value = count + '/3';
          if (comboLabel.textContent !== value) comboLabel.textContent = value;
        }
        const holdHints = [
          ['slot-top1-hold', GameState.inVehicle || (Boolean(this.selected) && !this.flying)],
          ['slot-top2-hold', this.surgeUnlocked && !GameState.inVehicle],
          ['slot-top3-hold', this.flightUnlocked && !GameState.inVehicle]
        ];
        for (const [id, enabled] of holdHints) {
          const hint = document.getElementById(id);
          if (!hint) continue;
          hint.hidden = !enabled;
          if (id === 'slot-top1-hold') {
            const text = GameState.inVehicle ? 'TAHAN' : 'TAHAN X';
            if (hint.textContent !== text) hint.textContent = text;
          }
        }
        this.moveButton.disabled = this.cooldown > 0;
        this.surgeButton.disabled = this.surgeCooldown > 0;
      }
    }


      return JurusSystem;
    }
  });
})(window);

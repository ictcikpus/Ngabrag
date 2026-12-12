/* One small, temporary instruction beside the player's status. */
(function (root) {
  'use strict';
  const displayTime = 5400;
  const checkInterval = 250;
  const recentDamage = 4700;
  const obstacles = {
    boundary: ['Batas area', 'Putar balik ke jalur yang tersedia.'],
    road: ['Jalan rusak', 'Cari jalur memutar.'],
    tree: ['Pohon tumbang', 'Ambil jalur lain.'],
    obstacle: ['Jalur terhalang', 'Belok atau mundur sedikit.'],
    wall: ['Terhalang dinding', 'Cari pintu masuk atau jalur lain.'],
    'sealed-building': ['Bangunan tidak bisa dimasuki', 'Lewati dari sisi luar.'],
    traffic: ['Ada kendaraan di depan', 'Pelankan laju dan beri jarak.'],
    landing: ['Belum bisa mendarat', 'Geser ke atap atau tanah terbuka.'],
    'no-ride': ['Belum dekat kendaraan', 'Dekati kendaraan yang bisa dinaiki.'],
    'ride-unavailable': ['Belum bisa naik', 'Coba kendaraan lain atau tunggu.']
  };
  const hint = (key, title, action, priority, cooldown = 22000) => ({ key, title, action, priority, cooldown });

  root.NgabragPlayerHints = class {
    constructor(app, state, element) {
      this.app = app;
      this.state = state;
      this.element = element;
      this.title = element.querySelector('strong');
      this.action = element.querySelector('span');
      this.lastShown = new Map();
      this.lastHp = state.health;
      this.hurtAt = -Infinity;
      this.pvpHitAt = -Infinity;
      this.nextCheck = 0;
      this.current = null;
    }

    notePvpHit(guarded, now = performance.now()) {
      this.pvpHitAt = this.hurtAt = now;
      this.guarded = guarded;
      this.nextCheck = 0;
    }

    noteHeal(amount, now = performance.now()) {
      if (amount <= 0) return;
      this.healing = { amount, until: now + displayTime };
      this.nextCheck = 0;
    }

    noteObstacle(kind, dt, now = performance.now()) {
      if (!kind) return;
      const previous = this.contact;
      const duration = previous?.kind === kind && now - previous.at <= 180 ? previous.duration + dt : dt;
      this.contact = { kind, at: now, duration };
      if (duration < 0.22) return;
      this.obstacle = { kind, until: now + 2850 };
    }

    _navigation(now) {
      const { app, state } = this;
      if (state.vehicleTransition || state.roomTransition || app.life?.busy) return null;
      const kind = this.obstacle?.until > now && this.obstacle.kind;
      if (kind === 'door' && !state.nearestDoor) {
        return hint('obstacle-door', 'Pintu tertutup', 'Dekati bagian depan pintu untuk membukanya.', 2, 10000);
      }
      if (kind && kind !== 'door') {
        const [title, action] = obstacles[kind] || obstacles.obstacle;
        return hint(`obstacle-${kind}`, title, action, 2, 10000);
      }
      const surface = app.power?.landingSurfaceY;
      if (app.power?.flying && Number.isFinite(surface) && !app.sky?.inArena) {
        const { x, z } = app.hero.pos;
        if (!app.world.isCircleBlocked(x, z, 0.58, surface)) {
          return hint('roof-landing', 'Bisa mendarat di sini',
            state.touchUIEnabled ? 'Tahan MENDARAT untuk turun.' : 'Tekan Y untuk mendarat.', 1, 12500);
        }
      }
      return null;
    }

    _pick(now) {
      const { app, state } = this;
      const hp = state.health;
      const low = hp <= 60;
      const critical = hp <= 40;
      const recent = now - this.hurtAt < recentDamage;
      const forest = app.forest;
      const inFight = app.sky?.inArena || (forest?.isBossActive() &&
        (forest.active || forest.boss?.pos?.distanceToSquared(app.hero.pos) < 28 * 28));
      const wanted = app.missions?.stars > 0;
      const nearbyEnemy = (low || Boolean(root.NgabragSurvival?.warning(state.survival))) && app.citizens?.list.some(c => c.hostile > 0 && !c.atHome && !c.offShift &&
        c.pos.distanceToSquared(app.hero.pos) < 23 * 23);
      if ((low && (wanted || inFight || nearbyEnemy)) || recent) {
        const pvp = now - this.pvpHitAt < recentDamage;
        const title = critical ? 'HP kritis' : pvp ? (this.guarded ? 'Pukulan ditangkis' : 'Kena pukul') : 'Hero terluka';
        const action = wanted ? 'Lepaskan kejaran untuk pulih.' : 'Menjauh dulu agar aman.';
        return hint(critical ? 'retreat-critical' : 'retreat', title, action, critical ? 4 : 3, 11500);
      }
      if (this.healing?.until > now) {
        return hint('healed', 'HP pulih', `Bertambah ${this.healing.amount} HP.`, 3, 4500);
      }
      if (low) {
        const title = critical ? 'HP kritis' : 'HP rendah';
        const priority = critical ? 4 : 3;
        const prefix = critical ? 'urgent-' : 'low-';
        if (state.nearestServiceZone?.action === 'hospital_treatment') {
          return hint(prefix + 'treatment', 'Rawat luka', state.touchUIEnabled ? 'Ketuk AKSI untuk dirawat.' : 'Tekan E untuk dirawat.', priority);
        }
        const available = app.shopCtrl?.catalog?.filter(item => item.hpGain > 0 && state.foodInventory?.[item.id] > 0) || [];
        const hasMedicine = available.some(item => item.category === 'medicine');
        if (state.inVehicle || state.vehicleTransition) return hint(prefix + 'vehicle', title, 'Menepi di tempat aman.', priority);
        if (app.power?.flying) return hint(prefix + 'flight', title, 'Mendarat di tempat aman.', priority);
        if (hasMedicine || available.some(item => item.category === 'food')) {
          const ransel = state.touchUIEnabled ? 'Menu › Ransel' : 'I · Ransel';
          return hint(prefix + 'inventory', title, `${ransel} · ${hasMedicine ? 'Gunakan obat.' : 'Santap bekal.'}`, priority);
        }
        if (app.life?.heroAct?.type === 'sit') return hint(prefix + 'resting', 'Sedang pulih', 'Tetap duduk sebentar.', priority);
        if (app.forest?.active) return hint(prefix + 'forest', title, 'Keluar lewat gerbang hutan.', priority);
        if (critical) return hint(prefix + 'hospital', title, 'Datang ke RS Bekasi Sehat.', priority);
        if (state.nearestServiceZone?.action === 'bench_sit') {
          return hint(prefix + 'bench', title, state.touchUIEnabled ? 'Ketuk AKSI untuk duduk.' : 'Tekan E untuk duduk.', priority);
        }
        return hint(prefix + 'rest', title, 'Duduk di bangku taman.', priority);
      }
      if (state.inVehicle && state.activeVehicle && state.activeVehicle.integrity < state.activeVehicle.maxIntegrity * 0.34 && !state.activeVehicle.noEngine) {
        return hint('vehicle-damage', 'Kendaraan rusak', 'Pelankan laju. Perbaiki di bengkel.', 2);
      }
      const needs = root.NgabragSurvival?.warning(state.survival);
      if (needs && !wanted && !inFight && !nearbyEnemy && !state.inVehicle && !app.power?.flying && !app.life?.busy) {
        return hint('survival-'+needs.key, needs.title, needs.action, 1, 45000);
      }
      const navigation = this._navigation(now);
      if (navigation) return navigation;
      if (state.nitro <= 14) {
        const action = app.life?.gymActivity?.resting ? 'Tunggu stamina pulih.' :
          state.inVehicle ? 'Lepas NITRO sebentar.' : 'Lepas LARI sebentar.';
        return hint('stamina', 'Stamina menipis', action, 1);
      }
      return null;
    }

    update(now = performance.now()) {
      const { app, state } = this;
      // Hide immediately over the chat, menus and hospital sequence.
      if (!state.started || state.paused || app.manualPause || app.recovery?.active || app.learningArena?.active ||
          app.forest?.chapterScene || app.sky?.carrying || app.multiplayer?.chat?.panel?.hidden === false) {
        this.lastHp = state.health;
        this.element.hidden = true;
        return;
      }
      if (now < this.nextCheck) return;
      this.nextCheck = now + checkInterval;
      if (this.lastHp - state.health >= 1) this.hurtAt = now;
      this.lastHp = state.health;
      const candidate = this._pick(now);
      const previous = this.current;
      if (!candidate) {
        this.current = null;
        this.element.hidden = true;
        return;
      }
      const same = candidate.key === previous?.key;
      const wait = previous && now < previous.started + 1500 && candidate.priority <= previous.priority;
      const allowed = now - (this.lastShown.get(candidate.key) ?? -Infinity) >= candidate.cooldown;
      if (!same && !wait && allowed) {
        this.current = { ...candidate, started: now };
        this.lastShown.set(candidate.key, now);
      } else if (same) {
        this.current = { ...candidate, started: previous.started };
        if (allowed) {
          this.current.started = now;
          this.lastShown.set(candidate.key, now);
        }
      } else if (!wait) this.current = null;
      const current = this.current;
      if (!current || now - current.started >= displayTime) {
        this.element.hidden = true;
        return;
      }
      if (this.title.textContent !== current.title) this.title.textContent = current.title;
      if (this.action.textContent !== current.action) this.action.textContent = current.action;
      const tone = current.key === 'healed' ? 'success' : current.priority >= 4 ? 'critical' : 'notice';
      if (this.element.dataset.tone !== tone) this.element.dataset.tone = tone;
      this.element.hidden = false;
    }
  };
})(window);

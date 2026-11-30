'use strict';

// Lapisan visual elemen modular. Mesin damage, misi, dan animasi dasar tetap di index.html.
(() => {
  const MODES = Object.freeze([
    { id: 'listrik', name: 'Listrik', icon: '⚡', color: 0x67e8f9, hex: '#67e8f9', multiplier: 1.75,
      note: 'Kilat biru dan pukulan kejut.' },
    { id: 'api', name: 'Api', icon: '🔥', color: 0xfb923c, hex: '#fb923c', multiplier: 1.65,
      note: 'Jejak bara dan pukulan membara.' },
    { id: 'angin', name: 'Angin', icon: '🌪️', color: 0x5eead4, hex: '#5eead4', multiplier: 1.42,
      note: 'Sapuan area yang mengenai beberapa lawan.' },
    { id: 'pedang', name: 'Pedang', icon: '🗡️', color: 0xc4b5fd, hex: '#c4b5fd', multiplier: 1.58,
      note: 'Pedang cahaya dengan jangkauan lebih panjang.' }
  ]);

  class NgabragElementalCombat {
    static modes = MODES;

    static valid(id) { return MODES.some(mode => mode.id === id); }

    constructor(app, T, state) {
      this.app = app;
      this.T = T;
      this.state = state;
      this.trailClock = 0;
      this.sword = NgabragElementalCombat.makeSword(T);
      this.sword.position.set(0.02, -0.5, -0.07);
      app.hero.rig.rightElbowPivot.add(this.sword);
      this.sword.visible = false;
    }

    static makeSword(T) {
      const root = new T.Group();
      const blade = new T.Mesh(new T.BoxGeometry(0.14, 0.92, 0.095),
        new T.MeshStandardMaterial({ color: 0xdbeafe, emissive: 0x818cf8, emissiveIntensity: 0.6, metalness: 0.55, roughness: 0.28 }));
      blade.position.y = -0.77;
      root.add(blade);
      const tip = new T.Mesh(new T.ConeGeometry(0.096, 0.21, 4),
        new T.MeshBasicMaterial({ color: 0xe0e7ff }));
      tip.position.y = -1.33;
      tip.rotation.y = Math.PI / 4;
      tip.rotation.z = Math.PI;
      root.add(tip);
      const guard = new T.Mesh(new T.BoxGeometry(0.4, 0.075, 0.15),
        new T.MeshStandardMaterial({ color: 0x475569, metalness: 0.4, roughness: 0.45 }));
      guard.position.y = -0.28;
      root.add(guard);
      const grip = new T.Mesh(new T.CylinderGeometry(0.055, 0.067, 0.33, 6),
        new T.MeshStandardMaterial({ color: 0x312e81, roughness: 0.8 }));
      grip.position.y = -0.08;
      root.add(grip);
      root.visible = false;
      return root;
    }

    get current() {
      return MODES.find(mode => mode.id === this.state.jurus.element) || MODES[0];
    }

    select(id) {
      if (!NgabragElementalCombat.valid(id)) return false;
      if (this.state.jurus.element === id) return true;
      this.state.jurus.element = id;
      this.app.progress?.save();
      return true;
    }

    enhanceTechnique(move) {
      const mode = this.current;
      const modified = { ...move, color: mode.hex };
      if (mode.id === 'api') modified.damage = move.damage * 1.08;
      if (mode.id === 'angin') { modified.splash = true; modified.reach = move.reach + 0.45; }
      if (mode.id === 'pedang') modified.reach = move.reach + 0.8;
      return modified;
    }

    onCast() {
      const mode = this.current;
      const hero = this.app.hero;
      const pos = hero.pos.clone().add(new this.T.Vector3(0, 1.5, 0));
      this.app.multiplayer?.recordEffect('cast', mode.id, pos);
      this.app.fx?.trail(pos, mode.color, 0.85);
      this.app.fx?.floatText(pos.clone().add(new this.T.Vector3(0, 0.6, 0)),
        `${mode.icon} ${mode.name.toUpperCase()}!`, mode.hex, 0.92);
      const tone = { listrik: 360, api: 155, angin: 460, pedang: 650 }[mode.id];
      this.app.sound?.playTone(tone, 0.15, mode.id === 'api' ? 'sawtooth' : 'triangle', 0.045, 160);
    }

    onActivate() {
      const mode = this.current;
      const pos = this.app.hero.pos.clone().add(new this.T.Vector3(0, 1.3, 0));
      this.app.multiplayer?.recordEffect('surge', mode.id, pos);
      this.app.fx?.floatText(pos, `${mode.icon} MODE ${mode.name.toUpperCase()}`, mode.hex, 1.18);
      this.app.fx?.trail(pos, mode.color, 1.1);
      if (mode.id === 'api') this.app.fx?.dustPuff(pos, 6, 0.9, mode.color);
      if (mode.id === 'angin') this.app.fx?.dustPuff(pos, 8, 1.15, mode.color);
    }

    onHit(target, technique = false) {
      const power = this.app.power;
      if (!technique && !(power?.surge > 0)) return;
      const mode = this.current;
      if (!target?.pos) return;
      const pos = target.pos.clone().add(new this.T.Vector3(0, 1.4, 0));
      this.app.multiplayer?.recordEffect('hit', mode.id, pos);
      if (mode.id === 'api') this.app.fx?.dustPuff(pos, 4, 0.57, 0xfb923c);
      else if (mode.id === 'angin') this.app.fx?.dustPuff(pos, 5, 0.85, 0x5eead4);
      else this.app.fx?.trail(pos, mode.color, mode.id === 'pedang' ? 0.52 : 0.38);
    }

    update(dt, power) {
      const active = power.surge > 0;
      const mode = this.current;
      this.sword.visible = mode.id === 'pedang' && !this.state.inVehicle &&
        (active || Boolean(this.app.hero.attackTechnique && this.app.hero.attackTimer > 0));
      if (!active || this.state.inVehicle || !this.app.fx || mode.id === 'listrik') return;
      this.trailClock -= dt;
      if (this.trailClock > 0) return;
      this.trailClock = this.state.qualityPreference === 'hemat' ? 0.28 : 0.19;
      const pos = this.app.hero.pos.clone().add(new this.T.Vector3(
        (Math.random() - 0.5) * 0.8, 0.9 + Math.random() * 0.75, (Math.random() - 0.5) * 0.8));
      this.app.fx.trail(pos, mode.color, mode.id === 'angin' ? 0.42 : 0.28);
    }
  }

  window.NgabragElementalCombat = NgabragElementalCombat;
})();

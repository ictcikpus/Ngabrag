/* Combat Evolution: pure arcade combat rules shared by hero and NPC controllers. */
(function(root) {
  'use strict';
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const cost = (combo, kind, blaster = false) => blaster ? 5 : [0, 3, 4, 6, 8][clamp(Math.floor(combo || 1), 1, 4)] + (kind === 'kick' || kind === 'knee' ? 1 : 0);
  // incoming vector points FROM attacker TO defender; facing must be toward attacker.
  function faces(yaw, x, z) {
    const d = Math.hypot(x, z);
    return d < 0.001 || -(Math.sin(yaw) * x + Math.cos(yaw) * z) / d >= 0.20;
  }
  function guard(hero, state, dir, normal = 0.35) {
    if (!(hero.guardTimer > 0) || !faces(hero.yaw, dir.x, dir.z) || state.nitro < 4) return { guarded: false, factor: 1 };
    const perfect = hero.guardTimer > 0.78;
    const cost = perfect ? 4 : 7;
    if (state.nitro < cost) return { guarded: false, factor: 1 };
    state.nitro -= cost;
    hero.guardTimer = 0; // one successful defense per deliberate press
    return { guarded: true, perfect, factor: perfect ? 0.15 : normal };
  }
  const attacks = {
    quick: { windup: 0.36, reach: 2.15, damage: 0.85, recovery: 0.34 },
    heavy: { windup: 0.72, reach: 2.4, damage: 1.35, recovery: 0.65 },
    kick: { windup: 0.54, reach: 2.65, damage: 1.05, recovery: 0.45 }
  };
  function chooseAttack(tier, roll) {
    return roll < (tier === 'preman' || tier === 'jagoan' ? 0.33 : 0.20) ? 'heavy' : roll < 0.58 ? 'kick' : 'quick';
  }
  function canConnect(c, hero, attack) {
    const dx = hero.pos.x - c.pos.x, dz = hero.pos.z - c.pos.z;
    const d = Math.hypot(dx, dz);
    return Math.abs(hero.pos.y - c.pos.y) <= 1.6 && d <= attack.reach &&
      (d < 0.08 || (dx * Math.sin(attack.yaw) + dz * Math.cos(attack.yaw)) / d >= 0.55);
  }
  function canRetreat(c, activeTarget) {
    return c.tier === 'preman' && !c.enforcer && !c.mission && !c.thief && !activeTarget && c.hp > 0 && c.hp / c.maxHp <= 0.18;
  }
  root.NgabragCombatEvolution = Object.freeze({ cost, faces, guard, attacks: Object.freeze(attacks), chooseAttack, canConnect, canRetreat });
})(typeof window !== 'undefined' ? window : globalThis);

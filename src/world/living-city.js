/* NGABRAG — Living City: local courier career and weather handling.
 * No Firebase schema changes. All rewards use the existing economy cap. */
(function (root) {
  'use strict';
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const whole = (n, max) => Number.isFinite(n) ? Math.floor(clamp(n, 0, max)) : 0;
  function restore(raw) {
    const d = raw && typeof raw === 'object' ? raw : {};
    return { delivered: whole(d.delivered, 99999), perfect: Math.min(whole(d.perfect, 99999), whole(d.delivered, 99999)),
      failed: whole(d.failed, 99999), reputation: whole(d.reputation, 100), bestStreak: whole(d.bestStreak, 99999),
      streak: Math.min(whole(d.streak, 99999), whole(d.bestStreak, 99999)) };
  }
  function rank(rep) { return rep >= 70 ? 'Andalan Kota' : rep >= 35 ? 'Kurir Profesional' : rep >= 15 ? 'Kurir Tepercaya' : 'Kurir Pemula'; }
  function offer(a, b, fragile = false) {
    const distance = Math.hypot(a.x - b.x, a.z - b.z);
    return { type: 'paket', title: fragile ? 'Antar Barang Rapuh' : 'Antar Paket Reguler',
      desc: `Ambil di ${a.name}, antar ke ${b.name}. Turun dan dekati titik di permukaan tanah. ${fragile ? 'Barang rapuh: hindari benturan!' : 'Jaga paket tetap utuh.'} Maks. bonus tepat waktu 10%.`,
      a, b, time: Math.round(45 + distance * 0.65), reward: Math.round((12000 + distance * 170) * (fragile ? 1.35 : 1) / 1000) * 1000,
      xp: ['kelincahan', 1], courier: fragile ? 'fragile' : 'regular' };
  }
  function begin(m) { if (m.courier) { m.cargo = 100; m.cargoCooldown = 0; m.courierSettled = false; } }
  function tick(m, dt) { if (m?.courier) m.cargoCooldown = Math.max(0, m.cargoCooldown - dt); }
  function impact(m, speed, severe = false) {
    if (!m?.courier || m.stage !== 1 || m.courierSettled || m.cargoCooldown > 0 || !Number.isFinite(speed) || speed < 4) return 0;
    const loss = Math.min(m.cargo, Math.round(clamp(speed * (m.courier === 'fragile' ? 1.55 : 0.85) + (severe ? 8 : 0), 4, 45)));
    m.cargo = Math.max(0, m.cargo - loss); m.cargoCooldown = 0.9;
    return loss;
  }
  function canHandle(m, inVehicle, flying, heightAboveGround) {
    return !m.courier || (!inVehicle && !flying && Number.isFinite(heightAboveGround) && Math.abs(heightAboveGround) < 1.1);
  }
  function quote(m) {
    if (!m?.courier) return m?.reward || 0;
    const quality = clamp(m.cargo / 100, 0, 1);
    const bonus = quality >= 0.9 && m.timeLeft > m.time * 0.4 ? 1.1 : 1;
    return Math.floor(m.reward * quality * bonus / 100) * 100;
  }
  function settle(record, m, success) {
    if (!m?.courier || m.courierSettled) return false;
    m.courierSettled = true;
    if (success && m.cargo > 0) {
      record.delivered = Math.min(99999, record.delivered + 1);
      if (m.cargo === 100) record.perfect = Math.min(99999, record.perfect + 1);
      record.streak = Math.min(99999, record.streak + 1);
      record.bestStreak = Math.max(record.bestStreak, record.streak);
      record.reputation = clamp(record.reputation + (m.cargo >= 90 ? 5 : m.cargo >= 60 ? 2 : -2), 0, 100);
    } else {
      record.failed = Math.min(99999, record.failed + 1); record.streak = 0;
      record.reputation = Math.max(0, record.reputation - 3);
    }
    return true;
  }
  // Continuous wetness input follows the existing weather transition, not a second weather clock.
  function roadGrip(level, type, speed = 0) {
    const wet = type === 'horse' ? 0 : clamp(Number(level) || 0, 0, 1);
    const fast = clamp(Math.abs(speed) / 20, 0, 1);
    return { speed: 1 - wet * 0.10, accel: 1 - wet * 0.13, brake: 1 - wet * 0.32,
      turn: 1 - wet * (0.08 + fast * 0.22) };
  }
  root.NgabragLivingCity = Object.freeze({ restore, rank, offer, begin, tick, impact, canHandle, quote, settle, roadGrip });
})(window);

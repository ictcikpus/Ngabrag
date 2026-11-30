/* NGABRAG PvP: geometri pukulan dan prediksi gerak, tanpa THREE/Firebase.
 * Korban memvalidasi serangan sendiri; hanya pemilik slot menulis datanya.
 */
const finite = value => typeof value === 'number' && Number.isFinite(value);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const round = value => Math.round(value * 100) / 100;

export function createStrike(hero, combo, mode, seq) {
  if (!hero?.pos || !finite(hero.yaw) || !Number.isInteger(seq) || seq < 1 || seq > 2147483640) return null;
  return {
    seq,
    combo: clamp(Math.floor(Number(combo) || 1), 1, 4),
    mode: mode === 'skill' ? 'skill' : 'punch',
    x: round(hero.pos.x), y: round(hero.pos.y), z: round(hero.pos.z),
    yaw: round(Math.atan2(Math.sin(hero.yaw), Math.cos(hero.yaw)))
  };
}

export function strikeHitsHero(strike, attacker, target) {
  if (!strike || !attacker || !target || !['punch', 'skill'].includes(strike.mode) ||
      !Number.isInteger(strike.seq) || strike.seq < 1 || strike.seq > 2147483640 ||
      !Number.isInteger(strike.combo) || strike.combo < 1 || strike.combo > 4 ||
      ![strike.x, strike.y, strike.z, strike.yaw, attacker.x, attacker.y, attacker.z,
        target.x, target.y, target.z].every(finite)) return false;
  // Prevent large position spoofing between strike event and the attacker's latest state.
  if (Math.hypot(strike.x - attacker.x, strike.z - attacker.z) > 4.2 ||
      Math.abs(strike.y - attacker.y) > 2.1 || Math.abs(strike.y - target.y) > 2.1) return false;
  const dx = target.x - strike.x;
  const dz = target.z - strike.z;
  const distance = Math.hypot(dx, dz);
  const reach = strike.mode === 'skill' ? 3.65 : (strike.combo >= 3 ? 3.0 : 2.7);
  if (distance > reach) return false;
  return distance < 0.12 || (dx * Math.sin(strike.yaw) + dz * Math.cos(strike.yaw)) / distance >= 0.1;
}

export function estimatePeerVelocity(previous, current) {
  if (!previous || !current || ![previous.x, previous.y, previous.z, previous.seen,
    current.x, current.y, current.z, current.seen].every(finite)) return null;
  const seconds = (current.seen - previous.seen) / 1000;
  const dist = Math.hypot(current.x - previous.x, current.z - previous.z);
  if (seconds < 0.045 || seconds > 1.25 || dist > 9) return null;
  return {
    x: clamp((current.x - previous.x) / seconds, -16, 16),
    y: clamp((current.y - previous.y) / seconds, -12, 12),
    z: clamp((current.z - previous.z) / seconds, -16, 16)
  };
}

export function predictedPeerPosition(data, velocity, serverNow) {
  const age = finite(data?.seen) && finite(serverNow)
    ? clamp((serverNow - data.seen) / 1000 - 0.055, 0, 0.14) : 0;
  const speed = velocity && [velocity.x, velocity.y, velocity.z].every(finite) ? velocity : { x: 0, y: 0, z: 0 };
  return { x: data.x + speed.x * age, y: data.y + speed.y * age, z: data.z + speed.z * age };
}

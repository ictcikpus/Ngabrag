// Jalankan dari folder game: node tests/qa-combat-style-pvp.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { NgabragMultiplayer } from '../multiplayer.js';
import { createStrike, strikeHitsHero } from '../multiplayer-combat.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const THREE = require('../vendor/three-r128.min.js');
const game = { health: 100, nitro: 100, inVehicle: false, heroStance: 0, vehicleTransition: null,
  roomTransition: null, combatStyle: 'tinju',
  appearance: { hair: 'hair_short', top: 'top_kaos', pants: 'pants_jeans',
    shirtColor: '#f59e0b', pantsColor: '#1e293b', skinColor: '#c68642', shoesColor: '#ffffff' },
  equipped: { gloves: false, blaster: false }
};
const ctx = { window: {}, THREE, GameState: game, Math, console };
for (const path of ['hero-style-catalog.js', 'src/hero/rig-factory.js', 'src/hero/hero-controller.js']) {
  vm.runInNewContext(fs.readFileSync(root + path, 'utf8'), ctx, { filename: path });
}
const catalog = ctx.window.NgabragHeroCatalog;
const factory = ctx.window.NgabragHeroRig.create({ GameState: game, THREE });
const Controller = ctx.window.NgabragHeroController.create({
  GameState: game, THREE, CharacterRigFactory: factory,
  GameStats: { staMult: () => 1, speedMult: () => 1, dmgMult: () => 1 },
  clamp: (v, min, max) => Math.min(max, Math.max(min, v)), showToast() {},
  isTwoWheel: type => ['motorbike', 'bicycle', 'horse'].includes(type),
  rideSeat: () => new THREE.Vector3(0, 0.44, -0.06)
});
const citizens = { findInCone: () => null, list: [] };
const input = { moveX: 0, moveY: 0, sprint: false, crouch: false };
const world = { getGroundHeight: () => 0.22, resolveCircleCollision() {}, getBuildingAt: () => null };
const sound = new Proxy({}, { get: () => () => {} });
const sampled = {};
for (const style of ['tinju', 'silat', 'karate', 'taekwondo', 'muaythai']) {
  game.combatStyle = style;
  const combos = Array.from({ length: 4 }, (_, i) => catalog.moveByStyle(style, i + 1));
  assert.equal(combos.length, 4);
  assert.equal(new Set(combos.map(move => move.label)).size, 4, 'each style has four named strikes');
  if (style !== 'tinju') assert.ok(combos.some(move => move.kind !== 'punch'), style + ' must not be boxing-only');
  const hero = new Controller(new THREE.Scene(), world, sound);
  hero.attackCombo = 2; // Sample third strike, including kicks and knees.
  hero.triggerAttack(citizens);
  assert.equal(hero.currentMove.kind, combos[2].kind, 'selected style drives attack selection');
  hero.update(0.13, input, Math.PI, citizens);
  sampled[style] = [hero.rig.leftHipPivot.rotation.x, hero.rig.rightHipPivot.rotation.x,
    hero.rig.leftKneePivot.rotation.x, hero.rig.rightKneePivot.rotation.x,
    hero.rig.leftShoulderPivot.rotation.x, hero.rig.rightShoulderPivot.rotation.x,
    hero.rig.torso.rotation.y].map(value => value.toFixed(3)).join('/');
}
assert.equal(new Set(Object.values(sampled)).size, 5, 'all five martial arts have distinct actual 3D poses');
assert.equal(catalog.moveByStyle('karate', 3).kind, 'kick');
assert.equal(catalog.moveByStyle('taekwondo', 1).kind, 'kick');
assert.equal(catalog.moveByStyle('muaythai', 3).kind, 'knee');
assert.equal(catalog.moveByStyle('silat', 1).kind, 'palm');

// PvP uses victim-authored health, guard and dodge, and pushes both clients to sync.
const hero = { pos: new THREE.Vector3(0, 0, 2.1), rollTimer: 0, guardTimer: 0,
  rig: { root: { position: new THREE.Vector3(0, 0, 2.1) } }, world };
const state = { started: true, paused: false, inVehicle: false, health: 100 };
const soundCalls = { impacts: 0, hurt: 0, block: 0 };
const app = { hero, forest: { active: false }, learningArena: { active: false },
  recovery: { active: false, checkDamage() {} }, updateHUD() {},
  camCtrl: { addShake() {} }, fx: { impactBurst() {}, floatText() {} },
  sound: { playHitImpact() { soundCalls.impacts++; }, playHeroHurt() { soundCalls.hurt++; },
    playBlock() { soundCalls.block++; } } };
const room = { ready: true, connected: true, pvpEnabled: true, syncing: false, nextSend: 100,
  token: 'my-session', connectionVersion: 1 };
const peer = { data: { x: 0, y: 0, z: 0, yaw: 0, hp: 100, area: 'city', seen: Date.now() } };
const multiplayer = Object.assign(Object.create(NgabragMultiplayer.prototype), {
  THREE, state, room, app, peer, backend: { offset: 0 }, attackSeq: 0, lastPvpHitAt: -Infinity
});
const normalHit = createStrike({ pos: new THREE.Vector3(0, 0, 0), yaw: 0 }, 2, 'punch', 2);
assert.ok(strikeHitsHero(normalHit, peer.data, hero.pos));
multiplayer.receiveStrike(peer, normalHit);
assert.equal(state.health, 90, 'player-to-player hit removes 10 HP');
assert.equal(room.nextSend, 0, 'damaged HP must sync without waiting heartbeat');
assert.ok(soundCalls.impacts && soundCalls.hurt, 'victim hears human hit and pain');
hero.pos.set(0, 0, 2.1);
hero.guardTimer = 1;
multiplayer.lastPvpHitAt = -Infinity;
const beforeBlock = state.health;
multiplayer.receiveStrike(peer, normalHit);
assert.ok(state.health < beforeBlock && state.health > beforeBlock - 10,
  'blocking reduces but does not eliminate PvP damage');
assert.ok(soundCalls.block, 'guard sound emitted');
hero.rollTimer = 0.4;
multiplayer.lastPvpHitAt = -Infinity;
const beforeRoll = state.health;
multiplayer.receiveStrike(peer, normalHit);
assert.equal(state.health, beforeRoll, 'proper roll dodges a hit');
hero.rollTimer = 0;

// Capability probe checks strike as well as hp before showing PvP available.
multiplayer.snapshot = () => ({ name: 'Hero', x: 0, y: 0, z: 2, yaw: 0, area: 'city' });
multiplayer.status = { textContent: '' };
multiplayer.updateBadge = () => {};
multiplayer.backend.timestamp = () => Date.now();
multiplayer.backend.write = (_, data) => {
  assert.ok(data.strike && data.hp === state.health, 'both fields tested against Firebase rules');
  return Promise.reject({ code: 'PERMISSION_DENIED' });
};
multiplayer.room.mine = 'test/slot';
await multiplayer.enablePvp(room);
assert.equal(room.pvpEnabled, false, 'old Firebase rules cannot appear as working PvP');
assert.match(multiplayer.status.textContent, /Rules Firebase/);
multiplayer.backend.write = () => Promise.resolve();
await multiplayer.enablePvp(room);
assert.equal(room.pvpEnabled, true);
assert.equal(multiplayer.attackSeq, 1, 'first true attack follows harmless rule probe');

console.log('PASS: five distinct rig combat styles, kick/palm/knee variations, PvP HP, guard, dodge, and Firebase capability probe');

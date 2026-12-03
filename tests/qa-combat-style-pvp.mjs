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
const feedback = { bursts: 0, flashes: [], pulses: [], messages: [], reactions: [], audio: [] };
hero.reactToPvp = (...args) => feedback.reactions.push(args);
const app = { hero, forest: { active: false }, learningArena: { active: false },
  recovery: { active: false, checkDamage() {} }, updateHUD() {},
  camCtrl: { addShake() {} }, fx: { impactBurst() { feedback.bursts++; }, floatText(pos, msg) { feedback.messages.push(msg); },
    screenFlash(rgb) { feedback.flashes.push(rgb); }, pulsePvpHealth(guarded) { feedback.pulses.push(guarded); } },
  sound: { playHitImpact() { soundCalls.impacts++; }, playHeroHurt(options) { soundCalls.hurt++; feedback.audio.push(options); },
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
assert.deepEqual(feedback.flashes, ['239,55,81']);
assert.deepEqual(feedback.pulses, [false]);
assert.equal(feedback.reactions.length, 1);
assert.equal(feedback.reactions[0][1], false);
assert.equal(feedback.messages.at(-1), '−10 HP');
assert.equal(feedback.audio[0].pvp, true, 'use the reliable PvP voice channel');
hero.pos.set(0, 0, 2.1);
hero.guardTimer = 1;
multiplayer.lastPvpHitAt = -Infinity;
const beforeBlock = state.health;
multiplayer.receiveStrike(peer, normalHit);
assert.ok(state.health < beforeBlock && state.health > beforeBlock - 10,
  'blocking reduces but does not eliminate PvP damage');
assert.ok(soundCalls.block, 'guard sound emitted');
assert.equal(feedback.flashes.at(-1), '87,198,254');
assert.equal(feedback.reactions.at(-1)[1], true);
assert.equal(feedback.audio.at(-1).guarded, true);
assert.match(feedback.messages.at(-1), /^TANGKIS · −\d+ HP$/);
hero.rollTimer = 0.4;
multiplayer.lastPvpHitAt = -Infinity;
const beforeRoll = state.health;
multiplayer.receiveStrike(peer, normalHit);
assert.equal(state.health, beforeRoll, 'proper roll dodges a hit');
assert.equal(feedback.flashes.length, 2, 'dodge does not show a damage flash');
hero.rollTimer = 0;
hero.guardTimer = 0;
multiplayer.lastPvpHitAt = -Infinity;
app.sound.playHitImpact = () => { throw new Error('audio unavailable'); };
let checked = 0;
app.recovery.checkDamage = () => checked++;
multiplayer.receiveStrike(peer, normalHit);
assert.equal(feedback.flashes.length, 3, 'visual feedback survives an audio failure');
assert.equal(checked, 1);

// An incoming hit changes real joint rotations for a short time without holding controls.
const rigHero = new Controller(new THREE.Scene(), world, sound);
rigHero.yaw = 0;
rigHero.pos.set(0, 0.22, 2.1);
rigHero.update(0.04, input, Math.PI, citizens);
const baselinePitch = rigHero.rig.torso.rotation.x;
rigHero.reactToPvp(new THREE.Vector3(0, 0, 1), false, true);
rigHero.applyPvpReaction(0.055);
assert.ok(rigHero.rig.torso.rotation.x > baselinePitch + 0.2, 'heavy hit visibly flinches');
rigHero.update(0.4, input, Math.PI, citizens);
rigHero.applyPvpReaction(0.4);
assert.equal(rigHero.pvpReaction, null, 'pose is released after the reaction');

// The attacking client sees contact from the opponent's HP update, once per change.
const opponentState = { x: 0, y: 0, z: 2.1, yaw: Math.PI, hp: 100, area: 'city', seen: Date.now() };
const opponent = { data: opponentState, seat: 1 };
const outgoing = { bursts: 0, impact: 0, voice: [], text: [] };
const attackerHero = { pos: new THREE.Vector3(0, 0, 0), yaw: 0 };
const sender = Object.assign(Object.create(NgabragMultiplayer.prototype), { THREE, room, attackSeq: 1,
  backend: { offset: 0, uid: 'sender' }, peers: new Map([['target/session', opponent]]),
  state: { started: true }, app: { hero: attackerHero, forest: { active: false },
    fx: { impactBurst() { outgoing.bursts++; }, floatText(pos, text) { outgoing.text.push(text); } },
    sound: { playHitImpact() { outgoing.impact++; }, playHeroHurt(args) { outgoing.voice.push(args); } } } });
const read = data => sender.readSeat(room, 1, { target: { session: { state: data } } }, false);
assert.equal(sender.recordStrike(attackerHero, 2), true);
assert.equal(outgoing.bursts, 0, 'a predicted strike alone emits no confirmed impact');
read(opponentState);
assert.equal(outgoing.bursts, 0, 'miss or unchanged HP emits no hit feedback');
read({ ...opponentState, hp: 90 });
read({ ...opponentState, hp: 90 });
assert.equal(outgoing.bursts, 1, 'repeated HP state does not replay contact');
assert.deepEqual(outgoing.text, ['−10 HP']);
assert.equal(outgoing.impact, 1);
assert.equal(outgoing.voice[0].remote, true);
assert.equal(sender.recordStrike(attackerHero, 2), true);
opponent.pendingImpact.until = -1;
read({ ...opponentState, hp: 80 });
assert.equal(outgoing.bursts, 1, 'late HP drop is no longer matched to this swing');

// A high random roll no longer suppresses PvP pain sounds. Missing recordings use a synth fallback.
let clock = 1000;
const rng = Object.create(Math);
rng.random = () => 0.99;
const audioCtx = { window: {}, Math: rng, performance: { now: () => clock } };
vm.runInNewContext(fs.readFileSync(root + 'src/audio/sound-engine.js', 'utf8'), audioCtx);
const AudioEngine = audioCtx.window.NgabragAudio.create({ GameState: { audioEnabled: true }, Haptics: { buzz() {} } });
const audio = Object.create(AudioEngine.prototype);
Object.assign(audio, { _lastHeroGrunt: -Infinity, _lastPvpGrunt: -Infinity, _lastRemotePvpGrunt: -Infinity });
const cries = [];
audio._playHumanVoice = () => false;
audio.playVowelCry = (...args) => cries.push(args);
audio.playHeroHurt({ pvp: true, heavy: true });
audio.playHeroHurt({ pvp: true });
assert.equal(cries.length, 1, 'limit back-to-back voice stacking');
assert.equal(cries[0][0], 'ah');
clock += 260;
audio.playHeroHurt({ pvp: true });
assert.equal(cries.length, 2, 'next hit plays a voice even with a high random roll');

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

console.log('PASS: five distinct rig combat styles, kick/palm/knee variations, confirmed impact on both clients, recoil, audio fallback, guard, dodge and Firebase capability probe');

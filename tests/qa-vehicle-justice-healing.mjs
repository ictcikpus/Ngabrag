// Jalankan dari folder game: node tests/qa-vehicle-justice-healing.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const html = fs.readFileSync(root + 'index.html', 'utf8');
const sw = fs.readFileSync(root + 'sw.js', 'utf8');
const heroCode = fs.readFileSync(root + 'src/hero/hero-controller.js', 'utf8');
const shopCode = fs.readFileSync(root + 'src/economy/shop-controller.js', 'utf8');
const mpCode = fs.readFileSync(root + 'multiplayer.js', 'utf8');
const inline = html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
assert.ok(inline, 'game code exists');
new vm.Script(inline);
new vm.Script(heroCode);
new vm.Script(shopCode);
assert.equal(html.match(/name="ngabrag-release" content="([^"]+)"/)?.[1],
  sw.match(/const release = '([^']+)'/)?.[1], 'PWA and HTML must use the same release');

const between = (source, start, next) => {
  const a = source.indexOf(start);
  const b = source.indexOf(next, a + start.length);
  assert.ok(a >= 0 && b > a, `Method or block missing: ${start}`);
  return source.slice(a, b);
};
const harness = (body, context) => vm.runInNewContext(`class Harness { ${body} }; Harness`, context);

// Public safety: defensive fight against an attacking preman never attracts police.
const justice = between(inline, '      onCitizenHit(c, dmg, fromVehicle) {', '      onCitizenKO(c) {');
const Justice = harness(justice, {});
const mission = new Justice();
const heat = [];
mission.app = {};
mission.active = null;
mission.addHeat = n => heat.push(n);
mission.onCitizenHit({ tier: 'preman', hostile: 22 }, 12, false);
mission.onCitizenHit({ tier: 'preman', hostile: 0, atk: { t: 0 } }, 12, false);
assert.equal(heat.length, 0, 'defending against an aggressive preman is not criminal');
mission.onCitizenHit({ tier: 'preman', hostile: 0 }, 12, false);
mission.onCitizenHit({ tier: 'preman', hostile: 22 }, 12, true);
mission.onCitizenHit({ tier: 'biasa' }, 12, false);
mission.onCitizenHit({ tier: 'polisi', enforcer: true }, 12, false);
assert.deepEqual(heat, [7, 14, 16, 20], 'provocation, collisions, civilians and police still carry consequences');
mission.active = { type: 'bounty', target: { tier: 'preman' } };
mission.onCitizenHit(mission.active.target, 12, false);
assert.equal(heat.length, 4, 'bounty mission remains legal');

// Sitting, food and hospital all restore HP. Safe idle recovery is bounded.
const recoveryBlock = between(inline, '        // Diam dan beristirahat memulihkan HP lebih cepat', '\n      }\n\n      _updateLine');
const recoveryContext = { GameState: { health: 42, inVehicle: false, vehicleTransition: null }, Math };
const recover = vm.runInNewContext(`(function(dt) { ${recoveryBlock} })`, recoveryContext);
const walker = { x: 0, y: 0, z: 0 };
const resting = { heroAct: null, citizens: { list: [] }, hero: { pos: walker }, app: {
  input: { moveX: 0, moveY: 0 }, missions: { stars: 0 }, forest: { isBossActive: () => false },
  recovery: { active: false }, power: { flying: false }
} };
recover.call(resting, 10);
assert.ok(Math.abs(recoveryContext.GameState.health - 47.5) < 0.01, 'safe idle heals 0.55 HP/s');
resting.app.input.moveX = 1;
recover.call(resting, 10);
assert.ok(Math.abs(recoveryContext.GameState.health - 48.7) < 0.01, 'moving heals more slowly');
resting.app.missions.stars = 2;
recover.call(resting, 10);
assert.ok(Math.abs(recoveryContext.GameState.health - 48.7) < 0.01, 'wanted players cannot idle-heal');
resting.app.missions.stars = 0;
resting.citizens.list = [{ hostile: 20, atHome: false, pos: { distanceTo: () => 6 } }];
recover.call(resting, 10);
assert.ok(Math.abs(recoveryContext.GameState.health - 48.7) < 0.01, 'combat prevents regeneration');

const Food = harness(between(shopCode, '      consumeFoodItem(item) {', '      openRansel() {'), {
  GameState: recoveryContext.GameState, GameStats: { add() {} }, showToast() {}
});
const shop = new Food();
shop.app = { hero: { startConsumeAnimation() {} }, sound: {
  playPickup() {}, playDrinkSip() {}, playEatCrunch() {}
}, extras: { onEat() {} } };
recoveryContext.GameState.nitro = 40;
shop.consumeFoodItem({ category: 'food', name: 'Nasi', consumeType: 'food', hpGain: 30, nitroGain: 10 });
assert.ok(Math.abs(recoveryContext.GameState.health - 78.7) < 0.01, 'eating restores HP');
assert.equal(recoveryContext.GameState.nitro, 50, 'eating restores stamina');
shop.consumeFoodItem({ category: 'medicine', name: 'Obat', hpGain: 60, nitroGain: 0 });
assert.equal(recoveryContext.GameState.health, 100, 'medicines never exceed 100 HP');
assert.match(inline, /class HospitalRecovery \{[\s\S]*?GameState\.health = this\.fromHp \+ \(100 - this\.fromHp\) \* progress/,
  'hospital treatment restores HP to 100');
assert.match(inline, /GameState\.health = Math\.min\(100, GameState\.health \+ 2\.5 \* dt\)/,
  'park bench heals faster than idle');

// Vehicle seat position and posture follow the current vehicle (not last frame).
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
  copy(v) { Object.assign(this, { x: v.x, y: v.y, z: v.z }); return this; }
}
const seatContext = {
  THREE: { Vector3 }, isTwoWheel: type => ['motorbike', 'bicycle', 'horse'].includes(type),
  rideSeat: () => new Vector3(0, 0.44, -0.06),
  GameState: { vehicleRole: 'driver' }
};
const seatMethods = between(heroCode, '      _getVehicleLocalPoint(vehicle, local) {', '      startVehicleTransition(vehicle, entering, seatRole');
const driveMethod = between(heroCode, '      _updateDrivingPose(vehicle, steerInput = 0) {', '      _ridePose(v, steer) {');
const Driver = harness(seatMethods + driveMethod, seatContext);
const driver = new Driver();
const rotation = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } });
driver.pos = new Vector3();
driver.rig = {
  root: { position: new Vector3(), rotation: rotation() },
  pelvis: { position: { y: 0 }, rotation: rotation() },
  torso: { rotation: rotation() }, head: { rotation: rotation() },
  leftHipPivot: { rotation: rotation() }, rightHipPivot: { rotation: rotation() },
  leftKneePivot: { rotation: rotation() }, rightKneePivot: { rotation: rotation() },
  leftShoulderPivot: { rotation: rotation() }, rightShoulderPivot: { rotation: rotation() },
  leftElbowPivot: { rotation: rotation() }, rightElbowPivot: { rotation: rotation() }
};
driver._ridePose = () => {};
const car = { type: 'suv', pos: new Vector3(10, 0, 20), yaw: 0 };
driver._updateDrivingPose(car);
assert.equal(driver.pos.x, 9.58, 'driver uses left car seat');
assert.equal(driver.pos.z, 20.58, 'driver sits near front steering wheel');
car.pos.z = 35;
driver._updateDrivingPose(car);
assert.equal(driver.pos.z, 35.58, 'avatar follows moved car on same frame');
seatContext.GameState.vehicleRole = 'passenger';
driver._updateDrivingPose(car);
assert.equal(driver.pos.x, 10.42, 'passenger uses right seat');
assert.ok(driver.rig.leftShoulderPivot.rotation.x > -0.5, 'passenger does not grip steering wheel');
seatContext.GameState.vehicleRole = 'driver';
const motor = { type: 'motorbike', pos: new Vector3(5, 0, 12), yaw: 0 };
driver._updateDrivingPose(motor, 0.3);
assert.equal(driver.pos.x, 5, 'motorcycle avatar remains centered on saddle');

// Accidental touch cannot eject riders: only long-press or dedicated G key.
const timers = [];
const elements = new Map();
const element = id => {
  if (!elements.has(id)) {
    const handlers = {};
    elements.set(id, { handlers, classList: { add() {}, remove() {} }, setPointerCapture() {},
      addEventListener(type, fn) { handlers[type] = fn; } });
  }
  return elements.get(id);
};
const inputState = { started: true, paused: false, inVehicle: true };
const keyHandlers = {};
const touchContext = { GameState: inputState, Haptics: { buzz() {} },
  window: { ngabragApp: { manualPause: false, forest: {} }, addEventListener(name, fn) { keyHandlers[name] = fn; } },
  document: { getElementById: element, addEventListener() {} },
  setTimeout(fn) { const timer = { fn, cancelled: false }; timers.push(timer); return timer; },
  clearTimeout(timer) { if (timer) timer.cancelled = true; }
};
const inputMethods = between(inline, '      _bindKeyboard() {', '      _bindJoystick() {') +
  between(inline, '      _bindDockButtons() {', '      updateDockLabels() {');
const Input = harness(inputMethods, touchContext);
let exits = 0, rolls = 0;
const input = new Input();
input.keys = {};
input.cb = { onVehicleToggle: () => exits++, onRoll: () => rolls++ };
input._bindDockButtons();
input._bindKeyboard();
const top1 = element('touch-btn-slot-top1');
const touch = (type, id = 7) => top1.handlers[type]?.({ pointerId: id, button: 0,
  stopPropagation() {}, preventDefault() {} });
touch('pointerdown');
touch('pointerup');
assert.equal(exits, 0, 'quick touch never exits vehicle');
touch('pointerdown');
timers.filter(t => !t.cancelled).forEach(t => t.fn());
touch('pointerup');
assert.equal(exits, 1, 'long touch explicitly exits vehicle');
inputState.activeVehicle = { name: 'Motor A' };
touch('pointerdown');
inputState.activeVehicle = { name: 'Motor B' };
timers.filter(t => !t.cancelled).forEach(t => t.fn());
touch('pointerup');
assert.equal(exits, 1, 'press and hold from a different seat cannot eject the current rider');
keyHandlers.keydown({ code: 'KeyG', repeat: true });
assert.equal(exits, 1, 'keyboard auto-repeat is ignored');
keyHandlers.keydown({ code: 'KeyQ', target: { tagName: 'DIV' }, preventDefault() {} });
assert.equal(exits, 1, 'Q cannot accidentally exit car');
keyHandlers.keydown({ code: 'KeyG', target: { tagName: 'DIV' }, preventDefault() {} });
assert.equal(exits, 2, 'G deliberately exits car');

// Temporary Firebase timeouts may not force a vehicle exit.
let timeoutMode = true;
const mpContext = {
  nowFromServer: () => 4000, leaseRefresh: 3000,
  ownedBy: (lease, uid, token) => lease?.owner === uid && lease?.token === token,
  withTimeout: p => p,
  refreshLease: async () => { if (timeoutMode) throw new Error('network timeout'); return false; }
};
const MP = harness(between(mpCode, '  maintainClaims() {', '  publishWorldChange(change) {'), mpContext);
const mp = new MP();
mp.room = { connected: true, syncing: false };
let readValue = null;
mp.backend = { uid: 'tester', read: async () => readValue };
mp.claims = new Map();
let forced = 0;
mp.lostResource = () => forced++;
const claim = { room: mp.room, path: 'vehicle_x_driver', next: 0, refreshing: false };
mp.claims.set('vehicle_x_driver', claim);
mp.maintainClaims();
await claim.refreshPromise;
assert.equal(forced, 0, 'one network timeout cannot eject player');
assert.equal(mp.claims.size, 1, 'seat claim retained after temporary timeout');
timeoutMode = false;
claim.next = 0;
mp.maintainClaims();
await claim.refreshPromise;
assert.equal(forced, 0, 'an empty lease only schedules another attempt');
readValue = { owner: 'other', token: 'session', until: 9000 };
claim.next = 0;
mp.maintainClaims();
await claim.refreshPromise;
assert.equal(forced, 1, 'confirmed lost ownership still releases seat');
assert.match(mpCode, /serverNow - room\.driverMissingAt > 12000/,
  'passenger waits through brief missing driver snapshots');
console.log('PASS: defensive preman fights, HP recovery, food, hospital, car/bike seats, touch and keyboard exit, multiplayer lease retry');

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { ROUTES } from '../multiplayer-alliance.js';
import { decodeRoomWorld, mergeWorldChange, captureRoomWorld } from '../multiplayer-world.js';

const require = createRequire(import.meta.url);
const THREE = require('../vendor/three-r128.min.js');
const content = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = content('index.html');
const main = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const noop = () => {};
const mock = new Proxy({}, { get: () => noop });
const gradient = { addColorStop() {} };
const canvasCtx = new Proxy({}, { get(target, key) {
  if (String(key).includes('Gradient')) return () => gradient;
  if (key === 'measureText') return val => ({ width: String(val).length * 7 });
  if (key === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
  return target[key] ?? noop;
} });
const nodes = new Map();
const node = () => ({ style: {}, appendChild: noop, querySelector: () => node(), textContent: '', hidden: false, addEventListener: noop, value: 0,
  classList: { toggle: noop, add: noop, remove: noop }, getContext: () => canvasCtx });
const sandbox = {
  window: { addEventListener: noop }, navigator: { userAgent: 'Node QA' },
  document: { body: { appendChild: noop }, readyState: 'loading', createElement: node, getElementById(id) {
    if (!nodes.has(id)) nodes.set(id, node());
    return nodes.get(id);
  } },
  localStorage: { getItem() { return null; }, setItem: noop },
  THREE, performance, console, setTimeout: noop, clearTimeout: noop
};
const ctx = vm.createContext(sandbox);
for (const file of ['hero-style-catalog.js', 'src/core/game-state.js', 'src/visual/visual-remastered.js', 'src/world/living-city.js', 'src/world/solid-collision.js', 'src/world/world-crisis.js', 'src/economy/business-empire.js', 'src/hero/rig-factory.js',
  'src/hero/hero-controller.js', 'src/hero/physique-system.js', 'src/audio/sound-engine.js',
  'src/economy/shop-controller.js', 'src/combat/jurus-system.js', 'src/combat/aerial-encounter.js',
  'src/combat/throwables.js']) vm.runInContext(content(file), ctx, { filename: file });
vm.runInContext(`${main}\nglobalThis.classes = { PanturaWorld, VehicleManager, HeroController, LifeSystem,
  LifePoses, CitizenManager, GameState, JurusSystem, ProgressSystem, MissionSystem };`, ctx, { filename: 'index.html' });
const { PanturaWorld, VehicleManager, HeroController, LifeSystem, LifePoses, CitizenManager,
  GameState: state, JurusSystem, ProgressSystem } = sandbox.classes;
Object.assign(state, { started: true, paused: false, health: 100, nitro: 100 });
Object.assign(state.jurus, { forest: true, flightEarned: true, selected: 'palu', playedDays: 3 });
const scene = new THREE.Scene();
let saves = 0, heated = 0, dust = 0, debris = 0;
const fx = { dustPuff() { dust++; }, impactBurst() { debris++; }, floatText: noop, trail: noop, screenFlash: noop };
const world = new PanturaWorld(scene);
const hero = new HeroController(scene, world, mock);
const citizens = new CitizenManager(scene, world, mock);
const vehicles = new VehicleManager(scene, world, mock);
const input = { moveX: 0, moveY: 0, sprint: false, crouch: false, resetMovement: noop };
const notices = [];
const app = { world, scene, hero, sound: mock, citizens, vehicles, fx, input, camCtrl: mock,
  recovery: { active: false, checkDamage: noop }, progress: { save() { saves++; } },
  forest: { active: false, chapterScene: null, roadScars: [] }, weather: { state: 'cerah' },
  missions: { addHeat(n) { heated += n; } } };
sandbox.window.ngabragApp = app;
app.life = new LifeSystem(app);
// Business Empire: actual world geometry, locked door, private garage, real vehicle lifecycle.
const B = sandbox.window.NgabragBusiness, home = B.HOME;
assert.equal(world.getBuildingAt(home.x,home.z).title,home.title);
assert.equal(world.isCircleBlocked(home.x,home.z+home.d/2,.6),true);
const empire=Object.create(B.Empire.prototype);
const oldPos=hero.pos.clone();
const oldStateBusiness=state.business;
state.business=B.restore({home:true,vehicles:[{item:'veh_superbike',id:'p0123456789abc',condition:.55}]});
Object.assign(empire,{app,g:state,THREE,homeBuilding:world.getBuildingAt(home.x,home.z)});
empire.unlockHome();
assert.equal(world.isCircleBlocked(home.x,home.z+home.d/2,.6),false,'owned door clears collision');
hero.pos.set(home.x,world.getGroundHeight(home.x,home.z+6),home.z+6);
assert.equal(empire.garageNear(),true);
assert.ok(empire.parkingSpot(),'garage has an unobstructed parking bay in actual scene');
app.shopCtrl={catalog:[{id:'veh_superbike',vehSpec:{name:'QA bike',type:'motorbike',color:0x123456,maxSpeed:33,accel:25,turnRate:3.1}}]};
const rec=state.business.vehicles[0];
assert.equal(empire.retrieve(rec),true);assert.equal(empire.retrieve(rec),false,'no duplicate live vehicle');
const bike=empire.findVehicle(rec);assert.equal(bike.sharedId,rec.id);assert.ok(Math.abs(bike.integrity/bike.maxIntegrity-.55)<.00001);
bike.integrity=bike.maxIntegrity*.24;empire.snapshot();assert.equal(rec.condition,.24);
assert.equal(empire.park(rec),true);assert.equal(empire.findVehicle(rec),undefined);assert.equal(rec.condition,.24);
assert.equal(empire.retrieve(rec),true);assert.ok(Math.abs(empire.findVehicle(rec).integrity/empire.findVehicle(rec).maxIntegrity-.24)<.00001);
assert.equal(empire.park(rec),true);
hero.pos.copy(oldPos);state.business=oldStateBusiness;delete app.shopCtrl;
console.log('PASS: actual house collision and garage bay, vehicle retrieval, parking and condition persistence');
// World Crisis uses reachable open ground in the actual generated city.
const C=sandbox.window.NgabragCrisis;
const spots=sandbox.classes.MissionSystem.prototype._spots.call({app});
let tested=0;
for(const origin of [{x:0,z:0},{x:-175,z:39},{x:183,z:-20},{x:34,z:183}]){
  const pair=C.findPair(world,spots,origin,()=>.4);
  assert.ok(pair,`reachable crisis location near ${origin.x},${origin.z}`);
  assert.equal(world.isCircleBlocked(pair.a.x,pair.a.z,4.8),false);
  assert.equal(world.isCircleBlocked(pair.b.x,pair.b.z,2.3),false);
  assert.equal(Boolean(world.getBuildingAt(pair.a.x,pair.a.z)),false);
  assert.ok(Math.hypot(pair.a.x-pair.b.x,pair.a.z-pair.b.z)>=28);
  tested++;
}
console.log(`PASS: ${tested} actual city districts provide reachable emergency sites and safe posts`);
for(const r of ROUTES)for(const p of [r.a,r.b]){assert.equal(world.isCircleBlocked(p.x,p.z,2),false,r.title);assert.ok(!world.getBuildingAt(p.x,p.z),r.title);assert.ok(Math.abs(world.getGroundHeight(p.x,p.z))<.65,r.title);}
console.log('PASS: all eight Alliance checkpoints are accessible on actual world geometry');


hero.life = app.life;
citizens.life = app.life;
app.power = new JurusSystem(app);
hero.power = app.power;
app.sky = new sandbox.window.NgabragAerialEncounter(app, THREE, state, msg => notices.push(msg), LifePoses);
hero.sky = app.sky;
app.throwables = new sandbox.window.NgabragThrowables(app, THREE, state, noop);

// A save earns day credit from movement, not from opening or leaving the game idle.
Object.assign(state.jurus, { flightEarned: false, playedDays: 0, lastPlayDay: null });
app.power.update(2.1);
assert.equal(state.jurus.playedDays, 0);
input.moveX = 0.75;
app.power.update(1.1);
assert.equal(state.jurus.playedDays, 0);
app.power.update(1);
assert.equal(state.jurus.playedDays, 1);
const now = new Date();
app.power.recordPlayDay(new Date(+now + 86400000));
assert.equal(app.power.flightUnlocked, false);
app.power.recordPlayDay(new Date(+now + 2 * 86400000));
assert.equal(app.power.flightUnlocked, true);
input.moveX = 0;

// Exercise real gym controls with stale directional input and low stamina.
app.life._pass = () => true;
for (const [action, kind] of [['gym_bench', 'bench'], ['gym_treadmill', 'treadmill'], ['gym_rope', 'rope']]) {
  const zone = world.serviceZones.find(candidate => candidate.action === action);
  hero.pos.copy(zone.pos);
  await app.life.startGym(kind, zone);
  input.moveX = 1;
  state.nitro = 0;
  for (let i = 0; i < 30; i++) app.life.heroUpdate(0.04, input);
  assert.equal(app.life.gymActivity?.type, kind, 'gym activity requires deliberate exit');
  app.life.pressAction('e');
  assert.equal(app.life.gymActivity, null);
}
input.moveX = 0;
state.nitro = 100;

// Use actual map geometry and the standard Hero movement step.
const house = app.life.homes.find(h => h.x === -29) || app.life.homes[0];
assert.ok(house);
const hz = house.z - 3.55;
const ridge = world.getLandingSurface(house.x, hz);
const slope = world.getLandingSurface(house.x, hz + 2);
assert.ok(ridge > slope && slope > 2.8, 'house roof altitude follows each slope');
assert.equal(world.getLandingSurface(house.x, hz, 1), null, 'an interior ray cannot pull Hero through the roof');
assert.equal(world.isCircleBlocked(house.x, hz), true, 'house walls block ground movement');
assert.equal(world.isCircleBlocked(house.x, hz, 0.58, ridge), false, 'house is clear at roof height');
hero.pos.set(house.x, ridge + 5, hz);
app.power.flying = true;
app.power.toggleFlight();
assert.equal(app.power.flying, false, 'landing accepted over a sloped house roof');
for (let i = 0; i < 60; i++) hero.update(1 / 60, input, Math.PI, citizens);
assert.ok(hero.isGrounded && Math.abs(hero.pos.y - ridge) < 0.001);
input.moveX = -1;
for (let i = 0; i < 14; i++) hero.update(1 / 60, input, Math.PI, citizens);
assert.ok(Math.abs(hero.pos.x - house.x) > 1, 'Hero can walk without being pushed out of the roof');
input.moveX = 0;
hero.triggerJump();
hero.update(1 / 60, input, Math.PI, citizens);
assert.ok(hero.pos.y > ridge, 'Hero jumps from the roof');
for (let i = 0; i < 65; i++) hero.update(1 / 60, input, Math.PI, citizens);
assert.ok(Math.abs(hero.pos.y - ridge) < 0.001);
app.power.toggleFlight();
assert.ok(app.power.flying, 'Hero can take off again from a roof');

const shop = world.buildings[0];
const roofY = world.getLandingSurface(shop.x, shop.z);
hero.pos.set(shop.x, roofY + 4, shop.z);
app.power.toggleFlight();
for (let i = 0; i < 70; i++) hero.update(1 / 60, input, Math.PI, citizens);
assert.ok(hero.isGrounded && Math.abs(hero.pos.y - roofY) < 0.001, 'roof slab supports Hero');
assert.equal(state.currentBuilding, null, 'roof does not trigger indoor mode');
hero.pos.set(shop.x, shop.floorY, shop.z);
app.power.toggleFlight();
assert.equal(app.power.flying, false, 'cannot take off under the roof');
assert.ok(Math.abs(world.getLandingSurface(-102, -38) - 18) < 0.001, 'higher mall roof exists at actual height');

// A prop can be picked up through the real action and hit a target from the air.
const crate = app.throwables.objects[0];
hero.pos.copy(crate.spot).setY(crate.spot.y - 0.42);
assert.equal(app.throwables.act(), true);
assert.equal(app.throwables.held, crate);
app.throwables.update(0.3);
app.power.flying = true;
hero.pos.set(0, 22.25, 0);
hero.yaw = 0;
app.sky.update(1 / 60);
assert.equal(app.sky.phase, 'arrive');
app.sky.update(1.81);
assert.equal(app.sky.phase, 'carry');
app.sky.update(1.65);
assert.ok(hero.pos.y > 31 && hero.pos.y < 50, 'Awanraga carries Hero upwards before returning control');
app.sky.update(1.66);
assert.equal(app.sky.phase, 'open');
assert.equal(hero.pos.y, 50);
const oldHP = app.sky.hp;
hero.triggerAttack(citizens);
for (let i = 0; i < 17; i++) hero.update(1 / 60, input, Math.PI, citizens);
assert.ok(app.sky.hp < oldHP, 'normal combat hits the boss while flight stays active');
assert.equal(app.power.flying, true);
const hpAfterPunch = app.sky.hp;
app.throwables.update(0.5);
assert.equal(app.throwables.act(), true);
for (let i = 0; i < 28; i++) app.throwables.update(1 / 60);
assert.ok(app.sky.hp < hpAfterPunch && crate.phase === 'resetting', 'a single airborne projectile registers a hit');
app.sky._setPhase('charge', 0.025, 'Petir');
hero.guardTimer = 0;
hero.pos.copy(app.sky.boss.position);
app.sky.update(0.04);
assert.ok(state.health < 100 && app.sky.vulnerable, 'lightning hits Hero and opens the boss core');
for (let i = 0; i < 16 && !state.skyDefeated; i++) app.sky.hitProjectile(app.sky.boss.position, 43);
assert.equal(state.skyDefeated, true);
app.sky.update(4.3);
assert.equal(app.sky.phase, 'idle');
assert.equal(app.sky.gate.visible, false);

// A car reaches a real warung collider at speed. Damage is applied to both,
// and an automatic repair restores the platform, collider and service point.
const target = world.stallTargets[0];
assert.ok(target && world.stallImpact(target.mesh.position, 1));
const car = vehicles.list.find(v => v.hood && !v.traffic);
assert.ok(car);
car.pos.set(target.x, world.getGroundHeight(target.x, target.z), target.z - 2.25);
car.yaw = 0;
car.speed = 24;
state.inVehicle = true;
state.activeVehicle = car;
state.vehicleRole = 'driver';
vehicles.update(0.043, { ...input, moveY: -1 }, { list: [] });
assert.ok(target.collapsed && car.integrity < car.maxIntegrity && heated > 0 && debris > 0 && dust > 0);
assert.ok(car.hood.rotation.x < 0 && !car.headlights[0].visible, 'car damage has visible body effects');
assert.equal(target.zone.enabled, false);
assert.equal(world.getLandingSurface(target.x, target.z), null, 'collapsed awning cannot be landed on');
assert.ok(!world.colliders.includes(target.collider));
const shared = captureRoomWorld(app);
const olderRoom = { ...shared, landmarks: '[0,0,0]' };
const index = world.destructionTargets.indexOf(target);
assert.equal(decodeRoomWorld(mergeWorldChange(olderRoom, { kind: 'landmark', index, damage: 100 })).landmarks[index], 100);
state.inVehicle = false;
state.activeVehicle = null;
car.pos.set(-10, 0, 15);
hero.pos.set(target.x + 5, 0, target.z);
for(let i = 0; i < 180; i++) {
  world.update(0.1, mock, hero.pos);
  app.life.updateStallRepair(0.1);
  if (i === 100) assert.ok(app.life.stallRepairCrew?.every(rig => rig.root.visible), 'visible workers repair the warung');
}
assert.equal(target.collapsed, false);
assert.equal(target.zone.enabled, true);
assert.ok(world.colliders.includes(target.collider));
assert.ok(world.getLandingSurface(target.x, target.z) > 2.5);
assert.ok(saves > 0 && notices.length >= 3);
assert.equal(ProgressSystem.KEY, 'ngabrag_save_v1');
console.log('PASS: 3 active days, map roofs & wall height, airborne normal combat, carried intro, projectiles, sky boss damage, car-to-stall collision and rebuild, legacy shared room');

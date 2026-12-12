import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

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
for (const file of ['hero-style-catalog.js', 'src/core/game-state.js', 'src/visual/visual-remastered.js', 'src/world/living-city.js', 'src/world/solid-collision.js', 'src/world/pedestrian-navigation.js', 'src/ui/full-world-map.js', 'src/world/world-crisis.js', 'src/economy/business-empire.js', 'src/hero/rig-factory.js',
  'src/hero/hero-controller.js', 'src/hero/physique-system.js', 'src/audio/sound-engine.js',
  'src/economy/shop-controller.js', 'src/combat/jurus-system.js', 'src/combat/aerial-encounter.js',
  'src/combat/throwables.js']) vm.runInContext(content(file), ctx, { filename: file });
vm.runInContext(`${main}\nglobalThis.classes = { PanturaWorld, VehicleManager, HeroController, LifeSystem,
  LifePoses, CitizenManager, GameState, JurusSystem, ProgressSystem, MissionSystem, PanturaGameApp };`, ctx, { filename: 'index.html' });
const { PanturaWorld, VehicleManager, HeroController, LifeSystem, LifePoses, CitizenManager,
  GameState: state, JurusSystem, ProgressSystem, PanturaGameApp } = sandbox.classes;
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

// Integration test: real Three.js rig, board method, hero and vehicle updates.
app.multiplayer=null;app.power={flying:false};app.playerHints={noteObstacle:noop};app.manualPause=false;
state.clock=12;
const traffic=vehicles.list.filter(v=>v.traffic);
const place=(car,z)=>{car.pos.set(-150,.03,z);car.mesh.position.copy(car.pos);car.mesh.visible=true;car.yaw=0;car.speed=0;hero.pos.set(-152,.03,z);};
const car=traffic[0];place(car,-95);
const rig=vehicles._trafficDriver(car);assert.equal(rig.root.parent,car.mesh);assert.equal(rig.pelvis.position.y,.95-.67);
const count=citizens.list.length, start=hero.pos.clone();
await PanturaGameApp.prototype.boardVehicle.call(app,car);
assert.ok(state.vehicleTransition.driverExit);assert.equal(car.driverExitPending,true);
const distance=car.traffic.distance;
for(let j=0;j<4;j++){vehicles.update(.1,input,citizens);hero.update(.1,input,0,citizens);}
assert.equal(state.inVehicle,false);assert.equal(state.vehicleTransition.progress,0);assert.equal(hero.pos.distanceTo(start),0);
assert.ok(car.doorPivot.rotation.y>.5);assert.ok(rig.root.position.x<-.42);
for(let j=0;j<5;j++){vehicles.update(.1,input,citizens);hero.update(.1,input,0,citizens);}
assert.equal(car.driverRig,null);assert.equal(car.trafficDriverGone,true);assert.equal(car.driverExitPending,false);
assert.equal(citizens.list.length,count+1);const driver=citizens.list.at(-1);assert.equal(driver.rig,rig);assert.equal(rig.root.parent,scene);assert.equal(world.isCircleBlocked(driver.pos.x,driver.pos.z,.48),false);
assert.equal(state.inVehicle,false);assert.equal(state.vehicleTransition.progress,0);
const driverStart=driver.pos.clone(), nav=sandbox.window.NgabragPedestrian;
assert.ok(driver.walkNav.goal);for(let j=0;j<60;j++)nav.roam(driver,world,.1,()=>true,[]);
assert.ok(Math.hypot(driver.pos.x-driverStart.x,driver.pos.z-driverStart.z)>1,'driver walks away along safe route');
assert.equal(world.isCircleBlocked(driver.pos.x,driver.pos.z,.48),false);
for(let j=0;j<7;j++){vehicles.update(.1,input,citizens);hero.update(.1,input,0,citizens);}
assert.equal(state.activeVehicle,car);assert.equal(state.inVehicle,true);assert.equal(car.doorPivot.rotation.y,0);assert.equal(car.traffic.distance,distance);
hero.startVehicleTransition(car,false);for(let j=0;j<8;j++){vehicles.update(.1,input,citizens);hero.update(.1,input,0,citizens);}assert.equal(state.inVehicle,false);
hero.pos.set(car.pos.x-1.9,car.pos.y,car.pos.z);await PanturaGameApp.prototype.boardVehicle.call(app,car);assert.ok(!state.vehicleTransition.driverExit);assert.equal(citizens.list.length,count+1);state.vehicleTransition=null;
// Denial / cancellation / remote occupation must not spawn or duplicate an NPC.
const other=traffic[1];place(other,-110);let released=0;
app.multiplayer={room:{ready:true},reserveVehicle:async()=>null,releaseVehicle:()=>released++,remoteVehicle:()=>null};
await PanturaGameApp.prototype.boardVehicle.call(app,other);assert.equal(state.vehicleTransition,null);assert.ok(!other.trafficTaken);
app.multiplayer.reserveVehicle=async()=> 'driver';
await PanturaGameApp.prototype.boardVehicle.call(app,other);assert.ok(state.vehicleTransition.driverExit);hero.update(.2,input,0,citizens);state.vehicleTransition=null;
vehicles.update(.1,input,citizens);assert.equal(other.driverExitPending,false);assert.equal(other.trafficTaken,false);assert.equal(other.driverRig.root.position.x,-.42);assert.equal(other.doorPivot.rotation.y,0);assert.equal(citizens.list.length,count+1);
const remote=traffic[2];place(remote,-125);const oldRig=vehicles._trafficDriver(remote);app.multiplayer.remoteVehicle=v=>v===remote?{x:150,y:.03,z:120,yaw:1.2}:null;
vehicles.update(.1,input,citizens);assert.equal(remote.driverRig,null);assert.equal(oldRig.root.parent,null);assert.equal(remote.trafficDriverGone,true);assert.equal(citizens.list.length,count+1);
hero.pos.copy(hero._getVehicleLocalPoint(remote,new THREE.Vector3(1.85,0,.1)));app.multiplayer.reserveVehicle=async()=> 'passenger';await PanturaGameApp.prototype.boardVehicle.call(app,remote);assert.equal(state.vehicleTransition.seatRole,'passenger');assert.ok(!state.vehicleTransition.driverExit);state.vehicleTransition=null;
app.multiplayer=null;const parked=vehicles.list.find(v=>!v.traffic&&v.type==='coupe');hero.pos.copy(parked.pos).add(new THREE.Vector3(-1.8,0,0));await PanturaGameApp.prototype.boardVehicle.call(app,parked);assert.ok(state.vehicleTransition);assert.ok(!state.vehicleTransition.driverExit);state.vehicleTransition=null;
// No safe exit: release claim without taking the traffic car.
const blocked=traffic[3];place(blocked,-135);const saved=world.isCircleBlocked;world.isCircleBlocked=()=>true;
app.multiplayer={room:{ready:true},reserveVehicle:async()=> 'driver',releaseVehicle:()=>released++,remoteVehicle:()=>null};await PanturaGameApp.prototype.boardVehicle.call(app,blocked);world.isCircleBlocked=saved;assert.equal(state.vehicleTransition,null);assert.ok(!blocked.trafficTaken);assert.equal(released,1);
console.log('PASS: seated articulated driver, door opens before hero boards, NPC exits to clear ground and joins citizens, no duplicate on re-entry, cancellation restores driver, remote driver hides NPC, passenger and parked car bypass, obstructed door releases claim');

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
for (const file of ['hero-style-catalog.js', 'src/core/game-state.js', 'src/visual/visual-remastered.js', 'src/world/living-city.js', 'src/world/solid-collision.js', 'src/world/advanced-physics.js', 'src/world/pedestrian-navigation.js', 'src/ui/full-world-map.js', 'src/world/world-crisis.js', 'src/economy/business-empire.js', 'src/hero/rig-factory.js',
  'src/hero/hero-controller.js', 'src/hero/physique-system.js', 'src/audio/sound-engine.js',
  'src/economy/shop-controller.js', 'src/combat/jurus-system.js', 'src/combat/aerial-encounter.js',
  'src/combat/throwables.js', 'src/combat/combat-evolution.js']) vm.runInContext(content(file), ctx, { filename: file });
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

// Real Three.js models, actual collision integration, and a deterministic isolated road.
const S=sandbox.window.NgabragSolidCollision;
const V=(x=0,y=.03,z=0)=>new THREE.Vector3(x,y,z);
const flat={resolveCircleCollision(){return false;},getGroundHeight(){return .03;},getLandingSurface(){return null;},getBuildingAt(){return null;},isCircleBlocked(){return false;},stallImpact(){return null;},brokenRoads:[],trafficLights:[],worldLimit:220};
const originalVehicles=vehicles.list;vehicles.list=[];vehicles.world=flat;hero.world=flat;app.world=flat;
app.multiplayer=null;app.power={flying:false};app.playerHints={noteObstacle:noop};state.clock=12;
const P = sandbox.window.NgabragAdvancedPhysics.Physics;
const physics = app.physics = vehicles.physics = new P(app,THREE,state,m=>notices.push(m));
const spawn=(x,z,type='sedan')=>vehicles.addVehicle({name:'QA '+x+' '+z,type,color:0x234567,x,z,yaw:0});
const car=spawn(0,0);hero.pos.set(-2.5,.03,0);hero.yaw=Math.PI/2;
state.jurus.forest=false;assert.equal(physics.canHandle(),false);state.jurus.forest=true;
assert.equal(physics.canHandle(),true);assert.equal(physics.act(),true);assert.equal(physics.held.v,car);assert.ok(car.physicsBusy);assert.ok(car.pos.y>2.5);assert.equal(vehicles.findNearest(hero.pos),null);
physics.update(.4);physics.pose();assert.ok(car.pos.distanceTo(hero.pos)>2.5);assert.equal(physics.act(),true);assert.equal(physics.held,null);assert.ok(physics.motion.has(car));
let maxY=0,rolled=false;for(let i=0;i<240;i++){vehicles.update(1/60,input,citizens);maxY=Math.max(maxY,car.pos.y);if(Math.abs(car.mesh.rotation.z)>.3)rolled=true;}
assert.ok(maxY>3);assert.ok(rolled);assert.ok(car.pos.x>3);assert.equal(car.physicsBusy,false);assert.ok(Math.abs(car.pos.y-.03)<1e-6);assert.equal(car.mesh.rotation.z,0);
// A thrown car cannot cross a wall, even with a large step.
const wallCar=spawn(-30,20);const originalBlocked=flat.isCircleBlocked;flat.isCircleBlocked=(x,z,r)=>x+r>-23&&x-r<-22&&Math.abs(z-20)<4;
assert.ok(physics.start(wallCar,V(25,2,0),true,true));for(let i=0;i<30;i++)vehicles.update(.1,input,citizens);assert.ok(wallCar.pos.x<-24);assert.ok(!wallCar.physicsBusy);flat.isCircleBlocked=originalBlocked;
// Collision response moves an empty car and leaves a disabled wreck solid.
const wreck=spawn(0,50);const start=wreck.pos.clone();vehicles.damageVehicle(wreck,999);assert.equal(wreck.detachedParts.length,6);assert.ok(wreck.detachedParts.every(p=>!p.visible));assert.equal(physics.parts.length,6);assert.ok(physics.impact(wreck,V(0,.03,45),25,true));
for(let i=0;i<200;i++)vehicles.update(.02,input,citizens);assert.ok(wreck.pos.distanceTo(start)>1);assert.equal(wreck.physicsBusy,false);assert.ok(Math.abs(wreck.mesh.rotation.z-Math.PI/2)<.001);assert.equal(physics.parts.length,0);assert.ok(S.push(wreck.pos.clone(),S.shape(wreck)));
physics.repair(wreck);assert.ok(wreck.wheels.every(p=>p.visible));assert.ok(wreck.hood.visible&&wreck.doorPivot.visible);assert.equal(wreck.mesh.rotation.z,0);
const bike=spawn(30,30,'motorbike');assert.equal(physics.start(bike,V(10,5,0),true),false);
// Two cars, target in front, special strike uses the existing damage logic.
const target=spawn(-50,0);hero.pos.set(-53,.03,0);hero.yaw=Math.PI/2;assert.ok(physics.technique(hero,V(1,0,0),3,65));assert.equal(target.integrity,145);assert.ok(physics.motion.has(target));
// A room cannot start new local impulses or lifting. Existing motion is settled.
app.multiplayer={room:{ready:true},remoteVehicle:()=>null};physics.update(.1);assert.equal(physics.motion.size,0);assert.equal(physics.held,null);assert.equal(physics.impact(target,hero.pos,25),false);assert.equal(physics.canHandle(),false);
app.multiplayer=null;const occupied=spawn(0,-40);occupied.traffic={};occupied.trafficDriverGone=false;hero.pos.set(-2.5,.03,-40);assert.equal(physics.nearby(),null);assert.equal(physics.start(occupied,V(10,3,0),true),false);
// Abort while holding when entering a room: vehicle settles and is no longer locked.
const empty=spawn(-70,-20);hero.pos.set(-72.5,.03,-20);physics.cooldown=0;assert.ok(physics.act());app.multiplayer={room:{ready:true},remoteVehicle:()=>null};physics.update(.1);assert.equal(physics.held,null);assert.equal(empty.physicsBusy,false);assert.ok(Math.abs(empty.pos.y-.03)<.001);
assert.match(html,/src\/world\/advanced-physics.js/);assert.match(content('sw.js'),/src\/world\/advanced-physics.js/);
console.log('PASS: real car model lift, launch, roll, wall collision, detachable parts, wreck collision, repair, technique hit, occupied car exclusion and room isolation');

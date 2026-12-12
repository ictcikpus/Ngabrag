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
const car=vehicles.addVehicle({name:'QA car',type:'sedan',color:0x123456,x:0,z:0,yaw:0});
const other=vehicles.addVehicle({name:'QA target',type:'suv',color:0x555555,x:0,z:12,yaw:0});
hero.pos.set(-5,.03,0);const origin=hero.pos.clone();hero.pos.x=5;S.moveHero(hero.pos,origin,flat,app);assert.ok(hero.pos.x< -1.68,'sweep blocks a whole car even in long frames');
const rotated=vehicles.addVehicle({name:'QA rotated',type:'coupe',color:0x999999,x:20,z:0,yaw:Math.PI/2});
let q=V(20,.03,-5),end=V(20,.03,5);S.moveHero(end,q,flat,app);assert.ok(end.z < -1.68,'orientation is used, not an oversized circle');
const high=V(0,4,0);assert.equal(S.resolveHero(high,flat,app),false,'flight over car does not collide');
assert.ok(S.roof(V(0,5,0),5,app)>1.4);
// Actual walking, rolling and falling controller. Avoid synthetic initial overlap.
hero.pos.set(-3,.03,0);hero.isGrounded=true;hero.velY=0;state.inVehicle=false;state.activeVehicle=null;
for(let i=0;i<60;i++)hero.update(1/60,{...input,moveX:-1},0,citizens);
assert.ok(hero.pos.x< -1.68 && hero.pos.x>-1.8,'normal walking meets vehicle side');
hero.pos.set(-3,.03,0);hero.rollDir.set(1,0,0);hero.rollTimer=.56;
for(let i=0;i<12;i++)hero.update(.05,input,0,citizens);
assert.ok(hero.pos.x< -1.68,'rolling cannot phase through vehicle');
hero.pos.set(0,4,0);hero.isGrounded=false;hero.velY=0;
for(let i=0;i<120;i++)hero.update(1/60,input,0,citizens);
assert.ok(hero.isGrounded&&Math.abs(hero.pos.y-(car.pos.y+S.shape(car).h))<.005,'landing on roof does not sink through car');
// Props are solid while on ground, not while held or hidden.
const crate={phase:'ready',type:'crate',mesh:{position:V(8,.45,0),visible:true}};app.throwables={objects:[crate]};
q=V(5);end=V(10);S.moveHero(end,q,flat,app);assert.ok(end.x<7.1);crate.phase='held';end=V(10);S.moveHero(end,q,flat,app);assert.ok(Math.abs(end.x-10)<1e-6);
// Boarding from passenger side finds a path around car rather than through chassis.
const from=V(1.9),stand=V(-1.8,.03,.1),path=S.boardingPath(from,stand,car,flat,app);assert.ok(path?.length>=3);
let a=from;for(const b of path){let p=a.clone().lerp(b,.5);assert.ok(S.clearPoint(p,flat,app));a=b;}
hero.pos.copy(from);hero.startVehicleTransition(car,true);assert.ok(state.vehicleTransition.approach.length>=3);
for(let i=0;i<140&&state.vehicleTransition;i++){vehicles.update(.05,input,citizens);hero.update(.05,input,0,citizens);}
assert.equal(state.activeVehicle,car);assert.equal(state.inVehicle,true);
hero.startVehicleTransition(car,false);for(let i=0;i<20&&state.vehicleTransition;i++)hero.update(.05,input,0,citizens);
assert.equal(state.inVehicle,false);assert.ok(S.clearPoint(hero.pos,flat,app));
// Swept contact identifies a vehicle, not merely its center. Low-speed nudges don't explode.
assert.equal(S.sweepVehicle(car,0,20,vehicles.list).other,other);
assert.equal(S.impactDamage(4),0);assert.ok(S.impactDamage(10)<S.impactDamage(20));assert.equal(S.impactDamage(25),210);
state.inVehicle=true;state.activeVehicle=car;state.vehicleRole='driver';car.pos.set(0,.03,6.9);car.yaw=0;car.speed=7;car.boardGrace=0;car.contactHold=0;
const integrity=other.integrity;vehicles.update(.15,{...input,moveY:-1},citizens);assert.ok(other.integrity<integrity&&other.integrity>0,'ordinary collision damages both cars without exploding');
car.pos.set(0,.03,6.9);car.yaw=0;car.speed=32;car.maxSpeed=42;car.boardGrace=0;car.contactHold=0;car.impactCooldown=0;other.impactCooldown=0;
const initialFx=debris;vehicles.update(.15,{...input,moveY:-1},citizens);assert.equal(car.disabled,true);assert.equal(other.disabled,true);assert.equal(car.exploded,true);assert.equal(other.exploded,true);assert.equal(car.speed,0);assert.ok(debris>initialFx);assert.ok(vehicles.crashFragments.length===2);
const count=vehicles.crashFragments.length;vehicles.damageVehicle(car,999);assert.equal(vehicles.crashFragments.length,count,'explosion is once per destruction');
q=V(-5,.03,car.pos.z);end=V(5,.03,car.pos.z);S.moveHero(end,q,flat,app);assert.ok(end.x<-1.68,'wreck is still solid');
vehicles._updateCrash(3);assert.equal(vehicles.crashFragments.length,0,'debris disposed');
const bicycle=vehicles.addVehicle({name:'QA bike',type:'bicycle',color:0x111111,x:50,z:0});vehicles.damageVehicle(bicycle,999);assert.ok(bicycle.disabled&&!bicycle.exploded,'no fireball for bicycle');
// Shared remote car is solid but cannot be destroyed by this client.
const local=vehicles.addVehicle({name:'local',type:'sedan',color:0x222222,x:60,z:0});const remote=vehicles.addVehicle({name:'remote',type:'sedan',color:0x444444,x:60,z:5.1});
app.multiplayer={remoteVehicle:v=>v===remote?{x:60,y:.03,z:5.1,yaw:0}:null,releaseVehicle:noop};
state.inVehicle=true;state.activeVehicle=local;state.vehicleTransition=null;local.speed=30;local.maxSpeed=40;vehicles.update(.13,{...input,moveY:-1},citizens);assert.equal(remote.integrity,remote.maxIntegrity);assert.ok(local.integrity<local.maxIntegrity);
state.inVehicle=false;state.activeVehicle=null;state.vehicleTransition=null;app.multiplayer=null;hero.pos.set(-30,.03,0);hero.rollTimer=0;hero.attackTimer=0;hero.pendingHit=null;state.nitro=0;state.health=100;
hero.triggerAttack(citizens);assert.ok(hero.attackTimer>0);assert.equal(state.nitro,0);hero.triggerRoll();assert.ok(hero.rollTimer>0);assert.equal(state.nitro,0);
hero.rollTimer=0;hero.guardCooldown=0;assert.equal(hero.triggerGuard(),true);assert.ok(hero.consumeGuard(V(0,0,-1).set(Math.sin(hero.yaw)*-1,0,Math.cos(hero.yaw)*-1)).guarded);assert.equal(state.nitro,0);
hero.attackTimer=0;hero.pendingHit=null;app.power=new JurusSystem(app);hero.power=app.power;assert.equal(app.power.useTechnique(),true);assert.equal(state.nitro,0);assert.ok(app.power.cooldown>0);
assert.match(html,/src\/world\/solid-collision.js/);assert.match(content('sw.js'),/src\/world\/solid-collision.js/);
console.log('PASS: rotated car sweep, walking/rolling/roof support, prop collision, safe path to door, dual impact and wreck, debris cleanup, bicycle exclusion, remote driver ownership, zero-stamina melee/roll/guard/jurus');

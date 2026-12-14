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
for (const file of ['hero-style-catalog.js', 'src/core/game-state.js', 'src/visual/visual-remastered.js', 'src/world/living-city.js', 'src/world/solid-collision.js', 'src/world/advanced-physics.js', 'src/world/living-traffic.js', 'src/world/pedestrian-navigation.js', 'src/ui/full-world-map.js', 'src/world/world-crisis.js', 'src/economy/business-empire.js', 'src/hero/rig-factory.js',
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


const LT=sandbox.window.NgabragTraffic;
const B=sandbox.window.NgabragBusiness;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
assert.equal(LT.phase(0),'ns');assert.equal(LT.phase(10/60),'stop');assert.equal(LT.phase(15/60),'ew');assert.equal(LT.phase(22/60),'stop');assert.equal(LT.phase(24),LT.phase(0));
for(let t=0;t<24;t+=.1){const h=t/60;assert.ok(LT.mustStop(h,0,1,0)||LT.mustStop(h,0,0,1));}
const signal=[{x:0,z:0}], probe={pos:{x:0,z:-8},yaw:0};assert.equal(LT.signalLimit(10,probe,signal,15/60),0);assert.equal(LT.signalLimit(10,probe,signal,0),10);assert.equal(LT.signalLimit(10,{pos:{x:0,z:8},yaw:0},signal,15/60),10);assert.equal(LT.limitForGap(10,6.1,6.1),0);
assert.equal(vehicles.list.filter(v=>v.traffic).length,20);
const original=vehicles.list;const flat={resolveCircleCollision(){return false;},getGroundHeight(){return .03;},getLandingSurface(){return null;},getBuildingAt(){return null;},isCircleBlocked(){return false;},stallImpact(){return null;},brokenRoads:[],trafficLights:[],worldLimit:220};vehicles.list=[];vehicles.world=flat;app.world=flat;app.playerHints={noteObstacle:noop};app.multiplayer=null;app.crisis=null;app.weather.level=0;
const car=vehicles.addVehicle({name:'QA',type:'sedan',color:0x224466,x:-35,z:-179,yaw:0});assert.equal(LT.capacity(car),45);assert.equal(car.fuel,45);assert.ok(car.trafficLamps.brake.length===2);assert.ok(car.trafficLamps.right.length===2);
const bike=vehicles.addVehicle({name:'QA bike',type:'motorbike',color:0x334466,x:-80,z:-100});assert.equal(LT.capacity(bike),12);const bicycle=vehicles.addVehicle({name:'QA bicycle',type:'bicycle',color:0x123456,x:-100,z:-100});assert.equal(LT.capacity(bicycle),0);assert.equal(bicycle.trafficLamps,undefined);
Object.assign(state,{clock:12,inVehicle:true,activeVehicle:car,vehicleRole:'driver',vehicleTransition:null,cash:105000});
car.fuel=25;car.speed=0;assert.ok(LT.atStation(car));assert.deepEqual(JSON.parse(JSON.stringify(LT.quote(state,car))),{liters:10.5,cost:105000});
state.vehicleRole='passenger';assert.equal(LT.refuel(state,car),null);state.vehicleRole='driver';car.speed=1;assert.equal(LT.refuel(state,car),null);car.speed=0;state.paused=true;assert.equal(LT.refuel(state,car),null);state.paused=false;const q=LT.refuel(state,car);close(q.liters,10.5);close(car.fuel,35.5);assert.equal(state.cash,0);assert.equal(LT.refuel(state,car),null);
car.pos.set(-35,.03,-160);state.cash=1000000;assert.equal(LT.refuel(state,car),null);car.pos.set(0,.03,0);input.moveY=-1;car.fuel=1;for(let i=0;i<80;i++)vehicles.update(.02,input,null);assert.ok(car.fuel<1&&car.fuel>=0);assert.ok(car.speed>0);
car.fuel=0;state.nitro=100;input.sprint=true;for(let i=0;i<50;i++)vehicles.update(.02,input,null);assert.ok(car.speed<=car.maxSpeed*.19+1e-6);assert.equal(state.nitro,100);assert.equal(car.fuel,0);
car.speed=5;LT.lights(car,.01,22,{steer:1});car.lampClock=0;LT.lights(car,.01,22,{steer:1,brake:true});assert.equal(car.trafficLamps.left[0].emissiveIntensity,2.5);assert.equal(car.trafficLamps.brake[0].emissiveIntensity,2.2);assert.equal(car.headlights[0].material.emissiveIntensity,1.9);car.speed=-2;LT.lights(car,.01,12);assert.equal(car.trafficLamps.reverse[0].emissiveIntensity,1.7);car.disabled=true;LT.lights(car,.01,12,{brake:true});assert.equal(car.trafficLamps.brake[0].emissiveIntensity,.04);car.disabled=false;
// Backward-compatible owned fuel, including explicit zero. Unknown data rejected/clamped.
state.business=B.restore({vehicles:[{item:'veh_sportcar',id:'p123456789abcd',condition:.7,fuel:0}]});assert.equal(state.business.vehicles[0].fuel,0);assert.equal(B.restore({vehicles:[{item:'veh_superbike',id:'p123456789abcd',condition:1,fuel:100}]}).vehicles[0].fuel,12);assert.equal(B.restore({vehicles:[{item:'veh_sportcar',id:'p123456789abcd',condition:.7}]}).vehicles[0].fuel,undefined);
const owned=vehicles.addVehicle({name:'Owned',type:'coupe',color:0x123456,x:-90,z:-90,sharedId:'p123456789abcd'});assert.equal(owned.fuel,0);owned.fuel=19.25;const rec=B.Empire.prototype.snapshot.call({g:state,findVehicle:()=>owned});assert.equal(rec.vehicles[0].fuel,19.25);
// Real AI vehicle on straight road: red stops, green releases, no obstacle collision.
state.inVehicle=false;state.activeVehicle=null;app.citizens={list:[]};hero.pos.set(100,.03,100);const route=new THREE.LineCurve3(new THREE.Vector3(0,0,-60),new THREE.Vector3(0,0,60));const npc=vehicles.addVehicle({name:'Traffic QA',type:'sedan',color:0x234567,x:0,z:-32,yaw:0,traffic:{route,length:120,distance:28,cruise:8}});vehicles.list=[npc];flat.trafficLights=signal;state.clock=12+15/60;npc.speed=8;for(let i=0;i<350;i++)vehicles._driveTraffic(npc,.02,null);assert.ok(npc.pos.z<=-7.2&&npc.pos.z>=-10,`red stop ${npc.pos.z}`);assert.ok(npc.speed<.3);state.clock=12;for(let i=0;i<150;i++)vehicles._driveTraffic(npc,.02,null);assert.ok(npc.pos.z>0,`green release ${npc.pos.z}`);
// A trailing car must stop behind a stopped lead vehicle, including at night.
const lead=vehicles.addVehicle({name:'Lead',type:'sedan',color:0x334455,x:0,z:20,yaw:0});npc.traffic.distance=60;npc.pos.set(0,.03,0);npc.speed=8;flat.trafficLights=[];vehicles.list=[npc,lead];state.clock=22;for(let i=0;i<350;i++)vehicles._driveTraffic(npc,.02,null);assert.ok(npc.mesh.visible);assert.ok(npc.pos.z<15&&npc.pos.z>10);assert.ok(npc.speed<.3);
// Remote position uses existing room payload; fuel is never consumed by observer.
vehicles.list=[car];car.disabled=false;car.fuel=11;state.inVehicle=false;app.multiplayer={remoteVehicle:v=>v===car?{x:20,y:.03,z:10,yaw:0}:null};vehicles.update(.1,input,null);assert.equal(car.fuel,11);assert.equal(car.pos.x,20);
console.log('PASS: signal phase, stopping and release, vehicle lights, BBM consumption, limp mode, refuel checks, owned fuel migration and actual Three.js vehicles');

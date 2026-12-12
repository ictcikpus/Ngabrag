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

const M=sandbox.window.NgabragFullMap;
const districts=world.districts.filter(d=>d.mapKind);
assert.equal(districts.length,6);
assert.equal(world.worldLimit,220);assert.deepEqual(Array.from(world.roadCoords),[-150,-70,0,70,150]);
for(const d of districts){
  const dest={x:d.x,z:d.z+9};assert.equal(world.isCircleBlocked(dest.x,dest.z,.65),false,d.name);
  const r=world.roadCoords.reduce((a,b)=>Math.abs(b-d.x)<Math.abs(a-d.x)?b:a);
  assert.ok(world.pedestrianPath({x:r,z:d.z+6},dest,4).length,d.name+' accessible from road');
}
assert.equal(vehicles.list.filter(v=>v.sharedId.startsWith('area')).length,3);
const traffic=vehicles.list.filter(v=>v.traffic);assert.equal(traffic.length,20);
const another=new VehicleManager(new THREE.Scene(),world,mock);
assert.deepEqual(Array.from(traffic,v=>v.sharedId),Array.from(another.list.filter(v=>v.traffic),v=>v.sharedId));
assert.equal(new Set(vehicles.list.map(v=>v.sharedId)).size,vehicles.list.length);
for(const v of vehicles.list)assert.match('vehicle_'+v.sharedId+'_driver',/^vehicle_[a-z0-9]{1,22}_driver$/);
// Real map with dense marker positions; text boxes neither overlap one another nor escape viewport.
app.forest.EX=-128;app.forest.EZ=118;world.school={x:-110,z:91,building:{x:-110,z:108}};app.missions.active={cur:{x:20,z:-20}};
app.multiplayer={peers:new Map([['a',{data:{name:'Teman QA',x:10,z:10,area:'city'}}],['b',{data:{name:'Player B',x:11,z:11,area:'city'}}]]),alliance:{marker:{position:{x:35,z:-20}}}};
const city=M.areas(app)[0],points=M.markers(app,city);for(const d of districts)assert.ok(points.some(p=>p.label===d.name));assert.ok(!points.some(p=>p.label.startsWith('warung:')));assert.equal(M.filtered(points,'peer').length,2);assert.equal(M.filtered(points,'mission').length,2);
for(const [w,h] of [[320,240],[360,640],[960,420],[1280,720]])for(const zoom of [1,2,4]){
 const canvas={width:w,height:h,getContext:()=>canvasCtx};const map=M.draw(canvas,app,city,{zoom});
 for(const [i,a] of map.labels.entries()){assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=w&&a.y+a.h<=h);for(const b of map.labels.slice(i+1))assert.ok(!M.overlap(a,b,3));}
}
for(const id of ['full-map-filter','full-map-location','full-map-plus','full-map-minus','full-map-reset','full-map-detail'])assert.ok(html.includes('id="'+id+'"'));
// Actual board method and actual traffic manager: stopped cars eligible, AI yields to player control.
app.multiplayer=null;app.power={flying:false};app.playerHints={noteObstacle:noop};app.manualPause=false;app._vehicleClaiming=false;
const car=traffic[0];state.clock=12;car.mesh.visible=true;car.pos.set(-150,.03,-95);car.yaw=0;hero.pos.set(-152,.03,-95);car.speed=8;
assert.notEqual(vehicles.findNearest(hero.pos,4),car);car.speed=0;assert.equal(vehicles.findNearest(hero.pos,4),car);
await PanturaGameApp.prototype.boardVehicle.call(app,car);assert.equal(state.vehicleTransition.vehicle,car);assert.equal(car.trafficTaken,true);
const distance=car.traffic.distance;vehicles.update(.1,input,null);assert.equal(car.traffic.distance,distance);
// Complete entry animation, drive, then exit and verify no AI snap.
for(let j=0;j<18;j++)hero.update(.1,input,0,citizens);assert.equal(state.activeVehicle,car);assert.equal(state.inVehicle,true);
const old=car.pos.clone();input.moveY=-1;for(let j=0;j<5;j++)vehicles.update(.1,input,null);assert.ok(car.pos.distanceTo(old)>.3);assert.equal(car.traffic.distance,distance);
input.moveY=0;hero.startVehicleTransition(car,false);for(let j=0;j<8;j++){vehicles.update(.1,input,null);hero.update(.1,input,0,citizens);}assert.equal(state.inVehicle,false);assert.equal(state.vehicleTransition,null);assert.equal(car.traffic.distance,distance);
// Multiplayer mocked lease denial then success; remote driver owns the canonical traffic mesh even at night.
const c=traffic[1];c.pos.set(-150,.03,-100);hero.pos.set(-152,.03,-100);c.speed=0;c.mesh.visible=true;
app.multiplayer={room:{ready:true},reserveVehicle:async()=>null,remoteVehicle:()=>null,releaseVehicle:noop};
await PanturaGameApp.prototype.boardVehicle.call(app,c);assert.equal(state.vehicleTransition,null);assert.equal(c.boardPending,false);assert.ok(!c.trafficTaken);
app.multiplayer.reserveVehicle=async()=> 'driver';await PanturaGameApp.prototype.boardVehicle.call(app,c);assert.equal(state.vehicleTransition.vehicle,c);assert.ok(c.trafficTaken);state.vehicleTransition=null;
const remote=traffic[2];const td=remote.traffic.distance;state.clock=1;app.multiplayer.remoteVehicle=v=>v===remote?{x:150,y:.03,z:120,yaw:1.2}:null;vehicles.update(.1,input,null);assert.equal(remote.trafficTaken,true);assert.equal(remote.mesh.visible,true);assert.equal(remote.pos.x,150);assert.equal(remote.pos.z,120);assert.equal(remote.traffic.distance,td);
console.log('PASS: six accessible districts, 3 parked cars, 20 traffic cars, stable cross-client IDs, map labels non-overlapping at 12 viewport/zoom combinations, solo boarding and driving, mocked multiplayer reservation and remote takeover');

// Exercise map controls using a minimal DOM (the real browser is unavailable in CI).
function element(){return {open:false,value:'',events:{},attrs:{},addEventListener(k,f){this.events[k]=f;},setAttribute(k,v){this.attrs[k]=v;},focus(){},replaceChildren(...children){this.children=children;},showModal(){this.open=true;},close(){this.open=false;this.events.close?.();},getBoundingClientRect(){return {width:960,height:500,left:0,top:0};},getContext(){return canvasCtx;},setPointerCapture(){}};}
const ids=['full-map-dialog','full-map-canvas','btn-full-map','full-map-area','btn-full-map-close','full-map-filter','full-map-location','full-map-detail','full-map-zoom','full-map-plus','full-map-minus','full-map-reset'];
const dom=Object.fromEntries(ids.map(id=>[id,element()]));sandbox.document.getElementById=id=>dom[id];sandbox.document.createElement=element;sandbox.document.querySelector=()=>dom['full-map-dialog'].open?dom['full-map-dialog']:null;
app.multiplayer.peers=new Map();app.manualPause=false;state.started=true;state.paused=false;state.inVehicle=false;state.vehicleTransition=null;const full=new M.FullMap(app,state);assert.ok(full.open());
dom['full-map-plus'].events.click();assert.equal(full.view.zoom,1.4);dom['full-map-filter'].value='places';dom['full-map-filter'].events.change();assert.equal(full.view.filter,'places');dom['full-map-location'].value='Terminal Utara';dom['full-map-location'].events.change();assert.equal(full.view.selected,'Terminal Utara');assert.ok(full.view.zoom>=2);assert.ok(dom['full-map-detail'].textContent.includes('Terminal Utara'));
dom['full-map-reset'].events.click();assert.equal(full.view.zoom,1);assert.equal(full.view.selected,'');dom['btn-full-map-close'].events.click();assert.equal(app.manualPause,false);
console.log('PASS: map filter, location selection, zoom, reset, close and resume with mocked DOM');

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

import { FleetSync, publicVehicleId, captureFleetVehicle, decodeFleetVehicle } from '../multiplayer-fleet.js';
import { NgabragMultiplayer } from '../multiplayer.js';
import { claimLease, leasePath } from '../multiplayer-occupancy.js';
// Actual Three.js vehicle mesh and state application, plus two mock RTDB clients.
for(const id of ['f0','f4','area0','area3','area4','t0c0','t5c3'])assert.ok(publicVehicleId(id));
for(const id of ['f5','area1','t0c3','t6c0','pabcdefghijk','__proto__',null])assert.ok(!publicVehicleId(id));
assert.equal(vehicles.list.filter(v=>publicVehicleId(v.sharedId)).length,28);
const car=vehicles.list.find(v=>v.sharedId==='f0');const traffic=vehicles.list.find(v=>v.sharedId==='t0c0');
const solo=vehicles.captureLocalFleet(car);assert.ok(car.fleetOrigin);
vehicles.applyRoomFleet(car,{x:30,y:.03,z:40,yaw:1,condition:42,fuel:9},{effect:false});
assert.equal(car.pos.x,30);assert.equal(car.mesh.position.z,40);assert.equal(car.fuel,9);assert.ok(Math.abs(car.integrity-car.maxIntegrity*.42)<1e-7);
vehicles.applyRoomFleet(car,{x:30,y:.03,z:40,yaw:1,condition:0,fuel:9},{effect:true});assert.ok(car.disabled&&car.exploded);const burst=vehicles.crashFragments.length;
vehicles.applyRoomFleet(car,{x:30,y:.03,z:40,yaw:1,condition:0,fuel:9},{effect:true});assert.equal(vehicles.crashFragments.length,burst);
vehicles.applyLocalFleet(car,solo);assert.ok(!car.disabled&&!car.exploded);assert.equal(car.fuel,solo.fuel);assert.equal(car.pos.x,solo.x);
// Local NPC/observer cannot independently destroy a room public vehicle.
app.multiplayer={room:{ready:true},fleet:{supports:()=>true,owns:()=>false}};
vehicles.damageVehicle(car,999);assert.equal(car.integrity,car.maxIntegrity);assert.ok(!car.disabled);
app.multiplayer=null;
const trafficSolo=vehicles.captureLocalFleet(traffic);vehicles._trafficDriver(traffic);assert.ok(traffic.driverRig);
vehicles.applyRoomFleet(traffic,{x:60,y:.03,z:50,yaw:1,condition:90,fuel:20},{effect:false});assert.ok(traffic.trafficTaken&&traffic.trafficDriverGone&&!traffic.driverRig);
vehicles.applyLocalFleet(traffic,trafficSolo);assert.ok(!traffic.trafficTaken&&!traffic.trafficDriverGone);assert.equal(traffic.traffic.distance,trafficSolo.distance);

const roomPath='ngabragMultiplayerV1/AB2C3DEF';let now=100000;const store=new Map(),watchers=new Set();let writes=0;
const path=id=>roomPath+'/shared/fleet/'+id;
function read(p){if(p===roomPath+'/shared/fleet'){return Object.fromEntries([...store].filter(([k])=>k.startsWith(p+'/')).map(([k,v])=>[k.slice(p.length+1),v]));}return store.get(p)??null;}
function emit(p){for(const w of [...watchers])if(p===w.path||p.startsWith(w.path+'/'))w.emit(read(w.path));}
function backend(uid){return {uid,offset:0,timestamp:()=>++now,read:async p=>read(p),watch(p,fn){const w={path:p,emit:fn};watchers.add(w);fn(read(p));return()=>watchers.delete(w);},async transaction(p,update){let n=update(read(p));if(n!==undefined){if(n===null)store.delete(p);else store.set(p,n);emit(p);}return {committed:n!==undefined,snapshot:{val:()=>read(p)}};},async write(p,data){const id=p.split('/').at(-1),l=read(leasePath(roomPath,`vehicle_${id}_driver`));if(!l||l.owner!==uid||l.token!==data.token||l.until<=now)throw Error('permission denied');writes++;store.set(p,data);emit(p);}};}
function makeCar(){return {sharedId:'f0',type:'coupe',pos:new THREE.Vector3(1,.03,2),yaw:0,integrity:210,maxIntegrity:210,fuel:45,disabled:false};}
function makePeer(uid,token){const b=backend(uid),v=makeCar();let applied=0,effects=0;const mgr={list:[v],captureLocalFleet(v){return captureFleetVehicle(v,true);},applyLocalFleet(v,r){this.applyRoomFleet(v,r,{});},applyRoomFleet(v,r,o){applied++;if(o.effect)effects++;if(o.position!==false){v.pos.set(r.x,r.y,r.z);v.yaw=r.yaw;}v.integrity=r.condition/100*210;v.disabled=r.condition===0;v.fuel=r.fuel;}};v.fleetOrigin=mgr.captureLocalFleet(v);const mp=Object.create(NgabragMultiplayer.prototype);Object.assign(mp,{room:{roomPath,token,ready:true,connected:true,connectionVersion:0},backend:b,claims:new Map(),pendingReleases:new Map(),peers:new Map(),state:{inVehicle:false,activeVehicle:null,vehicleRole:'driver'},app:{vehicles:mgr},fleetStatus:{},status:{}});mp.fleet=new FleetSync(mp);mp.remoteVehicle=()=>null;return{mp,v,mgr,counts:()=>[applied,effects]};}
const a=makePeer('alice','a'.repeat(24)),b=makePeer('bob','b'.repeat(24));
await a.mp.fleet.attach(a.mp.room);await b.mp.fleet.attach(b.mp.room);assert.ok(a.mp.room.fleetEnabled&&b.mp.room.fleetEnabled);
const lease=leasePath(roomPath,'vehicle_f0_driver');async function claim(p){const ok=await claimLease(p.mp.backend,lease,p.mp.room.token,()=>now);if(ok)p.mp.claims.set('vehicle_f0_driver',{room:p.mp.room,path:lease});return ok;}
assert.ok(await claim(a));assert.equal(await claim(b),false);assert.ok(await a.mp.fleet.beforeBoard(a.v,a.mp.room));
a.mp.state.inVehicle=true;a.mp.state.activeVehicle=a.v;a.v.pos.set(20,.03,30);a.v.fuel=17;a.v.integrity=105;a.mp.fleet.update(1000);await a.mp.fleet.pending.get('f0');assert.equal(b.v.pos.x,20);assert.equal(b.v.integrity,105);assert.equal(b.v.fuel,17);assert.equal(writes,1);
a.mp.fleet.update(1100);a.mp.fleet.update(1400);assert.equal(writes,1,'rate limited and unchanged state skipped');
a.v.pos.x=40;a.v.fuel=15;a.mp.releaseVehicle(a.v,'driver');await a.mp.pendingReleases.get('vehicle_f0_driver');assert.equal(read(path('f0')).parked,true);assert.equal(b.v.pos.x,40);assert.equal(b.v.fuel,15);assert.equal(read(lease),null);a.mp.state.inVehicle=false;a.mp.state.activeVehicle=null;
const c=makePeer('charlie','c'.repeat(24));await c.mp.fleet.attach(c.mp.room);assert.equal(c.v.pos.x,40);assert.equal(c.v.fuel,15);assert.equal(c.counts()[1],0,'no historical explosion on join');
assert.ok(await claim(b));assert.ok(await b.mp.fleet.beforeBoard(b.v,b.mp.room));assert.equal(b.v.pos.x,40);await assert.rejects(a.mp.backend.write(path('f0'),{...read(path('f0')),owner:'alice',token:a.mp.room.token}));
b.mp.state.inVehicle=true;b.mp.state.activeVehicle=b.v;b.v.integrity=0;b.v.disabled=true;b.mp.fleet.update(2000);await b.mp.fleet.pending.get('f0');assert.ok(a.v.disabled&&c.v.disabled);assert.equal(a.counts()[1],1);assert.equal(c.counts()[1],1);
b.mp.releaseVehicle(b.v,'driver');await b.mp.pendingReleases.get('vehicle_f0_driver');assert.equal(a.counts()[1],1,'no duplicate explosion on park');b.mp.state.inVehicle=false;b.mp.state.activeVehicle=null;
assert.ok(await claim(a));assert.equal(await a.mp.fleet.beforeBoard(a.v,a.mp.room),false,'destroyed car cannot be boarded');a.mp.releaseResource('vehicle_f0_driver');await a.mp.pendingReleases.get('vehicle_f0_driver');
const invalid={...read(path('f0')),x:999};assert.equal(decodeFleetVehicle(invalid),null);assert.equal(decodeFleetVehicle({...read(path('f0')),fuel:'45'}),null);assert.equal(decodeFleetVehicle({...read(path('f0')),token:'bad'}),null);
const latest=read(path('f0'));
// A stale player pose must not override the committed parked position.
const rm=Object.create(NgabragMultiplayer.prototype);rm.room={ready:true};rm.backend={offset:0};rm.fleet={records:new Map([['f0',{...latest,seen:Date.now(),parked:true}]])};
rm.peers=new Map([['bob',{uid:'bob',token:b.mp.room.token,data:{seen:Date.now()-100,vehicle:{id:'f0',seat:'driver',x:99,y:0,z:99},yaw:0}}]]);
assert.equal(rm.remoteVehicle(a.v),null);
a.mp.fleet.receive(a.mp.room,{version:1,f0:{...latest,condition:100,seen:latest.seen-10}});assert.ok(a.v.disabled,'stale update ignored');
c.mp.room.connected=false;c.mp.fleet.disconnect();c.mp.room.connected=true;c.mp.room.connectionVersion++;await c.mp.fleet.attach(c.mp.room);assert.ok(c.v.disabled);assert.equal(c.counts()[1],1,'reconnect does not replay blast');
a.mp.fleet.detach(a.mp.room);assert.equal(a.v.pos.x,1);assert.equal(a.v.fuel,45);assert.ok(!a.v.disabled);
const d=makePeer('d','d'.repeat(24));d.mp.backend.transaction=async()=>{throw Error('permission denied')};await d.mp.fleet.attach(d.mp.room);assert.equal(d.mp.room.fleetEnabled,false);assert.match(d.mp.fleetStatus.textContent,/Rules Fase 13/);
// Multiplayer UI status stays inside original dialog; no permanent HUD addition.
assert.match(html,/<p id="mp-fleet-status"[^>]*role="status"/);assert.match(content('sw.js'),/multiplayer-fleet\.js/);
console.log('PASS: real Three.js vehicle condition, destruction and solo restoration; two-client lease handoff, parked state, late join, stale/invalid packets, duplicate explosion, reconnect and old-Rules fallback (mock RTDB).');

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
const N=sandbox.window.NgabragPedestrian, M=sandbox.window.NgabragFullMap;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const Rig=sandbox.window.NgabragHeroRig.create({GameState:state,THREE});
const Extras=sandbox.window.NgabragPhysique.create({GameState:state,THREE,CharacterRigFactory:Rig,GameStats:{},Haptics:{},clamp,showToast:noop});
const x=Object.create(Extras.prototype);x.m=0;x.f=0;x.tier=0;
const appearance={hair:'hair_short',top:'top_kaos',pants:'pants_jeans',shirtColor:'#0284c7',pantsColor:'#111827',skinColor:'#c68642',shoesColor:'#eeeeee'};
const rig=Rig.createRig(appearance),peer=Rig.createRig(appearance);
x.applyPhysique(rig,true,{muscle:0,fat:0,tier:0,appearance});assert.equal(rig._ph.belly.visible,false);
x.applyPhysique(rig,true,{muscle:0,fat:.4,tier:0,appearance});const small=rig._ph.belly.scale.z;
x.applyPhysique(rig,true,{muscle:0,fat:1,tier:0,appearance});assert.equal(rig._ph.belly.geometry.type,'SphereGeometry');assert.ok(rig._ph.belly.scale.z>small);assert.ok(rig._ph.belly.scale.x>.3);
x.applyPhysique(peer,true,{muscle:0,fat:1,tier:0,appearance});assert.equal(peer._ph.belly.scale.z,rig._ph.belly.scale.z);assert.notEqual(peer._ph.belly.geometry,rig._ph.belly.geometry);
x.applyPhysique(rig,true,{muscle:1,fat:.7,tier:2,appearance});assert.equal(rig._ph.belly.material,rig.materials.skinMat);assert.ok(rig._ph.abs.every(a=>!a.visible));
x.applyPhysique(rig,true,{muscle:0,fat:0,tier:0,appearance});assert.equal(rig._ph.belly.visible,false);
// Real world: choose reachable local destinations, route around obstacles, do not teleport or walk in place.
let passed=0;const free=citizens.list.filter(c=>c.routine&&!c.act&&!c.atHome);
for(const [i,c] of free.entries()){
  const start=c.pos.clone(),target=N.destination(world,c.routine.anchor,i+2);if(!target||world.isCircleBlocked(start.x,start.z,.64))continue;
  const nav={},budget=()=>true;let arrived=false,travel=0;
  for(let j=0;j<1400;j++){
    const a={x:c.pos.x,z:c.pos.z};const r=N.follow(c,nav,target,world,.05,1.75,budget,[]);
    assert.ok(Math.hypot(c.pos.x-a.x,c.pos.z-a.z)<=.09,'no sudden movement');
    assert.ok(!world.isCircleBlocked(c.pos.x,c.pos.z,.55),'path stays clear');travel+=r.moved;
    if(r.arrived){arrived=true;break;}
  }
  if(arrived&&travel>1)passed++;
}
assert.ok(passed>=3,`at least 3 real city routes completed; actual ${passed}`);
// Synthetic precise conditions: traffic yield, turn rate, and walk cycle tied to measured distance.
const actor={name:'QA',pos:new THREE.Vector3(0,0,0),yaw:0,walkCycle:0};const clear={roadCoords:[0],isCircleBlocked:()=>false,getGroundHeight:()=>0,pedestrianPath:(a,b)=>[b]};const nav={};
const car={pos:new THREE.Vector3(0,0,2),yaw:Math.PI/2,speed:3,mesh:{visible:true}};
assert.equal(N.follow(actor,nav,{x:0,z:10},clear,.05,1.75,()=>true,[car]).moved,0);
assert.ok(N.follow(actor,nav,{x:0,z:10},clear,.05,1.75,()=>true,[]).moved>0);
const phase=actor.walkCycle;N.gait(actor,0,.05);assert.equal(actor.walkCycle,phase);N.gait(actor,.08,.05);assert.ok(actor.walkCycle>phase);for(let i=0;i<100;i++)N.gait(actor,0,.05);assert.ok(actor.walkBlend<.001);
let tries=[];const bad={...clear,pedestrianPath:(a,b,step)=>{tries.push(step);return [];}};const n={};for(let j=0;j<25;j++)N.follow(actor,n,{x:5,z:5},bad,.1,1.7,()=>true,[]);assert.deepEqual(tries,[4,2]);
// Projection uses full city bounds on landscape and portrait. Markers use actual world locations.
for(const [w,h] of [[800,400],[400,800]]){const p=M.projection(w,h,{x:0,z:0,r:world.worldLimit});assert.ok(p.x({x:-220})>=0&&p.x({x:220})<=w);assert.ok(p.y({z:-220})>=0&&p.y({z:220})<=h);assert.equal(p.x({x:0}),w/2);}
app.forest.EX=-128;app.forest.EZ=118;world.school={x:-110,z:91};app.missions.active={cur:{x:20,z:-20}};app.multiplayer={peers:new Map([['qa',{data:{name:'Teman QA',x:10,z:10,area:'city'}}]])};
const city=M.areas(app)[0],points=M.markers(app,city);assert.ok(points.some(p=>p.label==='Rumah Hero'));assert.ok(points.some(p=>p.label==='Tujuan misi'));assert.ok(points.some(p=>p.label==='Teman QA'));assert.ok(points.some(p=>p.label==='Sekolah'));
const mapCanvas={width:800,height:420,getContext:()=>canvasCtx};M.draw(mapCanvas,app,city);
assert.match(html,/id="btn-full-map"/);assert.match(html,/this\.fullMap\?\.update\(now\)/);assert.match(html,/id="btn-full-map-close"/);assert.match(content('sw.js'),/pedestrian-navigation\.js/);assert.match(content('sw.js'),/full-world-map\.js/);
console.log(`PASS: actual Three.js rounded belly and identical remote shape, ${passed} real city navigation routes, traffic yield, gait, bounded retry, responsive map projection and real world markers`);
// Exercise actual FullMap controller, including pause and restoration and close/cancel paths.
function element(){return {open:false,value:'',events:{},attrs:{},addEventListener(k,f){this.events[k]=f;},setAttribute(k,v){this.attrs[k]=v;},focus(){this.focused=true;},replaceChildren(...children){this.children=children;},showModal(){this.open=true;},close(){this.open=false;this.events.close?.();},getBoundingClientRect(){return {width:800,height:420};},getContext(){return canvasCtx;}};}
const dom=Object.fromEntries(['full-map-dialog','full-map-canvas','btn-full-map','full-map-area','btn-full-map-close'].map(id=>[id,element()]));
sandbox.document.getElementById=id=>dom[id];sandbox.document.createElement=element;sandbox.document.querySelector=()=>dom['full-map-dialog'].open?dom['full-map-dialog']:null;
let resets=0;app.input.resetMovement=()=>resets++;app.manualPause=false;state.started=true;state.paused=false;state.inVehicle=false;
const full=new M.FullMap(app,state);assert.equal(full.open(),true);assert.equal(app.manualPause,true);assert.equal(dom['btn-full-map'].attrs['aria-expanded'],'true');assert.equal(dom['full-map-area'].value,'city');assert.equal(full.open(),false);
dom['btn-full-map-close'].events.click();assert.equal(app.manualPause,false);assert.equal(dom['btn-full-map'].attrs['aria-expanded'],'false');assert.equal(resets,2);
assert.equal(full.open(),true);dom['full-map-dialog'].events.cancel({preventDefault:noop});assert.equal(app.manualPause,false);assert.equal(dom['full-map-dialog'].open,false);
state.paused=true;assert.equal(full.open(),false);state.paused=false;
console.log('PASS: full-map open/close, pause and resume, input reset, repeated-open protection, native cancel and existing pause exclusion');

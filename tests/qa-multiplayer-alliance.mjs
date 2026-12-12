import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {Alliance,ROUTES,transition,validOperation,restoreAlliance,objective,eligible,LOBBY_MS,ACTIVE_MS,RESULT_MS} from '../multiplayer-alliance.js';
const THREE=createRequire(import.meta.url)('../vendor/three-r128.min.js');
const read=p=>fs.readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
const ctx=vm.createContext({window:{}});vm.runInContext(read('economy-balance.js'),ctx);globalThis.window=ctx.window;
let now=Date.now(), current=null;
const id='a'.repeat(24), id2='b'.repeat(24), jack={uid:'jack',seat:0,token:'c'.repeat(24)}, ria={uid:'ria',seat:1,token:'d'.repeat(24)}, third={uid:'third',seat:2,token:'e'.repeat(24)};
const create={type:'create',id,route:0};
let s=transition(null,create,jack,now);assert.ok(validOperation(s));assert.equal(s.until,now+LOBBY_MS);
assert.equal(transition(s,create,ria,now),undefined);assert.equal(transition(s,{type:'join',id},jack,now),undefined);assert.equal(transition(s,{type:'join',id:id2},ria,now),undefined);
s=transition(s,{type:'join',id},ria,now+500);assert.equal(s.stage,1);assert.equal(s.until,now+500+ACTIVE_MS);assert.equal(transition(s,{type:'join',id},third,now+500),undefined);
assert.equal(transition(s,{type:'work',id,stage:1},ria,now+600),undefined);assert.equal(transition(s,{type:'work',id,stage:2},jack,now+600),undefined);assert.equal(objective(s,jack.uid).own,true);assert.equal(objective(s,ria.uid).own,false);
s=transition(s,{type:'work',id,stage:1},jack,now+600);assert.equal(s.stage,2);assert.equal(transition(s,{type:'work',id,stage:1},jack,now+700),undefined);assert.equal(transition(s,{type:'work',id,stage:2},third,now+700),undefined);
s=transition(s,{type:'work',id,stage:2},ria,now+700);assert.equal(s.stage,3);assert.equal(s.until,now+700+RESULT_MS);assert.equal(transition(s,{type:'work',id,stage:2},ria,now+800),undefined);assert.equal(transition(s,{type:'create',id:id2,route:0},ria,s.until-1),undefined);assert.equal(transition(s,{type:'create',id:id2,route:1},ria,s.until).stage,0);
assert.equal(transition(transition(null,create,jack,now),{type:'join',id},ria,now+LOBBY_MS),undefined);
// Two actual controllers, a mock atomic room transport, and a third observer.
const listeners=new Set();let writes=0;
function backend(actor){return {uid:actor.uid,offset:0,timestamp:()=>now,watch(path,cb){listeners.add(cb);cb(current);return()=>listeners.delete(cb);},async write(){writes++;},async transaction(path,fn){const value=fn(current);if(value===undefined)return {committed:false};current=value;for(const cb of listeners)cb(current);return {committed:true,snapshot:{val:()=>current}};}};}
const node=()=>({hidden:true,disabled:false,textContent:'',value:'0',addEventListener(){}});
const notices=[];
function client(actor){const els=new Map();globalThis.document={getElementById(id){if(!els.has(id))els.set(id,node());return els.get(id);}};const state={started:true,paused:false,health:100,cash:50000};const scene=new THREE.Scene();const room={ready:true,connected:true,roomPath:'ngabragMultiplayerV1/AB2C3DEF',code:'AB2C3DEF',mine:'mock',token:actor.token,seat:actor.seat};const mp={state,room,THREE,backend:backend(actor),snapshot:()=>({}),app:{scene,hero:{pos:new THREE.Vector3()},world:{getGroundHeight:()=>0},progress:{save:()=>true},showMultiplayerNotice:m=>notices.push(m)}};const a=new Alliance(mp);a.now=()=>now;a.attach(room);return {a,mp,state,scene,room};}
const A=client(jack),B=client(ria),C=client(third);await A.a.act(create);assert.equal(B.a.active().stage,0);
await Promise.all([B.a.act({type:'join',id}),C.a.act({type:'join',id})]);assert.equal(current.partner,'ria');assert.equal(A.a.teammate('ria'),true);assert.equal(C.a.teammate('jack'),false);
A.a.syncMarker();B.a.syncMarker();C.a.syncMarker();assert.equal(A.scene.children.length,1);assert.equal(B.scene.children.length,1);assert.equal(C.scene.children.length,0);
const r=ROUTES[0];A.mp.app.hero.pos.set(r.a.x,0,r.a.z);B.mp.app.hero.pos.set(r.a.x,0,r.a.z);assert.equal(B.a.interact(),false);A.state.inVehicle=true;assert.equal(A.a.interact(),false);A.state.inVehicle=false;A.mp.app.hero.pos.y=4;assert.equal(A.a.interact(),false);A.mp.app.hero.pos.y=0;assert.ok(eligible(A.mp,r.a));
await A.a.act({type:'work',id,stage:1});assert.equal(current.stage,2);assert.equal(writes,1);assert.equal(A.a.prompt(),null);assert.equal(A.state.cash,50000);B.mp.app.hero.pos.set(r.b.x,0,r.b.z);B.mp.app.progress.save=()=>false;
await B.a.act({type:'work',id,stage:2});assert.equal(current.stage,3);assert.equal(A.state.cash,68000);assert.equal(B.state.cash,50000,'failed save rolls back');assert.equal(C.state.cash,50000);assert.equal(A.a.teammate('ria'),false);
B.mp.app.progress.save=()=>true;assert.equal(B.a.claim(),true);assert.equal(B.state.cash,68000);assert.equal(B.a.claim(),false);assert.equal(A.a.claim(),false);
const restored=restoreAlliance(JSON.parse(JSON.stringify(A.state.alliance)),now);assert.equal(restored.completed,1);assert.ok(restored.receipts['AB2C3DEF:'+id]);A.state.alliance=restored;
A.a.detach();assert.equal(A.scene.children.length,0);A.a.attach(A.room);assert.equal(A.state.cash,68000,'reconnect cannot duplicate the reward');
now=current.until+1;assert.equal(A.a.active(),null);assert.equal(A.a.claim(),false);await A.a.act({type:'create',id:id2,route:3});assert.equal(current.route,3);
A.a.detach();B.a.detach();C.a.detach();assert.equal(listeners.size,0);
const rules=JSON.parse(read('firebase-alliance-rules-fragment.json'));assert.ok(rules['.write'].includes('auth.uid'));assert.ok(rules['.write'].includes("child('seen')"));assert.equal(rules.$other['.validate'],false);
const html=read('index.html'),mp=read('multiplayer.js'),sw=read('sw.js');assert.match(html,/alliance: G\.alliance/);assert.match(html,/alliance\?\.interact\(\)/);assert.match(html,/alliance\?\.drawMinimap/);assert.match(mp,/alliance\?\.attach\(room\)/);assert.match(mp,/alliance\?\.detach\(\)/);assert.match(mp,/alliance\?\.teammate\(peer.uid\)/);assert.match(sw,/multiplayer-alliance\.js/);
console.log('PASS: two-client atomic stages, concurrent join, two roles, checkpoint gating, marker lifecycle, payout rollback and dedupe, observer exclusion, reconnect, expiry, rules JSON and PWA wiring');

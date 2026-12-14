import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const c={window:{}};vm.runInNewContext(read('src/ui/hero-phone.js'),c);
const p=c.window.NgabragPhone;
assert.equal(p.entries.length,14);assert.equal(new Set(p.entries.map(e=>e.id)).size,14);
assert.equal(p.entries.filter(e=>p.matches(e,'garasi'))[0].id,'assets');
assert.equal(p.entries.filter(e=>p.matches(e,'  MISI  ')).length,2);
assert.equal(p.entries.filter(e=>p.matches(e,'bbq nope')).length,0);
assert.equal(p.gameTime(16.5),'16:30');assert.equal(p.gameTime(24),'00:00');assert.equal(p.percent(120),100);assert.equal(p.percent(-10),0);assert.equal(p.percent(undefined),null);
assert.ok(p.unavailable('chat',{},{}));assert.equal(p.unavailable('chat',{multiplayer:{room:{ready:true}}},{}),'');
assert.ok(p.unavailable('assets',{}, {inVehicle:true}));assert.ok(p.unavailable('missions',{}, {inVehicle:true}));assert.ok(p.unavailable('assets',{power:{flying:true}},{}));assert.equal(p.unavailable('shop',{}, {inVehicle:true}),'');
const html=read('index.html'),sw=read('sw.js'),css=read('src/ui/hero-phone.css');
for(const e of p.entries){assert.ok(html.includes(e.target)||read('src/economy/business-empire.js').includes(e.target),e.target);}
assert.match(html,/new window\.NgabragPhone\.Phone\(this, GameState, GameIcons, showToast\)/);
for(const path of ['src/ui/hero-phone.js','src/ui/hero-phone.css']){assert.ok(html.includes(path));assert.ok(sw.includes(path));}
assert.equal(html.match(/name="ngabrag-release" content="([^"]+)"/)[1],sw.match(/const release = '([^']+)'/)[1]);
assert.match(css,/min-height:44px/);assert.match(css,/100dvh/);assert.match(css,/orientation:landscape/);assert.match(css,/overflow:auto/);
console.log('PASS: phone catalog, search, status, contextual availability, controller targets, responsive CSS and PWA cache.');

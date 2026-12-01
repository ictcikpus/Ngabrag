import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { NgabragMultiplayer } from '../multiplayer.js';

const require = createRequire(import.meta.url);
const THREE = require('../vendor/three-r128.min.js');
const base = fileURLToPath(new URL('../', import.meta.url));
const browser = {};
const run = file => vm.runInNewContext(fs.readFileSync(base + file, 'utf8'), { window: browser });
['economy-balance.js', 'hero-style-catalog.js', 'robot-system.js', 'src/core/game-state.js',
  'src/hero/rig-factory.js', 'src/economy/shop-controller.js'].forEach(run);
const state = browser.NgabragCoreState.create(false);
const economy = browser.NgabragEconomy;
assert.equal(state.cash, 300000);
assert.equal(economy.earn(state, 'minigame', 80000), 80000);
assert.equal(economy.earn(state, 'minigame', 900000), 120000);
assert.equal(economy.earn(state, 'minigame', 1000), 0);
assert.equal(state.cash, 500000);
assert.equal(economy.earn(state, 'pickup', -2), 0);
assert.equal(economy.earn(state, 'pickup', 99999), 12000);
assert.equal(state.earningsDaily.amounts.minigame, 200000);

const catalog = browser.NgabragHeroCatalog;
assert.equal(catalog.outfits.length, 30);
assert.equal(new Set(catalog.outfits.map(x => x.id)).size, 30);
assert.equal(catalog.outfits[0].id, 'skin_pantura_senja', 'legacy outfit IDs remain compatible');
assert.equal(catalog.outfits[0].price, 720000);
assert.equal(catalog.buyOutfit(state, catalog.outfits[0].id).ok, false, 'expensive costume is not free');
const robots = browser.NgabragRobot;
assert.equal(robots.forms.length, 3);
assert.ok(robots.forms.every(x => x.price > 2000000));
assert.ok(robots.forms.every(x => robots.byCode(x.code)?.id === x.id));

const factory = browser.NgabragHeroRig.create({ GameState: state, THREE });
const rig = factory.createRig(state.appearance, state.equipped);
robots.applyToRig(THREE, rig, 1);
assert.ok(rig.robotArmor.parts.length >= 10);
assert.ok(rig.robotArmor.parts.every(x => x.visible));
const originalArmor = rig.robotArmor;
robots.applyToRig(THREE, rig, 2);
assert.equal(rig.robotArmor, originalArmor, 'changing robot reuses low-poly meshes');
assert.equal(rig.robotArmor.code, 2);
robots.applyToRig(THREE, rig, 0);
assert.ok(rig.robotArmor.parts.every(x => !x.visible), 'human appearance returns');

const robotBtn = { label: { textContent: '' }, setAttribute(k, v) { this[k] = v; }, querySelector() { return this.label; } };
const document = { getElementById: id => id === 'btn-hud-robot' ? robotBtn : null };
// Method body resolves document when invoked; only browser-specific DOM access is mocked.
const app = {
  hero: { rig }, fx: { screenFlash() {} }, sound: { playLevelUp() {}, playPickup() {} },
  progress: { save() {} }, story: { record() {} }, shopCtrl: { openShop() {} },
  showRobotNotice() {}, updateHUD() {}, life: { busy: false }, learningArena: { active: false }
};
// Class needs the same DOM available to its isolated browser context.
const ctx = vm.createContext({ window: {}, document });
vm.runInContext(fs.readFileSync(base + 'robot-system.js', 'utf8'), ctx);
const controller = new ctx.window.NgabragRobot.RobotController(app, THREE, state);
state.started = true;
state.ownedItems.add(robots.forms[0].id);
state.activeRobot = robots.forms[0].id;
assert.equal(controller.activate(), true);
assert.equal(state.robotForm, 1);
assert.equal(robotBtn.label.textContent, 'NORMAL');
state.ownedItems.add(robots.forms[1].id);
const activeTime = controller.remaining;
assert.equal(controller.select(robots.forms[1].id), true);
assert.equal(state.robotForm, 2);
assert.equal(controller.remaining, activeTime, 'changing robot does not refresh the 90-second charge');
controller.update(10);
assert.ok(state.nitro < 100);
controller.deactivate(true);
assert.equal(state.robotForm, 0);
assert.equal(controller.activate(), false, 'cooldown blocks immediate transformation');
controller.update(25);
assert.equal(controller.activate(), true);

// A lightweight DOM checks the entire Store purchase and Ransel display path.
const nodes = new Map();
class MockNode {
  constructor() {
    this.innerHTML = '';
    this.classList = { add() {}, remove() {} };
    this.queries = {};
  }
  addEventListener(name, handler) { this[name] = handler; }
  querySelectorAll(selector) {
    const attr = selector.slice(1, -1);
    const found = [];
    for (const match of this.innerHTML.matchAll(new RegExp(`${attr}="([^"]+)"`, 'g'))) {
      const btn = { getAttribute: key => key === attr ? match[1] : null,
        addEventListener: (_type, cb) => { btn.click = cb; } };
      found.push(btn);
    }
    this.queries[selector] = found;
    return found;
  }
}
const doc = { getElementById(id) {
  if (id === 'preview-canvas') return null;
  if (!nodes.has(id)) nodes.set(id, new MockNode());
  return nodes.get(id);
} };
const shopCtx = vm.createContext({ window: browser, document: doc });
vm.runInContext(fs.readFileSync(base + 'src/economy/shop-controller.js', 'utf8'), shopCtx);
const Shop = shopCtx.window.NgabragShop.create({ GameState: state, GameIcons: { svg: () => '<svg></svg>' }, THREE,
  CharacterRigFactory: factory, GameStats: {}, clamp: (n,a,b) => Math.max(a, Math.min(b,n)),
  showToast() {}, formatRupiah: n => String(n) });
const shop = new Shop(app);
app.robot = controller;
assert.equal(shop.catalog.filter(x => x.category === 'robot').length, 3);
assert.equal(shop.catalog.filter(x => x.category === 'outfit').length, 30);
assert.ok(shop.catalog.find(x => x.id === 'veh_sportcar').price >= 6000000);
state.cash = 9000000;
shop.openShop('robot');
const grid = nodes.get('shop-items-grid');
assert.ok(grid.innerHTML.includes('Robot Garuda'));
const garudaButton = grid.queries['[data-buy-item]'].find(btn => btn.getAttribute('data-buy-item') === robots.forms[2].id);
assert.ok(garudaButton);
garudaButton.click();
assert.equal(state.cash, 9000000 - robots.forms[2].price);
assert.ok(state.ownedItems.has(robots.forms[2].id));
assert.equal(state.activeRobot, robots.forms[2].id);
assert.equal(state.robotForm, 3, 'store robot choice changes active armor without extending its timer');
shop.openRansel();
assert.ok(nodes.get('ransel-items-grid').innerHTML.includes('Robot Garuda'));

// A robot form is encoded in previously unused high bits of the style byte.
const stateA = { started: true, heroName: 'A', appearance: state.appearance, equipped: state.equipped,
  robotForm: 3, inVehicle: false };
const mp = Object.assign(Object.create(NgabragMultiplayer.prototype), {
  state: stateA, app: { hero: { rig, pos: new THREE.Vector3() }, forest: { active: false }, extras: {} }
});
const snap = mp.snapshot();
assert.match(snap.style, /^[0-3]{3}[0-9a-f]{24}[0-9a-f]{2}$/);
assert.equal(snap.style.length, 29);
assert.equal(parseInt(snap.style.slice(-2), 16) >> 5, 3);
stateA.robotForm = 0;
assert.equal(parseInt(mp.snapshot().style.slice(-2), 16) >> 5, 0);

const html = fs.readFileSync(base + 'index.html', 'utf8');
const sw = fs.readFileSync(base + 'sw.js', 'utf8');
for (const file of ['economy-balance.js', 'robot-system.js']) {
  assert.ok(html.includes(`src="./${file}"`));
  assert.ok(sw.includes(`'./${file}'`));
}
assert.equal(html.match(/name="ngabrag-release" content="([^"]+)"/)?.[1], sw.match(/const release = '([^']+)'/)?.[1]);
assert.ok(html.includes('activeRobot: G.activeRobot'));
assert.ok(html.includes('this.robot.update(dt)'));
assert.ok(html.includes('this.app.story?.record(\'robot-helped\')'));
console.log('PASS: daily earning caps, 30 skins, realistic prices, 3 low-poly robot forms, transform & cooldown, shop, save/PWA contracts, multiplayer style bits');

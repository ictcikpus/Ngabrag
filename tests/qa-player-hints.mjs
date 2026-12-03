import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const ctx = { window: {} };
vm.runInNewContext(read('src/ui/player-hints.js'), ctx);
const Hints = ctx.window.NgabragPlayerHints;
function create(options = {}) {
  const title = { textContent: '' }, action = { textContent: '' };
  const view = { hidden: true, dataset: {}, querySelector: tag => tag === 'strong' ? title : action };
  const state = { started: true, health: 100, nitro: 100, foodInventory: {}, ...options };
  const app = { forest: { isBossActive: () => false }, missions: { stars: 0 }, life: {},
    multiplayer: { chat: { panel: { hidden: true } } }, recovery: { active: false },
    shopCtrl: { catalog: [{ id: 'food', category: 'food', hpGain: 20 }, { id: 'med', category: 'medicine', hpGain: 40 }] } };
  return { app, state, view, title, action, hints: new Hints(app, state, view) };
}

const player = create({ foodInventory: { food: 1, med: 1 } });
player.hints.update(0);
assert.equal(player.view.hidden, true, 'healthy players keep a clear HUD');
player.state.health = 36;
player.hints.notePvpHit(false, 300);
player.hints.update(300);
assert.equal(player.title.textContent, 'HP kritis');
assert.equal(player.action.textContent, 'Menjauh dulu agar aman.');
player.hints.notePvpHit(true, 600);
player.hints.update(600);
assert.equal(player.hints.current.started, 300, 'rapid hits do not restart or stack hints');
player.hints.update(5500);
assert.match(player.action.textContent, /I · Ransel · Gunakan obat/);
player.state.touchUIEnabled = true;
player.hints.update(5800);
assert.match(player.action.textContent, /Menu › Ransel/);
player.hints.update(11100);
assert.equal(player.view.hidden, true, 'instructions disappear after their reading time');
player.hints.update(11700);
assert.equal(player.view.hidden, true, 'do not repeat a stable warning immediately');
player.hints.update(27800);
assert.equal(player.view.hidden, false, 'prolonged low HP receives a spaced reminder');
player.app.multiplayer.chat.panel.hidden = false;
player.hints.update(27810);
assert.equal(player.view.hidden, true, 'chat suppresses hints within the polling period');
player.app.multiplayer.chat.panel.hidden = true;
player.app.recovery.active = true;
player.hints.update(28500);
assert.equal(player.view.hidden, true, 'hospital scene has its own status');

const empty = create({ health: 31, touchUIEnabled: true });
empty.hints.update(0);
assert.match(empty.action.textContent, /RS Bekasi Sehat/);
empty.state.nearestServiceZone = { action: 'hospital_treatment' };
empty.hints.update(1800);
assert.equal(empty.action.textContent, 'Ketuk AKSI untuk dirawat.');
empty.state.touchUIEnabled = false;
empty.hints.update(2100);
assert.equal(empty.action.textContent, 'Tekan E untuk dirawat.');

const rest = create({ health: 52 });
rest.hints.update(0);
assert.match(rest.action.textContent, /bangku taman/);
rest.app.life.heroAct = { type: 'sit' };
rest.hints.update(1800);
assert.equal(rest.title.textContent, 'Sedang pulih');
rest.state.health = 82;
rest.hints.noteHeal(30, 4000);
rest.hints.update(4000);
assert.equal(rest.title.textContent, 'HP pulih');
assert.equal(rest.action.textContent, 'Bertambah 30 HP.');
rest.hints.update(9500);
assert.equal(rest.view.hidden, true);
rest.state.nitro = 7;
rest.hints.update(9900);
assert.equal(rest.title.textContent, 'Stamina menipis');

const html = read('index.html');
const style = html.match(/#hud-player-hint\s*\{([^}]+)\}/)?.[1];
assert.match(style, /pointer-events: none/);
assert.match(style, /max-width: min\(100%, 224px\)/);
assert.ok(html.indexOf('id="hud-player-hint"') > html.indexOf('id="minimap-canvas"'));
assert.ok(html.indexOf('id="hud-player-hint"') < html.indexOf('id="hud-features-panel"'));
assert.match(read('sw.js'), /src\/ui\/player-hints\.js/);
console.log('PASS: critical HP, recovery guidance, PC and touch actions, combat safety, capped reminders, chat and hospital suppression, HUD layout and PWA');

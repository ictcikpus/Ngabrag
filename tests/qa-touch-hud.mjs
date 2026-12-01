// Jalankan dari folder game: node tests/qa-touch-hud.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const html = fs.readFileSync(root + 'index.html', 'utf8');
const sw = fs.readFileSync(root + 'sw.js', 'utf8');
const inline = html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
assert.ok(inline);
new vm.Script(inline);
assert.equal(html.match(/name="ngabrag-release" content="([^"]+)"/)?.[1],
  sw.match(/const release = '([^']+)'/)?.[1]);
for (const id of ['joystick-zone', 'joystick-knob', 'hud-features-panel']) {
  assert.ok(html.includes(`id="${id}"`), id + ' is required');
}
assert.doesNotMatch(html, /joystick-move-handle|btn-reset-joystick|ngabrag_joystick_pos_v1/);
assert.match(html, /#joystick-zone[^}]*rgba\(15, 23, 42, 0\.35\)/);
assert.match(html, /#hud-mission-wrap\s*\{[\s\S]*?left: auto !important/);
assert.match(html, /#stats-pill\[hidden\][^{]*\{ display: none !important/);

const method = (name, until) => {
  const from = inline.indexOf(`      ${name}() {`);
  const to = inline.indexOf(`      ${until}() {`, from + 1);
  assert.ok(from >= 0 && to > from, `Cannot find ${name}`);
  return inline.slice(from, to);
};

class Element {
  constructor(left = 0, top = 0, width = 100, height = 100) {
    Object.assign(this, { left, top, clientWidth: width, clientHeight: height,
      offsetWidth: width, offsetHeight: height, hidden: false, events: {}, children: [] });
    this.classes = new Set();
    this.classList = {
      add: (...names) => names.forEach(x => this.classes.add(x)),
      remove: (...names) => names.forEach(x => this.classes.delete(x)),
      toggle: (name, force) => {
        if (force ?? !this.classes.has(name)) { this.classes.add(name); return true; }
        this.classes.delete(name); return false;
      },
      contains: name => this.classes.has(name)
    };
    const vars = {};
    this.style = { transform: '', setProperty: (key, value) => { vars[key] = value; }, vars };
  }
  getBoundingClientRect() {
    const match = this.style.transform.match(/translate\(([-.\d]+)px, ([-.\d]+)px\)/);
    const x = this.left + (match ? Number(match[1]) : 0);
    const y = this.top + (match ? Number(match[2]) : 0);
    return { left: x, top: y, right: x + this.offsetWidth, bottom: y + this.offsetHeight,
      width: this.offsetWidth, height: this.offsetHeight };
  }
  setPointerCapture() {}
  addEventListener(name, callback) { this.events[name] = callback; }
  setAttribute(key, value) { this[key] = value; }
  appendChild(child) { this.children.push(child); child.parentElement = this; }
  querySelectorAll() { return []; }
  fire(type, details = {}) {
    const event = { pointerId: 4, button: 0, clientX: 20, clientY: 20,
      stopPropagation() {}, preventDefault() {}, target: this, ...details };
    this.events[type]?.(event);
  }
}

const zone = new Element(12, 218, 116, 116);
const knob = new Element(0, 0, 50, 50);
const windowMock = { innerWidth: 768, innerHeight: 346, events: {}, ngabragApp: {},
  addEventListener(name, fn) { this.events[name] = fn; } };
const documentMock = { getElementById: id => ({ 'joystick-zone': zone, 'joystick-knob': knob })[id] || null };
const ctx = { window: windowMock, document: documentMock };
vm.runInNewContext(`class JoystickHarness { ${method('_bindJoystick', '_bindDockButtons')} }; globalThis.JoystickHarness = JoystickHarness;`, ctx);
const joystick = new ctx.JoystickHarness();
joystick._bindJoystick();
const base = zone.getBoundingClientRect();
zone.fire('pointerdown', { clientX: base.left + base.width / 2, clientY: base.top + base.height / 2 });
zone.fire('pointermove', { clientX: base.right + 55, clientY: base.top + base.height / 2 });
assert.equal(joystick.joyX, 1, 'knob still reaches full right');
assert.notEqual(knob.style.transform, '', 'knob moves');
assert.equal(zone.style.transform, '', 'base stays fixed even when dragging outside');
zone.fire('lostpointercapture');
assert.equal(joystick.joyX, 0, 'interrupted touch stops movement');
zone.fire('pointerdown', { clientX: base.right, clientY: base.top });
assert.ok(joystick.joyY < 0);
windowMock.innerWidth = 390; windowMock.innerHeight = 840;
zone.top = 694; zone.clientWidth = zone.offsetWidth = 134;
windowMock.events.resize();
assert.equal(joystick.joyY, 0, 'rotation releases active movement');
assert.equal(zone.style.transform, '', 'rotation leaves positioning to layout');

// Feature panel must dynamically open beside joystick, with optional statistics.
const row = new Element(), menu = new Element(), tr = new Element(), more = new Element(), stats = new Element();
const nodes = { 'btn-hud-menu': menu, 'hud-tr-row': tr, 'btn-hud-more': more,
  'stats-pill': stats, 'joystick-zone': zone,
  'touch-controls': { classList: { contains: () => false } } };
const docMenus = {
  getElementById: id => nodes[id] || null,
  querySelector: selector => selector === '.hud-pill-row' ? row : null,
  createElement: () => new Element(),
  addEventListener() {}
};
const menuContext = {
  window: windowMock, document: docMenus,
  GameState: { touchUIEnabled: true }, GameIcons: { svg: () => '<svg></svg>' }
};
vm.runInNewContext(`class MenuHarness { ${method('_tidyHud', 'updateGearBadge')} updateGearBadge() {} }; globalThis.MenuHarness = MenuHarness;`, menuContext);
const hud = new menuContext.MenuHarness();
hud._tidyHud();
assert.equal(stats.hidden, true, 'stats hidden until requested');
menu.fire('click');
assert.ok(row.classList.contains('open'), 'menu opens');
assert.ok(Number.parseFloat(row.style.vars['--hud-menu-left']) >= zone.getBoundingClientRect().right + 10,
  'menu opens beside joystick');
const statusButton = row.children.find(x => x.id === 'btn-hud-stats');
assert.ok(statusButton, 'stats toggle exists');
statusButton.fire('click');
assert.equal(stats.hidden, false);
menu.fire('click');
assert.equal(stats.hidden, true, 'stats close with menu');
assert.equal(menu['aria-expanded'], 'false');
console.log('PASS: HUD syntax, PWA version, fixed translucent joystick, pointer capture, orientation, adaptive menu and stats toggle');

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { NgabragRoomChat, cleanChatText, readChatMessages } from '../multiplayer-chat.js';
import { NgabragMultiplayer } from '../multiplayer.js';
import { claimLease, refreshLease, releaseLease } from '../multiplayer-occupancy.js';
import { weatherForRoom, encodeRoomWorld } from '../multiplayer-world.js';

const roomPath = 'ngabragMultiplayerV1/AB2C3DEF';
const jack = 'a'.repeat(24), ria = 'b'.repeat(24);
let now = 150000;
const data = new Map();
const watchers = new Set();
const makeBackend = uid => ({
  uid, offset: 0, timestamp: () => now,
  read: async path => data.get(path) ?? null,
  async transaction(path, update) {
    // RTDB gives null on a cache miss, then retries with server data.
    let next = update(null);
    if (next !== undefined && data.has(path)) next = update(data.get(path));
    const committed = next !== undefined;
    if (committed) {
      if (next === null) data.delete(path); else data.set(path, next);
      for (const callback of watchers) callback(path);
    }
    return { committed, snapshot: { val: () => data.get(path) ?? null } };
  },
  watch(path, emit) {
    const send = () => {
      if (!path.endsWith('/chat')) { emit(data.get(path) ?? null); return; }
      const room = {};
      for (const [key, value] of data) if (key.startsWith(path + '/')) {
        const [seat, line] = key.slice(path.length + 1).split('/');
        (room[seat] ||= {})[line] = value;
      }
      emit(room);
    };
    const callback = changed => { if (changed === path || changed.startsWith(path + '/')) send(); };
    watchers.add(callback);
    send();
    return () => watchers.delete(callback);
  }
});
const oneBackend = makeBackend('Jack'), twoBackend = makeBackend('Ria');
const lease = `${roomPath}/shared/occupancy/vehicle_f0_driver`;
assert.equal(await claimLease(oneBackend, lease, jack, () => now), true);
now += 3000;
assert.equal(await refreshLease(oneBackend, lease, jack, () => now), true, 'cold cache does not release an existing rider');
assert.equal(await claimLease(twoBackend, lease, ria, () => now), false, 'other player cannot take an active seat');
now += 10001;
assert.equal(await refreshLease(oneBackend, lease, jack, () => now), true, 'an expired free spot is reacquired');
now += 10001;
assert.equal(await claimLease(twoBackend, lease, ria, () => now), true);
assert.equal(await refreshLease(oneBackend, lease, jack, () => now), false, 'another player really owns it now');
await releaseLease(oneBackend, lease, jack);
assert.equal((await twoBackend.read(lease)).token, ria, 'late release cannot remove another player');

const mp = Object.create(NgabragMultiplayer.prototype);
const room = { ready: true, connected: true, connectionVersion: 0, token: jack, driverMissingAt: 12 };
const bench = { room, next: 42 }, bike = { room, next: 42 };
mp.room = room;
mp.status = {};
mp.claims = new Map([['gym_bench_0', bench], ['vehicle_f0_driver', bike]]);
mp.clearPeers = () => {};
mp.updateBadge = () => {};
mp.claimSeat = async () => {};
mp.enablePvp = async () => {};
mp.enableSharedWorld = async () => {};
let validated = 0;
mp.maintainClaims = () => { validated++; };
mp.lostResource = () => { throw new Error('disconnect alone cannot end the workout or ride'); };
await mp.connectionChanged(room, false);
assert.equal(mp.claims.size, 2);
assert.equal(room.driverMissingAt, 0);
await mp.connectionChanged(room, true);
assert.equal(bench.next, 0);
assert.equal(bike.next, 0);
assert.equal(validated, 1);

class NodeMock {
  constructor() { this.children = []; this.hidden = true; this.value = ''; this.classList = { add() {}, remove() {} }; }
  addEventListener() {}
  replaceChildren(...nodes) { this.children = nodes; }
  append(...nodes) { this.children.push(...nodes); }
  setAttribute() {}
  focus() {}
  blur() {}
}
const createClient = (name, seat, token, backend) => {
  const els = new Map();
  globalThis.document = {
    createElement: () => new NodeMock(), createDocumentFragment: () => new NodeMock(),
    createTextNode: text => ({ textContent: text }), getElementById(id) {
      if (!els.has(id)) els.set(id, new NodeMock());
      return els.get(id);
    }
  };
  const chatRoom = { ready: true, connected: true, roomPath, token, seat, startedAt: 1000 };
  const chat = new NgabragRoomChat({ dialog: { open: false }, state: { heroName: name }, backend,
    app: { input: { resetMovement() {} } } });
  chat.attach(chatRoom);
  return { chat, chatRoom };
};
const { chat: sender } = createClient('Jack', 0, jack, oneBackend);
const { chat: receiver, chatRoom: receiverRoom } = createClient('Ria', 1, ria, twoBackend);
assert.equal(cleanChatText('   '), '');
assert.ok(cleanChatText('x'.repeat(159) + '🙂').length <= 160);
sender.input.value = 'Halo dari ujung kota <b>!';
await sender.send();
assert.equal(sender.input.value, '');
assert.equal(receiver.unread, 1);
assert.equal(receiver.messages.size, 1);
receiver.open();
assert.equal(receiver.unread, 0);
assert.equal(receiver.log.children[0].children[0].children[1].textContent, 'Halo dari ujung kota <b>!');
receiver.input.value = 'Halo juga!';
await receiver.send();
assert.equal(sender.messages.size, 2);
receiverRoom.connected = false;
receiver.refresh();
receiver.input.value = 'Draf offline';
await receiver.send();
assert.equal(receiver.input.value, 'Draf offline');
assert.equal(sender.messages.size, 2);
receiver.detach();
assert.equal(receiver.messages.size, 0);
assert.deepEqual(readChatMessages({ 0: { 0: { at: 0, text: 'expired' } } }, 1000), []);

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const weatherCode = html.slice(html.indexOf('    class WeatherSystem {'), html.indexOf('    class MarketRain {'));
const Weather = vm.runInNewContext(`${weatherCode}\nWeatherSystem;`, { showToast() {}, Haptics: { buzz() {} } });
const a = Object.create(Weather.prototype), b = Object.create(Weather.prototype);
const changes = [];
a.app = { multiplayer: { room, isWorldHost: () => true, publishWorldChange: change => changes.push(change) > 0 } };
b.app = { multiplayer: { room, isWorldHost: () => false } };
a.state = b.state = 'cerah';
assert.equal(b.setState('badai'), false, 'visitors cannot override shared weather');
assert.equal(a.setState('hujan'), true);
assert.equal(a.state, 'cerah', 'host waits for confirmed shared state');
assert.equal(changes[0].state, 'hujan');
a.setState('hujan', { fromRoom: true });
b.setState('hujan', { fromRoom: true, immediate: true });
assert.equal(a.target, b.target);
assert.equal(b.level, 0.62);
assert.equal(weatherForRoom(1000, 182000), 'hujan');

const synced = Object.create(NgabragMultiplayer.prototype);
const syncRoom = { ready: true, roomPath, connected: true, mine: roomPath + '/slots/0/Jack/' + jack, connectionVersion: 1 };
const snapshot = encodeRoomWorld({ weather: 'badai' });
const weather = { state: 'cerah', setState(state) { this.state = state; } };
synced.room = syncRoom;
synced.app = { weather, world: { brokenRoads: [], destructionTargets: [], trees: [] }, forest: { roadScars: [] },
  hero: { pos: { x: 0, y: 0, z: 0 } } };
synced.state = { jurus: {} };
synced.status = {};
synced.snapshot = () => ({});
synced.backend = { ...oneBackend, transaction: async () => ({ snapshot: { val: () => snapshot } }),
  watch: () => () => {}, write: async () => { throw new Error('Effects not supported'); } };
await synced.enableSharedWorld(syncRoom);
assert.equal(syncRoom.worldEnabled, true);
assert.equal(syncRoom.effectsEnabled, false);
assert.equal(weather.state, 'badai', 'weather is independent of effects permission');
console.log('PASS: cold-cache and reclaimed leases, reconnect retaining gym & motor, chat delivery between two clients and shared weather independently of effects');

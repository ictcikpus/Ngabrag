import { FleetSync } from './multiplayer-fleet.js';
import { Alliance } from './multiplayer-alliance.js';
import { firebaseConfig } from './firebase-config.js';
import { createStrike, strikeHitsHero, estimatePeerVelocity, predictedPeerPosition } from './multiplayer-combat.js';
import { captureRoomWorld, applyRoomWorld, mergeWorldChange, createRoomEffect, playRoomEffect, weatherForRoom } from './multiplayer-world.js';
import { leasePath, claimLease, refreshLease, releaseLease, leaseRefresh, ownedBy } from './multiplayer-occupancy.js';
import { NgabragRoomChat } from './multiplayer-chat.js';

const sdkBase = 'https://www.gstatic.com/firebasejs/13.4.0/';
const namespace = 'ngabragMultiplayerV1';
const roomAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const roomCodePattern = /^[A-HJ-NP-Z2-9]{8}$/;
const roomLifetime = 8 * 60 * 60 * 1000;
const maxPlayers = 8;
const sendInterval = 85; // ~12 Hz; each slot has its own listener (no full-room snapshots).
const heartbeatInterval = 3500;
const presenceTimeout = 18000;
const strikeFeedbackWindow = 1350;
const spawnPoints = [[-5, 14], [-2, 14], [2, 14], [5, 14], [-5, 17], [-2, 17], [2, 17], [5, 17]];
const joints = [
  'pelvis', 'torso', 'head', 'leftShoulderPivot', 'rightShoulderPivot', 'leftElbowPivot',
  'rightElbowPivot', 'leftHipPivot', 'rightHipPivot', 'leftKneePivot', 'rightKneePivot'
];
const styleGroups = {
  hair: ['hair_short', 'hair_spiky', 'hair_cap', 'hair_helmet'],
  top: ['top_kaos', 'top_jaket', 'top_batik', 'top_hoodie'],
  pants: ['pants_jeans', 'pants_cargo', 'pants_shorts', 'pants_training']
};
const colors = { shirtColor: '#f59e0b', pantsColor: '#1e293b', shoesColor: '#f8fafc', skinColor: '#c68642' };
const equipment = ['backpack', 'gloves', 'blaster', 'glasses', 'mask'];
const vehicleTypes = new Set(['coupe', 'sedan', 'suv', 'motorbike', 'bicycle', 'horse']);
const safeColor = /^#[a-f0-9]{6}$/i;
const hexByte = value => value.toString(16).padStart(2, '0');
const round = value => Math.round(value * 100) / 100;
const wrapAngle = value => Math.atan2(Math.sin(value), Math.cos(value));
const quantize = (value, scale) => hexByte(Math.max(0, Math.min(255, Math.round(value * scale) + 128)));
const unpack = value => Array.from(value.match(/../g), byte => parseInt(byte, 16));
const normalizeCode = value => String(value || '').trim().toUpperCase();
const nowFromServer = backend => Date.now() + backend.offset;
const playerError = message => Object.assign(new Error(message), { playerMessage: message });

function withTimeout(promise, ms = 10000) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(playerError('Firebase belum merespons. Periksa internet, lalu coba lagi.')), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

function isDenied(error) {
  return /permission.denied/i.test(error?.code || error?.message || '');
}

function errorText(error) {
  if (error?.playerMessage) return error.playerMessage;
  if (error?.code === 'auth/operation-not-allowed') return 'Aktifkan metode Anonymous di Firebase Authentication.';
  if (error?.code === 'auth/unauthorized-domain') return 'Tambahkan domain game ke Authorized domains di Firebase Authentication.';
  if (error?.code === 'auth/invalid-api-key' || error?.code === 'auth/configuration-not-found') return 'Periksa konfigurasi aplikasi Web di Firebase.';
  if (isDenied(error)) return 'Akses ruang ditolak. Periksa Rules di Firebase Realtime Database.';
  return 'Koneksi multiplayer gagal. Periksa internet dan pengaturan Firebase, lalu coba lagi.';
}

function disposeObject(object) {
  object.parent?.remove(object);
  const geometries = new Set(), materials = new Set();
  object.traverse(node => {
    if (node.geometry) geometries.add(node.geometry);
    for (const material of [].concat(node.material || [])) materials.add(material);
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
}

export function createFirebaseTransport(sdk, db, uid) {
  const { ref, get, set, remove, onValue, runTransaction, onDisconnect, serverTimestamp, goOnline, goOffline } = sdk;
  return {
    uid,
    offset: 0,
    timestamp: serverTimestamp,
    read: path => get(ref(db, path)).then(snapshot => snapshot.val()),
    write: (path, value) => set(ref(db, path), value),
    transaction: (path, update) => runTransaction(ref(db, path), update, { applyLocally: false }),
    remove: path => remove(ref(db, path)),
    watch: (path, emit, fail) => onValue(ref(db, path), snapshot => emit(snapshot.val()), fail),
    removeOnDisconnect: path => onDisconnect(ref(db, path)).remove(),
    open: () => goOnline(db),
    close: () => goOffline(db)
  };
}

async function connectFirebase() {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId || !firebaseConfig.databaseURL) {
    throw playerError('Multiplayer perlu diaktifkan melalui file firebase-config.js.');
  }
  if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    throw playerError('Buka game melalui alamat HTTPS untuk bermain multiplayer.');
  }
  if (!navigator.onLine) throw playerError('Sambungkan perangkat ke internet untuk masuk ke ruang.');
  const [core, authApi, dbApi] = await Promise.all([
    import(sdkBase + 'firebase-app.js'),
    import(sdkBase + 'firebase-auth.js'),
    import(sdkBase + 'firebase-database.js')
  ]);
  const appName = 'ngabrag-multiplayer';
  const firebase = core.getApps().find(app => app.name === appName) || core.initializeApp(firebaseConfig, appName);
  const auth = authApi.getAuth(firebase);
  await auth.authStateReady();
  const user = auth.currentUser || (await authApi.signInAnonymously(auth)).user;
  return createFirebaseTransport(dbApi, dbApi.getDatabase(firebase), user.uid);
}

function encodeStyle(appearance, equipped, robotForm = 0) {
  const options = Object.entries(styleGroups).map(([key, values]) => Math.max(0, values.indexOf(appearance[key]))).join('');
  const palette = Object.entries(colors).map(([key, fallback]) => {
    const color = safeColor.test(appearance[key]) ? appearance[key] : fallback;
    return color.slice(1).toLowerCase();
  }).join('');
  // Tiga bit terakhir sudah ada pada byte flag lama (nilai 32/64/128).
  // Format 29 karakter tetap sama sehingga aturan Firebase lama tidak berubah.
  const flags = equipment.reduce((bits, name, index) => bits | (equipped[name] ? 1 << index : 0), 0) |
    ((Math.max(0, Math.min(7, Math.floor(Number(robotForm) || 0)))) << 5);
  return options + palette + hexByte(flags);
}

function decodeStyle(style) {
  const appearance = {}, equipped = {};
  Object.entries(styleGroups).forEach(([key, values], index) => { appearance[key] = values[Number(style[index])]; });
  Object.keys(colors).forEach((key, index) => { appearance[key] = '#' + style.slice(3 + index * 6, 9 + index * 6); });
  const flags = parseInt(style.slice(-2), 16);
  equipment.forEach((name, index) => { equipped[name] = Boolean(flags & (1 << index)); });
  return { appearance, equipped, robotForm: flags >> 5 };
}

// Body shape is independent from clothes. The old protocol sent only the outfit,
// so a muscular (or heavier) hero appeared to have a normal body to other players.
// Two bytes represent muscle and fat; the final digit preserves the shirt-tear tier.
function encodeBody(extras) {
  const muscle = Math.max(0, Math.min(1, Number(extras?.m) || 0));
  const fat = Math.max(0, Math.min(1, Number(extras?.f) || 0));
  const tier = Math.max(0, Math.min(3, Math.floor(Number(extras?.tier) || 0)));
  return hexByte(Math.round(muscle * 255)) + hexByte(Math.round(fat * 255)) + tier;
}

function decodeBody(body) {
  if (typeof body !== 'string' || !/^[0-9a-f]{4}[0-3]$/.test(body)) {
    return { muscle: 0, fat: 0, tier: 0 };
  }
  return {
    muscle: parseInt(body.slice(0, 2), 16) / 255,
    fat: parseInt(body.slice(2, 4), 16) / 255,
    tier: Number(body[4])
  };
}

function encodePose(rig, idle) {
  let pose = quantize(idle ? 0 : rig.root.rotation.x, 27) + quantize(idle ? 0 : rig.root.rotation.z, 27) +
    quantize((idle ? 0.975 : rig.pelvis.position.y) - 0.975, 72);
  for (const name of joints) {
    const { x, y, z } = rig[name].rotation;
    pose += quantize(idle ? 0 : x, 27) + quantize(idle ? 0 : y, 27) + quantize(idle ? 0 : z, 27);
  }
  return pose;
}

function addNameTag(THREE, name, hp = 100) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 78;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 29px sans-serif';
  const width = Math.min(376, ctx.measureText(name).width + 42);
  ctx.fillStyle = '#08232e';
  ctx.fillRect((384 - width) / 2, 11, width, 56);
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 3;
  ctx.strokeRect((384 - width) / 2, 11, width, 56);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ecfeff';
  ctx.fillText(name, 192, 40, 350);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(32, 70, 320, 5);
  ctx.fillStyle = hp > 55 ? '#34d399' : hp > 25 ? '#fbbf24' : '#f87171';
  ctx.fillRect(32, 70, Math.max(0, Math.min(320, hp / 100 * 320)), 5);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(3.15, 0.64, 1);
  return sprite;
}

export class NgabragMultiplayer {
  constructor(app, { THREE, state, factory, startGame, loadBackend = connectFirebase }) {
    Object.assign(this, { app, THREE, state, factory, startGame, loadBackend });
    this.peers = new Map();
    this.claims = new Map();
    this.pendingClaims = new Set();
    this.pendingReleases = new Map();
    this.attackSeq = 0;
    this.effectSeq = 1;
    this.worldApplying = false;
    this.lastPvpHitAt = -Infinity;
    this.dialog = document.getElementById('mp-dialog');
    this.codeInput = document.getElementById('mp-code');
    this.form = document.getElementById('mp-form');
    this.activePanel = document.getElementById('mp-active');
    this.status = document.getElementById('mp-status');
    this.fleetStatus = document.getElementById('mp-fleet-status');
    this.fleet = new FleetSync(this);
    this.badge = document.getElementById('mp-badge');
    this.link = document.getElementById('mp-link');
    this.chat = new NgabragRoomChat(this);
    this.alliance = new Alliance(this);
    this.codeInput.value = normalizeCode(new URL(location.href).searchParams.get('room'));
    this.form.addEventListener('submit', event => { event.preventDefault(); void this.enter(false); });
    document.getElementById('mp-create').addEventListener('click', () => { void this.enter(true); });
    document.getElementById('mp-leave').addEventListener('click', () => { void this.leave('Keluar dari ruang. Mode solo aktif.'); });
    document.getElementById('mp-copy').addEventListener('click', () => { void this.copyLink(); });
    this.dialog.addEventListener('cancel', event => { if (this.busy) event.preventDefault(); });
    this.dialog.addEventListener('keydown', event => event.stopPropagation());
    window.addEventListener('pagehide', () => this.backend?.close());
    window.addEventListener('pageshow', event => { if (event.persisted && this.room) this.backend.open(); });
  }

  open() {
    this.app.input.resetMovement();
    this.chat.close();
    if (!this.dialog.open) this.dialog.showModal();
  }

  sharedHour() {
    if (!this.room?.ready) return null;
    return (16.5 + Math.max(0, nowFromServer(this.backend) - this.room.startedAt) / 60000) % 24;
  }

  setBusy(busy) {
    this.busy = busy;
    this.form.querySelectorAll('button, input').forEach(control => { control.disabled = busy; });
    document.getElementById('mp-close').disabled = busy;
    document.getElementById('mp-leave').disabled = busy;
  }

  async waitForConnection() {
    const backend = this.backend;
    let unsubscribe;
    try {
      await withTimeout(new Promise(resolve => {
        unsubscribe = backend.watch('.info/connected', value => { if (value === true) resolve(); });
      }));
    } finally {
      unsubscribe?.();
    }
  }

  async enter(create) {
    if (this.busy || this.room) return;
    if (this.state.inVehicle || this.state.vehicleTransition || this.app.life?.busy) {
      this.status.textContent = 'Selesaikan aktivitas atau turun dari kendaraan sebelum masuk multiplayer.';
      return;
    }
    const requested = normalizeCode(this.codeInput.value);
    if (!create && !roomCodePattern.test(requested)) {
      this.status.textContent = 'Masukkan 8 karakter kode ruang dari teman.';
      this.codeInput.focus();
      return;
    }
    this.setBusy(true);
    this.status.textContent = 'Menghubungkan ke Firebase…';
    try {
      this.backend ??= await withTimeout(this.loadBackend());
      const backend = this.backend;
      backend.open();
      this.clockUnsubscribe = backend.watch('.info/serverTimeOffset', offset => { backend.offset = Number(offset) || 0; });
      await this.waitForConnection();
      const code = create ? this.generateCode() : requested;
      const roomPath = namespace + '/' + code;
      if (create) await withTimeout(backend.write(roomPath + '/meta', { startedAt: backend.timestamp() }));
      const meta = await withTimeout(backend.read(roomPath + '/meta'));
      if (!Number.isFinite(meta?.startedAt)) throw playerError('Ruang tidak ditemukan. Periksa kode dari teman.');
      if (nowFromServer(backend) - meta.startedAt >= roomLifetime) throw playerError('Ruang ini sudah berakhir. Buat ruang baru.');
      const token = Array.from(crypto.getRandomValues(new Uint8Array(12)), hexByte).join('');
      const room = this.room = {
        code, token, roomPath, startedAt: meta.startedAt, connected: true, connectionVersion: 0,
        soloHour: this.state.clock, soloWorld: captureRoomWorld(this.app),
        soloWeatherMode: this.app.weather.mode, pvpEnabled: false, worldEnabled: false, effectsEnabled: false
      };
      this.attackSeq = 0;
      this.claims.clear();
      this.pendingClaims.clear();
      this.pendingReleases.clear();
      this.strike = null;
      this.effectSeq = 1;
      this.effect = null;
      const spawn = await this.claimSeat(room, true);
      room.ready = true;
      room.lastSent = 0;
      this.app.weather.mode = 'auto';
      this.app.weather.timer = 70;
      this.chat.attach(room);
      if (!this.state.started) this.startGame();
      if (spawn && !this.app.recovery.active) this.placeHero(spawn);

      // One lightweight listener per occupied seat: an update from one player no
      // longer downloads every player's pose and position on each frame.
      const seatListeners = spawnPoints.map((_, seat) => backend.watch(
        roomPath + '/slots/' + seat,
        users => this.readSeat(room, seat, users),
        error => { if (this.room === room) void this.leave(errorText(error)); }
      ));
      room.unsubSlots = () => seatListeners.forEach(unsubscribe => unsubscribe?.());
      room.unsubConnection = backend.watch('.info/connected', value => this.connectionChanged(room, value === true));
      this.form.hidden = true;
      this.activePanel.hidden = false;
      document.getElementById('mp-room-code').textContent = code;
      const invite = new URL(location.href);
      invite.search = '';
      invite.hash = '';
      invite.searchParams.set('room', code);
      this.link.value = invite.href;
      this.status.textContent = 'Ruang siap. Mengaktifkan pertarungan antarpemain…';
      this.updateBadge();
      await this.enablePvp(room);
      await this.enableSharedWorld(room);
      await this.fleet?.attach(room);
      if (this.room === room && room.connected) this.alliance?.attach(room);
    } catch (error) {
      await this.leave(errorText(error), false);
    } finally {
      this.setBusy(false);
    }
  }

  generateCode() {
    return Array.from(crypto.getRandomValues(new Uint8Array(8)), n => roomAlphabet[n & 31]).join('');
  }

  canSpawn() {
    return !this.app.recovery.active && !this.state.hospitalPending && !this.app.forest.active &&
      !this.app.power.flying && !this.app.life.busy && !this.state.inVehicle &&
      !this.state.vehicleTransition && !this.state.roomTransition;
  }

  placeHero(spawn) {
    const hero = this.app.hero;
    hero.pos.set(spawn.x, spawn.y, spawn.z);
    hero.yaw = spawn.yaw;
    hero.rig.root.rotation.set(0, hero.yaw, 0);
    hero.rig.root.position.copy(hero.pos);
    hero.velY = 0;
    hero.isGrounded = true;
    hero.jumpCount = 0;
    this.state.currentBuilding = this.app.world.getBuildingAt(spawn.x, spawn.z);
    this.app.camCtrl.currentLookAt.copy(hero.pos).add(new this.THREE.Vector3(0, 1.45, 0));
  }

  async claimSeat(room, initial, version = room.connectionVersion) {
    const backend = this.backend;
    const base = room.roomPath + '/slots';
    const checkConnection = () => {
      if (this.room !== room || room.connectionVersion !== version) throw playerError('Koneksi ruang berubah.');
    };
    for (let attempt = 0; attempt < maxPlayers; attempt++) {
      const seats = await withTimeout(backend.read(base));
      checkConnection();
      const existing = spawnPoints.findIndex((_, i) => seats?.[i]?.[backend.uid]?.[room.token]);
      const seat = existing >= 0 ? existing : spawnPoints.findIndex((_, i) => !seats?.[i]);
      if (seat < 0) throw playerError('Ruang penuh. Maksimal 8 pemain.');
      const mine = base + '/' + seat + '/' + backend.uid + '/' + room.token;
      room.mine = mine;
      const [x, z] = spawnPoints[seat];
      const spawn = initial && this.canSpawn() ? { x, y: this.app.world.getGroundHeight(x, z), z, yaw: Math.PI } : null;
      try {
        await withTimeout(backend.removeOnDisconnect(mine));
        checkConnection();
        await withTimeout(backend.write(mine, {
          claimedAt: backend.timestamp(), state: { ...this.snapshot(spawn), seen: backend.timestamp() }
        }));
        room.seat = seat;
        return spawn;
      } catch (error) {
        if (!isDenied(error) || seats?.[seat]?.[backend.uid]?.[room.token]) throw error;
      }
    }
    throw playerError('Pemain lain sedang mengisi ruang. Coba gabung lagi.');
  }

  async enablePvp(room) {
    if (this.room !== room || !room.connected || !room.mine) return;
    const version = room.connectionVersion;
    try {
      // Cek BOTH hp dan strike; aturan lama kadang mengizinkan HP tetapi
      // menolak pukulan, sehingga sesi terputus tepat saat pemain berkelahi.
      // Proba ditempatkan jauh di luar arena agar tidak melukai pemain.
      const safeProbe = { seq: 1, combo: 1, mode: 'punch', x: 1024, y: 100, z: 1024, yaw: 0 };
      await withTimeout(this.backend.write(room.mine + '/state', {
        ...this.snapshot(), hp: Math.round(this.state.health), strike: safeProbe, seen: this.backend.timestamp()
      }), 5000);
      if (this.room !== room || !room.connected || room.connectionVersion !== version) return;
      // Sequence 1 khusus proba. Serangan sungguhan mulai dari 2 agar
      // pengamat tidak salah menandai pukulan pertama sebagai duplikat.
      this.attackSeq = Math.max(this.attackSeq, 1);
      room.pvpEnabled = true;
      room.signature = '';
      this.status.textContent = 'Multiplayer aktif: posisi real-time & pukulan antar-Hero siap.';
      this.updateBadge();
    } catch (error) {
      if (this.room !== room || room.connectionVersion !== version) return;
      room.pvpEnabled = false;
      this.status.textContent = isDenied(error)
        ? 'Posisi online aktif. Agar Hero bisa saling pukul, perbarui Rules Firebase dari paket ini.'
        : 'Posisi online aktif. PvP belum siap, coba masuk ulang saat koneksi stabil.';
      this.updateBadge();
    }
  }

  async enableSharedWorld(room) {
    if (this.room !== room || !room.connected || !room.mine) return;
    const version = room.connectionVersion;
    const currentRoom = () => this.room === room && room.connected && room.connectionVersion === version;
    const path = room.roomPath + '/shared/world';
    room.worldEnabled = false;
    room.effectsEnabled = false;
    room.unsubWorld?.();
    try {
      const result = await withTimeout(this.backend.transaction(path, current => current || captureRoomWorld(this.app)), 7000);
      if (!currentRoom()) return;
      room.worldEnabled = true;
      room.worldEverEnabled = true;
      this.receiveWorld(room, result.snapshot?.val?.());
      room.unsubWorld = this.backend.watch(path, data => this.receiveWorld(room, data), () => {
        if (!currentRoom()) return;
        room.worldEnabled = false;
        room.weatherReady = false;
        this.status.textContent = 'Cuaca memakai jadwal room. Sinkronisasi objek kota belum tersedia.';
      });
      this.status.textContent = 'Ruang tersinkron. Cuaca dan kondisi kota mengikuti room.';
    } catch (error) {
      if (!currentRoom()) return;
      room.worldEnabled = false;
      room.weatherReady = false;
      this.status.textContent = 'Cuaca memakai jadwal room. Sinkronisasi objek kota perlu koneksi dan Rules Firebase.';
    }
    if (!currentRoom()) return;
    // Efek jurus punya dukungan Rules sendiri. Cuaca tetap sinkron bila proba efek ditolak.
    try {
      const ready = createRoomEffect('ready', 'none', this.app.hero.pos, 1);
      await withTimeout(this.backend.write(room.mine + '/state', {
        ...this.snapshot(), element: this.state.jurus?.element || 'listrik',
        surge: Boolean(this.app.power?.surge > 0), effect: ready, seen: this.backend.timestamp()
      }), 5000);
      if (!currentRoom()) return;
      room.effectsEnabled = true;
      room.signature = '';
    } catch (error) { /* Posisi, cuaca, dan chat tetap berjalan. */ }
  }

  receiveWorld(room, data) {
    if (this.room !== room || !room.connected || !room.worldEnabled || data?.version !== 1) return;
    this.worldApplying = true;
    try {
      const changed = applyRoomWorld(this.app, this.state, data, { immediateWeather: !room.weatherReady });
      if (changed) room.weatherReady = true;
    } finally { this.worldApplying = false; }
  }

  fallbackWeather() {
    const room = this.room;
    if (!room?.ready || !room.connected || room.worldEnabled || room.weatherReady) return null;
    return weatherForRoom(room.startedAt, nowFromServer(this.backend));
  }

  // All multiplayer clients compete for the same Firebase key. A losing
  // transaction never starts the animation (or charges for a gym ticket).
  async reserveResource(resource) {
    const room = this.room;
    if (!room?.ready) return true; // Single-player keeps the old behavior.
    if (!room.connected || room.syncing || this.pendingClaims.has(resource)) return false;
    if (this.claims.has(resource)) return true;
    this.pendingClaims.add(resource);
    const version = room.connectionVersion;
    const clock = () => nowFromServer(this.backend);
    try {
      if (this.pendingReleases.has(resource)) await this.pendingReleases.get(resource);
      const path = leasePath(room.roomPath, resource);
      const granted = await withTimeout(claimLease(this.backend, path, room.token, clock), 6500);
      if (this.room !== room || !room.connected || room.syncing || room.connectionVersion !== version) {
        if (granted && this.room !== room) void releaseLease(this.backend, path, room.token).catch(() => {});
        return false;
      }
      if (granted) this.claims.set(resource, { path, room, next: nowFromServer(this.backend) + leaseRefresh });
      return granted;
    } catch (error) {
      if (this.room === room) this.status.textContent = isDenied(error)
        ? 'Hak pakai alat/kendaraan perlu Rules Firebase terbaru.'
        : 'Belum bisa memesan alat/kendaraan. Periksa koneksi internet.';
      return false;
    } finally {
      this.pendingClaims.delete(resource);
    }
  }

  async reserveVehicle(vehicle) {
    const room = this.room;
    if (!room?.ready) return 'driver';
    if (!vehicle?.sharedId) return null;
    const prefix = `vehicle_${vehicle.sharedId}_`;
    if (await this.reserveResource(prefix + 'driver')) {
      if (this.fleet && !await this.fleet.beforeBoard(vehicle,room)) { this.releaseResource(prefix+'driver'); return null; }
      return 'driver';
    }
    // Two-wheelers, bicycles and horses have only one seat.
    if (vehicle.type === 'motorbike' || vehicle.type === 'bicycle' || vehicle.type === 'horse') return null;
    // Passengers need an actual driver, not an empty driver's seat.
    const driver = [...this.peers.values()].some(peer => peer.data.vehicle?.id === vehicle.sharedId &&
      peer.data.vehicle.seat === 'driver' && nowFromServer(this.backend) - peer.data.seen < 3000);
    if (!driver) return null;
    return await this.reserveResource(prefix + 'passenger') ? 'passenger' : null;
  }

  releaseResource(resource, beforeRelease = null) {
    const item = this.claims.get(resource);
    if (!item) return;
    this.claims.delete(resource);
    // The transaction checks the connection token, so an old release cannot
    // clear another player's newly acquired lease.
    if (item.room.connected) {
      const done = Promise.allSettled([item.refreshPromise, beforeRelease])
        .then(() => releaseLease(this.backend, item.path, item.room.token)).catch(() => {})
        .finally(() => { if (this.pendingReleases.get(resource) === done) this.pendingReleases.delete(resource); });
      this.pendingReleases.set(resource, done);
    }
  }

  releaseVehicle(vehicle, seat = 'driver') {
    if (vehicle?.sharedId) this.releaseResource(`vehicle_${vehicle.sharedId}_${seat}`, seat==='driver'?this.fleet?.finish(vehicle):null);
  }

  remoteVehicle(vehicle) {
    if (!this.room?.ready || !vehicle?.sharedId) return null;
    const now = nowFromServer(this.backend);
    for (const peer of this.peers.values()) {
      const v = peer.data.vehicle;
      if (v?.id === vehicle.sharedId && v.seat === 'driver' && now - peer.data.seen < 2500) {
        const parked=this.fleet?.records.get(vehicle.sharedId);
        if(parked?.parked&&parked.owner===peer.uid&&parked.token===peer.token&&peer.data.seen<=parked.seen)continue;
        return { ...v, yaw: peer.data.yaw };
      }
    }
    return null;
  }

  ensureSharedVehicle(info, yaw) {
    const manager = this.app.vehicles;
    if (!manager || !info?.id?.startsWith('p') || !vehicleTypes.has(info.type) ||
      manager.list.some(vehicle => vehicle.sharedId === info.id) ||
      manager.list.filter(vehicle => vehicle.replica).length >= 8) return;
    // A purchased car is not in other players' local garage. Create one
    // lightweight interactable replica so they can genuinely take its right
    // passenger seat, not only see a non-interactive decorative car.
    manager.addVehicle({ sharedId: info.id, replica: true, noTune: true,
      name: 'Kendaraan Pemain', type: info.type, color: info.color,
      x: info.x, z: info.z, yaw, maxSpeed: 24, accel: 16, turnRate: 2.3 });
  }

  clearSharedVehicles() {
    const manager = this.app.vehicles;
    if (!manager) return;
    for (let i = manager.list.length - 1; i >= 0; i--) {
      const vehicle = manager.list[i];
      if (!vehicle.replica || this.state.activeVehicle === vehicle ||
        this.state.vehicleTransition?.vehicle === vehicle) continue;
      disposeObject(vehicle.mesh);
      manager.list.splice(i, 1);
    }
  }

  lostResource(resource) {
    const act = this.app.life?.heroAct;
    if (act?.resource === resource) {
      this.app.life.endHeroActivity();
      this.status.textContent = 'Alat latihan sudah ditempati pemain lain.';
      this.app.showMultiplayerNotice?.(this.status.textContent);
    }
    const boarding = this.state.vehicleTransition?.entering && this.state.vehicleTransition;
    const vehicle = this.state.activeVehicle || boarding?.vehicle;
    const role = boarding?.seatRole || this.state.vehicleRole || 'driver';
    if (vehicle && resource === `vehicle_${vehicle.sharedId}_${role}`) {
      if (boarding) {
        this.state.vehicleTransition = null;
        if (vehicle.doorPivot) vehicle.doorPivot.rotation.y = 0;
        this.app.hero.pos.copy(boarding.startPos);
        this.app.hero.rig.root.position.copy(boarding.startPos);
      }
      if (this.state.inVehicle) this.app.hero.startVehicleTransition(vehicle, false);
      this.status.textContent = 'Kursi sudah ditempati pemain lain.';
      this.app.showMultiplayerNotice?.(this.status.textContent);
    }
  }

  maintainClaims() {
    const room = this.room;
    if (!room?.connected || room.syncing) return;
    const version = room.connectionVersion;
    const clock = () => nowFromServer(this.backend);
    const now = clock();
    for (const [key, item] of this.claims) {
      if (item.room !== room || item.refreshing || now < item.next) continue;
      item.refreshing = true;
      item.next = now + leaseRefresh;
      const isCurrent = () => this.room === room && room.connected && room.connectionVersion === version && this.claims.get(key) === item;
      item.refreshPromise = withTimeout(refreshLease(this.backend, item.path, room.token, clock), 6500).then(async ok => {
        if (ok || !isCurrent()) return;
        // Confirm a live competing owner. Missing/expired data only asks us to retry.
        const actual = await withTimeout(this.backend.read(item.path), 4000);
        if (!isCurrent()) return;
        if (actual?.until > clock() && !ownedBy(actual, this.backend.uid, room.token)) {
          this.claims.delete(key);
          this.lostResource(key);
        } else item.next = clock() + 900;
      }).catch(() => {
        if (isCurrent()) item.next = clock() + 1200;
      }).finally(() => { item.refreshing = false; });
    }
  }

  publishWorldChange(change) {
    const room = this.room;
    if (!room?.ready || !room.connected || room.syncing || !room.worldEnabled || this.worldApplying ||
        (change.kind === 'weather' && !this.isWorldHost())) return false;
    const path = room.roomPath + '/shared/world';
    // Transactions retry against the latest server state and merge independent
    // edits (e.g. player A destroys a road, player B damages a building).
    void this.backend.transaction(path, current => mergeWorldChange(current, change))
      .catch(error => {
        if (this.room === room) {
          this.status.textContent = 'Perubahan kota belum tersimpan bersama. Periksa koneksi dan Rules Firebase.';
        }
      });
    return true;
  }

  isWorldHost() {
    const room = this.room;
    if (!room?.ready || !room.connected || room.syncing || !room.worldEnabled) return false;
    const now = nowFromServer(this.backend);
    return ![...this.peers.values()].some(peer => Number.isInteger(peer.seat) && peer.seat < room.seat &&
      now - peer.data.seen < presenceTimeout);
  }

  recordEffect(kind, mode, pos) {
    const room = this.room;
    if (!room?.ready || !room.connected || !room.effectsEnabled || this.effectApplying) return false;
    this.effectSeq = (this.effectSeq % 2147483640) + 1;
    const effect = createRoomEffect(kind, mode, pos, this.effectSeq);
    if (!effect) return false;
    this.effect = effect;
    room.nextSend = 0;
    return true;
  }

  receiveEffect(effect) {
    if (!this.room?.effectsEnabled || effect?.kind === 'ready') return;
    this.effectApplying = true;
    try { playRoomEffect(this.app, this.THREE, effect); }
    finally { this.effectApplying = false; }
  }

  async connectionChanged(room, connected) {
    if (this.room !== room || room.connected === connected) return;
    room.connected = connected;
    const version = ++room.connectionVersion;
    room.driverMissingAt = 0;
    room.syncing = true;
    if (!connected) {
      clearTimeout(room.reconnectTimer);
      this.clearPeers();
      this.fleet?.disconnect();
      this.alliance?.detach();
      this.status.textContent = 'Koneksi terputus. Mencoba menyambung kembali…';
      this.updateBadge();
      return;
    }
    await this.resumeRoom(room, version);
  }

  async resumeRoom(room, version) {
    const currentRoom = () => this.room === room && room.connected && room.connectionVersion === version;
    try {
      room.effectsEnabled = false;
      await this.claimSeat(room, false, version);
      if (!currentRoom()) return;
      room.syncing = false;
      room.driverMissingAt = 0;
      room.signature = '';
      for (const claim of this.claims.values()) if (claim.room === room) claim.next = 0;
      this.maintainClaims();
      this.status.textContent = 'Tersambung kembali ke ruang.';
      this.updateBadge();
      await this.enablePvp(room);
      await this.enableSharedWorld(room);
      await this.fleet?.attach(room);
      if (this.room === room && room.connected) this.alliance?.attach(room);
    } catch (error) {
      if (!currentRoom()) return;
      this.status.textContent = isDenied(error) ? errorText(error) : 'Menunggu koneksi untuk memulihkan ruang…';
      room.reconnectTimer = setTimeout(() => { if (currentRoom()) void this.resumeRoom(room, version); }, 2600);
    }
  }

  verifyPassengerDriver(room, vehicle) {
    if (room.checkingDriver || !vehicle.sharedId) return;
    room.checkingDriver = true;
    const version = room.connectionVersion;
    const path = leasePath(room.roomPath, `vehicle_${vehicle.sharedId}_driver`);
    void withTimeout(this.backend.read(path), 4000).then(lease => {
      if (this.room !== room || !room.connected || room.syncing || room.connectionVersion !== version ||
          this.state.activeVehicle !== vehicle || this.state.vehicleRole !== 'passenger' || this.state.vehicleTransition ||
          this.remoteVehicle(vehicle) || lease?.until > nowFromServer(this.backend)) return;
      this.app.hero.startVehicleTransition(vehicle, false);
      this.status.textContent = 'Pengemudi sudah keluar. Penumpang turun dari mobil.';
      this.app.showMultiplayerNotice?.(this.status.textContent);
    }).catch(() => {}).finally(() => { room.checkingDriver = false; });
  }

  async leave(message, manageControls = true) {
    if (manageControls) this.setBusy(true);
    const room = this.room;
    // Flush the current driver state before removing its lease.
    if(room)room.fleetLeaving=true;
    const finalFleet = room?.connected && this.state.vehicleRole!=='passenger' ? this.fleet?.finish(this.state.activeVehicle) : null;
    if(finalFleet) await finalFleet;
    if(room&&this.fleet?.supports(this.state.activeVehicle||this.state.vehicleTransition?.vehicle)) this.app.vehicles.leaveRoomFleetRide?.();
    this.room = null;
    clearTimeout(room?.reconnectTimer);
    this.chat?.detach();
    this.alliance?.detach();
    const claims = [...this.claims.values()];
    this.claims.clear();
    const pendingReleases = [...this.pendingReleases.values()];
    this.pendingReleases.clear();
    this.strike = null;
    this.effect = null;
    room?.unsubSlots?.();
    room?.unsubWorld?.();
    room?.unsubConnection?.();
    this.clockUnsubscribe?.();
    this.clearPeers();
    try {
      if (room?.connected) await Promise.allSettled([
        ...pendingReleases,
        ...claims.map(item => withTimeout(Promise.resolve(item.refreshPromise).catch(() => {})
          .then(() => releaseLease(this.backend, item.path, item.room.token)), 1500))
      ]);
      if (room?.mine && room.connected) await withTimeout(this.backend.remove(room.mine), 1800);
    } catch (error) {
      // onDisconnect remains registered on this unique connection path.
    } finally {
      this.backend?.close();
      if (room?.soloWorld && this.app.weather) {
        this.worldApplying = true;
        try {
          if (room.worldEverEnabled) applyRoomWorld(this.app, this.state, room.soloWorld, { immediateWeather: true });
          else this.app.weather.setState(room.soloWorld.weather, { fromRoom: true, immediate: true });
        }
        finally { this.worldApplying = false; }
        this.app.weather.mode = room.soloWeatherMode;
        this.app.weather.timer = 70;
        this.app.progress?.save();
      }
      if (room?.ready) this.app.clock.setHour(room.soloHour);
      this.fleet?.detach(room);
      this.clearSharedVehicles();
      this.form.hidden = false;
      this.activePanel.hidden = true;
      this.status.textContent = message;
      this.updateBadge();
      if (manageControls) this.setBusy(false);
    }
  }

  snapshot(spawn = null) {
    const { hero, forest } = this.app;
    const rig = hero.rig;
    const { x, y, z } = spawn || hero.pos || rig.root.position;
    const rawName = this.state.started ? this.state.heroName : document.getElementById('start-hero-name').value || this.state.heroName;
    const name = String(rawName).trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 18) || 'Hero';
    const data = {
      name, x: round(x), y: round(y), z: round(z),
      yaw: round(wrapAngle(spawn?.yaw ?? hero.yaw ?? rig.root.rotation.y)),
      area: forest.active ? 'forest' : 'city',
      style: encodeStyle(this.state.appearance, this.state.equipped, this.state.robotForm),
      body: encodeBody(this.app.extras),
      pose: encodePose(rig, Boolean(spawn))
    };
    if (this.room?.pvpEnabled && !spawn) {
      data.hp = Math.max(0, Math.min(100, Math.round(this.state.health)));
      if (this.strike) data.strike = this.strike;
    }
    if (this.room?.effectsEnabled && !spawn) {
      data.element = this.state.jurus?.element || 'listrik';
      data.surge = Boolean(this.app.power?.surge > 0);
      if (this.effect) data.effect = this.effect;
    }
    const vehicle = !spawn && this.state.inVehicle ? this.state.activeVehicle : null;
    if (vehicle && vehicleTypes.has(vehicle.type)) {
      data.vehicle = { type: vehicle.type, color: vehicle.color,
        x: round(vehicle.mesh.position.x), y: round(vehicle.mesh.position.y), z: round(vehicle.mesh.position.z),
        roll: round(wrapAngle(vehicle.mesh.rotation.z)),
        ...(vehicle.sharedId ? { id: vehicle.sharedId, seat: this.state.vehicleRole || 'driver' } : {}) };
    }
    return data;
  }

  recordStrike(hero, combo = 1, mode = 'punch') {
    const room = this.room;
    if (!room?.ready || !room.connected || !room.pvpEnabled || room.syncing ||
      !this.state.started || this.state.paused || this.state.inVehicle ||
      this.app.learningArena?.active || this.app.recovery?.active) return false;
    this.attackSeq = (this.attackSeq % 2147483640) + 1;
    const strike = createStrike(hero, combo, mode, this.attackSeq);
    if (!strike) return false;
    this.strike = strike;
    room.nextSend = 0; // Prioritize the next available network tick after impact.
    const area = this.app.forest.active ? 'forest' : 'city';
    const now = performance.now();
    for (const peer of this.peers.values()) {
      if (this.alliance?.teammate(peer.uid) || peer.data?.area !== area || peer.data.vehicle || !Number.isFinite(peer.data.hp) || peer.data.hp <= 0) continue;
      const rendered = peer.rig?.root.position;
      if (!strikeHitsHero(strike, strike, peer.data) && (!rendered || !strikeHitsHero(strike, strike, rendered))) continue;
      peer.pendingImpact = { until: now + strikeFeedbackWindow, strike };
    }
    return true;
  }

  // Keep this wrapper for older extensions. Production subscribes to each seat
  // independently so a move by Player A doesn't reload Player B's large pose.
  readPeers(room, slots) {
    for (let seat = 0; seat < maxPlayers; seat++) this.readSeat(room, seat, slots?.[seat], false);
    this.updateBadge();
  }

  readSeat(room, seat, users, refreshBadge = true) {
    if (this.room !== room || !room.connected) return;
    const seen = new Set();
    for (const [uid, sessions] of Object.entries(users || {})) {
      for (const [id, record] of Object.entries(sessions || {})) {
        if (uid === this.backend.uid && id === room.token) continue;
        const data = record?.state;
        if (!data || !Number.isFinite(data.seen) ||
          nowFromServer(this.backend) - data.seen > presenceTimeout ||
          ![data.x, data.y, data.z, data.yaw].every(Number.isFinite)) continue;
        const key = uid + '/' + id;
        seen.add(key);
        const peer = this.peers.get(key);
        if (peer) {
          if (data.seen < peer.data.seen) continue;
          const velocity = estimatePeerVelocity(peer.data, data);
          if (velocity) peer.velocity = velocity;
          else if (data.seen !== peer.data.seen) peer.velocity = null;
          this.confirmPeerImpact(peer, data);
          peer.data = data;
          peer.seat = seat;
          const seq = data.strike?.seq;
          if (Number.isInteger(seq) && seq > 0 && seq !== peer.lastStrikeSeq) {
            const newer = seq > (peer.lastStrikeSeq || 0);
            peer.lastStrikeSeq = seq;
            if (newer) this.receiveStrike(peer, data.strike);
          }
          const effectSeq = data.effect?.seq;
          if (Number.isInteger(effectSeq) && effectSeq > 0 && effectSeq !== peer.lastEffectSeq) {
            const newer = effectSeq > (peer.lastEffectSeq || 0);
            peer.lastEffectSeq = effectSeq;
            if (newer) this.receiveEffect(data.effect);
          }
        } else {
          // Never apply a strike recorded before we joined or saw this peer.
          this.peers.set(key, { uid, token:id, data, seat, velocity: null,
            lastStrikeSeq: data.strike?.seq || 0, lastEffectSeq: data.effect?.seq || 0 });
        }
      }
    }
    for (const [key, peer] of this.peers) {
      if (peer.seat === seat && !seen.has(key)) this.removePeer(key, peer);
    }
    if (refreshBadge) this.updateBadge();
  }

  confirmPeerImpact(peer, data) {
    const previous = peer.data;
    const pending = peer.pendingImpact;
    if (!pending) return;
    if (pending.until < performance.now()) {
      peer.pendingImpact = null;
      return;
    }
    if (!Number.isFinite(previous.hp) || !Number.isFinite(data.hp) || data.hp >= previous.hp) return;
    peer.pendingImpact = null;
    const hero = this.app.hero;
    const area = this.app.forest.active ? 'forest' : 'city';
    if (this.state.paused || this.app.manualPause || this.app.recovery?.active || data.area !== area ||
        hero.pos.distanceToSquared(data) > 64) return;
    const rendered = peer.rig?.root.position;
    const target = rendered && rendered.distanceToSquared(data) < 9 ? rendered : data;
    const hit = new this.THREE.Vector3(target.x, target.y + 1.32, target.z);
    const { strike } = pending;
    const direction = new this.THREE.Vector3(Math.sin(strike.yaw), 0, Math.cos(strike.yaw));
    const heavy = strike.mode === 'skill' || strike.combo >= 3;
    this.app.fx?.impactBurst(hit, direction, heavy ? 1.45 : 1.1);
    this.app.fx?.floatText(hit.clone().setY(hit.y + 0.82), `−${previous.hp - data.hp} HP`, '#fda4af', 1);
    this.playPvpImpactAudio(heavy, strike.combo === 4, false, true);
  }

  receiveStrike(peer, strike) {
    if (this.alliance?.teammate(peer.uid)) return;
    const room = this.room;
    if (!room?.ready || !room.connected || !room.pvpEnabled || room.syncing ||
      !this.state.started || this.state.paused || this.app.manualPause || this.state.inVehicle ||
      this.state.vehicleTransition || this.state.roomTransition ||
      this.state.health <= 0 || this.app.learningArena?.active || this.app.recovery?.active) return;
    if (peer.data.area !== (this.app.forest.active ? 'forest' : 'city') || peer.data.vehicle || peer.data.hp <= 0 ||
      nowFromServer(this.backend) - peer.data.seen > 2500) return;
    if (!strikeHitsHero(strike, peer.data, this.app.hero.pos)) return;
    const now = performance.now();
    if (now - this.lastPvpHitAt < 190) return;
    this.lastPvpHitAt = now;
    const hero = this.app.hero;
    const hit = hero.pos.clone();
    hit.y += 1.3;
    if (hero.rollTimer > 0) {
      this.app.fx?.floatText(hit, 'DIHINDARI!', '#67e8f9', 0.85);
      return;
    }
    const direction = new this.THREE.Vector3(Math.sin(strike.yaw), 0, Math.cos(strike.yaw));
    const defense = hero.consumeGuard?.(direction, 0.35) || { guarded: hero.guardTimer > 0, factor: hero.guardTimer > 0 ? 0.35 : 1 };
    const guarded = defense.guarded;
    const heavy = strike.mode === 'skill' || strike.combo >= 3;
    const baseDamage = strike.mode === 'skill' ? 15 : 6 + strike.combo * 2;
    const before = this.state.health;
    this.state.health = Math.max(0, before - Math.max(1, Math.round(baseDamage * defense.factor)));
    const hpLost = Math.ceil(before - this.state.health);
    this.app.playerHints?.notePvpHit(guarded, now);
    room.nextSend = 0;
    // Play the visual response even when device audio is unavailable.
    hero.reactToPvp?.(direction, guarded, heavy);
    const { fx, camCtrl } = this.app;
    fx?.impactBurst(hit, direction, guarded ? 0.55 : heavy ? 1.55 : 1.13);
    fx?.floatText(hit.clone().setY(hit.y + 0.64), guarded ? `TANGKIS · −${hpLost} HP` : `−${hpLost} HP`,
      guarded ? '#7dd3fc' : '#fb7185', 1.06);
    fx?.screenFlash?.(guarded ? '87,198,254' : '239,55,81', guarded ? 0.38 : heavy ? 0.73 : 0.59, heavy ? 355 : 290);
    fx?.pulsePvpHealth?.(guarded);
    hero.pos.addScaledVector(direction, Math.min(0.35, 0.12 + strike.combo * 0.045));
    hero.world?.resolveCircleCollision(hero.pos, 0.58, true);
    hero.rig?.root?.position.copy(hero.pos);
    camCtrl?.addShake(heavy ? 0.24 : 0.16, guarded ? 0.14 : heavy ? 0.42 : 0.28);
    if (!guarded) camCtrl?.kickFov?.(heavy ? 2.8 : 1.45);
    this.playPvpImpactAudio(heavy, strike.combo === 4, guarded);
    this.app.updateHUD();
    this.app.recovery?.checkDamage();
  }

  playPvpImpactAudio(heavy, finisher, guarded, remote = false) {
    const { sound } = this.app;
    try {
      if (guarded) {
        sound?.playBlock();
        sound?.playHeroHurt({ pvp: true, guarded: true });
      } else {
        sound?.playHitImpact(heavy, finisher);
        sound?.playHeroHurt({ pvp: true, heavy, remote });
      }
    } catch (error) { /* Audio can be suspended while a device switches apps. */ }
  }

  updateBadge() {
    const room = this.room;
    this.badge.hidden = !room?.ready;
    this.chat?.refresh();
    if (!room?.ready) return;
    const count = this.peers.size + 1;
    const counter = document.getElementById('mp-count');
    const countText = count + ' / ' + maxPlayers + ' pemain';
    if (counter.textContent !== countText) counter.textContent = countText;
    const badgeText = room.connected && !room.syncing
      ? count + '/' + maxPlayers + (room.pvpEnabled ? ' PvP' : ' Online') : 'Menyambung…';
    if (this.badge.textContent !== badgeText) this.badge.textContent = badgeText;
  }

  async copyLink() {
    try {
      await navigator.clipboard.writeText(this.link.value);
      this.status.textContent = 'Tautan ruang disalin.';
    } catch (error) {
      this.link.focus();
      this.link.select();
      this.status.textContent = 'Salin tautan yang dipilih dan kirim ke teman.';
    }
  }

  update(dt, now) {
    const room = this.room;
    if (!room?.ready || room.fleetLeaving) return;
    const serverNow = nowFromServer(this.backend);
    if (serverNow - room.startedAt >= roomLifetime) {
      void this.leave('Waktu ruang habis. Buat ruang baru untuk melanjutkan online.');
      return;
    }
    this.alliance?.update(now);
    if (!room.connected || room.syncing) return;
    this.maintainClaims();
    this.fleet?.update(now);
    if (this.state.inVehicle && this.state.vehicleRole === 'passenger' && this.state.activeVehicle) {
      if (this.remoteVehicle(this.state.activeVehicle)) room.driverMissingAt = 0;
      else {
        room.driverMissingAt ||= serverNow;
        if (serverNow - room.driverMissingAt > 12000 && !this.state.vehicleTransition) {
          room.driverMissingAt = serverNow - 8000;
          this.verifyPassengerDriver(room, this.state.activeVehicle);
        }
      }
    } else room.driverMissingAt = 0;
    if (!room.pending && now >= (room.nextSend || 0)) {
      room.nextSend = now + sendInterval;
      const sample = this.snapshot();
      const signature = JSON.stringify(sample);
      if (signature !== room.signature || now - room.lastSent >= heartbeatInterval) {
        room.pending = true;
        const version = room.connectionVersion;
        this.backend.write(room.mine + '/state', { ...sample, seen: this.backend.timestamp() }).then(() => {
          if (room.connectionVersion !== version) return;
          room.signature = signature;
          room.lastSent = now;
        }).catch(error => {
          if (this.room === room && room.connectionVersion === version && room.connected && !room.syncing) {
            this.status.textContent = errorText(error);
            room.nextSend = performance.now() + 1600;
            if (isDenied(error)) {
              room.syncing = true;
              this.updateBadge();
              room.reconnectTimer = setTimeout(() => {
                if (this.room === room && room.connected && room.connectionVersion === version) void this.resumeRoom(room, version);
              }, 1700);
            }
          }
        }).finally(() => { room.pending = false; });
      }
    }

    const area = this.app.forest.active ? 'forest' : 'city';
    const pos = this.app.hero.pos;
    const alpha = 1 - Math.exp(-Math.min(dt, 0.12) * 19);
    for (const [key, peer] of this.peers) {
      const { data } = peer;
      if (serverNow - data.seen > presenceTimeout) {
        this.removePeer(key, peer);
        this.updateBadge();
        continue;
      }
      const near = data.area === area && Math.hypot(data.x - pos.x, data.z - pos.z) < 200;
      if (near) this.animatePeer(peer, alpha, serverNow);
      else if (peer.group) peer.group.visible = false;
    }
  }

  animatePeer(peer, alpha, serverNow = Date.now()) {
    const { THREE, factory } = this;
    const { data } = peer;
    if (data.vehicle?.id) this.ensureSharedVehicle(data.vehicle, data.yaw);
    let styleChanged = false;
    if (!peer.group) {
      peer.group = new THREE.Group();
      const { appearance, equipped } = decodeStyle(data.style);
      peer.rig = factory.createRig(appearance, equipped);
      peer.rig.root.rotation.order = 'YXZ';
      peer.style = data.style;
      peer.group.add(peer.rig.root);
      this.app.scene.add(peer.group);
      styleChanged = true;
    } else if (peer.style !== data.style) {
      const { appearance, equipped } = decodeStyle(data.style);
      factory.applyAppearance(peer.rig, appearance, equipped);
      peer.style = data.style;
      styleChanged = true;
    }

    if (styleChanged || peer.body !== data.body) {
      const { appearance } = decodeStyle(data.style);
      this.app.extras.applyPhysique(peer.rig, true, {
        ...decodeBody(data.body), appearance
      });
      peer.body = data.body;
    }
    if (styleChanged) {
      const robotForm = decodeStyle(data.style).robotForm;
      if (typeof window !== 'undefined') window.NgabragRobot?.applyToRig(THREE, peer.rig, robotForm);
    }

    // Ongoing elemental power and the sword also need to appear on observers,
    // not just the single-frame skill animation.
    if (data.element === 'pedang' && !peer.remoteSword && typeof window !== 'undefined' &&
      window.NgabragElementalCombat?.makeSword) {
      peer.remoteSword = window.NgabragElementalCombat.makeSword(THREE);
      peer.remoteSword.position.set(0.02, -0.5, -0.07);
      peer.rig.rightElbowPivot.add(peer.remoteSword);
    }
    if (peer.remoteSword) peer.remoteSword.visible = data.element === 'pedang' && data.surge === true;

    const hp = Number.isFinite(data.hp) ? Math.max(0, Math.min(100, data.hp)) : 100;
    if (peer.name !== data.name || (peer.drawnHp !== undefined && peer.drawnHp !== hp)) {
      this.removeTag(peer);
      peer.tag = addNameTag(THREE, data.name, hp);
      peer.group.add(peer.tag);
      peer.name = data.name;
      peer.drawnHp = hp;
    }
    if (peer.pose !== data.pose) {
      peer.pose = data.pose;
      peer.poseValues = unpack(data.pose);
    }
    const root = peer.rig.root, position = root.position;
    const goal = predictedPeerPosition(data, peer.velocity, serverNow);
    const snap = !peer.group.visible || !peer.positioned ||
      Math.hypot(goal.x - position.x, goal.y - position.y, goal.z - position.z) > 9;
    peer.positioned = peer.group.visible = true;
    const k = snap ? 1 : alpha;
    position.x += (goal.x - position.x) * k;
    position.y += (goal.y - position.y) * k;
    position.z += (goal.z - position.z) * k;
    root.rotation.y += wrapAngle(data.yaw - root.rotation.y) * k;
    const pose = peer.poseValues;
    root.rotation.x += wrapAngle((pose[0] - 128) / 27 - root.rotation.x) * k;
    root.rotation.z += wrapAngle((pose[1] - 128) / 27 - root.rotation.z) * k;
    peer.rig.pelvis.position.y += (0.975 + (pose[2] - 128) / 72 - peer.rig.pelvis.position.y) * k;
    let i = 3;
    for (const joint of joints) {
      const rot = peer.rig[joint].rotation;
      for (const axis of ['x', 'y', 'z']) rot[axis] += wrapAngle((pose[i++] - 128) / 27 - rot[axis]) * k;
    }
    this.animateVehicle(peer, k);
    peer.rig.head.getWorldPosition(peer.tag.position);
    peer.tag.position.y += data.vehicle ? 1.18 : 0.65;
    if (data.surge === true && this.app.fx && serverNow >= (peer.nextAura || 0) &&
      this.app.hero.pos.distanceTo(position) < 90) {
      peer.nextAura = serverNow + (this.state.qualityPreference === 'hemat' ? 900 : 520);
      const palette = { listrik: 0x67e8f9, api: 0xfb923c, angin: 0x5eead4, pedang: 0xc4b5fd };
      const aura = position.clone().add(new THREE.Vector3(0, 1.2, 0));
      this.app.fx.trail(aura, palette[data.element] || palette.listrik, 0.55);
    }
  }

  animateVehicle(peer, alpha) {
    const info = peer.data.vehicle;
    // Shared fleet has one canonical mesh in every client. Do not render a
    // duplicate car on top of that mesh for each occupant.
    if (info?.id && this.app.vehicles.list.some(vehicle => vehicle.sharedId === info.id)) {
      if (peer.vehicle) disposeObject(peer.vehicle);
      peer.vehicle = null;
      peer.vehicleKey = '';
      return;
    }
    const key = info ? info.type + '/' + info.color : '';
    if (peer.vehicleKey !== key) {
      if (peer.vehicle) disposeObject(peer.vehicle);
      peer.vehicle = null;
      peer.vehicleKey = key;
      if (info) {
        peer.vehicle = this.app.vehicles._createVehicleMesh(info).root;
        peer.vehicle.position.set(info.x, info.y, info.z);
        peer.group.add(peer.vehicle);
      }
    }
    if (!peer.vehicle) return;
    const { position, rotation } = peer.vehicle;
    position.x += (info.x - position.x) * alpha;
    position.y += (info.y - position.y) * alpha;
    position.z += (info.z - position.z) * alpha;
    rotation.y += wrapAngle(peer.data.yaw - rotation.y) * alpha;
    rotation.z += wrapAngle(info.roll - rotation.z) * alpha;
  }

  removeTag(peer) {
    if (!peer.tag) return;
    peer.tag.parent?.remove(peer.tag);
    peer.tag.material.map.dispose();
    peer.tag.material.dispose();
    peer.tag = null;
  }

  removePeer(key, peer) {
    this.removeTag(peer);
    if (peer.group) disposeObject(peer.group);
    this.peers.delete(key);
  }

  clearPeers() {
    for (const [key, peer] of this.peers) this.removePeer(key, peer);
  }

  drawMinimap(canvas, origin) {
    if (!this.room?.ready) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const area = this.app.forest.active ? 'forest' : 'city';
    const width = canvas.width, height = canvas.height;
    ctx.save();
    let shown = 0;
    for (const { data } of this.peers.values()) {
      if (data.area !== area || !Number.isFinite(data.x) || !Number.isFinite(data.z)) continue;
      const rawX = width / 2 + (data.x - origin.x) * 0.58;
      const rawY = height / 2 + (data.z - origin.z) * 0.58;
      const offscreen = rawX < 10 || rawX > width - 10 || rawY < 10 || rawY > height - 10;
      // Tanda di tepi peta tetap mengarah ke pemain meski ia berada di luar jangkauan peta.
      const x = Math.max(10, Math.min(width - 10, rawX));
      const y = Math.max(10, Math.min(height - 10, rawY));
      ctx.fillStyle = offscreen ? '#0891b2' : '#22d3ee';
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, offscreen ? 6.8 : 7.2, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#042f2e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText(String(data.name || 'H').slice(0, 1).toUpperCase(), x, y + 0.4);
      // Nama pendek hanya pada penanda yang benar-benar terlihat agar peta tidak sesak.
      if (!offscreen && shown < 3) {
        const label = String(data.name || 'Hero').slice(0, 9);
        ctx.font = 'bold 8px sans-serif';
        const labelWidth = ctx.measureText(label).width + 6;
        const bx = Math.max(1, Math.min(width - labelWidth - 1, x - labelWidth / 2));
        const by = y < 21 ? y + 10 : y - 17;
        ctx.fillStyle = 'rgba(2, 18, 35, .9)'; ctx.fillRect(bx, by, labelWidth, 11);
        ctx.fillStyle = '#e0f2fe'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + 3, by + 5.5);
      }
      shown++;
    }
    ctx.restore();
  }
}

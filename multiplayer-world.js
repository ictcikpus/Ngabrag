/* Room-scoped world state. A small Firebase transaction merges independent
 * destruction/repair actions; all players render the resulting snapshot.
 * No Three.js or Firebase SDK dependency here, so rules can be tested in Node.
 */
const validNumber = n => typeof n === 'number' && Number.isFinite(n);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const weatherStates = new Set(['cerah', 'mendung', 'hujan', 'badai']);
const weatherCycle = ['cerah', 'mendung', 'hujan', 'mendung', 'cerah', 'mendung', 'badai', 'hujan'];
export function weatherForRoom(startedAt, serverNow) {
  const elapsed = Number.isFinite(startedAt) && Number.isFinite(serverNow) ? Math.max(0, serverNow - startedAt) : 0;
  return weatherCycle[Math.floor(elapsed / 90000) % weatherCycle.length];
}
const parse = (value, max) => {
  if (typeof value !== 'string' || value.length > max) return [];
  try { const list = JSON.parse(value); return Array.isArray(list) ? list : []; }
  catch { return []; }
};
const near = (a, b, dist) => Math.hypot(a[0] - b[0], a[1] - b[1]) < dist;
const roadIsValid = road => Array.isArray(road) && road.length === 3 &&
  validNumber(road[0]) && validNumber(road[1]) &&
  Math.abs(road[0]) <= 135 && Math.abs(road[1]) <= 135 && ['x', 'z'].includes(road[2]);
const scarIsValid = scar => Array.isArray(scar) && scar.length === 2 &&
  validNumber(scar[0]) && validNumber(scar[1]) &&
  Math.abs(scar[0]) <= 220 && Math.abs(scar[1]) <= 220;
const numbers = list => list.map(n => validNumber(n) ? Math.round(clamp(n, 0, 100)) : 0).slice(0, 80);

export function decodeRoomWorld(snapshot) {
  return {
    roads: parse(snapshot?.roads, 500).filter(roadIsValid).slice(0, 9),
    scars: parse(snapshot?.scars, 550).filter(scarIsValid).slice(0, 12),
    landmarks: numbers(parse(snapshot?.landmarks, 400)),
    trees: parse(snapshot?.trees, 500).filter(item => Array.isArray(item) && item.length === 3 &&
      Number.isInteger(item[0]) && item[0] >= 0 && item[0] < 24 &&
      ['wobble', 'down', 'rising'].includes(item[1]) && validNumber(item[2])).slice(0, 24),
    weather: weatherStates.has(snapshot?.weather) ? snapshot.weather : 'cerah'
  };
}

export function encodeRoomWorld(parts) {
  return {
    version: 1,
    roads: JSON.stringify((parts.roads || []).filter(roadIsValid).slice(0, 9)),
    scars: JSON.stringify((parts.scars || []).filter(scarIsValid).slice(0, 12)),
    landmarks: JSON.stringify(numbers(parts.landmarks || [])),
    trees: JSON.stringify((parts.trees || []).slice(0, 24)),
    weather: weatherStates.has(parts.weather) ? parts.weather : 'cerah'
  };
}

export function captureRoomWorld(app) {
  return encodeRoomWorld({
    roads: app.world.brokenRoads.map(mark => [mark.x, mark.z, mark.axis]),
    scars: app.forest.roadScars.map(mark => [mark.position.x, mark.position.z]),
    landmarks: app.world.destructionTargets.map(target => target.damage || 0),
    trees: app.world.trees.flatMap((tree, i) => tree.state === 'up' ? [] : [[i, tree.state === 'falling' ? 'wobble' : tree.state, tree.ang]]),
    weather: app.weather.state
  });
}

export function mergeWorldChange(snapshot, change) {
  if (!snapshot || snapshot.version !== 1 || !change || typeof change !== 'object') return snapshot;
  const state = decodeRoomWorld(snapshot);
  if (change.kind === 'road' && roadIsValid(change.pos)) {
    state.roads = state.roads.filter(road => road[0] !== change.pos[0] || road[1] !== change.pos[1] || road[2] !== change.pos[2]);
    if (change.active && state.roads.length < 9 && !state.roads.some(road => near(road, change.pos, 16))) state.roads.push(change.pos);
  } else if (change.kind === 'scar' && scarIsValid(change.pos)) {
    state.scars = state.scars.filter(scar => !near(scar, change.pos, 0.8));
    if (change.active && !state.scars.some(scar => near(scar, change.pos, 7))) {
      state.scars.push(change.pos);
      if (state.scars.length > 12) state.scars.shift();
    }
  } else if (change.kind === 'landmark' && Number.isInteger(change.index) &&
    change.index >= 0 && change.index < 80 && validNumber(change.damage)) {
    // Append newly added map landmarks to rooms started on older versions.
    while (state.landmarks.length <= change.index) state.landmarks.push(0);
    state.landmarks[change.index] = Math.round(clamp(change.damage, 0, 100));
  } else if (change.kind === 'weather' && weatherStates.has(change.state)) {
    state.weather = change.state;
  } else if (change.kind === 'tree' && Number.isInteger(change.index) && change.index >= 0 &&
    change.index < 24 && validNumber(change.angle) &&
    ['wobble', 'down', 'rising', 'up'].includes(change.state)) {
    state.trees = state.trees.filter(tree => tree[0] !== change.index);
    if (change.state !== 'up') state.trees.push([change.index, change.state, change.angle]);
  } else return snapshot;
  return encodeRoomWorld(state);
}

export function applyRoomWorld(app, gameState, snapshot, { immediateWeather = false } = {}) {
  if (!snapshot || snapshot.version !== 1) return false;
  const state = decodeRoomWorld(snapshot);
  const world = app.world;
  for (const mark of [...world.brokenRoads]) {
    if (!state.roads.some(road => road[0] === mark.x && road[1] === mark.z && road[2] === mark.axis)) world.repairRoad(mark);
  }
  for (const road of state.roads) world.breakRoad(road);
  gameState.brokenRoads = world.brokenRoads.map(mark => [mark.x, mark.z, mark.axis]);

  const damageMap = {};
  world.destructionTargets.forEach((target, index) => {
    const damage = state.landmarks[index] || 0;
    if (damage === 0 && (target.collapsed || target.damage > 0)) world.repairLandmark(target);
    else if (damage > 0) {
      if (target.collapsed && damage < 100) world.repairLandmark(target);
      target.damage = damage;
      if (damage >= 100 && !target.collapsed) world._collapseLandmark(target, true);
      damageMap[target.id] = damage;
    }
  });
  gameState.cityDamage = damageMap;

  const forest = app.forest;
  for (const mark of [...forest.roadScars]) {
    if (!state.scars.some(scar => Math.hypot(scar[0] - mark.position.x, scar[1] - mark.position.z) < 0.8)) {
      forest._removeCityScar(mark);
    }
  }
  for (const scar of state.scars) forest._spawnCityScar(scar[0], scar[1], true);
  gameState.groundScars = forest.roadScars.map(mark => [mark.position.x, mark.position.z]);

  world.trees.forEach((tree, index) => {
    const remote = state.trees.find(item => item[0] === index);
    const wanted = remote?.[1] || 'up';
    if (wanted === tree.state || (wanted === 'wobble' && tree.state === 'falling')) return;
    if (wanted === 'up') {
      if (tree.log) {
        const i = world.colliders.indexOf(tree.log);
        if (i >= 0) world.colliders.splice(i, 1);
        tree.log = null;
      }
      tree.state = 'up'; tree.t = 0;
      tree.pivot?.quaternion.identity();
    } else {
      tree.ang = remote[2]; tree.t = 0;
      if (wanted !== 'rising' && tree.log) {
        const i = world.colliders.indexOf(tree.log);
        if (i >= 0) world.colliders.splice(i, 1);
        tree.log = null;
      }
      if (wanted === 'down') {
        app.weather._impact(tree, null, true);
      } else tree.state = wanted;
    }
  });

  if (immediateWeather || app.weather.state !== state.weather) {
    app.weather.setState(state.weather, { fromRoom: true, immediate: immediateWeather });
  }
  return true;
}

const effectKinds = new Set(['ready', 'cast', 'surge', 'hit', 'thunder', 'collapse']);
const effectModes = new Set(['listrik', 'api', 'angin', 'pedang', 'stone', 'none']);
export function createRoomEffect(kind, mode, pos, seq) {
  if (!effectKinds.has(kind) || !effectModes.has(mode) ||
    !Number.isInteger(seq) || seq < 1 || seq > 2147483640 ||
    ![pos?.x, pos?.y, pos?.z].every(validNumber)) return null;
  return { seq, kind, mode, x: Math.round(pos.x * 100) / 100,
    y: Math.round(pos.y * 100) / 100, z: Math.round(pos.z * 100) / 100 };
}

export function playRoomEffect(app, THREE, effect) {
  if (!effectKinds.has(effect?.kind) || !effectModes.has(effect.mode) ||
    ![effect.x, effect.y, effect.z].every(validNumber)) return;
  if (effect.kind === 'ready') return;
  const origin = new THREE.Vector3(effect.x, effect.y, effect.z);
  const colors = { listrik: 0x67e8f9, api: 0xfb923c, angin: 0x5eead4, pedang: 0xc4b5fd, stone: 0x9a6b4b, none: 0xcbd5e1 };
  const color = colors[effect.mode];
  if (effect.kind === 'thunder') {
    app.weather.lightning = 1;
    app.fx?.screenFlash('220,230,255', 0.45, 220);
    const distance = Math.hypot(app.hero.pos.x - origin.x, app.hero.pos.z - origin.z);
    if (distance < 180) app.sound?.playThunder();
    return;
  }
  if (Math.hypot(app.hero.pos.x - origin.x, app.hero.pos.z - origin.z) > 160) return;
  if (effect.kind === 'cast' || effect.kind === 'surge') {
    app.fx?.trail(origin, color, effect.kind === 'surge' ? 1.1 : 0.85);
    if (effect.mode === 'api' || effect.mode === 'angin') app.fx?.dustPuff(origin, effect.mode === 'angin' ? 7 : 5, 0.8, color);
    if (effect.mode === 'listrik') {
      app.fx?.impactBurst(origin, new THREE.Vector3(0, 1, 0), 0.75);
      if (Math.hypot(app.hero.pos.x - origin.x, app.hero.pos.z - origin.z) < 28) app.fx?.screenFlash('103,232,249', 0.13, 110);
    }
    const tone = { listrik: 360, api: 155, angin: 460, pedang: 650 }[effect.mode];
    if (tone && app.sound?.playTone) app.sound.playTone(tone, 0.15, 'triangle', 0.028, 160);
    if (effect.kind === 'surge') app.fx?.impactBurst(origin, new THREE.Vector3(0, 1, 0), 0.8);
  } else if (effect.kind === 'hit') {
    app.fx?.impactBurst(origin, new THREE.Vector3(0, 1, 0), 0.75);
    if (effect.mode === 'api' || effect.mode === 'angin') app.fx?.dustPuff(origin, 4, 0.6, color);
  } else if (effect.kind === 'collapse') {
    app.fx?.dustPuff(origin, 7, 2.5, color);
    app.sound?.playDestruction(true, Math.hypot(app.hero.pos.x - origin.x, app.hero.pos.z - origin.z));
  }
}

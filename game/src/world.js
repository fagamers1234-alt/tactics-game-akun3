// Garda Senja — world: state, rules, enemy AI, win/lose. Deterministic (no Math.random).
import { COLS, ROWS, MAPS, PLAYER_TYPES, ENEMY_TYPES, TERRAIN } from './config.js';

let nextId = 1;

export function defOf(unit) {
  return unit.side === 'player' ? PLAYER_TYPES[unit.type] : ENEMY_TYPES[unit.type];
}

export function newCampaign(seed) {
  const state = {
    seed, mapIndex: 0, round: 1, totalScore: 0, kills: 0, mapKills: 0,
    phase: 'player', screen: 'title', log: [],
    units: [], terrain: [], selectedId: null, skillMode: null,
    hover: null, cursor: { x: 4, y: 6 }, floaters: [], enemyQueue: [],
    muted: false, mapScore: 0, roundsUsed: 0,
  };
  loadMap(state, 0);
  pushLog(state, 'Garda Senja: the last village awaits its guardians.');
  return state;
}

export function loadMap(state, idx) {
  const map = MAPS[idx];
  state.mapIndex = idx;
  state.terrain = map.terrain.map((row) => row.split(''));
  state.units = [];
  for (const p of map.players) state.units.push(makeUnit(p, 'player'));
  for (const e of map.enemies) state.units.push(makeUnit(e, 'enemy'));
  state.round = 1; state.mapKills = 0; state.roundsUsed = 0; state.mapScore = 0;
  state.phase = 'player'; state.screen = 'play';
  state.selectedId = null; state.skillMode = null; state.enemyQueue = []; state.floaters = [];
  pushLog(state, `Map ${idx + 1} — ${map.name}: ${map.objective}.`);
}

function makeUnit(spec, side) {
  const def = side === 'player' ? PLAYER_TYPES[spec.type] : ENEMY_TYPES[spec.type];
  return {
    id: nextId++, type: spec.type, side, x: spec.x, y: spec.y,
    hp: def.hp, maxHp: def.hp, moved: false, acted: false,
    cooldown: 0, shield: 0,
  };
}

export function pushLog(state, msg) {
  state.log.push(msg);
  if (state.log.length > 40) state.log.shift();
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.x === x && u.y === y) || null;
}

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return state.terrain[y][x];
}

export function inBounds(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
export function manhattan(ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); }

function passable(state, x, y, self) {
  if (!inBounds(x, y)) return false;
  const t = TERRAIN[state.terrain[y][x]];
  if (!t.pass) return false;
  const occ = unitAt(state, x, y);
  return occ === null || occ === self;
}

// BFS: all tiles reachable within `move` steps, with paths.
export function reachable(state, unit) {
  const seen = new Map();
  const key = (x, y) => `${x},${y}`;
  const queue = [{ x: unit.x, y: unit.y, d: 0, path: [] }];
  seen.set(key(unit.x, unit.y), []);
  while (queue.length) {
    const cur = queue.shift();
    if (cur.d >= defOf(unit).move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!passable(state, nx, ny, unit)) continue;
      const k = key(nx, ny);
      if (seen.has(k)) continue;
      const path = [...cur.path, { x: nx, y: ny }];
      seen.set(k, path);
      queue.push({ x: nx, y: ny, d: cur.d + 1, path });
    }
  }
  seen.delete(key(unit.x, unit.y));
  return seen; // Map "x,y" -> path array
}

export function attackRangeTiles(state, unit) {
  const def = defOf(unit);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = manhattan(unit.x, unit.y, x, y);
      if (d >= 1 && d <= def.range) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function defenceOf(state, unit) {
  let d = TERRAIN[state.terrain[unit.y][unit.x]].def;
  if (unit.shield > 0) d += 2;
  return d;
}

function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, t: 0 });
}

export function damageUnit(state, target, rawDmg, sourceName) {
  const dmg = Math.max(1, rawDmg - defenceOf(state, target));
  target.hp = Math.max(0, target.hp - dmg);
  addFloater(state, target.x, target.y, `-${dmg}`, '#f87171');
  pushLog(state, `${sourceName} hits ${defOf(target).name} for ${dmg} dmg.`);
  if (target.hp <= 0) {
    pushLog(state, `${defOf(target).name} falls!`);
    state.units = state.units.filter((u) => u !== target);
    if (target.side === 'enemy') { state.kills++; state.mapKills++; }
    if (state.selectedId === target.id) state.selectedId = null;
  }
  return dmg;
}

export function moveUnit(state, unit, tx, ty) {
  const reach = reachable(state, unit);
  const path = reach.get(`${tx},${ty}`);
  if (!path || unit.moved || unit.acted) return false;
  unit.x = tx; unit.y = ty; unit.moved = true;
  pushLog(state, `${defOf(unit).name} moves to (${tx + 1},${ty + 1}).`);
  return true;
}

// Flanking: attacking a foe that another ally also stands next to deals +2.
// Positioning two heroes around one Shade is the core combo of the game.
export function isFlanking(state, unit, target) {
  return state.units.some((u) => u !== unit && u.side === unit.side
    && manhattan(u.x, u.y, target.x, target.y) === 1);
}

// Damage forecast shown before you commit: base, flanking bonus, terrain and
// shield defence, the kill check, and the counterattack you would eat back.
export function forecastDamage(state, unit, target) {
  const def = defOf(unit);
  const flank = isFlanking(state, unit, target) ? 2 : 0;
  const dealt = Math.max(1, def.dmg + flank - defenceOf(state, target));
  const counter = target.hp > dealt && manhattan(unit.x, unit.y, target.x, target.y) <= defOf(target).range
    ? Math.max(1, Math.ceil(defOf(target).dmg / 2) - defenceOf(state, unit)) : 0;
  return { dealt, flank, counter, kills: dealt >= target.hp };
}

export function attackUnit(state, unit, target) {
  const def = defOf(unit);
  if (unit.acted) return false;
  if (manhattan(unit.x, unit.y, target.x, target.y) > def.range) return false;
  if (unit.side === target.side) return false;
  const f = forecastDamage(state, unit, target);
  if (f.flank) pushLog(state, `Flanked! ${def.name} strikes with an ally beside the foe (+2).`);
  damageUnit(state, target, def.dmg + f.flank, def.name);
  unit.acted = true; unit.moved = true;
  // Counterattack: a surviving defender in range answers at half damage, so
  // walking the Healer into a brute has a price the forecast warns about.
  if (target.hp > 0 && f.counter > 0 && state.units.includes(target)) {
    damageUnit(state, unit, Math.ceil(defOf(target).dmg / 2), `${defOf(target).name} counter`);
  }
  checkEnd(state);
  return true;
}

// Enemy intent: who each Shade will hunt next turn (nearest Guardian, the
// Shadow King hunts the weakest). Drawn as a target marker over that hero.
export function enemyIntent(state, enemy) {
  return nearestPlayer(state, enemy, enemy.type === 'boss');
}

export function useSkill(state, unit, tx, ty) {
  const def = defOf(unit);
  if (unit.acted || unit.cooldown > 0) return false;
  const skill = def.skill;
  if (skill === 'shield') {
    unit.shield = 1; unit.cooldown = def.cooldown; unit.acted = true; unit.moved = true;
    addFloater(state, unit.x, unit.y, 'PERISAI', '#93c5fd');
    pushLog(state, `${def.name} raises Dusk Shield (+2 defence).`);
    return true;
  }
  if (skill === 'double') {
    const target = unitAt(state, tx, ty);
    if (!target || target.side !== 'enemy') return false;
    if (manhattan(unit.x, unit.y, tx, ty) > 3) return false;
    damageUnit(state, target, 4, `${def.name} (panah 1)`);
    if (target.hp > 0) damageUnit(state, target, 4, `${def.name} (panah 2)`);
    unit.cooldown = def.cooldown; unit.acted = true; unit.moved = true;
    checkEnd(state);
    return true;
  }
  if (skill === 'blast') {
    if (manhattan(unit.x, unit.y, tx, ty) > 3) return false;
    let hit = 0;
    for (const u of [...state.units]) {
      if (u.side !== 'enemy') continue;
      if (Math.abs(u.x - tx) <= 1 && Math.abs(u.y - ty) <= 1) {
        damageUnit(state, u, 5, `${def.name} (Ledakan)`);
        hit++;
      }
    }
    if (hit === 0) pushLog(state, `${def.name} blasts empty ground.`);
    unit.cooldown = def.cooldown; unit.acted = true; unit.moved = true;
    checkEnd(state);
    return true;
  }
  if (skill === 'heal') {
    const target = unitAt(state, tx, ty);
    if (!target || target.side !== 'player') return false;
    if (manhattan(unit.x, unit.y, tx, ty) > 2) return false;
    const healed = Math.min(11, target.maxHp - target.hp);
    target.hp += healed;
    addFloater(state, target.x, target.y, `+${healed}`, '#4ade80');
    pushLog(state, `${def.name} mends ${defOf(target).name} +${healed} HP.`);
    unit.cooldown = def.cooldown; unit.acted = true; unit.moved = true;
    return true;
  }
  return false;
}

export function waitUnit(state, unit) {
  if (unit.acted) return false;
  unit.acted = true; unit.moved = true;
  pushLog(state, `${defOf(unit).name} waits.`);
  return true;
}

export function playersAlive(state) { return state.units.filter((u) => u.side === 'player'); }
export function enemiesAlive(state) { return state.units.filter((u) => u.side === 'enemy'); }

export function selectedUnit(state) {
  return state.units.find((u) => u.id === state.selectedId) || null;
}

// ---- turn flow ----
export function endPlayerPhase(state) {
  for (const u of playersAlive(state)) { u.moved = false; u.acted = false; }
  state.selectedId = null; state.skillMode = null;
  state.phase = 'enemy';
  state.enemyQueue = enemiesAlive(state).map((u) => u.id);
  pushLog(state, `— Shade turn (round ${state.round}) —`);
}

export function startPlayerPhase(state) {
  state.phase = 'player';
  state.round++;
  state.roundsUsed++;
  for (const u of playersAlive(state)) {
    u.moved = false; u.acted = false;
    if (u.cooldown > 0) u.cooldown--;
    if (u.shield > 0) u.shield--;
    // Village houses shelter a Guardian: +4 HP at the start of the round.
    const t = TERRAIN[state.terrain[u.y][u.x]];
    if (t.heal && u.hp < u.maxHp) {
      const healed = Math.min(t.heal, u.maxHp - u.hp);
      u.hp += healed;
      addFloater(state, u.x, u.y, `+${healed}`, '#4ade80');
      pushLog(state, `${defOf(u).name} rests in the village (+${healed} HP).`);
    }
  }
  pushLog(state, `— Round ${state.round}: Guardian turn —`);
}

// One enemy acts per call. Returns true when the enemy phase is finished.
export function stepEnemy(state) {
  if (state.phase !== 'enemy') return true;
  while (state.enemyQueue.length > 0) {
    const id = state.enemyQueue.shift();
    const enemy = state.units.find((u) => u.id === id);
    if (!enemy || enemy.hp <= 0) continue;
    enemyAct(state, enemy);
    checkEnd(state);
    if (state.screen !== 'play') return true;
    break; // one enemy per tick, so the player sees each move
  }
  if (state.enemyQueue.length === 0) startPlayerPhase(state);
  return state.enemyQueue.length === 0;
}

function nearestPlayer(state, from, lowestHp) {
  const ps = playersAlive(state);
  if (ps.length === 0) return null;
  let best = null; let bestKey = Infinity;
  for (const p of ps) {
    const d = manhattan(from.x, from.y, p.x, p.y);
    const key = lowestHp ? p.hp * 100 + d : d * 100 + p.hp;
    if (key < bestKey) { bestKey = key; best = p; }
  }
  return best;
}

function enemyAct(state, enemy) {
  const def = defOf(enemy);
  const isBoss = enemy.type === 'boss';
  // Shadow King enrage: below half HP he novas every hero beside him for 4
  // before acting, so surrounding the boss is a gamble, not a free flank.
  if (isBoss && enemy.hp <= def.hp / 2) {
    const beside = playersAlive(state).filter((p) => manhattan(enemy.x, enemy.y, p.x, p.y) <= 1);
    if (beside.length) {
      pushLog(state, 'The Shadow King enrages — shadow nova!');
      for (const p of beside) damageUnit(state, p, 4, 'Shadow nova');
      if (playersAlive(state).length === 0) return;
    }
  }
  const isArcher = enemy.type === 'darkarcher';
  const target = nearestPlayer(state, enemy, isBoss);
  if (!target) return;
  // Attack if already in range: lowest-HP player in range.
  const inRange = playersAlive(state).filter((p) => manhattan(enemy.x, enemy.y, p.x, p.y) <= def.range);
  if (inRange.length > 0) {
    inRange.sort((a, b) => a.hp - b.hp);
    damageUnit(state, inRange[0], def.dmg, defOf(enemy).name);
    return;
  }
  // Move toward the target (archers flee when badly hurt and cornered).
  const reach = reachable(state, enemy);
  let bestTile = null; let bestKey = Infinity;
  const flee = isArcher && enemy.hp < def.hp * 0.3 && manhattan(enemy.x, enemy.y, target.x, target.y) <= 1;
  for (const [k] of reach) {
    const [x, y] = k.split(',').map(Number);
    const d = manhattan(x, y, target.x, target.y);
    const key = flee ? -d * 100 - Math.abs(x - enemy.x) - Math.abs(y - enemy.y) : d;
    if (key < bestKey) { bestKey = key; bestTile = { x, y }; }
  }
  if (bestTile) {
    enemy.x = bestTile.x; enemy.y = bestTile.y;
    pushLog(state, `${def.name} moves to (${bestTile.x + 1},${bestTile.y + 1}).`);
  }
  // Attack after moving, if now in range.
  const after = playersAlive(state).filter((p) => manhattan(enemy.x, enemy.y, p.x, p.y) <= def.range);
  if (after.length > 0) {
    after.sort((a, b) => a.hp - b.hp);
    damageUnit(state, after[0], def.dmg, defOf(enemy).name);
  }
}

// ---- win / lose ----
export function checkEnd(state) {
  if (state.screen !== 'play') return;
  if (enemiesAlive(state).length === 0) {
    const hpLeft = playersAlive(state).reduce((s, u) => s + u.hp, 0);
    state.mapScore = 500 + state.mapKills * 25 + hpLeft * 10 + Math.max(0, 200 - state.roundsUsed * 10);
    state.totalScore += state.mapScore;
    pushLog(state, `Map ${state.mapIndex + 1} cleared! Map score: ${state.mapScore}.`);
    state.screen = state.mapIndex + 1 >= MAPS.length ? 'campaign-win' : 'victory';
    state.phase = 'over';
    return;
  }
  if (playersAlive(state).length === 0) {
    pushLog(state, 'Every Guardian has fallen. The village is lost.');
    state.screen = 'defeat';
    state.phase = 'over';
  }
}

export function summary(state) {
  return {
    map: state.mapIndex + 1, screen: state.screen, phase: state.phase, round: state.round,
    players: playersAlive(state).map((u) => `${defOf(u).name}:${u.hp}/${u.maxHp}@${u.x},${u.y}${u.acted ? '(done)' : ''}`),
    enemies: enemiesAlive(state).map((u) => `${defOf(u).name}:${u.hp}/${u.maxHp}@${u.x},${u.y}`),
    score: state.totalScore, log: state.log.slice(-3),
  };
}

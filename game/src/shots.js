// Garda Senja — screenshot scenes: play the real rules forward with a simple autopilot,
// so each frame is what a real game looks like and the same seed always gives the same frame.
import { loadMap, newCampaign, playersAlive, enemiesAlive, defOf, reachable, attackRangeTiles, moveUnit, attackUnit, useSkill, waitUnit, endPlayerPhase, stepEnemy, manhattan } from './world.js';

// One player unit's autopilot turn: heal if needed, blast if it hits 2+, else move toward the
// nearest enemy and attack when in range.
function autopilotUnit(state, unit) {
  const def = defOf(unit);
  const foes = enemiesAlive(state);
  if (foes.length === 0) return;
  // Wounded heroes fall back toward cover instead of feeding the Shades.
  if (unit.type !== 'knight' && unit.hp < unit.maxHp * 0.35
      && foes.some((f) => manhattan(unit.x, unit.y, f.x, f.y) <= 2)) {
    const reach = reachable(state, unit);
    let bestTile = null; let bestScore = -Infinity;
    for (const [k] of reach) {
      const [x, y] = k.split(',').map(Number);
      const nearest = Math.min(...foes.map((f) => manhattan(x, y, f.x, f.y)));
      const cover = state.terrain[y][x] === 'F' || state.terrain[y][x] === 'V' ? 2 : 0;
      if (nearest + cover > bestScore) { bestScore = nearest + cover; bestTile = { x, y }; }
    }
    if (bestTile) moveUnit(state, unit, bestTile.x, bestTile.y);
    if (!unit.acted) waitUnit(state, unit);
    return;
  }
  // Healer: heal a hurt ally in range first.
  if (unit.type === 'healer' && unit.cooldown === 0) {
    const hurt = playersAlive(state).filter((p) => p !== unit && p.hp < p.maxHp * 0.75 && manhattan(unit.x, unit.y, p.x, p.y) <= 2);
    if (hurt.length) { hurt.sort((a, b) => a.hp - b.hp); useSkill(state, unit, hurt[0].x, hurt[0].y); return; }
  }
  // Mage: blast when it catches 2+ enemies.
  if (unit.type === 'mage' && unit.cooldown === 0) {
    let best = null; let bestHit = 1;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 10; x++) {
      if (manhattan(unit.x, unit.y, x, y) > 3) continue;
      const hit = foes.filter((f) => Math.abs(f.x - x) <= 1 && Math.abs(f.y - y) <= 1).length;
      if (hit > bestHit) { bestHit = hit; best = { x, y }; }
    }
    if (best) { useSkill(state, unit, best.x, best.y); return; }
  }
  // Archer: double shot a target in range.
  if (unit.type === 'archer' && unit.cooldown === 0) {
    const inRange = foes.filter((f) => manhattan(unit.x, unit.y, f.x, f.y) <= 3);
    if (inRange.length) { inRange.sort((a, b) => (b.type === 'cultist') - (a.type === 'cultist') || a.hp - b.hp); useSkill(state, unit, inRange[0].x, inRange[0].y); return; }
  }
  // Attack if already in range.
  const inRange = foes.filter((f) => manhattan(unit.x, unit.y, f.x, f.y) <= def.range);
  if (inRange.length) { inRange.sort((a, b) => (b.type === 'cultist') - (a.type === 'cultist') || a.hp - b.hp); attackUnit(state, unit, inRange[0]); return; }
  // Move toward the nearest enemy, then attack if now in range.
  const nearest = [...foes].sort((a, b) => ((b.type === 'cultist') - (a.type === 'cultist')) * 3 + manhattan(unit.x, unit.y, a.x, a.y) - manhattan(unit.x, unit.y, b.x, b.y))[0];
  const reach = reachable(state, unit);
  let bestTile = null; let bestD = Infinity;
  for (const [k] of reach) {
    const [x, y] = k.split(',').map(Number);
    const d = manhattan(x, y, nearest.x, nearest.y);
    if (d < bestD) { bestD = d; bestTile = { x, y }; }
  }
  if (bestTile) moveUnit(state, unit, bestTile.x, bestTile.y);
  const after = enemiesAlive(state).filter((f) => manhattan(unit.x, unit.y, f.x, f.y) <= def.range);
  if (after.length) { after.sort((a, b) => a.hp - b.hp); attackUnit(state, unit, after[0]); return; }
  if (!unit.acted) waitUnit(state, unit);
}

function autopilotPlayerPhase(state) {
  for (const u of [...playersAlive(state)]) {
    if (state.screen !== 'play') return;
    if (!u.acted) autopilotUnit(state, u);
  }
  if (state.screen === 'play') endPlayerPhase(state);
}

function autopilotEnemyPhase(state) {
  let guard = 0;
  while (state.phase === 'enemy' && state.screen === 'play' && guard++ < 40) stepEnemy(state);
}

export function autopilotRound(state) {
  autopilotPlayerPhase(state);
  autopilotEnemyPhase(state);
  state.floaters = [];
}

// A player unit that can show both move (blue) and attack (red) ranges at once.
function showcaseUnit(state) {
  for (const u of playersAlive(state)) {
    if (u.acted || u.moved) continue;
    const inRange = enemiesAlive(state).some((f) => attackRangeTiles(state, u).some((t) => t.x === f.x && t.y === f.y));
    if (inRange) return u;
  }
  return null;
}

// Play the real campaign forward: clear maps with the autopilot (heroes
// level up, combo fills from real flanks/kills), then fight into the target
// map. Every screenshot is a frame a real player would reach.
function playCampaignTo(state, targetMap, roundsInto) {
  for (let m = 0; m < targetMap; m++) {
    loadMap(state, m);
    let guard = 0;
    while (state.screen === 'play' && guard++ < 120) autopilotRound(state);
    if (state.screen === 'defeat') { loadMap(state, targetMap); return; }
  }
  loadMap(state, targetMap);
  for (let r = 0; r < roundsInto && state.screen === 'play'; r++) autopilotRound(state);
}

export function stageShot(name, state) {
  state.floaters = [];
  if (name === 'start') {
    state.screen = 'title';
    return { screen: 'title' };
  }
  if (name === 'boss') {
    // Real campaign: four maps cleared, Guard levelled, then two rounds
    // into the throne room so the King and his court are in the fight.
    playCampaignTo(state, 4, 2);
    const show = showcaseUnit(state) || playersAlive(state).find((u) => u.type === 'mage') || playersAlive(state)[0];
    if (show) { state.selectedId = show.id; state.cursor = { x: show.x, y: show.y }; }
    state.floaters = [];
    return { screen: state.screen };
  }
  if (name === 'end') {
    loadMap(state, 0);
    let guard = 0;
    while (state.screen === 'play' && guard++ < 80) autopilotRound(state);
    state.floaters = [];
    return { screen: state.screen };
  }
  // 'play' (cover): Shadow River mid-battle — bridges, hills, a Cultist to
  // hunt, levelled heroes and a combo meter earned in the first two maps.
  playCampaignTo(state, 2, 2);
  for (let round = 0; round < 10 && state.screen === 'play'; round++) {
    const show = showcaseUnit(state);
    if (show) {
      state.selectedId = show.id;
      state.cursor = { x: show.x, y: show.y };
      state.floaters = [];
      return { screen: 'play' };
    }
    autopilotRound(state);
  }
  const fallback = playersAlive(state)[0];
  if (fallback) { state.selectedId = fallback.id; state.cursor = { x: fallback.x, y: fallback.y }; }
  state.floaters = [];
  return { screen: state.screen };
}

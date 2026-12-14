// Garda Senja — input: mouse + keyboard, and tiny WebAudio bleeps (no files).
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y } from './config.js';
import { buttonsFor } from './render.js';
import {
  defOf, unitAt, selectedUnit, reachable, attackRangeTiles,
  moveUnit, attackUnit, useSkill, waitUnit, endPlayerPhase,
  loadMap, newCampaign, playersAlive,
} from './world.js';

let audioCtx = null;
export function beep(state, kind) {
  if (state.muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const freq = kind === 'hit' ? 180 : kind === 'win' ? 660 : kind === 'move' ? 440 : 300;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + 0.16);
  } catch { /* headless / no audio: silent */ }
}

export function tileFromPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

function hitButton(state, px, py) {
  for (const b of buttonsFor(state)) {
    if (b.disabled) continue;
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b.id;
  }
  return null;
}

export function handleButton(state, id) {
  if (id === 'start') { state.screen = 'play'; return true; }
  if (id === 'next') { loadMap(state, state.mapIndex + 1); return true; }
  if (id === 'retry') { loadMap(state, state.mapIndex); return true; }
  if (id === 'again') { const s = newCampaign(state.seed); Object.assign(state, s); return true; }
  if (id === 'restart') { loadMap(state, state.mapIndex); return true; }
  if (id === 'mute') { state.muted = !state.muted; return true; }
  if (id === 'endturn') {
    if (state.phase === 'player' && state.screen === 'play') { endPlayerPhase(state); return true; }
    return false;
  }
  if (id === 'wait') {
    const sel = selectedUnit(state);
    if (sel && waitUnit(state, sel)) { state.selectedId = null; state.skillMode = null; return true; }
    return false;
  }
  if (id === 'skill') {
    const sel = selectedUnit(state);
    if (!sel) return false;
    const def = defOf(sel);
    if (def.skill === 'shield') { useSkill(state, sel, sel.x, sel.y); state.selectedId = null; return true; }
    state.skillMode = def.skill;
    return true;
  }
  return false;
}

// Click on a board tile (x,y). Returns true if something happened.
export function handleTileClick(state, x, y) {
  if (state.screen !== 'play' || state.phase !== 'player') return false;
  const sel = selectedUnit(state);
  const clicked = unitAt(state, x, y);

  // Skill targeting mode.
  if (sel && state.skillMode) {
    const ok = useSkill(state, sel, x, y);
    if (ok) { beep(state, 'hit'); state.selectedId = null; state.skillMode = null; }
    return ok;
  }

  // Click an enemy: attack if the selected hero can reach it, otherwise
  // inspect it — know your foe (trait, HP, who it hunts) before you commit.
  if (clicked && clicked.side === 'enemy') {
    if (sel && !sel.acted) {
      const inRange = attackRangeTiles(state, sel).some((t) => t.x === x && t.y === y);
      if (inRange && attackUnit(state, sel, clicked)) {
        beep(state, 'hit'); state.selectedId = null; state.inspectId = null; return true;
      }
    }
    state.inspectId = clicked.id; state.selectedId = null; state.skillMode = null;
    return true;
  }

  // Click own unit: select it (if it can still act).
  if (clicked && clicked.side === 'player') {
    state.selectedId = clicked.id; state.skillMode = null; state.inspectId = null; return true;
  }

  // Click a tile: move the selected unit there if reachable.
  if (sel && !sel.acted) {
    const reach = sel.moved ? null : reachable(state, sel);
    if (reach && reach.has(`${x},${y}`)) {
      if (moveUnit(state, sel, x, y)) { beep(state, 'move'); return true; }
    }
  }
  // Click empty space: deselect.
  state.selectedId = null; state.skillMode = null;
  return false;
}

export function handleCanvasClick(state, px, py) {
  const btn = hitButton(state, px, py);
  if (btn) return handleButton(state, btn);
  const tile = tileFromPixel(px, py);
  if (tile) return handleTileClick(state, tile.x, tile.y);
  return false;
}

export function hoverButtonId(state, px, py) {
  for (const b of buttonsFor(state)) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b.id;
  }
  return null;
}

export function handleKey(state, key) {
  if (key === 'm' || key === 'M') { state.muted = !state.muted; return true; }
  if (state.screen === 'title' && (key === 'Enter' || key === ' ')) { state.screen = 'play'; return true; }
  if (state.screen === 'victory' && key === 'Enter') { loadMap(state, state.mapIndex + 1); return true; }
  if (state.screen === 'defeat' && key === 'Enter') { loadMap(state, state.mapIndex); return true; }
  if (state.screen === 'campaign-win' && key === 'Enter') { const s = newCampaign(state.seed); Object.assign(state, s); return true; }
  if (state.screen !== 'play') return false;
  if (key === 'Escape') { state.selectedId = null; state.skillMode = null; return true; }
  if (key === 'r' || key === 'R') { loadMap(state, state.mapIndex); return true; }
  if (state.phase !== 'player') return false;
  if (key === 'e' || key === 'E') { endPlayerPhase(state); return true; }
  if (key === 'Tab') {
    const alive = playersAlive(state).filter((u) => !u.acted);
    const list = alive.length ? alive : playersAlive(state);
    if (list.length === 0) return false;
    const cur = list.findIndex((u) => u.id === state.selectedId);
    const next = list[(cur + 1) % list.length];
    state.selectedId = next.id; state.skillMode = null;
    return true;
  }
  if (key.startsWith('Arrow')) {
    const c = state.cursor;
    if (key === 'ArrowUp') c.y = Math.max(0, c.y - 1);
    if (key === 'ArrowDown') c.y = Math.min(ROWS - 1, c.y + 1);
    if (key === 'ArrowLeft') c.x = Math.max(0, c.x - 1);
    if (key === 'ArrowRight') c.x = Math.min(COLS - 1, c.x + 1);
    state.hover = { ...c };
    return true;
  }
  if (key === 'Enter' || key === ' ') {
    return handleTileClick(state, state.cursor.x, state.cursor.y);
  }
  return false;
}

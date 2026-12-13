// Garda Senja — entry: game loop, input wiring, ?shot= scenes for screenshots.
import { newCampaign, stepEnemy, reachable } from './world.js';
import { draw, buttonsFor } from './render.js';
import { handleCanvasClick, handleKey, tileFromPixel, hoverButtonId, beep } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shot = params.get('shot');
const state = newCampaign(seed);
const statusEl = document.getElementById('status');

const ui = { hoverTile: null, pathTiles: null, hoverButton: null };

function setStatus(text) { if (statusEl) statusEl.textContent = text; }

let lastScreen = state.screen;
function afterAction() {
  if (state.screen === 'victory' && lastScreen !== 'victory') beep(state, 'win');
  if (state.screen === 'campaign-win' && lastScreen !== 'campaign-win') beep(state, 'win');
  lastScreen = state.screen;
  const sel = state.units.find((u) => u.id === state.selectedId);
  setStatus(sel ? `${sel.type} dipilih` : `Map ${state.mapIndex + 1}, ronde ${state.round}`);
}

if (shot) {
  // Deterministic screenshot scene: stage it, draw once, signal readiness.
  stageShot(shot, state);
  draw(ctx, state, ui);
  afterAction();
  window.__game = { state };
  window.__shotReady = true;
} else {
  // Interactive game.
  let last = performance.now();
  let enemyTimer = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const f of state.floaters) f.t += dt;
    state.floaters = state.floaters.filter((f) => f.t < 1.1);
    if (state.phase === 'enemy' && state.screen === 'play') {
      enemyTimer += dt;
      if (enemyTimer > 0.45) { enemyTimer = 0; stepEnemy(state); afterAction(); }
    }
    draw(ctx, state, ui);
    requestAnimationFrame(frame);
  }

  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const px = (ev.clientX - rect.left) * (canvas.width / rect.width);
    const py = (ev.clientY - rect.top) * (canvas.height / rect.height);
    handleCanvasClick(state, px, py);
    afterAction();
  });
  canvas.addEventListener('mousemove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const px = (ev.clientX - rect.left) * (canvas.width / rect.width);
    const py = (ev.clientY - rect.top) * (canvas.height / rect.height);
    const tile = tileFromPixel(px, py);
    ui.hoverTile = tile;
    if (tile) state.hover = tile;
    ui.hoverButton = hoverButtonId(state, px, py);
    const sel = state.units.find((u) => u.id === state.selectedId);
    if (sel && tile && !sel.acted && !sel.moved) {
      const reach = reachable(state, sel);
      ui.pathTiles = reach.get(`${tile.x},${tile.y}`) || null;
    } else ui.pathTiles = null;
  });
  window.addEventListener('keydown', (ev) => {
    if (['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(ev.key)) ev.preventDefault();
    handleKey(state, ev.key);
    afterAction();
  });

  window.__game = { state };
  window.__shotReady = true;
  requestAnimationFrame(frame);
}

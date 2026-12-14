// Garda Senja — render: all canvas drawing. Bright, high-contrast, vector icons (no emoji,
// so headless Chrome renders identically). 1280x720.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, CANVAS_W, CANVAS_H, MAPS, PLAYER_TYPES, ENEMY_TYPES, TERRAIN } from './config.js';
import { defOf, playersAlive, enemiesAlive, reachable, attackRangeTiles, selectedUnit, unitAt } from './world.js';

const FONT = (px, bold) => `${bold ? 'bold ' : ''}${px}px system-ui, "DejaVu Sans", sans-serif`;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function tileXY(x, y) { return { px: BOARD_X + x * TILE, py: BOARD_Y + y * TILE }; }

// ---- unit icons (vector) ----
function drawIcon(ctx, type, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.lineJoin = 'round';
  if (type === 'knight') { // sword
    ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(0, r * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.45, r * 0.15); ctx.lineTo(r * 0.45, r * 0.15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.35, -r * 0.55); ctx.lineTo(0, -r * 0.95); ctx.lineTo(r * 0.35, -r * 0.55); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, r * 0.62, r * 0.16, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'archer') { // bow
    ctx.beginPath(); ctx.arc(-r * 0.25, 0, r * 0.8, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.25 + r * 0.8 * Math.cos(-Math.PI * 0.45), -r * 0.8 * Math.sin(Math.PI * 0.45));
    ctx.lineTo(-r * 0.25 + r * 0.8 * Math.cos(Math.PI * 0.45), r * 0.8 * Math.sin(Math.PI * 0.45)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.7, 0); ctx.lineTo(r * 0.55, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(r * 0.55, 0); ctx.lineTo(r * 0.25, -r * 0.18); ctx.moveTo(r * 0.55, 0); ctx.lineTo(r * 0.25, r * 0.18); ctx.stroke();
  } else if (type === 'mage') { // flame
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.bezierCurveTo(r * 0.55, -r * 0.3, r * 0.7, r * 0.1, r * 0.45, r * 0.55);
    ctx.bezierCurveTo(r * 0.2, r * 0.85, -r * 0.2, r * 0.85, -r * 0.45, r * 0.55);
    ctx.bezierCurveTo(-r * 0.7, r * 0.1, -r * 0.55, -r * 0.3, 0, -r * 0.9);
    ctx.fill();
  } else if (type === 'healer') { // cross
    ctx.fillRect(-r * 0.22, -r * 0.8, r * 0.44, r * 1.6);
    ctx.fillRect(-r * 0.8, -r * 0.22, r * 1.6, r * 0.44);
  } else if (type === 'shade' || type === 'brute') { // shadow blob with eyes
    ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.1, r * 0.14, 0, Math.PI * 2); ctx.arc(r * 0.3, -r * 0.1, r * 0.14, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'darkarcher') {
    ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-r * 0.2, 0, r * 0.7, -Math.PI * 0.4, Math.PI * 0.4); ctx.stroke();
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.15, r * 0.12, 0, Math.PI * 2); ctx.arc(r * 0.3, -r * 0.15, r * 0.12, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'boss') { // crown
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, r * 0.5); ctx.lineTo(-r * 0.8, -r * 0.2); ctx.lineTo(-r * 0.4, r * 0.1);
    ctx.lineTo(0, -r * 0.7); ctx.lineTo(r * 0.4, r * 0.1); ctx.lineTo(r * 0.8, -r * 0.2); ctx.lineTo(r * 0.8, r * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(0, -r * 0.7, r * 0.12, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---- buttons (shared with input.js) ----
export function buttonsFor(state) {
  const btns = [];
  if (state.screen === 'title') {
    btns.push({ id: 'start', x: 440, y: 540, w: 400, h: 64, label: 'START THE BATTLE' });
    return btns;
  }
  if (state.screen === 'victory') {
    btns.push({ id: 'next', x: 440, y: 480, w: 400, h: 60, label: `NEXT: MAP ${state.mapIndex + 2}` });
    btns.push({ id: 'restart', x: 440, y: 552, w: 400, h: 44, label: 'REPLAY THIS MAP' });
    return btns;
  }
  if (state.screen === 'defeat') {
    btns.push({ id: 'retry', x: 440, y: 480, w: 400, h: 60, label: 'TRY AGAIN' });
    return btns;
  }
  if (state.screen === 'campaign-win') {
    btns.push({ id: 'again', x: 440, y: 480, w: 400, h: 60, label: 'PLAY AGAIN FROM MAP 1' });
    return btns;
  }
  // play screen
  btns.push({ id: 'endturn', x: 24, y: 608, w: 190, h: 48, label: 'END TURN (E)' });
  btns.push({ id: 'restart', x: 228, y: 608, w: 150, h: 48, label: 'RESTART (R)' });
  btns.push({ id: 'mute', x: 392, y: 608, w: 120, h: 48, label: state.muted ? 'SOUND: OFF' : 'SOUND: ON' });
  const sel = selectedUnit(state);
  if (sel && state.phase === 'player' && !sel.acted) {
    const def = defOf(sel);
    btns.push({ id: 'skill', x: 700, y: 296, w: 268, h: 44, label: `${def.skillName}${sel.cooldown > 0 ? ` (${sel.cooldown})` : ''}`, disabled: sel.cooldown > 0 });
    btns.push({ id: 'wait', x: 980, y: 296, w: 264, h: 44, label: 'WAIT' });
  }
  return btns;
}

function drawButton(ctx, b, hover) {
  ctx.save();
  ctx.globalAlpha = b.disabled ? 0.45 : 1;
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fillStyle = hover ? '#f59e0b' : '#1e293b';
  ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = hover ? '#fde68a' : '#64748b'; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = FONT(15, true);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.restore();
}

// ---- main draw ----
export function draw(ctx, state, ui) {
  // warm dusk sky
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#1e1b4b'); sky.addColorStop(0.45, '#7c2d12'); sky.addColorStop(1, '#451a03');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // setting sun
  ctx.save();
  ctx.fillStyle = '#fb923c';
  ctx.beginPath(); ctx.arc(1120, 130, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fdba74';
  ctx.beginPath(); ctx.arc(1120, 130, 30, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (state.screen === 'title') { drawTitle(ctx, state); return; }
  drawTopBar(ctx, state);
  drawBoard(ctx, state, ui);
  drawSidePanel(ctx, state, ui);
  drawBottomBar(ctx, state, ui);
  if (state.screen === 'victory' || state.screen === 'defeat' || state.screen === 'campaign-win') drawEndOverlay(ctx, state, ui);
}

function drawTopBar(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, 64);
  ctx.fillStyle = '#fbbf24';
  ctx.font = FONT(22, true); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('GARDA SENJA', 24, 22);
  const map = MAPS[state.mapIndex];
  ctx.fillStyle = '#e2e8f0';
  ctx.font = FONT(15, false);
  ctx.fillText(`Map ${state.mapIndex + 1}/5 — ${map.name}  •  ${map.objective}  •  Round ${state.round}  •  Score ${state.totalScore}`, 24, 48);

  // turn order bar (right side)
  const order = [...playersAlive(state), ...enemiesAlive(state)];
  const activeId = activeUnitId(state);
  ctx.fillStyle = '#94a3b8'; ctx.font = FONT(12, true); ctx.textAlign = 'left';
  ctx.fillText('TURN ORDER', 700, 14);
  let x = 800;
  for (const u of order) {
    const def = defOf(u);
    const active = u.id === activeId;
    const r = active ? 19 : 15;
    const cy = 38;
    ctx.save();
    if (u.acted && u.side === 'player') ctx.globalAlpha = 0.45;
    ctx.beginPath(); ctx.arc(x + r, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = def.color; ctx.fill();
    ctx.lineWidth = active ? 4 : 2; ctx.strokeStyle = active ? '#fbbf24' : '#e2e8f0'; ctx.stroke();
    drawIcon(ctx, u.type, x + r, cy, r * 0.62);
    // mini HP
    ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 2, cy + r + 2, r * 2 - 4, 4);
    ctx.fillStyle = u.hp / u.maxHp > 0.3 ? '#4ade80' : '#f87171';
    ctx.fillRect(x + 2, cy + r + 2, (r * 2 - 4) * (u.hp / u.maxHp), 4);
    ctx.restore();
    x += r * 2 + 6;
  }
  ctx.restore();
}

function activeUnitId(state) {
  if (state.phase === 'enemy') return state.enemyQueue[0] ?? null;
  const sel = selectedUnit(state);
  if (sel) return sel.id;
  const first = playersAlive(state).find((u) => !u.acted);
  return first ? first.id : null;
}

function drawBoard(ctx, state, ui) {
  ctx.save();
  // board frame
  rr(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12);
  ctx.fillStyle = 'rgba(2,6,23,0.55)'; ctx.fill();

  const sel = selectedUnit(state);
  let moveSet = null; let atkSet = null;
  if (sel && state.phase === 'player' && !sel.acted && state.screen === 'play') {
    moveSet = sel.moved ? new Map() : reachable(state, sel);
    atkSet = new Set(attackRangeTiles(state, sel).map((t) => `${t.x},${t.y}`));
  }

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const { px, py } = tileXY(x, y);
      const code = state.terrain[y][x];
      const odd = (x + y) % 2 === 0;
      ctx.fillStyle = code === '~' ? '#38bdf8' : code === '#' ? '#78716c' : code === 'F' ? (odd ? '#2f7d32' : '#2a6e2d') : (odd ? '#65a30d' : '#5b8c0b');
      ctx.fillRect(px, py, TILE, TILE);
      if (code === '~') {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px + 10, py + 22); ctx.quadraticCurveTo(px + 22, py + 16, px + 32, py + 22); ctx.quadraticCurveTo(px + 42, py + 28, px + 54, py + 22); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px + 10, py + 42); ctx.quadraticCurveTo(px + 22, py + 36, px + 32, py + 42); ctx.quadraticCurveTo(px + 42, py + 48, px + 54, py + 42); ctx.stroke();
      } else if (code === 'F') {
        ctx.fillStyle = '#14532d';
        ctx.beginPath(); ctx.moveTo(px + 32, py + 10); ctx.lineTo(px + 52, py + 44); ctx.lineTo(px + 12, py + 44); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#78350f'; ctx.fillRect(px + 28, py + 44, 8, 10);
      } else if (code === '#') {
        ctx.fillStyle = '#57534e';
        ctx.beginPath(); ctx.moveTo(px + 12, py + 52); ctx.lineTo(px + 22, py + 16); ctx.lineTo(px + 42, py + 12); ctx.lineTo(px + 54, py + 52); ctx.closePath(); ctx.fill();
      }
      // highlights
      const key = `${x},${y}`;
      if (moveSet && moveSet.has(key)) {
        ctx.fillStyle = 'rgba(59,130,246,0.45)'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 2; ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
      }
      if (atkSet && atkSet.has(key)) {
        const occ = unitAt(state, x, y);
        ctx.fillStyle = occ && occ.side === 'enemy' ? 'rgba(239,68,68,0.65)' : 'rgba(239,68,68,0.42)';
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
        if (occ && occ.side === 'enemy') {
          ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(px + 12, py + 12); ctx.lineTo(px + TILE - 12, py + TILE - 12);
          ctx.moveTo(px + TILE - 12, py + 12); ctx.lineTo(px + 12, py + TILE - 12); ctx.stroke();
        }
      }
      // skill target preview (mage blast 3x3 / heal range)
      if (sel && state.skillMode === 'blast' && state.hover && Math.abs(state.hover.x - x) <= 1 && Math.abs(state.hover.y - y) <= 1) {
        ctx.fillStyle = 'rgba(249,115,22,0.4)'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      }
      // hover path dots
      if (ui.hoverTile && ui.pathTiles && ui.pathTiles.some((t) => t.x === x && t.y === y)) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 5, 0, Math.PI * 2); ctx.fill();
      }
      // cursor (keyboard)
      if (state.cursor && state.cursor.x === x && state.cursor.y === y && state.screen === 'play') {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }

  // units
  for (const u of state.units) {
    const { px, py } = tileXY(u.x, u.y);
    const cx = px + TILE / 2, cy = py + TILE / 2;
    const def = defOf(u);
    const isSel = sel && sel.id === u.id;
    const r = u.type === 'boss' ? 26 : 22;
    ctx.save();
    if (u.acted && u.side === 'player') ctx.globalAlpha = 0.55;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.85, r * 0.8, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    // token
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = def.color; ctx.fill();
    ctx.lineWidth = isSel ? 4 : 2.5;
    ctx.strokeStyle = isSel ? '#fbbf24' : u.side === 'player' ? '#dbeafe' : '#fca5a5';
    ctx.stroke();
    if (u.shield > 0) {
      ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
      ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 2.5; ctx.stroke();
    }
    drawIcon(ctx, u.type, cx, cy, r * 0.72);
    // HP bar
    ctx.fillStyle = '#0f172a'; ctx.fillRect(cx - 24, cy - r - 12, 48, 7);
    ctx.fillStyle = u.hp / u.maxHp > 0.3 ? '#4ade80' : '#f87171';
    ctx.fillRect(cx - 24, cy - r - 12, 48 * (u.hp / u.maxHp), 7);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1; ctx.strokeRect(cx - 24, cy - r - 12, 48, 7);
    ctx.fillStyle = '#fff'; ctx.font = FONT(11, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${u.hp}`, cx, cy - r - 16);
    ctx.restore();
  }

  // floaters
  for (const f of state.floaters) {
    const { px, py } = tileXY(f.x, f.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1);
    ctx.fillStyle = f.color; ctx.font = FONT(20, true); ctx.textAlign = 'center';
    ctx.fillText(f.text, px + TILE / 2, py + 8 - f.t * 34);
    ctx.restore();
  }
  ctx.restore();
}

function drawSidePanel(ctx, state, ui) {
  const X = 688, W = 568;
  ctx.save();
  rr(ctx, X, 76, W, 512, 12);
  ctx.fillStyle = 'rgba(2,6,23,0.72)'; ctx.fill();
  ctx.fillStyle = '#fbbf24'; ctx.font = FONT(14, true); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('SELECTED UNIT', X + 16, 100);

  const sel = selectedUnit(state);
  if (sel) {
    const def = defOf(sel);
    // portrait
    ctx.beginPath(); ctx.arc(X + 52, 152, 32, 0, Math.PI * 2);
    ctx.fillStyle = def.color; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fbbf24'; ctx.stroke();
    drawIcon(ctx, sel.type, X + 52, 152, 22);
    ctx.fillStyle = '#fff'; ctx.font = FONT(20, true);
    ctx.fillText(def.name, X + 100, 142);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(14, false);
    const role = { knight: 'Front-line knight', archer: 'Long-range archer', mage: 'Area fire mage', healer: 'Ally healer' }[sel.type] || '';
    ctx.fillText(role, X + 100, 166);
    // HP bar
    ctx.fillStyle = '#0f172a'; ctx.fillRect(X + 100, 178, 220, 12);
    ctx.fillStyle = sel.hp / sel.maxHp > 0.3 ? '#4ade80' : '#f87171';
    ctx.fillRect(X + 100, 178, 220 * (sel.hp / sel.maxHp), 12);
    ctx.fillStyle = '#fff'; ctx.font = FONT(13, true);
    ctx.fillText(`HP ${sel.hp}/${sel.maxHp}`, X + 330, 189);
    // stats
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(15, false);
    ctx.fillText(`Move ${def.move}   Range ${def.range}   Damage ${def.dmg}   Terrain defence +${(TERRAIN[state.terrain[sel.y]?.[sel.x]]?.def || 0) + (sel.shield > 0 ? 2 : 0)}`, X + 16, 222);
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(14, true);
    ctx.fillText(`Skill: ${def.skillName}`, X + 16, 250);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(14, false);
    ctx.fillText(def.skillDesc, X + 16, 272);
    // Threat forecast: who this unit can hit now, who can reach it next turn.
    const foes = enemiesAlive(state);
    const dist = (u) => Math.abs(u.x - sel.x) + Math.abs(u.y - sel.y);
    const targets = foes.filter((u) => dist(u) <= def.range).length;
    const threats = foes.filter((u) => { const d = defOf(u); return dist(u) <= d.move + d.range; }).length;
    ctx.fillStyle = threats > 0 ? '#fca5a5' : '#86efac'; ctx.font = FONT(14, true);
    ctx.fillText(`Targets in range: ${targets}   •   Enemies that can reach ${def.name}: ${threats}`, X + 16, 292);
    if (sel.cooldown > 0) { ctx.fillStyle = '#f87171'; ctx.fillText(`Cooldown: ${sel.cooldown} round(s)`, X + 430, 292); }
    if (sel.shield > 0) { ctx.fillStyle = '#60a5fa'; ctx.fillText('Shield active', X + 430, 272); }
    if (sel.acted) { ctx.fillStyle = '#94a3b8'; ctx.fillText('Already acted', X + 430, 272); }
  } else {
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(15, false);
    ctx.fillText('Click a Guardian unit to select it.', X + 16, 140);
    ctx.fillText('Blue tiles: move. Red tiles with an enemy:', X + 16, 164);
    ctx.fillText('attack. Forest gives +1 defence.', X + 16, 188);
    const hov = state.hover;
    if (hov) {
      const t = state.terrain[hov.y]?.[hov.x];
      const occ = unitAt(state, hov.x, hov.y);
      ctx.fillStyle = '#fbbf24'; ctx.font = FONT(14, true);
      ctx.fillText(`Tile (${hov.x + 1},${hov.y + 1}) — ${t ? TERRAIN[t].name : ''}`, X + 16, 232);
      if (occ) {
        const d = defOf(occ);
        ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(14, false);
        ctx.fillText(`${d.name} — HP ${occ.hp}/${occ.maxHp}, dmg ${d.dmg}`, X + 16, 256);
      }
    }
  }

  // log
  ctx.fillStyle = '#fbbf24'; ctx.font = FONT(14, true);
  ctx.fillText('BATTLE LOG', X + 16, 372);
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(X + 16, 382); ctx.lineTo(X + W - 16, 382); ctx.stroke();
  ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(13, false);
  const lines = state.log.slice(-7);
  lines.forEach((line, i) => {
    ctx.fillText(line.slice(0, 72), X + 16, 404 + i * 20);
  });

  // objective box
  rr(ctx, X + 16, 540, W - 32, 36, 8);
  ctx.fillStyle = '#7c2d12'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = FONT(14, true);
  const map = MAPS[state.mapIndex];
  ctx.fillText(`Objective: ${map.objective} — Enemies left: ${enemiesAlive(state).length}`, X + 28, 563);
  ctx.restore();
}

function drawBottomBar(ctx, state, ui) {
  ctx.save();
  for (const b of buttonsFor(state)) {
    if (b.id === 'skill' || b.id === 'wait') continue; // drawn with panel
    drawButton(ctx, b, ui.hoverButton === b.id);
  }
  // skill/wait buttons (in side panel area)
  for (const b of buttonsFor(state)) {
    if (b.id === 'skill' || b.id === 'wait') drawButton(ctx, b, ui.hoverButton === b.id);
  }
  ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(13, false); ctx.textAlign = 'left';
  ctx.fillText('Mouse: click unit / tile  •  Tab: switch unit  •  Enter: select/confirm  •  E: end turn  •  M: sound', 24, 676);
  if (state.phase === 'enemy') {
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(16, true);
    ctx.fillText('Shade turn...', 560, 634);
  } else if (state.skillMode) {
    ctx.fillStyle = '#fb923c'; ctx.font = FONT(16, true);
    ctx.fillText('Choose a skill target (right-click / Esc to cancel)', 560, 634);
  }
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.save();
  // dimmed board behind
  ctx.globalAlpha = 0.35;
  drawBoard(ctx, state, { hoverTile: null, pathTiles: null, hoverButton: null });
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(2,6,23,0.62)'; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24'; ctx.font = FONT(84, true);
  ctx.fillText('GARDA SENJA', CANVAS_W / 2, 190);
  ctx.fillStyle = '#fdba74'; ctx.font = FONT(24, false);
  ctx.fillText('Turn-based tactics: defend the last village from the Shade horde', CANVAS_W / 2, 240);
  ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(18, false);
  ctx.fillText('5 campaign maps  •  4 unique heroes  •  enemy AI  •  final boss: the Shadow King', CANVAS_W / 2, 290);
  ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(16, false);
  ctx.fillText('Map 1 First Dusk  •  Map 2 Whispering Forest  •  Map 3 Shadow River  •  Map 4 Stone Fortress  •  Map 5 Throne', CANVAS_W / 2, 330);
  ctx.fillStyle = '#94a3b8'; ctx.font = FONT(15, false);
  ctx.fillText('Click a unit to select it — blue tiles move, red tiles attack — clear every map.', CANVAS_W / 2, 380);
  ctx.fillText('Keyboard: Tab switch unit, Enter confirm, E end turn, R restart, M sound.', CANVAS_W / 2, 408);
  for (const b of buttonsFor(state)) drawButton(ctx, b, false);
  ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(14, false);
  ctx.fillText('An original game by Akun 3 — Garda Senja — for the make.fun bounty', CANVAS_W / 2, 640);
  ctx.restore();
}

function drawEndOverlay(ctx, state, ui) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,6,23,0.72)'; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  rr(ctx, 340, 110, 600, 350, 16);
  ctx.fillStyle = '#0f172a'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#fbbf24'; ctx.stroke();
  ctx.textAlign = 'center';
  if (state.screen === 'victory') {
    ctx.fillStyle = '#4ade80'; ctx.font = FONT(44, true);
    ctx.fillText('MAP CLEARED!', CANVAS_W / 2, 200);
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(20, false);
    ctx.fillText(`${MAPS[state.mapIndex].name} has been defended.`, CANVAS_W / 2, 250);
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(22, true);
    ctx.fillText(`Map score: ${state.mapScore}   •   Total score: ${state.totalScore}`, CANVAS_W / 2, 300);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(16, false);
    ctx.fillText(`Enemies defeated: ${state.mapKills}  •  Rounds: ${state.round}`, CANVAS_W / 2, 340);
    ctx.fillText('The next map is harder — plan your formation.', CANVAS_W / 2, 380);
  } else if (state.screen === 'campaign-win') {
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(40, true);
    ctx.fillText('TOTAL VICTORY!', CANVAS_W / 2, 200);
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(20, false);
    ctx.fillText('The Shadow King has fallen. The last village is safe — dusk is bright again.', CANVAS_W / 2, 250);
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(24, true);
    ctx.fillText(`Total score: ${state.totalScore}`, CANVAS_W / 2, 310);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(16, false);
    ctx.fillText(`Total enemies defeated: ${state.kills}`, CANVAS_W / 2, 350);
  } else {
    ctx.fillStyle = '#f87171'; ctx.font = FONT(44, true);
    ctx.fillText('THE VILLAGE HAS FALLEN...', CANVAS_W / 2, 200);
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(20, false);
    ctx.fillText('Every Guardian has fallen. The Shades swallow the dusk.', CANVAS_W / 2, 250);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(16, false);
    ctx.fillText('Reform your line and try again — forest gives +1 defence.', CANVAS_W / 2, 300);
  }
  for (const b of buttonsFor(state)) drawButton(ctx, b, ui.hoverButton === b.id);
  ctx.restore();
}

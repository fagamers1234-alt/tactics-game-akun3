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
    btns.push({ id: 'start', x: 440, y: 540, w: 400, h: 64, label: 'MULAI BERTEMPUR' });
    return btns;
  }
  if (state.screen === 'victory') {
    btns.push({ id: 'next', x: 440, y: 480, w: 400, h: 60, label: `LANJUT MAP ${state.mapIndex + 2}` });
    btns.push({ id: 'restart', x: 440, y: 552, w: 400, h: 44, label: 'ULANGI MAP INI' });
    return btns;
  }
  if (state.screen === 'defeat') {
    btns.push({ id: 'retry', x: 440, y: 480, w: 400, h: 60, label: 'COBA LAGI' });
    return btns;
  }
  if (state.screen === 'campaign-win') {
    btns.push({ id: 'again', x: 440, y: 480, w: 400, h: 60, label: 'MAIN LAGI DARI MAP 1' });
    return btns;
  }
  // play screen
  btns.push({ id: 'endturn', x: 24, y: 608, w: 190, h: 48, label: 'AKHIRI GILIRAN (E)' });
  btns.push({ id: 'restart', x: 228, y: 608, w: 150, h: 48, label: 'RESTART (R)' });
  btns.push({ id: 'mute', x: 392, y: 608, w: 120, h: 48, label: state.muted ? 'SUARA: OFF' : 'SUARA: ON' });
  const sel = selectedUnit(state);
  if (sel && state.phase === 'player' && !sel.acted) {
    const def = defOf(sel);
    btns.push({ id: 'skill', x: 700, y: 296, w: 268, h: 44, label: `${def.skillName}${sel.cooldown > 0 ? ` (${sel.cooldown})` : ''}`, disabled: sel.cooldown > 0 });
    btns.push({ id: 'wait', x: 980, y: 296, w: 264, h: 44, label: 'TUNGGU' });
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
  ctx.fillText(`Map ${state.mapIndex + 1}/5 — ${map.name}  •  ${map.objective}  •  Ronde ${state.round}  •  Skor ${state.totalScore}`, 24, 48);

  // turn order bar (right side)
  const order = [...playersAlive(state), ...enemiesAlive(state)];
  const activeId = activeUnitId(state);
  ctx.fillStyle = '#94a3b8'; ctx.font = FONT(12, true); ctx.textAlign = 'left';
  ctx.fillText('GILIRAN', 700, 14);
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
  ctx.fillText('UNIT TERPILIH', X + 16, 100);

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
    const role = { knight: 'Ksatria garis depan', archer: 'Penembak jarak jauh', mage: 'Penyihir area', healer: 'Penyembuh sekutu' }[sel.type] || '';
    ctx.fillText(role, X + 100, 166);
    // HP bar
    ctx.fillStyle = '#0f172a'; ctx.fillRect(X + 100, 178, 220, 12);
    ctx.fillStyle = sel.hp / sel.maxHp > 0.3 ? '#4ade80' : '#f87171';
    ctx.fillRect(X + 100, 178, 220 * (sel.hp / sel.maxHp), 12);
    ctx.fillStyle = '#fff'; ctx.font = FONT(13, true);
    ctx.fillText(`HP ${sel.hp}/${sel.maxHp}`, X + 330, 189);
    // stats
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(15, false);
    ctx.fillText(`Gerak ${def.move}   Jangkauan ${def.range}   Damage ${def.dmg}   Pertahanan +${0}`, X + 16, 222);
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(14, true);
    ctx.fillText(`Skill: ${def.skillName}`, X + 16, 250);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(14, false);
    ctx.fillText(def.skillDesc, X + 16, 272);
    if (sel.cooldown > 0) { ctx.fillStyle = '#f87171'; ctx.fillText(`Cooldown: ${sel.cooldown} ronde`, X + 16, 292); }
    if (sel.shield > 0) { ctx.fillStyle = '#60a5fa'; ctx.fillText('Perisai aktif (+2 pertahanan)', X + 16, 292); }
    if (sel.acted) { ctx.fillStyle = '#94a3b8'; ctx.fillText('Unit ini sudah beraksi ronde ini.', X + 16, 292); }
  } else {
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(15, false);
    ctx.fillText('Klik unit Garda (biru) untuk memilihnya.', X + 16, 140);
    ctx.fillText('Klik tile biru untuk bergerak, tile merah', X + 16, 164);
    ctx.fillText('dengan musuh untuk menyerang.', X + 16, 188);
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
  ctx.fillText('LOG PERTEMPURAN', X + 16, 372);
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
  ctx.fillText(`Tujuan: ${map.objective} — Musuh tersisa: ${enemiesAlive(state).length}`, X + 28, 563);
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
  ctx.fillText('Mouse: klik unit / tile  •  Tab: ganti unit  •  Enter: pilih/konfirmasi  •  E: akhiri giliran  •  M: suara', 24, 676);
  if (state.phase === 'enemy') {
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(16, true);
    ctx.fillText('Giliran Bayangan...', 560, 634);
  } else if (state.skillMode) {
    ctx.fillStyle = '#fb923c'; ctx.font = FONT(16, true);
    ctx.fillText('Pilih target skill (klik kanan / Esc untuk batal)', 560, 634);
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
  ctx.fillText('Taktik turn-based: pertahankan desa terakhir dari gerombolan Bayangan', CANVAS_W / 2, 240);
  ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(18, false);
  ctx.fillText('5 map kampanye  •  4 pahlawan unik  •  AI musuh  •  Bos terakhir: Raja Bayang', CANVAS_W / 2, 290);
  ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(16, false);
  ctx.fillText('Map 1 Senja Pertama  •  Map 2 Hutan Berbisik  •  Map 3 Sungai Bayang  •  Map 4 Benteng Batu  •  Map 5 Tahta Raja Bayang', CANVAS_W / 2, 330);
  ctx.fillStyle = '#94a3b8'; ctx.font = FONT(15, false);
  ctx.fillText('Klik unit untuk memilih — tile biru = gerak, tile merah = serang — kalahkan semua musuh di tiap map.', CANVAS_W / 2, 380);
  ctx.fillText('Keyboard: Tab ganti unit, Enter konfirmasi, E akhiri giliran, R restart, M suara.', CANVAS_W / 2, 408);
  for (const b of buttonsFor(state)) drawButton(ctx, b, false);
  ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(14, false);
  ctx.fillText('Game orisinal Akun 3 — Garda Senja — untuk bounty make.fun', CANVAS_W / 2, 640);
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
    ctx.fillText('MAP SELESAI!', CANVAS_W / 2, 200);
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(20, false);
    ctx.fillText(`${MAPS[state.mapIndex].name} berhasil dipertahankan.`, CANVAS_W / 2, 250);
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(22, true);
    ctx.fillText(`Skor map: ${state.mapScore}   •   Skor total: ${state.totalScore}`, CANVAS_W / 2, 300);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(16, false);
    ctx.fillText(`Musuh dikalahkan: ${state.mapKills}  •  Ronde: ${state.round}`, CANVAS_W / 2, 340);
    ctx.fillText('Map berikutnya lebih berat — siapkan strategimu.', CANVAS_W / 2, 380);
  } else if (state.screen === 'campaign-win') {
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(40, true);
    ctx.fillText('KEMENANGAN TOTAL!', CANVAS_W / 2, 200);
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(20, false);
    ctx.fillText('Raja Bayang kalah. Desa terakhir selamat — senja kembali cerah.', CANVAS_W / 2, 250);
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(24, true);
    ctx.fillText(`Skor total: ${state.totalScore}`, CANVAS_W / 2, 310);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(16, false);
    ctx.fillText(`Total musuh dikalahkan: ${state.kills}`, CANVAS_W / 2, 350);
  } else {
    ctx.fillStyle = '#f87171'; ctx.font = FONT(44, true);
    ctx.fillText('DESA JATUH...', CANVAS_W / 2, 200);
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(20, false);
    ctx.fillText('Semua Garda gugur. Bayangan menelan senja.', CANVAS_W / 2, 250);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(16, false);
    ctx.fillText('Atur ulang formasi dan coba lagi — hutan memberi +1 pertahanan.', CANVAS_W / 2, 300);
  }
  for (const b of buttonsFor(state)) drawButton(ctx, b, ui.hoverButton === b.id);
  ctx.restore();
}

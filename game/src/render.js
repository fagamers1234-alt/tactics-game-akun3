// Garda Senja — render: painted dusk battlefield, distinct hero silhouettes,
// a range overlay that never hides the board. Canvas 1280x720, no assets.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, CANVAS_W, CANVAS_H, MAPS, TERRAIN } from './config.js';
import { defOf, playersAlive, enemiesAlive, reachable, attackRangeTiles, selectedUnit, unitAt, forecastDamage, enemyIntent, manhattan, damageOf, rangeOf } from './world.js';

const FONT = (px, bold) => `${bold ? 'bold ' : ''}${px}px system-ui, "DejaVu Sans", sans-serif`;
const tileXY = (x, y) => ({ px: BOARD_X + x * TILE, py: BOARD_Y + y * TILE });
// Deterministic speckle so every render of a tile is identical.
const hash = (x, y, n) => { let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0; h = (h ^ (h >> 13)) >>> 0; return (h % 1000) / 1000; };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---------- character silhouettes (each class reads at a glance) ----------
export function drawHeroFigure(ctx, type, cx, cy, s, def) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // cloak / body
  ctx.fillStyle = def.cloak || def.color;
  ctx.beginPath();
  ctx.moveTo(-13, 20); ctx.quadraticCurveTo(-15, -2, -7, -10);
  ctx.lineTo(7, -10); ctx.quadraticCurveTo(15, -2, 13, 20);
  ctx.quadraticCurveTo(0, 15, -13, 20); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  // belt + sash
  ctx.fillStyle = '#fbbf24'; ctx.fillRect(-9, 6, 18, 3);
  // head + hair
  ctx.fillStyle = def.skin || '#f2c79b';
  ctx.beginPath(); ctx.arc(0, -16, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = def.hair || '#3b2f2f';
  ctx.beginPath(); ctx.arc(0, -18.5, 7.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-7.5, -19, 3, type === 'archer' || type === 'healer' ? 12 : 5);
  ctx.fillRect(4.5, -19, 3, type === 'archer' || type === 'healer' ? 12 : 5);
  // eyes
  ctx.fillStyle = '#1f2937';
  ctx.beginPath(); ctx.arc(-2.6, -15.5, 1.1, 0, Math.PI * 2); ctx.arc(2.6, -15.5, 1.1, 0, Math.PI * 2); ctx.fill();
  if (type === 'knight') { // raised sword + shield
    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(11, -4); ctx.lineTo(19, -24); ctx.stroke();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(8, -9); ctx.lineTo(14, -3); ctx.stroke();
    ctx.fillStyle = '#93c5fd'; ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-19, -8); ctx.lineTo(-9, -8); ctx.lineTo(-9, 4);
    ctx.quadraticCurveTo(-14, 12, -19, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(-14, 0, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-3, -27, 6, 4); // plume base
  } else if (type === 'archer') { // bow + quiver
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(10, -6, 17, -Math.PI * 0.48, Math.PI * 0.48); ctx.stroke();
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(21.5, -18.5); ctx.lineTo(21.5, 6.5); ctx.stroke();
    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(2, -6); ctx.lineTo(22, -6); ctx.stroke();
    ctx.fillStyle = '#92400e'; ctx.save(); ctx.rotate(0.5); ctx.fillRect(-17, -14, 5, 15); ctx.restore();
  } else if (type === 'mage') { // pointed hat + flame staff
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath(); ctx.moveTo(-11, -20); ctx.lineTo(2, -38); ctx.lineTo(11, -20); ctx.closePath(); ctx.fill();
    ctx.fillRect(-13, -21, 26, 3.4);
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(14, -16); ctx.stroke();
    const flame = ctx.createRadialGradient(14, -21, 1, 14, -21, 9);
    flame.addColorStop(0, '#fef08a'); flame.addColorStop(0.55, '#f97316'); flame.addColorStop(1, 'rgba(220,38,38,0)');
    ctx.fillStyle = flame; ctx.beginPath(); ctx.arc(14, -21, 9, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'healer') { // hood + glowing cross staff
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, -16, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(14, -14); ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(11.5, -24, 5, 15); ctx.fillRect(8, -19.5, 12, 5);
  }
  ctx.restore();
}

export function drawShadeFigure(ctx, type, cx, cy, s, def) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const boss = type === 'boss', brute = type === 'brute';
  const w = boss ? 19 : brute ? 16 : 13, top = boss ? -26 : -20;
  // tattered shadow cloak
  const g = ctx.createLinearGradient(0, top, 0, 22);
  g.addColorStop(0, boss ? '#312e81' : def.color); g.addColorStop(1, '#0b0620');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-w, 21);
  ctx.lineTo(-w + 4, 14); ctx.lineTo(-w + 1, 18); ctx.lineTo(-6, 12);
  ctx.lineTo(0, 19); ctx.lineTo(6, 12); ctx.lineTo(w - 1, 18); ctx.lineTo(w - 4, 14);
  ctx.lineTo(w, 21);
  ctx.quadraticCurveTo(w, top + 8, 0, top);
  ctx.quadraticCurveTo(-w, top + 8, -w, 21);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(196,181,253,0.65)'; ctx.lineWidth = 1.6; ctx.stroke();
  // horns / crown
  if (boss) {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(-11, top + 3); ctx.lineTo(-11, top - 8); ctx.lineTo(-5, top - 1);
    ctx.lineTo(0, top - 12); ctx.lineTo(5, top - 1); ctx.lineTo(11, top - 8); ctx.lineTo(11, top + 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(0, top - 2, 2.6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = '#ddd6fe'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-8, top + 4); ctx.quadraticCurveTo(-14, top - 4, -12, top - 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, top + 4); ctx.quadraticCurveTo(14, top - 4, 12, top - 9); ctx.stroke();
  }
  // glowing eyes + jagged mouth
  ctx.fillStyle = boss ? '#f87171' : '#fde047';
  ctx.beginPath(); ctx.ellipse(-5, top + 13, 2.6, 3.4, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(5, top + 13, 2.6, 3.4, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(253,224,71,0.9)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, top + 21); ctx.lineTo(-3, top + 24); ctx.lineTo(0, top + 21);
  ctx.lineTo(3, top + 24); ctx.lineTo(6, top + 21); ctx.stroke();
  if (type === 'darkarcher') { // shadow bow
    ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(11, -4, 15, -Math.PI * 0.48, Math.PI * 0.48); ctx.stroke();
    ctx.strokeStyle = '#f5f3ff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(1, -4); ctx.lineTo(21, -4); ctx.stroke();
  }
  if (type === 'wraith') { // tattered cyan wings — the fast one reads instantly
    ctx.fillStyle = 'rgba(56,189,248,0.55)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 8, -8); ctx.quadraticCurveTo(side * 30, -22, side * 27, -2);
      ctx.quadraticCurveTo(side * 20, -6, side * 24, 6);
      ctx.quadraticCurveTo(side * 15, 0, side * 9, 8);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  if (type === 'cultist') { // pink hood + mending orb
    ctx.strokeStyle = '#f472b6'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, top + 13, 12, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke();
    const orb = ctx.createRadialGradient(17, -8, 1, 17, -8, 9);
    orb.addColorStop(0, '#fdf2f8'); orb.addColorStop(0.5, '#ec4899'); orb.addColorStop(1, 'rgba(219,39,119,0)');
    ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(17, -8, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(15.6, -13, 2.8, 10); ctx.fillRect(12, -9.4, 10, 2.8);
  }
  if (brute) { // claw arms
    ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 13, 2); ctx.lineTo(side * 20, 10); ctx.stroke();
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(side * 20, 10); ctx.lineTo(side * 23, 6);
      ctx.moveTo(side * 20, 10); ctx.lineTo(side * 24, 11); ctx.stroke(); ctx.lineWidth = 3;
    }
  }
  ctx.restore();
}

// ---------- buttons (shared with input.js) ----------
export function buttonsFor(state) {
  const btns = [];
  if (state.screen === 'title') { btns.push({ id: 'start', x: 440, y: 548, w: 400, h: 62, label: 'START THE BATTLE' }); return btns; }
  if (state.screen === 'victory') {
    btns.push({ id: 'next', x: 440, y: 486, w: 400, h: 58, label: `NEXT: MAP ${state.mapIndex + 2}` });
    btns.push({ id: 'restart', x: 440, y: 556, w: 400, h: 42, label: 'REPLAY THIS MAP' });
    return btns;
  }
  if (state.screen === 'defeat') { btns.push({ id: 'retry', x: 440, y: 486, w: 400, h: 58, label: 'TRY AGAIN' }); return btns; }
  if (state.screen === 'campaign-win') { btns.push({ id: 'again', x: 440, y: 486, w: 400, h: 58, label: 'PLAY AGAIN FROM MAP 1' }); return btns; }
  btns.push({ id: 'endturn', x: 24, y: 608, w: 190, h: 48, label: 'END TURN (E)' });
  btns.push({ id: 'restart', x: 228, y: 608, w: 150, h: 48, label: 'RESTART (R)' });
  btns.push({ id: 'mute', x: 392, y: 608, w: 120, h: 48, label: state.muted ? 'SOUND: OFF' : 'SOUND: ON' });
  const sel = selectedUnit(state);
  if (sel && state.phase === 'player' && !sel.acted) {
    const def = defOf(sel);
    btns.push({ id: 'skill', x: 704, y: 330, w: 262, h: 42, label: `${def.skillName}${sel.cooldown > 0 ? ` (${sel.cooldown})` : ''}`, disabled: sel.cooldown > 0 });
    btns.push({ id: 'wait', x: 978, y: 330, w: 262, h: 42, label: 'WAIT' });
  }
  return btns;
}

function drawButton(ctx, b, hover) {
  ctx.save(); ctx.globalAlpha = b.disabled ? 0.45 : 1;
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, hover ? '#f59e0b' : '#334155'); g.addColorStop(1, hover ? '#b45309' : '#0f172a');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = hover ? '#fde68a' : '#94a3b8'; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = FONT(15, true);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.restore();
}

// ---------- main draw ----------
export function draw(ctx, state, ui) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#171233'); sky.addColorStop(0.5, '#5b21b6'); sky.addColorStop(0.78, '#9a3412'); sky.addColorStop(1, '#431407');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // stars + low sun with glow, kept clear of the panel text
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 46; i++) ctx.fillRect(hash(i, 7, 1) * CANVAS_W, hash(i, 7, 2) * 150, 2, 2);
  const sun = ctx.createRadialGradient(1196, 660, 4, 1196, 660, 90);
  sun.addColorStop(0, 'rgba(253,186,116,0.95)'); sun.addColorStop(0.35, 'rgba(249,115,22,0.55)'); sun.addColorStop(1, 'rgba(249,115,22,0)');
  ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(1196, 660, 90, 0, Math.PI * 2); ctx.fill();
  if (state.screen === 'title') { drawTitle(ctx, state); return; }
  drawTopBar(ctx, state);
  drawBoard(ctx, state, ui);
  drawSidePanel(ctx, state, ui);
  drawBottomBar(ctx, state, ui);
  if (['victory', 'defeat', 'campaign-win'].includes(state.screen)) drawEndOverlay(ctx, state, ui);
}

function activeUnitId(state) {
  if (state.phase === 'enemy') return state.enemyQueue[0] ?? null;
  const sel = selectedUnit(state);
  if (sel) return sel.id;
  const first = playersAlive(state).find((u) => !u.acted);
  return first ? first.id : null;
}

function drawTopBar(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,26,0.88)'; ctx.fillRect(0, 0, CANVAS_W, 64);
  ctx.fillStyle = '#fbbf24'; ctx.font = FONT(21, true); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('GARDA SENJA', 24, 20);
  const map = MAPS[state.mapIndex];
  ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(14.5, false);
  ctx.fillText(`Map ${state.mapIndex + 1}/5 ${map.name}  •  ${map.objective}  •  Round ${state.round}  •  Score ${state.totalScore}`, 24, 46);
  // campaign progress pips
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.arc(330 + i * 20, 20, 6, 0, Math.PI * 2);
    ctx.fillStyle = i < state.mapIndex ? '#4ade80' : i === state.mapIndex ? '#fbbf24' : '#475569'; ctx.fill();
  }
  // turn order: heroes then shades, active ringed in gold, acted dimmed
  const order = [...playersAlive(state), ...enemiesAlive(state)];
  const activeId = activeUnitId(state);
  ctx.fillStyle = '#c4b5fd'; ctx.font = FONT(11.5, true);
  ctx.fillText(state.phase === 'enemy' ? 'SHADE TURN' : 'TURN ORDER', 648, 14);
  let x = 648;
  for (const u of order) {
    const def = defOf(u), active = u.id === activeId, r = active ? 18 : 14.5, cy = 38;
    ctx.save();
    if (u.acted && u.side === 'player') ctx.globalAlpha = 0.4;
    ctx.beginPath(); ctx.arc(x + r, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = u.side === 'player' ? '#1e293b' : '#2e1065'; ctx.fill();
    ctx.lineWidth = active ? 3.5 : 2; ctx.strokeStyle = active ? '#fbbf24' : u.side === 'player' ? '#7dd3fc' : '#c4b5fd'; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(x + r, cy, r - 1.5, 0, Math.PI * 2); ctx.clip();
    if (u.side === 'player') drawHeroFigure(ctx, u.type, x + r, cy + 9, 0.52, def);
    else drawShadeFigure(ctx, u.type, x + r, cy + 9, 0.52, def);
    ctx.restore();
    ctx.fillStyle = '#0f172a'; ctx.fillRect(x + 1, cy + r + 1, r * 2 - 2, 4);
    ctx.fillStyle = u.hp / u.maxHp > 0.3 ? '#4ade80' : '#f87171';
    ctx.fillRect(x + 1, cy + r + 1, (r * 2 - 2) * (u.hp / u.maxHp), 4);
    ctx.restore();
    x += r * 2 + 5;
  }
  ctx.restore();
}

// ---------- terrain painting ----------
function drawTile(ctx, code, x, y, px, py) {
  const odd = (x + y) % 2 === 0;
  const g = ctx.createLinearGradient(px, py, px, py + TILE);
  if (code === '~' || code === 'B') { g.addColorStop(0, '#0ea5e9'); g.addColorStop(1, '#075985'); }
  else if (code === '#') { g.addColorStop(0, '#78716c'); g.addColorStop(1, '#44403c'); }
  else if (code === 'F') { g.addColorStop(0, odd ? '#2e7d46' : '#286e3e'); g.addColorStop(1, '#1c4d2a'); }
  else if (code === 'V') { g.addColorStop(0, '#a16207'); g.addColorStop(1, '#713f12'); }
  else if (code === 'H') { g.addColorStop(0, '#a3b86b'); g.addColorStop(1, '#6b7f3a'); }
  else { g.addColorStop(0, odd ? '#7cb342' : '#6da33a'); g.addColorStop(1, odd ? '#558b2f' : '#4c7a29'); }
  ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
  // warm dusk light pooling on the meadow + grass blades + wildflowers
  if (code === '.' || code === 'H') {
    const glow = ctx.createRadialGradient(px + 18 + hash(x, y, 21) * 28, py + 14, 2, px + 32, py + 32, 46);
    glow.addColorStop(0, 'rgba(253,224,171,0.20)'); glow.addColorStop(1, 'rgba(253,224,171,0)');
    ctx.fillStyle = glow; ctx.fillRect(px, py, TILE, TILE);
  }
  ctx.strokeStyle = 'rgba(20,60,20,0.35)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const gx = px + 6 + hash(x, y, i) * 52, gy = py + 10 + hash(y, x, i + 9) * 46;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 6); ctx.stroke();
  }
  if (code === '.') {
    for (let i = 0; i < 3; i++) {
      if (hash(x, y, 30 + i) < 0.45) continue;
      ctx.fillStyle = ['#fda4af', '#fde68a', '#e9d5ff'][i];
      ctx.beginPath(); ctx.arc(px + 8 + hash(x, y, 40 + i) * 48, py + 10 + hash(y, x, 50 + i) * 44, 2.1, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (code === 'H') { // hill mound with a little banner: high ground, take it
    ctx.fillStyle = '#8a9a52';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 52, 30, 15, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b7c77e';
    ctx.beginPath(); ctx.ellipse(px + 32, py + 44, 21, 11, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(px + 32, py + 42); ctx.lineTo(px + 32, py + 14); ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.moveTo(px + 32, py + 14); ctx.lineTo(px + 48, py + 19); ctx.lineTo(px + 32, py + 25); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fef9c3'; ctx.font = FONT(9.5, true); ctx.textAlign = 'right';
    ctx.fillText('HIGH +1', px + TILE - 4, py + 12);
  }
  if (code === 'B') { // wooden bridge planks over the shadow river
    ctx.fillStyle = '#92400e'; ctx.fillRect(px + 2, py + 12, TILE - 4, TILE - 24);
    ctx.fillStyle = '#b45309';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 5 + i * 12, py + 14, 9, TILE - 28);
    ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 2, py + 12, TILE - 4, TILE - 24);
    ctx.fillStyle = '#78350f';
    for (const [bx, by] of [[6, 16], [54, 16], [6, 44], [54, 44]]) { ctx.beginPath(); ctx.arc(px + bx, py + by, 2.6, 0, Math.PI * 2); ctx.fill(); }
  }
  if (code === '~') {
    ctx.strokeStyle = 'rgba(224,242,254,0.8)'; ctx.lineWidth = 2.2;
    for (const off of [18, 34, 50]) {
      ctx.beginPath();
      ctx.moveTo(px + 7, py + off);
      ctx.quadraticCurveTo(px + 20, py + off - 7, px + 32, py + off);
      ctx.quadraticCurveTo(px + 44, py + off + 7, px + 57, py + off);
      ctx.stroke();
    }
  } else if (code === 'F') {
    for (const [tx, ty, ts] of [[20, 30, 0.8], [42, 24, 1], [32, 44, 0.7]]) {
      ctx.fillStyle = '#5b3a1e'; ctx.fillRect(px + tx - 2.5, py + ty + 12 * ts, 5, 9);
      ctx.fillStyle = '#14532d';
      ctx.beginPath(); ctx.moveTo(px + tx, py + ty - 20 * ts);
      ctx.lineTo(px + tx + 15 * ts, py + ty + 14 * ts); ctx.lineTo(px + tx - 15 * ts, py + ty + 14 * ts);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.moveTo(px + tx, py + ty - 20 * ts);
      ctx.lineTo(px + tx + 8 * ts, py + ty + 2 * ts); ctx.lineTo(px + tx - 8 * ts, py + ty + 2 * ts);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fde68a'; ctx.font = FONT(10, true); ctx.textAlign = 'right';
    ctx.fillText('+1 DEF', px + TILE - 4, py + 12);
  } else if (code === '#') {
    ctx.fillStyle = '#57534e';
    ctx.beginPath(); ctx.moveTo(px + 8, py + 56); ctx.lineTo(px + 22, py + 14);
    ctx.lineTo(px + 40, py + 8); ctx.lineTo(px + 56, py + 56); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a8a29e';
    ctx.beginPath(); ctx.moveTo(px + 22, py + 14); ctx.lineTo(px + 40, py + 8);
    ctx.lineTo(px + 38, py + 30); ctx.lineTo(px + 26, py + 34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(px + 28, py + 11); ctx.lineTo(px + 40, py + 8); ctx.lineTo(px + 37, py + 18); ctx.closePath(); ctx.fill();
  } else if (code === 'V') { // village house: lit window, thatch roof, chimney smoke
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(px + 14, py + 30, 36, 26);
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2; ctx.strokeRect(px + 14, py + 30, 36, 26);
    ctx.fillStyle = '#b45309';
    ctx.beginPath(); ctx.moveTo(px + 8, py + 32); ctx.lineTo(px + 32, py + 12); ctx.lineTo(px + 56, py + 32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.fillRect(px + 42, py + 14, 6, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.arc(px + 47, py + 9, 4, 0, Math.PI * 2); ctx.arc(px + 51, py + 4, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(px + 19, py + 37, 9, 9);
    ctx.fillStyle = '#7c2d12'; ctx.fillRect(px + 36, py + 40, 9, 16);
    ctx.fillStyle = '#fef9c3'; ctx.font = FONT(10, true); ctx.textAlign = 'right';
    ctx.fillText('+4 HP', px + TILE - 4, py + 12);
  }
}

function drawBoard(ctx, state, ui) {
  ctx.save();
  rr(ctx, BOARD_X - 9, BOARD_Y - 9, COLS * TILE + 18, ROWS * TILE + 18, 14);
  ctx.fillStyle = '#2a1608'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#b45309'; ctx.stroke();

  const sel = selectedUnit(state);
  const canAct = sel && state.phase === 'player' && !sel.acted && state.screen === 'play';
  const moveSet = canAct && !sel.moved ? reachable(state, sel) : null;
  const atkTiles = canAct ? attackRangeTiles(state, sel) : [];
  const atkSet = new Set(atkTiles.map((t) => `${t.x},${t.y}`));

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const { px, py } = tileXY(x, y);
    drawTile(ctx, state.terrain[y][x], x, y, px, py);
    const key = `${x},${y}`;
    // Move range: translucent cyan wash + bright inset frame. Terrain and any
    // unit on the tile stay fully readable underneath.
    if (moveSet && moveSet.has(key)) {
      ctx.fillStyle = 'rgba(56,189,248,0.34)'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2; ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
      ctx.fillStyle = 'rgba(224,242,254,0.95)';
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    // Attack range: only a dashed red frame on empty tiles — no fill — so the
    // diamond reads without painting the board brown.
    if (atkSet.has(key) && !(moveSet && moveSet.has(key))) {
      const occ = unitAt(state, x, y);
      if (!occ || occ.side !== 'enemy') {
        ctx.save(); ctx.setLineDash([6, 5]);
        ctx.strokeStyle = 'rgba(248,113,113,0.95)'; ctx.lineWidth = 2.2;
        ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
        ctx.restore();
      }
    }
    if (sel && state.skillMode === 'blast' && state.hover && Math.abs(state.hover.x - x) <= 1 && Math.abs(state.hover.y - y) <= 1) {
      ctx.fillStyle = 'rgba(249,115,22,0.42)'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#fdba74'; ctx.lineWidth = 2; ctx.strokeRect(px + 4, py + 4, TILE - 8, TILE - 8);
    }
    if (ui.hoverTile && ui.pathTiles && ui.pathTiles.some((t) => t.x === x && t.y === y)) {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0369a1'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    if (state.cursor && state.cursor.x === x && state.cursor.y === y && state.screen === 'play') {
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }

  // Enemy intent markers: a small red target over the hero each Shade hunts.
  if (state.screen === 'play') {
    const hunted = new Set(enemiesAlive(state).map((e) => enemyIntent(state, e)?.id));
    for (const u of playersAlive(state)) {
      if (!hunted.has(u.id)) continue;
      const { px, py } = tileXY(u.x, u.y);
      ctx.save(); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px + TILE - 11, py + 11, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px + TILE - 11, py + 2); ctx.lineTo(px + TILE - 11, py + 7);
      ctx.moveTo(px + TILE - 11, py + 15); ctx.lineTo(px + TILE - 11, py + 20);
      ctx.moveTo(px + TILE - 20, py + 11); ctx.lineTo(px + TILE - 15, py + 11);
      ctx.moveTo(px + TILE - 7, py + 11); ctx.lineTo(px + TILE - 2, py + 11);
      ctx.stroke(); ctx.restore();
    }
  }

  // units, back row first so figures overlap naturally
  const sorted = [...state.units].sort((a, b) => a.y - b.y);
  for (const u of sorted) {
    const { px, py } = tileXY(u.x, u.y);
    const cx = px + TILE / 2, cy = py + TILE / 2 + 6;
    const def = defOf(u), isSel = sel && sel.id === u.id;
    const scale = u.type === 'boss' ? 1.42 : u.type === 'brute' ? 1.24 : u.side === 'player' ? 1.14 : 1.1;
    ctx.save();
    if (u.acted && u.side === 'player') ctx.globalAlpha = 0.55;
    // team ground ring
    ctx.beginPath(); ctx.ellipse(cx, cy + 21, 24, 8.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = u.side === 'player' ? 'rgba(37,99,235,0.5)' : 'rgba(124,58,237,0.55)'; ctx.fill();
    ctx.lineWidth = isSel ? 3.5 : 2;
    ctx.strokeStyle = isSel ? '#fbbf24' : u.side === 'player' ? '#93c5fd' : '#c4b5fd'; ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 21, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    if (u.shield > 0) {
      ctx.beginPath(); ctx.arc(cx, cy - 4, 30, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(96,165,250,0.95)'; ctx.lineWidth = 2.6; ctx.stroke();
    }
    if (u.side === 'player') drawHeroFigure(ctx, u.type, cx, cy, scale, def);
    else drawShadeFigure(ctx, u.type, cx, cy, scale, def);
    // attackable enemy: red crosshair ring + forecast damage badge
    if (canAct && u.side === 'enemy' && atkSet.has(`${u.x},${u.y}`)) {
      const f = forecastDamage(state, sel, u);
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy - 4, 29, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = f.kills ? '#dc2626' : '#7f1d1d';
      rr(ctx, cx + 8, py - 4, 52, 19, 6); ctx.fill();
      ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = FONT(12, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(f.kills ? `-${f.dealt} KO` : `-${f.dealt}`, cx + 34, py + 6);
    }
    // HP bar + number
    const bw = 46;
    ctx.fillStyle = 'rgba(2,6,23,0.9)'; ctx.fillRect(cx - bw / 2, py + 2, bw, 8);
    ctx.fillStyle = u.hp / u.maxHp > 0.3 ? '#4ade80' : '#f87171';
    ctx.fillRect(cx - bw / 2 + 1, py + 3, (bw - 2) * (u.hp / u.maxHp), 6);
    ctx.fillStyle = '#fff'; ctx.font = FONT(10.5, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${u.hp}/${u.maxHp}`, cx, py + 6.5);
    // burning: a living flame over the Shade, with rounds left
    if (u.burn > 0) {
      const fx = px + 11, fy = py + 16;
      const flame = ctx.createRadialGradient(fx, fy, 1, fx, fy, 10);
      flame.addColorStop(0, '#fef08a'); flame.addColorStop(0.55, '#f97316'); flame.addColorStop(1, 'rgba(220,38,38,0)');
      ctx.fillStyle = flame;
      ctx.beginPath(); ctx.moveTo(fx, fy - 11);
      ctx.quadraticCurveTo(fx + 7, fy, fx + 4, fy + 6);
      ctx.quadraticCurveTo(fx, fy + 9, fx - 4, fy + 6);
      ctx.quadraticCurveTo(fx - 7, fy, fx, fy - 11); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = FONT(9, true);
      ctx.fillText(`${u.burn}`, fx, fy + 3);
    }
    // hero level badge — campaign growth you can see
    if (u.side === 'player' && u.level > 1) {
      ctx.fillStyle = '#b45309'; rr(ctx, px + 3, py + TILE - 17, 30, 14, 5); ctx.fill();
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = FONT(9.5, true);
      ctx.fillText(`Lv ${u.level}`, px + 18, py + TILE - 9.5);
    }
    ctx.restore();
  }

  for (const f of state.floaters) {
    const { px, py } = tileXY(f.x, f.y);
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - f.t / 1.1);
    ctx.font = FONT(21, true); ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(f.text, px + TILE / 2, py + 6 - f.t * 34);
    ctx.fillStyle = f.color; ctx.fillText(f.text, px + TILE / 2, py + 6 - f.t * 34);
    ctx.restore();
  }
  ctx.restore();
}

// ---------- side panel ----------
function drawSidePanel(ctx, state, ui) {
  const X = 688, W = 568;
  ctx.save();
  rr(ctx, X, 76, W, 512, 14);
  ctx.fillStyle = 'rgba(10,8,32,0.88)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#b45309'; ctx.stroke();
  ctx.textBaseline = 'alphabetic';
  const sel = selectedUnit(state);
  const inspected = !sel ? state.units.find((u) => u.id === state.inspectId && u.side === 'enemy') : null;
  ctx.fillStyle = '#fbbf24'; ctx.font = FONT(13, true); ctx.textAlign = 'left';
  ctx.fillText(sel ? 'SELECTED GUARDIAN' : inspected ? 'ENEMY — KNOW YOUR FOE' : 'HOW TO PLAY', X + 16, 100);

  if (sel) {
    const def = defOf(sel);
    ctx.beginPath(); ctx.arc(X + 50, 150, 34, 0, Math.PI * 2);
    const pg = ctx.createLinearGradient(0, 116, 0, 184);
    pg.addColorStop(0, '#7c2d12'); pg.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = pg; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fbbf24'; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(X + 50, 150, 32, 0, Math.PI * 2); ctx.clip();
    drawHeroFigure(ctx, sel.type, X + 50, 162, 1.15, def); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = FONT(21, true);
    ctx.fillText(`${def.name}  Lv ${sel.level}`, X + 98, 138);
    ctx.fillStyle = '#fdba74'; ctx.font = FONT(13.5, false);
    const role = { knight: 'Front line — holds the bridge', archer: 'Long range — flanks from afar', mage: 'Area fire — punishes clusters', healer: 'Keeps the line alive' }[sel.type] || '';
    ctx.fillText(role, X + 98, 160);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(X + 98, 170, 230, 13);
    ctx.fillStyle = sel.hp / sel.maxHp > 0.3 ? '#4ade80' : '#f87171';
    ctx.fillRect(X + 99, 171, 228 * (sel.hp / sel.maxHp), 11);
    ctx.fillStyle = '#fff'; ctx.font = FONT(13, true);
    ctx.fillText(`HP ${sel.hp}/${sel.maxHp}`, X + 336, 181);
    // stat chips
    const chips = [`Move ${def.move}`, `Range ${rangeOf(state, sel)}`, `Damage ${damageOf(state, sel)}`,
      `Defence +${(TERRAIN[state.terrain[sel.y]?.[sel.x]]?.def || 0) + (sel.shield > 0 ? 2 : 0)}`];
    let chipX = X + 16;
    ctx.font = FONT(13, true);
    for (const c of chips) {
      const w = ctx.measureText(c).width + 22;
      rr(ctx, chipX, 196, w, 26, 8); ctx.fillStyle = '#1e293b'; ctx.fill();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.fillText(c, chipX + 11, 214);
      chipX += w + 8;
    }
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(14.5, true);
    ctx.fillText(`Skill: ${def.skillName}`, X + 16, 246);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(13.5, false);
    ctx.fillText(`${def.skillDesc}${sel.cooldown > 0 ? `  •  ready in ${sel.cooldown} round(s)` : '  •  ready'}`, X + 16, 266);
    // live forecast: best target, flanking, counter risk, threat count
    const foes = enemiesAlive(state);
    const inRange = foes.filter((u) => manhattan(sel.x, sel.y, u.x, u.y) <= def.range)
      .sort((a, b) => (forecastDamage(state, sel, b).kills - forecastDamage(state, sel, a).kills) || (a.hp - b.hp));
    const threats = foes.filter((u) => manhattan(sel.x, sel.y, u.x, u.y) <= defOf(u).move + rangeOf(state, u)).length;
    ctx.font = FONT(13.5, true);
    if (inRange.length) {
      const t = inRange[0], f = forecastDamage(state, sel, t);
      ctx.fillStyle = '#fca5a5';
      ctx.fillText(`Forecast vs ${defOf(t).name}: deal ${f.dealt}${f.flank ? ' (flank +2)' : ''}${f.high ? ' (high ground +1)' : ''}${f.kills ? ' — KILL' : `, foe left ${t.hp - f.dealt}`}${f.counter ? `, counter -${f.counter}` : ', no counter'}`, X + 16, 292);
    } else {
      ctx.fillStyle = '#86efac';
      ctx.fillText(`No foe in range — move on cyan tiles, then strike. Flank a foe (+2) with an ally beside it.`, X + 16, 292);
    }
    ctx.fillStyle = threats > 0 ? '#fca5a5' : '#86efac';
    ctx.fillText(`Enemies that can reach ${def.short} next turn: ${threats}${sel.acted ? '   •   already acted' : ''}`, X + 16, 314);
  } else if (inspected) {
    const def = defOf(inspected);
    ctx.beginPath(); ctx.arc(X + 50, 150, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#2e1065'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#c4b5fd'; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(X + 50, 150, 32, 0, Math.PI * 2); ctx.clip();
    drawShadeFigure(ctx, inspected.type, X + 50, 162, 1.15, def); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = FONT(21, true);
    ctx.fillText(def.name, X + 98, 138);
    ctx.fillStyle = '#fca5a5'; ctx.font = FONT(13.5, false);
    ctx.fillText(def.trait || '', X + 98, 160);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(X + 98, 170, 230, 13);
    ctx.fillStyle = inspected.hp / inspected.maxHp > 0.3 ? '#4ade80' : '#f87171';
    ctx.fillRect(X + 99, 171, 228 * (inspected.hp / inspected.maxHp), 11);
    ctx.fillStyle = '#fff'; ctx.font = FONT(13, true);
    ctx.fillText(`HP ${inspected.hp}/${inspected.maxHp}`, X + 336, 181);
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(14, false);
    ctx.fillText(`Move ${def.move}  •  Range ${def.range}  •  Damage ${def.dmg}${inspected.burn > 0 ? `  •  BURNING ${inspected.burn} round(s)` : ''}`, X + 16, 216);
    const prey = enemyIntent(state, inspected);
    ctx.fillStyle = '#fca5a5'; ctx.font = FONT(13.5, true);
    if (prey) ctx.fillText(`It hunts ${defOf(prey).name} next turn — move them or shield them.`, X + 16, 244);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(13.5, false);
    ctx.fillText('Click a Guardian to plan the strike. Flank it (+2), burn it,', X + 16, 272);
    ctx.fillText('or take the hill and shoot downhill (+1 damage, +1 range).', X + 16, 292);
  } else {
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(14.5, false);
    const lines = [
      'Click a Guardian. Cyan tiles = move, dashed red = attack range,',
      'red ring = foe you can hit (badge shows forecast damage).',
      'Flank +2 and kills fill the Senja Combo: full = free skill +3.',
      'Hill = high ground (+1 def, ranged +1 dmg/+1 range). Forest +1 def.',
      'Village +4 HP/round. Ember Blast burns. Kill the Cultist first!',
      'Click any Shade to inspect it. Red marks = who it hunts next.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, X + 16, 130 + i * 24));
    const hov = state.hover;
    if (hov) {
      const t = state.terrain[hov.y]?.[hov.x], occ = unitAt(state, hov.x, hov.y);
      ctx.fillStyle = '#fbbf24'; ctx.font = FONT(13.5, true);
      ctx.fillText(`Tile (${hov.x + 1},${hov.y + 1}) — ${t ? TERRAIN[t].name : ''}${occ ? `  •  ${defOf(occ).name} HP ${occ.hp}/${occ.maxHp}` : ''}`, X + 16, 292);
    }
  }
  for (const b of buttonsFor(state)) if (b.id === 'skill' || b.id === 'wait') drawButton(ctx, b, ui.hoverButton === b.id);

  // Senja Combo meter: flanks + kills fill it; full = next skill free, +3.
  ctx.fillStyle = state.comboReady ? '#fbbf24' : '#c4b5fd'; ctx.font = FONT(12, true); ctx.textAlign = 'left';
  ctx.fillText(state.comboReady ? 'SENJA COMBO READY — next skill FREE +3!' : `SENJA COMBO ${state.combo}/100  (flank +20, kill +25)`, X + 16, 390);
  rr(ctx, X + 16, 396, W - 32, 10, 5); ctx.fillStyle = '#1e293b'; ctx.fill();
  if (state.combo > 0 || state.comboReady) {
    const cw = (W - 32) * (state.comboReady ? 1 : state.combo / 100);
    const cg = ctx.createLinearGradient(X + 16, 0, X + W - 16, 0);
    cg.addColorStop(0, '#f97316'); cg.addColorStop(1, '#fbbf24');
    rr(ctx, X + 16, 396, Math.max(10, cw), 10, 5); ctx.fillStyle = cg; ctx.fill();
  }
  ctx.strokeStyle = state.comboReady ? '#fbbf24' : '#475569'; ctx.lineWidth = 1.4;
  rr(ctx, X + 16, 396, W - 32, 10, 5); ctx.stroke();

  // battle log
  ctx.fillStyle = '#fbbf24'; ctx.font = FONT(13, true); ctx.textAlign = 'left';
  ctx.fillText('BATTLE LOG', X + 16, 424);
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(X + 16, 432); ctx.lineTo(X + W - 16, 432); ctx.stroke();
  ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(12.5, false);
  state.log.slice(-5).forEach((line, i) => ctx.fillText(line.slice(0, 74), X + 16, 450 + i * 17));

  // roster strip: every hero + foe count at a glance
  let rx = X + 16;
  for (const u of playersAlive(state)) {
    const def = defOf(u);
    rr(ctx, rx, 532, 96, 40, 8);
    ctx.fillStyle = sel && sel.id === u.id ? '#713f12' : '#1e293b'; ctx.fill();
    ctx.strokeStyle = sel && sel.id === u.id ? '#fbbf24' : '#475569'; ctx.lineWidth = 1.4; ctx.stroke();
    drawHeroFigure(ctx, u.type, rx + 18, 556, 0.62, def);
    ctx.fillStyle = '#fff'; ctx.font = FONT(12, true); ctx.fillText(def.short, rx + 34, 550);
    ctx.fillStyle = u.hp / u.maxHp > 0.3 ? '#4ade80' : '#f87171'; ctx.font = FONT(11.5, true);
    ctx.fillText(`${u.hp}/${u.maxHp} Lv${u.level}${u.acted ? ' done' : ''}`, rx + 34, 566);
    rx += 104;
  }
  rr(ctx, rx, 532, 118, 40, 8); ctx.fillStyle = '#4c1d95'; ctx.fill();
  ctx.fillStyle = '#ede9fe'; ctx.font = FONT(12.5, true);
  ctx.fillText(`Shades left: ${enemiesAlive(state).length}`, rx + 12, 557);
  ctx.restore();
}

function drawBottomBar(ctx, state, ui) {
  ctx.save();
  for (const b of buttonsFor(state)) {
    if (b.id === 'skill' || b.id === 'wait') continue;
    drawButton(ctx, b, ui.hoverButton === b.id);
  }
  ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(13, false); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('Mouse: click hero / tile / foe   •   Tab: next hero   •   Arrows + Enter: keyboard   •   E: end turn', 24, 680);
  ctx.fillStyle = '#fbbf24'; ctx.font = FONT(14, true);
  const msg = state.phase === 'enemy' ? 'Shade turn — watch their targets...'
    : state.skillMode ? 'Choose a skill target (Esc cancels)'
    : `Objective: ${MAPS[state.mapIndex].objective}`;
  ctx.fillText(msg, 540, 634);
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.save();
  // dusk village skyline
  ctx.fillStyle = 'rgba(12,8,36,0.85)';
  ctx.beginPath(); ctx.moveTo(0, 520);
  for (const [hx, hw, hh] of [[0, 150, 90], [170, 110, 60], [300, 140, 100], [470, 100, 55], [600, 150, 95], [780, 110, 60], [920, 140, 100], [1090, 190, 70]]) {
    ctx.lineTo(hx, 520 - hh); ctx.lineTo(hx + hw / 2, 520 - hh - 34); ctx.lineTo(hx + hw, 520 - hh); ctx.lineTo(hx + hw, 520);
  }
  ctx.lineTo(CANVAS_W, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f59e0b';
  for (let i = 0; i < 26; i++) ctx.fillRect(30 + hash(i, 3, 4) * 1210, 462 + hash(i, 3, 5) * 44, 7, 9);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24'; ctx.font = FONT(88, true);
  ctx.shadowColor = 'rgba(249,115,22,0.8)'; ctx.shadowBlur = 26;
  ctx.fillText('GARDA SENJA', CANVAS_W / 2, 150);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fdba74'; ctx.font = FONT(24, true);
  ctx.fillText('Turn-based tactics — defend the last village from the Shade horde', CANVAS_W / 2, 196);
  // hero lineup cards
  const heroes = [
    ['knight', 'Sena', 'Knight • shield'], ['archer', 'Laras', 'Archer • range 3'],
    ['mage', 'Bara', 'Fire Mage • blast'], ['healer', 'Sari', 'Healer • mend'],
  ];
  heroes.forEach(([type, name, sub], i) => {
    const cx = 340 + i * 200;
    rr(ctx, cx - 86, 226, 172, 176, 14);
    ctx.fillStyle = 'rgba(10,8,32,0.82)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#b45309'; ctx.stroke();
    const def = { knight: { cloak: '#1d4ed8', skin: '#f2c79b', hair: '#3b2f2f' }, archer: { cloak: '#047857', skin: '#e8b088', hair: '#14532d' }, mage: { cloak: '#991b1b', skin: '#c98a5e', hair: '#7c2d12' }, healer: { cloak: '#b45309', skin: '#f6d2ae', hair: '#92400e' } }[type];
    drawHeroFigure(ctx, type, cx, 322, 1.9, def);
    ctx.fillStyle = '#fff'; ctx.font = FONT(19, true); ctx.fillText(name, cx, 382);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(12.5, false);
  });
  heroes.forEach(([, , sub], i) => { ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(12.5, false); ctx.fillText(sub, 340 + i * 200, 398); });
  ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(16.5, true);
  ctx.fillText('5 campaign maps  •  Senja Combo  •  burning & high ground  •  heroes level up  •  boss: the Shadow King', CANVAS_W / 2, 448);
  ctx.font = FONT(14.5, false); ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Flank and kill to fill the combo, kill the Cultist first, take the hill. Keyboard: Tab, Enter, E, R, M.', CANVAS_W / 2, 476);
  ctx.fillText('First Dusk  •  Whispering Forest  •  Shadow River  •  Stone Fortress  •  Throne of the Shadow King', CANVAS_W / 2, 502);
  for (const b of buttonsFor(state)) drawButton(ctx, b, false);
  ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(13.5, false);
  ctx.fillText('An original game by Akun 3 for the make.fun tactics bounty', CANVAS_W / 2, 648);
  ctx.restore();
}

function drawEndOverlay(ctx, state, ui) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,6,26,0.74)'; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  rr(ctx, 330, 104, 620, 362, 18);
  const g = ctx.createLinearGradient(0, 104, 0, 466);
  g.addColorStop(0, '#312e81'); g.addColorStop(1, '#0f172a');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#fbbf24'; ctx.stroke();
  ctx.textAlign = 'center';
  if (state.screen === 'victory') {
    ctx.fillStyle = '#4ade80'; ctx.font = FONT(46, true);
    ctx.fillText('MAP CLEARED!', CANVAS_W / 2, 196);
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(20, false);
    ctx.fillText(`${MAPS[state.mapIndex].name} stands safe at dusk.`, CANVAS_W / 2, 244);
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(34, true);
    ctx.fillText(`${'★'.repeat(state.stars)}${'☆'.repeat(3 - state.stars)}`, CANVAS_W / 2, 288);
    ctx.font = FONT(23, true);
    ctx.fillText(`Map score ${state.mapScore}   •   Total ${state.totalScore}`, CANVAS_W / 2, 322);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(16, false);
    ctx.fillText(`Shades defeated ${state.mapKills}  •  Rounds ${state.round}  •  Heroes standing ${playersAlive(state).length}/4  •  Guard levelled up!`, CANVAS_W / 2, 350);
    ctx.fillText('Next map: new terrain, new Shades. Flank, forecast, survive.', CANVAS_W / 2, 378);
    playersAlive(state).forEach((u, i) => drawHeroFigure(ctx, u.type, 520 + i * 80, 428, 1.05, defOf(u)));
  } else if (state.screen === 'campaign-win') {
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(42, true);
    ctx.fillText('TOTAL VICTORY!', CANVAS_W / 2, 196);
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(19, false);
    ctx.fillText('The Shadow King has fallen. Dawn breaks over the last village.', CANVAS_W / 2, 244);
    ctx.fillStyle = '#fbbf24'; ctx.font = FONT(25, true);
    ctx.fillText(`Total score ${state.totalScore}`, CANVAS_W / 2, 300);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(16, false);
    ctx.fillText(`Total Shades defeated ${state.kills}`, CANVAS_W / 2, 340);
    playersAlive(state).forEach((u, i) => drawHeroFigure(ctx, u.type, 520 + i * 80, 420, 1.15, defOf(u)));
  } else {
    ctx.fillStyle = '#f87171'; ctx.font = FONT(42, true);
    ctx.fillText('THE VILLAGE HAS FALLEN', CANVAS_W / 2, 196);
    ctx.fillStyle = '#e2e8f0'; ctx.font = FONT(19, false);
    ctx.fillText('Every Guardian is down. The Shades swallow the dusk.', CANVAS_W / 2, 244);
    ctx.fillStyle = '#cbd5e1'; ctx.font = FONT(16, false);
    ctx.fillText('Reform the line: forest +1 defence, village heals, flank for +2,', CANVAS_W / 2, 300);
    ctx.fillText('and never end a turn inside a brute counterattack.', CANVAS_W / 2, 328);
    drawShadeFigure(ctx, 'boss', CANVAS_W / 2, 412, 1.5, defOf({ side: 'enemy', type: 'boss' }));
  }
  for (const b of buttonsFor(state)) drawButton(ctx, b, ui.hoverButton === b.id);
  ctx.restore();
}

// Garda Senja — config: grid, terrain, unit definitions, 5 campaign maps.
// Original design for the make.fun tactics bounty. No external assets.
export const COLS = 10;
export const ROWS = 8;
export const TILE = 64;
export const BOARD_X = 24;
export const BOARD_Y = 76;
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Terrain codes in map strings: '.' grass, 'F' forest (+1 defence), '~' water (blocked), '#' rock (blocked)
export const TERRAIN = {
  '.': { name: 'Rumput', pass: true, def: 0 },
  F: { name: 'Hutan', pass: true, def: 1 },
  '~': { name: 'Air', pass: false, def: 0 },
  '#': { name: 'Batu', pass: false, def: 0 },
};

// Player unit types: hp, move, range, damage, skill, colour, glyph.
export const PLAYER_TYPES = {
  knight: { name: 'Pendekar', hp: 30, move: 3, range: 1, dmg: 8, skill: 'shield', skillName: 'Perisai Senja', skillDesc: '+2 pertahanan 1 ronde', cooldown: 3, color: '#2563eb', glyph: '⚔' },
  archer: { name: 'Pemanah', hp: 20, move: 3, range: 3, dmg: 6, skill: 'double', skillName: 'Tembakan Ganda', skillDesc: '2 panah, masing-masing 4 dmg', cooldown: 2, color: '#059669', glyph: '🏹' },
  mage: { name: 'Dukun Api', hp: 18, move: 2, range: 2, dmg: 9, skill: 'blast', skillName: 'Ledakan', skillDesc: '5 dmg area 3x3 (jangkauan 3)', cooldown: 3, color: '#dc2626', glyph: '🔥' },
  healer: { name: 'Tabib', hp: 18, move: 3, range: 2, dmg: 4, skill: 'heal', skillName: 'Sembuh', skillDesc: '+10 HP sekutu (jangkauan 2)', cooldown: 2, color: '#d97706', glyph: '✚' },
};

// Enemy types.
export const ENEMY_TYPES = {
  shade: { name: 'Bayangan Kecil', hp: 10, move: 2, range: 1, dmg: 4, color: '#7c3aed', glyph: '◉' },
  brute: { name: 'Bayangan Besar', hp: 20, move: 2, range: 1, dmg: 7, color: '#5b21b6', glyph: '⬢' },
  darkarcher: { name: 'Pemanah Bayang', hp: 12, move: 2, range: 3, dmg: 5, color: '#6d28d9', glyph: '➶' },
  boss: { name: 'Raja Bayang', hp: 40, move: 2, range: 2, dmg: 9, color: '#111827', glyph: '♛' },
};

const P = (type, x, y) => ({ type, side: 'player', x, y });
const E = (type, x, y) => ({ type, side: 'enemy', x, y });

export const MAPS = [
  {
    name: 'Senja Pertama', objective: 'Kalahkan semua Bayangan',
    terrain: [
      '..........',
      '..F....F..',
      '..........',
      '....~~....',
      '....~~....',
      '..........',
      '..F....F..',
      '..........',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('shade', 4, 1), E('shade', 2, 2), E('brute', 6, 1)],
  },
  {
    name: 'Hutan Berbisik', objective: 'Kalahkan semua Bayangan',
    terrain: [
      '.F...F....',
      'FFF...FF..',
      '..F..F....',
      '....~~....',
      '....~~....',
      '...F..F...',
      '.FF...FF..',
      '....F.....',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('shade', 3, 1), E('shade', 6, 2), E('brute', 4, 0), E('darkarcher', 7, 1), E('brute', 1, 1)],
  },
  {
    name: 'Sungai Bayang', objective: 'Kalahkan semua Bayangan',
    terrain: [
      '..........',
      '...~~~~...',
      '...~~~~...',
      '..........',
      '..........',
      '...~~~~...',
      '...~~~~...',
      '..........',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('shade', 2, 0), E('shade', 7, 0), E('darkarcher', 4, 1), E('darkarcher', 5, 3), E('brute', 8, 1), E('brute', 1, 3)],
  },
  {
    name: 'Benteng Batu', objective: 'Kalahkan semua Bayangan',
    terrain: [
      '....##....',
      '..#....#..',
      '..........',
      '...####...',
      '...####...',
      '..........',
      '..#....#..',
      '....##....',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('brute', 4, 1), E('brute', 6, 2), E('darkarcher', 2, 1), E('darkarcher', 7, 1), E('shade', 1, 0), E('shade', 8, 0)],
  },
  {
    name: 'Tahta Raja Bayang', objective: 'Kalahkan Raja Bayang!',
    terrain: [
      '....##....',
      '..........',
      '..F....F..',
      '....~~....',
      '....~~....',
      '..F....F..',
      '..........',
      '..........',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('boss', 4, 1), E('brute', 2, 2), E('brute', 6, 2), E('darkarcher', 1, 1), E('darkarcher', 8, 1), E('shade', 3, 0)],
  },
];

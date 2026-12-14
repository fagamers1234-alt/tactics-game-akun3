// Garda Senja — config: grid, terrain, unit definitions, 5 campaign maps.
// Original design for the make.fun tactics bounty. No external assets.
export const COLS = 10;
export const ROWS = 8;
export const TILE = 64;
export const BOARD_X = 24;
export const BOARD_Y = 76;
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Terrain codes: '.' meadow, 'F' forest (+1 def), 'V' village house (+1 def, heals
// a Guardian +4 HP at round start), '~' river (blocked), '#' rock (blocked).
export const TERRAIN = {
  '.': { name: 'Meadow', pass: true, def: 0 },
  F: { name: 'Forest', pass: true, def: 1 },
  V: { name: 'Village', pass: true, def: 1, heal: 4 },
  '~': { name: 'River', pass: false, def: 0 },
  '#': { name: 'Rock', pass: false, def: 0 },
};

// The four named Guardians of the last village. Each skill combos with another
// hero: shield the Knight, flank with the Archer, blast a cluster, mend the line.
export const PLAYER_TYPES = {
  knight: { name: 'Sena the Knight', short: 'Sena', hp: 32, move: 3, range: 1, dmg: 8, skill: 'shield', skillName: 'Dusk Shield', skillDesc: '+2 defence for 1 round', cooldown: 3, color: '#2563eb', cloak: '#1d4ed8', skin: '#f2c79b', hair: '#3b2f2f' },
  archer: { name: 'Laras the Archer', short: 'Laras', hp: 21, move: 3, range: 3, dmg: 6, skill: 'double', skillName: 'Double Shot', skillDesc: '2 arrows, 4 dmg each', cooldown: 2, color: '#059669', cloak: '#047857', skin: '#e8b088', hair: '#14532d' },
  mage: { name: 'Bara the Fire Mage', short: 'Bara', hp: 19, move: 2, range: 2, dmg: 9, skill: 'blast', skillName: 'Ember Blast', skillDesc: '5 dmg in a 3x3 area (range 3)', cooldown: 3, color: '#dc2626', cloak: '#991b1b', skin: '#c98a5e', hair: '#7c2d12' },
  healer: { name: 'Sari the Healer', short: 'Sari', hp: 19, move: 3, range: 2, dmg: 4, skill: 'heal', skillName: 'Mend', skillDesc: '+11 HP to an ally (range 2)', cooldown: 2, color: '#d97706', cloak: '#b45309', skin: '#f6d2ae', hair: '#92400e' },
};

// Enemy types.
export const ENEMY_TYPES = {
  shade: { name: 'Lesser Shade', short: 'Shade', hp: 10, move: 2, range: 1, dmg: 4, color: '#7c3aed' },
  brute: { name: 'Greater Shade', short: 'Greater', hp: 20, move: 2, range: 1, dmg: 7, color: '#5b21b6' },
  darkarcher: { name: 'Shade Archer', short: 'S.Archer', hp: 12, move: 2, range: 3, dmg: 5, color: '#6d28d9' },
  // Boss enrages below half HP: +2 damage and a 3x3 shadow nova every other round.
  boss: { name: 'Shadow King', short: 'KING', hp: 32, move: 2, range: 2, dmg: 7, color: '#111827' },
};

const P = (type, x, y) => ({ type, side: 'player', x, y });
const E = (type, x, y) => ({ type, side: 'enemy', x, y });

export const MAPS = [
  {
    name: 'First Dusk', objective: 'Defeat every Shade',
    terrain: [
      '..........',
      '..F....F..',
      '..........',
      '....~~....',
      '.V..~~..V.',
      '..........',
      '..F.V..F..',
      '..........',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('shade', 4, 1), E('shade', 2, 2), E('brute', 6, 1)],
  },
  {
    name: 'Whispering Forest', objective: 'Defeat every Shade',
    terrain: [
      '.F...F....',
      'FFF...FF..',
      '..F..F....',
      '....~~....',
      '....~~....',
      '...F..F...',
      '.FF...FF..',
      '..V.F...V.',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('shade', 3, 1), E('shade', 6, 2), E('brute', 4, 0), E('darkarcher', 7, 1), E('brute', 1, 1)],
  },
  {
    name: 'Shadow River', objective: 'Defeat every Shade',
    terrain: [
      '..........',
      '...~~~~...',
      '...~~~~...',
      '..V....V..',
      '..........',
      '...~~~~...',
      '...~~~~...',
      '..........',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('shade', 2, 0), E('shade', 7, 0), E('darkarcher', 4, 1), E('darkarcher', 5, 3), E('brute', 8, 1), E('brute', 1, 3)],
  },
  {
    name: 'Stone Fortress', objective: 'Defeat every Shade',
    terrain: [
      '....##....',
      '..#....#..',
      '.V........',
      '...####...',
      '...####...',
      '........V.',
      '..#....#..',
      '....##....',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('brute', 4, 1), E('brute', 6, 2), E('darkarcher', 2, 1), E('darkarcher', 7, 1), E('shade', 1, 0), E('shade', 8, 0)],
  },
  {
    name: 'Throne of the Shadow King', objective: 'Defeat the Shadow King!',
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
    enemies: [E('boss', 4, 1), E('brute', 2, 2), E('shade', 6, 2), E('darkarcher', 1, 1), E('darkarcher', 8, 1)],
  },
];

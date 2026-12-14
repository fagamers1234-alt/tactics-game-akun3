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
// a Guardian +4 HP at round start), 'H' hill (high ground: +1 def, +1 damage and
// +1 range for ranged units), 'B' bridge over the river, '~' river (blocked),
// '#' rock (blocked). Where you stand is half the battle.
export const TERRAIN = {
  '.': { name: 'Meadow', pass: true, def: 0 },
  F: { name: 'Forest', pass: true, def: 1 },
  V: { name: 'Village', pass: true, def: 1, heal: 4 },
  H: { name: 'Hill — high ground', pass: true, def: 1, high: true },
  B: { name: 'Bridge', pass: true, def: 0 },
  '~': { name: 'River', pass: false, def: 0 },
  '#': { name: 'Rock', pass: false, def: 0 },
};

// The four named Guardians of the last village. Each skill combos with another
// hero: shield the Knight, flank with the Archer, blast a cluster, mend the line.
export const PLAYER_TYPES = {
  knight: { name: 'Sena the Knight', short: 'Sena', hp: 32, move: 3, range: 1, dmg: 8, skill: 'shield', skillName: 'Dusk Shield', skillDesc: '+2 defence for 1 round', cooldown: 3, color: '#2563eb', cloak: '#1d4ed8', skin: '#f2c79b', hair: '#3b2f2f' },
  archer: { name: 'Laras the Archer', short: 'Laras', hp: 21, move: 3, range: 3, dmg: 6, skill: 'double', skillName: 'Double Shot', skillDesc: '2 arrows, 4 dmg each', cooldown: 2, color: '#059669', cloak: '#047857', skin: '#e8b088', hair: '#14532d' },
  mage: { name: 'Bara the Fire Mage', short: 'Bara', hp: 19, move: 2, range: 2, dmg: 9, skill: 'blast', skillName: 'Ember Blast', skillDesc: '5 dmg in a 3x3 area + burning 2/round (range 3)', cooldown: 3, color: '#dc2626', cloak: '#991b1b', skin: '#c98a5e', hair: '#7c2d12' },
  healer: { name: 'Sari the Healer', short: 'Sari', hp: 19, move: 3, range: 2, dmg: 4, skill: 'heal', skillName: 'Mend', skillDesc: '+11 HP and +2 defence ward to an ally (range 2)', cooldown: 2, color: '#d97706', cloak: '#b45309', skin: '#f6d2ae', hair: '#92400e' },
};

// Enemy types — six silhouettes, six problems. Wraiths outrun the line, the
// Cultist mends the horde from the back, the King enrages and novas.
export const ENEMY_TYPES = {
  shade: { name: 'Lesser Shade', short: 'Shade', hp: 10, move: 2, range: 1, dmg: 4, color: '#7c3aed', trait: 'Hunts the nearest Guardian' },
  brute: { name: 'Greater Shade', short: 'Greater', hp: 20, move: 2, range: 1, dmg: 7, color: '#5b21b6', trait: 'Slow, hits like a falling gate' },
  darkarcher: { name: 'Shade Archer', short: 'S.Archer', hp: 12, move: 2, range: 3, dmg: 5, color: '#6d28d9', trait: 'Shoots from range 3, flees when hurt' },
  wraith: { name: 'Dusk Wraith', short: 'Wraith', hp: 9, move: 3, range: 1, dmg: 5, color: '#0ea5e9', trait: 'Fast — move 3, dives on your back line' },
  cultist: { name: 'Shade Cultist', short: 'Cultist', hp: 12, move: 2, range: 2, dmg: 3, color: '#db2777', trait: 'Mends a wounded Shade +5 HP each turn' },
  // Boss enrages below half HP: +2 damage and a shadow nova on everyone beside him.
  boss: { name: 'Shadow King', short: 'KING', hp: 34, move: 2, range: 2, dmg: 7, color: '#111827', trait: 'Hunts the weakest; enrage nova below half HP' },
};

const P = (type, x, y) => ({ type, side: 'player', x, y });
const E = (type, x, y) => ({ type, side: 'enemy', x, y });

export const MAPS = [
  {
    name: 'First Dusk', objective: 'Defeat every Shade',
    intro: 'The bell tolls. Sena holds the gate, Laras takes the hill.',
    terrain: [
      '..........',
      '..F.H..F..',
      '..........',
      '....BB....',
      '.V..~~..V.',
      '...H......',
      '..F.V..F..',
      '..........',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('shade', 4, 1), E('shade', 2, 2), E('brute', 6, 1), E('wraith', 8, 2)],
  },
  {
    name: 'Whispering Forest', objective: 'Defeat every Shade — kill the Cultist first',
    intro: 'Something in the trees is mending the horde. Find it.',
    terrain: [
      '.F...F....',
      'FFF.H.FF..',
      '..F..F....',
      '....BB....',
      '....~~....',
      '...F..F...',
      '.FF...FF..',
      '..V.F...V.',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('shade', 3, 1), E('cultist', 5, 0), E('brute', 4, 1), E('darkarcher', 7, 1), E('wraith', 1, 2)],
  },
  {
    name: 'Shadow River', objective: 'Cross the bridges, defeat every Shade',
    intro: 'Two bridges, one river of shadow. Hold the crossings.',
    terrain: [
      '..H....H..',
      '...~BB~...',
      '...~~~~...',
      '..V....V..',
      '.F......F.',
      '...~~~~...',
      '...~BB~...',
      '..........',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('shade', 2, 0), E('wraith', 7, 0), E('darkarcher', 4, 0), E('cultist', 5, 3), E('brute', 8, 1), E('brute', 1, 3)],
  },
  {
    name: 'Stone Fortress', objective: 'Defeat every Shade',
    intro: 'The old fortress fell in a night. Take it back stone by stone.',
    terrain: [
      '....##....',
      '..#.H..#..',
      '.V........',
      '...####...',
      '...#..#...',
      '.H......V.',
      '..#....#..',
      '....##....',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('brute', 4, 1), E('cultist', 5, 0), E('darkarcher', 2, 1), E('darkarcher', 7, 1), E('wraith', 1, 0), E('wraith', 8, 0)],
  },
  {
    name: 'Throne of the Shadow King', objective: 'Defeat the Shadow King!',
    intro: 'He hunts the weakest. Bait him, flank him, burn him down.',
    terrain: [
      '....##....',
      '..H....H..',
      '..F....F..',
      '....BB....',
      '....~~....',
      '..F.V..F..',
      '..........',
      '..........',
    ],
    players: [P('knight', 4, 7), P('archer', 2, 7), P('mage', 6, 7), P('healer', 5, 6)],
    enemies: [E('boss', 4, 1), E('brute', 2, 2), E('cultist', 6, 2), E('darkarcher', 1, 1), E('wraith', 8, 1)],
  },
];

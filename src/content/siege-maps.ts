/**
 * Garden Siege's gardens: each a field of squares or hexagons drawn as rows of letters.
 *
 *   .  lawn             #  rock: blocks the way, nothing grows on it
 *   ~  pond: blocks the way; water defenders on its bank strike harder
 *   ,  mud: pests wade through it slowly; nothing grows on it
 *   +  rich soil: whatever grows here reaches further
 *   1 2  rabbit holes: a walking pest that steps on one comes up out of its partner (same digit), once a pair
 *   v  a gap in the hedge (top row): pests come in here, taking turns when there are two
 *   ^  a gate to the bed (bottom row): pests make for the nearest
 *
 * `strength` multiplies every pest's strength in that garden, from the bot lab (`lab/siege.ts`).
 *
 * Every garden takes a tidy maze (Kyle's call on Dec 25). Walls go on every other row, counting from the
 * second, so there's an odd number of rows; whatever blocks the way or gives a spot an edge (rock, ponds, rich
 * soil) lies on those wall rows, and mud and rabbit holes on the rows between, where pests walk. `lab/mazes.ts`
 * measures the fit: the best tidy maze's way should be about 90% of the longest a search can find.
 */

export type MapShape = 'square' | 'hex';

export interface MapDef {
  id: string;
  name: string;
  blurb: string;
  shape: MapShape;
  rows: readonly string[];
  strength: number;
  startCoins: number;
  /** An earlier drawing of this garden, kept so that a game begun on it can be finished. */
  of?: string;
}

export const MAPS: readonly MapDef[] = [
  {
    id: 'kitchen', name: 'The Kitchen Garden', shape: 'square', strength: 1, startCoins: 40,
    blurb: 'An open lawn with nothing in the way. Build your walls through the rich soil: defenders on it are stronger. A good place to start.',
    rows: [
      '.....v.....',
      '...........',
      '...........',
      '..+.....+..',
      '...........',
      '.....+.....',
      '...........',
      '..+.....+..',
      '...........',
      '.....+.....',
      '...........',
      '..+.....+..',
      '...........',
      '...........',
      '.....^.....',
    ],
  },
  {
    id: 'rockery', name: 'The Rockery', shape: 'square', strength: 1, startCoins: 40,
    blurb: 'Three rows of rock are already part of your walls. There are two exits to cover.',
    rows: [
      '......v.....',
      '.....+...+..',
      '............',
      '.######..+..',
      '............',
      '...+........',
      '............',
      '..+..######.',
      '............',
      '........+...',
      '............',
      '.######..+..',
      '............',
      '......+.....',
      '..^......^..',
    ],
  },
  {
    id: 'meadow', name: 'Bee Meadow', shape: 'hex', strength: 0.96, startCoins: 40,
    blurb: 'Hexagon tiles. Each tile touches six others, so walls work a little differently.',
    rows: [
      '.....v.....',
      '...........',
      '...........',
      '..+.....+..',
      '...........',
      '....#...+..',
      '...........',
      '.+.......+.',
      '...........',
      '..+...#....',
      '...........',
      '..+.....+..',
      '...........',
      '...........',
      '.....^.....',
    ],
  },
  {
    id: 'twogates', name: 'Two Gates', shape: 'square', strength: 0.85, startCoins: 45,
    blurb: 'Two entrances, split by rock. Pests take turns between them, so join the two paths early and one maze covers both.',
    rows: [
      '..v.......v..',
      '......#......',
      '......#......',
      '.....+#+.....',
      '.............',
      '...+.....+...',
      '.............',
      '......+......',
      '.............',
      '..#...+...#..',
      '.............',
      '......+......',
      '.............',
      '.............',
      '......^......',
    ],
  },
  {
    id: 'water', name: 'The Water Garden', shape: 'square', strength: 1.08, startCoins: 40,
    blurb: 'Ponds with a muddy crossing between them. Mud slows pests, and water defenders next to a pond get +50% damage.',
    rows: [
      '.....v......',
      '......+.....',
      '............',
      '..~~~+.~~~..',
      '...,,,,,,...',
      '..~~~..~~~..',
      '............',
      '..+......+..',
      '............',
      '..~~~..~~~..',
      '...,,,,,,...',
      '..~~~.+~~~..',
      '............',
      '.....+......',
      '......^.....',
    ],
  },
  {
    id: 'warren', name: 'The Warren', shape: 'square', strength: 1.5, startCoins: 40,
    blurb: 'Pests that step on a rabbit hole come out of the other one. Lead them to the lower hole to send them back to the top.',
    rows: [
      '1.....v.....',
      '........+...',
      '............',
      '...##+.##...',
      '............',
      '..+......+..',
      '............',
      '...##.+##...',
      '............',
      '...+....+...',
      '.....1......',
      '...##+.##...',
      '............',
      '............',
      '.....^......',
    ],
  },
  {
    id: 'greatlawn', name: 'The Great Lawn', shape: 'square', strength: 1.3, startCoins: 50,
    blurb: 'A huge lawn, 17 by 21 tiles, from corner to corner. Build your walls across or down: both work. Pinch to zoom in.',
    rows: [
      'v................',
      '.......+.........',
      '.................',
      '.................',
      '.................',
      '.....+.....+.....',
      '.................',
      '.................',
      '.................',
      '...+.........+...',
      '.................',
      '...+.........+...',
      '.................',
      '.................',
      '.................',
      '.....+.....+.....',
      '.................',
      '.................',
      '.................',
      '.........+.......',
      '................^',
    ],
  },
  {
    id: 'honeycomb', name: 'The Honeycomb', shape: 'hex', strength: 1.18, startCoins: 50,
    blurb: 'A huge hexagon map with rocks, and a muddy crossing between four ponds.',
    rows: [
      '.......v.......',
      '...............',
      '...............',
      '...##......+...',
      '...............',
      '...+......##...',
      '...............',
      '...+.......+...',
      '...............',
      '...~~~+.~~~....',
      '....,,,,,,.....',
      '...~~~.+~~~....',
      '...............',
      '...+.......+...',
      '...............',
      '...##......+...',
      '...............',
      '....+.....##...',
      '...............',
      '...............',
      '.......^.......',
    ],
  },
];

const open = (w: number, h: number, entry: number, exit: number) =>
  Array.from({ length: h }, (_, r) => (r === 0 ? '.'.repeat(entry) + 'v' + '.'.repeat(w - entry - 1)
    : r === h - 1 ? '.'.repeat(exit) + '^' + '.'.repeat(w - exit - 1) : '.'.repeat(w)));

/** The gardens as they were drawn until Dec 25, 2026: only for games begun on them. */
export const OLD_MAPS: readonly MapDef[] = [
  {
    id: 'kitchen~1', of: 'kitchen', name: 'The Kitchen Garden', shape: 'square', strength: 1, startCoins: 40,
    blurb: 'An open lawn with nothing in the way. A good place to start.',
    rows: open(11, 14, 5, 5),
  },
  {
    id: 'rockery~1', of: 'rockery', name: 'The Rockery', shape: 'square', strength: 0.95, startCoins: 40,
    blurb: 'Rows of rock already make part of a maze. There are two exits to cover.',
    rows: [
      '......v.....',
      '............',
      '............',
      '...........+',
      '.######.....',
      '............',
      '....+.......',
      '............',
      '.....######.',
      '............',
      '..+.........',
      '............',
      '.######.....',
      '............',
      '........+...',
      '..^......^..',
    ],
  },
  {
    id: 'meadow~1', of: 'meadow', name: 'Bee Meadow', shape: 'hex', strength: 0.96, startCoins: 40,
    blurb: 'Hexagon tiles. Each tile touches six others, so walls work a little differently.',
    rows: [
      '.....v.....',
      '...........',
      '...........',
      '..+.....+..',
      '...........',
      '....#......',
      '...........',
      '.+.......+.',
      '...........',
      '......#....',
      '...........',
      '..+.....+..',
      '...........',
      '...........',
      '...........',
      '.....^.....',
    ],
  },
  {
    id: 'twogates~1', of: 'twogates', name: 'Two Gates', shape: 'square', strength: 0.72, startCoins: 45,
    blurb: 'Two entrances. Pests take turns between them, so your maze needs to cover both.',
    rows: [
      '..v.......v..',
      '.............',
      '......#......',
      '......#......',
      '.....+#+.....',
      '.............',
      '.............',
      '..#.......#..',
      '.............',
      '.............',
      '.....+.+.....',
      '.............',
      '.............',
      '.............',
      '......^......',
    ],
  },
  {
    id: 'water~1', of: 'water', name: 'The Water Garden', shape: 'square', strength: 0.86, startCoins: 40,
    blurb: 'Two ponds with mud around them. Water defenders next to a pond get +50% damage.',
    rows: [
      '.....v......',
      '............',
      '............',
      '....,,,,....',
      '...~~~~~~...',
      '..+~~~~~~+..',
      '...~~~~~~...',
      '...,,..,,...',
      '............',
      '...,,..,,...',
      '...~~~~~~...',
      '..+~~~~~~+..',
      '...~~~~~~...',
      '....,,,,....',
      '............',
      '............',
      '......^.....',
    ],
  },
  {
    id: 'warren~1', of: 'warren', name: 'The Warren', shape: 'square', strength: 0.78, startCoins: 40,
    blurb: 'Pests that step on a rabbit hole come out of its partner. Lead them to the lower holes to send them back to the top.',
    rows: [
      '......v.....',
      '............',
      '..1......2..',
      '............',
      '...#....#...',
      '...#....#...',
      '............',
      '............',
      '............',
      '...#....#...',
      '...#....#...',
      '............',
      '............',
      '..2......1..',
      '............',
      '.....^......',
    ],
  },
  {
    id: 'greatlawn~1', of: 'greatlawn', name: 'The Great Lawn', shape: 'square', strength: 0.86, startCoins: 50,
    blurb: 'A huge lawn, 16 by 22 tiles. Pinch to zoom in.',
    rows: open(16, 22, 7, 8).map((row, r) => (r === 6 || r === 15 ? row.slice(0, 4) + '+' + row.slice(5, 11) + '+' + row.slice(12) : row)),
  },
  {
    id: 'honeycomb~1', of: 'honeycomb', name: 'The Honeycomb', shape: 'hex', strength: 0.75, startCoins: 50,
    blurb: 'A huge hexagon map with rocks, a pond and mud.',
    rows: [
      '.......v.......',
      '...............',
      '...............',
      '...##......+...',
      '...............',
      '..+.......##...',
      '...............',
      '......~~~......',
      '.....~~~~......',
      '......~~~..+...',
      '...............',
      '..##...........',
      '...........##..',
      '.+.............',
      '......,,,......',
      '...............',
      '...#.......+...',
      '...#...........',
      '...............',
      '.......#.......',
      '...............',
      '.......^.......',
    ],
  },
];

export const mapById = (id: string): MapDef => MAPS.find((m) => m.id === id) ?? OLD_MAPS.find((m) => m.id === id) ?? MAPS[0]!;
/** The garden a map is, as it's drawn now: itself, or what an earlier drawing has become. */
export const gardenOf = (id: string): MapDef => { const m = mapById(id); return m.of ? mapById(m.of) : m; };

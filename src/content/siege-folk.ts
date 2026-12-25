/**
 * Garden Siege's folk: who defends the garden. The Wild Garden's defenders come from four elements and any
 * keeper can lead them; each keeper also has a folk of their own, with three branches, thirteen defenders
 * and one rule nobody else has. Every branch can take two grafts, each a choice of two, that change
 * every defender on it for the season. Balance numbers live here; the rules live in src/core/siege.
 */
import type { Aim, Defender, DefenderId, Level, Tricks } from './siege';
import type { KeeperId } from './keepers';
import { modsText } from './siege-text';

export type FolkId = 'wild' | 'burrow' | 'dusk' | 'flock' | 'grove';
export const FOLK_IDS: readonly FolkId[] = ['wild', 'burrow', 'dusk', 'flock', 'grove'];

/** A branch of a folk's tree. The Wild Garden's are its four elements. */
export type Branch =
  | 'water' | 'earth' | 'air' | 'sun'
  | 'teeth' | 'paws' | 'stores'
  | 'wings' | 'shadow' | 'glow'
  | 'song' | 'beak' | 'sky'
  | 'spores' | 'vines' | 'snappers';

export type FolkDefenderId =
  | 'whitestag'
  | 'shrew' | 'rabbit' | 'woodmouse' | 'weasel' | 'stoat' | 'hare' | 'dormouse' | 'squirrel' | 'harvestmouse' | 'wolverine' | 'boar' | 'beaver' | 'bear'
  | 'bat' | 'cat' | 'glowworm' | 'noctule' | 'nightjar' | 'wildcat' | 'rat' | 'firefly' | 'moonflower' | 'barnowl' | 'lynx' | 'wisp' | 'wolf'
  | 'wren' | 'woodpecker' | 'swallow' | 'blackbird' | 'skylark' | 'jay' | 'shrike' | 'swift' | 'starlings' | 'nightingale' | 'raven' | 'falcon' | 'eagle'
  | 'puffball' | 'ivy' | 'sundew' | 'flyagaric' | 'inkcap' | 'bindweed' | 'nettle' | 'flytrap' | 'pitcher' | 'fairyring' | 'blackthorn' | 'titanarum' | 'yew';

export interface Folk {
  id: FolkId;
  name: string;
  /** Who leads them, or null when any keeper can. */
  keeper: KeeperId | null;
  branches: readonly Branch[];
  /** What the player calls a branch, and several. */
  word: string;
  words: string;
  /** Who they are, for the choice at the start of a season. */
  text: string;
  /** Their own rule: its name, and what it does. */
  rule: { name: string; text: string };
  legend: DefenderId;
  /** Multiplies every defender's harm: keeps the folk level with each other. */
  harm: number;
}

export const FOLK: Record<FolkId, Folk> = {
  wild: {
    id: 'wild', name: 'The Wild Garden', keeper: null, branches: ['water', 'earth', 'air', 'sun'], word: 'element', words: 'elements', legend: 'whitestag', harm: 1,
    text: 'Frogs, hedgehogs, thrushes and marigolds. Combine any two elements to make a hybrid.',
    rule: { name: 'Companions', text: '+16% damage for each different element next to a defender.' },
  },
  burrow: {
    id: 'burrow', name: 'The Burrow', keeper: 'badger', branches: ['teeth', 'paws', 'stores'], word: 'branch', words: 'branches', legend: 'bear', harm: 1.53,
    text: 'Tough little animals. Strong up close, with stuns, knockback and extra coins.',
    rule: { name: 'Kin', text: '+16% damage for each defender of the same branch next to it. Plant them in rows.' },
  },
  dusk: {
    id: 'dusk', name: 'The Dusk', keeper: 'fox', branches: ['wings', 'shadow', 'glow'], word: 'branch', words: 'branches', legend: 'wolf', harm: 1.02,
    text: 'Bats, cats and glowing things. Strong first hits, and they weaken pests.',
    rule: { name: 'Nightfall', text: 'Waves 2, 5, 8, 11, 14, 17 and 20 happen at night. At night, your defenders get +60% damage and +0.4 range.' },
  },
  flock: {
    id: 'flock', name: 'The Flock', keeper: 'robin', branches: ['song', 'beak', 'sky'], word: 'branch', words: 'branches', legend: 'eagle', harm: 0.79,
    text: 'Birds with long range and songs that buff each other.',
    rule: { name: 'Wings', text: 'Between waves, you can move any bird to another bramble for free.' },
  },
  grove: {
    id: 'grove', name: 'The Undergrowth', keeper: 'tortoise', branches: ['spores', 'vines', 'snappers'], word: 'branch', words: 'branches', legend: 'yew', harm: 0.86,
    text: 'Mushrooms, vines and carnivorous plants. Poison, slows and heavy bites.',
    rule: { name: 'Deep roots', text: '+5% damage for each wave a defender has been in the garden, up to +60%. Plant early.' },
  },
};
export const folkById = (id: string | undefined): Folk => FOLK[id as FolkId] ?? FOLK.wild;
/** The numbers behind the folk's rules. */
export const RULE = { kin: 0.16, night: { every: 3, from: 2, harm: 0.6, reach: 0.4 }, roots: { each: 0.05, most: 0.6 } } as const;

/** Each branch: its name, whose it is, and the defender it starts from. */
export const BRANCHES: Record<Branch, { id: Branch; name: string; folk: FolkId; defender: DefenderId; text: string }> = {
  water: { id: 'water', name: 'Water', folk: 'wild', defender: 'frog', text: 'Fast, and slows pests' },
  earth: { id: 'earth', name: 'Earth', folk: 'wild', defender: 'hedgehog', text: 'Ignores armor' },
  air: { id: 'air', name: 'Wind', folk: 'wild', defender: 'thrush', text: 'Long range, anti-air' },
  sun: { id: 'sun', name: 'Sun', folk: 'wild', defender: 'marigold', text: 'Hits everything near' },
  teeth: { id: 'teeth', name: 'Teeth', folk: 'burrow', defender: 'shrew', text: 'High damage to one pest' },
  paws: { id: 'paws', name: 'Paws', folk: 'burrow', defender: 'rabbit', text: 'Knockback and slows' },
  stores: { id: 'stores', name: 'Stores', folk: 'burrow', defender: 'woodmouse', text: 'Long range and coins' },
  wings: { id: 'wings', name: 'Wings', folk: 'dusk', defender: 'bat', text: 'Long range, anti-air' },
  shadow: { id: 'shadow', name: 'Shadow', folk: 'dusk', defender: 'cat', text: 'Strong first hits' },
  glow: { id: 'glow', name: 'Glow', folk: 'dusk', defender: 'glowworm', text: 'Weakens pests' },
  song: { id: 'song', name: 'Song', folk: 'flock', defender: 'wren', text: 'Buffs other birds' },
  beak: { id: 'beak', name: 'Beak', folk: 'flock', defender: 'woodpecker', text: 'Heavy hits, ignores armor' },
  sky: { id: 'sky', name: 'Sky', folk: 'flock', defender: 'swallow', text: 'Fast, long range, anti-air' },
  spores: { id: 'spores', name: 'Spores', folk: 'grove', defender: 'puffball', text: 'Poison and splash' },
  vines: { id: 'vines', name: 'Vines', folk: 'grove', defender: 'ivy', text: 'Slows and stuns' },
  snappers: { id: 'snappers', name: 'Snappers', folk: 'grove', defender: 'sundew', text: 'Slow, heavy bites' },
};
export const isBranch = (b: string): b is Branch => b in BRANCHES;

// ---- Defenders -------------------------------------------------------------------------------------
type L = Omit<Level, 'cost'>;
const priced = (costs: readonly number[]) => (...l: [L, L, L]): Level[] => l.map((x, i) => ({ cost: costs[i]!, ...x }));
const start = (...costs: [number, number, number]) => priced(costs);
const grown = priced([18, 14, 22]);
const great = priced([55, 35, 50]);
const legend = priced([90, 55, 75]);

type D = Omit<Defender, 'elements' | 'tier' | 'levels' | 'text' | 'name' | 'role' | 'id' | 'air' | 'pierce'>;
const make = (tier: Defender['tier'], id: FolkDefenderId, name: string, elements: readonly Branch[], role: string, text: string, reach: Defender['air'], pierce: boolean, levels: Level[], more: D = {}): Defender =>
  ({ id, name, role, tier, elements, air: reach, pierce, text, levels, ...more });
const strong: { aim: Aim } = { aim: 'strong' }, last: { aim: Aim } = { aim: 'last' };
const B: readonly Branch[] = FOLK.burrow.branches, K: readonly Branch[] = FOLK.dusk.branches, F: readonly Branch[] = FOLK.flock.branches, U: readonly Branch[] = FOLK.grove.branches;

const LIST: readonly Defender[] = [
  make(4, 'whitestag', 'White stag', FOLK.wild.branches, 'Hits 4, buffs others', 'Hits several pests at once, slows them, and makes nearby defenders stronger.', 'double', true, legend(
    { damage: 33, range: 3.4, every: 0.9, targets: 3, slow: 0.6, slowFor: 1.5, heartens: { range: 3, by: 0.2 } },
    { damage: 50, range: 3.7, every: 0.85, targets: 4, slow: 0.55, slowFor: 1.5, heartens: { range: 3.4, by: 0.3 } },
    { damage: 76, range: 4, every: 0.8, targets: 4, slow: 0.5, slowFor: 1.5, heartens: { range: 3.8, by: 0.4 } })),

  // The Burrow
  make(1, 'shrew', 'Shrew', ['teeth'], 'Fast, one target', 'Very fast bites that get stronger the longer it attacks the same pest.', 'no', false, start(5, 6, 12)(
    { damage: 1.6, range: 1.8, every: 0.5, ramps: { each: 0.1, most: 0.6 } }, { damage: 2.6, range: 2, every: 0.45, ramps: { each: 0.1, most: 0.6 } }, { damage: 4.4, range: 2.2, every: 0.4, ramps: { each: 0.1, most: 0.8 } })),
  make(1, 'rabbit', 'Rabbit', ['paws'], 'Knocks pests back', 'Slow, heavy kicks that knock pests back along the path.', 'no', true, start(7, 8, 14)(
    { damage: 4.8, range: 1.8, every: 1.3, push: 0.5 }, { damage: 7.8, range: 1.9, every: 1.2, push: 0.6 }, { damage: 13, range: 2, every: 1.15, push: 0.8 })),
  make(1, 'woodmouse', 'Wood mouse', ['stores'], 'Long range, earns coins', 'Long range, and strong against flying pests. Earns extra coins.', 'double', false, start(8, 8, 14)(
    { damage: 2.2, range: 2.7, every: 0.85, coinEvery: 6 }, { damage: 3.3, range: 3, every: 0.8, coinEvery: 6 }, { damage: 4.8, range: 3.3, every: 0.65, coinEvery: 5 })),
  make(2, 'weasel', 'Weasel', ['teeth'], 'High damage, one target', 'Attacks the strongest pest and gets stronger with every hit on it.', 'no', true, grown(
    { damage: 15, range: 2.1, every: 0.6, ramps: { each: 0.12, most: 1 } }, { damage: 22, range: 2.3, every: 0.55, ramps: { each: 0.12, most: 1.2 } }, { damage: 32, range: 2.5, every: 0.5, ramps: { each: 0.12, most: 1.5 } }), strong),
  make(2, 'stoat', 'Stoat', ['teeth'], 'Stuns everything near', 'Stuns every pest in range.', 'yes', false, grown(
    { damage: 5, range: 2, every: 2.8, targets: 99, stun: 0.7 }, { damage: 8, range: 2.2, every: 2.7, targets: 99, stun: 0.85 }, { damage: 13, range: 2.5, every: 2.6, targets: 99, stun: 1.0 })),
  make(2, 'hare', 'Hare', ['paws'], 'Knocks back several', 'Kicks several pests at once and knocks them back.', 'no', true, grown(
    { damage: 7, range: 2.4, every: 0.95, targets: 2, push: 0.5 }, { damage: 11, range: 2.6, every: 0.9, targets: 2, push: 0.6 }, { damage: 16, range: 2.8, every: 0.85, targets: 3, push: 0.8 })),
  make(2, 'dormouse', 'Dormouse', ['paws'], 'Slows everything near', 'Slows every pest in range. Deals little damage.', 'yes', false, grown(
    { damage: 2.5, range: 2.2, every: 1, targets: 99, slow: 0.62, slowFor: 1.4 }, { damage: 4, range: 2.5, every: 1, targets: 99, slow: 0.56, slowFor: 1.5 }, { damage: 6.5, range: 2.8, every: 0.95, targets: 99, slow: 0.5, slowFor: 1.6 })),
  make(2, 'squirrel', 'Squirrel', ['stores'], 'Splash damage', 'Throws nuts that damage a whole group of pests.', 'yes', false, grown(
    { damage: 4.5, range: 3, every: 1.05, splash: 0.9 }, { damage: 6.7, range: 3.3, every: 1, splash: 1 }, { damage: 10, range: 3.6, every: 0.9, splash: 1.15 })),
  make(2, 'harvestmouse', 'Harvest mouse', ['stores'], 'Earns coins', 'Earns coins after every wave and deals light damage.', 'yes', false, grown(
    { damage: 6, range: 2.6, every: 0.8, honey: 4 }, { damage: 9, range: 2.8, every: 0.75, honey: 7 }, { damage: 14, range: 3, every: 0.7, honey: 11 })),
  make(3, 'wolverine', 'Wolverine', ['teeth'], 'Boss killer', 'Huge damage to one pest. Best against giants and bosses.', 'no', true, great(
    { damage: 62, range: 2.6, every: 0.7, ramps: { each: 0.12, most: 1 }, big: 1.5 }, { damage: 95, range: 2.8, every: 0.65, ramps: { each: 0.12, most: 1.2 }, big: 1.5 }, { damage: 145, range: 3, every: 0.6, ramps: { each: 0.12, most: 1.5 }, big: 1.6 }), strong),
  make(3, 'boar', 'Wild boar', ['paws'], 'Hits a whole line', 'Charges in a straight line, knocking back every pest it hits.', 'no', true, great(
    { damage: 42, range: 3, every: 1.6, line: true, push: 0.9 }, { damage: 64, range: 3.3, every: 1.5, line: true, push: 1.1 }, { damage: 98, range: 3.7, every: 1.4, line: true, push: 1.4 })),
  make(3, 'beaver', 'Beaver', ['stores'], 'Boosts brambles', 'Makes nearby brambles much stronger and earns coins.', 'no', true, great(
    { damage: 21, range: 2.4, every: 1.4, targets: 99, rouses: { range: 3, harm: 7 }, honey: 5 }, { damage: 33, range: 2.6, every: 1.35, targets: 99, rouses: { range: 3.4, harm: 11 }, honey: 8 }, { damage: 50, range: 2.9, every: 1.3, targets: 99, rouses: { range: 3.8, harm: 16 }, honey: 12 })),
  make(4, 'bear', 'Bear', B, 'Hits and stuns all', 'Hits and stuns everything around it. Extra damage to giants and bosses.', 'yes', true, legend(
    { damage: 48, range: 2.9, every: 1.6, targets: 99, stun: 0.25, big: 1.6 }, { damage: 72, range: 3.1, every: 1.5, targets: 99, stun: 0.3, big: 1.6 }, { damage: 108, range: 3.3, every: 1.4, targets: 99, stun: 0.35, big: 1.8 })),

  // The Dusk
  make(1, 'bat', 'Bat', ['wings'], 'Long range, chains', 'Long range, and strong against flying pests. Attacks chain to a second pest.', 'double', false, start(8, 8, 14)(
    { damage: 1.6, range: 2.5, every: 0.8, leaps: 1 }, { damage: 2.4, range: 2.8, every: 0.75, leaps: 1 }, { damage: 3.4, range: 3.1, every: 0.6, leaps: 1 })),
  make(1, 'cat', 'Cat', ['shadow'], 'Strong first hit', 'Attacks the last pest in line. Best against pests that haven\'t been hurt yet.', 'no', true, start(7, 8, 14)(
    { damage: 4, range: 1.7, every: 1.2, fresh: 2 }, { damage: 6, range: 1.8, every: 1.1, fresh: 2 }, { damage: 9.5, range: 2, every: 1.05, fresh: 2 }), last),
  make(1, 'glowworm', 'Glow-worm', ['glow'], 'Weakens pests', 'Makes every pest in range take more damage from all your defenders.', 'yes', false, start(7, 8, 13)(
    { damage: 1.4, range: 1.8, every: 0.9, targets: 99, mark: { more: 0.15, seconds: 1.5 } }, { damage: 2.1, range: 2, every: 0.9, targets: 99, mark: { more: 0.2, seconds: 1.5 } }, { damage: 3, range: 2.2, every: 0.85, targets: 99, mark: { more: 0.25, seconds: 1.8 } })),
  make(2, 'noctule', 'Noctule', ['wings'], 'Long range, hits 3', 'Hits several pests at once from far away. Strong against flying pests.', 'double', false, grown(
    { damage: 3.6, range: 3, every: 0.75, targets: 3 }, { damage: 5.4, range: 3.3, every: 0.7, targets: 3 }, { damage: 7.6, range: 3.6, every: 0.65, targets: 4 })),
  make(2, 'nightjar', 'Nightjar', ['wings'], 'Very long range', 'Slow, heavy hits from very far away. Best against pests at full health.', 'double', true, grown(
    { damage: 13, range: 3.6, every: 1.6, fresh: 2 }, { damage: 20, range: 4, every: 1.5, fresh: 2 }, { damage: 30, range: 4.4, every: 1.4, fresh: 2.2 }), last),
  make(2, 'wildcat', 'Wildcat', ['shadow'], 'Huge first hit', 'Huge damage to pests that haven\'t been hurt yet.', 'no', true, grown(
    { damage: 24, range: 2, every: 1.15, fresh: 3 }, { damage: 37, range: 2.2, every: 1.1, fresh: 3 }, { damage: 58, range: 2.4, every: 1, fresh: 3 }), last),
  make(2, 'rat', 'Rat', ['shadow'], 'Finishes hurt pests', 'Extra damage to pests at half health or less. Earns extra coins.', 'no', true, grown(
    { damage: 13, range: 2, every: 0.8, low: 1.6, coinEvery: 3 }, { damage: 19.5, range: 2.1, every: 0.75, low: 1.7, coinEvery: 3 }, { damage: 30, range: 2.3, every: 0.7, low: 1.8, coinEvery: 2 })),
  make(2, 'firefly', 'Firefly', ['glow'], 'Weakens a group', 'Weakens several pests at long range, so everything hurts them more.', 'yes', false, grown(
    { damage: 3.4, range: 2.8, every: 0.9, targets: 4, mark: { more: 0.25, seconds: 3 } }, { damage: 5.2, range: 3.1, every: 0.85, targets: 5, mark: { more: 0.32, seconds: 3 } }, { damage: 8, range: 3.4, every: 0.8, targets: 6, mark: { more: 0.4, seconds: 3.5 } })),
  make(2, 'moonflower', 'Moonflower', ['glow'], 'Buffs speed and range', 'Gives nearby defenders more attack speed and range.', 'yes', false, grown(
    { damage: 3, range: 2, every: 1, targets: 99, hastens: { range: 1.9, by: 0.26 }, stretches: { range: 1.9, by: 0.3 } }, { damage: 5, range: 2.2, every: 1, targets: 99, hastens: { range: 2.4, by: 0.4 }, stretches: { range: 2.4, by: 0.4 } }, { damage: 7.5, range: 2.4, every: 0.9, targets: 99, hastens: { range: 2.9, by: 0.58 }, stretches: { range: 2.9, by: 0.5 } })),
  make(3, 'barnowl', 'Barn owl', ['wings'], 'Long range finisher', 'Very long range. Instantly defeats pests that are low on health.', 'double', true, great(
    { damage: 20, range: 4, every: 1, targets: 2, ends: 0.15 }, { damage: 30, range: 4.4, every: 0.95, targets: 2, ends: 0.18 }, { damage: 44, range: 4.8, every: 0.9, targets: 2, ends: 0.22 })),
  make(3, 'lynx', 'Lynx', ['shadow'], 'Hits, then chains', 'Heavy hits that chain from pest to pest. Best against pests at full health.', 'no', true, great(
    { damage: 40, range: 2.7, every: 1.15, fresh: 2, leaps: 2 }, { damage: 60, range: 3, every: 1.05, fresh: 2, leaps: 3 }, { damage: 90, range: 3.3, every: 0.95, fresh: 2.2, leaps: 4 }), last),
  make(3, 'wisp', 'Will-o\'-the-wisp', ['glow'], 'Sends pests back', 'Knocks back every pest in range and makes them take more damage.', 'yes', true, great(
    { damage: 18, range: 2.6, every: 2.6, targets: 99, push: 1.6, mark: { more: 0.3, seconds: 3 } }, { damage: 28, range: 2.9, every: 2.4, targets: 99, push: 2, mark: { more: 0.38, seconds: 3 } }, { damage: 44, range: 3.2, every: 2.2, targets: 99, push: 2.5, mark: { more: 0.48, seconds: 3.5 } })),
  make(4, 'wolf', 'Wolf', K, 'Hits 3, buffs others', 'Heavy hits on several pests, and makes nearby defenders stronger.', 'yes', true, legend(
    { damage: 56, range: 3.2, every: 1.1, targets: 3, fresh: 1.5, heartens: { range: 3.2, by: 0.22 } }, { damage: 85, range: 3.5, every: 1, targets: 3, fresh: 1.6, heartens: { range: 3.6, by: 0.32 } }, { damage: 130, range: 3.8, every: 0.9, targets: 4, fresh: 1.8, heartens: { range: 4, by: 0.42 } })),

  // The Flock
  make(1, 'wren', 'Wren', ['song'], 'Buffs neighbors', 'Its song gives the defenders next to it more damage.', 'yes', false, start(6, 7, 12)(
    { damage: 2.1, range: 1.9, every: 0.7, heartens: { range: 1.5, by: 0.1 } }, { damage: 3.2, range: 2.1, every: 0.65, heartens: { range: 1.5, by: 0.15 } }, { damage: 5, range: 2.3, every: 0.6, heartens: { range: 1.6, by: 0.2 } })),
  make(1, 'woodpecker', 'Woodpecker', ['beak'], 'Ignores armor', 'Very fast attacks that ignore armor and get stronger on the same pest.', 'no', true, start(7, 8, 14)(
    { damage: 2, range: 1.5, every: 0.5, ramps: { each: 0.08, most: 0.6 } }, { damage: 3.1, range: 1.6, every: 0.45, ramps: { each: 0.08, most: 0.6 } }, { damage: 5, range: 1.8, every: 0.4, ramps: { each: 0.08, most: 0.8 } })),
  make(1, 'swallow', 'Swallow', ['sky'], 'Long range, anti-air', 'Fast attacks at long range. Strong against flying pests.', 'double', false, start(8, 8, 14)(
    { damage: 2.1, range: 2.7, every: 0.75 }, { damage: 3.1, range: 3, every: 0.65 }, { damage: 4.2, range: 3.3, every: 0.52 })),
  make(2, 'blackbird', 'Blackbird', ['song'], 'Buffs damage', 'Its song gives nearby defenders much more damage.', 'yes', false, grown(
    { damage: 5, range: 2.4, every: 0.9, heartens: { range: 2, by: 0.28 } }, { damage: 8, range: 2.6, every: 0.85, heartens: { range: 2.5, by: 0.4 } }, { damage: 12, range: 2.8, every: 0.8, heartens: { range: 3, by: 0.55 } })),
  make(2, 'skylark', 'Skylark', ['song'], 'Buffs speed and range', 'Its song gives nearby defenders more attack speed and range.', 'double', false, grown(
    { damage: 3.4, range: 2.8, every: 0.8, hastens: { range: 2, by: 0.24 }, stretches: { range: 2, by: 0.25 } }, { damage: 5.2, range: 3, every: 0.75, hastens: { range: 2.5, by: 0.36 }, stretches: { range: 2.5, by: 0.35 } }, { damage: 8, range: 3.2, every: 0.7, hastens: { range: 3, by: 0.5 }, stretches: { range: 3, by: 0.45 } })),
  make(2, 'jay', 'Jay', ['beak'], 'Splash damage', 'Drops acorns that damage a whole group of pests.', 'yes', false, grown(
    { damage: 6, range: 3, every: 1.1, splash: 1 }, { damage: 9, range: 3.3, every: 1.05, splash: 1.1 }, { damage: 14, range: 3.6, every: 0.95, splash: 1.2 })),
  make(2, 'shrike', 'Shrike', ['beak'], 'Poison, one target', 'Attacks the strongest pest and poisons it.', 'yes', true, grown(
    { damage: 9, range: 2.1, every: 1, venom: { share: 0.03, seconds: 3 } }, { damage: 14, range: 2.3, every: 0.95, venom: { share: 0.04, seconds: 3 } }, { damage: 21, range: 2.5, every: 0.9, venom: { share: 0.05, seconds: 3.5 } }), strong),
  make(2, 'swift', 'Swift', ['sky'], 'Very fast, long range', 'The fastest attacks in the game, at long range. Strong against flying pests.', 'double', false, grown(
    { damage: 2.9, range: 3.2, every: 0.42, targets: 2 }, { damage: 4, range: 3.5, every: 0.38, targets: 2 }, { damage: 5.8, range: 3.8, every: 0.34, targets: 3 })),
  make(2, 'starlings', 'Starlings', ['sky'], 'Best against crowds', 'Hits every pest in range. The more pests, the more damage to each.', 'yes', false, grown(
    { damage: 2.3, range: 2.4, every: 0.7, targets: 99, crowd: 0.07 }, { damage: 3.5, range: 2.6, every: 0.65, targets: 99, crowd: 0.07 }, { damage: 5.2, range: 2.9, every: 0.6, targets: 99, crowd: 0.08 })),
  make(3, 'nightingale', 'Nightingale', ['song'], 'Big buffs, wide area', 'Its song gives defenders over a wide area more damage and attack speed.', 'yes', false, great(
    { damage: 13, range: 3, every: 0.8, targets: 2, heartens: { range: 3, by: 0.36 }, hastens: { range: 3, by: 0.2 } }, { damage: 20, range: 3.3, every: 0.75, targets: 2, heartens: { range: 3.4, by: 0.5 }, hastens: { range: 3.4, by: 0.28 } }, { damage: 31, range: 3.6, every: 0.7, targets: 3, heartens: { range: 3.8, by: 0.68 }, hastens: { range: 3.8, by: 0.36 } })),
  make(3, 'raven', 'Raven', ['beak'], 'Heavy hits, earns coins', 'Heavy damage, and more to pests at half health or less. Earns extra coins.', 'yes', true, great(
    { damage: 54, range: 3, every: 0.8, low: 1.8, coinEvery: 2 }, { damage: 82, range: 3.3, every: 0.75, low: 1.8, coinEvery: 2 }, { damage: 125, range: 3.6, every: 0.7, low: 2, coinEvery: 2 })),
  make(3, 'falcon', 'Peregrine', ['sky'], 'Huge range, one target', 'Attacks the strongest pest across most of the map.', 'double', true, great(
    { damage: 55, range: 6, every: 1.5, nth: { n: 3, times: 3 } }, { damage: 83, range: 6.6, every: 1.4, nth: { n: 3, times: 3 } }, { damage: 125, range: 7.4, every: 1.3, nth: { n: 3, times: 3 } }), strong),
  make(4, 'eagle', 'Golden eagle', F, 'Hits anywhere', 'Attacks the two strongest pests anywhere on the map, with splash damage.', 'double', true, legend(
    { damage: 36, range: 14, every: 1.35, targets: 2, splash: 0.9 }, { damage: 52, range: 14, every: 1.25, targets: 2, splash: 1 }, { damage: 75, range: 14, every: 1.1, targets: 2, splash: 1.1 }), strong),

  // The Undergrowth
  make(1, 'puffball', 'Puffball', ['spores'], 'Splash and poison', 'Damages and poisons a small group of pests.', 'yes', false, start(8, 9, 15)(
    { damage: 2.2, range: 2.2, every: 1.1, splash: 0.8, venom: { share: 0.01, seconds: 2 } }, { damage: 3.3, range: 2.4, every: 1.05, splash: 0.9, venom: { share: 0.012, seconds: 2 } }, { damage: 4.8, range: 2.6, every: 0.95, splash: 1, venom: { share: 0.015, seconds: 2.5 } })),
  make(1, 'ivy', 'Ivy', ['vines'], 'Slows a few at once', 'Slows a few pests at a time.', 'no', false, start(6, 7, 13)(
    { damage: 1.9, range: 1.6, every: 0.8, targets: 2, slow: 0.65, slowFor: 1.2 }, { damage: 2.8, range: 1.8, every: 0.75, targets: 2, slow: 0.6, slowFor: 1.3 }, { damage: 4.2, range: 2, every: 0.7, targets: 2, slow: 0.5, slowFor: 1.5 })),
  make(1, 'sundew', 'Sundew', ['snappers'], 'Anti-air, ignores armor', 'Short range, but strong against flying pests and armor.', 'double', true, start(7, 8, 14)(
    { damage: 3.8, range: 1.9, every: 1.1 }, { damage: 5.7, range: 2.05, every: 1.05 }, { damage: 9, range: 2.25, every: 1 })),
  make(2, 'flyagaric', 'Fly agaric', ['spores'], 'Strong poison', 'Poisons a group of pests. Best against pests with a lot of health.', 'yes', true, grown(
    { damage: 3, range: 2.4, every: 1.3, splash: 0.9, venom: { share: 0.018, seconds: 3.5 } }, { damage: 4.5, range: 2.7, every: 1.25, splash: 1, venom: { share: 0.025, seconds: 3.5 } }, { damage: 7, range: 3, every: 1.2, splash: 1.1, venom: { share: 0.032, seconds: 4 } })),
  make(2, 'inkcap', 'Ink cap', ['spores'], 'Damaging puddles', 'Leaves puddles on the path that damage and slow ground pests.', 'no', true, grown(
    { damage: 2, range: 2.6, every: 3, patch: { radius: 1, seconds: 3.2, harm: 3.6, slow: 0.7 } }, { damage: 3, range: 2.8, every: 2.9, patch: { radius: 1.15, seconds: 3.5, harm: 5.7, slow: 0.65 } }, { damage: 5, range: 3, every: 2.8, patch: { radius: 1.3, seconds: 4, harm: 9, slow: 0.6 } })),
  make(2, 'bindweed', 'Bindweed', ['vines'], 'Stuns several', 'Stuns several pests at once.', 'no', false, grown(
    { damage: 5, range: 2.2, every: 2.4, targets: 2, stun: 1 }, { damage: 8, range: 2.4, every: 2.3, targets: 3, stun: 1.15 }, { damage: 12, range: 2.6, every: 2.1, targets: 4, stun: 1.35 })),
  make(2, 'nettle', 'Nettle', ['vines'], 'Fast, hits all near', 'Fast attacks on everything close to it, and makes nearby brambles stronger.', 'no', false, grown(
    { damage: 3.4, range: 1.6, every: 0.65, targets: 99, rouses: { range: 2, harm: 2 } }, { damage: 5, range: 1.7, every: 0.6, targets: 99, rouses: { range: 2.4, harm: 4 } }, { damage: 7.6, range: 1.9, every: 0.55, targets: 99, rouses: { range: 2.8, harm: 6 } })),
  make(2, 'flytrap', 'Flytrap', ['snappers'], 'One huge bite', 'Very slow, but huge damage to the strongest pest. Finishes off pests that are low on health.', 'yes', true, grown(
    { damage: 58, range: 1.8, every: 3, ends: 0.15 }, { damage: 88, range: 2, every: 2.8, ends: 0.2 }, { damage: 135, range: 2.2, every: 2.6, ends: 0.25 }), strong),
  make(2, 'pitcher', 'Pitcher plant', ['snappers'], 'Grows with defeats', 'Gets permanently stronger with every pest it defeats.', 'yes', true, grown(
    { damage: 14, range: 2.2, every: 1.1, keen: { each: 0.02, most: 0.8 } }, { damage: 21, range: 2.4, every: 1.05, keen: { each: 0.02, most: 0.8 } }, { damage: 32, range: 2.6, every: 1, keen: { each: 0.02, most: 0.8 } })),
  make(3, 'fairyring', 'Fairy ring', ['spores'], 'Large, strong puddles', 'Leaves large puddles that deal heavy damage and slow ground pests.', 'no', true, great(
    { damage: 8, range: 3.2, every: 3, patch: { radius: 1.35, seconds: 3.2, harm: 7, slow: 0.6 } }, { damage: 12, range: 3.5, every: 2.8, patch: { radius: 1.45, seconds: 3.4, harm: 10.5, slow: 0.55 } }, { damage: 18, range: 3.8, every: 2.6, patch: { radius: 1.6, seconds: 3.6, harm: 16, slow: 0.5 } })),
  make(3, 'blackthorn', 'Blackthorn', ['vines'], 'Slows, boosts brambles', 'Hits and slows several pests, and makes nearby brambles much stronger.', 'no', true, great(
    { damage: 31, range: 2.4, every: 1.1, targets: 4, slow: 0.55, slowFor: 1.5, rouses: { range: 3, harm: 8 } }, { damage: 47, range: 2.6, every: 1.05, targets: 4, slow: 0.5, slowFor: 1.5, rouses: { range: 3.4, harm: 13 } }, { damage: 72, range: 2.9, every: 1, targets: 5, slow: 0.45, slowFor: 1.6, rouses: { range: 3.8, harm: 20 } })),
  make(3, 'titanarum', 'Titan arum', ['snappers'], 'Slows and weakens all', 'Slows every pest in range and makes them take more damage.', 'yes', true, great(
    { damage: 15, range: 2.5, every: 1.5, targets: 99, slow: 0.7, slowFor: 1.5, mark: { more: 0.2, seconds: 2 } }, { damage: 23, range: 2.7, every: 1.4, targets: 99, slow: 0.65, slowFor: 1.5, mark: { more: 0.26, seconds: 2 } }, { damage: 36, range: 3, every: 1.3, targets: 99, slow: 0.6, slowFor: 1.6, mark: { more: 0.34, seconds: 2 } })),
  make(4, 'yew', 'Ancient yew', U, 'Hits and stuns all', 'Hits and stuns every pest in a wide area.', 'yes', true, legend(
    { damage: 27, range: 3.6, every: 1.8, targets: 99, stun: 0.3 }, { damage: 41, range: 3.9, every: 1.7, targets: 99, stun: 0.37 }, { damage: 62, range: 4.3, every: 1.6, targets: 99, stun: 0.45 })),
];
export const FOLK_DEFENDERS = Object.fromEntries(LIST.map((d) => [d.id, d])) as unknown as Record<FolkDefenderId, Defender>;

// ---- Grafts ----------------------------------------------------------------------------------------
/** What a graft changes on every defender of its branch. Times are multiplied, shares and reaches added. */
export interface Mods extends Tricks {
  harm?: number;
  /** Times as often. */
  pace?: number;
  reach?: number;
  /** Strikes this many more at once; those that already strike everything in reach aren't changed. */
  targets?: number;
  splash?: number;
  slow?: number;
  slowFor?: number;
  push?: number;
  stun?: number;
  leaps?: number;
  venom?: { share: number; seconds: number };
  pierce?: true;
  /** Its songs, light and roots reach this much further. */
  carries?: number;
  /** Adds this much to what night gives. */
  night?: number;
  /** Counts each wave it has stood this many times. */
  ages?: number;
}
export interface Graft { id: string; branch: Branch; tier: 0 | 1; name: string; text: string; mods: Mods }

/** Coins for a branch's first graft and its second. */
export const GRAFT_PRICES: readonly number[] = [22, 48];

/** What a branch already does, so more of it reads as more. */
const DOES: Partial<Record<Branch, Parameters<typeof modsText>[1]>> = { spores: { splash: true, venom: true }, paws: { push: true }, glow: { mark: true } };
/** An upgrade's text is written from its numbers (siege-text.ts). The fourth part is for the two that do more than numbers. */
type Up = [id: string, name: string, mods: Mods, text?: string];
const pair = (branch: Branch, tier: 0 | 1, a: Up, b: Up): Graft[] =>
  [a, b].map(([id, name, mods, text]) => ({ id, branch, tier, name, text: [text, modsText(mods, DOES[branch])].filter(Boolean).join(' '), mods }));

export const GRAFTS: readonly Graft[] = [
  ...pair('water', 0, ['longtongues', 'Long tongues', { targets: 1, harm: 1.15 }], ['coldblood', 'Cold blood', { slow: 0.5, slowFor: 1.8, harm: 1.1 }]),
  ...pair('water', 1, ['springtide', 'Spring tide', { push: 0.5 }], ['stillwater', 'Still water', { pins: 1.8 }]),
  ...pair('earth', 0, ['flint', 'Flint', { harm: 1.15, big: 2 }], ['taproots', 'Taproots', { reach: 0.9 }]),
  ...pair('earth', 1, ['tremor', 'Tremor', { nth: { n: 3, times: 3 } }], ['bristles', 'Bristles', { splash: 0.8 }]),
  ...pair('air', 0, ['talons', 'Talons', { nth: { n: 3, times: 2 } }], ['updraught', 'Updraft', { reach: 1.2 }]),
  ...pair('air', 1, ['thunderhead', 'Thunderhead', { leaps: 2 }], ['quills', 'Quills', { pierce: true, harm: 1.45 }]),
  ...pair('sun', 0, ['longdays', 'Long days', { pace: 1.4 }], ['scorch', 'Scorch', { venom: { share: 0.007, seconds: 3 } }]),
  ...pair('sun', 1, ['dazzle', 'Dazzle', { mark: { more: 0.3, seconds: 2 } }], ['highsummer', 'High summer', { heartens: { range: 1.6, by: 0.3 } }]),

  ...pair('teeth', 0, ['sharpteeth', 'Sharp teeth', { pierce: true, harm: 1.25 }], ['litters', 'Big litters', { targets: 1 }]),
  ...pair('teeth', 1, ['frenzy', 'Frenzy', { frenzy: true, harm: 1.35 }], ['bloodscent', 'Blood scent', { low: 2.2 }]),
  ...pair('paws', 0, ['strongkick', 'Strong kick', { push: 0.5 }], ['longlegs', 'Long legs', { reach: 0.6 }]),
  ...pair('paws', 1, ['thumpers', 'Thumpers', { stun: 0.2 }], ['stampede', 'Stampede', { splash: 0.7 }]),
  ...pair('stores', 0, ['pockets', 'Deep pockets', { coinEvery: 5 }], ['slings', 'Slings', { reach: 1 }]),
  ...pair('stores', 1, ['winterstore', 'Winter store', { hoard: { each: 0.03, most: 0.6 } }], ['hail', 'Hail of nuts', { splash: 0.7 }]),

  ...pair('wings', 0, ['echoes', 'Echoes', { leaps: 1 }], ['moonlit', 'Moonlit', { night: 0.6 }]),
  ...pair('wings', 1, ['colony', 'Colony', { crowd: 0.09 }], ['chill', 'Night chill', { slow: 0.5, slowFor: 1.6 }]),
  ...pair('shadow', 0, ['ambush', 'Hunt in pairs', { targets: 1 }], ['quickpaws', 'Quick paws', { pace: 1.35 }]),
  ...pair('shadow', 1, ['ninelives', 'Nine lives', { harm: 1.5, wary: true }], ['cornered', 'Cornered', { ends: 0.33, harm: 1.15 }]),
  ...pair('glow', 0, ['brighter', 'Brighter', { mark: { more: 0.2, seconds: 1 } }], ['lanterns', 'Lanterns', { stretches: { range: 1.6, by: 0.7 } }]),
  ...pair('glow', 1, ['longdusk', 'Long dusk', {}, 'All your defenders keep half of the night bonus during the day.'], ['dazed', 'Dazed', { stun: 0.4 }]),

  ...pair('song', 0, ['carry', 'Carrying notes', { carries: 1 }], ['shrill', 'Shrill', { harm: 2 }]),
  ...pair('song', 1, ['harmony', 'Harmony', { carries: 0.5 }, 'Songs of the same type add up: each extra song adds half its bonus.'], ['lullaby', 'Lullaby', { slow: 0.5, slowFor: 2, harm: 1.35 }]),
  ...pair('beak', 0, ['drumming', 'Drumming', { ramps: { each: 0.15, most: 1.2 } }], ['larder', 'Larder', { venom: { share: 0.008, seconds: 3 } }]),
  ...pair('beak', 1, ['cache', 'Cache', { coinEvery: 4, harm: 1.3 }], ['ironbeak', 'Iron beak', { big: 2.5 }]),
  ...pair('sky', 0, ['slipstream', 'Slipstream', { reach: 0.8 }], ['wheeling', 'Wheeling', { targets: 1 }]),
  ...pair('sky', 1, ['stoop', 'Stoop', { nth: { n: 3, times: 2.5 } }], ['mobbing', 'Mobbing', { mark: { more: 0.3, seconds: 2 } }]),

  ...pair('spores', 0, ['drift', 'Drift', { splash: 0.35 }], ['potent', 'Potent', { venom: { share: 0.012, seconds: 3 } }]),
  ...pair('spores', 1, ['contagion', 'Contagion', { contagion: true }], ['drowsy', 'Drowsy spores', { slow: 0.75, slowFor: 1.6 }]),
  ...pair('vines', 0, ['strangle', 'Strangle', { pins: 2.2 }], ['runners', 'Runners', { targets: 1, reach: 0.4 }]),
  ...pair('vines', 1, ['briarheart', 'Briar heart', { rouses: { range: 2.3, harm: 9 } }], ['grasp', 'Grasp', { stun: 0.35 }]),
  ...pair('snappers', 0, ['nectar', 'Sweet nectar', { nth: { n: 3, times: 2.5 } }], ['digest', 'Digest', { keen: { each: 0.015, most: 0.6 } }]),
  ...pair('snappers', 1, ['twomouths', 'Two mouths', { targets: 1 }], ['oldgrowth', 'Old growth', { ages: 2 }]),
];
export const graftById = (id: string): Graft | undefined => GRAFTS.find((g) => g.id === id);
export const graftsOf = (branch: Branch, tier: 0 | 1): Graft[] => GRAFTS.filter((g) => g.branch === branch && g.tier === tier);

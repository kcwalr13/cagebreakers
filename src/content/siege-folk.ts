/**
 * Garden Siege's folk: who defends the garden. The Wild Garden's defenders come from four elements and any
 * keeper can lead them; each keeper also has a folk of their own, with three branches, thirteen defenders
 * and one rule nobody else has. Every branch can take two grafts, each a choice of two, that change
 * every defender on it for the season. Balance numbers live here; the rules live in src/core/siege.
 */
import type { Aim, Defender, DefenderId, Level, Tricks } from './siege';
import type { KeeperId } from './keepers';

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
    text: 'Frogs, hedgehogs, thrushes and marigolds. Any two elements make a hybrid.',
    rule: { name: 'Companions', text: 'A defender strikes 12% harder for each different element growing right beside it.' },
  },
  burrow: {
    id: 'burrow', name: 'The Burrow', keeper: 'badger', branches: ['teeth', 'paws', 'stores'], word: 'branch', words: 'branches', legend: 'bear', harm: 1.34,
    text: 'Small, stubborn animals that bite, kick, and save up.',
    rule: { name: 'Kin', text: 'A defender strikes 12% harder for each of its own branch right beside it. Plant them in rows.' },
  },
  dusk: {
    id: 'dusk', name: 'The Dusk', keeper: 'fox', branches: ['wings', 'shadow', 'glow'], word: 'branch', words: 'branches', legend: 'wolf', harm: 0.8,
    text: 'Night hunters: bats, cats and things that glow.',
    rule: { name: 'Nightfall', text: 'Every third wave comes at night, from wave 2 to the last. At night they strike 60% harder and reach further.' },
  },
  flock: {
    id: 'flock', name: 'The Flock', keeper: 'robin', branches: ['song', 'beak', 'sky'], word: 'branch', words: 'branches', legend: 'eagle', harm: 0.84,
    text: 'Birds that lift each other with their songs.',
    rule: { name: 'Wings', text: 'Between waves, a bird can fly to any other bramble, for nothing. Move them to meet each wave.' },
  },
  grove: {
    id: 'grove', name: 'The Undergrowth', keeper: 'tortoise', branches: ['spores', 'vines', 'snappers'], word: 'branch', words: 'branches', legend: 'yew', harm: 1.1,
    text: 'Mushrooms, vines and plants that bite.',
    rule: { name: 'Deep roots', text: 'A defender strikes 5% harder for every wave it has stood in the garden, up to 60%. Plant early.' },
  },
};
export const folkById = (id: string | undefined): Folk => FOLK[id as FolkId] ?? FOLK.wild;
/** The numbers behind the folk's rules. */
export const RULE = { kin: 0.12, night: { every: 3, from: 2, harm: 0.6, reach: 0.4 }, roots: { each: 0.05, most: 0.6 } } as const;

/** Each branch: its name, whose it is, and the defender it starts from. */
export const BRANCHES: Record<Branch, { id: Branch; name: string; folk: FolkId; defender: DefenderId; text: string }> = {
  water: { id: 'water', name: 'Water', folk: 'wild', defender: 'frog', text: 'Quick, and slows' },
  earth: { id: 'earth', name: 'Earth', folk: 'wild', defender: 'hedgehog', text: 'Through armour' },
  air: { id: 'air', name: 'Air', folk: 'wild', defender: 'thrush', text: 'Far, and flyers' },
  sun: { id: 'sun', name: 'Sun', folk: 'wild', defender: 'marigold', text: 'Many at once' },
  teeth: { id: 'teeth', name: 'Teeth', folk: 'burrow', defender: 'shrew', text: 'Bites, and won\'t let go' },
  paws: { id: 'paws', name: 'Paws', folk: 'burrow', defender: 'rabbit', text: 'Kicks pests back' },
  stores: { id: 'stores', name: 'Stores', folk: 'burrow', defender: 'woodmouse', text: 'Throws far, and saves' },
  wings: { id: 'wings', name: 'Wings', folk: 'dusk', defender: 'bat', text: 'Far, and flyers' },
  shadow: { id: 'shadow', name: 'Shadow', folk: 'dusk', defender: 'cat', text: 'Strikes first' },
  glow: { id: 'glow', name: 'Glow', folk: 'dusk', defender: 'glowworm', text: 'Shows pests up' },
  song: { id: 'song', name: 'Song', folk: 'flock', defender: 'wren', text: 'Lifts the others' },
  beak: { id: 'beak', name: 'Beak', folk: 'flock', defender: 'woodpecker', text: 'Through armour' },
  sky: { id: 'sky', name: 'Sky', folk: 'flock', defender: 'swallow', text: 'Far, and flyers' },
  spores: { id: 'spores', name: 'Spores', folk: 'grove', defender: 'puffball', text: 'Poisons a whole patch' },
  vines: { id: 'vines', name: 'Vines', folk: 'grove', defender: 'ivy', text: 'Slows and holds' },
  snappers: { id: 'snappers', name: 'Snappers', folk: 'grove', defender: 'sundew', text: 'One hard bite' },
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
  make(4, 'whitestag', 'White stag', FOLK.wild.branches, 'All four elements', 'Strikes four pests at once and slows them, and every defender near it strikes harder. It takes the grafts of all four elements.', 'double', true, legend(
    { damage: 33, range: 3.4, every: 0.9, targets: 3, slow: 0.6, slowFor: 1.5, heartens: { range: 3, by: 0.2 } },
    { damage: 50, range: 3.7, every: 0.85, targets: 4, slow: 0.55, slowFor: 1.5, heartens: { range: 3.4, by: 0.3 } },
    { damage: 76, range: 4, every: 0.8, targets: 4, slow: 0.5, slowFor: 1.5, heartens: { range: 3.8, by: 0.4 } })),

  // The Burrow
  make(1, 'shrew', 'Shrew', ['teeth'], 'Bites and bites', 'Tiny, quick bites. Each one on the same pest lands harder.', 'no', false, start(5, 6, 12)(
    { damage: 1.6, range: 1.8, every: 0.5, ramps: { each: 0.1, most: 0.6 } }, { damage: 2.6, range: 2, every: 0.45, ramps: { each: 0.1, most: 0.6 } }, { damage: 4.4, range: 2.2, every: 0.4, ramps: { each: 0.1, most: 0.8 } })),
  make(1, 'rabbit', 'Rabbit', ['paws'], 'Kicks them back', 'A hard kick, through armour, that sends a pest back the way it came.', 'no', true, start(7, 8, 14)(
    { damage: 4.8, range: 1.8, every: 1.3, push: 0.5 }, { damage: 7.8, range: 1.9, every: 1.2, push: 0.6 }, { damage: 13, range: 2, every: 1.15, push: 0.8 })),
  make(1, 'woodmouse', 'Wood mouse', ['stores'], 'Far, and finds coins', 'Throws seeds a long way, twice as hard at pests that fly, and finds a coin under every sixth pest it stops.', 'double', false, start(8, 8, 14)(
    { damage: 2.2, range: 2.7, every: 0.85, coinEvery: 6 }, { damage: 3.3, range: 3, every: 0.8, coinEvery: 6 }, { damage: 4.8, range: 3.3, every: 0.65, coinEvery: 5 })),
  make(2, 'weasel', 'Weasel', ['teeth'], 'Never lets go', 'Goes for the strongest pest and bites harder every time, through armour.', 'no', true, grown(
    { damage: 15, range: 2.1, every: 0.6, ramps: { each: 0.12, most: 1 } }, { damage: 22, range: 2.3, every: 0.55, ramps: { each: 0.12, most: 1.2 } }, { damage: 32, range: 2.5, every: 0.5, ramps: { each: 0.12, most: 1.5 } }), strong),
  make(2, 'stoat', 'Stoat', ['teeth'], 'Dances them still', 'Dances, and every pest near it stops to stare.', 'yes', false, grown(
    { damage: 5, range: 2, every: 2.8, targets: 99, stun: 0.7 }, { damage: 8, range: 2.2, every: 2.7, targets: 99, stun: 0.85 }, { damage: 13, range: 2.5, every: 2.6, targets: 99, stun: 1.0 })),
  make(2, 'hare', 'Hare', ['paws'], 'Boxes two at once', 'Boxes two pests at a time from further off, and knocks both back.', 'no', true, grown(
    { damage: 7, range: 2.4, every: 0.95, targets: 2, push: 0.5 }, { damage: 11, range: 2.6, every: 0.9, targets: 2, push: 0.6 }, { damage: 16, range: 2.8, every: 0.85, targets: 3, push: 0.8 })),
  make(2, 'dormouse', 'Dormouse', ['paws'], 'Yawns, and they slow', 'Its yawn is catching: every pest in reach slows right down, flyers too.', 'yes', false, grown(
    { damage: 2.5, range: 2.2, every: 1, targets: 99, slow: 0.62, slowFor: 1.4 }, { damage: 4, range: 2.5, every: 1, targets: 99, slow: 0.56, slowFor: 1.5 }, { damage: 6.5, range: 2.8, every: 0.95, targets: 99, slow: 0.5, slowFor: 1.6 })),
  make(2, 'squirrel', 'Squirrel', ['stores'], 'Nuts that burst', 'Throws nuts that burst over a patch of pests, on the ground or in the air.', 'yes', false, grown(
    { damage: 4.5, range: 3, every: 1.05, splash: 0.9 }, { damage: 6.7, range: 3.3, every: 1, splash: 1 }, { damage: 10, range: 3.6, every: 0.9, splash: 1.15 })),
  make(2, 'harvestmouse', 'Harvest mouse', ['stores'], 'Pays its way', 'Brings in coins after every wave, and still throws a seed or two.', 'yes', false, grown(
    { damage: 6, range: 2.6, every: 0.8, honey: 4 }, { damage: 9, range: 2.8, every: 0.75, honey: 7 }, { damage: 14, range: 3, every: 0.7, honey: 11 })),
  make(3, 'wolverine', 'Wolverine', ['teeth'], 'The bigger, the better', 'Tears into the strongest pest, harder with every blow and hardest on giants and bosses.', 'no', true, great(
    { damage: 62, range: 2.6, every: 0.7, ramps: { each: 0.12, most: 1 }, big: 1.5 }, { damage: 95, range: 2.8, every: 0.65, ramps: { each: 0.12, most: 1.2 }, big: 1.5 }, { damage: 145, range: 3, every: 0.6, ramps: { each: 0.12, most: 1.5 }, big: 1.6 }), strong),
  make(3, 'boar', 'Wild boar', ['paws'], 'Charges down the line', 'Charges in a line through everything in its way, and sends it all back.', 'no', true, great(
    { damage: 42, range: 3, every: 1.6, line: true, push: 0.9 }, { damage: 64, range: 3.3, every: 1.5, line: true, push: 1.1 }, { damage: 98, range: 3.7, every: 1.4, line: true, push: 1.4 })),
  make(3, 'beaver', 'Beaver', ['stores'], 'Builds up the hedge', 'Brambles near it scratch far harder, its tail slaps everything close, and it brings in coins.', 'no', true, great(
    { damage: 21, range: 2.4, every: 1.4, targets: 99, rouses: { range: 3, harm: 7 }, honey: 5 }, { damage: 33, range: 2.6, every: 1.35, targets: 99, rouses: { range: 3.4, harm: 11 }, honey: 8 }, { damage: 50, range: 2.9, every: 1.3, targets: 99, rouses: { range: 3.8, harm: 16 }, honey: 12 })),
  make(4, 'bear', 'Bear', B, 'The Burrow\'s legend', 'One sweep of its paw reaches everything near it and stops it dead. Giants and bosses feel it most.', 'yes', true, legend(
    { damage: 48, range: 2.9, every: 1.6, targets: 99, stun: 0.25, big: 1.6 }, { damage: 72, range: 3.1, every: 1.5, targets: 99, stun: 0.3, big: 1.6 }, { damage: 108, range: 3.3, every: 1.4, targets: 99, stun: 0.35, big: 1.8 })),

  // The Dusk
  make(1, 'bat', 'Bat', ['wings'], 'Far, and leaps on', 'Flits from one pest to a second. Double harm on pests that fly.', 'double', false, start(8, 8, 14)(
    { damage: 1.6, range: 2.5, every: 0.8, leaps: 1 }, { damage: 2.4, range: 2.8, every: 0.75, leaps: 1 }, { damage: 3.4, range: 3.1, every: 0.6, leaps: 1 })),
  make(1, 'cat', 'Cat', ['shadow'], 'Strikes first', 'Waits for the next pest, and pounces: twice the harm if nothing has hurt it yet, through armour.', 'no', true, start(7, 8, 14)(
    { damage: 4, range: 1.7, every: 1.2, fresh: 2 }, { damage: 6, range: 1.8, every: 1.1, fresh: 2 }, { damage: 9.5, range: 2, every: 1.05, fresh: 2 }), last),
  make(1, 'glowworm', 'Glow-worm', ['glow'], 'Shows them up', 'Its light touches every pest in reach, and whatever it lights takes more harm from everyone.', 'yes', false, start(7, 8, 13)(
    { damage: 1.4, range: 1.8, every: 0.9, targets: 99, mark: { more: 0.15, seconds: 1.5 } }, { damage: 2.1, range: 2, every: 0.9, targets: 99, mark: { more: 0.2, seconds: 1.5 } }, { damage: 3, range: 2.2, every: 0.85, targets: 99, mark: { more: 0.25, seconds: 1.8 } })),
  make(2, 'noctule', 'Noctule', ['wings'], 'Hunts three at once', 'A big bat that takes on three pests at a time, from far off.', 'double', false, grown(
    { damage: 3.6, range: 3, every: 0.75, targets: 3 }, { damage: 5.4, range: 3.3, every: 0.7, targets: 3 }, { damage: 7.6, range: 3.6, every: 0.65, targets: 4 })),
  make(2, 'nightjar', 'Nightjar', ['wings'], 'One silent strike', 'Strikes from very far, through armour, and twice as hard at whatever has only just come in.', 'double', true, grown(
    { damage: 13, range: 3.6, every: 1.6, fresh: 2 }, { damage: 20, range: 4, every: 1.5, fresh: 2 }, { damage: 30, range: 4.4, every: 1.4, fresh: 2.2 }), last),
  make(2, 'wildcat', 'Wildcat', ['shadow'], 'Ambush', 'Falls on pests nothing has touched yet with three times the harm, through armour.', 'no', true, grown(
    { damage: 24, range: 2, every: 1.15, fresh: 3 }, { damage: 37, range: 2.2, every: 1.1, fresh: 3 }, { damage: 58, range: 2.4, every: 1, fresh: 3 }), last),
  make(2, 'rat', 'Rat', ['shadow'], 'Picks their pockets', 'Bites hardest at pests already half beaten, and takes a coin from every third one it stops.', 'no', true, grown(
    { damage: 13, range: 2, every: 0.8, low: 1.6, coinEvery: 3 }, { damage: 19.5, range: 2.1, every: 0.75, low: 1.7, coinEvery: 3 }, { damage: 30, range: 2.3, every: 0.7, low: 1.8, coinEvery: 2 })),
  make(2, 'firefly', 'Firefly', ['glow'], 'Lights up a crowd', 'Lights up several pests from far off, and all of them take far more harm from everyone.', 'yes', false, grown(
    { damage: 3.4, range: 2.8, every: 0.9, targets: 4, mark: { more: 0.25, seconds: 3 } }, { damage: 5.2, range: 3.1, every: 0.85, targets: 5, mark: { more: 0.32, seconds: 3 } }, { damage: 8, range: 3.4, every: 0.8, targets: 6, mark: { more: 0.4, seconds: 3.5 } })),
  make(2, 'moonflower', 'Moonflower', ['glow'], 'Quickens neighbours', 'Opens after dark. Defenders near it strike more often and reach further.', 'yes', false, grown(
    { damage: 3, range: 2, every: 1, targets: 99, hastens: { range: 1.9, by: 0.26 }, stretches: { range: 1.9, by: 0.3 } }, { damage: 5, range: 2.2, every: 1, targets: 99, hastens: { range: 2.4, by: 0.4 }, stretches: { range: 2.4, by: 0.4 } }, { damage: 7.5, range: 2.4, every: 0.9, targets: 99, hastens: { range: 2.9, by: 0.58 }, stretches: { range: 2.9, by: 0.5 } })),
  make(3, 'barnowl', 'Barn owl', ['wings'], 'Finishes them', 'Silent, far-reaching, and through armour. A pest it leaves with little strength is stopped outright.', 'double', true, great(
    { damage: 20, range: 4, every: 1, targets: 2, ends: 0.15 }, { damage: 30, range: 4.4, every: 0.95, targets: 2, ends: 0.18 }, { damage: 44, range: 4.8, every: 0.9, targets: 2, ends: 0.22 })),
  make(3, 'lynx', 'Lynx', ['shadow'], 'From one to the next', 'Falls on a pest nothing has touched, then on the next, and the next.', 'no', true, great(
    { damage: 40, range: 2.7, every: 1.15, fresh: 2, leaps: 2 }, { damage: 60, range: 3, every: 1.05, fresh: 2, leaps: 3 }, { damage: 90, range: 3.3, every: 0.95, fresh: 2.2, leaps: 4 }), last),
  make(3, 'wisp', 'Will-o\'-the-wisp', ['glow'], 'Leads them astray', 'Every pest that sees its light turns and follows it back the way it came, and takes more harm from everyone.', 'yes', true, great(
    { damage: 18, range: 2.6, every: 2.6, targets: 99, push: 1.6, mark: { more: 0.3, seconds: 3 } }, { damage: 28, range: 2.9, every: 2.4, targets: 99, push: 2, mark: { more: 0.38, seconds: 3 } }, { damage: 44, range: 3.2, every: 2.2, targets: 99, push: 2.5, mark: { more: 0.48, seconds: 3.5 } })),
  make(4, 'wolf', 'Wolf', K, 'The Dusk\'s legend', 'Takes three pests at once, hardest on fresh ones, and its howl makes every defender near it strike harder.', 'yes', true, legend(
    { damage: 56, range: 3.2, every: 1.1, targets: 3, fresh: 1.5, heartens: { range: 3.2, by: 0.22 } }, { damage: 85, range: 3.5, every: 1, targets: 3, fresh: 1.6, heartens: { range: 3.6, by: 0.32 } }, { damage: 130, range: 3.8, every: 0.9, targets: 4, fresh: 1.8, heartens: { range: 4, by: 0.42 } })),

  // The Flock
  make(1, 'wren', 'Wren', ['song'], 'Small, and loud', 'Defenders right beside it strike harder while it sings.', 'yes', false, start(6, 7, 12)(
    { damage: 2.1, range: 1.9, every: 0.7, heartens: { range: 1.5, by: 0.1 } }, { damage: 3.2, range: 2.1, every: 0.65, heartens: { range: 1.5, by: 0.15 } }, { damage: 5, range: 2.3, every: 0.6, heartens: { range: 1.6, by: 0.2 } })),
  make(1, 'woodpecker', 'Woodpecker', ['beak'], 'Drums through armour', 'Drums away at one pest, through armour, a little harder each time.', 'no', true, start(7, 8, 14)(
    { damage: 2, range: 1.5, every: 0.5, ramps: { each: 0.08, most: 0.6 } }, { damage: 3.1, range: 1.6, every: 0.45, ramps: { each: 0.08, most: 0.6 } }, { damage: 5, range: 1.8, every: 0.4, ramps: { each: 0.08, most: 0.8 } })),
  make(1, 'swallow', 'Swallow', ['sky'], 'Far, best on flyers', 'Long reach, and double harm on pests that fly.', 'double', false, start(8, 8, 14)(
    { damage: 2.1, range: 2.7, every: 0.75 }, { damage: 3.1, range: 3, every: 0.65 }, { damage: 4.2, range: 3.3, every: 0.52 })),
  make(2, 'blackbird', 'Blackbird', ['song'], 'Its song hardens', 'Every defender that hears it strikes harder.', 'yes', false, grown(
    { damage: 5, range: 2.4, every: 0.9, heartens: { range: 2, by: 0.28 } }, { damage: 8, range: 2.6, every: 0.85, heartens: { range: 2.5, by: 0.4 } }, { damage: 12, range: 2.8, every: 0.8, heartens: { range: 3, by: 0.55 } })),
  make(2, 'skylark', 'Skylark', ['song'], 'Its song quickens', 'Every defender that hears it strikes more often and reaches further.', 'double', false, grown(
    { damage: 3.4, range: 2.8, every: 0.8, hastens: { range: 2, by: 0.24 }, stretches: { range: 2, by: 0.25 } }, { damage: 5.2, range: 3, every: 0.75, hastens: { range: 2.5, by: 0.36 }, stretches: { range: 2.5, by: 0.35 } }, { damage: 8, range: 3.2, every: 0.7, hastens: { range: 3, by: 0.5 }, stretches: { range: 3, by: 0.45 } })),
  make(2, 'jay', 'Jay', ['beak'], 'Drops acorns', 'Drops acorns from high up, on a whole patch of pests at once.', 'yes', false, grown(
    { damage: 6, range: 3, every: 1.1, splash: 1 }, { damage: 9, range: 3.3, every: 1.05, splash: 1.1 }, { damage: 14, range: 3.6, every: 0.95, splash: 1.2 })),
  make(2, 'shrike', 'Shrike', ['beak'], 'Thorns that bleed', 'Pins the strongest pest on a thorn, through armour, and it goes on losing strength.', 'yes', true, grown(
    { damage: 9, range: 2.1, every: 1, venom: { share: 0.03, seconds: 3 } }, { damage: 14, range: 2.3, every: 0.95, venom: { share: 0.04, seconds: 3 } }, { damage: 21, range: 2.5, every: 0.9, venom: { share: 0.05, seconds: 3.5 } }), strong),
  make(2, 'swift', 'Swift', ['sky'], 'Two at once, and quick', 'The fastest thing in the garden. Strikes two pests at a time, from far off.', 'double', false, grown(
    { damage: 2.9, range: 3.2, every: 0.42, targets: 2 }, { damage: 4, range: 3.5, every: 0.38, targets: 2 }, { damage: 5.8, range: 3.8, every: 0.34, targets: 3 })),
  make(2, 'starlings', 'Starlings', ['sky'], 'More pests, more harm', 'A whole murmuration. The more pests in reach, the harder it strikes every one.', 'yes', false, grown(
    { damage: 2.3, range: 2.4, every: 0.7, targets: 99, crowd: 0.07 }, { damage: 3.5, range: 2.6, every: 0.65, targets: 99, crowd: 0.07 }, { damage: 5.2, range: 2.9, every: 0.6, targets: 99, crowd: 0.08 })),
  make(3, 'nightingale', 'Nightingale', ['song'], 'The whole garden listens', 'Its song reaches far, and every defender that hears it strikes harder and more often.', 'yes', false, great(
    { damage: 13, range: 3, every: 0.8, targets: 2, heartens: { range: 3, by: 0.36 }, hastens: { range: 3, by: 0.2 } }, { damage: 20, range: 3.3, every: 0.75, targets: 2, heartens: { range: 3.4, by: 0.5 }, hastens: { range: 3.4, by: 0.28 } }, { damage: 31, range: 3.6, every: 0.7, targets: 3, heartens: { range: 3.8, by: 0.68 }, hastens: { range: 3.8, by: 0.36 } })),
  make(3, 'raven', 'Raven', ['beak'], 'Clever, and hungry', 'Goes for whatever is half beaten, through armour, and finds a coin under every other pest it stops.', 'yes', true, great(
    { damage: 54, range: 3, every: 0.8, low: 1.8, coinEvery: 2 }, { damage: 82, range: 3.3, every: 0.75, low: 1.8, coinEvery: 2 }, { damage: 125, range: 3.6, every: 0.7, low: 2, coinEvery: 2 })),
  make(3, 'falcon', 'Peregrine', ['sky'], 'One great stoop', 'Drops on the strongest pest in most of the garden. Every third stoop lands three times as hard.', 'double', true, great(
    { damage: 55, range: 6, every: 1.5, nth: { n: 3, times: 3 } }, { damage: 83, range: 6.6, every: 1.4, nth: { n: 3, times: 3 } }, { damage: 125, range: 7.4, every: 1.3, nth: { n: 3, times: 3 } }), strong),
  make(4, 'eagle', 'Golden eagle', F, 'The Flock\'s legend', 'Sees the whole garden. It falls on the two strongest pests in it, wherever they are.', 'double', true, legend(
    { damage: 36, range: 14, every: 1.35, targets: 2, splash: 0.9 }, { damage: 52, range: 14, every: 1.25, targets: 2, splash: 1 }, { damage: 75, range: 14, every: 1.1, targets: 2, splash: 1.1 }), strong),

  // The Undergrowth
  make(1, 'puffball', 'Puffball', ['spores'], 'Puffs over a patch', 'Puffs spores over a patch of pests, flyers too. They go on losing a little strength.', 'yes', false, start(8, 9, 15)(
    { damage: 2.2, range: 2.2, every: 1.1, splash: 0.8, venom: { share: 0.01, seconds: 2 } }, { damage: 3.3, range: 2.4, every: 1.05, splash: 0.9, venom: { share: 0.012, seconds: 2 } }, { damage: 4.8, range: 2.6, every: 0.95, splash: 1, venom: { share: 0.015, seconds: 2.5 } })),
  make(1, 'ivy', 'Ivy', ['vines'], 'Clings and slows', 'Clings to two pests at a time and slows them right down.', 'no', false, start(6, 7, 13)(
    { damage: 1.9, range: 1.6, every: 0.8, targets: 2, slow: 0.65, slowFor: 1.2 }, { damage: 2.8, range: 1.8, every: 0.75, targets: 2, slow: 0.6, slowFor: 1.3 }, { damage: 4.2, range: 2, every: 0.7, targets: 2, slow: 0.5, slowFor: 1.5 })),
  make(1, 'sundew', 'Sundew', ['snappers'], 'Catches flyers', 'Sticky, and through armour. Pests that fly get twice the harm.', 'double', true, start(7, 8, 14)(
    { damage: 3.8, range: 1.9, every: 1.1 }, { damage: 5.7, range: 2.05, every: 1.05 }, { damage: 9, range: 2.25, every: 1 })),
  make(2, 'flyagaric', 'Fly agaric', ['spores'], 'Strong poison', 'A patch of pests loses a share of its full strength every second, so the bigger they are, the more it takes.', 'yes', true, grown(
    { damage: 3, range: 2.4, every: 1.3, splash: 0.9, venom: { share: 0.018, seconds: 3.5 } }, { damage: 4.5, range: 2.7, every: 1.25, splash: 1, venom: { share: 0.025, seconds: 3.5 } }, { damage: 7, range: 3, every: 1.2, splash: 1.1, venom: { share: 0.032, seconds: 4 } })),
  make(2, 'inkcap', 'Ink cap', ['spores'], 'Leaves pools of ink', 'Leaves a pool of ink on the path that slows and harms everything walking through it.', 'no', true, grown(
    { damage: 2, range: 2.6, every: 3, patch: { radius: 1, seconds: 3.2, harm: 3.6, slow: 0.7 } }, { damage: 3, range: 2.8, every: 2.9, patch: { radius: 1.15, seconds: 3.5, harm: 5.7, slow: 0.65 } }, { damage: 5, range: 3, every: 2.8, patch: { radius: 1.3, seconds: 4, harm: 9, slow: 0.6 } })),
  make(2, 'bindweed', 'Bindweed', ['vines'], 'Ties them down', 'Ties several pests to the spot for a moment.', 'no', false, grown(
    { damage: 5, range: 2.2, every: 2.4, targets: 2, stun: 1 }, { damage: 8, range: 2.4, every: 2.3, targets: 3, stun: 1.15 }, { damage: 12, range: 2.6, every: 2.1, targets: 4, stun: 1.35 })),
  make(2, 'nettle', 'Nettle', ['vines'], 'Stings all that brush by', 'Stings everything that brushes past, over and over, and brambles near it scratch harder.', 'no', false, grown(
    { damage: 3.4, range: 1.6, every: 0.65, targets: 99, rouses: { range: 2, harm: 2 } }, { damage: 5, range: 1.7, every: 0.6, targets: 99, rouses: { range: 2.4, harm: 4 } }, { damage: 7.6, range: 1.9, every: 0.55, targets: 99, rouses: { range: 2.8, harm: 6 } })),
  make(2, 'flytrap', 'Flytrap', ['snappers'], 'One huge bite', 'Snaps shut on the strongest pest, then takes its time. A pest it nearly finishes, it finishes.', 'yes', true, grown(
    { damage: 58, range: 1.8, every: 3, ends: 0.15 }, { damage: 88, range: 2, every: 2.8, ends: 0.2 }, { damage: 135, range: 2.2, every: 2.6, ends: 0.25 }), strong),
  make(2, 'pitcher', 'Pitcher plant', ['snappers'], 'Grows on what it eats', 'Strikes 2% harder for every pest it has ever stopped, up to 80%, through armour.', 'yes', true, grown(
    { damage: 14, range: 2.2, every: 1.1, keen: { each: 0.02, most: 0.8 } }, { damage: 21, range: 2.4, every: 1.05, keen: { each: 0.02, most: 0.8 } }, { damage: 32, range: 2.6, every: 1, keen: { each: 0.02, most: 0.8 } })),
  make(3, 'fairyring', 'Fairy ring', ['spores'], 'A ring of mushrooms', 'A great ring springs up across the path. Everything inside it slows, and loses strength fast.', 'no', true, great(
    { damage: 8, range: 3.2, every: 3, patch: { radius: 1.35, seconds: 3.2, harm: 7, slow: 0.6 } }, { damage: 12, range: 3.5, every: 2.8, patch: { radius: 1.45, seconds: 3.4, harm: 10.5, slow: 0.55 } }, { damage: 18, range: 3.8, every: 2.6, patch: { radius: 1.6, seconds: 3.6, harm: 16, slow: 0.5 } })),
  make(3, 'blackthorn', 'Blackthorn', ['vines'], 'The hedge fights back', 'Brambles near it scratch far harder, and its own long thorns catch four pests at once and slow them.', 'no', true, great(
    { damage: 31, range: 2.4, every: 1.1, targets: 4, slow: 0.55, slowFor: 1.5, rouses: { range: 3, harm: 8 } }, { damage: 47, range: 2.6, every: 1.05, targets: 4, slow: 0.5, slowFor: 1.5, rouses: { range: 3.4, harm: 13 } }, { damage: 72, range: 2.9, every: 1, targets: 5, slow: 0.45, slowFor: 1.6, rouses: { range: 3.8, harm: 20 } })),
  make(3, 'titanarum', 'Titan arum', ['snappers'], 'The smell of it', 'Its smell slows everything in reach, flyers too, and leaves it open to more harm.', 'yes', true, great(
    { damage: 15, range: 2.5, every: 1.5, targets: 99, slow: 0.7, slowFor: 1.5, mark: { more: 0.2, seconds: 2 } }, { damage: 23, range: 2.7, every: 1.4, targets: 99, slow: 0.65, slowFor: 1.5, mark: { more: 0.26, seconds: 2 } }, { damage: 36, range: 3, every: 1.3, targets: 99, slow: 0.6, slowFor: 1.6, mark: { more: 0.34, seconds: 2 } })),
  make(4, 'yew', 'Ancient yew', U, 'The Undergrowth\'s legend', 'Roots rise from the ground all round it, hold every pest there, and crush them.', 'yes', true, legend(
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

const pair = (branch: Branch, tier: 0 | 1, a: [string, string, string, Mods], b: [string, string, string, Mods]): Graft[] =>
  [a, b].map(([id, name, text, mods]) => ({ id, branch, tier, name, text, mods }));

export const GRAFTS: readonly Graft[] = [
  ...pair('water', 0, ['longtongues', 'Long tongues', 'Strike one more pest at once, and 15% harder.', { targets: 1, harm: 1.15 }], ['coldblood', 'Cold blood', 'Slow what they strike to half its speed.', { slow: 0.5, slowFor: 1.8, harm: 1.1 }]),
  ...pair('water', 1, ['springtide', 'Spring tide', 'Wash what they strike half a tile back.', { push: 0.5 }], ['stillwater', 'Still water', 'Strike slowed and held pests 80% harder.', { pins: 1.8 }]),
  ...pair('earth', 0, ['flint', 'Flint', 'Strike 15% harder, and giants and bosses twice as hard.', { harm: 1.15, big: 2 }], ['taproots', 'Taproots', 'Reach 0.9 tiles further.', { reach: 0.9 }]),
  ...pair('earth', 1, ['tremor', 'Tremor', 'Every third strike lands three times as hard.', { nth: { n: 3, times: 3 } }], ['bristles', 'Bristles', 'Strike pests close to the one they hit too.', { splash: 0.8 }]),
  ...pair('air', 0, ['talons', 'Talons', 'Every third strike lands twice as hard.', { nth: { n: 3, times: 2 } }], ['updraught', 'Updraught', 'Reach 1.2 tiles further.', { reach: 1.2 }]),
  ...pair('air', 1, ['thunderhead', 'Thunderhead', 'Strikes leap on to two more pests.', { leaps: 2 }], ['quills', 'Quills', 'Go through armour, and strike 45% harder.', { pierce: true, harm: 1.45 }]),
  ...pair('sun', 0, ['longdays', 'Long days', 'Strike 40% more often.', { pace: 1.4 }], ['scorch', 'Scorch', 'What they strike goes on burning.', { venom: { share: 0.007, seconds: 3 } }]),
  ...pair('sun', 1, ['dazzle', 'Dazzle', 'What they strike takes 30% more harm from everyone.', { mark: { more: 0.3, seconds: 2 } }], ['highsummer', 'High summer', 'Defenders beside them strike 30% harder.', { heartens: { range: 1.6, by: 0.3 } }]),

  ...pair('teeth', 0, ['sharpteeth', 'Sharp teeth', 'Bite through armour, and 25% harder.', { pierce: true, harm: 1.25 }], ['litters', 'Big litters', 'Strike one more pest at once.', { targets: 1 }]),
  ...pair('teeth', 1, ['frenzy', 'Frenzy', 'Strike 35% harder. Stop a pest, and strike again at once.', { frenzy: true, harm: 1.35 }], ['bloodscent', 'Blood scent', 'Strike pests at half strength or less more than twice as hard.', { low: 2.2 }]),
  ...pair('paws', 0, ['strongkick', 'Strong kick', 'Send pests half a tile further back.', { push: 0.5 }], ['longlegs', 'Long legs', 'Reach 0.6 tiles further.', { reach: 0.6 }]),
  ...pair('paws', 1, ['thumpers', 'Thumpers', 'What they strike is stunned for a moment.', { stun: 0.2 }], ['stampede', 'Stampede', 'Strike pests close to the one they hit too.', { splash: 0.7 }]),
  ...pair('stores', 0, ['pockets', 'Deep pockets', 'Find a coin under every fifth pest they stop.', { coinEvery: 5 }], ['slings', 'Slings', 'Reach a tile further.', { reach: 1 }]),
  ...pair('stores', 1, ['winterstore', 'Winter store', 'Strike 3% harder for every 10 coins you keep, up to 60%.', { hoard: { each: 0.03, most: 0.6 } }], ['hail', 'Hail of nuts', 'Strikes burst over a wider patch.', { splash: 0.7 }]),

  ...pair('wings', 0, ['echoes', 'Echoes', 'Strikes leap on to one more pest.', { leaps: 1 }], ['moonlit', 'Moonlit', 'Night makes them stronger by twice as much.', { night: 0.6 }]),
  ...pair('wings', 1, ['colony', 'Colony', 'Strike 9% harder for every other pest in reach.', { crowd: 0.09 }], ['chill', 'Night chill', 'Slow what they strike to half its speed.', { slow: 0.5, slowFor: 1.6 }]),
  ...pair('shadow', 0, ['ambush', 'Hunt in pairs', 'Strike one more pest at once.', { targets: 1 }], ['quickpaws', 'Quick paws', 'Strike 35% more often.', { pace: 1.35 }]),
  ...pair('shadow', 1, ['ninelives', 'Nine lives', 'Strike 50% harder, and wasps can\'t put them to sleep.', { harm: 1.5, wary: true }], ['cornered', 'Cornered', 'Strike 15% harder, and finish any pest left with under a third of its strength.', { ends: 0.33, harm: 1.15 }]),
  ...pair('glow', 0, ['brighter', 'Brighter', 'What they light takes another 20% more harm.', { mark: { more: 0.2, seconds: 1 } }], ['lanterns', 'Lanterns', 'Defenders beside them reach 0.7 tiles further.', { stretches: { range: 1.6, by: 0.7 } }]),
  ...pair('glow', 1, ['longdusk', 'Long dusk', 'Your whole garden keeps half of night\'s strength by day.', {}], ['dazed', 'Dazed', 'What they strike stands still for a moment.', { stun: 0.4 }]),

  ...pair('song', 0, ['carry', 'Carrying notes', 'Their songs reach a tile further.', { carries: 1 }], ['shrill', 'Shrill', 'Strike twice as hard themselves.', { harm: 2 }]),
  ...pair('song', 1, ['harmony', 'Harmony', 'Songs of the same kind add up, at half strength for each after the first, and carry half a tile further.', { carries: 0.5 }], ['lullaby', 'Lullaby', 'Strike 35% harder, and slow what they strike to half its speed.', { slow: 0.5, slowFor: 2, harm: 1.35 }]),
  ...pair('beak', 0, ['drumming', 'Drumming', 'Each strike on the same pest lands 15% harder, up to twice as hard again.', { ramps: { each: 0.15, most: 1.2 } }], ['larder', 'Larder', 'What they strike goes on bleeding.', { venom: { share: 0.008, seconds: 3 } }]),
  ...pair('beak', 1, ['cache', 'Cache', 'Strike 30% harder, and find a coin under every fourth pest they stop.', { coinEvery: 4, harm: 1.3 }], ['ironbeak', 'Iron beak', 'Strike giants and bosses two and a half times as hard.', { big: 2.5 }]),
  ...pair('sky', 0, ['slipstream', 'Slipstream', 'Reach 0.8 tiles further.', { reach: 0.8 }], ['wheeling', 'Wheeling', 'Strike one more pest at once.', { targets: 1 }]),
  ...pair('sky', 1, ['stoop', 'Stoop', 'Every third strike lands two and a half times as hard.', { nth: { n: 3, times: 2.5 } }], ['mobbing', 'Mobbing', 'What they strike takes 30% more harm from everyone.', { mark: { more: 0.3, seconds: 2 } }]),

  ...pair('spores', 0, ['drift', 'Drift', 'Their spores spread 0.35 tiles wider.', { splash: 0.35 }], ['potent', 'Potent', 'Their poison takes half as much again.', { venom: { share: 0.012, seconds: 3 } }]),
  ...pair('spores', 1, ['contagion', 'Contagion', 'When a poisoned pest is stopped, the poison leaps to all those near it.', { contagion: true }], ['drowsy', 'Drowsy spores', 'Slow what they strike by a quarter.', { slow: 0.75, slowFor: 1.6 }]),
  ...pair('vines', 0, ['strangle', 'Strangle', 'Strike slowed and held pests more than twice as hard.', { pins: 2.2 }], ['runners', 'Runners', 'Catch one more pest at once, and reach 0.4 tiles further.', { targets: 1, reach: 0.4 }]),
  ...pair('vines', 1, ['briarheart', 'Briar heart', 'Brambles near them scratch 9 harder, and through armour.', { rouses: { range: 2.3, harm: 9 } }], ['grasp', 'Grasp', 'Hold what they strike for a moment.', { stun: 0.35 }]),
  ...pair('snappers', 0, ['nectar', 'Sweet nectar', 'Every third strike lands two and a half times as hard.', { nth: { n: 3, times: 2.5 } }], ['digest', 'Digest', 'Strike 1.5% harder for every pest they\'ve ever stopped, up to 60%.', { keen: { each: 0.015, most: 0.6 } }]),
  ...pair('snappers', 1, ['twomouths', 'Two mouths', 'Strike one more pest at once.', { targets: 1 }], ['oldgrowth', 'Old growth', 'Their roots go twice as deep: twice as much for every wave, and up to twice as far.', { ages: 2 }]),
];
export const graftById = (id: string): Graft | undefined => GRAFTS.find((g) => g.id === id);
export const graftsOf = (branch: Branch, tier: 0 | 1): Graft[] => GRAFTS.filter((g) => g.branch === branch && g.tier === tier);

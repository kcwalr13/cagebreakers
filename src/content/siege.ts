/**
 * Garden Siege, Plot Twist's tower defense: pests come through the gap in the hedge and make for
 * the seedling bed. Between waves you plant brambles to lengthen their path (mazing, as in Green TD);
 * a bramble scratches what passes it, and can be grown into a defender of an element you've
 * unlocked; a defender at its best can be grown into a hybrid of two elements (as in Enfo's). Pests
 * come in layers (as in Bloons). Balance numbers live here; the rules live in src/core/siege. The other
 * folk, their defenders and every branch's grafts are in siege-folk.ts.
 */
import { type Branch, FOLK_DEFENDERS, type FolkDefenderId, type FolkId } from './siege-folk';

export const SIEGE = {
  /** The gardens themselves (fields, rocks, ponds, gates, starting coins) live in siege-maps.ts. */
  /** Selling gives back this share of everything spent on a tile. */
  sell: 0.7,
  /** Pests in mud move at this share of their speed. */
  mudSlow: 0.55,
  /** A defender on rich soil reaches this much further, in squares. */
  richReach: 0.8,
  /** A water defender on a pond's bank strikes this many times as hard. */
  pondBoost: 1.5,
  /** Companion planting: a defender strikes this much harder for each other element growing right beside it. */
  companion: 0.12,
  /** Coins to unlock elements: the first, the second, and so on. */
  elementPrices: [0, 15, 30, 45] as readonly number[],
  /** Coins after each wave: this bonus plus `perWave` times the wave's number. */
  waveBonus: 4,
  perWave: 1,
  /** Coins for calling the next wave while this one is still in the garden: this, plus one for every `earlyPer` waves. */
  early: 3,
  earlyPer: 4,
  /** At most this many waves in the garden at once. */
  together: 3,
  /** A gift is offered after this wave, and after every `giftEvery` waves from there. */
  giftFirst: 3,
  giftEvery: 5,
  gifts: 3,
  /** Pests' strength is multiplied by this in each wave, from the first to the last. */
  toughness: [1, 1.15, 1.28, 1.45, 1.75, 2.2, 2.7, 3.4, 4.3, 5.4, 7, 9.2, 12.2, 16.5, 22.5, 30.5, 41, 54, 69, 86] as readonly number[],
  /** A level's stronger pests come on bit by bit, reaching their full strength at this wave. */
  levelIn: 9,
  /** Playing on after the last wave: each wave's strength and numbers grow by these. */
  endlessTougher: 1.18,
  endlessMore: 1.06,
  /** A giant: a pest this many times as strong, paying this many coins more and eating this many seedlings more. */
  giant: { hp: 4, bounty: 5, bite: 2, speed: 0.9 },
  /** Moles go under for this many squares, then come up for this many. Coming up longer keeps them stoppable where nothing was planned for them. */
  dig: { under: 2, up: 2.6 },
  /** Pushed pests can't be pushed again for this long (seconds); bosses and giants move this share of the way. */
  pushRest: 3,
  pushBoss: 0.25,
  /** Each push moves the same pest this share as far as the last, so nothing can be sent round for ever. */
  pushWears: 0.6,
  /** Once a stun lets go, a pest can't be stunned again for this long (seconds). */
  stunRest: 1.6,
  /** A kingfisher's strike leaps this far to the next pest, keeping this share of its harm each time. */
  leapRange: 1.9,
  leapKeeps: 0.85,
  /** Venom takes this share as much from bosses, and a stun holds them for this share of the time. */
  venomBoss: 0.25,
  /** Venom takes a share of a pest's strength each second, but never more than this many times the harm of the strike that left it. */
  venomMost: 12,
  stunBoss: 0.25,
  /** A struck line is this wide either side; poison leaps this far with contagion; frenzy leaves this share of a rest. */
  lineWidth: 0.5,
  contagion: 1.5,
  frenzy: 0.25,
  /** Seconds of the simulation per tick. */
  tick: 0.05,
  /** Score: each wave held is worth `wavePoints`; a season won adds this for each seedling left, and the coins kept. Each wave played on is worth `beyondPoints`. */
  wavePoints: 5,
  seedlingPoints: 10,
  beyondPoints: 20,
} as const;

// ---- Levels of difficulty ------------------------------------------------------------------------
export type SkillId = 'sprout' | 'gardener' | 'greenthumb' | 'master';
export const SKILL_IDS: readonly SkillId[] = ['sprout', 'gardener', 'greenthumb', 'master'];

export interface Skill {
  id: SkillId;
  name: string;
  blurb: string;
  /** Seedlings to start with. */
  seedlings: number;
  /** Multiplies every pest's strength (coming on over the first `SIEGE.levelIn` waves), how many come, and how fast they move. */
  strength: number;
  swarm: number;
  speed: number;
  /** Added to a garden's starting coins. */
  coins: number;
  /** The first wave a giant leads, and the first wave two do. Null: none ever do. */
  giantsFrom: number | null;
  pairsFrom: number | null;
  /** Multiplies the season's score. */
  score: number;
  /** What it changes, for the picker. */
  rules: readonly string[];
}

export const SKILLS: Record<SkillId, Skill> = {
  sprout: {
    id: 'sprout', name: 'Sprout', blurb: 'Room to learn, and to try things.', seedlings: 25, strength: 0.6, swarm: 0.9, speed: 1, coins: 20,
    giantsFrom: null, pairsFrom: null, score: 0.5, rules: ['25 seedlings', 'Weaker pests', '20 more coins to start'],
  },
  gardener: {
    id: 'gardener', name: 'Gardener', blurb: 'The season as it was meant to be.', seedlings: 20, strength: 1, swarm: 1, speed: 1, coins: 0,
    giantsFrom: 14, pairsFrom: null, score: 1, rules: ['20 seedlings', 'A giant leads each wave from wave 14'],
  },
  greenthumb: {
    id: 'greenthumb', name: 'Green Thumb', blurb: 'A plain maze no longer holds.', seedlings: 15, strength: 1.42, swarm: 1, speed: 1.05, coins: 0,
    giantsFrom: 9, pairsFrom: 16, score: 1.5, rules: ['15 seedlings', 'Stronger, quicker pests', 'Giants from wave 9, in pairs from 16'],
  },
  master: {
    id: 'master', name: 'Master Gardener', blurb: 'Every coin and every tile has to count.', seedlings: 10, strength: 1.75, swarm: 1, speed: 1.08, coins: 5,
    giantsFrom: 7, pairsFrom: 13, score: 2, rules: ['10 seedlings', 'Much stronger, quicker pests', 'Giants from wave 7, in pairs from 13'],
  },
};
export const skillById = (id: string | undefined): Skill => SKILLS[id as SkillId] ?? SKILLS.gardener;

// ---- Pests ---------------------------------------------------------------------------------------
export type PestId =
  | 'slug' | 'snail' | 'beetle' | 'moth' | 'aphids' | 'aphid'
  | 'grasshopper' | 'mole' | 'caterpillar' | 'shieldbug' | 'wasp'
  | 'greatSnail' | 'stagBeetle' | 'waspQueen';

/**
 * How a pest gets to the bed: walking the maze; flying straight over everything; hopping, which walks
 * the maze but leaps any wall one plant thick when that saves steps; or digging straight under it all,
 * coming up for air now and then.
 */
export type Moves = 'walks' | 'flies' | 'hops' | 'digs';

export interface Pest {
  id: PestId;
  name: string;
  plural: string;
  /** Strength: harm it takes to stop. */
  hp: number;
  /** Squares a second. */
  speed: number;
  /** Taken off every hit, unless the defender pierces armour. */
  armour: number;
  moves: Moves;
  /** What it leaves when stopped: its next layer. */
  child?: { kind: PestId; count: number };
  /** Coins for stopping it. */
  bounty: number;
  /** Seedlings it eats if it reaches the bed, besides what its next layers would (default 1). */
  bite?: number;
  /** How much of a wave's strength one of them is, for filling waves. */
  threat: number;
  boss?: true;
  /** Pests this close to it have this much more armour. */
  shields?: { armour: number; range: number };
  /** Puts the nearest defender in reach to sleep for some seconds, this often. */
  stings?: { range: number; seconds: number; every: number };
  /** Below this share of its strength, it moves this many times as fast. */
  rage?: { below: number; speed: number };
  /** Sends out one of these this often (seconds), up to `most`. */
  brood?: { kind: PestId; every: number; most: number };
  text: string;
  /** What stops it, for the field guide. */
  tip: string;
}

export const PESTS: Record<PestId, Pest> = {
  slug: { id: 'slug', name: 'Slug', plural: 'slugs', hp: 8, speed: 1.0, armour: 0, moves: 'walks', bounty: 1, threat: 1, text: 'Slow and soft.', tip: 'Anything stops it. A long way round is enough at first.' },
  snail: { id: 'snail', name: 'Snail', plural: 'snails', hp: 14, speed: 0.75, armour: 0, moves: 'walks', child: { kind: 'slug', count: 1 }, bounty: 1, threat: 2.6, text: 'Its shell cracks to leave a slug.', tip: 'It takes stopping twice, so keep defenders further down the way too.' },
  beetle: { id: 'beetle', name: 'Beetle', plural: 'beetles', hp: 20, speed: 0.85, armour: 2, moves: 'walks', bounty: 3, bite: 2, threat: 3.6, text: 'Armour takes 2 off every hit.', tip: 'Brambles and quick, light strikes bounce off. Bring defenders that go through armour, or one heavy hit instead of many small ones.' },
  moth: { id: 'moth', name: 'Moth', plural: 'moths', hp: 6.5, speed: 1.35, armour: 0, moves: 'flies', bounty: 2, threat: 2.6, text: 'Flies straight from the gap to the bed.', tip: 'The maze means nothing to it. Bring defenders that reach flyers. The best strike them twice as hard.' },
  aphids: { id: 'aphids', name: 'Aphid swarm', plural: 'aphid swarms', hp: 12, speed: 1.1, armour: 0, moves: 'walks', child: { kind: 'aphid', count: 3 }, bounty: 1, threat: 2.6, text: 'Breaks into three aphids.', tip: 'Strike many at once.' },
  aphid: { id: 'aphid', name: 'Aphid', plural: 'aphids', hp: 4, speed: 1.4, armour: 0, moves: 'walks', bounty: 0, threat: 0.5, text: 'Small and quick.', tip: 'Strike many at once.' },
  grasshopper: { id: 'grasshopper', name: 'Grasshopper', plural: 'grasshoppers', hp: 9, speed: 1.05, armour: 0, moves: 'hops', bounty: 2, threat: 2.8, text: 'Leaps over any wall one plant thick.', tip: 'Make walls two plants thick where a leap would save it the most, or strike hard along its shortcut.' },
  mole: { id: 'mole', name: 'Mole', plural: 'moles', hp: 9, speed: 0.6, armour: 0, moves: 'digs', bounty: 3, bite: 2, threat: 5.8, text: 'Digs straight for the bed, under everything.', tip: 'It only comes up now and then, on the straight line from gap to bed. Keep heavy hitters near that line.' },
  caterpillar: { id: 'caterpillar', name: 'Caterpillar', plural: 'caterpillars', hp: 26, speed: 0.7, armour: 0, moves: 'walks', child: { kind: 'moth', count: 1 }, bounty: 2, threat: 4.8, text: 'Stop it, and a moth flies out.', tip: 'The moth takes off where the caterpillar was stopped. Stop it early in the maze, near something that reaches flyers.' },
  shieldbug: { id: 'shieldbug', name: 'Shield bug', plural: 'shield bugs', hp: 28, speed: 0.8, armour: 1, moves: 'walks', bounty: 3, bite: 2, threat: 5, shields: { armour: 2, range: 1.3 }, text: 'Pests close to it have 2 more armour.', tip: 'Set a heavy hitter to aim for the strongest, or go through armour.' },
  wasp: { id: 'wasp', name: 'Wasp', plural: 'wasps', hp: 6.5, speed: 1.5, armour: 0, moves: 'flies', bounty: 2, threat: 4.2, stings: { range: 1.1, seconds: 2.5, every: 3 }, text: 'Flies fast, and stings defenders to sleep.', tip: 'Reach it before it reaches you: defenders with a long reach, kept back from its straight line.' },
  greatSnail: { id: 'greatSnail', name: 'Great Snail', plural: 'great snails', hp: 240, speed: 0.4, armour: 1, moves: 'walks', child: { kind: 'snail', count: 4 }, bounty: 25, bite: 6, threat: 42, boss: true, text: 'A boss. Slow and huge, and four snails come out of it.', tip: 'It gives you time. Heavy hitters, slows, and something behind them for the snails.' },
  stagBeetle: { id: 'stagBeetle', name: 'Stag Beetle', plural: 'stag beetles', hp: 150, speed: 0.6, armour: 4, moves: 'walks', child: { kind: 'beetle', count: 2 }, bounty: 25, bite: 6, threat: 46, boss: true, rage: { below: 0.5, speed: 2 }, text: 'A boss. Thick armour, and it charges once it\'s half beaten.', tip: 'Bring what goes through armour. Keep your heaviest hits for the lower half of the maze, where it charges.' },
  waspQueen: { id: 'waspQueen', name: 'Wasp Queen', plural: 'wasp queens', hp: 150, speed: 0.42, armour: 0, moves: 'flies', bounty: 30, bite: 8, threat: 60, boss: true, brood: { kind: 'wasp', every: 4, most: 5 }, stings: { range: 1.6, seconds: 3, every: 3.5 }, text: 'A boss that flies. Wasps pour out of her as she comes.', tip: 'Only what reaches flyers can touch her. Line her straight path with them.' },
};
export const flies = (k: PestId) => PESTS[k].moves === 'flies';

// ---- Elements and defenders ----------------------------------------------------------------------
/** A branch of a folk's tree: the Wild Garden's four elements, or one of another folk's three branches. */
export type Element = Branch;
export const ELEMENT_IDS: readonly ('water' | 'earth' | 'air' | 'sun')[] = ['water', 'earth', 'air', 'sun'];
export type DefenderId =
  | 'bramble' | 'hive'
  | 'frog' | 'hedgehog' | 'thrush' | 'marigold'
  | 'toad' | 'dragonfly' | 'salamander' | 'mantis' | 'owl' | 'bumblebee'
  | 'bullfrog' | 'porcupine' | 'kestrel' | 'sunflower'
  | 'heron' | 'adder' | 'kingfisher' | 'peacock'
  | FolkDefenderId;

/** Which pest in reach a defender strikes first: the one nearest the bed, the one furthest from it, or the strongest. */
export type Aim = 'first' | 'last' | 'strong';
export const AIMS: readonly Aim[] = ['first', 'strong', 'last'];

/** What a strike can do besides harm. A defender's levels have them, and so do grafts. */
export interface Tricks {
  /** What it strikes takes this much more harm from everything, for this many seconds. */
  mark?: { more: number; seconds: number };
  /** Stops outright a struck pest left with less than this share of its strength. Not bosses. */
  ends?: number;
  /** Times as hard: on a pest nothing has hurt yet; on giants and bosses; on a pest slowed or held; on one at half strength or less. */
  fresh?: number;
  big?: number;
  pins?: number;
  low?: number;
  /** Every `n`th strike lands this many times as hard. */
  nth?: { n: number; times: number };
  /** Each strike in a row on the same pest lands this much harder, up to `most`. */
  ramps?: { each: number; most: number };
  /** This much harder for every other pest in reach, up to ten of them. */
  crowd?: number;
  /** Ready to strike again almost at once after stopping a pest. */
  frenzy?: true;
  /** A coin for every so many pests it stops in a wave. */
  coinEvery?: number;
  /** Wasps can't sting it to sleep. */
  wary?: true;
  /** When a pest it poisoned is stopped, the poison leaps to those near it. */
  contagion?: true;
  /** This much harder for every pest it has ever stopped, up to `most`. */
  keen?: { each: number; most: number };
  /** This much harder for every 10 coins kept into a wave, up to `most`. */
  hoard?: { each: number; most: number };
  /** Defenders this close to it strike this much harder; reach this much further; strike this much more often. */
  heartens?: { range: number; by: number };
  stretches?: { range: number; by: number };
  hastens?: { range: number; by: number };
  /** Brambles this close to it scratch this much harder, and through armour. */
  rouses?: { range: number; harm: number };
}

export interface Level extends Tricks {
  /** Coins to plant or grow it (level 1), or to reach this level. */
  cost: number;
  damage: number;
  /** Reach, in squares from its middle. */
  range: number;
  /** Seconds between strikes. */
  every: number;
  /** Harms every pest this close to the one it strikes. */
  splash?: number;
  /** Strikes this many pests at once. */
  targets?: number;
  /** Slows what it strikes to this share of its speed, for `slowFor` seconds. */
  slow?: number;
  slowFor?: number;
  /** Pushes what it strikes this many squares back the way it came. */
  push?: number;
  /** What it strikes loses this share of its full strength each second, for this many seconds. */
  venom?: { share: number; seconds: number };
  /** What it strikes stands still for this many seconds. */
  stun?: number;
  /** Its strike leaps on to this many more pests, each within `leapRange` of the last. */
  leaps?: number;
  /** Strikes everything in a line from it, through the pest it goes for and on to the end of its reach. */
  line?: true;
  /** Leaves this on the ground where it strikes: harm each second to walking pests in it, through armour, and slows them. */
  patch?: { radius: number; seconds: number; harm: number; slow: number };
  /** Coins it makes after every wave (a beehive's honey). */
  honey?: number;
}

export interface Defender {
  id: DefenderId;
  name: string;
  /** 0: the bramble everything grows from; 1: one element's defender; 2: a hybrid of two, or an element's elder; 3: a great defender; 4: a folk's legend. */
  tier: 0 | 1 | 2 | 3 | 4;
  elements: readonly Element[];
  /** Reaches flying pests: no, yes, or yes with double harm. */
  air: 'no' | 'yes' | 'double';
  /** Ignores armour. */
  pierce: boolean;
  /** What it aims for until told otherwise. */
  aim?: Aim;
  levels: readonly Level[];
  text: string;
  /** What it's for, in two or three words. */
  role: string;
}

export const DEFENDERS: Record<DefenderId, Defender> = {
  bramble: {
    id: 'bramble', name: 'Bramble', role: 'Blocks and scratches', tier: 0, elements: [], air: 'no', pierce: false, text: 'Blocks the way, and scratches pests that pass beside it.',
    levels: [{ cost: 1, damage: 1, range: 1.45, every: 1.0 }],
  },
  hive: {
    id: 'hive', name: 'Beehive', role: 'Makes coins', tier: 1, elements: [], air: 'no', pierce: false, text: 'Makes honey: coins after every wave. It blocks the way, but never strikes.',
    levels: [
      { cost: 12, damage: 0, range: 0, every: 1, honey: 3 },
      { cost: 12, damage: 0, range: 0, every: 1, honey: 6 },
      { cost: 18, damage: 0, range: 0, every: 1, honey: 10 },
    ],
  },
  frog: {
    id: 'frog', name: 'Frog', role: 'Quick, up close', tier: 1, elements: ['water'], air: 'no', pierce: false, text: 'Quick tongue, on pests that walk.',
    levels: [
      { cost: 5, damage: 2, range: 1.6, every: 0.7 },
      { cost: 6, damage: 3, range: 1.8, every: 0.65 },
      { cost: 12, damage: 5, range: 2.0, every: 0.6, slow: 0.6, slowFor: 1 },
    ],
  },
  hedgehog: {
    id: 'hedgehog', name: 'Hedgehog', role: 'Through armour', tier: 1, elements: ['earth'], air: 'no', pierce: true, text: 'Bites through armour, close up.',
    levels: [
      { cost: 7, damage: 4, range: 1.5, every: 1.1 },
      { cost: 8, damage: 6, range: 1.5, every: 1.0 },
      { cost: 14, damage: 9, range: 1.6, every: 1.0, splash: 0.8 },
    ],
  },
  thrush: {
    id: 'thrush', name: 'Thrush', role: 'Far, best on flyers', tier: 1, elements: ['air'], air: 'double', pierce: false, text: 'Long reach, and double harm on pests that fly.',
    levels: [
      { cost: 8, damage: 2, range: 2.8, every: 0.8 },
      { cost: 8, damage: 3, range: 3.1, every: 0.75 },
      { cost: 14, damage: 4, range: 3.4, every: 0.55 },
    ],
  },
  marigold: {
    id: 'marigold', name: 'Marigold', role: 'Everything in reach', tier: 1, elements: ['sun'], air: 'yes', pierce: false, text: 'Warms every pest in reach at once.',
    levels: [
      { cost: 9, damage: 2, range: 1.7, every: 0.9, targets: 99 },
      { cost: 10, damage: 3, range: 1.9, every: 0.9, targets: 99 },
      { cost: 16, damage: 4, range: 2.1, every: 0.85, targets: 99 },
    ],
  },
  toad: {
    id: 'toad', name: 'Toad', role: 'Slowing splash', tier: 2, elements: ['water', 'earth'], air: 'no', pierce: true, text: 'A heavy splash that slows everything it lands on, through armour.',
    levels: [
      { cost: 18, damage: 6, range: 1.8, every: 1.2, splash: 1.1, slow: 0.55, slowFor: 1.5 },
      { cost: 14, damage: 9, range: 2.0, every: 1.1, splash: 1.2, slow: 0.5, slowFor: 1.5 },
      { cost: 22, damage: 14, range: 2.2, every: 1.0, splash: 1.3, slow: 0.45, slowFor: 2 },
    ],
  },
  dragonfly: {
    id: 'dragonfly', name: 'Dragonfly', role: 'Two at once, far', tier: 2, elements: ['water', 'air'], air: 'double', pierce: false, text: 'Darts at two pests at once, from far off.',
    levels: [
      { cost: 18, damage: 3, range: 3.2, every: 0.45, targets: 2 },
      { cost: 14, damage: 4, range: 3.5, every: 0.4, targets: 2 },
      { cost: 22, damage: 6, range: 3.8, every: 0.35, targets: 3 },
    ],
  },
  salamander: {
    id: 'salamander', name: 'Salamander', role: 'Scalds and slows', tier: 2, elements: ['water', 'sun'], air: 'yes', pierce: false, text: 'Scalds every pest in reach and slows them all.',
    levels: [
      { cost: 18, damage: 3, range: 1.8, every: 0.8, targets: 99, slow: 0.7, slowFor: 1 },
      { cost: 14, damage: 4, range: 2.0, every: 0.75, targets: 99, slow: 0.65, slowFor: 1 },
      { cost: 22, damage: 6, range: 2.2, every: 0.7, targets: 99, slow: 0.6, slowFor: 1.2 },
    ],
  },
  mantis: {
    id: 'mantis', name: 'Mantis', role: 'One great strike', tier: 2, elements: ['earth', 'sun'], air: 'yes', pierce: true, aim: 'strong', text: 'One great strike, through any armour.',
    levels: [
      { cost: 18, damage: 22, range: 2.0, every: 1.3 },
      { cost: 14, damage: 34, range: 2.2, every: 1.2 },
      { cost: 22, damage: 54, range: 2.4, every: 1.1 },
    ],
  },
  owl: {
    id: 'owl', name: 'Owl', role: 'Very far, pierces', tier: 2, elements: ['earth', 'air'], air: 'double', pierce: true, text: 'Strikes from very far, through armour, and twice as hard on pests that fly.',
    levels: [
      { cost: 18, damage: 9, range: 3.4, every: 1.4 },
      { cost: 14, damage: 14, range: 3.8, every: 1.3 },
      { cost: 22, damage: 22, range: 4.2, every: 1.2 },
    ],
  },
  bumblebee: {
    id: 'bumblebee', name: 'Bumblebee', role: 'Splash on any pest', tier: 2, elements: ['air', 'sun'], air: 'yes', pierce: false, text: 'Stings everything near the pest it chases.',
    levels: [
      { cost: 18, damage: 4, range: 2.4, every: 0.7, splash: 0.9 },
      { cost: 14, damage: 6, range: 2.6, every: 0.65, splash: 1.0 },
      { cost: 22, damage: 9, range: 2.8, every: 0.6, splash: 1.1 },
    ],
  },
  bullfrog: {
    id: 'bullfrog', name: 'Bullfrog', role: 'Pushes pests back', tier: 2, elements: ['water'], air: 'no', pierce: false, text: 'A great croak that knocks every pest near it back the way it came.',
    levels: [
      { cost: 18, damage: 6, range: 1.9, every: 2.6, targets: 99, push: 1.2 },
      { cost: 14, damage: 10, range: 2.1, every: 2.4, targets: 99, push: 1.5 },
      { cost: 22, damage: 16, range: 2.3, every: 2.2, targets: 99, push: 1.9 },
    ],
  },
  porcupine: {
    id: 'porcupine', name: 'Porcupine', role: 'Rouses brambles', tier: 2, elements: ['earth'], air: 'no', pierce: true, text: 'Brambles near it scratch far harder, and through armour.',
    levels: [
      { cost: 18, damage: 7, range: 1.6, every: 1.0, splash: 0.9, rouses: { range: 2.3, harm: 2 } },
      { cost: 14, damage: 10, range: 1.7, every: 0.95, splash: 1.0, rouses: { range: 2.8, harm: 4 } },
      { cost: 22, damage: 15, range: 1.8, every: 0.9, splash: 1.1, rouses: { range: 3.3, harm: 7 } },
    ],
  },
  kestrel: {
    id: 'kestrel', name: 'Kestrel', role: 'Hunts the strongest', tier: 2, elements: ['air'], air: 'double', pierce: false, aim: 'strong', text: 'Hovers high and stoops on the strongest pest in a huge reach.',
    levels: [
      { cost: 18, damage: 13, range: 4.6, every: 1.5 },
      { cost: 14, damage: 20, range: 5.2, every: 1.4 },
      { cost: 22, damage: 32, range: 6.0, every: 1.25 },
    ],
  },
  sunflower: {
    id: 'sunflower', name: 'Sunflower', role: 'Quickens neighbours', tier: 2, elements: ['sun'], air: 'yes', pierce: false, text: 'Defenders near it strike more often, and it warms every pest in reach.',
    levels: [
      { cost: 18, damage: 3, range: 2.0, every: 1.0, targets: 99, hastens: { range: 1.8, by: 0.28 } },
      { cost: 14, damage: 5, range: 2.2, every: 1.0, targets: 99, hastens: { range: 2.3, by: 0.42 } },
      { cost: 22, damage: 7, range: 2.4, every: 0.9, targets: 99, hastens: { range: 2.8, by: 0.6 } },
    ],
  },
  heron: {
    id: 'heron', name: 'Heron', role: 'Three great stabs', tier: 3, elements: ['water', 'earth', 'air'], air: 'double', pierce: true, aim: 'strong', text: 'Stabs the three strongest pests in a huge reach, through any armour.',
    levels: [
      { cost: 55, damage: 34, range: 4.2, every: 1.3, targets: 3 },
      { cost: 35, damage: 52, range: 4.6, every: 1.2, targets: 3 },
      { cost: 50, damage: 78, range: 5.0, every: 1.1, targets: 3 },
    ],
  },
  adder: {
    id: 'adder', name: 'Adder', role: 'Venom, for the biggest', tier: 3, elements: ['water', 'earth', 'sun'], air: 'no', pierce: true, aim: 'strong', text: 'Its venom takes a share of a pest\'s full strength every second, so the bigger they are, the more it takes.',
    levels: [
      { cost: 55, damage: 16, range: 2.3, every: 0.8, splash: 0.8, venom: { share: 0.05, seconds: 4 } },
      { cost: 35, damage: 25, range: 2.5, every: 0.75, splash: 0.9, venom: { share: 0.065, seconds: 4 } },
      { cost: 50, damage: 38, range: 2.8, every: 0.7, splash: 1.0, venom: { share: 0.08, seconds: 4 } },
    ],
  },
  kingfisher: {
    id: 'kingfisher', name: 'Kingfisher', role: 'Darts from pest to pest', tier: 3, elements: ['water', 'air', 'sun'], air: 'double', pierce: false, text: 'Strikes one pest, then darts on to the next, and the next.',
    levels: [
      { cost: 55, damage: 20, range: 3.2, every: 0.75, leaps: 3 },
      { cost: 35, damage: 30, range: 3.5, every: 0.7, leaps: 4 },
      { cost: 50, damage: 46, range: 3.8, every: 0.65, leaps: 5 },
    ],
  },
  peacock: {
    id: 'peacock', name: 'Peacock', role: 'Dazzles, and quickens', tier: 3, elements: ['earth', 'air', 'sun'], air: 'yes', pierce: true, text: 'Fans its tail and every pest in reach stands dazzled. Defenders near it strike more often.',
    levels: [
      { cost: 55, damage: 18, range: 2.5, every: 3.0, targets: 99, stun: 1.1, hastens: { range: 2.2, by: 0.4 } },
      { cost: 35, damage: 30, range: 2.8, every: 2.8, targets: 99, stun: 1.35, hastens: { range: 2.6, by: 0.55 } },
      { cost: 50, damage: 48, range: 3.1, every: 2.6, targets: 99, stun: 1.6, hastens: { range: 3.0, by: 0.75 } },
    ],
  },
  ...FOLK_DEFENDERS,
};

export const HYBRIDS: readonly DefenderId[] = ['toad', 'dragonfly', 'salamander', 'mantis', 'owl', 'bumblebee'];
/** What each element's defender grows into on its own, with no second element. */
export const ELDERS: Partial<Record<Element, DefenderId>> = { water: 'bullfrog', earth: 'porcupine', air: 'kestrel', sun: 'sunflower' };
/** What a hybrid at its best grows into with a third element. A garden has room for one of each. */
export const GREATS: readonly DefenderId[] = ['heron', 'adder', 'kingfisher', 'peacock'];

// ---- Waves ---------------------------------------------------------------------------------------
/** Part of a wave: a kind of pest, its share of the wave's strength, the seconds between them, and when they start. */
export interface Part { kind: PestId; share: number; gap: number; at: number }
/** One way a wave can go. Its parts share out the wave's strength. */
export type Theme = readonly Part[];

const p = (kind: PestId, share: number, gap: number, at = 0): Part => ({ kind, share, gap, at });

/**
 * The season's twenty waves: how strong each is (in slugs), and the ways it can go. A season's seed
 * picks one way for each wave, so every season has its own list, and all of it can be seen from the start.
 */
export const SEASON: readonly { strength: number; themes: readonly Theme[] }[] = [
  { strength: 8, themes: [[p('slug', 1, 1.2)]] },
  { strength: 12, themes: [[p('slug', 1, 0.9)], [p('slug', 0.55, 1), p('snail', 0.45, 1.4, 3)]] },
  { strength: 20, themes: [[p('snail', 1, 1.3)], [p('aphids', 0.5, 1.6), p('slug', 0.5, 1, 1)]] },
  { strength: 25, themes: [[p('slug', 0.4, 0.8), p('snail', 0.6, 1.2, 4)], [p('slug', 0.45, 0.8), p('aphids', 0.55, 1.3, 3)], [p('grasshopper', 0.6, 1.4), p('slug', 0.4, 0.8, 2)]] },
  { strength: 26, themes: [[p('slug', 0.4, 0.8), p('moth', 0.6, 1.5, 3)], [p('caterpillar', 0.6, 2.2), p('slug', 0.4, 0.8, 2)]] },
  { strength: 30, themes: [[p('beetle', 0.72, 1.6), p('slug', 0.28, 0.8, 2)], [p('shieldbug', 0.4, 3), p('slug', 0.6, 0.6)]] },
  { strength: 32, themes: [[p('aphids', 1, 1.1)], [p('grasshopper', 1, 1.1)], [p('snail', 1, 0.9)]] },
  { strength: 42, themes: [[p('snail', 0.65, 0.8), p('moth', 0.35, 1.4, 5)], [p('mole', 0.55, 2.2), p('slug', 0.45, 0.6)]] },
  { strength: 46, themes: [[p('beetle', 0.65, 1.3), p('aphids', 0.35, 1.2, 3)], [p('shieldbug', 0.35, 3), p('snail', 0.65, 0.9, 1)], [p('caterpillar', 0.6, 1.6), p('grasshopper', 0.4, 1.4, 3)]] },
  { strength: 54, themes: [[p('greatSnail', 0.8, 1, 4), p('slug', 0.2, 0.7)], [p('stagBeetle', 0.85, 1, 4), p('slug', 0.15, 0.7)]] },
  { strength: 46, themes: [[p('slug', 0.5, 0.45), p('snail', 0.5, 0.9, 3)], [p('grasshopper', 0.55, 0.9), p('aphids', 0.45, 1, 2)], [p('mole', 0.5, 1.6), p('aphids', 0.5, 1, 2)]] },
  { strength: 42, themes: [[p('moth', 1, 0.8)], [p('wasp', 0.45, 1.8, 2), p('moth', 0.55, 1)], [p('caterpillar', 1, 1.2)]] },
  { strength: 52, themes: [[p('beetle', 1, 0.9)], [p('shieldbug', 0.4, 2.2), p('beetle', 0.6, 1.1, 1)]] },
  { strength: 58, themes: [[p('aphids', 0.55, 0.8), p('snail', 0.45, 0.8, 2)], [p('mole', 0.6, 1.3), p('snail', 0.4, 0.8, 2)], [p('grasshopper', 0.5, 0.8), p('caterpillar', 0.5, 1.4, 2)]] },
  { strength: 76, themes: [[p('beetle', 0.45, 0.9), p('moth', 0.28, 1, 2), p('aphids', 0.27, 1, 4)], [p('shieldbug', 0.3, 2), p('grasshopper', 0.4, 0.9, 1), p('wasp', 0.3, 1.8, 4)]] },
  { strength: 78, themes: [[p('snail', 1, 0.45)], [p('caterpillar', 0.65, 0.9), p('aphids', 0.35, 0.9, 2)], [p('mole', 0.7, 1), p('slug', 0.3, 0.35)]] },
  { strength: 80, themes: [[p('moth', 0.5, 0.7), p('beetle', 0.5, 1, 3)], [p('wasp', 0.4, 1.2), p('mole', 0.6, 1.2, 2)]] },
  { strength: 88, themes: [[p('aphids', 0.5, 0.7), p('beetle', 0.5, 0.9, 2)], [p('shieldbug', 0.35, 1.6), p('grasshopper', 0.35, 0.8, 1), p('snail', 0.3, 0.7, 3)]] },
  { strength: 120, themes: [[p('beetle', 0.3, 0.8), p('moth', 0.24, 0.8, 1), p('aphids', 0.23, 0.8, 2), p('snail', 0.23, 0.6, 3)], [p('mole', 0.28, 1.2), p('wasp', 0.22, 1.2, 1), p('shieldbug', 0.25, 1.8, 2), p('caterpillar', 0.25, 1.2, 3)]] },
  { strength: 160, themes: [
    [p('greatSnail', 0.53, 6, 3), p('snail', 0.28, 0.5), p('moth', 0.19, 0.8, 4)],
    [p('stagBeetle', 0.57, 7, 3), p('beetle', 0.23, 0.9), p('grasshopper', 0.2, 1, 4)],
    [p('waspQueen', 0.4, 1, 5), p('snail', 0.3, 0.6), p('caterpillar', 0.3, 1.1, 2)],
  ] },
];
export const SEASON_WAVES = SEASON.length;

/** Playing on: the ways each wave past the season can go, and the boss every tenth wave. */
export const BEYOND: readonly Theme[] = SEASON.slice(13, 19).flatMap((w) => w.themes);
export const BEYOND_BOSS: readonly Theme[] = SEASON[19]!.themes;

// ---- The player's hand during a wave ---------------------------------------------------------------
export type PowerId = 'acorns' | 'rain';
export const POWER_IDS: readonly PowerId[] = ['acorns', 'rain'];
export interface Power {
  id: PowerId;
  name: string;
  text: string;
  radius: number;
  /** Seconds before it can be used again. Both are ready as a wave begins. */
  rest: number;
  /** Harm to every pest in it, times the wave's strength, through armour. */
  harm?: number;
  /** Slows every pest in it to this share of its speed, for `slowFor` seconds. */
  slow?: number;
  slowFor?: number;
}
export const POWERS: Record<PowerId, Power> = {
  acorns: { id: 'acorns', name: 'Acorns', text: 'Shake an oak over a spot: heavy harm to every pest there, flying or not.', radius: 1.4, rest: 30, harm: 9 },
  rain: { id: 'rain', name: 'Downpour', text: 'A burst of rain on a spot: every pest there slows right down for 5 seconds.', radius: 2.1, rest: 36, slow: 0.4, slowFor: 5 },
};

// ---- Gifts ---------------------------------------------------------------------------------------
export type GiftId =
  | 'windfall' | 'honeyflow' | 'thrift' | 'gleaning' | 'seedbank'
  | 'barbs' | 'tangle' | 'hawthorn'
  | 'spring' | 'whetstone' | 'tailwind' | 'heatwave'
  | 'companions' | 'oldhands' | 'wildflowers' | 'pruning' | 'mulch' | 'purestrain' | 'vigour'
  | 'firstlight' | 'scarecrow' | 'duck' | 'nightshade' | 'oak'
  | 'tea' | 'tales' | 'boots'
  | 'scion' | 'kinship' | 'newmoon' | 'thermals' | 'leafmould';

export interface Gift {
  id: GiftId;
  name: string;
  text: string;
  /** Only offered to a garden with this element. */
  needs?: Element;
  /** Only offered to this folk. */
  folk?: FolkId;
  /** Only offered while this many elements at most are unlocked. */
  mono?: number;
  /** Only offered to a season with a keeper. */
  keeper?: true;
  /** Only offered up to this many gifts in (0 is the first). */
  until?: number;
  /** Only offered from this many gifts in. */
  from?: number;
}

/** Gifts: rules for the rest of the season. After some waves you're offered three and keep one. */
export const GIFTS: Record<GiftId, Gift> = {
  windfall: { id: 'windfall', name: 'Windfall', text: 'Coins now: 30, and 25 more for every gift you already have.' },
  honeyflow: { id: 'honeyflow', name: 'Honey flow', text: 'Beehives make half as much honey again.', until: 2 },
  thrift: { id: 'thrift', name: 'Thrift', text: 'Digging up and selling give back every coin you spent, so the garden can change shape as often as you like.', until: 2 },
  gleaning: { id: 'gleaning', name: 'Gleaning', text: 'Every wave that eats no seedlings pays 7 more coins.', until: 2 },
  seedbank: { id: 'seedbank', name: 'Seed bank', text: 'Five more seedlings in the bed.' },
  barbs: { id: 'barbs', name: 'Barbs', text: 'Brambles scratch through armour, and 2 harder.' },
  tangle: { id: 'tangle', name: 'Tangle', text: 'A bramble\'s scratch slows a pest by a fifth for a moment.' },
  hawthorn: { id: 'hawthorn', name: 'Hawthorn', text: 'Brambles grow tall enough to scratch pests that fly, and 1 harder.' },
  spring: { id: 'spring', name: 'Cold spring', text: 'Water defenders slow everything they strike by a quarter.', needs: 'water' },
  whetstone: { id: 'whetstone', name: 'Whetstone', text: 'Earth defenders strike 30% harder.', needs: 'earth' },
  tailwind: { id: 'tailwind', name: 'Tailwind', text: 'Air defenders reach 0.8 tiles further.', needs: 'air' },
  heatwave: { id: 'heatwave', name: 'Heat wave', text: 'Sun defenders strike 30% more often.', needs: 'sun' },
  companions: { id: 'companions', name: 'Good companions', text: 'Companion planting counts double: 24% more harm for each other element beside a defender.', folk: 'wild' },
  oldhands: { id: 'oldhands', name: 'Old hands', text: 'A defender strikes 1% harder for every pest it has stopped, up to 40%.', until: 2 },
  wildflowers: { id: 'wildflowers', name: 'Wildflowers', text: 'Defenders you haven\'t upgraded strike 60% harder. Grow wide, not tall.', until: 2 },
  pruning: { id: 'pruning', name: 'Hard pruning', text: 'Defenders at their best strike 25% harder. Grow tall, not wide.' },
  mulch: { id: 'mulch', name: 'Mulch', text: 'Every defender reaches 0.3 tiles further.' },
  purestrain: { id: 'purestrain', name: 'Pure strain', text: 'While you have only one element or branch, your defenders strike 50% harder.', mono: 1, until: 1 },
  vigour: { id: 'vigour', name: 'Hybrid vigour', text: 'Hybrids and great defenders strike 25% harder.', from: 1, folk: 'wild' },
  firstlight: { id: 'firstlight', name: 'First frost', text: 'Every pest comes in 10% weaker.' },
  scarecrow: { id: 'scarecrow', name: 'Scarecrow', text: 'Pests that fly are a third slower.' },
  duck: { id: 'duck', name: 'The duck', text: 'A duck guards the bed. In every wave, it snaps up the first pest to get there.' },
  nightshade: { id: 'nightshade', name: 'Nightshade', text: 'A pest worn down to an eighth of its strength is finished off. Bosses aren\'t.' },
  oak: { id: 'oak', name: 'The old oak', text: 'Acorns and Downpour are ready twice as often.', until: 2 },
  tea: { id: 'tea', name: 'Strong tea', text: 'Your keeper\'s call rests 40% less.', keeper: true },
  tales: { id: 'tales', name: 'Old tales', text: 'Your keeper learns half as fast again.', keeper: true, until: 1 },
  boots: { id: 'boots', name: 'Good boots', text: 'Your keeper moves twice as fast, with a third more spirit.', keeper: true },
  scion: { id: 'scion', name: 'Grafting knife', text: 'Grafts cost half as much.', until: 1 },
  kinship: { id: 'kinship', name: 'One big family', text: 'Kin counts double: 24% more harm for each of its own branch beside a defender.', folk: 'burrow' },
  newmoon: { id: 'newmoon', name: 'New moon', text: 'Night falls on two waves out of three, the last one too.', folk: 'dusk' },
  thermals: { id: 'thermals', name: 'Thermals', text: 'A bird you\'ve moved strikes 40% harder in the next wave.', folk: 'flock' },
  leafmould: { id: 'leafmould', name: 'Leaf mould', text: 'Every wave a defender has stood counts twice.', folk: 'grove', until: 2 },
};
export const GIFT_IDS = Object.keys(GIFTS) as GiftId[];
/** The numbers behind the gifts. */
export const GIFT = {
  windfall: 30, windfallEach: 25, honeyflow: 1.5, gleaning: 7, seedbank: 5, barbs: 2, hawthorn: 1, tangle: { slow: 0.8, slowFor: 0.7 }, spring: { slow: 0.75, slowFor: 1 },
  whetstone: 1.3, tailwind: 0.8, heatwave: 1.3, companions: 2, oldhands: { each: 0.01, most: 0.4 }, wildflowers: 1.6, pruning: 1.25, mulch: 0.3, purestrain: 1.5,
  vigour: 1.25, firstlight: 0.9, scarecrow: 0.67, nightshade: 0.125, oak: 0.5, tea: 0.6, tales: 1.5, boots: { stride: 2, spirit: 1.33 }, scion: 0.5, kinship: 2, thermals: 1.4, leafmould: 2,
} as const;

// ---- The Shed ------------------------------------------------------------------------------------
export type ShedId = 'compost' | 'thorns' | 'frame' | 'can';
export const SHED_IDS: readonly ShedId[] = ['compost', 'thorns', 'frame', 'can'];

export interface ShedItem {
  id: ShedId;
  name: string;
  text: string;
  /** Coins for each rank, first to last. */
  costs: readonly number[];
  /** What each rank gives, from none bought (index 0) to all of them. */
  ranks: readonly string[];
}

/** Improvements for the season, bought in the Shed with coins, in ranks. */
export const SHED: Record<ShedId, ShedItem> = {
  compost: { id: 'compost', name: 'Compost heap', text: 'Coins kept through a wave earn more interest, with a higher cap.', costs: [20, 40, 60], ranks: ['10%, up to 10', '12%, up to 20', '15%, up to 35', '20%, up to 50'] },
  thorns: { id: 'thorns', name: 'Sharp thorns', text: 'Brambles scratch harder.', costs: [15, 30, 50], ranks: ['1 harm', '2 harm', '3 harm', '4 harm'] },
  frame: { id: 'frame', name: 'Cold frame', text: 'Growing and upgrading cost less.', costs: [20, 40, 60], ranks: ['full price', '10% off', '20% off', '30% off'] },
  can: { id: 'can', name: 'Watering can', text: 'Every defender strikes harder.', costs: [25, 45, 70], ranks: ['as they are', '+10% harm', '+20% harm', '+30% harm'] },
};

/** What each rank of each improvement does, by rank (0 = none bought). */
export const SHED_EFFECT = {
  interest: [0.1, 0.12, 0.15, 0.2] as readonly number[],
  interestCap: [10, 20, 35, 50] as readonly number[],
  thorns: [1, 2, 3, 4] as readonly number[],
  discount: [0, 0.1, 0.2, 0.3] as readonly number[],
  harm: [1, 1.1, 1.2, 1.3] as readonly number[],
};

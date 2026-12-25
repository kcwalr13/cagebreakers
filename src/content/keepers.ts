/**
 * Garden Siege's keepers: a hero who walks the garden, as in Enfo's. A season has one. They stand where
 * they're sent, strike what's in reach, hold up pests on the path, tire, learn from what's stopped near
 * them, and choose one of two skills at each new level. Each has a call of their own to use in a wave.
 * Balance numbers live here; the rules live in src/core/siege/keeper.ts and sim.ts.
 */
export type KeeperId = 'badger' | 'fox' | 'robin' | 'tortoise';
export const KEEPER_IDS: readonly KeeperId[] = ['badger', 'fox', 'robin', 'tortoise'];

/** Everything a keeper is, as numbers, so that skills can change any of it. */
export interface Traits {
  harm: number;
  /** Seconds between strikes. */
  every: number;
  /** Reach, in squares. */
  range: number;
  /** What they can take before they have to rest. */
  spirit: number;
  /** Pests they can hold up at once. A giant takes up two. */
  holds: number;
  /** Squares a second. */
  stride: number;
  /** Harms every pest this close to the one struck; how many are struck at once. */
  splash: number;
  targets: number;
  /** Slows what's struck to this share of its speed, for this long. */
  slow: number;
  slowFor: number;
  /** Share of their spirit that comes back each second, once left alone. */
  mend: number;
  /** Goes after pests this far from where they were sent. */
  roams: number;
  /** Defenders this close strike harder and more often and reach further; brambles scratch harder, and through armour. */
  auraRange: number;
  auraHarm: number;
  auraPace: number;
  auraReach: number;
  /** For a keeper who starts with this, it grows by as much again at each level. */
  auraScratch: number;
  /** Times as hard after standing still a while; on giants and bosses; on a pest nothing has hurt yet. */
  settled: number;
  big: number;
  fresh: number;
  /** How fast bosses, and whatever they can't hold, move past them, as a share of their speed. */
  bossHold: number;
  /** Stops outright a struck pest with less than this share of its strength left. */
  ends: number;
  /** Every so many strikes lands this many times as hard. 0: none do. */
  nth: number;
  nthTimes: number;
  /** Pests struck take this much more harm from everything, for this long. */
  mark: number;
  markFor: number;
  /** Pests held take this much more harm from everything. */
  grip: number;
  /** Pests struck lose this share of their strength each second, for this long. */
  venom: number;
  venomFor: number;
  /** A coin for every so many pests they stop themselves. 0: none. */
  coinEvery: number;
  /** Times a wave they get straight back up instead of resting. */
  wind: number;
  /** Their call: how far it reaches, how long it lasts, its harm in strikes, how many times it lands, and its rest. */
  callRange: number;
  callFor: number;
  callHarm: number;
  callCount: number;
  callRest: number;
  /** Reaches flying pests: 0 no, 1 yes, 2 with double harm. Strikes through armour: 0 or 1. */
  air: number;
  pierce: number;
  /** Hears what's underground: strikes and holds moles in their tunnels. 0 or 1. */
  digs: number;
}

export interface Knack {
  id: string;
  name: string;
  text: string;
  /** What it changes: `add` is added, `times` multiplies, `set` replaces. */
  add?: Partial<Traits>;
  times?: Partial<Traits>;
  set?: Partial<Traits>;
}

export interface Keeper {
  id: KeeperId;
  name: string;
  animal: string;
  /** What they're like, for the choice at the start of a season. */
  text: string;
  /** What they're for, in two or three words. */
  role: string;
  they: 'he' | 'she';
  /** Strikes the strongest pest in reach first, not the one nearest the bed. */
  strongest?: true;
  /** Flies: nothing on the ground holds them up or is held up by them. */
  wings?: true;
  call: { name: string; text: string };
  traits: Traits;
  /** The two skills to choose between at levels 2, 3, 4 and so on. */
  skills: readonly (readonly [Knack, Knack])[];
}

export const KEEPER = {
  /** What a keeper has to learn, all told, to reach each level from 2. Past the last, each `beyond` more is a level. */
  levels: [8, 42, 115, 230, 390, 590] as readonly number[],
  beyond: 270,
  /** Harm and spirit multiply by these at each level. */
  harm: 1.42,
  toughness: 1.24,
  /** Keepers learn from every pest stopped this close to them, whoever stopped it, and this share as much from one stopped further off. */
  learnRange: 3,
  learnFar: 0.6,
  /** A keeper picked after the first wave knows this share of what's gone by. */
  caughtUp: 0.6,
  /** Pests this close are up against a keeper: some are held, and all of them wear at the keeper's spirit. */
  touch: 0.62,
  /** Spirit a pest wears away each second, for each point of `grit`, growing by `gritPer` each wave. */
  grit: 1.5,
  gritPer: 0.11,
  /** Of that, what a pest walking past takes when it isn't held. */
  passing: 0.4,
  /** Spirit starts to come back this many seconds after the last blow. */
  mendAfter: 2.5,
  /** Seconds a tired keeper rests, and the share of their spirit they come back with. */
  rest: 14,
  back: 0.7,
  /** Seconds standing still before a keeper is settled. */
  settle: 2,
  /** Pests that sting put a keeper off their stride: this much spirit gone, as a share of all they have. */
  sting: 0.12,
} as const;

const base: Traits = {
  harm: 5, every: 1, range: 1, spirit: 50, holds: 1, stride: 2, splash: 0, targets: 1, slow: 1, slowFor: 0, mend: 0.08, roams: 0,
  auraRange: 0, auraHarm: 0, auraPace: 0, auraReach: 0, auraScratch: 0, settled: 1, big: 1, fresh: 1, bossHold: 0.6, ends: 0, nth: 0, nthTimes: 1, mark: 0, markFor: 0, grip: 0,
  venom: 0, venomFor: 0, coinEvery: 0, wind: 0, callRange: 0, callFor: 0, callHarm: 0, callCount: 1, callRest: 28, air: 0, pierce: 0, digs: 0,
};

export const KEEPERS: Record<KeeperId, Keeper> = {
  badger: {
    id: 'badger', name: 'Bramwell', animal: 'Badger', they: 'he', role: 'Holds the path',
    text: 'Two pests at a time have to stop and fight him, moles too, and his claws reach over the hedges beside him. Brambles near him scratch harder.',
    call: { name: 'Roar', text: 'Every pest near him stops dead, flyers too.' },
    traits: { ...base, harm: 7, every: 0.9, range: 2.1, targets: 3, spirit: 115, holds: 2, grip: 0.3, air: 1, auraRange: 2, auraScratch: 2, bossHold: 0.45, stride: 2.2, pierce: 1, digs: 1, callRange: 2.4, callFor: 2.5, callRest: 26 },
    skills: [
      [
        { id: 'broadback', name: 'Broad back', text: 'He holds two more pests at once, and strikes two more.', add: { holds: 2, targets: 2 } },
        { id: 'longclaws', name: 'Long claws', text: 'He reaches half a tile further, and strikes every pest he can reach at once.', set: { targets: 99 }, add: { range: 0.5 } },
      ],
      [
        { id: 'thickhide', name: 'Thick hide', text: 'Half as much spirit again, and he strikes 30% harder.', times: { spirit: 1.5, harm: 1.3 } },
        { id: 'dugin', name: 'Dug in', text: 'He strikes 60% harder once he has stood still for 2 seconds.', set: { settled: 1.6 } },
      ],
      [
        { id: 'rally', name: 'Rally', text: 'Defenders within 2.5 tiles of him strike 30% harder.', set: { auraRange: 2.5, auraHarm: 0.3 } },
        { id: 'oldgrudge', name: 'Old grudge', text: 'Two and a half times the harm to giants and bosses, and a boss can barely push past him.', set: { big: 2.5, bossHold: 0.2 } },
      ],
      [
        { id: 'earthshaker', name: 'Thunder', text: 'Roar also lands five strikes\' harm on every pest it reaches.', set: { callHarm: 5 } },
        { id: 'heavytread', name: 'Big lungs', text: 'Roar carries half as far again, and rests a third less.', times: { callRange: 1.5, callRest: 0.67 } },
      ],
      [
        { id: 'immovable', name: 'Immovable', text: 'He strikes 40% harder, and the first time he would tire in a wave he gets all his spirit back.', set: { wind: 1 }, times: { harm: 1.4 } },
        { id: 'grip', name: 'Grip', text: 'Pests he holds take another 45% more harm from everything.', add: { grip: 0.45 } },
      ],
    ],
  },
  fox: {
    id: 'fox', name: 'Vesper', animal: 'Fox', they: 'she', role: 'Hunts the strongest', strongest: true,
    text: 'She chases down the strongest pest near where you send her. A crowd gets past her, and only her Pounce reaches flyers.',
    call: { name: 'Pounce', text: 'She leaps on the strongest pest in the garden, wherever it is, for eight strikes\' harm.' },
    traits: { ...base, harm: 8, every: 1.1, range: 1.1, spirit: 48, holds: 1, stride: 4.2, roams: 2.4, callHarm: 8, callRest: 22, pierce: 1 },
    skills: [
      [
        { id: 'quickfeet', name: 'Quick feet', text: 'She strikes 35% more often.', times: { every: 0.74 } },
        { id: 'longhunt', name: 'Long hunt', text: 'She ranges a tile and a half further, and strikes 15% harder.', add: { roams: 1.5 }, times: { harm: 1.15 } },
      ],
      [
        { id: 'looseends', name: 'No loose ends', text: 'A pest she strikes with less than 40% of its strength left is stopped outright. Not bosses.', set: { ends: 0.4 } },
        { id: 'lightpaws', name: 'Light paws', text: 'A coin for every third pest she stops herself.', set: { coinEvery: 3 } },
      ],
      [
        { id: 'scent', name: 'Scent', text: 'Pests she strikes take 40% more harm from everything for 4 seconds.', set: { mark: 0.4, markFor: 4 } },
        { id: 'ambush', name: 'Ambush', text: 'Three times the harm to a pest nothing has hurt yet.', set: { fresh: 3 } },
      ],
      [
        { id: 'twice', name: 'Twice as quick', text: 'Pounce lands on the two strongest pests.', set: { callCount: 2 } },
        { id: 'restless', name: 'Restless', text: 'Pounce rests 45% less.', times: { callRest: 0.55 } },
      ],
      [
        { id: 'biggame', name: 'Big game', text: 'She strikes 30% harder, and twice as hard as that on giants and bosses.', set: { big: 2 }, times: { harm: 1.3 } },
        { id: 'whirl', name: 'Whirl', text: 'She strikes every pest close to the one she\'s after.', set: { splash: 1.1 } },
      ],
    ],
  },
  robin: {
    id: 'robin', name: 'Pip', animal: 'Robin', they: 'she', role: 'Lifts your defenders', wings: true,
    text: 'Defenders near her strike harder while she sings. She can perch anywhere, and holds nothing up.',
    call: { name: 'Dawn chorus', text: 'For 5 seconds, every defender in the garden strikes half as often again.' },
    traits: { ...base, harm: 3, every: 0.7, range: 2.4, spirit: 34, holds: 0, stride: 3.6, air: 2, auraRange: 2.2, auraHarm: 0.16, callFor: 5, callHarm: 0.5, callRest: 30 },
    skills: [
      [
        { id: 'carrying', name: 'Carrying voice', text: 'Her song carries a tile further.', add: { auraRange: 1 } },
        { id: 'quicksong', name: 'Quick song', text: 'Defenders who hear her also strike 20% more often.', add: { auraPace: 0.2 } },
      ],
      [
        { id: 'sharpeyes', name: 'Sharp eyes', text: 'She reaches a tile further, and strikes two pests at once.', add: { range: 1, targets: 1 } },
        { id: 'briarsong', name: 'Briar song', text: 'Brambles that hear her scratch 6 harder, and through armour.', set: { auraScratch: 6 } },
      ],
      [
        { id: 'fullvoice', name: 'Full voice', text: 'Defenders who hear her strike another 16% harder.', add: { auraHarm: 0.16 } },
        { id: 'mobbing', name: 'Mobbing', text: 'Whatever she strikes moves at 60% of its speed for 2 seconds.', set: { slow: 0.6, slowFor: 2 } },
      ],
      [
        { id: 'longchorus', name: 'Long chorus', text: 'Dawn chorus lasts 4 seconds longer.', add: { callFor: 4 } },
        { id: 'earlybird', name: 'Early bird', text: 'Dawn chorus rests half as long.', times: { callRest: 0.5 } },
      ],
      [
        { id: 'solo', name: 'Solo', text: 'Her own strikes land four times as hard.', times: { harm: 4 } },
        { id: 'harmony', name: 'Harmony', text: 'Defenders who hear her reach a tile further.', add: { auraReach: 1 } },
      ],
    ],
  },
  tortoise: {
    id: 'tortoise', name: 'Old Moss', animal: 'Tortoise', they: 'he', role: 'Strikes a whole patch',
    text: 'Slow to move and hard to tire. He strikes a whole patch of pests at once, flyers too, from far off.',
    call: { name: 'Old roots', text: 'Roots hold every pest near him still, flyers and all.' },
    traits: { ...base, harm: 4.5, every: 2, range: 2.6, spirit: 95, holds: 1, stride: 0.8, splash: 1.1, air: 1, pierce: 1, callRange: 3, callFor: 3, callRest: 32 },
    skills: [
      [
        { id: 'mossy', name: 'Moss underfoot', text: 'What he strikes moves at half its speed for 2 seconds.', set: { slow: 0.5, slowFor: 2 } },
        { id: 'farsight', name: 'Far sight', text: 'He reaches 1.2 tiles further.', add: { range: 1.2 } },
      ],
      [
        { id: 'warmstone', name: 'Sun-warmed shell', text: 'He strikes half as often again.', times: { every: 0.67 } },
        { id: 'rot', name: 'Creeping rot', text: 'What he strikes loses 4% of its strength each second for 4 seconds.', set: { venom: 0.04, venomFor: 4 } },
      ],
      [
        { id: 'oldshell', name: 'Old shell', text: 'He holds two more pests, and what he holds takes 40% more harm from everything.', add: { holds: 2, grip: 0.4 } },
        { id: 'tended', name: 'Tended beds', text: 'Defenders within 2.5 tiles of him reach 0.6 tiles further.', set: { auraRange: 2.5, auraReach: 0.6 } },
      ],
      [
        { id: 'deeproots', name: 'Deep roots', text: 'Old roots also land six strikes\' harm on every pest they hold.', set: { callHarm: 6 } },
        { id: 'spreading', name: 'Spreading roots', text: 'Old roots reach two tiles further, and rest a quarter less.', add: { callRange: 2 }, times: { callRest: 0.75 } },
      ],
      [
        { id: 'fairyring', name: 'Fairy ring', text: 'His strikes land 30% harder and spread 0.8 tiles wider.', add: { splash: 0.8 }, times: { harm: 1.3 } },
        { id: 'patience', name: 'Patience', text: 'Every third strike lands four times as hard.', set: { nth: 3, nthTimes: 4 } },
      ],
    ],
  },
};
export const keeperById = (id: string | undefined): Keeper | null => KEEPERS[id as KeeperId] ?? null;

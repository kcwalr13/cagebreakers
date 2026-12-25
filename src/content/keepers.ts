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
  /**
   * Harm and spirit multiply by these at each level: enough to keep up through the season, not to carry it. Pests grow far
   * faster, so it's the defenders and the maze that win the late waves, and a keeper is there to help them. Past the last
   * level with a skill, they grow by `late` instead.
   */
  harm: 1.25,
  toughness: 1.2,
  late: 1.05,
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
    id: 'badger', name: 'Bramwell', animal: 'Badger', they: 'he', role: 'Tank',
    text: 'Stands on the path and blocks several pests at a time, including moles. Brambles near him deal more damage.',
    call: { name: 'Roar', text: 'Stuns every pest within 2.4 tiles for 2.5s.' },
    traits: { ...base, harm: 2.8, every: 0.9, range: 2.1, targets: 3, spirit: 115, holds: 2, grip: 0.3, air: 1, auraRange: 2, auraScratch: 2, bossHold: 0.45, stride: 2.2, pierce: 1, digs: 1, callRange: 2.4, callFor: 2.5, callRest: 26 },
    skills: [
      [
        { id: 'broadback', name: 'Broad back', text: 'Blocks 2 more pests. Hits 2 more targets.', add: { holds: 2, targets: 2 } },
        { id: 'longclaws', name: 'Long claws', text: '+0.5 range. Hits every pest in range at once.', set: { targets: 99 }, add: { range: 0.5 } },
      ],
      [
        { id: 'thickhide', name: 'Thick hide', text: '+30% damage. +50% health.', times: { spirit: 1.5, harm: 1.3 } },
        { id: 'dugin', name: 'Dug in', text: '+60% damage after standing still for 2s.', set: { settled: 1.6 } },
      ],
      [
        { id: 'rally', name: 'Rally', text: 'Defenders within 2.5 tiles get +30% damage.', set: { auraRange: 2.5, auraHarm: 0.3 } },
        { id: 'oldgrudge', name: 'Old grudge', text: '2.5× damage to giants and bosses. Bosses next to him move 80% slower.', set: { big: 2.5, bossHold: 0.2 } },
      ],
      [
        { id: 'earthshaker', name: 'Thunder', text: 'Roar also deals 5× his damage.', set: { callHarm: 5 } },
        { id: 'heavytread', name: 'Big lungs', text: 'Roar gets +50% range and -33% cooldown.', times: { callRange: 1.5, callRest: 0.67 } },
      ],
      [
        { id: 'immovable', name: 'Immovable', text: '+40% damage. Once per wave, he heals to full instead of having to rest.', set: { wind: 1 }, times: { harm: 1.4 } },
        { id: 'grip', name: 'Grip', text: 'Pests he\'s blocking take another 45% more damage from all sources.', add: { grip: 0.45 } },
      ],
    ],
  },
  fox: {
    id: 'fox', name: 'Vesper', animal: 'Fox', they: 'she', role: 'Boss hunter', strongest: true,
    text: 'Chases down the strongest pest near where you send her. Her normal attacks can\'t hit air, but Pounce can.',
    call: { name: 'Pounce', text: 'Deals 8× her damage to the strongest pest on the map.' },
    traits: { ...base, harm: 4.3, every: 1.1, range: 1.1, spirit: 48, holds: 1, stride: 4.2, roams: 2.4, mark: 0.15, markFor: 3, callHarm: 8, callRest: 22, pierce: 1 },
    skills: [
      [
        { id: 'quickfeet', name: 'Quick feet', text: '+35% attack speed.', times: { every: 0.74 } },
        { id: 'longhunt', name: 'Long hunt', text: '+15% damage. +1.5 chase range.', add: { roams: 1.5 }, times: { harm: 1.15 } },
      ],
      [
        { id: 'looseends', name: 'No loose ends', text: 'Instantly defeats targets left below 40% health, except bosses.', set: { ends: 0.4 } },
        { id: 'lightpaws', name: 'Light paws', text: 'Earns 1 coin for every 3 pests she defeats.', set: { coinEvery: 3 } },
      ],
      [
        { id: 'scent', name: 'Scent', text: 'Weakens targets: they take 40% more damage from all sources for 4s.', set: { mark: 0.4, markFor: 4 } },
        { id: 'ambush', name: 'Ambush', text: '3× damage to pests at full health.', set: { fresh: 3 } },
      ],
      [
        { id: 'twice', name: 'Twice as quick', text: 'Pounce hits the two strongest pests.', set: { callCount: 2 } },
        { id: 'restless', name: 'Restless', text: 'Pounce gets -45% cooldown.', times: { callRest: 0.55 } },
      ],
      [
        { id: 'biggame', name: 'Big game', text: '+30% damage. 2× damage to giants and bosses.', set: { big: 2 }, times: { harm: 1.3 } },
        { id: 'whirl', name: 'Whirl', text: 'Splash: also hits pests within 1.1 tiles of her target.', set: { splash: 1.1 } },
      ],
    ],
  },
  robin: {
    id: 'robin', name: 'Pip', animal: 'Robin', they: 'she', role: 'Support', wings: true,
    text: 'Her song raises the damage of nearby defenders. She flies, so she can\'t block pests.',
    call: { name: 'Dawn chorus', text: 'All your defenders get +50% attack speed for 5s.' },
    traits: { ...base, harm: 1.8, every: 0.7, range: 2.4, spirit: 34, holds: 0, stride: 3.6, air: 2, auraRange: 2.2, auraHarm: 0.2, callFor: 5, callHarm: 0.5, callRest: 30 },
    skills: [
      [
        { id: 'carrying', name: 'Carrying voice', text: '+1 song range.', add: { auraRange: 1 } },
        { id: 'quicksong', name: 'Quick song', text: 'Her song also gives +20% attack speed.', add: { auraPace: 0.2 } },
      ],
      [
        { id: 'sharpeyes', name: 'Sharp eyes', text: '+1 range. Hits 1 more target.', add: { range: 1, targets: 1 } },
        { id: 'briarsong', name: 'Briar song', text: 'Her song also gives brambles +6 damage, and they ignore armor.', set: { auraScratch: 6 } },
      ],
      [
        { id: 'fullvoice', name: 'Full voice', text: 'Her song gives another +20% damage.', add: { auraHarm: 0.2 } },
        { id: 'mobbing', name: 'Mobbing', text: 'Slows targets by 40% for 2s.', set: { slow: 0.6, slowFor: 2 } },
      ],
      [
        { id: 'longchorus', name: 'Long chorus', text: 'Dawn chorus lasts 4s longer.', add: { callFor: 4 } },
        { id: 'earlybird', name: 'Early bird', text: 'Dawn chorus gets -50% cooldown.', times: { callRest: 0.5 } },
      ],
      [
        { id: 'solo', name: 'Solo', text: '+300% damage on her own attacks.', times: { harm: 4 } },
        { id: 'harmony', name: 'Harmony', text: 'Her song also gives +1 range.', add: { auraReach: 1 } },
      ],
    ],
  },
  tortoise: {
    id: 'tortoise', name: 'Old Moss', animal: 'Tortoise', they: 'he', role: 'Splash damage',
    text: 'Slow, but his long-range attacks hit a whole group of pests at once. He can also block a pest.',
    call: { name: 'Old roots', text: 'Stuns every pest within 3 tiles for 3s.' },
    traits: { ...base, harm: 2.7, every: 2, range: 2.6, spirit: 95, holds: 1, stride: 0.8, splash: 1.1, slow: 0.8, slowFor: 1.5, air: 1, pierce: 1, callRange: 3, callFor: 3, callRest: 32 },
    skills: [
      [
        { id: 'mossy', name: 'Moss underfoot', text: 'Slows targets by 50% for 2s.', set: { slow: 0.5, slowFor: 2 } },
        { id: 'farsight', name: 'Far sight', text: '+1.2 range.', add: { range: 1.2 } },
      ],
      [
        { id: 'warmstone', name: 'Sun-warmed shell', text: '+50% attack speed.', times: { every: 2 / 3 } },
        { id: 'rot', name: 'Creeping rot', text: 'Poisons targets: 4% of max health per second for 4s.', set: { venom: 0.04, venomFor: 4 } },
      ],
      [
        { id: 'oldshell', name: 'Old shell', text: 'Blocks 2 more pests. Pests he\'s blocking take 40% more damage from all sources.', add: { holds: 2, grip: 0.4 } },
        { id: 'tended', name: 'Tended beds', text: 'Defenders within 2.5 tiles get +0.6 range.', set: { auraRange: 2.5, auraReach: 0.6 } },
      ],
      [
        { id: 'deeproots', name: 'Deep roots', text: 'Old roots also deals 6× his damage.', set: { callHarm: 6 } },
        { id: 'spreading', name: 'Spreading roots', text: 'Old roots gets +2 range and -25% cooldown.', add: { callRange: 2 }, times: { callRest: 0.75 } },
      ],
      [
        { id: 'fairyring', name: 'Fairy ring', text: '+30% damage. +0.8 splash radius.', add: { splash: 0.8 }, times: { harm: 1.3 } },
        { id: 'patience', name: 'Patience', text: 'Every 3rd attack deals 4× damage.', set: { nth: 3, nthTimes: 4 } },
      ],
    ],
  },
};
export const keeperById = (id: string | undefined): Keeper | null => KEEPERS[id as KeeperId] ?? null;

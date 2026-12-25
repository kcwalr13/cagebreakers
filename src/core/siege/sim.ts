/**
 * A wave of Garden Siege, simulated in fixed ticks. The same garden, wave and moves always play out
 * the same way: there is no randomness in a wave at all. The app steps it to show it, passing in what
 * the player does as it goes; bots and tests run it to the end at once.
 */
import {
  AIMS, type Aim, DEFENDERS, type DefenderId, GIFT, type GiftId, PESTS, POWERS, POWER_IDS, type PestId, type PowerId, SEASON_WAVES, SIEGE, type SkillId, skillById,
} from '../../content/siege';
import { KEEPER, KEEPERS, type KeeperId, type Traits } from '../../content/keepers';
import { type Field, type Pt, type Route, airRoute, cellNear, cellOn, fieldOf, groundRoute, headingAt, hopOf, leapAt, lineFrom, pointAt, underAt, walksOf } from './field';
import { type KeeperNow, levelOf, traitsOf } from './keeper';
import { type Garden, type Standing, type Stats, cellsOf, liftersOf, statsOf } from './stats';
import { type Coming, grownBy, strengthAt, waveQueue } from './waves';

export interface Mob {
  id: number;
  kind: PestId;
  hp: number;
  max: number;
  /** The wave it belongs to, and that wave's strength. */
  wave: number;
  scale: number;
  giant: boolean;
  /** The gap it came in by. */
  entry: number;
  /** Its own way, when it isn't its kind's way from its gap (a moth out of a caterpillar). */
  route: Route | null;
  /** How far along its route it has come. */
  d: number;
  /** Slowed until this tick, to `slow` of its speed. */
  slowUntil: number;
  slow: number;
  /** Can't be pushed again until this tick. */
  pushRest: number;
  /** Sits on the ground until this tick, having just come out of another pest: it can't fly yet, and anything can strike it. */
  lands: number;
  /** Stands still until this tick. */
  stunned: number;
  /** Can't be stunned again until this tick; times it's been pushed back. */
  stunRest: number;
  pushes: number;
  /** Loses this share of its strength each second until this tick, and the defender it's down to. */
  venom: number;
  venomUntil: number;
  /** The most the venom can take each second. */
  venomMost: number;
  venomBy: { dealt: number; stopped: number } | null;
  /** Takes this much more harm until this tick. */
  mark: number;
  markUntil: number;
  /** Held up by the keeper this tick. */
  held: boolean;
  /** The tick it came in, last stung, last sent out a brood, and was last hurt. */
  born: number;
  stung: number;
  brooded: number;
  broods: number;
  hurt: number;
}

export interface Tower {
  id: number;
  kind: DefenderId;
  level: number;
  cell: number;
  at: Pt;
  aim: Aim;
  stats: Stats;
  /** The tick it can strike again, and the tick it wakes if a wasp stung it. */
  ready: number;
  wakes: number;
  /** The pest it struck last, how many times in a row, and its strikes this wave. */
  prey: number;
  streak: number;
  strikes: number;
  /** Harm done and pests stopped this wave. */
  dealt: number;
  stopped: number;
}

/** A cloud or ring on the ground: harm each second to what walks through it, and slower steps. */
export interface Patch { at: Pt; radius: number; from: number; until: number; harm: number; slow: number; by: Tower }

/** The keeper in a wave. */
export interface Hero {
  kind: KeeperId;
  level: number;
  learned: number;
  skills: readonly string[];
  t: Traits;
  at: Pt;
  /** Where they were sent, and which way they face. */
  post: Pt;
  face: number;
  spirit: number;
  /** The tick they can strike again, stopped moving, and last took a blow. */
  ready: number;
  still: number;
  blow: number;
  /** Resting until this tick, when it's ahead. */
  back: number;
  /** Times left this wave to get straight back up. */
  winds: number;
  /** The tick their call is ready, and the tick a dawn chorus ends. */
  call: number;
  chorus: number;
  strikes: number;
  /** The pest they're after, when they roam. */
  prey: number;
  dealt: number;
  stopped: number;
}

/** What happened in a tick, for drawing and sound. */
export type SiegeEvent =
  | { t: 'strike'; tower: number; to: Pt[] }
  | { t: 'stopped'; at: Pt; kind: PestId; coins: number; giant: boolean }
  | { t: 'eaten'; at: Pt; n: number; kind: PestId }
  | { t: 'duck'; at: Pt }
  | { t: 'sting'; tower: number; from: Pt }
  | { t: 'cast'; power: PowerId; at: Pt }
  | { t: 'came'; kind: PestId; giant: boolean; at: Pt }
  | { t: 'rage'; at: Pt }
  | { t: 'called'; wave: number; coins: number }
  | { t: 'swing'; from: Pt; to: Pt[] }
  | { t: 'keeper'; at: Pt; to: Pt[] }
  | { t: 'tired'; at: Pt }
  | { t: 'back'; at: Pt }
  | { t: 'level'; at: Pt; level: number }
  | { t: 'found'; at: Pt; coins: number };

/** Something the player does during a wave: a power used on a spot, the next wave called early, the keeper sent somewhere, or the keeper's own call. */
export type Move = { do: 'cast'; power: PowerId; at: Pt } | { do: 'call' } | { do: 'go'; at: Pt } | { do: 'keeper' };
/** A move and the tick it was made at. */
export type WaveMove = Move & { tick: number };

/** How one wave went. */
export interface Tally { wave: number; eaten: number; stopped: number; leaked: number; earned: number; ducked: boolean; got: Partial<Record<PestId, number>> }

export interface WaveSim {
  field: Field;
  /** Tiles with something planted: what flies over or digs under them does it slowly. */
  planted: ReadonlySet<number>;
  seed: string;
  skill: SkillId;
  gifts: readonly GiftId[];
  /** The first wave in it, and each wave called since, in order. */
  waves: Tally[];
  /** The last wave that may be called into it: gifts and the season's end stop the calling. */
  until: number;
  tick: number;
  mobs: Mob[];
  towers: Tower[];
  patches: Patch[];
  hero: Hero | null;
  /** Pests still to come in, in order, with the ticks each arrives. */
  queue: Coming[];
  next: number;
  /** Routes from each gap for each way of moving. */
  ground: Route[];
  air: Route[];
  hops: Route[];
  nextId: number;
  /** Seedlings eaten, pests stopped, pests that got through and coins earned, over every wave in it. */
  eaten: number;
  stopped: number;
  leaked: number;
  earned: number;
  /** The tick each power is ready again. */
  power: Record<PowerId, number>;
  moves: WaveMove[];
  events: SiegeEvent[];
  done: boolean;
}

/** Seedlings a pest eats if it reaches the bed: its own bite, and what its next layers would eat. */
export function biteOf(kind: PestId, giant = false): number {
  const p = PESTS[kind];
  return (p.bite ?? 1) + (giant ? SIEGE.giant.bite : 0) + (p.child ? p.child.count * biteOf(p.child.kind) : 0);
}

/** Pests in a wave, counting every layer: what has to be stopped. */
export function layersOf(kind: PestId): number {
  const p = PESTS[kind];
  return 1 + (p.child ? p.child.count * layersOf(p.child.kind) : 0);
}

/** The season's garden as a wave needs it. */
export interface Siege extends Garden { seed: string; skill: SkillId; wave: number; endless: boolean; keeper: KeeperNow | null }

export const giftAfter = (wave: number) => wave >= SIEGE.giftFirst && (wave - SIEGE.giftFirst) % SIEGE.giftEvery === 0;

/** The last wave that can be called on top of `wave`: calling stops at a gift, and at the season's end. */
function untilOf(wave: number, endless: boolean): number {
  let w = wave;
  while (!giftAfter(w) && (endless || w < SEASON_WAVES) && w - wave < SIEGE.together - 1) w++;
  return w;
}

const tally = (wave: number): Tally => ({ wave, eaten: 0, stopped: 0, leaked: 0, earned: 0, ducked: false, got: {} });

export function newWaveSim(s: Siege & { placed: readonly (Standing & { aim?: Aim })[] }): WaveSim {
  const f = fieldOf(s.map);
  const blocked = new Set(s.placed.map((p) => p.cell));
  const walks = walksOf(f, blocked)!;
  const ground = walks.map((walk) => groundRoute(f, walk));
  const byCell = cellsOf(s), lifters = liftersOf(s);
  return {
    field: f, planted: blocked, seed: s.seed, skill: s.skill, gifts: s.gifts, waves: [tally(s.wave)], until: untilOf(s.wave, s.endless), tick: 0, mobs: [],
    // Beehives never strike: they're no towers in a wave.
    towers: s.placed.filter((p) => p.kind !== 'hive').map((p) => ({
      id: p.id, kind: p.kind, level: p.level, cell: p.cell, at: f.mids[p.cell]!, aim: p.aim ?? DEFENDERS[p.kind].aim ?? 'first', stats: statsOf(s, p, byCell, lifters),
      ready: 0, wakes: 0, prey: 0, streak: 0, strikes: 0, dealt: 0, stopped: 0,
    })),
    patches: [],
    hero: heroOf(s, f), queue: waveQueue(s, s.wave), next: 0, ground, air: f.entries.map((_, e) => airRoute(f, e)),
    hops: f.entries.map((_, e) => { const hop = hopOf(f, blocked, e, SIEGE.leaps); return hop ? groundRoute(f, hop) : ground[e]!; }),
    nextId: 1, eaten: 0, stopped: 0, leaked: 0, earned: 0, power: { acorns: 0, rain: 0 }, moves: [], events: [], done: false,
  };
}

/** The keeper as a wave begins: rested, and where they were left. */
function heroOf(s: Pick<Siege, 'keeper' | 'gifts'>, f: Field): Hero | null {
  const k = s.keeper;
  if (!k) return null;
  const level = levelOf(k.learned), t = traitsOf(k.kind, level, k.skills, s.gifts), at = f.mids[k.post]!;
  return {
    kind: k.kind, level, learned: k.learned, skills: k.skills, t, at, post: at, face: -Math.PI / 2, spirit: t.spirit, ready: 0, still: 0, blow: -999, back: 0, winds: t.wind,
    call: 0, chorus: 0, strikes: 0, prey: 0, dealt: 0, stopped: 0,
  };
}

const secs = (n: number) => Math.round(n / SIEGE.tick);

export const routeFor = (w: WaveSim, m: Mob): Route => {
  if (m.route) return m.route;
  const how = PESTS[m.kind].moves;
  return (how === 'walks' ? w.ground : how === 'hops' ? w.hops : w.air)[m.entry]!;
};
export const mobAt = (w: WaveSim, m: Mob): Pt => pointAt(routeFor(w, m), m.d);
export const mobHeading = (w: WaveSim, m: Mob): number => headingAt(routeFor(w, m), m.d);
export const mobLeap = (w: WaveSim, m: Mob): number => leapAt(routeFor(w, m), m.d);
/** Whether a pest is underground, in a rabbit hole or its own tunnel: out of every defender's reach. */
export function isUnder(w: WaveSim, m: Mob): boolean {
  const how = PESTS[m.kind].moves;
  if (how === 'digs') return m.d > 0.6 && (m.d - 0.6) % (SIEGE.dig.under + SIEGE.dig.up) < SIEGE.dig.under;
  return (how === 'walks' || how === 'hops') && underAt(routeFor(w, m), m.d);
}
/** Whether a pest is in the air now: flying kinds, once they've taken off. */
export const isAloft = (w: WaveSim, m: Mob): boolean => PESTS[m.kind].moves === 'flies' && m.lands <= w.tick;
/** The tile a point is on. */
const cellUnder = (f: Field, p: Pt): number => {
  if (f.shape === 'hex') return cellNear(f, p) ?? -1;
  const k = Math.floor(p.x), r = Math.floor(p.y);
  return k >= 0 && k < f.w && r >= 0 && r < f.h ? f.cellAt(r, k) : -1;
};
/** Whether something planted is slowing a pest down as it goes over or under it. */
export const isCrossing = (w: WaveSim, m: Mob, at: Pt = mobAt(w, m)): boolean => {
  const how = PESTS[m.kind].moves;
  return (how === 'flies' || how === 'digs') && w.planted.has(cellUnder(w.field, at));
};
/** Tiles left to the bed. */
const left = (w: WaveSim, m: Mob) => routeFor(w, m).len - m.d;

export const isShielded = (w: WaveSim, m: Mob, pos: ReadonlyMap<Mob, Pt>): number => {
  let armour = 0;
  const at = pos.get(m);
  if (!at) return 0;
  for (const [o, p] of pos) {
    const s = o === m ? undefined : PESTS[o.kind].shields;
    if (s && o.hp > 0 && s.armour > armour && Math.hypot(p.x - at.x, p.y - at.y) <= s.range) armour = s.armour;
  }
  return armour;
};

function spawn(w: WaveSim, kind: PestId, o: { wave: number; scale: number; entry: number; d: number; route?: Route | null; giant?: boolean; lands?: number }): Mob {
  const hp = Math.max(1, Math.round(PESTS[kind].hp * grownBy(kind, o.scale) * (o.giant ? SIEGE.giant.hp : 1) * 10) / 10);
  const m: Mob = {
    id: w.nextId++, kind, hp, max: hp, wave: o.wave, scale: o.scale, giant: !!o.giant, entry: o.entry, route: o.route ?? null, d: o.d,
    slowUntil: 0, slow: 1, pushRest: 0, pushes: 0, lands: o.lands ?? 0, stunned: 0, stunRest: 0, venom: 0, venomUntil: 0, venomBy: null, venomMost: 0, mark: 0, markUntil: 0, held: false, born: w.tick, stung: w.tick, brooded: w.tick, broods: 0, hurt: -99,
  };
  w.mobs.push(m);
  return m;
}

const tallyOf = (w: WaveSim, wave: number) => w.waves.find((t) => t.wave === wave)!;
const slowTo = (w: WaveSim, m: Mob, slow: number, seconds: number) => {
  m.slow = Math.min(m.slowUntil > w.tick ? m.slow : 1, slow);
  m.slowUntil = Math.max(m.slowUntil, w.tick + secs(seconds));
};

/** Stops a pest where it is. A longer stun can take over from one that's holding, but once it lets go there's a rest before the next. */
const stun = (w: WaveSim, m: Mob, seconds: number) => {
  if (m.stunned <= w.tick && m.stunRest > w.tick) return;
  m.stunned = Math.max(m.stunned, w.tick + secs(seconds * (PESTS[m.kind].boss ? SIEGE.stunBoss : 1)));
  m.stunRest = m.stunned + secs(SIEGE.stunRest);
};
/** Leaves a pest open to more harm. While one mark lasts, a weaker one can't replace it. */
function markTo(w: WaveSim, m: Mob, more: number, seconds: number) {
  if (m.markUntil > w.tick && m.mark > more) return;
  m.mark = more; m.markUntil = Math.max(m.markUntil, w.tick + secs(seconds));
}
function poison(w: WaveSim, m: Mob, share: number, seconds: number, by: { dealt: number; stopped: number }, most: number) {
  if (w.tick >= m.venomUntil || share >= m.venom) { m.venom = share; m.venomBy = by; m.venomMost = most; }
  m.venomUntil = Math.max(m.venomUntil, w.tick + secs(seconds));
}

/** Takes `raw` harm off a pest, less its armour. Returns what it took. */
function hurt(w: WaveSim, m: Mob, harm: number, pierce: boolean, shield: number): number {
  const raw = harm * (1 + (m.markUntil > w.tick ? m.mark : 0) + (m.held ? w.hero?.t.grip ?? 0 : 0));
  const took = Math.min(m.hp, Math.max(0, raw - (pierce ? 0 : PESTS[m.kind].armour + shield)));
  if (took <= 0) return 0;
  m.hp -= took;
  m.hurt = w.tick;
  if (m.hp > 0 && w.gifts.includes('nightshade') && !PESTS[m.kind].boss && m.hp <= m.max * GIFT.nightshade) m.hp = 0;
  return took;
}

/** Whether the next wave can be called in on top of this one: everything of it has come in, and the garden isn't clear yet. */
export const canCall = (w: WaveSim): boolean => !w.done && w.next >= w.queue.length && w.mobs.length > 0 && w.waves[w.waves.length - 1]!.wave < w.until;
/** Coins for calling the next wave now. */
export const callCoins = (w: WaveSim): number => SIEGE.early + Math.floor(w.waves[w.waves.length - 1]!.wave / SIEGE.earlyPer);
export const powerReady = (w: WaveSim, p: PowerId): boolean => !w.done && w.tick >= w.power[p];
/** How much of a power's rest is behind it: 0 just used, 1 ready. */
export const powerCharge = (w: WaveSim, p: PowerId): number => Math.min(1, 1 - (w.power[p] - w.tick) / (secs(POWERS[p].rest) * (w.gifts.includes('oak') ? GIFT.oak : 1)));

/** Whether the keeper is up and about, and whether their call is ready. */
export const isUp = (w: WaveSim, h: Hero | null = w.hero): h is Hero => !!h && h.back <= w.tick;
export const callReady = (w: WaveSim): boolean => !w.done && isUp(w) && w.tick >= w.hero!.call;
export const callCharge = (w: WaveSim): number => (w.hero ? Math.min(1, 1 - (w.hero.call - w.tick) / secs(w.hero.t.callRest)) : 0);

/** One strike of the keeper's on one pest. */
function heroHit(w: WaveSim, h: Hero, m: Mob, times: number, shield: number) {
  const t = h.t, pest = PESTS[m.kind], big = m.giant || !!pest.boss, before = m.hp;
  const took = hurt(w, m, t.harm * times * (big ? t.big : 1) * (m.hp >= m.max ? t.fresh : 1) * (t.air === 2 && isAloft(w, m) ? 2 : 1), t.pierce > 0, shield);
  h.dealt += took;
  if (t.ends && m.hp > 0 && !pest.boss && m.hp < m.max * t.ends) m.hp = 0;
  if (t.slow < 1) slowTo(w, m, t.slow, t.slowFor);
  if (t.mark) markTo(w, m, t.mark, t.markFor);
  if (t.venom) poison(w, m, t.venom, t.venomFor, h, t.harm * SIEGE.venomMost);
  if (before > 0 && m.hp <= 0) heroStopped(w, h, m);
}
function heroStopped(w: WaveSim, h: Hero, m: Mob) {
  h.stopped++;
  if (h.t.coinEvery && h.stopped % h.t.coinEvery === 0) { w.earned++; tallyOf(w, m.wave).earned++; w.events.push({ t: 'found', at: mobAt(w, m), coins: 1 }); }
}

/** The keeper's own call. */
function heroCall(w: WaveSim, h: Hero) {
  const t = h.t, up = w.mobs.filter((m) => m.hp > 0 && !isUnder(w, m)), pos = new Map(up.map((m) => [m, mobAt(w, m)]));
  h.call = w.tick + secs(t.callRest);
  const to: Pt[] = [];
  if (h.kind === 'fox') {
    const prey = [...up].sort((a, b) => b.hp - a.hp || left(w, a) - left(w, b) || a.id - b.id).slice(0, t.callCount);
    for (const m of prey) { to.push(pos.get(m)!); heroHit(w, h, m, t.callHarm, isShielded(w, m, pos)); }
    if (prey[0]) { h.at = pos.get(prey[0])!; h.still = w.tick; h.prey = prey[0].id; }
  } else if (h.kind === 'robin') {
    h.chorus = w.tick + secs(t.callFor);
  } else {
    for (const m of up) {
      const p = pos.get(m)!;
      if (Math.hypot(p.x - h.at.x, p.y - h.at.y) > t.callRange) continue;
      to.push(p);
      stun(w, m, t.callFor);
      if (t.callHarm) heroHit(w, h, m, t.callHarm, isShielded(w, m, pos));
    }
  }
  w.events.push({ t: 'keeper', at: h.at, to });
}

/** The keeper learns from what's stopped, most of all near them; a new level fills their spirit. */
function learn(w: WaveSim, h: Hero, m: Mob, at: Pt) {
  if (!isUp(w, h)) return;
  const p = PESTS[m.kind], far = Math.hypot(at.x - h.at.x, at.y - h.at.y) > KEEPER.learnRange;
  h.learned += (far ? KEEPER.learnFar : 1) * (p.threat - (p.child ? p.child.count * PESTS[p.child.kind].threat : 0)) * (m.giant ? SIEGE.giant.hp : 1) * (w.gifts.includes('tales') ? GIFT.tales : 1);
  const level = levelOf(h.learned);
  if (level === h.level) return;
  h.level = level;
  h.t = traitsOf(h.kind, level, h.skills, w.gifts);
  h.spirit = h.t.spirit;
  w.events.push({ t: 'level', at: h.at, level });
}

/** The keeper's tick: resting, walking, holding pests up, taking their blows, and striking. */
function stepHero(w: WaveSim, h: Hero, pos: ReadonlyMap<Mob, Pt>, shieldOf: (m: Mob) => number) {
  const t = h.t, me = KEEPERS[h.kind];
  if (h.back > w.tick) return;
  if (h.back && h.back === w.tick) { h.back = 0; h.at = h.post; h.still = w.tick; h.spirit = t.spirit * KEEPER.back; w.events.push({ t: 'back', at: h.at }); }
  const far = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  // A badger hears moles in their tunnels.
  if (t.digs && w.mobs.some((m) => PESTS[m.kind].moves === 'digs')) pos = new Map([...pos, ...w.mobs.filter((m) => m.hp > 0 && !pos.has(m) && PESTS[m.kind].moves === 'digs').map((m) => [m, mobAt(w, m)] as const)]);

  // Where to: the pest they're after, or where they were sent.
  let goal = h.post, near = 0;
  if (t.roams) {
    const fits = (m: Mob) => m.hp > 0 && (t.air > 0 || !isAloft(w, m)) && far(pos.get(m)!, h.post) <= t.roams;
    let prey: Mob | null = null;
    for (const m of pos.keys()) if (m.id === h.prey && fits(m)) prey = m;
    if (!prey) for (const m of pos.keys()) if (fits(m) && (!prey || m.hp > prey.hp)) prey = m;
    h.prey = prey?.id ?? 0;
    if (prey) { goal = pos.get(prey)!; near = t.range * 0.6; }
  }
  const way = far(h.at, goal), step = t.stride * SIEGE.tick;
  if (way > near + 0.02) {
    const go = Math.min(step, way - near);
    h.face = Math.atan2(goal.y - h.at.y, goal.x - h.at.x);
    h.at = { x: h.at.x + ((goal.x - h.at.x) / way) * go, y: h.at.y + ((goal.y - h.at.y) / way) * go };
    if (way - go > near + 0.02) h.still = w.tick + 1;
  }
  const here = h.still <= w.tick;

  // Who they hold up: the pests held already, then whoever's nearest the bed.
  const against: Mob[] = [];
  let room = t.holds;
  if (!me.wings) {
    for (const [m, p] of pos) { const how = PESTS[m.kind].moves; if (m.hp > 0 && how !== 'flies' && (how !== 'digs' || t.digs > 0) && far(p, h.at) <= KEEPER.touch) against.push(m); }
    if (here) {
      for (const m of [...against].sort((a, b) => Number(b.held) - Number(a.held) || left(w, a) - left(w, b) || a.id - b.id)) {
        const takes = m.giant ? 2 : 1;
        m.held = !PESTS[m.kind].boss && room >= takes;
        if (m.held) room -= takes;
      }
    }
  } else for (const [m, p] of pos) if (m.hp > 0 && PESTS[m.kind].moves === 'flies' && far(p, h.at) <= KEEPER.touch) against.push(m);

  // What it costs them.
  let blow = 0;
  for (const m of against) {
    blow += KEEPER.grit * Math.sqrt(PESTS[m.kind].threat) * (m.giant ? 2 : 1) * (1 + KEEPER.gritPer * (m.wave - 1)) * skillById(w.skill).strength * (m.held || PESTS[m.kind].boss ? 1 : KEEPER.passing) * (m.stunned > w.tick ? 0 : 1);
  }
  if (blow) { h.spirit -= blow * SIEGE.tick; h.blow = w.tick; }
  else if (w.tick - h.blow > secs(KEEPER.mendAfter)) h.spirit = Math.min(t.spirit, h.spirit + t.spirit * t.mend * SIEGE.tick);
  if (h.spirit <= 0) {
    if (h.winds > 0) { h.winds--; h.spirit = t.spirit; w.events.push({ t: 'back', at: h.at }); }
    else {
      h.back = w.tick + secs(KEEPER.rest);
      for (const m of against) m.held = false;
      w.events.push({ t: 'tired', at: h.at });
      return;
    }
  }

  if (h.ready > w.tick) return;
  const inReach: Mob[] = [];
  for (const [m, p] of pos) if (m.hp > 0 && (t.air > 0 || !isAloft(w, m)) && far(p, h.at) <= t.range) inReach.push(m);
  if (!inReach.length) return;
  inReach.sort(me.strongest ? (a, b) => Number(b.id === h.prey) - Number(a.id === h.prey) || b.hp - a.hp || a.id - b.id : (a, b) => left(w, a) - left(w, b) || a.id - b.id);
  h.strikes++;
  const times = (t.settled > 1 && w.tick - h.still >= secs(KEEPER.settle) ? t.settled : 1) * (t.nth && h.strikes % t.nth === 0 ? t.nthTimes : 1);
  const struck = inReach.slice(0, t.targets), hit = new Set<Mob>(struck);
  if (t.splash) for (const m of struck) for (const [o, p] of pos) if (o.hp > 0 && (t.air > 0 || !isAloft(w, o)) && far(p, pos.get(m)!) <= t.splash) hit.add(o);
  const to = struck.map((m) => pos.get(m)!);
  h.face = Math.atan2(to[0]!.y - h.at.y, to[0]!.x - h.at.x);
  h.ready = w.tick + Math.max(1, secs(t.every));
  w.events.push({ t: 'swing', from: h.at, to });
  for (const m of hit) heroHit(w, h, m, times, shieldOf(m));
}

/** Something the player does mid-wave. Returns whether it could be done. */
export function moveNow(w: WaveSim, move: Move): boolean {
  if (move.do === 'go') {
    const h = w.hero, cell = cellNear(w.field, move.at);
    if (!h || w.done || cell === null || !canStand(w.field, cell)) return false;
    h.post = w.field.mids[cell]!;
    w.moves.push({ tick: w.tick, do: 'go', at: h.post });
    return true;
  }
  if (move.do === 'keeper') {
    if (!callReady(w)) return false;
    w.moves.push({ tick: w.tick, do: 'keeper' });
    heroCall(w, w.hero!);
    return true;
  }
  if (move.do === 'call') {
    if (!canCall(w)) return false;
    const last = w.waves[w.waves.length - 1]!, coins = callCoins(w), wave = last.wave + 1;
    last.earned += coins; w.earned += coins;
    w.waves.push(tally(wave));
    w.queue.push(...waveQueue(w, wave).map((q) => ({ ...q, tick: q.tick + w.tick })));
    w.moves.push({ tick: w.tick, do: 'call' });
    w.events.push({ t: 'called', wave, coins });
    return true;
  }
  if (!POWER_IDS.includes(move.power) || !powerReady(w, move.power)) return false;
  const pw = POWERS[move.power];
  w.power[move.power] = w.tick + Math.round(secs(pw.rest) * (w.gifts.includes('oak') ? GIFT.oak : 1));
  w.moves.push({ tick: w.tick, do: 'cast', power: move.power, at: move.at });
  w.events.push({ t: 'cast', power: move.power, at: move.at });
  for (const m of w.mobs) {
    if (isUnder(w, m)) continue;
    const p = mobAt(w, m);
    if (Math.hypot(p.x - move.at.x, p.y - move.at.y) > pw.radius) continue;
    if (pw.harm) hurt(w, m, pw.harm * grownBy(m.kind, m.scale), true, 0);
    if (pw.slow) slowTo(w, m, pw.slow, pw.slowFor!);
  }
  return true;
}

/** Where a keeper can stand: anywhere but on rock or in a pond. They slip through their own hedges. */
export const canStand = (f: Field, cell: number): boolean => cell >= 0 && cell < f.cells && f.terrain[cell] !== 'rock' && f.terrain[cell] !== 'pond';

/** One tick: pests arrive (taking turns at the gaps), defenders strike, the stopped leave their next layers, and the rest move on. */
export function stepWave(w: WaveSim) {
  if (w.done) return;
  w.events = [];
  const skill = skillById(w.skill);
  while (w.next < w.queue.length && w.queue[w.next]!.tick <= w.tick) {
    const c = w.queue[w.next]!, entry = w.next % w.field.entries.length;
    w.next++;
    const scale = strengthAt(w.skill, c.wave) * w.field.map.strength * (w.gifts.includes('firstlight') ? GIFT.firstlight : 1);
    const m = spawn(w, c.kind, { wave: c.wave, scale, entry, d: 0, giant: c.giant });
    w.events.push({ t: 'came', kind: c.kind, giant: c.giant, at: mobAt(w, m) });
  }

  // Where each pest is, leaving out those underground, and what shields each.
  const pos = new Map<Mob, Pt>();
  let shields = false;
  for (const m of w.mobs) if (!isUnder(w, m)) { pos.set(m, mobAt(w, m)); if (PESTS[m.kind].shields) shields = true; }
  const shieldOf = (m: Mob) => (shields ? isShielded(w, m, pos) : 0);
  for (const m of w.mobs) if (m.held && (!isUp(w) || Math.hypot(mobAt(w, m).x - w.hero!.at.x, mobAt(w, m).y - w.hero!.at.y) > KEEPER.touch || w.hero!.still > w.tick)) m.held = false;
  if (w.hero) stepHero(w, w.hero, pos, shieldOf);
  const h = w.hero, lead = isUp(w, h) && h.t.auraRange > 0 ? h : null, chorus = h && h.chorus > w.tick ? 1 + h.t.callHarm : 1;

  for (const t of w.towers) {
    if (t.ready > w.tick || t.wakes > w.tick) continue;
    const st = t.stats, bramble = t.kind === 'bramble';
    // What the keeper does for those near them.
    const by = lead && Math.hypot(t.at.x - lead.at.x, t.at.y - lead.at.y) <= lead.t.auraRange ? lead.t : null;
    const harm = by ? (bramble ? st.harm + by.auraScratch : st.harm * (1 + by.auraHarm)) : st.harm, pierce = st.pierce || (bramble && !!by?.auraScratch);
    const range = st.range + (by && !bramble ? by.auraReach : 0), pace = bramble ? 1 : (1 + (by?.auraPace ?? 0)) * chorus;
    const inReach: Mob[] = [];
    for (const [m, p] of pos) if (m.hp > 0 && (st.air !== 'no' || !isAloft(w, m)) && Math.hypot(p.x - t.at.x, p.y - t.at.y) <= range) inReach.push(m);
    if (!inReach.length) continue;
    if (st.targets < inReach.length) {
      inReach.sort(t.aim === 'strong' ? (a, b) => b.hp - a.hp || left(w, a) - left(w, b) || a.id - b.id
        : t.aim === 'last' ? (a, b) => left(w, b) - left(w, a) || a.id - b.id
          : (a, b) => left(w, a) - left(w, b) || a.id - b.id);
    }
    const targets = inReach.slice(0, st.targets);
    const hit = new Set<Mob>();
    // Harder for every other pest in reach, on every so many strikes, and for each strike in a row on the same one.
    t.strikes++;
    if (st.ramp) { if (targets[0]!.id === t.prey) t.streak++; else { t.prey = targets[0]!.id; t.streak = 0; } }
    const all = harm * (1 + st.crowd * Math.min(10, inReach.length - 1)) * (st.nth && t.strikes % st.nth === 0 ? st.nthTimes : 1) * (1 + Math.min(st.rampMost, st.ramp * t.streak));
    let stops = 0;
    const strike = (m: Mob, keeps = 1) => {
      const pest = PESTS[m.kind], fl = isAloft(w, m);
      if (hit.has(m) || (fl && st.air === 'no')) return;
      hit.add(m);
      const before = m.hp;
      const times = (fl && st.air === 'double' ? 2 : 1) * (m.hp >= m.max ? st.fresh : 1) * (m.giant || pest.boss ? st.big : 1) * (m.hp <= m.max / 2 ? st.low : 1)
        * (st.pins > 1 && (m.held || m.stunned > w.tick || m.slowUntil > w.tick) ? st.pins : 1);
      const took = hurt(w, m, all * keeps * times, pierce, shieldOf(m));
      t.dealt += took;
      if (st.ends && m.hp > 0 && !pest.boss && m.hp < m.max * st.ends) { t.dealt += m.hp; m.hp = 0; }
      if (before > 0 && m.hp <= 0) {
        t.stopped++; stops++;
        if (st.coinEvery && t.stopped % st.coinEvery === 0) { w.earned++; tallyOf(w, m.wave).earned++; w.events.push({ t: 'found', at: pos.get(m)!, coins: 1 }); }
      }
      if (st.mark) markTo(w, m, st.mark, st.markFor);
      if (st.slow < 1) slowTo(w, m, st.slow, st.slowFor);
      if (st.stun && m.hp > 0) stun(w, m, st.stun);
      if (st.venom && m.hp > 0) poison(w, m, st.venom, st.venomFor, t, harm * SIEGE.venomMost);
      if (st.push && m.hp > 0 && m.pushRest <= w.tick) {
        m.d = Math.max(0, m.d - st.push * (PESTS[m.kind].boss || m.giant ? SIEGE.pushBoss : 1) * SIEGE.pushWears ** m.pushes++);
        m.pushRest = w.tick + secs(SIEGE.pushRest);
      }
    };
    if (st.line) {
      // Everything along the line through the pest it goes for, out to the end of its reach.
      const aim = pos.get(targets[0]!)!, d = Math.hypot(aim.x - t.at.x, aim.y - t.at.y) || 1, ux = (aim.x - t.at.x) / d, uy = (aim.y - t.at.y) / d;
      for (const [o, p] of pos) {
        const dx = p.x - t.at.x, dy = p.y - t.at.y, along = dx * ux + dy * uy;
        if (o.hp > 0 && along >= 0 && along <= range && Math.abs(dx * uy - dy * ux) <= SIEGE.lineWidth) strike(o);
      }
      t.ready = w.tick + Math.max(1, secs(st.every / pace));
      w.events.push({ t: 'strike', tower: t.id, to: [{ x: t.at.x + ux * range, y: t.at.y + uy * range }] });
      continue;
    }
    for (const m of targets) {
      strike(m);
      if (st.splash) {
        const at = pos.get(m)!;
        for (const [o, p] of pos) if (o.hp > 0 && Math.hypot(p.x - at.x, p.y - at.y) <= st.splash) strike(o);
      }
    }
    const to = targets.map((m) => pos.get(m)!);
    // On to the nearest pest not struck yet, and the next.
    for (let i = 0, keeps: number = SIEGE.leapKeeps; i < st.leaps; i++, keeps *= SIEGE.leapKeeps) {
      const from = to[to.length - 1]!;
      let next: Mob | null = null, nextD: number = SIEGE.leapRange;
      for (const [o, p] of pos) { const d = Math.hypot(p.x - from.x, p.y - from.y); if (o.hp > 0 && !hit.has(o) && d < nextD) { next = o; nextD = d; } }
      if (!next) break;
      to.push(pos.get(next)!);
      strike(next, keeps);
    }
    if (!hit.size) continue;
    if (st.patch) w.patches.push({ at: to[0]!, radius: st.patch.radius, from: w.tick, until: w.tick + secs(st.patch.seconds), harm: st.patch.harm * (by ? 1 + by.auraHarm : 1), slow: st.patch.slow, by: t });
    t.ready = w.tick + Math.max(1, secs((st.every / pace) * (st.frenzy && stops ? SIEGE.frenzy : 1)));
    w.events.push({ t: 'strike', tower: t.id, to });
  }

  // Clouds and rings on the ground. A pest in two takes the harm of both.
  if (w.patches.length) {
    w.patches = w.patches.filter((p) => p.until > w.tick);
    for (const c of w.patches) for (const [m, p] of pos) {
      if (m.hp <= 0 || isAloft(w, m) || Math.hypot(p.x - c.at.x, p.y - c.at.y) > c.radius) continue;
      c.by.dealt += hurt(w, m, c.harm * SIEGE.tick, true, 0);
      if (m.hp <= 0) c.by.stopped++; else slowTo(w, m, c.slow, 0.3);
    }
  }

  const alive: Mob[] = [];
  const born: { kind: PestId; m: Mob; d: number; route: Route | null; lands?: number }[] = [];
  for (const m of w.mobs) {
    const pest = PESTS[m.kind], route = routeFor(w, m);
    if (m.hp > 0 && m.venomUntil > w.tick) {
      const took = Math.min(m.hp, Math.min(m.venomMost, m.max * m.venom * (pest.boss ? SIEGE.venomBoss : 1)) * SIEGE.tick);
      m.hp -= took;
      if (m.venomBy) { m.venomBy.dealt += took; if (m.hp <= 0) { if (m.venomBy === w.hero) heroStopped(w, w.hero, m); else m.venomBy.stopped++; } }
    }
    if (m.hp <= 0) {
      const coins = pest.bounty + (m.giant ? SIEGE.giant.bounty : 0), at = pointAt(route, m.d), t = tallyOf(w, m.wave);
      w.stopped++; w.earned += coins; t.stopped++; t.earned += coins;
      w.events.push({ t: 'stopped', at, kind: m.kind, coins, giant: m.giant });
      if (h) learn(w, h, m, at);
      if (m.venomUntil > w.tick && m.venomBy && m.venomBy !== h && (m.venomBy as Tower).stats.contagion) {
        for (const [o, p] of pos) if (o !== m && o.hp > 0 && Math.hypot(p.x - at.x, p.y - at.y) <= SIEGE.contagion) poison(w, o, m.venom, (m.venomBy as Tower).stats.venomFor, m.venomBy, m.venomMost);
      }
      if (pest.child) {
        // What flies out of a pest that walked takes off from there, straight for the bed.
        const takesOff = PESTS[pest.child.kind].moves === 'flies' && pest.moves !== 'flies';
        for (let i = 0; i < pest.child.count; i++) born.push({ kind: pest.child.kind, m, d: takesOff ? 0 : Math.max(0, m.d - 0.18 * i), route: takesOff ? lineFrom(w.field, at) : m.route, ...(takesOff ? { lands: w.tick + secs(SIEGE.takeOff) } : {}) });
      }
      continue;
    }
    const here = pest.moves === 'walks' || pest.moves === 'hops' ? cellOn(route, m.d) : -1;
    const mud = here >= 0 && w.field.terrain[here] === 'mud' ? SIEGE.mudSlow : 1;
    let speed = pest.speed * skill.speed * (m.giant ? SIEGE.giant.speed : 1) * (m.slowUntil > w.tick ? m.slow : 1) * mud;
    if (pest.moves === 'flies' && w.gifts.includes('scarecrow')) speed *= GIFT.scarecrow;
    if (isCrossing(w, m)) speed *= SIEGE.crossing;
    if (pest.rage && m.hp < m.max * pest.rage.below) speed *= pest.rage.speed;
    if (m.held || m.stunned > w.tick || m.lands > w.tick) speed = 0;
    else if ((pest.moves === 'walks' || pest.moves === 'hops') && isUp(w, h) && !KEEPERS[h.kind].wings && Math.hypot(pointAt(route, m.d).x - h.at.x, pointAt(route, m.d).y - h.at.y) <= KEEPER.touch) speed *= h.t.bossHold;
    if (pest.stings && m.stunned <= w.tick && w.tick - m.stung >= secs(pest.stings.every)) {
      const at = pointAt(route, m.d);
      let best: Tower | null = null, bestD: number = pest.stings.range;
      for (const t of w.towers) {
        const d = Math.hypot(t.at.x - at.x, t.at.y - at.y);
        if (t.kind !== 'bramble' && !t.stats.wary && t.wakes <= w.tick && d <= bestD) { best = t; bestD = d; }
      }
      if (isUp(w, h) && Math.hypot(h.at.x - at.x, h.at.y - at.y) <= bestD) { h.spirit -= h.t.spirit * KEEPER.sting; h.blow = w.tick; m.stung = w.tick; w.events.push({ t: 'sting', tower: 0, from: at }); }
      else if (best) { best.wakes = w.tick + secs(pest.stings.seconds); m.stung = w.tick; w.events.push({ t: 'sting', tower: best.id, from: at }); }
    }
    if (pest.brood && m.broods < pest.brood.most && w.tick - m.brooded >= secs(pest.brood.every)) {
      m.brooded = w.tick; m.broods++;
      born.push({ kind: pest.brood.kind, m, d: m.d, route: m.route });
    }
    m.d += speed * SIEGE.tick;
    if (m.d >= route.len) {
      const t = tallyOf(w, m.wave), at = pointAt(route, route.len);
      if (w.gifts.includes('duck') && !t.ducked && !pest.boss) { t.ducked = true; t.stopped++; w.stopped++; w.events.push({ t: 'duck', at }); continue; }
      const n = biteOf(m.kind, m.giant);
      w.leaked++; w.eaten += n; t.leaked++; t.eaten += n;
      t.got[m.kind] = (t.got[m.kind] ?? 0) + 1;
      w.events.push({ t: 'eaten', at, n, kind: m.kind });
      continue;
    }
    alive.push(m);
  }
  w.mobs = alive;
  for (const b of born) spawn(w, b.kind, { wave: b.m.wave, scale: b.m.scale, entry: b.m.entry, d: b.d, route: b.route, ...(b.lands ? { lands: b.lands } : {}) });
  w.tick++;
  if (w.next >= w.queue.length && !w.mobs.length) w.done = true;
}

/** Plays a wave to its end, making the player's moves at their ticks. */
export function runWave(w: WaveSim, moves: readonly WaveMove[] = []): WaveSim {
  let k = 0;
  for (let i = 0; i < 90000 && !w.done; i++) {
    while (k < moves.length && moves[k]!.tick <= w.tick) moveNow(w, moves[k++]!);
    stepWave(w);
  }
  return w;
}

export const nextAim = (aim: Aim): Aim => AIMS[(AIMS.indexOf(aim) + 1) % AIMS.length]!;

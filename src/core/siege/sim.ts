/**
 * A wave of Garden Siege, simulated in fixed ticks. The same garden, wave and moves always play out
 * the same way: there is no randomness in a wave at all. The app steps it to show it, passing in what
 * the player does as it goes; bots and tests run it to the end at once.
 */
import {
  AIMS, type Aim, DEFENDERS, type DefenderId, GIFT, type GiftId, PESTS, POWERS, POWER_IDS, type PestId, type PowerId, SEASON_WAVES, SIEGE, type SkillId, skillById,
} from '../../content/siege';
import { type Field, type Pt, type Route, airRoute, cellOn, fieldOf, groundRoute, headingAt, hopOf, leapAt, lineFrom, pointAt, underAt, walksOf } from './field';
import { type Garden, type Standing, type Stats, cellsOf, statsOf } from './stats';
import { type Coming, strengthAt, waveQueue } from './waves';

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
  /** Harm done and pests stopped this wave. */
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
  | { t: 'called'; wave: number; coins: number };

/** Something the player did during a wave, at a tick: a power used on a spot, or the next wave called early. */
export type WaveMove = { tick: number; do: 'cast'; power: PowerId; at: Pt } | { tick: number; do: 'call' };

/** How one wave went. */
export interface Tally { wave: number; eaten: number; stopped: number; leaked: number; earned: number; ducked: boolean; got: Partial<Record<PestId, number>> }

export interface WaveSim {
  field: Field;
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
export interface Siege extends Garden { seed: string; skill: SkillId; wave: number; endless: boolean }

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
  const byCell = cellsOf(s);
  return {
    field: f, seed: s.seed, skill: s.skill, gifts: s.gifts, waves: [tally(s.wave)], until: untilOf(s.wave, s.endless), tick: 0, mobs: [],
    // Beehives never strike: they're no towers in a wave.
    towers: s.placed.filter((p) => p.kind !== 'hive').map((p) => ({
      id: p.id, kind: p.kind, level: p.level, cell: p.cell, at: f.mids[p.cell]!, aim: p.aim ?? DEFENDERS[p.kind].aim ?? 'first', stats: statsOf(s, p, byCell),
      ready: 0, wakes: 0, dealt: 0, stopped: 0,
    })),
    queue: waveQueue(s, s.wave), next: 0, ground, air: f.entries.map((_, e) => airRoute(f, e)),
    hops: f.entries.map((_, e) => { const hop = hopOf(f, blocked, e); return hop ? groundRoute(f, hop) : ground[e]!; }),
    nextId: 1, eaten: 0, stopped: 0, leaked: 0, earned: 0, power: { acorns: 0, rain: 0 }, moves: [], events: [], done: false,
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
  return how === 'walks' && underAt(routeFor(w, m), m.d);
}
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

function spawn(w: WaveSim, kind: PestId, o: { wave: number; scale: number; entry: number; d: number; route?: Route | null; giant?: boolean }): Mob {
  const hp = Math.max(1, Math.round(PESTS[kind].hp * o.scale * (o.giant ? SIEGE.giant.hp : 1) * 10) / 10);
  const m: Mob = {
    id: w.nextId++, kind, hp, max: hp, wave: o.wave, scale: o.scale, giant: !!o.giant, entry: o.entry, route: o.route ?? null, d: o.d,
    slowUntil: 0, slow: 1, pushRest: 0, born: w.tick, stung: w.tick, brooded: w.tick, broods: 0, hurt: -99,
  };
  w.mobs.push(m);
  return m;
}

const tallyOf = (w: WaveSim, wave: number) => w.waves.find((t) => t.wave === wave)!;
const slowTo = (w: WaveSim, m: Mob, slow: number, seconds: number) => {
  m.slow = Math.min(m.slowUntil > w.tick ? m.slow : 1, slow);
  m.slowUntil = Math.max(m.slowUntil, w.tick + secs(seconds));
};

/** Takes `raw` harm off a pest, less its armour. Returns what it took. */
function hurt(w: WaveSim, m: Mob, raw: number, pierce: boolean, shield: number): number {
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

/** Something the player does mid-wave. Returns whether it could be done. */
export function moveNow(w: WaveSim, move: { do: 'cast'; power: PowerId; at: Pt } | { do: 'call' }): boolean {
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
    if (pw.harm) hurt(w, m, pw.harm * m.scale, true, 0);
    if (pw.slow) slowTo(w, m, pw.slow, pw.slowFor!);
  }
  return true;
}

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

  for (const t of w.towers) {
    if (t.ready > w.tick || t.wakes > w.tick) continue;
    const st = t.stats;
    const inReach: Mob[] = [];
    for (const [m, p] of pos) if (m.hp > 0 && (st.air !== 'no' || PESTS[m.kind].moves !== 'flies') && Math.hypot(p.x - t.at.x, p.y - t.at.y) <= st.range) inReach.push(m);
    if (!inReach.length) continue;
    if (st.targets < inReach.length) {
      inReach.sort(t.aim === 'strong' ? (a, b) => b.hp - a.hp || left(w, a) - left(w, b) || a.id - b.id
        : t.aim === 'last' ? (a, b) => left(w, b) - left(w, a) || a.id - b.id
          : (a, b) => left(w, a) - left(w, b) || a.id - b.id);
    }
    const targets = inReach.slice(0, st.targets);
    const hit = new Set<Mob>();
    const strike = (m: Mob) => {
      const fl = PESTS[m.kind].moves === 'flies';
      if (hit.has(m) || (fl && st.air === 'no')) return;
      hit.add(m);
      const before = m.hp;
      const took = hurt(w, m, st.harm * (fl && st.air === 'double' ? 2 : 1), st.pierce, shieldOf(m));
      t.dealt += took;
      if (before > 0 && m.hp <= 0) t.stopped++;
      if (st.slow < 1) slowTo(w, m, st.slow, st.slowFor);
      if (st.push && m.hp > 0 && m.pushRest <= w.tick) {
        m.d = Math.max(0, m.d - st.push * (PESTS[m.kind].boss || m.giant ? SIEGE.pushBoss : 1));
        m.pushRest = w.tick + secs(SIEGE.pushRest);
      }
    };
    for (const m of targets) {
      strike(m);
      if (st.splash) {
        const at = pos.get(m)!;
        for (const [o, p] of pos) if (o.hp > 0 && Math.hypot(p.x - at.x, p.y - at.y) <= st.splash) strike(o);
      }
    }
    if (!hit.size) continue;
    t.ready = w.tick + Math.max(1, secs(st.every));
    w.events.push({ t: 'strike', tower: t.id, to: targets.map((m) => pos.get(m)!) });
  }

  const alive: Mob[] = [];
  const born: { kind: PestId; m: Mob; d: number; route: Route | null }[] = [];
  for (const m of w.mobs) {
    const pest = PESTS[m.kind], route = routeFor(w, m);
    if (m.hp <= 0) {
      const coins = pest.bounty + (m.giant ? SIEGE.giant.bounty : 0), at = pointAt(route, m.d), t = tallyOf(w, m.wave);
      w.stopped++; w.earned += coins; t.stopped++; t.earned += coins;
      w.events.push({ t: 'stopped', at, kind: m.kind, coins, giant: m.giant });
      if (pest.child) {
        // What flies out of a pest that walked takes off from there, straight for the bed.
        const takesOff = PESTS[pest.child.kind].moves === 'flies' && pest.moves !== 'flies';
        for (let i = 0; i < pest.child.count; i++) born.push({ kind: pest.child.kind, m, d: takesOff ? 0 : Math.max(0, m.d - 0.18 * i), route: takesOff ? lineFrom(w.field, at) : m.route });
      }
      continue;
    }
    const here = pest.moves === 'walks' || pest.moves === 'hops' ? cellOn(route, m.d) : -1;
    const mud = here >= 0 && w.field.terrain[here] === 'mud' ? SIEGE.mudSlow : 1;
    let speed = pest.speed * skill.speed * (m.giant ? SIEGE.giant.speed : 1) * (m.slowUntil > w.tick ? m.slow : 1) * mud;
    if (pest.moves === 'flies' && w.gifts.includes('scarecrow')) speed *= GIFT.scarecrow;
    if (pest.rage && m.hp < m.max * pest.rage.below) speed *= pest.rage.speed;
    if (pest.stings && w.tick - m.stung >= secs(pest.stings.every)) {
      const at = pointAt(route, m.d);
      let best: Tower | null = null, bestD: number = pest.stings.range;
      for (const t of w.towers) {
        const d = Math.hypot(t.at.x - at.x, t.at.y - at.y);
        if (t.kind !== 'bramble' && t.wakes <= w.tick && d <= bestD) { best = t; bestD = d; }
      }
      if (best) { best.wakes = w.tick + secs(pest.stings.seconds); m.stung = w.tick; w.events.push({ t: 'sting', tower: best.id, from: at }); }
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
  for (const b of born) spawn(w, b.kind, { wave: b.m.wave, scale: b.m.scale, entry: b.m.entry, d: b.d, route: b.route });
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

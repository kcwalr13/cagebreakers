import { describe, expect, it } from 'vitest';
import {
  DEFENDERS, type DefenderId, ELDERS, ELEMENT_IDS, GIFT, GREATS, GIFTS, GIFT_IDS, PESTS, POWERS, type PestId, SEASON, SEASON_WAVES, SHED, SHED_EFFECT, SIEGE, SKILLS, SKILL_IDS,
} from '../../content/siege';
import { BRANCHES, FOLK, FOLK_IDS, GRAFTS, RULE, graftsOf } from '../../content/siege-folk';
import { MAPS, OLD_MAPS, gardenOf } from '../../content/siege-maps';
import { type Field, distances, fieldOf, groundRoute, hopOf, stepsOut, walkOf, walksOf } from './field';
import {
  type SiegeAction, type SiegeState, actSiege, bonusOf, growthsOf, honeyOf, hybridOf, improvePrice, interestOn, migrateSiege, newSiege, offerFor, pathWithin, plantBlocker, refundOf, siegeScore, startWave,
  unlockPrice, walledIn, walksNow,
} from './run';
import { type WaveMove, type WaveSim, biteOf, callCoins, canCall, giftAfter, isUnder, layersOf, mobAt, callReady, isAloft, isCrossing, moveNow, powerReady, runWave, stepWave } from './sim';
import { bestEver, dailySeason, emptyBook, medals, meet, migrateBook, recordSeason } from './book';
import { KEEPER, KEEPERS, KEEPER_IDS, type KeeperId } from '../../content/keepers';
import { tidyMazes } from '../../../lab/mazes';
import { choiceOf, knackOf, learnedFor, levelOf, traitsOf } from './keeper';
import { type Standing, isNight, statsOf, strikeOf } from './stats';
import { grownBy, strengthAt, toughness, waveOf, waveQueue } from './waves';

const act = (s: SiegeState, a: SiegeAction) => { const r = actSiege(s, a); expect(r.reason ?? null).toBe(null); return r.state; };
/** The next wave, taking the first gift on offer if there is one. */
const wave = (s: SiegeState) => act(s.offer ? act(s, { type: 'gift', gift: s.offer[0]! }) : s, { type: 'wave' });
// The Kitchen Garden: an open lawn.
const kitchen = fieldOf('kitchen');
const W = kitchen.w, H = kitchen.h, ENTRY = kitchen.entries[0]!, EXIT = kitchen.exits[0]!;
const cellAt = kitchen.cellAt;
const mid = kitchen.colOf(ENTRY);
const walkNow = (s: SiegeState) => walksNow(s)[0]!;

/** A season with these already standing in it. */
const standing = (placed: Standing[], more: Partial<SiegeState> = {}): SiegeState => ({ ...newSiege('STANDS'), placed: placed.map((p) => ({ spent: 1, ...p })), nextId: 999, ...more });
/** A wave of just these pests. */
function only(s: SiegeState, ...kinds: (PestId | { giant: PestId })[]): WaveSim {
  const w = startWave(s);
  w.queue = kinds.map((k, i) => ({ tick: i * 10, kind: typeof k === 'string' ? k : k.giant, wave: s.wave, giant: typeof k !== 'string' }));
  return w;
}
const beside = (kind: DefenderId, level: number, rows: number[], col = mid + 1, from = 1): Standing[] => rows.map((r, i) => ({ id: i + from, kind, level, cell: cellAt(r, col) }));

describe('the field', () => {
  it('walks straight down when nothing is planted, from the gap to the bed', () => {
    const walk = walkOf(kitchen, new Set())!;
    expect(walk[0]).toBe(ENTRY);
    expect(walk[walk.length - 1]).toBe(EXIT);
    expect(walk).toHaveLength(H + Math.abs(kitchen.colOf(EXIT) - mid));
  });

  it('walks around brambles, and refuses one that would close the way', () => {
    let s = { ...newSiege('FIELDS'), coins: 999 };
    // A wall across row 5, all but the last square.
    for (let k = 0; k < W - 1; k++) s = act(s, { type: 'plant', cell: cellAt(5, k) });
    const walk = walkNow(s);
    expect(walk).toContain(cellAt(5, W - 1));
    expect(walk.length).toBeGreaterThan(H + 4);
    expect(plantBlocker(s, cellAt(5, W - 1))).toMatch(/block the path/);
    expect(plantBlocker(s, ENTRY)).toMatch(/enter here/);
    expect(plantBlocker(s, EXIT)).toMatch(/exit/);
  });
});

describe('a wave', () => {
  it('leaves each layer behind: a snail stopped leaves a slug', () => {
    expect(layersOf('snail')).toBe(2);
    expect(layersOf('aphids')).toBe(4);
    expect(biteOf('snail')).toBe(2);
    expect(biteOf('greatSnail')).toBe((PESTS.greatSnail.bite ?? 1) + 4 * 2);
    const w = runWave(only(standing(beside('frog', 2, [1, 2, 3, 4, 5, 6])), 'snail'));
    expect(w.stopped).toBe(2);
    expect(w.leaked).toBe(0);
    expect(w.earned).toBe(PESTS.snail.bounty + PESTS.slug.bounty);
    // Every bit of strength taken is credited to the defender that took it, and so is every pest stopped.
    expect(w.towers.reduce((n, t) => n + t.stopped, 0)).toBe(2);
    expect(w.towers.reduce((n, t) => n + t.dealt, 0)).toBeCloseTo(PESTS.snail.hp + PESTS.slug.hp, 5);
  });

  it('scratches slugs with brambles, but not armoured beetles or moths', () => {
    const rows = Array.from({ length: H - 2 }, (_, i) => i + 1);
    const lane = [...beside('bramble', 0, rows, mid - 1), ...beside('bramble', 0, rows, mid + 1, 101)];
    expect(runWave(only(standing(lane), 'slug')).stopped).toBe(1);
    for (const kind of ['beetle', 'moth'] as const) expect(runWave(only(standing(lane), kind)).leaked).toBe(1);
  });

  it('lets moths fly over frogs, and thrushes reach them', () => {
    expect(runWave(only(standing(beside('frog', 2, [5])), 'moth')).leaked).toBe(1);
    expect(runWave(only(standing(beside('thrush', 2, [3, 6, 9])), 'moth')).stopped).toBe(1);
  });

  it('takes armour off frogs\' bites, but not hedgehogs\'', () => {
    expect(DEFENDERS.frog.levels[0]!.damage).toBeLessThanOrEqual(PESTS.beetle.armour);
    const frogs = runWave(only(standing(beside('frog', 0, [5])), 'beetle'));
    expect(frogs.leaked).toBe(1);
    expect(frogs.eaten).toBe(biteOf('beetle'));
    expect(runWave(only(standing([...beside('hedgehog', 2, [2, 4, 6, 8]), ...beside('hedgehog', 2, [2, 4, 6, 8], mid - 1, 11)]), 'beetle')).stopped).toBe(1);
  });

  it('plays out the same every time', () => {
    let s = act(newSiege('SAMESS'), { type: 'unlock', element: 'water' });
    s = act(s, { type: 'plant', cell: cellAt(3, mid + 1), into: 'frog' });
    const a = runWave(startWave(s)), b = runWave(startWave(s));
    expect([a.stopped, a.leaked, a.eaten, a.earned, a.tick]).toEqual([b.stopped, b.leaked, b.eaten, b.earned, b.tick]);
  });
});

describe('the pests', () => {
  /** A wall across a row, all but one end. */
  const wall = (row: number, gap: number, from: number, thick = 1): Standing[] =>
    Array.from({ length: thick }, (_, t) => Array.from({ length: W }, (_, k) => k).filter((k) => k !== gap).map((k) => ({ id: from + t * W + k, kind: 'bramble' as const, level: 0, cell: cellAt(row + t, k) }))).flat();

  it('hop: a grasshopper leaps a wall one plant thick, and walks round one two thick', () => {
    const thin = new Set(wall(5, W - 1, 1).map((p) => p.cell)), thick = new Set(wall(5, W - 1, 1, 2).map((p) => p.cell));
    const straight = walkOf(kitchen, new Set())!.length;
    expect(walkOf(kitchen, thin)!.length).toBeGreaterThan(straight + 6);
    const hop = hopOf(kitchen, thin)!;
    // It crosses the wall in one leap, so it passes one tile fewer than the straight way.
    expect(hop).toHaveLength(straight - 1);
    expect(groundRoute(kitchen, hop).leaps!.filter(Boolean)).toHaveLength(1);
    expect(hop.some((c) => thin.has(c))).toBe(false);
    expect(hopOf(kitchen, thick)).toHaveLength(walkOf(kitchen, thick)!.length);
    // Only so many leaps each: with walls all the way down, it takes the ones that save it the most and walks the rest.
    const maze = new Set([1, 3, 5, 7, 9, 11, 13].flatMap((row, i) => wall(row, i % 2 ? 0 : W - 1, 1).map((p) => p.cell)));
    const lengths = [0, 1, 2, 9].map((n) => hopOf(kitchen, maze, 0, n)!.length);
    expect(lengths[0]).toBe(walkOf(kitchen, maze)!.length);
    expect(lengths[1]).toBeLessThan(lengths[0]!); expect(lengths[2]).toBeLessThan(lengths[1]!); expect(lengths[3]).toBeLessThan(lengths[2]!);
    const twice = hopOf(kitchen, maze, 0, SIEGE.leaps)!;
    expect(groundRoute(kitchen, twice).leaps!.filter(Boolean)).toHaveLength(SIEGE.leaps);
    expect(twice.length).toBeGreaterThan(lengths[0]! * 0.5);
    // With nothing in the way it just walks, on every garden.
    for (const m of MAPS) { const f = fieldOf(m); expect(hopOf(f, new Set())!.length).toBe(stepsOut(f, new Set())[f.entries[0]!]! + 1); }
  });

  it('dig: a mole takes the straight line under the maze, out of reach while it is under', () => {
    const w = only(standing(wall(5, W - 1, 1)), 'mole');
    let under = 0, up = 0;
    while (!w.done) { stepWave(w); const m = w.mobs[0]; if (m) { if (isUnder(w, m)) under++; else up++; expect(mobAt(w, m).x).toBeCloseTo(kitchen.mids[ENTRY]!.x, 5); } }
    expect(under).toBeGreaterThan(up * 0.6);
    expect(up).toBeGreaterThan(20);
    expect(runWave(only(standing([...beside('hedgehog', 2, [2, 4, 6, 8, 10]), ...beside('hedgehog', 2, [2, 4, 6, 8, 10], mid - 1, 11)]), 'mole')).stopped).toBe(1);
  });

  it('take off: a moth comes out of a stopped caterpillar, and sits where it is before it can fly', () => {
    const hatch = (placed: Standing[]) => { const w = only(standing(placed), 'caterpillar'); while (!w.done && !w.mobs.some((m) => m.kind === 'moth')) stepWave(w); return w; };
    // Frogs can't reach what flies, but they can strike a moth that hasn't taken off yet.
    const w = hatch([...beside('frog', 2, [3, 4, 5, 6]), ...beside('frog', 2, [3, 4, 5, 6], mid - 1, 11)]);
    const moth = w.mobs.find((m) => m.kind === 'moth')!, at = mobAt(w, moth);
    expect(at.y).toBeLessThan(6);
    expect(at.y).toBeGreaterThan(0.5);
    expect(isAloft(w, moth)).toBe(false);
    stepWave(w);
    expect(mobAt(w, moth)).toEqual(at);
    expect(runWave(w).leaked).toBe(0);
    // With nothing near enough to strike it in time, it's away, and out of a frog's reach.
    const away = hatch(beside('frog', 2, [3, 4, 5, 6]));
    const sitting = away.mobs.find((m) => m.kind === 'moth')!;
    away.towers.forEach((t) => { t.wakes = away.tick + SIEGE.takeOff / SIEGE.tick; });
    for (let i = 0; i < SIEGE.takeOff / SIEGE.tick; i++) stepWave(away);
    expect(isAloft(away, sitting)).toBe(true);
    runWave(away);
    expect(away.waves[0]!.got).toEqual({ moth: 1 });
  });

  it('are slowed by the maze even when they pass it by: flying over it, and digging under it', () => {
    const maze = [1, 3, 5, 7, 9, 11, 13].flatMap((row, i) => wall(row, i % 2 ? 0 : W - 1, 1 + i * W)).map((p) => ({ ...p, kind: 'hive' as const }));
    for (const kind of ['moth', 'mole'] as const) {
      const bare = runWave(only(standing([]), kind)), over = only(standing(maze), kind);
      let crossing = 0;
      while (!over.done) { stepWave(over); if (over.mobs[0] && isCrossing(over, over.mobs[0])) crossing++; }
      expect(over.tick, kind).toBeGreaterThan(bare.tick * 1.35);
      expect(crossing, kind).toBeGreaterThan(bare.tick * 0.5);
    }
    expect(only(standing([]), 'slug').planted.size).toBe(0);
  });

  it('that pass the maze by grow less from wave to wave than those that walk it', () => {
    for (const p of Object.values(PESTS)) expect(p.grows ?? 1, p.id).toBeLessThanOrEqual(1);
    for (const p of Object.values(PESTS)) if (p.moves !== 'walks') expect(grownBy(p.id, toughness(20)), p.id).toBeLessThan(toughness(20)); else expect(grownBy(p.id, 50), p.id).toBe(50);
  });

  it('shield: pests close to a shield bug shrug off light strikes', () => {
    const garden = standing(beside('frog', 0, [3, 4, 5, 6, 7, 8]));
    const alone = runWave(only(garden, 'slug')), kept = only(garden, 'shieldbug', 'slug');
    expect(alone.stopped).toBe(1);
    // Both at the gap together: the slug keeps close enough to be covered for a while.
    kept.queue.forEach((q) => (q.tick = 0));
    for (let i = 0; i < 90; i++) stepWave(kept);
    const slug = kept.mobs.find((m) => m.kind === 'slug');
    expect(slug?.hp).toBe(slug?.max);
  });

  it('sting: a wasp puts a defender to sleep, and it wakes', () => {
    const w = only(standing(beside('frog', 0, [6])), 'wasp');
    let stung = 0;
    while (!w.done) { stepWave(w); stung += w.events.filter((e) => e.t === 'sting').length; }
    expect(stung).toBeGreaterThan(0);
    expect(w.towers[0]!.wakes).toBeGreaterThan(0);
  });

  it('come as bosses: the Stag Beetle charges once it is half beaten, and the Wasp Queen sends out wasps', () => {
    const w = only(standing([]), 'stagBeetle');
    stepWave(w);
    const stag = w.mobs[0]!;
    const step = () => { const d = stag.d; stepWave(w); return stag.d - d; };
    const calm = step();
    stag.hp = stag.max * 0.4;
    expect(step()).toBeCloseTo(calm * PESTS.stagBeetle.rage!.speed, 5);
    const q = only(standing([]), 'waspQueen');
    let wasps = 0;
    while (!q.done) { stepWave(q); wasps = Math.max(wasps, q.mobs.filter((m) => m.kind === 'wasp').length + q.leaked); }
    expect(q.leaked).toBe(1 + PESTS.waspQueen.brood!.most);
  });

  it('are pushed back by a bullfrog, bosses barely', () => {
    const push = (kind: PestId) => {
      const w = only(standing(beside('bullfrog', 0, [5])), kind);
      let most = 0, last = 0;
      while (!w.done) { stepWave(w); const m = w.mobs[0]; if (m) { most = Math.max(most, last - m.d); last = m.d; } }
      return most;
    };
    expect(push('snail')).toBeGreaterThan(1);
    const boss = push('greatSnail');
    expect(boss).toBeGreaterThan(0);
    expect(boss).toBeLessThan(0.4);
  });

  it('come as giants: four times the strength, more coins, a bigger bite', () => {
    const w = only(standing([]), { giant: 'slug' });
    stepWave(w);
    expect(w.mobs[0]!.max).toBe(PESTS.slug.hp * SIEGE.giant.hp);
    runWave(w);
    expect(w.eaten).toBe(1 + SIEGE.giant.bite);
  });
});

describe('a season\'s waves', () => {
  it('come from the seed: the same every time, different from season to season', () => {
    const season = (seed: string) => Array.from({ length: SEASON_WAVES }, (_, i) => waveOf({ seed, skill: 'gardener' }, i + 1));
    expect(season('AAAAAA')).toEqual(season('AAAAAA'));
    expect(new Set(['AAAAAA', 'BBBBBB', 'CCCCCC', 'DDDDDD'].map((s) => JSON.stringify(season(s)))).size).toBe(4);
  });

  it('hold a wave\'s strength whichever way it goes, and bring bosses at 10 and 20', () => {
    for (const seed of ['AAAAAA', 'BBBBBB', 'CCCCCC', 'DDDDDD', 'EEEEEE', 'FFFFFF']) {
      for (let w = 1; w <= SEASON_WAVES + 12; w++) {
        const groups = waveOf({ seed, skill: 'gardener' }, w);
        const strength = groups.reduce((n, g) => n + g.count * PESTS[g.kind].threat, 0);
        if (w <= SEASON_WAVES) expect(Math.abs(strength / SEASON[w - 1]!.strength - 1)).toBeLessThan(0.35);
        expect(groups.some((g) => PESTS[g.kind].boss)).toBe(w % 10 === 0);
      }
    }
    expect(SIEGE.toughness).toHaveLength(SEASON_WAVES);
    for (let w = 2; w <= SEASON_WAVES + 10; w++) expect(toughness(w)).toBeGreaterThan(toughness(w - 1));
  });

  it('shares each theme out in full', () => {
    for (const slot of SEASON) for (const theme of slot.themes) expect(theme.reduce((n, x) => n + x.share, 0)).toBeCloseTo(1, 5);
  });
});

describe('the levels of difficulty', () => {
  it('each ask more: fewer seedlings, stronger pests, sooner and more giants', () => {
    const levels = SKILL_IDS.map((id) => SKILLS[id]);
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i]!.seedlings).toBeLessThan(levels[i - 1]!.seedlings);
      expect(levels[i]!.strength).toBeGreaterThan(levels[i - 1]!.strength);
      expect(levels[i]!.giantsFrom ?? 99).toBeLessThan(levels[i - 1]!.giantsFrom ?? 99.5);
      expect(levels[i]!.score).toBeGreaterThan(levels[i - 1]!.score);
    }
    const giants = (skill: (typeof SKILL_IDS)[number], w: number) => waveQueue({ seed: 'GIANTS', skill }, w).filter((q) => q.giant).length;
    expect(giants('sprout', 19)).toBe(0);
    expect(giants('gardener', 13)).toBe(0);
    expect(giants('gardener', 14)).toBe(1);
    expect(giants('master', SKILLS.master.giantsFrom!)).toBe(1);
    expect(giants('master', SKILLS.master.pairsFrom!)).toBe(2);
    expect(newSiege('LEVELS', 'x', 'kitchen', 'master').seedlings).toBe(SKILLS.master.seedlings);
    const hp = (skill: (typeof SKILL_IDS)[number]) => { const w = startWave(newSiege('LEVELS', 'x', 'kitchen', skill)); stepWave(w); return w.mobs[0]!.max; };
    expect(hp('master')).toBeGreaterThan(hp('gardener'));
    expect(hp('gardener')).toBeGreaterThan(hp('sprout') * 1.4);
    expect(strengthAt('master', 12)).toBeCloseTo(toughness(12) * SKILLS.master.strength, 5);
  });
});

describe('companions and helpers', () => {
  it('strike harder beside other elements, once for each', () => {
    const g = standing([{ id: 1, kind: 'frog', level: 0, cell: cellAt(4, 4) }, { id: 2, kind: 'hedgehog', level: 0, cell: cellAt(4, 5) }, { id: 3, kind: 'hedgehog', level: 0, cell: cellAt(4, 3) }, { id: 4, kind: 'thrush', level: 0, cell: cellAt(3, 4) }, { id: 5, kind: 'frog', level: 0, cell: cellAt(5, 4) }]);
    const st = statsOf(g, g.placed[0]!);
    expect([...st.companions].sort()).toEqual(['air', 'earth']);
    expect(st.harm).toBeCloseTo(DEFENDERS.frog.levels[0]!.damage * (1 + 2 * SIEGE.companion), 5);
    // A hybrid has no companion in an element it's made of, but its neighbour may in the other.
    const h = standing([{ id: 1, kind: 'toad', level: 0, cell: cellAt(4, 4) }, { id: 2, kind: 'frog', level: 0, cell: cellAt(4, 5) }]);
    expect(statsOf(h, h.placed[0]!).companions).toEqual([]);
    expect(statsOf(h, h.placed[1]!).companions).toEqual(['earth']);
  });

  it('are quickened by a sunflower and, for brambles, roused by a porcupine', () => {
    const g = standing([{ id: 1, kind: 'sunflower', level: 0, cell: cellAt(4, 4) }, { id: 2, kind: 'marigold', level: 0, cell: cellAt(4, 5) }, { id: 3, kind: 'marigold', level: 0, cell: cellAt(9, 9) }, { id: 4, kind: 'porcupine', level: 0, cell: cellAt(8, 2) }, { id: 5, kind: 'bramble', level: 0, cell: cellAt(8, 3) }, { id: 6, kind: 'bramble', level: 0, cell: cellAt(1, 9) }]);
    const by = DEFENDERS.sunflower.levels[0]!.hastens!.by, more = DEFENDERS.porcupine.levels[0]!.rouses!.harm;
    expect(statsOf(g, g.placed[1]!).every).toBeCloseTo(DEFENDERS.marigold.levels[0]!.every / (1 + by), 5);
    expect(statsOf(g, g.placed[2]!).every).toBe(DEFENDERS.marigold.levels[0]!.every);
    expect(statsOf(g, g.placed[0]!).every).toBe(DEFENDERS.sunflower.levels[0]!.every);
    expect(statsOf(g, g.placed[4]!)).toMatchObject({ harm: 1 + more, pierce: true });
    expect(statsOf(g, g.placed[5]!)).toMatchObject({ harm: 1, pierce: false });
  });

  it('aim where they are told', () => {
    // A thrush that wakes with a slug ahead and a snail behind, both in its reach.
    const first = (aim: 'first' | 'last' | 'strong') => {
      const w = only(standing([{ id: 1, kind: 'thrush', level: 0, cell: cellAt(3, mid + 1), aim }]), 'slug', 'snail', 'slug');
      w.queue[2]!.tick = 32;
      w.towers[0]!.ready = 70;
      while (!w.events.some((e) => e.t === 'strike')) stepWave(w);
      const at = w.mobs.findIndex((m) => m.hp < m.max);
      return ['slug ahead', 'snail', 'slug behind'][at];
    };
    expect(first('first')).toBe('slug ahead');
    expect(first('strong')).toBe('snail');
    expect(first('last')).toBe('slug behind');
  });
});

describe('what you do during a wave', () => {
  it('acorns harm and a downpour slows what is under them, then rest', () => {
    const w = only(standing([]), 'snail', 'slug');
    for (let i = 0; i < 60; i++) stepWave(w);
    const [snail] = w.mobs, at = mobAt(w, snail!);
    expect(moveNow(w, { do: 'cast', power: 'acorns', at })).toBe(true);
    expect(snail!.hp).toBeCloseTo(snail!.max - POWERS.acorns.harm!, 5);
    expect(powerReady(w, 'acorns')).toBe(false);
    expect(moveNow(w, { do: 'cast', power: 'acorns', at })).toBe(false);
    const step = () => { const d = snail!.d; stepWave(w); return snail!.d - d; };
    const before = step();
    expect(moveNow(w, { do: 'cast', power: 'rain', at: mobAt(w, snail!) })).toBe(true);
    expect(step()).toBeCloseTo(before * POWERS.rain.slow!, 5);
  });

  it('calls the next wave in early for coins, but never past a gift or the last wave', () => {
    let s = standing(beside('frog', 2, [1, 2, 3, 4, 5, 6, 7, 8]));
    const w = startWave(s);
    expect(canCall(w)).toBe(false);
    while (!canCall(w) && !w.done) stepWave(w);
    const coins = callCoins(w), earned = w.earned;
    expect(moveNow(w, { do: 'call' })).toBe(true);
    expect(w.earned).toBe(earned + coins);
    runWave(w);
    expect(w.waves.map((t) => t.wave)).toEqual([1, 2]);
    // The same moves at the same ticks give the same season from the state machine.
    const r = actSiege(s, { type: 'wave', moves: w.moves as WaveMove[] });
    expect(r.records!.map((x) => x.wave)).toEqual([1, 2]);
    expect(r.state.wave).toBe(3);
    expect(r.state.coins).toBe(s.coins + w.earned + bonusOf(1) + bonusOf(2) + interestOn(s));
    // Wave 3 ends with a gift, so nothing can be called on top of it.
    s = { ...s, wave: 3 };
    expect(startWave(s).until).toBe(3);
    expect(startWave({ ...s, wave: 19 }).until).toBe(20);
    expect(startWave({ ...s, wave: 20 }).until).toBe(20);
  });
});

describe('gifts', () => {
  it('are offered after waves 3, 8, 13 and 18, and one has to be picked before the next wave', () => {
    expect(Array.from({ length: 20 }, (_, i) => i + 1).filter(giftAfter)).toEqual([3, 8, 13, 18]);
    let s = standing(beside('marigold', 2, [2, 4, 6, 8, 10]), { elements: ['sun'] });
    for (let i = 0; i < 3; i++) s = act(s, { type: 'wave' });
    expect(s.offer).toHaveLength(SIEGE.gifts);
    expect(actSiege(s, { type: 'wave' }).reason).toMatch(/gift first/);
    const swapped = act(s, { type: 'swap' });
    expect(swapped.offer).not.toEqual(s.offer);
    expect(actSiege(swapped, { type: 'swap' }).ok).toBe(false);
    const kept = act(s, { type: 'gift', gift: s.offer![0]! });
    expect(kept.gifts).toEqual([s.offer![0]]);
    expect(kept.offer).toBe(null);
    expect(actSiege(kept, { type: 'gift', gift: 'duck' }).ok).toBe(false);
  });

  it('are only ones the garden can use, never one it has', () => {
    for (let i = 0; i < 60; i++) {
      const g = offerFor({ seed: `OFFER${i}`, gifts: ['duck', 'mulch'], elements: ['water', 'sun'], swaps: 1, wave: 9, keeper: null });
      expect(new Set(g).size).toBe(3);
      for (const id of g) {
        expect(['duck', 'mulch']).not.toContain(id);
        expect(GIFTS[id].needs === undefined || ['water', 'sun'].includes(GIFTS[id].needs!)).toBe(true);
        expect(id).not.toBe('purestrain');
        expect(GIFTS[id].keeper).toBeUndefined();
      }
    }
    expect(GIFT_IDS.length).toBeGreaterThan(20);
  });

  it('each change what they say', () => {
    const one = (kind: DefenderId, level: number, gifts: SiegeState['gifts'], elements: SiegeState['elements'] = ['water']) => { const g = standing([{ id: 1, kind, level, cell: cellAt(4, 4), stopped: 60 }], { gifts, elements }); return statsOf(g, g.placed[0]!); };
    const frog = DEFENDERS.frog.levels;
    expect(one('frog', 0, ['wildflowers']).harm).toBeCloseTo(frog[0]!.damage * GIFT.wildflowers, 5);
    expect(one('frog', 1, ['wildflowers']).harm).toBe(frog[1]!.damage);
    expect(one('frog', 2, ['pruning']).harm).toBeCloseTo(frog[2]!.damage * GIFT.pruning, 5);
    expect(one('frog', 0, ['purestrain']).harm).toBeCloseTo(frog[0]!.damage * GIFT.purestrain, 5);
    expect(one('frog', 0, ['purestrain'], ['water', 'sun']).harm).toBe(frog[0]!.damage);
    expect(one('frog', 0, ['oldhands']).harm).toBeCloseTo(frog[0]!.damage * (1 + GIFT.oldhands.most), 5);
    expect(one('frog', 0, ['spring'])).toMatchObject({ slow: GIFT.spring.slow });
    expect(one('frog', 0, ['mulch']).range).toBeCloseTo(frog[0]!.range + GIFT.mulch, 5);
    expect(one('hedgehog', 0, ['whetstone']).harm).toBeCloseTo(DEFENDERS.hedgehog.levels[0]!.damage * GIFT.whetstone, 5);
    expect(one('thrush', 0, ['tailwind']).range).toBeCloseTo(DEFENDERS.thrush.levels[0]!.range + GIFT.tailwind, 5);
    expect(one('marigold', 0, ['heatwave']).every).toBeCloseTo(DEFENDERS.marigold.levels[0]!.every / GIFT.heatwave, 5);
    expect(one('toad', 0, ['vigour']).harm).toBeCloseTo(DEFENDERS.toad.levels[0]!.damage * GIFT.vigour, 5);
    expect(one('bullfrog', 0, ['vigour']).harm).toBe(DEFENDERS.bullfrog.levels[0]!.damage);
    expect(one('bramble', 0, ['barbs'])).toMatchObject({ harm: 1 + GIFT.barbs, pierce: true });
    expect(one('bramble', 0, ['hawthorn'])).toMatchObject({ harm: 1 + GIFT.hawthorn, air: 'yes' });
    expect(one('bramble', 0, ['tangle'])).toMatchObject({ slow: GIFT.tangle.slow });
    // The duck takes one pest a wave, but not a boss.
    const ducked = runWave(only(standing([], { gifts: ['duck'] }), 'slug', 'slug'));
    expect([ducked.leaked, ducked.stopped]).toEqual([1, 1]);
    // Money, seedlings, frost, wind, and finishing off.
    const offer = (gift: SiegeState['gifts'][number]) => ({ ...newSiege('MONEYS'), offer: [gift] });
    expect(act(offer('windfall'), { type: 'gift', gift: 'windfall' }).coins).toBe(newSiege('MONEYS').coins + GIFT.windfall);
    expect(act(offer('seedbank'), { type: 'gift', gift: 'seedbank' }).seedlings).toBe(SKILLS.gardener.seedlings + GIFT.seedbank);
    const frost = only(standing([], { gifts: ['firstlight'] }), 'slug'); stepWave(frost);
    expect(frost.mobs[0]!.max).toBeCloseTo(PESTS.slug.hp * GIFT.firstlight, 5);
    const still = only(standing([]), 'moth'), wind = only(standing([], { gifts: ['scarecrow'] }), 'moth'); stepWave(still); stepWave(wind);
    expect(wind.mobs[0]!.d).toBeCloseTo(still.mobs[0]!.d * GIFT.scarecrow, 5);
    expect(refundOf({ spent: 30 }, { gifts: ['thrift'] })).toBe(30);
    expect(honeyOf(standing([{ id: 1, kind: 'hive', level: 1, cell: 30 }], { gifts: ['honeyflow'] }))).toBe(Math.floor(DEFENDERS.hive.levels[1]!.honey! * GIFT.honeyflow));
  });
});

describe('the tech tree', () => {
  it('unlocks elements, the first free and each one dearer', () => {
    let s = { ...newSiege('TREESS'), coins: 500 };
    expect(unlockPrice(s)).toBe(0);
    s = act(s, { type: 'unlock', element: 'earth' });
    expect(s.coins).toBe(500);
    for (const [i, e] of (['water', 'air', 'sun'] as const).entries()) {
      const before = s.coins;
      s = act(s, { type: 'unlock', element: e });
      expect(before - s.coins).toBe(SIEGE.elementPrices[i + 1]);
    }
    expect(unlockPrice(s)).toBe(null);
    expect(actSiege(s, { type: 'unlock', element: 'sun' }).reason).toMatch(/Already/);
  });

  it('grows brambles into unlocked elements\' defenders, and defenders at their best into hybrids', () => {
    let s = { ...newSiege('GROWSS'), coins: 500 };
    s = act(s, { type: 'plant', cell: cellAt(4, 2) });
    expect(actSiege(s, { type: 'grow', id: 1, into: 'frog' }).reason).toMatch(/Unlock water/);
    expect(actSiege(s, { type: 'upgrade', id: 1 }).reason).toMatch(/Grow it/);
    s = act(s, { type: 'unlock', element: 'water' });
    s = act(s, { type: 'grow', id: 1, into: 'frog' });
    expect(s.placed[0]).toMatchObject({ kind: 'frog', level: 0, spent: DEFENDERS.bramble.levels[0]!.cost + DEFENDERS.frog.levels[0]!.cost });
    // Planting it grown in one go costs the same.
    expect(act({ ...s, placed: [], coins: 50 }, { type: 'plant', cell: cellAt(6, 2), into: 'frog' })).toMatchObject({ coins: 50 - 1 - DEFENDERS.frog.levels[0]!.cost, placed: [{ kind: 'frog' }] });
    expect(actSiege({ ...s, coins: 3 }, { type: 'plant', cell: cellAt(6, 2), into: 'frog' }).ok).toBe(false);
    // Not yet at its best: no hybrid.
    expect(growthsOf(s, s.placed[0]!)).toEqual([]);
    expect(actSiege(s, { type: 'grow', id: 1, into: 'toad' }).reason).toMatch(/level 3 first/);
    s = act(act(s, { type: 'upgrade', id: 1 }), { type: 'upgrade', id: 1 });
    expect(growthsOf(s, s.placed[0]!).map((g) => [g.into, g.open])).toEqual([[ELDERS.water, true], ['toad', false], ['dragonfly', false], ['salamander', false]]);
    expect(growthsOf(s, { kind: 'bramble', level: 0 }).map((g) => g.into)).toEqual(['frog', 'hedgehog', 'thrush', 'marigold', 'hive']);
    expect(actSiege(s, { type: 'grow', id: 1, into: 'toad' }).reason).toMatch(/Unlock earth/);
    s = act(s, { type: 'unlock', element: 'earth' });
    s = act(s, { type: 'grow', id: 1, into: 'toad' });
    expect(s.placed[0]).toMatchObject({ kind: 'toad', level: 0 });
    // Selling gives back most of everything spent on the square.
    const before = s.coins;
    s = act(s, { type: 'sell', id: 1 });
    const spent = DEFENDERS.bramble.levels[0]!.cost + DEFENDERS.frog.levels.reduce((n, l) => n + l.cost, 0) + DEFENDERS.toad.levels[0]!.cost;
    expect(s.coins - before).toBe(refundOf({ spent }));
  });

  it('has a hybrid for every pair of elements, made of those two', () => {
    const pairs = new Set<string>();
    for (const a of ELEMENT_IDS) {
      for (const b of ELEMENT_IDS) {
        if (a === b) continue;
        const h = hybridOf(a, b)!;
        expect(DEFENDERS[h].tier).toBe(2);
        expect([...DEFENDERS[h].elements].sort()).toEqual([a, b].sort());
        pairs.add(h);
      }
    }
    expect(pairs.size).toBe(6);
  });
});

describe('great defenders', () => {
  it('grow from a hybrid at its best and a third element, one of each to a garden', () => {
    const toads = beside('toad', 2, [3, 5]);
    let s = standing(toads, { coins: 500, elements: ['water', 'earth'] });
    expect(growthsOf(s, s.placed[0]!).map((g) => [g.into, g.open])).toEqual([['heron', false], ['adder', false]]);
    expect(growthsOf(s, { kind: 'toad', level: 1 })).toEqual([]);
    expect(growthsOf(s, { kind: 'bullfrog', level: 2 })).toEqual([]);
    expect(actSiege(s, { type: 'grow', id: 1, into: 'heron' }).reason).toMatch(/unlock wind/i);
    s = act({ ...s, elements: ['water', 'earth', 'air'] }, { type: 'grow', id: 1, into: 'heron' });
    expect(actSiege(s, { type: 'grow', id: 2, into: 'heron' }).reason).toMatch(/only have one Heron/);
    expect(growthsOf(s, s.placed[1]!)[0]).toMatchObject({ into: 'heron', open: false, taken: true });
  });

  it('are one for every three elements', () => {
    expect(GREATS.map((g) => ELEMENT_IDS.filter((e) => !DEFENDERS[g].elements.includes(e)).join())).toEqual(['sun', 'air', 'earth', 'water']);
    for (const g of GREATS) expect(DEFENDERS[g]).toMatchObject({ tier: 3, levels: { length: 3 } });
  });

  it('do what they say: venom takes a share, a kingfisher leaps on, a peacock dazzles', () => {
    const venom = only(standing(beside('adder', 0, [4])), 'greatSnail', { giant: 'snail' });
    venom.towers[0]!.stats.harm = 0.5;
    runWave(venom);
    expect(venom.towers[0]!.dealt).toBeGreaterThan(PESTS.snail.hp * 4 * 0.2);
    const leaps = only(standing(beside('kingfisher', 0, [3])), 'slug', 'slug', 'slug', 'slug');
    leaps.queue.forEach((q) => { q.tick = 0; });
    let most = 0;
    while (!leaps.done) { stepWave(leaps); for (const e of leaps.events) if (e.t === 'strike') most = Math.max(most, e.to.length); }
    expect(most).toBe(4);
    const quick = runWave(only(standing([]), 'beetle')).tick;
    const slow = only(standing(beside('peacock', 0, [6])), 'beetle');
    slow.towers[0]!.stats.harm = 0;
    expect(runWave(slow).tick).toBeGreaterThan(quick + 20);
  });
});

/** A wave with a keeper at a level, with these skills, standing on a tile. */
const kept = (kind: KeeperId, cell: number, level = 1, skills: string[] = [], placed: Standing[] = [], more: Partial<SiegeState> = {}) =>
  standing(placed, { keeper: { kind, learned: learnedFor(level), skills, post: cell }, ...more });

describe('keepers', () => {
  const MIDDLE = cellAt(7, mid);

  it('are chosen once, start on the path, and stand anywhere but rock and water', () => {
    let s = act(newSiege('KEEPS'), { type: 'keeper', kind: 'badger' });
    expect(walkNow(s)).toContain(s.keeper!.post);
    expect(actSiege(s, { type: 'keeper', kind: 'fox' }).reason).toMatch(/Bramwell/);
    s = act(s, { type: 'post', cell: MIDDLE });
    expect(s.keeper!.post).toBe(MIDDLE);
    const f = fieldOf('water'), pond = f.terrain.indexOf('pond');
    expect(actSiege(newSiege('KEEPS', 'x', 'water', 'gardener', undefined, 'fox'), { type: 'post', cell: pond }).ok).toBe(false);
  });

  it('hold pests up on the path, only so many, and tire', () => {
    const open = runWave(only(standing([]), 'beetle')).tick;
    const s = kept('badger', MIDDLE);
    const w = only(s, 'beetle', 'beetle', 'beetle', 'beetle', 'beetle');
    w.hero!.t.harm = 0.5;
    let held = 0, tired = 0;
    while (!w.done) { stepWave(w); held = Math.max(held, w.mobs.filter((m) => m.held).length); tired += w.events.filter((e) => e.t === 'tired').length; }
    expect(held).toBe(KEEPERS.badger.traits.holds);
    expect(w.tick).toBeGreaterThan(open);
    // Too much for him alone: a crowd of the strongest wears him out, and he goes to rest.
    const crowd = only({ ...s, wave: 16 }, ...Array.from({ length: 10 }, () => 'beetle' as const));
    while (!crowd.done) { stepWave(crowd); tired += crowd.events.filter((e) => e.t === 'tired').length; }
    expect(tired).toBeGreaterThan(0);
  });

  it('go where they are sent, and the wave replays from the moves', () => {
    const s = kept('badger', cellAt(12, mid), 3);
    const w = startWave(s);
    for (let i = 0; i < 40; i++) stepWave(w);
    expect(moveNow(w, { do: 'go', at: kitchen.mids[MIDDLE]! })).toBe(true);
    while (!w.done) { stepWave(w); if (callReady(w) && w.mobs.length > 3) moveNow(w, { do: 'keeper' }); }
    expect(w.moves.map((m) => m.do)).toContain('keeper');
    const again = runWave(startWave(s), w.moves);
    expect([again.tick, again.hero!.dealt, again.eaten]).toEqual([w.tick, w.hero!.dealt, w.eaten]);
    const after = act(s, { type: 'wave', moves: w.moves });
    expect(after.keeper).toMatchObject({ post: MIDDLE, stopped: w.hero!.stopped });
    expect(after.keeper!.learned).toBeGreaterThan(s.keeper!.learned);
  });

  it('learn from what is stopped, most of all near them, whoever stops it, and choose one of two skills a level', () => {
    const frogs = beside('frog', 2, [2, 3, 4]);
    const near = runWave(only(kept('robin', cellAt(3, mid - 1), 1, [], frogs), 'snail', 'snail')).hero!, far = runWave(only(kept('robin', cellAt(13, 0), 1, [], frogs), 'snail', 'snail')).hero!;
    expect(near.learned).toBeCloseTo(2 * PESTS.snail.threat, 5);
    expect(far.learned).toBeCloseTo(2 * PESTS.snail.threat * KEEPER.learnFar, 5);
    let s = kept('fox', MIDDLE, 3);
    expect(choiceOf(s.keeper!)!.map((k) => k.id)).toEqual(['quickfeet', 'longhunt']);
    expect(actSiege(s, { type: 'learn', skill: 'looseends' }).ok).toBe(false);
    s = act(s, { type: 'learn', skill: 'quickfeet' });
    s = act(s, { type: 'learn', skill: 'looseends' });
    expect(choiceOf(s.keeper!)).toBe(null);
    expect(levelOf(learnedFor(9))).toBe(9);
  });

  it('have five pairs of skills each, and every one changes something', () => {
    const ids = KEEPER_IDS.flatMap((k) => KEEPERS[k].skills.flat().map((x) => x.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(KEEPERS.badger.skills.length).toBeLessThanOrEqual(KEEPER.levels.length);
    for (const k of KEEPER_IDS) {
      expect(KEEPERS[k].skills).toHaveLength(5);
      const plain = traitsOf(k, 4, []);
      for (const x of KEEPERS[k].skills.flat()) expect(traitsOf(k, 4, [x.id]), x.id).not.toEqual(plain);
    }
    // Pests outgrow a keeper many times over: they help the garden, and can't stand in for it.
    for (const k of KEEPER_IDS) {
      const at = (level: number) => traitsOf(k, level, []).harm, last = KEEPER.levels.length + 1;
      expect(at(last) / at(1)).toBeLessThan(toughness(20) / 20);
      expect(at(last + 1) / at(last)).toBeCloseTo(KEEPER.late, 5);
      expect(KEEPER.late).toBeLessThan(SIEGE.endlessTougher);
    }
    expect(traitsOf('badger', 1, [], ['tea']).callRest).toBeCloseTo(KEEPERS.badger.traits.callRest * GIFT.tea);
    expect(traitsOf('tortoise', 1, [], ['boots']).stride).toBeCloseTo(KEEPERS.tortoise.traits.stride * 2);
  });

  it('each have their call', () => {
    const early = (s: SiegeState, ...k: PestId[]) => { const w = only(s, ...k); w.hero!.t.harm = 4; w.hero!.ready = 999; for (let i = 0; i < 90; i++) stepWave(w); return w; };
    // Bramwell's roar stops everything near him, flyers too.
    const b = early(kept('badger', cellAt(4, mid)), 'slug', 'moth');
    expect(moveNow(b, { do: 'keeper' })).toBe(true);
    expect(b.mobs.filter((m) => m.stunned > b.tick).map((m) => m.kind).sort()).toEqual(['moth', 'slug']);
    expect(moveNow(b, { do: 'keeper' })).toBe(false);
    // Vesper lands on the strongest pest, wherever it is.
    const v = early(kept('fox', cellAt(12, 0)), 'slug', 'beetle');
    moveNow(v, { do: 'keeper' });
    expect(v.mobs.find((m) => m.kind === 'beetle')!.hp).toBeLessThanOrEqual(0);
    // Pip's chorus quickens every defender.
    const strikes = (sing: boolean) => { const w = only(kept('robin', cellAt(12, 0), 1, [], beside('frog', 0, [3])), 'greatSnail'); let n = 0; for (let i = 0; i < 260; i++) { if (i === 140 && sing) moveNow(w, { do: 'keeper' }); stepWave(w); n += w.events.filter((e) => e.t === 'strike').length; } return n; };
    expect(strikes(true)).toBeGreaterThan(strikes(false));
    // Old Moss roots what's near, flyers too.
    const m = early(kept('tortoise', cellAt(4, mid)), 'slug', 'moth');
    moveNow(m, { do: 'keeper' });
    expect(m.mobs.every((x) => x.stunned > m.tick)).toBe(true);
  });

  it('make a hedge count for more: brambles near Bramwell scratch harder, and he reaches the paths either side', () => {
    const hedge = beside('bramble', 0, [6, 7, 8]);
    const scratched = (k: SiegeState) => { const w = only(k, 'beetle'); if (w.hero) w.hero.t.harm = 0; for (let i = 0; i < 400 && !w.done; i++) stepWave(w); return w.towers.reduce((n, x) => n + x.dealt, 0); };
    expect(scratched(standing(hedge))).toBe(0); // armour turns a bramble's scratch
    expect(scratched(kept('badger', cellAt(7, mid), 1, [], hedge))).toBeGreaterThan(0);
    expect(traitsOf('badger', 5, []).auraScratch).toBeCloseTo(5 * traitsOf('badger', 1, []).auraScratch);
    expect(traitsOf('badger', 1, []).range).toBeGreaterThan(2);
  });

  it('lift the defenders near them, and mark what they strike', () => {
    const dealt = (k: SiegeState) => { const w = only(k, 'greatSnail'); runWave(w); return w.towers[0]!.dealt; };
    const frog = beside('frog', 0, [6]);
    const alone = dealt(standing(frog)), sung = dealt(kept('robin', cellAt(6, mid + 2), 1, [], frog, {}));
    expect(sung).toBeGreaterThan(alone * 1.1);
    const w = only(kept('fox', MIDDLE, 4, ['quickfeet', 'looseends', 'scent']), 'greatSnail');
    let marked = false;
    while (!w.done) { stepWave(w); marked ||= w.mobs.some((x) => x.markUntil > w.tick && x.mark === knackOf('fox', 'scent')!.set!.mark); }
    expect(marked).toBe(true);
  });
});

describe('a season', () => {
  it('pays a bonus and interest after each wave, and ends', () => {
    let s = { ...newSiege('SEASON'), coins: 5000 };
    for (const e of ['earth', 'air', 'sun', 'water'] as const) s = act(s, { type: 'unlock', element: e });
    // A strong garden: hedgehogs and thrushes beside the straight way down, all at their best.
    for (let r = 1; r < H - 1; r++) for (const col of [mid - 1, mid + 1]) s = act(s, { type: 'plant', cell: cellAt(r, col) });
    for (const p of s.placed.slice()) {
      s = act(s, { type: 'grow', id: p.id, into: p.id % 2 ? 'hedgehog' : 'thrush' });
      s = act(act(s, { type: 'upgrade', id: p.id }), { type: 'upgrade', id: p.id });
    }
    const coins = s.coins;
    const r = actSiege(s, { type: 'wave' });
    expect(r.records![0]!.bonus).toBe(SIEGE.waveBonus + SIEGE.perWave);
    expect(r.records![0]!.interest).toBe(Math.min(SHED_EFFECT.interestCap[0]!, Math.floor(coins * SHED_EFFECT.interest[0]!)));
    expect(r.state.coins).toBe(coins + r.records![0]!.earned + r.records![0]!.bonus + r.records![0]!.interest + r.records![0]!.honey);
    s = r.state;
    while (s.phase === 'build') s = wave(s);
    expect(s.records.length).toBeGreaterThan(5);
    expect(actSiege(s, { type: 'wave' }).ok).toBe(false);
  });

  it('goes on after it is won, keeping its score and adding to it', () => {
    let s = standing(Array.from({ length: H - 2 }, (_, r) => [mid - 1, mid + 1].map((col, i) => ({ id: r * 2 + i + 1, kind: 'owl' as const, level: 2, cell: cellAt(r + 1, col) }))).flat(), { wave: SEASON_WAVES });
    s = { ...s, seedlings: 500 };
    expect(actSiege(s, { type: 'playon' }).ok).toBe(false);
    s = act(s, { type: 'wave' });
    expect(s.phase).toBe('won');
    const won = siegeScore(s).total;
    expect(won).toBe(s.wonWith);
    s = act(s, { type: 'playon' });
    expect(s).toMatchObject({ phase: 'build', endless: true, wave: SEASON_WAVES + 1 });
    expect(siegeScore(s).total).toBe(won);
    s = act(s, { type: 'wave' });
    expect(siegeScore(s).total).toBe(won + SIEGE.beyondPoints);
  });

  it('never scores a season lost above one won at the same level', () => {
    const base = newSiege('SCORES');
    const won = siegeScore({ ...base, phase: 'won', seedlings: 1, coins: 0, wave: SEASON_WAVES }).total;
    const lost = siegeScore({ ...base, phase: 'lost', seedlings: 0, coins: 9999, wave: SEASON_WAVES }).total;
    expect(lost).toBe((SEASON_WAVES - 1) * SIEGE.wavePoints);
    expect(won).toBeGreaterThan(lost);
  });

  it('is lost when the seedlings are eaten', () => {
    let s = newSiege('EMPTYS');
    while (s.phase === 'build') s = wave(s);
    expect(s.phase).toBe('lost');
    expect(s.seedlings).toBeLessThanOrEqual(0);
    expect(s.records.reduce((n, r) => n + r.eaten, 0)).toBe(SKILLS.gardener.seedlings);
  });
});

describe('the gardens', () => {
  it('are drawn evenly, with gaps on top, gates below, paired rabbit holes, and a way through', () => {
    const ids = new Set<string>();
    for (const m of MAPS) {
      expect(ids.has(m.id)).toBe(false);
      ids.add(m.id);
      const f = fieldOf(m);
      expect(m.rows.every((row) => row.length === f.w)).toBe(true);
      expect(m.rows.join('')).toMatch(/^[.#~,+123v^]*$/);
      expect(f.entries.length).toBeGreaterThan(0);
      expect(f.exits.length).toBeGreaterThan(0);
      expect(m.rows.slice(1).join('')).not.toContain('v');
      expect(m.rows.slice(0, -1).join('')).not.toContain('^');
      for (const d of ['1', '2', '3']) expect([0, 2]).toContain([...m.rows.join('')].filter((ch) => ch === d).length);
      expect(walksOf(f, new Set())).not.toBe(null);
      // Neighbours go both ways, and are a tile width apart.
      for (let c = 0; c < f.cells; c++) {
        for (const n of f.nbrs[c]!) {
          expect(f.nbrs[n]).toContain(c);
          expect(Math.hypot(f.mids[n]!.x - f.mids[c]!.x, f.mids[n]!.y - f.mids[c]!.y)).toBeCloseTo(1, 5);
        }
      }
    }
  });

  it('take a tidy maze: walls on every other row, with rock, ponds and rich soil on them, and mud and holes between', () => {
    for (const m of MAPS) {
      const f = fieldOf(m);
      expect(f.h % 2, m.id).toBe(1);
      f.terrain.forEach((t, c) => {
        const onWall = f.rowOf(c) % 2 === 1;
        if (t === 'mud' || t === 'hole') expect(onWall, `${m.id} ${t} at ${f.rowOf(c)},${f.colOf(c)}`).toBe(false);
        if (t === 'pond' || t === 'rich') expect(onWall, `${m.id} ${t} at ${f.rowOf(c)},${f.colOf(c)}`).toBe(true);
      });
      // Nearly every tile between the walls is walked.
      const between = f.terrain.filter((_, c) => f.rowOf(c) % 2 === 0).length;
      expect(tidyMazes(f, f.holes.length > 2)[0]!.way, m.id).toBeGreaterThan(between * 0.75);
    }
    for (const o of OLD_MAPS) expect(gardenOf(o.id)).toBe(MAPS.find((m) => m.id === o.of));
  }, 60_000);

  it('give hexagons six neighbours in the middle, squares four', () => {
    const hex = fieldOf('meadow');
    expect(hex.nbrs[hex.cellAt(4, 4)]).toHaveLength(6);
    expect(hex.nbrs[hex.cellAt(5, 4)]).toHaveLength(6);
    expect(kitchen.nbrs[kitchen.cellAt(4, 4)]).toHaveLength(4);
    // A whole row of brambles across the hexes, save one end, turns the way to that end.
    let s = { ...newSiege('HEXESS', 'HEXESS', 'meadow'), coins: 999 };
    for (let k = 0; k < hex.w - 1; k++) s = act(s, { type: 'plant', cell: hex.cellAt(6, k) });
    expect(walksNow(s)[0]).toContain(hex.cellAt(6, hex.w - 1));
    expect(plantBlocker(s, hex.cellAt(6, hex.w - 1))).toMatch(/block the path/);
  });

  it('refuse planting on rock, pond, mud and rabbit holes', () => {
    const at = (map: string, ch: string) => { const m = MAPS.find((x) => x.id === map)!; return m.rows.join('').indexOf(ch); };
    const s = (map: string) => ({ ...newSiege('TERRAN', 'TERRAN', map), coins: 99 });
    expect(plantBlocker(s('rockery'), at('rockery', '#'))).toMatch(/plant on rock/);
    expect(plantBlocker(s('water'), at('water', '~'))).toMatch(/pond/);
    expect(plantBlocker(s('water'), at('water', ','))).toMatch(/plant in mud/);
    expect(plantBlocker(s('warren'), at('warren', '1'))).toMatch(/rabbit hole/);
    expect(plantBlocker(s('rockery'), at('rockery', '+'))).toBe(null);
  });

  it('drop pests that step on a rabbit hole out of its partner, once, out of reach underground', () => {
    const f = fieldOf('warren');
    // With nothing planted the way misses both holes.
    expect(walkOf(f, new Set())!.some((c) => f.terrain[c] === 'hole')).toBe(false);
    // Two walls that lead the way over the low hole: pests drop in, come up at the top, and walk down again.
    const low = f.terrain.lastIndexOf('hole'), high = f.holeTo[low]!;
    expect(f.rowOf(high)).toBe(0);
    const across = (row: number, gap: number) => Array.from({ length: f.w }, (_, k) => f.cellAt(row, k)).filter((c) => c !== f.cellAt(row, gap) && f.plantable(c));
    const wall = new Set([...across(9, f.w - 1), ...across(11, 0)]);
    const walk = walkOf(f, wall)!;
    const at = walk.indexOf(low);
    expect(walk[at + 1]).toBe(high);
    expect(walk.filter((c) => c === low)).toHaveLength(2);
    expect(walk.length).toBeGreaterThan(distances(f, wall)[f.entries[0]!]! * 1.8);
    const route = groundRoute(f, walk);
    expect(route.under.filter(Boolean)).toHaveLength(1);
    // Step a slug along: for a while it is underground, out of reach.
    const w = only(standing([...wall].map((cell, i) => ({ id: i + 1, kind: 'hive' as const, level: 0, cell })), { map: 'warren' }), 'slug');
    let under = 0;
    while (!w.done) { stepWave(w); if (w.mobs[0] && isUnder(w, w.mobs[0])) under++; }
    expect(under).toBeGreaterThan(0);
    expect(w.leaked).toBe(1);
  });

  /** Every tile of `row` from one column to another that can be planted. */
  const along = (f: Field, r: number, from = 0, to = f.w - 1) => Array.from({ length: to - from + 1 }, (_, i) => f.cellAt(r, from + i)).filter((c) => f.plantable(c));

  it('let a maze shut the way on foot, so long as a rabbit hole gets pests out', () => {
    // The Old Wall: a wall right across the left side, with a hole above it and its way back below.
    const f = fieldOf('oldwall');
    let s: SiegeState = { ...newSiege('WALLED', 'WALLED', 'oldwall'), coins: 999 };
    expect(walkNow(s).some((c) => f.terrain[c] === 'hole')).toBe(false);
    const wall = along(f, 7, 0, 5);
    for (const c of wall.slice(1)) s = act(s, { type: 'plant', cell: c });
    expect(walledIn(s)).toBe(false);
    s = act(s, { type: 'plant', cell: wall[0]! });
    expect(walledIn(s)).toBe(true);
    // Under the stone, through the right side, and back.
    const out = f.cellAt(6, 0), back = f.cellAt(8, 5), walk = walkNow(s);
    expect(walk[walk.indexOf(out) + 1]).toBe(f.holeTo[out]);
    expect(walk[walk.indexOf(f.holeTo[back]!) + 1]).toBe(back);
    expect(f.exits).toContain(walk.at(-1));
    expect(groundRoute(f, walk).under.filter(Boolean)).toHaveLength(2);
    // Shutting the hole as well would leave no way out at all.
    s = act(s, { type: 'plant', cell: f.cellAt(5, 0) });
    expect(plantBlocker(s, f.cellAt(6, 1))).toMatch(/block the path completely.*rabbit hole/);
    // Taking a piece out opens the way on foot again.
    s = act(s, { type: 'sell', id: s.placed.find((p) => p.cell === wall[3])!.id });
    expect(walledIn(s)).toBe(false);
  });

  it('let The Warren be cut in two, with pests forced down either hole', () => {
    const f = fieldOf('warren'), low = f.terrain.lastIndexOf('hole'), high = f.holeTo[low]!;
    // The top left corner fenced off with a strip of its own down to the gate: the only way there is the low hole.
    const strip = new Set([...Array.from({ length: f.h - 1 }, (_, r) => f.cellAt(r, 2)).filter((c) => f.plantable(c)), ...along(f, 13, 3, f.w - 1)]);
    expect(distances(f, strip)[f.entries[0]!]).toBe(-1);
    const walk = walkOf(f, strip)!;
    expect(walk[walk.indexOf(low) + 1]).toBe(high);
    expect(walk.filter((c) => c === low)).toHaveLength(1);
    expect(f.exits).toContain(walk.at(-1));
    // Fenced so that the gate is on the low hole's side, they're forced down the high one.
    const other = new Set([...along(f, 5), f.cellAt(10, 4)]);
    const up = walkOf(f, other)!;
    expect(up[up.indexOf(high) + 1]).toBe(low);
  });

  it('send pests by the shortest hole left open when holes are the only way across', () => {
    const f = fieldOf('stream'), hole = (r: number, k: number) => f.cellAt(r, k);
    expect(distances(f, new Set())[f.entries[0]!]).toBe(-1);
    const first = (blocked: Set<number>) => walkOf(f, blocked)!.find((c) => f.holeTo[c]! >= 0);
    const one = new Set(f.nbrs[hole(0, 0)]), two = new Set([...one, ...f.nbrs[hole(2, 11)]!]);
    expect(first(new Set())).toBe(hole(0, 0));
    expect(first(one)).toBe(hole(2, 11));
    expect(first(two)).toBe(hole(6, 0));
    const ways = [new Set<number>(), one, two].map((b) => walkOf(f, b)!.length);
    expect(ways[1]).toBeGreaterThan(ways[0]! * 2);
    expect(ways[2]).toBeGreaterThan(ways[1]!);
    expect(walkOf(f, new Set([...two, ...f.nbrs[hole(6, 0)]!]))).toBe(null);
    // One plant all round is enough to keep grasshoppers out of a hole too: they never leap into one.
    expect(hopOf(f, one, 0, SIEGE.leaps)!.find((c) => f.holeTo[c]! >= 0)).toBe(hole(2, 11));
  });

  it('walk the maze three times over in Rabbit Run, when the way crosses both holes', () => {
    const f = fieldOf('rabbitrun'), t = tidyMazes(f)[0]!, walk = walkOf(f, t.blocked)!;
    expect(groundRoute(f, walk).under.filter(Boolean)).toHaveLength(2);
    const times = new Map<number, number>();
    for (const c of walk) times.set(c, (times.get(c) ?? 0) + 1);
    expect(Math.max(...times.values())).toBe(3);
  });

  it('take grasshoppers down a hole too, when neither legs nor leaps will do', () => {
    const f = fieldOf('oldwall'), thin = new Set(along(f, 7, 0, 5)), thick = new Set([...thin, ...along(f, 9, 0, 5), ...along(f, 10, 0, 5)]);
    // One plant thick: over it goes, on foot otherwise.
    expect(groundRoute(f, hopOf(f, thin, 0, 2)!).under.some(Boolean)).toBe(false);
    // The far end shut off as well: no way out for anything that can't leap.
    expect(walkOf(f, thick)).toBe(null);
    const shut = new Set([...thin, ...along(f, 5, 1, 5), ...along(f, 4, 1, 5)]);
    const hop = hopOf(f, shut, 0, 0)!, route = groundRoute(f, hop);
    expect(route.under.filter(Boolean)).toHaveLength(2);
    expect(route.leaps!.some(Boolean)).toBe(false);
    const w = only(standing([], { map: 'stream' }), 'grasshopper');
    let under = 0;
    while (!w.done) { stepWave(w); if (w.mobs[0] && isUnder(w, w.mobs[0])) under++; }
    expect(under).toBeGreaterThan(0);
  });

  it('always leave every pest a way out, whatever is planted', () => {
    for (const m of [...MAPS, ...OLD_MAPS].filter((x) => fieldOf(x).holes.length)) {
      const f = fieldOf(m);
      for (let seed = 1; seed <= 12; seed++) {
        let x = seed * 7919; const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
        const blocked = new Set<number>();
        for (let i = 0; i < f.cells * 2; i++) {
          const c = Math.floor(rnd() * f.cells);
          if (!f.plantable(c) || blocked.has(c)) continue;
          blocked.add(c);
          if (!walksOf(f, blocked)) { blocked.delete(c); continue; }
          if (i % 5) continue;
          for (const [e, way] of [...walksOf(f, blocked)!, hopOf(f, blocked, 0, SIEGE.leaps)!].entries()) {
            const why = `${m.id}, seed ${seed}, ${blocked.size} planted, way ${e}`;
            expect(way, why).not.toBe(null);
            expect(f.exits, why).toContain(way.at(-1));
            expect(way.some((c) => blocked.has(c) || !f.walkable(c)), why).toBe(false);
            // Tile to tile, or under, and each pair of holes once at most.
            const under = way.flatMap((c, i) => (i && !f.nbrs[way[i - 1]!]!.includes(c) && f.holeTo[way[i - 1]!] === c ? [Math.min(c, way[i - 1]!)] : []));
            expect(new Set(under).size, why).toBe(under.length);
            if (e < f.entries.length) expect(way.every((c, i) => !i || f.nbrs[way[i - 1]!]!.includes(c) || f.holeTo[way[i - 1]!] === c), why).toBe(true);
          }
        }
      }
    }
  });

  it('slow pests in mud, reach further from rich soil, and strike harder for water on a pond bank', () => {
    const f = fieldOf('water');
    // Mud: a slug crossing mud takes longer than the same route on lawn would.
    const walk = walkOf(f, new Set())!;
    expect(walk.some((c) => f.terrain[c] === 'mud')).toBe(true);
    const slow = runWave(only(standing([], { map: 'water' }), 'slug'));
    const len = groundRoute(f, walk).len;
    expect(slow.tick).toBeGreaterThan(Math.ceil(len / PESTS.slug.speed / SIEGE.tick) + 2);
    // Rich soil and the pond bank.
    const rich = f.terrain.indexOf('rich');
    const bank = f.terrain.findIndex((t, c) => t === 'lawn' && f.nbrs[c]!.some((n) => f.terrain[n] === 'pond') && f.rowOf(c) % 2 === 1);
    const on = (kind: DefenderId, cell = bank) => { const g = standing([{ id: 1, kind, level: 0, cell }], { map: 'water' }); return statsOf(g, g.placed[0]!); };
    expect(on('hedgehog', rich).harm).toBeCloseTo(DEFENDERS.hedgehog.levels[0]!.damage * SIEGE.richHarm);
    // A spot in the middle of a maze sees more of the way than one in the corner.
    const g = standing([...beside('bramble', 0, [2, 4])]);
    expect(pathWithin(g, cellAt(3, mid), 2)).toBeGreaterThan(pathWithin(g, cellAt(1, 0), 2));
    expect(on('frog', rich).range).toBeCloseTo(DEFENDERS.frog.levels[0]!.range + SIEGE.richReach);
    expect(on('frog').harm).toBeCloseTo(DEFENDERS.frog.levels[0]!.damage * SIEGE.pondBoost);
    expect(on('hedgehog').harm).toBe(DEFENDERS.hedgehog.levels[0]!.damage);
  });

  it('send pests in by both gaps in turn, and refuse closing either', () => {
    const f = fieldOf('twogates');
    expect(f.entries).toHaveLength(2);
    let s = newSiege('GATESS', 'GATESS', 'twogates');
    const w = runWave(startWave(s));
    expect(w.stopped + w.leaked).toBeGreaterThan(0);
    const sim = startWave(s);
    for (let i = 0; i < 200; i++) stepWave(sim);
    expect(new Set(sim.mobs.map((m) => m.entry)).size).toBe(2);
    // Wall off the left gap's corner: the last bramble that would shut it in is refused.
    s = { ...s, coins: 99 };
    const left = f.colOf(f.entries[0]!);
    for (const c of [f.cellAt(0, left - 1), f.cellAt(0, left + 1), f.cellAt(1, left - 1), f.cellAt(1, left + 1)]) s = act(s, { type: 'plant', cell: c });
    expect(plantBlocker(s, f.cellAt(1, left))).toMatch(/block one of the paths/);
  });

  it('reads older saves: before gardens as the Kitchen Garden, before levels as a Gardener', () => {
    const v2 = { ...newSiege('OLDOLD'), v: 2 } as Record<string, unknown>;
    delete v2.map;
    expect(migrateSiege(v2)).toMatchObject({ v: 7, folk: null, grafts: [], map: 'kitchen~1', skill: 'gardener', gifts: [], keeper: null });
    const v3 = { ...newSiege('OLDOLD', 'x', 'warren'), v: 3 } as Record<string, unknown>;
    for (const k of ['skill', 'gifts', 'offer', 'swaps', 'endless', 'wonWith']) delete v3[k];
    expect(migrateSiege(v3)).toMatchObject({ v: 7, folk: null, grafts: [], map: 'warren~1', skill: 'gardener', gifts: [], offer: null, swaps: 1 });
    // One from before keepers keeps everything else, and can still choose one, who has caught up a little.
    const v4 = { ...newSiege('OLDOLD', 'x', 'warren', 'master'), v: 4, wave: 9, coins: 77 } as Record<string, unknown>;
    delete v4.keeper;
    const now = migrateSiege(v4)!;
    expect(now).toMatchObject({ v: 7, folk: null, grafts: [], map: 'warren~1', skill: 'master', wave: 9, coins: 77, keeper: null });
    expect(levelOf(act(now, { type: 'keeper', kind: 'fox' }).keeper!.learned)).toBeGreaterThan(1);
    expect(migrateSiege(newSiege('NEWNEW'))).toEqual(newSiege('NEWNEW'));
    // One from before the gardens were redrawn goes on in the garden it was planted in; a new one there gets the new garden.
    const v6 = migrateSiege({ ...newSiege('OLDOLD', 'x', 'water'), v: 6, wave: 5 })!;
    expect(v6).toMatchObject({ v: 7, map: 'water~1', wave: 5 });
    expect(fieldOf(v6.map).h).toBe(17);
    expect(migrateSiege(v6)).toEqual(v6);
    expect(newSiege('NEWNEW', 'x', v6.map).map).toBe('water');
    expect(recordSeason(emptyBook(), { ...v6, phase: 'won' }).marks).toHaveProperty('water');
    expect(migrateSiege({ v: 1, placed: [] })).toBe(null);
    expect(distances(kitchen, new Set())[ENTRY]).toBe(H - 1);
  });
});

describe('the economy', () => {
  it('pays honey from beehives after each wave, more for each upgrade, and hives never strike', () => {
    let s = { ...newSiege('HONEYS'), coins: 200 };
    s = act(s, { type: 'plant', cell: kitchen.cellAt(4, 2) });
    s = act(s, { type: 'grow', id: 1, into: 'hive' });
    expect(honeyOf(s)).toBe(DEFENDERS.hive.levels[0]!.honey);
    s = act(act(s, { type: 'upgrade', id: 1 }), { type: 'upgrade', id: 1 });
    expect(honeyOf(s)).toBe(DEFENDERS.hive.levels[2]!.honey);
    expect(growthsOf(s, s.placed[0]!)).toEqual([]);
    expect(startWave(s).towers).toHaveLength(0);
    const before = s.coins;
    const r = actSiege(s, { type: 'wave' });
    expect(r.records![0]!.honey).toBe(DEFENDERS.hive.levels[2]!.honey);
    expect(r.state.coins).toBe(before + r.records![0]!.earned + r.records![0]!.bonus + r.records![0]!.interest + r.records![0]!.honey);
  });

  it('sells the Shed\'s improvements rank by rank, and each one does what it says', () => {
    let s = { ...newSiege('SHEDSS'), coins: 1000 };
    expect(interestOn({ ...s, coins: 50 })).toBe(Math.floor(50 * SHED_EFFECT.interest[0]!));
    expect(interestOn({ ...s, coins: 900 })).toBe(SHED_EFFECT.interestCap[0]);
    for (let rank = 0; rank < SHED.compost.costs.length; rank++) {
      const before = s.coins;
      s = act(s, { type: 'improve', item: 'compost' });
      expect(before - s.coins).toBe(SHED.compost.costs[rank]);
    }
    expect(improvePrice(s, 'compost')).toBe(null);
    expect(actSiege(s, { type: 'improve', item: 'compost' }).reason).toMatch(/max level/);
    expect(interestOn({ ...s, coins: 100 })).toBe(Math.min(SHED_EFFECT.interestCap[3]!, Math.floor(100 * SHED_EFFECT.interest[3]!)));
    // Thorns and the watering can reach into the wave; the cold frame into prices.
    s = act(act(s, { type: 'improve', item: 'thorns' }), { type: 'improve', item: 'can' });
    const can = standing([{ id: 1, kind: 'bramble', level: 0, cell: 40 }, { id: 2, kind: 'frog', level: 0, cell: 90 }], { shed: s.shed });
    expect(startWave(can).towers.map((t) => t.stats.harm)).toEqual([SHED_EFFECT.thorns[1], DEFENDERS.frog.levels[0]!.damage * SHED_EFFECT.harm[1]!]);
    s = act(act(s, { type: 'improve', item: 'frame' }), { type: 'improve', item: 'frame' });
    s = act(s, { type: 'plant', cell: kitchen.cellAt(4, 2) });
    s = act(s, { type: 'unlock', element: 'water' });
    const before = s.coins;
    s = act(s, { type: 'grow', id: s.placed[0]!.id, into: 'frog' });
    expect(before - s.coins).toBe(Math.ceil(DEFENDERS.frog.levels[0]!.cost * (1 - SHED_EFFECT.discount[2]!)));
  });

  it('makes sharper thorns stop a slug that plain brambles only scratch', () => {
    const lane = beside('bramble', 0, [2, 3, 4]);
    const plain = runWave(only(standing(lane, { wave: 6 }), 'slug'));
    const sharp = runWave(only(standing(lane, { wave: 6, shed: { compost: 0, thorns: 3, frame: 0, can: 0 } }), 'slug'));
    expect(plain.leaked).toBe(1);
    expect(sharp.stopped).toBe(1);
  });
});

describe('the season book', () => {
  it('keeps the best of each garden at each level, and medals for holding it', () => {
    const won: SiegeState = { ...newSiege('BOOKSS', 'x', 'warren', 'greenthumb'), phase: 'won', seedlings: 12, coins: 40, records: [{ wave: 1, eaten: 3, stopped: 1, leaked: 1, earned: 0, bonus: 0, interest: 0, honey: 0 }] };
    let book = recordSeason(emptyBook(), won);
    expect(book.marks.warren!.greenthumb).toEqual({ best: siegeScore(won).total, won: true, clean: false, beyond: 0 });
    book = recordSeason(book, { ...won, phase: 'lost', seedlings: 0, coins: 5 });
    expect(book.marks.warren!.greenthumb!.won).toBe(true);
    expect(book.marks.warren!.greenthumb!.best).toBe(siegeScore(won).total);
    book = recordSeason(book, { ...won, records: [] });
    expect(book.marks.warren!.greenthumb!.clean).toBe(true);
    expect(medals(book)).toEqual({ have: 1, of: MAPS.length * SKILL_IDS.length, clean: 1 });
    expect(bestEver(book)).toBe(siegeScore(won).total);
    // Playing on: waves held past the season.
    book = recordSeason(book, { ...won, endless: true, wonWith: 300, phase: 'lost', wave: 27 });
    expect(book.marks.warren!.greenthumb!).toMatchObject({ beyond: 6, best: 300 + Math.round(6 * SIEGE.beyondPoints * SKILLS.greenthumb.score) });
  });

  it('reads bests from before levels, and notes pests met with what comes out of them', () => {
    expect(migrateBook({ best: 240, maps: { kitchen: 240, warren: 90 } }).marks).toMatchObject({ kitchen: { gardener: { best: 240, won: false } }, warren: { gardener: { best: 90 } } });
    expect(migrateBook({ best: 120 }).marks.kitchen!.gardener!.best).toBe(120);
    expect(migrateBook(null)).toEqual(emptyBook());
    const book = meet(emptyBook(), ['caterpillar', 'greatSnail']);
    expect([...book.met].sort()).toEqual(['caterpillar', 'greatSnail', 'moth', 'slug', 'snail']);
    expect(migrateBook(JSON.parse(JSON.stringify(book)))).toEqual(book);
    expect(meet(book, ['slug'])).toBe(book);
  });

  it('gives each day its own season, the same for everyone', () => {
    expect(dailySeason('2026-12-24')).toEqual(dailySeason('2026-12-24'));
    const days = Array.from({ length: 28 }, (_, i) => dailySeason(`2027-01-${String(i + 1).padStart(2, '0')}`));
    expect(new Set(days.map((d) => d.map)).size).toBeGreaterThan(4);
    expect(new Set(days.map((d) => d.skill)).size).toBe(2);
    const s: SiegeState = { ...newSiege(days[0]!.seed, 'x', days[0]!.map, days[0]!.skill, '2027-01-01'), phase: 'won' };
    expect(recordSeason(emptyBook(), s).days['2027-01-01']).toBe(siegeScore(s).total);
  });
});

describe('folk', () => {
  /** A season with a folk, every branch open and coins to spare. */
  const led = (folk: keyof typeof FOLK, more: Partial<SiegeState> = {}): SiegeState =>
    ({ ...newSiege('FOLKS', 'x', 'kitchen', 'gardener', undefined, FOLK[folk].keeper ?? 'fox', folk), coins: 5000, elements: [...FOLK[folk].branches], ...more });
  const at = (kind: DefenderId, cell: number, level = 0, more: Partial<Standing> = {}): Standing => ({ id: cell + 1, kind, level, cell, ...more });
  const placed = (l: Standing[]) => l.map((p) => ({ ...p, spent: 0 }));
  const c = kitchen.cellAt(5, 3);

  it('each have a tree of their own: three branches, thirteen defenders, two pairs of grafts a branch', () => {
    for (const f of FOLK_IDS) {
      const mine = (Object.keys(DEFENDERS) as DefenderId[]).filter((k) => DEFENDERS[k].elements.some((e) => FOLK[f].branches.includes(e)));
      const tiers = [1, 2, 3, 4].map((t) => mine.filter((k) => DEFENDERS[k].tier === t).length);
      expect(tiers).toEqual(f === 'wild' ? [4, 10, 4, 1] : [3, 6, 3, 1]);
      for (const b of FOLK[f].branches) {
        expect(BRANCHES[b].folk).toBe(f);
        for (const t of [0, 1] as const) expect(graftsOf(b, t)).toHaveLength(2);
      }
      // Something in every folk's first tier reaches flyers with double harm, and something goes through armour.
      const starts = FOLK[f].branches.map((b) => DEFENDERS[BRANCHES[b].defender]);
      expect(starts.some((d) => d.air === 'double')).toBe(true);
      expect(starts.some((d) => d.pierce)).toBe(true);
    }
    expect(new Set(GRAFTS.map((g) => g.id)).size).toBe(GRAFTS.length);
  });

  it('are chosen after a keeper and before a branch, each by their own keeper', () => {
    const s = newSiege('FOLKS');
    expect(actSiege(s, { type: 'folk', folk: 'dusk' }).reason).toMatch(/Only Vesper/);
    const v = act(s, { type: 'keeper', kind: 'fox' });
    expect(act(v, { type: 'folk', folk: 'wild' }).folk).toBe('wild');
    const d = act(act(v, { type: 'folk', folk: 'dusk' }), { type: 'unlock', element: 'shadow' });
    expect(d).toMatchObject({ folk: 'dusk', elements: ['shadow'] });
    expect(actSiege(d, { type: 'folk', folk: 'wild' }).ok).toBe(false);
    expect(actSiege({ ...d, coins: 99 }, { type: 'unlock', element: 'water' }).ok).toBe(false);
    // Unlocking a branch chooses its folk; an element, the Wild Garden.
    expect(act(v, { type: 'unlock', element: 'glow' }).folk).toBe('dusk');
    expect(act(v, { type: 'unlock', element: 'sun' }).folk).toBe('wild');
  });

  it('grow up their trees: a fork, a great defender with a second branch, and one legend with all three', () => {
    const top = (kind: DefenderId, elements = FOLK.burrow.branches.slice()) => growthsOf({ folk: 'burrow', elements, placed: [] }, { kind, level: 2 });
    expect(top('shrew').map((g) => g.into).sort()).toEqual(['stoat', 'weasel']);
    expect(growthsOf({ folk: 'burrow', elements: ['teeth'], placed: [] }, { kind: 'shrew', level: 1 })).toEqual([]);
    expect(top('stoat')).toMatchObject([{ into: 'wolverine', open: true }]);
    expect(top('stoat', ['teeth'])).toMatchObject([{ into: 'wolverine', open: false, lock: '2 branches' }]);
    expect(top('wolverine')).toMatchObject([{ into: 'bear', open: true }]);
    expect(top('wolverine', ['teeth', 'paws'])[0]!.open).toBe(false);
    expect(growthsOf({ folk: 'wild', elements: ['water', 'earth', 'air', 'sun'], placed: [{ kind: 'whitestag' }] }, { kind: 'heron', level: 2 })).toMatchObject([{ into: 'whitestag', open: false, taken: true }]);
    // All the way up, from a bramble to the bear.
    let s = act(led('burrow'), { type: 'plant', cell: c, into: 'shrew' });
    const up = () => { for (let i = 0; i < 2; i++) s = act(s, { type: 'upgrade', id: 1 }); };
    for (const into of ['weasel', 'wolverine', 'bear'] as const) { up(); s = act(s, { type: 'grow', id: 1, into }); }
    expect(s.placed[0]).toMatchObject({ kind: 'bear', level: 0 });
  });

  it('take grafts: one of each two, in order, on every defender of the branch', () => {
    let s = led('burrow', { placed: placed([at('shrew', c, 2), at('rabbit', c + 1, 2)]) });
    expect(actSiege(s, { type: 'graft', graft: 'frenzy' }).reason).toMatch(/first two/);
    const before = statsOf(s, s.placed[0]!), kick = statsOf(s, s.placed[1]!);
    expect(before.pierce).toBe(false);
    s = act(s, { type: 'graft', graft: 'sharpteeth' });
    expect(s.coins).toBe(5000 - 22);
    expect(statsOf(s, s.placed[0]!)).toMatchObject({ pierce: true });
    expect(statsOf(s, s.placed[1]!)).toEqual(kick);
    expect(actSiege(s, { type: 'graft', graft: 'litters' }).ok).toBe(false);
    s = act(s, { type: 'graft', graft: 'frenzy' });
    expect(statsOf(s, s.placed[0]!).harm).toBeGreaterThan(before.harm * 1.5);
    // A hybrid takes the grafts of both its elements.
    const w = led('wild', { placed: placed([at('toad', c, 2)]), grafts: ['longtongues', 'taproots'] });
    const plain = statsOf({ ...w, grafts: [] }, w.placed[0]!), both = statsOf(w, w.placed[0]!);
    expect(both.targets).toBe(plain.targets + 1);
    expect(both.range).toBeCloseTo(plain.range + 0.9);
    // Every graft changes something about its branch's defenders, or a rule of the whole garden's.
    for (const g of GRAFTS) if (!['longdusk'].includes(g.id)) {
      const mine = (Object.keys(DEFENDERS) as DefenderId[]).filter((k) => DEFENDERS[k].elements.includes(g.branch));
      expect(mine.some((k) => JSON.stringify(strikeOf(k, 2, [g.id])) !== JSON.stringify(strikeOf(k, 2))), g.id).toBe(true);
    }
  });

  it('each play by a rule of their own', () => {
    const harm = (s: SiegeState, i = 0) => statsOf(s, s.placed[i]!).harm;
    // The Burrow: kin side by side.
    const alone = led('burrow', { placed: placed([at('shrew', c)]) }), row = led('burrow', { placed: placed([at('shrew', c), at('weasel', c + 1), at('rabbit', c - 1)]) });
    expect(harm(row)).toBeCloseTo(harm(alone) * (1 + RULE.kin));
    // The Dusk: every third wave at night, the last one too.
    const dusk = led('dusk', { placed: placed([at('cat', c)]) });
    expect([1, 2, 3, 4, 5, 20].filter((w) => isNight(dusk, w))).toEqual([2, 5, 20]);
    expect(harm({ ...dusk, wave: 2 })).toBeCloseTo(harm({ ...dusk, wave: 3 }) * (1 + RULE.night.harm));
    expect(harm({ ...dusk, wave: 3, grafts: ['longdusk'] })).toBeCloseTo(harm({ ...dusk, wave: 3 }) * (1 + RULE.night.harm / 2));
    expect(isNight(led('wild'), 2)).toBe(false);
    // The Flock: a bird flies to a bramble for nothing, and the bramble takes its place.
    const flock = led('flock', { placed: placed([at('wren', c), at('bramble', c + 2)]) });
    const flown = act(flock, { type: 'move', id: c + 1, cell: c + 2 });
    expect(flown.placed.map((p) => [p.kind, p.cell])).toEqual([['wren', c + 2], ['bramble', c]]);
    expect(flown.coins).toBe(flock.coins);
    expect(actSiege(flock, { type: 'move', id: c + 1, cell: c + 4 }).ok).toBe(false);
    expect(actSiege(alone, { type: 'move', id: c + 1, cell: c + 2 }).ok).toBe(false);
    // The Undergrowth: harder for every wave it has stood, up to a point.
    const old = (waves: number) => led('grove', { placed: placed([at('sundew', c, 0, { waves })]) });
    expect(harm(old(4))).toBeCloseTo(harm(old(0)) * (1 + 4 * RULE.roots.each));
    expect(harm(old(40))).toBeCloseTo(harm(old(0)) * (1 + RULE.roots.most));
    expect(act({ ...old(2), wave: 1 }, { type: 'wave' }).placed[0]!.waves).toBe(3);
  });

  it('lift one another with songs and light, only the best of each kind unless they sing in harmony', () => {
    const s = led('flock', { placed: placed([at('swallow', c), at('blackbird', c + 1, 2), at('wren', c - 1, 2)]) }), alone = { ...s, placed: s.placed.slice(0, 1) };
    const harm = (x: SiegeState) => statsOf(x, x.placed[0]!).harm / statsOf(alone, alone.placed[0]!).harm;
    expect(harm(s)).toBeCloseTo(1.55);
    expect(harm({ ...s, grafts: ['harmony'] })).toBeCloseTo(1.55 + 0.1);
  });

  /** A wave of what's listed only, against defenders beside the straight way. */
  const against = (folk: keyof typeof FOLK, team: Standing[], wave: number, ...k: PestId[]) => {
    const w = startWave({ ...led(folk, { placed: placed(team), wave }), keeper: null });
    w.queue = k.map((kind, i) => ({ tick: i * 8, kind, wave, giant: false }));
    return w;
  };
  const by = (row: number) => kitchen.cellAt(row, Math.floor(kitchen.w / 2) - 1);

  it('strike in ways of their own: lines, pools, marks, finishing blows, coins and spreading poison', () => {
    const run = (w: WaveSim, each: (w: WaveSim) => void) => { while (!w.done) { stepWave(w); each(w); } return w; };
    // A boar's charge harms every pest in its line at once.
    let most = 0;
    run(against('burrow', [at('boar', kitchen.cellAt(2, Math.floor(kitchen.w / 2)), 0)].map((p) => ({ ...p, cell: by(3) })), 20, 'snail', 'snail', 'snail'), (w) => { most = Math.max(most, w.mobs.filter((m) => m.hurt === w.tick - 1).length); });
    expect(most).toBeGreaterThan(1);
    // An ink cap leaves pools, and what walks in them slows.
    let pools = 0, slowed = false;
    run(against('grove', [at('inkcap', by(4), 2)], 6, 'snail', 'snail'), (w) => { pools = Math.max(pools, w.patches.length); slowed ||= w.mobs.some((m) => m.slowUntil > w.tick && m.slow <= 0.6); });
    expect(pools).toBeGreaterThan(0);
    expect(slowed).toBe(true);
    // A glow-worm's light marks.
    let marked = false;
    run(against('dusk', [at('glowworm', by(4), 2)], 6, 'snail'), (w) => { marked ||= w.mobs.some((m) => m.markUntil > w.tick && m.mark > 0.2); });
    expect(marked).toBe(true);
    // A rat pays for what it stops.
    const rat = run(against('dusk', [at('rat', by(4), 2), at('rat', by(6), 2), at('rat', by(8), 2)], 2, 'slug', 'slug', 'slug', 'slug'), () => undefined);
    expect(rat.earned).toBeGreaterThan(rat.stopped * PESTS.slug.bounty);
    // Poison never takes more each second than its striker could.
    const big = against('grove', [at('flyagaric', by(4), 2)], 20, 'greatSnail');
    run(big, (w) => { for (const m of w.mobs) if (m.venomUntil > w.tick) expect(m.venomMost).toBeLessThanOrEqual(w.towers[0]!.stats.harm * SIEGE.venomMost + 1e-6); });
  });

  it('play whole seasons the same way every time, and count what each has held', () => {
    for (const f of FOLK_IDS) {
      let s = led(f, { coins: 60, elements: [] });
      s = act(s, { type: 'unlock', element: FOLK[f].branches[0]! });
      for (const r of [2, 4, 6, 8]) s = act(s, { type: 'plant', cell: by(r), into: BRANCHES[FOLK[f].branches[0]!].defender });
      const twice = [0, 1].map(() => { let x = s; for (let i = 0; i < 4 && x.phase === 'build'; i++) x = act(x.offer ? act(x, { type: 'gift', gift: x.offer[0]! }) : x, { type: 'wave' }); return x; });
      expect(twice[0]).toEqual(twice[1]);
    }
    const won = { ...led('dusk'), phase: 'won' as const, skill: 'greenthumb' as const };
    const book = recordSeason(recordSeason(emptyBook(), won), { ...won, skill: 'sprout' });
    expect(book.folk.dusk).toEqual({ held: 2, at: 'greenthumb' });
    const d = dailySeason('2026-12-25');
    expect(FOLK[d.folk].keeper === null || FOLK[d.folk].keeper === d.keeper).toBe(true);
  });

  it('offer only the gifts a folk can use, and older seasons are the Wild Garden\'s', () => {
    for (const f of FOLK_IDS) for (let i = 0; i < 40; i++) for (const id of offerFor({ ...led(f), seed: `S${i}` })) expect([undefined, f]).toContain(GIFTS[id].folk);
    const v5 = { ...newSiege('OLDOLD'), v: 5, elements: ['water'], wave: 6 } as Record<string, unknown>;
    delete v5.folk; delete v5.grafts;
    expect(migrateSiege(v5)).toMatchObject({ v: 7, folk: 'wild', grafts: [], elements: ['water'], wave: 6 });
    // One where nothing's been chosen yet can still choose.
    expect(migrateSiege({ ...v5, elements: [], wave: 1 })!.folk).toBe(null);
  });
});

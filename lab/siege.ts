/**
 * Garden Siege's balance lab: bots play whole seasons in each garden at each level, and the report says
 * how far each gets and how many seedlings it keeps. Seasons differ by seed (their waves and gifts), and
 * take turns at which element they start from.
 *
 *   npx tsx lab/siege.ts [seasons] [-v] [--maps kitchen,warren] [--levels gardener] [--bots Mazer,Plain] [--economy] [--keepers] [--keeper fox] [--skills left]
 *
 *  - Mazer walls the garden with brambles across every other row, the gap at alternate ends, so pests
 *    walk back and forth; it unlocks what the next waves call for, grows the brambles that reach the
 *    most of the way into defenders (beside companions, all else equal), upgrades them, grows the best
 *    into hybrids and elders, keeps two beehives, buys the Shed's improvements and picks a useful gift.
 *    It never uses its powers or calls a wave early, so a player has those in hand.
 *  - Hands is Mazer with both powers used well enough: Acorns on a crowd or a pest nearly home, rain on
 *    whatever is furthest along.
 *  - Keen is Hands that tries things out: before each wave it plays the coming waves ahead in its head
 *    for each thing it could buy, and buys what stops the most. It stands in for a very good player.
 *  - Every bot but Idle keeps a keeper, taking turns at which: posted on the path where the defenders reach
 *    the most (Pip where the most of them hear her), learning the left or right skill by turns. Only Hands and
 *    Keen use the keeper's call. --folk dusk plays that folk with its keeper; --folks compares all five,
 *    and --table does it over every garden at once.
 *    Every bot buys grafts once its walls stand, birds fly to better brambles, and kin are planted together. --keeper badger (or none) fixes which; --keepers compares all four and none.
 *  - Brambles builds the same maze and grows nothing; Plain grows the same defenders beside the
 *    straight way down, with no maze; Idle plants nothing.
 *  - With --economy, Mazer's ways with coins are compared: no investing at all, Mazer's own, a greedy
 *    one (six hives first), and one leaning on each improvement in the Shed.
 */
import { DEFENDERS, type DefenderId, type Element, ELEMENT_IDS, GIFT_IDS, type GiftId, PESTS, POWERS, SEASON, SHED_EFFECT, SHED_IDS, SIEGE, SKILLS, SKILL_IDS, type ShedId, type SkillId } from '../src/content/siege';
import { KEEPER, KEEPERS, KEEPER_IDS, type KeeperId } from '../src/content/keepers';
import { MAPS } from '../src/content/siege-maps';
import { choiceOf, levelOf, traitsOf } from '../src/core/siege/keeper';
import { tidyMazes } from './mazes';
import { type Field, type Pt, airRoute, fieldOf, pointAt, walksOf } from '../src/core/siege/field';
import {
  type SiegeAction, type SiegeState, actSiege, costOf, fieldNow, folkOf, graftAt, graftPrice, growthsOf, improvePrice, maxLevel, newSiege, plantBlocker, siegeScore, startWave, finishWave, unlockPrice, walksNow,
} from '../src/core/siege/run';
import { type WaveMove, type WaveSim, biteOf, callReady, canStand, isUnder, mobAt, moveNow, powerReady, routeFor, runWave, stepWave } from '../src/core/siege/sim';
import { companionsOf, kinOf } from '../src/core/siege/stats';
import { BRANCHES, FOLK, FOLK_IDS, type FolkId, RULE, graftById, graftsOf } from '../src/content/siege-folk';
import { waveOf } from '../src/core/siege/waves';
import { stream } from '../src/core/rng';

const args = process.argv.slice(2);
const flag = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
/** --set SIEGE.crossing=0.6,PESTS.moth.hp=5 tries other numbers without editing the content. */
for (const [path, v] of (flag('--set')?.split(',') ?? []).map((x) => x.split('=') as [string, string])) {
  const keys = path.split('.'), last = keys.pop()!, roots: Record<string, unknown> = { SIEGE, PESTS, KEEPER, KEEPERS, SKILLS, SEASON, DEFENDERS, MAPS };
  const at = keys.reduce<Record<string, unknown>>((o, k) => (o as Record<string, Record<string, unknown>>)[k]!, roots);
  if (!at || !(last in at)) throw new Error(`no number called ${path}`);
  at[last] = v.includes('/') ? v.split('/').map(Number) : Number(v);
}
const seasons = Number(args.find((a) => /^\d+$/.test(a)) ?? 4);
const verbose = args.includes('-v');

/** The walls a mazer builds in a garden: the tidy maze with the longest way (lab/mazes.ts), wall by wall from the top. Half of them, for a sloppy one. */
const plans = new Map<string, number[][]>();
export function wallsOf(f: Field, half = false): number[][] {
  let best = plans.get(f.map.id);
  if (!best) { best = tidyMazes(f)[0]!.walls; plans.set(f.map.id, best); }
  if (!half) return best;
  // Every other line, whole: where rock cuts a line in two, its pieces stay or go together.
  const last = (w: number[]) => w[w.length - 1]!, across = f.rowOf(last(best[1]!)) === f.rowOf(best[1]![0]!);
  const line = (w: number[]) => (across ? f.rowOf(last(w)) : f.colOf(last(w))), lines = [...new Set(best.map(line))];
  return best.filter((w) => lines.indexOf(line(w)) % 2 === 0);
}

/** Tiles beside each gap's straight way down, for a garden with no maze. */
function besideOf(f: Field): number[] {
  const walks = walksOf(f, new Set())!;
  const on = new Set(walks.flat());
  const out = new Set<number>();
  for (const c of on) for (const n of f.nbrs[c]!) if (!on.has(n) && f.plantable(n)) out.add(n);
  return [...out].sort((a, b) => a - b);
}

const airPts = new Map<string, Pt[]>();
function airOf(f: Field): Pt[] {
  let pts = airPts.get(f.map.id);
  if (!pts) {
    pts = f.entries.flatMap((_, e) => { const r = airRoute(f, e); return Array.from({ length: 30 }, (_, i) => pointAt(r, (r.len * i) / 29)); });
    airPts.set(f.map.id, pts);
  }
  return pts;
}

/** Roughly what a defender does each second to whatever it reaches, for choosing what to upgrade. */
function power(kind: DefenderId, level: number): number {
  const l = DEFENDERS[kind].levels[level]!, lifts = [l.heartens, l.hastens, l.stretches].reduce((n, a) => n + (a?.by ?? 0), 0);
  return (l.damage / l.every) * (l.splash ? 2.2 : 1) * Math.min(3, l.targets ?? 1) * (1 + 0.6 * (l.leaps ?? 0)) * (1 + 0.6 * (l.ramps?.most ?? 0)) * (l.nth ? 1 + (l.nth.times - 1) / l.nth.n : 1) * (l.line ? 2 : 1)
    * (1 + (l.stun ?? 0) / l.every) * (1 + (l.mark?.more ?? 0)) * (2 - (l.slow ?? 1)) + (l.patch ? l.patch.harm * 3 : 0) + (l.venom ? l.venom.share * 400 : 0) + (l.rouses?.harm ?? 0) * 2 + lifts * 40;
}
/** What an upgrade adds for each coin, where the defender stands. */
const worthOf = (s: SiegeState, p: { kind: DefenderId; level: number; cell: number }) =>
  ((power(p.kind, p.level + 1) - power(p.kind, p.level)) * coverage(s, p.kind, p.cell, p.level + 1)) / costOf(p.kind, p.level + 1, s);

/** Sorts by a worth worked out once for each, the greatest first. */
const byWorth = <T>(l: T[], worth: (x: T) => number): T[] => l.map((x) => ({ x, w: worth(x) })).sort((a, b) => b.w - a.w).map((o) => o.x);

/** How much of the pests' ways a defender of this kind on `cell` would reach. */
export function coverage(s: SiegeState, kind: DefenderId, cell: number, level = 0): number {
  const f = fieldNow(s);
  const def = DEFENDERS[kind], r = def.levels[level]!.range + (f.terrain[cell] === 'rich' ? SIEGE.richReach : 0), at = f.mids[cell]!;
  let n = 0;
  // Pests are twice as long in mud.
  for (const walk of walksNow(s)) for (const c of walk) { const p = f.mids[c]!; if (Math.hypot(p.x - at.x, p.y - at.y) <= r) n += f.terrain[c] === 'mud' ? 1.8 : 1; }
  // Moles soon to come only show themselves along the straight line, to what strikes on the ground.
  if (kind !== 'marigold' && [0, 1, 2].some((i) => s.wave + i <= 20 && kindsOf(s, s.wave + i).includes('mole'))) for (const p of airOf(f)) if (Math.hypot(p.x - at.x, p.y - at.y) <= r) n += 0.4;
  if (def.air !== 'no') {
    // Flight lines already watched count for less, so a garden with two gaps gets both lines covered.
    const watchers = s.placed.filter((p) => p.cell !== cell && p.kind !== 'bramble' && DEFENDERS[p.kind].air !== 'no' && DEFENDERS[p.kind].levels[p.level]!.damage > 0)
      .map((p) => ({ at: f.mids[p.cell]!, r: DEFENDERS[p.kind].levels[p.level]!.range }));
    for (const p of airOf(f)) {
      if (Math.hypot(p.x - at.x, p.y - at.y) > r) continue;
      const watched = watchers.filter((w) => Math.hypot(p.x - w.at.x, p.y - w.at.y) <= w.r).length;
      n += (def.air === 'double' ? 0.6 : 0.3) / (1 + watched);
    }
  }
  // Good ground is worth as much again as it adds.
  if (kind !== 'bramble' && f.terrain[cell] === 'rich') n *= SIEGE.richHarm;
  if (def.elements.includes('water') && f.nbrs[cell]!.some((x) => f.terrain[x] === 'pond')) n *= SIEGE.pondBoost;
  return n;
}

const act = (s: SiegeState, a: SiegeAction) => { const r = actSiege(s, a); return r.ok ? r.state : s; };

const kindsOf = (s: SiegeState, wave: number) => waveOf(s, wave).map((g) => g.kind);
const flying = (k: ReturnType<typeof kindsOf>[number]): boolean => PESTS[k].moves === 'flies' || (!!PESTS[k].child && flying(PESTS[k].child!.kind));
const armoured = (k: ReturnType<typeof kindsOf>[number]) => PESTS[k].armour >= 1 || !!PESTS[k].shields;
const startOf = (s: SiegeState) => { const b = folkOf(s).branches; return b[Number(s.seed.slice(3)) % b.length]!; };

const reachesAir = (e: Element) => ({ no: 0, yes: 1, double: 2 })[DEFENDERS[BRANCHES[e].defender].air];
const piercing = (e: Element) => DEFENDERS[BRANCHES[e].defender].pierce;
/** A folk's branches that can deal with something, the best first. */
const airBranches = (s: SiegeState) => folkOf(s).branches.filter(reachesAir).sort((a, b) => reachesAir(b) - reachesAir(a));
const armourBranches = (s: SiegeState) => folkOf(s).branches.filter(piercing);
function elementsFor(s: SiegeState, wave: number): Element[] {
  const kinds = kindsOf(s, wave);
  // Each season starts from a different element (LAB0 water, LAB1 earth, ...).
  const out: Element[] = [startOf(s)];
  if (kinds.some(flying) && !s.elements.some(reachesAir)) out.push(airBranches(s)[0]!);
  if (kinds.some(armoured) && !s.elements.some(piercing) && armourBranches(s)[0]) out.push(armourBranches(s)[0]!);
  if (wave >= 12 && s.elements.length < 3 && !s.gifts.includes('purestrain')) out.push(...folkOf(s).branches.filter((e) => !s.elements.includes(e)).slice(0, 1));
  return [...new Set(out)];
}

function counters(s: SiegeState, wave: number): DefenderId | null {
  const kinds = kindsOf(s, wave);
  const count = (ok: (k: DefenderId) => boolean) => s.placed.filter((p) => ok(p.kind) && DEFENDERS[p.kind].levels[p.level]!.damage > 0).reduce((n, p) => n + 1 + p.level, 0);
  if (kinds.some(flying) && count((k) => DEFENDERS[k].air !== 'no' && k !== 'bramble') < 4 + wave * 0.8) {
    const e = airBranches(s).find((x) => s.elements.includes(x));
    if (e) return BRANCHES[e].defender;
  }
  if (kinds.some(armoured) && count((k) => DEFENDERS[k].pierce) < 3 + wave / 2) {
    const e = armourBranches(s).find((x) => s.elements.includes(x));
    if (e) return BRANCHES[e].defender;
  }
  return null;
}

function wanted(s: SiegeState): DefenderId | null {
  const have = (k: DefenderId) => s.placed.filter((p) => DEFENDERS[p.kind].elements.includes(DEFENDERS[k].elements[0]!)).length;
  return s.elements.map((e) => BRANCHES[e].defender).sort((a, b) => have(a) - have(b))[0] ?? null;
}

/** Set while the careless bot builds: it takes any bramble, not the one that reaches the most. */
let careless = false;
function bestBramble(s: SiegeState, kind: DefenderId, worst = false): number | null {
  if (careless && !worst) { const free = s.placed.filter((p) => p.kind === 'bramble'); return free.length ? stream(s.seed, `careless:${s.wave}:${free.length}:${s.coins}`).pick(free).id : null; }
  let best: number | null = null, bestN = worst ? Infinity : -1;
  for (const p of s.placed) {
    if (p.kind !== 'bramble') continue;
    const n = coverage(s, kind, p.cell) * (worst ? 1 : 1 + SIEGE.companion * companionsOf(s, kind, p.cell).length + RULE.kin * kinOf(s, kind, p.cell));
    if (worst ? n < bestN : n > bestN) { bestN = n; best = p.id; }
  }
  return best;
}

/**
 * How a bot treats coins: beehives to keep, the improvements it buys and in what order and from when,
 * and from which wave (if any), and up to which, it banks enough coins to earn the most interest.
 */
interface Economy { hives: number; hivesBy: number; shed: ShedId[]; shedFrom: number; reserve: number; saveFrom?: number; saveTo?: number }
const ECONOMIES: Record<string, Economy> = {
  none: { hives: 0, hivesBy: 99, shed: [], shedFrom: 99, reserve: 0 },
  mazer: { hives: 2, hivesBy: 3, shed: ['frame', 'can', 'thorns', 'frame', 'can', 'can'], shedFrom: 6, reserve: 25 },
  greedy: { hives: 6, hivesBy: 2, shed: ['compost', 'compost', 'compost'], shedFrom: 2, reserve: 0 },
  compost: { hives: 0, hivesBy: 99, shed: ['compost', 'compost', 'compost'], shedFrom: 3, reserve: 0 },
  thorns: { hives: 0, hivesBy: 99, shed: ['thorns', 'thorns', 'thorns'], shedFrom: 4, reserve: 0 },
  frame: { hives: 0, hivesBy: 99, shed: ['frame', 'frame', 'frame'], shedFrom: 4, reserve: 0 },
  'saver@5': { hives: 0, hivesBy: 99, shed: ['compost', 'compost', 'compost'], shedFrom: 4, reserve: 0, saveFrom: 5 },
  'saver@11': { hives: 2, hivesBy: 3, shed: ['compost', 'compost', 'can'], shedFrom: 8, reserve: 0, saveFrom: 11 },
  'saver@15': { hives: 2, hivesBy: 3, shed: ['can', 'compost', 'compost'], shedFrom: 8, reserve: 0, saveFrom: 15 },
  'banker@4-9': { hives: 2, hivesBy: 3, shed: ['frame', 'can', 'thorns', 'frame', 'can', 'can'], shedFrom: 6, reserve: 25, saveFrom: 4, saveTo: 9 },
  'banker@6-10': { hives: 2, hivesBy: 3, shed: ['frame', 'can', 'thorns', 'frame', 'can', 'can'], shedFrom: 6, reserve: 25, saveFrom: 6, saveTo: 10 },
  can: { hives: 0, hivesBy: 99, shed: ['can', 'can', 'can'], shedFrom: 6, reserve: 0 },
  hives: { hives: 3, hivesBy: 3, shed: [], shedFrom: 99, reserve: 0 },
};

/** Gifts in the order a mazer likes them, when it can use them. */
const LIKES: GiftId[] = ['companions', 'kinship', 'newmoon', 'leafmould', 'oldhands', 'pruning', 'mulch', 'nightshade', 'firstlight', 'vigour', 'whetstone', 'heatwave', 'tailwind', 'spring', 'barbs', 'tangle', 'scarecrow', 'duck', 'hawthorn',
  'windfall', 'honeyflow', 'gleaning', 'seedbank', 'wildflowers', 'boots', 'tales', 'tea', 'thrift', 'oak', 'scion', 'thermals', 'purestrain'];
const pickGift = (s: SiegeState): SiegeState => (s.offer ? act(s, { type: 'gift', gift: s.offer.slice().sort((a, b) => LIKES.indexOf(a) - LIKES.indexOf(b))[0]! }) : s);

/** The Flock: birds fly to brambles that see a good deal more of the pests' ways. */
function resettle(s: SiegeState): SiegeState {
  if (s.folk !== 'flock') return s;
  for (const p of s.placed.filter((x) => x.kind !== 'bramble' && x.kind !== 'hive')) {
    const id = bestBramble(s, p.kind);
    const to = s.placed.find((x) => x.id === id);
    if (to && coverage(s, p.kind, to.cell, p.level) > 1.2 * coverage(s, p.kind, p.cell, p.level)) s = act(s, { type: 'move', id: p.id, cell: to.cell });
  }
  return s;
}

/** The next graft worth having: on the branch with the most defenders, one side or the other by the season and the branch. */
function graftFor(s: SiegeState, side: string | undefined): string | null {
  const on = (e: Element) => s.placed.reduce((n, p) => n + (DEFENDERS[p.kind].elements.includes(e) ? DEFENDERS[p.kind].tier * (1 + p.level) : 0), 0);
  const free = s.elements.flatMap((e) => ([0, 1] as const).filter((t) => !graftAt(s, e, t) && (t === 0 || graftAt(s, e, 0))).slice(0, 1).map((t) => ({ e, t, worth: on(e) / graftPrice(s, t) })))
    .filter((x) => on(x.e) >= 8 * (x.t + 1)).sort((a, b) => b.worth - a.worth)[0];
  if (!free) return null;
  const n = Number(s.seed.slice(3)) + folkOf(s).branches.indexOf(free.e) + free.t;
  return graftsOf(free.e, free.t)[side === 'left' ? 0 : side === 'right' ? 1 : Math.floor(n / 2 + n) % 2]!.id;
}

function build(s: SiegeState, kind: 'maze' | 'plain' | 'brambles' | 'half', eco: Economy): SiegeState {
  s = resettle(pickGift(s));
  const f = fieldNow(s);
  const walls = wallsOf(f, kind === 'half');
  const spots = kind === 'plain' ? besideOf(f) : walls.flat();
  const grows = kind !== 'brambles';
  let planted = 0;
  for (let guard = 0; guard < 600; guard++) {
    const price = unlockPrice(s);
    if (grows && price !== null) {
      const now = elementsFor(s, s.wave).find((e) => !s.elements.includes(e));
      if (now && s.coins >= price) { s = act(s, { type: 'unlock', element: now }); continue; }
    }
    const need = grows ? counters(s, s.wave) : null;
    if (need) {
      if (s.coins < costOf(need, 0, s)) break;
      const id = bestBramble(s, need);
      if (id !== null) { s = act(s, { type: 'grow', id, into: need }); continue; }
    }
    // Beehives, on the brambles reaching least of the way, by the wave the bot means to have them.
    const hives = s.placed.filter((p) => p.kind === 'hive').length;
    if (hives < eco.hives && s.wave >= eco.hivesBy && s.coins >= costOf('hive', 0, s)) {
      const id = bestBramble(s, 'frog', true);
      if (id !== null) { s = act(s, { type: 'grow', id, into: 'hive' }); continue; }
    }
    const later = grows && price !== null && elementsFor(s, s.wave + 1).some((e) => !s.elements.includes(e)) ? price : 0;
    // A saver keeps back the coins that earn the most interest.
    const bank = eco.saveFrom !== undefined && s.wave >= eco.saveFrom && s.wave <= (eco.saveTo ?? Infinity) ? SHED_EFFECT.interestCap[s.shed.compost]! / SHED_EFFECT.interest[s.shed.compost]! : 0;
    const spare = s.coins - later - bank;
    // The Shed, in the bot's order, once it can spare the coins.
    const bought = SHED_IDS.reduce((n, id) => n + s.shed[id], 0);
    const item = eco.shed[bought];
    if (item && s.wave >= eco.shedFrom) {
      const cost = improvePrice(s, item);
      if (cost !== null && spare >= cost + eco.reserve) { s = act(s, { type: 'improve', item }); continue; }
    }
    // A graft, once a branch has enough defenders on it to be worth one.
    if (grows && s.wave >= 5) {
      const g = graftFor(s, flag('--grafts'));
      if (g && flag('--grafts') !== 'none' && spare >= graftPrice(s, graftById(g)!.tier) + 6) { s = act(s, { type: 'graft', graft: g }); continue; }
    }
    const grown = s.placed.filter((p) => p.kind !== 'bramble' && p.kind !== 'hive').length;
    const built = walls.filter((wall) => wall.every((c) => s.placed.some((p) => p.cell === c))).length;
    const want = grows ? wanted(s) : null;
    const first = kind === 'maze' || kind === 'half' ? walls[0]!.find((c) => !s.placed.some((p) => p.cell === c) && !plantBlocker(s, c)) : undefined;
    const up = byWorth(s.placed.filter((p) => p.kind !== 'bramble' && p.kind !== 'hive' && p.level < maxLevel(p.kind) && spare >= costOf(p.kind, p.level + 1, s)), (p) => worthOf(s, p))[0];
    const pace = 2 * (kind === 'maze' || kind === 'half' ? built : 3);
    if (up && want && costOf(up.kind, up.level + 1, s) <= costOf(want, 0, s) && grown >= pace) { s = act(s, { type: 'upgrade', id: up.id }); continue; }
    if (want && first === undefined && grown < pace + 2) {
      if (spare < costOf(want, 0, s)) break;
      const id = bestBramble(s, want);
      if (id !== null) { s = act(s, { type: 'grow', id, into: want }); continue; }
    }
    const next = spots.find((c) => !s.placed.some((p) => p.cell === c) && !plantBlocker(s, c));
    // Once the tree opens up, only so many brambles a wave, so the walls don't take every coin.
    if (next !== undefined && (!grows || s.wave < 9 || planted < 6)) {
      if (spare < costOf('bramble')) break;
      s = act(s, { type: 'plant', cell: next });
      planted++;
      continue;
    }
    if (!grows) break;
    if (price !== null && s.wave >= 14 && spare >= price + 10) {
      const e = folkOf(s).branches.find((x) => !s.elements.includes(x));
      if (e) { s = act(s, { type: 'unlock', element: e }); continue; }
    }
    // Up the tree: hybrids spread about, one elder of a kind, each where it reaches the most for its coins.
    const count = (k: DefenderId) => s.placed.filter((q) => q.kind === k).length;
    const best = byWorth(s.placed.filter((p) => p.kind !== 'bramble' && p.level >= maxLevel(p.kind)).flatMap((p) => growthsOf(s, p).filter((x) => x.open && spare >= costOf(x.into, 0, s)).map((g) => ({ p, g }))),
      ({ p, g }) => (power(g.into, 1) * coverage(s, g.into, p.cell, 1) - power(p.kind, p.level) * coverage(s, p.kind, p.cell, p.level)) / costOf(g.into, 0, s) / (1 + count(g.into) * (g.needs.length ? 1 : 3)))[0];
    if (best) { s = act(s, { type: 'grow', id: best.p.id, into: best.g.into }); continue; }
    const ups = byWorth(s.placed.filter((p) => p.kind !== 'bramble' && p.level < maxLevel(p.kind) && spare >= costOf(p.kind, p.level + 1, s)), (p) => (p.kind === 'hive' ? -1 : worthOf(s, p)));
    if (ups.length) { s = act(s, { type: 'upgrade', id: ups[0]!.id }); continue; }
    if (want && spare >= costOf(want, 0, s)) { const id = bestBramble(s, want); if (id !== null) { s = act(s, { type: 'grow', id, into: want }); continue; } }
    break;
  }
  return s;
}

/** Everything a garden could do with its coins now, but for planting brambles. */
function options(s: SiegeState): SiegeAction[][] {
  const out: SiegeAction[][] = [];
  const spots = new Map<DefenderId, number>();
  for (const e of s.elements) { const k = BRANCHES[e].defender; const id = bestBramble(s, k); if (id !== null) spots.set(k, id); }
  for (const [into, id] of spots) out.push([{ type: 'grow', id, into }]);
  const price = unlockPrice(s);
  if (price !== null && price <= s.coins && !s.gifts.includes('purestrain')) {
    for (const e of folkOf(s).branches) if (!s.elements.includes(e)) { const id = bestBramble(s, BRANCHES[e].defender); if (id !== null) out.push([{ type: 'unlock', element: e }, { type: 'grow', id, into: BRANCHES[e].defender }]); }
  }
  const ups = s.placed.filter((p) => p.kind !== 'bramble').sort((a, b) => (b.dealt ?? 0) - (a.dealt ?? 0));
  for (const p of ups.filter((x) => x.level < maxLevel(x.kind)).slice(0, 5)) out.push([{ type: 'upgrade', id: p.id }]);
  for (const p of ups.filter((x) => DEFENDERS[x.kind].tier >= 1 && x.level === maxLevel(x.kind)).slice(0, 3)) for (const g of growthsOf(s, p)) if (g.open) out.push([{ type: 'grow', id: p.id, into: g.into }]);
  for (const item of SHED_IDS) if (item !== 'compost' && item !== 'frame') out.push([{ type: 'improve', item }]);
  return out;
}

/** How well a garden would do in the waves ahead: the harm it lets through, plus a little for what it takes to stop them. */
function outlook(s: SiegeState, ahead: number): number {
  let bad = 0;
  for (let i = 0; i < ahead; i++) {
    const wave = s.wave + i;
    if (wave > 20) break;
    const w = runWave(startWave({ ...s, wave, offer: null }));
    bad += w.eaten * 10 + w.tick * 0.002;
  }
  return bad;
}

/** Mazer's maze, but every coin after the first walls goes where playing ahead says it does the most. */
function keen(s: SiegeState): SiegeState {
  if (s.offer) {
    let best = s, score = Infinity;
    for (const gift of s.offer) {
      const t = act(s, { type: 'gift', gift });
      // Gifts that pay out over time are worth a guess; the rest are tried two waves on.
      const v = outlook(t, 4) - (['windfall', 'companions', 'oldhands'].includes(gift) ? 12 : ['honeyflow', 'gleaning'].includes(gift) ? 6 : 0);
      if (v < score) { score = v; best = t; }
    }
    s = best;
  }
  if (s.wave <= 4) return build(s, 'maze', ECONOMIES.mazer!);
  const walls = wallsOf(fieldNow(s)).flat();
  for (let guard = 0; guard < 40; guard++) {
    const next = walls.find((c) => !s.placed.some((p) => p.cell === c) && !plantBlocker(s, c));
    if (next !== undefined && s.placed.length < 26 + s.wave * 6) { s = act(s, { type: 'plant', cell: next }); continue; }
    const now = outlook(s, 3);
    let best: SiegeState | null = null, gain = 0.02;
    for (const acts of options(s)) {
      let t = s, ok = true;
      for (const a of acts) { const r = actSiege(t, a); if (!r.ok) { ok = false; break; } t = r.state; }
      if (!ok) continue;
      const g = (now - outlook(t, 3)) / Math.max(1, s.coins - t.coins);
      if (g > gain * (best ? 1 : 0.01)) { gain = g; best = t; }
    }
    if (!best) break;
    s = best;
  }
  return build(s, 'maze', { ...ECONOMIES.mazer!, reserve: 15 });
}

export const BOTS: Record<string, (s: SiegeState) => SiegeState> = {
  Mazer: (s) => build(s, 'maze', ECONOMIES.mazer!),
  Hands: (s) => build(s, 'maze', ECONOMIES.mazer!),
  Keen: keen,
  /** Hands with a maze half as long; and Hands with the whole maze, but defenders put on any bramble. Both should do far worse. */
  Sloppy: (s) => build(s, 'half', ECONOMIES.mazer!),
  Careless: (s) => { careless = true; try { return build(s, 'maze', ECONOMIES.mazer!); } finally { careless = false; } },
  /** Hands, sending the keeper wherever they do the most, all wave long; and a maze of brambles with nobody in it but that keeper. */
  Chaser: (s) => build(s, 'maze', ECONOMIES.mazer!),
  Solo: (s) => build(s, 'brambles', ECONOMIES.none!),
  Brambles: (s) => build(s, 'brambles', ECONOMIES.none!),
  Plain: (s) => build(s, 'plain', ECONOMIES.none!),
  Idle: pickGift,
};

/** Chooses a keeper, their skills, and the best tile to stand on for the garden as it is. */
export function keeping(s: SiegeState, kind: KeeperId, side: (n: number) => 0 | 1): SiegeState {
  if (!s.keeper) s = act(s, { type: 'keeper', kind });
  for (let pair = choiceOf(s.keeper!); pair; pair = choiceOf(s.keeper!)) s = act(s, { type: 'learn', skill: pair[side(s.keeper!.skills.length)]!.id });
  const f = fieldNow(s), k = s.keeper!, t = traitsOf(k.kind, levelOf(k.learned), k.skills, s.gifts);
  const worth = s.placed.filter((p) => p.kind !== 'hive').map((p) => {
    const lv = DEFENDERS[p.kind].levels[p.level]!;
    return { at: f.mids[p.cell]!, range: lv.range, dps: (lv.damage / lv.every) * (lv.targets && lv.targets > 3 ? 3 : lv.targets ?? 1) * (lv.splash ? 2 : 1), bramble: p.kind === 'bramble' };
  });
  const walk = walksNow(s)[0]!, near = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  let post = k.post, best = -1;
  for (const cell of kind === 'robin' ? f.mids.keys() : walk.slice(2, -2)) {
    if (!canStand(f, cell)) continue;
    const at = f.mids[cell]!;
    let v = 0;
    for (const d of worth) if (kind === 'robin' ? !d.bramble && near(d.at, at) <= t.auraRange : near(d.at, at) <= d.range) v += d.dps;
    if (kind === 'robin') v += walk.filter((c) => near(f.mids[c]!, at) <= t.range).length * 0.2; else v *= 1 - 0.3 * Math.abs(walk.indexOf(cell) / walk.length - 0.45);
    if (v > best) { best = v; post = cell; }
  }
  return post === k.post ? s : act(s, { type: 'post', cell: post });
}

/** The moves of a wave played with both powers and the keeper's call in hand. */
export function hands(s: SiegeState, chase = false): WaveMove[] {
  const w = startWave(s);
  while (!w.done) {
    stepWave(w);
    // A player who keeps their keeper busy: twice a second, off to where the most pests can be struck, those nearest home first.
    if (chase && w.hero && w.tick % 10 === 0) {
      const h = w.hero, air = h.t.air > 0, up = w.mobs.filter((m) => (air || PESTS[m.kind].moves !== 'flies') && !isUnder(w, m)).map((m) => ({ at: mobAt(w, m), v: Math.sqrt(m.hp) * (0.5 + m.d / routeFor(w, m).len) }));
      let best: Pt | null = null, bestV = 0;
      for (const a of up) {
        const far = Math.hypot(a.at.x - h.at.x, a.at.y - h.at.y), v = up.reduce((n, b) => n + (Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) <= h.t.range ? b.v : 0), 0) / (1 + far / (h.t.stride * 3));
        if (v > bestV) { bestV = v; best = a.at; }
      }
      if (best && Math.hypot(best.x - h.post.x, best.y - h.post.y) > 0.7) moveNow(w, { do: 'go', at: best });
    }
    if (w.tick % 4 || w.eaten >= s.seedlings) continue;
    if (callReady(w)) {
      const h = w.hero!, up = w.mobs.filter((m) => !isUnder(w, m)), about = up.filter((m) => { const at = mobAt(w, m); return Math.hypot(at.x - h.at.x, at.y - h.at.y) <= h.t.callRange; });
      const big = (l: typeof up) => l.some((m) => m.giant || PESTS[m.kind].boss);
      if (h.kind === 'fox' ? up.some((m) => m.hp >= h.t.harm * 3) : h.kind === 'robin' ? up.length >= 5 || big(up) : about.length >= 4 || big(about)) moveNow(w, { do: 'keeper' });
    }
    for (const power of ['acorns', 'rain'] as const) {
      if (!powerReady(w, power)) continue;
      const up = w.mobs.filter((m) => !isUnder(w, m)).map((m) => ({ m, at: mobAt(w, m), done: m.d / routeFor(w, m).len }));
      let best: { at: Pt; v: number } | null = null;
      for (const a of up) {
        const near = up.filter((b) => Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) <= POWERS[power].radius);
        const late = Math.max(...near.map((b) => b.done));
        const v = power === 'acorns' ? near.length + (late > 0.8 ? 3 : 0) : near.length * 0.8 + (late > 0.6 ? 2 : 0) + (near.some((b) => PESTS[b.m.kind].boss) ? 2 : 0);
        if (!best || v > best.v) best = { at: a.at, v };
      }
      if (best && best.v >= 4) moveNow(w, { do: 'cast', power, at: best.at });
    }
  }
  return w.moves;
}

const fixed = flag('--keeper'), sides = flag('--skills'), whose = flag('--folk') as FolkId | undefined;
export function play(map: string, skill: SkillId, bot: (s: SiegeState) => SiegeState, i: number, keeper: KeeperId | 'none' = (fixed as KeeperId | 'none' | undefined) ?? KEEPER_IDS[(i + Math.floor(i / 4)) % 4]!, folk: FolkId = whose ?? 'wild', on?: { to: number; seen: (w: WaveSim, s: SiegeState, through: Record<string, number>) => void }): SiegeState {
  keeper = FOLK[folk].keeper ?? keeper;
  let s = newSiege(`LAB${i}`, `LAB${i}`, map, skill, undefined, undefined, folk);
  const side = (n: number) => (sides === 'left' ? 0 : sides === 'right' ? 1 : ((i + n) % 2) as 0 | 1);
  const chase = bot === BOTS.Chaser || bot === BOTS.Solo, powers = bot === BOTS.Hands || bot === BOTS.Sloppy || bot === BOTS.Careless || bot === BOTS.Keen || chase;
  while (s.phase === 'build') {
    s = bot(s);
    if (keeper !== 'none' && bot !== BOTS.Idle) s = keeping(s, keeper, side);
    if (!on) { s = actSiege(s, { type: 'wave', ...(powers ? { moves: hands(s, chase) } : {}) }).state; continue; }
    // Watched: what gets through is told apart by kind, and moths out of caterpillars from the rest (':h').
    const w = startWave(s), moves = powers ? hands(s, chase) : [], through: Record<string, number> = {};
    for (let k = 0; !w.done;) {
      while (k < moves.length && moves[k]!.tick <= w.tick) moveNow(w, moves[k++]!);
      const before = w.mobs;
      stepWave(w);
      if (w.leaked) for (const m of before) if (m.hp > 0 && !w.mobs.includes(m) && !w.events.some((e) => e.t === 'duck')) { const key = `${m.kind}${m.route && PESTS[m.kind].moves === 'flies' ? ':h' : ''}`; through[key] = (through[key] ?? 0) + biteOf(m.kind, m.giant); }
    }
    s = finishWave(s, w).state;
    on.seen(w, s, through);
    if (s.phase === 'won' && on.to > 20) s = act(s, { type: 'playon' });
    if (s.wave > on.to) break;
  }
  return s;
}

function report(label: string, results: SiegeState[]) {
  const won = results.filter((s) => s.phase === 'won');
  const lost = results.filter((s) => s.phase === 'lost').map((s) => s.wave).sort((a, b) => a - b);
  const score = results.reduce((n, s) => n + siegeScore(s).total, 0) / results.length;
  console.log(`  ${label.padEnd(24)} won ${String(won.length).padStart(2)}/${results.length}${won.length ? `, ${(won.reduce((n, s) => n + s.seedlings, 0) / won.length).toFixed(1).padStart(4)} seedlings left` : ''}, score ${score.toFixed(0)}`
    + `${lost.length ? `; lost at ${lost.join(' ')}` : ''}`
    + (verbose ? `  [${results.map((s) => `${s.elements[0] ?? '-'}:${s.phase === 'won' ? s.seedlings : `w${s.wave}`}`).join(' ')}]` : ''));
}

if (process.argv[1]?.endsWith('siege.ts')) {
  const maps = flag('--maps')?.split(',') ?? MAPS.map((m) => m.id);
  const levels = (flag('--levels')?.split(',') as SkillId[] | undefined) ?? SKILL_IDS;
  const bots = flag('--bots')?.split(',') ?? ['Mazer', 'Plain'];
  if (GIFT_IDS.some((g) => !LIKES.includes(g))) throw new Error('the lab has no opinion of a gift');
  // One line for each folk, over every garden together: how many seasons they win, and how far they get.
  if (args.includes('--table')) {
    const folk = whose ? [whose] : FOLK_IDS;
    for (const level of levels) for (const f of folk) for (const bot of flag('--bots')?.split(',') ?? ['Hands']) {
      // Every garden gets seasons of its own, or one hard run of waves would count in all of them. Eleven apart, so that
      // first branches and keepers take turns in each.
      const all = maps.map((id, m) => Array.from({ length: seasons }, (_, i) => play(id, level, BOTS[bot]!, i * 11 + m, undefined, f)));
      const flat = all.flat(), won = (l: SiegeState[]) => l.filter((s) => s.phase === 'won').length;
      const reach = flat.reduce((n, s) => n + (s.phase === 'won' ? 21 + s.seedlings / 10 : s.wave), 0) / flat.length;
      console.log(`${level.padEnd(10)} ${bot.padEnd(6)} ${FOLK[f].name.replace('The ', '').padEnd(12)} ${String(won(flat)).padStart(3)}/${flat.length}  reach ${reach.toFixed(1)}  ${maps.map((id, i) => `${id} ${won(all[i]!)}`).join('  ')}`);
    }
    process.exit(0);
  }
  for (const id of maps) {
    const m = MAPS.find((x) => x.id === id)!;
    const f = fieldOf(m);
    console.log(`${m.name} (${m.shape}, ${f.w}×${f.h}, strength ${m.strength}, way ${walksOf(f, new Set())!.map((w) => w.length).join('/')}):`);
    const t0 = performance.now();
    for (const level of levels) {
      if (args.includes('--keepers')) {
        for (const k of ['none', ...KEEPER_IDS] as const) {
          const done = Array.from({ length: seasons }, (_, i) => play(id, level, BOTS.Hands!, i, k));
          report(`${level} ${k === 'none' ? 'no keeper' : KEEPERS[k].name}`, done);
          if (verbose && k !== 'none') console.log(`      level ${done.map((s) => levelOf(s.keeper!.learned)).join(' ')}, stopped ${done.map((s) => s.keeper!.stopped).join(' ')}`);
        }
      } else if (args.includes('--folks')) {
        for (const f of FOLK_IDS) report(`${level} ${FOLK[f].name.replace('The ', '')}`, Array.from({ length: seasons }, (_, i) => play(id, level, BOTS[flag('--bots') ?? 'Hands']!, i, undefined, f)));
      } else if (args.includes('--economy')) {
        for (const [name, eco] of Object.entries(ECONOMIES).filter(([n]) => !flag('--eco') || flag('--eco')!.split(',').some((x) => n.startsWith(x)))) report(`${level} ${name}`, Array.from({ length: seasons }, (_, i) => play(id, level, (s) => build(s, 'maze', eco), i)));
      } else {
        for (const name of bots) report(`${level} ${name}`, Array.from({ length: seasons }, (_, i) => play(id, level, BOTS[name]!, i)));
      }
    }
    console.log(`  (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
  }
}

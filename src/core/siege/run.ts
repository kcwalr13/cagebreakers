/**
 * A season of Garden Siege as a pure state machine. Between waves you plant brambles (the maze),
 * unlock elements, grow brambles into those elements' defenders, upgrade them, grow a defender at its
 * best into a hybrid or its element's elder, buy improvements, and pick from the gifts offered every
 * few waves. Then a wave plays out, with whatever you do during it. The same seed and actions always
 * give the same season.
 */
import {
  AIMS, type Aim, DEFENDERS, type DefenderId, ELDERS, type Element, GREATS, SEASON, GIFT, GIFTS, GIFT_IDS, type GiftId, HYBRIDS, type PestId, SEASON_WAVES, SHED, SHED_EFFECT,
  SHED_IDS, SIEGE, SKILLS, type ShedId, type SkillId, skillById,
} from '../../content/siege';
import { MAPS, OLD_MAPS, gardenOf, mapById } from '../../content/siege-maps';
import { KEEPER, KEEPERS, type KeeperId } from '../../content/keepers';
import { BRANCHES, FOLK, type Folk, type FolkId, GRAFTS, GRAFT_PRICES, type Graft, graftById } from '../../content/siege-folk';
import { stream } from '../rng';
import { type Field, cellNear, distances, fieldOf, walksOf } from './field';
import { type KeeperNow, choiceOf } from './keeper';
import { type WaveMove, type WaveSim, canStand, giftAfter, newWaveSim, runWave } from './sim';

export interface Placed {
  id: number;
  kind: DefenderId;
  cell: number;
  /** 0, 1 or 2 (a bramble stays 0). */
  level: number;
  /** Coins spent on this square, for selling. */
  spent: number;
  /** Which pest it strikes first, when it's been told. */
  aim?: Aim;
  /** Harm it did in the last wave, and pests it has stopped all season. */
  dealt?: number;
  stopped?: number;
  /** Waves it has stood in the garden, and whether it has flown somewhere new since the last one. */
  waves?: number;
  moved?: boolean;
}

export interface WaveRecord {
  wave: number;
  eaten: number;
  stopped: number;
  leaked: number;
  /** Coins from pests stopped, the wave's bonus, interest on coins kept through it, and beehives' honey. */
  earned: number;
  bonus: number;
  interest: number;
  honey: number;
  /** What got through, by kind. */
  got?: Partial<Record<PestId, number>>;
}

export interface SiegeState {
  v: 7;
  id: string;
  seed: string;
  /** The garden: a map's id. */
  map: string;
  /** How hard the season is. */
  skill: SkillId;
  /** The day it belongs to, when it's a daily season ('YYYY-MM-DD'). */
  day?: string;
  /** The next wave to come (or the last one, once the season is over). */
  wave: number;
  phase: 'build' | 'won' | 'lost';
  coins: number;
  seedlings: number;
  placed: Placed[];
  nextId: number;
  /** Who defends the garden: chosen after the keeper, before the first branch. Null until then, which counts as the Wild Garden. */
  folk: FolkId | null;
  /** Branches unlocked (the Wild Garden's are its elements), in the order they were, and the grafts on them. */
  elements: Element[];
  grafts: string[];
  /** Ranks bought of each of the Shed's improvements. */
  shed: Record<ShedId, number>;
  /** Gifts kept, and the ones on offer now, if any: one has to be picked before the next wave. */
  gifts: GiftId[];
  /** The season's keeper, once one is chosen. */
  keeper: KeeperNow | null;
  offer: GiftId[] | null;
  /** Times an offer can still be swapped for three others. */
  swaps: number;
  /** Playing on after the last wave, and the score the season was won with. */
  endless: boolean;
  wonWith: number;
  records: WaveRecord[];
}

export type SiegeAction =
  /** Plants a bramble, or a bramble already grown into something. */
  | { type: 'plant'; cell: number; into?: DefenderId }
  /** Grows a bramble into an element's defender, or a defender at its best into a hybrid. */
  | { type: 'grow'; id: number; into: DefenderId }
  | { type: 'upgrade'; id: number }
  | { type: 'sell'; id: number }
  | { type: 'folk'; folk: FolkId }
  | { type: 'unlock'; element: Element }
  /** Puts one of a branch's two next grafts on it, for the season. */
  | { type: 'graft'; graft: string }
  /** The Flock: flies a bird to a bramble, which takes its place. */
  | { type: 'move'; id: number; cell: number }
  /** Buys the next rank of one of the Shed's improvements. */
  | { type: 'improve'; item: ShedId }
  /** Tells a defender which pest to strike first. */
  | { type: 'aim'; id: number; aim: Aim }
  /** Keeps one of the gifts on offer, or swaps the offer for three others. */
  | { type: 'gift'; gift: GiftId }
  | { type: 'swap' }
  /** Chooses the season's keeper, says where they stand, or learns one of the two skills on offer. */
  | { type: 'keeper'; kind: KeeperId }
  | { type: 'post'; cell: number }
  | { type: 'learn'; skill: string }
  /** Plays the next wave to its end, with what the player did during it. */
  | { type: 'wave'; moves?: WaveMove[] }
  /** Plays on after the season is won. */
  | { type: 'playon' };

export interface SiegeResult { state: SiegeState; ok: boolean; reason?: string; records?: WaveRecord[] }

export function newSiege(seed: string, id = seed, map = MAPS[0]!.id, skill: SkillId = 'gardener', day?: string, keeper?: KeeperId, folk: FolkId | null = null): SiegeState {
  const level = skillById(skill);
  const s: SiegeState = {
    v: 7, id, seed, map: gardenOf(map).id, skill: level.id, ...(day ? { day } : {}), wave: 1, phase: 'build', coins: gardenOf(map).startCoins + level.coins, seedlings: level.seedlings,
    placed: [], nextId: 1, folk, elements: [], grafts: [], shed: noShed(), gifts: [], keeper: null, offer: null, swaps: 1, endless: false, wonWith: 0, records: [],
  };
  if (keeper) s.keeper = keeperFor(s, keeper);
  return s;
}

/**
 * Reads a saved season. One from before the gardens were redrawn (v6) goes on in the garden as it was. One from before the other folk (v5) is the Wild Garden's. One from before keepers (v4) picks one where it stands. One from before levels and gifts (v3) carries on as a Gardener with no gifts;
 * one from before gardens (v2) was always in the Kitchen Garden.
 */
export function migrateSiege(s: unknown): SiegeState | null {
  const x = s as (Omit<Partial<SiegeState>, 'v'> & { v?: number }) | null;
  if (!x || !Array.isArray(x.placed) || !Array.isArray(x.elements)) return null;
  const old = (id: string) => (OLD_MAPS.some((m) => m.of === id) ? `${id}~1` : id);
  const wild = { v: 7 as const, folk: (x.elements.length ? 'wild' : null) as FolkId | null, grafts: [] as string[] };
  const added = { ...wild, keeper: null, skill: 'gardener' as SkillId, gifts: [], offer: null, swaps: 1, endless: false, wonWith: 0 };
  if (x.v !== undefined && x.v >= 6 && (!Array.isArray(x.grafts) || (x.folk && !FOLK[x.folk]))) return null;
  if (x.v !== undefined && x.v >= 3 && x.v <= 7 && typeof x.map === 'string' && [...MAPS, ...OLD_MAPS].some((m) => m.id === x.map) && x.shed) {
    const map = x.v < 7 ? old(x.map) : x.map;
    if (x.v === 3) return { ...(x as Omit<SiegeState, 'v'>), ...added, map };
    if (!x.skill || !SKILLS[x.skill] || !Array.isArray(x.gifts)) return null;
    return { ...wild, ...(x as Omit<SiegeState, 'v'>), v: 7, map, keeper: x.keeper && KEEPERS[x.keeper.kind] ? x.keeper : null };
  }
  if (x.v === 2) return { ...(x as Omit<SiegeState, 'v' | 'map' | 'shed'>), ...added, map: old(MAPS[0]!.id), shed: noShed(), records: (x.records ?? []).map((r) => ({ ...r, honey: 0 })) };
  return null;
}

const noShed = (): Record<ShedId, number> => ({ compost: 0, thorns: 0, frame: 0, can: 0 });
/** Coins for the next rank of an improvement, or null when it's at its last. */
export const improvePrice = (s: Pick<SiegeState, 'shed'>, item: ShedId): number | null => SHED[item].costs[s.shed[item]] ?? null;
/** Interest coins kept now would earn through the next wave. */
export const interestOn = (s: Pick<SiegeState, 'shed' | 'coins'>): number =>
  Math.min(SHED_EFFECT.interestCap[s.shed.compost]!, Math.floor(s.coins * SHED_EFFECT.interest[s.shed.compost]!));
/** Honey the beehives will make after the next wave. */
export const honeyOf = (s: Pick<SiegeState, 'placed' | 'gifts'>): number =>
  Math.floor(s.placed.reduce((n, p) => n + (DEFENDERS[p.kind].levels[p.level]!.honey ?? 0), 0) * (s.gifts.includes('honeyflow') ? GIFT.honeyflow : 1));

export const fieldNow = (s: Pick<SiegeState, 'map'>): Field => fieldOf(s.map);

/** A piece's price at a level before the cold frame's discount. */
export const listPrice = (kind: DefenderId, level = 0): number => DEFENDERS[kind].levels[level]!.cost;
/** What growing or upgrading to a level costs now: the cold frame takes some off (never below 1). */
export const costOf = (kind: DefenderId, level = 0, s?: Pick<SiegeState, 'shed'>): number => {
  const list = listPrice(kind, level);
  return s ? Math.max(1, Math.ceil(list * (1 - SHED_EFFECT.discount[s.shed.frame]!))) : list;
};
/** Who defends a garden: the Wild Garden until someone else is chosen. */
export const folkOf = (s: { folk?: FolkId | null }): Folk => FOLK[s.folk ?? 'wild'];
/** Coins to unlock the next branch, or null when all of them are. */
export const unlockPrice = (s: { elements: readonly Element[]; folk?: FolkId | null }): number | null =>
  (s.elements.length < folkOf(s).branches.length ? SIEGE.elementPrices[s.elements.length] ?? null : null);
/** Coins for a graft now. */
export const graftPrice = (s: { gifts: readonly GiftId[] }, tier: 0 | 1): number => Math.ceil(GRAFT_PRICES[tier]! * (s.gifts.includes('scion') ? GIFT.scion : 1));
/** Which graft a branch has at a tier, if any. */
export const graftAt = (s: { grafts: readonly string[] }, branch: Element, tier: 0 | 1): Graft | null => GRAFTS.find((g) => g.branch === branch && g.tier === tier && s.grafts.includes(g.id)) ?? null;
/** Why a graft can't go on, or null. */
export function graftBlocker(s: Pick<SiegeState, 'folk' | 'elements' | 'grafts' | 'coins' | 'gifts'>, g: Graft): string | null {
  const has = graftAt(s, g.branch, g.tier), name = BRANCHES[g.branch].name;
  if (has) return has.id === g.id ? 'You already have this upgrade' : `You already picked ${has.name} for this branch`;
  if (!s.elements.includes(g.branch)) return `Unlock ${name.toLowerCase()} first`;
  if (g.tier === 1 && !graftAt(s, g.branch, 0)) return 'Buy one of the first two upgrades before this';
  const price = graftPrice(s, g.tier);
  return s.coins < price ? `Not enough coins: that costs ${coins(price)}` : null;
}
export const blockedBy = (placed: readonly Pick<Placed, 'cell'>[]) => new Set(placed.map((p) => p.cell));
/** The tiles pests from each gap walk this wave. A season always has a way through: planting refuses to close it. By a rabbit hole will do. */
export const walksNow = (s: Pick<SiegeState, 'placed' | 'map'>): number[][] => walksOf(fieldNow(s), blockedBy(s.placed))!;
/** Whether some pests can't get out on foot, and have to leave by a rabbit hole. */
export function walledIn(s: Pick<SiegeState, 'placed' | 'map'>): boolean {
  const f = fieldNow(s);
  if (!f.holes.length) return false;
  const dist = distances(f, blockedBy(s.placed));
  return f.entries.some((e) => dist[e]! < 0);
}
/** Tiles of the pests' path within reach of a tile: how much of the walk a defender there gets to strike. A tile walked twice counts twice. */
export function pathWithin(s: Pick<SiegeState, 'placed' | 'map'>, cell: number, range: number): number {
  const f = fieldNow(s), at = f.mids[cell]!, walks = walksNow(s);
  return Math.round(walks.reduce((n, w) => n + w.filter((c) => Math.hypot(f.mids[c]!.x - at.x, f.mids[c]!.y - at.y) <= range).length, 0) / walks.length);
}
export const refundOf = (p: Pick<Placed, 'spent'>, s?: Pick<SiegeState, 'gifts'>) => (s?.gifts.includes('thrift') ? p.spent : Math.floor(p.spent * SIEGE.sell));
export const maxLevel = (kind: DefenderId) => DEFENDERS[kind].levels.length - 1;

/** The hybrid of two elements. */
export function hybridOf(a: Element, b: Element): DefenderId | null {
  return HYBRIDS.find((h) => DEFENDERS[h].elements.includes(a) && DEFENDERS[h].elements.includes(b) && a !== b) ?? null;
}

/**
 * Everything a piece could grow into, unlocked or not: a bramble into each element's defender or a
 * beehive, a defender at its best into its element's elder or one of its hybrids, a hybrid at its best
 * into a great defender, and a great defender at its best into the folk's legend. Another folk's defenders
 * fork in two, then meet again in their branch's great defender. `open` says whether it can now; `taken`, that the garden has its one already.
 */
export interface Growth { into: DefenderId; open: boolean; needs: Element[]; taken?: true; lock?: string }
export function growthsOf(s: Pick<SiegeState, 'elements'> & { folk?: FolkId | null; placed?: readonly Pick<Placed, 'kind'>[] }, p: Pick<Placed, 'kind' | 'level'>): Growth[] {
  const def = DEFENDERS[p.kind], folk = folkOf(s);
  if (def.tier === 0) {
    return [...folk.branches.map((e) => ({ into: BRANCHES[e].defender, open: s.elements.includes(e), needs: [e], lock: BRANCHES[e].name })), { into: 'hive' as DefenderId, open: true, needs: [] }];
  }
  if (p.level < maxLevel(p.kind)) return [];
  // One of each great defender and one legend: `into`, once `has` says enough branches are open.
  const one = (into: DefenderId, open: boolean, needs: Element[], lock: string): Growth => {
    const taken = !!s.placed?.some((x) => x.kind === into);
    return { into, open: open && !taken, needs, lock, ...(taken ? { taken: true as const } : {}) };
  };
  if (def.tier === 3) {
    const missing = folk.branches.filter((e) => !s.elements.includes(e));
    return [one(folk.legend, !missing.length, missing, folk.id === 'wild' ? 'All 4' : 'All 3')];
  }
  if (folk.id !== 'wild' && def.elements.length) {
    const own = def.elements[0]!, next = (tier: number) => (Object.keys(DEFENDERS) as DefenderId[]).filter((k) => DEFENDERS[k].tier === tier && DEFENDERS[k].elements.length === 1 && DEFENDERS[k].elements[0] === own);
    if (def.tier === 1) return next(2).map((into) => ({ into, open: true, needs: [] }));
    if (def.tier === 2) return next(3).map((into) => one(into, s.elements.length >= 2, folk.branches.filter((e) => !s.elements.includes(e)), '2 branches'));
    return [];
  }
  if (def.tier === 1 && def.elements.length && p.level === maxLevel(p.kind)) {
    const own = def.elements[0]!;
    return [{ into: ELDERS[own]!, open: true, needs: [] }, ...folk.branches.filter((e) => e !== own).map((e) => ({ into: hybridOf(own, e)!, open: s.elements.includes(e), needs: [e], lock: BRANCHES[e].name }))];
  }
  if (def.tier === 2 && def.elements.length === 2 && p.level === maxLevel(p.kind)) {
    return folk.branches.filter((e) => !def.elements.includes(e)).map((e) => one(GREATS.find((g) => [...def.elements, e].every((x) => DEFENDERS[g].elements.includes(x)))!, s.elements.includes(e), [e], BRANCHES[e].name));
  }
  return [];
}

/** Why a bramble can't go on a tile, or null. */
export function plantBlocker(s: SiegeState, cell: number): string | null {
  const f = fieldNow(s);
  if (cell < 0 || cell >= f.cells) return 'Pick a tile in the garden';
  if (f.entries.includes(cell)) return 'Pests enter here, so it has to stay open';
  if (f.exits.includes(cell)) return 'This is the exit, so it has to stay open';
  const t = f.terrain[cell];
  // Refusals on the ground say what it does, since tapping it is how a player asks.
  if (t === 'rock') return 'You can\'t plant on rock';
  if (t === 'pond') return 'You can\'t plant in a pond, but water defenders next to it get +50% damage';
  if (t === 'mud') return 'You can\'t plant in mud. It slows ground pests';
  if (t === 'hole') return 'You can\'t plant on a rabbit hole. Pests that step on it come out of its partner';
  if (s.placed.some((p) => p.cell === cell)) return 'There\'s already something there';
  const cost = costOf('bramble');
  if (s.coins < cost) return `A bramble costs ${coins(cost)}`;
  const blocked = blockedBy(s.placed);
  blocked.add(cell);
  if (!walksOf(f, blocked)) return `That would block ${f.entries.length > 1 ? 'one of the paths' : 'the path'} completely${f.holes.length ? '. Pests need a way out, on foot or through a rabbit hole' : ''}`;
  return null;
}

/** Starts the next wave, for the app to step through. */
export const startWave = (s: SiegeState): WaveSim => newWaveSim(s);

/** Coins a wave pays just for being over. */
export const bonusOf = (wave: number) => SIEGE.waveBonus + SIEGE.perWave * wave;

/** What a finished wave (or more, called together) leaves: seedlings eaten, coins earned, what each defender did, a gift to pick, and the next wave. */
export function finishWave(prev: SiegeState, w: WaveSim): { state: SiegeState; records: WaveRecord[] } {
  const s: SiegeState = structuredClone(prev);
  const honey = honeyOf(prev), interest = interestOn(prev);
  const records: WaveRecord[] = [];
  let seedlings = prev.seedlings;
  w.waves.forEach((t, i) => {
    const eaten = Math.min(seedlings, t.eaten);
    seedlings -= eaten;
    // Interest is paid once, on the coins kept through all of it; each wave pays its bonus and its honey.
    records.push({
      wave: t.wave, eaten, stopped: t.stopped, leaked: t.leaked, earned: t.earned, bonus: bonusOf(t.wave) + (!t.eaten && prev.gifts.includes('gleaning') ? GIFT.gleaning : 0),
      interest: i === 0 ? interest : 0, honey, ...(t.leaked ? { got: t.got } : {}),
    });
  });
  s.records.push(...records);
  s.seedlings = seedlings;
  s.coins += records.reduce((n, r) => n + r.earned + r.bonus + r.interest + r.honey, 0);
  const did = new Map(w.towers.map((t) => [t.id, t]));
  for (const p of s.placed) { const t = did.get(p.id); if (t) { p.dealt = Math.round(t.dealt); p.stopped = (p.stopped ?? 0) + t.stopped; } if (p.kind !== 'bramble') p.waves = (p.waves ?? 0) + records.length; delete p.moved; }
  // The keeper stays where they were last sent, with what they've learned.
  if (s.keeper && w.hero) s.keeper = { ...s.keeper, learned: Math.round(w.hero.learned * 10) / 10, post: cellNear(w.field, w.hero.post) ?? s.keeper.post, dealt: Math.round(w.hero.dealt), stopped: (s.keeper.stopped ?? 0) + w.hero.stopped };
  const last = w.waves[w.waves.length - 1]!.wave;
  if (s.seedlings <= 0) { s.phase = 'lost'; s.wave = last; }
  else if (last === SEASON_WAVES && !s.endless) { s.phase = 'won'; s.wonWith = seasonScore(s); }
  else {
    s.wave = last + 1;
    if (giftAfter(last)) s.offer = offerFor(s);
  }
  return { state: s, records };
}

/** The gifts on offer: three the garden can use and doesn't have, from the season's seed. */
export function offerFor(s: Pick<SiegeState, 'seed' | 'gifts' | 'elements' | 'swaps' | 'wave' | 'keeper'> & { folk?: FolkId | null }): GiftId[] {
  const rng = stream(s.seed, `siege.gifts:${s.wave}:${s.swaps}`);
  const n = s.gifts.length;
  const fits = GIFT_IDS.filter((id) => {
    const g = GIFTS[id];
    return !s.gifts.includes(id) && (!g.keeper || !!s.keeper) && (!g.folk || g.folk === folkOf(s).id) && (!g.needs || s.elements.includes(g.needs)) && (g.mono === undefined || s.elements.length <= g.mono)
      && (g.until === undefined || n <= g.until) && (g.from === undefined || n >= g.from);
  });
  return rng.shuffle(fits).slice(0, SIEGE.gifts);
}

/** A keeper as they join the season: on the path a little past half way, knowing some of what they've missed. */
export function keeperFor(s: Pick<SiegeState, 'map' | 'placed' | 'wave'>, kind: KeeperId): KeeperNow {
  const walk = walksNow(s)[0]!, missed = SEASON.slice(0, s.wave - 1).reduce((n, w) => n + w.strength, 0);
  return { kind, learned: Math.round(missed * KEEPER.caughtUp), skills: [], post: walk[Math.floor(walk.length * 0.55)]! };
}

const refuse = (state: SiegeState, reason: string): SiegeResult => ({ state, ok: false, reason });
function coins(n: number) { return `${n} ${n === 1 ? 'coin' : 'coins'}`; }

export function actSiege(prev: SiegeState, a: SiegeAction): SiegeResult {
  if (a.type === 'playon') {
    if (prev.phase !== 'won') return refuse(prev, 'You can only keep playing after a win');
    const s: SiegeState = { ...structuredClone(prev), phase: 'build', endless: true, wave: SEASON_WAVES + 1 };
    return { state: s, ok: true };
  }
  if (prev.phase !== 'build') return refuse(prev, 'This game is over');
  const s: SiegeState = structuredClone(prev);
  switch (a.type) {
    case 'plant': {
      const why = plantBlocker(s, a.cell);
      if (why) return refuse(prev, why);
      const cost = costOf('bramble');
      s.coins -= cost;
      const id = s.nextId++;
      s.placed.push({ id, kind: 'bramble', cell: a.cell, level: 0, spent: cost });
      if (!a.into || a.into === 'bramble') return { state: s, ok: true };
      if (s.coins < costOf(a.into, 0, s)) return refuse(prev, `Not enough coins: that costs ${coins(cost + costOf(a.into, 0, s))}`);
      const grown = actSiege(s, { type: 'grow', id, into: a.into });
      return grown.ok ? grown : refuse(prev, grown.reason!);
    }
    case 'aim': {
      const p = s.placed.find((x) => x.id === a.id);
      if (!p || !AIMS.includes(a.aim)) return refuse(prev, 'Nothing there');
      p.aim = a.aim;
      return { state: s, ok: true };
    }
    case 'gift': {
      if (!s.offer?.includes(a.gift)) return refuse(prev, 'That gift isn\'t on offer');
      if (a.gift === 'windfall') s.coins += GIFT.windfall + GIFT.windfallEach * s.gifts.length;
      if (a.gift === 'seedbank') s.seedlings += GIFT.seedbank;
      s.gifts.push(a.gift);
      s.offer = null;
      return { state: s, ok: true };
    }
    case 'swap': {
      if (!s.offer) return refuse(prev, 'Nothing is on offer');
      if (s.swaps < 1) return refuse(prev, 'You\'ve already swapped once this game');
      s.swaps--;
      s.offer = offerFor(s);
      return { state: s, ok: true };
    }
    case 'grow': {
      const p = s.placed.find((x) => x.id === a.id);
      if (!p) return refuse(prev, 'Nothing there');
      const g = growthsOf(s, p).find((x) => x.into === a.into);
      if (!g) return refuse(prev, p.level < maxLevel(p.kind) ? 'Upgrade it to level 3 first' : `A ${DEFENDERS[p.kind].name.toLowerCase()} can't grow into that`);
      if (g.taken) return refuse(prev, `You can only have one ${DEFENDERS[a.into].name}`);
      if (!g.open) return refuse(prev, g.lock === '2 branches' ? 'Unlock a second branch first' : `Unlock ${g.needs.map((e) => BRANCHES[e].name.toLowerCase()).join(' and ')} first`);
      const cost = costOf(a.into, 0, s);
      if (s.coins < cost) return refuse(prev, `Not enough coins: that costs ${coins(cost)}`);
      s.coins -= cost;
      p.kind = a.into;
      p.level = 0;
      p.spent += cost;
      delete p.aim;
      return { state: s, ok: true };
    }
    case 'upgrade': {
      const p = s.placed.find((x) => x.id === a.id);
      if (!p) return refuse(prev, 'Nothing there');
      if (p.level >= maxLevel(p.kind)) return refuse(prev, DEFENDERS[p.kind].tier === 0 ? 'Brambles don\'t level up. Grow it into a defender instead' : 'Already at max level');
      const cost = costOf(p.kind, p.level + 1, s);
      if (s.coins < cost) return refuse(prev, `Not enough coins: that costs ${coins(cost)}`);
      s.coins -= cost;
      p.level++;
      p.spent += cost;
      return { state: s, ok: true };
    }
    case 'sell': {
      const p = s.placed.find((x) => x.id === a.id);
      if (!p) return refuse(prev, 'Nothing there');
      s.placed = s.placed.filter((x) => x.id !== a.id);
      s.coins += refundOf(p, s);
      return { state: s, ok: true };
    }
    case 'improve': {
      if (!SHED_IDS.includes(a.item)) return refuse(prev, 'No such improvement');
      const price = improvePrice(s, a.item);
      if (price === null) return refuse(prev, `${SHED[a.item].name} is already at max level`);
      if (s.coins < price) return refuse(prev, `Not enough coins: that costs ${coins(price)}`);
      s.coins -= price;
      s.shed[a.item]++;
      return { state: s, ok: true };
    }
    case 'folk': {
      const f = FOLK[a.folk];
      if (!f) return refuse(prev, 'No such team');
      if (s.elements.length) return refuse(prev, `${folkOf(s).name} is already your team`);
      if (f.keeper && f.keeper !== s.keeper?.kind) return refuse(prev, `Only ${KEEPERS[f.keeper].name} leads ${f.name}`);
      s.folk = a.folk;
      return { state: s, ok: true };
    }
    case 'graft': {
      const g = graftById(a.graft);
      if (!g) return refuse(prev, 'No such upgrade');
      const why = graftBlocker(s, g);
      if (why) return refuse(prev, why);
      s.coins -= graftPrice(s, g.tier);
      s.grafts.push(g.id);
      return { state: s, ok: true };
    }
    case 'move': {
      const p = s.placed.find((x) => x.id === a.id), to = s.placed.find((x) => x.cell === a.cell);
      if (!p || folkOf(s).id !== 'flock' || !DEFENDERS[p.kind].elements.length) return refuse(prev, 'Only the Flock\'s birds can move');
      if (to === p) return refuse(prev, 'It\'s already there');
      if (!to || to.kind !== 'bramble') return refuse(prev, 'Birds can only move to a bramble');
      to.cell = p.cell; p.cell = a.cell; p.moved = true;
      return { state: s, ok: true };
    }
    case 'unlock': {
      if (!BRANCHES[a.element]) return refuse(prev, 'No such branch');
      // Unlocking a branch before choosing a folk chooses the folk it belongs to.
      if (!s.elements.length && !s.folk && a.element && BRANCHES[a.element].folk !== 'wild') {
        const chosen = actSiege(s, { type: 'folk', folk: BRANCHES[a.element].folk });
        return chosen.ok ? actSiege(chosen.state, a) : refuse(prev, chosen.reason!);
      }
      s.folk ??= 'wild';
      if (!folkOf(s).branches.includes(a.element)) return refuse(prev, `${BRANCHES[a.element].name} isn't one of ${folkOf(s).name.replace('The', 'the')}'s ${folkOf(s).words}`);
      if (s.elements.includes(a.element)) return refuse(prev, 'Already unlocked');
      const price = unlockPrice(s)!;
      if (s.coins < price) return refuse(prev, `Not enough coins: your next ${folkOf(s).word} costs ${coins(price)}`);
      s.coins -= price;
      s.elements.push(a.element);
      return { state: s, ok: true };
    }
    case 'keeper': {
      if (!KEEPERS[a.kind]) return refuse(prev, 'No such keeper');
      if (s.keeper) return refuse(prev, `${KEEPERS[s.keeper.kind].name} is already your keeper`);
      s.keeper = keeperFor(s, a.kind);
      return { state: s, ok: true };
    }
    case 'post': {
      if (!s.keeper) return refuse(prev, 'Choose a keeper first');
      if (!canStand(fieldNow(s), a.cell)) return refuse(prev, `${KEEPERS[s.keeper.kind].name} can't stand there`);
      s.keeper.post = a.cell;
      return { state: s, ok: true };
    }
    case 'learn': {
      const pair = s.keeper && choiceOf(s.keeper);
      if (!pair?.some((k) => k.id === a.skill)) return refuse(prev, 'That skill isn\'t on offer');
      s.keeper!.skills.push(a.skill);
      return { state: s, ok: true };
    }
    case 'wave': {
      if (prev.offer) return refuse(prev, 'Choose a gift first');
      const { state, records } = finishWave(prev, runWave(startWave(prev), a.moves));
      return { state, ok: true, records };
    }
  }
}

/** Waves held out of the season's own. */
const heldOf = (s: Pick<SiegeState, 'wave' | 'phase'>) => (s.phase === 'won' ? SEASON_WAVES : Math.min(SEASON_WAVES, s.wave - 1));
/** A season's score. Only a season won counts its seedlings and coins, so holding the garden always beats hoarding for it. */
const seasonScore = (s: Pick<SiegeState, 'seedlings' | 'coins' | 'skill' | 'wave' | 'phase'>) =>
  Math.round((heldOf(s) * SIEGE.wavePoints + (s.phase === 'won' ? Math.max(0, s.seedlings) * SIEGE.seedlingPoints + s.coins : 0)) * skillById(s.skill).score);

/**
 * The score: waves held, and for a season won its seedlings and the coins kept, times the level's worth.
 * A season played on keeps the score it was won with, and adds to it for every wave held since.
 */
export function siegeScore(s: Pick<SiegeState, 'seedlings' | 'coins' | 'skill' | 'endless' | 'wonWith' | 'wave' | 'phase'>) {
  const beyond = s.endless ? s.wave - SEASON_WAVES - 1 : 0;
  const mult = skillById(s.skill).score;
  return {
    held: heldOf(s), won: s.phase === 'won', coins: s.coins, times: mult, beyond,
    total: s.endless ? s.wonWith + Math.round(beyond * SIEGE.beyondPoints * mult) : seasonScore(s),
  };
}

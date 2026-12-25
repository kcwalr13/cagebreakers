/**
 * What a plant or defender does where it stands: its level's numbers, changed by its branches' grafts,
 * its folk's own rule, the ground under it, those near it, the Shed and the season's gifts. The wave
 * reads these, and so does the screen, so what a player is told is what happens.
 */
import {
  type Aim, DEFENDERS, type Defender, type DefenderId, type Element, GIFT, type GiftId, type Level, SHED_EFFECT, SIEGE, type ShedId,
} from '../../content/siege';
import { FOLK, type FolkId, type Mods, RULE, graftById } from '../../content/siege-folk';
import { type Field, fieldOf } from './field';

export interface Standing {
  id: number; kind: DefenderId; level: number; cell: number; aim?: Aim; stopped?: number;
  /** Waves it has stood in the garden, and whether it has flown somewhere new since the last one. */
  waves?: number; moved?: boolean;
}

/** What of a season bears on its defenders. */
export interface Garden {
  map: string;
  placed: readonly Standing[];
  elements: readonly Element[];
  shed: Record<ShedId, number>;
  gifts: readonly GiftId[];
  folk?: FolkId | null;
  grafts?: readonly string[];
  wave?: number;
  coins?: number;
}

export interface Bonus { label: string; value: string }
export interface Near { range: number; by: number }

/** A level's numbers with nothing left out: what a strike does, once its grafts are on. */
export interface Strike {
  harm: number;
  range: number;
  /** Seconds between strikes. */
  every: number;
  splash: number;
  targets: number;
  slow: number;
  slowFor: number;
  push: number;
  venom: number;
  venomFor: number;
  stun: number;
  leaps: number;
  air: 'no' | 'yes' | 'double';
  pierce: boolean;
  mark: number;
  markFor: number;
  ends: number;
  fresh: number;
  big: number;
  pins: number;
  low: number;
  nth: number;
  nthTimes: number;
  ramp: number;
  rampMost: number;
  crowd: number;
  coinEvery: number;
  frenzy: boolean;
  wary: boolean;
  contagion: boolean;
  line: boolean;
  patch: { radius: number; seconds: number; harm: number; slow: number } | null;
  keen: { each: number; most: number } | null;
  hoard: { each: number; most: number } | null;
  heartens: Near | null;
  stretches: Near | null;
  hastens: Near | null;
  rouses: { range: number; harm: number } | null;
  night: number;
  ages: number;
}

export interface Stats extends Strike {
  /** Other elements growing right beside it (in the Wild Garden), or how many of its own branch do (in the Burrow). */
  companions: Element[];
  kin: number;
  /** Everything that changed its numbers, for the screen. */
  bonuses: Bonus[];
}

const near = (f: Field, a: number, b: number) => Math.hypot(f.mids[a]!.x - f.mids[b]!.x, f.mids[a]!.y - f.mids[b]!.y);
const pct = (x: number) => `${x >= 0 ? '+' : '−'}${Math.round(Math.abs(x) * 100)}%`;
const round = (x: number) => Math.round(x * 100) / 100;

const full = (def: Defender, lv: Level): Strike => ({
  harm: lv.damage, range: lv.range, every: lv.every, splash: lv.splash ?? 0, targets: lv.targets ?? 1, slow: lv.slow ?? 1, slowFor: lv.slowFor ?? 0,
  push: lv.push ?? 0, venom: lv.venom?.share ?? 0, venomFor: lv.venom?.seconds ?? 0, stun: lv.stun ?? 0, leaps: lv.leaps ?? 0, air: def.air, pierce: def.pierce,
  mark: lv.mark?.more ?? 0, markFor: lv.mark?.seconds ?? 0, ends: lv.ends ?? 0, fresh: lv.fresh ?? 1, big: lv.big ?? 1, pins: lv.pins ?? 1, low: lv.low ?? 1,
  nth: lv.nth?.n ?? 0, nthTimes: lv.nth?.times ?? 1, ramp: lv.ramps?.each ?? 0, rampMost: lv.ramps?.most ?? 0, crowd: lv.crowd ?? 0, coinEvery: lv.coinEvery ?? 0,
  frenzy: !!lv.frenzy, wary: !!lv.wary, contagion: !!lv.contagion, line: !!lv.line, patch: lv.patch ? { ...lv.patch } : null, keen: lv.keen ?? null, hoard: lv.hoard ?? null,
  heartens: lv.heartens ?? null, stretches: lv.stretches ?? null, hastens: lv.hastens ?? null, rouses: lv.rouses ?? null, night: 0, ages: 1,
});

const both = (a: Near | null, b?: Near): Near | null => (b ? { range: Math.max(a?.range ?? 0, b.range), by: (a?.by ?? 0) + b.by } : a);

/** Puts one graft on: times multiply, shares and reaches add, and the longer of two durations counts. */
function graftOn(st: Strike, m: Mods) {
  st.harm *= m.harm ?? 1; st.every /= m.pace ?? 1; st.range += m.reach ?? 0;
  if (st.targets < 99) st.targets += m.targets ?? 0;
  if (st.patch) st.patch = { ...st.patch, harm: st.patch.harm * (m.harm ?? 1), radius: st.patch.radius + (m.splash ?? 0) * 0.6, slow: Math.min(st.patch.slow, m.slow ?? 1) };
  else if (m.splash && st.targets < 99) st.splash += m.splash;
  if (m.slow) { st.slow = Math.min(st.slow, m.slow); st.slowFor = Math.max(st.slowFor, m.slowFor ?? 1); }
  st.push += m.push ?? 0; st.stun += m.stun ?? 0; st.leaps += st.targets < 99 ? m.leaps ?? 0 : 0;
  if (m.venom) { st.venom += m.venom.share; st.venomFor = Math.max(st.venomFor, m.venom.seconds); }
  if (m.mark) { st.mark += m.mark.more; st.markFor = Math.max(st.markFor, m.mark.seconds); }
  if (m.ends) st.ends = 1 - (1 - st.ends) * (1 - m.ends);
  st.fresh *= m.fresh ?? 1; st.big *= m.big ?? 1; st.pins *= m.pins ?? 1; st.low *= m.low ?? 1;
  if (m.nth) { st.nthTimes = st.nth ? st.nthTimes + (m.nth.times - 1) / 2 : m.nth.times; st.nth = st.nth ? Math.min(st.nth, m.nth.n) : m.nth.n; }
  if (m.ramps) { st.ramp += m.ramps.each; st.rampMost = Math.max(st.rampMost, m.ramps.most); }
  st.crowd += m.crowd ?? 0;
  if (m.coinEvery) st.coinEvery = st.coinEvery ? Math.min(st.coinEvery, m.coinEvery) : m.coinEvery;
  st.frenzy ||= !!m.frenzy; st.wary ||= !!m.wary; st.contagion ||= !!m.contagion; st.pierce ||= !!m.pierce;
  if (m.keen) st.keen = { each: (st.keen?.each ?? 0) + m.keen.each, most: (st.keen?.most ?? 0) + m.keen.most };
  if (m.hoard) st.hoard = m.hoard;
  st.heartens = both(st.heartens, m.heartens); st.stretches = both(st.stretches, m.stretches); st.hastens = both(st.hastens, m.hastens);
  if (m.rouses) st.rouses = { range: Math.max(st.rouses?.range ?? 0, m.rouses.range), harm: (st.rouses?.harm ?? 0) + m.rouses.harm };
  if (m.carries) for (const k of ['heartens', 'stretches', 'hastens'] as const) { const a = st[k]; if (a) st[k] = { ...a, range: a.range + m.carries }; }
  st.night += m.night ?? 0; st.ages *= m.ages ?? 1;
}

/** A defender's numbers at a level with its branches' grafts on, before anything about where it stands. */
export function strikeOf(kind: DefenderId, level: number, grafts: readonly string[] = []): Strike {
  const def = DEFENDERS[kind], st = full(def, def.levels[level]!);
  for (const id of grafts) { const g = graftById(id); if (g && def.elements.includes(g.branch)) graftOn(st, g.mods); }
  return st;
}

/** Whether a wave comes at night: only for the Dusk, on every third wave, the last one too. */
export function isNight(g: Pick<Garden, 'folk' | 'gifts'>, wave: number): boolean {
  if (g.folk !== 'dusk') return false;
  const at = (wave - RULE.night.from) % RULE.night.every;
  return at === 0 || (g.gifts.includes('newmoon') && at === 1);
}

/** The elements beside a tile that a defender of this kind isn't made of. Only the Wild Garden's count one another as companions. */
export function companionsOf(g: Garden, kind: DefenderId, cell: number, byCell = cellsOf(g)): Element[] {
  const own = DEFENDERS[kind].elements;
  if (!own.length || (g.folk ?? 'wild') !== 'wild') return [];
  const out: Element[] = [];
  for (const n of fieldOf(g.map).nbrs[cell]!) {
    const p = byCell.get(n);
    if (p) for (const e of DEFENDERS[p.kind].elements) if (!own.includes(e) && !out.includes(e)) out.push(e);
  }
  return out;
}

/** How many defenders of its own branch grow right beside a tile. Only the Burrow counts its kin. */
export function kinOf(g: Garden, kind: DefenderId, cell: number, byCell = cellsOf(g)): number {
  const own = DEFENDERS[kind].elements;
  if (!own.length || g.folk !== 'burrow') return 0;
  return fieldOf(g.map).nbrs[cell]!.reduce((n, c) => { const p = byCell.get(c); return n + (p && DEFENDERS[p.kind].elements.some((e) => own.includes(e)) ? 1 : 0); }, 0);
}

export const cellsOf = (g: Pick<Garden, 'placed'>): Map<number, Standing> => new Map(g.placed.map((p) => [p.cell, p]));

/** Everyone whose song, light or roots reach others, with their grafts on. */
export interface Lifter { id: number; cell: number; kind: DefenderId; st: Strike }
export const liftersOf = (g: Pick<Garden, 'placed' | 'grafts'>): Lifter[] =>
  g.placed.filter((p) => p.kind !== 'bramble' && p.kind !== 'hive').map((p) => ({ id: p.id, cell: p.cell, kind: p.kind, st: strikeOf(p.kind, p.level, g.grafts) }))
    .filter((q) => q.st.heartens || q.st.stretches || q.st.hastens || q.st.rouses);

export function statsOf(g: Garden, p: Standing, byCell = cellsOf(g), lifters = liftersOf(g)): Stats {
  const f = fieldOf(g.map), def = DEFENDERS[p.kind], folk = FOLK[g.folk ?? 'wild'];
  const has = (id: GiftId) => g.gifts.includes(id);
  const bonuses: Bonus[] = [];
  const st: Stats = { ...strikeOf(p.kind, p.level, g.grafts), companions: [], kin: 0, bonuses };
  if (p.kind === 'hive') return st;
  if (p.kind === 'bramble') {
    st.harm = SHED_EFFECT.thorns[g.shed.thorns]!;
    if (g.shed.thorns) bonuses.push({ label: 'Sharp thorns', value: `+${st.harm - 1} damage` });
    if (has('barbs')) { st.harm += GIFT.barbs; st.pierce = true; bonuses.push({ label: 'Barbs', value: `+${GIFT.barbs} damage` }); }
    if (has('hawthorn')) { st.harm += GIFT.hawthorn; st.air = 'yes'; bonuses.push({ label: 'Tall brambles', value: `+${GIFT.hawthorn} damage` }); }
    if (has('tangle')) { st.slow = GIFT.tangle.slow; st.slowFor = GIFT.tangle.slowFor; }
    // Only the best of those near a bramble rouses it.
    let rouse = 0, by = '';
    for (const q of lifters) { const r = q.st.rouses; if (r && r.harm > rouse && near(f, q.cell, p.cell) <= r.range) { rouse = r.harm; by = DEFENDERS[q.kind].name; } }
    if (rouse) { st.harm += rouse; st.pierce = true; bonuses.push({ label: by, value: `+${rouse} damage` }); }
    return st;
  }
  const own = def.elements;
  let mult = folk.harm;
  const more = (label: string, by: number) => { mult *= by; bonuses.push({ label, value: `${pct(by - 1)} damage` }); };
  if (g.shed.can) more('Watering can', SHED_EFFECT.harm[g.shed.can]!);
  if (own.includes('water') && f.nbrs[p.cell]!.some((n) => f.terrain[n] === 'pond')) more('Next to a pond', SIEGE.pondBoost);
  if (f.terrain[p.cell] === 'rich') more('Rich soil', SIEGE.richHarm);
  // The folk's own rule.
  st.companions = companionsOf(g, p.kind, p.cell, byCell);
  if (st.companions.length) more('Companions', 1 + st.companions.length * SIEGE.companion * (has('companions') ? GIFT.companions : 1));
  st.kin = kinOf(g, p.kind, p.cell, byCell);
  if (st.kin) more('Kin', 1 + st.kin * RULE.kin * (has('kinship') ? GIFT.kinship : 1));
  const night = isNight(g, g.wave ?? 1), dark = night ? 1 : folk.id === 'dusk' && g.grafts?.includes('longdusk') ? 0.5 : 0;
  if (dark) more(night ? 'Night' : 'Long dusk', 1 + (RULE.night.harm + st.night) * dark);
  if (folk.id === 'grove' && p.waves) more('Deep roots', 1 + Math.min(RULE.roots.most * st.ages, p.waves * RULE.roots.each * st.ages * (has('leafmould') ? GIFT.leafmould : 1)));
  if (folk.id === 'flock' && p.moved && has('thermals')) more('Thermals', GIFT.thermals);
  if (has('whetstone') && own.includes('earth')) more('Whetstone', GIFT.whetstone);
  if (has('wildflowers') && p.level === 0) more('Wildflowers', GIFT.wildflowers);
  if (has('pruning') && p.level === def.levels.length - 1) more('Full grown', GIFT.pruning);
  if (has('purestrain') && g.elements.length === 1) more('Specialist', GIFT.purestrain);
  if (has('vigour') && own.length >= 2) more('Hybrid vigor', GIFT.vigour);
  if (has('oldhands') && p.stopped) more('Experience', 1 + Math.min(GIFT.oldhands.most, p.stopped * GIFT.oldhands.each));
  if (st.keen && p.stopped) more(p.kind === 'pitcher' ? 'Pests defeated' : 'Digest', 1 + Math.min(st.keen.most, p.stopped * st.keen.each));
  if (st.hoard && g.coins) more('Winter store', 1 + Math.min(st.hoard.most, Math.floor(g.coins / 10) * st.hoard.each));

  const reach = (label: string, by: number) => { st.range += by; bonuses.push({ label, value: `+${round(by)} range` }); };
  if (f.terrain[p.cell] === 'rich') reach('Rich soil', SIEGE.richReach);
  if (has('mulch')) reach('Mulch', GIFT.mulch);
  if (has('tailwind') && own.includes('air')) reach('Tailwind', GIFT.tailwind);
  if (dark) reach('Night', RULE.night.reach * dark);

  // Only the best song or light of each kind lifts a defender, and never its own; with Harmony, the rest add half of theirs.
  const lift = (kind: 'heartens' | 'stretches' | 'hastens') => {
    const heard = lifters.filter((q) => { const a = q.id !== p.id ? q.st[kind] : null; return a && near(f, q.cell, p.cell) <= a.range; }).sort((a, b) => b.st[kind]!.by - a.st[kind]!.by);
    if (!heard.length) return null;
    const extra = g.grafts?.includes('harmony') ? heard.slice(1).reduce((n, q) => n + q.st[kind]!.by / 2, 0) : 0;
    return { by: heard[0]!.st[kind]!.by + extra, label: DEFENDERS[heard[0]!.kind].name };
  };
  const hearten = lift('heartens'), stretch = lift('stretches'), hasten = lift('hastens');
  if (hearten) more(hearten.label, 1 + hearten.by);
  if (stretch) reach(stretch.label, stretch.by);
  if (hasten) { st.every /= 1 + hasten.by; bonuses.push({ label: hasten.label, value: `${pct(hasten.by)} attack speed` }); }
  if (has('heatwave') && own.includes('sun')) { st.every /= GIFT.heatwave; bonuses.push({ label: 'Heat wave', value: `${pct(GIFT.heatwave - 1)} attack speed` }); }
  st.harm *= mult;
  if (st.patch) st.patch = { ...st.patch, harm: st.patch.harm * mult };

  if (has('spring') && own.includes('water')) {
    st.slow = Math.min(st.slow, GIFT.spring.slow); st.slowFor = Math.max(st.slowFor, GIFT.spring.slowFor);
    bonuses.push({ label: 'Cold spring', value: `slows ${Math.round((1 - GIFT.spring.slow) * 100)}%` });
  }
  return st;
}

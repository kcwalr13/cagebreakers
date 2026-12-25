/**
 * What a plant or defender does where it stands: its level's numbers, changed by the ground under it,
 * its companions, the sunflowers and porcupines near it, the Shed and the season's gifts. The wave
 * reads these, and so does the screen, so what a player is told is what happens.
 */
import {
  type Aim, DEFENDERS, type DefenderId, type Element, GIFT, type GiftId, SHED_EFFECT, SIEGE, type ShedId,
} from '../../content/siege';
import { type Field, fieldOf } from './field';

export interface Standing { id: number; kind: DefenderId; level: number; cell: number; aim?: Aim; stopped?: number }

/** What of a season bears on its defenders. */
export interface Garden {
  map: string;
  placed: readonly Standing[];
  elements: readonly Element[];
  shed: Record<ShedId, number>;
  gifts: readonly GiftId[];
}

export interface Bonus { label: string; value: string }

export interface Stats {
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
  /** Other elements growing right beside it. */
  companions: Element[];
  /** Everything that changed its numbers, for the screen. */
  bonuses: Bonus[];
}

const near = (f: Field, a: number, b: number) => Math.hypot(f.mids[a]!.x - f.mids[b]!.x, f.mids[a]!.y - f.mids[b]!.y);
const pct = (x: number) => `${x >= 0 ? '+' : '−'}${Math.round(Math.abs(x) * 100)}%`;

/** The elements beside a tile that a defender of this kind isn't made of. */
export function companionsOf(g: Garden, kind: DefenderId, cell: number, byCell = cellsOf(g)): Element[] {
  const own = DEFENDERS[kind].elements;
  if (!own.length) return [];
  const out: Element[] = [];
  for (const n of fieldOf(g.map).nbrs[cell]!) {
    const p = byCell.get(n);
    if (p) for (const e of DEFENDERS[p.kind].elements) if (!own.includes(e) && !out.includes(e)) out.push(e);
  }
  return out;
}

export const cellsOf = (g: Pick<Garden, 'placed'>): Map<number, Standing> => new Map(g.placed.map((p) => [p.cell, p]));

export function statsOf(g: Garden, p: Standing, byCell = cellsOf(g)): Stats {
  const f = fieldOf(g.map), def = DEFENDERS[p.kind], lv = def.levels[p.level]!;
  const has = (id: GiftId) => g.gifts.includes(id);
  const bonuses: Bonus[] = [];
  const st: Stats = {
    harm: lv.damage, range: lv.range, every: lv.every, splash: lv.splash ?? 0, targets: lv.targets ?? 1, slow: lv.slow ?? 1, slowFor: lv.slowFor ?? 0,
    push: lv.push ?? 0, venom: lv.venom?.share ?? 0, venomFor: lv.venom?.seconds ?? 0, stun: lv.stun ?? 0, leaps: lv.leaps ?? 0, air: def.air, pierce: def.pierce, companions: [], bonuses,
  };
  if (p.kind === 'hive') return st;
  if (p.kind === 'bramble') {
    st.harm = SHED_EFFECT.thorns[g.shed.thorns]!;
    if (g.shed.thorns) bonuses.push({ label: 'Sharp thorns', value: `+${st.harm - 1}` });
    if (has('barbs')) { st.harm += GIFT.barbs; st.pierce = true; bonuses.push({ label: 'Barbs', value: `+${GIFT.barbs}` }); }
    if (has('hawthorn')) { st.harm += GIFT.hawthorn; st.air = 'yes'; bonuses.push({ label: 'Hawthorn', value: `+${GIFT.hawthorn}` }); }
    if (has('tangle')) { st.slow = GIFT.tangle.slow; st.slowFor = GIFT.tangle.slowFor; }
    // Only the best porcupine near a bramble rouses it.
    let rouse = 0;
    for (const q of g.placed) {
      const r = q.kind === 'porcupine' ? DEFENDERS.porcupine.levels[q.level]!.rouses! : null;
      if (r && r.harm > rouse && near(f, q.cell, p.cell) <= r.range) rouse = r.harm;
    }
    if (rouse) { st.harm += rouse; st.pierce = true; bonuses.push({ label: 'Porcupine', value: `+${rouse}` }); }
    return st;
  }
  const own = def.elements;
  let mult = 1;
  const more = (label: string, by: number) => { mult *= by; bonuses.push({ label, value: pct(by - 1) }); };
  if (g.shed.can) more('Watering can', SHED_EFFECT.harm[g.shed.can]!);
  if (own.includes('water') && f.nbrs[p.cell]!.some((n) => f.terrain[n] === 'pond')) more('By the pond', SIEGE.pondBoost);
  st.companions = companionsOf(g, p.kind, p.cell, byCell);
  if (st.companions.length) more('Companions', 1 + st.companions.length * SIEGE.companion * (has('companions') ? GIFT.companions : 1));
  if (has('whetstone') && own.includes('earth')) more('Whetstone', GIFT.whetstone);
  if (has('wildflowers') && p.level === 0) more('Wildflowers', GIFT.wildflowers);
  if (has('pruning') && p.level === def.levels.length - 1) more('Hard pruning', GIFT.pruning);
  if (has('purestrain') && g.elements.length === 1) more('Pure strain', GIFT.purestrain);
  if (has('vigour') && own.length >= 2) more('Hybrid vigour', GIFT.vigour);
  if (has('oldhands') && p.stopped) more('Old hands', 1 + Math.min(GIFT.oldhands.most, p.stopped * GIFT.oldhands.each));
  st.harm *= mult;

  const reach = (label: string, by: number) => { st.range += by; bonuses.push({ label, value: `+${by} reach` }); };
  if (f.terrain[p.cell] === 'rich') reach('Rich soil', SIEGE.richReach);
  if (has('mulch')) reach('Mulch', GIFT.mulch);
  if (has('tailwind') && own.includes('air')) reach('Tailwind', GIFT.tailwind);

  // Only the best sunflower or peacock near a defender quickens it, and never itself.
  let haste = 0, by = '';
  for (const q of g.placed) {
    const h = q.id !== p.id ? DEFENDERS[q.kind].levels[q.level]!.hastens : undefined;
    if (h && h.by > haste && near(f, q.cell, p.cell) <= h.range) { haste = h.by; by = DEFENDERS[q.kind].name; }
  }
  if (haste) { st.every /= 1 + haste; bonuses.push({ label: by, value: `${pct(haste)} pace` }); }
  if (has('heatwave') && own.includes('sun')) { st.every /= GIFT.heatwave; bonuses.push({ label: 'Heat wave', value: `${pct(GIFT.heatwave - 1)} pace` }); }

  if (has('spring') && own.includes('water')) {
    st.slow = Math.min(st.slow, GIFT.spring.slow); st.slowFor = Math.max(st.slowFor, GIFT.spring.slowFor);
    bonuses.push({ label: 'Cold spring', value: 'slows' });
  }
  return st;
}

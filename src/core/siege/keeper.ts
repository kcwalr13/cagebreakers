/**
 * A keeper as the rules see them: their level from what they've learned, and their numbers from their
 * level and the skills chosen. The wave moves them about (sim.ts); the season keeps them (run.ts).
 */
import { KEEPER, KEEPERS, type KeeperId, type Knack, type Traits } from '../../content/keepers';
import { GIFT, type GiftId } from '../../content/siege';

/** The season's keeper: what they've learned, the skills chosen in order, and the tile they stand on. */
export interface KeeperNow {
  kind: KeeperId;
  learned: number;
  skills: string[];
  post: number;
  /** Harm done in the last wave, and pests stopped all season. */
  dealt?: number;
  stopped?: number;
}

/** What has to be learned, all told, to be at a level. */
export function learnedFor(level: number): number {
  const t = KEEPER.levels;
  return level <= 1 ? 0 : level - 2 < t.length ? t[level - 2]! : t[t.length - 1]! + (level - 1 - t.length) * KEEPER.beyond;
}
export function levelOf(learned: number): number {
  let level = 1;
  while (learned >= learnedFor(level + 1)) level++;
  return level;
}
/** How far through their level a keeper is, 0 to 1. */
export function towardNext(learned: number): number {
  const level = levelOf(learned), from = learnedFor(level);
  return (learned - from) / (learnedFor(level + 1) - from);
}

/** The next pair of skills to choose between, or null when there's none to choose yet. */
export function choiceOf(k: Pick<KeeperNow, 'kind' | 'learned' | 'skills'>): readonly [Knack, Knack] | null {
  const n = k.skills.length;
  return n < levelOf(k.learned) - 1 ? KEEPERS[k.kind].skills[n] ?? null : null;
}
export const knackOf = (kind: KeeperId, id: string): Knack | undefined => KEEPERS[kind].skills.flat().find((x) => x.id === id);

const KEYS = Object.keys(KEEPERS.badger.traits) as (keyof Traits)[];

/** A keeper's numbers at a level with their skills (what each sets, then adds, then multiplies) and the season's gifts. */
export function traitsOf(kind: KeeperId, level: number, skills: readonly string[], gifts: readonly GiftId[] = []): Traits {
  const t: Traits = { ...KEEPERS[kind].traits };
  const full = Math.min(level - 1, KEEPER.levels.length), late = KEEPER.late ** (level - 1 - full);
  t.harm *= KEEPER.harm ** full * late;
  t.spirit *= KEEPER.toughness ** full * late;
  t.auraScratch *= full + 1;
  for (const id of skills) {
    const k = knackOf(kind, id);
    if (!k) continue;
    for (const key of KEYS) {
      if (k.set?.[key] !== undefined) t[key] = k.set[key];
      if (k.add?.[key] !== undefined) t[key] += k.add[key];
      if (k.times?.[key] !== undefined) t[key] *= k.times[key];
    }
  }
  if (gifts.includes('tea')) t.callRest *= GIFT.tea;
  if (gifts.includes('boots')) { t.stride *= GIFT.boots.stride; t.spirit *= GIFT.boots.spirit; }
  return t;
}

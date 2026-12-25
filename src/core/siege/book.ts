/**
 * What Garden Siege remembers between seasons: the best of each garden at each level, the pests met so
 * far, and the daily season. Pure: the app passes days in as 'YYYY-MM-DD'.
 */
import { type PestId, PESTS, SKILL_IDS, type SkillId, skillById } from '../../content/siege';
import { KEEPER_IDS, type KeeperId } from '../../content/keepers';
import { FOLK, FOLK_IDS, type FolkId } from '../../content/siege-folk';
import { MAPS, gardenOf } from '../../content/siege-maps';
import { stream } from '../rng';
import { type SiegeState, siegeScore } from './run';

/** The best of a garden at a level: its score, whether it was held, with no seedling lost, and the furthest wave held past the season. */
export interface Mark { best: number; won: boolean; clean: boolean; beyond: number }

export interface SiegeBook {
  v: 2;
  marks: Record<string, Partial<Record<SkillId, Mark>>>;
  met: PestId[];
  /** The best score of each daily season, by day. */
  days: Record<string, number>;
  /** The garden and level last chosen, for the picker. */
  last: { map: string; skill: SkillId };
  /** Seasons held with each keeper. */
  keepers: Partial<Record<KeeperId, number>>;
  /** Seasons held with each folk, and the hardest level each has held a garden at. */
  folk: Partial<Record<FolkId, { held: number; at: SkillId }>>;
}

export const emptyBook = (): SiegeBook => ({ v: 2, marks: {}, met: [], days: {}, last: { map: MAPS[0]!.id, skill: 'gardener' }, keepers: {}, folk: {} });

/** Reads a saved book. Before levels there was one best score for each garden, all as a Gardener. */
export function migrateBook(saved: unknown): SiegeBook {
  const x = saved as (Partial<Omit<SiegeBook, 'v'>> & { v?: number; best?: number; maps?: Record<string, number> }) | null;
  if (!x || typeof x !== 'object') return emptyBook();
  if (x.v === 2) return { ...emptyBook(), ...(x as SiegeBook) };
  const book = emptyBook();
  const maps = x.maps ?? (x.best ? { [MAPS[0]!.id]: x.best } : {});
  for (const [map, best] of Object.entries(maps)) if (best > 0) book.marks[map] = { gardener: { best, won: false, clean: false, beyond: 0 } };
  return book;
}

/** Whether a season held without a seedling lost up to the end of its last wave. */
const cleanOf = (s: SiegeState) => s.records.slice(0, 20).every((r) => r.eaten === 0);

/** Writes a finished season (or one won and being played on) into the book. */
export function recordSeason(was: SiegeBook, s: SiegeState): SiegeBook {
  const kind = s.phase === 'won' ? s.keeper?.kind : undefined;
  let book = kind ? { ...was, keepers: { ...was.keepers, [kind]: (was.keepers[kind] ?? 0) + 1 } } : was;
  if (s.phase === 'won') {
    const f = s.folk ?? 'wild', had = book.folk[f];
    book = { ...book, folk: { ...book.folk, [f]: { held: (had?.held ?? 0) + 1, at: had && SKILL_IDS.indexOf(had.at) > SKILL_IDS.indexOf(s.skill) ? had.at : s.skill } } };
  }
  return recordMark(book, s);
}
function recordMark(book: SiegeBook, s: SiegeState): SiegeBook {
  const score = siegeScore(s), won = s.phase === 'won' || s.endless;
  if (s.day) return { ...book, days: { ...book.days, [s.day]: Math.max(book.days[s.day] ?? 0, score.total) } };
  const map = gardenOf(s.map).id, was = book.marks[map]?.[s.skill];
  const mark: Mark = {
    best: Math.max(was?.best ?? 0, score.total), won: won || !!was?.won, clean: (won && cleanOf(s)) || !!was?.clean, beyond: Math.max(was?.beyond ?? 0, Math.max(0, score.beyond)),
  };
  return { ...book, marks: { ...book.marks, [map]: { ...book.marks[map], [s.skill]: mark } } };
}

/** Notes pests met, layers and broods included. */
export function meet(book: SiegeBook, kinds: readonly PestId[]): SiegeBook {
  const met = new Set(book.met);
  const add = (k: PestId) => { if (met.has(k)) return; met.add(k); const p = PESTS[k]; if (p.child) add(p.child.kind); if (p.brood) add(p.brood.kind); };
  kinds.forEach(add);
  return met.size === book.met.length ? book : { ...book, met: [...met] };
}

/** Medals: a garden held at a level, out of every garden at every level. */
export function medals(book: SiegeBook): { have: number; of: number; clean: number } {
  let have = 0, clean = 0;
  for (const m of MAPS) for (const s of SKILL_IDS) { const k = book.marks[m.id]?.[s]; if (k?.won) have++; if (k?.clean) clean++; }
  return { have, of: MAPS.length * SKILL_IDS.length, clean };
}

/** The best score anywhere. */
export const bestEver = (book: SiegeBook): number => Math.max(0, ...Object.values(book.marks).flatMap((m) => Object.values(m).map((k) => k!.best)));

/** A day's season, the same for everyone: a garden, a level, a keeper, who they lead, and a seed. */
export function dailySeason(day: string): { seed: string; map: string; skill: SkillId; keeper: KeeperId; folk: FolkId } {
  const rng = stream('siege.daily', day);
  const map = rng.pick(MAPS).id, skill = rng.weighted<SkillId>([['gardener', 3], ['greenthumb', 2]]), keeper = rng.pick(KEEPER_IDS);
  // More often the keeper's own folk than the Wild Garden.
  const folk = rng.weighted<FolkId>([[FOLK_IDS.find((f) => FOLK[f].keeper === keeper)!, 2], ['wild', 1]]);
  return { seed: `DAY${day.replace(/-/g, '')}`, map, skill: skillById(skill).id, keeper, folk };
}

/**
 * What comes in each wave of a season: a pure function of the season's seed and its level of
 * difficulty. The seed picks one way for each wave to go; the wave's strength is shared out among its
 * pests; giants lead the later waves at the harder levels. Playing on after the last wave draws on the
 * late waves' ways, with a boss every tenth.
 */
import { BEYOND, BEYOND_BOSS, PESTS, type PestId, SEASON, SEASON_WAVES, SIEGE, type SkillId, type Theme, skillById } from '../../content/siege';
import { stream } from '../rng';

/** A group of one kind of pest in a wave: `count` of them, `gap` seconds apart, the first `at` seconds in. */
export interface Group { kind: PestId; count: number; gap: number; at: number; giants: number }

/** One pest to come: the tick it arrives, counted from the wave's start. */
export interface Coming { tick: number; kind: PestId; wave: number; giant: boolean }

export interface Season { seed: string; skill: SkillId }

/** How strong a wave's pests are, over the first wave's. Past the season it goes on growing. */
export function toughness(wave: number): number {
  const t = SIEGE.toughness;
  return wave <= t.length ? t[wave - 1]! : t[t.length - 1]! * SIEGE.endlessTougher ** (wave - t.length);
}

/** How strong a wave's pests are at a level of difficulty: a harder level's comes on over the first waves. */
export function strengthAt(skill: SkillId, wave: number): number {
  const by = skillById(skill).strength;
  return toughness(wave) * (by <= 1 ? by : 1 + (by - 1) * Math.min(1, wave / SIEGE.levelIn));
}

/** A pest's strength, over its own in the first wave, in a wave of strength `scale`. */
export const grownBy = (kind: PestId, scale: number): number => scale ** (PESTS[kind].grows ?? 1);

export const isBossWave = (wave: number) => wave % 10 === 0;

const waves = new Map<string, Group[]>();

/** The groups of pests in a wave. */
export function waveOf(s: Season, wave: number): Group[] {
  const key = `${s.seed}:${s.skill}:${wave}`;
  const known = waves.get(key);
  if (known) return known;
  const skill = skillById(s.skill);
  const rng = stream(s.seed, `siege.wave:${wave}`);
  const inSeason = SEASON[wave - 1];
  const theme: Theme = rng.pick(inSeason ? inSeason.themes : isBossWave(wave) ? BEYOND_BOSS : BEYOND);
  const beyond = Math.max(0, wave - SEASON_WAVES);
  const strength = (inSeason?.strength ?? (isBossWave(wave) ? SIEGE.endlessBoss : SIEGE.endlessFrom)) * skill.swarm * SIEGE.endlessMore ** beyond;
  const giants = (skill.giantsFrom !== null && wave >= skill.giantsFrom ? 1 : 0) + (skill.pairsFrom !== null && wave >= skill.pairsFrom ? 1 : 0);
  const out = theme.map((part): Group => ({
    kind: part.kind, gap: part.gap, at: part.at, giants: 0,
    // A boss's count is its share of the season's wave, however many others the level brings.
    count: Math.max(1, Math.round((PESTS[part.kind].boss ? (strength / skill.swarm) * part.share : strength * part.share) / PESTS[part.kind].threat)),
  }));
  // Giants lead the wave's biggest group that isn't a boss.
  const lead = out.filter((g) => !PESTS[g.kind].boss).sort((a, b) => b.count * PESTS[b.kind].threat - a.count * PESTS[a.kind].threat)[0];
  if (lead && giants) lead.giants = Math.min(giants, lead.count);
  waves.set(key, out);
  return out;
}

/** A wave's pests in the order they come. */
export function waveQueue(s: Season, wave: number): Coming[] {
  const out: (Coming & { order: number })[] = [];
  let order = 0;
  for (const g of waveOf(s, wave)) {
    for (let i = 0; i < g.count; i++) out.push({ tick: Math.round((g.at + i * g.gap) / SIEGE.tick), kind: g.kind, wave, giant: i < g.giants, order: order++ });
  }
  return out.sort((a, b) => a.tick - b.tick || a.order - b.order).map(({ tick, kind, wave: w, giant }) => ({ tick, kind, wave: w, giant }));
}

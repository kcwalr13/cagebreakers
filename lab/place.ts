/**
 * Garden Siege's placement lab: what good placement is worth. The same maze and the same defenders, put where
 * they reach the most and suit the ground, or anywhere; and how many times stronger a wave the first holds.
 *
 *   npx tsx lab/place.ts [--maps kitchen,warren] [--folk dusk] [--set SIEGE.richHarm=1.5]
 */
import { DEFENDERS, type DefenderId, SKILLS } from '../src/content/siege';
import { BRANCHES, FOLK, type FolkId } from '../src/content/siege-folk';
import { MAPS } from '../src/content/siege-maps';
import { stream } from '../src/core/rng';
import { fieldOf } from '../src/core/siege/field';
import { type SiegeState, actSiege, newSiege, startWave } from '../src/core/siege/run';
import { runWave } from '../src/core/siege/sim';
import { companionsOf, kinOf } from '../src/core/siege/stats';
import { waveOf } from '../src/core/siege/waves';
import { SIEGE } from '../src/content/siege';
import { RULE } from '../src/content/siege-folk';
import { coverage, wallsOf } from './siege';

const args = process.argv.slice(2);
const flag = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const maps = flag('--maps')?.split(',') ?? MAPS.map((m) => m.id), folk = (flag('--folk') ?? 'wild') as FolkId;
const WAVES: [string, number, string][] = [['crowd', 16, 'snail'], ['armour', 13, 'beetle'], ['flyers', 12, 'moth'], ['boss', 10, 'greatSnail']];
const seeds = WAVES.map(([, w, k]) => { for (let i = 0; ; i++) if (waveOf({ seed: `T${i}`, skill: 'gardener' } as never, w)[0]!.kind === k) return `T${i}`; });

const team: [DefenderId, number][] = FOLK[folk].branches.flatMap((b) => { const k = BRANCHES[b].defender; return [[k, 2], [k, 1], [k, 1]] as [DefenderId, number][]; });
function garden(map: string, how: (s: SiegeState, kind: DefenderId, level: number) => number): SiegeState {
  let s = { ...newSiege('BASE', 'x', map, 'gardener', undefined, undefined, folk), coins: 1e6 } as SiegeState;
  for (const c of wallsOf(fieldOf(map)).flat()) { const r = actSiege(s, { type: 'plant', cell: c }); if (r.ok) s = r.state; }
  s.elements = [...FOLK[folk].branches];
  for (const [kind, level] of team) { const id = how(s, kind, level), p = s.placed.find((x) => x.id === id)!; p.kind = kind; p.level = level; p.waves = 8; }
  return { ...s, coins: 60 };
}
const best = (s: SiegeState, kind: DefenderId, level: number) => s.placed.filter((p) => p.kind === 'bramble')
  .map((p) => ({ id: p.id, v: coverage(s, kind, p.cell, level) * (1 + SIEGE.companion * companionsOf(s, kind, p.cell).length + RULE.kin * kinOf(s, kind, p.cell)) })).sort((a, b) => b.v - a.v)[0]!.id;
const anywhere = (n: number) => { const rng = stream('place', String(n)); return (s: SiegeState) => rng.pick(s.placed.filter((p) => p.kind === 'bramble')).id; };
function holds(s: SiegeState, i: number): number {
  const wave = WAVES[i]![1], skill = SKILLS.gardener as { strength: number }, was = skill.strength;
  let lo = 0.02, hi = 120;
  for (let n = 0; n < 9; n++) {
    const mid = Math.sqrt(lo * hi);
    skill.strength = mid;
    const w = startWave({ ...s, seed: seeds[i]!, wave });
    w.queue = w.queue.filter((c) => c.kind === WAVES[i]![2]);
    runWave(w);
    if (w.eaten <= 5) lo = mid; else hi = mid;
  }
  skill.strength = was;
  return Math.sqrt(lo * hi);
}
const all: number[] = [];
for (const m of maps) {
  const good = garden(m, best), any = [1, 2, 3, 4].map((n) => garden(m, anywhere(n)));
  const gain = WAVES.map((_, i) => holds(good, i) / (any.reduce((n, g) => n + holds(g, i), 0) / any.length));
  all.push(...gain);
  console.log(`${m.padEnd(10)} ${WAVES.map(([n], i) => `${n} ×${gain[i]!.toFixed(2)}`).join('  ')}   mean ×${(gain.reduce((a, b) => a + b, 0) / gain.length).toFixed(2)}`);
}
console.log(`good placement holds waves ×${(all.reduce((a, b) => a + b, 0) / all.length).toFixed(2)} as strong as placing anywhere`);
void DEFENDERS;

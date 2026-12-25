/**
 * Garden Siege's "who does the work" lab. Bots play whole games and play on after a win, and it says, a
 * few waves at a time: the keeper's share of the damage, and which pests took the seedlings.
 *
 *   npx tsx lab/who.ts [games] [--maps kitchen,warren] [--levels gardener] [--bots Hands] [--folk dusk] [--to 35]
 */
import { PESTS, type PestId, type SkillId } from '../src/content/siege';
import { FOLK, FOLK_IDS, type FolkId } from '../src/content/siege-folk';
import { MAPS } from '../src/content/siege-maps';
import { BOTS, play } from './siege';

const args = process.argv.slice(2);
const flag = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const games = Number(args.find((a) => /^\d+$/.test(a)) ?? 4), to = Number(flag('--to') ?? 35);
const maps = flag('--maps')?.split(',') ?? MAPS.map((m) => m.id), levels = (flag('--levels') ?? 'gardener').split(',') as SkillId[], bots = (flag('--bots') ?? 'Hands').split(',');
const folks = (flag('--folk') === 'all' ? FOLK_IDS : [flag('--folk') ?? 'wild']) as FolkId[];

const WAYS = ['walkers', 'moths from caterpillars', 'other flyers', 'moles', 'grasshoppers', 'bosses'] as const;
const wayOf = (k: PestId, hatched: boolean) => (PESTS[k].boss ? 5 : PESTS[k].moves === 'flies' ? (hatched ? 1 : 2) : PESTS[k].moves === 'digs' ? 3 : PESTS[k].moves === 'hops' ? 4 : 0);

for (const level of levels) for (const bot of bots) for (const folk of folks) {
  const lvl = new Map<number, number>(), hero = new Map<number, number>(), all = new Map<number, number>(), lost = new Map<number, number[]>(), reach: number[] = [], last: number[] = WAYS.map(() => 0);
  let won = 0, spare = 0, n = 0;
  maps.forEach((id, m) => {
    for (let i = 0; i < games; i++) {
      const s = play(id, level, BOTS[bot]!, i * 11 + m, undefined, folk, { to, seen(w, state, through) {
        const wave = w.waves[0]!.wave, b = Math.floor((wave - 1) / 5);
        const h = w.hero?.dealt ?? 0, t = w.towers.reduce((x, y) => x + y.dealt, 0);
        hero.set(b, (hero.get(b) ?? 0) + h / Math.max(1, h + t)); all.set(b, (all.get(b) ?? 0) + 1);
        if (w.hero) lvl.set(b, (lvl.get(b) ?? 0) + w.hero.level);
        const by = lost.get(b) ?? WAYS.map(() => 0);
        const now = WAYS.map(() => 0);
        for (const [key, x] of Object.entries(through)) { const [k, hatched] = key.split(':'); now[wayOf(k as PestId, hatched === 'h')]! += x; }
        now.forEach((x, j) => { by[j]! += x; });
        lost.set(b, by);
        if (state.seedlings <= 0) { const most = now.indexOf(Math.max(...now)); last[most]!++; }
        if (wave === 20) { spare += state.coins; n++; }
      } });
      reach.push(s.wave); if (s.wave > 20 || s.phase === 'won') won++;
    }
  });
  console.log(`${level} ${bot} ${FOLK[folk].name}: won ${won}/${reach.length}, got to wave ${(reach.reduce((a, b) => a + b, 0) / reach.length).toFixed(1)} on average (${reach.join(' ')})${n ? `, ${(spare / n).toFixed(0)} coins unspent after wave 20` : ''}`);
  for (const b of [...all.keys()].sort((x, y) => x - y)) {
    const l = lost.get(b)!, sum = l.reduce((x, y) => x + y, 0);
    console.log(`  waves ${String(b * 5 + 1).padStart(2)}-${String(b * 5 + 5).padEnd(2)}  keeper ${(100 * hero.get(b)! / all.get(b)!).toFixed(0).padStart(3)}% of damage, level ${((lvl.get(b) ?? 0) / all.get(b)!).toFixed(1)}   seedlings lost ${(sum / all.get(b)!).toFixed(2)} a wave: ${WAYS.map((w, i) => (l[i] ? `${w} ${(100 * l[i]! / sum).toFixed(0)}%` : '')).filter(Boolean).join(', ')}`);
  }
  console.log(`  what ended the lost games: ${WAYS.map((w, i) => (last[i] ? `${w} ${last[i]}` : '')).filter(Boolean).join(', ') || 'nothing did'}`);
}

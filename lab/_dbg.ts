import { play, BOTS } from './siege';
import { DEFENDERS } from '../src/content/siege';
const s = play('kitchen', 'gardener', BOTS.Chaser!, 3, undefined, 'wild', { to: 45, seen(w, st) {
  const wave = w.waves[0]!.wave; if (![15, 20, 22, 26, 32, 40, 45].includes(wave)) return;
  const by = new Map<string, number>(); for (const t of w.towers) by.set(`${t.kind}${t.level}`, (by.get(`${t.kind}${t.level}`) ?? 0) + t.dealt);
  const all = [...by.values()].reduce((a, b) => a + b, 0);
  const counts = new Map<string, number>(); for (const p of st.placed) counts.set(`${p.kind}${p.level}`, (counts.get(`${p.kind}${p.level}`) ?? 0) + 1);
  console.log(`wave ${wave}: ticks ${w.tick}, coins ${st.coins}, gifts ${st.gifts.join(' ')}; ` + [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k}×${counts.get(k)} ${(100 * v / all).toFixed(0)}%`).join(', '));
  const top = [...w.towers].sort((a, b) => b.dealt - a.dealt)[0]!; console.log('   top', top.kind, top.level, 'harm', top.stats.harm.toFixed(0), 'every', top.stats.every.toFixed(2), 'big', top.stats.big, 'keen', JSON.stringify(top.stats.keen), top.stats.bonuses.map((b) => b.label + ' ' + b.value).join('; '));
  void DEFENDERS;
} });
console.log(s.wave, s.phase, s.grafts.join(' '));

/**
 * Garden Siege's tower lab: how much each defender and graft is worth. It takes one mazed garden with a
 * plain team, works out how much stronger each kind of wave could get before the garden lets more than
 * a few seedlings go, then swaps the thing being tested in and works it out again. What it prints is the
 * gain in per cent, wave by wave, so a dud shows as a row of small numbers and a specialist as one big one.
 *
 *   npx tsx lab/towers.ts [folk] [--tier 2] [--grafts] [--map kitchen]
 */
import { DEFENDERS, type DefenderId, SKILLS } from '../src/content/siege';
import { BRANCHES, FOLK, FOLK_IDS, type FolkId, GRAFTS } from '../src/content/siege-folk';
import { fieldOf } from '../src/core/siege/field';
import { type SiegeState, actSiege, newSiege, startWave } from '../src/core/siege/run';
import { runWave } from '../src/core/siege/sim';
import { waveOf } from '../src/core/siege/waves';
import { coverage, wallsOf } from './siege';

const args = process.argv.slice(2);
const flag = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const folks = args.filter((a) => (FOLK_IDS as readonly string[]).includes(a)) as FolkId[];
const map = flag('--map') ?? 'kitchen';

/** Waves made of one thing each, taken from seeds whose wave has it: everything else is left out. */
const WAVES: [string, number, string][] = [['crowd', 16, 'snail'], ['armour', 13, 'beetle'], ['flyers', 12, 'moth'], ['swarm', 14, 'aphids'], ['guard', 15, 'shieldbug'], ['boss', 20, 'greatSnail']];
const seedFor = (wave: number, kind: string): string => { for (let i = 0; ; i++) { const seed = `T${i}`; if (waveOf({ seed, skill: 'gardener' } as never, wave)[0]!.kind === kind) return seed; } };
const seeds = WAVES.map(([, w, k]) => seedFor(w, k));

/** A mazed garden of brambles with the folk's starters at their best, a few of each branch, in the spots that see the most. */
function garden(folk: FolkId, each: number): SiegeState {
  let s = { ...newSiege('BASE', 'x', map, 'gardener', undefined, undefined, folk), coins: 1e6 } as SiegeState;
  const f = fieldOf(map);
  for (const c of wallsOf(f).flat()) { const r = actSiege(s, { type: 'plant', cell: c }); if (r.ok) s = r.state; }
  s.elements = [...FOLK[folk].branches];
  for (let i = 0; i < each; i++) for (const b of FOLK[folk].branches) {
    const kind = BRANCHES[b].defender;
    const spot = s.placed.filter((p) => p.kind === 'bramble').sort((x, y) => coverage(s, kind, y.cell, 2) - coverage(s, kind, x.cell, 2))[0]!;
    spot.kind = kind; spot.level = 2;
  }
  s.placed.forEach((p) => { if (p.kind !== 'bramble') { p.waves = 8; p.stopped = 20; } });
  return { ...s, coins: 60 };
}
/** The strength at which a wave starts to get more than a few seedlings, by halving. */
function holds(s: SiegeState, i: number): number {
  const wave = WAVES[i]![1], skill = SKILLS.gardener as { strength: number }, was = skill.strength;
  let lo = 0.02, hi = 120;
  for (let n = 0; n < 9; n++) {
    const mid = Math.sqrt(lo * hi);
    skill.strength = mid <= 1 ? mid : 1 + (mid - 1);
    const w = startWave({ ...s, seed: seeds[i]!, wave });
    w.queue = w.queue.filter((c) => c.kind === WAVES[i]![2]);
    runWave(w);
    if (w.eaten <= 5) lo = mid; else hi = mid;
  }
  skill.strength = was;
  return Math.sqrt(lo * hi);
}
const line = (name: string, base: number[], now: number[], more = '') => {
  const g = now.map((x, i) => x / base[i]! - 1), mean = g.reduce((a, b) => a + b, 0) / g.length;
  console.log(`  ${name.padEnd(17)} ${g.map((x) => `${(100 * x).toFixed(0).padStart(4)}%`).join(' ')}   mean ${(100 * mean).toFixed(0).padStart(3)}%${more}`);
};

for (const folk of folks.length ? folks : FOLK_IDS) {
  const s = garden(folk, folk === 'wild' ? 3 : 4), base = WAVES.map((_, i) => holds(s, i));
  console.log(`${FOLK[folk].name}   holds ${base.map((b) => b.toFixed(2)).join(' ')}\n  ${''.padEnd(17)} ${WAVES.map(([n]) => n.padStart(5)).join(' ')}`);
  const team = (Object.keys(DEFENDERS) as DefenderId[]).filter((k) => DEFENDERS[k].tier >= 2 && DEFENDERS[k].elements.every((e) => BRANCHES[e].folk === folk));
  /** The base garden with some of a branch's starters grown into a kind at its best. */
  const grown = (kind: DefenderId, n: number) => {
    const t = structuredClone(s), own = DEFENDERS[kind].elements;
    const from = t.placed.filter((p) => DEFENDERS[p.kind].tier === 1 && DEFENDERS[p.kind].elements.some((e) => own.includes(e))).sort((x, y) => coverage(t, kind, y.cell, 2) - coverage(t, kind, x.cell, 2));
    for (const p of from.slice(0, n)) { p.kind = kind; p.level = 2; }
    return t;
  };
  if (!args.includes('--grafts')) for (const tier of flag('--tier') ? [Number(flag('--tier'))] : [2, 3, 4]) for (const k of team.filter((x) => DEFENDERS[x].tier === tier)) {
    const t = grown(k, tier === 2 ? 3 : 1);
    line(`${tier} ${DEFENDERS[k].name}`, base, WAVES.map((_, i) => holds(t, i)));
  } else for (const b of FOLK[folk].branches) {
    // Grafts are worth what they add to a branch that has already grown: two of each of its second tier.
    let t = structuredClone(s);
    for (const k of team.filter((x) => DEFENDERS[x].tier === 2 && DEFENDERS[x].elements[0] === b)) { const from = t.placed.filter((p) => p.kind === BRANCHES[b].defender)[0]; if (from) { from.kind = k; from.level = 2; } }
    const was = WAVES.map((_, i) => holds(t, i));
    for (const g of GRAFTS.filter((x) => x.branch === b)) line(`${b} ${g.tier + 1} ${g.name}`, was, WAVES.map((_, i) => holds({ ...t, grafts: [g.id] }, i)));
  }
}

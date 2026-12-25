/**
 * Garden Siege's maze lab: how well each garden takes a maze. For each it tries the tidy mazes a player
 * would build (switchbacks across and down, from each starting line, the gap on either side), then lets a
 * search move brambles about looking for the longest way it can find, and draws both.
 *
 *   npx tsx lab/mazes.ts [--maps kitchen,warren] [--draw] [--steps 60000]
 *
 *  - way: tiles a pest walks (all entrances, averaged). open: with nothing planted.
 *  - fit: the best tidy maze's way as a share of the best way found. A garden that takes a maze well is over 90%.
 *  - per: extra tiles walked for each bramble of the tidy maze.
 *  - see: tiles of the way within 2.3 of a tidy maze's ten best brambles, on average: what good placement is worth;
 *    and the same for its middling ones.
 */
import { MAPS, type MapDef } from '../src/content/siege-maps';
import { type Field, fieldOf, walksOf } from '../src/core/siege/field';

const args = process.argv.slice(2);
const flag = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };

export const lengthOf = (f: Field, blocked: ReadonlySet<number>): number => { const w = walksOf(f, blocked); return w ? w.reduce((n, x) => n + x.length, 0) / w.length : -1; };

/** Plants a list of walls in order, leaving out whatever would close a way. */
export function plantWalls(f: Field, walls: readonly (readonly number[])[]): Set<number> {
  const blocked = new Set<number>();
  for (const w of walls) for (const c of w) { if (!f.plantable(c) || blocked.has(c)) continue; blocked.add(c); if (!walksOf(f, blocked)) blocked.delete(c); }
  return blocked;
}

export interface Tidy { style: string; walls: number[][]; blocked: Set<number>; way: number }
/**
 * Tidy mazes: walls on every other line, across the garden or down it, with one gap in each. The gaps start
 * at alternate ends; then each is moved to wherever along its wall makes the way longest, over and over, which
 * is how a player settles round a pond or a rabbit hole. Last, a rabbit hole is walled off wherever that makes
 * the way longer: those brambles are the first of the first wall, since a short cut has to be shut before the maze is any use.
 */
export function tidyMazes(f: Field, settle = true): Tidy[] {
  const out: Tidy[] = [];
  const line = (across: boolean, i: number) => (across ? Array.from({ length: f.w }, (_, k) => f.cellAt(i, k)) : Array.from({ length: f.h }, (_, r) => f.cellAt(r, i)));
  /** A line cut where rock or water crosses it, so that each side of a garden in two halves gets walls of its own. */
  const pieces = (cells: number[]) => cells.reduce<number[][]>((l, c) => { if (!f.walkable(c)) l.push([]); else l[l.length - 1]!.push(c); return l; }, [[]]).filter((p) => p.length);
  for (const across of [true, false]) for (const split of f.holes.length ? [false, true] : [false]) {
    if (!across && f.shape === 'hex') continue;
    const lines = across ? f.h : f.w;
    for (const start of [1, 2]) for (const side of [0, 1]) {
      const walls: number[][] = [], gaps: number[] = [];
      for (let i = start, n = 0; i < lines - (across ? 1 : 0); i += 2, n++) for (const cells of split ? pieces(line(across, i)) : [line(across, i)]) {
        const ends = (n + side) % 2 ? cells : cells.slice().reverse();
        walls.push(cells); gaps.push(ends.find((c) => f.walkable(c)) ?? -1);
      }
      let plugs: number[] = [];
      const build = () => plantWalls(f, [f.holes.filter((h) => plugs.includes(h)).flatMap((h) => f.nbrs[h]!), ...walls.map((w, i) => w.filter((c) => c !== gaps[i]))]);
      let blocked = build(), way = lengthOf(f, blocked);
      for (let round = 0; settle && round < 4; round++) {
        let moved = false;
        for (const h of f.holes) {
          const was = plugs;
          plugs = plugs.includes(h) ? plugs.filter((x) => x !== h) : [...plugs, h];
          const b = build(), l = lengthOf(f, b);
          if (l > way) { blocked = b; way = l; moved = true; } else plugs = was;
        }
        // -1: no gap at all, for a wall that shuts the way on foot.
        for (let i = 0; i < walls.length; i++) for (const c of split ? [...walls[i]!, -1] : walls[i]!) {
          if (c === gaps[i] || (c >= 0 && !f.walkable(c))) continue;
          const was = gaps[i]!; gaps[i] = c;
          const b = build(), l = lengthOf(f, b);
          if (l > way) { blocked = b; way = l; moved = true; } else gaps[i] = was;
        }
        if (!moved) break;
      }
      const shut = plugs.map((h) => f.nbrs[h]!.filter((c) => blocked.has(c)));
      const own = walls.map((w) => w.filter((c) => blocked.has(c) && !shut.flat().includes(c))).filter((w) => w.length);
      out.push({ walls: [[...shut.flat(), ...own[0]!], ...own.slice(1)], style: `${across ? 'across' : 'down'} from ${start}, gap ${side ? 'left' : 'right'}${split ? ', in halves' : ''}`, blocked, way });
    }
  }
  return out.sort((a, b) => b.way - a.way);
}

/** The longest way a search can find, starting from a maze: it adds, takes out and slides brambles. */
export function search(f: Field, from: ReadonlySet<number>, steps: number, seed = 1): Set<number> {
  let x = seed * 7919; const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const spots = Array.from({ length: f.cells }, (_, c) => c).filter((c) => f.plantable(c));
  let now = new Set(from), v = lengthOf(f, now) - now.size * 0.01, best = new Set(now), bestV = v;
  for (let i = 0; i < steps; i++) {
    const t = 1.6 * (1 - i / steps) ** 2 + 0.02, next = new Set(now);
    const c = spots[Math.floor(rnd() * spots.length)]!;
    if (next.has(c)) { next.delete(c); if (rnd() < 0.7) { const n = f.nbrs[c]![Math.floor(rnd() * f.nbrs[c]!.length)]!; if (f.plantable(n)) next.add(n); } } else next.add(c);
    const l = lengthOf(f, next);
    if (l < 0) continue;
    const w = l - next.size * 0.01;
    if (w >= v || rnd() < Math.exp((w - v) / t)) { now = next; v = w; if (v > bestV) { bestV = v; best = new Set(now); } }
  }
  return best;
}

export function draw(f: Field, blocked: ReadonlySet<number>): string[] {
  const on = new Set(walksOf(f, blocked)!.flat());
  return f.map.rows.map((row, r) => (f.shape === 'hex' && r % 2 ? ' ' : '') + [...row].map((ch, k) => { const c = f.cellAt(r, k); return blocked.has(c) ? '█' : ch === '.' && on.has(c) ? '·' : ch === '.' ? ' ' : ch; }).join(f.shape === 'hex' ? ' ' : ''));
}
/** Tiles of the way each planted tile sees, the most first. */
export function sees(f: Field, blocked: ReadonlySet<number>, range = 2.3): number[] {
  const walks = walksOf(f, blocked)!;
  return [...blocked].map((b) => walks.reduce((n, w) => n + w.filter((c) => Math.hypot(f.mids[c]!.x - f.mids[b]!.x, f.mids[c]!.y - f.mids[b]!.y) <= range).length, 0)).sort((a, b) => b - a);
}
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);

export function study(m: MapDef, steps: number, show: boolean) {
  const f = fieldOf(m), open = lengthOf(f, new Set()), tidy = tidyMazes(f), top = tidy[0]!;
  const found = [1, 2].map((s) => search(f, s === 1 ? top.blocked : new Set(), steps, s)).sort((a, b) => lengthOf(f, b) - lengthOf(f, a))[0]!;
  const most = lengthOf(f, found), see = sees(f, top.blocked), mid = Math.floor(see.length / 2);
  const down = tidy.find((t) => t.style.startsWith('down'));
  console.log(`${m.name} ${f.w}×${f.h}: open ${open.toFixed(0)}, tidy ${top.way.toFixed(0)} (${top.style}, ${top.blocked.size} brambles)${down ? `, best down ${down.way.toFixed(0)}` : ''}, best found ${most.toFixed(0)} with ${found.size}; fit ${(100 * top.way / most).toFixed(0)}%, per ${((top.way - open) / top.blocked.size).toFixed(2)}, see ${mean(see.slice(0, 10)).toFixed(1)} / ${mean(see.slice(mid - 5, mid + 5)).toFixed(1)}`);
  if (show) { const a = draw(f, top.blocked), b = draw(f, found); a.forEach((l, i) => console.log(`   ${l.padEnd(f.w * 2 + 6)}${b[i]}`)); }
}

if (process.argv[1]?.endsWith('mazes.ts')) {
  const only = flag('--maps')?.split(',');
  for (const m of MAPS.filter((x) => !only || only.includes(x.id))) study(m, Number(flag('--steps') ?? 40000), args.includes('--draw'));
}

/**
 * Plays shared logs again and says how each game went. A log is what "Share" in the game's settings sends:
 * a small text file (or the same text pasted), whose long line starts with PTLOG1.
 *
 *   npx tsx lab/replay.ts <file> [--game 2] [--full]
 *
 * Each game is played again on the build it was played on: when that isn't the code here, the build is
 * checked out beside it (a git worktree in the system's temporary folder) and its own copy of this file is
 * run there, so `<file>`, `--here` and `--full` must keep their meaning. Every wave is checked against what
 * the phone wrote down, so a report can be trusted. `--full` adds the garden's plan at every fifth wave.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { DEFENDERS, type DefenderId, GIFTS, type GiftId, PESTS, type PestId, SHED } from '../src/content/siege';
import { BRANCHES, graftById } from '../src/content/siege-folk';
import { KEEPERS } from '../src/content/keepers';
import type { Attempt } from '../src/core/dewfall/play';
import { type LogStep, type PlayLog, type SharedLogs, isAside, replayDewfall, replayGarden, replaySiege } from '../src/core/playlog';
import { describe } from '../src/core/commission';
import { type RunState, runPage, scoreOf } from '../src/core/run';
import { fieldOf, walksOf } from '../src/core/siege/field';
import { knackOf, levelOf } from '../src/core/siege/keeper';
import { type SiegeState, pathWithin, siegeScore, walksNow } from '../src/core/siege/run';
import { statsOf } from '../src/core/siege/stats';
import { waveOf } from '../src/core/siege/waves';
import { draw, tidyMazes } from './mazes';

/** Reads whatever was shared: finds each packed line in it. */
export function readLogs(text: string): SharedLogs[] {
  return [...text.matchAll(/PTLOG1([ZJ])([A-Za-z0-9_-]+)/g)].map(([, how, body]) => {
    const bytes = Buffer.from(body!.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    return JSON.parse((how === 'Z' ? inflateRawSync(bytes) : bytes).toString('utf8')) as SharedLogs;
  });
}

const mins = (s: number) => (s < 90 ? `${Math.round(s)}s` : `${(s / 60).toFixed(s < 600 ? 1 : 0)}m`);
const pct = (x: number) => `${Math.round(100 * x)}%`;
const tally = (l: string[]) => [...l.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]).map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)).join(', ');
const name = (k: string) => DEFENDERS[k as DefenderId]?.name.toLowerCase() ?? k;
const pests = (n: number, k: string) => `${n} ${(n === 1 ? PESTS[k as PestId]?.name : PESTS[k as PestId]?.plural)?.toLowerCase() ?? k}`;

/** A move of Garden Siege in words. */
function said(s: SiegeState, step: LogStep): string {
  const a = step as { type: string; id?: number; into?: string; element?: string; gift?: string; item?: string; graft?: string; skill?: string; kind?: string; folk?: string; aim?: string };
  const piece = s.placed.find((p) => p.id === a.id);
  switch (a.type) {
    case 'plant': return a.into ? `new ${name(a.into)}` : 'bramble';
    case 'grow': return `${name(piece!.kind)} into ${name(a.into!)}`;
    case 'upgrade': return `${name(piece!.kind)} to level ${piece!.level + 2}`;
    case 'sell': return `sold ${name(piece!.kind)}`;
    case 'unlock': return `unlocked ${BRANCHES[a.element as keyof typeof BRANCHES].name}`;
    case 'gift': return `gift: ${GIFTS[a.gift as GiftId].name}`;
    case 'improve': return `Shed: ${SHED[a.item as keyof typeof SHED].name}`;
    case 'graft': return `upgrade: ${graftById(a.graft!)!.name}`;
    case 'learn': return `skill: ${knackOf(s.keeper!.kind, a.skill!)!.name}`;
    case 'post': return 'moved keeper';
    case 'move': return `flew ${name(piece!.kind)}`;
    case 'aim': return `${name(piece!.kind)} targets ${a.aim}`;
    default: return a.type;
  }
}

const best = new Map<string, number>();
const longest = (map: string) => { if (!best.has(map)) best.set(map, tidyMazes(fieldOf(map))[0]!.way); return best.get(map)!; };

function siege(log: PlayLog, full: boolean): string[] {
  const out: string[] = [], refusals: string[] = [], seen: string[] = [];
  let s = log.start as SiegeState, did: string[] = [], build = 0, undone = 0, away = 0, total = 0, off = '';
  const lostTo = new Map<string, number>();
  out.push(`  ${'wave'.padEnd(5)}${'planning'.padEnd(9)}${'watching'.padEnd(13)}${'seedlings'.padEnd(16)}${'coins'.padEnd(7)}${'path'.padEnd(11)}${'defenders'.padEnd(11)}${'keeper'.padEnd(12)}`);
  for (const r of replaySiege(log)) {
    if (r.off && !off) { off = r.off; out.push(`  !! doesn't match the phone from here: ${off}`); }
    total += r.secs;
    if (r.step.type === 'away') { away += r.step.secs; continue; }
    if (r.step.type === 'no') { refusals.push(`${r.step.tried}: ${r.step.why}`); build += r.secs; continue; }
    if (r.step.type === 'see') { seen.push(r.step.at.split(':').slice(0, r.step.at.startsWith('siege-guide') ? 2 : 1).join(' ')); build += r.secs; continue; }
    if (r.step.type === 'undo') { undone++; did.push('undo'); build += r.secs; s = r.after; continue; }
    if (r.step.type !== 'wave' || !r.sim) { did.push(said(r.before, r.step)); build += r.secs; s = r.after; continue; }
    const w = r.sim, b = r.before, step = r.step as Extract<LogStep, { type: 'wave' }> & { speed: number; skipped?: number };
    const walks = walksNow(b), way = walks.reduce((n, x) => n + x.length, 0) / walks.length, team = b.placed.filter((p) => p.kind !== 'bramble' && p.kind !== 'hive');
    const hero = w.hero?.dealt ?? 0, towers = w.towers.reduce((n, t) => n + t.dealt, 0);
    const moves = w.moves.reduce<Record<string, number>>((o, m) => { const k = m.do === 'cast' ? m.power : m.do === 'go' ? 'sent' : m.do === 'keeper' ? 'ability' : 'early'; o[k] = (o[k] ?? 0) + 1; return o; }, {});
    const got = w.waves.reduce<Record<string, number>>((o, t) => { for (const [k, n] of Object.entries(t.got)) { o[k] = (o[k] ?? 0) + n!; lostTo.set(k, (lostTo.get(k) ?? 0) + n!); } return o; }, {});
    const waves = w.waves.map((t) => t.wave), kinds = waves.flatMap((x) => waveOf(b, x).map((g) => `${pests(g.count, g.kind)}${g.giants ? ` (${g.giants} giant)` : ''}`));
    out.push(`  ${waves.join('+').padEnd(5)}${mins(build).padEnd(9)}${`${mins(r.secs)} ${step.skipped !== undefined ? 'skipped' : `${step.speed}×`}`.padEnd(13)}${`${b.seedlings} → ${r.after.seedlings}`.padEnd(16)}${String(b.coins).padEnd(7)}${`${Math.round(way)} (${pct(way / longest(b.map))})`.padEnd(11)}${String(team.length).padEnd(11)}${(w.hero ? `L${levelOf(b.keeper!.learned)} ${pct(hero / Math.max(1, hero + towers))}` : '-').padEnd(12)}`);
    out.push(`       came: ${kinds.join(', ')}${Object.keys(got).length ? `.  GOT THROUGH: ${Object.entries(got).map(([k, n]) => pests(n!, k)).join(', ')}` : ''}`);
    if (did.length) out.push(`       did: ${tally(did)}`);
    if (Object.keys(moves).length) out.push(`       during: ${Object.entries(moves).map(([k, n]) => `${k} ×${n}`).join(', ')}`);
    const top = [...w.towers].filter((t) => t.kind !== 'bramble').sort((x, y) => y.dealt - x.dealt).slice(0, 3);
    if (top.length) out.push(`       most damage: ${top.map((t) => `${name(t.kind)} L${t.level + 1} ${pct(t.dealt / Math.max(1, hero + towers))}`).join(', ')}`);
    if (full && b.wave % 5 === 0) out.push(...plan(b).map((l) => `       ${l}`));
    did = []; build = 0; s = r.after;
  }
  const score = siegeScore(s), team = s.placed.filter((p) => p.kind !== 'bramble' && p.kind !== 'hive');
  const f = fieldOf(s.map), reach = team.map((p) => pathWithin(s, p.cell, statsOf(s, p).range));
  out.push('', `  Ended: ${log.line}. Score ${score.total}. ${mins(total - away)} of play${away ? `, plus ${mins(away)} with the app out of sight` : ''}. ${off ? '' : 'The replay matches the phone at every wave.'}`);
  if (lostTo.size) out.push(`  Pests that got through: ${[...lostTo].sort((a, b) => b[1] - a[1]).map(([k, n]) => pests(n!, k)).join(', ')}`);
  if (team.length) out.push(`  Defenders at the end: ${tally(team.map((p) => `${name(p.kind)} L${p.level + 1}`))}. Path tiles in range: ${(reach.reduce((a, b) => a + b, 0) / reach.length).toFixed(1)} on average. On rich soil: ${team.filter((p) => f.terrain[p.cell] === 'rich').length} of ${f.terrain.filter((t) => t === 'rich').length} spots.`);
  if (s.keeper) out.push(`  ${KEEPERS[s.keeper.kind].name}: level ${levelOf(s.keeper.learned)}, ${s.keeper.skills.map((x) => knackOf(s.keeper!.kind, x)!.name).join(', ') || 'no skills'}. Gifts: ${s.gifts.map((g) => GIFTS[g].name).join(', ') || 'none'}. Upgrades: ${s.grafts.map((g) => graftById(g)!.name).join(', ') || 'none'}.`);
  if (refusals.length) out.push(`  Refused: ${tally(refusals)}`);
  if (seen.length) out.push(`  Opened: ${tally(seen)}${undone ? `. Undo ×${undone}` : ''}`);
  out.push('  The garden at the end:', ...plan(s).map((l) => `    ${l}`));
  return out;
}
/** The garden as letters: █ bramble, a letter for each defender, H beehive, · the path. */
function plan(s: SiegeState): string[] {
  const f = fieldOf(s.map), blocked = new Set(s.placed.map((p) => p.cell)), rows = draw(f, blocked).map((r) => [...r]);
  const letters = new Map<string, string>();
  if (!walksOf(f, blocked)) return [];
  for (const p of s.placed) if (p.kind !== 'bramble') {
    let l = p.kind === 'hive' ? 'H' : letters.get(p.kind);
    if (!l) { l = [...name(p.kind).toUpperCase(), ...'0123456789'].find((c) => /[A-Z0-9]/.test(c) && c !== 'H' && ![...letters.values()].includes(c))!; letters.set(p.kind, l); }
    const r = f.rowOf(p.cell), k = f.colOf(p.cell), hex = f.shape === 'hex';
    rows[r]![hex ? k * 2 + (r % 2) : k] = l;
  }
  return [...rows.map((r) => r.join('')), [...letters].map(([k, l]) => `${l} ${name(k)}`).join(', ')];
}

function garden(log: PlayLog): string[] {
  const out: string[] = [], refusals: string[] = [], tools: string[] = [];
  let s = log.start as RunState, secs = 0, moves = 0, total = 0, away = 0, off = '';
  for (const r of replayGarden(log)) {
    if (r.off && !off) { off = r.off; out.push(`  !! doesn't match the phone from here: ${off}`); }
    total += r.secs; secs += r.secs;
    if (r.step.type === 'away') { away += r.step.secs; secs -= r.secs; continue; }
    if (r.step.type === 'no') { refusals.push(r.step.why); continue; }
    if (isAside(r.step)) continue;
    moves++;
    if (!['place', 'clear', 'ink', 'undo'].includes(r.step.type)) tools.push(r.step.type);
    if (r.step.type === 'ink') { const x = r.after.records[r.after.records.length - 1]!; out.push(`  week ${r.before.round}: ${mins(secs)}, ${moves} moves. ${(x.asked ?? []).filter((q) => q.met).length} of ${(x.asked ?? []).length} requests met${(x.asked ?? []).some((q) => !q.met) ? ` (missed: ${x.asked!.filter((q) => !q.met).map((q) => `"${describe(q.c, runPage(r.before))}"${q.required ? ', required' : ''}`).join('; ')})` : ''}. Water ${r.after.ink}, coins ${r.before.gold} → ${r.after.gold}${tools.length ? `. Tools: ${tally(tools)}` : ''}`); secs = 0; moves = 0; tools.length = 0; }
    s = r.after;
  }
  out.push(`  Ended: ${log.line}. ${s.setup.zen ? '' : `Score ${scoreOf(s).total}. `}${mins(total - away)} of play${away ? `, plus ${mins(away)} out of sight` : ''}.${refusals.length ? `\n  Refused: ${tally(refusals)}` : ''}`);
  return out;
}
function dewfall(log: PlayLog): string[] {
  let strokes = 0, undone = 0, total = 0, away = 0, first = -1, off = '', a = log.start as Attempt;
  for (const r of replayDewfall(log)) {
    if (r.off) off ||= r.off;
    total += r.secs;
    if (r.step.type === 'away') { away += r.step.secs; continue; }
    if (isAside(r.step)) continue;
    if (first < 0) first = total;
    if (r.step.type === 'undo') undone++; else strokes++;
    a = r.after;
  }
  return [`  ${log.line}. ${mins(total - away)} of play, ${strokes} strokes, ${undone} undone, first mark after ${mins(Math.max(0, first))}, lantern ×${a.lit.length}.${off ? ` !! doesn't match the phone: ${off}` : ''}`];
}

const args = process.argv.slice(2), g = args.indexOf('--game'), only = g < 0 ? 0 : Number(args[g + 1]), full = args.includes('--full');
const file = args.find((a, i) => !a.startsWith('--') && (g < 0 || i !== g + 1));
const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
/** Whether the rules and content here are those of a build. */
const same = (build: string) => { try { return !git('diff', '--stat', build, '--', 'src/core', 'src/content', ':!src/core/playlog.ts', ':!*.test.ts'); } catch { return false; } };

if (process.argv[1]?.endsWith('replay.ts') && file) {
  const shared = readLogs(readFileSync(file, 'utf8'));
  if (!shared.length) { console.log('No play log in that file. It should have a line that starts with PTLOG1.'); process.exit(1); }
  const logs = shared.flatMap((s) => s.logs), here = args.includes('--here');
  if (!here) console.log(`${logs.length} ${logs.length === 1 ? 'game' : 'games'}, played on a screen of ${[...new Set(shared.map((s) => s.screen))].join(', ')}\n`);
  logs.forEach((log, i) => {
    if (only && only !== i + 1) return;
    if (!here && log.build !== 'dev' && !same(log.build)) {
      // Another build: play it there, with the report it came with.
      const dir = join(tmpdir(), `plot-twist-${log.build}`);
      try {
        if (!existsSync(dir)) { try { git('cat-file', '-e', log.build); } catch { git('fetch', '-q', 'origin'); } git('worktree', 'add', '-f', '--detach', dir, log.build); symlinkSync(join(process.cwd(), 'node_modules'), join(dir, 'node_modules')); }
        const one = join(dir, 'one.json'); writeFileSync(one, `PTLOG1J${Buffer.from(JSON.stringify({ ...shared[0], logs: [log] })).toString('base64url')}`);
        console.log(`${i + 1}. ${log.at.replace('T', ' ')}, build ${log.build} (played again there)${log.late ? ', from part way through' : ''}`);
        console.log(execFileSync('npx', ['tsx', 'lab/replay.ts', one, '--here', ...(full ? ['--full'] : [])], { cwd: dir, encoding: 'utf8', maxBuffer: 1e8 }));
      } catch (e) { console.log(`   couldn't play it again on build ${log.build}: ${(e as Error).message.split('\n')[0]}\n`); }
      return;
    }
    if (!here) console.log(`${i + 1}. ${log.at.replace('T', ' ')}, build ${log.build}${log.late ? ', from part way through' : ''}`);
    console.log(`  ${log.line}`);
    console.log((log.game === 'siege' ? siege(log, full) : log.game === 'garden' ? garden(log) : dewfall(log)).join('\n') + '\n');
  });
}

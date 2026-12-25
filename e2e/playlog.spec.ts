import { type Page as PWPage, expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { type PlayLog, type SharedLogs, replayDewfall, replayGarden, replaySiege } from '../src/core/playlog';

test.describe.configure({ timeout: 120_000 });
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const G = (p: PWPage, fn: string) => p.evaluate((fn) => new Function('g', `return (${fn})(g)`)((window as Any).__siege), fn) as Promise<Any>;
const go = async (p: PWPage, screen: string) => { await p.goto(`./?test&nosw&screen=${screen}`); await p.waitForFunction(() => !!(window as Any).__run && !!(window as Any).__siege && !!(window as Any).__dew); };
const read = (text: string) => { const m = /PTLOG1Z([\w-]+)/.exec(text)!; return JSON.parse(inflateRawSync(Buffer.from(m[1]!, 'base64url')).toString('utf8')) as SharedLogs; };
/** Opens Settings and copies what's there to share. */
async function copied(p: PWPage) {
  await p.getByRole('button', { name: 'Copy as text' }).click();
  await expect(p.getByRole('dialog').getByRole('status')).toContainText('Copied');
  return read(await p.evaluate(() => navigator.clipboard.readText()));
}
/** Plays a log again and returns where it ends, making sure every step can be made and every wave comes out the same. */
function end<S>(steps: Iterable<{ after: S; off?: string }>) { let last: S | null = null; for (const r of steps) { expect(r.off).toBe(undefined); last = r.after; } return last!; }

test('Play log: a Garden Siege game, taps, undo, a hero sent about and a restart of the app, plays again exactly', async ({ page: p, context }, t) => {
  const errors: string[] = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:4173' });
  await go(p, 'title');
  await p.evaluate(() => localStorage.clear());
  await go(p, 'siege');
  await G(p, '(g) => { g.start("KGGED7", "kitchen", "sprout"); g.act({ type: "keeper", kind: "badger" }); g.act({ type: "unlock", element: "earth" }); }');
  // Real taps and a drag, one of them refused, and some of it taken back.
  const at = async (r: number, k: number) => await G(p, `(g) => g.at(${r * 11 + k})`) as { x: number; y: number };
  const a = await at(3, 0), b = await at(3, 9);
  await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 14 }); await p.mouse.up();
  for (const [r, k] of [[5, 4], [5, 5]] as const) { const q = await at(r, k); await p.mouse.click(q.x, q.y); }
  await p.getByRole('button', { name: 'Undo' }).click();
  await p.getByRole('button', { name: 'Undo' }).click();
  await G(p, '(g) => { const s = g.state(), b = s.placed.find((x) => x.cell === 38); g.act({ type: "grow", id: b.id, into: "hedgehog" }); g.act({ type: "upgrade", id: 9999 }); }');
  // A wave watched for a while with the keeper sent about, then skipped.
  await p.getByRole('button', { name: /^Start wave 1/ }).click();
  await p.waitForTimeout(900);
  const to = await at(4, 5); await p.mouse.click(to.x, to.y);
  await p.waitForTimeout(400);
  await p.getByRole('button', { name: 'Skip' }).click();
  await expect.poll(() => G(p, '(g) => g.state().wave')).toBe(2);
  // The app is closed and opened again an hour later: the same log goes on, and the hour isn't taken for play.
  await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^cagebreakers\.log\.\d+$/.test(k)) { const l = JSON.parse(localStorage[k]); localStorage[k] = JSON.stringify({ ...l, last: l.last - 3_600_000 }); } });
  await go(p, 'siege');
  await G(p, '(g) => { g.act({ type: "plant", cell: 77 }); g.wave(); g.finish(); g.act({ type: "plant", cell: 78 }); g.wave(); g.finish(); }');
  const state = await G(p, '(g) => g.state()');
  await p.getByRole('button', { name: 'Game menu' }).click();
  await p.getByRole('button', { name: 'Settings' }).click();
  await p.getByText('Play log', { exact: true }).scrollIntoViewIfNeeded();
  await p.screenshot({ path: t.outputPath('playlog-settings.png') });
  const shared = await copied(p);
  expect(shared.logs).toHaveLength(1);
  const log = shared.logs[0]!;
  expect(log).toMatchObject({ game: 'siege', id: state.id });
  expect(log.late).toBe(undefined);
  expect(end(replaySiege(log))).toEqual(state);
  const types = log.steps.map(([, s]) => s.type);
  const away = log.steps.flatMap(([, s]) => (s.type === 'away' ? [s.secs] : []));
  expect(away).toHaveLength(1);
  expect(away[0]).toBeGreaterThanOrEqual(3600);
  expect(log.steps.reduce((n, [secs]) => n + secs, 0) - away[0]!).toBeLessThan(60);
  // Each page opened is noted once, not over and over.
  expect(types.filter((x) => x === 'see')).toHaveLength(2);
  expect(types).toContain('undo'); expect(types).toContain('no'); expect(types).toContain('see');
  expect(log.steps.filter(([, s]) => s.type === 'wave')).toHaveLength(3);
  expect(log.steps.flatMap(([, s]) => ('moves' in s ? s.moves.map((m) => m.do) : []))).toContain('go');
  // Once shared it isn't offered as new, and the log can be turned off and erased.
  await expect(p.getByRole('button', { name: 'Share 1 game again' })).toBeVisible();
  await p.getByRole('group', { name: 'Keep a play log' }).getByRole('button', { name: 'Off' }).click();
  await G(p, '(g) => { g.act({ type: "plant", cell: 79 }); }');
  await p.getByRole('group', { name: 'Keep a play log' }).getByRole('button', { name: 'Keep a log' }).click();
  await p.getByRole('button', { name: 'Erase the log' }).click();
  await p.getByRole('button', { name: 'Tap again to erase' }).click();
  await expect(p.getByText('No games logged yet.')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Play log: the Number Garden and Dewfall play again too, and a file is saved where there is no share sheet', async ({ page: p }) => {
  await go(p, 'title');
  await p.evaluate(() => localStorage.clear());
  await go(p, 'title');
  // A week of the Number Garden: every number placed where it goes, then watered.
  const garden = await p.evaluate(() => {
    const r = (window as Any).__run;
    r.startStation('copy-desk', 'KGGED7');
    for (let week = 0; week < 2; week++) { r.solveHand(); r.dispatch({ type: 'clear' }); r.solveHand(); r.dispatch({ type: 'ink' }); }
    return r.state();
  });
  await p.evaluate(() => { const d = (window as Any).__dew; d.open('book:first-light:1'); d.act({ type: 'lantern' }); d.nearly(); });
  const dew = await p.evaluate(() => (window as Any).__dew.attempt());
  await go(p, 'title');
  await p.getByRole('button', { name: 'Menu' }).click();
  const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /^Share 2 games/ }).click()]);
  expect(file.suggestedFilename()).toBe('plot-twist-log.txt');
  const text = readFileSync((await file.path())!, 'utf8');
  expect(text).toMatch(/^Plot Twist play log, 2 games\n/);
  const by = (g: string) => read(text).logs.find((l: PlayLog) => l.game === g)!;
  expect(end(replayGarden(by('garden')))).toEqual(garden);
  expect(end(replayDewfall(by('dewfall')))).toEqual(dew);
});

import { describe, expect, it } from 'vitest';
import { newAttempt, puzzleById } from './dewfall/play';
import { type LogStep, type PlayLog, isAside, replayDewfall, replayGarden, replaySiege } from './playlog';
import { act, inHand, legalCells, newRun } from './run';
import { type SiegeAction, type SiegeState, actSiege, finishWave, newSiege, startWave } from './siege/run';
import { fieldOf } from './siege/field';
import { type WaveMove, runWave } from './siege/sim';

const logOf = (game: PlayLog['game'], start: PlayLog['start'], steps: LogStep[]): PlayLog =>
  // Through text and back, as a shared log goes.
  JSON.parse(JSON.stringify({ v: 1, game, id: 'x', build: 'dev', at: '2026-12-25T10:00', start, steps: steps.map((s) => [1.5, s]), line: '' }));
const all = <S>(steps: Iterable<S>) => [...steps];

/** Plays a game of Garden Siege and logs it as the app does. */
function season(plan: (SiegeAction | { type: 'watch'; moves: Omit<WaveMove, 'tick'>[]; at: number })[]) {
  let s: SiegeState = newSiege('KGGED7', 'log', 'kitchen', 'sprout');
  const start = s, steps: LogStep[] = [];
  for (const a of plan) {
    if (a.type === 'watch' || a.type === 'wave') {
      const moves = a.type === 'watch' ? (a.moves.map((m) => ({ ...m, tick: a.at })) as WaveMove[]) : [];
      const sim = runWave(startWave(s), moves);
      s = finishWave(s, sim).state;
      steps.push({ type: 'wave', moves: sim.moves, speed: 1, then: [s.wave, s.seedlings, s.coins] });
    } else { const r = actSiege(s, a); expect(r.reason ?? null).toBe(null); s = r.state; steps.push(a as LogStep); }
  }
  return { start, steps, end: s };
}
const f = fieldOf('kitchen'), row = (r: number, from: number, to: number): SiegeAction[] => Array.from({ length: to - from + 1 }, (_, i) => ({ type: 'plant', cell: f.cellAt(r, from + i)! }) as SiegeAction);
const OPENING = [{ type: 'keeper', kind: 'badger' }, { type: 'unlock', element: 'earth' }, ...row(3, 0, 6)] as SiegeAction[];

describe('Play logs', () => {
  it('play a season again exactly, with what was done during its waves', () => {
    const { start, steps, end } = season([...OPENING, { type: 'watch', at: 40, moves: [{ do: 'go', at: { x: 4.25, y: 4 } } as Omit<WaveMove, 'tick'>] }, { type: 'wave' }]);
    const seen = all(replaySiege(logOf('siege', start, steps)));
    expect(seen.map((r) => r.off).filter(Boolean)).toEqual([]);
    expect(seen.at(-1)!.after).toEqual(end);
    expect(seen.filter((r) => r.sim)).toHaveLength(2);
    expect(steps.some((s) => s.type === 'wave' && 'moves' in s && s.moves!.length > 0)).toBe(true);
  });

  it('take moves back, as many as were taken back, and go on from there', () => {
    const a = season(OPENING), b = season([...OPENING.slice(0, 4), ...row(5, 2, 3)]);
    const steps: LogStep[] = [...a.steps, { type: 'undo', to: 4 }, ...b.steps.slice(4)];
    const seen = all(replaySiege(logOf('siege', a.start, steps)));
    expect(seen.map((r) => r.off).filter(Boolean)).toEqual([]);
    expect(seen.at(-1)!.after).toEqual(b.end);
    // Going back to a move that was never made is said, not passed over.
    expect(all(replaySiege(logOf('siege', a.start, [a.steps[0]!, { type: 'undo', to: 5 }]))).at(-1)!.off).toMatch(/only 1 moves/);
  });

  it('pass over what was only looked at or refused', () => {
    const { start, steps, end } = season(OPENING);
    const asides: LogStep[] = [{ type: 'see', at: 'siege-tree' }, { type: 'no', tried: 'plant', why: 'Not enough coins.' }, { type: 'away', secs: 60 }];
    expect(asides.every(isAside)).toBe(true);
    const seen = all(replaySiege(logOf('siege', start, steps.flatMap((s, i) => [s, asides[i % 3]!]))));
    expect(seen).toHaveLength(steps.length * 2);
    expect(seen.at(-1)!.after).toEqual(end);
  });

  it('say so when a wave comes out differently, or a move can\'t be made', () => {
    const { start, steps } = season([...OPENING, { type: 'wave' }]);
    const last = steps.at(-1) as Extract<LogStep, { type: 'wave' }> & { then: [number, number, number] };
    const off = all(replaySiege(logOf('siege', start, [...steps.slice(0, -1), { ...last, then: [2, 1, 1] } as LogStep])));
    expect(off.at(-1)!.off).toMatch(/but it was 2, 1, 1 on the phone/);
    expect(all(replaySiege(logOf('siege', start, [{ type: 'plant', cell: 99999 }]))).at(-1)!.off).toBe("couldn't plant here");
  });

  it('play the Number Garden and Dewfall again too', () => {
    let s = newRun('KGGED7');
    const start = s, steps: LogStep[] = [], token = inHand(s)[0]!;
    for (const a of [{ type: 'place', id: token.id, cell: legalCells(s, token.id)[0]! }, { type: 'clear' }] as const) { const r = act(s, a); expect(r.ok).toBe(true); s = r.state; steps.push(a); }
    const seen = all(replayGarden(logOf('garden', start, steps)));
    expect(seen.map((r) => r.off).filter(Boolean)).toEqual([]);
    expect(seen.at(-1)!.after).toEqual(s);

    const p = puzzleById('book:first-light:1')!, dew = all(replayDewfall(logOf('dewfall', newAttempt('book:first-light:1', p), [{ type: 'lantern' }])));
    expect(dew.at(-1)!.off).toBe(undefined);
    expect(dew.at(-1)!.after.lit).toHaveLength(1);
  });
});

/**
 * Play logs: what a player did in a game, kept so that it can be played again exactly. Every game here is
 * a pure function of where it began and what was done, so a log is only that: the state at the start, then
 * each step with the seconds since the one before. A log belongs to one build of the game, since a later
 * build may play the same steps differently. The app writes logs (src/app/playlog.ts) and never sends them
 * anywhere; `lab/replay.ts` reads what a player chose to share.
 */
import { type Attempt, type DewAction, actDew, puzzleById } from './dewfall/play';
import { type RunAction, type RunState, act } from './run';
import { type SiegeAction, type SiegeState, actSiege, finishWave, startWave } from './siege/run';
import { type WaveMove, type WaveSim, runWave } from './siege/sim';

export type LogGame = 'siege' | 'garden' | 'dewfall';

/** Steps that aren't moves. Playing a log again passes over them. */
export type Aside =
  /** Something the game refused, and why. */
  | { type: 'no'; tried: string; why: string }
  /** A page or sheet opened. */
  | { type: 'see'; at: string }
  /** The game was out of sight, or another screen was open, for this many seconds. */
  | { type: 'away'; secs: number };
/** Takes the game back to how it stood after its first `to` moves. */
export interface Undone { type: 'undo'; to: number }
/** A wave of Garden Siege: what was done during it, how it was watched, and the wave, seedlings and coins it left. */
export interface WaveStep { type: 'wave'; moves: WaveMove[]; speed: number; skipped?: number; then: [wave: number, seedlings: number, coins: number] }

export type SiegeStep = Exclude<SiegeAction, { type: 'wave' }> | WaveStep;
export type LogStep = SiegeStep | RunAction | DewAction | Undone | Aside;

export interface PlayLog {
  v: 1;
  game: LogGame;
  /** The game's own id, and the build it was played on. */
  id: string;
  build: string;
  /** When it began, in the player's own time: 'YYYY-MM-DDTHH:MM'. */
  at: string;
  /** How the game stood when the log began: at its start, or part way through (`late`). */
  start: SiegeState | RunState | Attempt;
  late?: true;
  /** Seconds since the step before, and what was done. */
  steps: [number, LogStep][];
  /** Where it had got to, in words. */
  line: string;
}

/** What a player shares: some logs, and the screen they were played on. */
export interface SharedLogs { app: 'plot-twist-log'; v: 1; screen: string; logs: PlayLog[] }
/** Shared logs travel as one line of text that starts with this. */
export const LOG_PREFIX = 'PTLOG1Z';

export const isAside = (s: LogStep): s is Aside => s.type === 'no' || s.type === 'see' || s.type === 'away';

/** One step played again. */
export interface Replayed<S> {
  secs: number;
  step: LogStep;
  before: S;
  after: S;
  /** For a wave of Garden Siege: how it went. */
  sim?: WaveSim;
  /** Set when playing it again didn't come out as it did on the phone. */
  off?: string;
}

/** Plays a log again, step by step. `play` makes one move and returns the state after it, or null if it can't be made. */
function* replay<S>(log: PlayLog, play: (s: S, step: LogStep) => { state: S | null; sim?: WaveSim; off?: string }): Generator<Replayed<S>> {
  // How the game stood after each move that still counts, for taking moves back.
  const states: S[] = [log.start as unknown as S];
  for (const [secs, step] of log.steps) {
    const before = states[states.length - 1]!;
    if (isAside(step)) { yield { secs, step, before, after: before }; continue; }
    if (step.type === 'undo') {
      const off = step.to >= states.length ? `there were only ${states.length - 1} moves to go back to ${step.to}` : undefined;
      states.length = Math.min(states.length, step.to + 1);
      yield { secs, step, before, after: states[states.length - 1]!, ...(off ? { off } : {}) };
      continue;
    }
    const { state, sim, off } = play(before, step);
    if (state) states.push(state);
    const wrong = off ?? (state ? undefined : `couldn't ${step.type} here`);
    yield { secs, step, before, after: state ?? before, ...(sim ? { sim } : {}), ...(wrong ? { off: wrong } : {}) };
  }
}

export const replaySiege = (log: PlayLog): Generator<Replayed<SiegeState>> => replay<SiegeState>(log, (s, step) => {
  if (step.type !== 'wave') { const r = actSiege(s, step as SiegeAction); return { state: r.ok ? r.state : null }; }
  const w = step as WaveStep, sim = runWave(startWave(s), w.moves), { state } = finishWave(s, sim);
  const now = [state.wave, state.seedlings, state.coins];
  return { state, sim, ...(now.some((x, i) => x !== w.then[i]) ? { off: `left wave, seedlings and coins at ${now.join(', ')}, but it was ${w.then.join(', ')} on the phone` } : {}) };
});
export const replayGarden = (log: PlayLog): Generator<Replayed<RunState>> => replay<RunState>(log, (s, step) => { const r = act(s, step as RunAction); return { state: r.ok ? r.state : null }; });
export const replayDewfall = (log: PlayLog): Generator<Replayed<Attempt>> => {
  const p = puzzleById((log.start as Attempt).id);
  return replay<Attempt>(log, (a, step) => { const r = p ? actDew(p, a, step as DewAction) : null; return { state: r?.ok ? r.attempt : null }; });
};

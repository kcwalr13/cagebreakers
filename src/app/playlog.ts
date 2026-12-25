/**
 * Keeps play logs on the phone (src/core/playlog.ts says what one is) and shares them when the player asks.
 * Nothing here goes online: sharing hands a small text file to the phone's own share sheet. The moves of
 * each game are written as they're made, so a log is whole even if the app is closed part way.
 */
import { computed, effect, signal } from '@preact/signals';
import { type Aside, LOG_PREFIX, type LogGame, type LogStep, type PlayLog, type SharedLogs } from '../core/playlog';
import { screen, sheet } from './nav';
import { pack } from './savecode';
import { readJson, storage, writeJson } from './storage';

const INDEX_KEY = 'cagebreakers.log', ONE = (n: number) => `cagebreakers.log.${n}`, OFF_KEY = 'cagebreakers.log.off';
/** Logs kept: this many games, and this many characters in all. The oldest go first, those already shared before the rest. */
const KEEP = 40, ROOM = 1_200_000;

/** What the index remembers of each log. */
export interface LogEntry { n: number; game: LogGame; id: string; at: string; line: string; steps: number; size: number; shared: boolean }
const saved = readJson<{ next: number; logs: LogEntry[] }>(INDEX_KEY);
const index = signal<{ next: number; logs: LogEntry[] }>(saved && Array.isArray(saved.logs) ? saved : { next: 1, logs: [] });
effect(() => writeJson(INDEX_KEY, index.value));

/** Whether games are being logged. On unless the player turns it off. */
export const logging = signal(!readJson<{ off?: boolean }>(OFF_KEY)?.off);
effect(() => writeJson(OFF_KEY, { off: !logging.value }));

/** Games worth sharing: any with a move in them, the newest first. */
export const loggedGames = computed(() => index.value.logs.filter((l) => l.steps > 0).sort((a, b) => b.n - a.n));
export const newGames = computed(() => loggedGames.value.filter((l) => !l.shared));

/** The log being written for each game, with what's needed to go on with it. */
interface Open { n: number; log: PlayLog; last: number; moves: number; mark: string }
type Kept = PlayLog & { last: number; moves: number; mark: string };
const open = new Map<string, Open>();
/** The log written to last, for noting what's looked at. */
let current: Open | null = null;
/** How many moves had been made when the game stood as it does in a state, for undo. */
const madeBy = new WeakMap<object, number>();

const clock = (d = new Date()) => { const p = (x: number) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const drop = (n: number) => { storage.remove(ONE(n)); index.value = { ...index.peek(), logs: index.peek().logs.filter((l) => l.n !== n) }; };

function write(o: Open) {
  const text = JSON.stringify({ ...o.log, last: o.last, moves: o.moves, mark: o.mark } satisfies Kept);
  storage.set(ONE(o.n), text);
  const was = index.peek().logs.find((l) => l.n === o.n);
  const now: LogEntry = { n: o.n, game: o.log.game, id: o.log.id, at: o.log.at, line: o.log.line, steps: o.log.steps.length, size: text.length, shared: false };
  index.value = { ...index.peek(), logs: was ? index.peek().logs.map((l) => (l === was ? now : l)) : [...index.peek().logs, now] };
}
function prune(keep: number) {
  for (;;) {
    const logs = index.peek().logs;
    if (logs.length <= KEEP && logs.reduce((n, l) => n + l.size, 0) <= ROOM) return;
    const old = logs.filter((l) => l.n !== keep).sort((a, b) => Number(b.shared) - Number(a.shared) || a.n - b.n)[0];
    if (!old) return;
    drop(old.n);
  }
}

const SCREEN_OF: Record<LogGame, string> = { siege: 'siege', garden: 'run', dewfall: 'dewfall' };
/** When each screen was last come to, so that hours with the game put away aren't taken for hours of thought. */
const cameTo = new Map<string, number>();
effect(() => { cameTo.set(screen.value, Date.now()); });
/** Puts a step in a log, with the seconds since the one before. */
function add(o: Open, step: LogStep) {
  const put = (at: number, x: LogStep) => { o.log.steps.push([Math.max(0, Math.round((at - o.last) / 100) / 10), x]); o.last = at; };
  const back = cameTo.get(SCREEN_OF[o.log.game]) ?? 0, secs = Math.round((back - o.last) / 1000);
  if (secs >= 5) put(back, { type: 'away', secs });
  put(Date.now(), step);
}

/** How one game's states are known to the log. */
export interface Book<S extends object> {
  game: LogGame;
  idOf: (s: S) => string;
  /** Tells one state of a game from another, so that a log is never carried on from somewhere it didn't get to. */
  markOf: (s: S) => string;
  /** Where the game has got to, in words. */
  lineOf: (s: S) => string;
}

export function logbook<S extends object>(b: Book<S>) {
  const key = (s: S) => `${b.game}:${b.idOf(s)}`;
  const begin = (s: S, late = false): Open | null => {
    if (!logging.peek()) return null;
    const n = index.peek().next;
    index.value = { ...index.peek(), next: n + 1 };
    // A game opened and left without a move leaves nothing behind.
    for (const l of index.peek().logs) if (!l.steps && l.game === b.game) drop(l.n);
    const o: Open = { n, last: Date.now(), moves: 0, mark: b.markOf(s), log: { v: 1, game: b.game, id: b.idOf(s), build: __BUILD__.commit, at: clock(), start: s as never, ...(late ? { late: true as const } : {}), steps: [], line: b.lineOf(s) } };
    open.set(key(s), o); current = o; madeBy.set(s, 0);
    write(o); prune(n);
    return o;
  };
  /** The log a state belongs to: the one being written, or the one from before the app was closed. Otherwise a new one, from here. */
  const logFor = (s: S): Open | null => {
    if (!logging.peek()) { open.delete(key(s)); return null; }
    let o = open.get(key(s));
    if (!o) {
      const e = index.peek().logs.filter((l) => l.game === b.game && l.id === b.idOf(s)).sort((x, y) => y.n - x.n)[0];
      const k = e ? readJson<Kept>(ONE(e.n)) : null;
      if (e && k) { const { last, moves, mark, ...log } = k; o = { n: e.n, log, last, moves, mark }; }
    }
    if (!o || o.mark !== b.markOf(s) || o.log.build !== __BUILD__.commit) return begin(s, true);
    open.set(key(s), o);
    current = o;
    if (!madeBy.has(s)) madeBy.set(s, o.moves);
    return o;
  };
  return {
    /** A new game. */
    begin: (s: S) => { begin(s); },
    /** A move that was made. */
    move(before: S, step: LogStep, after: S) {
      const o = logFor(before);
      if (!o) return;
      add(o, step);
      o.moves++; o.mark = b.markOf(after); o.log.line = b.lineOf(after); madeBy.set(after, o.moves);
      write(o);
    },
    /** Moves taken back, to a state from before them. */
    undo(before: S, after: S) {
      const o = logFor(before), to = madeBy.get(after);
      if (!o) return;
      if (to === undefined || to > o.moves) { begin(after, true); return; }
      add(o, { type: 'undo', to });
      o.moves = to; o.mark = b.markOf(after); o.log.line = b.lineOf(after);
      write(o);
    },
    /** Something that isn't a move. */
    aside(s: S, step: Aside) { const o = logFor(s); if (o) { add(o, step); write(o); } },
  };
}

// What's looked at while a game is open, and time spent out of sight. (Everything above reads the index without watching it,
// so that noting something here can't set this off again.)
const watching = () => (logging.peek() && current && screen.peek() === SCREEN_OF[current.log.game] && current.log.steps.length ? current : null);
const jot = (o: Open, step: Aside) => { add(o, step); write(o); };
effect(() => {
  const s = sheet.value, o = watching();
  if (s && o) jot(o, { type: 'see', at: [s.kind, 'tab' in s ? s.tab : 'id' in s ? s.id : undefined].filter((x) => x !== undefined).join(':') });
});
let hiddenAt = 0;
if (typeof document === 'object') document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  const o = watching(), secs = Math.round((Date.now() - hiddenAt) / 1000);
  if (o && hiddenAt && secs >= 5) jot(o, { type: 'away', secs });
});

/** Some logs as a file's text: a line on each game to read, then all of them packed into one line. */
export async function logText(entries: readonly LogEntry[]): Promise<string> {
  const logs = [...entries].sort((a, b) => a.n - b.n).flatMap((e) => {
    const k = readJson<Kept>(ONE(e.n));
    if (!k) return [];
    const { last: _l, moves: _m, mark: _k, ...log } = k;
    return [log as PlayLog];
  });
  const out: SharedLogs = { app: 'plot-twist-log', v: 1, screen: `${innerWidth}×${innerHeight} at ${devicePixelRatio}`, logs };
  return `Plot Twist play log, ${logs.length} ${logs.length === 1 ? 'game' : 'games'}\n${logs.map((l) => `${l.at.replace('T', ' ')}  ${l.line}`).join('\n')}\n\n${await pack(LOG_PREFIX, JSON.stringify(out))}\n`;
}
const markShared = (entries: readonly LogEntry[]) => { const ns = new Set(entries.map((e) => e.n)); index.value = { ...index.peek(), logs: index.peek().logs.map((l) => (ns.has(l.n) ? { ...l, shared: true } : l)) }; };

/** Hands logs to the phone's share sheet as a small text file, or saves the file where there's no share sheet. Says how it went. */
export async function shareLogs(entries: readonly LogEntry[]): Promise<'shared' | 'saved' | 'stopped'> {
  const file = new File([await logText(entries)], 'plot-twist-log.txt', { type: 'text/plain' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); markShared(entries); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'stopped'; }
  }
  const a = document.createElement('a'), url = URL.createObjectURL(file);
  a.href = url; a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  markShared(entries);
  return 'saved';
}
/** Copies logs as text. Returns the text when the phone won't copy it, to be copied by hand. */
export async function copyLogs(entries: readonly LogEntry[]): Promise<string | null> {
  const text = await logText(entries);
  try { await navigator.clipboard.writeText(text); } catch { return text; }
  markShared(entries);
  return null;
}
/** Forgets every log. */
export function eraseLogs() { for (const l of index.value.logs) storage.remove(ONE(l.n)); open.clear(); current = null; index.value = { ...index.value, logs: [] }; }
/** The log of one game, for sharing it from its last page. */
export const entryOf = (game: LogGame, id: string): LogEntry | null => loggedGames.value.find((l) => l.game === game && l.id === id) ?? null;

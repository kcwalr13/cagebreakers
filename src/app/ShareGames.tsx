/** Sharing play logs (playlog.ts): the section in Settings, and the button on a finished game's page. */
import { useState } from 'preact/hooks';
import { type LogEntry, copyLogs, entryOf, eraseLogs, loggedGames, logging, newGames, shareLogs } from './playlog';

const games = (n: number) => `${n} ${n === 1 ? 'game' : 'games'}`;
const SAID = { shared: 'Shared.', saved: 'Saved as plot-twist-log.txt in your downloads.', stopped: '' } as const;

export function ShareGames() {
  const [note, setNote] = useState(''), [text, setText] = useState<string | null>(null), [sure, setSure] = useState(false);
  const all = loggedGames.value, fresh = newGames.value, some = fresh.length ? fresh : all;
  const copy = async () => { const left = await copyLogs(some); setText(left); setNote(left ? 'This phone wouldn\'t copy it. The text is selected below, so you can copy it yourself.' : `Copied ${games(some.length)}. Paste it where you want to send it.`); };
  return (
    <>
      <div class="section-label">Play log</div>
      <p class="muted-sm">Plot Twist keeps a log of your moves, so a game can be replayed later to see what happened. The log stays on this phone until you share it.</p>
      <div class="seg" role="group" aria-label="Keep a play log">
        <button aria-pressed={logging.value} onClick={() => (logging.value = true)}>Keep a log</button>
        <button aria-pressed={!logging.value} onClick={() => (logging.value = false)}>Off</button>
      </div>
      {all.length ? (
        <>
          <p class="muted-sm">{fresh.length ? `${games(fresh.length)} you haven't shared yet.` : `You've shared ${all.length === 1 ? 'your only game' : `all ${games(all.length)}`}.`} The last one: {all[0]!.line}.</p>
          <div class="row-btns">
            <button class="btn" onClick={() => void shareLogs(some).then((how) => { setText(null); setNote(SAID[how]); })}>{fresh.length ? `Share ${games(fresh.length)}` : `Share ${all.length === 1 ? '' : 'all '}${games(all.length)} again`}</button>
            <button class="btn" onClick={() => void copy()}>Copy as text</button>
            <button class={`btn${sure ? ' danger' : ''}`} onClick={() => { if (!sure) { setSure(true); return; } eraseLogs(); setSure(false); setText(null); setNote('Log erased.'); }}>{sure ? 'Tap again to erase' : 'Erase the log'}</button>
          </div>
        </>
      ) : <p class="muted-sm">No games logged yet.</p>}
      {note ? <p class="muted-sm" role="status">{note}</p> : null}
      {text ? <textarea class="code-box" readOnly value={text} aria-label="Play log" ref={(e) => e?.focus()} onFocus={(e) => (e.currentTarget as HTMLTextAreaElement).select()} /> : null}
    </>
  );
}

/** Shares one game's log from its last page. */
export function ShareThisGame({ game, id }: { game: LogEntry['game']; id: string }) {
  const [note, setNote] = useState(''), e = entryOf(game, id);
  if (!e) return null;
  return (
    <>
      <button class="btn wide" onClick={() => void shareLogs([e]).then((how) => setNote(SAID[how]))}>Share this game's log</button>
      {note ? <p class="muted-sm" role="status">{note}</p> : null}
    </>
  );
}

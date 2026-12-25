import { ShareGames } from './ShareGames';
import { useState } from 'preact/hooks';
import { RUN } from '../content/balance';
import type { Op, Page } from '../core/page';
import { combinationSets } from '../core/rules';
import { cageLabel } from '../core/commission';
import { normalizeSeed } from '../core/seed';
import { coachOff, resetTips } from './coach';
import { Icon } from './Icon';
import { screen, sheet } from './nav';
import { RoundSheet, ToolSheet } from './run/Screens';
import { BookSheet, StationSheet } from './Scriptorium';
import { HomeTileSheet } from './Home';
import { DewHelp } from './dewfall/DewfallScreen';
import { SiegeGarden } from './siege/Gardens';
import { SiegeKeeper } from './siege/Keeper';
import { SiegeGuide, SiegeMenuSheet, SiegePest, SiegePiece, SiegeWaves } from './siege/Guide';
import { SiegeTree } from './siege/Tree';
import { profile } from './meta';
import { stationById } from '../content/stations';
import * as runState from './run/state';
import { exportCode, importCode } from './savecode';
import { type HandChoice, type MotionChoice, buzz, setSetting, settings } from './settings';
import { play, unlockAudio } from './sound';
import * as toy from './state';
import { type ThemeChoice, theme } from './state';

const join = (op: Op, nums: number[]) => nums.join(op === '+' ? ' + ' : op === '×' ? ' × ' : op === '−' ? ' − ' : ' ÷ ');
const orderFor = (op: Op, nums: number[]) => (op === '−' || op === '÷' ? nums.slice().sort((a, b) => b - a) : nums);

function Close() {
  return (
    <button class="icon-btn" onClick={() => (sheet.value = null)} aria-label="Close">
      <Icon name="close" />
    </button>
  );
}

function CageSheet({ cageId }: { cageId: number }) {
  const inRun = screen.value === 'run' && !!runState.run.value;
  const p: Page = inRun ? runState.page.value! : toy.page.value;
  const vals = inRun ? runState.values.value : toy.values.value;
  const sealedSet = inRun ? runState.sealed.value : toy.sealed.value;
  const cage = p.cages[cageId];
  if (!cage) return null;
  const isSealed = sealedSet.has(cageId);
  const sets = isSealed ? [] : combinationSets(p, vals, cage);
  return (
    <>
      <div class="sheet-head">
        <h2><span class="cage-target">{cageLabel(p, cage)}</span> <span class="muted">plot of {cage.cells.length} squares</span></h2>
        <Close />
      </div>
      {isSealed ? (
        <p><strong>In bloom.</strong> {inRun ? `It pays ${RUN.sealGold} coin each week it's in bloom.` : 'Its numbers make the target.'}</p>
      ) : sets.length ? (
        <>
          <p class="muted">{p.hidden
            ? `This plot's sign is hidden, so you can use +, −, × or ÷ to make ${cage.target}. These numbers would still fit:`
            : 'These numbers would still fit:'}</p>
          <div class="combos">
            {sets.map((s) => <span class="combo" key={s.join()}>{p.hidden ? s.join(' · ') : join(cage.op, orderFor(cage.op, s))}</span>)}
          </div>
          {inRun ? <p class="muted">Once it's in bloom, it pays {RUN.sealGold} coin each week.</p> : null}
        </>
      ) : (
        <p>Nothing fits here right now. Try moving one of the numbers nearby.</p>
      )}
    </>
  );
}

function ConfirmNewRun() {
  const s = runState.slot.value === 'main' ? runState.run.value : runState.loadSlot('main');
  return (
    <>
      <div class="sheet-head"><h2>Quit this garden?</h2><Close /></div>
      <p>You're in week {s?.round ?? 1} with {s?.gold ?? 0} {s?.gold === 1 ? 'coin' : 'coins'}. If you quit now, you won't get any seeds.</p>
      <div class="row-btns">
        <button class="btn primary" onClick={() => { runState.openSlot('main'); runState.abandonRun(); sheet.value = null; screen.value = 'map'; }}>Quit</button>
        <button class="btn" onClick={() => (sheet.value = null)}>Keep playing</button>
      </div>
    </>
  );
}

const THEMES: [ThemeChoice, string][] = [['system', 'Match phone'], ['light', 'Botanical'], ['dark', 'Night Garden']];
const STYLES: [ThemeChoice, string][] = [['newsprint', 'Cottage'], ['neon', 'Greenhouse']];
const MOTIONS: [MotionChoice, string][] = [['system', 'Match phone'], ['reduced', 'Less'], ['full', 'Full']];
const HANDS: [HandChoice, string][] = [['right', 'Right thumb'], ['left', 'Left thumb']];

function Toggle({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <div class="seg" role="group" aria-label={label}>
      <button aria-pressed={on} onClick={() => set(true)}>On</button>
      <button aria-pressed={!on} onClick={() => set(false)}>Off</button>
    </div>
  );
}

function MenuSheet() {
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(false);
  const s = screen.value;
  const playCode = () => {
    const seed = normalizeSeed(code);
    if (!seed) { setCodeError(true); return; }
    toy.newPage(seed);
    screen.value = 'toy';
  };
  return (
    <>
      <div class="sheet-head"><h2>Plot Twist</h2><Close /></div>

      {s === 'toy' ? (
        <>
          <div class="section-label">This garden</div>
          <p>Code <strong class="code">{toy.page.value.seed}</strong>. Enter it on another phone to play the same garden.</p>
          <div class="row-btns">
            <button class="btn" onClick={() => { toy.clearPage(); sheet.value = null; }} disabled={!toy.placedCount.value}><Icon name="remove" />Clear this garden</button>
            <button class="btn" onClick={() => toy.newPage()}><Icon name="newPage" />New garden</button>
          </div>
          <div class="section-label">Play a garden by code</div>
          <div class="row-btns">
            <input
              class="code-input" value={code} maxLength={12} autocapitalize="characters" autocomplete="off" spellcheck={false}
              aria-label="Garden code" placeholder="7KQ2X4"
              onInput={(e) => { setCode((e.target as HTMLInputElement).value); setCodeError(false); }}
              onKeyDown={(e) => { if (e.key === 'Enter') playCode(); }}
            />
            <button class="btn" onClick={playCode}>Play</button>
          </div>
          {codeError ? <p class="warn-text">Codes are 4–12 letters and digits, without 0, 1, I, L or O.</p> : null}
        </>
      ) : null}

      {s === 'run' && runState.run.value ? (
        <>
          <div class="section-label">This garden</div>
          <p>{runState.run.value.setup.station ? `${stationById(runState.run.value.setup.station)?.name}. ` : runState.run.value.daily ? `The ${runState.dailyParts(runState.run.value.daily).size}×${runState.dailyParts(runState.run.value.daily).size} Daily Garden. ` : runState.run.value.weekly ? 'This week\'s Weekly Garden. ' : ''}Code <strong class="code">{runState.run.value.seed}</strong>. Your game saves after every move.</p>
          {runState.slot.value === 'main' ? (
            <div class="row-btns">
              <button class="btn" onClick={() => (sheet.value = { kind: 'confirm-new-run' })}>Quit this garden</button>
            </div>
          ) : null}
        </>
      ) : null}

      <div class="section-label">Look</div>
      <div class="seg" role="group" aria-label="Look">
        {THEMES.map(([value, label]) => (
          <button key={value} aria-pressed={theme.value === value} onClick={() => (theme.value = value)}>{label}</button>
        ))}
      </div>
      {STYLES.some(([v]) => profile.value.owned.includes(v as never)) ? (
        <div class="seg" role="group" aria-label="Looks from the Potting Shed">
          {STYLES.filter(([v]) => profile.value.owned.includes(v as never)).map(([value, label]) => (
            <button key={value} aria-pressed={theme.value === value} onClick={() => (theme.value = value)}>{label}</button>
          ))}
        </div>
      ) : null}
      <div class="settings-grid">
        <div>
          <div class="section-label">Sound</div>
          <Toggle label="Sound" on={settings.value.sound} set={(v) => { setSetting('sound', v); if (v) { unlockAudio(); play('seal'); } }} />
        </div>
        {'vibrate' in navigator ? (
          <div>
            <div class="section-label">Vibration</div>
            <Toggle label="Vibration" on={settings.value.haptics} set={(v) => { setSetting('haptics', v); if (v) buzz(12); }} />
          </div>
        ) : null}
      </div>
      <div class="section-label">Tips while you play</div>
      <div class="row-btns">
        <button class="btn" aria-pressed={!coachOff.value} onClick={() => (coachOff.value = !coachOff.value)}>{coachOff.value ? 'Turn tips on' : 'Turn tips off'}</button>
        <button class="btn" onClick={() => { resetTips(); sheet.value = null; }}>Show every tip again</button>
      </div>
      <div class="section-label">Motion</div>
      <div class="seg" role="group" aria-label="Motion">
        {MOTIONS.map(([value, label]) => (
          <button key={value} aria-pressed={settings.value.motion === value} onClick={() => setSetting('motion', value)}>{label}</button>
        ))}
      </div>
      <div class="section-label">Controls</div>
      <div class="seg" role="group" aria-label="Controls">
        {HANDS.map(([value, label]) => (
          <button key={value} aria-pressed={settings.value.hand === value} onClick={() => setSetting('hand', value)}>{label}</button>
        ))}
      </div>

      <div class="section-label">Your progress</div>
      <div class="row-btns">
        <button class="btn" onClick={() => (sheet.value = { kind: 'transfer' })}>Move to another phone</button>
      </div>
      <ShareGames />

      {s === 'siege' || s === 'siegemaps' || s === 'dewfall' || s === 'dewbook' ? null : <>
      <div class="section-label">How to play</div>
      <div class="gs-how">
        <h3>Goal</h3>
        <p>Fill the garden with numbers. In a 6×6 garden you use 1 to 6, and a number can't repeat in any row or column.</p>
        <h3>Plots</h3>
        <p>Each outlined plot shows a target and a sign. A plot marked 12× needs numbers that multiply to 12. When it's full and correct, it blooms.</p>
        <h3>Weeks</h3>
        <ul>
          <li>Most gardens take {RUN.rounds} weeks. Each week you get a few more numbers to plant.</li>
          <li>Plant all of them, or keep one for later, then tap <b>Water it</b> to end the week.</li>
          <li>You can move anything you've planted. Double-tap a number to pick it up.</li>
          <li>In the last week you get every number that's left and fill the whole garden.</li>
        </ul>
        <h3>Requests</h3>
        <ul>
          <li>Each week has three requests, like making a plot bloom or reaching a total in a row.</li>
          <li>One is required. If you miss it, you lose a drop of water. Lose all {RUN.startInk} and the game is over.</li>
          <li>The other two are optional and pay coins.</li>
          <li>It's always possible to meet all three, and you never have to move a number that's already in its correct square.</li>
        </ul>
        <h3>Coins and score</h3>
        <ul>
          <li>You earn coins from bonus requests, plots in bloom, and planting every number.</li>
          <li>Coins pay for tools, like Hint.</li>
          <li>Your score is the coins you have at the end, plus {RUN.inkBonus} for each drop of water left.</li>
        </ul>
        <h3>Twists</h3>
        <p>Some gardens add a rule. You'll see a tip the first time each one comes up.</p>
        <ul>
          <li><b>Fences:</b> a &lt; or &gt; shows which number is bigger.</li>
          <li><b>Lost labels:</b> plots don't show their sign. It could be +, −, × or ÷.</li>
          <li><b>Crossed paths:</b> numbers can't repeat on either diagonal.</li>
          <li><b>Shade:</b> hatched squares only take even numbers.</li>
          <li><b>Runners:</b> a strawberry joins two numbers that are one apart.</li>
          <li><b>Bean poles:</b> numbers get bigger from the round end to the leafy end.</li>
          <li><b>Elbow room:</b> a number can't touch the same number, even at a corner.</li>
          <li><b>Tidy plots:</b> numbers can't repeat inside a plot.</li>
          <li><b>Zen gardens:</b> just the puzzle, with every number at once and no requests.</li>
        </ul>
        <h3>Seeds</h3>
        <ul>
          <li>Finishing a garden earns 1 seed for every 10 points, and 5 for each new star.</li>
          <li>Spend seeds on new paths on the map, tools, upgrades, looks, and your home garden.</li>
          <li>Daily Gardens, the Weekly Garden and journal goals pay extra seeds.</li>
        </ul>
      </div>
      </>}

      <p class="credits">
        Icons by Lorc, Delapouite and contributors at <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>, CC BY 3.0.
        Typefaces Fraunces, Alegreya Sans, Nunito and DM Sans, SIL Open Font License.
        <br />Build {__BUILD__.commit}, {__BUILD__.date}.
      </p>
    </>
  );
}

function TransferSheet() {
  const [code, setCode] = useState('');
  const [mine, setMine] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; warn?: boolean } | null>(null);
  const copy = async () => {
    const c = await exportCode();
    setMine(c);
    try { await navigator.clipboard.writeText(c); setNote({ text: 'Copied. Paste it into this screen on the other phone.' }); }
    catch { setNote({ text: 'Select the code below and copy it.' }); }
  };
  const load = async () => {
    const err = await importCode(code);
    if (err) setNote({ text: err, warn: true }); else location.reload();
  };
  return (
    <>
      <div class="sheet-head"><h2>Move to another phone</h2><Close /></div>
      <p class="muted-sm">A save code includes all your progress and settings. You don't need an account or a connection.</p>
      <div class="section-label">From this phone</div>
      <div class="row-btns"><button class="btn" onClick={() => void copy()}>Copy my save code</button></div>
      {mine ? <textarea class="code-box" readOnly value={mine} aria-label="Your save code" onFocus={(e) => (e.currentTarget as HTMLTextAreaElement).select()} /> : null}
      <div class="section-label">Onto this phone</div>
      <textarea class="code-box" placeholder="Paste a save code here" value={code} aria-label="Save code to load" onInput={(e) => { setCode((e.target as HTMLTextAreaElement).value); setNote(null); }} />
      <div class="row-btns"><button class="btn primary" disabled={!code.trim()} onClick={() => void load()}>Load it (replaces this phone's progress)</button></div>
      {note ? <p class={note.warn ? 'warn-text' : 'muted-sm'} role="status">{note.text}</p> : null}
    </>
  );
}

export function Sheets() {
  const s = sheet.value;
  if (!s) return null;
  return (
    <>
      <div class="scrim" onClick={() => (sheet.value = null)} />
      <div class="sheet" key={s.kind} role="dialog" aria-modal="true">
        {s.kind === 'cage' ? <CageSheet cageId={s.cage} />
          : s.kind === 'menu' ? <MenuSheet />
          : s.kind === 'tool' ? <ToolSheet tool={s.tool} />
          : s.kind === 'round' ? <RoundSheet />
          : s.kind === 'station' ? <StationSheet id={s.station} />
          : s.kind === 'book' ? <BookSheet id={s.id} />
          : s.kind === 'transfer' ? <TransferSheet />
          : s.kind === 'home-tile' ? <HomeTileSheet at={s.at} />
          : s.kind === 'dew-help' ? <DewHelp />
          : s.kind === 'siege-guide' ? <SiegeGuide {...(s.tab ? { tab: s.tab } : {})} />
          : s.kind === 'siege-keeper' ? <SiegeKeeper />
          : s.kind === 'siege-tree' ? <SiegeTree />
          : s.kind === 'siege-waves' ? <SiegeWaves />
          : s.kind === 'siege-menu' ? <SiegeMenuSheet />
          : s.kind === 'siege-pest' ? <SiegePest id={s.id} />
          : s.kind === 'siege-piece' ? <SiegePiece id={s.id} />
          : s.kind === 'siege-garden' ? <SiegeGarden map={s.map} />
          : s.kind === 'confirm-new-run' ? <ConfirmNewRun /> : null}
      </div>
    </>
  );
}

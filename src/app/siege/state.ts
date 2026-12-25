/**
 * Garden Siege in the app: the saved season (and the day's, in its own place), the brush, the piece
 * picked up, strokes of planting, undo while building, the wave being played with what the player does
 * during it, and the season book. Every rule is asked of src/core/siege; a wave is stepped here only to
 * be shown.
 */
import { batch, computed, effect, signal } from '@preact/signals';
import {
  type Aim, DEFENDERS, type DefenderId, type Element, GIFTS, type GiftId, POWERS, type PowerId, SEASON_WAVES, SHED, SIEGE, type ShedId, type SkillId, skillById,
} from '../../content/siege';
import { KEEPERS, type KeeperId } from '../../content/keepers';
import { MAPS, gardenOf, mapById } from '../../content/siege-maps';
import { BRANCHES, type FolkId, graftById } from '../../content/siege-folk';
import { isNight } from '../../core/siege/stats';
import { knackOf } from '../../core/siege/keeper';
import { type SiegeBook, bestEver, dailySeason, emptyBook, medals, meet, migrateBook, recordSeason } from '../../core/siege/book';
import type { Pt } from '../../core/siege/field';
import { type SiegeAction, type SiegeState, type WaveRecord, actSiege, costOf, finishWave, migrateSiege, newSiege, startWave, walledIn } from '../../core/siege/run';
import { type SiegeEvent, type WaveMove, type WaveSim, callCharge, callCoins, callReady, canCall, isUp, moveNow, powerCharge, powerReady, runWave, stepWave } from '../../core/siege/sim';
import { waveOf } from '../../core/siege/waves';
import { normalizeSeed } from '../../core/seed';
import { coachSeen, dismissTip } from '../coach';
import { today } from '../run/state';
import { buzz } from '../settings';
import { play } from '../sound';
import { freshSeed } from '../state';
import { logbook } from '../playlog';
import { readJson, storage, writeJson } from '../storage';

export const SIEGE_KEY = 'cagebreakers.siege';
export const SIEGE_DAILY_KEY = 'cagebreakers.siege.daily';
export const SIEGE_BEST_KEY = 'cagebreakers.siege.best';
export type SiegeSlot = 'main' | 'daily';
const keyOf = (slot: SiegeSlot) => (slot === 'daily' ? SIEGE_DAILY_KEY : SIEGE_KEY);

export function loadSiege(slot: SiegeSlot): SiegeState | null {
  // Seasons from older builds carry on where they can (see migrateSiege); others are dropped.
  const s = migrateSiege(readJson<unknown>(keyOf(slot)));
  return s && (slot === 'daily' ? s.day === today() : normalizeSeed(s.seed)) ? s : null;
}

/** Which season is open: the player's own, or the day's. */
export const siegeSlot = signal<SiegeSlot>(readJson<{ slot?: SiegeSlot }>('cagebreakers.siege.slot')?.slot === 'daily' && loadSiege('daily') ? 'daily' : 'main');
export const siege = signal<SiegeState | null>(loadSiege(siegeSlot.value));
effect(() => writeJson('cagebreakers.siege.slot', { slot: siegeSlot.value }));
effect(() => { const s = siege.value, key = keyOf(siegeSlot.peek()); if (s) writeJson(key, s); else storage.remove(key); });

export const siegeBook = signal<SiegeBook>(migrateBook(readJson<unknown>(SIEGE_BEST_KEY)));
effect(() => writeJson(SIEGE_BEST_KEY, siegeBook.value));
export const siegeBest = computed(() => bestEver(siegeBook.value));
export const siegeMedals = computed(() => medals(siegeBook.value));

/** What a tap on the lawn plants: a bramble, or a bramble already grown into something. */
export const brush = signal<DefenderId>('bramble');
/** A planted piece picked up, by id: its reach shows, and it can be grown, upgraded, aimed or sold. */
export const selected = signal<number | null>(null);
/** What a held button would do, shown before it's let go: growing the piece in hand into something. */
export const previewing = signal<DefenderId | null>(null);
export const siegeMessage = signal<{ text: string; warn: boolean; id: number } | null>(null);
export const refusedAt = signal<{ cell: number; at: number } | null>(null);
/** Where a piece being dragged onto the lawn would go. */
export const ghost = signal<{ cell: number; kind: DefenderId; ok: boolean } | null>(null);
/** The power being aimed, and the spot under the finger. */
export const arming = signal<PowerId | null>(null);
export const aimedAt = signal<Pt | null>(null);
/** Whether the keeper is in hand, waiting to be told where to stand, and the last place they were sent in a wave. */
export const leading = signal(false);
/** The bird in hand waiting to be told which bramble to fly to, and the tab the tree's page opens at. */
export const moving = signal<number | null>(null);
export const treeTab = signal<'tree' | 'shed'>('tree');
export const sent = signal<{ at: Pt; t: number } | null>(null);
/** Pieces just planted, grown or upgraded, for the stage to spring up. */
export const popped: { id: number; cell: number; gold: boolean }[] = [];
/** Seasons before each change since the last wave, for undo. In memory only. */
const history = signal<SiegeState[]>([]);
export const canUndo = computed(() => history.value.length > 0);

/** The wave being played: stepped in the app, finished by the core. */
export interface Playing {
  sim: WaveSim;
  before: SiegeState;
  id: number;
  /** What happened since the stage last drew. */
  events: SiegeEvent[];
  /** How far along each pest was a tick ago, and how far time has run into the next tick. */
  prev: Map<number, number>;
  ahead: number;
}
export const playing = signal<Playing | null>(null);
export const speed = signal<1 | 2 | 4>(([1, 2, 4] as const).find((x) => x === readJson<{ x?: number }>('cagebreakers.siege.speed')?.x) ?? 1);
effect(() => writeJson('cagebreakers.siege.speed', { x: speed.value }));
export const paused = signal(false);

/** What the screen says about the wave being played. Changes only when something in it does. */
export interface Live { wave: number; seedlings: number; coins: number; stopped: number; about: number; coming: number; eaten: number; call: number | null; charge: Record<PowerId, number>; ready: Record<PowerId, boolean>;
  /** The keeper: their level, spirit left (0 to 1), seconds till they're back when they're resting, and their call. */
  hero: { level: number; spirit: number; back: number; charge: number; ready: boolean } | null }
export const live = signal<Live | null>(null);
/** The last wave's outcome (or waves', called together), shown until something else is. */
export const lastWaves = signal<WaveRecord[]>([]);
/** A banner over the garden: a wave coming, a boss, a wave held. */
export const banner = signal<{ title: string; text: string; id: number; tone: 'wave' | 'boss' | 'held' } | null>(null);

/** Every season is logged as it's played (src/app/playlog.ts), so that it can be played again. */
const book = logbook<SiegeState>({
  game: 'siege', idOf: (s) => s.id, markOf: (s) => [s.wave, s.phase, s.coins, s.seedlings, s.nextId, s.placed.length, s.elements.length, s.gifts.length, s.keeper?.post ?? ''].join(),
  lineOf: (s) => `Garden Siege, ${mapById(s.map).name}, ${skillById(s.skill).name}${s.keeper ? `, ${KEEPERS[s.keeper.kind].name}` : ''}: ${s.phase === 'won' ? `won with ${s.seedlings} seedlings` : s.phase === 'lost' ? `lost on wave ${s.wave}` : `on wave ${s.wave} with ${s.seedlings} seedlings`}`,
});

let messageId = 0;
let messageTimer: ReturnType<typeof setTimeout> | undefined;
export function saySiege(text: string, warn = false, ms = 2800) {
  siegeMessage.value = { text, warn, id: ++messageId };
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => (siegeMessage.value = null), ms);
}
let bannerTimer: ReturnType<typeof setTimeout> | undefined;
function announce(title: string, text: string, tone: 'wave' | 'boss' | 'held', ms = 1900) {
  banner.value = { title, text, tone, id: ++messageId };
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => (banner.value = null), ms);
}

function putDown() {
  selected.value = null; playing.value = null; live.value = null; siegeMessage.value = null; lastWaves.value = []; paused.value = false; history.value = [];
  zoom.value = null; brush.value = 'bramble'; arming.value = null; leading.value = false; moving.value = null; sent.value = null; ghost.value = null; banner.value = null; previewing.value = null;
}

/** Opens a slot's season without changing it. */
export function openSiege(slot: SiegeSlot) {
  if (siegeSlot.value === slot && siege.value) return;
  batch(() => { siegeSlot.value = slot; siege.value = loadSiege(slot); putDown(); });
}

/** A new season, in a garden and at a level (by default the ones last played). */
export function startSiege(seed = freshSeed(), map = siegeBook.value.last.map, skill: SkillId = siegeBook.value.last.skill) {
  batch(() => {
    siegeSlot.value = 'main';
    siege.value = newSiege(seed, `g${seed}${Date.now().toString(36)}`, mapById(map).id, skillById(skill).id);
    siegeBook.value = { ...siegeBook.value, last: { map: gardenOf(map).id, skill: skillById(skill).id } };
    putDown();
  });
  book.begin(siege.value!);
}

/** Today's season: carries on where it was left, or starts it. `again` starts it over. */
export function startDailySiege(again = false) {
  const day = today(), d = dailySeason(day), saved = loadSiege('daily');
  batch(() => {
    siegeSlot.value = 'daily';
    siege.value = saved && !again ? saved : newSiege(d.seed, `d${day}`, d.map, d.skill, day, d.keeper, d.folk);
    putDown();
  });
  if (!saved || again) book.begin(siege.value!);
}

/** Starts this season's garden over, at the same level (and, for the day's, the same season). */
export function startOver() {
  const s = siege.value;
  if (!s) return;
  if (s.day) startDailySiege(true); else startSiege(undefined, s.map, s.skill);
}

/**
 * How closely the field is looked at: a zoom (1 shows it all) and the drawing's middle in view, for one
 * garden. Null shows the whole field. In memory only.
 */
export const zoom = signal<{ map: string; z: number; x: number; y: number } | null>(null);
/** Screen pixels per unit of the drawing with the whole field in view, measured by the field. */
export const fitScale = signal(1);

/** Applies an action. `undoable` keeps the season before it for undo; a refusal explains itself. */
export function doSiege(a: SiegeAction, cell = -1, undoable = true): boolean {
  const s = siege.value;
  if (!s) return false;
  const r = actSiege(s, a);
  if (!r.ok) {
    if (cell >= 0) refusedAt.value = { cell, at: performance.now() };
    saySiege(`${r.reason ?? "That can't be done"}.`, true);
    buzz([30, 30, 30]); play('refuse');
    book.aside(s, { type: 'no', tried: a.type, why: r.reason ?? '' });
    return false;
  }
  batch(() => {
    if (undoable) history.value = [...history.value.slice(-99), s];
    siege.value = r.state;
    lastWaves.value = [];
  });
  if (a.type !== 'wave') book.move(s, a, r.state);
  return true;
}

export function undo() {
  const h = history.value;
  if (!h.length || playing.value) return;
  const was = siege.value!;
  batch(() => { siege.value = h[h.length - 1]!; history.value = h.slice(0, -1); selected.value = null; });
  book.undo(was, siege.value!);
  play('pick'); buzz(5);
}

/** A stroke of planting brambles: the squares it has passed, and the season before it. */
let stroke: { seen: Set<number>; before: SiegeState } | null = null;

/** A tap on a tile: plants what the brush holds, or picks up what's there. */
export function tapField(cell: number) {
  const s = siege.value;
  if (!s || s.phase !== 'build' || playing.value) return;
  const here = s.placed.find((p) => p.cell === cell), with_ = brush.value;
  // A tap on the keeper takes them in hand, and the next tap says where they stand. A second tap on them reaches what's planted beneath.
  if (leading.value) {
    leading.value = false;
    if (cell !== s.keeper?.post) leadTo(cell); else if (here) selected.value = here.id;
    return;
  }
  // A bird in hand flies to the next bramble tapped.
  if (moving.value !== null) {
    const id = moving.value;
    moving.value = null;
    if (here?.kind === 'bramble') { if (doSiege({ type: 'move', id, cell }, cell)) { popped.push({ id, cell, gold: false }); selected.value = id; play('place'); buzz(8); } }
    else if (here?.id !== id) saySiege('Birds can only move to a bramble.', true);
    return;
  }
  if (s.keeper?.post === cell) { leading.value = true; selected.value = null; siegeMessage.value = null; play('pick'); buzz(5); return; }
  if (here) {
    // A brush holding a defender grows a bramble straight into it.
    if (here.kind === 'bramble' && with_ !== 'bramble' && open(s, with_)) { if (doSiege({ type: 'grow', id: here.id, into: with_ }, cell)) spring(here.id, cell, true); return; }
    selected.value = selected.value === here.id ? null : here.id;
    siegeMessage.value = null;
    play('pick');
    return;
  }
  if (selected.value !== null) { selected.value = null; return; }
  plantOne(cell);
}

const open = (s: SiegeState, kind: DefenderId) => kind === 'bramble' || kind === 'hive' || DEFENDERS[kind].elements.every((e) => s.elements.includes(e));
function spring(id: number, cell: number, gold: boolean) { popped.push({ id, cell, gold }); play(gold ? 'grow' : 'place'); buzz(gold ? 12 : 5); }

/** Plants what the brush holds on a tile, as one step to undo. */
export function plantOne(cell: number) {
  const s = siege.value;
  if (!s) return;
  const into = brush.value;
  if (!open(s, into)) { saySiege(`Unlock ${BRANCHES[DEFENDERS[into].elements[0]!].name.toLowerCase()} first.`, true); return; }
  if (doSiege({ type: 'plant', cell, ...(into === 'bramble' ? {} : { into }) }, cell)) { spring(s.nextId, cell, into !== 'bramble'); sayWalledIn(s); }
}
/** Says so when what was just planted leaves pests no way out but a rabbit hole. */
function sayWalledIn(before: SiegeState) {
  if (walledIn(siege.value!) && !walledIn(before)) saySiege('Pests can\'t walk to the exit now, so they\'ll go through a rabbit hole.', false, 4200);
}
/** What planting with the brush costs in all. */
export const brushCost = (s: SiegeState, kind: DefenderId) => costOf('bramble') + (kind === 'bramble' ? 0 : costOf(kind, 0, s));

/**
 * A stroke of planting begins with a drag from an empty tile (putting down anything held). Returns
 * false when the drag began on something planted, or between waves isn't now.
 */
export function beginStroke(cell: number): boolean {
  const s = siege.value;
  if (!s || s.phase !== 'build' || playing.value || s.placed.some((p) => p.cell === cell) || s.keeper?.post === cell) return false;
  selected.value = null; leading.value = false; moving.value = null;
  stroke = { seen: new Set([cell]), before: s };
  strokeAt(cell);
  return true;
}
/** Dragging on: plants brambles on the empty squares the stroke passes. */
export function dragField(cell: number) {
  if (!stroke || stroke.seen.has(cell)) return;
  stroke.seen.add(cell);
  strokeAt(cell);
}
function strokeAt(cell: number) {
  const s = siege.value;
  if (!s || s.placed.some((p) => p.cell === cell)) return;
  if (doSiege({ type: 'plant', cell }, cell, false)) { spring(s.nextId, cell, false); sayWalledIn(s); }
}
/** Ends a stroke: everything it planted is one undo step. */
export function releaseField() {
  if (!stroke) return;
  const { before } = stroke;
  stroke = null;
  if (siege.value !== before) history.value = [...history.value.slice(-99), before];
}

/** Says where the keeper stands between waves. */
export function leadTo(cell: number) {
  if (doSiege({ type: 'post', cell }, cell)) { play('place'); buzz(8); }
}
/** Chooses the season's keeper. */
export function chooseKeeper(kind: KeeperId) {
  if (doSiege({ type: 'keeper', kind }, -1, false)) { play('gift'); buzz([10, 30, 10]); history.value = []; }
}
/** Chooses who defends the garden. */
export function chooseFolk(folk: FolkId) {
  if (doSiege({ type: 'folk', folk }, -1, false)) { play('gift'); buzz([10, 30, 10]); history.value = []; }
}
/** Puts a graft on its branch. */
export function putOnGraft(id: string) {
  const g = graftById(id);
  if (g && doSiege({ type: 'graft', graft: id })) { play('buy'); buzz([10, 30, 10]); saySiege(`${BRANCHES[g.branch].name}: ${g.name}. ${g.text}`); }
}
/** Learns one of the two skills on offer. */
export function learnSkill(skill: string) {
  const k = siege.value?.keeper;
  if (k && doSiege({ type: 'learn', skill }, -1, false)) { play('gift'); buzz([10, 30, 10]); history.value = []; saySiege(`${KEEPERS[k.kind].name} learned ${knackOf(k.kind, skill)!.name}.`); }
}

const held = () => siege.value?.placed.find((p) => p.id === selected.value) ?? null;
export function growSelected(into: DefenderId) {
  const p = held();
  if (p && doSiege({ type: 'grow', id: p.id, into })) spring(p.id, p.cell, true);
}
export function upgradeSelected() {
  const p = held();
  if (p && doSiege({ type: 'upgrade', id: p.id })) spring(p.id, p.cell, true);
}
export function sellSelected() {
  const p = held();
  if (p && doSiege({ type: 'sell', id: p.id })) { selected.value = null; play('coin'); }
}
export function aimSelected(aim: Aim) {
  const p = held();
  if (p && doSiege({ type: 'aim', id: p.id, aim })) play('pick');
}
export function improveShed(item: ShedId) {
  if (doSiege({ type: 'improve', item })) { play('buy'); buzz([10, 30, 10]); saySiege(`${SHED[item].name}: ${SHED[item].ranks[siege.value!.shed[item]]!}.`); }
}
export function unlockElement(e: Element) {
  if (!doSiege({ type: 'unlock', element: e })) return;
  play('gift'); buzz([10, 30, 10]);
  const kind = BRANCHES[e].defender;
  if (siege.value!.placed.some((p) => p.kind === 'bramble')) saySiege(`${BRANCHES[e].name} unlocked. Tap a bramble next to the path to add a ${DEFENDERS[kind].name.toLowerCase()}.`, false, 4200);
  brush.value = 'bramble';
}
export function pickGift(gift: GiftId) {
  if (doSiege({ type: 'gift', gift }, -1, false)) { play('gift'); buzz([10, 30, 10]); history.value = []; saySiege(`You got ${GIFTS[gift].name}.`); }
}
export function swapGifts() { if (doSiege({ type: 'swap' }, -1, false)) { play('pick'); history.value = []; } }

/** Pests in the next wave the player hasn't met. */
export const newPests = computed(() => {
  const s = siege.value;
  if (!s || s.phase !== 'build') return [];
  return waveOf(s, s.wave).map((g) => g.kind).filter((k, i, all) => !siegeBook.value.met.includes(k) && all.indexOf(k) === i);
});

const describe = (s: SiegeState, wave: number) => {
  const boss = wave % 10 === 0;
  return { title: boss ? 'Boss wave' : `Wave ${wave}`, tone: boss ? 'boss' as const : 'wave' as const };
};

/** Lets the next wave come: it plays out on the field, stepped by `advance`. */
export function beginWave() {
  const s = siege.value;
  if (!s || s.phase !== 'build' || playing.value) return;
  if (s.offer) { saySiege('Choose a gift first.', true); return; }
  batch(() => {
    selected.value = null; leading.value = false; moving.value = null; sent.value = null; lastWaves.value = []; paused.value = false; siegeMessage.value = null; history.value = []; ghost.value = null; arming.value = null; previewing.value = null; carry = 0;
    playing.value = { sim: startWave(s), before: s, id: ++messageId, events: [], prev: new Map(), ahead: 0 };
    siegeBook.value = meet(siegeBook.value, waveOf(s, s.wave).map((g) => g.kind));
    if (!coachSeen.value.includes('siege-steps')) dismissTip('siege-steps');
  });
  const d = describe(s, s.wave);
  if (s.keeper && s.wave - (s.records[0]?.wave ?? s.wave) < 2) saySiege(`Tap the garden to move ${KEEPERS[s.keeper.kind].name} there.`, false, 5200);
  announce(d.title, s.wave > SEASON_WAVES ? 'Endless' : s.wave === SEASON_WAVES ? 'Final wave' : isNight(s, s.wave) ? 'Night wave' : '', d.tone);
  refreshLive();
  play(d.tone === 'boss' ? 'boss' : 'horn');
}

/** Tells the screen how the wave stands, if anything it shows has changed. */
function refreshLive() {
  const p = playing.value;
  if (!p) { live.value = null; return; }
  const w = p.sim, step = (x: number) => Math.round(x * 40) / 40;
  const next: Live = {
    wave: w.waves[w.waves.length - 1]!.wave, seedlings: Math.max(0, p.before.seedlings - w.eaten), coins: p.before.coins + w.earned, stopped: w.stopped, about: w.mobs.length,
    coming: w.queue.length - w.next, eaten: Math.min(p.before.seedlings, w.eaten), call: canCall(w) ? callCoins(w) : null,
    charge: { acorns: step(powerCharge(w, 'acorns')), rain: step(powerCharge(w, 'rain')) }, ready: { acorns: powerReady(w, 'acorns'), rain: powerReady(w, 'rain') },
    hero: w.hero ? { level: w.hero.level, spirit: step(Math.max(0, w.hero.spirit) / w.hero.t.spirit), back: isUp(w) ? 0 : Math.ceil((w.hero.back - w.tick) * SIEGE.tick), charge: step(callCharge(w)), ready: callReady(w) } : null,
  };
  if (JSON.stringify(next) !== JSON.stringify(live.value)) live.value = next;
}

/** Moves the wave on by `ms` of real time, at the chosen speed. Returns false once it's over. */
let carry = 0;
export function advance(ms: number): boolean {
  const p = playing.value;
  if (!p) return false;
  if (paused.value) return true;
  carry += (ms / 1000) * speed.value / SIEGE.tick;
  let steps = Math.floor(carry);
  carry -= steps;
  // A long gap between frames (the phone slept) doesn't fast-forward more than a few seconds of the wave.
  steps = Math.min(steps, Math.round(2 / SIEGE.tick));
  for (let i = 0; i < steps && !p.sim.done; i++) {
    p.prev = new Map(p.sim.mobs.map((m) => [m.id, m.d]));
    stepWave(p.sim);
    p.events.push(...p.sim.events);
  }
  p.ahead = carry;
  if (steps) { sounds(p.events.slice(-40)); refreshLive(); }
  // Once the last seedling is gone there's nothing left to defend.
  if (p.sim.done || p.sim.eaten >= p.before.seedlings) { runWave(p.sim); endWave(); return false; }
  return true;
}

function sounds(events: readonly SiegeEvent[]) {
  for (const e of events) {
    if (e.t === 'eaten') { play('eaten'); buzz([40, 40]); }
    else if (e.t === 'stopped') play(e.coins >= 10 ? 'boom' : 'pop');
    else if (e.t === 'sting') play('sting');
    else if (e.t === 'duck') play('quack');
    else if (e.t === 'level') { play('gift'); buzz([10, 30, 10]); }
    else if (e.t === 'tired') { play('refuse'); buzz([30, 30]); }
    else if (e.t === 'back') play('pick');
    else if (e.t === 'found') play('coin');
  }
}

/** Uses the armed power on a spot in the garden. */
export function castAt(at: Pt) {
  const p = playing.value, power = arming.value;
  if (!p || !power) return;
  p.sim.events = [];
  // A hundredth of a tile is close enough, and keeps logs short.
  if (moveNow(p.sim, { do: 'cast', power, at: { x: Math.round(at.x * 100) / 100, y: Math.round(at.y * 100) / 100 } })) { p.events.push(...p.sim.events); play(power === 'rain' ? 'rain' : 'acorns'); buzz([15, 25, 15]); }
  batch(() => { arming.value = null; aimedAt.value = null; siegeMessage.value = null; });
  refreshLive();
}
/** Sends the keeper to a spot while a wave plays. */
export function sendKeeper(at: Pt) {
  const p = playing.value;
  if (!p?.sim.hero) return;
  if (!moveNow(p.sim, { do: 'go', at })) { saySiege(`${KEEPERS[p.sim.hero.kind].name} can't stand there.`, true); return; }
  sent.value = { at: p.sim.hero.post, t: performance.now() };
  play('pick'); buzz(5);
}
const CALL_SOUND = { badger: 'boom', fox: 'sting', robin: 'gift', tortoise: 'grow' } as const;
/** Uses the keeper's own call. */
export function callKeeper() {
  const p = playing.value;
  if (!p?.sim.hero) return;
  p.sim.events = [];
  if (!moveNow(p.sim, { do: 'keeper' })) return;
  p.events.push(...p.sim.events);
  play(CALL_SOUND[p.sim.hero.kind]); buzz([15, 25, 15]);
  refreshLive();
}
export function arm(power: PowerId) {
  const p = playing.value;
  if (!p || !powerReady(p.sim, power)) return;
  arming.value = arming.value === power ? null : power;
  aimedAt.value = null;
  if (arming.value) saySiege(`Tap where to use it. ${POWERS[power].text}`, false, 3600);
}

/** Calls the next wave in while this one is still in the garden. */
export function callNext() {
  const p = playing.value;
  if (!p) return;
  p.sim.events = [];
  if (!moveNow(p.sim, { do: 'call' })) return;
  p.events.push(...p.sim.events);
  const wave = p.sim.waves[p.sim.waves.length - 1]!.wave, d = describe(p.before, wave);
  siegeBook.value = meet(siegeBook.value, waveOf(p.before, wave).map((g) => g.kind));
  announce(d.title, 'Started early', d.tone);
  play('horn'); buzz(12);
  refreshLive();
}

/** Plays the rest of the wave at once. */
export function finishNow() {
  const p = playing.value;
  if (!p) return;
  const at = p.sim.tick;
  runWave(p.sim);
  endWave(at);
}

function endWave(skipped?: number) {
  const p = playing.value;
  if (!p) return;
  const { state, records } = finishWave(p.before, p.sim);
  const eaten = records.reduce((n, r) => n + r.eaten, 0);
  batch(() => {
    siege.value = state;
    playing.value = null; live.value = null; arming.value = null; aimedAt.value = null; banner.value = null; siegeMessage.value = null;
    lastWaves.value = records;
    carry = 0;
    if (state.phase !== 'build' || state.endless) siegeBook.value = recordSeason(siegeBook.value, state);
  });
  book.move(p.before, { type: 'wave', moves: p.sim.moves, speed: speed.value, ...(skipped === undefined ? {} : { skipped }), then: [state.wave, state.seedlings, state.coins] }, state);
  if (state.phase === 'lost') play('lose');
  else if (state.phase === 'won') { play('win'); buzz([20, 40, 20, 40, 60]); }
  else {
    if (!eaten) announce('Wave cleared', 'No seedlings lost', 'held', 1300);
    play(eaten ? 'refuse' : 'seal');
  }
}

/** Plays on after a season won. */
export function playOn() {
  if (doSiege({ type: 'playon' }, -1, false)) { play('horn'); lastWaves.value = []; }
}

/** Where the season stands, for the title. */
export const siegeNote = computed(() => {
  const s = siege.value;
  if (s && s.phase === 'build') return `${mapById(s.map).name}: wave ${s.wave} of ${SEASON_WAVES}, ${s.seedlings} seedlings, ${s.coins} coins.`;
  return siegeBest.value ? `Best score: ${siegeBest.value}.` : '';
});

// Automated tests drive the season through these hooks.
if (typeof location === 'object' && new URLSearchParams(location.search).has('test')) {
  (window as unknown as { __siege: unknown }).__siege = {
    state: () => siege.value,
    act: (a: SiegeAction) => doSiege(a),
    press: tapField,
    start: startSiege,
    daily: startDailySiege,
    book: () => siegeBook.value,
    forget: () => { siegeBook.value = emptyBook(); },
    wave: beginWave,
    finish: finishNow,
    playing: () => playing.value !== null,
    /** Records a season finished through `act`, as the app does when a wave ends. */
    record: () => { siegeBook.value = recordSeason(siegeBook.value, siege.value!); },
    moves: (): WaveMove[] => playing.value?.sim.moves ?? [],
    maps: () => MAPS.map((m) => m.id),
    /** Changes a season's numbers, to try things it wouldn't reach yet. */
    coins: (n: number) => { siege.value = { ...siege.value!, coins: n }; },
    set: (x: Partial<SiegeState>) => { siege.value = { ...siege.value!, ...x }; },
  };
}

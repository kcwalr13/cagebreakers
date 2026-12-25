/**
 * The first rounds teach by playing: one short tip at the moment it matters. Each tip shows
 * once; the player can turn tips off or bring them back.
 */
import { computed, effect, signal } from '@preact/signals';
import { RUN, TOOLS, ZEN } from '../content/balance';
import { type RunState, inkBlocker, onPage, runPage, viewNow } from '../core/run';
import { run } from './run/state';
import { readJson, writeJson } from './storage';

interface Tip { id: string; text: string; when: (s: RunState) => boolean }

const page = (s: RunState) => runPage(s);
const TIPS: Tip[] = [
  { id: 'latin', when: (s) => s.round === 1 && !onPage(s).length, text: 'Drag a number into the garden, or tap it and then tap a square. Bright squares can take it. Shaded ones can\'t.' },
  { id: 'zen', when: (s) => !!s.setup.zen, text: `A Zen garden is just the puzzle: no requests and no water, and you get every number at once. At the end, each plot in bloom pays ${ZEN.bloomGold} coins. If they all bloom, you get ${ZEN.perfectGold} more.` },
  { id: 'fences', when: (s) => !!page(s).fences?.length, text: 'Fences: a < or > between two squares shows which number is bigger, as in 5 > 3.' },
  { id: 'hidden', when: (s) => !!page(s).hidden, text: 'Lost labels: plots show their target but not the math. You can add, subtract, multiply or divide to reach it. Subtracting and dividing only work in two-square plots.' },
  { id: 'diagonal', when: (s) => !!page(s).diagonal, text: 'Crossed paths: the two dotted diagonals work like rows. A number can\'t repeat on either one.' },
  { id: 'shade', when: (s) => !!page(s).shade?.length, text: 'Shade: hatched squares only take even numbers.' },
  { id: 'runners', when: (s) => !!page(s).runners?.length, text: 'Runners: a strawberry between two squares means their numbers are one apart, like 3 and 4.' },
  { id: 'poles', when: (s) => !!page(s).poles?.length, text: 'Bean poles: numbers get bigger along each green pole, from the round end to the leafy end.' },
  { id: 'elbow', when: (s) => !!page(s).elbow, text: 'Elbow room: a number can\'t touch the same number, not even at a corner.' },
  { id: 'tidy', when: (s) => !!page(s).tidy, text: 'Tidy plots: a number can\'t repeat inside a plot.' },
  { id: 'commissions', when: (s) => !s.setup.zen && s.round === 1 && onPage(s).length > 0, text: 'These are this week\'s three requests. Miss the required one and you lose a drop of water. The other two are optional and pay coins. It\'s always possible to meet all three. Tap one to see which squares it means.' },
  { id: 'seal', when: (s) => !s.setup.zen && viewNow(s).sealed.size > 0, text: 'In bloom! When a plot is full and its numbers make the target, it blooms. It pays 1 coin each week it\'s in bloom.' },
  { id: 'ink', when: (s) => !s.setup.zen && s.round === 1 && inkBlocker(s) === null, text: `When you\'re done, tap Water it to end the week. You can keep one number for later, but planting all of them pays ${RUN.fullHandGold} bonus ${RUN.fullHandGold === 1 ? 'coin' : 'coins'}.` },
  { id: 'move', when: (s) => s.round === 2, text: 'You can move any number you\'ve planted. Double-tap one to pick it up, or tap Pick up all to start over. Requests never need you to move a number that\'s already in its correct square.' },
  { id: 'tools', when: (s) => s.round >= 3 && s.gold >= TOOLS.lens, text: 'You have enough coins for a Hint, which shows the correct number for one empty square. You can buy more tools in the Potting Shed.' },
  { id: 'final', when: (s) => !s.setup.zen && s.round === s.setup.rounds, text: 'Harvest week, the last one. You get all the numbers that are left. Fill the whole garden to finish.' },
];

const KEY = 'cagebreakers.coach';
const saved = readJson<{ seen?: string[]; off?: boolean }>(KEY);
export const coachSeen = signal<string[]>(saved?.seen ?? []);
// Automated tests play without tips unless they ask for them.
const params = new URLSearchParams(typeof location === 'object' ? location.search : '');
export const coachOff = signal<boolean>(saved?.off ?? (params.has('test') && !params.has('coach')));
effect(() => writeJson(KEY, { seen: coachSeen.value, off: coachOff.value }));

/** The tip to show now, if any. */
export const tip = computed<Tip | null>(() => {
  const s = run.value;
  if (!s || s.phase !== 'arrange' || coachOff.value) return null;
  return TIPS.find((t) => !coachSeen.value.includes(t.id) && t.when(s)) ?? null;
});

/** Tips for the map, the Potting Shed and the Herbarium, shown once each on first visit. */
export const SCREEN_TIPS = {
  map: 'Finish a garden, then spend seeds to open the paths around it. Earning stars opens new regions. A few gardens are hidden, and each has a clue.',
  home: 'Every garden you finish gives you a seed packet. Tap a packet, then a bed, to plant it. Plants grow as you play. Tap an empty square to build there.',
  journal: 'Complete goals to earn seeds, then claim them here.',
  shop: 'Spend seeds on permanent things: tools, upgrades and new looks. You choose which tools to bring when you start a garden.',
  library: 'Every garden you finish is saved here with its score and stars.',
} as const;

/** The screen tip to show, if it hasn't been seen and tips are on. */
export const screenTip = (id: keyof typeof SCREEN_TIPS): string | null =>
  coachOff.value || coachSeen.value.includes(id) ? null : SCREEN_TIPS[id];

export function dismissTip(id: string) { if (!coachSeen.value.includes(id)) coachSeen.value = [...coachSeen.value, id]; }
export function resetTips() { coachSeen.value = []; coachOff.value = false; }

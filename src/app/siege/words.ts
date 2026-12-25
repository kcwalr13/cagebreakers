/** How Garden Siege's screens put a defender into words: what it is, and what its strikes do. */
import { DEFENDERS, type DefenderId } from '../../content/siege';
import { BRANCHES, FOLK, type Folk, type Mods, graftById } from '../../content/siege-folk';
import { type Effect, effectsOf } from '../../content/siege-text';
import type { Stats, Strike } from '../../core/siege/stats';
import type { IconName } from '../icons';

export const round1 = (n: number) => Math.round(n * 10) / 10;
/** Where a long name may break on a narrow button. */
export const soft = (name: string) => name.replace('flower', '\u00ADflower').replace('growth', '\u00ADgrowth').replace('gale', '\u00ADgale').replace('pecker', '\u00ADpecker');

/** The folk a defender belongs to; brambles and beehives belong to everyone. */
export const folkOfKind = (k: DefenderId): Folk | null => { const e = DEFENDERS[k].elements[0]; return e ? FOLK[BRANCHES[e].folk] : null; };
const named = (k: DefenderId) => DEFENDERS[k].elements.map((e) => BRANCHES[e].name);

/** What a defender is made of and how far up the tree it is. */
export function tierName(k: DefenderId): string {
  const d = DEFENDERS[k], folk = folkOfKind(k);
  if (!folk) return d.tier === 0 ? 'Every defender starts as one' : 'Any team';
  if (d.tier === 4) return `Legend, needs all ${folk.branches.length} ${folk.words}`;
  return `${named(k).join(' + ')}, tier ${d.tier}`;
}

/** Coins a defender earns after every wave, if it does. */
const honeyEffect = (k: DefenderId, level: number): Effect[] => { const n = DEFENDERS[k].levels[level]?.honey; return n && k !== 'hive' ? [{ tag: `+${n} coins a wave`, text: `Earns ${n} coins after every wave` }] : []; };
/** Everything a defender's attacks do besides their damage, range and speed, the most important first. */
export const effectsFor = (k: DefenderId, level: number, st: Strike): Effect[] => [...effectsOf(st), ...honeyEffect(k, level)];
/** The folk's own rule as it bears on a defender now, for the dock. */
export const RULES_NOW = ['Companions', 'Kin', 'Night', 'Long dusk', 'Deep roots', 'Thermals'];
export const ruleNow = (st: Stats) => st.bonuses.filter((b) => RULES_NOW.includes(b.label) && b.value.includes('%'));

const FX: [keyof Mods, IconName][] = [
  ['nth', 'fxNth'], ['hoard', 'fxStore'], ['frenzy', 'fxFrenzy'], ['contagion', 'fxSpread'], ['keen', 'fxEat'], ['ages', 'fxRoots'], ['night', 'fxMoon'], ['wary', 'fxCat'], ['ends', 'fxEnds'], ['crowd', 'fxCrowd'],
  ['big', 'fxBig'], ['low', 'fxLow'], ['pins', 'fxPins'], ['fresh', 'fxEnds'], ['ramps', 'fxRamp'], ['coinEvery', 'fxCoin'], ['rouses', 'fxThorn'], ['heartens', 'fxSun'], ['stretches', 'fxLight'], ['carries', 'fxSong'], ['mark', 'fxMark'], ['venom', 'fxPoison'],
  ['stun', 'fxStun'], ['leaps', 'fxLeap'], ['push', 'fxPush'], ['slow', 'fxSlow'], ['splash', 'fxBurst'], ['targets', 'fxMore'], ['reach', 'fxReach'], ['pierce', 'fxPierce'], ['pace', 'fxPace'], ['harm', 'fxHarm'],
];
/** A graft's icon, from the most telling thing it changes. */
export function graftIcon(id: string): IconName {
  const g = graftById(id);
  if (id === 'longdusk') return 'fxMoon';
  return (g && FX.find(([k]) => g.mods[k] !== undefined)?.[1]) ?? 'fxHarm';
}

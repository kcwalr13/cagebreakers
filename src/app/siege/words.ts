/** How Garden Siege's screens put a defender into words: what it is, and what its strikes do. */
import { DEFENDERS, type DefenderId } from '../../content/siege';
import { BRANCHES, FOLK, type Folk, type Mods, graftById } from '../../content/siege-folk';
import type { Stats, Strike } from '../../core/siege/stats';
import type { IconName } from '../icons';

export const round1 = (n: number) => Math.round(n * 10) / 10;
/** Where a long name may break on a narrow button. */
export const soft = (name: string) => name.replace('flower', '\u00ADflower').replace('growth', '\u00ADgrowth').replace('gale', '\u00ADgale').replace('pecker', '\u00ADpecker');
const pct = (n: number) => `${Math.round(n * 100)}%`;

/** The folk a defender belongs to; brambles and beehives belong to everyone. */
export const folkOfKind = (k: DefenderId): Folk | null => { const e = DEFENDERS[k].elements[0]; return e ? FOLK[BRANCHES[e].folk] : null; };
const named = (k: DefenderId) => DEFENDERS[k].elements.map((e) => BRANCHES[e].name.toLowerCase());

/** What a defender is, in a few words: its branch, its kind of hybrid, or its place at the top of the tree. */
export function tierName(k: DefenderId): string {
  const d = DEFENDERS[k], folk = folkOfKind(k);
  if (d.tier === 0) return 'What everything grows from';
  if (!folk) return 'Grown from a bramble';
  if (d.tier === 4) return `The legend of ${folk.name.replace('The', 'the')}`;
  if (d.tier === 1) return BRANCHES[d.elements[0]!].name;
  if (d.elements.length === 1) return d.tier === 3 ? `Great defender of ${named(k)[0]}` : folk.id === 'wild' ? `Elder of ${named(k)[0]}` : `Grown from a ${DEFENDERS[BRANCHES[d.elements[0]!].defender].name.toLowerCase()}`;
  return d.tier === 3 ? `Great defender of ${named(k).join(', ').replace(/, (\w+)$/, ' and $1')}` : `Hybrid of ${named(k).join(' and ')}`;
}

/** Everything a strike does besides its harm, reach and pace, the most telling first. */
export function tagsOf(st: Strike): string[] {
  const t: string[] = [];
  if (st.patch) t.push(`its pool takes ${round1(st.patch.harm)} a second`);
  if (st.line) t.push('all in a line');
  if (st.targets === 99) t.push('all in reach'); else if (st.targets > 1) t.push(`${st.targets} at once`);
  if (st.splash) t.push('splash');
  if (st.leaps) t.push(`leaps to ${st.leaps} more`);
  if (st.air === 'double') t.push('flyers ×2'); else if (st.air === 'yes') t.push('flyers too');
  if (st.pierce) t.push('through armour');
  if (st.heartens) t.push(`others +${pct(st.heartens.by)} harm`);
  if (st.hastens) t.push(`others +${pct(st.hastens.by)} pace`);
  if (st.stretches) t.push(`others +${round1(st.stretches.by)} reach`);
  if (st.rouses) t.push(`brambles +${st.rouses.harm}`);
  if (st.stun) t.push(`stuns ${round1(st.stun)} s`);
  if (st.slow < 1) t.push('slows');
  if (st.push) t.push('pushes back');
  if (st.mark) t.push(`marks +${pct(st.mark)}`);
  if (st.venom) t.push(`poison ${round1(st.venom * 100)}% a second`);
  if (st.fresh > 1) t.push(`unhurt pests ×${round1(st.fresh)}`);
  if (st.big > 1) t.push(`giants ×${round1(st.big)}`);
  if (st.low > 1) t.push(`half-beaten ×${round1(st.low)}`);
  if (st.pins > 1) t.push(`slowed pests ×${round1(st.pins)}`);
  if (st.nth) t.push(`every ${st.nth === 2 ? '2nd' : st.nth === 3 ? '3rd' : `${st.nth}th`} strike ×${round1(st.nthTimes)}`);
  if (st.ramp) t.push('harder each time');
  if (st.crowd) t.push('harder on crowds');
  if (st.ends) t.push(`finishes under ${pct(st.ends)}`);
  if (st.keen) t.push('grows as it feeds');
  if (st.hoard) t.push('harder with savings');
  if (st.frenzy) t.push('frenzies');
  if (st.contagion) t.push('spreads poison');
  if (st.coinEvery) t.push(`a coin every ${st.coinEvery}`);
  if (st.wary) t.push('never stung');
  return t;
}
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

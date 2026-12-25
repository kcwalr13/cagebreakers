/**
 * Garden Siege in words. Every ability is written here, once, from its numbers: a defender's strike, a
 * branch upgrade and the season's gifts all read the same way, and the text can't drift from what happens.
 *
 * The rules: stats are damage, range, attack speed and health. A bonus that always applies is "+20% damage";
 * one that depends on the target is "2× damage to ...". Defenders hit "Ground" or "Ground & air". Durations
 * are "1.5s", distances are in tiles.
 */
import type { Strike } from '../core/siege/stats';
import type { Mods } from './siege-folk';

const trim = (n: number, places = 1) => String(Math.round(n * 10 ** places) / 10 ** places);
/** One decimal while it matters, none once it doesn't. */
export const num = (n: number) => trim(n, n >= 20 ? 0 : 1);
export const pct = (n: number, places = 0) => `${trim(n * 100, places)}%`;
export const secs = (n: number) => `${trim(n, 2)}s`;
export const tiles = (n: number) => `${trim(n, 2)} ${n === 1 ? 'tile' : 'tiles'}`;
/** Attacks a second, from the seconds between them. */
export const rate = (every: number) => { const r = 1 / every; return trim(r, r < 1 ? 2 : 1); };
const nthWord = (n: number) => (n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

/** What a defender can hit. Always the first thing said about it. */
export const targetsWord = (air: 'no' | 'yes' | 'double' | boolean) => (air && air !== 'no' ? 'Ground & air' : 'Ground');

/** One thing a strike does besides its damage, range and speed: a short label, and a full sentence. */
export interface Effect { tag: string; text: string }

/** Everything a strike does besides its damage, range and speed, the most important first. */
export function effectsOf(st: Partial<Strike>): Effect[] {
  const out: Effect[] = [];
  const add = (tag: string, text: string) => out.push({ tag, text });
  if (st.patch) add(`Puddle: ${num(st.patch.harm)} damage/s`, `Leaves a puddle that lasts ${secs(st.patch.seconds)}. Ground pests in it take ${num(st.patch.harm)} damage per second and move ${pct(1 - st.patch.slow)} slower`);
  if (st.line) add('Hits all in a line', 'Hits every pest in a straight line');
  if (st.targets === 99) add('Hits all in range', 'Hits every pest in range at once');
  else if ((st.targets ?? 1) > 1) add(`Hits ${st.targets} targets`, `Hits up to ${st.targets} pests at once`);
  if (st.splash) add('Splash', `Splash: also hits pests within ${tiles(st.splash)} of its target`);
  if (st.leaps) add(`Chains to ${st.leaps} more`, `Each attack chains to ${st.leaps} more ${st.leaps === 1 ? 'pest' : 'pests'}`);
  if (st.air === 'double') add('2× to air', '2× damage to flying pests');
  if (st.pierce) add('Ignores armor', 'Ignores armor');
  if (st.heartens) add(`Nearby: +${pct(st.heartens.by)} damage`, `Defenders within ${tiles(st.heartens.range)} get +${pct(st.heartens.by)} damage`);
  if (st.hastens) add(`Nearby: +${pct(st.hastens.by)} speed`, `Defenders within ${tiles(st.hastens.range)} get +${pct(st.hastens.by)} attack speed`);
  if (st.stretches) add(`Nearby: +${trim(st.stretches.by, 2)} range`, `Defenders within ${tiles(st.stretches.range)} get +${trim(st.stretches.by, 2)} range`);
  if (st.rouses) add(`Brambles: +${st.rouses.harm} damage`, `Brambles within ${tiles(st.rouses.range)} get +${st.rouses.harm} damage and ignore armor`);
  if (st.stun) add(`Stuns ${secs(st.stun)}`, `Stuns targets for ${secs(st.stun)}`);
  if (st.slow !== undefined && st.slow < 1) add(`Slows ${pct(1 - st.slow)}`, `Slows targets by ${pct(1 - st.slow)} for ${secs(st.slowFor ?? 1)}`);
  if (st.push) add('Knockback', `Knocks targets back ${tiles(st.push)}`);
  if (st.mark) add(`Weakens ${pct(st.mark)}`, `Weakens targets: they take ${pct(st.mark)} more damage from all sources for ${secs(st.markFor ?? 1)}`);
  if (st.venom) add(`Poison ${pct(st.venom, 1)}/s`, `Poisons targets: ${pct(st.venom, 1)} of max health per second for ${secs(st.venomFor ?? 1)}`);
  if ((st.fresh ?? 1) > 1) add(`${num(st.fresh!)}× to full health`, `${num(st.fresh!)}× damage to pests at full health`);
  if ((st.big ?? 1) > 1) add(`${num(st.big!)}× to bosses`, `${num(st.big!)}× damage to giants and bosses`);
  if ((st.low ?? 1) > 1) add(`${num(st.low!)}× to hurt pests`, `${num(st.low!)}× damage to pests at half health or less`);
  if ((st.pins ?? 1) > 1) add(`${num(st.pins!)}× to slowed`, `${num(st.pins!)}× damage to slowed, stunned or blocked pests`);
  if (st.nth) add(`Every ${nthWord(st.nth)} hit ${num(st.nthTimes ?? 1)}×`, `Every ${nthWord(st.nth)} attack deals ${num(st.nthTimes ?? 1)}× damage`);
  if (st.ramp) add(`Ramps up to +${pct(st.rampMost ?? 0)}`, `+${pct(st.ramp)} damage for each hit in a row on the same pest, up to +${pct(st.rampMost ?? 0)}`);
  if (st.crowd) add(`+${pct(st.crowd)} per pest`, `+${pct(st.crowd)} damage for each other pest in range, up to 10`);
  if (st.ends) add(`Finishes below ${pct(st.ends)}`, `Instantly defeats targets left below ${pct(st.ends)} health, except bosses`);
  if (st.keen) add('Grows with defeats', `+${pct(st.keen.each, 1)} damage for each pest it has defeated, up to +${pct(st.keen.most)}`);
  if (st.hoard) add('Grows with coins', `+${pct(st.hoard.each)} damage for every 10 coins you have when a wave starts, up to +${pct(st.hoard.most)}`);
  if (st.frenzy) add('Frenzy', 'Attacks again right away after defeating a pest');
  if (st.contagion) add('Poison spreads', 'When a poisoned pest is defeated, the poison spreads to pests near it');
  if (st.coinEvery) add('Earns coins', `Earns 1 coin for every ${st.coinEvery} pests it defeats`);
  if (st.wary) add('Sting-proof', 'Wasps can\'t put it to sleep');
  return out;
}

const sentences = (parts: string[]) => parts.map((p) => `${p}.`).join(' ');

/**
 * What a branch upgrade does to every defender on its branch. `adds` names what the branch already does,
 * so that more of the same reads as more: "+0.35 splash radius", not a second splash.
 */
export function modsText(m: Mods, adds: { splash?: boolean; push?: boolean; venom?: boolean; mark?: boolean } = {}): string {
  const parts: string[] = [];
  if (m.harm) parts.push(`+${pct(m.harm - 1)} damage`);
  if (m.pace) parts.push(`+${pct(m.pace - 1)} attack speed`);
  if (m.reach) parts.push(`+${trim(m.reach, 2)} range`);
  if (m.carries) parts.push(`+${trim(m.carries, 2)} song range`);
  if (m.targets) parts.push(`Hits ${m.targets} more ${m.targets === 1 ? 'target' : 'targets'}`);
  if (m.splash && adds.splash) parts.push(`+${trim(m.splash, 2)} splash radius`);
  if (m.push && adds.push) parts.push(`Knocks targets back ${tiles(m.push)} farther`);
  if (m.venom && adds.venom) parts.push(`Poison deals another ${pct(m.venom.share, 1)} of max health per second`);
  if (m.mark && adds.mark) parts.push(`Weakens targets by another ${pct(m.mark.more)}`);
  if (m.night) parts.push(`The night bonus is +${pct(0.6 + m.night)} damage instead of +60%`);
  if (m.ages) parts.push('Deep roots gives twice as much: +10% damage per wave, up to +120%');
  const st: Partial<Strike> = {
    ...(m.slow ? { slow: m.slow, slowFor: m.slowFor ?? 1 } : {}), ...(m.stun ? { stun: m.stun } : {}), ...(m.leaps ? { leaps: m.leaps } : {}), ...(m.pierce ? { pierce: true } : {}),
    ...(m.splash && !adds.splash ? { splash: m.splash } : {}), ...(m.push && !adds.push ? { push: m.push } : {}),
    ...(m.venom && !adds.venom ? { venom: m.venom.share, venomFor: m.venom.seconds } : {}), ...(m.mark && !adds.mark ? { mark: m.mark.more, markFor: m.mark.seconds } : {}),
    ...(m.ends ? { ends: m.ends } : {}), ...(m.fresh ? { fresh: m.fresh } : {}), ...(m.big ? { big: m.big } : {}), ...(m.pins ? { pins: m.pins } : {}), ...(m.low ? { low: m.low } : {}),
    ...(m.nth ? { nth: m.nth.n, nthTimes: m.nth.times } : {}), ...(m.ramps ? { ramp: m.ramps.each, rampMost: m.ramps.most } : {}), ...(m.crowd ? { crowd: m.crowd } : {}),
    ...(m.frenzy ? { frenzy: true } : {}), ...(m.coinEvery ? { coinEvery: m.coinEvery } : {}), ...(m.wary ? { wary: true } : {}), ...(m.contagion ? { contagion: true } : {}),
    ...(m.keen ? { keen: m.keen } : {}), ...(m.hoard ? { hoard: m.hoard } : {}), ...(m.heartens ? { heartens: m.heartens } : {}), ...(m.stretches ? { stretches: m.stretches } : {}),
    ...(m.hastens ? { hastens: m.hastens } : {}), ...(m.rouses ? { rouses: m.rouses } : {}),
  };
  return sentences([...parts, ...effectsOf(st).map((e) => e.text)]);
}

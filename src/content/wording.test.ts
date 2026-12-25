/**
 * How the game talks: plain words, and one way of saying each thing. These tests read every line a
 * player can see and fail on the old storybook phrasing, British spelling, or a second name for a stat.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseSync } from 'vite';
import { describe, expect, it } from 'vitest';
import { isNight, strikeOf } from '../core/siege/stats';
import { KEEPERS } from './keepers';
import { DEFENDERS, type DefenderId, GIFTS, PESTS, SHED, SIEGE, SKILLS } from './siege';
import { FOLK, GRAFTS, RULE } from './siege-folk';
import { MAPS } from './siege-maps';
import { effectsOf, targetsWord } from './siege-text';

const root = join(__dirname, '..');
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : []; });

type Node = { type: string; [k: string]: unknown };
/** The words a player reads in a source file: its strings and the text in its markup, leaving out types, paths and class names. */
function linesOf(path: string): string[] {
  const out: string[] = [];
  const say = (text: string, markup = false) => {
    const t = text.replace(/\s+/g, ' ').trim();
    // Prose: two words together, or one with a capital. Ids and class names are neither.
    if (markup ? /[a-z]{3}/i.test(t) : /[A-Za-z]{2,}[,.:]? [A-Za-z&]{2,}|^[A-Z][a-z]+\W*$/.test(t)) out.push(t);
  };
  const visit = (n: unknown): void => {
    if (Array.isArray(n)) { n.forEach(visit); return; }
    if (!n || typeof n !== 'object') return;
    const x = n as Node;
    if (/^(TS|Import)/.test(x.type ?? '') && !/^TS(As|NonNull|Satisfies)/.test(x.type)) return;
    if (x.type === 'JSXAttribute' && ['class', 'd', 'name', 'viewBox', 'transform', 'style'].includes((x.name as Node).name as string)) return;
    if (x.type === 'Literal' && typeof x.value === 'string') say(x.value);
    if (x.type === 'JSXText') say(x.value as string, true);
    if (x.type === 'TemplateLiteral') say((x.quasis as { value: { cooked: string } }[]).map((q) => q.value.cooked).join('#'));
    for (const [k, v] of Object.entries(x)) if (k !== 'type') visit(v);
  };
  visit(parseSync(path, readFileSync(path, 'utf8')).program);
  return out;
}

/** Each with what to say instead. */
const AVOID: [RegExp, string][] = [
  [/\bharms?\b|\bharmed\b/i, 'damage'], [/\breach(es)? (further|a tile|half)|\bin reach\b|\breach\b(?! (level|your|the|it))/i, 'range'], [/\bflyers?\b/i, 'flying pests, or air'],
  [/\bas (hard|often|much|fast) again\b|\bhalf as\b|\btimes as (hard|often)\b|\bas hard\b/i, 'a percentage or 2×'], [/\bstrikes? (harder|at once|once|again)\b|\bstruck\b/i, 'damage, or attacks'],
  [/\bfor nothing\b/i, 'for free'], [/\bfurther\b/i, 'farther'], [/\bat (its|their) best\b/i, 'at level 3'], [/\bspirit\b/i, 'health'], [/\bgrafts?\b/i, 'branch upgrade'], [/\bfolk\b/i, 'team'],
  [/armour|colour|neighbour|favour|vigour|centre\b|\bgrey\b|mould|practise|autumn/i, 'American spelling'], [/\bthrough armou?r\b/i, 'ignores armor'], [/\bresting\b.*\bcall\b|\brests \d/i, 'cooldown'],
  [/\bsend for\b/i, 'start'], [/\bdries up\b|\bdry up\b/i, 'you lose'], [/\bisn't now\b/i, 'plain words'],
];

if (process.env.WORDS) { for (const f of files(root)) { const t = [...new Set(linesOf(f))]; if (t.length) console.log(`\n## ${f.slice(root.length + 1)}\n${t.join('\n')}`); } }

describe('wording', () => {
  it('uses plain words, one for each thing, everywhere a player can read', () => {
    const bad: string[] = [];
    for (const f of files(root)) for (const t of linesOf(f)) for (const [re, say] of AVOID) if (re.test(t)) bad.push(`${f.slice(root.length + 1)}: "${t.slice(0, 140)}" (say ${say})`);
    expect(bad).toEqual([]);
  });

  it('says for every defender whether it hits the ground only or the air too', () => {
    for (const d of Object.values(DEFENDERS)) expect(targetsWord(d.air), d.name).toBe(d.air === 'no' ? 'Ground' : 'Ground & air');
    // A description never contradicts it: only those that hit air talk about flying pests.
    for (const d of Object.values(DEFENDERS)) if (d.air === 'no') expect(d.text, d.name).not.toMatch(/flying|\bair\b/i);
  });

  it('gives every ability the same wording from its numbers, with nothing left unsaid', () => {
    // Two defenders with the same trick say it the same way.
    const shape = (t: string) => t.replace(/[\d.]+/g, 'N').replace(/tiles?/g, 'tiles').replace(/pests?/g, 'pests');
    const by = new Map<string, Set<string>>();
    for (const k of Object.keys(DEFENDERS) as DefenderId[]) for (let l = 0; l < DEFENDERS[k].levels.length; l++) {
      for (const e of effectsOf(strikeOf(k, l))) { const key = shape(e.tag); by.set(key, (by.get(key) ?? new Set()).add(shape(e.text))); expect(e.tag.length, `${k}: ${e.tag}`).toBeLessThanOrEqual(26); }
    }
    for (const [tag, texts] of by) expect([...texts], tag).toHaveLength(1);
    for (const g of GRAFTS) { expect(g.text, g.id).toMatch(/\.$/); expect(g.text.length, g.id).toBeGreaterThan(6); }
  });

  it('tells the truth about the numbers written by hand', () => {
    const says = (text: string, ...n: (number | string)[]) => { for (const x of n) expect(text).toContain(String(x)); };
    says(FOLK.burrow.rule.text, `${RULE.kin * 100}%`); says(FOLK.dusk.rule.text, `${RULE.night.harm * 100}%`, RULE.night.reach); says(FOLK.grove.rule.text, `${RULE.roots.each * 100}%`, `${RULE.roots.most * 100}%`);
    const nights = Array.from({ length: 20 }, (_, i) => i + 1).filter((w) => isNight({ folk: 'dusk', gifts: [] }, w));
    says(FOLK.dusk.rule.text, `Waves ${nights.slice(0, -1).join(', ')} and ${nights[nights.length - 1]}`);
    for (const k of Object.values(KEEPERS)) for (const x of k.skills.flat()) {
      // Every number a skill adds is in its text.
      if (x.times?.harm) says(x.text, `+${Math.round((x.times.harm - 1) * 100)}% damage`);
      if (x.times?.every) says(x.text, `+${Math.round((1 / x.times.every - 1) * 100)}% attack speed`);
      if (x.times?.callRest) says(x.text, `-${Math.round((1 - x.times.callRest) * 100)}% cooldown`);
      if (x.set?.ends) says(x.text, `${x.set.ends * 100}% health`);
      if (x.set?.mark) says(x.text, `${x.set.mark * 100}%`, `${x.set.markFor}s`);
      if (x.set?.slow) says(x.text, `${Math.round((1 - x.set.slow) * 100)}%`, `${x.set.slowFor}s`);
      if (x.set?.auraHarm) says(x.text, `+${x.set.auraHarm * 100}% damage`);
      if (x.set?.big) says(x.text, `${x.set.big}× damage to giants and bosses`);
    }
    says(PESTS.grasshopper.text, `up to ${SIEGE.leaps} times`); says(PESTS.caterpillar.tip, `for ${SIEGE.takeOff}s`); expect(SIEGE.crossing).toBe(0.5); for (const k of ['moth', 'mole'] as const) says(PESTS[k].text, 'half speed');
    says(MAPS.find((m) => m.id === 'water')!.blurb, `+${(SIEGE.pondBoost - 1) * 100}% damage`); const lawn = MAPS.find((m) => m.id === 'greatlawn')!; says(lawn.blurb, `${lawn.rows[0]!.length} by ${lawn.rows.length}`);
    const w = PESTS.wasp.stings!, a = PESTS.beetle.armour, sh = PESTS.shieldbug.shields!;
    says(PESTS.wasp.text, `${w.seconds}s`); says(PESTS.beetle.text, a); says(PESTS.shieldbug.text, `+${sh.armour}`); says(PESTS.aphids.text, PESTS.aphids.child!.count);
    for (const s of Object.values(SKILLS)) says(s.rules.join(), s.seedlings, ...(s.strength !== 1 ? [`${Math.round(Math.abs(s.strength - 1) * 100)}%`] : []), ...(s.giantsFrom ? [`wave ${s.giantsFrom}`] : []));
    expect(MAPS.length && Object.keys(GIFTS).length && Object.keys(SHED).length).toBeTruthy();
  });
});

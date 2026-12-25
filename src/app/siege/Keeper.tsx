/**
 * The season's keeper on screen: choosing one, choosing a skill at each new level, the button that opens
 * their page, that page, and their part of the field guide.
 */
import { useEffect, useState } from 'preact/hooks';
import { KEEPER, KEEPERS, KEEPER_IDS, type Keeper, type KeeperId, type Knack, type Traits } from '../../content/keepers';
import { FOLK, FOLK_IDS } from '../../content/siege-folk';
import { type KeeperNow, choiceOf, learnedFor, levelOf, towardNext, traitsOf } from '../../core/siege/keeper';
import type { SiegeState } from '../../core/siege/run';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { sheet } from '../nav';
import { num, pct, rate, secs, targetsWord } from '../../content/siege-text';
import { EffectList } from './Dock';
import { Portrait } from './Portrait';
import { chooseKeeper, learnSkill, playing, siege, siegeBook } from './state';

const knackIcon = (id: string) => `k${id[0]!.toUpperCase()}${id.slice(1)}` as IconName;
/** "He" or "she", as a sentence starts or in the middle of one. */
export const They = (k: Keeper) => (k.they === 'he' ? 'He' : 'She');
const them = (k: Keeper) => (k.they === 'he' ? 'him' : 'her');
const their = (k: Keeper) => (k.they === 'he' ? 'his' : 'her');

/** What a keeper's ability does right now, with their skills and gifts counted in. */
export function callText(k: Keeper, t: Traits): string {
  if (k.id === 'fox') return `Deals ${num(t.callHarm)}× her damage to the ${t.callCount > 1 ? `${t.callCount} strongest pests` : 'strongest pest'} on the map. Hits ground and air.`;
  if (k.id === 'robin') return `All your defenders get +${pct(t.callHarm)} attack speed for ${secs(t.callFor)}.`;
  return `Stuns every pest within ${num(t.callRange)} tiles for ${secs(t.callFor)}${t.callHarm ? ` and deals ${num(t.callHarm)}× ${their(k)} damage` : ''}. Hits ground and air.`;
}
/** Everything a keeper does besides their main stats, in the same words as a defender's. */
function traitLines(t: Traits, wings: boolean): { tag: string; text: string }[] {
  const out: { tag: string; text: string }[] = [], add = (tag: string, text: string) => out.push({ tag, text });
  if (t.holds && !wings) add(`Blocks ${t.holds}`, `Blocks up to ${t.holds} ${t.holds === 1 ? 'pest' : 'pests'} at a time${t.digs ? ', including moles' : ''}`);
  if (t.targets === 99) add('Hits all in range', 'Hits every pest in range at once'); else if (t.targets > 1) add(`Hits ${t.targets} targets`, `Hits up to ${t.targets} pests at once`);
  if (t.splash) add('Splash', `Splash: also hits pests within ${num(t.splash)} tiles of the target`);
  if (t.roams) add(`Chases ${num(t.roams)} tiles`, `Chases pests up to ${num(t.roams)} tiles from where you send her`);
  if (t.air === 2) add('2× to air', '2× damage to flying pests');
  if (t.pierce) add('Ignores armor', 'Ignores armor');
  const buffs = [t.auraHarm ? `+${pct(t.auraHarm)} damage` : '', t.auraPace ? `+${pct(t.auraPace)} attack speed` : '', t.auraReach ? `+${num(t.auraReach)} range` : ''].filter(Boolean);
  if (buffs.length) add(`Nearby: ${buffs[0]}`, `Defenders within ${num(t.auraRange)} tiles get ${buffs.join(', ').replace(/, ([^,]*)$/, ' and $1')}`);
  if (t.auraScratch) add(`Brambles: +${num(t.auraScratch)} damage`, `Brambles within ${num(t.auraRange)} tiles get +${num(t.auraScratch)} damage and ignore armor`);
  return out;
}

/** Everyone who could keep this garden. The season's first choice. */
export function KeeperChoice({ s }: { s: SiegeState }) {
  if (s.keeper || s.phase !== 'build' || s.offer || playing.value) return null;
  return (
    <div class="gs-choice" role="dialog" aria-label="Choose your keeper">
      <h2>Choose your keeper</h2>
      <p>A hero who fights with your defenders for the whole game.</p>
      <div class="gs-keepers">
        {KEEPER_IDS.map((id) => {
          const k = KEEPERS[id], held = siegeBook.value.keepers[id] ?? 0;
          return (
            <button key={id} class={`gs-keeper k-${id}`} aria-label={`${k.name} the ${k.animal}: ${k.role}. ${k.text}`} onClick={() => chooseKeeper(id)}>
              <span class="gs-keeper-art"><Portrait id={id} size={74} /></span>
              <span class="gs-keeper-text"><b>{k.name} <small>the {k.animal}</small></b><em>{k.role}<small> · Team: {FOLK[FOLK_IDS.find((f) => FOLK[f].keeper === id)!].name}</small></em><span>{k.text}</span>{held ? <span class="gs-keeper-held"><Icon name="medal" class="ico" />{held} {held === 1 ? 'win' : 'wins'}</span> : null}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SkillButton({ x }: { x: Knack }) {
  return (
    <button class="gs-gift gs-skill" onClick={() => learnSkill(x.id)}>
      <span class="gs-gift-art"><Icon name={knackIcon(x.id)} class="ico" /></span><span><b>{x.name}</b>{x.text}</span>
    </button>
  );
}

/** Two skills at a new level, one to keep. It can wait: the keeper's button keeps a star till it's chosen. */
export function SkillChoice({ s }: { s: SiegeState }) {
  const k = s.keeper, pair = k && choiceOf(k), n = k?.skills.length ?? 0;
  const [later, setLater] = useState(-1);
  useEffect(() => { if (later >= 0 && later !== n) setLater(-1); }, [n]);
  if (!k || !pair || s.offer || s.phase !== 'build' || playing.value || later === n) return null;
  const me = KEEPERS[k.kind];
  return (
    <div class="gs-choice" role="dialog" aria-label="Choose a skill">
      <span class="gs-choice-hero"><Portrait id={k.kind} size={92} /><i>{n + 2}</i></span>
      <h2>{me.name} reached level {n + 2}</h2>
      <p>Choose one skill. You won't be able to get the other one this game.</p>
      <div class="gs-gifts">{pair.map((x) => <SkillButton key={x.id} x={x} />)}</div>
      <div class="gs-choice-foot"><button class="btn" onClick={() => setLater(n)}>Choose later</button></div>
    </div>
  );
}

/** The dock's button for the keeper: their face, their level, and a star when there's a skill to choose. */
export function KeeperButton({ s }: { s: SiegeState }) {
  const k = s.keeper;
  if (!k) return null;
  const me = KEEPERS[k.kind], level = levelOf(k.learned), choice = choiceOf(k);
  return (
    <button class="gs-small keeper" aria-label={`${me.name}, level ${level}${choice ? ': new skill to choose' : ''}`} onClick={() => (sheet.value = { kind: 'siege-keeper' })}>
      <Portrait id={k.kind} size={38} /><span>Level {level}</span>{choice ? <i class="gs-dot" aria-hidden="true" /> : null}
    </button>
  );
}

/** A keeper's stats in one line for the dock, in the same order as a defender's. */
export function KeeperTags({ t, wings }: { t: Traits; wings: boolean }) {
  return (
    <span class="gs-tags">
      <span class={`gs-hits${t.air ? ' air' : ''}`}>{targetsWord(t.air > 0)}</span><span><b>{num(t.harm)}</b> damage</span><span><b>{Math.round(t.spirit)}</b> health</span>
      {traitLines(t, wings).slice(0, 2).map((e) => <span key={e.tag} class="t">{e.tag}</span>)}
    </span>
  );
}
/** A keeper's stats up close, laid out like a defender's. */
function KeeperStats({ k, t }: { k: Keeper; t: Traits }) {
  return (
    <>
      <dl class="gs-stats five">
        <div class={t.air ? 'air' : ''}><dt>Hits</dt><dd>{targetsWord(t.air > 0)}</dd></div>
        <div><dt>Damage</dt><dd>{num(t.harm)}</dd></div>
        <div><dt>Range</dt><dd>{num(t.range)}</dd></div>
        <div><dt>Attacks/s</dt><dd>{rate(t.every)}</dd></div>
        <div><dt>Health</dt><dd>{Math.round(t.spirit)}</dd></div>
      </dl>
      <EffectList list={traitLines(t, !!k.wings)} />
      <p class="gs-call"><b>Ability: {k.call.name}.</b> {callText(k, t)} <span class="muted">{Math.round(t.callRest)}s cooldown.</span></p>
    </>
  );
}

/** The five pairs of skills, those learned picked out. */
function SkillTree({ kind, now }: { kind: KeeperId; now?: KeeperNow }) {
  return (
    <ol class="gs-skills">
      {KEEPERS[kind].skills.map((pair, i) => (
        <li key={i} class={now && i < now.skills.length ? 'done' : ''}>
          <span class="gs-skills-n" aria-label={`Level ${i + 2}`}>{i + 2}</span>
          {pair.map((x) => {
            const has = now?.skills.includes(x.id);
            return <span key={x.id} class={`gs-skills-one${has ? ' has' : now && i < now.skills.length ? ' not' : ''}`}><Icon name={knackIcon(x.id)} class="ico" /><span><b>{x.name}{has ? <span class="sr-only"> (learned)</span> : null}</b>{x.text}</span></span>;
          })}
        </li>
      ))}
    </ol>
  );
}

/** The season's keeper, up close. */
export function SiegeKeeper() {
  const s = siege.value, k = s?.keeper;
  if (!s || !k) return null;
  const me = KEEPERS[k.kind], level = levelOf(k.learned), pair = choiceOf(k), t = traitsOf(k.kind, level, k.skills, s.gifts), to = Math.ceil(learnedFor(level + 1) - k.learned);
  return (
    <>
      <div class="sheet-head"><h2>{me.name} the {me.animal}</h2><button class="icon-btn" onClick={() => (sheet.value = null)} aria-label="Close"><Icon name="close" /></button></div>
      <div class={`gs-piece k-${k.kind}`}><span class="gs-keeper-art big"><Portrait id={k.kind} size={92} /></span>
        <div class="gs-keeper-now"><b>Level {level}</b><span class="gs-progress wide" role="img" aria-label={`${to} XP to level ${level + 1}`}><i style={{ width: `${Math.round(towardNext(k.learned) * 100)}%` }} /></span>
          <small>{to} XP to level {level + 1}. {They(me)} gets XP when any pest is defeated, and more when it's within {KEEPER.learnRange} tiles.{level > KEEPER.levels.length ? ` ${They(me)} has every skill now, so each level adds ${pct(KEEPER.late - 1)} damage and health.` : ''}</small></div></div>
      {pair ? <><div class="section-label">Choose a skill</div><div class="gs-gifts in-sheet">{pair.map((x) => <SkillButton key={x.id} x={x} />)}</div></> : null}
      <KeeperStats k={me} t={t} />
      <p>{me.text} If {me.they} runs out of health, {me.they} rests for {KEEPER.rest} seconds.</p>
      <p class="muted-sm">To move {them(me)}, tap {them(me)} and then a tile. During a wave, just tap the garden.</p>
      {k.stopped ? <p>Last wave: <b>{k.dealt ?? 0}</b> damage. This game: <b>{k.stopped}</b> {k.stopped === 1 ? 'pest' : 'pests'} defeated.</p> : null}
      <div class="section-label">Skills (one from each pair)</div>
      <SkillTree kind={k.kind} now={k} />
    </>
  );
}

/** Keepers in the field guide. */
export function KeeperGuide() {
  return (
    <>
      <p class="muted-sm">You choose one keeper at the start of each game. At each new level, you pick one of two skills for them.</p>
      {KEEPER_IDS.map((id) => {
        const k = KEEPERS[id];
        return (
          <section key={id} class={`gs-guide-keeper k-${id}`}>
            <div class="gs-piece"><span class="gs-keeper-art big"><Portrait id={id} size={84} /></span><div><h3>{k.name} the {k.animal}</h3><p>{k.text}</p></div></div>
            <KeeperStats k={k} t={k.traits} />
            <SkillTree kind={id} />
          </section>
        );
      })}
    </>
  );
}

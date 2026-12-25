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
import { Portrait } from './Portrait';
import { chooseKeeper, learnSkill, playing, siege, siegeBook } from './state';

const round1 = (n: number) => Math.round(n * 10) / 10;
const knackIcon = (id: string) => `k${id[0]!.toUpperCase()}${id.slice(1)}` as IconName;
/** "He" or "she", as a sentence starts or in the middle of one. */
export const They = (k: Keeper) => (k.they === 'he' ? 'He' : 'She');
const them = (k: Keeper) => (k.they === 'he' ? 'him' : 'her');
const their = (k: Keeper) => (k.they === 'he' ? 'his' : 'her');

/** Everyone who could keep this garden. The season's first choice. */
export function KeeperChoice({ s }: { s: SiegeState }) {
  if (s.keeper || s.phase !== 'build' || s.offer || playing.value) return null;
  return (
    <div class="gs-choice" role="dialog" aria-label="Choose your keeper">
      <h2>Choose your keeper</h2>
      <p>They fight beside your defenders all season.</p>
      <div class="gs-keepers">
        {KEEPER_IDS.map((id) => {
          const k = KEEPERS[id], held = siegeBook.value.keepers[id] ?? 0;
          return (
            <button key={id} class={`gs-keeper k-${id}`} aria-label={`${k.name} the ${k.animal}: ${k.role}. ${k.text}`} onClick={() => chooseKeeper(id)}>
              <span class="gs-keeper-art"><Portrait id={id} size={74} /></span>
              <span class="gs-keeper-text"><b>{k.name} <small>the {k.animal}</small></b><em>{k.role}<small>, leads {FOLK[FOLK_IDS.find((f) => FOLK[f].keeper === id)!].name.replace('The', 'the')}</small></em><span>{k.text}</span>{held ? <span class="gs-keeper-held"><Icon name="medal" class="ico" />{held} {held === 1 ? 'season' : 'seasons'} held</span> : null}</span>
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
      <h2>{me.name} is level {n + 2}</h2>
      <p>Choose one skill. The other is gone for the season.</p>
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
    <button class="gs-small keeper" aria-label={`${me.name}, level ${level}${choice ? ': a skill to choose' : ''}`} onClick={() => (sheet.value = { kind: 'siege-keeper' })}>
      <Portrait id={k.kind} size={38} /><span>Level {level}</span>{choice ? <i class="gs-dot" aria-hidden="true" /> : null}
    </button>
  );
}

/** A keeper's numbers, in small tags. */
export function KeeperTags({ t, wings, brief = false }: { t: Traits; wings: boolean; brief?: boolean }) {
  if (brief) return <span class="gs-tags"><span><b>{round1(t.harm)}</b> harm</span><span><b>{Math.round(t.spirit)}</b> spirit</span>{t.auraHarm ? <span class="t">defenders near +{Math.round(t.auraHarm * 100)}%</span> : t.roams ? <span class="t">roams {round1(t.roams)}</span> : t.holds > 1 ? <span class="t">holds {t.holds}</span> : <span class="t">reaches {round1(t.range)}</span>}</span>;
  return (
    <span class="gs-tags">
      <span><b>{round1(t.harm)}</b> harm</span><span><b>{round1(t.range)}</b> reach</span><span>every <b>{round1(t.every)}</b> s</span><span><b>{Math.round(t.spirit)}</b> spirit</span>
      {t.holds && !wings ? <span class="t">holds {t.holds}</span> : null}{t.targets === 99 ? <span class="t">all in reach</span> : t.targets > 1 ? <span class="t">{t.targets} at once</span> : null}{t.splash ? <span class="t">splash</span> : null}
      {t.roams ? <span class="t">roams {round1(t.roams)}</span> : null}{t.auraHarm ? <span class="t">defenders near +{Math.round(t.auraHarm * 100)}%</span> : null}{t.auraScratch ? <span class="t">brambles near +{round1(t.auraScratch)}</span> : null}{t.pierce ? <span class="t">through armour</span> : null}
      {t.air === 2 ? <span class="t">flyers ×2</span> : t.air ? <span class="t">flyers too</span> : <span>not flyers</span>}
    </span>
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
        <div class="gs-keeper-now"><b>Level {level}</b><span class="gs-progress wide" role="img" aria-label={`${to} more to learn for level ${level + 1}`}><i style={{ width: `${Math.round(towardNext(k.learned) * 100)}%` }} /></span>
          <small>{They(me)} learns from every pest stopped, and most from those within {KEEPER.learnRange} tiles of {them(me)}.</small></div></div>
      {pair ? <><div class="section-label">Choose a skill</div><div class="gs-gifts in-sheet">{pair.map((x) => <SkillButton key={x.id} x={x} />)}</div></> : null}
      <KeeperTags t={t} wings={!!me.wings} />
      <p class="gs-call"><b>{me.call.name}.</b> {me.call.text} Rests {Math.round(t.callRest)} seconds.</p>
      <p>{me.text} When {their(me)} spirit runs out, {me.they} rests for {KEEPER.rest} seconds. Tap {me.name} in the garden, then a tile, to say where {me.they} stands. While a wave plays, just tap the garden.</p>
      {k.stopped ? <p class="muted-sm">{k.dealt ?? 0} harm in the last wave, and {k.stopped} {k.stopped === 1 ? 'pest' : 'pests'} stopped this season.</p> : null}
      <div class="section-label">Skills, one of each pair</div>
      <SkillTree kind={k.kind} now={k} />
    </>
  );
}

/** Keepers in the field guide. */
export function KeeperGuide() {
  return (
    <>
      <p class="muted-sm">You choose one keeper each season. They go where you send them, and at each new level they learn one skill of two.</p>
      {KEEPER_IDS.map((id) => {
        const k = KEEPERS[id];
        return (
          <section key={id} class={`gs-guide-keeper k-${id}`}>
            <div class="gs-piece"><span class="gs-keeper-art big"><Portrait id={id} size={84} /></span><div><h3>{k.name} the {k.animal}</h3><p>{k.text}</p></div></div>
            <KeeperTags t={k.traits} wings={!!k.wings} />
            <p class="gs-call"><b>{k.call.name}.</b> {k.call.text}</p>
            <SkillTree kind={id} />
          </section>
        );
      })}
    </>
  );
}

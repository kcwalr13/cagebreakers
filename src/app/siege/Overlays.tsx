/**
 * What comes up over the garden: the first element to pick, a gift to keep, banners as waves come and
 * go, a new player's first steps, and the end of a season.
 */
import { ShareThisGame } from '../ShareGames';
import { useEffect, useState } from 'preact/hooks';
import {
  DEFENDERS, type DefenderId, GIFTS, type GiftId, PESTS, type PestId, SEASON_WAVES, SIEGE, SKILL_IDS, SKILLS, skillById,
} from '../../content/siege';
import { KEEPERS } from '../../content/keepers';
import { BRANCHES } from '../../content/siege-folk';
import { gardenOf, mapById } from '../../content/siege-maps';
import { targetsWord } from '../../content/siege-text';
import { levelOf } from '../../core/siege/keeper';
import { type SiegeState, folkOf, siegeScore } from '../../core/siege/run';
import { coachOff, coachSeen, dismissTip } from '../coach';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { goBack, screen } from '../nav';
import { GardenPicture, Portrait, theGarden } from './Portrait';
import { banner, brush, pickGift, playOn, playing, siegeBook, siegeMedals, startOver, startSiege, swapGifts, unlockElement } from './state';

export const GIFT_ICON: Record<GiftId, IconName> = {
  windfall: 'gWindfall', honeyflow: 'gHoneyflow', thrift: 'gThrift', gleaning: 'gGleaning', seedbank: 'gSeedbank', barbs: 'gBarbs', tangle: 'gTangle', hawthorn: 'gHawthorn', spring: 'gSpring',
  whetstone: 'gWhetstone', tailwind: 'gTailwind', heatwave: 'gHeatwave', companions: 'gCompanions', oldhands: 'gOldhands', wildflowers: 'gWildflowers', pruning: 'gPruning', mulch: 'gMulch',
  purestrain: 'gPurestrain', vigour: 'gVigour', firstlight: 'gFirstlight', scarecrow: 'gScarecrow', duck: 'gDuck', nightshade: 'gNightshade', oak: 'gOak', tea: 'gTea', tales: 'gTales', boots: 'gBoots', scion: 'gScion', kinship: 'gKinship', newmoon: 'gNewmoon', thermals: 'gThermals', leafmould: 'gLeafmould',
};

/** Pick your first element, or a folk's first branch: the last choice before a season begins. */
export function FirstElement({ s }: { s: SiegeState }) {
  if (s.elements.length || !s.keeper || !s.folk || s.wave > 1 || s.phase !== 'build' || playing.value) return null;
  const folk = folkOf(s);
  return (
    <div class="gs-choice" role="dialog" aria-label={`Pick your first ${folk.word}`}>
      <h2>Pick your first {folk.word}</h2>
      <p>{folk.id === 'wild' ? 'The first one is free. You can unlock the others with coins and combine them.' : 'The first one is free. You can unlock the other two with coins.'}</p>
      <div class={`gs-choice-four${folk.id === 'wild' ? '' : ' three'}`}>
        {folk.branches.map((e) => {
          const d = DEFENDERS[BRANCHES[e].defender];
          return (
            <button key={e} class={`gs-pick el-${e}`} aria-label={`${BRANCHES[e].name}: ${d.name}. Hits ${targetsWord(d.air).toLowerCase()}. ${d.text}`} onClick={() => unlockElement(e)}>
              <Portrait id={d.id} size={72} level={1} /><b>{BRANCHES[e].name}</b><small>{d.name}</small><i class={`gs-hits${d.air === 'no' ? '' : ' air'}`}>{targetsWord(d.air)}</i><span>{d.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Three gifts, one to keep. It can be set aside for a look at the garden. */
export function GiftChoice({ s }: { s: SiegeState }) {
  const [aside, setAside] = useState(false);
  useEffect(() => setAside(false), [s.wave]);
  if (!s.offer || playing.value) return null;
  if (aside) return <button class="gs-aside" onClick={() => setAside(false)}><Icon name="gift" class="ico" /> Choose a gift</button>;
  return (
    <div class="gs-choice" role="dialog" aria-label="Choose a gift">
      <h2>Choose a gift</h2>
      <p>It lasts for the rest of the game.</p>
      <div class="gs-gifts">
        {s.offer.map((id) => (
          <button key={id} class={`gs-gift${GIFTS[id].needs ? ` el-${GIFTS[id].needs}` : ''}`} onClick={() => pickGift(id)}>
            <span class="gs-gift-art"><Icon name={GIFT_ICON[id]} class="ico" /></span><span><b>{GIFTS[id].name}</b>{GIFTS[id].text}</span>
          </button>
        ))}
      </div>
      <div class="gs-choice-foot">
        <button class="btn" onClick={() => setAside(true)}>Look at my garden</button>
        <button class="btn" disabled={s.swaps < 1} onClick={swapGifts}><Icon name="swap" />{s.swaps ? 'Get 3 new ones (once)' : 'Already used'}</button>
      </div>
    </div>
  );
}

export function Banner() {
  const b = banner.value;
  if (!b) return null;
  return <div key={b.id} class={`gs-banner ${b.tone}`} role="status"><b>{b.title}</b>{b.text ? <span>{b.text}</span> : null}</div>;
}

/** A new player's first season: one step at a time, each gone once it's done. */
export function FirstSteps({ s }: { s: SiegeState }) {
  if (coachOff.value || coachSeen.value.includes('siege-steps') || s.wave > 1 || !s.elements.length || playing.value) return null;
  const hedge = s.placed.filter((p) => p.kind === 'bramble').length, grown = s.placed.some((p) => p.kind !== 'bramble');
  const first = DEFENDERS[BRANCHES[s.elements[0]!].defender];
  const step = hedge < 5 && !grown ? { n: 1, text: 'Drag across the lawn, right over the path, to plant a wall of brambles. The path will bend around it.', hand: true }
    : !grown ? brush.value === first.id ? { n: 2, text: `Tap a bramble next to the path to turn it into a ${first.name.toLowerCase()}.` } : { n: 2, text: `Now add a defender. Tap ${first.name} below, then tap a bramble next to the path.` }
      : { n: 3, text: s.keeper ? `To move ${KEEPERS[s.keeper.kind].name}, tap ${KEEPERS[s.keeper.kind].they === 'he' ? 'him' : 'her'} and then a tile. When you're ready, tap Start wave 1.` : 'Add another if you can, then tap Start wave 1.' };
  return (
    <div class="gs-steps" role="status">
      <span class="gs-steps-n">{step.n}/3</span><span>{step.text}</span>
      <button class="icon-btn" aria-label="Skip the tutorial" onClick={() => dismissTip('siege-steps')}><Icon name="close" /></button>
      {step.hand ? <span class="gs-hand" aria-hidden="true" /> : null}
    </div>
  );
}

/** How many seedlings were left after each wave, as a line falling across the season. */
function SeasonLine({ s }: { s: SiegeState }) {
  const start = s.records.reduce((n, r) => n + r.eaten, 0) + s.seedlings, W = 320, H = 74, n = Math.max(s.records.length, 2);
  let left = start;
  const pts = [[0, start], ...s.records.map((r, i) => [(i + 1), (left -= r.eaten)])].map(([i, v]) => [6 + (i! / n) * (W - 12), H - 8 - (Math.max(0, v!) / Math.max(1, start)) * (H - 22)] as const);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const worst = s.records.reduce((a, r) => (r.eaten > a.eaten ? r : a), s.records[0]!);
  const at = worst?.eaten ? pts[s.records.indexOf(worst) + 1]! : null;
  return (
    <figure class="gs-line-chart">
      <figcaption>Seedlings left after each wave</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Started with ${start} seedlings and ended with ${Math.max(0, s.seedlings)}${worst?.eaten ? `. The worst was wave ${worst.wave}, when ${worst.eaten} were lost` : ''}`}>
        {s.records.map((r, i) => (PESTS[Object.keys(r.got ?? {})[0] as PestId]?.boss || r.wave % 10 === 0 ? <line key={i} class="boss" x1={pts[i + 1]![0]} x2={pts[i + 1]![0]} y1="8" y2={H - 8} /> : null))}
        <path class="area" d={`${d}L${pts[pts.length - 1]![0]} ${H - 8}L6 ${H - 8}Z`} /><path class="line" d={d} />
        {at ? <><circle cx={at[0]} cy={at[1]} r="4" /><text x={at[0] > 90 ? at[0] - 8 : at[0] + 7} y={at[0] > 90 ? Math.min(H - 11, at[1] + 11) : at[1] - 7} text-anchor={at[0] > 90 ? 'end' : 'start'}>Wave {worst!.wave}: −{worst!.eaten}</text></> : null}
      </svg>
    </figure>
  );
}

export function SeasonEnd({ s }: { s: SiegeState }) {
  const score = siegeScore(s), won = s.phase === 'won', map = mapById(s.map), skill = skillById(s.skill);
  const mark = s.day ? null : siegeBook.value.marks[gardenOf(s.map).id]?.[s.skill], best = s.day ? siegeBook.value.days[s.day] ?? 0 : mark?.best ?? 0;
  const clean = won && s.records.every((r) => !r.eaten);
  const top = [...s.placed].filter((p) => p.kind !== 'bramble' && p.kind !== 'hive').sort((a, b) => (b.stopped ?? 0) - (a.stopped ?? 0)).slice(0, 3);
  const hedges = s.placed.filter((p) => p.kind === 'bramble').reduce((n, p) => n + (p.stopped ?? 0), 0);
  const got = Object.entries(s.records.reduce<Partial<Record<PestId, number>>>((o, r) => { for (const [k, v] of Object.entries(r.got ?? {})) o[k as PestId] = (o[k as PestId] ?? 0) + v; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 4) as [PestId, number][];
  const harder = SKILL_IDS[SKILL_IDS.indexOf(s.skill) + 1];
  const stopped = s.records.reduce((n, r) => n + r.stopped, 0);
  return (
    <div class="column gs-end">
      <header class="header"><button class="icon-btn" aria-label="Back to title" onClick={goBack}><Icon name="back" /></button><div class="title"><div class="title-page">{map.name}</div></div></header>
      <div class={`gs-end-hero ${won ? 'won' : 'lost'}`}>
        <GardenPicture map={map} width={452} height={150} placed={s.placed} seedlings={0} />
        <div class="gs-end-verdict"><h1>{won ? (clean ? 'Perfect win!' : 'You won!') : 'Game over'}</h1>
          <p>{won ? `You survived all ${SEASON_WAVES} waves with ${s.seedlings} ${s.seedlings === 1 ? 'seedling' : 'seedlings'} left.` : s.endless ? `You survived ${score.beyond} extra ${score.beyond === 1 ? 'wave' : 'waves'}.` : `You lost your last seedling on wave ${s.wave}.`}</p></div>
      </div>
      <div class="gs-end-score">
        <span class="gs-score"><small>Score</small><b>{score.total}</b></span>
        <span class="gs-score-how">{s.endless ? <>{s.wonWith} for the win, plus {score.total - s.wonWith} for extra waves</> : <>{score.held} waves × {SIEGE.wavePoints}{won ? `, ${s.seedlings} seedlings × ${SIEGE.seedlingPoints}, and ${score.coins} coins` : ''}{score.times !== 1 ? `, × ${score.times} for ${skill.name}` : ''}</>}
          <br />{score.total >= best && score.total > 0 ? <b class="good">{s.day ? 'New best today' : 'New best here'}</b> : `Best ${best}`}</span>
      </div>
      {won && !s.day ? <p class="gs-medal-won"><Icon name="medal" class="ico" /> {clean ? 'Gold' : ''} {skill.name} medal for {theGarden(map.name)}. {siegeMedals.value.have} of {siegeMedals.value.of} medals.</p> : null}
      <SeasonLine s={s} />
      {s.keeper ? <p class={`gs-end-keeper k-${s.keeper.kind}`}><span class="gs-keeper-art"><Portrait id={s.keeper.kind} size={52} /></span><span><b>{KEEPERS[s.keeper.kind].name}</b>, with {folkOf(s).name.replace('The', 'the')}, reached level {levelOf(s.keeper.learned)} and defeated {s.keeper.stopped ?? 0} {s.keeper.stopped === 1 ? 'pest' : 'pests'}.</span></p> : null}
      <div class="gs-end-two">
        <section><h3>Most pests defeated</h3>{top.length ? <ol>{top.map((p) => <li key={p.id}><Portrait id={p.kind as DefenderId} size={34} level={p.level} /><span>{DEFENDERS[p.kind].name}</span><b>{p.stopped ?? 0}</b></li>)}</ol> : <p class="muted-sm">You didn't place any defenders.</p>}
          {hedges ? <p class="muted-sm">Pests defeated by brambles: {hedges}. Total: {stopped}.</p> : null}</section>
        <section><h3>Pests that got through</h3>{got.length ? <ol>{got.map(([k, n]) => <li key={k}><Portrait id={k} size={34} /><span>{PESTS[k].name}</span><b>{n}</b></li>)}</ol> : <p class="muted-sm">None!</p>}
          {!won && got[0] ? <p class="gs-tip">{PESTS[got[0][0]].tip}</p> : null}</section>
      </div>
      <div class="gs-end-btns">
        {won ? <button class="btn primary wide" onClick={playOn}><Icon name="endless" />Keep playing (endless)</button> : <button class="btn primary wide" onClick={startOver}>Try again</button>}
        {won && harder && !s.day ? <button class="btn wide" onClick={() => startSiege(undefined, s.map, harder)}>Try {SKILLS[harder].name} difficulty</button> : null}
        {won ? <button class="btn wide" onClick={startOver}>Play again</button> : null}
        <button class="btn wide" onClick={() => (screen.value = 'siegemaps')}>Choose another garden</button>
        <ShareThisGame game="siege" id={s.id} />
      </div>
      <div class="bottom-pad" />
    </div>
  );
}

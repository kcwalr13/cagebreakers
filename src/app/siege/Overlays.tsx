/**
 * What comes up over the garden: the first element to pick, a gift to keep, banners as waves come and
 * go, a new player's first steps, and the end of a season.
 */
import { useEffect, useState } from 'preact/hooks';
import {
  DEFENDERS, type DefenderId, GIFTS, type GiftId, PESTS, type PestId, SEASON_WAVES, SIEGE, SKILL_IDS, SKILLS, skillById,
} from '../../content/siege';
import { KEEPERS } from '../../content/keepers';
import { BRANCHES } from '../../content/siege-folk';
import { mapById } from '../../content/siege-maps';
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
      <p>{folk.id === 'wild' ? 'It\'s free. The next ones cost coins, and any two make a hybrid.' : 'It\'s free. The other two cost coins, and each grows a different way.'}</p>
      <div class={`gs-choice-four${folk.id === 'wild' ? '' : ' three'}`}>
        {folk.branches.map((e) => {
          const d = DEFENDERS[BRANCHES[e].defender];
          return (
            <button key={e} class={`gs-pick el-${e}`} aria-label={`${BRANCHES[e].name}: ${d.name}. ${d.text}`} onClick={() => unlockElement(e)}>
              <Portrait id={d.id} size={72} level={1} /><b>{BRANCHES[e].name}</b><small>{d.name}</small><span>{d.text}</span>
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
  if (aside) return <button class="gs-aside" onClick={() => setAside(false)}><Icon name="gift" class="ico" /> Pick a gift</button>;
  return (
    <div class="gs-choice" role="dialog" aria-label="Pick a gift">
      <h2>Keep one gift</h2>
      <p>It changes the rules for the rest of the season.</p>
      <div class="gs-gifts">
        {s.offer.map((id) => (
          <button key={id} class={`gs-gift${GIFTS[id].needs ? ` el-${GIFTS[id].needs}` : ''}`} onClick={() => pickGift(id)}>
            <span class="gs-gift-art"><Icon name={GIFT_ICON[id]} class="ico" /></span><span><b>{GIFTS[id].name}</b>{GIFTS[id].text}</span>
          </button>
        ))}
      </div>
      <div class="gs-choice-foot">
        <button class="btn" onClick={() => setAside(true)}>See the garden</button>
        <button class="btn" disabled={s.swaps < 1} onClick={swapGifts}><Icon name="swap" />{s.swaps ? 'Swap all three (once)' : 'Already swapped'}</button>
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
  const step = hedge < 5 && !grown ? { n: 1, text: 'Drag across the lawn, right over the path, to plant a hedge. See how the path bends round it.', hand: true }
    : !grown ? brush.value === first.id ? { n: 2, text: 'Now tap a bramble beside the path.' } : { n: 2, text: `A hedge only scratches. Tap ${first.name} below, then a bramble beside the path.` }
      : { n: 3, text: s.keeper ? `Tap ${KEEPERS[s.keeper.kind].name}, then a tile, to say where ${KEEPERS[s.keeper.kind].they} stands. Then send for the first wave.` : 'Grow another if you can, then send for the first wave.' };
  return (
    <div class="gs-steps" role="status">
      <span class="gs-steps-n">{step.n}/3</span><span>{step.text}</span>
      <button class="icon-btn" aria-label="Skip the first steps" onClick={() => dismissTip('siege-steps')}><Icon name="close" /></button>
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
      <figcaption>Seedlings, wave by wave</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Started with ${start} seedlings and ended with ${Math.max(0, s.seedlings)}${worst?.eaten ? `. The worst was wave ${worst.wave}, when ${worst.eaten} were eaten` : ''}`}>
        {s.records.map((r, i) => (PESTS[Object.keys(r.got ?? {})[0] as PestId]?.boss || r.wave % 10 === 0 ? <line key={i} class="boss" x1={pts[i + 1]![0]} x2={pts[i + 1]![0]} y1="8" y2={H - 8} /> : null))}
        <path class="area" d={`${d}L${pts[pts.length - 1]![0]} ${H - 8}L6 ${H - 8}Z`} /><path class="line" d={d} />
        {at ? <><circle cx={at[0]} cy={at[1]} r="4" /><text x={Math.min(W - 70, Math.max(4, at[0] - 30))} y={at[1] < 40 ? at[1] + 18 : at[1] - 9}>wave {worst!.wave}: −{worst!.eaten}</text></> : null}
      </svg>
    </figure>
  );
}

export function SeasonEnd({ s }: { s: SiegeState }) {
  const score = siegeScore(s), won = s.phase === 'won', map = mapById(s.map), skill = skillById(s.skill);
  const mark = s.day ? null : siegeBook.value.marks[s.map]?.[s.skill], best = s.day ? siegeBook.value.days[s.day] ?? 0 : mark?.best ?? 0;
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
        <div class="gs-end-verdict"><h1>{won ? (clean ? 'Not a leaf lost' : 'The garden held') : s.endless ? 'Overgrown at last' : 'The seedlings are gone'}</h1>
          <p>{won ? `${s.seedlings} seedlings made it through ${SEASON_WAVES} waves.` : s.endless ? `You held ${score.beyond} ${score.beyond === 1 ? 'wave' : 'waves'} past the season.` : `Wave ${s.wave} ate the last of them.`}</p></div>
      </div>
      <div class="gs-end-score">
        <span class="gs-score"><small>Score</small><b>{score.total}</b></span>
        <span class="gs-score-how">{s.endless ? <>{s.wonWith} for the season, and {score.total - s.wonWith} for playing on</> : <>{score.held} waves × {SIEGE.wavePoints}{won ? `, ${s.seedlings} seedlings × ${SIEGE.seedlingPoints}, and ${score.coins} coins` : ''}{score.times !== 1 ? `, × ${score.times} as a ${skill.name}` : ''}</>}
          <br />{score.total >= best && score.total > 0 ? <b class="good">{s.day ? 'Your best today' : 'Your best here'}</b> : `Best ${best}`}</span>
      </div>
      {won && !s.day ? <p class="gs-medal-won"><Icon name="medal" class="ico" /> {skill.name} medal for {theGarden(map.name)}{clean ? ', with not a seedling lost' : ''}. {siegeMedals.value.have} of {siegeMedals.value.of} medals.</p> : null}
      <SeasonLine s={s} />
      {s.keeper ? <p class={`gs-end-keeper k-${s.keeper.kind}`}><span class="gs-keeper-art"><Portrait id={s.keeper.kind} size={52} /></span><span><b>{KEEPERS[s.keeper.kind].name}</b>, with {folkOf(s).name.replace('The', 'the')}, reached level {levelOf(s.keeper.learned)} and stopped {s.keeper.stopped ?? 0} {s.keeper.stopped === 1 ? 'pest' : 'pests'}.</span></p> : null}
      <div class="gs-end-two">
        <section><h3>Best defenders</h3>{top.length ? <ol>{top.map((p) => <li key={p.id}><Portrait id={p.kind as DefenderId} size={34} level={p.level} /><span>{DEFENDERS[p.kind].name}</span><b>{p.stopped ?? 0}</b></li>)}</ol> : <p class="muted-sm">Nothing grew past a bramble.</p>}
          {hedges ? <p class="muted-sm">Brambles stopped {hedges} more. {stopped} stopped in all.</p> : null}</section>
        <section><h3>What got through</h3>{got.length ? <ol>{got.map(([k, n]) => <li key={k}><Portrait id={k} size={34} /><span>{PESTS[k].name}</span><b>{n}</b></li>)}</ol> : <p class="muted-sm">Nothing at all.</p>}
          {!won && got[0] ? <p class="gs-tip">{PESTS[got[0][0]].tip}</p> : null}</section>
      </div>
      <div class="gs-end-btns">
        {won ? <button class="btn primary wide" onClick={playOn}><Icon name="endless" />Play on, as long as it holds</button> : <button class="btn primary wide" onClick={startOver}>Try again</button>}
        {won && harder && !s.day ? <button class="btn wide" onClick={() => startSiege(undefined, s.map, harder)}>Again as a {SKILLS[harder].name}</button> : null}
        {won ? <button class="btn wide" onClick={startOver}>Start over</button> : null}
        <button class="btn wide" onClick={() => (screen.value = 'siegemaps')}>Another garden</button>
      </div>
      <div class="bottom-pad" />
    </div>
  );
}

/**
 * Garden Siege's sheets: the field guide (how it's played, every defender and how each grows, every pest
 * and what stops it), one piece up close, the waves to come, the Shed, and the season's menu.
 */
import { useState } from 'preact/hooks';
import {
  DEFENDERS, type DefenderId, GIFTS, PESTS, type PestId, POWERS, POWER_IDS, SEASON_WAVES, SHED, SHED_IDS, SIEGE, type ShedId, skillById,
} from '../../content/siege';
import { BRANCHES, FOLK, FOLK_IDS, type FolkId } from '../../content/siege-folk';
import { KEEPERS } from '../../content/keepers';
import { mapById } from '../../content/siege-maps';
import { type SiegeState, bonusOf, costOf, folkOf, improvePrice, maxLevel } from '../../core/siege/run';
import { biteOf, giftAfter } from '../../core/siege/sim';
import { isNight, statsOf } from '../../core/siege/stats';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { screen, sheet } from '../nav';
import { setSetting, settings } from '../settings';
import { play, unlockAudio } from '../sound';
import { StatTags, income } from './Dock';
import { GIFT_ICON } from './Overlays';
import { KeeperGuide } from './Keeper';
import { Portrait, coinWord, theGarden, waveKinds } from './Portrait';
import { GraftList, NodeCard, TreePicture } from './Tree';
import { soft, tierName } from './words';
import { improveShed, playing, siege, siegeBook, startOver } from './state';

const Close = () => <button class="icon-btn" onClick={() => (sheet.value = null)} aria-label="Close"><Icon name="close" /></button>;
const SHED_ICON: Record<ShedId, IconName> = { compost: 'compost', thorns: 'thorns', frame: 'frame', can: 'can' };

const PEST_ORDER: PestId[] = ['slug', 'snail', 'aphids', 'aphid', 'moth', 'beetle', 'grasshopper', 'caterpillar', 'shieldbug', 'mole', 'wasp', 'greatSnail', 'stagBeetle', 'waspQueen'];

function PestCard({ id }: { id: PestId }) {
  const p = PESTS[id], met = siegeBook.value.met.includes(id);
  return (
    <li class={`gs-entry${p.boss ? ' boss' : ''}`}>
      <span class="gs-entry-art"><Portrait id={id} size={56} /></span>
      <span class="gs-entry-text">
        <b>{p.name}</b>{met ? null : <span class="gs-new">New</span>} {p.text}
        <span class="gs-tags"><span><b>{p.hp}</b> strength</span><span>{p.speed >= 1.3 ? 'fast' : p.speed <= 0.65 ? 'slow' : 'steady'}</span>{p.armour ? <span class="t">{p.armour} armour</span> : null}<span>eats <b>{biteOf(id)}</b></span><span>pays <b>{p.bounty}</b></span></span>
        <span class="gs-tip">{p.tip}</span>
      </span>
    </li>
  );
}

/** Every folk's tree, one at a time: its rule, its defenders, and its grafts. */
function DefenderGuide() {
  const s = siege.value, mine = s && s.phase === 'build' ? folkOf(s) : null, [id, setId] = useState<FolkId>(mine?.id ?? 'wild'), [on, pick] = useState<DefenderId | null>(null);
  const folk = FOLK[id], now = mine?.id === id ? s : null;
  return (
    <>
      <div class="gs-folkseg" role="group" aria-label="Whose defenders">
        {FOLK_IDS.map((f) => <button key={f} aria-pressed={id === f} onClick={() => { setId(f); pick(null); }}><Portrait id={BRANCHES[FOLK[f].branches[0]!].defender} size={34} level={1} /><small>{soft(FOLK[f].name.replace('The ', '').replace(' Garden', ''))}</small></button>)}
      </div>
      <p>{folk.text} {folk.keeper ? `Led by ${KEEPERS[folk.keeper].name}.` : 'Any keeper can lead them.'}</p>
      <p class="gs-rule"><b>{folk.rule.name}.</b> {folk.rule.text}</p>
      <TreePicture folk={folk} s={now} on={on} pick={(k) => pick(on === k ? null : k)} />
      {on ? <NodeCard k={on} s={now} /> : <p class="muted-sm">Tap anyone to see what they do. Upgrade a defender twice, and it can grow into those above it. {folk.id === 'wild' ? 'An element grows into its own elder or, with a second element, a hybrid. A hybrid needs a third element for a great defender.' : 'Each branch forks in two, then meets again in its great defender, which needs a second branch.'} A garden has room for one of each great defender, and one legend, which needs every {folk.word}.</p>}
      <h3 class="gs-h3">Grafts</h3>
      <GraftList folk={folk} s={null} />
      <h3 class="gs-h3">In every garden</h3>
      <ul class="gs-entries">
        <li class="gs-entry el-none"><span class="gs-entry-art"><Portrait id="bramble" size={56} /></span><span class="gs-entry-text"><b>Bramble</b> <small>What everything grows from</small><br />{DEFENDERS.bramble.text}</span></li>
        <li class="gs-entry el-hive"><span class="gs-entry-art"><Portrait id="hive" size={56} /></span><span class="gs-entry-text"><b>Beehive</b> <small>Grown from a bramble</small><br />{DEFENDERS.hive.text}<span class="gs-tags">{DEFENDERS.hive.levels.map((l, i) => <span key={i}><b>{l.honey}</b> coins a wave at {i + 1}</span>)}</span></span></li>
      </ul>
    </>
  );
}

type Tab = 'how' | 'defenders' | 'pests' | 'keepers';
export function SiegeGuide({ tab: first }: { tab?: Tab }) {
  const [tab, setTab] = useState<Tab>(first ?? 'defenders');
  const s = siege.value;
  return (
    <>
      <div class="sheet-head"><h2>Field guide</h2><Close /></div>
      <div class="seg" role="group" aria-label="Field guide">
        {([['defenders', 'Defenders'], ['keepers', 'Keepers'], ['pests', 'Pests'], ['how', 'Rules']] as const).map(([t, name]) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{name}</button>)}
      </div>
      {tab === 'how' ? <HowTo /> : tab === 'keepers' ? <KeeperGuide /> : tab === 'pests' ? (
        <ul class="gs-entries">{PEST_ORDER.map((id) => <PestCard key={id} id={id} />)}</ul>
      ) : <DefenderGuide />}
    </>
  );
}

function HowTo() {
  return (
    <div class="gs-how">
      <p><b>Keep the seedlings.</b> Pests come in by the gaps in the hedge and make for the seedling bed. Hold it through {SEASON_WAVES} waves.</p>
      <p><b>Make them walk.</b> Drag across the lawn to plant brambles. Pests take the shortest way left, worn into the lawn, so hedges send them the long way round. You can't close the way.</p>
      <p><b>Grow defenders.</b> Pick a defender in the dock and tap a bramble beside the path, or tap a bramble first to see what it can become. Hold a button to look before you buy. Undo takes back anything since the last wave.</p>
      <p><b>Send your keeper.</b> Tap them, then a tile, to say where they stand. While a wave plays, tap the garden and they go. Standing on the path, most hold pests up. They tire, rest and come back, and learn from what's stopped near them: one skill of two at each new level.</p>
      <p><b>Choose your folk.</b> Your keeper leads a folk of their own, or the Wild Garden. Each has its own tree of defenders and one rule nobody else has, so each plays its own way.</p>
      <p><b>Climb the tree.</b> A defender at its best grows into something better, up to one legend a garden. Grafts change every defender on a branch: you choose one of each two, in the Tree.</p>
      <p><b>Mix your tricks.</b> Kicks send a pest back a little less far each time, and one that has been stunned shakes off the next stun for a moment. Slow them, hurt them and hold them up by turns.</p>
      <p><b>Lend a hand.</b> While a wave plays, you have {POWER_IDS.map((p) => POWERS[p].name).join(' and ')}. Tap one, then the garden. Once a wave has all come in, you can call the next on top of it for extra coins.</p>
      <p><b>Take a gift.</b> After waves {Array.from({ length: SEASON_WAVES }, (_, i) => i + 1).filter(giftAfter).join(', ').replace(/, (\d+)$/, ' and $1')} you keep one of three gifts. They change the rules for the rest of the season, so let them change your plan.</p>
      <p><b>Mind the ground.</b> Rock and ponds stand in the way. Mud slows pests that walk. Rich soil reaches further. Water defenders beside a pond strike {SIEGE.pondBoost}× as hard. A rabbit hole drops a pest out of its partner.</p>
      <p><b>Spend or save.</b> Coins you keep through a wave earn interest. Beehives make coins and never strike. The Shed sells improvements for the season.</p>
      <p><b>Aim for medals.</b> Hold a garden at any of its four levels for that level's medal, and lose no seedling for a gold one. Each wave held scores {SIEGE.wavePoints}. A season won adds {SIEGE.seedlingPoints} for every seedling left and 1 for every coin kept, and harder levels score more.</p>
    </div>
  );
}

/** One pest, up close: opened from the dock when it's new. */
export function SiegePest({ id }: { id: PestId }) {
  return <><div class="sheet-head"><h2>{PESTS[id].name}</h2><Close /></div><ul class="gs-entries"><PestCard id={id} /></ul></>;
}

/** The piece in hand, up close: its numbers, and everything that changes them. */
export function SiegePiece({ id }: { id: number }) {
  const s = siege.value, p = s?.placed.find((x) => x.id === id);
  if (!s || !p) return null;
  const d = DEFENDERS[p.kind], st = statsOf(s, p), rank = s.placed.filter((q) => (q.dealt ?? 0) > (p.dealt ?? 0)).length + 1;
  return (
    <>
      <div class="sheet-head"><h2>{d.name}{maxLevel(p.kind) ? <span class="gs-stars" aria-label={`Level ${p.level + 1}`}>{'★'.repeat(p.level + 1)}</span> : null}</h2><Close /></div>
      <div class="gs-piece"><Portrait id={p.kind} size={92} level={p.level} /><p>{d.text} <span class="muted">{tierName(p.kind)}.</span></p></div>
      <StatTags st={st} kind={p.kind} all />
      {st.bonuses.length ? <ul class="gs-bonuses">{st.bonuses.map((b, i) => <li key={i}><span>{b.label}</span><b>{b.value}</b></li>)}</ul> : p.kind !== 'hive' ? <p class="muted-sm">Nothing changes its numbers yet. {folkOf(s).rule.name === 'Companions' ? 'A different element beside it' : 'Your folk\'s own rule'}, rich soil, a graft or the Shed would.</p> : null}
      {p.dealt !== undefined && p.kind !== 'hive' ? <p><b>{p.dealt}</b> harm in the last wave{p.dealt ? `, ${rank === 1 ? 'the most' : `number ${rank}`} in the garden` : ''}. <b>{p.stopped ?? 0}</b> pests stopped this season.</p> : null}
    </>
  );
}

/** Every wave still to come, bosses and gifts marked. */
export function SiegeWaves() {
  const s = siege.value;
  if (!s) return null;
  const from = playing.value ? s.wave + 1 : s.wave, to = s.endless ? from + 9 : SEASON_WAVES;
  return (
    <>
      <div class="sheet-head"><h2>Waves to come</h2><Close /></div>
      <p class="muted-sm">Every season has its own waves, and nothing about them is hidden. Plan for what you can't stop yet.</p>
      <ol class="gs-waves">
        {Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).map((w) => {
          const kinds = waveKinds(s, w), boss = kinds.some((k) => PESTS[k.kind].boss);
          return (
            <li key={w} class={`${boss ? 'boss' : ''}${w === s.wave ? ' next' : ''}`}>
              <span class="gs-waves-n">{w}{isNight(s, w) ? <Icon name="moon" class="ico" /> : null}</span>
              <span class="gs-waves-k">{kinds.map((k) => <span key={k.kind}><Portrait id={k.kind} size={32} />{k.count}<small>{k.count === 1 ? PESTS[k.kind].name.toLowerCase() : PESTS[k.kind].plural}{k.giants ? `, ${k.giants} ${k.giants === 1 ? 'giant' : 'giants'}` : ''}</small></span>)}</span>
              {isNight(s, w) ? <span class="sr-only">At night. </span> : null}
              {giftAfter(w) && w < to ? <span class="gs-waves-gift"><Icon name="gift" class="ico" /> A gift after</span> : null}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** The Shed: improvements for the season, bought in ranks, and what the garden brings in. */
export function ShedList({ s }: { s: SiegeState }) {
  const inc = income(s), hives = s.placed.filter((p) => p.kind === 'hive').length;
  return (
    <>
      <ul class="gs-income">
        <li><Icon name="trophy" class="ico" /><span>For holding wave {s.wave}</span><b>+{bonusOf(s.wave)}</b></li>
        <li><Icon name="interest" class="ico" /><span>Interest: {Math.round(inc.rate * 100)}% of coins kept, up to {inc.cap}{inc.interest < inc.cap ? <small> ({Math.ceil(inc.cap / inc.rate)} coins earn it all)</small> : null}</span><b>+{inc.interest}</b></li>
        <li><Icon name="honey" class="ico" /><span>{hives ? `Honey from ${hives} ${hives === 1 ? 'beehive' : 'beehives'}` : `Honey: grow a beehive for ${coinWord(costOf('hive', 0, s))}`}</span><b>+{inc.honey}</b></li>
      </ul>
      <ul class="gs-shed">
        {SHED_IDS.map((id) => {
          const item = SHED[id], rank = s.shed[id], price = improvePrice(s, id);
          return (
            <li key={id} class={price === null ? 'done' : ''}>
              <span class="gs-shed-art"><Icon name={SHED_ICON[id]} class="ico" /></span>
              <span class="gs-shed-text"><b>{item.name}</b> {item.text}
                <span class="gs-shed-rank">Now {item.ranks[rank]}{price !== null ? `. Next, ${item.ranks[rank + 1]}` : ''}.</span>
                <span class="gs-pips" aria-label={`Rank ${rank} of ${item.costs.length}`}>{item.costs.map((_, i) => <i key={i} class={i < rank ? 'on' : ''} />)}</span></span>
              {price === null ? <Icon name="check" class="ico gs-shed-done" />
                : <button class="gs-buy" aria-label={`${item.name}: buy rank ${rank + 1} for ${coinWord(price)}`} disabled={s.coins < price || !!playing.value} onClick={() => improveShed(id)}><Icon name="gold" class="ico" />{price}</button>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** The season's own menu: where you are, your gifts, the guide, sound, starting over. */
export function SiegeMenuSheet() {
  const s = siege.value, [sure, setSure] = useState(false);
  if (!s) return null;
  const skill = skillById(s.skill);
  return (
    <>
      <div class="sheet-head"><h2>{mapById(s.map).name}</h2><Close /></div>
      <p class="gs-menu-line"><b>{skill.name}</b>{s.day ? ', the season of the day' : ''}. {skill.rules.join('. ')}. The season is saved as you play.</p>
      {s.gifts.length ? <><div class="section-label">Your gifts</div><ul class="gs-kept">{s.gifts.map((g) => <li key={g}><Icon name={GIFT_ICON[g]} class="ico" /><span><b>{GIFTS[g].name}</b> {GIFTS[g].text}</span></li>)}</ul></> : null}
      <div class="gs-menu-btns">
        <button class="btn" onClick={() => (sheet.value = { kind: 'siege-guide', tab: 'defenders' })}><Icon name="guide" />Field guide</button>
        <button class="btn" aria-pressed={settings.value.sound} onClick={() => { const v = !settings.value.sound; setSetting('sound', v); if (v) { unlockAudio(); play('seal'); } }}><Icon name="sound" />Sound {settings.value.sound ? 'on' : 'off'}</button>
        <button class="btn" onClick={() => (sheet.value = { kind: 'menu' })}><Icon name="menu" />Look and settings</button>
        <button class="btn" onClick={() => (screen.value = 'siegemaps')}><Icon name="gardens" />Other gardens</button>
        <button class={`btn${sure ? ' danger' : ''}`} onClick={() => { if (!sure) { setSure(true); return; } startOver(); sheet.value = null; }}><Icon name="undo" />{sure ? 'Tap again to give up this season' : `Start over in ${theGarden(mapById(s.map).name)}`}</button>
      </div>
    </>
  );
}

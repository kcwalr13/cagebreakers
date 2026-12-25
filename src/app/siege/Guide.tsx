/**
 * Garden Siege's sheets: the field guide (how it's played, every defender and how each grows, every pest
 * and what stops it), one piece up close, the waves to come, the Shed, and the season's menu.
 */
import { useState } from 'preact/hooks';
import {
  DEFENDERS, type DefenderId, GIFTS, type Moves, PESTS, type PestId, POWERS, POWER_IDS, SEASON_WAVES, SHED, SHED_IDS, SIEGE, type ShedId, skillById,
} from '../../content/siege';
import { BRANCHES, FOLK, FOLK_IDS, type FolkId } from '../../content/siege-folk';
import { KEEPER, KEEPERS } from '../../content/keepers';
import { num, pct, secs } from '../../content/siege-text';
import { mapById } from '../../content/siege-maps';
import { type SiegeState, bonusOf, costOf, folkOf, improvePrice, maxLevel } from '../../core/siege/run';
import { biteOf, giftAfter } from '../../core/siege/sim';
import { isNight, statsOf } from '../../core/siege/stats';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { screen, sheet } from '../nav';
import { setSetting, settings } from '../settings';
import { play, unlockAudio } from '../sound';
import { AirBadge, StatBlock, income, reaches } from './Dock';
import { GIFT_ICON } from './Overlays';
import { KeeperGuide } from './Keeper';
import { Portrait, coinWord, theGarden, waveKinds } from './Portrait';
import { GraftList, NodeCard, TreeHint, TreePicture } from './Tree';
import { soft, tierName } from './words';
import { improveShed, playing, siege, siegeBook, startOver } from './state';

const Close = () => <button class="icon-btn" onClick={() => (sheet.value = null)} aria-label="Close"><Icon name="close" /></button>;
const SHED_ICON: Record<ShedId, IconName> = { compost: 'compost', thorns: 'thorns', frame: 'frame', can: 'can' };

const PEST_ORDER: PestId[] = ['slug', 'snail', 'aphids', 'aphid', 'moth', 'beetle', 'grasshopper', 'caterpillar', 'shieldbug', 'mole', 'wasp', 'greatSnail', 'stagBeetle', 'waspQueen'];

/** How a pest gets about, in the same words as what defenders can hit. */
const MOVES: Record<Moves, string> = { walks: 'Ground', flies: 'Air', hops: 'Ground, jumps', digs: 'Underground' };

function PestCard({ id }: { id: PestId }) {
  const p = PESTS[id], met = siegeBook.value.met.includes(id);
  return (
    <li class={`gs-entry${p.boss ? ' boss' : ''}`}>
      <span class="gs-entry-art"><Portrait id={id} size={56} /></span>
      <span class="gs-entry-text">
        <b>{p.name}</b>{met ? null : <span class="gs-new">New</span>} {p.text}
        <span class="gs-tags"><span class={`gs-hits${p.moves === 'flies' ? ' air' : ''}`}>{MOVES[p.moves]}</span><span><b>{num(p.hp)}</b> health</span><span>{p.speed >= 1.3 ? 'Fast' : p.speed <= 0.65 ? 'Slow' : 'Normal speed'}</span>{p.armour ? <span class="t">{p.armour} armor</span> : null}<span>Eats <b>{biteOf(id)}</b> {biteOf(id) === 1 ? 'seedling' : 'seedlings'}</span><span>{p.bounty ? <><b>{p.bounty}</b> {p.bounty === 1 ? 'coin' : 'coins'}</> : 'No coins'}</span></span>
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
      <div class="gs-folkseg" role="group" aria-label="Team">
        {FOLK_IDS.map((f) => <button key={f} aria-pressed={id === f} onClick={() => { setId(f); pick(null); }}><Portrait id={BRANCHES[FOLK[f].branches[0]!].defender} size={34} level={1} /><small>{soft(FOLK[f].name.replace('The ', '').replace(' Garden', ''))}</small></button>)}
      </div>
      <p>{folk.text} {folk.keeper ? `${KEEPERS[folk.keeper].name}'s team.` : 'Works with any keeper.'}</p>
      <p class="gs-rule"><b>{folk.rule.name}:</b> {folk.rule.text}</p>
      <TreePicture folk={folk} s={now} on={on} pick={(k) => pick(on === k ? null : k)} />
      {on ? <NodeCard k={on} s={now} /> : <TreeHint folk={folk} />}
      <h3 class="gs-h3">Branch upgrades</h3>
      <p class="muted-sm">Buy these during a game. Pick one from each pair.</p>
      <GraftList folk={folk} s={null} />
      <h3 class="gs-h3">For every team</h3>
      <ul class="gs-entries">
        <li class="gs-entry el-none"><span class="gs-entry-art"><Portrait id="bramble" size={56} /></span><span class="gs-entry-text"><b>Bramble</b> <small>Every defender starts as one</small><br />{DEFENDERS.bramble.text}</span></li>
        <li class="gs-entry el-hive"><span class="gs-entry-art"><Portrait id="hive" size={56} /></span><span class="gs-entry-text"><b>Beehive</b> <small>Any team</small><br />{DEFENDERS.hive.text}<span class="gs-tags">{DEFENDERS.hive.levels.map((l, i) => <span key={i}>Level {i + 1}: <b>{l.honey}</b> coins per wave</span>)}</span></span></li>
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
      <div class="sheet-head"><h2>Guide</h2><Close /></div>
      <div class="seg" role="group" aria-label="Guide">
        {([['defenders', 'Defenders'], ['keepers', 'Keepers'], ['pests', 'Pests'], ['how', 'Rules']] as const).map(([t, name]) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{name}</button>)}
      </div>
      {tab === 'how' ? <HowTo /> : tab === 'keepers' ? <KeeperGuide /> : tab === 'pests' ? (
        <ul class="gs-entries">{PEST_ORDER.map((id) => <PestCard key={id} id={id} />)}</ul>
      ) : <DefenderGuide />}
    </>
  );
}

/** The rules: short sections, the most needed first, and what every term means at the end. */
function HowTo() {
  const gifts = Array.from({ length: SEASON_WAVES }, (_, i) => i + 1).filter(giftAfter).join(', ').replace(/, (\d+)$/, ' and $1');
  return (
    <div class="gs-how">
      <h3>Goal</h3>
      <p>Pests come in at the entrance and head for your seedlings. Each pest that gets there eats at least one. Survive {SEASON_WAVES} waves with at least one seedling left to win.</p>
      <h3>Build a maze</h3>
      <p>Drag across the lawn to plant brambles. Pests take the shortest open path, so walls make them walk farther and give your defenders more time to attack. You can't block the path completely.</p>
      <h3>Add defenders</h3>
      <ul>
        <li>Pick a defender at the bottom of the screen, then tap a tile. Or tap a bramble to see what it can become.</li>
        <li>Tap a defender to upgrade it, sell it, or choose which pest it targets.</li>
        <li>Defenders go up to level 3. After that they can grow into stronger ones. See the Tree.</li>
        <li>Undo takes back anything you've done since the last wave.</li>
      </ul>
      <h3>Pick good spots</h3>
      <ul>
        <li>Tap a bramble, then hold a defender's card to see how many path tiles would be in range from there. More is better.</li>
        <li>Rich soil and tiles next to a pond make defenders much stronger.</li>
        <li>Your team's bonus often depends on who is next to whom.</li>
      </ul>
      <h3>Ground and air</h3>
      <p>Every defender is marked <b>Ground</b> or <b>Ground &amp; air</b>. Only <b>Ground &amp; air</b> defenders can hit flying pests. Look for the <AirBadge /> wing.</p>
      <p>Flying pests go straight over your maze and moles dig straight under it, but both move {pct(1 - SIEGE.crossing)} slower across anything you've planted. A moth that comes out of a caterpillar sits on the ground for {secs(SIEGE.takeOff)} first, and any defender can hit it there.</p>
      <h3>Your keeper</h3>
      <ul>
        <li>Your keeper is a hero who fights with your defenders. Tap them, then tap a tile to move them. During a wave, just tap where you want them to go.</li>
        <li>Most keepers can block pests by standing on the path. If they run out of health, they rest for {KEEPER.rest} seconds.</li>
        <li>They gain XP when pests are defeated, most of all near them. At each new level you choose one of two skills.</li>
        <li>Each has an ability you can use during a wave.</li>
        <li>Pests get tougher faster than your keeper does. Late waves are won by your maze and defenders, with your keeper helping.</li>
      </ul>
      <h3>Your team</h3>
      <p>Each keeper has a team of their own, and the Wild Garden works with any keeper. Every team has its own defenders and its own bonus.</p>
      <h3>During a wave</h3>
      <p>Tap {POWER_IDS.map((p) => POWERS[p].name).join(' or ')}, then tap the garden to use it. Once every pest in a wave has appeared, you can start the next wave early for extra coins.</p>
      <h3>Coins</h3>
      <ul>
        <li>You earn coins for defeating pests and clearing waves.</li>
        <li>Unspent coins earn interest after each wave.</li>
        <li>Beehives earn coins every wave but don't attack.</li>
        <li>The Shed sells upgrades for your whole garden.</li>
      </ul>
      <h3>Gifts</h3>
      <p>After waves {gifts} you choose one of three gifts. It lasts for the rest of the game.</p>
      <h3>Terrain</h3>
      <ul>
        <li><b>Rocks and ponds</b> block ground pests. You can't plant on them.</li>
        <li><b>Mud</b> slows ground pests by {pct(1 - SIEGE.mudSlow)}. You can't plant in it.</li>
        <li><b>Rich soil</b> gives a defender +{SIEGE.richReach} range and +{pct(SIEGE.richHarm - 1)} damage. Save it for your best ones.</li>
        <li><b>Next to a pond</b>, water defenders get +{pct(SIEGE.pondBoost - 1)} damage.</li>
        <li><b>Rabbit holes</b> send a pest to the hole with the same color flag. Each pest uses a pair once. If your walls leave no way to walk out, pests look for a hole that gets them to the exit.</li>
      </ul>
      <h3>Score and medals</h3>
      <p>You get {SIEGE.wavePoints} points per wave survived. A win adds {SIEGE.seedlingPoints} per seedling left and 1 per coin left, and harder levels multiply your score. Win a garden for its medal, or win without losing a seedling for gold.</p>
      <h3>What the words mean</h3>
      <dl class="gs-terms">
        {TERMS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
      </dl>
    </div>
  );
}
/** Every term an ability uses, in the order a player is likely to meet them. */
const TERMS: readonly (readonly [string, string])[] = [
  ['Range', 'How far a defender can attack, in tiles.'],
  ['Attacks/s', 'How many times it attacks each second.'],
  ['Armor', 'Blocks that much damage from every hit.'],
  ['Ignores armor', 'Deals full damage, whatever armor the pest has.'],
  ['Splash', 'Also hits pests close to the target.'],
  ['Chains', `Jumps from the target to another pest nearby. Each jump deals ${pct(SIEGE.leapKeeps)} of the last one's damage.`],
  ['Slow', 'The pest moves slower for a while. Slows don\'t stack: the strongest one counts.'],
  ['Stun', `The pest stops for a moment, then can't be stunned again for ${secs(SIEGE.stunRest)}. Bosses are stunned for ${pct(SIEGE.stunBoss)} as long.`],
  ['Knockback', 'Pushes a pest back along the path. Each push on the same pest is weaker, and giants and bosses barely move.'],
  ['Poison', `Deals a share of the pest's max health each second. Bosses take ${pct(SIEGE.venomBoss)} of it.`],
  ['Weaken', 'The pest takes more damage from everything. The strongest one counts.'],
  ['Block', 'A keeper stops the pest from moving while they fight it. Bosses can\'t be blocked, only slowed.'],
  ['Giant', `A bigger pest with ${SIEGE.giant.hp}× health.`],
];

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
      <StatBlock kind={p.kind} st={st} level={p.level} />
      {p.kind === 'hive' ? null : <p>{reaches(s, p.cell, st.range)}. The more there are, the longer it gets to attack.</p>}
      {st.bonuses.length ? <><h3 class="gs-h3">Active bonuses</h3><ul class="gs-bonuses">{st.bonuses.map((b, i) => <li key={i}><span>{b.label}</span><b>{b.value}</b></li>)}</ul><p class="muted-sm">Already included in the stats above.</p></> : p.kind !== 'hive' && p.kind !== 'bramble' ? <p class="muted-sm">No bonuses yet. {folkOf(s).rule.name}, rich soil, branch upgrades, the Shed and gifts can all add some.</p> : null}
      {p.dealt !== undefined && p.kind !== 'hive' ? <p>Last wave: <b>{p.dealt}</b> damage{p.dealt ? ` (#${rank} in your garden)` : ''}. This game: <b>{p.stopped ?? 0}</b> pests defeated.</p> : null}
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
      <div class="sheet-head"><h2>Upcoming waves</h2><Close /></div>
      <p class="muted-sm">Every wave in this game, so you can plan ahead. Flying pests are marked Air: they go over your maze, so you need defenders that can hit them.</p>
      <ol class="gs-waves">
        {Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).map((w) => {
          const kinds = waveKinds(s, w), boss = kinds.some((k) => PESTS[k.kind].boss);
          return (
            <li key={w} class={`${boss ? 'boss' : ''}${w === s.wave ? ' next' : ''}`}>
              <span class="gs-waves-n">{w}{isNight(s, w) ? <Icon name="moon" class="ico" /> : null}</span>
              <span class="gs-waves-k">{kinds.map((k) => <span key={k.kind}><Portrait id={k.kind} size={32} />{k.count}<small>{k.count === 1 ? PESTS[k.kind].name.toLowerCase() : PESTS[k.kind].plural}{k.giants ? `, ${k.giants} ${k.giants === 1 ? 'giant' : 'giants'}` : ''}</small>{PESTS[k.kind].moves === 'flies' ? <i class="gs-airtag">Air</i> : null}</span>)}</span>
              {isNight(s, w) ? <span class="sr-only">Night wave. </span> : null}
              {giftAfter(w) && w < to ? <span class="gs-waves-gift"><Icon name="gift" class="ico" /> Gift after this wave</span> : null}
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
        <li><Icon name="trophy" class="ico" /><span>Clearing wave {s.wave}</span><b>+{bonusOf(s.wave)}</b></li>
        <li><Icon name="interest" class="ico" /><span>Interest: {Math.round(inc.rate * 100)}% of unspent coins, up to {inc.cap}{inc.interest < inc.cap ? <small> (save {Math.ceil(inc.cap / inc.rate)} for the max)</small> : null}</span><b>+{inc.interest}</b></li>
        <li><Icon name="honey" class="ico" /><span>{hives ? `${hives} ${hives === 1 ? 'beehive' : 'beehives'}` : `Beehives: none yet. The first costs ${coinWord(costOf('hive', 0, s))}`}</span><b>+{inc.honey}</b></li>
      </ul>
      <ul class="gs-shed">
        {SHED_IDS.map((id) => {
          const item = SHED[id], rank = s.shed[id], price = improvePrice(s, id);
          return (
            <li key={id} class={price === null ? 'done' : ''}>
              <span class="gs-shed-art"><Icon name={SHED_ICON[id]} class="ico" /></span>
              <span class="gs-shed-text"><b>{item.name}</b> {item.text}
                <span class="gs-shed-rank">Now: {item.ranks[rank]}{price !== null ? <><br />Next: {item.ranks[rank + 1]}</> : ' (max)'}</span>
                <span class="gs-pips" aria-label={`Level ${rank} of ${item.costs.length}`}>{item.costs.map((_, i) => <i key={i} class={i < rank ? 'on' : ''} />)}</span></span>
              {price === null ? <Icon name="check" class="ico gs-shed-done" />
                : <button class="gs-buy" aria-label={`${item.name}: buy level ${rank + 1} for ${coinWord(price)}`} disabled={s.coins < price || !!playing.value} onClick={() => improveShed(id)}><Icon name="gold" class="ico" />{price}</button>}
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
      <p class="gs-menu-line"><b>{skill.name}</b>{s.day ? ', Daily Siege' : ''}. {skill.rules.join('. ')}. Your game saves automatically.</p>
      {s.gifts.length ? <><div class="section-label">Your gifts</div><ul class="gs-kept">{s.gifts.map((g) => <li key={g}><Icon name={GIFT_ICON[g]} class="ico" /><span><b>{GIFTS[g].name}</b> {GIFTS[g].text}</span></li>)}</ul></> : null}
      <div class="gs-menu-btns">
        <button class="btn" onClick={() => (sheet.value = { kind: 'siege-guide', tab: 'defenders' })}><Icon name="guide" />Guide</button>
        <button class="btn" aria-pressed={settings.value.sound} onClick={() => { const v = !settings.value.sound; setSetting('sound', v); if (v) { unlockAudio(); play('seal'); } }}><Icon name="sound" />Sound {settings.value.sound ? 'on' : 'off'}</button>
        <button class="btn" onClick={() => (sheet.value = { kind: 'menu' })}><Icon name="menu" />Settings</button>
        <button class="btn" onClick={() => (screen.value = 'siegemaps')}><Icon name="gardens" />Other gardens</button>
        <button class={`btn${sure ? ' danger' : ''}`} onClick={() => { if (!sure) { setSure(true); return; } startOver(); sheet.value = null; }}><Icon name="undo" />{sure ? 'Tap again to restart' : 'Restart this garden'}</button>
      </div>
    </>
  );
}

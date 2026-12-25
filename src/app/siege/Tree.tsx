/**
 * Who defends the garden, and their tree: the choice of folk at the start of a season, the tree itself
 * (every defender and what it grows into, up to the legend, and the grafts on each branch), and the Shed
 * beside it.
 */
import { useState } from 'preact/hooks';
import { DEFENDERS, type DefenderId, ELDERS, GREATS, SKILLS } from '../../content/siege';
import { BRANCHES, type Branch, FOLK, FOLK_IDS, type Folk, type FolkId, GRAFTS, type Graft, graftsOf } from '../../content/siege-folk';
import { KEEPERS } from '../../content/keepers';
import { type SiegeState, folkOf, graftAt, graftBlocker, graftPrice, hybridOf, unlockPrice } from '../../core/siege/run';
import { strikeOf } from '../../core/siege/stats';
import { Icon } from '../Icon';
import { sheet } from '../nav';
import { ShedList } from './Guide';
import { Portrait, coinWord } from './Portrait';
import { chooseFolk, playing, putOnGraft, siege, siegeBook, treeTab, unlockElement } from './state';
import { AirBadge, StatBlock } from './Dock';
import { graftIcon, soft, tierName } from './words';

/** A folk's defenders by their place in its tree. */
export function treeOf(folk: Folk): { starts: DefenderId[]; grown: DefenderId[][]; greats: DefenderId[]; legend: DefenderId } {
  const kinds = (Object.keys(DEFENDERS) as DefenderId[]).filter((k) => DEFENDERS[k].elements.some((e) => folk.branches.includes(e)));
  const at = (tier: number, b: Branch) => kinds.filter((k) => DEFENDERS[k].tier === tier && DEFENDERS[k].elements[0] === b && DEFENDERS[k].elements.length === 1);
  return {
    starts: folk.branches.map((b) => BRANCHES[b].defender), legend: folk.legend,
    grown: folk.branches.map((b) => at(2, b)), greats: folk.id === 'wild' ? [...GREATS] : folk.branches.map((b) => at(3, b)[0]!),
  };
}

/** The keeper's own folk, or the Wild Garden. The season's second choice. */
export function FolkChoice({ s }: { s: SiegeState }) {
  if (s.folk || !s.keeper || s.elements.length || s.phase !== 'build' || s.offer || playing.value) return null;
  const k = KEEPERS[s.keeper.kind], own = FOLK_IDS.find((f) => FOLK[f].keeper === s.keeper!.kind)!;
  return (
    <div class="gs-choice" role="dialog" aria-label="Choose your team">
      <h2>Choose your team</h2>
      <p>Each team has its own defenders and its own bonus.</p>
      <div class="gs-folks">{([own, 'wild'] as const).map((id) => <FolkCard key={id} id={id} own={id === own ? k.name : null} />)}</div>
    </div>
  );
}
function FolkCard({ id, own }: { id: FolkId; own: string | null }) {
  const f = FOLK[id], t = treeOf(f), held = siegeBook.value.folk[id];
  return (
    <button class={`gs-folk f-${id}`} aria-label={`${f.name}. ${f.text} ${f.rule.name}: ${f.rule.text}`} onClick={() => chooseFolk(id)}>
      <span class="gs-folk-art" aria-hidden="true">{[...t.starts, t.greats[0]!, t.legend].slice(-5).map((k) => <Portrait key={k} id={k} size={k === t.legend ? 66 : 48} level={k === t.legend ? 2 : 1} />)}</span>
      <b>{f.name}{own ? <small> {own}’s team</small> : null}</b>
      <span class="gs-folk-text">{f.text}</span>
      <span class="gs-folk-rule"><i>{f.rule.name}:</i> {f.rule.text}</span>
      {held ? <span class="gs-keeper-held"><Icon name="medal" class="ico" />{held.held} {held.held === 1 ? 'win' : 'wins'}, hardest on {SKILLS[held.at].name}</span> : null}
    </button>
  );
}

/** A defender in the tree: grey until the garden has the branches for it, ringed once it has one growing. */
function Node({ k, s, on, pick, size = 44, elder }: { k: DefenderId; s: SiegeState | null; on: boolean; pick: (k: DefenderId) => void; size?: number; elder?: boolean }) {
  const d = DEFENDERS[k], far = !!s && !d.elements.every((e) => s.elements.includes(e)), have = s?.placed.some((p) => p.kind === k);
  return (
    <button class={`gs-node el-${d.elements[0]}${far ? ' far' : ''}${have ? ' have' : ''}${on ? ' on' : ''}${elder ? ' elder' : ''}`} aria-pressed={on} aria-label={`${d.name}: ${tierName(k)}${d.air === 'no' ? '' : ', can hit air'}${have ? ', in your garden' : ''}`} onClick={() => pick(k)}>
      <Portrait id={k} size={size} level={d.tier >= 3 ? 2 : d.tier === 2 ? 1 : 0} />{d.air !== 'no' ? <AirBadge /> : null}<small>{soft(d.name)}</small>
    </button>
  );
}

/** A folk's whole tree, growing up from its branches to its legend. */
export function TreePicture({ folk, s, on, pick }: { folk: Folk; s: SiegeState | null; on: DefenderId | null; pick: (k: DefenderId) => void }) {
  const t = treeOf(folk), node = (k: DefenderId, size?: number, elder?: boolean) => <Node key={k} k={k} s={s} on={on === k} pick={pick} {...(size ? { size } : {})} {...(elder ? { elder } : {})} />;
  return (
    <div class={`gs-tree2 n${folk.branches.length}`} role="group" aria-label={`${folk.name}'s tree`}>
      <div class="gs-tree2-top">{node(t.legend, 74)}</div>
      <div class="gs-tree2-row greats">{t.greats.map((k) => node(k, 56))}</div>
      {folk.id === 'wild' ? (
        // Two elements meet in a hybrid; an element alone, in its elder.
        <div class="gs-tree2-grid" role="group" aria-label="What two elements make">
          {folk.branches.map((a) => folk.branches.map((b) => (a === b ? node(ELDERS[a]!, 38, true) : node(hybridOf(a, b)!, 38))))}
        </div>
      ) : <div class="gs-tree2-row">{t.grown.map((pair, i) => <div key={i} class="gs-tree2-fork">{pair.map((k) => node(k))}</div>)}</div>}
      <div class="gs-tree2-row starts">{folk.branches.map((b) => <div key={b} class={`gs-tree2-start el-${b}`}><span class="gs-tree2-b">{BRANCHES[b].name}</span>{node(BRANCHES[b].defender, 48)}</div>)}</div>
    </div>
  );
}

/** How to read a tree, under it. */
export const TreeHint = ({ folk }: { folk: Folk }) => (
  <p class="muted-sm">Tap a defender to see its stats. <AirBadge /> means it can hit air. At level 3, a defender can grow into one above it.{folk.id === 'wild' ? ' Combine two elements for tier 2 and three for tier 3.' : ' Tier 3 needs a second branch unlocked.'} You can have one of each tier 3 defender, and one legend.</p>
);

/** What's known of a defender: what it does at its first level and its best, with the season's grafts on. */
export function NodeCard({ k, s }: { k: DefenderId; s: SiegeState | null }) {
  const d = DEFENDERS[k], grafts = s?.grafts ?? [], a = strikeOf(k, 0, grafts), b = strikeOf(k, d.levels.length - 1, grafts);
  const e = d.elements[0], price = s ? unlockPrice(s) : null, shut = !!s && !!e && d.tier === 1 && folkOf(s).branches.includes(e) && !s.elements.includes(e);
  return (
    <div class={`gs-nodecard el-${e}`} role="status">
      <Portrait id={k} size={64} level={d.tier >= 2 ? 2 : 1} />
      <div><b>{d.name}</b> <small>{tierName(k)}</small><p>{d.text}</p>
        <p class="gs-cost">Costs {coinWord(d.levels[0]!.cost)}{d.tier > 1 ? ', grown from a level 3 defender below it' : ''}.</p>
        {shut && price !== null ? <button class="btn primary" disabled={!!playing.value || s!.coins < price} onClick={() => unlockElement(e!)}>Unlock {BRANCHES[e!].name.toLowerCase()}{price ? `, ${coinWord(price)}` : ''}</button> : null}
      </div>
      <StatBlock kind={k} st={a} best={b} />
    </div>
  );
}

function GraftButton({ g, s }: { g: Graft; s: SiegeState | null }) {
  const has = s ? graftAt(s, g.branch, g.tier) : null, mine = has?.id === g.id, why = s ? graftBlocker(s, g) : null, price = s ? graftPrice(s, g.tier) : 0;
  const inner = <><Icon name={graftIcon(g.id)} class="ico" /><b>{g.name}</b><span>{g.text}</span></>;
  if (!s) return <div class="gs-graft">{inner}</div>;
  return (
    <button class={`gs-graft${mine ? ' mine' : has ? ' other' : ''}${why && !has ? ' shut' : ''}`} aria-label={`${g.name}: ${g.text} ${mine ? 'Bought' : has ? 'Not available' : coinWord(price)}`} disabled={!!has || !!playing.value} aria-disabled={!!why || undefined} onClick={() => putOnGraft(g.id)}>
      {inner}{mine ? <i class="gs-graft-on"><Icon name="check" class="ico" />Bought</i> : has ? null : <i class={`gs-coin${s.coins < price ? ' poor' : ''}`}><Icon name="gold" class="ico" />{price}</i>}
    </button>
  );
}
/** Each branch's two grafts, a choice of two at each. */
export function GraftList({ folk, s }: { folk: Folk; s: SiegeState | null }) {
  return (
    <div class="gs-grafts">
      {folk.branches.map((b) => {
        const shut = !!s && !s.elements.includes(b);
        return (
          <section key={b} class={`gs-graftset el-${b}${shut ? ' shut' : ''}`} aria-label={`${BRANCHES[b].name} upgrades`}>
            <h3><Portrait id={BRANCHES[b].defender} size={30} />{BRANCHES[b].name}<small>{shut ? 'Locked' : BRANCHES[b].text}</small></h3>
            {([0, 1] as const).map((tier) => <div key={tier} class="gs-graftpair"><span class="gs-graftpair-n">{tier + 1}</span>{graftsOf(b, tier).map((g) => <GraftButton key={g.id} g={g} s={s} />)}</div>)}
          </section>
        );
      })}
    </div>
  );
}

/** Whether there's a graft the garden could put on now. */
export const canGraft = (s: SiegeState) => GRAFTS.some((g) => folkOf(s).branches.includes(g.branch) && s.placed.some((p) => DEFENDERS[p.kind].elements.includes(g.branch)) && !graftBlocker(s, g));

/** The season's tree, and the Shed beside it. */
export function SiegeTree() {
  const s = siege.value, [on, pick] = useState<DefenderId | null>(null);
  if (!s) return null;
  const folk = folkOf(s), tab = treeTab.value;
  return (
    <>
      <div class="sheet-head"><h2>{tab === 'tree' ? folk.name : 'The Shed'}</h2><span class="gs-stat coins"><Icon name="gold" class="ico gold" /><b>{s.coins}</b></span><button class="icon-btn" onClick={() => (sheet.value = null)} aria-label="Close"><Icon name="close" /></button></div>
      <div class="seg" role="group" aria-label="Tree or Shed">{([['tree', 'Tree'], ['shed', 'Shed']] as const).map(([t, name]) => <button key={t} aria-pressed={tab === t} onClick={() => (treeTab.value = t)}>{name}</button>)}</div>
      {tab === 'shed' ? <ShedList s={s} /> : (
        <>
          <p class="gs-rule"><b>{folk.rule.name}:</b> {folk.rule.text}</p>
          <TreePicture folk={folk} s={s} on={on} pick={(k) => pick(on === k ? null : k)} />
          {on ? <NodeCard k={on} s={s} /> : <TreeHint folk={folk} />}
          <h3 class="gs-h3">Branch upgrades</h3>
          <p class="muted-sm">Each one applies to every defender on its branch for the rest of the game. Pick one from each pair.</p>
          <GraftList folk={folk} s={s} />
        </>
      )}
    </>
  );
}

/**
 * Around the garden: the top bar, and the dock under the thumb. The dock keeps one height whatever it
 * shows (what to plant, what's in hand, or the wave's controls), so the garden never jumps.
 */
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import {
  AIMS, type Aim, DEFENDERS, type DefenderId, PESTS, POWERS, POWER_IDS, SEASON_WAVES, SHED_EFFECT, SHED_IDS, SIEGE,
} from '../../content/siege';
import { type Placed, type SiegeState, costOf, folkOf, growthsOf, honeyOf, improvePrice, interestOn, maxLevel, pathWithin, refundOf, unlockPrice } from '../../core/siege/run';
import { fieldOf } from '../../core/siege/field';
import { type Stats, type Strike, isNight, statsOf } from '../../core/siege/stats';
import { Icon } from '../Icon';
import { goBack, sheet } from '../nav';
import { toggleZoom, zoomUseful } from './Board';
import { KEEPERS } from '../../content/keepers';
import { BRANCHES } from '../../content/siege-folk';
import { choiceOf, levelOf, traitsOf } from '../../core/siege/keeper';
import { KeeperButton, KeeperTags } from './Keeper';
import { Portrait, coinWord, waveKinds } from './Portrait';
import { canGraft } from './Tree';
import { num, pct, rate, targetsWord } from '../../content/siege-text';
import { effectsFor, ruleNow } from './words';
import {
  aimSelected, arm, arming, beginWave, brush, brushCost, callKeeper, callNext, canUndo, finishNow, fitScale, growSelected, lastWaves, leading, live, moving, newPests, paused, playing, previewing, selected, sellSelected,
  saySiege, siege, siegeMessage, speed, treeTab, undo, unlockElement, upgradeSelected, zoom,
} from './state';

export const elementClass = (k: DefenderId) => (k === 'bramble' ? 'el-none' : k === 'hive' ? 'el-hive' : `el-${DEFENDERS[k].elements[0]}`);
export const AIM_NAME: Record<Aim, string> = { first: 'First', strong: 'Strongest', last: 'Last' };

const Coin = ({ n, plus = false }: { n: number; plus?: boolean }) => <span class="gs-coin"><Icon name="gold" class="ico" />{plus ? '+' : ''}{n}</span>;

export function Hud({ s }: { s: SiegeState }) {
  const w = live.value, wave = w?.wave ?? s.wave, seedlings = w?.seedlings ?? s.seedlings, coins = w?.coins ?? s.coins, interest = interestOn(playing.value?.before ?? s);
  return (
    <header class="gs-hud">
      <button class="icon-btn" aria-label="Back to title" onClick={goBack}><Icon name="back" /></button>
      <div class="gs-wave" aria-label={s.endless ? `Wave ${wave}` : `Wave ${wave} of ${SEASON_WAVES}`}>
        <span class="gs-wave-line">Wave <b>{wave}</b>{s.endless ? null : <small> of {SEASON_WAVES}</small>}</span>
        <span class="gs-progress-row"><span class="gs-progress" aria-hidden="true"><i style={{ width: `${s.endless ? 100 : (100 * (wave - 1)) / SEASON_WAVES}%` }} /></span>{isNight(s, wave) ? <span class="gs-moon" role="img" aria-label="Night wave"><Icon name="moon" class="ico" /></span> : null}</span>
      </div>
      <span class={`gs-stat${w?.eaten ? ' hurt' : ''}`} aria-label={`${seedlings} seedlings`}><Icon name="seedling" class="ico seedling" /><b>{seedlings}</b></span>
      <span class="gs-stat coins" aria-label={`${coins} coins, +${interest} interest after this wave`}><Icon name="gold" class="ico gold" /><b>{coins}</b>{interest ? <small>+{interest}</small> : null}</span>
      <button class="icon-btn" aria-label="Game menu" onClick={() => (sheet.value = { kind: 'siege-menu' })}><Icon name="menu" /></button>
    </header>
  );
}

/** A button on the dock's middle row. Holding it down shows what it would do before it's let go. */
function Card({ kind, art, name, cost, sub, on, locked, disabled, label, cls = '', look, onClick }: {
  kind?: DefenderId; art?: ComponentChildren; name: string; cost?: ComponentChildren; sub?: string; on?: boolean; locked?: boolean; disabled?: boolean; label: string; cls?: string;
  look?: DefenderId; onClick: () => void;
}) {
  const down = useRef(0);
  const start = () => { down.current = performance.now(); if (look) previewing.value = look; };
  const stop = () => { previewing.value = null; };
  return (
    <button class={`gs-card ${kind ? elementClass(kind) : ''}${on ? ' on' : ''}${locked ? ' locked' : ''}${disabled ? ' poor' : ''} ${cls}`} aria-label={label} aria-pressed={on === undefined ? undefined : on} aria-disabled={disabled || undefined}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      // A long press only looks.
      onClick={() => { stop(); if (look && performance.now() - down.current > 420) return; onClick(); }}>
      <span class="gs-card-art">{art ?? (kind ? <Portrait id={kind} size={36} /> : null)}</span>
      {kind && DEFENDERS[kind].air !== 'no' ? <AirBadge /> : null}
      <span class={`gs-card-name${name.length > 9 ? ' long' : ''}`}>{name}</span>
      {sub ? <span class="gs-card-sub">{sub}</span> : null}
      {cost !== undefined ? <span class="gs-card-cost">{cost}</span> : null}
    </button>
  );
}

/** A small wing on every defender that can hit flying pests. */
export const AirBadge = () => <i class="gs-air" title="Can hit air"><Icon name="fly" class="ico" /></i>;

/** A defender's stats in one line for the dock: what it can hit, always first, then its numbers, then the few effects that matter most. */
export function StatTags({ st, kind, level = 0 }: { st: Stats; kind: DefenderId; level?: number }) {
  if (kind === 'hive') return null;
  return (
    <span class="gs-tags">
      <span class={`gs-hits${st.air === 'no' ? '' : ' air'}`}>{targetsWord(st.air)}</span>
      <span><b>{num(st.harm)}</b> damage</span><span><b>{num(st.range)}</b> range</span><span><b>{rate(st.every)}</b> attacks/s</span>
      {ruleNow(st).map((b) => <span key={b.label} class="t good">{b.label} {b.value.replace(' damage', '')}</span>)}
      {effectsFor(kind, level, st).slice(0, 4).map((e) => <span key={e.tag} class="t">{e.tag}</span>)}
    </span>
  );
}

/** Somewhere ordinary to stand, for showing what a defender does before it's planted. */
const plainCell = (s: SiegeState) => { const f = fieldOf(s.map); return Math.max(0, f.terrain.findIndex((t, c) => t === 'lawn' && !f.nbrs[c]!.some((n) => f.terrain[n] === 'pond'))); };

/** A defender's stats up close: the same four, in the same order, everywhere, and then what else its attacks do. Shows a range from its first level to its best when given both. */
export function StatBlock({ kind, st, level = 0, best }: { kind: DefenderId; st: Strike; level?: number; best?: Strike }) {
  if (kind === 'hive') return null;
  const span = (a: string, b: string | undefined) => (b !== undefined && b !== a ? <>{a}<i aria-label="to">→</i>{b}</> : a), end = best ?? st;
  return (
    <>
      <dl class="gs-stats">
        <div class={st.air === 'no' ? '' : 'air'}><dt>Hits</dt><dd>{targetsWord(st.air)}</dd></div>
        <div><dt>Damage</dt><dd>{span(num(st.harm), best && num(best.harm))}</dd></div>
        <div><dt>Range</dt><dd>{span(num(st.range), best && num(best.range))}</dd></div>
        <div><dt>Attacks/s</dt><dd>{span(rate(st.every), best && rate(best.every))}</dd></div>
      </dl>
      <EffectList list={effectsFor(kind, best ? DEFENDERS[kind].levels.length - 1 : level, end)} note={best ? 'At level 3:' : undefined} />
    </>
  );
}
export const EffectList = ({ list, note }: { list: { text: string }[]; note?: string | undefined }) =>
  (list.length ? <>{note ? <p class="gs-effects-note">{note}</p> : null}<ul class="gs-effects">{list.map((e) => <li key={e.text}>{e.text}.</li>)}</ul></> : null);

/** How much of the path a spot gets to strike, so that good spots can be told from poor ones. */
export const reaches = (s: SiegeState, cell: number, range: number) => { const n = pathWithin(s, cell, range); return `${n} path ${n === 1 ? 'tile' : 'tiles'} in range`; };

/** The dock's top line: what just happened, what's in hand, or what to do next. */
function Info({ s, sel }: { s: SiegeState; sel: Placed | null }) {
  const m = siegeMessage.value, last = lastWaves.value, w = live.value, kind = brush.value;
  let text: ComponentChildren, cls = '', more: (() => void) | null = null;
  const preview = previewing.value;
  if (m) { text = m.text; if (m.warn) cls = ' warn'; }
  else if (w) {
    text = <>Pests: {w.coming ? <><b>{w.coming}</b> on the way, </> : null}<b>{w.about}</b> in the garden, <b>{w.stopped}</b> defeated{w.eaten ? <span class="warn">. {w.eaten} {w.eaten === 1 ? 'seedling' : 'seedlings'} lost</span> : null}</>;
  } else if (preview) {
    const d = DEFENDERS[preview], cell = sel?.cell ?? 0;
    if (preview === 'hive') text = <><span class="gs-info-name">{d.name}.</span> {d.text}</>;
    else {
      const st = statsOf({ ...s, placed: s.placed.map((p) => (p.id === sel?.id ? { ...p, kind: preview, level: 0 } : p)) }, { id: sel?.id ?? -1, kind: preview, level: 0, cell });
      text = <><span class="gs-info-one"><span class="gs-info-name">{d.name}.</span> {reaches(s, cell, st.range)}.</span><StatTags kind={preview} st={st} /></>;
    }
  } else if (moving.value !== null && sel) {
    text = <><span class="gs-info-name">{DEFENDERS[sel.kind].name}.</span> Tap any bramble to move it there for free.</>;
  } else if (leading.value && s.keeper) {
    const me = KEEPERS[s.keeper.kind];
    text = <><span class="gs-info-name">{me.name}.</span> Tap a tile to move {me.they === 'he' ? 'him' : 'her'} there.<KeeperTags t={traitsOf(s.keeper.kind, levelOf(s.keeper.learned), s.keeper.skills, s.gifts)} wings={!!me.wings} /></>;
  } else if (sel) {
    const d = DEFENDERS[sel.kind], honey = d.levels[sel.level]!.honey;
    more = () => (sheet.value = { kind: 'siege-piece', id: sel.id });
    text = <><span class="gs-info-one"><span class="gs-info-name">{d.name}.</span> {sel.kind === 'hive' ? `Earns ${honey} coins after every wave.` : sel.kind === 'bramble' ? 'Pick what it grows into:' : sel.dealt ? `Dealt ${sel.dealt} damage last wave.` : `${reaches(s, sel.cell, statsOf(s, sel).range)}.`}</span>
      <StatTags st={statsOf(s, sel)} kind={sel.kind} level={sel.level} /></>;
  } else if (kind !== 'bramble') {
    const d = DEFENDERS[kind];
    text = <>{kind === 'hive' ? <><span class="gs-info-name">{d.name}.</span> {d.text}</> : <span class="gs-info-one"><span class="gs-info-name">{d.name}.</span> {d.role}.</span>}{kind === 'hive' ? null : <StatTags kind={kind} st={statsOf({ ...s, placed: [] }, { id: -1, kind, level: 0, cell: plainCell(s) })} />}</>;
  } else if (newPests.value.length) {
    const p = PESTS[newPests.value[0]!];
    text = <><span class="gs-new">New</span> <b>{p.name}</b>: {p.text}</>;
    more = () => (sheet.value = { kind: 'siege-pest', id: p.id });
  } else if (last.length) {
    const eaten = last.reduce((n, r) => n + r.eaten, 0), coins = last.reduce((n, r) => n + r.earned + r.bonus + r.interest + r.honey, 0);
    const interest = last.reduce((n, r) => n + r.interest, 0), honey = last.reduce((n, r) => n + r.honey, 0);
    const got = Object.entries(last.reduce<Record<string, number>>((o, r) => { for (const [k, v] of Object.entries(r.got ?? {})) o[k] = (o[k] ?? 0) + v; return o; }, {})).sort((a, b) => b[1] - a[1]);
    if (eaten) cls = ' warn';
    text = <>{eaten ? <><b>{eaten} {eaten === 1 ? 'seedling' : 'seedlings'} lost</b> to {got.slice(0, 2).map(([k, n]) => `${n} ${n === 1 ? PESTS[k as keyof typeof PESTS].name.toLowerCase() : PESTS[k as keyof typeof PESTS].plural}`).join(' and ')}. </> : <><b>No seedlings lost.</b> </>}
      +{coins} coins{interest || honey ? ` (${[interest ? `${interest} from interest` : '', honey ? `${honey} from honey` : ''].filter(Boolean).join(', ')})` : ''}.</>;
  } else if (s.wave === 1 && !s.placed.length) text = 'Drag across the lawn to plant a wall of brambles. Pests take the shortest path around it.';
  else text = <>Get ready, then start the wave. {interestOn(s) ? `Unspent coins will earn ${interestOn(s)} interest.` : null}</>;
  const inner = <span class="gs-info-text">{text}</span>;
  return more && !m ? <button class={`gs-info tap${cls}`} aria-label={sel ? `More about this ${DEFENDERS[sel.kind].name.toLowerCase()}` : 'More about this pest'} onClick={more}>{inner}<span class="gs-info-more" aria-hidden="true">i</span></button>
    : <div class={`gs-info${cls}`} role="status">{inner}</div>;
}

/** What can be planted: brambles, each element's defender (or its price to unlock), and beehives. */
function Palette({ s }: { s: SiegeState }) {
  const price = unlockPrice(s), kinds: DefenderId[] = ['bramble', ...folkOf(s).branches.map((e) => BRANCHES[e].defender), 'hive'];
  const kind = brush.value, e = DEFENDERS[kind].elements[0], locked = e && !s.elements.includes(e);
  if (locked) {
    return (
      <div class="gs-cards">
        <Card kind="bramble" name="Bramble" cost={<Coin n={1} />} on={false} label="Bramble, 1 coin" onClick={() => (brush.value = 'bramble')} />
        <button class={`gs-unlock ${elementClass(kind)}`} aria-disabled={price! > s.coins || undefined} aria-label={`Unlock ${BRANCHES[e].name}, ${coinWord(price!)}`} onClick={() => unlockElement(e)}>
          <Portrait id={kind} size={44} /><span><b>Unlock {BRANCHES[e].name.toLowerCase()}</b><small>{folkOf(s).id === 'wild' ? `${DEFENDERS[kind].name}, plus new hybrids` : `${DEFENDERS[kind].name}: ${DEFENDERS[kind].role.toLowerCase()}`}</small></span><Coin n={price!} />
        </button>
      </div>
    );
  }
  return (
    <div class="gs-cards" role="group" aria-label="What to plant">
      {kinds.map((k) => {
        const el = DEFENDERS[k].elements[0], shut = !!el && !s.elements.includes(el), cost = brushCost(s, k);
        return (
          <Card key={k} kind={k} name={DEFENDERS[k].name} on={kind === k} locked={shut} disabled={!shut && s.coins < cost} cost={shut ? <span class="gs-lock"><Icon name="lock" class="ico" /></span> : <Coin n={cost} />}
            label={shut ? `${DEFENDERS[k].name}: unlock ${BRANCHES[el].name.toLowerCase()} first, ${coinWord(price ?? 0)}` : `Plant ${DEFENDERS[k].name.toLowerCase()}s, ${coinWord(cost)}`} onClick={() => { brush.value = k; siegeMessage.value = null; }} />
        );
      })}
    </div>
  );
}

/** What the piece in hand can become, how it aims, and what it sells for. */
function InHand({ s, p }: { s: SiegeState; p: Placed }) {
  const d = DEFENDERS[p.kind], top = p.level >= maxLevel(p.kind), grows = growthsOf(s, p), aim = p.aim ?? d.aim ?? 'first';
  const up = !top ? costOf(p.kind, p.level + 1, s) : 0;
  const now = statsOf(s, p), next = top ? null : statsOf({ ...s, placed: s.placed.map((q) => (q.id === p.id ? { ...q, level: q.level + 1 } : q)) }, { ...p, level: p.level + 1 });
  const honey = d.levels[p.level + 1]?.honey;
  const gains = next ? (p.kind === 'hive' ? [`${d.levels[p.level]!.honey} → ${honey} coins per wave`]
    : [num(next.harm) !== num(now.harm) && !next.patch ? `${num(now.harm)} → ${num(next.harm)} damage` : '', num(next.range) !== num(now.range) ? `${num(now.range)} → ${num(next.range)} range` : '', rate(next.every) !== rate(now.every) ? `${rate(now.every)} → ${rate(next.every)} attacks/s` : '',
      ...effectsFor(p.kind, p.level + 1, next).map((e) => e.tag).filter((t) => !effectsFor(p.kind, p.level, now).some((e) => e.tag === t))].filter(Boolean)) : [];
  const aims = p.kind !== 'bramble' && p.kind !== 'hive' && now.targets < 99;
  return (
    <div class="gs-cards" role="group" aria-label={d.name}>
      {grows.map((g) => {
        const cost = costOf(g.into, 0, s), need = g.needs[0];
        if (g.taken) return <Card key={g.into} kind={g.into} name={DEFENDERS[g.into].name} look={g.into} locked cost={<span class="gs-lock">Max 1</span>} label={`${DEFENDERS[g.into].name}: you can only have one`} onClick={() => saySiege(`You can only have one ${DEFENDERS[g.into].name}.`, true)} />;
        return g.open
          ? <Card key={g.into} kind={g.into} name={DEFENDERS[g.into].name} look={g.into} cost={<Coin n={cost} />} disabled={s.coins < cost} label={`Grow into ${DEFENDERS[g.into].name}, ${coinWord(cost)}`} onClick={() => growSelected(g.into)} />
          : <Card key={g.into} kind={g.into} name={DEFENDERS[g.into].name} look={g.into} locked cost={<span class="gs-lock"><Icon name="lock" class="ico" />{g.lock}</span>} label={`${DEFENDERS[g.into].name}: unlock ${BRANCHES[need!].name.toLowerCase()} first`} onClick={() => { selected.value = null; brush.value = BRANCHES[need!].defender; }} />;
      })}
      {!top ? (
        <button class={`gs-upgrade${s.coins < up ? ' poor' : ''}`} aria-disabled={s.coins < up || undefined} aria-label={`Upgrade, ${coinWord(up)}`} onClick={upgradeSelected}>
          <span class="gs-up-art"><Portrait id={p.kind} size={42} level={p.level + 1} /></span>
          <span class="gs-up-text"><b>Upgrade</b><small>{gains.slice(0, 3).join(', ')}</small></span><Coin n={up} />
        </button>
      ) : null}
      {aims ? <Card name="Target" sub={AIM_NAME[aim]} art={<Icon name="aim" class="ico big" />} label={`Targets the ${AIM_NAME[aim].toLowerCase()} pest. Tap to change`} cls="plain" onClick={() => aimSelected(AIMS[(AIMS.indexOf(aim) + 1) % AIMS.length]!)} /> : null}
      {folkOf(s).id === 'flock' && d.elements.length ? <Card name="Move" sub="Free" art={<Icon name="fly" class="ico big" />} label={`Move this ${d.name.toLowerCase()} to another bramble for free`} cls="plain" on={moving.value === p.id} onClick={() => { moving.value = moving.value === p.id ? null : p.id; siegeMessage.value = null; }} /> : null}
      <Card name={p.kind === 'bramble' ? 'Dig up' : 'Sell'} art={<Icon name="remove" class="ico big" />} cost={refundOf(p, s) ? <Coin n={refundOf(p, s)} plus /> : undefined} cls="plain" label={`${p.kind === 'bramble' ? 'Dig up' : 'Sell'}${refundOf(p, s) ? ` for ${coinWord(refundOf(p, s))}` : ''}`} onClick={sellSelected} />
    </div>
  );
}

/** The keeper in hand: a way to their page, and out. */
function Leading({ s }: { s: SiegeState }) {
  const k = s.keeper!, me = KEEPERS[k.kind], choice = choiceOf(k);
  return (
    <div class="gs-cards" role="group" aria-label={me.name}>
      <button class={`gs-upgrade k-${k.kind}`} aria-label={`${me.name}'s skills`} onClick={() => { leading.value = false; sheet.value = { kind: 'siege-keeper' }; }}>
        <span class="gs-up-art"><Portrait id={k.kind} size={56} /></span><span class="gs-up-text"><b>Level {levelOf(k.learned)}</b><small>{choice ? 'New skill to choose' : k.skills.length ? `${k.skills.length} ${k.skills.length === 1 ? 'skill' : 'skills'} learned` : 'See stats and skills'}</small></span>
      </button>
      <Card name="Cancel" art={<Icon name="close" class="ico big" />} cls="plain" label={`Leave ${me.name} where ${me.they} is`} onClick={() => (leading.value = false)} />
    </div>
  );
}

/** Between waves: the Shed, the field guide, what's coming, and the button that sends for it. */
function Actions({ s }: { s: SiegeState }) {
  const kinds = waveKinds(s, s.wave), affordable = SHED_IDS.some((id) => { const c = improvePrice(s, id); return c !== null && c <= s.coins; });
  const boss = kinds.some((k) => PESTS[k.kind].boss);
  return (
    <div class="gs-actions">
      <button class="gs-small" aria-label="Tree and Shed: upgrades" onClick={() => { if (canGraft(s)) treeTab.value = 'tree'; sheet.value = { kind: 'siege-tree' }; }}><Icon name="tree" /><span>Tree</span>{affordable || canGraft(s) ? <i class="gs-dot" aria-hidden="true" /> : null}</button>
      {s.keeper ? <KeeperButton s={s} /> : <button class="gs-small" aria-label="Guide" onClick={() => (sheet.value = { kind: 'siege-guide' })}><Icon name="guide" /><span>Guide</span></button>}
      <button class="gs-small" aria-label="Upcoming waves" onClick={() => (sheet.value = { kind: 'siege-waves' })}><Icon name="daily" /><span>Waves</span></button>
      <button class={`gs-send${boss ? ' boss' : ''}`} onClick={beginWave} aria-label={`Start wave ${s.wave}: ${kinds.map((k) => `${k.count} ${PESTS[k.kind].plural}`).join(', ')}`}>
        <span class="gs-send-top"><Icon name="play" /> {boss ? 'Start boss wave' : `Start wave ${s.wave}`}</span>
        <span class="gs-send-pests">{kinds.map((k) => <span key={k.kind} class={newPests.value.includes(k.kind) ? 'new' : ''}><Portrait id={k.kind} size={24} />{k.count}</span>)}</span>
      </button>
    </div>
  );
}

/** During a wave: the powers in the player's hand, and calling the next wave in early. */
function Powers() {
  const w = live.value!, k = playing.value?.before.keeper, me = k ? KEEPERS[k.kind] : null, h = w.hero;
  return (
    <div class="gs-cards" role="group" aria-label="Abilities">
      {me && h ? (
        <button class={`gs-power keeper k-${me.id}${h.ready ? ' ready' : ''}${h.back ? ' down' : ''}`} aria-disabled={!h.ready || undefined} onClick={callKeeper}
          aria-label={h.back ? `${me.name} is out, back in ${h.back} seconds` : `${me.name}: ${me.call.name}, ${h.ready ? 'ready' : 'recharging'}. ${me.call.text}`}>
          <span class="gs-power-fill" style={{ transform: `scaleX(${h.back ? 0 : h.charge})` }} aria-hidden="true" />
          <span class="gs-power-face"><Portrait id={me.id} size={40} /><i class="gs-spirit" aria-hidden="true"><b style={{ width: `${h.back ? 0 : Math.round(h.spirit * 100)}%` }} /></i></span><span>{h.back ? `Back in ${h.back}` : me.call.name}</span>
        </button>
      ) : null}
      {POWER_IDS.map((id) => (
        <button key={id} class={`gs-power ${id}${arming.value === id ? ' on' : ''}${w.ready[id] ? ' ready' : ''}`} aria-pressed={arming.value === id} aria-disabled={!w.ready[id] || undefined}
          aria-label={`${POWERS[id].name}: ${w.ready[id] ? 'ready' : 'recharging'}. ${POWERS[id].text}`} onClick={() => arm(id)}>
          <span class="gs-power-fill" style={{ transform: `scaleX(${w.charge[id]})` }} aria-hidden="true" />
          <Icon name={id} class="ico big" /><span>{POWERS[id].name}</span>
        </button>
      ))}
      <button class="gs-power call" disabled={w.call === null} aria-label={w.call === null ? 'Start the next wave early: not yet' : `Start wave ${w.wave + 1} now for ${coinWord(w.call)}`} onClick={callNext}>
        <Icon name="call" class="ico big" /><span>{w.call === null ? 'Next wave' : `Wave ${w.wave + 1} now`}</span>{w.call !== null ? <Coin n={w.call} plus /> : null}
      </button>
    </div>
  );
}

function Pace() {
  return (
    <div class="gs-actions pace" role="group" aria-label="Speed">
      <button class={`gs-small${paused.value ? ' on' : ''}`} aria-label={paused.value ? 'Play' : 'Pause'} onClick={() => (paused.value = !paused.value)}><Icon name={paused.value ? 'play' : 'pause'} /></button>
      {([1, 2, 4] as const).map((x) => <button key={x} class={`gs-small${speed.value === x && !paused.value ? ' on' : ''}`} aria-pressed={speed.value === x} onClick={() => { speed.value = x; paused.value = false; }}><b>{x}×</b></button>)}
      <button class="gs-send skip" onClick={finishNow}><span class="gs-send-top"><Icon name="fast" /> Skip</span></button>
    </div>
  );
}

export function Dock({ s }: { s: SiegeState }) {
  const sel = selected.value === null ? null : s.placed.find((p) => p.id === selected.value) ?? null;
  const w = playing.value && live.value, z = zoomUseful(fitScale.value) || zoom.value;
  return (
    <section class={`gs-dock${w ? ' waving' : ''}`} aria-label={w ? 'Wave controls' : 'Garden controls'}>
      <div class="gs-line">
        <Info s={siege.value ?? s} sel={w ? null : sel} />
        {z ? <button class="icon-btn" aria-label={zoom.value ? 'Zoom out' : 'Zoom in'} aria-pressed={!!zoom.value} onClick={() => toggleZoom(s)}><Icon name={zoom.value ? 'zoomOut' : 'zoomIn'} /></button> : null}
        {!w ? <button class="icon-btn" aria-label="Undo" disabled={!canUndo.value} onClick={undo}><Icon name="undo" /></button> : null}
      </div>
      {w ? <Powers /> : leading.value && s.keeper ? <Leading s={s} /> : sel ? <InHand s={s} p={sel} /> : <Palette s={s} />}
      {w ? <Pace /> : <Actions s={s} />}
    </section>
  );
}

/** What the garden earns after a wave besides what it stops, for the Shed. */
export const income = (s: SiegeState) => ({ interest: interestOn(s), honey: honeyOf(s), bonus: SIEGE.waveBonus + SIEGE.perWave * s.wave, rate: SHED_EFFECT.interest[s.shed.compost]!, cap: SHED_EFFECT.interestCap[s.shed.compost]! });

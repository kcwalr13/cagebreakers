/**
 * Around the garden: the top bar, and the dock under the thumb. The dock keeps one height whatever it
 * shows (what to plant, what's in hand, or the wave's controls), so the garden never jumps.
 */
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import {
  AIMS, type Aim, DEFENDERS, type DefenderId, PESTS, POWERS, POWER_IDS, SEASON_WAVES, SHED_EFFECT, SHED_IDS, SIEGE,
} from '../../content/siege';
import { type Placed, type SiegeState, costOf, folkOf, growthsOf, honeyOf, improvePrice, interestOn, maxLevel, refundOf, unlockPrice } from '../../core/siege/run';
import { type Stats, isNight, statsOf } from '../../core/siege/stats';
import { Icon } from '../Icon';
import { goBack, sheet } from '../nav';
import { toggleZoom, zoomUseful } from './Board';
import { KEEPERS } from '../../content/keepers';
import { BRANCHES } from '../../content/siege-folk';
import { choiceOf, levelOf, traitsOf } from '../../core/siege/keeper';
import { KeeperButton, KeeperTags } from './Keeper';
import { Portrait, coinWord, waveKinds } from './Portrait';
import { canGraft } from './Tree';
import { round1, ruleNow, tagsOf } from './words';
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
        <span class="gs-progress-row"><span class="gs-progress" aria-hidden="true"><i style={{ width: `${s.endless ? 100 : (100 * (wave - 1)) / SEASON_WAVES}%` }} /></span>{isNight(s, wave) ? <span class="gs-moon" role="img" aria-label="at night"><Icon name="moon" class="ico" /></span> : null}</span>
      </div>
      <span class={`gs-stat${w?.eaten ? ' hurt' : ''}`} aria-label={`${seedlings} seedlings`}><Icon name="seedling" class="ico seedling" /><b>{seedlings}</b></span>
      <span class="gs-stat coins" aria-label={`${coins} coins, ${interest} interest after the wave`}><Icon name="gold" class="ico gold" /><b>{coins}</b>{interest ? <small>+{interest}</small> : null}</span>
      <button class="icon-btn" aria-label="Season menu" onClick={() => (sheet.value = { kind: 'siege-menu' })}><Icon name="menu" /></button>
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
      <span class={`gs-card-name${name.length > 9 ? ' long' : ''}`}>{name}</span>
      {sub ? <span class="gs-card-sub">{sub}</span> : null}
      {cost !== undefined ? <span class="gs-card-cost">{cost}</span> : null}
    </button>
  );
}

/** A defender's numbers, in small tags: the most telling few, or all of them. */
export function StatTags({ st, kind, dealt, all = false }: { st: Stats; kind: DefenderId; dealt?: number; all?: boolean }) {
  if (kind === 'hive') return null;
  const tags = tagsOf(st);
  return (
    <span class="gs-tags">
      <span><b>{round1(st.harm)}</b> harm</span><span><b>{round1(st.range)}</b> reach</span><span>every <b>{round1(st.every)}</b> s</span>
      {ruleNow(st).map((b) => <span key={b.label} class="t good">{b.value} {b.label.toLowerCase()}</span>)}
      {(all ? tags : tags.slice(0, 4)).map((t) => <span key={t} class="t">{t}</span>)}
      {dealt ? <span class="t">last wave {dealt}</span> : null}
    </span>
  );
}

/** The dock's top line: what just happened, what's in hand, or what to do next. */
function Info({ s, sel }: { s: SiegeState; sel: Placed | null }) {
  const m = siegeMessage.value, last = lastWaves.value, w = live.value, kind = brush.value;
  let text: ComponentChildren, cls = '', more: (() => void) | null = null;
  const preview = previewing.value;
  if (m) { text = m.text; if (m.warn) cls = ' warn'; }
  else if (w) {
    text = <>{w.coming ? <><b>{w.coming}</b> still to come, </> : null}<b>{w.about}</b> in the garden, <b>{w.stopped}</b> stopped{w.eaten ? <span class="warn">, {w.eaten} {w.eaten === 1 ? 'seedling' : 'seedlings'} eaten</span> : null}</>;
  } else if (preview) {
    const d = DEFENDERS[preview], cell = sel?.cell ?? 0;
    text = <><span class="gs-info-name">{d.name}.</span> {d.text}{preview !== 'hive' ? <StatTags kind={preview} st={statsOf({ ...s, placed: s.placed.map((p) => (p.id === sel?.id ? { ...p, kind: preview, level: 0 } : p)) }, { id: sel?.id ?? -1, kind: preview, level: 0, cell })} /> : null}</>;
  } else if (moving.value !== null && sel) {
    text = <><span class="gs-info-name">{DEFENDERS[sel.kind].name}.</span> Tap any bramble, and it flies there for nothing.</>;
  } else if (leading.value && s.keeper) {
    const me = KEEPERS[s.keeper.kind];
    text = <><span class="gs-info-name">{me.name}.</span> Tap a tile to send {me.they === 'he' ? 'him' : 'her'} there.<KeeperTags t={traitsOf(s.keeper.kind, levelOf(s.keeper.learned), s.keeper.skills, s.gifts)} wings={!!me.wings} brief /></>;
  } else if (sel) {
    const d = DEFENDERS[sel.kind], honey = d.levels[sel.level]!.honey;
    more = () => (sheet.value = { kind: 'siege-piece', id: sel.id });
    text = <><span class="gs-info-one"><span class="gs-info-name">{d.name}.</span> {sel.kind === 'hive' ? `makes ${honey} coins after every wave.` : sel.kind === 'bramble' ? 'Grow it into:' : sel.dealt ? `Did ${sel.dealt} harm.` : `${d.role}.`}</span>
      <StatTags st={statsOf(s, sel)} kind={sel.kind} /></>;
  } else if (kind !== 'bramble') {
    const d = DEFENDERS[kind], e = d.elements[0], locked = e && !s.elements.includes(e);
    text = <><span class="gs-info-name">{d.name}.</span> {d.text}{locked ? null : ' Tap a bramble or an empty tile to grow one there.'}</>;
  } else if (newPests.value.length) {
    const p = PESTS[newPests.value[0]!];
    text = <><span class="gs-new">New</span> <b>{p.name}</b>: {p.text}</>;
    more = () => (sheet.value = { kind: 'siege-pest', id: p.id });
  } else if (last.length) {
    const eaten = last.reduce((n, r) => n + r.eaten, 0), coins = last.reduce((n, r) => n + r.earned + r.bonus + r.interest + r.honey, 0);
    const interest = last.reduce((n, r) => n + r.interest, 0), honey = last.reduce((n, r) => n + r.honey, 0);
    const got = Object.entries(last.reduce<Record<string, number>>((o, r) => { for (const [k, v] of Object.entries(r.got ?? {})) o[k] = (o[k] ?? 0) + v; return o; }, {})).sort((a, b) => b[1] - a[1]);
    if (eaten) cls = ' warn';
    text = <>{eaten ? <><b>{eaten} {eaten === 1 ? 'seedling' : 'seedlings'} eaten</b> by {got.slice(0, 2).map(([k, n]) => `${n} ${n === 1 ? PESTS[k as keyof typeof PESTS].name.toLowerCase() : PESTS[k as keyof typeof PESTS].plural}`).join(' and ')}. </> : <><b>Every seedling safe.</b> </>}
      +{coins} coins{interest || honey ? ` (${[interest ? `${interest} interest` : '', honey ? `${honey} honey` : ''].filter(Boolean).join(', ')})` : ''}.</>;
  } else if (s.wave === 1 && !s.placed.length) text = 'Drag across the lawn to plant a hedge. The pests take the shortest way left.';
  else text = <>Plant and grow, then send for the wave. {interestOn(s) ? `Coins you keep earn +${interestOn(s)}.` : null}</>;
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
          <Portrait id={kind} size={44} /><span><b>Unlock {BRANCHES[e].name.toLowerCase()}</b><small>{folkOf(s).id === 'wild' ? `${DEFENDERS[kind].name}s, and hybrids with what you have` : `${DEFENDERS[kind].name}: ${DEFENDERS[kind].role.toLowerCase()}`}</small></span><Coin n={price!} />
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
  const gains = next ? (p.kind === 'hive' ? [`${d.levels[p.level]!.honey} → ${honey} coins a wave`]
    : [round1(next.harm) !== round1(now.harm) && !next.patch ? `${round1(now.harm)} → ${round1(next.harm)} harm` : '', round1(next.range) !== round1(now.range) ? `${round1(now.range)} → ${round1(next.range)} reach` : '', round1(next.every) !== round1(now.every) ? `every ${round1(next.every)} s` : '',
      ...tagsOf(next).filter((t) => !tagsOf(now).includes(t))].filter(Boolean)) : [];
  const aims = p.kind !== 'bramble' && p.kind !== 'hive' && now.targets < 99;
  return (
    <div class="gs-cards" role="group" aria-label={d.name}>
      {grows.map((g) => {
        const cost = costOf(g.into, 0, s), need = g.needs[0];
        if (g.taken) return <Card key={g.into} kind={g.into} name={DEFENDERS[g.into].name} look={g.into} locked cost={<span class="gs-lock">Have one</span>} label={`${DEFENDERS[g.into].name}: a garden has room for only one`} onClick={() => saySiege(`There's room for only one ${DEFENDERS[g.into].name.toLowerCase()} in a garden.`, true)} />;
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
      {aims ? <Card name="Aim" sub={AIM_NAME[aim]} art={<Icon name="aim" class="ico big" />} label={`Aims for the ${AIM_NAME[aim].toLowerCase()}. Change`} cls="plain" onClick={() => aimSelected(AIMS[(AIMS.indexOf(aim) + 1) % AIMS.length]!)} /> : null}
      {folkOf(s).id === 'flock' && d.elements.length ? <Card name="Move" sub="Free" art={<Icon name="fly" class="ico big" />} label={`Move this ${d.name.toLowerCase()} to another bramble, for nothing`} cls="plain" on={moving.value === p.id} onClick={() => { moving.value = moving.value === p.id ? null : p.id; siegeMessage.value = null; }} /> : null}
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
        <span class="gs-up-art"><Portrait id={k.kind} size={56} /></span><span class="gs-up-text"><b>Level {levelOf(k.learned)}</b><small>{choice ? 'A skill to choose' : k.skills.length ? `${k.skills.length} ${k.skills.length === 1 ? 'skill' : 'skills'} learned` : `${me.role}. In a wave, call ${me.call.name}.`}</small></span>
      </button>
      <Card name="Leave" art={<Icon name="close" class="ico big" />} cls="plain" label={`Leave ${me.name} there`} onClick={() => (leading.value = false)} />
    </div>
  );
}

/** Between waves: the Shed, the field guide, what's coming, and the button that sends for it. */
function Actions({ s }: { s: SiegeState }) {
  const kinds = waveKinds(s, s.wave), affordable = SHED_IDS.some((id) => { const c = improvePrice(s, id); return c !== null && c <= s.coins; });
  const boss = kinds.some((k) => PESTS[k.kind].boss);
  return (
    <div class="gs-actions">
      <button class="gs-small" aria-label="Tree and Shed: grafts, improvements, interest and honey" onClick={() => { if (canGraft(s)) treeTab.value = 'tree'; sheet.value = { kind: 'siege-tree' }; }}><Icon name="tree" /><span>Tree</span>{affordable || canGraft(s) ? <i class="gs-dot" aria-hidden="true" /> : null}</button>
      {s.keeper ? <KeeperButton s={s} /> : <button class="gs-small" aria-label="Field guide" onClick={() => (sheet.value = { kind: 'siege-guide' })}><Icon name="guide" /><span>Guide</span></button>}
      <button class="gs-small" aria-label="Waves to come" onClick={() => (sheet.value = { kind: 'siege-waves' })}><Icon name="daily" /><span>Waves</span></button>
      <button class={`gs-send${boss ? ' boss' : ''}`} onClick={beginWave} aria-label={`Send for wave ${s.wave}: ${kinds.map((k) => `${k.count} ${PESTS[k.kind].plural}`).join(', ')}`}>
        <span class="gs-send-top"><Icon name="play" /> {boss ? 'Face the boss' : `Send wave ${s.wave}`}</span>
        <span class="gs-send-pests">{kinds.map((k) => <span key={k.kind} class={newPests.value.includes(k.kind) ? 'new' : ''}><Portrait id={k.kind} size={24} />{k.count}</span>)}</span>
      </button>
    </div>
  );
}

/** During a wave: the powers in the player's hand, and calling the next wave in early. */
function Powers() {
  const w = live.value!, k = playing.value?.before.keeper, me = k ? KEEPERS[k.kind] : null, h = w.hero;
  return (
    <div class="gs-cards" role="group" aria-label="Powers">
      {me && h ? (
        <button class={`gs-power keeper k-${me.id}${h.ready ? ' ready' : ''}${h.back ? ' down' : ''}`} aria-disabled={!h.ready || undefined} onClick={callKeeper}
          aria-label={h.back ? `${me.name} is resting, back in ${h.back} seconds` : `${me.name}: ${me.call.name}, ${h.ready ? 'ready' : 'resting'}. ${me.call.text}`}>
          <span class="gs-power-fill" style={{ transform: `scaleX(${h.back ? 0 : h.charge})` }} aria-hidden="true" />
          <span class="gs-power-face"><Portrait id={me.id} size={40} /><i class="gs-spirit" aria-hidden="true"><b style={{ width: `${h.back ? 0 : Math.round(h.spirit * 100)}%` }} /></i></span><span>{h.back ? `Back in ${h.back}` : me.call.name}</span>
        </button>
      ) : null}
      {POWER_IDS.map((id) => (
        <button key={id} class={`gs-power ${id}${arming.value === id ? ' on' : ''}${w.ready[id] ? ' ready' : ''}`} aria-pressed={arming.value === id} aria-disabled={!w.ready[id] || undefined}
          aria-label={`${POWERS[id].name}: ${w.ready[id] ? 'ready' : 'resting'}. ${POWERS[id].text}`} onClick={() => arm(id)}>
          <span class="gs-power-fill" style={{ transform: `scaleX(${w.charge[id]})` }} aria-hidden="true" />
          <Icon name={id} class="ico big" /><span>{POWERS[id].name}</span>
        </button>
      ))}
      <button class="gs-power call" disabled={w.call === null} aria-label={w.call === null ? 'Call the next wave early: not yet' : `Call wave ${w.wave + 1} now for ${coinWord(w.call)}`} onClick={callNext}>
        <Icon name="call" class="ico big" /><span>{w.call === null ? 'Call early' : `Wave ${w.wave + 1} now`}</span>{w.call !== null ? <Coin n={w.call} plus /> : null}
      </button>
    </div>
  );
}

function Pace() {
  return (
    <div class="gs-actions pace" role="group" aria-label="Speed">
      <button class={`gs-small${paused.value ? ' on' : ''}`} aria-label={paused.value ? 'Play' : 'Pause'} onClick={() => (paused.value = !paused.value)}><Icon name={paused.value ? 'play' : 'pause'} /></button>
      {([1, 2, 4] as const).map((x) => <button key={x} class={`gs-small${speed.value === x && !paused.value ? ' on' : ''}`} aria-pressed={speed.value === x} onClick={() => { speed.value = x; paused.value = false; }}><b>{x}×</b></button>)}
      <button class="gs-send skip" onClick={finishNow}><span class="gs-send-top"><Icon name="fast" /> Finish</span></button>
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
        {z ? <button class="icon-btn" aria-label={zoom.value ? 'See the whole garden' : 'Look closer'} aria-pressed={!!zoom.value} onClick={() => toggleZoom(s)}><Icon name={zoom.value ? 'zoomOut' : 'zoomIn'} /></button> : null}
        {!w ? <button class="icon-btn" aria-label="Undo" disabled={!canUndo.value} onClick={undo}><Icon name="undo" /></button> : null}
      </div>
      {w ? <Powers /> : leading.value && s.keeper ? <Leading s={s} /> : sel ? <InHand s={s} p={sel} /> : <Palette s={s} />}
      {w ? <Pace /> : <Actions s={s} />}
    </section>
  );
}

/** What the garden earns after a wave besides what it stops, for the Shed. */
export const income = (s: SiegeState) => ({ interest: interestOn(s), honey: honeyOf(s), bonus: SIEGE.waveBonus + SIEGE.perWave * s.wave, rate: SHED_EFFECT.interest[s.shed.compost]!, cap: SHED_EFFECT.interestCap[s.shed.compost]! });

/**
 * The garden on screen: one canvas, drawn by the stage, with the player's fingers on it. A tap plants or
 * picks up; a drag plants brambles along its path (or carries a defender to where it lifts); two fingers
 * pinch and move the view; and during a wave a tap lands whatever power is in hand. The stage draws only
 * while something moves, and goes still a while after the last touch, to save the phone's battery.
 */
import { effect } from '@preact/signals';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import { PESTS } from '../../content/siege';
import { type Pt, cellNear } from '../../core/siege/field';
import { type SiegeState, fieldNow, plantBlocker, walksNow } from '../../core/siege/run';
import { waveOf } from '../../core/siege/waves';
import { reducedMotion } from '../settings';
import { theme } from '../state';
import { Stage, type View } from './stage';
import { isNight } from '../../core/siege/stats';
import { X, Y, fieldAt, geoOf, lookNow } from './scene';
import {
  advance, aimedAt, arming, beginStroke, brush, castAt, dragField, fitScale, ghost, leadTo, leading, moving, live, paused, playing, popped, previewing, refusedAt, releaseField, selected, sendKeeper, sent, siege, speed, tapField, zoom, plantOne,
} from './state';

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
/** The closest look: tiles about 64 screen pixels across. */
const maxZoom = (fit: number) => Math.max(1, 64 / (40 * fit));
/** Whether looking closer is worth offering: tiles under 38 pixels across with the whole field in view. */
export const zoomUseful = (fit: number) => 40 * fit < 38;
/** How long the garden goes on moving after the last touch. */
const AWAKE = 20000;

type Gesture =
  | { mode: 'idle' }
  /** A finger down, not yet moved far: a tap if it lifts here. */
  | { mode: 'press'; x: number; y: number; at: Pt; cell: number | null }
  | { mode: 'paint'; last: Pt }
  /** Carrying a defender over the lawn, to plant where the finger lifts. */
  | { mode: 'carry' }
  | { mode: 'aim' }
  /** Carrying the keeper to where they should stand. */
  | { mode: 'lead'; to: number | null }
  | { mode: 'pan' }
  | { mode: 'pinch'; d0: number; z0: number; at: Pt }
  | { mode: 'none' };

/** The view for a zoom: the whole field, or a closer look kept within the garden. */
export function viewOf(stage: Pick<Stage, 'fit' | 'w' | 'h' | 'geo'>, z: { z: number; x: number; y: number } | null): View {
  const fit = stage.fit();
  if (!z) return fit;
  const scale = fit.scale * z.z, along = (size: number, room: number, mid: number) => (size * scale <= room ? (room - size * scale) / 2 : clamp(room / 2 - mid * scale, room - size * scale, 0));
  return { scale, ox: along(stage.geo.vw, stage.w, z.x), oy: along(stage.geo.vh, stage.h, z.y) };
}

/** The zoom button: a closer look at the middle of the garden (or what's in hand), or the whole of it. */
export function toggleZoom(s: SiegeState) {
  const f = fieldNow(s), g = geoOf(f), fit = fitScale.value;
  if (zoom.value?.map === f.map.id) { zoom.value = null; return; }
  const sel = s.placed.find((p) => p.id === selected.value);
  zoom.value = { map: f.map.id, z: clamp(50 / (40 * fit), 1.5, maxZoom(fit)), x: sel ? X(f.mids[sel.cell]!.x) : g.vw / 2, y: sel ? Y(f.mids[sel.cell]!.y) : g.vh * 0.42 };
}

export function Board({ s }: { s: SiegeState }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const fingers = useRef(new Map<number, Pt>());
  const gesture = useRef<Gesture>({ mode: 'idle' });
  const f = fieldNow(s);
  const calm = reducedMotion.value;
  void theme.value;

  useEffect(() => {
    const el = canvas.current!;
    const st = new Stage(el, f, lookNow(), calm);
    stage.current = st;
    let raf = 0, last = performance.now(), awake = last + AWAKE, moved = 0, wasPlaying = 0, settle: ReturnType<typeof setTimeout> | undefined;
    let clock = 0, drew = 0;
    let walksFor: unknown = null, walks: number[][] = [];

    const tick = (now: number) => {
      raf = 0;
      const ms = Math.min(1000, now - last);
      const p = playing.peek();
      if (p && p.id !== wasPlaying) { st.clear(); wasPlaying = p.id; last = now; }
      if (p) advance(p.id === wasPlaying ? ms : 0);
      last = now;
      // Between waves the garden only sways: half the frames are plenty.
      const idle = !p && !st.busy(now) && now - moved > 200;
      if (idle && now - drew < 32 && now < awake) { raf = requestAnimationFrame(tick); return; }
      clock += Math.min(100, now - drew); drew = now;
      const cur = siege.peek();
      if (!cur || cur.map !== f.map.id) return;
      const q = playing.peek();
      while (popped.length) { const x = popped.shift()!; st.pop(x.id, x.cell, now, x.gold); }
      if (q) { st.show(q.sim, q.events, now, speed.peek()); q.events = []; }
      if (walksFor !== cur.placed) { walks = walksNow(cur); walksFor = cur.placed; }
      const kinds = q ? [] : waveOf(cur, cur.wave).map((g) => g.kind);
      const held = selected.peek(), preview = previewing.peek(), piece = held === null ? null : cur.placed.find((x) => x.id === held);
      const aim = arming.peek(), z = zoom.peek();
      st.night(isNight(cur, q ? q.before.wave : cur.wave), now);
      st.draw({
        s: q ? q.before : cur, walks, view: viewOf(st, z?.map === f.map.id ? z : null), moving: now - moved < 140, wave: q?.sim ?? null, prev: q?.prev ?? new Map(), ahead: q?.ahead ?? 0,
        seedlings: q ? Math.max(0, q.before.seedlings - q.sim.eaten) : cur.seedlings, now, clock,
        keeper: { leading: leading.peek(), to: gesture.current.mode === 'lead' ? gesture.current.to : null, sent: sent.peek() },
        at: { held, ghost: preview && piece ? { cell: piece.cell, kind: preview, ok: true } : ghost.peek(), refused: refusedAt.peek(), aiming: aim && aimedAt.peek() ? { power: aim, at: aimedAt.peek()! } : null },
        flights: kinds.some((k) => PESTS[k].moves === 'flies' || PESTS[k].child?.kind === 'moth'), moles: kinds.some((k) => PESTS[k].moves === 'digs'), hops: kinds.some((k) => PESTS[k].moves === 'hops'),
      });
      const more = (q && !paused.peek()) || st.busy(now) || now - moved < 200 || (refusedAt.peek() && now - refusedAt.peek()!.at < 500) || (!calm && now < awake);
      if (more) raf = requestAnimationFrame(tick);
    };
    const wake = (touch = true) => { const now = performance.now(); if (touch) awake = now + AWAKE; if (!raf) { if (now - last > 200) last = now; raf = requestAnimationFrame(tick); } };
    const measure = () => {
      const r = el.parentElement!.getBoundingClientRect();
      if (!r.width || !r.height) return;
      st.resize(r.width, r.height); fitScale.value = st.fit().scale; wake();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el.parentElement!);
    // Anything the picture depends on wakes it.
    const stop = effect(() => {
      void siege.value; void selected.value; void ghost.value; void arming.value; void aimedAt.value; void refusedAt.value; void paused.value; void previewing.value; void playing.value; void leading.value; void moving.value; void sent.value;
      wake();
    });
    const stopZoom = effect(() => { void zoom.value; moved = performance.now(); clearTimeout(settle); settle = setTimeout(() => wake(), 160); wake(); });
    const onShow = () => { if (!document.hidden) wake(); };
    document.addEventListener('visibilitychange', onShow);
    // The hand-drawn letters on the canvas need the game's own type.
    void document.fonts?.ready.then(() => wake());
    return () => { cancelAnimationFrame(raf); clearTimeout(settle); ro.disconnect(); stop(); stopZoom(); document.removeEventListener('visibilitychange', onShow); stage.current = null; };
  }, [f.map.id, calm, theme.value]);

  const drawingAt = (cx: number, cy: number): Pt => {
    const st = stage.current!, r = canvas.current!.getBoundingClientRect(), v = viewOf(st, zoom.value?.map === f.map.id ? zoom.value : null);
    return { x: (cx - r.left - v.ox) / v.scale, y: (cy - r.top - v.oy) / v.scale };
  };
  /** The tile under a field point, forgiving a finger a little outside the lawn. */
  const cellAt = (p: Pt) => (p.y > f.size.y + 0.35 || p.y < -0.35 || p.x < -0.3 || p.x > f.size.x + 0.3 ? null : cellNear(f, { x: clamp(p.x, 0.02, f.size.x - 0.02), y: clamp(p.y, 0.02, f.size.y - 0.02) }));
  const inside = (p: Pt): Pt => ({ x: clamp(p.x, 0, f.size.x), y: clamp(p.y, 0, f.size.y) });
  const zoomTo = (z: number, at: Pt, m: Pt) => {
    const st = stage.current!, r = canvas.current!.getBoundingClientRect(), fit = st.fit().scale, zz = clamp(z, 1, maxZoom(fit));
    if (zz <= 1.02) { zoom.value = null; return; }
    const scale = fit * zz;
    // The drawing point `at` stays under the fingers.
    zoom.value = { map: f.map.id, z: zz, x: at.x - (m.x - r.left - st.w / 2) / scale, y: at.y - (m.y - r.top - st.h / 2) / scale };
  };
  const showGhost = (p: Pt) => {
    const c = cellAt(p), cur = siege.value!;
    if (c === null) { ghost.value = null; return; }
    const here = cur.placed.find((x) => x.cell === c);
    const ok = here ? here.kind === 'bramble' : !plantBlocker(cur, c);
    if (ghost.value?.cell !== c || ghost.value.ok !== ok) ghost.value = { cell: c, kind: brush.value, ok };
  };

  const onDown = (e: PointerEvent) => {
    (e.currentTarget as HTMLCanvasElement).setPointerCapture?.(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size === 1) {
      const at = fieldAt(drawingAt(e.clientX, e.clientY));
      if (arming.value) { gesture.current = { mode: 'aim' }; aimedAt.value = inside(at); return; }
      gesture.current = { mode: 'press', x: e.clientX, y: e.clientY, at, cell: cellAt(at) };
    } else if (fingers.current.size === 2) {
      const [a, b] = [...fingers.current.values()];
      if (gesture.current.mode === 'paint') releaseField();
      ghost.value = null; aimedAt.value = null;
      gesture.current = { mode: 'pinch', d0: Math.max(10, Math.hypot(a!.x - b!.x, a!.y - b!.y)), z0: zoom.value?.map === f.map.id ? zoom.value.z : 1, at: drawingAt((a!.x + b!.x) / 2, (a!.y + b!.y) / 2) };
    }
  };
  const onMove = (e: PointerEvent) => {
    const prev = fingers.current.get(e.pointerId);
    if (!prev) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const gs = gesture.current;
    if (gs.mode === 'pinch') {
      if (fingers.current.size < 2) return;
      const [a, b] = [...fingers.current.values()];
      zoomTo(gs.z0 * (Math.hypot(a!.x - b!.x, a!.y - b!.y) / gs.d0), gs.at, { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2 });
      return;
    }
    const at = fieldAt(drawingAt(e.clientX, e.clientY));
    if (gs.mode === 'press') {
      if (Math.hypot(e.clientX - gs.x, e.clientY - gs.y) < 8) return;
      const building = !playing.value && gs.cell !== null && !s.placed.some((p) => p.cell === gs.cell);
      if (!playing.value && s.keeper && gs.cell === s.keeper.post) { selected.value = null; leading.value = true; gesture.current = { mode: 'lead', to: gs.cell }; }
      else if (building && brush.value !== 'bramble') { selected.value = null; gesture.current = { mode: 'carry' }; }
      else if (building && beginStroke(gs.cell!)) gesture.current = { mode: 'paint', last: gs.at };
      else gesture.current = zoom.value ? { mode: 'pan' } : { mode: 'none' };
    }
    const now = gesture.current;
    if (now.mode === 'aim') aimedAt.value = inside(at);
    else if (now.mode === 'carry') showGhost(at);
    else if (now.mode === 'lead') { now.to = cellAt(at); sent.value = { at, t: 0 }; }
    else if (now.mode === 'paint') {
      const from = now.last, n = Math.max(1, Math.ceil(Math.hypot(at.x - from.x, at.y - from.y) / 0.25));
      for (let i = 1; i <= n; i++) { const c = cellAt({ x: from.x + ((at.x - from.x) * i) / n, y: from.y + ((at.y - from.y) * i) / n }); if (c !== null) dragField(c); }
      now.last = at;
    } else if (now.mode === 'pan') {
      const z = zoom.value, st = stage.current;
      if (!z || !st) return;
      const v = viewOf(st, z), k = v.scale;
      // From where the view really is, so a push against the edge doesn't wind up.
      zoom.value = { ...z, x: (st.w / 2 - v.ox) / k - (e.clientX - prev.x) / k, y: (st.h / 2 - v.oy) / k - (e.clientY - prev.y) / k };
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!fingers.current.delete(e.pointerId)) return;
    const gs = gesture.current, up = e.type === 'pointerup';
    if (gs.mode === 'press' && up && playing.value) sendKeeper(inside(gs.at));
    else if (gs.mode === 'press' && up && gs.cell !== null) tapField(gs.cell);
    if (gs.mode === 'lead') { leading.value = false; sent.value = null; if (up && gs.to !== null && gs.to !== s.keeper?.post) leadTo(gs.to); }
    if (gs.mode === 'paint') releaseField();
    if (gs.mode === 'carry') { const g = ghost.value; ghost.value = null; if (up && g) { if (s.placed.some((p) => p.cell === g.cell)) tapField(g.cell); else plantOne(g.cell); } }
    if (gs.mode === 'aim') { const at = aimedAt.value; if (up && at) castAt(at); else aimedAt.value = null; }
    if (!fingers.current.size) gesture.current = { mode: 'idle' };
    else if (gs.mode !== 'pinch') gesture.current = { mode: 'none' };
  };
  const onWheel = (e: WheelEvent) => { e.preventDefault(); zoomTo((zoom.value?.map === f.map.id ? zoom.value.z : 1) * Math.exp(-e.deltaY * 0.0015), drawingAt(e.clientX, e.clientY), { x: e.clientX, y: e.clientY }); };

  const len = useMemo(() => Math.max(...walksNow(s).map((w) => w.length)), [s.placed, s.map]);
  const lv = live.value;
  return (
    <canvas ref={canvas} class={`siege-board${zoom.value ? ' zoomed' : ''}${arming.value ? ' aiming' : ''}`} role="img"
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel}
      aria-label={lv ? `Wave ${lv.wave}: ${lv.about} pests in the garden` : `${f.map.name} before wave ${s.wave}: the pests' way is ${len} tiles long, with ${s.placed.length} planted`} />
  );
}

// Automated tests find tiles on screen through this hook.
if (typeof location === 'object' && new URLSearchParams(location.search).has('test')) {
  const hooks = (window as unknown as { __siege?: Record<string, unknown> }).__siege;
  if (hooks) {
    /** Where a tile's middle is on screen, in page pixels. */
    hooks.at = (cell: number) => {
      const s = siege.value, el = document.querySelector<HTMLCanvasElement>('.siege-board');
      if (!s || !el) return null;
      const f = fieldNow(s), r = el.getBoundingClientRect(), geo = geoOf(f), scale = Math.min(r.width / geo.vw, r.height / geo.vh);
      const v = viewOf({ w: r.width, h: r.height, geo, fit: () => ({ scale, ox: (r.width - geo.vw * scale) / 2, oy: (r.height - geo.vh * scale) / 2 }) }, zoom.value?.map === s.map ? zoom.value : null);
      return { x: r.left + v.ox + X(f.mids[cell]!.x) * v.scale, y: r.top + v.oy + Y(f.mids[cell]!.y) * v.scale };
    };
  }
}

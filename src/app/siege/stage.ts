/**
 * What moves in the garden: pests, defenders, strikes, bursts, and what the player is pointing at,
 * drawn over the still garden (scene.ts) on one canvas. The stage only shows what it's given: it asks
 * the simulation where everything is, and never decides anything.
 */
import { DEFENDERS, PESTS, POWERS, type PestId, type PowerId, SIEGE } from '../../content/siege';
import type { FolkDefenderId } from '../../content/siege-folk';
import { KEEPERS, type KeeperId, type Traits } from '../../content/keepers';
import { type KeeperNow, choiceOf, levelOf, traitsOf } from '../../core/siege/keeper';
import { type Field, type Pt, airRoute, groundRoute, headingAt, hopOf, pointAt } from '../../core/siege/field';
import type { Placed, SiegeState } from '../../core/siege/run';
import { type Mob, type SiegeEvent, type Tower, type WaveSim, isAloft, isCrossing, isUnder, mobLeap, routeFor } from '../../core/siege/sim';
import { statsOf } from '../../core/siege/stats';
import { type Ctx, SPRITE_BOX, STILL, mix, sprite } from './art';
import { TOP, CELL, ELEMENT_COLOUR, MOONLIT, type Geo, type Look, X, Y, bedSpots, drawGround, drawHedges, geoOf, hash, sproutAt, tilePath } from './scene';

const TAU = Math.PI * 2;
/** Each pest's size, over a tile. */
export const PEST_SIZE: Record<PestId, number> = {
  slug: 0.66, snail: 0.74, beetle: 0.72, moth: 0.78, aphids: 0.74, aphid: 0.42, grasshopper: 0.78, mole: 0.8, caterpillar: 0.82, shieldbug: 0.82, wasp: 0.72,
  greatSnail: 1.45, stagBeetle: 1.4, waspQueen: 1.45,
};
const PEST_COLOUR: Record<PestId, string> = {
  slug: '#C79A5B', snail: '#B4623A', beetle: '#3F78A8', moth: '#C9A9C4', aphids: '#A5D048', aphid: '#A5D048', grasshopper: '#8CBB45', mole: '#6B5E63', caterpillar: '#F2C545',
  shieldbug: '#3E9C62', wasp: '#F2B92E', greatSnail: '#7A4B78', stagBeetle: '#6A3426', waspQueen: '#F09A2A',
};

/** Each keeper's size, over a tile. */
const KEEPER_SIZE: Record<KeeperId, number> = { badger: 1.3, fox: 1.3, robin: 1.08, tortoise: 1.28 };

/** How each of the folk's defenders strikes, and in what colour. */
type StrikeLook = 'slash' | 'dart' | 'zap' | 'tongue' | 'quill' | 'ring' | 'roar' | 'line' | 'puff' | 'lob';
const STRIKES: Record<FolkDefenderId, readonly [StrikeLook, string]> = {
  whitestag: ['zap', '#FFF1B8'],
  shrew: ['slash', '#FFFFFF'], rabbit: ['slash', '#FFE9C8'], woodmouse: ['dart', '#E6C870'], weasel: ['slash', '#FFD0B0'], stoat: ['ring', '#FFF3DC'], hare: ['slash', '#FFE9C8'], dormouse: ['ring', '#B9C6F0'], squirrel: ['dart', '#9A6A34'],
  harvestmouse: ['dart', '#F2CF62'], wolverine: ['slash', '#FFB890'], boar: ['line', '#C9A27A'], beaver: ['ring', '#D9B88A'], bear: ['roar', '#E9B878'],
  bat: ['zap', '#D9B8E8'], cat: ['slash', '#D8F08A'], glowworm: ['ring', '#D6F76E'], noctule: ['zap', '#F0C08A'], nightjar: ['dart', '#E6D6B8'], wildcat: ['slash', '#F0E48A'], rat: ['slash', '#F0B8B0'], firefly: ['zap', '#EAF46A'], moonflower: ['ring', '#CFDDFF'],
  barnowl: ['dart', '#FFF3D0'], lynx: ['slash', '#FFE08A'], wisp: ['ring', '#8FF0E0'], wolf: ['slash', '#D9E6F2'],
  wren: ['dart', '#F2DFBE'], woodpecker: ['slash', '#FFFFFF'], swallow: ['dart', '#7FA8E8'], blackbird: ['dart', '#F2B53A'], skylark: ['dart', '#EBD3A0'], jay: ['dart', '#6B4720'], shrike: ['slash', '#F08A7A'], swift: ['zap', '#D9CDBE'],
  starlings: ['ring', '#A898E0'], nightingale: ['dart', '#FFE28A'], raven: ['slash', '#A8B8F0'], falcon: ['dart', '#CFE0F0'], eagle: ['dart', '#FFD98A'],
  puffball: ['puff', '#CFC29A'], ivy: ['tongue', '#5FA048'], sundew: ['tongue', '#E2595E'], flyagaric: ['puff', '#E86A5A'], inkcap: ['lob', '#3A3158'], bindweed: ['tongue', '#7FB65A'], nettle: ['ring', '#9CCB62'], flytrap: ['slash', '#F09AA0'], pitcher: ['tongue', '#A63E48'],
  fairyring: ['lob', '#C89AE8'], blackthorn: ['quill', '#E9DCC0'], titanarum: ['ring', '#C06AA0'], yew: ['roar', '#A97B50'],
};

export interface View { scale: number; ox: number; oy: number }

/** What the stage draws over the garden, besides what's in it. */
export interface Pointing {
  /** The piece in hand, and how far it reaches. */
  held: number | null;
  /** A piece about to be planted on a tile, and whether it can be. */
  ghost: { cell: number; kind: keyof typeof DEFENDERS; ok: boolean } | null;
  /** A tile that just refused a bramble, and when. */
  refused: { cell: number; at: number } | null;
  /** A power being aimed at a spot. */
  aiming: { power: PowerId; at: Pt } | null;
}

type Fx =
  | { k: 'tongue' | 'dart' | 'slash' | 'quill' | 'zap'; from: Pt; to: Pt; c: string; t0: number; ms: number }
  | { k: 'ring'; at: Pt; r: number; c: string; t0: number; ms: number; w: number }
  | { k: 'bit'; at: Pt; v: Pt; c: string; r: number; t0: number; ms: number; fall: number }
  | { k: 'word'; at: Pt; text: string; c: string; t0: number; ms: number; size: number; coin?: boolean }
  | { k: 'drop'; at: Pt; t0: number; ms: number; r: number }
  | { k: 'acorn'; at: Pt; t0: number; ms: number; r: number }
  | { k: 'zz'; at: Pt; t0: number; ms: number };

export class Stage {
  private g: Ctx;
  private base = document.createElement('canvas');
  private near = document.createElement('canvas');
  private baseKey = '';
  private nearKey = '';
  private fx: Fx[] = [];
  /** When each defender last struck and which way, and each pest's turn, smoothed. */
  private struck = new Map<number, { at: number; ms: number }>();
  private facing = new Map<number, number>();
  private heading = new Map<number, number>();
  private popped = new Map<number, number>();
  private shakeUntil = 0;
  /** Where the keeper is drawn, gliding to where they are, and which way they face. */
  private hero: { x: number; y: number; a: number } | null = null;
  private ids = new WeakMap<object, number>();
  private nextId = 1;
  geo: Geo;
  w = 0; h = 0; dpr = 1;
  private readonly day: Look;
  /** The garden as it was before night fell or lifted, fading away over the new one. */
  private dusk: { was: HTMLCanvasElement; at: number } | null = null;

  constructor(private canvas: HTMLCanvasElement, public field: Field, public look: Look, public calm: boolean) {
    this.g = canvas.getContext('2d')!;
    this.geo = geoOf(field);
    this.day = look;
  }

  /** Night falls, or lifts. */
  night(on: boolean, now: number) {
    const want = on ? MOONLIT : this.day;
    if (want === this.look) return;
    if (!this.calm && this.baseKey) {
      const was = document.createElement('canvas');
      was.width = this.base.width; was.height = this.base.height; was.getContext('2d')!.drawImage(this.base, 0, 0);
      this.dusk = { was, at: now };
    }
    this.look = want;
  }

  resize(w: number, h: number) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.baseKey = this.nearKey = '';
  }

  /** The view with the whole garden in it. */
  fit(): View {
    const scale = Math.min(this.w / this.geo.vw, this.h / this.geo.vh);
    return { scale, ox: (this.w - this.geo.vw * scale) / 2, oy: (this.h - this.geo.vh * scale) / 2 };
  }

  private tag(o: object): number { let n = this.ids.get(o); if (!n) { n = this.nextId++; this.ids.set(o, n); } return n; }

  /** Anything still flying about, that needs drawing until it lands. */
  busy(now: number): boolean {
    if (this.shakeUntil > now || this.fx.length || this.dusk) return true;
    for (const t of this.popped.values()) if (now - t < 400) return true;
    return false;
  }

  clear() { this.fx = []; this.struck.clear(); this.heading.clear(); this.hero = null; }

  // ---- Things happening ----------------------------------------------------------------------------
  private add(f: Fx) { if (this.fx.length < 260) this.fx.push(f); }
  private burst(at: Pt, colours: readonly string[], n: number, now: number, speed = 1, size = 1) {
    if (this.calm) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + hash(Math.round(now) + i, 3), v = (0.5 + hash(Math.round(now), i)) * speed;
      this.add({ k: 'bit', at, v: { x: Math.cos(a) * v, y: Math.sin(a) * v - 0.35 }, c: colours[i % colours.length]!, r: (1.8 + hash(i, Math.round(now)) * 2.2) * size, t0: now, ms: 420 + hash(i, 9) * 200, fall: 1.2 });
    }
  }
  /** A word floating up from a spot. */
  word(at: Pt, text: string, c: string, now: number, size = 13, coin = false) { this.add({ k: 'word', at, text, c, t0: now, ms: 900, size, coin }); }
  /** A piece just planted, grown or upgraded: it springs up in a scatter of leaves. */
  pop(id: number, cell: number, now: number, gold = false) {
    const m = this.field.mids[cell]!;
    this.popped.set(id, now);
    this.burst(m, gold ? ['#F6D36B', '#FFF3C4', this.look.hedge[3]] : [this.look.hedge[2], this.look.hedge[3], this.look.hedge[1]], gold ? 10 : 6, now, 0.9);
    if (gold && !this.calm) this.add({ k: 'ring', at: m, r: 0.85, c: '#F6D36B', t0: now, ms: 420, w: 3 });
  }

  /** Shows what happened in a tick of the wave. `pace` is the speed it plays at, so quick play stays readable. */
  show(w: WaveSim, events: readonly SiegeEvent[], now: number, pace: number) {
    const quick = Math.min(1, 1.5 / pace);
    for (const e of events) {
      if (e.t === 'strike') {
        const t = w.towers.find((x) => x.id === e.tower);
        if (!t || !e.to.length) continue;
        const to = e.to[0]!;
        this.facing.set(t.id, Math.atan2(to.y - t.at.y, to.x - t.at.x));
        this.struck.set(t.id, { at: now, ms: Math.max(90, Math.min(260, t.stats.every * 600) * quick) });
        if (this.calm && t.kind === 'bramble') continue;
        const ms = 150 * quick + 40, from = t.at;
        switch (t.kind) {
          case 'bramble': this.add({ k: 'quill', from, to, c: this.look.hedge[3], t0: now, ms }); break;
          case 'frog': this.add({ k: 'tongue', from, to, c: '#E8798A', t0: now, ms: ms + 40 }); break;
          case 'toad': this.add({ k: 'tongue', from, to, c: '#D77A62', t0: now, ms: ms + 40 }); this.add({ k: 'ring', at: to, r: t.stats.splash, c: '#7FB4C8', t0: now, ms: 260 * quick + 60, w: 4 }); break;
          case 'bullfrog': for (const k of [0, 90]) this.add({ k: 'ring', at: from, r: t.stats.range, c: '#CDEBA0', t0: now + k, ms: 380 * quick + 60, w: 5 }); break;
          case 'hedgehog': case 'porcupine': this.add({ k: 'quill', from, to, c: '#F4E3BC', t0: now, ms }); if (t.stats.splash) this.add({ k: 'ring', at: to, r: t.stats.splash, c: '#E9C99B', t0: now, ms: 200, w: 3 }); break;
          case 'thrush': case 'owl': this.add({ k: 'dart', from, to, c: t.kind === 'owl' ? '#F6E3BC' : '#D49A5E', t0: now, ms }); break;
          case 'kestrel': this.add({ k: 'dart', from, to, c: '#F0A05A', t0: now, ms: ms + 30 }); this.add({ k: 'slash', from, to, c: '#FFFFFF', t0: now + ms * 0.7, ms: 150 }); break;
          case 'mantis': this.add({ k: 'slash', from, to, c: '#E9FFC4', t0: now, ms: 190 * quick + 40 }); break;
          case 'marigold': case 'sunflower': this.add({ k: 'ring', at: from, r: t.stats.range, c: '#FFC94A', t0: now, ms: 340 * quick + 60, w: 7 }); break;
          case 'salamander': this.add({ k: 'ring', at: from, r: t.stats.range, c: '#FF9A5A', t0: now, ms: 340 * quick + 60, w: 6 }); break;
          case 'dragonfly': for (const p of e.to) this.add({ k: 'zap', from, to: p, c: '#7FE0F4', t0: now, ms }); break;
          case 'bumblebee': this.add({ k: 'dart', from, to, c: '#F6C231', t0: now, ms }); this.add({ k: 'ring', at: to, r: t.stats.splash, c: '#F6C231', t0: now + 60, ms: 220, w: 4 }); break;
          case 'heron': for (const p of e.to) { this.add({ k: 'zap', from, to: p, c: '#CFE3EE', t0: now, ms: 130 * quick + 30 }); this.add({ k: 'slash', from, to: p, c: '#FFFFFF', t0: now + 60 * quick, ms: 170 }); } break;
          case 'adder': this.add({ k: 'tongue', from, to, c: '#8CC63F', t0: now, ms: ms + 40 }); this.add({ k: 'ring', at: to, r: Math.max(0.6, t.stats.splash), c: '#8CC63F', t0: now + 60, ms: 260, w: 4 }); break;
          case 'kingfisher': e.to.forEach((p, i) => this.add({ k: 'zap', from: i ? e.to[i - 1]! : from, to: p, c: '#35C2F0', t0: now + i * 45 * quick, ms: 190 * quick + 40 })); break;
          case 'peacock': this.add({ k: 'ring', at: from, r: t.stats.range, c: '#3FD0C2', t0: now, ms: 460 * quick + 60, w: 8 }); this.add({ k: 'ring', at: from, r: t.stats.range * 0.7, c: '#F2C230', t0: now + 80, ms: 420 * quick + 60, w: 5 }); break;
          default: this.folkStrike(t, e.to, now, ms, quick); break;
        }
      } else if (e.t === 'stopped') {
        const big = PESTS[e.kind].boss || e.giant;
        this.burst(e.at, [PEST_COLOUR[e.kind], mix(PEST_COLOUR[e.kind], '#FFFFFF', 0.45), '#FFF6D8'], big ? 22 : 7, now, big ? 2 : 1, big ? 1.6 : 1);
        if (big) { this.add({ k: 'ring', at: e.at, r: 1.6, c: '#FFF1B8', t0: now, ms: 480, w: 8 }); this.shake(now, 160); }
        if (e.coins) this.word(e.at, `+${e.coins}`, '#F6CE58', now, big ? 18 : 11, true);
      } else if (e.t === 'eaten') {
        this.word({ x: e.at.x, y: e.at.y - 0.6 }, `−${e.n}`, '#F0705A', now, 19);
        this.burst({ x: e.at.x, y: e.at.y - 0.3 }, [this.look.hedge[2], this.look.hedge[3], this.look.soil], 12, now, 1.4, 1.2);
        this.shake(now, e.n > 3 ? 320 : 180);
      } else if (e.t === 'swing') {
        const h = w.hero!, to = e.to[0]!, ms = 160 * quick + 40;
        this.struck.set(0, { at: now, ms: Math.max(110, Math.min(300, h.t.every * 500) * quick) });
        if (h.kind === 'robin') for (const p of e.to) this.add({ k: 'dart', from: e.from, to: p, c: '#E4552B', t0: now, ms });
        else if (h.kind === 'tortoise') { this.add({ k: 'zap', from: e.from, to, c: '#A6D96A', t0: now, ms }); this.add({ k: 'ring', at: to, r: h.t.splash, c: '#8CC63F', t0: now + 40, ms: 340 * quick + 40, w: 6 }); }
        else for (const p of e.to) this.add({ k: 'slash', from: e.from, to: p, c: h.kind === 'fox' ? '#FFD9A8' : '#FFFFFF', t0: now, ms: 200 * quick + 30 });
      } else if (e.t === 'keeper') {
        const h = w.hero!, big = (r: number, c: string, n: number) => { for (let i = 0; i < n; i++) this.add({ k: 'ring', at: e.at, r, c, t0: now + i * 110, ms: 560, w: 9 - i * 2 }); };
        this.word({ x: e.at.x, y: e.at.y - 0.5 }, KEEPERS[h.kind].call.name + '!', '#FFF1B8', now, 16);
        if (h.kind === 'badger') { big(h.t.callRange, '#F3E2B8', 3); this.shake(now, 320); this.burst(e.at, [this.look.soil, this.look.trail, '#FFF6D8'], 16, now, 2, 1.3); }
        else if (h.kind === 'fox') { for (const p of e.to) { this.add({ k: 'slash', from: e.at, to: p, c: '#FFB066', t0: now, ms: 320 }); this.add({ k: 'ring', at: p, r: 1.1, c: '#FFB066', t0: now, ms: 420, w: 8 }); this.burst(p, ['#FFB066', '#FFF1D8'], 14, now, 1.8, 1.2); } this.shake(now, 180); }
        else if (h.kind === 'robin') big(Math.max(this.field.size.x, this.field.size.y), '#FFE28A', 4);
        else { big(h.t.callRange, '#8CC63F', 2); for (const p of e.to) this.add({ k: 'ring', at: p, r: 0.6, c: '#5E8F2E', t0: now, ms: 700, w: 7 }); }
      } else if (e.t === 'level') { this.word({ x: e.at.x, y: e.at.y - 0.7 }, `Level ${e.level}!`, '#FFE28A', now, 19); this.add({ k: 'ring', at: e.at, r: 1.5, c: '#FFE28A', t0: now, ms: 620, w: 8 }); this.burst(e.at, ['#FFE28A', '#FFFFFF', '#F6CE58'], 18, now, 1.9, 1.2); }
      else if (e.t === 'tired') { this.word({ x: e.at.x, y: e.at.y - 0.6 }, 'Resting', '#F0A08A', now, 14); this.burst(e.at, ['#FFFFFF', '#D9D2BE'], 10, now, 1.1); this.hero = null; }
      else if (e.t === 'back') { this.add({ k: 'ring', at: e.at, r: 0.9, c: '#CDEBA0', t0: now, ms: 420, w: 5 }); this.word({ x: e.at.x, y: e.at.y - 0.6 }, 'Back!', '#CDEBA0', now, 14); }
      else if (e.t === 'found') this.word(e.at, `+${e.coins}`, '#F6CE58', now + 120, 13, true);
      else if (e.t === 'duck') { this.word(e.at, 'Quack!', '#FFFFFF', now, 15); this.burst(e.at, ['#FFFFFF', '#F6E08A'], 10, now, 1.2); }
      else if (e.t === 'sting') { const t = e.tower ? w.towers.find((x) => x.id === e.tower) : null; if (!e.tower && w.hero) this.add({ k: 'zap', from: e.from, to: w.hero.at, c: '#F2B92E', t0: now, ms: 160 }); if (t) { this.add({ k: 'zap', from: e.from, to: t.at, c: '#F2B92E', t0: now, ms: 160 }); this.add({ k: 'zz', at: t.at, t0: now, ms: 700 }); } }
      else if (e.t === 'cast') {
        const r = POWERS[e.power].radius;
        if (e.power === 'rain') { this.add({ k: 'ring', at: e.at, r, c: '#8FCBE4', t0: now, ms: 520, w: 6 }); for (let i = 0; i < 26; i++) { const a = hash(i, 1) * TAU, q = Math.sqrt(hash(i, 2)) * r; this.add({ k: 'drop', at: { x: e.at.x + Math.cos(a) * q, y: e.at.y + Math.sin(a) * q }, t0: now + hash(i, 3) * 700, ms: 260, r: 2 }); } }
        else { for (let i = 0; i < 12; i++) { const a = hash(i, 4) * TAU, q = Math.sqrt(hash(i, 5)) * r; this.add({ k: 'acorn', at: { x: e.at.x + Math.cos(a) * q, y: e.at.y + Math.sin(a) * q }, t0: now + hash(i, 6) * 160, ms: 260, r: 4 }); } this.add({ k: 'ring', at: e.at, r, c: '#D9A45A', t0: now + 160, ms: 360, w: 7 }); this.shake(now + 120, 160); }
      }
    }
  }
  /** How the folk's defenders strike: teeth and claws slash, seeds and beaks fly, light and yawns spread, spores puff. */
  private folkStrike(t: Tower, to: readonly Pt[], now: number, ms: number, quick: number) {
    const st = t.stats, from = t.at, first = to[0]!, how = STRIKES[t.kind as FolkDefenderId], c = how?.[1] ?? '#FFFFFF';
    const ring = (at: Pt, r: number, w = 5, wait = 0, colour = c) => this.add({ k: 'ring', at, r, c: colour, t0: now + wait, ms: 340 * quick + 60, w });
    const fly = (k: 'dart' | 'zap' | 'tongue' | 'quill') => to.forEach((p, i) => this.add({ k, from: st.leaps && i ? to[i - 1]! : from, to: p, c, t0: now + (st.leaps ? i * 45 * quick : 0), ms }));
    switch (how?.[0]) {
      case 'slash': to.forEach((p, i) => this.add({ k: 'slash', from: st.leaps && i ? to[i - 1]! : from, to: p, c, t0: now + (st.leaps ? i * 50 * quick : 0), ms: 180 * quick + 40 })); break;
      case 'dart': fly('dart'); break;
      case 'zap': fly('zap'); break;
      case 'tongue': fly('tongue'); break;
      case 'quill': fly('quill'); break;
      case 'ring': ring(from, st.range, 7); break;
      case 'roar': ring(from, st.range, 9); ring(from, st.range * 0.7, 6, 80, '#FFF6D8'); if (t.kind === 'bear' || t.kind === 'yew') this.shake(now, 120); break;
      case 'line': this.add({ k: 'zap', from, to: first, c, t0: now, ms: 260 * quick + 40 }); this.burst(first, [this.look.soil, this.look.trail], 6, now, 1.2); break;
      case 'puff': ring(first, Math.max(0.6, st.splash), 6); this.burst(first, [c, mix(c, '#FFFFFF', 0.5)], 6, now, 0.7, 1.2); break;
      case 'lob': this.add({ k: 'dart', from, to: first, c, t0: now, ms }); break;
      default: fly('dart');
    }
    if (st.splash && how?.[0] !== 'puff') for (const p of to) ring(p, st.splash, 4, 50);
    if (st.big > 1 && how?.[0] === 'slash' && DEFENDERS[t.kind].tier >= 3) this.burst(first, [c, '#FFF6D8'], 5, now, 1.2);
  }
  private shake(now: number, ms: number) { if (!this.calm) this.shakeUntil = Math.max(this.shakeUntil, now + ms); }

  // ---- Drawing -------------------------------------------------------------------------------------
  /** The still garden at a view, kept until something in it changes. */
  private still(canvas: HTMLCanvasElement, v: View, s: SiegeState, walks: readonly number[][]) {
    canvas.width = this.canvas.width; canvas.height = this.canvas.height;
    const g = canvas.getContext('2d')!;
    g.setTransform(v.scale * this.dpr, 0, 0, v.scale * this.dpr, v.ox * this.dpr, v.oy * this.dpr);
    drawGround(g, this.field, this.look, walks);
    drawHedges(g, this.field, this.look, s.placed);
  }

  /** One frame. `ahead` is how far time has run past the wave's last tick (0 to 1), so pests glide between ticks. */
  draw(o: { s: SiegeState; walks: readonly number[][]; view: View; moving: boolean; wave: WaveSim | null; prev: ReadonlyMap<number, number>; ahead: number; seedlings: number; now: number; clock: number; at: Pointing; keeper: { leading: boolean; to: number | null; sent: { at: Pt; t: number } | null }; flights: boolean; moles: boolean; hops: boolean }) {
    const { g, look, field: f, dpr } = this, { s, view: v, wave: w, now } = o;
    const fit = this.fit(), zoomed = Math.abs(v.scale - fit.scale) > 1e-4;
    const key = `${this.tag(s.placed)}:${look.id}:${f.map.id}:${this.w}x${this.h}`;
    if (key !== this.baseKey) { this.still(this.base, fit, s, o.walks); this.baseKey = key; }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    let sx = 0, sy = 0;
    if (this.shakeUntil > now) { const k = Math.min(1, (this.shakeUntil - now) / 160) * 3 * dpr; sx = Math.sin(now * 0.09) * k; sy = Math.cos(now * 0.11) * k; }
    if (!zoomed) g.drawImage(this.base, sx, sy);
    else if (o.moving) {
      // Mid-pinch, the whole garden's picture is stretched; it's drawn sharp once the fingers settle.
      const k = v.scale / fit.scale;
      g.drawImage(this.base, v.ox * dpr - fit.ox * dpr * k, v.oy * dpr - fit.oy * dpr * k, this.base.width * k, this.base.height * k);
    } else {
      const nk = `${key}:${v.scale.toFixed(3)}:${v.ox.toFixed(1)}:${v.oy.toFixed(1)}`;
      if (nk !== this.nearKey) { this.still(this.near, v, s, o.walks); this.nearKey = nk; }
      g.drawImage(this.near, sx, sy);
    }
    if (this.dusk) {
      const k = 1 - (now - this.dusk.at) / 900;
      if (k <= 0 || zoomed || this.dusk.was.width !== this.canvas.width) this.dusk = null; else { g.globalAlpha = k; g.drawImage(this.dusk.was, sx, sy); g.globalAlpha = 1; }
    }
    g.setTransform(v.scale * dpr, 0, 0, v.scale * dpr, v.ox * dpr + sx, v.oy * dpr + sy);
    const px = v.scale * dpr, breeze = this.calm ? 0 : o.clock;

    this.drawBed(s, o.seedlings, breeze);
    if (!w) this.drawWays(o.walks, breeze, o);
    else this.drawRipples(breeze);

    // The reach of what's in hand, or of what's about to be planted.
    const held = o.at.held === null ? null : s.placed.find((p) => p.id === o.at.held) ?? null;
    if (held) this.drawReach(s, held, breeze);
    if (o.at.ghost) this.drawGhost(s, o.at.ghost, px);
    if (s.keeper) this.drawLead(s, s.keeper, w, o.keeper, breeze);

    if (w?.patches.length) this.drawPatches(w, breeze);
    this.drawDefenders(s, w, px, now, breeze, held);
    if (w) this.drawPests(w, o, px, breeze);
    if (s.keeper) this.drawKeeper(s, s.keeper, w, o.keeper, px, now, breeze);
    this.drawFx(now);
    if (o.at.aiming) this.drawAim(o.at.aiming, breeze);
    if (o.at.refused && now - o.at.refused.at < 500) {
      const k = 1 - (now - o.at.refused.at) / 500;
      g.fillStyle = `rgba(210,70,45,${0.5 * k})`; g.strokeStyle = `rgba(210,70,45,${k})`; g.lineWidth = 2.5; g.beginPath(); tilePath(g, f, o.at.refused.cell, -2, 6); g.fill(); g.stroke();
    }
    if (look.night && !this.calm) for (let i = 0; i < 9; i++) {
      const t = breeze * 0.00012 + i, x = X(0) + (0.5 + 0.5 * Math.sin(t * (1 + hash(i, 1)) + i * 2)) * f.size.x * CELL, y = Y(0) + (0.5 + 0.5 * Math.cos(t * (0.8 + hash(i, 2)) + i)) * f.size.y * CELL, a = 0.3 + 0.3 * Math.sin(breeze * 0.002 + i * 1.7);
      if (a > 0.05) { g.fillStyle = `rgba(240,240,150,${a * 0.35})`; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); g.fillStyle = `rgba(250,250,190,${a})`; g.beginPath(); g.arc(x, y, 1.8, 0, TAU); g.fill(); }
    }
  }

  /** Pools of ink and rings of mushrooms on the ground, coming up and dying away. */
  private drawPatches(w: WaveSim, breeze: number) {
    const { g } = this;
    for (const p of w.patches) {
      const k = Math.min(1, (w.tick - p.from) / 5, (p.until - w.tick) / 12), r = p.radius * CELL * (0.7 + 0.3 * k), x = X(p.at.x), y = Y(p.at.y), ring = p.by.kind === 'fairyring';
      if (k <= 0) continue;
      g.globalAlpha = k * (ring ? 0.9 : 0.72);
      const gr = g.createRadialGradient(x, y, r * 0.1, x, y, r);
      if (ring) { gr.addColorStop(0, 'rgba(214,170,240,.18)'); gr.addColorStop(0.8, 'rgba(190,130,230,.42)'); gr.addColorStop(1, 'rgba(190,130,230,0)'); } else { gr.addColorStop(0, '#2E2648'); gr.addColorStop(0.75, 'rgba(46,38,72,.85)'); gr.addColorStop(1, 'rgba(46,38,72,0)'); }
      g.fillStyle = gr; g.beginPath();
      for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU, q = r * (ring ? 1 : 0.86 + 0.14 * Math.sin(a * 3 + p.from) + 0.05 * Math.sin(a * 5 + breeze * 0.003)); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
      g.fill();
      if (ring) for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + p.from, mx = x + Math.cos(a) * r * 0.88, my = y + Math.sin(a) * r * 0.88;
        g.fillStyle = this.look.ink; g.beginPath(); g.ellipse(mx, my, 6, 5, 0, 0, TAU); g.fill(); g.fillStyle = i % 2 ? '#C54B8C' : '#9A5BC0'; g.beginPath(); g.ellipse(mx, my - 0.6, 4.6, 3.8, 0, 0, TAU); g.fill();
        g.fillStyle = '#FFF6E4'; g.beginPath(); g.arc(mx - 1.4, my - 1.4, 1, 0, TAU); g.arc(mx + 1.6, my, 0.9, 0, TAU); g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  private drawBed(s: SiegeState, n: number, breeze: number) {
    const { g, look, field: f } = this;
    const all = bedSpots(f, Math.max(s.seedlings, n, 20));
    all.forEach((p, i) => {
      if (i < n) sproutAt(g, look, p.x, p.y, 0.86, Math.sin(breeze * 0.0016 + i * 0.9) * 0.09);
      else { g.fillStyle = look.soilDark; g.beginPath(); g.ellipse(p.x, p.y + 3, 4.6, 2.4, 0, 0, TAU); g.fill(); }
    });
  }

  private wayPaths = new Map<string, Path2D>();
  /** Which way the pests go: marks moving along the trail, and the straight lines of what flies or digs. */
  private drawWays(walks: readonly number[][], breeze: number, o: { flights: boolean; moles: boolean; hops: boolean; s: SiegeState }) {
    const { g, look, field: f } = this;
    const step = 46, off = (breeze * 0.022) % step;
    for (const walk of walks) {
      const route = groundRoute(f, walk);
      for (let d = off / CELL; d < route.len; d += step / CELL) {
        const p = pointAt(route, d), a = headingAt(route, d), k = Math.min(1, d / 1.2, (route.len - d) / 1.2);
        const seg = route.cum.findIndex((c) => c > d) - 1;
        if (k <= 0 || route.under[seg]) continue;
        g.save(); g.translate(X(p.x), Y(p.y)); g.rotate(a); g.globalAlpha = 0.75 * k;
        g.strokeStyle = mix(look.trailEdge, look.ink, 0.35); g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(-3, -5); g.lineTo(3, 0); g.lineTo(-3, 5); g.stroke();
        g.restore();
      }
      route.under.forEach((u, i) => {
        if (!u) return;
        const a = route.pts[i]!, b = route.pts[i + 1]!, dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, bow = Math.min(2.5, len * 0.22);
        g.strokeStyle = look.soilDark; g.globalAlpha = 0.6; g.lineWidth = 2.6; g.setLineDash([3, 7]); g.lineDashOffset = -breeze * 0.02; g.lineCap = 'round';
        g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.quadraticCurveTo(X((a.x + b.x) / 2 - (dy / len) * bow), Y((a.y + b.y) / 2 + (dx / len) * bow), X(b.x), Y(b.y)); g.stroke();
        g.setLineDash([]); g.globalAlpha = 1;
      });
    }
    const straight = (colour: string, dash: number[], shift: number) => f.entries.forEach((_, e) => {
      const r = airRoute(f, e);
      g.strokeStyle = colour; g.lineWidth = 2.4; g.setLineDash(dash); g.lineDashOffset = -breeze * 0.03; g.lineCap = 'round';
      g.beginPath(); g.moveTo(X(r.pts[0]!.x) + shift, Y(0)); g.lineTo(X(r.pts[1]!.x) + shift, Y(f.size.y)); g.stroke(); g.setLineDash([]);
    });
    if (o.flights) straight(look.night ? 'rgba(190,215,240,.55)' : 'rgba(70,110,160,.55)', [2, 9], o.moles ? 4 : 0);
    if (o.moles) straight(look.night ? 'rgba(170,140,110,.7)' : 'rgba(95,60,35,.55)', [9, 9], o.flights ? -4 : 0);
    if (o.hops) {
      const blocked = new Set(o.s.placed.map((p) => p.cell));
      f.entries.forEach((_, e) => {
        const hop = hopOf(f, blocked, e, SIEGE.leaps);
        if (!hop) return;
        const r = groundRoute(f, hop);
        r.leaps!.forEach((leap, i) => {
          if (!leap) return;
          const a = r.pts[i]!, b = r.pts[i + 1]!, mx = X((a.x + b.x) / 2), my = Y((a.y + b.y) / 2);
          const side = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
          g.strokeStyle = '#FFFFFF'; g.lineWidth = 5; g.lineCap = 'round'; const arc = () => { g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.quadraticCurveTo(mx + (side ? 16 : 0), my - (side ? 0 : 22), X(b.x), Y(b.y)); g.stroke(); };
          g.globalAlpha = 0.7; arc(); g.globalAlpha = 1; g.strokeStyle = '#5E8F2E'; g.lineWidth = 2.6; g.setLineDash([5, 5]); g.lineDashOffset = -breeze * 0.03; arc(); g.setLineDash([]);
        });
      });
    }
    this.drawRipples(breeze);
  }

  private drawRipples(breeze: number) {
    const { g, look, field: f } = this;
    if (!breeze) return;
    g.strokeStyle = look.foam; g.lineWidth = 1.6; g.lineCap = 'round';
    for (let c = 0; c < f.cells; c++) {
      if (f.terrain[c] !== 'pond') continue;
      const t = (breeze * 0.00028 + hash(c, 90)) % 1;
      if (hash(c, 91 + Math.floor(breeze * 0.00028 + hash(c, 90))) > 0.4) continue;
      const m = f.mids[c]!; g.globalAlpha = 0.5 * Math.sin(t * Math.PI); g.beginPath(); g.ellipse(X(m.x), Y(m.y), 3 + t * 11, 2 + t * 6, 0, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
  }

  private disc(at: Pt, r: number, fill: string, edge: string, breeze: number) {
    const { g } = this, x = X(at.x), y = Y(at.y), R = r * CELL;
    g.fillStyle = fill; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
    g.strokeStyle = edge; g.lineWidth = 2.2; g.setLineDash([8, 6]); g.lineDashOffset = -breeze * 0.015; g.stroke(); g.setLineDash([]);
  }

  private drawReach(s: SiegeState, p: Placed, breeze: number) {
    const def = DEFENDERS[p.kind], lv = def.levels[p.level]!, at = this.field.mids[p.cell]!;
    if (p.kind !== 'hive') this.disc(at, statsOf(s, p).range, 'rgba(255,255,240,.13)', this.look.night ? '#E3EAD3' : '#3F6B3A', breeze);
    const aura = lv.hastens ?? lv.rouses;
    if (aura) this.disc(at, aura.range, 'rgba(246,200,70,.16)', '#D9932A', -breeze);
    // The tile it's on, picked out.
    const { g } = this, k = 1 + (breeze ? Math.sin(breeze * 0.006) * 0.03 : 0);
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 5; g.beginPath(); g.arc(X(at.x), Y(at.y), CELL * 0.53 * k, 0, TAU); g.stroke();
    g.strokeStyle = '#E08A2A'; g.lineWidth = 2.6; g.stroke();
  }

  /** Under the keeper: how far their song or lead carries, and, in hand, how far they reach and roam. */
  private drawLead(s: SiegeState, k: KeeperNow, w: WaveSim | null, o: { leading: boolean; to: number | null; sent: { at: Pt; t: number } | null }, breeze: number) {
    const h = w?.hero, t: Traits = h?.t ?? traitsOf(k.kind, levelOf(k.learned), k.skills, s.gifts), at = h ? h.at : this.field.mids[o.to ?? k.post]!;
    if (h && h.back > w!.tick) return;
    if (t.auraRange && (o.leading || h)) this.disc(at, t.auraRange, o.leading ? 'rgba(246,200,70,.2)' : 'rgba(246,200,70,.1)', 'rgba(217,147,42,.75)', -breeze);
    if (!o.leading) return;
    this.disc(at, t.roams ? t.roams + t.range * 0.6 : t.range, 'rgba(255,255,240,.16)', this.look.night ? '#E3EAD3' : '#3F6B3A', breeze);
    const { g } = this;
    g.strokeStyle = '#FFFFFF'; g.lineWidth = 5; g.beginPath(); g.arc(X(at.x), Y(at.y), CELL * 0.62, 0, TAU); g.stroke(); g.strokeStyle = '#E08A2A'; g.lineWidth = 2.6; g.stroke();
  }

  private flag(at: Pt, breeze: number) {
    const { g, look } = this, x = X(at.x), y = Y(at.y), k = Math.sin(breeze * 0.008) * 2;
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x, y + 2, 9, 5, 0, 0, TAU); g.fill();
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = look.ink; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x, y - 20); g.stroke();
    g.beginPath(); g.moveTo(x + 1, y - 20); g.quadraticCurveTo(x + 9, y - 22 + k, x + 16, y - 16 + k); g.quadraticCurveTo(x + 8, y - 13, x + 1, y - 10); g.closePath(); g.lineWidth = 3.4; g.stroke(); g.fillStyle = '#E2563C'; g.fill();
  }

  private drawKeeper(s: SiegeState, k: KeeperNow, w: WaveSim | null, o: { leading: boolean; to: number | null; sent: { at: Pt; t: number } | null }, px: number, now: number, breeze: number) {
    const { g, look, field: f } = this, h = w?.hero ?? null, level = h?.level ?? levelOf(k.learned);
    if (h && h.back > w!.tick) {
      // Down their burrow for a rest: a mound, and a ring filling as they come round.
      const x = X(h.post.x), y = Y(h.post.y), left = Math.min(1, (h.back - w!.tick) / 280);
      for (const [c, r] of [[look.ink, 15], [look.soil, 13], [look.soilDark, 8]] as const) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * 0.78, 0, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 20, 0, TAU); g.stroke(); g.strokeStyle = '#CDEBA0'; g.beginPath(); g.arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + (1 - left) * TAU); g.stroke();
      this.zz(x, y, (breeze * 0.001) % 1);
      return;
    }
    const at = h ? h.at : o.to !== null && o.sent ? o.sent.at : f.mids[k.post]!, tx = X(at.x), ty = Y(at.y);
    if (h && Math.hypot(h.at.x - h.post.x, h.at.y - h.post.y) > (h.t.roams ? h.t.roams + 0.4 : 0.35)) this.flag(h.post, breeze);
    const want = h ? h.face : -Math.PI / 2, was = this.hero;
    let a = want;
    if (was) { let d = want - was.a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; a = was.a + d * (this.calm ? 1 : 0.28); }
    // Glides between ticks, and across the garden when they pounce.
    const glide = this.calm || !was || !h ? 1 : 0.42, x = was ? was.x + (tx - was.x) * glide : tx, y = was ? was.y + (ty - was.y) * glide : ty;
    this.hero = { x, y, a };
    const hit = this.struck.get(0), act = h && hit && now - hit.at < hit.ms ? Math.max(0.01, (now - hit.at) / hit.ms) : 0;
    const going = was ? Math.hypot(tx - x, ty - y) > 0.4 : false, size = CELL * KEEPER_SIZE[k.kind] * (SPRITE_BOX / 100), stride = going ? (now * 0.0022) % 1 : breeze ? (breeze * 0.00045) % 1 : 0;
    const lift = KEEPERS[k.kind].wings ? (going ? 9 : 3) : 0;
    // A pool of light, so they're never lost in a crowd.
    const pool = g.createRadialGradient(x, y, 4, x, y, CELL * 0.86); pool.addColorStop(0, 'rgba(255,240,180,.75)'); pool.addColorStop(0.6, 'rgba(255,240,180,.3)'); pool.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = pool; g.beginPath(); g.arc(x, y, CELL * 0.86, 0, TAU); g.fill();
    g.fillStyle = look.shade; g.beginPath(); g.ellipse(x + 2, y + 5 + lift * 0.7, CELL * 0.5, CELL * 0.36, 0, 0, TAU); g.fill();
    if (h && h.chorus > w!.tick) { g.strokeStyle = '#FFE28A'; g.lineWidth = 3; g.globalAlpha = 0.5 + Math.sin(breeze * 0.012) * 0.3; g.beginPath(); g.arc(x, y - lift, CELL * 0.72, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    g.save(); g.translate(x, y - lift); g.rotate(a); g.drawImage(sprite(k.kind, size * px, stride, 0, act), -size / 2, -size / 2, size, size); g.restore();
    if (h && h.spirit < h.t.spirit * 0.995) this.bar(x, y - lift - CELL * 0.62 - 6, 34, Math.max(0, h.spirit) / h.t.spirit);
    // Their level, on a badge; a star over them when there's a skill to choose.
    const bx = x + CELL * 0.4, by = y + CELL * 0.4;
    g.fillStyle = look.ink; g.beginPath(); g.arc(bx, by, 8.6, 0, TAU); g.fill(); g.fillStyle = '#F6CE58'; g.beginPath(); g.arc(bx, by, 6.8, 0, TAU); g.fill();
    g.font = '800 10.5px Fraunces, Georgia, serif'; g.textAlign = 'center'; g.fillStyle = '#2A2010'; g.fillText(String(level), bx, by + 3.7);
    if (!w && choiceOf(k)) {
      const sy = y - CELL * 0.78 + (breeze ? Math.sin(breeze * 0.005) * 2.4 : 0);
      g.beginPath(); for (let i = 0; i < 10; i++) { const q = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 4.2 : 9; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * r, sy + Math.sin(q) * r); } g.closePath();
      g.strokeStyle = look.ink; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#FFE28A'; g.fill();
    }
  }

  private drawGhost(s: SiegeState, gh: NonNullable<Pointing['ghost']>, px: number) {
    const { g } = this, at = this.field.mids[gh.cell]!, x = X(at.x), y = Y(at.y);
    const p = { id: -1, kind: gh.kind, level: 0, cell: gh.cell };
    if (gh.kind !== 'hive') this.disc(at, statsOf({ ...s, placed: [...s.placed.filter((q) => q.cell !== gh.cell), { ...p, spent: 0 }] }, p).range, gh.ok ? 'rgba(255,255,240,.18)' : 'rgba(210,70,45,.18)', gh.ok ? '#3F6B3A' : '#C8452D', 0);
    g.fillStyle = gh.ok ? 'rgba(255,255,255,.75)' : 'rgba(210,70,45,.4)'; g.beginPath(); g.arc(x, y, CELL * 0.46, 0, TAU); g.fill();
    if (gh.kind !== 'bramble') { const size = CELL * 1.02 * (SPRITE_BOX / 100); g.globalAlpha = 0.85; g.save(); g.translate(x, y); if (!STILL.has(gh.kind)) g.rotate(-Math.PI / 2); g.drawImage(sprite(gh.kind, size * px, 0, 0), -size / 2, -size / 2, size, size); g.restore(); g.globalAlpha = 1; }
  }

  private drawDefenders(s: SiegeState, w: WaveSim | null, px: number, now: number, breeze: number, held: Placed | null) {
    const { g, field: f } = this;
    const asleep = w ? new Set(w.towers.filter((t) => t.wakes > w.tick).map((t) => t.id)) : null;
    for (const p of s.placed) {
      const pop = this.popped.get(p.id), since = pop === undefined ? 1e9 : now - pop;
      if (since > 400 && pop !== undefined) this.popped.delete(p.id);
      if (p.kind === 'bramble') continue;
      const m = f.mids[p.cell]!, x = X(m.x), y = Y(m.y), tier = DEFENDERS[p.kind].tier;
      const hit = this.struck.get(p.id), act = hit && now - hit.at < hit.ms ? Math.max(0.01, (now - hit.at) / hit.ms) : 0;
      let k = (tier === 4 ? 1.42 : tier === 3 ? 1.22 : tier === 2 ? 1.02 : 0.88) + p.level * 0.045;
      if (since < 320) { const t = since / 320; k *= 1 + Math.sin(t * Math.PI) * 0.3 * (1 - t * 0.4); }
      const size = CELL * k * (SPRITE_BOX / 100), idle = breeze ? (breeze * 0.00055 + hash(p.id, 1)) % 1 : 0;
      g.save(); g.translate(x, y - (since < 320 ? Math.sin((since / 320) * Math.PI) * 5 : 0));
      if (!STILL.has(p.kind)) {
        // Facing what it last struck; before that, the nearest stretch of the way.
        const want = this.facing.get(p.id) ?? -Math.PI / 2;
        const was = this.heading.get(-p.id) ?? want; let d = want - was; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
        const turned = was + d * 0.35; this.heading.set(-p.id, turned);
        g.rotate(turned);
      }
      if (asleep?.has(p.id)) g.globalAlpha = 0.6;
      g.drawImage(sprite(p.kind, size * px, idle, p.level, act), -size / 2, -size / 2, size, size);
      g.restore(); g.globalAlpha = 1;
      this.drawPips(x, y, p.level, !!held && held.id === p.id);
      if (asleep?.has(p.id)) this.zz(x, y, (breeze * 0.001) % 1);
    }
  }
  private zz(x: number, y: number, t: number) {
    const { g } = this; g.font = '800 11px Fraunces, Georgia, serif'; g.textAlign = 'center';
    for (const k of [0, 0.5]) { const q = (t + k) % 1; g.globalAlpha = Math.sin(q * Math.PI); g.lineWidth = 3; g.strokeStyle = this.look.ink; g.strokeText('z', x + 9 + q * 8, y - 8 - q * 14); g.fillStyle = '#FFFFFF'; g.fillText('z', x + 9 + q * 8, y - 8 - q * 14); }
    g.globalAlpha = 1;
  }
  private drawPips(x: number, y: number, level: number, _held: boolean) {
    const { g, look } = this;
    for (let i = 0; i < level; i++) {
      const px = x + (i - (level - 1) / 2) * 9, py = y + CELL * 0.41;
      g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 2.2 : 4.8; g[k ? 'lineTo' : 'moveTo'](px + Math.cos(a) * r, py + Math.sin(a) * r); } g.closePath();
      g.strokeStyle = look.ink; g.lineWidth = 2.4; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#F6CE58'; g.fill();
    }
  }

  private drawPests(w: WaveSim, o: { prev: ReadonlyMap<number, number>; ahead: number; now: number }, px: number, breeze: number) {
    const { g, look } = this;
    const at = new Map<Mob, { x: number; y: number; d: number }>();
    for (const m of w.mobs) {
      const was = o.prev.get(m.id) ?? m.d, d = m.d - was > 1 || m.d < was - 3 ? m.d : was + (m.d - was) * o.ahead, p = pointAt(routeFor(w, m), d);
      at.set(m, { x: X(p.x), y: Y(p.y), d });
    }
    // Shields first, under everyone they cover.
    for (const m of w.mobs) {
      const sh = PESTS[m.kind].shields, p = at.get(m)!;
      if (!sh) continue;
      g.fillStyle = 'rgba(62,156,98,.16)'; g.strokeStyle = 'rgba(40,120,72,.6)'; g.lineWidth = 2; g.setLineDash([5, 5]); g.lineDashOffset = breeze * 0.02;
      g.beginPath(); g.arc(p.x, p.y, sh.range * CELL, 0, TAU); g.fill(); g.stroke(); g.setLineDash([]);
    }
    const order = [...w.mobs].sort((a, b) => Number(PESTS[a.kind].moves === 'flies') - Number(PESTS[b.kind].moves === 'flies') || at.get(a)!.y - at.get(b)!.y);
    for (const m of order) {
      const pest = PESTS[m.kind], p = at.get(m)!, route = routeFor(w, m), flies = isAloft(w, m);
      if (isUnder(w, m)) {
        // Only a ripple of earth shows where a pest is under the ground.
        if (pest.moves === 'digs') {
          for (let i = 0; i < 5; i++) { const q = pointAt(route, Math.max(0, p.d - i * 0.24)); g.fillStyle = look.ink; g.globalAlpha = 0.8 - i * 0.14; g.beginPath(); g.ellipse(X(q.x) + (i % 2 ? 2 : -2), Y(q.y), 8.4 - i, 6.6 - i * 0.8, 0, 0, TAU); g.fill(); g.fillStyle = i % 2 ? look.soil : look.furrow; g.beginPath(); g.ellipse(X(q.x) + (i % 2 ? 2 : -2), Y(q.y) - 1, 7 - i, 5.4 - i * 0.8, 0, 0, TAU); g.fill(); }
          g.globalAlpha = 1;
        }
        continue;
      }
      const want = headingAt(route, p.d);
      const was = this.heading.get(m.id) ?? want; let dA = want - was; while (dA > Math.PI) dA -= TAU; while (dA < -Math.PI) dA += TAU;
      const turned = this.calm ? want : was + dA * 0.22; this.heading.set(m.id, turned);
      const leap = mobLeap(w, m), up = leap >= 0 ? Math.sin(leap * Math.PI) : 0;
      const raging = pest.rage && m.hp < m.max * pest.rage.below ? 1 : 0;
      const size = CELL * PEST_SIZE[m.kind] * (m.giant ? 1.5 : 1) * (1 + up * 0.25) * (SPRITE_BOX / 100);
      const lift = flies ? 9 + Math.sin(breeze * 0.006 + m.id) * 1.6 : up * 20;
      const half = CELL * PEST_SIZE[m.kind] * (m.giant ? 1.5 : 1) * 0.5;
      g.fillStyle = look.shade; g.beginPath(); g.ellipse(p.x + (flies ? 5 : 1.5), p.y + (flies ? 11 : 3), half * (flies ? 0.62 : 0.86), half * (flies ? 0.4 : 0.6), flies ? 0 : turned, 0, TAU); g.fill();
      if (m.giant) { g.strokeStyle = '#FFE28A'; g.lineWidth = 3; g.globalAlpha = 0.6 + Math.sin(breeze * 0.005) * 0.25; g.beginPath(); g.arc(p.x, p.y - lift, half * 1.25, 0, TAU); g.stroke(); g.globalAlpha = 1; }
      if (m.slowUntil > w.tick) { g.fillStyle = 'rgba(96,170,215,.45)'; g.beginPath(); g.arc(p.x, p.y - lift, half * 1.12, 0, TAU); g.fill(); }
      if (m.venomUntil > w.tick) { g.fillStyle = 'rgba(120,190,60,.45)'; g.beginPath(); g.arc(p.x, p.y - lift, half * 1.12, 0, TAU); g.fill(); }
      if (m.markUntil > w.tick) { g.strokeStyle = '#F07A3A'; g.lineWidth = 2.4; g.setLineDash([4, 4]); g.lineDashOffset = breeze * 0.03; g.beginPath(); g.arc(p.x, p.y - lift, half * 1.22, 0, TAU); g.stroke(); g.setLineDash([]); }
      // Leaves shaken loose where a flying pest pushes through what's planted under it.
      if (flies && !this.calm && isCrossing(w, m)) for (let i = 0; i < 3; i++) {
        const q = (breeze * 0.0016 + i / 3 + m.id * 0.37) % 1, a = i * 2.1 + m.id;
        g.fillStyle = look.hedge[3]; g.globalAlpha = 0.9 * (1 - q); g.beginPath(); g.ellipse(p.x + Math.cos(a) * (8 + q * 14), p.y + 4 + Math.sin(a) * 6 + q * 8, 3.4, 1.8, a + q * 4, 0, TAU); g.fill(); g.globalAlpha = 1;
      }
      const stride = m.lands > w.tick ? 0.5 : flies ? (w.tick * 0.11 + o.ahead * 0.11 + m.id * 0.3) % 1 : (p.d * (m.kind === 'aphid' ? 2.2 : 1.3) + m.id * 0.37) % 1;
      g.save(); g.translate(p.x, p.y - lift); g.rotate(turned);
      g.drawImage(sprite(m.kind, size * px, stride, 0, up > 0 ? 0.5 : 0, raging), -size / 2, -size / 2, size, size);
      if (w.tick - m.hurt <= 2 && !this.calm) { g.globalAlpha = 0.55; g.globalCompositeOperation = 'lighter'; g.drawImage(sprite(m.kind, size * px, stride, 0, up > 0 ? 0.5 : 0, raging), -size / 2, -size / 2, size, size); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      g.restore();
      if (m.stunned > w.tick) for (let i = 0; i < 3; i++) { const q = breeze * 0.006 + (i * TAU) / 3, sx = p.x + Math.cos(q) * half * 0.8, sy = p.y - lift - half * 0.9 + Math.sin(q) * 4; g.fillStyle = look.ink; g.beginPath(); g.arc(sx, sy, 3.6, 0, TAU); g.fill(); g.fillStyle = '#FFE28A'; g.beginPath(); g.arc(sx, sy, 2.4, 0, TAU); g.fill(); }
      if (m.hp < m.max && !pest.boss) this.bar(p.x, p.y - lift - half - 7, Math.max(16, half * 1.8), m.hp / m.max);
    }
    // A boss's strength runs along the top hedge.
    const boss = w.mobs.find((m) => PESTS[m.kind].boss);
    if (boss) {
      const W = this.field.size.x * CELL * 0.62, x = this.geo.vw / 2 - W / 2, y = (TOP - 11) / 2;
      g.fillStyle = look.ink; g.beginPath(); g.roundRect(x - 3, y - 3, W + 6, 17, 8); g.fill();
      g.fillStyle = '#5B2A22'; g.beginPath(); g.roundRect(x, y, W, 11, 5); g.fill();
      g.fillStyle = '#E2563C'; g.beginPath(); g.roundRect(x, y, Math.max(6, W * (boss.hp / boss.max)), 11, 5); g.fill();
      g.font = '800 12px Fraunces, Georgia, serif'; g.textAlign = 'center'; g.lineWidth = 3.4; g.strokeStyle = look.ink; g.lineJoin = 'round'; g.strokeText(PESTS[boss.kind].name, this.geo.vw / 2, y + 9.6); g.fillStyle = '#FFF6DE'; g.fillText(PESTS[boss.kind].name, this.geo.vw / 2, y + 9.6);
    }
  }
  private bar(x: number, y: number, w: number, k: number) {
    const { g, look } = this;
    g.fillStyle = look.ink; g.beginPath(); g.roundRect(x - w / 2 - 1.4, y - 1.4, w + 2.8, 6.6, 3.3); g.fill();
    g.fillStyle = k > 0.6 ? '#7CC04A' : k > 0.3 ? '#F0B23C' : '#E2563C'; g.beginPath(); g.roundRect(x - w / 2, y, Math.max(2.5, w * k), 3.8, 1.9); g.fill();
  }

  private drawAim(a: NonNullable<Pointing['aiming']>, breeze: number) {
    const rain = a.power === 'rain';
    this.disc(a.at, POWERS[a.power].radius, rain ? 'rgba(96,170,215,.32)' : 'rgba(217,150,70,.32)', rain ? '#2F7FB0' : '#9A5B1E', breeze * 2);
  }

  private drawFx(now: number) {
    const { g, look } = this;
    this.fx = this.fx.filter((e) => now - e.t0 < e.ms);
    for (const e of this.fx) {
      const t = (now - e.t0) / e.ms;
      if (t < 0) continue;
      g.lineCap = 'round'; g.lineJoin = 'round';
      if (e.k === 'ring') {
        g.globalAlpha = (1 - t) * 0.75; g.strokeStyle = e.c; g.lineWidth = e.w * (1 - t * 0.6); g.beginPath(); g.arc(X(e.at.x), Y(e.at.y), e.r * CELL * (0.25 + 0.75 * (1 - (1 - t) ** 2)), 0, TAU); g.stroke();
      } else if (e.k === 'bit') {
        const x = X(e.at.x + e.v.x * t * 0.75), y = Y(e.at.y + e.v.y * t * 0.75 + e.fall * t * t * 0.35);
        g.globalAlpha = 1 - t * t; g.fillStyle = look.ink; g.beginPath(); g.arc(x, y, e.r * (1 - t * 0.5) + 0.9, 0, TAU); g.fill(); g.fillStyle = e.c; g.beginPath(); g.arc(x, y, e.r * (1 - t * 0.5), 0, TAU); g.fill();
      } else if (e.k === 'word') {
        const x = X(e.at.x), y = Y(e.at.y) - 8 - t * 20, pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.4 : 1;
        g.globalAlpha = t > 0.65 ? (1 - t) / 0.35 : 1; g.font = `800 ${e.size * pop}px Fraunces, Georgia, serif`; g.textAlign = 'center'; g.lineWidth = 3.6; g.strokeStyle = look.night ? '#0B120A' : '#2A2010';
        g.strokeText(e.text, x, y); g.fillStyle = e.c; g.fillText(e.text, x, y);
      } else if (e.k === 'drop') {
        const x = X(e.at.x), y = Y(e.at.y) - (1 - t) * 34;
        g.globalAlpha = 0.85; g.strokeStyle = '#7FC4E8'; g.lineWidth = 2.2; if (t < 0.8) { g.beginPath(); g.moveTo(x + 2, y - 8); g.lineTo(x, y); g.stroke(); } else { g.beginPath(); g.ellipse(x, Y(e.at.y), 4, 2, 0, 0, TAU); g.stroke(); }
      } else if (e.k === 'acorn') {
        const x = X(e.at.x), y = Y(e.at.y) - (1 - t) * (1 - t) * 60;
        g.fillStyle = look.ink; g.beginPath(); g.ellipse(x, y, 5.6, 6.8, 0, 0, TAU); g.fill(); g.fillStyle = '#C98A3C'; g.beginPath(); g.ellipse(x, y + 1, 4.2, 5, 0, 0, TAU); g.fill(); g.fillStyle = '#6B4423'; g.beginPath(); g.ellipse(x, y - 3, 4.8, 2.8, 0, 0, TAU); g.fill();
      } else if (e.k === 'zz') this.zz(X(e.at.x), Y(e.at.y), t);
      else {
        const x0 = X(e.from.x), y0 = Y(e.from.y), x1 = X(e.to.x), y1 = Y(e.to.y), a = Math.atan2(y1 - y0, x1 - x0);
        if (e.k === 'tongue') {
          const k = t < 0.45 ? t / 0.45 : 1 - (t - 0.45) / 0.55, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
          for (const [c, w] of [[look.ink, 7], [e.c, 4]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke(); }
          g.fillStyle = look.ink; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); g.fillStyle = e.c; g.beginPath(); g.arc(x, y, 3.6, 0, TAU); g.fill();
        } else if (e.k === 'dart') {
          const k = Math.min(1, t * 1.25), x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
          // A feather, with a little wake behind it.
          g.save(); g.translate(x, y); g.rotate(a);
          g.globalAlpha = 0.5; g.strokeStyle = '#FFFFFF'; g.lineWidth = 1.6; g.beginPath(); for (const q of [-3, 3]) { g.moveTo(-11, q); g.lineTo(-11 - 15 * Math.min(1, k * 2), q); } g.stroke(); g.globalAlpha = 1;
          const vane = () => { g.beginPath(); g.moveTo(10, 0); g.quadraticCurveTo(2, -5, -8, -3.6); g.lineTo(-5.5, 0); g.lineTo(-8, 3.6); g.quadraticCurveTo(2, 5, 10, 0); g.closePath(); };
          vane(); g.strokeStyle = look.ink; g.lineWidth = 3; g.stroke(); g.fillStyle = e.c; g.fill(); g.lineWidth = 1.2; g.beginPath(); g.moveTo(-10, 0); g.lineTo(7, 0); g.stroke(); g.restore();
        } else if (e.k === 'zap') {
          g.globalAlpha = 1 - t; g.strokeStyle = e.c; g.lineWidth = 4.4; g.beginPath(); g.moveTo(x0, y0); const nx = -Math.sin(a) * 7, ny = Math.cos(a) * 7; g.lineTo(x0 + (x1 - x0) * 0.35 + nx, y0 + (y1 - y0) * 0.35 + ny); g.lineTo(x0 + (x1 - x0) * 0.65 - nx, y0 + (y1 - y0) * 0.65 - ny); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = '#FFFFFF'; g.lineWidth = 1.6; g.stroke();
        } else if (e.k === 'slash') {
          g.save(); g.translate(x1, y1); g.rotate(a + 0.6); g.globalAlpha = 1 - t; g.strokeStyle = look.ink; g.lineWidth = 7 * (1 - t) + 2; g.beginPath(); g.arc(-10, 0, 20, -1 + t * 0.6, -0.4 + t * 1.6); g.stroke(); g.strokeStyle = e.c; g.lineWidth = 4.6 * (1 - t) + 1; g.stroke(); g.restore();
        } else {
          // Quills: three short scratches where they land.
          g.save(); g.translate(x1, y1); g.rotate(a); g.globalAlpha = 1 - t; g.strokeStyle = e.c; g.lineWidth = 2; g.beginPath(); for (const q of [-5, 0, 5]) { g.moveTo(-6 + t * 5, q); g.lineTo(3 + t * 7, q * 0.7); } g.stroke(); g.restore();
        }
      }
      g.globalAlpha = 1;
    }
  }
}

export { ELEMENT_COLOUR };

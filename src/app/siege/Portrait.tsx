/** Garden Siege's creatures and gardens as pictures for buttons, cards and sheets. */
import { useLayoutEffect, useRef } from 'preact/hooks';
import { DEFENDERS, type DefenderId, PESTS, type PestId } from '../../content/siege';
import type { MapDef } from '../../content/siege-maps';
import { fieldOf, walksOf } from '../../core/siege/field';
import { waveOf } from '../../core/siege/waves';
import type { SiegeState } from '../../core/siege/run';
import { theme } from '../state';
import { type CreatureId, STILL, drawCreature } from './art';
import { type Rooted, bedSpots, drawGround, drawHedges, geoOf, lookNow, sproutAt } from './scene';

const dpr = () => Math.min(3, window.devicePixelRatio || 1);

/** A creature, `size` CSS pixels across. Pests face right; defenders look up at you. */
export function Portrait({ id, size = 34, level = 0, shade = false }: { id: CreatureId | 'bramble'; size?: number; level?: number; shade?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  void theme.value;
  useLayoutEffect(() => {
    const c = ref.current!, k = dpr(), g = c.getContext('2d')!;
    c.width = c.height = Math.round(size * k);
    if (id === 'bramble') {
      // A single bramble bush, drawn as it grows in the garden.
      const f = fieldOf('kitchen'), at = f.cellAt(4, 4), m = f.mids[at]!;
      g.scale((size * k) / 48, (size * k) / 48); g.translate(24 - (11 + m.x * 40), 23 - (27 + m.y * 40));
      drawHedges(g, f, lookNow(), [{ id: 1, kind: 'bramble', level: 0, cell: at }]);
      return;
    }
    const cid = id as CreatureId;
    // Wings and stings reach past the box; the rest fill the picture.
    const box = ['stagBeetle', 'dragonfly', 'kestrel', 'peacock', 'kingfisher', 'heron', 'fox'].includes(id) ? 138 : ['wasp', 'waspQueen', 'moth', 'porcupine', 'bumblebee', 'mole', 'grasshopper', 'greatSnail', 'snail', 'slug'].includes(id) ? 126 : 114;
    g.translate((size * k) / 2, (size * k) / 2); g.scale((size * k) / box, (size * k) / box);
    if (id in DEFENDERS && !STILL.has(cid)) g.rotate(-Math.PI / 2);
    drawCreature(g, cid, 0.12, level);
    if (shade) { g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(40,52,30,.55)'; g.fillRect(-200, -200, 400, 400); }
  }, [id, size, level, shade, theme.value]);
  return <canvas ref={ref} class="gs-portrait" style={{ width: `${size}px`, height: `${size}px` }} aria-hidden="true" />;
}

/** A garden's own ground, `width` CSS pixels across, with whatever grows in it. */
export function GardenPicture({ map, width, placed = [], seedlings = 20, height }: { map: MapDef; width: number; placed?: readonly Rooted[]; seedlings?: number; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  void theme.value;
  const f = fieldOf(map), geo = geoOf(f), h = height ?? (width * geo.vh) / geo.vw;
  useLayoutEffect(() => {
    const c = ref.current!, k = dpr(), g = c.getContext('2d')!, look = lookNow();
    c.width = Math.round(width * k); c.height = Math.round(h * k);
    const scale = Math.max((width * k) / geo.vw, 0.001);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    drawGround(g, f, look, walksOf(f, new Set(placed.map((p) => p.cell))) ?? []);
    drawHedges(g, f, look, placed);
    for (const p of placed) if (p.kind !== 'bramble') { const m = f.mids[p.cell]!; g.save(); g.translate(11 + m.x * 40, 27 + m.y * 40); g.scale(0.37, 0.37); if (!STILL.has(p.kind)) g.rotate(-Math.PI / 2); drawCreature(g, p.kind, 0.12, p.level); g.restore(); }
    for (const p of bedSpots(f, Math.max(1, seedlings)).slice(0, seedlings)) sproutAt(g, look, p.x, p.y, 0.86);
  }, [map.id, width, h, placed, seedlings, theme.value]);
  return <canvas ref={ref} class="gs-picture" style={{ width: `${width}px`, height: `${h}px` }} aria-hidden="true" />;
}

/** A wave's pests, kind by kind, most first. */
export function waveKinds(s: Pick<SiegeState, 'seed' | 'skill'>, wave: number): { kind: PestId; count: number; giants: number }[] {
  return waveOf(s, wave).map((g) => ({ kind: g.kind, count: g.count, giants: g.giants }));
}
export const pestLine = (kinds: { kind: PestId; count: number }[]) =>
  kinds.map(({ kind, count }) => `${count} ${count === 1 ? PESTS[kind].name.toLowerCase() : PESTS[kind].plural}`).join(', ');
export const coinWord = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
export const theGarden = (name: string) => name.replace(/^The /, 'the ');

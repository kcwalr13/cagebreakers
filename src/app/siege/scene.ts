/**
 * The painted garden: lawn, hedges, ponds, rock, mud, rich soil, rabbit holes, the seedling bed, the
 * pests' worn trail, and the bramble hedges with the defenders' beds in them. All of it is drawn in
 * code and holds still, so the stage draws it once and copies it. Every scattered tuft and pebble comes
 * from a fixed hash of its tile, so a garden always looks the same.
 */
import { DEFENDERS, type DefenderId, type Element } from '../../content/siege';
import { BRANCHES } from '../../content/siege-folk';
import { type Field, HEX_RADIUS, type Pt } from '../../core/siege/field';
import { type Ctx, INK, mix } from './art';

// ---- Measures --------------------------------------------------------------------------------------
/** Drawing units: tiles are CELL across; hedges run round the field, the seedling bed below it. */
export const CELL = 40;
export const SIDE = 11, TOP = 27, BED = 44, FOOT = 5;
export const X = (x: number) => SIDE + x * CELL, Y = (y: number) => TOP + y * CELL;
export interface Geo { vw: number; vh: number }
export const geoOf = (f: Field): Geo => ({ vw: SIDE * 2 + f.size.x * CELL, vh: TOP + f.size.y * CELL + BED + FOOT });
/** The field point (in tiles) under a drawing point. */
export const fieldAt = (d: Pt): Pt => ({ x: (d.x - SIDE) / CELL, y: (d.y - TOP) / CELL });

// ---- Looks -----------------------------------------------------------------------------------------
export interface Look {
  id: string;
  lawn: readonly [string, string, string];
  tuft: string; petal: readonly string[]; heart: string;
  hedge: readonly [string, string, string, string]; berry: string;
  soil: string; soilDark: string; furrow: string; wood: string; woodDark: string;
  trail: string; trailEdge: string; pebble: string;
  rock: readonly [string, string, string];
  water: readonly [string, string, string]; shore: string; foam: string; pad: string;
  mud: readonly [string, string];
  plate: string; ink: string; shade: string; text: string; paper: string;
  /** Night draws moonlight and fireflies. */
  night: boolean;
}

export const LOOKS: Record<'botanical' | 'night' | 'cottage' | 'greenhouse', Look> = {
  botanical: {
    id: 'botanical', lawn: ['#BFD58C', '#B3CB7E', '#C9DD9A'], tuft: '#8FAE58', petal: ['#FBF6E6', '#F2C6CF', '#F6DE8E'], heart: '#E9A83A',
    hedge: ['#2F5427', '#477C36', '#6FA347', '#A3CB6B'], berry: '#C2455A', soil: '#7A5636', soilDark: '#5B3D25', furrow: '#8E6743', wood: '#B98A55', woodDark: '#7E5932',
    trail: '#DCCB98', trailEdge: '#B7A36C', pebble: '#C2B285', rock: ['#E4E1D3', '#BDB9A8', '#8A8776'],
    water: ['#7FC0CF', '#5BA5BD', '#3F87A6'], shore: '#D9CC9C', foam: '#E6F6F4', pad: '#7FB24C', mud: ['#A5815A', '#866342'],
    plate: '#EEF2D6', ink: INK, shade: 'rgba(30,45,18,.26)', text: '#26331F', paper: '#FBFAF2', night: false,
  },
  night: {
    id: 'night', lawn: ['#33492B', '#2C4025', '#3B5432'], tuft: '#4E6E3E', petal: ['#C9D4DE', '#B99AB8', '#D8CB94'], heart: '#E0B353',
    hedge: ['#142814', '#27482A', '#3F6B3A', '#6C9C55'], berry: '#D86A7E', soil: '#4A3524', soilDark: '#2E2016', furrow: '#5C4330', wood: '#7C5A38', woodDark: '#4B3420',
    trail: '#6E6547', trailEdge: '#4B4530', pebble: '#8A8161', rock: ['#8C9488', '#697166', '#444B42'],
    water: ['#3F7A96', '#2B5E7C', '#1F4762'], shore: '#6B6447', foam: '#BFE0EE', pad: '#4F7D3C', mud: ['#5D4632', '#453322'],
    plate: '#C8D3AE', ink: '#0B120A', shade: 'rgba(0,0,0,.42)', text: '#E3EAD3', paper: '#1B2418', night: true,
  },
  cottage: {
    id: 'cottage', lawn: ['#CDE9AE', '#C1E1A0', '#D8F0BC'], tuft: '#98CB74', petal: ['#FFFFFF', '#FF9DBB', '#FFE07A'], heart: '#F0A23A',
    hedge: ['#4A7F45', '#64A658', '#8BCB72', '#C0EB9E'], berry: '#FF6F9C', soil: '#A07458', soilDark: '#7C563F', furrow: '#B5876A', wood: '#E3B98C', woodDark: '#B07A4F',
    trail: '#F3DFBE', trailEdge: '#D8B98E', pebble: '#DCC3A0', rock: ['#F3ECE6', '#D3C8D0', '#A294A8'],
    water: ['#A6DDF0', '#7FC6E4', '#5CA9D2'], shore: '#F3E1BE', foam: '#FFFFFF', pad: '#8BCB72', mud: ['#C49A78', '#A67B5B'],
    plate: '#FFF8EA', ink: '#43324E', shade: 'rgba(90,60,70,.22)', text: '#4B3B57', paper: '#FFFFFF', night: false,
  },
  greenhouse: {
    id: 'greenhouse', lawn: ['#B9E3C6', '#ABD9BA', '#C8ECD3'], tuft: '#74BC92', petal: ['#FFFFFF', '#FF9C86', '#FFE08A'], heart: '#F2A33A',
    hedge: ['#114535', '#1E6B4E', '#38A070', '#86DBA9'], berry: '#F2614C', soil: '#6F5641', soilDark: '#4C3A2B', furrow: '#836852', wood: '#DDE8E2', woodDark: '#8FA89C',
    trail: '#EDE6D2', trailEdge: '#C6C0A6', pebble: '#CFC7AC', rock: ['#F2F6F4', '#C6D3CC', '#8CA096'],
    water: ['#8AD0E6', '#4FAFD2', '#2D86B4'], shore: '#EDE6D2', foam: '#FFFFFF', pad: '#38A070', mud: ['#A98D6E', '#8A6F53'],
    plate: '#F7FFFA', ink: '#0B2A21', shade: 'rgba(10,50,38,.22)', text: '#10352A', paper: '#FFFFFF', night: false,
  },
};

/** The garden when night falls on it: bluer and darker than any look's own, so it shows in all four. */
export const MOONLIT: Look = {
  ...LOOKS.night, id: 'moonlit', lawn: [mix(LOOKS.night.lawn[0], '#26407A', 0.42), mix(LOOKS.night.lawn[1], '#1E3468', 0.42), mix(LOOKS.night.lawn[2], '#33508E', 0.42)],
  trail: mix(LOOKS.night.trail, '#4A5E96', 0.4), trailEdge: mix(LOOKS.night.trailEdge, '#24386E', 0.4), tuft: mix(LOOKS.night.tuft, '#3E62A8', 0.4), night: true,
};

/** The look the page wears now. */
export function lookNow(): Look {
  const c = document.documentElement.classList;
  return c.contains('theme-neon') ? LOOKS.greenhouse : c.contains('theme-newsprint') ? LOOKS.cottage : c.contains('theme-dark') ? LOOKS.night : LOOKS.botanical;
}

export const ELEMENT_COLOUR: Record<Element, string> = {
  water: '#3F8FC4', earth: '#A06A3A', air: '#B9A7DA', sun: '#F0A92E', teeth: '#C2543A', paws: '#8E7A4E', stores: '#E0A33A', wings: '#6C6CB8', shadow: '#4B4F63', glow: '#D9C63A',
  song: '#4A97CE', beak: '#C0603A', sky: '#3FA795', spores: '#B8528A', vines: '#5E9E3C', snappers: '#D9574E',
};

// ---- Helpers ---------------------------------------------------------------------------------------
const TAU = Math.PI * 2;
/** A fixed number from 0 to 1 for a tile and a purpose. */
export function hash(c: number, k: number): number {
  let x = Math.imul(c + 101, 374761393) ^ Math.imul(k + 17, 668265263);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
const disc = (g: Ctx, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const oval = (g: Ctx, x: number, y: number, rx: number, ry: number, rot: number, c: string) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill(); };
const box = (g: Ctx, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

/** A tile's outline on `p`, grown (or, below 0, shrunk) by `by`, with corners rounded by `round` on squares. */
export function tilePath(p: Ctx | Path2D, f: Field, c: number, by = 0, round = 0) {
  const m = f.mids[c]!, x = X(m.x), y = Y(m.y);
  if (f.shape === 'square') {
    const h = CELL / 2 + by;
    if (round) p.roundRect(x - h, y - h, h * 2, h * 2, round); else p.rect(x - h, y - h, h * 2, h * 2);
    return;
  }
  const r = HEX_RADIUS * CELL + by * 1.1547;
  for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 2; p[i ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); }
  p.closePath();
}
const cellsWith = (f: Field, t: string) => Array.from({ length: f.cells }, (_, c) => c).filter((c) => f.terrain[c] === t);

/** Each rabbit hole's pair, numbered from 1 in reading order, so partners share a colour. */
export function holePairs(f: Field): Map<number, number> {
  const out = new Map<number, number>();
  for (let c = 0; c < f.cells; c++) if (f.holeTo[c]! > c) { const n = out.size / 2 + 1; out.set(c, n); out.set(f.holeTo[c]!, n); }
  return out;
}
export const PAIR_COLOUR = ['#F0B23C', '#5BB0DC', '#E8799A'];

/** A tangle of leaves over a stretch: rows of rounded clumps, lit from above. */
function foliage(g: Ctx, look: Look, x: number, y: number, w: number, h: number, seed: number, size = 7) {
  const [, mid, light, tip] = look.hedge;
  const cols = Math.ceil(w / size), rows = Math.max(1, Math.round(h / size));
  for (const [k, colour, r] of [[0, mid, 0.78], [1, light, 0.5], [2, tip, 0.24]] as const) {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const n = seed + j * 997 + i;
      if (k && hash(n, k + 30) < 0.25 * k) continue;
      disc(g, x + (i + 0.5 + (hash(n, k) - 0.5) * 0.7) * (w / cols), y + (j + 0.5 + (hash(n, k + 9) - 0.5) * 0.6) * (h / rows) - k * 1.1, size * r * (0.8 + hash(n, k + 20) * 0.45), colour);
    }
  }
}

function flower(g: Ctx, x: number, y: number, r: number, petal: string, heart: string) {
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + x; disc(g, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72, petal); }
  disc(g, x, y, r * 0.62, heart);
}

// ---- The ground ------------------------------------------------------------------------------------
/** A pool of something over a set of tiles, in layers from the outside in, each rounding off into its neighbours. */
function pool(g: Ctx, f: Field, cells: readonly number[], layers: readonly (readonly [number, string])[]) {
  const on = new Set(cells);
  for (const [by, colour] of layers) {
    g.strokeStyle = colour; g.fillStyle = colour; g.lineCap = 'round'; g.lineJoin = 'round';
    const w = CELL + by * 2;
    g.lineWidth = w * (f.shape === 'hex' ? 1.04 : 0.98);
    g.beginPath();
    for (const c of cells) {
      const a = f.mids[c]!;
      g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(a.x) + 0.01, Y(a.y));
      for (const n of f.nbrs[c]!) if (n > c && on.has(n)) { const b = f.mids[n]!; g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(b.x), Y(b.y)); }
    }
    g.stroke();
    // Where tiles meet at a corner, the ground between their middles fills in too.
    g.beginPath();
    for (const c of cells) {
      const m = f.mids[c]!;
      if (f.shape === 'square') {
        if (f.colOf(c) < f.w - 1 && on.has(c + 1) && on.has(c + f.w) && on.has(c + f.w + 1)) g.rect(X(m.x), Y(m.y), CELL, CELL);
      } else for (const n of f.nbrs[c]!) for (const o of f.nbrs[c]!) if (n > c && o > n && on.has(n) && on.has(o) && f.nbrs[n]!.includes(o)) { const p = f.mids[n]!, q = f.mids[o]!; g.moveTo(X(m.x), Y(m.y)); g.lineTo(X(p.x), Y(p.y)); g.lineTo(X(q.x), Y(q.y)); }
    }
    g.fill();
  }
}

function boulder(g: Ctx, look: Look, x: number, y: number, r: number, n: number) {
  const pts = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU + hash(n, 3) * 0.5, q = r * (0.9 + hash(n, 40 + i) * 0.2); return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.94] as const; });
  const trace = (k: number, dx = 0, dy = 0) => {
    g.beginPath();
    pts.forEach(([px, py], i) => {
      const [qx, qy] = pts[(i + 1) % 8]!;
      const mx = (px + qx) / 2, my = (py + qy) / 2;
      const at = (vx: number, vy: number) => [x + (vx - x) * k + dx, y + (vy - y) * k + dy] as const;
      const [ax, ay] = at(px, py), [bx, by] = at(mx, my);
      if (!i) { const [lx, ly] = pts[7]!; const [sx, sy] = at((lx + px) / 2, (ly + py) / 2); g.moveTo(sx, sy); }
      g.quadraticCurveTo(ax, ay, bx, by);
    });
    g.closePath();
  };
  g.fillStyle = look.shade; trace(1.04, 2.5, 4); g.fill();
  g.fillStyle = look.rock[2]; trace(1); g.fill();
  g.strokeStyle = look.ink; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
  g.fillStyle = look.rock[1]; trace(0.9, -0.8, -1.6); g.fill();
  g.fillStyle = look.rock[0]; trace(0.62, -2.6, -4); g.fill();
  g.strokeStyle = look.rock[2]; g.lineWidth = 1.3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + r * 0.1, y + r * 0.2); g.lineTo(x + r * 0.34, y + r * 0.38); g.lineTo(x + r * 0.28, y + r * 0.62); g.stroke();
  if (hash(n, 5) < 0.5) for (let i = 0; i < 4; i++) disc(g, x - r * 0.5 + i * 3.4, y + r * 0.5 + hash(n, i) * 5, 2.4 + hash(n, i + 4) * 1.6, mix(look.hedge[2], look.rock[1], 0.15));
}

/** Everything that never changes in a garden, for one look. */
export function drawGround(g: Ctx, f: Field, look: Look, walks: readonly (readonly number[])[] = []) {
  const { vw, vh } = geoOf(f), W = f.size.x * CELL, H = f.size.y * CELL, x0 = X(0), y0 = Y(0), y1 = y0 + H;
  // The hedge all round, on its own shadow.
  g.fillStyle = look.shade; box(g, 2, 4, vw - 3, vh - 4, 14); g.fill();
  g.fillStyle = look.hedge[0]; box(g, 1, 1, vw - 2, vh - FOOT - 1, 13); g.fill();
  g.save(); box(g, 1, 1, vw - 2, vh - FOOT - 1, 13); g.clip();
  foliage(g, look, 0, 0, vw, TOP, 11);
  foliage(g, look, 0, TOP, SIDE + 2, H + BED, 5000); foliage(g, look, x0 + W - 2, TOP, SIDE + 2, H + BED, 9000);
  g.restore();
  for (let i = 0; i < vw / 34; i++) if (hash(i, 77) < 0.6) flower(g, 12 + i * 34 + hash(i, 78) * 14, 6 + hash(i, 79) * 12, 2.3, look.petal[i % 3]!, look.heart);

  // The lawn, in its mown squares, a little sunk below the hedge.
  const lawn = new Path2D();
  for (let c = 0; c < f.cells; c++) tilePath(lawn, f, c, 0.4);
  g.fillStyle = look.shade; const edge = new Path2D(); for (let c = 0; c < f.cells; c++) tilePath(edge, f, c, 2.2); g.fill(edge);
  if (f.shape === 'hex') { g.fillStyle = mix(look.hedge[1], look.lawn[1], 0.35); g.fillRect(x0 - 1, y0 - 1, W + 2, H + 2); }
  for (let c = 0; c < f.cells; c++) {
    const r = f.rowOf(c), k = f.colOf(c);
    const shade = f.shape === 'square' ? (r + k) % 2 : (((k - Math.floor(r / 2) - (r % 2 ? 0 : 0)) % 3) + 3 + (r % 2 ? 1 : 0)) % 3;
    g.fillStyle = look.lawn[shade]!; g.beginPath(); tilePath(g, f, c, 0.35); g.fill();
  }
  g.save(); g.clip(lawn);
  // Shade from the hedge above, and light falling across.
  const top = g.createLinearGradient(0, y0, 0, y0 + 26); top.addColorStop(0, look.shade); top.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = top; g.fillRect(x0, y0, W, 26);
  const sun = g.createRadialGradient(x0 + W * 0.3, y0 + H * 0.25, 10, x0 + W * 0.5, y0 + H * 0.5, Math.max(W, H) * 0.8);
  sun.addColorStop(0, look.night ? 'rgba(190,215,240,.10)' : 'rgba(255,252,214,.26)'); sun.addColorStop(0.6, 'rgba(255,255,255,0)'); sun.addColorStop(1, look.night ? 'rgba(0,0,0,.28)' : 'rgba(40,60,20,.13)');
  g.fillStyle = sun; g.fillRect(x0, y0, W, H);
  // Tufts, and here and there a daisy.
  g.lineCap = 'round'; g.lineWidth = 1.5; g.strokeStyle = look.tuft;
  g.beginPath();
  for (let c = 0; c < f.cells; c++) {
    if (!f.walkable(c)) continue;
    const m = f.mids[c]!;
    for (let i = 0; i < 2; i++) {
      if (hash(c, i) < 0.35) continue;
      const x = X(m.x) + (hash(c, i + 3) - 0.5) * 30, y = Y(m.y) + (hash(c, i + 6) - 0.5) * 28;
      g.moveTo(x - 3, y - 3.4); g.lineTo(x - 0.8, y); g.moveTo(x + 0.4, y - 4.6); g.lineTo(x, y); g.moveTo(x + 3.4, y - 3); g.lineTo(x + 0.9, y);
    }
  }
  g.stroke();
  g.restore();
  for (let c = 0; c < f.cells; c++) if (f.terrain[c] === 'lawn' && hash(c, 50) < 0.075) { const m = f.mids[c]!; flower(g, X(m.x) + (hash(c, 51) - 0.5) * 22, Y(m.y) + (hash(c, 52) - 0.5) * 22, 1.9, look.petal[Math.floor(hash(c, 53) * 3)]!, look.heart); }

  drawTrails(g, f, look, walks);

  // Rich soil: a dug bed, raked in rows, with shoots coming up.
  for (const c of cellsWith(f, 'rich')) {
    const m = f.mids[c]!, x = X(m.x), y = Y(m.y);
    g.fillStyle = look.soilDark; g.beginPath(); tilePath(g, f, c, -1.5, 9); g.fill();
    g.fillStyle = look.soil; g.beginPath(); tilePath(g, f, c, -3.5, 8); g.fill();
    g.strokeStyle = look.furrow; g.lineWidth = 2.4; g.lineCap = 'round';
    g.beginPath(); for (const dy of [-9, 0, 9]) { g.moveTo(x - 11, y + dy); g.lineTo(x + 11, y + dy); } g.stroke();
    for (const [dx, dy] of [[-8, -10], [6, -10], [-1, -1], [10, -1], [-9, 8], [5, 8]] as const) sproutAt(g, look, x + dx, y + dy, 0.55);
  }
  // Mud.
  const mud = cellsWith(f, 'mud');
  if (mud.length) {
    pool(g, f, mud, [[-1.5, mix(look.mud[1], look.lawn[0], 0.35)], [-4, look.mud[1]], [-7, look.mud[0]]]);
    for (const c of mud) { const m = f.mids[c]!; for (let i = 0; i < 4; i++) { const r = 1.6 + hash(c, i) * 2; const x = X(m.x) + (hash(c, i + 4) - 0.5) * 26, y = Y(m.y) + (hash(c, i + 8) - 0.5) * 24; disc(g, x, y, r + 0.9, look.mud[1]); disc(g, x - 0.4, y - 0.5, r, mix(look.mud[0], '#FFFFFF', 0.22)); } }
  }
  // Ponds: a sandy shore, then water deepening, lilies, and reeds.
  const pond = cellsWith(f, 'pond');
  if (pond.length) {
    pool(g, f, pond, [[3.5, look.trailEdge], [2, look.shore], [-1.5, look.foam], [-3, look.water[0]], [-8, look.water[1]], [-14, look.water[2]]]);
    for (const c of pond) {
      const m = f.mids[c]!, x = X(m.x), y = Y(m.y);
      if (hash(c, 60) < 0.42) {
        const px = x + (hash(c, 61) - 0.5) * 16, py = y + (hash(c, 62) - 0.5) * 16, a = hash(c, 63) * TAU;
        g.fillStyle = mix(look.pad, look.ink, 0.25); g.beginPath(); g.moveTo(px + 0.6, py + 1.2); g.arc(px + 0.6, py + 1.2, 7, a, a + TAU * 0.86); g.fill();
        g.fillStyle = look.pad; g.beginPath(); g.moveTo(px, py); g.arc(px, py, 6.6, a, a + TAU * 0.86); g.fill();
        if (hash(c, 64) < 0.5) flower(g, px - 1, py - 1, 2.3, look.petal[1]!, look.heart);
      }
    }
  }
  for (const c of cellsWith(f, 'rock')) { const m = f.mids[c]!; boulder(g, look, X(m.x), Y(m.y), CELL * 0.5, c); }
  // Rabbit holes: a mound of dug earth round a dark way down, flagged in its pair's colour.
  const pairs = holePairs(f);
  for (const [c, n] of pairs) {
    const m = f.mids[c]!, x = X(m.x), y = Y(m.y), colour = PAIR_COLOUR[n - 1]!;
    for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; disc(g, x + Math.cos(a) * 14, y + 1 + Math.sin(a) * 11.5, 4.4 + hash(c, i) * 1.8, i % 2 ? look.soil : look.furrow); }
    oval(g, x, y + 1, 12.5, 9.8, 0, look.soilDark);
    const deep = g.createRadialGradient(x, y + 4, 1, x, y, 12); deep.addColorStop(0, '#0E0906'); deep.addColorStop(1, look.soilDark);
    g.fillStyle = deep; g.beginPath(); g.ellipse(x, y + 1.6, 10.6, 7.8, 0, 0, TAU); g.fill();
    g.strokeStyle = look.woodDark; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x + 13, y + 4); g.lineTo(x + 13, y - 15); g.stroke();
    g.fillStyle = colour; g.strokeStyle = look.ink; g.lineWidth = 1.2; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + 13, y - 16); g.lineTo(x + 2, y - 12); g.lineTo(x + 13, y - 7.5); g.closePath(); g.fill(); g.stroke();
  }

  // The gaps in the hedge: a trodden opening between two posts.
  for (const e of f.entries) {
    const x = X(f.mids[e]!.x), w = 27;
    g.fillStyle = look.trailEdge; box(g, x - w / 2 - 2, -2, w + 4, TOP + 8, 5); g.fill();
    g.fillStyle = look.trail; box(g, x - w / 2, -2, w, TOP + 9, 5); g.fill();
    for (const s of [-1, 1]) post(g, look, x + s * (w / 2 + 2.5), TOP - 4);
  }
  // The seedling bed: a timber frame round raked soil, its gates open to the lawn.
  const bx = x0 - 5, bw = W + 10, by = y1 + 4, bh = BED - 7;
  g.fillStyle = look.shade; box(g, bx + 1, by + 3, bw, bh, 7); g.fill();
  g.fillStyle = look.woodDark; box(g, bx, by, bw, bh, 6); g.fill();
  g.fillStyle = look.wood; box(g, bx + 1, by, bw - 2, bh - 3, 5); g.fill();
  g.fillStyle = look.soilDark; box(g, bx + 6, by + 5, bw - 12, bh - 12, 4); g.fill();
  g.fillStyle = look.soil; box(g, bx + 6, by + 7, bw - 12, bh - 14, 4); g.fill();
  g.strokeStyle = look.furrow; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath(); for (const dy of [by + 14, by + 26]) { g.moveTo(bx + 12, dy); g.lineTo(bx + bw - 12, dy); } g.stroke();
  for (const e of f.exits) {
    const x = X(f.mids[e]!.x), w = 26;
    g.fillStyle = look.trailEdge; box(g, x - w / 2 - 2, y1 - 3, w + 4, 14, 3); g.fill();
    g.fillStyle = look.trail; box(g, x - w / 2, y1 - 3, w, 15, 3); g.fill();
    for (const s of [-1, 1]) post(g, look, x + s * (w / 2 + 2), y1 + 7);
  }
}

function post(g: Ctx, look: Look, x: number, y: number) {
  disc(g, x + 1, y + 2, 4.6, look.shade); disc(g, x, y, 4.6, look.ink); disc(g, x, y, 3.5, look.wood); disc(g, x - 0.8, y - 0.9, 1.6, mix(look.wood, '#FFFFFF', 0.4));
}

/** A seedling: two leaves on a stem. */
export function sproutAt(g: Ctx, look: Look, x: number, y: number, k: number, lean = 0) {
  g.save(); g.translate(x, y); g.rotate(lean); g.scale(k, k);
  g.strokeStyle = look.hedge[1]; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 5); g.lineTo(0, -4); g.stroke();
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(s * 3, -12, s * 10, -9.5); g.quadraticCurveTo(s * 8, -1.5, 0, -3); g.closePath();
    g.strokeStyle = look.ink; g.lineWidth = 2; g.stroke(); g.fillStyle = s < 0 ? look.hedge[3] : look.hedge[2]; g.fill();
  }
  g.restore();
}

/** Where each of `n` seedlings stands in the bed: two rows, leaving the gates clear. */
export function bedSpots(f: Field, n: number): Pt[] {
  const y1 = Y(f.size.y), x0 = X(0) + 14, W = f.size.x * CELL - 28, gates = f.exits.map((e) => X(f.mids[e]!.x));
  for (let per = Math.max(10, Math.ceil(n / 2)); ; per++) {
    const spots: Pt[] = [];
    for (let i = 0; i < per * 2; i++) {
      const row = i % 2, x = x0 + ((Math.floor(i / 2) + (row ? 0.75 : 0.25)) * W) / per;
      if (row || !gates.some((gx) => Math.abs(gx - x) < 23)) spots.push({ x, y: y1 + (row ? 30 : 18) });
    }
    if (spots.length >= n) return spots.slice(0, n);
  }
}

/** The ways pests walk, worn into the lawn. */
export function drawTrails(g: Ctx, f: Field, look: Look, walks: readonly (readonly number[])[]) {
  if (!walks.length) return;
  const p = new Path2D();
  for (const walk of walks) {
    const first = f.mids[walk[0]!]!;
    p.moveTo(X(first.x), Y(-0.4));
    walk.forEach((c, i) => {
      const m = f.mids[c]!, prev = i ? walk[i - 1]! : -1;
      if (prev >= 0 && !f.nbrs[prev]!.includes(c)) p.moveTo(X(m.x), Y(m.y)); else p.lineTo(X(m.x), Y(m.y));
    });
    p.lineTo(X(f.mids[walk[walk.length - 1]!]!.x), Y(f.size.y + 0.15));
  }
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = mix(look.trailEdge, look.lawn[1], 0.55); g.lineWidth = CELL * 0.74; g.stroke(p);
  g.strokeStyle = mix(look.trail, look.trailEdge, 0.35); g.lineWidth = CELL * 0.64; g.stroke(p);
  g.strokeStyle = look.trail; g.lineWidth = CELL * 0.48; g.stroke(p);
  for (const walk of walks) for (const c of walk) for (let i = 0; i < 3; i++) {
    const m = f.mids[c]!;
    if (hash(c, i + 80) < 0.5) oval(g, X(m.x) + (hash(c, i + 83) - 0.5) * 20, Y(m.y) + (hash(c, i + 86) - 0.5) * 20, 1.8, 1.2, hash(c, i) * 3, look.pebble);
  }
}

// ---- What's planted --------------------------------------------------------------------------------
export interface Rooted { id: number; kind: DefenderId; level: number; cell: number }

/** The hedges the brambles make, growing into each other, with the defenders' beds in them. */
export function drawHedges(g: Ctx, f: Field, look: Look, placed: readonly Rooted[]) {
  if (!placed.length) return;
  const on = new Set(placed.map((p) => p.cell));
  const [dark, mid, light, tip] = look.hedge;
  const spine = new Path2D(), lumps = new Path2D();
  for (const { cell: c } of placed) {
    const a = f.mids[c]!, x = X(a.x), y = Y(a.y);
    spine.moveTo(x, y); spine.lineTo(x + 0.01, y);
    for (const n of f.nbrs[c]!) if (n > c && on.has(n)) { const b = f.mids[n]!; spine.moveTo(x, y); spine.lineTo(X(b.x), Y(b.y)); }
    // Uneven clumps round its edge.
    for (let i = 0; i < 7; i++) { const t = (i / 7) * TAU + hash(c, i) * 0.6, r = 12.4 + hash(c, i + 10) * 2, q = 4.6 + hash(c, i + 20) * 1.8; lumps.moveTo(x + Math.cos(t) * r + q, y + Math.sin(t) * r); lumps.arc(x + Math.cos(t) * r, y + Math.sin(t) * r, q, 0, TAU); }
  }
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.save(); g.translate(2.5, 4); g.strokeStyle = look.shade; g.lineWidth = CELL * 0.84; g.stroke(spine); g.restore();
  g.strokeStyle = look.ink; g.fillStyle = look.ink; g.lineWidth = CELL * 0.72 + 3.6; g.stroke(spine); g.lineWidth = 3.6; g.stroke(lumps);
  g.strokeStyle = dark; g.fillStyle = dark; g.lineWidth = CELL * 0.72; g.stroke(spine); g.fill(lumps);
  g.save(); g.translate(-0.8, -1.6); g.strokeStyle = mid; g.lineWidth = CELL * 0.58; g.stroke(spine); g.restore();
  for (const p of placed) {
    const c = p.cell, a = f.mids[c]!, x = X(a.x), y = Y(a.y);
    if (p.kind !== 'bramble') continue;
    for (let i = 0; i < 9; i++) {
      const t = hash(c, i + 30) * TAU, r = Math.sqrt(hash(c, i + 40)) * 13;
      oval(g, x + Math.cos(t) * r - 0.6, y + Math.sin(t) * r - 1.4, 4.7, 2.7, hash(c, i + 50) * TAU, i % 3 ? light : tip);
    }
    // Thorns on its open sides, and a berry or two.
    g.strokeStyle = tip; g.lineWidth = 1.7;
    g.beginPath();
    for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU + hash(c, i + 60), r = 13 + hash(c, i + 66) * 3; g.moveTo(x + Math.cos(t) * r, y + Math.sin(t) * r); g.lineTo(x + Math.cos(t + 0.16) * (r + 5), y + Math.sin(t + 0.16) * (r + 5)); }
    g.stroke();
    for (let i = 0; i < 2; i++) { const t = hash(c, i + 70) * TAU, r = 4 + hash(c, i + 73) * 8, bx = x + Math.cos(t) * r, by = y + Math.sin(t) * r; disc(g, bx, by, 3.3, look.ink); disc(g, bx, by, 2.4, look.berry); disc(g, bx - 0.8, by - 0.9, 0.8, '#FFFFFF'); }
  }
  for (const p of placed) if (p.kind !== 'bramble') drawPlate(g, f, look, p);
  drawCompanions(g, f, look, placed);
}

/** A defender's bed: a pale round of leaves, ringed in its elements' colours, with a pip for each level. */
function drawPlate(g: Ctx, f: Field, look: Look, p: Rooted) {
  const m = f.mids[p.cell]!, x = X(m.x), y = Y(m.y), els = DEFENDERS[p.kind].elements, two = DEFENDERS[p.kind].tier >= 2;
  const tier = DEFENDERS[p.kind].tier, r = CELL * (tier === 4 ? 0.58 : tier === 3 ? 0.5 : 0.43);
  if (tier === 4) disc(g, x, y, r + 5, look.ink);
  if (tier === 4) disc(g, x, y, r + 3.6, '#F6CE58');
  disc(g, x, y, r + 1.6, look.ink);
  if (!els.length) disc(g, x, y, r, '#E0A63C');
  else els.forEach((e, i) => { g.fillStyle = ELEMENT_COLOUR[e]; g.beginPath(); g.moveTo(x, y); const a = -Math.PI / 2 + (i * TAU) / els.length + 0.5; g.arc(x, y, r, a, a + TAU / els.length); g.fill(); });
  const plate = g.createRadialGradient(x - 4, y - 5, 2, x, y, r - 3);
  plate.addColorStop(0, mix(look.plate, '#FFFFFF', 0.4)); plate.addColorStop(1, mix(look.plate, look.hedge[2], 0.28));
  g.fillStyle = plate; g.beginPath(); g.arc(x, y, r - (two ? 4 : 3), 0, TAU); g.fill();
  if (two) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r - 0.9, 0, TAU); g.stroke(); }
}

/** A mark between two defenders that make each other stronger: a blossom between companions, a paw between kin. */
function drawCompanions(g: Ctx, f: Field, look: Look, placed: readonly Rooted[]) {
  const by = new Map(placed.map((p) => [p.cell, p]));
  for (const p of placed) {
    const own = DEFENDERS[p.kind].elements;
    if (!own.length) continue;
    for (const n of f.nbrs[p.cell]!) {
      const q = by.get(n);
      if (!q || n < p.cell) continue;
      const other = DEFENDERS[q.kind].elements, folk = BRANCHES[own[0]!].folk;
      if (!other.length || (folk !== 'wild' && folk !== 'burrow')) continue;
      if (folk === 'burrow') {
        if (!other.some((e) => own.includes(e))) continue;
        const a = f.mids[p.cell]!, b = f.mids[n]!, x = X((a.x + b.x) / 2), y = Y((a.y + b.y) / 2);
        disc(g, x, y, 5.8, look.ink); disc(g, x, y, 4.4, '#FFF3D6'); disc(g, x, y + 1, 1.9, '#A0522D'); for (const [i, j] of [[-2.2, -1], [0, -2.3], [2.2, -1]] as const) disc(g, x + i, y + j, 0.95, '#A0522D');
        continue;
      }
      if (!other.some((e) => !own.includes(e)) && !own.some((e) => !other.includes(e))) continue;
      if (!other.length) continue;
      const a = f.mids[p.cell]!, b = f.mids[n]!, x = X((a.x + b.x) / 2), y = Y((a.y + b.y) / 2);
      disc(g, x, y, 5.6, look.ink); flower(g, x, y, 2.7, '#FFFFFF', '#F0B23C');
    }
  }
}

/** The brushes Garden Siege's creatures are drawn with: colours, outlined and shaded bodies, limbs, lines, eyes and wings. */
export type Ctx = CanvasRenderingContext2D;
export const INK = '#22301B';
export const TAU = Math.PI * 2;

// ---- Colour ----------------------------------------------------------------------------------------
export const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
/** Mixes two colours: 0 is all of the first, 1 all of the second. */
export function mix(a: string, b: string, k: number): string {
  const x = rgb(a), y = rgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * k).toString(16).padStart(2, '0')).join('')}`;
}
export const lit = (c: string, k = 0.35) => mix(c, '#FFFBE8', k);
export const dim = (c: string, k = 0.35) => mix(c, '#1B2416', k);

// ---- Shapes ----------------------------------------------------------------------------------------
export const ell = (x: number, y: number, rx: number, ry = rx, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, TAU); return p; };
export const svg = (d: string) => new Path2D(d);

export interface Part { p: Path2D; c: string; /** Middle and size of its shading, when it's round. */ r?: [number, number, number] }
export const part = (p: Path2D, c: string, r?: [number, number, number]): Part => ({ p, c, ...(r ? { r } : {}) });

/** Draws parts as one body: an ink outline round them all together, then each filled and shaded. */
export function body(g: Ctx, parts: Part[], outline = 5.5) {
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = INK; g.lineWidth = outline;
  for (const x of parts) g.stroke(x.p);
  for (const x of parts) {
    if (x.r) {
      const [cx, cy, r] = x.r;
      const gr = g.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r);
      gr.addColorStop(0, lit(x.c, 0.38)); gr.addColorStop(0.55, x.c); gr.addColorStop(1, dim(x.c, 0.3));
      g.fillStyle = gr;
    } else g.fillStyle = x.c;
    g.fill(x.p);
  }
}
/** A limb: a thick line with an ink edge. */
export function limb(g: Ctx, pts: number[], w: number, c: string, outline = 2.6) {
  const p = new Path2D();
  p.moveTo(pts[0]!, pts[1]!);
  if (pts.length === 6) p.quadraticCurveTo(pts[2]!, pts[3]!, pts[4]!, pts[5]!);
  else for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i]!, pts[i + 1]!);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = w + outline * 2; g.stroke(p);
  g.strokeStyle = c; g.lineWidth = w; g.stroke(p);
}
export const line = (g: Ctx, d: string, c: string, w: number) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(svg(d)); };
export const dot = (g: Ctx, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
/** An eye looking ahead: white, a pupil, a glint. */
export function eye(g: Ctx, x: number, y: number, r: number, white = '#FBF8E6', pupil = INK) {
  dot(g, x, y, r + 1.8, INK); dot(g, x, y, r, white); dot(g, x + r * 0.28, y, r * 0.58, pupil); dot(g, x + r * 0.05, y - r * 0.3, r * 0.2, '#FFFFFF');
}
/** Both sides of a creature that's the same above and below its middle line. */
export function both(g: Ctx, draw: (side: 1 | -1) => void) { draw(1); g.save(); g.scale(1, -1); draw(1); g.restore(); }
export const gloss = (g: Ctx, p: Path2D, a = 0.4) => { g.fillStyle = `rgba(255,255,245,${a})`; g.fill(p); };

export type Draw = (g: Ctx, t: number, o: { level: number; act: number; mood: number }) => void;
export const wave = (t: number, ahead = 0) => Math.sin((t + ahead) * TAU);
export const GOLD = '#F0C84B';

export function birdHead(g: Ctx, x: number, r: number, c: string, beak: string, peck: number) {
  body(g, [part(svg(`M${x + r * 0.6 + peck} -5L${x + r + 16 + peck} 0L${x + r * 0.6 + peck} 5Z`), beak), part(ell(x + peck, 0, r, r * 0.95), c, [x + peck, 0, r])], 4.8);
}

export function wings(g: Ctx, t: number, d: string, c: string, edge = INK, beat = 1) {
  const k = 0.62 + 0.38 * Math.abs(wave(t * beat));
  for (const side of [1, -1]) {
    g.save(); g.scale(1, side * k);
    const p = svg(d);
    g.lineJoin = 'round'; g.strokeStyle = edge; g.lineWidth = 5; g.stroke(p); g.fillStyle = c; g.fill(p);
    g.restore();
  }
}

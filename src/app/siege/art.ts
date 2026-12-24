/**
 * Garden Siege's creatures, drawn in code: every pest and defender seen from above, facing right, in a
 * 100 × 100 box about its middle, with an ink outline and rounded shading. Nothing here is a picture
 * file. `sprite` keeps each frame it has drawn, so a crowded garden only copies pixels.
 */
import type { DefenderId, PestId } from '../../content/siege';

export type Ctx = CanvasRenderingContext2D;
export type CreatureId = PestId | Exclude<DefenderId, 'bramble'>;

export const INK = '#22301B';
const TAU = Math.PI * 2;

// ---- Colour ----------------------------------------------------------------------------------------
const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
/** Mixes two colours: 0 is all of the first, 1 all of the second. */
export function mix(a: string, b: string, k: number): string {
  const x = rgb(a), y = rgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * k).toString(16).padStart(2, '0')).join('')}`;
}
const lit = (c: string, k = 0.35) => mix(c, '#FFFBE8', k);
const dim = (c: string, k = 0.35) => mix(c, '#1B2416', k);

// ---- Shapes ----------------------------------------------------------------------------------------
const ell = (x: number, y: number, rx: number, ry = rx, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, TAU); return p; };
const svg = (d: string) => new Path2D(d);

interface Part { p: Path2D; c: string; /** Middle and size of its shading, when it's round. */ r?: [number, number, number] }
const part = (p: Path2D, c: string, r?: [number, number, number]): Part => ({ p, c, ...(r ? { r } : {}) });

/** Draws parts as one body: an ink outline round them all together, then each filled and shaded. */
function body(g: Ctx, parts: Part[], outline = 5.5) {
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
function limb(g: Ctx, pts: number[], w: number, c: string, outline = 2.6) {
  const p = new Path2D();
  p.moveTo(pts[0]!, pts[1]!);
  if (pts.length === 6) p.quadraticCurveTo(pts[2]!, pts[3]!, pts[4]!, pts[5]!);
  else for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i]!, pts[i + 1]!);
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = INK; g.lineWidth = w + outline * 2; g.stroke(p);
  g.strokeStyle = c; g.lineWidth = w; g.stroke(p);
}
const line = (g: Ctx, d: string, c: string, w: number) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(svg(d)); };
const dot = (g: Ctx, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
/** An eye looking ahead: white, a pupil, a glint. */
function eye(g: Ctx, x: number, y: number, r: number, white = '#FBF8E6', pupil = INK) {
  dot(g, x, y, r + 1.8, INK); dot(g, x, y, r, white); dot(g, x + r * 0.28, y, r * 0.58, pupil); dot(g, x + r * 0.05, y - r * 0.3, r * 0.2, '#FFFFFF');
}
/** Both sides of a creature that's the same above and below its middle line. */
function both(g: Ctx, draw: (side: 1 | -1) => void) { draw(1); g.save(); g.scale(1, -1); draw(1); g.restore(); }
const gloss = (g: Ctx, p: Path2D, a = 0.4) => { g.fillStyle = `rgba(255,255,245,${a})`; g.fill(p); };

// ---- Pests -----------------------------------------------------------------------------------------
type Draw = (g: Ctx, t: number, o: { level: number; act: number; mood: number }) => void;
const wave = (t: number, ahead = 0) => Math.sin((t + ahead) * TAU);

/** A soft body on its pale foot, the tail swinging a little, and eyes out on stalks. */
function slugBody(g: Ctx, t: number, c: string, w = 1) {
  const s = wave(t) * 3, k = wave(t, 0.25) * 5;
  const skin = (q: number) => svg(`M${40 + s} 0C${40 + s} ${-14 * w * q} ${24} ${-17 * w * q} 6 ${-16 * w * q}C-14 ${-15 * w * q} -30 ${-10 * w * q + k * 0.6} ${-47 * q - s} ${k}C-30 ${10 * w * q + k * 0.6} -14 ${15 * w * q} 6 ${16 * w * q}C24 ${17 * w * q} ${40 + s} ${14 * w * q} ${40 + s} 0Z`);
  both(g, () => {
    limb(g, [32 + s, -8 * w, 42 + s, -14, 47 + s, -18 - wave(t, 0.2) * 2], 4.4, c, 2.2);
    dot(g, 48 + s, -18.5 - wave(t, 0.2) * 2, 7.6, INK); dot(g, 48 + s, -18.5 - wave(t, 0.2) * 2, 5.6, '#FFF9E8'); dot(g, 50 + s, -18.5 - wave(t, 0.2) * 2, 3, INK);
  });
  body(g, [part(skin(1.1), mix(c, '#FFF3D6', 0.55), [4, 0, 44])]);
  g.fillStyle = c; g.fill(skin(0.8));
}

const slug: Draw = (g, t) => {
  slugBody(g, t, '#CE8B4A', 1.06);
  const k = wave(t, 0.25) * 5;
  line(g, `M-10 -8C-20 -6-28 ${k - 3}-36 ${k * 0.8 - 1}M-10 0C-20 0-28 ${k * 0.6}-34 ${k * 0.8}M-10 8C-20 7-28 ${k + 3}-36 ${k * 0.8 + 1}`, 'rgba(96,52,16,.55)', 2.2);
  body(g, [part(ell(10, 0, 17, 11.5), '#A8642E', [10, 0, 18])], 2);
  for (const [x, y] of [[4, -4], [12, 4], [18, -3], [6, 5]]) dot(g, x!, y!, 1.7, 'rgba(255,226,170,.75)');
  gloss(g, ell(12, -6, 9, 2.6, -0.08), 0.45);
};

function shell(g: Ctx, x: number, r: number, c: string) {
  body(g, [part(ell(x, 0, r, r * 0.94), c, [x, 0, r * 1.05])]);
  g.save(); g.translate(x, 0);
  g.strokeStyle = dim(c, 0.55); g.lineWidth = r * 0.13; g.lineCap = 'round'; g.beginPath();
  for (let a = 0; a < TAU * 2.35; a += 0.2) { const q = r * 0.88 * (1 - a / (TAU * 2.6)); g[a ? 'lineTo' : 'moveTo'](Math.cos(a + 0.4) * q, Math.sin(a + 0.4) * q * 0.94); }
  g.stroke();
  g.restore();
  gloss(g, ell(x - r * 0.3, -r * 0.48, r * 0.32, r * 0.16, -0.5), 0.5);
}

const snail: Draw = (g, t) => { slugBody(g, t, '#DDBE86', 0.85); shell(g, -8, 25, '#B4623A'); };

const greatSnail: Draw = (g, t) => {
  slugBody(g, t, '#CDBB92', 1.35);
  // Moss and spikes on an old, huge shell.
  const spikes = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU + 0.2, x = -7 + Math.cos(a) * 32, y = Math.sin(a) * 31; return part(svg(`M${x - Math.sin(a) * 6} ${y + Math.cos(a) * 6}L${x + Math.cos(a) * 11} ${y + Math.sin(a) * 11}L${x + Math.sin(a) * 6} ${y - Math.cos(a) * 6}Z`), '#E8D9A8'); });
  body(g, spikes);
  shell(g, -7, 34, '#7A4B78');
  for (const [x, y, r] of [[-26, -16, 6], [-31, -9, 4], [6, 20, 5], [-14, 24, 4]] as const) dot(g, x, y, r, 'rgba(120,160,70,.85)');
};

function legs(g: Ctx, t: number, xs: number[], out: number, c: string, w = 3) {
  xs.forEach((x, i) => {
    const s = wave(t, i / 3) * 5;
    limb(g, [x, 0, x + s * 0.4, -out * 0.62, x + s - 2 + (i - 1) * 6, -out], w, c, 1.6);
    limb(g, [x, 0, x - s * 0.4, out * 0.62, x - s - 2 + (i - 1) * 6, out], w, c, 1.6);
  });
}

function beetleBody(g: Ctx, c: string, w: number, l: number) {
  body(g, [
    part(ell(26, 0, 13, w * 0.68), dim(c, 0.25), [26, 0, 16]),
    part(ell(-8, 0, l, w), c, [-8, 0, l * 1.05]),
  ]);
  line(g, `M20 0H${-8 - l + 1}`, INK, 2.4);
  line(g, `M18 ${-w * 0.62}Q23 0 18 ${w * 0.62}`, INK, 2.4);
  gloss(g, ell(-4, -w * 0.52, l * 0.5, w * 0.16, -0.06), 0.5);
}

const beetle: Draw = (g, t) => {
  legs(g, t, [16, -6, -26], 34, '#3A3A44');
  both(g, () => limb(g, [36, -3, 44, -9, 50, -8], 2, '#3A3A44', 1.4));
  beetleBody(g, '#3F78A8', 23, 31);
  for (const [x, y] of [[2, -11], [-14, -13], [-26, -8]] as const) { dot(g, x, y, 2.4, 'rgba(20,40,60,.5)'); dot(g, x, -y, 2.4, 'rgba(20,40,60,.5)'); }
};

const stagBeetle: Draw = (g, t, { mood }) => {
  legs(g, t, [18, -8, -30], 42, '#2E2320', 4.4);
  const c = mood ? '#A33A22' : '#6A3426';
  const open = mood ? 5 + wave(t) * 3 : 0;
  both(g, () => {
    body(g, [part(svg(`M32 -5C38 ${-20 - open} 52 ${-24 - open} 62 ${-14 - open}C58 ${-14 - open} 56 ${-11 - open} 57 ${-7 - open}C53 ${-9 - open} 51 ${-9 - open} 50 ${-5 - open}C46 ${-13 - open} 42 -12 40 -2Z`), '#3B211B')], 4.6);
  });
  beetleBody(g, c, 29, 38);
  dot(g, 33, -10, 2.6, '#F4D27A'); dot(g, 33, 10, 2.6, '#F4D27A');
};

function wings(g: Ctx, t: number, d: string, c: string, edge = INK, beat = 1) {
  const k = 0.62 + 0.38 * Math.abs(wave(t * beat));
  for (const side of [1, -1]) {
    g.save(); g.scale(1, side * k);
    const p = svg(d);
    g.lineJoin = 'round'; g.strokeStyle = edge; g.lineWidth = 5; g.stroke(p); g.fillStyle = c; g.fill(p);
    g.restore();
  }
}

const moth: Draw = (g, t) => {
  wings(g, t, 'M4 -4C-6 -12-22 -16-36 -34C-48 -26-46 -8-32 -3C-20 1-6 0 4 -4Z', '#C9A9C4');
  wings(g, t, 'M18 -4C28 -20 30 -46 10 -58C-10 -56-22 -40-18 -24C-15 -12 2 -6 18 -4Z', '#EBD9C8');
  const k = 0.62 + 0.38 * Math.abs(wave(t));
  for (const s of [1, -1]) { dot(g, 4, -37 * k * s, 6.4, '#7A4F74'); dot(g, 4, -37 * k * s, 3, '#F4E3B4'); dot(g, -30, -16 * k * s, 4, '#7A4F74'); }
  body(g, [part(ell(-6, 0, 19, 6.5), '#A98A72', [-6, 0, 18]), part(ell(14, 0, 8, 7), '#C7AC8E', [14, 0, 9])], 4.6);
  both(g, () => line(g, 'M20 -3C27 -7 32 -11 36 -17M25 -6l-1-5M29 -9l-1-5M32 -12l-2-4', INK, 2));
};

function aphidAt(g: Ctx, x: number, y: number, k: number, c: string, t: number, turn = 0) {
  g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k);
  for (const i of [0, 1, 2]) { const s = wave(t, i / 3) * 5; both(g, () => line(g, `M${10 - i * 13} 0L${12 - i * 16 + s} -30`, INK, 3.4)); }
  both(g, () => line(g, 'M28 -6L46 -18', INK, 3));
  body(g, [part(svg('M34 0C34 -12 20 -18 4 -21C-20 -24-36 -14-36 0C-36 14-20 24 4 21C20 18 34 12 34 0Z'), c, [-6, 0, 36])], 6);
  dot(g, 26, -8, 3.6, INK); dot(g, 26, 8, 3.6, INK);
  both(g, () => line(g, 'M-26 -13L-38 -20', INK, 3));
  gloss(g, ell(-8, -9, 13, 4), 0.45);
  g.restore();
}
const aphid: Draw = (g, t) => aphidAt(g, 0, 0, 1, '#9CC93F', t);
const aphids: Draw = (g, t) => { aphidAt(g, -17, -17, 0.6, '#86B53A', t, 0.15); aphidAt(g, -17, 18, 0.6, '#7CAA36', t + 0.3, -0.15); aphidAt(g, 15, 0, 0.72, '#A5D048', t + 0.6); };

const grasshopper: Draw = (g, t, { act }) => {
  const kick = act ? 1 : 0, s = wave(t) * 3;
  for (const side of [1, -1]) {
    g.save(); g.scale(1, side);
    // The great back leg, folded beside it, or straight out behind mid-leap.
    if (kick) limb(g, [-6, -8, -30, -18, -54, -20], 6, '#5E8F2E');
    else limb(g, [-4, -8, -34 + s, -30, -8 + s, -36], 6, '#5E8F2E');
    if (!kick) limb(g, [-8 + s, -36, -26 + s, -42], 3, '#7FAF3E', 2);
    limb(g, [14, -4, 22 - s, -22], 3, '#5E8F2E', 2); limb(g, [24, -4, 36 + s, -18], 3, '#5E8F2E', 2);
    line(g, 'M42 -4C52 -10 58 -18 60 -26', INK, 2);
    g.restore();
  }
  body(g, [part(ell(-14, 0, 32, 10), '#8CBB45', [-14, 0, 30]), part(ell(20, 0, 16, 12), '#7BAA38', [20, 0, 16]), part(ell(37, 0, 9, 9), '#9BCB52', [37, 0, 10])]);
  line(g, 'M8 -4C-10 -6-28 -5-42 0M8 4C-10 6-28 5-42 0', dim('#8CBB45', 0.45), 2);
  dot(g, 40, -7, 3.4, INK); dot(g, 40, 7, 3.4, INK);
};

const mole: Draw = (g, t) => {
  const s = wave(t) * 5;
  both(g, () => {
    limb(g, [16, -16, 26 + s, -30, 32 + s, -30], 9, '#E8A79A');
    line(g, `M${34 + s} -34l9 -4M${36 + s} -30h10M${34 + s} -26l9 3`, '#F6DDC8', 3);
  });
  body(g, [part(svg('M-44 0C-44 -22-24 -32-2 -30C22 -28 36 -14 46 0C36 14 22 28-2 30C-24 32-44 22-44 0Z'), '#6B5E63', [-4, 0, 46]), part(ell(46, 0, 7, 6), '#F0A6A0', [46, 0, 8])]);
  dot(g, 30, -8, 2.4, INK); dot(g, 30, 8, 2.4, INK);
  line(g, 'M34 -4l12-9M36 -2l14-4M34 4l12 9M36 2l14 4', 'rgba(255,255,255,.65)', 1.2);
  gloss(g, ell(-6, -15, 20, 6, -0.05), 0.22);
};

const caterpillar: Draw = (g, t) => {
  const segs = [-42, -29, -16, -3, 10, 23];
  const y = (i: number) => wave(t, i * 0.18) * 4;
  segs.forEach((x, i) => { line(g, `M${x} ${y(i) - 12}v-9M${x} ${y(i) + 12}v9`, INK, 2.4); });
  body(g, [...segs.map((x, i) => part(ell(x, y(i), 10.5, 14), i % 2 ? '#F2C545' : '#7DBB4A', [x, y(i), 14])), part(ell(38, y(6), 11, 12), '#D2523A', [38, y(6), 13])]);
  segs.forEach((x, i) => dot(g, x, y(i), 2.6, i % 2 ? '#C7502F' : '#F6E08A'));
  dot(g, 43, y(6) - 6, 2.8, INK); dot(g, 43, y(6) + 6, 2.8, INK);
  both(g, () => line(g, 'M46 -5l8-7', INK, 2.2));
};

const shieldbug: Draw = (g, t) => {
  legs(g, t, [18, 0, -18], 40, '#3E5A34', 3.4);
  both(g, () => limb(g, [34, -4, 44, -12, 52, -12], 2, '#3E5A34', 1.6));
  body(g, [part(ell(33, 0, 9, 9), '#3E7A4A', [33, 0, 10]), part(svg('M26 -10C20 -18 14 -30 4 -36C-6 -28-30 -22-44 0C-30 22-6 28 4 36C14 30 20 18 26 10Z'), '#3E9C62', [-4, 0, 40])]);
  body(g, [part(svg('M16 -15L-22 0L16 15C20 6 20 -6 16 -15Z'), '#D8A94A', [4, 0, 22])], 3.4);
  line(g, 'M-4 -29C-16 -22-28 -14-38 -2M-4 29C-16 22-28 14-38 2', dim('#3E9C62', 0.4), 2.4);
  gloss(g, ell(4, -24, 9, 3, 0.5), 0.45);
};

function waspBody(g: Ctx, t: number, k: number, stripe: string, queen: boolean) {
  wings(g, t, 'M8 -4C2 -24-14 -44-30 -46C-28 -28-10 -8 2 -2Z', 'rgba(225,238,245,.8)', '#5D6B70', 3);
  wings(g, t + 0.1, 'M14 -4C14 -26 4 -46-8 -52C-10 -32 0 -10 8 -2Z', 'rgba(240,248,252,.85)', '#5D6B70', 3);
  const tail = queen ? -58 : -46;
  line(g, `M${tail + 6} 0H${tail - 8}`, INK, 4);
  body(g, [part(svg(`M-4 0C-6 -14-22 -18-34 -12C-42 -8 ${tail + 6} -3 ${tail} 0C${tail + 6} 3-42 8-34 12C-22 18-6 14-4 0Z`), stripe, [-24, 0, 26]), part(ell(9, 0, 13, 11), '#3A3228', [9, 0, 13]), part(ell(28, 0, 10, 11), stripe, [28, 0, 11])], 4.8);
  line(g, 'M-14 -12Q-11 0-14 12M-24 -13Q-21 0-24 13M-34 -10Q-31 0-34 10', INK, 5 * k);
  dot(g, 32, -7, 4, INK); dot(g, 32, 7, 4, INK);
  both(g, () => line(g, 'M36 -4C42 -8 46 -13 47 -19', INK, 2.4));
}
const wasp: Draw = (g, t) => waspBody(g, t, 1, '#F2B92E', false);
const waspQueen: Draw = (g, t) => {
  waspBody(g, t, 1.1, '#F09A2A', true);
  body(g, [part(svg('M22 -9L36 -11L31 -5L38 0L31 5L36 11L22 9Z'), '#F8DE6C')], 3.2);
  dot(g, 26, 0, 2.6, '#C2437A');
};

// ---- Defenders -------------------------------------------------------------------------------------
const GOLD = '#F0C84B';

function frogShape(g: Ctx, o: { act: number; t: number }, c: string, belly: string, w = 1) {
  const squash = o.act ? Math.sin(o.act * Math.PI) * 4 : wave(o.t) * 0.8;
  both(g, () => {
    // Back leg folded, webbed front foot.
    body(g, [part(svg(`M-10 ${-20 * w}C-28 ${-38 * w}-44 ${-28 * w}-38 ${-14 * w}C-34 ${-4 * w}-20 -8-10 -10Z`), dim(c, 0.12), [-26, -20 * w, 20])], 4.8);
    limb(g, [14, -14 * w, 24, -28 * w, 32, -30 * w], 6, c, 2.4);
    line(g, `M32 ${-30 * w}l9-4M32 ${-30 * w}l10 1M32 ${-30 * w}l7 6`, INK, 5); line(g, `M32 ${-30 * w}l9-4M32 ${-30 * w}l10 1M32 ${-30 * w}l7 6`, lit(c, 0.2), 2.4);
  });
  body(g, [part(svg(`M${36 + squash} 0C${36 + squash} ${-15 * w} 24 ${-24 * w} 6 ${-25 * w}C-16 ${-26 * w}-34 ${-16 * w}-34 0C-34 ${16 * w}-16 ${26 * w} 6 ${25 * w}C24 ${24 * w} ${36 + squash} ${15 * w} ${36 + squash} 0Z`), c, [2, 0, 38])]);
  line(g, `M${31 + squash} ${-8 * w}Q${36 + squash} 0 ${31 + squash} ${8 * w}`, dim(c, 0.55), 2.2);
  void belly;
}
const frog: Draw = (g, t, { level, act }) => {
  frogShape(g, { act, t }, '#74B544', '#DDEBA0');
  if (level >= 1) line(g, 'M14 -12C-4 -14-20 -10-30 -4M14 12C-4 14-20 10-30 4', level >= 2 ? GOLD : '#C8E07C', 4);
  for (const [x, y, r] of [[-2, 0, 4], [-16, -4, 3], [-14, 5, 3.4]] as const) dot(g, x, y, r, dim('#74B544', 0.35));
  eye(g, 21, -14, 7.5, '#F7E9A0'); eye(g, 21, 14, 7.5, '#F7E9A0');
};
const toad: Draw = (g, t, { level, act }) => {
  frogShape(g, { act, t }, '#8F7A3E', '#D9C68A', 1.2);
  for (const [x, y, r] of [[4, -10, 5], [-6, 8, 6], [-18, -8, 5], [-22, 10, 4], [-10, -20, 4], [8, 16, 4], [-28, 0, 4]] as const) { dot(g, x, y, r, dim('#8F7A3E', 0.4)); dot(g, x - 1, y - 1.4, r * 0.55, lit('#8F7A3E', 0.35)); }
  if (level >= 1) line(g, 'M20 0H-26', level >= 2 ? GOLD : '#C9D6E8', 3.4);
  eye(g, 20, -17, 8, '#F0933A'); eye(g, 20, 17, 8, '#F0933A');
};
const bullfrog: Draw = (g, t, { level, act }) => {
  // The throat swells as it croaks.
  const puff = 10 + (act ? Math.sin(act * Math.PI) * 14 : 1.5 + wave(t) * 1.5);
  body(g, [part(ell(32, 0, puff, puff * 1.25), '#F5E089', [32, 0, puff * 1.3])]);
  frogShape(g, { act: 0, t }, '#3F8A4C', '#F5E089', 1.25);
  if (level >= 1) both(g, () => line(g, 'M10 -16C-6 -20-22 -14-30 -6', level >= 2 ? GOLD : '#9ED08E', 4));
  for (const [x, y] of [[-4, 0], [-16, 7], [-18, -7]] as const) dot(g, x, y, 4.6, dim('#3F8A4C', 0.4));
  eye(g, 18, -18, 8.5, '#FCE38A'); eye(g, 18, 18, 8.5, '#FCE38A');
};

function spines(g: Ctx, n: number, rx: number, ry: number, len: number, c: string, tip: string, from: number, to: number, ox: number) {
  for (let ring = 0; ring < 3; ring++) {
    const k = 1 - ring * 0.3;
    for (let i = 0; i < n - ring * 3; i++) {
      const a = from + ((to - from) * (i + (ring % 2) * 0.5)) / (n - ring * 3 - 1);
      const x = ox + Math.cos(a) * rx * k * 0.72, y = Math.sin(a) * ry * k * 0.72;
      const X = ox + Math.cos(a) * (rx * k + len), Y = Math.sin(a) * (ry * k + len);
      line(g, `M${x.toFixed(1)} ${y.toFixed(1)}L${X.toFixed(1)} ${Y.toFixed(1)}`, INK, 5.4 - ring);
      line(g, `M${x.toFixed(1)} ${y.toFixed(1)}L${X.toFixed(1)} ${Y.toFixed(1)}`, mix(c, tip, ring * 0.3), 2.8 - ring * 0.3);
    }
  }
}
const hedgehog: Draw = (g, t, { level, act }) => {
  const s = act ? Math.sin(act * Math.PI) * 9 : 0, b = wave(t) * 0.8;
  both(g, () => dot(g, 14, -26, 6, INK));
  body(g, [part(svg(`M14 -16C28 -15 38 -7 ${47 + s} 0C38 7 28 15 14 16Z`), '#E9C99B', [26, 0, 22]), part(ell(-8, 0, 29, 25), '#8A6A48', [-8, 0, 32])]);
  spines(g, 15, 28 + b, 25 + b, level >= 1 ? 11 : 7, '#7C5A3A', level >= 2 ? GOLD : '#F0DDB6', 0.62, TAU - 0.62, -8);
  both(g, () => { body(g, [part(ell(17, -14, 5.5, 5), '#D9A878')], 3.4); });
  dot(g, 47 + s, 0, 4.4, INK); dot(g, 30 + s * 0.6, -6, 3.2, INK); dot(g, 30 + s * 0.6, 6, 3.2, INK);
};
const porcupine: Draw = (g, t, { level, act }) => {
  const s = act ? Math.sin(act * Math.PI) * 6 : wave(t);
  body(g, [part(svg('M8 -20C28 -19 40 -8 48 0C40 8 28 19 8 20Z'), '#6E5A4C', [24, 0, 26]), part(ell(-12, 0, 26, 24), '#4A3C36', [-12, 0, 28])]);
  spines(g, 17, 26, 25, 17 + s + level * 2, '#3B302C', level >= 2 ? GOLD : '#F4EBD2', 0.8, TAU - 0.8, -12);
  dot(g, 48, 0, 4.6, INK); eye(g, 31, -8, 3.6); eye(g, 31, 8, 3.6);
};

function birdHead(g: Ctx, x: number, r: number, c: string, beak: string, peck: number) {
  body(g, [part(svg(`M${x + r * 0.6 + peck} -5L${x + r + 16 + peck} 0L${x + r * 0.6 + peck} 5Z`), beak), part(ell(x + peck, 0, r, r * 0.95), c, [x + peck, 0, r])], 4.8);
}
const thrush: Draw = (g, t, { level, act }) => {
  const peck = act ? Math.sin(act * Math.PI) * 9 : wave(t) * 0.8;
  body(g, [part(svg('M-22 -9L-54 -12L-50 0L-54 12L-22 9Z'), '#7A5636')]);
  body(g, [part(ell(-4, 0, 29, 20), '#B58A56', [-4, 0, 30])]);
  both(g, () => {
    body(g, [part(svg('M14 -14C2 -28-20 -27-40 -12C-24 -8-4 -4 12 -5Z'), '#8E6440', [-10, -16, 28])], 4);
    line(g, 'M4 -15C-8 -20-22 -18-34 -11M4 -10C-8 -14-18 -13-28 -9', dim('#8E6440', 0.4), 2);
  });
  birdHead(g, 24, 13, level >= 2 ? '#C9873F' : '#A97A4A', '#F0B23C', peck);
  if (level >= 1) line(g, `M${16 + peck} -10Q${11 + peck} 0 ${16 + peck} 10`, level >= 2 ? GOLD : '#F4E6C4', 3.6);
  dot(g, 29 + peck, -7, 3, INK); dot(g, 29 + peck, 7, 3, INK); dot(g, 29.6 + peck, -7.6, 1, '#FFF'); dot(g, 29.6 + peck, 6.4, 1, '#FFF');
};
const kestrel: Draw = (g, t, { level, act }) => {
  const k = 0.86 + 0.14 * wave(t * 2), dive = act ? Math.sin(act * Math.PI) * 10 : 0;
  body(g, [part(svg('M-16 -7L-52 -13L-54 0L-52 13L-16 7Z'), '#9FA8B4')]);
  line(g, 'M-44 -11V11M-36 -9V9', '#4C5460', 3);
  for (const side of [1, -1]) {
    g.save(); g.scale(1, side * k);
    body(g, [part(svg('M14 -8C14 -26-2 -52-26 -60C-24 -52-26 -46-24 -42C-22 -28-16 -12-10 -6Z'), '#C06A38', [0, -30, 32])], 4.6);
    line(g, 'M-24 -56C-20 -42-16 -26-10 -12M-16 -51C-10 -38-6 -26-2 -12M-6 -43C0 -32 4 -22 6 -12', dim('#C06A38', 0.45), 2.2);
    g.restore();
  }
  body(g, [part(ell(0, 0, 24, 13), '#D98A4E', [0, 0, 24])]);
  for (const [x, y] of [[-12, -4], [-4, 5], [4, -5], [-14, 5]] as const) dot(g, x, y, 2, INK);
  birdHead(g, 24, 11, level >= 2 ? '#C8D2DE' : '#A8B2BE', '#F0C03C', dive);
  if (level >= 2) line(g, `M${17 + dive} -8Q${13 + dive} 0 ${17 + dive} 8`, GOLD, 3.4);
  dot(g, 28 + dive, -6, 3, INK); dot(g, 28 + dive, 6, 3, INK);
};
const owl: Draw = (g, t, { level, act }) => {
  const lean = act ? Math.sin(act * Math.PI) * 7 : wave(t) * 0.7;
  body(g, [part(svg('M-24 -10L-46 -9V9L-24 10Z'), '#6E5138')]);
  body(g, [part(ell(-8, 0, 27, 28), '#8A6748', [-8, 0, 32])]);
  both(g, () => {
    body(g, [part(svg('M10 -20C-6 -36-32 -30-40 -10C-26 -10-10 -10 4 -12Z'), '#6E5138', [-14, -20, 26])], 4);
    line(g, 'M0 -20C-12 -25-24 -22-34 -13M0 -15C-10 -18-20 -17-28 -12', lit('#6E5138', 0.25), 2);
  });
  // Its face, turned up to the sky: ear tufts, two great eyes.
  body(g, [
    part(svg(`M${8 + lean} -20L${-6 + lean} -31L${20 + lean} -25Z`), '#6E5138'), part(svg(`M${8 + lean} 20L${-6 + lean} 31L${20 + lean} 25Z`), '#6E5138'),
    part(ell(17 + lean, 0, 21, 25), '#B08B63', [17 + lean, 0, 26]),
  ]);
  dot(g, 20 + lean, -11, 11.5, '#EBD7B2'); dot(g, 20 + lean, 11, 11.5, '#EBD7B2');
  eye(g, 21 + lean, -10.5, 8, level >= 2 ? GOLD : '#F6B13A'); eye(g, 21 + lean, 10.5, 8, level >= 2 ? GOLD : '#F6B13A');
  body(g, [part(svg(`M${28 + lean} -4L${41 + lean} 0L${28 + lean} 4Z`), '#E9A83A')], 3.4);
};

function petals(g: Ctx, n: number, r: number, len: number, w: number, c: string, turn: number, pointed = false) {
  const list: Part[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + turn, cx = Math.cos(a), cy = Math.sin(a);
    if (pointed) list.push(part(svg(`M${cx * r - cy * w} ${cy * r + cx * w}L${cx * (r + len)} ${cy * (r + len)}L${cx * r + cy * w} ${cy * r - cx * w}Z`), i % 2 ? c : lit(c, 0.14)));
    else list.push(part(ell(cx * (r + len * 0.42), cy * (r + len * 0.42), len * 0.62, w, a), i % 2 ? c : lit(c, 0.14)));
  }
  body(g, list, 4.4);
}
const marigold: Draw = (g, t, { level, act }) => {
  const glow = act ? Math.sin(act * Math.PI) : 0, k = 1 + glow * 0.1 + wave(t) * 0.012;
  g.save(); g.scale(k, k);
  petals(g, 6, 18, 30, 9, '#6E9F4C', 0.3);
  petals(g, 14, 17, 26, 8, level >= 2 ? '#F28A1E' : '#EE9A2C', t * 0.06);
  petals(g, 11, 9, 20, 7, level >= 1 ? '#F8BE3A' : '#F4AE34', 0.3 - t * 0.06);
  petals(g, 7, 2, 14, 5.4, level >= 2 ? '#FFE27A' : '#F9CE58', 0.6);
  dot(g, 0, 0, 5, '#B9591C');
  g.restore();
};
const sunflower: Draw = (g, t, { level, act }) => {
  const glow = act ? Math.sin(act * Math.PI) : 0, k = 1 + glow * 0.08 + wave(t) * 0.012;
  g.save(); g.scale(k, k);
  petals(g, 5, 20, 34, 11, '#5F9440', 0.1);
  petals(g, 16, 20, 30, 7.5, '#F0B428', 0, true);
  petals(g, 16, 18, 24, 7, level >= 2 ? '#FFE06A' : '#F8CC3E', TAU / 32, true);
  body(g, [part(ell(0, 0, 21), '#6B4023', [0, 0, 22])], 4.4);
  for (let i = 1; i < 46; i++) { const a = i * 2.39996, r = 2.7 * Math.sqrt(i); dot(g, Math.cos(a) * r, Math.sin(a) * r, 1.35, i > 26 ? '#C98A3C' : '#3E2413'); }
  g.restore();
};

const dragonfly: Draw = (g, t, { level }) => {
  const k = 0.85 + 0.15 * wave(t * 3), c = level >= 2 ? '#2E9FB8' : '#3A86B8';
  for (const side of [1, -1]) {
    g.save(); g.scale(1, side * k);
    for (const d of ['M6 -4C-4 -18-20 -46-34 -56C-40 -40-22 -14-4 -2Z', 'M16 -4C20 -24 14 -50 2 -62C-8 -48 0 -20 8 -2Z']) {
      const p = svg(d); g.strokeStyle = INK; g.lineWidth = 4.4; g.lineJoin = 'round'; g.stroke(p); g.fillStyle = 'rgba(205,236,246,.88)'; g.fill(p);
    }
    line(g, 'M2 -6C-8 -22-20 -40-31 -50M12 -8C12 -26 8 -44 2 -56', 'rgba(60,110,130,.6)', 1.6);
    dot(g, 2, -56, 3.2, dim(c, 0.2)); dot(g, -32, -50, 3, dim(c, 0.2));
    g.restore();
  }
  const segs = [-54, -44, -34, -24, -14];
  body(g, [...segs.map((x, i) => part(ell(x, wave(t, i * 0.08) * 1.4, 7, 5 + i * 0.4), i % 2 ? lit(c, 0.25) : c)), part(ell(7, 0, 15, 11), c, [7, 0, 16]), part(ell(24, 0, 9, 9), lit(c, 0.2), [24, 0, 10])], 4.6);
  if (level >= 1) line(g, 'M-2 0H16', level >= 2 ? GOLD : '#D9F3F8', 3.6);
  eye(g, 28, -7.5, 6.4, '#D3482F'); eye(g, 28, 7.5, 6.4, '#D3482F');
};

const salamander: Draw = (g, t, { level, act }) => {
  const s = wave(t) * 5, c = '#2B2B33', spot = level >= 2 ? '#FFB02E' : '#F2852C', a = act ? Math.sin(act * Math.PI) * 5 : 0;
  both(g, () => {
    limb(g, [14, -8, 20 + s * 0.5, -22, 30 + s, -26], 5.4, c, 2.4); limb(g, [-14, -8, -18 - s * 0.5, -22, -10 - s, -28], 5.4, c, 2.4);
    dot(g, 30 + s, -26, 4.4, spot); dot(g, -10 - s, -28, 4.4, spot);
  });
  const p = svg(`M${40 + a} 0C${40 + a} -10 30 -13 22 -10C10 -14-10 -14-20 -8C-36 ${-4 + s}-46 ${4 + s}-58 ${14 + s}C-44 ${14 + s}-32 ${10 + s}-20 9C-10 14 10 14 22 10C30 13 ${40 + a} 10 ${40 + a} 0Z`);
  body(g, [part(p, c, [0, 0, 50])]);
  for (const [x, y, r] of [[8, -4, 6], [-6, 4, 6.4], [-20, -1, 5], [20, 4, 4], [-34, 4 + s * 0.6, 4]] as const) dot(g, x, y, r, spot);
  if (level >= 1) for (const [x, y] of [[14, 6], [-12, -7], [-28, 2]] as const) dot(g, x, y, 2.6, '#FFDC7A');
  eye(g, 28 + a, -8, 4.6, '#FFE89A'); eye(g, 28 + a, 8, 4.6, '#FFE89A');
};

const mantis: Draw = (g, t, { level, act }) => {
  const reach = act ? Math.sin(act * Math.PI) * 26 : 0, c = '#7DBE52', s = wave(t);
  both(g, () => { limb(g, [0, -5, -8, -26, -22 + s, -34], 3, c, 1.8); limb(g, [-10, -5, -24, -20, -42 - s, -22], 3, c, 1.8); });
  body(g, [part(svg('M-2 0C-4 -13-28 -15-54 -4C-56 -1-56 1-54 4C-28 15-4 13-2 0Z'), '#94CB62', [-26, 0, 28])]);
  line(g, 'M-6 -3C-22 -7-38 -6-50 -2M-6 3C-22 7-38 6-50 2', dim(c, 0.4), 2);
  limb(g, [-2, 0, 20, 0], 9, c, 2.6);
  both(g, () => {
    // Folded forelegs that flick out to strike.
    limb(g, [16, -5, 30 + reach * 0.5, -22, 40 + reach, -14], 6, lit(c, 0.12), 2.4);
    limb(g, [40 + reach, -14, 26 + reach * 1.2, -6], 4.4, dim(c, 0.1), 2.2);
    line(g, `M${36 + reach} -11l3 5M${32 + reach} -9l3 5`, INK, 1.8);
  });
  body(g, [part(svg('M18 0L26 -13C32 -12 36 -6 37 0C36 6 32 12 26 13Z'), lit(c, 0.2), [28, 0, 13])], 4.6);
  eye(g, 27, -11, 5.4, level >= 2 ? GOLD : '#F6EFA6'); eye(g, 27, 11, 5.4, level >= 2 ? GOLD : '#F6EFA6');
  if (level >= 1) line(g, 'M-10 0H-44', level >= 2 ? GOLD : '#D6EFA0', 2.8);
  both(g, () => line(g, 'M34 -5C42 -10 48 -18 50 -26', INK, 2));
};

const bumblebee: Draw = (g, t, { level }) => {
  wings(g, t, 'M4 -8C-2 -26-18 -42-34 -42C-36 -26-18 -8-4 -4Z', 'rgba(226,240,246,.85)', INK, 3);
  wings(g, t + 0.12, 'M12 -8C14 -28 4 -48-10 -50C-14 -34-4 -12 6 -4Z', 'rgba(240,249,252,.9)', INK, 3);
  const fur = '#F6C231';
  body(g, [part(ell(-12, 0, 29, 22), fur, [-12, 0, 30]), part(ell(14, 0, 16, 17), '#33291F', [14, 0, 18]), part(ell(30, 0, 11, 12), '#33291F', [30, 0, 12])]);
  g.save(); g.clip(ell(-12, 0, 29, 22));
  g.fillStyle = '#2F261C'; g.fillRect(-14, -30, 11, 60);
  g.fillStyle = level >= 2 ? '#FFF6D8' : '#F4ECDC'; g.fillRect(-45, -30, 14, 60);
  g.restore();
  line(g, 'M4 -14Q10 0 4 14', fur, 5);
  gloss(g, ell(-20, -11, 13, 4, -0.1), 0.35);
  dot(g, 35, -7, 3.4, '#FBF8E6'); dot(g, 35, 7, 3.4, '#FBF8E6'); dot(g, 36, -7, 1.8, INK); dot(g, 36, 7, 1.8, INK);
  both(g, () => line(g, 'M38 -4C44 -8 47 -13 48 -18', INK, 2.4));
  if (level >= 1) line(g, 'M26 -8Q23 0 26 8', level >= 2 ? GOLD : '#F6E3A0', 3);
};

/** A straw beehive, upright whichever way things face, with a bee or two about it. */
const hive: Draw = (g, t, { level }) => {
  const c = '#E3AE4C';
  body(g, [part(svg('M-32 30C-36 6-24 -30 0 -34C24 -30 36 6 32 30C22 37-22 37-32 30Z'), c, [0, 0, 42])]);
  line(g, 'M-27 -10C-10 -3 10 -3 27 -10M-32 5C-12 13 12 13 32 5M-33 20C-12 28 12 28 33 20M-17 -24C-6 -19 6 -19 17 -24', dim(c, 0.35), 3);
  body(g, [part(ell(0, 17, 9, 8), '#3A2A18')], 4);
  gloss(g, ell(-11, -13, 5, 11, 0.4), 0.4);
  for (let i = 0; i <= level; i++) {
    const a = t * TAU + (i * TAU) / (level + 1), x = Math.cos(a) * 34, y = -4 + Math.sin(a) * 15;
    dot(g, x, y, 5.4, INK); dot(g, x, y, 3.8, '#F6C231'); line(g, `M${x - 1} ${y - 3.6}v7.2`, INK, 1.8); dot(g, x + 1, y - 5, 2.6, 'rgba(240,249,252,.95)');
  }
};

const DRAW: Record<CreatureId, Draw> = {
  slug, snail, beetle, moth, aphids, aphid, grasshopper, mole, caterpillar, shieldbug, wasp, greatSnail, stagBeetle, waspQueen,
  hive, frog, hedgehog, thrush, marigold, toad, dragonfly, salamander, mantis, owl, bumblebee, bullfrog, porcupine, kestrel, sunflower,
};

/** Creatures that stay upright, or look the same whichever way they face. */
export const STILL: ReadonlySet<CreatureId> = new Set(['hive', 'marigold', 'sunflower']);
/** Frames in a creature's idle or walking loop, and in its strike. */
export const LOOP = 10, STRIKE = 5;

/** Draws a creature about the origin, in a 100-unit box. `t` runs its loop (0 to 1), `act` its strike (0 none, to 1). */
export function drawCreature(g: Ctx, id: CreatureId, t = 0, level = 0, act = 0, mood = 0) {
  DRAW[id](g, t, { level, act, mood });
}

const frames = new Map<string, HTMLCanvasElement>();
let kept = 0;
/** A creature's frame as a square picture `px` pixels across, whose middle is the creature's. The box is 140 units wide, room for wings and stings. */
export const SPRITE_BOX = 140;
export function sprite(id: CreatureId, px: number, t = 0, level = 0, act = 0, mood = 0): HTMLCanvasElement {
  const size = Math.max(8, Math.round(px)), f = act > 0 ? 100 + Math.min(STRIKE - 1, Math.floor(act * STRIKE)) : Math.floor((((t % 1) + 1) % 1) * LOOP);
  const key = `${id}:${size}:${level}:${f}:${mood}`;
  let c = frames.get(key);
  if (c) return c;
  // Sizes change when the view does; old ones are let go rather than kept forever.
  if (kept > 1400) { frames.clear(); kept = 0; }
  c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.translate(size / 2, size / 2); g.scale(size / SPRITE_BOX, size / SPRITE_BOX);
  drawCreature(g, id, f >= 100 ? 0 : (f + 0.5) / LOOP, level, f >= 100 ? (f - 100 + 0.5) / STRIKE : 0, mood);
  frames.set(key, c); kept++;
  return c;
}

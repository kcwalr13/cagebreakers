/**
 * The folk's defenders, drawn like the rest: from above, facing right, in a 100-unit box, with an ink
 * outline and rounded shading. Beasts, birds, bats and lights each share a body; plants stand upright.
 */
import type { FolkDefenderId } from '../../content/siege-folk';
import { type Ctx, type Draw, GOLD, INK, TAU, body, both, dim, dot, ell, eye, gloss, limb, line, lit, part, svg, wave } from './art-kit';

const strike = (act: number, far: number, idle = 0) => (act ? Math.sin(act * Math.PI) * far : idle);

// ---- Beasts ----------------------------------------------------------------------------------------
interface Beast {
  c: string;
  /** Half its body's length and width, where its middle is; its head's place and size; how far its nose goes. */
  l: number; w: number; x?: number; hx: number; hr: number; nose: number;
  head?: string; legs?: string; paw?: number;
  ears: 'round' | 'long' | 'point' | 'tuft' | 'small'; ear?: string; earIn?: string; earLen?: number;
  tail: (g: Ctx, t: number) => void;
  marks?: (g: Ctx, t: number) => void;
  face?: (g: Ctx, s: number) => void;
  eyes?: string; eyeR?: number; noseC?: string; lunge?: number; asleep?: boolean;
}
/** A four-legged body: tail, legs, body, ears, head, face, and a collar that turns gold at its best. */
function beast(g: Ctx, t: number, level: number, act: number, b: Beast) {
  const s = strike(act, b.lunge ?? 11), w = wave(t) * 3, x = b.x ?? -8, paw = b.paw ?? 6.5, legs = b.legs ?? dim(b.c, 0.18);
  b.tail(g, t);
  for (const [lx, side, k] of [[b.l * 0.55, 1, 1], [b.l * 0.55, -1, -1], [-b.l * 0.62, 1, -1], [-b.l * 0.62, -1, 1]] as const) {
    const y = side * b.w * 0.7, fore = lx > 0 ? s : 0;
    limb(g, [x + lx - 4, y, x + lx + 8 + fore + w * k, side * (b.w + 3)], paw, legs, 2.3);
  }
  body(g, [part(ell(x, 0, b.l, b.w), b.c, [x, 0, b.l * 1.04])]);
  b.marks?.(g, t);
  const hx = b.hx + s, r = b.hr, ear = b.ear ?? b.c, inner = b.earIn ?? '#E8B49A';
  both(g, () => {
    if (b.ears === 'round') { body(g, [part(ell(hx - r * 0.5, -r * 0.95, r * 0.55, r * 0.5), ear)], 3.6); dot(g, hx - r * 0.45, -r * 0.95, r * 0.28, inner); }
    if (b.ears === 'small') body(g, [part(ell(hx - r * 0.45, -r * 0.85, r * 0.32, r * 0.28), ear)], 3.2);
    if (b.ears === 'point' || b.ears === 'tuft') {
      body(g, [part(svg(`M${hx - r * 0.1} ${-r * 0.75}L${hx - r * 0.75} ${-r * 1.65}L${hx - r * 0.95} ${-r * 0.45}Z`), ear)], 3.8);
      g.fillStyle = inner; g.fill(svg(`M${hx - r * 0.32} ${-r * 0.78}L${hx - r * 0.7} ${-r * 1.32}L${hx - r * 0.82} ${-r * 0.6}Z`));
      if (b.ears === 'tuft') line(g, `M${hx - r * 0.75} ${-r * 1.6}l${-r * 0.35} ${-r * 0.55}`, INK, 2.6);
    }
    if (b.ears === 'long') {
      const n = b.earLen ?? 30, tip = -r * 0.95 - wave(t, 0.1) * 1.4;
      body(g, [part(svg(`M${hx - r * 0.2} ${-r * 0.75}C${hx - n * 0.4} ${tip - 9} ${hx - n * 0.9} ${tip - 6} ${hx - n - 4} ${tip + 1}C${hx - n * 0.8} ${tip + 6} ${hx - n * 0.4} ${tip + 6} ${hx - r * 0.5} ${-r * 0.2}Z`), ear)], 3.8);
      line(g, `M${hx - r * 0.8} ${tip + 0.5}Q${hx - n * 0.6} ${tip - 3} ${hx - n + 1} ${tip + 0.5}`, inner, 3);
    }
  });
  const nx = hx + r + b.nose;
  body(g, [part(svg(`M${hx - r} 0C${hx - r} ${-r * 1.15} ${hx + r * 0.35} ${-r * 1.15} ${hx + r * 0.75} ${-r * 0.55}L${nx - 2} -3.4C${nx + 1.4} -2.6 ${nx + 1.4} 2.6 ${nx - 2} 3.4L${hx + r * 0.75} ${r * 0.55}C${hx + r * 0.35} ${r * 1.15} ${hx - r} ${r * 1.15} ${hx - r} 0Z`), b.head ?? b.c, [hx, 0, r * 1.25])], 4.8);
  b.face?.(g, s);
  dot(g, nx - 0.6, 0, 3.4, b.noseC ?? INK);
  const er = b.eyeR ?? 3.1;
  both(g, () => {
    if (b.asleep) line(g, `M${hx + r * 0.1} ${-r * 0.55}q3 3 6.4 .6`, INK, 2.4);
    else if (b.eyes) { dot(g, hx + r * 0.3, -r * 0.5, er + 1.5, INK); dot(g, hx + r * 0.3, -r * 0.5, er, b.eyes); dot(g, hx + r * 0.42, -r * 0.5, er * 0.5, INK); }
    else { dot(g, hx + r * 0.32, -r * 0.52, er, INK); dot(g, hx + r * 0.42, -r * 0.64, er * 0.34, '#FFF'); }
  });
  if (level >= 1) line(g, `M${hx - r * 1.05} ${-r * 0.72}Q${hx - r * 1.5} 0 ${hx - r * 1.05} ${r * 0.72}`, level >= 2 ? GOLD : '#F4E6C4', 3.4);
}
const thin = (c: string, x: number, len: number, w = 3.4) => (g: Ctx, t: number) => { const k = wave(t) * 7; limb(g, [x, 0, x - len * 0.55, k, x - len, -k * 0.7], w, c, 1.9); };
const bushy = (c: string, x: number, len: number, w: number, tip?: string) => (g: Ctx, t: number) => {
  const k = wave(t, 0.2) * 6;
  body(g, [part(svg(`M${x} -4C${x - len * 0.25} ${-w + k * 0.3} ${x - len * 0.75} ${-w + k} ${x - len} ${k}C${x - len * 0.75} ${w + k} ${x - len * 0.25} ${w + k * 0.3} ${x} 4Z`), c, [x - len * 0.55, k * 0.6, len * 0.5])]);
  if (tip) { g.fillStyle = tip; g.fill(svg(`M${x - len * 0.72} ${-w * 0.72 + k}C${x - len * 0.88} ${-w * 0.45 + k} ${x - len * 0.97} ${-2 + k} ${x - len * 0.98} ${k}C${x - len * 0.94} ${w * 0.4 + k} ${x - len * 0.84} ${w * 0.65 + k} ${x - len * 0.72} ${w * 0.72 + k}Q${x - len * 0.8} ${k} ${x - len * 0.72} ${-w * 0.72 + k}Z`)); }
};
const stub = (c: string, x: number, r = 6) => (g: Ctx) => body(g, [part(ell(x, 0, r, r * 0.9), c)], 4);
const whiskers = (g: Ctx, x: number, c = 'rgba(30,24,18,.7)') => both(g, () => line(g, `M${x} -3.4l5 -8M${x + 2} -3l8 -5.6`, c, 1.3));

const shrew: Draw = (g, t, { level, act }) => { g.save(); g.scale(0.92, 0.92); beast(g, t, level, act, {
  c: '#8A6B52', l: 24, w: 16, x: -10, hx: 17, hr: 11, nose: 17, ears: 'small', ear: '#B58E74', tail: thin('#C79A86', -30, 26, 3), noseC: '#E28C8C', lunge: 13, legs: '#C79A86', paw: 4.6,
  face: (h, s) => { h.fillStyle = '#C9A98C'; h.fill(svg(`M${30 + s} -3.4L${42 + s} -2L${42 + s} 2L${30 + s} 3.4Z`)); whiskers(h, 33 + s); },
}); g.restore(); };
const rabbit: Draw = (g, t, { level, act }) => beast(g, t, level, act, {
  c: '#C39A6B', l: 29, w: 22, x: -11, hx: 23, hr: 14, nose: 5, ears: 'long', earLen: 33, earIn: '#EFC3AE', tail: stub('#FFFBF0', -42, 8), noseC: '#C46A62', lunge: 9, paw: 8,
  marks: (h) => gloss(h, ell(-16, -9, 13, 4, -0.1), 0.22), face: (h, s) => { both(h, () => dot(h, 37 + s, -5, 3.6, '#F4E4CC')); },
});
const mouse = (c: string, seed: (g: Ctx, s: number) => void, k = 1): Draw => (g, t, { level, act }) => { g.save(); g.scale(k, k); beast(g, t, level, act, {
  c, l: 25, w: 17, x: -10, hx: 18, hr: 13, nose: 8, ears: 'round', earIn: '#F0B9A6', tail: thin('#D79C86', -32, 26, 2.8), noseC: '#DE7F7A', legs: '#E2B294', paw: 4.6, lunge: 7, eyeR: 3.6,
  face: (h, s) => { whiskers(h, 34 + s); seed(h, s); },
}); g.restore(); };
const woodmouse = mouse('#B87B45', (g, s) => { body(g, [part(ell(49 + s * 2.4, 0, 6, 4.4), '#E6C870')], 3.4); }, 0.95);
const harvestmouse = mouse('#E0A552', (g, s) => {
  // An ear of wheat over its shoulder.
  line(g, `M${40 + s} 12C18 20 -6 22 -34 14`, INK, 5.6); line(g, `M${40 + s} 12C18 20 -6 22 -34 14`, '#D9B95A', 3);
  for (let i = 0; i < 4; i++) for (const y of [-3.6, 3.6]) body(g, [part(ell(-34 - i * 6, 13.4 + y - i * 0.9, 4.6, 2.7, y > 0 ? 0.4 : -0.4), '#F2CF62')], 2.2);
}, 0.9);
const mustelid = (c: string, side: string, tip: string, dance: number): Draw => (g, t, { level, act }) => {
  // Long and low, its back bending as it goes.
  const s = strike(act, 14), k = wave(t) * 6 + strike(act, dance);
  limb(g, [-36, k * 0.4, -48, k, -60, k * 0.2], 6, c, 2.2); dot(g, -59, k * 0.3, 4.4, tip);
  for (const [x, d] of [[-28, 1], [-22, -1], [12, 1], [18, -1]] as const) limb(g, [x, d * 6, x + 6 + wave(t, d * 0.2) * 3, d * 18], 5, dim(c, 0.12), 2);
  limb(g, [-32, 0, -8, k, 18, 0], 23, c, 3);
  line(g, `M-30 5Q-8 ${k + 6} 16 5`, side, 6);
  const hx = 28 + s;
  both(g, () => body(g, [part(ell(hx - 5, -9.4, 4.6, 4), c)], 3.2));
  body(g, [part(svg(`M${hx - 13} 0C${hx - 13} -13 ${hx + 4} -13 ${hx + 9} -7L${hx + 18} -2.6Q${hx + 20} 0 ${hx + 18} 2.6L${hx + 9} 7C${hx + 4} 13 ${hx - 13} 13 ${hx - 13} 0Z`), c, [hx, 0, 15])], 4.6);
  g.fillStyle = side; g.fill(svg(`M${hx + 7} 5.6L${hx + 16} 2.4L${hx + 16} -2.4L${hx + 7} -5.6Q${hx + 11} 0 ${hx + 7} 5.6Z`));
  dot(g, hx + 18.4, 0, 2.8, INK); whiskers(g, hx + 11);
  both(g, () => { dot(g, hx + 4, -6, 2.7, INK); dot(g, hx + 4.8, -6.8, 0.9, '#FFF'); });
  if (level >= 1) line(g, `M${hx - 12} -9Q${hx - 17} 0 ${hx - 12} 9`, level >= 2 ? GOLD : '#F4E6C4', 3.2);
};
const weasel = mustelid('#B4652F', '#FBF1DC', '#B4652F', 0), stoat = mustelid('#D9A45C', '#FFF9EA', '#1D1712', 15);
const hare: Draw = (g, t, { level, act }) => beast(g, t, level, act, {
  c: '#A9824F', l: 32, w: 18, x: -11, hx: 25, hr: 12.5, nose: 9, ears: 'long', earLen: 42, ear: '#8F6C40', earIn: '#E6BE9A', tail: stub('#F6F1E2', -45, 6.4), eyes: '#E9A53A', lunge: 15, paw: 7,
  marks: (h) => { line(h, 'M-34 -7C-20 -12 -4 -12 10 -8M-36 1H8M-34 9C-20 13 -4 13 10 9', 'rgba(74,50,22,.35)', 2.6); }, face: (h, s) => { both(h, () => dot(h, 41 + s, -4, 3, '#F0DDBC')); },
});
const dormouse: Draw = (g, t, { level, act }) => {
  beast(g, t, level, act, {
    c: '#E0A050', l: 26, w: 21, x: -8, hx: 20, hr: 14, nose: 4, ears: 'round', earIn: '#F3C6AC', tail: bushy('#C98A3E', -28, 32, 12), noseC: '#D9776E', legs: '#F0C890', paw: 5.4, asleep: !act, lunge: 4,
    face: (h, s) => whiskers(h, 34 + s),
  });
  if (!act) for (const [i, z] of [[0, 9], [1, 6.5]] as const) { const p = (t + i * 0.5) % 1; g.globalAlpha = 1 - p; line(g, `M${34 + p * 12 + i * 4} ${-18 - p * 20}h${z}l${-z} ${z}h${z}`, '#4E5A86', 2.6); g.globalAlpha = 1; }
};
const squirrel: Draw = (g, t, { level, act }) => beast(g, t, level, act, {
  c: '#C65A26', l: 23, w: 16, x: -5, hx: 22, hr: 12.5, nose: 6, ears: 'tuft', tail: (h, k) => {
    const v = wave(k, 0.2) * 5;
    body(h, [part(svg(`M-22 -5C-36 -30 -60 ${-26 + v} -60 ${-4 + v}C-60 ${20 + v} -38 ${26 + v} -30 ${14 + v}C-40 ${12 + v} -44 ${2 + v} -36 ${-3 + v}C-30 -6 -24 0 -22 5Z`), '#D8692C', [-46, -2, 24])]);
    line(h, `M-27 -9C-38 -22 -52 ${-16 + v} -52 ${-2 + v}C-52 ${8 + v} -46 ${16 + v} -40 ${17 + v}`, 'rgba(255,214,160,.65)', 3.6);
  }, noseC: '#5A2A18', lunge: 6, legs: '#8E3F1B', paw: 5.4,
  face: (h, s) => { both(h, () => dot(h, 35 + s, -4, 3.4, '#FBE9CF')); if (!act || act < 0.5) { body(h, [part(ell(46 + s, 0, 5.6, 4.6), '#9A6A34'), part(ell(42.6 + s, 0, 3.2, 5), '#6B4720')], 3); } },
});
const wolverine: Draw = (g, t, { level, act }) => beast(g, t, level, act, {
  c: '#4A3226', l: 34, w: 24, x: -10, hx: 27, hr: 15, nose: 8, ears: 'round', ear: '#3A271E', earIn: '#8A6248', tail: bushy('#3A271E', -40, 22, 11), legs: '#2C1D16', paw: 10, lunge: 15, eyes: '#F0B43A', eyeR: 2.6,
  marks: (h) => { both(h, () => line(h, 'M14 -15C-4 -23 -28 -20 -40 -7', '#D9A868', 6)); for (const y of [-26, 26]) for (const d of [-3.6, 0, 3.6]) line(h, `M22 ${y + d}l7 0`, '#F6EFD8', 2.2); },
  face: (h, s) => { both(h, () => line(h, `M${20 + s} -12C${26 + s} -14 ${33 + s} -12 ${37 + s} -7`, '#C99A64', 3.6)); },
});
const boar: Draw = (g, t, { level, act }) => {
  beast(g, t, level, act, {
    c: '#6E5A4C', l: 37, w: 25, x: -10, hx: 28, hr: 16, nose: 9, ears: 'point', ear: '#54433A', earIn: '#9A7F6C', tail: thin('#54433A', -45, 14, 3), legs: '#3B302A', paw: 9, lunge: 18, eyeR: 2.6,
    marks: (h) => { for (let i = 0; i < 9; i++) { const x = 14 - i * 7; line(h, `M${x} -6L${x - 9} 0L${x} 6`, i % 2 ? '#8E7462' : '#3D312A', 3.4); } },
    face: (h, s) => { both(h, () => { body(h, [part(svg(`M${40 + s} -7C${44 + s} -15 ${52 + s} -14 ${53 + s} -8C${49 + s} -10 ${46 + s} -8 ${45 + s} -5Z`), level >= 2 ? GOLD : '#FFF8E2')], 2.8); }); body(h, [part(ell(51 + s, 0, 4.6, 7.4), '#C98F82')], 3.4); dot(h, 52 + s, -2.8, 1.4, INK); dot(h, 52 + s, 2.8, 1.4, INK); },
    noseC: '#C98F82',
  });
};
const beaver: Draw = (g, t, { level, act }) => {
  const slap = act ? Math.sin(act * Math.PI) * 0.16 : wave(t) * 0.02;
  g.save(); g.translate(-34, 0); g.scale(1 + slap, 1 + slap * 1.6);
  body(g, [part(svg('M4 -8C-10 -17 -30 -15 -31 0C-30 15 -10 17 4 8Z'), '#5A4A42')]);
  line(g, 'M-2 -8L-22 10M-9 -11L-28 6M4 -3L-14 13M-2 8L-22 -10M-9 11L-28 -6M4 3L-14 -13', 'rgba(20,14,10,.5)', 1.8);
  g.restore();
  beast(g, t, level, act, {
    c: '#8C5A34', l: 30, w: 24, x: -8, hx: 25, hr: 15.5, nose: 4, ears: 'small', tail: () => undefined, legs: '#4A3324', paw: 8, lunge: 6,
    face: (h, s) => { h.fillStyle = '#C99566'; h.fill(ell(37 + s, 0, 7, 8)); body(h, [part(svg(`M${43 + s} -3.4h8v6.8h-8Z`), '#F0A030')], 2.4); line(h, `M${43 + s} 0h8`, INK, 1.4); whiskers(h, 37 + s); },
  });
};
const bear: Draw = (g, t, { level, act }) => {
  g.save(); g.scale(1.08, 1.08);
  beast(g, t, level, act, {
    c: '#7A5233', l: 38, w: 30, x: -12, hx: 27, hr: 18, nose: 6, ears: 'round', ear: '#694427', earIn: '#B98C62', tail: stub('#694427', -50, 6), legs: '#5E3D24', paw: 14, lunge: 15, eyeR: 2.9,
    marks: (h) => { gloss(h, ell(-18, -14, 18, 5, -0.1), 0.16); const s = strike(act, 15); for (const y of [-33, 33]) for (const d of [-5, 0, 5]) line(h, `M${22 + s} ${y + d}l8 0`, level >= 2 ? GOLD : '#F6EFD8', 2.8); },
    face: (h, s) => { h.fillStyle = '#C49A6C'; h.fill(ell(43 + s, 0, 8.4, 8)); line(h, `M${46 + s} 0h-6`, INK, 2); },
  });
  g.restore();
};
const cat: Draw = (g, t, { level, act }) => beast(g, t, level, act, {
  c: '#3E4450', l: 27, w: 15, x: -8, hx: 23, hr: 13, nose: 3, ears: 'point', earIn: '#D99A92', tail: (h, k) => { const v = wave(k) * 10; limb(h, [-32, 0, -48, -4 + v, -56, 14 + v * 0.4], 6, '#3E4450', 2.4); }, legs: '#F5F1E6', paw: 6, eyes: '#B7E04E', eyeR: 3.4, noseC: '#DE8F88', lunge: 17,
  face: (h, s) => { h.fillStyle = '#F5F1E6'; h.fill(svg(`M${28 + s} -6C${36 + s} -6 ${39 + s} -3 ${39 + s} 0C${39 + s} 3 ${36 + s} 6 ${28 + s} 6Q${32 + s} 0 ${28 + s} -6Z`)); whiskers(h, 33 + s, 'rgba(255,255,255,.9)'); },
});
const tabby = (g: Ctx, c: string) => { for (const x of [-32, -23, -14, -5, 4]) both(g, () => line(g, `M${x} -4Q${x - 4} -11 ${x + 1} -17`, c, 3.4)); line(g, 'M-34 0H8', c, 3); };
const wildcat: Draw = (g, t, { level, act }) => beast(g, t, level, act, {
  c: '#A98A5E', l: 30, w: 19, x: -10, hx: 25, hr: 15, nose: 3, ears: 'point', earIn: '#D9A98E', tail: (h, k) => { const v = wave(k) * 8; limb(h, [-38, 0, -50, v, -60, v * 0.4], 10, '#A98A5E', 2.6); for (const [x, y] of [[-46, 0.5], [-53, 0.8], [-60, 0.5]] as const) line(h, `M${x} ${v * y - 5}V${v * y + 5}`, '#3A2B1C', 4); }, legs: '#8A6E48', paw: 8, eyes: '#D8E25A', eyeR: 3.4, noseC: '#C4776C', lunge: 19,
  marks: (h) => tabby(h, 'rgba(58,43,28,.8)'), face: (h, s) => { line(h, `M${14 + s} -4H${25 + s}M${14 + s} 4H${25 + s}M${14 + s} 0H${22 + s}`, '#3A2B1C', 2.4); both(h, () => dot(h, 38 + s, -3, 3.4, '#F1E3C8')); whiskers(h, 35 + s, 'rgba(255,255,255,.85)'); },
});
const rat: Draw = (g, t, { level, act }) => beast(g, t, level, act, {
  c: '#7D7A7C', l: 28, w: 19, x: -9, hx: 21, hr: 13, nose: 13, ears: 'round', earIn: '#E8A9A0', tail: (h, k) => { const v = wave(k) * 11; limb(h, [-34, 0, -50, v, -64, -v * 0.6], 4.4, '#DE9C92', 2); }, noseC: '#E08A84', legs: '#DE9C92', paw: 5, lunge: 13,
  face: (h, s) => { whiskers(h, 37 + s); if (level >= 1) { body(h, [part(ell(50 + s, 0, 5, 5), GOLD)], 3); } },
});
const lynx: Draw = (g, t, { level, act }) => beast(g, t, level, act, {
  c: '#C9A878', l: 33, w: 20, x: -11, hx: 27, hr: 16, nose: 3, ears: 'tuft', earIn: '#EBCDB0', tail: (h) => { stub('#C9A878', -46, 7)(h); dot(h, -51, 0, 4.6, '#241B14'); }, legs: '#B08F60', paw: 10, eyes: '#F0C63C', eyeR: 3.5, noseC: '#B5665C', lunge: 20,
  marks: (h) => { for (const [x, y] of [[-34, -8], [-26, 4], [-20, -12], [-12, 0], [-14, 12], [-4, -9], [2, 8], [-28, 13], [6, -4]] as const) dot(h, x, y, 2.6, '#5B4027'); },
  face: (h, s) => { both(h, () => { body(h, [part(svg(`M${25 + s} -14L${20 + s} -27L${36 + s} -13Z`), '#F4E8D0')], 3); dot(h, 41 + s, -3.6, 3.8, '#FBF3E2'); }); whiskers(h, 38 + s, 'rgba(255,255,255,.9)'); },
});
const wolf: Draw = (g, t, { level, act }) => { g.save(); g.scale(1.06, 1.06); beast(g, t, level, act, {
  c: '#7C8694', l: 34, w: 21, x: -13, hx: 26, hr: 15, nose: 14, ears: 'point', ear: '#5E6774', earIn: '#C9A79A', tail: bushy('#6A7482', -44, 22, 9, '#E9ECEE'), legs: '#C9CFD6', paw: 9, eyes: '#F4C542', eyeR: 3, lunge: 16,
  marks: (h) => { h.fillStyle = '#59626F'; h.fill(svg('M-42 0C-30 -13 -4 -14 10 -8C4 -2 4 2 10 8C-4 14 -30 13 -42 0Z')); both(h, () => body(h, [part(svg('M14 -20L4 -26L6 -17L-6 -21L0 -11L14 -10Z'), '#AEB7C1')], 3)); },
  face: (h, s) => { h.fillStyle = '#E9ECEE'; h.fill(svg(`M${33 + s} -8.4L${52 + s} -3L${52 + s} 3L${33 + s} 8.4Q${39 + s} 0 ${33 + s} -8.4Z`)); h.fillStyle = '#59626F'; h.fill(svg(`M${20 + s} -4L${50 + s} -1.6L${50 + s} 1.6L${20 + s} 4Z`)); },
}); g.restore(); };
const whitestag: Draw = (g, t, { level, act }) => {
  const s = strike(act, 13), gold = level >= 2 ? '#F5C93C' : level >= 1 ? '#E9C878' : '#D8BE92';
  g.globalAlpha = 0.35 + 0.15 * wave(t); dot(g, 0, 0, 58, 'rgba(255,250,214,.55)'); g.globalAlpha = 1;
  beast(g, t, 0, act, {
    c: '#F7F3E8', l: 33, w: 18, x: -14, hx: 24, hr: 12, nose: 14, ears: 'small', ear: '#EADFCB', tail: stub('#FFFFFF', -48, 6), legs: '#E4DAC6', paw: 7, lunge: 13, noseC: '#6B5648',
    marks: (h) => { line(h, 'M-40 0C-28 -3 -8 -3 8 0', '#E2D3B4', 4); both(h, () => { for (const [x, y] of [[-30, -8], [-18, -11], [-6, -9]] as const) dot(h, x, y, 2.4, '#E6D7B8'); }); },
  });
  both(g, () => {
    limb(g, [21 + s, -8, 8 + s, -24, 18 + s, -46], 4.6, gold, 2.4); limb(g, [12 + s, -26, 2 + s, -32, -6 + s, -44], 4, gold, 2.2);
    limb(g, [14 + s, -36, 26 + s, -36, 32 + s, -44], 3.6, gold, 2); limb(g, [2 + s, -36, -10 + s, -34, -18 + s, -38], 3.4, gold, 2);
  });
};

// ---- Birds -----------------------------------------------------------------------------------------
interface Bird {
  c: string; wing: string; head?: string; beak: string; w?: number; l?: number;
  /** Wings held out, their span and shape; else folded. */
  out?: { span: number; back: number; tips?: number; tip?: string };
  tail: 'short' | 'long' | 'fork' | 'fan'; tailC?: string; beakLen?: number; beakW?: number;
  marks?: (g: Ctx) => void; wingMarks?: (g: Ctx) => void; face?: (g: Ctx, p: number) => void; eye?: string; collar?: boolean; lunge?: number; hr?: number;
}
function bird(g: Ctx, t: number, level: number, act: number, b: Bird) {
  const p = strike(act, b.lunge ?? 9, wave(t) * 0.8), l = b.l ?? 26, w = b.w ?? 17, tc = b.tailC ?? b.wing, k = b.out ? 0.86 + 0.14 * wave(t * 2) : 1, hr = b.hr ?? 12;
  const tail = b.tail === 'long' ? 'M-20 -7L-58 -8L-56 0L-58 8L-20 7Z' : b.tail === 'fork' ? 'M-18 -6L-60 -15L-40 0L-60 15L-18 6Z' : b.tail === 'fan' ? 'M-18 -7L-50 -17Q-56 0 -50 17L-18 7Z' : 'M-20 -7L-42 -9L-40 0L-42 9L-20 7Z';
  body(g, [part(svg(tail), tc)]);
  const out = b.out;
  if (out) for (const side of [1, -1]) {
    g.save(); g.scale(1, side * k);
    const e = out.span, q = out.back;
    body(g, [part(svg(`M14 -7C${16} ${-e * 0.5} ${4 - q * 0.3} ${-e * 0.92} ${-q} ${-e}C${-q + 2} ${-e * 0.7} ${-q * 0.8 - 6} ${-e * 0.45} -16 -5Z`), b.wing, [-4, -e * 0.45, e * 0.6])], 4.4);
    if (out.tips) for (let i = 0; i < out.tips; i++) { const u = i / out.tips; limb(g, [-q * 0.72 + u * 10, -e * (0.84 - u * 0.12), -q - 9 + u * 3, -e * (1.03 - u * 0.2)], 4.6, out.tip ?? dim(b.wing, 0.25), 1.8); }
    line(g, `M${-q * 0.75} ${-e * 0.8}C${-q * 0.5} ${-e * 0.5} -8 ${-e * 0.3} -4 -10M${-q * 0.35} ${-e * 0.78}C${-q * 0.2} ${-e * 0.5} 2 ${-e * 0.32} 4 -10`, dim(b.wing, 0.4), 2.2);
    b.wingMarks?.(g); g.restore();
  }
  body(g, [part(ell(-4, 0, l, w), b.c, [-4, 0, l])]);
  b.marks?.(g);
  if (!out) both(g, () => {
    body(g, [part(svg(`M12 ${-w * 0.72}C0 ${-w * 1.45} -20 ${-w * 1.4} ${-l - 11} ${-w * 0.55}C-22 ${-w * 0.35} -4 ${-w * 0.15} 10 ${-w * 0.25}Z`), b.wing, [-10, -w * 0.8, l])], 4);
    line(g, `M3 ${-w * 0.8}C-8 ${-w * 1.02} -20 ${-w * 0.95} -31 ${-w * 0.56}M3 ${-w * 0.52}C-8 ${-w * 0.72} -17 ${-w * 0.68} -26 ${-w * 0.42}`, dim(b.wing, 0.4), 2);
    b.wingMarks?.(g);
  });
  const x = 23, bl = b.beakLen ?? 13, bw = b.beakW ?? 4.6;
  body(g, [part(svg(`M${x + hr * 0.55 + p} ${-bw}L${x + hr + bl + p} 0L${x + hr * 0.55 + p} ${bw}Z`), b.beak), part(ell(x + p, 0, hr, hr * 0.95), b.head ?? b.c, [x + p, 0, hr])], 4.6);
  b.face?.(g, p);
  both(g, () => { if (b.eye) dot(g, x + 5 + p, -hr * 0.52, 4, b.eye); dot(g, x + 5 + p, -hr * 0.52, 2.7, INK); dot(g, x + 5.8 + p, -hr * 0.6, 0.9, '#FFF'); });
  if (level >= 1) line(g, `M${x - hr * 0.7 + p} ${-hr * 0.82}Q${x - hr * 1.15 + p} 0 ${x - hr * 0.7 + p} ${hr * 0.82}`, level >= 2 ? GOLD : '#F4E6C4', 3.4);
}
/** Notes drifting up from a singer. */
function notes(g: Ctx, t: number, c: string, n = 2) {
  for (let i = 0; i < n; i++) { const p = (t + i / n) % 1, x = 40 + p * 14 + i * 3, y = (i % 2 ? 1 : -1) * (8 + p * 16); g.globalAlpha = 1 - p * p; line(g, `M${x} ${y}v-11l6 2`, c, 2.6); dot(g, x - 2, y, 3.4, c); g.globalAlpha = 1; }
}
const wren: Draw = (g, t, { level, act }) => {
  g.save(); g.scale(0.9, 0.9);
  bird(g, t, level, act, { c: '#B98A56', wing: '#8A5E34', beak: '#6B4A2A', w: 20, l: 23, tail: 'short', wingMarks: (h) => line(h, 'M-26 -10l5 7M-18 -14l5 9M-10 -16l5 9', '#5B3B1E', 2), face: (h, p) => both(h, () => line(h, `M${22 + p} -9C${27 + p} -11 ${31 + p} -9 ${33 + p} -6`, '#F2DFBE', 2.6)) });
  notes(g, t, '#2E6FB4'); g.restore();
};
const woodpecker: Draw = (g, t, { level, act }) => bird(g, t, level, act, {
  c: '#F1ECE0', wing: '#2B2E33', beak: '#5F6670', w: 17, tail: 'long', beakLen: 19, lunge: 14, head: '#2B2E33',
  wingMarks: (h) => { for (const [x, y] of [[-24, -11], [-15, -15], [-6, -17], [-14, -9], [-5, -11]] as const) dot(h, x, y, 2.3, '#FBF8EC'); },
  face: (h, p) => { h.fillStyle = '#D6322C'; h.fill(ell(17 + p, 0, 8, 9)); both(h, () => dot(h, 29 + p, -7, 3.6, '#FBF8EC')); },
});
const swallow: Draw = (g, t, { level, act }) => bird(g, t, level, act, {
  c: '#22467E', wing: '#2B5598', beak: '#2A2E36', w: 13, l: 24, tail: 'fork', out: { span: 48, back: 30 }, beakLen: 7, hr: 10.5, face: (h, p) => { h.fillStyle = '#C8502F'; h.fill(svg(`M${28 + p} -6C${34 + p} -4 ${34 + p} 4 ${28 + p} 6Q${31 + p} 0 ${28 + p} -6Z`)); }, marks: (h) => gloss(h, ell(-6, -5, 12, 3, -0.05), 0.25),
});
const blackbird: Draw = (g, t, { level, act }) => {
  bird(g, t, level, act, { c: '#2A2C33', wing: '#1C1E24', beak: '#F2A51E', w: 18, tail: 'long', eye: '#F2B53A', beakLen: 14, marks: (h) => gloss(h, ell(-8, -8, 14, 3.4, -0.08), 0.16) });
  notes(g, t, '#2E6FB4', 3);
};
const skylark: Draw = (g, t, { level, act }) => {
  bird(g, t, level, act, { c: '#D2B07C', wing: '#A98553', beak: '#7A5C38', w: 14, tail: 'fan', out: { span: 42, back: 20 }, marks: (h) => line(h, 'M-20 -4H-6M-14 3H2M-2 -6H8M-22 4H-16', '#6B4C2A', 2.4), face: (h, p) => { body(h, [part(svg(`M${22 + p} -5L${8 + p} -3L${8 + p} 3L${22 + p} 5Z`), '#8E6A3E')], 2.8); } });
  notes(g, t, '#2E9A8C', 3);
};
const jay: Draw = (g, t, { level, act }) => bird(g, t, level, act, {
  c: '#CFA08A', wing: '#4A4048', beak: '#2F2A2C', w: 19, l: 28, tail: 'long', tailC: '#23211F', eye: '#CFE4F2',
  wingMarks: (h) => { h.fillStyle = '#3F97DE'; h.fill(svg('M6 -15C-2 -20 -10 -20 -16 -18L-12 -12C-6 -13 0 -12 5 -9Z')); line(h, 'M-11 -18.6l2.6 6M-5.4 -18.6l2 6.4M0 -17l1 6', '#12325A', 1.9); h.fillStyle = '#FBF8EC'; h.fill(svg('M-18 -16L-28 -12L-20 -9Z')); },
  face: (h, p) => { line(h, `M${15 + p} -5H${22 + p}M${15 + p} 0H${24 + p}M${15 + p} 5H${22 + p}`, '#3A2C2A', 2); both(h, () => line(h, `M${29 + p} -8L${36 + p} -5`, INK, 3)); },
});
const shrike: Draw = (g, t, { level, act }) => bird(g, t, level, act, {
  c: '#E9E3D8', wing: '#8C4A2E', head: '#A3ADB9', beak: '#23252A', w: 16, tail: 'long', tailC: '#2B2D32', beakLen: 11, beakW: 5.4, lunge: 13,
  face: (h, p) => { both(h, () => { h.fillStyle = INK; h.fill(svg(`M${34 + p} -3.6C${29 + p} -11 ${20 + p} -11.6 ${13 + p} -8C${19 + p} -5 ${27 + p} -3 ${34 + p} -3.6Z`)); }); line(h, `M${44 + p} 0l3 3`, INK, 2.4); line(h, `M${40 + p} -9L${40 + p} 9`, '#6B8E3A', 2.6); line(h, `M${40 + p} -5l5 -3M${40 + p} 5l5 3`, '#6B8E3A', 2); },
});
const swift: Draw = (g, t, { level, act }) => bird(g, t, level, act, { c: '#3A332F', wing: '#4B423C', beak: '#23201E', w: 11, l: 24, tail: 'fork', out: { span: 60, back: 44 }, beakLen: 4, hr: 10, face: (h, p) => dot(h, 31 + p, 0, 3.4, '#D9CDBE'), lunge: 14 });
const starling = (g: Ctx, x: number, y: number, k: number, t: number, level: number, act: number) => { g.save(); g.translate(x, y); g.scale(k, k); bird(g, t, level, act, { c: '#2A3550', wing: '#3A3358', beak: '#F0C33C', w: 14, l: 24, tail: 'short', out: { span: 38, back: 20 }, marks: (h) => { for (const [a, b] of [[-18, -4], [-10, 5], [-6, -6], [2, 3], [-14, 1], [6, -4]] as const) dot(h, a, b, 1.9, '#E9E3C8'); gloss(h, ell(-6, -6, 11, 2.6), 0.2); } }); g.restore(); };
const starlings: Draw = (g, t, { level, act }) => { starling(g, -26, -24, 0.56, t + 0.3, level, act); starling(g, -24, 26, 0.56, t + 0.6, level, act); starling(g, 16, 2, 0.74, t, level, act); };
const nightingale: Draw = (g, t, { level, act }) => {
  g.globalAlpha = 0.5 + 0.2 * wave(t); dot(g, 20, 0, 40, 'rgba(255,240,180,.35)'); g.globalAlpha = 1;
  bird(g, t, level, act, { c: '#C08A58', wing: '#96602F', beak: '#6B4322', w: 18, l: 27, tail: 'fan', tailC: '#B5532A', beakLen: 13, beakW: 6, eye: '#F6E9CF', marks: (h) => gloss(h, ell(-8, -8, 14, 3.4, -0.08), 0.25) });
  notes(g, t, level >= 2 ? '#C98B12' : '#2E6FB4', 4);
};
const raven: Draw = (g, t, { level, act }) => { g.save(); g.scale(1.06, 1.06); bird(g, t, level, act, {
  c: '#262A3A', wing: '#1B1E2B', beak: '#3B404E', w: 21, l: 31, tail: 'fan', beakLen: 20, beakW: 7, hr: 14, lunge: 14, eye: '#8FA0C8', marks: (h) => gloss(h, ell(-10, -10, 16, 4, -0.08), 0.18), wingMarks: (h) => line(h, 'M6 -16C-6 -24 -20 -23 -32 -14', '#5468A8', 2.4),
}); g.restore(); };
const falcon: Draw = (g, t, { level, act }) => bird(g, t, level, act, {
  c: '#8FA0B2', wing: '#5C6E84', head: '#36424F', beak: '#F0C03C', w: 15, l: 28, tail: 'long', tailC: '#6E8096', out: { span: 58, back: 42, tips: 2 }, beakLen: 9, beakW: 5, lunge: 18, eye: '#F2C230',
  marks: (h) => line(h, 'M-24 -7V7M-16 -10V10M-8 -11V11M0 -10V10', 'rgba(38,48,58,.55)', 2.6), face: (h, p) => both(h, () => { h.fillStyle = '#F6F1E4'; h.fill(ell(24 + p, -8.6, 4.4, 2.6)); }),
});
const eagle: Draw = (g, t, { level, act }) => { g.save(); g.scale(1.1, 1.1); bird(g, t, level, act, {
  c: '#7A5230', wing: '#6A4526', head: '#D9A24A', beak: '#F2C23C', w: 18, l: 30, tail: 'fan', tailC: '#E9DFC8', out: { span: 56, back: 20, tips: 5, tip: '#3E2816' }, beakLen: 13, beakW: 6.4, hr: 13.5, lunge: 16, eye: '#FFE08A',
  marks: (h) => line(h, 'M-26 -6l8 4M-18 6l8 -4M-12 -9l8 4M-4 7l8 -4M-22 0h8', '#C08A48', 2.6), wingMarks: (h) => line(h, 'M10 -14C6 -28 -2 -40 -14 -47', level >= 2 ? GOLD : '#C9954E', 4),
}); g.restore(); };
const nightjar: Draw = (g, t, { level, act }) => bird(g, t, level, act, {
  c: '#8E7C68', wing: '#6F5E4E', beak: '#3A3028', w: 17, l: 30, tail: 'long', tailC: '#5E5044', beakLen: 6, beakW: 7, eye: '#F3E6C8', lunge: 14,
  marks: (h) => line(h, 'M-26 0H10M-18 -6H-4M-18 6H-4', '#4B3E32', 2.4), wingMarks: (h) => { line(h, 'M-28 -8l6 -3M-20 -12l6 -3M-12 -15l6 -3M-14 -9l6 -2', '#C9B696', 2.4); dot(h, -22, -11, 2.4, '#F4EEDF'); }, face: (h, p) => both(h, () => line(h, `M${14 + p} -4H${24 + p}`, '#4B3E32', 2)),
});
const barnowl: Draw = (g, t, { level, act }) => {
  bird(g, t, level, act, { c: '#F2E2BE', wing: '#DCA95A', beak: '#E9C88A', w: 18, l: 25, tail: 'fan', tailC: '#E9C88A', out: { span: 54, back: 18, tips: 3, tip: '#C08C44' }, beakLen: 2, hr: 15, marks: (h) => { for (const [x, y] of [[-20, -6], [-14, 5], [-8, -8], [-2, 4], [-22, 6]] as const) dot(h, x, y, 1.9, '#8E7450'); }, lunge: 13 });
  const p = strike(act, 13, wave(t) * 0.8);
  body(g, [part(svg(`M${37 + p} 0C${39 + p} -14 ${22 + p} -17 ${17 + p} -7Q${15 + p} -2 ${19 + p} 0Q${15 + p} 2 ${17 + p} 7C${22 + p} 17 ${39 + p} 14 ${37 + p} 0Z`), '#FFFDF4')], 3);
  both(g, () => { dot(g, 27 + p, -6, 3.8, INK); dot(g, 28 + p, -7, 1.1, '#FFF'); }); line(g, `M${31 + p} 0h5`, '#D9A05A', 3.6);
};

// ---- Bats and lights -------------------------------------------------------------------------------
const batlike = (c: string, wing: string, k: number): Draw => (g, t, { level, act }) => {
  const flap = 0.8 + 0.2 * wave(t * 2), s = strike(act, 12);
  g.save(); g.scale(k, k);
  for (const side of [1, -1]) {
    g.save(); g.scale(1, side * flap);
    body(g, [part(svg('M14 -5C24 -18 22 -38 10 -58C4 -50 -4 -48 -10 -52C-14 -44 -20 -40 -28 -40C-28 -30 -30 -24 -38 -20C-28 -14 -20 -8 -14 -3Z'), wing, [-6, -28, 34])], 4.4);
    line(g, 'M10 -8C16 -24 16 -40 10 -56M4 -7C2 -24 -4 -40 -10 -50M-4 -6C-10 -20 -18 -32 -28 -39', dim(wing, 0.42), 2.4); g.restore();
  }
  body(g, [part(ell(-4, 0, 21, 12), c, [-4, 0, 22])]);
  both(g, () => { body(g, [part(svg(`M${18 + s} -7L${8 + s} -23L${27 + s} -13Z`), c)], 3.6); g.fillStyle = '#D99A86'; g.fill(svg(`M${17.6 + s} -9L${12 + s} -18.6L${23 + s} -12.6Z`)); });
  body(g, [part(svg(`M${8 + s} 0C${8 + s} -12 ${24 + s} -12 ${29 + s} -5L${35 + s} -2.4Q${37 + s} 0 ${35 + s} 2.4L${29 + s} 5C${24 + s} 12 ${8 + s} 12 ${8 + s} 0Z`), lit(c, 0.1), [20 + s, 0, 14])], 4.4);
  dot(g, 35 + s, 0, 2.6, '#8A4A40'); both(g, () => { dot(g, 25 + s, -5.4, 2.6, INK); dot(g, 25.7 + s, -6, 0.9, '#FFF'); line(g, `M${32 + s} -1.6l1.6 -3`, '#FFF', 2); });
  if (level >= 1) line(g, `M${7 + s} -8Q${2 + s} 0 ${7 + s} 8`, level >= 2 ? GOLD : '#E6DDF2', 3.2);
  g.restore();
};
const bat = batlike('#6E5648', '#8C6E86', 0.92), noctule = batlike('#C07A36', '#6B4A5E', 1.08);
function glow(g: Ctx, x: number, y: number, r: number, c: string, k: number) {
  const gr = g.createRadialGradient(x, y, r * 0.1, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, `${c.slice(0, 7)}00`);
  g.globalAlpha = k; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalAlpha = 1;
}
const glowworm: Draw = (g, t, { level, act }) => {
  const k = 0.65 + 0.2 * wave(t) + act * 0.3, n = 6, at = (i: number) => [30 - i * 13, Math.sin(t * TAU + i * 0.9) * 3.4] as const;
  glow(g, -34, 0, 25, level >= 2 ? '#FFE46A' : '#C9F25A', k);
  for (let i = n - 1; i >= 0; i--) { const [x, y] = at(i), tail = i >= n - 2; body(g, [part(ell(x, y, 11 - i * 0.6, 11.5 - i * 0.5), tail ? (level >= 2 ? '#FFE46A' : '#D6F76E') : i % 2 ? '#7A5E3C' : '#8E6E46', [x, y, 12])], 4); if (!tail) both(g, () => dot(g, x, -7.4 + y, 1.7, '#D9B47C')); }
  const [hx, hy] = at(0); both(g, () => { limb(g, [hx + 7, hy - 4, hx + 16, hy - 9], 2.2, '#5A4228', 1.6); dot(g, hx + 5, hy - 4.6, 3, INK); dot(g, hx + 5.8, hy - 5.4, 1, '#FFF'); });
};
const firefly: Draw = (g, t, { level, act }) => {
  const k = 0.7 + 0.25 * wave(t * 2) + act * 0.3, f = 0.8 + 0.2 * wave(t * 3);
  glow(g, -24, 0, 42, level >= 2 ? '#FFD84A' : '#E3F55A', k);
  both(g, () => { g.save(); g.scale(1, f); g.fillStyle = 'rgba(236,246,250,.8)'; g.strokeStyle = INK; g.lineWidth = 2.4; const w = svg('M6 -8C10 -30 -10 -50 -30 -48C-34 -34 -18 -12 -4 -5Z'); g.fill(w); g.stroke(w); g.restore(); });
  body(g, [part(ell(-24, 0, 19, 13), level >= 2 ? '#FFD84A' : '#EAF46A', [-24, 0, 20]), part(ell(-2, 0, 17, 13.5), '#3C322C', [-2, 0, 18]), part(ell(17, 0, 10, 10.5), '#C8482E', [17, 0, 11]), part(ell(28, 0, 7.6, 7), '#3C322C')], 4.6);
  line(g, 'M10 0H-14M-28 -10V10M-36 -7V7', INK, 2); both(g, () => { line(g, 'M31 -5C38 -10 42 -16 43 -23', INK, 2.4); dot(g, 30, -4.4, 2.6, '#F8F4DC'); dot(g, 31, -4.4, 1.4, INK); });
};
const petals = (g: Ctx, n: number, r: number, w: number, c: string, turn = 0) => { for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * TAU + turn); body(g, [part(svg(`M4 -4C${r * 0.4} ${-w} ${r * 0.85} ${-w * 0.9} ${r} 0C${r * 0.85} ${w * 0.9} ${r * 0.4} ${w} 4 4Z`), c, [r * 0.55, 0, r * 0.6])], 4); g.restore(); } };
const leaf = (g: Ctx, x: number, y: number, a: number, l: number, w: number, c: string) => { g.save(); g.translate(x, y); g.rotate(a); body(g, [part(svg(`M0 0C${l * 0.3} ${-w} ${l * 0.75} ${-w * 0.8} ${l} 0C${l * 0.75} ${w * 0.8} ${l * 0.3} ${w} 0 0Z`), c)], 3.6); line(g, `M3 0H${l * 0.85}`, dim(c, 0.35), 1.8); g.restore(); };
const moonflower: Draw = (g, t, { level, act }) => {
  const k = 1 + strike(act, 0.1, wave(t) * 0.02);
  glow(g, 0, 0, 56, '#CFE0FF', 0.55 + 0.15 * wave(t));
  for (let i = 0; i < 5; i++) leaf(g, 0, 0, i * 1.257 + 0.6, 46, 13, '#4E7F5A');
  g.save(); g.scale(k, k); g.rotate(0.3); petals(g, 5, 35, 17, '#F4F3FF'); g.restore();
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; line(g, `M${Math.cos(a) * 9} ${Math.sin(a) * 9}L${Math.cos(a) * 28} ${Math.sin(a) * 28}`, '#C9C6F0', 2.6); }
  dot(g, 0, 0, 10.4, INK); dot(g, 0, 0, 8, level >= 2 ? GOLD : '#FBF0A8'); for (let i = 0; i < 5; i++) dot(g, Math.cos(i * 1.257) * 4, Math.sin(i * 1.257) * 4, 1.6, '#C9953A');
};
const wisp: Draw = (g, t, { level, act }) => {
  const s = wave(t) * 5, k = 1 + strike(act, 0.22), c = level >= 2 ? '#FFE07A' : '#8FF0E0';
  glow(g, 0, 2, 62, c, 0.7 + 0.2 * wave(t, 0.3));
  for (const [i, r] of [[0, 5], [1, 3.6], [2, 4.4]] as const) { const a = t * TAU + i * 2.1; dot(g, Math.cos(a) * 42, 6 + Math.sin(a) * 24, r, c); }
  g.save(); g.scale(k, k);
  body(g, [part(svg(`M0 34C-27 32 -30 4 -14 -12C-10 -20 -14 -28 ${-9 + s} -42C2 -34 4 -28 6 -22C12 -28 13 -33 ${13 + s * 0.6} -38C28 -16 30 28 0 34Z`), c, [0, 8, 34])], 4.6);
  g.fillStyle = 'rgba(255,255,250,.85)'; g.fill(svg(`M0 28C-15 27 -17 10 -7 0C-4 -6 -5 -10 ${-3 + s * 0.4} -18C10 -6 18 22 0 28Z`));
  for (const x of [-7, 7]) { dot(g, x, 9, 3.6, '#1E4A4A'); dot(g, x + 1, 8, 1.1, '#FFF'); } line(g, 'M-4 17Q0 21 4 17', '#1E4A4A', 2.4);
  g.restore();
};

// ---- Plants ----------------------------------------------------------------------------------------
const puffball: Draw = (g, t, { level, act }) => {
  const k = 1 + strike(act, -0.14, wave(t) * 0.02);
  for (const [x, y, r] of [[-20, 16, 17], [22, 17, 15]] as const) { body(g, [part(ell(x, y, r, r * 0.92), '#E9DCC0', [x, y, r])]); for (const [a, b] of [[-0.3, -0.3], [0.35, 0], [-0.1, 0.4]] as const) dot(g, x + a * r, y + b * r, 1.9, '#B79A6C'); }
  g.save(); g.scale(1 / k, k); body(g, [part(ell(0, -6, 29, 27), '#F6EEDA', [0, -6, 31])]); for (const [x, y] of [[-14, -14], [-5, -22], [9, -18], [16, -6], [-18, 0], [3, -8], [-6, 6], [11, 7]] as const) dot(g, x, y, 2.4, '#C4A878'); g.restore();
  dot(g, 0, -30, 5, INK); dot(g, 0, -30, 3, level >= 2 ? GOLD : '#8A6B44');
  for (const x of [-8, 8]) { dot(g, x, 0, 3.4, INK); dot(g, x + 1, -1, 1, '#FFF'); }
  const p = act || (t % 1); g.globalAlpha = act ? 1 - act : 0.5 * (1 - p); for (const [x, r] of [[-7, 6], [5, 8], [14, 5]] as const) dot(g, x, -36 - p * 18, r * (0.6 + p), '#CFC29A'); g.globalAlpha = 1;
};
const ivyLeaf = (g: Ctx, x: number, y: number, a: number, k: number, c: string) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); body(g, [part(svg('M0 0C-2 -8 2 -16 9 -18C11 -13 13 -11 18 -11C20 -7 24 -3 31 0C24 3 20 7 18 11C13 11 11 13 9 18C2 16 -2 8 0 0Z'), c)], 3.8 / k); line(g, 'M2 0H25M8 0L12 -11M8 0L12 11', lit(c, 0.55), 2); g.restore(); };
const ivy: Draw = (g, t, { level, act }) => {
  const s = strike(act, 14), c = level >= 2 ? '#3F8A3A' : '#4C9445';
  limb(g, [-40, 8, -10, -18, 22 + s, 4], 5, '#6B5230', 2.2); limb(g, [-32, -14, -4, 20, 30 + s * 0.6, -14], 4, '#7A5E38', 2);
  for (const [x, y, a, k] of [[-34, 8, 2.6, 0.9], [-28, -14, -2.4, 0.95], [-16, 14, 1.6, 1], [-10, -16, -1.4, 1.05], [6, 12, 0.9, 1], [8, -12, -0.8, 1.05]] as const) ivyLeaf(g, x, y, a + wave(t, x / 40) * 0.08, k, y > 0 ? dim(c, 0.1) : c);
  ivyLeaf(g, 14 + s, 0, wave(t) * 0.06, 1.2, lit(c, 0.18)); both(g, () => { dot(g, 26 + s, -4.6, 3, INK); dot(g, 26.8 + s, -5.4, 1, '#FFF'); });
  if (level >= 1) for (const [x, y] of [[-4, 0], [-1, 5], [-8, 4]] as const) { dot(g, x, y, 4.4, INK); dot(g, x, y, 3, level >= 2 ? GOLD : '#3B3560'); }
};
const sundew: Draw = (g, t, { level, act }) => {
  const curl = strike(act, 0.5);
  for (let i = 0; i < 8; i++) {
    g.save(); g.rotate((i / 8) * TAU + 0.2 + wave(t, i / 8) * 0.03); g.scale(1 - curl * 0.35, 1);
    limb(g, [6, 0, 30, 0], 5, '#8FB548', 2.2);
    for (let j = -3; j <= 3; j++) { const a = j * 0.42, x = 42 + Math.cos(a) * 15, y = Math.sin(a) * 15; line(g, `M42 0L${x} ${y}`, '#C73C46', 2.4); dot(g, x, y, 3.7, 'rgba(34,48,27,.75)'); dot(g, x, y, 2.6, level >= 2 ? '#FFE27A' : '#BDEBF2'); }
    body(g, [part(ell(41, 0, 9, 8), '#E2595E', [41, 0, 10])], 3.4); g.restore();
  }
  body(g, [part(ell(0, 0, 11, 11), '#B7D06A', [0, 0, 12])]); for (const y of [-4, 4]) { dot(g, 4, y, 2.6, INK); }
};
/** An upright mushroom: stem, then cap. */
function shroom(g: Ctx, x: number, y: number, k: number, cap: string, spots: string, stem = '#F4ECD8') {
  g.save(); g.translate(x, y); g.scale(k, k);
  body(g, [part(svg('M-9 0C-8 12 -11 22 -13 30C-6 35 6 35 13 30C11 22 8 12 9 0Z'), stem, [0, 16, 20])], 5 / Math.sqrt(k));
  body(g, [part(svg('M-34 4C-34 -22 -16 -32 0 -32C16 -32 34 -22 34 4C20 11 -20 11 -34 4Z'), cap, [0, -8, 36])], 5 / Math.sqrt(k));
  for (const [a, b, r] of [[-18, -10, 5], [-3, -21, 5.4], [14, -13, 6], [2, -4, 4.4], [24, 0, 3.6], [-26, 1, 3.4]] as const) dot(g, a, b, r, spots);
  g.restore();
}
const flyagaric: Draw = (g, t, { level, act }) => {
  const k = 1 + strike(act, 0.12, wave(t) * 0.015);
  shroom(g, 23, 14, 0.5, '#D9412E', '#FFF6E4'); g.save(); g.scale(k, 1 / k); shroom(g, -4, 2, 1.12, '#DE3A2C', level >= 2 ? '#FFE27A' : '#FFF9EA'); g.restore();
  for (const x of [-10, 2]) { dot(g, x, 20, 3, INK); dot(g, x + 1, 19, 0.9, '#FFF'); } line(g, 'M-7 27Q-4 30 -1 27', INK, 2);
};
const inkcap: Draw = (g, t, { level, act }) => {
  // A tall shaggy bell, melting into ink at its hem.
  const s = strike(act, 5), drip = (t * 2) % 1;
  g.fillStyle = 'rgba(28,24,44,.8)'; g.fill(ell(0, 33, 27 + s, 8));
  body(g, [part(svg('M-7 4C-6 18 -8 26 -9 34C-4 38 4 38 9 34C8 26 6 18 7 4Z'), '#F4EEDF')], 4.6);
  body(g, [part(svg('M-24 14C-28 -14 -18 -42 0 -44C18 -42 28 -14 24 14C19 10 16 17 11 12C7 8 4 17 0 12C-4 17 -7 8 -11 12C-16 17 -19 10 -24 14Z'), '#F3ECD8', [0, -14, 32])]);
  g.save(); g.clip(svg('M-24 14C-28 -14 -18 -42 0 -44C18 -42 28 -14 24 14C19 10 16 17 11 12C7 8 4 17 0 12C-4 17 -7 8 -11 12C-16 17 -19 10 -24 14Z')); const gr = g.createLinearGradient(0, -6, 0, 16); gr.addColorStop(0, 'rgba(40,32,62,0)'); gr.addColorStop(1, '#241E3A'); g.fillStyle = gr; g.fillRect(-30, -8, 60, 28); g.restore();
  for (const [x, y] of [[-12, -26], [2, -32], [12, -20], [-4, -18], [-16, -8], [15, -4], [5, -8]] as const) line(g, `M${x - 4} ${y}q4 5 8 0`, '#BFA878', 2.4);
  for (const [x, k] of [[-18, 0], [18, 0.5]] as const) { const d = (drip + k) % 1; g.globalAlpha = 1 - d * 0.6; body(g, [part(ell(x, 17 + d * 14, 2.6, 3.6), '#2E2648')], 2); g.globalAlpha = 1; }
  dot(g, 0, -42, 4, INK); dot(g, 0, -42, 2.6, level >= 2 ? GOLD : level >= 1 ? '#F4E6C4' : '#D9C79C');
  for (const x of [-8, 8]) { dot(g, x, -4, 3.6, INK); dot(g, x + 1, -5, 1.1, '#FFF'); } line(g, 'M-3 2Q0 5 3 2', INK, 2.2);
};
const bindweed: Draw = (g, t, { level, act }) => {
  const s = strike(act, 12);
  limb(g, [-46, 16, -20, -30, 4, 4], 4, '#5D9040', 2); limb(g, [-36, -22, -10, 28, 28 + s, -12], 4, '#6BA04A', 2); limb(g, [4, 4, 24, 26, 44 + s, 12 + wave(t) * 4], 3.4, '#6BA04A', 1.8);
  for (const [x, y, a] of [[-36, 0, 2.7], [-22, -14, -1.9], [-14, 18, 1.7], [22, 18, 1.1], [18, -16, -0.9]] as const) leaf(g, x, y, a + wave(t, x / 50) * 0.08, 24, 11, '#5FA048');
  g.save(); g.translate(0, 0); g.scale(1 + s * 0.008, 1 + s * 0.008); body(g, [part(ell(0, 0, 24, 24), '#FBFAF4', [0, 0, 26])]); for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; line(g, `M${Math.cos(a) * 8} ${Math.sin(a) * 8}L${Math.cos(a) * 22} ${Math.sin(a) * 22}`, level >= 2 ? '#F2C230' : '#E3A9C4', 4); } g.restore();
  dot(g, 0, 0, 7, '#EDE3B0'); dot(g, 0, 0, 3.6, '#C9B45E');
};
const nettle: Draw = (g, t, { level, act }) => {
  const k = 1 + strike(act, 0.12), c = '#4F9A3C';
  g.save(); g.scale(k, k);
  for (const [n, r, tint, turn] of [[4, 50, 0.12, 0.78], [4, 40, 0, 0], [4, 24, -1, 0.78]] as const) for (let i = 0; i < n; i++) {
    g.save(); g.rotate((i / n) * TAU + turn + wave(t, i / 4) * 0.025); const w = r * 0.34, f = tint < 0 ? lit(c, 0.25) : dim(c, tint);
    body(g, [part(svg(`M2 0L${r * 0.18} ${-w * 0.75}L${r * 0.26} ${-w * 0.55}L${r * 0.38} ${-w}L${r * 0.46} ${-w * 0.72}L${r * 0.6} ${-w * 0.8}L${r * 0.67} ${-w * 0.48}L${r * 0.82} ${-w * 0.42}L${r} 0L${r * 0.82} ${w * 0.42}L${r * 0.67} ${w * 0.48}L${r * 0.6} ${w * 0.8}L${r * 0.46} ${w * 0.72}L${r * 0.38} ${w}L${r * 0.26} ${w * 0.55}L${r * 0.18} ${w * 0.75}Z`), f)], 3.6);
    line(g, `M4 0H${r * 0.86}M${r * 0.3} 0l${r * 0.12} ${-w * 0.6}M${r * 0.3} 0l${r * 0.12} ${w * 0.6}M${r * 0.55} 0l${r * 0.1} ${-w * 0.4}M${r * 0.55} 0l${r * 0.1} ${w * 0.4}`, lit(f, 0.4), 1.8); g.restore();
  }
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.4; line(g, `M${Math.cos(a) * 25} ${Math.sin(a) * 25}l${Math.cos(a) * 7} ${Math.sin(a) * 7}`, '#FBF8E6', 1.6); }
  dot(g, 0, 0, 6, INK); dot(g, 0, 0, 4, level >= 2 ? GOLD : '#C9E08A'); g.restore();
};
const flytrap: Draw = (g, t, { level, act }) => {
  // Open jaws to the right; they snap as it strikes.
  const open = act ? Math.abs(Math.cos(act * Math.PI)) * 0.5 : 0.5 + wave(t) * 0.05;
  for (const a of [2.5, 3.14, 3.8]) leaf(g, -12, 0, a, 38, 11, '#6BA544'); limb(g, [-30, 0, -8, 0], 9, '#7FB650', 2.6);
  for (const side of [1, -1]) {
    g.save(); g.translate(-10, 0); g.scale(1, side); g.rotate(-open);
    for (let i = 0; i < 6; i++) line(g, `M${16 + i * 8} -3L${19 + i * 8.6} 11`, level >= 2 ? GOLD : '#E9F2B8', 3);
    body(g, [part(svg('M0 0C4 -26 42 -32 60 -6C46 2 18 4 0 0Z'), '#8CC25A', [28, -10, 32])], 4.8); g.fillStyle = '#E4585E'; g.fill(svg('M8 -2C14 -16 38 -20 52 -6C40 -1 20 1 8 -2Z')); g.restore();
  }
  dot(g, -10, 0, 6.4, INK); dot(g, -10, 0, 4.4, '#7FB650'); both(g, () => { g.save(); g.translate(-10, 0); g.rotate(-open); dot(g, 22, -21, 4.2, INK); dot(g, 22, -21, 3, '#FBF8E6'); dot(g, 23, -20.6, 1.5, INK); g.restore(); });
};
const pitcher: Draw = (g, t, { level, act }) => {
  const lid = strike(act, 0.7, 0.12 + wave(t) * 0.05);
  leaf(g, 0, 32, 3.7, 40, 12, '#5D9A44'); leaf(g, 0, 32, -0.56, 40, 12, '#5D9A44');
  body(g, [part(svg('M-19 -16C-23 6 -20 30 0 38C20 30 23 6 19 -16Z'), '#93B24A', [0, 8, 30])]);
  line(g, 'M-12 -10C-14 8 -10 22 -4 31M12 -10C14 8 10 22 4 31M0 -8V30', '#A63E48', 3); body(g, [part(ell(0, -16, 21, 9), '#C6484E')], 4.8); g.fillStyle = '#4A1C28'; g.fill(ell(0, -15, 14.6, 5.2));
  g.save(); g.translate(-17, -20); g.rotate(-lid); body(g, [part(svg('M0 0C2 -20 30 -24 38 -4C26 4 10 4 0 0Z'), '#A9C45A', [18, -8, 20])], 4.4); line(g, 'M5 -3C14 -12 24 -13 32 -6', '#A63E48', 2.4); g.restore();
  for (const x of [-7, 7]) { dot(g, x, 5, 4, INK); dot(g, x, 5, 2.9, '#FBF8E6'); dot(g, x + 0.8, 5.4, 1.4, INK); } if (level >= 1) line(g, 'M-15 -8Q0 0 15 -8', level >= 2 ? GOLD : '#F4E6C4', 3.2);
};
const fairyring: Draw = (g, t, { level, act }) => {
  const k = 1 + strike(act, 0.12), n = 8;
  glow(g, 0, 0, 58, level >= 2 ? '#FFE07A' : '#D6B4F0', 0.55 + 0.2 * wave(t)); g.fillStyle = 'rgba(70,110,50,.55)'; g.fill(ell(0, 6, 34, 28));
  const order = Array.from({ length: n }, (_, i) => (i / n) * TAU + 0.2).sort((a, b) => Math.sin(a) - Math.sin(b));
  order.forEach((a, i) => shroom(g, Math.cos(a) * 38 * k, Math.sin(a) * 30 * k, 0.42 + (Math.sin(a) + 1) * 0.05, i % 3 === 0 ? '#C54B8C' : i % 3 === 1 ? '#9A5BC0' : '#E08A4A', '#FFF6E4'));
  for (let i = 0; i < 5; i++) { const p = (t + i / 5) % 1; g.globalAlpha = 1 - p; dot(g, Math.cos(i * 2.4) * 18, 8 + Math.sin(i * 2.4) * 10 - p * 24, 2.8, '#FFF3B0'); g.globalAlpha = 1; }
};
const blackthorn: Draw = (g, t, { level, act }) => {
  const s = strike(act, 13), c = '#3A2E2C', arms = [0, 0.95, -0.95, 2.1, -2.1, 3.14];
  for (const [i, a] of arms.entries()) {
    g.save(); g.rotate(a + wave(t, i / 6) * 0.03); const r = 42 + (i < 3 ? s : 0); limb(g, [0, 0, r * 0.5, i % 2 ? 6 : -6, r, 0], 7.4, c, 2.6);
    for (const x of [16, 27, 38]) { const d = (x / 11) % 2 < 1 ? 1 : -1; body(g, [part(svg(`M${x - 3} ${d * 3}L${x + 7} ${d * 19}L${x + 4} ${d * 2}Z`), level >= 2 ? GOLD : '#E9DCC0')], 2.8); }
    body(g, [part(svg(`M${r - 3} -4L${r + 15} 0L${r - 3} 4Z`), level >= 2 ? GOLD : '#E9DCC0')], 2.8); g.restore();
  }
  body(g, [part(ell(0, 0, 16, 15), '#54433E', [0, 0, 17])]); for (const [x, y] of [[-26, -22], [-24, 22], [20, -26], [22, 25], [-40, 4]] as const) { for (let i = 0; i < 5; i++) dot(g, x + Math.cos(i * 1.257) * 4.6, y + Math.sin(i * 1.257) * 4.6, 4, '#FFFDF6'); dot(g, x, y, 2.6, '#F0C24A'); }
  for (const y of [-5.4, 5.4]) eye(g, 6, y, 3.6, '#FFE9A0');
};
const titanarum: Draw = (g, t, { level, act }) => {
  const k = 1 + strike(act, 0.1, wave(t) * 0.012); g.save(); g.scale(k, k);
  body(g, [part(svg('M-46 -6C-40 -2 -34 -6 -28 -10C-20 -2 -10 -4 0 -10C10 -4 20 -2 28 -10C34 -6 40 -2 46 -6C44 20 22 38 0 40C-22 38 -44 20 -46 -6Z'), '#7E2F5C', [0, 14, 46])]);
  line(g, 'M-34 2C-28 18 -14 30 -4 35M34 2C28 18 14 30 4 35M-14 2C-10 16 -6 26 -2 34M14 2C10 16 6 26 2 34', '#B65A8C', 2.8); g.fillStyle = '#4A1836'; g.fill(svg('M-34 -5C-18 4 18 4 34 -5C22 10 -22 10 -34 -5Z'));
  body(g, [part(svg('M-11 4C-13 -20 -9 -44 0 -56C9 -44 13 -20 11 4C6 8 -6 8 -11 4Z'), level >= 2 ? '#F5C93C' : '#E3C45C', [0, -22, 32])]); line(g, 'M-4 -44C-6 -26 -6 -12 -5 0M4 -44C6 -26 6 -12 5 0', '#A9872E', 2.2);
  for (const x of [-15, 15]) eye(g, x, 18, 4.4); for (const [i, x] of [[0, -26], [1, 24]] as const) { const p = (t + i / 2) % 1; g.globalAlpha = 0.75 * (1 - p); line(g, `M${x} ${-14 - p * 26}q6 -5 0 -10q-6 -5 0 -10`, '#B77BA6', 3.2); g.globalAlpha = 1; } g.restore();
};
const yew: Draw = (g, t, { level, act }) => {
  const s = strike(act, 7);
  for (const [d, x, y] of [[1, 44, 40], [-1, 44, 40], [1, 22, 47], [-1, 22, 47]] as const) body(g, [part(svg(`M${d * 6} 22C${d * 20} 30 ${d * (x - 10)} ${y - 9} ${d * (x + s)} ${y}C${d * (x - 12)} ${y + 1} ${d * 14} ${y - 4} ${d * 2} 38Z`), '#6B4A34')], 4.4);
  body(g, [part(svg('M-19 36C-15 18 -21 4 -17 -12L17 -12C21 4 15 18 19 36C8 42 -8 42 -19 36Z'), '#7E573C', [0, 12, 30])]); line(g, 'M-10 -6C-12 8 -8 20 -12 32M10 -6C12 8 8 20 12 32M0 24C-2 28 -1 34 0 38', '#4E3422', 2.8);
  const c = '#2F6B40'; body(g, [[-30, -16, 19], [30, -16, 19], [-16, -34, 20], [17, -34, 20], [0, -20, 24], [0, -46, 14]].map(([x, y, r]) => part(ell(x! + wave(t, x! / 60) * 1.4, y!, r!, r! * 0.88), c, [x!, y!, r!])));
  for (const [x, y] of [[-34, -20], [-22, -40], [-8, -24], [10, -42], [26, -30], [36, -12], [2, -12], [18, -18], [-18, -12]] as const) { dot(g, x, y, 4, INK); dot(g, x, y, 2.8, level >= 2 ? GOLD : '#E0453A'); }
  for (const [x, y, r] of [[-26, -28, 5], [6, -34, 6], [24, -40, 4]] as const) dot(g, x, y, r, 'rgba(160,205,120,.4)');
  for (const x of [-8, 8]) { dot(g, x, 7, 4.6, INK); dot(g, x, 7, 3, act ? '#FFF0A0' : '#CFE88A'); } line(g, 'M-7 17Q0 21 7 17', '#3A2416', 3);
};

export const FOLK_DRAW: Record<FolkDefenderId, Draw> = {
  whitestag, shrew, rabbit, woodmouse, weasel, stoat, hare, dormouse, squirrel, harvestmouse, wolverine, boar, beaver, bear,
  bat, cat, glowworm, noctule, nightjar, wildcat, rat, firefly, moonflower, barnowl, lynx, wisp, wolf,
  wren, woodpecker, swallow, blackbird, skylark, jay, shrike, swift, starlings, nightingale, raven, falcon, eagle,
  puffball, ivy, sundew, flyagaric, inkcap, bindweed, nettle, flytrap, pitcher, fairyring, blackthorn, titanarum, yew,
};
/** Small ones are drawn larger than life, so they fill their place in the hedge. */
export const FOLK_SCALE: Partial<Record<FolkDefenderId, number>> = {
  shrew: 1.3, rabbit: 1.18, woodmouse: 1.3, harvestmouse: 1.38, weasel: 1.14, stoat: 1.12, hare: 1.16, dormouse: 1.18, squirrel: 1.14, wolverine: 1.08, boar: 1.06, cat: 1.2, wildcat: 1.12, rat: 1.08, glowworm: 1.2, lynx: 1.1,
  wren: 1.3, woodpecker: 1.14, blackbird: 1.14, jay: 1.12, shrike: 1.12, nightingale: 1.1, nightjar: 1.12, puffball: 1.12, inkcap: 1.15, pitcher: 1.15, nettle: 1.1, bindweed: 1.1, flytrap: 1.05,
};

/** Those that stand upright, or look the same all round. */
export const FOLK_STILL: readonly FolkDefenderId[] = ['moonflower', 'wisp', 'puffball', 'sundew', 'flyagaric', 'inkcap', 'nettle', 'pitcher', 'fairyring', 'blackthorn', 'titanarum', 'yew', 'bindweed'];

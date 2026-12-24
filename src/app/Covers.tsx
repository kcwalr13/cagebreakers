/**
 * The title's three game covers, painted in the same hand as Garden Siege: a plot of numbers in bloom,
 * a slug's trail through the dew, and a hedge holding off a beetle. Tapping one shows that game's menu.
 */
import { useLayoutEffect, useRef } from 'preact/hooks';
import { type Mode, mode } from './mode';
import { type Ctx, drawCreature, mix } from './siege/art';
import { type Look, lookNow } from './siege/scene';
import { theme } from './state';

const W = 120, H = 96, TAU = Math.PI * 2;

function lawn(g: Ctx, L: Look, cell: number, tint?: string) {
  for (let r = 0; r * cell < H; r++) for (let c = 0; c * cell < W; c++) {
    const base = (r + c) % 2 ? L.lawn[0]! : L.lawn[1]!;
    g.fillStyle = tint ? mix(base, tint, 0.34) : base; g.fillRect(c * cell, r * cell, cell, cell);
  }
}
function flower(g: Ctx, x: number, y: number, r: number, petal: string, heart: string, ink: string) {
  g.strokeStyle = ink; g.lineWidth = 1.5; g.fillStyle = petal;
  for (const pass of [0, 1]) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, r * 0.36, a, 0, TAU);
    if (pass) g.fill(); else g.stroke();
  }
  g.fillStyle = heart; g.beginPath(); g.arc(x, y, r * 0.34, 0, TAU); g.fill(); g.stroke();
}
function leaf(g: Ctx, x: number, y: number, a: number, len: number, fill: string, ink: string) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = fill; g.strokeStyle = ink; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -len * 0.42, len, 0); g.quadraticCurveTo(len * 0.5, len * 0.42, 0, 0); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(len * 0.14, 0); g.lineTo(len * 0.72, 0); g.lineWidth = 0.9; g.globalAlpha = 0.5; g.stroke(); g.restore();
}

/** A corner of a number garden: three plots, their targets, and one in bloom. */
function numbers(g: Ctx, L: Look) {
  lawn(g, L, 24);
  g.save(); g.translate(60, 49); g.rotate(-0.07); g.translate(-54, -42);
  const S = 36, tint = [L.night ? '#3C5A34' : '#DDEBC0', L.night ? '#5C4A33' : '#F6E3C1', L.night ? '#54405A' : '#F3D3DA'], plot = [[0, 0, 2], [0, 1, 2]], digit = [['3', '5', '1'], ['2', '4', '']];
  g.fillStyle = L.shade; g.beginPath(); g.roundRect(3, 6, 108, 74, 9); g.fill();
  g.save(); g.beginPath(); g.roundRect(0, 0, 108, 72, 8); g.clip();
  plot.forEach((row, r) => row.forEach((p, c) => { g.fillStyle = tint[p]!; g.fillRect(c * S, r * S, S, S); }));
  g.restore();
  g.strokeStyle = L.ink; g.globalAlpha = 0.25; g.lineWidth = 1; g.beginPath(); g.moveTo(36, 0); g.lineTo(36, 36); g.moveTo(0, 36); g.lineTo(36, 36); g.moveTo(72, 36); g.lineTo(108, 36); g.stroke(); g.globalAlpha = 1;
  g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); g.roundRect(0, 0, 108, 72, 8); g.moveTo(72, 0); g.lineTo(72, 72); g.moveTo(36, 72); g.lineTo(36, 36); g.lineTo(72, 36); g.stroke();
  g.fillStyle = L.text; g.textAlign = 'center'; g.font = '800 25px Fraunces, Georgia, serif';
  digit.forEach((row, r) => row.forEach((d, c) => g.fillText(d, c * S + 19, r * S + 30)));
  g.textAlign = 'left'; g.font = '800 9.5px "Alegreya Sans", sans-serif'; g.fillText('10+', 4, 11); g.fillText('4×', 40, 47); g.fillText('6−', 76, 11);
  leaf(g, 91, 58, -2.5, 16, L.hedge[2]!, L.ink); leaf(g, 91, 58, 0.5, 15, L.hedge[2]!, L.ink); flower(g, 90, 54, 13, L.petal[1]!, L.heart, L.ink);
  g.restore();
  leaf(g, 8, 92, -1.1, 20, L.hedge[1]!, L.ink); leaf(g, 8, 92, -0.35, 22, L.hedge[2]!, L.ink); flower(g, 14, 84, 7, L.petal[2]!, L.heart, L.ink);
}

/** Before sunrise: a silver trail across the lawn, drops of dew beside it, and who made it. */
function dew(g: Ctx, L: Look) {
  lawn(g, L, 24, L.night ? '#1E3A5C' : '#6FA9BE');
  const path = () => { g.beginPath(); g.moveTo(-6, 84); g.lineTo(20, 84); g.quadraticCurveTo(36, 84, 36, 68); g.lineTo(36, 52); g.quadraticCurveTo(36, 36, 52, 36); g.lineTo(68, 36); g.quadraticCurveTo(84, 36, 84, 28); };
  g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 17; path(); g.stroke(); g.strokeStyle = L.night ? '#A9C6CF' : '#EEF9F6'; g.lineWidth = 10; path(); g.stroke();
  g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.setLineDash([2, 9]); path(); g.stroke(); g.setLineDash([]);
  const drop = (x: number, y: number, r: number) => {
    g.fillStyle = L.shade; g.beginPath(); g.ellipse(x + 1.5, y + r * 0.75, r * 0.95, r * 0.5, 0, 0, TAU); g.fill();
    const b = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r); b.addColorStop(0, '#F2FCFF'); b.addColorStop(0.45, '#9FD8EA'); b.addColorStop(1, '#4E9CC0');
    g.fillStyle = b; g.strokeStyle = L.ink; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, y - r * 1.5); g.bezierCurveTo(x + r * 0.5, y - r * 0.8, x + r, y - r * 0.3, x + r, y + r * 0.1); g.arc(x, y + r * 0.1, r, 0, Math.PI); g.bezierCurveTo(x - r, y - r * 0.3, x - r * 0.5, y - r * 0.8, x, y - r * 1.5); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(x - r * 0.4, y - r * 0.05, r * 0.2, r * 0.34, 0.4, 0, TAU); g.fill();
  };
  drop(17, 38, 11); drop(70, 74, 14); drop(103, 66, 8); drop(54, 13, 6);
  leaf(g, 116, 98, -2.2, 24, L.hedge[1]!, L.ink); leaf(g, 104, 98, -1.5, 19, L.hedge[2]!, L.ink);
  g.save(); g.translate(88, 26); g.rotate(-0.5); g.scale(0.62, 0.62); drawCreature(g, 'slug', 0.2); g.restore();
}

/** The hedge, the frog and the bee, and a beetle that has only just seen them. */
function siege(g: Ctx, L: Look) {
  lawn(g, L, 24);
  g.lineCap = 'butt'; g.strokeStyle = L.trailEdge; g.lineWidth = 31; g.beginPath(); g.moveTo(-4, 24); g.lineTo(124, 24); g.stroke(); g.strokeStyle = L.trail; g.lineWidth = 26; g.stroke();
  g.fillStyle = L.pebble; for (const [x, y] of [[14, 17], [47, 32], [64, 15], [96, 33], [110, 18]]) { g.beginPath(); g.ellipse(x!, y!, 2.2, 1.5, 0, 0, TAU); g.fill(); }
  g.fillStyle = L.shade; g.beginPath(); g.roundRect(-8, 56, 140, 38, 16); g.fill();
  const lumps = (r: number, fill: string, ink?: string) => { g.fillStyle = fill; for (let i = 0; i < 13; i++) { g.beginPath(); g.arc(i * 10.4 - 2, 68 + (i % 2 ? -5 : 5), r + (i * 7) % 3, 0, TAU); g.fill(); if (ink) { g.strokeStyle = ink; g.lineWidth = 3.4; g.stroke(); } } };
  lumps(15, L.hedge[0]!, L.ink); lumps(15, L.hedge[1]!); lumps(10, mix(L.hedge[1]!, L.hedge[2]!, 0.5));
  for (let i = 0; i < 26; i++) leaf(g, (i * 37) % 122, 55 + (i * 17) % 27, i * 2.4, 6.5, i % 3 ? L.hedge[2]! : L.hedge[3]!, L.hedge[1]!);
  g.fillStyle = L.berry; g.strokeStyle = L.ink; g.lineWidth = 1; for (const [x, y] of [[60, 66], [65, 72], [112, 62], [8, 76]]) { g.beginPath(); g.arc(x!, y!, 2.8, 0, TAU); g.fill(); g.stroke(); }
  g.strokeStyle = L.ink; g.lineWidth = 6.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(34, 58); g.lineTo(60, 30); g.stroke(); g.strokeStyle = '#F07F92'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#F07F92'; g.beginPath(); g.arc(61, 29, 4, 0, TAU); g.fill();
  g.save(); g.translate(31, 65); g.rotate(-Math.PI / 2 + 0.72); g.scale(0.6, 0.6); drawCreature(g, 'frog', 0.1, 1, 0.5); g.restore();
  g.save(); g.translate(89, 66); g.rotate(-Math.PI / 2 - 0.3); g.scale(0.5, 0.5); drawCreature(g, 'bumblebee', 0.1, 1); g.restore();
  g.save(); g.translate(76, 24); g.rotate(Math.PI); g.scale(0.52, 0.52); drawCreature(g, 'beetle', 0.3); g.restore();
  g.save(); g.translate(107, 24); g.rotate(Math.PI); g.scale(0.4, 0.4); drawCreature(g, 'aphid', 0.6); g.restore();
}

const GAMES: { id: Mode; name: string; paint: (g: Ctx, L: Look) => void }[] = [
  { id: 'garden', name: 'Number Garden', paint: numbers }, { id: 'dewfall', name: 'Dewfall', paint: dew }, { id: 'siege', name: 'Garden Siege', paint: siege },
];

function Cover({ paint }: { paint: (g: Ctx, L: Look) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  void theme.value;
  useLayoutEffect(() => {
    let gone = false;
    const draw = () => {
      const c = ref.current, k = Math.min(3, window.devicePixelRatio || 1) * 1.1;
      if (!c || gone) return;
      const g = c.getContext('2d')!;
      c.width = W * k; c.height = H * k; g.scale(k, k); paint(g, lookNow());
    };
    draw();
    // The numbers wait for the game's own type.
    void document.fonts?.ready.then(draw);
    return () => { gone = true; };
  }, [theme.value]);
  return <canvas ref={ref} aria-hidden="true" />;
}

export function Covers() {
  return (
    <div class="covers" role="group" aria-label="Game">
      {GAMES.map((x) => (
        <button key={x.id} class={`cover${mode.value === x.id ? ' on' : ''}`} aria-pressed={mode.value === x.id} onClick={() => (mode.value = x.id)}><Cover paint={x.paint} /><span>{x.name}</span></button>
      ))}
    </div>
  );
}

import list from './signs.json';
interface Item { t?: string; s?: number; x?: number; y?: number; f?: string; a?: string; fit?: number | null; shape?: string }
/** Paints every sign, number plate and road sign into one 2048 px atlas at start-up, using fonts already on the computer. */
export function paintSigns(): OffscreenCanvas {
  const c = new OffscreenCanvas(2048, 2048), g = c.getContext('2d')!; g.fillStyle = '#555'; g.fillRect(0, 0, 2048, 2048); g.textBaseline = 'middle';
  for (const s of list as unknown as { rect: number[]; bg: string; items: (Item & { c?: string })[] }[]) {
    const [x, y, w, h] = s.rect; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = s.bg; g.fillRect(x, y, w, h); g.translate(x, y);
    for (const i of s.items) {
      if (i.shape) { shape(g, i.shape, w, h); continue; }
      g.font = i.f!.replace('{}', String(i.s)); g.textAlign = i.a as CanvasTextAlign; g.fillStyle = i.c!; const tw = g.measureText(i.t!).width, k = Math.min(1, w * .94 / tw), z = i.fit ? w * i.fit / tw : k, q = Math.min(z, h * .8 / i.s!);
      g.save(); g.translate(i.x! * w, i.y! * h); g.scale(q, q); g.fillText(i.t!, 0, 0); g.restore();
    }
    g.restore();
  }
  return c;
}
function shape(g: OffscreenCanvasRenderingContext2D, k: string, w: number, h: number) {
  const m = w / 2, disc = (r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(m, m, r * m, 0, 7); g.fill(); }, box = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.fillRect(x * w, y * h, a * w, b * h); };
  const arrow = (x: number, y0: number, y1: number, turn: number, s: number) => { g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = s; g.beginPath(); g.moveTo(x, y0); if (turn) { g.lineTo(x, y1 + s * 2); g.lineTo(x + turn * s * 2.6, y1); } else g.lineTo(x, y1); g.stroke(); const a = turn ? turn * 1.05 : 0, tx = x + turn * s * 3.2, ty = turn ? y1 - s * .4 : y1 - s * 1.2; g.save(); g.translate(tx, ty); g.rotate(a); g.beginPath(); g.moveTo(0, -s * .9); g.lineTo(s * 1.3, s * 1.2); g.lineTo(-s * 1.3, s * 1.2); g.fill(); g.restore(); };
  if (k === 'noentry') { disc(1, '#f3f3f0'); disc(.95, '#c1121f'); box(.17, .41, .66, .18, '#fff'); }
  else if (k === 'nostop') { disc(1, '#c1121f'); disc(.78, '#1f4fa8'); g.strokeStyle = '#c1121f'; g.lineWidth = w * .1; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(m - m * .6, m - s * m * .6); g.lineTo(m + m * .6, m + s * m * .6); } g.stroke(); }
  else if (k === 'priority') { box(0, 0, 1, 1, '#f3f3f0'); box(.12, .12, .76, .76, '#f2b90f'); }
  else if (k === 'lv') { box(0, 0, .1, 1, '#1b3f94'); g.fillStyle = '#fff'; g.font = '700 34px Arial'; g.textAlign = 'center'; g.fillText('LV', w * .05, h * .74); g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4); }
  else if (k === 'swoosh') { g.strokeStyle = '#f3e8d6'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * .22, h * .74); g.quadraticCurveTo(w * .52, h * .95, w * .78, h * .7); g.stroke(); g.lineCap = 'butt'; }
  else if (k === 'arches') { // golden arches, see tools/mcdonalds.mjs
    g.fillStyle = '#ffc20e'; for (const s of [-1, 1]) { const c = m + s * w * .17, y0 = h * .74, H = h * .5; g.beginPath(); g.moveTo(c - w * .2, y0); g.bezierCurveTo(c - w * .17, y0 - H * 1.33, c + w * .17, y0 - H * 1.33, c + w * .2, y0); g.lineTo(c + w * .14, y0); g.bezierCurveTo(c + w * .1, y0 - H * 1.2, c - w * .1, y0 - H * 1.2, c - w * .14, y0); g.fill(); } }
  else if (k === 'dial') { // Laima clock: figures at the quarters, strokes between them
    g.save(); g.translate(m, m); g.strokeStyle = g.fillStyle = '#1a1a1f'; g.lineWidth = m * .022; g.font = `400 ${m * .24}px 'Open Sans', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif`; g.textAlign = 'center';
    for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6, x = Math.sin(a), y = -Math.cos(a); if (i % 3) { g.beginPath(); g.moveTo(x * m * .74, y * m * .74); g.lineTo(x * m * .9, y * m * .9); g.stroke(); } else g.fillText(String(i), x * m * .78, y * m * .78 + m * .015); } g.restore(); }
  else if (k !== 'blank') { box(0, 0, 1, 1, '#1f4fa8'); if (k === 'lanes') { arrow(w * .17, h * .86, h * .3, -1, 15); arrow(w * .5, h * .86, h * .3, 0, 15); arrow(w * .8, h * .86, h * .3, 1, 15); g.setLineDash([16, 12]); g.lineWidth = 5; for (const x of [.34, .66]) { g.beginPath(); g.moveTo(w * x, h * .12); g.lineTo(w * x, h * .9); g.stroke(); } g.setLineDash([]); }
    if (k === 'oneway') arrow(m, h * .84, h * .32, 0, 30); if (k === 'crossing') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(m, h * .1); g.lineTo(w * .92, h * .86); g.lineTo(w * .08, h * .86); g.fill(); for (let i = 0; i < 4; i++) box(.24 + i * .14, .72, .08, .1, '#111'); g.strokeStyle = '#111'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(m, h * .42); g.lineTo(m - 6, h * .56); g.lineTo(m - 24, h * .7); g.moveTo(m - 6, h * .56); g.lineTo(m + 18, h * .7); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(m + 3, h * .35, 11, 0, 7); g.fill(); g.lineCap = 'butt'; }
    if (k === 'busstop') { box(.14, .2, .72, .6, '#fff'); box(.2, .3, .6, .22, '#1f4fa8'); box(.24, .78, .12, .07, '#fff'); box(.64, .78, .12, .07, '#fff'); } if (k === 'parking') { g.fillStyle = '#fff'; g.font = '700 200px Arial'; g.textAlign = 'center'; g.fillText('P', m, h * .56); } }
}

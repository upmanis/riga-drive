import list from './signs.json';
interface Item { t?: string; s?: number; x?: number; y?: number; f?: string; a?: string; fit?: number | null; shape?: string }
/** Paints every sign, number plate and road sign into one atlas, 2048 px wide and 4096 px tall (texture coordinates are pixels / 2048 both ways; scene.wgsl halves v), at start-up, using fonts already on the computer. */
export function paintSigns(): OffscreenCanvas {
  const c = new OffscreenCanvas(2048, 4096), g = c.getContext('2d')!; g.fillStyle = '#555'; g.fillRect(0, 0, 2048, 4096); g.textBaseline = 'middle';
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
  else if (k === 'arches') { // golden arches, see data/buildings/detailed/meierovica-18
    g.fillStyle = '#ffc20e'; for (const s of [-1, 1]) { const c = m + s * w * .17, y0 = h * .74, H = h * .5; g.beginPath(); g.moveTo(c - w * .2, y0); g.bezierCurveTo(c - w * .17, y0 - H * 1.33, c + w * .17, y0 - H * 1.33, c + w * .2, y0); g.lineTo(c + w * .14, y0); g.bezierCurveTo(c + w * .1, y0 - H * 1.2, c - w * .1, y0 - H * 1.2, c - w * .14, y0); g.fill(); } }
  else if (k === 'dial') { // Laima clock: figures at the quarters, strokes between them
    g.save(); g.translate(m, m); g.strokeStyle = g.fillStyle = '#1a1a1f'; g.lineWidth = m * .022; g.font = `400 ${m * .24}px 'Open Sans', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif`; g.textAlign = 'center';
    for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6, x = Math.sin(a), y = -Math.cos(a); if (i % 3) { g.beginPath(); g.moveTo(x * m * .74, y * m * .74); g.lineTo(x * m * .9, y * m * .9); g.stroke(); } else g.fillText(String(i), x * m * .78, y * m * .78 + m * .015); } g.restore(); }
  else if (k === 'teabar') box(0, .1, 1, .8, '#f4f3f1'); // Apsara tea house, see data/buildings/detailed/apsara
  else if (k === 'teadiamond') { // corners of the picture are cut off by the board
    const d = (q: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(m, h * (.5 - q)); g.lineTo(w * (.5 + q), h / 2); g.lineTo(m, h * (.5 + q)); g.lineTo(w * (.5 - q), h / 2); g.fill(); }; d(.52, '#efe9dc'); d(.44, '#c4202e');
    g.fillStyle = '#efe6d2'; g.beginPath(); g.roundRect(w * .28, h * .34, w * .44, h * .32, h * .05); g.fill(); for (const x of [.27, .73]) { g.beginPath(); g.ellipse(w * x, h * .5, w * .022, h * .2, 0, 0, 7); g.fill(); } }
  else if (k === 'timetable') { // the top 40 % is covered by the stop's name plate
    box(0, .4, 1, .05, '#1f4fa8'); for (let r = 0; r < 14; r++) { const y = .475 + r * .036; if (r % 2) box(.04, y - .006, .92, .034, '#e0e5ea'); box(.06, y, .07, .02, '#1f4fa8'); for (let c = 0; c < 3 + (r * 5 + 2) % 4; c++) box(.19 + c * .125, y + .003, .085, .014, '#6a7077'); } }
  else if (k !== 'blank') { box(0, 0, 1, 1, '#1f4fa8'); if (k === 'lanes') { arrow(w * .17, h * .86, h * .3, -1, 15); arrow(w * .5, h * .86, h * .3, 0, 15); arrow(w * .8, h * .86, h * .3, 1, 15); g.setLineDash([16, 12]); g.lineWidth = 5; for (const x of [.34, .66]) { g.beginPath(); g.moveTo(w * x, h * .12); g.lineTo(w * x, h * .9); g.stroke(); } g.setLineDash([]); }
    if (k === 'oneway') arrow(m, h * .84, h * .32, 0, 30); if (k === 'crossing') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(m, h * .1); g.lineTo(w * .92, h * .86); g.lineTo(w * .08, h * .86); g.fill(); for (let i = 0; i < 4; i++) box(.24 + i * .14, .72, .08, .1, '#111'); g.strokeStyle = '#111'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(m, h * .42); g.lineTo(m - 6, h * .56); g.lineTo(m - 24, h * .7); g.moveTo(m - 6, h * .56); g.lineTo(m + 18, h * .7); g.stroke(); g.fillStyle = '#111'; g.beginPath(); g.arc(m + 3, h * .35, 11, 0, 7); g.fill(); g.lineCap = 'butt'; }
    if (k === 'busstop') { // pale edge, white square, black bus seen from the side
      g.strokeStyle = '#dfe5ec'; g.lineWidth = w * .02; g.strokeRect(w * .025, h * .025, w * .95, h * .95); box(.16, .16, .68, .68, '#fff'); g.fillStyle = '#111'; g.beginPath(); g.roundRect(w * .21, h * .33, w * .58, h * .3, w * .035); g.fill();
      for (let i = 0; i < 4; i++) box(.245 + i * .115, .375, .095, .11, '#fff'); box(.71, .375, .055, .2, '#fff'); for (const x of [.34, .64]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(w * x, h * .63, w * .068, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(w * x, h * .63, w * .05, 0, 7); g.fill(); } }
    if (k === 'parking') { g.fillStyle = '#fff'; g.font = '700 200px Arial'; g.textAlign = 'center'; g.fillText('P', m, h * .56); } }
}

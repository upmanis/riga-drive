import list from './signs.json'; import { edges, rgb } from './citysigns';
interface Item { t?: string; s?: number; x?: number; y?: number; f?: string; a?: string; fit?: number | null; shape?: string }
type G = OffscreenCanvasRenderingContext2D;
interface Sign { rect: number[]; bg: string; inks?: string[]; items: (Item & { c?: string })[] }
const LIST = list as unknown as Sign[], PAD = 3; // PAD: empty edge around a sign in layers, so that no neighbour shines through from afar
/** height of the atlas */ export const TALL = 5120;
/** Paints every sign, number plate and road sign into one atlas, 2048 px wide and 5120 px tall (texture coordinates are pixels / 2048 both ways; scene.wgsl multiplies v by .4), at start-up, using fonts already on the computer. */
export function paintSigns(): OffscreenCanvas {
  const c = new OffscreenCanvas(2048, TALL), g = c.getContext('2d')!; g.fillStyle = '#555'; g.fillRect(0, 0, 2048, TALL); g.textBaseline = 'middle';
  for (const s of LIST) if (s.inks) { const [x, y, w, h] = s.rect; g.putImageData(inLayers(s, w, h), x - PAD, y - PAD); } // first, because their empty edge may lie on a neighbour
  for (const s of LIST) if (!s.inks) {
    const [x, y, w, h] = s.rect; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = s.bg; g.fillRect(x, y, w, h); g.translate(x, y);
    for (const i of s.items) {
      if (i.shape) { shape(g, i.shape, w, h); continue; }
      g.fillStyle = i.c!; text(g, i, w, h);
    }
    g.restore();
  }
  return c;
}
function text(g: G, i: Item, w: number, h: number) {
  g.font = i.f!.replace('{}', String(i.s)); g.textAlign = i.a as CanvasTextAlign; const tw = g.measureText(i.t!).width, k = Math.min(1, w * .94 / tw), z = i.fit ? w * i.fit / tw : k, q = Math.min(z, h * .8 / i.s!);
  g.save(); g.translate(i.x! * w, i.y! * h); g.scale(q, q); g.fillText(i.t!, 0, 0); g.restore();
}
/** Road signs, bus stops, the number plates of cars and the signs of shops (those with inks in signs.json) are kept as up to three layers over the ground colour bg, one each in red, green and blue: not the colour, but the distance to the layer's nearest edge, see edges() in citysigns.ts.
 *  layered() in scene.wgsl puts them together, with edges one pixel wide however close one stands. */
function inLayers(s: Sign, w: number, h: number): ImageData {
  const W = w + 2 * PAD, H = h + 2 * PAD, g = new OffscreenCanvas(W, H).getContext('2d', { alpha: false, willReadFrequently: true })!, out = new ImageData(W, H); g.textBaseline = 'middle'; for (let i = 3; i < out.data.length; i += 4) out.data[i] = 255;
  s.inks!.forEach((c, k) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.save(); g.translate(PAD, PAD); for (const i of s.items) { g.fillStyle = g.strokeStyle = '#fff'; if (i.shape) layer(g, i.shape, k, w, h); else if (i.c === c) text(g, i, w, h); } g.restore(); const e = edges(g.getImageData(0, 0, W, H).data, W, H); for (let i = 0; i < W * H; i++) out.data[i * 4 + k] = e[i]; });
  return out;
}
/** The colours of the signs in layers, by their place in signs.json: ground, then the three layers. Goes in front of scene.wgsl. */
export function layerInks(): string {
  const by = new Map<string, number[]>(); LIST.forEach((s, k) => { if (s.inks) { const c = [s.bg, ...s.inks, ...s.inks.slice(-1), ...s.inks.slice(-1)].slice(0, 4).map(rgb).join(', '); by.set(c, [...by.get(c) ?? [], k]); } }); const all = [...by];
  return `fn layerInks(k: u32) -> mat4x3f { switch k { ${all.slice(1).map(([c, k]) => `case ${k.map(q => q + 'u').join(', ')}: { return mat4x3f(${c}); }`).join(' ')} default: { return mat4x3f(${all[0][0]}); } } }\n`;
}
/** Layer k of a drawing, white on black. */
function layer(g: G, id: string, k: number, w: number, h: number) {
  const m = w / 2, disc = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, box = (x: number, y: number, a: number, b: number) => g.fillRect(x * w, y * h, a * w, b * h), line = (width: number, ...p: number[][]) => { g.lineWidth = width; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }, black = () => { g.fillStyle = '#000'; }, white = () => { g.fillStyle = '#fff'; };
  if (id === 'noentry') { if (k) box(.17, .41, .66, .18); else disc(m, m, .95 * m); }
  else if (id === 'nostop') { if (k) for (const s of [-1, 1]) line(w * .1, [m - m * .6, m - s * m * .6], [m + m * .6, m + s * m * .6]); else disc(m, m, .78 * m); }
  else if (id === 'lv') { // number plate of a car: blue band, black rim, white LV. Band and rim run on past the plate, so that no ground shows outside the rim
    if (!k) g.fillRect(-PAD, -PAD, w * .1 + PAD, h + 2 * PAD); else if (k === 1) { const e = PAD + 4.5; for (const y of [-PAD, h + PAD - e]) g.fillRect(-PAD, y, w + 2 * PAD, e); for (const x of [-PAD, w + PAD - e]) g.fillRect(x, -PAD, e, h + 2 * PAD); }
    else { g.font = `700 ${h * .26}px Arial`; g.textAlign = 'center'; g.fillText('LV', w * .055, h * .74); } }
  else if (id === 'priority') box(.12, .12, .76, .76);
  else if (id === 'oneway') { const s = 30, y = h * .32; line(s, [m, h * .84], [m, y]); g.beginPath(); g.moveTo(m, y - s * 2.1); g.lineTo(m + s * 1.3, y); g.lineTo(m - s * 1.3, y); g.fill(); }
  else if (id === 'crossing') { // a man on the stripes, in a white triangle
    if (!k) { g.beginPath(); g.moveTo(m, h * .1); g.lineTo(w * .92, h * .86); g.lineTo(w * .08, h * .86); g.fill(); } else { for (let i = 0; i < 4; i++) box(.24 + i * .14, .72, .08, .1); g.lineCap = 'round'; line(12, [m, h * .42], [m - 6, h * .56], [m - 24, h * .7]); line(12, [m - 6, h * .56], [m + 18, h * .7]); disc(m + 3, h * .35, 11); } }
  else if (id === 'busstop') { // pale edge, white square, black bus seen from the side
    if (k === 2) { g.lineWidth = w * .02; g.strokeRect(w * .025, h * .025, w * .95, h * .95); } else if (!k) box(.16, .16, .68, .68);
    else { g.beginPath(); g.roundRect(w * .21, h * .33, w * .58, h * .3, w * .035); g.fill(); black(); for (let i = 0; i < 4; i++) box(.245 + i * .115, .375, .095, .11); box(.71, .375, .055, .2); for (const x of [.34, .64]) { black(); disc(w * x, h * .63, w * .068); white(); disc(w * x, h * .63, w * .05); } } }
  else if (id === 'timetable') { // the top 40 % is covered by the stop's name plate
    if (k === 1) box(0, .4, 1, .05); for (let r = 0; r < 14; r++) { const y = .475 + r * .036; if (!k && r % 2) box(.04, y - .006, .92, .034); if (k === 1) box(.06, y, .07, .02); if (k === 2) for (let c = 0; c < 3 + (r * 5 + 2) % 4; c++) box(.19 + c * .125, y + .003, .085, .014); } }
  else if (id === 'lanes') { const arrow = (x: number, y0: number, y1: number, turn: number, s: number) => { g.lineWidth = s; g.beginPath(); g.moveTo(x, y0); if (turn) { g.lineTo(x, y1 + s * 2); g.lineTo(x + turn * s * 2.6, y1); } else g.lineTo(x, y1); g.stroke(); const a = turn ? turn * 1.05 : 0, tx = x + turn * s * 3.2, ty = turn ? y1 - s * .4 : y1 - s * 1.2; g.save(); g.translate(tx, ty); g.rotate(a); g.beginPath(); g.moveTo(0, -s * .9); g.lineTo(s * 1.3, s * 1.2); g.lineTo(-s * 1.3, s * 1.2); g.fill(); g.restore(); }; arrow(w * .17, h * .86, h * .3, -1, 15); arrow(w * .5, h * .86, h * .3, 0, 15); arrow(w * .8, h * .86, h * .3, 1, 15); g.setLineDash([16, 12]); for (const x of [.34, .66]) line(5, [w * x, h * .12], [w * x, h * .9]); }
  else if (id === 'swoosh') { if (k) { g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * .22, h * .74); g.quadraticCurveTo(w * .52, h * .95, w * .78, h * .7); g.stroke(); } }
  else if (id === 'arches') // golden arches, see data/buildings/detailed/meierovica-18
    for (const s of [-1, 1]) { const c = m + s * w * .17, y0 = h * .74, H = h * .5; g.beginPath(); g.moveTo(c - w * .2, y0); g.bezierCurveTo(c - w * .17, y0 - H * 1.33, c + w * .17, y0 - H * 1.33, c + w * .2, y0); g.lineTo(c + w * .14, y0); g.bezierCurveTo(c + w * .1, y0 - H * 1.2, c - w * .1, y0 - H * 1.2, c - w * .14, y0); g.fill(); }
  else if (id === 'dial') { // Laima clock: figures at the quarters, strokes between them
    g.translate(m, m); g.font = `400 ${m * .24}px 'Open Sans', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif`; g.textAlign = 'center';
    for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6, x = Math.sin(a), y = -Math.cos(a); if (i % 3) line(m * .022, [x * m * .74, y * m * .74], [x * m * .9, y * m * .9]); else g.fillText(String(i), x * m * .78, y * m * .78 + m * .015); } }
  else if (id.startsWith('ad_')) { g.save(); advert(g, id.slice(3), k, w, h, disc, line, black, white); g.restore(); }
  else if (id === 'teabar') { if (!k) box(0, .1, 1, .8); } // Apsara tea house, see data/buildings/detailed/apsara
  else if (id === 'teadiamond' && !k) { // corners of the picture are cut off by the board
    const d = (q: number) => { g.beginPath(); g.moveTo(m, h * (.5 - q)); g.lineTo(w * (.5 + q), h / 2); g.lineTo(m, h * (.5 + q)); g.lineTo(w * (.5 - q), h / 2); g.fill(); }; d(.52); black(); d(.44); white();
    g.beginPath(); g.roundRect(w * .28, h * .34, w * .44, h * .32, h * .05); g.fill(); for (const x of [.27, .73]) { g.beginPath(); g.ellipse(w * x, h * .5, w * .022, h * .2, 0, 0, 7); g.fill(); } }
}
/** The picture at the right of an advertisement on a tram, in its two inks. */
function advert(g: G, id: string, k: number, w: number, h: number, disc: (x: number, y: number, r: number) => void, line: (width: number, ...p: number[][]) => void, black: () => void, white: () => void) {
  const X = w * .845, Y = h * .5, oval = (x: number, y: number, a: number, b: number, turn = 0) => { g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); g.fill(); }, path = (d: string) => g.fill(new Path2D(d)); g.lineCap = 'round'; g.translate(X, Y);
  if (id === 'bread') { if (k) { oval(0, 8, 78, 50); black(); g.strokeStyle = '#000'; for (const x of [-38, -6, 26]) line(9, [x, 22], [x + 22, -24]); } else { g.strokeStyle = '#fff'; line(5, [-70, 82], [70, 82]); for (const x of [-30, 0, 30]) { g.lineWidth = 6; g.beginPath(); g.moveTo(x, -58); g.quadraticCurveTo(x + 14, -72, x, -84); g.quadraticCurveTo(x - 12, -94, x, -104); g.stroke(); } } }
  else if (id === 'sea') { if (k) { disc(14, -22, 40); for (let i = 0; i < 9; i++) { const a = Math.PI + i * Math.PI / 8; line(7, [14 + Math.cos(a) * 53, -22 + Math.sin(a) * 53], [14 + Math.cos(a) * 70, -22 + Math.sin(a) * 70]); } } else for (const y of [38, 60, 82]) { g.lineWidth = 9; g.beginPath(); g.moveTo(-88, y); for (let x = -88; x < 88; x += 44) g.quadraticCurveTo(x + 11, y - 15, x + 22, y), g.quadraticCurveTo(x + 33, y + 15, x + 44, y); g.stroke(); } }
  else if (id === 'coffee') { if (k) for (const x of [-26, 2, 30]) { g.lineWidth = 8; g.beginPath(); g.moveTo(x - 4, -36); g.bezierCurveTo(x + 18, -54, x - 22, -68, x, -88); g.stroke(); } else { path('M-58 -18H52V20Q52 68 6 68H-12Q-58 68 -58 20Z'); g.lineWidth = 12; g.beginPath(); g.arc(56, 14, 23, -1.5, 1.6); g.stroke(); line(8, [-70, 84], [66, 84]); } }
  else if (id === 'book') { if (!k) path('M-6 62Q-44 34 -88 46V-54Q-44 -66 -6 -38ZM6 62Q44 34 88 46V-54Q44 -66 6 -38Z'); else for (const s of [-1, 1]) for (const y of [-26, -4, 18]) line(6, [s * 24, y + 2], [s * 70, y - 8]); }
  else if (id === 'song') { if (!k) { oval(-42, 52, 26, 19, -.35); oval(44, 36, 26, 19, -.35); line(10, [-20, 46], [-20, -56]); line(10, [66, 30], [66, -72]); path('M-25 -62L71 -80V-48L-25 -30Z'); } else for (const [x, y, r] of [[-70, -40, 9], [20, 78, 8], [-2, 4, 7], [84, 76, 10]]) disc(x, y, r); }
  else if (id === 'leaf') { if (k) path('M-62 66C-92 -40 -10 -86 80 -80C86 8 44 84 -40 62Z'); else line(8, [-84, 90], [-40, 40], [44, -46]); }
  else if (id === 'honey') { g.scale(.88, .88); const hex = (x: number, y: number, r: number) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.sin(i * Math.PI / 3) * r, y + Math.cos(i * Math.PI / 3) * r); g.closePath(); }; for (const [x, y, full] of [[-36, -50, 0], [36, -50, 1], [0, 12, 0], [72, 12, 0], [-72, 12, 1], [36, 74, 0], [-36, 74, 0]]) if (!k) { hex(x, y, 34); g.lineWidth = 8; g.lineJoin = 'round'; g.stroke(); } else if (full) { hex(x, y, 24); g.fill(); } }
  else if (id === 'cheese') { if (k) { oval(0, 6, 86, 58); black(); path('M0 6L96 -34V40Z'); white(); } else for (const [x, y, a] of [[-50, -8, .5], [-18, -30, 1.2], [-24, 28, -.4], [12, 38, .8], [-58, 24, 1.6], [22, -26, 0]]) oval(x, y, 11, 4.5, a); }
}
function shape(g: G, k: string, w: number, h: number) {
  const m = w / 2, box = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.fillRect(x * w, y * h, a * w, b * h); };
  if (k !== 'blank') { box(0, 0, 1, 1, '#1f4fa8');
    if (k === 'parking') { g.fillStyle = '#fff'; g.font = '700 200px Arial'; g.textAlign = 'center'; g.fillText('P', m, h * .56); } }
}

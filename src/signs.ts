import list from './signs.json'; import { edges, rgb } from './citysigns'; import { tramArt } from './tram-ads'; import { policeFilm } from './police-film';
interface Item { t?: string; s?: number; x?: number; y?: number; f?: string; a?: string; fit?: number | null; shape?: string; /** on a display of lamps: 0 the number of the line, 1 where it goes */ led?: number }
type G = OffscreenCanvasRenderingContext2D;
interface Sign { id: string; rect: number[]; /** lies on its side in the atlas, its top to the right */ turn?: boolean; bg: string; inks?: string[]; items: (Item & { c?: string })[] }
const LIST = list as unknown as Sign[], PAD = 3; // PAD: empty edge around a sign in layers, so that no neighbour shines through from afar
/** the advertisements on trams: large, and not needed at the start. sign-worker.ts paints them; until then a tram has only the colour of its film */ const late = (s: Sign) => /^tram_(ad|st)_/.test(s.id);
/** height of the atlas */ export const TALL = 8192;
/** Paints every sign, number plate and road sign into one atlas, 2048 px wide and 8192 px tall (texture coordinates are pixels / 2048 both ways; scene.wgsl multiplies v by .25), at start-up, using fonts already on the computer. */
export function paintSigns(): OffscreenCanvas {
  const c = new OffscreenCanvas(2048, TALL), g = c.getContext('2d')!; g.fillStyle = '#555'; g.fillRect(0, 0, 2048, TALL); g.textBaseline = 'middle';
  for (const s of LIST) if (s.inks && !late(s)) { const [x, y, w, h] = s.rect; g.putImageData(inLayers(s, w, h), x - PAD, y - PAD); } // first, because their empty edge may lie on a neighbour
  for (const s of LIST) if (!s.inks) {
    const [x, y, w, h] = s.rect; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = s.bg; g.fillRect(x, y, w, h); g.translate(x, y);
    for (const i of s.items) {
      if (i.led !== undefined) { lamps(g, i, w, h); continue; }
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
/** The display of a tram: each pixel is one of its lamps, on or off, see leds() in scene.wgsl. */
function lamps(g: G, i: Item, w: number, h: number) {
  const t = i.t!.toUpperCase(), left = i.led ? 27 : 2, room = i.led ? w - left - 2 : 22; g.save(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `700 ${i.led ? 16 : 18}px Arial, sans-serif`; const tw = g.measureText(t).width, k = Math.min(1, room / tw);
  g.translate(Math.round(left + (i.led ? (room - tw * k) / 2 : 0)), h - 5); g.scale(k, 1); g.fillText(t, 0, 0); g.restore();
}
/** Road signs, bus stops, the number plates of cars and the signs of shops (those with inks in signs.json) are kept as up to three layers over the ground colour bg, one each in red, green and blue: not the colour, but the distance to the layer's nearest edge, see edges() in citysigns.ts.
 *  layered() in scene.wgsl puts them together, with edges one pixel wide however close one stands. */
function inLayers(s: Sign, w: number, h: number): ImageData {
  const W = w + 2 * PAD, H = h + 2 * PAD, g = new OffscreenCanvas(W, H).getContext('2d', { alpha: false, willReadFrequently: true })!, out = new ImageData(W, H); g.textBaseline = 'middle'; for (let i = 3; i < out.data.length; i += 4) out.data[i] = 255;
  s.inks!.forEach((c, k) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.save(); g.translate(PAD, PAD); if (s.turn) { g.translate(w, 0); g.rotate(Math.PI / 2); } for (const i of s.items) { g.fillStyle = g.strokeStyle = '#fff'; if (i.shape) layer(g, i.shape, k, ...s.turn ? [h, w] as const : [w, h] as const); else if (i.c === c) text(g, i, ...s.turn ? [h, w] as const : [w, h] as const); } g.restore(); const e = edges(g.getImageData(0, 0, W, H).data, W, H); for (let i = 0; i < W * H; i++) out.data[i * 4 + k] = e[i]; });
  return out;
}
/** Paints those that can come later, one by one: where in the atlas, and the picture. */
export function* lateSigns(): Generator<[number, number, ImageData]> { for (const s of LIST) if (late(s)) { const [x, y, w, h] = s.rect; yield [x - PAD, y - PAD, inLayers(s, w, h)]; } }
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
  else if (id === 'limit') { if (k < 2) disc(m, m, (k ? .74 : .97) * m); }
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
  else if (id.startsWith('tram_')) tramArt(g, id.slice(5), k, w, h);
  else if (id.startsWith('police_')) policeFilm(g, id.slice(7), k, w, h);
  else if (id === 'platerim') { // black line just inside the edge of a plate under a road sign
    g.lineWidth = h * .035;
    g.beginPath();
    g.roundRect(h * .045, h * .045, w - h * .09, h - h * .09, h * .09);
    g.stroke();
  } else if (id === 'bicycle') { // in the lower half of its plate
    const X = (x: number) => m + x * h, Y = (y: number) => h * .7 + y * h, wheel = (x: number) => { g.lineWidth = h * .022; g.beginPath(); g.arc(X(x), Y(.06), h * .12, 0, 7); g.stroke(); };
    wheel(-.21);
    wheel(.21);
    const path = (...p: number[][]) => line(h * .024, ...p.map(([x, y]) => [X(x), Y(y)]));
    path([-.21, .06], [-.1, -.1], [.13, -.1], [-.02, .07], [-.21, .06]);
    path([-.02, .07], [-.12, -.17]);
    path([-.18, -.17], [-.07, -.17]);
    path([.21, .06], [.12, -.18], [.06, -.2]);
  }
  else if (id === 'teabar') { if (!k) box(0, .1, 1, .8); } // Apsara tea house, see data/buildings/detailed/apsara
  else if (id === 'teadiamond' && !k) { // corners of the picture are cut off by the board
    const d = (q: number) => { g.beginPath(); g.moveTo(m, h * (.5 - q)); g.lineTo(w * (.5 + q), h / 2); g.lineTo(m, h * (.5 + q)); g.lineTo(w * (.5 - q), h / 2); g.fill(); }; d(.52); black(); d(.44); white();
    g.beginPath(); g.roundRect(w * .28, h * .34, w * .44, h * .32, h * .05); g.fill(); for (const x of [.27, .73]) { g.beginPath(); g.ellipse(w * x, h * .5, w * .022, h * .2, 0, 0, 7); g.fill(); } }
}
function shape(g: G, k: string, w: number, h: number) {
  const m = w / 2, box = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.fillRect(x * w, y * h, a * w, b * h); };
  if (k !== 'blank') { box(0, 0, 1, 1, '#1f4fa8');
    if (k === 'parking') { g.fillStyle = '#fff'; g.font = '700 200px Arial'; g.textAlign = 'center'; g.fillText('P', m, h * .56); } }
}

import SCHEMES from './schemes.json';
/** one design: kind, place in the picture of its tile, text or number of the poster, size of the letters, colours, typeface */
export interface Design { k: string; r: [number, number, number, number]; t?: string; i?: number; px?: number; c?: number; f?: number }
/** what all signs of the city share; h: height of the picture they are kept in, see renderer.ts */
export interface Look { w: number; h: number; schemes: [string, string][]; posters: [string, string][] }
type G = OffscreenCanvasRenderingContext2D;
const SANS = "'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', sans-serif", SERIF = 'Georgia, serif';
/** One line of text, never wider than max. */
function put(g: G, t: string, x: number, y: number, size: number, max: number, o: { squeeze?: number; font?: string; weight?: number; align?: CanvasTextAlign } = {}) {
  const q = o.squeeze ?? 1; g.font = `${o.weight ?? 700} ${size}px ${o.font ?? SANS}`; g.textAlign = o.align ?? 'center'; const w = g.measureText(t).width * q, k = Math.min(1, max / w);
  g.save(); g.translate(x, y); g.scale(q * k, k < .8 ? k / .8 : 1); g.fillText(t, 0, 0); g.restore();
}
/** Texels on either side of an edge over which the green part of a sign runs from 0 to 1; scene.wgsl counts with the same number. */
const REACH = 4, FAR = 1e10;
/** Plates and business signs have two colours, which the shader knows (inks below). They are painted white on black, and this turns the picture into two: red stays the painted white, for signs far away, and green
 *  becomes the distance to the nearest edge of the lettering (.5 on the edge), from which scene.wgsl draws edges that stay sharp however close one stands. */
function outline(g: G, x: number, y: number, w: number, h: number) {
  const pic = g.getImageData(x, y, w, h), p = pic.data, e = edges(p, w, h);
  for (let i = 0; i < w * h; i++) { p[i * 4 + 1] = e[i]; p[i * 4 + 2] = 0; }
  g.putImageData(pic, x, y);
}
/** Posters have up to three colours on their ground. Red, green and blue become the distance to the edge of what is seen of each, see posters() in scene.wgsl. */
function parts(g: G, x: number, y: number, w: number, h: number, paint: (k: number) => void) {
  const all = new ImageData(w, h); for (let i = 3; i < all.data.length; i += 4) all.data[i] = 255;
  for (const k of [1, 2, 3]) { paint(k); const e = edges(g.getImageData(x, y, w, h).data, w, h); for (let i = 0; i < w * h; i++) all.data[i * 4 + k - 1] = e[i]; }
  g.putImageData(all, x, y);
}
/** the places within reach of an edge: x, y and the squared distance, one after another */
const NEAR = new Int32Array(Array.from({ length: (2 * REACH + 3) ** 2 }, (_, k) => [k % (2 * REACH + 3) - REACH - 1, Math.floor(k / (2 * REACH + 3)) - REACH - 1]).filter(([x, y]) => x * x + y * y <= (REACH + 1) ** 2).flatMap(([x, y]) => [x, y, x * x + y * y]));
/** Distance to the nearest edge of what is painted white on black in p (rgba): 0 and 255 are REACH texels outside and inside. Only the points at an edge count, and only as far as they reach, because most of a sign is empty. */
export function edges(p: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const n = w * h, out = new Float32Array(n).fill(FAR), inn = new Float32Array(n).fill(FAR), e = new Uint8ClampedArray(n), a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = p[i * 4]; // squared distances to the white and to the black
  const from = (d: Float32Array, x: number, y: number, f: number) => { for (let k = 0; k < NEAR.length; k += 3) { const X = x + NEAR[k], Y = y + NEAR[k + 1]; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const at = Y * w + X, v = f + NEAR[k + 2]; if (v < d[at]) d[at] = v; } };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const c = a[i]; if (c > 0 && c < 255) { const d = .5 - c / 255; from(out, x, y, Math.max(0, d) ** 2); from(inn, x, y, Math.max(0, -d) ** 2); continue; } // half covered points tell where in them the edge runs
    if (x && a[i - 1] !== c || x < w - 1 && a[i + 1] !== c || y && a[i - w] !== c || y < h - 1 && a[i + w] !== c) from(c ? out : inn, x, y, 0);
  }
  for (let i = 0; i < n; i++) { const c = a[i], o = c === 255 ? 0 : out[i], q = c ? inn[i] : 0; e[i] = c === 255 && q === FAR ? 255 : !c && o === FAR ? 0 : 255 * (.5 + (Math.sqrt(q) - Math.sqrt(o)) / (2 * REACH)); } // most points are far from any edge
  return e;
}
/** Paints the plates, business names and posters of one tile, using fonts already on the computer. Runs in the tile loader, away from the main thread. */
export function paintCitySigns(S: Look, W: number, H: number, list: Design[]): OffscreenCanvas {
  const c = new OffscreenCanvas(W, H), g = c.getContext('2d', { alpha: false, willReadFrequently: true })!; g.textBaseline = 'alphabetic';
  for (const t of list) { const [x, y, w, h] = t.r; g.fillStyle = '#000'; g.fillRect(x - 4, y - 4, w + 8, h + 8); g.save(); g.beginPath(); g.rect(x, y - (t.k === 'n' ? 4 : 0), w, h + (t.k === 'n' || t.k === 't' ? 4 : 0)); g.clip(); g.translate(x, y); /* the frame runs on where the two parts of a number plate meet */ g.fillStyle = g.strokeStyle = '#fff';
    if (t.k === 's') { const p = h / 160; frame(g, p, w, h); put(g, t.t!, w / 2, 114 * p, 70 / .716 * p, w - 72 * p, { squeeze: .8 }); } // annex 2: 160 mm high, letters 70 mm
    else if (t.k === 't') { const p = w / 280; frame(g, p, w, h * 2); put(g, t.t!, w / 2, 90 * p, 40 / .716 * p, w - 52 * p, { squeeze: .8 }); } // annex 9: upper part of a number plate, street name up to 40 mm
    else if (t.k === 'n') { const p = w / 280; g.save(); g.translate(0, -h); frame(g, p, w, h * 2); g.restore(); number(g, t.t!, w, 130 * p, 130 / .716 * p, w - 56 * p); }
    else if (t.k === 'f') { const l = t.t!.split('\n'), font = t.f ? SERIF : SANS; l.forEach((q, i) => put(g, q, w / 2, h * (i + .5) / l.length + t.px! * .33 + (l.length > 1 ? 0 : 1), t.px!, w - 8, { font })); }
    else { parts(g, x - 4, y - 4, w + 8, h + 8, k => poster(g, t.i!, S.posters[t.i!], w, h, k)); g.restore(); continue; } g.restore(); outline(g, x - 4, y - 4, w + 8, h + 8); }
  return c;
}
/** #rrggbb for the shader */
export const rgb = (h: string) => `vec3f(${[1, 3, 5].map(k => (parseInt(h.slice(k, k + 2), 16) / 255).toFixed(4)).join(', ')})`;
/** The colours of plates and business signs, lettering and ground, as a function for scene.wgsl. */
export function inks(): string {
  const pair = ([bg, ink]: [string, string]) => `return mat2x3f(${rgb(bg)}, ${rgb(ink)});`;
  return `fn inks(k: u32) -> mat2x3f { switch k { ${(Object.values(SCHEMES) as [string, string][]).map((s, k) => `case ${k + 1}u: { ${pair(s)} }`).join(' ')} default: { ${pair(['#232a68', '#ffffff'])} } } }\n`;
}
/** The colours of the posters: ground, then the three of parts(). */
export const posterInks = () => `fn posterInks(k: u32) -> mat4x3f { switch k { ${LOOK.map(([bg, ink, hi, more], k) => `${k ? `case ${k}u` : 'default'}: { return mat4x3f(${[bg, ink, hi, more ?? hi].map(rgb).join(', ')}); }`).join(' ')} } }\n`;
const frame = (g: G, p: number, w: number, h: number) => { g.lineWidth = Math.max(1.5, 5 * p); g.beginPath(); g.roundRect(12 * p, 12 * p, w - 24 * p, h - 24 * p, 18 * p); g.stroke(); };
/** House number: digits large, a trailing letter small and raised, as on the council's sample. */
function number(g: G, t: string, w: number, y: number, size: number, max: number) {
  const m = /^(\d+)([A-Z])$/.exec(t), q = .85; if (!m) { put(g, t, w / 2, y, t.length > 3 ? size * .8 : size, max, { squeeze: q }); return; }
  g.font = `700 ${size}px ${SANS}`; const a = g.measureText(m[1]).width * q, s = size * .54; g.font = `700 ${s}px ${SANS}`; const b = g.measureText(m[2]).width * q, gap = size * .05, k = Math.min(1, max / (a + b + gap)), x = (w - (a + b + gap) * k) / 2;
  put(g, m[1], x, y, size * k, 1e4, { squeeze: q, align: 'left' }); put(g, m[2], x + (a + gap) * k, y - (size - s) * .716 * k, s * k, 1e4, { squeeze: q, align: 'left' });
}
/** posters: ground, lettering, a second colour and in some a third */
const LOOK: [string, string, string, string?][] = [['#5a1420', '#f1d9a8', '#8c2a35'], ['#13294a', '#f0e8d8', '#d9a441', '#b9832c'], ['#e9e2d2', '#2a2a2a', '#b5482f', '#d9b24a'], ['#f0c33c', '#3a2412', '#c4452a'], ['#1f5a3c', '#f4eed8', '#e2a33a', '#7a4a1c'], ['#d8c7a2', '#3a2a22', '#a3402c'], ['#2f4f4a', '#f2e6c8', '#c9a25a'], ['#191a1f', '#f2f0ea', '#d23b30'], ['#cfe0ea', '#17324d', '#5c8fb3'], ['#7fa66a', '#16301c', '#e9f0d0', '#4f86a8'], ['#1b3f8f', '#ffffff', '#f2c230'], ['#e6d3b0', '#43301f', '#6f8a4a', '#8a6238']];
/** Own simple designs, one for each place in tools/signtext.mjs. Paints white what is seen of colour k (1 to 3), and all else black. */
function poster(g: G, i: number, [title, sub]: [string, string], w: number, h: number, k: number) {
  const [bg, ink, hi, more] = [0, 1, 2, 3].map(q => q === k ? '#fff' : '#000'), X = w / 100, box = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.fillRect(x * X, y * X, a * X, b * X); }, path = (p: number[][], c: string) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], k) => k ? g.lineTo(x * X, y * X) : g.moveTo(x * X, y * X)); g.fill(); }, disc = (x: number, y: number, r: number, c: string, a = 0, b = 7) => { g.fillStyle = c; g.beginPath(); g.arc(x * X, y * X, r * X, a, b); g.fill(); }, line = (p: number[][], c: string, s: number) => { g.strokeStyle = c; g.lineWidth = s * X; g.lineJoin = g.lineCap = 'round'; g.beginPath(); p.forEach(([x, y], k) => k ? g.lineTo(x * X, y * X) : g.moveTo(x * X, y * X)); g.stroke(); };
  g.fillStyle = bg; g.fillRect(-4, -4, w + 8, h + 8); const PI = Math.PI;
  if (i === 0) { for (let k = 0; k < 6; k++) { box(18 + k * 11.6, 38, 5, 38, ink); } path([[12, 36], [50, 16], [88, 36]], ink); box(12, 78, 76, 4, ink); disc(50, 30, 4, hi); }
  else if (i === 1) { for (const s of [0, 1]) for (let k = 0; k < 5; k++) { const x = s ? 100 - k * 8 : k * 8; path([[x, 8], [x + (s ? -8 : 8), 8], [x + (s ? -4 : 4) * (1 - k / 6), 88], [x, 88]], k % 2 ? hi : more); } disc(50, 62, 13, ink); box(37, 62, 26, 26, bg); box(20, 84, 60, 3, ink); }
  else if (i === 2) { box(14, 14, 44, 50, hi); box(42, 34, 44, 50, ink); disc(64, 58, 13, more); box(20, 20, 16, 38, bg); }
  else if (i === 3) { for (let k = 0; k < 5; k++) { disc(14 + k * 18, 44, 9, k % 2 ? ink : hi, PI, 0); box(5 + k * 18, 44, 18, 26, k % 2 ? ink : hi); box(11 + k * 18, 54, 6, 16, bg); } box(4, 72, 92, 4, ink); }
  else if (i === 4) { line([[38, 84], [38, 58], [66, 58], [66, 84]], hi, 7); path([[34, 62], [34, 48], [70, 50], [70, 62]], hi); line([[66, 54], [72, 18]], hi, 7); path([[68, 14], [86, 20], [84, 26], [70, 24]], hi); for (const [x, y] of [[44, 54], [54, 57], [61, 53], [70, 40], [71, 30]]) disc(x, y, 2.4, more); disc(76, 19, 1.3, ink); }
  else if (i === 5) { const roof = (x: number, w2: number, y: number, t: number) => { box(x, y, w2, 84 - y, ink); path([[x - 1, y], [x + w2 / 2, t], [x + w2 + 1, y]], hi); }; roof(8, 14, 54, 40); roof(24, 10, 40, 12); roof(37, 16, 58, 46); roof(56, 9, 34, 8); roof(68, 12, 50, 26); roof(83, 11, 60, 48); }
  else if (i === 6) { g.strokeStyle = hi; g.lineWidth = 3 * X; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(50 * X, 52 * X, (34 - k * 8) * X, PI, 0); g.lineTo((84 - k * 8) * X, 86 * X); g.moveTo((16 + k * 8) * X, 52 * X); g.lineTo((16 + k * 8) * X, 86 * X); g.stroke(); } disc(50, 52, 5, ink); line([[50, 86], [50, 60], [42, 68], [50, 74], [58, 66]], ink, 2.4); }
  else if (i === 7) { box(0, 44, 100, 40, hi); path([[50, 6], [18, 84], [82, 84]], ink); disc(50, 74, 6, bg); box(46, 74, 8, 10, bg); }
  else if (i === 8) { path([[8, 84], [58, 14], [70, 84]], hi); path([[58, 14], [70, 84], [94, 84]], ink); for (let k = 1; k < 6; k++) line([[58 - k * 8.3, 14 + k * 11.7], [58 + k * 2, 14 + k * 11.7]], bg, 1.2); }
  else if (i === 9) { disc(30, 38, 18, hi); disc(56, 30, 22, ink); disc(74, 46, 16, hi); box(54, 48, 4, 24, ink); path([[0, 74], [30, 68], [70, 76], [100, 70], [100, 88], [0, 88]], more); line([[8, 80], [40, 77], [70, 82], [94, 78]], hi, 1.4); }
  else if (i === 10) { disc(50, 46, 32, ink); disc(50, 29, 5.5, bg); box(45, 39, 10, 27, bg); box(40, 39, 10, 5, bg); box(39, 63, 22, 5, bg); }
  else { path([[10, 50], [50, 18], [90, 50]], hi); box(20, 50, 60, 34, more); for (let k = 0; k < 6; k++) box(20, 54 + k * 5.4, 60, .9, ink); box(44, 62, 12, 22, ink); line([[8, 52], [54, 14]], ink, 2.4); line([[92, 52], [46, 14]], ink, 2.4); }
  g.fillStyle = ink; const words = title.split(' '), l: string[] = []; for (const q of words) { const a = l.at(-1); if (a && (a + ' ' + q).length < 14) l[l.length - 1] = a + ' ' + q; else l.push(q); }
  const s = Math.min(15, 42 / l.length) * X, y0 = 92 * X + s * .85; l.forEach((q, k) => put(g, q, 8 * X, y0 + k * s * 1.05, s, w * .84, { align: 'left' })); box(8, 139, 84, .7, hi); g.fillStyle = ink; put(g, sub, 8 * X, 146 * X, 6 * X, w * .84, { align: 'left', weight: 500 });
}

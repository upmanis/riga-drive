import { clamp, mix } from './math'; import { t as tr } from './language'; import type { World } from './world';
interface MapData { x: number; z: number; w: number; h: number; names: string[]; grass: number[][][]; water: number[][][]; building: number[][][]; square: number[][][]; foot: number[][]; road: number[][]; /** metres per square, in the overview */ cell?: number }
/** a 512 m square of the map: its data, and its picture once it has been needed */
interface Square { d?: MapData; sheet?: HTMLCanvasElement; used: number }
export interface Pose { x: number; z: number; yaw: number; speed: number }
/** where a car stands */
export interface Spot { x: number; z: number; yaw: number }
export interface Place { x: number; z: number; yaw: number; street: string }
const PX = 2; // pixels per metre of the round map
/** Round map that turns with the car. Every square of the city is drawn once, when the car comes near it; every frame only places those pictures under the arrow. */
export class Minimap {
  private squares = new Map<string, Square>(); private c: CanvasRenderingContext2D; private metres = 95; private key = ''; private wait = 0; private street = ''; private S: number; private period: [number, number]; private from: [number, number]; private clock = 0;
  /** d: the overview; origin and size: the world, which is larger than the map while the city is repeated for a test */
  private constructor(private d: MapData, private cv: HTMLCanvasElement, private label: HTMLElement, private W: World) { this.c = cv.getContext('2d')!; this.S = d.cell!; const T = W.T; this.period = W.repeat ? [Math.floor(d.w / T) * T, Math.floor(d.h / T) * T] : [1e9, 1e9]; this.from = W.head.origin; }
  static async load(url: string, cv: HTMLCanvasElement, label: HTMLElement, W: World) { const r = await fetch(url); if (!r.ok) throw new Error(`Could not load the map (${r.status})`); return new Minimap(await r.json(), cv, label, W); }
  /** the square with this point in it, and where its corner lies; asks for its data when it is new */
  private square(x: number, z: number) {
    const { S, period: [pw, ph], from: [ox, oz], d } = this, rx = Math.floor((x - ox) / pw), rz = Math.floor((z - oz) / ph), X = ox + rx * pw, Z = oz + rz * ph, i = Math.floor((x - X) / S), j = Math.floor((z - Z) / S); if (x < ox || z < oz || x >= ox + this.W.head.size[0] || z >= oz + this.W.head.size[1]) return; const key = i + '_' + j; let q = this.squares.get(key);
    if (!q) { this.squares.set(key, q = { used: 0 }); const s = q; fetch(`world/map/${key}.json`).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(v => { s.d = v; this.key = ''; }).catch(() => { this.squares.delete(key); }); }
    q.used = ++this.clock; return { q, dx: X - d.x, dz: Z - d.z };
  }
  private paint(d: MapData, px = PX) {
    const s = document.createElement('canvas'); s.width = Math.ceil(d.w * px); s.height = Math.ceil(d.h * px); const c = s.getContext('2d')!;
    c.fillStyle = '#2b3238'; c.fillRect(0, 0, s.width, s.height); c.setTransform(px / 10, 0, 0, px / 10, -d.x * px, -d.z * px); c.lineJoin = c.lineCap = 'round'; // from here on in decimetres
    const trace = (l: number[], from = 0) => { c.moveTo(l[from], l[from + 1]); for (let i = from + 2; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]); };
    const areas = (list: number[][][], col: string) => { c.fillStyle = col; for (const a of list) { c.beginPath(); for (const r of a) { trace(r); c.closePath(); } c.fill('evenodd'); } };
    areas(d.square, '#353d44'); areas(d.grass, '#2f4a39'); areas(d.water, '#2c5878');
    c.strokeStyle = '#4a545c'; c.lineWidth = 18; for (const l of d.foot) { c.beginPath(); trace(l); c.stroke(); }
    for (const pass of [0, 1]) for (const l of d.road) { c.beginPath(); trace(l, 2); c.lineWidth = Math.max(l[0], 45) + (pass ? 0 : 22); c.strokeStyle = pass ? l[1] < 0 ? '#7d878f' : '#c3cad0' : '#1f2529'; c.stroke(); }
    areas(d.building, '#465059'); return s;
  }
  /** Name of the street being driven: the nearest one, preferring those that run the way the car points. */
  private find(p: Pose) {
    const at = this.square(p.x, p.z), d = at?.q.d; if (!at || !d) return this.street; const x = (p.x - at.dx) * 10, z = (p.z - at.dz) * 10, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); let best = 1e9, name = '';
    for (const l of d.road) { if (l[1] < 0) continue; for (let i = 2; i + 3 < l.length; i += 2) { const ex = l[i + 2] - l[i], ez = l[i + 3] - l[i + 1], q = ex * ex + ez * ez || 1, t = clamp(((x - l[i]) * ex + (z - l[i + 1]) * ez) / q, 0, 1), off = Math.hypot(x - l[i] - ex * t, z - l[i + 1] - ez * t); if (off > l[0] / 2 + 100) continue; const s = off + 80 * Math.abs(fx * ez - fz * ex) / Math.sqrt(q) - (d.names[l[1]] === this.street ? 20 : 0); if (s < best) { best = s; name = d.names[l[1]]; } } }
    return name;
  }
  /** the whole world from the overview */
  private whole(px: number) { const [w, h] = this.W.head.size, s = document.createElement('canvas'), one = this.paint(this.d, px), c = s.getContext('2d')!; s.width = Math.ceil(w * px); s.height = Math.ceil(h * px); if (!this.W.repeat) c.drawImage(one, 0, 0); else for (let z = 0; z < h; z += this.period[1]) for (let x = 0; x < w; x += this.period[0]) c.drawImage(one, x * px, z * px); return s; }
  /** a small city with every house, from all its squares */
  private async detail(px: number) { const { w, h, x, z } = this.d, S = this.S, s = document.createElement('canvas'), c = s.getContext('2d')!; s.width = Math.ceil(w * px); s.height = Math.ceil(h * px); const l: string[] = []; for (let j = 0; j * S < h; j++) for (let i = 0; i * S < w; i++) l.push(i + '_' + j); for (const d of await Promise.all(l.map(async k => this.squares.get(k)?.d ?? await (await fetch(`world/map/${k}.json`)).json() as MapData))) c.drawImage(this.paint(d, px), Math.round((d.x - x) * px), Math.round((d.z - z) * px)); return s; }
  private big: { px: number; sheet: HTMLCanvasElement } | null = null;
  private frame = { k: 1, pad: 0 }; // how the big map was last drawn
  /** Point in the city under a point of the big map (CSS pixels from its corner); null beyond the line. */
  at(px: number, py: number, edge: number): [number, number] | null { const { origin: [ox, oz], size: [w, h] } = this.W.head, { k, pad } = this.frame, x = (px - pad) / k, z = (py - pad) / k; return x < edge || z < edge || x > w - edge || z > h - edge ? null : [ox + x, oz + z]; }
  /** The other way round: where a point in the city lies on the big map. */
  spot(x: number, z: number): [number, number] { const { k, pad } = this.frame; const [ox, oz] = this.W.head.origin; return [pad + (x - ox) * k, pad + (z - oz) * k]; }
  /** Nearest place on a street where the car fits, pointing along the street, whichever way needs the smaller turn from `yaw`. */
  nearest(x: number, z: number, yaw: number, edge: number, fits: (x: number, z: number, yaw: number) => boolean): Place | null {
    const d = this.d, m = edge + 3, all: [number, number, number, number, number][] = [], [pw, ph] = this.period, dx = this.W.repeat ? Math.floor((x - this.from[0]) / pw) * pw + this.from[0] - d.x : 0, dz = this.W.repeat ? Math.floor((z - this.from[1]) / ph) * ph + this.from[1] - d.z : 0; x -= dx; z -= dz; // the copy of the city, when it is repeated
    for (const l of d.road) for (let i = 2; i + 3 < l.length; i += 2) { const ax = l[i] / 10, az = l[i + 1] / 10, ex = l[i + 2] / 10 - ax, ez = l[i + 3] / 10 - az, L = Math.hypot(ex, ez); if (!L) continue; const near = clamp(((x - ax) * ex + (z - az) * ez) / (L * L), 0, 1), n = Math.ceil(L / 2);
      for (let s = -1; s <= n; s++) { const t = s < 0 ? near : s / n, px = ax + ex * t, pz = az + ez * t; if (px > d.x + m && px < d.x + d.w - m && pz > d.z + m && pz < d.z + d.h - m) all.push([Math.hypot(px - x, pz - z), px, pz, Math.atan2(ex, ez), l[1]]); } }
    all.sort((a, b) => a[0] - b[0]); for (const [, px, pz, a, n] of all) if (fits(px + dx, pz + dz, a)) return { x: px + dx, z: pz + dz, yaw: Math.cos(a - yaw) < 0 ? a + Math.PI : a, street: d.names[n] ?? '' }; return null;
  }
  /** The whole area, north up, with the line that the car cannot cross (`edge` metres inside the map). */
  atlas(cv: HTMLCanvasElement, p: Pose, edge: number, room: [number, number], goal: Place | null = null, car: Spot | null = null) {
    const o = this.d, [ox, oz] = this.W.head.origin, [ow, oh] = this.W.head.size, d = { x: ox, z: oz, w: ow, h: oh, road: o.road, names: o.names }, dpr = Math.min(devicePixelRatio || 1, 2), pad = 26, w = Math.min(room[0], (room[1] - 2 * pad) * d.w / d.h + 2 * pad), k = (w - 2 * pad) / d.w, h = d.h * k + 2 * pad, px = Math.min(4, Math.max(Math.min(1, 4096 / Math.max(d.w, d.h)), k * dpr)); if (k <= 0) return; this.frame = { k, pad };
    cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); if (this.big?.px !== px) { this.big = { px, sheet: this.whole(px) }; if (!this.W.repeat && d.w * d.h < 6e6) this.detail(px).then(s => { if (this.big?.px === px) { this.big.sheet = s; this.atlas(cv, p, edge, room, goal, car); } }, () => { /* the overview stays */ }); }
    const c = cv.getContext('2d')!, X = (x: number) => pad + (x - d.x) * k, Z = (z: number) => pad + (z - d.z) * k, font = (s: number) => `600 ${s}px "Avenir Next","Segoe UI",system-ui,sans-serif`; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#14181b'; c.fillRect(0, 0, w, h); c.globalAlpha = .35; c.drawImage(this.big.sheet, pad, pad, d.w * k, d.h * k); c.globalAlpha = 1; c.lineJoin = c.lineCap = 'round';
    const bx = X(d.x + edge), bz = Z(d.z + edge), bw = (d.w - 2 * edge) * k, bh = (d.h - 2 * edge) * k; c.save(); c.beginPath(); c.rect(bx, bz, bw, bh); c.clip(); c.drawImage(this.big.sheet, pad, pad, d.w * k, d.h * k);
    // each street name once, on its longest straight piece, longest streets first; names that would overlap are left out
    const spots = new Map<number, number[]>(); for (const l of d.road) if (l[1] >= 0) for (let i = 2; i + 3 < l.length; i += 2) { const L = Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]) / 10, mx = (l[i] + l[i + 2]) / 20, mz = (l[i + 1] + l[i + 3]) / 20; if (Math.abs(mx - d.x - d.w / 2) > d.w / 2 - 25 || Math.abs(mz - d.z - d.h / 2) > d.h / 2 - 25) continue; if (L > (spots.get(l[1])?.[0] ?? 0)) spots.set(l[1], [L, mx, mz, Math.atan2(l[i + 3] - l[i + 1], l[i + 2] - l[i])]); }
    const size = Math.max(10, Math.min(14, w / 75)), used: number[][] = []; c.font = font(size); c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [n, [, mx, mz, a0]] of [...spots].sort((a, b) => b[1][0] - a[1][0])) { const t = d.names[n], half = c.measureText(t).width / 2, a = Math.cos(a0) < 0 ? a0 + Math.PI : a0, x = X(mx), z = Z(mz), dots: number[][] = []; for (let s = -half; s <= half; s += size) dots.push([x + Math.cos(a) * s, z + Math.sin(a) * s]); if (dots.some(q => q[0] < bx + 8 || q[0] > bx + bw - 8 || q[1] < bz + 8 || q[1] > bz + bh - 8 || used.some(o => Math.hypot(q[0] - o[0], q[1] - o[1]) < size * 1.5))) continue; used.push(...dots); c.save(); c.translate(x, z); c.rotate(a); c.lineWidth = 4; c.strokeStyle = '#14181bd0'; c.strokeText(t, 0, 0); c.fillStyle = '#fff'; c.fillText(t, 0, 0); c.restore(); }
    c.restore(); c.setLineDash([10, 7]); c.lineWidth = 2.5; c.strokeStyle = '#f0a92e'; c.strokeRect(bx, bz, bw, bh); c.setLineDash([]);
    if (car) this.marker(c, X(car.x), Z(car.z), Math.PI - car.yaw, 1.15);
    c.save(); c.translate(X(p.x), Z(p.z)); c.rotate(Math.PI - p.yaw); c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fillStyle = '#f0a92e40'; c.fill(); c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.lineWidth = 5; c.strokeStyle = '#14181b'; c.stroke(); c.fillStyle = '#f0a92e'; c.fill(); c.restore();
    if (goal) { c.beginPath(); c.arc(X(goal.x), Z(goal.z), 8, 0, 7); c.lineWidth = 7; c.strokeStyle = '#14181b'; c.stroke(); c.lineWidth = 3.5; c.strokeStyle = '#fff'; c.stroke(); }
    const bar = d.w > 700 ? 200 : 100; c.fillStyle = '#f3f1ec'; c.fillRect(pad, h - 12, bar * k, 3); c.font = font(12); c.textAlign = 'left'; c.fillText(`${bar} m`, pad + bar * k + 8, h - 10); c.textAlign = 'right'; c.fillText(`${tr('N')} ↑`, w - pad, 14);
  }
  /** a car seen from above, pointing up before it is turned */
  private marker(c: CanvasRenderingContext2D, x: number, y: number, turn: number, u: number) { c.save(); c.translate(x, y); c.rotate(turn); c.scale(u, u); c.lineJoin = 'round'; c.beginPath(); c.roundRect(-5, -10, 10, 20, 3.5); c.lineWidth = 5; c.strokeStyle = '#14181b'; c.stroke(); c.fillStyle = '#f3f1ec'; c.fill(); c.fillStyle = '#14181b'; c.fillRect(-3.4, -4.6, 6.8, 3); c.fillRect(-3.4, 4.6, 6.8, 2); c.restore(); }
  /** `car`: the one left behind while on foot; it waits at the rim when it is further away than the map shows */
  update(p: Pose, dt: number, car: Spot | null = null) {
    if ((this.wait -= dt) < 0) { this.wait = .25; const n = this.find(p); if (n !== this.street) { this.street = n; this.label.textContent = n; } }
    this.metres = mix(this.metres, 80 + clamp(Math.abs(p.speed), 0, 30) * 2.2, 1 - Math.exp(-dt * 1.5)); // shows further ahead at speed
    const size = Math.round(this.cv.clientWidth * Math.min(devicePixelRatio || 1, 2)); if (!size) return; const key = [size, p.x.toFixed(2), p.z.toFixed(2), p.yaw.toFixed(3), this.metres.toFixed(1), tr('N'), car && [car.x.toFixed(1), car.z.toFixed(1), car.yaw.toFixed(2)]].join(); if (key === this.key) return; this.key = key;
    if (this.cv.width !== size) this.cv.width = this.cv.height = size; const c = this.c, R = size / 2, u = size / 180, k = R / this.metres, cy = R * 1.3, a = p.yaw + Math.PI;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, size, size); c.save(); c.beginPath(); c.arc(R, R, R - u, 0, 7); c.clip(); c.fillStyle = '#171b1f'; c.fillRect(0, 0, size, size);
    c.translate(R, cy); c.rotate(a); c.scale(k, k); const S = this.S / 2, seen = new Set<Square>(), far = this.metres * 2.4; for (let z = p.z - far; z < p.z + far + S; z += S) for (let x = p.x - far; x < p.x + far + S; x += S) { const at = this.square(Math.min(x, p.x + far), Math.min(z, p.z + far)); if (!at?.q.d || seen.has(at.q) && !this.W.repeat) continue; seen.add(at.q); at.q.sheet ??= this.paint(at.q.d); const { x: X, z: Z, w, h } = at.q.d; c.drawImage(at.q.sheet, X + at.dx - p.x, Z + at.dz - p.z, w + .3, h + .3); } /* a little overlap hides the seams */ c.restore();
    if (this.squares.size > 24) for (const [k, q] of [...this.squares].sort((a, b) => a[1].used - b[1].used).slice(0, this.squares.size - 24)) if (q.d && !seen.has(q)) this.squares.delete(k);
    c.save(); c.translate(R, cy); c.beginPath(); c.moveTo(0, -11 * u); c.lineTo(8 * u, 9 * u); c.lineTo(0, 4.5 * u); c.lineTo(-8 * u, 9 * u); c.closePath(); c.fillStyle = '#f0a92e'; c.strokeStyle = '#14181b'; c.lineWidth = 5 * u; c.lineJoin = 'round'; c.stroke(); c.fill(); c.restore();
    c.beginPath(); c.arc(R, R, R - 1.5 * u, 0, 7); c.strokeStyle = '#f3f1ec'; c.lineWidth = 3 * u; c.stroke();
    const nx = R + Math.sin(a) * (R - 14 * u), ny = R - Math.cos(a) * (R - 14 * u); c.beginPath(); c.arc(nx, ny, 9 * u, 0, 7); c.fillStyle = '#14181b'; c.fill(); c.fillStyle = '#f3f1ec'; c.font = `600 ${12 * u}px "Avenir Next","Segoe UI",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tr('N'), nx, ny + .5 * u);
    if (car) { let x = (car.x - p.x) * k, y = (car.z - p.z) * k; [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; const e = cy - R, r = R - 15 * u, q = x * x + y * y, h = y * e, out = q + 2 * h + e * e > r * r ? (Math.sqrt(h * h + q * (r * r - e * e)) - h) / q : 1; this.marker(c, R + x * out, cy + y * out, a + Math.PI - car.yaw, u * .95); } // out: how much of the way fits inside the rim
  }
}

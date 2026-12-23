import { clamp, mix } from './math'; import { t as tr } from './language';
interface MapData { x: number; z: number; w: number; h: number; names: string[]; grass: number[][][]; water: number[][][]; building: number[][][]; square: number[][][]; foot: number[][]; road: number[][] }
export interface Pose { x: number; z: number; yaw: number; speed: number }
export interface Place { x: number; z: number; yaw: number; street: string }
const PX = 2; // pixels per metre of the map drawn once at start-up
/** Round map that turns with the car. The streets are drawn once; every frame only places that picture under the arrow. */
export class Minimap {
  private sheet: HTMLCanvasElement; private c: CanvasRenderingContext2D; private metres = 95; private key = ''; private wait = 0; private street = -1;
  private constructor(private d: MapData, private cv: HTMLCanvasElement, private label: HTMLElement) { this.c = cv.getContext('2d')!; this.sheet = this.paint(); }
  static async load(url: string, cv: HTMLCanvasElement, label: HTMLElement) { const r = await fetch(url); if (!r.ok) throw new Error(`Could not load the map (${r.status})`); return new Minimap(await r.json(), cv, label); }
  private paint(px = PX) {
    const d = this.d, s = document.createElement('canvas'); s.width = d.w * px; s.height = d.h * px; const c = s.getContext('2d')!;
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
    const x = p.x * 10, z = p.z * 10, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); let best = 1e9, name = -1;
    for (const l of this.d.road) { if (l[1] < 0) continue; for (let i = 2; i + 3 < l.length; i += 2) { const ex = l[i + 2] - l[i], ez = l[i + 3] - l[i + 1], q = ex * ex + ez * ez || 1, t = clamp(((x - l[i]) * ex + (z - l[i + 1]) * ez) / q, 0, 1), off = Math.hypot(x - l[i] - ex * t, z - l[i + 1] - ez * t); if (off > l[0] / 2 + 100) continue; const s = off + 80 * Math.abs(fx * ez - fz * ex) / Math.sqrt(q) - (l[1] === this.street ? 20 : 0); if (s < best) { best = s; name = l[1]; } } }
    return name;
  }
  private big: { px: number; sheet: HTMLCanvasElement } | null = null;
  private frame = { k: 1, pad: 0 }; // how the big map was last drawn
  /** Point in the city under a point of the big map (CSS pixels from its corner); null beyond the line. */
  at(px: number, py: number, edge: number): [number, number] | null { const d = this.d, { k, pad } = this.frame, x = (px - pad) / k, z = (py - pad) / k; return x < edge || z < edge || x > d.w - edge || z > d.h - edge ? null : [d.x + x, d.z + z]; }
  /** The other way round: where a point in the city lies on the big map. */
  spot(x: number, z: number): [number, number] { const { k, pad } = this.frame; return [pad + (x - this.d.x) * k, pad + (z - this.d.z) * k]; }
  /** Nearest place on a street where the car fits, pointing along the street, whichever way needs the smaller turn from `yaw`. */
  nearest(x: number, z: number, yaw: number, edge: number, fits: (x: number, z: number, yaw: number) => boolean): Place | null {
    const d = this.d, m = edge + 3, all: [number, number, number, number, number][] = [];
    for (const l of d.road) for (let i = 2; i + 3 < l.length; i += 2) { const ax = l[i] / 10, az = l[i + 1] / 10, ex = l[i + 2] / 10 - ax, ez = l[i + 3] / 10 - az, L = Math.hypot(ex, ez); if (!L) continue; const near = clamp(((x - ax) * ex + (z - az) * ez) / (L * L), 0, 1), n = Math.ceil(L / 2);
      for (let s = -1; s <= n; s++) { const t = s < 0 ? near : s / n, px = ax + ex * t, pz = az + ez * t; if (px > d.x + m && px < d.x + d.w - m && pz > d.z + m && pz < d.z + d.h - m) all.push([Math.hypot(px - x, pz - z), px, pz, Math.atan2(ex, ez), l[1]]); } }
    all.sort((a, b) => a[0] - b[0]); for (const [, px, pz, a, n] of all) if (fits(px, pz, a)) return { x: px, z: pz, yaw: Math.cos(a - yaw) < 0 ? a + Math.PI : a, street: d.names[n] ?? '' }; return null;
  }
  /** The whole area, north up, with the line that the car cannot cross (`edge` metres inside the map). */
  atlas(cv: HTMLCanvasElement, p: Pose, edge: number, room: [number, number], goal: Place | null = null) {
    const d = this.d, dpr = Math.min(devicePixelRatio || 1, 2), pad = 26, w = Math.min(room[0], (room[1] - 2 * pad) * d.w / d.h + 2 * pad), k = (w - 2 * pad) / d.w, h = d.h * k + 2 * pad, px = Math.min(4, Math.max(1, k * dpr)); if (k <= 0) return; this.frame = { k, pad };
    cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); if (this.big?.px !== px) this.big = { px, sheet: this.paint(px) };
    const c = cv.getContext('2d')!, X = (x: number) => pad + (x - d.x) * k, Z = (z: number) => pad + (z - d.z) * k, font = (s: number) => `600 ${s}px "Avenir Next","Segoe UI",system-ui,sans-serif`; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#14181b'; c.fillRect(0, 0, w, h); c.globalAlpha = .35; c.drawImage(this.big.sheet, pad, pad, d.w * k, d.h * k); c.globalAlpha = 1; c.lineJoin = c.lineCap = 'round';
    const bx = X(d.x + edge), bz = Z(d.z + edge), bw = (d.w - 2 * edge) * k, bh = (d.h - 2 * edge) * k; c.save(); c.beginPath(); c.rect(bx, bz, bw, bh); c.clip(); c.drawImage(this.big.sheet, pad, pad, d.w * k, d.h * k);
    // each street name once, on its longest straight piece, longest streets first; names that would overlap are left out
    const spots = new Map<number, number[]>(); for (const l of d.road) if (l[1] >= 0) for (let i = 2; i + 3 < l.length; i += 2) { const L = Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]) / 10, mx = (l[i] + l[i + 2]) / 20, mz = (l[i + 1] + l[i + 3]) / 20; if (Math.abs(mx - d.x - d.w / 2) > d.w / 2 - 25 || Math.abs(mz - d.z - d.h / 2) > d.h / 2 - 25) continue; if (L > (spots.get(l[1])?.[0] ?? 0)) spots.set(l[1], [L, mx, mz, Math.atan2(l[i + 3] - l[i + 1], l[i + 2] - l[i])]); }
    const size = Math.max(10, Math.min(14, w / 75)), used: number[][] = []; c.font = font(size); c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [n, [, mx, mz, a0]] of [...spots].sort((a, b) => b[1][0] - a[1][0])) { const t = d.names[n], half = c.measureText(t).width / 2, a = Math.cos(a0) < 0 ? a0 + Math.PI : a0, x = X(mx), z = Z(mz), dots: number[][] = []; for (let s = -half; s <= half; s += size) dots.push([x + Math.cos(a) * s, z + Math.sin(a) * s]); if (dots.some(q => q[0] < bx + 8 || q[0] > bx + bw - 8 || q[1] < bz + 8 || q[1] > bz + bh - 8 || used.some(o => Math.hypot(q[0] - o[0], q[1] - o[1]) < size * 1.5))) continue; used.push(...dots); c.save(); c.translate(x, z); c.rotate(a); c.lineWidth = 4; c.strokeStyle = '#14181bd0'; c.strokeText(t, 0, 0); c.fillStyle = '#fff'; c.fillText(t, 0, 0); c.restore(); }
    c.restore(); c.setLineDash([10, 7]); c.lineWidth = 2.5; c.strokeStyle = '#f0a92e'; c.strokeRect(bx, bz, bw, bh); c.setLineDash([]);
    c.save(); c.translate(X(p.x), Z(p.z)); c.rotate(Math.PI - p.yaw); c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fillStyle = '#f0a92e40'; c.fill(); c.beginPath(); c.moveTo(0, -13); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath(); c.lineWidth = 5; c.strokeStyle = '#14181b'; c.stroke(); c.fillStyle = '#f0a92e'; c.fill(); c.restore();
    if (goal) { c.beginPath(); c.arc(X(goal.x), Z(goal.z), 8, 0, 7); c.lineWidth = 7; c.strokeStyle = '#14181b'; c.stroke(); c.lineWidth = 3.5; c.strokeStyle = '#fff'; c.stroke(); }
    const bar = d.w > 700 ? 200 : 100; c.fillStyle = '#f3f1ec'; c.fillRect(pad, h - 12, bar * k, 3); c.font = font(12); c.textAlign = 'left'; c.fillText(`${bar} m`, pad + bar * k + 8, h - 10); c.textAlign = 'right'; c.fillText(`${tr('N')} ↑`, w - pad, 14);
  }
  update(p: Pose, dt: number) {
    if ((this.wait -= dt) < 0) { this.wait = .25; const n = this.find(p); if (n !== this.street) { this.street = n; this.label.textContent = this.d.names[n] ?? ''; } }
    this.metres = mix(this.metres, 80 + clamp(Math.abs(p.speed), 0, 30) * 2.2, 1 - Math.exp(-dt * 1.5)); // shows further ahead at speed
    const size = Math.round(this.cv.clientWidth * Math.min(devicePixelRatio || 1, 2)); if (!size) return; const key = [size, p.x.toFixed(2), p.z.toFixed(2), p.yaw.toFixed(3), this.metres.toFixed(1), tr('N')].join(); if (key === this.key) return; this.key = key;
    if (this.cv.width !== size) this.cv.width = this.cv.height = size; const c = this.c, R = size / 2, u = size / 180, k = R / this.metres, cy = R * 1.3, a = p.yaw + Math.PI;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, size, size); c.save(); c.beginPath(); c.arc(R, R, R - u, 0, 7); c.clip(); c.fillStyle = '#171b1f'; c.fillRect(0, 0, size, size);
    c.translate(R, cy); c.rotate(a); c.scale(k, k); c.drawImage(this.sheet, this.d.x - p.x, this.d.z - p.z, this.d.w, this.d.h); c.restore();
    c.save(); c.translate(R, cy); c.beginPath(); c.moveTo(0, -11 * u); c.lineTo(8 * u, 9 * u); c.lineTo(0, 4.5 * u); c.lineTo(-8 * u, 9 * u); c.closePath(); c.fillStyle = '#f0a92e'; c.strokeStyle = '#14181b'; c.lineWidth = 5 * u; c.lineJoin = 'round'; c.stroke(); c.fill(); c.restore();
    c.beginPath(); c.arc(R, R, R - 1.5 * u, 0, 7); c.strokeStyle = '#f3f1ec'; c.lineWidth = 3 * u; c.stroke();
    const nx = R + Math.sin(a) * (R - 14 * u), ny = R - Math.cos(a) * (R - 14 * u); c.beginPath(); c.arc(nx, ny, 9 * u, 0, 7); c.fillStyle = '#14181b'; c.fill(); c.fillStyle = '#f3f1ec'; c.font = `600 ${12 * u}px "Avenir Next","Segoe UI",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tr('N'), nx, ny + .5 * u);
  }
}

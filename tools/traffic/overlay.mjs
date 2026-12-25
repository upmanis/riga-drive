// Lays the outlines of a traffic car over a drawing or a photograph, to measure one against the other.
// Usage: node tools/traffic/overlay.mjs <id> <front|rear|side|top> <picture> <out.png> [--cam=…] [--fit=…] [--mode=edge|half|model]
// Side shows the left of the car with its front to the left; add --flip if the picture has the front on the right.
// --cam=s,D,cx,gy,h,u  s: pixels per metre in the plane of the reference; D: metres from the camera to that plane, 0 for a drawing without perspective;
//   cx, gy: pixel of the middle of the car (side and top: of the place midway between the axles) and of the road (top: of the middle line) in that plane;
//   h: height of the camera; u: how far to the right in the picture the camera stands from the middle of the car, in metres.
//   The plane of the reference is that of the nearer axle (front, rear), the outside of the near wheels (side) or the road (top).
// --fit='x,y,z:px,py; …'  works out --cam from places whose size is published (metres, +x left, +z forwards) and where they are in the picture:
//   tyres on the road, top of the roof, ends of the bumpers. It prints the camera and how far each place is off. --ortho keeps D at 0.
// The picture may be of any kind that `sips` of macOS reads. Do not put pictures of others into the repository.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const words = process.argv.slice(2).filter(a => !a.startsWith('--'));
const option = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const [id, view, picture, out] = words, flip = process.argv.includes('--flip') ? -1 : 1, mode = option('mode') ?? 'edge';
const car = id === 'e36'
  ? await import('../car.mjs').then(c => ({ body: c.carBody, wheel: c.wheelMesh, SPEC: { axle: c.AXLE, track: 1.424, width: 1.7, wheelR: c.WHEEL_R } }))
  : await import(`./${id}.mjs`);
const S = car.SPEC;

// ---- picture ----
const file = join(mkdtempSync(join(tmpdir(), 'overlay-')), 'picture.bmp');
execFileSync('sips', ['-s', 'format', 'bmp', picture, '--out', file], { stdio: 'ignore' });
const bmp = readFileSync(file), start = bmp.readUInt32LE(10), W = bmp.readInt32LE(18), tall = bmp.readInt32LE(22), H = Math.abs(tall);
const bytes = bmp.readUInt16LE(28) / 8, row = Math.ceil(W * bytes / 4) * 4;
const pixel = (x, y) => {
  const p = start + (tall > 0 ? H - 1 - y : y) * row + x * bytes;
  return [bmp[p + 2], bmp[p + 1], bmp[p]];
};

// ---- camera ----
/** [to the right in the picture, up, towards the camera from the plane of the reference] */
const turned = {
  front: ([x, y, z]) => [x, y, z - S.axle],
  rear: ([x, y, z]) => [-x, y, -z - S.axle],
  side: ([x, y, z]) => [-z * flip, y, x * flip - S.width / 2],
  top: ([x, y, z]) => [-z * flip, -x * flip, y],
}[view];
const project = ([s, D, cx, gy, h, u], p) => {
  const [a, b, d] = turned(p), k = D ? s * D / (D - d) : s;
  return [cx + u * s + (a - u) * k, gy - h * s + (h - b) * k, D ? 1 / Math.max(.01, D - d) : 1 / (50 - d)];
};
let cam = (option('cam') ?? '100,0,0,0,0,0').split(',').map(Number);
while (cam.length < 6) cam.push(0);
if (option('fit')) {
  const places = option('fit').split(';').filter(q => q.trim()).map(q => q.split(':').map(v => v.split(',').map(Number)));
  const flat = process.argv.includes('--ortho'), off = c => places.flatMap(([p, q]) => project(c, p).slice(0, 2).map((v, i) => v - q[i]));
  const wide = Math.max(...places.map(p => p[1][0])) - Math.min(...places.map(p => p[1][0]));
  const span = Math.max(...places.map(p => turned(p[0])[0])) - Math.min(...places.map(p => turned(p[0])[0]));
  let best = null;
  for (const D0 of flat ? [0] : [6, 12, 25]) { // damped least squares, from several distances
    let c = [wide / span, D0, W / 2, H * .9, flat ? 0 : 1.2, 0], damp = 1, e = off(c).reduce((a, v) => a + v * v, 0);
    const free = flat ? [0, 2, 3] : [0, 1, 2, 3, 4, 5], step = [.1, .01, .1, .1, .01, .01];
    // height and place of the camera are only loosely held, so that few places suffice
    const all = v => [...off(v), ...(flat ? [] : [(v[4] - 1.2) * 2, v[5] * 2, (Math.log(Math.max(.1, v[1])) - Math.log(12)) * 1])];
    e = all(c).reduce((a, v) => a + v * v, 0);
    for (let n = 0; n < 400; n++) {
      const r = all(c), J = free.map(i => all(c.map((v, k) => k === i ? v + step[i] : v)).map((v, k) => (v - r[k]) / step[i]));
      const dot = (a, b) => a.reduce((t, v, k) => t + v * b[k], 0);
      const A = J.map((a, i) => [...J.map((b, j) => dot(a, b) * (i === j ? 1 + damp : 1)), -dot(a, r)]);
      for (let i = 0; i < A.length; i++) for (let j = 0; j < A.length; j++) if (i !== j) {
        const f = A[j][i] / A[i][i];
        A[j] = A[j].map((v, k) => v - f * A[i][k]);
      }
      const next = [...c];
      free.forEach((i, k) => { next[i] += A[k][free.length] / A[k][k]; });
      if (!flat) next[1] = Math.min(200, Math.max(3, next[1]));
      const g = all(next).reduce((a, v) => a + v * v, 0);
      if (g < e) [c, e, damp] = [next, g, damp / 3];
      else damp *= 3;
    }
    if (!best || e < best[1]) best = [c, e];
  }
  cam = best[0];
  console.log(`--cam=${cam.map(v => +v.toFixed(3)).join(',')}`);
  for (const [p, q] of places) {
    const [x, y] = project(cam, p);
    const d = [x - q[0], y - q[1]];
    console.log(p.join(','), 'is off by', ...d.map(v => v.toFixed(1)), 'pixels =', ...d.map(v => (v / cam[0] * 1000).toFixed(0)), 'mm');
  }
}

// ---- the car ----
const near = new Float32Array(W * H).fill(-1), kind = new Float64Array(W * H).fill(-1);
const turn = new Float32Array(W * H * 3), paint = new Float32Array(W * H * 3).fill(1);
const draw = (m, place) => {
  for (let k = 0; k < m.i.length; k += 3) {
    const v = [0, 1, 2].map(j => m.v.slice(m.i[k + j] * 14, m.i[k + j] * 14 + 14)), [a, b, c] = v.map(q => project(cam, place(q)));
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) continue;
    const label = v[0][11] * 1e6 + v[0].slice(8, 11).reduce((t, q) => t * 100 + Math.round(q * 99), 0);
    for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))); y <= Math.min(H - 1, Math.max(a[1], b[1], c[1])); y++) {
      for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))); x <= Math.min(W - 1, Math.max(a[0], b[0], c[0])); x++) {
        const w1 = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / area, w2 = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area;
        const w0 = 1 - w1 - w2, i = y * W + x, z = w0 * a[2] + w1 * b[2] + w2 * c[2];
        if (w0 < 0 || w1 < 0 || w2 < 0 || z <= near[i]) continue;
        near[i] = z;
        kind[i] = label;
        const n = [3, 4, 5].map(j => w0 * v[0][j] + w1 * v[1][j] + w2 * v[2][j]), light = .45 + .35 * n[1] + .35 * Math.max(...n.map(Math.abs));
        for (let j = 0; j < 3; j++) {
          turn[i * 3 + j] = n[j];
          paint[i * 3 + j] = Math.min(1, Math.sqrt(v[0][8 + j] + .03) * light);
        }
      }
    }
  }
};
draw(car.body(), v => v);
const wheel = car.wheel();
for (const g of [1, -1]) for (const z of [S.axle, -S.axle]) draw(wheel, v => [g * (v[0] + S.track / 2), v[1] + S.wheelR, g * v[2] + z]);

// ---- both together ----
const edge = (i, k) => {
  if (kind[i] < 0 && kind[k] < 0) return false;
  if (kind[i] !== kind[k] || Math.abs(1 / near[i] - 1 / near[k]) > .06) return true;
  return turn[i * 3] * turn[k * 3] + turn[i * 3 + 1] * turn[k * 3 + 1] + turn[i * 3 + 2] * turn[k * 3 + 2] < .8;
};
const rows = Buffer.alloc(H * (W * 3 + 1));
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, model = [0, 1, 2].map(j => paint[i * 3 + j] * 255);
  let c = mode === 'model' || mode === 'half' && x > cam[2] ? model : pixel(x, y);
  if (mode === 'edge') c = x && y && (edge(i, i - 1) || edge(i, i - W)) ? [255, 0, 0] : c.map(v => v * .75 + 60);
  rows.set(c.map(v => Math.max(0, Math.min(255, v))), y * (W * 3 + 1) + 1 + x * 3);
}
const crc = b => {
  let c = -1;
  for (const v of b) {
    c ^= v;
    for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
};
const chunk = (t, d) => {
  const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4);
  l.writeUInt32BE(d.length);
  e.writeUInt32BE(crc(b));
  return Buffer.concat([l, b, e]);
};
const head = Buffer.alloc(13);
head.writeUInt32BE(W);
head.writeUInt32BE(H, 4);
head.set([8, 2, 0, 0, 0], 8);
writeFileSync(out, Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0)),
]));

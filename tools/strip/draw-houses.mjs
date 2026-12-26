// Draws buildings of the strip from their records together with their neighbours, without a city build: simple light, no textures but the ribs and
// panels of sheet metal.
// Usage: node tools/strip/draw-houses.mjs OUTLINES.json OUT.png ID [far|road] [turn in degrees] [reach in metres]
//   far: from above; road: from the height of a driver's eye. turn: where the viewer stands, in degrees from +x towards +z; else in front of the main side.
// OUTLINES.json is from outlines.mjs. Prints size, triangles (with those of the shared models, near version) and the height of the house.
import { readFileSync, writeFileSync } from 'node:fs';
import { loadBuildings } from '../buildings.mjs';
import { Kit } from '../detail.mjs';
import { M, inPoly } from '../geom.mjs';
import { kitModel, isKit } from '../kit-models.mjs';
import { png } from '../photo/preview.mjs';
import { KERB, clean } from '../shared.mjs';
import { groundT } from '../terrain.mjs';
import { collect } from '../tile-common.mjs';

const [, , file, out, wanted, mode = 'far', turnArg, reachArg] = process.argv;
const all = JSON.parse(readFileSync(file));
const it = all.find(b => b.id === +wanted);
const DETAIL = loadBuildings();
const mid = r => [0, 1].map(k => (Math.min(...r.map(p => p[k])) + Math.max(...r.map(p => p[k]))) / 2);
const C = mid(it.rings[0]);
const half = Math.max(...it.rings[0].map(p => Math.hypot(p[0] - C[0], p[1] - C[1])));
const list = all.filter(b => Math.hypot(mid(b.rings[0])[0] - C[0], mid(b.rings[0])[1] - C[1]) < half + 60);
const { mesh, insts, put, raise, addSeg } = collect();
const built = (x, z) => list.some(b => inPoly(b.rings[0], x, z));
const streets = (x, z, nx, nz) => {
  const b = list.find(b => inPoly(b.rings[0], x - nx * 0.5, z - nz * 0.5));
  const deg = (Math.atan2(nz, nx) * 180) / Math.PI;
  return !!b?.sides.some(s => Math.abs(((s.deg - deg + 540) % 360) - 180) < 8 && Math.min(...s.d) < 9);
};
const size = half * 2 + 200;
const kit = new Kit({
  mesh,
  put,
  addSeg,
  ground: groundT,
  raise,
  built,
  walls: [],
  anchors: [],
  box: [C[0] - size / 2, C[1] - size / 2, size, size],
  isStreet: streets,
});
kit.city(
  list.map(b => ({ ...b, key: 'w' + b.id })),
  [],
  { DETAIL, HERO: {}, KERB, clean },
);
const tris = mesh.i.length / 3;
let more = 0;
const V = [...mesh.v];
const I = [...mesh.i];
for (const k in insts) {
  if (!isKit(k)) continue;
  const m = kitModel(k)[0];
  for (const o of insts[k]) {
    const n = V.length / 14;
    const [c, s] = [Math.cos(o.yaw), Math.sin(o.yaw)];
    more += m.i.length / 3;
    for (let i = 0; i < m.v.length; i += 14) {
      const v = m.v.slice(i, i + 14);
      const [x, y, z] = [v[0] * o.s[0], v[1] * o.s[1], v[2] * o.s[2]];
      [v[0], v[1], v[2]] = [o.x + x * c + z * s, o.y + y, o.z - x * s + z * c];
      [v[3], v[5]] = [v[3] * c + v[5] * s, -v[3] * s + v[5] * c];
      if (v[12] > 0.5) for (let j = 0; j < 3; j++) v[8 + j] *= o.tint[j];
      V.push(...v);
    }
    for (const i of m.i) I.push(n + i);
  }
}
const base = it.base;
const top = (DETAIL[it.id]?.eave_m ?? 5) + (DETAIL[it.id]?.roof_m ?? 0);
const turn =
  ((turnArg && turnArg !== '-' ? +turnArg : (DETAIL[it.id]?.front ?? [...it.sides].sort((a, b) => Math.min(...a.d) - Math.min(...b.d))[0]?.deg ?? 0)) *
    Math.PI) /
  180;
let reach = +reachArg || (mode === 'road' ? half + 22 : half * 2.1 + 14);
const stand = () => [C[0] + Math.cos(turn + 0.5) * reach, C[1] + Math.sin(turn + 0.5) * reach];
if (mode === 'road') for (let i = 0; i < 20 && all.some(b => inPoly(b.rings[0], ...stand())); i++) reach += 4; // not inside the house next door
const eye = [stand()[0], base + (mode === 'road' ? 1.3 : reach * 0.55 + 4), stand()[1]];
const aim = [C[0], base + top * 0.4, C[1]];
const [WW, HH] = [1100, 620];
const sub = (a, b) => a.map((v, i) => v - b[i]);
const unit = a => a.map(v => v / Math.hypot(...a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const F = unit(sub(aim, eye));
const Rt = unit(cross(F, [0, 1, 0]));
const U = cross(Rt, F);
const f = WW / 2 / Math.tan((mode === 'road' ? 35 : 25) * (Math.PI / 180));
const img = new Uint8Array(WW * HH * 3);
const zb = new Float32Array(WW * HH);
const sun = unit([Math.cos(turn - 0.5), 0.9, Math.sin(turn - 0.5)]);
const tone = v => Math.max(0, Math.min(255, 255 * Math.min(1, v) ** (1 / 2.2)));
let back = 0;
for (let y = 0; y < HH; y++)
  for (let x = 0; x < WW; x++) {
    const d = [0, 1, 2].map(i => F[i] * f + Rt[i] * (x - WW / 2) - U[i] * (y - HH / 2));
    const t = d[1] < 0 ? (base - eye[1]) / d[1] : 0;
    const c = t > 0 ? [0.13, 0.15, 0.08] : [0.45, 0.55, 0.68];
    for (let i = 0; i < 3; i++) img[(y * WW + x) * 3 + i] = tone(c[i]);
    if (t > 0) zb[y * WW + x] = 1 / (t * f);
  }
const P = i => {
  const p = [V[i * 14], V[i * 14 + 1], V[i * 14 + 2]];
  const q = sub(p, eye);
  return { q: [dot(q, Rt), dot(q, U), dot(q, F)], v: V.slice(i * 14, i * 14 + 14) };
};
const mix = (a, b, t) => ({ q: a.q.map((v, i) => v + (b.q[i] - v) * t), v: a.v.map((v, i) => v + (b.v[i] - v) * t) });
for (let t = 0; t < I.length; t += 3) {
  let poly = [P(I[t]), P(I[t + 1]), P(I[t + 2])];
  const cut = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % 3];
    if (a.q[2] > 0.3) cut.push(a);
    if (a.q[2] > 0.3 !== b.q[2] > 0.3) cut.push(mix(a, b, (0.3 - a.q[2]) / (b.q[2] - a.q[2])));
  });
  poly = cut;
  for (let k = 1; k + 1 < poly.length; k++) {
    const T = [poly[0], poly[k], poly[k + 1]];
    const s = T.map(p => [WW / 2 + (p.q[0] / p.q[2]) * f, HH / 2 - (p.q[1] / p.q[2]) * f, 1 / p.q[2]]);
    const ar = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[1][1] - s[0][1]) * (s[2][0] - s[0][0]);
    if (!ar) continue;
    const [x0, x1] = [Math.max(0, Math.floor(Math.min(...s.map(p => p[0])))), Math.min(WW - 1, Math.ceil(Math.max(...s.map(p => p[0]))))];
    const [y0, y1] = [Math.max(0, Math.floor(Math.min(...s.map(p => p[1])))), Math.min(HH - 1, Math.ceil(Math.max(...s.map(p => p[1]))))];
    const mat = T[0].v[11];
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const w0 = ((s[1][0] - x) * (s[2][1] - y) - (s[1][1] - y) * (s[2][0] - x)) / ar;
        const w1 = ((s[2][0] - x) * (s[0][1] - y) - (s[2][1] - y) * (s[0][0] - x)) / ar;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * s[0][2] + w1 * s[1][2] + w2 * s[2][2];
        const o = y * WW + x;
        if (z <= zb[o]) continue;
        zb[o] = z;
        const at = j => (w0 * s[0][2] * T[0].v[j] + w1 * s[1][2] * T[1].v[j] + w2 * s[2][2] * T[2].v[j]) / z;
        if (ar > 0) {
          img.set([255, 0, 255], o * 3);
          continue;
        }
        const n = [at(3), at(4), at(5)];
        let l = 0.42 + 0.12 * n[1] + 0.75 * Math.max(0, dot(n, sun));
        let c = [at(8), at(9), at(10)];
        const near = z > 1 / 90;
        if (mat === M.GLASS || mat === M.WINDOW || mat === M.TGLASS) [c, l] = [[0.07, 0.1, 0.13], 1 + n[1]];
        else if (near && mat === M.ROOF_METAL) l *= ((((at(6) / 2.4) * 4) % 1) + 1) % 1 < 0.16 ? 0.7 : 1;
        else if (near && mat === M.RUST) l *= (((at(7) / 0.38) % 1) + 1) % 1 < 0.05 ? 0.6 : 1;
        else if (near && mat === M.BRICK) l *= (((at(7) * 6) % 1) + 1) % 1 < 0.2 ? 0.85 : 1;
        else if (mat === M.MODERN) l *= (((at(6) / 1.6) % 1) + 1) % 1 > 0.3 && (((at(7) / 3.55) % 1) + 1) % 1 > 0.4 ? 0.3 : 1;
        for (let i = 0; i < 3; i++) img[o * 3 + i] = tone(c[i] * l * 1.25);
      }
  }
}
for (let o = 0; o < img.length; o += 3) if (img[o] === 255 && !img[o + 1] && img[o + 2] === 255) back++;
writeFileSync(out, png({ w: WW, h: HH, img }));
const nan = V.filter(v => !Number.isFinite(v)).length;
const r = DETAIL[it.id];
console.log(
  JSON.stringify({
    id: it.id,
    label: r?.label,
    style: r?.style,
    eave: r?.eave_m,
    roof: r?.roof_m,
    parts: r?.parts?.length,
    houses: list.length,
    triangles: tris,
    in_models: more,
    broken_numbers: nan,
    seen_from_behind: back,
  }),
);

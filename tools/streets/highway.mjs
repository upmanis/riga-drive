// What makes the road to the airport a main road: guard rails, lines at the edges of the carriageway, arrows for turning lanes,
// signs on beams over the road and speed limits.
// Where things stand comes from the map, data/strip-roads.json and data/strip-highway.json, whose note says what is measured. West of the city only.
import { readFileSync } from 'node:fs';
import { M } from '../geom.mjs';
import { S, drawn } from '../drawn.mjs';
import { roadW } from '../roads-width.mjs';
import { spans } from '../terrain.mjs';
import { guardRail } from './guardrail.mjs';
import { tall } from '../tall.mjs';

const { rails, signs, skip } = JSON.parse(readFileSync(new URL('../../data/strip-highway.json', import.meta.url)));
const STRIP = -984;
const WHITE = [0.8, 0.8, 0.78];
const ZINC = [0.4, 0.41, 0.41];
const MAIN = /^(trunk|primary|secondary|tertiary)(_link)?$/;
const EDGED = /^(trunk|primary|secondary)(_link)?$/;
/** texts on the boards → entries of src/signs.json */
const TEXT = { Ventspils: 'hw_ventspils', 'Lidosta "Rīga"': 'hw_lidosta', 'Jūrkalnes iela': 'hw_jurkalnes', centrs: 'hw_centrs' };

/** points along a line: [x, z, direction x, direction z], every `step` metres, from metre s0 to s1 */
function along(l, step, s0 = 0, s1 = 1e9) {
  const out = [];
  let s = 0;
  let next = s0;
  for (let i = 0; i + 1 < l.length; i++) {
    const [a, b] = [l[i], l[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.01) continue;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    for (; next <= Math.min(s + L, s1); next += step) out.push([a[0] + u[0] * (next - s), a[1] + u[1] * (next - s), ...u]);
    s += L;
  }
  return out;
}
const lengthOf = l => l.reduce((s, b, i) => (i ? s + Math.hypot(b[0] - l[i - 1][0], b[1] - l[i - 1][1]) : 0), 0);

/** tile: what the parts of a tile share, see buildTile in ../build-city.mjs; strip and levelOf: from markings.mjs */
export function highway(tile, strip, levelOf) {
  const { Wy, roads, pts, own, samp, sRoad, sBld, groundH, mesh, segs, circles, kind, addSeg } = tile;
  const main = roads.filter(w => MAIN.test(w.tags.highway) && w.tags.width && pts(w)[0]?.[0] < STRIP);
  if (!main.length) return;
  guardRails();
  main.forEach(edges);
  main.forEach(arrows);
  signs.forEach(overhead);
  limits();

  function guardRails() {
    const solid = (a, b) => {
      addSeg(a, b);
      kind(segs, tall(1, 0.75));
    };
    const left = new Set(skip);
    const mapped = [...Wy.values()].filter(w => /^(guard_rail|jersey_barrier)$/.test(w.tags.barrier || '') && !left.has(w.id)).map(w => pts(w));
    for (const l of [...rails, ...mapped]) {
      if (!l.length || l[0][0] > STRIP) continue;
      // piece by piece, because the road can change its side; never on the carriageway, and bridges have their own
      const p = along(l, 4);
      const end = l.at(-1);
      if (p.length && Math.hypot(end[0] - p.at(-1)[0], end[1] - p.at(-1)[1]) > 0.5) p.push([...end, 0, 0]);
      for (let i = 0; i + 1 < p.length; i++) {
        const [a, b] = [p[i], p[i + 1]];
        const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (!own(c)) continue;
        const blocked = q => spans(q[0], q[1]) || samp(sRoad, q[0], q[1]) > 0.35 || samp(sBld, q[0], q[1]) > -0.2;
        if ([a, b, c].some(blocked)) continue;
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const v = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
        const [r, s] = [2, -2].map(o => samp(sRoad, c[0] + v[0] * o, c[1] + v[1] * o));
        const both = r > -1.5 && s > -1.5;
        guardRail({ mesh, own, solid, height: groundH }, [a, b], { side: both ? 0 : r > s ? 1 : -1 });
      }
    }
  }

  /**
   * An unbroken line along each edge, where the road really ends: not across the mouths of side streets and ramps.
   * Between two carriageways without a gap both have one.
   */
  function edges(w) {
    if (!EDGED.test(w.tags.highway)) return;
    const l = pts(w);
    const half = roadW(w.tags) / 2;
    const p = along(l, 3);
    const { name, oneway } = w.tags;
    const twins = name && oneway === 'yes' ? main.filter(o => o !== w && o.tags.oneway === 'yes' && o.tags.name === name) : [];
    const other = twins.map(o => along(pts(o), 4));
    for (const side of [-1, 1]) {
      const at = (q, d) => [q[0] - q[3] * side * d, q[1] + q[2] * side * d];
      for (let i = 0; i + 1 < p.length; i++) {
        const [a, b] = [p[i], p[i + 1]];
        if (!own([a[0], a[1]]) && !own([b[0], b[1]])) continue;
        const c = at(a, half - 0.3);
        const [kerb, on] = levelOf(w, c);
        const [out] = levelOf(w, at(a, half + 0.7));
        const against = q => q[2] * a[2] + q[3] * a[3] < -0.9 && Math.hypot(q[0] - c[0], q[1] - c[1]) < half + 2.5;
        const facing = () => side < 0 && other.some(o => o.some(against));
        if (kerb < 0.05 || (out > 0.1 && !facing())) continue;
        strip(c, at(b, half - 0.3), 0.14, WHITE, M.MARKING, 0.012, on);
      }
    }
  }

  function arrows(w) {
    const lanes = (w.tags['turn:lanes'] || '').split('|');
    const l = pts(w);
    const L = lengthOf(l);
    if (!w.tags['turn:lanes'] || w.tags.oneway !== 'yes' || L < 18) return;
    const W = roadW(w.tags) - 0.7;
    for (const back of [9, 32, 55]) {
      const [q] = along(l, 1e9, L - back);
      if (back > L - 6 || !q) continue;
      lanes.forEach((t, k) => {
        const d = -W / 2 + (W * (k + 0.5)) / lanes.length;
        const P = (s, o) => [q[0] + q[2] * s - q[3] * (d + o), q[1] + q[3] * s + q[2] * (d + o)];
        const [kerb, on] = levelOf(w, P(0, 0));
        if (kerb < 0.8 || !own(P(0, 0))) return;
        const band = (a, b, width) => strip(P(...a), P(...b), width, WHITE, M.MARKING, 0.012, on);
        const head = ([s, o], [ds, dO]) => {
          const n = 12;
          const step = 1.5 / n;
          const at = i => [s + ds * i * step, o + dO * i * step];
          for (let i = 0; i < n; i++) band(at(i), at(i + 1), 0.9 * (1 - (i + 0.5) / n));
        };
        const ways = t.split(';').filter(x => /through|left|right/.test(x) && !/merge/.test(x));
        if (!ways.length) return;
        band([-2.4, 0], [0.2, 0], 0.16);
        for (const way of ways) {
          if (/through/.test(way)) {
            band([0.2, 0], [1.2, 0], 0.16);
            head([1.2, 0], [1, 0]);
            continue;
          }
          const g = /right/.test(way) ? 1 : -1;
          band([0.14, 0], [0.65, g * 0.42], 0.16);
          head([0.6, g * 0.4], [0.35, g * 0.94]);
        }
      });
    }
  }

  /** a text of src/signs.json that lies on its side in the picture; u along the line and v up, both 0 to 1 */
  function letters(id, corners, blank) {
    const r = S[id];
    const uv = ([u, v]) => [(r[0] + r[2] * v) / 2048, (r[1] + r[3] * u) / 2048];
    const from = blank ? [0, 1, 2, 3].map(() => [0.01, 0.5]) : [[0, 0.02], [1, 0.02], [1, 0.98], [0, 0.98]];
    mesh.quad(...corners, from.map(uv), drawn(r), M.SIGNTEX, [0, 0.05, 0, 0]);
  }

  function overhead({ beam, face: n, y: [low, high], legs, boards }) {
    const mid = [(beam[0][0] + beam[1][0]) / 2, (beam[0][1] + beam[1][1]) / 2];
    if (!own(mid)) return;
    const N = Math.hypot(...n);
    const r = [n[1] / N, -n[0] / N]; // to the right of a driver who reads it
    const W = Math.hypot(beam[1][0] - beam[0][0], beam[1][1] - beam[0][1]);
    const road = Math.max(...[-0.3, 0, 0.3].map(k => groundH(mid[0] + r[0] * W * k, mid[1] + r[1] * W * k)));
    /** u: metres to the right from the middle, y over the road, d towards the driver */
    const P = (u, y, d) => [mid[0] + r[0] * u + (n[0] / N) * d, road + y, mid[1] + r[1] * u + (n[1] / N) * d];
    const post = u => {
      const p = P(u, 0, -0.35);
      const g = groundH(p[0], p[2]);
      mesh.lathe([p[0], g, p[2]], [[0.17, -0.3], [0.17, 0.4], [0.14, 0.45], [0.12, road + high - g]], 12, ZINC, M.METAL);
      circles.push(p[0], p[2], 0.17);
      kind(circles, 0);
    };
    const inRoad = u => samp(sRoad, P(u, 0, 0)[0], P(u, 0, 0)[2]);
    if (legs === 2) [-W / 2, W / 2].forEach(post);
    else post(inRoad(-W / 2) < inRoad(W / 2) ? -W / 2 : W / 2);
    // a lattice beam behind the boards
    const [h0, h1] = [low + (high - low) * 0.25, high - 0.12];
    for (const h of [h0, h1]) mesh.tube(P(-W / 2, h, -0.3), P(W / 2, h, -0.3), 0.06, 0.06, 6, ZINC, M.METAL);
    const bays = Math.round(W / 1.2);
    for (let k = 0; k < bays; k++) {
      const [a, b] = [k, k + 1].map(i => -W / 2 + (W * i) / bays);
      mesh.tube(P(a, k % 2 ? h1 : h0, -0.3), P(b, k % 2 ? h0 : h1, -0.3), 0.03, 0.03, 4, ZINC, M.METAL);
    }
    // boards share the beam by the length of their texts
    const H = high - low;
    const long = boards.map(([, ...t]) => Math.max(...t.map(x => S[TEXT[x]][3] / 42)));
    const lines = Math.max(...boards.map(b => b.length - 1));
    const ARROW = Math.min(1.1, W * 0.13);
    const big = ARROW / 1.1;
    const size = Math.min(0.55, (H - 0.24) / lines, (W - boards.length * (ARROW + 0.35)) / long.reduce((s, v) => s + v, 0));
    const wide = long.map(v => v * size + ARROW + 0.2);
    const gap = (W - wide.reduce((s, v) => s + v, 0)) / (boards.length + 1);
    let u = -W / 2 + gap;
    boards.forEach(([way, ...texts], k) => {
      const [a, b] = [u, u + wide[k]];
      u = b + gap;
      const id = TEXT[texts[0]];
      const quad = (u0, y0, u1, y1, d) => [P(u0, y0, d), P(u1, y0, d), P(u1, y1, d), P(u0, y1, d)];
      mesh.quad(...quad(a, low, b, high, 0), null, WHITE, M.PAINT, [0, 0, 0, 0]);
      letters(id, quad(a + 0.05, low + 0.05, b - 0.05, high - 0.05, 0.006), true);
      const [p, q, s, t] = quad(a, low, b, high, -0.03);
      mesh.quad(q, p, t, s, null, ZINC, M.METAL);
      const right = way === 'right';
      const x0 = right ? a + 0.12 : a + ARROW + 0.12;
      texts.forEach((text, i) => {
        const y = low + (H * (texts.length - i - 0.5)) / texts.length;
        const lengthT = (S[TEXT[text]][3] / 42) * size;
        letters(TEXT[text], quad(x0, y - size / 2, x0 + lengthT, y + size / 2, 0.012));
      });
      // the arrow
      const c = right ? b - ARROW / 2 - 0.05 : a + ARROW / 2 + 0.05;
      const m = (low + high) / 2;
      const turn = right ? Math.PI / 4 : 0;
      const A = (x, y) => P(c + big * (x * Math.cos(turn) + y * Math.sin(turn)), m + big * (y * Math.cos(turn) - x * Math.sin(turn)), 0.012);
      mesh.quad(A(-0.06, -0.42), A(0.06, -0.42), A(0.06, 0.1), A(-0.06, 0.1), null, WHITE, M.PAINT);
      mesh.quad(A(-0.24, 0.08), A(0.24, 0.08), A(0, 0.44), A(0, 0.44), null, WHITE, M.PAINT);
    });
  }

  /** A round sign where the limit changes, at the right of the road. The limits come from the map, that a sign stands at that place is a guess. */
  function limits() {
    const at = new Map();
    for (const w of main) for (const n of [w.nodes[0], w.nodes.at(-1)]) at.set(n, [...(at.get(n) || []), w]);
    const done = [];
    for (const w of [...main].sort((a, b) => a.id - b.id)) {
      const v = w.tags.maxspeed;
      const id = 'rs_limit' + v;
      if (!v || !(id in S)) continue;
      const l = pts(w);
      if (lengthOf(l) < 40) continue;
      for (const back of w.tags.oneway === 'yes' ? [false] : [false, true]) {
        const n = back ? w.nodes.at(-1) : w.nodes[0];
        const from = at.get(n).filter(o => o !== w && o.tags.maxspeed && (o.tags.oneway !== 'yes' || o.nodes.at(-1) === n));
        if (!from.length || from.some(o => o.tags.maxspeed === v)) continue;
        const [q] = along(back ? [...l].reverse() : l, 1e9, 12);
        const d = roadW(w.tags) / 2 + 0.9;
        const p = [q[0] - q[3] * d, q[1] + q[2] * d];
        if (samp(sRoad, ...p) > -0.4 || samp(sBld, ...p) > -0.6 || spans(...p)) continue;
        if (done.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < 50)) continue;
        done.push(p);
        if (own(p)) disc(id, p, [-q[2], -q[3]]);
      }
    }
  }
  function disc(id, [x, z], n) {
    const y = groundH(x, z);
    const R = 0.35;
    const h = y + 2.5;
    mesh.tube([x, y, z], [x, h + 0.4, z], 0.035, 0.035, 6, ZINC, M.METAL);
    const s = S[id];
    const r = [n[1], -n[0]];
    const P = (a, b, d) => [x + r[0] * a * R + n[0] * d, h + b * R, z + r[1] * a * R + n[1] * d];
    const uv = (a, b) => [(s[0] + (0.5 + a / 2) * s[2]) / 2048, (s[1] + (0.5 - b / 2) * s[3]) / 2048];
    const K = 16;
    const ring = Array.from({ length: K }, (_, k) => [Math.cos((k / K) * 2 * Math.PI), Math.sin((k / K) * 2 * Math.PI)]);
    for (const [d, g, mat, col] of [[0.05, 1, M.SIGNTEX, drawn(s)], [0.045, -1, M.METAL, ZINC]]) {
      const N = [n[0] * g, 0, n[1] * g];
      const c = mesh.vert(P(0, 0, d), N, uv(0, 0), col, mat, [0, 0.05, 0, 0]);
      const e = ring.map(([a, b]) => mesh.vert(P(a, b, d), N, uv(a * 0.97, b * 0.97), col, mat, [0, 0.05, 0, 0]));
      e.forEach((v, k) => (g > 0 ? mesh.tri(c, v, e[(k + 1) % K]) : mesh.tri(c, e[(k + 1) % K], v)));
    }
    circles.push(x, z, 0.05);
    kind(circles, 1);
  }
}

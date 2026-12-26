// Puts right what the laser scan of 2016 got wrong in the ground: a building pit that has been closed since, and roads over covered footpaths, whose
// floor it took for the road.
// The places are in data/ground-repairs.json:
//   { what: 'pit', box: [x0, z0, x1, z1], under }: ground lower than `under` in this box is filled up from what lies around it
//   { what: 'road', line: [[x, z, height or null], …], left, right }: a road that runs evenly between the heights given, so many metres to both sides
//   of the line, seen along it
// tools/fetch-terrain.mjs mends the ground before it writes it. After a change of the list alone, `node tools/mend-ground.mjs` mends data/terrain.bin as
// it is, without the scan.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const LIST = JSON.parse(readFileSync(new URL('../data/ground-repairs.json', import.meta.url), 'utf8'));
/** how steeply the ground beside a mended road goes down, m per m, and the most it is brought up for that */
const BANK = 0.35,
  MOST = 1.4;

/** T: heights in metres, one per metre, W x D of them from X, Z; low: what lies under bridges, NONE elsewhere.
 * T is changed, `low` stays. Returns how many heights changed. */
export function mend({ T, X, Z, W, D }) {
  const was = T.slice();
  for (const r of LIST) (r.what === 'pit' ? pit : road)(r);
  return T.reduce((n, h, q) => n + (Math.abs(h - was[q]) > 0.02), 0);

  function pit({ box: [x0, z0, x1, z1], under }) {
    const open = new Set(),
      bad = (x, z) => T[(z - Z) * W + x - X] < under;
    // with a metre around it, where the heights are a mixture of both
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) if ([-1, 0, 1].some(a => [-1, 0, 1].some(b => bad(x + a, z + b)))) open.add((z - Z) * W + x - X);
    for (const q of open) T[q] = under;
    for (let n = 0; n < 3000; n++) for (const q of open) T[q] = (T[q - 1] + T[q + 1] + T[q - W] + T[q + W]) / 4;
  }
  function road({ line, left, right }) {
    const S = [0];
    for (let i = 1; i < line.length; i++) S.push(S[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const known = line.map((p, i) => [S[i], p[2]]).filter(k => k[1] != null);
    const height = s => {
      const i = Math.max(1, known.findIndex(k => k[0] >= s)),
        [a, b] = [known[i - 1], known[i]];
      return a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]);
    };
    const far = Math.max(left, right) + MOST / BANK,
      xs = line.map(p => p[0]),
      zs = line.map(p => p[1]);
    for (let z = Math.ceil(Math.min(...zs) - far); z <= Math.max(...zs) + far; z++)
      for (let x = Math.ceil(Math.min(...xs) - far); x <= Math.max(...xs) + far; x++) {
        let best;
        for (let i = 1; i < line.length; i++) {
          const [p, q] = [line[i - 1], line[i]],
            L = S[i] - S[i - 1],
            u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L],
            along = (x - p[0]) * u[0] + (z - p[1]) * u[1];
          if ((i === 1 && along < 0) || (i === line.length - 1 && along > L)) continue;
          const s = Math.min(L, Math.max(0, along)),
            d = Math.hypot(x - p[0] - u[0] * s, z - p[1] - u[1] * s);
          if (!best || d < best.d) best = { d, s: S[i - 1] + s, out: (z - p[1]) * u[0] - (x - p[0]) * u[1] > 0 ? right : left };
        }
        if (!best) continue;
        const q = (z - Z) * W + x - X,
          past = best.d - best.out,
          h = height(best.s);
        if (past <= 0) T[q] = h;
        else if (h - BANK * past > T[q] && h - T[q] < MOST) T[q] = h - BANK * past;
      }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { CITY, UNIT, repack } = await import('./terrain.mjs');
  const T = Float64Array.from(CITY.ground(), v => v / UNIT),
    n = mend({ T, X: CITY.x, Z: CITY.z, W: CITY.w, D: CITY.h });
  writeFileSync(new URL('../data/terrain.bin', import.meta.url), deflateRawSync(repack(T), { level: 9 }));
  console.log('ground mended', n, 'm²');
}

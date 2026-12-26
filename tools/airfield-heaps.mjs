// What the laser scan took for ground on the airfield but is not: heaps of earth from the building of the southern apron,
// and parts of aircraft and jet bridges.
const REACH = 24; // metres: anything narrower than twice this that stands up from the ground around it is no ground
const RISE = 1.2; // metres it must stand up to count: the low banks along the fence are real
const FOOT = 4; // metres around it that go with it, the foot of its slope

/** the lowest (sign 1) or highest (sign -1) value within r of each cell, along x and then along z */
function spread(T, w, h, r, sign) {
  let from = T;
  for (const [step, n, lines, jump] of [[1, w, h, w], [w, h, w, 1]]) {
    const to = new Float64Array(T.length);
    const line = new Int32Array(n);
    for (let l = 0; l < lines; l++) {
      let head = 0;
      let tail = 0;
      const v = i => from[l * jump + i * step] * sign;
      for (let i = 0; i < n + r; i++) {
        if (i < n) {
          while (tail > head && v(line[tail - 1]) >= v(i)) tail--;
          line[tail++] = i;
        }
        if (i < r) continue;
        while (line[head] < i - 2 * r) head++;
        to[l * jump + (i - r) * step] = v(line[head]) * sign;
      }
    }
    from = to;
  }
  return from;
}
/** Cells of the grid T (w wide, h deep, only ok ones are known) that lie on such a heap; on: which cells are airfield. Slopes stay, however long. */
export function heaps(T, ok, on, w, h) {
  if (!on.includes(1)) return [];
  const known = T.map((v, q) => (ok[q] ? v : Infinity));
  const low = spread(known, w, h, REACH, 1).map(v => (v === Infinity ? -Infinity : v));
  const base = spread(low, w, h, REACH, -1);
  const up = Float64Array.from(T, (v, q) => (on[q] && ok[q] && v - base[q] > RISE ? 1 : 0));
  const wide = spread(up, w, h, FOOT, -1);
  const out = [];
  wide.forEach((v, q) => v && on[q] && out.push(q));
  console.log('heaps taken off the airfield', out.length, 'm²');
  return out;
}

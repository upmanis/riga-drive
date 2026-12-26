// The laser scan of 2016 is older than some roads: a new road crosses a ditch, a bank or a kerb that the scan still shows, and a car would hit a step.
// Where the height along the middle of a road jumps, the road is laid straight across from FAR metres before to FAR metres behind it, and the ground beside it meets it.

const JUMP = .15 /* metres of height within one metre of road */, FAR = 7, SIDE = 3;

/**
 * T: the ground, changed. X, Z, W, D: the grid. lines: { l: points, w: width } of roads that are neither on a bridge nor in a tunnel.
 * keep(q): is this point on a deck, below one or in water? Nothing near such a point is changed.
 */
export function evenSteps({ T, X, Z, W, D, lines, keep }) {
  const was = T.slice();
  const done = new Map();
  const at = (x, z) => {
    const i = Math.round(x - X), j = Math.round(z - Z);
    return i < 0 || j < 0 || i >= W || j >= D ? -1 : j * W + i;
  };
  for (const { l, w } of lines) {
    const P = [];
    for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < L; s++) P.push([a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]);
    }
    const Q = P.map(p => at(...p));
    const bad = new Set();
    for (let i = 1; i < P.length; i++) {
      if (Q[i] < 0 || Q[i - 1] < 0 || Math.abs(was[Q[i]] - was[Q[i - 1]]) < JUMP) continue;
      const [from, to] = [Math.max(0, i - 1 - FAR), Math.min(P.length - 1, i + FAR)];
      let free = true;
      for (let k = from; k <= to && free; k++) free = Q[k] >= 0 && !keep(Q[k]);
      if (free) for (let k = from; k <= to; k++) bad.add(k);
    }
    const list = [...bad].sort((a, b) => a - b);
    for (let n = 0; n < list.length;) {
      let m = n;
      while (list[m + 1] === list[m] + 1) m++;
      lay(P, Q, list[n], list[m], w / 2);
      n = m + 1;
    }
  }
  /** one stretch of road, straight from end to end */
  function lay(P, Q, from, to, half) {
    const [y0, y1] = [was[Q[from]], was[Q[to]]], R = Math.ceil(half + SIDE);
    for (let k = from; k <= to; k++) {
      const y = y0 + (y1 - y0) * (k - from) / (to - from || 1);
      for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
        const q = at(P[k][0] + a, P[k][1] + b);
        if (q < 0 || keep(q)) continue;
        const d = Math.hypot(X + q % W - P[k][0], Z + Math.floor(q / W) - P[k][1]);
        if (d > half + SIDE) continue;
        const old = done.get(q);
        if (!old || d < old.d) done.set(q, { d, y, share: Math.min(1, (half + SIDE - d) / SIDE) });
      }
    }
  }
  for (const [q, { y, share }] of done) T[q] += (y - T[q]) * share;
  return done.size;
}

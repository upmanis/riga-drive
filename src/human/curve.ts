import { clamp } from '../math';
export const ease = (t: number) => t * t * (3 - 2 * t);
/** Smooth curve through the rows of a table whose first column rises. */
export const curve = (t: number[][]) => (x: number) => {
  let k = 0;
  while (k < t.length - 2 && x > t[k + 1][0]) k++;
  const a = t[k],
    b = t[k + 1],
    h = b[0] - a[0],
    u = clamp((x - a[0]) / h, 0, 1),
    p = t[k - 1] ?? a,
    q = t[k + 2] ?? b;
  return a.slice(1).map((v, j) => {
    const w = b[j + 1],
      m = p === a ? w - v : ((w - p[j + 1]) / (b[0] - p[0])) * h,
      n = q === b ? w - v : ((q[j + 1] - v) / (q[0] - a[0])) * h;
    return v + u * (m + u * (3 * (w - v) - 2 * m - n + u * (2 * (v - w) + m + n)));
  });
};

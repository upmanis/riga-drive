// Outlines for openings and gables. Every shape is described twice: lo/hi give the bottom and top edge at a position t (-1 left, 1 right),
// used to cut the wall into thin vertical slices; path is the visible outline, clockwise from bottom left, used for frames and surrounds.
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), circ = t => Math.sqrt(Math.max(0, 1 - t * t));
const cosines = n => Array.from({ length: n + 1 }, (_, i) => -Math.cos(i / n * Math.PI));
export function outline(shape, w, h, arch = 0) {
  const r = w / 2, stem = .6; let lo = () => 0, hi = () => h, ts = [-1, 1], closed = false, jumps = [];
  if (shape === 'round' || shape === 'oval') { lo = t => h / 2 * (1 - circ(t)); hi = t => h / 2 * (1 + circ(t)); ts = cosines(20); closed = true; }
  else if (shape === 'horseshoe') { const R = Math.min(r, h / 2), c = h - R; lo = t => Math.abs(t) < stem ? 0 : c - R * circ(t); hi = t => c + R * circ(t); ts = [...cosines(18), -stem, stem]; jumps = [stem]; }
  else if (shape === 'tee') { lo = t => Math.abs(t) < .5 ? 0 : h * .68; ts = [-1, -.5, .5, 1]; jumps = [.5]; }
  else if (shape === 'pointed') { const p = Math.min(r * 1.73, h * .7); hi = t => h - p + p * Math.sqrt(Math.max(0, 1 - ((1 + Math.abs(t)) / 2) ** 2)) / .866; ts = cosines(14); }
  else if (shape === 'clipped') { const k = Math.min(r * .45, h * .4); hi = t => h - k * Math.max(0, (Math.abs(t) - .55) / .45); ts = [-1, -.55, .55, 1]; }
  else if (arch > .01) { const p = Math.min(arch * r, h * .75); hi = t => h - p + p * circ(t); ts = cosines(arch > .5 ? 16 : 10); }
  ts = [...new Set(ts.map(t => +t.toFixed(5)))].sort((a, b) => a - b);
  const E = 1e-6, path = [];
  if (closed) { for (const t of ts) path.push([t * r, hi(t)]); for (const t of ts.slice(1).reverse()) path.push([t * r, lo(t)]); path.push(path[0]); }
  else { const j = jumps[0]; if (j) { path.push([-j * r, 0]); for (const t of ts.filter(t => t <= -j).reverse()) path.push([t * r, lo(t - E < -1 ? -1 : t - E)]); } else path.push([-r, 0]);
    for (const t of ts) path.push([t * r, hi(t)]); if (j) { for (const t of ts.filter(t => t >= j).reverse()) path.push([t * r, lo(t + E > 1 ? 1 : t + E)]); path.push([j * r, 0]); } else path.push([r, 0]); }
  return { lo, hi, ts, jumps, closed, path: path.filter((p, i) => !i || Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) > 1e-4) };
}
export function gableProfile(shape) {
  const S = { triangle: [a => 1 - a, [-1, 0, 1]], round: [circ, cosines(20)], square: [() => 1, [-1, 1]], clipped: [a => Math.min(1, (1 - a) / .55), [-1, -.45, .45, 1]],
    stepped: [a => a > .8 ? .3 : a > .52 ? .55 : a > .26 ? .8 : 1, [-1, -.8, -.52, -.26, .26, .52, .8, 1]], curved: [a => a > .62 ? .32 * (1 - a) / .38 + .08 : .4 + .6 * Math.max(0, Math.cos(a / .62 * Math.PI / 2)) ** .8, null],
    scroll: [a => a > .8 ? .22 * circ((a - .8) / .2 * .98) + .02 : a > .5 ? .22 + .33 * (1 - Math.sin((a - .5) / .3 * Math.PI / 2)) : .55 + .45 * circ(a / .5), null], bell: [a => .5 + .5 * Math.cos(a * Math.PI), null] }[shape] || [a => 1 - a, [-1, 0, 1]];
  return { f: t => cl(S[0](Math.min(1, Math.abs(t))), 0, 1), ts: S[1] || Array.from({ length: 29 }, (_, i) => -1 + i / 14) };
}

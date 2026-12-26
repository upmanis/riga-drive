// Footbridges whose ramps fold back beside each other. The map draws them as one line, and data/bridges.json gives the width.
/** The straight runs of such a line, cut where it turns by more than 60°; at a cut both runs go on for r metres, so that the landing between them is closed. */
export function runs(l, r) {
  const out = [];
  let run = [l[0]];
  const turn = i => {
    const a = Math.atan2(l[i][1] - l[i - 1][1], l[i][0] - l[i - 1][0]);
    const b = Math.atan2(l[i + 1][1] - l[i][1], l[i + 1][0] - l[i][0]);
    return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
  };
  const beyond = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [b[0] + ((b[0] - a[0]) / L) * r, b[1] + ((b[1] - a[1]) / L) * r];
  };
  for (let i = 1; i < l.length; i++) {
    if (i + 1 < l.length && turn(i) > Math.PI / 3) {
      run.push(beyond(run.at(-1), l[i]));
      out.push(run);
      run = [beyond(l[i + 1], l[i])];
    } else run.push(l[i]);
  }
  out.push(run);
  return out;
}

/**
 * Heights along such bridges: `heights` in data/bridges.json, for every way a list of [metres from its start, height of the deck]. The grid of the terrain is too coarse
 * to find them in the scan itself, or the bridge is newer than the scan. Gives a function: point → height, undefined where there is none of these bridges. Where one ramp passes over another, the upper one counts.
 */
export function deckHeights(spans, line) {
  const parts = [];
  for (const b of spans) {
    for (const [id, H] of Object.entries(b.heights || {})) {
      const l = line(+id);
      if (!l || l.length < 2) continue;
      let s = 0;
      for (let i = 0; i + 1 < l.length; i++) {
        const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]);
        parts.push({ a: l[i], b: l[i + 1], L, s, r: (b.width ?? 4) / 2, H });
        s += L;
      }
    }
  }
  const level = (H, s) => {
    let k = 0;
    while (k + 2 < H.length && H[k + 1][0] < s) k++;
    const [p, q] = [H[k], H[k + 1]];
    return p[1] + (q[1] - p[1]) * Math.min(1, Math.max(0, (s - p[0]) / (q[0] - p[0])));
  };
  return (x, z) => {
    let on, beside, dir;
    let far = 1.6;
    const near = [];
    for (const { a, b, L, s, r, H } of parts) {
      const t = Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (L * L || 1)));
      const d = Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - z) - r;
      if (d >= far) continue;
      const y = level(H, s + L * t);
      const u = [(b[0] - a[0]) / (L || 1), (b[1] - a[1]) / (L || 1)];
      if (d <= 0) {
        if (y > (on ?? -99)) [on, dir] = [y, u];
      } else {
        if (d < 0.5) near.push([y, u]);
        far = d;
        beside = y;
      }
    }
    // half a metre at the edge of a ramp belongs to a lower one right beside it, or the step between them would rise out of the lower one
    for (const [y, u] of near) if (dir && y < on && Math.abs(u[0] * dir[0] + u[1] * dir[1]) > 0.9) return y;
    return on ?? beside;
  };
}

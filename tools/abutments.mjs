// Where the land goes on level with the deck of a road bridge, the ground beside the deck and the first metres below it are brought up to the deck.
// The scan has few points there, so tools/fetch-terrain.mjs fills them in from the bed of the canal to the bank, which would leave a trench between the pavement and the bridge.
const NEXT = 2.3 /* metres below the deck that are filled: a square metre at the edge must not reach a lower point */, REACH = 6 /* so far beside it the heights are a guess */;
/** T: the ground, low: what lies under and beside road bridges, NONE elsewhere; both are changed. X, Z, W, D: the grid. rings: outlines of the decks. two(q), wet(q), street(q): is this point on such a deck, in water, on a street below? seen(q): height the scan measured there, if it did; low ground that was measured stays. Returns how many points changed. */
export function closeAbutments({ T, low, NONE, X, Z, W, D, rings, two, wet, street, seen = () => undefined }) {
  const at = (x, z) => { const i = Math.round(x - X), j = Math.round(z - Z); return i < 0 || j < 0 || i >= W || j >= D ? -1 : j * W + i; }, was = T.slice(), best = new Map();
  for (const r of rings) { let a = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; }); const s = Math.sign(a);
    r.forEach((p, i) => { const q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .05) return; const u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n = [u[1] * s, -u[0] * s];
      for (let z = Math.ceil(Math.min(p[1], q[1]) - REACH); z <= Math.max(p[1], q[1]) + REACH; z++) for (let x = Math.ceil(Math.min(p[0], q[0]) - REACH); x <= Math.max(p[0], q[0]) + REACH; x++) {
        const k = at(x, z); if (k < 0) continue; const t = Math.min(L, Math.max(0, (x - p[0]) * u[0] + (z - p[1]) * u[1])), e = [p[0] + u[0] * t, p[1] + u[1] * t], d = Math.hypot(x - e[0], z - e[1]), b = best.get(k); if (d > REACH || b && b.d <= d) continue; best.set(k, { d, e, n }); } }); }
  /** did the scan see low ground here or within 2 m: then this is a real way or ditch along the bridge */ const hollow = (k, y) => { for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = k + b * W + a; if (q >= 0 && q < T.length && !two(q) && y - (seen(q) ?? y) > 1) return true; } return false; };
  let count = 0; for (const [k, { d, e, n }] of best) {
    const inside = two(k); if (inside && (d > NEXT || street(k))) continue; const out = m => at(e[0] + n[0] * m, e[1] + n[1] * m), deck = out(-1.5), land = out(REACH), beyond = out(REACH + 1.5); if (deck < 0 || land < 0 || beyond < 0 || !two(deck)) continue;
    let free = !wet(k); for (let m = 1.5; m <= REACH + 1.5; m += 1.5) { const q = out(m); if (two(q) || wet(q)) free = false; } if (!free) continue; // another deck, or the bridge goes on over water
    const h = was[deck], far = Math.min(was[land], was[beyond]), w = Math.min(1, Math.max(0, (far - h + 1) / .6)); if (w <= 0) continue; // the bank beside a bridge stays as it is
    if (!inside) { const y = h + (Math.min(far, h + .3) - h) * d / REACH; if (hollow(k, y)) continue; if (y - T[k] > .05) { T[k] += (y - T[k]) * w; count++; } }
    if (low[k] !== NONE && T[k] > low[k]) { low[k] += (T[k] - low[k]) * w; count++; } }
  return count;
}

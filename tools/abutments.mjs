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
/** The same along every road that leaves a deck, in the direction of the road: where a deck is skew or meets another one, or the road goes down behind it, the way straight out from its edge tells nothing.
 * From the deck to the ground that meets the road again within 12 m, everything is filled up to the straight line between them. lines: { l: points, w: width, up: is this way on the bridge }. A street that comes out from under a deck stays low, as it finds no ground at the height of the deck. */
export function closeRoads({ T, low, NONE, X, Z, W, D, two, wet, lines }) {
  const at = (x, z) => { const i = Math.round(x - X), j = Math.round(z - Z); return i < 2 || j < 2 || i >= W - 2 || j >= D - 2 ? -1 : j * W + i; }, STEP = .5, FAR = 24, STEEP = .2, fill = new Map(), under = new Set(), road = new Set() /* filled for the road itself, not only for its pavement */, height = q => two(q) || low[q] === NONE ? T[q] : Math.min(T[q], low[q]);
  for (const { l, w, up } of lines) { if (l.length < 2) continue;
    const on = (a, b, m) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [b[0] + (b[0] - a[0]) / L * m, b[1] + (b[1] - a[1]) / L * m]; }, line = [on(l[1], l[0], 13), ...l, on(l.at(-2), l.at(-1), 13)], P = []; // a way often ends right at the edge of the deck
    for (let i = 0; i + 1 < line.length; i++) { const [a, b] = [line[i], line[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .01) continue; for (let s = 0; s < L; s += STEP) P.push([a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L, -(b[1] - a[1]) / L, (b[0] - a[0]) / L]); }
    /** the middle of the road leaves the deck near here; its edge alone may only hang over the side of a bridge */ const mid = P.map(p => at(p[0], p[1])), leaves = mid.map((q, i) => q >= 0 && mid[i + 1] >= 0 && two(q) !== two(mid[i + 1])), joint = i => { for (let k = -14; k <= 14; k++) if (leaves[i + k]) return true; return false; };
    /** Does the line only run along the edge of the deck here, a little outside it? Then the deck is beside it all the way, and nothing leaves the bridge. */
    const skims = (P, i, dir, end, o) => {
      for (const s of [-2, 2]) {
        let k = 1;
        const beside = p => at(p[0] + p[2] * (o + s), p[1] + p[3] * (o + s));
        while (k < end && P[i + dir * k] && two(beside(P[i + dir * k]))) k++;
        if (k >= end && end > 1) return true;
      }
      return false;
    };
    const side = w / 2 + 5 /* with its pavements */; for (let o = -side; o <= side; o += STEP) { const Q = P.map(p => at(p[0] + p[2] * o, p[1] + p[3] * o));
      for (const dir of [1, -1]) for (let i = 0; i < Q.length; i++) { const n = i + dir; if (n < 0 || n >= Q.length || Q[i] < 0 || Q[n] < 0 || !two(Q[i]) || two(Q[n]) || !joint(i)) continue;
        const from = T[Q[i]]; let best = -1e9, end = 0; for (let k = 1; k <= FAR; k++) { const q = Q[i + dir * k]; if (q === undefined || q < 0 || wet(q)) break; if (two(q) && !up) break; const s = (height(q) - from) / k; if (s >= best) { best = s; end = k; } if (two(q)) break; }
        if (!end || best < -STEEP * STEP) continue;
        if (skims(P, i, dir, end, o)) continue;
        for (let k = 1; k < end; k++) { const q = Q[i + dir * k], y = from + best * k; if (y > (fill.get(q) ?? -1e9)) fill.set(q, y); if (Math.abs(o) <= w / 2 + 1) road.add(q); }
        for (const [e, back] of [[i, -dir], [i + dir * end, dir]]) for (let k = 0; k <= 5; k++) { const q = Q[e + back * k]; if (q !== undefined && q >= 0 && two(q) && !wet(q)) under.add(q); } } } }
  /** Up to 13 m of the street that goes on from the end b of a piece that comes from a, the straightest one: the map often has a piece of its own for the few metres below a bridge. */
  const name = p => p[0].toFixed(2) + ' ' + p[1].toFixed(2), meet = new Map(); for (const o of lines) if (!o.up) o.l.forEach((p, i) => { const k = name(p); meet.set(k, [...meet.get(k) ?? [], [o.l, i]]); });
  const onward = (l, a, b, left = 13, seen = [l]) => { let best, most = .3; const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; for (const [o, i] of meet.get(name(b)) ?? []) if (!seen.includes(o)) for (const s of [1, -1]) { const q = o[i + s]; if (!q) continue; const e = Math.hypot(q[0] - b[0], q[1] - b[1]) || 1, c = ((b[0] - a[0]) * (q[0] - b[0]) + (b[1] - a[1]) * (q[1] - b[1])) / d / e; if (c > most) { most = c; best = [o, i, s]; } } if (!best) return [];
    const [o, i, s] = best, out = []; let from = b, last = a, k = i + s; for (; o[k] && left > 0; k += s) { const t = Math.hypot(o[k][0] - from[0], o[k][1] - from[1]) || 1e-6, m = Math.min(1, left / t); out.push([from[0] + (o[k][0] - from[0]) * m, from[1] + (o[k][1] - from[1]) * m]); left -= t; last = from; from = o[k]; } return left > 0 ? [...out, ...onward(o, last, from, left, [...seen, o])] : out; }; // over as many pieces as it takes
  const keep = new Set(); for (const { l: own, w, up } of lines) { if (up || own.length < 2) continue; const l = [...onward(own, own[1], own[0]).reverse(), ...own, ...onward(own, own.at(-2), own.at(-1))], P = []; for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += STEP) P.push([a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]); } // ways that go through below: low here and 12 m before and after
    const Q = P.map(p => at(...p)), H = Q.map(q => q < 0 ? 99 : low[q] === NONE ? T[q] : Math.min(T[q], low[q])); Q.forEach((q, i) => { const y = fill.get(q) ?? (under.has(q) ? T[q] : undefined); if (y === undefined) return; const beside = fill.has(q) && !road.has(q); /* a path of its own beside the ramp stays low too */ if (y - H[i] < (beside ? .6 : 2.2)) return; const ends = [H[i - 24], H[i + 24]].filter(h => h !== undefined); if (!ends.length || ends.some(h => h > y - (beside ? 1 : 2.6)) /* no room below: a road that goes down from the bridge */) return; const r = Math.ceil(w / 2 + .5); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.hypot(a, b) <= w / 2 + .5) keep.add(q + b * W + a); }); }
  let count = 0; for (const [q, y] of fill) { if (keep.has(q) || y - height(q) < .04) continue; T[q] = Math.max(T[q], y); if (low[q] !== NONE) low[q] = T[q]; count++; }
  for (const q of under) if (!keep.has(q) && low[q] !== NONE && low[q] < T[q]) { low[q] = T[q]; count++; }
  return count;
}

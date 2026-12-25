// Lanes for traffic and paths for people belong to the tile they begin in, so that the game only holds those around the car. Each file carries only its own piece:
//   lanes  a lane belongs to the tile it starts in; twentieths of a metre from the tile's corner; next[].to = [tiles east, tiles south, number of the lane in that tile]
//   walk   a stretch belongs to the tile its first point is in, with both of its points; decimetres from the tile's corner. The game joins stretches where their points are the same
// Two questions need the whole network: can a car go on for ever, and does a path lead anywhere. They are answered here from bare lists of links, without any geometry.
import { TILE, X0, Z0 } from './shared.mjs';
const local = (p, k, i, j) => p.map((v, q) => Math.round(v - (q % 2 ? Z0 + j * TILE : X0 + i * TILE) * k));
/** links: Map of lane → lanes that follow. Returns the largest set in which every lane can be reached from every other (Kosaraju), and the lanes that lead into it. */
export function strongest(links) {
  const next = new Map([...links].map(([l, n]) => [l, n.filter(q => links.has(q))])), prev = new Map([...links.keys()].map(l => [l, []])); for (const [l, n] of next) for (const q of n) prev.get(q).push(l);
  const seen = new Set(), order = []; for (const s of next.keys()) { if (seen.has(s)) continue; seen.add(s); const st = [[s, 0]]; while (st.length) { const top = st.at(-1), n = next.get(top[0])[top[1]++]; if (n === undefined) { order.push(top[0]); st.pop(); } else if (!seen.has(n)) { seen.add(n); st.push([n, 0]); } } }
  const done = new Set(); let best = []; for (const s of order.reverse()) { if (done.has(s)) continue; const set = [s]; done.add(s); for (let i = 0; i < set.length; i++) for (const q of prev.get(set[i])) if (!done.has(q)) { done.add(q); set.push(q); } if (set.length > best.length) best = set; } const use = new Set(best); for (const s of use) for (const q of prev.get(s)) use.add(q); /* and those that lead into it: nobody drives there, but cars that start there can always go on */ return use;
}
/** nets: Map of tile → { ends: the points that also other tiles may have, as [point, group], len: metres of each group }, where a group is what hangs together within one tile.
 *  Returns for each tile the groups that belong to a network longer than `least`, and the length of every network. */
export function networks(nets, least) {
  const up = new Map(), root = a => { while (up.get(a) !== a) { up.set(a, up.get(up.get(a))); a = up.get(a); } return a; }, at = new Map(), size = new Map(), out = new Map();
  for (const [k, { len }] of nets) len.forEach((_, g) => up.set(k + ':' + g, k + ':' + g));
  for (const [k, { ends }] of nets) for (const [p, g] of ends) { const o = at.get(p), me = k + ':' + g; if (o === undefined) at.set(p, me); else up.set(root(o), root(me)); }
  for (const [k, { len }] of nets) len.forEach((l, g) => { const r = root(k + ':' + g); size.set(r, (size.get(r) ?? 0) + l); });
  for (const [k, { len }] of nets) out.set(k, len.map((_, g) => g).filter(g => size.get(root(k + ':' + g)) > least)); return { keep: out, sizes: [...size.values()] };
}
/** lanes of tile i,j as the game reads them. at: lane → [i, j, number], for those lanes and the ones that follow them, if they are in the network */
export const cutLanes = (lanes, at, i, j) => lanes.filter(l => at[l.id]).map(({ id, next, p, ...l }) => ({ ...l, p: local(p, 20, i, j), next: next.filter(q => at[q.to]).map(({ to, turn, p }) => { const [a, b, n] = at[to]; return { to: [a - i, b - j, n], turn, p: local(p, 20, i, j) }; }) }));
export function cutWalk({ p, e, group }, keep, i, j) { const ok = new Set(keep), ids = new Map(), out = { p: [], e: [] }, at = n => { if (!ids.has(n)) { ids.set(n, ids.size); out.p.push(...local(p.slice(n * 2, n * 2 + 2), 10, i, j)); } return ids.get(n); }; for (let k = 0; k < e.length; k += 4) if (ok.has(group[e[k]])) out.e.push(at(e[k]), at(e[k + 1]), e[k + 2], e[k + 3]); return out; }

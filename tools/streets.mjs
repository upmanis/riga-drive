// Cuts the lanes for traffic and the paths for people by tile, so that the game only holds those around the car. Each file carries only its own piece:
//   lanes  a lane belongs to the tile it starts in; twentieths of a metre from the tile's corner; next[].to = [tiles east, tiles south, number of the lane in that tile]
//   walk   a stretch belongs to the tile its first point is in, with both of its points; decimetres from the tile's corner. The game joins stretches where their points are the same
export function splitStreets({ lanes, walk, origin: [X0, Z0], tile: T, size: [WX, WZ] }) {
  const out = new Map(), get = (i, j) => { const k = i + ',' + j; return out.get(k) ?? out.set(k, { lanes: [], walk: { p: [], e: [] } }).get(k); }, cell = (v, o, n) => Math.min(Math.ceil(n / T) - 1, Math.max(0, Math.floor((v - o) / T)));
  const home = lanes.map(l => { const i = cell(l.p[0] / 20, X0, WX), j = cell(l.p[1] / 20, Z0, WZ), n = get(i, j).lanes.push(l) - 1; return { i, j, n }; });
  const local = (p, k, i, j) => p.map((v, q) => Math.round(v - (q % 2 ? Z0 + j * T : X0 + i * T) * k));
  lanes.forEach((l, a) => { const { i, j, n } = home[a]; out.get(i + ',' + j).lanes[n] = { ...l, p: local(l.p, 20, i, j), next: l.next.map(q => { const h = home[q.to]; return { to: [h.i - i, h.j - j, h.n], turn: q.turn, p: local(q.p, 20, i, j) }; }) }; });
  const ids = new Map(); for (let k = 0; k < walk.e.length; k += 4) { const [a, b, half, f] = walk.e.slice(k, k + 4), i = cell(walk.p[a * 2] / 10, X0, WX), j = cell(walk.p[a * 2 + 1] / 10, Z0, WZ), w = get(i, j).walk, at = n => { const id = i + ',' + j + ':' + n; if (!ids.has(id)) { ids.set(id, w.p.length / 2); w.p.push(...local(walk.p.slice(n * 2, n * 2 + 2), 10, i, j)); } return ids.get(id); }; w.e.push(at(a), at(b), half, f); }
  return out;
}

// The whole map, and a quick way to get the piece of it that a tile needs.
import { NX, NZ, TILE, X0, Z0, has } from './shared.mjs'; import { readOsm } from './osm.mjs';
export const boxOf = l => { const b = [1e9, 1e9, -1e9, -1e9]; for (const p of l) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } return b; }, joined = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], wider = (b, m) => [b[0] - m, b[1] - m, b[2] + m, b[3] + m];
/** things sorted by where they are: add(box, id), and find(box) gives the ids whose boxes touch it */
class Places {
  constructor() { this.cells = new Map(); this.box = new Map(); }
  span(b) { return b.map((v, k) => Math.max(-1, Math.min(k % 2 ? NZ : NX, Math.floor((v - (k % 2 ? Z0 : X0)) / TILE)))); } // one more cell all around for what lies outside
  add(b, id) { this.box.set(id, b); const [x0, z0, x1, z1] = this.span(b); for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x + ',' + z, l = this.cells.get(k); if (l) l.push(id); else this.cells.set(k, [id]); } }
  find(b) { const out = new Set(), [x0, z0, x1, z1] = this.span(b); for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (const id of this.cells.get(x + ',' + z) ?? []) { const q = this.box.get(id); if (q[0] <= b[2] && q[2] >= b[0] && q[1] <= b[3] && q[3] >= b[1]) out.add(id); } return out; }
}
export class CityMap {
  constructor(osm) {
    this.osm = osm; Object.assign(this, readOsm(osm)); this.at = new Map(osm.map((e, i) => [e.type + e.id, i])); this.relOf = new Map(this.Rel.map(r => [r.id, r])); this.wayAt = new Places(); this.relAt = new Places(); this.nodeAt = new Places();
    for (const w of this.Wy.values()) this.wayAt.add(boxOf(this.pts(w)), w.id); for (const n of this.N.values()) this.nodeAt.add([...n.p, ...n.p], n.id);
    for (const r of this.Rel) this.relAt.add(r.members.filter(m => m.type === 'way' && this.wayAt.box.has(m.ref)).map(m => this.wayAt.box.get(m.ref)).reduce(joined, [1e9, 1e9, -1e9, -1e9]), r.id);
  }
  /** elements in the order of the map, with every point their ways need */
  pick(ways, rels = new Set(), nodes = new Set()) {
    for (const id of rels) for (const m of this.relOf.get(id).members) if (m.type === 'way' && this.Wy.has(m.ref)) ways.add(m.ref); for (const id of ways) for (const n of this.Wy.get(id).nodes) nodes.add(n);
    return [['node', nodes], ['way', ways], ['relation', rels]].flatMap(([t, ids]) => [...ids].map(id => this.at.get(t + id))).filter(i => i !== undefined).sort((a, b) => a - b).map(i => this.osm[i]);
  }
  /** everything in a box, and more ways by their numbers */ around(b, more = []) { return this.pick(new Set([...this.wayAt.find(b), ...more]), this.relAt.find(b), this.nodeAt.find(b)); }
  /** the ways in a box that a test lets through */ ways(b, test) { return [...this.wayAt.find(b)].map(id => this.Wy.get(id)).filter(test); }
}
/** The tiles that lines pass, `m` metres to either side. */
export function passed(lines, m, out = new Set()) {
  const c = (v, o, n) => Math.min(n - 1, Math.max(0, Math.floor((v - o) / TILE))); for (const l of lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 64)); for (let k = 0; k < n; k++) { const q = wider(boxOf([k, k + 1].map(t => [0, 1].map(j => a[j] + (b[j] - a[j]) * t / n))), m); for (let x = c(q[0], X0, NX); x <= c(q[2], X0, NX); x++) for (let z = c(q[1], Z0, NZ); z <= c(q[3], Z0, NZ); z++) if (has(x, z)) out.add(x + ',' + z); } } return out;
}

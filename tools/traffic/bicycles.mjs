// The bicycles that can be ridden: the two that stand in the streets (bikeMesh, also used in one piece by tools/street-models.mjs) and that of the couriers, each in parts that move.
// Same axes as the cars: metres, +z forwards, +x its left, the origin on the road midway between the axles. The game places the parts in src/cycle.ts.
import { Mesh, M, add } from '../geom.mjs';
import { bare, hand, head, pack, wheel as spokes, crank as arms } from './courier.mjs';
const STEEL = [.33, .34, .35];
const DARK = [.03, .032, .034];
const RUBBER = [.02, .02, .021];
/** takes the colour of the single thing */ const TINT = [1, 0, 0, 0];
/** Bicycle along z, front at +z, its middle between the wheels. town: step-through frame, mudguards, basket and upright bars; otherwise a sporty one with dropped bars */
/** mark(part, mesh): called when what follows belongs to another part, see cut() */
export function bikeMesh(town, lod = 0, mark = () => {}) {
  const m = new Mesh(), of = name => mark(name, m), W = [1, 1, 1], R = town ? .335 : .34, B = .54, n = lod ? 3 : 6, T = (a, b, r, c = W, mat = M.METAL, e = c === W ? TINT : undefined) => m.tube(a, b, r, r, n, c, mat, e), top = [0, town ? .84 : .85, .3], head = [0, .68, .36], bb = [0, .28, -.07], ax = z => [0, R, z];
  const ring = (z, r, w, c, mat, N, q, from = 0, to = 2 * Math.PI) => { for (let k = 0; k < N; k++) { const a = from + (to - from) * k / N, b = from + (to - from) * (k + 1) / N, p = t => [0, R + Math.sin(t) * r, z + Math.cos(t) * r]; m.tube(p(a), p(b + (b - a) * .12), w, w, q, c, mat); } }, disc = (x, y, z, r, c) => { for (const s of [-1, 1]) for (let k = 0; k < 14; k++) { const [a, b] = [k, k + s].map(q => q / 14 * 6.283), v = [[x, y, z], [x, y + Math.sin(b) * r, z + Math.cos(b) * r], [x, y + Math.sin(a) * r, z + Math.cos(a) * r]]; m.tri(...v.map(p => m.vert(p, [s, 0, 0], [0, 0], c, M.METAL))); } };
  for (const z of [B, -B]) { of(z > 0 ? 'wheel' : 'back'); ring(z, R - .018, town ? .02 : .014, RUBBER, M.RUBBER, lod ? 10 : 26, lod ? 3 : 6); if (!lod) { ring(z, R - .042, .008, STEEL, M.CHROME, 26, 4); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, s = k & 1 ? .02 : -.02; m.tube([s, R, z], [0, R + Math.sin(a) * (R - .045), z + Math.cos(a) * (R - .045)], .0016, .0016, 3, STEEL, M.CHROME); } m.tube([-.05, R, z], [.05, R, z], .014, .014, 8, STEEL, M.CHROME); } }
  of('frame'); T(bb, [0, .8, -.29], .016); T(bb, head, .019); if (town) T([0, .4, -.13], top, .017); else T([0, .79, -.285], top, .016); T(head, add(top, [0, .05, -.015]), .021); for (const s of [-1, 1]) { const o = p => [s * .045, p[1], p[2]]; T(o(bb), o(ax(-B)), .009); T([s * .02, town ? .62 : .76, -.265], o(ax(-B)), .008); of('bars'); T([s * .04, head[1] + .02, head[2] + .01], o(ax(B)), .011); of('frame'); }
  T([0, .8, -.29], [0, .93, -.325], .013, STEEL, M.CHROME); m.box([-.065, .93, -.45], [.13, .045, .13], RUBBER, M.RUBBER); m.box([-.025, .935, -.33], [.05, .035, .14], RUBBER, M.RUBBER); // saddle
  of('bars'); const h = town ? 1.06 : .97, z0 = .27; T(add(top, [0, .05, -.015]), [0, h, z0], .013, STEEL, M.CHROME);
  for (const s of [-1, 1]) if (town) { T([0, h, z0], [s * .2, h + .05, z0 + .03], .011, STEEL, M.CHROME); T([s * .2, h + .05, z0 + .03], [s * .28, h + .03, z0 - .13], .011, STEEL, M.CHROME); T([s * .275, h + .032, z0 - .08], [s * .285, h + .028, z0 - .19], .016, RUBBER, M.RUBBER); } else { T([0, h, z0], [s * .2, h, z0], .012, RUBBER, M.RUBBER); T([s * .2, h, z0], [s * .21, h - .01, z0 + .1], .014, RUBBER, M.RUBBER); T([s * .21, h - .01, z0 + .1], [s * .215, h - .1, z0 + .1], .014, RUBBER, M.RUBBER); T([s * .215, h - .1, z0 + .1], [s * .215, h - .13, z0], .014, RUBBER, M.RUBBER); }
  if (!lod) { of('crank'); disc(.058, .28, -.07, .092, DARK); of('back'); disc(.05, R, -B, .045, DARK); of('crank'); for (const s of [-1, 1]) { m.tube([s * .07, .28, -.07], [s * .08, .28 - s * .165, -.07 + s * .04], .009, .009, 5, STEEL, M.CHROME); m.box([s * .125 - .045, .27 - s * .165, -.1 + s * .04], [.09, .02, .06], RUBBER, M.RUBBER); } of('frame'); m.tube([.058, .37, -.07], [.058, R + .035, -B], .005, .005, 3, DARK, M.METAL); m.tube([.058, .19, -.07], [.058, R - .035, -B], .005, .005, 3, DARK, M.METAL); m.lathe([0, .28, -.07], [[0, -.03], [.03, 0], [0, .03]], 8, DARK, M.METAL); }
  if (town) { for (const z of [B, -B]) of(z > 0 ? 'bars' : 'frame'), ring(z, R + .025, .014, DARK, M.METAL, lod ? 4 : 10, lod ? 3 : 4, z > 0 ? .5 : .1, z > 0 ? 2.6 : 3.1); of('bars'); const c = [.05, .043, .035], x = .16, y = .8, z = .34; T([0, .83, .3], [0, .8, .46], .012, STEEL, M.CHROME); m.box([-x, y, z], [2 * x, .015, .25], c, M.METAL); for (const [o, s] of [[[-x, y, z], [.012, .2, .25]], [[x - .012, y, z], [.012, .2, .25]], [[-x, y, z], [2 * x, .2, .012]], [[-x, y, z + .238], [2 * x, .2, .012]]]) m.box(o, s, c, M.METAL); if (!lod) { of('frame'); m.box([-.06, .72, -.76], [.12, .015, .42], DARK, M.METAL); for (const q of [-.055, .055]) m.tube([q, .72, -.68], [q, R, -B], .005, .005, 4, DARK, M.METAL); } }
  if (!lod) { of('bars'); m.box([-.018, town ? .88 : h - .08, town ? .59 : z0 + .012], [.036, .036, .03], STEEL, M.CHROME); of('frame'); m.box([-.018, .74, -.3], [.036, .03, .022], [.2, .008, .008], M.RUBBER); } of(''); return m; }

/** The triangles of bikeMesh that belong to one part, moved so that `o` becomes the origin. */
function cut(town, part, o = [0, 0, 0]) {
  const out = new Mesh();
  let name = '';
  let from = 0;
  bikeMesh(town, 0, (next, m) => {
    if (name === part) {
      const at = new Map();
      for (const k of m.i.slice(from)) {
        if (!at.has(k)) {
          at.set(k, out.n);
          const v = m.v.slice(k * 14, k * 14 + 14);
          out.v.push(v[0] - o[0], v[1] - o[1], v[2] - o[2], ...v.slice(3));
        }
        out.i.push(at.get(k));
      }
    }
    name = next;
    from = m.i.length;
  });
  return out;
}
/** The leg it stands on, around its bolt, as it is when folded out. */
function leg([x, y, z]) {
  const m = new Mesh();
  const foot = [FOOT[0] - x, FOOT[1] - y, FOOT[2] - z];
  m.tube([-.03, 0, 0], [.012, 0, 0], .012, .012, 6, DARK, M.METAL);
  m.tube([.008, 0, 0], foot, .008, .007, 6, STEEL, M.CHROME);
  m.box([foot[0] - .012, foot[1], foot[2] - .02], [.03, .012, .045], RUBBER, M.RUBBER);
  return m;
}
/** where the leg meets the road, seen from the frame */ const FOOT = [.19, -.022, -.17];

/** `bike`, for the game: middle of the cranks [y, z], their length, how far out the pedals are, and the angle at which they are modelled (0: left one up); a place on the steering axis and its direction;
 *  where the rider's hips are [y, z]; top of the saddle [y, z]; the left grip; where the leg is bolted on */
const spec = (id, name, wheelR, axle, bike) => ({
  id,
  name,
  front: .9,
  rear: .9,
  axle,
  track: 0,
  width: .6,
  height: 1.1,
  wheelR,
  mass: 15,
  length: 1.8,
  parts: [['trh_', 1], ['trw_', 1], ['trb_', 1], ['trc_', 1], ['tri_', 1]],
  bike: { leg: [.045, .29, -.13], ...bike },
});
const street = (town, grip, hips) => {
  const R = town ? .335 : .34;
  const id = town ? 'bikeTown' : 'bikeSport';
  const turn = [0, .21, -.075];
  const l = Math.hypot(...turn);
  const SPEC = spec(id, town ? 'City bicycle' : 'Racing bicycle', R, .54, {
    hub: [.28, -.07],
    crank: .17,
    pedal: .125,
    lead: Math.atan2(.04, -.165),
    head: [[0, .68, .36], turn.map(v => v / l)],
    hips,
    saddle: [.975, -.385],
    grip,
  });
  return {
    SPEC,
    body: () => cut(town, 'frame'),
    PARTS: [
      ['trh_', () => cut(town, 'bars')],
      ['trw_', () => cut(town, 'wheel', [0, R, .54])],
      ['trb_', () => cut(town, 'back', [0, R, -.54])],
      ['trc_', () => cut(town, 'crank', [0, .28, -.07])],
      ['tri_', () => leg(SPEC.bike.leg)],
    ],
  };
};
const COURIER = spec('bikeCourier', 'Bicycle of a courier', .35, .53, {
  hub: [.29, -.1],
  crank: .165,
  pedal: .1,
  lead: 0,
  head: [[0, .9, .325], [0, .9521, -.306]],
  hips: [1.03, -.31],
  saddle: [.952, -.35],
  grip: [.26, 1.035, .303],
});
export const BICYCLES = [
  street(true, [.28, 1.09, .135], [1.05, -.36]),
  street(false, [.212, .965, .36], [1.05, -.36]),
  { SPEC: COURIER, body: bare.frame, PARTS: [['trh_', bare.bars], ['trw_', spokes], ['trb_', spokes], ['trc_', arms], ['tri_', () => leg(COURIER.bike.leg)]] },
  // a courier without his bicycle: the box on his back, and what he has under it that his riding self has in one piece with the frame. The rest of him is in courier.mjs
  { SPEC: { id: 'man', name: 'Courier on foot', front: .5, rear: .5, axle: .1, track: 0, width: .6, height: 1.86, wheelR: .35, mass: 80, length: 1, parts: [['trk_', 1], ['trg_', 2]] }, body: pack, PARTS: [['trk_', head], ['trg_', hand]] },
];

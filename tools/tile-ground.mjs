// The first step of the city build: map data around one tile -> its ground. Which places are road, grass, water, cobbles or building, and the surface with its kerbs and water.
// Houses are in tile-houses.mjs, everything on the streets in build-city.mjs; neither is built again if only the other changes. The ground is built again only for a change here.
import { M, norm } from './geom.mjs'; import { PLACE as PL } from './places.mjs'; import { CAR, cen } from './osm.mjs'; import { KERB, RES, WX, WZ, X0, Z0, heights, inside } from './shared.mjs'; import { roadW } from './roads-width.mjs'; import { landAround } from './around.mjs'; import { groundT, lowT, spans, waterLevel } from './terrain.mjs'; import { BRIDGES, bridgeOf, clip, deckTails, inRing } from './bridges.mjs'; import { inPoly } from './geom.mjs'; import { collect, plainMesh, readJob, rimT } from './tile-common.mjs';
import { tracksOf } from './tramway.mjs';
import { landColour } from './open-land.mjs';
import { codeCover, inStrip, paintCover, softEdge } from './cover.mjs';
import { AIR_EXT, concreteCode, nearAirfield, paintAirfield } from './airfield.mjs';
import { shore } from './streets/shore.mjs';
import { cutBeside } from './streets/retaining.mjs';
import { corners, exactEdge } from './streets/kerbline.mjs';
import { laidAlong } from './streets/laid.mjs';
const MON = PL.monument, SHORE = .3; /* so far beyond the edge of the water the ground ends */
/** job: see readJob. It may use only the job and the files that this one imports, or the cache would go stale. */
export function buildGround(job) {
const { Wy, areas, roads, pts, IX, IZ, GW, GH, gx, gz, FW, FH, samp, maskAt, decks, onDeck, waters, waterAt } = readJob(job);

// ---------- raster fields (0.25 m) ----------
const mask = () => new Uint8Array(GW * GH);
function fill(a, rings, v = 1) {
  let lo = 1e9, hi = -1e9; for (const p of rings[0]) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
  for (let y = Math.max(IZ, Math.ceil(gz(lo) - .5)); y <= Math.min(IZ + GH - 1, gz(hi)); y++) { const z = Z0 + (y + .5) / RES, xs = [];
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z)) xs.push(gx((r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]));
    xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) a.fill(v, (y - IZ) * GW + Math.max(0, Math.min(GW, Math.round(xs[k]) - IX)), (y - IZ) * GW + Math.max(0, Math.min(GW, Math.round(xs[k + 1]) - IX))); }
}
function stroke(a, line, w, v = 1, cap = true) {
  for (let i = 0; i + 1 < line.length; i++) { const [p, q] = [line[i], line[i + 1]], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d * w / 2, nz = (q[0] - p[0]) / d * w / 2;
    fill(a, [[[p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz]]], v); }
  const s = cap ? 0 : 1; for (let i = s; i < line.length - s; i++) { const c = line[i]; fill(a, [Array.from({ length: 20 }, (_, k) => [c[0] + Math.cos(k / 20 * 6.2832) * w / 2, c[1] + Math.sin(k / 20 * 6.2832) * w / 2])], v); }
}
const isSett = t => /sett|cobble/.test(t.surface || '');
const mRoad = mask(), mSett = mask(), mGrass = mask(), mWater = mask(), mBld = mask(), mBridge = mask(), mFoot = mask(), mDeck = mask(), mWet = mask(); /* mDeck: road bridges with a level below; mWet: water, also under them */ let mLow = null; /* roads under a bridge */
const isRail = a => BRIDGES[bridgeOf(a.key)]?.rail, tails = deckTails(roads, pts, decks), /** metres inside the deck of such a bridge */ deckIn = (x, z) => { let d = -1e9; for (const [a, b, r] of tails.discs) d = Math.max(d, r - Math.hypot(x - a, z - b)); for (const r of decks) d = Math.max(d, inRing(r, x, z)); return d; };
for (const r of decks) fill(mDeck, [r]); for (const [x, z, r] of tails.discs) fill(mDeck, [Array.from({ length: 20 }, (_, k) => [x + Math.cos(k / 10 * Math.PI) * r, z + Math.sin(k / 10 * Math.PI) * r])]);
for (const a of areas) { const t = a.tags;
  if (t.natural === 'water') { fill(mWater, a.rings); fill(mWet, a.rings); }
  else if (/grass|flowerbed|meadow/.test(t.landuse || '') || /grassland|scrub|shrubbery/.test(t.natural || '') || t.leisure === 'park' || t.leisure === 'garden') fill(mGrass, a.rings);
  if (t.man_made === 'bridge' && !isRail(a)) fill(mBridge, a.rings);
  if ((t.building && !['roof', 'no'].includes(t.building)) && t.historic !== 'monument' && !spans(...cen(a.rings[0]))) fill(mBld, a.rings);
  if (t.highway === 'pedestrian' || t.highway === 'footway' || t['area:highway'] || t.amenity === 'parking' && t.parking !== 'underground') { fill(mFoot, a.rings); if (isSett(t)) fill(mSett, a.rings); }
}
// Roads on a bridge and roads on the ground are drawn apart, and then joined again where nothing lies above anything else.
const layers = decks.length ? [[mRoad, mSett, mFoot], [mask(), mask(), mask()]] : [[mRoad, mSett, mFoot]];
for (const w of roads) { const t = w.tags, l = pts(w), [mRoad, mSett, mFoot] = layers[onDeck(t) && layers[1] ? 1 : 0]; if (l.length < 2 || t.tunnel) continue;
  if (CAR.has(t.highway)) { if (t.highway === 'living_street' || t.highway === 'service' && isSett(t)) { stroke(mSett, l, roadW(t)); stroke(mFoot, l, roadW(t)); } else { stroke(mRoad, l, roadW(t)); if (isSett(t)) stroke(mSett, l, roadW(t)); } if (t.bridge) stroke(mBridge, l, roadW(t) + 6, 1, false); }
  else if (/footway|path|pedestrian|cycleway|steps/.test(t.highway || '') && (t.surface !== 'wood' || t.bridge) /* the grass grows round boards */) { const W = +t.width || (t.highway === 'pedestrian' ? 5 : t.footway === 'crossing' ? 0 : 2.6); if (W) stroke(mFoot, l, W); if (t.bridge) stroke(mBridge, l, W + 1, 1, false); if (isSett(t) && W) stroke(mSett, l, W); }
}
// Where two streets meet the kerb goes round the corner, as far as houses leave room for it.
const arcs = corners(roads, pts, (x, z) => !maskAt(mBld, x, z));
for (const c of arcs) fill(mRoad, [c.poly]);
// Paths of asphalt or trodden gravel; everything else is paved.
const mPath = mask();
const loose = t => /asphalt|gravel|compacted|ground|dirt|earth|unpaved/.test(t.surface || '');
for (const own of [true, false]) {
  for (const w of roads) {
    if (!/footway|path|pedestrian|cycleway/.test(w.tags.highway || '') || w.tags.footway === 'crossing') continue;
    if ((loose(w.tags) && !(w.tags.highway === 'pedestrian' && /laukums|iela/.test(w.tags.name ?? ''))) /* squares are paved, whatever the map says */ !== own) continue;
    const l = pts(w);
    if (l.length > 1) stroke(mPath, l, (+w.tags.width || 2.6) + (own ? 4 : 1), own ? 1 : 0);
  }
}
/** The paving round the poster column by the Laima clock: an outline of OpenStreetMap relation 18689757, which data/osm.json lacks. */
const plaza = Wy.get(906335265);
if (plaza) fill(mFoot, [pts(plaza)]);
/** Beside the clock three paved outlines of the map do not quite meet, and a tuft of grass 3 m wide grew in the gap. */
if (plaza) stroke(mFoot, [[-85.2, 121.3], [-84.3, 120.2]], 4);
for (const [x, z, r] of [[0, 0, 17], [6.1, -7.1, 17]]) fill(mFoot, [Array.from({ length: 40 }, (_, k) => [MON[0] + x + Math.cos(k / 40 * 6.283) * r, MON[1] + z + Math.sin(k / 40 * 6.283) * r])]);
if (decks.length) { const beside = mask(), [ground, top] = layers; for (const [a, b, w] of tails.onward) stroke(top[0], [a, b], w); for (const r of decks) stroke(beside, [...r, r[0]], 7); mLow = mask();
  for (let i = 0; i < GW * GH; i++) { if (!mDeck[i] && !beside[i]) { if (top[0][i]) mRoad[i] = 1; if (top[1][i]) mSett[i] = 1; if (top[2][i]) mFoot[i] = 1; continue; }
    const x = X0 + (IX + i % GW + .5) / RES, z = Z0 + (IZ + (i / GW | 0) + .5) / RES, two = spans(x, z); if (!mDeck[i]) { if (two || lowT(x, z) !== undefined) mBridge[i] = 0; else ground.forEach((m, k) => { if (top[k][i]) m[i] = 1; }); continue; }
    if (two) { mLow[i] = mRoad[i]; ground.forEach((m, k) => m[i] = top[k][i]); mGrass[i] = 0; } else ground.forEach((m, k) => { if (top[k][i]) m[i] = 1; }); }
  for (let i = 0; i < GW * GH; i++) if (!mDeck[i] && beside[i] && mRoad[i]) mLow[i] = 1; /* the road goes on on both sides, so that its kerb is found under the edge */ if (!mLow.includes(1)) mLow = null; }
/** The boulevards of the centre are asphalt, whatever stands on the map beside them. */ const plain = (x, z) => x > -200 && x < 528 && z > -460 && z < 330;
for (let i = 0; i < GW * GH; i++) { if (mWet[i] && (mBld[i] || mBridge[i] && !mDeck[i] || mRoad[i] && !mDeck[i])) mWet[i] = 0; if (mWater[i] && (mBridge[i] || mBld[i])) mWater[i] = 0; if (mRoad[i]) { mWater[i] = 0; if (plain(X0 + (IX + i % GW + .5) / RES, Z0 + (IZ + (i / GW | 0) + .5) / RES)) mSett[i] = 0; /* the boulevards are asphalt */ } if (mBld[i]) mRoad[i] = 0; if (mRoad[i] || mFoot[i] || mBld[i] || mWater[i]) mGrass[i] = 0; }
/** Between and beside the rails the street is paved with setts. */ const paved = mask(); for (const l of tracksOf(Wy.values(), pts).values()) stroke(paved, l, 2.5); for (let i = 0; i < GW * GH; i++) if (paved[i] && mRoad[i]) mSett[i] = 1;
/** the strip to the airport: what its ground really is, see cover.mjs */
const cover = inStrip(job.tile) ? paintCover({ areas, roads, pts, decks, IX, IZ, GW, GH }, { mRoad, mSett, mGrass, mWater, mBld, mFoot, mBridge, mDeck }, { mask, fill, stroke, wide: roadW }) : null;
/** metres to the nearest retaining wall and the heights on both sides, see tools/streets/retaining.mjs */ const cutNear = cutBeside(job.core);
if (!cover) { // nobody paves a slope: ground steeper than 1 to 4 is a lawn, unless a street or a path runs over it or close by
  const ways = mask();
  for (let i = 0; i < GW * GH; i++) ways[i] = mRoad[i] || mFoot[i] ? 1 : 0;
  const far = edt(ways, 0), steep = new Map();
  /** how steep the ground of this square metre is, over 4 m */ const slope = (x, z) => {
    const k = x * 65536 + z;
    let v = steep.get(k);
    if (v !== undefined) return v;
    v = lowT(x, z) !== undefined ? 9 : Math.hypot(groundT(x + 2, z) - groundT(x - 2, z), groundT(x, z + 2) - groundT(x, z - 2)) / 4;
    steep.set(k, v);
    return v;
  };
  for (let i = 0; i < GW * GH; i++) {
    if (mGrass[i] || mRoad[i] || mFoot[i] || mBld[i] || mWater[i] || mBridge[i] || far[i] < (.6 * RES) ** 2) continue;
    const x = Math.round(X0 + (IX + i % GW + .5) / RES), z = Math.round(Z0 + (IZ + (i / GW | 0) + .5) / RES), v = slope(x, z), w = cutNear && cutNear(x, z);
    if (w ? w.d < 0 : v < 9 && v > .25) mGrass[i] = 1;
  }
}
const mStill = mask(); // the banks of the canal and of the ponds are green down to the water, wherever nothing else is on the map
for (const a of areas) if (a.tags.natural === 'water' && !/river|basin/.test(a.tags.water ?? '')) fill(mStill, a.rings);
if (!cover && mStill.includes(1)) {
  const far = edt(mStill, 0);
  for (let i = 0; i < GW * GH; i++) if (far[i] < (5 * RES) ** 2 && !(mRoad[i] || mFoot[i] || mBld[i] || mWater[i] || mBridge[i])) mGrass[i] = 1;
}
{ // the turf reaches in under the stone at the edge of the water
  const lawn = mGrass.includes(1) && mWater.includes(1) && edt(mGrass, 0);
  if (lawn) for (let i = 0; i < GW * GH; i++) if (mWater[i] && lawn[i] <= (.7 * RES) ** 2) mGrass[i] = 1;
}
function edt(src, inv) { // squared distance transform (Felzenszwalb)
  const INF = 1e9, f = new Float32Array(GW * GH), n = Math.max(GW, GH), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float32Array(n);
  for (let i = 0; i < f.length; i++) f[i] = (src[i] ? 1 : 0) ^ inv ? 0 : INF;
  const pass = (o, st, len) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 0; q < len; q++) g[q] = f[o + q * st];
    for (let q = 1; q < len; q++) { let s; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; f[o + q * st] = d * d + g[v[k]]; } };
  for (let y = 0; y < GH; y++) pass(y * GW, 1, GW); for (let x = 0; x < GW; x++) pass(x, GW, GH); return f;
}
function sdf(m) { if (!m.includes(1)) return new Float32Array(FW * FH).fill(-1e4); /* most tiles have no water or no cobbles */ const o = edt(m, 0), i = edt(m, 1), full = new Float32Array(GW * GH); for (let k = 0; k < full.length; k++) full[k] = (Math.sqrt(i[k]) - Math.sqrt(o[k])) / RES;
  const out = new Float32Array(FW * FH); for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { let s = 0, w = 0; for (let j = -1; j <= 2; j++) for (let k = -1; k <= 2; k++) { const X = x * 2 + k, Y = y * 2 + j; if (X < 0 || Y < 0 || X >= GW || Y >= GH) continue; const q = (j === 0 || j === 1 ? 3 : 1) * (k === 0 || k === 1 ? 3 : 1); s += full[Y * GW + X] * q; w += q; } out[y * FW + x] = s / w; } return smooth(smooth(out)); }
function smooth(a) { const o = new Float32Array(a.length), b = new Float32Array(a.length), K = [1, 4, 6, 4, 1]; for (const [src, dst, st] of [[a, b, 1], [b, o, FW]]) for (let i = 0; i < a.length; i++) { const x = i % FW, at = st === 1 ? x : (i - x) / FW, end = st === 1 ? FW : FH; let s = 0; for (let k = 0; k < 5; k++) s += src[i + (Math.min(end - 1, Math.max(0, at + k - 2)) - at) * st] * K[k]; dst[i] = s / 16; } return o; } // removes raster stair-steps so kerbs run smoothly
/** the airfield: road without kerbs all over, with grass on it where nothing is paved, see airfield.mjs */
const air = nearAirfield(X0 + IX / RES, Z0 + IZ / RES, GW / RES, GH / RES) ? [mask(), mask(), mask()] : null;
if (air) {
  paintAirfield(fill, ...air);
  for (let i = 0; i < GW * GH; i++) if (air[0][i]) { mSett[i] = mFoot[i] = 0; mRoad[i] = mBld[i] || mWater[i] ? 0 : 1; mGrass[i] = mRoad[i] && !air[1][i] ? 1 : 0; }
}
/** A strip of pavement less than a metre wide between two roads is road too, and a road does not end in a sliver narrower than that: nobody lays a kerb around either. odd: where this changed something */
const odd = mask(), plainStreets = !cover && !air; // in yards and on the airfield roads end otherwise
if (plainStreets) {
  const r = (.5 * RES) ** 2;
  const grown = Uint8Array.from(edt(mRoad, 0), d => +(d <= r));
  const shut = Uint8Array.from(edt(grown, 1), (d, i) => +(mRoad[i] || d > r && !mBld[i] && !mWater[i] && !mDeck[i] && !mBridge[i]));
  const core = Uint8Array.from(edt(shut, 1), d => +(d > r));
  const open = edt(core, 0);
  for (let i = 0; i < GW * GH; i++) {
    const on = +(shut[i] && (open[i] <= r || mDeck[i] || mBridge[i]));
    if (on === mRoad[i]) continue;
    mRoad[i] = on;
    if (on) mGrass[i] = 0;
    odd[i] = 1;
  }
}
if (plainStreets) { // a patch of road that no street leads to is a yard or a bay cut off from it: a kerb all round makes a pit of it
  const seen = mask(),
    least = 60 * RES * RES;
  for (let s = 0; s < GW * GH; s++) {
    if (!mRoad[s] || seen[s]) continue;
    const list = [s];
    let edge = false;
    seen[s] = 1;
    for (let k = 0; k < list.length; k++) {
      const q = list[k],
        x = q % GW,
        y = (q - x) / GW;
      if (!x || !y || x === GW - 1 || y === GH - 1) edge = true;
      for (const n of [x && q - 1, x < GW - 1 && q + 1, y && q - GW, y < GH - 1 && q + GW]) {
        if (!n || !mRoad[n] || seen[n]) continue;
        seen[n] = 1;
        list.push(n);
      }
    }
    if (edge || list.length > least) continue;
    for (const q of list) {
      if (mDeck[q] || mBridge[q]) continue;
      mRoad[q] = 0;
      odd[q] = 1;
    }
  }
}
const nearOdd = odd.includes(1) && edt(odd, 0);
const sRoad = sdf(mRoad), sGrass = sdf(mGrass), sWater = sdf(mWater), sSett = sdf(mSett), sBld = sdf(mBld), sWet = decks.length ? sdf(mWet) : sWater, sLow = mLow && sdf(mLow);
const sPath = sdf(mPath);
if (!air) { // near its edge the road is measured from the lines of the map, not from the raster
  const edge = exactEdge(roads, pts, arcs);
  for (let y = 0, k = 0; y < FH; y++) {
    for (let x = 0; x < FW; x++, k++) {
      if (Math.abs(sRoad[k]) > 2.5) continue;
      const e = edge(X0 + IX / RES + (x + .5) / 2, Z0 + IZ / RES + (y + .5) / 2);
      if (e === undefined) continue;
      const most = nearOdd && nearOdd[(y * 2 + 1) * GW + x * 2 + 1] < (1.5 * RES) ** 2 ? .3 : .55; // so far the raster may be off
      const t = Math.min(1, Math.max(0, (most - Math.abs(e - sRoad[k])) / .2)) * Math.min(1, 2.5 - Math.abs(sRoad[k]));
      sRoad[k] += (e - sRoad[k]) * t;
    }
  }
}
const sAir = air && sdf(air[0]), airAt = (x, z) => air !== null && samp(sAir, x, z) > -1.2;
if (air) { const c = sdf(air[2]); for (let i = 0; i < c.length; i++) if (sAir[i] > -1.2) sSett[i] = concreteCode(c[i]); }
const sStreet = cover && sdf(cover.mStreet), coded = cover && codeCover(sGrass, sSett, sdf(cover.mBare), sdf(cover.mSlab), i => sAir !== null && sAir[i] > -1.2);
/** Is this the middle of a yard? There the ground may be a little less exact than on a street. */ const inYard = (x, z) => cover !== null && samp(sStreet, x, z) < -2;
/** what the edge of a road is made of here */ const edgeOf = (x, z) => (cover && softEdge(samp(coded.grass, x, z)) ? M.GROUND : M.KERB);
const { smoothH: scanH } = heights(samp, sRoad);
const boxes = waters.map(a => ({ y: waterLevel(a.key), r: a.rings[0], pond: !/canal|river|moat|basin/.test(a.tags.water ?? ''), b: [0, 1].flatMap(k => [Math.min(...a.rings[0].map(p => p[k])), Math.max(...a.rings[0].map(p => p[k]))]) }));
/** the water that this place lies in or closest to */
const nearest = (x, z, top = 1e9) => {
  let best, d = -30;
  for (const w of boxes) {
    if (w.y > top || x < w.b[0] - 20 || x > w.b[1] + 20 || z < w.b[2] - 20 || z > w.b[3] + 20) continue;
    const q = inRing(w.r, x, z);
    if (q > d) { d = q; best = w; }
  }
  return best;
};
/** The height of the ground. Beside the low stone edge of a canal or river it starts BRINK over the water, a hand below the top of the stone, and rises evenly from there:
 *  one height per metre cannot follow the edge, and would leave bumps and holes behind it. */
const BRINK = .14, closest = new Map(), smoothH = (x, z) => {
  const h = scanH(x, z), s = SHORE - samp(sWet, x, z);
  if (s > 4 || s < -4 || lowT(x, z) !== undefined) return h;
  const cell = Math.round(x) * 65536 + Math.round(z);
  if (!closest.has(cell)) closest.set(cell, nearest(Math.round(x), Math.round(z)));
  const w = closest.get(cell);
  if (!w || w.pond) return h;
  const gx = samp(sWet, x + .6, z) - samp(sWet, x - .6, z), gz = samp(sWet, x, z + .6) - samp(sWet, x, z - .6), L = Math.hypot(gx, gz);
  const edge = (L > .1 ? scanH(x + gx / L * s, z + gz / L * s) : h) + KERB - w.y, t = Math.min(1, Math.max(0, (edge - .35) / .25));
  const m = Math.max(0, s - .15), y = w.y + BRINK - KERB;
  return t === 1 ? h : h * t + Math.max(y, Math.min(h, y + .45 * m + .05 * m * m)) * (1 - t);
};
/** the uv of the ground says which way its paving is laid */ const laid = laidAlong(roads, pts, areas);
const { mesh } = collect();

// ---------- ground: marching squares along kerbs, quadtree elsewhere ----------
/** every triangle of the ground near this tile, for layOf in tile-common.mjs; how: 0 by all squares it touches, 1 by its middle, 2 by its middle and under a bridge */
const tris = [], how = [], keep = (P, k) => { tris.push(...P[0], ...P[1], ...P[2]); how.push(k); };
{
  /** the nearest retaining wall, at whole metres */
  const beside = new Map(), wallAt = (x, z) => {
    const k = x * 65536 + z;
    if (!beside.has(k)) beside.set(k, cutNear(x, z));
    return beside.get(k);
  };
  const across = (x, z, f) => {
    const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j;
    return (f(i, j) * (1 - a) + (a && f(i + 1, j) * a)) * (1 - b) + (b && (f(i, j + 1) * (1 - a) + (a && f(i + 1, j + 1) * a)) * b);
  };
  /** the ground below and above a wall, each carried on under it */
  const under = ([x, z]) => across(x, z, (p, q) => (wallAt(p, q)?.d > 0 ? wallAt(p, q).lo : lowT(p, q) ?? groundT(p, q)));
  const above = ([x, z]) => across(x, z, (p, q) => (wallAt(p, q)?.d < 0 ? wallAt(p, q).hi : groundT(p, q)));
  /** does a wall run through or close by this square of the ground */
  const walled = (x, z, S) => { const w = cutNear && cutNear(x + S / 2, z + S / 2); return !!w && Math.abs(w.d) < S * .75 + 1.5; };
  const crossed = (x, z) => {
    const w = [wallAt(x, z), wallAt(x + 1, z), wallAt(x + 1, z + 1), wallAt(x, z + 1)];
    return w.every(Boolean) && (w.some(v => v.d > 0) && w.some(v => v.d < 0) || w.some((v, i) => lowT(x + (i === 1 || i === 2), z + (i > 1)) !== undefined));
  };
  const G = M.GROUND, C = [1, 1, 1], seen = new Map(), [cx, cz, cw, ch] = job.core, lowSeen = new Map(), inDeck = new Map(), deckAt = (x, z) => { const k = x * 65536 + z; let v = inDeck.get(k); if (v === undefined) inDeck.set(k, v = deckIn(x, z)); return v; }, gap = (x, z) => { const l = lowT(x, z); return l === undefined ? 0 : groundT(x, z) - l; }, twoAt = decks.length || cutNear ? (x, z) => gap(x, z) > .05 || gap(x + 1, z) > .05 || gap(x, z + 1) > .05 || gap(x + 1, z + 1) > .05 : () => false, V = (x, z, k) => { const key = Math.round((x - X0) * 512) * 1e7 + Math.round((z - Z0) * 512) * 2 + (k ? 1 : 0); let i = seen.get(key); if (i === undefined) seen.set(key, i = mesh.vert([x, smoothH(x, z) + k, z], hillN(x, z), laid(x, z), paved(bank(x, z, smoothH(x, z)), x, z), G, !k && airAt(x, z) ? [AIR_EXT, 0] : undefined)); return i; },
  /** the blue of the ground says whether it is laid with slabs, see pavers in src/scene/paving.wgsl */ paved = (c, x, z) => (laid(x, z).slabs ? [c[0], c[1], 0] : c);
  /** The ground tells the game with its colour how it lies to the water, see `bankSide` in src/scene/water.wgsl: metres above it / 8, metres from its edge / 12. White: no water near. */
  const bank = (x, z, y) => {
    if (samp(sWet, x, z) < -12) return C;
    const w = nearest(x, z, y + .3) /* a pond higher up the hill does not wet the ground below it */, d = w ? -inRing(w.r, x, z) : 99;
    return d < 12 ? [Math.min(1, Math.max(0, w.pond ? y - w.y : Math.max(.3, y + KERB - w.y)) / 8), Math.min(1, Math.max(0, d / 12)), 1] : C;
  };
  /** the ground ends a little way out from the edge of the water */ const out = p => samp(sWet, ...p) - SHORE, edge = [];
  /** how much a height rises over 1.6 m; beside the edge of a deck only the side without the edge counts, or the ground there would be lit like a wall */
  const rise = (h, x, z, dx, dz) => {
    const [p, q] = [h(x + dx, z + dz), h(x - dx, z - dz)];
    if (!decks.length || Math.abs(p - q) < 1) return p - q;
    const m = h(x, z);
    return 2 * (Math.abs(p - m) < Math.abs(m - q) ? p - m : m - q);
  };
  function hillN(x, z) { const e = .8, wall = cutNear && cutNear(x, z), H = wall ? (a, b) => (wall.d < 0 ? under : above)([a, b]) : smoothH, a = rise(H, x, z, e, 0), b = rise(H, x, z, 0, e); return norm([-a / (2 * e), 1, -b / (2 * e)]); }
  const mine = (x, z) => x > cx && z > cz && x < cx + cw && z < cz + ch, tri = (a, b, c, k, own) => { const P = [a, b, c].map(p => [p[0], smoothH(p[0], p[1]) + k, p[1]]); keep(P, 0); if (own) mesh.tri(V(...a, k), V(...b, k), V(...c, k)); };
  const poly = (p, k, own) => { for (let i = 1; i + 1 < p.length; i++) tri(p[0], p[i + 1], p[i], k, own); };
  /** whether two triangles over this square would miss the ground by more than a few centimetres; least on and beside roads, where wheels and feet show it */
  const bent = (x, z, S, d) => { const t = d > -3 && !(air && samp(sGrass, x + S / 2, z + S / 2) > S) && !inYard(x + S / 2, z + S / 2) ? .018 : d > -12 ? .035 : .06, a = smoothH(x, z), b = smoothH(x + S, z), c = smoothH(x + S, z + S), e = smoothH(x, z + S); for (let j = 0; j <= S; j++) for (let i = 0; i <= S; i++) { const u = i / S, v = j / S; if (Math.abs(smoothH(x + i, z + j) - (u >= v ? a + u * (b - a) + v * (c - b) : a + v * (e - a) + u * (c - e))) > t) return true; } return false; };
  /** is any of this square near a bridge that has a level below */ const split = (x, z, S) => { if (cutNear && walled(x, z, S)) return true; if (decks.length) for (let j = 0; j <= S; j += 2) for (let i = 0; i <= S; i += 2) if (gap(x + i, z + j) > 0) return true; return false; };
  /** A piece of ground beside a bridge (e = [0, 0]) or under it, at the lower height, with a kerb where its road ends. */
  const lower = (P, f, e, own, cut) => { const h = cut ?? (p => lowT(...p) ?? groundT(...p)), /** with the kerb, but always a little below the deck, where the ground comes up to it */ hk = (p, k) => e ? Math.min(h(p) + k, groundT(...p) - .05) : h(p) + k, S = f ?? (() => -4), lv = (p, k) => { const key = Math.round((p[0] - X0) * 512) * 1e7 + Math.round((p[1] - Z0) * 512) * 8 + (k ? 1 : 0) + (e ? 2 : 0) + (cut === above ? 4 : 0); let i = lowSeen.get(key); if (i === undefined) { const s = .8, a = h([p[0] + s, p[1]]) - h([p[0] - s, p[1]]), b = h([p[0], p[1] + s]) - h([p[0], p[1] - s]); lowSeen.set(key, i = mesh.vert([p[0], hk(p, k), p[1]], norm([-a / 1.6, 1, -b / 1.6]), laid(...p), paved(bank(...p, h(p)), ...p), G, e ? [1, Math.min(1, Math.max(0, S(...p) / 8 + .5)), 0, 0] : undefined)); } return i; };
    for (const [Q, k] of [[clip(P, p => S(...p)), 0], [clip(P, p => -S(...p)), KERB]]) for (let i = 1; i + 1 < Q.length; i++) { const T = [Q[0], Q[i + 1], Q[i]]; if (e && T.every(p => gap(...p) < .05)) continue; /* it has come up to the deck: two surfaces in one place would show through each other */ const t = T.map(p => [p[0], hk(p, k), p[1]]); keep(t, e ? 2 : 1); if (own) mesh.tri(lv(T[0], k), lv(T[1], k), lv(T[2], k)); }
    if (own) { const cut = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = S(...p), b = S(...q); if (a > 0 !== b > 0) { const t = a / (a - b); cut.push([[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], a > 0]); } }); if (cut.length === 2) { const [a, b] = cut[0][1] ? [cut[0][0], cut[1][0]] : [cut[1][0], cut[0][0]], n = norm([S(a[0] + .5, a[1]) - S(a[0] - .5, a[1]), 0, S(a[0], a[1] + .5) - S(a[0], a[1] - .5)]), [q0, q1] = (b[1] - a[1]) * -n[0] + (b[0] - a[0]) * n[2] > 0 ? [a, b] : [b, a], at = (p, k) => [p[0], hk(p, k), p[1]]; mesh.quad(at(q0, 0), at(q1, 0), at(q1, KERB), at(q0, KERB), [[0, 0], [1, 0], [1, 1], [0, 1]], C, M.KERB, undefined, n); } } };
  /** does the edge of the water pass through or close by this square? */ const ashore = (x, z, S) => Math.abs(samp(sWet, x + S / 2, z + S / 2)) < S * .75 + .7;
  const leaves = [], fine = new Set(), at = (x, z) => (x - X0 + 64) * 65536 + (z - Z0 + 64), rec = (x, z, S) => { const d = samp(sRoad, x + S / 2, z + S / 2); if (S > 1 && (split(x, z, S) || Math.abs(d) < S * .75 + .3 || ashore(x, z, S) || samp(sWet, x + S / 2, z + S / 2) < S && bent(x, z, S, d))) { const h = S / 2; rec(x, z, h); rec(x + h, z, h); rec(x, z + h, h); rec(x + h, z + h, h); return; } leaves.push([x, z, S]); for (const p of [[x, z], [x + S, z], [x + S, z + S], [x, z + S]]) fine.add(at(...p)); };
  if (job.tile) for (let z = Math.max(Z0, cz - 8); z < Math.min(Z0 + WZ, cz + ch + 8); z += 8) for (let x = Math.max(X0, cx - 8); x < Math.min(X0 + WX, cx + cw + 8); x += 8) rec(x, z, 8); // a ring of the neighbours too, to meet their corners
  /** the upright face of the kerb from a to b, turned to where the road is; its stones are cut every metre along it */
  const kerb = (a, b, road) => {
    const ex = b[1] - a[1], ez = a[0] - b[0], el = Math.hypot(ex, ez);
    if (el < 1e-3) return;
    const to = (road[0] - a[0]) * ex + (road[1] - a[1]) * ez > 0 ? 1 : -1, n = [ex / el * to, 0, ez / el * to];
    const w = laid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), u = Math.abs(n[0] * w[0] + n[2] * w[1]) < .7 ? w : [-w[1], w[0]];
    const [p, q] = (b[1] - a[1]) * -n[0] + (b[0] - a[0]) * n[2] > 0 ? [a, b] : [b, a], m = p => (p[0] - X0) * u[0] + (p[1] - Z0) * u[1];
    const at = (p, k) => [p[0], smoothH(...p) + k, p[1]];
    mesh.quad(at(p, 0), at(q, 0), at(q, KERB), at(p, KERB), [[m(p), 0], [m(q), 0], [m(q), KERB], [m(p), KERB]], C, edgeOf(...a), undefined, n);
  };
  for (const [x, z, S] of leaves) {
    const own = mine(x + S / 2, z + S / 2), c = [[x, z], [x + S, z], [x + S, z + S], [x, z + S]], f = c.map(p => samp(sRoad, ...p)), s = f.map(v => v > 0);
    if (cutNear && S === 1 && crossed(x, z) && !c.some(p => deckAt(...p) > 0)) {
      const road = (a, b) => samp(sRoad, a, b), side = p => wallAt(...p)?.d ?? cutNear(...p)?.d ?? 1;
      for (const [P, h] of [[clip(c, p => -side(p)), under], [clip(c, side), above]]) if (P.length > 2) lower(P, road, false, own, h);
      continue;
    }
    if (S === 1 && twoAt(x, z)) { const road = (a, b) => samp(sRoad, a, b), beside = (a, b) => Math.max(road(a, b), sLow ? samp(sLow, a, b) : -1e4), /* the road below goes on beside the deck */ on = clip(c, p => deckAt(...p)), off = clip(c, p => -deckAt(...p)); // the deck, the ground beside it, and the ground below
      if (off.length > 2) { // on the high side of a wall that ends at the bridge, the street comes up to the deck
        const w = cutNear && cutNear(x + S / 2, z + S / 2);
        if (w && w.d > 0) lower(off, road, false, own, above);
        else lower(off, beside, false, own);
      } if (on.length < 3) continue; for (const [P, k] of [[clip(on, p => road(...p)), 0], [clip(on, p => -road(...p)), KERB]]) if (P.length > 2) poly(P, k, own); lower(on, sLow && ((a, b) => samp(sLow, a, b)), true, own); if (on.length !== 4 || off.length > 2 || s.every(v => v === s[0])) continue; }
    // where the ground has come up to the deck there is a street, although the map has water under it: it is not cut
    const w = S === 1 && (twoAt(x, z) || (decks.length && c.some(p => deckAt(...p) > 0))) ? [-1, -1, -1, -1] : c.map(out), dry = S === 1 && w.some(v => v > 0) ? P => clip(P, p => -out(p)) : P => P;
    if (w.every(v => v > 0)) continue; // open water: nobody sees its bed
    if (own && S === 1 && w.some(v => v > 0)) {
      const P = [];
      c.forEach((p, i) => { const j = (i + 1) % 4, q = c[j]; if (w[i] > 0 !== w[j] > 0) { const t = w[i] / (w[i] - w[j]); P.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
      for (let i = 0; i + 1 < P.length; i += 2) edge.push([P[i], P[i + 1]]);
    }
    if (s.every(v => v === s[0])) { if (maskAt(mBld, x + S / 2, z + S / 2) && samp(sBld, x + S / 2, z + S / 2) > S) continue; const k = s[0] ? 0 : KERB, ring = []; c.forEach((p, i) => { const q = c[(i + 1) % 4]; ring.push(p); for (let t = 1; t < S; t++) { const o = [p[0] + (q[0] - p[0]) * t / S, p[1] + (q[1] - p[1]) * t / S]; if (fine.has(at(...o))) ring.push(o); } });
      if (ring.length === 4) poly(dry(c), k, own); else ring.forEach((p, i) => tri([x + S / 2, z + S / 2], ring[(i + 1) % ring.length], p, k, own)); continue; } // smaller squares next door: take in their corners, so that no gap opens
    // a square that two kerbs cross, where a strip of pavement is narrow, is cut as four triangles around its middle
    const mid = [x + S / 2, z + S / 2], four = s.filter((v, i) => v !== s[(i + 1) % 4]).length === 4;
    for (const P of four ? c.map((p, i) => [p, c[(i + 1) % 4], mid]) : [c]) {
      const A = [], B = [], cut = [], F = P.map(p => samp(sRoad, ...p)), n = P.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        (F[i] > 0 ? A : B).push(P[i]);
        if (F[i] > 0 === F[j] > 0) continue;
        const t = F[i] / (F[i] - F[j]), p = [P[i][0] + (P[j][0] - P[i][0]) * t, P[i][1] + (P[j][1] - P[i][1]) * t];
        A.push(p);
        B.push(p);
        cut.push(p);
      }
      if (S !== 1 || !twoAt(x, z)) { poly(dry(A), 0, own); poly(dry(B), KERB, own); }
      if (own && cut.length === 2) kerb(...cut, P.find((p, i) => F[i] > 0));
    }
  }
  shore({ mesh, cut: edge, water: (x, z) => samp(sWet, x, z), ground: (x, z) => smoothH(x, z) + (samp(sRoad, x, z) > 0 ? 0 : KERB), level: (x, z) => nearest(x, z)?.y ?? 0, pond: (x, z) => !!nearest(x, z)?.pond, deck: decks.length ? (x, z) => deckIn(x, z) : () => -99 });
  for (const a of areas) if (a.tags.natural === 'water') { // water sheet, clipped by the bank itself
    const y = waterLevel(a.key); let [lx, hx, lz, hz] = [1e9, -1e9, 1e9, -1e9]; a.rings[0].forEach(p => { lx = Math.min(lx, p[0]); hx = Math.max(hx, p[0]); lz = Math.min(lz, p[1]); hz = Math.max(hz, p[1]); }); const S = Math.min(hx - lx, hz - lz) < 24 ? 1 : 2, got = new Map();
    /** metres inside this water, plus half a metre that runs in under the bank */ const deep = (x, z) => { const k = x * 65536 + z; let v = got.get(k); if (v !== undefined) return v; let d = 1e9; for (const r of a.rings) for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z)); } v = (inPoly(a.rings[0], x, z) && !a.rings.slice(1).some(r => inPoly(r, x, z)) ? d : -d) + .5; got.set(k, v); return v; };
    const big = new Set(), W = 16, /** how open to the wind, and how close to the edge: see src/scene/water.wgsl */ wind = a.tags.water === 'river' ? 1 : /Andrej|grāvis/.test(a.tags.name ?? '') ? .5 : 0, sheet = P => { const n0 = mesh.n; for (const p of P) mesh.vert([p[0], y, p[1]], [0, 1, 0], p, [.05, .07, .06], M.WATER, [wind, Math.min(1, Math.max(0, 1 - (deep(...p) - .5) / 4)), 0, 0]); for (let i = 1; i + 1 < P.length; i++) mesh.tri(n0, n0 + i, n0 + i + 1); }, far = (v, o) => Math.floor((v - o) / W) * W + o; // open water in large pieces, the banks in small ones
    if (job.tile) for (let z = cz; z < cz + ch; z += W) for (let x = cx; x < cx + cw; x += W) if (x + W > lx && x < hx && z + W > lz && z < hz && samp(sWet, x + W / 2, z + W / 2) > W && deep(x + W / 2, z + W / 2) > W) { big.add(x + ',' + z); sheet([[x, z + W], [x + W, z + W], [x + W, z], [x, z]]); }
    if (job.tile) for (let z = Math.max(Math.floor(lz / 4) * 4 - S, cz); z < Math.min(hz + S, cz + ch); z += S) for (let x = Math.max(Math.floor(lx / 4) * 4 - S, cx); x < Math.min(hx + S, cx + cw); x += S) { if (big.has(far(x, cx) + ',' + far(z, cz)) || samp(sWet, x + S / 2, z + S / 2) < -S - .6) continue; const c = [[x, z + S], [x + S, z + S], [x + S, z], [x, z]], f = c.map(p => deep(...p)), P = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (f[i] > 0) P.push(c[i]); if (f[i] > 0 !== f[j] > 0) { const t = f[i] / (f[i] - f[j]); P.push([c[i][0] + (c[j][0] - c[i][0]) * t, c[i][1] + (c[j][1] - c[i][1]) * t]); } }
      if (P.length > 2) sheet(P); } }
  if (!job.tile) { // the land around the map, coarser and coarser, so the horizon is never empty
    const wetT = (x, z) => { const y = waterAt(x, z); return y === undefined ? rimT(x, z) : Math.min(rimT(x, z), y - 1.2); }, D = [.12, .12, .12];
    const vert = (x, z) => { const e = 8, a = rimT(x + e, z) - rimT(x - e, z), b = rimT(x, z + e) - rimT(x, z - e); return mesh.vert([x, wetT(x, z) + .05, z], norm([-a / (2 * e), 1, -b / (2 * e)]), [x, z], landColour(x, z), M.ROOF_FLAT); };
    const water = (c, mid) => { const wet = [...c, mid].map(p => waterAt(...p)).filter(v => v !== undefined); if (!wet.length) return; const y = Math.max(...wet), n0 = mesh.n; for (const [u, v] of [c[3], c[2], c[1], c[0]]) mesh.vert([u, y, v], [0, 1, 0], [u, v], [.05, .07, .06], M.WATER); mesh.tri(n0, n0 + 1, n0 + 2); mesh.tri(n0, n0 + 2, n0 + 3); };
    const skirt = (a, b, n) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) / 4; for (let k = 0; k < L; k++) { const [p, q] = [k / L, (k + 1) / L].map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]), h = r => wetT(...r) + .05; for (const [u, v] of [[p, q], [q, p]]) mesh.quad([u[0], h(u) - 1.5, u[1]], [v[0], h(v) - 1.5, v[1]], [v[0], h(v), v[1]], [u[0], h(u), u[1]], null, D, M.ROOF_FLAT); } }; landAround({ vert, tri: (a, b, c) => mesh.tri(a, b, c), water, wall: skirt }); }
}
return { masks: { mBld, mRoad, mFoot, sRoad, ...(cover && { ...cover.before, sStreet }) }, fields: { mBridge, sGrass: coded?.grass ?? sGrass, sWater, sSett: coded?.sett ?? sSett, sPath: cover || air ? null : sPath, sBld, sWet: decks.length ? sWet : null, sLow }, mesh: plainMesh(mesh), lay: { tris: new Float64Array(tris), how: new Uint8Array(how) } };
}

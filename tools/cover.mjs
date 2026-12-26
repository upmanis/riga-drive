// What the ground of the strip to the airport really is, square metre by square metre: grass, asphalt, gravel. data/strip-ground.bin comes from
// tools/strip/classify-ground.py, which says what the numbers mean. Used by tools/tile-ground.mjs; the old city, the first box of the map, has none of it.
//
// Yards count as road: they lie level with the streets, without a kerb between, and wheels roll everywhere. Everything else lies a kerb higher.
// The game is told about it in the fields of the ground (road, grass, water, setts), below zero, where the numbers mean nothing else; src/scene/strip.wgsl reads them:
// - grass, -1.2: bare soil or gravel, also on a road or yard. -4: asphalt, on or beside the road.
// - setts, above -2: paving slabs, or on grass the floor of a wood. Below: none of that.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { PLACE } from './places.mjs';
import { RES, TILE, X0, Z0, ss } from './shared.mjs';

const [CITY, ...BOXES] = PLACE.boxes;
const [GREEN, YARD, PAVED, BARE, LOOSE, WOOD] = [1, 2, 3, 4, 5, 6];
const ALL = inflateSync(readFileSync(new URL('../data/strip-ground.bin', import.meta.url)));
let start = 0;
const SHEETS = BOXES.map(([x, z, w, h]) => {
  const sheet = { x, z, w, h, cells: ALL.subarray(start, start + w * h) };
  start += w * h;
  return sheet;
});
const within = ({ x, z, w, h }, a, b) => a >= x && b >= z && a < x + w && b < z + h;
/** the class of the square metre that holds a point */
const classAt = (x, z) => {
  for (const s of SHEETS) if (within(s, x, z)) return s.cells[Math.floor(z - s.z) * s.w + Math.floor(x - s.x)];
  return 0;
};
/** metres to the old city, 0 in it */
const toCity = (x, z) => Math.hypot(Math.max(CITY[0] - x, 0, x - CITY[0] - CITY[2]), Math.max(CITY[1] - z, 0, z - CITY[1] - CITY[3]));
const isLoose = t => /unpaved|gravel|ground|dirt|compacted|sand|earth/.test(t.surface || '');
const isSlab = t => /paving_stones|paved|concrete|sett/.test(t.surface || '');

/** Is this tile, [i, j] or null, in the strip? */
export const inStrip = tile => tile !== null && SHEETS.some(s => within(s, X0 + (tile[0] + 0.5) * TILE, Z0 + (tile[1] + 0.5) * TILE));

/** Puts the classes into the masks of a tile. job, masks, tools: from tools/tile-ground.mjs. Returns the masks that only the strip has. */
export function paintCover({ areas, roads, pts, decks, IX, IZ, GW, GH }, { mRoad, mSett, mGrass, mWater, mBld, mFoot, mBridge, mDeck }, { mask, fill, stroke, wide }) {
  /** as the map has them: houses turn their fronts to these */ const before = { mRoad: mRoad.slice(), mFoot: mFoot.slice() };
  // the old town paves its shared streets with setts; here they are streets like any other
  const mShared = mask();
  for (const w of roads) if (w.tags.highway === 'living_street' && !w.tags.tunnel && !(w.tags.bridge && w.tags.bridge !== 'no')) stroke(mShared, pts(w), wide(w.tags));
  for (let i = 0; i < mShared.length; i++) if (mShared[i] && !mBld[i] && !mDeck[i] && !mBridge[i]) mRoad[i] = 1;
  for (const w of roads) if (w.tags.highway === 'living_street' && !/sett|cobble/.test(w.tags.surface || '')) stroke(mSett, pts(w), wide(w.tags), 0);
  for (let i = 0; i < mShared.length; i++) if (mRoad[i]) mFoot[i] = mGrass[i] = mWater[i] = 0;
  const mStreet = mRoad.slice(),
    mBare = mask(),
    mSlab = mask(),
    mSide = mask(),
    mNear = mask(),
    mLoose = mask(),
    mUnsure = mask();
  for (const w of roads) {
    const t = w.tags,
      l = pts(w);
    if (l.length < 2 || t.tunnel) continue;
    if (/footway|path|pedestrian|cycleway|steps/.test(t.highway || '')) {
      const W = +t.width || (t.highway === 'pedestrian' ? 5 : t.footway === 'crossing' ? 0 : 2.6);
      if (!W) continue;
      if (isSlab(t)) stroke(mSlab, l, W);
      else if (isLoose(t) || (t.highway === 'path' && !t.surface)) stroke(mLoose, l, Math.min(W, 1.6));
      if (t.footway === 'sidewalk') stroke(mSide, l, W);
    } else if (isLoose(t)) stroke(mLoose, l, wide(t));
    else if (isSlab(t) && /service|living_street|residential/.test(t.highway || '')) stroke(mSlab, l, wide(t));
    else if (!t.surface && /service|living_street|residential/.test(t.highway || '')) stroke(mUnsure, l, wide(t));
  }
  for (const a of areas) {
    const t = a.tags;
    if ((t.highway === 'pedestrian' || t.highway === 'footway') && !/asphalt/.test(t.surface || '')) fill(isLoose(t) ? mLoose : mSlab, a.rings);
  }
  // ground beside a bridge keeps its kerb: its lower level knows only the streets of the map
  for (const r of decks) stroke(mNear, [...r, r[0]], 16);
  const share = new Float32Array(7);
  for (let j = 0, i = 0; j < GH; j++) {
    const z = Z0 + (IZ + j + 0.5) / RES,
      z0 = Math.floor(z - 0.5),
      b = z - 0.5 - z0;
    for (let k = 0; k < GW; k++, i++) {
      if (mBld[i] || mWater[i] || mDeck[i] || mBridge[i]) continue;
      const x = X0 + (IX + k + 0.5) / RES,
        x0 = Math.floor(x - 0.5),
        a = x - 0.5 - x0;
      share.fill(0);
      share[classAt(x0, z0)] += (1 - a) * (1 - b);
      share[classAt(x0 + 1, z0)] += a * (1 - b);
      share[classAt(x0, z0 + 1)] += (1 - a) * b;
      share[classAt(x0 + 1, z0 + 1)] += a * b;
      let c = 0;
      for (let q = 1; q < 7; q++) if (share[q] > share[c]) c = q;
      if (!c) continue;
      if (mRoad[i]) {
        // where the map does not say what a small street is made of, it is the same as beside it
        if (mLoose[i] || (mUnsure[i] && (c === LOOSE || c === BARE))) mBare[i] = 1;
        continue;
      }
      const yard = c === YARD || c === LOOSE;
      if (yard && !mSide[i] && !mNear[i] && toCity(x, z) > 16) {
        mRoad[i] = 1;
        mFoot[i] = mSett[i] = mGrass[i] = mSlab[i] = 0;
        if (c === LOOSE) mBare[i] = 1;
      } else if (mFoot[i]) {
        if (mLoose[i]) mBare[i] = 1;
      } else {
        mGrass[i] = c === GREEN || c === WOOD ? 1 : 0;
        if (c === BARE || c === LOOSE) mBare[i] = 1;
        if (c === WOOD) mSlab[i] = 1;
      }
    }
  }
  return { before, mStreet, mBare, mSlab };
}

/** Writes them into the fields, see above. All are metres inside, below zero outside. */
export function codeCover(sGrass, sSett, sBare, sSlab, skip) {
  const grass = sGrass.slice(),
    sett = sSett.slice();
  for (let i = 0; i < grass.length; i++) {
    if (skip(i)) continue;
    if (grass[i] <= 0) grass[i] = Math.max(-4, 4 * grass[i], -4 + 2.8 * ss(-0.3, 0.3, sBare[i]));
    if (sett[i] <= 0) sett[i] = Math.max(-4, 4 * sett[i], -2 + Math.max(-1.6, Math.min(1.6, 3 * sSlab[i])));
  }
  return { grass, sett };
}
/** Does the ground beside a road end in soil rather than in a kerb stone? code: the coded grass at its edge */
export const softEdge = code => code > -3.2;

// The third step of the city build, after tile-ground.mjs and tile-houses.mjs; tools/city.mjs runs them, tools/join-city.mjs the steps after them.
// buildTile: everything on the streets of one tile, its simple version for the distance, and the finished tile put together. The parts are in streets/: markings, lamps, walls, furniture, fountain, far.
import { PLACE as PL } from './places.mjs';
import { RES, TILE, X0, Z0, heights, packWorld } from './shared.mjs';
import { collect, layOf, readJob } from './tile-common.mjs';
import { markings } from './streets/markings.mjs';
import { highway } from './streets/highway.mjs';
import { lampsAndTrees } from './streets/lamps.mjs';
import { airfield } from './streets/airfield.mjs';
import { walls } from './streets/walls.mjs';
import { retaining } from './streets/retaining.mjs';
import { footOf } from './streets/foot.mjs';
import { furniture } from './streets/furniture.mjs';
import { fountain, paved } from './streets/fountain.mjs';
import { apronThings } from './streets/apron-things.mjs';
import { farTile } from './streets/far.mjs';
import { stripTrees } from './strip-trees.mjs';
import { farWood } from './strip-tree-models.mjs';
const MON = PL.monument;

/** job: see readJob in tile-common.mjs, and run: how far along Brīvības bulvāris its streets begin. ground: from buildGround; houses: from buildHouses; low: the models of houses that know the height of a wall; bridges: the models of the bridges.
 *  It may use only these and the files that this one imports, or the cache would go stale. */
export function buildTile(job, ground, houses, low, bridges = {}) {
  const warn = [],
    log = (...a) => warn.push(a.join(' '));
  const { N, Wy, areas, roads, pts, own, midOf, IX, IZ, GW, FW, samp, maskAt, decks, under, waterAt } = readJob(job);

  const { mBld, mRoad, sRoad } = ground.masks,
    { mBridge, sGrass, sWater, sSett, sPath, sBld, sLow } = ground.fields,
    sWet = ground.fields.sWet ?? sWater,
    { smoothH, groundH } = heights(samp, sRoad);
  const { lay, layLow } = layOf(ground.lay),
    { mesh, farMesh, insts, put, raise, segs, circles, segK, cirK, kind, addSeg } = collect(
      { mesh: ground.mesh },
      { ...houses.rest, mesh: houses.mesh, far: houses.far },
    );
  /** which colliders count on one level only: [number, 1 on the deck or 2 under it, height of the deck] */ const segL = [],
    cirL = [],
    ownLights = [...houses.rest.lights],
    num = v => {
      const n = parseFloat(v);
      return isFinite(n) ? n : undefined;
    };
  /** a wall that the model of a house knows the height of, because the map does not */
  const lowWall = p => {
    for (const m of low) {
      const h = m.barrier(p);
      if (h !== undefined) return h;
    }
  };

  /** what the parts of the tile share; each adds to mesh, segs, circles and the other lists, and their order decides the order in the finished tile */
  const tile = {
    N,
    Wy,
    areas,
    roads,
    pts,
    own,
    midOf,
    samp,
    maskAt,
    decks,
    under,
    waterAt,
    mRoad,
    sRoad,
    sGrass,
    sWater,
    sSett,
    sBld,
    sLow,
    sWet,
    smoothH,
    groundH,
    lay,
    layLow,
    mesh,
    farMesh,
    put,
    segs,
    circles,
    kind,
    addSeg,
    segL,
    cirL,
    ownLights,
    num,
    lowWall,
    log,
    job,
    bridges,
    houses,
  };
  const { zebras, crossP, lit, strip, levelOf } = markings(tile);
  airfield(tile, strip);
  /** yards are roads to drive on, but lamps, rails and signs may stand in them */ const onStreets = ground.masks.sStreet ? { ...tile, sRoad: ground.masks.sStreet } : tile;
  const { lamps, trees: mapped, benches } = lampsAndTrees(onStreets, lit);
  const trees = stripTrees(onStreets, mapped, lamps);
  const { deckY } = walls(tile);
  retaining(tile);
  furniture(tile, crossP, deckY);
  if (job.tile) highway(onStreets, strip, levelOf);
  fountain(tile);
  apronThings(tile);

  // ---------- spawn: Brīvības bulvāris / Raiņa bulvāris, facing the monument ----------
  const spawnAt = [];
  for (const w of roads)
    if (w.tags.name === 'Raiņa bulvāris' || w.tags.name === 'Brīvības bulvāris') {
      const l = pts(w);
      for (let i = 0; i + 1 < l.length; i++) {
        const a = l[i],
          b = l[i + 1],
          L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 8) continue;
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
          d = Math.hypot(m[0] - MON[0], m[1] - MON[1]),
          to = ((MON[0] - m[0]) * (b[0] - a[0]) + (MON[1] - m[1]) * (b[1] - a[1])) / L / d;
        const sc = Math.abs(d - 130) - to * 60;
        if (own(m) && samp(sRoad, ...m) > 2)
          spawnAt.push({ at: [0, w.id, i], sc, x: m[0], z: m[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), street: w.tags.name });
      }
    }

  const far = farTile(tile, trees.filter(t => !t.kind));
  farWood(far, trees);

  // ---------- the finished tile ----------
  const fields = new Int8Array(job.core[2] * job.core[3] * 4 * 5),
    /** Cobbles share their row with paths, which lie where no cobbles are near: down to -3 metres to the cobbles, from -3 to -4 half a metre outside to half a metre inside a path */
    settOrPath = i => (!sPath || sSett[i] > -3 ? sSett[i] : -3.5 - Math.max(-0.5, Math.min(0.5, sPath[i]))),
    q8 = v => Math.max(-127, Math.min(127, Math.round((v * 127) / 4))); // road, grass, water, cobbles in 4 m steps, and whether there is a building
  {
    const [cx, cz, cw, ch] = job.core,
      ox = (cx - X0) * 2 - IX / 2,
      oz = (cz - Z0) * 2 - IZ / 2;
    for (let y = 0, o = 0; y < ch * 2; y++)
      for (let x = 0; x < cw * 2; x++, o += 5) {
        const i = (oz + y) * FW + ox + x;
        fields[o] = q8(sRoad[i]);
        const at = [cx + (x + 0.5) / 2, cz + (y + 0.5) / 2];
        fields[o + 1] = paved(at, 1.5) ? -127 : q8(sGrass[i]);
        fields[o + 2] = maskAt(mBridge, ...at) || paved(at, 6) ? -127 : q8(sWater[i]);
        /* no bank on a bridge or round the fountain */ fields[o + 3] = q8(settOrPath(i));
        fields[o + 4] = sBld[i] > 0 ? 1 : 0;
      }
  }
  if (sPath) footOf(tile, trees, fields, sWater); // elsewhere the numbers below zero say what the ground is, see cover.mjs
  /** for the steps that follow: distance to roads, water and buildings in metres, as far as a tile can know it (MARGIN in city.mjs), and the 0.25 m building mask */
  const exact = [sRoad, sWater, sBld].map(f => {
    const [cx, cz, cw, ch] = job.core,
      o = new Float32Array(cw * ch * 4);
    for (let y = 0, k = 0; y < ch * 2; y++)
      for (let x = 0; x < cw * 2; x++, k++) o[k] = Math.max(-46, Math.min(46, f[((cz - Z0) * 2 - IZ / 2 + y) * FW + (cx - X0) * 2 - IX / 2 + x]));
    return o;
  });
  const bldAt = (() => {
    const [cx, cz, cw, ch] = job.core,
      w = cw * RES,
      o = new Uint8Array(w * ch * RES);
    for (let y = 0; y < ch * RES; y++) {
      const at = ((cz - Z0) * RES - IZ + y) * GW + (cx - X0) * RES - IX;
      o.set(mBld.subarray(at, at + w), y * w);
    }
    return o;
  })();
  /** metres inside a road under a bridge, if there is one in this tile */ const lowRoad =
    sLow &&
    (() => {
      const [cx, cz, cw, ch] = job.core,
        o = new Float32Array(cw * ch * 4);
      let any = false;
      for (let y = 0, k = 0; y < ch * 2; y++)
        for (let x = 0; x < cw * 2; x++, k++) {
          const v = sLow[((cz - Z0) * 2 - IZ / 2 + y) * FW + (cx - X0) * 2 - IX / 2 + x];
          o[k] = Math.max(-46, Math.min(46, v));
          any ||= v > 0;
        }
      return any ? o : null;
    })();
  return {
    core: job.core,
    fields,
    exact: lowRoad ? [...exact, lowRoad] : exact,
    segL,
    cirL,
    mBld: bldAt,
    walls: houses.rest.walls,
    anchors: houses.rest.anchors,
    lights: ownLights,
    world: packWorld(mesh, job.core, job.tile ? TILE / 6 : 1024),
    far: packWorld(far, job.core, 1e4),
    insts,
    segs: new Float32Array(segs),
    circles: new Float32Array(circles),
    segK: Array.from({ length: segs.length / 4 }, (_, i) => segK[i] ?? 0),
    cirK: Array.from({ length: circles.length / 3 }, (_, i) => cirK[i] ?? 1),
    lamps,
    trees,
    benches,
    spawnAt,
    warn,
    stats: { ...houses.stats, crossings: zebras },
  };
}

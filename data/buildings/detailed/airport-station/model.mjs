// The Rail Baltica station at Riga airport as a building site: the bare concrete frame with the viaduct of the tracks through it, behind a hoarding. Newer
// than the laser scan of 2016.
// Heights are metres above sea level; u runs along the west side from north to south, v from it to the east. Plan: OpenStreetMap (w1113317449).
// From the news (Latvijas Sabiedriskie mediji, 2 July 2025): three storeys of concrete complete, 20 m high; 200 m of viaduct cast in place inside the
// building; tracks 13 m above the ground; platforms cast.
// The steel roof that was to follow (25 m) is left out: nothing says that it stands. Guesses: the grid of the columns, the thickness of the slabs, the places
// of stairs and lifts, railings, hoarding.
import { M, hex, mul } from '../../../../tools/geom.mjs';
import { range } from '../central-station/kit.mjs';
import { Frame } from '../airport-terminal/kit.mjs';
const CONCRETE = hex('#b6b4ae');
const SMOOTH = hex('#c3c1bb');
const SOFFIT = hex('#9b9994');
const RAIL = hex('#c8a32b');
const SHEET = hex('#d9dcdc');
const POST = hex('#7f8588');
const FOOT = 8.4;
const FIRST = 14.7;
const TRACK = 21.95;
const TOP = 29.7;
const L = 212.4;

function build({ mesh, base = 9.7 }) {
  const F = new Frame(mesh, [-7905.7, 3162.9], [-.05836, .9983], base);
  const C = M.PLASTER;
  /** the building is 35 m wide, and 47 m between STEP */
  const WIDE = 35.2;
  const DEEP = 47;
  const STEP = [96.4, 156.6];
  const slab = (u0, u1, v0, v1, y, h) => F.block(u0, u1, v0, v1, y - h, y, CONCRETE, C, 'neswtb');
  const plates = [[0, L, .3, WIDE], [...STEP, WIDE, DEEP]];
  const us = range(1.2, L - 1.2, 25);
  const rows = [1.2, 9.6, 17.8, 26, 34.2];
  const column = (u, v, y0, y1, a = .36, col = SMOOTH) => F.block(u - a, u + a, v - a, v + a, y0, y1, col, C, 'nesw');

  // floors: over the ground floor, and the level of tracks and platforms
  for (const [u0, u1, v0, v1] of plates) slab(u0, u1, v0, v1, FIRST, .45);
  slab(0, L, .3, WIDE, TRACK, .7);
  slab(...STEP, WIDE, DEEP, TRACK - 1.6, .45);
  F.rect(.2, L - .2, .2, 35.4, 9.75, mul(CONCRETE, .75), C);
  F.rect(...STEP, 35.4, 47.4, 9.75, mul(CONCRETE, .75), C);
  for (const u of us) {
    for (const v of rows) {
      column(u, v, FOOT, FIRST - .45);
      column(u, v, FIRST, TRACK - 1.3);
    }
    // beams across under the tracks
    F.block(u - .4, u + .4, .8, WIDE - .5, TRACK - 1.4, TRACK - .7, SOFFIT, C, 'neswb');
    F.block(u - .3, u + .3, .8, WIDE - .5, FIRST - .95, FIRST - .45, SOFFIT, C, 'neswb');
    if (u > STEP[0] + 1 && u < STEP[1] - 1) for (const v of [40.6, 46.2]) {
      column(u, v, FOOT, FIRST - .45);
      column(u, v, FIRST, TRACK - 2.05);
    }
  }
  // two troughs for the tracks between three platforms
  for (const [v0, v1] of [[.6, 6], [14.4, 21.4], [29.8, 34.9]]) F.block(3, L - 3, v0, v1, TRACK, TRACK + 1.05, SMOOTH, C);
  for (const v of [6, 14.4, 21.4, 29.8]) F.block(0, L, v - .15, v + .15, TRACK, TRACK + .5, CONCRETE, C);
  // frames for the roof: columns on the platforms, a beam across and along
  us.forEach((u, i) => {
    if (i % 2) return;
    for (const v of [2.2, 33]) column(u, v, TRACK + 1, TOP - .9, .4);
    F.block(u - .3, u + .3, 1.6, 33.6, TOP - .9, TOP, SMOOTH, C, 'neswtb');
  });
  for (const v of [2.2, 33]) F.block(us[0] - .4, us[24] + .4, v - .3, v + .3, TOP - .7, TOP + .02, SMOOTH, C, 'neswtb');
  // stairs and lifts: closed shafts with openings for doors
  for (const u of [30, 104, 174]) {
    const s = F.sides(u, u + 9, 15.4, 20.4);
    for (const f of Object.values(s)) {
      f.wall(0, FOOT, f.L, TOP - 2.4, SMOOTH, C);
      for (const y of [9.8, FIRST, TRACK + 1.05]) f.wall(f.L / 2 - .9, y, f.L / 2 + .9, y + 2.4, mul(SOFFIT, .25), C, undefined, .02);
      for (const y of [12.4, 17.5, 20.3, 25]) f.wall(0, y, f.L, y + .03, SOFFIT, C, undefined, .01);
    }
    F.rect(u, u + 9, 15.4, 20.4, TOP - 2.4, CONCRETE, C);
  }
  // guard rails at the open edges
  const rail = (a, b, y) => {
    const n = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2.4));
    for (const h of [.5, 1.05]) mesh.tube(F.P(...a, y + h), F.P(...b, y + h), .035, .035, 4, RAIL, M.METAL);
    for (let k = 0; k <= n; k++) {
      const p = a.map((x, i) => x + (b[i] - x) * k / n);
      mesh.tube(F.P(...p, y), F.P(...p, y + 1.1), .03, .03, 4, POST, M.METAL);
    }
  };
  for (const y of [FIRST, TRACK + 1.05]) rail([0, .8], [L, .8], y);
  rail([L, .8], [L, WIDE - .3], FIRST);
  rail([0, WIDE - .3], [STEP[0], WIDE - .3], FIRST);
  rail([STEP[1], WIDE - .3], [L, WIDE - .3], FIRST);
  rail([STEP[0], DEEP - .3], [STEP[1], DEEP - .3], FIRST);
  rail([STEP[0], DEEP - .3], [STEP[1], DEEP - .3], TRACK - 1.6);
  rail([0, WIDE - .5], [L, WIDE - .5], TRACK + 1.05);
  // hoarding round the site, on the outline
  const ring = [[0, 0], [L, 0], [L, 35.5], [STEP[1], 35.9], [STEP[1], 47.6], [STEP[0], 47.6], [STEP[0], 35.9], [0, 35.9]];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    for (const f of [F.face(p, q), F.face(q, p)]) {
      f.wall(0, FOOT, f.L, 12, SHEET, M.ROOF_METAL, undefined, .04);
      for (const u of range(0, f.L, Math.max(1, Math.round(f.L / 3)))) {
        f.box(Math.max(0, u - .04), FOOT, Math.min(f.L, u + .04), 12.05, .04, .1, POST, M.METAL, undefined, 'lrt');
      }
      f.quad([0, 12, .04], [f.L, 12, .04], [f.L, 12, -.04], [0, 12, -.04], null, SHEET, M.METAL);
    }
  });
  const R = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const hull = (r, y0, y1, wall) => ({ r: r.map(p => F.at(...p)), y0: y0 - base, y1: y1 - base, top: y1 - base, wall, roof: CONCRETE });
  const DIM = mul(SOFFIT, .55);
  const shells = [
    hull(R(0, L, 0, 35.5), FOOT, 12, SHEET), hull(R(2, L - 2, 1.6, 34), 12, 21.2, DIM), hull(R(0, L, .3, WIDE), 21.2, 23, CONCRETE),
      hull(R(...STEP, WIDE, 47.6), FOOT, 20.3, DIM),
    ...[30, 104, 174].map(u => hull(R(u, u + 9, 15.4, 20.4), 23, TOP - 2.4, SMOOTH)),
      ...[2.2, 33].map(v => hull(R(0, L, v - .3, v + .3), TOP - .8, TOP, SMOOTH)),
  ];
  return { lights: [], walls: [], circles: [], shells };
}
export default { id: 1113317449, replaces: 'building', ownFoot: true, build };

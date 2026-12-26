// Air traffic control at Riga airport, Muzeju iela 3: the offices of Latvijas gaisa satiksme with the tower of 1973 on their west wing, and the new tower of
// 2026 with the wing that joins it to them.
// Heights are metres above sea level; u runs along the west front from north to south, v from it to the east. Plan: OpenStreetMap.
// Measured in the laser scan of 2016: all roofs of the old building, gallery, cab and masts of the old tower. Colours of the roofs: open aerial photographs of
// the state (LĢIA).
// From the news: the new tower is 49.9 m high with nine storeys, finished in December 2026; the old one, 27 m, stays as its reserve (LGS, Latvijas
// Sabiedriskie mediji).
// By eye from open photographs (data/photo-credits.json), all from far away: shaft, gallery, cab and aerials of the old tower; the white band, the fins and
// the windows of the old offices, seen in the glass
// of the terminal. Guesses: sizes and number of the windows; of the new tower everything but plan and height; the height and the walls of the new wing (three
// storeys like the old ones).
import { M, hex, mul } from '../../../../tools/geom.mjs';
import { range, reseed, windows } from '../central-station/kit.mjs';
import { Frame, doors, glazed, panels } from '../airport-terminal/kit.mjs';
const PLASTER = hex('#d3d2cc');
const PALE = hex('#dcdcd8');
const CONCRETE = hex('#b4b3ae');
const PLINTH = hex('#7b7a76');
const FRAME = hex('#454b50');
const DARK = hex('#2c3135');
const STEEL = hex('#9aa1a6');
const TIN = hex('#7f929c');
const ROOF = hex('#464b51');
const RED = hex('#b3261e');
const FOOT = 8.8;
const GROUND = 10.1;
/** eight corners round (cu, cv): half sides a along u, b along v, corners cut by c */
const octagon = (cu, cv, a, b, c) => [[a, b - c], [a - c, b], [c - a, b], [-a, b - c], [-a, c - b], [c - a, -b], [a - c, -b],
  [a, c - b]].map(([u, v]) => [cu + u, cv + v]);

function build({ mesh, base = 10 }) {
  reseed(.61);
  const F = new Frame(mesh, [-8106.1, 3062.3], [-.09195, .99576], base);
  const lights = [];
  const lamp = (p, s) => lights.push([p[0], p[1], p[2], s]);
  /** band between two rings of the same number of corners; draw(corners, direction outwards, k) replaces the plain plate */
  const band = (r0, y0, r1, y1, col, mat, draw) => r0.forEach((p, i) => {
    const j = (i + 1) % r0.length;
    const c = [[...p, y0], [...r0[j], y0], [...r1[j], y1], [...r1[i], y1]];
    const mid = r0.reduce((s, q) => [s[0] + q[0] / r0.length, s[1] + q[1] / r0.length], [0, 0]);
    const e = [r0[j][0] - p[0], r0[j][1] - p[1]];
    const n = [e[1], -e[0]];
    const s = n[0] * (p[0] - mid[0]) + n[1] * (p[1] - mid[1]) > 0 ? 1 : -1;
    const out = [n[0] * s, n[1] * s, 0];
    if (draw) draw(c, out, i);
    else F.plate(c, out, col, mat);
  });
  const lid = (ring, y, col, mat = M.ROOF_FLAT) => F.flat(ring, y, col, mat);
  /** underside of a ring that is wider than what carries it */
  const eaves = (r0, y0, r1, y1, col) => r0.forEach((p, i) => {
    const j = (i + 1) % r0.length;
    F.plate([[...p, y0], [...r0[j], y0], [...r1[j], y1], [...r1[i], y1]], [0, 0, -1], col, M.PLASTER);
  });
  const railing = (ring, y, col) => {
    for (const h of [.55, 1.1]) ring.forEach((p, i) => mesh.tube(F.P(...p, y + h), F.P(...ring[(i + 1) % ring.length], y + h), .03, .03, 4, col, M.METAL));
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.6));
      for (let k = 0; k < n; k++) {
        const [u, v] = [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n];
        mesh.tube(F.P(u, v, y), F.P(u, v, y + 1.1), .03, .03, 4, col, M.METAL);
      }
    });
  };
  /** glass of a cab, leaning outwards, two panes a side with a post at every corner */
  const cab = (r0, y0, r1, y1, col) => band(r0, y0, r1, y1, col, M.METAL, (c, out, k) => {
    const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
    for (let i = 0; i < 2; i++) {
      F.glass([mix(c[0], c[1], i / 2), mix(c[0], c[1], (i + 1) / 2), mix(c[3], c[2], (i + 1) / 2), mix(c[3], c[2], i / 2)], out,
        { mirror: .7, seed: k * .23 + i * .41 });
    }
    for (const [t, w] of [[0, .1], [.5, .05], [1, .1]]) mesh.tube(F.P(...mix(c[0], c[1], t)), F.P(...mix(c[3], c[2], t)), w, w, 5, col, M.METAL);
  });
  /** lattice of a mast, simplified to a tube with rungs, and its red lamp */
  const mast = (u, v, y0, y1, r = .06) => {
    mesh.tube(F.P(u, v, y0), F.P(u, v, y1), r, r * .5, 6, STEEL, M.METAL);
    mesh.lathe(F.P(u, v, y1), [[.07, 0], [.07, .16], [0, .2]], 6, RED, M.LAMP);
  };

  // ---------- old offices: three storeys round a yard ----------
  const ROWS = [[11.1, 13], [14.5, 16.4], [17.8, 19.4]];
  /** white walls: windows between upright fins on the upper floors, a high white band under the roof */
  const office = (f, a, b, top, { rows = ROWS, step = 2.3 } = {}) => {
    f.wall(a, FOOT, b, GROUND + .45, PLINTH, M.PLASTER);
    windows(f, a, b, GROUND + .45, top, rows, Math.max(1, Math.round((b - a) / step)), 1.7,
      { col: PLASTER, frame: FRAME, dp: .2, nu: 2, nv: 1, sill: null, mirror: .4 });
    const n = Math.max(1, Math.round((b - a) / step));
    if (rows.length > 1) for (const u of range(a, b, n)) f.box(Math.max(a, u - .1), 13.8, Math.min(b, u + .1), top - .9, 0, .32, PALE, M.PLASTER,
      undefined, 'lrb');
    f.box(a, top - .95, b, top + .02, 0, .42, PALE, M.PLASTER, undefined, 'lrtb');
  };
  {
    // west wing: three storeys under a low gable of sheet metal
    const [a, b, w, e, eave, ridge] = [0, 47.4, 0, 13.9, 20.05, 21.95];
    office(F.face([a, w], [b, w]), 0, b - a, eave);
    office(F.face([b, e], [a, e]), 11.7, b - a, eave);
    // the part of its yard side that the new wing hides
    F.face([b, e], [a, e]).wall(0, FOOT, 11.7, eave, PLASTER, M.PLASTER);
    const n = F.face([a, e], [a, w]);
    n.wall(0, 15, n.L, eave, PLASTER, M.PLASTER);
    n.wall(0, FOOT, 5.7, 15, PLASTER, M.PLASTER);
    const m = 6.6;
    F.plate([[a - .4, w - .5, eave - .1], [b, w - .5, eave - .1], [b, m, ridge], [a - .4, m, ridge]], [0, -1, 4], TIN, M.ROOF_METAL);
    F.plate([[a - .4, e + .5, eave - .1], [b, e + .5, eave - .1], [b, m, ridge], [a - .4, m, ridge]], [0, 1, 4], TIN, M.ROOF_METAL);
    F.plate([[a, w, eave], [a, e, eave], [a, m, ridge - .05], [a, m, ridge - .05]], [-1, 0, 0], PLASTER, M.PLASTER);
    for (const [v, s] of [[w - .5, -1], [e + .5, 1]]) {
      F.plate([[a - .4, v, eave - .3], [b, v, eave - .3], [b, v, eave - .08], [a - .4, v, eave - .08]], [0, s, 0], PALE, M.METAL);
      F.plate([[a - .4, v, eave - .3], [b, v, eave - .3], [b, v - s * .5, eave - .3], [a - .4, v - s * .5, eave - .3]], [0, 0, -1], PALE, M.METAL);
    }
    for (const u of [8, 9.6, 30]) F.block(u, u + .8, 4, 4.8, 20.9, 22.3, CONCRETE, M.PLASTER);
    // low building at its north end
    const s = F.sides(-10.2, 0, -5.5, 8.3);
    for (const k of ['n', 'w', 'e', 's']) {
      const f = s[k];
      if (k === 's') f.wall(0, FOOT, 5.5, 15, PLASTER, M.PLASTER);
      else office(f, 0, f.L, 15, { rows: [ROWS[0]] });
    }
    F.rect(-10.2, 0, -5.5, 8.3, 14.9, ROOF);
    F.cap([s.n, s.w, s.e], 15.05, PALE, { h: .25 });
  }
  {
    // south wing with the plant storey beside the tower, and the east wing with its stair
    const s = F.sides(56.5, 76.4, 0, 52.5);
    office(s.s, 0, s.s.L, 20.6);
    office(s.w, 0, s.w.L, 20.6);
    // behind the tower and in the joints beside it
    F.block(47.4, 56, 9.8, 13.8, 20, 22.9, PLASTER, M.PLASTER, 'nes');
    F.rect(47.4, 56, 9.8, 13.8, 22.9, ROOF);
    F.face([55.8, .3], [56.5, .3]).wall(0, FOOT, .7, 20.6, PLASTER, M.PLASTER);
    F.face([47.4, .3], [47.6, .3]).wall(0, FOOT, .2, 21, PLASTER, M.PLASTER);
    F.rect(55.8, 56, .3, 9.8, 20.6, ROOF);
    office(F.face([76.4, 52.5], [12, 52.5]), 0, 64.4, 20.6);
    office(F.face([62.2, 37], [62.2, 14]), 0, 23, 20.6);
    const y = F.face([35.7, 37.4], [62.2, 37.4]);
    office(y, 0, y.L, 20.6);
    F.face([12, 37], [35.7, 37]).wall(0, FOOT, 23.7, 20.6, PLASTER, M.PLASTER);
    const north = F.face([12, 52.5], [12, 37]);
    north.wall(0, 15, north.L, 20.6, PLASTER, M.PLASTER);
    F.flat([[12, 37], [62.2, 37], [62.2, 14], [68, 14], [68, 0], [76.4, 0], [76.4, 52.5], [12, 52.5]], 20.5, ROOF);
    F.cap([s.s, F.face([76.4, 52.5], [12, 52.5]), north, F.face([12, 37.2], [62.2, 37.2]), F.face([62.2, 37], [62.2, 14])], 20.65, PALE, { h: .3 });
    F.face([68, 0], [76.4, 0]).box(0, 20.35, 8.4, 20.77, -.4, .14, PALE, M.METAL, undefined, 'lrtb');
    // plant storey: walls above the third floor, roof with a flat ridge
    const p = F.sides(56, 68, 0, 13.8);
    for (const f of Object.values(p)) f.wall(0, 20.3, f.L, 22.6, PLASTER, M.PLASTER);
    F.face([56, 13.8], [56, 0]).wall(0, FOOT, 13.8, 20.3, PLASTER, M.PLASTER);
    F.face([62.2, 13.8], [47.4, 13.8]).wall(0, FOOT, 14.8, 20.3, PLASTER, M.PLASTER);
    F.plate([[56, 0, 22.7], [68, 0, 22.7], [68, 7, 23.7], [56, 7, 23.7]], [0, 0, 1], ROOF, M.ROOF_FLAT);
    F.plate([[56, 13.8, 22.6], [68, 13.8, 22.6], [68, 7, 23.7], [56, 7, 23.7]], [0, 0, 1], ROOF, M.ROOF_FLAT);
    for (const [u, d] of [[56, -1], [68, 1]]) F.plate([[u, 0, 22.55], [u, 13.8, 22.55], [u, 7, 23.7], [u, 7, 23.7]], [d, 0, 0], PLASTER, M.PLASTER);
    F.block(58.8, 60.2, 5, 7, 23, 25.1, STEEL);
    F.block(64.8, 66.2, 5, 7, 23, 25, STEEL);
    // stair and plant on the east wing
    const t = F.sides(25.6, 44.2, 37, 43.6);
    for (const f of Object.values(t)) f.wall(0, 20.4, f.L, 24, PLASTER, M.PLASTER);
    windows(t.w, 1, t.w.L - 1, 20.6, 23.9, [[21.6, 23]], 6, 1.6, { col: PLASTER, frame: FRAME, dp: .15, nu: 1, nv: 1, sill: null, d: .02 });
    F.rect(25.6, 44.2, 37, 43.6, 23.95, ROOF);
    F.cap(Object.values(t), 24.05, PALE, { h: .25 });
    F.block(29, 38, 44.4, 46.2, 20.5, 23, STEEL);
    // low part at the north end
    const l = F.sides(8.6, 19.3, 37, 57.3);
    office(l.n, 0, l.n.L, 15, { rows: [ROWS[0]] });
    office(l.e, 0, l.e.L, 15, { rows: [ROWS[0]] });
    F.face([19.3, 52.5], [19.3, 57.3]).wall(0, FOOT, 4.8, 15, PLASTER, M.PLASTER);
    F.flat([[8.6, 37], [12, 37], [12, 52.5], [19.3, 52.5], [19.3, 57.3], [8.6, 57.3]], 14.95, ROOF);
    F.cap([l.n, l.e], 15.05, PALE, { h: .25 });
    // entrance from the yard side
    lamp(doors(s.s, 26, GROUND + .1, { w: 4.4, h: 2.8, out: 2, col: FRAME }), .7);
  }

  // ---------- the tower of 1973 ----------
  {
    const [cu, cv] = [51.4, 4];
    const shaft = octagon(51.7, 4.3, 4.1, 5.5, .02);
    const wide = octagon(51.4, 4.2, 5, 6.9, .9);
    const foot = octagon(cu, cv, 4.1, 5.2, 1.9);
    const head = octagon(cu, cv, 5.1, 6.2, 2.3);
    const roof = octagon(cu, cv, 5.4, 6.5, 2.45);
    band(shaft, FOOT, shaft, 29.95, PALE, M.PLASTER);
    // pairs of windows under the gallery, narrow ones for the stairs further down
    for (const f of Object.values(F.sides(47.6, 55.8, -1.2, 9.8))) {
      for (const [u, w, y] of [[1.6, 1.1, 27.6], [3.4, 1.1, 27.6], [2.6, .8, 24.6], [2.6, .8, 21.6]]) {
        if (y < 25 && f.L > 9) continue;
        f.box(u - .06, y - .06, u + w + .06, y + 1.56, .01, .07, FRAME, M.METAL);
        glazed(f, u, u + w, [y, y + 1.5], { step: 1.2, col: FRAME, d: .08 });
      }
    }
    eaves(wide, 29.95, shaft, 29.95, CONCRETE);
    band(wide, 29.95, wide, 30.45, PALE, M.PLASTER);
    lid(wide, 30.45, CONCRETE);
    railing(wide, 30.45, STEEL);
    band(foot, 30.45, foot, 32, PLASTER, M.PLASTER);
    cab(foot, 32, head, 35.1, PALE);
    // the grey edge of the roof leans on outwards
    band(head, 35.1, roof, 36.2, STEEL, M.METAL);
    const inner = octagon(cu, cv, 1.6, 2, .8);
    band(roof, 36.2, inner, 37.05, ROOF, M.ROOF_FLAT, c => F.plate(c, [0, 0, 1], ROOF, M.ROOF_FLAT));
    lid(inner, 37.05, ROOF);
    // thicket of aerials: a railed platform at one corner, masts all round
    const [p0, p1, q0, q1] = [52.2, 55.4, 6.2, 9.4];
    for (const u of [p0, p1]) for (const v of [q0, q1]) mesh.tube(F.P(u, v, 36.2), F.P(u, v, 38.7), .05, .05, 5, STEEL, M.METAL);
    F.block(p0, p1, q0, q1, 37.5, 37.58, STEEL, M.METAL, 'neswtb');
    railing([[p0, q0], [p1, q0], [p1, q1], [p0, q1]], 37.58, STEEL);
    railing(octagon(cu, cv, 5, 6.1, 2.3), 36.3, STEEL);
    for (const [u, v, y] of [[49, 7.6, 40.1], [53.6, 7.9, 40], [55.2, 6.4, 39.6], [52.4, 9.2, 39.2], [47.2, .6, 38.9], [47.4, 4.6, 38.6], [49.4, -1.4, 38.8], [53, -1.6, 38.2], [55.4, 1.8, 38.4]]) {
      mast(u, v, 36.3, y, .035);
    }
    mast(cu, cv, 37, 38.9, .05);
  }

  // ---------- the wing of 2026 ----------
  {
    const top = 21.6;
    const f = [F.face([-55.6, 13.4], [35.6, 14.1]), F.face([-3, 36.9], [-55.6, 36.3]), F.face([-55.6, 36.3], [-55.6, 13.4]), F.face([35.6, 14.1], [35.6, 37])];
    for (const w of f) {
      w.wall(0, FOOT, w.L, GROUND + .3, PLINTH, M.GRANITE);
      const bands = [GROUND + .3, 13.4, 17.2, 21];
      for (let k = 0; k < 3; k++) {
        glazed(w, 0, w.L, [bands[k] + .75, bands[k + 1] - .05], { step: 1.5, col: FRAME, mirror: .55, big: 2, deep: .2 });
        panels(w, 0, w.L, bands[k], bands[k] + .75, PALE, { step: 3 });
      }
      panels(w, 0, w.L, 20.9, top, PALE, { step: 3 });
    }
    F.face([8.6, 37], [-3, 37]).wall(0, FOOT, 11.6, top, PALE, M.METAL);
    F.flat([[-55.6, 13.4], [35.6, 14.1], [35.6, 37], [-3, 36.9], [-55.6, 36.3]], top - .1, ROOF);
    F.cap(f, top + .1, STEEL, { h: .25 });
    for (const [u, v] of [[-50, 22], [-12, 24], [4, 22], [20, 25]]) {
      F.block(u, u + 5, v, v + 2.4, top - .1, top + 1.9, STEEL);
      F.sides(u, u + 5, v, v + 2.4).w.wall(.3, top + .3, 4.7, top + 1.6, DARK, M.METAL, undefined, .01);
    }
    lamp(doors(f[0], 40, GROUND + .15, { w: 4.8, h: 2.9, out: 1.6, col: FRAME }), .7);
  }

  // ---------- the new tower ----------
  {
    const [u0, u1, v0, v1] = [-34.3, -22.2, 18.9, 31.9];
    const [cu, cv] = [(u0 + u1) / 2, (v0 + v1) / 2];
    const neck = 46.4;
    const s = Object.values(F.sides(u0, u1, v0, v1));
    for (const f of s) {
      panels(f, 0, f.L, 21.4, neck, PALE, { step: 2, rows: 12, mat: M.PLASTER, line: mul(PALE, .62) });
      // a slot of glass up the middle of each side
      const c = f.L / 2;
      f.box(c - 1.35, 23, c + 1.35, neck - 1.2, .01, .1, FRAME, M.METAL);
      glazed(f, c - 1.25, c + 1.25, range(23.1, neck - 1.3, 11), { step: 1.25, col: FRAME, d: .11, mirror: .6 });
    }
    const shaft = octagon(cu, cv, 6.05, 6.5, .05);
    const tech = octagon(cu, cv, 7.1, 7.5, 1.3);
    const deck = octagon(cu, cv, 7.6, 8, 1.6);
    eaves(tech, neck + .9, shaft, neck, CONCRETE);
    band(tech, neck + .9, tech, 50.4, FRAME, M.METAL);
    // louvres round the technical storey
    for (let y = neck + 1.2; y < 50.2; y += .42) {
      const r = octagon(cu, cv, 7.2, 7.6, 1.34);
      band(r, y, r, y + .16, STEEL, M.METAL);
      eaves(r, y, tech, y, mul(STEEL, .7));
      band(r, y + .16, tech, y + .16, STEEL, M.METAL, c => F.plate(c, [0, 0, 1], STEEL, M.METAL));
    }
    eaves(deck, 50.4, tech, 50.4, PALE);
    band(deck, 50.4, deck, 50.75, PALE, M.METAL);
    lid(deck, 50.75, CONCRETE);
    railing(deck, 50.75, STEEL);
    const foot = octagon(cu, cv, 5.5, 5.9, 2.2);
    const head = octagon(cu, cv, 6.4, 6.8, 2.5);
    const roof = octagon(cu, cv, 6.9, 7.3, 2.7);
    band(foot, 50.75, foot, 51.6, PALE, M.METAL);
    cab(foot, 51.6, head, 55.4, FRAME);
    eaves(roof, 55.4, head, 55.4, PALE);
    band(roof, 55.4, roof, 56.3, PALE, M.METAL);
    lid(roof, 56.3, ROOF);
    F.block(cu - 2, cu + 2, cv - 2, cv + 2, 56.2, 57.4, STEEL);
    // 49.9 m above the ground at the tip
    mast(cu, cv, 57.4, 60.1, .08);
    for (const [u, v] of [[-3.8, -4], [3.8, 4], [-3.8, 4]]) mast(cu + u, cv + v, 56.3, 58.8, .04);
  }

  const R = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const hull = (ring, y0, y1, wall, roof = ROOF) => ({ r: ring.map(p => F.at(...p)), y0: y0 - base, y1: y1 - base, top: y1 - base, wall, roof });
  const GLASSY = hex('#8d9aa1');
  const shells = [
    hull(R(0, 47.4, 0, 13.9), FOOT, 21, PLASTER, TIN), hull(R(-10.2, 0, -5.5, 8.3), FOOT, 15, PLASTER),
      hull(R(56, 76.4, 0, 52.5), FOOT, 20.6, PLASTER), hull(R(12, 62, 37, 52.5), FOOT, 20.6, PLASTER),
    hull(R(56, 68, 0, 13.8), 20.6, 23.2, PLASTER), hull(R(25.6, 44.2, 37, 43.6), 20.6, 24, PLASTER), hull(R(47.6, 55.8, -1.2, 9.8), FOOT, 30, PALE),
      hull(octagon(51.4, 4, 4.8, 5.9, 2.2), 30, 36.6, GLASSY),
    hull(R(-55.6, 35.6, 13.8, 36.8), FOOT, 21.6, GLASSY), hull(R(-34.3, -22.2, 18.9, 31.9), 21.6, 46.4, PALE),
      hull(octagon(-28.25, 25.4, 7.2, 7.6, 2.6), 46.4, 56.3, GLASSY),
  ];
  // the outline of the old offices is solid by itself; these are the new wing and the front of the old tower
  const walls = [];
  const solid = ring => ring.forEach((p, i) => walls.push([F.at(...p), F.at(...ring[(i + 1) % ring.length]), 0]));
  solid([[-55.6, 13.4], [35.6, 14.1], [35.6, 37], [-55.6, 36.6]]);
  solid(R(47.6, 55.8, -1.2, 9.8));
  return { lights, walls, circles: [], shells };
}
export default {
  id: 8000000021008,
  parts: [1365534533, 1546268483, 624719369],
  replaces: 'building',
  ownFoot: true,
  build,
};

// The engine cover of the Kairos V12, a flat pane in a dark frame with three V-shaped vents behind it, and what lies below the pane: twelve cylinders
// lengthwise in two banks, cam covers in dark red crackle finish, twelve intake trumpets on a cast base, airboxes, ignition leads and struts.
import { M, MAT, box, mix, tube } from './kit.mjs';
import { BLACK, DARK, GLOSS, PAINT, PLASTIC, SATIN, SILVER, STEEL, above, rod, soft, top, xz } from './kairos-lines.mjs';

const CRACKLE = [M.METAL, [.16, .012, .012], [0, 0]], CAST = [M.METAL, [.2, .2, .205], [0, 0]], RAW = [M.CHROME, [.4, .405, .42], [0, 0]];
const HOSE = [M.RUBBER, [.018, .018, .02], [0, 0]], LEAD = [M.RUBBER, [.03, .008, .008], [0, 0]], BAY = [M.METAL, [.022, .022, .024], [0, 0]];
const FRAME = [[0, -.735], [.505, -.735], [.505, -1.6], [0, -1.615]], PANE = [[0, -.768], [.47, -.768], [.47, -1.568], [0, -1.582]];
/** a vent: a V that points to the rear, z of its tip */
const vent = (z, d = 0) => [[0, z - d], [.4 + d, z + .098 - d * .4], [.4 + d, z + .133 + d], [0, z + .035 + d]];
const VENTS = [-1.785, -1.865, -1.945];

export function cuts({ k, V, pit, slab }) {
  k.crease(xz, [[0, -2.045], [.545, -2.03], [.56, -2.0], [.56, -.73]], above, .0065);
  pit(V.top, soft(FRAME, .03), [[.003, .004, SATIN], [.028, .004, SATIN], [.031, .008, SATIN]], null, .12);
  for (const z of VENTS) {
    pit(V.top, vent(z), [[.003, .004, PAINT], [.006, .03, BLACK]], DARK, .1);
    // a blade in each, that leads the air out to the rear
    const a = [[0, z + .012], [.392, z + .108]], b = [[0, z + .03], [.392, z + .126]];
    const q = (p, d) => V.top.p([p[0], p[1]], d);
    V.blades = [...(V.blades ?? []), [q(a[0], .004), q(a[1], .004), q(b[1], .022), q(b[0], .022)]];
  }
}

export function engine({ m, s, V, both, turned }, clear) {
  for (const l of V.blades) { // thin plates
    const [a, b, c, d] = l.map(([x, y, z]) => [x, y + .0012, z]), [A, B, C, D] = l.map(([x, y, z]) => [x, y - .0012, z]);
    for (const f of [[d, c, b, a], [A, B, C, D], [a, b, B, A], [c, d, D, C]]) s.both(...f, PLASTIC);
  }
  // ---- the pane, a little below the paint ----
  const y = (x, z) => top(Math.min(x, .5), z) - .008, pane = [MAT.glass[0], MAT.glass[1], [.2, 0]];
  const X = [0, .16, .32, .474], Z = [-1.585, -1.38, -1.17, -.96, -.764];
  // the closed model is drawn without clear windows: there the pane is left out, or it would hide the engine
  if (clear) for (let i = 0; i + 1 < X.length; i++) for (let j = 0; j + 1 < Z.length; j++) {
    const at = (x, z) => [x, y(x, z), z];
    s.both(at(X[i], Z[j + 1]), at(X[i + 1], Z[j + 1]), at(X[i + 1], Z[j]), at(X[i], Z[j]), pane);
  }
  // ---- the bay ----
  const [B, F, W, L] = [-1.64, -.7, .53, .4], under = (x, z) => top(x, z) - .004;
  s.both([0, L, F], [W, L, F], [W, L, B], [0, L, B], BAY);
  s.both([W, L, B], [W, L, F], [W, under(W, F), F], [W, under(W, B), B], BAY);
  s.both([0, L, B], [W, L, B], [W, under(W, B), B], [0, under(0, B), B], BAY);
  s.both([W, L, F], [0, L, F], [0, under(0, F), F], [W, under(W, F), F], BAY);
  s.both([W, under(W, F), F + .002], [0, under(0, F), F + .002], [0, L, F + .002], [W, L, F + .002], BAY); // and from the cabin
  s.both([0, .82, -1.64], [.7, .82, -1.64], [.7, .82, -2.04], [0, .82, -2.04], DARK); // below the vents
  // ---- block, heads and cam covers, one bank on each side leaning out ----
  const z0 = -1.44, z1 = -.8, c = Math.cos(.5), e = Math.sin(.5), lie = (u, v, z) => [.21 + u * c + v * e, .735 - u * e + v * c, z];
  const run = (profile, a, b, mat, ends = true) => { // a shape seen from behind, drawn along the engine
    for (let i = 0; i + 1 < profile.length; i++) {
      const [p, q] = [profile[i], profile[i + 1]];
      s.both(lie(...p, a), lie(...p, b), lie(...q, b), lie(...q, a), mat);
    }
    if (ends) for (let i = 1; i + 1 < profile.length; i++) {
      both(lie(...profile[0], b), lie(...profile[i + 1], b), lie(...profile[i], b), mat);
      both(lie(...profile[0], a), lie(...profile[i], a), lie(...profile[i + 1], a), mat);
    }
  };
  run([[-.1, -.12], [-.1, 0], [.1, 0], [.1, -.12]], z0 + .01, z1 - .01, CAST);
  // two cams under one cover: two round backs with a hollow between them
  const half = [[-.092, 0], [-.092, .03], [-.084, .046], [-.066, .054], [-.044, .053], [-.028, .04], [-.02, .03]];
  run([...half, ...[...half].reverse().map(([u, v]) => [-u, v])], z0, z1, CRACKLE);
  run([[-.1, .001], [-.1, .009], [.1, .009], [.1, .001]], z0 - .004, z1 + .004, RAW);
  for (let i = 0; i < 4; i++) for (const u of [-.096, .096]) { // screws along the cover
    const p = lie(u, .008, mix(z0 + .02, z1 - .02, i / 3)), q = lie(u, .016, mix(z0 + .02, z1 - .02, i / 3));
    for (const g of [1, -1]) rod(m, [[g * p[0], p[1], p[2]], [g * q[0], q[1], q[2]]], .005, SILVER, 5);
  }
  // bright ribs on the covers, plugs and leads in the hollow between the cams
  for (const u of [-.074, -.058, .058, .074]) run([[u - .003, .05], [u - .003, .0565], [u + .003, .0565], [u + .003, .05]], z0 + .06, z1 - .06, RAW, false);
  const hub = [.09, .79, -.755];
  for (let i = 0; i < 6; i++) {
    const z = mix(z0 + .055, z1 - .055, i / 5), p = [lie(0, .02, z), lie(0, .062, z + .004), lie(-.012, .066, z + .03)];
    for (const g of [1, -1]) {
      const l = [...p, lie(-.012 + i * .005, .062, z1 + .012), [hub[0] + .02 + i * .006, hub[1], hub[2]]].map(v => [g * v[0], v[1], v[2]]);
      rod(m, l.slice(0, 2), .009, HOSE, 6);
      rod(m, l.slice(1), .0034, LEAD, 4);
    }
  }
  box(m, [-.13, .755, -.765], [.26, .07, .05], SATIN); // ignition
  for (const x of [-.09, .09]) box(m, [x - .03, .826, -.758], [.06, .008, .036], SILVER);
  // ---- trumpets: two rows of six on a cast base between the banks ----
  box(m, [-.115, .69, z0 + .02], [.23, .09, z1 - z0 - .04], CAST);
  box(m, [-.122, .78, z0 + .012], [.244, .008, z1 - z0 - .024], RAW);
  const horn = [[.0215, 0], [.0222, .04], [.028, .056], [.0385, .062], [.0375, .0642]];
  for (let i = 0; i < 6; i++) for (const x of [-.057, .057]) {
    const z = mix(z0 + .072, z1 - .072, i / 5), at = [x, .788, z];
    m.lathe(at, horn, 10, RAW[1], RAW[0], RAW[2]);
    m.lathe(at, [[.0375, .0642], [.027, .057], [.0212, .044], [.0205, .014]], 10, RAW[1], RAW[0], RAW[2]);
    m.lathe(at, [[.0205, .014], [0, .0145]], 8, DARK[1], DARK[0], DARK[2]);
  }
  // fuel rails beside them
  for (const g of [1, -1]) rod(m, [[g * .108, .806, z0 + .03], [g * .108, .806, z1 - .03]], .007, STEEL, 7);
  // ---- airboxes behind the ears, with ribbed hoses to the engine ----
  for (const g of [1, -1]) {
    box(m, [g > 0 ? .4 : -.51, .66, -1.0], [.11, .15, .24], SATIN);
    const way = [[.455, .74, -1.0], [.455, .752, -1.12], [.44, .757, -1.24], [.4, .757, -1.36], [.33, .757, -1.47], [.24, .757, -1.525], [.12, .757, -1.54],
      [0, .757, -1.545]];
    for (let i = 0; i + 1 < way.length; i++) for (let j = 0; j < 2; j++) {
      const at = f => way[i].map((v, n) => mix(v, way[i + 1][n], f) * (n ? 1 : g));
      const [a, b, d] = [at(j / 2 - .04), at((j + .5) / 2), at((j + 1) / 2 + .04)];
      m.tube(a, b, .034, .041, 6, HOSE[1], HOSE[0], HOSE[2]);
      m.tube(b, d, .041, .034, 6, HOSE[1], HOSE[0], HOSE[2]);
    }
  }
  // struts across the bay, oil cap, tank for the coolant
  for (const g of [1, -1]) tube(m, [g * .5, .84, -.75], [g * .5, .84, -1.6], .013, SATIN, 8);
  tube(m, [-.5, .84, -1.595], [.5, .84, -1.595], .013, SATIN, 8);
  m.lathe(lie(.0, .035, -1.4), [[.03, 0], [.03, .022], [.026, .028], [0, .028]], 12, SILVER[1], SILVER[0], SILVER[2]);
  box(m, [-.5, .7, -1.58], [.13, .11, .12], [M.METAL, [.32, .31, .27], [0, 0]]);
  m.lathe([-.435, .81, -1.52], [[.028, 0], [.028, .02], [.024, .026], [0, .026]], 12, GLOSS[1], PLASTIC[0], GLOSS[2]);
}

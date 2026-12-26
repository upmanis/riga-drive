// A light helicopter of the Robinson R44 size: rotor 10.06 m, 11.66 m long over the rotors, 3.28 m high, cabin 1.28 m wide. Colours are plain.
import { BLACK, DARK, GLASS, Mesh, STEEL, TAU, add, both, box, curve, face, flat, metal, mix, mul, norm, paint, rod, skin, tube, turned,
  wing } from './kit.mjs';

const RED = paint('#a3242b'),
  GREY = metal('#b4b8ba'),
  BLADE = flat('#d5d7d3'),
  LEG = metal('#2b2e30');
export const heli = { id: 'heli', name: 'helicopter of the R44 size', L: 11.66, span: 5.03, height: 3.28, solid: { box: [0.75, 1.9, -1.9], tail: -6.6 } };

export function helicopter(q) {
  const m = new Mesh(),
    n = [40, 20, 10][q],
    k = [30, 14, 7][q];
  // cabin: d behind its nose, which is 1.9 m in front of the mast
  const top = curve([[0, 0.98], [0.05, 1.12], [0.3, 1.42], [0.7, 1.75], [1.15, 1.98], [1.7, 2.08], [2.4, 2.06], [3, 1.94], [3.5, 1.76], [3.9, 1.6]]),
    low = curve([[0, 0.98], [0.05, 0.82], [0.3, 0.62], [0.7, 0.53], [1.3, 0.5], [2.6, 0.5], [3.1, 0.72], [3.5, 1.05], [3.9, 1.32]]),
    half = curve([[0, 0], [0.05, 0.16], [0.3, 0.4], [0.7, 0.57], [1.2, 0.64], [2.3, 0.64], [3, 0.5], [3.5, 0.28], [3.9, 0.13]]);
  const at = (d, a, h = 0) => {
    const s = Math.sin(a),
      c = Math.cos(a),
      p = 2 / 2.5;
    return [Math.sign(s) * Math.abs(s) ** p * (half(d) + h), (top(d) + low(d)) / 2 + Math.sign(c) * Math.abs(c) ** p * ((top(d) - low(d)) / 2 + h), 1.9 - d];
  };
  skin(m, Array.from({ length: k + 1 }, (_, i) => Array.from({ length: n }, (_, j) => at(3.9 * (i / k) ** 1.4, (j / n) * TAU))), RED,
    { wrap: true, flip: true });
  const pane = (d0, d1, a0, a1, bend = 0) => both(m, h => {
    const N = [8, 5, 2][q];
    skin(h, Array.from({ length: N + 1 }, (_, i) => Array.from({ length: N + 1 }, (_, j) => {
      const t = i / N;
      return at(mix(d0, d1, t) + bend * (j / N), mix(a1, a0, j / N), [0.012, 0.022, 0.05][q]);
    })), GLASS);
  });
  pane(0.14, 0.86, 0.04, 1.5, 0.12); // windscreen, one half
  pane(1.02, 1.62, 0.78, 1.52, 0.06); // front door
  pane(1.74, 2.34, 0.78, 1.52, 0.06); // rear door
  // mast with its cover, rotor head, two blades
  const wide = curve([[0, 0.34], [0.5, 0.25], [1, 0.14]]);
  skin(m, Array.from({ length: 5 }, (_, i) => Array.from({ length: n }, (_, j) => {
    const a = -(j / n) * TAU,
      t = i / 4;
    return [Math.sin(a) * wide(t) * 0.42, mix(1.95, 2.92, t), Math.cos(a) * wide(t) * 1.4 - 0.06];
  })), RED, { wrap: true });
  tube(m, [0, 2.85, 0], [0, 3.2, 0], 0.045, STEEL, q ? 6 : 12);
  box(m, [-0.09, 3.14, -0.22], [0.09, 3.26, 0.22], LEG);
  const turn = 0.35; // the way the blades happen to stand
  for (const s of [1, -1]) {
    const d = [Math.sin(turn) * s, 0, Math.cos(turn) * s],
      w = [d[2], 0, -d[0]];
    const p = (r, u, v) => add(add(mul(d, r), mul(w, u)), [0, 3.22 - 0.007 * r * r + v, 0]);
    const N = q === 2 ? 2 : 8,
      rows = v => Array.from({ length: N + 1 }, (_, i) => [-0.14, 0.12].map(u => p(mix(0.25, 5.03, i / N), u, v)));
    skin(m, rows(0.012), BLADE);
    skin(m, rows(-0.012), BLACK, { flip: true });
    skin(m, Array.from({ length: N + 1 }, (_, i) => [-0.012, 0.012].map(v => p(mix(0.25, 5.03, i / N), 0.12, v))), BLADE);
  }
  // tail boom, tail rotor, fins
  tube(m, [0, 1.46, -1.75], [0, 1.72, -6.1], 0.15, RED, q ? 8 : 18, 0.085);
  wing(m, [{ p: [0, 1.65, -5.55], c: 0.42, t: 0.1, up: [1, 0, 0] }, { p: [0, 2.5, -5.95], c: 0.32, t: 0.1, up: [1, 0, 0] }],
    { n: q ? 3 : 6, k: 2, camber: 0, mat: RED });
  wing(m, [{ p: [0, 0.98, -5.85], c: 0.26, t: 0.1, up: [1, 0, 0] }, { p: [0, 1.7, -5.6], c: 0.4, t: 0.1, up: [1, 0, 0] }],
    { n: q ? 3 : 6, k: 2, camber: 0, mat: RED });
  wing(m, [{ p: [0.05, 1.68, -5.5], c: 0.32, t: 0.1 }, { p: [0.62, 1.68, -5.55], c: 0.26, t: 0.1 }], { n: q ? 3 : 6, k: 1, camber: 0, mat: RED });
  rod(m, [0.05, 1.7, -6.13], [0.32, 1.7, -6.13], 0.045, LEG, 8);
  for (const s of [1, -1]) {
    const d = [0, Math.cos(0.7) * s, Math.sin(0.7) * s],
      w = [0, -d[2], d[1]];
    const c = [[0.08, -0.05], [0.74, -0.06], [0.74, 0.06], [0.08, 0.05]].map(([r, u]) => add([0.31, 1.7, -6.13], add(mul(d, r), mul(w, u))));
    face(m, c, BLADE, [1, 0, 0]);
    face(m, c.map(v => add(v, [-0.01, 0, 0])), BLACK, [-1, 0, 0]);
  }
  // skids
  both(m, h => {
    const s = q ? 6 : 10,
      x = 1.05;
    rod(h, [x, 0.05, 1.15], [x, 0.05, -1.75], 0.045, LEG, s);
    tube(h, [x, 0.05, 1.15], [x, 0.17, 1.42], 0.045, LEG, s, 0.03);
    for (const z of [0.72, -0.85]) {
      tube(h, [x, 0.06, z], [x - 0.12, 0.3, z], 0.04, GREY, s);
      tube(h, [x - 0.12, 0.3, z], [0.3, 0.58, z], 0.04, GREY, s);
    }
  });
  if (q < 2) {
    for (const s of [1, -1]) { // silencer and the grilles beside the engine
      turned(m, [0.28 * s, 0.72, -1.05], norm([0, -0.1, -1]), [[-0.2, 0.05], [0, 0.06], [0.24, 0.06], [0.24, 0.045]], 10, () => STEEL);
      const g = [[1, 0.35], [1, -0.1], [-1, -0.1], [-1, 0.35]].map(([u, v]) => at(2.85 + u * 0.2, s * (1.7 - v), 0.012));
      face(m, g, DARK, [s, 0, -0.2]);
    }
  }
  return m;
}

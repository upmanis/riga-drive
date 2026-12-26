// Airbus A220-300 in the colours of airBaltic, whose whole fleet it is.
// Length 38.71 m, span 35.08 m, height 11.5 m, fuselage 3.5 x 3.7 m, wheels 6.73 m apart, fan 1.85 m: type data of the maker. The lines in between are by eye from
// open photographs, see data/photo-credits.json. The name is plain lettering of our own; the marks that a real aircraft carries (registration) are left out.
import { flat, metal, paint } from './kit.mjs';

const WHITE = paint('#f3f5f5'),
  LIME = paint('#bfd32b'),
  NAVY = flat('#1c2b5a'),
  INK = flat('#22262c');

export default {
  id: 'a220',
  name: 'Airbus A220-300',
  L: 38.71,
  span: 35.08,
  height: 11.5,
  belly: 1.6,
  paint: WHITE,
  grey: metal('#c3c8ca'),
  top: [[0, 0.93], [0.03, 1.12], [0.25, 1.42], [0.6, 1.66], [1.15, 1.95], [1.7, 2.32], [2.35, 2.72], [3.1, 3.05], [4.1, 3.36], [5.4, 3.58], [7, 3.69], [9, 3.7], [30, 3.7], [34, 3.66], [37, 3.42], [38.4, 3.2], [38.71, 3.12]],
  low: [[0, 0.93], [0.03, 0.76], [0.25, 0.52], [0.6, 0.35], [1.15, 0.2], [1.9, 0.09], [3, 0.02], [4.5, 0], [24.5, 0], [27, 0.12], [30, 0.62], [33, 1.32], [36, 2.05], [38.4, 2.6], [38.71, 2.68]],
  half: [[0, 0], [0.03, 0.19], [0.25, 0.5], [0.6, 0.76], [1.15, 1.02], [1.9, 1.27], [3, 1.5], [4.5, 1.67], [6.5, 1.75], [25, 1.75], [28, 1.64], [31, 1.36], [34, 0.94], [36.5, 0.56], [38.4, 0.28], [38.71, 0.22]],
  noseEnd: 7,
  tailStart: 25,
  apu: true,
  // the green of the tail comes down round the back of the fuselage
  bands: [{ from: a => 32.1 - 2.1 * (1 - Math.cos(a)) / 2 + 0.5 * Math.cos(a), mat: LIME }],
  windows: { y: 2.42, w: 0.27, h: 0.4, pitch: 0.508, rows: [[6.95, 15.5], [17.3, 29.8]], round: 0.5 },
  cockpit: [
    // windscreen, half of it: from the post in the middle round to the side
    { up: [[2.36, 0, 0.016], [2.4, 0, 0.3], [2.62, 2.7], [2.72, 2.68]], low: [[1.42, 0, 0.022], [1.52, 0, 0.42], [1.92, 2.14], [2.16, 2.1]] },
    { up: [[2.8, 2.67], [3.1, 2.72], [3.42, 2.71], [3.56, 2.6]], low: [[2.26, 2.09], [2.85, 2.04], [3.38, 2.04], [3.58, 2.14]] },
  ],
  frame: metal('#9a9fa2'),
  doors: [
    { s: 5.35, y: 2.02, w: 0.84, h: 1.9, sill: true },
    { s: 30.75, y: 2.02, w: 0.76, h: 1.83, sill: true },
    { s: 16.4, y: 2.2, w: 0.52, h: 1.02, pane: true, r: 0.09 },
    { s: 10.2, y: 0.72, w: 1.1, h: 0.82, side: -1, handle: false },
    { s: 26, y: 0.86, w: 1.1, h: 0.8, side: -1, handle: false },
  ],
  fairing: { s0: 11.9, s1: 23.4, w: 1.98, lo: -0.16, hi: 1.5 },
  wings: [
    {
      sections: [
        [0.7, 0.98, 12.7, 6.9, 0.135],
        [1.75, 1.06, 13.2, 6.35, 0.13, { twist: -0.03 }],
        [5.9, 1.5, 15.32, 4.15, 0.115, { twist: -0.015 }],
        [16.35, 2.62, 20.62, 1.62, 0.1],
        [16.72, 2.7, 20.86, 1.5, 0.1, { up: [-0.25, 0.97, 0] }],
        [17.06, 2.98, 21.2, 1.36, 0.095, { up: [-0.72, 0.69, 0] }],
        [17.54, 4.12, 22.35, 0.62, 0.09, { up: [-0.92, 0.38, 0] }],
      ],
      tipFrom: 4,
      tipMat: LIME,
      seams: [
        [[0.27, 0.72], [0.5, 0.73], [0.74, 0.74]], [[0.75, 0.74], [0.97, 0.74]], [[0.74, 0.74], [0.74, 1]], [[0.97, 0.74], [0.97, 1]], [[0.5, 0.73], [0.5, 1]],
        [[0.3, 0.56], [0.7, 0.6]], [[0.4, 0.56], [0.4, 0.72]], [[0.55, 0.58], [0.55, 0.73]], [[0.7, 0.6], [0.7, 0.74]], [[0.26, 0.13], [0.98, 0.14]],
      ],
      pods: [[0.36, 0.62, 2.4, 0.3], [0.56, 0.6, 2.1, 0.26], [0.72, 0.58, 1.8, 0.22]],
      lamp: [16.55, 2.68, 20.75],
    },
  ],
  fin: {
    sections: [[2.9, 30.4, 6.9, 0.075], [3.35, 30.6, 6.8, 0.075], [4.1, 32.3, 5.25, 0.09], [9.9, 36.75, 1.95, 0.085]],
    mat: LIME,
    rudder: [[3.75, 36.05], [9.75, 38.1]],
    titles: [{ text: 'Baltic', tall: 1, s: 35.1, y: 4.3, mat: NAVY }],
  },
  tailplane: { sections: [[0.1, 2.75, 33.7, 3.3, 0.09], [6.1, 3.15, 36.9, 1.35, 0.085]] },
  engines: [
    {
      x: 5.32, y: 1.72, s: 11.75, R: 1.2, len: 3.55, fan: 0.93, blades: 18, mat: LIME, squash: 0.97, core: 1.05, up: -0.03,
      title: { text: 'airBaltic', tall: 0.5, d: 1.75, v: -0.18, mat: NAVY },
      pylon: [[5.32, 0.95, 12.9, 4.6, 0.1], [5.32, 1.52, 14.2, 3.4, 0.09]],
      pylonMat: WHITE,
    },
  ],
  gear: [
    { s: 3.95, top: 2.1, r: 0.36, w: 0.22, gap: 0.42, lean: 0.12, bay: [0.24, 3, 4.3], doors: [[0.3, 0.06, 3.35], [0.3, 0.06, 4.35], [0.36, -0.42, 4.25], [0.36, -0.42, 3.45]], doorMat: LIME },
    { x: 3.365, s: 19.15, top: 2.75, r: 0.53, w: 0.4, gap: 0.86, brace: [1.6, 2.1, 0.4], doors: [[3.75, 1.1, 18.75], [3.75, 1.1, 19.6], [3.72, -0.35, 19.5], [3.72, -0.35, 18.85]] },
  ],
  titles: [
    { text: 'airBaltic', tall: 1.62, s: 6.85, y: 2.02, len: 7.3, mat: NAVY, bold: 0.185, gap: 0.05 },
    { text: 'airBaltic', tall: 0.2, s: 3.55, y: 1.33, len: 0.95, mat: INK },
  ],
  blades: [[9.2, 0.38, 0.36], [16.5, 0.38, 0.36], [21.4, 0.24, 0.24], [9.8, 0.3, 0.32, 3.14159]],
  probes: [[1.75, 1.38], [1.95, 0.82]],
  beacons: [[17, 0, '#7a1512'], [10.9, 3.14159, '#7a1512']],
  /** what a car can hit, from the middle of the aircraft */
  solid: { fus: [1.4, 1.75, 36], engines: true },
};

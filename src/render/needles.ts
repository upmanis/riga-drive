// Paints the needles of pines and spruces, as white strokes; programs.ts puts them beside the bare twigs, the shader cuts branches out of a card with them.
type Stroke = (x0: number, y0: number, x1: number, y1: number, width: number) => void;

/** Closest shape around each painting, as texture coordinates, in as many corners as OUTLINE has: bare twigs are 0, pine 1, spruce 2. */
export const NEEDLE_OUTLINES = [
  [],
  [
    [0.44, 0.02],
    [0.1, 0.27],
    [0, 0.7],
    [0.5, 1],
    [1, 0.62],
    [1, 0.22],
  ],
  [
    [0.46, 0],
    [0, 0.42],
    [0.14, 0.83],
    [0.5, 1],
    [0.98, 0.76],
    [1, 0.38],
  ],
];

/** n: size of the square in pixels; the branch grows from the middle of the bottom edge to the top */
export function paintNeedles(kind: 'pine' | 'spruce', n: number, stroke: Stroke) {
  let seed = kind === 'pine' ? 71 : 137;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    k = n / 512,
    /** the branch is drawn slimmer than it is here, so it is spread to fill the square */ spread = (x: number) =>
      256 * k + (x - 256 * k) * (kind === 'pine' ? 1.38 : 1.44),
    line: Stroke = (x0, y0, x1, y1, w) => stroke(spread(x0), y0, spread(x1), y1, w);
  /** a shoot with needles all along it; long and wide: of a needle */
  const shoot = (x: number, y: number, a: number, l: number, long: number, wide: number, step: number, open: number) => {
    const bend = (r() - 0.5) * 0.5;
    for (let s = 0; s < l; s += step) {
      const t = s / l,
        b = a + bend * t,
        nx = x + Math.cos(b) * step,
        ny = y + Math.sin(b) * step;
      line(x * k, y * k, nx * k, ny * k, (3.4 - 1.6 * t) * k);
      for (const q of [-1, 1]) {
        const c = b + q * (open - 0.35 * t) * (0.75 + r() * 0.5),
          e = long * (0.7 + r() * 0.45) * (0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, t + 0.25)));
        line(nx * k, ny * k, (nx + Math.cos(c) * e) * k, (ny + Math.sin(c) * e) * k, wide * k);
      }
      x = nx;
      y = ny;
    }
    // a tuft at the tip
    for (let j = 0; j < 7; j++) {
      const c = a + bend + (r() - 0.5) * 1.3,
        e = long * (0.6 + r() * 0.4);
      line(x * k, y * k, (x + Math.cos(c) * e) * k, (y + Math.sin(c) * e) * k, wide * k);
    }
  };
  const up = -Math.PI / 2;
  if (kind === 'pine') {
    // few shoots, each a brush of long needles, with sky between them
    line(256 * k, 512 * k, 252 * k, 260 * k, 7 * k);
    shoot(252, 270, up, 190, 44, 2.6, 5, 0.75);
    for (const [y, side, a, l] of [
      [450, -1, 0.95, 165],
      [425, 1, 1.0, 175],
      [370, -1, 0.75, 215],
      [340, 1, 0.8, 200],
      [290, -1, 0.5, 190],
      [265, 1, 0.52, 180],
    ]) {
      const b = up + side * a;
      line(254 * k, y * k, (254 + Math.cos(b) * 60) * k, (y + Math.sin(b) * 60) * k, 4.5 * k);
      shoot(254 + Math.cos(b) * 40, y + Math.sin(b) * 40, b - side * 0.12, l - 40, 42, 2.6, 5, 0.8);
    }
    return;
  }
  // a flat bough: side shoots one after the other, short needles close together
  line(256 * k, 512 * k, 256 * k, 60 * k, 6 * k);
  shoot(256, 130, up, 100, 17, 2.4, 3.2, 0.95);
  for (let j = 0; j < 13; j++) {
    const t = j / 13,
      y = 478 - t * 370;
    for (const side of [-1, 1]) {
      const l = (t < 0.2 ? 150 + t * 260 : 215 * (1 - (t - 0.2) * 0.95)) * (0.8 + r() * 0.3),
        b = up + side * (1.02 - t * 0.35 + (r() - 0.5) * 0.16),
        y0 = y + r() * 12;
      shoot(256, y0, b, l, 16, 2.4, 3.2, 0.95);
      // and a smaller one on it
      if (l > 110) shoot(256 + Math.cos(b) * l * 0.45, y0 + Math.sin(b) * l * 0.45, b - side * 0.6, l * 0.38, 15, 2.4, 3.2, 0.95);
    }
  }
}

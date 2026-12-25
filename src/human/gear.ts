import { SHOE, type Ring, type Shape } from './shape';
/** What a police officer wears on the belt: a holster on the right, a radio on the left. `around`: a ring round the hips, this far outside the body. */
export function gear(m: Shape, around: (y: number, off: number) => Ring) {
  m.loft(
    [
      [0.862, 0.006],
      [0.864, 0.021],
      [0.902, 0.021],
      [0.904, 0.006],
    ].map(([y, off]) => around(y, off)),
    SHOE,
    { caps: false },
  );
  /** boxes that hang from it: x, z, bone, then height, half width and half depth of each ring */
  const boxes: [number, number, number, number[][]][] = [
    [
      -0.212,
      0.005,
      8,
      [
        [0.71, 0.014, 0.022],
        [0.72, 0.019, 0.032],
        [0.83, 0.023, 0.042],
        [0.895, 0.021, 0.04],
        [0.9, 0.015, 0.02],
        [0.945, 0.013, 0.018],
        [0.95, 0.008, 0.012],
      ],
    ],
    [
      0.212,
      -0.01,
      7,
      [
        [0.79, 0.012, 0.024],
        [0.797, 0.017, 0.03],
        [0.92, 0.017, 0.03],
        [0.927, 0.012, 0.024],
      ],
    ],
  ];
  for (const [x, z, a, rows] of boxes) {
    const rings = rows.map(([y, w, d]): Ring => ({ c: [x, y, z], r: [w, d], a: y > 0.86 ? 0 : a, b: 0, w: 0 }));
    m.loft(rings, SHOE, { seg: 10, square: 0.5 });
  }
}

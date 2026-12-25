// Where the wheels of a car stand, for the tools that draw a whole car: the preview, the overlay and the parked cars. The game does the same in
// src/axles.ts. A car whose rear wheels are others than its front ones gives `back: { track, wheelR }` in SPEC and exports backWheel and frontCalliper.
/** [{ part: its shape, turn: which axes point the other way, at: its place }] */
export const standing = car => {
  const S = car.SPEC, out = [];
  for (const z of [1, -1]) for (const g of [1, -1]) {
    const own = z < 0 && S.back, { track, wheelR } = own || S, at = [g * track / 2, wheelR, z * S.axle];
    out.push({ part: own ? 'backWheel' : 'wheel', turn: [g, 1, g], at });
    if (S.back && z > 0) out.push({ part: 'frontCalliper', turn: [g, g, 1], at });
  }
  return out;
};
export const placed = ({ turn, at }) => (p, w = 1) => p.map((v, i) => v * turn[i] + w * at[i]);

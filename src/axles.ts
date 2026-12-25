// Cars with other wheels behind than in front, such as the Porsche: wider and larger ones, with a model of their own. These cars also show their
// front brake callipers, which steer with the wheels but do not turn with them; those at the back are part of the body.
import { cross, type M4, type V3 } from './math';
export interface Axle {
  /** between the middles of the wheels */
  track: number;
  wheelR: number;
}
type Parts = [string, number][];
const BODY: [string, number] = ['tr_', 1],
  DOORS: Parts = [
    ['trl_', 1],
    ['trr_', 1],
  ],
  SAME: Parts = [['trw_', 4]],
  OWN: Parts = [
    ['trw_', 2],
    ['trb_', 2],
    ['trk_', 2],
  ];
const all = (wheels: Parts) => ({ shut: [BODY, ...wheels], open: [['tro_', 1], ...wheels, ...DOORS] as Parts });
const FOUR = all(SAME),
  TWO = all(OWN);
/** The models of a car and how many of each, in the order of its matrices: with its doors shut, and with doors that can open. */
export const partsOf = (car?: { back?: Axle }) => (car?.back ? TWO : FOUR);
/** The callipers at the front wheels. `wheel` is the middle of a wheel, `yaw` where it points; the right one is the left one turned over. */
export function calliper(wheel: V3, yaw: number, side: number): M4 {
  const x: V3 = [Math.cos(yaw) * side, 0, -Math.sin(yaw) * side],
    y: V3 = [0, side, 0];
  return new Float32Array([...x, 0, ...y, 0, ...cross(x, y), 0, ...wheel, 1]);
}

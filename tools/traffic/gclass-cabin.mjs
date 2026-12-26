// Front doors and cabin of the G 63, see doors.mjs and gclass.mjs.
import { openDoors } from './doors.mjs';
import { clearCabin } from './clear.mjs';
import { MAT } from './kit.mjs';
import { PAINT, DARK, ALLOY, PLASTIC, LEATHER, FRONT, DOOR } from './gclass-lines.mjs';

// ---- front doors, see doors.mjs ----
const FLOOR = .6, SEAT = [.4, .93, .02];
export const DOORS = {
  outline: DOOR, window: FRONT, mirror: { z: [.4, .7], y: [1.2, 1.46], x: .869 },
  min: (y) => y < 1.24 ? .8 : .79 - .13 * (y - 1.232), hinge: [.8, .66], paint: PAINT, thick: .06, jamb: .08,
  cabin: { floor: FLOOR, roof: 1.87, dash: .5, back: -1.0, half: .78, top: .66, belt: 1.24, front: .95, cloth: LEATHER, seat: SEAT, wheel: [SEAT[0], 1.27, .38],
    line: f => f.every(v => v[1] > 1.225 && Math.abs(v[0]) < .84) && f[0][11] !== PLASTIC[0] && f[0][11] !== MAT.amber[0] },
  more: ({ open }) => {
    const b = (o, z, mat = PLASTIC) => open.box(o, z, mat[1], mat[0], mat[2]);
    b([-.8, 1.1, .5], [1.6, .125, .185]); // dashboard up to the windscreen
    b([.03, 1.235, .47], [.66, .13, .02], DARK); // the long screen
    b([SEAT[0] - .055, 1.225, .36], [.11, .09, .04]);
    b([-.79, 1.12, .485], [1.58, .012, .014], ALLOY);
    for (const x of [-.1, 0, .1]) b([x - .03, 1.05, .487], [.06, .045, .012], ALLOY); // round vents, simplified
    for (const g of [0, 1]) {
      b([g ? .78 : -.86, .47, -1], [.08, FLOOR - .47, 1.66]); // step from the sill to the floor
      b([g ? .78 : -.8, FLOOR, -1], [.02, .63, .68]); // back doors inside
    }
  },
};
/** body: the finished one, see gclass.mjs */
export const doorsOf = body => clearCabin(openDoors(body, DOORS), DOORS.cabin, { seat: [.95, -.82], shelf: 1.24, end: -2.24 });

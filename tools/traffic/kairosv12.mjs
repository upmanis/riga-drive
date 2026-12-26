// Kairos V12: an invented two-seater of the eighties with twelve cylinders behind the seats, drawn for this game. Maker, name, emblem and shape are our own
// and follow no real car. Its marks: a raised spine on a blunt nose, slim fixed lamps, a flank with one pressed hourglass and no slats, an ear on each side
// for the cooling air, and an upright tail in the colour of the body with lamps stacked like an hourglass. Lines, method and tools are in kairos-lines.mjs.
import { box } from './kit.mjs';
import { DARK, SPEC, workshop } from './kairos-lines.mjs';
import { DOORS, doorsOf } from './kairos-doors.mjs';
import * as Engine from './kairos-engine.mjs';
import * as Front from './kairos-front.mjs';
import * as Rear from './kairos-rear.mjs';
import * as Side from './kairos-side.mjs';
import { backWheel, frontCalliper, rearCalliper, wheel } from './kairos-wheels.mjs';
export { DOORS, SPEC, backWheel, frontCalliper, wheel };
/** pieces that move against the body: front wheels, rear wheels, front callipers */
export const PARTS = [['trw_', wheel], ['trb_', backWheel], ['trk_', frontCalliper]];

/** clear: with covers one can look through, for the model that is drawn with a cabin */
function shell(clear) {
  const shop = workshop(), { m, s, k, c } = shop;
  for (const part of [Side, Front, Rear, Engine]) part.cuts(shop);
  Side.flanks(shop);
  Front.nose(shop, clear);
  Rear.tail(shop);
  Engine.engine(shop, clear);
  // underbody: lower and flat below the cabin, whose floor lies on it
  const under = [[-.7, .104, -.55, .7, .119, .95], [-.56, .132, -1.66, .56, .2, -.55], [-.56, .132, .95, .56, .2, 2.02], [.7, .118, -.89, .86, .19, .9],
    [-.86, .118, -.89, -.7, .19, .9], [-.8, .16, 1.68, .8, .3, 1.96], [.55, .16, 1.68, .86, .3, 1.72], [-.86, .16, 1.68, -.55, .3, 1.72],
    [-.7, .104, .95, .7, .2, .97], [-.7, .104, -.57, .7, .2, -.55]];
  for (const [x, y, z, X, Y, Z] of under) box(m, [x, y, z], [X - x, Y - y, Z - z], DARK);
  k.into(m);
  c.into(m);
  s.into(m, 38);
  Front.badges(shop);
  Rear.badges(shop);
  // the rear callipers do not turn with a wheel, so they belong to the body; the right one is mirrored
  const q = rearCalliper();
  for (const e of [1, -1]) {
    const n = m.n;
    for (let i = 0; i < q.v.length; i += 14) {
      const v = q.v.slice(i, i + 14);
      m.v.push(e * (v[0] + SPEC.back.track / 2), v[1] + SPEC.back.wheelR, v[2] - SPEC.axle, e * v[3], ...v.slice(4));
    }
    for (let i = 0; i < q.i.length; i += 3) {
      const [a, b, d] = q.i.slice(i, i + 3);
      m.i.push(n + a, n + (e > 0 ? b : d), n + (e > 0 ? d : b));
    }
  }
  return [m, c];
}
export const body = () => shell(false)[0];
export const doors = () => doorsOf(...shell(true));

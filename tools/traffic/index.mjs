// The cars in traffic. Right of way follows the order of FLEET in src/traffic.ts, not this list.
import * as octavia from './octavia.mjs'; import * as corolla from './corolla.mjs'; import * as bolt from './bolt.mjs'; import * as xc60 from './xc60.mjs'; import * as model3 from './model3.mjs'; import * as sprinter from './sprinter.mjs';
import * as courier from './courier.mjs';
export const CARS = [octavia, corolla, bolt, xc60, model3, sprinter];
/** everybody who drives or rides; unlike CARS these are not all found parked */ export const MOVING = [...CARS, courier];
/** models of one of them for the game: [name, shape] */ export const partsOf = c => [['tr_', c.body], ...(c.PARTS ?? [['trw_', c.wheel]])].map(([n, f]) => [n + c.SPEC.id, f()]).concat(doorsOf(c.SPEC.id, c));
/** the body with open doorways, the left and the right front door: drawn only while a door moves, see doors.mjs */ export const doorsOf = (id, c) => { if (!c.doors) return []; const d = c.doors(); return [['tro_' + id, d.open], ['trl_' + id, d.left], ['trr_' + id, d.right]]; };

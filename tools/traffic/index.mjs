// The cars in traffic. Right of way follows the order of FLEET in src/traffic.ts, not this list.
import * as octavia from './octavia.mjs'; import * as corolla from './corolla.mjs'; import * as bolt from './bolt.mjs'; import * as xc60 from './xc60.mjs'; import * as model3 from './model3.mjs'; import * as sprinter from './sprinter.mjs';
import * as courier from './courier.mjs'; import * as superb from './superb.mjs';
import * as vaz2106 from './vaz2106.mjs';
import * as porsche911 from './porsche911.mjs';
import * as gclass from './gclass.mjs';
import * as kairosv12 from './kairosv12.mjs';
import { BICYCLES } from './bicycles.mjs';
/** for the game: where each car's front doors hang ([x, z] of the left one), how long they are, and how high the handle is */ export const hung = l => Object.fromEntries(l.filter(([, c]) => c.DOORS).map(([id, { DOORS: D }]) => { const belt = D.window ? Math.min(...D.window.map(p => p[1])) : .95; return [id, { hinge: D.hinge, length: D.hinge[1] - Math.min(...D.outline.filter(p => p[1] < belt).map(p => p[0])), handle: belt - .15 }]; }));
export const CARS = [octavia, corolla, bolt, xc60, model3, sprinter, vaz2106, porsche911, gclass];
/** Everybody who drives or rides; unlike CARS these are not all found parked. The Kairos is not, because parked cars come in any colour, and it is only red or black. */
export const MOVING = [...CARS, courier, superb, kairosv12, ...BICYCLES];
/** models of one of them for the game: [name, shape]; the courier has none, his bicycle and box are among BICYCLES */ export const partsOf = c => (c.body ? [['tr_', c.body], ...(c.PARTS ?? [['trw_', c.wheel]])] : []).map(([n, f]) => [n + c.SPEC.id, f()]).concat(doorsOf(c.SPEC.id, c));
/** models that the game loads after it has started, from doors.pack */ export const isDoor = name => /^tr[olr]_/.test(name);
/** the body with open doorways, the left and the right front door: drawn only while a door moves, see doors.mjs */ export const doorsOf = (id, c) => { if (!c.doors) return []; const d = c.doors(); return [['tro_' + id, d.open], ['trl_' + id, d.left], ['trr_' + id, d.right]]; };

// The models of one car, for tools/steps/models.mjs. The cars take by far the longest of all models, so each is a job of its own: side by side, and not again when only a tree has changed.
import * as e36 from '../car.mjs';
import { packV } from '../geom.mjs';
import { parkedCar } from '../street-models.mjs';
import { CARS, MOVING, doorsOf, partsOf } from '../traffic/index.mjs';
const mine = () => [['carBody', e36.carBody()], ['wheel', e36.wheelMesh()], ...doorsOf('e36', e36)];
/** what: 'mine' (the car of the player), 'drive' or 'park'; id: of the car. The part `models`: [name, [{ v, n, i }]], corners as in packV */
export function run({ what, id }) {
  const car = MOVING.find(c => c.SPEC.id === id);
  const list = what === 'mine' ? mine() : what === 'park' ? [['pk_' + id, parkedCar(car)]] : partsOf(car);
  return { parts: { models: list.map(([k, l]) => [k, [l].flat().map(m => ({ v: packV(m), n: m.n, i: new Uint32Array(m.i) }))]) }, meta: {} };
}
/** the jobs for a city with these kinds of things: [name, job] */
export const jobsOf = kinds => [
  ['mine', { what: 'mine' }],
  ...MOVING.map(({ SPEC: { id } }) => ['drive-' + id, { what: 'drive', id }]),
  ...CARS.filter(c => kinds.includes('pk_' + c.SPEC.id)).map(({ SPEC: { id } }) => ['park-' + id, { what: 'park', id }])
];

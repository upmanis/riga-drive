// Those who sit in cars, get in and get out, part of tools/check-game.mjs: hands on the wheel, which is where the model of the car has it, and feet that stand.
import * as e36 from './car.mjs';
import { CARS, hung } from './traffic/index.mjs';
import * as superb from './traffic/superb.mjs';
import * as kairosv12 from './traffic/kairosv12.mjs';

/** from the wrist to the middle of a closed hand, as in src/cycle/rider.ts */ const PALM = 0.085;
/** from this height of the floor on, they step up and the second foot leaves the road sooner, as in src/boarding.ts */ const STEP = 0.65;
/** joints, as in src/body.ts */ const [EL, HA, AN] = [3, 5, 11];

/** @param body src/body.ts @param wheel src/atwheel.ts @param board src/boarding.ts @param rowOf of src/cycle/rider.ts @param profile of src/vehicles.ts */
export function seats({ body, wheel, board, rowOf, profile, Person, need }) {
  const G = { x: 0, y: 0, z: 0, yaw: 0 };
  const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const cars = [['e36', e36], ...[...CARS, superb, kairosv12].map(c => [c.SPEC.id, c])];
  let worst = 0;
  const wear = (p, row) => {
    wheel.wearIn(p, row, G);
    body.figure(p, p.act.row, p.J, p.foot);
    return k => [0, 1, 2].map(i => p.J[k * 3 + i]);
  };
  for (const [id, c] of cars) {
    const middle = wheel.rim(id, 0).map((v, i) => (v + wheel.rim(id, Math.PI)[i]) / 2);
    const model = c.DOORS?.cabin?.wheel;
    if (model) need(far(middle, model) < 0.005, `The steering wheel of ${id} is not where src/atwheel.ts has it`);
    for (const [variant, scale] of [[body.ME, 1], [3, 1.07], [12, 0.91], [body.POLICEMAN, 1.02]]) {
      for (const turned of [0, 0.5, -0.5]) {
        const p = Object.assign(new Person(), { variant, scale });
        const at = wear(p, wheel.seatedIn(p, profile(id), 1, turned));
        for (const s of [0, 1]) {
          const [e, h] = [at(EL + s), at(HA + s)];
          const palm = h.map((v, i) => v + ((v - e[i]) / far(h, e)) * PALM);
          const off = Math.min(...Array.from({ length: 90 }, (_, k) => far(palm, wheel.rim(id, (k / 45) * Math.PI))));
          worst = Math.max(worst, off);
          need(off < 0.06, `A hand is ${(off * 100).toFixed(0)} cm from the steering wheel of ${id}`);
          const up = h[1] - middle[1];
          if (turned) need(s ^ (turned > 0) ? up < 0.05 : up > -0.02, `The hands turn the wheel of ${id} the wrong way`);
        }
      }
    }
  }
  // never both hands off at once, however far it is turned
  for (let w = -4; w < 4; w += 0.01) {
    const [l, r] = [1, -1].map(s => wheel.handOver(w, s));
    need(l[1] < 0.6 || r[1] < 0.6, 'Both hands are off the wheel');
    need(Math.abs(l[0]) < 1.6 && Math.abs(r[0]) < 1.6, 'An arm goes round with the wheel');
  }
  // in and out: the foot on the road stays there, none goes into it, and nothing jumps
  const doors = hung(cars);
  for (const [id] of cars) {
    const P = profile(id);
    const w = { P, D: doors[id], hw: P.body.hw };
    for (const out of [false, true]) {
      const p = Object.assign(new Person(), { variant: body.ME, scale: 1, x: w.hw + 0.45, z: P.door[1], yaw: -Math.PI / 2, time: 5 });
      body.pose(p, p.J, p.foot);
      const move = out ? board.alighting(p, w, 1.1, true) : board.boarding(p, w, rowOf(p, G), 1.1);
      const steps = wheel.seatedIn(p, P, 1)[7] > STEP;
      let was = null;
      let stood = null;
      for (let t = 0; t <= 1; t += 1 / 72) {
        const at = wear(p, move(t));
        const foot = at(AN);
        need(Math.min(foot[1], at(AN + 1)[1]) > 0.07, `A foot goes into the road beside ${id}`);
        if (out ? t > 0.73 && t < 0.87 : t < (steps ? 0.29 : 0.55)) {
          const slip = far(foot, (stood ??= foot));
          need(slip < 0.03, `The foot on the road slides ${(slip * 100).toFixed(0)} cm beside ${id}`);
        }
        const J = [...p.J.subarray(0, 39)];
        for (let k = 0; was && k < 13; k++) {
          const jump = far(J.slice(k * 3, k * 3 + 3), was.slice(k * 3, k * 3 + 3));
          need(jump < 0.15, `Joint ${k} jumps ${(jump * 100).toFixed(0)} cm at ${t.toFixed(2)} getting ${out ? 'out of' : 'into'} ${id}`);
        }
        was = J;
      }
    }
  }
  return `hands at most ${(worst * 100).toFixed(1)} cm off ${cars.length} steering wheels`;
}

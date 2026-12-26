// The hands of the Laima clock show the time of the game: part of npm run check.
// It takes the sum that turns them out of src/scene/model.wgsl, so a change there is tested too.
import { readFileSync } from 'node:fs';
import { M } from './geom.mjs';
import { laimaClock } from './laima.mjs';

const need = (ok, what) => {
  if (!ok) throw new Error(what);
};
const read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const shader = read('scene/model.wgsl');
need(shader.includes(`const HAND = ${M.HAND}u;`), 'model.wgsl and geom.mjs do not agree on the material of the hands');
need(/fn place\(i: VI\)[^\n]*turned\(i\)/.test(shader), 'The depth of the hands is drawn where they do not stand');
const sum = (what, re) => {
  const q = re.exec(shader);
  need(q, `Cannot find ${what} in model.wgsl`);
  return q[1].replace(/\b(cos|sin)\(/g, 'Math.$1(');
};
const right = new Function('x', 'y', 'a', `return ${sum('the way across', /right \* \((x \*.*?) - x\) \+/)}`),
  up = new Function('x', 'y', 'a', `return ${sum('the way up', /vec3f\(0\., (y \*.*?) - y, 0\.\)/)}`);
const slow = +sum('the hours', /F\.clock\.x \/ (\d+)\./);

let seen = 0;
for (const lod of [0, 1]) {
  const m = laimaClock(lod),
    hands = new Map();
  for (let k = 0; k < m.n; k++) {
    const v = m.v.slice(k * 14, k * 14 + 14);
    if (v[11] !== M.HAND) continue;
    const id = [...v.slice(3, 6).map(Math.round), v[12]].join();
    hands.set(id, [...(hands.get(id) ?? []), v]);
  }
  need(hands.size === 8, `${hands.size} hands on four dials`);
  for (const [id, at] of hands) {
    const [nx, , nz, minute] = id.split(',').map(Number);
    for (const [hour, h, min] of [[0, 0, 0], [3, 90, 0], [10 + 1 / 6, 305, 60], [13.75, 52.5, 270], [22.5, 315, 180]]) {
      const a = 2 * Math.PI * ((minute ? hour : hour / slow) % 1);
      // the end of the hand that is farthest from its axis, as somebody who looks at the dial sees it
      const tip = at
        .map(v => ({ x: v[0] * nz - v[2] * nx, y: v[1] - v[6] }))
        .map(({ x, y }) => [right(x, y, a), up(x, y, a)])
        .sort((p, q) => Math.hypot(...q) - Math.hypot(...p))
        .slice(0, 2)
        .reduce((p, q) => [p[0] + q[0], p[1] + q[1]]);
      const got = ((Math.atan2(tip[0], tip[1]) * 180) / Math.PI + 360) % 360,
        off = Math.abs(((got - (minute ? min : h) + 540) % 360) - 180);
      need(off < 0.1, `At ${hour.toFixed(2)} h the ${minute ? 'minute' : 'hour'} hand points at ${got.toFixed(1)} degrees`);
      seen++;
    }
  }
}
need(/BEACONS \* 4\] = this\.hour;/.test(read('renderer.ts')), 'The time does not reach the shaders');
need(/R\.hour = sky\.hour;/.test(read('main.ts')), 'The clocks are not told the time of the game');
console.log(`both hands of the Laima clock point the right way, ${seen} times looked`);

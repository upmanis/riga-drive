// Measures the two skeletons of Microsoft Rocketbox, that of all men and that of all women, and writes src/human/rigs.json: see Rig in src/human/rig.ts.
// Needs Node 22.18 or later, because it reads TypeScript.
// Usage: node tools/people/skeleton.mjs <folder of Microsoft-Rocketbox>; then motion.mjs and avatars.mjs, which build on it
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './fbx.mjs';
import { add, dot, len, origin, scale, sub, unit } from './matrix.mjs';
const { CLAVICLE, FINGERS, FOOT, FOREARM, HAND, NAMES, NECK, PELVIS, SKULL, SPINE, SPINE1, CHEST, THUMB, TIPS, TOE, between, plain } = await import(
  '../../src/human/rig.ts'
);

const root = fileURLToPath(new URL('../../', import.meta.url));
const [box] = process.argv.slice(2);
if (!box) throw new Error('Name the folder of Microsoft-Rocketbox');
/** the women of the avatars are 1.74 m tall with their heels: that is somebody of scale .96 */
export const WOMAN = 0.96;
/** height of the ankle in body.ts */
const ANKLE = 0.085;
const mid = (a, b) => scale(add(a, b), 0.5);
const tidy = l => l.map(v => +v.toFixed(5));

/** axes and place of the bones, in metres */
function bones(get, k) {
  return NAMES.map(n => {
    const m = get(`Bip01 ${n}`);
    if (!m) throw new Error(`No bone ${n}`);
    const R = [0, 4, 8].flatMap(c => unit([m[c], m[c + 1], m[c + 2]]));
    return { R, o: scale(origin(m), k / 100) };
  });
}
const local = (R, v) => [0, 1, 2].map(c => dot(R.slice(c * 3, c * 3 + 3), v));

function measure(avatar, clip, k) {
  const skin = load(join(box, 'Assets/Avatars', avatar)).meshes()[0].bones;
  const B = bones(n => skin.find(b => b.name === n)?.link, k);
  const idle = load(join(box, 'Assets/Animations/all_animations_max_motextr_static', clip));
  const I = bones(n => idle.world(idle.start).get(n), k);
  const side = (b, S = B) => [0, 1].map(s => S[b + s].o);
  const ARM = 6;
  const THIGH = 12;
  const CALF = 14;
  /** the joints of body.ts, for a set of bones */
  const joints = (S, heel) => {
    // the middle of the head, seen from its bone as in the mesh
    const over = local(B[SKULL].R, [0, 0.065, 0.025]);
    const head = add(S[SKULL].o, [0, 1, 2].map(r => over[0] * S[SKULL].R[r] + over[1] * S[SKULL].R[3 + r] + over[2] * S[SKULL].R[6 + r]));
    const foot = side(FOOT, S).map(p => sub(p, [0, heel, 0]));
    return { J: [head, ...side(ARM, S), ...side(FOREARM, S), ...side(HAND, S), ...side(THIGH, S), ...side(CALF, S), ...foot, [0, 1, 0.4], [0, 1.75, 0.4]].flat(), over };
  };
  const heel = B[FOOT].o[1] - ANKLE;
  const { J, over } = joints(B, heel);
  const at = (j, l = J) => l.slice(j * 3, j * 3 + 3);
  const forward = side(TOE).flatMap((t, s) => {
    const f = sub(t, B[FOOT + s].o);
    return unit([f[0], 0, f[2]]);
  });
  const F = new Float64Array(180);
  plain(J, forward, 0, F);
  const axes = b => [...F.slice(b * 9, b * 9 + 9)];
  const hips = mid(at(7), at(8));
  const chest = mid(at(1), at(2));
  const seen = (b, from, frame) => local(axes(frame), sub(B[b].o, from));
  const into = B.flatMap(({ R, o }) => [0, 1, 2].flatMap(c => [...scale(R.slice(c * 3, c * 3 + 3), k), -dot(R.slice(c * 3, c * 3 + 3), o)]));
  const collar = [0, 1].flatMap(s => {
    const b = B[CLAVICLE + s];
    return [...between(axes(CHEST), 0, b.R, 0), ...local(axes(CHEST), unit(sub(at(1 + s), b.o)))];
  });
  const wrist = [0, 1].map(s => {
    const q = between(B[FOREARM + s].R, 0, B[HAND + s].R, 0);
    return 2 * Math.atan2(q[0], q[3]);
  });
  /** fingers hang as in the clip */
  const digits = [
    [FINGERS, HAND],
    [TIPS, FINGERS],
    [THUMB, HAND],
  ].flatMap(([b, from]) => [0, 1].flatMap(s => [...local(I[from + s].R, sub(I[b + s].o, I[from + s].o)), ...between(I[from + s].R, 0, I[b + s].R, 0)]));
  // somebody standing: the clip gives the width of the shoulders, the mesh the lengths
  const S = joints(I, heel).J;
  const l = (a, b, q = J) => len(sub(at(a, q), at(b, q)));
  const [LA, LB, L1, L2] = [l(1, 3), l(3, 5), l(7, 9), l(9, 11)];
  const back = len(sub(mid(at(1, S), at(2, S)), mid(at(7, S), at(8, S))));
  const neck = len(sub(at(0, S), mid(at(1, S), at(2, S))));
  const [sx, hx] = [l(1, 2, S) / 2, l(7, 8) / 2];
  const hy = ANKLE + (L1 + L2) * 0.997;
  const rest = [[0, hy + back + neck * 0.99, 0.03]];
  for (const [x, y, z] of [
    [sx, hy + back, 0],
    [sx + 0.035, hy + back - LA * 0.995, -0.012],
    [sx + 0.05, hy + back - LA * 0.995 - LB * 0.99, 0.028],
    [hx, hy, 0],
    [hx + 0.003, ANKLE + L2, 0.012],
    [hx + 0.005, ANKLE, -0.012],
  ])
    rest.push([x, y, z], [-x, y, z]);
  rest.push([0, 1, 0.4], [0, 1.75, 0.4]);
  const O = [seen(PELVIS, hips, PELVIS), seen(SPINE, hips, PELVIS), seen(SPINE1, hips, PELVIS)];
  O.push(...[SPINE1, CHEST, NECK, CLAVICLE, CLAVICLE + 1].map(b => seen(b, chest, CHEST)), over);
  for (const s of [0, 1]) O.push(local(axes(FOOT + s), sub(B[TOE + s].o, B[FOOT + s].o)));
  console.log(avatar, { LA, LB, L1, L2, back, neck, sx, hx, hy, heel, wrist });
  return {
    limbs: tidy([LA, LB, L1, L2, back, neck]),
    rest: tidy(rest.flat()),
    mesh: tidy(J),
    into: tidy(into),
    at: tidy(O.flat()),
    collar: tidy(collar),
    wrist: tidy(wrist),
    digits: tidy(digits),
    heel: +heel.toFixed(5),
  };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const men = measure('Adults/Male_Adult_02/Export/Male_Adult_02.fbx', 'm_idle_neutral_02.max.fbx', 1);
  const women = measure('Adults/Female_Adult_01/Export/Female_Adult_01.fbx', 'f_idle_neutral_01.max.fbx', 1 / WOMAN);
  writeFileSync(join(root, 'src/human/rigs.json'), `${JSON.stringify({ men, women }, null, 1).replace(/\n {3}/g, ' ').replace(/\n {2}\]/g, ' ]')}\n`);
}

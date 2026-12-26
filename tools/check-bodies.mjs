// The bodies in public/people/people.bin, part of tools/check-game.mjs: nobody may lack fingers or have eyes that do not close or turn.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

/** the shares that tools/people/finish.mjs writes on a head: a lid that closes moves by at least 3 mm of 12 */
const LID = 0.25;

/** how much smaller than it is a head may look from afar, m; and how many triangles somebody far away may have */
const LOST = 0.008;
const FAR = 1700;

/** who wears the boots of tools/people/boots.ts */
const BOOTS = ['POLICEMAN', 'POLICEWOMAN', 'GUARD'];

/** @param cast src/human/cast.ts @param rig src/human/rig.ts @param gaze src/human/gaze.ts
 *  @param wardrobe src/wardrobe.ts @param fabric src/human/fabric.ts */
export function bodies({ cast, rig, gaze, wardrobe, fabric, need }) {
  const colours = clothes({ cast, wardrobe, fabric, need });
  const all = gunzipSync(readFileSync(new URL('../public/people/people.bin', import.meta.url)));
  const size = all.readUInt32LE(0);
  const { people, points } = JSON.parse(all.subarray(4, 4 + size).toString());
  const at = 4 + size;
  const index = at + points * 32;
  let most = 0;
  /** corners of the inside of the mouth in the two coarser levels of detail, where they would be stains on the face */
  const teeth = p =>
    p.lods.slice(1).reduce((sum, { i0, n }) => {
      for (let i = 0; i < n; i++) {
        const o = at + (p.v0 + all.readUInt16LE(index + (i0 + i) * 2)) * 32;
        if (all.readInt16LE(o + 6) >> 8 === cast.FACE && all.readUInt16LE(o + 12) < 0.09 * 65535 && all.readUInt16LE(o + 14) > 0.68 * 65535) sum++;
      }
      return sum;
    }, 0);
  people.forEach((p, k) => {
    const { name } = cast.LOOKS[k];
    const seen = [new Map(), new Map()];
    let [lids, balls, shaded] = [0, 0, 0];
    /** corners of the soles that bend with the toes, left and right */ const toes = [0, 0];
    const { i0, n, holes } = p.lods[0];
    most = Math.max(most, (n + holes) / 3);
    for (let i = 0; i < n; i++) {
      const o = at + (p.v0 + all.readUInt16LE(index + (i0 + i) * 2)) * 32;
      const slot = all.readInt16LE(o + 6) >> 8;
      const share = all.readInt8(o + 11) / 127;
      if (slot === cast.FACE) {
        if (share > LID) lids++;
        if (share < -LID) balls++;
        if (share < -LID && all.readInt16LE(o + 30) > 0.4 * 32767) shaded++;
      }
      const held = b => [0, 1, 2, 3].some(q => all.readUInt8(o + 16 + q) === b && all.readUInt8(o + 20 + q) > 100);
      if (slot === cast.SOLE) for (const s of [0, 1]) toes[s] += +held(rig.TOE + s);
      if (slot !== cast.HANDS) continue;
      const bone = all.readUInt8(o + 16);
      for (const s of [0, 1]) if (bone === rig.TIPS + s || bone === rig.THUMB + s) seen[s].set(bone, (seen[s].get(bone) ?? 0) + 1);
    }
    need(!BOOTS.some(b => cast[b] === k) || toes.every(q => q > 60), `Boots without a sole that bends: ${name}`);
    need(lids > 60 && balls > 100, `The eyes do not move: ${name}`);
    need(shaded > 60, `Eyes without the shadow of their lids: ${name}`);
    if (k !== cast.ME) need(teeth(p) === 0, `Teeth that are seen from afar: ${name}`); // the picture of the player's head is cut up
    for (const s of seen) need(s.size === 2 && [...s.values()].every(c => c > 300), `A hand without finger tips: ${name}`);
    // from afar a head keeps its outline, and nobody loses the bag they carry
    if (k >= cast.CIVIL && k !== cast.ME) return;
    const corners = ({ i0, n, holes }, slot) =>
      Array.from({ length: n + holes }, (_, i) => at + (p.v0 + all.readUInt16LE(index + (i0 + i) * 2)) * 32).filter(o => all.readInt16LE(o + 6) >> 8 === slot);
    const outline = lod => {
      const heads = corners(lod, cast.FACE).map(o => [0, 2, 4].map(r => (all.readInt16LE(o + r) / 32767) * 2));
      return Array.from({ length: 18 }, (_, i) => {
        const a = ((i >> 1) / 8) * Math.PI;
        return heads.reduce((q, v) => Math.max(q, v[(i & 1) * 2] * Math.cos(a) + v[1] * Math.sin(a)), -9);
      });
    };
    const [close, far] = [outline(p.lods[0]), outline(p.lods[2])];
    const lost = Math.max(...close.map((q, i) => q - far[i]));
    need(lost < LOST, `From afar the head is ${(lost * 1000).toFixed(0)} mm smaller: ${name}`);
    need((p.lods[2].n + p.lods[2].holes) / 3 < FAR, `Too many triangles from afar: ${name}`);
    if (k < cast.CIVIL) need(p.lods.every(l => corners(l, cast.INNER).length), `A bag that is not there at every distance: ${name}`);
  });
  // the vest of the player covers the waist of his trousers, and no cloth of it is on his arms
  const me = people[cast.ME];
  const vest = [];
  const waist = [];
  for (let i = 0; i < me.lods[0].n; i++) {
    const o = at + (me.v0 + all.readUInt16LE(index + (me.lods[0].i0 + i) * 2)) * 32;
    const slot = all.readInt16LE(o + 6) >> 8;
    const [x, y, z] = [0, 2, 4].map(r => (all.readInt16LE(o + r) / 32767) * 2);
    const point = { y, turn: Math.atan2(x, z - 0.015), out: Math.hypot(x, z - 0.015) };
    if (slot === cast.TOP) {
      const bones = [0, 1, 2, 3].filter(r => all.readUInt8(o + 20 + r) > 60).map(r => all.readUInt8(o + 16 + r));
      need(!bones.some(b => b === rig.FOREARM || b === rig.FOREARM + 1), 'Cloth of the vest on an arm of the player');
      vest.push(point);
    }
    if (slot === cast.LEGS && y > 0.88) waist.push(point);
  }
  for (const q of waist) {
    const near = vest.filter(v => Math.abs(v.turn - q.turn) < 0.12);
    if (q.y < Math.min(...near.map(v => v.y)) + 0.004) continue;
    const cover = Math.max(...near.filter(v => Math.abs(v.y - q.y) < 0.025).map(v => v.out));
    need(q.out < cover - 0.004, `The trousers of the player come through his vest, ${((q.out - cover) * 1000).toFixed(1)} mm`);
  }
  // a minute of somebody's eyes
  const L = new Float32Array(3);
  let [shut, blinks, was] = [0, 0, 0];
  for (let t = 0; t < 60; t += 1 / 60) {
    gaze.gaze(3.7, t, false, L, 0);
    if (L[0] > 0.5 && was <= 0.5) blinks++;
    if (L[0] > 0.5) shut++;
    was = L[0];
    need(L.every(Number.isFinite) && L[0] <= 1 && Math.abs(L[1]) < 0.35 && Math.abs(L[2]) < 0.15, 'Eyes turn too far');
  }
  need(blinks > 10 && blinks < 40 && shut < 60 * 60 * 0.12, `Somebody blinks ${blinks} times a minute`);
  return `${people.length} bodies with all fingers, at most ${Math.round(most / 1000)} thousand triangles, ${blinks} blinks a minute, at least ${colours} ways to dress each`;
}

/** Nobody may always wear the same, and what the shader reads out of the fourth number of a colour must be what was put in. */
function clothes({ cast, wardrobe, fabric, need }) {
  const L = new Float32Array(36);
  let least = Infinity;
  for (let build = 0; build < cast.CIVIL; build++) {
    const { name } = cast.LOOKS[build];
    const seen = new Set();
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 400; n++) {
      wardrobe.dress(build, rnd, L, 0);
      for (const slot of [cast.UPPER, cast.LOWER]) {
        const [r, g, b, all] = L.subarray(slot * 4, slot * 4 + 4);
        const whole = Math.floor(all + 0.5);
        const made = Math.floor(whole / 10);
        const plain = [r, g, b].every(c => c >= 0 && Number.isFinite(c));
        need(plain && all - whole >= 0 && all - whole < 0.45, `A colour that the shader cannot read: ${name}, ${[r, g, b, all]}`);
        need(made > 0 && made <= fabric.FABRIC.down && whole % 10 <= 4, `Cloth of no kind: ${name}, ${all}`);
      }
      // with how light the photo is taken out again, and without the small differences between two of one colour
      seen.add([cast.UPPER, cast.LOWER].map(s => [0, 1, 2].map(c => Math.round(L[s * 4 + c] ** 0.45 * 12))).join());
    }
    least = Math.min(least, seen.size);
    need(seen.size > 5, `Always dressed the same: ${name}, ${seen.size} ways`);
  }
  return least;
}

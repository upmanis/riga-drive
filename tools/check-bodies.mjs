// The bodies in public/people/people.bin, part of tools/check-game.mjs: nobody may lack fingers or have eyes that do not close or turn.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

/** the shares that tools/people/finish.mjs writes on a head: a lid that closes moves by at least 3 mm of 12 */
const LID = 0.25;

/** @param cast src/human/cast.ts @param rig src/human/rig.ts @param gaze src/human/gaze.ts */
export function bodies({ cast, rig, gaze, need }) {
  const all = gunzipSync(readFileSync(new URL('../public/people/people.bin', import.meta.url)));
  const size = all.readUInt32LE(0);
  const { people, points } = JSON.parse(all.subarray(4, 4 + size).toString());
  const at = 4 + size;
  const index = at + points * 32;
  let most = 0;
  people.forEach((p, k) => {
    const { name } = cast.LOOKS[k];
    const seen = [new Map(), new Map()];
    let [lids, balls] = [0, 0];
    const { i0, n, holes } = p.lods[0];
    most = Math.max(most, (n + holes) / 3);
    for (let i = 0; i < n; i++) {
      const o = at + (p.v0 + all.readUInt16LE(index + (i0 + i) * 2)) * 32;
      const slot = all.readInt16LE(o + 6) >> 8;
      const share = all.readInt8(o + 11) / 127;
      if (slot === cast.FACE) {
        if (share > LID) lids++;
        if (share < -LID) balls++;
      }
      if (slot !== cast.HANDS) continue;
      const bone = all.readUInt8(o + 16);
      for (const s of [0, 1]) if (bone === rig.TIPS + s || bone === rig.THUMB + s) seen[s].set(bone, (seen[s].get(bone) ?? 0) + 1);
    }
    need(lids > 60 && balls > 100, `The eyes do not move: ${name}`);
    for (const s of seen) need(s.size === 2 && [...s.values()].every(c => c > 300), `A hand without finger tips: ${name}`);
  });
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
  return `${people.length} bodies with all fingers, at most ${Math.round(most / 1000)} thousand triangles, ${blinks} blinks a minute`;
}

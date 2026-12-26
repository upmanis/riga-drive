// Packs what people do while they stand into src/human/idle.bin: arms folded, a look at the watch, hands on the hips, talking, a telephone at the ear.
// Usage: node tools/people/motion.mjs <folder of Microsoft-Rocketbox> idle; without the last word motion.bin is made again as well.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** pictures a second */
const RATE = 5;
/** for each: kind, recording, from and to in seconds, and the part that may go to and fro for as long as they like */
const DOES = {
  m: [
    ['fold', 'idle_neutral_08', 20.2, 29.6, 24, 27.8],
    ['watch', 'idle_waiting_02', 7.6, 12.2],
    ['hip', 'idle_waiting_01', 9, 17, 11.5, 16.6],
    ['shift', 'gestic_listen_relaxed_01', 6.4, 22],
    ['chin', 'gestic_thoughtful_01', 0.4, 8, 3, 7.6],
    ['talk', 'gestic_talk_neutral_01', 0, 14.6],
    ['talk', 'gestic_talk_relaxed_01', 4.8, 20.6],
    ['nod', 'gestic_listen_accept_05', 0, 6],
    ['text', 'cell_phone_textmessage', 2, 14, 6, 13.6],
    ['call', 'cell_phone_talk_01', 14.4, 26.4, 15.4, 26],
  ],
  f: [
    ['hip', 'idle_waiting_01', 14.5, 27, 17, 26],
    ['shift', 'idle_neutral_09', 0, 8],
    ['clasp', 'moderate_01', 0.8, 9, 3, 8.6],
    ['hair', 'idle_touch_hair_01', 0, 4.8],
    ['talk', 'gestic_talk_relaxed_02', 0.4, 15.6],
    ['talk', 'gestic_talk_neutral_03', 1, 11],
    ['listen', 'gestic_listen_self-assured_01', 2.2, 12, 4.6, 11.6],
    ['nod', 'gestic_listen_accept_05', 0, 6],
    ['text', 'cell_phone_textmessage', 1, 9, 3, 8.6],
    ['call', 'cell_phone_talk_01', 1, 14, 4.4, 13.6, 'xyz'],
  ],
};
/** numbers of joints and feet, kept with two bytes each; the turns of the bones have one */
const JOINTS = 45;

/** @param read a recording @param take its picture at a time @param stand where the hips and the floor of somebody who just stands are */
export function idle({ root, read, take, stand }) {
  const clips = [];
  const joints = [];
  const turns = [];
  for (const sex of ['m', 'f']) {
    const [dx, dy, dz] = stand(sex);
    for (const [kind, name, from, to, a, b, how = 'static'] of DOES[sex]) {
      const film = read(sex, name, how);
      const n = Math.round((to - from) * RATE) + 1;
      clips.push({ kind, woman: sex === 'f', at: joints.length / JOINTS, n, hold: a ? [(a - from) * RATE, (b - from) * RATE] : null });
      let last = null;
      for (let i = 0; i < n; i++) {
        const { J, foot, q } = take(film, sex, from + i / RATE);
        for (let k = 0; k < 39; k++) joints.push((J[k] - [dx, dy, dz][k % 3]) * 10000);
        joints.push(...foot.map(v => v * 32000));
        // a turn and its opposite are the same: the one next to the last
        for (let k = 0; k < q.length; k += 4) {
          const f = last && [0, 1, 2, 3].reduce((s, m) => s + q[k + m] * last[k + m], 0) < 0 ? -1 : 1;
          for (let m = 0; m < 4; m++) turns.push((q[k + m] *= f) * 127);
        }
        last = q;
      }
      console.log(`${sex} ${kind}`.padEnd(10), name.padEnd(30), n, 'pictures');
    }
  }
  const head = Buffer.from(JSON.stringify(clips));
  const pad = Buffer.alloc((4 - (head.length % 4)) % 4, 32);
  const size = Buffer.alloc(4);
  size.writeUInt32LE(head.length + pad.length);
  const J = Int16Array.from(joints, v => Math.max(-32767, Math.min(32767, Math.round(v))));
  const Q = Int8Array.from(turns, v => Math.max(-127, Math.min(127, Math.round(v))));
  const all = Buffer.concat([size, head, pad, Buffer.from(J.buffer), Buffer.from(Q.buffer)]);
  writeFileSync(join(root, 'src/human/idle.bin'), all);
  console.log(`src/human/idle.bin: ${clips.length} clips, ${Math.round(all.length / 1024)} kB`);
}

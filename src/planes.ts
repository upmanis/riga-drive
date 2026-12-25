// Puts the corners of the meshes in a city file back in order. How they lie there, and why: tools/planes.mjs.
/** bytes per corner */
const SIZE = 32;
/** The first bytes of a city file: with its corners in order, or laid out in planes */
export const PLAIN = 0x41474952,
  LAID = 0x42474952;
/** list: pieces of the file, [first byte, corners].
 * breathe: lets the game draw a picture after every few milliseconds, for files that come while somebody plays */
export async function restore(data: Uint8Array, list: [number, number][], breathe = false) {
  let since = performance.now();
  for (const [at, n] of list) {
    const from = data.slice(at, at + n * SIZE);
    let o = 0;
    for (let b = 0; b < SIZE; b++) {
      let v = 0;
      for (let k = at + b, end = at + n * SIZE; k < end; k += SIZE) {
        v = v + from[o++] & 255;
        data[k] = v;
      }
    }
    if (breathe && performance.now() - since > 3) {
      await new Promise(ok => setTimeout(ok));
      since = performance.now();
    }
  }
}

// The corners of the meshes as they lie in the city files: first byte 0 of every corner, then byte 1 of every corner, and so on, each as the
// difference to the corner before. Zipped, they take about half as much as corner by corner. The game puts them back in src/planes.ts.
/** bytes per corner */
const SIZE = 32,
  /** corners in one piece, so that the game can take a breath between two */ PIECE = 65536;
/** The first bytes of a city file: RIGA, or RIGB if it has corners laid out like this.
 * A game from before them then says that the file is not valid, and does not draw nonsense. */
export const PLAIN = 0x41474952,
  LAID = 0x42474952;
/** Where the corners of these meshes are: { name: [{ v, nv }] }, one entry for each level of detail */
export const cornersOf = meshes => Object.values(meshes).flatMap(l => l.map(m => [m.v, m.nv]));
/** The same places in pieces: [first byte, corners] */
export const pieces = places =>
  places.flatMap(([at, n]) => Array.from({ length: Math.ceil(n / PIECE) }, (_, k) => [at + k * PIECE * SIZE, Math.min(PIECE, n - k * PIECE)]));
/** Lays out the corners in `data` anew, in place. */
export function lay(data, list) {
  for (const [at, n] of list) {
    const from = Uint8Array.prototype.slice.call(data, at, at + n * SIZE);
    for (let b = 0, to = at; b < SIZE; b++) for (let k = b, was = 0; k < from.length; k += SIZE) {
      data[to++] = from[k] - was;
      was = from[k];
    }
  }
}
/** The opposite of lay. */
export function restore(data, list) {
  for (const [at, n] of list) {
    const from = Uint8Array.prototype.slice.call(data, at, at + n * SIZE);
    for (let b = 0, o = 0; b < SIZE; b++) for (let k = at + b, end = at + n * SIZE, v = 0; k < end; k += SIZE) {
      v = v + from[o++] & 255;
      data[k] = v;
    }
  }
}
/** Reads an unzipped city file: its head, and the numbers it points to with the corners as they were. */
export function openCity(raw) {
  const n = raw.readUInt32LE(4),
    { laid, ...head } = JSON.parse(raw.subarray(8, 8 + n)),
    data = raw.subarray(8 + n);
  if (laid) restore(data, laid);
  return { head, data };
}

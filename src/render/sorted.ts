// Sorts what a tile is made of by material, so that walls, paving and glass are each drawn by a small program of their own instead of the one that knows every material.
// The large program is slow even where it does little: it needs room for the hungriest material in every pixel.

/** Materials that fill most of the picture, see `shade` in scene.wgsl: each gets programs of its own, see `alone` in programs.ts. */
export const ALONE = [0, 1, 2, 11, 16, 30, 31];
/** a piece of the list of corners: material (99: all the others), first index, number of indices */
export type Group = [number, number, number];
export const OTHERS = 99;

/** Puts the triangles of one square of a tile in order of their material, and says where each begins. v: the corners of the tile, 32 bytes each with the material in byte 27. I is changed in place. */
export function sortByMaterial(v: Uint8Array, I: Uint32Array, first: number, count: number): Group[] {
  const old = I.slice(first, first + count),
    place = (k: number) => {
      const at = ALONE.indexOf(v[old[k] * 32 + 27]); // the first corner decides, as it does on the graphics card
      return at < 0 ? ALONE.length : at;
    },
    n = new Array<number>(ALONE.length + 1).fill(0);
  for (let k = 0; k < count; k += 3) n[place(k)] += 3;
  const groups: Group[] = [],
    next: number[] = [];
  let at = first;
  n.forEach((c, k) => {
    next.push(at);
    if (c) groups.push([ALONE[k] ?? OTHERS, at, c]);
    at += c;
  });
  for (let k = 0; k < count; k += 3) {
    const p = place(k);
    I[next[p]] = old[k];
    I[next[p] + 1] = old[k + 1];
    I[next[p] + 2] = old[k + 2];
    next[p] += 3;
  }
  return groups;
}

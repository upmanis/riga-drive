// Where the map ends. It is made of boxes of whole tiles, not always one rectangle.
export type Box = [x: number, z: number, w: number, h: number];

export class Bounds {
  private there = new Set<number>();
  /** T: metres per tile */
  constructor(
    readonly boxes: Box[],
    private T: number,
  ) {
    for (const [x, z, w, h] of boxes)
      for (let a = 0; a < w; a += T) for (let b = 0; b < h; b += T) this.there.add(this.key(Math.floor((x + a - boxes[0][0]) / T), Math.floor((z + b - boxes[0][1]) / T)));
  }
  private key(i: number, j: number) {
    return (i + 4096) * 16384 + j + 4096;
  }
  private tile(x: number, z: number): [number, number] {
    const [X, Z] = this.boxes[0];
    return [Math.floor((x - X) / this.T), Math.floor((z - Z) / this.T)];
  }
  /** Is this point on the map, at least m metres from its end? */
  on(x: number, z: number, m = 0) {
    const [i0, j0] = this.tile(x - m, z - m),
      [i1, j1] = this.tile(x + m, z + m);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) if (!this.there.has(this.key(i, j))) return false;
    return true;
  }
  /** The point itself, or the nearest one that is m metres inside the end of the map. */
  hold(x: number, z: number, m: number): [number, number] {
    if (this.on(x, z, m)) return [x, z];
    let best: [number, number] = [x, z],
      far = Infinity;
    // every box alone, and the two sides of a line where boxes meet: there the way through is as wide as both of them share
    for (const [bx, bz, bw, bh] of this.rooms(m)) {
      const px = Math.min(Math.max(x, bx), bx + bw),
        pz = Math.min(Math.max(z, bz), bz + bh),
        d = Math.hypot(px - x, pz - z);
      if (d < far) {
        far = d;
        best = [px, pz];
      }
    }
    return best;
  }
  private rooms_: [number, Box[]] = [-1, []];
  private rooms(m: number) {
    if (this.rooms_[0] === m) return this.rooms_[1];
    const l: Box[] = this.boxes.map(([x, z, w, h]) => [x + m, z + m, w - 2 * m, h - 2 * m]);
    for (const a of this.boxes)
      for (const b of this.boxes) {
        const x0 = Math.max(a[0], b[0]),
          x1 = Math.min(a[0] + a[2], b[0] + b[2]),
          z0 = Math.max(a[1], b[1]),
          z1 = Math.min(a[1] + a[3], b[1] + b[3]);
        if (x0 === x1 && z1 - z0 > 2 * m) l.push([x0 - m, z0 + m, 2 * m, z1 - z0 - 2 * m]);
        if (z0 === z1 && x1 - x0 > 2 * m) l.push([x0 + m, z0 - m, x1 - x0 - 2 * m, 2 * m]);
      }
    this.rooms_ = [m, l];
    return l;
  }
  /** The end of the map as lines [x0, z0, x1, z1], m metres inside. */
  lines(m: number) {
    const { T } = this,
      [X, Z] = this.boxes[0],
      has = (i: number, j: number) => this.there.has(this.key(i, j)),
      out: Box[] = [];
    for (const k of this.there) {
      const i = Math.floor(k / 16384) - 4096,
        j = (k % 16384) - 4096,
        x = X + i * T,
        z = Z + j * T;
      for (const s of [-1, 1]) {
        /** how far a line goes at one of its ends: in at an outer corner, on at an inner one */
        const more = (turn: boolean, on: boolean) => (turn ? (on ? m : 0) : -m);
        if (!has(i, j + s)) {
          const y = s < 0 ? z + m : z + T - m;
          out.push([x - more(has(i - 1, j), has(i - 1, j + s)), y, x + T + more(has(i + 1, j), has(i + 1, j + s)), y]);
        }
        if (!has(i + s, j)) {
          const y = s < 0 ? x + m : x + T - m;
          out.push([y, z - more(has(i, j - 1), has(i + s, j - 1)), y, z + T + more(has(i, j + 1), has(i + s, j + 1))]);
        }
      }
    }
    return out;
  }
}

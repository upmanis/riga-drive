// Places for the painted signs in one shared picture. Signs come and go with their tiles, so space is given back and used again.
export interface Spot { x: number; y: number; w: number; h: number }
/** free stretches of a line */
class Spans {
  free: [number, number][];
  constructor(n: number) { this.free = [[0, n]]; }
  take(n: number) { const k = this.free.findIndex(([a, b]) => b - a >= n); if (k < 0) return -1; const f = this.free[k], a = f[0]; f[0] += n; if (f[0] === f[1]) this.free.splice(k, 1); return a; }
  give(a: number, n: number) { const F = this.free; let k = F.findIndex(f => f[0] > a); if (k < 0) k = F.length; F.splice(k, 0, [a, a + n]); if (F[k + 1]?.[0] === a + n) { F[k][1] = F[k + 1][1]; F.splice(k + 1, 1); } if (k && F[k - 1][1] === a) { F[k - 1][1] = F[k][1]; F.splice(k, 1); } }
}
/** Rows of one height each, opened when first needed and given back when empty. Signs have only a few different heights, so little is wasted. */
export class SignStore {
  private rows = new Map<number, { h: number; used: number; line: Spans }>(); private down: Spans; w: number;
  constructor(w: number, h: number) { this.w = w; this.down = new Spans(h); }
  take(w: number, h: number): Spot | null {
    const H = Math.ceil(h / 8) * 8, put = (y: number, r: { used: number; line: Spans }): Spot | null => { const x = r.line.take(w); if (x < 0) return null; r.used++; return { x, y, w, h }; };
    for (const [y, r] of this.rows) if (r.h === H) { const s = put(y, r); if (s) return s; }
    const y = this.down.take(H); if (y >= 0) { const r = { h: H, used: 0, line: new Spans(this.w) }; this.rows.set(y, r); return put(y, r); }
    for (const [y, r] of this.rows) if (r.h > H) { const s = put(y, r); if (s) return s; } // full: rather a row that is too high than no sign
    return null;
  }
  give(s: Spot) { const r = this.rows.get(s.y)!; r.line.give(s.x, s.w); if (!--r.used) { this.rows.delete(s.y); this.down.give(s.y, r.h); } }
}

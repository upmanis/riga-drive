const N = 2048, PPM = 20, TILE = 64, T = N / TILE; // picture points, points per metre, squares that are sent on their own
/** Blood on the ground: a picture of the 100 m around the car that wraps round as it moves. What drops out of it is forgotten. */
export class BloodMap {
  readonly size = N; private px = new Uint8Array(N * N); private dirty = new Set<number>(); private used = new Set<number>(); private cx = NaN; private cz = NaN;
  /** keeps the picture around the car */
  follow(x: number, z: number) { const S = TILE / PPM, a = Math.round(x / S), b = Math.round(z / S); if (a === this.cx && b === this.cz) return; this.cx = a; this.cz = b; for (const k of [...this.used]) { const w = this.world.get(k)!; if (Math.abs(w[0] - a + .5) > T / 2 - .4 || Math.abs(w[1] - b + .5) > T / 2 - .4) { const i = k % T, j = k / T | 0; for (let y = 0; y < TILE; y++) this.px.fill(0, (j * TILE + y) * N + i * TILE, (j * TILE + y) * N + i * TILE + TILE); this.used.delete(k); this.world.delete(k); this.dirty.add(k); } } }
  private world = new Map<number, [number, number]>(); // which square of the world each used square of the picture holds
  at(x: number, z: number) { const i = Math.floor(x * PPM), j = Math.floor(z * PPM); return this.px[(j & N - 1) * N + (i & N - 1)] / 255; }
  /** a soft round spot, r in metres, strength up to 1 */
  spot(x: number, z: number, r: number, much = 1) {
    if (!(Math.abs(x * PPM / TILE - this.cx) < T / 2 - 1.5 && Math.abs(z * PPM / TILE - this.cz) < T / 2 - 1.5)) return; const R = r * PPM, u = x * PPM - .5, v = z * PPM - .5;
    for (let j = Math.floor(v - R - 1); j <= v + R + 1; j++) for (let i = Math.floor(u - R - 1); i <= u + R + 1; i++) { const d = Math.hypot(i - u, j - v) / (R + .5); if (d >= 1) continue; const q = Math.min(1, (1 - d) * 1.6) * much * 255, a = i & N - 1, b = j & N - 1, o = b * N + a; if (q <= this.px[o]) continue; this.px[o] = q; const k = (b >> 6) * T + (a >> 6); this.dirty.add(k); if (!this.used.has(k)) { this.used.add(k); this.world.set(k, [i >> 6, j >> 6]); } }
  }
  /** a streak from one place to another */
  streak(x0: number, z0: number, x1: number, z1: number, r: number, much: number) { const n = Math.min(24, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (r * .7))) || 1; for (let k = 0; k <= n; k++) this.spot(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n, r, much); }
  send(d: GPUDevice, texture: GPUTexture) { for (const k of this.dirty) { const x = k % T * TILE, y = (k / T | 0) * TILE; d.queue.writeTexture({ texture, origin: [x, y] }, this.px, { offset: y * N + x, bytesPerRow: N }, [TILE, TILE]); } this.dirty.clear(); }
}

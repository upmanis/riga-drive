// The horn of an ordinary car, calculated like all other sounds: two discs that sound a third apart. src/game/horn.ts says when, audio.ts plays it.
/** the two notes in whole Hz, so that a second of them runs into itself without a click */
const NOTES = [415, 523];

/** One second, to be played round and round. */
export function beep(sr: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(sr);
  // little bass, most of it between 1 and 3 kHz, as from a steel disc behind the grille
  const disc = (f: number) => 1 / Math.sqrt(1 + (600 / f) ** 2) / (1 + (f / 3000) ** 2);
  let top = 1e-6;
  for (let i = 0; i < sr; i++) {
    let v = 0;
    for (const f of NOTES) for (let k = 1; k * f < 8000; k++) v += (Math.sin((2 * Math.PI * f * k * i) / sr) * disc(k * f)) / Math.sqrt(k);
    out[i] = Math.tanh(v);
    top = Math.max(top, Math.abs(out[i]));
  }
  for (let i = 0; i < sr; i++) out[i] *= 0.95 / top;
  return out;
}

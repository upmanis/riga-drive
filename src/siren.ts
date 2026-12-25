// The siren of the police car: a wail that rises and falls, calculated like all other sounds. It sounds only while the player has it on, see src/game/horn.ts; audio.ts plays it.
/** seconds for one rise and fall */
const WAIL = 4.6;
const LOW = 620;
const HIGH = 1420;

/** One rise and fall, made so that its end runs into its beginning. The rise takes a third of the time. */
export function wail(sr: number): Float32Array<ArrayBuffer> {
  const n = Math.round(sr * WAIL);
  const pitch = (i: number) => {
    const p = i / n;
    const up = p < 0.35 ? p / 0.35 : (1 - p) / 0.65;
    return LOW * (HIGH / LOW) ** (0.5 - 0.5 * Math.cos(Math.PI * up));
  };
  let turns = 0;
  for (let i = 0; i < n; i++) turns += pitch(i) / sr;
  const whole = Math.round(turns) / turns; // a whole number of waves fits into the loop
  // the horn of the loudspeaker lets the middle through: bass is missing and the top is soft
  const horn = (f: number) => 1 / Math.sqrt(1 + (700 / f) ** 4) / Math.sqrt(1 + (f / 3200) ** 4);
  const out = new Float32Array(n);
  let phase = 0;
  let top = 1e-6;
  for (let i = 0; i < n; i++) {
    const f = pitch(i) * whole;
    phase += f / sr;
    let v = 0;
    for (let k = 1; k * f < Math.min(9000, sr / 2); k++) v += (Math.sin(2 * Math.PI * phase * k) * horn(k * f) * (k % 2 ? 1 : 0.35)) / k;
    out[i] = v;
    top = Math.max(top, Math.abs(v));
  }
  for (let i = 0; i < n; i++) out[i] *= 0.95 / top;
  return out;
}

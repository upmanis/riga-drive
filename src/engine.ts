/**
 * Straight-six engine like the BMW M50 (2.5 litres, firing order 1-5-3-6-2-4), calculated sample by sample from its working cycle; no recordings.
 * Each cylinder sends a pressure pulse into one of two exhaust branches (cylinders 1-3 and 4-6). The branches differ slightly in length, join, and pass a pipe and a silencer.
 * The class must not refer to anything outside itself: its source text is loaded into the audio thread.
 */
export class EngineCore {
  rpm = 720; load = 0; inside = 0; // targets, set from outside
  private r = 720; private l = 0; private ph = 0; private wander = 0; private n = 0;
  private a = new Float64Array(2); private b = new Float64Array(2); // pulse shapers, one per branch
  private d: Float32Array[]; private lpR = new Float64Array(3); private s = new Float64Array(12); private bq: number[][]; private env = 0; private tick = 0; private inn = 0; private inb = 0; private pop = 0;
  private order = [0, 4, 2, 5, 1, 3]; private gain = [1, .96, 1.03, .98, 1.03, .96]; // cylinders are never quite equal
  private sr: number;
  constructor(sr: number) {
    this.sr = sr;
    this.d = [.0040, .0043, .0128].map(t => new Float32Array(Math.round(t * sr)));
    const bp = (f: number, q: number) => { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / 2 / q, a0 = 1 + al; return [al / a0, -2 * Math.cos(w) / a0, (1 - al) / a0, 0, 0, 0, 0]; };
    this.bq = [bp(132, .8), bp(262, 1.8), bp(540, 2), bp(190, 1.6), bp(430, 2.2), bp(960, 2.4), bp(1900, .7), bp(5200, .9)];
  }
  private f(k: number, x: number) { const c = this.bq[k], y = c[0] * (x - c[4]) - c[1] * c[5] - c[2] * c[6]; c[4] = c[3]; c[3] = x; c[6] = c[5]; c[5] = y; return y; }
  process(out: Float32Array) {
    const sr = this.sr, k1 = 1 - Math.exp(-1 / (sr * .018)), k2 = 1 - Math.exp(-1 / (sr * .03)), s = this.s;
    for (let i = 0; i < out.length; i++) {
      this.r += (this.rpm - this.r) * k1; this.l += (this.load - this.l) * k2; const slow = Math.max(0, 1 - (this.r - 600) / 1500); this.wander += ((Math.random() - .5) * 2 - this.wander) * 9 / sr * 6;
      const rpm = Math.max(300, this.r * (1 + this.wander * .05 * slow)), load = this.l, hi = Math.min(1, rpm / 6500), white = Math.random() * 2 - 1, step = rpm * 6 / sr, p0 = this.ph; this.ph += step;
      const kk = Math.exp(-1 / (sr * (.00016 + 7 / (rpm * 6)))); let e0 = 0, e1 = 0; // pulse width: part time, part crank angle
      if (Math.floor(this.ph / 120) !== Math.floor(p0 / 120)) { // a cylinder fires
        const cyl = this.order[Math.floor(this.ph / 120) % 6], frac = this.ph % 120 / step, amp = (.2 + .8 * load) * this.gain[cyl] * (1 + (Math.random() - .5) * (.07 + .22 * slow)), g = amp * (1 - kk) * (1 - kk) * 110 * .0009 * sr / 48;
        if (cyl < 3) { this.a[0] += g * frac; e0 = g * (1 - frac); } else { this.a[1] += g * frac; e1 = g * (1 - frac); }
        this.env = Math.max(this.env, amp); this.inb += (.12 + .88 * load) * (1 + (Math.random() - .5) * .1); if (load < .06 && rpm > 3300 && Math.random() < .012) this.pop = 1;
      }
      if (Math.floor(this.ph / 60) !== Math.floor(p0 / 60)) this.tick = .5 + Math.random() * .5; // valve gear
      if (this.ph >= 720) this.ph -= 720;
      // exhaust: branch, reflection at the junction, then pipe and silencer
      this.pop *= .994; let sum = 0; for (let b = 0; b < 2; b++) { const D = this.d[b], j = this.n % D.length, back = D[j]; this.lpR[b] += (back - this.lpR[b]) * .34; this.a[b] = this.a[b] * kk; this.b[b] = this.b[b] * kk + this.a[b]; const x = this.b[b] - this.lpR[b] * .34; D[j] = x; sum += back; }
      this.a[0] += e0; this.a[1] += e1; sum += this.pop * white * .5;
      const P = this.d[2], j = this.n % P.length, back = P[j]; this.lpR[2] += (back - this.lpR[2]) * .16; const x = sum - this.lpR[2] * .42; P[j] = x; this.n++;
      const fc = 230 + 900 * load * (.35 + .65 * hi) + 560 * hi, q = 1 - Math.exp(-2 * Math.PI * fc / sr); s[0] += (back - s[0]) * q; s[1] += (s[0] - s[1]) * q; s[2] += (s[1] - s[2]) * (2 * Math.PI * 34 / sr); const soft = s[1] - s[2];
      const exhaust = soft * .85 + this.f(0, back) * .5 + this.f(1, back) * .55 + this.f(2, back) * (.35 + .9 * load * hi) + (back - s[0]) * (.02 + .1 * load);
      // intake: air drawn in gulps, resonating in the manifold; opens up with the throttle
      const kin = Math.exp(-step / 26); this.inb *= kin; this.inn = this.inn * kin + this.inb * (1 - kin); const air = this.inn + this.inb * white * .1, intake = (this.f(3, air) * 1.1 + this.f(4, air) * 1.7 + this.f(5, air) * 1.5) * (.15 + .85 * load) * (.35 + .65 * hi);
      this.env *= Math.exp(-step / 34); const rasp = this.f(6, white * this.env) * (.25 + 2.4 * load) * hi; this.tick *= Math.exp(-1 / (sr * .0011)); const valves = this.f(7, white * this.tick) * (.12 + .3 * hi);
      const ins = this.inside, y = exhaust * (1.05 - .5 * ins) + intake * (.75 + .5 * ins) + rasp * (1 - .4 * ins) + valves * (1 - .3 * ins);
      out[i] = Math.tanh(y * (.42 + (1 - load) * (.3 + 2.8 * (1 - hi) ** 6)));
    }
  }
}

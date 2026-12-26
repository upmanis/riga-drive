import type { EngineKind } from './vehicles';
/** the kinds as numbers, for EngineCore.kind */
export const KINDS: Record<EngineKind, number> = { six: 0, four: 1, diesel: 2, flat: 3, electric: 4, v8: 5, v12: 6 };
/**
 * Engines, calculated sample by sample. The main one is a straight-six engine like the BMW M50 (2.5 litres, firing order 1-5-3-6-2-4), worked out from its working cycle; no recordings.
 * Each cylinder sends a pressure pulse into one of two exhaust branches (cylinders 1-3 and 4-6). The branches differ slightly in length, join, and pass a pipe and a silencer.
 * The four-cylinder petrol engine, the flat six, the V8, the V12 and the diesel are the same machine with other numbers; the diesel also knocks. The electric motor is a few tones that follow its turning.
 * A change of engine, and switching off, first fades out, so nothing clicks; every engine is built at the start, so nothing is allocated later.
 * The class must not refer to anything outside itself: its source text is loaded into the audio thread.
 */
export class EngineCore {
  rpm = 720; load = 0; inside = 0; kind = 0; on = 1; // targets, set from outside
  private r = 720; private l = 0; private ph = 0; private wander = 0; private n = 0;
  private a = new Float64Array(2); private b = new Float64Array(2); // pulse shapers, one per branch
  private d: Float32Array[]; private lpR = new Float64Array(3); private s = new Float64Array(12); private bq: number[][]; private env = 0; private tick = 0; private inn = 0; private inb = 0; private pop = 0; private kn = 0;
  private now = 0; private open = 1; private first = true; private voices; private v; private turn = 0; // the engine that sounds now, and how far it is faded in
  private sr: number;
  constructor(sr: number) {
    this.sr = sr;
    const bp = (f: number, q: number) => { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / 2 / q, a0 = 1 + al; return [al / a0, -2 * Math.cos(w) / a0, (1 - al) / a0, 0, 0, 0, 0]; }, lines = (...t: number[]) => t.map(t => new Float32Array(Math.round(t * sr)));
    // every: degrees between two cylinders firing; tick: between two valves; gain: cylinders are never quite equal; side: the exhaust branch of each; top: revs that count as high; rest, full: strength of a pulse without load, and what load adds; width: of a pulse, in degrees; sway: how unsteady it idles
    this.voices = [
      { every: 120, tick: 60, order: [0, 4, 2, 5, 1, 3], gain: [1, .96, 1.03, .98, 1.03, .96], side: [0, 0, 0, 1, 1, 1], top: 6500, rest: .2, full: .8, rough: .07, width: 7, sway: .05, air: 1, rasp: 1, valves: 1, knock: 0, vol: 1, d: lines(.0040, .0043, .0128), bq: [bp(132, .8), bp(262, 1.8), bp(540, 2), bp(190, 1.6), bp(430, 2.2), bp(960, 2.4), bp(1900, .7), bp(5200, .9)] },
      { every: 180, tick: 90, order: [0, 2, 3, 1], gain: [1, .95, 1.04, .97], side: [0, 1, 1, 0], top: 6300, rest: .2, full: .8, rough: .08, width: 8, sway: .04, air: 1.1, rasp: .8, valves: .9, knock: 0, vol: 1, d: lines(.0033, .0035, .0104), bq: [bp(118, .8), bp(300, 1.6), bp(640, 1.8), bp(230, 1.5), bp(540, 2), bp(1180, 2.2), bp(2200, .7), bp(5600, .9)] },
      { every: 180, tick: 90, order: [0, 2, 3, 1], gain: [1, .88, 1.1, .94], side: [0, 1, 1, 0], top: 4500, rest: .28, full: .72, rough: .14, width: 6, sway: .035, air: .45, rasp: .5, valves: 1.6, knock: 1.2, vol: .84, d: lines(.0047, .0051, .0156), bq: [bp(88, .8), bp(185, 1.5), bp(390, 1.7), bp(150, 1.5), bp(340, 2), bp(760, 2.2), bp(1500, .7), bp(4300, .9), bp(1250, 1.1), bp(2700, 1.3)] },
      // flat six with two turbochargers: the cylinders fire left and right in turn, short pipes, and the turbines take the edge off
      { every: 120, tick: 60, order: [0, 5, 1, 3, 2, 4], gain: [1, .93, 1.05, .97, 1.04, .92], side: [0, 0, 0, 1, 1, 1], top: 7500, rest: .22, full: .9, rough: .1, width: 9,
        sway: .035, air: 1.5, rasp: 1.15, valves: 1.3, knock: 0, vol: 1.05, d: lines(.0027, .0033, .0088),
        bq: [bp(105, .9), bp(235, 1.7), bp(610, 1.8), bp(210, 1.6), bp(500, 2), bp(1120, 2.3), bp(2300, .8), bp(6100, .9)] },
    ];
    // V8 with two turbochargers (4 is the electric motor, which has no cylinders). Its crank stands crosswise, so each side of the exhaust gets its pulses unevenly:
    // that is the burble of a V8. The order of firing is 1-5-4-2-6-3-7-8.
    this.voices[5] = { every: 90, tick: 45, order: [0, 4, 3, 1, 5, 2, 6, 7], gain: [1, .93, 1.06, .97, 1.05, .92, 1.02, .95], side: [0, 0, 0, 0, 1, 1, 1, 1], top: 7000,
      rest: .26, full: .9, rough: .1, width: 10, sway: .04, air: .9, rasp: 1.1, valves: .7, knock: 0, vol: 1.05, d: lines(.0046, .0058, .0149),
      bq: [bp(78, .9), bp(168, 1.6), bp(410, 1.8), bp(160, 1.5), bp(370, 2), bp(840, 2.2), bp(1700, .7), bp(4700, .9)] };
    // V12 without turbochargers: a cylinder fires every 60 degrees, left and right bank in turn, so each branch hears an even straight six and both together
    // sing an octave higher. The order of firing is 1-12-5-8-3-10-6-7-2-11-4-9, 1 to 6 on the left. Twelve small gulps of air, and four camshafts behind the seats.
    this.voices[6] = { every: 60, tick: 30, order: [0, 11, 4, 7, 2, 9, 5, 6, 1, 10, 3, 8], gain: [1, .97, 1.03, .98, 1.02, .97, .98, 1.03, .97, 1.02, .98, 1.03],
      side: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1], top: 7600,
      rest: .08, full: .92, rough: .05, width: 4, sway: .03, air: 1.7, rasp: .8, valves: .75, knock: 0, vol: 1,
      d: lines(.0024, .0026, .0079), bq: [bp(168, .8), bp(385, 1.6), bp(790, 1.8), bp(310, 1.4), bp(720, 1.8), bp(1480, 2.1), bp(2700, .7), bp(6300, .9)] };
    this.v = this.voices[0]; this.d = this.v.d; this.bq = this.v.bq;
  }
  /** starts the wanted engine from rest */
  private change() {
    this.now = this.kind; this.r = this.rpm; this.l = this.load; const v = this.v = this.voices[this.now] ?? this.v; this.d = v.d; this.bq = v.bq; for (const d of this.d) d.fill(0); for (const c of this.bq) c.fill(0, 3);
    this.a.fill(0); this.b.fill(0); this.lpR.fill(0); this.s.fill(0); this.ph = this.env = this.tick = this.inn = this.inb = this.pop = this.kn = this.turn = 0;
  }
  /** One sample of the electric motor: the hum of its magnets and the whine of its gear, higher and louder with speed and under load, silent at rest. */
  private motor(sr: number) {
    const f = Math.max(0, this.r) / 60, w = 2 * Math.PI * (this.turn = (this.turn + f / sr) % 1), v = Math.min(1, f / 45), hi = Math.min(1, f / 200), load = this.l, s = this.s, white = Math.random() * 2 - 1;
    s[0] += (white - s[0]) * (.02 + .1 * hi); s[1] += (s[0] - s[1]) * .01; // air and bearings
    return v * v * (.065 + .13 * hi) * (.3 + .7 * load) * (Math.sin(w * 8) * (1 - .5 * hi) + Math.sin(w * 16 + .4) * .3 + Math.sin(w * 23) * .45 * (1 - .4 * hi) + Math.sin(w * 6) * .35) * (1 - .25 * this.inside) + (s[0] - s[1]) * .1 * v * hi;
  }
  private f(k: number, x: number) { const c = this.bq[k], y = c[0] * (x - c[4]) - c[1] * c[5] - c[2] * c[6]; c[4] = c[3]; c[3] = x; c[6] = c[5]; c[5] = y; return y; }
  process(out: Float32Array) {
    if (this.first) { this.first = false; if (this.kind || !this.on) { this.change(); this.open = +!!this.on; } } if (!this.open) { if (!this.on) { out.fill(0); return; } this.change(); }
    const sr = this.sr, k1 = 1 - Math.exp(-1 / (sr * .018)), k2 = 1 - Math.exp(-1 / (sr * .03)), s = this.s;
    for (let i = 0; i < out.length; i++) {
      if (!this.on || this.kind !== this.now) { this.open -= 1 / (sr * (this.on ? .04 : .25)); if (this.open <= 0) { this.open = 0; if (!this.on) { out.fill(0, i); return; } this.change(); } } else if (this.open < 1) this.open = Math.min(1, this.open + 1 / (sr * .08));
      this.r += (this.rpm - this.r) * k1; this.l += (this.load - this.l) * k2; const slow = Math.max(0, 1 - (this.r - 600) / 1500); this.wander += ((Math.random() - .5) * 2 - this.wander) * 9 / sr * 6; if (this.now === 4) { out[i] = this.motor(sr) * this.open; continue; }
      const v = this.v, rpm = Math.max(300, this.r * (1 + this.wander * v.sway * slow)), load = this.l, hi = Math.min(1, rpm / v.top), white = Math.random() * 2 - 1, step = rpm * 6 / sr, p0 = this.ph; this.ph += step;
      const kk = Math.exp(-1 / (sr * (.00016 + v.width / (rpm * 6)))); let e0 = 0, e1 = 0; // pulse width: part time, part crank angle
      if (Math.floor(this.ph / v.every) !== Math.floor(p0 / v.every)) { // a cylinder fires
        const cyl = v.order[Math.floor(this.ph / v.every) % v.order.length], frac = this.ph % v.every / step, amp = (v.rest + v.full * load) * v.gain[cyl] * (1 + (Math.random() - .5) * (v.rough + .22 * slow)), g = amp * (1 - kk) * (1 - kk) * 110 * .0009 * sr / 48;
        if (!v.side[cyl]) { this.a[0] += g * frac; e0 = g * (1 - frac); } else { this.a[1] += g * frac; e1 = g * (1 - frac); }
        this.env = Math.max(this.env, amp); this.inb += (.12 + .88 * load) * (1 + (Math.random() - .5) * .1); if (load < .06 && rpm > 3300 && Math.random() < .012 && !v.knock) this.pop = 1; if (v.knock) this.kn = (.55 + .45 * load) * v.gain[cyl] * (.6 + .8 * Math.random()) * (1 - .55 * hi);
      }
      if (Math.floor(this.ph / v.tick) !== Math.floor(p0 / v.tick)) this.tick = .5 + Math.random() * .5; // valve gear
      if (this.ph >= 720) this.ph -= 720;
      // exhaust: branch, reflection at the junction, then pipe and silencer
      this.pop *= .994; let sum = 0; for (let b = 0; b < 2; b++) { const D = this.d[b], j = this.n % D.length, back = D[j]; this.lpR[b] += (back - this.lpR[b]) * .34; this.a[b] = this.a[b] * kk; this.b[b] = this.b[b] * kk + this.a[b]; const x = this.b[b] - this.lpR[b] * .34; D[j] = x; sum += back; }
      this.a[0] += e0; this.a[1] += e1; sum += this.pop * white * .5;
      const P = this.d[2], j = this.n % P.length, back = P[j]; this.lpR[2] += (back - this.lpR[2]) * .16; const x = sum - this.lpR[2] * .42; P[j] = x; this.n++;
      const fc = 230 + 900 * load * (.35 + .65 * hi) + 560 * hi, q = 1 - Math.exp(-2 * Math.PI * fc / sr); s[0] += (back - s[0]) * q; s[1] += (s[0] - s[1]) * q; s[2] += (s[1] - s[2]) * (2 * Math.PI * 34 / sr); const soft = s[1] - s[2];
      const exhaust = soft * .85 + this.f(0, back) * .5 + this.f(1, back) * .55 + this.f(2, back) * (.35 + .9 * load * hi) + (back - s[0]) * (.02 + .1 * load);
      // intake: air drawn in gulps, resonating in the manifold; opens up with the throttle
      const kin = Math.exp(-step / 26); this.inb *= kin; this.inn = this.inn * kin + this.inb * (1 - kin); const air = this.inn + this.inb * white * .1, intake = (this.f(3, air) * 1.1 + this.f(4, air) * 1.7 + this.f(5, air) * 1.5) * (.15 + .85 * load) * (.35 + .65 * hi) * v.air;
      this.env *= Math.exp(-step / 34); const rasp = this.f(6, white * this.env) * (.25 + 2.4 * load) * hi * v.rasp; this.tick *= Math.exp(-1 / (sr * .0011)); const valves = this.f(7, white * this.tick) * (.12 + .3 * hi) * v.valves;
      let knock = 0; if (v.knock) { this.kn *= Math.exp(-1 / (sr * .0026)); knock = (this.f(8, white * this.kn) * 1.1 + this.f(9, white * this.kn) * .7) * v.knock; } // the fuel lights with a crack
      const ins = this.inside, y = exhaust * (1.05 - .5 * ins) + intake * (.75 + .5 * ins) + rasp * (1 - .4 * ins) + valves * (1 - .3 * ins) + knock * (1 - .55 * ins);
      out[i] = Math.tanh(y * (.42 + (1 - load) * (.3 + 2.8 * (1 - hi) ** 6)) * v.vol) * this.open;
    }
  }
}

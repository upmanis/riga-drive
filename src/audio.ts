import type { Car } from './car'; import { EngineCore, KINDS } from './engine'; import { impact, scrape } from './impact'; import { RAIN, rainLevels, type RainLayer } from './rainsound'; import type { Profile } from './vehicles'; import { wail } from './siren'; import { beep } from './beep'; import type { View } from './renderer';
import { LONG, falling, fountainHeard } from './fountainsound';
/** revs heard at rest and at most; the straight six keeps its own, a little inside those of the car */
const revs = (p: Profile) => p.engine === 'six' ? [720, 6500] : p.engine === 'electric' ? [0, p.limit] : [p.idle, p.limit];
const SPEEDS = [1.2, 4, 11], approach = (a: number, b: number, up: number, down: number) => a + Math.max(-down, Math.min(up, b - a));
/** Lets the page draw between two pieces of work. Not a timer: in a background tab browsers run chained timers only once a second, which would hold up the start. */
const breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
/** Short bursts of noise, each [seconds from the start, seconds it lasts, Hz, how narrow, loudness, seconds to swell], put together and brought to full level. */
function bursts(sr: number, sec: number, list: number[][]) {
  const n = Math.round(sr * sec), o = new Float32Array(n); for (const [at, dur, f, q, g, soft] of list) { const w = 2 * Math.PI * f / sr, al = Math.sin(w) / 2 / q, a0 = 1 + al, k = Math.exp(-1 / (dur * sr)), up = 1 / (soft * sr), v = g * Math.sqrt(sr / f) * .3; let x1 = 0, x2 = 0, y1 = 0, y2 = 0, e = 1; for (let i = Math.floor(at * sr), j = 0; i < n; i++, j++) { const x = (Math.random() * 2 - 1) * e * Math.min(1, j * up), y = (al * (x - x2) + 2 * Math.cos(w) * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; e *= k; o[i] += y * v; } }
  let top = 1e-6; for (const x of o) top = Math.max(top, Math.abs(x)); return o.map((x, i) => x / top * Math.min(1, (n - i) / (sr * .03)));
}
/** A car door falling shut: the latch, the weight of the door and the air it pushes in, the lock and a little rattle of the trim. */
export function doorShut(sr: number) { const o = bursts(sr, .45, [[0, .003, 2300, .9, .22, .0003], [.012, .035, 95, .8, 1.5, .002], [.012, .02, 210, .8, 1, .001], [.013, .012, 480, .7, .55, .0008], [.02, .004, 1700, 1, .3, .0003], [.034, .003, 2900, 1, .14, .0003], [.05, .03, 340, .8, .14, .004]]); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / sr - .012; if (t < 0) continue; ph += 2 * Math.PI * (52 + 45 * Math.exp(-t / .025)) / sr; o[i] = Math.tanh((o[i] + Math.sin(ph) * Math.exp(-t / .045) * Math.min(1, t / .003) * .8) * 1.1) * Math.min(1, (o.length - i) / (sr * .05)); } return o; }
/** A step in a soft shoe: heel, then sole; on grass duller, with blades brushing past. */
export function footstep(sr: number, grass: boolean) { const r = Math.random, roll = .045 + .03 * r(); return bursts(sr, .26, grass ? [[0, .02, 110, .7, .8, .006], [roll, .03, 160, .7, .5, .01], [0, .045, 2600 + 900 * r(), .6, .3, .02], [roll, .03, 4200, .7, .16, .012]] : [[0, .01, 150, .7, 1, .0015], [0, .006, 520 + 160 * r(), .8, .5, .001], [.001, .004, 1900, .7, .16, .0006], [roll, .012, 260, .7, .35, .003], [roll, .018, 2300 + 900 * r(), .6, .13, .005]]); }
/** A bicycle that is shaken: thin metal, and the chain against its guard. */
export function rattle(sr: number) {
  const list = [[0, .012, 420, .8, 1, .0006], [0, .02, 2700, 6, .5, .0004], [.05, .018, 3400, 7, .35, .0005], [.085, .01, 640, .8, .5, .0006]];
  return bursts(sr, .32, [...list, [.12, .014, 2300, 6, .3, .0005], [.17, .016, 3900, 8, .16, .0005]]);
}
/** one tooth of a freewheel */
export function click(sr: number) {
  return bursts(sr, .03, [[0, .0014, 3600, 2, 1, .0002], [.001, .002, 1700, 1.5, .4, .0002]]);
}
/** Engine, tyres, wind, rain and collisions. Everything is calculated; there are no recordings. Starts on the first key press or touch, as browsers require. */
export class Sound {
  private c?: AudioContext; private out!: GainNode; private eng?: AudioWorkletNode; private eg!: GainNode; private sk!: GainNode; private wd!: GainNode; private sc!: GainNode; private scr!: AudioBufferSourceNode; private echo!: GainNode; private rain!: Record<RainLayer, GainNode>; private veil!: BiquadFilterNode; private bank = new Map<string, AudioBuffer>(); private last = -1; private lastV = 0; private cut = 0; private quiet = false; private on = true; private seat?: Profile; muted = false; rpm = 720; load = 0;
  /** Works out the collision sounds while the city is loading, so that a crash never makes the picture stutter. */
  async prepare() { const sr = 48000, make = (d: Float32Array) => { const b = new AudioBuffer({ length: d.length, sampleRate: sr }); b.getChannelData(0).set(d); return b; }; this.bank.set('scrape', make(scrape(sr))); this.bank.set('door', make(doorShut(sr))); this.bank.set('rattle', make(rattle(sr))); this.bank.set('click', make(click(sr))); await breathe(); this.bank.set('siren', make(wail(sr))); this.bank.set('beep', make(beep(sr))); await this.pour(sr); await breathe(); for (const k of [0, 1, 2, 3]) for (const g of [0, 1]) this.bank.set(`step${g}${k}`, make(footstep(sr, !!g))); for (const k of Object.keys(RAIN) as RainLayer[]) { await breathe(); const l = RAIN[k](sr); await breathe(); const r = RAIN[k](sr), b = new AudioBuffer({ length: l.length, numberOfChannels: 2, sampleRate: sr }); b.getChannelData(0).set(l); b.getChannelData(1).set(r); this.bank.set(k, b); } for (const k of [0, 1, 2, 3, 4]) for (const s of [0, 1, 2]) for (const n of [0, 1]) { await breathe(); this.bank.set([k, s, n].join(), make(impact(sr, SPEEDS[s], k))); } }
  /** Call on every key press and touch: a touch screen allows sound only once the finger lifts, and a tablet may stop it again later (a call, the lock screen). */
  start() {
    if (this.quiet) return; if (this.c) { if (this.c.state !== 'running') this.wake(); return; }
    const session = (navigator as { audioSession?: { type: string } }).audioSession; if (session) session.type = 'playback'; // otherwise an iPad or iPhone in silent mode plays nothing
    const c = this.c = new AudioContext(), gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, limit = c.createDynamicsCompressor(); limit.threshold.value = -9; limit.ratio.value = 8; limit.attack.value = .002; limit.release.value = .16; limit.connect(c.destination);
    this.out = gain(this.muted ? 0 : .75, limit); this.eg = gain(.42, this.out);
    const src = `const EngineCore=${EngineCore.toString()};registerProcessor('engine',class extends AudioWorkletProcessor{constructor(o){super();this.e=new EngineCore(sampleRate);Object.assign(this.e,o.processorOptions);this.port.onmessage=m=>Object.assign(this.e,m.data)}process(_,o){this.e.process(o[0][0]);return true}})`, url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    c.audioWorklet.addModule(url).then(() => { this.eng = new AudioWorkletNode(c, 'engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { on: +this.on, ...(this.seat && this.seat.engine !== 'six' && { kind: KINDS[this.seat.engine] }) } }); this.eng.connect(this.eg); }, e => console.warn('No engine sound:', e)).finally(() => URL.revokeObjectURL(url));
    const buf = (d: Float32Array) => { const b = c.createBuffer(1, d.length, c.sampleRate); b.getChannelData(0).set(d); return b; }, loop = (b: AudioBuffer, to: AudioNode) => { const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.connect(to); n.start(); return n; };
    const white = buf(Float32Array.from({ length: c.sampleRate * 2 }, () => Math.random() * 2 - 1)), noise = (f: number, q: number) => { const bp = c.createBiquadFilter(), g = gain(0, this.out); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; bp.connect(g); loop(white, bp); return g; }; this.sk = noise(1500, 3); this.wd = noise(420, .4);
    this.sc = gain(0, this.out); this.scr = loop(this.bank.get('scrape')!, this.sc);
    { const v = this.veil = c.createBiquadFilter(); v.frequency.value = 18000; v.connect(this.out); const layer = (k: RainLayer, to: AudioNode) => { const g = gain(0, to); loop(this.bank.get(k)!, g); return g; }; this.rain = { wash: layer('wash', v), road: layer('road', v), roof: layer('roof', this.out) }; } // from inside the car, the rain on the street sounds dull
    { const d = c.createDelay(.5), lp = c.createBiquadFilter(), fb = gain(.32, d); d.delayTime.value = .115; lp.frequency.value = 1500; this.echo = gain(1, d); d.connect(lp); lp.connect(fb); lp.connect(gain(.3, this.out)); } // the street answers loud crashes
  }
  /** Silence while the game is paused or in the background. */
  hush(on: boolean) { this.quiet = on; if (on) this.c?.suspend().catch(() => {}); else this.wake(); }
  private wake() { this.c?.resume().catch(() => {}); } // refused outside a touch or key press; the next one tries again
  toggle() { this.muted = !this.muted; if (this.c) this.out.gain.setTargetAtTime(this.muted ? 0 : .75, this.c.currentTime, .05); }
  /** the fountain in front of the Congress Centre, while it is near enough to be heard */
  private jets?: { play: AudioBufferSourceNode; cut: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode };
  private async pour(sr: number) {
    const b = new AudioBuffer({ length: Math.round(sr * LONG), numberOfChannels: 2, sampleRate: sr });
    for (const side of [0, 1]) {
      await breathe();
      b.getChannelData(side).set(falling(sr));
    }
    this.bank.set('fountain', b);
  }
  /** Falling water, as heard at the camera. */
  fountain(v: View | null, inside: boolean) {
    const c = this.c,
      b = this.bank.get('fountain');
    if (!c || !b || c.state !== 'running') return;
    const q = v && fountainHeard(v.eye, v.at, inside),
      t = c.currentTime;
    if (!q) {
      const j = this.jets;
      if (!j) return;
      this.jets = undefined;
      j.gain.gain.setTargetAtTime(0, t, 0.08);
      j.play.stop(t + 0.6);
      j.play.onended = () => j.pan.disconnect();
      return;
    }
    if (!this.jets) {
      const j = (this.jets = { play: c.createBufferSource(), cut: c.createBiquadFilter(), gain: c.createGain(), pan: c.createStereoPanner() });
      j.play.buffer = b;
      j.play.loop = true;
      j.gain.gain.value = 0;
      j.play.connect(j.cut).connect(j.gain).connect(j.pan).connect(this.out);
      j.play.start();
    }
    this.jets.gain.gain.setTargetAtTime(q.gain, t, 0.1);
    this.jets.pan.pan.setTargetAtTime(q.pan, t, 0.1);
    this.jets.cut.frequency.setTargetAtTime(q.cut, t, 0.1);
  }
  /** the sounds that go on until they are switched off */
  private going = new Map<string, { play: AudioBufferSourceNode; cut: BiquadFilterNode; gain: GainNode }>();
  /** The siren of the police car the player drives. */
  siren(on: boolean, inside: boolean) {
    this.go('siren', on, inside ? 0.1 : 0.16, inside ? 1100 : 5000, 0.08);
  }
  /** The sirens of the police cars after the player: metres to each, NaN: silent. */
  hunted(far: number[], inside: boolean) {
    for (let k = 0; k < 3; k++) {
      const d = far[k] ?? NaN,
        near = 1 / (1 + (d / 28) ** 1.6);
      this.go(`hunt${k}`, d < 400, near * (inside ? 0.09 : 0.14), (inside ? 900 : 700) + near * (inside ? 700 : 4300), 0.12, 'siren');
    }
  }
  /** The horn of the car the player drives. */
  beep(on: boolean, inside: boolean) {
    this.go('beep', on, inside ? 0.13 : 0.2, inside ? 1800 : 7000, 0.012);
  }
  /** `cut`: the highest pitch let through; `soft`: seconds to swell and to fade */
  private go(name: string, on: boolean, gain: number, cut: number, soft: number, sound = name) {
    const c = this.c;
    if (!c || c.state !== 'running') return;
    let h = this.going.get(name);
    if (!on) {
      if (!h) return;
      const { play, gain: g } = h;
      this.going.delete(name);
      g.gain.setTargetAtTime(0, c.currentTime, soft);
      play.stop(c.currentTime + soft * 8);
      play.onended = () => g.disconnect();
      return;
    }
    if (!h) {
      h = { play: c.createBufferSource(), cut: c.createBiquadFilter(), gain: c.createGain() };
      this.going.set(name, h);
      h.play.buffer = this.bank.get(sound)!;
      h.play.loop = true;
      h.gain.gain.value = 0;
      h.cut.frequency.value = cut;
      h.play.connect(h.cut).connect(h.gain).connect(this.out);
      h.play.start();
    }
    h.gain.gain.setTargetAtTime(gain, c.currentTime, soft);
    h.cut.frequency.setTargetAtTime(cut, c.currentTime, 0.1);
  }
  /** one of the short sounds, never twice quite the same */
  private once(name: string, gain: number, spread: number) { const c = this.c, b = this.bank.get(name); if (!c || !b || c.state !== 'running') return; const n = c.createBufferSource(), g = c.createGain(); n.buffer = b; n.playbackRate.value = 1 + (Math.random() - .5) * spread; g.gain.value = gain; n.connect(g).connect(this.out); n.start(); }
  /** a car door closes */ door(gain = 1) { this.once('door', .5 * gain, .08); }
  /** a bicycle is taken hold of, lifted or let go: chain, spokes and mudguards shake */ bike(gain = 1) { this.once('rattle', .3 * gain, .16); }
  /** turned by the rear wheel since the last click */ private pawl = 0;
  /** No engine: wind, tyres, and the hub that clicks while nobody pedals. */
  private cycle(car: Car, dt: number, c: AudioContext) {
    const v = Math.abs(car.speed);
    this.eng?.port.postMessage({ on: 0 });
    this.sk.gain.setTargetAtTime(Math.min(.09, Math.max(0, car.slip - .13) * .4), c.currentTime, .05);
    this.wd.gain.setTargetAtTime(Math.min(.12, v * .009), c.currentTime, .1);
    this.sc.gain.setTargetAtTime(car.scrape > .4 ? Math.min(.2, .05 + car.scrape * .02) : 0, c.currentTime, .03);
    const free = car.rider.cadence < v / car.profile.wr / 3.4 && v > .5 && !car.braking;
    this.pawl = free ? this.pawl + v / car.profile.wr * dt * 18 / (2 * Math.PI) : 0;
    if (this.pawl < 1) return;
    this.pawl %= 1;
    this.once('click', .05, .1);
  }
  /** one step on foot; gain 1 is a firm one */ step(gain: number, grass: boolean) { this.once(`step${+grass}${Math.random() * 4 | 0}`, (grass ? .14 : .17) * gain, .2); }
  /** `driving`: false on foot, when only the rain, as heard outside, and blows near by remain */
  update(car: Car, thr: number, hand: boolean, dt: number, inside: boolean, rain: number, driving = true) {
    const P = car.profile, [IDLE, LIMIT] = revs(P); if (this.seat !== P || driving && !this.on) { this.seat = P; this.rpm = IDLE; this.load = this.cut = 0; } // another engine, or the same one started again
    const was = this.on; this.on = driving; const c = this.c, hits = car.hits.splice(0); if (!c) return; if (driving && car.cycle) this.cycle(car, dt, c); else if (driving) this.drive(c, car, thr, hand, dt, inside, IDLE, LIMIT); else { if (was) this.eng?.port.postMessage({ on: 0 }); for (const g of [this.sk, this.wd, this.sc]) g.gain.setTargetAtTime(0, c.currentTime, .06); }
    const t = c.currentTime; { const near = inside && driving && !car.cycle, l = rainLevels(rain, near); for (const k of Object.keys(l) as RainLayer[]) this.rain[k].gain.setTargetAtTime(l[k], t, .25); this.veil.frequency.setTargetAtTime(near ? 1500 : 18000, t, .1); }
    const h = hits.sort((a, b) => b.v - a.v)[0]; if (!h || t - this.last < (h.v > this.lastV * 1.6 ? .05 : .22)) return; this.last = t; this.lastV = h.v;
    const s = h.v < 2.4 ? 0 : h.v < 7 ? 1 : 2, b = this.bank.get([h.kind, s, Math.random() < .5 ? 0 : 1].join()) ?? this.bank.get('0,0,0'); if (!b) return; const n = c.createBufferSource(), g = c.createGain(), pan = c.createStereoPanner(); n.buffer = b; n.playbackRate.value = .93 + Math.random() * .14; g.gain.value = [.16 + h.v * .13, .34 + h.v * .055, .72 + Math.min(.4, (h.v - 7) * .03)][s] * 1.1; pan.pan.value = h.side * .55; n.connect(g).connect(pan).connect(this.out); if (s) { const e = c.createGain(); e.gain.value = s * .5; g.connect(e).connect(this.echo); } n.start();
  }
  private drive(c: AudioContext, car: Car, thr: number, hand: boolean, dt: number, inside: boolean, IDLE: number, LIMIT: number) {
    const P = car.profile, electric = P.engine === 'electric', t = c.currentTime, still = Math.abs(car.speed) < 1.5, shift = car.shiftT > 0;
    // revs: tied to the wheels while driving, free when the handbrake holds the car; the needle cannot jump
    const free = !electric && still && (hand || !thr), want = electric ? Math.abs(car.speed) / P.wr * P.gears[car.gear - 1] * P.final * 9.549 /* no clutch: always as fast as the wheels */ : free ? IDLE + thr * (LIMIT + 250 - IDLE) : Math.max(IDLE, car.rpm <= P.idle + 5 ? IDLE : car.rpm); this.rpm = approach(this.rpm, want, (free ? 7500 * (.25 + thr) : 15000) * dt, (free ? 3800 : 9500) * dt);
    if (this.rpm > LIMIT && !electric) this.cut = .055; this.cut -= dt; const pedal = car.reversing ? .45 : thr; this.load = shift || this.cut > 0 ? 0 : Math.max(pedal * (free ? .6 : 1), still && !thr ? .1 : 0);
    if (this.cut > 0 && this.rpm > LIMIT - 200) this.rpm -= 4200 * dt; this.eng?.port.postMessage({ rpm: this.rpm, load: this.load, inside: +inside, kind: KINDS[P.engine], on: 1 });
    this.sk.gain.setTargetAtTime(Math.min(.2, Math.max(0, car.slip - .13) * .85), t, .05); this.wd.gain.setTargetAtTime(Math.min(.26, Math.abs(car.speed) * .0075), t, .1);
    this.sc.gain.setTargetAtTime(car.scrape > .4 ? Math.min(.5, .1 + car.scrape * .035) * (car.scrapeKind === 3 ? .25 : car.scrapeKind === 2 ? .5 : 1) : 0, t, car.scrape > .4 ? .015 : .05); this.scr.playbackRate.setTargetAtTime(.6 + Math.min(1, car.scrape / 16) * .7, t, .04);
  }
}

import type { Car } from './car'; import { EngineCore } from './engine'; import { impact, scrape } from './impact'; import { RAIN, rainLevels, type RainLayer } from './rainsound';
const IDLE = 720, LIMIT = 6500, SPEEDS = [1.2, 4, 11], approach = (a: number, b: number, up: number, down: number) => a + Math.max(-down, Math.min(up, b - a));
/** Lets the page draw between two pieces of work. Not a timer: in a background tab browsers run chained timers only once a second, which would hold up the start. */
const breathe = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
/** Engine, tyres, wind, rain and collisions. Everything is calculated; there are no recordings. Starts on the first key press or touch, as browsers require. */
export class Sound {
  private c?: AudioContext; private out!: GainNode; private eng?: AudioWorkletNode; private eg!: GainNode; private sk!: GainNode; private wd!: GainNode; private sc!: GainNode; private scr!: AudioBufferSourceNode; private echo!: GainNode; private rain!: Record<RainLayer, GainNode>; private veil!: BiquadFilterNode; private bank = new Map<string, AudioBuffer>(); private last = -1; private lastV = 0; private cut = 0; private quiet = false; muted = false; rpm = IDLE; load = 0;
  /** Works out the collision sounds while the city is loading, so that a crash never makes the picture stutter. */
  async prepare() { const sr = 48000, make = (d: Float32Array) => { const b = new AudioBuffer({ length: d.length, sampleRate: sr }); b.getChannelData(0).set(d); return b; }; this.bank.set('scrape', make(scrape(sr))); for (const k of Object.keys(RAIN) as RainLayer[]) { await breathe(); const l = RAIN[k](sr); await breathe(); const r = RAIN[k](sr), b = new AudioBuffer({ length: l.length, numberOfChannels: 2, sampleRate: sr }); b.getChannelData(0).set(l); b.getChannelData(1).set(r); this.bank.set(k, b); } for (const k of [0, 1, 2, 3, 4]) for (const s of [0, 1, 2]) for (const n of [0, 1]) { await breathe(); this.bank.set([k, s, n].join(), make(impact(sr, SPEEDS[s], k))); } }
  /** Call on every key press and touch: a touch screen allows sound only once the finger lifts, and a tablet may stop it again later (a call, the lock screen). */
  start() {
    if (this.quiet) return; if (this.c) { if (this.c.state !== 'running') this.wake(); return; }
    const session = (navigator as { audioSession?: { type: string } }).audioSession; if (session) session.type = 'playback'; // otherwise an iPad or iPhone in silent mode plays nothing
    const c = this.c = new AudioContext(), gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, limit = c.createDynamicsCompressor(); limit.threshold.value = -9; limit.ratio.value = 8; limit.attack.value = .002; limit.release.value = .16; limit.connect(c.destination);
    this.out = gain(this.muted ? 0 : .75, limit); this.eg = gain(.42, this.out);
    const src = `const EngineCore=${EngineCore.toString()};registerProcessor('engine',class extends AudioWorkletProcessor{constructor(){super();this.e=new EngineCore(sampleRate);this.port.onmessage=m=>Object.assign(this.e,m.data)}process(_,o){this.e.process(o[0][0]);return true}})`, url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    c.audioWorklet.addModule(url).then(() => { this.eng = new AudioWorkletNode(c, 'engine', { numberOfInputs: 0, outputChannelCount: [1] }); this.eng.connect(this.eg); }, e => console.warn('No engine sound:', e)).finally(() => URL.revokeObjectURL(url));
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
  update(car: Car, thr: number, hand: boolean, dt: number, inside: boolean, rain: number) {
    const c = this.c, hits = car.hits.splice(0); if (!c) return; const t = c.currentTime, still = Math.abs(car.speed) < 1.5, shift = car.shiftT > 0;
    // revs: tied to the wheels while driving, free when the handbrake holds the car; the needle cannot jump
    const free = still && (hand || !thr), want = free ? IDLE + thr * (LIMIT + 250 - IDLE) : Math.max(IDLE, car.rpm <= 905 ? IDLE : car.rpm); this.rpm = approach(this.rpm, want, (free ? 7500 * (.25 + thr) : 15000) * dt, (free ? 3800 : 9500) * dt);
    if (this.rpm > LIMIT) this.cut = .055; this.cut -= dt; const pedal = car.reversing ? .45 : thr; this.load = shift || this.cut > 0 ? 0 : Math.max(pedal * (free ? .6 : 1), still && !thr ? .1 : 0);
    if (this.cut > 0 && this.rpm > LIMIT - 200) this.rpm -= 4200 * dt; this.eng?.port.postMessage({ rpm: this.rpm, load: this.load, inside: +inside });
    this.sk.gain.setTargetAtTime(Math.min(.2, Math.max(0, car.slip - .13) * .85), t, .05); this.wd.gain.setTargetAtTime(Math.min(.26, Math.abs(car.speed) * .0075), t, .1);
    { const l = rainLevels(rain, inside); for (const k of Object.keys(l) as RainLayer[]) this.rain[k].gain.setTargetAtTime(l[k], t, .25); this.veil.frequency.setTargetAtTime(inside ? 1500 : 18000, t, .1); }
    this.sc.gain.setTargetAtTime(car.scrape > .4 ? Math.min(.5, .1 + car.scrape * .035) * (car.scrapeKind === 3 ? .25 : car.scrapeKind === 2 ? .5 : 1) : 0, t, car.scrape > .4 ? .015 : .05); this.scr.playbackRate.setTargetAtTime(.6 + Math.min(1, car.scrape / 16) * .7, t, .04);
    const h = hits.sort((a, b) => b.v - a.v)[0]; if (!h || t - this.last < (h.v > this.lastV * 1.6 ? .05 : .22)) return; this.last = t; this.lastV = h.v;
    const s = h.v < 2.4 ? 0 : h.v < 7 ? 1 : 2, b = this.bank.get([h.kind, s, Math.random() < .5 ? 0 : 1].join()) ?? this.bank.get('0,0,0'); if (!b) return; const n = c.createBufferSource(), g = c.createGain(), pan = c.createStereoPanner(); n.buffer = b; n.playbackRate.value = .93 + Math.random() * .14; g.gain.value = [.16 + h.v * .13, .34 + h.v * .055, .72 + Math.min(.4, (h.v - 7) * .03)][s] * 1.1; pan.pan.value = h.side * .55; n.connect(g).connect(pan).connect(this.out); if (s) { const e = c.createGain(); e.gain.value = s * .5; g.connect(e).connect(this.echo); } n.start();
  }
}

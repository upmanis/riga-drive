// When the police come after the player, how many, and how it ends. Which way they drive is in chase.ts, how in pilot.ts, on foot in squad.ts.
import type { Car } from '../car';
import type { Place3 } from '../focus';
import type { Player } from '../player';
import type { Traffic, Vehicle } from '../traffic';
import type { Box } from '../walker';
import type { World } from '../world';
import type { Crowd } from '../crowd';
import { Backup } from './backup';
import { Chase, distances, soon } from './chase';
import { Squad, beside, type Street } from './squad';

/** calm: nobody is after the player; the last two are only told for some seconds */
export type State = 'calm' | 'wanted' | 'hiding' | 'escaped' | 'caught';
/** what the player has done: the level rises at these sums */
const LEVELS = [1, 2, 5];
/** metres at which an officer sees the player with nothing in between, and at which a police car sees a car being stolen */
const EYES = 75,
  WITNESS = 60;
/** seconds the police still know where the player is: after they saw them, and after somebody has called them */
const FRESH = 3,
  CALLED = 15;
/** seconds after that until they give up */
const GONE = 16;
/** seconds of being held until the player is caught: in a car that stands, and on foot */
const HELD = 3,
  GRABBED = 0.7;
/** metres between the cars, and between an officer and the car or the player */
const BOXED = 3,
  DOOR = 1.4,
  ARM = 1.15;
/** seconds in sight of the police that count as much as another crime */
const LONG = 60;
/** seconds the page tells how it ended */
const TOLD = 4;
export const CAUGHT = 3.6;
/** m/s: slower than this the player's car stands; faster than this somebody drives into a police car on purpose */
const STANDS = 1.2,
  RAMS = 4;

interface Unit {
  car: Vehicle;
  chase: Chase;
  squad: Squad;
}
export class Wanted {
  state: State = 'calm';
  /** 1 to 3, as many as there are police cars after the player; 0: none */
  level = 0;
  /** 0 to 1: how far the player has got away, and how nearly they are caught */
  away = 0;
  held = 0;
  units: Unit[] = [];
  /** the player is to be set free: see main.ts */
  free: () => void = () => {};
  private sum = 0;
  private known = 0;
  private told = 0;
  private hits: number;
  private pause = 0;
  private look = 0;
  private more = 0;
  private seen = false;
  private backup: Backup;
  private street: Street;

  /** false: nobody ever comes, see the menu */
  private on = true;

  constructor(private X: { W: World; car: Car; player: Player; crowd: Crowd; traffic: Traffic }) {
    const { W, crowd, traffic, player } = X;
    this.hits = crowd.hits;
    this.backup = new Backup(W, traffic);
    this.street = { W, crowd, traffic, crew: player.crew, walker: player.walker, own: () => this.box, sound: w => player.sound(w) };
    traffic.rammed = (c, v) => {
      if (v > (this.active ? RAMS : RAMS / 2)) this.crime(1, c);
    };
    player.stole = c => {
      if (c.spec.id === 'superb') return this.crime(2);
      if (this.active || this.witness()) this.crime(this.active ? 0 : 1);
    };
  }
  /** somebody is after the player */
  get active() {
    return this.state === 'wanted' || this.state === 'hiding';
  }
  /** The switch in the menu. */
  turn(on: boolean) {
    this.on = on;
    if (!on && this.active) this.end();
  }
  /** the police have the player: no key does anything */
  get over() {
    return this.state === 'caught';
  }
  /** metres to each police car whose siren sounds */
  get sirens() {
    return this.units.map(u => (this.active && u.chase.on && u.chase.stood < 2.5 && !u.squad.out ? u.chase.far : NaN));
  }
  /** The police hear of something the player has done; worth 0: only where they are. */
  crime(worth: number, _with?: Vehicle) {
    if (!this.on || this.over || !this.X.traffic.cars.length || this.pause > 0) return;
    if (worth) this.pause = 1.5;
    this.sum += worth;
    this.known = Math.max(this.known, CALLED);
    this.away = 0;
    this.state = 'wanted';
    this.level = Math.max(this.level, 1, LEVELS.filter(n => this.sum >= n).length);
  }
  /** Nobody is after the player any more; the police cars become ordinary traffic. */
  end(state: State = 'calm') {
    this.state = state;
    this.told = state === 'caught' ? CAUGHT : TOLD;
    this.level = this.sum = this.known = this.away = this.held = 0;
    for (const u of this.units) {
      u.chase.knows = false;
      if (state !== 'caught') u.squad.back();
    }
  }
  /** the player's car, if they sit in it */
  private get box(): (Box & { y: number }) | null {
    const { car, player } = this.X;
    return player.driving && car.on ? { x: car.x, y: car.y, z: car.z, yaw: car.yaw, ...car.body } : null;
  }
  /** 120 times a second, before the traffic. */
  step(dt: number) {
    const { traffic, crowd, car } = this.X,
      me = traffic.focus,
      hit = crowd.hits - this.hits;
    this.hits = crowd.hits;
    this.pause -= dt;
    if (hit > 0 && !car.cycle) this.crime(1);
    if (!this.active && !this.over && this.state !== 'calm' && (this.told -= dt) <= 0) this.state = 'calm';
    if ((this.look -= dt) <= 0) {
      this.look += 0.2;
      this.watch(0.2);
    }
    for (const u of this.units) this.unit(u, dt, me);
    if (this.active) this.hold(dt, me);
    else if (this.over && (this.told -= dt) <= 0) {
      this.leave();
      this.state = 'calm';
      this.free();
    }
  }
  /** At once, without a trace: the player is somewhere else. */
  leave() {
    for (const u of this.units) {
      u.squad.recall();
      u.chase.stop();
      this.backup.clear(u.car);
    }
    this.units = [];
    this.end();
  }
  /** Can anybody in this police car, or on foot beside it, see the player? */
  private sees(u: Unit, p: Place3) {
    return this.eyes(u).some(o => this.clear(o, p, EYES));
  }
  /** where the officers of this police car are: an empty car sees nobody */
  private eyes(u: Unit) {
    return u.car.driverless ? u.squad.afoot : [u.car, ...u.squad.afoot];
  }
  private clear(o: { x: number; y: number; z: number }, p: Place3, far: number) {
    const dx = p.x - o.x,
      dz = p.z - o.z,
      d = Math.hypot(dx, dz);
    if (d > far || Math.abs(p.y - o.y) > 6) return false;
    return d < 2 || this.X.W.ray(o.x, o.z, dx / d, dz / d, d, o.y) > d - 1.5;
  }
  /** a police car nearby in which somebody sits */
  private witness() {
    const { traffic } = this.X;
    return traffic.out.some(c => c.spec.id === 'superb' && !c.driverless && this.clear(c, traffic.focus, WITNESS));
  }
  /** Five times a second: who sees the player, and who else has to come. */
  private watch(dt: number) {
    const { traffic } = this.X,
      p = traffic.focus;
    if (!this.active) {
      if (!this.units.length) this.backup.dismiss();
      return;
    }
    this.seen = this.units.some(u => this.sees(u, p));
    if (this.seen) {
      this.known = Math.max(this.known, FRESH);
      this.sum += dt / LONG;
      this.level = Math.max(this.level, LEVELS.filter(n => this.sum >= n).length);
    } else this.known -= dt;
    this.state = this.known > 0 ? 'wanted' : 'hiding';
    this.away = this.known > 0 ? 0 : this.away + dt / GONE;
    if (this.away >= 1) return this.end('escaped');
    for (const [k, u] of this.units.entries()) {
      u.chase.knows = this.known > 0;
      u.chase.lead = k === 1 ? 5 : 0; // the second one tries to get in front
    }
    if ((this.more -= dt) <= 0 && this.units.length < this.level && this.known > 0) this.send();
  }
  /** One more police car: one that is about, or another one from outside. */
  private send() {
    const { W, traffic, car } = this.X,
      p = traffic.focus,
      far = (c: Vehicle) => Math.hypot(c.x - p.x, c.z - p.z),
      busy = this.units.map(u => u.car);
    const idle = traffic.cars.filter(c => c.spec.id === 'superb' && !c.driverless && !c.held && !c.pilot && !busy.includes(c)),
      about = idle.filter(c => !c.off).sort((a, b) => far(a) - far(b))[0];
    const c = about ?? idle[0] ?? this.backup.call();
    this.more = 0.5;
    if (!c) return;
    // from nearby, but never where the player sees it come
    if (c.off || (far(c) > 90 && this.backup.unseen(c))) {
      if (!traffic.place(c, false, distances(W, soon(p, 1))) && c.off) return;
    }
    const chase = new Chase(W, traffic, car);
    if (!chase.start(c)) return;
    this.units.push({ car: c, chase, squad: new Squad(this.street, c) });
    this.more = 5;
  }
  private unit(u: Unit, dt: number, me: Place3) {
    const { chase, squad, car: c } = u,
      { player, car } = this.X;
    const drop = () => {
      this.units = this.units.filter(o => o !== u);
      this.more = 8;
    };
    if (!chase.on) {
      squad.disband(); // the player has taken it
      return drop();
    }
    if (squad.out) {
      const slow = !player.driving || Math.abs(car.speed) < 5,
        far = Math.hypot(me.x - c.x, me.z - c.z);
      if (!this.over && (!this.active || this.known <= 0 || !slow || far > 60)) squad.back();
      squad.step(dt, me, chase.trail);
      chase.halt = true;
      if (squad.out) return;
      if (c.driverless) {
        // both have been knocked down: it stays where it is
        chase.stop();
        this.X.traffic.empty(c);
        return drop();
      }
    }
    // the traffic cannot fly, and nobody gets out on a roof: first it comes down
    if (chase.car.above.aloft) return;
    if (!this.active && !this.over) {
      chase.stop();
      return drop();
    }
    const foot = !player.driving,
      // or as near as the streets lead
      near = chase.far < (chase.stood > 1 ? 45 : foot ? 15 : 20) && this.known > 0;
    chase.halt = this.over || (near && foot);
    if (near && Math.abs(c.v) < 0.8 && (foot || Math.abs(car.speed) < STANDS) && this.clear(c, me, 45)) squad.leave();
  }
  /** Does somebody hold the player? */
  private hold(dt: number, me: Place3) {
    const box = this.box,
      slow = !box || Math.hypot(this.X.car.vx, this.X.car.vz) < STANDS;
    let held = false;
    for (const { car: c, chase, squad } of this.units) {
      // not through a wall
      if (!chase.on || Math.abs(c.y - me.y) > 3 || ![c, ...squad.afoot].some(o => this.clear(o, me, 12))) continue;
      if (box) held ||= slow && (gap(box, c) < BOXED || squad.near(me, box) < DOOR);
      else held ||= squad.near(me, null) < ARM;
    }
    this.held = Math.max(0, this.held + (held ? dt / (box ? HELD : GRABBED) : -dt / 1.5));
    if (this.held >= 1) this.end('caught');
  }
}
/** about how far two cars are apart: from the corners and the middle of each side of one to the other */
function gap(a: Box, b: Box) {
  const to = (p: Box, q: Box) => {
    const s = Math.sin(p.yaw),
      k = Math.cos(p.yaw);
    let d = Infinity;
    for (const i of [-1, 0, 1])
      for (const j of [-1, 0, 1]) {
        const l = p.hw * i,
          f = p.hl * j + p.zc;
        d = Math.min(d, beside(q, p.x + l * k + f * s, p.z - l * s + f * k));
      }
    return d;
  };
  return Math.min(to(a, b), to(b, a));
}

// A courier whom the player runs into comes off his bicycle: he is thrown the way he was struck, falls, rolls and slides
// like somebody who jumped out of a car (rolling.ts), and gets up again and runs unless the blow killed him.
// The bicycle falls by itself, and can be taken.
import type { Crowd, Person } from '../crowd';
import { clamp } from '../math';
import { CUTS } from '../people';
import { DOWN, Rolling } from '../rolling';
import type { Traffic, Vehicle } from '../traffic';
import { unseat } from './afoot';
import type { Bikes } from './bikes';

/** the fastest he is thrown, m/s */ const MOST = 16;
/** upwards, m/s: at least, and more for each m/s he flies at, up to the last number */ const HOP = [0.4, 0.13, 1.9];
/** how fast he is swung round, and twists, rad/s */ const ROUND = 2;
const TWIST = 3;
/** the bicycle is slower than he is, so that they come apart */ const BEHIND = 0.72;

export class Knocked {
  /** struck in this step */ private struck = new Set<Vehicle>();
  private down = new Map<Person, { courier: Vehicle; rolling: Rolling }>();

  constructor(private X: { crowd: Crowd; traffic: Traffic; bikes: Bikes }) {
    X.traffic.felled = c => this.struck.add(c);
  }
  /** 120 times a second, after the traffic and before the crowd. */
  step(dt: number) {
    for (const c of this.struck) this.fell(c);
    this.struck.clear();
    for (const [p, { courier, rolling }] of this.down) {
      if (!p.here || p.guise !== courier || p.state !== DOWN) this.down.delete(p);
      else if (!p.asleep) rolling.step(dt);
    }
  }
  private fell(c: Vehicle) {
    const { crowd, bikes } = this.X;
    const b = unseat(this.X, c, 0, 0);
    if (!b) return; // no bicycle to leave behind: he falls over together with his
    const p = crowd.folk.find(o => o.here && o.guise === c)!;
    crowd.view.stains.set(c.wounds, CUTS + c.slot * 16); // from now on nobody else does
    const v = Math.hypot(c.vx, c.vz);
    const f = Math.min(1, MOST / (v || 1));
    const [vx, vz] = [c.vx * f, c.vz * f];
    const [ux, uz] = v > 0.1 ? [c.vx / v, c.vz / v] : [Math.cos(c.yaw), -Math.sin(c.yaw)];
    // over the way he flies, and round, so that he lands across it: only then does the road roll him, see rolling.ts
    const over = clamp(v * 0.2, 1, 2.6);
    const round = Math.sign(c.w) || Math.sign(c.fell) || 1;
    // struck from behind or from the front he would come down flat on his face or back: he twists on to a shoulder
    const twist = round * TWIST * (ux * Math.sin(c.yaw) + uz * Math.cos(c.yaw)) ** 2;
    const hop = Math.min(HOP[2], HOP[0] + v * HOP[1]);
    crowd.fling(p, [vx, hop, vz], [uz * over + ux * twist, round * ROUND, -ux * over + uz * twist], v > 5);
    this.down.set(p, { courier: c, rolling: new Rolling(crowd, p, true) });
    const q = clamp(v * 0.25, 1, 3);
    bikes.fall(b, [vx * BEHIND, hop * 0.4, vz * BEHIND], [uz * q, c.w, -ux * q]);
  }
}

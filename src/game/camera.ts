// Where the picture is taken from: behind the car or the player, further back, or from the bonnet or through their eyes (key C); dragging looks around.
import type { Car } from '../car';
import { clamp, mix, type V3 } from '../math';
import type { Player } from '../player';
import type { View } from '../renderer';
import { LENS } from '../render/types';
import type { World } from '../world';

export class Camera {
  /** 0 near, 1 far, 2 bonnet or eyes */ kind = 0;
  /** which way it looks */ yaw: number;
  /** a fixed view for tests */ override: View | null = null;
  /** how far the mouse has turned it */ orbit = 0;
  private tilt = 0;
  private idle = 9;
  private dist = 6.2;
  private eyeY: number;
  private shake = 0;
  /** 1 while it looks down at somebody lying on the ground */ private low = 0;
  /** the camera glides from where it was, or jumps there at once */ private glide = 1;
  private was: View | null = null;
  private shown: View | null = null;

  constructor(
    private car: Car,
    private player: Player,
    private world: World,
    cv: HTMLCanvasElement,
  ) {
    this.yaw = car.yaw;
    this.eyeY = car.y + 1.95;
    let drag = false;
    cv.addEventListener('pointerdown', e => {
      drag = true;
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointerup', () => (drag = false));
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      this.orbit -= e.movementX * 0.005;
      this.tilt = clamp(this.tilt + e.movementY * 0.003, player.driving ? -0.12 : this.kind === 2 ? -0.8 : -0.3, 0.9);
      this.idle = 0;
    });
  }
  /** the picture is what the player on foot sees with their own eyes */
  get eyes() {
    return this.player.mode === 'foot' && this.kind === 2 && this.glide === 1;
  }
  /** the car was set down somewhere else */
  land() {
    this.yaw = this.car.yaw;
    this.eyeY = this.car.y + this.car.profile.cam.near[1];
  }
  /** as land(), and forgets how the mouse had turned it */
  jump() {
    this.orbit = this.tilt = this.shake = 0;
    this.land();
  }
  /** the player got in or out; cut: no gliding there */
  moved(cut?: boolean) {
    const { car, player } = this,
      on = player.driving;
    this.yaw = on ? car.yaw : this.yaw + this.orbit;
    this.orbit = this.tilt = this.shake = 0;
    this.idle = 9;
    this.was = cut ? null : this.shown;
    this.glide = this.was ? 0 : 1;
    this.eyeY = player.focus.y + (on ? car.profile.cam.near[1] : 1.7);
    this.dist = on ? car.profile.cam.near[0] : 2.9;
  }
  /** the picture shown last */
  get now() {
    return this.override ?? this.shown;
  }
  view(dt: number): View {
    if (this.override) return this.override;
    let v = this.player.driving ? this.behind(dt) : this.afoot(dt);
    if (this.glide < 1 && this.was) {
      this.glide = Math.min(1, this.glide + dt / 0.6);
      // goes with somebody who jumps out of a moving car
      const { vx, vz } = this.player.focus;
      for (const p of [this.was.eye, this.was.at]) {
        p[0] += vx * dt;
        p[2] += vz * dt;
      }
      const t = this.glide * this.glide * (3 - 2 * this.glide),
        a = this.was,
        m = (p: V3, q: V3) => p.map((n, i) => mix(n, q[i], t)) as V3;
      v = { eye: m(a.eye, v.eye), at: m(a.at, v.at), fov: mix(a.fov, v.fov, t), lens: mix(a.lens ?? LENS, v.lens ?? LENS, t) };
    }
    return (this.shown = v);
  }
  /** on foot: behind the player, further back, or through their eyes */
  private afoot(dt: number): View {
    const { player, world, kind } = this,
      w = player.walker;
    this.yaw += this.orbit;
    this.orbit = 0;
    this.idle += dt;
    if (this.idle > 1.2 && w.v > 0.3 && player.mode === 'foot') {
      const d = w.yaw - this.yaw;
      this.yaw += Math.sin(d) * (1 + Math.cos(d)) * 0.5 * dt * 1.5;
    } /* swings behind them, but not when they walk towards the camera */
    const s = Math.sin(this.yaw),
      k = Math.cos(this.yaw);
    if (kind === 2 && player.mode === 'foot') {
      const y = w.y + 1.66,
        x = w.x + s * 0.1,
        z = w.z + k * 0.1,
        a = -0.04 - this.tilt;
      this.eyeY = y;
      return { eye: [x, y, z], at: [x + s * Math.cos(a) * 10, y + Math.sin(a) * 10, z + k * Math.cos(a) * 10], fov: 1.15, lens: 0 /* eyes have none */ };
    }
    this.low = mix(this.low, +(w.down && player.mode === 'busy'), 1 - Math.exp(-dt * 4));
    const far = kind === 1 ? 5.4 : player.mode === 'busy' ? 4.3 : 2.9,
      side = kind === 1 ? 0 : 0.28 /* a little over the right shoulder */,
      px = w.x - k * side,
      pz = w.z + s * side,
      hit = world.ray(px, pz, -s, -k, far + 0.5, w.y) - 0.3;
    this.dist = hit < this.dist ? Math.max(0.7, hit) : mix(this.dist, Math.min(far, hit), 1 - Math.exp(-dt * 5));
    const ex = px - s * this.dist,
      ez = pz - k * this.dist,
      ey = w.y + (kind === 1 ? 2.3 : 1.78) + this.tilt * this.dist * 0.9;
    this.eyeY = mix(this.eyeY, Math.max(ey, world.groundH(ex, ez, w.y) + 0.25), 1 - Math.exp(-dt * 12));
    return { eye: [ex, this.eyeY, ez], at: [px + s * 2.5, w.y + 1.42 - this.low * 0.9, pz + k * 2.5], fov: 1.0 };
  }
  private behind(dt: number): View {
    const { car, world, kind } = this,
      C = car.profile.cam,
      s = car.speed;
    this.idle += dt;
    if (this.idle > 2 && Math.abs(s) > 2) {
      this.orbit *= Math.exp(-dt * 2.5);
      this.tilt *= Math.exp(-dt * 2.5);
    }
    const vyaw = Math.hypot(car.vx, car.vz) > 4 && s > 0 ? Math.atan2(car.vx, car.vz) : car.yaw;
    let dy = car.yaw + Math.atan2(Math.sin(vyaw - car.yaw), Math.cos(vyaw - car.yaw)) * 0.45 - this.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * (1 - Math.exp(-dt * 5.5));
    const f: V3 = [Math.sin(car.yaw), 0, Math.cos(car.yaw)];
    this.shake = Math.max(this.shake * Math.exp(-dt * 7), car.hit * 0.012);
    const jx = (Math.random() - 0.5) * this.shake,
      jy = (Math.random() - 0.5) * this.shake;
    if (kind === 2) {
      const a = car.yaw + this.orbit,
        [b, up] = C.bonnet,
        h = car.y + up;
      return {
        eye: [car.x + f[0] * b + jx, h + jy, car.z + f[2] * b],
        at: [car.x + f[0] * b + Math.sin(a) * 10, h - 0.3 - this.tilt * 6 - car.pitch * 6, car.z + f[2] * b + Math.cos(a) * 10],
        fov: 1.1,
        lens: 1,
      };
    }
    const [far, high] = kind === 1 ? C.far : C.near,
      a = this.yaw + this.orbit,
      want = far + clamp(s, 0, 40) * 0.035,
      dx = -Math.sin(a),
      dz = -Math.cos(a),
      hit = world.ray(car.x, car.z, dx, dz, want + 0.5, car.y) - 0.45;
    this.dist = hit < this.dist ? Math.max(1.6, hit) : mix(this.dist, Math.min(want, hit), 1 - Math.exp(-dt * 4));
    const ey = car.y + high + this.tilt * this.dist * 0.9,
      ex = car.x + dx * this.dist,
      ez = car.z + dz * this.dist;
    this.eyeY = mix(this.eyeY, Math.max(ey, world.groundH(ex, ez, car.y) + 0.35), 1 - Math.exp(-dt * (car.springs.air ? 5 : 10))); // a jump shows better if it follows late
    return {
      eye: [ex + jx, this.eyeY + jy, ez],
      at: [car.x + Math.sin(a) * 2.2, car.y + 1.12, car.z + Math.cos(a) * 2.2],
      fov: 1.0 + clamp(s, 0, 45) * 0.0052,
    };
  }
}

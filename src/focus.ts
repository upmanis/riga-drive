/** Where the player is, driving or on foot: the city is loaded and filled around this place. */
export interface Place3 { x: number; y: number; z: number; yaw: number; vx: number; vz: number; /** the way the player looks, if not `yaw` */ look?: number }
export class Focus {
  constructor(public of: Place3) { }
  get x() { return this.of.x; } get y() { return this.of.y; } get z() { return this.of.z; } get vx() { return this.of.vx; } get vz() { return this.of.vz; } get yaw() { return this.of.look ?? this.of.yaw; }
}

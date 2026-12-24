import type { World } from './world'; import type { Renderer } from './renderer'; import type { Tile } from './stream'; import type { TileFile } from './tile-worker';
/** a parked car of the city; id as in SPEC of tools/traffic */
export interface ParkedCar { id: string; x: number; z: number; yaw: number; paint: number[] | null; tile: string; n: number }
/** The parked cars of the loaded tiles. Works like loose.ts: a car that was taken is gone from its place, also when its tile is loaded again. */
export class Parked {
  constructor(private world: World) { }
  /** called by World.addTile and dropTile */ addTile(_t: Tile, _u: { head: TileFile; placed: Float32Array }) { } remove(_tile: string) { }
  /** parked cars within r metres of a place */ near(_x: number, _z: number, _r: number): ParkedCar[] { return []; }
  /** Takes it out of the city: neither drawn nor solid any more. */ take(_c: ParkedCar) { void this.world; }
  /** once per picture: hides what was taken since */ show(_R: Renderer) { }
}

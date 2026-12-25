// Where the game starts.
import type { World } from '../world';

export type Place = World['head']['spawn'];

/** On the square before the Freedom Monument, 38 m from its middle, looking at its front (which way that faces: tools/streets/furniture.mjs). */
export const MONUMENT: Place = { x: -26, z: 33, yaw: 2.43 };

/** ?place=alberta starts there, everything else before the monument. */
export const startAt = (world: World, place: string | null): Place => world.head.spawns?.[place ?? ''] ?? MONUMENT;

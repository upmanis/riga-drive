// Where the game starts: at one of these places, chosen by chance each time the page is opened.
import type { World } from '../world';

export type Place = World['head']['spawn'];

/**
 * To add one, give it a name and a line here; nothing else needs to change.
 * Drive there and read x, z and yaw from `game.car` in the browser's console, in metres and radians.
 * `npm run check` tries every one of them, and `?place=laima` goes straight to it.
 */
export const STARTS: Record<string, Place> = {
  /* on the square before the Freedom Monument, looking at its front */ monument: { x: -26, z: 33, yaw: 2.43 },
  /* beside the Laima clock, looking at McDonald's and down Kaļķu iela */ laima: { x: -79.9, z: 111.8, yaw: -0.96 },
};

/** The start with this name, from the list above or from the city (alberta: tools/places.mjs); without a name, any of the list. */
export function startAt(world: World, name: string | null): Place {
  const named = { ...world.head.spawns, ...STARTS }[name ?? ''];
  if (named) return named;
  const all = Object.values(STARTS);
  return all[Math.floor(Math.random() * all.length)];
}

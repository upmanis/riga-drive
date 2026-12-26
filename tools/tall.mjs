// How high the walls and posts are that a car can drive into. The number for the material of each (0 stone, 1 metal, 2 wood, 3 hedge) carries it
// along through all steps of a build, and tools/world-files.mjs takes the two apart. One without a height is as high as a house.
/** in place of a height: the wall around a parked car, whose model says how high it is; CAR in src/world.ts */ export const PARKED = 'car';
/** the material of something that is so many metres high: a car that jumps can clear it */
export const tall = (kind, metres) => (metres > 0 && metres < 3.45 ? kind + 10 * Math.max(1, Math.round(metres * 10)) : metres === PARKED ? kind + 350 : kind);
export const materialOf = v => v % 10;
/** one character: 0 as high as a house, else tenths of a metre to the base 36, as World.addTile reads it */
export const heightOf = v => Math.floor(v / 10).toString(36);

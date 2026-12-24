/**
 * How heavy each thing in the street is when a car drives into it. One row per object: change a number here and only that object changes.
 *
 *   mass      kg. How it slides, tumbles and pushes back once it is lying loose.
 *   breaksAt  m/s (x 3.6 = km/h). How fast a car must hit it to bring it down; slower than that it is as solid as a wall.
 *   shove     true: leaning on it with the car adds up until it gives way. false: it takes one hit of `breaksAt`.
 *   slows     N s. What breaking it off costs the car: 1450 takes 1 m/s (3.6 km/h) off the player's car.
 *   fall      posts only: the fastest it may tip over, radians per second. Lower looks heavier.
 *
 * An object with `fall` is a post that tips over at its foot, the others stand free. To make another post breakable, add a row with the name of its model.
 */
export interface Physics { /** names of its models */ model: RegExp; mass: number; breaksAt: number; shove: boolean; slows: number; fall?: number }
export const KNOCKABLE = {
  roadSign:     { model: /^sg(?!Bus)/,          mass: 22,  breaksAt: 1.2, shove: true,  slows: 420,   fall: 14 },
  busStop:      { model: /^sgBus/,              mass: 22,  breaksAt: 1.2, shove: true,  slows: 420,   fall: 14 },
  trafficLight: { model: /^signal\d$/,          mass: 90,  breaksAt: 5,   shove: false, slows: 3500,  fall: 7 },
  lampPost:     { model: /^lampMast$/,          mass: 220, breaksAt: 10,  shove: false, slows: 10000, fall: 3.5 },
  lanternPost:  { model: /^lampHeritage$/,      mass: 220, breaksAt: 10,  shove: false, slows: 10000, fall: 3.5 },
  bench:        { model: /^bench$/,             mass: 55,  breaksAt: 1.2, shove: true,  slows: 380 },
  bin:          { model: /^bin$/,               mass: 28,  breaksAt: 1.2, shove: true,  slows: 300 },
  bicycle:      { model: /^bike(Town|Sport)$/,  mass: 15,  breaksAt: 1.2, shove: true,  slows: 90 },
} satisfies Record<string, Physics>;
export type Knockable = keyof typeof KNOCKABLE;
/** The row of a model, or nothing if it is solid. */
export const knockable = (model: string) => (Object.keys(KNOCKABLE) as Knockable[]).find(k => KNOCKABLE[k].model.test(model));

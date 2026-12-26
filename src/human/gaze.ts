// Eyes that live: they blink and look about, each person in their own rhythm. The shader moves lids and eyeballs, see `faceOf` in people.wgsl.

import { HAIR } from './cast';

/** where in the looks of a person this goes: hair has its colour from the photo */
export const EYES = HAIR * 4;

/** the same number, 0 to 1, for the same question */
const chance = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const /** a blink about every so often, s */ EVERY = 3.4,
  /** and how long it takes, s */ LONG = 0.24,
  /** the eyes stay on one thing, s */ STAY = 1.7,
  /** and jump to the next, s */ JUMP = 0.05,
  /** how far they turn aside, and up or down, rad */ ASIDE = 0.3,
  UP = 0.1;

/** closed in a third of the time, then slowly open again */
const lid = (t: number) => (t < 0 || t > LONG ? 0 : t < LONG / 3 ? (t * 3) / LONG : 1 - (t - LONG / 3) / ((LONG * 2) / 3));

/** How far somebody's eyes are closed, 0 to 1. `who`: any number of their own; t: s */
export function blink(who: number, t: number) {
  const n = Math.floor(t / EVERY + who),
    since = (t / EVERY + who - n) * EVERY - chance(n + who * 9) * (EVERY - LONG * 2.4),
    // now and then twice
    again = chance(n * 3 + who) < 0.16 ? lid(since - LONG * 1.25) : 0;
  return Math.max(lid(since), again);
}
/** One way to look, -1 to 1: mostly almost straight on. */
const way = (n: number) => (chance(n) * 2 - 1) * (chance(n + 0.5) < 0.6 ? 0.25 : 1);

/** Writes how far the eyes are closed and turned to L[o]. shut: dead or out cold */
export function gaze(who: number, t: number, shut: boolean, L: Float32Array, o: number) {
  if (shut) {
    L[o] = 0.92;
    L[o + 1] = L[o + 2] = 0;
    return;
  }
  const q = t / STAY + who * 7,
    n = Math.floor(q),
    f = Math.min(1, ((q - n) * STAY) / JUMP),
    seed = who * 31;
  L[o] = blink(who, t);
  L[o + 1] = (way(n - 1 + seed) * (1 - f) + way(n + seed) * f) * ASIDE;
  L[o + 2] = (way(n + 0.3 - 1 + seed) * (1 - f) + way(n + 0.3 + seed) * f) * UP;
}

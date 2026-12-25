// The page around the game: its elements, what the loading page says, and what the browser remembers of the settings.
import { clamp } from '../math';
import { onLanguage, t as tr, type Text } from '../language';

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

let status = () => tr('Starting…');
const say = () => {
  $('status').textContent = status();
};
export const msg = (s: Text | (() => string), bad = false) => {
  status = typeof s === 'string' ? () => tr(s) : s;
  say();
  $('load').classList.toggle('bad', bad);
};
onLanguage(say);

/** The stages of loading and how much of the bar each fills: the shared models, the programs of the graphics card, the streets around the car. The first two go on at the same time. The last hundredth is the first picture. */
const STAGES = { city: 0.4, light: 0.3, streets: 0.29 },
  got = { city: 0, light: 0, streets: 0 };
/** f: how much of this stage is done, 0 to 1. The number never goes back. */
export const progress = (stage: keyof typeof STAGES) => (f: number) => {
  got[stage] = Math.max(got[stage], clamp(f, 0, 1));
  const sum = STAGES.city * got.city + STAGES.light * got.light + STAGES.streets * got.streets,
    n = Math.floor(sum * 100 + 1e-6);
  $('bar').style.transform = `scaleX(${sum})`;
  $('percent').textContent = `${n}%`;
  $('track').setAttribute('aria-valuenow', String(n));
};

/** keeps a setting in this browser; a private window may refuse */
export const remember = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private window */
  }
};
export const recall = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; /* private window */
  }
};

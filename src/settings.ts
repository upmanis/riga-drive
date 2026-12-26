// What the player has chosen. It is kept in this browser, so the game starts with it at once and without a network; account.ts also takes it
// to the player's other computers.
/** all of them follow the player; worker/settings.ts has their values */
export const SHARED = ['language', 'sky', 'light', 'chase', 'quality', 'sound', 'camera', 'stats'] as const;
export type Shared = (typeof SHARED)[number];
export type Setting = Shared;
const UNSAVED = 'unsaved',
  heard: Partial<Record<Setting, (v: string) => void>> = {};
let changed = () => {},
  answered = false;
const get = (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null; /* private window */
    }
  },
  put = (k: string, v: string | null) => {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* private window */
    }
  };

export const setting = (k: Setting) => get(k);
/**
 * meant: the player did something for it, so that it counts even where nothing changes: until the account has answered, that could still bring
 * another value
 */
export function choose(k: Setting, v: string, meant = false) {
  if (get(k) === v && (!meant || answered || unsaved().includes(k as Shared))) return;
  put(k, v);
  if (!(SHARED as readonly string[]).includes(k)) return;
  put(UNSAVED, [...new Set([...unsaved(), k])].join());
  changed();
}
/** The choices the account does not know of yet. */
export const unsaved = () => (get(UNSAVED) ?? '').split(',').filter((k): k is Shared => (SHARED as readonly string[]).includes(k));
export const forget = () => put(UNSAVED, null);
/** These values have reached the account. One that was changed again meanwhile has not. */
export const saved = (sent: Partial<Record<Shared, string>>) => {
  const left = unsaved().filter(k => get(k) !== sent[k]);
  put(UNSAVED, left.join() || null);
};
/** It is known who is playing: nothing will come any more that a choice has to be guarded against. */
export const settled = () => {
  answered = true;
};
/** Takes over what the account says, except where this browser has a newer choice. What the account does not know yet counts as such a choice. */
export function receive(from: Partial<Record<Shared, string>>) {
  const mine = unsaved();
  for (const k of SHARED) {
    const v = from[k];
    // until version 1.15 the quality 0, automatic, was stored without anybody having chosen it
    if (v === undefined && get(k) !== null && !(k === 'quality' && get(k) === '0')) mine.push(k);
    if (v === undefined || mine.includes(k) || get(k) === v) continue;
    put(k, v);
    heard[k]?.(v);
  }
  put(UNSAVED, [...new Set(mine)].join() || null);
}
/** f runs when the account brings another value while the game is already going. */
export const onSetting = (k: Shared, f: (v: string) => void) => {
  heard[k] = f;
};
export const onChoice = (f: () => void) => {
  changed = f;
};

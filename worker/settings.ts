import type { Database } from './auth';
const oneOf =
  (...all: string[]) =>
  (v: string) =>
    all.includes(v);
const isLight = (v: string) => {
  const m = /^(\d{1,4}),(\d{1,3}),(\d{1,3})$/.exec(v);
  return !!m && +m[1] < 1440 && +m[2] <= 100 && +m[3] <= 100;
};
/**
 * What is kept for a player, and the values it may have. A new one needs a line here and in src/settings.ts, no change of the database.
 * `light` is the time and weather the player has set: the minute of the day, then the weather and how wet the streets are, both in hundredths.
 * `cars` is no longer in the game: it stays here so that a page from before, still open, can save its other choices.
 */
const ALLOWED: Record<string, (v: string) => boolean> = {
  language: oneOf('en', 'lv'),
  sky: oneOf('live', 'custom'),
  light: isLight,
  cars: oneOf('0', '1'),
  chase: oneOf('0', '1'),
  quality: oneOf('0', '1', '2'),
  sound: oneOf('0', '1'),
  camera: oneOf('0', '1', '2'),
  stats: oneOf('0', '1'),
};

export async function readSettings(db: Database, user: string): Promise<Record<string, string>> {
  const { results } = await db.prepare('select "key", "value" from "settings" where "userId" = ?').bind(user).all<{ key: string; value: string }>();
  return Object.fromEntries(results.filter(r => Object.hasOwn(ALLOWED, r.key) && ALLOWED[r.key](r.value)).map(r => [r.key, r.value]));
}
/** Saves those that are named and leaves the others. Returns what is wrong with them, if anything. */
export async function writeSettings(db: Database, user: string, given: unknown): Promise<string | null> {
  if (!given || typeof given !== 'object' || Array.isArray(given)) return 'Not a list of settings';
  const all = Object.entries(given);
  if (!all.length) return 'No settings';
  for (const [k, v] of all) if (!Object.hasOwn(ALLOWED, k) || typeof v !== 'string' || !ALLOWED[k](v)) return `Not a setting: ${k.slice(0, 40)}`;
  await db.batch(
    all.map(([k, v]) =>
      db
        .prepare('insert into "settings" ("userId", "key", "value") values (?, ?, ?) on conflict ("userId", "key") do update set "value" = excluded."value"')
        .bind(user, k, v),
    ),
  );
  return null;
}

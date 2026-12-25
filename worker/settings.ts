import type { Database } from './auth';
/**
 * What is kept for a player, and the values it may have. A new one needs a line here and in src/settings.ts, no change of the database. The picture
 * quality is not among them: it belongs to the computer.
 * `cars` is no longer in the game: it stays here so that a page from before, still open, can save its other choices.
 */
const ALLOWED: Record<string, string[]> = { language: ['en', 'lv'], sky: ['live', 'custom'], cars: ['0', '1'] };

export async function readSettings(db: Database, user: string): Promise<Record<string, string>> {
  const { results } = await db.prepare('select "key", "value" from "settings" where "userId" = ?').bind(user).all<{ key: string; value: string }>();
  return Object.fromEntries(results.filter(r => ALLOWED[r.key]?.includes(r.value)).map(r => [r.key, r.value]));
}
/** Saves those that are named and leaves the others. Returns what is wrong with them, if anything. */
export async function writeSettings(db: Database, user: string, given: unknown): Promise<string | null> {
  if (!given || typeof given !== 'object' || Array.isArray(given)) return 'Not a list of settings';
  const all = Object.entries(given);
  if (!all.length) return 'No settings';
  for (const [k, v] of all) if (!Object.hasOwn(ALLOWED, k) || !ALLOWED[k].includes(v as string)) return `Not a setting: ${k.slice(0, 40)}`;
  await db.batch(
    all.map(([k, v]) =>
      db
        .prepare('insert into "settings" ("userId", "key", "value") values (?, ?, ?) on conflict ("userId", "key") do update set "value" = excluded."value"')
        .bind(user, k, v),
    ),
  );
  return null;
}

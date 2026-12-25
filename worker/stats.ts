import type { Database } from './auth';
// How much a signed-in player plays, see "Player stats" in README.md. The numbers come from the browser, so they can be made up: what cannot be true is
// cut down here, but nothing of value may depend on them.
/** the longest time one report may cover, in seconds */ const LONGEST = 3600;
/** metres in a second that no car of the game reaches */ const FASTEST = 85;
/** after so many seconds without a report it is a new visit */ const PAUSE = 1800;
/** clocks and the way to the server */ const SLACK = 15;

const days = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Riga', year: 'numeric', month: '2-digit', day: '2-digit' });
/** the day in Riga, as 2026-12-25 */
export const rigaDay = (t: Date | number) => days.format(t);

const amount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
/** Adds a report to the day. Returns what is wrong with it, if anything. */
export async function addStats(db: Database, user: string, given: unknown, now = Date.now()): Promise<string | null> {
  const { seconds, metres } = (given ?? {}) as Record<string, unknown>;
  if (!amount(seconds) || !amount(metres)) return 'Not a report';
  const s = Math.min(Math.round(seconds), LONGEST),
    m = Math.min(Math.round(metres), s * FASTEST);
  if (!s) return null;
  // not more time than has passed since the last report, also with two windows open
  const time = `max(0, min(excluded."seconds", excluded."seen" - "stats"."seen" + ${SLACK}))`;
  await db.batch([
    db
      .prepare(
        `insert into "stats" ("userId", "day", "visits", "seconds", "metres", "seen") values (?, ?, 1, ?, ?, ?)
        on conflict ("userId", "day") do update set
          "visits" = "visits" + (excluded."seen" - "stats"."seen" > ${PAUSE}),
          "seconds" = "seconds" + ${time},
          "metres" = "metres" + min(excluded."metres", ${FASTEST} * ${time}),
          "seen" = max("stats"."seen", excluded."seen")`,
      )
      .bind(user, rigaDay(now), s, m, Math.floor(now / 1000)),
  ]);
  return null;
}

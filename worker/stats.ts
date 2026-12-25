import type { Database } from './auth';
import type { Distances } from '../src/played';
// How much a signed-in player plays, see "Player stats" in README.md. The numbers come from the browser, so they can be made up: what cannot be true is
// cut down here, but nothing of value may depend on them.
/** the longest time one report may cover, in seconds */ const LONGEST = 3600;
/** metres in a second that no car of the game reaches */ const FASTEST = 85;
/** and that nobody reaches on foot */ const FASTEST_WALK = 6;
/** after so many seconds without a report it is a new visit, and a new session */ const PAUSE = 1800;
/** clocks and the way to the server */ const SLACK = 15;

const days = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Riga', year: 'numeric', month: '2-digit', day: '2-digit' });
/** the day in Riga, as 2026-12-25 */
export const rigaDay = (t: Date | number) => days.format(t);

const amount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
/** Adds a report to the day and to the session. Returns what is wrong with it, if anything. */
export async function addStats(db: Database, user: string, given: unknown, now = Date.now()): Promise<string | null> {
  const { seconds, metres, walked = 0 } = (given ?? {}) as Record<string, unknown>;
  if (!amount(seconds) || !amount(metres) || !amount(walked)) return 'Not a report';
  const s = Math.min(Math.round(seconds), LONGEST),
    m = Math.min(Math.round(metres), s * FASTEST),
    w = Math.min(Math.round(walked), s * FASTEST_WALK),
    t = Math.floor(now / 1000);
  if (!s) return null;
  // not more time than has passed since the last report, also with two windows open
  const time = `max(0, min(excluded."seconds", excluded."seen" - "stats"."seen" + ${SLACK}))`,
    more = `max(0, min(?2, ?5 - "seen" + ${SLACK}))`;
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
      .bind(user, rigaDay(now), s, m, t),
    // the session that is going on, if there is one ...
    db
      .prepare(
        `update "plays" set
          "seconds" = "seconds" + ${more},
          "driven" = "driven" + min(?3, ${FASTEST} * ${more}),
          "walked" = "walked" + min(?4, ${FASTEST_WALK} * ${more}),
          "seen" = max("seen", ?5)
        where "userId" = ?1 and "seen" >= ?5 - ${PAUSE}`,
      )
      .bind(user, s, m, w, t),
    // ... or else a new one, which cannot have begun before the last one ended
    db
      .prepare(
        `insert into "plays" ("userId", "started", "seen", "seconds", "driven", "walked")
        select ?1, ?5 - "time", ?5, "time", min(?3, ${FASTEST} * "time"), min(?4, ${FASTEST_WALK} * "time")
        from (select min(?2, ?5 - coalesce(max("seen"), 0)) "time", coalesce(max("seen"), 0) "last" from "plays" where "userId" = ?1)
        where "last" < ?5 - ${PAUSE}`,
      )
      .bind(user, s, m, w, t),
  ]);
  return null;
}

/** How far a player has come: in the session that is going on, and in all of them. */
export async function readDistances(db: Database, user: string, now = Date.now()): Promise<Distances> {
  const { results } = await db
    .prepare(
      `select coalesce(sum("driven"), 0) "driven", coalesce(sum("walked"), 0) "walked",
        coalesce(sum("driven") filter (where "seen" >= ?2), 0) "drivenNow", coalesce(sum("walked") filter (where "seen" >= ?2), 0) "walkedNow"
      from "plays" where "userId" = ?1`,
    )
    .bind(user, Math.floor(now / 1000) - PAUSE)
    .all<{ driven: number; walked: number; drivenNow: number; walkedNow: number }>();
  const { driven, walked, drivenNow, walkedNow } = results[0];
  return { session: { driven: drivenNow, walked: walkedNow }, total: { driven, walked } };
}

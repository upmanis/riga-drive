import type { Database } from '../worker/auth';
import { rigaDay } from '../worker/stats';
// The questions of the admin pages to the database. They only read.
export const RANGES = [7, 30, 90];
const DAY = 864e5,
  /** what the list of players can be sorted by */ SORTS: Record<string, string> = {
    last: 'max(s."seen") desc',
    joined: '"joined" desc',
    seconds: '"seconds" desc',
    metres: '"metres" desc',
  },
  PAGE = 50;
type Day = { day: string; joined: number; players: number; visits: number; seconds: number; metres: number };

/** The last days up to today, also those on which nobody played. */
const calendar = (n: number, now: number) => {
  const noon = Date.parse(`${rigaDay(now)}T12:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(noon - (n - 1 - i) * DAY).toISOString().slice(0, 10));
};

export async function overview(db: Database, range: number, now = Date.now()) {
  const list = calendar(range, now),
    from = list[0],
    all = async <T>(sql: string, ...v: unknown[]) => (await db.prepare(sql).bind(...v).all<T>()).results;
  const [[total], [active], played, joined, settings] = await Promise.all([
    all<{ n: number }>('select count(*) n from "user"'),
    all<{ n: number }>('select count(distinct "userId") n from "stats" where "day" >= ?', from),
    all<Omit<Day, 'joined'>>(
      `select "day", count(*) "players", sum("visits") "visits", sum("seconds") "seconds", sum("metres") "metres"
      from "stats" where "day" >= ? group by "day"`,
      from,
    ),
    // by the hour in UTC, because the day in Riga begins in the middle of one there
    all<{ hour: string; n: number }>(
      'select substr("createdAt", 1, 13) "hour", count(*) n from "user" where "createdAt" >= ? group by 1',
      new Date(Date.parse(from) - DAY).toISOString(),
    ),
    // not the time and weather a player has set: that is another one for almost everybody
    all<{ key: string; value: string; n: number }>(
      `select "key", "value", count(*) n from "settings" where "key" in ('language', 'sky') group by 1, 2 order by 1, 2`,
    ),
  ]);
  const days = new Map<string, Day>(list.map(day => [day, { day, joined: 0, players: 0, visits: 0, seconds: 0, metres: 0 }]));
  for (const p of played) if (days.has(p.day)) Object.assign(days.get(p.day)!, p);
  for (const { hour, n } of joined) {
    const d = days.get(rigaDay(Date.parse(`${hour}:00:00Z`)));
    if (d) d.joined += n;
  }
  return { accounts: total.n, active: active.n, days: [...days.values()], settings };
}

/** Fifty players from one place in the list on, without their addresses. */
export async function players(db: Database, sort: string, from: number) {
  const { results } = await db
    .prepare(
      `select u."id", u."createdAt" "joined", max(s."day") "last", count(s."day") "days", coalesce(sum(s."visits"), 0) "visits",
        coalesce(sum(s."seconds"), 0) "seconds", coalesce(sum(s."metres"), 0) "metres"
      from "user" u left join "stats" s on s."userId" = u."id" group by u."id" order by ${SORTS[sort] ?? SORTS.last}, u."id" limit ? offset ?`,
    )
    .bind(PAGE + 1, from)
    .all<Record<string, unknown>>();
  return { players: results.slice(0, PAGE), more: results.length > PAGE };
}

export async function email(db: Database, id: string) {
  const { results } = await db.prepare('select "email" from "user" where "id" = ?').bind(id).all<{ email: string }>();
  return results[0] ?? null;
}

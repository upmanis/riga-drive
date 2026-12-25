-- How much signed-in players play, see "Player stats" in README.md: one row for each player and day (of Riga). "seen" is when the last report came, in seconds.
create table "stats" ("userId" text not null references "user" ("id") on delete cascade, "day" text not null, "visits" integer not null, "seconds" integer not null, "metres" integer not null, "seen" integer not null, primary key ("userId", "day")) without rowid;
create index "stats_day_idx" on "stats" ("day");

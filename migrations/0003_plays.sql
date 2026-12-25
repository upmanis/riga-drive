-- Each time a signed-in player plays, see "Player stats" in README.md: when it began and when its last report came (seconds since 1970), how long they
-- played, and the metres by car and on foot. A player's totals are the sums of these rows.
create table "plays" ("userId" text not null references "user" ("id") on delete cascade, "started" integer not null, "seen" integer not null, "seconds" integer not null, "driven" integer not null, "walked" integer not null, primary key ("userId", "started")) without rowid;

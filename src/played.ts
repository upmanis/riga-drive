// How long and how far a signed-in player plays, until account.ts sends it to the server. Nothing is counted for anybody else.
/** seconds without moving after which nobody seems to be there */ const AWAY = 60;
/** metres is by car */
export type Report = { seconds: number; metres: number; walked: number };
/** metres by car and on foot */
export type Distance = { driven: number; walked: number };
/** this session, and all of them together */
export type Distances = { session: Distance; total: Distance };
const none = (): Distances => ({ session: { driven: 0, walked: 0 }, total: { driven: 0, walked: 0 } });
export class Played {
  /** somebody is signed in */ on = false;
  private seconds = 0;
  private metres = 0;
  private walked = 0;
  private still = AWAY;
  /** what the server has */ private known = none();
  /** on the way to the server; emptied when somebody else plays */ private sent = new Set<Report>();

  /** One picture, sec after the last one. metres: driven in it, walked: on foot. */
  step(sec: number, metres: number, walked: number, moving: boolean) {
    if (!this.on) return;
    this.still = moving ? 0 : this.still + sec;
    if (this.still >= AWAY) return;
    this.seconds += Math.min(sec, 1);
    this.metres += metres;
    this.walked += walked;
  }
  /** What has not been sent yet, if it is worth sending. It counts from nothing again. */
  take(): Report | null {
    if (!this.on || this.seconds < 5) return null;
    const r = { seconds: Math.round(this.seconds), metres: Math.round(this.metres), walked: Math.round(this.walked) };
    this.seconds = this.metres = this.walked = 0;
    this.sent.add(r);
    return r;
  }
  /** It has arrived, and this is what the server has now. */
  arrived(r: Report, known: Distances) {
    if (this.sent.delete(r)) this.known = known;
  }
  /** It did not arrive. If somebody else plays by now, it is not theirs. */
  back(r: Report) {
    if (!this.sent.delete(r)) return;
    this.seconds += r.seconds;
    this.metres += r.metres;
    this.walked += r.walked;
  }
  /** How far the player has come up to now, with what the server does not have yet. */
  get distances(): Distances {
    let driven = this.metres,
      walked = this.walked;
    for (const r of this.sent) {
      driven += r.metres;
      walked += r.walked;
    }
    const more = (d: Distance) => ({ driven: d.driven + driven, walked: d.walked + walked });
    return { session: more(this.known.session), total: more(this.known.total) };
  }
  /** Who is playing has changed, or is known now, and how far they have come before. */
  start(on: boolean, known = none()) {
    this.on = on;
    this.known = known;
    this.sent.clear();
    this.seconds = this.metres = this.walked = 0;
    this.still = AWAY;
  }
}

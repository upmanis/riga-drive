// How long and how far a signed-in player plays, until account.ts sends it to the server. Nothing is counted for anybody else.
/** seconds without moving after which nobody seems to be there */ const AWAY = 60;
export type Report = { seconds: number; metres: number };
export class Played {
  /** somebody is signed in */ on = false;
  private seconds = 0;
  private metres = 0;
  private still = AWAY;

  /** One picture, sec after the last one. metres: driven in it. */
  step(sec: number, metres: number, moving: boolean) {
    if (!this.on) return;
    this.still = moving ? 0 : this.still + sec;
    if (this.still >= AWAY) return;
    this.seconds += Math.min(sec, 1);
    this.metres += metres;
  }
  /** What has not been sent yet, if it is worth sending. It counts from nothing again. */
  take(): Report | null {
    if (!this.on || this.seconds < 5) return null;
    const r = { seconds: Math.round(this.seconds), metres: Math.round(this.metres) };
    this.seconds = this.metres = 0;
    return r;
  }
  /** It did not arrive. */
  back(r: Report) {
    this.seconds += r.seconds;
    this.metres += r.metres;
  }
  /** Who is playing has changed, or is known now. */
  start(on: boolean) {
    this.on = on;
    this.seconds = this.metres = 0;
    this.still = AWAY;
  }
}

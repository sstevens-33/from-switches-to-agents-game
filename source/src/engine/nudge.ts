/** Decides when Relay may quietly offer a hint. Time only counts while the player could be working. */
export class Nudge {
  private quiet = 0;
  private best: number;
  private offered = false;

  constructor(
    score: number,
    private readonly after = 120_000,
  ) {
    this.best = score;
  }

  /** Adds time. Returns true once, when an offer is due. */
  tick(ms: number): boolean {
    this.quiet += ms;
    if (this.offered || this.quiet < this.after) return false;
    this.offered = true;
    return true;
  }

  /** Only getting closer counts as progress. Moving wires around does not. */
  update(score: number): void {
    if (score <= this.best) return;
    this.best = score;
    this.rest();
  }

  /** Starts the wait again, for example after a hint was opened or declined. */
  rest(): void {
    this.quiet = 0;
    this.offered = false;
  }
}

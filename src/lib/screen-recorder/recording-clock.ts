/** Counts recorded time, leaving out pauses (including one still open at the end). */
export class RecordingClock {
  private startedAt: number | null = null;
  private counted = 0;

  constructor(private readonly now: () => number = () => performance.now()) {}

  /** Start, or carry on after a pause. */
  run(): void {
    if (this.startedAt === null) this.startedAt = this.now();
  }

  pause(): void {
    if (this.startedAt === null) return;
    this.counted += this.now() - this.startedAt;
    this.startedAt = null;
  }

  elapsedMs(): number {
    return this.counted + (this.startedAt === null ? 0 : this.now() - this.startedAt);
  }
}

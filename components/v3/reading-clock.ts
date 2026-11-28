export const ENTER_SECONDS = 0.43;
export const EXIT_SECONDS = 0.38;

type Phase = "enter" | "hold" | "exit";

export class ReadingClock {
  index = 0;
  phase: Phase = "enter";
  private elapsed = 0;
  private readable = 0;
  private unreadable = 0;
  private previousReadable = false;
  private revision = 0;
  private explicitlySelected = false;
  private readonly minimums: (number | null)[];

  constructor(minimums: (number | null)[]) {
    this.minimums = minimums;
  }

  get frame() {
    return {
      index: this.index,
      revision: this.revision,
      explicitlySelected: this.explicitlySelected,
      phase: this.phase,
      entrance: this.phase === "enter" ? this.elapsed / ENTER_SECONDS : 1,
      exit: this.phase === "exit" ? this.elapsed / EXIT_SECONDS : 0,
      readable: this.readable,
      unreadable: this.unreadable,
      required: this.minimums[this.index],
    };
  }

  select(index: number, explicitlySelected = true) {
    this.index = index;
    this.phase = "enter";
    this.elapsed = 0;
    this.readable = 0;
    this.unreadable = 0;
    this.previousReadable = false;
    this.explicitlySelected = explicitlySelected;
    this.revision++;
  }

  interrupt() {
    this.previousReadable = false;
  }

  advance(seconds: number, fullyReadable: boolean) {
    // After a stall, credit a conservative interval confirmed by two renders.
    const dt = Math.min(0.3, Math.max(0, seconds));
    if (this.phase === "hold") {
      this.unreadable = fullyReadable ? 0 : this.unreadable + dt;
      if (fullyReadable && this.previousReadable) this.readable += dt;
      this.previousReadable = fullyReadable;
      const total = this.readable;
      const required = this.minimums[this.index];
      if (required !== null && total >= required) this.phase = "exit";
      return total;
    }
    this.elapsed += dt;
    if (this.phase === "enter" && this.elapsed >= ENTER_SECONDS) {
      this.phase = "hold";
      this.elapsed = 0;
    } else if (this.phase === "exit" && this.elapsed >= EXIT_SECONDS) {
      const total = this.readable;
      this.select(this.index + 1, false);
      return total;
    }
    return this.readable;
  }
}

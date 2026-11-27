export const IDLE_SPEED = 23;
const MAX_FORWARD = 166;
const MAX_REVERSE = 78;
export const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));
export const damp = (from: number, to: number, rate: number, dt: number) =>
  to + (from - to) * Math.exp(-rate * dt);
export const smooth = (a: number, b: number, value: number) => {
  const x = clamp((value - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};

export class FlightClock {
  distance = 0;
  speed = IDLE_SPEED;
  private impulse = 0;
  private destination: number | null = null;

  readonly length: number;

  constructor(length: number) {
    this.length = length;
  }

  wheel(delta: number) {
    this.destination = null;
    this.impulse = clamp(
      this.impulse + clamp(delta, -210, 210) * 0.95,
      -120,
      250,
    );
  }

  navigate(distance: number) {
    this.destination = clamp(distance, 0, this.length);
    this.impulse = 0;
  }

  restart() {
    this.distance = 0;
    this.speed = IDLE_SPEED;
    this.impulse = 0;
    this.destination = null;
  }

  advance(dt: number) {
    dt = clamp(dt, 0, 0.07);
    let goal = clamp(IDLE_SPEED + this.impulse, -MAX_REVERSE, MAX_FORWARD);
    this.impulse = damp(this.impulse, 0, 1.72, dt);
    if (this.destination !== null) {
      const gap = this.destination - this.distance;
      goal = clamp(gap * 1.9, -760, 820);
      if (Math.abs(gap) < 3.5) this.destination = null;
    }
    this.speed = damp(
      this.speed,
      goal,
      this.destination === null ? 3.6 : 4.7,
      dt,
    );
    this.distance = clamp(this.distance + this.speed * dt, 0, this.length);
    if (
      (this.distance === 0 && this.speed < 0) ||
      (this.distance === this.length && this.speed > 0)
    ) {
      this.speed = 0;
    }
  }
}

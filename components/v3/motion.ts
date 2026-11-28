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
  private readonly continuous: boolean;

  constructor(length: number, continuous = false) {
    this.length = length;
    this.continuous = continuous;
  }

  get navigating() {
    return this.destination !== null;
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
    this.destination = this.continuous ? distance : clamp(distance, 0, this.length);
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
      // A seek can travel much faster than wheel flight. Brake the seek
      // independently and hand back to idle only once it has settled.
      goal = clamp(gap * 1.7, -760, 820);
      if (Math.abs(gap) < 3.5 && Math.abs(this.speed) < IDLE_SPEED)
        this.destination = null;
    }
    this.speed = damp(
      this.speed,
      goal,
      this.destination === null ? 3.6 : 7.4,
      dt,
    );
    this.distance += this.speed * dt;
    if (this.continuous) return;
    this.distance = clamp(this.distance, 0, this.length);
    if (
      (this.distance === 0 && this.speed < 0) ||
      (this.distance === this.length && this.speed > 0)
    ) {
      this.speed = 0;
    }
  }
}

export function cuePose(
  stop: { side: number; crew: boolean; arrival: boolean },
  phase: { entrance: number; exit: number },
  drift: number,
) {
  const approach = smooth(0, 1, phase.entrance);
  const departure = smooth(0, 1, phase.exit);
  // This side rail only moves outward after the hold. It does not depend on
  // screen-space X, which can invert as a world anchor passes the camera.
  const side = stop.side;
  const x = stop.crew
    ? 50 + side * (1 - approach + departure) * 1.7
    : 50 + side * (24 + (1 - approach) * 2 + departure * 8);
  const y = stop.crew
    ? 47 - departure * 1.2
    : stop.arrival
      ? 47
      : 41.5 +
        (1 - approach) * 2 -
        departure * 1.7 -
        clamp(drift, -1, 1) * 1.4;
  const weight = approach * (1 - departure);
  const scale = stop.crew
    ? 0.91 + approach * 0.09 - departure * 0.055
    : 0.76 + approach * 0.24 - departure * 0.13;
  return {
    x,
    y,
    weight,
    scale,
    angle: -side * (1 - approach) * 11 + side * departure * 8,
    cue: phase.entrance,
  };
}

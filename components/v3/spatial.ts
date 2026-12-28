// One physical position drives flight, chapter selection and all visible labels.
export class RouteClock {
  distance = 0;
  speed = 0;
  private boost = 0;
  private reverseTo: number | null = null;
  private hold = 0;
  readonly length: number;
  readonly stations: number[];
  readonly cruise: number;
  private readonly leader: number;
  constructor(length: number, fractions: number[], leader = -1) {
    this.leader = leader;
    this.length = length;
    this.stations = fractions.map(u => u * length);
    this.cruise = length / 98;
    this.speed = this.cruise;
  }
  get index() {
    let i = 0;
    while (i + 1 < this.stations.length &&
      this.distance >= (this.stations[i] + this.stations[i+1]) / 2) i++;
    return i;
  }
  // Signed position in units of the local gap. Zero is the reading point.
  offset(i: number) {
    const s = this.stations;
    const gap = this.distance < s[i] ? s[i] - (s[i-1] ?? 0)
      : (s[i+1] ?? this.length + this.cruise * 4) - s[i];
    return (this.distance - s[i]) / gap;
  }
  seek(i: number) {
    this.distance = this.stations[i];
    this.speed = this.boost = 0;
    this.reverseTo = null;
    this.hold = 1.4;
  }
  restart() {
    this.seek(0);
    this.distance = this.hold = 0;
    this.speed = this.cruise;
  }
  wheel(delta: number, presentedIndex?: number) {
    if (!Number.isFinite(delta) || !delta) return;
    this.hold = 0;
    if (delta < 0) {
      // One deliberate reverse gesture reaches the preceding reading point.
      // Further input can continue through earlier stations.
      const i = presentedIndex ?? this.index;
      const target = this.stations[Math.max(0,i-1)];
      this.reverseTo = Math.min(this.reverseTo ?? this.distance, target);
      this.speed = Math.min(this.speed, 0);
      this.boost = 0;
    } else {
      this.reverseTo = null;
      this.speed = Math.max(0,this.speed);
      this.boost = Math.min(1.12,this.boost + delta / 160);
    }
  }
  advance(dt: number) {
    if (this.hold > 0) {
      this.hold -= dt;
      return;
    }
    const reverse = this.reverseTo !== null;
    // First crew member is the project leader. Ease through the reading
    // approach of this wall in 5.5s. Manual input still takes precedence.
    const leader = this.leader;
    const local = leader >= 1 ? this.offset(leader) : Infinity;
    const reading = local >= -0.31 && local < 0.32;
    const s = this.stations;
    // The reading window follows the actual adjacent route gaps.
    const readableDistance = reading
      ? (s[leader] - s[leader - 1]) * 0.31 + (s[leader + 1] - s[leader]) * 0.32
      : 0;
    const pace = reading && this.boost < 0.01
      ? readableDistance / (this.cruise * 5.57)
      : 1 + this.boost;
    const goal = this.cruise * (reverse ? -2.75 : pace);
    this.boost *= Math.exp(-1.2 * dt);
    this.speed += (goal - this.speed) * (1 - Math.exp(-8 * dt));
    this.distance += this.speed * dt;
    if (this.reverseTo !== null && this.distance <= this.reverseTo) {
      this.distance = this.reverseTo;
      this.reverseTo = null;
      this.speed = 0;
      this.hold = 2;
    }
    if (this.distance >= this.length) {
      this.distance = this.length;
      this.speed = 0;
    }
  }
}

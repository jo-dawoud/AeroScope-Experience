import assert from "node:assert/strict";
import {
  FlightClock,
  IDLE_SPEED,
  cuePose,
} from "../components/v3/motion.ts";
import { ReadingClock, ENTER_SECONDS, EXIT_SECONDS } from "../components/v3/reading-clock.ts";
import { extendRoute } from "../components/v3/route-extension.ts";
import { CatmullRomCurve3, Vector3 } from "three";

function simulate(hz, duration, pulses = []) {
  const clock = new FlightClock(7000);
  let event = 0,
    previous = -1;
  for (let frame = 0; frame < duration * hz; frame++) {
    const t = frame / hz;
    while (pulses[event] && pulses[event][0] <= t) {
      clock.wheel(pulses[event][1]);
      event++;
    }
    clock.advance(1 / hz);
    if (!pulses.length) assert.ok(clock.distance > previous);
    previous = clock.distance;
  }
  return clock;
}
for (const hz of [30, 60, 144])
  assert.ok(Math.abs(simulate(hz, 5).distance - 115) < 0.00001);
const slow = simulate(60, 1, [
  [0, 20],
  [0.2, 25],
  [0.4, 26],
]);
const fast = simulate(60, 1, [
  [0, 160],
  [0.2, 160],
  [0.4, 160],
]);
assert.ok(fast.speed > slow.speed && fast.distance > slow.distance);
const initial = fast.speed;
fast.advance(1 / 60);
assert.ok(fast.speed < initial + 3 && fast.speed > IDLE_SPEED);
for (let i = 0; i < 260; i++) fast.advance(1 / 60);
assert.ok(Math.abs(fast.speed - IDLE_SPEED) < 0.4);
const before = fast.distance;
for (let i = 0; i < 60; i++) {
  if (i % 10 === 0) fast.wheel(-200);
  fast.advance(1 / 60);
}
assert.ok(fast.distance < before);
fast.navigate(3500);
let nearest = Infinity;
for (let i = 0; i < 600; i++) {
  fast.advance(1 / 60);
  nearest = Math.min(nearest, Math.abs(fast.distance - 3500));
}
assert.ok(
  nearest < 4,
  "Navigation passes within four world units of the destination",
);
fast.navigate(7000);
for (let i = 0; i < 1300; i++) fast.advance(1 / 60);
assert.equal(fast.distance, 7000);
assert.equal(fast.speed, 0);
fast.restart();
assert.equal(fast.distance, 0);
assert.equal(fast.speed, IDLE_SPEED);
console.log(
  "Flight clock passed frame-rate, impulse, decay, reverse, navigation, arrival and restart checks.",
);

const route = new FlightClock(8500);
route.navigate(0.319 * route.length);
let worstOvershoot = 0,
  arrived = false;
for (let i = 0; i < 2400; i++) {
  route.advance(1 / 60);
  if (route.navigating)
    worstOvershoot = Math.max(
      worstOvershoot,
      route.distance - 0.319 * route.length,
    );
  else if (Math.abs(route.distance - 0.319 * route.length) < 6) {
    arrived = true;
    break;
  }
}
assert.ok(
  arrived && worstOvershoot < 4,
  "Long seek settles before releasing to idle",
);

for (const [side, crew] of [[-1, false], [1, false], [-1, true], [1, true]]) {
  const stop = { side, crew, arrival: false };
  const hold = cuePose(stop, { entrance: 1, exit: 0 }, 0);
  assert.equal(hold.weight, 1);
  let previous = hold;
  for (let j = 1; j <= 100; j++) {
    const phase = { entrance: 1, exit: j / 100 };
    const pose = cuePose(stop, phase, 0);
    assert.ok(pose.weight <= previous.weight + 1e-8);
    assert.ok((pose.x - previous.x) * stop.side >= -1e-8);
    assert.ok(Math.abs(pose.x - previous.x) < 0.26);
    assert.ok(Math.abs(pose.weight - previous.weight) < 0.042);
    assert.deepEqual(pose, cuePose(stop, phase, 0), "The same phase restores the same pose");
    previous = pose;
  }
  assert.equal(previous.weight, 0);
}

const readers = [new ReadingClock([2, 2, null]), new ReadingClock([2, 2, null])];
const planes = [new FlightClock(50, true), new FlightClock(50, true)];
for (let i = 0; i < 1600; i++) {
  if (i % 10 === 0) planes[1].wheel(i < 900 ? 210 : -210);
  planes.forEach((clock) => clock.advance(0.017));
  readers.forEach((reader) => reader.advance(0.017, reader.phase === "hold"));
  assert.deepEqual(readers[0].frame, readers[1].frame, "Wheel and reverse leave every narrative phase identical");
}
assert.notEqual(planes[0].distance, planes[1].distance);
assert.ok(planes[0].distance > planes[0].length && readers.every((reader) => reader.index === 2 && reader.phase === "hold"));
const reader = new ReadingClock([2, null]);
for (let i = 0; i < 64; i++) reader.advance(1 / 60, false);
assert.equal(reader.phase, "hold");
assert.equal(reader.frame.readable, 0);
reader.advance(5, true);
assert.equal(reader.frame.readable, 0, "A single valid render begins, but does not credit, a reading interval");
reader.advance(5, true);
assert.equal(reader.frame.readable, 0.3, "Long gaps get only a conservative credit");
reader.advance(0.2, false);
reader.advance(0.2, true);
assert.equal(reader.frame.readable, 0.3, "An obstructed interval does not count");
reader.interrupt();
reader.advance(0.2, true);
assert.equal(reader.frame.readable, 0.3, "Resuming does not count hidden time");
reader.select(1);
assert.equal(reader.frame.readable, 0);
assert.equal(reader.phase, "enter");
assert.equal(reader.frame.required, null);
assert.ok(ENTER_SECONDS >= 0.3 && ENTER_SECONDS <= 0.5 && EXIT_SECONDS >= 0.3 && EXIT_SECONDS <= 0.5);

const spline = new CatmullRomCurve3([new Vector3(), new Vector3(18, 12, -280), new Vector3(-20, 35, -520)]);
const extended = extendRoute(spline);
for (const joint of [0, extended.length]) {
  const left = extended.point(joint - 0.01, new Vector3());
  const right = extended.point(joint + 0.01, new Vector3());
  assert.ok(left.distanceTo(right) < 0.021 && left.distanceTo(right) > 0.019);
  assert.ok(extended.tangent(joint - 0.01, left).dot(extended.tangent(joint + 0.01, right)) > 0.99999);
}
const reversing = new FlightClock(50, true);
for (let i = 0; i < 160; i++) {
  if (i % 8 === 0) reversing.wheel(-210);
  reversing.advance(0.016);
}
assert.ok(reversing.distance < -50 && reversing.speed < -60, "Reverse keeps flying beyond the original start");
console.log("Timed poses, readable intervals, restart, and tangent-matched flight continuation passed.");

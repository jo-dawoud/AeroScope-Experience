import assert from "node:assert/strict";
import { FlightClock, IDLE_SPEED } from "../components/v3/motion.ts";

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

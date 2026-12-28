// Waypoints use route fractions so the chapter list, air mass and audio share one map.
const crewStops = [0.055, 0.094, 0.133, 0.172, 0.218, 0.275];
export const checkpoints = {
  departure: 0.015,
  "q-a": 0.318,
  "q-b": 0.358,
  "q-c": 0.403,
  "q-d": 0.449,
  scale: 0.49,
  audit: 0.532,
  normalize: 0.574,
  validate: 0.615,
  processed: 0.652,
  sql: 0.692,
  "sql-rate": 0.727,
  punctuality: 0.758,
  months: 0.794,
  carriers: 0.83,
  cancellations: 0.866,
  disruptions: 0.902,
  clarity: 0.938,
  landing: 1,
} as const;
export const crewPositions = crewStops;
export const routePointCount = 34;

// Final pacing: modest extra dwell, without changing entrance or exit.
export const readingMinimums = {
  departure: 3,
  "q-a": 3,
  "q-b": 3,
  "q-c": 3,
  "q-d": 3,
  scale: 3.5,
  audit: 3.5,
  normalize: 4,
  validate: 4,
  processed: 4,
  sql: 4,
  "sql-rate": 4,
  punctuality: 4,
  months: 4,
  carriers: 4,
  cancellations: 4,
  disruptions: 4,
  clarity: 3.5,
  landing: null,
} satisfies Record<keyof typeof checkpoints, number | null>;

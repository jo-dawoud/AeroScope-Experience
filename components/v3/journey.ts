// Waypoints use route fractions so the chapter list, air mass and audio share one map.
const crewStops = [0.758, 0.794, 0.83, 0.866, 0.902, 0.938];
export const checkpoints = {
  departure: 0.015,
  "q-a": 0.055,
  "q-b": 0.094,
  "q-c": 0.133,
  "q-d": 0.172,
  scale: 0.218,
  audit: 0.275,
  normalize: 0.318,
  validate: 0.358,
  processed: 0.403,
  sql: 0.449,
  "sql-rate": 0.49,
  punctuality: 0.532,
  months: 0.574,
  carriers: 0.615,
  cancellations: 0.652,
  disruptions: 0.692,
  clarity: 0.727,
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

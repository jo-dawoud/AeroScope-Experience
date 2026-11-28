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

// Every narrative scene has the same fully visible reading beat.
export const readingMinimums = {
  departure: 2,
  "q-a": 2,
  "q-b": 2,
  "q-c": 2,
  "q-d": 2,
  scale: 2,
  audit: 2,
  normalize: 2,
  validate: 2,
  processed: 2,
  sql: 2,
  "sql-rate": 2,
  punctuality: 2,
  months: 2,
  carriers: 2,
  cancellations: 2,
  disruptions: 2,
  clarity: 2,
  landing: null,
} satisfies Record<keyof typeof checkpoints, number | null>;

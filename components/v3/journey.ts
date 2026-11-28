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

// Readable seconds, after the final glyph, number or chart has settled.
export const readingMinimums = {
  departure: 5,
  "q-a": 5,
  "q-b": 5,
  "q-c": 5,
  "q-d": 5,
  scale: 8,
  audit: 7,
  normalize: 12,
  validate: 7,
  processed: 11,
  sql: 10,
  "sql-rate": 10,
  punctuality: 9,
  months: 10,
  carriers: 8,
  cancellations: 9,
  disruptions: 9,
  clarity: 8,
  landing: null,
} satisfies Record<keyof typeof checkpoints, number | null>;

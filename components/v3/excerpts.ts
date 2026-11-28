// Verbatim lines from the checked-in references/code excerpts. Indentation is omitted.
export const pythonNormalize = [
  "original = flights[col].str.strip().str.upper()",
  "numeric = original.str.fullmatch(r'\\d+').fillna(False)",
  "mapped = original.map(airport_map)",
];
export const pythonValidate = [
  "assert len(flights) == original_rows",
  "assert flights['FLIGHT_DATE'].notna().all()",
];
export const pythonEda = [
  "completed = flights[flights['FLIGHT_STATUS'] == 'Completed']",
  "monthly = completed.groupby('MONTH')['ARRIVAL_DELAY_15PLUS'].mean().mul(100)",
];
export const sqlCounts = [
  "COUNT_BIG(CASE WHEN ARRIVAL_KPI_ELIGIBLE=1 THEN 1 END) AS [Eligible Flights],",
  "COUNT_BIG(CASE WHEN ARRIVAL_KPI_ELIGIBLE=1 AND ARRIVAL_DELAY>=15 THEN 1 END) AS [Delayed Flights],",
];
export const sqlRate = [
  "CAST(100.0 * [Delayed Flights] / NULLIF([Eligible Flights],0) AS decimal(12,2)) AS [Arrival Delay Rate (%)],",
];

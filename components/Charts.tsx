"use client";
import data from "@/data/reference-results.json";
export const fmt = (n: number) => n.toLocaleString("en-US");
export function MonthlyChart({ volume = true }: { volume?: boolean }) {
  const points = data.months
    .map((m, i) => `${50 + i * 45},${225 - m.arrival_delay_rate_pct * 6}`)
    .join(" ");
  return (
    <figure className="monthly">
      <figcaption>
        Monthly {volume ? "flight volume & " : ""}arrival delay rate
      </figcaption>
      <svg
        viewBox="0 0 610 290"
        role="img"
        aria-label="2015 monthly arrival delay rate, June peak 23.48%, October low 12.44%. Flight volume and exact monthly values in the accompanying table or chart tooltips."
      >
        {[0, 10, 20, 30].map((v) => (
          <g key={v}>
            <line
              x1="30"
              x2="565"
              y1={225 - v * 6}
              y2={225 - v * 6}
              className="gridline"
            />
            <text x="573" y={229 - v * 6}>
              {v}%
            </text>
            {volume && (
              <text x="0" y={229 - v * 6}>
                {v * 20}k
              </text>
            )}
          </g>
        ))}
        {data.months.map((m, i) => (
          <g key={m.month}>
            <title>{`${m.month_name}: ${fmt(m.total_flights)} flights; ${m.arrival_delay_rate_pct}% delayed arrivals`}</title>
            {volume && (
              <rect
                className="chart-bar"
                x={36 + i * 45}
                y={225 - m.total_flights / 3000}
                width="27"
                height={m.total_flights / 3000}
                fill="currentColor"
              />
            )}
            <text x={49 + i * 45} y="248" textAnchor="middle">
              {m.month_name}
            </text>
          </g>
        ))}
        <polyline
          className="chart-line"
          points={points}
          fill="none"
          stroke="var(--line,#ff5c00)"
          strokeWidth="2.5"
        />
        {data.months.map((m, i) => (
          <circle
            key={i}
            cx={50 + i * 45}
            cy={225 - m.arrival_delay_rate_pct * 6}
            r="3.5"
            fill="var(--line,#ff5c00)"
          >
            <title>{`${m.month_name}: ${m.arrival_delay_rate_pct}%`}</title>
          </circle>
        ))}
        <text x="30" y="280">
          {volume ? "■ Flights · left axis    " : ""}― Delayed arrivals ≥15 min
          · right axis
        </text>
      </svg>
    </figure>
  );
}
export function Bars({
  title,
  rows,
  unit = "%",
  max,
}: {
  title: string;
  rows: { label: string; value: number }[];
  unit?: string;
  max?: number;
}) {
  const signed = rows.some((r) => r.value < 0);
  const ceiling = max ?? Math.max(...rows.map((r) => Math.abs(r.value)));
  return (
    <figure className="bars">
      <figcaption>{title}</figcaption>
      {rows.map((r) => (
        <div className="bar-row" key={r.label}>
          <span>{r.label}</span>
          <div className={`bar-track ${signed ? "signed-track" : ""}`}>
            <i
              className="horizontal-bar"
              style={{
                width: `${(Math.abs(r.value) / ceiling) * (signed ? 50 : 100)}%`,
                ...(signed
                  ? {
                      position: "absolute",
                      left: r.value < 0 ? "auto" : "50%",
                      right: r.value < 0 ? "50%" : "auto",
                    }
                  : {}),
                ...(r.value < 0 ? { background: "#69bdd3" } : {}),
              }}
            />
          </div>
          <b>
            {fmt(r.value)}
            {unit}
          </b>
        </div>
      ))}
    </figure>
  );
}
export function Donut({
  value = 81.39,
  label = "On-time arrivals",
  remainder = "18.61% delayed",
}: {
  value?: number;
  label?: string;
  remainder?: string;
}) {
  return (
    <figure className="donut">
      <figcaption>{label}</figcaption>
      <div className="ring">
        <svg
          viewBox="0 0 140 140"
          role="img"
          aria-label={`${value}% ${label}; ${remainder}`}
        >
          <circle
            cx="70"
            cy="70"
            r="56"
            fill="none"
            stroke="#54708e"
            strokeWidth="13"
          />
          <circle
            className="donut-arc"
            cx="70"
            cy="70"
            r="56"
            fill="none"
            stroke="currentColor"
            strokeWidth="13"
            strokeDasharray={`${(value / 100) * 351.86} 351.86`}
            transform="rotate(-90 70 70)"
          />
        </svg>
        <strong>{value}%</strong>
      </div>
      <small>{remainder}</small>
    </figure>
  );
}
export function Scatter() {
  return (
    <figure>
      <figcaption>Flight volume vs. arrival delay rate</figcaption>
      <svg
        viewBox="0 0 440 270"
        role="img"
        aria-label="Airline scheduled flights versus arrival delay rate; exact values in airline table"
      >
        {[0, 10, 20, 30].map((v) => (
          <g key={v}>
            <line
              x1="45"
              x2="420"
              y1={220 - v * 6}
              y2={220 - v * 6}
              className="gridline"
            />
            <text x="5" y={225 - v * 6}>
              {v}%
            </text>
          </g>
        ))}
        {data.airlines.map((a) => (
          <g key={a.code}>
            <circle
              cx={45 + (a.total_flights / 1400000) * 365}
              cy={220 - a.arrival_delay_rate_pct * 6}
              r="5"
              fill="currentColor"
            >
              <title>{`${a.name}: ${fmt(a.total_flights)} flights, ${a.arrival_delay_rate_pct}% arrival delay`}</title>
            </circle>
            <text
              x={50 + (a.total_flights / 1400000) * 365}
              y={215 - a.arrival_delay_rate_pct * 6}
            >
              {a.code}
            </text>
          </g>
        ))}
        <text x="45" y="250">
          0
        </text>
        <text x="320" y="250">
          1.4M flights
        </text>
      </svg>
    </figure>
  );
}
export function Metrics({ items }: { items: [string, string][] }) {
  return (
    <div className="metrics">
      {items.map(([label, value]) => (
        <div className="metric" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

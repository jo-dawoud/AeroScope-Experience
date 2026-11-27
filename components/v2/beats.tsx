"use client";
import data from "@/data/reference-results.json";
import team from "@/data/team.json";

export const source = "https://github.com/jo-dawoud/Depi_Final_Project";
export const members = team.scenes.map((scene) =>
  [scene.leader, ...scene.contributors].map((member) => ({
    ...member,
    stage: scene.label,
    ...team.people.find((person) => person.id === member.person)!,
  })),
);
export const chapterStarts = [0, 1, 2, 3, 4, 7, 8];
export const chapterNames = [
  "Departure",
  "Questions",
  "Scale",
  "Turbulence",
  "Intelligence",
  "Clarity",
  "People",
];
export const beatNames = [
  "Departure",
  "Questions",
  "Scale",
  "Turbulence",
  "Punctuality",
  "Arrival delays",
  "Disruptions",
  "Clarity",
  ...team.scenes.map((s) => s.label),
  "Final approach",
];
export const shortQuestions = [
  "Which airlines? / Which airports?",
  "When do delays peak? / Which hours?",
  "Which routes struggle? / How often cancelled?",
  "Why cancellations? / What drives delay minutes?",
];
export const pct = (value: number) => value.toFixed(2) + "%";
const overall = data.overall;
const carriers = [...data.airlines]
  .sort((a, b) => b.avg_arrival_delay_min - a.avg_arrival_delay_min)
  .slice(0, 3);
const fleet = ["Spirit", "Frontier", "JetBlue"];
const code = [
  "flights[col + '_RAW'] = flights[col]",
  "flights[col] = original.where(~numeric, mapped)",
  "assert len(flights) == original_rows",
];
const months = data.months.map((m, i) => ({
  ...m,
  x: 36 + i * 43,
  y: 208 - (m.arrival_delay_rate_pct - 10) * 11,
}));

function Frame({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <article className={"beat " + className}>
      <div className="beat-body">
        <p className="kicker" data-motion="label">
          {label}
        </p>
        {children}
      </div>
    </article>
  );
}

function Bars({
  rows,
}: {
  rows: { label: string; value: number; display: string }[];
}) {
  const max = Math.max(...rows.map((row) => row.value));
  return (
    <div className="bars">
      {rows.map((row, i) => (
        <div className="bar" key={row.label}>
          <span>{row.label}</span>
          <b>{row.display}</b>
          <div>
            <i data-bar={i} style={{ width: (row.value / max) * 100 + "%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Beats({ portraits }: { portraits: Record<string, string> }) {
  return (
    <>
      <Frame label="01 / DEPARTURE" className="departure left">
        <div className="title-mask">
          <h1 data-motion="title">
            Beyond
            <br />
            the Delay<span>.</span>
          </h1>
        </div>
        <p className="sub" data-motion="detail">
          2015 / United States
        </p>
      </Frame>
      <Frame label="02 / QUESTIONS" className="questions left">
        <div className="alternates">
          {shortQuestions.map((q, i) => (
            <div
              className={i % 2 ? "question-right" : "question-left"}
              data-variant={i}
              key={q}
            >
              <span className="mono">
                0{i * 2 + 1} — 0{i * 2 + 2}
              </span>
              <h2>
                {q.split(" / ").map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </h2>
            </div>
          ))}
        </div>
      </Frame>
      <Frame label="03 / THE SCALE" className="scale right">
        <h2 className="scale-number" data-motion="title">
          <span aria-hidden="true" data-count={overall.total_flights}>
            {overall.total_flights.toLocaleString("en-US")}
          </span>
        </h2>
        <p className="sub" data-motion="detail">
          <span className="sr-only">5,819,079 </span>Scheduled flights
        </p>
        <div className="scale-stats" data-motion="detail">
          <span>
            <b>14</b> Airlines
          </span>
          <span>
            <b>322</b> Airports
          </span>
          <span>
            <b>4,698</b> Directional routes
          </span>
        </div>
        <div className="pipeline" data-motion="extra">
          flights.csv <i /> airlines.csv <i /> airports.csv
        </div>
      </Frame>
      <Frame label="04 / TURBULENCE" className="storm left">
        <h2 data-motion="title">
          Raw data.
          <br />
          Real challenges.
        </h2>
        <p className="sub" data-motion="detail">
          <b>486,165</b> October records · identifier format switch
        </p>
        <div className="code" data-motion="extra">
          <code>
            {code.map((line, i) => (
              <span key={line} data-code={i}>
                {line}
              </span>
            ))}
          </code>
        </div>
        <div className="pipeline" data-motion="detail">
          Python <i /> SQL <i /> Power BI <b>5,819,079 rows retained</b>
        </div>
      </Frame>
      <Frame label="05 / INTELLIGENCE · 01" className="punctuality left">
        <div className="chart-layout">
          <div>
            <h2 data-motion="title">
              Mostly
              <br />
              on time.
            </h2>
            <p className="sub" data-motion="detail">
              Eligible completed arrivals
            </p>
            <p className="cancel" data-motion="extra">
              <b>{pct(overall.cancellation_rate_pct)}</b> of scheduled flights
              cancelled
            </p>
          </div>
          <figure className="ring">
            <svg
              viewBox="0 0 180 180"
              aria-label="81.39% on time, 18.61% arrival delayed among eligible completed arrivals"
              role="img"
            >
              <circle
                cx="90"
                cy="90"
                r="78"
                fill="none"
                stroke="#95bed9"
                strokeWidth="5"
              />
              <circle
                data-arc
                cx="90"
                cy="90"
                r="78"
                pathLength="100"
                strokeDasharray="81.39 100"
                fill="none"
                stroke="#174f78"
                strokeWidth="8"
                transform="rotate(-90 90 90)"
              />
            </svg>
            <div>
              <strong>
                <span data-count="81.39" data-decimal="true">
                  81.39
                </span>
                %
              </strong>
              <small>ON TIME</small>
            </div>
            <figcaption>18.61% delayed ≥15 min</figcaption>
          </figure>
        </div>
      </Frame>
      <Frame label="05 / INTELLIGENCE · 02" className="time right">
        <div className="alternates">
          <div data-variant="0">
            <h2>When delays peak.</h2>
            <figure className="trend">
              <figcaption>2015 · Monthly arrival delay rate</figcaption>
              <svg
                viewBox="0 0 555 249"
                role="img"
                aria-label="June 23.48%, October 12.44% arrival delays"
              >
                {[10, 15, 20, 25].map((y) => (
                  <g key={y}>
                    <line
                      x1="36"
                      x2="522"
                      y1={208 - (y - 10) * 11}
                      y2={208 - (y - 10) * 11}
                    />
                    <text x="0" y={212 - (y - 10) * 11}>
                      {y}%
                    </text>
                  </g>
                ))}
                {months.map((m) => (
                  <text key={m.month} x={m.x} y="231" textAnchor="middle">
                    {m.month_name}
                  </text>
                ))}
                <path
                  data-line
                  pathLength="1"
                  d={months
                    .map((m, i) => (i ? "L" : "M") + m.x + " " + m.y)
                    .join(" ")}
                />
                <circle data-cursor r="5" cx={months[0].x} cy={months[0].y} />
                {[months[5], months[9]].map((m, i) => (
                  <g key={m.month}>
                    <circle cx={m.x} cy={m.y} r="4" />
                    <text
                      className="point-label"
                      x={m.x + (i ? 5 : 0)}
                      y={m.y + (i ? 23 : -13)}
                      textAnchor="middle"
                    >
                      {pct(m.arrival_delay_rate_pct)}
                    </text>
                  </g>
                ))}
              </svg>
            </figure>
          </div>
          <div data-variant="1">
            <h2>Carrier differences.</h2>
            <p className="sub">Highest signed average arrival delays</p>
            <Bars
              rows={carriers.map((a, i) => ({
                label: fleet[i],
                value: a.avg_arrival_delay_min,
                display: a.avg_arrival_delay_min.toFixed(2) + " min",
              }))}
            />
          </div>
        </div>
      </Frame>
      <Frame label="05 / INTELLIGENCE · 03" className="disruption left">
        <h2 data-motion="title">
          Weather led
          <br />
          cancellations.
        </h2>
        <p className="sub" data-motion="detail">
          <b>54.35%</b> · 48,851 of 89,884 cancellations
        </p>
        <div data-motion="extra">
          <Bars
            rows={data.delay_causes
              .slice(0, 3)
              .map((a) => ({
                label: a.reason,
                value: a.reported_minutes,
                display: (a.reported_minutes / 1e6).toFixed(2) + "M min",
              }))}
          />
          <p className="mono">REPORTED DELAY MINUTES · TOP CAUSES</p>
        </div>
      </Frame>
      <Frame label="06 / CLARITY" className="clarity center">
        <h2 data-motion="title">
          From complexity
          <br />
          to clarity.
        </h2>
        <div className="insights" data-motion="detail">
          <span>June peaks</span>
          <span>Weather leads cancellations</span>
          <span>Late aircraft leads reported minutes</span>
        </div>
      </Frame>
      {members.map((group, i) => (
        <Frame
          key={group[0].stage}
          label={`07 / CREW · 0${i + 1}`}
          className={`crew crew-${i}`}
        >
          <div className="alternates">
            {group.map((p, j) => (
              <div
                data-variant={j}
                className={`crew-member ${j === 0 ? "crew-lead" : ""} ${(i + j) % 2 ? "mirror" : ""}`}
                key={p.person}
              >
                <div className="portrait-v2">
                  <img
                    src={portraits[p.person]}
                    alt={
                      portraits[p.person] === team.placeholder
                        ? "Portrait unavailable"
                        : p.display_name
                    }
                    onError={(e) => {
                      if (!e.currentTarget.src.endsWith(team.placeholder))
                        e.currentTarget.src = team.placeholder;
                    }}
                  />
                  <span className="mono">
                    {String(i + 1).padStart(2, "0")} /{" "}
                    {p.display_name
                      .split(" ")
                      .map((s) => s[0])
                      .join("")}
                  </span>
                </div>
                <div className="crew-copy">
                  <p className="mono">{p.stage}</p>
                  <div className="title-mask">
                    <h2>
                      {p.display_name.split(" ").map((s) => (
                        <span key={s}>{s}</span>
                      ))}
                    </h2>
                  </div>
                  <p className="crew-role">{p.role}</p>
                  <p className="crew-desc">{p.description}</p>
                </div>
              </div>
            ))}
          </div>
        </Frame>
      ))}
      <Frame label="07 / FINAL APPROACH" className="credits left">
        <h2 data-motion="title">
          AeroScope<span>.</span>
        </h2>
        <p className="sub" data-motion="detail">
          DEPI · Data Analysis Track · Round 5
        </p>
        <a className="qr" href={source} data-motion="extra">
          <img
            src="/assets/AeroScope_GitHub_QR.svg"
            alt="QR code for the original AeroScope project"
            width="180"
            height="180"
          />
          <span>Explore the original project ↗</span>
        </a>
      </Frame>
    </>
  );
}
